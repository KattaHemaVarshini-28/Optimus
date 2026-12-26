// renderer.js
const { ipcRenderer } = require('electron');

let mediaStream = null;
let screenshotInterval = null;
let audioContext = null;
let audioProcessor = null;
let micAudioProcessor = null;
let audioBuffer = [];
const SAMPLE_RATE = 24000;
const AUDIO_CHUNK_DURATION = 0.1; // seconds
const BUFFER_SIZE = 4096; // Increased buffer size for smoother audio

let hiddenVideo = null;
let offscreenCanvas = null;
let offscreenContext = null;
let currentImageQuality = 'medium'; // Store current image quality for manual screenshots
let voiceListeningEnabled = true;

const isLinux = process.platform === 'linux';
const isMacOS = process.platform === 'darwin';

// ============ STORAGE API ============
const storage = {
    // Config
    async getConfig() {
        const result = await ipcRenderer.invoke('storage:get-config');
        return result.success ? result.data : {};
    },
    async setConfig(config) {
        return ipcRenderer.invoke('storage:set-config', config);
    },
    async updateConfig(key, value) {
        return ipcRenderer.invoke('storage:update-config', key, value);
    },

    // Credentials
    async getCredentials() {
        const result = await ipcRenderer.invoke('storage:get-credentials');
        return result.success ? result.data : {};
    },
    async setCredentials(credentials) {
        return ipcRenderer.invoke('storage:set-credentials', credentials);
    },
    async getApiKey() {
        const result = await ipcRenderer.invoke('storage:get-api-key');
        return result.success ? result.data : '';
    },
    async setApiKey(apiKey) {
        return ipcRenderer.invoke('storage:set-api-key', apiKey);
    },
    async getGroqApiKey() {
        const result = await ipcRenderer.invoke('storage:get-groq-api-key');
        return result.success ? result.data : '';
    },
    async setGroqApiKey(groqApiKey) {
        return ipcRenderer.invoke('storage:set-groq-api-key', groqApiKey);
    },
    async getAltApiKey() {
        const result = await ipcRenderer.invoke('storage:get-alt-api-key');
        return result.success ? result.data : '';
    },
    async setAltApiKey(altApiKey) {
        return ipcRenderer.invoke('storage:set-alt-api-key', altApiKey);
    },

    // Preferences
    async getPreferences() {
        const result = await ipcRenderer.invoke('storage:get-preferences');
        return result.success ? result.data : {};
    },
    async setPreferences(preferences) {
        return ipcRenderer.invoke('storage:set-preferences', preferences);
    },
    async updatePreference(key, value) {
        return ipcRenderer.invoke('storage:update-preference', key, value);
    },

    // Keybinds
    async getKeybinds() {
        const result = await ipcRenderer.invoke('storage:get-keybinds');
        return result.success ? result.data : null;
    },
    async setKeybinds(keybinds) {
        return ipcRenderer.invoke('storage:set-keybinds', keybinds);
    },

    // Sessions (History)
    async getAllSessions() {
        const result = await ipcRenderer.invoke('storage:get-all-sessions');
        return result.success ? result.data : [];
    },
    async getSession(sessionId) {
        const result = await ipcRenderer.invoke('storage:get-session', sessionId);
        return result.success ? result.data : null;
    },
    async saveSession(sessionId, data) {
        return ipcRenderer.invoke('storage:save-session', sessionId, data);
    },
    async deleteSession(sessionId) {
        return ipcRenderer.invoke('storage:delete-session', sessionId);
    },
    async deleteAllSessions() {
        return ipcRenderer.invoke('storage:delete-all-sessions');
    },

    // Clear all
    async clearAll() {
        const result = await ipcRenderer.invoke('storage:clear-all');
        if (!result.success) throw new Error(result.error || 'Could not clear local data.');
        return result;
    },

    // Limits
    async getTodayLimits() {
        const result = await ipcRenderer.invoke('storage:get-today-limits');
        return result.success ? result.data : { flash: { count: 0 }, flashLite: { count: 0 } };
    },
};

// Cache for preferences to avoid async calls in hot paths
let preferencesCache = null;

async function loadPreferencesCache() {
    preferencesCache = await storage.getPreferences();
    return preferencesCache;
}

// Initialize preferences cache
loadPreferencesCache();

function convertFloat32ToInt16(float32Array) {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
        const s = Math.max(-1, Math.min(1, float32Array[i]));
        int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return int16Array;
}

function arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

