if (require('electron-squirrel-startup')) {
    process.exit(0);
}

const { app, BrowserWindow, globalShortcut, shell, ipcMain } = require('electron');
const diagnostics = require('./utils/diagnostics');
const analytics = require('./utils/analytics');
diagnostics.init();
app.on('render-process-gone', (_event, _contents, details) => {
    if (details.reason !== 'clean-exit') diagnostics.record('renderer_failure', { exitCode: details.exitCode }, true);
});
app.on('child-process-gone', (_event, details) => {
    if (details.reason !== 'clean-exit') diagnostics.record('child_process_failure', { exitCode: details.exitCode }, true);
});
const { setupCloudAuthIpc } = require('./utils/cloud-auth');
const { createWindow, updateGlobalShortcuts, showWindowSilently } = require('./utils/window');
const {
    setupGeminiIpcHandlers,
    stopMacOSAudioCapture,
    sendToRenderer,
    invalidateCredentialsCache,
    invalidateConfigCache,
} = require('./utils/gemini');
const storage = require('./storage');

const geminiSessionRef = { current: null };
let mainWindow = null;
const autoUpdateState = { status: 'idle', releaseName: null };

// Prevent process termination on unhandled errors or rejections
process.on('uncaughtException', error => {
    console.error('CRITICAL: Uncaught exception in main process:', error);
});

process.on('unhandledRejection', reason => {
    console.error('CRITICAL: Unhandled rejection in main process:', reason);
});

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    console.log('Another instance of Optimus is already running. Exiting duplicate instance.');
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            showWindowSilently(mainWindow);
        }
    });
}

function createMainWindow() {
    mainWindow = createWindow(sendToRenderer, geminiSessionRef);
    return mainWindow;
}

app.whenReady().then(async () => {
    // Initialize storage (checks version, resets if needed)
    storage.initializeStorage();
    analytics.init(app);
    analytics.capture('app_launched');
    diagnostics.record('app_ready');

    // Retire the old credential store; it must never restore a login after a reset.
    for (const name of ['cloud-auth-staging.enc', 'cloud-auth-staging.enc.tmp']) {
        await require('node:fs/promises').rm(require('node:path').join(app.getPath('userData'), name), { force: true });
    }
    const cloudAuth = setupCloudAuthIpc({ ipcMain, store: storage, getMainWindow: () => mainWindow, track: analytics.capture });
    createMainWindow();
    require('./utils/live-settings').setupLiveSettings(() => mainWindow);
    setupGeminiIpcHandlers(geminiSessionRef, cloudAuth, () => mainWindow);
    setupStorageIpcHandlers(cloudAuth);
    require('./utils/session-titles').setupSessionTitles(cloudAuth, () => mainWindow);
    require('./utils/cloud-reports').setupCloudReports(cloudAuth, () => mainWindow);
    require('./utils/promo').setupPromo(() => mainWindow);
    require('./utils/documents').setupDocumentsIpc(cloudAuth, () => mainWindow);
    setupGeneralIpcHandlers();
    require('./utils/onboarding').setupOnboardingIpc({
        ...require('electron'),
        getMainWindow: () => mainWindow,
        storage,
    });
});

