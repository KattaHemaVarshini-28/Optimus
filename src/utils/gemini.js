const analytics = require('./analytics');
const { GoogleGenAI, Modality } = require('@google/genai');
const { BrowserWindow, ipcMain } = require('electron');
const { spawn } = require('child_process');
const { saveDebugAudio } = require('../audioUtils');
const { getSystemPrompt } = require('./prompts');
const {
    getAvailableModel,
    getAvailableGeminiVisionModels,
    markModelUnavailable,
    isModelAvailable,
    incrementLimitCount,
    getApiKey,
    getGroqApiKey,
    getAltApiKey,
    incrementCharUsage,
    getConfig,
    updateConfig,
    getPreferences,
} = require('../storage');
const { connectCloud, sendCloudAudio, sendCloudText, sendCloudImage, closeCloud, isCloudActive, setOnTurnComplete } = require('./cloud');
const { startTransportLog, logTransportEvent, closeTransportLog } = require('./transportLogger');

// Lazy-loaded to avoid circular dependency (localai.js imports from gemini.js)
let _localai = null;
function getLocalAi() {
    if (!_localai) _localai = require('./localai');
    return _localai;
}

// Provider mode: 'byok', 'cloud', or 'local'
let currentProviderMode = 'byok';

// Groq conversation history for context
let groqConversationHistory = [];

// Conversation tracking variables
let currentSessionId = null;
let currentTranscription = '';
let conversationHistory = [];
let screenAnalysisHistory = [];
let currentProfile = null;
let currentCustomPrompt = null;
let isInitializingSession = false;
let currentSystemPrompt = null;

function formatSpeakerResults(results) {
    let text = '';
    for (const result of results) {
        if (result.transcript && result.transcript.trim()) {
            if (result.speakerId) {
                const speakerLabel = result.speakerId === 1 ? 'Interviewer' : 'Candidate';
                text += `[${speakerLabel}]: ${result.transcript}\n`;
            } else {
                text += `${result.transcript} `;
            }
        }
    }
    return text;
}

module.exports.formatSpeakerResults = formatSpeakerResults;

// Audio capture variables
let systemAudioProc = null;
let messageBuffer = '';
let groqRequestStartedForTurn = false;
let groqTranscriptionTimer = null;
let voiceListeningEnabled = true;

function setVoiceListeningEnabled(enabled) {
    voiceListeningEnabled = Boolean(enabled);
    if (!voiceListeningEnabled) {
        clearTimeout(groqTranscriptionTimer);
        groqTranscriptionTimer = null;
        currentTranscription = '';
        messageBuffer = '';
        groqRequestStartedForTurn = false;
        if (currentProviderMode === 'local') {
            try {
                getLocalAi().clearLocalAudioBuffer?.();
            } catch { }
        }
        sendToRenderer('update-status', 'Voice off (manual only)');
    } else {
        if (currentProviderMode === 'byok' && !global.geminiSessionRef?.current && sessionParams && !isInitializingSession && !isUserClosing) {
            reconnectAttempts = 0;
            attemptReconnect();
        } else {
            sendToRenderer('update-status', 'Listening...');
        }
    }
    return voiceListeningEnabled;
}

// Cached GoogleGenAI instance for screen capture (avoids re-creation on every screenshot)
let cachedGenAI = null;
let cachedGenAIKey = null;

// Cached credentials/config to avoid disk reads on every screenshot
let cachedApiKey = null;
let cachedApiKeyTime = 0;
let cachedGroqApiKey = null;
let cachedGroqApiKeyTime = 0;
let cachedAltApiKey = null;
let cachedAltApiKeyTime = 0;
let cachedConfig = null;
let cachedConfigTime = 0;
const CACHE_TTL = 30000; // 30 seconds

function getCachedApiKey() {
    const now = Date.now();
    if (cachedApiKey === null || now - cachedApiKeyTime > CACHE_TTL) {
        cachedApiKey = getApiKey();
        cachedApiKeyTime = now;
    }
    return cachedApiKey;
}

function getCachedGroqApiKey() {
    const now = Date.now();
    if (cachedGroqApiKey === null || now - cachedGroqApiKeyTime > CACHE_TTL) {
        cachedGroqApiKey = getGroqApiKey();
        cachedGroqApiKeyTime = now;
    }
    return cachedGroqApiKey;
}

function getCachedAltApiKey() {
    const now = Date.now();
    if (cachedAltApiKey === null || now - cachedAltApiKeyTime > CACHE_TTL) {
        cachedAltApiKey = getAltApiKey();
        cachedAltApiKeyTime = now;
    }
    return cachedAltApiKey;
}

function getCachedConfig() {
    const now = Date.now();
    if (cachedConfig === null || now - cachedConfigTime > CACHE_TTL) {
        cachedConfig = getConfig();
        cachedConfigTime = now;
    }
    return cachedConfig;
}

// Invalidate caches when credentials change (called from IPC handlers)
function invalidateCredentialsCache() {
    cachedApiKey = null;
    cachedApiKeyTime = 0;
    cachedGroqApiKey = null;
    cachedGroqApiKeyTime = 0;
    cachedAltApiKey = null;
    cachedAltApiKeyTime = 0;
    cachedGenAI = null;
    cachedGenAIKey = null;
}

function invalidateConfigCache() {
    cachedConfig = null;
    cachedConfigTime = 0;
}

const GROQ_MAX_COMPLETION_TOKENS = 4096;
const GROQ_EMPTY_RESPONSE_MESSAGE =
    'Groq reached the maximum completion-token limit before returning a final answer. Disable thinking in Home → AI responses and try again.';

// Reconnection variables
let isUserClosing = false;
let sessionParams = null;
let reconnectAttempts = 0;
let reconnectTimer = null;
let currentSessionGeneration = 0;
const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_DELAY = 2000;

function sendToRenderer(channel, data) {
    const windows = BrowserWindow.getAllWindows();
    if (windows.length > 0) {
        windows[0].webContents.send(channel, data);
    }
}

// Build context message for session restoration
function buildContextMessage() {
    const lastTurns = conversationHistory.slice(-20);
    const validTurns = lastTurns.filter(turn => turn.transcription?.trim() && turn.ai_response?.trim());

    if (validTurns.length === 0) return null;

    const contextLines = validTurns.map(turn => `[Interviewer]: ${turn.transcription.trim()}\n[Your answer]: ${turn.ai_response.trim()}`);

    return `Session reconnected. Here's the conversation so far:\n\n${contextLines.join('\n\n')}\n\nContinue from here.`;
}

// Conversation management functions
function initializeNewSession(profile = null, customPrompt = null) {
    currentSessionId = Date.now().toString();
    startTransportLog(currentSessionId);
    currentTranscription = '';
    groqRequestStartedForTurn = false;
    conversationHistory = [];
    screenAnalysisHistory = [];
    groqConversationHistory = [];
    currentProfile = profile;
    currentCustomPrompt = customPrompt;
    console.log('New conversation session started:', currentSessionId, 'profile:', profile);

    // Save initial session with profile context
    if (profile) {
        sendToRenderer('save-session-context', {
            sessionId: currentSessionId,
            profile: profile,
            customPrompt: customPrompt || '',
        });
    }
}

function saveConversationTurn(transcription, aiResponse) {
    if (!currentSessionId) {
        initializeNewSession();
    }

    const conversationTurn = {
        timestamp: Date.now(),
        transcription: transcription.trim(),
        ai_response: aiResponse.trim(),
    };

    conversationHistory.push(conversationTurn);
    console.log('Saved conversation turn:', conversationTurn);

    // Send to renderer to save in IndexedDB
    sendToRenderer('save-conversation-turn', {
        sessionId: currentSessionId,
        turn: conversationTurn,
        fullHistory: conversationHistory,
    });
}

