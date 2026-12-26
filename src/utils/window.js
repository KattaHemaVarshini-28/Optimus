const { app, BrowserWindow, globalShortcut, ipcMain, screen, Menu, clipboard } = require('electron');
const path = require('node:path');
const storage = require('../storage');
const { cancelScreenshot } = require('./screenshot-picker');
const { getWindowBounds, getAutoZoomFactor, manageWindowZoom, rememberWindowSizes } = require('./window-size');
const freeTyping = require('./free-typing');

let mouseEventsIgnored = false;
let shortcutRecording = false;
let liveViewActive = false;
let clickThroughShortcutRegistered = false;

function setClickThrough(mainWindow, ignored) {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mouseEventsIgnored = Boolean(ignored);
    if (mouseEventsIgnored) {
        mainWindow.setIgnoreMouseEvents(true, { forward: true });
        console.log('Mouse events ignored');
    } else {
        mainWindow.setIgnoreMouseEvents(false);
        if (process.platform === 'win32') {
            mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
        }
        console.log('Mouse events enabled');
    }
    if (!mainWindow.webContents.isDestroyed()) {
        mainWindow.webContents.send('click-through-toggled', mouseEventsIgnored);
    }
}

function getMoveIncrement(mainWindow) {
    try {
        const bounds = mainWindow.getBounds();
        const currentScreen = screen.getDisplayNearestPoint({ x: bounds.x, y: bounds.y });
        const dim = Math.min(currentScreen.workAreaSize.width, currentScreen.workAreaSize.height);
        return Math.max(40, Math.floor(dim * 0.06));
    } catch {
        return 60;
    }
}

function moveWindow(mainWindow, dx, dy) {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
        if (mainWindow.isMinimized()) {
            mainWindow.restore();
        }
        if (!mainWindow.isVisible()) {
            mainWindow.showInactive();
        }

        const [currentX, currentY] = mainWindow.getPosition();
        mainWindow.setPosition(currentX + dx, currentY + dy);
    } catch (e) {
        console.error('Error moving window:', e);
    }
}

function setWindowStealthFocusable(mainWindow, focusable) {
    if (process.platform !== 'win32' || !mainWindow || mainWindow.isDestroyed()) return;
    try {
        const want = Boolean(focusable);
        if (!want) {
            if (mainWindow.isFocused()) {
                mainWindow.blur();
            }
            if (mainWindow.isFocusable()) {
                mainWindow.setFocusable(false);
            }
        } else if (!mainWindow.isFocusable()) {
            mainWindow.setFocusable(true);
            mainWindow.focus();
        }
        mainWindow.setSkipTaskbar(true);
        mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    } catch (error) {
        console.warn('Error updating window focusability:', error.message);
    }
}

function showWindowSilently(mainWindow) {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) {
        mainWindow.restore();
    }
    setClickThrough(mainWindow, false);
    if (process.platform === 'win32') {
        setWindowStealthFocusable(mainWindow, false);
        mainWindow.showInactive();
        mainWindow.setSkipTaskbar(true);
        mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
        mainWindow.moveTop();
    } else {
        mainWindow.show();
        mainWindow.focus();
    }
}

