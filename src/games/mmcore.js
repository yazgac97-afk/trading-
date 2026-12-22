// Pure rules and engines of the interview market games (no DOM). Shared by the games and the tests.
import { R } from '../core.js';
export const sum = (a) => a.reduce((x, y) => x + y, 0);
export const rnd = (x, d = 2) => { const m = 10 ** d; return Math.round((x + Number.EPSILON) * m) / m; };
export const isRed = (c) => c.s === '♥' || c.s === '♦';
export const SUITS4 = ['♠', '♥', '♦', '♣'];
export const newDeck = (suits = 4) => { const d = []; for (let s = 0; s < suits; s++) for (let v = 2; v <= 14; v++) d.push({ v, s: SUITS4[s] }); return d; };
export const rankVal = (c, aceHigh = true) => (c.v === 14 ? (aceHigh ? 14 : 1) : c.v);

// ---------- books: position, P&L, break-even (side is YOUR side) ----------
export const position = (tr) => sum(tr.map((x) => (x.side === 'buy' ? x.size : -x.size)));
export const pnlAt = (tr, v) => sum(tr.map((x) => (x.side === 'buy' ? (v - x.px) * x.size : (x.px - v) * x.size)));
export const breakEven = (tr) => { const p = position(tr); return p === 0 ? NaN : sum(tr.map((x) => (x.side === 'buy' ? x.px * x.size : -x.px * x.size))) / p; };
export const nice = (x) => { if (!x) return 0; const m = 10 ** (Math.floor(Math.log10(Math.abs(x))) - 2); return rnd(Math.round(x / m) * m, 8); };
// memory booking: right profit +P, right loss −L, wrong profit 0, wrong loss −2L
export const bookPnl = (pnl, ok) => (pnl > 0 ? (ok ? pnl : 0) : pnl < 0 ? (ok ? pnl : 2 * pnl) : 0);

// ---------- Cards Game (deck runs down) ----------
export const CARD_EV = {
  override: (r, x) => ({ kind: 'override', r, x }), blackNeg: () => ({ kind: 'blackNeg' }), evenOnly: () => ({ kind: 'evenOnly' }), minX: (x) => ({ kind: 'minX', x }), noRange: (a, b) => ({ kind: 'noRange', a, b }),
};
export function randomCardEvent() { const k = R.pick(['override', 'blackNeg', 'evenOnly', 'minX', 'noRange']);
  if (k === 'override') return CARD_EV.override(R.pick([11, 12, 13, 14]), R.pick([0, 1, 3, 5, 20, 25])); if (k === 'minX') return CARD_EV.minX(R.pick([5, 6, 7, 8]));
  if (k === 'noRange') { const a = R.int(2, 6); return CARD_EV.noRange(a, a + R.int(2, 4)); } return CARD_EV[k](); }
export function cardVal(c, aceHigh, ev) { const b = rankVal(c, aceHigh); if (!ev) return b;
  switch (ev.kind) { case 'override': return c.v === ev.r ? ev.x : b; case 'blackNeg': return c.v >= 11 && c.v <= 13 && !isRed(c) ? -b : b; case 'evenOnly': return b % 2 === 0 ? b : 0; case 'minX': return b >= ev.x ? b : 0; default: return b >= ev.a && b <= ev.b ? 0 : b; } }

// value per lot of seeing the first card before a forced one-lot trade
export function firstCardValue(vals, n, bid, ask) { const S = sum(vals), N = vals.length, mu = (n * S) / N; const blind = Math.max(mu - ask, bid - mu); return sum(vals.map((v) => { const x = v + ((S - v) / (N - 1)) * (n - 1); return Math.max(x - ask, bid - x); })) / N - blind; }

// ---------- Dice and Cards (product) ----------
export function productSD(cards, dice, aceHigh) { const vs = Array.from({ length: 13 }, (_, i) => i + (aceHigh ? 2 : 1)); const m = sum(vs) / 13, m2 = sum(vs.map((v) => v * v)) / 13;
  return Math.sqrt(m2 ** cards * (91 / 6) ** dice - (m ** cards * 3.5 ** dice) ** 2); }
export function expCardProduct(vals, k) { if (k === 0) return 1; const S = sum(vals), N = vals.length; if (k === 1) return S / N; const S2 = sum(vals.map((v) => v * v)); return (S * S - S2) / (N * (N - 1)); }

