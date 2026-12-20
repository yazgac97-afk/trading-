// Universal answer-submission engine for every question/answer game (and flashcards).
// Keyboard-first: the answer field keeps focus, Enter / Numpad Enter submits, the next question loads by itself.
// Submission modes: enter | instant (choice keys submit at once) | fixed (public answer length) | inact (typing pause) | manual (confirm each step).
// Never auto-submits because the input matches the hidden answer.
import { L, LL, h, clear, R, fmt, store, table, rtStats, rtRow, stat, parseNumCore } from './core.js';
import { ans, setAns } from './prefs.js';
import { inputPreview } from './tex.js';

// ---------- number parsing (Turkish and English separators, fractions, percent, scientific, k/m/b) ----------
export const parseNum = parseNumCore;
// a complete, submittable numeric entry (used by the inactivity mode): no empty field, lone sign, trailing separator or half fraction
export const completeNum = (s) => { s = String(s).trim(); if (!s || /^[-−]$/.test(s) || /[.,/eE+-]$/.test(s)) return false; return Number.isFinite(parseNum(s)); };

// ---------- tiny sound ----------
let actx = null;
function beep(ok) { if (!ans('sound')) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = ok ? 880 : 220; g.gain.value = 0.04; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.07); } catch {} }

const STAT_DEF = [['time', ['Time left', 'Kalan']], ['el', ['Elapsed', 'Geçen']], ['q', ['Question', 'Soru']], ['c', ['Correct', 'Doğru']], ['w', ['Wrong', 'Yanlış']], ['s', ['Skipped', 'Geçilen']], ['acc', ['Accuracy', 'İsabet']], ['streak', ['Streak', 'Seri']], ['rt', ['Avg RT', 'Ort. RT']], ['lvl', ['Level', 'Seviye']]];
const mmss = (ms) => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const LETTERS = 'ABCDEFGHI';
// choice key for option i: game-specific keys first (Y/N, B/S, L/R…), then letters
const optKey = (Q, i) => (Q.keys && Q.keys[i]) || LETTERS[i];

/**
 * gen(k) -> { q: Node|string, txt, a, opts?, optFmt?, fmt?, check?(input)->bool, tol?, expl?, hint?, len? (public fixed answer length), keys? [per-option keys], big? }
 * o: { score?, summary?, alwaysExplain?, adaptive?: { levels:[[en,tr]...], set(i), start? }, unit? }
 */
