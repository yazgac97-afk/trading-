/* ===== Learning analytics v3 + data management
   AN3: skill taxonomy (families → skills), explainable mastery with evidence thresholds, readiness v3 (explained,
        insufficient evidence ≠ poor performance), mistake recurrence / long-term retention, adaptive targeting
   SRS3: transparent scheduling preview, user-created cards, review history
   PLAN: configurable daily plan (weights, objectives, durations) with skip/replace and a consolidated report
   DATA: CSV score export, flashcard/settings/workspace/keyboard export, settings import, duplicate-safe restore */
(function (G) {
  'use strict';
  const U = G.U; const DAY = 864e5; const T = () => G.LANG.ui === 'tr'; const L = (en, tr) => T() ? tr : en;
  const AN = G.AN; const AN3 = G.AN3 = {};
  // ---------------------------------------------------------------- skill taxonomy
  const name = f => (G.GENMETA[f] || f) + ' ' + f;
  AN3.SKILLS = [
    ['num', { en: 'Numerical Mathematics', tr: 'Sayısal matematik' }, [
      ['arith', { en: 'Arithmetic', tr: 'Aritmetik' }, /Arithmetic|Add \/ subtract|2-digit (addition|subtraction)|Subtract from|Numerical comparison|Number sense|Equations|Integer equations|Calendar|Unit conversion|Algebra|Counting/i],
      ['mult', { en: 'Multiplication', tr: 'Çarpma' }, /Multipl|Multiply|1×1|2×1|2×2|3×2|3×3|Squares|Cubes|Powers of|Difference of squares|Square ending|Perfect square/i],
      ['div', { en: 'Division', tr: 'Bölme' }, /Divid|Exact division|Missing factor|Divide by/i],
      ['ratio', { en: 'Ratios & rates', tr: 'Oranlar ve hızlar' }, /Ratio|Proportion|Mixtures|Rates|Work rate|Speed|FX|Physics/i],
      ['pct', { en: 'Percentages', tr: 'Yüzdeler' }, /Percent|Interest|Profit margins/i],
      ['frac', { en: 'Fractions & decimals', tr: 'Kesirler ve ondalıklar' }, /Fraction|Decimal|fraccmp|Add fractions/i],
      ['est', { en: 'Estimation & data', tr: 'Tahmin ve veri' }, /Estimation|Averages|Data interpretation|Area/i]]],
    ['prob', { en: 'Probability', tr: 'Olasılık' }, [
      ['bayes', { en: 'Bayes', tr: 'Bayes' }, /Bayes|bayes|sig_table/i],
      ['cond', { en: 'Conditional probability', tr: 'Koşullu olasılık' }, /Conditional|cond|table_cond|ratings_cond/i],
      ['comb', { en: 'Combinatorics', tr: 'Kombinatorik' }, /Combinatorics|Binomial coeff|ncr|_arr\b|word_arr|bag_arr|derange|lattice|rect_grid|multiset|pigeon|Ballot|distinct_digits|seats|poker|Sets/i],
      ['ev', { en: 'Expected value & variance', tr: 'Beklenen değer ve varyans' }, /Expect|EV of|Variance|var_|Martingale|ruin|stop_gt|max_unif|coupon|dice_payout|_ev\b|lootbox|Market making|Games/i],
      ['basic', { en: 'Basic probability', tr: 'Temel olasılık' }, /Probability|^p_|dice|coin|cards|Complement/i]]],
    ['spatial', { en: 'Spatial Reasoning', tr: 'Uzamsal akıl yürütme' }, [
      ['cube', { en: 'Cube folding', tr: 'Küp katlama' }, /Cube folding|mk_cube|box_net|mk_die/i],
      ['rot', { en: 'Mental rotation', tr: 'Zihinsel döndürme' }, /Spatial|mk_vane|mk_fold|mk_cogs|shape_turned|shape_mirror/i],
      ['shape', { en: 'Shape matching', tr: 'Şekil eşleştirme' }, /^shape_/i],
      ['visual', { en: 'Visual recognition', tr: 'Görsel tanıma' }, /Figures|Attention|wordcount|ctc_compare/i]]],
    ['logic', { en: 'Logical Reasoning', tr: 'Mantıksal akıl yürütme' }, [
      ['constraint', { en: 'Constraint solving', tr: 'Kısıt çözme' }, /Logic puzzles|sig_sky|Puzzles|nim|ternary|Riddles/i],
      ['seq', { en: 'Sequences', tr: 'Diziler' }, /Series|letters|sequence/i],
      ['pattern', { en: 'Pattern recognition', tr: 'Örüntü tanıma' }, /ctc_matrix|odd_fig|series_fig|Analogies|Letter codes|cipher/i],
      ['deduction', { en: 'Deduction', tr: 'Tümdengelim' }, /Logic|Syllogism|Verbal|Antonyms|Sentence|tfu|order|rank|knockout/i]]],
  ];
  AN3.skillOf = fam => { const n = name(fam); for (const [g, , subs] of AN3.SKILLS) for (const [k, , re] of subs) if (re.test(n)) return [g, k]; return fam.startsWith('p_') ? ['prob', 'basic'] : ['num', 'arith']; };
  AN3.familiesOf = (g, k) => { const all = Object.keys(G.GENMETA).concat((G.PNAMES || []).map(p => 'p_' + p)); return all.filter(f => { const s = AN3.skillOf(f); return s[0] === g && (!k || s[1] === k); }); };
  AN3.recOf = fam => fam.startsWith('p_') ? (G.PITEM && G.PITEM[fam.slice(2)] ? ['dp4', fam.slice(2), 3] : null) : (G.GEN && G.GEN[fam] ? ['gen', fam] : null);
  // ---------------------------------------------------------------- explainable mastery
  AN3.cfg = () => Object.assign({ minObs: 8, mastered: .9, proficient: .75, developing: .5, retentionDays: 3 }, G.getPref('mastery', {}));
  AN3.mastery = s => { const c = AN3.cfg(); if (!s || s.n < c.minObs) return { level: 'na', n: s ? s.n : 0, acc: s ? s.recentAcc : null, why: L(`Insufficient evidence: ${s ? s.n : 0} of ${c.minObs} required observations.`, `Yetersiz kanıt: gereken ${c.minObs} gözlemden ${s ? s.n : 0}.`) };
    const a = s.recentAcc; const level = a >= c.mastered && s.retained ? 'mastered' : a >= c.proficient ? 'proficient' : a >= c.developing ? 'developing' : 'weak';
    return { level, n: s.n, acc: a, why: L(`Recent accuracy ${Math.round(a * 100)}% over the last ${Math.min(20, s.n)} answers (n=${s.n}).${level === 'proficient' && a >= c.mastered ? ' Mastery also needs a correct answer after a gap of ' + c.retentionDays + '+ days.' : ''}`, `Son ${Math.min(20, s.n)} cevapta isabet %${Math.round(a * 100)} (n=${s.n}).${level === 'proficient' && a >= c.mastered ? ' Ustalık için ' + c.retentionDays + '+ gün aradan sonra doğru cevap da gerekir.' : ''}`) }; };
  AN3.LEVEL = { na: { en: 'Insufficient evidence', tr: 'Yetersiz kanıt' }, weak: { en: 'Weak', tr: 'Zayıf' }, developing: { en: 'Developing', tr: 'Gelişiyor' }, proficient: { en: 'Proficient', tr: 'Yetkin' }, mastered: { en: 'Mastered', tr: 'Ustalaşmış' } };
  AN3.masteryHTML = m => { const cls = m.level === 'na' ? 'na' : m.level === 'weak' ? 'lo' : m.level === 'developing' ? 'mid' : ''; return `<span title="${U.esc(m.why)}"><span class="mbar ${cls}"><i style="width:${m.acc == null || m.level === 'na' ? 0 : Math.round(m.acc * 100)}%"></i></span> <span class="ev ${m.level === 'na' ? 'low' : ''}">${G.L(AN3.LEVEL[m.level])}</span></span>`; };
  // family stats with retention (correct answer after a ≥ N-day gap)
  AN3.famStats = answers => { const c = AN3.cfg(); const st = AN.famStats(answers); const by = AN.group(answers, a => a.family); st.forEach(s => { const v = by.get(s.family) || []; let last = null, ret = false; v.forEach(a => { if (last != null && a.at - last >= c.retentionDays * DAY && a.ok) ret = true; last = a.at; }); s.retained = ret; s.first = v.length ? v[0].at : null; const prev = v.slice(-40, -20); s.prevAcc = prev.length >= 5 ? prev.filter(a => a.ok).length / prev.length : null; s.delta = s.prevAcc == null ? null : s.recentAcc - s.prevAcc; }); return st; };
  AN3.skillTable = answers => { const st = AN3.famStats(answers); const rows = []; AN3.SKILLS.forEach(([g, gl, subs]) => subs.forEach(([k, kl]) => { const fs = st.filter(s => { const x = AN3.skillOf(s.family); return x[0] === g && x[1] === k; }); const v = answers.filter(a => { const x = AN3.skillOf(a.family); return x[0] === g && x[1] === k; }); const recent = v.slice(-40); const rts = v.filter(a => !a.skipped).map(a => a.rt);
    const s = v.length ? { n: v.length, recentAcc: recent.filter(a => a.ok).length / recent.length, retained: fs.some(f => f.retained), med: AN.pct(rts, .5), last: v[v.length - 1].at } : null; const prev = v.slice(-80, -40); const delta = s && prev.length >= 8 ? s.recentAcc - prev.filter(a => a.ok).length / prev.length : null;
    const weakest = fs.filter(f => f.n >= 3).sort((a, b) => a.recentAcc - b.recentAcc)[0];
    rows.push({ g, gl, k, kl, s, m: AN3.mastery(s), delta, fams: AN3.familiesOf(g, k), weakest }); })); return rows; };
  // ---------------------------------------------------------------- readiness v3 (transparent)
  AN3.readiness = (sessions, A) => { const ref = sessions.filter(s => s.aid === A.id && (s.legacy || s.tmode === 'reference')); const fams = new Set(); A.modes.forEach(M => (M.recipes || []).forEach(rc => fams.add(rc[0] === 'gen' ? rc[1] : 'p_' + rc[1])));
    const seen = new Set(AN.answers(sessions.filter(s => s.aid === A.id)).map(a => a.family)); const famCover = fams.size ? [...fams].filter(f => seen.has(f)).length / fams.size : null;
    const r = AN.readiness(sessions, A); const enough = ref.length >= 2;
    return { evidence: ref.length, enough, val: enough && r ? r.val : null, acc: r ? r.acc : null, cover: r ? r.cover : null, famCover, trend: r ? r.trend : null,
      how: L('Readiness = 75% × mean accuracy of your last 5 reference attempts + 25% × the share of questions you reached in them. Shown only with ≥ 2 reference attempts; it is a summary of your own history, not a prediction of any hiring outcome.', 'Hazırlık = son 5 referans denemenin ortalama isabeti × %75 + bu denemelerde ulaştığın soru oranı × %25. En az 2 referans denemesiyle gösterilir; yalnızca kendi geçmişinin özetidir, işe alım sonucunu tahmin etmez.') }; };
  // ---------------------------------------------------------------- mistakes: recurrence and long-term retention
  AN3.recurrence = (ans) => { const by = AN.group(ans, a => a.family); const out = {}; by.forEach((v, fam) => { let lastErr = null, recurred = false, fixedShort = false, fixedLong = false; v.forEach(a => { if (!a.ok && !a.skipped) { if (lastErr != null && a.at - lastErr >= 2 * DAY) recurred = true; lastErr = a.at; } else if (a.ok && lastErr != null) { if (a.at - lastErr < DAY) fixedShort = true; if (a.at - lastErr >= 3 * DAY) fixedLong = true; } }); out[fam] = { recurred, fixedShort, fixedLong }; }); return out; };
  // ---------------------------------------------------------------- adaptive targeting (explained)
  AN3.ADAPT = { balanced: { en: 'Balanced', tr: 'Dengeli' }, accuracy: { en: 'Accuracy-focused', tr: 'İsabet odaklı' }, speed: { en: 'Speed-focused', tr: 'Hız odaklı' }, weakness: { en: 'Weakness-focused', tr: 'Zayıflık odaklı' }, retention: { en: 'Retention-focused', tr: 'Kalıcılık odaklı' } };
  AN3.adaptWeights = (fams, statsByFam, focus) => fams.map(fam => { const s = statsByFam[fam]; if (!s || s.n < 3) return { fam, w: .8, why: L('little data yet — sampling to learn your level', 'henüz az veri — seviyeni öğrenmek için örnekleniyor') };
    const accGap = Math.max(0, 1 - s.recentAcc); const slow = s.med && s.medAll ? Math.max(0, s.med / s.medAll - 1) : 0; const stale = s.last ? Math.min(1, (Date.now() - s.last) / (14 * DAY)) : 1;
    let w = .15; let why;
    if (focus === 'accuracy') { w += accGap * 1.6; why = L(`recent accuracy ${Math.round(s.recentAcc * 100)}%`, `son isabet %${Math.round(s.recentAcc * 100)}`); }
    else if (focus === 'speed') { w += (s.recentAcc >= .7 ? 1 : .3) * (s.med ? Math.min(2, s.med / 20000) : .5); why = L(`median ${(s.med / 1000).toFixed(1)} s`, `medyan ${(s.med / 1000).toFixed(1)} sn`); }
    else if (focus === 'retention') { w += stale * 1.2 + (s.retained ? 0 : .4); why = L(`last practised ${Math.round((Date.now() - s.last) / DAY)} days ago`, `son çalışma ${Math.round((Date.now() - s.last) / DAY)} gün önce`); }
    else if (focus === 'weakness') { w += accGap * 2.2 + (s.recentAcc < .5 ? .6 : 0); why = L(`weak: ${Math.round(s.recentAcc * 100)}% recent`, `zayıf: son %${Math.round(s.recentAcc * 100)}`); }
    else { w += accGap * 1.2 + slow * .3 + stale * .3; why = L(`accuracy ${Math.round(s.recentAcc * 100)}%, ${Math.round((Date.now() - s.last) / DAY)} days since practice`, `isabet %${Math.round(s.recentAcc * 100)}, ${Math.round((Date.now() - s.last) / DAY)} gün önce`); }
    return { fam, w, why }; });

  // ---------------------------------------------------------------- spaced repetition v3 (same SM-2 variant, made transparent)
  const SRS = G.SRS;
  SRS.preview = c => { const sim = g => { const x = Object.assign({}, c); if (g === 0) return 10 * 60000; x.reps++; const ivl = x.reps === 1 ? (g === 3 ? 3 : 1) : x.reps === 2 ? (g === 1 ? 3 : 6) : Math.round(x.ivl * (g === 1 ? 1.2 : g === 3 ? x.ease * 1.3 : x.ease)); return ivl * DAY; }; return [0, 1, 2, 3].map(sim); };
  SRS.fmtIvl = ms => ms < 3600000 ? Math.round(ms / 60000) + (T() ? ' dk' : ' min') : ms < DAY ? Math.round(ms / 3600000) + (T() ? ' sa' : ' h') : Math.round(ms / DAY) + (T() ? ' g' : ' d');
  const gradeBase = SRS.grade; SRS.grade = (c, g, ms) => { c.hist = (c.hist || []).concat({ at: Date.now(), g, ms: ms == null ? null : Math.round(ms), ivl: c.ivl }).slice(-60); return gradeBase(c, g); };
  SRS.addUser = (front, back, tags) => G.STORE.putSrs({ id: 'u:' + U.uid(), kind: 'user', front: String(front).slice(0, 2000), back: String(back).slice(0, 4000), tags: tags || '', due: Date.now(), ivl: 0, ease: 2.5, reps: 0, lapses: 0, added: Date.now() });
  SRS.SCHED_TEXT = () => L('Scheduling (SM-2 variant): Again → back in 10 minutes, ease −0.20. First success: 1 day (Easy: 3). Second: 6 days (Hard: 3). Then interval × ease (Hard × 1.2, Easy × ease × 1.3). Ease starts at 2.5, never below 1.3; Hard −0.15, Easy +0.15.', 'Zamanlama (SM-2 varyantı): Tekrar → 10 dakika sonra, kolaylık −0,20. İlk başarı: 1 gün (Kolay: 3). İkinci: 6 gün (Zor: 3). Sonra aralık × kolaylık (Zor × 1,2, Kolay × kolaylık × 1,3). Kolaylık 2,5 ile başlar, 1,3’ün altına inmez; Zor −0,15, Kolay +0,15.');

  // ---------------------------------------------------------------- daily plan v3
  const PLAN = G.PLAN = {};
  PLAN.OBJ = { general: { en: 'General improvement', tr: 'Genel gelişim' }, numeric: { en: 'Numerical speed', tr: 'Sayısal hız' }, prob: { en: 'Probability', tr: 'Olasılık' }, spatial: { en: 'Spatial reasoning', tr: 'Uzamsal akıl yürütme' }, logic: { en: 'Logical reasoning', tr: 'Mantıksal akıl yürütme' }, company: { en: 'Selected company category', tr: 'Seçili firma kategorisi' }, mistakes: { en: 'Mistake recovery', tr: 'Hata telafisi' }, final: { en: 'Final interview preparation', tr: 'Son mülakat hazırlığı' } };
  PLAN.DUR = [5, 10, 15, 20, 30, 45, 60, 90];
  PLAN.cfg = () => Object.assign({ w: [40, 40, 20], obj: 'general', firm: '' }, G.getPref('planCfg', {}));
  PLAN.build = async (minutes, cfgIn) => {
    const c = Object.assign(PLAN.cfg(), cfgIn || {}); const ss = (await G.STORE.sessions()).filter(s => !s.legacy); let ans = AN.answers(ss);
    let pool = Object.keys(G.GEN || {}).filter(k => !/^(mv_|abc|sig_sky)/.test(k)).concat((G.PNAMES || []).filter(p => G.PITEM && G.PITEM[p]).map(p => 'p_' + p));
    const objFilter = { numeric: f => AN3.skillOf(f)[0] === 'num', prob: f => AN3.skillOf(f)[0] === 'prob', spatial: f => AN3.skillOf(f)[0] === 'spatial', logic: f => AN3.skillOf(f)[0] === 'logic' }[c.obj];
    if (objFilter) pool = pool.filter(objFilter);
    if (c.obj === 'company' && c.firm) { const fams = new Set(); G.ASSESS.filter(a => a.firm === c.firm).forEach(A => A.modes.forEach(M => (M.recipes || []).forEach(rc => fams.add(rc[0] === 'gen' ? rc[1] : 'p_' + rc[1])))); pool = pool.filter(f => fams.has(f)); if (!pool.length) pool = [...fams].filter(f => AN3.recOf(f)); }
    if (objFilter || c.obj === 'company') ans = ans.filter(a => pool.includes(a.family));
    const fams = AN.famStats(ans).filter(f => AN3.recOf(f.family) && pool.includes(f.family));
    const budget = Math.max(5, Math.round(minutes * 60 / (c.obj === 'numeric' ? 12 : 40)));
    let w = c.w.map(x => Math.max(0, +x || 0)); if (c.obj === 'mistakes') w = [80, 20, 0]; if (c.obj === 'final') w = [30, 40, 30]; const sw = U.sum(w) || 1;
    const nRev = Math.round(budget * w[0] / sw), nWeak = Math.round(budget * w[1] / sw); const items = [];
    const due = (await SRS.due()).filter(x => x.kind === 'q' && (!objFilter || pool.includes(x.q.family)));
    due.slice(0, nRev).forEach(x => items.push({ q: x.q, kind: 'rev', why: { en: 'Due for spaced revision', tr: 'Aralıklı tekrar vakti geldi' } }));
    const mist = (await AN.mistakes()).filter(m => !m.resolved && m.cat !== 'slow' && m.q && m.q.recipe && (!objFilter || pool.includes(m.family))).slice(-200).reverse();
    for (const m of mist) { if (items.length >= nRev) break; if (!items.some(p => p.q && p.q.cid === m.q.cid)) items.push({ recipe: m.q.recipe, kind: 'rev', fam: m.family, why: { en: 'Recent mistake (' + G.AN.catLabel(m.cat) + ') — new numbers, same idea', tr: 'Son hata (' + G.AN.catLabel(m.cat) + ') — aynı fikir, yeni sayılar' } }); }
    const weak = fams.filter(f => f.n >= 2).slice(0, 6); let wi = 0; while (weak.length && items.length < nRev + nWeak) { const f = weak[wi++ % weak.length]; items.push({ recipe: AN3.recOf(f.family), kind: 'weak', fam: f.family, why: { en: `Weak family: ${f.topic} (${Math.round(f.recentAcc * 100)}% recent accuracy)`, tr: `Zayıf aile: ${f.topic} (son isabet %${Math.round(f.recentAcc * 100)})` } }); }
    while (items.length < budget && pool.length) { const fam = U.pick(pool); items.push({ recipe: AN3.recOf(fam), kind: 'mix', fam, why: { en: 'Interleaved practice', tr: 'Serpiştirilmiş pratik' } }); }
    return { minutes, cfg: c, items: items.filter(x => x.q || x.recipe) };
  };
  PLAN.questions = plan => { const av = new Set(); const qs = []; plan.items.forEach(p => { let q = p.q ? JSON.parse(JSON.stringify(p.q)) : null; if (!q && p.recipe) { try { q = G.QB.fromRecipe(p.recipe, 'daily', av); } catch (e) { q = null; } } if (q) { q._why = p.why; q._plan = p.kind; qs.push(q); } }); return qs; };
  PLAN.replace = (plan, i) => { const p = plan.items[i]; const pool = Object.keys(G.GEN || {}).filter(k => !/^(mv_|abc|sig_sky)/.test(k)); const fam = U.pick(pool); plan.items[i] = { recipe: ['gen', fam], kind: 'mix', fam, why: { en: 'Replacement (interleaved practice)', tr: 'Değişim (serpiştirilmiş pratik)' } }; void p; return plan; };
  // consolidated report for a finished daily session
  PLAN.report = (sess, allAns) => { const items = (sess.items || []).map((it, i) => ({ it, q: sess.qs[i] })).filter(x => x.it && x.q); const byKind = AN.group(items, x => x.q._plan || 'mix');
    const rows = [...byKind.entries()].map(([k, v]) => ({ k, n: v.length, ok: v.filter(x => x.it.ok).length }));
    const fams = AN.group(items, x => x.q.family); const improved = [], review = [];
    fams.forEach((v, fam) => { const prev = allAns.filter(a => a.family === fam && a.sid !== sess.id); const pAcc = prev.length >= 5 ? prev.slice(-20).filter(a => a.ok).length / Math.min(20, prev.length) : null; const nAcc = v.filter(x => x.it.ok).length / v.length; if (pAcc != null && nAcc > pAcc + .1) improved.push([v[0].q.topic || fam, pAcc, nAcc]); if (nAcc < .6) review.push([v[0].q.topic || fam, nAcc, fam]); });
    return { rows, improved, review }; };

  // ---------------------------------------------------------------- data management
  const DATA = G.DATA = {};
  const csvCell = v => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  DATA.exportCSV = async () => { const ss = (await G.SESS.validSessions()).filter(s => !s.legacy); const head = ['date', 'assessment', 'mode', 'training', 'score', 'total', 'accuracy', 'answered', 'correct', 'skipped', 'median_ms', 'total_ms', 'config_key', 'session_id'];
    const rows = ss.map(s => { const A = G.ASSESS.find(a => a.id === s.aid); const sm = s.sum || {}; return [new Date(s.at).toISOString(), A ? A.title : (s.cfg && s.cfg.title) || s.aid, s.mid, s.tmode, G.AN.score(s), sm.total, sm.acc == null ? '' : U.round(sm.acc, 4), sm.answered, sm.ok, sm.skipped, sm.medRt, sm.totalMs, s.cfgKey, s.id]; });
    const txt = '\ufeff' + [head].concat(rows).map(r => r.map(csvCell).join(',')).join('\n'); G.UI.download(`trader-math-assessments-scores-${new Date().toISOString().slice(0, 10)}.csv`, txt); return rows.length; };
  DATA.exportFlash = async () => { const c = await G.STORE.srs(); G.UI.download(`trader-math-assessments-flashcards-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ oaFlash: 1, cards: c }, null, 1)); return c.length; };
  DATA.importFlash = async txt => { const o = JSON.parse(txt); if (!o || o.oaFlash !== 1 || !Array.isArray(o.cards)) throw new Error('not a flashcard export'); const have = new Set((await G.STORE.srs()).map(c => c.id)); let add = 0, skip = 0; for (const c of o.cards) { if (!c || typeof c.id !== 'string' || have.has(c.id)) { skip++; continue; } await G.STORE.putSrs(c); add++; } return { add, skip }; };
  // settings = every oa.pref.* / oa2.* / oa3.* key except volatile history; API credentials are never in localStorage
  const isSetting = k => (/^oa\.pref\./.test(k) || /^oa[23]\./.test(k) || k === 'oa.lang') && !/^oa2\.hist\.|^oa2\.active|^oa\.pref\.tabs$|lastAutoBackup/.test(k);
  DATA.exportSettings = (only) => { const o = {}; Object.keys(localStorage).filter(isSetting).filter(k => !only || only.test(k)).forEach(k => o[k] = localStorage.getItem(k)); return JSON.stringify({ oaSettings: 1, at: new Date().toISOString(), keys: o }, null, 1); };
  DATA.importSettings = txt => { const o = JSON.parse(txt); if (!o || o.oaSettings !== 1 || typeof o.keys !== 'object') throw new Error('not a settings export'); let n = 0; Object.keys(o.keys).forEach(k => { if (isSetting(k) && typeof o.keys[k] === 'string' && o.keys[k].length < 200000) { localStorage.setItem(k, o.keys[k]); n++; } }); return n; };
  DATA.resetCategory = cat => { const map = { appearance: /^oa2\.theme|^oa2\.density|^oa3\.typo/, keyboard: /^oa3\.keys|^oa2\.keys/, gameplay: /^oa3\.prog$|^oa3\.decsep|^oa\.pref\.keypad|^oa\.pref\.shapeSize/, assess: /^oa3\.prog\.|^oa\.pref\.cfg\.|^oa\.pref\.presets\./, language: /^oa2\.lang|^oa\.lang$/, workspace: /^oa\.pref\.nav\.|^oa\.pref\.tabs|^oa2\.wl\.|^oa\.pref\.inspector|^oa\.pref\.bp/ }; const re = map[cat]; if (!re) return 0; let n = 0; Object.keys(localStorage).filter(k => re.test(k)).forEach(k => { localStorage.removeItem(k); n++; }); return n; };
})(window);