function createWindow(sendToRenderer, geminiSessionRef) {
    const initialMode = !storage.getConfig().onboarded || (!app.isPackaged && app.commandLine.hasSwitch('onboarding')) ? 'onboarding' : 'main';
    const initialBounds = getWindowBounds(storage, initialMode, screen);
    const initialZoom = getAutoZoomFactor(initialBounds.workArea);
    const shouldStartHidden = process.platform === 'win32' ? true : process.env.OPTIMUS_HIDDEN === '1' || process.env.CHEATING_DADDY_HIDDEN === '1';
    const envHidden = process.env.OPTIMUS_HIDDEN === '1' || process.env.CHEATING_DADDY_HIDDEN === '1';

    const mainWindow = new BrowserWindow({
        x: initialBounds.x,
        y: initialBounds.y,
        width: initialBounds.width,
        height: initialBounds.height,
        minWidth: initialBounds.minWidth,
        minHeight: initialBounds.minHeight,
        resizable: initialMode !== 'onboarding',
        maximizable: initialMode !== 'onboarding',
        fullscreenable: initialMode !== 'onboarding',
        frame: false,
        transparent: true,
        hasShadow: false,
        skipTaskbar: true,
        show: !shouldStartHidden,
        focusable: process.platform !== 'win32',
        alwaysOnTop: process.platform === 'win32',
        ...(process.platform === 'win32' ? { icon: path.join(__dirname, '../assets/logo.ico') } : {}),
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false, // TODO: change to true
            backgroundThrottling: false,
            enableBlinkFeatures: 'GetDisplayMedia',
            webSecurity: true,
            allowRunningInsecureContent: false,
            zoomFactor: initialZoom,
        },
        backgroundColor: '#00000000',
    });

    const { session, desktopCapturer } = require('electron');
    session.defaultSession.setDisplayMediaRequestHandler(
        (request, callback) => {
            desktopCapturer.getSources({ types: ['screen'] }).then(sources => {
                callback({ video: sources[0], audio: 'loopback' });
            });
        },
        { useSystemPicker: true }
    );

    mainWindow.setContentProtection(true);
    if (process.platform === 'win32') {
        mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    }

    // Hide from Windows taskbar
    if (process.platform === 'win32') {
        try {
            mainWindow.setSkipTaskbar(true);
        } catch (error) {
            console.warn('Could not hide from taskbar:', error.message);
        }
    }

    // Hide from Mission Control on macOS
    if (process.platform === 'darwin') {
        try {
            mainWindow.setHiddenInMissionControl(true);
        } catch (error) {
            console.warn('Could not hide from Mission Control:', error.message);
        }
    }

    // Recover from unexpected renderer crashes instead of terminating the app
    mainWindow.webContents.on('render-process-gone', (event, details) => {
        console.error('Render process gone:', details);
        if (details.reason !== 'clean-exit' && !mainWindow.isDestroyed()) {
            console.log('Reloading mainWindow after unexpected renderer crash...');
            mainWindow.reload();
        }
    });

    mainWindow.loadFile(path.join(__dirname, '../index.html'));

    if (process.platform === 'win32' && !envHidden) {
        mainWindow.webContents.once('dom-ready', () => {
            if (!mainWindow.isDestroyed() && !envHidden) {
                showWindowSilently(mainWindow);
            }
        });
    }

    const initShortcuts = () => {
        if (mainWindow.isDestroyed()) return;
        const defaultKeybinds = getDefaultKeybinds();
        let keybinds = defaultKeybinds;

        const savedKeybinds = storage.getKeybinds();
        if (savedKeybinds) {
            keybinds = { ...defaultKeybinds, ...savedKeybinds };
        }

        updateGlobalShortcuts(keybinds, mainWindow, sendToRenderer, geminiSessionRef);
    };

    mainWindow.webContents.once('dom-ready', () => {
        initShortcuts();
    });

    // In-window keyboard shortcuts fallback
    mainWindow.webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown' || shortcutRecording) return;

        const isMac = process.platform === 'darwin';
        const modKey = isMac ? input.meta : input.control;

        // Hide / Minimize: Ctrl+Shift+E / Cmd+Shift+E
        // Hides window into background — does NOT stop or quit the app
        if (modKey && input.shift && input.key.toLowerCase() === 'e') {
            event.preventDefault();
            console.log('In-window Ctrl+Shift+E triggered - minimizing/hiding window (app stays running)');
            if (mainWindow && !mainWindow.isDestroyed()) {
                freeTyping.release();
                cancelScreenshot();
                setClickThrough(mainWindow, false);
                setWindowStealthFocusable(mainWindow, false);
                mainWindow.hide();
            }
            return;
        }

        // Fallback toggle click-through if globalShortcut registration collided
        if (modKey && !input.shift && !input.alt && input.key.toLowerCase() === 'm' && !clickThroughShortcutRegistered) {
            event.preventDefault();
            setClickThrough(mainWindow, !mouseEventsIgnored);
            return;
        }

        // Window movement fallback (supports Arrow keys, >, <, and both Ctrl and Alt modifiers)
        const isUp = input.key === 'ArrowUp' || input.key === 'Up' || input.code === 'ArrowUp';
        const isDown = input.key === 'ArrowDown' || input.key === 'Down' || input.code === 'ArrowDown';
        const isLeft =
            input.key === 'ArrowLeft' ||
            input.key === 'Left' ||
            input.code === 'ArrowLeft' ||
            input.key === '<' ||
            (input.shift && input.code === 'Comma');
        const isRight =
            input.key === 'ArrowRight' ||
            input.key === 'Right' ||
            input.code === 'ArrowRight' ||
            input.key === '>' ||
            (input.shift && input.code === 'Period');

        const isMoveModifier = modKey || input.alt;
        const inc = getMoveIncrement(mainWindow);

        if (isMoveModifier && isUp) {
            event.preventDefault();
            moveWindow(mainWindow, 0, -inc);
            return;
        }
        if (isMoveModifier && isDown) {
            event.preventDefault();
            moveWindow(mainWindow, 0, inc);
            return;
        }
        if (isMoveModifier && isLeft) {
            event.preventDefault();
            moveWindow(mainWindow, -inc, 0);
            return;
        }
        if (isMoveModifier && isRight) {
            event.preventDefault();
            moveWindow(mainWindow, inc, 0);
            return;
        }
    });

    setupWindowIpcHandlers(mainWindow, sendToRenderer, geminiSessionRef, initialMode);

    return mainWindow;
}

