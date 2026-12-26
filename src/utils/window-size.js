const WINDOW_SPECS = {
    main: { widthRatio: 0.6, heightRatio: 0.7, maxWidth: 1200, maxHeight: 800, minWidth: 620, minHeight: 320 },
    live: { widthRatio: 0.43, heightRatio: 0.43, maxWidth: 860, maxHeight: 520, minWidth: 460, minHeight: 260 },
    onboarding: { widthRatio: 0.6, heightRatio: 0.7, maxWidth: 1200, maxHeight: 800, minWidth: 620, minHeight: 320 },
};
const MIN_WINDOW_SIZE = { width: WINDOW_SPECS.live.minWidth, height: WINDOW_SPECS.live.minHeight };

const ZOOM_REF_WIDTH = 1440;
const ZOOM_REF_HEIGHT = 840;
const MIN_AUTO_ZOOM = 0.8;

function getAutoZoomFactor(workArea) {
    if (!workArea || !Number.isFinite(workArea.width) || !Number.isFinite(workArea.height)) return 1;
    const ratio = Math.min(workArea.width / ZOOM_REF_WIDTH, workArea.height / ZOOM_REF_HEIGHT, 1);
    const clamped = Math.max(MIN_AUTO_ZOOM, ratio);
    return Math.round(clamped * 20) / 20;
}

function getMinWindowSize(mode, workArea) {
    const spec = WINDOW_SPECS[mode] || WINDOW_SPECS.main;
    return {
        width: Math.min(spec.minWidth, workArea.width),
        height: Math.min(spec.minHeight, workArea.height),
    };
}

function getWindowSize(storage, mode, workArea) {
    const spec = WINDOW_SPECS[mode] || WINDOW_SPECS.main;
    const minSize = getMinWindowSize(mode, workArea);
    const defaultSize = {
        width: Math.min(spec.maxWidth, Math.round(workArea.width * spec.widthRatio)),
        height: Math.min(spec.maxHeight, Math.round(workArea.height * spec.heightRatio)),
    };
    if (mode === 'onboarding') {
        return {
            width: Math.min(Math.max(minSize.width, defaultSize.width), workArea.width),
            height: Math.min(Math.max(minSize.height, defaultSize.height), workArea.height),
        };
    }
    const saved = storage.getConfig()[`${mode}WindowSize`];
    const size = {};
    for (const dimension of ['width', 'height']) {
        const value = Number.isFinite(saved?.[dimension]) && saved[dimension] > 0 ? saved[dimension] : defaultSize[dimension];
        size[dimension] = Math.max(minSize[dimension], Math.min(Math.round(value), workArea[dimension]));
    }
    return size;
}

function rectsOverlap(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function clampPosition(x, y, width, height, workArea) {
    const maxX = workArea.x + Math.max(0, workArea.width - width);
    const maxY = workArea.y + Math.max(0, workArea.height - height);
    return {
        x: Math.round(Math.max(workArea.x, Math.min(x, maxX))),
        y: Math.round(Math.max(workArea.y, Math.min(y, maxY))),
    };
}

function centerPosition(width, height, workArea) {
    return {
        x: Math.round(workArea.x + Math.max(0, (workArea.width - width) / 2)),
        y: Math.round(workArea.y + Math.max(0, (workArea.height - height) / 2)),
    };
}

function getWindowBounds(storage, mode, screen, options = {}) {
    let display = options.fallbackDisplay || screen.getPrimaryDisplay();
    let savedPos = null;

    if (mode !== 'onboarding') {
        const config = storage.getConfig();
        const candidate = config[`${mode}WindowPosition`];
        if (candidate && Number.isFinite(candidate.x) && Number.isFinite(candidate.y)) {
            const savedSize = config[`${mode}WindowSize`];
            const probe = {
                x: Math.round(candidate.x),
                y: Math.round(candidate.y),
                width: Number.isFinite(savedSize?.width) && savedSize.width > 0 ? Math.round(savedSize.width) : 100,
                height: Number.isFinite(savedSize?.height) && savedSize.height > 0 ? Math.round(savedSize.height) : 100,
            };
            const displays = typeof screen.getAllDisplays === 'function' ? screen.getAllDisplays() : [display];
            if (displays.some(d => rectsOverlap(probe, d.workArea))) {
                display = screen.getDisplayMatching(probe);
                savedPos = { x: probe.x, y: probe.y };
            }
        }
    }

    const workArea = display.workArea;
    const size = getWindowSize(storage, mode, display.workAreaSize || workArea);
    const minSize = getMinWindowSize(mode, display.workAreaSize || workArea);

    let pos;
    if (savedPos) {
        pos = clampPosition(savedPos.x, savedPos.y, size.width, size.height, workArea);
    } else if (options.fallbackPosition && mode !== 'onboarding') {
        pos = clampPosition(options.fallbackPosition.x, options.fallbackPosition.y, size.width, size.height, workArea);
    } else {
        pos = centerPosition(size.width, size.height, workArea);
    }

    return {
        x: pos.x,
        y: pos.y,
        width: size.width,
        height: size.height,
        minWidth: minSize.width,
        minHeight: minSize.height,
        workArea,
    };
}

/**
 * Swallows Cmd/Ctrl +, = , - and 0 so neither the app nor Electron's default View menu zooms.
 * `isShortcutRecording` lets the shortcut recorder still capture these keys.
 */
function blockZoomKeys(webContents, isShortcutRecording = () => false) {
    webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown' || isShortcutRecording()) return;
        const primary = process.platform === 'darwin' ? input.meta && !input.control : input.control && !input.meta;
        if (!primary || input.alt) return;
        const isZoomKey =
            ['+', '=', '-', '_'].includes(input.key) ||
            ['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'].includes(input.code) ||
            (!input.shift && (input.key === '0' || input.code === 'Digit0' || input.code === 'Numpad0'));
        if (isZoomKey) event.preventDefault();
    });
}

