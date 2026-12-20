// Brief §6 fixtures: production functions checked against independent expected values (written out by hand, not computed by the code under test).
import { S, SUITS } from '../src/core.js';
import { etfPnl } from '../src/games/market2.js';
import { cardEV, cardRest } from '../src/games/taker.js';
import { fracJudge, fracValidate, shortcutText } from '../src/games/num.js';
import { divCheck } from '../src/learn.js';
import { rcAnalyse } from '../src/games/rc.js';
import { parseNum } from '../src/answer.js';
const res = []; const ok = (name, cond, info = '') => res.push({ name, pass: !!cond, info: cond ? '' : String(info) });
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
S.lang = 'en';
// 1. ETF (S07): NAV 55, bid 54.20, ask 54.30, flat fee 10 per trade
ok('ETF buy 20 → +4.00', near(etfPnl('buy', 20, 55, 54.2, 54.3, 10), 4.0), etfPnl('buy', 20, 55, 54.2, 54.3, 10));
ok('ETF sell 20 → −26.00', near(etfPnl('sell', 20, 55, 54.2, 54.3, 10), -26.0), etfPnl('sell', 20, 55, 54.2, 54.3, 10));
ok('ETF pass → 0', near(etfPnl('skip', 20, 55, 54.2, 54.3, 10), 0));
ok('ETF buy 21 → +4.70', near(etfPnl('buy', 21, 55, 54.2, 54.3, 10), 4.7), etfPnl('buy', 21, 55, 54.2, 54.3, 10));
ok('ETF buy 14 → −0.20 (below break-even)', near(etfPnl('buy', 14, 55, 54.2, 54.3, 10), -0.2), etfPnl('buy', 14, 55, 54.2, 54.3, 10));
ok('ETF buy 15 → +0.50 (first profitable size)', near(etfPnl('buy', 15, 55, 54.2, 54.3, 10), 0.5), etfPnl('buy', 15, 55, 54.2, 54.3, 10));
ok('ETF zero edge (ask = NAV) → −fee', near(etfPnl('buy', 20, 55, 54.9, 55, 10), -10), etfPnl('buy', 20, 55, 54.9, 55, 10));
// 2. ordinary deck (S08–S09): ranks 2..14 ×4 = 416; visible 10 and 13; two hidden → 23 + 2 × 393/50 = 38.72
const deck = []; for (const s of SUITS) for (let v = 2; v <= 14; v++) deck.push({ v, s });
ok('deck sum 416', deck.reduce((a, c) => a + c.v, 0) === 416);
const vis = [deck.find((c) => c.v === 10), deck.find((c) => c.v === 13)];
ok('remaining mean 393/50 = 7.86', near(cardRest(deck, vis).meanRest, 7.86, 1e-12), cardRest(deck, vis).meanRest);
ok('expected total 38.72', near(cardEV(deck, vis, 2), 38.72, 1e-9), cardEV(deck, vis, 2));
// toy deck by enumeration: {1,2,3,4}, visible 1, one hidden → (2+3+4)/3 + 1 = 4
const toy = [1, 2, 3, 4].map((v) => ({ v, s: 'x' })); ok('toy deck enumeration EV = 4', near(cardEV(toy, [toy[0]], 1), 4), cardEV(toy, [toy[0]], 1));
// 3. black-only event (S16–S17): 208; visible 2 and 3; one hidden → 5 + 203/24 = 13.458333…; edge at ask 13 = 11/24
const blackSuits = SUITS.filter((s) => /♠|♣|S|C|spade|club/i.test(String(s.k || s.s || s.n || s)));
const black = deck.filter((c) => blackSuits.includes(c.s));
ok('black deck has 26 cards summing to 208', black.length === 26 && black.reduce((a, c) => a + c.v, 0) === 208, `${black.length} ${black.reduce((a, c) => a + c.v, 0)} ${JSON.stringify(SUITS)}`);
const bv = [black.find((c) => c.v === 2), black.find((c) => c.v === 3)];
ok('black-only EV = 5 + 203/24', near(cardEV(black, bv, 1), 5 + 203 / 24, 1e-12), cardEV(black, bv, 1));
ok('buy edge at 13 = 11/24 per unit', near(cardEV(black, bv, 1) - 13, 11 / 24, 1e-12));
// 4. fractions grading (S20)
for (const [n, d, s, want] of [[3, 8, '0,375', true], [3, 8, '0.375', true], [3, 8, '375', true], [2, 12, '0.1667', true], [2, 12, '0.1666', true], [2, 12, '0,16666', true], [2, 12, '0.17', false], [2, 12, '0.1668', false], [1, 2, '0.5', true], [3, 7, '0.4285', true], [3, 7, '0.4286', true], [3, 7, '0.4287', false]])
  ok(`fraction ${n}/${d} ← "${s}" is ${want ? 'right' : 'wrong'}`, fracJudge(n, d, s) === want, fracJudge(n, d, s));
