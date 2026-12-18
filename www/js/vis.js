/* ===== Visual generators (SVG) ===== */
(function (G) {
  'use strict';
  const U = G.U;
  const V = {};
  const INK = 'currentColor';

  /* ---------------- Cube folding ---------------- */
  // patterns drawn in a 100x100 box. s = number of quarter-turns that leave it unchanged (1,2,4)
  const PAT = {
    grid: { s: 4, d: () => { let p = ''; for (let i = 1; i < 3; i++) { p += `<line x1="${i * 33.3}" y1="0" x2="${i * 33.3}" y2="100"/><line x1="0" y1="${i * 33.3}" x2="100" y2="${i * 33.3}"/>`; } return `<g stroke="${INK}" stroke-width="5">${p}</g>`; } },
    dots: { s: 4, d: () => { let p = ''; for (const x of [25, 50, 75]) for (const y of [25, 50, 75]) p += `<circle cx="${x}" cy="${y}" r="7"/>`; return `<g fill="${INK}">${p}</g>`; } },
    stripes: { s: 2, d: () => `<g fill="${INK}"><rect x="0" y="14" width="100" height="12"/><rect x="0" y="44" width="100" height="12"/><rect x="0" y="74" width="100" height="12"/></g>` },
    wave: { s: 1, d: () => `<path d="M0 38 Q12.5 18 25 38 T50 38 T75 38 T100 38" fill="none" stroke="${INK}" stroke-width="6"/>` },
    zigzag: { s: 1, d: () => `<polyline points="0,70 16,45 33,70 50,45 66,70 83,45 100,70" fill="none" stroke="${INK}" stroke-width="6"/>` },
    checker: { s: 2, d: () => { let p = ''; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) p += `<rect x="${i * 25}" y="${j * 25}" width="25" height="25"/>`; return `<g fill="${INK}">${p}</g>`; } },
    tri: { s: 1, d: () => `<polygon points="0,0 62,0 0,62" fill="${INK}"/>` },
    half: { s: 1, d: () => `<rect x="0" y="0" width="50" height="100" fill="${INK}"/>` },
    cross: { s: 4, d: () => `<g fill="${INK}"><rect x="40" y="12" width="20" height="76"/><rect x="12" y="40" width="76" height="20"/></g>` },
    arrow: { s: 1, d: () => `<polygon points="50,10 82,48 62,48 62,90 38,90 38,48 18,48" fill="${INK}"/>` },
    circle: { s: 4, d: () => `<circle cx="50" cy="50" r="28" fill="none" stroke="${INK}" stroke-width="7"/>` },
    diag: { s: 2, d: () => `<g stroke="${INK}" stroke-width="8"><line x1="-10" y1="30" x2="30" y2="-10"/><line x1="-10" y1="70" x2="70" y2="-10"/><line x1="-10" y1="110" x2="110" y2="-10"/><line x1="30" y1="110" x2="110" y2="30"/><line x1="70" y1="110" x2="110" y2="70"/></g>` },
  };
  V.PAT = PAT;
  const patSVG = id => `<svg x="0" y="0" width="100" height="100" viewBox="0 0 100 100" overflow="hidden"><rect x="0" y="0" width="100" height="100" fill="var(--paper)"/>${PAT[id].d()}</svg><rect x="0" y="0" width="100" height="100" fill="none" stroke="${INK}" stroke-width="4"/>`;

  // 11 cube nets (cells as [col,row])
  const NETS = [
    [[0, 1], [1, 1], [2, 1], [3, 1], [0, 0], [0, 2]], [[0, 1], [1, 1], [2, 1], [3, 1], [1, 0], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [3, 1], [0, 0], [1, 2]], [[0, 1], [1, 1], [2, 1], [3, 1], [0, 0], [2, 2]],
    [[0, 1], [1, 1], [2, 1], [3, 1], [0, 0], [3, 2]], [[0, 1], [1, 1], [2, 1], [3, 1], [1, 0], [2, 2]],
    [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [2, 2]].map(x => x), [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]],
    [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]], [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [1, 2]],
  ];
  const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const vneg = a => [-a[0], -a[1], -a[2]];
  const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const veq = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  const mmul = (M, v) => [vdot(M[0], v), vdot(M[1], v), vdot(M[2], v)];
  const mm = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));

  // fold: returns per cell {u,v,n} (net x→u, net y(down)→v)
  function fold(cells) {
    const key = c => c[0] + ',' + c[1];
    const map = {}; cells.forEach((c, i) => map[key(c)] = i);
    const fr = new Array(cells.length); fr[0] = { u: [1, 0, 0], v: [0, -1, 0], n: [0, 0, 1] };
    const q = [0];
    while (q.length) {
      const i = q.shift(); const [x, y] = cells[i]; const f = fr[i];
      const nb = [[1, 0, () => ({ u: vneg(f.n), v: f.v, n: f.u })], [-1, 0, () => ({ u: f.n, v: f.v, n: vneg(f.u) })],
                  [0, 1, () => ({ u: f.u, v: vneg(f.n), n: f.v })], [0, -1, () => ({ u: f.u, v: f.n, n: vneg(f.v) })]];
      for (const [dx, dy, mk] of nb) { const j = map[key([x + dx, y + dy])]; if (j != null && !fr[j]) { fr[j] = mk(); q.push(j); } }
    }
    return fr;
  }
  // 24 rotation matrices
  const ROTS = (() => {
    const Rx = [[1, 0, 0], [0, 0, -1], [0, 1, 0]], Ry = [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], Rz = [[0, -1, 0], [1, 0, 0], [0, 0, 1]];
    const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; const seen = {}; const out = []; const q = [I];
    while (q.length) { const M = q.shift(); const k = JSON.stringify(M); if (seen[k]) continue; seen[k] = 1; out.push(M); for (const R of [Rx, Ry, Rz]) q.push(mm(R, M)); }
    return out;
  })();
  const SLOTS = [ // top, front, right (viewer at (1,-1,1))
    { n: [0, 0, 1], u: [1, 0, 0] }, { n: [0, -1, 0], u: [1, 0, 0] }, { n: [1, 0, 0], u: [0, 1, 0] }];
  SLOTS.forEach(s => s.v = vcross(s.u, s.n));
  const rotK = (s, k) => { let u = s.u, v = s.v; for (let i = 0; i < k; i++) { const nu = v; const nv = vneg(u); u = nu; v = nv; } return { u, v }; };
  const canonK = (pid, k) => k % (4 / PAT[pid].s);

  function viewsOf(pats, frames) { // all 24 signatures
    const out = [];
    for (const R of ROTS) {
      const sig = [];
      for (const s of SLOTS) {
        const i = frames.findIndex(f => veq(mmul(R, f.n), s.n)); const u = mmul(R, frames[i].u);
        let k = 0; for (; k < 4; k++) if (veq(rotK(s, k).u, u)) break;
        sig.push([pats[i], canonK(pats[i], k)]);
      }
      out.push(sig);
    }
    return out;
  }
  const sigKey = sig => sig.map(([p, k]) => p + ':' + k).join('|');

  // isometric drawing of a signature
  const r3 = Math.sqrt(3);
  const proj = p => { const sx = (p[0] + p[1]) / Math.SQRT2; const sy = -((-p[0] + p[1] + 2 * p[2]) / Math.sqrt(6)); return [sx, sy]; };
  Object.assign(V, { NETS, fold, patSVG, ROTS, viewsOf, sigKey, SLOTS, rotK, canonK });
  V.cubeSVG = (sig, size = 96) => {
    let g = '';
    SLOTS.forEach((s, idx) => {
      const [pid, k] = sig[idx]; const { u, v } = rotK(s, k);
      const c = vadd([0.5, 0.5, 0.5], s.n.map(x => x / 2));
      const o = [c[0] - (u[0] + v[0]) / 2, c[1] - (u[1] + v[1]) / 2, c[2] - (u[2] + v[2]) / 2];
      const P0 = proj(o), Pu = proj(vadd(o, u)), Pv = proj(vadd(o, v));
      const a = (Pu[0] - P0[0]) / 100, b = (Pu[1] - P0[1]) / 100, cc = (Pv[0] - P0[0]) / 100, d = (Pv[1] - P0[1]) / 100;
      g += `<g transform="matrix(${a} ${b} ${cc} ${d} ${P0[0]} ${P0[1]})">${patSVG(pid)}</g>`;
    });
    // bounding box: x from proj(0,0,·) ... compute
    const pts = []; for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) pts.push(proj([x, y, z]));
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const mx = Math.min(...xs), Mx = Math.max(...xs), my = Math.min(...ys), My = Math.max(...ys);
    const pad = 0.06;
    return `<svg class="cube" viewBox="${mx - pad} ${my - pad} ${Mx - mx + 2 * pad} ${My - my + 2 * pad}" width="${size}" height="${size * (My - my + 2 * pad) / (Mx - mx + 2 * pad)}" style="stroke-linejoin:round"><g style="vector-effect:non-scaling-stroke">${g}</g></svg>`;
  };
  V.netSVG = (cells, pats, cell = 56) => {
    const W = Math.max(...cells.map(c => c[0])) + 1, H = Math.max(...cells.map(c => c[1])) + 1;
    let g = ''; cells.forEach((c, i) => { g += `<g transform="translate(${c[0] * 100} ${c[1] * 100})">${patSVG(pats[i])}</g>`; });
    return `<svg class="net" viewBox="-3 -3 ${W * 100 + 6} ${H * 100 + 6}" width="${W * cell}" height="${H * cell}">${g}</svg>`;
  };
  V.cubeQuestion = (level = 3) => {
    const pool = Object.keys(PAT); let pats;
    do { pats = U.sample(pool, 6); } while (pats.filter(p => PAT[p].s < 4).length < 3);
    let cells = U.pick(NETS); // random reflection / rotation of the net
    if (U.chance(.5)) { const w = Math.max(...cells.map(c => c[0])); cells = cells.map(([x, y]) => [w - x, y]); }
    if (U.chance(.5)) { const h = Math.max(...cells.map(c => c[1])); cells = cells.map(([x, y]) => [x, h - y]); }
    const frames = fold(cells);
    const views = viewsOf(pats, frames); const valid = new Set(views.map(sigKey));
    const correct = U.pick(views);
    // opposite pairs
    const opp = {}; frames.forEach((f, i) => frames.forEach((g, j) => { if (veq(f.n, vneg(g.n))) opp[pats[i]] = pats[j]; }));
    const wrongs = []; let guard = 0;
    while (wrongs.length < 4 && guard++ < 400) {
      const base = U.pick(views); const w = base.map(x => x.slice()); const m = level <= 1 ? 0 : level === 2 ? U.pick([0, 2]) : U.ri(0, 2); const slot = U.ri(0, 2);
      if (m === 0) { w[slot][0] = opp[w[slot][0]]; w[slot][1] = canonK(w[slot][0], U.ri(0, 3)); }
      else if (m === 1) { const p = w[slot][0]; if (PAT[p].s === 4) continue; w[slot][1] = canonK(p, w[slot][1] + U.pick([1, 2, 3])); }
      else { const o = (slot + U.ri(1, 2)) % 3; const t = w[slot][0]; w[slot][0] = w[o][0]; w[o][0] = t; w[slot][1] = canonK(w[slot][0], w[slot][1]); w[o][1] = canonK(w[o][0], w[o][1]); }
      // ensure visible faces distinct and not valid
      if (new Set(w.map(x => x[0])).size < 3) continue;
      const k = sigKey(w); if (valid.has(k) || wrongs.some(x => sigKey(x) === k)) continue;
      wrongs.push(w);
    }
    const all = U.shuffle([correct, ...wrongs]);
    return { cells, pats, sigs: all, options: all.map(s => V.cubeSVG(s)), answer: all.indexOf(correct), opp, nValid: all.filter(x => valid.has(sigKey(x))).length };
  };

  /* ---------------- charts ---------------- */
  V.barChart = (labels, values, unit = '', max = null) => {
    const W = 420, H = 222, L = 36, B = 24, T = 24; const M = max || Math.ceil(Math.max(...values) * 1.2 / 50) * 50;
    const bw = (W - L - 10) / labels.length; let g = '';
    for (let i = 0; i <= 4; i++) { const y = T + (H - T - B) * (1 - i / 4); g += `<line x1="${L}" x2="${W - 4}" y1="${y}" y2="${y}" class="gl"/><text x="${L - 6}" y="${y + 3}" class="ax" text-anchor="end">${Math.round(M * i / 4)}</text>`; }
    labels.forEach((lb, i) => { const h = (H - T - B) * values[i] / M; const x = L + i * bw + bw * 0.3; g += `<rect x="${x}" y="${H - B - h}" width="${bw * 0.4}" height="${h}" class="bar"/><text x="${x + bw * 0.2}" y="${H - B - h - 5}" text-anchor="middle" class="vl">${values[i]}</text><text x="${x + bw * 0.2}" y="${H - 6}" text-anchor="middle" class="ax">${lb}</text>`; });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><text x="${L - 30}" y="10" class="ax">${unit}</text>${g}</svg>`;
  };
  V.groupBar = (groups, series, data) => { // data[s][g]
    const W = 460, H = 230, L = 40, B = 40, T = 12; const M = Math.ceil(Math.max(...data.flat()) * 1.15 / 10) * 10;
    const gw = (W - L - 10) / groups.length; const bw = gw * 0.7 / series.length; let g = '';
    for (let i = 0; i <= 4; i++) { const y = T + (H - T - B) * (1 - i / 4); g += `<line x1="${L}" x2="${W - 4}" y1="${y}" y2="${y}" class="gl"/><text x="${L - 6}" y="${y + 3}" class="ax" text-anchor="end">${Math.round(M * i / 4)}</text>`; }
    groups.forEach((gr, gi) => { series.forEach((s, si) => { const v = data[si][gi]; const h = (H - T - B) * v / M; const x = L + gi * gw + gw * 0.15 + si * bw; g += `<rect x="${x}" y="${H - B - h}" width="${bw - 2}" height="${h}" class="bar s${si}"/><text x="${x + bw / 2 - 1}" y="${H - B - h - 4}" text-anchor="middle" class="vl sm">${v}</text>`; }); g += `<text x="${L + gi * gw + gw / 2}" y="${H - B + 14}" text-anchor="middle" class="ax">${gr}</text>`; });
    let leg = ''; series.forEach((s, si) => { leg += `<rect x="${L + si * 110}" y="${H - 14}" width="10" height="10" class="bar s${si}"/><text x="${L + si * 110 + 14}" y="${H - 5}" class="ax">${s}</text>`; });
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g}${leg}</svg>`;
  };
  V.table = (head, rows) => `<table class="dtab"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

  /* ---------------- symbols (CTC figures) ---------------- */
  const SYM = {
    tri: (x, y, r, f) => `<polygon points="${x},${y - r} ${x + r * .95},${y + r * .75} ${x - r * .95},${y + r * .75}" ${f ? `fill="${INK}"` : `fill="none" stroke="${INK}" stroke-width="2.6"`}/>`,
    dia: (x, y, r, f) => `<polygon points="${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}" ${f ? `fill="${INK}"` : `fill="none" stroke="${INK}" stroke-width="2.6"`}/>`,
    cir: (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r * .85}" ${f ? `fill="${INK}"` : `fill="none" stroke="${INK}" stroke-width="2.6"`}/>`,
    sq: (x, y, r, f) => `<rect x="${x - r * .8}" y="${y - r * .8}" width="${r * 1.6}" height="${r * 1.6}" ${f ? `fill="${INK}"` : `fill="none" stroke="${INK}" stroke-width="2.6"`}/>`,
    star: (x, y, r, f) => { let p = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r * .45 : r; p += `${x + rr * Math.cos(a)},${y + rr * Math.sin(a)} `; } return `<polygon points="${p}" ${f ? `fill="${INK}"` : `fill="none" stroke="${INK}" stroke-width="2.4"`} stroke-linejoin="round"/>`; },
  };
  V.SYM = SYM;
  // box with items [{s,f,x,y}] in a 100x100 box
  V.box = (items, size = 74, extra = '') => `<svg viewBox="0 0 100 100" width="${size}" height="${size}" class="symbox ${extra}"><rect x="2" y="2" width="96" height="96" fill="var(--paper)" stroke="${INK}" stroke-width="2.5"/>${items.map(it => SYM[it.s](it.x, it.y, it.r || 11, it.f)).join('')}</svg>`;
  V.qbox = (size = 74) => `<svg viewBox="0 0 100 100" width="${size}" height="${size}" class="symbox"><rect x="2" y="2" width="96" height="96" fill="var(--qfill)" stroke="${INK}" stroke-width="2.5"/><text x="50" y="66" text-anchor="middle" font-size="44" fill="var(--muted)">?</text></svg>`;

  /* ---------------- SIG box net ---------------- */
  V.boxNet = () => `<svg viewBox="0 0 420 260" width="420" height="260" class="boxnet">
   <g fill="var(--qfill)" stroke="${INK}" stroke-width="1.2"><rect x="95" y="10" width="105" height="85"/><rect x="200" y="112" width="85" height="110"/></g>
   <g fill="none" stroke="${INK}" stroke-width="1.2"><rect x="15" y="95" width="390" height="17"/><line x1="95" y1="95" x2="95" y2="112"/><line x1="200" y1="95" x2="200" y2="112"/><line x1="285" y1="95" x2="285" y2="112"/></g>
   <line x1="5" y1="10" x2="5" y2="112" stroke="${INK}"/><text x="-2" y="64" class="ax" text-anchor="end">a</text>
   <line x1="412" y1="95" x2="412" y2="222" stroke="${INK}"/><text x="418" y="162" class="ax">b</text>
   <line x1="15" y1="240" x2="405" y2="240" stroke="${INK}"/><text x="210" y="255" class="ax" text-anchor="middle">c</text></svg>`;

  /* ---------------- skyscraper grid ---------------- */
  V.sky = (n, shaded, labels, clues) => { // clues: {top:[],bottom:[],left:[],right:[]} (null = none)
    const c = 30, o = 26; let g = '';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) {
      const sh = shaded.some(([a, b]) => a === r && b === k); const lb = labels[r + ',' + k] || '';
      g += `<rect x="${o + k * c}" y="${o + r * c}" width="${c}" height="${c}" fill="${sh ? 'var(--shade)' : 'var(--paper)'}" stroke="${INK}" stroke-width="1"/>${lb ? `<text x="${o + k * c + c / 2}" y="${o + r * c + c / 2 + 5}" text-anchor="middle" class="vl">${lb}</text>` : ''}`;
    }
    const T = (x, y, t) => t != null ? `<text x="${x}" y="${y}" text-anchor="middle" class="vl b">${t}</text>` : '';
    for (let i = 0; i < n; i++) { g += T(o + i * c + c / 2, o - 8, clues.top[i]) + T(o + i * c + c / 2, o + n * c + 18, clues.bottom[i]) + T(o - 12, o + i * c + c / 2 + 5, clues.left[i]) + T(o + n * c + 12, o + i * c + c / 2 + 5, clues.right[i]); }
    const S = o * 2 + n * c; return `<svg viewBox="0 0 ${S} ${S}" width="${S * 1.3}" height="${S * 1.3}" class="sky">${g}</svg>`;
  };

  /* ---------------- pentominoes (Shape Match) ---------------- */
  const PENTA = {
    F: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]], I: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], L: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]],
    N: [[1, 0], [1, 1], [0, 2], [1, 2], [0, 3]], P: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], T: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]],
    U: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], V: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], W: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]],
    X: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], Y: [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]], Z: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]],
  };
  const norm = cells => { const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1])); return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
  const rot90 = cells => norm(cells.map(([x, y]) => [-y, x]));
  const mirror = cells => norm(cells.map(([x, y]) => [-x, y]));
  const ckey = cells => norm(cells).map(c => c.join(',')).join(';');
  V.penta = { PENTA, norm, rot90, mirror, ckey };
  // all fixed orientations of a free pentomino (distinct)
  V.orients = name => { const out = []; const seen = new Set(); let c = norm(PENTA[name]); for (let m = 0; m < 2; m++) { for (let r = 0; r < 4; r++) { const k = ckey(c); if (!seen.has(k)) { seen.add(k); out.push(c); } c = rot90(c); } c = mirror(c); } return out; };
  V.shapeSVG = (cells, size = 64) => { const c = 12, W = 5 * c; const w = Math.max(...cells.map(x => x[0])) + 1, h = Math.max(...cells.map(x => x[1])) + 1; const ox = (W - w * c) / 2, oy = (W - h * c) / 2; return `<svg viewBox="-4 -4 ${W + 8} ${W + 8}" width="${size}" height="${size}" class="pento">${cells.map(([x, y]) => `<rect x="${ox + x * c + .8}" y="${oy + y * c + .8}" width="${c - 1.6}" height="${c - 1.6}" rx="1" fill="${INK}"/>`).join('')}</svg>`; };

  /* ---------------- ABC grid ---------------- */
  V.abcGrid = (opts = {}) => { // opts: highlight row, distort {type, rows}, hidden
    const L = 'ABCDEFGHIJKLM'.split(''), R = 'NOPQRSTUVWXYZ'.split('');
    let left = L.slice(), right = R.slice(), nums = U.range(1, 13).map(String);
    const d = opts.distort;
    if (d) {
      if (d.type === 'slide') { right = right.slice(d.k).concat(right.slice(0, d.k)); }
      if (d.type === 'swap') { for (const [a, b] of d.pairs) { const t = left[a]; left[a] = left[b]; left[b] = t; } }
      if (d.type === 'wrong') { for (const [i, ch, side] of d.cells) { if (side === 'L') left[i] = ch; else right[i] = ch; } }
      if (d.type === 'blank') { for (const [i, side] of d.cells) { if (side === 'L') left[i] = ''; else right[i] = ''; } }
      if (d.type === 'symbol') { for (const [i, ch, side] of d.cells) { if (side === 'L') left[i] = ch; else right[i] = ch; } }
      if (d.type === 'nums') { nums = d.nums; }
    }
    if (opts.hidden) return `<div class="abc hidden"><div class="abc-hide">Grid hidden</div></div>`;
    let h = '<div class="abc">';
    for (let i = 0; i < 13; i++) { const hl = opts.row === i + 1 ? ' hl' : ''; h += `<div class="abc-r${hl}"><span class="abc-n">${nums[i]}</span><span class="abc-c">${left[i]}</span><span class="abc-c">${right[i]}</span></div>`; }
    return h + '</div>';
  };

  G.V = V;
})(window);
