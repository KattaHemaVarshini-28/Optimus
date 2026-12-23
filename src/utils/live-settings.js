const { BrowserWindow, ipcMain, screen } = require('electron');
const path = require('node:path');
const { blockZoomKeys } = require('./window-size');
const storage = require('../storage');

const PANELS = {
    settings: { file: '../live-settings.html', width: 372, height: 236 },
    help: { file: '../live-help.html', width: 300, height: 420 },
};

const SHORTCUT_LABELS = [
    ['toggleVisibility', 'Show / hide window'],
    ['toggleClickThrough', 'Click-through mode'],
    ['nextStep', 'Ask next step'],
    ['freeTyping', 'Focus-free typing'],
    ['previousResponse', 'Previous response'],
    ['nextResponse', 'Next response'],
    ['scrollUp', 'Scroll response up'],
    ['scrollDown', 'Scroll response down'],
    ['moveUp', 'Move window up'],
    ['moveDown', 'Move window down'],
    ['moveLeft', 'Move window left'],
    ['moveRight', 'Move window right'],
    ['emergencyErase', 'Hide window to background'],
];

function getShortcutRows() {
    const { getDefaultKeybinds } = require('./window');
    const keybinds = { ...getDefaultKeybinds(), ...(storage.getKeybinds() || {}) };
    const rows = SHORTCUT_LABELS.filter(([key]) => typeof keybinds[key] === 'string' && keybinds[key]).map(([key, label]) => ({
        label,
        keys: keybinds[key].split('+'),
    }));
    rows.push({ label: 'Pop up window anytime', keys: ['Ctrl', 'Alt', 'D'] });
    return rows;
}

// How Analyze Screen captures: 'full' sends the whole screen immediately (default), 'select' opens the area picker.
const CAPTURE_MODES = ['select', 'full'];
let captureMode = storage.getPreferences().captureMode === 'select' ? 'select' : 'full';
const getCaptureMode = () => captureMode;
/** Sets the starting mode for the session about to begin; the live settings toggle can still change it. */
const setSessionCaptureMode = mode => {
    if (CAPTURE_MODES.includes(mode)) captureMode = mode;
};

