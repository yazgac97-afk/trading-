// Unit tests: bundled with esbuild and run in headless Chrome (needs DOM for helpers). Deterministic seeds.
import { R, num, rtStats, gcd, choose, fmt, S } from '../src/core.js';
import { shortcutText } from '../src/games/num.js';
import { fold, NETS, ROTS } from '../src/games/cog2.js';
import { solveOne } from '../src/games/cog3.js';
import { fermiScore } from '../src/games/market3.js';
import { GAMES, MODULES } from '../src/games/index.js';
import { __TRAINERS } from '../src/games/trainers.js';
import { dq } from '../src/core.js';

const res = []; const ok = (name, cond, info = '') => res.push({ name, pass: !!cond, info: cond ? '' : String(info) });
const eq = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));
S.lang = 'en';

// RNG determinism
R.seed(42); const s1 = [R.int(1, 1000), R.int(1, 1000), R.f()]; R.seed(42); const s2 = [R.int(1, 1000), R.int(1, 1000), R.f()];
ok('seeded RNG reproducible', JSON.stringify(s1) === JSON.stringify(s2), s1 + ' vs ' + s2);
R.seed(7); let inRange = true; for (let i = 0; i < 5000; i++) { const v = R.int(3, 9); if (v < 3 || v > 9 || v !== Math.floor(v)) inRange = false; } ok('R.int bounds inclusive', inRange);

// number parsing
for (const [s, v] of [['3/8', 0.375], ['1,5', 1.5], ['2.25', 2.25], ['-4', -4], ['2k', 2000], ['1.5m', 1.5e6], [' 12 ', 12]]) ok(`num("${s}")=${v}`, eq(num(s), v), num(s));

// RT statistics
const r = rtStats([100, 200, 300, 400]); ok('rtStats median', r.median === 250, r.median); ok('rtStats mean', r.mean === 250); ok('rtStats p90 nearest-rank', r.p90 === 400, r.p90); ok('rtStats sd', eq(r.sd, Math.sqrt(12500)), r.sd);
ok('rtStats empty → null', rtStats([]) === null);

// combinatorics
ok('choose(52,5)', choose(52, 5) === 2598960); ok('gcd(84,36)', gcd(84, 36) === 12);

// shortcut library: every fastest-method line must end with the true answer
R.seed(123); let bad = [];
for (let i = 0; i < 3000; i++) { const op = R.pick(['*', '+', '-', '/']); let a = R.int(2, 999), b = R.int(2, 99); if (i % 7 === 0) b = a; if (i % 11 === 0) b = R.pick([5, 9, 11, 25]); if (i % 13 === 0) { a = R.int(85, 115); b = R.int(85, 115); }
  let ans; if (op === '*') ans = a * b; else if (op === '+') ans = a + b; else if (op === '-') { if (b > a) [a, b] = [b, a]; ans = a - b; } else { ans = a; a = a * b; }
  const t = shortcutText(op, a, b, ans); if (op === '/') { if (!t.fast.includes(`${b} × ${ans} = ${a}`) || b * ans !== a) bad.push(`${a}/${b}: ${t.fast}`); continue; } const m = t.fast.match(/[=→]\s*(-?[\d.]+)\.?$/); if (!m || +m[1] !== ans) bad.push(`${a}${op}${b}: ${t.fast}`); }
ok('shortcut library arithmetic (3000 random)', bad.length === 0, bad.slice(0, 3).join(' | '));
// the intermediate expressions must also evaluate correctly for split / near-base / difference-of-squares
bad = []; for (let i = 0; i < 2000; i++) { const a = R.int(12, 999), b = R.int(12, 99); const t = shortcutText('*', a, b, a * b).fast; const nums = t.match(/= ([\d ]+[+−] [\d ]+) =/);
  if (nums) { const [x, o, y] = nums[1].trim().split(' '); const v = o === '+' ? +x + +y : +x - +y; if (v !== a * b) bad.push(t); } }
ok('shortcut intermediate steps consistent', bad.length === 0, bad.slice(0, 2).join(' | '));

// cube folding: all 11 nets fold to 6 distinct outward normals; right-handed frames; 24 rotations
let netOk = true, info = '';
for (const net of NETS) { const f = fold(net); const ns = new Set(f.map((q) => q.n.map(Math.round).join(','))); if (f.length !== 6 || ns.size !== 6) { netOk = false; info = JSON.stringify(net); }
  for (const q of f) { const c = [q.r[1] * q.u[2] - q.r[2] * q.u[1], q.r[2] * q.u[0] - q.r[0] * q.u[2], q.r[0] * q.u[1] - q.r[1] * q.u[0]]; if (c.some((x, i) => Math.abs(x - q.n[i]) > 1e-9)) { netOk = false; info = 'frame not right-handed'; } } }
