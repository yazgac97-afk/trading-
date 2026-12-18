/* ===== Interactive labs: 3D cube folding, skyscraper solver, Bayes table, ABC Training Academy, Shape-Match coach ===== */
(function (G) {
  'use strict';
  const U = G.U, V = G.V, t = k => G.t(k); const LABS = G.LABS = {};
  const $ = (s, el = document) => el.querySelector(s);
  const tr = () => G.LANG.ui === 'tr';
  LABS.open = (kind, q) => { LABS.ctx = q ? JSON.parse(JSON.stringify(q)) : null; G.go('#/lab/' + kind); };

  // =========================================================== CUBE LAB (CSS 3D, nested hinges)
  const S = 100;
  const vneg = a => a.map(x => -x), veq = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  LABS.cube = (el) => {
    let st = { cells: null, pats: null, ang: [], speed: 1, trans: false, sel: null, rx: -24, ry: -32, sigs: null, user: null, answer: null, netIdx: 0 };
    const ctx = LABS.ctx && LABS.ctx.meta && LABS.ctx.meta.cube ? LABS.ctx : null;
    const load = (cells, pats) => { st.cells = cells; st.pats = pats; st.frames = V.fold(cells); st.order = bfs(cells); st.ang = cells.map(() => 0); st.sel = null; };
    const bfs = cells => { const key = c => c[0] + ',' + c[1]; const map = {}; cells.forEach((c, i) => map[key(c)] = i); const par = new Array(cells.length).fill(-1); const ord = [0]; const seen = new Set([0]); for (let h = 0; h < ord.length; h++) { const i = ord[h]; const [x, y] = cells[i]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = map[key([x + dx, y + dy])]; if (j != null && !seen.has(j)) { seen.add(j); par[j] = i; ord.push(j); } } } st.par = par; return ord; };
    const newNet = (idx) => { const pool = Object.keys(V.PAT); let pats; do { pats = U.sample(pool, 6); } while (pats.filter(p => V.PAT[p].s < 4).length < 3); load(V.NETS[idx != null ? idx : U.ri(0, 10)], pats); st.sigs = null; };
    if (ctx) { load(ctx.meta.cube.cells, ctx.meta.cube.pats); st.sigs = ctx.meta.cube.sigs; st.answer = ctx.answer; st.user = LABS.ctx._user; } else newNet(0);
    const faceHTML = i => { const kids = st.order.filter(j => st.par[j] === i); const [x, y] = st.cells[i]; const a = st.ang[i];
      let tf = ''; if (i !== st.order[0]) { const [px, py] = st.cells[st.par[i]]; const dx = x - px, dy = y - py; const deg = 90 * a;
        if (dx === 1) tf = `left:${S}px;top:0;transform-origin:0 50%;transform:rotateY(${deg}deg)`; else if (dx === -1) tf = `left:${-S}px;top:0;transform-origin:100% 50%;transform:rotateY(${-deg}deg)`; else if (dy === 1) tf = `left:0;top:${S}px;transform-origin:50% 0;transform:rotateX(${-deg}deg)`; else tf = `left:0;top:${-S}px;transform-origin:50% 100%;transform:rotateX(${deg}deg)`; }
      let hl = ''; if (st.sel != null && st.sel !== i) { const fs = st.frames[st.sel], fi = st.frames[i]; if (veq(fi.n, vneg(fs.n))) hl = $('#hlO', el) && $('#hlO', el).checked ? 'hl-opp' : ''; else hl = $('#hlA', el) && $('#hlA', el).checked ? 'hl-adj' : ''; } else if (st.sel === i) hl = 'hl-sel';
      return `<div class="c3-face ${hl}" data-f="${i}" style="${i === st.order[0] ? 'left:0;top:0' : 'position:absolute;' + tf}"><div class="fs"><svg viewBox="0 0 100 100">${V.patSVG(st.pats[i])}</svg><span class="fl">${i + 1}▲</span></div>${kids.map(faceHTML).join('')}</div>`; };
    const draw = () => {
      const minx = Math.min(...st.cells.map(c => c[0])), miny = Math.min(...st.cells.map(c => c[1]));
      const base = st.cells[st.order[0]]; const done = st.ang.every(a => a >= 1);
      const z = done ? S / 2 : 0;
      $('#c3', el).className = 'cube3d' + (st.trans ? ' trans' : '');
      $('#c3', el).innerHTML = `<div class="c3-world" style="transform: rotateX(${st.rx}deg) rotateY(${st.ry}deg) translateZ(${z}px)">${faceHTML(st.order[0])}</div>`;
      $('#c3', el).querySelectorAll('.c3-face').forEach(f => f.addEventListener('click', e => { e.stopPropagation(); const i = +f.dataset.f; st.sel = st.sel === i ? null : i; draw(); info(); }));
    };
    const info = () => {
      const opp = {}; st.frames.forEach((f, i) => st.frames.forEach((g, j) => { if (veq(f.n, vneg(g.n))) opp[i] = j; }));
      let h = `<div class="kv"><dt>${tr() ? 'Karşılıklı çiftler' : 'Opposite pairs'}</dt><dd>${[...new Set(Object.keys(opp).map(i => [Math.min(+i, opp[i]), Math.max(+i, opp[i])].map(x => x + 1).join('–')))].join(' · ')}</dd>`;
      if (st.sel != null) h += `<dt>${tr() ? 'Seçili yüz' : 'Selected face'}</dt><dd>${st.sel + 1}</dd><dt>${tr() ? 'Karşısı' : 'Opposite'}</dt><dd>${opp[st.sel] + 1}</dd>`;
      const views = V.viewsOf(st.pats, st.frames); h += `<dt>${t('rotations')}</dt><dd>${V.ROTS.length} → ${new Set(views.map(V.sigKey)).size} ${tr() ? 'farklı görünüm' : 'distinct views'}</dd></div>`;
      if (st.sigs) { h += `<h2>${tr() ? 'Seçenek analizi' : 'Option analysis'}</h2>` + st.sigs.map((sg, i) => `<div style="display:flex;gap:8px;align-items:center;border-bottom:1px solid var(--line);padding:4px 0">${V.cubeSVG(sg, 54)}<div style="font-size:calc(var(--fs-ui)*0.8929)"><b>${'ABCDE'[i]}${i === st.answer ? ' ✓' : ''}${st.user === i && i !== st.answer ? ` (${tr() ? 'senin seçimin' : 'your choice'})` : ''}</b><br>${LABS.cubeWhy(st.pats, st.frames, sg)}</div></div>`).join(''); }
      $('#c3i', el).innerHTML = h;
    };
    el.innerHTML = `<div class="wpage"><h1>${t('cube')}</h1><div class="lab"><div><div id="c3"></div><div class="vis-center" style="margin-top:8px" id="c3net"></div></div>
      <div class="lab-ctl pnl"><div class="pb lab-ctl"><div class="row"><button class="tbtn pri" id="fold">${t('fold')}</button><button class="tbtn" id="unfold">${t('unfold')}</button><button class="tbtn" id="step">${t('stepFold')} ›</button></div>
      <label>${t('speed')} <input type="range" id="spd" min="0.25" max="3" step="0.25" value="1"></label>
      <label class="row"><input type="checkbox" id="tr"> ${t('transparent')}</label><label class="row"><input type="checkbox" id="hlO" checked> ${t('opposite')}</label><label class="row"><input type="checkbox" id="hlA"> ${t('adjacent')}</label>
      <div class="row"><select id="netSel">${V.NETS.map((_, i) => `<option value="${i}">${tr() ? 'Açınım' : 'Net'} ${i + 1}</option>`).join('')}</select><button class="tbtn" id="nn">${t('newNet')}</button></div>
      <div class="row"><button class="tbtn" id="vL">⟲</button><button class="tbtn" id="vR">⟳</button><button class="tbtn" id="vU">⤒</button><button class="tbtn" id="vD">⤓</button><button class="tbtn" id="vT">${tr() ? 'Üstten' : 'Top'}</button></div>
      <p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${tr() ? 'Sürükleyerek döndür; bir yüze tıklayarak karşı/komşu yüzleri vurgula. ▲ her yüzün açınımdaki "yukarı" yönünü gösterir.' : 'Drag to rotate; click a face to highlight its opposite / adjacent faces. ▲ marks each face\'s "up" direction on the net.'}</p>
      <div id="c3i"></div></div></div></div></div>`;
    const netDraw = () => { $('#c3net', el).innerHTML = V.netSVG(st.cells, st.pats, 40); };
    let anim = null; const animate = (targets) => { cancelAnimationFrame(anim); const from = st.ang.slice(); const t0 = performance.now(); const dur = 900 / st.speed; const tick = now => { const p = Math.min(1, (now - t0) / dur); const e = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; st.ang = from.map((a, i) => a + (targets[i] - a) * e); draw(); if (p < 1) anim = requestAnimationFrame(tick); }; anim = requestAnimationFrame(tick); };
    $('#fold', el).onclick = () => animate(st.cells.map(() => 1)); $('#unfold', el).onclick = () => animate(st.cells.map(() => 0));
    $('#step', el).onclick = () => { const nxt = st.order.slice(1).find(i => st.ang[i] < 1); if (nxt == null) return; const tg = st.ang.slice(); tg[nxt] = 1; animate(tg); };
    $('#spd', el).oninput = e => st.speed = +e.target.value; $('#tr', el).onchange = e => { st.trans = e.target.checked; draw(); };
    $('#hlO', el).onchange = draw; $('#hlA', el).onchange = draw;
    $('#nn', el).onclick = () => { newNet(+$('#netSel', el).value); netDraw(); draw(); info(); }; $('#netSel', el).onchange = () => $('#nn', el).click();
    const rot = (dx, dy) => { st.rx = Math.max(-89, Math.min(89, st.rx + dy)); st.ry += dx; draw(); };
    $('#vL', el).onclick = () => rot(-90, 0); $('#vR', el).onclick = () => rot(90, 0); $('#vU', el).onclick = () => rot(0, 30); $('#vD', el).onclick = () => rot(0, -30); $('#vT', el).onclick = () => { st.rx = -89; st.ry = 0; draw(); };
    let drag = null; const c3 = $('#c3', el);
    c3.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; c3.setPointerCapture(e.pointerId); });
    c3.addEventListener('pointermove', e => { if (!drag) return; rot((e.clientX - drag[0]) * .5, -(e.clientY - drag[1]) * .5); drag = [e.clientX, e.clientY]; });
    c3.addEventListener('pointerup', () => drag = null);
    LABS._cube = { st, draw, info, animate, rot, newNet, netDraw, el, bfs };
    netDraw(); draw(); info();
  };
  // why is a cube option right or wrong (computed, not hard-coded)
  LABS.cubeWhy = (pats, frames, sig) => {
    const views = V.viewsOf(pats, frames); const keys = new Set(views.map(V.sigKey)); const T = tr();
    if (keys.has(V.sigKey(sig))) return T ? 'Geçerli: bu köşe açınımın bir dönmesidir.' : 'Valid: this corner is a rotation of the folded net.';
    const idx = p => pats.indexOf(p); const n = p => frames[idx(p)].n;
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) if (veq(n(sig[a][0]), vneg(n(sig[b][0])))) return T ? `Geçersiz: ${idx(sig[a][0]) + 1} ve ${idx(sig[b][0]) + 1} numaralı yüzler karşılıklıdır, birlikte görünemez.` : `Invalid: faces ${idx(sig[a][0]) + 1} and ${idx(sig[b][0]) + 1} are opposite and can never be seen together.`;
    const same = views.filter(v => v.map(x => x[0]).join() === sig.map(x => x[0]).join());
    if (same.length) { const v = same[0]; const s = [0, 1, 2].find(i => v[i][1] !== sig[i][1]); return T ? `Geçersiz: üç yüz doğru yerde ama ${idx(sig[s][0]) + 1} numaralı yüzün deseni yanlış yöne dönük (dönme hatası).` : `Invalid: the three faces are in the right places but face ${idx(sig[s][0]) + 1} is turned the wrong way (rotation error).`; }
    return T ? 'Geçersiz: bu üç yüz köşe etrafında ayna sırasında (saat yönünün tersi) duruyor — katlama ayna görüntüsü üretemez.' : 'Invalid: these three faces appear in mirror order around the corner — folding can never produce a mirror image.';
  };

  // =========================================================== SKYSCRAPER LAB
  LABS.sky = el => {
    let P = LABS.ctx && LABS.ctx.meta && LABS.ctx.meta.sky ? LABS.ctx.meta.sky : null;
    const fresh = () => { const q = G.GEN.sig_sky(); P = q.meta.sky; };
    if (!P) fresh();
    let user, sel = null, log = [], newCell = null, replayT = null;
    const SH = (r, c) => P.shaded.some(([a, b]) => a === r && b === c);
    const clueList = () => { const out = []; ['top', 'bottom', 'left', 'right'].forEach(s => P.clues[s].forEach((v, i) => { if (v != null) out.push([s, i, v]); })); return out; };
    const consistent = (fixed, skip) => G.SKY.LS4.filter(g => clueList().every((cl, k) => k === skip || G.SKY.clueOf(g, P.shaded, cl[0], cl[1]) === cl[2]) && fixed.every(([r, c, v]) => g[r][c] === v));
    const cands = (sq) => { const cs = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => new Set())); sq.forEach(g => g.forEach((row, r) => row.forEach((v, c) => cs[r][c].add(v)))); return cs; };
    const reset = () => { user = Array.from({ length: 4 }, () => new Array(4).fill(null)); log = []; newCell = null; sel = null; };
    reset();
    const fixedList = () => { const f = []; user.forEach((row, r) => row.forEach((v, c) => { if (v != null) f.push([r, c, v]); })); return f; };
    const sideName = s => tr() ? { top: 'üst', bottom: 'alt', left: 'sol', right: 'sağ' }[s] : s;
    const nextDeduction = () => {
      const fx = fixedList(); const sq = consistent(fx); const cs = cands(sq); const cl = clueList(); let fallback = null;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (user[r][c] == null && cs[r][c].size === 1) {
        const v = [...cs[r][c]][0]; let resp = null; for (let k = 0; k < cl.length; k++) { const s2 = consistent(fx, k); if (cands(s2)[r][c].size > 1) { resp = cl[k]; break; } }
        const lab = P.labels[r + ',' + c]; const where = (lab ? lab + ' ' : '') + `(r${r + 1}, c${c + 1})`;
        const rowFull = [0, 1, 2, 3].filter(k => k !== c && user[r][k] != null).length === 3, colFull = [0, 1, 2, 3].filter(k => k !== r && user[k][c] != null).length === 3;
        let why;
        if (resp) why = tr() ? `${sideName(resp[0])} ${resp[0] === 'top' || resp[0] === 'bottom' ? (resp[1] + 1) + '. sütun' : (resp[1] + 1) + '. satır'} ipucu ${resp[2]} bu değeri zorlar` : `forced by the ${resp[0]} clue ${resp[2]} on ${resp[0] === 'top' || resp[0] === 'bottom' ? 'column' : 'row'} ${resp[1] + 1}`;
        else if (rowFull || colFull) why = tr() ? 'satır/sütunda kalan tek değer (her değer bir kez)' : 'the only value left in its row/column (each value once)';
        else why = tr() ? 'birden fazla ipucunun birleşimiyle zorunlu: ipuçlarına uyan her düzende bu hücre aynı' : 'forced by several clues together: every arrangement that fits the clues has this value here';
        const d = { r, c, v, text: `${where} = ${v}: ${why}.` };
        if (resp || rowFull || colFull) return d; if (!fallback) fallback = d;
      }
      return fallback;
    };
    const draw = () => {
      const fx = fixedList(); const sq = consistent(fx); const cs = cands(sq);
      const cl = (s, i) => { const v = P.clues[s][i]; return v == null ? '' : v; };
      let h = `<div class="skyg" style="grid-template-columns: 22px repeat(4, 54px) 22px"><div></div>${[0, 1, 2, 3].map(i => `<div class="cl">${cl('top', i)}</div>`).join('')}<div></div>`;
      for (let r = 0; r < 4; r++) { h += `<div class="cl side">${cl('left', r)}</div>`; for (let c = 0; c < 4; c++) { const v = user[r][c]; const lab = P.labels[r + ',' + c] || '';
        h += `<div class="cell${SH(r, c) ? ' sh' : ''}${sel && sel[0] === r && sel[1] === c ? ' on' : ''}${newCell && newCell[0] === r && newCell[1] === c ? ' new' : ''}" data-r="${r}" data-c="${c}">${lab ? `<span class="lab">${lab}</span>` : ''}${v != null ? `<span class="v">${v}</span>` : $('#cnd', el) && !$('#cnd', el).checked ? '' : `<div class="cand">${[1, 2, 3, 4].map(k => cs[r][c].has(k) ? `<span>${k}</span>` : `<s>${k}</s>`).join('')}</div>`}</div>`; }
        h += `<div class="cl side">${cl('right', r)}</div>`; }
      h += `<div></div>${[0, 1, 2, 3].map(i => `<div class="cl">${cl('bottom', i)}</div>`).join('')}<div></div></div>`;
      $('#skg', el).innerHTML = h + (sq.length === 0 ? `<p class="neg center">${tr() ? 'Çelişki: girilen değerlerle uyumlu düzen yok.' : 'Contradiction: no arrangement fits the entries.'}</p>` : '');
      $('#dl', el).innerHTML = log.map((l, i) => `<div><b class="num">${i + 1}.</b> ${l}</div>`).join('') || `<span class="muted">—</span>`;
      const abc = ['A', 'B', 'C'].map(L => { const k = Object.keys(P.labels).find(k => P.labels[k] === L); const [r, c] = k.split(',').map(Number); return [L, cands(consistent([]))[r][c]]; });
      $('#ski', el).innerHTML = `<div class="kv">${abc.map(([L, s]) => `<dt>${L}</dt><dd>${[...s].join(' / ')}${s.size === 1 ? ' ✓' : ''}</dd>`).join('')}<dt>${tr() ? 'Uyumlu tam ızgara' : 'Consistent full grids'}</dt><dd>${consistent([]).length}</dd></div><p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${tr() ? 'Soru yalnızca A, B, C\'nin tek olmasını garanti eder; ızgaranın tamamı birden fazla şekilde dolabilir. Cevap BCA sırasıyla yazılır.' : 'The puzzle only guarantees A, B and C are unique; the full grid may have several completions. The answer is entered in BCA order.'}</p>`;
      el.querySelectorAll('.skyg .cell').forEach(d => d.onclick = () => { sel = [+d.dataset.r, +d.dataset.c]; draw(); });
    };
    el.innerHTML = `<div class="wpage"><h1>${t('sky')}</h1><div class="lab"><div><div id="skg"></div></div><div class="pnl"><div class="pb lab-ctl">
      <div class="row"><button class="tbtn pri" id="ded">${t('deduce')}</button><button class="tbtn" id="rp">${t('replayAll')}</button><button class="tbtn" id="rs">${t('resetGrid')}</button><button class="tbtn" id="np">${t('newPuzzle')}</button></div>
      <label class="row"><input type="checkbox" id="cnd" checked> ${t('candidates')}</label><p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${tr() ? 'Bir hücre seç, 1–4 tuşuyla değer gir, 0/Delete ile sil. Taralı hücredeki bina görünmez ve kimseyi gizlemez.' : 'Select a cell, type 1–4 to place, 0/Delete to clear. A building on a shaded cell is invisible and hides nothing.'}</p>
      <div id="ski"></div><h2>${tr() ? 'Çıkarım kaydı' : 'Deduction log'}</h2><div class="dedlog" id="dl"></div></div></div></div></div>`;
    $('#cnd', el).onchange = draw;
    $('#ded', el).onclick = () => { const d = nextDeduction(); if (!d) { log.push(tr() ? 'Zorunlu başka hücre yok; kalan hücreler ipuçlarıyla belirlenmiyor.' : 'No further forced cell; the remaining cells are not determined by the clues.'); draw(); return; } user[d.r][d.c] = d.v; newCell = [d.r, d.c]; log.push(d.text); draw(); };
    $('#rs', el).onclick = () => { clearInterval(replayT); reset(); draw(); };
    $('#np', el).onclick = () => { clearInterval(replayT); fresh(); reset(); draw(); };
    $('#rp', el).onclick = () => { clearInterval(replayT); reset(); draw(); replayT = setInterval(() => { const d = nextDeduction(); if (!d) { clearInterval(replayT); return; } user[d.r][d.c] = d.v; newCell = [d.r, d.c]; log.push(d.text); draw(); }, 900); (G.ENG._timers = G.ENG._timers || []).push(replayT); };
    G.ENG.setKeys(e => { if (!sel || document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return; const k = e.key; if (/^[1-4]$/.test(k)) { user[sel[0]][sel[1]] = +k; newCell = null; draw(); } if (k === '0' || k === 'Delete' || k === 'Backspace') { user[sel[0]][sel[1]] = null; draw(); } });
    draw();
  };

  // =========================================================== BAYES LAB
  LABS.bayes = el => {
    const q = LABS.ctx; let tbl = q && q.meta && q.meta.tbl ? q.meta.tbl : null;
    const pcts = q && !tbl ? (G.U.esc ? String(q.q).replace(/<[^>]+>/g, ' ') : '').match(/\d+(?:\.\d+)?(?=\s*%)/g) || [] : [];
    let prior = +(pcts[0] || 1), sens = +(pcts[1] || 90), fpr = +(pcts[2] || 9), N = 10000;
    const draw = () => {
      if (tbl) { // SIG profit table: highlight numerator / denominator cells
        let tot = 0, hit = 0; const rows = tbl.yrs.map((y, r) => `<tr><th>${y}</th>${tbl.units.map((u, c) => { const v = tbl.data[r][c]; const den = v > tbl.thr, num = den && c === tbl.tgt; if (den) tot++; if (num) hit++; return `<td class="num ${num ? 'num-hl' : den ? 'den-hl' : ''}">£${U.nf ? U.nf(v) : v}</td>`; }).join('')}</tr>`).join('');
        $('#bz', el).innerHTML = `<table class="dtab bayes"><tr><th></th>${tbl.units.map(u => `<th>${u}</th>`).join('')}</tr>${rows}</table>
          <p style="margin-top:10px"><span style="background:color-mix(in srgb,var(--good) 28%,var(--grid));padding:0 6px">${tr() ? 'pay' : 'numerator'}</span> <span style="background:color-mix(in srgb,var(--bid) 22%,var(--grid));padding:0 6px">${tr() ? 'paydanın geri kalanı' : 'rest of denominator'}</span></p>
          <p>$$P(\\text{${tbl.units[tbl.tgt]}} \\mid \\text{profit} > £${tbl.thr}) = \\frac{${hit}}{${tot}}$$</p><p class="muted" style="font-size:calc(var(--fs-ui)*0.8929)">${tr() ? 'Her hücre eşit olasılıkla seçilir, bu yüzden koşullu olasılık = koşulu sağlayan hücreler içinde hedef birimin payıdır.' : 'Every cell is equally likely, so the conditional probability is the target unit\'s share of the cells that satisfy the condition.'}</p>`;
        G.ENG.math(el); return;
      }
      const D = N * prior / 100, H = N - D, TP = D * sens / 100, FN = D - TP, FP = H * fpr / 100, TN = H - FP; const post = TP / (TP + FP);
      const f = x => U.round(x, 2);
      $('#bz', el).innerHTML = `<table class="dtab bayes"><tr><th></th><th>${tr() ? 'Test +' : 'Test +'}</th><th>${tr() ? 'Test −' : 'Test −'}</th><th>${tr() ? 'Toplam' : 'Total'}</th></tr>
        <tr><th>${tr() ? 'Durum var' : 'Condition'}</th><td class="num num-hl">${f(TP)}</td><td class="num">${f(FN)}</td><td class="num">${f(D)}</td></tr>
        <tr><th>${tr() ? 'Durum yok' : 'No condition'}</th><td class="num den-hl">${f(FP)}</td><td class="num">${f(TN)}</td><td class="num">${f(H)}</td></tr></table>
        <p>$$P(\\text{cond}\\mid +) = \\frac{TP}{TP+FP} = \\frac{${f(TP)}}{${f(TP)} + ${f(FP)}} = ${U.round(post, 4)}$$</p>
        <p class="muted" style="font-size:calc(var(--fs-ui)*0.8929)">${tr() ? 'Yeşil hücre pay, yeşil + mavi payda. Formül: ' : 'Green cell = numerator; green + blue = denominator. Formula: '}$\\frac{P(+\\mid C)P(C)}{P(+\\mid C)P(C)+P(+\\mid \\neg C)P(\\neg C)} = \\frac{${sens / 100}\\cdot${prior / 100}}{${sens / 100}\\cdot${prior / 100} + ${fpr / 100}\\cdot${U.round(1 - prior / 100, 4)}}$</p>`;
      G.ENG.math(el);
    };
    el.innerHTML = `<div class="wpage"><h1>Bayes</h1><div class="lab"><div class="pnl"><div class="pb" id="bz"></div></div><div class="pnl"><div class="pb lab-ctl">${tbl ? `<button class="tbtn" id="free">${tr() ? 'Serbest Bayes tablosu' : 'Free Bayes table'}</button>` : `
      <label>${tr() ? 'Önsel (taban oranı) %' : 'Prior (base rate) %'} <input type="number" id="b1" value="${prior}" step="0.1" min="0" max="100"></label>
      <label>${tr() ? 'Duyarlılık P(+|C) %' : 'Sensitivity P(+|C) %'} <input type="number" id="b2" value="${sens}" step="0.1" min="0" max="100"></label>
      <label>${tr() ? 'Yanlış pozitif P(+|¬C) %' : 'False-positive P(+|¬C) %'} <input type="number" id="b3" value="${fpr}" step="0.1" min="0" max="100"></label>
      <label>N <input type="number" id="b4" value="${N}" step="1000" min="100"></label>${q ? `<p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${tr() ? 'Değerler sorudaki yüzdelerden sırayla alındı; gerekirse düzelt.' : 'Values were taken in order from the percentages in the question; adjust if needed.'}</p>` : ''}`}</div></div></div></div>`;
    if (!tbl) ['b1', 'b2', 'b3', 'b4'].forEach(id => $('#' + id, el).oninput = () => { prior = +$('#b1', el).value; sens = +$('#b2', el).value; fpr = +$('#b3', el).value; N = +$('#b4', el).value || 10000; draw(); });
    else $('#free', el).onclick = () => { tbl = null; LABS.ctx = null; LABS.bayes(el); };
    draw();
  };

  // =========================================================== ABC TRAINING ACADEMY
  const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''); const rowOf = L => (LET.indexOf(L) % 13) + 1; const partner = L => LET[(LET.indexOf(L) + 13) % 26];
  const ABCQ = {
    l2r: () => { const L = U.pick(LET); return { q: `Row of <b>${L}</b>?`, a: String(rowOf(L)), letter: L, sol: `${L} is row ${rowOf(L)} (${LET.indexOf(L) < 13 ? 'left column A–M' : 'right column N–Z'}).` }; },
    r2l: () => { const r = U.ri(1, 13); return { q: `Letters on row <b>${r}</b>? (e.g. AN)`, a: LET[r - 1] + LET[r + 12], strFree: true, sol: `Row ${r}: ${LET[r - 1]} and ${LET[r + 12]}.` }; },
    opp: () => { const L = U.pick(LET); return { q: `Letter opposite <b>${L}</b>?`, a: partner(L), letter: L, sol: `${L} and ${partner(L)} share row ${rowOf(L)}.` }; },
    pl1: () => { const L = U.pick(LET), s = U.pick(['+', '-']), w = U.ri(1, 13); const v = s === '+' ? rowOf(L) - w : w - rowOf(L); return { q: `Winning row ${w}. P/L of <b>${L}${s}</b>?`, a: String(v), num: true, letter: L, bet: [[L, s]], w, sol: G.ABC.explainPL([[L, s]], w) }; },
    pl2: () => { const b = G.ABC.randBet(2), w = U.ri(1, 13); return { q: `Winning row ${w}. P/L of <b>${G.ABC.betStr(b)}</b>?`, a: String(G.ABC.pl(b, w)), num: true, letter: b[0][0], bet: b, w, sol: G.ABC.explainPL(b, w) }; },
    ev: () => { const b = G.ABC.randBet(); return { q: `EV of <b>${G.ABC.betStr(b)}</b> (winning row uniform on 1–13)?`, a: String(G.ABC.ev(b)), num: true, letter: b[0][0], bet: b, sol: `Replace w by E[w] = 7: ${G.ABC.explainPL(b, 7)}` }; },
    win: () => { const L = U.pick(LET), s = U.pick(['+', '-']), w = U.ri(1, 13); const v = s === '+' ? rowOf(L) - w : w - rowOf(L); return { q: `<b>${L}${s}</b> paid ${v}. Which row won?`, a: String(w), num: true, letter: L, sol: `${s === '+' ? 'r − w' : 'w − r'} = ${v} with r = ${rowOf(L)} → w = ${w}.` }; },
    best: () => { let bs, e; do { bs = [0, 1, 2, 3].map(() => G.ABC.randBet()); e = bs.map(G.ABC.ev); } while (e.filter(x => x === Math.max(...e)).length > 1); const i = e.indexOf(Math.max(...e)); return { q: `Highest-EV bet: ${bs.map((b, k) => `<b>${k + 1}</b> ${G.ABC.betStr(b)}`).join(' · ')} (type 1–4)`, a: String(i + 1), num: true, bet: bs[i], sol: bs.map((b, k) => `${k + 1}: EV ${G.ABC.ev(b)}`).join(', ') }; },
    worst: () => { let bs, e; do { bs = [0, 1, 2, 3].map(() => G.ABC.randBet()); e = bs.map(G.ABC.ev); } while (e.filter(x => x === Math.min(...e)).length > 1); const i = e.indexOf(Math.min(...e)); return { q: `Lowest-EV bet: ${bs.map((b, k) => `<b>${k + 1}</b> ${G.ABC.betStr(b)}`).join(' · ')} (type 1–4)`, a: String(i + 1), num: true, sol: bs.map((b, k) => `${k + 1}: EV ${G.ABC.ev(b)}`).join(', ') }; },
  };
  const DR = { l2r: ['Letter → row', 'Harf → satır'], r2l: ['Row → letters', 'Satır → harfler'], opp: ['Opposite column', 'Karşı sütun'], pl1: ['+/− payoff', '+/− kazanç'], pl2: ['Combined payoff', 'Birleşik kazanç'], ev: ['Expected value', 'Beklenen değer'], win: ['Winning row', 'Kazanan satır'], best: ['Best bet', 'En iyi bahis'], worst: ['Worst bet', 'En kötü bahis'], mix: ['Mixed', 'Karışık'] };
  const GRIDMODE = { std: ['Standard grid', 'Standart ızgara'], hidden: ['Hidden grid', 'Gizli ızgara'], corrupt: ['Corrupted grid', 'Bozuk ızgara'], memory: ['Memory (5 s preview)', 'Hafıza (5 sn önizleme)'] };
  LABS.abc = el => {
    const T = tr() ? 1 : 0; let cfg = Object.assign({ drill: 'mix', n: 25, grid: 'std' }, G.getPref('abcAcad', {}));
    const plTool = (bet, wHi) => { const vals = [...Array(13)].map((_, i) => G.ABC.pl(bet, i + 1)); const mx = Math.max(1, ...vals.map(Math.abs)); const ev = G.ABC.ev(bet);
      const W = 520, H = 156, z = 72, k = 54 / mx, bw = (W - 20) / 13; let g = `<line x1="10" x2="${W - 10}" y1="${z}" y2="${z}" class="gl"/><line x1="10" x2="${W - 10}" y1="${z - ev * k}" y2="${z - ev * k}" stroke="var(--accent)" stroke-dasharray="4 3"/>`;
      vals.forEach((v, i) => { const x = 10 + i * bw + 3, h = Math.abs(v) * k; g += `<rect x="${x}" y="${v >= 0 ? z - h : z}" width="${bw - 6}" height="${Math.max(1, h)}" fill="${v >= 0 ? 'var(--good)' : 'var(--bad)'}" ${wHi === i + 1 ? 'stroke="var(--text)" stroke-width="2"' : ''}/><text x="${x + (bw - 6) / 2}" y="${v >= 0 ? z - h - 3 : z + h + 10}" text-anchor="middle">${v}</text><text x="${x + (bw - 6) / 2}" y="${H - 2}" text-anchor="middle">w${i + 1}</text>`; });
      return `<div class="muted" style="font-size:calc(var(--fs-ui)*0.8571);margin:6px 0 2px">${t('plviz')}: <b>${G.ABC.betStr(bet)}</b> · EV = ${ev > 0 ? '+' : ''}${ev} <span style="color:var(--accent)">- - -</span>${bet.length === 2 && bet[0][1] !== bet[1][1] ? (T ? ' (karışık işaret: sabit)' : ' (mixed signs: constant)') : ''}</div><svg class="chart2" viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px">${g}</svg>`; };
    const lobby = () => {
      el.innerHTML = `<div class="wpage"><h1>${t('academy')}</h1><div class="cols2"><div class="pnl"><div class="ph"><b>${t('drills')}</b></div><div class="pb">
        <div class="tmodes" style="grid-template-columns:repeat(2,1fr)">${Object.keys(DR).map(k => `<button data-dr="${k}" class="${cfg.drill === k ? 'on' : ''}"><b>${DR[k][T]}</b></button>`).join('')}</div>
        <div class="cfg"><label>${tr() ? 'Izgara' : 'Grid'}<select id="gm">${Object.keys(GRIDMODE).map(k => `<option value="${k}" ${cfg.grid === k ? 'selected' : ''}>${GRIDMODE[k][T]}</option>`).join('')}</select></label>
        <label>${tr() ? 'Soru sayısı' : 'Questions'}<select id="ns">${[10, 25, 50, 100].map(n => `<option ${cfg.n == n ? 'selected' : ''}>${n}</option>`).join('')}<option value="c" ${![10, 25, 50, 100].includes(+cfg.n) ? 'selected' : ''}>${tr() ? 'Özel' : 'Custom'}</option></select></label><label id="nc" ${[10, 25, 50, 100].includes(+cfg.n) ? 'hidden' : ''}>${tr() ? 'Özel sayı' : 'Custom count'}<input type="number" id="ncv" min="1" max="500" value="${cfg.n}"></label></div>
        <button class="btn red big" id="go">${t('startSession')}</button></div></div>
        <div class="pnl"><div class="ph"><b>${t('plviz')}</b></div><div class="pb"><div class="row" style="display:flex;gap:6px"><input id="betIn" placeholder="A+, N-" value="C+, P-" style="flex:1"><button class="tbtn" id="plg">↵</button></div><div id="plv" style="margin-top:8px"></div>
        <p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${tr() ? 'Kanonik ızgara: A–M sol sütun 1–13, N–Z sağ sütun 1–13. + harf r − w, − harf w − r öder; aynı işaretli çiftler w\'ye bağlıdır, karışık çiftler sabittir. Beklenen satır 7.' : 'Canonical grid: A–M left column rows 1–13, N–Z right column rows 1–13. A + letter pays r − w, a − letter w − r; same-sign pairs depend on w, mixed pairs are constant. Expected row = 7.'}</p></div></div>
        <div class="pnl" style="grid-column:1/-1"><div class="ph"><b>${t('perLetter')}</b></div><div class="pb" id="plt"></div></div></div></div>`;
      el.querySelectorAll('[data-dr]').forEach(b => b.onclick = () => { cfg.drill = b.dataset.dr; G.setPref('abcAcad', cfg); lobby(); });
      $('#gm', el).onchange = e => { cfg.grid = e.target.value; G.setPref('abcAcad', cfg); };
      $('#ns', el).onchange = e => { if (e.target.value === 'c') $('#nc', el).hidden = false; else { $('#nc', el).hidden = true; cfg.n = +e.target.value; G.setPref('abcAcad', cfg); } };
      $('#ncv', el).oninput = e => { cfg.n = Math.max(1, Math.min(500, +e.target.value || 1)); G.setPref('abcAcad', cfg); };
      const parseBet = s => s.split(/[ ,;]+/).filter(Boolean).map(x => [x[0].toUpperCase(), x[1] === '-' || x[1] === '−' ? '-' : '+']).filter(b => LET.includes(b[0])).slice(0, 2);
      const pv = () => { const b = parseBet($('#betIn', el).value); $('#plv', el).innerHTML = b.length ? plTool(b) : ''; }; $('#plg', el).onclick = pv; $('#betIn', el).oninput = pv; pv();
      const lt = G.getPref('abcLetterRT', {}); $('#plt', el).innerHTML = Object.keys(lt).length ? `<table class="mini"><tr>${LET.map(L => `<th class="r">${L}</th>`).join('')}</tr><tr>${LET.map(L => { const a = lt[L]; return `<td class="r">${a ? (a.ms / a.n / 1000).toFixed(1) : '–'}</td>`; }).join('')}</tr><tr>${LET.map(L => { const a = lt[L]; return `<td class="r ${a && a.ok / a.n < .8 ? 'neg' : ''}">${a ? Math.round(100 * a.ok / a.n) + '%' : ''}</td>`; }).join('')}</tr></table>` : `<span class="muted">${t('noData')}</span>`;
      $('#go', el).onclick = run;
    };
    const run = () => {
      const N = +cfg.n || 25; let i = 0, ok = 0; const recs = []; const keys = Object.keys(ABCQ);
      const next = () => {
        if (i >= N) return done();
        const kind = cfg.drill === 'mix' ? U.pick(keys) : cfg.drill; const q = ABCQ[kind](); let shown = performance.now(); let answered = false;
        const grid = cfg.grid === 'hidden' ? '' : V.abcGrid({ distort: cfg.grid === 'corrupt' ? G.ABC.distortion() : null });
        el.innerHTML = `<div class="test"><div class="tprog"><div class="pq num">${i + 1} / ${N} · ✓ ${ok}</div><div class="pt"><button class="tbtn" id="qx">✕</button></div></div><div class="tbody"><div class="abcq">${cfg.grid === 'corrupt' ? `<div class="warnb">⚠ ${t('abcWarn')}</div>` : ''}<div class="qtext">${q.q}</div><div class="abcwrap" id="gw">${grid}</div>
          <form class="tin col" autocomplete="off"><input id="ans" autocomplete="off" inputmode="${q.num ? 'numeric' : 'text'}"><button class="btn red" type="submit">${t('submit')}</button></form><div id="fb"></div></div></div></div>`;
        if (cfg.grid === 'memory') { const gw = $('#gw', el); setTimeout(() => { if (gw.isConnected) gw.innerHTML = `<div class="abc hidden"><span class="abc-hide">${tr() ? 'gizlendi' : 'hidden'}</span></div>`; }, 5000); }
        const inp = $('#ans', el); inp.focus(); requestAnimationFrame(() => shown = performance.now());
        $('#qx', el).onclick = () => done();
        $('form', el).onsubmit = e => { e.preventDefault(); if (answered) { i++; next(); return; } const v = inp.value.trim(); if (!v) return; answered = true; const rt = performance.now() - shown;
          const good = q.num ? Number(v.replace('−', '-')) === Number(q.a) : v.toUpperCase().split('').sort().join('') === q.a.toUpperCase().split('').sort().join('');
          if (good) ok++; recs.push({ kind, ok: good, rt, letter: q.letter }); if (q.letter) { const lt = G.getPref('abcLetterRT', {}); const a = lt[q.letter] || { n: 0, ok: 0, ms: 0 }; a.n++; a.ms += rt; if (good) a.ok++; lt[q.letter] = a; G.setPref('abcLetterRT', lt); }
          inp.disabled = true; $('#fb', el).innerHTML = `<div class="fbk ${good ? 'ok' : 'no'}"><div class="fbk-h"><b>${good ? '✓' : '✕ ' + q.a}</b><span class="sp"></span><span class="num muted">${(rt / 1000).toFixed(2)}s</span></div><div class="fbk-x">${q.sol}${q.bet ? plTool(q.bet, q.w) : ''}</div><div class="fbk-b"><button class="btn red" type="submit">${t('next')} ↵</button></div></div>`;
          $('#fb', el).querySelector('button').onclick = () => { i++; next(); };
          if (good && cfg.autoAdv !== false) setTimeout(() => { if (answered && $('#fb', el) && recs.length === i + 1) { i++; next(); } }, 700);
          $('#fb', el).querySelector('button').focus(); };
      };
      const done = () => { const byK = {}; recs.forEach(r => { const a = byK[r.kind] = byK[r.kind] || { n: 0, ok: 0, ms: 0 }; a.n++; a.ms += r.rt; if (r.ok) a.ok++; });
        G.STORE.putNote({ id: 'abcacad:' + Date.now(), kind: 'abcacad', at: Date.now(), cfg: Object.assign({}, cfg), recs: recs.map(r => ({ k: r.kind, ok: r.ok, rt: Math.round(r.rt), l: r.letter })) });
        el.innerHTML = `<div class="wpage"><h1>${t('sessionComplete')}</h1><div class="tiles"><div><div class="tile-n">${ok}/${recs.length}</div><div class="tile-l">${t('correct')}</div></div><div><div class="tile-n">${recs.length ? (recs.reduce((s, r) => s + r.rt, 0) / recs.length / 1000).toFixed(2) : '–'}s</div><div class="tile-l">${t('meanRT')}</div></div></div>
          <table class="mini" style="margin-top:10px"><tr><th>${t('drills')}</th><th class="r">n</th><th class="r">${t('accuracy')}</th><th class="r">${t('meanRT')}</th></tr>${Object.entries(byK).map(([k, a]) => `<tr><td>${DR[k][T]}</td><td class="r">${a.n}</td><td class="r">${Math.round(100 * a.ok / a.n)}%</td><td class="r">${(a.ms / a.n / 1000).toFixed(2)}s</td></tr>`).join('')}</table>
          <div class="rbtns"><button class="btn ghost" id="bk">${t('back')}</button><button class="btn red" id="ag">${t('playAgain')}</button></div></div>`;
        $('#bk', el).onclick = lobby; $('#ag', el).onclick = run; };
      next();
    };
    lobby();
  };

  // =========================================================== SHAPE COACH (feedback after each shape)
  G.SHAPECOACH = {
    feedback: (box, cur, v, ok, next) => {
      const T = tr(); const src = cur.src; const tgt = V.shapeSVG(cur.target, 70);
      let html = `<div class="fbk ${ok ? 'ok' : 'no'}"><div class="fbk-h"><b>${ok ? '✓' : v == null ? '⏱ ' + t('timeout') : '✕'}</b> <span>${t(cur.type === 'exact' ? 'exact' : cur.type)}</span></div><div class="fbk-x">`;
      if (cur.type === 'turned') html += `<div class="sh-ov"><div class="sm-card"><div class="sh-anim" id="sha">${V.shapeSVG(src.c, 70)}</div></div><span>→</span><div class="sm-card">${tgt}</div></div><p>${T ? `Üstteki şeklin ${src.rot * 90}° döndürülmüş hâli: aynı şekil ama aynı yöne dönük değil → <b>Eşleşmiyor</b>. Teknik: belirgin bir çıkıntı seç ve yönünü karşılaştır.` : `It is the top shape turned by ${src.rot * 90}°: same shape, different orientation → <b>No match</b>. Technique: pick one distinctive bump and compare its direction.`}</p>`;
      else if (cur.type === 'mirror') html += `<div class="sh-ov"><div class="sm-card"><div class="sh-anim" id="sha">${V.shapeSVG(src.c, 70)}</div></div><span>⇋</span><div class="sm-card">${tgt}</div></div><p>${T ? 'Üstteki şeklin ayna görüntüsü: hiçbir döndürme bunu üretemez → <b>Eşleşmiyor</b>. Teknik: kısa kolun uzun kolun sağında mı solunda mı olduğuna bak.' : 'The mirror image of a top shape: no rotation can produce it → <b>No match</b>. Technique: check whether the short arm is left or right of the long arm.'}</p>`;
      else if (cur.type === 'exact') html += `<div class="sh-ov"><div class="sm-card" style="outline:2px solid var(--good)">${V.shapeSVG(src.c, 70)}</div><span>=</span><div class="sm-card">${tgt}</div></div><p>${T ? 'Birebir aynı şekil ve yön → <b>Eşleşiyor</b>.' : 'Identical shape and orientation → <b>Match</b>.'}</p>`;
      else html += `<div class="sh-ov"><div class="sm-card">${tgt}</div></div><p>${T ? 'Dördünden hiçbiriyle aynı şekil değil → <b>Eşleşmiyor</b>. Kare sayısı aynı, düzen farklı.' : 'Not the same shape as any of the four → <b>No match</b>. Same number of squares, different layout.'}</p>`;
      html += `</div><div class="fbk-b"><button class="btn red" id="smnext">${t('next')} ↵</button></div></div>`;
      box.innerHTML = html; const a = $('#sha', box);
      if (a) setTimeout(() => { a.style.transform = cur.type === 'turned' ? `rotate(${src.rot * 90}deg)` : 'scaleX(-1)'; }, 300);
      $('#smnext', box).onclick = next; $('#smnext', box).focus();
    }
  };
})(window);
