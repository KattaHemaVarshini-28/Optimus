const { ipcMain } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const storage = require('../storage');
const { apiUrl, backendApiBase, dashboardUrl } = require('./backend-config');

function setupCloudReports(cloudAuth, getMainWindow) {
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

    async function fetchReport(sessionId, { method = 'GET', force = false } = {}) {
        if (typeof sessionId !== 'string' || !sessionId.trim()) {
            throw new Error('Invalid session.');
        }
        const session = storage.getSession(sessionId);
        if (!session || session.providerMode !== 'cloud' || !session.backendSessionId) {
            throw new Error('AI reports are only available for Cloud sessions.');
        }
        if (method === 'GET' && session.reportStatus === 'ready' && typeof session.reportMarkdown === 'string' && session.reportMarkdown.trim()) {
            return {
                sessionStatus: 'finished',
                reportMarkdown: session.reportMarkdown,
                reportStatus: 'ready',
                reportGeneratedAt: session.reportGeneratedAt || null,
                dashboardUrl,
            };
        }
        if (!backendApiBase) {
            throw new Error('Cloud is not configured in this build.');
        }
        const token = await cloudAuth.accessToken();
        if (session.cloudUserId && cloudAuth.userId() !== session.cloudUserId) {
            throw new Error('Sign in to the account that created this session to view its AI report.');
        }
        let response;
        try {
            response = await fetch(apiUrl(`/v1/history/${encodeURIComponent(session.backendSessionId)}/report`), {
                method,
                headers: {
                    Authorization: `Bearer ${token}`,
                    ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
                },
                body: method === 'POST' ? JSON.stringify({ force: Boolean(force) }) : undefined,
                redirect: 'error',
                signal: AbortSignal.timeout(35000),
            });
        } catch {
            throw new Error('Could not connect to Cloud. Check your connection and try again.');
        }
        let data;
        try {
            data = await response.json();
        } catch {
            throw new Error('The report service is unavailable. Please try again.');
        }
        if (!response.ok) {
            const code = data?.error?.code;
            const error = new Error(
                response.status === 401
                    ? 'Please log in again.'
                    : data?.error?.message || 'Could not load the AI report. Please try again.'
            );
            error.code = code;
            throw error;
        }
        const result = {
            sessionStatus: typeof data.session_status === 'string' ? data.session_status : 'finished',
            reportMarkdown: typeof data.report_markdown === 'string' ? data.report_markdown : null,
            reportStatus: typeof data.report_status === 'string' ? data.report_status : null,
            reportGeneratedAt: Number.isFinite(data.report_generated_at) ? data.report_generated_at : null,
            dashboardUrl,
        };
        if (result.reportStatus === 'ready' && result.reportMarkdown) {
            const current = storage.getSession(sessionId);
            if (current?.backendSessionId === session.backendSessionId) {
                storage.saveSession(sessionId, {
                    reportMarkdown: result.reportMarkdown,
                    reportStatus: 'ready',
                    reportGeneratedAt: result.reportGeneratedAt,
                });
            }
        }
        return result;
    }

    ipcMain.handle('cloud-report:get', async (event, sessionId) => {
        if (!trusted(event)) return { success: false, error: 'Reports are unavailable in this window.' };
        try {
            const data = await fetchReport(sessionId, { method: 'GET' });
            return { success: true, data };
        } catch (error) {
            return { success: false, error: error.message || 'Could not load AI report.', code: error.code };
        }
    });

    ipcMain.handle('cloud-report:generate', async (event, sessionId, force = false) => {
        if (!trusted(event)) return { success: false, error: 'Reports are unavailable in this window.' };
        try {
            const data = await fetchReport(sessionId, { method: 'POST', force });
            return { success: true, data };
        } catch (error) {
            return { success: false, error: error.message || 'Could not generate AI report.', code: error.code };
        }
    });
}

module.exports = { setupCloudReports };
