// Local checks on everything the model returns: ids, quotations, numbers, links. Nothing unverified keeps the label "Document".
import { norm, fold, parseNum, findNumbers } from './text.js';
const strip = t => String(t || '').replace(/\$\$[\s\S]+?\$\$|(?<![\\\d$])\$(?![\s'’.,;:)\/$])(?:\\\$|[^$\n])+?(?<!\\)\$(?!\d)/g, ' ');
/** Every value a text could mean, whichever number style it uses. */
export function valuesOf(text) { const o = new Set(); const add = v => { if (v != null && isFinite(v)) o.add(+Math.abs(v).toPrecision(9)); }; for (const st of ['tr', 'en']) for (const x of findNumbers(text, st)) { if (x.kind === 'date') { for (const d of x.raw.match(/\d+/g) || []) add(+d); continue; } add(x.value); for (const d of x.raw.match(/\d[\d.,]*\d|\d/g) || []) add(parseNum(d, st)); } for (const m of String(text).matchAll(/\d[\d.,]*\d|\d/g)) { add(parseNum(m[0], 'tr')); add(parseNum(m[0], 'en')); } return o; }
const near = (v, set) => { if (set.has(v)) return true; for (const x of set) if (Math.abs(x - v) <= Math.abs(v) * 1e-6) return true; return false; };
export function numbersMissing(text, have) { const out = []; const T = strip(text); for (const x of findNumbers(T, '')) { if (x.hidden) continue; const c = [...valuesOf(x.raw)]; if (!c.length) continue; if (!c.some(v => near(v, have))) out.push(x.raw); } return out; }
/** A figure written shorter than in the source still counts: 594,6 for 594.567, or 594,6 billion for 594,567 million. Needs three digits, so that small numbers are never excused. */
function rounded(raw, have) { for (const st of ['tr', 'en']) { const v = parseNum(raw, st); if (v == null) continue; const a = Math.abs(v), d = (String(a).split('.')[1] || '').length; if (String(a).replace(/\D/g, '').replace(/^0+/, '').length < 3) continue; const h = 0.5000001 * 10 ** -d; for (const x of have) for (const k of [1, 1e3, 1e6]) if (Math.abs(x / k - a) <= h) return true; } return false; }
export const quotesOf = t => [...String(t || '').matchAll(/["“«„]([^"“”«»„]{12,}?)["”»“]/g)].map(m => m[1]).filter(q => q.split(/\s+/).length >= 3);

const NC = new WeakMap(), nrm = a => { let n = NC.get(a); if (n === undefined) { n = norm(a.text); NC.set(a, n); } return n; };
export class Verifier {
  /** sources: [{letter, doc, atoms}] ; findings: [{url,title}] */
  constructor(sources, findings = [], extra = {}) { this.src = sources; this.urls = new Map(findings.map(f => [f.url.replace(/[/#?]+$/, ''), f])); this.maps = new Map(); for (const s of sources) this.maps.set(s.letter || '', { doc: s.doc, m: new Map(s.atoms.map(a => [a.n, a])) }); this.stats = { total: 0, relabelled: 0, badIds: 0, badQuotes: 0, badNums: 0, badLinks: 0 }; this.ev = {}; this.extra = extra; }
  atom(id) { const m = String(id).trim().replace(/^\[|\]$/g, '').match(/^(?:([A-J])-)?a(\d+)/i); if (!m) return null; const g = this.maps.get((m[1] || '').toUpperCase()) || (m[1] ? null : this.maps.size === 1 ? [...this.maps.values()][0] : null); const a = g && g.m.get(+m[2]); return a ? { key: (m[1] ? m[1].toUpperCase() + '-' : this.src[0].letter && this.maps.size === 1 ? this.src[0].letter + '-' : '') + 'a' + a.n, a, doc: g.doc } : null; }
  cite(ids) { const out = []; for (const id of ids || []) { const f = this.atom(id); if (!f) { this.stats.badIds++; continue; } if (!out.includes(f.key)) out.push(f.key); if (!this.ev[f.key]) this.ev[f.key] = { d: f.doc, n: f.a.n, p: f.a.page, b: f.a.box, t: f.a.text.length > 700 ? f.a.text.slice(0, 700) + '…' : f.a.text }; } return out; }
  text(keys) { return keys.map(k => this.atom(k)?.a.text || '').join('\n'); }
  /** Returns a clean statement. Labels are lowered, never raised. */
  st(s) {
    if (!s || !String(s.t || '').trim()) return null; this.stats.total++; const o = { t: String(s.t).trim(), l: 'DIWS'.includes(s.l) ? s.l : 'S', e: this.cite(s.e) }; if (s.r) o.r = String(s.r); if (s.c) o.c = s.c; const warn = []; let low = false;
    if (o.l === 'W') { const f = this.urls.get(String(s.u || '').trim().replace(/[/#?]+$/, '')); if (f) { o.u = f.url; o.ut = f.title; o.ud = f.at; } else { this.stats.badLinks++; o.l = 'S'; o.c = 'low'; o.r = o.r || ''; warn.push('link'); low = true; } }
    if (o.l === 'W') { const f = this.urls.get(o.u.replace(/[/#?]+$/, '')); if (f?.data) { const have = valuesOf(f.text), miss = numbersMissing(o.t, have).filter(x => !rounded(x, have)); if (miss.length && !/[%‰]|yüzde|percent|kat\b|times|fark|difference|artı|azal|increase|decrease|ortalama|average/i.test(o.t)) { this.stats.badNums++; warn.push('number:' + miss.slice(0, 3).join(' · ')); } } }
    if (o.l === 'D' || o.l === 'I') { if (!o.e.length) { o.l = 'S'; o.c = o.c || 'low'; warn.push('evidence'); low = true; } }
    if (o.e.length) {
      const src = this.text(o.e), N = norm(src);
      for (const q of quotesOf(o.t)) if (!N.includes(norm(q))) { const nq = norm(q); let hit = null; for (const g of this.maps.values()) { for (const a of g.m.values()) if (nrm(a).includes(nq)) { hit = a; break; } if (hit) break; } if (hit) { const k = this.cite([(this.maps.size > 1 ? [...this.maps].find(([, g]) => g.m.get(hit.n) === hit)[0] + '-' : '') + 'a' + hit.n]); o.e = [...new Set([...o.e, ...k])]; } else { this.stats.badQuotes++; o.t = o.t.replace(new RegExp('["“«„]' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["”»“]'), q); warn.push('quote'); if (o.l === 'D') { o.l = 'I'; low = true; } } }
      if (o.l === 'D') { const have = valuesOf(this.text(o.e)); const kn = this.extra.known; /* worked out by the calculator, or given in the question */ let miss = numbersMissing(o.t, have).filter(x => !rounded(x, have) && !(kn?.size && !numbersMissing(x, kn).length)); if (miss.length) miss = this.nearby(o, miss); if (miss.length) { this.stats.badNums++; o.l = 'I'; warn.push('number:' + miss.slice(0, 3).join(' · ')); low = true; } }
    } else if (quotesOf(o.t).length && o.l !== 'W') { this.stats.badQuotes++; warn.push('quote'); }
    if (warn.length) o.w = warn; if (low) this.stats.relabelled++; return o;
  }
  /** The figure may stand in the row or heading next to the cited passage: then that passage is cited as well. */
  nearby(o, miss) { return miss.filter(x => { for (const key of o.e.slice()) { const c = this.atom(key); if (!c) continue; const L = [...(this.maps.get(key.match(/^([A-J])-/)?.[1] || '') || [...this.maps.values()][0]).m.values()].filter(a => a.page === c.a.page && a.n !== c.a.n && /\d/.test(a.text)).sort((p, q) => Math.abs(p.n - c.a.n) - Math.abs(q.n - c.a.n)); const hit = L.find(a => { const V = valuesOf(a.text); return !numbersMissing(x, V).length || rounded(x, V); }); if (hit) { o.e = [...new Set([...o.e, ...this.cite([(key.match(/^[A-J]-/)?.[0] || '') + 'a' + hit.n])])]; return false; } } return true; }); }
  sts(a) { return (a || []).map(s => this.st(s)).filter(Boolean); }
  blocks(b) { return (b || []).map(x => ({ k: ['h', 'p', 'li'].includes(x.k) ? x.k : 'p', s: this.sts(x.s) })).filter(x => x.s.length); }
  cards(tool, items) { const F = (fs, it) => { const o = {}; for (const f of fs) { const v = it[f.k]; if (v == null) continue; if (f.ty === 's') { const s = this.st(v); if (s) o[f.k] = s; } else if (f.ty === 'S') o[f.k] = this.sts(v); else if (f.ty === 'O') o[f.k] = (Array.isArray(v) ? v : []).map(y => F(f.sub, y)); else o[f.k] = v; } return o; }; return (items || []).map(i => F(tool.fields, i)); }
  graph(g) { const ids = new Set(), nodes = []; for (const n of g.nodes || []) { if (ids.has(n.id)) continue; const s = this.st(n.s); ids.add(n.id); nodes.push({ id: n.id, t: String(n.t || '').slice(0, 80), s, w: n.w || 1 }); } return { nodes, edges: (g.edges || []).filter(e => ids.has(e.a) && ids.has(e.b) && e.a !== e.b).map(e => ({ a: e.a, b: e.b, t: String(e.t || '').slice(0, 60), sign: e.sign || '', e: this.cite(e.e) })) }; }
}
export function eachSt(data, f) { const w = x => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(w); return; } if (typeof x.t === 'string' && typeof x.l === 'string' && Array.isArray(x.e)) { f(x); return; } for (const k in x) if (k !== 'ev') w(x[k]); }; w(data); }

/** Minimal JSON-schema check for the subset the app uses. Returns an error text or ''. */
export function validate(v, sc, defs = sc.$defs || {}, path = '') {
  if (sc.$ref) return validate(v, defs[sc.$ref.split('/').pop()], defs, path); const ty = Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v; const want = sc.type; if (want && !(want === ty || (want === 'number' && ty === 'integer'))) return `${path || 'root'}: ${want} expected, got ${ty}`; if (sc.enum && !sc.enum.includes(v)) return `${path}: value not allowed`;
  if (want === 'array') for (let i = 0; i < v.length; i++) { const e = validate(v[i], sc.items, defs, path + '[' + i + ']'); if (e) return e; }
  if (want === 'object') { for (const k of sc.required || []) if (!(k in v)) return `${path}.${k} missing`; for (const k in v) { if (!sc.properties[k]) return `${path}.${k} unexpected`; const e = validate(v[k], sc.properties[k], defs, path + '.' + k); if (e) return e; } } return '';
}
/** Coverage of one atom by the statements that cite it. */
export function coverage(atoms, statements, letter = '') {
  const by = new Map(); eachSt(statements, s => { for (const e of s.e) (by.get(e) || by.set(e, []).get(e)).push(s.t); }); const state = new Map();
  for (const a of atoms) { const t = by.get((letter ? letter + '-' : '') + 'a' + a.n); if (!t) { state.set(a.n, { s: a.imp ? 'missing' : 'low' }); continue; } if (a.type === 'table' || a.type === 'figure' || a.type === 'formula') { state.set(a.n, { s: 'cited' }); continue; } const miss = numbersMissing(a.text, valuesOf(t.map(strip2).join(' \n '))); state.set(a.n, miss.length ? { s: 'partial', miss } : { s: 'cited' }); } return state;
}
const strip2 = t => String(t).replace(/\$/g, ' ').replace(/\\[a-z]+/gi, ' ').replace(/[{}]/g, ' ');
export { fold };