function saveScreenAnalysis(prompt, response, model) {
    if (!currentSessionId) {
        initializeNewSession();
    }

    const analysisEntry = {
        timestamp: Date.now(),
        prompt: prompt,
        response: response.trim(),
        model: model,
    };

    screenAnalysisHistory.push(analysisEntry);
    console.log('Saved screen analysis:', analysisEntry);

    // Send to renderer to save
    sendToRenderer('save-screen-analysis', {
        sessionId: currentSessionId,
        analysis: analysisEntry,
        fullHistory: screenAnalysisHistory,
        profile: currentProfile,
        customPrompt: currentCustomPrompt,
    });
}

function getCurrentSessionData() {
    return {
        sessionId: currentSessionId,
        history: conversationHistory,
    };
}

async function getEnabledTools() {
    const tools = [];

    // Check if Google Search is enabled in preferences (default: false to avoid Gemini Live quota disconnects)
    const prefs = getPreferences();
    const googleSearchEnabled = prefs.googleSearchEnabled === true;
    console.log('Google Search enabled:', googleSearchEnabled);

    if (googleSearchEnabled) {
        tools.push({ googleSearch: {} });
        console.log('Added Google Search tool');
    } else {
        console.log('Google Search tool disabled');
    }

    return tools;
}

async function getStoredSetting(key, defaultValue) {
    try {
        const windows = BrowserWindow.getAllWindows();
        if (windows.length > 0) {
            // Wait a bit for the renderer to be ready
            await new Promise(resolve => setTimeout(resolve, 100));

            // Try to get setting from renderer process localStorage
            const value = await windows[0].webContents.executeJavaScript(`
                (function() {
                    try {
                        if (typeof localStorage === 'undefined') {
                            console.log('localStorage not available yet for ${key}');
                            return '${defaultValue}';
                        }
                        const stored = localStorage.getItem('${key}');
                        console.log('Retrieved setting ${key}:', stored);
                        return stored || '${defaultValue}';
                    } catch (e) {
                        console.error('Error accessing localStorage for ${key}:', e);
                        return '${defaultValue}';
                    }
                })()
            `);
            return value;
        }
    } catch (error) {
        console.error('Error getting stored setting for', key, ':', error.message);
    }
    console.log('Using default value for', key, ':', defaultValue);
    return defaultValue;
}

// helper to check if groq has been configured
function hasGroqKey() {
    const key = getGroqApiKey();
    return key && key.trim() != '';
}

function scheduleTranscriptionToGroq() {
    if (!hasGroqKey()) return;
    clearTimeout(groqTranscriptionTimer);
    groqTranscriptionTimer = setTimeout(() => {
        flushTranscriptionToGroq();
    }, 750);
}

function flushTranscriptionToGroq() {
    clearTimeout(groqTranscriptionTimer);
    groqTranscriptionTimer = null;
    if (!hasGroqKey() || groqRequestStartedForTurn) {
        return;
    }

    const transcription = currentTranscription.trim();
    if (transcription === '') {
        return;
    }

    currentTranscription = '';
    groqRequestStartedForTurn = true;
    Promise.resolve(sendToGroq(transcription)).finally(() => {
        groqRequestStartedForTurn = false;
    });
}

function trimConversationHistoryForGemma(history, maxChars = 42000) {
    if (!history || history.length === 0) return [];
    let totalChars = 0;
    const trimmed = [];

    for (let i = history.length - 1; i >= 0; i--) {
        const turn = history[i];
        const turnChars = (turn.content || '').length;

        if (totalChars + turnChars > maxChars) break;
        totalChars += turnChars;
        trimmed.unshift(turn);
    }
    return trimmed;
}

function trimConversationHistoryForGroq(history, maxChars = 14000) {
    if (!history || history.length === 0) return [];
    let totalChars = 0;
    const trimmed = [];

    for (let i = history.length - 1; i >= 0; i--) {
        const turn = history[i];
        const turnChars = (turn.content || '').length;

        if (totalChars + turnChars > maxChars) break;
        totalChars += turnChars;
        trimmed.unshift(turn);
    }
    return trimmed;
}

function stripThinkingTags(text) {
    const trimmedStart = text.trimStart();
    if ('<think>'.startsWith(trimmedStart)) {
        return '';
    }

    return text.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '').trim();
}

function getGroqReasoningOptions(model, disableThinking) {
    if (model.includes('qwen3')) {
        const options = {
            reasoning_format: 'hidden',
        };

        if (disableThinking) {
            options.reasoning_effort = 'none';
        }

        return options;
    }

    if (model.startsWith('openai/gpt-oss-')) {
        return {
            include_reasoning: false,
        };
    }

    return {};
}

async function resolveFallbackGroqModel(groqApiKey, failedModel) {
    const preferredOrder = ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
    try {
        const res = await fetch('https://api.groq.com/openai/v1/models', {
            headers: { Authorization: `Bearer ${groqApiKey}` },
        });
        if (res.ok) {
            const payload = await res.json();
            const availableIds = (payload?.data || []).map(item => item.id).filter(Boolean);
            for (const candidate of preferredOrder) {
                if (candidate !== failedModel && availableIds.includes(candidate)) {
                    return candidate;
                }
            }
            const firstChat = availableIds.find(
                id =>
                    id !== failedModel &&
                    !id.includes('whisper') &&
                    !id.includes('prompt-guard') &&
                    !id.includes('orpheus') &&
                    !id.includes('safeguard')
            );
            if (firstChat) return firstChat;
        }
    } catch (error) {
        console.warn('Could not fetch Groq models list for fallback:', error.message);
    }
    return preferredOrder.find(candidate => candidate !== failedModel) || null;
}

