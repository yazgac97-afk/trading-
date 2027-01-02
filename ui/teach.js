// What happens behind “Anlat”: subjects, explanations, tests and mistakes are kept in the library; the AI checks, corrects and asks. No drawing here.
import { L, S, db, uid, emit } from './lib.js'; import { get, docs, data } from './store.js'; import { aiSend, aiStop, cfgM, askable } from './runs.js'; import { calc, CALC_TOOL } from '../core/calc.js'; import { material } from '../core/prompts.js'; import { pickPart, words } from '../core/testgen.js'; import { fold } from '../core/text.js'; import * as T from '../core/teach.js';

/* ---------- what is kept ---------- */
export const DAY = 864e5, day = (n = 0, t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d.getTime(); };
export const lsOf = () => T.langsOf(get('tellLang'));
export const topic = id => db('get', 'topics', id); export const entry = id => db('get', 'tells', id);
export const topicsOf = async doc => (await db('list', 'topics', { ...(doc ? { where: { doc } } : {}), order: '-updated' })).filter(t => !t.doc || docs.has(t.doc) && !docs.get(t.doc).trashed);
export const tellsOf = (id, kind) => db('list', 'tells', { where: { topic: id, ...(kind ? { kind } : {}) }, order: '-created' });
export const slipsOf = async (w = {}) => (await db('list', 'slips', { where: w, order: '-updated' })).filter(x => !x.doc || docs.has(x.doc) && !docs.get(x.doc).trashed);
/** Subjects whose day for repeating has come. */
export const dueTopics = async doc => (await topicsOf(doc)).filter(t => t.due && t.due < day(1)).sort((a, b) => a.due - b.due);
export async function change(id, f) { const t = await topic(id); if (!t) return null; f(t); await db('put', 'topics', t); emit('tell', id); return t; }
export async function newTopic(o) { const t = { id: 'o' + uid(), doc: o.doc || null, title: o.title || '', created: Date.now(), updated: Date.now(), due: 0, ivl: 0, meta: { ...(o.sec != null ? { sec: o.sec } : {}), ...(o.own ? { own: 1 } : {}), ...(o.title ? {} : { auto: 1 }) } }; await db('put', 'topics', t); return t; }
export const nameOf = t => t.title || L('Yeni konu', 'New subject');
/** Removes a subject with everything in it and returns what brings it back. */
export async function dropTopic(id) { const t = await topic(id), a = await tellsOf(id), b = await db('list', 'slips', { where: { topic: id } }); for (const x of a) stop(x.id); await db('del', 'tells', { topic: id }); await db('del', 'slips', { topic: id }); await db('del', 'topics', id); emit('tell', id); return async () => { await db('put', 'topics', t); for (const x of a) await db('put', 'tells', x); for (const x of b) await db('put', 'slips', x); emit('tell', id); }; }
export async function dropEntry(e) { const b = await db('list', 'slips', { where: { topic: e.topic } }), mine = b.filter(x => x.data.from === e.id); stop(e.id); await db('del', 'tells', e.id); for (const x of mine) await db('del', 'slips', x.id); emit('tell', e.topic); return async () => { await db('put', 'tells', e); for (const x of mine) await db('put', 'slips', x); emit('tell', e.topic); }; }

