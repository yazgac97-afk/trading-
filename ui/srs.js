// Spaced repetition (SM-2 style intervals).
import { db, uid } from './lib.js'; import { docs, get } from './store.js';
const DAY = 864e5; const eod = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); }; const sod = () => new Date().setHours(0, 0, 0, 0);
export function schedule(c, g, now = Date.now()) { // g: 0 again, 1 hard, 2 good, 3 easy
  let { ivl = 0, ease = 2.5, reps = 0, lapses = 0 } = c; if (g === 0) { if (reps) lapses++; reps = 0; ivl = 0; ease = Math.max(1.3, ease - 0.2); return { ivl, ease, reps, lapses, due: now + 10 * 6e4 }; } if (reps === 0) ivl = g === 3 ? 4 : 1; else if (reps === 1) ivl = g === 1 ? 2 : g === 3 ? 7 : 3; else ivl = Math.max(ivl + 1, Math.round(ivl * (g === 1 ? 1.2 : g === 3 ? ease * 1.3 : ease))); ease = Math.max(1.3, ease + (g === 1 ? -0.15 : g === 3 ? 0.15 : 0)); return { ivl: Math.min(3650, ivl), ease: +ease.toFixed(2), reps: reps + 1, lapses, due: new Date(now).setHours(4, 0, 0, 0) + ivl * DAY };
}
export async function dueCards(doc) { const w = { due__lte: eod(), ...(doc ? { doc } : {}) }; const L = (await db('list', 'cards', { where: w, order: 'due' })).filter(c => !docs.get(c.doc)?.trashed); const seen = L.filter(c => c.reps > 0 || c.lapses > 0), nw = L.filter(c => !(c.reps > 0 || c.lapses > 0)); const used = (await db('list', 'cards', { where: { reps__gte: 0 }, cols: ['id', 'meta'] })).filter(c => c.meta?.first >= sod()).length; return [...seen, ...nw.slice(0, Math.max(0, get('t.new') - used))]; }
export const dueCount = async doc => (await dueCards(doc)).length;
export const addCard = (doc, front, back, meta = {}) => db('put', 'cards', { id: 'c' + uid(), doc: doc || null, front, back, due: Date.now(), ivl: 0, ease: 2.5, reps: 0, lapses: 0, created: Date.now(), meta });
