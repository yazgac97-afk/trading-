// Cognitive 2: Intercept, Dial Lock, Sweet Spot (canvas timing), Shape Match (pentominoes), Cube Folding
import { L, LL, h, clear, R, fmt, timeBar, btn, table, flash, stat, kbd } from '../core.js';

function canvas(stage, w, hgt) {
  const c = h('canvas', { style: { width: '100%', maxWidth: w + 'px', display: 'block', margin: '0 auto', background: 'var(--bg2)', borderRadius: '8px', border: '1px solid var(--bd)', touchAction: 'manipulation' } });
  const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = w * dpr; c.height = hgt * dpr; const ctx = c.getContext('2d'); ctx.scale(dpr, dpr); stage.appendChild(c);
  const css = getComputedStyle(document.documentElement); const col = (v) => css.getPropertyValue(v).trim();
  return { c, ctx, col, toLocal(e) { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * hgt / r.height]; } };
}

// ======================= INTERCEPT =======================
export const intercept = {
  id: 'intercept', mod: 'cognitive', icon: '⊕',
  name: ['Intercept', 'Önleme'],
  blurb: ['An anticipation drill: balls fall along four lines and your cannons fire with real travel time, so you must lead the target and meet it at a crossing point.', 'Öngörü drill\'i: toplar dört hat boyunca düşer, toplarının gerçek uçuş süresi var. Hedefin önüne ateş edip kesişim noktasında buluşturmalısın.'],
  scoreLabel: ['Hits', 'İsabet'], scoreDp: 0,
  settings: [
    { k: 'n', l: ['Balls (max)', 'Top (en çok)'], t: 'num', min: 10, max: 300, def: 120 },
    { k: 'occ', l: ['Occluded (barrier hides the end of the path)', 'Kapalı (bariyer yolun sonunu gizler)'], t: 'bool', def: false },
  ],
  howto: () => h('div',
    h('p', L('Balls fall one at a time along four vertical lines. Four cannons fire along fixed lines: ', 'Toplar tek tek dört dikey hat boyunca düşer. Dört top sabit hatlar boyunca ateş eder: '), kbd('Q'), ' ', kbd('A'), L(' on the left, ', ' solda, '), kbd('P'), ' ', kbd('L'), L(' on the right. A cannon can hit any ball its line crosses.', ' sağda. Bir top, hattının kestiği her topu vurabilir.')),
    h('p', L('A shot takes real travel time along its line, so press before the ball arrives so that the shot and the ball reach the crossing point together. A distant crossing point needs a much earlier press. Two hits in a row raise the level (faster balls, smaller timing window); a miss lowers it.', 'Atış hattı boyunca gerçek zaman alır, top gelmeden bas ki atış ve top kesişim noktasına birlikte ulaşsın. Uzak kesişim noktası çok daha erken basmayı gerektirir. Art arda iki isabet seviyeyi yükseltir (daha hızlı top, dar pencere), ıska düşürür.')),
    h('div.tip', L('Pick the cannon whose crossing point is nearest first: short flights forgive timing errors. Late shots are the usual mistake: firing when the ball reaches the point is already too late.', 'Önce kesişim noktası en yakın topu seç: kısa uçuş zamanlama hatasını affeder. Olağan hata geç atıştır: top noktaya ulaştığında ateş etmek zaten geçtir.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; const W = 760, H = 460; clear(stage); const hud = h('div.hud'); stage.appendChild(hud); const cv = canvas(stage, W, H); const msg = h('div.center', { style: { minHeight: '40px', marginTop: '8px' } }); stage.appendChild(msg);
    stage.appendChild(h('div.row', { style: { justifyContent: 'center' } }, ['Q', 'A', 'P', 'L'].map((k) => btn(k, () => fire(k), 'big'))));
    const lanes = [0.33, 0.45, 0.57, 0.69].map((x) => x * W); const yTop = 20, yBot = 400;
    const cans = { Q: { x: 70, y: 300, a: -0.05 }, A: { x: 70, y: 385, a: -0.42 }, P: { x: W - 70, y: 315, a: Math.PI + 0.05 }, L: { x: W - 70, y: 385, a: Math.PI + 0.42 } };
    const cross = (k, lx) => { const c = cans[k]; const dx = lx - c.x; const t = dx / Math.cos(c.a); return { x: lx, y: c.y + t * Math.sin(c.a), d: Math.abs(t) }; };
    let level = 1, streak = 0, k = 0, hits = 0, ball = null, shots = [], errs = [];
    const spd = () => 110 + level * 22, shotSpd = 520, win = () => Math.max(35, 130 - level * 12);
    const spawn = () => { if (k >= cfg.n || api.timeUp) return end(); k++; ball = { lane: R.int(0, 3), t0: performance.now(), done: false }; draw(); upd(); };
    const upd = () => { clear(hud); hud.append(h('span', L('Ball ', 'Top '), h('b', `${k}/${cfg.n}`)), h('span', L('Level ', 'Seviye '), h('b', String(level))), h('span', L('Window ', 'Pencere '), h('b', '±' + win() + 'ms')), h('span.sp'), h('span', L('Hits ', 'İsabet '), h('b', String(hits)))); };
    const fire = (key) => {
      if (!ball || ball.done) return; const now = performance.now(); const lx = lanes[ball.lane]; const cp = cross(key, lx);
      if (cp.y < yTop || cp.y > yBot) { shots.push({ key, t: now, d: 900 }); return; }
      const tBall = ball.t0 + ((cp.y - yTop) / spd()) * 1000; const tShot = now + (cp.d / shotSpd) * 1000; const err = tShot - tBall;
      shots.push({ key, t: now, d: cp.d }); ball.done = true; const ok = Math.abs(err) <= win(); errs.push(err);
      ball.result = ok; ball.cp = cp; ball.tEnd = Math.max(tShot, tBall);
      if (ok) { hits++; streak++; if (streak >= 2) { level++; streak = 0; } } else { streak = 0; level = Math.max(1, level - 1); }
      clear(msg); msg.append(ok ? h('span.good', L(`Hit (${Math.round(err)} ms)`, `İsabet (${Math.round(err)} ms)`)) : h('span.bad', err < 0 ? L(`Fired ${Math.round(-err)} ms too early`, `${Math.round(-err)} ms erken ateşlendi`) : L(`Fired ${Math.round(err)} ms too late`, `${Math.round(err)} ms geç ateşlendi`)));
      clock.after(Math.max(400, ball.tEnd - now + 350), () => { ball = null; shots = []; clock.after(450, spawn); });
    };
    clock.key((e) => { const kk = e.key.toUpperCase(); if (cans[kk]) fire(kk); });
    const draw = () => {
      const { ctx, col } = cv; ctx.clearRect(0, 0, W, H); const now = performance.now();
      ctx.strokeStyle = col('--bd2'); ctx.lineWidth = 1; for (const x of lanes) { ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x, yBot); ctx.stroke(); }
      ctx.strokeStyle = col('--bd'); for (const [kk, c] of Object.entries(cans)) { ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(c.a) * 700, c.y + Math.sin(c.a) * 700); ctx.stroke();
        ctx.fillStyle = col('--tx'); ctx.beginPath(); ctx.arc(c.x, c.y, 11, 0, 7); ctx.fill(); ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.fillRect(0, -4, 22, 8); ctx.restore(); ctx.font = '600 13px monospace'; ctx.fillText(kk, c.x - 5, c.y - 18); }
      if (cfg.occ) { ctx.fillStyle = col('--pn2'); ctx.fillRect(lanes[0] - 30, 250, lanes[3] - lanes[0] + 60, 160); ctx.strokeStyle = col('--bd2'); ctx.strokeRect(lanes[0] - 30, 250, lanes[3] - lanes[0] + 60, 160); }
      if (ball) { const y = yTop + ((now - ball.t0) / 1000) * spd(); const yy = Math.min(y, yBot + 30); if (!(cfg.occ && yy > 250 && yy < 410 && !ball.done)) { ctx.fillStyle = col('--red'); ctx.beginPath(); ctx.arc(lanes[ball.lane], yy, 11, 0, 7); ctx.fill(); }
        if (!ball.done && y > yBot + 20) { ball.done = true; errs.push(NaN); streak = 0; level = Math.max(1, level - 1); clear(msg); msg.append(h('span.bad', L('Missed: no shot.', 'Kaçtı: atış yok.'))); clock.after(500, () => { ball = null; clock.after(400, spawn); }); } }
      for (const s of shots) { const c = cans[s.key]; const d = Math.min(((now - s.t) / 1000) * shotSpd, s.d); ctx.fillStyle = col('--tx'); ctx.beginPath(); ctx.arc(c.x + Math.cos(c.a) * d, c.y + Math.sin(c.a) * d, 5, 0, 7); ctx.fill(); }
    };
    clock.frame(() => { draw(); });
    const end = () => { const e = errs.filter((x) => isFinite(x)); const bias = e.length ? e.reduce((a, b) => a + b, 0) / e.length : NaN;
      api.finish({ score: hits, scoreText: `${hits}/${Math.max(0, k - (ball && !ball.done ? 1 : 0))}`, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Top level', 'En yüksek seviye'), String(level), 'a'), stat(L('Timing bias', 'Zamanlama sapması'), isFinite(bias) ? Math.round(bias) + ' ms' : '–'), stat(L('No-shots', 'Atışsız'), String(errs.filter((x) => !isFinite(x)).length))) }); };
    clock.after(600, spawn);
  },
};

// ======================= DIAL LOCK =======================
export const dialLock = {
  id: 'dial-lock', mod: 'cognitive', icon: '◷',
  name: ['Dial Lock', 'Kadran Kilidi'],
  blurb: ['A timing game: stop a needle that speeds up, slows down and turns back on each digit of a code. A miss sends you back to the first digit.', 'Zamanlama oyunu: hızlanan, yavaşlayan ve geri dönen ibreyi kodun her rakamında durdur. Iska ilk rakama geri gönderir.'],
  scoreLabel: ['Codes cracked', 'Kırılan kod'], scoreDp: 0,
  settings: [{ k: 'len', l: ['Code length', 'Kod uzunluğu'], t: 'num', min: 3, max: 8, def: 4 }, { k: 'sec', l: ['Session', 'Oturum'], t: 'num', min: 30, max: 300, def: 60, unit: ['s', 'sn'] }],
  howto: () => h('div', h('p', L('A needle sweeps round a dial marked 0–9, changing speed and sometimes direction. The screen shows the next digit of the code: press Space (or tap the dial) when the needle points at it. Half a digit either side counts. A hit enters the digit; a miss sends you back to the first digit.', 'İbre 0–9 işaretli kadranda döner, hızını ve bazen yönünü değiştirir. Ekranda kodun sıradaki rakamı yazar: ibre onu gösterdiğinde Boşluk\'a bas (ya da kadrana dokun). Her iki yana yarım rakam sayılır. İsabet rakamı girer, ıska ilk rakama döndürür.')),
    h('div.tip', L('Do not chase the needle: watch the target, feel the current speed over the last half turn, and press slightly before it arrives. The result shows your timing bias (positive = late).', 'İbreyi kovalama: hedefe bak, son yarım turdaki hızı hisset ve ibre gelmeden biraz önce bas. Sonuç ekranı zamanlama sapmanı gösterir (pozitif = geç).'))),
  run(stage, cfg, api) {
    const clock = api.clock; const S = 360; clear(stage); const tb = timeBar(clock); const hud = h('div.hud'); const code = h('div.row', { style: { justifyContent: 'center', margin: '10px 0' } }); stage.append(hud, tb.el, code);
    const cv = canvas(stage, S, S); cv.c.style.maxWidth = '360px'; cv.c.onclick = () => press(); stage.appendChild(h('div.center', { style: { marginTop: '8px' } }, btn(L('Stop (Space)', 'Durdur (Boşluk)'), () => press(), 'pri big')));
    let digits = [], pos = 0, cracked = 0, ang = R.f() * 360, vel = 140, target = 140, dir = 1, last = performance.now(), errs = [], misses = 0;
    const newCode = () => { digits = Array.from({ length: cfg.len }, () => R.int(0, 9)); pos = 0; drawCode(); };
    const drawCode = () => { clear(code); digits.forEach((d, i) => code.appendChild(h('div', { style: { width: '34px', height: '40px', border: '1px solid ' + (i === pos ? 'var(--acc)' : 'var(--bd2)'), borderRadius: '5px', display: 'grid', placeItems: 'center', font: '600 20px var(--mono)', color: i < pos ? 'var(--grn)' : i === pos ? 'var(--acc)' : 'var(--mut)' } }, i <= pos ? String(d) : '·')));
      clear(hud); hud.append(h('span', L('Stop on ', 'Dur: '), h('b', String(digits[pos]))), h('span.sp'), h('span', L('Cracked ', 'Kırılan '), h('b', String(cracked))), h('span', L('Misses ', 'Iska '), h('b', String(misses)))); };
    const press = () => { const tgt = digits[pos] * 36; let d = ((ang - tgt + 540) % 360) - 180; const signed = d * dir; errs.push(signed);
      if (Math.abs(d) <= 18) { pos++; if (pos >= digits.length) { cracked++; flash(cv.c, 'good'); newCode(); } else drawCode(); } else { misses++; flash(cv.c, 'bad'); pos = 0; drawCode(); } };
    clock.key((e) => { if (e.key === ' ') { e.preventDefault(); press(); } });
    clock.every(700, () => { target = 70 + R.f() * 260; if (R.chance(0.18)) dir = -dir; });
    clock.frame((t) => { const dt = (t - last) / 1000; last = t; vel += (target - vel) * Math.min(1, dt * 2); ang = (ang + dir * vel * dt + 360) % 360;
      const { ctx, col } = cv; const c = S / 2; ctx.clearRect(0, 0, S, S); ctx.strokeStyle = col('--bd2'); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c, c, 150, 0, 7); ctx.stroke();
      ctx.font = '600 22px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < 10; i++) { const a = (i * 36 - 90) * Math.PI / 180; ctx.fillStyle = i === digits[pos] ? col('--acc') : col('--tx'); ctx.fillText(String(i), c + Math.cos(a) * 125, c + Math.sin(a) * 125); }
      const a = (ang - 90) * Math.PI / 180; ctx.strokeStyle = col('--tx'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(c + Math.cos(a) * 105, c + Math.sin(a) * 105); ctx.stroke(); ctx.fillStyle = col('--tx'); ctx.beginPath(); ctx.arc(c, c, 7, 0, 7); ctx.fill(); });
    newCode();
    tb.start(cfg.sec, () => { const b = errs.length ? errs.reduce((x, y) => x + y, 0) / errs.length / 36 : NaN;
      api.finish({ score: cracked, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Presses', 'Basış'), String(errs.length)), stat(L('Misses', 'Iska'), String(misses), 'r'), stat(L('Timing bias (digits)', 'Zamanlama sapması (rakam)'), fmt(b, 2, { plus: true }), 'a')) }); });
  },
};

// ======================= SWEET SPOT =======================
export const sweetSpot = {
  id: 'sweet-spot', mod: 'cognitive', icon: '◔',
  name: ['Sweet Spot', 'Tatlı Nokta'],
  blurb: ['Rotating dials spawn and expire around you; each scores only if you click while its needle sweeps the target arc.', 'Dönen kadranlar etrafında belirip kaybolur. Her biri sadece ibresi hedef yaydan geçerken tıklarsan puan verir.'],
  scoreLabel: ['Points', 'Puan'], scoreDp: 0,
  settings: [{ k: 'sec', l: ['Session', 'Oturum'], t: 'num', min: 30, max: 300, def: 120, unit: ['s', 'sn'] }],
  howto: () => h('div', h('p', L('Dials appear and disappear, each with a needle at its own speed and a coloured target arc. Click a dial while its needle is inside the arc: a hit scores +1, a click outside the arc costs 1, and a dial that expires without a hit costs 1 more. The field fills up over time.', 'Kadranlar belirip kaybolur, her birinin kendi hızında bir ibresi ve renkli bir hedef yayı var. İbre yayın içindeyken kadrana tıkla: isabet +1, yay dışı tık −1, isabetsiz süresi dolan kadran −1 daha. Alan zamanla dolar.')),
    h('ul', h('li', L('Work one dial at a time: splitting attention between two needles is worse than finishing one.', 'Bir seferde bir kadran: dikkati iki ibreye bölmek, birini bitirmekten kötüdür.')), h('li', L('Prioritise slow dials: their window comes round rarely, so missing one is expensive.', 'Yavaş kadranlara öncelik ver: pencereleri nadiren gelir, kaçırmak pahalıdır.')), h('li', L('Lead the needle: click slightly before the arc to absorb your input latency.', 'İbrenin önüne geç: giriş gecikmeni karşılamak için yaydan biraz önce tıkla.')))),
  run(stage, cfg, api) {
    const clock = api.clock; const W = 760, H = 440; clear(stage); const tb = timeBar(clock); const hud = h('div.hud'); stage.append(hud, tb.el); const cv = canvas(stage, W, H);
    let pts = 0, hits = 0, bad = 0, exp = 0, dials = [], last = performance.now(), nextSpawn = 0, el = 0;
    const upd = () => { clear(hud); hud.append(h('span', L('Points ', 'Puan '), h('b', String(pts))), h('span', L('Hits ', 'İsabet '), h('b', String(hits))), h('span', L('Off-arc clicks ', 'Yay dışı '), h('b', String(bad))), h('span', L('Expired ', 'Süresi dolan '), h('b', String(exp)))); };
    const spawn = () => { for (let t = 0; t < 30; t++) { const x = R.int(50, W - 50), y = R.int(50, H - 50); if (dials.every((d) => Math.hypot(d.x - x, d.y - y) > 95)) { dials.push({ x, y, r: 36, ang: R.f() * 360, sp: (R.chance(0.35) ? 70 + R.f() * 60 : 160 + R.f() * 220) * (R.chance(0.5) ? 1 : -1), arc: R.f() * 360, w: 46, born: el, life: 6 + R.f() * 5 }); return; } } };
    const inArc = (d) => { const a = ((d.ang - d.arc) % 360 + 360) % 360; return a <= d.w; };
    cv.c.addEventListener('pointerdown', (e) => { const [x, y] = cv.toLocal(e); const d = dials.find((q) => Math.hypot(q.x - x, q.y - y) < q.r + 6); if (!d) return;
      if (inArc(d)) { pts++; hits++; dials = dials.filter((q) => q !== d); } else { pts--; bad++; d.flash = el; } upd(); });
    clock.frame((t) => { const dt = (t - last) / 1000; last = t; el += dt;
      if (el >= nextSpawn) { spawn(); nextSpawn = el + Math.max(0.7, 2.4 - el / 60); }
      for (const d of dials) d.ang = (d.ang + d.sp * dt + 360) % 360;
      const keep = []; for (const d of dials) { if (el - d.born > d.life) { pts--; exp++; upd(); } else keep.push(d); } dials = keep;
      const { ctx, col } = cv; ctx.clearRect(0, 0, W, H);
      for (const d of dials) { const life = 1 - (el - d.born) / d.life; ctx.lineWidth = 2; ctx.strokeStyle = d.flash && el - d.flash < 0.3 ? col('--red') : col('--bd2'); ctx.fillStyle = col('--pn'); ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = col('--red'); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(d.x, d.y, d.r - 5, (d.arc - 90) * Math.PI / 180, (d.arc + d.w - 90) * Math.PI / 180); ctx.stroke();
        ctx.strokeStyle = col('--acc'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 4, -Math.PI / 2, -Math.PI / 2 + life * 2 * Math.PI); ctx.stroke();
        const a = (d.ang - 90) * Math.PI / 180; ctx.strokeStyle = col('--tx'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + Math.cos(a) * (d.r - 8), d.y + Math.sin(a) * (d.r - 8)); ctx.stroke(); } });
    upd(); tb.start(cfg.sec, () => api.finish({ score: pts, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Hits', 'İsabet'), String(hits), 'g'), stat(L('Off-arc clicks', 'Yay dışı tık'), String(bad), 'r'), stat(L('Expired', 'Süresi dolan'), String(exp), 'r')) }));
  },
};

// ======================= SHAPE MATCH (pentominoes) =======================
const PENTS = { F: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]], I: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], L: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]], N: [[1, 0], [1, 1], [0, 2], [1, 2], [0, 3]], P: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], T: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]], U: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], V: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], W: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], X: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], Y: [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]], Z: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]] };
const norm = (cs) => { const mx = Math.min(...cs.map((c) => c[0])), my = Math.min(...cs.map((c) => c[1])); return cs.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); };
const key = (cs) => norm(cs).map((c) => c.join(',')).join(';');
const rot = (cs) => cs.map(([x, y]) => [-y, x]); const mir = (cs) => cs.map(([x, y]) => [-x, y]);
const rotN = (cs, n) => { for (let i = 0; i < n; i++) cs = rot(cs); return norm(cs); };
function miniGrid(cs, cell = 13) { const n = norm(cs); const w = Math.max(...n.map((c) => c[0])) + 1, hh = Math.max(...n.map((c) => c[1])) + 1; const g = h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${w},${cell}px)`, gridTemplateRows: `repeat(${hh},${cell}px)`, gap: '2px' } });
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) g.appendChild(h('div', { style: { background: n.some((c) => c[0] === x && c[1] === y) ? 'var(--tx)' : 'transparent', borderRadius: '2px' } })); return g; }
export const shapeMatch = {
  id: 'shape-match', mod: 'cognitive', icon: '⧉',
  name: ['Shape Match', 'Şekil Eşleştirme'],
  blurb: ['Is the figure one of the four above it, with the same shape and the same turn? You have 2.5 seconds for each.', 'Alttaki şekil üstteki dört şekilden biri mi, aynı şekil ve aynı dönüşle? Her biri için 2.5 saniyen var.'],
  scoreLabel: ['Correct decisions', 'Doğru karar'], scoreDp: 0,
  settings: [{ k: 'sec', l: ['Session', 'Oturum'], t: 'num', min: 30, max: 300, def: 90, unit: ['s', 'sn'] }, { k: 'per', l: ['Time per shape', 'Şekil başı süre'], t: 'num', min: 1, max: 6, step: 0.5, def: 2.5, unit: ['s', 'sn'] }],
  howto: () => h('div', h('p', L('Four shapes in a row (each made of five squares, all different) and one below. Press ', 'Bir sırada dört şekil (her biri beş kareden, hepsi farklı) ve altta bir şekil. Alttaki, dördünden biriyle tamamen aynıysa (aynı şekil, aynı yöne dönük) '), kbd('M'), L(' for Match if the bottom shape is exactly one of the four (same shape, turned the same way), ', ' Eşleşme, değilse '), kbd('Z'), L(' for No match otherwise.', ' Eşleşme yok.')),
    h('p', L('The trap: a shape turned a quarter or half turn from one of the four is NOT a match, and a mirror image is a different shape too. One point per correct decision; wrong answers and timeouts score nothing.', 'Tuzak: dördünden birinin çeyrek ya da yarım tur dönmüşü eşleşme DEĞİLDİR, ayna görüntüsü de farklı şekildir. Doğru karar başına bir puan. Yanlış ve süre dolması puan getirmez.')),
    h('div.tip', L('Anchor on one distinctive feature of the bottom shape (where its "tail" or bump points) and check only the candidate that shares the outline. Do not mentally rotate: the answer never requires it.', 'Alttaki şeklin belirgin bir özelliğine tutun ("kuyruğunun" ya da çıkıntısının yönü) ve sadece aynı dış hatta sahip adayı kontrol et. Zihninde döndürme: cevap bunu hiç gerektirmez.'))),
  run(stage, cfg, api) {
    const clock = api.clock; const names = Object.keys(PENTS); let c = 0, w = 0, to = 0, trapped = 0, traps = 0; clear(stage); const tbS = timeBar(clock); const hud = h('div.hud'); stage.append(hud, tbS.el); const area = h('div'); stage.appendChild(area);
    let over = false;
    const next = () => {
      if (over) return; clear(hud); hud.append(h('span', L('Correct ', 'Doğru '), h('b', String(c))), h('span', L('Wrong ', 'Yanlış '), h('b', String(w))));
      const four = R.sample(names, 4).map((n) => { let s = PENTS[n]; if (R.chance(0.5)) s = mir(s); return { n, s: rotN(s, R.int(0, 3)) }; });
      const match = R.chance(0.5); let bottom, isTrap = false;
      if (match) bottom = R.pick(four).s;
      else { const base = R.pick(four); const k0 = key(base.s); let cand = null;
        for (let t = 0; t < 12 && !cand; t++) { const kind = R.int(0, 2); let s = kind === 0 ? rotN(base.s, R.int(1, 3)) : kind === 1 ? norm(mir(base.s)) : rotN(PENTS[R.pick(names.filter((n) => !four.some((f) => f.n === n)))], R.int(0, 3)); if (four.every((f) => key(f.s) !== key(s))) { cand = s; isTrap = kind < 2; } }
        bottom = cand || rotN(PENTS[R.pick(names.filter((n) => !four.some((f) => f.n === n)))], 0); }
      if (isTrap) traps++;
      clear(area); const tb = timeBar(clock);
      area.append(h('div.row', { style: { justifyContent: 'center', gap: '10px', margin: '24px 0 14px' } }, four.map((f) => h('div.panel', { style: { margin: 0, width: '96px', height: '96px', display: 'grid', placeItems: 'center' } }, miniGrid(f.s)))),
        h('div.row', { style: { justifyContent: 'center' } }, h('div.panel', { style: { margin: 0, width: '96px', height: '96px', display: 'grid', placeItems: 'center', borderColor: 'var(--acc)' } }, miniGrid(bottom))),
        h('div', { style: { maxWidth: '240px', margin: '8px auto' } }, tb.el),
        h('div.row', { style: { justifyContent: 'center' } }, btn(L('No match (Z)', 'Eşleşme yok (Z)'), () => ans(false), 'big'), btn(L('Match (M)', 'Eşleşme (M)'), () => ans(true), 'big')));
      let done = false; const ans = (a) => { if (done) return; done = true; tb.stop(); if (a === null) to++; else if (a === match) c++; else { w++; if (isTrap) trapped++; } flash(area, a === match ? 'good' : 'bad'); clock.after(200, next); };
      clock.key((e) => { const k = e.key.toLowerCase(); if (k === 'm') ans(true); else if (k === 'z') ans(false); });
      tb.start(cfg.per, () => ans(null));
    };
    tbS.start(cfg.sec, () => { over = true; api.finish({ score: c, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Accuracy', 'İsabet'), Math.round(100 * c / Math.max(1, c + w + to)) + '%', 'g'), stat(L('Fooled by turned/mirrored', 'Dönük/ayna tuzağına düşme'), `${trapped}/${traps}`, 'r'), stat(L('Timeouts', 'Süre dolumu'), String(to))) }); });
    next();
  },
};

// ======================= CUBE FOLDING =======================
export const NETS = [ // 11 cube nets as [col,row]
  [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]], [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2]], [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]], [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2]], [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]], [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]], [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]], [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [2, 2]], [[1, 0], [1, 1], [0, 1], [2, 1], [2, 2], [3, 2]],
];
const v3 = { add: (a, b) => a.map((x, i) => x + b[i]), neg: (a) => a.map((x) => -x), mul: (a, k) => a.map((x) => x * k), eq: (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-9) };
export function fold(net) { // returns faces: {cell, n, r, u}
  const cells = net.map(([x, y]) => ({ x, y })); const res = new Map(); const q = [[0, [0, 0, 1], [1, 0, 0], [0, 1, 0]]]; res.set(0, q[0]);
  while (q.length) { const [i, n, r, u] = q.shift(); const c = cells[i];
    const moves = [[1, 0, () => [r, v3.neg(n), u]], [-1, 0, () => [v3.neg(r), n, u]], [0, -1, () => [u, r, v3.neg(n)]], [0, 1, () => [v3.neg(u), r, n]]];
    for (const [dx, dy, f] of moves) { const j = cells.findIndex((d) => d.x === c.x + dx && d.y === c.y + dy); if (j < 0 || res.has(j)) continue; const [n2, r2, u2] = f(); const e = [j, n2, r2, u2]; res.set(j, e); q.push(e); } }
  return [...res.values()].map(([i, n, r, u]) => ({ cell: cells[i], n, r, u }));
}
const rotX = (p) => [p[0], -p[2], p[1]], rotY = (p) => [p[2], p[1], -p[0]];
export const ROTS = (() => { const out = []; const seen = new Set(); const q = [[(p) => p, 'I']]; const sig = (f) => [[1, 0, 0], [0, 1, 0]].map(f).flat().join(',');
  seen.add(sig((p) => p)); out.push((p) => p); while (q.length) { const [f] = q.shift(); for (const g of [rotX, rotY]) { const nf = (p) => g(f(p)); const s = sig(nf); if (!seen.has(s)) { seen.add(s); out.push(nf); q.push([nf]); } } } return out; })();
const GLYPH_SETS = {
  letters: ['F', 'G', 'J', 'K', 'L', 'P', 'Q', 'R', 'E', 'B'],
  arrows: ['↑', '↗', '⇡', '↰', '↱', '⤴'],
  dots: ['c1', 'c2', 'c3', 'h1', 'tri', 'bar'],
};
function glyphSvg(g, kind) { // draw in local box [-0.5,0.5]^2, y down
  const ns = 'http://www.w3.org/2000/svg'; const grp = document.createElementNS(ns, 'g');
  const mk = (tag, at) => { const e = document.createElementNS(ns, tag); for (const k in at) e.setAttribute(k, at[k]); grp.appendChild(e); return e; };
  if (kind === 'dots') {
    if (g === 'c1') mk('circle', { cx: -0.25, cy: -0.25, r: 0.1, fill: 'currentColor' });
    if (g === 'c2') { mk('circle', { cx: -0.25, cy: -0.25, r: 0.09, fill: 'currentColor' }); mk('circle', { cx: 0.25, cy: -0.25, r: 0.09, fill: 'currentColor' }); mk('circle', { cx: 0.25, cy: 0.25, r: 0.09, fill: 'currentColor' }); }
    if (g === 'c3') { mk('rect', { x: -0.4, y: -0.4, width: 0.4, height: 0.4, fill: 'currentColor' }); }
    if (g === 'h1') mk('rect', { x: -0.4, y: -0.4, width: 0.8, height: 0.3, fill: 'currentColor' });
    if (g === 'tri') mk('polygon', { points: '-0.4,0.4 0.4,0.4 -0.4,-0.4', fill: 'currentColor' });
    if (g === 'bar') { mk('rect', { x: -0.4, y: -0.4, width: 0.15, height: 0.8, fill: 'currentColor' }); mk('circle', { cx: 0.2, cy: 0.25, r: 0.1, fill: 'currentColor' }); }
  } else { const t = mk('text', { x: 0, y: 0.02, 'font-size': 0.62, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-family': 'monospace', 'font-weight': 700, fill: 'currentColor' }); t.textContent = g; }
  return grp;
}
const ISO = (p) => [(p[0] - p[2]) * 0.866, -p[1] + (p[0] + p[2]) * 0.5];
function cubeSvg(faces, size = 120) { // faces: list with n (view space), r, u, g, kind
  const ns = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '-1.05 -1.1 2.1 2.2'); s.setAttribute('width', size); s.setAttribute('height', size); s.style.color = 'var(--tx)';
  for (const nv of [[0, 1, 0], [1, 0, 0], [0, 0, 1]]) { const f = faces.find((q) => v3.eq(q.n, nv)); const c = v3.mul(nv, 0.5);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ISO(v3.add(c, v3.add(v3.mul(f.r, a * 0.5), v3.mul(f.u, b * 0.5)))));
    const poly = document.createElementNS(ns, 'polygon'); poly.setAttribute('points', corners.map((p) => p.join(',')).join(' ')); poly.setAttribute('fill', nv[1] ? 'var(--pn2)' : nv[0] ? 'var(--pn)' : 'var(--bg2)'); poly.setAttribute('stroke', 'var(--dim)'); poly.setAttribute('stroke-width', 0.03); s.appendChild(poly);
    const pr = ISO(f.r), pu = ISO(f.u), pc = ISO(c); const g = glyphSvg(f.g, f.kind); g.setAttribute('transform', `matrix(${pr[0]},${pr[1]},${-pu[0]},${-pu[1]},${pc[0]},${pc[1]})`); s.appendChild(g); }
  return s;
}
const viewSig = (faces) => [[0, 1, 0], [1, 0, 0], [0, 0, 1]].map((nv) => { const f = faces.find((q) => v3.eq(q.n, nv)); return f.g + '@' + f.u.map(Math.round).join(','); }).join('|');
export const cubeFolding = {
  id: 'cube-folding', mod: 'cognitive', icon: '⬚',
  name: ['Cube Folding', 'Küp Katlama'],
  blurb: ['A 3D spatial-reasoning drill: identify which cube folds from a given 2D net (the mental-rotation task of online trading assessments).', '3B uzamsal akıl yürütme: verilen 2B açınımdan hangi küpün katlandığını bul (online trading testlerinin zihinsel döndürme görevi).'],
  scoreLabel: ['Net cubes per minute', 'Dakikada net küp'], scoreDp: 1,
  settings: [{ k: 'min', l: ['Session', 'Oturum'], t: 'num', min: 1, max: 10, def: 3, unit: ['min', 'dk'] }],
  howto: () => h('div', h('p', L('Each question shows a flat net (an unfolded cube) and five cube options. Pick the cube that the net folds into (or press 1–5). Every correct cube is worth +1 and every wrong one −1; the net total is divided by the session length.', 'Her soru düz bir açınım (açılmış küp) ve beş küp seçeneği gösterir. Açınımın katlandığı küpü seç (ya da 1–5). Her doğru küp +1, her yanlış −1. Net toplam oturum süresine bölünür.')),
    h('p', L('Wrong options either put two faces next to each other that are opposite on the net (in a straight line of three, the 1st and 3rd are opposite), or show a face turned the wrong way.', 'Yanlış seçenekler ya açınımda karşılıklı olan iki yüzü yan yana koyar (üçlü düz sırada 1. ile 3. karşılıklıdır) ya da bir yüzü yanlış yöne dönük gösterir.')),
    h('div.tip', L('Fix one face as a reference and track where its neighbours land. Check opposite pairs first (fast elimination), then the orientation of one symbol relative to the shared edge.', 'Bir yüzü referans al ve komşularının nereye düştüğünü takip et. Önce karşılıklı çiftleri kontrol et (hızlı eleme), sonra bir sembolün ortak kenara göre yönünü.'))),
  run(stage, cfg, api) {
    const clock = api.clock; let c = 0, w = 0; clear(stage); const tb = timeBar(clock); const hud = h('div.hud'); stage.append(hud, tb.el); const area = h('div'); stage.appendChild(area); let over = false; const review = [];
    const next = () => {
      if (over) return; clear(hud); hud.append(h('span', L('Correct ', 'Doğru '), h('b', String(c))), h('span', L('Wrong ', 'Yanlış '), h('b', String(w))));
      const net = R.pick(NETS); const kind = R.pick(Object.keys(GLYPH_SETS)); const gl = R.sample(GLYPH_SETS[kind], 6);
      const faces = fold(net).map((f, i) => ({ ...f, g: gl[i], kind }));
      const rotate = (fs, M) => fs.map((f) => ({ ...f, n: M(f.n), r: M(f.r), u: M(f.u) }));
      const validViews = new Set(); const views = []; for (const M of ROTS) { const fs = rotate(faces, M); validViews.add(viewSig(fs)); views.push(fs); }
      const correct = R.pick(views); const opts = [correct]; const sigs = new Set([viewSig(correct)]);
      let guard = 0; while (opts.length < 5 && guard++ < 400) { const base = R.pick(views).map((f) => ({ ...f })); const vis = base.filter((f) => f.n[0] + f.n[1] + f.n[2] === 1 && Math.max(...f.n) === 1);
        if (R.chance(0.5)) { const a = R.pick(vis), b = R.pick(base.filter((f) => f !== a)); [a.g, b.g] = [b.g, a.g]; } else { const a = R.pick(vis); const t = R.int(1, 3); for (let i = 0; i < t; i++) { const nr = v3.neg(a.u); a.u = a.r; a.r = nr; } }
        const s = viewSig(base); if (validViews.has(s) || sigs.has(s)) continue; sigs.add(s); opts.push(base); }
      const order = R.shuffle([...opts.keys()]);
      clear(area); const cell = 46; const xs = net.map((p) => p[0]), ys = net.map((p) => p[1]);
      const nsvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); const NW = (Math.max(...xs) + 1), NH = (Math.max(...ys) + 1); nsvg.setAttribute('viewBox', `-0.05 -0.05 ${NW + 0.1} ${NH + 0.1}`); nsvg.setAttribute('width', NW * cell); nsvg.setAttribute('height', NH * cell); nsvg.style.color = 'var(--tx)';
      faces.forEach((f) => { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('x', f.cell.x); r.setAttribute('y', f.cell.y); r.setAttribute('width', 1); r.setAttribute('height', 1); r.setAttribute('fill', 'var(--pn2)'); r.setAttribute('stroke', 'var(--dim)'); r.setAttribute('stroke-width', 0.03); nsvg.appendChild(r);
        const g = glyphSvg(f.g, kind); g.setAttribute('transform', `translate(${f.cell.x + 0.5},${f.cell.y + 0.5})`); nsvg.appendChild(g); });
      area.appendChild(h('div.center', { style: { margin: '14px 0' } }, nsvg));
      let done = false; const pick = (k) => { if (done) return; done = true; const ok = order[k] === 0; if (ok) c++; else w++; [...row.children].forEach((b, j) => b.classList.add(order[j] === 0 ? 'right' : j === k ? 'wrong' : 'x')); clock.after(ok ? 350 : 1100, next); };
      const row = h('div.row', { style: { justifyContent: 'center', gap: '8px' } }, order.map((oi, k) => h('div.opt', { style: { padding: '4px' }, onclick: () => pick(k) }, cubeSvg(opts[oi], 110), h('div.note', String(k + 1)))));
      area.appendChild(row); clock.key((e) => { if (/^[1-5]$/.test(e.key)) pick(+e.key - 1); });
    };
    tb.start(cfg.min * 60, () => { over = true; api.finish({ score: Math.round(((c - w) / cfg.min) * 10) / 10, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Correct', 'Doğru'), String(c), 'g'), stat(L('Wrong', 'Yanlış'), String(w), 'r')) }); });
    next();
  },
};
