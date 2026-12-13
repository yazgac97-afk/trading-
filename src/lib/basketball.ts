// Basketball simulation engine (Lions vs Tigers): possession-by-possession with fatigue, used both for the
// live game and for Monte Carlo pricing of the markets.
import { gauss, randInt } from './util';

export const QUARTER = 600; // game seconds
export const GAME = 4 * QUARTER;

export interface Team { name: string; shoot: number; three: number; pace: number; stamina: number } // stamina: fitness lost per game second
export interface State {
  t: number;                 // game seconds elapsed
  score: [number, number];
  qScore: number[][];        // [quarter][team]
  fit: [number, number];     // 0..100
  poss: [number, number];    // possession seconds per team (share display)
  hasBall: 0 | 1;
  maxLead: number;           // biggest absolute lead so far
  lastEvent?: string;
}

export function newTeams(): [Team, Team] {
  const mk = (name: string): Team => ({ name, shoot: 0.49 + gauss() * 0.025, three: 0.3 + Math.random() * 0.12, pace: 10 + Math.random() * 2.5, stamina: 0.035 + Math.random() * 0.03 });
  return [mk('Lions'), mk('Tigers')];
}
export const newState = (): State => ({ t: 0, score: [0, 0], qScore: [[0, 0], [0, 0], [0, 0], [0, 0]], fit: [100, 100], poss: [0, 0], hasBall: Math.random() < 0.5 ? 0 : 1, maxLead: 0 });
export const clone = (s: State): State => ({ ...s, score: [...s.score] as [number, number], qScore: s.qScore.map((q) => [...q]), fit: [...s.fit] as [number, number], poss: [...s.poss] as [number, number] });

/** Play one possession; returns the new state (mutates and returns the given object). */
export function step(s: State, teams: [Team, Team]): State {
  if (s.t >= GAME) return s;
  const i = s.hasBall; const tm = teams[i];
  const q = Math.min(3, Math.floor(s.t / QUARTER));
  const dur = Math.max(4, Math.round(tm.pace + gauss() * 3.5));
  const end = Math.min(s.t + dur, (q + 1) * QUARTER);
  const used = end - s.t;
  s.poss[i] += used;
  // fatigue: both teams tire while the clock runs
  s.fit[0] = Math.max(35, s.fit[0] - teams[0].stamina * used);
  s.fit[1] = Math.max(35, s.fit[1] - teams[1].stamina * used);
  const fm = 0.82 + 0.18 * (s.fit[i] / 100);
  let pts = 0;
  const r = Math.random();
  if (r < 0.12) { /* turnover */ s.lastEvent = `${tm.name}: turnover`; }
  else {
    const isThree = Math.random() < tm.three;
    const p = (isThree ? tm.shoot * 0.74 : tm.shoot * 1.04) * fm;
    if (Math.random() < p) pts = isThree ? 3 : 2;
    else if (Math.random() < 0.28) { s.t = end; s.lastEvent = `${tm.name}: offensive rebound`; return finishPossession(s, i, 0, q, true); }
    if (pts === 0 && Math.random() < 0.09) pts = randInt(1, 2); // trip to the line
    s.lastEvent = pts ? `${tm.name} +${pts}` : `${tm.name}: miss`;
  }
  s.t = end;
  return finishPossession(s, i, pts, q, false);
}
function finishPossession(s: State, i: 0 | 1, pts: number, q: number, keep: boolean): State {
  s.score[i] += pts; s.qScore[q][i] += pts;
  s.maxLead = Math.max(s.maxLead, Math.abs(s.score[0] - s.score[1]));
  if (!keep) s.hasBall = (1 - i) as 0 | 1;
  // quarter break recovery
  if (s.t % QUARTER === 0 && s.t > 0 && s.t < GAME) {
    const rec = s.t === 2 * QUARTER ? 25 : 12;
    s.fit = [Math.min(100, s.fit[0] + rec), Math.min(100, s.fit[1] + rec)];
  }
  return s;
}
export function playOut(s: State, teams: [Team, Team], until = GAME): State {
  const x = clone(s);
  while (x.t < until) step(x, teams);
  return x;
}

export type MarketKind = 'total' | 'lions' | 'tigers' | 'margin' | 'quarter' | 'half' | 'maxlead';
export function settleValue(kind: MarketKind, s: State, q = 0): number {
  switch (kind) {
    case 'total': return s.score[0] + s.score[1];
    case 'lions': return s.score[0];
    case 'tigers': return s.score[1];
    case 'margin': return s.score[0] - s.score[1];
    case 'quarter': return s.qScore[q][0] + s.qScore[q][1];
    case 'half': return s.qScore[2 * q][0] + s.qScore[2 * q][1] + s.qScore[2 * q + 1][0] + s.qScore[2 * q + 1][1];
    case 'maxlead': return s.maxLead;
  }
}
/** When a market can be settled (game seconds). */
export function settleTime(kind: MarketKind, q = 0): number {
  if (kind === 'quarter') return (q + 1) * QUARTER;
  if (kind === 'half') return (2 * q + 2) * QUARTER;
  return GAME;
}
/** Monte Carlo fair value from the current state. */
export function fairValue(kind: MarketKind, s: State, teams: [Team, Team], q = 0, sims = 300): number {
  let tot = 0;
  const until = settleTime(kind, q);
  for (let k = 0; k < sims; k++) tot += settleValue(kind, playOut(s, teams, until), q);
  return tot / sims;
}
