/* ===== Parameterised numerical drills (Maven customisation, adaptive mental maths, library drills) =====
   Every drill question is typed, exact, validated by QB like any other generator. */
(function (G) {
  'use strict';
  const U = G.U; const D = G.DRILL = {};
  const rd = d => d <= 1 ? U.ri(2, 9) : U.ri(10 ** (d - 1), 10 ** d - 1);
  const T = (expr, v, sol, extra = {}) => G.typed(`<span class="bigeq">$${expr} = ?$</span>`, U.chkNum(v), String(v), Object.assign({ sol, eq: true }, extra));
  const fmt = v => String(U.round(v, 6));
  const triv = (a, b, ex) => ex && (a === 0 || b === 0 || a === 1 || b === 1 || a % 10 === 0 || b % 10 === 0);
  // cfg: {ops:[...], da, db, neg, dec, exact, ex (exclude trivial), lo, hi}
  D.DEF = { ops: ['+', '-', '×', '÷'], da: 2, db: 2, neg: false, dec: 0, exact: true, ex: true };
  D.make = (cfg = {}) => {
    const c = Object.assign({}, D.DEF, cfg); const op = U.pick(c.ops);
    for (let g = 0; g < 40; g++) {
      let a = rd(c.da), b = rd(c.db);
      if (triv(a, b, c.ex)) continue;
      if (c.neg && U.chance(.35)) a = -a; if (c.neg && U.chance(.25)) b = -b;
      const sc = c.dec ? 10 ** c.dec : 1; const A = c.dec && U.chance(.7) ? a / sc : a, B = b;
      const shownB = B < 0 ? `(${B})` : B;
      if (op === '+') return T(`${fmt(A)} + ${shownB}`, U.round(A + B, 6), `$${fmt(A)} + ${shownB} = ${fmt(A + B)}$`, { diff: c.da + c.db - 1 });
      if (op === '-') return T(`${fmt(A)} - ${shownB}`, U.round(A - B, 6), `$${fmt(A)} - ${shownB} = ${fmt(A - B)}$`, { diff: c.da + c.db - 1 });
      if (op === '×') return T(`${fmt(A)} \\times ${shownB}`, U.round(A * B, 6), `$${fmt(A)}\\times${shownB} = ${fmt(A * B)}$. Split: $${fmt(A)}\\times${Math.floor(Math.abs(B) / 10) * 10 * Math.sign(B)} + ${fmt(A)}\\times${B % 10}$.`, { diff: c.da + c.db });
      if (op === '÷') { if (c.exact) { const q = a, p = q * b; return T(`${p} \\div ${shownB}`, q, `$${p} \\div ${shownB} = ${q}$ because $${q}\\times${shownB}=${p}$.`, { diff: c.da + c.db }); } const v = U.round(a / b, 2); return G.typed(`<span class="bigeq">$${a} \\div ${b} = ?$</span> <small>(2 dp)</small>`, U.chkNum(v, { tol: 0.005 }), v.toFixed(2), { sol: `$${a}/${b} \\approx ${v.toFixed(2)}$`, eq: true }); }
      if (op === '%') { const p = U.pick([5, 10, 12.5, 15, 20, 25, 30, 40, 45, 60, 75, 80]), base = U.ri(2, 60) * (p === 12.5 ? 8 : 20); const v = U.round(p * base / 100, 4); return T(`${p}\\%\\text{ of }${base}`, v, `$${p}\\%\\times${base} = ${base}\\times${p / 100} = ${v}$.`, { diff: 2 }); }
      if (op === 'frac') { const den = U.pick([2, 4, 5, 8, 16, 20, 25, 40]), num = U.ri(1, den - 1); if (U.gcd(num, den) !== 1) continue; const v = U.round(num / den, 6); return T(`\\tfrac{${num}}{${den}}\\text{ as a decimal}`, v, `$\\frac{${num}}{${den}} = ${v}$ (scale the denominator to a power of 10).`, { diff: 2 }); }
      if (op === 'miss') { const p = a * b; return G.typed(`<span class="bigeq">$${a} \\times \\square = ${p}$</span>`, U.chkNum(b), String(b), { sol: `$\\square = ${p}/${a} = ${b}$`, eq: true, diff: c.da + c.db }); }
      if (op === 'sq') { const n = U.ri(11, c.da >= 3 ? 199 : 99); return T(`${n}^2`, n * n, `$${n}^2 = (${n - n % 10}+${n % 10})^2 = ${(n - n % 10) ** 2} + 2\\cdot${n - n % 10}\\cdot${n % 10} + ${(n % 10) ** 2} = ${n * n}$`, { diff: 3 }); }
    }
    return T('7 \\times 8', 56, '$7\\times8=56$');
  };
  // presets requested for Maven training
  D.PRESETS = {
    dr_1x1: { l: '1×1 digit', c: { ops: ['×'], da: 1, db: 1, ex: true } }, dr_2x1: { l: '2×1 digit', c: { ops: ['×'], da: 2, db: 1 } }, dr_2x2: { l: '2×2 digit', c: { ops: ['×'], da: 2, db: 2 } }, dr_3x2: { l: '3×2 digit', c: { ops: ['×'], da: 3, db: 2 } }, dr_3x3: { l: '3×3 digit', c: { ops: ['×'], da: 3, db: 3 } },
    dr_add2: { l: '2-digit addition', c: { ops: ['+'], da: 2, db: 2 } }, dr_sub2: { l: '2-digit subtraction', c: { ops: ['-'], da: 2, db: 2, neg: true } }, dr_decmul: { l: 'Decimal multiplication', c: { ops: ['×'], da: 2, db: 1, dec: 1 } },
    dr_frac: { l: 'Fraction → decimal', c: { ops: ['frac'] } }, dr_pct: { l: 'Mental percentages', c: { ops: ['%'] } }, dr_miss: { l: 'Missing factor', c: { ops: ['miss'], da: 2, db: 1 } }, dr_sq: { l: 'Squares', c: { ops: ['sq'], da: 2 } },
    dr_div: { l: 'Exact division', c: { ops: ['÷'], da: 2, db: 1, exact: true } },
  };
  Object.entries(D.PRESETS).forEach(([k, p]) => G.defGen(k, 'Drill: ' + p.l, () => D.make(p.c)));
  // adaptive drill: difficulty 1..5 maps to digit counts
  D.adaptive = level => { const L = Math.max(1, Math.min(5, Math.round(level))); const map = [null, { ops: ['+', '-', '×'], da: 1, db: 1 }, { ops: ['+', '-', '×'], da: 2, db: 1 }, { ops: ['+', '-', '×', '÷'], da: 2, db: 2 }, { ops: ['×', '÷', 'miss', '%'], da: 3, db: 2, neg: true }, { ops: ['×', 'miss', 'sq'], da: 3, db: 3, neg: true, dec: 1 }]; const q = D.make(map[L]); q.diff = L; return q; };
  // custom: registers a generator for a user configuration and returns its name
  D.custom = cfg => { const id = 'drc_' + U.hash(JSON.stringify(cfg)); if (!G.GEN[id]) G.defGen(id, 'Custom drill', () => D.make(cfg)); return id; };

  // ---- technique drills used by the shortcut library
  const L = (name, topic, fn) => G.defGen(name, topic, fn);
  L('ld_x11', 'Multiply by 11', () => { const n = U.ri(12, 98); return T(`${n} \\times 11`, n * 11, `Write the digits apart and put their sum between: ${String(n)[0]}(${String(n)[0]}+${String(n)[1]})${String(n)[1]} → ${n * 11}.`); });
  L('ld_sq5', 'Square ending in 5', () => { const t = U.ri(1, 14); const n = 10 * t + 5; return T(`${n}^2`, n * n, `$${t}\\times${t + 1} = ${t * (t + 1)}$, append 25 → ${n * n}.`); });
  L('ld_near100', 'Multiply near 100', () => { const a = U.ri(88, 112), b = U.ri(88, 112); return T(`${a} \\times ${b}`, a * b, `Deviations ${a - 100} and ${b - 100}: $${a}+(${b - 100}) = ${a + b - 100}$ hundreds, plus $(${a - 100})(${b - 100}) = ${(a - 100) * (b - 100)}$ → ${a * b}.`); });
  L('ld_diffsq', 'Difference of squares', () => { const m = U.ri(3, 9) * 10, d = U.ri(1, 4); return T(`${m + d} \\times ${m - d}`, (m + d) * (m - d), `$(${m}+${d})(${m}-${d}) = ${m}^2-${d}^2 = ${m * m}-${d * d} = ${(m + d) * (m - d)}$.`); });
  L('ld_x25', 'Multiply by 25', () => { const n = U.ri(12, 96) * (U.chance(.5) ? 4 : 1) + 0; return T(`${n} \\times 25`, n * 25, `$${n}\\times25 = ${n}\\times100/4 = ${n * 100}/4 = ${n * 25}$.`); });
  L('ld_div5', 'Divide by 5', () => { const n = U.ri(21, 999) * 5; return T(`${n} \\div 5`, n / 5, `Double then divide by 10: $${n}\\times2 = ${n * 2}$, $/10 = ${n / 5}$.`); });
  L('ld_compl', 'Subtract from a power of 10', () => { const p = U.pick([100, 1000, 10000]); const n = U.ri(p / 10 + 1, p - 1); return T(`${p} - ${n}`, p - n, `Each digit to 9, the last to 10: ${p} − ${n} = ${p - n}.`); });
  L('ld_pctswap', 'Percentage swap', () => { const a = U.pick([4, 8, 12, 16, 18, 24, 36, 44, 48, 64, 72]), b = U.pick([25, 50, 75, 20, 5]); return T(`${a}\\%\\text{ of }${b}`, a * b / 100, `$${a}\\%$ of $${b}$ = $${b}\\%$ of $${a}$ = ${a * b / 100}.`); });
  L('ld_cube', 'Cubes 1–15', () => { const n = U.ri(2, 15); return T(`${n}^3`, n ** 3, `$${n}^3 = ${n}\\times${n * n} = ${n ** 3}$.`); });
  L('ld_sqrt', 'Perfect square roots', () => { const n = U.ri(11, 40); return T(`\\sqrt{${n * n}}`, n, `Last digit ${String(n * n).slice(-1)} → root ends in ${n % 10} or ${(10 - n % 10) % 10}; ${Math.floor(n / 10) * 10}^2 = ${(Math.floor(n / 10) * 10) ** 2} bounds it → ${n}.`); });
  L('ld_pow2', 'Powers of two', () => { const k = U.ri(5, 20); return T(`2^{${k}}`, 2 ** k, `$2^{10}=1024$; $2^{${k}} = ${2 ** k}$.`); });
  L('ld_fracadd', 'Add fractions', () => { const a = U.ri(1, 5), b = U.ri(2, 9), c = U.ri(1, 5), d = U.ri(2, 9); if (a >= b || c >= d || b === d) return G.GEN.ld_fracadd(); const f = new U.Fr(a * d + c * b, b * d); return G.typed(`<span class="bigeq">$\\frac{${a}}{${b}} + \\frac{${c}}{${d}} = ?$</span>`, U.chkNum(f.n / f.d, { fracOnly: false }), f.toString(), { sol: `Common denominator ${b * d}: $\\frac{${a * d}+${c * b}}{${b * d}} = ${f.toString()}$.`, eq: true }); });
  L('ld_compl_p', 'Complement probability', () => { const p = U.pick([2, 3, 4, 5, 6]); const n = U.ri(2, 4); const v = new U.Fr(p ** n - (p - 1) ** n, p ** n); return G.typed(`A fair ${p}-sided die is rolled ${n} times. What is the probability that a 1 appears at least once? (simplified fraction)`, U.chkNum(v.n / v.d, { fracOnly: true }), v.toString(), { sol: `$1-(\\frac{${p - 1}}{${p}})^{${n}} = ${v.toString()}$.` }); });
  L('ld_ncr', 'Binomial coefficients', () => { const n = U.ri(5, 12), k = U.ri(2, Math.min(5, n - 2)); const v = U.nCr ? U.nCr(n, k) : (function f(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); })(n, k); return T(`\\binom{${n}}{${k}}`, v, `$\\binom{${n}}{${k}} = \\frac{${n}!}{${k}!\\,${n - k}!} = ${v}$.`); });
  L('ld_ev_die', 'EV of a die game', () => { const s = U.ri(4, 12); const v = new U.Fr(s + 1, 2); return G.typed(`A fair ${s}-sided die (1–${s}) pays its face value. What is the expected payout? (fraction or decimal)`, U.chkNum(v.n / v.d), v.toString(), { sol: `$E = \\frac{1+${s}}{2} = ${v.toString()}$ (symmetry of a uniform range).` }); });
  L('ld_geo', 'Geometric waiting time', () => { const k = U.ri(2, 10); return T(`E[\\text{rolls of a fair } ${k}\\text{-sided die until the first } 1]`, k, `$E = 1/p = ${k}$.`); });
  L('ld_bayes', 'Bayes with natural frequencies', () => { const prior = U.pick([1, 2, 5, 10]), sens = U.pick([80, 90, 95]), fp = U.pick([5, 10, 20]); const tp = prior * sens, fpN = (100 - prior) * fp; const v = new U.Fr(tp, tp + fpN); return G.typed(`${prior}% of items are defective. A test flags ${sens}% of defective items and ${fp}% of good ones. An item is flagged. Probability it is defective? (simplified fraction)`, U.chkNum(v.n / v.d, { fracOnly: true }), v.toString(), { sol: `Per 10 000 items: defective & flagged $= ${prior * 100}\\times${sens / 100} = ${tp}$; good & flagged $= ${(100 - prior) * 100}\\times${fp / 100} = ${fpN}$. $P = \\frac{${tp}}{${tp}+${fpN}} = ${v.toString()}$.` }); });
  L('ld_var', 'Variance of a die', () => { const s = U.pick([4, 6, 8, 10, 12]); const v = new U.Fr(s * s - 1, 12); return G.typed(`What is the variance of one roll of a fair ${s}-sided die (1–${s})? (simplified fraction)`, U.chkNum(v.n / v.d, { fracOnly: true }), v.toString(), { sol: `Discrete uniform: $\\mathrm{Var} = \\frac{n^2-1}{12} = \\frac{${s * s - 1}}{12} = ${v.toString()}$.` }); });
  L('ld_ruin', 'Fair gambler\'s ruin', () => { const N = U.ri(5, 20), i = U.ri(1, N - 1); const v = new U.Fr(i, N); return G.typed(`A fair ±1 random walk starts at ${i} and stops at 0 or ${N}. Probability it reaches ${N} first? (simplified fraction)`, U.chkNum(v.n / v.d, { fracOnly: true }), v.toString(), { sol: `Fair walk is a martingale: $P = i/N = ${v.toString()}$.` }); });
  L('ld_est', 'Estimation', () => { const a = U.ri(21, 89), b = U.ri(21, 89), c = U.ri(11, 49); const v = a * b / c; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return G.intervalsQ ? G.intervalsQ(`$${a}\\times${b}/${c}$`, v, step) : T(`\\lfloor ${a}\\times${b}/${c} \\rfloor`, Math.floor(v), `$${a * b}/${c} = ${U.round(v, 3)}$.`); });
})(window);
