// Flashcards with spaced repetition. Transparent schedule (an SM-2 variant, shown on the Flashcards page):
//   Again → back in 10 minutes, ease −0.20 (min 1.3), counts as a lapse
//   Hard  → interval × 1.2 (at least 1 day), ease −0.15
//   Good  → 1 day, then 3 days, then interval × ease
//   Easy  → Good’s interval × 1.3, ease +0.15
// Stored locally (prefs "flash"). The existing question SRS and the mistake review schedule are separate and untouched.
import { useSyncExternalStore } from 'react';
import { loadPrefs, savePrefs } from './store';
import type { SourceRef } from './knowledge';

export type CardKind = 'formula' | 'conversion' | 'definition' | 'shortcut' | 'principle' | 'question' | 'concept' | 'mistake';
export type Grade = 0 | 1 | 2 | 3;
export interface Card {
  id: string; front: string; back: string; kind: CardKind; deck: string; source?: SourceRef | { kind: 'ai' } | { kind: 'mistake'; key: string };
  created: number; due: number; interval: number; ease: number; reps: number; lapses: number; hist: { ts: number; g: Grade }[];
}
const DAY = 86400000;
let cache: Card[] | null = null; let ver = 0; const subs = new Set<() => void>();
export const loadCards = (): Card[] => (cache ??= loadPrefs('flash', { cards: [] as Card[] }).cards);
const persist = () => { savePrefs('flash', { cards: cache! }); ver++; subs.forEach((f) => f()); };
export const useCards = () => { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver); return loadCards(); };

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
/** Add cards; exact duplicates (same front and back) are skipped. Returns how many were added. */
export function addCards(cs: { front: string; back: string; kind: CardKind; deck: string; source?: Card['source'] }[]): number {
  const all = loadCards(); const seen = new Set(all.map((c) => `${norm(c.front)}|${norm(c.back)}`)); let n = 0;
  for (const c of cs) {
    if (!c.front.trim() || !c.back.trim()) continue;
    const k = `${norm(c.front)}|${norm(c.back)}`; if (seen.has(k)) continue; seen.add(k);
    all.push({ ...c, front: c.front.trim(), back: c.back.trim(), id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, created: Date.now(), due: Date.now(), interval: 0, ease: 2.5, reps: 0, lapses: 0, hist: [] });
    n++;
  }
  if (n) persist();
  return n;
}
export function updateCard(id: string, p: Partial<Pick<Card, 'front' | 'back' | 'deck' | 'kind'>>) { const c = loadCards().find((x) => x.id === id); if (c) { Object.assign(c, p); persist(); } }
export function deleteCard(id: string) { cache = loadCards().filter((c) => c.id !== id); persist(); }

/** Next state after a grade — pure, so it can be tested and shown. */
export function schedule(c: Pick<Card, 'interval' | 'ease' | 'reps' | 'lapses'>, g: Grade, now = Date.now()) {
  let { interval, ease, reps, lapses } = c;
  const good = reps === 0 ? 1 : reps === 1 ? 3 : Math.max(1, Math.round(interval * ease));
  if (g === 0) { lapses++; reps = 0; ease = Math.max(1.3, ease - 0.2); interval = 0; return { interval, ease, reps, lapses, due: now + 10 * 60000 }; }
  if (g === 1) { ease = Math.max(1.3, ease - 0.15); interval = Math.max(1, Math.round(interval * 1.2)); }
  if (g === 2) interval = good;
  if (g === 3) { interval = Math.max(1, Math.round(good * 1.3)); ease += 0.15; }
  reps++;
  return { interval, ease: Math.round(ease * 100) / 100, reps, lapses, due: now + interval * DAY };
}
export function grade(id: string, g: Grade) {
  const c = loadCards().find((x) => x.id === id); if (!c) return;
  Object.assign(c, schedule(c, g)); c.hist.push({ ts: Date.now(), g }); persist();
}
export const dueCards = (now = Date.now(), deck?: string) => loadCards().filter((c) => c.due <= now && (!deck || c.deck === deck)).sort((a, b) => a.due - b.due);
export function retention(days = 30) {
  const since = Date.now() - days * DAY; const h = loadCards().flatMap((c) => c.hist.filter((x) => x.ts >= since));
  return { reviews: h.length, recalled: h.filter((x) => x.g > 0).length, rate: h.length ? h.filter((x) => x.g > 0).length / h.length : null };
}

/** Ready-made decks generated from verified arithmetic (computed, not typed by hand). */
export function conversionDeck(): { front: string; back: string; kind: CardKind; deck: string }[] {
  const out: { front: string; back: string; kind: CardKind; deck: string }[] = [];
  for (const d of [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 16]) for (let n = 1; n < d; n++) {
    if (gcd(n, d) !== 1) continue;
    const v = n / d; const s = Number.isInteger(v * 1e4) ? String(v) : v.toFixed(4);
    out.push({ front: `$\\frac{${n}}{${d}}$ = ? (decimal and %)`, back: `$${s}$ ≈ $${(v * 100).toFixed(2).replace(/\.?0+$/, '')}\\%$`, kind: 'conversion', deck: 'Fractions ↔ decimals' });
  }
  for (let n = 11; n <= 30; n++) out.push({ front: `$${n}^2$ = ?`, back: `$${n * n}$`, kind: 'conversion', deck: 'Squares 11–30' });
  for (let n = 2; n <= 12; n++) out.push({ front: `$${n}^3$ = ?`, back: `$${n ** 3}$`, kind: 'conversion', deck: 'Cubes 2–12' });
  return out;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