/* ---------- asking ---------- */
/** One task with a fixed form of reply. Calculations are done by the calculator in between. */
async function solve(job, { text, schema, effort = 'medium', max = 32000, kind, doc, scope, tier = 'best', onText }) {
  const M = cfgM(), model = M.tiers[tier], ls = lsOf(); let plain = false, paid = 0; const fmt = () => ({ ...(plain ? {} : { format: { type: 'json_schema', schema } }), ...(/haiku-4/.test(model) ? {} : { effort }) }); const first = () => [{ role: 'user', content: [...text.slice(0, -1).map(t => ({ type: 'text', text: t })), { type: 'text', text: text.at(-1) + (plain ? `\n\nReply with one JSON object only, no other text. It follows this schema exactly:\n${JSON.stringify(schema)}` : '') }] }]; let messages = first();
  for (let k = 0; ; k++) {
    if (job.off) throw Object.assign(new Error('aborted'), { code: 'aborted' }); let buf = ''; job.call = 'e' + uid(); let r;
    try { r = await aiSend(job.call, { body: { model, max_tokens: max, system: T.teachSystem(ls), messages, tools: [CALC_TOOL], ...(k > 8 ? { tool_choice: { type: 'none' } } : {}), ...(Object.keys(fmt()).length ? { output_config: fmt() } : {}) }, meta: { docs: doc ? [doc] : [], kind, scope } }, (t, d) => { if (t === 'text') { buf += d; onText?.(buf); } else if (t === 'retry') buf = ''; }); }
    catch (e) { if (!plain && e.code === 'bad' && /schema|grammar|too complex/i.test(e.message)) { plain = true; messages = first(); continue; } throw e; }
    paid += r.cost || 0; if (r.stop === 'refusal') throw Object.assign(new Error(), { code: 'refusal' }); const use = r.stop === 'tool_use' ? r.content.filter(b => b.type === 'tool_use') : [];
    if (use.length) { messages.push({ role: 'assistant', content: r.content.filter(b => b.type !== 'text' || b.text) }, { role: 'user', content: use.map(b => { const x = b.name === 'calc' ? calc(b.input?.code) : { text: 'unknown tool', bad: 1 }; return { type: 'tool_result', tool_use_id: b.id, content: x.text, ...(x.bad ? { is_error: true } : {}) }; }) }); continue; }
    if (r.stop === 'max_tokens') throw Object.assign(new Error(), { code: 'truncated' }); const s = r.content.filter(b => b.type === 'text').map(b => b.text).join(''); try { return { r: JSON.parse(plain ? s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1) : s), cost: paid }; } catch { throw Object.assign(new Error(), { code: 'badjson' }); }
  }
}
/** Reads what has arrived so far, so that a long check can be followed while it is written. */
export function loose(s) { let o = '', st = [], q = false, e = false; for (const c of s) { o += c; if (q) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') q = false; continue; } if (c === '"') q = true; else if (c === '{' || c === '[') st.push(c === '{' ? '}' : ']'); else if (c === '}' || c === ']') st.pop(); } if (e) o = o.slice(0, -1); if (q) o = o.replace(/\\u[0-9a-f]{0,3}$/i, '') + '"'; const end = st.reverse().join(''); for (const fix of [x => x, x => x.replace(/,\s*$/, ''), x => x.replace(/[,{]?\s*"[^"]*"\s*:?\s*$/, m => (m[0] === '{' ? '{' : '')), x => x.replace(/:\s*[\w.+-]*$/, ':null')]) { try { return JSON.parse(fix(o) + end); } catch { /* next way */ } } return null; }

/** The part of the document a subject rests on: its section, or the passages that speak of what he said. */
async function matter(t, text, room) {
  if (!t.doc || !docs.has(t.doc)) return []; const all = await data(t.doc, 'atoms'); if (!all.length) return []; let list = all; if (t.meta?.sec != null) { const Se = await data(t.doc, 'secs'), i = Se.findIndex(s => s.n === t.meta.sec); if (i >= 0) { let e = i + 1; while (e < Se.length && Se[e].level > Se[i].level) e++; const end = Se[e]?.n ?? Infinity; list = all.filter(a => a.sec >= Se[i].n && a.sec < end); } }
  list = list.filter(a => a.type !== 'reference'); if (list.reduce((s, a) => s + a.text.length + 14, 0) <= room) return list;
  const W = new Set(words(text).map(fold).filter(w => w.length > 4).map(w => w.slice(0, 7))), df = new Map(), has = list.map(a => { const x = new Set(words(a.text).map(fold).map(w => w.slice(0, 7)).filter(w => W.has(w))); for (const w of x) df.set(w, (df.get(w) || 0) + 1); return x; }); const score = has.map(x => [...x].reduce((s, w) => s + Math.log(1 + list.length / df.get(w)), 0)); const best = score.map((s, i) => [s, i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]), hot = new Set(); let n = 0; for (const [, i] of best) { if (n > room * 0.75) break; for (const k of [i - 1, i, i + 1]) if (list[k] && !hot.has(list[k].n)) { hot.add(list[k].n); n += list[k].text.length + 14; } } return pickPart(list, hot, room);
}
const near = (all, ns, w = 1) => [...new Set(ns.flatMap(n => Array.from({ length: 2 * w + 1 }, (_, i) => n - w + i)))].sort((a, b) => a - b).map(n => all[n - 1]).filter(Boolean);
const evOf = (t, all, lists) => { const ev = {}; for (const e of lists.flat()) for (const n of T.ids([e])) { const a = all[n - 1]; if (a) ev['a' + n] = { d: t.doc, p: a.page, b: a.box, t: a.text.slice(0, 400) }; } return ev; };
const only = (e, ok) => T.ids(e).filter(n => ok.has(n)).map(n => 'a' + n);
const titleOf = t => docs.get(t.doc)?.title || ''; const src = (t, list) => (list.length ? [material(list, '', titleOf(t))] : []);

/* ---------- work that goes on while he looks elsewhere ---------- */
export const jobs = new Map(); export function stop(id) { const j = jobs.get(id); if (j) { j.off = true; if (j.call) aiStop([j.call]); } }
const run = async (e, f) => { if (jobs.has(e.id)) return; const j = { st: '', off: false }; jobs.set(e.id, j); emit('tell', e.topic); try { await f(j); } catch (x) { const n = await entry(e.id); if (n) { n.data.err = x.code === 'aborted' ? { code: 'aborted' } : { code: x.code || 'error', message: x.message || '' }; await db('put', 'tells', n); } } finally { jobs.delete(e.id); emit('tell', e.topic); emit('tells'); } };
const phase = (j, e, st) => { if (j.st !== st) { j.st = st; emit('tellstep', e.id); } };
const save = async (id, f) => { const e = await entry(id); if (!e) throw Object.assign(new Error('aborted'), { code: 'aborted' }); f(e.data); await db('put', 'tells', e); return e; };

/** Mistakes go into the book once; one that comes back is opened again instead of being written twice. */
async function keepSlips(t, from, wrong, old) { const o = []; for (const w of wrong) { const k = old.find(x => x.id === w.again); if (k) { const x = await db('get', 'slips', k.id); if (x) { Object.assign(x, { state: 'open', updated: Date.now() }); x.data = { ...x.data, good: 0, bad: (x.data.bad || 1) + 1, tip: w.tip }; await db('put', 'slips', x); o.push(x.id); continue; } } const id = 'w' + uid(); await db('put', 'slips', { id, topic: t.id, doc: t.doc, state: 'open', created: Date.now(), updated: Date.now(), data: { said: w.said, right: w.right, why: w.why, tip: w.tip, ev: w.ev || {}, from, good: 0, bad: 1 } }); o.push(id); } return o; }
const openSlips = async t => (await db('list', 'slips', { where: { topic: t.id }, order: '-updated' })).filter(x => x.state === 'open').slice(0, 20);

/** Keeps an explanation; the check follows when AI can be used. */
export async function addSay(t, text, voice) { const e = { id: 'y' + uid(), topic: t.id, doc: t.doc, kind: 'say', created: Date.now(), data: { text, voice: voice ? 1 : 0 } }; await db('put', 'tells', e); await change(t.id, x => { x.updated = Date.now(); delete x.meta.draft; }); if (!askable(t.doc)) checkSay(e.id); return e; }
export async function checkSay(id) {
  const e0 = await entry(id); if (!e0) return; await run(e0, async j => {
    await save(id, d => { delete d.err; delete d.r; }); for (const x of await db('list', 'slips', { where: { topic: e0.topic } })) if (x.data.from === id) await db('del', 'slips', x.id); let t = await topic(e0.topic); const o = { text: e0.data.text, voice: e0.data.voice, title: t.meta.auto && !t.title ? 'not named yet; find a fitting name' : nameOf(t), before: '', slips: await openSlips(t) }; const earlier = (await tellsOf(t.id, 'say')).find(x => x.created < e0.created && x.data.r?.full); o.before = earlier ? earlier.data.r.full.tr || earlier.data.r.full.en || '' : '';
    phase(j, e0, t.doc ? L('Anlattığın, belgeyle karşılaştırılıyor', 'Comparing what you said with the document') : L('Anlattığın kontrol ediliyor', 'Checking what you said')); const all = t.doc ? await data(t.doc, 'atoms') : [], mat = await matter(t, o.text, 70000); o.mat = mat.length; const ok = new Set(mat.map(a => a.n));
    const { r, cost } = await solve(j, { text: [...src(t, mat), T.sayTask(o)], schema: T.SAY(lsOf()), kind: 'tell', doc: t.doc, scope: nameOf(t), onText: b => { const p = loose(b); if (p?.verdict) { j.part = p; phase(j, e0, p.full ? L('Düzeltilmiş anlatım yazılıyor', 'Writing the corrected explanation') : p.missing ? L('Eksikler yazılıyor', 'Writing what is missing') : L('Yanlışlar aranıyor', 'Looking for mistakes')); emit('tellpart', id); } } });
    for (const w of [...r.wrong, ...r.missing]) w.e = only(w.e, ok); r.wrong = r.wrong.filter(w => w.said || w.right); let paid = cost; r.chk = 'off';
    if (get('askCheck') !== 'off') { j.part = r; phase(j, e0, L('İkinci denetim: her düzeltme yeniden sınanıyor', 'Second check: every correction is tested again')); emit('tellpart', id); const ids = T.ids([...r.wrong, ...r.missing].flatMap(w => w.e)), list = mat.length && mat.reduce((s, a) => s + a.text.length, 0) < 30000 ? mat : near(all, ids); try { const v = await solve(j, { text: [...src(t, list), T.reviewTask(o, r)], schema: T.REVIEW(lsOf()), kind: 'tell check', doc: t.doc, scope: L('ikinci denetim', 'second check') }); paid += v.cost; apply(r, v.r); for (const w of r.wrong) w.e = only(w.e, new Set([...ok, ...list.map(a => a.n)])); r.chk = 'ok'; } catch (x) { if (x.code === 'aborted' && j.off) throw x; r.chk = 'fail'; } }
    r.ev = evOf(t, all, [...r.wrong, ...r.missing].map(w => w.e)); for (const w of r.wrong) w.ev = Object.fromEntries(w.e.map(k => [k, r.ev[k]]).filter(x => x[1])); const sl = await keepSlips(t, id, r.wrong, o.slips); r.wrong.forEach((w, i) => { w.slip = sl[i]; delete w.ev; }); await save(id, d => { d.r = r; d.cost = paid; d.model = cfgM().tiers.best; });
    await change(t.id, x => { x.updated = Date.now(); if (x.meta.auto && !x.title) { x.title = (r.title[S.lang] || r.title.tr || r.title.en || '').replace(/[.:]\s*$/, '').slice(0, 90); } if (!x.due) { x.ivl = 1; x.due = day(1); } });
  });
}
/** Puts the second examiner’s findings into the first one’s reply. */
export function apply(r, v) { const at = (l, i) => (l || []).find(x => x.i === i), full = o => Object.values(o || {}).some(x => x && x.trim()); const keep = l => (x, i) => at(l, i)?.keep !== false; r.wrong = r.wrong.map((w, i) => { const c = at(v.wrong, i); if (!c) return w; if (!c.keep) return null; for (const k of ['right', 'why', 'tip']) if (full(c[k])) w[k] = c[k]; return w; }).filter(Boolean).concat((v.overlooked || []).filter(w => w.said && full(w.right))); r.missing = r.missing.filter(keep(v.missing)); r.add = r.add.filter(keep(v.add)); if (full(v.full)) r.full = { ...r.full, ...Object.fromEntries(Object.entries(v.full).filter(x => x[1].trim())) }; return r; }

/* ---------- the test ---------- */
const lastFull = async t => { const l = await tellsOf(t.id, 'say'); return l.find(x => x.data.r?.full)?.data.r.full || null; };
export async function startQuiz(t, n, onlySlips) { const e = { id: 'z' + uid(), topic: t.id, doc: t.doc, kind: 'quiz', created: Date.now(), data: { n, only: onlySlips ? 1 : 0, qs: [] } }; await db('put', 'tells', e); makeQuiz(e.id); return e; }
export async function makeQuiz(id) {
  const e0 = await entry(id); if (!e0 || e0.data.qs.length) return; await run(e0, async j => {
    await save(id, d => { delete d.err; }); const t = await topic(e0.topic), full = await lastFull(t), says = await tellsOf(t.id, 'say'), own = full?.tr || full?.en || says.map(x => x.data.text).join('\n\n'), old = (await tellsOf(t.id, 'quiz')).filter(x => x.id !== id), done = old.flatMap(x => x.data.qs); const slips = await openSlips(t); phase(j, e0, L('Sorular hazırlanıyor', 'Preparing the questions')); const all = t.doc ? await data(t.doc, 'atoms') : [], mat = await matter(t, own || nameOf(t), 50000), ok = new Set(mat.map(a => a.n)); const key = q => q.q.en || q.q.tr;
    const { r, cost } = await solve(j, { text: [...src(t, mat), T.quizTask({ n: e0.data.n, title: nameOf(t), own, slips, only: e0.data.only && slips.length, asked: done.map(key), weak: done.filter(q => q.a && q.a.score !== 'full').map(key) })], schema: T.QUIZ(lsOf()), kind: 'tell test', doc: t.doc, scope: nameOf(t) }); const qs = r.qs.filter(q => key(q)).slice(0, e0.data.n).map(q => ({ ...q, slip: slips.some(x => x.id === q.slip) ? q.slip : '', e: only(q.e, ok) })); if (!qs.length) throw Object.assign(new Error(), { code: 'badjson' }); for (const q of qs) q.ev = evOf(t, all, [q.e]); await save(id, d => { d.qs = qs; d.cost = cost; });
  });
}
/** Marks one answer. An empty answer needs no AI: the model answer is shown and the question comes back in the next test. */
export async function answer(id, i, text, voice) {
  const e0 = await entry(id), q = e0?.data.qs[i]; if (!q) return; if (!text.trim()) { await save(id, d => { d.qs[i].a = { text: '', score: 'none', skip: 1 }; }); await after(e0, q, 'none'); emit('tell', e0.topic); return; }
  await save(id, d => { d.qs[i].a = { text, voice: voice ? 1 : 0 }; }); const t = await topic(e0.topic); if (askable(t.doc)) { emit('tell', e0.topic); return; }
  await run(e0, async j => { j.q = i; await save(id, d => { delete d.err; }); phase(j, e0, L('Yanıtın inceleniyor', 'Looking at your answer')); const all = t.doc ? await data(t.doc, 'atoms') : [], list = near(all, T.ids(q.e), 3), slips = await openSlips(t); const { r, cost } = await solve(j, { text: [...src(t, list), T.gradeTask({ q, text, voice, slips, slip: q.slip })], schema: T.GRADE(lsOf()), kind: 'tell answer', doc: t.doc, scope: nameOf(t), max: 16000, onText: b => { const p = loose(b); if (p?.verdict) { j.part = p; emit('tellpart', id); } } }); const ok = new Set(list.map(a => a.n)); for (const w of r.wrong) { w.e = only(w.e, ok); w.ev = evOf(t, all, [w.e]); } const sl = await keepSlips(t, id, r.wrong, slips); r.wrong.forEach((w, k) => { w.slip = sl[k]; }); await save(id, d => { Object.assign(d.qs[i].a, { ...r }); d.cost = (d.cost || 0) + cost; }); await after(e0, { ...q, again: sl }, r.score); });
}
/** A mistake counts as settled after two right answers in a row; the last answer of a test sets the day of the next one. */
async function after(e0, q, score) {
  if (q.slip && !(q.again || []).includes(q.slip)) { const x = await db('get', 'slips', q.slip); if (x) { if (score === 'full') { x.data.good = (x.data.good || 0) + 1; if (x.data.good >= 2) x.state = 'ok'; } else { x.data.good = 0; x.state = 'open'; } x.updated = Date.now(); await db('put', 'slips', x); } }
  const e = await entry(e0.id); if (e && e.data.qs.every(k => k.a?.score) && !e.data.end) { const s = share(e); await save(e.id, d => { d.end = Date.now(); }); await change(e.topic, t => { t.ivl = T.nextGap(t.ivl, s); t.due = day(t.ivl); t.updated = Date.now(); }); }
}
export const share = e => e.data.qs.reduce((s, q) => s + ({ full: 1, part: 0.5 }[q.a?.score] || 0), 0) / e.data.qs.length;
export async function setSlip(id, state) { const x = await db('get', 'slips', id); if (!x) return; x.state = state; x.data.good = state === 'ok' ? 2 : 0; x.updated = Date.now(); await db('put', 'slips', x); emit('tell', x.topic); }
export async function counts(ids) { const o = new Map(); for (const x of await db('list', 'slips', { where: { state: 'open' }, cols: ['topic'] })) o.set(x.topic, (o.get(x.topic) || 0) + 1); void ids; return o; }
