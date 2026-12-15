// Tests for the Dec 2026 upgrade: method explanations, statistics, trade attribution, spaced repetition, backup merge.
import { beforeEach, describe, expect, it } from 'vitest';

// minimal localStorage for the node test environment
class Mem { m = new Map<string, string>(); get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; } setItem(k: string, v: string) { this.m.set(k, String(v)); } removeItem(k: string) { this.m.delete(k); } clear() { this.m.clear(); } }
(globalThis as unknown as { localStorage: Mem }).localStorage = new Mem();

import { explainMath } from '../src/lib/mathexplain';
import { genQ, genPreset, PRESET } from '../src/lib/mathgen';
import { quantile, stats, weaknesses, type Attempt } from '../src/lib/attempts';
import { edgeOf, pnlOf, position, missedEdge, type TradeRow } from '../src/ui/trades';
import { srsUpdate, dueIds, loadSrs, INTERVALS } from '../src/lib/srs';
import { exportAll, importAll, restoreSnapshot } from '../src/lib/backup';

beforeEach(() => localStorage.clear());

describe('fastest-method explanations', () => {
  it('end on the correct answer for generated integer questions', () => {
    let checked = 0;
    for (let i = 0; i < 600; i++) {
      const q = genQ({ ...PRESET.int, missing: false, percent: false, extras: true, negatives: i % 3 === 0 });
      const ex = explainMath(q.text, q.display);
      expect(ex, q.text).not.toBeNull();
      const nums = (ex!.fast[0].match(/-?\d+(\.\d+)?/g) || []).map(Number);
      expect(nums[nums.length - 1], `${q.text} → ${ex!.fast[0]}`).toBeCloseTo(q.answer, 6);
      checked++;
    }
    expect(checked).toBe(600);
  });
  it('cover every preset family without failing', () => {
    for (const p of ['int', 'dec', 'frac', 'full', 'firm'] as const) for (let i = 0; i < 200; i++) { const q = genPreset(p); expect(explainMath(q.text, q.display), q.text).not.toBeNull(); }
  });
  it('known shortcuts', () => {
    expect(explainMath('47 × 53', '2491')!.fast[0]).toContain('50² − 3²');
    expect(explainMath('85²', '7225')!.fast[0]).toContain('8 × 9');
    expect(explainMath('15% × 640', '96')!.fast[0]).toContain('96');
  });
});

describe('statistics', () => {
  const mk = (ok: boolean, ms: number, k = 'int:+'): Attempt => ({ ts: Date.now(), g: 'mm-int', m: 'reference', s: 'a', k, q: `${ms}`, a: '1', u: ok ? '1' : '2', ok, ms });
  it('quantiles and rates', () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    const s = stats([mk(true, 1000), mk(false, 2000), mk(true, 3000)]);
    expect(s.acc).toBeCloseTo(2 / 3); expect(s.medMs).toBe(2000); expect(s.fastOk).toBe(1000); expect(s.slowOk).toBe(3000);
    expect(s.qpm).toBeCloseTo(3 / (6000 / 60000)); expect(s.cpm).toBeCloseTo(2 / 0.1);
  });
  it('weak spot ranks the error-prone slow type first', () => {
    const rows = [...Array(10)].map(() => mk(true, 1000, 'int:+')).concat([...Array(10)].map((_, i) => mk(i % 2 === 0, 4000, 'int:×')));
    expect(weaknesses(rows)[0].k).toBe('int:×');
  });
});

describe('trade attribution', () => {
  const r = (side: TradeRow['side'], qty: number, px: number, fair: number, settle: number): TradeRow => ({ when: '', side, qty, px, fair, settle });
  it('edge, P&L and luck', () => {
    const b = r('buy', 2, 20, 24, 18);
    expect(edgeOf(b)).toBe(8); expect(pnlOf(b)).toBe(-4);
    const s = r('sell', 1, 30, 24, 27);
    expect(edgeOf(s)).toBe(6); expect(pnlOf(s)).toBe(3);
  });
  it('missed edge on a pass', () => {
    expect(missedEdge({ when: '', side: 'pass', qty: 0, px: NaN, fair: 25, settle: 25, bid: 20, ask: 22 })).toBe(3);
    expect(missedEdge({ when: '', side: 'pass', qty: 0, px: NaN, fair: 21, settle: 21, bid: 20, ask: 22 })).toBe(0);
  });
  it('average-cost position with partial close and flip', () => {
    const p = position([r('buy', 2, 10, 0, 0), r('sell', 3, 13, 0, 0)], 12);
    expect(p.qty).toBe(-1); expect(p.realized).toBe(6); expect(p.avg).toBe(13); expect(p.unrealized).toBe(1);
    // breakeven: value where realised + unrealised = 0 → 6 + (-1)(V − 13) = 0 → V = 19
    expect(p.breakeven).toBe(19);
  });
});

describe('spaced repetition', () => {
  it('moves through boxes and comes due', () => {
    const day = 86400000; const t0 = new Date(2026, 0, 1, 10).getTime();
    srsUpdate(5, 'solved', t0); expect(loadSrs()[5].box).toBe(1);
    expect(dueIds(t0)).not.toContain(5); expect(dueIds(t0 + INTERVALS[1] * day)).toContain(5);
    srsUpdate(5, 'missed', t0); expect(loadSrs()[5].box).toBe(0); expect(dueIds(t0)).toContain(5);
    srsUpdate(5, null); expect(loadSrs()[5]).toBeUndefined();
  });
});

describe('backup', () => {
  it('merges without losing anything and can restore the snapshot', () => {
    localStorage.setItem('spreaddesk.v1.history', JSON.stringify({ g: [{ ts: 1, score: 5, label: 'a' }] }));
    localStorage.setItem('spreaddesk.v1.prefs.x', '{"a":1}');
    const other = JSON.stringify({ app: 'spread-desk', version: 2, data: { history: JSON.stringify({ g: [{ ts: 2, score: 7, label: 'a' }], h: [{ ts: 3, score: 1, label: 'b' }] }), 'prefs.x': '{"a":2}', 'prefs.y': '{"b":1}' } });
    expect(importAll(other).ok).toBe(true);
    const h = JSON.parse(localStorage.getItem('spreaddesk.v1.history')!);
    expect(h.g.map((r: { ts: number }) => r.ts)).toEqual([1, 2]); expect(h.h).toHaveLength(1);
    expect(localStorage.getItem('spreaddesk.v1.prefs.x')).toBe('{"a":1}'); // existing settings win
    expect(localStorage.getItem('spreaddesk.v1.prefs.y')).toBe('{"b":1}');  // missing ones are filled
    expect(restoreSnapshot()).toBe(true);
    expect(JSON.parse(localStorage.getItem('spreaddesk.v1.history')!).h).toBeUndefined();
    expect(JSON.parse(exportAll()).version).toBe(2);
  });
  it('accepts version 1 backups and rejects foreign files', () => {
    expect(importAll(JSON.stringify({ app: 'spread-desk', version: 1, history: { g: [{ ts: 9, score: 1, label: 'z' }] }, qmarks: {}, read: {} })).ok).toBe(true);
    expect(JSON.parse(localStorage.getItem('spreaddesk.v1.history')!).g[0].ts).toBe(9);
    expect(importAll('{"hello":1}').ok).toBe(false);
  });
});
