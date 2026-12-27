// The few file calls db.js makes. ".db" files live in the SQLite pool, everything else in memory.
const P = globalThis.__pool, mem = globalThis.__mem; const has = f => mem.has(f) || P.getFileNames().includes(f);
module.exports = {
  mkdirSync() {}, existsSync: has, rmSync(f) { mem.delete(f); if (P.getFileNames().includes(f)) P.unlink(f); },
  copyFileSync(a, b) { const d = P.exportFile(a); if (P.getFileCount() + 3 > P.getCapacity()) throw new Error('pool full'); P.importDb(b, d); },
  statSync: f => ({ size: mem.has(f) ? mem.get(f).length : globalThis.__main.selectValue('PRAGMA page_count') * globalThis.__main.selectValue('PRAGMA page_size') }), readFileSync(f) { if (!mem.has(f)) throw new Error('missing ' + f); return mem.get(f); }, writeFileSync(f, d) { mem.set(f, d); },
};
