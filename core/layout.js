// Page items -> tables, figures, columns, lines, paragraphs. Pure functions.
import { fold, parseNum, wc } from './text.js';
const med = a => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
export const rectOf = list => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of list) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
export const CAP = /^\s*(?:(tablo|table|çizelge)|(şekil|figure|fig\.|grafik|chart|resim|görsel|exhibit|harita|map))\s*[\dA-Z]*(?:[.\-–]\d+)*/iu;
const inside = (it, r, p = 1) => { const cx = it.x + it.w / 2, cy = it.y + it.h / 2; return cx >= r.x - p && cx <= r.x + r.w + p && cy >= r.y - p && cy <= r.y + r.h + p; };

/** Join items into a text run, keeping character offsets. */
function runText(items) {
  let t = ''; const at = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i], p = items[i - 1];
    if (p) { const gap = it.x - (p.x + p.w); if (gap > Math.min(p.z, it.z) * 0.16 && !/\s$/.test(t) && !/^\s/.test(it.s)) t += ' '; }
    const sup = p && it.z < p.z * 0.86 && /^\d{1,3}$/.test(it.s.trim()) && it.y + it.h < p.y + p.h - p.z * 0.12 && /[\p{L}.,;:)”"]$/u.test(t);
    at.push(t.length); t += sup ? [...it.s.trim()].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('') : it.s;
  }
  return { t: t.replace(/\s+$/, ''), at };
}
function mkSeg(items) {
  const r = rectOf(items), rt = runText(items); let n = 0, b = 0, m = 0; for (const i of items) { const l = i.s.length; n += l; if (i.b) b += l; if (i.m) m += l; }
  const z = items.reduce((a, i) => (i.s.trim().length > a[1] ? [i.z, i.s.trim().length] : a), [items[0].z, 0])[0];
  return { ...r, t: rt.t, at: rt.at, items, z, b: b > n * 0.6 ? 1 : 0, m: m / (n || 1), base: med(items.map(i => i.y + i.h)) };
}
/** Items -> horizontal segments (runs without wide gaps). */
export function segments(items, gapK = 1.15) {
  const its = items.filter(i => !i.rot).sort((a, b) => (a.y + a.h) - (b.y + b.h) || a.x - b.x), rows = [];
  for (const it of its) {
    const mid = it.y + it.h / 2; let row = null;
    for (let k = rows.length - 1; k >= 0 && k > rows.length - 14; k--) { const R = rows[k]; const ov = Math.min(R.y1, it.y + it.h) - Math.max(R.y0, it.y); if (ov > 0.55 * Math.min(it.h, R.z) && Math.abs(R.mid - mid) < 0.6 * Math.max(R.z, it.z)) { row = R; break; } }
    if (!row) { row = { a: [], y0: it.y, y1: it.y + it.h, mid, z: it.z }; rows.push(row); }
    row.a.push(it); if (it.z >= row.z * 0.9 && it.s.trim().length > 2) { row.y0 = Math.min(row.y0, it.y); row.y1 = Math.max(row.y1, it.y + it.h); row.mid = (row.y0 + row.y1) / 2; row.z = Math.max(row.z, it.z); }
  }
  const segs = [];
  for (const R of rows) { R.a.sort((a, b) => a.x - b.x); let cur = []; for (const it of R.a) { const p = cur[cur.length - 1]; const gap = p ? it.x - (p.x + p.w) : 0, z = p ? Math.max(p.z, it.z) : 0; if (p && (gap > gapK * z || (gap > 0.45 * z && p.q !== undefined && Math.abs(it.q - p.q) > 1))) { segs.push(mkSeg(cur)); cur = []; } cur.push(it); } if (cur.length) segs.push(mkSeg(cur)); }
  return segs;
}

/* ---------- tables ---------- */
const uniq = (a, tol) => { const s = [...a].sort((x, y) => x - y), o = []; for (const v of s) { if (!o.length || v - o[o.length - 1][o[o.length - 1].length - 1] > tol) o.push([v]); else o[o.length - 1].push(v); } return o.map(g => g.reduce((p, c) => p + c, 0) / g.length); };
const cellText = its => { const s = segments(its, 50).sort((a, b) => a.y - b.y); return s.map(q => q.t).join(' ').replace(/(\p{L})- (?=\p{Ll})/gu, '$1').trim(); };

