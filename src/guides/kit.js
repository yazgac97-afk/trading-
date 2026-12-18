// Compact builder for game guides: rulebook answers, four-level strategies, readiness quiz, maths blocks.
import { h, L } from '../core.js';
import { tex } from '../tex.js';
// q(...) takes 20 entries (one per rulebook question); each is [en, tr] or [en, tr, {ex, ok, bad, score, exc, drill}] or null
export const rules = (...rows) => rows.map((r) => (r ? Object.assign({ a: [r[0], r[1]] }, r[2] || {}) : null));
// s(name, principle, how, example, mistake, metric, extra) — each text argument is [en, tr]
export const s = (name, principle, how, example, mistake, metric, extra = {}) => Object.assign({ name, principle, how, example, mistake, metric }, extra);
export const quiz = (...qs) => qs.map(([q, o, a, why]) => ({ q, o, a, why }));
export const math = (...blocks) => () => h('div', blocks.map(([title, formulas, text]) => h('div.ac-sec', h('div.ac-h', L(title[0], title[1])), ...(formulas || []).map((f) => tex(f, true)), text ? h('p', L(text[0], text[1])) : null)));
export const B = (en, tr) => [en, tr];