function setupLiveSettings(getMainWindow) {
    let panel = null;
    let panelKind = null;
    let closedByBlurAt = 0;
    let closedByBlurKind = null;
    let suppressToggleUntil = 0;
    const close = () => {
        if (panel && !panel.isDestroyed()) panel.close();
    };
    ipcMain.on('view-changed', (event, view) => {
        if (event.sender === getMainWindow()?.webContents && view !== 'assistant') {
            close();
        }
    });
    ipcMain.on('live-settings-dismiss', event => {
        if (event.sender === getMainWindow()?.webContents) {
            close();
        }
    });
    const recentlyBlurred = kind => closedByBlurKind === kind && Date.now() - closedByBlurAt < 300;
    ipcMain.on('live-settings-button-down', (event, kind = 'settings') => {
        const main = getMainWindow();
        if (!main || main.isDestroyed() || event.sender !== main.webContents || !PANELS[kind]) return;
        const wasOpen = Boolean(panel && !panel.isDestroyed() && panelKind === kind);
        if (wasOpen || recentlyBlurred(kind)) {
            suppressToggleUntil = Date.now() + 2000;
            closedByBlurAt = 0;
            if (wasOpen) close();
        } else {
            suppressToggleUntil = 0;
        }
    });
    ipcMain.handle('live-settings-toggle', (event, kind = 'settings') => {
        const main = getMainWindow();
        if (!main || main.isDestroyed() || event.sender !== main.webContents || !PANELS[kind]) return;
        if (Date.now() < suppressToggleUntil) {
            suppressToggleUntil = 0;
            return;
        }
        if (recentlyBlurred(kind)) {
            closedByBlurAt = 0;
            return;
        }
        if (panel && !panel.isDestroyed()) {
            const sameKind = panelKind === kind;
            close();
            if (sameKind) return;
        }
        const bounds = main.getBounds();
        const area = screen.getDisplayMatching(bounds).workArea;
        const { width, height, file } = PANELS[kind];
        const position = () => {
            if (!panel || panel.isDestroyed() || main.isDestroyed()) return;
            const b = main.getBounds();
            const a = screen.getDisplayMatching(b).workArea;
            const right = b.x + b.width + 8;
            const x = right + width <= a.x + a.width ? right : b.x - width - 8;
            panel.setPosition(
                Math.round(Math.max(a.x, Math.min(x, a.x + a.width - width))),
                Math.round(Math.max(a.y, Math.min(b.y, a.y + a.height - height)))
            );
        };
        panel = new BrowserWindow({
            width,
            height,
            x: area.x,
            y: area.y,
            parent: main,
            frame: false,
            show: false,
            focusable: process.platform !== 'win32',
            resizable: false,
            minimizable: false,
            maximizable: false,
            fullscreenable: false,
            transparent: true,
            backgroundColor: '#00000000',
            hasShadow: false,
            skipTaskbar: true,
            alwaysOnTop: true,
            webPreferences: {
                preload: path.join(__dirname, 'live-settings-preload.js'),
                sandbox: true,
                contextIsolation: true,
                nodeIntegration: false,
            },
        });
        const current = panel;
        panelKind = kind;
        panel.setContentProtection(true);
        panel.setAlwaysOnTop(true, 'screen-saver');
        panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        if (process.platform === 'darwin') panel.setHiddenInMissionControl(true);
        position();
        main.on('move', position);
        main.on('resize', position);
        main.on('hide', close);
        main.on('minimize', close);
        main.on('closed', close);
        current.once('closed', () => {
            main.removeListener('move', position);
            main.removeListener('resize', position);
            main.removeListener('hide', close);
            main.removeListener('minimize', close);
            main.removeListener('closed', close);
            if (panel === current) {
                panel = null;
                panelKind = null;
            }
        });
        current.on('blur', () => {
            closedByBlurAt = Date.now();
            closedByBlurKind = kind;
            if (!current.isDestroyed()) current.close();
        });
        blockZoomKeys(current.webContents);
        current
            .loadFile(path.join(__dirname, file))
            .then(() => {
                if (!current.isDestroyed()) {
                    current.setSkipTaskbar(true);
                    current.setAlwaysOnTop(true, 'screen-saver', 1);
                    if (process.platform === 'win32') {
                        current.showInactive();
                        current.setSkipTaskbar(true);
                    } else {
                        current.show();
                        current.focus();
                    }
                }
            })
            .catch(close);
    });
    const isPanel = event => panel && !panel.isDestroyed() && event.sender === panel.webContents && event.senderFrame === panel.webContents.mainFrame;
    ipcMain.handle('live-settings-get', event => {
        if (!isPanel(event)) return null;
        const prefs = storage.getPreferences();
        return {
            theme: prefs.theme === 'light' ? 'light' : 'dark',
            backgroundTransparency: prefs.backgroundTransparency ?? 0.95,
            fontSize: Number.isFinite(Number(prefs.fontSize)) ? Number(prefs.fontSize) : 20,
            captureMode,
        };
    });
    ipcMain.handle('live-help-get', event => {
        if (!isPanel(event) || panelKind !== 'help') return null;
        return {
            theme: storage.getPreferences().theme === 'light' ? 'light' : 'dark',
            shortcuts: getShortcutRows(),
        };
    });
    ipcMain.handle('live-settings-set', (event, key, value) => {
        if (!isPanel(event) || panelKind !== 'settings') return false;
        if (key === 'captureMode') {
            if (!CAPTURE_MODES.includes(value)) return false;
            captureMode = value;
            storage.updatePreference('captureMode', value);
            return true;
        }
        if (key === 'theme') {
            if (!['light', 'dark'].includes(value)) return false;
        } else {
            if (typeof value !== 'number' || !Number.isFinite(value)) return false;
            if (key === 'backgroundTransparency') value = Math.max(0, Math.min(1, value));
            else if (key === 'fontSize') value = Math.round(Math.max(12, Math.min(32, value)));
            else return false;
        }
        if (!storage.updatePreference(key, value)) return false;
        const main = getMainWindow();
        if (main && !main.isDestroyed()) main.webContents.send('live-appearance-changed', { key, value });
        return true;
    });
    ipcMain.on('live-settings-close', event => {
        if (isPanel(event)) close();
    });
}
module.exports = { setupLiveSettings, getCaptureMode, setSessionCaptureMode };
