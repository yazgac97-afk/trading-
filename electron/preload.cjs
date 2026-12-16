// Minimal bridge for the sandboxed renderer: local disk backups only. No other Node access.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tiDesktop', {
  saveBackup: (json) => ipcRenderer.invoke('ti:backup-save', json),
  listBackups: () => ipcRenderer.invoke('ti:backup-list'),
  readBackup: (name) => ipcRenderer.invoke('ti:backup-read', name),
  backupDir: () => ipcRenderer.invoke('ti:backup-dir'),
});
