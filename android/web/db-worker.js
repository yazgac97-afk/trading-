// Runs the same desktop/db.js inside a web worker. Extra messages move whole databases in and out (mirror, backup, restore).
import init from '@sqlite.org/sqlite-wasm';
const DB = '/library/shredder.db', b64 = u8 => new FileReaderSync().readAsDataURL(new Blob([u8])).split(',')[1] || '';
const send = (id, u8, then) => { const n = 768 * 1024; for (let i = 0; i < u8.length; i += n) self.postMessage({ chunk: id, first: i === 0, data: b64(u8.subarray(i, i + n)) }); self.postMessage({ id, r: { size: u8.length, ...then } }); };
const X = {
  export: id => send(id, globalThis.__pool.exportFile(DB), { v: globalThis.__main.selectValue('PRAGMA user_version') }),
  ver: id => post({ id, r: globalThis.__main.selectValue('PRAGMA user_version') }),
  /** Checks a database that is about to be restored, without touching the current one. */
  async check(id, url) { const P = globalThis.__pool, u = new Uint8Array(await (await fetch(url)).arrayBuffer()), n = '/check.db'; if (P.getFileNames().includes(n)) P.unlink(n); P.importDb(n, u); const d = new P.OpfsSAHPoolDb(n); let ok, v; try { ok = d.selectValue('PRAGMA integrity_check'); v = d.selectValue('PRAGMA user_version'); } finally { d.close(); P.unlink(n); } self.postMessage({ id, r: { ok: ok === 'ok', v } }); },
  async replace(id, url) { const P = globalThis.__pool, u = new Uint8Array(await (await fetch(url)).arrayBuffer()); await callApi('close', []); P.unlink(DB); P.importDb(DB, u); self.postMessage({ id, r: true }); },
  apkg(id, name, cards) { const { write } = require('../../desktop/apkg.js'), { DatabaseSync } = require('./shims/sqlite.js'); const r = write(DatabaseSync, '/out.apkg', name, cards, '/'); const u = globalThis.__mem.get('/out.apkg'); globalThis.__mem.clear(); send(id, u, r); },
};
const wait = new Map(); let seq = 0; const post = self.postMessage.bind(self);
const callApi = (m, a) => new Promise((r, j) => { const id = 'x' + ++seq; wait.set(id, [r, j]); globalThis.__api({ id, m, a }); });
self.postMessage = m => { if (m && wait.has(m.id)) { const [r, j] = wait.get(m.id); wait.delete(m.id); m.e ? j(new Error(m.e)) : r(m.r); } else post(m); };
self.onmessage = async e => { const { id, m, a } = e.data; if (m.startsWith('$')) { try { await X[m.slice(1)](id, ...a); } catch (x) { post({ id, e: x.message }); } } else globalThis.__api({ id, m, a }); };
(async () => {
  try {
    const S = await init({ print() {}, printErr() {}, locateFile: f => '/sqlite/' + f }); let P, err;
    for (let i = 0; i < 25 && !P; i++) try { P = await S.installOpfsSAHPoolVfs({ name: 'shredder', directory: '/shredder-db', initialCapacity: 12 }); } catch (x) { err = x; await new Promise(r => setTimeout(r, 200)); }
    if (!P) throw err; globalThis.__sqlite = S; globalThis.__pool = P; globalThis.__mem = new Map(); let mirrored = false;
    if (!P.getFileNames().includes(DB)) { const r = await fetch('/mirror/shredder.db'); if (r.ok) { const u = new Uint8Array(await r.arrayBuffer()); if (u.length > 4096) { P.importDb(DB, u); mirrored = true; } } }
    require('../../desktop/db.js'); if (mirrored) post({ mirrored: true });
  } catch (x) { post({ ready: false, error: x.message || String(x) }); }
})();
