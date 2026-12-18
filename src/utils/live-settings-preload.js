const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('liveSettings', {
    get: () => ipcRenderer.invoke('live-settings-get'),
    set: (key, value) => ipcRenderer.invoke('live-settings-set', key, value),
    getHelp: () => ipcRenderer.invoke('live-help-get'),
    close: () => ipcRenderer.send('live-settings-close'),
});
