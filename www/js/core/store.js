/* ===== Local persistence: IndexedDB (sessions, answers, srs, mistakes) + localStorage (prefs)
   - versioned schema migrations
   - legacy v1 stats (oa.stats.*) are imported once and NEVER deleted
   - backup export / validated transactional import
   - active-session recovery                                                                  */
(function (G) {
  'use strict';
  const S = {}; G.STORE = S;
  const DBN = 'oa-lab', DBV = 2;
  let db = null; const mem = { sessions: new Map(), srs: new Map(), notes: new Map() }; // fallback when IDB is unavailable
  S.ready = false; S.mode = 'pending';
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
  S.LS = LS;

  const open = () => new Promise(res => {
    let req; try { req = indexedDB.open(DBN, DBV); } catch (e) { return res(null); }
    req.onupgradeneeded = e => { const d = req.result; const old = e.oldVersion;
      if (old < 1) { const s = d.createObjectStore('sessions', { keyPath: 'id' }); s.createIndex('aid', 'aid'); s.createIndex('at', 'at'); }
      if (old < 2) { d.createObjectStore('srs', { keyPath: 'id' }); d.createObjectStore('notes', { keyPath: 'id' }); }
    };
    req.onsuccess = () => res(req.result); req.onerror = () => res(null); req.onblocked = () => res(null);
  });
  const tx = (store, mode, fn) => new Promise((res, rej) => { if (!db) { try { res(fn(null)); } catch (e) { rej(e); } return; } const t = db.transaction(store, mode); const st = t.objectStore(store); let out; try { out = fn(st); } catch (e) { rej(e); return; } t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  const all = store => new Promise(res => { if (!db) return res([...mem[store].values()]); const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => res([]); });

  S.init = async () => {
    db = await open(); S.mode = db ? 'indexeddb' : 'memory'; S.ready = true;
    await S.migrateLegacy();
    S._cache = null; return S.mode;
  };
  // ---------- sessions ----------
  S.putSession = async s => { s.v = 2; S._cache = null; if (!db) { mem.sessions.set(s.id, s); return s; } await tx('sessions', 'readwrite', st => st.put(s)); S._cache = null; return s; };
  S.sessions = async () => { if (S._cache) return S._cache; const a = await all('sessions'); a.sort((x, y) => x.at - y.at); S._cache = a; return a; };
  S.session = async id => (await S.sessions()).find(s => s.id === id);
  S.deleteSession = async id => { S._cache = null; if (!db) { mem.sessions.delete(id); return; } await tx('sessions', 'readwrite', st => st.delete(id)); S._cache = null; };
  // ---------- spaced repetition cards / notes ----------
  S.putSrs = async c => { if (!db) { mem.srs.set(c.id, c); return; } await tx('srs', 'readwrite', st => st.put(c)); };
  S.srs = () => all('srs');
  S.delSrs = async id => { if (!db) { mem.srs.delete(id); return; } await tx('srs', 'readwrite', st => st.delete(id)); };
  S.putNote = async n => { if (!db) { mem.notes.set(n.id, n); return; } await tx('notes', 'readwrite', st => st.put(n)); };
  S.notes = () => all('notes');

  // ---------- legacy v1 import (oa.stats.<aid>.<mid> = [{at,score,acc,avg}]) ----------
  S.migrateLegacy = async () => {
    if (LS.get('oa2.migrated.v1', false)) return 0;
    let n = 0; const batch = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const m = k && k.match(/^oa\.stats\.([^.]+)\.(.+)$/); if (!m) continue; const arr = LS.get(k, []); arr.forEach((r, j) => batch.push({ id: 'legacy-' + m[1] + '-' + m[2] + '-' + (r.at || j), legacy: true, aid: m[1], mid: m[2], tmode: 'reference', at: r.at || 0, score: r.score, acc: r.acc, avg: r.avg, items: [] })); } } catch (e) { }
    for (const s of batch) { await S.putSession(s); n++; }
    LS.set('oa2.migrated.v1', true); LS.set('oa2.migrationLog', { at: Date.now(), imported: n, note: 'v1 oa.stats.* keys kept untouched' });
    return n;
  };

  // ---------- active session recovery ----------
  S.saveActive = st => LS.set('oa2.active', st);
  S.active = () => LS.get('oa2.active', null);
  S.clearActive = () => LS.del('oa2.active');

  // ---------- backup ----------
  const SECRET = /(api|key|token|secret)/i;
  S.exportAll = async () => {
    const prefs = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!/^oa/.test(k) || SECRET.test(k) || /^oa2\.hist\./.test(k)) continue; prefs[k] = localStorage.getItem(k); } } catch (e) { }
    return { app: 'Trader Math Assessments', format: 'oa-backup', version: 2, exportedAt: new Date().toISOString(), prefs, sessions: await S.sessions(), srs: await S.srs(), notes: await S.notes() };
  };
  S.validateBackup = b => { const e = []; if (!b || b.format !== 'oa-backup') e.push('not a Trader Math Assessments backup'); if (!Array.isArray(b && b.sessions)) e.push('sessions missing'); else b.sessions.forEach((s, i) => { if (!s.id || !s.aid || typeof s.at !== 'number') e.push('session ' + i + ' invalid'); }); return e.slice(0, 5); };
  // transactional: all sessions are written in ONE IndexedDB transaction; existing ids are skipped (duplicate prevention)
  S.importAll = async b => {
    const errs = S.validateBackup(b); if (errs.length) throw new Error(errs.join('; '));
    const have = new Set((await S.sessions()).map(s => s.id)); const add = b.sessions.filter(s => !have.has(s.id));
    if (db) await new Promise((res, rej) => { const t = db.transaction(['sessions', 'srs', 'notes'], 'readwrite'); add.forEach(s => t.objectStore('sessions').put(s)); (b.srs || []).forEach(c => t.objectStore('srs').put(c)); (b.notes || []).forEach(c => t.objectStore('notes').put(c)); t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
    else add.forEach(s => mem.sessions.set(s.id, s));
    Object.entries(b.prefs || {}).forEach(([k, v]) => { if (!SECRET.test(k) && !/^oa\.stats\./.test(k)) try { localStorage.setItem(k, v); } catch (e) { } });
    S._cache = null; return { added: add.length, skipped: b.sessions.length - add.length };
  };
  S.usage = async () => { try { const e = await navigator.storage.estimate(); return e; } catch (e) { return null; } };
})(window);
