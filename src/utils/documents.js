const { ipcMain } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { apiUrl, backendApiBase } = require('./backend-config');

// Resume upload for the Cloud start dialog. The renderer hands over the file; main sends it with the user's token
// (which never reaches the renderer) to POST /api/v1/documents/parse and returns the upload id and parsed Markdown.
const TYPES = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    txt: 'text/plain',
    md: 'text/markdown',
};
const MAX_BYTES = 5 * 1024 * 1024;

function setupDocumentsIpc(cloudAuth, getMainWindow) {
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
    ipcMain.handle('documents:parse', async (event, file) => {
        if (!trusted(event)) return { success: false, error: 'Uploads are unavailable in this window.' };
        try {
            if (!backendApiBase) throw new Error('Cloud is not configured in this build.');
            const name = typeof file?.name === 'string' ? file.name.slice(0, 160) : '';
            const ext = path.extname(name).slice(1).toLowerCase();
            const mime = Object.hasOwn(TYPES, ext) ? TYPES[ext] : null;
            if (!mime) throw new Error('Upload a PDF, DOCX, TXT or MD file.');
            if (!(file.data instanceof Uint8Array) || !file.data.byteLength) throw new Error('This file is empty.');
            if (file.data.byteLength > MAX_BYTES) throw new Error('Files can be up to 5 MB.');
            const token = await cloudAuth.accessToken();
            let response;
            try {
                response = await fetch(apiUrl('/v1/documents/parse'), {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}`, 'Content-Type': mime, 'X-File-Name': encodeURIComponent(name) },
                    body: file.data,
                    redirect: 'error',
                    signal: AbortSignal.timeout(120000),
                });
            } catch {
                throw new Error('Could not reach Cloud. Check your connection and try again.');
            }
            const data = await response.json().catch(() => null);
            if (!response.ok) throw new Error(data?.error?.message || 'This file could not be read. Please try again.');
            if (typeof data?.uploadId !== 'string' || typeof data.markdown !== 'string') throw new Error('This file could not be read.');
            return { success: true, data: { uploadId: data.uploadId, fileName: data.fileName || name, markdown: data.markdown } };
        } catch (error) {
            return { success: false, error: error.message || 'This file could not be read.' };
        }
    });
}

module.exports = { setupDocumentsIpc };