async function initializeGemini(profile = 'interview', language = 'en-US') {
    const apiKey = await storage.getApiKey();
    if (apiKey) {
        const prefs = await storage.getPreferences();
        const success = await ipcRenderer.invoke('initialize-gemini', apiKey, prefs.customPrompt || '', profile, language);
        if (success) {
            cheatingDaddy.setStatus('Live');
            return true;
        } else {
            cheatingDaddy.setStatus('error');
            return false;
        }
    }
    return false;
}

async function initializeLocal(profile = 'interview') {
    const prefs = await storage.getPreferences();
    const localLlmModel = prefs.localLlmModel || 'unsloth/Qwen3.5-4B-GGUF:Q4_K_M';
    const whisperModel = prefs.whisperModel || 'tiny.en';
    const customPrompt = prefs.customPrompt || '';

    const success = await ipcRenderer.invoke('initialize-local', localLlmModel, whisperModel, profile, customPrompt);
    if (success) {
        cheatingDaddy.setStatus('Local AI Live');
        return true;
    } else {
        cheatingDaddy.setStatus('error');
        return false;
    }
}

async function cancelLocalInitialization() {
    return ipcRenderer.invoke('cancel-local-initialization');
}

let cloudCapture = false;
let cloudMicStream = null;
let cloudMicContext = null;

async function initializeCloud(profile = 'interview', details = null) {
    const prefs = await storage.getPreferences();
    const result = await ipcRenderer.invoke('initialize-cloud', profile, prefs.audioMode || 'speaker_only', prefs.customPrompt || '', details);
    if (!result.success) {
        const error = new Error(result.error || 'Could not start Cloud.');
        if (result.code) error.code = result.code;
        throw error;
    }
    return true;
}

async function startCloudCapture() {
    cloudCapture = true;
    voiceListeningEnabled = true;
    const prefs = await storage.getPreferences();
    const mode = prefs.audioMode || 'speaker_only';
    try {
        if (mode !== 'mic_only') {
            if (isMacOS) {
                const result = await ipcRenderer.invoke('start-macos-audio');
                if (!result.success) throw new Error(result.error);
            } else {
                mediaStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { sampleRate: SAMPLE_RATE, channelCount: 1 } });
                if (!mediaStream.getAudioTracks().length)
                    throw new Error('System audio is unavailable. Select Microphone Only in Settings or enable system audio sharing.');
                setupLinuxSystemAudioProcessing();
            }
        }
        if (mode !== 'speaker_only') {
            cloudMicStream = await navigator.mediaDevices.getUserMedia({
                audio: { sampleRate: SAMPLE_RATE, channelCount: 1, echoCancellation: true },
                video: false,
            });
            setupLinuxMicProcessing(cloudMicStream);
        }
        cheatingDaddy.setStatus('Listening...');
    } catch (error) {
        stopCapture();
        await ipcRenderer.invoke('close-session');
        throw error;
    }
}

ipcRenderer.on('cloud-session-ended', async (_event, payload) => {
    const message = typeof payload === 'string' ? payload : payload?.message || 'Cloud session ended.';
    const code = typeof payload === 'object' && payload ? payload.code || 'disconnected' : 'disconnected';
    if (!cloudCapture) return;
    stopCapture();
    await ipcRenderer.invoke('close-session');
    cheatingDaddy.setStatus(message);
    const app = cheatingDaddy.element();
    if (app) {
        app.handleCloudSessionEnded?.({ message, code });
    }
});

// Listen for status updates
ipcRenderer.on('update-status', (event, status) => {
    console.log('Status update:', status);
    cheatingDaddy.setStatus(status);
});

