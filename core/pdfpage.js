// Reads one PDF.js page into plain data: text items with fonts, ruling lines, image boxes. Works in any worker.
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const app = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const r1 = v => Math.round(v * 10) / 10;
const MATHF = /CMMI|CMSY|CMEX|MSAM|MSBM|Symbol|Math|Euler|STIX|Asana|MTMI|MTSY|MTEX/i;

export async function readPage(page, OPS, n) {
  const vp = page.getViewport({ scale: 1 }), V = vp.transform;
  const ops = await page.getOperatorList();
  const tc = await page.getTextContent({ includeMarkedContent: false });
  const fonts = {};
  for (const f of new Set(tc.items.map(i => i.fontName))) {
    let name = '', o = null; try { if (page.commonObjs.has(f)) { o = page.commonObjs.get(f); name = o.name || ''; } } catch { /* font not resolved */ }
    fonts[f] = { name, bold: !!(o && (o.bold || o.black)) || /bold|black|heavy|semibold|demi/i.test(name), ital: !!(o && o.italic) || /ital|obli/i.test(name), math: MATHF.test(name) };
  }
  const items = []; let bad = 0, chars = 0;
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) continue;
    const m = mul(V, it.transform), size = Math.hypot(m[2], m[3]) || Math.hypot(m[0], m[1]) || 1, ang = Math.abs(Math.atan2(m[1], m[0]));
    const f = fonts[it.fontName] || {}; const rot = ang > 0.1;
    const s = it.str.normalize('NFC'); for (const c of s) { chars++; if (c === '\ufffd' || (c >= '\ue000' && c <= '\uf8ff') || c < ' ') bad++; }
    const w = it.width * vp.scale;
    if (rot) items.push({ s, x: r1(m[4] - size), y: r1(m[5] - (m[1] < 0 ? w : 0)), w: r1(size), h: r1(w), z: r1(size), rot: 1 });
    else items.push({ s, x: r1(m[4]), y: r1(m[5] - size * 0.8), w: r1(w), h: r1(size), z: r1(size), b: f.bold ? 1 : 0, i: f.ital ? 1 : 0, m: f.math ? 1 : 0 });
  }
  const H = [], VL = [], imgs = [], paths = [];
  let ctm = V.slice(); const st = [];
  const seg = (x0, y0, x1, y1) => { const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0); if (dy <= 1.5 && dx > 6) H.push([Math.min(x0, x1), (y0 + y1) / 2, Math.max(x0, x1)]); else if (dx <= 1.5 && dy > 4) VL.push([(x0 + x1) / 2, Math.min(y0, y1), Math.max(y0, y1)]); };
  const imageBox = () => { const p = [app(ctm, 0, 0), app(ctm, 1, 0), app(ctm, 0, 1), app(ctm, 1, 1)], xs = p.map(q => q[0]), ys = p.map(q => q[1]); const x = Math.min(...xs), y = Math.min(...ys); return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]; };
  for (let i = 0; i < ops.fnArray.length; i++) {
    const f = ops.fnArray[i], a = ops.argsArray[i];
    if (f === OPS.save) st.push(ctm); else if (f === OPS.restore) ctm = st.pop() || V.slice();
    else if (f === OPS.transform) ctm = mul(ctm, a);
    else if (f === OPS.paintFormXObjectBegin) { st.push(ctm); if (a[0]) ctm = mul(ctm, a[0]); } else if (f === OPS.paintFormXObjectEnd) ctm = st.pop() || V.slice();
    else if (f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject || f === OPS.paintImageMaskXObject || f === OPS.paintImageXObjectRepeat) imgs.push(imageBox().map(r1));
    else if (f === OPS.constructPath && a[0] !== OPS.endPath && a[1] && a[1][0]) {
      const d = a[1][0], L = d.length; let k = 0, cx = 0, cy = 0, sx = 0, sy = 0; const pts = []; let curve = false;
      const segs = [];
      while (k < L) { const o = d[k++]; if (o === 0) { [cx, cy] = app(ctm, d[k], d[k + 1]); sx = cx; sy = cy; k += 2; pts.push([cx, cy]); } else if (o === 1) { const [x, y] = app(ctm, d[k], d[k + 1]); segs.push([cx, cy, x, y]); cx = x; cy = y; k += 2; pts.push([x, y]); } else if (o === 2) { [cx, cy] = app(ctm, d[k + 4], d[k + 5]); k += 6; curve = true; pts.push([cx, cy]); } else if (o === 3) { [cx, cy] = app(ctm, d[k + 2], d[k + 3]); k += 4; curve = true; pts.push([cx, cy]); } else if (o === 4) { segs.push([cx, cy, sx, sy]); cx = sx; cy = sy; } else break; }
      if (!pts.length) continue;
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
      const stroke = a[0] === OPS.stroke || a[0] === OPS.closeStroke || a[0] === OPS.fillStroke || a[0] === OPS.eoFillStroke || a[0] === OPS.closeFillStroke;
      if (!curve && !stroke) { if (h <= 2.2 && w > 6) H.push([x0, y0 + h / 2, x0 + w]); else if (w <= 2.2 && h > 4) VL.push([x0 + w / 2, y0, y0 + h]); else if (w > 12 && h > 5) paths.push([x0, y0, w, h, 1].map(r1)); }
      else if (!curve) { for (const s of segs) seg(...s); if (segs.some(s => Math.abs(s[0] - s[2]) > 1.5 && Math.abs(s[1] - s[3]) > 1.5)) paths.push([x0, y0, w, h, 2].map(r1)); }
      else paths.push([x0, y0, w, h, 3].map(r1));
    }
  }
  page.cleanup();
  const area = vp.width * vp.height, imgArea = imgs.reduce((s, b) => s + Math.min(b[2], vp.width) * Math.min(b[3], vp.height), 0) / area;
  const useful = chars - bad;
  const kind = useful < 25 && imgArea > 0.25 ? 'scan' : bad > chars * 0.3 && chars > 40 ? 'scan' : imgArea > 0.6 && useful < 400 ? 'mixed' : useful < 3 && !imgs.length && !paths.length && H.length + VL.length < 3 ? 'blank' : 'digital';
  return { n, w: r1(vp.width), h: r1(vp.height), rot: vp.rotation, items, H: dedupe(H), V: dedupe(VL), imgs, paths: paths.length > 4000 ? paths.slice(0, 4000) : paths, kind, conf: null };
}
function dedupe(a) { const s = new Set(), o = []; for (const l of a) { const k = l.map(v => Math.round(v)).join(); if (!s.has(k)) { s.add(k); o.push(l.map(r1)); } } return o.length > 6000 ? o.slice(0, 6000) : o; }
