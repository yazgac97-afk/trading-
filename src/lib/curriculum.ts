// Personalised curriculum (7/14/30/60 days or custom). Built offline from the performance index:
// weakest and untested skills get the most time, every third day adds mistake review and flashcards,
// the last day of each week is a Reference benchmark. Progress comes only from recorded answers
// (time actually spent in the planned games on that calendar day) — never from the AI.
import type { Attempt } from './attempts';

export interface CurItem { game: string; skill: string; min: number; kind: 'learn' | 'practice' | 'review' | 'flash' | 'benchmark' }
export interface CurDay { i: number; date: string; items: CurItem[] }
export interface Curriculum { goal: string; days: number; minPerDay: number; start: string; skills: string[]; plan: CurDay[]; created: number }
export interface SkillIn { id: string; score: number | null; games: string[] }

const DAY = 86400000;
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addDays = (iso: string, n: number) => { const [y, m, d] = iso.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n).getTime()); };

/** Priority: untested skills at a moderate level (500), then lower score = higher priority. */
export function rankSkills(skills: SkillIn[], focus: string[] = []): SkillIn[] {
  const pr = (s: SkillIn) => (focus.includes(s.id) ? -1 : 0) * 1000 + (s.score ?? 500);
  return [...skills].filter((s) => s.games.length).sort((a, b) => pr(a) - pr(b));
}

export function buildCurriculum(o: { goal: string; days: number; minPerDay: number; start: string; skills: SkillIn[]; focus?: string[] }): Curriculum {
  const ranked = rankSkills(o.skills, o.focus);
  const top = ranked.slice(0, Math.max(3, Math.min(6, ranked.length)));
  const plan: CurDay[] = [];
  for (let i = 0; i < o.days; i++) {
    const items: CurItem[] = [];
    let left = o.minPerDay;
    const weekEnd = (i + 1) % 7 === 0;
    if (weekEnd) {
      // benchmark the two most important skills under exam conditions
      for (const s of top.slice(0, 2)) { const m = Math.round(o.minPerDay / 2); items.push({ game: s.games[0], skill: s.id, min: m, kind: 'benchmark' }); left -= m; }
    } else {
      if (i % 3 === 2) { const m = Math.min(10, Math.round(o.minPerDay * 0.25)); items.push({ game: 'review', skill: 'review', min: m, kind: 'review' }); items.push({ game: 'flash', skill: 'flash', min: 5, kind: 'flash' }); left -= m + 5; }
      // main block rotates through the weakest skills; a second block keeps the second-weakest warm
      const a = top[i % top.length]; const b = top[(i + 1) % top.length];
      const ga = a.games[Math.floor(i / top.length) % a.games.length]; const gb = b.games[(i + 2) % b.games.length];
      const ma = Math.max(5, Math.round(left * 0.65)); items.push({ game: ga, skill: a.id, min: ma, kind: i < top.length ? 'learn' : 'practice' });
      if (left - ma >= 5 && gb !== ga) items.push({ game: gb, skill: b.id, min: left - ma, kind: 'practice' });
      else items[items.length - 1].min = left;
    }
    plan.push({ i, date: addDays(o.start, i), items });
  }
  return { goal: o.goal, days: o.days, minPerDay: o.minPerDay, start: o.start, skills: top.map((s) => s.id), plan, created: Date.now() };
}

/** Minutes actually spent per planned game on that day, from answer times in the log. */
export function dayProgress(d: CurDay, rows: Attempt[], extra: { reviewed?: number; cards?: number } = {}): { done: number; items: { item: CurItem; spent: number; ok: boolean }[] } {
  const today = rows.filter((r) => dayKey(r.ts) === d.date);
  const items = d.items.map((item) => {
    let spent = 0;
    if (item.kind === 'review') spent = (extra.reviewed ?? 0) > 0 ? item.min : 0;
    else if (item.kind === 'flash') spent = (extra.cards ?? 0) > 0 ? item.min : 0;
    else spent = today.filter((r) => r.g === item.game && (item.kind !== 'benchmark' || r.m === 'reference')).reduce((a, r) => a + Math.min(r.ms, 120000), 0) / 60000;
    return { item, spent, ok: spent >= item.min * 0.6 };
  });
  return { done: items.filter((x) => x.ok).length / Math.max(1, items.length), items };
}

export const isPast = (d: CurDay, now = Date.now()) => d.date < dayKey(now);
export const dayIndex = (c: Curriculum, now = Date.now()) => Math.floor((new Date(`${dayKey(now)}T00:00:00`).getTime() - new Date(`${c.start}T00:00:00`).getTime()) / DAY);
