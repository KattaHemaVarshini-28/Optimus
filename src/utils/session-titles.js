const { ipcMain } = require('electron');
const storage = require('../storage');
const { apiUrl, backendApiBase } = require('./backend-config');
const { isCloudActive } = require('./cloud');

function setupSessionTitles(cloudAuth, getMainWindow) {
    let home = false,
        running = false;
    const retryAfter = new Map();
    async function run() {
        if (!home || running || !backendApiBase || isCloudActive()) return;
        running = true;
        try {
            const { user } = await cloudAuth.status();
            if (!user) return;
            const pending = storage
                .getAllSessions()
                .filter(s => s.providerMode === 'cloud' && s.cloudUserId === user.id && s.backendSessionId && !s.title);
            for (const session of pending) {
                if (!home || isCloudActive()) break;
                if ((retryAfter.get(session.sessionId) || 0) > Date.now()) continue;
                retryAfter.set(session.sessionId, Date.now() + 5 * 60000);
                const token = await cloudAuth.accessToken();
                const response = await fetch(apiUrl(`/v1/sessions/${encodeURIComponent(session.backendSessionId)}/title`), {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                    redirect: 'error',
                    signal: AbortSignal.timeout(20000),
                });
                if (response.status === 429 || response.status === 401) break;
                if (!response.ok) continue;
                const { title } = await response.json();
                // Do not recreate a history entry deleted while the request was running.
                const current = storage.getSession(session.sessionId);
                const owner = (await cloudAuth.status()).user;
                if (owner?.id !== user.id) break;
                if (current?.backendSessionId === session.backendSessionId && typeof title === 'string' && title.trim() && title.length <= 100) {
                    storage.saveSession(session.sessionId, { title });
                    retryAfter.delete(session.sessionId);
                }
            }
        } catch {
            /* Optional enrichment retries later without interrupting the user. */
        } finally {
            running = false;
        }
    }
    ipcMain.on('view-changed', (event, view) => {
        if (event.sender !== getMainWindow()?.webContents) return;
        home = view === 'main';
        if (home) {
            const timer = setTimeout(run, 3000);
            timer.unref();
        }
    });
    const timer = setInterval(run, 60000);
    timer.unref();
}
module.exports = { setupSessionTitles };
