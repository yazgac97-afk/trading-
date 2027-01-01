// Where every single letter of a page stands. Letters are placed exactly as the page itself draws them, so a selection or a highlight starts and ends at the letter. Pure functions.
import { segments, readingOrder } from './layout.js'; import { sentences } from './text.js';
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)); const SKIP = /[\s\p{Cf}\u0000]/u;

/** All letters in the order the page draws them: [char, x0, y0, x1, y1] with both points on the baseline, in page units. */
export function drawn(ops, OPS, fontOf, V) {
  const out = [], st = []; let c = { m: V.slice(), fs: 0, dir: 1, f: null, cs: 0, ws: 0, hs: 1, rise: 0, ld: 0, tm: null, x: 0, y: 0, lx: 0, ly: 0 }; const mv = (x, y) => { c.x = c.lx += x; c.y = c.ly += y; };
  const show = gl => {
    const f = c.f, fm = f?.fontMatrix || [0.001, 0, 0, 0.001, 0, 0]; if (!c.fs || !Array.isArray(gl) || f?.vertical) return; const M = c.tm ? mul(c.m, c.tm) : c.m, hs = c.hs * c.dir, k = c.fs * fm[0], Y = c.y + c.rise; const P = x => { const X = c.x + x * hs; return [M[0] * X + M[2] * Y + M[4], M[1] * X + M[3] * Y + M[5]]; }; let x = 0;
    for (const g of gl) { if (typeof g === 'number') { x -= g * c.fs / 1000; continue; } if (!g) continue; const w = g.width * k, u = g.unicode || ''; if (u && !SKIP.test(u[0])) { const a = P(x), b = P(x + w), ch = [...u].filter(q => !SKIP.test(q)), n = ch.length; for (let i = 0; i < n; i++) out.push([ch[i], a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n]); } x += w + ((g.isSpace ? c.ws : 0) + c.cs) * c.dir; }
    c.x += x * hs;
  };
  const F = ops.fnArray, G = ops.argsArray; for (let i = 0; i < F.length; i++) { const a = G[i]; switch (F[i]) {
    case OPS.save: st.push({ ...c }); break; case OPS.restore: if (st.length) c = st.pop(); break; case OPS.transform: c.m = mul(c.m, a); break;
    case OPS.paintFormXObjectBegin: st.push({ ...c }); if (a?.[0]) c.m = mul(c.m, a[0]); break; case OPS.paintFormXObjectEnd: if (st.length) c = st.pop(); break;
    case OPS.beginText: c.tm = null; c.x = c.y = c.lx = c.ly = 0; break; case OPS.setCharSpacing: c.cs = a[0]; break; case OPS.setWordSpacing: c.ws = a[0]; break; case OPS.setHScale: c.hs = a[0] / 100; break; case OPS.setLeading: c.ld = -a[0]; break; case OPS.setTextRise: c.rise = a[0]; break;
    case OPS.setFont: c.f = fontOf(a[0]); c.dir = a[1] < 0 ? -1 : 1; c.fs = Math.abs(a[1]); break;
    case OPS.moveText: mv(a[0], a[1]); break; case OPS.setLeadingMoveText: c.ld = a[1]; mv(a[0], a[1]); break; case OPS.setTextMatrix: c.tm = a[0]?.length ? a[0] : a; c.x = c.y = c.lx = c.ly = 0; break; case OPS.nextLine: mv(0, c.ld); break;
    case OPS.showText: case OPS.showSpacedText: show(a[0]); break; case OPS.nextLineShowText: mv(0, c.ld); show(a[0]); break; default:
  } } return out;
}

