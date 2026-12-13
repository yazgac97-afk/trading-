import { describe, expect, it } from 'vitest';
import { productSD, expectedCardProduct } from '../src/games/DiceCards';
import { cardValue, valueOfFirstCard } from '../src/games/CardsMM';
import { fruitValue } from '../src/games/Fruit';
import { mocValue } from '../src/games/MarketOfCards';
import { deck } from '../src/lib/cards';
import { newState, newTeams, playOut, GAME } from '../src/lib/basketball';
import { makeTeams, makeSide, priceSide } from '../src/lib/marble';

describe('dice and cards', () => {
  it('matches the known standard deviations', () => {
    expect(productSD(1, 1, true)).toBeCloseTo(19.97, 1);
    expect(productSD(1, 2, true)).toBeCloseTo(91.31, 1);
    expect(productSD(2, 1, true)).toBeCloseTo(205.18, 1);
    expect(productSD(2, 2, true)).toBeCloseTo(885.91, 1);
    expect(productSD(2, 2, false)).toBeCloseTo(743.42, 1);
  });
  it('expected product of two cards without replacement', () => {
    const vals = deck().map((c) => c.r);
    let s = 0, n = 0;
    for (let i = 0; i < vals.length; i++) for (let j = 0; j < vals.length; j++) if (i !== j) { s += vals[i] * vals[j]; n++; }
    expect(expectedCardProduct(vals, 2)).toBeCloseTo(s / n, 9);
    expect(expectedCardProduct(vals, 1)).toBeCloseTo(8, 9);
  });
});

describe('cards market making', () => {
  it('values and value of information', () => {
    const d = deck();
    const mean = d.reduce((a, c) => a + cardValue(c, true, null), 0) / 52;
    expect(mean).toBe(8);
    const v = valueOfFirstCard(d, 3, 23, 25, (c) => cardValue(c, true, null));
    expect(v).toBeGreaterThan(0);
    expect(cardValue({ r: 12, s: 0 }, true, { kind: 'blackNeg', en: '', tr: '' })).toBe(-12);
    expect(cardValue({ r: 12, s: 1 }, true, { kind: 'blackNeg', en: '', tr: '' })).toBe(12);
  });
});

describe('fruit', () => {
  it('applies events before multiplying', () => {
    const b = { aA: 7, oA: 5, aB: 2, oB: 4 };
    expect(fruitValue(b, null)).toBe(81);
    expect(fruitValue(b, 'appleInf')).toBe(162);
    expect(fruitValue(b, 'orangeDef')).toBe(9 * 5);
    expect(fruitValue({ aA: 5, oA: 5, aB: 0, oB: 4 }, 'round10')).toBe(50); // 45 → 50
  });
});

describe('market of cards', () => {
  it('deck averages', () => {
    const d = deck();
    expect(d.reduce((a, c) => a + mocValue(c, true), 0) / 52).toBeCloseTo(41.538, 3);
    expect(d.reduce((a, c) => a + mocValue(c, false), 0) / 52).toBeCloseTo(42.308, 3);
  });
});

describe('basketball', () => {
  it('produces realistic totals and finishes', () => {
    const totals: number[] = [];
    for (let k = 0; k < 60; k++) { const s = playOut(newState(), newTeams()); expect(s.t).toBe(GAME); totals.push(s.score[0] + s.score[1]); }
    const m = totals.reduce((a, b) => a + b, 0) / totals.length;
    expect(m).toBeGreaterThan(140);
    expect(m).toBeLessThan(240);
  });
});

describe('marble', () => {
  it('side bets are priced near their payout mean', () => {
    const [a, b] = makeTeams(10);
    const bet = makeSide(0, 'sqA', 0, 0, a, b, 90);
    const fv = priceSide(bet, 0, 0, a, b, 90, 20000);
    const mu = a.rate * a.acc * 90;
    expect(fv).toBeGreaterThan(mu * mu); // convexity: E[X²] > E[X]²
  });
});
