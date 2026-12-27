// Whole-document pass: headers and footers, paragraphs, structure, atoms, tables across pages, figures, numbers.
import { fold, norm, sentences, detectLang, numStyle, findNumbers, wc, words } from './text.js';
import { CAP, rectOf, toGrid, headerRows, numeric } from './layout.js';
import { tableNumbers, localChecks } from './numbers.js';

const R = v => Math.round(v);
const HEADNUM = /^(?:(?:bölüm|chapter|kısım|part|kitap|book|ek|appendix)\s+[\dIVXLC]+\b|(\d{1,2}(?:\.\d{1,2}){0,4})\.?\s+(?=\p{Lu}))/iu;
const BUL = /^\s*(?:[•◦▪■●○–—\-*·‣➢✓]|\(?(?:\d{1,2}|[a-zçğıöşü])[).])\s+/iu;
const DEF = /(?:is|are) (?:defined as|called|known as)|refers to|\bmeans that\b|\bdenotes\b|olarak tanımlan|denir\b|adı verilir|anlamına gelir|ifade eder|olarak adlandırıl/iu;
const EXA = /\b(?:for example|for instance|e\.g\.|such as)|örneğin|mesela|örnek olarak|sözgelimi/iu;
const INS = /\b(?:must|should|shall|need to|do not|never|always)\b|malıdır|melidir|malısınız|melisiniz|gerekir|zorundadır|yapmayın|\p{L}{3,}(?:ınız|iniz|unuz|ünüz)\.?$/iu;
const CON = /\b(?:therefore|thus|hence|conclude|in conclusion|as a result|shows? that|because|consequently|suggests? that|we find|we argue)\b|bu nedenle|dolayısıyla|sonuç olarak|bu yüzden|göster(?:ir|mektedir|iyor)|çünkü|demek ki|kanıtla|sonucuna/iu;
const REFH = /^(?:references|bibliography|works cited|kaynakça|kaynaklar|referanslar)$/i;

