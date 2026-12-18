/* ===== v3 generators: divisibility 2–20 (with intermediate condition, quotient and remainder), remainders,
   cross multiplication, near-round products, squares near 50, complements, successive percentages, weighted
   averages, ratio sharing, trading arithmetic, Bayes scenarios with natural frequencies ===== */
(function (G) {
  'use strict';
  const U = G.U;
  const TY = (expr, v, sol, extra = {}) => G.typed(`<span class="bigeq">$${expr}$</span>`, U.chkNum(v), String(v), Object.assign({ sol, eq: true }, extra));
  const def = (name, topic, fn) => G.defGen(name, topic, fn);
  // ---------------------------------------------------------------- divisibility 2–20 with the intermediate condition
  const digits = n => String(n).split('').map(Number);
  const RULE = (n, d) => { const s = String(n); const ds = digits(n); const last = (k) => +s.slice(-k);
    switch (d) {
      case 2: return [`last digit ${s.slice(-1)} is ${last(1) % 2 ? 'odd' : 'even'}`, last(1) % 2 === 0];
      case 3: { const sm = U.sum(ds); return [`digit sum ${ds.join('+')} = ${sm}; ${sm} mod 3 = ${sm % 3}`, sm % 3 === 0]; }
      case 4: return [`last two digits ${s.slice(-2)}; ${last(2)} mod 4 = ${last(2) % 4}`, last(2) % 4 === 0];
      case 5: return [`last digit is ${s.slice(-1)}`, last(1) % 5 === 0];
      case 6: return [`even? ${last(1) % 2 === 0 ? 'yes' : 'no'}; digit sum ${U.sum(ds)} mod 3 = ${U.sum(ds) % 3}`, n % 6 === 0];
      case 7: { let m = n, steps = []; while (m >= 70) { const a = Math.floor(m / 10), b = m % 10; const nm = Math.abs(a - 2 * b); steps.push(`${a} − 2·${b} = ${a - 2 * b}`); m = nm; } return [`${steps.join(' → ') || 'small number'}; ${m} mod 7 = ${m % 7}`, n % 7 === 0]; }
      case 8: return [`last three digits ${s.slice(-3)}; ${last(3)} mod 8 = ${last(3) % 8}`, last(3) % 8 === 0];
      case 9: { const sm = U.sum(ds); return [`digit sum ${sm}; ${sm} mod 9 = ${sm % 9}`, sm % 9 === 0]; }
      case 10: return [`last digit is ${s.slice(-1)}`, last(1) === 0];
      case 11: { const alt = ds.reverse().reduce((a, x, i) => a + (i % 2 ? -x : x), 0); return [`alternating digit sum (from the right) = ${alt}; ${alt} mod 11 = ${((alt % 11) + 11) % 11}`, ((alt % 11) + 11) % 11 === 0]; }
      case 12: return [`divisible by 3 (${U.sum(digits(n)) % 3 === 0 ? 'yes' : 'no'}) and by 4 (last two ${s.slice(-2)} → ${last(2) % 4 === 0 ? 'yes' : 'no'})`, n % 12 === 0];
      case 13: { let m = n, steps = []; while (m >= 130) { const a = Math.floor(m / 10), b = m % 10; steps.push(`${a} + 4·${b} = ${a + 4 * b}`); m = a + 4 * b; } return [`${steps.join(' → ') || 'small number'}; ${m} mod 13 = ${m % 13}`, n % 13 === 0]; }
      case 14: return [`even (${last(1) % 2 === 0 ? 'yes' : 'no'}) and divisible by 7 (${n % 7 === 0 ? 'yes' : 'no'})`, n % 14 === 0];
      case 15: return [`divisible by 3 (${U.sum(digits(n)) % 3 === 0 ? 'yes' : 'no'}) and ends in 0 or 5 (${last(1) % 5 === 0 ? 'yes' : 'no'})`, n % 15 === 0];
      case 16: return [`last four digits ${s.slice(-4)}; ${last(4)} mod 16 = ${last(4) % 16}`, last(4) % 16 === 0];
      case 17: { let m = n, steps = []; while (m >= 170) { const a = Math.floor(m / 10), b = m % 10; steps.push(`${a} − 5·${b} = ${a - 5 * b}`); m = Math.abs(a - 5 * b); } return [`${steps.join(' → ') || 'small number'}; ${m} mod 17 = ${m % 17}`, n % 17 === 0]; }
      case 18: return [`even (${last(1) % 2 === 0 ? 'yes' : 'no'}) and digit sum ${U.sum(digits(n))} divisible by 9 (${U.sum(digits(n)) % 9 === 0 ? 'yes' : 'no'})`, n % 18 === 0];
      case 19: { let m = n, steps = []; while (m >= 190) { const a = Math.floor(m / 10), b = m % 10; steps.push(`${a} + 2·${b} = ${a + 2 * b}`); m = a + 2 * b; } return [`${steps.join(' → ') || 'small number'}; ${m} mod 19 = ${m % 19}`, n % 19 === 0]; }
      case 20: return [`last two digits ${s.slice(-2)}; ${last(2)} mod 20 = ${last(2) % 20}`, last(2) % 20 === 0];
    } return ['', n % d === 0]; };
  G.DIVRULE = RULE;
  const divN = (d, want) => { for (let g = 0; g < 200; g++) { let n = U.ri(1000, 99999); if (want) n = n - (n % d); else if (n % d === 0) n += U.ri(1, d - 1); if (n >= 100) return n; } return d * 101; };
  def('ld_divis', 'Divisibility rules 2–20', () => { const d = U.ri(2, 20); const want = U.chance(.5); const n = divN(d, want); const [cond, ok] = RULE(n, d); const q = Math.floor(n / d), r = n % d;
    return G.mcqFixed(`Is $${n}$ divisible by $${d}$?`, ['Yes', 'No'], ok ? 0 : 1, { sol: `Rule for ${d}: ${cond} → ${ok ? '<b>divisible</b>' : '<b>not divisible</b>'}. Check: $${n} = ${d} \\times ${q} + ${r}$ (quotient ${q}, remainder ${r}).`, diff: d <= 6 || d === 9 || d === 10 ? 1 : d <= 12 ? 2 : 3 }); });
  def('ld_rem', 'Remainders (mod d)', () => { const d = U.pick([3, 4, 7, 8, 9, 11, 12]); const n = U.ri(1000, 99999); const r = n % d; const [cond] = RULE(n, d);
    return TY(`${n} \\bmod ${d} = ?`, r, `${cond}. So $${n} = ${d} \\times ${Math.floor(n / d)} + ${r}$: divisor ${d}, quotient ${Math.floor(n / d)}, remainder <b>${r}</b>.`, { inputLen: d <= 10 ? 1 : undefined, formatHint: { en: 'one digit (0–' + (d - 1) + ')', tr: 'tek basamak (0–' + (d - 1) + ')' } }); });
  // ---------------------------------------------------------------- multiplication techniques
  def('ld_cross', 'Cross multiplication (2×2 digits)', () => { const a = U.ri(12, 98), b = U.ri(12, 98); const [a1, a0] = [Math.floor(a / 10), a % 10], [b1, b0] = [Math.floor(b / 10), b % 10]; const u = a0 * b0, x = a1 * b0 + a0 * b1, h = a1 * b1;
    return TY(`${a} \\times ${b} = ?`, a * b, `Vertical and crosswise: units ${a0}·${b0} = ${u}; cross ${a1}·${b0} + ${a0}·${b1} = ${x}; tens ${a1}·${b1} = ${h}. Assemble with carries: ${h}·100 + ${x}·10 + ${u} = <b>${a * b}</b>.`); });
  def('ld_round', 'Multiply near a round number', () => { const r = U.pick([20, 30, 40, 50, 60, 70, 80, 90, 100]); const dlt = U.pick([-2, -1, 1, 2]); const a = r + dlt, b = U.ri(13, 89);
    return TY(`${a} \\times ${b} = ?`, a * b, `${a} = ${r} ${dlt < 0 ? '−' : '+'} ${Math.abs(dlt)}: ${r}·${b} = ${r * b}, then ${dlt < 0 ? '−' : '+'} ${Math.abs(dlt)}·${b} = ${Math.abs(dlt) * b} → <b>${a * b}</b>.`); });
  def('ld_sq50', 'Squares near 50', () => { const d = U.ri(-9, 9) || 3; const n = 50 + d; return TY(`${n}^2 = ?`, n * n, `$(50${d < 0 ? '-' : '+'}${Math.abs(d)})^2 = 2500 ${d < 0 ? '-' : '+'} 100·${Math.abs(d)} + ${d * d} = ${n * n}$ — equivalently (25 ${d < 0 ? '−' : '+'} ${Math.abs(d)}) hundreds plus ${d * d}.`); });
  def('ld_rainbow', 'Complements (rainbow pairs)', () => { const base = U.pick([100, 1000]); const a = U.ri(base / 10 + 1, base - 2); const b = U.ri(base / 10 + 1, base - 2); const s = U.pick(['plus', 'minus']);
    if (s === 'plus') return TY(`${a} + ${base - a + (b % 7)} = ?`, a + base - a + (b % 7), `${a} and ${base - a} are a rainbow pair (they make ${base}); add the extra ${b % 7} → <b>${base + (b % 7)}</b>.`);
    return TY(`${base} - ${a} = ?`, base - a, `Complement digit by digit: each digit to 9, the last to 10 → <b>${base - a}</b>.`); });
  // ---------------------------------------------------------------- percentages, ratios, averages
  def('ld_pctchg', 'Successive percentage changes', () => { const a = U.pick([5, 10, 15, 20, 25, 30, 40, 50]) * U.pick([1, -1]), b = U.pick([5, 10, 15, 20, 25, 30, 40, 50]) * U.pick([1, -1]); const net = U.round(a + b + a * b / 100, 4);
    return G.typed(`A price changes by $${a > 0 ? '+' : ''}${a}\\%$ and then by $${b > 0 ? '+' : ''}${b}\\%$. What is the total change in %?`, U.chkNum(net, { tol: 1e-6 }), String(net), { sol: `Multiply the factors: $${(1 + a / 100).toFixed(2)} \\times ${(1 + b / 100).toFixed(2)} = ${(1 + net / 100).toFixed(4)}$. Shortcut: $a + b + \\frac{ab}{100} = ${a} + ${b} + ${U.round(a * b / 100, 4)} = ${net}$%.`, formatHint: { en: 'percent, e.g. -4 or 12.5', tr: 'yüzde, örn. -4 veya 12,5' } }); });
  def('ld_wavg', 'Weighted averages', () => { const n1 = U.ri(2, 9) * 10, n2 = U.ri(2, 9) * 10, a1 = U.ri(50, 90), a2 = U.ri(50, 90); const v = U.round((n1 * a1 + n2 * a2) / (n1 + n2), 2);
    return G.typed(`Group A: ${n1} people averaging ${a1}. Group B: ${n2} people averaging ${a2}. What is the overall average (2 d.p.)?`, U.chkNum(v, { dp: 2 }), v.toFixed(2), { sol: `$\\frac{${n1}\\cdot${a1} + ${n2}\\cdot${a2}}{${n1 + n2}} = \\frac{${n1 * a1 + n2 * a2}}{${n1 + n2}} = ${v.toFixed(2)}$. Shortcut: start at ${a1} and move ${n2}/${n1 + n2} of the way to ${a2}.` }); });
  def('ld_ratio', 'Scaling ratios', () => { const a = U.ri(2, 9), b = U.ri(2, 9); if (a === b) return G.GEN.ld_ratio(); const k = U.ri(3, 15); const tot = (a + b) * k;
    return TY(`\\text{Split } ${tot} \\text{ in the ratio } ${a}:${b} \\text{. Larger part?}`, Math.max(a, b) * k, `One part = ${tot}/(${a}+${b}) = ${k}; larger share = ${Math.max(a, b)}·${k} = <b>${Math.max(a, b) * k}</b>.`); });
  // ---------------------------------------------------------------- trading arithmetic
  def('ld_trade', 'Trading arithmetic', () => { const k = U.pick(['bps', 'pnl', 'comp', 'spread']);
    if (k === 'bps') { const y0 = U.ri(150, 650) / 100, d = U.ri(-60, 60) || 7; const y1 = U.round(y0 + d / 100, 2); return G.typed(`A yield moves from ${y0.toFixed(2)}% to ${y1.toFixed(2)}%. Change in basis points?`, U.chkNum(Math.round((y1 - y0) * 100)), String(Math.round((y1 - y0) * 100)), { sol: `1 bp = 0.01%. ${y1.toFixed(2)} − ${y0.toFixed(2)} = ${(y1 - y0).toFixed(2)}% = <b>${Math.round((y1 - y0) * 100)} bp</b>.`, formatHint: { en: 'basis points (integer, sign included)', tr: 'baz puan (tam sayı, işaretli)' } }); }
    if (k === 'pnl') { const n = U.ri(1, 9) * 100, p0 = U.ri(2000, 9000) / 100, dp = U.ri(-150, 150) / 100 || .37; const p1 = U.round(p0 + dp, 2); const side = U.pick(['long', 'short']); const v = U.round((side === 'long' ? 1 : -1) * n * (p1 - p0), 2); return G.typed(`You are ${side} ${n} shares at ${p0.toFixed(2)}. The price is now ${p1.toFixed(2)}. P&L?`, U.chkNum(v, { tol: .005 }), v.toFixed(2), { sol: `P&L = ${side === 'long' ? '+' : '−'}quantity × (price change) = ${side === 'long' ? '' : '−'}${n} × ${(p1 - p0).toFixed(2)} = <b>${v.toFixed(2)}</b>.`, formatHint: { en: 'amount, sign included', tr: 'tutar, işaretli' } }); }
    if (k === 'comp') { const a = U.pick([5, 10, 20, 25, 50]), b = U.pick([5, 10, 20, 25, 50]); const v = U.round(((1 + a / 100) * (1 - b / 100) - 1) * 100, 4); return G.typed(`A position gains ${a}% and then loses ${b}%. Total return in %?`, U.chkNum(v, { tol: 1e-6 }), String(v), { sol: `$(1+${a / 100})(1-${b / 100}) - 1 = ${U.round((1 + a / 100) * (1 - b / 100), 4)} - 1 = ${v}\\%$. A loss after a gain of the same size always leaves you below the start.` }); }
    const bid = U.ri(9900, 10000) / 100; const sp = U.pick([2, 4, 5, 10]) / 100; const ask = U.round(bid + sp, 2); const n = U.pick([500, 1000, 2000, 5000]); const v = U.round(n * sp, 2);
    return G.typed(`Bid ${bid.toFixed(2)}, ask ${ask.toFixed(2)}. You buy ${n} shares and immediately sell them. Cost of crossing the spread?`, U.chkNum(v, { tol: .005 }), v.toFixed(2), { sol: `Buy at the ask, sell at the bid: cost = quantity × spread = ${n} × ${sp.toFixed(2)} = <b>${v.toFixed(2)}</b>.` }); });
  const SCEN3 = [['condition', 'positive test'], ['loaded die', 'a six'], ['defective part', 'failed inspection'], ['up-move day', 'buy signal'], ['fraud', 'alert'], ['informed trader', 'large aggressive order']];
  G.defGen('ld_bayes3', 'Bayes scenarios (natural frequencies)', () => { const x = U.pick(SCEN3); const N = U.pick([1000, 10000]); const pr = U.pick([1, 2, 5, 10, 20, 25, 40]); const se = U.pick([60, 70, 80, 90, 95, 99]); const fp = U.pick([1, 2, 5, 10, 20, 30]); const A = N * pr / 100, TP = A * se / 100, FP = (N - A) * fp / 100; const fr = U.fr(Math.round(TP * 100), Math.round((TP + FP) * 100)); const nm = x;
    return G.typed(`In a population of ${N.toLocaleString('en-GB')}, ${pr}% have the property “${nm[0]}”. Among those, ${se}% show “${nm[1]}”; among the others, ${fp}% show it too. Given “${nm[1]}”, what is the probability of “${nm[0]}”?`, U.chkProb(TP / (TP + FP), 3), fr.toString(), { sol: `Natural frequencies: ${A} have it, of whom ${TP} show the signal; ${N - A} do not, of whom ${FP} show it anyway. $P = \\frac{${TP}}{${TP}+${FP}} = ${fr.tex ? fr.tex() : fr} \\approx ${(TP / (TP + FP)).toFixed(4)}$.`, formatHint: { en: 'fraction or decimal (≥ 3 d.p.)', tr: 'kesir veya ondalık (≥ 3 basamak)' } }); });

})(window);
