// Library database. Runs in its own thread; the only code that touches SQLite.
const { parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs'), path = require('node:path');
const { fold } = require('../core/text.js');
const dir = workerData.dir, file = path.join(dir, 'shredder.db');
const VERSION = 4;
let db;
const TABLES = {
  docs: 'id TEXT PRIMARY KEY, hash TEXT, title TEXT, name TEXT, path TEXT, linked INT, size INT, pages INT, lang TEXT, folder TEXT, fav INT, tags JSON, added INT, opened INT, status TEXT, progress JSON, localonly INT, trashed INT, meta JSON',
  pages: 'doc TEXT, n INT, label TEXT, kind TEXT, w REAL, h REAL, conf REAL, text TEXT, meta JSON, PRIMARY KEY(doc,n)',
  atoms: 'doc TEXT, n INT, page INT, type TEXT, imp INT, sec INT, text TEXT, box JSON, meta JSON, PRIMARY KEY(doc,n)',
  secs: 'doc TEXT, n INT, title TEXT, level INT, p1 INT, p2 INT, a1 INT, a2 INT, y REAL, meta JSON, PRIMARY KEY(doc,n)',
  tabs: 'doc TEXT, n INT, page INT, page2 INT, title TEXT, atom INT, rows INT, cols INT, conf REAL, meta JSON, PRIMARY KEY(doc,n)',
  figs: 'doc TEXT, n INT, page INT, box JSON, cap TEXT, atom INT, meta JSON, PRIMARY KEY(doc,n)',
  nums: 'doc TEXT, n INT, atom INT, page INT, raw TEXT, value REAL, unit TEXT, cur TEXT, kind TEXT, hidden INT, label TEXT, tab INT, r INT, c INT, sec INT, meta JSON, PRIMARY KEY(doc,n)',
  checks: 'doc TEXT, n INT, kind TEXT, page INT, ok INT, num INT, tab INT, meta JSON, PRIMARY KEY(doc,n)',
  links: 'doc TEXT, n INT, kind TEXT, dst INT, src JSON, ok INT, meta JSON, PRIMARY KEY(doc,n)',
  runs: 'id TEXT PRIMARY KEY, doc TEXT, docs JSON, cfg JSON, status TEXT, created INT, updated INT, cost REAL, meta JSON',
  results: 'id TEXT PRIMARY KEY, run TEXT, doc TEXT, tool TEXT, scope TEXT, title TEXT, created INT, root TEXT, ver INT, cur INT, trashed INT, data JSON, meta JSON',
  steps: 'k TEXT PRIMARY KEY, run TEXT, doc TEXT, data JSON, usage JSON, created INT',
  ledger: 'run TEXT, doc TEXT, atom INT, state TEXT, result TEXT, why TEXT, PRIMARY KEY(run,doc,atom)',
  chats: 'id TEXT PRIMARY KEY, doc TEXT, title TEXT, created INT, updated INT, meta JSON',
  msgs: 'id TEXT PRIMARY KEY, chat TEXT, parent TEXT, role TEXT, created INT, data JSON',
  notes: 'id TEXT PRIMARY KEY, doc TEXT, title TEXT, html TEXT, created INT, updated INT, meta JSON',
  marks: 'id TEXT PRIMARY KEY, doc TEXT, page INT, kind TEXT, color TEXT, created INT, data JSON',
  questions: 'id TEXT PRIMARY KEY, doc TEXT, type TEXT, sec INT, atom INT, created INT, src TEXT, data JSON',
  answers: 'id TEXT PRIMARY KEY, question TEXT, doc TEXT, test TEXT, score REAL, created INT, data JSON',
  tests: 'id TEXT PRIMARY KEY, doc TEXT, mode TEXT, status TEXT, created INT, cfg JSON, data JSON',
  cards: 'id TEXT PRIMARY KEY, doc TEXT, front TEXT, back TEXT, due INT, ivl REAL, ease REAL, reps INT, lapses INT, created INT, meta JSON',
  boards: 'id TEXT PRIMARY KEY, doc TEXT, title TEXT, ord REAL, shut INT, created INT, updated INT, meta JSON',
  shots: 'id TEXT PRIMARY KEY, board TEXT, doc TEXT, ord REAL, created INT, data JSON',
  topics: 'id TEXT PRIMARY KEY, doc TEXT, title TEXT, created INT, updated INT, due INT, ivl REAL, meta JSON',
  tells: 'id TEXT PRIMARY KEY, topic TEXT, doc TEXT, kind TEXT, created INT, data JSON',
  slips: 'id TEXT PRIMARY KEY, topic TEXT, doc TEXT, state TEXT, created INT, updated INT, data JSON',
  presets: 'id TEXT PRIMARY KEY, name TEXT, created INT, data JSON',
  requests: 'id TEXT PRIMARY KEY, at INT, doc TEXT, kind TEXT, model TEXT, scope TEXT, bytes INT, intok INT, outtok INT, cached INT, cost REAL, status TEXT, batch INT',
  settings: 'k TEXT PRIMARY KEY, v JSON',
};
const COLS = {}, JS = {}; for (const [t, d] of Object.entries(TABLES)) { const c = d.replace(/, PRIMARY KEY\(.*\)$/, '').split(', ').map(x => x.split(' ')); COLS[t] = c.map(x => x[0]); JS[t] = new Set(c.filter(x => x[1] === 'JSON').map(x => x[0])); }
const IDX = ['atoms(doc,page)', 'nums(doc,page)', 'results(doc,tool)', 'results(run)', 'marks(doc,page)', 'notes(doc)', 'msgs(chat)', 'questions(doc)', 'answers(doc)', 'answers(question)', 'cards(due)', 'requests(at)', 'ledger(doc)', 'runs(doc)', 'steps(run)', 'docs(hash)', 'boards(doc)', 'shots(board)', 'topics(doc)', 'tells(topic)', 'slips(doc)'];

function open() {
  fs.mkdirSync(dir, { recursive: true }); const existed = fs.existsSync(file);
  db = new DatabaseSync(file); db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA cache_size=-32000; PRAGMA temp_store=MEMORY');
  const v = db.prepare('PRAGMA user_version').get().user_version;
  if (existed && v > VERSION) throw new Error('NEWER_DB');
  if (existed && v > 0 && v < VERSION) { // copy before any change
    const b = path.join(dir, 'backups'); fs.mkdirSync(b, { recursive: true }); db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    fs.copyFileSync(file, path.join(b, `before-v${VERSION}-${Date.now()}.db`));
  }
  db.exec('BEGIN');
  for (const [t, d] of Object.entries(TABLES)) {
    db.exec(`CREATE TABLE IF NOT EXISTS ${t}(${d.replace(/ JSON/g, ' TEXT')})`);
    const have = new Set(db.prepare(`PRAGMA table_info(${t})`).all().map(c => c.name)); // later versions only ever add columns
    for (const def of d.replace(/, PRIMARY KEY\(.*\)$/, '').split(', ')) { const [n, ty] = def.split(' '); if (!have.has(n)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${n} ${ty === 'JSON' ? 'TEXT' : ty}`); }
  }
  for (const i of IDX) db.exec(`CREATE INDEX IF NOT EXISTS ix_${i.replace(/\W+/g, '_')} ON ${i}`);
  db.exec(`CREATE VIRTUAL TABLE IF NOT EXISTS fts USING fts5(body, doc UNINDEXED, kind UNINDEXED, ref UNINDEXED, page UNINDEXED, tokenize="unicode61 remove_diacritics 0")`);
  db.exec(`PRAGMA user_version=${VERSION}; COMMIT`); stm.clear();
}
const stm = new Map(); const q = s => { let p = stm.get(s); if (!p) { p = db.prepare(s); stm.set(s, p); if (stm.size > 300) stm.delete(stm.keys().next().value); } return p; };
const enc = (t, r) => COLS[t].filter(c => r[c] !== undefined).map(c => [c, JS[t].has(c) ? (r[c] === null ? null : JSON.stringify(r[c])) : typeof r[c] === 'boolean' ? +r[c] : r[c]]);
const dec = (t, r) => { if (!r) return null; const o = {}; for (const k in r) o[k] = JS[t].has(k) && r[k] != null ? JSON.parse(r[k]) : r[k]; return o; };
const tbl = t => { if (!TABLES[t]) throw new Error('unknown table ' + t); return t; };
const col = (t, c) => { if (!COLS[t].includes(c)) throw new Error('unknown column ' + c); return c; };
function where(t, w) { const c = [], v = []; for (const [k, x] of Object.entries(w || {})) { const m = k.match(/^(\w+?)(__(?:gt|gte|lt|lte|ne|in|like|null))?$/); col(t, m[1]); const op = m[2]; if (op === '__in') { if (!x.length) c.push('0'); else { c.push(`${m[1]} IN (${x.map(() => '?').join()})`); v.push(...x); } } else if (op === '__null') c.push(`${m[1]} IS ${x ? '' : 'NOT '}NULL`); else if (op === '__ne') { c.push(`${m[1]} IS NOT ?`); v.push(x); } else if (x === null) c.push(`${m[1]} IS NULL`); else { c.push(`${m[1]} ${{ __gt: '>', __gte: '>=', __lt: '<', __lte: '<=', __like: 'LIKE' }[op] || '='} ?`); v.push(x); } } return [c.length ? ' WHERE ' + c.join(' AND ') : '', v]; }
const tx = f => { db.exec('BEGIN'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
const strip = h => String(h || '').replace(/<(?:br|\/p|\/li|\/h\d|\/td|\/div)[^>]*>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const allText = o => { const out = []; const w = (x, k) => { if (typeof x === 'string') { if (k !== 'u' && k !== 'l' && k !== 'c') out.push(x); } else if (Array.isArray(x)) x.forEach(y => w(y)); else if (x && typeof x === 'object') for (const kk in x) if (kk !== 'e' && kk !== 'v') w(x[kk], kk); }; w(o); return out.join(' '); };
function index(kind, ref, doc, page, body) { q('DELETE FROM fts WHERE kind=? AND ref=?').run(kind, ref); if (body && body.trim()) q('INSERT INTO fts(body,doc,kind,ref,page) VALUES(?,?,?,?,?)').run(fold(body.normalize('NFC')), doc || '', kind, ref, page || 0); }

const api = {
  put(t, r) { tbl(t); const e = enc(t, r); q(`INSERT OR REPLACE INTO ${t}(${e.map(x => x[0])}) VALUES(${e.map(() => '?')})`).run(...e.map(x => x[1])); if (t === 'notes') index('note', r.id, r.doc, 0, r.title + '\n' + strip(r.html)); if (t === 'results') { if (r.cur && !r.trashed) index('result', r.id, r.doc, 0, r.title + '\n' + allText(r.data)); else q("DELETE FROM fts WHERE kind='result' AND ref=?").run(r.id); } return r.id; },
  putMany(t, rows) { return tx(() => { for (const r of rows) api.put(t, r); return rows.length; }); },
  patch(t, w, p) { tbl(t); const e = enc(t, p), [s, v] = where(t, typeof w === 'object' ? w : { [t === 'settings' || t === 'steps' ? 'k' : 'id']: w }); const n = q(`UPDATE ${t} SET ${e.map(x => x[0] + '=?')}${s}`).run(...e.map(x => x[1]), ...v).changes; if ((t === 'notes' || t === 'results') && typeof w !== 'object') { const r = api.get(t, w); if (r) api.put(t, r); } return Number(n); },
  get(t, w) { tbl(t); const [s, v] = where(t, typeof w === 'object' ? w : { [t === 'settings' || t === 'steps' ? 'k' : 'id']: w }); return dec(t, q(`SELECT * FROM ${t}${s} LIMIT 1`).get(...v)); },
  list(t, o = {}) { tbl(t); const [s, v] = where(t, o.where); const ord = (o.order || '').split(',').filter(Boolean).map(x => { const d = x[0] === '-'; return col(t, x.replace('-', '')) + (d ? ' DESC' : ''); }).join(); const cs = o.cols ? o.cols.map(c => col(t, c)).join() : '*'; return q(`SELECT ${cs} FROM ${t}${s}${ord ? ' ORDER BY ' + ord : ''}${o.limit ? ' LIMIT ' + (+o.limit) + ' OFFSET ' + (+o.offset || 0) : ''}`).all(...v).map(r => dec(t, r)); },
  count(t, w, by) { tbl(t); const [s, v] = where(t, w); if (by) return q(`SELECT ${col(t, by)} AS k, COUNT(*) AS n FROM ${t}${s} GROUP BY ${by}`).all(...v); return q(`SELECT COUNT(*) AS n FROM ${t}${s}`).get(...v).n; },
  del(t, w) { tbl(t); if (!w || (typeof w === 'object' && !Object.keys(w).length)) throw new Error('refusing to clear a table'); const W = typeof w === 'object' ? w : { [t === 'settings' || t === 'steps' ? 'k' : 'id']: w }; if (t === 'notes' || t === 'results') for (const r of api.list(t, { where: W, cols: ['id'] })) q('DELETE FROM fts WHERE kind=? AND ref=?').run(t === 'notes' ? 'note' : 'result', r.id); const [s, v] = where(t, W); return Number(q(`DELETE FROM ${t}${s}`).run(...v).changes); },
  sum(t, c, w) { tbl(t); const [s, v] = where(t, w); return q(`SELECT COALESCE(SUM(${col(t, c)}),0) AS n FROM ${t}${s}`).get(...v).n; },
  settings() { const o = {}; for (const r of q('SELECT * FROM settings').all()) o[r.k] = JSON.parse(r.v); return o; },
  /** Store the engine output of one document in a single transaction. Notes, marks and results are untouched. */
  saveEngine(doc, r, pageMeta) {
    return tx(() => {
      for (const t of ['pages', 'atoms', 'secs', 'tabs', 'figs', 'nums', 'checks', 'links']) q(`DELETE FROM ${t} WHERE doc=?`).run(doc); q("DELETE FROM fts WHERE doc=? AND kind='page'").run(doc);
      const ins = (t, cols) => { const s = q(`INSERT INTO ${t}(doc,${cols}) VALUES(?${',?'.repeat(cols.split(',').length)})`); return (...v) => s.run(doc, ...v.map(x => x === undefined ? null : typeof x === 'object' && x !== null ? JSON.stringify(x) : x)); };
      let f = ins('pages', 'n,label,kind,w,h,conf,text,meta'); const fi = q("INSERT INTO fts(body,doc,kind,ref,page) VALUES(?,?,'page',?,?)");
      pageMeta.forEach((p, i) => { f(i + 1, r.labels[i] || '', p.kind, p.w, p.h, p.conf, r.ptext[i], p.meta || null); if (r.ptext[i]) fi.run(fold(r.ptext[i].normalize('NFC')), doc, doc + ':' + (i + 1), i + 1); });
      f = ins('atoms', 'n,page,type,imp,sec,text,box'); for (const a of r.atoms) f(a.n, a.page, a.type, a.imp, a.sec, a.text, a.box);
      f = ins('secs', 'n,title,level,p1,p2,a1,a2,y'); for (const s of r.secs) f(s.n, s.title, s.level, s.p1, s.p2, s.a1, s.a2, s.y);
      f = ins('tabs', 'n,page,page2,title,atom,rows,cols,conf,meta'); for (const t of r.tabs) f(t.n, t.page, t.page2, t.title, t.atom, t.rows, t.cols, t.conf, { cells: t.cells, head: t.head, how: t.how, parts: t.parts, sec: t.sec, style: t.style, fixes: t.fixes || {} });
      f = ins('figs', 'n,page,box,cap,atom,meta'); for (const g of r.figs) f(g.n, g.page, g.box, g.cap, g.atom, { src: g.src, sec: g.sec });
      f = ins('nums', 'n,atom,page,raw,value,unit,cur,kind,hidden,label,tab,r,c,sec'); for (const x of r.nums) f(x.n, x.atom, x.page, x.raw, x.value, x.unit, x.cur, x.kind, x.hidden, x.label, x.tab ?? null, x.r ?? null, x.c ?? null, x.sec);
      f = ins('checks', 'n,kind,page,ok,num,tab,meta'); for (const c of r.checks) f(c.n, c.kind, c.page, c.ok, c.num, c.tab ?? null, { stated: c.stated, found: c.found, label: c.label, parts: c.parts, atom: c.atom, soft: c.soft });
      f = ins('links', 'n,kind,dst,src,ok'); r.links.forEach((l, i) => f(i + 1, l.kind, l.to, l.from, l.ok));
      return { atoms: r.atoms.length };
    });
  },
  saveNumbers(doc, nums, checks, links) { return tx(() => { for (const t of ['nums', 'checks', 'links']) q(`DELETE FROM ${t} WHERE doc=?`).run(doc); for (const x of nums) api.put('nums', { ...x, doc }); for (const c of checks) api.put('checks', { doc, n: c.n, kind: c.kind, page: c.page, ok: c.ok, num: c.num, tab: c.tab ?? null, meta: { stated: c.stated, found: c.found, label: c.label, parts: c.parts, atom: c.atom, soft: c.soft } }); links.forEach((l, i) => api.put('links', { doc, n: i + 1, kind: l.kind, dst: l.to, src: l.from, ok: l.ok })); return 1; }); },
  search(text, o = {}) {
    const T = x => fold(x.normalize('NFC')).match(/[\p{L}\p{N}]+/gu) || []; const toks = T(String(text)); if (!toks.length) return [];
    const phrase = /^\s*".+"\s*$/.test(text) || o.phrase; const ws = String(text).split(/\s+/).map(T).filter(x => x.length);
    const m = phrase ? `"${toks.join(' ')}"` : ws.map(w => `"${w.join(' ')}"${w[w.length - 1].length > 2 ? '*' : ''}`).join(' ');
    let s = 'SELECT doc,kind,ref,page,snippet(fts,0,char(1),char(2),char(8230),14) AS snip FROM fts WHERE fts MATCH ?'; const v = [m]; if (o.doc) { s += ' AND doc=?'; v.push(o.doc); } if (o.kind) { s += ' AND kind=?'; v.push(o.kind); } s += o.doc && o.kind === 'page' ? ' ORDER BY page' : ' ORDER BY rank'; s += ` LIMIT ${+o.limit || 200}`;
    const rows = q(s).all(...v); const src = r => r.kind === 'page' ? q('SELECT text AS t FROM pages WHERE doc=? AND n=?').get(r.doc, r.page)?.t : r.kind === 'note' ? (x => x && x.title + '\n' + strip(x.html))(q('SELECT title,html FROM notes WHERE id=?').get(r.ref)) : null;
    const hidden = new Set(q('SELECT id FROM docs WHERE trashed>0').all().map(x => x.id)); const out = [];
    for (const r of rows) { if (hidden.has(r.doc)) continue; const plain = r.snip.replace(/[\u0001\u0002]/g, ''); const core = plain.replace(/^…|…$/g, ''); const t = src(r); let sn = r.snip; if (t) { const n = t.normalize('NFC'), at = fold(n).indexOf(core); if (at >= 0) { let i = at, o2 = ''; for (const ch of r.snip.replace(/^…|…$/g, '')) { if (ch === '\u0001' || ch === '\u0002') o2 += ch; else o2 += n[i++]; } sn = '…' + o2 + '…'; } } out.push({ doc: r.doc, kind: r.kind, ref: r.ref, page: r.page, snip: sn }); }
    return out;
  },
  purgeDoc(id) { return tx(() => { for (const t of Object.keys(TABLES)) if (COLS[t].includes('doc')) { if (t === 'requests') continue; if (t === 'chats') for (const c of q('SELECT id FROM chats WHERE doc=?').all(id)) q('DELETE FROM msgs WHERE chat=?').run(c.id); q(`DELETE FROM ${t} WHERE doc=?`).run(id); } q('DELETE FROM docs WHERE id=?').run(id); q('DELETE FROM fts WHERE doc=?').run(id); return 1; }); },
  stats() { const o = {}; for (const t of ['docs', 'results', 'notes', 'marks', 'questions', 'answers', 'cards', 'chats', 'topics', 'tells']) o[t] = api.count(t); o.pages = db.prepare('SELECT COALESCE(SUM(pages),0) n FROM docs').get().n; o.bytes = fs.statSync(file).size; return o; },
  backup(out, filesDir, meta) {
    const { Zip, ZipPassThrough, ZipDeflate, strToU8 } = require('fflate'); const tmp = path.join(dir, 'snap.tmp'); fs.rmSync(tmp, { force: true }); db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    const part = out + '.part', fd = fs.openSync(part, 'w'); const z = new Zip((e, d) => { if (e) throw e; fs.writeSync(fd, d); });
    const addBuf = (n, b) => { const f = new ZipDeflate(n, { level: 6 }); z.add(f); f.push(b, true); };
    const addFile = (n, p, C) => { const f = new C(n, { level: 3 }); z.add(f); const h = fs.openSync(p, 'r'), size = fs.statSync(p).size; let at = 0; if (!size) f.push(new Uint8Array(0), true); while (at < size) { const b = new Uint8Array(Math.min(1 << 20, size - at)); const n2 = fs.readSync(h, b, 0, b.length, at); at += n2; f.push(b.subarray(0, n2), at >= size); } fs.closeSync(h); };
    const files = fs.existsSync(filesDir) ? fs.readdirSync(filesDir).filter(f => /\.pdf$/.test(f)) : []; addBuf('manifest.json', strToU8(JSON.stringify({ app: 'Shredder', ...meta, at: Date.now(), stats: api.stats(), files: files.length, db: VERSION })));
    addFile('shredder.db', tmp, ZipDeflate); for (const f of files) addFile('files/' + f, path.join(filesDir, f), ZipPassThrough); z.end(); fs.closeSync(fd); fs.rmSync(tmp, { force: true }); fs.rmSync(out, { force: true }); fs.renameSync(part, out); return { size: fs.statSync(out).size, files: files.length };
  },
  readBackup(p) { let man = null; unzip(p, n => n === 'manifest.json', (n, b) => { man = JSON.parse(Buffer.from(b).toString()); }, () => !!man); if (!man || man.app !== 'Shredder') throw new Error('NOT_BACKUP'); if (man.db > VERSION) throw new Error('NEWER_DB'); return man; },
  restore(p, filesDir) {
    api.readBackup(p); const nd = dir + '.new'; fs.rmSync(nd, { recursive: true, force: true }); fs.mkdirSync(path.join(nd, 'files'), { recursive: true });
    const open_ = {}; unzip(p, n => n === 'shredder.db' || /^files\/[\w-]+\.pdf$/.test(n), null, null, (n, chunk, fin) => { if (open_[n] === undefined) open_[n] = fs.openSync(path.join(nd, n), 'w'); if (chunk.length) fs.writeSync(open_[n], chunk); if (fin) { fs.closeSync(open_[n]); delete open_[n]; } });
    const t = new DatabaseSync(path.join(nd, 'shredder.db')); const ok = t.prepare('PRAGMA integrity_check').get().integrity_check; t.close(); if (ok !== 'ok') throw new Error('BAD_BACKUP');
    db.close(); const keep = path.join(path.dirname(dir), 'before-restore-' + Date.now()); fs.renameSync(dir, keep); fs.renameSync(nd, dir); open(); return { keep };
  },
  apkg(out, name, cards) { return require('./apkg.js').write(DatabaseSync, out, name, cards, dir); },
  close() { db.exec('PRAGMA wal_checkpoint(TRUNCATE)'); db.close(); return 1; },
};
function unzip(p, want, onFile, stop, onChunk) { const { Unzip, UnzipInflate, UnzipPassThrough } = require('fflate'); const u = new Unzip(); u.register(UnzipInflate); u.register(UnzipPassThrough); u.onfile = f => { if (!want(f.name)) return; const parts = []; f.ondata = (e, d, fin) => { if (e) throw e; if (onChunk) onChunk(f.name, d, fin); else { parts.push(Buffer.from(d)); if (fin) onFile(f.name, Buffer.concat(parts)); } }; f.start(); }; const fd = fs.openSync(p, 'r'), size = fs.statSync(p).size; let at = 0; const head = Buffer.alloc(4); fs.readSync(fd, head, 0, 4, 0); if (head.toString('latin1', 0, 2) !== 'PK') { fs.closeSync(fd); throw new Error('NOT_BACKUP'); } while (at < size && !(stop && stop())) { const b = new Uint8Array(Math.min(1 << 20, size - at)); fs.readSync(fd, b, 0, b.length, at); at += b.length; u.push(b, at >= size); } fs.closeSync(fd); }

try { open(); parentPort.postMessage({ ready: true }); } catch (e) { parentPort.postMessage({ ready: false, error: e.message }); }
parentPort.on('message', ({ id, m, a }) => { try { if (!Object.hasOwn(api, m)) throw new Error('unknown method'); parentPort.postMessage({ id, r: api[m](...a) }); } catch (e) { parentPort.postMessage({ id, e: e.message }); } });
