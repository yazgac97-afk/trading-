/**
 * Spread Desk — Electron shell for Windows. Loads the bundled web app from dist/.
 * Hardened: context isolation + sandbox, no Node in the renderer, navigation locked to the
 * bundled files, external links open in the system browser, single instance, window size remembered.
 * Everything runs offline; progress lives in Chromium storage under the app's userData folder.
 */
const { app, BrowserWindow, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_ROOT = path.join(__dirname, '..', 'dist');
const INDEX = path.join(APP_ROOT, 'index.html');

const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');
function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    if ([b.width, b.height].every((n) => Number.isFinite(n) && n >= 380 && n <= 10000)) return b;
  } catch { /* first run */ }
  return { width: 1440, height: 920 };
}
function saveBounds(win) {
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch { /* ignore */ }
}
const isExternalHttp = (url) => { try { const u = new URL(url); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; } };
const fold = (p) => { const n = path.normalize(p).replace(/^[\\/](?=[A-Za-z]:)/, ''); return process.platform === 'win32' ? n.toLowerCase() : n; };
const isAppFile = (url) => { try { const u = new URL(url); return u.protocol === 'file:' && fold(decodeURIComponent(u.pathname)).startsWith(fold(APP_ROOT)); } catch { return false; } };

function createWindow() {
  const b = loadBounds();
  const win = new BrowserWindow({
    width: b.width, height: b.height,
    ...(Number.isFinite(b.x) && Number.isFinite(b.y) ? { x: b.x, y: b.y } : {}),
    minWidth: 380, backgroundColor: '#0E0F11', title: 'Spread Desk', autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
      allowRunningInsecureContent: false, spellcheck: false,
      backgroundThrottling: false, // real-time games keep their clocks when the window is in the background
    },
  });
  if (b.maximized) win.maximize();
  win.loadFile(INDEX);
  win.webContents.setWindowOpenHandler(({ url }) => { if (isExternalHttp(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (isAppFile(url)) return; e.preventDefault(); if (isExternalHttp(url)) shell.openExternal(url); });
  win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  win.on('close', () => saveBounds(win));
  return win;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    app.on('web-contents-created', (_e, wc) => wc.session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false)));
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