export function buildDocument(layouts, meta = {}) {
  const pages = layouts, N = pages.length; const all = pages.map(p => p.order);
  const sample = all.slice(0, 60).flatMap(o => o.filter(x => x.t).map(x => x.t)).join(' ').slice(0, 60000);
  const lang = detectLang(sample) || 'en', style = numStyle(sample + ' ' + pages.slice(0, 80).flatMap(p => p.tables.flatMap(t => t.cells.map(c => c.t))).join(' '), lang);

  /* headers and footers repeat with only their digits changing */
  const key = t => fold(t).replace(/\d+/g, '#').replace(/\b[ivxlc]+\b/g, '#').replace(/\s+/g, ' ').trim(), cand = new Map();
  const edge = (p, s) => s.y + s.h < p.h * 0.085 || s.y > p.h * 0.915;
  pages.forEach((p, i) => { for (const s of p.order) if (s.t && edge(p, s)) { const k = key(s.t) + '|' + (s.y < p.h / 2 ? 't' : 'b'); (cand.get(k) || cand.set(k, []).get(k)).push(i); } });
  const isHF = (p, i, s) => { if (!s.t || !edge(p, s)) return false; const a = cand.get(key(s.t) + '|' + (s.y < p.h / 2 ? 't' : 'b')) || []; return a.length >= Math.min(3, Math.max(2, N)) && a.some(j => j !== i && Math.abs(j - i) <= 2) || (N > 1 && /^[-–\s]*(?:\d{1,4}|[ivxlc]{1,7})[-–\s]*$/i.test(s.t)); };
  const labels = pages.map(() => ''), hf = pages.map(() => []);
  pages.forEach((p, i) => { p.order = p.order.filter(s => { if (!isHF(p, i, s)) return true; hf[i].push(s.t); const m = s.t.match(/^[-–\s]*(\d{1,4}|[ivxlc]{1,7})[-–\s]*$/i) || s.t.match(/(?:sayfa|page|s\.|p\.)\s*(\d{1,4})/i) || s.t.match(/(?:^|\s)(\d{1,4})$/); if (m && !labels[i]) labels[i] = m[1]; return false; }); });
  if (meta.labels) meta.labels.forEach((l, i) => { if (l && i < N) labels[i] = l; });
  const bodyZ = (() => { const h = new Map(); for (const p of pages) for (const s of p.order) if (s.t) h.set(Math.round(s.z * 2) / 2, (h.get(Math.round(s.z * 2) / 2) || 0) + s.t.length); return [...h].sort((a, b) => b[1] - a[1])[0]?.[0] || 10; })();

  /* tables that continue on the next page */
  const tabs = []; pages.forEach((p, i) => p.tables.forEach(t => { t.page = i + 1; t.parts = [{ page: i + 1, ...rr(t.box) }]; }));
  const flow = i => pages[i].order;
  for (let i = 0; i < N; i++) for (const o of flow(i)) if (o.tab && !o.tab.merged) {
    const t = o.tab; let j = i, cur = t;
    while (j + 1 < N) {
      const rest = flow(j).slice(flow(j).findIndex(q => q.tab === cur) + 1).filter(q => q.t || q.tab || q.fig); if (rest.some(q => !(q.t && q.z < bodyZ * 0.92)) || rest.length > 4) break;
      const nx = flow(j + 1).find(q => q.t || q.tab || q.fig); if (!nx || !nx.tab || nx.tab.cols !== t.cols) break;
      const u = nx.tab; if (Math.abs(u.box.x - cur.box.x) > 14 || Math.abs(u.box.w - cur.box.w) > 0.12 * cur.box.w + 10) break;
      const g0 = toGrid(t), gu = toGrid(u); let hr = Math.max(1, headerRows(g0)), drop = 0; while (drop < Math.min(hr, gu.length) && norm(gu[drop].join('|')) === norm(g0[drop].join('|'))) drop++;
      for (const c of u.cells) if (c.r >= drop) t.cells.push({ ...c, r: c.r - drop + t.rows }); t.rows += u.rows - drop; t.parts.push({ page: j + 2, ...rr(u.box) }); u.merged = 1; t.conf = Math.min(t.conf, u.conf); cur = u; j++;
    }
    tabs.push(t);
  }

  /* paragraphs */
  const blocks = []; let para = null; const close = () => { if (para) { blocks.push(para); para = null; } };
  const isHead = (s, full) => { const t = s.t.trim(); if (t.length < 2 || t.length > 140 || CAP.test(t) && /[:.]/.test(t.slice(0, 14)) || !/\p{L}{2}/u.test(t)) return 0; if (s.m > 0.3) return 0; if (/^["“'‘(]/.test(t) && t.length > 60) return 0; const big = s.z / bodyZ; if (/^\[\d+\]/.test(t)) return 0; if (big >= 1.14 && !(big < 1.35 && /[a-zçğıöşü]\.$/.test(t) && wc(t) > 5)) return big; if (/[.;,:]$/.test(t) && !HEADNUM.test(t)) return 0; if (HEADNUM.test(t) && (s.b || big > 1.04 || /^(?:bölüm|chapter|kısım|part)\s/i.test(t)) && t.length < 100) return 1.1; if (s.b && full && t.length < 90 && wc(t) <= 12) return 1.05; return 0; };
  let refZ = 0;
  pages.forEach((p, i) => {
    const order = p.order; const lines = []; // merge same-line segments
    for (const o of order) { if (o.t === undefined) { lines.push(o); continue; } const L = lines[lines.length - 1]; if (L && L.segs && Math.abs(L.base - o.base) < 0.35 * o.z && o.x > L.x + L.w - 2) { L.segs.push(o); Object.assign(L, rectOf([L, o])); L.b = L.b && o.b; L.m = Math.max(L.m, o.m); L.t += ' ' + o.t; } else lines.push({ segs: [o], x: o.x, y: o.y, w: o.w, h: o.h, base: o.base, z: o.z, b: o.b, m: o.m, t: o.t }); }
    const txt = lines.filter(l => l.segs), leftM = Math.min(...txt.map(l => l.x), 1e9);
    lines.forEach((l, k) => {
      if (!l.segs) { close(); if (l.tab && !l.tab.merged) blocks.push({ k: 'tab', page: i + 1, tab: l.tab, t: '' }); if (l.fig) blocks.push({ k: 'fig', page: i + 1, fig: l.fig, t: '' }); return; }
      const t = l.t.trim(); if (!t) return; const prev = lines[k - 1], nxt = lines[k + 1];
      const isMath = l.m > 0.25 && t.length < 160 && wc(t.replace(/\b[a-z]\b/gi, '')) <= 7 || (/[=≈≤≥∑∫√∏∂]/.test(t) && t.length < 90 && wc(t) <= 14 && !/[.!?]$/.test(t) && (l.x > leftM + 24) && (t.match(/[=+*/^∑∫√∏∂≤≥()]/g) || []).length >= 2);
      const foot = l.z < bodyZ * 0.93 && l.y > p.h * 0.5 && /^(?:\d{1,3}|[*†‡])\s*[.)]?\s*\S/.test(t) && !order.slice(order.indexOf(l.segs[0])).some(q => q.t && q.z >= bodyZ * 0.97 && q.t.length > 30 && q.x < l.x + l.w && q.x + q.w > l.x);
      const cont = para && para.k === 'fn' && l.z < bodyZ * 0.93 && Math.abs(l.z - para.z) < 0.6 && !foot;
      const cap = CAP.test(t) && (l.segs[0].items[0].b || /^[^\s]+\s*[\dA-Z]+(?:[.\-]\d+)*\s*[:.–\-—|]/u.test(t) || (prev && !prev.segs) || (nxt && !nxt.segs));
      const nearAbove = prev && prev.segs ? l.base - prev.base : 1e9, nearBelow = nxt && nxt.segs ? nxt.base - l.base : 1e9;
      let hd = !isMath && !cap && !foot ? isHead(l, nearAbove > 1.35 * l.z || nearBelow > 1.35 * l.z || !prev) : 0;
      if (hd && refZ && l.z < refZ * 0.97) hd = 0; else if (hd) refZ = REFH.test(t.replace(/^\d+\.?\s*/, '')) ? l.z : 0;
      if (isMath) { if (para && para.k === 'eq' && l.y - (para.last.y + para.last.h) < l.z * 1.3 && para.page === i + 1) { add(para, l, i + 1, ' '); return; } close(); para = mk('eq', l, i + 1); return; }
      if (para && para.k === 'eq' && l.t.length < 12 && l.y - (para.last.y + para.last.h) < l.z * 0.9 && para.page === i + 1) { add(para, l, i + 1, ' '); return; }
      if (hd) { if (para && para.k === 'h' && Math.abs(para.z - l.z) < 0.6 && para.page === i + 1 && l.base - para.base < 1.7 * l.z && !HEADNUM.test(t)) { add(para, l, i + 1, ' '); return; } close(); para = mk('h', l, i + 1); para.big = hd; return; }
      if (foot) { close(); para = mk('fn', l, i + 1); return; }
      if (cont) { add(para, l, i + 1); return; }
      if (cap) { close(); para = mk('cap', l, i + 1); return; }
      const bul = BUL.test(t);
      if (para && (para.k === 'p' || para.k === 'li' || para.k === 'cap')) {
        const samePage = para.page1 === i + 1, gap = samePage ? l.base - para.base : 0, zok = Math.abs(l.z - para.z) < 0.8;
        const ended = /[.!?:…]["'”’)]?$/.test(para.t), colJump = samePage && gap < 0;
        const lim = Math.max(1.75 * l.z, para.lead ? para.lead * 1.28 : 0);
        if (zok && !bul && samePage && !colJump && gap <= lim && !(ended && l.x > para.x + l.z * 0.9 && para.k === 'p') && !(ended && para.last.x + para.last.w < para.right - l.z * 5 && para.n > 1)) { if (!para.lead && gap > 0) para.lead = gap; add(para, l, i + 1); return; }
        if (zok && !bul && para.k !== 'cap' && (colJump || !samePage) && !ended && /^[\p{Ll}\d(]/u.test(t)) { add(para, l, i + 1); return; }
      }
      // a paragraph can resume after a footnote or a figure at the foot of the page
      if (!bul && /^\p{Ll}/u.test(t)) { let q = null; for (let z = blocks.length - 1; z >= 0 && z > blocks.length - 7; z--) { const B = blocks[z]; if (B.k === 'fn' || B.k === 'fig' || B.k === 'tab' || B.k === 'cap') continue; q = B; break; } const cand2 = para && para.k === 'fn' ? q : (!para ? q : null); if (cand2 && (cand2.k === 'p' || cand2.k === 'li') && !/[.!?:]$/.test(cand2.t) && Math.abs(cand2.z - l.z) < 0.8 && i + 1 - cand2.page1 <= 1) { close(); blocks.splice(blocks.indexOf(cand2), 1); para = cand2; add(para, l, i + 1); return; } }
      close(); para = mk(bul ? 'li' : 'p', l, i + 1);
    });
    if (para && para.k !== 'p' && para.k !== 'li') close();
  });
  close();
  function mk(k, l, page) { const b = { k, t: '', map: [], page, page1: page, z: l.z, b: l.b, x: l.x, right: 0, n: 0, m: l.m }; add(b, l, page); return b; }
  function add(b, l, page, sep) {
    let t = l.t.trim(); if (b.t) { if (/\p{L}-$/u.test(b.t) && /^\p{Ll}/u.test(t) && b.k !== 'eq') b.t = b.t.slice(0, -1); else if (!/\u00ad$/.test(b.t)) b.t += sep || ' '; }
    for (const s of l.segs) { const o = b.t.length; b.map.push({ o, l: s.t.length, s, page }); b.t += s.t + (s !== l.segs[l.segs.length - 1] ? ' ' : ''); }
    b.base = l.base; b.last = { x: l.x, y: l.y, w: l.w, h: l.h }; b.right = Math.max(b.right, l.x + l.w); b.page1 = page; b.n++;
  }

  /* captions meet their tables and figures */
  blocks.forEach((b, i) => { if (b.k !== 'cap') return; const m = b.t.match(CAP), isT = !!m[1]; const pick = [i + 1, i - 1, i + 2, i - 2].map(j => blocks[j]).filter(q => q && (q.k === 'tab' || q.k === 'fig') && Math.abs(q.page - b.page) <= 1); const q = isT ? pick.find(x => x.k === 'tab' && !x.tab.cap) || pick.find(x => x.k === 'fig' && !x.fig.cap) : pick.find(x => x.k === 'fig' && !x.fig.cap) || (blocks[i + 1]?.k === 'tab' && !blocks[i + 1].tab.cap ? null : null); if (q) (q.tab || q.fig).cap = b.t; else if (!isT) b.orphan = 1; });
  // a caption without a recognised drawing: keep the area above it as a figure
  for (const b of blocks.filter(b => b.orphan)) { const p = pages[b.page - 1], y1 = b.map[0].s.y; const up = p.order.filter(o => o !== b.map[0].s && o.y + o.h <= y1 + 1 && !(o.t !== undefined && o.t.length < 30)); const y0 = Math.max(p.h * 0.05, ...up.map(o => o.y + o.h)); if (y1 - y0 > 60) { const f = { x: p.w * 0.08, y: y0 + 2, w: p.w * 0.84, h: y1 - y0 - 4, src: 'area', cap: b.t }; p.figs.push(f); blocks.splice(blocks.indexOf(b), 0, { k: 'fig', page: b.page, fig: f, t: '' }); } }
  blocks.forEach((b, i) => { if (b.k === 'tab' && !b.tab.cap) { const q = blocks[i - 1]; if (q && (q.k === 'h' || q.k === 'p') && q.page === b.page && q.t.length < 110 && !/[.!?]$/.test(q.t)) b.tab.near = q.t; } });

  /* structure */
  const { secs, tocPages, src } = structure(blocks, pages, meta, N, bodyZ, labels, lang);
  let si = -1; const secAt = bi => { while (si + 1 < secs.length && secs[si + 1].bi <= bi) si++; return Math.max(0, si); };

  /* atoms */
  const atoms = []; const outTabs = [], outFigs = []; let refs = false;
  const push = a => { a.n = atoms.length + 1; atoms.push(a); return a; };
  for (const [bi, b] of blocks.entries()) {
    const sec = secAt(bi);
    if (b.k === 'tab') { const t = b.tab, g = toGrid(t), title = t.cap || t.near || ''; const a = push({ page: b.page, type: 'table', imp: 2, sec, text: (title ? title + '\n' : '') + g.map(r => '| ' + r.join(' | ') + ' |').join('\n'), box: t.parts.map(q => [q.page, q.x, q.y, q.w, q.h]) }); outTabs.push({ n: outTabs.length + 1, page: b.page, page2: t.parts[t.parts.length - 1].page, title, atom: a.n, rows: t.rows, cols: t.cols, cells: t.cells, head: headerRows(g), conf: t.conf, how: t.how, parts: t.parts, sec }); continue; }
    if (b.k === 'fig') { const f = b.fig, a = push({ page: b.page, type: 'figure', imp: 2, sec, text: (f.cap || '') + (f.labels?.length ? '\n[' + f.labels.join(' · ') + ']' : ''), box: [[b.page, R(f.x), R(f.y), R(f.w), R(f.h)]] }); outFigs.push({ n: outFigs.length + 1, page: b.page, box: [R(f.x), R(f.y), R(f.w), R(f.h)], cap: f.cap || '', src: f.src, atom: a.n, sec }); continue; }
    const toc = tocPages.has(b.page); if (b.k === 'h') { refs = REFH.test(b.t.trim().replace(/^\d+\.?\s*/, '')); push({ page: b.page, type: 'heading', imp: 0, sec, text: b.t, box: rects(b, 0, b.t.length) }); continue; }
    if (b.k === 'eq') { push({ page: b.page, type: 'formula', imp: 2, sec, text: b.t, box: mergeBox(rects(b, 0, b.t.length)) }); continue; }
    if (b.k === 'cap') { push({ page: b.page, type: 'caption', imp: 0, sec, text: b.t, box: rects(b, 0, b.t.length) }); continue; }
    for (const s of sentences(b.t)) {
      const t = b.t.slice(s.a, s.b).trim().replace(/^[•◦▪■●○‣➢✓·]\s+/, ''); if (t.length < 3 || !/[\p{L}\d]/u.test(t)) continue;
      const nums = findNumbers(t, style); if (b.k === 'fn' && nums[0] && nums[0].i === 0 && nums[0].kind === 'count' && nums[0].value < 400) nums[0].hidden = 1; const real = nums.filter(x => !x.hidden), n = wc(t);
      let type = refs || /^\[\d+\]\s/.test(t) ? 'reference' : b.k === 'fn' ? 'footnote' : /^["“«‘].{25,}["”»’]\.?$/.test(t) ? 'quotation' : DEF.test(t) ? 'definition' : EXA.test(t) ? 'example' : b.k === 'li' && /^\s*\(?\d/.test(b.t) && INS.test(t) ? 'instruction' : INS.test(t) && n < 40 ? 'instruction' : real.length ? 'number' : 'claim';
      let imp = toc || type === 'reference' ? 0 : n < 3 && !real.length ? 0 : real.length || type === 'definition' || type === 'footnote' || CON.test(t) ? 2 : 1;
      const a = push({ page: pageAt(b, s.a), type, imp, sec, text: t, box: rects(b, s.a, s.b) }); if (toc) a.toc = 1; a.nums = nums;
    }
  }
  /* numbers */
  const nums = [];
  for (const a of atoms) { if (!a.nums) continue; for (const x of a.nums) { const lab = labelOf(a.text, x); nums.push({ n: nums.length + 1, atom: a.n, page: a.page, raw: x.raw, value: x.value, unit: x.unit, cur: x.cur, kind: x.kind, hidden: x.hidden || (a.toc || a.type === 'reference' ? 1 : 0), label: lab, i: x.i, sec: a.sec }); } delete a.nums; }
  for (const t of outTabs) for (const x of tableNumbers(t, style)) nums.push({ n: nums.length + 1, page: t.parts.length > 1 ? partPage(t, x.r) : t.page, sec: t.sec, atom: t.atom, hidden: 0, tab: t.n, ...x });
  const { checks, links } = localChecks({ atoms, nums, tabs: outTabs, style });
  /* page text for search */
  const ptext = pages.map(() => []); for (const a of atoms) { const seen = new Set(a.box.map(b => b[0])); for (const p of seen.size ? seen : [a.page]) ptext[p - 1].push(a.text); } hf.forEach((h, i) => ptext[i].push(...h));
  secs.forEach((s, i) => { const own = atoms.filter(a => a.sec === i); s.n = i; s.a1 = own[0]?.n || 0; s.a2 = own[own.length - 1]?.n || 0; });
  const chars = atoms.reduce((s, a) => s + a.text.length, 0);
  return { lang, style, atoms, secs, structSrc: src, tabs: outTabs, figs: outFigs, nums, checks, links, labels, ptext: ptext.map(p => p.join('\n')), words: atoms.reduce((s, a) => s + wc(a.text), 0), chars };
}
const rr = b => ({ x: R(b.x), y: R(b.y), w: R(b.w), h: R(b.h) });
const partPage = (t, r) => { let acc = 0; for (const p of t.parts) { acc += t.rows / t.parts.length; if (r < acc) return p.page; } return t.page2; };
function pageAt(b, a) { let p = b.page; for (const m of b.map) if (m.o <= a) p = m.page; return p; }
function xAt(s, c) { const at = s.at; let i = 0; while (i + 1 < at.length && at[i + 1] <= c) i++; const it = s.items[i], k = Math.min(1, Math.max(0, (c - at[i]) / (it.s.length || 1))); return it.x + it.w * k; }
function rects(b, a, z) { const o = []; for (const m of b.map) { const s0 = Math.max(a, m.o), s1 = Math.min(z, m.o + m.l); if (s1 <= s0) continue; const x0 = xAt(m.s, s0 - m.o), x1 = s1 >= m.o + m.l ? m.s.x + m.s.w : xAt(m.s, s1 - m.o); o.push([m.page, R(x0), R(m.s.y - m.s.z * 0.08), Math.max(2, R(x1 - x0)), R(m.s.h * 1.18)]); } return o; }
function mergeBox(rs) { const g = {}; for (const r of rs) { const q = g[r[0]]; if (!q) g[r[0]] = r.slice(); else { const x1 = Math.max(q[1] + q[3], r[1] + r[3]), y1 = Math.max(q[2] + q[4], r[2] + r[4]); q[1] = Math.min(q[1], r[1]); q[2] = Math.min(q[2], r[2]); q[3] = x1 - q[1]; q[4] = y1 - q[2]; } } return Object.values(g); }
const STOP = new Set('ve ile bir bu şu o da de için olarak olan the a an of to in on at by for from and or is was were are be been has have had with that this it its as than'.split(' '));
export function labelOf(text, x) { const before = text.slice(0, x.i).split(/[;:()]|,\s|\.\s/).pop(), after = text.slice(x.i + x.raw.length).split(/[;:()]|,\s|\.(?:\s|$)/)[0]; let w = words(before).slice(-7); while (w.length && STOP.has(fold(w[0]))) w.shift(); let l = w.join(' '); if (w.filter(q => !STOP.has(fold(q))).length < 2) l = (l + ' … ' + words(after).slice(0, 5).join(' ')).trim(); return l.replace(/^…\s*/, ''); }

function structure(blocks, pages, meta, N, bodyZ, labels, lang) {
  const tocPages = new Set(); const L = (t, e) => lang === 'tr' ? t : e;
  // table of contents pages: many lines that end in a page number after dots or a wide gap
  const toc = []; pages.slice(0, 40).forEach((p, i) => { const got = []; const rows = {}; for (const s of p.order) if (s.t) { const k = Math.round(s.base / 3); (rows[k] = rows[k] || []).push(s); } for (const r of Object.values(rows)) { const t = r.sort((a, b) => a.x - b.x).map(s => s.t).join('  '); const m = t.match(/^(.{3,120}?)(?:\s?[.·…_]{3,}\s?|\s{2,})\s*(\d{1,4})$/); if (m) got.push({ t: m[1].replace(/[\s.·…]+$/, ''), pg: m[2], x: r[0].x }); } if (got.length >= 4 && got.every((g, j) => !j || +g.pg >= +got[j - 1].pg - 1)) { tocPages.add(i + 1); toc.push(...got); } });
  for (const p of pages.slice(0, 40)) for (const t of p.tables) { const g = toGrid(t); if (g.length >= 4 && g.filter(r => /[.·…]{4,}/.test(r.join(''))).length > g.length * 0.6) tocPages.add(p.n); }
  let secs = [], src = '';
  const first = {}; for (const b of blocks) if (b.map) { const k = norm(b.t).slice(0, 80); if (k && !tocPages.has(b.page) && !first[k]) first[k] = b; }
  if (meta.outline && meta.outline.length >= 2) { src = 'bookmarks'; secs = meta.outline.map(o => ({ title: o.title, level: o.level, p1: o.page || 1, y: o.y ?? 0 })); const hs = new Map(); for (const b of blocks) if (b.k === 'h') { const k = b.page + '|' + norm(b.t); if (!hs.has(k)) hs.set(k, b); } for (const s of secs) { const b = hs.get(s.p1 + '|' + norm(s.title)); if (b) { s.y = b.map[0].s.y; s.b = b; } } }
  else if (toc.length >= 4) {
    src = 'toc'; const xs = [...new Set(toc.map(t => Math.round(t.x / 6)))].sort((a, b) => a - b); const byLab = {}; labels.forEach((l, i) => { if (l && !byLab[l]) byLab[l] = i + 1; });
    for (const t of toc) { const b = first[norm(t.t).slice(0, 80)]; const pg = b ? b.page : byLab[t.pg]; if (!pg) continue; const d = t.t.match(/^(\d+(?:\.\d+)*)/); secs.push({ title: t.t, level: d ? d[1].split('.').length : Math.min(4, xs.indexOf(Math.round(t.x / 6)) + 1), p1: pg, y: b ? b.map[0].s.y : 0, b }); }
    if (secs.length < 3) secs = [];
  }
  if (!secs.length) {
    const hs = blocks.filter(b => b.k === 'h' && !tocPages.has(b.page)); const lim = Math.max(400, N * 6);
    if (hs.length && hs.length < lim) { src = 'headings'; const zs = [...new Set(hs.map(h => Math.round(h.z * 2) / 2))].sort((a, b) => b - a); secs = hs.map(h => { const m = h.t.match(/^(\d+(?:\.\d+)*)\.?\s/); const big = /^(?:bölüm|chapter|kısım|part)\s/i.test(h.t); return { title: h.t, level: m ? m[1].split('.').length : big ? 1 : Math.min(4, zs.indexOf(Math.round(h.z * 2) / 2) + 1), p1: h.page, y: h.map[0].s.y, b: h }; });
      // title page heading alone at the very top becomes the document title, not a parent
    }
  }
  const top = b => b.map ? b.map[0].s.y : (b.tab ? b.tab.box.y : b.fig.y), at = new Map(blocks.map((b, i) => [b, i]));
  for (const s of secs) { s.bi = s.b ? at.get(s.b) : blocks.findIndex(b => b.page > s.p1 || (b.page === s.p1 && top(b) >= s.y - 3)); if (s.bi == null || s.bi < 0) s.bi = blocks.length; delete s.b; }
  secs = secs.filter(s => s.p1 >= 1 && s.p1 <= N).sort((a, b) => a.bi - b.bi || a.p1 - b.p1);
  if (!secs.length) { src = 'pages'; const step = N > 60 ? 10 : N > 12 ? 5 : Math.max(1, N); for (let p = 1; p <= N; p += step) secs.push({ title: step === 1 || N === 1 ? L('Sayfa ', 'Page ') + p : L('Sayfa ', 'Pages ') + p + '–' + Math.min(N, p + step - 1), level: 1, p1: p, y: 0, bi: Math.max(0, blocks.findIndex(b => b.page >= p)) }); }
  if (secs[0].p1 > 1 || secs[0].bi > 2 && secs[0].y > pages[0].h * 0.35) secs.unshift({ title: L('Giriş sayfaları', 'Front pages'), level: 1, p1: 1, y: -1, auto: 1, bi: -1 });
  const min = Math.min(...secs.map(s => s.level)); let prev = 0; for (const s of secs) { s.level = Math.max(1, Math.min(s.level - min + 1, prev + 1)); prev = s.level; }
  secs.forEach((s, i) => { let j = i + 1; while (j < secs.length && secs[j].level > s.level) j++; s.p2 = j < secs.length ? Math.max(s.p1, secs[j].p1 - (secs[j].y < 140 ? 1 : 0)) : N; });
  return { secs, tocPages, src };
}
