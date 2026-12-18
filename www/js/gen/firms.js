/* ===== Maven numerical, Da Vinci (Numerical Quiz + Career Match), SIG extras, Akuna ABC ===== */
(function (G) {
  'use strict';
  const U = G.U, V = G.V, def = G.defGen, mcq = G.mcq, mcqNum = G.mcqNum, typed = G.typed;

  // ------------------------------------------------ Maven numerical (new format, typed)
  const T = (q, v, sol) => typed(`<span class="bigeq">${q}</span>`, U.chkNum(v), String(v), { sol, eq: true });
  def('mv_addsub', 'Add / subtract', () => { const a = U.ri(1000, 9999) * (U.chance(.4) ? -1 : 1), b = U.ri(1000, 9999); const op = U.pick(['+', '−']); const v = op === '+' ? a + b : a - b; return T(`$${a} ${op} ${b} = ?$`, v, `$${a} ${op} ${b} = ${v}$`); });
  def('mv_dec', 'Decimals', () => { const a = U.round(U.ri(10000, 99999) / U.pick([10, 100]), 2), b = U.round(U.ri(100, 9999) / U.pick([1, 10, 100]), 2); const v = U.round(a + b, 2); return T(`$${a} + ${b} = ?$`, v, `$${a} + ${b} = ${v}$`); });
  def('mv_mul', 'Multiply', () => { const a = U.ri(11, 99), b = U.ri(11, 99); return T(`$${a} \\times ${b} = ?$`, a * b, `$${a}\\times${b} = ${a * b}$`); });
  def('mv_div', 'Divide', () => { const b = U.ri(3, 25), q = U.ri(12, 120); return T(`$${b * q} \\,/\\, ${b} = ?$`, q, `$${b * q}/${b} = ${q}$`); });
  def('mv_missing', 'Equations', () => { let a, b, c, x; do { a = U.ri(11, 50); b = U.ri(2, 20); c = U.ri(2, 40); x = a * b / c; } while (!Number.isInteger(x) || c === a || c === b); return T(`$${a} \\times ${b} = ${c} \\times ?$`, x, `$${a * b}/${c} = ${x}$`); });
  def('mv_pct', 'Percentages', () => { const p = U.pick([5, 10, 15, 20, 25, 30, 40, 60, 70, 75, 80, 90]), n = U.ri(20, 260) * 10; const v = p * n / 100; return T(`$${p}\\%\\text{ of } ${n}$`, v, `$${p / 100}\\times${n} = ${v}$`); });

  // ------------------------------------------------ Da Vinci numerical (comparisons)
  const XY = (q, x, y, sol) => G.mcqFixed(q, G.XY3, G.cmpXY(x, y), { sol: sol + ` So $X ${x > y + 1e-9 ? '>' : x < y - 1e-9 ? '<' : '='} Y$.` });
  def('dv_powers', 'Number sense', () => { const A = U.pick([50, 100, 200, 500, 1000]), B = U.pick([100, 500, 1000, 3000]); const a = U.pick([2, 4]), b = U.pick([3, 5]); const cnt = (k, M) => { let c = 0, p = 1; while (p <= M) { c++; p *= k; } return c; };
    return XY(`If $X$ = number of integer powers of ${a} (including $${a}^0$) between 1 and ${A}, and $Y$ = number of integer powers of ${b} between 1 and ${B}, which of the following is true?`, cnt(a, A), cnt(b, B), `$X = ${cnt(a, A)}$, $Y = ${cnt(b, B)}$.`); });
  def('dv_sqcube', 'Number sense', () => { const A = U.pick([100, 200, 300, 400, 500]), B = U.pick([500, 1000, 1500, 2000, 3000]); const x = Math.floor(Math.sqrt(A)), y = Math.floor(Math.cbrt(B + 1e-9));
    return XY(`If $X$ = number of perfect squares between 1 and ${A} and $Y$ = number of perfect cubes between 1 and ${B} (inclusive), which of the following is true?`, x, y, `$X = \\lfloor\\sqrt{${A}}\\rfloor = ${x}$, $Y = \\lfloor\\sqrt[3]{${B}}\\rfloor = ${y}$.`); });
  def('dv_repdigit', 'Number sense', () => { const d = U.ri(2, 9); const n3 = 111 * d, n2 = 11 * d; const x = n3 * d, y = n2 * n2;
    return XY(`If $X = ${n3} \\times ${d}$ and $Y = ${n2} \\times ${n2}$, which of the following is true?`, x, y, `$X = ${d}^2\\cdot111$, $Y = ${d}^2\\cdot121$.`); });
  def('dv_binary', 'Number sense', () => { const y = U.ri(20, 63), x = y + U.pick([-3, -1, 0, 1, 2]); return XY(`If $x = ${x}$ and $y$ is represented in binary as ${y.toString(2)}, which of the following is true?`, x, y, `$y = ${y}$.`); });
  def('dv_fx', 'FX', () => { const r1 = U.pick([0.012, 0.015, 0.02, 0.025]), r2 = U.pick([1.08, 1.1, 1.13, 1.2]); const Y = U.ri(150, 400); const yUSD = Y / r1 * r2; const X = Math.round(yUSD * (1 + U.pick([-0.05, -0.01, 0.01, 0.05])));
    return XY(`Suppose a cryptocurrency (TMC) trades at 1 EUR = ${r1} TMC, and 1 EUR = ${r2} USD. If $X$ = ${U.nf(X)} USD and $Y$ = ${Y} TMC, which of the following is true?`, X, yUSD, `$Y = ${Y}/${r1}\\times${r2} \\approx ${U.nf(Math.round(yUSD))}$ USD.`); });
  def('dv_tails', 'Probability', () => { const p = U.pick([.1, .2, .3]), n = U.ri(2, 3); const x = 1 - Math.pow(p, n); const a = U.ri(9, 15) + .5; const y = a / (a + 1); return XY(`A biased coin turns up heads with probability ${p}. Let $X$ be the probability of at least one tail when the coin is tossed ${n} times and $Y = ${a}/${a + 1}$. Which of the following is true?`, x, y, `$X = 1 - ${p}^{${n}} = ${U.round(x, 4)}$, $Y \\approx ${U.fix(y, 4)}$.`); });
  def('dv_mix', 'Probability', () => { const ps = U.sample([.9, .8, .6, .5, .3, .2], 3); const n = 2; const x = U.sum(ps.map(p => p * p)) / 3; const iv = G.intervals(x, 0.05, 4, 2, 'X');
    return { kind: 'mcq', q: `Consider a coin whose probability of heads is chosen uniformly at random from $\\{${ps.join(', ')}\\}$. Once chosen, the bias stays fixed. The coin is tossed 2 times. Let $X$ be the overall probability of obtaining 2 heads. Which of the following is correct?`, options: iv.options, answer: iv.answer, fixed: true, sol: `$X = \\frac13(${ps.map(p => p + '^2').join('+')}) \\approx ${U.fix(x, 4)}$.` }; });
  def('dv_eqs', 'Arithmetic', () => { const vals = U.range(0, 2).map(() => { const a = U.ri(20, 70); const b = U.ri(100, 900); return { a, b, v: 30 * a - b }; }); const nm = ['x', 'y', 'z'];
    const order = [0, 1, 2].sort((i, j) => vals[j].v - vals[i].v); if (new Set(vals.map(v => v.v)).size < 3) return G.GEN.dv_eqs();
    const str = o => o.map(i => nm[i]).join(' > '); const right = str(order); const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map(str).filter(s => s !== right);
    return mcq(`Given:<br>$x = 30 \\times ${vals[0].a} - ${vals[0].b}$<br>$y = 30 \\times ${vals[1].a} - ${vals[1].b}$<br>$z = 30 \\times ${vals[2].a} - ${vals[2].b}$<br>Which relationship is true?`, '$' + right + '$', perms.map(p => '$' + p + '$'), 4, { sol: `$x = ${vals[0].v}$, $y = ${vals[1].v}$, $z = ${vals[2].v}$.` }); });
  def('dv_unique', 'Probability', () => { const s = U.pick([6, 8, 10]), k = U.ri(3, 4); const p = U.P(s, k) / Math.pow(s, k); const iv = G.intervals(p, 0.1, 4, 1, 'p');
    return { kind: 'mcq', q: `We throw a fair ${s}-sided die ${k} times. If $p$ is the probability that all outcomes are different, which of the following is true?`, options: iv.options, answer: iv.answer, fixed: true, sol: `$p = \\frac{${s}\\cdot${s - 1}\\cdots${s - k + 1}}{${s}^{${k}}} \\approx ${U.fix(p, 4)}$.` }; });
  def('dv_triplets', 'Counting', () => { const N = U.ri(20, 60); let c = 0; for (let x = 1; x < N; x++) for (let y = 1; 2 * y < N; y++) { const r = N - x - 2 * y; if (r > 0 && r % 3 === 0) c++; }
    return mcqNum(`How many triplets $(X, Y, Z)$ of positive integers satisfy $X + 2Y + 3Z = ${N}$?`, c, () => c + U.pick([-6, -3, -1, 1, 3, 5, 8]), 4, String, { sol: `For each $Z$, count $(X,Y)$ with $X+2Y = ${N}-3Z$: total ${c}.` }); });
  def('dv_klm', 'Algebra', () => { let k, l, m; do { k = U.ri(2, 15); l = U.ri(2, 15); m = U.ri(1, 12); } while (k === l * m);
    const i = G.cmpXY(k, l * m); return G.mcqFixed(`Given $k + l = ${k + l}$, $l + m = ${l + m}$, $m + k = ${m + k}$, which of the following is true?`, ['$k > l\\cdot m$', '$k = l\\cdot m$', '$k < l\\cdot m$'], i, { sol: `Add all: $k+l+m = ${k + l + m}$, so $k=${k}, l=${l}, m=${m}$, $l\\cdot m = ${l * m}$.` }); });
  def('dv_dicesum', 'Probability', () => { const s = U.ri(2, 12); let c = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b === s) c++; const f = U.fr(c, 36);
    return mcq(`If we throw a fair 6-sided die 2 times, what is the probability that the sum is ${s}?`, '$' + f.tex() + '$', [[1, 36], [1, 12], [1, 18], [1, 9], [1, 6], [5, 36], [7, 36]].filter(([n, d]) => n * 36 !== c * d).map(([n, d]) => '$' + U.fr(n, d).tex() + '$'), 4, { sol: `${c} of 36 outcomes.` }); });
  def('dv_notes', 'Counting', () => { const d = U.sample([7, 9, 11, 14, 17, 20, 30], 3).sort((a, b) => a - b); const can = n => { for (let a = 0; a * d[0] <= n; a++) for (let b = 0; a * d[0] + b * d[1] <= n; b++) if ((n - a * d[0] - b * d[1]) % d[2] === 0) return true; return false; };
    const set = U.sample(U.range(20, 95), 6).sort((a, b) => a - b); const c = set.filter(can).length;
    return mcqNum(`There are notes of denominations ${d.join(', ')}. How many numbers from $\\{${set.join(', ')}\\}$ can be formed with these notes?`, c, () => U.ri(0, 6), 4, String, { sol: `Formable: ${set.filter(can).join(', ') || 'none'}.` }); });
  def('dv_consec', 'Probability', () => { const p = U.pick([.4, .5, .6]); const x = p * p; const y = p * p * (2 - p); // P(at least 2 consecutive H in 3) = HH? + THH = p^2 + (1-p)p^2
    return XY(`Anish has a coin with P(heads) $= ${p}$ and tosses it twice; Magnus has the same kind of coin and tosses it 3 times. If $X$ is the probability that Anish gets two consecutive heads and $Y$ the probability that Magnus does, which is true?`, x, y, `$X = ${p}^2 = ${U.round(x, 4)}$; $Y = P(HH\\cdot) + P(THH) = ${U.round(y, 4)}$.`); });
  def('dv_expect_pick', 'Probability', () => G.asFracMcq('first_special'));

  // ------------------------------------------------ Career Match (interval answers)
  const IV = (it, step, sym, dp = 2) => { const iv = G.intervals(it.val, step, 4, dp, sym); return { kind: 'mcq', q: it.q, options: iv.options, answer: iv.answer, fixed: true, sol: it.sol, labels: null }; };
  def('cm_maxu', 'Expectation', () => IV(G.PITEM.max_unif2(), 0.05, 'E'));
  def('cm_sumlt1', 'Probability', () => IV(G.PITEM.sum_lt1(), 0.05, 'K'));
  def('cm_ruin', 'Martingales', () => IV(G.PITEM.fair_ruin(), 0.05, 'p'));
  def('cm_ballot', 'Ballot problem', () => IV(G.PITEM.ballot(), 0.2, 'x', 1));
  def('cm_dhcoin', 'Bayes', () => IV(G.PITEM.double_coin_flips(), 0.05, 'p'));
  def('cm_prodev', 'Expectation', () => { const it = G.PITEM.dice_product_ev(); const st = it.val > 30 ? 10 : 2; return IV(it, st, 'X', 0); });
  def('cm_div3', 'Probability', () => { const s = U.sample([4, 6, 8, 10, 12], 3); let c = 0; for (let a = 1; a <= s[0]; a++) for (let b = 1; b <= s[1]; b++) for (let d = 1; d <= s[2]; d++) if ((a + b + d) % 3 === 0) c++; const v = c / (s[0] * s[1] * s[2]);
    return IV({ q: `A ${s[0]}-sided, a ${s[1]}-sided and a ${s[2]}-sided fair die are rolled. Let $X$ be the probability that the sum is divisible by 3.`, val: v, sol: `Counting residues mod 3: $X = ${c}/${s[0] * s[1] * s[2]} \\approx ${U.fix(v, 4)}$.` }, 0.05, 'X'); });
  def('cm_subset', 'Probability', () => G.asDp4('subset', 3));
  def('cm_socks', 'Expectation', () => G.asFracMcq('socks_left'));
  def('cm_cowschick', 'Algebra', () => G.asDp4('chick_cow'));
  def('cm_mode', 'Counting', () => G.asDp4('dice_mode_product'));
  def('cm_bracket', 'Probability', () => G.asFracMcq('knockout_meet'));
  def('cm_nim', 'Games', () => G.asFracMcq('nim'));
  def('cm_ternary', 'Puzzles', () => G.asDp4('ternary_weights'));
  def('cm_sumN', 'Algebra', () => { const a = U.ri(30, 60); const X = a * (a + 1) / 2; const opts = []; let Nmax = a + 1; while (((a + 1 + Nmax + 1) * (Nmax + 1 - a)) / 2 < X) Nmax++; // largest N with Y<X
    const cand = U.range(Nmax - 8, Nmax + 8).filter(n => n > a + 1); const right = Nmax; const pool = U.sample(cand.filter(n => n !== right), 3); const all = [right, ...pool].sort((x, y) => x - y);
    return G.mcqFixed(`Let $X = 1 + 2 + \\cdots + ${a}$ and $Y = ${a + 1} + ${a + 2} + \\cdots + N$. Of the options below, which is the largest $N$ that still satisfies $X > Y$?`, all.map(n => `$N = ${n}$`), all.indexOf(right), { sol: `$X = ${X}$. $Y(N) = \\frac{(N+${a + 1})(N-${a})}{2}$; $Y(${right}) = ${((a + 1 + right) * (right - a)) / 2} < X$ but $Y(${right + 1}) \\geq X$.` }); });
  def('cm_fraccmp', 'Number sense', () => { const a = U.ri(2, 9), b = U.ri(2, 9), c = U.ri(2, 9), d = U.ri(2, 9); const x = 1 / a + 1 / b, y = (a + b) / (c * d) + 1 / c; if (Math.abs(x - y) < 1e-9 && U.chance(.7)) return G.GEN.cm_fraccmp();
    return XY(`Let $X = \\frac1{${a}} + \\frac1{${b}}$ and $Y = \\frac{${a + b}}{${c * d}} + \\frac1{${c}}$. Compare $X$ and $Y$.`, x, y, `$X = ${U.fr(a + b, a * b).tex()}$, $Y = ${U.fr(a + b + d, c * d).tex()}$.`); });
  def('cm_king', 'Market making', () => { const n = U.pick([40, 52, 30, 48]); const k = 4; const X = (n + 1) / (k + 1); const bid = Math.round(X) + U.pick([-2, -1, 0, 1]); const ask = bid + 1;
    const best = X > ask ? `Buy 1 lot at ${ask}` : X < bid ? `Sell 1 lot at ${bid}` : 'No trade';
    const opts = ['No trade', `Buy 1 lot at ${bid}`, `Buy 1 lot at ${ask}`, `Sell 1 lot at ${bid}`, `Sell 1 lot at ${ask}`];
    return G.mcqFixed(`Let $X$ be the expected number of cards drawn from a ${n}-card deck containing 4 Kings (without replacement) up to and including the first King. A trader makes the market $X$: ${bid} @ ${ask} (1 lot). Which trade maximises your expected profit? (Some listed trades are not available given the market.)`, opts, opts.indexOf(best), { sol: `$X = \\frac{${n}+1}{5} = ${U.fix(X, 2)}$. You can only buy at the ask (${ask}) or sell at the bid (${bid}): ${best}.` }); });

  // ------------------------------------------------ SIG extras: profit table Bayes + skyscrapers
  def('sig_table', 'Bayes', () => { const units = ['Movies', 'Clothing', 'Music', 'Café']; const yrs = [2020, 2021, 2022, 2023]; const thr = U.pick([70000, 75000, 80000]);
    const data = yrs.map(() => units.map(() => U.ri(52000, 97000))); const tgt = U.ri(0, 3); let tot = 0, hit = 0; data.forEach(r => r.forEach((v, i) => { if (v > thr) { tot++; if (i === tgt) hit++; } })); if (!tot || !hit) return G.GEN.sig_table(); const f = U.fr(hit, tot);
    return typed(`We pull a business unit's annual profit at random from the table and find that it was more than £${U.nf(thr)}. What is the probability that it was the ${units[tgt]} unit? Please input your answer as a simplified fraction.`, U.chkProb(f, 6), f.toString(), { meta: { tbl: { units, yrs, data, thr, tgt } }, visual: `<div class="vis-center">${V.table([''].concat(units), data.map((r, i) => [yrs[i]].concat(r.map(v => '£' + U.nf(v)))))}</div>`, sol: `${tot} entries exceed £${U.nf(thr)}; ${hit} of them are ${units[tgt]}: $${f.tex()}$.` }); });

  def('sig_seats', 'Logic', () => { const it = G.PITEM.seats(); if (!it.str) return G.asTyped('lattice', 'int'); return typed(it.q + ' Please input the name.', U.chkStr(it.str), it.str, { sol: it.sol }); });

  // skyscraper puzzles (4x4) — enumerate all latin squares
  const LS4 = (() => { const out = []; const g = Array.from({ length: 4 }, () => new Array(4).fill(0)); const rec = p => { if (p === 16) { out.push(g.map(r => r.slice())); return; } const r = p >> 2, c = p & 3; for (let v = 1; v <= 4; v++) { let ok = true; for (let k = 0; k < c; k++) if (g[r][k] === v) ok = false; for (let k = 0; k < r; k++) if (g[k][c] === v) ok = false; if (ok) { g[r][c] = v; rec(p + 1); g[r][c] = 0; } } }; rec(0); return out; })();
  const vis = (cells, sh) => { let m = 0, c = 0; for (const [v, s] of cells) { if (s) continue; if (v > m) { m = v; c++; } } return c; };
  const clueOf = (g, shaded, side, i) => { const S = (r, c) => shaded.some(([a, b]) => a === r && b === c); let cells; if (side === 'top') cells = [0, 1, 2, 3].map(r => [g[r][i], S(r, i)]); if (side === 'bottom') cells = [3, 2, 1, 0].map(r => [g[r][i], S(r, i)]); if (side === 'left') cells = [0, 1, 2, 3].map(c => [g[i][c], S(i, c)]); if (side === 'right') cells = [3, 2, 1, 0].map(c => [g[i][c], S(i, c)]); return vis(cells); };
  G.SKY = { LS4, clueOf, vis };
  def('sig_sky', 'Logic puzzles', () => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const sol = U.pick(LS4); const shaded = U.sample(U.range(0, 15), 2).map(p => [p >> 2, p & 3]);
      const free = U.range(0, 15).filter(p => !shaded.some(([a, b]) => a === (p >> 2) && b === (p & 3))); const lab = U.sample(free, 3).map(p => [p >> 2, p & 3]);
      const all = []; for (const s of ['top', 'bottom', 'left', 'right']) for (let i = 0; i < 4; i++) all.push([s, i]);
      const chosen = []; const pool = U.shuffle(all); let cands = LS4;
      const key = g => lab.map(([r, c]) => g[r][c]).join('');
      while (pool.length) { const cl = pool.pop(); const val = clueOf(sol, shaded, cl[0], cl[1]); const nc = cands.filter(g => clueOf(g, shaded, cl[0], cl[1]) === val); if (nc.length < cands.length) { chosen.push([cl[0], cl[1], val]); cands = nc; } if (new Set(cands.map(key)).size === 1) break; }
      if (new Set(cands.map(key)).size !== 1 || chosen.length > 7) continue;
      const clues = { top: [null, null, null, null], bottom: [null, null, null, null], left: [null, null, null, null], right: [null, null, null, null] }; chosen.forEach(([s, i, v]) => clues[s][i] = v);
      const labels = {}; ['A', 'B', 'C'].forEach((L, i) => labels[lab[i][0] + ',' + lab[i][1]] = L);
      const vals = lab.map(([r, c]) => sol[r][c]); const ans = '' + vals[1] + vals[2] + vals[0];
      return typed('Place a building with 1, 2, 3 or 4 floors in each cell so that no two buildings in the same row or column have the same number of floors. A number outside the grid gives the number of buildings you can see when you look along that row or column from that side. Taller buildings hide shorter ones behind them. A building on a shaded cell is invisible: it is not counted and it hides nothing.<br><br>Find the number of floors of the buildings in cells A, B and C. Answer as the three-digit number BCA.',
        U.chkStr(ans), ans, { meta: { sky: { sol, shaded, clues, labels } }, visual: `<div class="vis-center">${V.sky(4, shaded, labels, clues)}</div>`, sol: `A = ${vals[0]}, B = ${vals[1]}, C = ${vals[2]} (the clues force these values; the full grid is ${sol.map(r => r.join('')).join(' / ')}). Answer ${ans}.` });
    }
    return G.asTyped('lattice', 'int');
  });

  // ------------------------------------------------ Akuna ABC game
  const Lc = 'ABCDEFGHIJKLM', Rc = 'NOPQRSTUVWXYZ';
  const rowOf = ch => (Lc.indexOf(ch) >= 0 ? Lc.indexOf(ch) : Rc.indexOf(ch)) + 1;
  const pairOf = r => `(${Lc[r - 1]}, ${Rc[r - 1]})`;
  const randLetter = () => U.letters[U.ri(0, 25)];
  const randBet = (len = U.ri(1, 2)) => { const a = randLetter(); let b; do { b = randLetter(); } while (b === a); const t = [[a, U.pick(['+', '-'])]]; if (len === 2) t.push([b, U.pick(['+', '-'])]); return t; };
  const betStr = b => '(' + b.map(([c, s]) => c + s).join(', ') + ')';
  const pl = (b, w) => U.sum(b.map(([c, s]) => s === '+' ? rowOf(c) - w : w - rowOf(c)));
  const ev = b => pl(b, 7);
  const explainPL = (b, w) => b.map(([c, s]) => `${c} is row ${rowOf(c)}, so ${c}${s} scores ${s === '+' ? `r − w = ${rowOf(c)} − ${w}` : `w − r = ${w} − ${rowOf(c)}`} = ${s === '+' ? rowOf(c) - w : w - rowOf(c)}`).join('. ') + `. Total = ${pl(b, w)}.` + (b.length === 2 && b[0][1] !== b[1][1] ? ` Mixed-sign pair: the winning row cancels, so it always pays ${pl(b, w)}.` : '');
  const evList = bets => bets.map(b => `${betStr(b)} → EV ${ev(b) > 0 ? "+" : ""}${ev(b)}${b.length === 2 && b[0][1] !== b[1][1] ? ' (mixed pair: fixed)' : ''}`).join(', ');
  const distinctEV = n => { for (let t = 0; t < 200; t++) { const bs = U.range(1, n).map(() => randBet()); const e = bs.map(ev); const keys = bs.map(betStr); if (new Set(keys).size === n && Math.max(...e) !== e.slice().sort((a, b) => b - a)[1] && Math.min(...e) !== e.slice().sort((a, b) => a - b)[1]) return bs; } return null; };
  const distortion = () => { const t = U.pick(['slide', 'swap', 'wrong', 'blank', 'symbol']);
    if (t === 'slide') return { type: 'slide', k: U.ri(1, 3) };
    if (t === 'swap') return { type: 'swap', pairs: [[U.ri(0, 12), U.ri(0, 12)], [U.ri(0, 12), U.ri(0, 12)]] };
    if (t === 'wrong') return { type: 'wrong', cells: [[U.ri(4, 11), randLetter(), 'L'], [U.ri(2, 11), randLetter(), 'R']] };
    if (t === 'blank') return { type: 'blank', cells: [[U.ri(0, 12), 'L'], [U.ri(0, 12), 'R']] };
    return { type: 'symbol', cells: [[U.ri(0, 12), U.pick(['#', '@', '%', '&']), U.pick(['L', 'R'])], [U.ri(0, 12), U.pick(['#', '@', '*']), U.pick(['L', 'R'])]] }; };
  const ABC = {};
  ABC.pl = () => { const w = U.ri(1, 13); const b = randBet(); return { cat: 'Compute P/L', kind: 'typed', q: `The winning row is row ${w} ${pairOf(w)}. What is the P/L of the bet ${betStr(b)}?`, check: U.chkNum(pl(b, w)), answerText: String(pl(b, w)), grid: { row: w }, time: U.pick([30, 35, 40]), sol: explainPL(b, w), placeholder: 'Enter P/L (integer)' }; };
  ABC.valid = () => { const r = U.ri(1, 13); const right = pairOf(r); const wr = []; while (wr.length < 3) { const a = U.ri(1, 13), c = U.ri(1, 13); if (a !== c) { const s = `(${Lc[a - 1]}, ${Rc[c - 1]})`; if (!wr.includes(s)) wr.push(s); } } const o = U.shuffle([right, ...wr]);
    return { cat: 'Grid knowledge', kind: 'mcq', q: 'Which of these is a valid row pairing, a left-column and right-column letter on the same row?', options: o, answer: o.indexOf(right), grid: {}, time: 30, sol: `A row is the (left, right) pair sharing one row index. ${right} is row ${r}; the others mix two different rows.` }; };
  ABC.notvalid = () => { const rows = U.sample(U.range(1, 13), 3); const ok = rows.map(pairOf); let bad; do { const a = U.ri(1, 13), c = U.ri(1, 13); bad = a !== c ? `(${Lc[a - 1]}, ${Rc[c - 1]})` : null; } while (!bad); const o = U.shuffle([bad, ...ok]);
    return { cat: 'Grid knowledge', kind: 'mcq', q: 'Which of these is NOT a valid row pairing?', options: o, answer: o.indexOf(bad), grid: {}, time: 35, sol: `${bad} mixes two different rows; the others are genuine rows.` }; };
  ABC.best = (opts = {}) => { const bs = distinctEV(4); const e = bs.map(ev); const bi = e.indexOf(Math.max(...e)); return { cat: 'Best wager', kind: 'mcq', q: 'Which of these wagers has the highest expected value?', options: bs.map(betStr), answer: bi, bets: bs, grid: {}, time: U.pick([35, 40, 45]), sol: `Expected value uses the mean winning row of 7 (a + term is worth r − 7, a − term 7 − r; a mixed pair is its fixed payout). ${evList(bs)}. The highest is ${betStr(bs[bi])} at EV ${e[bi] >= 0 ? '+' : ''}${e[bi]}.` }; };
  ABC.recall = prev => { const shown = prev.bets; const fresh = []; while (fresh.length < 1) { const b = randBet(); if (!shown.some(s => betStr(s) === betStr(b))) fresh.push(b); } const three = U.sample(shown, 3); const o = U.shuffle([...three, fresh[0]]).map(betStr);
    return { cat: 'Recall', kind: 'mcq', q: 'Think back to the previous question. Which of these wagers did NOT appear among its options?', options: o, answer: o.indexOf(betStr(fresh[0])), grid: { hidden: false, none: true }, time: 35, sol: `The previous options were ${shown.map(betStr).join(', ')}; ${betStr(fresh[0])} was not among them.` }; };
  ABC.bestworst = () => { const bs = distinctEV(4); const e = bs.map(ev); const hi = Math.max(...e), lo = Math.min(...e); const s = (a, b) => `Best ${a >= 0 ? '+' : ''}${a}, worst ${b >= 0 ? '+' : ''}${b}`; const right = s(hi, lo); const wr = new Set(); while (wr.size < 3) { const a = hi + U.pick([-1, 0, 1, 2]), b = lo + U.pick([-2, -1, 0, 1]); const t = s(a, b); if (t !== right) wr.add(t); } const o = U.shuffle([right, ...wr]);
    return { cat: 'Best & worst EV', kind: 'mcq', q: `For these four wagers (${bs.map(betStr).join(', ')}), which answer correctly gives the highest and lowest expected value?`, options: o, answer: o.indexOf(right), grid: {}, time: U.pick([50, 55]), sol: `${evList(bs)}. Highest ${hi >= 0 ? '+' : ''}${hi}, lowest ${lo}.` }; };
  ABC.counter = (opts = {}) => { const w = U.ri(1, 13); let b; const mixed = U.chance(.5); do { b = randBet(2); } while ((b[0][1] !== b[1][1]) !== mixed); const kind = mixed ? 'mixed-sign wager' : 'wager';
    return { cat: 'Counterfactual', kind: 'typed', q: `Consider the ${kind} ${betStr(b)}${!mixed ? ', a same-sign pair' : ''}. If the winning row turns out to be row ${w} ${pairOf(w)}, what is its P/L?`, check: U.chkNum(pl(b, w)), answerText: String(pl(b, w)), grid: {}, time: 45, sol: explainPL(b, w), placeholder: 'Enter P/L (integer)' }; };
  ABC.hidden = () => { const q = ABC.valid(); q.grid = { hidden: true }; q.q = 'The grid is hidden. Recall the layout from memory. ' + q.q; q.time = 45; return q; };
  G.abcSet = () => { // 18 questions in realistic order
    const plan = ['pl', 'valid', 'pl', 'best', 'best', 'notvalid', 'best', 'recall', 'pl', 'best', 'bestworst', 'counter', 'bestD', 'hidden', 'bestworst', 'counterD', 'bestD', 'recall'];
    const out = []; plan.forEach((t, i) => { let q; if (t === 'recall') q = ABC.recall(out[i - 1].bets ? out[i - 1] : ABC.best()); else if (t === 'bestD') { q = ABC.best(); q.grid = { distort: distortion() }; q.warn = true; q.time = U.pick([50, 60]); } else if (t === 'counterD') { q = ABC.counter(); q.grid = { distort: distortion() }; q.warn = true; q.time = 55; } else q = ABC[t](); q.n = i + 1; out.push(q); });
    // ensure recall follows a best question
    for (let i = 0; i < out.length; i++) if (out[i].cat === 'Recall' && !(out[i - 1] && out[i - 1].bets)) { const b = ABC.best(); out[i - 1] = Object.assign(b, { n: i }); out[i] = Object.assign(ABC.recall(b), { n: i + 1 }); }
    return out;
  };
  G.ABC = { rowOf, pl, ev, betStr, randBet, explainPL, distortion, pairOf, gen: ABC };
})(window);
