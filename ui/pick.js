// Choosing text on the pages, letter by letter: mouse, finger, handles at both ends, highlighter pen, correcting an existing highlight.
import { h, L, S, emit, db, icon } from './lib.js'; import { get } from './store.js'; import { A } from './app.js'; import { drawn, place, lines, ocrLines, caret, wordAt, sentenceAt, between, tidy, bars, textOf, flat, before } from '../core/glyphs.js'; import { fold } from '../core/text.js';
const mc = () => (mc.x ||= document.createElement('canvas').getContext('2d')); const wid = t => { const c = mc(); c.font = '100px Roboto'; return c.measureText(t).width || 1; };
const key = p => [p.n, p.i, p.o]; const less = (a, b) => a.n < b.n || (a.n === b.n && before(a, b));

/** Lines and letters of a page that has just been drawn. */
export async function geo(pg, lib, P, cv) {
  const vp = pg.getViewport({ scale: 1 }), W = vp.width; if (P?.meta?.lines) { const x = cv?.getContext('2d'), k = cv ? cv.width / W : 1; return ocrLines(P.meta.lines, W, wid, x && ((a, b, w, hh) => inkGaps(x, k, a, b, w, hh))); }
  const tc = await pg.getTextContent({ disableNormalization: true }); let ops = null; try { ops = [...(pg._intentStates?.values() || [])].find(s => s.operatorList?.lastChunk)?.operatorList; } catch { /* asked for below */ } ops ||= await pg.getOperatorList(); const font = k => { try { return pg.commonObjs.has(k) ? pg.commonObjs.get(k) : null; } catch { return null; } };
  return lines(place(tc, drawn(ops, lib.OPS, font, vp.transform), vp.transform, wid).items, W);
}
/** Empty strips between the words of a scanned line. */
function inkGaps(x, k, a, b, w, hh) { const X = Math.max(0, Math.floor(a * k)), Y = Math.max(0, Math.floor(b * k)), n = Math.ceil(w * k), m = Math.ceil(hh * k); if (n < 8 || m < 4) return null; let D; try { D = x.getImageData(X, Y, n, m).data; } catch { return null; } const lum = new Uint8Array(n * m), H = new Uint32Array(256); for (let i = 0; i < n * m; i++) { const v = (D[i * 4] * 3 + D[i * 4 + 1] * 6 + D[i * 4 + 2]) / 10 | 0; lum[i] = v; H[v]++; } let s = 0, lo = 0, hi = 255; for (; lo < 255 && s < n * m * 0.03; lo++) s += H[lo]; s = 0; for (; hi > 0 && s < n * m * 0.3; hi--) s += H[hi]; if (hi - lo < 50) return null; const th = (lo + hi) / 2, col = []; for (let i = 0; i < n; i++) { let c = 0; for (let j = 0; j < m; j++) if (lum[j * n + i] < th) c++; col.push(c > Math.max(0, m * 0.04)); } const f = col.indexOf(true), l = col.lastIndexOf(true); if (f < 0) return null; const g = []; for (let i = f; i <= l;) { if (col[i]) { i++; continue; } let e = i; while (e <= l && !col[e]) e++; g.push([a + i / k, a + e / k]); i = e; } return { x0: a + f / k, x1: a + (l + 1) / k, gaps: g }; }
/** The text itself, unseen, for screen readers and searching tools. */
export function layer(Ls, k) { const f = h('div.textLayer'); for (const l of Ls) { if (l.v) continue; const z = l.z * k * 0.92; f.append(h('span', { 'data-i': l.i, style: { left: l.x * k + 'px', top: l.y * k + 'px', fontSize: z + 'px', transform: `scaleX(${l.w * k / (wid(l.t) * z / 100)})` } }, l.t)); } return f; }
/** Places of a searched text on a page: one list of bars per hit. */
export function search(Ls, F) { let s = ''; const m = []; Ls.forEach((l, k) => { const p = Ls[k - 1]; if (p) { if (p.c === l.c && /\p{L}[-\u00AD]$/u.test(p.t) && /^\p{Ll}/u.test(l.t)) { s = s.slice(0, -1); m.pop(); } else { s += ' '; m.push(null); } } for (let i = 0; i < l.t.length; i++) for (const c of fold(l.t[i])) { if (/\s/.test(c)) { if (s.endsWith(' ')) continue; s += ' '; } else s += c; m.push([l, i]); } }); const out = []; let i = -1; while ((i = s.indexOf(F, i + 1)) >= 0) { const R = []; for (const q of m.slice(i, i + F.length)) { if (!q) continue; const e = R[R.length - 1]; if (e && e[0] === q[0]) e[2] = q[1] + 1; else R.push([q[0], q[1], q[1] + 1]); } out.push(bars(R)); } return out; }