async function startCapture(screenshotIntervalSeconds = 5, imageQuality = 'medium') {
    currentImageQuality = imageQuality;
    voiceListeningEnabled = true;

    await loadPreferencesCache();
    const audioMode = preferencesCache.audioMode || 'speaker_only';

    console.log(`[AudioMode] Starting capture with audioMode="${audioMode}"`);

    const wantSystemAudio = audioMode === 'speaker_only' || audioMode === 'both';
    const wantMicAudio = audioMode === 'mic_only' || audioMode === 'both';

    try {
        if (isMacOS) {
            console.log('Starting macOS capture...');

            if (wantSystemAudio) {
                const audioResult = await ipcRenderer.invoke('start-macos-audio');
                if (!audioResult.success) {
                    throw new Error('Failed to start macOS audio capture: ' + audioResult.error);
                }
                console.log('[AudioMode] macOS system audio capture started (SystemAudioDump)');
            } else {
                console.log('[AudioMode] macOS system audio skipped (mic_only mode)');
            }

            mediaStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    frameRate: 1,
                    width: { ideal: 1920 },
                    height: { ideal: 1080 },
                },
                audio: false,
            });

            console.log('macOS screen capture started');

            if (wantMicAudio) {
                let micStream = null;
                try {
                    micStream = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            sampleRate: SAMPLE_RATE,
                            channelCount: 1,
                            echoCancellation: true,
                            noiseSuppression: true,
                            autoGainControl: true,
                        },
                        video: false,
                    });
                    console.log('[AudioMode] macOS microphone capture started');
                    setupLinuxMicProcessing(micStream);
                } catch (micError) {
                    console.warn('Failed to get microphone access on macOS:', micError);
                }
            }
        } else if (isLinux) {
            if (wantSystemAudio) {
                try {
                    mediaStream = await navigator.mediaDevices.getDisplayMedia({
                        video: {
                            frameRate: 1,
                            width: { ideal: 1920 },
                            height: { ideal: 1080 },
                        },
                        audio: {
                            sampleRate: SAMPLE_RATE,
                            channelCount: 1,
                            echoCancellation: false,
                            noiseSuppression: false,
                            autoGainControl: false,
                        },
                    });

                    console.log('[AudioMode] Linux system audio capture via getDisplayMedia succeeded');
                    setupLinuxSystemAudioProcessing();
                } catch (systemAudioError) {
                    console.warn('System audio via getDisplayMedia failed, trying screen-only capture:', systemAudioError);
                    mediaStream = await navigator.mediaDevices.getDisplayMedia({
                        video: {
                            frameRate: 1,
                            width: { ideal: 1920 },
                            height: { ideal: 1080 },
                        },
                        audio: false,
                    });
                }
            } else {
                console.log('[AudioMode] Linux system audio skipped (mic_only mode)');
                mediaStream = await navigator.mediaDevices.getDisplayMedia({
                    video: {
                        frameRate: 1,
                        width: { ideal: 1920 },
                        height: { ideal: 1080 },
                    },
                    audio: false,
                });
            }

            if (wantMicAudio) {
                let micStream = null;
                try {
                    micStream = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            sampleRate: SAMPLE_RATE,
                            channelCount: 1,
                            echoCancellation: true,
                            noiseSuppression: true,
                            autoGainControl: true,
                        },
                        video: false,
                    });

                    console.log('[AudioMode] Linux microphone capture started');
                    setupLinuxMicProcessing(micStream);
                } catch (micError) {
                    console.warn('Failed to get microphone access on Linux:', micError);
                }
            }

            console.log(
                'Linux capture started - system audio:',
                wantSystemAudio && mediaStream.getAudioTracks().length > 0,
                'microphone:',
                wantMicAudio
            );
        } else {
            // Windows - always request loopback audio from getDisplayMedia because
            // the setDisplayMediaRequestHandler unconditionally provides audio:'loopback'.
            try {
                mediaStream = await navigator.mediaDevices.getDisplayMedia({
                    video: {
                        frameRate: 1,
                        width: { ideal: 1920 },
                        height: { ideal: 1080 },
                    },
                    audio: {
                        sampleRate: SAMPLE_RATE,
                        channelCount: 1,
                        echoCancellation: true,
                        noiseSuppression: true,
                        autoGainControl: true,
                    },
                });
                console.log('[AudioMode] Windows display media obtained');
            } catch (dispErr) {
                console.warn('Display media capture failed on Windows:', dispErr);
                mediaStream = null;
            }

            let micStream = null;
            if (wantMicAudio) {
                try {
                    micStream = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            sampleRate: SAMPLE_RATE,
                            channelCount: 1,
                            echoCancellation: true,
                            noiseSuppression: true,
                            autoGainControl: true,
                        },
                        video: false,
                    });
                    console.log('[AudioMode] Windows microphone capture started');
                } catch (micError) {
                    console.warn('Failed to get microphone access on Windows:', micError);
                }
            }

            const hasSystemAudio = wantSystemAudio && mediaStream && mediaStream.getAudioTracks().length > 0;
            const hasMicAudio = wantMicAudio && micStream && micStream.getAudioTracks().length > 0;

            if (hasSystemAudio && hasMicAudio) {
                setupMixedWindowsAudioProcessing(mediaStream, micStream);
                console.log('[AudioMode] Mixed Windows speaker + microphone processing ACTIVE');
            } else if (hasSystemAudio) {
                setupWindowsLoopbackProcessing();
                console.log('[AudioMode] Windows loopback audio processing ACTIVE - sending speaker audio');
            } else if (hasMicAudio) {
                setupLinuxMicProcessing(micStream);
                console.log('[AudioMode] Windows microphone audio processing ACTIVE');
            } else {
                console.warn('[AudioMode] No active audio tracks found on Windows');
            }
        }

        console.log('MediaStream obtained:', {
            hasVideo: Boolean(mediaStream?.getVideoTracks().length),
            hasAudio: Boolean(mediaStream?.getAudioTracks().length),
            videoTrack: mediaStream?.getVideoTracks()[0]?.getSettings(),
            audioMode: audioMode,
        });

        console.log('Manual mode enabled - screenshots will be captured on demand only');
    } catch (err) {
        console.error('Error starting capture:', err);
        cheatingDaddy.setStatus('error');
    }
}

