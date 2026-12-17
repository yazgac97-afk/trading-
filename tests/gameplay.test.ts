import { describe, expect, it } from 'vitest';
import { answerNow, isCompleteNumber, stepValue, withAnswerTime } from '../src/lib/gameplay';
describe('answer input helpers', () => {
  it('never treats unfinished numbers as complete', () => {
    for (const s of ['', ' ', '-', '−', '+', '12.', '3/', '3/0', '1,', '5*', '0.']) expect(isCompleteNumber(s)).toBe(false);
    for (const s of ['0', '-4', '12.5', '3/8', '1 1/2', '45%', '2,5']) expect(isCompleteNumber(s)).toBe(true);
  });
  it('steps prices by their last decimal', () => {
    expect(stepValue('100', 1, false)).toBe('101');
    expect(stepValue('99.5', -1, false)).toBe('99.4');
    expect(stepValue('1.25', 1, true)).toBe('1.35');
    expect(stepValue('', 1, false)).toBe('1');
    expect(stepValue('3/8', 1, false)).toBeNull();
  });
  it('stamps the keystroke time for auto-submits only', () => {
    let seen = 0;
    withAnswerTime(1234, () => { seen = answerNow(); });
    expect(seen).toBe(1234);
    expect(Math.abs(answerNow() - Date.now())).toBeLessThan(50);
  });
});
