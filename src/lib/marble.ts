// The Marble Olympics engine: two teams shoot marbles at a goal for 90 game minutes. Shots arrive as a Poisson
// process; each scores with the team's hidden accuracy. Used for the live match and Monte Carlo side-bet pricing.
import { poisson } from './util';

export interface MTeam { name: string; rate: number; acc: number } // shots per game minute, goal probability per shot
export interface MatchRec { opp: string; shots: number; goals: number; oppGoals: number }

/** Shots per goal: about 5 / 10 / 15 for 10 / 20 / 30-minute matches (5-minute matches use 5). */
export function makeTeams(realMin: number): [MTeam, MTeam] {
  const spg = realMin >= 30 ? 15 : realMin >= 20 ? 10 : 5;
  const mk = (name: string): MTeam => {
    const acc = (1 / spg) * (0.75 + Math.random() * 0.5);
    const goals = 3.5 + Math.random() * 4.5;           // expected goals over 90'
    return { name, acc, rate: goals / (90 * acc) };
  };
  return [mk('Orange'), mk('Red')];
}
const binom = (n: number, p: number) => { let k = 0; for (let i = 0; i < n; i++) if (Math.random() < p) k++; return k; };
/** Two earlier rounds per finalist, played with the same rates and accuracies as the final. */
export function bracket(t: MTeam): MatchRec[] {
  return ['Quarter-final', 'Semi-final'].map((opp) => { const shots = poisson(t.rate * 90); return { opp, shots, goals: binom(shots, t.acc), oppGoals: Math.round(2 + Math.random() * 5) }; });
}
/** Remaining-goal distribution sampler for minutes left. */
export const sampleGoals = (t: MTeam, minutesLeft: number) => binom(poisson(t.rate * minutesLeft), t.acc);
export const expectedGoals = (t: MTeam, minutesLeft: number) => t.rate * t.acc * minutesLeft;

export type SideKind = 'overA' | 'overB' | 'overTotal' | 'sqA' | 'diff' | 'exactB';
export interface SideBet { id: number; kind: SideKind; k: number; en: string; tr: string; payout: (a: number, b: number) => number }
export function makeSide(id: number, kind: SideKind, a: number, b: number, ta: MTeam, tb: MTeam, left: number): SideBet {
  const ea = a + expectedGoals(ta, left), eb = b + expectedGoals(tb, left);
  switch (kind) {
    case 'overA': { const k = Math.max(a, Math.round(ea)) + 0.5; return { id, kind, k, en: `Orange finishes above ${k} — pays 10`, tr: `Turuncu ${k} üstünde biter — 10 öder`, payout: (x) => (x > k ? 10 : 0) }; }
    case 'overB': { const k = Math.max(b, Math.round(eb)) + 0.5; return { id, kind, k, en: `Red finishes above ${k} — pays 10`, tr: `Kırmızı ${k} üstünde biter — 10 öder`, payout: (_x, y) => (y > k ? 10 : 0) }; }
    case 'overTotal': { const k = Math.max(a + b, Math.round(ea + eb)) - 0.5; return { id, kind, k, en: `Total marbles above ${k} — pays 10`, tr: `Toplam bilye ${k} üstü — 10 öder`, payout: (x, y) => (x + y > k ? 10 : 0) }; }
    case 'sqA': return { id, kind, k: 0, en: 'Pays Orange total squared', tr: 'Turuncu toplamının karesini öder', payout: (x) => x * x };
    case 'diff': return { id, kind, k: 0, en: 'Pays |Orange − Red|', tr: '|Turuncu − Kırmızı| öder', payout: (x, y) => Math.abs(x - y) };
    case 'exactB': { const k = Math.max(b, Math.round(eb)); return { id, kind, k, en: `Red finishes on exactly ${k} — pays 20`, tr: `Kırmızı tam ${k} ile biter — 20 öder`, payout: (_x, y) => (y === k ? 20 : 0) }; }
  }
}
export function priceSide(bet: SideBet, a: number, b: number, ta: MTeam, tb: MTeam, left: number, sims = 4000): number {
  let s = 0;
  for (let i = 0; i < sims; i++) s += bet.payout(a + sampleGoals(ta, left), b + sampleGoals(tb, left));
  return s / sims;
}
