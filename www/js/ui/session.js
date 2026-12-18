/* ===== Lobby (modes, training modes, custom config, stats), run, resume, practice, results, replay ===== */
(function (G) {
  'use strict';
  const U = G.U, t = k => G.t(k); const S = G.SESS = {}; const $ = (s, el = document) => el.querySelector(s);
  const UI = () => G.UI;
  const ENGINE_OF = (A, M) => M.engine || A.engine || 'linear';
  const PROV = f => `<span class="prov ${f}" title="${t('prov' + f)}">${f}</span>`;
  S.validSessions = async () => (await G.STORE.sessions()).filter(s => !(s.meta && s.meta.abandoned));
  S.cfgFor = (A, M, tmode) => {
    const eng = ENGINE_OF(A, M); const saved = G.getPref('cfg.' + A.id + '.' + M.id, {});
    const base = { tmode, n: M.n || 0, time: M.time || 0, perQ: 0, feedback: 'end', autoAdvance: false, hintsAllowed: false, fams: null, sub: eng === 'multi' ? 'full' : '' };
    if (tmode === 'coach') return Object.assign(base, { time: 0, feedback: 'immediate', hintsAllowed: true, sub: saved.sub || base.sub });
    if (tmode === 'custom') return Object.assign(base, saved, { tmode });
    if (tmode === 'adaptive') return Object.assign(base, { feedback: 'immediate', hintsAllowed: true, time: 0 });
    return base;
  };
  const famsOf = M => { const r = M.recipes || []; const seen = new Map(); r.forEach(rc => { const fam = rc[0] === 'gen' ? rc[1] : 'p_' + rc[1]; if (!seen.has(fam)) seen.set(fam, rc); }); return [...seen.entries()]; };
  const famName = f => G.GENMETA[f] ? G.GENMETA[f] + ' · ' + f : f.replace(/^p_/, '');

  // ---------------------------------------------------------------- lobby
  S.lobby = async (aid, mid) => {
    const A = G.ASSESS.find(a => a.id === aid); if (!A) return G.go('#/');
    const M = A.modes.find(m => m.id === mid) || A.modes.find(m => m.id === G.getPref('mode.' + A.id)) || A.modes[0];
    const F = G.FIRMS.find(f => f.id === A.firm); const eng = ENGINE_OF(A, M);
    let tmode = G.getPref('tmode.' + A.id, 'reference'); if (!['reference', 'coach', 'custom', 'adaptive'].includes(tmode)) tmode = 'reference';
    const f = UI().frame('all', { ws: F.name, assess: A.title, inspector: false, bottom: false });
    const all = await S.validSessions(); const T = G.LANG.ui === 'tr';
    const draw = () => {
      const cfg = S.cfgFor(A, M, tmode); const ms = G.AN.modeSessions(all, A.id, M.id, tmode);
      const per = G.getPref('lobbyPeriod', 30); const shown = ms.slice(-per);
      const scores = ms.map(G.AN.score).filter(v => v != null); const isGame = eng === 'multi' || eng === 'shape';
      const fmt = v => v == null ? '–' : (M.n && !isGame && tmode !== 'custom' ? `${v}/${M.n}` : v);
      const flags = M.flags || {};
      let cfgHTML = '';
      if (tmode === 'custom') {
        const fl = famsOf(M);
        cfgHTML = `<div class="cfg">${eng !== 'multi' && eng !== 'shape' && eng !== 'abc' ? `<label>${t('nQ')}<input type="number" id="cN" min="1" max="200" value="${cfg.n}"></label>` : ''}<label>${t('timeTotal')}<input type="number" id="cT" min="0" max="240" step="0.5" value="${U.round(cfg.time / 60, 2)}"></label>
          ${eng === 'linear' ? `<label>${t('timePerQ')}<input type="number" id="cP" min="0" max="600" value="${cfg.perQ}"></label><label>${t('feedback')}<select id="cF"><option value="end" ${cfg.feedback === 'end' ? 'selected' : ''}>${t('fbNone')}</option><option value="immediate" ${cfg.feedback === 'immediate' ? 'selected' : ''}>${t('fbImm')}</option></select></label>
          <label class="row"><input type="checkbox" id="cA" ${cfg.autoAdvance ? 'checked' : ''}> ${t('autoAdv')}</label><label class="row"><input type="checkbox" id="cH" ${cfg.hintsAllowed ? 'checked' : ''}> ${t('hintsOk')}</label>` : ''}
          ${eng === 'multi' ? `<label>${T ? 'Alıştırma' : 'Exercise'}<select id="cS">${['full', 'numbers', 'audio', 'dual', 'timed', 'contacts', 'schedule'].map(k => `<option value="${k}" ${cfg.sub === k ? 'selected' : ''}>${t('mt_' + k)}</option>`).join('')}</select></label>` : ''}
          ${fl.length > 1 ? `<div class="famlist"><div style="grid-column:1/-1;display:flex;gap:6px"><b>${t('categories')}</b><span class="sp"></span><button class="tbtn" id="fA">${t('all')}</button><button class="tbtn" id="fN">${t('none')}</button></div>${fl.map(([fam]) => `<label><input type="checkbox" data-fam="${fam}" ${!cfg.fams || cfg.fams.includes(fam) ? 'checked' : ''}> ${U.esc(famName(fam))}</label>`).join('')}</div>` : ''}
          ${A.id === 'maven-num' ? S.drillCfgHTML(cfg) : ''}
          <div style="grid-column:1/-1"><button class="tbtn" id="cR">${t('resetDefaults')}</button></div></div>`;
      } else if (tmode === 'coach' && eng === 'multi') cfgHTML = `<div class="cfg"><label>${T ? 'Alıştırma' : 'Exercise'}<select id="cS">${['full', 'numbers', 'audio', 'dual', 'timed', 'contacts', 'schedule'].map(k => `<option value="${k}" ${cfg.sub === k ? 'selected' : ''}>${t('mt_' + k)}</option>`).join('')}</select></label></div>`;
      const left = `<div class="pnl"><div class="ph"><b>${t('training')}</b></div><div class="pb">
        <div class="tmodes">${['reference', 'coach', 'custom', 'adaptive'].map(k => `<button data-tm="${k}" class="${k === tmode ? 'on' : ''}" ${k === 'adaptive' && eng !== 'linear' && eng !== 'nav' ? 'disabled' : ''}><b>${t('tm_' + k)}</b></button>`).join('')}</div>
        <p class="muted" style="font-size:calc(var(--fs-ui)*0.8929)">${t('tmd_' + tmode)}</p>
        ${tmode === 'reference' ? `<p>${G.L(M.card)}</p><div class="kv"><dt>${t('nQ')}</dt><dd>${M.n || '–'}${M.n ? PROV(flags.n || 'R') : ''}</dd><dt>${t('timing')}</dt><dd>${M.time ? Math.round(M.time / 60 * 10) / 10 + ' ' + t('min') : (eng === 'abc' ? '30–60 s / Q' : '–')}${M.time ? PROV(flags.time || 'R') : ''}</dd>${M.n && M.time ? `<dt>${t('col_budget')}</dt><dd>${U.round(M.time / M.n, 1)} s</dd>` : ''}<dt>${t('scoring')}</dt><dd style="text-align:left;font-family:inherit">${G.L(A.scoring) || ''}</dd></div>${Object.values(flags).includes('A') ? `<p class="muted" style="font-size:calc(var(--fs-ui)*0.8214)">${t('provNote')}</p>` : ''}` : ''}
        ${cfgHTML}
        ${eng === 'multi' && tmode !== 'coach' ? `<label class="chk"><input type="checkbox" id="txt" ${G.getPref('multiText', false) ? 'checked' : ''}><span><b>${t('showText')}</b><br><small>${t('showTextSub')}</small></span></label>` : ''}
        ${eng === 'abc' ? `<p><a class="tbtn" href="#/t/abc">${t('academy')} ›</a></p>` : ''}${A.firm === 'mako' ? `<p><a class="tbtn" href="#/t/cube">${t('cube')} ›</a></p>` : ''}${A.id === 'sig-ps' ? `<p><a class="tbtn" href="#/t/sky">${t('sky')} ›</a></p>` : ''}
        <button class="btn red big" id="go">${tmode === 'reference' ? t('startTest') : t('startSession')} <kbd>${G.keyOf('start')}</kbd></button></div></div>`;
      const pts = shown.map((s, i) => ({ x: i, y: G.AN.score(s), label: `${UI().date(s.at)} · ${fmt(G.AN.score(s))}${G.AN.acc(s) != null ? ' · ' + UI().fmtPct(G.AN.acc(s)) : ''}`, href: s.legacy ? null : '#/res/' + s.id }));
      const right = `<div class="pnl"><div class="ph"><b>${t('stats')}</b><span>${t('tm_' + tmode)}</span><span class="sp"></span><select id="per">${[10, 30, 100, 100000].map(p => `<option value="${p}" ${per == p ? 'selected' : ''}>${p === 100000 ? t('pall') : t('latest') + ' ' + p}</option>`).join('')}</select></div><div class="pb">
        <div class="tiles"><div><div class="tile-n">${scores.length ? fmt(Math.max(...scores)) : '–'}</div><div class="tile-l">${eng === 'shape' ? t('mostCorrect') : eng === 'multi' ? t('highest') : t('best')}</div></div><div><div class="tile-n">${scores.length ? fmt(scores[scores.length - 1]) : '–'}</div><div class="tile-l">${t('latest')}</div></div><div><div class="tile-n">${scores.length ? U.round(U.sum(scores) / scores.length, 1) : '–'}</div><div class="tile-l">${t('average')}</div></div><div><div class="tile-n">${scores.length}</div><div class="tile-l">${isGame ? t('sessions') : t('attempts')}</div></div></div>
        ${pts.length ? UI().line([{ name: t('score'), pts }], { h: 150, min: 0, max: M.n && tmode === 'reference' && !isGame ? M.n : undefined, xlab: [pts.length ? UI().date(shown[0].at) : '', pts.length ? UI().date(shown[shown.length - 1].at) : ''] }) : `<div class="sp-empty">${t('noAttempts')}<br><small>${t('firstAttempt')}</small></div>`}
        <p class="muted" style="font-size:calc(var(--fs-ui)*0.8214)">${t('compatNote')}</p>
        ${ms.length ? `<table class="mini"><tr><th>${t('col_last')}</th><th class="r">${t('score')}</th><th class="r">${t('accuracy')}</th><th class="r">${t('col_rt')}</th><th></th></tr>${ms.slice(-6).reverse().map(s => `<tr><td>${UI().date(s.at)}${s.legacy ? ' <span class="muted">v1</span>' : ''}</td><td class="r">${fmt(G.AN.score(s))}</td><td class="r">${UI().fmtPct(G.AN.acc(s))}</td><td class="r">${UI().fmtS(G.AN.avgRt(s))}</td><td class="r">${s.legacy ? '' : `<a href="#/res/${s.id}">›</a>`}</td></tr>`).join('')}</table>` : ''}</div></div>`;
      const tabs = A.modes.length > 1 ? `<div class="seg tabs">${A.modes.map(m => `<button data-m="${m.id}" class="${m.id === M.id ? 'on' : ''}">${G.L(m.label)}</button>`).join('')}</div>` : '';
      const faq = A.faq && A.faq.length ? `<h2>${t('faq')}</h2><div class="faq">${A.faq.map(q => `<details><summary>${T ? q[1] : q[0]}</summary><p>${T ? q[3] : q[2]}</p></details>`).join('')}</div>` : '';
      f.main.innerHTML = `<div class="wpage"><a class="crumb" href="#/firm/${F.id}">‹ ${F.name}</a><h1>${A.title}</h1><p class="lead muted">${G.L(A.blurb)}</p>${tabs}<div class="cols2">${left}${right}</div>${faq}</div>`;
      UI().bindCharts(f.main);
      f.main.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { G.setPref('mode.' + A.id, b.dataset.m); G.go(`#/a/${A.id}/${b.dataset.m}`); });
      f.main.querySelectorAll('[data-tm]').forEach(b => b.onclick = () => { tmode = b.dataset.tm; G.setPref('tmode.' + A.id, tmode); draw(); });
      $('#per', f.main).onchange = e => { G.setPref('lobbyPeriod', +e.target.value); draw(); };
      const txt = $('#txt', f.main); if (txt) txt.onchange = () => G.setPref('multiText', txt.checked);
      const save = () => { if (tmode !== 'custom' && tmode !== 'coach') return; const c = S.cfgFor(A, M, tmode); const g = id => $(id, f.main);
        if (g('#cN')) c.n = Math.max(1, Math.min(200, +g('#cN').value || 1)); if (g('#cT')) c.time = Math.round(Math.max(0, +g('#cT').value || 0) * 60); if (g('#cP')) c.perQ = Math.max(0, +g('#cP').value || 0); if (g('#cF')) c.feedback = g('#cF').value; if (g('#cA')) c.autoAdvance = g('#cA').checked; if (g('#cH')) c.hintsAllowed = g('#cH').checked; if (g('#cS')) c.sub = g('#cS').value;
        const boxes = [...f.main.querySelectorAll('[data-fam]')]; if (boxes.length) { const on = boxes.filter(b => b.checked).map(b => b.dataset.fam); c.fams = on.length === boxes.length ? null : on; }
        if (A.id === 'maven-num') c.drill = S.readDrillCfg(f.main);
        const prev = G.getPref('cfg.' + A.id + '.' + M.id, {}); G.setPref('cfg.' + A.id + '.' + M.id, tmode === 'coach' ? Object.assign(prev, { sub: c.sub }) : c); };
      f.main.querySelectorAll('.cfg input, .cfg select').forEach(i => i.onchange = save);
      const fa = $('#fA', f.main), fn = $('#fN', f.main); if (fa) fa.onclick = () => { f.main.querySelectorAll('[data-fam]').forEach(b => b.checked = true); save(); }; if (fn) fn.onclick = () => { f.main.querySelectorAll('[data-fam]').forEach(b => b.checked = false); save(); };
      const cr = $('#cR', f.main); if (cr) cr.onclick = () => { G.setPref('cfg.' + A.id + '.' + M.id, {}); draw(); };
      $('#go', f.main).onclick = () => { save(); G.go(`#/run/${A.id}/${M.id}/${tmode}`); };
    };
    draw();
  };
  // Maven numerical customisation
  S.drillCfgHTML = cfg => { const d = Object.assign({ on: false, ops: ['+', '-', '×', '÷'], da: 2, db: 2, neg: true, dec: 0, exact: true, ex: true }, cfg.drill || {}); const T = G.LANG.ui === 'tr';
    const OPS = [['+', T ? 'Toplama' : 'Addition'], ['-', T ? 'Çıkarma' : 'Subtraction'], ['×', T ? 'Çarpma' : 'Multiplication'], ['÷', T ? 'Bölme' : 'Division'], ['%', T ? 'Yüzde' : 'Percentages'], ['frac', T ? 'Kesir→ondalık' : 'Fraction→decimal'], ['miss', T ? 'Eksik çarpan' : 'Missing factor'], ['sq', T ? 'Kareler' : 'Squares']];
    return `<div class="famlist" id="drc"><label style="grid-column:1/-1"><input type="checkbox" id="dOn" ${d.on ? 'checked' : ''}> <b>${T ? 'Özel sayısal drill kullan (aileler yerine)' : 'Use a custom numerical drill (instead of families)'}</b></label>${OPS.map(([k, l]) => `<label><input type="checkbox" data-op="${k}" ${d.ops.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}
      <label>${T ? 'A basamak' : 'Digits A'} <input type="number" id="dA" min="1" max="4" value="${d.da}" style="width:56px"></label><label>${T ? 'B basamak' : 'Digits B'} <input type="number" id="dB" min="1" max="4" value="${d.db}" style="width:56px"></label>
      <label><input type="checkbox" id="dN" ${d.neg ? 'checked' : ''}> ${T ? 'Negatifler' : 'Negatives'}</label><label><input type="checkbox" id="dE" ${d.exact ? 'checked' : ''}> ${T ? 'Tam bölme' : 'Exact division'}</label><label><input type="checkbox" id="dX" ${d.ex ? 'checked' : ''}> ${T ? 'Önemsiz sayıları dışla (0, 1, 10\'un katları)' : 'Exclude trivial operands (0, 1, multiples of 10)'}</label><label>${T ? 'Ondalık basamak' : 'Decimal places'} <input type="number" id="dD" min="0" max="2" value="${d.dec}" style="width:56px"></label>
      <div style="grid-column:1/-1;display:flex;gap:4px;flex-wrap:wrap"><span class="muted">${T ? 'Hazır drill\'ler:' : 'Preset drills:'}</span>${Object.entries(G.DRILL.PRESETS).map(([k, p]) => `<a class="tbtn" href="#/practice/${k}">${p.l}</a>`).join('')}</div></div>`; };
  S.readDrillCfg = el => { const g = id => $(id, el); if (!g('#dOn')) return null; return { on: g('#dOn').checked, ops: [...el.querySelectorAll('[data-op]')].filter(b => b.checked).map(b => b.dataset.op), da: Math.max(1, Math.min(4, +g('#dA').value || 2)), db: Math.max(1, Math.min(4, +g('#dB').value || 2)), neg: g('#dN').checked, exact: g('#dE').checked, ex: g('#dX').checked, dec: Math.max(0, Math.min(2, +g('#dD').value || 0)) }; };

  // ---------------------------------------------------------------- build questions for a configuration
  S.buildQs = (A, M, cfg) => {
    const eng = ENGINE_OF(A, M);
    if (cfg.tmode === 'reference' || eng === 'abc') return M.build();
    if (cfg.drill && cfg.drill.on && cfg.drill.ops.length) { const id = G.DRILL.custom(cfg.drill); return G.QB.fromRecipes([['gen', id]], cfg.n || M.n, 'drill', new Set()); }
    if (cfg.tmode === 'adaptive') return S.adaptiveQs(A, M, cfg);
    let rec = M.recipes || []; if (cfg.fams && cfg.fams.length) rec = famsOf(M).filter(([fam]) => cfg.fams.includes(fam)).map(x => x[1]);
    if (!rec.length) return M.build(cfg.n);
    return G.QB.fromRecipes(rec, cfg.n || M.n, null, new Set());
  };
  // adaptive: weight families by weakness; difficulty-aware families use stored level
  S.levels = () => G.getPref('adaptLevels', {});
  S.adaptiveQs = (A, M, cfg) => {
    const fl = famsOf(M); const lv = S.levels(); const stats = S._famStats || {}; const n = cfg.n || M.n;
    const w = fl.map(([fam]) => { const s = stats[fam]; return s ? Math.max(.15, 1 - s.recentAcc) + .1 : .8; });
    const out = []; const av = new Set();
    for (let i = 0; i < n * 3 && out.length < n; i++) { let r = U.rand() * U.sum(w), k = 0; while (r > w[k] && k < w.length - 1) { r -= w[k]; k++; } const [fam, rc] = fl[k];
      let q; if (fam === 'mk_cube') { G.CUBE_LEVEL = Math.round(lv[fam] || 2); q = G.QB.fromRecipe(rc, null, av); G.CUBE_LEVEL = null; } else if (/^(mv_|dr_)/.test(fam)) { const L = lv.arith || 2; q = G.QB.make(() => G.DRILL.adaptive(L), { family: 'adaptive_arith', pool: 'adaptive', avoid: av }); } else q = G.QB.fromRecipe(rc, null, av); if (q) out.push(q); }
    cfg.adaptive = { update: (q, ok) => { const key = q.family === 'mk_cube' ? 'mk_cube' : /adaptive_arith|^mv_|^dr_/.test(q.family) ? 'arith' : null; if (!key) return; const l = S.levels(); l[key] = Math.max(1, Math.min(5, (l[key] || 2) + (ok ? .34 : -.5))); G.setPref('adaptLevels', l); } };
    return out;
  };

  // ---------------------------------------------------------------- run
  S.run = async (aid, mid, tmode = 'reference', extra = null) => {
    const A = extra ? extra.A : G.ASSESS.find(a => a.id === aid); if (!A) return G.go('#/'); const M = extra ? extra.M : (A.modes.find(m => m.id === mid) || A.modes[0]);
    const cfg = extra ? extra.cfg : S.cfgFor(A, M, tmode); const eng = ENGINE_OF(A, M); cfg.title = A.title;
    if (eng === 'multi') cfg.text = G.getPref('multiText', false) || tmode === 'coach';
    if (cfg.tmode === 'adaptive') { const all = await S.validSessions(); const st = {}; G.AN.famStats(G.AN.answers(all.filter(s => s.aid === A.id))).forEach(f => st[f.family] = f); S._famStats = st; }
    if (eng !== 'multi' && eng !== 'shape' && !cfg.questions) cfg.questions = S.buildQs(A, M, cfg);
    if (eng === 'shape' && cfg.tmode === 'coach') cfg.time = cfg.time || 300;
    const el = G.root(); G.ENG.cleanup(); 
    const runEng = eng === 'nav' && (cfg.tmode === 'coach' || cfg.tmode === 'adaptive') ? 'linear' : eng;
    const go = () => G.ENG[runEng](el, A, M, cfg, sess => S.finish(sess, A, M));
    if (cfg.tmode === 'coach' && eng !== 'shape') go(); else G.ENG.countdown(el, A.title, go);
  };
  S.finish = async (sess, A, M) => {
    if (sess.qs) sess.qs.forEach(q => { delete q.check; delete q._why; });
    sess.cfg.questions = undefined; delete sess.cfg.adaptive; G.AN.summarize(sess);
    try { await G.STORE.putSession(sess); } catch (e) { console.warn('save failed', e); }
    if (sess.tmode === 'reference' && G.ASSESS.find(a => a.id === sess.aid)) { try { const k = `oa.stats.${sess.aid}.${sess.mid}`; const arr = JSON.parse(localStorage.getItem(k) || '[]'); arr.push({ at: sess.at, score: G.AN.score(sess), acc: sess.sum.acc, avg: (sess.sum.avgRt || 0) / 1000, v2: sess.id }); localStorage.setItem(k, JSON.stringify(arr.slice(-200))); } catch (e) { } }
    S._last = { sess, A, M }; G.go('#/res/' + sess.id);
  };
  S.resume = act => {
    const fm = G.findMode(act.aid, act.mid); let A = fm.A, M = fm.M;
    if (!A) { A = { id: act.aid, title: act.cfg.title || 'Practice', firm: 'practice' }; M = { id: act.mid, engine: act.sess.engine, n: act.sess.qs.length, time: act.cfg.time }; }
    const el = G.root(); const eng = act.sess.engine; const cfg = act.cfg; cfg.questions = act.sess.qs;
    G.ENG[eng](el, A, M, cfg, sess => S.finish(sess, A, M), act);
  };
  // practice: a single family, a drill, or a provided list (daily, mistakes, similar)
  S.practice = (fam, opts = {}) => {
    const T = G.LANG.ui === 'tr'; let qs = opts.questions; let title = opts.title;
    if (!qs) { const rc = fam.startsWith('p_') ? ['dp4', fam.slice(2), 3] : ['gen', fam]; if (fam.startsWith('p_') ? !G.PITEM[fam.slice(2)] : !G.GEN[fam]) return G.go('#/t/dash'); qs = G.QB.fromRecipes([rc], opts.n || 10, 'practice', new Set()); title = title || (G.GENMETA[fam] || fam.replace(/^p_/, '')); }
    const A = { id: 'practice', title: title || 'Practice', firm: 'practice' }; const M = { id: fam || 'mix', engine: 'linear', n: qs.length, time: 0 };
    const cfg = { tmode: opts.tmode || 'coach', n: qs.length, time: opts.time || 0, perQ: 0, feedback: 'immediate', hintsAllowed: true, autoAdvance: false, questions: qs };
    S.run(null, null, null, { A, M, cfg });
  };

  // ---------------------------------------------------------------- results
  const ansText = (q, v) => { if (v == null) return `<i class="muted">—</i>`; if (q.kind === 'mcq') return q.optStyle === 'img' ? (q.labels || 'ABCDEF')[v] : q.options[v]; return U.esc(v); };
  const corrText = q => q.kind === 'mcq' ? (q.optStyle === 'img' ? (q.labels || 'ABCDEF')[q.answer] : q.options[q.answer]) : U.esc(q.answerText);
  const headline = acc => acc >= .8 ? ['h1', 's1'] : acc >= .55 ? ['h2', 's2'] : acc >= .35 ? ['h3', 's3'] : ['h4', 's4'];
  S.results = async id => {
    const sess = await G.STORE.session(id); if (!sess) return G.go('#/');
    const A = G.ASSESS.find(a => a.id === sess.aid) || { id: sess.aid, title: sess.cfg.title || 'Practice', firm: 'practice' };
    const f = UI().frame('recent', { assess: A.title, inspector: false, bottom: false }); const el = f.main; const sm = sess.sum || {};
    const all = await S.validSessions(); const comp = G.AN.compatible(all, sess); const prev = comp.filter(s => s.at < sess.at).pop(); const pb = comp.length ? Math.max(...comp.map(G.AN.score)) : null;
    const back = A.id === 'practice' ? '#/t/dash' : `#/a/${A.id}/${sess.mid}`;
    const [h, s] = headline(sm.acc || 0);
    const meds = G.AN.familyMedians(G.AN.answers(all)); const T = G.LANG.ui === 'tr';
    const btns = `<div class="rbtns"><a class="btn ghost" href="${back}">${t('backLobby')}</a>${sess.engine !== 'multi' && sess.engine !== 'shape' ? `<a class="btn ghost" href="#/replay/${sess.id}">▶ ${t('replay')}</a>` : ''}${G.AI.available() ? `<button class="btn ghost" id="aiAn">AI ${t('analytics')}</button>` : ''}<button class="btn red" id="again">${t('playAgain')}</button></div><div class="saved center">${t('saved')}</div>`;
    const tile = (v, l) => `<div><div class="tile-n">${v}</div><div class="tile-l">${l}</div></div>`;
    if (sess.engine === 'multi') { el.innerHTML = `<div class="wpage res">${S.multiReport(sess)}${btns}</div>`; }
    else if (sess.engine === 'shape') { el.innerHTML = `<div class="wpage res">${S.shapeReport(sess)}${btns}</div>`; }
    else {
      const change = prev ? G.AN.score(sess) - G.AN.score(prev) : null;
      const tiles = `<div class="tiles">${tile(`${sm.score} / ${sm.total}`, t('score'))}${tile(UI().fmtPct(sm.acc), t('accuracy'))}${tile(sm.ok, t('correct'))}${tile(sm.wrong, t('incorrectN'))}${tile(sm.skipped, t('skipped'))}${tile(sm.timeouts, t('timeouts'))}${tile(UI().fmtS(sm.totalMs), t('total'))}${tile(UI().fmtS(sm.avgRt), t('avgQ'))}${tile(UI().fmtS(sm.medRt), t('median'))}${tile(UI().fmtS(sm.fastOk), t('fastest'))}${tile(UI().fmtS(sm.slowOk), t('slowest'))}${tile(pb == null ? '–' : pb, t('pb'))}${tile(prev ? G.AN.score(prev) : '–', t('prevAttempt'))}${tile(change == null ? '–' : `<span class="${change >= 0 ? 'pos' : 'neg'}">${change > 0 ? '+' : ''}${change}</span>`, t('change'))}</div>`;
      el.innerHTML = `<div class="wpage res"><div class="rhead"><div class="rlab">${t('testComplete')} · ${t('tm_' + sess.tmode)}</div><h1>${t(h)}</h1><p>${t(s)}</p></div>${tiles}${btns}
        <div class="rlist"><div class="rlist-h"><h3>${t('qbyq')}</h3><span><select id="rf"><option value="all">${t('all')}</option><option value="ok">${t('correct')}</option><option value="no">${t('incorrectN')}</option><option value="sk">${t('skipped')}</option><option value="to">${t('timeouts')}</option><option value="slow">${t('slow')}</option></select></span></div><div id="rrows"></div></div><p class="muted" style="font-size:calc(var(--fs-ui)*0.8214)">${t('latencyNote')}</p></div>`;
      const rows = sess.qs.map((q, i) => { const it = sess.items[i] || { skipped: true, rt: 0 }; const a = { s: sess, q, it, family: q.family, ok: it.ok, skipped: it.skipped, timeout: it.timeout, rt: it.rt, user: it.user }; const cat = G.AN.classify(a, meds); return { q, it, i, cat }; });
      const drawRows = () => { const fl = $('#rf', el).value; $('#rrows', el).innerHTML = rows.filter(r => fl === 'all' || (fl === 'ok' && r.it.ok) || (fl === 'no' && !r.it.ok && !r.it.skipped) || (fl === 'sk' && r.it.skipped) || (fl === 'to' && r.it.timeout) || (fl === 'slow' && r.cat === 'slow')).map(({ q, it, i, cat }) => {
        const st = it.skipped ? 'sk' : it.ok ? 'ok' : 'no';
        return `<div class="rrow ${st}" data-i="${i}"><div class="rn">${i + 1}</div><div class="rq"><div class="rcat">${U.esc(q.topic || q.cat || '')}${cat ? ` · <span class="${it.ok ? 'muted' : 'neg'}">${G.AN.catLabel(cat)}</span>` : ''}</div><div class="rqt">${q.q}</div><div class="rans">${!it.ok && !it.skipped ? `<s>${ansText(q, it.user)}</s> ` : ''}<span class="ca">${corrText(q)}</span></div>
          ${q.visual || q.optStyle === 'img' ? `<details class="fig"><summary>${t('showFig')} ›</summary>${q.visual || ''}${q.optStyle === 'img' ? `<div class="opts imgs rev">${q.options.map((o, j) => `<div class="opt img${j === q.answer ? ' good' : j === it.user ? ' bad' : ''}"><span class="oimg">${o}</span><span class="olab">${(q.labels || 'ABCDE')[j]}</span></div>`).join('')}</div>` : ''}</details>` : ''}
          <details class="sol" data-x="${i}"><summary>${t('worked')} ›</summary><div class="xbox"></div><div class="row" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px"><button class="tbtn" data-act="retry">${t('retry')}</button><button class="tbtn" data-act="new" ${q.recipe ? '' : 'disabled'}>${t('retryNew')}</button><button class="tbtn" data-act="concept" ${q.recipe ? '' : 'disabled'}>${t('practice')}</button>${G.AI.available() ? `<button class="tbtn" data-act="ai">${t('explainMistake')}</button>` : ''}<button class="tbtn" data-act="rev">${t('addRevision')}</button><button class="tbtn" data-act="ten" ${q.recipe ? '' : 'disabled'}>${t('similar10')}</button></div></details></div>
          <div class="rt">${it.skipped && !it.timeout ? '' : UI().fmtS(it.rt)}</div><div class="rs">${it.ok ? '+1' : it.timeout ? t('timeout') : it.skipped ? '–' : '0'}</div></div>`; }).join('');
        G.ENG.math($('#rrows', el));
        el.querySelectorAll('details.sol').forEach(d => d.ontoggle = () => { if (d.open && !d.dataset.done) { d.dataset.done = 1; const i = +d.dataset.x; G.EXPLAIN.mount(d.querySelector('.xbox'), sess.qs[i], { user: (sess.items[i] || {}).user }); } });
        el.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { const i = +b.closest('.rrow').dataset.i; const q = sess.qs[i]; const it = sess.items[i] || {}; S.qAction(b.dataset.act, q, it, sess, b); });
      };
      $('#rf', el).onchange = drawRows; drawRows();
    }
    UI().bindCharts(el); G.ENG.math(el);
    $('#again', el).onclick = () => { if (A.id === 'practice') { const qs = sess.qs.filter(q => q.recipe).map(q => G.QB.fromRecipe(q.recipe, 'practice', new Set())).filter(Boolean); S.practice(sess.mid, { questions: qs, title: A.title }); } else G.go(`#/run/${A.id}/${sess.mid}/${sess.tmode}`); };
    const an = $('#aiAn', el); if (an) an.onclick = () => G.AI.analyze(`Session summary (${A.title}, ${sess.tmode}): score ${sm.score}/${sm.total || '-'}, accuracy ${UI().fmtPct(sm.acc)}, avg time ${UI().fmtS(sm.avgRt)}, skipped ${sm.skipped}, timeouts ${sm.timeouts}. Per-question: ${(sess.items || []).map((it, i) => it ? `${i + 1}:${sess.qs ? (sess.qs[i] || {}).family : it.type}:${it.ok ? 'ok' : it.skipped ? 'skip' : 'wrong'}:${Math.round((it.rt || 0) / 100) / 10}s` : '').join(' ')}. Analyse strengths, weaknesses and what to practise next.`);
  };
  S.qAction = (act, q, it, sess, btn) => {
    if (act === 'retry') return S.practice(q.family, { questions: [JSON.parse(JSON.stringify(q))], title: t('retry') });
    if (act === 'new') { const nq = G.QB.fromRecipe(q.recipe, 'practice', new Set()); return S.practice(q.family, { questions: [nq], title: t('retryNew') }); }
    if (act === 'concept') return S.practice(q.family, { questions: G.QB.fromRecipes([q.recipe], 5, 'practice', new Set()), title: q.topic });
    if (act === 'ten') return S.practice(q.family, { questions: G.QB.fromRecipes([q.recipe], 10, 'practice', new Set()), title: t('similar10') });
    if (act === 'rev') { G.SRS.addQuestion(q, sess); btn.disabled = true; btn.textContent = '✓ ' + t('added'); return; }
    if (act === 'ai') return G.AI.openFor({ q, user: it.user, rt: it.rt, strict: false });
  };
  S.multiReport = sess => {
    const x = sess.extra; const T = G.LANG.ui === 'tr'; const half = (x.total || 0) / 2; const pos = x.log.filter(l => l.at != null);
    const h1 = pos.filter(l => l.at < half), h2 = pos.filter(l => l.at >= half); const acc = a => { const q = a.filter(l => l.kind !== 'Extra' && l.kind !== 'Timed'); return q.length ? q.filter(l => l.pts > 0).length / q.length : null; };
    const pairs = x.listLog.reduce((s, l) => s + l.pairs, 0), found = x.listLog.reduce((s, l) => s + l.found, 0), wrongSel = x.listLog.reduce((s, l) => s + l.wrong, 0);
    const qrt = x.log.filter(l => l.rt); const afterList = qrt.filter(l => l.after === 'list').map(l => l.rt), afterQ = qrt.filter(l => l.after !== 'list').map(l => l.rt);
    const tile = (v, l) => `<div><div class="tile-n">${v}</div><div class="tile-l">${l}</div></div>`;
    return `<div class="rhead"><div class="rlab">${t('sessionComplete')} · ${t('mt_' + (x.sub || 'full'))}</div><h1>${x.listPts + x.qpts + x.timedPts}</h1><p>${t('totalScore')}</p></div>
      <div class="tiles">${tile(x.listPts + ' (' + x.lists + ')', t('listPts'))}${tile(x.qpts, t('qPts'))}${tile(x.timedPts, t('timedPts'))}${tile(pairs ? Math.round(100 * found / pairs) + '%' : '–', t('matchAcc'))}${tile(pairs - found, t('missed') + ' (pairs)')}${tile(wrongSel, t('falseSel'))}${tile(x.qRight + x.qWrong + x.qMissed ? Math.round(100 * x.qRight / (x.qRight + x.qWrong + x.qMissed)) + '%' : '–', t('audioAcc'))}${tile(qrt.length ? UI().fmtS(G.AN.mean(qrt.map(l => l.rt))) : '–', t('meanRT'))}${tile(x.timedLog.filter(l => l.off != null).length ? U.round(G.AN.mean(x.timedLog.filter(l => l.off != null).map(l => l.off)), 1) + 's' : '–', t('timedDev'))}${tile(((x.panelMs.contacts + x.panelMs.schedule) / 1000).toFixed(1) + 's', t('panelTime'))}${tile(`${UI().fmtPct(acc(h1))} → ${UI().fmtPct(acc(h2))}`, t('deterioration'))}${tile(afterList.length && afterQ.length ? '+' + UI().fmtS(G.AN.mean(afterList) - G.AN.mean(afterQ)) : '–', t('switchCost'))}${tile(x.unnecessary, t('unnec'))}</div>
      <p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${T ? 'Görev değiştirme maliyeti: liste üzerinde çalışırken gelen sorulara verilen ortalama tepki süresi ile soru cevabının hemen ardından gelen sorulara verilen süre arasındaki fark.' : 'Task-switch cost: mean reaction time to questions that arrived while you were working on a list minus the time for questions answered right after another question.'}</p>
      <div class="rlist"><div class="rlist-h"><h3>${t('listPts')}</h3></div><table class="mini"><tr><th>#</th><th class="r">pairs</th><th class="r">found</th><th class="r">${t('missed')}</th><th class="r">${t('falseSel')}</th><th class="r">pts</th><th class="r">s</th></tr>${x.listLog.map((l, i) => `<tr><td>${i + 1}${l.partial ? '*' : ''}</td><td class="r">${l.pairs}</td><td class="r">${l.found}</td><td class="r">${l.missed}</td><td class="r">${l.wrong}</td><td class="r">${l.pts}</td><td class="r">${(l.ms / 1000).toFixed(0)}</td></tr>`).join('')}</table><p class="muted" style="font-size:calc(var(--fs-ui)*0.8214)">* ${T ? 'süre bittiğinde yarım kalan liste, aynı kuralla puanlandı' : 'list unfinished at time-out, scored with the same rule'}</p></div>
      <div class="rlist"><div class="rlist-h"><h3>${t('qbyq')}</h3></div>${x.log.map((l, i) => `<div class="rrow ${l.pts > 0 ? 'ok' : l.pts < 0 ? 'no' : 'sk'}"><div class="rn">${i + 1}</div><div class="rq"><div class="rcat">${l.kind}${l.at != null ? ' · ' + l.at + 's' : ''}</div><div class="rqt">${U.esc(l.text)}</div><div class="rans">${l.user != null && l.user !== l.ans ? `<s>${U.esc(l.user)}</s> ` : ''}<span class="ca">${U.esc(l.ans)}</span>${l.off != null ? ` · ±${l.off}s` : ''}</div></div><div class="rt">${l.rt ? UI().fmtS(l.rt) : ''}</div><div class="rs">${l.pts > 0 ? '+' : ''}${l.pts}</div></div>`).join('') || `<p class="muted">—</p>`}</div>`;
  };
  S.shapeReport = sess => {
    const log = sess.items || []; const by = k => log.filter(l => l.err === k).length; const rts = log.filter(l => l.user != null).map(l => l.rt); const ok = log.filter(l => l.ok).length;
    const q4 = [0, 1, 2, 3].map(k => { const sl = log.slice(Math.floor(k * log.length / 4), Math.floor((k + 1) * log.length / 4)); return sl.length ? sl.filter(l => l.ok).length / sl.length : null; });
    const turned = log.filter(l => l.type === 'turned'); const tile = (v, l) => `<div><div class="tile-n">${v}</div><div class="tile-l">${l}</div></div>`;
    return `<div class="rhead"><div class="rlab">${t('sessionComplete')} · ${t('tm_' + sess.tmode)}</div><h1>${ok}</h1><p>${t('correct')}</p></div>
      <div class="tiles">${tile(UI().fmtPct(log.length ? ok / log.length : null), t('accuracy'))}${tile(UI().fmtS(G.AN.mean(rts)), t('meanRT'))}${tile(by('falsematch'), t('falseMatch'))}${tile(by('missedmatch'), t('missedMatch'))}${tile(by('rotation'), t('rotErr'))}${tile(by('reflection'), t('refErr'))}${tile(by('timeout'), t('timeouts'))}${tile(turned.filter(l => l.ok).length + ' / ' + turned.length, t('turnedCaught'))}${tile(q4.map(UI().fmtPct).join(' → '), t('fatigue').split('(')[0])}</div>
      <div class="rlist"><div class="rlist-h"><h3>${t('shapeByShape')}</h3></div>${log.map((l, i) => `<div class="rrow ${l.user == null ? 'sk' : l.ok ? 'ok' : 'no'}"><div class="rn">${i + 1}</div><div class="rq"><div class="rqt">${t(l.type === 'exact' ? 'exact' : l.type)} ${l.err ? `<span class="neg">· ${t({ rotation: 'rotErr', reflection: 'refErr', falsematch: 'falseMatch', missedmatch: 'missedMatch', timeout: 'timeouts' }[l.err])}</span>` : ''}</div><details class="fig"><summary>${t('shapes')} ›</summary><div class="sm-four sm-rev">${l.four.map(f => `<div class="sm-card">${G.V.shapeSVG(f.c, 44)}</div>`).join('')}<div class="sm-card" style="outline:1px solid var(--accent)">${G.V.shapeSVG(l.target, 44)}</div></div></details></div><div class="rt">${l.user == null ? '' : UI().fmtS(l.rt)}</div><div class="rs">${l.match ? t('match') : t('noMatch')}</div></div>`).join('')}</div>`;
  };

  // ---------------------------------------------------------------- replay (exact stored instance; timing scaled)
  S.replay = async id => {
    const sess = await G.STORE.session(id); if (!sess || !sess.qs) return G.go('#/');
    const f = UI().frame('recent', { inspector: false, bottom: false }); const el = f.main; let i = 0, playing = false, timer = null, speed = 2;
    const draw = () => { const q = sess.qs[i], it = sess.items[i] || { skipped: true, rt: 0 };
      el.innerHTML = `<div class="wpage"><div class="ph"><b>${t('replay')}</b><span class="num">${i + 1}/${sess.qs.length}</span><span class="sp"></span><button class="tbtn" id="rp0">⏮</button><button class="tbtn" id="rpP">‹</button><button class="tbtn pri" id="rpG">${playing ? '❚❚' : '▶'}</button><button class="tbtn" id="rpN">›</button><select id="rpS">${[1, 2, 4, 8].map(s => `<option value="${s}" ${s === speed ? 'selected' : ''}>×${s}</option>`).join('')}</select><a class="tbtn" href="#/res/${sess.id}">✕</a></div>
        <div style="display:flex;gap:2px;margin:6px 0">${sess.qs.map((_, k) => { const x = sess.items[k] || {}; return `<i data-k="${k}" style="flex:${Math.max(1, (x.rt || 1000) / 1000)};height:8px;cursor:pointer;background:${x.ok ? 'var(--good)' : x.skipped ? 'var(--line)' : 'var(--bad)'};outline:${k === i ? '2px solid var(--accent)' : 'none'}"></i>`; }).join('')}</div>
        <div class="pnl"><div class="pb">${G.ENG.qHTML(q)}${q.kind === 'mcq' ? `<div class="opts${q.optStyle === 'img' ? ' imgs' : ''} rev">${q.options.map((o, j) => `<div class="opt${q.optStyle === 'img' ? ' img' : ''}${j === q.answer ? ' good' : j === it.user ? ' bad' : ''}">${q.optStyle === 'img' ? `<span class="oimg">${o}</span>` : o}</div>`).join('')}</div>` : `<div class="center"><span class="num">${t('yourAns')}: <b class="${it.ok ? 'pos' : 'neg'}">${it.user == null ? '—' : U.esc(it.user)}</b> · ${t('corrAns')}: <b>${U.esc(q.answerText)}</b></span></div>`}
        <p class="center muted num">${it.timeout ? t('timeout') : it.skipped ? t('skipped') : UI().fmtS(it.rt)}${it.hints ? ' · ' + it.hints + ' ' + t('hint') : ''}${it.changes ? ' · ' + it.changes + ' changes' : ''}</p></div></div></div>`;
      G.ENG.math(el);
      $('#rp0', el).onclick = () => { i = 0; draw(); }; $('#rpP', el).onclick = () => { i = Math.max(0, i - 1); draw(); }; $('#rpN', el).onclick = () => { i = Math.min(sess.qs.length - 1, i + 1); draw(); };
      $('#rpG', el).onclick = () => { playing = !playing; if (playing) step(); else clearTimeout(timer); draw(); }; $('#rpS', el).onchange = e => speed = +e.target.value;
      el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { i = +b.dataset.k; draw(); }); };
    const step = () => { clearTimeout(timer); const it = sess.items[i] || {}; timer = setTimeout(() => { if (!playing) return; if (i >= sess.qs.length - 1) { playing = false; draw(); return; } i++; draw(); step(); }, Math.min(20000, Math.max(400, (it.rt || 1000) / speed))); (G.ENG._timeouts = G.ENG._timeouts || []).push(timer); };
    draw();
  };
})(window);
/* v3: restart with the same settings (fresh questions); used by Ctrl+R and the palette */
(function (G) {
  const S = G.SESS;
  S.restart = (A, M, cfg) => { G.ENG.cleanup(); G.STORE.clearActive();
    if (A.id === 'practice') { const old = cfg.questions || []; const qs = old.map(q => q.recipe ? G.QB.fromRecipe(q.recipe, 'practice', new Set()) : JSON.parse(JSON.stringify(q))).filter(Boolean); return S.run(null, null, null, { A, M, cfg: Object.assign({}, cfg, { questions: qs }) }); }
    if (location.hash === `#/run/${A.id}/${M.id}/${cfg.tmode}`) return S.run(A.id, M.id, cfg.tmode);
    G.go(`#/run/${A.id}/${M.id}/${cfg.tmode}`); };
})(window);
