// Chat answers: marked-up prose -> verified statements; context building with a size limit.
import { chatSystem, material, findingsText } from './prompts.js'; import { Verifier } from './verify.js';
const MK = /\s*\[(D|I|W|S)\s*:\s*([^\]]*)\]/g;
export function parseAnswer(text) {
  const out = []; let table = null; for (let line of String(text || '').replace(/\r/g, '').split('\n')) {
    const tr = line.match(/^\s*\|(.+)\|\s*$/); if (tr) { if (/^[\s|:\-]+$/.test(tr[1])) continue; if (!table) out.push((table = { k: 'table', rows: [] })); table.rows.push(tr[1].split('|').map(c => seg(c.trim()))); continue; } table = null; if (!line.trim()) { out.push({ k: 'gap' }); continue; }
    const h = line.match(/^#{1,4}\s+(.*)/), li = line.match(/^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/); out.push(h ? { k: 'h', s: seg(h[1]) } : li ? { k: li[1] ? 'ol' : 'li', s: seg(li[2]) } : { k: 'p', s: seg(line) });
  } return out.filter((x, i) => x.k !== 'gap' || (i && out[i - 1].k !== 'gap'));
}
function seg(line) { const o = []; let i = 0; for (const m of line.matchAll(MK)) { const t = line.slice(i, m.index).trim(); i = m.index + m[0].length; const a = m[2].trim(); const s = { t, l: m[1], e: [] }; if (m[1] === 'D' || m[1] === 'I') s.e = (a.match(/(?:[A-J]-)?a\d+/g) || []); else if (m[1] === 'W') s.u = a; else s.c = /low|medium|high/.exec(a)?.[0] || 'low'; if (!t && o.length) { const p = o[o.length - 1]; if (p.l === s.l) p.e.push(...s.e); else if ('DI'.includes(p.l)) p.e.push(...s.e); if (s.u && !p.u) p.u = s.u; continue; } if (t) o.push(s); } const r = line.slice(i).replace(/\s*\[(?:D|I|W|S)?(?::[^\]]*)?$/, '').trim(); if (r && !/^[.,;:!?]$/.test(r)) o.push({ t: r, l: '', e: [] }); else if (r && o.length) o[o.length - 1].t += r; return o; }
/** Check marked sentences; unmarked ones stay plain. */
export function verifyAnswer(text, sources, findings) { const v = new Verifier(sources.length ? sources : [{ letter: '', doc: '', atoms: [] }], findings || []); const F = s => s.map(x => x.l ? v.st(x) || x : x); const P = parseAnswer(text).map(b => b.k === 'table' ? { ...b, rows: b.rows.map(r => r.map(F)) } : b.s ? { ...b, s: F(b.s) } : b); return { blocks: P, ev: v.ev, stats: v.stats }; }
export const FULL = 400000; const size = a => a.reduce((s, x) => s + x.text.length + 14, 0);
/** ctx: {doc, all, secs, chips:{page,sec,doc,sel}, search(q)} -> {sys, list, partial} */
export async function buildContext({ title, all, secs, chips, q, search }) {
  const pick = new Map(); const add = a => a && pick.set(a.n, a); let docBlock = '', partial = false; if (chips.sel?.atoms) for (const n of chips.sel.atoms) add(all[n - 1]); if (chips.page) for (const a of all) if (a.page === chips.page || (a.box || []).some(b => b[0] === chips.page)) add(a); if (chips.sec != null) { const s = secs[chips.sec]; if (s) { let e = chips.sec + 1; while (e < secs.length && secs[e].level > s.level) e++; for (const a of all) if (a.sec >= chips.sec && a.sec < e) add(a); } }
  if (chips.doc) { if (size(all) <= FULL) docBlock = material(all.filter(a => a.type !== 'reference'), '', title); else { partial = true; docBlock = `<outline title="${title.replace(/"/g, "'")}">\n${secs.slice(0, 400).map(s => '  '.repeat(s.level - 1) + s.title + ' p.' + s.p1).join('\n')}\n</outline>`; const pages = await search(q); let room = 160000; for (const p of pages) { const l = all.filter(a => a.page === p); room -= size(l); if (room < 0) break; l.forEach(add); } } }
  let list = [...pick.values()].sort((a, b) => a.n - b.n); if (size(list) > FULL) { let r = FULL; list = list.filter(a => (r -= a.text.length + 14) > 0); partial = true; } if (docBlock && !partial) list = chips.sel?.atoms ? list : []; return { docBlock, list, partial };
}
export { chatSystem, material, findingsText };
