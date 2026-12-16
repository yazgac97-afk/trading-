// Tests for the "Trading Interview" ultimate upgrade: dice faces, card pips, mistake classes,
// performance index, idempotent backup import, CSV export, rebrand compatibility.
import { beforeEach, describe, expect, it } from 'vitest';

class Mem { m = new Map<string, string>(); get length() { return this.m.size; } key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; } setItem(k: string, v: string) { this.m.set(k, String(v)); } removeItem(k: string) { this.m.delete(k); } clear() { this.m.clear(); } }
(globalThis as unknown as { localStorage: Mem }).localStorage = new Mem();

import { FACE_ROT, frontFace, PIPS } from '../src/ui/table';
import { classify, performanceIndex, SKILLS } from '../src/Performance';
import { exportAll, importAll } from '../src/lib/backup';
import { clearAttempts, flush, loadAttempts, logAttempt, type Attempt } from '../src/lib/attempts';
import { toCsv } from '../src/lib/persist';
import type { History } from '../src/lib/store';

beforeEach(() => { clearAttempts(); localStorage.clear(); });

describe('dice engine', () => {
  it('every face rotation shows the intended face', () => {
    for (let v = 1; v <= 6; v++) expect(frontFace(...FACE_ROT[v])).toBe(v);
  });
  it('the roll always settles on the predetermined face, whatever the extra spins', () => {
    for (let v = 1; v <= 6; v++) for (const sx of [0, 360, 720, -360]) for (const sy of [0, 360, 720, 1080]) {
      const [rx, ry] = FACE_ROT[v];
      expect(frontFace(rx + sx, ry + sy)).toBe(v);
    }
  });
  it('opposite faces add up to 7', () => {
    const opp = (v: number) => frontFace(FACE_ROT[v][0] + 180, FACE_ROT[v][1]);
    // turning 180° about x from the front face shows the back; for top/bottom it shows the other pole
    for (const v of [1, 2, 5, 6]) expect(v + opp(v)).toBe(7);
    for (const v of [3, 4]) expect(v + frontFace(FACE_ROT[v][0], FACE_ROT[v][1] + 180)).toBe(7);
  });
});

describe('playing cards', () => {
  it('number cards have as many pips as their rank', () => {
    for (let r = 2; r <= 10; r++) expect(PIPS[r].length).toBe(r);
  });
  it('pips stay inside the card face', () => {
    for (const r of Object.keys(PIPS)) for (const [x, y] of PIPS[+r]) { expect(x).toBeGreaterThan(40); expect(x).toBeLessThan(210); expect(y).toBeGreaterThan(40); expect(y).toBeLessThan(310); }
  });
});

const A = (p: Partial<Attempt>): Attempt => ({ ts: Date.now(), g: 'mm-int', m: 'reference', s: 's1', k: 'int:×', q: '47 × 53', a: '2491', u: '2490', ok: false, ms: 3000, ...p });

describe('mistake classification', () => {
  it('reads the evidence in the answer', () => {
    expect(classify(A({ u: '' }))).toBe('timeout');
    expect(classify(A({ u: '-2491' }))).toBe('sign');
    expect(classify(A({ u: '24910' }))).toBe('place');
    expect(classify(A({ u: '2490' }))).toBe('slip');
    expect(classify(A({ u: '1200' }))).toBe('arithmetic');
    expect(classify(A({ k: 'frac:+', a: '3/7', u: '3/8' }))).toBe('denominator');
    expect(classify(A({ k: 'seq:medium' }))).toBe('pattern');
    expect(classify(A({ k: 'mm:pass' }))).toBe('missed');
  });
});

describe('performance index', () => {
  it('says "insufficient data" instead of scoring unattempted skills as zero', () => {
    const r = performanceIndex({} as History);
    expect(r.index).toBeNull();
    expect(r.skills.every((s) => s.score === null)).toBe(true);
    expect(r.skills.length).toBe(16);
  });
  it('scores a skill with enough independent attempts and leaves the others out', () => {
    const sk = SKILLS.find((s) => s.games.includes('mm-int')) ?? SKILLS[0];
    const g = sk.games[0];
    for (let i = 0; i < 40; i++) logAttempt(A({ g, k: sk.kinds?.[0] ? `${sk.kinds[0]}x` : 'int:×', s: `s${i % 4}`, ok: i % 5 !== 0, u: i % 5 ? '2491' : '2400', ts: Date.now() - i * 60000 }));
    flush();
    const r = performanceIndex({} as History);
    const got = r.skills.find((s) => s.id === sk.id)!;
    expect(got.score).not.toBeNull();
    expect(got.score!).toBeGreaterThan(0); expect(got.score!).toBeLessThanOrEqual(1000);
    expect(r.covered).toBeGreaterThanOrEqual(1);
    expect(r.index).not.toBeNull();
  });
  it('coach-mode and hinted attempts do not count as independent', () => {
    const sk = SKILLS[0]; const g = sk.games[0];
    for (let i = 0; i < 40; i++) logAttempt(A({ g, m: 'coach', ok: true, u: '2491' }));
    flush();
    expect(performanceIndex({} as History).skills.find((s) => s.id === sk.id)!.score).toBeNull();
  });
});

describe('backup', () => {
  it('importing the same backup twice never duplicates anything', () => {
    for (let i = 0; i < 10; i++) logAttempt(A({ ts: 1_700_000_000_000 + i, s: 'x' }));
    flush();
    localStorage.setItem('spreaddesk.v1.history', JSON.stringify({ 'mm-int': [{ ts: 1, score: 5, label: 'a' }] }));
    const json = exportAll();
    expect(JSON.parse(json).app).toBe('trading-interview');
    expect(importAll(json).ok).toBe(true);
    expect(importAll(json).ok).toBe(true);
    expect(loadAttempts().length).toBe(10);
    expect(JSON.parse(localStorage.getItem('spreaddesk.v1.history')!)['mm-int'].length).toBe(1);
  });
  it('still accepts backups made under the old Spread Desk name', () => {
    expect(importAll(JSON.stringify({ app: 'spread-desk', version: 1, history: {} })).ok).toBe(true);
    expect(importAll(JSON.stringify({ app: 'something-else' })).ok).toBe(false);
  });
});

describe('CSV export', () => {
  it('quotes separators and keeps Excel-friendly header', () => {
    const s = toCsv(['a', 'b'], [['x;y', 'he said "hi"'], [1, 2]]);
    expect(s.startsWith('﻿sep=;\n')).toBe(true);
    expect(s).toContain('"x;y";"he said ""hi"""');
    expect(s.trim().split('\n').length).toBe(4);
  });
});