const LIG = /[\uFB00-\uFB06]/;
/** Text items of the page with the place of every letter: {s, x, y, w, h, z, rot, c0, c1}; c0 and c1 are the left and right edge of each letter. */
export function place(tc, G, V, measure) {
  const items = []; let p = 0, hit = 0, all = 0;
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) continue; const m = mul(V, it.transform), z = Math.hypot(m[2], m[3]) || Math.hypot(m[0], m[1]) || 1, ang = Math.atan2(m[1], m[0]); const v = Math.abs(ang) < 0.1 ? 0 : Math.abs(ang - Math.PI / 2) < 0.1 ? 1 : Math.abs(ang + Math.PI / 2) < 0.1 ? -1 : 2;
    const raw = [...it.str].filter(q => !/[\p{Cf}\u0000]/u.test(q)), key = raw.filter(q => !SKIP.test(q)); const n = key.length; if (!n) continue; const rtl = it.dir === 'rtl', K = rtl ? [...key].reverse() : key; all += n;
    const at = o => { for (let i = 0; i < n; i++) if (G[o + i]?.[0] !== K[i]) return false; return true; }; let o = -1; for (let q = p; q < Math.min(G.length, p + 900); q++) if (G[q][0] === K[0] && at(q)) { o = q; break; }
    const X = [], Y = []; const pos = g => (v === 1 ? [g[2], g[4]] : v === -1 ? [-g[2], -g[4]] : [g[1], g[3]]);
    if (o >= 0) { hit += n; p = o + n; let g = G.slice(o, o + n); if (rtl) g = g.reverse(); let j = 0; for (const q of raw) { if (SKIP.test(q)) { X.push(null); Y.push(null); } else { const [a, b] = pos(g[j++]); X.push(Math.min(a, b)); Y.push(Math.max(a, b)); } } for (let i = 0; i < raw.length; i++) if (X[i] === null) { X[i] = i ? Y[i - 1] : Math.min(...X.filter(q => q !== null)); let e = i; while (e < raw.length && X[e] === null || e === i) e++; Y[i] = e < raw.length ? X[e] : X[i]; } }
    else { const W = it.width, s0 = v === 1 ? m[5] : v === -1 ? -m[5] : m[4]; let s = 0; const ws = raw.map(q => measure ? measure(q) : 1), T = ws.reduce((a, b) => a + b, 0) || 1; for (const w of ws) { X.push(s0 + W * s / T); s += w; Y.push(s0 + W * s / T); } }
    // one letter per place: accents joined, ligatures opened
    let s = '', c0 = [], c1 = []; for (let i = 0; i < raw.length; i++) { let q = raw[i], a = X[i], b = Y[i]; while (i + 1 < raw.length && /\p{M}/u.test(raw[i + 1])) { i++; q += raw[i]; a = Math.min(a, X[i]); b = Math.max(b, Y[i]); } q = q.normalize('NFC'); if (LIG.test(q)) q = q.normalize('NFKC'); for (let j = 0; j < q.length; j++) { c0.push(a + (b - a) * j / q.length); c1.push(a + (b - a) * (j + 1) / q.length); } s += q; }
    const S = tc.styles?.[it.fontName] || {}, up = clamp(S.ascent > 0 ? S.ascent : 0.9, 0.82, 0.96) * z, dn = clamp(S.descent < 0 ? -S.descent : 0.22, 0.2, 0.27) * z; const e0 = Math.min(...c0), e1 = Math.max(...c1);
    if (v === 0 || v === 2) items.push({ q: items.length, s, x: e0, y: m[5] - z * 0.8, w: e1 - e0, h: z, z, up, dn, base: m[5], v: 0, c0, c1, b: 0, i: 0, m: 0 }); else items.push({ s, x: m[4] - (v === 1 ? dn : up), y: v === 1 ? e0 : -e1, w: up + dn, h: e1 - e0, z, up, dn, base: m[4], v, c0, c1, rot: 1 });
  }
  return { items, exact: all ? hit / all : 1 };
}

