// Typed, validated app actions the AI may propose. Nothing runs until the user presses Apply on the preview.
// There is deliberately no action that edits scores, history, settings, keys or deletes anything,
// and no action at all while a Reference run is in progress.
import { gameById } from '../catalog';
import { addCards, type CardKind } from './flashcards';
import { examLocked } from './examlock';
import { close, evaluate, parseAnswer } from './evalexpr';
import { loadPrefs, savePrefs } from './store';
import type { SourceRef } from './knowledge';

export type Action =
  | { type: 'open_game'; id: string } | { type: 'open_source'; s: string } | { type: 'open_formulas'; query?: string }
  | { type: 'add_flashcards'; cards: { front: string; back: string; kind?: CardKind }[] } | { type: 'save_note'; title: string; text: string }
  | { type: 'practice_questions'; items: { q: string; a: string }[] } | { type: 'build_plan'; minutes: number; focus?: string }
  | { type: 'review_mistakes' } | { type: 'open_flashcards' };
export interface Checked { action: Action; ok: boolean; problem?: string; preview: [string, string]; dropped?: number }

const KINDS: CardKind[] = ['formula', 'conversion', 'definition', 'shortcut', 'principle', 'question', 'concept', 'mistake'];
const FOCUS = ['mixed', 'weak', 'mental', 'quant', 'mm', 'prob', 'cognitive', 'deriv'];

/** Pull ```ti-action blocks out of an answer; returns the text without them plus the parsed objects. */
export function extractActions(text: string): { clean: string; raw: unknown[] } {
  const raw: unknown[] = [];
  const clean = text.replace(/```ti-action\s*([\s\S]*?)```/g, (_m, body: string) => { try { raw.push(JSON.parse(body.trim())); } catch { raw.push({ type: '__invalid', body }); } return ''; });
  return { clean: clean.trim(), raw };
}

