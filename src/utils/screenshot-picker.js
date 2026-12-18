const { BrowserWindow, ipcMain, screen } = require('electron');
const path = require('node:path');
const { captureScreen, cropScreenshot } = require('./screenshot-capture');
const { blockZoomKeys } = require('./window-size');

const SCREEN_SHARE = 0.8; // Width and height, as a share of the screen.

let active = null; // The capture or selection in progress.

const isFraction = value => typeof value === 'number' && value >= 0 && value <= 1;

/** Shows a captured screen in a large window. Resolves to the chosen area as fractions of the image, or null if cancelled. */
function selectArea(main, image, theme, request) {
    return new Promise(resolve => {
        const area = screen.getDisplayMatching(main.getBounds()).workArea;
        const width = Math.round(area.width * SCREEN_SHARE);
        const height = Math.round(area.height * SCREEN_SHARE);
        const win = new BrowserWindow({
            width,
            height,
            x: Math.round(area.x + (area.width - width) / 2),
            y: Math.round(area.y + (area.height - height) / 2),
            parent: main,
            frame: false,
            show: false,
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
                preload: path.join(__dirname, 'screenshot-picker-preload.js'),
                sandbox: true,
                contextIsolation: true,
                nodeIntegration: false,
            },
        });
        const isPicker = event => !win.isDestroyed() && event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame;
        let finished = false;
        const finish = result => {
            if (finished) return;
            finished = true;
            ipcMain.removeHandler('screenshot-picker-get');
            ipcMain.removeListener('screenshot-picker-done', onDone);
            ipcMain.removeListener('view-changed', onViewChanged);
            for (const event of ['minimize', 'closed']) main.removeListener(event, cancel);
            if (!win.isDestroyed()) win.destroy();
            resolve(result);
        };
        const cancel = () => finish(null);
        request.cancel = cancel;
        const onDone = (event, rect) => {
            if (!isPicker(event)) return;
            const valid =
                rect &&
                [rect.x, rect.y, rect.width, rect.height].every(isFraction) &&
                rect.width > 0 &&
                rect.height > 0 &&
                rect.x + rect.width <= 1.000001 &&
                rect.y + rect.height <= 1.000001;
            finish(valid ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height } : null);
        };
        const onViewChanged = (event, view) => {
            if (event.sender === main.webContents && view !== 'assistant') cancel();
        };
        ipcMain.handle('screenshot-picker-get', event => (isPicker(event) ? { theme, jpeg: image.toJPEG(90) } : null));
        ipcMain.on('screenshot-picker-done', onDone);
        ipcMain.on('view-changed', onViewChanged);
        // Not 'hide': macOS also sends it when this window covers the main one. See cancelScreenshot.
        for (const event of ['minimize', 'closed']) main.on(event, cancel);
        win.setContentProtection(true);
        win.setAlwaysOnTop(true, 'screen-saver');
        win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        if (process.platform === 'darwin') win.setHiddenInMissionControl(true);
        win.once('closed', cancel);
        win.webContents.once('render-process-gone', cancel);
        blockZoomKeys(win.webContents);
        win.loadFile(path.join(__dirname, '../screenshot-picker.html'))
            .then(() => {
                if (finished) return;
                win.show();
                win.focus();
            })
            .catch(cancel);
    });
}

/**
 * Captures the screen and lets the user choose an area of it, or with fullScreen sends the whole screen without the picker.
 * Resolves to an encoded image, or null if cancelled.
 */
async function takeScreenshot(main, theme, { fullScreen = false } = {}) {
    let cancelled = false;
    const request = { cancel: () => (cancelled = true) };
    active = request;
    try {
        const image = await captureScreen(main);
        if (cancelled || main.isDestroyed()) return null;
        if (fullScreen) return cropScreenshot(image, { x: 0, y: 0, width: 1, height: 1 }, { maxSide: 1280, quality: 78 });
        main.webContents.send('update-status', 'Select an area to analyze');
        const area = await selectArea(main, image, theme, request);
        return area && cropScreenshot(image, area);
    } finally {
        if (active === request) active = null;
    }
}

/** Call before hiding the app, so the selection window goes too. Returns whether there was one. */
function cancelScreenshot() {
    if (!active) return false;
    active.cancel();
    return true;
}
module.exports = { takeScreenshot, cancelScreenshot };
