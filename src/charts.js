// Small dependency-free SVG charts in the terminal style (hover titles show values).
const NS = 'http://www.w3.org/2000/svg';
const el = (t, a = {}, kids = []) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) if (v != null) e.setAttribute(k, v); for (const k of kids) if (k) e.appendChild(k); return e; };
const title = (t) => { const x = el('title'); x.textContent = t; return x; };
const nice = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.abs(v) >= 10 ? +v.toFixed(1) : +v.toFixed(2));
const C = { line: 'var(--blu)', good: 'var(--pos)', bad: 'var(--neg)', acc: 'var(--acc)', grid: 'var(--bd)', dim: 'var(--dim)' };

function frame(w, hgt, ymin, ymax, xlab, ylab) {
  const s = el('svg', { viewBox: `0 0 ${w} ${hgt}`, class: 'chart', preserveAspectRatio: 'none' });
  const P = { l: 40, r: 8, t: 8, b: 20 };
  const Y = (v) => P.t + (hgt - P.t - P.b) * (1 - (v - ymin) / ((ymax - ymin) || 1));
  for (let i = 0; i <= 4; i++) { const v = ymin + ((ymax - ymin) * i) / 4; const y = Y(v); s.appendChild(el('line', { x1: P.l, x2: w - P.r, y1: y, y2: y, stroke: C.grid, 'stroke-width': 0.5 })); const t = el('text', { x: P.l - 4, y: y + 3, 'text-anchor': 'end', class: 'ct' }); t.textContent = nice(v); s.appendChild(t); }
  if (xlab) { const t = el('text', { x: w - P.r, y: hgt - 4, 'text-anchor': 'end', class: 'ct' }); t.textContent = xlab; s.appendChild(t); }
  if (ylab) { const t = el('text', { x: P.l, y: P.t + 2, class: 'ct' }); t.textContent = ylab; s.appendChild(t); }
  return { s, P, Y };
}
const wrap = (svgEl, cap) => { const d = document.createElement('div'); d.className = 'chartbox'; if (cap) { const c = document.createElement('div'); c.className = 'chartcap'; c.textContent = cap; d.appendChild(c); } d.appendChild(svgEl); return d; };

// series: [{pts:[[x,y,colorOverride?, tip?]], color, dots, line}]
export function lineChart(series, { w = 560, h: hgt = 170, cap, xlab, ylab, ymin, ymax, refs = [] } = {}) {
  const all = series.flatMap((s) => s.pts.map((p) => p[1])).concat(refs.map((r) => r.y)).filter(Number.isFinite);
  if (!all.length) return wrap(document.createTextNode('–'), cap);
  let lo = ymin ?? Math.min(...all), hi = ymax ?? Math.max(...all); if (lo === hi) { lo -= 1; hi += 1; }
  const xs = series.flatMap((s) => s.pts.map((p) => p[0])); const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const { s, P, Y } = frame(w, hgt, lo, hi, xlab, ylab); const X = (v) => P.l + (w - P.l - P.r) * ((v - x0) / ((x1 - x0) || 1));
  for (const r of refs) s.appendChild(el('line', { x1: P.l, x2: w - P.r, y1: Y(r.y), y2: Y(r.y), stroke: r.color || C.acc, 'stroke-dasharray': '4 3', 'stroke-width': 1 }, [title(r.label || String(r.y))]));
  for (const se of series) {
    if (se.line !== false && se.pts.length > 1) s.appendChild(el('polyline', { points: se.pts.map((p) => `${X(p[0])},${Y(p[1])}`).join(' '), fill: 'none', stroke: se.color || C.line, 'stroke-width': se.width || 1.4 }));
    if (se.dots) for (const p of se.pts) s.appendChild(el('circle', { cx: X(p[0]), cy: Y(p[1]), r: se.r || 2.2, fill: p[2] || se.color || C.line }, [title(p[3] || `${p[0]}: ${nice(p[1])}`)]));
  }
  return wrap(s, cap);
}
// items: [{label, value, color, tip}]
export function barChart(items, { w = 560, h: hgt = 170, cap, ymin = 0, ymax } = {}) {
  const vals = items.map((i) => i.value).filter(Number.isFinite); if (!vals.length) return wrap(document.createTextNode('–'), cap);
  const hi = ymax ?? Math.max(0, ...vals), lo = Math.min(ymin, ...vals);
  const { s, P, Y } = frame(w, hgt, lo, hi === lo ? lo + 1 : hi); const bw = (w - P.l - P.r) / items.length;
  items.forEach((it, i) => { if (!Number.isFinite(it.value)) return; const y0 = Y(Math.max(0, lo)), y = Y(it.value); s.appendChild(el('rect', { x: P.l + i * bw + bw * 0.15, y: Math.min(y, y0), width: bw * 0.7, height: Math.max(1, Math.abs(y0 - y)), fill: it.color || C.line }, [title(it.tip || `${it.label}: ${nice(it.value)}`)]));
    const t = el('text', { x: P.l + i * bw + bw / 2, y: hgt - 6, 'text-anchor': 'middle', class: 'ct' }); t.textContent = it.label; s.appendChild(t); });
  return wrap(s, cap);
}
export function histogram(values, { bins = 12, cap, w = 560, h: hgt = 160, unit = '' } = {}) {
  const v = values.filter(Number.isFinite); if (v.length < 2) return wrap(document.createTextNode('–'), cap);
  const lo = Math.min(...v), hi = Math.max(...v), bwid = (hi - lo) / bins || 1; const cnt = Array(bins).fill(0); for (const x of v) cnt[Math.min(bins - 1, Math.floor((x - lo) / bwid))]++;
  return barChart(cnt.map((c, i) => ({ label: i % 2 ? '' : String(nice(lo + i * bwid)), value: c, tip: `${nice(lo + i * bwid)}–${nice(lo + (i + 1) * bwid)}${unit}: ${c}` })), { cap, w, h: hgt });
}
export function scatter(points, { cap, w = 560, h: hgt = 170, xlab, ylab } = {}) { return lineChart([{ pts: points, dots: true, line: false }], { cap, w, h: hgt, xlab, ylab }); }
// sequence strip: array of 'ok'|'bad'|'miss'
export function strip(seq, { cap, w = 560 } = {}) {
  const s = el('svg', { viewBox: `0 0 ${w} 18`, class: 'chart' }); const bw = w / Math.max(1, seq.length);
  seq.forEach((k, i) => s.appendChild(el('rect', { x: i * bw, y: 2, width: Math.max(1, bw - 1), height: 14, fill: k === 'ok' ? C.good : k === 'bad' ? C.bad : C.dim }, [title(`#${i + 1}: ${k}`)])));
  return wrap(s, cap);
}
export const rolling = (a, k) => a.map((_, i) => { const s = a.slice(Math.max(0, i - k + 1), i + 1); return s.reduce((x, y) => x + y, 0) / s.length; });
