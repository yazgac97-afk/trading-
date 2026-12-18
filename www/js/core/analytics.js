/* ===== Analytics: session summaries, mistake classification, statistics, readiness, SRS, daily selection =====
   Everything is computed from the user's own local session records. No external benchmarks. */
(function (G) {
  'use strict';
  const U = G.U; const AN = G.AN = {};
  const DAY = 864e5;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const mean = a => a.length ? sum(a) / a.length : null;
  const pct = (a, p) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const i = (s.length - 1) * p; const lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
  const sd = a => { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(sum(a.map(x => (x - m) ** 2)) / (a.length - 1)); };
  AN.mean = mean; AN.pct = pct; AN.sd = sd;

  // ---------------- summary of a finished session (stored on the record)
  AN.summarize = s => {
    if (s.legacy) return s;
    const it = s.items || []; const n = s.engine === 'shape' ? it.length : (s.qs ? s.qs.length : it.length);
    const ok = it.filter(x => x && x.ok).length, wrong = it.filter(x => x && !x.ok && !x.skipped).length, skipped = it.filter(x => x && x.skipped).length, timeouts = it.filter(x => x && x.timeout).length;
    const rts = it.filter(x => x && !x.skipped && x.rt > 0).map(x => x.rt); const okRts = it.filter(x => x && x.ok && x.rt > 0).map(x => x.rt);
    const elapsed = s.engine === 'multi' || s.engine === 'shape' ? (s.cfg.time || 0) * 1000 : sum(it.map(x => (x && x.rt) || 0));
    const sm = { score: s.engine === 'multi' ? s.score : ok, total: s.engine === 'multi' ? null : n, ok, wrong, skipped, timeouts, acc: s.engine === 'multi' ? null : (n ? ok / n : 0), answered: ok + wrong,
      totalMs: Math.round(elapsed), avgRt: mean(rts), medRt: pct(rts, .5), p90: pct(rts, .9), fastOk: okRts.length ? Math.min(...okRts) : null, slowOk: okRts.length ? Math.max(...okRts) : null, hints: sum(it.map(x => (x && x.hints) || 0)) };
    if (s.engine === 'multi') { const x = s.extra; sm.acc = x.qRight + x.qWrong + x.qMissed ? x.qRight / (x.qRight + x.qWrong + x.qMissed) : 0; }
    sm.qpm = elapsed ? (sm.answered || it.length) / (elapsed / 60000) : null; sm.cpm = elapsed ? ok / (elapsed / 60000) : null;
    s.sum = sm; return s;
  };
  AN.score = s => s.legacy ? s.score : (s.sum ? s.sum.score : 0);
  AN.acc = s => s.legacy ? (s.acc == null ? null : s.acc) : (s.sum ? s.sum.acc : null);
  AN.avgRt = s => s.legacy ? (s.avg != null ? s.avg * 1000 : null) : (s.sum ? s.sum.avgRt : null);

  // ---------------- answer-level records (flattened) for analytics
  AN.answers = sessions => { const out = []; sessions.forEach(s => { if (s.legacy || !s.items || s.engine === 'multi') return; s.items.forEach((it, i) => { if (!it) return; const q = s.engine === 'shape' ? null : s.qs[it.qi != null ? it.qi : i];
    const fam = s.engine === 'shape' ? 'shape_' + it.type : (q && q.family) || 'unknown';
    out.push({ sid: s.id, qi: it.qi != null ? it.qi : i, pos: i, n: s.engine === 'shape' ? s.items.length : s.qs.length, aid: s.aid, mid: s.mid, firm: (G.ASSESS.find(a => a.id === s.aid) || {}).firm, tmode: s.tmode, at: s.at + (i * 1000), day: Math.floor((s.at) / DAY), family: fam, topic: q ? q.topic : 'Shape match', diff: q ? q.diff : null, ok: !!it.ok, skipped: !!it.skipped, timeout: !!it.timeout, rt: it.rt || 0, hints: it.hints || 0, user: it.user, err: it.err, q, it, s }); }); }); return out; };

  // ---------------- mistake classification (automatic; user can reclassify)
  AN.CATS = ['calculation', 'misread', 'formula', 'denominator', 'sign', 'decimal', 'probmis', 'logic', 'spatial', 'memory', 'premature', 'timeout', 'slow', 'complexity', 'unanswered'];
  AN.CAT_L = { calculation: ['Calculation error', 'Hesap hatası'], misread: ['Misread question', 'Soruyu yanlış okuma'], formula: ['Incorrect formula', 'Yanlış formül'], denominator: ['Incorrect denominator', 'Yanlış payda'], sign: ['Sign error', 'İşaret hatası'], decimal: ['Decimal placement', 'Ondalık hatası'], probmis: ['Probability misconception', 'Olasılık yanılgısı'], logic: ['Logical deduction error', 'Mantıksal çıkarım hatası'], spatial: ['Spatial rotation error', 'Uzamsal döndürme hatası'], memory: ['Memory error', 'Hafıza hatası'], premature: ['Premature response', 'Aceleci cevap'], timeout: ['Timeout', 'Süre doldu'], slow: ['Slow correct answer', 'Yavaş doğru'], complexity: ['Unnecessary complexity', 'Gereksiz karmaşıklık'], unanswered: ['Unanswered', 'Cevapsız'] };
  AN.catLabel = c => (AN.CAT_L[c] || [c, c])[G.LANG.ui === 'tr' ? 1 : 0];
  const numOf = v => { if (v == null) return null; const f = U.parseFracStrict ? U.parseFracStrict(String(v)) : null; if (f != null && isFinite(f)) return f; const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : null; };
  const SPATIAL = /cube|net|shape|pent|fold|odd_fig|matrix|series_fig/; const LOGIC = /sky|seats|logic|letters|tfu|order|cmp|nim|ballot/; const MEM = /abc_.*(recall|counter|hidden)/;
  AN.classify = (a, famMed) => {
    if (a.skipped && a.timeout) return 'timeout'; if (a.skipped) return 'unanswered';
    if (a.s.engine === 'shape') { if (a.ok) return null; return a.err === 'rotation' || a.err === 'reflection' ? 'spatial' : a.err === 'timeout' ? 'timeout' : 'misread'; }
    const med = famMed && famMed[a.family];
    if (a.ok) return med && a.rt > med * 1.6 && a.rt > 8000 ? 'slow' : null;
    if (med && a.rt < med * 0.35 && a.rt < 4000) return 'premature';
    const q = a.q; if (!q) return 'calculation';
    let target = null, user = null;
    if (q.kind === 'typed') { target = numOf(String(q.answerText).split(' ')[0]); user = numOf(a.user); }
    else if (q.kind === 'mcq' && typeof a.user === 'number') { target = numOf(U.strip ? U.strip(q.options[q.answer]) : q.options[q.answer]); user = numOf(G.QB.strip(q.options[a.user])); }
    if (target != null && user != null && target !== 0) {
      if (Math.abs(user + target) < 1e-9) return 'sign';
      const r = user / target; if ([10, 100, 1000, .1, .01, .001].some(k => Math.abs(r - k) < 1e-9)) return 'decimal';
      if (target > 0 && target < 1 && Math.abs(user - (1 - target)) < 1e-9) return 'probmis';
    }
    if (SPATIAL.test(a.family)) return 'spatial'; if (MEM.test(a.family)) return 'memory'; if (LOGIC.test(a.family)) return 'logic';
    if (/^p_|prob|bayes|dice|coin|card|dp|cm_/.test(a.family) || /Probab/i.test(q.topic || '')) return 'probmis';
    return 'calculation';
  };
  AN.mistakeKey = a => a.sid + ':' + a.qi;
  AN.familyMedians = answers => { const by = {}; answers.filter(a => a.ok && a.rt > 0).forEach(a => (by[a.family] = by[a.family] || []).push(a.rt)); const m = {}; Object.keys(by).forEach(k => m[k] = pct(by[k], .5)); return m; };
  AN.mistakes = async () => {
    const ss = (await G.STORE.sessions()).filter(s => !s.legacy); const ans = AN.answers(ss); const med = AN.familyMedians(ans);
    const notes = {}; (await G.STORE.notes()).forEach(n => { if (n.kind === 'mistake') notes[n.key] = n; });
    return ans.map(a => { const k = AN.mistakeKey(a); const auto = AN.classify(a, med); const note = notes[k]; return Object.assign(a, { key: k, auto, cat: note && note.cat ? note.cat : auto, resolved: !!(note && note.resolved) }); }).filter(a => a.cat);
  };
  AN.setMistake = (key, patch) => G.STORE.notes().then(ns => { const n = ns.find(x => x.id === 'm:' + key) || { id: 'm:' + key, kind: 'mistake', key }; Object.assign(n, patch); return G.STORE.putNote(n); });

  // ---------------- grouping helpers
  AN.group = (arr, keyFn) => { const m = new Map(); arr.forEach(x => { const k = keyFn(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return m; };
  AN.famStats = answers => { const g = AN.group(answers, a => a.family); return [...g.entries()].map(([k, v]) => { const rts = v.filter(a => !a.skipped).map(a => a.rt); const recent = v.slice(-20); return { family: k, topic: (v[0].q && v[0].q.topic) || k, n: v.length, acc: v.filter(a => a.ok).length / v.length, recentAcc: recent.filter(a => a.ok).length / recent.length, med: pct(rts, .5), p90: pct(rts, .9), last: v[v.length - 1].at }; }).sort((a, b) => a.recentAcc - b.recentAcc); };
  AN.period = (sessions, days) => days ? sessions.filter(s => s.at >= Date.now() - days * DAY) : sessions;
  AN.compatible = (sessions, s) => sessions.filter(x => !x.legacy && x.cfgKey && x.cfgKey === s.cfgKey);
  AN.modeSessions = (sessions, aid, mid, tmode = 'reference') => sessions.filter(s => s.aid === aid && s.mid === mid && (s.legacy ? tmode === 'reference' : s.tmode === tmode));
  AN.rolling = (vals, w) => vals.map((_, i) => { const sl = vals.slice(Math.max(0, i - w + 1), i + 1).filter(v => v != null); return sl.length ? mean(sl) : null; });
  AN.fatigue = answers => { const bins = [0, 0, 0, 0, 0].map(() => ({ ok: 0, n: 0 })); answers.forEach(a => { if (!a.n) return; const b = Math.min(4, Math.floor(5 * a.pos / a.n)); bins[b].n++; if (a.ok) bins[b].ok++; }); return bins.map(b => b.n ? b.ok / b.n : null); };
  AN.hist = (vals, nb) => { if (!vals.length) return []; const mx = pct(vals, .98) || Math.max(...vals); const w = mx / nb || 1; const bins = new Array(nb).fill(0); vals.forEach(v => bins[Math.min(nb - 1, Math.floor(v / w))]++); return bins.map((c, i) => ({ lo: i * w, hi: (i + 1) * w, c })); };

  // ---------------- readiness (own reference results only; no external thresholds)
  AN.readiness = (sessions, A) => {
    const ref = sessions.filter(s => s.aid === A.id && (s.legacy || s.tmode === 'reference')); if (!ref.length) return null;
    const last = ref.slice(-5); const accs = last.map(AN.acc).filter(v => v != null);
    const acc = accs.length ? mean(accs) : null; const att = last.filter(s => !s.legacy && s.sum && s.sum.total).map(s => s.sum.answered / s.sum.total); const cover = att.length ? mean(att) : null;
    const trend = ref.length >= 4 ? mean(ref.slice(-2).map(AN.acc).filter(v => v != null)) - mean(ref.slice(-4, -2).map(AN.acc).filter(v => v != null)) : null;
    const val = acc == null ? null : Math.round(100 * (cover == null ? acc : (0.75 * acc + 0.25 * cover)));
    return { val, acc, cover, trend, n: ref.length };
  };

  // ---------------- spaced repetition (SM-2 variant). Card: {id, kind:'q'|'tech', ref, due, ivl, ease, reps, lapses}
  const SRS = G.SRS = {};
  SRS.addQuestion = (q, sess) => G.STORE.putSrs({ id: 'q:' + q.cid, kind: 'q', q: JSON.parse(JSON.stringify(q)), src: sess ? sess.aid : '', due: Date.now(), ivl: 0, ease: 2.5, reps: 0, lapses: 0, added: Date.now() });
  SRS.addTech = tid => G.STORE.putSrs({ id: 't:' + tid, kind: 'tech', ref: tid, due: Date.now(), ivl: 0, ease: 2.5, reps: 0, lapses: 0, added: Date.now() });
  SRS.grade = (c, g) => { // g: 0 again, 1 hard, 2 good, 3 easy
    if (g === 0) { c.lapses++; c.reps = 0; c.ivl = 0; c.due = Date.now() + 10 * 60000; c.ease = Math.max(1.3, c.ease - .2); }
    else { c.reps++; c.ivl = c.reps === 1 ? (g === 3 ? 3 : 1) : c.reps === 2 ? (g === 1 ? 3 : 6) : Math.round(c.ivl * (g === 1 ? 1.2 : g === 3 ? c.ease * 1.3 : c.ease)); c.ease = Math.max(1.3, c.ease + (g === 1 ? -.15 : g === 3 ? .15 : 0)); c.due = Date.now() + c.ivl * DAY; }
    return G.STORE.putSrs(c);
  };
  SRS.due = async () => (await G.STORE.srs()).filter(c => c.due <= Date.now()).sort((a, b) => a.due - b.due);

  // ---------------- daily session selection (documented rule: 40% revision/mistakes, 40% weakest families, 20% mixed)
  AN.dailyPlan = async (minutes) => {
    const ss = (await G.STORE.sessions()).filter(s => !s.legacy); const ans = AN.answers(ss); const recOf = fam => fam.startsWith('p_') && G.PITEM && G.PITEM[fam.slice(2)] ? ['dp4', fam.slice(2), 3] : (G.GEN && G.GEN[fam] ? ['gen', fam] : null); AN.recOf = recOf;
    const fams = AN.famStats(ans).filter(f => recOf(f.family));
    const budget = Math.max(5, Math.round(minutes * 60 / 40)); // ≈40 s per question
    const plan = [];
    const mist = (await AN.mistakes()).filter(m => !m.resolved && m.cat !== 'slow' && m.q && m.q.recipe).slice(-200);
    const due = (await SRS.due()).filter(c => c.kind === 'q');
    const nRev = Math.round(budget * .4), nWeak = Math.round(budget * .4), nMix = budget - nRev - nWeak;
    due.slice(0, nRev).forEach(c => plan.push({ q: c.q, why: { en: 'Due for spaced revision', tr: 'Aralıklı tekrar vakti geldi' } }));
    for (const m of mist.reverse()) { if (plan.length >= nRev) break; if (!plan.some(p => p.q.cid === m.q.cid)) plan.push({ recipe: m.q.recipe, why: { en: 'Recent mistake (' + AN.CAT_L[m.cat][0] + ') — new numbers, same idea', tr: 'Son hata (' + AN.CAT_L[m.cat][1] + ') — aynı fikir, yeni sayılar' } }); }
    const weak = fams.filter(f => f.n >= 2).slice(0, 6); let wi = 0; while (weak.length && plan.length < nRev + nWeak) { const f = weak[wi++ % weak.length]; plan.push({ recipe: recOf(f.family), why: { en: `Weak family: ${f.topic} (${Math.round(f.recentAcc * 100)}% recent accuracy)`, tr: `Zayıf aile: ${f.topic} (son isabet %${Math.round(f.recentAcc * 100)})` } }); }
    const all = Object.keys(G.GEN || {}).filter(k => !/^(mv_|abc|sig_sky)/.test(k)); while (plan.length < budget && all.length) plan.push({ recipe: ['gen', U.pick(all)], why: { en: 'Interleaved review', tr: 'Serpiştirilmiş tekrar' } });
    const av = new Set(); const qs = []; const whys = [];
    plan.forEach(p => { let q = p.q ? JSON.parse(JSON.stringify(p.q)) : null; if (!q && p.recipe) { try { q = G.QB.fromRecipe(p.recipe, 'daily', av); } catch (e) { q = null; } } if (q) { q._why = p.why; qs.push(q); } });
    return qs;
  };
})(window);