function connectSilentProcessor(ctx, processor) {
    const muteGain = ctx.createGain();
    muteGain.gain.value = 0;
    processor.connect(muteGain);
    muteGain.connect(ctx.destination);
    if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
    }
}

function setupMixedWindowsAudioProcessing(systemStream, micStream) {
    audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
    const mixer = audioContext.createGain();
    mixer.gain.value = 1.0;

    const systemSource = audioContext.createMediaStreamSource(systemStream);
    const micSource = audioContext.createMediaStreamSource(micStream);
    systemSource.connect(mixer);
    micSource.connect(mixer);

    audioProcessor = audioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);
    let localBuffer = [];
    const samplesPerChunk = SAMPLE_RATE * AUDIO_CHUNK_DURATION;

    let audioSendInFlight = false;
    audioProcessor.onaudioprocess = async e => {
        if (!voiceListeningEnabled) {
            localBuffer = [];
            return;
        }
        const inputData = e.inputBuffer.getChannelData(0);
        localBuffer.push(...inputData);
        if (audioSendInFlight) return;
        audioSendInFlight = true;
        try {
            while (localBuffer.length >= samplesPerChunk) {
                const chunk = localBuffer.splice(0, samplesPerChunk);
                const pcmData16 = convertFloat32ToInt16(chunk);
                const base64Data = arrayBufferToBase64(pcmData16.buffer);

                await ipcRenderer.invoke('send-mic-audio-content', {
                    data: base64Data,
                    mimeType: 'audio/pcm;rate=24000',
                });
            }
        } finally {
            audioSendInFlight = false;
        }
    };

    mixer.connect(audioProcessor);
    connectSilentProcessor(audioContext, audioProcessor);
}

function setupLinuxMicProcessing(micStream) {
    const micAudioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
    if (cloudCapture) cloudMicContext = micAudioContext;
    const micSource = micAudioContext.createMediaStreamSource(micStream);
    const micProcessor = micAudioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);

    let audioBuffer = [];
    const samplesPerChunk = SAMPLE_RATE * AUDIO_CHUNK_DURATION;

    let micSendInFlight = false;
    micProcessor.onaudioprocess = async e => {
        if (!voiceListeningEnabled) {
            audioBuffer = [];
            return;
        }
        const inputData = e.inputBuffer.getChannelData(0);
        audioBuffer.push(...inputData);
        if (micSendInFlight) return;
        micSendInFlight = true;
        try {
            while (audioBuffer.length >= samplesPerChunk) {
                const chunk = audioBuffer.splice(0, samplesPerChunk);
                const pcmData16 = convertFloat32ToInt16(chunk);
                const base64Data = arrayBufferToBase64(pcmData16.buffer);

                await ipcRenderer.invoke('send-mic-audio-content', {
                    data: base64Data,
                    mimeType: 'audio/pcm;rate=24000',
                });
            }
        } finally {
            micSendInFlight = false;
        }
    };

    micSource.connect(micProcessor);
    connectSilentProcessor(micAudioContext, micProcessor);

    micAudioProcessor = micProcessor;
}

function setupLinuxSystemAudioProcessing() {
    audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
    const source = audioContext.createMediaStreamSource(mediaStream);
    audioProcessor = audioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);

    let audioBuffer = [];
    const samplesPerChunk = SAMPLE_RATE * AUDIO_CHUNK_DURATION;
    let sysSendInFlight = false;

    audioProcessor.onaudioprocess = async e => {
        if (!voiceListeningEnabled) {
            audioBuffer = [];
            return;
        }
        const inputData = e.inputBuffer.getChannelData(0);
        audioBuffer.push(...inputData);
        if (sysSendInFlight) return;
        sysSendInFlight = true;
        try {
            while (audioBuffer.length >= samplesPerChunk) {
                const chunk = audioBuffer.splice(0, samplesPerChunk);
                const pcmData16 = convertFloat32ToInt16(chunk);
                const base64Data = arrayBufferToBase64(pcmData16.buffer);

                await ipcRenderer.invoke('send-audio-content', {
                    data: base64Data,
                    mimeType: 'audio/pcm;rate=24000',
                });
            }
        } finally {
            sysSendInFlight = false;
        }
    };

    source.connect(audioProcessor);
    connectSilentProcessor(audioContext, audioProcessor);
}