function getDefaultKeybinds() {
    const isMac = process.platform === 'darwin';
    return {
        moveUp: isMac ? 'Alt+Up' : 'Ctrl+Up',
        moveDown: isMac ? 'Alt+Down' : 'Ctrl+Down',
        moveLeft: isMac ? 'Alt+Left' : 'Ctrl+Left',
        moveRight: isMac ? 'Alt+Right' : 'Ctrl+Right',
        toggleVisibility: isMac ? 'Cmd+\\' : 'Ctrl+\\',
        toggleClickThrough: isMac ? 'Cmd+M' : 'Ctrl+M',
        nextStep: isMac ? 'Cmd+Enter' : 'Ctrl+Enter',
        previousResponse: isMac ? 'Cmd+[' : 'Ctrl+[',
        nextResponse: isMac ? 'Cmd+]' : 'Ctrl+]',
        scrollUp: isMac ? 'Cmd+Shift+Up' : 'Ctrl+Shift+Up',
        scrollDown: isMac ? 'Cmd+Shift+Down' : 'Ctrl+Shift+Down',
        emergencyErase: isMac ? 'Cmd+Shift+E' : 'Ctrl+Shift+E',
        freeTyping: isMac ? 'Cmd+Shift+Space' : 'Ctrl+Shift+Space',
    };
}

