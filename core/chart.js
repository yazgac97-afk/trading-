// “Grafiklendir”: the model says which figures belong together and where each one comes from; the app checks every figure and draws. No drawing code from the model is ever run.
import { valuesOf } from './verify.js'; import { parseExpr } from './expr.js';
const str = d => ({ type: 'string', ...(d ? { description: d } : {}) }), obj = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), arr = (items, d) => ({ type: 'array', items, ...(d ? { description: d } : {}) });
export const CKIND = ['hbar', 'bar', 'line', 'stack', 'waterfall'];
export const CHARTS = obj({
  charts: arr(obj({ title: str('what the chart shows, at most 70 characters, no conclusion that the figures do not carry'), kind: { type: 'string', enum: CKIND }, unit: str('unit of all values, e.g. milyar TL, %, or empty'), x: arr(str(), 'the categories or points in time, in the order they are drawn, at most 24'),
    series: arr(obj({ name: str('what the values are; short'), v: arr(obj({ x: { type: 'integer', description: 'index in x, from 0' }, n: { type: 'number', description: 'the value with its sign, in the unit above' }, from: { type: 'string', enum: ['doc', 'web', 'calc'] }, ref: str('doc: the passage id, e.g. a12. web: the link. calc: the calculation with the plain numbers, e.g. -12.7 - 70.4 + 121.6'), total: { type: 'boolean', description: 'waterfall only: this bar is a level from zero (start, subtotal or end), not a step' } })) }), 'at most 5'), say: str('one sentence: what one sees in it') }), '1 to 5 charts'),
  text: str('2 to 5 sentences for the reader, in the marked style of your answers: what the charts show together and what is missing'), next: arr(str(), 'exactly three short questions the reader could ask next') });
