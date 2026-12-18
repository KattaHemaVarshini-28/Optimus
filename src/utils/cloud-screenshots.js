const { ipcMain } = require('electron');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const storage = require('../storage');
const { apiUrl, backendApiBase } = require('./backend-config');
const { takeScreenshot } = require('./screenshot-picker');
const { getCaptureMode } = require('./live-settings');

function setupCloudScreenshots(cloudAuth, getMainWindow, getActiveSession) {
    let busy = false;
    const trustedUrl = pathToFileURL(path.join(__dirname, '../index.html')).href;
    const trusted = event => {
        const win = getMainWindow();
        return (
            win &&
            !win.isDestroyed() &&
            event.sender === win.webContents &&
            event.senderFrame === win.webContents.mainFrame &&
            event.senderFrame.url === trustedUrl
        );
    };
    ipcMain.handle('history-screenshot', async (event, sessionId, id) => {
        if (!trusted(event) || typeof sessionId !== 'string' || !/^\d+$/.test(sessionId) || typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id))
            return null;
        const entry = storage.getSession(sessionId)?.screenAnalysisHistory?.find(e => e.id === id);
        if (!entry?.imageFile || !['image/png', 'image/jpeg'].includes(entry.mime)) return null;
        const file = path.join(storage.getConfigDir(), 'history', 'images', sessionId, `${id}.${entry.mime === 'image/png' ? 'png' : 'jpg'}`);
        try {
            return `data:${entry.mime};base64,${(await fs.readFile(file)).toString('base64')}`;
        } catch {
            return null;
        }
    });
    ipcMain.handle('cloud-analyze-screen', async event => {
        if (!trusted(event) || busy) return { success: false, error: 'Screen analysis is unavailable.' };
        const sessionId = getActiveSession();
        const session = sessionId && storage.getSession(sessionId);
        if (!session || session.providerMode !== 'cloud' || !session.backendSessionId || !backendApiBase)
            return { success: false, error: 'Start a Cloud session first.' };
        busy = true;
        const id = randomUUID();
        let entry;
        const persist = patch => {
            const current = storage.getSession(sessionId);
            if (!current || current.backendSessionId !== session.backendSessionId) return;
            entry = { ...entry, ...patch };
            const history = current.screenAnalysisHistory || [];
            const index = history.findIndex(e => e.id === id);
            if (index < 0) history.push(entry);
            else history[index] = entry;
            storage.saveSession(sessionId, { screenAnalysisHistory: history });
        };
        const emit = text => {
            const win = getMainWindow();
            if (getActiveSession() === sessionId && win && !win.isDestroyed()) win.webContents.send('cloud-response', { id: `screen:${id}`, text });
        };
        try {
            const main = getMainWindow();
            const capture = await takeScreenshot(main, storage.getPreferences().theme === 'light' ? 'light' : 'dark', {
                fullScreen: getCaptureMode() === 'full',
            });
            if (!capture) return { success: false, cancelled: true };
            if (!main.isDestroyed()) main.webContents.send('update-status', 'Analyzing screenshot...');
            const token = await cloudAuth.accessToken();
            if (cloudAuth.userId() !== session.cloudUserId) throw new Error('Please sign in to the account that started this session.');
            if (getActiveSession() !== sessionId || !storage.getSession(sessionId)) throw new Error('The session has ended.');
            const imageFile = `${id}.${capture.mime === 'image/png' ? 'png' : 'jpg'}`;
            const directory = path.join(storage.getConfigDir(), 'history', 'images', sessionId);
            await fs.mkdir(directory, { recursive: true });
            await fs.writeFile(path.join(directory, imageFile), capture.bytes);
            entry = {
                id,
                timestamp: Date.now(),
                sequence: (session.screenAnalysisHistory || []).length + 1,
                imageFile,
                mime: capture.mime,
                response: '',
                status: 'processing',
            };
            persist({});
            const response = await fetch(apiUrl(`/v1/sessions/${encodeURIComponent(session.backendSessionId)}/screenshots/${id}`), {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': capture.mime },
                body: capture.bytes,
                redirect: 'error',
                signal: AbortSignal.timeout(65000),
            });
            if (!response.ok || !response.body) {
                let serverMessage = '';
                try {
                    const errData = await response.json();
                    if (typeof errData?.error?.message === 'string') serverMessage = errData.error.message;
                } catch {}
                if (response.status === 401) throw new Error('Please log in again.');
                if (response.status === 429) throw new Error(serverMessage || 'Too many screenshots. Wait a moment and try again.');
                if (response.status === 503) throw new Error(serverMessage || 'Screen analysis is temporarily unavailable.');
                throw new Error(serverMessage || 'Could not analyze the screenshot. Please try again.');
            }
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '',
                answer = '',
                done = false;
            try {
                while (!done) {
                    const part = await reader.read();
                    if (part.done) break;
                    buffer += decoder.decode(part.value, { stream: true });
                    let end;
                    while ((end = buffer.indexOf('\n\n')) >= 0) {
                        const frame = buffer.slice(0, end);
                        buffer = buffer.slice(end + 2);
                        for (const line of frame.split('\n')) {
                            if (!line.startsWith('data: ')) continue;
                            const message = JSON.parse(line.slice(6));
                            if (message.type === 'start') persist({ sequence: message.sequence, timestamp: message.createdAt });
                            if (message.type === 'delta') {
                                answer += message.text;
                                emit(answer);
                            }
                            if (message.type === 'error') throw new Error(message.message);
                            if (message.type === 'done') {
                                answer = message.text;
                                persist({
                                    sequence: message.sequence,
                                    response: answer,
                                    completedAt: message.completedAt || Date.now(),
                                    status: 'completed',
                                });
                                emit(answer);
                                done = true;
                            }
                        }
                    }
                }
            } finally {
                await reader.cancel().catch(() => {});
            }
            if (!done) throw new Error('Screen analysis was interrupted. Please try again.');
            return { success: true };
        } catch (error) {
            if (entry) {
                persist({ status: 'failed', error: error.message });
                emit(error.message);
            }
            return { success: false, error: error.message || 'Could not analyze the screenshot.' };
        } finally {
            busy = false;
        }
    });
}
module.exports = { setupCloudScreenshots };