function updateGlobalShortcuts(keybinds, mainWindow, sendToRenderer, geminiSessionRef) {
    const defaultKeybinds = getDefaultKeybinds();
    const effectiveKeybinds = { ...defaultKeybinds, ...(keybinds || {}) };
    console.log('Updating global shortcuts with:', effectiveKeybinds);

    // Unregister all existing shortcuts
    freeTyping.release();
    try {
        globalShortcut.unregisterAll();
    } catch (e) {
        console.warn('Error unregistering shortcuts:', e);
    }
    if (shortcutRecording || !mainWindow || mainWindow.isDestroyed()) return;

    const isMac = process.platform === 'darwin';
    const isAlive = () => Boolean(mainWindow && !mainWindow.isDestroyed());

    const movementActions = {
        moveUp: () => moveWindow(mainWindow, 0, -getMoveIncrement(mainWindow)),
        moveDown: () => moveWindow(mainWindow, 0, getMoveIncrement(mainWindow)),
        moveLeft: () => moveWindow(mainWindow, -getMoveIncrement(mainWindow), 0),
        moveRight: () => moveWindow(mainWindow, getMoveIncrement(mainWindow), 0),
    };

    // Register movement shortcuts: register primary keybind AND alternate modifier
    const moveKeyPairs = [
        { action: 'moveUp', primary: effectiveKeybinds.moveUp || (isMac ? 'Alt+Up' : 'Ctrl+Up'), alt: isMac ? 'Ctrl+Up' : 'Alt+Up' },
        { action: 'moveDown', primary: effectiveKeybinds.moveDown || (isMac ? 'Alt+Down' : 'Ctrl+Down'), alt: isMac ? 'Ctrl+Down' : 'Alt+Down' },
        { action: 'moveLeft', primary: effectiveKeybinds.moveLeft || (isMac ? 'Alt+Left' : 'Ctrl+Left'), alt: isMac ? 'Ctrl+Left' : 'Alt+Left' },
        {
            action: 'moveRight',
            primary: effectiveKeybinds.moveRight || (isMac ? 'Alt+Right' : 'Ctrl+Right'),
            alt: isMac ? 'Ctrl+Right' : 'Alt+Right',
        },
    ];

    moveKeyPairs.forEach(({ action, primary, alt }) => {
        const handler = movementActions[action];
        if (primary) {
            try {
                const ok = globalShortcut.register(primary, handler);
                console.log(`Registered ${action} (primary: ${primary}): success=${ok}`);
            } catch (error) {
                console.error(`Failed to register ${action} (${primary}):`, error);
            }
        }
        if (alt && alt !== primary) {
            try {
                const altOk = globalShortcut.register(alt, handler);
                console.log(`Registered ${action} (alt: ${alt}): success=${altOk}`);
            } catch {
                // Ignore duplicate or failed alternate registrations
            }
        }
    });

    // Register toggle visibility shortcut
    if (effectiveKeybinds.toggleVisibility) {
        try {
            globalShortcut.register(effectiveKeybinds.toggleVisibility, () => {
                if (!isAlive()) return;
                if (mainWindow.isMinimized()) {
                    showWindowSilently(mainWindow);
                    return;
                }
                if (cancelScreenshot() || mainWindow.isVisible()) {
                    freeTyping.release();
                    setWindowStealthFocusable(mainWindow, false);
                    mainWindow.hide();
                } else {
                    showWindowSilently(mainWindow);
                }
            });
            console.log(`Registered toggleVisibility: ${effectiveKeybinds.toggleVisibility}`);
        } catch (error) {
            console.error(`Failed to register toggleVisibility (${effectiveKeybinds.toggleVisibility}):`, error);
        }
    }

    // Register toggle click-through shortcut
    clickThroughShortcutRegistered = false;
    if (effectiveKeybinds.toggleClickThrough) {
        try {
            clickThroughShortcutRegistered = globalShortcut.register(effectiveKeybinds.toggleClickThrough, () => {
                if (!isAlive()) return;
                setClickThrough(mainWindow, !mouseEventsIgnored);
            });
            console.log(`Registered toggleClickThrough (${effectiveKeybinds.toggleClickThrough}): success=${clickThroughShortcutRegistered}`);
        } catch (error) {
            console.error(`Failed to register toggleClickThrough (${effectiveKeybinds.toggleClickThrough}):`, error);
        }
    }

    // Register next step shortcut (either starts session or takes screenshot based on view)
    if (effectiveKeybinds.nextStep) {
        try {
            globalShortcut.register(effectiveKeybinds.nextStep, async () => {
                if (!isAlive() || mainWindow.webContents.isDestroyed()) return;
                console.log('Next step shortcut triggered');
                try {
                    const shortcutKey = isMac ? 'cmd+enter' : 'ctrl+enter';
                    await mainWindow.webContents.executeJavaScript(`
                        if (typeof cheatingDaddy !== 'undefined' && typeof cheatingDaddy.handleShortcut === 'function') {
                            cheatingDaddy.handleShortcut('${shortcutKey}');
                        }
                    `);
                } catch (error) {
                    console.error('Error handling next step shortcut:', error);
                }
            });
            console.log(`Registered nextStep: ${effectiveKeybinds.nextStep}`);
        } catch (error) {
            console.error(`Failed to register nextStep (${effectiveKeybinds.nextStep}):`, error);
        }
    }

    // Register previous response shortcut
    if (effectiveKeybinds.previousResponse) {
        try {
            globalShortcut.register(effectiveKeybinds.previousResponse, () => {
                if (!isAlive()) return;
                console.log('Previous response shortcut triggered');
                sendToRenderer('navigate-previous-response');
            });
            console.log(`Registered previousResponse: ${effectiveKeybinds.previousResponse}`);
        } catch (error) {
            console.error(`Failed to register previousResponse (${effectiveKeybinds.previousResponse}):`, error);
        }
    }

    // Register next response shortcut
    if (effectiveKeybinds.nextResponse) {
        try {
            globalShortcut.register(effectiveKeybinds.nextResponse, () => {
                if (!isAlive()) return;
                console.log('Next response shortcut triggered');
                sendToRenderer('navigate-next-response');
            });
            console.log(`Registered nextResponse: ${effectiveKeybinds.nextResponse}`);
        } catch (error) {
            console.error(`Failed to register nextResponse (${effectiveKeybinds.nextResponse}):`, error);
        }
    }

    // Register scroll up shortcut
    if (effectiveKeybinds.scrollUp) {
        try {
            globalShortcut.register(effectiveKeybinds.scrollUp, () => {
                if (!isAlive()) return;
                console.log('Scroll up shortcut triggered');
                sendToRenderer('scroll-response-up');
            });
            console.log(`Registered scrollUp: ${effectiveKeybinds.scrollUp}`);
        } catch (error) {
            console.error(`Failed to register scrollUp (${effectiveKeybinds.scrollUp}):`, error);
        }
    }

    // Register scroll down shortcut
    if (effectiveKeybinds.scrollDown) {
        try {
            globalShortcut.register(effectiveKeybinds.scrollDown, () => {
                if (!isAlive()) return;
                console.log('Scroll down shortcut triggered');
                sendToRenderer('scroll-response-down');
            });
            console.log(`Registered scrollDown: ${effectiveKeybinds.scrollDown}`);
        } catch (error) {
            console.error(`Failed to register scrollDown (${effectiveKeybinds.scrollDown}):`, error);
        }
    }

    // Focus-free typing: live view only, and only while the window is showing
    if (effectiveKeybinds.freeTyping) {
        try {
            globalShortcut.register(effectiveKeybinds.freeTyping, () => {
                if (!isAlive() || !liveViewActive || !mainWindow.isVisible()) return;
                freeTyping.toggle(effectiveKeybinds.freeTyping);
            });
            console.log(`Registered freeTyping: ${effectiveKeybinds.freeTyping}`);
        } catch (error) {
            console.error(`Failed to register freeTyping (${effectiveKeybinds.freeTyping}):`, error);
        }
    }

    // Register hide/minimize shortcut: Ctrl+Shift+E
    // Hides window into background — does NOT stop or quit the app
    if (effectiveKeybinds.emergencyErase) {
        try {
            globalShortcut.register(effectiveKeybinds.emergencyErase, () => {
                console.log('Ctrl+Shift+E triggered - minimizing/hiding window (not stopping)');
                if (mainWindow && !mainWindow.isDestroyed()) {
                    freeTyping.release();
                    cancelScreenshot();
                    setClickThrough(mainWindow, false);
                    setWindowStealthFocusable(mainWindow, false);
                    mainWindow.hide();
                }
            });
            console.log(`Registered hide/minimize shortcut: ${effectiveKeybinds.emergencyErase}`);
        } catch (error) {
            console.error(`Failed to register emergencyErase (${effectiveKeybinds.emergencyErase}):`, error);
        }
    }

    // Global shortcut to pop up the app anytime: Ctrl+Alt+D
    try {
        globalShortcut.register('Ctrl+Alt+D', () => {
            console.log('Ctrl+Alt+D triggered - popping up window');
            if (mainWindow && !mainWindow.isDestroyed()) {
                showWindowSilently(mainWindow);
            }
        });
        console.log('Registered pop-up shortcut: Ctrl+Alt+D');
    } catch (error) {
        console.error('Failed to register Ctrl+Alt+D pop-up shortcut:', error);
    }
}