/** One line (or the part of a line in one column) with its letters. */
function line(items, t, at) {
  const n = t.length, x0 = new Array(n).fill(null), x1 = new Array(n).fill(null); let big = items[0]; for (const i of items) if (i.s.trim().length * i.z > big.s.trim().length * big.z) big = i;
  items.forEach((it, k) => { let o = at[k], a = 0; if (t.substr(o, 3) !== it.s.substr(0, 3)) a = it.s.length - it.s.trimStart().length; for (let j = a; j < it.s.length && o < n; j++, o++) { x0[o] = it.c0[j]; x1[o] = it.c1[j]; } });
  for (let i = 0; i < n; i++) if (x0[i] === null) { x0[i] = i ? x1[i - 1] : 0; let e = i + 1; while (e < n && x0[e] === null) e++; x1[i] = e < n ? Math.max(x0[i], x0[e]) : x0[i]; }
  const main = items.filter(i => i.z > big.z * 0.9), bs = main.map(i => i.base).sort((a, b) => a - b), base = bs[bs.length >> 1] ?? big.base, up = Math.max(...main.map(i => i.up)), dn = Math.max(...main.map(i => i.dn));
  const v = big.v || 0, a = Math.min(...x0), b = Math.max(...x1); return v ? { t, x0, x1, v, z: big.z, base, x: big.x, y: v === 1 ? a : -b, w: big.w, h: b - a } : { t, x0, x1, v: 0, z: big.z, base, x: a, y: base - up, w: b - a, h: up + dn };
}
/** Lines of a page in reading order, grouped into columns (c). */
export function lines(items, W) {
  const S = segments(items).filter(s => s.t).map(s => ({ ...line(s.items, s.t, s.at), r: s })); const turned = items.filter(i => i.rot).map(i => line([i], i.s.replace(/\s+$/, ''), [0])).filter(l => l.t); return group(S, W).concat(turned.map(l => ({ ...l, own: 1 }))).map((l, i, a) => { if (l.own) l.c = 1e5 + i; l.i = i; void a; delete l.r; return l; });
}
function group(S, W) {
  const o = readingOrder(S.map(s => ({ x: s.x, y: s.y, w: s.w, h: s.h, z: s.z, base: s.base, t: s.t, s })), W).map(q => q.s); const by = [...o].sort((a, b) => a.base - b.base), n = by.length, dn = by.map(() => []), up = by.map(() => []); const ix = new Map(by.map((s, i) => [s, i]));
  for (let i = 0; i < n; i++) { let lim = Infinity; for (let j = i + 1; j < n; j++) { const a = by[i], b = by[j]; if (b.base - b.z * 0.5 > lim) break; if (b.base - a.base < 0.5 * Math.max(a.z, b.z)) continue; const gap = b.y - (a.y + a.h); if (gap > 1.1 * Math.max(a.z, b.z)) break; if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) < 1) continue; if (Math.max(a.z, b.z) > 1.35 * Math.min(a.z, b.z)) { lim = Math.min(lim, b.base); continue; } dn[i].push(j); up[j].push(i); lim = Math.min(lim, b.base); } }
  const par = by.map((_, i) => i), cnt = by.map(() => 1), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, join = (i, j) => { i = f(i); j = f(j); if (i !== j) { par[j] = i; cnt[i] += cnt[j]; } }; for (let i = 0; i < n; i++) if (dn[i].length === 1 && up[dn[i][0]].length === 1) join(i, dn[i][0]);
  for (let i = 0; i < n; i++) for (const L of [dn[i], up[i]]) if (L.length > 1 && L.every(j => cnt[f(j)] === 1)) for (const j of L) join(i, j); // a line with one wide gap inside a paragraph
  for (const s of o) s.c = f(ix.get(s)); return o;
}
/** Lines read by OCR: words are set to the ink of the page where that is clear. ink(x,y,w,h) gives the empty strips between words as [[x0,x1],…] in page units, or null. */
export function ocrLines(L, W, measure, ink) {
  const out = []; for (const [t0, x, y, w, h] of L) { const t = t0.normalize('NFC').trim(); if (!t) continue; const ws = t.split(/\s+/), T = ws.join(' '); let box = null; const g = ink?.(x, y, w, h); if (g && g.gaps.length >= ws.length - 1) { const k = [...g.gaps].sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, ws.length - 1).sort((a, b) => a[0] - b[0]); box = ws.map((_, i) => [i ? k[i - 1][1] : g.x0, i < k.length ? k[i][0] : g.x1]); const m = ws.map(q => measure(q) || 1), r = box.map((b, i) => (b[1] - b[0]) / m[i]), md = [...r].sort((a, b) => a - b)[r.length >> 1]; if (r.some(q => q > md * 2.2 || q < md * 0.45)) box = null; } if (!box) { const m = measure(T) || 1; let o = ''; box = ws.map(q => { const a = measure(o); o += q; const b = measure(o); o += ' '; return [x + w * a / m, x + w * b / m]; }); }
    const x0 = [], x1 = []; ws.forEach((q, i) => { const [a, b] = box[i], m = measure(q) || 1; if (i) { x0.push(box[i - 1][1]); x1.push(a); } for (let j = 0; j < q.length; j++) { x0.push(a + (b - a) * measure(q.slice(0, j)) / m); x1.push(a + (b - a) * measure(q.slice(0, j + 1)) / m); } }); out.push({ t: T, x0, x1, v: 0, z: h * 0.82, base: y + h * 0.8, x: x0[0], y, w: x1[x1.length - 1] - x0[0], h }); }
  return group(out, W).map((l, i) => { l.i = i; return l; });
}

