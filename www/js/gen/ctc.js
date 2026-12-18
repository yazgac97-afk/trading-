/* ===== Chicago Trading Company — Cognitive Aptitude (50 Q / 15 min) ===== */
(function (G) {
  'use strict';
  const U = G.U, V = G.V, def = G.defGen, mcq = G.mcq, mcqNum = G.mcqNum;

  // ---------------- analogies ----------------
  const REL = {
    part: { d: 'is a part of / has as a part', p: [['TREE', 'BRANCH'], ['HAND', 'FINGER'], ['BOOK', 'PAGE'], ['CAR', 'WHEEL'], ['HOUSE', 'ROOM'], ['SONG', 'VERSE'], ['FLOWER', 'PETAL'], ['CLOCK', 'HAND']] },
    tool: { d: 'worker and the tool they use', p: [['SURGEON', 'SCALPEL'], ['PAINTER', 'BRUSH'], ['GARDENER', 'SPADE'], ['BLACKSMITH', 'ANVIL'], ['WRITER', 'PEN'], ['CHEF', 'KNIFE'], ['CARPENTER', 'SAW']] },
    measure: { d: 'quantity and the instrument that measures it', p: [['DEPTH', 'SONAR'], ['VOLTAGE', 'VOLTMETER'], ['TEMPERATURE', 'THERMOMETER'], ['PRESSURE', 'BAROMETER'], ['TIME', 'CLOCK'], ['WEIGHT', 'SCALE']] },
    home: { d: 'animal and its home', p: [['FOX', 'DEN'], ['BEAR', 'CAVE'], ['BEE', 'HIVE'], ['BIRD', 'NEST'], ['ANT', 'COLONY'], ['SPIDER', 'WEB'], ['HORSE', 'STABLE']] },
    material: { d: 'raw material and what is made from it', p: [['WOOL', 'SWEATER'], ['FLOUR', 'BREAD'], ['MILK', 'CHEESE'], ['TIMBER', 'FURNITURE'], ['GRAPES', 'WINE'], ['CLAY', 'POTTERY'], ['SAND', 'GLASS']] },
    member: { d: 'category and a member of it', p: [['BIRD', 'SPARROW'], ['METAL', 'COPPER'], ['GAS', 'HELIUM'], ['LANGUAGE', 'PORTUGUESE'], ['INSTRUMENT', 'CELLO'], ['TREE', 'OAK'], ['FRUIT', 'MANGO']] },
    group: { d: 'collection and its unit', p: [['MOUNTAINS', 'PEAK'], ['FLEET', 'SHIP'], ['ORCHESTRA', 'MUSICIAN'], ['LIBRARY', 'BOOK'], ['FOREST', 'TREE']] },
  };
  def('ctc_analogy', 'Analogies', () => {
    const keys = Object.keys(REL); const k = U.pick(keys); const [a, b] = U.sample(REL[k].p, 2);
    const right = `${b[0].toLowerCase()} is to ${b[1].toLowerCase()}`;
    const wr = U.sample(keys.filter(x => x !== k), 4).map(x => { const p = U.pick(REL[x].p); return `${p[0].toLowerCase()} is to ${p[1].toLowerCase()}`; });
    return mcq(`${a[0]} is to ${a[1]} as…`, right, wr, 5, { sol: `${a[0]} : ${a[1]} is ${REL[k].d}; so is ${right}.` });
  });

  // ---------------- sentence completion ----------------
  const SC = [
    ['Even ___ cynics might appreciate the film\'s unexpectedly sincere ending.', 'hardened', ['progressive', 'arduous', 'temperamental', 'invidious'], 'A "hardened" cynic is the least likely to be moved; "even" signals that contrast.'],
    ['The evidence was ___: three separate records, none of which agreed with the others.', 'inconsistent', ['conclusive', 'unanimous', 'abundant', 'immaterial'], 'Records that disagree are inconsistent.'],
    ['His apology was so ___ that it left the room angrier than his original remark had.', 'grudging', ['belated', 'candid', 'effusive', 'articulate'], 'An unwilling (grudging) apology makes people angrier.'],
    ['Apparently ___ by convention, the guest arrived at the black-tie dinner in walking boots.', 'unconstrained', ['chastened', 'flattered', 'dispirited', 'disconcerted'], 'Ignoring the dress code shows he was not bound by convention.'],
    ['The committee\'s report was so ___ that no member could say afterwards what it had recommended.', 'equivocal', ['unanimous', 'strident', 'confidential', 'meticulous'], 'Equivocal = open to more than one interpretation.'],
    ['The restaurant was popular because of the high ___ of its service.', 'calibre', ['maturity', 'permanence', 'tact', 'abridgement'], 'High calibre = high quality.'],
    ['What began as a ___ disagreement over wording ___ into a dispute that split the department.', 'trivial, escalated', ['bitter, escalated', 'public, receded', 'trivial, subsided', 'formal, dwindled'], 'Small → grew: trivial, escalated.'],
    ['She had a ___ for arriving exactly as the last of the work was being finished.', 'knack', ['tolerance', 'disregard', 'pretext', 'remedy'], 'A knack is a talent (here, an ironic one).'],
    ['The trader\'s ___ approach to risk meant he never held a position overnight.', 'cautious', ['reckless', 'lavish', 'erratic', 'jovial'], 'Never holding overnight is a careful habit.'],
    ['Although the forecast was ___, the market opened sharply higher.', 'bleak', ['buoyant', 'favourable', 'accurate', 'routine'], '"Although" sets up a contrast with "sharply higher".'],
    ['The manager\'s ___ instructions left the team unsure what to do first.', 'ambiguous', ['explicit', 'concise', 'deliberate', 'punctual'], 'Unclear instructions are ambiguous.'],
    ['Far from being ___, the new rules were welcomed by almost everyone.', 'contentious', ['popular', 'gradual', 'lenient', 'minor'], '"Far from" signals the opposite of welcomed.'],
    ['The speaker was so ___ that the audience struggled to stay awake.', 'monotonous', ['captivating', 'vivacious', 'concise', 'witty'], 'A dull, unvarying delivery is monotonous.'],
    ['Her ___ reply ended the discussion before it had properly begun.', 'curt', ['verbose', 'tentative', 'generous', 'eloquent'], 'A short, blunt reply ends discussions.'],
    ['The data were ___ to the conclusion and could safely be ignored.', 'irrelevant', ['essential', 'central', 'critical', 'germane'], 'Data that can be ignored are irrelevant.'],
    ['Investors grew ___ after the third profit warning in a row.', 'wary', ['complacent', 'euphoric', 'indifferent', 'gullible'], 'Repeated warnings make investors cautious.'],
    ['The plan was ___ in theory but impossible to carry out in practice.', 'sound', ['flawed', 'obscure', 'trivial', 'reckless'], '"But" contrasts a good theory with practice.'],
    ['Despite his ___ manner, he was known as a ruthless negotiator.', 'genial', ['hostile', 'abrasive', 'aggressive', 'curt'], '"Despite" contrasts a friendly manner with ruthlessness.'],
  ];
  def('ctc_sentence', 'Sentence completion', () => { const s = U.pick(SC); return mcq(`Choose the word or words that best complete the sentence.<br><br>${s[0]}`, s[1], s[2], 5, { sol: s[3] }); });

  // ---------------- antonyms ----------------
  const ANT = [['CANDID', 'guarded', ['frank', 'impartial', 'genial', 'abrupt']], ['SCARCITY', 'glut', ['frugality', 'dearth', 'rarity', 'demand']], ['LAUD', 'disparage', ['endure', 'announce', 'extol', 'applaud']],
    ['FRUGAL', 'lavish', ['thrifty', 'prudent', 'modest', 'careful']], ['TRANSIENT', 'permanent', ['brief', 'fleeting', 'passing', 'temporary']], ['OPAQUE', 'transparent', ['murky', 'cloudy', 'dense', 'obscure']],
    ['BENEVOLENT', 'malicious', ['kind', 'generous', 'charitable', 'gentle']], ['VERBOSE', 'concise', ['wordy', 'lengthy', 'rambling', 'garrulous']], ['DILIGENT', 'negligent', ['industrious', 'careful', 'busy', 'attentive']],
    ['AMIABLE', 'hostile', ['friendly', 'cordial', 'pleasant', 'warm']], ['ABUNDANT', 'sparse', ['plentiful', 'ample', 'copious', 'lavish']], ['TIMID', 'bold', ['shy', 'meek', 'nervous', 'fearful']],
    ['OBSCURE', 'prominent', ['vague', 'hidden', 'unknown', 'murky']], ['RELUCTANT', 'eager', ['hesitant', 'unwilling', 'loath', 'averse']], ['VOLATILE', 'stable', ['erratic', 'explosive', 'fickle', 'unsettled']]];
  def('ctc_antonym', 'Antonyms', () => { const a = U.pick(ANT); return mcq(`Choose the word that is most nearly OPPOSITE in meaning to the word in capital letters.<br><br><b>${a[0]}</b>`, a[1], a[2], 5, { sol: `${a[0].toLowerCase()} ↔ ${a[1]}.` }); });

  // ---------------- charts ----------------
  def('ctc_barpct', 'Data interpretation', () => {
    const yrs = [1970, 1980, 1990, 2000, 2010]; let vals; do { vals = [U.ri(4, 12) * 10]; for (let i = 1; i < 5; i++) vals.push(Math.round(vals[i - 1] * (1 + U.ri(10, 60) / 100))); } while (vals[4] > 400);
    const i = U.ri(0, 3); const j = i + 1; const pct = (vals[j] - vals[i]) / vals[i] * 100; const ans = Math.round(pct);
    return mcqNum(`By what percentage did the price increase between ${yrs[i]} and ${yrs[j]}?`, ans, () => U.pick([Math.round((vals[j] - vals[i]) / vals[j] * 100), vals[j] - vals[i], ans + 10, ans - 10, ans + 5, 100]), 5, x => x + '%',
      { visual: `<div class="vis-center">${V.barChart(yrs, vals, 'CENTS')}</div>`, sol: `$\\frac{${vals[j]}-${vals[i]}}{${vals[i]}} \\approx ${U.fix(pct, 1)}\\%$.` });
  });
  def('ctc_groupbar', 'Data interpretation', () => {
    const fr = U.sample(['Mango', 'Banana', 'Strawberry', 'Kiwi', 'Peach'], 3); const yrs = ['Year 1', 'Year 2', 'Year 3'];
    const data = fr.map(() => { const a = U.ri(10, 40); return [a, a + U.ri(-8, 20), 0]; }); data.forEach(d => d[2] = Math.max(5, d[1] + U.ri(-8, 22)));
    const opts = []; fr.forEach((f, si) => { for (let y = 1; y < 3; y++) opts.push({ s: `${f} in Year ${y + 1} versus Year ${y}`, v: data[si][y] - data[si][y - 1] }); });
    const best = opts.reduce((a, b) => b.v > a.v ? b : a); if (opts.filter(o => o.v === best.v).length > 1) return G.GEN.ctc_groupbar();
    return mcq('Which smoothie experienced the greatest increase in sales from one year to the next?', best.s, opts.filter(o => o !== best).map(o => o.s), 5,
      { visual: `<div class="vis-center">${V.groupBar(yrs, fr, data)}</div>`, sol: `Increases: ${opts.map(o => `${o.s.split(' in ')[0]} Y${o.s.match(/Year (\d)/)[1]}: ${o.v >= 0 ? '+' : ''}${o.v}`).join(', ')}. Largest: ${best.s}.` });
  });

  // ---------------- word problems ----------------
  def('ctc_commission', 'Arithmetic', () => { const base = U.pick([1500, 2000, 2500, 3000]), pct = U.pick([5, 8, 10, 12, 15]); const sales = U.ri(5, 40) * 500; const pay = base + sales * pct / 100;
    return mcqNum(`A bartender is paid a $${U.nf(base)} base salary per month plus ${pct}% of all drink sales. If total pay for the month was $${U.nf(pay)}, how much did she generate in drink sales?`, sales, () => U.pick([pay / (pct / 100), (pay - base), sales * 2, sales / 10, sales + base]), 5, x => '$' + U.nf(Math.round(x)), { sol: `$(${pay} - ${base}) / ${pct / 100} = ${U.nf(sales)}$.` }); });
  def('ctc_discount', 'Arithmetic', () => { const p = U.pick([12, 16, 20, 24, 40]), d = U.pick([10, 20, 25, 50]); const np = Math.round(p * (100 - d)) / 100; const budget = Math.round((np * U.ri(4, 12) + U.ri(0, Math.floor(np) - 1)) * 100) / 100; const n = Math.floor(budget / np);
    return mcqNum(`A restaurant discounts every appetizer by ${d}%. If the regular price of an appetizer is $${p}, how many appetizers could be bought at the discount price for $${budget}?`, n, () => U.pick([Math.floor(budget / p), n + 1, n - 1, n + 2]), 5, String, { sol: `Price $${np}$; $\\lfloor ${budget}/${np} \\rfloor = ${n}$.` }); });
  def('ctc_calls', 'Arithmetic', () => { const a = U.ri(5, 15), b = U.ri(5, 15), h = U.pick([20, 30, 40, 60]); const t = (a + b) * h;
    return mcqNum(`A customer service representative handles ${a} calls per hour, while a coworker handles ${b} calls per hour. If each spends ${h} hours on calls over a two-week period, how many calls have they handled in total?`, t, () => U.pick([a * h, b * h, (a + b) * h / 2, t + 60, a * b * h]), 5, String, { sol: `$(${a}+${b})\\times${h} = ${t}$.` }); });
  def('ctc_sum', 'Arithmetic', () => { const a = U.ri(120, 480), b = U.ri(100, 400);
    return mcqNum(`A home goods store sold ${a} lamps in July. If it sells ${b} lamps the next month, how many lamps will it have sold in total over the two months?`, a + b, () => U.pick([a - b, a + b + 100, a + b - 10, a + b + 10]), 5, String, { sol: `$${a}+${b} = ${a + b}$.` }); });
  def('ctc_rate', 'Arithmetic', () => { const r = U.ri(12, 25), h = U.ri(5, 9);
    return mcqNum(`A sorter scans an average of ${r} parcels per hour. If the shift lasts ${h} hours, how many parcels are expected in total?`, r * h, () => r * h + U.pick([-r, r, -2 * r, 2 * r, 10]), 5, String, { sol: `$${r}\\times${h} = ${r * h}$.` }); });
  def('ctc_team', 'Percentages', () => { const a = U.ri(12, 25), b = U.ri(12, 25); const da = U.ri(2, a - 4), db = U.ri(2, b - 4); const fa = a - da, fb = b - db; const p = fa / (fa + fb) * 100; if (!Number.isInteger(p)) return G.GEN.ctc_team();
    return mcqNum(`A long-distance race begins with ${a} runners from Team A and ${b} runners from Team B. ${da} runners from Team A and ${db} runners from Team B do not finish. What percentage of the runners who finish are from Team A?`, p, () => U.pick([Math.round(a / (a + b) * 100), 100 - p, p + 10, p - 10]), 5, x => x + '%', { sol: `Finishers: A ${fa}, B ${fb}; $${fa}/${fa + fb} = ${p}\\%$.` }); });
  def('ctc_shares', 'Percentages', () => { const p = U.pick([10, 15, 20, 25, 40]), a = U.pick([10, 20, 25, 50]), b = U.pick([10, 20, 30, 40, -10, -20]); const v = p * (1 + a / 100) * (1 + b / 100);
    return mcqNum(`An investor buys shares at $${p} per share. The shares appreciate ${a}% in the first year and ${b >= 0 ? 'appreciate ' + b : 'depreciate ' + (-b)}% in the second. What is the price per share after two years?`, U.round(v, 2), () => U.pick([p * (1 + (a + b) / 100), p * (1 + a / 100), v + 1.5, v - 2.5, p * a / 100 * b / 100 + p]), 5, x => '$' + U.fix(x, 2) + ' per share', { sol: `$${p}\\times${1 + a / 100}\\times${U.round(1 + b / 100, 2)} = ${U.fix(v, 2)}$.` }); });
  def('ctc_mean4', 'Averages', () => { const xs = [U.ri(10, 40), U.ri(10, 40), U.ri(10, 40)]; const m = U.ri(20, 35); const x4 = 4 * m - U.sum(xs); if (x4 <= 0) return G.GEN.ctc_mean4();
    return mcqNum(`A group of four numbers has an average (arithmetic mean) of ${m}. The first three numbers are ${xs.join(', ')}. What is the other number?`, x4, () => U.pick([m, x4 + 4, x4 - 4, Math.round(U.sum(xs) / 3), x4 + 11]), 5, String, { sol: `$4\\times${m} - (${xs.join('+')}) = ${x4}$.` }); });
  def('ctc_pctof', 'Percentages', () => { const p = U.pick([4, 5, 8, 10, 12.5, 16, 20, 25, 40]), x = U.pick([25, 40, 50, 80, 100, 200, 400]); const v = p * x / 100; if (!Number.isInteger(v)) return G.GEN.ctc_pctof();
    return mcqNum(`${v} is ${p}% of what number?`, x, () => U.pick([v * p, v / p, x / 2, x * 2, x + v]), 5, x => String(U.round(x, 2)), { sol: `$${v}/${p / 100} = ${x}$.` }); });
  def('ctc_neither', 'Probability', () => { const p = U.pick([10, 20, 25, 30, 40]); const ans = (100 - p) * (100 - p) / 100;
    return mcqNum(`It is estimated that ${p}% of citizens have travelled outside the state in which they were born. If two citizens are selected at random, what is the chance that neither has travelled outside their birth state?`, ans, () => U.pick([100 - p, (100 - 2 * p), p * p / 100, 2 * p, ans + 5]), 5, x => U.round(x, 2) + '%', { sol: `$(${1 - p / 100})^2 = ${ans / 100}$.` }); });
  def('ctc_minboth', 'Sets', () => { const N = U.pick([60, 80, 100]), a = U.ri(N / 2, N - 5), b = U.ri(N / 2, N - 5); const mn = Math.max(0, a + b - N);
    return mcqNum(`In a group of ${N} candidates, ${a} passed the maths section and ${b} passed the logic section. What is the smallest number who could have done both?`, mn, () => U.pick([Math.min(a, b), 0, a + b - N + 5, N - a, N - b]), 5, String, { sol: `$${a}+${b}-${N} = ${mn}$.` }); });
  def('ctc_extreme', 'Number sense', () => { const big = U.chance(.5); const xs = U.shuffle([U.round(U.ri(1, 9) + U.ri(1, 999) / 1000, 3), U.round(U.ri(1, 9) + U.ri(1, 99) / 1000, 4), U.round(U.ri(1, 99) / 100, 2), U.round(U.ri(1, 9) / 10 + U.ri(1, 9) / 1000, 4), U.round(U.ri(1, 9) + U.ri(1, 9999) / 1000000, 6)]);
    if (new Set(xs).size < 5) return G.GEN.ctc_extreme(); const t = big ? Math.max(...xs) : Math.min(...xs);
    return mcq(`Which of the following is the ${big ? 'largest' : 'smallest'} value?`, String(t), xs.filter(x => x !== t).map(String), 5, { sol: `Compare place by place: ${t}.` }); });
  def('ctc_compare', 'Attention', () => {
    const pools = [['Harvey Industries', 'Fowler Construction Co', 'Rutherford Optometry', 'Philips Fabrication', 'Pemberton Optometry', 'Yorke Dental', 'Calloway Dental', 'Thornton Tile Company', 'Thornton Lighting', 'Ashworth Legal'], ['84 Marlow Lane', '620 Finch St.', '34 Belfield Way', '720 Marlow Dr.', '70 Rustic Canyon Way', '15 Kestrel Rd.', '9 Orchard Close', '211 Harbour St.']];
    const items = U.sample(U.pick(pools), 5); const typo = s => { const t = U.ri(0, 2); const i = U.ri(1, s.length - 2); if (t === 0 && /[a-z]/i.test(s[i]) && /[a-z]/i.test(s[i + 1])) return s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2); if (t === 1 && /\d/.test(s)) return s.replace(/\d/, d => String((+d + 1) % 10)); return s.slice(0, i) + (s[i] === 'e' ? 'a' : 'e') + s.slice(i + 1); };
    let same = 0; const right = items.map(s => { if (U.chance(.5)) { same++; return s; } const t = typo(s); if (t === s) same++; return t; });
    const vis = `<table class="cmp">${items.map((s, i) => `<tr><td>${U.esc(s)}</td><td>${U.esc(right[i])}</td></tr>`).join('')}</table>`;
    return G.mcqFixed('How many of the five items in the left-hand column are exactly the same as the corresponding entry in the right-hand column?', ['0', '1', '2', '3', '4', '5'], same, { visual: `<div class="vis-center">${vis}</div>`, sol: `${same} rows match exactly.` });
  });
  def('ctc_tfu', 'Logic', () => {
    const n = U.sample(['Kevin', 'Samir', 'Cassie', 'Ingrid', 'Marcus', 'Priya', 'Leo', 'Nadia'], 3);
    const f = U.pick([
      [`${n[0]} is the only Senior Analyst at the headquarters office.`, `${n[1]} does not work at the headquarters office.`, `${n[1]} is a Senior Analyst.`, 'Uncertain', `${n[1]} could be a Senior Analyst elsewhere, or not.`],
      ['Every volunteer at the shelter is a qualified first aider.', `${n[0]} is not a qualified first aider.`, `${n[0]} is not a volunteer at the shelter.`, 'True', 'Contrapositive of the first statement.'],
      [`${n[0]} scored higher than ${n[1]}.`, `${n[1]} scored higher than ${n[2]}.`, `${n[2]} scored higher than ${n[0]}.`, 'False', `Order is ${n[0]} > ${n[1]} > ${n[2]}.`],
      [`All of ${n[0]}'s clients are in Europe.`, `${n[1]} is in Europe.`, `${n[1]} is ${n[0]}'s client.`, 'Uncertain', 'Being in Europe does not make someone a client.'],
      [`${n[0]} is older than ${n[1]}.`, `${n[2]} is younger than ${n[1]}.`, `${n[0]} is older than ${n[2]}.`, 'True', `${n[0]} > ${n[1]} > ${n[2]} in age.`],
    ]);
    return G.mcqFixed(`Assume the first two statements are true. Is the final statement 1) True, 2) False, or 3) Uncertain?<br><br>${f[0]}<br>${f[1]}<br><b>${f[2]}</b>`, ['True', 'False', 'Uncertain'], ['True', 'False', 'Uncertain'].indexOf(f[3]), { sol: f[4] });
  });
  def('ctc_letters', 'Series', () => {
    const t = U.ri(0, 2); let seq, ans, sol;
    if (t === 0) { const s = U.ri(0, 8), d = U.ri(1, 3), inc = U.ri(0, 1); const L = []; let p = s, step = d; for (let i = 0; i < 5; i++) { L.push(U.letters[p]); p += step; step += inc; } if (p > 25) return G.GEN.ctc_letters(); ans = U.letters[p]; seq = L; sol = inc ? `The gap grows by ${inc} each step: next is ${ans}.` : `Each letter moves forward ${d}: next is ${ans}.`; }
    else if (t === 1) { const fixed = U.letters[U.ri(15, 25)]; const s = U.ri(0, 5), d = U.ri(1, 3); seq = [fixed, U.letters[s], fixed, U.letters[s + d], fixed]; ans = U.letters[s + 2 * d]; sol = `${fixed} alternates with a series moving +${d}: next ${ans}.`; }
    else { const s = U.ri(20, 25), d = U.ri(1, 3); seq = U.range(0, 4).map(i => U.letters[s - i * d]); ans = U.letters[s - 5 * d]; sol = `Back ${d} each time: ${ans}.`; }
    return mcq(`Which letter comes next in this series?<br><br>${seq.join(', ')}, ?`, ans, U.sample(U.letters.split('').filter(c => c !== ans), 6), 5, { sol });
  });

  // ---------------- figures ----------------
  const SHP = ['tri', 'dia', 'star', 'cir', 'sq'];
  const POS4 = [[28, 28], [72, 28], [28, 72], [72, 72]];
  def('ctc_odd_fig', 'Figures', () => {
    // 6 boxes with 4 symbols. Rule: every box has the same 4 shapes with same fills (permuted). Odd one: one symbol's fill flipped or a shape swapped.
    const shapes = U.sample(SHP, 4); const fills = shapes.map(() => U.chance(.5));
    const used = new Set(); const mk = () => { let ord; do { ord = U.shuffle([0, 1, 2, 3]); } while (used.has(ord.join(''))); used.add(ord.join('')); return ord.map((si, pi) => ({ s: shapes[si], f: fills[si], x: POS4[pi][0], y: POS4[pi][1], r: 12 })); };
    const boxes = U.range(0, 5).map(() => mk()); const odd = U.ri(0, 5); const b = boxes[odd]; const k = U.ri(0, 3);
    if (U.chance(.5)) b[k].f = !b[k].f; else { const other = SHP.find(s => !shapes.includes(s)); b[k].s = other; }
    return { kind: 'mcq', q: 'Which of the following does not belong?', options: boxes.map(x => V.box(x, 84)), answer: odd, optStyle: 'img', labels: 'ABCDEF', grid: 3,
      sol: 'Every other box contains exactly the same four symbols with the same fills, just in different positions. The odd box changes one symbol.' };
  });
  def('ctc_matrix', 'Figures', () => {
    // rows = shape type (one per row), column k -> k+2 symbols; fill pattern: number of filled grows with row index
    const sh = U.sample(SHP, 3);
    const LAY = { 2: [[30, 50], [70, 50]], 3: [[22, 50], [50, 50], [78, 50]], 4: [[30, 30], [70, 30], [30, 70], [70, 70]] };
    const cell = (r, c) => LAY[c + 2].map((p, i) => ({ s: sh[r], f: i < r, x: p[0], y: p[1], r: 11 }));
    // simplified rule: row r uses shape sh[r]; column c has (c+2) copies; filled count = r
    const grid = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) grid.push(cell(r, c));
    const hole = U.ri(0, 8); const right = grid[hole]; const rr = (hole / 3) | 0, cc = hole % 3;
    const variants = [cell(rr, cc).map((it, i) => ({ ...it, f: !it.f })), cell(rr, (cc + 1) % 3), cell((rr + 1) % 3, cc), cell(rr, cc).map(it => ({ ...it, s: sh[(rr + 1) % 3] })), cell(rr, cc).map((it, i) => ({ ...it, f: i === 0 ? !it.f : it.f }))];
    const keyOf = items => JSON.stringify(items.map(i => [i.s, i.f, i.x, i.y]));
    const pool = []; const seen = new Set([keyOf(right)]); for (const v of U.shuffle(variants)) { const k = keyOf(v); if (!seen.has(k)) { seen.add(k); pool.push(v); } if (pool.length === 3) break; }
    const opts = U.shuffle([right, ...pool]);
    const g = grid.map((it, i) => i === hole ? V.qbox(70) : V.box(it, 70)).join('');
    return { kind: 'mcq', q: 'Which of the following completes the pattern?', visual: `<div class="vis-center"><div class="mgrid">${g}</div></div>`, options: opts.map(o => V.box(o, 80)), answer: opts.indexOf(right), optStyle: 'img', labels: 'ABCD',
      sol: 'Each row uses one symbol; each column adds one more copy (2, 3, then 4), and the number of filled symbols equals the row index (0, 1, 2).' };
  });
  def('ctc_series_fig', 'Figures', () => {
    // a filled symbol moves clockwise around 4 corners; a second symbol alternates fill
    const s1 = U.pick(SHP), s2 = U.pick(SHP.filter(s => s !== s1)); const cw = [0, 1, 3, 2]; const start = U.ri(0, 3); const dir = U.pick([1, -1]);
    const frame = t => { const p = POS4[cw[((start + dir * t) % 4 + 4) % 4]]; return [{ s: s1, f: true, x: p[0], y: p[1], r: 12 }, { s: s2, f: t % 2 === 0, x: 50, y: 50, r: 12 }]; };
    const seq = U.range(0, 3).map(frame).map(f => V.box(f, 70)).join('');
    const right = frame(4); const wrongs = [frame(3), frame(5), [{ ...right[0] }, { ...right[1], f: !right[1].f }], frame(6)];
    const k = it => JSON.stringify(it); const opts = [right]; for (const w of wrongs) if (!opts.some(o => k(o) === k(w))) opts.push(w); const sh = U.shuffle(opts.slice(0, 4));
    return { kind: 'mcq', q: 'Which of the following comes next in the pattern?', visual: `<div class="vis-center"><div class="fseq">${seq}${V.qbox(70)}</div></div>`, options: sh.map(o => V.box(o, 80)), answer: sh.findIndex(o => k(o) === k(right)), optStyle: 'img', labels: 'ABCD',
      sol: `The ${s1 === 'cir' ? 'circle' : s1} moves one corner ${dir > 0 ? 'clockwise' : 'anticlockwise'} each step; the centre symbol alternates between filled and empty.` };
  });

  G.CTC_POOL = ['ctc_analogy', 'ctc_sentence', 'ctc_antonym', 'ctc_barpct', 'ctc_groupbar', 'ctc_commission', 'ctc_discount', 'ctc_calls', 'ctc_sum', 'ctc_rate', 'ctc_team', 'ctc_shares', 'ctc_mean4', 'ctc_pctof', 'ctc_neither', 'ctc_minboth', 'ctc_extreme', 'ctc_compare', 'ctc_tfu', 'ctc_letters', 'ctc_odd_fig', 'ctc_matrix', 'ctc_series_fig', 'mk_ages'];
})(window);
