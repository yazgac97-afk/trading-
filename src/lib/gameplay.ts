// Gameplay preferences shared by every game: how answers are submitted, how feedback advances,
// focus behaviour and keyboard shortcuts for choices and trades. Stored locally (prefs "gameplay").
import { useSyncExternalStore } from 'react';
import { loadPrefs, savePrefs } from './store';

export type SubmitMode = 'enter' | 'inactivity';
export type GameLayout = 'focus' | 'professional' | 'terminal';
export interface Gameplay {
  layout: GameLayout;          // game screens: Focus (big stimulus, no chrome), Professional (default), Terminal (dense)
  submit: SubmitMode;          // Enter to submit (default) or submit after you stop typing
  inactivityMs: number;        // 250 … 2000
  instantChoice: boolean;      // 1–9 / A–E / Y·N / T·F pick and submit a choice at once
  autoFocus: boolean;          // keep the answer box focused
  feedbackMs: number;          // Coach feedback after a correct answer: 0 = instant, -1 = wait for Enter
  holdOnMistake: boolean;      // after a wrong answer keep the explanation until Enter
  arrowStep: boolean;          // ↑/↓ change prices and sizes in number boxes (Shift = ×10)
  tradeKeys: boolean;          // B buy · S sell · P pass in trading games
}
export const DEFAULT_GAMEPLAY: Gameplay = { layout: 'professional', submit: 'enter', inactivityMs: 750, instantChoice: true, autoFocus: true, feedbackMs: -1, holdOnMistake: true, arrowStep: true, tradeKeys: true };
export const INACTIVITY_OPTIONS = [250, 300, 500, 750, 1000, 1500, 2000];
export const FEEDBACK_OPTIONS = [0, 100, 250, 500, 1000, 2000, -1];

let cache: Gameplay | null = null; let ver = 0; const subs = new Set<() => void>();
export const loadGameplay = (): Gameplay => (cache ??= { ...DEFAULT_GAMEPLAY, ...loadPrefs('gameplay', {} as Partial<Gameplay>) });
export const saveGameplay = (p: Partial<Gameplay>) => { cache = { ...loadGameplay(), ...p }; savePrefs('gameplay', cache); ver++; subs.forEach((f) => f()); };
export const useGameplay = () => { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver); return loadGameplay(); };

/** Answer-time clock. An inactivity auto-submit stamps the time of the last keystroke, so the wait
 *  before the automatic submission is never added to the measured response time. */
let stamped: number | null = null;
export const answerNow = (): number => stamped ?? Date.now();
export function withAnswerTime(at: number, fn: () => void) { stamped = at; try { fn(); } finally { stamped = null; } }

/** A typed value that is still being written must never be auto-submitted. */
export function isCompleteNumber(s: string): boolean {
  const v = s.trim().replace(/\s+/g, ' ');
  if (!v) return false;
  if (/^[-−+]$/.test(v)) return false;                       // a lone sign
  if (/[-−+*/×÷.,:]$/.test(v)) return false;                 // ends with an operator or separator
  if (/^[-−]?[.,]$/.test(v)) return false;
  if (/\/\s*$/.test(v) || /\/\s*0+$/.test(v)) return false;  // a/ or a/0
  return /\d/.test(v);
}

/** Next value when stepping a number with the arrow keys (keeps the number of decimals typed). */
export function stepValue(s: string, dir: 1 | -1, big: boolean): string | null {
  const v = s.trim().replace(',', '.');
  if (!/^-?\d*(\.\d+)?$/.test(v) || v === '' || v === '-') return v === '' ? String(dir > 0 ? 1 : 0) : null;
  const dec = (v.split('.')[1] ?? '').length;
  const unit = Math.pow(10, -dec) * (big ? 10 : 1);
  const n = Math.round((parseFloat(v) + dir * unit) * Math.pow(10, dec)) / Math.pow(10, dec);
  return n.toFixed(dec);
}
