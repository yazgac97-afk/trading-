// Spaced repetition for library questions (Leitner boxes). Marking a question updates its box:
// solved -> next box, review -> box 1, missed -> box 0 (due again today). Intervals in days.
export const INTERVALS = [0, 1, 3, 7, 14, 30, 60];
export type Srs = Record<number, { box: number; due: number; n: number }>;
const KEY = 'spreaddesk.v1.srs';
const DAY = 86400000;
export function loadSrs(): Srs { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } }
export function saveSrs(s: Srs) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full */ } }
const startOfDay = (ts: number) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
export function srsUpdate(id: number, status: 'solved' | 'review' | 'missed' | null, now = Date.now()) {
  const s = loadSrs();
  if (!status) { delete s[id]; saveSrs(s); return; }
  const cur = s[id] ?? { box: 0, due: now, n: 0 };
  const box = status === 'solved' ? Math.min(INTERVALS.length - 1, cur.box + 1) : status === 'review' ? 1 : 0;
  s[id] = { box, due: startOfDay(now) + INTERVALS[box] * DAY, n: cur.n + 1 };
  saveSrs(s);
}
/** Question ids due today or earlier, oldest first. */
export function dueIds(now = Date.now()): number[] {
  const s = loadSrs(); const end = startOfDay(now) + DAY - 1;
  return Object.entries(s).filter(([, v]) => v.due <= end).sort((a, b) => a[1].due - b[1].due).map(([k]) => +k);
}
/** Give questions marked before spaced repetition existed a schedule from their mark date (runs once per question). */
export function seedSrs(marks: Record<number, { s: 'solved' | 'review' | 'missed'; ts: number }>) {
  const s = loadSrs(); let changed = false;
  for (const [id, m] of Object.entries(marks)) {
    if (s[+id]) continue;
    const box = m.s === 'solved' ? 1 : m.s === 'review' ? 1 : 0;
    s[+id] = { box, due: startOfDay(m.ts) + INTERVALS[box] * DAY, n: 1 }; changed = true;
  }
  if (changed) saveSrs(s);
}