/** Keeps the UI zoom at the automatic size for the window's screen. There is no manual zoom. */
function manageWindowZoom(window, screen, isShortcutRecording = () => false) {
    const getWorkArea = () => screen.getDisplayMatching(window.getBounds()).workAreaSize;

    const applyZoom = () => {
        if (window.isDestroyed() || window.webContents.isDestroyed()) return;
        const target = getAutoZoomFactor(getWorkArea());
        if (Math.abs(window.webContents.getZoomFactor() - target) > 0.001) {
            window.webContents.setZoomFactor(target);
        }
    };

    let zoomTimer = null;
    const scheduleZoom = () => {
        clearTimeout(zoomTimer);
        zoomTimer = setTimeout(applyZoom, 120);
    };

    const onDisplayMetricsChanged = (_event, _display, changedMetrics) => {
        if (changedMetrics.includes('workArea') || changedMetrics.includes('bounds') || changedMetrics.includes('scaleFactor')) {
            applyZoom();
        }
    };

    window.webContents.on('dom-ready', applyZoom);
    blockZoomKeys(window.webContents, isShortcutRecording);
    window.on('move', scheduleZoom);
    window.on('moved', applyZoom);
    screen.on('display-metrics-changed', onDisplayMetricsChanged);

    window.once('closed', () => {
        clearTimeout(zoomTimer);
        window.removeListener('move', scheduleZoom);
        window.removeListener('moved', applyZoom);
        screen.removeListener('display-metrics-changed', onDisplayMetricsChanged);
    });

    return { applyZoom };
}

function rememberWindowSizes(window, storage, screen, initialMode = 'main') {
    let mode = initialMode;
    let timer;
    let pendingSize;
    let pendingPosition;
    let applyingBounds = false;

    function flush() {
        clearTimeout(timer);
        if (pendingSize) {
            storage.updateConfig(`${pendingSize.mode}WindowSize`, pendingSize.size);
            pendingSize = undefined;
        }
        if (pendingPosition) {
            storage.updateConfig(`${pendingPosition.mode}WindowPosition`, pendingPosition.position);
            pendingPosition = undefined;
        }
    }

    function scheduleFlush() {
        clearTimeout(timer);
        timer = setTimeout(flush, 250);
    }

    function canRecord() {
        return !applyingBounds && mode !== 'onboarding' && !window.isDestroyed() && !window.isMaximized() && !window.isFullScreen();
    }

    function resized() {
        if (!canRecord()) return;
        const { x, y, width, height } = window.getNormalBounds();
        pendingSize = { mode, size: { width, height } };
        pendingPosition = { mode, position: { x, y } };
        scheduleFlush();
    }

    function moved() {
        if (!canRecord()) return;
        const { x, y } = window.getNormalBounds();
        pendingPosition = { mode, position: { x, y } };
        scheduleFlush();
    }

    window.on('resize', resized);
    window.on('move', moved);
    window.on('close', flush);
    window.on('closed', () => {
        flush();
        window.removeListener('resize', resized);
        window.removeListener('move', moved);
    });

    return {
        setMode(nextMode) {
            if (nextMode === mode || window.isDestroyed()) return;
            const prevMode = mode;
            // Flush before switching so pending resize/move belongs to its original view.
            flush();
            const currentBounds = window.getNormalBounds();
            const currentDisplay = screen.getDisplayMatching(currentBounds);
            mode = nextMode;

            const bounds = getWindowBounds(storage, mode, screen, {
                fallbackDisplay: currentDisplay,
                fallbackPosition: prevMode === 'onboarding' ? null : { x: currentBounds.x, y: currentBounds.y },
            });

            applyingBounds = true;
            try {
                if (window.isMaximized()) window.unmaximize();
                window.setResizable(nextMode !== 'onboarding');
                window.setMaximizable(nextMode !== 'onboarding');
                window.setFullScreenable(nextMode !== 'onboarding');
                window.setMinimumSize(bounds.minWidth, bounds.minHeight);
                window.setBounds({ x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height });
            } finally {
                applyingBounds = false;
            }
        },
    };
}

module.exports = {
    getWindowSize,
    getMinWindowSize,
    getWindowBounds,
    getAutoZoomFactor,
    blockZoomKeys,
    manageWindowZoom,
    rememberWindowSizes,
    MIN_WINDOW_SIZE,
};