function setupWindowsLoopbackProcessing() {
    audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
    const source = audioContext.createMediaStreamSource(mediaStream);
    audioProcessor = audioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);

    let audioBuffer = [];
    const samplesPerChunk = SAMPLE_RATE * AUDIO_CHUNK_DURATION;
    let winSendInFlight = false;

    audioProcessor.onaudioprocess = async e => {
        if (!voiceListeningEnabled) {
            audioBuffer = [];
            return;
        }
        const inputData = e.inputBuffer.getChannelData(0);
        audioBuffer.push(...inputData);
        if (winSendInFlight) return;
        winSendInFlight = true;
        try {
            while (audioBuffer.length >= samplesPerChunk) {
                const chunk = audioBuffer.splice(0, samplesPerChunk);
                const pcmData16 = convertFloat32ToInt16(chunk);
                const base64Data = arrayBufferToBase64(pcmData16.buffer);

                await ipcRenderer.invoke('send-audio-content', {
                    data: base64Data,
                    mimeType: 'audio/pcm;rate=24000',
                });
            }
        } finally {
            winSendInFlight = false;
        }
    };

    source.connect(audioProcessor);
    connectSilentProcessor(audioContext, audioProcessor);
}

async function captureScreenshot(imageQuality = 'medium', isManual = false) {
    console.log(`Capturing ${isManual ? 'manual' : 'automated'} screenshot...`);
    if (!mediaStream) return;

    if (!hiddenVideo) {
        hiddenVideo = document.createElement('video');
        hiddenVideo.srcObject = mediaStream;
        hiddenVideo.muted = true;
        hiddenVideo.playsInline = true;
        await hiddenVideo.play();

        await new Promise(resolve => {
            if (hiddenVideo.readyState >= 2) return resolve();
            hiddenVideo.onloadedmetadata = () => resolve();
        });

        offscreenCanvas = document.createElement('canvas');
        offscreenCanvas.width = hiddenVideo.videoWidth;
        offscreenCanvas.height = hiddenVideo.videoHeight;
        offscreenContext = offscreenCanvas.getContext('2d');
    }

    if (hiddenVideo.readyState < 2) {
        console.warn('Video not ready yet, skipping screenshot');
        return;
    }

    const MAX_WIDTH = 1280;
    const srcW = hiddenVideo.videoWidth;
    const srcH = hiddenVideo.videoHeight;
    let destW = srcW;
    let destH = srcH;
    if (srcW > MAX_WIDTH) {
        destW = MAX_WIDTH;
        destH = Math.round(srcH * (MAX_WIDTH / srcW));
    }
    offscreenCanvas.width = destW;
    offscreenCanvas.height = destH;
    offscreenContext.drawImage(hiddenVideo, 0, 0, destW, destH);

    const imageData = offscreenContext.getImageData(0, 0, 1, 1);
    const isBlank = imageData.data.every((value, index) => {
        return index === 3 ? true : value === 0;
    });

    if (isBlank) {
        console.warn('Screenshot appears to be blank/black');
    }

    let qualityValue;
    switch (imageQuality) {
        case 'high':
            qualityValue = 0.85;
            break;
        case 'medium':
            qualityValue = 0.6;
            break;
        case 'low':
            qualityValue = 0.4;
            break;
        default:
            qualityValue = 0.6;
    }

    offscreenCanvas.toBlob(
        async blob => {
            if (!blob) {
                console.error('Failed to create blob from canvas');
                return;
            }

            const reader = new FileReader();
            reader.onloadend = async () => {
                const base64data = reader.result.split(',')[1];

                if (!base64data || base64data.length < 100) {
                    console.error('Invalid base64 data generated');
                    return;
                }

                const result = await ipcRenderer.invoke('send-image-content', {
                    data: base64data,
                });

                if (result.success) {
                    console.log(`Image sent successfully (${offscreenCanvas.width}x${offscreenCanvas.height})`);
                } else {
                    console.error('Failed to send image:', result.error);
                }
            };
            reader.readAsDataURL(blob);
        },
        'image/jpeg',
        qualityValue
    );
}

