// Local arithmetic: table numbers, totals, shares, growth, ratios, possible contradictions, what-if propagation. No AI.
import { parseNum, fold, norm, numStyle } from './text.js';
const TOTAL = /^(?:genel\s+)?(?:ara\s+)?(?:toplam|total|sub-?total|grand total|sum|net toplam|yekun)\b/i, SUBT = /ara\s+toplam|sub-?total/i;
const PCT = /%|yüzde|percent|pay[ıi]?\b|share|oran/i;
const close = (a, b, dec) => Math.abs(a - b) <= Math.max(0.6 * 10 ** -dec, Math.abs(b) * 1e-9);
const decs = raw => { const m = String(raw).match(/[.,](\d+)\D*$/); return m && m[1].length !== 3 ? m[1].length : m && /^0?[.,]/.test(raw) ? m[1].length : 0; };
export const gridOf = t => { const g = Array.from({ length: t.rows }, () => Array(t.cols).fill('')); for (const c of t.cells) if (g[c.r]) g[c.r][c.c] = (t.fixes && t.fixes[c.r + ',' + c.c]) ?? c.t; if (t.fixes) for (const [k, v] of Object.entries(t.fixes)) { const [r, c] = k.split(',').map(Number); if (g[r] && c < t.cols) g[r][c] = v; } return g; };
const cellNum = (t, style) => { const s = String(t || '').trim(); if (!s || /\p{L}{4,}/u.test(s.replace(/milyon|milyar|bin|million|billion/gi, '')) || !/\d/.test(s)) return null; if (/^\d{1,2}[./]\d{1,2}[./]\d{2,4}$/.test(s)) return null; const v = parseNum(s.replace(/(?:TL|TRY|USD|EUR|GBP|₺|\$|€|£|%|bps|bp|x)\s*/gi, '').replace(/[*†]+$/, ''), style); return v; };

export function tableNumbers(t, style) {
  style = t.style = numStyle(t.cells.map(c => c.t).join('  '), '') || style;
  const g = gridOf(t), h = t.head || 0, out = []; const hd = c => { const p = []; for (let r = 0; r < h; r++) { let v = g[r][c]; if (!v) { const q = t.cells.find(x => x.r <= r && r < x.r + x.rs && x.c <= c && c < x.c + x.cs); v = q ? q.t : ''; } if (v && !p.includes(v)) p.push(v); } return p.join(' / '); };
  for (let r = h; r < t.rows; r++) for (let c = 0; c < t.cols; c++) { const raw = g[r][c], v = cellNum(raw, style); if (v == null || c === 0 && /^\d{1,3}[.)]?$/.test(raw.trim())) continue; const row = c > 0 ? g[r].slice(0, c).find(x => x && cellNum(x, style) == null) || g[r][0] : '', col = hd(c); const year = /^(19|20)\d\d$/.test(raw.trim()); const pct = /%/.test(raw) || (/%/.test(col)); const cm = (raw + ' ' + col + ' ' + (t.title || '')).match(/₺|\bTL\b|\bTRY\b|\$|\bUSD\b|€|\bEUR\b|£|\bGBP\b/); const cur = pct || year || !cm ? '' : ({ '₺': 'TRY', TL: 'TRY', $: 'USD', '€': 'EUR', '£': 'GBP' })[cm[0]] || cm[0]; out.push({ raw, value: v, unit: pct ? '%' : '', cur, kind: year ? 'year' : pct ? 'percent' : cur ? 'money' : 'count', label: [row, col].filter(Boolean).join(' · '), r, c }); }
  return out;
}

