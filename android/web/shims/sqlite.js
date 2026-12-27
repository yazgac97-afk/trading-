// node:sqlite interface on top of SQLite compiled to WebAssembly, stored in the app's private storage.
const S = globalThis.__sqlite, P = globalThis.__pool, mem = globalThis.__mem;
const val = v => v === undefined ? null : typeof v === 'bigint' ? Number(v) : v;
class Stmt {
  constructor(db, sql) { this.s = db.prepare(sql); }
  bind(v) { this.s.reset(); this.s.clearBindings(); if (v.length) this.s.bind(v.map(val)); }
  get(...v) { this.bind(v); try { return this.s.step() ? this.s.get({}) : undefined; } finally { this.s.reset(); } }
  all(...v) { this.bind(v); const o = []; try { while (this.s.step()) o.push(this.s.get({})); } finally { this.s.reset(); } return o; }
  run(...v) { this.bind(v); try { while (this.s.step()); } finally { this.s.reset(); } return { changes: S.capi.sqlite3_changes(this.db_) }; }
}
class DatabaseSync {
  constructor(file) { this.file = file; this.tmp = /\.tmp$/.test(file); this.db = this.tmp ? new S.oo1.DB(':memory:', 'c') : new P.OpfsSAHPoolDb(file); this.st = []; if (!this.tmp) globalThis.__main = this.db; }
  exec(sql) { this.db.exec(sql); }
  prepare(sql) { const s = new Stmt(this.db, sql); s.db_ = this.db.pointer; this.st.push(s); return s; }
  close() { if (this.tmp) mem.set(this.file, S.capi.sqlite3_js_db_export(this.db.pointer)); for (const s of this.st) try { s.s.finalize(); } catch { /* already gone */ } this.st = []; this.db.close(); }
}
module.exports = { DatabaseSync };