const MANUAL_SCREENSHOT_PROMPT = `Help me on this page, give me the answer no bs, complete answer.
So if its a code question, give me the approach in few bullet points, then the entire code. Also if theres anything else i need to know, tell me.
If its a question about the website, give me the answer no bs, complete answer.
If its a mcq question, give me the answer no bs, complete answer.`;

async function captureManualScreenshot(imageQuality = null) {
    if (cloudCapture) {
        cheatingDaddy.setStatus('Capturing screen...');
        const result = await ipcRenderer.invoke('cloud-analyze-screen');
        cheatingDaddy.setStatus(result.success || result.cancelled ? 'Listening...' : result.error);
        return;
    }

    console.log('Manual screenshot triggered');

    // Use the interactive area picker (or full screen when configured in Live Settings)
    try {
        cheatingDaddy.setStatus('Capturing screen...');
        const picked = await ipcRenderer.invoke('capture-screen-area');
        if (picked?.cancelled) {
            cheatingDaddy.setStatus('Listening...');
            return;
        }
        if (picked?.success && picked.data) {
            cheatingDaddy.setStatus('Analyzing screenshot...');
            const result = await ipcRenderer.invoke('send-image-content', {
                data: picked.data,
                prompt: MANUAL_SCREENSHOT_PROMPT,
            });
            if (result.success) {
                console.log(`Image response completed from ${result.model}`);
                cheatingDaddy.setStatus('Listening...');
            } else {
                console.error('Failed to get image response:', result.error);
                cheatingDaddy.addNewResponse(`Error: ${result.error}`);
                cheatingDaddy.setStatus('Error');
            }
            return;
        }
    } catch (pickerError) {
        console.warn('Area picker capture fallback to mediaStream:', pickerError);
    }

    // Fallback to active mediaStream capture
    const quality = imageQuality || currentImageQuality;

    if (!mediaStream) {
        console.error('No media stream available');
        return;
    }

    if (!hiddenVideo) {
        hiddenVideo = document.createElement('video');
        hiddenVideo.srcObject = mediaStream;
        hiddenVideo.muted = true;
        hiddenVideo.playsInline = true;
        await hiddenVideo.play();

        await new Promise(resolve => {
            if (hiddenVideo.readyState >= 2) return resolve();
            hiddenVideo.onloadedmetadata = () => resolve();
        });

        offscreenCanvas = document.createElement('canvas');
        offscreenCanvas.width = hiddenVideo.videoWidth;
        offscreenCanvas.height = hiddenVideo.videoHeight;
        offscreenContext = offscreenCanvas.getContext('2d');
    }

    if (hiddenVideo.readyState < 2) {
        console.warn('Video not ready yet, skipping screenshot');
        return;
    }

    const MAX_WIDTH = 1024;
    const srcW = hiddenVideo.videoWidth;
    const srcH = hiddenVideo.videoHeight;
    let destW = srcW;
    let destH = srcH;
    if (srcW > MAX_WIDTH) {
        destW = MAX_WIDTH;
        destH = Math.round(srcH * (MAX_WIDTH / srcW));
    }
    offscreenCanvas.width = destW;
    offscreenCanvas.height = destH;
    offscreenContext.drawImage(hiddenVideo, 0, 0, destW, destH);

    let qualityValue;
    switch (quality) {
        case 'high':
            qualityValue = 0.75;
            break;
        case 'medium':
            qualityValue = 0.55;
            break;
        case 'low':
            qualityValue = 0.4;
            break;
        default:
            qualityValue = 0.55;
    }

    await new Promise(resolve => {
        offscreenCanvas.toBlob(
            async blob => {
                if (!blob) {
                    console.error('Failed to create blob from canvas');
                    resolve();
                    return;
                }

                const reader = new FileReader();
                reader.onloadend = async () => {
                    try {
                        const base64data = reader.result.split(',')[1];
                        if (!base64data || base64data.length < 100) {
                            console.error('Invalid base64 data generated');
                            return;
                        }

                        console.log(`Sending image: ${destW}x${destH}, ~${Math.round(base64data.length / 1024)}KB`);
                        const result = await ipcRenderer.invoke('send-image-content', {
                            data: base64data,
                            prompt: MANUAL_SCREENSHOT_PROMPT,
                        });

                        if (result.success) {
                            console.log(`Image response completed from ${result.model}`);
                        } else {
                            console.error('Failed to get image response:', result.error);
                            cheatingDaddy.addNewResponse(`Error: ${result.error}`);
                        }
                    } finally {
                        resolve();
                    }
                };
                reader.readAsDataURL(blob);
            },
            'image/jpeg',
            qualityValue
        );
    });
}

