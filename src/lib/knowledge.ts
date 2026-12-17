// Local knowledge layer over the app's own content: interview questions (incl. 110 brain teasers), lessons,
// articles, game rules and strategies, formulas and the user's notes. BM25 full-text ranking, built once on
// first use, fully offline. The AI receives only the few passages relevant to the question, each with a source
// id it must cite; the panel turns those ids into links that open the source in the app.
import { GAMES, gameById } from '../catalog';
import { RULES } from '../content/rules';
import { loadPrefs } from './store';

export type SourceRef =
  | { kind: 'question'; id: number } | { kind: 'lesson'; c: number; i: number } | { kind: 'article'; i: number }
  | { kind: 'game'; id: string } | { kind: 'formula'; id: string } | { kind: 'note'; key: string };
export interface Doc { ref: SourceRef; title: string; where: string; text: string }
export interface Hit { doc: Doc; score: number; snippet: string }

const STOP = new Set('the a an of to in and or is are be for on with as by at it this that what how why which from if then than you your we our can will not no do does i me my de da ve bir bu şu ile için mi mı mu mü ne nasıl neden olan olarak gibi daha en çok'.split(' '));
export const tokenize = (s: string): string[] => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i')
  .replace(/[^a-z0-9%]+/g, ' ').split(' ').filter((w) => w.length > 1 && !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(ies|es|s)$/, '') : w));

interface Index { docs: Doc[]; tf: Map<string, number>[]; len: number[]; df: Map<string, number>; avg: number }
let built: Promise<Index> | null = null;

function chunks(body: string, size = 1400): string[] {
  const parts = body.split(/\n{2,}/); const out: string[] = []; let cur = '';
  for (const p of parts) { if ((cur + p).length > size && cur) { out.push(cur); cur = ''; } cur += (cur ? '\n\n' : '') + p; }
  if (cur) out.push(cur);
  return out;
}

export function buildIndexFrom(docs: Doc[]): Index {
  const tf: Map<string, number>[] = []; const len: number[] = []; const df = new Map<string, number>();
  for (const d of docs) {
    const m = new Map<string, number>();
    const toks = tokenize(`${d.title} ${d.title} ${d.text}`);
    for (const w of toks) m.set(w, (m.get(w) ?? 0) + 1);
    for (const w of m.keys()) df.set(w, (df.get(w) ?? 0) + 1);
    tf.push(m); len.push(toks.length);
  }
  return { docs, tf, len, df, avg: len.reduce((a, b) => a + b, 0) / Math.max(1, len.length) };
}

export function staticDocs(): Doc[] {
  const docs: Doc[] = [];
  for (const g of GAMES) {
    const r = RULES[g.id]; if (!r) continue;
    docs.push({ ref: { kind: 'game', id: g.id }, title: g.name, where: 'Game rules',
      text: [r.summary[0], ...r.steps.map((s) => `${s.t[0]}: ${s.d[0]}`), ...r.scoring.map((x) => x[0]), ...r.tricks.map((x) => x[0]), ...(r.mistakes ?? []).map((x) => x[0]), r.example?.[0] ?? ''].join('\n') });
    (r.formulas ?? []).forEach((f, i) => docs.push({ ref: { kind: 'formula', id: `${g.id}-${i}` }, title: `${f.note?.[0] ?? 'Formula'} (${g.name})`, where: 'Formula library', text: `$${f.tex}$ ${f.note?.[0] ?? ''}` }));
  }
  const notes = loadPrefs('notes', {} as Record<string, { text: string; hl: string[]; title: string }>);
  for (const [key, n] of Object.entries(notes)) docs.push({ ref: { kind: 'note', key }, title: `My note: ${n.title}`, where: 'Personal notes', text: `${n.text}\n${n.hl.join('\n')}` });
  return docs;
}

export function loadIndex(): Promise<Index> {
  built ||= Promise.all([import('../content/library/questions.json'), import('../content/library/courses.json'), import('../content/library/reading.json')]).then(([qm, cm, rm]) => {
    const docs = staticDocs();
    for (const q of (qm.default as unknown as { questions: { id: number | string; t: string; c: string; u?: string; q?: string; a?: string; sol?: string }[] }).questions)
      docs.push({ ref: { kind: 'question', id: +q.id }, title: q.t, where: q.c === 'Brain Teasers' ? 'Brain teaser' : `Interview question · ${q.c}`, text: `${q.q ?? ''}\n\nAnswer: ${q.a ?? ''}\n\nSolution: ${q.sol ?? ''}` });
    (cm.default as { courses: { name: string; items: { k?: string; t: string; b?: string }[] }[] }).courses.forEach((co, c) => co.items.forEach((it, i) => {
      if (!it.b || it.k === 'Q') return;
      chunks(it.b).forEach((part) => docs.push({ ref: { kind: 'lesson', c, i }, title: it.t, where: `Lesson · ${co.name}`, text: part }));
    }));
    (rm.default as { reading: { t: string; g: string; b: string }[] }).reading.forEach((a, i) => chunks(a.b).forEach((part) => docs.push({ ref: { kind: 'article', i }, title: a.t, where: `Article · ${a.g}`, text: part })));
    return buildIndexFrom(docs);
  });
  return built;
}
export const resetIndex = () => { built = null; };

export function searchIndex(ix: Index, query: string, k = 6, kinds?: SourceRef['kind'][]): Hit[] {
  const q = [...new Set(tokenize(query))]; if (!q.length) return [];
  const N = ix.docs.length; const k1 = 1.4, b = 0.72;
  const scores: [number, number][] = [];
  for (let d = 0; d < N; d++) {
    if (kinds && !kinds.includes(ix.docs[d].ref.kind)) continue;
    const tf = ix.tf[d]; let s = 0;
    for (const w of q) {
      const f = tf.get(w); if (!f) continue;
      const n = ix.df.get(w) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * ix.len[d] / ix.avg));
    }
    if (s > 0) scores.push([d, s]);
  }
  scores.sort((a, b2) => b2[1] - a[1]);
  const seen = new Set<string>(); const out: Hit[] = [];
  for (const [d, s] of scores) {
    const doc = ix.docs[d]; const key = JSON.stringify(doc.ref);
    if (seen.has(key)) continue; seen.add(key);
    out.push({ doc, score: s, snippet: snippet(doc.text, q) });
    if (out.length >= k) break;
  }
  return out;
}
function snippet(text: string, q: string[], n = 900): string {
  if (text.length <= n) return text;
  const low = tokenize(text); const words = text.split(/\s+/);
  let best = 0, bestAt = 0;
  for (let i = 0; i < words.length; i += 20) { const win = tokenize(words.slice(i, i + 120).join(' ')); const s = win.filter((w) => q.includes(w)).length; if (s > best) { best = s; bestAt = i; } }
  void low;
  return words.slice(bestAt, bestAt + 150).join(' ').slice(0, n);
}
export async function retrieve(query: string, k = 6, kinds?: SourceRef['kind'][]): Promise<Hit[]> { return searchIndex(await loadIndex(), query, k, kinds); }
export const refLabel = (r: SourceRef) => r.kind === 'game' ? gameById(r.id)?.name ?? r.id : r.kind;