// ---------- Fruit Market ----------
export function fruitValue(b, ev) { let ap = (ev === 'noApplesA' ? 0 : b.aA) + (ev === 'noApplesB' ? 0 : b.aB), or = (ev === 'noOrangesA' ? 0 : b.oA) + (ev === 'noOrangesB' ? 0 : b.oB);
  if (ev === 'appleInf') ap *= 2; if (ev === 'orangeInf') or *= 2; if (ev === 'appleDef') ap = Math.ceil(ap / 2); if (ev === 'orangeDef') or = Math.ceil(or / 2);
  const v = ap * or; return ev === 'round10' ? Math.floor((v + 5) / 10) * 10 : v; }

// ---------- Market of Cards ----------
export const mocValue = (c, aceHighest) => (c.v <= 10 ? 10 * c.v : c.v <= 13 ? (isRed(c) ? 1 : -1) * c.v * 10 : aceHighest ? (isRed(c) ? 140 : -140) : 10);
export const mocAvg = (aceHighest) => sum(newDeck().map((c) => mocValue(c, aceHighest))) / 52;

// ---------- Probability Betting: exact probabilities by enumeration ----------
const rk = (r, a) => (r === 14 && !a ? 1 : r), face = (r) => r >= 11 && r <= 13, red = (s) => s === 1 || s === 2;
const hd = (o) => o.coins.filter(Boolean).length;
const E = (cat, en, tr, test) => ({ cat, l: [en, tr], test });
export const EVENTS = [
  ...[5, 6, 7, 8, 9, 10].map((k) => E('dice', `Sum is exactly ${k}`, `Toplam tam ${k}`, (o) => o.dice[0] + o.dice[1] === k)),
  ...[4, 8, 9, 10, 11].map((k) => E('dice', `Sum is ${k} or more`, `Toplam ${k} veya daha fazla`, (o) => o.dice[0] + o.dice[1] >= k)),
  ...[5, 6].map((k) => E('dice', `Sum is ${k} or less`, `Toplam ${k} veya daha az`, (o) => o.dice[0] + o.dice[1] <= k)),
  E('dice', 'Both dice are even', 'İki zar da çift sayı', (o) => o.dice[0] % 2 === 0 && o.dice[1] % 2 === 0),
  E('dice', 'At least one six', 'En az bir altı', (o) => o.dice.includes(6)),
  E('dice', 'Doubles (same number twice)', 'İki zar aynı sayı', (o) => o.dice[0] === o.dice[1]),
  E('dice', 'Sum divisible by 3', 'Toplam 3\'e bölünür', (o) => (o.dice[0] + o.dice[1]) % 3 === 0),
  E('dice', 'Product is even', 'Çarpım çift sayı', (o) => (o.dice[0] * o.dice[1]) % 2 === 0),
  E('dice', 'At least one die is 5 or higher', 'En az bir zar 5 veya üstü', (o) => Math.max(...o.dice) >= 5),
  E('dice', 'Dice differ by 2 or more', 'Zarlar arasında en az 2 fark', (o) => Math.abs(o.dice[0] - o.dice[1]) >= 2),
  E('dice', 'Both dice show 3 or less', 'İki zar da 3 veya altı', (o) => Math.max(...o.dice) <= 3),
  E('dice', 'Sum is prime', 'Toplam asal sayı', (o) => [2, 3, 5, 7, 11].includes(o.dice[0] + o.dice[1])),
  E('dice', 'Product is greater than 12', 'Çarpım 12\'den büyük', (o) => o.dice[0] * o.dice[1] > 12),
  E('cards', 'Both cards are black', 'İki kart da siyah', (o) => !red(o.cards[1]) && !red(o.cards[3])),
  E('cards', 'One red and one black', 'Bir kırmızı, bir siyah', (o) => red(o.cards[1]) !== red(o.cards[3])),
  E('cards', 'Same suit', 'İkisi aynı seriden (♠♥♦♣)', (o) => o.cards[1] === o.cards[3]),
  E('cards', 'A pair (same rank)', 'Per (aynı değer)', (o) => o.cards[0] === o.cards[2]),
  E('cards', 'At least one face card (J, Q, K)', 'En az bir resimli kart (J, Q, K)', (o) => face(o.cards[0]) || face(o.cards[2])),
  E('cards', 'At least one ace', 'En az bir as', (o) => o.cards[0] === 14 || o.cards[2] === 14),
  E('cards', 'At least one heart', 'En az bir kupa ♥', (o) => o.cards[1] === 1 || o.cards[3] === 1),
  E('cards', 'Both cards are hearts', 'İki kart da kupa ♥', (o) => o.cards[1] === 1 && o.cards[3] === 1),
  E('cards', 'Both cards are higher than 10 (ace = 14)', 'İki kart da 10\'dan büyük (as = 14)', (o) => rk(o.cards[0], true) > 10 && rk(o.cards[2], true) > 10),
  E('cards', 'Card values sum to 20 or more (ace = 14)', 'Kart toplamı 20 veya fazla (as = 14)', (o) => o.cards[0] + o.cards[2] >= 20),
  E('cards', 'Card values sum to 10 or less (ace = 14)', 'Kart toplamı 10 veya az (as = 14)', (o) => o.cards[0] + o.cards[2] <= 10),
  E('cards', 'Second card is higher than the first (ace = 14)', 'İkinci kart birinciden yüksek (as = 14)', (o) => o.cards[2] > o.cards[0]),
  E('cards', 'Both are number cards (2–10)', 'İkisi de sayı kartı (2–10)', (o) => o.cards[0] <= 10 && o.cards[2] <= 10),
  E('coins', 'All three heads', 'Üçü de tura', (o) => hd(o) === 3), E('coins', 'Exactly two heads', 'Tam iki tura', (o) => hd(o) === 2), E('coins', 'Exactly one head', 'Tam bir tura', (o) => hd(o) === 1),
  E('coins', 'At least two heads', 'En az iki tura', (o) => hd(o) >= 2), E('coins', 'At least one tail', 'En az bir yazı', (o) => hd(o) < 3), E('coins', 'All three the same', 'Üçü de aynı', (o) => hd(o) % 3 === 0),
  E('coins', 'First heads and last tails', 'İlki tura, sonuncusu yazı', (o) => o.coins[0] && !o.coins[2]),
  E('coins', 'No two heads in a row', 'Art arda iki tura yok', (o) => !(o.coins[0] && o.coins[1]) && !(o.coins[1] && o.coins[2])),
];
const DICE = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) DICE.push([1 / 36, { dice: [a, b] }]);
const CARDS = []; for (let i = 0; i < 52; i++) for (let j = 0; j < 52; j++) if (i !== j) CARDS.push([1 / 2652, { cards: [2 + (i % 13), Math.floor(i / 13), 2 + (j % 13), Math.floor(j / 13)] }]);
const COINS = []; for (let m = 0; m < 8; m++) COINS.push([1 / 8, { coins: [!!(m & 4), !!(m & 2), !!(m & 1)] }]);
export const SPACE = { dice: DICE, cards: CARDS, coins: COINS };
export const prob = (e) => (e.p ??= sum(SPACE[e.cat].map(([w, o]) => (e.test(o) ? w : 0))));
export function makeOffers(perCat) { const out = []; for (const cat of ['dice', 'cards', 'coins']) for (const ev of R.sample(EVENTS.filter((e) => e.cat === cat && prob(e) > 0.04 && prob(e) < 0.92), perCat)) {
  const p = prob(ev), fair = (1 - p) / p, r = R.f(); const mult = r < 0.5 ? 1 : r < 0.83 ? 1.1 + R.f() * 0.2 : 0.9 - R.f() * 0.18; const odds = Math.max(0.05, rnd(fair * mult)); out.push({ ev, p, odds, fair, edge: mult === 1 ? 0 : odds / fair - 1 }); } return out; }
