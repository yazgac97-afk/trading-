// The Android counterpart of desktop/main.js: same bridge methods, on top of the small Java shell (window.Native).
import { makeWire, makeNet } from './net.js';
const N = window.Native, info = JSON.parse(N.info()); globalThis.__env = { SHREDDER_API_BASE: info.api || '' }; globalThis.__android = info; const TEST = !!info.test;
globalThis.Buffer = { byteLength: s => new TextEncoder().encode(s).length };
/* ---- native events ---- */
const waits = new Map(), http = new Map(), L = {}; let sq = 0; const nid = () => 'n' + ++sq;
const ask = (m, ...a) => new Promise((r, j) => { const id = nid(); waits.set(id, [r, j]); N[m](id, ...a); });
const emit = (c, d) => { for (const f of L[c] || []) f(d); };
window.__n = (t, id, d) => {
  if (t === 'r') { const w = waits.get(id); waits.delete(id); if (w) d && d.error ? w[1](new Error(d.error)) : w[0](d); }
  else if (t === 'h') http.get(id)?.(d); else if (t === 'tts') window.speechSynthesis.__ev(id, d); else if (t === 'files') emit('open-files', d); else if (t === 'ear') { const k = Object.keys(d)[0], v = d[k]; emit('speech', k === 'err' ? { type: 'error', id, code: v, message: v } : k === 'text' ? { type: 'text', id, text: v } : k === 'level' ? { type: 'level', id, v } : k === 'part' ? { type: 'part', id, text: v } : { type: k, id }); } else if (t === 'hide') mirror(true); else if (t === 'metrics') { info.w = d.w; setZoom(zoom); for (const t of [250, 800]) setTimeout(() => dispatchEvent(new Event('resize')), t); }
};
/* ---- data sources, web pages and MCP servers ---- */
const safeStorage = { isAsyncEncryptionAvailable: async () => N.vaultOk(), encryptStringAsync: async s => s, decryptStringAsync: async s => ({ result: String(s) || '{}' }) };
const vault = require('../../desktop/vault.js')({ file: 'vault', safeStorage }); const wires = makeWire(N, http, nid); let netMap = null; try { netMap = TEST && info.map ? JSON.parse(info.map) : null; } catch { /* none */ }
const drawPage = (u, sig) => new Promise((r, j) => { const ab = () => { N.drawStop(); j(new DOMException('aborted', 'AbortError')); }; sig.addEventListener('abort', ab, { once: true }); ask('draw', u).then(r, j).finally(() => sig.removeEventListener('abort', ab)); }); const netw = makeNet({ wire: wires.wire, vault, settings: () => set, draw: (u, s) => { const p = drawing.then(() => drawPage(u, s)); drawing = p.catch(() => {}); return p; }, map: netMap }); let drawing = Promise.resolve();
const tr = (a, b) => (set.lang === 'en' ? b : a); const mcp = require('../../desktop/mcp.js')({ vault, servers: () => set.mcp || [], offline: () => !!set.offline, version: info.version, log: m => N.log(m), changed: () => emit('mcp', 1), noEval: true, host: { fetchFn: wires.fetch, open: u => { if (!/^https?:\/\//.test(u)) return; N.link(u); }, wait: async () => { const port = N.loopStart(); if (!port) throw new Error('no free port'); emit('wait', tr('Tarayıcıda giriş bekleniyor', 'Waiting for the sign-in in the browser')); const code = ask('loopWait', tr('Bağlandı', 'Connected') + '|' + tr('Bu sekmeyi kapatıp Shredder’a dönebilirsin.', 'You can close this tab and go back to Shredder.'), tr('Bağlanamadı', 'Not connected') + '|' + tr('Shredder’a dönüp yeniden dene.', 'Go back to Shredder and try again.')).then(r => { if (r.code) return r.code; throw Object.assign(new Error(r.error || 'refused'), { code: r.error === 'late' ? 'late' : 'auth' }); }); code.catch(() => {}); return { redirect: `http://127.0.0.1:${port}/done`, code: () => code, close: () => { N.loopStop(); emit('wait', ''); } }; } } });
const bytes = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
/** fetch() for the AI module. The request leaves from Java, which adds the key; this page never holds it. */
function nfetch(url, o = {}) {
  return new Promise((ok, no) => {
    const id = nid(); let c, open = false, over = false; const ab = () => { if (over) return; over = true; N.httpCancel(id); const e = new DOMException('aborted', 'AbortError'); open ? c.error(e) : no(e); http.delete(id); }; if (o.signal?.aborted) return ab(); o.signal?.addEventListener('abort', ab, { once: true });
    http.set(id, d => {
      if (over) return; if (d.s) { open = true; const st = new ReadableStream({ start(x) { c = x; } }); ok(new Response(st, { status: d.s, statusText: d.m || '', headers: d.h || {} })); } else if (d.b) c.enqueue(bytes(d.b));
      else if (d.end) { over = true; http.delete(id); c.close(); } else if (d.err) { over = true; http.delete(id); const e = new Error(d.err); open ? c.error(e) : no(e); }
    }); N.http(id, o.method || 'GET', url, o.body || '');
  });
}
/* ---- database thread ---- */
let dbw, seq = 0; const pend = new Map(); let dirty = false, mt = 0; const WR = new Set(['put', 'putMany', 'patch', 'del', 'saveEngine', 'saveNumbers', 'purgeDoc']);
const startDb = () => new Promise((res, rej) => {
  dbw = new Worker('/db.js', { type: 'module' }); const parts = new Map();
  dbw.onmessage = e => { const m = e.data; if ('ready' in m) return m.ready ? res() : rej(new Error(m.error)); if (m.chunk) { N.tmpWrite(m.chunk, m.data, !m.first); return; } const p = pend.get(m.id); pend.delete(m.id); if (p) m.e ? p[1](new Error(m.e)) : p[0](m.r); };
  dbw.onerror = e => { const x = new Error(e.message || 'database'); for (const p of pend.values()) p[1](x); pend.clear(); rej(x); }; void parts;
});
const raw = (m, a, id = 'q' + ++seq) => new Promise((r, j) => { pend.set(id, [r, j]); dbw.postMessage({ id, m, a }); });
const db = async (m, ...a) => { const r = await raw(m, a); if (WR.has(m)) { dirty = true; clearTimeout(mt); mt = setTimeout(mirror, 45000); } return r; };
/** Second copy of the library in the app's own files, so that a cleared WebView store loses nothing. */
let mw = null; const mirror = now => { if (!dirty || mw) return mw; dirty = false; clearTimeout(mt); void now; return (mw = (async () => { const id = 'mirror' + ++seq; try { await raw('$export', [], id); if (!N.mirror(id)) dirty = true; } catch { dirty = true; } mw = null; })()); };
/* ---- state ---- */
let set = {}, hasKey = info.key, cfg, ai, zoom = 1; const queued = info.files || [];
const bundled = fetch('/models.json').then(r => r.json()); const loadCfg = async () => { const b = await bundled; try { const u = JSON.parse(N.cfg('') || '{}'); cfg = { ...b, ...u, tiers: { ...b.tiers, ...u.tiers }, prices: u.prices || b.prices }; } catch (e) { cfg = { ...b, error: e.message }; } return cfg; };
const setZoom = z => { zoom = z; const w = info.w || screen.width; document.querySelector('meta[name=viewport]').content = `width=${Math.round(w / z)},initial-scale=${z},minimum-scale=${z},maximum-scale=${z},user-scalable=no`; };
const mimeOf = n => ({ pdf: 'application/pdf', md: 'text/markdown', html: 'text/html', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', csv: 'text/csv', png: 'image/png', json: 'application/json' })[n.split('.').pop()] || 'application/octet-stream';
async function toTmp(data) { const id = nid(); const b = new Blob([data]); if (!b.size) N.tmpWrite(id, '', false); for (let i = 0; i < b.size; i += 768 * 1024) { const u = await new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = j; f.readAsDataURL(b.slice(i, i + 768 * 1024)); }); N.tmpWrite(id, u.split(',')[1] || '', i > 0); } return id; }
const H = {
  boot: async () => { await ready; { const v = set.__ver; set = await db('settings'); Object.defineProperty(set, '__ver', { value: v }); } N.offline(!!set.offline); return { settings: set, version: info.version, key: hasKey, cfg, secure: true, files: queued.splice(0), t0: performance.timeOrigin, data: '', test: TEST, android: info }; },
  db: (m, ...a) => { if (!['put', 'putMany', 'patch', 'get', 'list', 'count', 'del', 'sum', 'saveEngine', 'saveNumbers', 'search', 'stats'].includes(m)) throw new Error('not allowed'); return db(m, ...a); },
  set: async (k, v) => { if (v === undefined || v === null) { delete set[k]; await db('del', 'settings', k); } else { set[k] = v; await db('put', 'settings', { k, v }); } if (k === 'offline') { N.offline(!!v); if (v) { ai.cancelAll(); mcp.closeAll(); } } if (k === 'theme' || k === 'lang') N.look(String(set.theme || ''), String(set.lang || 'tr')); emit('setting', { k, v: v ?? null }); return true; },
  keySet: async v => { v = String(v || '').trim(); if (!N.keySet(v)) return { ok: false, why: 'nosecure' }; hasKey = !!v; return { ok: true, has: hasKey }; },
  cfg: loadCfg, cfgOpen: () => true, cfgSet: async p => { const u = { ...cfg, ...p }; delete u.error; N.cfg(JSON.stringify(u, null, 2)); return loadCfg(); },
  ai: async (id, req) => { try { return { r: await ai.send(id, req, (type, data) => emit('ai', { id, type, data })) }; } catch (e) { if (e.code !== 'aborted') N.log('ai ' + e.code + ' ' + (e.status || '')); return { e: { code: e.code || 'server', message: ai.scrub(e.message) } }; } },
  speechState: () => ({ can: N.earCan(), ready: N.earCan(), busy: null, size: 0, disk: 0 }), speechStart: lang => { const id = nid(); N.ear(id, lang === 'tr' || lang === 'en' ? lang : ''); return id; }, speechStop: id => { N.earStop(String(id)); return true; }, speechAbort: id => { N.earDrop(String(id)); return true; },
  aiCancel: id => ai.cancel(id), aiCount: () => ({ sent: ai.count(), blocked: 0 }),
  aiCall: async (m, ...a) => { try { if (!['models', 'batchCreate', 'batchGet', 'batchCancel', 'batchResults'].includes(m)) throw new Error('not allowed'); return { r: await ai[m](...a) }; } catch (e) { return { e: { code: e.code || 'server', message: ai.scrub(e.message) } }; } },
  pick: async o => (await ask('pick', !!o.folder, !!o.multi)) || [],
  importFile: async uri => {
    const f = await ask('importUri', String(uri)); if (f.bad) throw new Error('NOT_PDF'); const dup = await db('get', 'docs', { hash: f.hash }); if (dup) { N.tmpDrop(f.tmp); return { dup }; }
    const id = 'd' + f.hash.slice(0, 12) + Date.now().toString(36); if (!N.commitDoc(f.tmp, id)) throw new Error('copy failed'); const doc = { id, hash: f.hash, title: f.name.replace(/\.pdf$/i, '').replace(/_/g, ' '), name: f.name, path: '', linked: 0, size: f.size, pages: 0, lang: '', folder: '', fav: 0, tags: [], added: Date.now(), opened: 0, status: 'new', progress: {}, localonly: 0, trashed: 0, meta: {} }; await db('put', 'docs', doc); return { doc };
  },
  purge: async id => { await db('purgeDoc', id); N.dropDoc(id); return true; }, showFile: async id => N.openDoc(id, (await db('get', 'docs', id))?.name || 'belge.pdf'),
  save: async (o, data) => { const t = await toTmp(data); return ask('saveAs', t, o.name, mimeOf(o.name)); },
  pdf: async (o, html) => { const t = await toTmp(html); N.print(t, o.name.replace(/\.pdf$/, '')); return null; },
  apkg: async (o, name, cards) => { const id = 'apkg' + ++seq; await raw('$apkg', [name, cards], id); return ask('saveAs', id, o.name, 'application/octet-stream'); },
  reveal: f => N.openUri(String(f)), paste: () => JSON.parse(N.paste()), clip: o => { N.clip(o.text || '', o.html || '', o.png ? o.png.split(',')[1] : ''); return true; },
  backup: async () => { const id = 'bk' + ++seq, r = await raw('$export', [], id), st = await db('stats'); return ask('backup', id, `Shredder backup ${new Date().toISOString().slice(0, 10)}.shredder`, JSON.stringify({ app: 'Shredder', version: info.version, at: Date.now(), stats: st, db: r.v }), r.size); },
  backupPick: async () => { const r = await ask('backupPick'); if (!r) return null; if (!r.manifest) throw new Error('NOT_BACKUP'); const m = JSON.parse(r.manifest); if (m.app !== 'Shredder') throw new Error('NOT_BACKUP'); if (m.db > set.__ver) throw new Error('NEWER_DB'); return { path: 'x', info: m }; },
  restore: async () => { await ask('restoreUnpack'); const c = await raw('$check', ['/tmp/restore.db']); if (!c.ok) throw new Error('BAD_BACKUP'); dirty = true; await mirror(true); await mw; if (!N.restoreKeep()) throw new Error('restore'); await raw('$replace', ['/tmp/restore.db']); N.restoreDone(); return true; },
  zoom: z => { setZoom(Math.max(0.5, Math.min(2, z))); return zoom; }, full: () => false, toolWin: () => false, toolClose: () => true,
  link: u => { if (/^https?:\/\//.test(u) && !set.offline) { N.link(u); return true; } return false; }, openData: () => true, relaunch: () => location.reload(),
  ...require('../../desktop/links.js')({ set: () => set, save: async (k, v) => { set[k] = v; await db('put', 'settings', { k, v }); emit('setting', { k, v }); }, vault: () => vault, netw: () => netw, mcp, nid: p => p + [...crypto.getRandomValues(new Uint8Array(5))].map(x => x.toString(16).padStart(2, '0')).join('') }),
  info: async () => ({ mem: [{ t: 'app', mb: N.memory() }], stats: await db('stats') }),
};
window.bridge = {
  call: async (m, ...a) => { if (!Object.hasOwn(H, m)) throw new Error('unknown ' + m); try { return await H[m](...a); } catch (x) { N.log(m + ': ' + (ai ? ai.scrub(x.message) : x.message)); throw new Error(x.message); } },
  on: (c, f) => { (L[c] = L[c] || []).push(f); return () => { L[c] = L[c].filter(x => x !== f); }; }, pathOf: () => '',
};
/* ---- speech: Android's own voices behind the standard interface ---- */
class Utter { constructor(t) { this.text = t; this.rate = 1; this.lang = ''; this.voice = null; } }
let voices = null, cur = null; const lsn = []; const SS = {
  getVoices() { if (!voices) { voices = []; ask('voices').then(v => { voices = v || []; lsn.splice(0).forEach(f => f()); }); } return voices; }, addEventListener: (t, f) => lsn.push(f),
  speak(u) { cur = u; const id = (u.id = nid()); N.speak(id, u.text, u.voice?.name || '', u.lang, u.rate); }, cancel() { const u = cur; cur = null; if (u) N.speakStop(); }, pause() { if (cur) { SS.held = cur; cur = null; N.speakStop(); } }, resume() { const u = SS.held; SS.held = null; if (u) SS.speak(u); },
  __ev(id, d) { const u = cur; if (!u || u.id !== id) return; cur = null; d === 'end' ? u.onend?.() : u.onerror?.({ error: 'failed' }); },
};
Object.defineProperty(window, 'speechSynthesis', { value: SS, configurable: true }); window.SpeechSynthesisUtterance = Utter;
/* Drawing goes on while the app is in the background, where animation frames stop, and when a frame is late. */
const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => { if (document.hidden) return setTimeout(() => f(performance.now()), 16); let done = false; const g = t => { if (!done) { done = true; f(t); } }; setTimeout(() => g(performance.now()), 400); return raf(g); };
const ready = (async () => { await loadCfg(); await vault.load(); await startDb(); const s = await db('settings'); ai = require('../../desktop/ai.js')({ getKey: () => (hasKey ? '[key]' : null), getCfg: () => cfg, db, settings: () => set, log: m => N.log(m), fetchFn: nfetch, slow: TEST ? 0.02 : 1 }); set = s; Object.defineProperty(set, '__ver', { value: (await raw('$ver', [])), enumerable: false }); N.look(String(s.theme || ''), String(s.lang || 'tr')); navigator.storage?.persist?.().catch(() => {}); })();
ready.catch(e => { const m = e.message === 'NEWER_DB' ? 'Bu kütüphane daha yeni bir Shredder sürümüyle açılmış. This library was opened by a newer version.' : 'Shredder: ' + e.message; N.log(m); document.getElementById('app').textContent = m; });