function setupWindowIpcHandlers(mainWindow, sendToRenderer, geminiSessionRef, initialMode = 'main') {
    const windowSizes = rememberWindowSizes(mainWindow, storage, screen, initialMode);
    manageWindowZoom(mainWindow, screen, () => shortcutRecording);
    const setRecording = recording => {
        shortcutRecording = recording;
        if (!mainWindow.webContents.isDestroyed()) mainWindow.webContents.setIgnoreMenuShortcuts(recording);
        if (process.platform === 'win32' && !liveViewActive) {
            setWindowStealthFocusable(mainWindow, recording);
        }
        if (recording) {
            freeTyping.release();
            globalShortcut.unregisterAll();
        } else if (!mainWindow.isDestroyed()) {
            updateGlobalShortcuts({ ...getDefaultKeybinds(), ...storage.getKeybinds() }, mainWindow, sendToRenderer, geminiSessionRef);
        }
    };

    // Synchronous acknowledgement ensures shortcuts are suspended before the next key press.
    const onShortcutRecording = (event, recording) => {
        if (
            mainWindow.isDestroyed() ||
            event.sender !== mainWindow.webContents ||
            event.senderFrame !== mainWindow.webContents.mainFrame ||
            typeof recording !== 'boolean'
        ) {
            event.returnValue = false;
            return;
        }
        setRecording(recording);
        event.returnValue = true;
    };
    ipcMain.on('shortcut-recording', onShortcutRecording);

    ipcMain.removeHandler('shortcut-check');
    ipcMain.handle('shortcut-check', (event, accelerator) => {
        if (
            mainWindow.isDestroyed() ||
            event.sender !== mainWindow.webContents ||
            event.senderFrame !== mainWindow.webContents.mainFrame ||
            !shortcutRecording ||
            typeof accelerator !== 'string' ||
            accelerator.length > 64
        ) {
            return { ok: false };
        }
        try {
            if (!globalShortcut.register(accelerator, () => {})) return { ok: false };
            globalShortcut.unregister(accelerator);
            return { ok: true };
        } catch {
            return { ok: false };
        }
    });

    freeTyping.attach({
        isAlive: () => !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed(),
        send: (channel, payload) => mainWindow.webContents.send(channel, payload),
        shouldAutoRelease: () => {
            if (mainWindow.isDestroyed() || !mainWindow.isVisible()) return true;
            try {
                const cursor = screen.getCursorScreenPoint();
                const bounds = mainWindow.getBounds();
                return cursor.x < bounds.x || cursor.x > bounds.x + bounds.width || cursor.y < bounds.y || cursor.y > bounds.y + bounds.height;
            } catch {
                return false;
            }
        },
    });
    const endFreeTyping = () => freeTyping.release();
    mainWindow.on('focus', endFreeTyping);
    mainWindow.on('hide', endFreeTyping);
    mainWindow.webContents.on('did-start-loading', endFreeTyping);
    mainWindow.webContents.on('render-process-gone', endFreeTyping);

    const restoreShortcuts = () => {
        if (shortcutRecording) setRecording(false);
    };
    mainWindow.on('blur', restoreShortcuts);
    mainWindow.webContents.on('did-start-loading', restoreShortcuts);
    mainWindow.webContents.on('render-process-gone', restoreShortcuts);

    const onViewChanged = (event, view) => {
        if (!mainWindow.isDestroyed() && event.sender === mainWindow.webContents && typeof view === 'string') {
            if (view !== 'customize') restoreShortcuts();
            const isLiveMode = view === 'assistant';
            liveViewActive = isLiveMode;
            if (!isLiveMode) freeTyping.release();
            windowSizes.setMode(view === 'onboarding' ? 'onboarding' : isLiveMode ? 'live' : 'main');

            if (process.platform === 'win32') {
                setWindowStealthFocusable(mainWindow, false);
                mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
                mainWindow.setSkipTaskbar(true);
                mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
            } else {
                mainWindow.setAlwaysOnTop(isLiveMode);
                mainWindow.setVisibleOnAllWorkspaces(isLiveMode, { visibleOnFullScreen: isLiveMode });
            }

            if (!isLiveMode) {
                setClickThrough(mainWindow, false);
            }
        }
    };
    ipcMain.on('view-changed', onViewChanged);

    const onSetFocusable = (event, payload) => {
        const focusable = typeof payload === 'boolean' ? payload : payload?.focusable;
        if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || typeof focusable !== 'boolean') {
            event.returnValue = false;
            return;
        }
        // During live session on Windows, keep focusable strictly false so browser fullscreen and taskbar are never disturbed.
        const nextFocusable = liveViewActive ? false : focusable;
        if (!nextFocusable && shortcutRecording) {
            setRecording(false);
        }
        setWindowStealthFocusable(mainWindow, nextFocusable);
        event.returnValue = true;
    };
    ipcMain.on('set-window-focusable', onSetFocusable);

    ipcMain.removeHandler('clipboard-read-text');
    ipcMain.handle('clipboard-read-text', () => clipboard.readText());

    const onContextMenu = (_event, params) => {
        if (mainWindow.isDestroyed()) return;
        // In non-focusable live mode on Windows, paste directly without opening a focus-stealing OS menu
        if (liveViewActive && process.platform === 'win32') {
            if (params.isEditable) {
                const text = clipboard.readText();
                if (text && !mainWindow.webContents.isDestroyed()) {
                    mainWindow.webContents.send('paste-clipboard-text', text);
                }
            }
            return;
        }
        const template = [];
        if (params.isEditable) {
            template.push(
                { role: 'cut', enabled: params.editFlags.canCut },
                { role: 'copy', enabled: params.editFlags.canCopy },
                {
                    label: 'Paste',
                    enabled: Boolean(clipboard.readText()),
                    click: () => {
                        if (mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) return;
                        if (mainWindow.isFocused()) {
                            mainWindow.webContents.paste();
                        } else {
                            mainWindow.webContents.send('paste-clipboard-text', clipboard.readText());
                        }
                    },
                },
                { type: 'separator' },
                { role: 'selectAll', enabled: params.editFlags.canSelectAll }
            );
        } else if (params.selectionText) {
            template.push({ role: 'copy' });
        }
        if (template.length > 0) {
            Menu.buildFromTemplate(template).popup({ window: mainWindow });
        }
    };
    mainWindow.webContents.on('context-menu', onContextMenu);

    const onStartFreeTyping = event => {
        if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || !liveViewActive || !mainWindow.isVisible()) return;
        const effectiveKeybinds = { ...getDefaultKeybinds(), ...(storage.getKeybinds() || {}) };
        freeTyping.start(effectiveKeybinds.freeTyping || 'Ctrl+Shift+Space');
    };
    const onStopFreeTyping = event => {
        if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return;
        freeTyping.release();
    };
    ipcMain.on('start-free-typing', onStartFreeTyping);
    ipcMain.on('stop-free-typing', onStopFreeTyping);

    ipcMain.removeHandler('window-minimize');
    ipcMain.handle('window-minimize', () => {
        if (!mainWindow.isDestroyed()) {
            mainWindow.minimize();
        }
    });

    ipcMain.removeHandler('window-maximize');
    ipcMain.handle('window-maximize', event => {
        if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || !mainWindow.isMaximizable()) return;
        if (mainWindow.isMaximized()) mainWindow.unmaximize();
        else mainWindow.maximize();
    });

    let headerDrag = null;
    const onDragStart = event => {
        if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || mainWindow.isMaximized()) return;
        headerDrag = { cursor: screen.getCursorScreenPoint(), position: mainWindow.getPosition() };
    };
    const onDragMove = event => {
        if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || !headerDrag) return;
        const cursor = screen.getCursorScreenPoint();
        mainWindow.setPosition(headerDrag.position[0] + cursor.x - headerDrag.cursor.x, headerDrag.position[1] + cursor.y - headerDrag.cursor.y);
    };
    const onDragEnd = event => {
        if (!mainWindow.isDestroyed() && event.sender === mainWindow.webContents) headerDrag = null;
    };
    ipcMain.on('window-drag-start', onDragStart);
    ipcMain.on('window-drag-move', onDragMove);
    ipcMain.on('window-drag-end', onDragEnd);
    const clearDrag = () => {
        headerDrag = null;
    };
    mainWindow.on('blur', clearDrag);
    mainWindow.on('hide', clearDrag);
    mainWindow.on('minimize', clearDrag);

    const onUpdateKeybinds = (event, newKeybinds) => {
        if (!mainWindow.isDestroyed()) {
            updateGlobalShortcuts(newKeybinds, mainWindow, sendToRenderer, geminiSessionRef);
        }
    };
    ipcMain.on('update-keybinds', onUpdateKeybinds);

    ipcMain.removeHandler('toggle-window-visibility');
    ipcMain.handle('toggle-window-visibility', async () => {
        try {
            if (mainWindow.isDestroyed()) {
                return { success: false, error: 'Window has been destroyed' };
            }

            if (cancelScreenshot() || mainWindow.isVisible()) {
                freeTyping.release();
                setWindowStealthFocusable(mainWindow, false);
                mainWindow.hide();
            } else {
                showWindowSilently(mainWindow);
            }
            return { success: true };
        } catch (error) {
            console.error('Error toggling window visibility:', error);
            return { success: false, error: error.message };
        }
    });

    mainWindow.once('closed', () => {
        freeTyping.attach(null);
        liveViewActive = false;
        shortcutRecording = false;
        headerDrag = null;
        globalShortcut.unregisterAll();
        ipcMain.removeListener('shortcut-recording', onShortcutRecording);
        ipcMain.removeHandler('shortcut-check');
        ipcMain.removeHandler('clipboard-read-text');
        ipcMain.removeListener('view-changed', onViewChanged);
        ipcMain.removeListener('set-window-focusable', onSetFocusable);
        ipcMain.removeListener('start-free-typing', onStartFreeTyping);
        ipcMain.removeListener('stop-free-typing', onStopFreeTyping);
        if (!mainWindow.webContents.isDestroyed()) {
            mainWindow.webContents.removeListener('context-menu', onContextMenu);
        }
        ipcMain.removeListener('window-drag-start', onDragStart);
        ipcMain.removeListener('window-drag-move', onDragMove);
        ipcMain.removeListener('window-drag-end', onDragEnd);
        ipcMain.removeListener('update-keybinds', onUpdateKeybinds);
    });
}

module.exports = {
    createWindow,
    getDefaultKeybinds,
    updateGlobalShortcuts,
    setupWindowIpcHandlers,
    showWindowSilently,
    setClickThrough,
};