function ruled(pg) {
  const { H, V } = pg; if (H.length < 2 || V.length < 2) return [];
  // connect lines that touch
  const L = [...H.map(l => ({ h: 1, x0: l[0], x1: l[2], y0: l[1], y1: l[1] })), ...V.map(l => ({ h: 0, x0: l[0], x1: l[0], y0: l[1], y1: l[2] }))];
  if (L.length > 3000) return [];
  const par = L.map((_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  const T = 3; for (let i = 0; i < H.length; i++) for (let j = H.length; j < L.length; j++) { const a = L[i], b = L[j]; if (b.x0 >= a.x0 - T && b.x0 <= a.x1 + T && a.y0 >= b.y0 - T && a.y0 <= b.y1 + T) par[find(i)] = find(j); }
  const g = {}; L.forEach((l, i) => (g[find(i)] = g[find(i)] || []).push(l));
  const out = [];
  for (const ls of Object.values(g)) {
    const hs = ls.filter(l => l.h), vs = ls.filter(l => !l.h); if (hs.length < 2 || vs.length < 2) continue;
    const xs = uniq(vs.map(l => l.x0), 3), ys = uniq(hs.map(l => l.y0), 3); const R = ys.length - 1, C = xs.length - 1;
    if (R < 1 || C < 1 || R * C < 4 || C > 40) continue;
    const box = { x: xs[0], y: ys[0], w: xs[C] - xs[0], h: ys[R] - ys[0] }; if (box.w < 40 || box.h < 14) continue;
    const vline = (c, r) => { const x = xs[c], a = ys[r], b = ys[r + 1], m = (a + b) / 2; return vs.some(l => Math.abs(l.x0 - x) < 3 && l.y0 <= m && l.y1 >= m); };
    const hline = (r, c) => { const y = ys[r], m = (xs[c] + xs[c + 1]) / 2; return hs.some(l => Math.abs(l.y0 - y) < 3 && l.x0 <= m && l.x1 >= m); };
    const id = [], cp = Array.from({ length: R * C }, (_, i) => i), cf = i => { while (cp[i] !== i) i = cp[i] = cp[cp[i]]; return i; };
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { if (c < C - 1 && !vline(c + 1, r)) cp[cf(r * C + c + 1)] = cf(r * C + c); if (r < R - 1 && !hline(r + 1, c)) cp[cf((r + 1) * C + c)] = cf(r * C + c); }
    const cells = {}; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const k = cf(r * C + c), q = cells[k] = cells[k] || { r, c, r1: r, c1: c, its: [] }; q.r = Math.min(q.r, r); q.c = Math.min(q.c, c); q.r1 = Math.max(q.r1, r); q.c1 = Math.max(q.c1, c); id[r * C + c] = k; }
    const its = pg.items.filter(i => !i.rot && inside(i, box, 2)); if (its.length < 3) continue;
    for (const it of its) { const cx = it.x + Math.min(it.w / 2, 40), cy = it.y + it.h / 2; let c = xs.findIndex((x, i) => i < C && cx < xs[i + 1]), r = ys.findIndex((y, i) => i < R && cy < ys[i + 1]); if (c < 0) c = C - 1; if (r < 0) r = R - 1; cells[id[r * C + c]].its.push(it); }
    let list = Object.values(cells);
    const filled = list.filter(c => c.its.length).length; if (filled < 3 || filled < list.length * 0.25) continue;
    // rows without inner rules: one ruled band that really holds many text rows
    if (R <= 3 && C >= 2) { const body = list.filter(c => c.r === c.r1 && c.its.length); const per = {}; for (const c of body) per[c.r] = Math.max(per[c.r] || 0, uniq(c.its.map(i => i.y + i.h), 4).length); if (Object.values(per).some(v => v >= 4)) { out.push(splitBands(xs, ys, its, box)); continue; } }
    out.push({ box, rows: R, cols: C, cells: list.map(c => ({ r: c.r, c: c.c, rs: c.r1 - c.r + 1, cs: c.c1 - c.c + 1, t: cellText(c.its), b: c.its.length && c.its.every(i => i.b) ? 1 : 0 })), how: 'ruled', conf: 0.95 });
  }
  return out;
}
function splitBands(xs, ys, its, box) {
  const C = xs.length - 1, cells = []; const lines = uniq(its.map(i => i.y + i.h / 2), 4); 
  lines.forEach((y, r) => { for (let c = 0; c < C; c++) { const q = its.filter(i => Math.abs(i.y + i.h / 2 - y) <= 4 && i.x + Math.min(i.w / 2, 40) >= xs[c] && i.x + Math.min(i.w / 2, 40) < xs[c + 1]); cells.push({ r, c, rs: 1, cs: 1, t: cellText(q), b: q.length && q.every(i => i.b) ? 1 : 0 }); } });
  return { box, rows: lines.length, cols: C, cells, how: 'columns ruled', conf: 0.85 };
}
const numeric = t => /\d/.test(t) && /^[\s\d.,%()+\-–−₺$€£xX*]+(?:TL|TRY|USD|EUR|GBP|bn|mn|milyon|milyar|bps|bp)?\*?$/i.test(t.trim());
const dashy = t => /^[-–—.]$|^(?:n\/?a|yok|–)$/i.test(t.trim());

function unruled(pg, segs) {
  const rows = []; for (const s of [...segs].sort((a, b) => a.base - b.base)) { const R = rows[rows.length - 1]; if (R && Math.abs(R.base - s.base) < 0.45 * s.z) R.s.push(s); else rows.push({ base: s.base, z: s.z, s: [s] }); }
  rows.forEach(r => r.s.sort((a, b) => a.x - b.x));
  const good = r => { if (r.s.length < 2) return false; const num = r.s.filter(q => numeric(q.t) || dashy(q.t)).length, long = r.s.filter(q => q.t.length > 42).length; return num >= 1 ? long <= 1 : r.s.length >= 3 && long === 0; };
  const out = []; let i = 0;
  while (i < rows.length) {
    if (!good(rows[i])) { i++; continue; }
    let j = i, last = i; const pitch = [];
    while (j + 1 < rows.length) { const gap = rows[j + 1].base - rows[j].base, lim = Math.max(2.6 * rows[j].z, pitch.length ? 1.9 * med(pitch) : 0); if (gap > lim) break; if (good(rows[j + 1])) { pitch.push(gap); j++; last = j; } else if (rows[j + 1].s.length === 1 && rows[j + 1].s[0].t.length < 60 && j + 2 < rows.length && good(rows[j + 2]) && rows[j + 2].base - rows[j + 1].base < lim && rows[j + 1].s[0].x < rows[i].s[1].x) { pitch.push(gap); j++; } else break; }
    let a = i; const b = last;
    const body = rows.slice(a, b + 1); const numRows = body.filter(r => r.s.some(q => numeric(q.t))).length;
    if (body.length >= 3 && (numRows >= 2 || Math.max(...body.map(r => r.s.length)) >= 3)) {
      // column bands from the overlap of segments
      const sp = body.filter(r => r.s.length > 1).flatMap(r => r.s).map(q => [q.x, q.x + q.w]).sort((p, q) => p[0] - q[0]);
      const nc = med(body.filter(r => r.s.length > 1).map(r => r.s.length)); 
      let bands = []; for (const [x0, x1] of sp) { const L = bands[bands.length - 1]; if (L && x0 < L[1] - 0.5) L[1] = Math.max(L[1], x1); else bands.push([x0, x1]); }
      if (bands.length < Math.max(2, nc - 1)) { // a wide cell joined bands: use only the most common rows
        const mc = body.filter(r => r.s.length >= nc); bands = []; for (const [x0, x1] of mc.flatMap(r => r.s).map(q => [q.x, q.x + q.w]).sort((p, q) => p[0] - q[0])) { const L = bands[bands.length - 1]; if (L && x0 < L[1] - 0.5) L[1] = Math.max(L[1], x1); else bands.push([x0, x1]); }
      }
      // header rows just above, sitting over the bands
      while (a > 0 && rows[a].base - rows[a - 1].base < 2.4 * rows[a].z && rows[a - 1].s.length >= 2 && rows[a - 1].s.every(q => q.t.length < 45) && !CAP.test(rows[a - 1].s[0].t)) a--;
      const all = rows.slice(a, b + 1), used = all.flatMap(r => r.s);
      const colOf = q => { let best = 0, bo = -1e9; bands.forEach((bd, k) => { const o = Math.min(bd[1], q.x + q.w) - Math.max(bd[0], q.x); if (o > bo) { bo = o; best = k; } }); return best; };
      const cells = [], fill = all.map(r => { const m = {}; for (const q of r.s) { const c = colOf(q); (m[c] = m[c] || []).push(q); } return m; });
      fill.forEach((m, r) => { for (const [c, q] of Object.entries(m)) { let cs = 1; const x1 = Math.max(...q.map(s => s.x + s.w)); while (+c + cs < bands.length && x1 > bands[+c + cs][0] + (bands[+c + cs][1] - bands[+c + cs][0]) * 0.5 && !m[+c + cs]) cs++; cells.push({ r, c: +c, rs: 1, cs, t: q.map(s => s.t).join(' ').trim(), b: q.every(s => s.b) ? 1 : 0 }); } });
      const single = all.filter(r => r.s.length === 1).length; const conf = 0.8 - 0.25 * single / all.length - (bands.length < nc ? 0.2 : 0);
      if (bands.length >= 2) out.push({ box: rectOf(used), rows: all.length, cols: bands.length, cells, how: 'aligned', conf: Math.max(0.3, +conf.toFixed(2)), segs: used });
    }
    i = b + 1;
  }
  return out;
}

export function toGrid(t) { const g = Array.from({ length: t.rows }, () => Array(t.cols).fill('')); for (const c of t.cells) if (g[c.r]) g[c.r][c.c] = c.t; return g; }
/** How many top rows are headers. */
export function headerRows(g) { let h = 0; for (; h < Math.min(4, g.length - 1); h++) { const r = g[h], n = r.filter(t => numeric(t) && !/^(19|20)\d\d$/.test(t.trim())).length, f = r.filter(t => t.trim()).length; if (n > 0 || (h > 0 && f === 1)) break; } return h; }

/* ---------- page ---------- */
export function layoutPage(pg) {
  let items = pg.items; const tables = ruled(pg);
  const inT = it => tables.some(t => inside(it, t.box, 2));
  let segs = segments(items.filter(i => !inT(i)));
  const un = unruled(pg, segs); const usedU = new Set(un.flatMap(t => t.segs)); segs = segs.filter(s => !usedU.has(s) && !un.some(t => inside(s, t.box, 0)));
  un.forEach(t => { delete t.segs; tables.push(t); });
  tables.forEach(t => { t.box = { x: t.box.x, y: t.box.y, w: t.box.w, h: t.box.h }; });
  // figures: images plus clusters of vector drawing outside tables
  const figs = pg.imgs.filter(b => b[2] > 40 && b[3] > 30 && !(pg.kind === 'scan' || pg.kind === 'ocr') && b[2] * b[3] < pg.w * pg.h * 0.92).map(b => ({ x: b[0], y: b[1], w: b[2], h: b[3], src: 'image' }));
  const vec = [...pg.paths, ...(pg.H.length + pg.V.length < 900 ? [...pg.H.map(l => [l[0], l[1], l[2] - l[0], 1, 2]), ...pg.V.map(l => [l[0], l[1], 1, l[2] - l[1], 2])] : [])].filter(p => !tables.some(t => inside({ x: p[0], y: p[1], w: p[2], h: p[3] }, t.box, 4)) && p[2] * p[3] < pg.w * pg.h * 0.7);
  if (vec.length >= 3) { let cl = vec.map(p => ({ x: p[0], y: p[1], w: p[2], h: p[3], n: 1, k: p[4] === 3 || p[4] === 1 || (p[4] === 2 && p[2] > 3 && p[3] > 3) ? 1 : 0 })); if (cl.length > 600) cl = cl.slice(0, 600); for (let ch = true; ch;) { ch = false; for (let i = 0; i < cl.length && !ch; i++) for (let j = i + 1; j < cl.length; j++) { const a = cl[i], b = cl[j]; if (a.x - 22 < b.x + b.w && b.x - 22 < a.x + a.w && a.y - 22 < b.y + b.h && b.y - 22 < a.y + a.h) { const n = a.n + b.n, k = a.k + b.k; cl[i] = { ...rectOf([a, b]), n, k }; cl.splice(j, 1); ch = true; break; } } } for (const c of cl) if (c.n >= 3 && c.w > 70 && c.h > 45 && !figs.some(f => inside(c, f, 5)) && c.k) figs.push({ x: c.x, y: c.y, w: c.w, h: c.h, src: 'drawing' }); }
  // text that belongs to a drawing (axis labels) stays with it
  for (const f of figs) { if (f.src !== 'drawing') continue; const near = { x: f.x - 34, y: f.y - 14, w: f.w + 48, h: f.h + 30 }; const lab = segs.filter(s => inside(s, near, 0) && s.t.length < 34 && !CAP.test(s.t)); f.labels = lab.map(s => s.t); const inn = new Set(lab); segs = segs.filter(s => !inn.has(s)); if (lab.length) Object.assign(f, rectOf([f, ...lab])); }
  for (const f of figs) if (f.src === 'image') { const lab = segs.filter(s => inside(s, f, 0)); if (lab.length) { f.labels = lab.map(s => s.t); const inn = new Set(lab); segs = segs.filter(s => !inn.has(s)); } }
  // reading order
  const zones = [...tables.map(t => ({ ...t.box, tab: t })), ...figs.map(f => ({ ...f, fig: f }))];
  const order = readingOrder([...segs, ...zones], pg.w);
  const body = med(segs.filter(s => s.t.length > 20).map(s => s.z)) || med(segs.map(s => s.z)) || 10;
  return { n: pg.n, w: pg.w, h: pg.h, body, order, tables, figs };
}
export function readingOrder(objs, W) {
  if (objs.length < 2) return objs;
  const g = gutter(objs.filter(o => o.t !== undefined));
  const byLine = a => { const o = [...a].sort((p, q) => (p.base ?? p.y) - (q.base ?? q.y)); const rows = []; for (const s of o) { const R = rows[rows.length - 1]; const b = s.base ?? s.y; if (R && s.t !== undefined && R.t && Math.abs(R.b - b) < 0.5 * (s.z || 10)) R.a.push(s); else rows.push({ b, t: s.t !== undefined, a: [s] }); } return rows.flatMap(r => r.a.sort((p, q) => p.x - q.x)); };
  if (!g) return byLine(objs);
  const out = [], cross = o => o.x < g - 4 && o.x + o.w > g + 4; const sp = objs.filter(cross).sort((a, b) => a.y - b.y); let rest = objs.filter(o => !cross(o));
  const flush = lim => { const part = rest.filter(o => o.y + o.h / 2 < lim); rest = rest.filter(o => o.y + o.h / 2 >= lim); const l = part.filter(o => o.x + o.w / 2 < g), r = part.filter(o => o.x + o.w / 2 >= g); out.push(...readingOrder(l, W), ...readingOrder(r, W)); r.forEach(o => { o.col = (o.col || 0) + 1; }); };
  for (const s of sp) { flush(s.y + s.h / 2); out.push(s); } flush(1e9); return out;
}
function gutter(segs) {
  const tx = segs.filter(s => s.t.length > 12); if (tx.length < 8) return 0;
  const x0 = Math.min(...segs.map(s => s.x)), x1 = Math.max(...segs.map(s => s.x + s.w)), W = x1 - x0; if (W < 150) return 0;
  let best = 0, bs = 0;
  for (let g = x0 + W * 0.22; g <= x0 + W * 0.78; g += 2) {
    let L = 0, R = 0, X = 0, lw = 0, rw = 0; for (const s of tx) { if (s.x + s.w <= g + 1) { L++; lw += s.w; } else if (s.x >= g - 1) { R++; rw += s.w; } else X++; }
    if (L < 4 || R < 4) continue; if (X > 0.35 * Math.min(L, R) + 3) continue;
    if (lw / L < 0.5 * (g - x0) || rw / R < 0.5 * (x1 - g)) continue;
    const sc = Math.min(L, R) - 1.5 * X; if (sc > bs + 0.01) { bs = sc; best = g; }
  }
  if (!best) return 0; // centre of the empty strip
  const near = tx.filter(s => !(s.x < best - 1 && s.x + s.w > best + 1)); const l = Math.max(...near.filter(s => s.x + s.w <= best + 1).map(s => s.x + s.w)), r = Math.min(...near.filter(s => s.x >= best - 1).map(s => s.x)); return (l + r) / 2;
}
export { numeric, wc };