export const kelly = (p, b) => Math.max(0, (b * p - (1 - p)) / b);
export function rollWorld() { const d = R.sample([...Array(52).keys()], 2); return { dice: [R.int(1, 6), R.int(1, 6)], cards: [2 + (d[0] % 13), Math.floor(d[0] / 13), 2 + (d[1] % 13), Math.floor(d[1] / 13)], coins: [R.chance(0.5), R.chance(0.5), R.chance(0.5)] }; }
export const settleRound = (bets, ins, boost, w, io, bo) => { const reg = sum(bets.map((b) => (b.offer.ev.test(w) ? b.stake * b.offer.odds : -b.stake))); const sp = (ins ? (reg < 0 ? ins * io : -ins) : 0) + (boost ? (reg > 0 ? boost * bo : -boost) : 0); return { reg: rnd(reg), sp: rnd(sp), net: rnd(reg + sp) }; };
// worst and best net of the round over every possible outcome (categories are independent)
export function roundRange(bets, ins, boost, io, bo) { let set = new Set([0]); for (const cat of ['dice', 'cards', 'coins']) { const mine = bets.filter((b) => b.offer.ev.cat === cat); if (!mine.length) continue; const loc = new Set(SPACE[cat].map(([, o]) => rnd(sum(mine.map((b) => (b.offer.ev.test(o) ? b.stake * b.offer.odds : -b.stake))), 4))); const nx = new Set(); for (const a of set) for (const b of loc) nx.add(rnd(a + b, 4)); set = nx; }
  const nets = [...set].map((reg) => reg + (ins ? (reg < 0 ? ins * io : -ins) : 0) + (boost ? (reg > 0 ? boost * bo : -boost) : 0)); return [rnd(Math.min(...nets)), rnd(Math.max(...nets))]; }

