const fs = require('fs');
const path = require('path');
const os = require('os');

const CONFIG_VERSION = 1;

// Default values
const DEFAULT_CONFIG = {
    configVersion: CONFIG_VERSION,
    onboarded: false,
    layout: 'normal',
    geminiLiveModel: 'gemini-3.1-flash-live-preview',
    groqModel: 'qwen/qwen3.8-27b',
    groqImageModel: 'qwen/qwen3.8-27b',
    disableGroqThinking: true,
    screenProvider: 'auto',
    altProviderPreset: 'openrouter',
    altBaseUrl: 'https://openrouter.ai/api/v1',
    altModel: 'openrouter/free',
};

const DEFAULT_CREDENTIALS = {
    apiKey: '',
    groqApiKey: '',
    altApiKey: '',
};

const DEFAULT_PREFERENCES = {
    customPrompt: '',
    providerMode: 'byok',
    lastOpenedLocal: false,
    selectedProfile: 'interview',
    selectedLanguage: 'en-US',
    selectedScreenshotInterval: '5',
    selectedImageQuality: 'medium',
    theme: 'dark',
    advancedMode: false,
    audioMode: 'speaker_only',
    fontSize: 20,
    backgroundTransparency: 0.95,
    googleSearchEnabled: false,
    localLlmModel: 'unsloth/Qwen3.5-4B-GGUF:Q4_K_M',
    whisperModel: 'tiny.en',
    // Cloud start dialog, remembered between sessions.
    meetingPlatform: '',
    answerLength: 'normal',
    bulletPoints: false,
    captureMode: 'full',
};

const DEFAULT_KEYBINDS = null; // null means use system defaults

const DEFAULT_LIMITS = {
    data: [], // Array of { date: 'YYYY-MM-DD', flash: { count }, flashLite: { count }, groq: { 'qwen3-32b': { chars, limit }, 'gpt-oss-120b': { chars, limit }, 'gpt-oss-20b': { chars, limit } }, gemini: { 'gemma-4-26b-a4b-it': { chars } } }
};

// Get the config directory path based on OS
function getConfigDir() {
    const platform = os.platform();
    let configDir;

    if (platform === 'win32') {
        configDir = path.join(os.homedir(), 'AppData', 'Roaming', 'optimus-config');
    } else if (platform === 'darwin') {
        configDir = path.join(os.homedir(), 'Library', 'Application Support', 'optimus-config');
    } else {
        configDir = path.join(os.homedir(), '.config', 'optimus-config');
    }

    // Auto-migrate from cheating-daddy-config if optimus-config does not exist yet
    try {
        if (!fs.existsSync(configDir)) {
            let oldDir;
            if (platform === 'win32') {
                oldDir = path.join(os.homedir(), 'AppData', 'Roaming', 'cheating-daddy-config');
            } else if (platform === 'darwin') {
                oldDir = path.join(os.homedir(), 'Library', 'Application Support', 'cheating-daddy-config');
            } else {
                oldDir = path.join(os.homedir(), '.config', 'cheating-daddy-config');
            }

            if (fs.existsSync(oldDir)) {
                fs.cpSync(oldDir, configDir, { recursive: true });
                console.log('Migrated settings from cheating-daddy-config to optimus-config');
            }
        }
    } catch (e) {
        console.warn('Migration note:', e.message);
    }

    return configDir;
}

// File paths
function getConfigPath() {
    return path.join(getConfigDir(), 'config.json');
}

function getCredentialsPath() {
    return path.join(getConfigDir(), 'credentials.json');
}

function getPreferencesPath() {
    return path.join(getConfigDir(), 'preferences.json');
}

function getKeybindsPath() {
    return path.join(getConfigDir(), 'keybinds.json');
}

function getLimitsPath() {
    return path.join(getConfigDir(), 'limits.json');
}

function getHistoryDir() {
    return path.join(getConfigDir(), 'history');
}

