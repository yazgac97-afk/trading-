/* ===== Universal answer engine v3 =====
   ANS.normalize  — turns any accepted input format into the canonical string the stored checkers understand
                    (decimal comma/dot, unicode minus, unicode fractions, ratios, percentages, spaces)
   ANS.complete   — is the current input a finished answer? (never consults the hidden correct answer)
   ANS.bind       — wires one answer field: Enter / Numpad Enter, optional fixed-length and inactivity submission,
                    single-submission lock, stale-timer protection, pending indicator
   PROG           — progression settings (global defaults + per-assessment overrides) and their compatibility rules */
(function (G) {
  'use strict';
  const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const SS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const A = G.ANS = {};
  const UF = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6', '⅐': '1/7', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅑': '1/9', '⅒': '1/10' };
  A.sep = () => LS('oa3.decsep', 'auto'); // auto | dot | comma
  // canonical form; spec = the question's checker spec (k: num | prob | time | str)
  A.normalize = (raw, spec) => {
    let s = String(raw == null ? '' : raw).replace(/[\u2212\u2013\u2014]/g, '-').replace(/\u00a0/g, ' ').trim();
    if (!spec || spec.k === 'str') return s;
    if (spec.k === 'time') return s.replace(/\s+/g, '');
    s = s.replace(/(\d)\s*([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅐⅛⅜⅝⅞⅑⅒])/g, (m, d, f) => d + ' ' + UF[f]).replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅐⅛⅜⅝⅞⅑⅒]/g, f => UF[f]);
    s = s.replace(/^\+/, '').replace(/\s*%$/, '%').replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ');
    // decimal separator
    const sep = A.sep(); const hasDot = s.includes('.'), hasComma = s.includes(',');
    if (hasComma) {
      if (hasDot) { if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); }
      else if (sep === 'comma') s = s.replace(',', '.');
      else if (sep === 'dot') s = s.replace(/,/g, '');
      else { // auto: 1,234 / 12,345,678 are thousands only when the interface is English; otherwise a comma is a decimal mark
        const thousands = /^-?\d{1,3}(,\d{3})+$/.test(s) && G.LANG && G.LANG.ui !== 'tr';
        s = thousands ? s.replace(/,/g, '') : (s.split(',').length === 2 ? s.replace(',', '.') : s);
      }
    }
    // ratio a:b → a/b (value-equivalent) for numeric answers
    const r = s.match(/^(-?\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)$/); if (r) s = r[1] + '/' + r[2];
    s = s.replace(/^(-?)\./, '$10.');
    return s;
  };
  // structural completeness only — used by inactivity/fixed-length submission
  A.complete = (raw, spec) => {
    const s = A.normalize(raw, spec); if (!s) return false;
    if (!spec || spec.k === 'str') return s.length > 0;
    if (spec.k === 'time') return /^\d{1,2}:\d{2}$/.test(s) || /^\d{3,4}$/.test(s);
    if (/[-+.,/:eE ]$/.test(s) || s === '-' || s === '%') return false;
    if (/\/0+$/.test(s)) return false;
    return G.U.parseNum(s) != null;
  };
  // explicit expressions (only when a question declares allowExpr) — safe shunting-yard, + - * / ( )
  A.evalExpr = s => { const tk = String(s).replace(/×/g, '*').replace(/÷/g, '/').match(/\d+(?:\.\d+)?|[-+*/()]/g); if (!tk || tk.join('') !== String(s).replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/')) return null;
    const out = [], ops = [], pr = { '+': 1, '-': 1, '*': 2, '/': 2 }; let prev = null;
    for (const t of tk) { if (/\d/.test(t)) out.push(+t); else if (t === '(') ops.push(t); else if (t === ')') { while (ops.length && ops[ops.length - 1] !== '(') out.push(ops.pop()); if (!ops.length) return null; ops.pop(); } else { if (t === '-' && (prev == null || /[-+*/(]/.test(prev))) { out.push(0); } while (ops.length && pr[ops[ops.length - 1]] >= pr[t]) out.push(ops.pop()); ops.push(t); } prev = t; }
    while (ops.length) { const o = ops.pop(); if (o === '(') return null; out.push(o); }
    const st = []; for (const x of out) { if (typeof x === 'number') st.push(x); else { const b = st.pop(), a = st.pop(); if (a == null || b == null) return null; if (x === '/' && b === 0) return null; st.push(x === '+' ? a + b : x === '-' ? a - b : x === '*' ? a * b : a / b); } } return st.length === 1 && isFinite(st[0]) ? st[0] : null; };
  // check through the question's stored checker, after normalisation
  A.check = (q, raw) => { const spec = q.chk || (q.check && q.check.spec); let s = A.normalize(raw, spec); if (q.allowExpr && /[-+*/×÷()]/.test(s.slice(1))) { const v = A.evalExpr(s); if (v != null) s = String(v); } return !!G.QB.checker(q)(s); };
  // short format instruction shown beside the field
  A.formatHint = q => { const T = G.LANG && G.LANG.ui === 'tr'; const sp = q.chk || {}; if (q.formatHint) return G.L(q.formatHint);
    if (sp.k === 'time') return 'HH:MM';
    if (sp.k === 'str') return T ? 'metin' : 'text';
    if (sp.k === 'prob') return T ? 'kesir (3/8) veya ondalık' : 'fraction (3/8) or decimal';
    if (sp.k === 'num') { if (sp.fracOnly) return T ? 'sadeleştirilmiş kesir' : 'simplified fraction'; if (sp.dp != null) return (T ? 'ondalık, ' : 'decimal, ') + sp.dp + (T ? ' basamak' : ' d.p.'); return Number.isInteger(sp.t) ? (T ? 'tam sayı' : 'integer') : (T ? 'sayı / kesir' : 'number / fraction'); }
    return ''; };
  // ---- one answer field. returns { cancel(), lock(), unlock(), setQuestion(q) }
  A.bind = (inp, o) => {
    let locked = false, timer = null, token = 0, q = o.q; const bar = o.indicator || null;
    const p = () => o.prog || PROG.get();
    const clear = () => { if (timer) { clearTimeout(timer); timer = null; } if (bar) { bar.classList.remove('run'); bar.style.animationDuration = ''; } };
    const fire = (how, e) => { if (locked) return; const v = inp.value; if (!String(v).trim()) { inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); return; } clear(); locked = true; o.onSubmit(v, e, how); };
    const onKey = e => {
      if (e.isComposing || e.keyCode === 229) return;
      const enter = e.key === 'Enter' || e.code === 'NumpadEnter';
      if (enter && !e.shiftKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; fire('enter', e); }
    };
    const onInput = () => {
      if (locked) return; clear(); const pr = p(); const spec = q.chk; const myTok = ++token;
      const v = inp.value; inp.classList.toggle('bad-fmt', !!v && /[^0-9.,\-/%:\s½⅓⅔¼¾eE+a-zA-ZçğıöşüÇĞİÖŞÜ()*×÷]/.test(v));
      if (pr.fixedLen && q.inputLen && v.replace(/[^0-9]/g, '').length >= q.inputLen && A.complete(v, spec)) { fire('fixed'); return; }
      if (pr.inactivity && o.autoOK !== false && spec && spec.k !== 'str' && A.complete(v, spec)) {
        if (bar) { bar.style.animationDuration = pr.inactivity + 'ms'; bar.classList.remove('run'); void bar.offsetWidth; bar.classList.add('run'); }
        timer = setTimeout(() => { if (myTok !== token || locked) return; if (A.complete(inp.value, q.chk)) fire('inactivity'); }, pr.inactivity);
      }
    };
    inp.addEventListener('keydown', onKey); inp.addEventListener('input', onInput);
    return {
      cancel: () => { clear(); token++; },
      lock: () => { clear(); locked = true; token++; },
      unlock: () => { locked = false; },
      setQuestion: nq => { clear(); token++; q = nq; locked = false; },
      fire,
      destroy: () => { clear(); token++; inp.removeEventListener('keydown', onKey); inp.removeEventListener('input', onInput); },
    };
  };
  // ---- tiny feedback sounds (optional; WebAudio, no files)
  let ac = null; A.beep = ok => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = ok ? 880 : 220; g.gain.value = 0.04; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (ok ? 0.06 : 0.12)); } catch (e) { } };

  // ================= progression settings =================
  const PROG = G.PROG = {};
  PROG.DEF = { instantChoice: true, autoAdvance: true, autoClear: true, autoFocus: true, fixedLen: true, inactivity: 0, feedback: 'mode', feedbackMs: 'wait', waitWrong: true, showCorrect: true, explainWrong: true, skip: 'allowed', sound: false, transition: 0, layout: 'auto', timerStyle: 'digital', navAutoAdvance: false, keypad: 'auto' };
  PROG.INACT = [0, 250, 300, 500, 750, 1000, 1500, 2000];
  PROG.FBMS = [0, 100, 250, 500, 1000, 2000, 'wait'];
  PROG.get = aid => Object.assign({}, PROG.DEF, LS('oa3.prog', {}), aid ? LS('oa3.prog.' + aid, {}) : {});
  PROG.setGlobal = patch => SS('oa3.prog', Object.assign(LS('oa3.prog', {}), patch));
  PROG.setFor = (aid, patch) => SS('oa3.prog.' + aid, Object.assign(LS('oa3.prog.' + aid, {}), patch));
  PROG.clearFor = aid => { try { localStorage.removeItem('oa3.prog.' + aid); } catch (e) { } };
  PROG.overrides = aid => LS('oa3.prog.' + aid, {});
  // effective settings for one run. Reference mode locks the standardised rules: no feedback, no hints,
  // no inactivity auto-submit (only explicit Enter / key choice), skip allowed only if the test's navigation permits.
  PROG.effective = (aid, cfg, engine) => {
    const p = PROG.get(aid); const tm = cfg.tmode; const ref = tm === 'reference';
    const e = Object.assign({}, p);
    e.feedbackOn = ref ? false : (p.feedback === 'mode' ? (tm === 'coach' || tm === 'adaptive' || cfg.feedback === 'immediate') : p.feedback === 'on');
    if (ref) { e.inactivity = 0; e.hints = false; e.showCorrect = false; e.explainWrong = false; }
    else e.hints = tm === 'coach' || tm === 'adaptive' || !!cfg.hintsAllowed;
    if (tm === 'coach' && p.feedbackMs !== 'wait' && LS('oa3.prog', {}).feedbackMs == null && !LS('oa3.prog.' + aid, {}).feedbackMs) e.feedbackMs = 'wait';
    e.layout = p.layout === 'auto' ? (ref ? 'exam' : tm === 'coach' ? 'coach' : 'standard') : p.layout;
    e.skipOK = p.skip !== 'never' && (!ref || cfg.allowSkip !== false);
    e.autoOK = !ref && engine !== 'nav';
    return e;
  };
  // compatibility matrix: which options each engine supports (shown in Settings and the lobby; unsupported options are hidden)
  PROG.MATRIX = {
    linear: { enter: 1, instant: 1, fixed: 1, inactivity: 1, autoAdvance: 1, feedback: 1, skip: 1, hints: 1, flag: 0, layouts: 1, timer: 1, keypad: 1 },
    nav: { enter: 0, instant: 1, fixed: 0, inactivity: 0, autoAdvance: 1, feedback: 0, skip: 1, hints: 0, flag: 1, layouts: 1, timer: 1, keypad: 0 },
    abc: { enter: 1, instant: 1, fixed: 1, inactivity: 1, autoAdvance: 1, feedback: 1, skip: 0, hints: 0, flag: 0, layouts: 1, timer: 1, keypad: 1 },
    multi: { enter: 0, instant: 1, fixed: 0, inactivity: 0, autoAdvance: 0, feedback: 0, skip: 0, hints: 0, flag: 0, layouts: 0, timer: 1, keypad: 0 },
    shape: { enter: 0, instant: 1, fixed: 0, inactivity: 0, autoAdvance: 1, feedback: 1, skip: 0, hints: 0, flag: 0, layouts: 0, timer: 1, keypad: 0 },
  };
})(window);