/* ---- choosing ---- */
const WD = /[\p{L}\p{N}_]/u, IN = /[.,'’:/\-–&]/;
/** The nearest place between two letters: {i: line, o: letter}. */
export function caret(L, x, y) {
  let best = null, bd = Infinity; const C = new Map(); for (const l of L) { const c = C.get(l.c); if (c) { c[0] = Math.min(c[0], l.x); c[1] = Math.max(c[1], l.x + l.w); } else C.set(l.c, [l.x, l.x + l.w]); }
  for (const l of L) { const [a, b] = C.get(l.c), dy = Math.max(l.y - y, 0, y - l.y - l.h), dc = Math.max(a - x, 0, x - b), dx = Math.max(l.x - x, 0, x - l.x - l.w), cy = Math.abs(y - l.y - l.h / 2); const d = dy * dy * 1.6 + dc * dc + dx * dx * 1e-3 + cy * 1e-4; if (d < bd) { bd = d; best = l; } }
  if (!best) return null; const s = best.v === 1 ? y : best.v === -1 ? -y : x; let o = 0; while (o < best.t.length && s > (best.x0[o] + best.x1[o]) / 2) o++; return { i: best.i, o, d: Math.sqrt(bd) };
}
export const before = (a, b) => a.i < b.i || (a.i === b.i && a.o <= b.o);
/** The word around a place; numbers keep their sign, separators and percent sign. */
export function wordAt(L, c) { const l = L[c.i]; if (!l) return null; const t = l.t; let a = Math.min(c.o, t.length - 1); if (!WD.test(t[a] || '') && WD.test(t[a - 1] || '')) a--; if (!WD.test(t[a] || '')) return [{ i: c.i, o: a }, { i: c.i, o: a + 1 }]; let b = a + 1; for (;;) { if (a > 0 && WD.test(t[a - 1])) a--; else if (a > 1 && IN.test(t[a - 1]) && WD.test(t[a - 2])) a -= 2; else break; } for (;;) { if (b < t.length && WD.test(t[b])) b++; else if (b + 1 < t.length && IN.test(t[b]) && WD.test(t[b + 1])) b += 2; else break; } if (/\p{N}/u.test(t.slice(a, b))) { while (a > 0 && /[−\-+%$€₺£]/.test(t[a - 1]) && (a < 2 || !WD.test(t[a - 2]))) a--; if (t[b] === '%') b++; } return [{ i: c.i, o: a }, { i: c.i, o: b }]; }
/** The sentence around a place, over the lines of its column. */
export function sentenceAt(L, c) { const P = L.filter(l => l.c === L[c.i].c), at = []; let s = ''; for (const l of P) { at.push(s.length); s += l.t + ' '; } const k = P.findIndex(l => l.i === c.i), pos = Math.min(at[k] + c.o, at[k] + L[c.i].t.length - 1); const q = sentences(s).find(z => pos >= z.a && pos < z.b) || { a: at[k], b: at[k] + P[k].t.length }; const back = p => { let j = at.length - 1; while (j > 0 && at[j] > p) j--; return { i: P[j].i, o: Math.min(p - at[j], P[j].t.length) }; }; const e = back(q.b - 1); return [back(q.a), { i: e.i, o: e.o + 1 }]; }
/** Lines between two places as [line, from, to]: inside one column only that column, otherwise in reading order. */
export function between(L, a, b) { if (!before(a, b)) [a, b] = [b, a]; const one = L[a.i]?.c === L[b.i]?.c, o = []; for (let i = a.i; i <= b.i; i++) { const l = L[i]; if (one && l.c !== L[a.i].c) continue; let p = i === a.i ? a.o : 0, q = i === b.i ? b.o : l.t.length; while (p < q && /\s/.test(l.t[p])) p++; while (q > p && /\s/.test(l.t[q - 1])) q--; if (q > p) o.push([l, p, q]); } return o; }
/** A selection of several words that misses only the first or the last letter takes it in. */
export function tidy(L, a, b) { const sw = !before(a, b); if (sw) [a, b] = [b, a]; const A = L[a.i], B = L[b.i]; const many = a.i !== b.i || /\S\s+\S/.test(A.t.slice(a.o, b.o)); if (many) { if (a.o > 0 && WD.test(A.t[a.o] || '') && WD.test(A.t[a.o - 1]) && !WD.test(A.t[a.o - 2] || '')) a = { i: a.i, o: a.o - 1 }; if (b.o > 0 && WD.test(B.t[b.o - 1]) && WD.test(B.t[b.o] || '') && !WD.test(B.t[b.o + 1] || '')) b = { i: b.i, o: b.o + 1 }; } return sw ? [b, a] : [a, b]; }
/** One clean bar per line; bars of neighbouring lines meet but never overlap. */
export function bars(R) {
  const o = []; for (const [l, p, q] of R) { const a = Math.min(l.x0[p], l.x1[p]), b = Math.max(l.x1[q - 1], l.x0[q - 1]); if (l.v) { o.push({ x: l.x, y: l.v === 1 ? a : -b, w: l.w, h: b - a, c: -1 - l.i, base: 0 }); continue; } const k = o.find(r => r.c === l.c && Math.abs(r.base - l.base) < 0.35 * l.z); if (k) { const e = Math.max(k.x + k.w, b), t = Math.min(k.y, l.y), u = Math.max(k.y + k.h, l.y + l.h); k.x = Math.min(k.x, a); k.w = e - k.x; k.y = t; k.h = u - t; } else o.push({ x: a, y: l.y, w: b - a, h: l.h, c: l.c, base: l.base }); }
  const s = o.filter(r => r.base).sort((a, b) => a.y - b.y); for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) { const a = s[i], b = s[j], ov = a.y + a.h - b.y; if (ov <= 0) break; if (Math.abs(a.base - b.base) < 2 || Math.min(a.x + a.w, b.x + b.w) <= Math.max(a.x, b.x) || ov > 0.6 * Math.min(a.h, b.h)) continue; a.h -= ov / 2; b.y += ov / 2; b.h -= ov / 2; }
  return o.map(r => [r.x, r.y, r.w, r.h].map(v => Math.round(v * 100) / 100));
}
/** Text of a selection; tabs between cells of a row, line breaks kept. */
export function textOf(R) { let s = ''; R.forEach(([l, p, q], i) => { const k = R[i - 1]?.[0]; if (k) s += Math.abs(k.base - l.base) < 0.35 * l.z && !l.v ? (k.c === l.c ? ' ' : '\t') : '\n'; s += l.t.slice(p, q); }); return s; }
export const flat = s => s.replace(/(\p{L})[-\u00AD]\n(?=\p{Ll})/gu, '$1').replace(/\s+/g, ' ').trim();