ok('fraction input 6/16 in a decimal drill is a form message, not a wrong answer', !!fracValidate('6/16'));
ok('decimal input passes validation', fracValidate('0,375') === null && fracValidate('-0.5') === null);
// 5. arithmetic + divisibility (S19–S24)
const t = shortcutText('+', 44, 81, 125); ok('44 + 81: "44 + 80 = 124, then add 1 → 125"', /44 \+ 80 = 124/.test(t.fast) && /add 1/.test(t.fast) && /125/.test(t.fast), t.fast);
ok('44 + 81 has no "hundreds" advice', !/hundred/i.test(t.alt + t.fast), t.alt);
ok('47 × 38 = 1786 method ends at 1786', /1786\.?$/.test(shortcutText('*', 47, 38, 1786).fast), shortcutText('*', 47, 38, 1786).fast);
ok('63 × 47 = 2961 method ends at 2961', /2961\.?$/.test(shortcutText('*', 63, 47, 2961).fast), shortcutText('*', 63, 47, 2961).fast);
ok('95 = 19 × 5', divCheck(95, 19).yes && /95 ÷ 19 = 5/.test(divCheck(95, 19).result), divCheck(95, 19).result);
ok('57 = 19 × 3', divCheck(57, 19).yes && /57 ÷ 19 = 3/.test(divCheck(57, 19).result), divCheck(57, 19).result);
ok('21 by 7: divisible', divCheck(21, 7).yes);
ok('49 by 7: 4 − 2·9 = −14 shown and divisible', divCheck(49, 7).yes && divCheck(49, 7).steps.some((x) => /−14/.test(x) || /-14/.test(x)), divCheck(49, 7).steps.join(' | '));
let bad = []; for (let d = 2; d <= 20; d++) for (let n = 1; n <= 2500; n++) { const c = divCheck(n, d); if (c.yes !== (n % d === 0)) bad.push([n, d]);
  if ([7, 13, 17, 19].includes(d)) { const m = c.steps.at(-1).match(/^(-?\d+) is (not )?a multiple/); if (!m) bad.push([n, d, 'nostep']); else { const x = +m[1]; if ((x % d === 0) !== (n % d === 0) || (!m[2]) !== (n % d === 0)) bad.push([n, d, 'rule', x]); } } }
ok('divisibility rules 2–20 agree with integer remainder for 1..2500 (incl. zero/negative intermediates)', !bad.length, JSON.stringify(bad.slice(0, 5)));
ok('non-divisible result shows quotient and remainder of the original number', /^100 = 7 × 14 \+ 2/.test(divCheck(100, 7).result), divCheck(100, 7).result);
// 6. reaction (S12): 21 congruent (20 correct), 19 incongruent (16 correct), 0 omissions
const tr = []; for (let i = 0; i < 21; i++) tr.push({ m: 'flanker', inc: false, ans: 'L', r: 'L', ok: i !== 0, rt: 500 + i, sw: undefined });
for (let i = 0; i < 19; i++) tr.push({ m: 'flanker', inc: true, ans: 'L', r: i < 3 ? 'R' : 'L', ok: i >= 3, rt: 520 + i, sw: undefined }); tr[0].r = 'R';
const A = rcAnalyse(tr, 40 / 60);
ok('reaction: 36 correct, 4 wrong, 90%', A.c === 36 && A.w === 4 && near(A.acc, 0.9), `${A.c} ${A.w} ${A.acc}`);
ok('reaction: congruent 20/21, incongruent 16/19', A.G.cong.nOk === 20 && A.G.cong.n === 21 && A.G.incong.nOk === 16 && A.G.incong.n === 19);
// means of correct trials written out: congruent 501..520 → 510.5; incongruent 523..538 → 530.5; cost +20.0
ok('conflict cost from unrounded means = 530.5 − 510.5 = +20', near(A.conflict, 20, 1e-9), A.conflict);
ok('net/min = (36 − 4) / (40/60) = 48', A.perMin === 48, A.perMin);
// 7. parser: both separators, signs
for (const [s, v] of [['0,375', 0.375], ['0.375', 0.375], ['-0', 0], ['−3', -3], [' 125 ', 125]]) ok(`parse "${s}"`, near(parseNum(s), v), parseNum(s));
ok('expected payout 25% × 30 = 7.5; net of cost 5 = 2.5', near(0.25 * 30, 7.5) && near(0.25 * 30 - 5, 2.5));
window.__unit = res;