async function callGroqChatCompletion(groqApiKey, model, messages, disableThinking) {
    return fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${groqApiKey}`,
            'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(45000),
        body: JSON.stringify({
            model,
            messages,
            stream: true,
            temperature: 0.7,
            max_completion_tokens: GROQ_MAX_COMPLETION_TOKENS,
            ...getGroqReasoningOptions(model, disableThinking),
        }),
    });
}

async function sendToGroq(transcription) {
    const groqApiKey = getGroqApiKey();
    if (!groqApiKey) {
        console.log('No Groq API key configured, skipping Groq response');
        return;
    }

    if (!transcription || transcription.trim() === '') {
        console.log('Empty transcription, skipping Groq');
        return;
    }

    const config = getConfig();
    let modelToUse = config.groqModel || 'qwen/qwen3.8-27b';

    console.log(`Sending to Groq (${modelToUse}):`, transcription.substring(0, 100) + '...');
    logTransportEvent('groq.text.request', {
        model: modelToUse,
        transcription,
    });

    groqConversationHistory.push({
        role: 'user',
        content: transcription.trim(),
    });

    if (groqConversationHistory.length > 20) {
        groqConversationHistory = groqConversationHistory.slice(-20);
    }

    const trimmedHistory = trimConversationHistoryForGroq(groqConversationHistory, 14000);
    const systemPrompt = currentSystemPrompt || 'You are a helpful assistant.';
    const messagesPayload = [{ role: 'system', content: systemPrompt }, ...trimmedHistory];

    try {
        let response = await callGroqChatCompletion(groqApiKey, modelToUse, messagesPayload, config.disableGroqThinking);

        if (response.status === 404) {
            const fallbackModel = await resolveFallbackGroqModel(groqApiKey, modelToUse);
            if (fallbackModel) {
                console.warn(`Groq model "${modelToUse}" returned 404; retrying with "${fallbackModel}"`);
                modelToUse = fallbackModel;
                updateConfig('groqModel', fallbackModel);
                invalidateConfigCache();
                response = await callGroqChatCompletion(groqApiKey, modelToUse, messagesPayload, config.disableGroqThinking);
            }
        }

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Groq API error:', response.status, errorText);
            logTransportEvent('groq.text.http_error', {
                status: response.status,
                body: errorText,
            });
            groqConversationHistory.pop();
            sendToRenderer('update-status', `Groq error: ${response.status}`);
            sendToRenderer('new-response', `Error calling Groq (${modelToUse}): HTTP ${response.status}`);
            return;
        }

        logTransportEvent('groq.text.http_response', {
            status: response.status,
        });

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = '';
        let fullText = '';
        let isFirst = true;
        let finishReason = null;

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            logTransportEvent('groq.text.stream_chunk', { chunk });
            sseBuffer += chunk;
            const lines = sseBuffer.split(/\r?\n/);
            sseBuffer = lines.pop() ?? '';

            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line.startsWith('data: ')) continue;
                const data = line.slice(6).trim();
                if (!data || data === '[DONE]') continue;

                try {
                    const json = JSON.parse(data);
                    logTransportEvent('groq.text.stream_event', json);
                    finishReason = json.choices?.[0]?.finish_reason || finishReason;
                    const token = json.choices?.[0]?.delta?.content || '';
                    if (token) {
                        fullText += token;
                        const displayText = stripThinkingTags(fullText);
                        if (displayText) {
                            sendToRenderer(isFirst ? 'new-response' : 'update-response', displayText);
                            isFirst = false;
                        }
                    }
                } catch (parseError) {
                    logTransportEvent('groq.text.stream_parse_error', {
                        data,
                        error: parseError.message,
                    });
                }
            }
        }

        const cleanedResponse = stripThinkingTags(fullText);
        const modelKey = modelToUse.split('/').pop();

        const systemPromptChars = (currentSystemPrompt || 'You are a helpful assistant.').length;
        const historyChars = groqConversationHistory.reduce((sum, msg) => sum + (msg.content || '').length, 0);
        const inputChars = systemPromptChars + historyChars;
        const outputChars = cleanedResponse.length;

        incrementCharUsage('groq', modelKey, inputChars + outputChars);

        if (cleanedResponse) {
            groqConversationHistory.push({
                role: 'assistant',
                content: cleanedResponse,
            });

            saveConversationTurn(transcription, cleanedResponse);
        } else {
            console.warn(`Groq returned no final answer (${modelToUse})`);
            logTransportEvent('groq.text.empty_response', {
                model: modelToUse,
                fullText,
                finishReason,
            });
            sendToRenderer('new-response', GROQ_EMPTY_RESPONSE_MESSAGE);
            sendToRenderer('update-status', 'Groq reached the completion-token limit');
            return;
        }

        logTransportEvent('groq.text.completed', {
            model: modelToUse,
            response: cleanedResponse,
        });
        console.log(`Groq response completed (${modelToUse})`);
        sendToRenderer('update-status', 'Listening...');
    } catch (error) {
        console.error('Error calling Groq API:', error);
        logTransportEvent('groq.text.error', {
            error: error.message,
            stack: error.stack,
        });
        groqConversationHistory.pop();
        sendToRenderer('update-status', 'Groq error: ' + error.message);
        sendToRenderer('new-response', `Error calling Groq: ${error.message}`);
    }
}

const OPENROUTER_FREE_VISION_FALLBACKS = [
    'openrouter/free',
    'nvidia/nemotron-3.5-super-vl:free',
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
];

const ALT_PROVIDER_PRESETS = {
    openrouter: {
        baseUrl: 'https://openrouter.ai/api/v1',
        defaultModel: 'openrouter/free',
    },
    mistral: {
        baseUrl: 'https://api.mistral.ai/v1',
        defaultModel: 'pixtral-12b-2409',
    },
    nvidia: {
        baseUrl: 'https://integrate.api.nvidia.com/v1',
        defaultModel: 'nvidia/nemotron-nano-12b-v2-vl',
    },
    openai: {
        baseUrl: 'https://api.openai.com/v1',
        defaultModel: 'gpt-4o-mini',
    },
};

function classifyProviderFailure(status, message = '') {
    const msg = String(message || '').toLowerCase();
    const isAuthError = status === 401 || status === 403 || msg.includes('api key') || msg.includes('unauthorized') || msg.includes('invalid authentication');
    const isDailyLimit =
        msg.includes('perday') ||
        msg.includes('per_day') ||
        msg.includes('daily') ||
        msg.includes('rpd') ||
        msg.includes('limit: 20') ||
        status === 404 ||
        msg.includes('not found');
    const isRateOrTransient =
        status === 429 ||
        status === 503 ||
        status === 502 ||
        status === 500 ||
        status === 413 ||
        msg.includes('resource_exhausted') ||
        msg.includes('quota') ||
        msg.includes('rate limit') ||
        msg.includes('too many requests') ||
        msg.includes('unavailable') ||
        msg.includes('high demand');

    return {
        isAuthError,
        isDailyLimit,
        isRateOrTransient,
    };
}

function getAltProviderCandidates(config) {
    const preset = config.altProviderPreset || 'openrouter';
    const presetInfo = ALT_PROVIDER_PRESETS[preset] || ALT_PROVIDER_PRESETS.openrouter;
    const rawBaseUrl = (preset === 'custom' ? config.altBaseUrl : config.altBaseUrl || presetInfo.baseUrl) || presetInfo.baseUrl;
    const baseUrl = String(rawBaseUrl).trim().replace(/\/+$/, '');
    const primaryModel = String(config.altModel || presetInfo.defaultModel).trim();
    const isOpenRouter = preset === 'openrouter' || baseUrl.includes('openrouter.ai');

    const models = [primaryModel];
    if (isOpenRouter) {
        for (const candidate of OPENROUTER_FREE_VISION_FALLBACKS) {
            if (!models.includes(candidate)) models.push(candidate);
        }
    } else if (preset === 'mistral' && !models.includes('mistral-small-latest')) {
        models.push('mistral-small-latest');
    }

    return { preset, baseUrl, isOpenRouter, models: models.filter(Boolean) };
}

async function consumeOpenAICompatibleStream(response, onTextUpdate) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let sseBuffer = '';
    let fullText = '';
    let isFirst = true;
    let finishReason = null;

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        sseBuffer += chunk;
        const lines = sseBuffer.split(/\r?\n/);
        sseBuffer = lines.pop() ?? '';

        for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data: ')) continue;

            const data = line.slice(6).trim();
            if (!data || data === '[DONE]') continue;

            try {
                const json = JSON.parse(data);
                finishReason = json.choices?.[0]?.finish_reason || finishReason;
                const token = json.choices?.[0]?.delta?.content || '';
                if (!token) continue;

                fullText += token;
                const displayText = stripThinkingTags(fullText);
                if (displayText) {
                    onTextUpdate(isFirst ? 'new-response' : 'update-response', displayText);
                    isFirst = false;
                }
            } catch (_) { }
        }
    }

    return {
        text: stripThinkingTags(fullText),
        finishReason,
    };
}

async function sendImageToAltProvider(base64Data, prompt) {
    const altApiKey = getCachedAltApiKey();
    if (!altApiKey) {
        return { success: false, error: 'No alternative API key configured' };
    }

    const config = getCachedConfig();
    const { baseUrl, isOpenRouter, models } = getAltProviderCandidates(config);
    const availableModels = models.filter(model => isModelAvailable(`alt:${baseUrl}:${model}`));
    const candidates = availableModels.length > 0 ? availableModels : models;

    let lastError = 'Alternative API failed';

    for (const model of candidates) {
        logTransportEvent('alt.image.request', {
            baseUrl,
            model,
            imageBytes: Buffer.byteLength(base64Data, 'base64'),
        });

        try {
            const headers = {
                Authorization: `Bearer ${altApiKey}`,
                'Content-Type': 'application/json',
            };
            if (isOpenRouter) {
                headers['HTTP-Referer'] = 'https://github.com/KattaHemaVarshini-28/Optimus';
                headers['X-Title'] = 'Optimus';
            }

            const response = await fetch(`${baseUrl}/chat/completions`, {
                method: 'POST',
                headers,
                signal: AbortSignal.timeout(45000),
                body: JSON.stringify({
                    model,
                    messages: [
                        { role: 'system', content: currentSystemPrompt || 'You are a helpful assistant.' },
                        {
                            role: 'user',
                            content: [
                                { type: 'text', text: prompt },
                                {
                                    type: 'image_url',
                                    image_url: {
                                        url: `data:image/jpeg;base64,${base64Data}`,
                                    },
                                },
                            ],
                        },
                    ],
                    stream: true,
                    temperature: 0.7,
                    max_tokens: 2048,
                }),
            });

            if (!response.ok) {
                const errorText = await response.text();
                lastError = `Alternative API (${model}): HTTP ${response.status}`;
                logTransportEvent('alt.image.http_error', { model, status: response.status, body: errorText });
                const failure = classifyProviderFailure(response.status, errorText);
                if (failure.isAuthError) {
                    return { success: false, error: `${lastError} — check your API key` };
                }
                if (failure.isDailyLimit || failure.isRateOrTransient) {
                    markModelUnavailable(`alt:${baseUrl}:${model}`, {
                        permanentForDay: failure.isDailyLimit,
                        cooldownMs: 90000,
                    });
                    continue;
                }
                continue;
            }

            const { text: cleanedResponse, finishReason } = await consumeOpenAICompatibleStream(response, (channel, text) =>
                sendToRenderer(channel, text)
            );

            if (!cleanedResponse) {
                lastError = `Alternative API (${model}) returned an empty response (${finishReason || 'unknown'})`;
                logTransportEvent('alt.image.empty_response', { model, finishReason });
                markModelUnavailable(`alt:${baseUrl}:${model}`, { cooldownMs: 60000 });
                continue;
            }

            saveScreenAnalysis(prompt, cleanedResponse, model);
            logTransportEvent('alt.image.completed', { model, response: cleanedResponse });
            return { success: true, text: cleanedResponse, model };
        } catch (error) {
            lastError = `Alternative API (${model}): ${error.message}`;
            logTransportEvent('alt.image.error', { model, error: error.message });
            markModelUnavailable(`alt:${baseUrl}:${model}`, { cooldownMs: 45000 });
        }
    }

    return { success: false, exhausted: true, error: lastError };
}

async function sendTextToAltProvider(transcription) {
    const altApiKey = getCachedAltApiKey();
    if (!altApiKey || !transcription || !transcription.trim()) return false;

    const config = getCachedConfig();
    const { baseUrl, isOpenRouter, models } = getAltProviderCandidates(config);
    const model = models.find(m => isModelAvailable(`alt:${baseUrl}:${m}`)) || models[0];
    if (!model) return false;

    groqConversationHistory.push({ role: 'user', content: transcription.trim() });
    if (groqConversationHistory.length > 20) {
        groqConversationHistory = groqConversationHistory.slice(-20);
    }

    const trimmedHistory = trimConversationHistoryForGroq(groqConversationHistory, 14000);
    const systemPrompt = currentSystemPrompt || 'You are a helpful assistant.';
    const messages = [{ role: 'system', content: systemPrompt }, ...trimmedHistory];

    try {
        const headers = {
            Authorization: `Bearer ${altApiKey}`,
            'Content-Type': 'application/json',
        };
        if (isOpenRouter) {
            headers['HTTP-Referer'] = 'https://github.com/KattaHemaVarshini-28/Optimus';
            headers['X-Title'] = 'Optimus';
        }

        const response = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers,
            signal: AbortSignal.timeout(45000),
            body: JSON.stringify({
                model,
                messages,
                stream: true,
                temperature: 0.7,
                max_tokens: 2048,
            }),
        });

        if (!response.ok) {
            groqConversationHistory.pop();
            return false;
        }

        const { text: cleanedResponse } = await consumeOpenAICompatibleStream(response, (channel, text) => sendToRenderer(channel, text));
        if (!cleanedResponse) {
            groqConversationHistory.pop();
            return false;
        }

        groqConversationHistory.push({ role: 'assistant', content: cleanedResponse });
        saveConversationTurn(transcription, cleanedResponse);
        sendToRenderer('update-status', 'Listening...');
        return true;
    } catch (_) {
        groqConversationHistory.pop();
        return false;
    }
}

async function sendImageToGroq(base64Data, prompt) {
    const groqApiKey = getCachedGroqApiKey();
    if (!groqApiKey) {
        return { success: false, error: 'No Groq API key configured' };
    }
    const config = getCachedConfig();
    const model = config.groqImageModel || 'qwen/qwen3.8-27b';

    if (!isModelAvailable(`groq:${model}`)) {
        return { success: false, exhausted: true, error: `Groq (${model}) is temporarily rate-limited` };
    }

    logTransportEvent('groq.image.request', {
        model,
        prompt,
        imageBytes: Buffer.byteLength(base64Data, 'base64'),
    });

    try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${groqApiKey}`,
                'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(45000),
            body: JSON.stringify({
                model,
                messages: [
                    { role: 'system', content: currentSystemPrompt || 'You are a helpful assistant.' },
                    {
                        role: 'user',
                        content: [
                            { type: 'text', text: prompt },
                            {
                                type: 'image_url',
                                image_url: {
                                    url: `data:image/jpeg;base64,${base64Data}`,
                                },
                            },
                        ],
                    },
                ],
                stream: true,
                temperature: 0.7,
                max_completion_tokens: GROQ_MAX_COMPLETION_TOKENS,
                ...getGroqReasoningOptions(model, config.disableGroqThinking),
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Groq image API error:', response.status, errorText);
            logTransportEvent('groq.image.http_error', {
                status: response.status,
                body: errorText,
            });
            const failure = classifyProviderFailure(response.status, errorText);
            if (!failure.isAuthError) {
                markModelUnavailable(`groq:${model}`, {
                    permanentForDay: failure.isDailyLimit && !errorText.toLowerCase().includes('tokens per minute'),
                    cooldownMs: response.status === 413 ? 30000 : 90000,
                });
            }
            return {
                success: false,
                exhausted: failure.isRateOrTransient || failure.isDailyLimit,
                error: `Groq error: ${response.status}`,
            };
        }

        logTransportEvent('groq.image.http_response', {
            status: response.status,
        });

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = '';
        let fullText = '';
        let isFirst = true;
        let finishReason = null;

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            logTransportEvent('groq.image.stream_chunk', { chunk });
            sseBuffer += chunk;
            const lines = sseBuffer.split(/\r?\n/);
            sseBuffer = lines.pop() ?? '';

            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line.startsWith('data: ')) continue;

                const data = line.slice(6).trim();
                if (!data || data === '[DONE]') continue;

                try {
                    const json = JSON.parse(data);
                    logTransportEvent('groq.image.stream_event', json);
                    finishReason = json.choices?.[0]?.finish_reason || finishReason;
                    const token = json.choices?.[0]?.delta?.content || '';
                    if (!token) continue;

                    fullText += token;
                    const displayText = stripThinkingTags(fullText);
                    if (displayText) {
                        sendToRenderer(isFirst ? 'new-response' : 'update-response', displayText);
                        isFirst = false;
                    }
                } catch (parseError) {
                    logTransportEvent('groq.image.stream_parse_error', {
                        data,
                        error: parseError.message,
                    });
                }
            }
        }

        const cleanedResponse = stripThinkingTags(fullText);
        if (!cleanedResponse) {
            logTransportEvent('groq.image.empty_response', {
                model,
                fullText,
                finishReason,
            });
            return { success: false, error: GROQ_EMPTY_RESPONSE_MESSAGE };
        }

        saveScreenAnalysis(prompt, cleanedResponse, model);
        logTransportEvent('groq.image.completed', {
            model,
            response: cleanedResponse,
        });
        return { success: true, text: cleanedResponse, model };
    } catch (error) {
        console.error('Error calling Groq image API:', error);
        logTransportEvent('groq.image.error', {
            error: error.message,
            stack: error.stack,
        });
        return { success: false, error: error.message };
    }
}

