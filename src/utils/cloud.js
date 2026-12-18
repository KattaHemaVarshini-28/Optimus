const { backendWebSocketUrl } = require('./backend-config');
const { record } = require('./diagnostics');
const { performance } = require('node:perf_hooks');
const WebSocket = require('ws');
const { BrowserWindow } = require('electron');

const connections = new Map();
let onTurnComplete = null;
let closing = false;
let sessionEndEmitted = false;

function emit(channel, data) {
    for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed()) window.webContents.send(channel, data);
}

function setOnTurnComplete(callback) {
    onTurnComplete = callback;
}

function emitSessionEnded(message, code = 'disconnected') {
    if (closing || sessionEndEmitted) return;
    sessionEndEmitted = true;
    emit('cloud-session-ended', { message, code });
}

function readUnexpectedResponse(response) {
    return new Promise(resolve => {
        const chunks = [];
        let total = 0;
        let settled = false;
        const finish = () => {
            if (settled) return;
            settled = true;
            try {
                const text = Buffer.concat(chunks).toString('utf8');
                const parsed = JSON.parse(text);
                resolve({
                    code: typeof parsed?.error?.code === 'string' ? parsed.error.code : undefined,
                    message: typeof parsed?.error?.message === 'string' ? parsed.error.message : undefined,
                });
            } catch {
                resolve({});
            }
        };
        response.on('data', chunk => {
            if (total >= 8192) return;
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            chunks.push(buf.subarray(0, 8192 - total));
            total += buf.length;
        });
        response.on('end', finish);
        response.on('error', finish);
        response.on('close', finish);
    });
}

function fallbackAdmissionError(statusCode) {
    if (statusCode === 401) return { code: 'unauthorized', message: 'Please log in again.' };
    if (statusCode === 403) return { code: 'payment_required', message: 'Your account has no remaining Cloud access. Check your plan in the dashboard.' };
    if (statusCode === 409) return { code: 'session_running', message: 'Another Cloud session is already running. Close it from the dashboard and try again.' };
    if (statusCode === 429) return { code: 'usage_limit_reached', message: 'Your usage limit has been reached. Check your dashboard to continue.' };
    return { code: 'cloud_unavailable', message: 'Cloud is unavailable. Please try again.' };
}

async function connectCloud(token, audioMode = 'speaker_only', settings = { role: 'interview', context: '' }) {
    if (!backendWebSocketUrl) throw new Error('Cloud is not configured in this build.');
    await closeCloud();
    closing = false;
    sessionEndEmitted = false;
    record('cloud_connect');
    const sources = audioMode === 'both' ? ['system', 'mic'] : [audioMode === 'mic_only' ? 'mic' : 'system'];
    const conversationId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
        const sessions = await Promise.all(sources.map(source => open(token, source, conversationId, settings)));
        return sessions.find(id => typeof id === 'string') || null;
    } catch (error) {
        await closeCloud();
        throw error;
    }
}

/** Optional start-dialog fields for the start message. Older servers ignore them; unset ones are left out. */
function startDetails(details) {
    if (!details) return {};
    const { platform, answerLength, bulletPoints, jobDescription, resumeUploadId } = details;
    return Object.fromEntries(
        Object.entries({ platform, answerLength, bulletPoints, jobDescription, resumeUploadId }).filter(([, value]) => value !== undefined)
    );
}