window.captureManualScreenshot = captureManualScreenshot;

function stopCapture() {
    cloudCapture = false;
    try {
        cloudMicStream?.getTracks().forEach(track => track.stop());
    } catch {}
    cloudMicStream = null;
    try {
        cloudMicContext?.close()?.catch?.(() => {});
    } catch {}
    cloudMicContext = null;
    if (screenshotInterval) {
        clearInterval(screenshotInterval);
        screenshotInterval = null;
    }

    try {
        audioProcessor?.disconnect();
    } catch {}
    audioProcessor = null;

    try {
        micAudioProcessor?.disconnect();
    } catch {}
    micAudioProcessor = null;

    try {
        audioContext?.close()?.catch?.(() => {});
    } catch {}
    audioContext = null;

    try {
        mediaStream?.getTracks().forEach(track => track.stop());
    } catch {}
    mediaStream = null;

    if (isMacOS) {
        ipcRenderer.invoke('stop-macos-audio').catch(err => {
            console.error('Error stopping macOS audio:', err);
        });
    }

    if (hiddenVideo) {
        hiddenVideo.pause();
        hiddenVideo.srcObject = null;
        hiddenVideo = null;
    }
    offscreenCanvas = null;
    offscreenContext = null;
}

async function sendTextMessage(text) {
    if (!text || text.trim().length === 0) {
        console.warn('Cannot send empty text message');
        return { success: false, error: 'Empty message' };
    }

    try {
        const result = await ipcRenderer.invoke('send-text-message', text);
        if (result.success) {
            console.log('Text message sent successfully');
        } else {
            console.error('Failed to send text message:', result.error);
        }
        return result;
    } catch (error) {
        console.error('Error sending text message:', error);
        return { success: false, error: error.message };
    }
}

ipcRenderer.on('save-conversation-turn', async (event, data) => {
    try {
        await storage.saveSession(data.sessionId, { conversationHistory: data.fullHistory });
        console.log('Conversation session saved:', data.sessionId);
    } catch (error) {
        console.error('Error saving conversation session:', error);
    }
});

ipcRenderer.on('save-session-context', async (event, data) => {
    try {
        await storage.saveSession(data.sessionId, {
            profile: data.profile,
            customPrompt: data.customPrompt,
        });
        console.log('Session context saved:', data.sessionId, 'profile:', data.profile);
    } catch (error) {
        console.error('Error saving session context:', error);
    }
});

ipcRenderer.on('save-screen-analysis', async (event, data) => {
    try {
        await storage.saveSession(data.sessionId, {
            screenAnalysisHistory: data.fullHistory,
            profile: data.profile,
            customPrompt: data.customPrompt,
        });
        console.log('Screen analysis saved:', data.sessionId);
    } catch (error) {
        console.error('Error saving screen analysis:', error);
    }
});

ipcRenderer.on('stop-capture-for-reset', () => stopCapture());

ipcRenderer.on('clear-sensitive-data', async () => {
    console.log('Clearing all data...');
    await storage.clearAll();
});

function handleShortcut(shortcutKey) {
    const currentView = cheatingDaddy.getCurrentView();

    if (shortcutKey === 'ctrl+enter' || shortcutKey === 'cmd+enter') {
        if (currentView === 'main') {
            const app = cheatingDaddy.element();
            if (app?._cloudHomeSelected) app.handleCloudStart();
            else app?.handleStart();
        } else {
            cheatingDaddy.element().shadowRoot.querySelector('assistant-view')?.handleScreenAnswer();
        }
    }
}

const cheatingDaddyApp = document.querySelector('cheating-daddy-app');

const appearance = {
    theme: 'dark',
    transparency: 0.95,
    applyTheme(theme) {
        this.theme = theme === 'light' ? 'light' : 'dark';
        document.documentElement.dataset.theme = this.theme;
        this.applyTransparency(this.transparency);
    },
    applyTransparency(value = 0.95) {
        const alpha = Number.isFinite(Number(value)) ? Math.max(0, Math.min(1, Number(value))) : 0.95;
        this.transparency = alpha;
        const isDark = this.theme === 'dark';
        const rgb = isDark ? '11, 11, 12' : '255, 255, 255';
        const surfaceRgb = isDark ? '18, 18, 21' : '255, 255, 255';
        const elevatedRgb = isDark ? '24, 24, 27' : '245, 245, 248';
        const rootStyle = document.documentElement.style;
        rootStyle.setProperty('--bg-alpha', String(alpha));
        rootStyle.setProperty('--bg-app', `rgba(${rgb}, ${alpha})`);
        rootStyle.setProperty('--bg-surface-translucent', `rgba(${surfaceRgb}, ${alpha})`);
        rootStyle.setProperty('--bg-elevated-translucent', `rgba(${elevatedRgb}, ${alpha})`);
    },
    async load() {
        try {
            const prefs = await storage.getPreferences();
            this.applyTheme(prefs.theme);
            this.applyTransparency(prefs.backgroundTransparency ?? 0.95);
            const fontSize = Number(prefs.fontSize);
            document.documentElement.style.setProperty('--response-font-size', `${Number.isFinite(fontSize) ? fontSize : 20}px`);
        } catch {
            this.applyTheme('dark');
            this.applyTransparency(0.95);
        }
    },
};