async function sendToGemma(transcription) {
    const apiKey = getApiKey();
    if (!apiKey) {
        console.log('No Gemini API key configured');
        return;
    }

    if (!transcription || transcription.trim() === '') {
        console.log('Empty transcription, skipping Gemma');
        return;
    }

    console.log('Sending to Gemma:', transcription.substring(0, 100) + '...');

    groqConversationHistory.push({
        role: 'user',
        content: transcription.trim(),
    });

    const trimmedHistory = trimConversationHistoryForGemma(groqConversationHistory, 42000);

    try {
        const ai = new GoogleGenAI({ apiKey: apiKey });

        const messages = trimmedHistory.map(msg => ({
            role: msg.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: msg.content }],
        }));

        const systemPrompt = currentSystemPrompt || 'You are a helpful assistant.';
        const messagesWithSystem = [
            { role: 'user', parts: [{ text: systemPrompt }] },
            { role: 'model', parts: [{ text: 'Understood. I will follow these instructions.' }] },
            ...messages,
        ];

        const response = await ai.models.generateContentStream({
            model: 'gemma-4-26b-a4b-it',
            contents: messagesWithSystem,
        });

        let fullText = '';
        let isFirst = true;

        for await (const chunk of response) {
            const chunkText = chunk.text;
            if (chunkText) {
                fullText += chunkText;
                sendToRenderer(isFirst ? 'new-response' : 'update-response', fullText);
                isFirst = false;
            }
        }

        const systemPromptChars = (currentSystemPrompt || 'You are a helpful assistant.').length;
        const historyChars = trimmedHistory.reduce((sum, msg) => sum + (msg.content || '').length, 0);
        const inputChars = systemPromptChars + historyChars;
        const outputChars = fullText.length;

        incrementCharUsage('gemini', 'gemma-4-26b-a4b-it', inputChars + outputChars);

        if (fullText.trim()) {
            groqConversationHistory.push({
                role: 'assistant',
                content: fullText.trim(),
            });

            if (groqConversationHistory.length > 40) {
                groqConversationHistory = groqConversationHistory.slice(-40);
            }

            saveConversationTurn(transcription, fullText);
        }

        console.log('Gemma response completed');
        sendToRenderer('update-status', 'Listening...');
    } catch (error) {
        console.error('Error calling Gemma API:', error);
        sendToRenderer('update-status', 'Gemma error: ' + error.message);
    }
}