export class Pick {
  constructor(R) {
    this.R = R; this.sel = null; this.ed = null; this.d = null; const s = R.sc; this.mv = e => this.move(e); this.up = e => this.end(e);
    s.addEventListener('mousedown', e => this.down(e)); s.addEventListener('touchstart', e => this.tstart(e), { passive: true }); s.addEventListener('touchmove', e => this.tmove(e), { passive: false }); s.addEventListener('touchend', e => this.tend(e), { passive: false }); s.addEventListener('touchcancel', () => this.cancel()); s.addEventListener('contextmenu', e => { if (!e.target.closest('.pgv') || e.target.closest('a,button')) return; e.preventDefault(); if (this.sel && !this.touch) this.R.o.onselect?.(this.obj({ x: e.clientX, y: e.clientY })); });
    document.addEventListener('copy', e => { if (!this.sel || !getSelection().isCollapsed || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return; e.clipboardData.setData('text/plain', this.obj().copy); e.preventDefault(); });
    addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.scr,.menu') || e.target.closest?.('input,textarea,[contenteditable],.aip,.nwin')) return; if (this.sel || this.ed) { this.clear(); R.o.onselect?.(null); } else if (this.pen) this.setPen(null); });
  }
  get busy() { return !!this.d; }
  L(n) { return this.R.geos.get(n); }
  /** Where a point of the window lies: page and place on it in page units, whatever the rotation. */
  at(cx, cy, n0) { let n = n0, el = n && this.R.pv.get(n)?.el; if (!el) { let bd = 1e9; for (const [k, v] of this.R.pv) { if (!this.L(k)) continue; const b = v.el.getBoundingClientRect(), d = Math.max(b.top - cy, 0, cy - b.bottom) + Math.max(b.left - cx, 0, cx - b.right); if (d < bd) { bd = d; n = k; el = v.el; } } } if (!el || !this.L(n)) return null; const b = el.getBoundingClientRect(), fx = (cx - b.left) / b.width, fy = (cy - b.top) / b.height, r = this.R.rot, [W, H] = this.R.sizes[n - 1]; const [x, y] = r === 90 ? [fy, 1 - fx] : r === 180 ? [1 - fx, 1 - fy] : r === 270 ? [1 - fy, fx] : [fx, fy]; return { n, x: x * W, y: y * H }; }
  caret(p) { const c = p && caret(this.L(p.n), p.x, p.y); return c ? { n: p.n, i: c.i, o: c.o, d: c.d } : null; }

  /* ---- mouse ---- */
  down(e) {
    if (e.button !== 0 || this.R.draw) return; const k = e.target.closest('.knob'); if (k) { e.preventDefault(); this.grab(k, e.clientX, e.clientY); this.listen(); return; } if (!e.target.closest('.pgv') || e.target.closest('a,button')) { if (e.target === this.R.sc || e.target === this.R.inner) this.drop(); return; } e.preventDefault(); this.R.sc.focus({ preventScroll: true });
    const p = this.at(e.clientX, e.clientY), c = this.caret(p); if (e.shiftKey && this.sel && c) { this.d = { m: 'c', a: this.sel.a, x: e.clientX, y: e.clientY, on: 1 }; this.to(c); this.listen(); return; } const was = this.sel && this.inSel(e.clientX, e.clientY), n = e.detail; if (!(was && n < 2)) this.drop(); this.start(c, n === 2 ? 'w' : n > 2 ? 's' : 'c', e.clientX, e.clientY, was); this.listen();
  }
  listen() { addEventListener('mousemove', this.mv); addEventListener('mouseup', this.up); }
  start(c, m, x, y, was) { this.d = { m, a: c, x, y, was, on: m !== 'c' }; if (c && m !== 'c') { const [a, b] = this.unit(c, m); this.d.u = [a, b]; this.set(a, b); } }
  unit(c, m) { const q = (m === 'w' ? wordAt : sentenceAt)(this.L(c.n), c); return (q || [c, c]).map(z => ({ n: c.n, i: z.i, o: z.o })); }
  move(e) { const d = this.d; if (!d) return; if (e.buttons === 0 && e.type === 'mousemove') { this.end(e); return; } this.track(e.clientX, e.clientY); }
  track(x, y) { const d = this.d; d.cx = x; d.cy = y; if (!d.on) { if (Math.hypot(x - d.x, y - d.y) < 3) return; d.on = 1; if (d.was) this.drop(); } if (!d.raf) d.raf = requestAnimationFrame(() => { d.raf = 0; if (this.d === d) { this.to(this.caret(this.at(d.cx, d.cy + (d.dy || 0), d.pg))); this.edge(d); if (this.touch) this.lens(d.cx, d.cy + (d.dy || 0)); } }); }
  /** Near the upper or lower edge the page moves on. */
  edge(d) { const b = this.R.sc.getBoundingClientRect(), v = d.cy < b.top + 28 ? d.cy - b.top - 28 : d.cy > b.bottom - 28 ? d.cy - b.bottom + 28 : 0; if (!v) return; const t = this.R.sc.scrollTop; this.R.sc.scrollTop = t + Math.max(-26, Math.min(26, v * 0.5)); if (this.R.sc.scrollTop !== t && !d.raf) d.raf = requestAnimationFrame(() => { d.raf = 0; if (this.d === d) { this.to(this.caret(this.at(d.cx, d.cy + (d.dy || 0), d.pg))); this.edge(d); } }); }
  /** Brings the moving end to a place. */
  to(c) {
    const d = this.d; if (!c) return; if (d.ed) { const E = this.ed; if (c.n !== E.m.page) return; E[d.ed] = c; const [a, b] = less(E.a, E.b) ? [E.a, E.b] : [E.b, E.a], R = between(this.L(c.n), a, b); if (R.length) { E.m.data.b = bars(R); E.m.data.q = flat(textOf(R)); this.R.overlay(c.n); } return; } if (d.m === 'c') { if (!d.a) { d.a = c; return; } this.set(d.a, c, !d.k); return; }
    const [a, b] = this.unit(c, d.m), [p, q] = d.u; this.set(less(a, p) ? a : p, less(q, b) ? b : q);
  }
  set(a, b, soft) { if (soft && a.n === b.n) { const [p, q] = tidy(this.L(a.n), a, b); a = { ...a, o: p.o }; b = { ...b, o: q.o }; } const s = this.sel; if (s && '' + key(s.a) === '' + key(a) && '' + key(s.b) === '' + key(b)) return; this.sel = { a, b, r: this.ranges(a, b) }; this.paintAll(); }
  ranges(a, b) { if (!less(a, b)) [a, b] = [b, a]; const o = new Map(); for (let n = a.n; n <= b.n; n++) { const Ls = this.L(n); if (!Ls?.length) continue; const R = between(Ls, n === a.n ? a : { i: 0, o: 0 }, n === b.n ? b : { i: Ls.length - 1, o: Ls[Ls.length - 1].t.length }); if (R.length) o.set(n, R); } return o; }
  end(e) {
    removeEventListener('mousemove', this.mv); removeEventListener('mouseup', this.up); const d = this.d; if (!d) return; if (d.on && d.raf) { cancelAnimationFrame(d.raf); this.to(this.caret(this.at(d.cx, d.cy + (d.dy || 0), d.pg))); } this.d = null; this.lens(); if (d.ed) { this.saveEd(); return; }
    if (!d.on) { if (d.was) { this.R.o.onselect?.(this.obj({ x: e.clientX, y: e.clientY })); return; } const m = this.markAt(e.clientX, e.clientY); if (m) { this.edit(m, { x: e.clientX, y: e.clientY }); return; } this.R.o.onselect?.(null); return; } this.done({ x: e.clientX, y: e.clientY });
  }
  done(at) { if (!this.sel?.r.size) { this.clear(); this.R.o.onselect?.(null); return; } if (this.pen) { const s = this.obj(at), c = this.pen; this.clear(); this.R.markSel(s, c === 'u' ? 'ul' : 'hl', c === 'u' ? 'b' : c); return; } this.paintAll(); this.R.o.onselect?.(this.obj(at)); }
  /** The selection as the rest of the app knows it. */
  obj(at) { const pages = [...this.sel.r.keys()], parts = {}, boxes = {}; let copy = ''; for (const n of pages) { const R = this.sel.r.get(n), t = textOf(R); parts[n] = flat(t); boxes[n] = bars(R); copy += (copy ? '\n' : '') + t; } return { type: 'text', doc: this.R.id, text: flat(copy), copy: copy.replace(/(\p{L})[-\u00AD]\n(?=\p{Ll})/gu, '$1'), page: pages[0], pages, boxes, parts, at: at || { x: innerWidth / 2, y: innerHeight / 2 } }; }
  drop() { if (!this.sel && !this.ed) return; this.clear(); this.R.o.onselect?.(null); }
  clear() { const e = this.ed; this.sel = this.ed = null; this.paintAll(); if (e) this.R.overlay(e.m.page); }
  hit(bs, n, cx, cy, pad = 1) { const p = this.at(cx, cy, n); return p && bs.some(b => p.x >= b[0] - pad && p.x <= b[0] + b[2] + pad && p.y >= b[1] - pad && p.y <= b[1] + b[3] + pad); }
  inSel(x, y) { const p = this.at(x, y); return !!p && this.sel?.r.has(p.n) && this.hit(bars(this.sel.r.get(p.n)), p.n, x, y); }
  markAt(x, y) { const p = this.at(x, y); return p && [...this.R.marks].reverse().find(m => m.page === p.n && ['hl', 'ul'].includes(m.kind) && this.hit(m.data.b || [], p.n, x, y)); }

  /** Left edge of the column a passage stands in: the sign of a note goes there, never on top of words. */
  margin(n, b) { const Ls = this.L(n); if (!Ls?.length || this.R.rot) return b[0]; const c = caret(Ls, b[0] + 1, b[1] + b[3] / 2), l = Ls[c.i], y = l.y + l.h / 2; let x = l.x; for (const q of Ls) if (q.c === l.c || (!q.v && Math.abs(q.y + q.h / 2 - y) < l.h * 0.4 && q.x < x && !Ls.some(z => z.c !== q.c && z.x > q.x + q.w && z.x < l.x && z.x - q.x - q.w > 60))) x = Math.min(x, q.x); return Math.min(x, b[0]); }

  /* ---- an existing highlight: its ends can be pulled ---- */
  edit(m, at) { this.clear(); const b = m.data.b, f = b[0], l = b[b.length - 1], Ls = this.L(m.page); if (!Ls || !f) return; const c = (x, y) => { const q = caret(Ls, x, y); return q && { n: m.page, i: q.i, o: q.o }; }; this.ed = { m, a: c(f[0], f[1] + f[3] / 2), b: c(l[0] + l[2], l[1] + l[3] / 2) }; this.R.overlay(m.page); emit('hlmenu', { m, at }); }
  async saveEd() { const m = this.ed.m; await db('put', 'marks', m); this.R.dotData = null; emit('clips', m.doc); }
  grab(k, x, y) { const r = k.getBoundingClientRect(), e = k.dataset.e, t = this.touch; emit('select', null); const dy = t ? -r.height * 0.5 - 6 : 0; if (this.ed) this.d = { m: 'c', ed: e, k: 1, on: 1, x, y, pg: this.ed.m.page, dy }; else { const [a, b] = less(this.sel.a, this.sel.b) ? [this.sel.a, this.sel.b] : [this.sel.b, this.sel.a]; this.d = { m: 'c', a: e === 'a' ? b : a, k: 1, on: 1, x, y, dy }; } }

  /* ---- finger: hold to choose a word, slide on to extend; the pen marks with a sideways stroke ---- */
  tstart(e) { clearTimeout(this.tm); if (e.touches.length > 1) { if (this.d && !this.d.held) this.d = null; return; } if (this.R.draw) return; const t = e.touches[0], k = e.target.closest?.('.knob'); this.touch = true; if (k) { this.grab(k, t.clientX, t.clientY); this.d.held = 1; return; } if (!e.target.closest?.('.pgv') || e.target.closest('a,button')) return; this.t0 = { x: t.clientX, y: t.clientY }; if (this.pen) return; this.tm = setTimeout(() => { const c = this.caret(this.at(t.clientX, t.clientY)); if (!c || c.d > 24) return; this.drop(); this.start(c, 'w', t.clientX, t.clientY); this.d.held = 1; this.t0 = null; try { navigator.vibrate?.(10); } catch { /* quiet */ } this.lens(t.clientX, t.clientY); }, 360); }
  tmove(e) { const t = e.touches[0]; if (e.touches.length > 1) { clearTimeout(this.tm); return; } if (this.d?.held) { if (e.cancelable) e.preventDefault(); this.track(t.clientX, t.clientY); return; } if (!this.t0) return; const dx = Math.abs(t.clientX - this.t0.x), dy = Math.abs(t.clientY - this.t0.y); if (this.pen && dx > 5 && dx > dy * 1.2) { if (e.cancelable) e.preventDefault(); const c = this.caret(this.at(this.t0.x, this.t0.y)); this.start(c, 'c', this.t0.x, this.t0.y); Object.assign(this.d, { held: 1, on: 1 }); this.t0 = null; this.track(t.clientX, t.clientY); return; } if (dx > 9 || dy > 9) { clearTimeout(this.tm); this.t0 = null; } }
  tend(e) { clearTimeout(this.tm); this.t0 = null; if (this.d?.held) this.tb = Date.now(); setTimeout(() => { this.touch = false; }, 700); if (!this.d?.held) return; if (e.cancelable) e.preventDefault(); const r = this.box(); this.end({ clientX: r.x, clientY: r.y }); }
  cancel() { clearTimeout(this.tm); this.t0 = null; if (this.d) { const r = this.box(); this.end({ clientX: r.x, clientY: r.y }); } }
  /** Where the menu goes after a touch: under the selection. */
  box() { const q = document.querySelectorAll('.pks .bar'), r = q[q.length - 1]?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: Math.min(innerHeight - 80, r.bottom + 20) } : { x: this.d?.cx || innerWidth / 2, y: this.d?.cy || innerHeight / 2 }; }
  /** Magnifier above the finger. */
  lens(x, y) { if (x === undefined) { this.lz?.remove(); this.lz = null; return; } const p = this.at(x, y), v = p && this.R.pv.get(p.n); if (!v?.cv) return; const w = 168, hh = 62, z = 1.7, q = window.devicePixelRatio || 1; if (!this.lz) document.getElementById('layer').append(this.lz = h('canvas.lens', { width: w * q, height: hh * q, class: get('pageTheme') })); const c = this.lz.getContext('2d'), b = v.el.getBoundingClientRect(), k = v.cv.width / b.width, sw = w / z, sh = hh / z, X = x - b.left - sw / 2, Y = y - b.top - sh / 2; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, w * q, hh * q); c.drawImage(v.cv, X * k, Y * k, sw * k, sh * k, 0, 0, w * q, hh * q); c.scale(q * z, q * z); c.fillStyle = 'rgba(54,140,255,.28)'; for (const e of v.sl?.querySelectorAll('.bar') || []) { const r = e.getBoundingClientRect(); c.fillRect(r.left - b.left - X, r.top - b.top - Y, r.width, r.height); } Object.assign(this.lz.style, { width: w + 'px', height: hh + 'px', left: Math.max(4, Math.min(innerWidth - w - 4, x - w / 2)) + 'px', top: (y - hh - 46 < 4 ? y + 46 : y - hh - 46) + 'px' }); }

  /* ---- drawing ---- */
  paintAll() { for (const n of this.R.pv.keys()) this.paint(n); }
  paint(n) {
    const v = this.R.pv.get(n); if (!v) return; const E = this.ed?.m.page === n ? this.ed : null, r = this.sel?.r.get(n); if (!r && !E) { v.sl?.remove(); v.sl = null; return; } const o = h('div.pks', { class: this.pen ? 'p' + this.pen : '' }), R = this.R; const bs = r ? bars(r) : E.m.data.b; for (const b of bs) o.append(R.rect(n, ...b, r ? 'bar' : 'bar ed'));
    const ks = [...(this.sel?.r.keys() || [])]; const knob = (b, e) => { const q = R.rect(n, e === 'a' ? b[0] : b[0] + b[2], b[1], 0, b[3], 'knob k' + e); q.dataset.e = e; q.append(h('i')); o.append(q); }; if (!this.pen && bs.length && (E || !this.d || this.d.k || this.d.m !== 'c' || this.touch)) { if (E || n === ks[0]) knob(bs[0], 'a'); if (E || n === ks[ks.length - 1]) knob(bs[bs.length - 1], 'b'); } const old = v.sl; v.sl = o; if (old) old.replaceWith(o); else v.el.append(o);
  }
  /** Highlighter: every stroke becomes a highlight at once. c: y g b p, u for underlining, null to put it away. */
  setPen(c) { if (this.R.draw) this.R.setDraw(this.R.draw); this.pen = c; if (c) S.penCol = c; this.clear(); this.R.o.onselect?.(null); this.R.sc.classList.toggle('penon', !!c); this.R.toolbar(); }
  /** A selection made by the browser itself (screen readers, keyboard). */
  native(r, at) { const c = (n, o, e) => { const s = (n.nodeType === 1 ? n : n.parentElement).closest('.textLayer span'); const q = s?.closest('.pgv'); if (!q) return null; const i = +s.dataset.i, len = s.textContent.length; return { n: +q.dataset.n, i, o: n.nodeType === 3 ? o : e ? (o ? len : 0) : o ? len : 0 }; }; const a = c(r.startContainer, r.startOffset), b = c(r.endContainer, r.endOffset, 1); if (!a || !b || !this.L(a.n) || !this.L(b.n)) return false; getSelection().removeAllRanges(); this.set(a, b); this.done(at); return true; }
}
void icon; void L; void A;
