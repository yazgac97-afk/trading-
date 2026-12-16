// Minimal bridge for the sandboxed renderer: local disk backups and the optional AI assistant. No other Node access.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tiDesktop', {
  saveBackup: (json) => ipcRenderer.invoke('ti:backup-save', json),
  listBackups: () => ipcRenderer.invoke('ti:backup-list'),
  readBackup: (name) => ipcRenderer.invoke('ti:backup-read', name),
  backupDir: () => ipcRenderer.invoke('ti:backup-dir'),
  aiSetKey: (key) => ipcRenderer.invoke('ti:ai-key-set', key),
  aiKeyInfo: () => ipcRenderer.invoke('ti:ai-key-info'),
  aiChat: (req) => ipcRenderer.invoke('ti:ai-chat', req),
});