ipcRenderer.on('live-appearance-changed', (_event, { key, value }) => {
    const customizeView = cheatingDaddyApp?.shadowRoot?.querySelector('customize-view');
    if (key === 'theme') {
        appearance.applyTheme(value);
        if (customizeView) customizeView.theme = value === 'light' ? 'light' : 'dark';
    }
    if (key === 'backgroundTransparency') {
        appearance.applyTransparency(value);
        if (customizeView) customizeView.backgroundTransparency = Number(value);
    }
    if (key === 'fontSize') {
        document.documentElement.style.setProperty('--response-font-size', `${value}px`);
        if (customizeView) customizeView.fontSize = Number(value);
    }
});

let cachedDashboardUrl = 'https://cheatingdaddy.com/dashboard';
async function authRequest(channel, ...args) {
    const result = await ipcRenderer.invoke(channel, ...args);
    if (!result.success) {
        const error = new Error(result.error || 'Login could not be completed.');
        if (result.code) error.code = result.code;
        throw error;
    }
    if (result.data?.dashboardUrl) {
        cachedDashboardUrl = result.data.dashboardUrl;
        cheatingDaddy.dashboardUrl = cachedDashboardUrl;
    }
    return result.data;
}
const auth = {
    status: () => authRequest('auth:status'),
    sendCode: email => authRequest('auth:send-code', email),
    verifyCode: (email, code) => authRequest('auth:verify-code', email, code),
    logout: () => authRequest('auth:logout'),
};

const reports = {
    get: sessionId => authRequest('cloud-report:get', sessionId),
    generate: (sessionId, force = false) => authRequest('cloud-report:generate', sessionId, force),
};

const documents = {
    parse: async file => {
        const data = new Uint8Array(await file.arrayBuffer());
        const result = await ipcRenderer.invoke('documents:parse', { name: file.name, data });
        if (!result?.success) throw new Error(result?.error || 'This file could not be read.');
        return result.data;
    },
};

const promo = {
    get: () => ipcRenderer.invoke('promo:get').catch(() => null),
    open: id => ipcRenderer.invoke('promo:open', id).catch(() => false),
    viewed: id => ipcRenderer.send('promo:viewed', id),
};

async function setVoiceListening(enabled) {
    voiceListeningEnabled = Boolean(enabled);
    try {
        return await ipcRenderer.invoke('set-voice-listening', voiceListeningEnabled);
    } catch (error) {
        console.error('Error setting voice listening:', error);
        return { success: false, error: error.message };
    }
}

const cheatingDaddy = {
    auth,
    reports,
    promo,
    documents,
    dashboardUrl: cachedDashboardUrl,
    getVersion: async () => ipcRenderer.invoke('get-app-version'),
    element: () => cheatingDaddyApp,
    e: () => cheatingDaddyApp,
    getCurrentView: () => cheatingDaddyApp.currentView,
    getLayoutMode: () => cheatingDaddyApp.layoutMode,
    setStatus: text => cheatingDaddyApp.setStatus(text),
    addNewResponse: response => cheatingDaddyApp.addNewResponse(response),
    updateCurrentResponse: response => cheatingDaddyApp.updateCurrentResponse(response),
    initializeGemini,
    initializeCloud,
    startCloudCapture,
    initializeLocal,
    cancelLocalInitialization,
    startCapture,
    stopCapture,
    setVoiceListening,
    readClipboardText: () => ipcRenderer.invoke('clipboard-read-text'),
    sendTextMessage,
    handleShortcut,
    storage,
    appearance,
    refreshPreferencesCache: loadPreferencesCache,
    isLinux: isLinux,
    isMacOS: isMacOS,
};

window.optimus = cheatingDaddy;
window.cheatingDaddy = cheatingDaddy;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => appearance.load());
} else {
    appearance.load();
}
