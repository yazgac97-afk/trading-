/* ===== Test engines v3: sequential (linear), navigable, ABC game, multitasking, shape match =====
   Training modes (cfg.tmode): reference · coach · custom · adaptive
   v3: keyboard command layers (G.KEYS), universal answer field (G.ANS), progression settings (G.PROG),
   four assessment layouts (focus / standard / exam / coach), configurable timer display, persistent answer field
   for zero-loss rapid typing, hidden-time excluded from response times, event log for exact replay.
   Timing: monotonic clock (performance.now), absolute deadlines, input time = event.timeStamp, single-submission
   lock + per-question token, countdown excluded from exam time, one active timer per question. */
(function (G) {
  'use strict';
  const U = G.U, V = G.V;
  const E = {}; G.ENG = E;
  const t = k => G.t(k);
  const $ = (sel, el = document) => el.querySelector(sel);
  const T = () => G.LANG && G.LANG.ui === 'tr';
  const math = el => { try { if (G.renderMathInElement) G.renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false }); } catch (e) { } try { if (G.AUTOMATH) G.AUTOMATH.apply(el); } catch (e) { } };
  E.math = math;
  const fmtClock = s => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); };
  E.fmtClock = fmtClock;
  const now = () => performance.now();
  const evTime = e => (e && typeof e.timeStamp === 'number' && e.timeStamp > 0 && Math.abs(e.timeStamp - now()) < 60000) ? e.timeStamp : now();
  E.GEN_VERSION = 3;

  // ---------------------------------------------------------------- lifecycle
  // legacy single-handler API (kept for pages/labs that still use it); routed through the command manager
  let legacyPop = null;
  const setKeys = fn => { if (legacyPop) { legacyPop(); legacyPop = null; } if (fn) { const h = e => { fn(e); }; const l = e => { if (e.defaultPrevented) return; h(e); }; document.addEventListener('keydown', l, true); legacyPop = () => document.removeEventListener('keydown', l, true); } };
  E.setKeys = setKeys;
  let layerPop = null; const layer = (handlers, opts = {}) => { if (layerPop) layerPop(); layerPop = G.KEYS.push('test', handlers, Object.assign({ prio: G.KEYS.PRIO.test, scope: 'answer' }, opts)); return layerPop; };
  E.layer = layer;
  E.cleanup = () => { setKeys(null); if (layerPop) { layerPop(); layerPop = null; } G.KEYS.popAll('test'); (E._timers || []).forEach(clearInterval); E._timers = []; (E._timeouts || []).forEach(clearTimeout); E._timeouts = []; if (E._raf) cancelAnimationFrame(E._raf); E._raf = null; if (E._ans) { E._ans.destroy(); E._ans = null; } try { speechSynthesis.cancel(); } catch (e) { } if (G.TTS) G.TTS.stop(); E.running = null; document.removeEventListener('visibilitychange', onVis); document.body.classList.remove('in-test'); };
  const later = (fn, ms) => { const id = setTimeout(fn, ms); (E._timeouts = E._timeouts || []).push(id); return id; };
  const every = (fn, ms) => { const id = setInterval(fn, ms); (E._timers = E._timers || []).push(id); return id; };
  // visibility: log, and accumulate hidden time so response times exclude periods the window was not visible
  let visLog = null, hiddenAt = null, hiddenAcc = 0;
  const onVis = () => { const n = now(); if (visLog) visLog.push({ at: Math.round(n), hidden: document.hidden }); if (document.hidden) hiddenAt = n; else if (hiddenAt != null) { hiddenAcc += n - hiddenAt; hiddenAt = null; } };
  const watchVis = log => { visLog = log; hiddenAcc = 0; hiddenAt = document.hidden ? now() : null; document.addEventListener('visibilitychange', onVis); };
  const hiddenNow = () => hiddenAcc + (hiddenAt != null ? now() - hiddenAt : 0);

  // absolute-deadline timer; returns {left(), stop(), set(ms)}
  const deadlineTimer = (ms, onEnd, onTick) => {
    let deadline = now() + ms, stopped = false; const tick = () => { if (stopped) return; const left = (deadline - now()) / 1000; if (onTick) onTick(left); if (left <= 0) { stopped = true; clearInterval(iv); clearTimeout(to); onEnd(); } };
    const iv = every(tick, 200); let to = later(tick, ms + 5);
    return { left: () => Math.max(0, (deadline - now()) / 1000), stop: () => { stopped = true; clearInterval(iv); clearTimeout(to); }, set: msLeft => { deadline = now() + msLeft; clearTimeout(to); to = later(tick, msLeft + 5); } };
  };
  E.deadlineTimer = deadlineTimer;
  // ---- target clock for untimed sessions (Coach, Adaptive, practice drills, labs): it counts down like the real test
  // and, at zero, keeps running as overtime (+m:ss in red) instead of ending the session — learning is never cut off.
  let famSecMap = null;
  const famSec = f => { if (!famSecMap) { famSecMap = {}; (G.ASSESS || []).forEach(A => A.modes.forEach(M => { if (!M.time || !M.n || (M.engine || A.engine) === 'abc') return; const per = M.time / M.n; (M.recipes || []).forEach(rc => { const ks = rc[0] === 'gen' ? [rc[1]] : ['p_' + rc[1], 'dp4:' + rc[1], rc[1]]; ks.forEach(k => (famSecMap[k] = famSecMap[k] || []).push(per)); }); })); for (const k in famSecMap) famSecMap[k] = U.sum(famSecMap[k]) / famSecMap[k].length; } return famSecMap[f]; };
  E.softBudget = (qs, A, M) => {
    if (A && A.id !== 'practice' && M && M.time && M.n) return Math.max(30, Math.ceil(M.time / M.n * qs.length / 10) * 10);
    let sec = 0; qs.forEach(q => { const f = q.family || ''; sec += q.time || famSec(f) || (/^(dr_|mv_|ld_sq|ld_cross|ld_round|ld_rainbow|ld_rem|ld_divis)/.test(f) ? 8 : /^ld_/.test(f) ? 15 : 30); });
    return Math.max(30, Math.ceil(sec / 10) * 10);
  };
  E.softOn = () => G.getPref('softClock', true) !== false;
  const paintSoft = (left, total) => { const w = document.getElementById('clkW'); if (left >= 0) { if (w) w.classList.remove('over'); return paintClock(left, total); } const c = document.getElementById('clk'), b = document.getElementById('tbi'); if (c) c.textContent = '+' + fmtClock(-left); if (b) b.style.width = '0%'; if (w) { w.classList.add('over'); w.classList.remove('low'); } };
  const softClock = (secs, startLeft) => { let t0 = now(), base = startLeft == null ? secs : startLeft, stopped = false; const tick = () => { if (!stopped) paintSoft(base - (now() - t0) / 1000, secs); }; tick(); const iv = every(tick, 250);
    return { stop: () => { stopped = true; clearInterval(iv); }, left: () => base - (now() - t0) / 1000, reset: n => { t0 = now(); base = n; tick(); } }; };
  E.softClock = softClock;

  // ---------------------------------------------------------------- shell: header, layouts, timer styles
  const LAYOUTS = ['focus', 'standard', 'exam', 'coach'];
  E.LAYOUTS = LAYOUTS;
  E.shell = (root, title, sub, onClose, opts = {}) => {
    const P = opts.prog || G.PROG.get(); const lay = opts.layout || P.layout || 'standard'; const ts = P.timerStyle || 'digital';
    document.body.classList.add('in-test');
    root.innerHTML = `<div class="test lay-${lay} ts-${ts}" id="testRoot">
      <div class="tbar"><div class="tbrand"><span class="brand-lock"><img class="brand-logo" src="assets/logo-64.png" alt=""><span class="brand-txt"><b>Trader Math</b><small>Assessments</small></span></span><span class="tname">${U.esc(title)}</span>${sub ? `<span class="tmode-badge">${U.esc(sub)}</span>` : ''}</div>
      <div class="tbar-r">${opts.noLayouts ? '' : `<div class="seg sm lay-seg" role="radiogroup" aria-label="Layout">${LAYOUTS.map(l => `<button data-lay="${l}" class="${l === lay ? 'on' : ''}" title="${G.KEYS.show('ans.layout')}">${t('lay_' + l)}</button>`).join('')}</div>`}<button class="icon-btn" id="helpT" title="${t('help')} (F1)">?</button><button class="icon-btn" id="fsT" title="Fullscreen (F11)">⛶</button><button class="icon-btn" id="closeT" title="${t('quit')} (${G.KEYS.show('ans.quit')})">✕</button></div></div>
      <div class="tprog" id="tprog"></div><div class="tsplit"><div class="tbody" id="tbody"></div><aside class="tside" id="tside" hidden></aside></div><div class="thint" id="thint"></div></div>`;
    const quit = () => G.modal(t('quit'), t('quitConfirm'), [[t('keepWorking'), null], [t('quit'), () => { E.cleanup(); G.STORE.clearActive(); onClose(); }, 'red']]);
    $('#closeT', root).onclick = quit; $('#fsT', root).onclick = () => G.toggleFullscreen(); $('#helpT', root).onclick = () => G.UI.help();
    const tr = $('#testRoot', root);
    const setLayout = l => { LAYOUTS.forEach(x => tr.classList.remove('lay-' + x)); tr.classList.add('lay-' + l); tr.querySelectorAll('[data-lay]').forEach(b => b.classList.toggle('on', b.dataset.lay === l)); if (opts.onLayout) opts.onLayout(l); };
    tr.querySelectorAll('[data-lay]').forEach(b => b.onclick = () => { setLayout(b.dataset.lay); G.PROG.setGlobal({ layout: b.dataset.lay }); });
    const cycle = () => { const cur = LAYOUTS.find(l => tr.classList.contains('lay-' + l)) || 'standard'; const nx = LAYOUTS[(LAYOUTS.indexOf(cur) + 1) % LAYOUTS.length]; setLayout(nx); G.PROG.setGlobal({ layout: nx }); };
    return { root: tr, prog: $('#tprog', root), body: $('#tbody', root), hint: $('#thint', root), side: $('#tside', root), quit, setLayout, cycle, layout: () => LAYOUTS.find(l => tr.classList.contains('lay-' + l)) };
  };
  E.countdown = (root, title, cb) => {
    root.innerHTML = `<div class="cdown"><div class="cd-title">${U.esc(title)}</div><div class="cd-num" id="cdn">3</div><div class="cd-bar"><i></i></div><div class="cd-skip muted">${T() ? 'Atlamak için Enter' : 'Enter to skip'}</div></div>`;
    let n = 3, fired = false; const el = $('#cdn', root); const go = () => { if (fired) return; fired = true; G.KEYS.popAll('countdown'); cb(); };
    G.KEYS.push('countdown', { 'ans.next': () => go(), 'app.escape': () => false }, { prio: G.KEYS.PRIO.test, scope: 'answer' });
    const tick = () => { if (fired) return; n--; if (n <= 0) { go(); return; } el.textContent = n; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); later(tick, 800); };
    later(tick, 800);
  };
  // header: question counter, answered/unanswered, progress bar, remaining + elapsed time
  const progHTML = (label, secsLeft, total, soft) => `<div class="pq num" id="pqL">${label}</div><div class="ph-mid"><span class="ph-ans num" id="pqA"></span><span class="ph-bar"><i id="pqB" style="width:0%"></i></span></div><div class="pt">${total ? `<span class="clock num${soft ? ' soft' : ''}" id="clkW" title="${soft ? (T() ? 'Hedef süre: sıfıra inince oturum bitmez, aşım süresi kırmızıyla sayılır' : 'Target time: at zero the session continues and overtime is counted in red') : ''}"><b id="clk">${fmtClock(secsLeft)}</b></span><span class="tbarx"><i id="tbi" style="width:100%"></i></span>` : `<span class="clock num muted">${t('untimed')}</span>`}<span class="elapsed num muted" id="ela" title="${T() ? 'Geçen süre' : 'Elapsed'}">0:00</span></div>`;
  const paintClock = (left, total) => { const c = document.getElementById('clk'), b = document.getElementById('tbi'); if (c) c.textContent = fmtClock(left); if (b) b.style.width = Math.max(0, 100 * left / total) + '%'; const w = document.getElementById('clkW'); if (w && total) w.classList.toggle('low', left <= Math.min(30, total * 0.1)); };
  const paintProg = (i, N, answered) => { const a = document.getElementById('pqA'), b = document.getElementById('pqB'), l = document.getElementById('pqL'); if (l) l.textContent = `${t('question')} ${i + 1} ${t('of')} ${N}`; if (a && answered != null) a.textContent = `${answered} ${t('answered')} · ${N - answered} ${T() ? 'kalan' : 'left'}`; if (b) b.style.width = (100 * (answered != null ? answered : i) / N) + '%'; };
  const startElapsed = () => { const t0 = now(); every(() => { const e = document.getElementById('ela'); if (e) e.textContent = fmtClock((now() - t0) / 1000); }, 500); };
  const optHTML = (q, i, cls = '') => {
    const o = q.options[i]; const lab = q.labels ? q.labels[i] : (q.optStyle === 'img' ? 'ABCDEF'[i] : '');
    if (q.optStyle === 'img') return `<button class="opt img ${cls}" data-i="${i}"><span class="oimg">${o}</span><span class="olab">${lab}</span></button>`;
    return `<button class="opt ${cls}" data-i="${i}"><span class="okey num">${i + 1}</span><span class="otx">${o}</span></button>`;
  };
  E.qHTML = q => `<div class="qtext${q.eq ? ' eq' : ''}">${q.q}</div>${q.visual ? `<div class="qvis zoomable" tabindex="0" title="${T() ? 'Büyütmek için tıkla' : 'Click to zoom'}">${q.visual}</div>` : ''}`;
  E.optHTML = optHTML;
  const binaryOf = q => { if (q.kind !== 'mcq' || q.options.length !== 2) return null; const a = q.options.map(o => G.QB.strip(String(o)).trim().toLowerCase()); if (/^(yes|evet)$/.test(a[0]) && /^(no|hayır)$/.test(a[1])) return [0, 1]; if (/^(no|hayır)$/.test(a[0]) && /^(yes|evet)$/.test(a[1])) return [1, 0]; if (/^(true|doğru)$/.test(a[0]) && /^(false|yanlış)$/.test(a[1])) return [0, 1]; if (/^(false|yanlış)$/.test(a[0]) && /^(true|doğru)$/.test(a[1])) return [1, 0]; return null; };
  E.binaryOf = binaryOf;

  // numeric keypad for touch / Fold cover screen
  const isTouch = () => { const k = G.PROG.get().keypad; if (k === 'on') return true; if (k === 'off') return false; return (window.matchMedia && matchMedia('(pointer: coarse)').matches) || G.getPref('keypad', false); };
  E.isTouch = isTouch;
  const keypadHTML = () => `<div class="keypad">${['7', '8', '9', '⌫', '4', '5', '6', '/', '1', '2', '3', '-', '0', '.', ':', '↵'].map(k => `<button type="button" tabindex="-1" data-k="${k}" class="${k === '↵' ? 'kp-enter' : ''}">${k}</button>`).join('')}</div>`;
  const bindKeypad = (wrap, inp, submit) => { wrap.querySelectorAll('.keypad button').forEach(b => b.onclick = e => { const k = b.dataset.k; if (k === '⌫') inp.value = inp.value.slice(0, -1); else if (k === '↵') { submit(e); return; } else inp.value += k; inp.dispatchEvent(new Event('input')); if (!isTouch()) inp.focus(); }); };
  // zoomable stimuli (figures): click / Enter toggles an enlarged overlay
  const bindZoom = el => el.querySelectorAll('.zoomable').forEach(z => { const tg = () => { const o = document.createElement('div'); o.className = 'zoom-ov'; o.innerHTML = `<div class="zoom-box">${z.innerHTML}</div>`; document.body.appendChild(o); const pop = G.KEYS.push('zoom', { 'app.escape': () => close(), 'ans.next': () => close() }, { prio: G.KEYS.PRIO.dialog, modal: true }); const close = () => { pop(); o.remove(); z.focus(); }; o.onclick = close; }; z.onclick = tg; z.onkeydown = e => { if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); e.stopPropagation(); tg(); } }; });

  // ---------------------------------------------------------------- session object
  E.newSession = (A, M, cfg, qs) => ({ id: 'S' + U.uid(), v: 3, gv: E.GEN_VERSION, aid: A.id, mid: M.id, engine: M.engine, tmode: cfg.tmode, cfg: JSON.parse(JSON.stringify(Object.assign({}, cfg, { questions: undefined, adaptive: undefined }))), cfgKey: E.cfgKey(A, M, cfg), at: Date.now(), qs, items: [], meta: { vis: [], ev: [], resumed: false, kind: cfg.tmode === 'reference' && A.id !== 'practice' ? 'benchmark' : 'practice' } });
  // configurations are only compared with identical cfgKey (fair comparisons)
  E.cfgKey = (A, M, cfg) => [A.id, M.id, cfg.tmode, cfg.n || M.n || 0, cfg.time == null ? M.time : cfg.time, cfg.perQ || 0, cfg.sub || ''].join('|');
  const evlog = (sess, t0) => (type, data) => { if (sess.meta.ev.length < 5000) sess.meta.ev.push(Object.assign({ t: Math.round(now() - t0), e: type }, data || {})); };

  // ---------------------------------------------------------------- feedback block (shared by linear + abc)
  const fbBox = (q, it, P, idx, N) => {
    const box = document.createElement('div'); box.className = 'fbk ' + (it.ok ? 'ok' : 'no');
    const corr = q.kind === 'typed' ? U.esc(q.answerText) : (q.optStyle === 'img' ? (q.labels || 'ABCDEF')[q.answer] : q.options[q.answer]);
    box.innerHTML = `<div class="fbk-h"><b>${it.ok ? '✓ ' + t('right') : it.skipped ? '– ' + t('skipped') : '✕ ' + t('wrong')}</b>${P.showCorrect && (!it.ok || q.kind === 'typed') ? ` <span class="muted">${t('corrAns')}: <span class="num">${corr}</span></span>` : ''}<span class="sp"></span><span class="num muted">${(it.rt / 1000).toFixed(2)}s</span></div>
      <div class="fbk-x" id="fbx"></div><div class="fbk-b"><button class="btn red" id="nx">${idx + 1 < N ? t('next') : t('finish')} <kbd>↵</kbd></button><button class="btn ghost" id="fxT">${T() ? 'Açıklama' : 'Explanation'} <kbd>X</kbd></button><button class="btn ghost" id="srsAdd">＋ ${t('addRevision')}</button></div>`;
    return box;
  };

  // ---------------------------------------------------------------- SEQUENTIAL (linear) + coach / custom / adaptive
  E.linear = (root, A, M, cfg, done, resume) => {
    const P = G.PROG.effective(A.id, cfg, 'linear'); const fb = P.feedbackOn;
    const sess = resume ? resume.sess : E.newSession(A, M, cfg, cfg.questions || M.build(cfg.n)); sess.engine = 'linear'; sess.meta.ev = sess.meta.ev || [];
    const qs = sess.qs; const N = qs.length; let idx = resume ? resume.idx : 0; let busy = false, finished = false, shownAt = 0, hidAtShow = 0, hints = 0, state = 'answer', lastKind = null;
    const total = cfg.time || 0; const perQ = cfg.perQ || 0; const T0 = now(); const log = evlog(sess, T0);
    const sh = E.shell(root, A.title, t('tm_' + cfg.tmode), () => G.go(A.id === 'practice' ? '#/t/dash' : '#/a/' + A.id), { prog: P, layout: P.layout, onLayout: () => { if (state === 'feedback') placeFeedback(); } });
    watchVis(sess.meta.vis); E.running = { sess, A, M, cfg, restart: () => G.SESS.restart(A, M, cfg) };
    const soft = !total && E.softOn() ? E.softBudget(qs, A, M) : 0; sess.meta.softTime = soft || undefined;
    sh.prog.innerHTML = progHTML('', total || soft, total || soft, !!soft); startElapsed(); if (soft) softClock(soft);
    const finish = () => { if (finished) return; finished = true; for (let i = 0; i < N; i++) if (!sess.items[i]) sess.items[i] = { qi: i, user: null, ok: false, skipped: true, timeout: !!total, rt: 0, hints: 0 }; log('finish'); E.cleanup(); G.STORE.clearActive(); done(sess); };
    const exam = total ? deadlineTimer((resume ? resume.leftMs : total * 1000), () => { log('expire'); finish(); }, l => paintClock(l, total)) : null;
    let qTimer = null;
    const save = () => { if (cfg.tmode === 'coach') return; G.STORE.saveActive({ v: 3, aid: A.id, mid: M.id, cfg: Object.assign({}, cfg, { adaptive: undefined }), sess, idx, leftMs: exam ? exam.left() * 1000 : 0, savedAt: Date.now() }); };
    G.onLangChange = () => { if (!finished && state === 'answer') show(true); };
    const record = (val, kind, e, extra = {}) => {
      if (busy || finished || state !== 'answer') return; busy = true; const q = qs[idx]; const tAns = evTime(e); const hid = hiddenNow() - hidAtShow; const raw = Math.max(0, tAns - shownAt); const rt = Math.max(0, raw - hid);
      if (qTimer) { qTimer.stop(); qTimer = null; } if (E._ans) E._ans.lock();
      let ok = false; if (val != null) ok = kind === 'idx' ? val === q.answer : G.ANS.check(q, val);
      const it = Object.assign({ qi: idx, user: val, ok, skipped: val == null, timeout: !!extra.timeout, rt: Math.round(rt), shownAt: Math.round(shownAt - T0), hints, at: Date.now() }, hid > 50 ? { hiddenMs: Math.round(hid) } : {}, extra);
      if (q.kind === 'mcq' && q.options) it.optOrder = q.options.length;
      sess.items[idx] = it; if (cfg.adaptive) cfg.adaptive.update(q, ok, it.rt); log(val == null ? 'skip' : 'answer', { i: idx, ok, rt: it.rt, how: extra.how || kind });
      if (P.sound && fb) G.ANS.beep(ok);
      if (fb) return showFeedback(it);
      idx++; save(); const go = () => { busy = false; show(); }; if (P.transition) later(go, P.transition); else go();
    };
    let fbEl = null, xOpen = true;
    const placeFeedback = () => { if (!fbEl) return; const wide = sh.layout() === 'coach' && window.innerWidth >= 1100; if (wide) { sh.side.hidden = false; sh.side.appendChild(fbEl); } else { sh.side.hidden = true; const w = sh.body.querySelector('.qwrap'); if (w) w.appendChild(fbEl); } };
    const showFeedback = it => {
      const q = qs[idx]; state = 'feedback';
      sh.body.querySelectorAll('.opt').forEach(b => { const i = +b.dataset.i; b.disabled = true; if (P.showCorrect && i === q.answer) b.classList.add('good'); if (i === it.user && !it.ok) b.classList.add('bad'); if (i === it.user && it.ok) b.classList.add('good'); });
      const inp = $('#ans', sh.body); if (inp) { inp.disabled = true; inp.classList.add(it.ok ? 'is-ok' : 'is-no'); }
      fbEl = fbBox(q, it, P, idx, N); placeFeedback();
      const fx = $('#fbx', fbEl); const holdWrong = !it.ok && P.waitWrong !== false; xOpen = holdWrong || (P.explainWrong && (!it.ok || cfg.tmode === 'coach')); fx.hidden = !xOpen;
      if (xOpen && G.EXPLAIN) { G.EXPLAIN.mount(fx, q, { user: it.user }); math(fbEl); }
      $('#srsAdd', fbEl).onclick = e => { G.SRS && G.SRS.addQuestion(q, sess); e.currentTarget.disabled = true; e.currentTarget.textContent = '✓ ' + t('added'); };
      $('#fxT', fbEl).onclick = () => toggleX();
      let moved = false; const go = () => { if (moved || finished) return; moved = true; idx++; busy = false; state = 'answer'; if (fbEl && fbEl.parentNode) fbEl.remove(); fbEl = null; sh.side.hidden = true; sh.side.innerHTML = ''; save(); show(); };
      const toggleX = () => { xOpen = !xOpen; fx.hidden = !xOpen; if (xOpen && !fx.dataset.done) { fx.dataset.done = 1; if (G.EXPLAIN) { G.EXPLAIN.mount(fx, q, { user: it.user }); math(fx); } } };
      if (xOpen) fx.dataset.done = 1;
      $('#nx', fbEl).onclick = go;
      layer({ 'ans.next': () => go(), 'ans.explain': () => toggleX(), 'ans.depth': () => { if (fx.hidden) toggleX(); const sel = fx.querySelector('[data-d].on'); const nx = sel && sel.nextElementSibling ? sel.nextElementSibling : fx.querySelector('[data-d]'); if (nx) nx.click(); }, 'ans.layout': () => sh.cycle(), 'ans.quit': () => sh.quit() }, { text: ['ans.next', 'ans.layout', 'ans.quit'] });
      const ms = P.feedbackMs; const wait = ms === 'wait' || !P.autoAdvance || holdWrong || (!it.ok && xOpen && cfg.tmode === 'coach');
      if (!wait) later(go, +ms || 0); else $('#nx', fbEl).focus({ preventScroll: true });
    };
    const hintStep = () => { if (!P.hints || state !== 'answer') return; const q = qs[idx]; hints++; const steps = G.EXPLAIN ? G.EXPLAIN.hints(q) : [q.sol]; const h = steps[Math.min(hints, steps.length) - 1]; const box = $('#hintbox', sh.body); if (!box) return; box.hidden = false; box.innerHTML += `<div class="hint"><b>${t('hint')} ${hints}</b> ${h}</div>`; math(box); log('hint', { i: idx, n: hints }); if (hints >= steps.length) { const hb = $('#hintB', sh.body); if (hb) hb.disabled = true; } };
    const skip = e => { if (!P.skipOK || state !== 'answer') return; if (P.skip === 'confirm') { G.modal(t('skip'), T() ? 'Bu soru atlansın mı?' : 'Skip this question?', [[t('keepWorking'), null], [t('skip'), () => record(null, qs[idx].kind === 'mcq' ? 'idx' : 'txt', null, { how: 'skip' }), 'red']]); return; } record(null, qs[idx].kind === 'mcq' ? 'idx' : 'txt', e, { how: 'skip' }); };
    let pre = null; // instant choice off: first key pre-selects, Enter confirms
    const choose = (i, e, how) => { const q = qs[idx]; if (busy || state !== 'answer' || i < 0 || i >= q.options.length) return; const b = sh.body.querySelector(`.opt[data-i="${i}"]`); if (!b) return;
      if (!P.instantChoice && how !== 'click' && pre !== i) { pre = i; sh.body.querySelectorAll('.opt').forEach(x => x.classList.toggle('pre', x === b)); return; }
      b.classList.add('sel'); record(i, 'idx', e, { how }); };
    const show = keepState => {
      if (idx >= N) return finish();
      const q = qs[idx]; if (!keepState) hints = 0; pre = null; if (E.running) { E.running.q = q; E.running.tmode = cfg.tmode; }
      paintProg(idx, N, sess.items.filter(Boolean).length);
      const meta = `<div class="qmeta">${cfg.tmode !== 'reference' ? `<span class="chip">${U.esc(q.topic || G.GENMETA[q.family] || String(q.family || '').replace(/^p_/, '').replace(/_/g, ' '))}</span>${q._why ? `<span class="chip">${U.esc(G.L(q._why))}</span>` : ''}` : ''}${q.kind === 'typed' ? `<span class="chip muted fmt">${t('fmt')}: ${U.esc(G.ANS.formatHint(q))}</span>` : ''}</div>`;
      const coachbar = P.hints || P.skipOK ? `<div class="coachbar">${P.hints ? `<button class="btn ghost" id="hintB">💡 ${t('hint')} <kbd>H</kbd></button>` : ''}${P.skipOK ? `<button class="btn ghost" id="skipB">${t('skip')} <kbd>⇧↵</kbd></button>` : ''}${P.hints && G.AI && G.AI.available() ? `<button class="btn ghost" id="aiB">AI ${t('tutor')}</button>` : ''}</div><div id="hintbox" hidden></div>` : '';
      const qArea = `${meta}${perQ ? `<div class="qclock num">⏱ <span id="qclk">${fmtClock(perQ)}</span></div>` : ''}${E.qHTML(q)}`;
      const reuse = q.kind === 'typed' && lastKind === 'typed' && E._ans && $('#ans', sh.body);
      if (reuse) {
        // keep the very same input element: keystrokes typed during the transition are never lost
        $('#qarea', sh.body).innerHTML = qArea; const cb = $('#cbwrap', sh.body); if (cb) cb.innerHTML = coachbar;
        const inp = $('#ans', sh.body); inp.disabled = false; inp.classList.remove('is-ok', 'is-no', 'bad-fmt'); inp.placeholder = q.placeholder || t('enterAnswer');
        if (P.autoClear) inp.value = ''; else inp.select(); E._ans.setQuestion(q);
        if (P.autoFocus && !isTouch() && document.activeElement !== inp) inp.focus({ preventScroll: true });
      } else {
        if (E._ans) { E._ans.destroy(); E._ans = null; }
        let html = `<div class="qwrap"><div id="qarea">${qArea}</div>`;
        if (q.kind === 'mcq') html += `<div class="opts${q.optStyle === 'img' ? ' imgs' : ''}${q.grid ? ' g' + q.grid : ''}">${q.options.map((_, i) => optHTML(q, i)).join('')}</div>`;
        else html += `<form class="tin" autocomplete="off"><span class="ans-wrap"><input id="ans" type="text" inputmode="${isTouch() ? 'none' : 'decimal'}" placeholder="${q.placeholder || t('enterAnswer')}" autocomplete="off" spellcheck="false" aria-label="${t('enterAnswer')}"><i class="ans-pend" id="ansPend"></i></span><button class="btn red" type="submit" tabindex="-1">${t('submit')} <kbd>↵</kbd></button></form>${isTouch() ? keypadHTML() : ''}`;
        html += `<div id="cbwrap">${coachbar}</div></div>`;
        sh.body.innerHTML = html;
        if (q.kind === 'typed') {
          const inp = $('#ans', sh.body);
          E._ans = G.ANS.bind(inp, { q, prog: P, autoOK: P.autoOK, indicator: $('#ansPend', sh.body), onSubmit: (v, e, how) => record(v, 'txt', e, { how }) });
          $('form', sh.body).onsubmit = e => { e.preventDefault(); if (E._ans) E._ans.fire('click', e); };
          bindKeypad(sh.body, inp, e => E._ans && E._ans.fire('keypad', e));
          if (P.autoFocus && !isTouch()) { inp.focus({ preventScroll: true }); setTimeout(() => { if (document.activeElement !== inp && state === 'answer' && !document.querySelector('.modal')) inp.focus({ preventScroll: true }); }, 30); }
        }
      }
      lastKind = q.kind; math(sh.body); bindZoom(sh.body); sh.body.scrollTop = 0;
      sh.hint.innerHTML = q.kind === 'mcq' ? `${t('press')} <b>1–${q.options.length}</b>${q.options.length <= 5 ? ` / <b>A–${'ABCDE'[q.options.length - 1]}</b>` : ''}${binaryOf(q) ? ' / <b>Y N</b>' : ''} ${P.instantChoice ? '' : '· ↵'}` : `${t('pressEnter')}${P.inactivity && P.autoOK ? ` · ${T() ? 'otomatik gönderim' : 'auto-submit'} ${P.inactivity} ms` : ''}`;
      if (perQ) { if (qTimer) qTimer.stop(); qTimer = deadlineTimer(perQ * 1000, () => record(null, q.kind === 'mcq' ? 'idx' : 'txt', null, { timeout: true, how: 'timeout' }), l => { const c = $('#qclk', sh.body); if (c) c.textContent = fmtClock(l); }); }
      shownAt = now(); hidAtShow = hiddenNow(); busy = false; state = 'answer'; log('show', { i: idx });
      requestAnimationFrame(() => { if (state === 'answer' && !busy) { shownAt = Math.max(shownAt, now() - 16); } });
      if (q.kind === 'mcq') sh.body.querySelectorAll('.opt').forEach(b => b.addEventListener('click', e => choose(+b.dataset.i, e, 'click')));
      const hb = $('#hintB', sh.body); if (hb) hb.onclick = hintStep;
      const sk = $('#skipB', sh.body); if (sk) sk.onclick = e => skip(e);
      const ab = $('#aiB', sh.body); if (ab) ab.onclick = () => G.AI.openFor({ q, mode: cfg.tmode, strict: false });
      const bin = binaryOf(q);
      const H = { 'ans.skip': e => skip(e), 'ans.hint': () => hintStep(), 'ans.layout': () => sh.cycle(), 'ans.quit': () => sh.quit() };
      if (q.kind === 'mcq') { H['ans.choice'] = (e, m) => choose(m.idx, e, 'key'); if (q.options.length <= 5) H['ans.letter'] = (e, m) => choose(m.idx, e, 'key'); if (bin) { H['ans.yes'] = e => choose(bin[0], e, 'key'); H['ans.no'] = e => choose(bin[1], e, 'key'); } if (!P.instantChoice) H['ans.next'] = e => { if (pre != null) choose(pre, e, 'confirm'); }; }
      layer(H, { text: ['ans.skip', 'ans.layout', 'ans.quit'] });
    };
    if (resume) sess.meta.resumed = true;
    show();
  };

  // ---------------------------------------------------------------- NAVIGABLE (Codility / DRW): flags, review, final submission
  E.nav = (root, A, M, cfg, done, resume) => {
    const P = G.PROG.effective(A.id, cfg, 'nav');
    const sess = resume ? resume.sess : E.newSession(A, M, cfg, cfg.questions || M.build(cfg.n)); const qs = sess.qs; const N = qs.length; sess.meta.ev = sess.meta.ev || [];
    const ans = resume ? resume.ans : new Array(N).fill(null); const tsp = resume ? resume.tsp : new Array(N).fill(0); const firstAt = resume ? resume.firstAt : new Array(N).fill(null); const changes = resume ? resume.changes : new Array(N).fill(0); const flags = resume && resume.flags ? resume.flags : new Array(N).fill(false);
    let idx = resume ? resume.idx : 0, qStart = now(), finished = false; const total = cfg.time || 0; const T0 = now(); const log = evlog(sess, T0);
    const sh = E.shell(root, A.title, t('tm_' + cfg.tmode), () => G.go('#/a/' + A.id), { prog: P, layout: P.layout }); watchVis(sess.meta.vis); E.running = { sess, A, M, cfg, restart: () => G.SESS.restart(A, M, cfg) };
    const soft = !total && E.softOn() ? E.softBudget(qs, A, M) : 0; sess.meta.softTime = soft || undefined;
    sh.prog.innerHTML = progHTML('', total || soft, total || soft, !!soft); startElapsed(); if (soft) softClock(soft);
    const finish = () => { if (finished) return; finished = true; tsp[idx] += now() - qStart; log('finish'); E.cleanup(); G.STORE.clearActive(); sess.items = qs.map((q, i) => ({ qi: i, user: ans[i], ok: ans[i] === q.answer, skipped: ans[i] == null, timeout: false, rt: Math.round(tsp[i]), firstRt: firstAt[i], changes: changes[i], flagged: flags[i], hints: 0 })); done(sess); };
    const exam = total ? deadlineTimer(resume ? resume.leftMs : total * 1000, () => { log('expire'); finish(); }, l => paintClock(l, total)) : null;
    const save = () => G.STORE.saveActive({ v: 3, aid: A.id, mid: M.id, cfg, sess, idx, ans, tsp, firstAt, changes, flags, nav: true, leftMs: exam ? exam.left() * 1000 : 0, savedAt: Date.now() });
    const go = j => { if (finished) return; j = Math.max(0, Math.min(N - 1, j)); if (j === idx) return; tsp[idx] += now() - qStart; qStart = now(); idx = j; log('goto', { i: idx }); show(); };
    const choose = (i, e) => { if (finished) return; const q = qs[idx]; if (i < 0 || i >= q.options.length) return; if (firstAt[idx] == null) firstAt[idx] = Math.round(tsp[idx] + evTime(e) - qStart); if (ans[idx] != null && ans[idx] !== i) changes[idx]++; ans[idx] = ans[idx] === i ? null : i; log('choose', { i: idx, a: ans[idx] }); save();
      if (P.navAutoAdvance && ans[idx] != null && idx < N - 1) { show(); later(() => go(idx + 1), 120); } else show(); };
    const clearAns = () => { if (ans[idx] == null) return; ans[idx] = null; changes[idx]++; log('clear', { i: idx }); save(); show(); };
    const flag = () => { flags[idx] = !flags[idx]; log('flag', { i: idx, on: flags[idx] }); save(); show(); };
    const gotoDlg = () => { const m = G.modal(T() ? 'Soruya git' : 'Go to question', `<input type="number" id="gtq" min="1" max="${N}" value="${idx + 1}" style="width:120px">`, [[t('keepWorking'), null], [T() ? 'Git' : 'Go', () => { const v = +document.getElementById('gtq').value; if (v >= 1 && v <= N) go(v - 1); }, 'red']]); const i = m.querySelector('#gtq'); i.focus(); i.select(); };
    const review = () => { const un = qs.map((_, i) => i).filter(i => ans[i] == null), fl = qs.map((_, i) => i).filter(i => flags[i]);
      const list = (arr, lab) => `<div style="margin:6px 0"><b>${lab}</b> (${arr.length})<div class="rev-dots">${arr.map(i => `<button class="dot num" data-rj="${i}">${i + 1}</button>`).join('') || '<span class="muted">—</span>'}</div></div>`;
      const m = G.modal(T() ? 'Gözden geçir' : 'Review', list(un, T() ? 'Cevaplanmamış' : 'Unanswered') + list(fl, T() ? 'İşaretli' : 'Flagged'), [[t('keepWorking'), null], [t('submitNow') + ' (Ctrl+↵)', finishDlg, 'red']]);
      m.querySelectorAll('[data-rj]').forEach(b => b.onclick = () => { m._close(); go(+b.dataset.rj); }); };
    const finishDlg = () => { const left = N - ans.filter(a => a != null).length; const fl = flags.filter(Boolean).length; G.modal(t('submitQ'), (left ? t('stillUnanswered').replace('{n}', left) : t('allAnswered')) + (fl ? `<br>${fl} ${T() ? 'işaretli soru var.' : 'flagged question(s).'}` : '') + `<br><small class="muted">${T() ? 'Bu, testin son gönderimidir; geri alınamaz.' : 'This is the final submission of the whole assessment; it cannot be undone.'}</small>`, [[t('keepWorking'), null], [t('submitNow'), finish, 'red']]); };
    const show = () => {
      const q = qs[idx]; if (E.running) { E.running.q = q; E.running.tmode = cfg.tmode; }
      const answered = ans.filter(a => a != null).length; paintProg(idx, N, answered);
      sh.body.innerHTML = `<div class="qwrap"><div class="qmeta">${flags[idx] ? `<span class="chip flag">⚑ ${T() ? 'İşaretli' : 'Flagged'}</span>` : ''}</div>${E.qHTML(q)}<div class="opts abcd">${q.options.map((o, i) => `<button class="opt lab${ans[idx] === i ? ' sel' : ''}" data-i="${i}"><span class="badge">${'ABCDEF'[i]}</span><span>${o}</span></button>`).join('')}</div></div>
        <div class="navbar"><div class="dots" role="tablist">${qs.map((_, i) => `<button class="dot num${ans[i] != null ? ' done' : ''}${flags[i] ? ' flag' : ''}${i === idx ? ' cur' : ''}" data-j="${i}" aria-label="${t('question')} ${i + 1}${ans[i] != null ? ' answered' : ''}${flags[i] ? ' flagged' : ''}">${i + 1}</button>`).join('')}</div>
        <div class="dot-legend muted"><span><i class="dot done"></i>${t('answered')}</span><span><i class="dot"></i>${T() ? 'Boş' : 'Unanswered'}</span><span><i class="dot flag"></i>${T() ? 'İşaretli' : 'Flagged'}</span><span><i class="dot cur"></i>${T() ? 'Şu anki' : 'Current'}</span></div>
        <div class="navrow"><button class="btn ghost" id="prev" ${idx === 0 ? 'disabled' : ''}>‹ ${t('prev')} <kbd>←</kbd></button><button class="btn ghost" id="flg">⚑ ${T() ? 'İşaretle' : 'Flag'} <kbd>F</kbd></button><span class="ansd num">${answered}/${N} ${t('answered')}</span><button class="btn ghost" id="rev">${T() ? 'Gözden geçir' : 'Review'} <kbd>R</kbd></button><button class="btn red" id="sub">${t('submitTest')} <kbd>Ctrl+↵</kbd></button><button class="btn ghost" id="next" ${idx === N - 1 ? 'disabled' : ''}>${t('next')} › <kbd>→</kbd></button></div></div>`;
      math(sh.body); bindZoom(sh.body); sh.hint.innerHTML = `${t('press')} <b>A–${'ABCDEF'[q.options.length - 1]}</b> / <b>1–${q.options.length}</b> · ← → · F ${T() ? 'işaretle' : 'flag'} · Ctrl+↵ ${T() ? 'bitir' : 'finish'}`;
      sh.body.querySelectorAll('.opt').forEach(b => b.onclick = e => choose(+b.dataset.i, e));
      sh.body.querySelectorAll('.dot[data-j]').forEach(b => b.onclick = () => go(+b.dataset.j));
      $('#prev', sh.body).onclick = () => go(idx - 1); $('#next', sh.body).onclick = () => go(idx + 1); $('#flg', sh.body).onclick = flag; $('#rev', sh.body).onclick = review; $('#sub', sh.body).onclick = finishDlg;
      layer({ 'ans.choice': (e, m) => choose(m.idx, e), 'ans.letter': (e, m) => choose(m.idx, e), 'nt.prev': () => go(idx - 1), 'nt.next': () => go(idx + 1), 'nt.first': () => go(0), 'nt.last': () => go(N - 1), 'nt.flag': flag, 'nt.clear': clearAns, 'nt.goto': gotoDlg, 'nt.review': review, 'nt.finish': finishDlg, 'ans.layout': () => sh.cycle(), 'ans.quit': () => sh.quit() }, { scope: 'navtest', repeat: ['nt.prev', 'nt.next'] });
    };
    if (resume) sess.meta.resumed = true;
    show();
  };

  // ---------------------------------------------------------------- ABC GAME
  E.abc = (root, A, M, cfg, done) => {
    const P = G.PROG.effective(A.id, cfg, 'abc');
    const qs = (cfg.questions || M.build()).map(q => { if (q.check && !q.chk) q.chk = q.check.spec; delete q.check; return q; });
    const sess = E.newSession(A, M, cfg, qs); const N = qs.length; let idx = 0, score = 0, finished = false; const T0 = now(); const log = evlog(sess, T0);
    const sh = E.shell(root, A.title, t('tm_' + cfg.tmode), () => G.go('#/a/' + A.id), { prog: P, layout: P.layout }); watchVis(sess.meta.vis); E.running = { sess, A, M, cfg, restart: () => G.SESS.restart(A, M, cfg) };
    const finish = () => { if (finished) return; finished = true; log('finish'); E.cleanup(); done(sess); };
    const show = () => {
      if (idx >= N) return finish();
      const q = qs[idx]; if (E.running) { E.running.q = q; E.running.tmode = cfg.tmode; } let answered = false; let shownAt = now(); const hid0 = hiddenNow();
      const lim = cfg.tmode === 'coach' ? 0 : q.time; const softQ = !lim && E.softOn() ? (q.time || 45) : 0;
      if (E._abcSoft) { E._abcSoft.stop(); E._abcSoft = null; }
      sh.prog.innerHTML = progHTML(`${t('question')} ${idx + 1} ${t('of')} ${N} · ${t('score')} ${score}`, lim || softQ, lim || softQ, !!softQ); if (softQ) E._abcSoft = softClock(softQ); paintProg(idx, N, idx); const l0 = document.getElementById('pqL'); if (l0) l0.textContent = `${t('question')} ${idx + 1} ${t('of')} ${N} · ${t('score')} ${score}`;
      const grid = q.grid && q.grid.none ? '' : V.abcGrid({ row: q.grid ? q.grid.row : null, distort: q.grid ? q.grid.distort : null, hidden: q.grid && q.grid.hidden });
      let body = `<div class="abcq qwrap">${q.warn ? `<div class="warnb">⚠ ${t('abcWarn')}</div>` : ''}<div class="qtext">${q.q}</div>${grid ? `<div class="abcwrap">${grid}</div>` : ''}`;
      if (q.kind === 'mcq') body += `<div class="opts abcd">${q.options.map((o, i) => `<button class="opt lab" data-i="${i}"><span class="badge">${i + 1}</span><span>${o}</span></button>`).join('')}</div>`;
      else body += `<form class="tin col" autocomplete="off"><span class="ans-wrap"><input id="ans" type="text" inputmode="${isTouch() ? 'none' : 'numeric'}" placeholder="${q.placeholder}"><i class="ans-pend" id="ansPend"></i></span><button class="btn red wide" type="submit">${t('submitAnswer')} <kbd>↵</kbd></button></form>${isTouch() ? keypadHTML() : ''}`;
      sh.body.innerHTML = body + '</div>'; math(sh.body); sh.hint.innerHTML = q.kind === 'mcq' ? `${t('press')} <b>1–${q.options.length}</b>` : t('pressEnter');
      requestAnimationFrame(() => { shownAt = Math.max(shownAt, now() - 16); }); log('show', { i: idx });
      let qt = null;
      const commit = (val, isIdx, skipped, e, how) => { if (answered || finished) return; answered = true; if (qt) qt.stop(); if (E._ans) E._ans.lock(); const ok = skipped ? false : isIdx ? val === q.answer : G.ANS.check(q, val); if (ok) score++; const hid = hiddenNow() - hid0;
        sess.items.push(Object.assign({ qi: idx, user: skipped ? null : val, ok, skipped: !!skipped, timeout: !!skipped && !!lim, rt: Math.round(Math.max(0, evTime(e) - shownAt - hid)), cat: q.cat, hints: 0 }, hid > 50 ? { hiddenMs: Math.round(hid) } : {})); log(skipped ? 'timeout' : 'answer', { i: idx, ok, how });
        if (P.sound && P.feedbackOn) G.ANS.beep(ok);
        if (P.feedbackOn) { const box = document.createElement('div'); box.className = 'fbk ' + (ok ? 'ok' : 'no'); box.innerHTML = `<div class="fbk-h"><b>${ok ? '✓ ' + t('right') : '✕ ' + t('wrong')}</b> <span class="muted">${t('corrAns')}: ${q.kind === 'mcq' ? q.options[q.answer] : U.esc(q.answerText)}</span></div><div class="fbk-x">${q.sol}</div><div class="fbk-b"><button class="btn red" id="nx">${t('next')} <kbd>↵</kbd></button></div>`; sh.body.querySelector('.abcq').appendChild(box); math(box); let moved = false; const go = () => { if (moved || finished) return; moved = true; idx++; show(); }; $('#nx', box).onclick = go; layer({ 'ans.next': go, 'ans.quit': () => sh.quit() }, { text: ['ans.next'] }); if (P.feedbackMs !== 'wait' && P.autoAdvance && (ok || P.waitWrong === false)) later(go, +P.feedbackMs || 0); else $('#nx', box).focus({ preventScroll: true }); return; }
        idx++; later(show, P.transition || 0); };
      if (lim) qt = deadlineTimer(lim * 1000, () => commit(null, false, true, null, 'timeout'), l => paintClock(l, lim));
      if (q.kind === 'mcq') { const pick = (i, e) => { const b = sh.body.querySelector(`.opt[data-i="${i}"]`); if (!b) return; b.classList.add('sel'); commit(i, true, false, e, 'key'); }; sh.body.querySelectorAll('.opt').forEach(b => b.onclick = e => pick(+b.dataset.i, e)); layer({ 'ans.choice': (e, m) => pick(m.idx, e), 'ans.quit': () => sh.quit(), 'ans.layout': () => sh.cycle() }); }
      else { if (E._ans) E._ans.destroy(); const inp = $('#ans', sh.body); E._ans = G.ANS.bind(inp, { q, prog: P, autoOK: P.autoOK, indicator: $('#ansPend', sh.body), onSubmit: (v, e, how) => commit(String(v).trim(), false, false, e, how) }); $('form', sh.body).onsubmit = e => { e.preventDefault(); if (E._ans) E._ans.fire('click', e); }; bindKeypad(sh.body, inp, e => E._ans && E._ans.fire('keypad', e)); if (!isTouch()) inp.focus({ preventScroll: true }); layer({ 'ans.quit': () => sh.quit(), 'ans.layout': () => sh.cycle() }, { text: ['ans.quit', 'ans.layout'] }); }
    };
    show();
  };

  // ---------------------------------------------------------------- MULTITASKING
  const PEOPLE = ['Hannah Cole', 'Marco Ruiz', 'Priya Shah', 'Tom Becker', 'Lena Novak', 'Omar Haddad', 'Grace Kim', 'Felix Wagner', 'Sara Lind', 'Jonas Berg', 'Mei Tan', 'Ivan Petrov', 'Nora Quinn', 'Leo Moretti', 'Ada Walsh', 'Ravi Menon'];
  const ROLES = ['Trader', 'Designer', 'Analyst', 'Engineer', 'Lawyer', 'Recruiter', 'Quant', 'Broker', 'Auditor', 'Architect'];
  const CITIES = ['Basel', 'Bologna', 'Chile', 'Lisbon', 'Oslo', 'Dublin', 'Madrid', 'Vienna', 'Prague', 'Geneva', 'Tokyo', 'Boston'];
  const EVENTS = ['Board meeting', 'Gym session', 'Rowing', 'Dentist', 'Team lunch', 'Client call', 'Yoga', 'Budget review', 'Tennis', 'Training'];
  const ODD = [[['apple', 'pear', 'plum'], 'Glove'], [['red', 'blue', 'green'], 'Table'], [['oak', 'pine', 'birch'], 'Spoon'], [['lion', 'tiger', 'leopard'], 'Kettle'], [['piano', 'violin', 'flute'], 'Carrot'], [['Monday', 'Friday', 'Sunday'], 'Pencil'], [['copper', 'iron', 'zinc'], 'Cloud'], [['rose', 'tulip', 'daisy'], 'Hammer']];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const HOURS = ['09:00', '11:00', '14:00', '16:00'];
  E.MT = { PEOPLE, ROLES, CITIES, EVENTS, DAYS, HOURS };
  // keep: answers that must stay on the buttons (open / pending questions)
  function multiSet(keep = []) {
    const ppl = U.sample(PEOPLE, 6); const roles = U.sample(ROLES, 6), cities = U.sample(CITIES, 6);
    const contacts = ppl.map((p, i) => ({ name: p, role: roles[i], office: cities[i] }));
    const sched = {}; const evs = U.sample(EVENTS, 5); DAYS.forEach(d => HOURS.forEach(h => { sched[d + ' ' + h] = U.pick(evs); }));
    const odd = U.sample(ODD, 2); const sums = []; while (sums.length < 3) { const v = U.ri(30, 99); if (!sums.includes(v)) sums.push(v); }
    const seqs = []; while (seqs.length < 2) { const v = U.ri(15, 99); if (!sums.includes(v) && !seqs.includes(v)) seqs.push(v); }
    const useR = U.sample(contacts, 3), useO = U.sample(contacts, 3), useE = U.sample(evs, 2);
    const wanted = [...keep, ...useR.map(c => c.role), ...useO.map(c => c.office), ...useE, ...odd.map(o => o[1]), ...sums.map(String), ...seqs.map(String)];
    const uniq = []; wanted.forEach(b => { if (!uniq.includes(b)) uniq.push(b); }); while (uniq.length < 15) { const f = String(U.ri(10, 99)); if (!uniq.includes(f)) uniq.push(f); }
    return { contacts, sched, buttons: U.shuffle(uniq.slice(0, 15)), useR, useO, useE, odd, sums, seqs };
  }
  E.multiSet = multiSet;
  function multiQuestion(S, kinds) {
    const k = U.pick(kinds || ['role', 'office', 'sched', 'sum', 'odd', 'sum', 'role', 'office', 'sched']);
    if (k === 'role') { const c = U.pick(S.useR); return { text: `What is ${c.name}'s role?`, ans: c.role, kind: 'Contacts' }; }
    if (k === 'office') { const c = U.pick(S.useO); return { text: `Which office does ${c.name} work in?`, ans: c.office, kind: 'Contacts' }; }
    if (k === 'sched') { const e = U.pick(S.useE); const slots = Object.keys(S.sched).filter(s => S.sched[s] === e); if (!slots.length) return multiQuestion(S, ['sum']); const s = U.pick(slots); const [d, h] = s.split(' '); return { text: `What is on ${d} at ${h}?`, ans: e, kind: 'Schedule' }; }
    if (k === 'sum') { const v = U.pick(S.sums); const a = U.ri(5, v - 5); return { text: `What is ${a} plus ${v - a}?`, ans: String(v), kind: 'Sum' }; }
    const o = U.pick(S.odd); const words = U.shuffle([...o[0], o[1].toLowerCase()]); return { text: `Which word does not belong: ${words.join(', ')}?`, ans: o[1], kind: 'Odd word' };
  }
  E.multiQuestion = multiQuestion;
  function mkList() {
    const rows = [];
    for (let r = 0; r < 10; r++) {
      const np = U.pick([0, 1, 1, 2, 2]); const vals = []; const used = new Set();
      const fresh = () => { let v; do { v = U.ri(1000, 9999); } while (used.has(v)); used.add(v); return v; };
      const near = v => { let s, g = 0; do { const d = String(v).split(''); const i = U.ri(0, 3); d[i] = String((+d[i] + U.ri(1, 9)) % 10); if (d[0] === '0') d[0] = '1'; s = +d.join(''); } while ((used.has(s) || s === v) && g++ < 50); used.add(s); return s; };
      for (let p = 0; p < np; p++) { const v = fresh(); vals.push(v, v); }
      while (vals.length < 5) { if (vals.length && U.chance(.55)) vals.push(near(U.pick(vals))); else vals.push(fresh()); }
      rows.push(U.shuffle(vals));
    }
    return rows;
  }
  E.mkList = mkList;
  // reference rule: start 12, missed pair −2, selected number without copy −2, perfect +3; min 0, max 15
  function scoreList(rows, sel) {
    let missed = 0, wrong = 0, pairs = 0, found = 0; rows.forEach((row, r) => { const cnt = {}; row.forEach(v => cnt[v] = (cnt[v] || 0) + 1); const pairVals = Object.keys(cnt).filter(v => cnt[v] === 2).map(Number);
      pairVals.forEach(v => { pairs++; const cs = row.map((x, c) => x === v ? c : -1).filter(c => c >= 0); if (cs.every(c => sel.has(r + ',' + c))) found++; else missed++; });
      row.forEach((v, c) => { if (sel.has(r + ',' + c) && cnt[v] < 2) wrong++; }); });
    const perfect = missed === 0 && wrong === 0; const pts = Math.min(15, Math.max(0, 12 - 2 * missed - 2 * wrong) + (perfect ? 3 : 0));
    return { pts, missed, wrong, pairs, found, perfect };
  }
  E.scoreList = scoreList;
  // timed-question rule: |offset| seconds from target; 8 − offset for offset ≤ 5 when correct, else 0
  E.timedPoints = (correct, off) => (correct && off <= 5 ? 8 - off : 0);
  E.multi = (root, A, M, cfg, done) => {
    const sub = cfg.sub || 'full'; // full | numbers | audio | dual | timed | contacts | schedule
    const useLists = ['full', 'numbers', 'dual'].includes(sub), useQs = ['full', 'audio', 'dual'].includes(sub), useTimed = ['full', 'timed'].includes(sub);
    const textMode = cfg.text || (!('speechSynthesis' in window) && !G.TTS);
    const total = cfg.time || M.time; const sess = E.newSession(A, M, cfg, []); watchVis(sess.meta.vis); E.running = { sess, A, M, cfg, restart: () => G.SESS.restart(A, M, cfg) };
    let S = multiSet(); let nextSetAt = total - U.ri(150, 210);
    let lists = 0, listPts = 0; const listLog = []; let rows = mkList(); let sel = new Set(); let listStart = now();
    let qpts = 0, qRight = 0, qWrong = 0, qMissed = 0, unnecessary = 0, timedPts = 0; const timedLog = []; const log = [];
    let open = null, timed = null, finished = false, left = total, lastAction = 'none'; const panelTime = { c: 0, s: 0 }; let panelOpenAt = null, panelWhich = null;
    // per-subtask metrics: switches between list work and question answering, with the delay of each switch
    const sw = { n: 0, ms: [] }; let lastTaskAt = null, lastTask = null; const markTask = task => { const n = now(); if (lastTask && lastTask !== task) { sw.n++; sw.ms.push(Math.round(n - lastTaskAt)); } lastTask = task; lastTaskAt = n; };
    const sh = E.shell(root, A.title, t('mt_' + sub), () => G.go('#/a/' + A.id), { noLayouts: true });
    sh.prog.innerHTML = `<div class="pq num">${useLists ? `${t('listsDone')}: <b id="lc">0</b>` : t('mt_' + sub)}</div><div class="pt"><span class="clock num" id="clkW"><b id="clk">${fmtClock(total)}</b></span></div>`;
    const speak = txt => { if (textMode) return; if (G.TTS && G.TTS.ok) return G.TTS.speak(txt); try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'en-GB'; speechSynthesis.speak(u); } catch (e) { } };
    const pending = () => [open && !open.done ? open.ans : null, timed && !timed.done ? timed.ans : null].filter(Boolean);
    let focusRegion = 'list', cur = { list: 0, ans: 0 };
    const draw = () => {
      sh.body.innerHTML = `<div class="mt">
        <div class="mt-top"><div>${useQs ? `<button class="chip-btn" id="bC">Contacts <kbd>Alt+C</kbd></button><button class="chip-btn" id="bS">Schedule <kbd>Alt+S</kbd></button>` : ''}</div><div class="mt-lt">${useLists ? `<span class="task-tag">${T() ? 'Görev 1' : 'Task 1'}</span> List ${lists + 1}: ${t('findPairs')}` : ''}</div></div>
        ${useLists ? `<div class="mt-grid" id="mtg" role="grid" aria-label="List">${rows.map((row, r) => row.map((v, c) => `<button class="mcell num${sel.has(r + ',' + c) ? ' on' : ''}" tabindex="-1" data-k="${r},${c}">${v}</button>`).join('')).join('')}</div><div class="mt-next"><button class="btn red sm" id="nl">${t('nextList')} <kbd>Alt+N</kbd></button></div>` : ''}
        ${useQs || useTimed ? `<div class="mt-q" id="mq"></div><div class="task-tag">${T() ? 'Görev 2 · cevaplar' : 'Task 2 · answers'}</div><div class="mt-ans" id="mta">${S.buttons.map(b => `<button class="abtn" tabindex="-1" data-a="${U.esc(b)}">${U.esc(b)}</button>`).join('')}</div>` : ''}
        <div class="mt-help">${t('multiHelp')} ${T() ? '· Klavye: Tab görevler arasında geçer, oklar gezinir, Boşluk/Enter seçer.' : '· Keyboard: Tab switches task, arrows move, Space/Enter selects.'}</div><div class="overlay hidden" id="ov"></div></div>`;
      sh.body.querySelectorAll('.mcell').forEach(b => b.onclick = () => toggleCell(b));
      const nl = $('#nl', sh.body); if (nl) nl.onclick = nextList;
      sh.body.querySelectorAll('.abtn').forEach(b => b.onclick = e => clickAns(b.dataset.a, b, e));
      const bc = $('#bC', sh.body), bs = $('#bS', sh.body); if (bc) bc.onclick = () => overlay('c'); if (bs) bs.onclick = () => overlay('s');
      drawQ(); paintFocus();
    };
    const toggleCell = b => { const k = b.dataset.k; if (sel.has(k)) sel.delete(k); else sel.add(k); b.classList.toggle('on'); lastAction = 'list'; markTask('list'); };
    const nextList = () => { const s = scoreList(rows, sel); s.ms = Math.round(now() - listStart); s.endLeft = Math.round(left); lists++; listPts += s.pts; listLog.push(s); rows = mkList(); sel = new Set(); listStart = now(); $('#lc').textContent = lists; markTask('list'); draw(); };
    // keyboard: roving focus inside the active task region
    const paintFocus = () => { sh.body.querySelectorAll('.kfocus').forEach(x => x.classList.remove('kfocus')); const cells = sh.body.querySelectorAll(focusRegion === 'list' ? '.mcell' : '.abtn'); const el = cells[cur[focusRegion]]; if (el) el.classList.add('kfocus'); sh.body.querySelectorAll('.mt-grid,.mt-ans').forEach(x => x.classList.toggle('kregion', (x.id === 'mtg') === (focusRegion === 'list'))); };
    const moveFocus = (dx, dy) => { const cols = 5; const n = sh.body.querySelectorAll(focusRegion === 'list' ? '.mcell' : '.abtn').length; if (!n) return; let i = cur[focusRegion] + dx + dy * cols; cur[focusRegion] = Math.max(0, Math.min(n - 1, i)); paintFocus(); };
    const activate = e => { const cells = sh.body.querySelectorAll(focusRegion === 'list' ? '.mcell' : '.abtn'); const el = cells[cur[focusRegion]]; if (!el) return; if (focusRegion === 'list') toggleCell(el); else clickAns(el.dataset.a, el, e); };
    const closePanel = () => { if (panelOpenAt != null) { panelTime[panelWhich] += now() - panelOpenAt; panelOpenAt = null; } };
    const overlay = which => { const ov = $('#ov', sh.body); if (!ov.classList.contains('hidden') && ov.dataset.w === which) { ov.classList.add('hidden'); closePanel(); return; } closePanel(); ov.dataset.w = which; ov.classList.remove('hidden'); panelOpenAt = now(); panelWhich = which;
      ov.innerHTML = which === 'c' ? `<div class="ovp"><div class="ovh"><b>Contacts</b><button class="icon-btn" id="ovx">✕</button></div>${V.table(['Name', 'Role', 'Office'], S.contacts.map(c => [c.name, c.role, c.office]))}</div>`
        : `<div class="ovp"><div class="ovh"><b>Schedule</b><button class="icon-btn" id="ovx">✕</button></div>${V.table([''].concat(HOURS), DAYS.map(d => [d].concat(HOURS.map(h => S.sched[d + ' ' + h]))))}</div>`;
      $('#ovx', ov).onclick = () => { ov.classList.add('hidden'); closePanel(); }; };
    const drawQ = () => { const el = $('#mq', sh.body); if (!el) return; let h = ''; if (timed && timed.announced && !timed.done) h += `<div class="tq">⏰ ${textMode ? U.esc(timed.text) : t('timedPending') + ' <b class="num">' + timed.clock + '</b>'}</div>`; if (open && !open.done) h += `<div class="oq">${textMode ? U.esc(open.text) : '🔊 ' + t('qOpen')}<i style="animation-duration:12s"></i></div>`; el.innerHTML = h; };
    const clickAns = (a, b, e) => {
      const sec = Math.ceil(left); b.classList.add('press'); later(() => b.classList.remove('press'), 160); markTask('q');
      if (timed && timed.announced && !timed.done && Math.abs(sec - timed.at) <= 10) {
        const off = Math.abs(sec - timed.at); const p = E.timedPoints(a === timed.ans, off); timedPts += p; timed.done = true; timedLog.push({ q: timed.text, ans: timed.ans, user: a, off, pts: p }); log.push({ kind: 'Timed', text: timed.text, ans: timed.ans, user: a, pts: p, off, at: Math.round(total - left) }); timed = null; drawQ(); lastAction = 'q'; return;
      }
      if (!open || open.done) { unnecessary++; qpts -= 1; log.push({ kind: 'Extra', text: '—', ans: '', user: a, pts: -1, at: Math.round(total - left) }); return; }
      open.done = true; const ok = a === open.ans; const rt = Math.round(evTime(e) - open.t0); if (ok) { qRight++; qpts++; } else { qWrong++; qpts--; }
      log.push({ kind: open.kind, text: open.text, ans: open.ans, user: a, pts: ok ? 1 : -1, rt, after: lastAction, at: Math.round(total - left) }); lastAction = 'q'; open = null; drawQ();
    };
    const finish = () => { if (finished) return; finished = true; closePanel(); if (open && !open.done) { qMissed++; qpts--; log.push({ kind: open.kind, text: open.text, ans: open.ans, user: null, pts: -1, at: total }); }
      if (useLists && (sel.size > 0 || lists === 0)) { const s = scoreList(rows, sel); s.ms = Math.round(now() - listStart); s.partial = true; listPts += s.pts; listLog.push(s); }
      E.cleanup(); sess.score = listPts + qpts + timedPts;
      sess.extra = { sub, lists, listPts, qpts, qRight, qWrong, qMissed, unnecessary, timedPts, timedLog, listLog, log, panelMs: { contacts: Math.round(panelTime.c), schedule: Math.round(panelTime.s) }, total, switches: sw.n, switchMs: sw.ms.length ? Math.round(sw.ms.reduce((a, b) => a + b, 0) / sw.ms.length) : null };
      done(sess); };
    let nextQAt = total - 6;
    deadlineTimer(total * 1000, finish, l => {
      left = l; paintClock(l, total); const sec = Math.ceil(l);
      if (sec <= nextSetAt && sec > 5) { S = multiSet(pending()); nextSetAt = sec - U.ri(150, 210); if (panelOpenAt != null) closePanel(); draw(); }
      if (open && !open.done && (open.until - l) >= 12) { qMissed++; qpts--; log.push({ kind: open.kind, text: open.text, ans: open.ans, user: null, pts: -1, at: Math.round(total - l) }); open = null; drawQ(); }
      if (timed && timed.announced && !timed.done && sec < timed.at - 10) { log.push({ kind: 'Timed', text: timed.text, ans: timed.ans, user: null, pts: 0 }); timedLog.push({ q: timed.text, ans: timed.ans, user: null, off: null, pts: 0 }); timed = null; drawQ(); }
      if (!open && sec <= nextQAt && sec > 3 && (useQs || useTimed)) {
        const busy = timed && Math.abs(sec - timed.at) < 16;
        if (useTimed && !timed && (sub === 'timed' || U.chance(.22)) && sec > 25) {
          const at = sec - U.ri(sub === 'timed' ? 12 : 30, sub === 'timed' ? 25 : 55); if (at > 2) { const a0 = U.ri(1, 9), d = U.ri(2, 7); const seq = U.range(0, 4).map(i => a0 + i * d); const ans = String(a0 + 5 * d); const clock = fmtClock(at);
            if (!S.buttons.includes(ans)) { const protect = new Set(pending()); const slots = S.buttons.map((b, i) => protect.has(b) ? -1 : i).filter(i => i >= 0); S.buttons[U.pick(slots)] = ans; draw(); }
            timed = { at, clock, ans, text: `When the clock shows ${clock}, answer: what comes after ${seq.join(', ')}?`, announced: true }; speak(timed.text); drawQ(); nextQAt = sec - U.ri(14, 20); return; } }
        if (useQs && !busy) { const q = multiQuestion(S); if (!S.buttons.includes(q.ans)) { nextQAt = sec - 1; return; } open = Object.assign(q, { until: l, done: false, t0: now() }); speak(q.text); drawQ(); nextQAt = sec - U.ri(14, 22); }
        else nextQAt = sec - 3;
      }
    });
    layer({ 'game.contacts': () => { if (useQs) overlay('c'); }, 'game.schedule': () => { if (useQs) overlay('s'); }, 'game.nextlist': () => { if (useLists) nextList(); }, 'lab.left': () => moveFocus(-1, 0), 'lab.right': () => moveFocus(1, 0), 'lab.up': () => moveFocus(0, -1), 'lab.down': () => moveFocus(0, 1), 'lab.step': e => activate(e), 'ans.next': e => activate(e), 'ans.quit': () => sh.quit(), 'app.escape': () => { const ov = $('#ov', sh.body); if (ov && !ov.classList.contains('hidden')) { ov.classList.add('hidden'); closePanel(); } else return false; } }, { scope: 'game', repeat: ['lab.left', 'lab.right', 'lab.up', 'lab.down'] });
    // Tab switches the active task region (independent keyboard routing)
    const tabSwitch = e => { if (e.key !== 'Tab' || e.ctrlKey || e.altKey || !E.running) return; if (!(useLists && (useQs || useTimed))) return; e.preventDefault(); focusRegion = focusRegion === 'list' ? 'ans' : 'list'; paintFocus(); };
    document.addEventListener('keydown', tabSwitch, true); E._mtRestore = () => document.removeEventListener('keydown', tabSwitch, true);
    if (!useLists) focusRegion = 'ans';
    draw();
  };

  // ---------------------------------------------------------------- SHAPE MATCH (reference + coach)
  E.shapeRound = (level = 3) => {
    const names = Object.keys(V.penta.PENTA).filter(n => n !== 'X');
    for (let g = 0; g < 50; g++) {
      const four = U.sample(names, 4).map(n => ({ n, c: U.pick(V.orients(n)) })); const keys = four.map(f => V.penta.ckey(f.c));
      const pTrap = 0.37 + level * 0.03; const r = U.rand(); let target, type, src = null;
      if (r < .45) { const f = U.pick(four); target = f.c; type = 'exact'; src = f; }
      else if (r < .45 + pTrap) { const f = U.pick(four); let c = f.c; let k = U.ri(1, 3); for (let i = 0; i < k; i++) c = V.penta.rot90(c); if (keys.includes(V.penta.ckey(c))) continue; target = c; type = 'turned'; src = Object.assign({ rot: k }, f); }
      else if (r < .95) { const f = U.pick(four); const c = V.penta.mirror(f.c); if (keys.includes(V.penta.ckey(c))) continue; target = c; type = 'mirror'; src = f; }
      else { const n = U.pick(names.filter(x => !four.some(f => f.n === x))); target = U.pick(V.orients(n)); type = 'other'; }
      return { four, target, type, match: type === 'exact', src };
    }
    return E.shapeRound(level);
  };
  E.shape = (root, A, M, cfg, done) => {
    const coach = cfg.tmode === 'coach'; const total = cfg.time || M.time; const log = []; let finished = false; let cur = null, t0 = 0, level = cfg.level || 3;
    const per = coach ? Math.round(1000 * Math.max(2.5, 5 - level * 0.5)) : 2500; const size = G.getPref('shapeSize', 70);
    const sess = E.newSession(A, M, cfg, []); watchVis(sess.meta.vis); E.running = { sess, A, M, cfg, restart: () => G.SESS.restart(A, M, cfg) };
    const sh = E.shell(root, A.title, t('tm_' + cfg.tmode), () => G.go('#/a/' + A.id), { noLayouts: true });
    sh.prog.innerHTML = `<div class="pq">${coach ? t('coachShape') : t('correctSoFar')}</div><div class="pt"><span class="clock num" id="clkW"><b id="clk">${fmtClock(total)}</b></span><span class="tbarx"><i id="tbi"></i></span></div>`;
    const finish = () => { if (finished) return; finished = true; E.cleanup(); sess.items = log; sess.extra = { per, level, size }; done(sess); };
    deadlineTimer(total * 1000, finish, l => paintClock(l, total));
    let roundTimer = null, paused = false, roundNo = 0;
    const next = () => {
      if (finished) return; cur = E.shapeRound(level); paused = false;
      sh.body.innerHTML = `<div class="sm" style="--sm-size:${size}px"><div class="sm-four">${cur.four.map(f => `<div class="sm-card">${V.shapeSVG(f.c, size)}</div>`).join('')}</div><div class="sm-one"><div class="sm-card big">${V.shapeSVG(cur.target, size)}</div></div><div class="sm-bar"><i id="smb"></i></div>
        <div class="sm-btns"><button class="btn pill" id="nm">${t('noMatch')} <kbd>${G.KEYS.show('game.nomatch')}</kbd></button><button class="btn pill alt" id="mm">${t('match')} <kbd>${G.KEYS.show('game.match')}</kbd></button></div><div id="smfb"></div><div class="sm-help">${t('shapeHelp')}</div></div>`;
      // reaction time is measured from the first frame in which the stimulus is painted; the bar is cosmetic and runs on its own frame loop
      t0 = now(); requestAnimationFrame(() => { t0 = now(); });
      const bar = $('#smb', sh.body); if (E._raf) cancelAnimationFrame(E._raf); const myRound = ++roundNo; const anim = () => { if (paused || finished || myRound !== roundNo) return; const p = Math.min(1, (now() - t0) / per); if (bar) bar.style.width = (100 - 100 * p) + '%'; if (p < 1) E._raf = requestAnimationFrame(anim); }; anim();
      $('#nm', sh.body).onclick = e => answer(false, e); $('#mm', sh.body).onclick = e => answer(true, e);
      clearTimeout(roundTimer); roundTimer = later(() => answer(null), per);
    };
    const answer = (v, e) => {
      if (!cur || finished || paused) return; clearTimeout(roundTimer); const rt = Math.round(evTime(e) - t0);
      const ok = v != null && v === cur.match; const err = v == null ? 'timeout' : ok ? null : (v ? (cur.type === 'turned' ? 'rotation' : cur.type === 'mirror' ? 'reflection' : 'falsematch') : 'missedmatch');
      log.push({ four: cur.four.map(f => ({ n: f.n, c: f.c })), target: cur.target, type: cur.type, match: cur.match, user: v, ok, rt, err, at: Math.round(now() - E._shapeStart), i: log.length });
      if (coach) { paused = true; G.SHAPECOACH ? G.SHAPECOACH.feedback($('#smfb', sh.body), cur, v, ok, () => { level = Math.max(1, Math.min(5, level + (ok ? .25 : -.5))); next(); }) : next(); return; }
      cur = null; next();
    };
    // held keys never repeat (KEYS dispatcher swallows e.repeat); M/Z mappings are user-configurable
    layer({ 'game.match': e => answer(true, e), 'game.nomatch': e => answer(false, e), 'ans.next': () => { if (coach && paused) { const b = $('#smnext', sh.body); if (b) b.click(); } else return false; }, 'ans.quit': () => sh.quit() }, { scope: 'game' });
    E._shapeStart = now(); next();
  };
  const baseCleanup = E.cleanup; E.cleanup = () => { if (E._mtRestore) { E._mtRestore(); E._mtRestore = null; } baseCleanup(); };
})(window);
