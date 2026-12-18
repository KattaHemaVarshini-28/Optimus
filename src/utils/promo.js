const { ipcMain, shell } = require('electron');
const { apiUrl, backendApiBase, backendOrigin } = require('./backend-config');

// A promo card the server can push to the home page: 4:3 media (shown at 240×180, sent at 480×360) and a link.
// Managed in the admin panel (Promo tab). Media is an image or a video, decided by its Content-Type.
// Videos always play muted, looped and without controls.
// The card sits tilted with its bottom tucked under the window edge: the media's bottom quarter is not visible.
// Anything missing, invalid or failing means no card. Fetched once per launch.
const MEDIA = {
    'image/png': { kind: 'image', maxBytes: 2 * 1024 * 1024 },
    'image/jpeg': { kind: 'image', maxBytes: 2 * 1024 * 1024 },
    'image/webp': { kind: 'image', maxBytes: 2 * 1024 * 1024 },
    'video/mp4': { kind: 'video', maxBytes: 8 * 1024 * 1024 },
    'video/webm': { kind: 'video', maxBytes: 8 * 1024 * 1024 },
};
const ID = /^[a-f0-9-]{36}$/;

// GET /api/v1/promo -> 204 for none, or { id, link, mediaUrl }; then the media file itself.
async function fetchPromo() {
    if (!backendApiBase) return null;
    const response = await fetch(apiUrl('/v1/promo'), { redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (response.status !== 200) return null;
    const promo = await response.json();
    if (!ID.test(promo?.id) || typeof promo.mediaUrl !== 'string') return null;
    // Media only from our own backend, whatever the response says.
    const mediaUrl = new URL(promo.mediaUrl);
    if (mediaUrl.origin !== backendOrigin) return null;
    const media = await fetch(mediaUrl, { redirect: 'error', signal: AbortSignal.timeout(20000) });
    const mime = (media.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const type = Object.hasOwn(MEDIA, mime) ? MEDIA[mime] : null;
    if (!media.ok || !type || Number(media.headers.get('content-length')) > type.maxBytes) return null;
    const bytes = Buffer.from(await media.arrayBuffer());
    return { id: promo.id, link: promo.link, media: { bytes, mime } };
}

function safeLink(value) {
    try {
        const url = new URL(value);
        return url.protocol === 'https:' ? url.href : null;
    } catch {
        return null;
    }
}

async function loadPromo() {
    try {
        const promo = await fetchPromo();
        const link = safeLink(promo?.link);
        const { bytes, mime } = promo?.media || {};
        const type = Object.hasOwn(MEDIA, mime) ? MEDIA[mime] : null;
        if (typeof promo?.id !== 'string' || !promo.id || !link || !type) return null;
        if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > type.maxBytes) return null;
        return { id: promo.id, link, kind: type.kind, src: `data:${mime};base64,${bytes.toString('base64')}` };
    } catch {
        return null;
    }
}

/** Counts a view or click on the server. Best effort: failures are ignored. */
function sendEvent(id, type) {
    fetch(apiUrl(`/v1/promo/${id}/event`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
    }).catch(() => {});
}

function setupPromo(getMainWindow) {
    let current = null;
    let viewed = false;
    const fromMain = event => {
        const win = getMainWindow();
        return win && !win.isDestroyed() && event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame;
    };
    ipcMain.handle('promo:get', async event => {
        if (!fromMain(event)) return null;
        current ??= loadPromo();
        const promo = await current;
        return promo && { id: promo.id, kind: promo.kind, src: promo.src };
    });
    // Once per launch, when the card is first shown.
    ipcMain.on('promo:viewed', async (event, id) => {
        if (!fromMain(event) || !current || viewed) return;
        const promo = await current;
        if (!promo || promo.id !== id) return;
        viewed = true;
        sendEvent(promo.id, 'view');
    });
    ipcMain.handle('promo:open', async (event, id) => {
        if (!fromMain(event) || !current) return false;
        const promo = await current;
        if (!promo || promo.id !== id) return false;
        try {
            await shell.openExternal(promo.link);
            sendEvent(promo.id, 'click');
            return true;
        } catch {
            return false;
        }
    });
}

module.exports = { setupPromo };
