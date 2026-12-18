import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { autoMath } from '../src/lib/automath';

const tex = (s: string) => autoMath(s).filter((g) => g.tex).map((g) => g.v);
const ok = (t: string) => { expect(() => katex.renderToString(t, { throwOnError: true, strict: 'ignore' })).not.toThrow(); };

describe('autoMath', () => {
  it('typesets the worked example from the screenshot', () => {
    const s = 'You are short 1 at 105 and long 1 at 95, then short 2 at 110. Position = 1 − 1 − 2 = −2. If the value is 100: P&L = (105−100) + (100−95) + 2·(110−100) = 30. Break-even = (95 − 105 − 220)/(−2) = 115.';
    const t = tex(s);
    expect(t).toEqual([
      '\\text{Position} = 1 - 1 - 2 = -2',
      '\\text{P\\&L} = (105-100) + (100-95) + 2\\cdot (110-100) = 30',
      '\\text{Break-even} = \\frac{95 - 105 - 220}{-2} = 115',
    ]);
    t.forEach(ok);
    const plain = autoMath(s).filter((g) => !g.tex).map((g) => g.v).join('');
    expect(plain).toContain('You are short 1 at 105');
    expect(plain).toContain('If the value is 100: ');
  });
  it('leaves ranges, dates, times, lists and words alone', () => {
    for (const s of ['Size (1–9)', 'Card values: 2–10, J=11, Q=12', 'on 16.12.2026 at 10:45', '2, 4, 8, 16, ?', 'NeurOlympics 2', 'a 3rd card', 'well-known 2-step plan', 'bet $10 to win $30'])
      expect(tex(s)).toEqual([]);
  });
  it('handles percent, powers, roots, comparisons and thousands', () => {
    const t = tex('Use 15% × 640 = 96, then 2^10 = 1,024 and √144 = 12; if 3 > 2 keep going.');
    expect(t).toEqual(['15\\% \\times 640 = 96', '2^{10} = 1{,}024', '\\sqrt{144} = 12', '3 > 2']);
    t.forEach(ok);
  });
  it('marks standalone numbers for the maths font only', () => {
    const n = autoMath('Round 3 of 10 (50%) in NeurOlympics 2').filter((g) => g.num).map((g) => g.v);
    expect(n).toEqual(['3', '10', '50%', '2']);
  });
});
