// Spaced repetition: card store and a transparent scheduler (SM-2 family).
// Grade from the answer: wrong → relearn in 10 minutes, ease −0.20; correct but slow → interval ×1.2, ease −0.15;
// correct → 1 day, then 3 days, then interval × ease (ease starts 2.5, floor 1.3).
import { store } from './core.js';
const MIN = 60000, DAY = 86400000;
export const cards = () => store.get('cards', []);
const save = (a) => store.set('cards', a);
export function addCard(c) { const a = cards(); const key = (c.deck || '') + '|' + c.front; if (a.some((x) => (x.deck || '') + '|' + x.front === key)) return false;
  a.push({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: 'open', ease: 2.5, ivl: 0, reps: 0, lapses: 0, due: Date.now(), created: Date.now(), hist: [], ...c }); save(a); return true; }
export function grade(id, ok, rt, slowMs = 8000) { const a = cards(); const c = a.find((x) => x.id === id); if (!c) return null; const now = Date.now();
  let why;
  if (!ok) { c.reps = 0; c.lapses++; c.ease = Math.max(1.3, c.ease - 0.2); c.ivl = 0; c.due = now + 10 * MIN; why = ['Wrong: again in 10 minutes, ease −0.20', 'Yanlış: 10 dakika sonra tekrar, kolaylık −0.20']; }
  else if (rt > slowMs) { c.ease = Math.max(1.3, c.ease - 0.15); c.ivl = Math.max(1, Math.round((c.ivl || 1) * 1.2)); c.reps++; c.due = now + c.ivl * DAY; why = [`Correct but slow (>${slowMs / 1000}s): ${c.ivl} day(s), ease −0.15`, `Doğru ama yavaş (>${slowMs / 1000} sn): ${c.ivl} gün, kolaylık −0.15`]; }
  else { c.reps++; c.ivl = c.reps === 1 ? 1 : c.reps === 2 ? 3 : Math.round(c.ivl * c.ease); c.due = now + c.ivl * DAY; why = [`Correct: next in ${c.ivl} day(s)`, `Doğru: sonraki ${c.ivl} gün sonra`]; }
  if (!c.hist.length) { const n = store.get('cards.newday', { d: '', n: 0 }); store.set('cards.newday', n.d === today() ? { d: n.d, n: n.n + 1 } : { d: today(), n: 1 }); } c.hist.push({ t: now, ok: !!ok, rt: Math.round(rt) }); if (c.hist.length > 40) c.hist.shift(); save(a); return { card: c, why }; }
// new (never-reviewed) cards are introduced gradually: at most `cards.newPerDay` (default 15) per day
const today = () => new Date().toDateString();
export const newToday = () => { const n = store.get('cards.newday', { d: '', n: 0 }); return n.d === today() ? n.n : 0; };
export const dueCards = (deck) => { const now = Date.now(); const all = cards().filter((c) => !c.suspended && (!deck || c.deck === deck));
  const rev = all.filter((c) => c.hist.length && c.due <= now).sort((a, b) => a.due - b.due);
  const room = Math.max(0, store.get('cards.newPerDay', 15) - newToday()); const fresh = all.filter((c) => !c.hist.length).sort((a, b) => a.created - b.created).slice(0, room);
  return [...rev, ...fresh]; };
export function retention(c) { const h = c.hist.slice(-8); return h.length ? h.filter((x) => x.ok).length / h.length : null; }
export function removeCard(id) { save(cards().filter((c) => c.id !== id)); }
export function updateCard(id, patch) { const a = cards(); const c = a.find((x) => x.id === id); if (c) Object.assign(c, patch); save(a); }