app.on('window-all-closed', () => {
    globalShortcut.unregisterAll();
    void require('./utils/cloud').closeCloud();
    stopMacOSAudioCapture();
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('will-quit', () => {
    globalShortcut.unregisterAll();
});

let diagnosticsFlushed = false;
app.on('before-quit', event => {
    if (!diagnosticsFlushed) {
        event.preventDefault();
        diagnosticsFlushed = true;
        analytics.capture('app_quit');
        const flushPromise = Promise.allSettled([diagnostics.flush(), analytics.shutdown()]).catch(() => {});
        const timeout = new Promise(resolve => setTimeout(resolve, 900));
        void Promise.race([flushPromise, timeout]).finally(() => app.exit(0));
    }
    stopMacOSAudioCapture();
    require('./utils/localai').closeLocalSession();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
    }
});

function setupStorageIpcHandlers(cloudAuth) {
    // ============ CONFIG ============
    ipcMain.handle('storage:get-config', async () => {
        try {
            const { cloudAuth: _tokens, ...config } = storage.getConfig();
            // Development-only preview without resetting the user's saved configuration.
            const preview = !app.isPackaged && app.commandLine.hasSwitch('onboarding');
            return { success: true, data: preview ? { ...config, onboarded: false, onboardingState: undefined } : config };
        } catch (error) {
            console.error('Error getting config:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-config', async (event, config) => {
        try {
            const { cloudAuth: _tokens, ...publicConfig } = config;
            storage.setConfig(publicConfig);
            invalidateConfigCache();
            return { success: true };
        } catch (error) {
            console.error('Error setting config:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:update-config', async (event, key, value) => {
        try {
            if (key === 'cloudAuth') throw new Error('Use the login controls to manage your account.');
            storage.updateConfig(key, value);
            invalidateConfigCache();
            return { success: true };
        } catch (error) {
            console.error('Error updating config:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ CREDENTIALS ============
    ipcMain.handle('storage:get-credentials', async () => {
        try {
            return { success: true, data: storage.getCredentials() };
        } catch (error) {
            console.error('Error getting credentials:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-credentials', async (event, credentials) => {
        try {
            storage.setCredentials(credentials);
            invalidateCredentialsCache();
            return { success: true };
        } catch (error) {
            console.error('Error setting credentials:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:get-api-key', async () => {
        try {
            return { success: true, data: storage.getApiKey() };
        } catch (error) {
            console.error('Error getting API key:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-api-key', async (event, apiKey) => {
        try {
            storage.setApiKey(apiKey);
            invalidateCredentialsCache();
            return { success: true };
        } catch (error) {
            console.error('Error setting API key:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:get-groq-api-key', async () => {
        try {
            return { success: true, data: storage.getGroqApiKey() };
        } catch (error) {
            console.error('Error getting Groq API key:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-groq-api-key', async (event, groqApiKey) => {
        try {
            storage.setGroqApiKey(groqApiKey);
            invalidateCredentialsCache();
            return { success: true };
        } catch (error) {
            console.error('Error setting Groq API key:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:get-alt-api-key', async () => {
        try {
            return { success: true, data: storage.getAltApiKey() };
        } catch (error) {
            console.error('Error getting Alternative API key:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-alt-api-key', async (event, altApiKey) => {
        try {
            storage.setAltApiKey(altApiKey);
            invalidateCredentialsCache();
            return { success: true };
        } catch (error) {
            console.error('Error setting Alternative API key:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ PREFERENCES ============
    ipcMain.handle('storage:get-preferences', async () => {
        try {
            return { success: true, data: storage.getPreferences() };
        } catch (error) {
            console.error('Error getting preferences:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-preferences', async (event, preferences) => {
        try {
            storage.setPreferences(preferences);
            return { success: true };
        } catch (error) {
            console.error('Error setting preferences:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:update-preference', async (event, key, value) => {
        try {
            storage.updatePreference(key, value);
            return { success: true };
        } catch (error) {
            console.error('Error updating preference:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ KEYBINDS ============
    ipcMain.handle('storage:get-keybinds', async () => {
        try {
            return { success: true, data: storage.getKeybinds() };
        } catch (error) {
            console.error('Error getting keybinds:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:set-keybinds', async (event, keybinds) => {
        try {
            storage.setKeybinds(keybinds);
            return { success: true };
        } catch (error) {
            console.error('Error setting keybinds:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ HISTORY ============
    ipcMain.handle('storage:get-all-sessions', async () => {
        try {
            return { success: true, data: storage.getAllSessions() };
        } catch (error) {
            console.error('Error getting sessions:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:get-session', async (event, sessionId) => {
        try {
            return { success: true, data: storage.getSession(sessionId) };
        } catch (error) {
            console.error('Error getting session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:save-session', async (event, sessionId, data) => {
        try {
            storage.saveSession(sessionId, data);
            return { success: true };
        } catch (error) {
            console.error('Error saving session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:delete-session', async (event, sessionId) => {
        try {
            storage.deleteSession(sessionId);
            return { success: true };
        } catch (error) {
            console.error('Error deleting session:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('storage:delete-all-sessions', async () => {
        try {
            storage.deleteAllSessions();
            return { success: true };
        } catch (error) {
            console.error('Error deleting all sessions:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ LIMITS ============
    ipcMain.handle('storage:get-today-limits', async () => {
        try {
            return { success: true, data: storage.getTodayLimits() };
        } catch (error) {
            console.error('Error getting today limits:', error);
            return { success: false, error: error.message };
        }
    });

    // ============ CLEAR ALL ============
    ipcMain.handle('storage:clear-all', async () => {
        try {
            await cloudAuth.resetLocalData(async () => {
                mainWindow?.webContents.send('stop-capture-for-reset');
                await require('./utils/cloud').closeCloud();
                stopMacOSAudioCapture();
            });
            invalidateCredentialsCache();
            invalidateConfigCache();
            return { success: true };
        } catch (error) {
            console.error('Error clearing all data:', error);
            return { success: false, error: error.message };
        }
    });
}

function setupGeneralIpcHandlers() {
    ipcMain.handle('get-app-version', async () => {
        return app.getVersion();
    });

    ipcMain.handle('get-auto-update-state', () => {
        return autoUpdateState;
    });

    ipcMain.handle('install-downloaded-update', () => {
        return { success: false, error: 'No update ready to install' };
    });

    ipcMain.handle('quit-application', async () => {
        try {
            stopMacOSAudioCapture();
            app.quit();
            return { success: true };
        } catch (error) {
            console.error('Error quitting application:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.handle('open-external', async (event, url) => {
        try {
            await shell.openExternal(url);
            return { success: true };
        } catch (error) {
            console.error('Error opening external URL:', error);
            return { success: false, error: error.message };
        }
    });

    ipcMain.on('update-keybinds', (event, newKeybinds) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            // Also save to storage
            storage.setKeybinds(newKeybinds);
            updateGlobalShortcuts(newKeybinds, mainWindow, sendToRenderer, geminiSessionRef);
        }
    });

    // Debug logging from renderer
    ipcMain.on('log-message', (event, msg) => {
        console.log(msg);
    });
}
