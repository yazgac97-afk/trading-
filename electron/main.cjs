/**
 * Trading Interview — Electron shell for Windows. Loads the bundled web app from dist/.
 * Hardened: context isolation + sandbox, no Node in the renderer, navigation locked to the
 * bundled files, external links open in the system browser, single instance, window size remembered.
 * Everything runs offline; progress lives in Chromium storage under the app's userData folder.
 */
const { app, BrowserWindow, shell, ipcMain, screen, session, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

 ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability', 'no-pings'].forEach((f) => app.commandLine.appendSwitch(f));

// The app was called "Spread Desk" before it became "Trading Interview". Chromium storage (all progress) lives in
// the userData folder, whose default name follows the product name. Pin it to the original folder so the rename
// never hides existing history.
app.setPath('userData', path.join(app.getPath('appData'), 'Spread Desk'));

// Disk backups written by the renderer (rotating, newest 14 kept) in userData/backups.
const backupDir = () => path.join(app.getPath('userData'), 'backups');
ipcMain.handle('ti:backup-save', (_e, json) => {
  try {
    if (typeof json !== 'string' || json.length > 200e6) return { ok: false };
    fs.mkdirSync(backupDir(), { recursive: true });
    const name = `trading-interview-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    fs.writeFileSync(path.join(backupDir(), name), json);
    const files = fs.readdirSync(backupDir()).filter((f) => f.endsWith('.json')).sort();
    for (const f of files.slice(0, Math.max(0, files.length - 14))) fs.unlinkSync(path.join(backupDir(), f));
    return { ok: true, name, dir: backupDir() };
  } catch (err) { return { ok: false, err: String(err) }; }
});
ipcMain.handle('ti:backup-list', () => { try { return fs.readdirSync(backupDir()).filter((f) => f.endsWith('.json')).sort().reverse(); } catch { return []; } });
ipcMain.handle('ti:backup-read', (_e, name) => {
  try { if (!/^trading-interview-[\w-]+\.json$/.test(name)) return null; return fs.readFileSync(path.join(backupDir(), name), 'utf8'); } catch { return null; }
});
ipcMain.handle('ti:backup-dir', () => backupDir());

// ---------- optional AI assistant (off until Eray switches it on and enters his own Anthropic API key) ----------
// The key is encrypted with the OS keychain (safeStorage) and never handed back to the page. Requests go from this
// main process straight to api.anthropic.com; the page itself still cannot reach the network.
const keyFile = () => path.join(app.getPath('userData'), 'ai-key.bin');
const readKey = () => {
  try { const b = fs.readFileSync(keyFile()); return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b) : b.toString('utf8'); } catch { return ''; }
};
ipcMain.handle('ti:ai-key-set', (_e, key) => {
  try {
    if (!key) { fs.rmSync(keyFile(), { force: true }); return true; }
    if (typeof key !== 'string' || key.length > 400) return false;
    fs.writeFileSync(keyFile(), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(key.trim()) : Buffer.from(key.trim(), 'utf8'));
    return true;
  } catch { return false; }
});
ipcMain.handle('ti:ai-key-info', () => { const k = readKey(); return k ? { set: true, tail: k.slice(-4), encrypted: safeStorage.isEncryptionAvailable() } : { set: false }; });
ipcMain.handle('ti:ai-chat', async (_e, req) => {
  const key = readKey();
  if (!key) return { error: 'no-key' };
  const allowed = ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'];
  const body = {
    model: allowed.includes(req?.model) ? req.model : 'claude-sonnet-5-5',
    max_tokens: Math.min(8000, Math.max(256, Number(req?.max_tokens) || 2000)),
    system: String(req?.system || '').slice(0, 60000),
    messages: (Array.isArray(req?.messages) ? req.messages : []).slice(-40).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 40000) })),
  };
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(120000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { error: j?.error?.message || `HTTP ${r.status}`, status: r.status };
    return { text: (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n'), usage: j.usage };
  } catch (err) { return { error: String(err && err.message || err) }; }
});

const APP_ROOT = path.join(__dirname, '..', 'dist');
const INDEX = path.join(APP_ROOT, 'index.html');

const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');
function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    if ([b.width, b.height].every((n) => Number.isFinite(n) && n >= 380 && n <= 10000)) {
      // a monitor that was unplugged: only reuse the position if it is still on a connected display
      if (Number.isFinite(b.x) && Number.isFinite(b.y)) {
        const on = screen.getAllDisplays().some((d) => { const w = d.workArea; return b.x + 80 > w.x && b.y + 40 > w.y && b.x < w.x + w.width - 80 && b.y < w.y + w.height - 40; });
        if (!on) { delete b.x; delete b.y; b.maximized = false; }
      }
      return b;
    }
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
    minWidth: 380, backgroundColor: '#0E0F11', title: 'Trading Interview', autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
      allowRunningInsecureContent: false, spellcheck: false,
      backgroundThrottling: false, // real-time games keep their clocks when the window is in the background
      preload: path.join(__dirname, 'preload.cjs'),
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
    // Privacy: the app is fully offline. No spell-check dictionary downloads and no network request of any kind
    // leaves the renderer (only the bundled file:// pages load; links open in the system browser instead).
    const ses = session.defaultSession;
    try { ses.setSpellCheckerEnabled(false); ses.setSpellCheckerDictionaryDownloadURL('http://127.0.0.1:9/'); } catch { /* older Electron */ }
    ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_d, cb) => cb({ cancel: true }));
    app.on('web-contents-created', (_e, wc) => wc.session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false)));
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
