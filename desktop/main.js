const { app, BrowserWindow, ipcMain, protocol, dialog, safeStorage, shell, session, net, Menu, clipboard, ClipboardItem, screen } = require('electron');
app.commandLine.appendSwitch('enable-unsafe-swiftshader'); // 3D pictures also on computers without a usable graphics card; only the app's own drawing code runs there
const { Worker } = require('node:worker_threads'); const fs = require('node:fs'), fsp = fs.promises, path = require('node:path'), crypto = require('node:crypto'); const { Readable } = require('node:stream');
const makeAI = require('./ai.js');
const T0 = Date.now(), ROOT = path.join(__dirname, '..'), TEST = !!process.env.SHREDDER_TEST;
if (process.env.SHREDDER_DATA) app.setPath('userData', process.env.SHREDDER_DATA);
const DATA = path.join(app.getPath('userData'), 'library'), FILES = path.join(DATA, 'files'), KEYF = path.join(app.getPath('userData'), 'key.bin'), CFGF = path.join(app.getPath('userData'), 'models.json'), WINF = path.join(app.getPath('userData'), 'window.json');
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,MediaRouter,OptimizationHints,Translate'); app.commandLine.appendSwitch('disable-background-networking'); app.commandLine.appendSwitch('disable-component-update');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
if (!app.requestSingleInstanceLock()) { app.quit(); } else {
  let win = null, tool = null, dbw, set = {}, blocked = 0; const pend = new Map(); let seq = 0; const openQ = [];
  const pdfArgs = a => a.slice(1).filter(x => /\.pdf$/i.test(x) && fs.existsSync(x)).map(x => path.resolve(x));
  app.on('second-instance', (e, argv, cwd) => { const f = argv.slice(1).filter(x => /\.pdf$/i.test(x)).map(x => path.resolve(cwd, x)).filter(x => fs.existsSync(x)); if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (f.length) win.webContents.send('open-files', f); } });
  openQ.push(...pdfArgs(process.argv));

  /* ---- database thread ---- */
  const startDb = () => new Promise((res, rej) => { dbw = new Worker(path.join(__dirname, 'db.js'), { workerData: { dir: DATA } }); dbw.on('message', m => { if ('ready' in m) return m.ready ? res() : rej(new Error(m.error)); const p = pend.get(m.id); pend.delete(m.id); if (p) m.e ? p[1](new Error(m.e)) : p[0](m.r); }); dbw.on('error', e => { for (const p of pend.values()) p[1](e); pend.clear(); rej(e); }); });
  const db = (m, ...a) => new Promise((r, j) => { const id = ++seq; pend.set(id, [r, j]); dbw.postMessage({ id, m, a }); });

  /* ---- key: encrypted by the operating system ---- */
  let key = null, secure = false; const loadKey = async () => { try { secure = await safeStorage.isAsyncEncryptionAvailable(); if (secure && fs.existsSync(KEYF)) { const d = await safeStorage.decryptStringAsync(fs.readFileSync(KEYF)); key = d.result; if (d.shouldReEncrypt) fs.writeFileSync(KEYF, await safeStorage.encryptStringAsync(key)); } } catch { key = null; } };
  const bundled = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'models.json'), 'utf8')); let cfg; const loadCfg = () => { const b = bundled(); try { if (!fs.existsSync(CFGF)) fs.writeFileSync(CFGF, JSON.stringify(b, null, 2)); const u = JSON.parse(fs.readFileSync(CFGF, 'utf8')); cfg = { ...b, ...u, tiers: { ...b.tiers, ...u.tiers }, prices: u.prices || b.prices }; } catch (e) { cfg = { ...b, error: e.message }; } return cfg; };
  let ai;

  /* ---- files ---- */
  const okId = id => { if (!/^[\w-]{6,64}$/.test(id)) throw new Error('bad id'); return id; };
  const docFile = async id => { const own = path.join(FILES, okId(id) + '.pdf'); if (fs.existsSync(own)) return own; const d = await db('get', 'docs', id); if (d && d.linked && d.path && fs.existsSync(d.path)) return d.path; return null; };
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.gz': 'application/octet-stream', '.bcmap': 'application/octet-stream', '.pfb': 'application/octet-stream' };
  const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; media-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'";
  async function serve(req) {
    const u = new URL(req.url); if (u.host !== 'shredder') return new Response('', { status: 404 }); let p = decodeURIComponent(u.pathname);
    if (p.startsWith('/doc/')) {
      let f; try { f = await docFile(p.slice(5)); } catch { f = null; } if (!f) return new Response('missing', { status: 404 }); const size = (await fsp.stat(f)).size, m = (req.headers.get('range') || '').match(/bytes=(\d+)-(\d*)/);
      const a = m ? +m[1] : 0, b = m && m[2] ? Math.min(+m[2], size - 1) : size - 1; if (a > b) return new Response('', { status: 416 });
      if (m && b - a < 4e6) { const h = await fsp.open(f), buf = Buffer.alloc(b - a + 1); await h.read(buf, 0, buf.length, a); await h.close(); return new Response(buf, { status: 206, headers: { 'content-type': 'application/pdf', 'content-length': '' + buf.length, 'content-range': `bytes ${a}-${b}/${size}`, 'accept-ranges': 'bytes' } }); }
      return new Response(Readable.toWeb(fs.createReadStream(f, { start: a, end: b })), { status: m ? 206 : 200, headers: { 'content-type': 'application/pdf', 'content-length': '' + (b - a + 1), 'accept-ranges': 'bytes', ...(m ? { 'content-range': `bytes ${a}-${b}/${size}` } : {}) } });
    }
    if (p === '/') p = '/index.html'; const f = path.normalize(path.join(ROOT, 'web', p)); if (!f.startsWith(path.join(ROOT, 'web') + path.sep)) return new Response('', { status: 403 });
    try { const b = await fsp.readFile(f); return new Response(b, { headers: { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' } }); } catch { return new Response('', { status: 404 }); }
  }

  /* ---- windows ---- */
  function lock(w) {
    w.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url) && !set.offline) shell.openExternal(url); return { action: 'deny' }; });
    w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://shredder/')) { e.preventDefault(); if (/^https?:\/\//.test(url) && !set.offline) shell.openExternal(url); } });
    w.webContents.on('will-attach-webview', e => e.preventDefault());
  }
  const bg = () => ({ 'tt-black': '#000000', 'tt-bluegrid': '#0d1522', 'tt-slate': '#1b1f24', forest: '#0f1613', white: '#f5f6f8', paper: '#f4eee1', silver: '#e0e3e8' })[set.theme] || '#101215';
  const pref = () => ({ preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: false, backgroundThrottling: false, v8CacheOptions: 'bypassHeatCheck' });
  async function createWindow() {
    let s = {}; try { s = JSON.parse(fs.readFileSync(WINF, 'utf8')); } catch { /* first start */ } const wa = screen.getPrimaryDisplay().workAreaSize; const vis = s.x != null && screen.getAllDisplays().some(d => s.x >= d.bounds.x - 50 && s.y >= d.bounds.y - 50 && s.x < d.bounds.x + d.bounds.width - 100 && s.y < d.bounds.y + d.bounds.height - 100);
    win = new BrowserWindow({ width: Math.min(s.width || 1440, wa.width), height: Math.min(s.height || 900, wa.height), ...(vis ? { x: s.x, y: s.y } : {}), minWidth: 720, minHeight: 520, show: false, backgroundColor: bg(), autoHideMenuBar: true, title: 'Shredder', icon: path.join(ROOT, process.platform === 'win32' ? 'icon.ico' : 'icon.png'), webPreferences: pref() });
    Menu.setApplicationMenu(null); lock(win); if (s.max) win.maximize(); win.once('ready-to-show', () => win.show());
    const save = () => { if (win && !win.isDestroyed()) { const b = win.getNormalBounds(); try { fs.writeFileSync(WINF, JSON.stringify({ ...b, max: win.isMaximized() })); } catch { /* read-only disk */ } } };
    win.on('close', save); win.on('closed', () => { win = null; if (tool && !tool.isDestroyed()) tool.close(); });
    win.webContents.on('render-process-gone', (e, d) => { log('renderer gone ' + d.reason); if (d.reason !== 'clean-exit' && win) win.reload(); });
    if (TEST) win.webContents.on('console-message', e => { if (e.level === 'error') log('console: ' + e.message); });
    await win.loadURL('app://shredder/index.html');
  }
  const LOGF = path.join(app.getPath('userData'), 'shredder.log'); const log = m => { try { if (fs.existsSync(LOGF) && fs.statSync(LOGF).size > 1e6) fs.renameSync(LOGF, LOGF + '.old'); fs.appendFileSync(LOGF, new Date().toISOString() + ' ' + (ai ? ai.scrub(m) : m) + '\n'); } catch { /* ignore */ } };

  /* ---- bridge ---- */
  const H = {
    boot: async () => { set = await db('settings'); return { settings: set, version: app.getVersion(), key: !!key, cfg, secure, files: openQ.splice(0), t0: T0, data: app.getPath('userData'), test: TEST }; },
    db: (m, ...a) => { if (!['put', 'putMany', 'patch', 'get', 'list', 'count', 'del', 'sum', 'saveEngine', 'saveNumbers', 'search', 'stats'].includes(m)) throw new Error('not allowed'); return db(m, ...a); },
    set: async (k, v) => { if (v === undefined || v === null) { delete set[k]; await db('del', 'settings', k); } else { set[k] = v; await db('put', 'settings', { k, v }); } if (k === 'offline' && v) ai.cancelAll(); for (const w of BrowserWindow.getAllWindows()) w.webContents.send('setting', { k, v: v ?? null }); return true; },
    keySet: async v => { v = String(v || '').trim(); if (!v) { key = null; fs.rmSync(KEYF, { force: true }); return { ok: true, has: false }; } if (!secure) return { ok: false, why: 'nosecure' }; fs.writeFileSync(KEYF, await safeStorage.encryptStringAsync(v)); key = v; return { ok: true, has: true }; },
    cfg: () => loadCfg(), cfgOpen: () => TEST || shell.openPath(CFGF), cfgSet: p => { const u = { ...cfg, ...p }; delete u.error; fs.writeFileSync(CFGF, JSON.stringify(u, null, 2)); return loadCfg(); },
    ai: async (id, req) => { try { return { r: await ai.send(id, req, (type, data) => win?.webContents.send('ai', { id, type, data })) }; } catch (e) { if (e.code !== 'aborted') log('ai ' + e.code + ' ' + (e.status || '')); return { e: { code: e.code || 'server', message: ai.scrub(e.message) } }; } },
    aiCancel: id => ai.cancel(id), aiCount: () => ({ sent: ai.count(), blocked }),
    aiCall: async (m, ...a) => { try { if (!['models', 'batchCreate', 'batchGet', 'batchCancel', 'batchResults'].includes(m)) throw new Error('not allowed'); return { r: await ai[m](...a) }; } catch (e) { return { e: { code: e.code || 'server', message: ai.scrub(e.message) } }; } },
    pick: async o => { if (TEST) return []; const r = await dialog.showOpenDialog(win, { properties: o.folder ? ['openDirectory'] : ['openFile', ...(o.multi ? ['multiSelections'] : [])], filters: o.filters || [{ name: 'PDF', extensions: ['pdf'] }] }); if (r.canceled) return []; if (!o.folder) return r.filePaths; const out = []; const walk = (d, l) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory() && l < 5 && !e.name.startsWith('.')) walk(p, l + 1); else if (/\.pdf$/i.test(e.name)) out.push(p); } }; walk(r.filePaths[0], 0); return out; },
    importFile: async (p, link) => { p = path.resolve(String(p)); if (!/\.pdf$/i.test(p)) throw new Error('NOT_PDF'); const st = await fsp.stat(p); const h = crypto.createHash('sha256'); await new Promise((r, j) => fs.createReadStream(p).on('data', d => h.update(d)).on('end', r).on('error', j)); const hash = h.digest('hex'); const dup = await db('get', 'docs', { hash }); if (dup) return { dup }; const id = 'd' + hash.slice(0, 12) + Date.now().toString(36); if (!link) { fs.mkdirSync(FILES, { recursive: true }); await fsp.copyFile(p, path.join(FILES, id + '.pdf')); } const name = path.basename(p); const doc = { id, hash, title: name.replace(/\.pdf$/i, '').replace(/_/g, ' '), name, path: p, linked: link ? 1 : 0, size: st.size, pages: 0, lang: '', folder: '', fav: 0, tags: [], added: Date.now(), opened: 0, status: 'new', progress: {}, localonly: 0, trashed: 0, meta: {} }; await db('put', 'docs', doc); return { doc }; },
    purge: async id => { const f = path.join(FILES, okId(id) + '.pdf'); await db('purgeDoc', id); await fsp.rm(f, { force: true }); return true; },
    showFile: async id => { const f = await docFile(id); if (f && !TEST) shell.showItemInFolder(f); return !!f; },
    save: async (o, data) => { let f = o.path && TEST ? o.path : null; if (!f && TEST) return null; if (!f) { const r = await dialog.showSaveDialog(win, { defaultPath: path.join(set.exportDir || app.getPath('documents'), o.name), filters: o.filters }); if (r.canceled) return null; f = r.filePath; set.exportDir = path.dirname(f); db('put', 'settings', { k: 'exportDir', v: set.exportDir }); } await fsp.writeFile(f, typeof data === 'string' ? data : Buffer.from(data)); return f; },
    pdf: async (o, html) => { let f = o.path && TEST ? o.path : null; if (!f && TEST) return null; if (!f) { const r = await dialog.showSaveDialog(win, { defaultPath: path.join(set.exportDir || app.getPath('documents'), o.name), filters: [{ name: 'PDF', extensions: ['pdf'] }] }); if (r.canceled) return null; f = r.filePath; } const tmp = path.join(app.getPath('temp'), 'shredder-' + Date.now() + '.html'); await fsp.writeFile(tmp, html); const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, javascript: false } }); try { await w.loadFile(tmp); await fsp.writeFile(f, await w.webContents.printToPDF({ printBackground: true, pageSize: 'A4', margins: { top: 0.6, bottom: 0.7, left: 0.6, right: 0.6 }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#666"><span class="pageNumber"></span> / <span class="totalPages"></span></div>', generateDocumentOutline: true, generateTaggedPDF: true })); } finally { w.destroy(); await fsp.rm(tmp, { force: true }); } return f; },
    apkg: async (o, name, cards) => { let f = o.path && TEST ? o.path : null; if (!f && TEST) return null; if (!f) { const r = await dialog.showSaveDialog(win, { defaultPath: path.join(set.exportDir || app.getPath('documents'), o.name), filters: [{ name: 'Anki', extensions: ['apkg'] }] }); if (r.canceled) return null; f = r.filePath; } await db('apkg', f, name, cards); return f; },
    reveal: f => { if (!TEST) shell.showItemInFolder(String(f)); return true; },
    paste: async () => { for (const it of await clipboard.read()) { const t = it.types.find(x => /^image\//.test(x)); if (t) { const b = await it.getType(t); return { png: `data:${b.type || t};base64,` + Buffer.from(await b.arrayBuffer()).toString('base64') }; } } return { text: await clipboard.readText() }; },
    clip: async o => { const d = {}; if (o.png) d['image/png'] = new Blob([Buffer.from(o.png.split(',')[1], 'base64')], { type: 'image/png' }); if (o.text || !o.png) d['text/plain'] = o.text || ' '; if (o.html) d['text/html'] = o.html; await clipboard.write([new ClipboardItem(d)]); return true; },
    backup: async o => { let f = o?.path && TEST ? o.path : null; if (!f && TEST) return null; if (!f) { const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), `Shredder backup ${new Date().toISOString().slice(0, 10)}.shredder`), filters: [{ name: 'Shredder', extensions: ['shredder'] }] }); if (r.canceled) return null; f = r.filePath; } return { path: f, ...await db('backup', f, FILES, { version: app.getVersion() }) }; },
    backupPick: async o => { let f = o?.path && TEST ? o.path : null; if (!f && TEST) return null; if (!f) { const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Shredder', extensions: ['shredder', 'zip'] }] }); if (r.canceled) return null; f = r.filePaths[0]; } return { path: f, info: await db('readBackup', f) }; },
    restore: async f => { const r = await db('restore', f, FILES); set = await db('settings'); return r; },
    zoom: (e, z) => { const w = BrowserWindow.fromWebContents(e.sender); w.webContents.setZoomFactor(Math.max(0.5, Math.min(2, z))); return w.webContents.getZoomFactor(); },
    full: e => { const w = BrowserWindow.fromWebContents(e.sender); w.setFullScreen(!w.isFullScreen()); return w.isFullScreen(); },
    toolWin: async (hash) => { if (tool && !tool.isDestroyed()) { tool.webContents.send('nav', hash); tool.focus(); return true; } tool = new BrowserWindow({ width: 900, height: 860, backgroundColor: bg(), autoHideMenuBar: true, title: 'Shredder', icon: path.join(ROOT, process.platform === 'win32' ? 'icon.ico' : 'icon.png'), webPreferences: pref() }); lock(tool); tool.on('closed', () => { tool = null; win?.webContents.send('tool-closed'); }); await tool.loadURL('app://shredder/index.html?tool=1' + hash); return true; },
    toolClose: () => { if (tool && !tool.isDestroyed()) tool.close(); return true; }, link: u => { if (/^https?:\/\//.test(u) && !set.offline) { if (!TEST) shell.openExternal(u); return true; } return false; },
    openData: () => TEST || shell.openPath(app.getPath('userData')), relaunch: () => { app.relaunch(); app.exit(0); },
    info: async () => ({ mem: app.getAppMetrics().map(m => ({ t: m.type, mb: Math.round(m.memory.workingSetSize / 1024) })), stats: await db('stats') }),
  };
  const SENDER = new Set(['zoom', 'full']);
  ipcMain.handle('b', async (e, m, ...a) => { if (!e.senderFrame || !e.senderFrame.url.startsWith('app://shredder/')) throw new Error('refused'); if (!Object.hasOwn(H, m)) throw new Error('unknown ' + m); try { return SENDER.has(m) ? await H[m](e, ...a) : await H[m](...a); } catch (x) { log(m + ': ' + x.message); throw new Error(x.message); } });

  app.whenReady().then(async () => {
    protocol.handle('app', serve);
    const ses = session.defaultSession; ses.setPermissionRequestHandler((w, p, cb) => cb(p === 'clipboard-sanitized-write' || p === 'fullscreen')); ses.webRequest.onBeforeRequest((d, cb) => { const ok = /^(app|blob|data|devtools|file|chrome):/.test(d.url); if (!ok) blocked++; cb({ cancel: !ok }); });
        loadCfg(); await loadKey();
    ai = makeAI({ getKey: () => key, getCfg: () => cfg, db, settings: () => set, log, fetchFn: (u, o) => session.fromPartition('ai', { cache: false }).fetch(u, o), slow: TEST ? 0.02 : 1 });
    try { await startDb(); set = await db('settings'); } catch (e) { dialog.showErrorBox('Shredder', e.message === 'NEWER_DB' ? 'Bu kütüphane daha yeni bir Shredder sürümüyle açılmış. Lütfen yeni sürümü kullanın.\nThis library was opened by a newer version of Shredder. Please use the newer version.' : e.message); app.exit(1); return; }
    await createWindow();
  });
  app.on('window-all-closed', async () => { try { await Promise.race([db('close'), new Promise(r => setTimeout(r, 2500))]); } catch { /* closing */ } app.quit(); });
}
