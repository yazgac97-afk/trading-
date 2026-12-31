// Queue for the extraction worker: one document at a time, pause, resume, cancel, passwords in memory only.
import { L, B, db, toast, prompt_, emit, on } from './lib.js'; import { docs, patchDoc, get, forget } from './store.js';
export const pw = new Map(), jobs = new Map(); const queue = []; let cur = null;
export const jobOf = id => jobs.get(id);
export function analyse(id, o = {}) { if (jobs.has(id)) return; jobs.set(id, { id, st: 'wait', n: 0, of: 0, ...o }); queue.push(id); emit('job', id); next(); }
export function pauseJob(id) { const j = jobs.get(id); if (!j) return; if (j.st === 'wait') { j.hold = true; j.st = 'paused'; queue.splice(queue.indexOf(id), 1); emit('job', id); } else cur?.w.postMessage({ type: 'pause' }); }
export function resumeJob(id) { const j = jobs.get(id); if (!j) return; if (j.hold) { j.hold = false; j.st = 'wait'; queue.push(id); emit('job', id); next(); } else cur?.w.postMessage({ type: 'resume' }); }
export function cancelJob(id) { const j = jobs.get(id); if (!j) return; const i = queue.indexOf(id); if (i >= 0) queue.splice(i, 1); if (cur?.id === id) cur.w.postMessage({ type: 'cancel' }); else end(id, 'new'); }
async function end(id, status) { jobs.delete(id); if (cur?.id === id) { cur.w.terminate(); cur = null; } if (docs.get(id)) await patchDoc(id, { status }); emit('job', id); next(); }
async function next() {
  if (cur || !queue.length) return; const id = queue.shift(), d = docs.get(id), j = jobs.get(id); if (!d) { jobs.delete(id); return next(); } const w = new Worker('/engine.js', { type: 'module' }); cur = { id, w }; j.st = 'run'; emit('job', id);
  w.onerror = e => { e.preventDefault?.(); fail(id, { name: 'Worker', message: e.message }); };
  w.onmessage = async e => {
    const m = e.data; if (m.type === 'read') { readHere(w, m); return; } if (m.type === 'readend') { stopRead(); return; } if (m.type === 'open') { j.of = m.pages; if (d.pages !== m.pages) await patchDoc(id, { pages: m.pages }); } else if (m.type === 'page') { j.n = m.n; j.of = m.of; j.ocr = m.ocr; } else if (m.type === 'paused') j.st = 'paused'; else if (m.type === 'resumed') j.st = 'run'; else if (m.type === 'build') j.st = 'build';
    else if (m.type === 'cancelled') return end(id, 'new'); else if (m.type === 'error') return fail(id, m);
    else if (m.type === 'done') { try { await db('saveEngine', id, m.r, m.meta); forget(id); const t = (m.title || '').trim(); const useT = t.length > 3 && t.length < 160 && !/^(untitled|microsoft word|\(anonymous\))/i.test(t) && !/\.(docx?|indd|pdf|tex)$/i.test(t) && !d.meta?.renamed; const kinds = {}; for (const p of m.meta) kinds[p.kind] = (kinds[p.kind] || 0) + 1; const weak = m.meta.map((p, i) => [p, i + 1]).filter(([p]) => p.kind === 'unreadable' || p.kind === 'scan' || (p.conf != null && p.conf < 60)).map(x => x[1]); await patchDoc(id, { status: 'ready', lang: m.r.lang, ...(useT ? { title: t } : {}), meta: { ...d.meta, words: m.r.words, chars: m.r.chars, atoms: m.r.atoms.length, tabs: m.r.tabs.length, figs: m.r.figs.length, nums: m.r.nums.filter(n => !n.hidden).length, bad: m.r.checks.filter(c => !c.ok).length, struct: m.r.structSrc, kinds, weak, ms: m.ms, style: m.r.style } }); jobs.delete(id); w.terminate(); cur = null; emit('job', id); emit('analysed', id); next(); } catch (x) { fail(id, x); } return; }
    emit('job', id);
  };
  w.postMessage({ type: 'start', url: location.origin + '/doc/' + id, password: pw.get(id), ocr: get('ocr'), overrides: d.meta?.vision });
}
/* reading a scanned page from here, for devices where the worker cannot start the reading engine itself */
let rw = null; const stopRead = async () => { const q = rw; rw = null; try { await (await q)?.terminate(); } catch { /* gone */ } };
async function readHere(w, m) { try { rw ??= (async () => { const T = (await import('tesseract.js')).default, base = new URL('/ocr/', location.href).href; return T.createWorker(['tur', 'eng'], 1, { workerPath: base + 'worker.min.js', corePath: base + 'core/tesseract-core-simd-lstm.wasm.js', langPath: base + 'lang', workerBlobURL: false, cacheMethod: 'none', gzip: true, errorHandler: () => {} }); })(); const r = await (await rw).recognize(m.blob, { rotateAuto: true }, { blocks: true, text: false }); w.postMessage({ type: 'readout', id: m.id, data: { blocks: r.data.blocks } }); } catch (e) { rw = null; w.postMessage({ type: 'readout', id: m.id, e: String(e?.message || e?.type || e) }); } }
async function fail(id, m) {
  const d = docs.get(id); if (m.name === 'PasswordException') { jobs.delete(id); cur?.w.terminate(); cur = null; await patchDoc(id, { status: 'locked' }); emit('job', id); next(); emit('need-password', id); return; }
  console.warn('analysis stopped: ' + m.name + ' ' + m.message); const t = m.name === 'InvalidPDFException' ? L('Bu dosya bozuk, PDF olarak açılamıyor.', 'This file is damaged and cannot be opened as a PDF.') : m.name === 'MissingFile' ? L('PDF dosyası bulunamadı.', 'The PDF file was not found.') : L('İnceleme durdu: ', 'Analysis stopped: ') + m.message; toast((d ? d.title + ': ' : '') + t, 'err'); await end(id, 'error');
}
export async function askPassword(id) { const d = docs.get(id); const p = await prompt_(L('Parola gerekli', 'Password needed'), '', { type: 'password', text: L(`“${d.title}” parola ile korunuyor. Parola kaydedilmez, yalnızca uygulama açıkken bellekte kalır.`, `“${d.title}” is protected. The password is not saved; it stays in memory while the app is open.`), yes: L('Aç', 'Open') }); if (!p) return false; pw.set(id, p); return true; }
export async function importPaths(paths) {
  let n = 0, last = null; for (const p of paths) { try { const r = await B('importFile', p, get('importLink')); if (r.dup) { const live = docs.get(r.dup.id); if (live?.trashed) { await patchDoc(live.id, { trashed: 0 }); toast(L('Belge çöpten geri alındı: ', 'Restored from the trash: ') + live.title, 'ok'); } else toast(L('Bu PDF zaten kütüphanede: ', 'This PDF is already in the library: ') + r.dup.title); last = r.dup.id; continue; } docs.set(r.doc.id, r.doc); n++; last = r.doc.id; emit('doc', { id: r.doc.id }); if (get('autoEngine')) analyse(r.doc.id); } catch (e) { toast(p.split(/[\\/]/).pop() + ': ' + (/NOT_PDF/.test(e.message) ? L('PDF değil.', 'not a PDF.') : e.message), 'err'); } } if (n > 1) toast(L(`${n} belge eklendi.`, `${n} documents added.`), 'ok'); return { n, last };
}
void on;