function open(token, source, conversationId, settings) {
    return new Promise((resolve, reject) => {
        const ws = new WebSocket(backendWebSocketUrl, {
            headers: { Authorization: `Bearer ${token}` },
            handshakeTimeout: 15000,
            maxPayload: 1024 * 1024,
        });
        const state = { ws, ready: false, ended: false, audio: Buffer.alloc(0), pump: null, flush: null, responses: new Map() };
        connections.set(source, state);
        const timer = setTimeout(() => {
            fail('Cloud connection timed out.', 'timeout');
        }, 25000);
        const fail = (message, code = 'cloud_error') => {
            if (state.ended) return;
            state.ended = true;
            record('cloud_failure', { source, code, queuedBytes: state.audio.length, bufferedBytes: ws.bufferedAmount }, true);
            clearTimeout(timer);
            clearInterval(state.pump);
            const error = new Error(message);
            error.code = code;
            reject(error);
            if (!closing && state.ready) emitSessionEnded(message, code);
            ws.terminate();
        };
        ws.on('unexpected-response', async (_request, response) => {
            const parsed = await readUnexpectedResponse(response);
            const fallback = fallbackAdmissionError(response.statusCode);
            fail(parsed.message || fallback.message, parsed.code || fallback.code);
        });
        ws.on('message', raw => {
            try {
                const message = JSON.parse(raw.toString());
                if (message.type === 'ready') {
                    ws.send(
                        JSON.stringify({
                            type: 'start',
                            audioEncoding: 'PCM_24KHZ',
                            conversationId,
                            source,
                            role: settings.role,
                            context: settings.context,
                            ...startDetails(settings.details),
                        })
                    );
                }
                if (message.type === 'session.started') {
                    state.ready = true;
                    record('cloud_ready', { source, billingMode: message.billingMode });
                    if (typeof message.billingMode === 'string') {
                        emit('cloud-billing-update', {
                            mode: message.billingMode,
                            billedMinutes: Number.isFinite(message.billedMinutes) ? message.billedMinutes : 1,
                            minutesRemaining: Number.isFinite(message.minutesRemaining) ? message.minutesRemaining : null,
                            maxMinutes: Number.isFinite(message.maxMinutes) ? message.maxMinutes : null,
                        });
                    }
                    const began = performance.now();
                    let sentFrames = 0;
                    state.flush = () => {
                        if (ws.readyState !== WebSocket.OPEN) return;
                        if (ws.bufferedAmount > 240000) return fail('Connection too slow for live audio. Please reconnect.', 'network_slow');
                        // Timer callbacks drift; pace samples against a monotonic clock instead of tick count.
                        // Catch up only elapsed audio, keeping each frame within the server's 48 KB limit.
                        const dueFrames = Math.floor((performance.now() - began) / 100);
                        const frames = Math.min(10, dueFrames - sentFrames);
                        if (frames <= 0) return;
                        const frame = Buffer.alloc(frames * 4800);
                        const available = Math.min(frame.length, state.audio.length);
                        state.audio.copy(frame, 0, 0, available);
                        state.audio = state.audio.subarray(available);
                        ws.send(frame, { binary: true });
                        sentFrames += frames;
                    };
                    state.pump = setInterval(state.flush, 100);
                    clearTimeout(timer);
                    resolve(typeof message.sessionId === 'string' ? message.sessionId : null);
                }
                if (message.type === 'billing.status') {
                    emit('cloud-billing-update', {
                        mode: typeof message.mode === 'string' ? message.mode : null,
                        billedMinutes: Number.isFinite(message.billedMinutes) ? message.billedMinutes : null,
                        minutesRemaining: Number.isFinite(message.minutesRemaining) ? message.minutesRemaining : null,
                        maxMinutes: Number.isFinite(message.maxMinutes) ? message.maxMinutes : null,
                    });
                }
                if (message.type === 'billing.warning') {
                    emit('cloud-billing-warning', {
                        code: typeof message.code === 'string' ? message.code : 'low_balance',
                        minutesRemaining: Number.isFinite(message.minutesRemaining) ? message.minutesRemaining : 0,
                    });
                }
                if (message.type === 'session.done') {
                    state.ended = true;
                    clearInterval(state.pump);
                    clearTimeout(timer);
                    if (!closing && state.ready) {
                        const closedFromWeb = message.reason === 'closed_from_web';
                        emitSessionEnded(
                            closedFromWeb ? 'This session was closed from the web dashboard.' : 'Cloud session ended.',
                            closedFromWeb ? 'closed_from_web' : 'session_done'
                        );
                    }
                    return;
                }
                const id = message.responseId;
                if (message.type === 'response.start') {
                    state.responses.set(id, { text: '' });
                    emit('update-status', 'Answering...');
                }
                if (message.type === 'response.delta' && typeof message.text === 'string') {
                    const response = state.responses.get(id);
                    if (response) {
                        response.text += message.text;
                        emit('cloud-response', { id: `${source}:${id}`, text: response.text });
                    }
                }
                if (message.type === 'response.done' && typeof message.text === 'string') {
                    emit('cloud-response', { id: `${source}:${id}`, text: message.text });
                    onTurnComplete?.(typeof message.transcript === 'string' ? message.transcript : '', message.text);
                    state.responses.delete(id);
                    emit('update-status', 'Listening...');
                }
                if (message.type === 'response.cancelled' || message.type === 'response.error') {
                    state.responses.delete(id);
                    emit('update-status', message.type === 'response.error' ? message.message : 'Listening...');
                }
                if (message.type === 'error') {
                    fail(message.message || 'Cloud request failed.', typeof message.code === 'string' ? message.code : 'cloud_error');
                }
            } catch {
                fail('Invalid Cloud response. Please reconnect.', 'invalid_response');
            }
        });
        ws.on('error', () => fail('Could not connect to Cloud. Check your connection.', 'connection_failed'));
        ws.on('close', code => {
            record('cloud_closed', { source, closeCode: code });
            clearInterval(state.pump);
            clearTimeout(timer);
            if (connections.get(source) === state) connections.delete(source);
            if (!state.ended) {
                state.ended = true;
                reject(new Error('Cloud connection closed before it was ready.'));
                if (!closing && state.ready) emitSessionEnded('Cloud disconnected. Start a new session.', 'disconnected');
            }
        });
    });
}

