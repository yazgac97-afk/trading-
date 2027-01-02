// The notebook of a document: sections as in OneNote, pages inside them. The sections are kept with the document, a page carries the id of its section.
import { L, S, db, uid, emit } from './lib.js'; import { docs, patchDoc, data, get, put } from './store.js'; import { clean } from './rte.js';
export const COLS = ['#5aa5ff', '#4fc98a', '#f2c230', '#ff7fa8', '#b79aff', '#ff9f5a', '#2fd0c0', '#9aa6b5'];
export const sections = doc => (doc ? docs.get(doc)?.meta?.nb : get('nb0')) || [];
async function keep(doc, l) { if (doc) await patchDoc(doc, { meta: { ...docs.get(doc).meta, nb: l } }); else { S.set.nb0 = l; await put('nb0', l); } emit('nb', doc || ''); return l; }
const free = l => COLS.find(c => !l.some(s => s.c === c)) || COLS[l.length % COLS.length];
export async function addSection(doc, t, x = {}) { const l = sections(doc).slice(), s = { id: 's' + uid(), t: t.trim().slice(0, 120), c: free(l), ...x }; l.push(s); await keep(doc, l); return s; }
export const editSection = (doc, id, x) => keep(doc, sections(doc).map(s => (s.id === id ? { ...s, ...x } : s)));
export const moveSection = (doc, id, d) => { const l = sections(doc).slice(), i = l.findIndex(s => s.id === id), j = i + d; if (i < 0 || j < 0 || j >= l.length) return l; [l[i], l[j]] = [l[j], l[i]]; return keep(doc, l); };
/** Only the section goes; its pages stand under “General” afterwards. Returns what brings it back. */
export async function dropSection(doc, id) { const was = sections(doc), P = (await pagesOf(doc)).filter(n => n.meta?.sec === id); await keep(doc, was.filter(s => s.id !== id)); return () => keep(doc, was).then(() => P.length); }
/** The parts of the document that become sections: its chapters, or the next level when there is only one. */
export async function partsOf(doc) { const Se = (await data(doc, 'secs')).filter(s => s.title); if (!Se.length) return []; const lv = [...new Set(Se.map(s => s.level))].sort((a, b) => a - b); let l = Se.filter(s => s.level === lv[0]); if (l.length < 2 && lv[1]) l = Se.filter(s => s.level <= lv[1]); return l.slice(0, 80); }
/** One section for every chapter of the document; what is already there stays as it is. */
export async function fromDoc(doc) { const P = await partsOf(doc), l = sections(doc).slice(), have = new Set(l.filter(s => s.n != null).map(s => s.n)); let k = 0; for (const p of P) { if (have.has(p.n)) continue; const s = { id: 's' + uid() + k, t: p.title, n: p.n, c: COLS[(l.length) % COLS.length] }; const at = l.findIndex(x => x.n != null && x.n > p.n); at < 0 ? l.push(s) : l.splice(at, 0, s); k++; } if (k) await keep(doc, l); return k; }
/** The section that belongs to a page of the document. */
export async function sectionAt(doc, page, atoms) { const l = sections(doc).filter(s => s.n != null); if (!doc || !page || !l.length) return ''; const Se = await data(doc, 'secs'); let n = -1; if (atoms?.length) { const a = (await data(doc, 'atoms'))[atoms[0] - 1]; if (a) n = a.sec; } if (n < 0) n = Se.findLastIndex(s => s.p1 <= page); return l.filter(s => s.n <= n).sort((a, b) => b.n - a.n)[0]?.id || ''; }
export const pagesOf = async doc => (await db('list', 'notes', { where: { doc: doc || null } })).sort((a, b) => (a.meta?.ord ?? a.created) - (b.meta?.ord ?? b.created));
export const secOf = (doc, n) => sections(doc).find(s => s.id === n.meta?.sec) || null;
export const secName = (doc, id) => sections(doc).find(s => s.id === id)?.t || L('Genel', 'General');
export async function newPage(doc, sec, title, html = '', meta = {}) { const n = { id: 'n' + uid(), doc: doc || null, title: title || L('Yeni sayfa', 'New page'), html: clean(html), created: Date.now(), updated: Date.now(), meta: { ...(sec ? { sec } : {}), ...meta } }; await db('put', 'notes', n); last.set(doc || '', sec || ''); emit('notes', n.id); return n; }
export async function movePage(id, sec) { const n = await db('get', 'notes', id); if (!n) return; n.meta = { ...n.meta }; if (sec) n.meta.sec = sec; else delete n.meta.sec; await db('put', 'notes', n); emit('notes', id); }
const last = new Map(); export const lastSec = (doc, v) => (v === undefined ? last.get(doc || '') || '' : last.set(doc || '', v));
/** Writes at the end of the right page: the one with the same key, otherwise the newest page of the section that belongs to the place in the document. */
export async function addTo(doc, html, o = {}) {
  const P = await pagesOf(doc); let n = o.key && P.find(x => x.meta?.key === o.key), made = false; if (!n) { let sec = await sectionAt(doc, o.page, o.atoms); if (!sec && sections(doc).some(s => s.id === last.get(doc || ''))) sec = last.get(doc || ''); const l = P.filter(x => (secOf(doc, x)?.id || '') === sec && !x.meta?.key && !x.meta?.from); n = !o.key && l.sort((a, b) => b.updated - a.updated)[0]; if (!n) { n = await newPage(doc, sec, o.title || docs.get(doc)?.title, o.top || '', o.key ? { key: o.key } : {}); made = true; } }
  n.html = clean(n.html.replace(/(?:<p>(?:<br>|&nbsp;)?<\/p>)+$/, '') + html + '<p><br></p>'); n.updated = Date.now(); await db('put', 'notes', n); last.set(doc || '', n.meta?.sec || ''); emit('notes', n.id); return { n, sec: secName(doc, n.meta?.sec), made };
}
