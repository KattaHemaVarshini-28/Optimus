const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('screenshotPicker', {
    get: () => ipcRenderer.invoke('screenshot-picker-get'),
    done: area => ipcRenderer.send('screenshot-picker-done', area),
});