function sendCloudAudio(buffer, source = 'system') {
    const state = connections.get(source);
    if (!state?.ready || state.ended || state.ws.readyState !== WebSocket.OPEN) return;
    if (!Buffer.isBuffer(buffer) || buffer.length % 2 || buffer.length > 48000) return;
    if (state.ws.bufferedAmount > 240000) {
        state.ended = true;
        record('audio_network_backlog', { source, bufferedBytes: state.ws.bufferedAmount }, true);
        emitSessionEnded('Connection too slow for live audio. Please reconnect.', 'network_slow');
        state.ws.terminate();
        return;
    }
    state.audio = Buffer.concat([state.audio, buffer]);
    // Capture callbacks can run before a delayed timer; drain elapsed audio before checking the backlog.
    state.flush?.();
    if (state.audio.length > 96000) {
        state.ended = true;
        record('audio_backlog', { source, queuedBytes: state.audio.length, bufferedBytes: state.ws.bufferedAmount }, true);
        emitSessionEnded('Audio capture is falling behind. Please reconnect.', 'audio_backlog');
        state.ws.terminate();
        return;
    }
}

async function closeCloud() {
    closing = true;
    await Promise.all(
        [...connections.values()].map(
            ({ ws, ready, pump }) =>
                new Promise(resolve => {
                    clearInterval(pump);
                    if (ws.readyState === WebSocket.CLOSED) return resolve();
                    const timer = setTimeout(() => {
                        ws.terminate();
                        resolve();
                    }, 3000);
                    ws.once('close', () => {
                        clearTimeout(timer);
                        resolve();
                    });
                    if (ready && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'endStream' }));
                    else ws.terminate();
                })
        )
    );
    connections.clear();
}

function sendCloudText(text) {
    const clean = typeof text === 'string' ? text.trim() : '';
    if (!clean) throw new Error('Invalid text message.');
    const preferred = connections.get('system');
    const state =
        preferred?.ready && !preferred.ended && preferred.ws.readyState === WebSocket.OPEN
            ? preferred
            : [...connections.values()].find(s => s.ready && !s.ended && s.ws.readyState === WebSocket.OPEN);
    if (!state) throw new Error('No active Cloud session.');
    state.ws.send(JSON.stringify({ type: 'text', text: clean }));
}

function sendCloudImage() {
    return false;
}

function isCloudActive() {
    return [...connections.values()].some(s => s.ready && !s.ended);
}

module.exports = { connectCloud, sendCloudAudio, closeCloud, setOnTurnComplete, sendCloudText, sendCloudImage, isCloudActive };