// ---------- Marble Olympics ----------
export const poisson = (l) => { if (l <= 0) return 0; const L0 = Math.exp(-l); let k = 0, p = 1; do { k++; p *= R.f(); } while (p > L0); return k - 1; };
const binom = (n, p) => { let k = 0; for (let i = 0; i < n; i++) if (R.f() < p) k++; return k; };
export function marbleTeams() { const mk = () => { const acc = 0.2 * (0.75 + R.f() * 0.5), goals = 3.5 + R.f() * 4.5; return { acc, rate: goals / (90 * acc) }; }; return [mk(), mk()]; }
export const marbleBracket = (t) => [0, 1].map(() => { const shots = poisson(t.rate * 90); return { shots, goals: binom(shots, t.acc), against: R.int(2, 7) }; });
export const expGoals = (t, left) => t.rate * t.acc * left;
export const marbleFair = (sc, T, m) => { const l = Math.max(0, 90 - m); return (sc[0] + expGoals(T[0], l)) * (sc[1] + expGoals(T[1], l)); };
export function makeSide(kind, a, b, T, left) { const ea = a + expGoals(T[0], left), eb = b + expGoals(T[1], left);
  if (kind === 'overA') { const k = Math.max(a, Math.round(ea)) + 0.5; return { l: [`Orange finishes above ${k}: pays 10`, `Turuncu ${k} üstünde biter: 10 öder`], pay: (x) => (x > k ? 10 : 0) }; }
  if (kind === 'overB') { const k = Math.max(b, Math.round(eb)) + 0.5; return { l: [`Red finishes above ${k}: pays 10`, `Kırmızı ${k} üstünde biter: 10 öder`], pay: (_, y) => (y > k ? 10 : 0) }; }
  if (kind === 'overT') { const k = Math.max(a + b, Math.round(ea + eb)) + 0.5; return { l: [`Total goals above ${k}: pays 10`, `Toplam gol ${k} üstü: 10 öder`], pay: (x, y) => (x + y > k ? 10 : 0) }; }
  if (kind === 'sqA') return { l: ['Pays Orange total squared', 'Turuncu toplamının karesini öder'], pay: (x) => x * x };
  if (kind === 'diff') return { l: ['Pays |Orange − Red|', '|Turuncu − Kırmızı| farkını öder'], pay: (x, y) => Math.abs(x - y) };
  const k = Math.max(b, Math.round(eb)); return { l: [`Red finishes on exactly ${k}: pays 20`, `Kırmızı tam ${k} ile biter: 20 öder`], pay: (_, y) => (y === k ? 20 : 0) }; }
// exact price: goals still to come are Poisson (a thinned Poisson shot process)
export const poisPmf = (l, n = 40) => { const p = [Math.exp(-l)]; for (let k = 1; k <= n; k++) p[k] = (p[k - 1] * l) / k; return p; };
export function priceSide(bet, a, b, T, left) { const pa = poisPmf(expGoals(T[0], left)), pb = poisPmf(expGoals(T[1], left)); let s = 0; for (let i = 0; i < pa.length; i++) for (let j = 0; j < pb.length; j++) s += pa[i] * pb[j] * bet.pay(a + i, b + j); return s; }