export const chartTask = (quote, web, lang, ask) => `TASK: Turn the part below into charts. Go back to the sources${web ? ' (the material and the web findings)' : ''} and collect the exact figures: from the passage itself, from the tables and passages it rests on, and from the rest of the material when it completes the picture (earlier values, other items of the same table).
Draw as many charts as the content needs, 1 to 5; every chart answers a question of its own, and no two show the same figures.
- hbar: compare the size of named things (sorted by size unless they have a natural order)
- bar: a few categories or periods side by side, also changes above and below zero
- line: development over at least four points in time
- stack: parts that add up to a whole, over categories or time
- waterfall: how steps lead from one level to another, or how parts add up to a total; mark levels with total = true
Values of different size or unit go into different charts, never into one. A chart needs at least two values.
Every value carries its source. Copy values exactly as the source has them; convert only the unit, and only if the whole chart needs it, as "calc" with the calculation. Never estimate, interpolate or fill gaps; leave a missing value out. If the part has no figures that can be compared, return no charts and say so in "text".
${lang === 'tr' ? 'Write everything in Turkish.' : 'Write in the language of the part.'}${ask ? `\nThe reader’s wish: ${ask}` : ''}

<part>
${quote.slice(0, 6000)}
</part>`;
const decs = v => (String(v).split('.')[1] || '').length;
const has = (set, v) => { const a = Math.abs(v), t = 0.5001 * 10 ** -decs(a); for (const x of set) if (Math.abs(x - a) <= Math.max(a * 1e-6, x === Math.round(x) && a < 10 && decs(a) === 0 ? 0 : t * 0.999 * (decs(a) || a >= 100 ? 1 : 0))) return true; return false; };
/** Checks every value against its source. ok: found; calc: recomputed from figures that are in the sources; bad: not found, drawn hatched and named under the chart. */
export function checkCharts(j, atoms, findings, pics = 0) {
  const A = new Map(atoms.map(a => ['a' + a.n, a])), V = new Map(), vals = (k, t) => V.get(k) || V.set(k, valuesOf(t)).get(k); let every = null; const all = () => every ??= [valuesOf(atoms.map(a => a.text).join('\n')), ...findings.map(f => valuesOf(f.text))]; const out = [];
  for (const c of (j.charts || []).slice(0, 5)) {
    const x = (c.x || []).slice(0, 24).map(s => String(s).slice(0, 60)); const S = []; for (const s of (c.series || []).slice(0, 5)) {
      const P = []; const seen = new Set(); for (const p of s.v || []) { if (!Number.isFinite(p.n) || !(p.x >= 0 && p.x < x.length) || seen.has(p.x)) continue; seen.add(p.x); const o = { x: p.x, n: p.n, from: p.from, total: !!p.total, st: 'bad' }; const ref = String(p.ref || '').trim(), id = ref.match(/a\d+/)?.[0];
        if (pics && /^G\d+/.test(ref) && +ref.slice(1).match(/\d+/)[0] <= pics) { o.st = 'pic'; o.g = +ref.slice(1).match(/\d+/)[0]; }
        else if (p.from === 'web') { const f = findings.find(q => q.url === ref) || findings.find(q => ref && q.url.startsWith(ref)); if (f && has(vals(f.url, f.text), p.n)) { o.st = 'ok'; o.u = f.url; } else { const g = findings.find(q => has(vals(q.url, q.text), p.n)); if (g) { o.st = 'ok'; o.u = g.url; } } }
        else if (p.from === 'calc') { try { const e = ref.replace(/[−–]/g, '-').replace(/×/g, '*').replace(/(\d),(\d)/g, '$1.$2').split('=')[0]; const r = parseExpr(e, [])({}); const nums = e.match(/\d+(?:\.\d+)?/g) || []; if (Math.abs(r - p.n) <= Math.max(0.6 * 10 ** -decs(p.n), Math.abs(r) * 0.005) && nums.every(q => [1, 10, 100, 1000, 1e6, 1e9].includes(+q) || all().some(k => has(k, +q)))) { o.st = 'calc'; o.how = ref.slice(0, 120); } } catch { /* not a calculation */ } }
        else { const a = A.get(id); if (a && has(vals(id, a.text), p.n)) { o.st = 'ok'; o.e = id; } }
        if (o.st === 'bad') { const a = atoms.find(q => /\d/.test(q.text) && has(vals('a' + q.n, q.text), p.n) && (decs(p.n) || Math.abs(p.n) >= 100)); if (a) { o.st = 'ok'; o.e = 'a' + a.n; o.from = 'doc'; } } P.push(o); }
      if (P.length) S.push({ name: String(s.name || '').slice(0, 50), v: P.sort((a, b) => a.x - b.x) }); }
    if (S.reduce((k, s) => k + s.v.length, 0) < 2) continue; let kind = CKIND.includes(c.kind) ? c.kind : 'bar'; if (kind === 'waterfall' && S.length > 1) kind = 'bar'; if (kind === 'stack' && (S.length < 2 || S.some(s => s.v.some(p => p.n < 0)))) kind = 'bar'; if (kind === 'line' && x.length < 3) kind = 'bar'; if (kind === 'bar' && S.length === 1 && (x.length > 9 || x.some(t => t.length > 16))) kind = 'hbar'; if (kind === 'hbar' && S.length > 1) kind = 'bar';
    const used = new Set(S.flatMap(s => s.v.map(p => p.x))), map = new Map([...used].sort((a, b) => a - b).map((k, i) => [k, i])); S.forEach(s => s.v.forEach(p => { p.x = map.get(p.x); })); out.push({ title: String(c.title || '').slice(0, 110), kind, unit: String(c.unit || '').slice(0, 24), x: [...map.keys()].map(k => x[k]), series: S, say: String(c.say || '').slice(0, 300) });
  } return out;
}
/** Round axis steps that contain zero for bars. */
export function ticks(lo, hi, n = 5) { if (lo === hi) { hi = lo + (Math.abs(lo) || 1); } const raw = (hi - lo) / n, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(k => k * m).find(k => k >= raw * 0.999); const a = Math.floor(lo / st + 1e-9) * st, o = []; for (let v = a; v <= hi + st * 0.999; v += st) o.push(+v.toPrecision(12)); return o; }