export function runQA(stage, cfg, api, gen, o = {}) {
  const clock = api.clock; const exam = !!cfg.__exam; const mode = cfg.__mode || ans('mode');
  const fbMs = exam ? 0 : (cfg.__fb !== undefined ? cfg.__fb : ans('feedback')); const autoAdv = exam ? true : ans('autoAdvance'); const showCorrect = !exam && ans('showCorrect'); const explainWrong = !exam && (cfg.__explain ?? ans('explainWrong'));
  const st = { k: 0, c: 0, w: 0, sk: 0, streak: 0, best: 0, log: [], paused: false, pauseAt: 0, pauseTot: 0, over: false, el0: 0 };
  const byMin = !!cfg.min; const hasN = Number.isFinite(cfg.n) && cfg.n > 0; const t0 = performance.now();
  const res = cfg.__resume; if (res) Object.assign(st, { k: res.k - 1, c: res.c, w: res.w, sk: res.sk, streak: res.streak, best: res.best, log: res.log, el0: res.el });
  let lvl = 0; const AD = cfg.adaptive && o.adaptive ? o.adaptive : null; if (AD) { lvl = res?.lvl ?? (AD.start || 0); AD.set(lvl); }
  let lvlWhy = '';
  const elapsed = () => st.el0 + (st.paused ? st.pauseAt : st.revAt || performance.now()) - t0 - st.pauseTot;
  const total = byMin ? cfg.min * 60000 : 0;
  // ---------- layout ----------
  clear(stage); const ibar = h('div.ibar'); const grid = h('div.pgrid'); const qbox = h('div.center', { style: { marginTop: '18px' } }); const abox = h('div.center'); const fb = h('div.qa-fb.center'); const xbox = h('div'); const legend = h('div.qa-keys.center');
  stage.append(ibar, grid, qbox, abox, fb, xbox, legend);
  const inp = h('input.inp.qa-in', { type: 'text', inputMode: 'decimal', autocomplete: 'off', spellcheck: false, 'aria-label': L('Answer', 'Cevap') });
  const pad = keypad(inp, () => (waiting ? advance() : submit())); const prevBox = inputPreview(inp);
  const subBtn = h('button.btn.pri', { onclick: () => submit() }, L('Submit', 'Gönder') + ' ↵');
  const skipBtn = h('button.btn.sm', { onclick: () => skip() }, L('Skip', 'Geç') + ' (Esc)');
  const inRow = h('div', h('div.row', { style: { justifyContent: 'center' } }, inp, subBtn, skipBtn), prevBox, pad);
  let pending = false; let Q = null, tQ = 0, qPause0 = 0, done = true, waiting = false, sel = -1, inactT = null, qEnd = 0, optRow = null, hinted = false, lastSeed = 0;
  // ---------- info bar ----------
  const vis = () => (cfg.__stats || ans('stats'));
  const drawBar = () => { clear(ibar); const s = vis(); const rts = st.log.filter((x) => x.ok).map((x) => x.rt); const avg = rts.length ? rts.reduce((a, b) => a + b, 0) / rts.length : null; const n = st.c + st.w + st.sk;
    const v = { time: byMin ? mmss(total - elapsed()) : cfg.perQ && !done ? mmss(qEnd - (st.paused ? st.pauseAt : performance.now())) : '—', el: mmss(elapsed()), q: hasN ? `${st.k}/${cfg.n}` : String(st.k), c: String(st.c), w: String(st.w), s: String(st.sk), acc: n ? Math.round((100 * st.c) / n) + '%' : '—', streak: String(st.streak), rt: avg != null ? fmt(avg / 1000, 2) + 's' : '—', lvl: AD ? LL(AD.levels[lvl]) : '' };
    for (const [k, lab] of STAT_DEF) { if (!s.includes(k) || (k === 'lvl' && !AD)) continue; ibar.appendChild(h('div.ib' + ({ c: '.g', w: '.r', time: '.a.keep', q: '.keep', acc: '.acc', streak: '.streak' }[k] || ''), { title: k === 'lvl' ? lvlWhy : '' }, h('i', LL(lab)), h('b', v[k]))); }
    ibar.appendChild(h('div.sp'));
    ibar.appendChild(h('div.ib.btns.keep', exam ? h('span.badge', L('EXAM', 'SINAV')) : null, api.practice ? h('span.badge.a', L('PRACTICE', 'PRATİK')) : null, h('button.tbtn', { title: L('Visible statistics', 'Görünen istatistikler'), onclick: statMenu }, '⚙'))); };
  const statMenu = (e) => { const cur = new Set(vis()); const box = h('div.ctx', { style: { left: e.clientX - 180 + 'px', top: e.clientY + 8 + 'px' } }, STAT_DEF.map(([k, lab]) => h('div' + (cur.has(k) ? '.on' : ''), { onclick: () => { if (cur.has(k)) cur.delete(k); else cur.add(k); setAns('stats', [...cur]); box.remove(); drawBar(); } }, (cur.has(k) ? '✓ ' : '  ') + LL(lab))), h('div' + (ans('grid') ? '.on' : ''), { onclick: () => { setAns('grid', !ans('grid')); box.remove(); drawGrid(); } }, (ans('grid') ? '✓ ' : '  ') + L('Question progress grid', 'Soru ilerleme ızgarası')));
    document.body.appendChild(box); setTimeout(() => window.addEventListener('pointerdown', function f(ev) { if (!box.contains(ev.target)) { box.remove(); window.removeEventListener('pointerdown', f); } }), 0); };
  const drawGrid = () => { clear(grid); if (!ans('grid') || !hasN || cfg.n > 300) return; for (let i = 1; i <= cfg.n; i++) { const e = st.log.find((x) => x.k === i); grid.appendChild(h('span' + (e ? (e.ok ? '.ok' : e.ok === null ? '.sk' : '.bad') : i === st.k ? '.cur' : ''), { title: String(i) })); } };
  // ---------- timers (pausable) ----------
  clock.every(100, () => { if (st.over || st.paused) return; if (byMin && elapsed() >= total) return end(); if (cfg.perQ && !done && performance.now() >= qEnd) { timeout(); return; } const t = ibar.querySelector('.ib.a b'); if (t) t.textContent = byMin ? mmss(total - elapsed()) : cfg.perQ && !done ? mmss(qEnd - performance.now()) : '—'; });
  const pauseToggle = () => { if (exam) return false; if (st.over) return false;
    if (!st.paused) { st.paused = true; st.pauseAt = performance.now(); stage.appendChild(h('div.paused-ov', L('PAUSED · Ctrl+P to resume', 'DURAKLATILDI · devam için Ctrl+P'))); }
    else { const d = performance.now() - st.pauseAt; st.pauseTot += d; qPause0 += d; qEnd += d; st.paused = false; stage.querySelector('.paused-ov')?.remove(); if (!done && Q && !Q.opts) inp.focus(); }
    return true; };
  const hint = () => { if (exam || cfg.__noHint || done || !Q) return false; const hn = Q.hint || Q.expl; if (!hn) { fb.className = 'qa-fb center'; fb.textContent = L('No hint for this question.', 'Bu soru için ipucu yok.'); return true; } hinted = true; clear(xbox); xbox.appendChild(h('div.panel', { style: { textAlign: 'left', maxWidth: '680px', margin: '8px auto' } }, h('div.note', L('Hint (this question is marked as hinted)', 'İpucu (bu soru ipuçlu olarak işaretlenir)')), typeof hn === 'string' ? hn : hn.cloneNode(true))); return true; };
  api.handlers = { pause: pauseToggle, hint, isQA: true };
  // ---------- resume snapshot ----------
  const snap = () => { if (exam || api.practice || st.over) return; store.set('resume.' + api.gameId, { cfg: Object.fromEntries(Object.entries(cfg).filter(([k]) => !k.startsWith('__'))), k: st.k, c: st.c, w: st.w, sk: st.sk, streak: st.streak, best: st.best, log: st.log.slice(-400), el: elapsed(), seed: lastSeed, lvl, t: Date.now() }); };
  api.snapshot = snap;
  // ---------- flow ----------
  // v1.8: only one transition per feedback state (Enter, Space, a click and a stale button can no longer double-advance)
  const advance = () => { if (!waiting || st.over) return; next(); };
  const next = () => {
    if (st.over) return; waiting = false; if (st.revAt) { st.pauseTot += performance.now() - st.revAt; st.revAt = 0; } if (hasN && st.k >= cfg.n) return end();
    if (AD) adapt();
    st.k++; lastSeed = R.state(); if (res && st.k === res.k && res.seed != null) { R.seed(res.seed); lastSeed = res.seed; }
    stage.classList.remove('qa-locked'); Q = gen(st.k); done = false; sel = -1; hinted = false; clear(qbox); clear(xbox); clear(abox); fb.textContent = ''; fb.className = 'qa-fb center';
    qbox.appendChild(typeof Q.q === 'string' ? h(Q.big === false ? 'div.q-txt' : 'div.q-big', Q.q) : Q.q);
    if (Q.opts) { optRow = h('div.opts', { style: { margin: '18px auto' } }, Q.opts.map((op, i) => h('div.opt', { onclick: () => choose(i) }, h('span.k', optKey(Q, i)), Q.optFmt ? Q.optFmt(op) : String(op))));
      abox.appendChild(optRow); legend.replaceChildren(L('Keys: ', 'Tuşlar: '), ...Q.opts.map((_, i) => h('span.kbd', optKey(Q, i))), mode === 'instant' ? L(' submit at once', ' anında gönderir') : L(' select · Enter submit', ' seçer · Enter gönderir'), ' · ', h('span.kbd', 'Esc'), L(' skip', ' geç'), exam ? '' : ' · Ctrl+H ' + L('hint', 'ipucu') + ' · Ctrl+P ' + L('pause', 'duraklat'));
      document.activeElement?.blur?.(); }
    else { abox.appendChild(inRow); if (inRow.classList.contains('qa-review')) { inp.value = ''; prevBox.update && prevBox.update(); if (pad) { stage.insertBefore(fb, legend); stage.insertBefore(xbox, legend); const ent = pad.querySelector('.ent'); if (ent) ent.textContent = '↵'; } } inp.readOnly = false; inRow.classList.remove('qa-review'); if (!pad) inp.inputMode = Q.mode === 'text' ? 'text' : 'decimal'; if (ans('autoFocus')) setTimeout(() => { if (!done && !st.paused) inp.focus(); }, 0);
      legend.replaceChildren(h('span.kbd', 'Enter'), L(' submit', ' gönder'), ' · ', h('span.kbd', 'Esc'), L(' skip', ' geç'), mode === 'inact' ? L(` · auto-submit after ${ans('inact')} ms pause`, ` · ${ans('inact')} ms duraksamada otomatik gönder`) : '', mode === 'fixed' && Q.len ? L(` · auto-submit at ${Q.len} characters`, ` · ${Q.len} karakterde otomatik gönder`) : '', exam ? '' : ' · Ctrl+H ' + L('hint', 'ipucu') + ' · Ctrl+P ' + L('pause', 'duraklat')); }
    tQ = performance.now(); qPause0 = 0; if (cfg.perQ) qEnd = tQ + cfg.perQ * 1000; drawBar(); drawGrid(); snap();
    if (!Q.opts && inp.value) { if (pending) { pending = false; submit(); } else inp.dispatchEvent(new Event('input')); } pending = false;
  };
  const choose = (i) => { if (done || st.paused || !Q.opts) return; if (mode === 'instant' || sel === i) return submit(i); sel = i; [...optRow.children].forEach((b, j) => b.classList.toggle('sel', j === i)); };
  const submit = (i) => {
    if (done || st.paused || waiting || st.over) return;
    if (byMin && elapsed() >= total) return end(); // deadline rule: input at or after the deadline is not scored
    if (cfg.perQ && performance.now() >= qEnd) return timeout();
    let ok, given;
    if (Q.opts) { if (i == null) i = sel; if (i == null || i < 0) return; const op = Q.opts[i]; ok = Q.check ? Q.check(op) : op === Q.a; given = Q.optFmt ? Q.optFmt(op) : String(op);
      [...optRow.children].forEach((b, j) => { const right = Q.check ? Q.check(Q.opts[j]) : Q.opts[j] === Q.a; if (right && showCorrect) b.classList.add('right'); else if (j === i && !right) b.classList.add('wrong'); }); }
    else { const v = inp.value; if (!v.trim()) return;
      // v1.8: incomplete or wrong-form input is never scored (lone sign, trailing separator, half fraction; game-specific form rules)
      if (Q.mode !== 'text' && /^\s*[-−+]\s*$|[.,/]\s*$/.test(v)) { fb.className = 'qa-fb center warn'; fb.textContent = L('Incomplete entry: finish the number first.', 'Eksik giriş: önce sayıyı tamamla.'); return; }
      if (Q.validate) { const m = Q.validate(v); if (m) { fb.className = 'qa-fb center warn'; fb.textContent = m; return; } }
      if (!Q.check && !Number.isFinite(parseNum(v))) { fb.className = 'qa-fb center bad'; fb.textContent = L('Not a number. Use 12, -3.5, 3,5, 3/8, 25% or 1.2e3.', 'Sayı değil. 12, -3.5, 3,5, 3/8, %25 ya da 1.2e3 yaz.'); return; }
      given = v; ok = Q.check ? Q.check(v) : Math.abs(parseNum(v) - Q.a) <= (Q.tol ?? 1e-6) * Math.max(1, Math.abs(Q.a)); if (ans('autoClear')) { inp.value = ''; prevBox.update(); } }
    fin(ok, given);
  };
  const skip = () => { if (done || st.paused || st.over) return; if (!ans('skipKey') && !cfg.__forceSkip) return; fin(null, ''); };
  const timeout = () => { if (done) return; fin(null, '', true); };
  const fin = (ok, given, tmo) => {
    done = true; clearTimeout(inactT); stage.classList.add('qa-locked'); const rt = performance.now() - tQ - qPause0;
    if (ok === null) { st.sk++; st.streak = 0; } else if (ok) { st.c++; st.streak++; st.best = Math.max(st.best, st.streak); } else { st.w++; st.streak = 0; }
    const ansTxt = Q.fmt ? Q.fmt(Q.a) : String(Q.a);
    st.log.push({ k: st.k, txt: Q.txt || (typeof Q.q === 'string' ? Q.q : Q.q?.textContent || '…'), ans: ansTxt, given, ok, rt, hint: hinted || undefined, lvl: AD ? lvl : undefined, tmo: tmo || undefined, q: Q });
    beep(!!ok);
    if (!ok && api.mistake) api.mistake(Q.txt || (typeof Q.q === 'string' ? Q.q : Q.q?.textContent || '…'), ansTxt, given === '' ? '—' : given, { rt, topic: Q.topic, rule: Q.rule, expl: Q.expl ? Q.expl.textContent : '', lvl: AD ? LL(AD.levels[lvl]) : cfg.preset, hint: hinted });
    drawBar(); drawGrid();
    fb.className = 'qa-fb center ' + (ok ? 'good' : 'bad');
    fb.textContent = ok ? '✓ ' + L('Correct', 'Doğru') : (ok === null ? (tmo ? L('Time up. ', 'Süre doldu. ') : L('Skipped. ', 'Geçildi. ')) : '✗ ') + (showCorrect ? L('Answer: ', 'Cevap: ') + ansTxt : '');
    const explain = (!ok && explainWrong && Q.expl) || (ok && o.alwaysExplain && Q.expl && !exam);
    if (explain) { clear(xbox); xbox.appendChild(h('div.panel', { style: { textAlign: 'left', maxWidth: '720px', margin: '8px auto' } }, Q.expl)); }
    // v1.7.2: a wrong / skipped / timed-out answer always stays on screen with its solution until the user presses Next;
    // the clock is frozen while the solution is being read (not in exam mode, which keeps its strict pacing)
    const review = ok !== true && !exam;
    if (review && !Q.opts) { // compact comparison first: what I typed vs the answer, then the method (if any)
      const gv = parseNum(given); const dv = Number.isFinite(gv) && Number.isFinite(+Q.a) ? Math.abs(gv - Q.a) : NaN; const p10 = Number.isFinite(dv) && dv > 0 && [1, 10, 100, 1000].includes(Math.round(dv * 1e6) / 1e6) && ok === false;
      const cmp = h('div.panel.sol.qa-cmp', h('div.qa-cmp-row', h('span', h('i', L('Your answer', 'Senin cevabın')), h('b.bad', given === '' || given == null ? (tmo ? L('time up', 'süre doldu') : L('skipped', 'geçildi')) : String(given))), h('span', h('i', L('Correct answer', 'Doğru cevap')), h('b.good', ansTxt))),
        p10 ? h('div.note', L(`Possible cause (a guess): off by ${fmt(dv, 0)} — check the carry or place value.`, `Olası neden (tahmin): ${fmt(dv, 0)} fark var — eldeyi ya da basamak değerini kontrol et.`)) : null);
      xbox.prepend(cmp); }
    if (review) st.revAt = performance.now();
    const wait = review || explain || !autoAdv || fbMs === 'wait' || mode === 'manual';
    if (wait) { waiting = true; const nb = h('button.btn.pri.qa-next', { onclick: () => advance() }, L('Next', 'Sonraki') + ' ↵'); xbox.appendChild(h('div.center', nb));
      // feedback state: the answer box shows what was submitted (read-only), Submit/Skip disappear, the legend names only Next
      if (!Q.opts) { inp.blur(); inp.value = given == null ? '' : String(given); inp.readOnly = true; inRow.classList.add('qa-review'); prevBox.update && prevBox.update();
        if (pad) { stage.insertBefore(fb, abox); stage.insertBefore(xbox, abox); const ent = pad.querySelector('.ent'); if (ent) ent.textContent = L('Next ↵', 'Sonraki ↵'); } }
      legend.replaceChildren(h('span.kbd', 'Enter'), ' / ', h('span.kbd', L('Space', 'Boşluk')), L(' next question', ' sonraki soru'));
      setTimeout(() => { if (waiting && document.activeElement !== nb && !document.querySelector('.dlg')) nb.focus({ preventScroll: true }); }, 0); }
    else if (!fbMs) next(); else clock.after(fbMs, () => { if (!waiting) next(); });
  };
  // ---------- keys (one handler; ignores held-key repeats) ----------
  const onKey = (e) => {
    if (st.over || !stage.isConnected) return; if (document.querySelector('.dlg,.pal,.modal')) return; if (e.ctrlKey || e.metaKey || e.altKey) return;
    const inField = e.target === inp; const other = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !inField; if (other) return;
    if (st.paused) return;
    const enter = e.key === 'Enter' || e.code === 'NumpadEnter';
    if (waiting) { if (enter || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) advance(); } return; }
    if (e.repeat) { if (!inField) e.preventDefault(); return; }
    if (e.key === 'Escape') { e.preventDefault(); skip(); return; }
    if (Q && Q.opts) { const up = e.key.length === 1 ? e.key.toUpperCase() : e.key; let i = Q.opts.findIndex((_, j) => optKey(Q, j).toUpperCase() === up); if (i < 0 && Q.alias && Q.alias[up] != null) i = Q.alias[up]; if (i < 0 && /^[1-9]$/.test(e.key)) i = +e.key - 1; if (i < 0 && e.code?.startsWith('Numpad') && /^Numpad[1-9]$/.test(e.code)) i = +e.code.slice(-1) - 1;
      if (i >= 0 && i < Q.opts.length) { e.preventDefault(); choose(i); return; }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(Q.opts.length - 1, sel + 1); [...optRow.children].forEach((b, j) => b.classList.toggle('sel', j === sel)); return; }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); [...optRow.children].forEach((b, j) => b.classList.toggle('sel', j === sel)); return; }
      if (enter) { e.preventDefault(); submit(); } return; }
    if (enter) { e.preventDefault(); if (done && !waiting && inp.value.trim()) pending = true; else submit(); return; }
    if (!inField && !done && /^[\d.,\-/%]$/.test(e.key)) { inp.focus(); } // typing anywhere goes to the answer field
  };
  window.addEventListener('keydown', onKey, true); clock.keys.push(onKey);
  const origKill = clock.kill.bind(clock); clock.kill = () => { window.removeEventListener('keydown', onKey, true); origKill(); };
  inp.addEventListener('input', () => { if (done || st.paused) return; clearTimeout(inactT); const v = inp.value;
    if (mode === 'fixed' && Q.len && /^\d+$/.test(v) && v.length >= Q.len) { submit(); return; }
    if (mode === 'inact' && completeNum(v)) inactT = setTimeout(() => { if (!done && inp.value === v) submit(); }, ans('inact')); });
  // ---------- adaptive difficulty ----------
  function adapt() { const win = st.log.filter((x) => x.lvl === lvl && x.ok !== undefined).slice(-10); if (win.length < 10) return; const acc = win.filter((x) => x.ok).length / win.length; const med = rtStats(win.filter((x) => x.ok).map((x) => x.rt))?.median;
    const tgt = AD.rt ? AD.rt(lvl) : null; let nl = lvl;
    if (acc >= 0.9 && (tgt == null || (med != null && med <= tgt)) && lvl < AD.levels.length - 1) { nl = lvl + 1; lvlWhy = L(`Up: last 10 at this level ${Math.round(acc * 100)}% correct${tgt ? `, median ${fmt(med / 1000, 1)}s ≤ ${fmt(tgt / 1000, 0)}s` : ''}.`, `Yukarı: bu seviyede son 10 soru %${Math.round(acc * 100)} doğru${tgt ? `, medyan ${fmt(med / 1000, 1)} sn ≤ ${fmt(tgt / 1000, 0)} sn` : ''}.`); }
    else if (acc <= 0.6 && lvl > 0) { nl = lvl - 1; lvlWhy = L(`Down: last 10 at this level only ${Math.round(acc * 100)}% correct.`, `Aşağı: bu seviyede son 10 soru sadece %${Math.round(acc * 100)} doğru.`); }
    if (nl !== lvl) { lvl = nl; AD.set(lvl); st.log.forEach((x) => { if (x.lvl === lvl) x.lvl = -1; }); fb.textContent = '⇅ ' + LL(AD.levels[lvl]) + ' — ' + lvlWhy; } }
  // ---------- end ----------
  function end() {
    if (st.over) return; st.over = true; clearTimeout(inactT); store.set('resume.' + api.gameId, null);
    const mins = elapsed() / 60000; const { c, w, sk, log } = st;
    const sc = o.score ? o.score({ c, w, sk, mins, log }) : Math.round((c / Math.max(mins, 0.05)) * 10) / 10;
    const rts = log.filter((x) => x.ok).map((x) => x.rt); const rs = rtStats(rts) || { n: 0 };
    const trials = log.map((x) => ({ k: x.k, q: String(x.txt).slice(0, 140), a: String(x.ans).slice(0, 40), y: String(x.given ?? '').slice(0, 40), ok: x.ok, rt: Math.round(x.rt), h: x.hint ? 1 : undefined, l: x.lvl, t: x.q?.topic ? String(typeof x.q.topic === 'string' ? x.q.topic : LL(x.q.topic)).slice(0, 30) : undefined }));
    api.finish({ score: sc, acc: c + w + sk ? c / (c + w + sk) : undefined, rt: rs.n ? rs.median : undefined, trials, tag: AD ? L('Adaptive', 'Uyarlanır') : exam ? L('Exam', 'Sınav') : undefined, meta: { qa: 1, mins, best: st.best, adaptive: !!AD, endLvl: AD ? lvl : undefined },
      summary: h('div', h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Correct', 'Doğru'), String(c), 'g'), stat(L('Wrong', 'Yanlış'), String(w), 'r'), stat(L('Skipped', 'Geçilen'), String(sk)), stat(L('Accuracy', 'İsabet'), c + w + sk ? Math.round((100 * c) / (c + w + sk)) + '%' : '–'), stat(L('Correct / min', 'Doğru / dk'), fmt(c / Math.max(mins, 0.05), 1)), stat(L('Best streak', 'En iyi seri'), String(st.best))),
        rs.n ? h('div', { style: { margin: '6px 0' } }, h('div.dimc', { style: { fontSize: '11px' } }, L('Response time on correct answers', 'Doğru cevaplarda tepki süresi')), rtRow(rts)) : null,
        AD ? h('div.note.center', L(`Adaptive session: finished at ${LL(AD.levels[lvl])}. Scores are kept apart from fixed-difficulty benchmarks.`, `Uyarlanır oturum: ${LL(AD.levels[lvl])} seviyesinde bitti. Skorlar sabit zorluk ölçümlerinden ayrı tutulur.`)) : null,
        slowest(log), o.summary ? o.summary(log) : null,
        h('details.fold', h('summary', L('Review all questions', 'Tüm soruları incele')), h('div', table(['#', L('Question', 'Soru'), L('Answer', 'Cevap'), L('You', 'Sen'), 'RT'], log.map((x) => [String(x.k), x.txt, x.ans, h('span' + (x.ok ? '.good' : '.bad'), x.given === '' ? '—' : String(x.given) + (x.hint ? ' (H)' : '')), fmt(x.rt / 1000, 2) + 's']), 'nums')))) });
  }
  if (byMin && res) {} // remaining time is restored through el0
  next();
  return { submit, skip, next, state: st, input: inp };
}
function slowest(log) { const ok = log.filter((x) => x.ok); if (ok.length < 4) return null; const med = rtStats(ok.map((x) => x.rt))?.median || 0; const sl = ok.filter((x) => x.rt > 1.5 * med).sort((a, b) => b.rt - a.rt).slice(0, 5); if (!sl.length) return null;
  return h('details.fold', h('summary', L(`Correct but slow (${sl.length})`, `Doğru ama yavaş (${sl.length})`)), h('div', table(['#', L('Question', 'Soru'), L('Answer', 'Cevap'), 'RT'], sl.map((x) => [String(x.k), x.txt, x.ans, fmt(x.rt / 1000, 2) + 's'])))); }
// on-screen keypad for touch screens (Z Fold cover/inner) or when enabled in settings
export function keypad(inp, submit) {
  const touch = window.matchMedia && window.matchMedia('(pointer:coarse)').matches; const k = ans('keypad'); if (k === 'off' || (!touch && k !== 'on' && !store.get('keypad', false))) return null;
  inp.setAttribute('inputmode', 'none'); const put = (key) => { if (key === '⌫') inp.value = inp.value.slice(0, -1); else if (key === '↵') return submit(); else if (key === '±') inp.value = inp.value.startsWith('-') ? inp.value.slice(1) : '-' + inp.value; else inp.value += key; inp.dispatchEvent(new Event('input')); inp.focus(); };
  return h('div.numpad', ['7', '8', '9', '⌫', '4', '5', '6', '/', '1', '2', '3', '±', '0', '.', '%', '↵'].map((key) => h('button' + (key === '↵' ? '.ent' : ''), { onpointerdown: (e) => { e.preventDefault(); put(key); } }, key)));
}
