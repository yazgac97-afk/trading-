/* ===== Mako Trading — Aptitude (37 MCQ / 15 min) + Codility style generators ===== */
(function (G) {
  'use strict';
  const U = G.U, V = G.V, def = G.defGen, mcq = G.mcq, mcqNum = G.mcqNum;

  def('mk_balance', 'Ratios', () => {
    const things = U.pick([['apples', 'pears', 'plums'], ['red counters', 'blue counters', 'green counters'], ['gold coins', 'silver coins', 'bronze coins'], ['bricks', 'tiles', 'blocks']]);
    let a, b, c, d, n, ans;
    do { a = U.ri(2, 5); b = U.ri(2, 6); c = U.ri(2, 6); d = U.ri(2, 4); n = a * c * U.ri(1, 4); ans = n / a * b / c * d; } while (!Number.isInteger(ans) || a === b || c === d || ans > 200);
    const q = `On a balance scale, ${a} ${things[0]} weigh the same as ${b} ${things[1]}, and ${c} ${things[1]} weigh the same as ${d} ${things[2]}.<br><br>How many ${things[2]} weigh the same as ${n} ${things[0]}?`;
    return mcqNum(q, ans, () => U.pick([n / a * b, n * d / c, ans * 2, ans / 2, ans + U.ri(-4, 4), n]).valueOf(), 5, x => String(x),
      { sol: `$${n}$ ${things[0]} $= ${n}\\cdot\\frac{${b}}{${a}} = ${n / a * b}$ ${things[1]} $= ${n / a * b}\\cdot\\frac{${d}}{${c}} = ${ans}$ ${things[2]}.` });
  });

  def('mk_syllogism', 'Logic', () => {
    const w = U.sample(['marps', 'tulls', 'vexes', 'glints', 'brombs', 'quells', 'snorks', 'plinths', 'drabs', 'frells'], 3);
    const forms = [
      [`All ${w[0]} are ${w[1]}.`, `All ${w[1]} are ${w[2]}.`, `All ${w[0]} are ${w[2]}.`, 'Yes', 'Transitivity: every ' + w[0].slice(0, -1) + ' is a ' + w[1].slice(0, -1) + ', and every one of those is a ' + w[2].slice(0, -1) + '.'],
      [`All ${w[0]} are ${w[1]}.`, `All ${w[2]} are ${w[1]}.`, `All ${w[0]} are ${w[2]}.`, 'No', 'Both groups sit inside ' + w[1] + ', but they need not overlap at all.'],
      [`Some ${w[0]} are ${w[1]}.`, `All ${w[1]} are ${w[2]}.`, `Some ${w[0]} are ${w[2]}.`, 'Yes', 'The ' + w[0] + ' that are ' + w[1] + ' are also ' + w[2] + '.'],
      [`No ${w[0]} are ${w[1]}.`, `All ${w[2]} are ${w[1]}.`, `No ${w[2]} are ${w[0]}.`, 'Yes', 'Every ' + w[2].slice(0, -1) + ' is a ' + w[1].slice(0, -1) + ', and no ' + w[1].slice(0, -1) + ' is a ' + w[0].slice(0, -1) + '.'],
      [`Some ${w[0]} are ${w[1]}.`, `Some ${w[1]} are ${w[2]}.`, `Some ${w[0]} are ${w[2]}.`, 'No', 'The two "some" groups can be different members of ' + w[1] + '.'],
      [`All ${w[0]} are ${w[1]}.`, `No ${w[1]} are ${w[2]}.`, `No ${w[0]} are ${w[2]}.`, 'Yes', 'Every ' + w[0].slice(0, -1) + ' is a ' + w[1].slice(0, -1) + ', and none of those is a ' + w[2].slice(0, -1) + '.'],
      [`All ${w[0]} are ${w[1]}.`, `Some ${w[1]} are ${w[2]}.`, `Some ${w[0]} are ${w[2]}.`, 'No', 'The ' + w[1] + ' that are ' + w[2] + ' may all be outside ' + w[0] + '.'],
    ];
    const f = U.pick(forms);
    return G.mcqFixed(`Assume both of the following statements are true:<br><br>${f[0]}<br>${f[1]}<br><br>Does it necessarily follow that: ${f[2]}`, ['Yes', 'No'], f[3] === 'Yes' ? 0 : 1, { sol: f[4] });
  });

  def('mk_compound', 'Interest', () => {
    const P = U.pick([100, 120, 150, 200, 250, 300, 400, 500]), r = U.pick([2, 3, 4, 5, 6]), n = U.ri(2, 6), cur = U.pick(['€', '$', '£']);
    const A = Math.round(P * Math.pow(1 + r / 100, n)); const simple = Math.round(P * (1 + r * n / 100));
    return mcqNum(`If I borrow ${cur}${P} with a ${r}% rate of interest, compounded annually, how much will I have to pay back in ${n} years, rounded to the nearest integer?`, A,
      () => U.pick([simple, A + U.ri(1, 6), A - U.ri(1, 6), Math.round(P * Math.pow(1 + r / 100, n + 1)), Math.round(P * Math.pow(1 + r / 100, n - 1))]), 5, String,
      { sol: `$A = ${P}\\,(1+${r / 100})^{${n}} \\approx ${U.fix(P * Math.pow(1 + r / 100, n), 2)} \\to ${A}$` });
  });

  const WORDS5 = ['WINTER', 'PUZZLE', 'SILVER', 'MARKET', 'TRADER', 'FROST', 'PRICE', 'QUOTE', 'HEDGE', 'BONDS', 'STOCK', 'FLOWER', 'BRIDGE', 'CASTLE', 'GARDEN', 'PLANET'];
  def('mk_code', 'Letter codes', () => {
    const rules = [
      { f: i => (i % 2 ? -1 : 1), d: 'letters alternately move +1, −1' },
      { f: i => i + 1, d: 'the k-th letter moves forward k places' },
      { f: () => 2, d: 'every letter moves forward 2' },
      { f: () => -1, d: 'every letter moves back 1' },
      { f: i => (i % 2 ? 2 : -2), d: 'letters alternately move −2, +2' },
    ];
    const r = U.pick(rules); let [w1, w2] = U.sample(WORDS5, 2); if (w2.length > 5) w2 = w2.slice(0, 5);
    const c1 = U.shiftWord(w1, r.f), c2 = U.shiftWord(w2, r.f);
    const wrong = [U.shiftWord(w2, i => r.f(i) + 1), U.shiftWord(w2, i => r.f(i) - 1), U.shiftWord(w2, i => -r.f(i)), U.shiftWord(w2, i => r.f(i + 1)), U.shiftWord(w2.split('').reverse().join(''), r.f), U.shiftWord(w2, i => r.f(i) + (i === 2 ? 1 : 0))];
    return mcq(`In a certain code, ${w1} is written as ${c1}.<br><br>Using the same code, how would ${w2} be written?`, c2, wrong, 5, { sol: `Rule: ${r.d}. Applying it to ${w2} gives ${c2}.` });
  });

  def('mk_fish', 'Algebra', () => {
    const h = U.ri(3, 12); const k = U.pick([2, 3, 4]);
    // tail = h + body/k ; body = h + tail  => body = h + h + body/k => body(1-1/k) = 2h
    const body = 2 * h * k / (k - 1); if (!Number.isInteger(body)) return GEN_RETRY('mk_fish');
    const tail = h + body / k; const tot = h + tail + body; const fr = k === 2 ? 'half' : k === 3 ? 'one-third' : 'one-quarter';
    return mcqNum(`A fish has a ${h} cm head. The tail is as long as the head plus ${fr} of the body. The body is as long as the head and tail combined. What is the total length of the fish?`, tot,
      () => U.pick([tot - h, body, tot + h, 2 * body, tot - 2 * h, tot + 2]), 5, String, { sol: `Let $B$ be the body. $T = ${h} + B/${k}$ and $B = ${h} + T = ${2 * h} + B/${k}$, so $B = ${body}$, $T = ${tail}$, total $= ${h}+${tail}+${body} = ${tot}$ cm.` });
  });
  const GEN_RETRY = name => G.GEN[name]();

  def('mk_overtake', 'Riddles', () => {
    const v = U.pick([
      ['You are running in a cross-country race. You overtake the runner in last place.<br><br>What position are you in now?', 'It is not possible', ['Second to last place', 'Last place', 'It depends how many runners there are', 'First place'], 'Nobody can be behind the last runner, so you cannot overtake them.'],
      ['You are running in a race and you overtake the person in second place.<br><br>What position are you in now?', 'Second', ['First', 'Third', 'It depends how many runners there are', 'It is not possible'], 'You take the place of the runner you passed: second.'],
      ['In a queue you let the person directly behind you go ahead of you. If you were fifth, what position are you in now?', 'Sixth', ['Fifth', 'Fourth', 'Seventh', 'It is not possible'], 'One person moves in front of you, so you drop one place.'],
    ]);
    return mcq(v[0], v[1], v[2], 4, { sol: v[3] });
  });

  def('mk_seesaw', 'Physics', () => {
    let m1, d1, d2, m2; do { m1 = U.ri(5, 40); d1 = U.ri(2, 6); d2 = U.ri(1, 6); m2 = m1 * d1 / d2; } while (!Number.isInteger(m2) || d1 === d2);
    return mcqNum(`A seesaw is pivoted at its centre. On one side, a crate of ${m1}kg sits ${d1}m from the pivot. On the other side, a second crate sits ${d2}m from the pivot, and the beam balances.<br><br>What is the mass of the second crate?`, m2,
      () => U.pick([m1 * d2 / d1, m1, m1 * d1, m2 + U.ri(1, 5), m2 - U.ri(1, 5), m1 + d1 - d2]), 5, x => String(U.round(x, 1)), { sol: `Moments balance: $${m1}\\times${d1} = m\\times${d2}$, so $m = ${m2}$ kg.` });
  });

  def('mk_bets', 'Algebra', () => {
    const names = U.sample([['Alex', 'Jordan'], ['Sam', 'Robin'], ['Diana', 'Charlie'], ['Priya', 'Tom']], 1)[0]; const s = U.pick([1, 2, 5]); const w = U.ri(2, 6); const net = s * U.ri(2, 8);
    // B wins t-w, net for B = s*(t-w) - s*w = net -> t = net/s + 2w
    const t = net / s + 2 * w;
    return mcqNum(`${names[0]} and ${names[1]} bet £${s} against each other on each stock pick, and whoever picked the better stock takes the stake. ${names[0]} won ${w} picks but ${names[1]} ended with a net gain of £${net}. How many picks did they bet on in total?`, t,
      () => U.pick([t - w, t + w, net / s + w, t + 1, t - 1, net / s]), 5, String, { sol: `${names[1]} won $t-${w}$ picks: $${s}(t-${w}) - ${s}\\cdot${w} = ${net}$, so $t = ${t}$.` });
  });

  def('mk_dayago', 'Calendar', () => {
    const today = U.ri(0, 6); const n = U.pick([365, 100, 50, 1000, 30, 45, 200, 366]); const ans = ((today - n) % 7 + 7) % 7;
    return mcq(`Today is ${U.dayNames[today]}. What day of the week was it ${n} days ago?`, U.dayNames[ans], U.dayNames.filter((d, i) => i !== ans), 5, { sol: `$${n} \\bmod 7 = ${n % 7}$, so go back ${n % 7} day(s) from ${U.dayNames[today]}: ${U.dayNames[ans]}.` });
  });

  def('mk_coins', 'Integer equations', () => {
    let a, b, T, sols; do { a = U.ri(4, 9); b = U.ri(a + 1, a + 4); T = U.ri(30, 80); sols = []; for (let x = 1; x * a < T; x++) { const r = T - x * a; if (r > 0 && r % b === 0) sols.push(x); } } while (sols.length !== 1);
    const x = sols[0], y = (T - a * x) / b;
    return mcqNum(`A machine dispenses parts in only two sizes: ${a}g and ${b}g. A customer buys some of each and the total comes to exactly ${T}g, using at least one of each size.<br><br>How many of the ${a}g parts did they buy?`, x,
      () => U.pick([y, x + 1, x - 1, x + 2, Math.floor(T / a), x + y]), 5, String, { sol: `Try $${a}x + ${b}y = ${T}$ with $x,y\\geq1$: only $x=${x}, y=${y}$ works.` });
  });

  def('mk_ratio', 'Ratios', () => {
    const a = U.ri(1, 5), b = U.ri(a + 1, 9); const unit = U.ri(2, 15); const tot = unit * (a + b); const cur = U.pick(['$', '£', '€']);
    return mcqNum(`${cur}${tot} from a portfolio is divided between two funds in the ratio ${a} : ${b}.<br><br>How much does the larger share come to?`, unit * b,
      () => U.pick([unit * a, tot / 2, unit * (b - a), unit * b + unit, tot - unit, unit]), 5, String, { sol: `One part $= ${tot}/(${a}+${b}) = ${unit}$, larger share $= ${b}\\times${unit} = ${unit * b}$.` });
  });

  def('mk_die', 'Spatial', () => {
    const top = U.ri(1, 6); const v = U.pick(['top', 'front']);
    return mcqNum(`On a standard six-sided die, the numbers on opposite faces always add up to 7. A die is resting on a table showing ${top} on its ${v === 'top' ? 'top face' : 'top face'}.<br><br>What number is face down on the table?`, 7 - top,
      () => U.ri(1, 6), 5, String, { sol: `Opposite faces sum to 7: $7 - ${top} = ${7 - top}$.` });
  });

  def('mk_lastdigit', 'Number sense', () => {
    const b = U.ri(2, 19), e = U.ri(5, 60); const ld = Number(BigInt(b) ** BigInt(e) % 10n);
    return mcqNum(`What is the last digit of $${b}^{${e}}$?`, ld, () => U.ri(0, 9), 5, String, { sol: `Last digits of powers of ${b % 10} repeat with a short cycle; $${e}$ falls on last digit ${ld}.` });
  });

  def('mk_boat', 'Speed', () => {
    let v, c, d; do { v = U.pick([20, 25, 30, 40]); c = U.pick([5, 10, 15]); d = U.pick([10, 12, 15, 20, 24, 30]); } while (c >= v);
    const still = 2 * d / v * 60; const now = (d / (v - c) + d / (v + c)) * 60; if (!Number.isInteger(now) || !Number.isInteger(still)) return GEN_RETRY('mk_boat');
    return mcqNum(`A boat travels up the river to the next town and straight back, travelling at ${v} km/h in still water. On a still day the whole round trip takes ${still} minutes.<br><br>Today there is a steady ${c} km/h current, so the outward leg is made at ${v - c} km/h against it and the return leg at ${v + c} km/h with it. How long does the round trip take now (minutes)?`, now,
      () => U.pick([still, still + c, now + 10, now - 10, Math.round(2 * d / (v - c) * 60)]), 5, String, { sol: `Distance each way $= ${v}\\times\\frac{${still / 2}}{60} = ${d}$ km. Time $= \\frac{${d}}{${v - c}} + \\frac{${d}}{${v + c}}$ h $= ${now}$ min.` });
  });

  def('mk_roundrobin', 'Combinatorics', () => {
    const n = U.ri(8, 30), k = U.ri(1, 3); const g = U.C(n, 2) * k;
    return mcqNum(`In a chess tournament there are ${n} players who each play every other player ${k === 1 ? 'once' : k === 2 ? 'twice' : 'three times'}. How many games are played in the tournament in total?`, g,
      () => U.pick([g - 1, g + 1, g - 2, g + 2]), 5, String, { sol: `$\\binom{${n}}{2}\\times ${k} = ${U.C(n, 2)}\\times${k} = ${g}$.`, fixedSort: true });
  });

  def('mk_daypuzzle', 'Calendar', () => {
    const steps = []; let off = 0; const parts = [];
    const ops = [[-1, 'the day before'], [-1, 'the day immediately before'], [1, 'the day after'], [-2, 'two days before'], [2, 'two days after'], [-3, 'three days before'], [3, 'three days after']];
    const k = U.ri(3, 5); for (let i = 0; i < k; i++) { const o = U.pick(ops); parts.push(o[1]); off += o[0]; }
    const base = U.ri(0, 6); const ans = ((base + off) % 7 + 7) % 7;
    const q = `What day is ${parts.map((p, i) => i === 0 ? p : 'the day ' + p.replace(/^the day /, '')).join(' ')} ${U.dayNames[base]}?`.replace(/the day the day/g, 'the day');
    return mcq(q, U.dayNames[ans], U.dayNames.filter((_, i) => i !== ans), 5, { sol: `Net shift $= ${off >= 0 ? '+' : ''}${off}$ days from ${U.dayNames[base]} → ${U.dayNames[ans]}.` });
  });

  def('mk_avg', 'Averages', () => {
    const n = U.ri(4, 9), a = U.ri(15, 40); let x, na; do { x = U.ri(a - 10, a + 30); na = (n * a + x) / (n + 1); } while (!Number.isInteger(na) || na === a);
    return mcqNum(`Across ${n} match scores, a player averages ${a}. A further match scores ${x}.<br><br>What is the new average across all ${n + 1}?`, na, () => na + U.pick([-2, -1, 1, 2, 3]), 5, String, { sol: `$(${n}\\times${a}+${x})/${n + 1} = ${n * a + x}/${n + 1} = ${na}$.` });
  });

  def('mk_finalneeded', 'Averages', () => {
    const n = U.ri(5, 10), a = U.ri(15, 30), t = a + U.ri(1, 3); const x = t * (n + 1) - n * a;
    return mcqNum(`Across ${n} monthly returns, a fund averages ${a}. There is one month left.<br><br>What must that final month score for the average across all ${n + 1} to be ${t}?`, x, () => U.pick([t, x + n, x - 1, x + 1, a + t]), 5, String, { sol: `Total needed $= ${t}\\times${n + 1} = ${t * (n + 1)}$; already $${n * a}$; final $= ${x}$.` });
  });

  def('mk_pctpct', 'Percentages', () => {
    const N = U.pick([800, 1000, 1200, 1600, 2000, 2400]); const p1 = U.pick([20, 25, 40, 50, 75]); const p2 = U.pick([10, 20, 25, 50]); const ans = N * p1 / 100 * p2 / 100;
    return mcqNum(`Of ${N} orders on a book, ${p1}% are limit orders. Of those, ${p2}% are for more than 1,000 shares.<br><br>How many are limit orders for more than 1,000 shares?`, ans, () => U.pick([N * p1 / 100, N * p2 / 100, N - ans, ans * 2, N * (p1 + p2) / 100]), 5, String, { sol: `$${N}\\times${p1 / 100}\\times${p2 / 100} = ${ans}$.` });
  });

  const SENT = ['Investment banking analysts work through weekends often in small teams preparing detailed financial models for upcoming merger and acquisition transactions worth billions.',
    'Market makers quote both a bid and an offer so that other traders can always find someone willing to take the other side of a trade.',
    'The central bank surprised markets on Thursday by cutting its main policy rate a full quarter point earlier than most economists expected.',
    'Option prices rise when traders expect larger moves because the chance of finishing deep in the money increases for both calls and puts.',
    'A careful trader writes down every position at the end of the day and checks it against the clearing statement the next morning.'];
  def('mk_wordcount', 'Attention', () => {
    const s = U.pick(SENT); const n = s.split(/\s+/).length;
    return mcqNum(`${s} How many words are in the sentence preceding this one?`, n, () => n + U.pick([-3, -2, -1, 1, 2, 3]), 5, String, { sol: `Counting each word gives ${n}.` });
  });

  def('mk_exampts', 'Arithmetic', () => {
    const n = U.pick([12, 18, 24, 30, 36]); const a = U.ri(2, 6), b = U.ri(3, 8), c = U.ri(1, 4); const tot = n / 3 * a + n / 2 * b + n / 6 * c;
    return mcqNum(`If a student answers ${n} exam questions and scores ${a} points on a third of the questions, ${b} points on half of the questions, and ${c} points on all the rest, how many total points did they score?`, tot, () => tot + U.pick([-2, -1, 1, 2, 3, -3]), 5, String, { sol: `$${n / 3}\\cdot${a} + ${n / 2}\\cdot${b} + ${n / 6}\\cdot${c} = ${tot}$.` });
  });

  def('mk_swim', 'Rates', () => {
    const h = U.pick([2, 3, 4, 5, 6]), a = U.pick([2, 3, 4]), b = U.pick([3, 4, 5, 6]); const half = h * 60 / 2; if (half % a || half % b || a === b) return GEN_RETRY('mk_swim'); const tot = half / a + half / b;
    return mcqNum(`If I swim for ${h} hours and complete a length of the pool every ${a} minutes on average for the first half of the time and every ${b} minutes on average for the second half, how many lengths will I complete in total?`, tot, () => U.pick([h * 60 / a, h * 60 / b, Math.round(h * 60 / ((a + b) / 2)), tot + 10, tot - 10]), 5, String, { sol: `$${half}/${a} + ${half}/${b} = ${half / a} + ${half / b} = ${tot}$.` });
  });

  def('mk_oddnum', 'Number sense', () => {
    const t = U.ri(0, 2); let set, odd, why;
    if (t === 0) { const sq = U.sample([16, 25, 36, 49, 64, 81, 100, 121, 144, 169, 196], 3); odd = U.pick([112, 120, 98, 150, 130]); set = U.shuffle([...sq, odd]); why = `${sq.join(', ')} are perfect squares; ${odd} is not.`; }
    else if (t === 1) { const pr = U.sample([13, 17, 19, 23, 29, 31, 37, 41], 3); odd = U.pick([21, 27, 33, 39, 49, 51]); set = U.shuffle([...pr, odd]); why = `${odd} is not prime (the others are).`; }
    else { const cu = U.sample([8, 27, 64, 125, 216], 3); odd = U.pick([36, 81, 100, 49]); set = U.shuffle([...cu, odd]); why = `${odd} is not a perfect cube.`; }
    return mcq(`Which of these numbers is the odd one out?<br><br>${set.join(', ')}`, String(odd), set.filter(x => x !== odd).map(String), 4, { sol: why });
  });

  def('mk_order', 'Logic', () => {
    const P = U.sample(['A', 'B', 'C', 'D', 'E', 'F', 'G'], 5); // true order P[0]..P[4]
    const clues = `${P[2]} finished before ${P[3]}, but behind ${P[0]}. ${P[1]} finished behind ${P[0]} but before ${P[2]}. ${P[4]} finished last.`;
    const right = P.join(', ');
    const wr = [[P[0], P[2], P[1], P[3], P[4]], [P[1], P[0], P[2], P[3], P[4]], [P[0], P[1], P[3], P[2], P[4]], [P[2], P[0], P[1], P[3], P[4]], [P[0], P[1], P[2], P[4], P[3]]].map(x => x.join(', '));
    return mcq(`Five people were in a race. ${clues} What was the finishing order?`, right, wr, 5, { sol: `${P[0]} is ahead of ${P[1]} and ${P[2]}; ${P[1]} is before ${P[2]}; ${P[2]} before ${P[3]}; ${P[4]} last: ${right}.` });
  });

  def('mk_venn', 'Sets', () => {
    const N = U.pick([60, 80, 100, 120]); const a = U.ri(Math.ceil(N / 3), N * 0.7 | 0), b = U.ri(Math.ceil(N / 3), N * 0.7 | 0); const nei = U.ri(2, 15); const both = a + b - (N - nei); if (both < 1 || both > Math.min(a, b)) return GEN_RETRY('mk_venn');
    return mcqNum(`In a group of ${N} candidates, ${a} passed the maths section and ${b} passed the logic section. ${nei} did neither.<br><br>How many did both?`, both, () => U.pick([both + nei, a + b - N, both - 2, both + 3, nei]), 5, String, { sol: `$${a}+${b}-x = ${N}-${nei}$ ⇒ $x = ${both}$.` });
  });

  def('mk_primes', 'Number sense', () => {
    if (U.chance(.5)) { const n = U.ri(4, 8); const s = U.sum(U.primes(n)); return mcqNum(`What is the sum of the first ${n} prime numbers?`, s, () => s + U.pick([-2, 1, 2, 5, -5, 7]), 5, String, { sol: `${U.primes(n).join(' + ')} = ${s}` }); }
    const a = U.ri(20, 90); const k = U.pick([1, 2]); let p = U.nextPrime(a); if (k === 2) p = U.nextPrime(p); const s = a + p;
    return mcqNum(`What is the sum of ${a} and the ${k === 1 ? 'next' : 'second'} prime number after it?`, s, () => s + U.pick([-4, -2, 2, 4, 6, 1]), 5, String, { sol: `The ${k === 1 ? 'next' : 'second'} prime after ${a} is ${p}; $${a}+${p} = ${s}$.` });
  });

  def('mk_sink', 'Rates', () => {
    const V0 = U.pick([60, 80, 100, 120, 150, 180]); const c = U.ri(5, 15), h = U.ri(4, 12); const never = U.chance(.3); const d = never ? c + h + U.ri(0, 6) : U.ri(3, c + h - 2);
    const net = c + h - d; const t = net > 0 ? V0 / net : null; if (!never && !Number.isInteger(t)) return GEN_RETRY('mk_sink');
    const ans = never ? 'It never fills' : String(t);
    const wr = never ? [V0 / (c + h) | 0, Math.round(V0 / Math.abs(net || 1)), 7, 20].map(String) : ['It never fills', String(Math.round(V0 / (c + h))), String(t + 2), String(t - 1)];
    return mcq(`A sink holds ${V0} litres. The cold tap runs at ${c} litres per minute and the hot tap at ${h} litres per minute, but the plug has been left out and the drain empties at ${d} litres per minute.<br><br>Starting from empty, how long does the sink take to fill (minutes)?`, ans, wr, 5, { sol: never ? `In $= ${c + h}$ L/min ≤ out $= ${d}$ L/min, so the level never rises.` : `Net $= ${c}+${h}-${d} = ${net}$ L/min; $${V0}/${net} = ${t}$ minutes.` });
  });

  def('mk_portfolio', 'Sets', () => {
    const N = U.pick([100, 120, 150, 160, 200]); const L = U.ri(N * .3 | 0, N * .7 | 0), S = N - L; const lo = U.ri(N * .2 | 0, N * .35 | 0), hi = U.ri(N * .15 | 0, N * .35 | 0), me = N - lo - hi;
    const ans = Math.min(lo, L); // keep long & non-high: low risk among longs at most min(lo, L)
    return mcqNum(`A quantitative hedge fund portfolio contains ${N} positions.<br>There are ${L} long positions and ${S} short positions.<br>Risk analysis shows ${lo} low-risk positions, ${me} medium-risk positions, and ${hi} high-risk positions.<br>New risk limits require liquidating all short positions and all high-risk positions.<br><br>What is the maximum number of low-risk positions that can remain in the portfolio?`, ans,
      () => U.pick([lo - (S > lo ? lo : S), L - hi, Math.max(0, lo - S), L, lo + me, S]), 5, String, { sol: `Only long low-risk positions survive. At most all ${lo} low-risk positions are long if $${L}\\geq${lo}$: max $= \\min(${lo},${L}) = ${ans}$.` });
  });

  def('mk_knockout', 'Logic', () => {
    const n = U.pick([16, 24, 32, 40, 64, 50, 100]); return mcqNum(`${n} players enter a knockout tennis tournament. Every match knocks the loser out, and the tournament runs until one winner remains.<br><br>How many matches are played in total?`, n - 1, () => U.pick([n, n / 2, Math.log2(n) | 0, n + 1, 2 * n - 1]), 5, String, { sol: `Each match eliminates exactly one player; ${n - 1} must be eliminated.` });
  });

  def('mk_vane', 'Spatial', () => {
    const dirs = ['North', 'North-East', 'East', 'South-East', 'South', 'South-West', 'West', 'North-West'];
    const s = U.ri(0, 7) & ~1; const a = U.pick([90, 180, 45, 135]), da = U.pick(['clockwise', 'anticlockwise']), b = U.pick([45, 90, 135]), db = U.pick(['clockwise', 'anticlockwise']);
    const step = (deg, d) => (d === 'clockwise' ? 1 : -1) * deg / 45; const e = ((s + step(a, da) + step(b, db)) % 8 + 8) % 8;
    return mcq(`A weather vane is pointing ${dirs[s]}. It is turned ${a}° ${da}, then ${b}° ${db}.<br><br>Which way is it pointing now?`, dirs[e], dirs.filter((_, i) => i !== e), 5, { sol: `Net turn: ${step(a, da) * 45 + step(b, db) * 45}° (clockwise positive) from ${dirs[s]} → ${dirs[e]}.` });
  });

  def('mk_paint', 'Area', () => {
    const w = U.ri(3, 8), l = U.ri(4, 10), h = U.pick([2.5, 3]); const door = 2; const cov = U.pick([5, 6, 8, 10]);
    const area = 2 * (w + l) * h - door; const tins = Math.ceil(area / cov);
    return mcqNum(`A room measures ${w}m by ${l}m, with a ceiling ${h}m high. It has no windows and a single door measuring 1m by 2m. Only the walls are to be painted, not the ceiling or the floor, and the door itself is not painted.<br><br>One tin of paint covers ${cov} square metres. How many tins must be bought?`, tins,
      () => U.pick([Math.ceil((area + door) / cov), Math.floor(area / cov), Math.ceil((area + w * l) / cov), tins + 1, tins + 2]), 5, String, { sol: `Walls $= 2(${w}+${l})\\times${h} - 2 = ${area}$ m²; $${area}/${cov} = ${U.fix(area / cov, 2)}$ → ${tins} tins.` });
  });

  const PAIRS = { cause: [['Heat', 'Expansion'], ['Lightning', 'Thunder'], ['Rain', 'Flood'], ['Spark', 'Fire'], ['Virus', 'Illness'], ['Drought', 'Famine']], opp: [['Hot', 'Cold'], ['Buy', 'Sell'], ['Rise', 'Fall'], ['Bid', 'Offer'], ['Win', 'Lose']], part: [['Wheel', 'Car'], ['Page', 'Book'], ['Key', 'Keyboard'], ['Leaf', 'Tree']] };
  def('mk_oddpair', 'Verbal', () => {
    const kinds = Object.keys(PAIRS); const main = U.pick(kinds); const other = U.pick(kinds.filter(k => k !== main));
    const three = U.sample(PAIRS[main], 3); const odd = U.pick(PAIRS[other]); const all = U.shuffle([...three, odd]);
    const lab = all.map((p, i) => `${'ABCD'[i]}. ${p[0]} and ${p[1]}`); const ai = all.indexOf(odd);
    const name = { cause: 'cause and effect', opp: 'opposites', part: 'part and whole' };
    return G.mcqFixed(`Which pair is the odd one out?<br><br>${lab.join('<br>')}`, ['A', 'B', 'C', 'D'], ai, { sol: `Three pairs are ${name[main]}; ${odd[0]} and ${odd[1]} are ${name[other]}.` });
  });

  def('mk_fold', 'Spatial', () => {
    const k = U.ri(1, 4); const holes = Math.pow(2, k); const word = ['once', 'twice', '3 times', '4 times'][k - 1];
    return mcqNum(`A square sheet of paper is folded in half ${word}, each fold across the whole sheet. With the paper still folded, a single hole is punched straight through the stack.<br><br>How many holes are there when the paper is unfolded?`, holes, () => U.pick([k, 2 * k, holes / 2, holes * 2, k * k, holes + 1]), 5, String, { sol: `Each fold doubles the layers: $2^{${k}} = ${holes}$.` });
  });

  def('mk_cogs', 'Spatial', () => {
    const n = U.ri(5, 40); const d1 = U.pick(['clockwise', 'anti-clockwise']); const same = n % 2 === 1; const ans = same ? d1 : (d1 === 'clockwise' ? 'anti-clockwise' : 'clockwise');
    const cap = s => s[0].toUpperCase() + s.slice(1);
    return mcq(`There are ${n} connecting cogs laid out in a line. If the first cog is rotated ${d1}, what direction does the ${U.ordinal(n)} cog rotate in?`, cap(ans), ['Clockwise', 'Anti-clockwise', "Can't tell"].filter(x => x !== cap(ans)), 3, { sol: `Neighbouring cogs alternate; odd-numbered cogs turn like the first. Cog ${n} is ${n % 2 ? 'odd' : 'even'}.` });
  });

  def('mk_rank', 'Logic', () => {
    const p = U.sample(['Hayden', 'Rowan', 'Riley', 'Cameron', 'Morgan', 'Avery', 'Quinn'], 5);
    // p0 > p1 > p2, p1 > p3 ; p4 < p3  -> p0 > p4 always (Yes). Variant: compare p2 vs p4 -> unknown
    const v = U.ri(0, 1);
    const stem = `${p[0]} scored higher than ${p[1]}. ${p[1]} scored higher than ${p[2]} and ${p[3]}. ${p[4]} scored lower than ${p[3]}. ${p[2]} joins the investment club.`;
    if (v === 0) return mcq(`${stem} Does ${p[4]} score higher than ${p[0]}?`, 'No', ['Yes', 'Not enough information to answer'], 3, { sol: `${p[0]} > ${p[1]} > ${p[3]} > ${p[4]}, so ${p[4]} is below ${p[0]}. The club is irrelevant.` });
    return mcq(`${stem} Does ${p[4]} score higher than ${p[2]}?`, 'Not enough information to answer', ['Yes', 'No'], 3, { sol: `${p[2]} and ${p[4]} are only both known to be below ${p[1]}; their order is not fixed.` });
  });

  def('mk_ages', 'Algebra', () => {
    const sis = U.pick([30, 40, 45, 50, 25]); const pct = U.pick([20, 10, 25, 40]); const j = sis * (1 - pct / 100); const k = U.pick([2, 3, 4]); const g = j * k; if (!Number.isInteger(j)) return GEN_RETRY('mk_ages');
    return mcqNum(`Jacob is one ${k === 2 ? 'half' : k === 3 ? 'third' : 'quarter'} the age of his grandmother, and ${pct}% younger than his sister. If Jacob's sister is ${sis} years old, how old is Jacob's grandmother?`, g, () => U.pick([sis * k, g + k, g - k, j, Math.round(sis * (1 - pct / 100 + .05) * k)]), 5, String, { sol: `Jacob $= ${sis}\\times${1 - pct / 100} = ${j}$; grandmother $= ${k}\\times${j} = ${g}$.` });
  });

  def('mk_cube', 'Cube folding', () => {
    const lv = G.CUBE_LEVEL || 3; const c = V.cubeQuestion(lv);
    return { kind: 'mcq', diff: lv, meta: { cube: { cells: c.cells, pats: c.pats, sigs: c.sigs } }, q: 'The flat net below folds up into a cube.<br><br>Which of the five cubes could it make?', visual: `<div class="vis-center">${V.netSVG(c.cells, c.pats)}</div>`, options: c.options, answer: c.answer, optStyle: 'img', labels: 'ABCDE',
      sol: 'Opposite faces of the net (one square apart in a straight line) can never be seen together, and every visible face must keep the orientation it has relative to its neighbours on the net. Only the marked cube passes both checks.' };
  });


  // ---------------- v2 families (distractors = typical mistakes) ----------------
  def('mk_simple', 'Interest', () => {
    const P = U.pick([200, 400, 500, 800, 1000, 1200, 1500, 2000]), r = U.pick([2, 3, 4, 5, 6, 8]), n = U.ri(2, 6), cur = U.pick(['€', '$', '£']);
    const I = P * r * n / 100; const tot = P + I; const comp = Math.round(P * Math.pow(1 + r / 100, n));
    return mcqNum(`${cur}${P} is deposited at ${r}% simple interest per year. What is the balance after ${n} years?`, tot,
      () => U.pick([I, comp, P + P * r / 100, tot + P * r / 100, P * (1 + r / 100) * n]), 5, String,
      { sol: `Simple interest is paid on the original principal only: $I = P\\,r\\,n = ${P}\\times${r / 100}\\times${n} = ${I}$, balance $= ${P} + ${I} = ${tot}$.`, mistakes: ['Giving only the interest (' + I + ') instead of the balance', 'Compounding (' + comp + ') when the rate is simple'] });
  });
  def('mk_pctchange', 'Percentages', () => {
    let a, b; do { a = U.ri(4, 40) * 5; b = a + U.ri(-12, 16) * 5; } while (b <= 0 || b === a || !Number.isInteger((b - a) / a * 1000));
    const pc = U.round((b - a) / a * 100, 1); const wrong = U.round((b - a) / b * 100, 1);
    return mcqNum(`A share price moves from ${a} to ${b}. What is the percentage change?`, pc, () => U.pick([wrong, -pc, U.round(pc / 2, 1), b - a, U.round(pc + 5, 1)]), 5, x => (x > 0 ? '+' : '') + x + '%',
      { sol: `Percentage change uses the OLD value as the denominator: $\\frac{${b} - ${a}}{${a}} = ${pc}\\%$.`, mistakes: ['Dividing by the new value gives ' + wrong + '%'] });
  });
  def('mk_proportion', 'Ratios', () => {
    let w, d, W; do { w = U.ri(3, 12); d = U.ri(2, 9); W = U.ri(2, 15); } while (w === W || !Number.isInteger(d * W / w * 1) && (d * W) % w);
    const ans = U.round(d * W / w, 2); const inv = U.round(d * w / W, 2);
    return mcqNum(`If ${w} identical machines fill an order in ${d} hours, how many hours would ${W} of the same machines take for the same order?`, inv, () => U.pick([ans, d, inv + 1, U.round(inv * 2, 2), d + W - w]), 5, x => String(U.round(x, 2)),
      { sol: `More machines → less time (inverse proportion): $t = \\frac{${w}\\times${d}}{${W}} = ${inv}$ h.`, mistakes: ['Treating it as direct proportion gives ' + ans] });
  });
  def('mk_wavg', 'Averages', () => {
    const n1 = U.ri(10, 30), n2 = U.ri(10, 30), a1 = U.ri(50, 80), a2 = U.ri(60, 95); const v = U.round((n1 * a1 + n2 * a2) / (n1 + n2), 2);
    return mcqNum(`Desk A has ${n1} traders averaging a score of ${a1}; desk B has ${n2} traders averaging ${a2}. What is the average score across all traders?`, v, () => U.pick([U.round((a1 + a2) / 2, 2), v + 1.5, v - 2, U.round((n1 * a2 + n2 * a1) / (n1 + n2), 2)]), 5, x => U.fix(x, 2),
      { sol: `Weighted average: $\\frac{${n1}\\cdot${a1} + ${n2}\\cdot${a2}}{${n1 + n2}} = ${U.fix(v, 2)}$.`, mistakes: ['Plain average of the two averages ignores desk sizes'] });
  });
  def('mk_units', 'Unit conversion', () => {
    const t = U.ri(0, 2); let q, v, sol, wr;
    if (t === 0) { const kmh = U.pick([36, 54, 72, 90, 108, 144]); v = kmh / 3.6; q = `A train travels at ${kmh} km/h. What is its speed in metres per second?`; sol = `$1\\text{ km/h} = \\frac{1000}{3600}\\text{ m/s}$, so $${kmh}/3.6 = ${v}$ m/s.`; wr = [kmh * 3.6, kmh / 6, v * 2]; }
    else if (t === 1) { const l = U.pick([2.5, 3, 4.5, 6, 7.5]); v = l * 1000; q = `How many millilitres are there in ${l} litres?`; sol = `$1\\text{ L} = 1000\\text{ mL}$: ${v}.`; wr = [l * 100, l * 10000, l * 1024]; }
    else { const h = U.ri(2, 9), m = U.pick([15, 20, 30, 45]); v = h * 60 + m; q = `How many minutes are there in ${h} hours and ${m} minutes?`; sol = `$${h}\\times60 + ${m} = ${v}$.`; wr = [h * 100 + m, h * 60, v + 60]; }
    return mcqNum(q, v, () => U.pick(wr), 5, x => String(U.round(x, 2)), { sol });
  });
  def('mk_mixture', 'Mixtures', () => {
    let a, pa, b, pb, v; do { a = U.ri(2, 10); b = U.ri(2, 10); pa = U.pick([10, 20, 25, 30, 40]); pb = U.pick([50, 60, 70, 75, 80]); v = (a * pa + b * pb) / (a + b); } while (!Number.isInteger(v * 10));
    return mcqNum(`${a} litres of a ${pa}% acid solution are mixed with ${b} litres of a ${pb}% acid solution. What is the acid concentration of the mixture?`, v, () => U.pick([(pa + pb) / 2, pa + pb, v + 5, v - 5]), 5, x => U.round(x, 1) + '%',
      { sol: `Acid volume $= ${a}\\cdot${pa / 100} + ${b}\\cdot${pb / 100} = ${U.round((a * pa + b * pb) / 100, 2)}$ L out of $${a + b}$ L: $${U.round(v, 1)}\\%$.`, mistakes: ['Averaging the two percentages ignores the volumes'] });
  });
  def('mk_margin', 'Profit margins', () => {
    const c = U.pick([40, 60, 80, 120, 150, 200]), mk = U.pick([20, 25, 50, 60]); const p = c * (1 + mk / 100); const m = U.round((p - c) / p * 100, 1);
    return mcqNum(`A retailer buys an item for $${c} and adds a ${mk}% markup on cost. What is the profit margin as a percentage of the selling price?`, m, () => U.pick([mk, 100 - m, U.round(mk / 2, 1), U.round(m + 5, 1)]), 5, x => U.round(x, 1) + '%',
      { sol: `Price $= ${c}\\times${1 + mk / 100} = ${p}$; margin $= \\frac{${p} - ${c}}{${p}} = ${m}\\%$. Markup is on cost, margin is on price.`, mistakes: ['Answering the markup (' + mk + '%) instead of the margin'] });
  });
  def('mk_numcmp', 'Numerical comparison', () => {
    const forms = [() => { const a = U.ri(11, 29), b = U.ri(11, 29); return [`$${a}^2$`, a * a, `$${b} \\times ${2 * a - b}$`, b * (2 * a - b)]; },
      () => { const p = U.pick([12.5, 25, 37.5, 62.5, 75]), n = U.pick([48, 64, 96, 120, 160]), q = U.pick([15, 20, 30, 40]), m = U.pick([50, 75, 100, 150]); return [`$${p}\\%$ of ${n}`, p * n / 100, `$${q}\\%$ of ${m}`, q * m / 100]; },
      () => { const a = U.ri(2, 9), b = U.ri(2, 9); return [`$\\frac{${a}}{${a + 1}}$`, a / (a + 1), `$\\frac{${b}}{${b + 1}}$`, b / (b + 1)]; }];
    const [xs, x, ys, y] = U.pick(forms)(); if (x === y && U.chance(.6)) return G.GEN.mk_numcmp();
    const opts = ['X is larger', 'Y is larger', 'They are equal']; const ans = x > y ? 0 : x < y ? 1 : 2;
    return G.mcqFixed(`Compare X = ${xs} and Y = ${ys}.`, opts, ans, { sol: `X = ${U.round(x, 4)}, Y = ${U.round(y, 4)}.` });
  });
  def('mk_workrate', 'Work rate', () => {
    let a, b, t; do { a = U.ri(3, 15); b = U.ri(3, 15); t = a * b / (a + b); } while (a === b || !Number.isInteger(t * 10));
    return mcqNum(`One pipe fills a tank in ${a} hours and another fills it in ${b} hours. Working together, how many hours do they take?`, U.round(t, 1), () => U.pick([(a + b) / 2, a + b, Math.min(a, b), U.round(t + 1, 1)]), 5, x => String(U.round(x, 1)),
      { sol: `Rates add: $\\frac1{${a}} + \\frac1{${b}} = \\frac{${a + b}}{${a * b}}$ per hour, so $t = \\frac{${a * b}}{${a + b}} = ${U.round(t, 2)}$ h.`, mistakes: ['Averaging the times', 'Adding the times'] });
  });
  def('mk_condprob', 'Conditional probability', () => {
    const r = U.ri(2, 6), b = U.ri(2, 6); const f = U.fr(r * (r - 1), (r + b) * (r + b - 1));
    return G.mcq(`A bag has ${r} red and ${b} blue balls. Two are drawn without replacement. What is the probability both are red?`, '$' + f.tex() + '$',
      ['$' + U.fr(r * r, (r + b) * (r + b)).tex() + '$', '$' + U.fr(r, r + b).tex() + '$', '$' + U.fr(r - 1, r + b).tex() + '$', '$' + U.fr(2 * r, r + b + 2).tex() + '$'].filter(x => x !== '$' + f.tex() + '$'), 5,
      { sol: `$P = \\frac{${r}}{${r + b}}\\cdot\\frac{${r - 1}}{${r + b - 1}} = ${f.tex()}$.`, mistakes: ['Using replacement probabilities (squared)'] });
  });
  def('mk_combo', 'Combinatorics', () => {
    const n = U.ri(5, 10), k = U.ri(2, 4); const c = U.C(n, k);
    return mcqNum(`A committee of ${k} is chosen from ${n} people. How many different committees are possible?`, c, () => U.pick([U.P(n, k), n * k, c + n, Math.pow(n, k) > 9999 ? c * 2 : Math.pow(n, k)]), 5, String,
      { sol: `Order does not matter: $\\binom{${n}}{${k}} = ${c}$.`, mistakes: ['Counting ordered selections $' + n + '!/' + (n - k) + '!$ = ' + U.P(n, k)] });
  });

  G.MAKO_MATH = ['mk_balance', 'mk_compound', 'mk_code', 'mk_fish', 'mk_seesaw', 'mk_bets', 'mk_dayago', 'mk_coins', 'mk_ratio', 'mk_die', 'mk_lastdigit', 'mk_boat', 'mk_roundrobin', 'mk_daypuzzle', 'mk_avg', 'mk_finalneeded', 'mk_pctpct', 'mk_wordcount', 'mk_exampts', 'mk_swim', 'mk_oddnum', 'mk_order', 'mk_venn', 'mk_primes', 'mk_sink', 'mk_portfolio', 'mk_knockout', 'mk_vane', 'mk_paint', 'mk_oddpair', 'mk_fold', 'mk_cogs', 'mk_rank', 'mk_syllogism', 'mk_overtake', 'mk_simple', 'mk_pctchange', 'mk_proportion', 'mk_wavg', 'mk_units', 'mk_mixture', 'mk_margin', 'mk_numcmp', 'mk_workrate', 'mk_condprob', 'mk_combo'];
})(window);