async function initializeGeminiSession(apiKey, customPrompt = '', profile = 'interview', language = 'en-US', isReconnect = false) {
    if (isInitializingSession) {
        console.log('Session initialization already in progress');
        return false;
    }

    isInitializingSession = true;
    if (!isReconnect) {
        sendToRenderer('session-initializing', true);
    }

    // Store params for reconnection
    if (!isReconnect) {
        sessionParams = { apiKey, customPrompt, profile, language };
        reconnectAttempts = 0;
    }

    const client = new GoogleGenAI({
        vertexai: false,
        apiKey: apiKey,
        httpOptions: { apiVersion: 'v1alpha' },
    });

    // Get enabled tools first to determine Google Search status
    const enabledTools = await getEnabledTools();
    const googleSearchEnabled = enabledTools.some(tool => tool.googleSearch);

    const systemPrompt = getSystemPrompt(profile, customPrompt, googleSearchEnabled);
    currentSystemPrompt = systemPrompt; // Store for Groq

    // Initialize new conversation session only on first connect
    if (!isReconnect) {
        initializeNewSession(profile, customPrompt);
    }

    try {
        const session = await Promise.race([
            client.live.connect({
                model: getConfig().geminiLiveModel,
                callbacks: {
                    onopen: function () {
                        logTransportEvent('gemini.live.opened', {});
                        sendToRenderer('update-status', 'Live session connected');
                    },
                    onmessage: function (message) {
                        console.log('----------------', message);
                        logTransportEvent('gemini.live.message', message);

                        // Handle input transcription (what was spoken)
                        if (!voiceListeningEnabled) {
                            if (message.serverContent?.turnComplete) {
                                currentTranscription = '';
                                messageBuffer = '';
                                groqRequestStartedForTurn = false;
                            }
                            return;
                        }

                        if (message.serverContent?.inputTranscription?.results) {
                            currentTranscription += formatSpeakerResults(message.serverContent.inputTranscription.results);
                        } else if (message.serverContent?.inputTranscription?.text) {
                            const text = message.serverContent.inputTranscription.text;
                            if (text.trim() !== '') {
                                currentTranscription += text;
                            }
                        }

                        if (message.serverContent?.inputTranscription) {
                            scheduleTranscriptionToGroq();
                        }

                        if (!hasGroqKey() && message.serverContent?.outputTranscription?.text) {
                            const isFirstChunk = messageBuffer === '';
                            messageBuffer += message.serverContent.outputTranscription.text;
                            sendToRenderer(isFirstChunk ? 'new-response' : 'update-response', messageBuffer);
                        }

                        if (message.serverContent?.generationComplete) {
                            if (hasGroqKey()) {
                                flushTranscriptionToGroq();
                            } else if (currentTranscription.trim() !== '') {
                                if (messageBuffer.trim() !== '') {
                                    saveConversationTurn(currentTranscription, messageBuffer);
                                }
                                currentTranscription = '';
                            }
                            messageBuffer = '';
                        }

                        if (message.serverContent?.turnComplete) {
                            if (hasGroqKey()) {
                                flushTranscriptionToGroq();
                            }
                            currentTranscription = '';
                            messageBuffer = '';
                            groqRequestStartedForTurn = false;
                            sendToRenderer('update-status', 'Listening...');
                        }
                    },
                    onerror: function (e) {
                        console.log('Session error:', e.message);
                        logTransportEvent('gemini.live.error', {
                            error: e.message,
                        });
                        sendToRenderer('update-status', 'Error: ' + e.message);
                    },
                    onclose: function (e) {
                        console.log('Session closed:', e.code, e.reason);
                        logTransportEvent('gemini.live.closed', {
                            code: e.code,
                            reason: e.reason,
                        });

                        // Don't reconnect if user intentionally closed
                        if (isUserClosing) {
                            isUserClosing = false;
                            closeTransportLog();
                            sendToRenderer('update-status', 'Session closed');
                            return;
                        }

                        if (!voiceListeningEnabled) {
                            if (global.geminiSessionRef) {
                                global.geminiSessionRef.current = null;
                            }
                            sendToRenderer('update-status', 'Voice off (manual only)');
                            return;
                        }

                        const reasonLower = (e.reason || '').toLowerCase();
                        const isPermanentError =
                            reasonLower.includes('quota') ||
                            reasonLower.includes('billing') ||
                            reasonLower.includes('exceeded') ||
                            reasonLower.includes('api_key') ||
                            reasonLower.includes('permission') ||
                            reasonLower.includes('unauthenticated');

                        if (isPermanentError) {
                            closeTransportLog();
                            sendToRenderer('update-status', 'API Quota Exceeded');
                            sendToRenderer(
                                'new-response',
                                `⚠️ **Gemini API Error:** ${e.reason || 'You have exceeded your current quota or your API key lacks access. Please check your API key and billing in Google AI Studio (https://aistudio.google.com/).'}`
                            );
                            return;
                        }

                        // Attempt reconnection for network/transient disconnects
                        if (sessionParams && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
                            attemptReconnect();
                        } else {
                            closeTransportLog();
                            sendToRenderer('update-status', 'Session closed');
                        }
                    },
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    proactivity: { proactiveAudio: true },
                    outputAudioTranscription: {},
                    tools: enabledTools,
                    // Enable speaker diarization
                    inputAudioTranscription: {
                        enableSpeakerDiarization: true,
                        minSpeakerCount: 2,
                        maxSpeakerCount: 2,
                    },
                    contextWindowCompression: { slidingWindow: {} },
                    speechConfig: { languageCode: language },
                    systemInstruction: {
                        parts: [{ text: systemPrompt }],
                    },
                },
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Gemini Live connect timed out')), 12000)),
        ]);

        isInitializingSession = false;
        if (!isReconnect) {
            sendToRenderer('session-initializing', false);
        }
        return session;
    } catch (error) {
        console.error('Failed to initialize Gemini session:', error);
        isInitializingSession = false;
        if (!isReconnect) {
            sendToRenderer('session-initializing', false);
        }
        return null;
    }
}

async function attemptReconnect() {
    if (isUserClosing || !sessionParams) return false;
    const reconnectGen = currentSessionGeneration;
    reconnectAttempts++;
    console.log(`Reconnection attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}`);

    // Clear stale buffers
    messageBuffer = '';
    currentTranscription = '';
    // Don't reset groqConversationHistory to preserve context across reconnects

    sendToRenderer('update-status', `Reconnecting... (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);

    // Wait before attempting (cancellable on session close)
    await new Promise(resolve => {
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(resolve, RECONNECT_DELAY);
    });
    reconnectTimer = null;

    if (isUserClosing || !sessionParams || reconnectGen !== currentSessionGeneration) {
        return false;
    }

    try {
        const session = await initializeGeminiSession(
            sessionParams.apiKey,
            sessionParams.customPrompt,
            sessionParams.profile,
            sessionParams.language,
            true // isReconnect
        );

        if (isUserClosing || !sessionParams || reconnectGen !== currentSessionGeneration) {
            try {
                await Promise.race([session?.close?.(), new Promise(r => setTimeout(r, 400))]);
            } catch { }
            return false;
        }

        if (session && global.geminiSessionRef) {
            global.geminiSessionRef.current = session;

            // Restore context from conversation history via text message
            const contextMessage = buildContextMessage();
            if (contextMessage) {
                try {
                    console.log('Restoring conversation context...');
                    await session.sendRealtimeInput({ text: contextMessage });
                } catch (contextError) {
                    console.error('Failed to restore context:', contextError);
                    // Continue without context - better than failing
                }
            }

            // Don't reset reconnectAttempts here - let it reset on next fresh session
            sendToRenderer('update-status', 'Reconnected! Listening...');
            console.log('Session reconnected successfully');
            return true;
        }
    } catch (error) {
        console.error(`Reconnection attempt ${reconnectAttempts} failed:`, error);
    }

    // If we still have attempts left, try again
    if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        return attemptReconnect();
    }

    // Max attempts reached - notify frontend
    console.log('Max reconnection attempts reached');
    sendToRenderer('reconnect-failed', {
        message: 'Tried 3 times to reconnect. Must be upstream/network issues. Try restarting or download updated app from site.',
    });
    sessionParams = null;
    return false;
}

function killExistingSystemAudioDump() {
    return new Promise(resolve => {
        console.log('Checking for existing SystemAudioDump processes...');

        // Kill any existing SystemAudioDump processes
        const killProc = spawn('pkill', ['-f', 'SystemAudioDump'], {
            stdio: 'ignore',
        });

        killProc.on('close', code => {
            if (code === 0) {
                console.log('Killed existing SystemAudioDump processes');
            } else {
                console.log('No existing SystemAudioDump processes found');
            }
            resolve();
        });

        killProc.on('error', err => {
            console.log('Error checking for existing processes (this is normal):', err.message);
            resolve();
        });

        // Timeout after 2 seconds
        setTimeout(() => {
            killProc.kill();
            resolve();
        }, 2000);
    });
}

async function startMacOSAudioCapture(geminiSessionRef) {
    if (process.platform !== 'darwin') return false;

    // Kill any existing SystemAudioDump processes first
    await killExistingSystemAudioDump();

    console.log('Starting macOS audio capture with SystemAudioDump...');

    const { app } = require('electron');
    const path = require('path');

    let systemAudioPath;
    if (app.isPackaged) {
        systemAudioPath = path.join(process.resourcesPath, 'SystemAudioDump');
    } else {
        systemAudioPath = path.join(__dirname, '../assets', 'SystemAudioDump');
    }

    console.log('SystemAudioDump path:', systemAudioPath);

    const spawnOptions = {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
            ...process.env,
        },
    };

    systemAudioProc = spawn(systemAudioPath, [], spawnOptions);

    if (!systemAudioProc.pid) {
        console.error('Failed to start SystemAudioDump');
        return false;
    }

    console.log('SystemAudioDump started with PID:', systemAudioProc.pid);

    const CHUNK_DURATION = 0.1;
    const SAMPLE_RATE = 24000;
    const BYTES_PER_SAMPLE = 2;
    const CHANNELS = 2;
    const CHUNK_SIZE = SAMPLE_RATE * BYTES_PER_SAMPLE * CHANNELS * CHUNK_DURATION;

    let audioBuffer = Buffer.alloc(0);

    systemAudioProc.stdout.on('data', data => {
        audioBuffer = Buffer.concat([audioBuffer, data]);

        while (audioBuffer.length >= CHUNK_SIZE) {
            const chunk = audioBuffer.slice(0, CHUNK_SIZE);
            audioBuffer = audioBuffer.slice(CHUNK_SIZE);

            if (!voiceListeningEnabled) continue;

            const monoChunk = CHANNELS === 2 ? convertStereoToMono(chunk) : chunk;

            if (currentProviderMode === 'cloud') {
                sendCloudAudio(monoChunk);
            } else if (currentProviderMode === 'local') {
                getLocalAi().processLocalAudio(monoChunk);
            } else {
                const base64Data = monoChunk.toString('base64');
                sendAudioToGemini(base64Data, geminiSessionRef);
            }

            if (process.env.DEBUG_AUDIO) {
                console.log(`Processed audio chunk: ${chunk.length} bytes`);
                saveDebugAudio(monoChunk, 'system_audio');
            }
        }

        const maxBufferSize = SAMPLE_RATE * BYTES_PER_SAMPLE * 1;
        if (audioBuffer.length > maxBufferSize) {
            audioBuffer = audioBuffer.slice(-maxBufferSize);
        }
    });

    systemAudioProc.stderr.on('data', data => {
        console.error('SystemAudioDump stderr:', data.toString());
    });

    systemAudioProc.on('close', code => {
        if (code !== null && code !== 0) require('./diagnostics').record('capture_failure', { exitCode: code }, true);
        console.log('SystemAudioDump process closed with code:', code);
        systemAudioProc = null;
    });

    systemAudioProc.on('error', err => {
        require('./diagnostics').record('capture_failure', {}, true);
        console.error('SystemAudioDump process error:', err);
        systemAudioProc = null;
    });

    return true;
}

function convertStereoToMono(stereoBuffer) {
    const samples = stereoBuffer.length / 4;
    const monoBuffer = Buffer.alloc(samples * 2);

    for (let i = 0; i < samples; i++) {
        const leftSample = stereoBuffer.readInt16LE(i * 4);
        monoBuffer.writeInt16LE(leftSample, i * 2);
    }

    return monoBuffer;
}

function stopMacOSAudioCapture() {
    if (systemAudioProc) {
        console.log('Stopping SystemAudioDump...');
        systemAudioProc.kill('SIGTERM');
        systemAudioProc = null;
    }
}

async function sendAudioToGemini(base64Data, geminiSessionRef) {
    if (!geminiSessionRef.current) return;

    try {
        process.stdout.write('.');
        await geminiSessionRef.current.sendRealtimeInput({
            audio: {
                data: base64Data,
                mimeType: 'audio/pcm;rate=24000',
            },
        });
    } catch (error) {
        console.error('Error sending audio to Gemini:', error);
    }
}

async function sendImageToGeminiHttp(base64Data, prompt) {
    const apiKey = getCachedApiKey();
    if (!apiKey) {
        return { success: false, error: 'No Gemini API key configured' };
    }

    const candidates = getAvailableGeminiVisionModels();
    if (candidates.length === 0) {
        return {
            success: false,
            exhausted: true,
            error: 'All Gemini free vision models reached their rate limit for today.',
        };
    }

    if (!cachedGenAI || cachedGenAIKey !== apiKey) {
        cachedGenAI = new GoogleGenAI({ apiKey: apiKey });
        cachedGenAIKey = apiKey;
    }
    const ai = cachedGenAI;

    const contents = [
        {
            inlineData: {
                mimeType: 'image/jpeg',
                data: base64Data,
            },
        },
        { text: prompt },
    ];

    let lastError = 'Gemini image request failed';

    for (const model of candidates) {
        let isFirst = true;
        try {
            console.log(`Sending image to ${model} (streaming)...`);
            const response = await ai.models.generateContentStream({
                model,
                contents,
            });

            let fullText = '';
            for await (const chunk of response) {
                const chunkText = chunk.text;
                if (chunkText) {
                    fullText += chunkText;
                    sendToRenderer(isFirst ? 'new-response' : 'update-response', fullText);
                    isFirst = false;
                }
            }

            if (!fullText.trim()) {
                lastError = `${model} returned an empty response`;
                markModelUnavailable(model, { cooldownMs: 60000 });
                continue;
            }

            incrementLimitCount(model);
            console.log(`Image response completed from ${model}`);
            saveScreenAnalysis(prompt, fullText, model);
            return { success: true, text: fullText, model };
        } catch (error) {
            const msg = error?.message || String(error || 'Unknown Gemini error');
            const status = error?.status || error?.code || (msg.match(/\b(401|403|404|429|500|502|503)\b/)?.[1] ? Number(RegExp.$1) : 0);
            lastError = `${model}: ${msg}`;
            console.error(`Error sending image to ${model}:`, msg);

            const failure = classifyProviderFailure(status, msg);
            if (failure.isAuthError) {
                cachedGenAI = null;
                cachedGenAIKey = null;
                return { success: false, error: msg };
            }

            // Mark model unavailable/exhausted only if nothing was streamed to user yet
            markModelUnavailable(model, {
                permanentForDay: failure.isDailyLimit,
                cooldownMs: failure.isRateOrTransient ? 90000 : 45000,
            });

            if (!isFirst) {
                return { success: false, error: msg };
            }
        }
    }

    return { success: false, exhausted: true, error: lastError };
}

/** Start dialog choices for a Cloud session. Anything missing or invalid is left out; the server treats every field as optional. */
function cleanSessionDetails(details) {
    if (!details || typeof details !== 'object') return {};
    const out = {};
    if (['zoom', 'meet', 'teams', 'other'].includes(details.platform)) out.platform = details.platform;
    if (['short', 'normal', 'long'].includes(details.answerLength)) out.answerLength = details.answerLength;
    if (typeof details.bulletPoints === 'boolean') out.bulletPoints = details.bulletPoints;
    if (typeof details.jobDescription === 'string' && details.jobDescription.trim())
        out.jobDescription = details.jobDescription.trim().slice(0, 20000);
    if (typeof details.resumeUploadId === 'string' && /^[a-f0-9-]{36}$/.test(details.resumeUploadId)) {
        out.resumeUploadId = details.resumeUploadId;
        if (typeof details.resumeFileName === 'string') out.resumeFileName = details.resumeFileName.slice(0, 160);
    }
    return out;
}

function setupGeminiIpcHandlers(geminiSessionRef, cloudAuth, getMainWindow) {
    // Store the geminiSessionRef globally for reconnection access
    global.geminiSessionRef = geminiSessionRef;
    if (cloudAuth && getMainWindow) {
        require('./cloud-screenshots').setupCloudScreenshots(cloudAuth, getMainWindow, () =>
            currentProviderMode === 'cloud' && isCloudActive() ? currentSessionId : null
        );
    }

    ipcMain.handle('capture-screen-area', async () => {
        try {
            const main = getMainWindow?.() || BrowserWindow.getAllWindows()[0];
            if (!main || main.isDestroyed()) return { success: false, error: 'Window unavailable' };
            const { takeScreenshot } = require('./screenshot-picker');
            const { getCaptureMode } = require('./live-settings');
            const theme = getPreferences().theme === 'light' ? 'light' : 'dark';
            const capture = await takeScreenshot(main, theme, {
                fullScreen: getCaptureMode() === 'full',
            });
            if (!capture) return { success: false, cancelled: true };
            return { success: true, data: capture.bytes.toString('base64') };
        } catch (error) {
            console.error('Error capturing screen area:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('set-voice-listening', async (_event, enabled) => {
        return { success: true, enabled: setVoiceListeningEnabled(enabled) };
    });

    ipcMain.handle('get-voice-listening', async () => {
        return { success: true, enabled: voiceListeningEnabled };
    });

    ipcMain.handle('initialize-cloud', async (event, profile, audioMode, context = '', details = null) => {
        voiceListeningEnabled = true;
        const win = getMainWindow?.();
        const expected = require('node:url').pathToFileURL(require('node:path').join(__dirname, '../index.html')).href;
        if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame || event.senderFrame.url !== expected) {
            return { success: false, error: 'Cloud is unavailable in this window.' };
        }
        try {
            if (!['speaker_only', 'mic_only', 'both'].includes(audioMode)) throw new Error('Choose an audio input in Settings.');
            currentProviderMode = 'cloud';
            const token = await cloudAuth.accessToken();
            if (!['interview', 'sales', 'meeting', 'presentation', 'negotiation', 'exam'].includes(profile))
                throw new Error('Choose a valid meeting role.');
            if (typeof context !== 'string' || context.length > 32000) throw new Error('AI context must be at most 32,000 characters.');
            const sessionDetails = cleanSessionDetails(details);
            const backendSessionId = await connectCloud(token, audioMode, { role: profile, context, details: sessionDetails });
            initializeNewSession(profile, context);
            require('../storage').saveSession(currentSessionId, {
                providerMode: 'cloud',
                backendSessionId,
                cloudUserId: cloudAuth.userId(),
                profile,
                customPrompt: context,
                ...(Object.keys(sessionDetails).length ? { sessionDetails } : {}),
            });
            setOnTurnComplete((transcription, response) => saveConversationTurn(transcription, response));
            return { success: true };
        } catch (error) {
            await closeCloud();
            currentProviderMode = 'byok';
            return { success: false, error: error.message || 'Could not start Cloud.', code: error.code };
        }
    });

    ipcMain.handle('initialize-gemini', async (event, apiKey, customPrompt, profile = 'interview', language = 'en-US') => {
        voiceListeningEnabled = true;
        isUserClosing = false;
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
        currentSessionGeneration++;
        currentProviderMode = 'byok';
        if (!apiKey || !String(apiKey).trim()) {
            if (getCachedGroqApiKey() || getCachedAltApiKey()) {
                currentSystemPrompt = getSystemPrompt(profile, customPrompt, false);
                initializeNewSession(profile, customPrompt);
                sendToRenderer('update-status', 'Ready (Screen / Text mode)');
                return true;
            }
            return false;
        }
        const session = await initializeGeminiSession(apiKey, customPrompt, profile, language);
        if (session) {
            geminiSessionRef.current = session;
            return true;
        }
        return false;
    });

    ipcMain.handle('initialize-local', async (event, localLlmModel, whisperModel, profile, customPrompt) => {
        voiceListeningEnabled = true;
        analytics.capture('local_session_start_requested');
        currentProviderMode = 'local';
        const success = await getLocalAi().initializeLocalSession(localLlmModel, whisperModel, profile, customPrompt);
        analytics.capture(success ? 'local_session_started' : 'local_session_start_failed');
        if (!success) {
            currentProviderMode = 'byok';
        }
        return success;
    });

    ipcMain.handle('cancel-local-initialization', async () => {
        const cancelled = await getLocalAi().cancelLocalInitialization();
        if (cancelled) {
            currentProviderMode = 'byok';
        }
        return cancelled;
    });

    ipcMain.handle('send-audio-content', async (event, { data, mimeType }) => {
        if (!voiceListeningEnabled) {
            return { success: true, paused: true };
        }
        if (currentProviderMode === 'cloud') {
            try {
                const pcmBuffer = Buffer.from(data, 'base64');
                sendCloudAudio(pcmBuffer);
                return { success: true };
            } catch (error) {
                console.error('Error sending cloud audio:', error);
                return { success: false, error: error.message };
            }
        }
        if (currentProviderMode === 'local') {
            try {
                const pcmBuffer = Buffer.from(data, 'base64');
                getLocalAi().processLocalAudio(pcmBuffer);
                return { success: true };
            } catch (error) {
                console.error('Error sending local audio:', error);
                return { success: false, error: error.message };
            }
        }
        if (!geminiSessionRef.current) return { success: false, error: 'No active Gemini session' };
        try {
            process.stdout.write('.');
            await geminiSessionRef.current.sendRealtimeInput({
                audio: { data: data, mimeType: mimeType },
            });
            return { success: true };
        } catch (error) {
            console.error('Error sending system audio:', error);
            return { success: false, error: error.message };
        }
    });

    // Handle microphone audio on a separate channel
    ipcMain.handle('send-mic-audio-content', async (event, { data, mimeType }) => {
        if (!voiceListeningEnabled) {
            return { success: true, paused: true };
        }
        if (currentProviderMode === 'cloud') {
            try {
                const pcmBuffer = Buffer.from(data, 'base64');
                sendCloudAudio(pcmBuffer, 'mic');
                return { success: true };
            } catch (error) {
                console.error('Error sending cloud mic audio:', error);
                return { success: false, error: error.message };
            }
        }
        if (currentProviderMode === 'local') {
            try {
                const pcmBuffer = Buffer.from(data, 'base64');
                getLocalAi().processLocalAudio(pcmBuffer);
                return { success: true };
            } catch (error) {
                console.error('Error sending local mic audio:', error);
                return { success: false, error: error.message };
            }
        }
        if (!geminiSessionRef.current) return { success: false, error: 'No active Gemini session' };
        try {
            process.stdout.write(',');
            await geminiSessionRef.current.sendRealtimeInput({
                audio: { data: data, mimeType: mimeType },
            });
            return { success: true };
        } catch (error) {
            console.error('Error sending mic audio:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('send-image-content', async (event, { data, prompt }) => {
        try {
            if (!data || typeof data !== 'string') {
                console.error('Invalid image data received');
                return { success: false, error: 'Invalid image data' };
            }

            const buffer = Buffer.from(data, 'base64');

            if (buffer.length < 1000) {
                console.error(`Image buffer too small: ${buffer.length} bytes`);
                return { success: false, error: 'Image buffer too small' };
            }

            process.stdout.write('!');

            if (currentProviderMode === 'cloud') {
                const sent = sendCloudImage(data);
                if (!sent) {
                    return { success: false, error: 'Cloud connection not active' };
                }
                return { success: true, model: 'cloud' };
            }

            if (currentProviderMode === 'local') {
                const result = await getLocalAi().sendLocalImage(data, prompt);
                return result;
            }

            const config = getCachedConfig();
            const hasGemini = Boolean(getCachedApiKey());
            const hasGroq = Boolean(getCachedGroqApiKey());
            const hasAlt = Boolean(getCachedAltApiKey());

            const preferred = config.screenProvider || 'auto';
            const providerOrders = {
                alt: ['alt', 'groq', 'gemini'],
                groq: ['groq', 'alt', 'gemini'],
                gemini: ['gemini', 'groq', 'alt'],
                auto: ['gemini', 'groq', 'alt'],
            };
            const order = (providerOrders[preferred] || providerOrders.auto).filter(
                provider => (provider === 'gemini' && hasGemini) || (provider === 'groq' && hasGroq) || (provider === 'alt' && hasAlt)
            );

            if (order.length === 0) {
                return { success: false, error: 'No API key configured for screen analysis' };
            }

            const errors = [];
            for (const provider of order) {
                let result;
                if (provider === 'gemini') {
                    result = await sendImageToGeminiHttp(data, prompt);
                } else if (provider === 'groq') {
                    result = await sendImageToGroq(data, prompt);
                } else if (provider === 'alt') {
                    result = await sendImageToAltProvider(data, prompt);
                }
                if (result?.success) {
                    return result;
                }
                if (result?.error) {
                    errors.push(result.error);
                }
            }

            return {
                success: false,
                error: `${errors[errors.length - 1] || 'All configured screen-analysis providers hit their limit.'} Add or switch an Alternative Vision API key (OpenRouter / Mistral / Custom) on Home → Alternative Vision API.`,
            };
        } catch (error) {
            console.error('Error sending image:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('send-text-message', async (event, text) => {
        if (!text || typeof text !== 'string' || text.trim().length === 0) {
            return { success: false, error: 'Invalid text message' };
        }

        if (currentProviderMode === 'cloud') {
            try {
                console.log('Sending text to cloud:', text);
                sendCloudText(text.trim());
                return { success: true };
            } catch (error) {
                console.error('Error sending cloud text:', error);
                return { success: false, error: error.message };
            }
        }

        if (currentProviderMode === 'local') {
            try {
                console.log('Sending text to local Llama:', text);
                return await getLocalAi().sendLocalText(text.trim());
            } catch (error) {
                console.error('Error sending local text:', error);
                return { success: false, error: error.message };
            }
        }

        try {
            console.log('Sending text message:', text);

            if (hasGroqKey()) {
                sendToGroq(text.trim());
                return { success: true };
            }

            if (getCachedAltApiKey()) {
                const sentAlt = await sendTextToAltProvider(text.trim());
                if (sentAlt) return { success: true };
            }

            if (geminiSessionRef.current) {
                await geminiSessionRef.current.sendRealtimeInput({ text: text.trim() });
                return { success: true };
            }

            return { success: false, error: 'No active AI session configured' };
        } catch (error) {
            console.error('Error sending text:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('start-macos-audio', async event => {
        if (process.platform !== 'darwin') {
            return {
                success: false,
                error: 'macOS audio capture only available on macOS',
            };
        }

        try {
            const success = await startMacOSAudioCapture(geminiSessionRef);
            return { success };
        } catch (error) {
            console.error('Error starting macOS audio capture:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('stop-macos-audio', async event => {
        try {
            stopMacOSAudioCapture();
            return { success: true };
        } catch (error) {
            console.error('Error stopping macOS audio capture:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('close-session', async event => {
        try {
            isUserClosing = true;
            sessionParams = null;
            clearTimeout(reconnectTimer);
            reconnectTimer = null;
            clearTimeout(groqTranscriptionTimer);
            groqTranscriptionTimer = null;
            currentSessionGeneration++;
            voiceListeningEnabled = true;
            groqRequestStartedForTurn = false;
            isInitializingSession = false;
            stopMacOSAudioCapture();

            if (currentProviderMode === 'cloud') {
                await Promise.race([closeCloud().catch(() => { }), new Promise(r => setTimeout(r, 700))]);
                currentProviderMode = 'byok';
                closeTransportLog();
                return { success: true };
            }

            if (currentProviderMode === 'local') {
                analytics.capture('local_session_ended');
                getLocalAi().closeLocalSession();
                currentProviderMode = 'byok';
                closeTransportLog();
                return { success: true };
            }

            // Cleanup session with bounded timeout so a dead socket never hangs close-session
            const activeSession = geminiSessionRef.current;
            geminiSessionRef.current = null;
            if (activeSession) {
                await Promise.race([
                    Promise.resolve(activeSession.close?.()).catch(() => { }),
                    new Promise(r => setTimeout(r, 600)),
                ]);
            }
            closeTransportLog();

            return { success: true };
        } catch (error) {
            console.error('Error closing session:', error);
            return { success: false, error: error.message };
        }
    });

    // Conversation history IPC handlers
    ipcMain.handle('get-current-session', async event => {
        try {
            return { success: true, data: getCurrentSessionData() };
        } catch (error) {
            console.error('Error getting current session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('start-new-session', async event => {
        try {
            initializeNewSession();
            return { success: true, sessionId: currentSessionId };
        } catch (error) {
            console.error('Error starting new session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('update-google-search-setting', async (event, enabled) => {
        try {
            console.log('Google Search setting updated to:', enabled);
            // The setting is already saved in localStorage by the renderer
            // This is just for logging/confirmation
            return { success: true };
        } catch (error) {
            console.error('Error updating Google Search setting:', error);
            return { success: false, error: error.message };
        }
    });
}

module.exports = {
    initializeGeminiSession,
    getEnabledTools,
    getStoredSetting,
    sendToRenderer,
    initializeNewSession,
    saveConversationTurn,
    getCurrentSessionData,
    killExistingSystemAudioDump,
    startMacOSAudioCapture,
    convertStereoToMono,
    stopMacOSAudioCapture,
    sendAudioToGemini,
    sendImageToGeminiHttp,
    setupGeminiIpcHandlers,
    formatSpeakerResults,
    invalidateCredentialsCache,
    invalidateConfigCache,
};
