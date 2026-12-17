import { describe, expect, it } from 'vitest';
import { close, evaluate, parseAnswer } from '../src/lib/evalexpr';
describe('safe evaluator', () => {
  it('computes arithmetic with precedence', () => {
    expect(evaluate('2+3*4')).toBe(14); expect(evaluate('(2+3)*4')).toBe(20); expect(evaluate('2^3^2')).toBe(512);
    expect(evaluate('47 × 53')).toBe(2491); expect(evaluate('−5+2')).toBe(-3); expect(evaluate('15% * 640')).toBeCloseTo(96);
    expect(evaluate('1,024/4')).toBe(256);
  });
  it('handles combinatorics and functions', () => {
    expect(evaluate('C(52,5)')).toBe(2598960); expect(evaluate('5!')).toBe(120); expect(evaluate('P(5,2)')).toBe(20);
    expect(evaluate('sqrt(144)')).toBe(12); expect(evaluate('ln(e)')).toBeCloseTo(1); expect(evaluate('2pi')).toBeCloseTo(6.2832, 3);
    expect(evaluate('1 - (5/6)^4')).toBeCloseTo(0.5177, 4);
  });
  it('rejects code and garbage', () => {
    for (const s of ['alert(1)', 'process.exit()', '2+', '(1', 'x+1', '1/0']) expect(() => evaluate(s)).toThrow();
  });
  it('parses answers in the formats people type', () => {
    expect(parseAnswer('3/8')).toBe(0.375); expect(parseAnswer('37.5%')).toBe(0.375); expect(parseAnswer('1 1/2')).toBe(1.5);
    expect(parseAnswer('2,5')).toBe(2.5); expect(parseAnswer('−2')).toBe(-2); expect(parseAnswer('abc')).toBeNull();
    expect(close(0.1 + 0.2, 0.3)).toBe(true);
  });
});
import { validate } from '../src/ai/Generator';
describe('AI question validation', () => {
  it('verifies, flags and rejects', () => {
    expect(validate({ q: 'P(two sixes)?', answer: '1/36', expr: '(1/6)^2', solution: 's' }).status).toBe('verified');
    expect(validate({ q: 'x', answer: '0.5', expr: '1/3', solution: 's' }).status).toBe('rejected');
    expect(validate({ q: 'x', answer: '0.25', solution: 's' }).status).toBe('unverified');
    expect(validate({ q: 'x', answer: 'B', format: 'choice', choices: ['A', 'C'], solution: 's' }).status).toBe('rejected');
    expect(validate({ q: 'x', answer: 'abc', solution: 's' }).status).toBe('rejected');
    expect(validate({ q: '', answer: '1', solution: 's' }).status).toBe('rejected');
  });
});