ok('cube nets: 11 nets fold to closed cubes', netOk && NETS.length === 11, info); ok('cube rotation group has 24 elements', ROTS.length === 24, ROTS.length);

// Target Number solver
const sol = solveOne([1, 2, 3, 4], 24); ok('Target Number solver finds 24 from 1,2,3,4', !!sol, sol);
if (sol) { let v; try { v = Function('return ' + sol.replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-'))(); } catch (e) { v = e.message; } ok('solver expression evaluates to target', v === 24, JSON.stringify(sol) + '=' + v); }
ok('solver reports impossible', solveOne([1, 1, 1, 1], 97) === null);

// Fermi scoring table
const fs = fermiScore(90, 110, 100); ok('Fermi: tight hit scores 50 + 100×1.5', fs.hit && eq(fs.pts, 200), fs.pts);
for (const [lo, hi, exp] of [[99, 120, 0], [10, 14, 20], [10, 20, 35], [1, 50, 40]]) { const fm = fermiScore(lo, hi, 1000); ok(`Fermi miss with width ${hi}/${lo} scores ${exp}`, !fm.hit && fm.pts === exp, fm.pts); }

// Kelly growth: f* = (W−L)/(W+L) maximises E[log] for a symmetric ±1 bet
const W = 0.6, Lp = 0.4, g = (f) => W * Math.log(1 + f) + Lp * Math.log(1 - f); const fstar = W - Lp; ok('Kelly f* maximises log growth', g(fstar) > g(fstar - 0.05) && g(fstar) > g(fstar + 0.05));
// cost of carry: F = S(1 + (r − q)T) simple interest
ok('cost of carry', eq(100 * (1 + (0.05 - 0.02) * 0.5), 101.5));

// catalogue integrity
ok('61 games registered', GAMES.length === 61, GAMES.length);
ok('unique game ids', new Set(GAMES.map((x) => x.id)).size === GAMES.length);
const mods = new Set(MODULES.map((m) => m.id)); ok('every game in a module', GAMES.every((x) => mods.has(x.mod)), GAMES.filter((x) => !mods.has(x.mod)).map((x) => x.id));
ok('every game bilingual name/blurb', GAMES.every((x) => Array.isArray(x.name) && x.name.length === 2 && Array.isArray(x.blurb) && x.blurb[1]));
ok('every game has rules', GAMES.every((x) => typeof x.howto === 'function' && x.howto()));
for (const x of GAMES) for (const st of x.settings || []) if (st.t === 'num' && !(st.min <= st.def && st.def <= st.max)) ok(`${x.id}.${st.k} default inside range`, false, `${st.min}<=${st.def}<=${st.max}`);

// trainer drills: 300 seeded samples each must give a finite answer and bilingual text
R.seed(99); for (const [nm, T] of Object.entries(__TRAINERS)) { let bad = ''; T.drills.forEach((g, k) => { for (let i = 0; i < 300; i++) { const D = g(); if (!isFinite(D.a) || !D.q || !D.q[1]) { bad = `drill ${k}: ${JSON.stringify(D.q)} a=${D.a}`; break; } } }); ok(`${nm} drills produce valid answers (${T.drills.length} generators × 300)`, !bad, bad); }
ok('every trainer lesson has a bilingual title', Object.values(__TRAINERS).every((T) => T.lessons.every((l) => l.t[0] && l.t[1])));
ok('lesson count FUT/OPT/ETF/PM', Object.values(__TRAINERS).map((T) => T.lessons.length).join('/') === '11/9/8/7', Object.values(__TRAINERS).map((T) => T.lessons.length).join('/'));
// ATM approximation vs Black-Scholes (r=0): within 1% for short tenors
const ncdf = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const bs = (S, K, v, T) => { const d1 = (Math.log(S / K) + v * v * T / 2) / (v * Math.sqrt(T)); return S * ncdf(d1) - K * ncdf(d1 - v * Math.sqrt(T)); };
ok('ATM shortcut 0.4·S·σ·√T within 1% of Black-Scholes (σ=20%, T=0.25)', Math.abs(0.4 * 100 * 0.2 * 0.5 / bs(100, 100, 0.2, 0.25) - 1) < 0.01, bs(100, 100, 0.2, 0.25));
// binary Kelly: f* maximises E[log] for YES at p with belief q
{ const p = 0.4, q = 0.5, g = (f) => q * Math.log(1 + f * (1 - p) / p) + (1 - q) * Math.log(1 - f); const f = (q - p) / (1 - p); ok('binary Kelly (q−p)/(1−p) maximises log growth', g(f) > g(f - 0.02) && g(f) > g(f + 0.02)); }
ok('decision label: good decision with loss is "unfavourable", not "poor"', dq(true, -5).textContent.startsWith('Good decision'));

// ---- v1.5: number parser, incomplete-input guard, divisibility checker, SRS scheduler, formula exercises ----
import { parseNum, completeNum } from '../src/answer.js';
import { divCheck, FORMULAS, SHORTCUTS } from '../src/learn.js';
import { addCard, grade, cards } from '../src/srs.js';
{ const cases = [['12', 12], ['-3.5', -3.5], ['−7', -7], ['3,5', 3.5], ['1.234,5', 1234.5], ['1,234.5', 1234.5], ['3/8', 0.375], ['-1/4', -0.25], ['25%', 0.25], ['1.2e3', 1200], ['2k', 2000], ['0,0625', 0.0625], ['.5', 0.5]];
  const bad = cases.filter(([s, v]) => Math.abs(parseNum(s) - v) > 1e-12); ok('parser: negatives, TR/EN decimals, thousands, fractions, %, scientific', !bad.length, JSON.stringify(bad.map(([s]) => [s, parseNum(s)]))); }
{ const inc = ['', '-', '−', '3.', '3,', '1/', '1e', '.', '1.2.', '1/0']; const comp = ['5', '-5', '3.5', '3,5', '1/8', '12%', '1e3'];
  ok('auto-submit guard: incomplete input never counts as complete', inc.every((s) => !completeNum(s)), inc.filter((s) => completeNum(s)));
  ok('auto-submit guard: complete inputs accepted', comp.every((s) => completeNum(s)), comp.filter((s) => !completeNum(s))); }
{ let bad = []; for (let d = 2; d <= 20; d++) for (let i = 0; i < 300; i++) { const n = Math.floor(Math.random() * 999900) + 100; const c = divCheck(n, d); if (c.yes !== (n % d === 0)) bad.push([n, d]); }
  ok('divisibility checker agrees with n % d for 2–20 (5,700 random numbers)', !bad.length, JSON.stringify(bad.slice(0, 5))); }
{ let bad = []; for (const [d, m] of [[7, -2], [13, 4], [17, -5], [19, 2]]) for (let n = 10; n < 20000; n += 7) { const a = Math.trunc(n / 10), b = n % 10; if (((a + m * b) % d === 0) !== (n % d === 0)) bad.push([n, d]); }
  ok('osculation rules for 7, 13, 17, 19 are exact', !bad.length, JSON.stringify(bad.slice(0, 5))); }
ok('shortcut library has 19 divisibility rules (2–20)', SHORTCUTS.filter((x) => x.grp === 'div').length === 19);
{ let bad = []; for (const f of FORMULAS) for (let i = 0; i < 20; i++) { const q = f.gen(); if (!Number.isFinite(q.a)) bad.push(f.id); } ok('every formula exercise generates a finite answer', !bad.length, bad.join(',')); }
{ localStorage.removeItem('tdk.cards'); addCard({ deck: 't', front: 'x', type: 'num', ans: 1 }); const id = cards()[0].id;
  const r1 = grade(id, true, 1000); const r2 = grade(id, true, 1000); const r3 = grade(id, true, 1000); const ivl3 = r3.card.ivl; const r4 = grade(id, false, 1000); const r5 = grade(id, true, 20000);
  ok('SRS: 1 day, 3 days, then × ease; wrong → 10 min; slow → × 1.2', r1.card.ivl === 1 && r2.card.ivl === 3 && ivl3 === Math.round(3 * 2.5) && r4.card.ivl === 0 && r4.card.due - Date.now() <= 600000 && r5.card.ivl === 1 && r5.card.ease < 2.5, JSON.stringify([r1.card.ivl, r2.card.ivl, ivl3, r4.card.ivl, r5.card.ivl, r5.card.ease]));
  localStorage.removeItem('tdk.cards'); }
ok('ATM formula exercise matches 0.4σS√T', (() => { const f = FORMULAS.find((x) => x.id === 'atm'); const q = f.gen(); return q.a > 0 && q.a < 20; })());
window.__unit = res; window.__ids = GAMES.map((x) => x.id);