export function localChecks({ atoms, nums, tabs, style }) {
  const checks = [], links = []; const byTab = {}; for (const x of nums) if (x.tab) (byTab[x.tab] = byTab[x.tab] || {})[x.r + ',' + x.c] = x;
  const add = c => { c.n = checks.length + 1; checks.push(c); }; const link = (kind, to, from, ok) => { if (to && from.length && from.every(Boolean)) links.push({ kind, to: to.n, from: from.map(f => f.n), ok: ok ? 1 : 0 }); };
  for (const t of tabs) {
    const g = gridOf(t), T = byTab[t.n] || {}, h = t.head || 0; const val = (r, c) => T[r + ',' + c];
    const style = t.style; const labelCol = g.slice(h).some(r => cellNum(r[0], style) == null && r[0]) ? 0 : -1;
    /* total rows */
    for (let c = labelCol + 1; c < t.cols; c++) {
      let start = h, subs = [];
      for (let r = h; r < t.rows; r++) {
        const lab = g[r].find((x, i) => i < c && x && cellNum(x, style) == null) || g[r][0] || ''; if (!TOTAL.test(lab.trim())) continue;
        const tot = val(r, c); if (!tot || tot.kind === 'year') { continue; }
        const isSub = SUBT.test(lab); const parts = []; if (!isSub && subs.length) { parts.push(...subs); for (let k = start; k < r; k++) if (val(k, c)) parts.push(val(k, c)); } else for (let k = start; k < r; k++) if (val(k, c)) parts.push(val(k, c));
        if (parts.length >= 2) { const hd = Array.from({ length: h }, (_, k) => g[k][c]).join(' '); const sum = parts.reduce((s, p) => s + p.value, 0), d = Math.max(decs(tot.raw), ...parts.map(p => decs(p.raw))), pctCol = tot.unit === '%' || /%/.test(hd); const tol = pctCol ? Math.max(0.6 * 10 ** -d, 0.11 * Math.sqrt(parts.length) * 10 ** -(d ? d - 1 : 0) * (d ? 1 : 1)) : d ? 0.6 * 10 ** -d * Math.sqrt(parts.length) : 0.5; const ok = Math.abs(sum - tot.value) <= tol; const growthish = pctCol && Math.abs(tot.value - 100) > 2 && Math.abs(sum - 100) > 2; const avgish = /ortalama|average|oran|ratio|fiyat|price|büyüme|growth|değişim|change|marj|margin/i.test(hd);
          if (!growthish && !avgish) { add({ kind: 'sum', tab: t.n, page: tot.page, num: tot.n, stated: tot.value, found: +sum.toPrecision(12), ok: ok ? 1 : 0, label: tot.label, parts: parts.map(p => p.n) }); link('sum', tot, parts, ok); } }
        if (isSub) { subs.push(tot); } start = r + 1;
      }
    }
    /* total columns */
    const totC = []; for (let c = labelCol + 1; c < t.cols; c++) { const hd = Array.from({ length: h }, (_, k) => g[k][c]).join(' ').trim(); if (TOTAL.test(hd)) totC.push(c); }
    for (const c of totC) for (let r = h; r < t.rows; r++) { const tot = val(r, c); if (!tot) continue; const parts = []; for (let k = labelCol + 1; k < c; k++) { const v = val(r, k); if (v && v.kind !== 'year') parts.push(v); } if (parts.length < 2) continue; const sum = parts.reduce((s, p) => s + p.value, 0), d = Math.max(decs(tot.raw), ...parts.map(p => decs(p.raw))), ok = close(sum, tot.value, d); const good = ok || g.slice(h).some((_, q) => { const T2 = val(q + h, c); if (!T2) return false; let s = 0, n = 0; for (let k = labelCol + 1; k < c; k++) { const v = val(q + h, k); if (v) { s += v.value; n++; } } return n > 1 && close(s, T2.value, d); }); if (good) { add({ kind: 'sum', tab: t.n, page: tot.page, num: tot.n, stated: tot.value, found: +sum.toPrecision(12), ok: ok ? 1 : 0, label: tot.label, parts: parts.map(p => p.n) }); link('sum', tot, parts, ok); } }
    /* growth column between two period columns, share column of a total */
    const heads = Array.from({ length: t.cols }, (_, c) => Array.from({ length: h }, (_, k) => g[k][c]).join(' ').trim());
    const per = heads.map((x, c) => /(19|20)\d\d|Q[1-4]|\b[1-4][ÇçQ]/.test(x) && !/%|değişim|change|büyüme|growth/i.test(x) ? c : -1).filter(c => c >= 0);
    heads.forEach((x, c) => {
      if (/değişim|change|büyüme|growth|artış|yoy|y\/y/i.test(x) && per.length >= 2) { const rel = /%|büyüme|growth|yüzde|yoy/i.test(x) || g.slice(h).some(r => /%/.test(r[c])); let [a, b] = per.slice(-2); const ya = +(heads[a].match(/(19|20)\d\d/) || [0])[0], yb = +(heads[b].match(/(19|20)\d\d/) || [0])[0]; if (ya && yb && ya > yb) [a, b] = [b, a]; for (let r = h; r < t.rows; r++) { const A = val(r, a), B = val(r, b), G = val(r, c); if (!A || !B || !G) continue; const f = rel ? (A.value ? (B.value / A.value - 1) * 100 : null) : B.value - A.value; if (f == null) continue; const d = decs(G.raw), ok = Math.abs(f - G.value) <= 0.6 * 10 ** -d + 1e-9; add({ kind: rel ? 'growth' : 'diff', tab: t.n, page: G.page, num: G.n, stated: G.value, found: +f.toFixed(Math.max(2, d)), ok: ok ? 1 : 0, label: G.label, parts: [A.n, B.n] }); link(rel ? 'growth' : 'diff', G, [A, B], ok); } }
      else if (/pay|share|ağırlık|weight|dağılım|%\s*(?:toplam|of)/i.test(x) && c > 0) { const base = [...Array(c).keys()].reverse().find(k => k > labelCol && !/%|pay|share/i.test(heads[k]) && val(h, k) && val(h, k).kind !== 'year' && val(h, k).unit !== '%'); const tr = g.findIndex((r, i) => i >= h && TOTAL.test((r[0] || '').trim()) && !SUBT.test(r[0])); if (base == null || tr < 0) return; const TT = val(tr, base); if (!TT || !TT.value) return; for (let r = h; r < t.rows; r++) { if (r === tr) continue; const A = val(r, base), S = val(r, c); if (!A || !S) continue; const f = A.value / TT.value * 100, d = decs(S.raw), ok = Math.abs(f - S.value) <= 0.6 * 10 ** -d + 1e-9; add({ kind: 'share', tab: t.n, page: S.page, num: S.n, stated: S.value, found: +f.toFixed(Math.max(2, d)), ok: ok ? 1 : 0, label: S.label, parts: [A.n, TT.n] }); link('share', S, [A, TT], ok); } }
    });
  }
  /* sentences: "from A to B, up C%" and "A of B, C%" */
  const byAtom = {}; for (const x of nums) if (!x.tab && !x.hidden) (byAtom[x.atom] = byAtom[x.atom] || []).push(x);
  const UP = /\b(?:rose|grew|increased|up|gain(?:ed)?|climbed|jumped)\b|art(?:arak|tı|mış|ış)|yüksel|büyü|çıktı/i, DN = /\b(?:fell|declined|decreased|dropped|down|lost|shrank)\b|azal|düş|geril|küçül/i;
  for (const a of atoms) {
    const L = byAtom[a.n]; if (!L || L.length < 3) continue; const f = fold(a.text), pct = L.filter(x => x.unit === '%'), am = L.filter(x => x.unit !== '%' && x.kind !== 'year' && x.kind !== 'date');
    if (pct.length !== 1 || am.length < 2) continue; const P = pct[0]; let done = false;
    for (let i = 0; i + 1 < am.length && !done; i++) { const A = am[i], B = am[i + 1]; const mid = f.slice(A.i + A.raw.length, B.i), pre = f.slice(Math.max(0, A.i - 14), A.i); let from, to;
      if ((mid.length < 45 && /^[^.;:]{0,28}?[td][ae]n\s/.test(mid)) || /\bfrom\s*$/.test(pre) && /\bto\b/.test(mid) || /['’](?:t[ae]n|d[ae]n)\b/.test(mid)) { from = A; to = B; } else if (/\bfrom\s*[$€£₺]?\s*$/.test(mid)) { from = B; to = A; } else continue;
      if (!from.value || A.cur !== B.cur) continue; const g = (to.value / from.value - 1) * 100, d = decs(P.raw.replace(/[^\d.,]/g, '')); const st = DN.test(a.text) && !UP.test(a.text) ? -Math.abs(P.value) : P.value; const ok = Math.abs(g - st) <= 0.6 * 10 ** -d + 1e-9; add({ kind: 'growth', atom: a.n, page: a.page, num: P.n, stated: st, found: +g.toFixed(Math.max(1, d)), ok: ok ? 1 : 0, label: P.label, parts: [from.n, to.n] }); link('growth', P, [from, to], ok); done = true; }
    if (!done && am.length === 2) { const [A, B] = am; const mid = f.slice(A.i + A.raw.length, B.i); let part, whole; if (/^\s*(?:out )?of (?:the |a total of )?/.test(mid) && mid.length < 40) { part = A; whole = B; } else if (/['’]?[iıuü]n?\s|kişiden|kişinin|içinden|arasından|toplam/.test(mid) && mid.length < 40 && B.value < A.value) { part = B; whole = A; } if (part && whole.value && part.value <= whole.value) { const s = part.value / whole.value * 100, d = decs(P.raw.replace(/[^\d.,]/g, '')), ok = Math.abs(s - P.value) <= 0.6 * 10 ** -d + 1e-9; if (ok || Math.abs(s - P.value) < 25) { add({ kind: 'share', atom: a.n, page: a.page, num: P.n, stated: P.value, found: +s.toFixed(Math.max(1, d)), ok: ok ? 1 : 0, label: P.label, parts: [part.n, whole.n] }); link('share', P, [part, whole], ok); } } }
  }
  /* same quantity, different values */
  const STP = /^(?:ve|ile|bir|bu|için|olarak|the|a|an|of|to|in|on|at|by|for|was|were|is|are|be|toplam|yaklaşık|about|approximately|around|only|sadece|oldu|olan|its|their|had|has|than|more)$/;
  const keyOf = x => { const a = atoms[x.atom - 1]; const ws = norm(x.label).split(' ').filter(w => !STP.test(w) && !/^\d/.test(w) && w.length > 2).map(w => w.slice(0, 6)); if (ws.length < 2) return ''; const yr = (a.text.match(/\b(?:19|20)\d\d\b/) || [''])[0]; return [...new Set(ws)].slice(-4).sort().join('+') + '|' + (x.unit || x.cur || x.kind) + '|' + yr; };
  const seen = {}; for (const x of nums) { if (x.tab || x.hidden || x.kind === 'year' || x.kind === 'date' || x.value == null) continue; const k = keyOf(x); if (k) (seen[k] = seen[k] || []).push(x); }
  for (const g of Object.values(seen)) { if (g.length < 2 || g.length > 12) continue; const vals = [...new Set(g.map(x => x.value))]; if (vals.length === 1) { link('same', g[0], g.slice(1, 6), 1); continue; } if (vals.length <= 3) { const a = g[0]; for (const v of vals.slice(1)) { const b = g.find(x => x.value === v); if (b.atom === a.atom) continue; add({ kind: 'conflict', page: b.page, atom: b.atom, num: b.n, stated: b.value, found: a.value, ok: 0, label: a.label, parts: [a.n], soft: 1 }); link('conflict', b, [a], 0); } } }
  /* same large figure in several places */
  const big = {}; for (const x of nums) if (!x.hidden && x.value && x.kind !== 'year' && x.kind !== 'date' && String(Math.abs(x.value)).replace(/\D|0+$/g, '').length >= 4) (big[x.value + '|' + (x.unit === '%' ? '%' : '')] = big[x.value + '|' + (x.unit === '%' ? '%' : '')] || []).push(x);
  for (const g of Object.values(big)) if (g.length > 1 && g.length < 9) link('same', g[0], g.slice(1), 1);
  return { checks, links };
}

/** What-if: change one number and recompute everything that depends on it. Returns Map(n -> new value). */
export function whatIf(nums, links, n, value) {
  const by = new Map(nums.map(x => [x.n, x])), val = new Map([[n, value]]), get = k => val.has(k) ? val.get(k) : by.get(k)?.value; const steps = [];
  const q = [n], done = new Set([n]); let guard = 0;
  while (q.length && guard++ < 5000) { const k = q.shift(); for (const l of links) { if (l.kind === 'conflict') continue; if (l.kind === 'same') { const grp = [l.to, ...l.from]; if (!grp.includes(k)) continue; for (const o of grp) if (!done.has(o)) { val.set(o, get(k)); done.add(o); q.push(o); steps.push({ n: o, kind: 'same' }); } continue; } if (!l.from.includes(k) || done.has(l.to)) continue; const f = l.from.map(get), old = l.from.map(i => by.get(i)?.value); let v = null; const T = by.get(l.to); if (l.kind === 'sum') v = T.value + f.reduce((s, x) => s + x, 0) - old.reduce((s, x) => s + x, 0); else if (l.kind === 'growth') v = f[0] ? (f[1] / f[0] - 1) * 100 : null; else if (l.kind === 'diff') v = f[1] - f[0]; else if (l.kind === 'share') v = f[1] ? f[0] / f[1] * 100 : null; if (v == null || !isFinite(v)) continue; v = +v.toPrecision(10); val.set(l.to, v); done.add(l.to); q.push(l.to); steps.push({ n: l.to, kind: l.kind }); } }
  val.delete(n); return { val, steps };
}
