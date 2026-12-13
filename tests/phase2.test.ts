import { describe, expect, it } from 'vitest';
import { TEMPLATES, quantChoices, quantCorrect } from '../src/lib/quantgen';
import { DERIV_SETS } from '../src/lib/derivgen';
import { derivCorrect } from '../src/games/Exercises';
import { FIRMS } from '../src/games/firms';
import { parseNum } from '../src/lib/util';

describe('quant generator', () => {
  it('every template answers itself and offers exactly one correct choice', () => {
    for (const [topic, ts] of Object.entries(TEMPLATES)) {
      for (const tpl of ts) for (let k = 0; k < 60; k++) {
        const q = tpl();
        expect(Number.isFinite(q.ans), `${topic} ${q.q[0]}`).toBe(true);
        expect(quantCorrect(q, q.ans)).toBe(true);
        expect(quantCorrect(q, parseNum(q.disp))).toBe(true);
        const ch = quantChoices(q);
        expect(new Set(ch).size).toBe(4);
        expect(ch.filter((c) => quantCorrect(q, parseNum(c))).length, `${q.q[0]} ${ch} ${q.ans}`).toBe(1);
      }
    }
  });
  it('monte carlo agrees with closed forms', () => {
    // deuce with p = 0.6: Bob wins with q²/(p²+q²)
    let bob = 0; const N = 100000;
    for (let i = 0; i < N; i++) { let d = 0; while (Math.abs(d) < 2) d += Math.random() < 0.6 ? 1 : -1; if (d < 0) bob++; }
    expect(bob / N).toBeCloseTo(0.16 / (0.36 + 0.16), 2);
    // one re-roll of an 8-sided die, keep 5–8: 5.5
    let s = 0; for (let i = 0; i < N; i++) { const a = 1 + Math.floor(Math.random() * 8); s += a >= 5 ? a : 1 + Math.floor(Math.random() * 8); }
    expect(s / N).toBeCloseTo(5.5, 1);
  });
});

describe('derivatives exercises', () => {
  it('every generator checks its own answer', () => {
    for (const sets of Object.values(DERIV_SETS)) for (const st of sets) for (let k = 0; k < 100; k++) {
      const q = st.gen();
      expect(derivCorrect(q, String(q.ans)), q.q[0]).toBe(true);
      if (q.choices) expect(q.choices).toContain(q.ans);
    }
  });
});

describe('firm assessments', () => {
  it('build the right number of self-consistent items', () => {
    for (const [id, f] of Object.entries(FIRMS)) {
      const secs = f.modes ? f.modes.flatMap((m) => m.sections) : f.sections;
      for (const s of secs) {
        const items = s.make();
        expect(items.length, id).toBe(s.count);
        for (const it of items) {
          if (s.mc) { expect(it.choices, id).toBeTruthy(); expect(it.choices!.filter((c) => it.check(c)).length, `${id} ${it.text[0]} ${it.choices}`).toBe(1); }
        }
      }
    }
  });
});
