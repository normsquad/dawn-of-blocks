// The few things the game may ask of the desktop version.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { check: () => ipcRenderer.invoke('check'), update: say => { const f = (e, t) => { try { say?.(String(t)); } catch { } }; ipcRenderer.on('progress', f); return ipcRenderer.invoke('update').finally(() => ipcRenderer.off('progress', f)); }, quit: () => ipcRenderer.send('quit') });
