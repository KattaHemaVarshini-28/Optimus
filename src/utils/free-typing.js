// Focus-free typing: while on, the typing keys are taken as global shortcuts and their characters go to the
// live view's input, so the user can type a message without focusing this window or leaving their own app.
// Keys are only held while the mode is on, and every way out (send, cancel, hide, leaving live) releases them.
const { clipboard, globalShortcut } = require('electron');

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
// Unshifted key → character with Shift on a US layout.
const SYMBOLS = {
    1: '!',
    2: '@',
    3: '#',
    4: '$',
    5: '%',
    6: '^',
    7: '&',
    8: '*',
    9: '(',
    0: ')',
    '-': '_',
    '=': '+',
    '[': '{',
    ']': '}',
    '\\': '|',
    ';': ':',
    "'": '"',
    ',': '<',
    '.': '>',
    '/': '?',
    '`': '~',
};
const MAX_PASTE = 4000;

let active = false;
let held = [];
let target = null; // { send(channel, payload), isAlive(), shouldAutoRelease?() }
let lastActivityAt = 0;
let idleTimer = null;

const IDLE_OUTSIDE_MS = 1200;
const IDLE_HARD_MS = 10000;

function keyMap() {
    const keys = [];
    for (const letter of LETTERS) {
        keys.push([letter, { text: letter.toLowerCase() }]);
        keys.push([`Shift+${letter}`, { text: letter }]);
    }
    for (const [key, shifted] of Object.entries(SYMBOLS)) {
        keys.push([key, { text: key }]);
        keys.push([`Shift+${key}`, { text: shifted }]);
    }
    keys.push(['Space', { text: ' ' }], ['Shift+Space', { text: ' ' }]);
    for (let d = 0; d <= 9; d++) {
        keys.push([`num${d}`, { text: String(d) }]);
    }
    keys.push(['numadd', { text: '+' }], ['numsub', { text: '-' }], ['nummult', { text: '*' }], ['numdiv', { text: '/' }], ['numdec', { text: '.' }]);
    keys.push(
        ['Backspace', { erase: 'char' }],
        ['Delete', { erase: 'char' }],
        [process.platform === 'darwin' ? 'Alt+Backspace' : 'Ctrl+Backspace', { erase: 'word' }]
    );
    keys.push(['CommandOrControl+V', { paste: true }]);
    keys.push(['Enter', { stop: 'send' }], ['Escape', { stop: 'cancel' }]);
    return keys;
}

function notify(payload) {
    if (target?.isAlive()) target.send('free-typing', payload);
}

function clearIdleTimer() {
    if (idleTimer) {
        clearInterval(idleTimer);
        idleTimer = null;
    }
}

function press(action) {
    if (!active) return;
    lastActivityAt = Date.now();
    if (action.stop) {
        stop(action.stop);
        return;
    }
    if (action.paste) {
        const text = clipboard.readText().replace(/\r?\n/g, ' ').slice(0, MAX_PASTE);
        if (text) notify({ type: 'input', text });
        return;
    }
    notify({ type: 'input', ...action });
}

/** Sets where typed keys go. Call once per main window. */
function attach(nextTarget) {
    release();
    target = nextTarget;
}

/** Turns the mode on and takes the typing keys. Returns false if it could not start. */
function start(shortcut) {
    if (active || !target?.isAlive()) return active;
    for (const [accelerator, action] of keyMap()) {
        try {
            if (globalShortcut.register(accelerator, () => press(action))) held.push(accelerator);
        } catch {
            // Keys that don't exist on this keyboard layout are skipped.
        }
    }
    // Without letters and Enter there is nothing useful to type, so don't leave a half-working mode on.
    if (!held.includes('A') || !held.includes('Enter')) {
        release();
        notify({ type: 'state', active: false, error: 'Focus-free typing is not available on this system.' });
        return false;
    }
    active = true;
    lastActivityAt = Date.now();
    clearIdleTimer();
    idleTimer = setInterval(() => {
        if (!active) {
            clearIdleTimer();
            return;
        }
        if (!target?.isAlive()) {
            release();
            return;
        }
        const idleMs = Date.now() - lastActivityAt;
        if (idleMs >= IDLE_HARD_MS || (idleMs >= IDLE_OUTSIDE_MS && target.shouldAutoRelease?.())) {
            stop('cancel');
        }
    }, 250);
    notify({ type: 'state', active: true, shortcut });
    return true;
}

/** Turns the mode off and gives the keys back. reason 'send' asks the live view to send what was typed. */
function stop(reason = 'cancel') {
    if (!active) return;
    active = false;
    clearIdleTimer();
    giveBack();
    notify({ type: 'state', active: false, reason });
}

function toggle(shortcut) {
    if (active) stop('cancel');
    else start(shortcut);
}

/** Gives the keys back without telling the renderer to send anything. */
function release() {
    const wasActive = active;
    active = false;
    clearIdleTimer();
    giveBack();
    if (wasActive) notify({ type: 'state', active: false, reason: 'cancel' });
}

function giveBack() {
    for (const accelerator of held) {
        try {
            globalShortcut.unregister(accelerator);
        } catch {
            // Already gone.
        }
    }
    held = [];
}

module.exports = {
    attach,
    start,
    stop,
    toggle,
    release,
    isActive: () => active,
    _press: press,
};
