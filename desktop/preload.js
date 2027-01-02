const { contextBridge, ipcRenderer, webUtils } = require('electron');
const CH = ['ai', 'setting', 'open-files', 'nav', 'tool-closed', 'alarm', 'mcp', 'speech'];
contextBridge.exposeInMainWorld('bridge', {
  call: (m, ...a) => ipcRenderer.invoke('b', m, ...a),
  on: (c, f) => { if (!CH.includes(c)) return () => {}; const h = (e, d) => f(d); ipcRenderer.on(c, h); return () => ipcRenderer.removeListener(c, h); },
  pathOf: f => webUtils.getPathForFile(f),
});