export function check(raw: unknown, sources: { n: number; ref: SourceRef; title: string }[]): Checked {
  const a = (raw ?? {}) as Record<string, unknown>;
  const bad = (problem: string): Checked => ({ action: a as unknown as Action, ok: false, problem, preview: ['Invalid action', 'Geçersiz eylem'] });
  if (examLocked()) return bad('AI actions are disabled during a Reference run');
  switch (a.type) {
    case 'open_game': { const g = gameById(String(a.id)); return g ? { action: { type: 'open_game', id: g.id }, ok: true, preview: [`Open game: ${g.name}`, `Oyunu aç: ${g.name}`] } : bad(`No game with id "${String(a.id)}"`); }
    case 'open_source': { const n = Number(String(a.s).replace(/\D/g, '')); const s = sources.find((x) => x.n === n); return s ? { action: { type: 'open_source', s: `S${n}` }, ok: true, preview: [`Open source S${n}: ${s.title}`, `Kaynağı aç S${n}: ${s.title}`] } : bad('Unknown source'); }
    case 'open_formulas': return { action: { type: 'open_formulas', query: String(a.query ?? '').slice(0, 80) }, ok: true, preview: [`Open the formula library${a.query ? ` (search “${String(a.query)}”)` : ''}`, `Formül kütüphanesini aç${a.query ? ` (“${String(a.query)}” ara)` : ''}`] };
    case 'add_flashcards': {
      const cards = (Array.isArray(a.cards) ? a.cards : []).slice(0, 40).map((c: Record<string, unknown>) => ({ front: String(c?.front ?? '').slice(0, 600), back: String(c?.back ?? '').slice(0, 1200), kind: (KINDS.includes(c?.kind as CardKind) ? c.kind : 'concept') as CardKind })).filter((c) => c.front.trim() && c.back.trim());
      return cards.length ? { action: { type: 'add_flashcards', cards }, ok: true, preview: [`Add ${cards.length} flashcard(s) to deck “AI cards”`, `“AI kartları” destesine ${cards.length} kart ekle`] } : bad('No valid cards');
    }
    case 'save_note': { const title = String(a.title ?? '').slice(0, 120); const text = String(a.text ?? '').slice(0, 8000); return title && text ? { action: { type: 'save_note', title, text }, ok: true, preview: [`Save a study note: “${title}”`, `Çalışma notu kaydet: “${title}”`] } : bad('Empty note'); }
    case 'practice_questions': {
      const items = (Array.isArray(a.items) ? a.items : []).slice(0, 50).map((x: Record<string, unknown>) => ({ q: String(x?.q ?? ''), a: String(x?.a ?? '') }));
      // keep only questions whose answer the app can verify itself
      const ok = items.filter((x) => { try { const v = evaluate(x.q.replace(/=\s*\?\s*$/, '')); const g = parseAnswer(x.a); return g !== null && close(v, g, 1e-6); } catch { return false; } });
      return ok.length ? { action: { type: 'practice_questions', items: ok }, ok: true, dropped: items.length - ok.length, preview: [`Practise ${ok.length} arithmetic question(s) with the keyboard${items.length - ok.length ? ` (${items.length - ok.length} rejected: answer could not be verified)` : ''}`, `${ok.length} aritmetik soruyu klavyeyle çöz${items.length - ok.length ? ` (${items.length - ok.length} reddedildi: cevap doğrulanamadı)` : ''}`] } : bad('No question could be verified');
    }
    case 'build_plan': { const m = Math.round(Number(a.minutes)); if (!(m >= 5 && m <= 180)) return bad('minutes must be 5–180'); const f = FOCUS.includes(String(a.focus)) ? String(a.focus) : 'weak'; return { action: { type: 'build_plan', minutes: m, focus: f }, ok: true, preview: [`Build a ${m}-minute daily plan (focus: ${f})`, `${m} dakikalık günlük plan kur (odak: ${f})`] }; }
    case 'review_mistakes': return { action: { type: 'review_mistakes' }, ok: true, preview: ['Open the mistake review queue', 'Hata tekrar kuyruğunu aç'] };
    case 'open_flashcards': return { action: { type: 'open_flashcards' }, ok: true, preview: ['Open flashcard review', 'Kart tekrarını aç'] };
    default: return bad(`Unknown action type "${String(a.type)}"`);
  }
}

export interface ActionHost { openGame: (id: string) => void; openRef: (r: SourceRef) => void; go: (page: string) => void }
export function apply(c: Checked, sources: { n: number; ref: SourceRef }[], host: ActionHost): string {
  if (!c.ok || examLocked()) return 'refused';
  const a = c.action;
  switch (a.type) {
    case 'open_game': host.openGame(a.id); return 'opened';
    case 'open_source': { const s = sources.find((x) => `S${x.n}` === a.s); if (s) host.openRef(s.ref); return 'opened'; }
    case 'open_formulas': try { sessionStorage.setItem('ti.formulaQuery', a.query ?? ''); } catch { /* ignore */ } host.go('formulas'); return 'opened';
    case 'add_flashcards': return `${addCards(a.cards.map((x) => ({ ...x, kind: x.kind ?? 'concept', deck: 'AI cards', source: { kind: 'ai' as const } })))} added`;
    case 'save_note': { const all = loadPrefs('notes', {} as Record<string, unknown>); all[`ai:${Date.now()}`] = { text: a.text, hl: [], title: a.title, ts: Date.now() }; savePrefs('notes', all); return 'saved'; }
    case 'practice_questions': try { sessionStorage.setItem('ti.pendingReview', JSON.stringify(a.items.map((x) => ({ text: x.q.replace(/=\s*\?\s*$/, ''), display: x.a })))); } catch { /* ignore */ } host.openGame('mm-custom'); return 'started';
    case 'build_plan': savePrefs('plan', { ...loadPrefs('plan', {} as Record<string, unknown>), min: a.minutes, focus: a.focus }); host.go('daily'); return 'opened';
    case 'review_mistakes': host.go('mistakes'); return 'opened';
    case 'open_flashcards': host.go('flash'); return 'opened';
  }
}