// Helper to read JSON file safely
function readJsonFile(filePath, defaultValue) {
    try {
        if (fs.existsSync(filePath)) {
            const data = fs.readFileSync(filePath, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.warn(`Error reading ${filePath}:`, error.message);
    }
    return defaultValue;
}

// Helper to write JSON file safely
function writeJsonFile(filePath, data) {
    try {
        const dir = path.dirname(filePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error(`Error writing ${filePath}:`, error.message);
        return false;
    }
}

// Check if we need to reset (no configVersion or wrong version)
function needsReset() {
    const configPath = getConfigPath();
    if (!fs.existsSync(configPath)) {
        return true;
    }

    try {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        return !config.configVersion || config.configVersion !== CONFIG_VERSION;
    } catch {
        return true;
    }
}

// Wipe and reinitialize the config directory
function resetConfigDir() {
    const configDir = getConfigDir();

    console.log('Resetting config directory...');

    // Remove existing directory if it exists
    if (fs.existsSync(configDir)) {
        fs.rmSync(configDir, { recursive: true, force: true });
    }

    // Create fresh directory structure
    fs.mkdirSync(configDir, { recursive: true });
    fs.mkdirSync(getHistoryDir(), { recursive: true });

    // Initialize with defaults
    writeJsonFile(getConfigPath(), DEFAULT_CONFIG);
    writeJsonFile(getCredentialsPath(), DEFAULT_CREDENTIALS);
    writeJsonFile(getPreferencesPath(), DEFAULT_PREFERENCES);

    console.log('Config directory initialized with defaults');
}

// Initialize storage - call this on app startup
function initializeStorage() {
    if (needsReset()) {
        resetConfigDir();
    } else {
        // Ensure history directory exists
        const historyDir = getHistoryDir();
        if (!fs.existsSync(historyDir)) {
            fs.mkdirSync(historyDir, { recursive: true });
        }
    }
}

// ============ CONFIG ============

function getConfig() {
    const saved = readJsonFile(getConfigPath(), {});
    const config = { ...DEFAULT_CONFIG, ...saved };
    if (!config.groqModel || config.groqModel === 'llama-3.3-70b-versatile' || config.groqModel === 'qwen/qwen3.6-27b') {
        config.groqModel = 'qwen/qwen3.8-27b';
    }
    if (!config.groqImageModel || config.groqImageModel === 'llama-3.2-11b-vision-preview' || config.groqImageModel === 'qwen/qwen3.6-27b') {
        config.groqImageModel = 'qwen/qwen3.8-27b';
    }
    if (!config.geminiLiveModel || config.geminiLiveModel === 'gemini-2.0-flash-realtime-exp') {
        config.geminiLiveModel = 'gemini-3.1-flash-live-preview';
    }
    return config;
}

function setConfig(config) {
    const current = getConfig();
    const updated = { ...current, ...config, configVersion: CONFIG_VERSION };
    return writeJsonFile(getConfigPath(), updated);
}

function updateConfig(key, value) {
    const config = getConfig();
    config[key] = value;
    return writeJsonFile(getConfigPath(), config);
}

// ============ CREDENTIALS ============

function getCredentials() {
    return readJsonFile(getCredentialsPath(), DEFAULT_CREDENTIALS);
}

function setCredentials(credentials) {
    const current = getCredentials();
    const updated = { ...current, ...credentials };
    return writeJsonFile(getCredentialsPath(), updated);
}

function getApiKey() {
    return getCredentials().apiKey || '';
}

function setApiKey(apiKey) {
    return setCredentials({ apiKey });
}

function getGroqApiKey() {
    return getCredentials().groqApiKey || '';
}

function setGroqApiKey(groqApiKey) {
    return setCredentials({ groqApiKey });
}

function getAltApiKey() {
    return getCredentials().altApiKey || '';
}

function setAltApiKey(altApiKey) {
    return setCredentials({ altApiKey });
}

// ============ PREFERENCES ============

function getPreferences() {
    const saved = readJsonFile(getPreferencesPath(), {});
    const preferences = { ...DEFAULT_PREFERENCES, ...saved };
    const legacyWhisperModels = {
        'Xenova/whisper-tiny': 'tiny.en',
        'Xenova/whisper-base': 'base.en',
        'Xenova/whisper-small': 'small.en',
    };

    preferences.whisperModel = legacyWhisperModels[preferences.whisperModel] || preferences.whisperModel;

    // Migrate legacy string fontSize values ('small'/'medium'/'large') to numeric px
    if (typeof preferences.fontSize === 'string' && !Number.isFinite(Number(preferences.fontSize))) {
        const legacyFontSizes = { small: 16, medium: 20, large: 24 };
        preferences.fontSize = legacyFontSizes[preferences.fontSize] || 20;
    }

    return preferences;
}

function setPreferences(preferences) {
    const current = getPreferences();
    const updated = { ...current, ...preferences };
    return writeJsonFile(getPreferencesPath(), updated);
}

function updatePreference(key, value) {
    const preferences = getPreferences();
    preferences[key] = value;
    return writeJsonFile(getPreferencesPath(), preferences);
}

// ============ KEYBINDS ============

function getKeybinds() {
    return readJsonFile(getKeybindsPath(), DEFAULT_KEYBINDS);
}

function setKeybinds(keybinds) {
    return writeJsonFile(getKeybindsPath(), keybinds);
}

// ============ LIMITS (Rate Limiting) ============

// In-memory cache for limits to avoid disk reads on every screenshot
let limitsCache = null;

function getLimits() {
    if (limitsCache) return limitsCache;
    limitsCache = readJsonFile(getLimitsPath(), DEFAULT_LIMITS);
    return limitsCache;
}

function setLimits(limits) {
    limitsCache = limits;
    return writeJsonFile(getLimitsPath(), limits);
}

function getTodayDateString() {
    const now = new Date();
    return now.toISOString().split('T')[0]; // YYYY-MM-DD
}

const GEMINI_VISION_MODELS = [
    'gemini-3.6-flash',
    'gemini-3.5-flash',
    'gemini-2.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash-lite',
    'gemini-3-flash-preview',
    'gemini-3.1-flash-lite-preview',
    'gemma-4-31b-it',
    'gemma-4-26b-a4b-it',
];

// In-memory short cooldowns (e.g. per-minute rate limits or 503 unavailability)
const temporaryCooldowns = new Map();

function ensureTodayLimitFields(entry) {
    let changed = false;
    if (!entry.flash) {
        entry.flash = { count: 0 };
        changed = true;
    }
    if (!entry.flashLite) {
        entry.flashLite = { count: 0 };
        changed = true;
    }
    if (!entry.groq) {
        entry.groq = {
            'qwen3-32b': { chars: 0, limit: 1500000 },
            'gpt-oss-120b': { chars: 0, limit: 600000 },
            'gpt-oss-20b': { chars: 0, limit: 600000 },
            'kimi-k2-instruct': { chars: 0, limit: 600000 },
        };
        changed = true;
    }
    if (!entry.gemini) {
        entry.gemini = {
            'gemma-4-26b-a4b-it': { chars: 0 },
        };
        changed = true;
    }
    if (!Array.isArray(entry.exhaustedModels)) {
        entry.exhaustedModels = [];
        changed = true;
    }
    if (!entry.modelCounts || typeof entry.modelCounts !== 'object') {
        entry.modelCounts = {};
        changed = true;
    }
    return changed;
}

function getTodayLimits() {
    const limits = getLimits();
    const today = getTodayDateString();

    // Find today's entry
    const todayEntry = limits.data.find(entry => entry.date === today);

    if (todayEntry) {
        if (ensureTodayLimitFields(todayEntry)) {
            setLimits(limits);
        }
        return todayEntry;
    }

    // No entry for today - clean old entries and create new one
    limits.data = limits.data.filter(entry => entry.date === today);
    const newEntry = {
        date: today,
        flash: { count: 0 },
        flashLite: { count: 0 },
        modelCounts: {},
        exhaustedModels: [],
        groq: {
            'qwen3-32b': { chars: 0, limit: 1500000 },
            'gpt-oss-120b': { chars: 0, limit: 600000 },
            'gpt-oss-20b': { chars: 0, limit: 600000 },
            'kimi-k2-instruct': { chars: 0, limit: 600000 },
        },
        gemini: {
            'gemma-4-26b-a4b-it': { chars: 0 },
        },
    };
    limits.data.push(newEntry);
    setLimits(limits);

    return newEntry;
}

function incrementLimitCount(model) {
    const todayEntry = getTodayLimits();
    const limits = getLimits();

    todayEntry.modelCounts[model] = (todayEntry.modelCounts[model] || 0) + 1;

    // Preserve backward-compatible flash/flashLite aggregate counters
    if (model.includes('lite')) {
        todayEntry.flashLite.count++;
    } else if (model.includes('flash')) {
        todayEntry.flash.count++;
    }

    setLimits(limits);
    return todayEntry;
}

function markModelUnavailable(modelKey, { permanentForDay = false, cooldownMs = 90000 } = {}) {
    if (!modelKey) return;
    if (permanentForDay) {
        const todayEntry = getTodayLimits();
        const limits = getLimits();
        if (!todayEntry.exhaustedModels.includes(modelKey)) {
            todayEntry.exhaustedModels.push(modelKey);
            setLimits(limits);
        }
    } else {
        temporaryCooldowns.set(modelKey, Date.now() + cooldownMs);
    }
}

function isModelAvailable(modelKey) {
    if (!modelKey) return false;
    const until = temporaryCooldowns.get(modelKey);
    if (until && Date.now() < until) {
        return false;
    }
    if (until && Date.now() >= until) {
        temporaryCooldowns.delete(modelKey);
    }
    const todayEntry = getTodayLimits();
    return !(todayEntry.exhaustedModels || []).includes(modelKey);
}

function incrementCharUsage(provider, model, charCount) {
    getTodayLimits();

    const limits = getLimits();
    const today = getTodayDateString();
    const todayEntry = limits.data.find(entry => entry.date === today);

    if (todayEntry[provider] && todayEntry[provider][model]) {
        todayEntry[provider][model].chars += charCount;
        setLimits(limits);
    }

    return todayEntry;
}

function getAvailableGeminiVisionModels() {
    const todayLimits = getTodayLimits();
    const counts = todayLimits.modelCounts || {};
    const available = GEMINI_VISION_MODELS.filter(model => isModelAvailable(model));
    // Prefer models with < 20 requests today first, keeping declaration order
    const underSoftCap = available.filter(model => (counts[model] || 0) < 20);
    const overSoftCap = available.filter(model => (counts[model] || 0) >= 20);
    return [...underSoftCap, ...overSoftCap];
}

function getAvailableModel() {
    const candidates = getAvailableGeminiVisionModels();
    return candidates[0] || 'gemini-3.6-flash';
}

function getModelForToday() {
    const todayEntry = getTodayLimits();
    const groq = todayEntry.groq;

    if (groq['gpt-oss-120b'].chars < groq['gpt-oss-120b'].limit) {
        return 'openai/gpt-oss-120b';
    }
    if (groq['gpt-oss-20b'].chars < groq['gpt-oss-20b'].limit) {
        return 'openai/gpt-oss-20b';
    }
    if (groq['kimi-k2-instruct'].chars < groq['kimi-k2-instruct'].limit) {
        return 'moonshotai/kimi-k2-instruct';
    }

    // All limits exhausted
    return null;
}

// ============ HISTORY ============

function getSessionPath(sessionId) {
    return path.join(getHistoryDir(), `${sessionId}.json`);
}

function saveSession(sessionId, data) {
    const sessionPath = getSessionPath(sessionId);

    // Load existing session to preserve metadata
    const existingSession = readJsonFile(sessionPath, null);

    const sessionData = {
        sessionId,
        createdAt: existingSession?.createdAt || parseInt(sessionId),
        lastUpdated: Date.now(),
        // Profile context - set once when session starts
        profile: data.profile || existingSession?.profile || null,
        customPrompt: data.customPrompt || existingSession?.customPrompt || null,
        providerMode: data.providerMode || existingSession?.providerMode || null,
        backendSessionId: data.backendSessionId || existingSession?.backendSessionId || null,
        cloudUserId: data.cloudUserId || existingSession?.cloudUserId || null,
        title: data.title || existingSession?.title || null,
        sessionDetails: data.sessionDetails || existingSession?.sessionDetails || null,
        // Conversation data
        conversationHistory: data.conversationHistory || existingSession?.conversationHistory || [],
        screenAnalysisHistory: data.screenAnalysisHistory || existingSession?.screenAnalysisHistory || [],
    };
    return writeJsonFile(sessionPath, sessionData);
}

function getSession(sessionId) {
    return readJsonFile(getSessionPath(sessionId), null);
}

function getAllSessions() {
    const historyDir = getHistoryDir();

    try {
        if (!fs.existsSync(historyDir)) {
            return [];
        }

        const files = fs
            .readdirSync(historyDir)
            .filter(f => f.endsWith('.json'))
            .sort((a, b) => {
                // Sort by timestamp descending (newest first)
                const tsA = parseInt(a.replace('.json', ''));
                const tsB = parseInt(b.replace('.json', ''));
                return tsB - tsA;
            });

        return files
            .map(file => {
                const sessionId = file.replace('.json', '');
                const data = readJsonFile(path.join(historyDir, file), null);
                if (data) {
                    return {
                        sessionId,
                        providerMode: data.providerMode,
                        backendSessionId: data.backendSessionId,
                        cloudUserId: data.cloudUserId,
                        title: data.title,
                        createdAt: data.createdAt,
                        lastUpdated: data.lastUpdated,
                        messageCount: data.conversationHistory?.length || 0,
                        screenAnalysisCount: data.screenAnalysisHistory?.length || 0,
                        profile: data.profile || null,
                        customPrompt: data.customPrompt || null,
                    };
                }
                return null;
            })
            .filter(Boolean);
    } catch (error) {
        console.error('Error reading sessions:', error.message);
        return [];
    }
}

function deleteSession(sessionId) {
    const sessionPath = getSessionPath(sessionId);
    try {
        if (fs.existsSync(sessionPath)) {
            fs.unlinkSync(sessionPath);
            return true;
        }
    } catch (error) {
        console.error('Error deleting session:', error.message);
    }
    return false;
}

function deleteAllSessions() {
    const historyDir = getHistoryDir();
    try {
        if (fs.existsSync(historyDir)) {
            const files = fs.readdirSync(historyDir).filter(f => f.endsWith('.json'));
            files.forEach(file => {
                fs.unlinkSync(path.join(historyDir, file));
            });
        }
        return true;
    } catch (error) {
        console.error('Error deleting all sessions:', error.message);
        return false;
    }
}

// ============ CLEAR ALL DATA ============

function clearAllData() {
    limitsCache = null;
    resetConfigDir();
    return true;
}

module.exports = {
    // Initialization
    initializeStorage,
    getConfigDir,

    // Config
    getConfig,
    setConfig,
    updateConfig,

    // Credentials
    getCredentials,
    setCredentials,
    getApiKey,
    setApiKey,
    getGroqApiKey,
    setGroqApiKey,
    getAltApiKey,
    setAltApiKey,

    // Preferences
    getPreferences,
    setPreferences,
    updatePreference,

    // Keybinds
    getKeybinds,
    setKeybinds,

    // Limits (Rate Limiting)
    getLimits,
    setLimits,
    getTodayLimits,
    incrementLimitCount,
    getAvailableModel,
    getAvailableGeminiVisionModels,
    markModelUnavailable,
    isModelAvailable,
    incrementCharUsage,
    getModelForToday,

    // History
    saveSession,
    getSession,
    getAllSessions,
    deleteSession,
    deleteAllSessions,

    // Clear all
    clearAllData,
};
