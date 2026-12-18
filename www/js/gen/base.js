/* ===== Question generator registry + helpers ===== */
(function (G) {
  'use strict';
  const U = G.U;
  const GEN = {};          // name -> () => question
  const META = {};         // name -> topic label
  G.GEN = GEN; G.GENMETA = META;

  // define a generator. fn must return a question object (see make* helpers)
  G.defGen = (name, topic, fn) => { META[name] = topic; GEN[name] = () => { const q = fn(); q.gen = name; q.topic = q.topic || topic; return q; }; };

  // multiple choice from explicit list of option strings (html allowed)
  G.mcq = (q, correctStr, wrongStrs, n = 5, extra = {}) => {
    const { options, answer } = U.optsFromList(String(correctStr), wrongStrs.map(String), n);
    return Object.assign({ kind: 'mcq', q, options, answer }, extra);
  };
  // multiple choice with numeric distractors from generator function
  G.mcqNum = (q, correct, wrongFn, n = 5, fmt = x => String(x), extra = {}) => {
    const { options, answer } = U.numOptions(correct, n, wrongFn, fmt);
    return Object.assign({ kind: 'mcq', q, options, answer }, extra);
  };
  // fixed order options (e.g. X>Y, X=Y, X<Y or intervals), answer index
  G.mcqFixed = (q, options, answer, extra = {}) => Object.assign({ kind: 'mcq', q, options, answer, fixed: true }, extra);
  // typed answer
  G.typed = (q, check, answerText, extra = {}) => Object.assign({ kind: 'typed', q, check, answerText: String(answerText) }, extra);

  // interval options helper: builds k contiguous intervals around value v with step
  G.intervals = (v, step, k = 4, dp = 2, sym = 'p') => {
    let lo = Math.floor(v / step) * step; // interval containing v
    if (Math.abs(v / step - Math.round(v / step)) < 1e-9) { lo = v - step / 2; dp += 1; } // keep v away from a boundary
    const pos = U.ri(0, k - 1); let start = U.round(lo - pos * step, 6);
    if (start < 0) start = 0;
    const opts = []; let ans = -1;
    for (let i = 0; i < k; i++) {
      const a = U.round(start + i * step, 6), b = U.round(a + step, 6);
      const A = a.toFixed(dp), B = b.toFixed(dp);
      let s;
      if (i === 0 && a > 0) s = `$${sym} < ${B}$`; else if (i === k - 1) s = `$${sym} \\geq ${A}$`; else s = `$${A} \\leq ${sym} < ${B}$`;
      if (i === 0 && a === 0) s = `$${sym} < ${B}$`;
      const inside = (i === 0 ? v < b : i === k - 1 ? v >= a : v >= a && v < b);
      if (inside && ans < 0) ans = i; opts.push(s);
    }
    return { options: opts, answer: ans };
  };
  G.cmpXY = (x, y, eps = 1e-9) => (Math.abs(x - y) <= eps ? 1 : x > y ? 0 : 2); // index in [X>Y, X=Y, X<Y]
  G.XY3 = ['$X > Y$', '$X = Y$', '$X < Y$'];
  G.fracTex = (n, d) => U.fr(n, d).tex();
})(window);