// ---------- Basketball ----------
export const QTR = 600, GAME = 2400;
export const bbTeams = () => { const mk = (name) => ({ name, shoot: 0.49 + R.normal() * 0.025, three: 0.3 + R.f() * 0.12, pace: 10 + R.f() * 2.5, stam: 0.035 + R.f() * 0.03 }); return [mk('Lions'), mk('Tigers')]; };
export const bbState = () => ({ t: 0, sc: [0, 0], q: [[0, 0], [0, 0], [0, 0], [0, 0]], fit: [100, 100], poss: [0, 0], ball: R.int(0, 1), lead: 0, ev: '' });
const bbClone = (s) => ({ ...s, sc: [...s.sc], q: s.q.map((x) => [...x]), fit: [...s.fit], poss: [...s.poss] });
export function bbStep(s, T) { if (s.t >= GAME) return s; const i = s.ball, tm = T[i], q = Math.min(3, Math.floor(s.t / QTR)); const end = Math.min(s.t + Math.max(4, Math.round(tm.pace + R.normal() * 3.5)), (q + 1) * QTR), used = end - s.t;
  s.poss[i] += used; for (const k of [0, 1]) s.fit[k] = Math.max(35, s.fit[k] - T[k].stam * used); const fm = 0.82 + 0.18 * (s.fit[i] / 100); let pts = 0, keep = false; s.ev = '';
  if (R.f() >= 0.12) { const three = R.f() < tm.three; if (R.f() < (three ? tm.shoot * 0.74 : tm.shoot * 1.04) * fm) pts = three ? 3 : 2; else if (R.f() < 0.28) keep = true; if (!pts && !keep && R.f() < 0.09) pts = R.int(1, 2); }
  s.t = end; s.sc[i] += pts; s.q[q][i] += pts; s.lead = Math.max(s.lead, Math.abs(s.sc[0] - s.sc[1])); if (pts) s.ev = `${tm.name} +${pts}`; if (!keep) s.ball = 1 - i;
  if (s.t % QTR === 0 && s.t < GAME) { const rec = s.t === 2 * QTR ? 25 : 12; s.fit = s.fit.map((f) => Math.min(100, f + rec)); } return s; }
export const bbValue = (m, s) => ({ total: s.sc[0] + s.sc[1], lions: s.sc[0], tigers: s.sc[1], margin: s.sc[0] - s.sc[1], quarter: sum(s.q[m.q]), half: sum(s.q[(2 * m.q) % 4]) + sum(s.q[(2 * m.q + 1) % 4]), lead: s.lead }[m.kind]);
export const bbSettleT = (m) => (m.kind === 'quarter' ? (m.q + 1) * QTR : m.kind === 'half' ? (2 * m.q + 2) * QTR : GAME);
export function bbFair(m, s, T, sims = 200) { let tot = 0; const until = bbSettleT(m); for (let k = 0; k < sims; k++) { const x = bbClone(s); while (x.t < until) bbStep(x, T); tot += bbValue(m, x); } return tot / sims; }

// ---------- ETF Challenge ----------
export const pkgEdge = (q) => ({ buy: rnd(sum(q.st.map((s) => s.bid)) - q.ask), sell: rnd(q.bid - sum(q.st.map((s) => s.ask))) });

// ---------- Order books: largest risk-free profit = match highest bids with lowest asks while they cross ----------
export function crossProfit(books) { const asks = books.map((b) => ({ p: b.ask, q: b.aq })).sort((x, y) => x.p - y.p), bids = books.map((b) => ({ p: b.bid, q: b.bq })).sort((x, y) => y.p - x.p); let i = 0, j = 0, tot = 0; const legs = [];
  while (i < asks.length && j < bids.length && bids[j].p > asks[i].p + 1e-9) { const n = Math.min(asks[i].q, bids[j].q); tot += n * (bids[j].p - asks[i].p); legs.push({ n, buy: asks[i].p, sell: bids[j].p }); asks[i].q -= n; bids[j].q -= n; if (!asks[i].q) i++; if (!bids[j].q) j++; } return { tot: rnd(tot), legs }; }

// ---------- AKQ poker (half street): pot P, bet s. You bet or check first; or you face a bet. ----------
// Equilibrium: bet A always, never K, bluff Q with prob s/(P+s); facing a bet call A always, fold Q, call K so that total calls = P/(P+s)
export const akqBluff = (P, s) => s / (P + s);
export const akqCallK = (P, s) => Math.max(0, Math.min(1, 2 * (P / (P + s)) - 1));
// expected chips won from this point (the pot counts as won money), against an opponent who calls K with prob c / bluffs Q with prob b
export const akqBetEV = (card, act, P, s, c) => { const others = [14, 13, 12].filter((x) => x !== card); return sum(others.map((o) => { const w = card > o; if (act === 'check') return w ? P : 0; const pc = o === 14 ? 1 : o === 13 ? c : 0; return pc * (w ? P + s : -s) + (1 - pc) * P; })) / 2; };
export const akqCallEV = (card, act, P, s, b) => { if (act === 'fold') return 0; const w = [14, 13, 12].filter((x) => x !== card).map((o) => [o, o === 14 ? 1 : o === 12 ? b : 0]); const tot = sum(w.map((x) => x[1])); return tot ? sum(w.map(([o, p]) => p * (card > o ? P + s : -s))) / tot : 0; };
