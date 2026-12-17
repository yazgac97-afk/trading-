// Global command palette (Ctrl/Cmd+K): jump to any game, library page, question, lesson or article, or run an action.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../lib/store';

export interface Cmd { id: string; label: string; sub?: string; group: string; keys?: string; run: () => void }
interface LibIndex { q: { id: number; t: string; c: string }[]; l: { c: number; i: number; t: string; course: string }[]; a: { i: number; t: string; g: string }[] }

let libIndex: Promise<LibIndex> | null = null;
function loadLibIndex(): Promise<LibIndex> {
  libIndex ||= Promise.all([import('../content/library/questions.json'), import('../content/library/courses.json'), import('../content/library/reading.json')]).then(([qm, cm, rm]) => {
    const q = (qm.default as { questions: { id: number; t: string; c: string }[] }).questions.map((x) => ({ id: x.id, t: x.t, c: x.c }));
    const l: LibIndex['l'] = [];
    (cm.default as { courses: { name: string; items: { t: string }[] }[] }).courses.forEach((co, c) => co.items.forEach((it, i) => l.push({ c, i, t: it.t, course: co.name })));
    const a = (rm.default as { reading: { t: string; g: string }[] }).reading.map((x, i) => ({ i, t: x.t, g: x.g }));
    return { q, l, a };
  });
  return libIndex;
}

const RKEY = 'spreaddesk.v1.palette.recent';
const loadRecent = (): string[] => { try { const r = JSON.parse(localStorage.getItem(RKEY) || '[]'); return Array.isArray(r) ? r : []; } catch { return []; } };
const pushRecent = (id: string) => { try { localStorage.setItem(RKEY, JSON.stringify([id, ...loadRecent().filter((x) => x !== id)].slice(0, 12))); } catch { /* ignore */ } };

const norm = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
/** Synonyms and Turkish ↔ English equivalents (both directions are looked up). */
const SYN: Record<string, string[]> = {
  olasilik: ['probability', 'prob'], prob: ['probability', 'olasilik'], probability: ['olasilik'], istatistik: ['statistics'], statistics: ['istatistik'],
  mm: ['market making', 'mental math'], 'piyasa': ['market'], yapici: ['making', 'maker'], market: ['piyasa'], kotasyon: ['quote', 'market making'],
  zihinden: ['mental'], mental: ['zihinden'], aritmetik: ['arithmetic', 'mental'], hesap: ['math', 'calculation'], math: ['matematik'], matematik: ['math'],
  dizi: ['sequence'], sequence: ['dizi', 'seq'], seq: ['sequence'], oruntu: ['pattern', 'sequence'], pattern: ['oruntu'],
  vadeli: ['futures', 'future'], futures: ['vadeli', 'basis'], opsiyon: ['option', 'options'], option: ['opsiyon'], options: ['opsiyon'], turev: ['derivatives', 'deriv'], derivatives: ['turev'],
  tahvil: ['bond', 'fixed income'], bond: ['tahvil', 'duration'], durasyon: ['duration'], konveksite: ['convexity'], baz: ['basis'], tasima: ['carry'],
  ev: ['expected value', 'beklenen'], beklenen: ['expected'], expected: ['beklenen'], bayes: ['bayes', 'conditional'], kosullu: ['conditional'],
  bt: ['brain teaser', 'brainteaser'], bulmaca: ['brain teaser', 'brainteaser', 'teaser'], teaser: ['bulmaca'], brainteaser: ['brain teaser'],
  kart: ['flashcard', 'cards'], flashcard: ['kart'], kartlar: ['flashcards'], zar: ['dice'], dice: ['zar'], iskambil: ['cards'], deste: ['deck'],
  hata: ['mistake', 'error'], mistake: ['hata'], hatalar: ['mistakes'], tekrar: ['review', 'replay'], review: ['tekrar'],
  ders: ['lesson', 'course'], kurs: ['course'], course: ['kurs', 'ders'], makale: ['article'], article: ['makale'], firma: ['firm', 'company'], firm: ['firma'],
  formul: ['formula'], formula: ['formul'], kisayol: ['shortcut'], shortcut: ['kisayol'], tema: ['theme'], theme: ['tema'], ayar: ['settings'], ayarlar: ['settings'],
  yedek: ['backup'], backup: ['yedek'], takvim: ['calendar'], rekor: ['record'], rapor: ['report'], analiz: ['analytics', 'analysis'], plan: ['plan'],
  mulakat: ['interview'], interview: ['mulakat'], ogretmen: ['tutor'], tutor: ['ogretmen'], mufredat: ['curriculum'], curriculum: ['mufredat'],
  uret: ['generate', 'generator'], soru: ['question'], question: ['soru'], sorular: ['questions'], lab: ['labs', 'laboratuvar'], laboratuvar: ['lab'],
  bilissel: ['cognitive'], cognitive: ['bilissel'], tepki: ['reaction'], hafiza: ['memory'], memory: ['hafiza'], tahmin: ['estimation', 'fermi'], greek: ['greeks', 'delta', 'gamma'],
};
const subseq = (n: string, w: string) => { let j = 0; for (let i = 0; i < n.length && j < w.length; i++) if (n[i] === w[j]) j++; return j === w.length; };
/** Every word of the query (or one of its synonyms) must appear; earlier and word-start matches rank higher.
 *  Words of 3+ letters that do not appear may still match as an in-order subsequence (typo-tolerant, lower rank). */
export function score(text: string, words: string[], fuzzy = false): number {
  const n = norm(text); let s = 0;
  for (const w of words) {
    let best = -1;
    for (const alt of [w, ...(SYN[w] ?? []).map(norm)]) {
      const i = n.indexOf(alt); if (i < 0) continue;
      best = Math.max(best, (i === 0 ? 3 : /\W/.test(n[i - 1] || ' ') ? 2 : 1) - (alt === w ? 0 : 0.5));
    }
    if (best < 0 && fuzzy && w.length >= 3 && subseq(n, w)) best = 0.3;
    if (best < 0) return -1;
    s += best;
  }
  return s - n.length / 400;
}

export function Palette({ open, onClose, cmds, openQuestion, openLesson, openArticle, askAi }: {
  open: boolean; onClose: () => void; cmds: Cmd[]; askAi?: (q: string) => void;
  openQuestion: (id: number) => void; openLesson: (c: number, i: number) => void; openArticle: (i: number) => void;
}) {
  const t = useT();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [lib, setLib] = useState<LibIndex | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) { setQ(''); setSel(0); setTimeout(() => input.current?.focus(), 0); } }, [open]);
  useEffect(() => { if (open && q.trim().length >= 2 && !lib) loadLibIndex().then(setLib).catch(() => { /* library chunk missing */ }); }, [open, q, lib]);

  const items: Cmd[] = useMemo(() => {
    const words = norm(q.trim()).split(/\s+/).filter(Boolean);
    if (!words.length) {
      const byId = new Map(cmds.map((c) => [c.id, c]));
      const rec = loadRecent().map((id) => byId.get(id)).filter((c): c is Cmd => !!c).map((c) => ({ ...c, group: t('Recent', 'Son kullanılanlar') }));
      const fav = cmds.filter((c) => c.id.startsWith('fav-'));
      const seen = new Set([...rec, ...fav].map((c) => c.id));
      return [...rec, ...fav, ...cmds.filter((c) => !seen.has(c.id) && !c.id.startsWith('fav-') && !c.id.startsWith('f-'))].slice(0, 80);
    }
    const ask: Cmd[] = askAi && q.trim().length >= 3 ? [{ id: 'ai-ask', label: `${t('Ask AI', 'AI’a sor')}: “${q.trim()}”`, sub: t('Opens the AI coach with this question (not sent until you press Enter)', 'AI koçu bu soruyla açar (Enter’a basana kadar gönderilmez)'), group: 'AI', run: () => askAi(q.trim()) }] : [];
    const base = cmds.filter((c) => !c.id.startsWith('fav-'));
    const qn = norm(q.trim());
    const exact = (c: Cmd) => { const l = norm(c.label); return l === qn ? 5 : l.startsWith(qn) ? 1 : 0; };
    const ranked = base.map((c) => ({ c, s: score(`${c.label} ${c.sub ?? ''} ${c.group}`, words) })).filter((x) => x.s >= 0).map((x) => ({ ...x, s: x.s + exact(x.c) })).sort((a, b) => b.s - a.s).map((x) => x.c);
    // typo-tolerant matches come after every exact match (including library results)
    const seen = new Set(ranked.map((c) => c.id));
    const fuzzy = base.filter((c) => !seen.has(c.id)).map((c) => ({ c, s: score(`${c.label} ${c.sub ?? ''} ${c.group}`, words, true) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s).slice(0, 15).map((x) => x.c);
    if (lib && q.trim().length >= 2) {
      const qs = lib.q.map((x) => ({ x, s: score(`${x.t} ${x.c}`, words) })).filter((y) => y.s >= 0).sort((a, b) => b.s - a.s).slice(0, 25)
        .map(({ x }) => ({ id: `q${x.id}`, label: x.t, sub: x.c, group: t('Interview questions', 'Mülakat soruları'), run: () => openQuestion(x.id) }));
      const ls = lib.l.map((x) => ({ x, s: score(`${x.t} ${x.course}`, words) })).filter((y) => y.s >= 0).sort((a, b) => b.s - a.s).slice(0, 15)
        .map(({ x }) => ({ id: `l${x.c}.${x.i}`, label: x.t, sub: x.course, group: t('Lessons', 'Dersler'), run: () => openLesson(x.c, x.i) }));
      const as = lib.a.map((x) => ({ x, s: score(`${x.t} ${x.g}`, words) })).filter((y) => y.s >= 0).sort((a, b) => b.s - a.s).slice(0, 15)
        .map(({ x }) => ({ id: `a${x.i}`, label: x.t, sub: x.g, group: t('Firms and articles', 'Firmalar ve makaleler'), run: () => openArticle(x.i) }));
      return [...ranked.slice(0, 40), ...qs, ...ls, ...as, ...fuzzy, ...ask];
    }
    return [...ranked.slice(0, 60), ...fuzzy, ...ask];
  }, [q, cmds, lib, t, openQuestion, openLesson, openArticle, askAi]);

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { list.current?.querySelector('.pal-item.on')?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  if (!open) return null;
  const run = (c?: Cmd) => { if (!c) return; if (!/^[qla]\d/.test(c.id) && c.id !== 'ai-ask') pushRecent(c.id.replace(/^fav-/, 'g-')); onClose(); c.run(); };
  let lastGroup = '';
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-label={t('Command palette', 'Komut paleti')} onMouseDown={(e) => e.stopPropagation()}>
        <input ref={input} className="pal-input" value={q} placeholder={t('Type a game, a question, a lesson or a command…', 'Oyun, soru, ders veya komut yazın…')}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
            else if (e.key === 'Enter') { e.preventDefault(); run(items[sel]); }
            else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
          }} />
        <div className="pal-list" ref={list}>
          {items.map((c, i) => {
            const head = c.group !== lastGroup ? (lastGroup = c.group) : null;
            return (
              <div key={c.id}>
                {head && <div className="pal-group">{head}</div>}
                <button className={`pal-item ${i === sel ? 'on' : ''}`} onMouseEnter={() => setSel(i)} onClick={() => run(c)}>
                  <span className="pl">{c.label}</span>{c.sub && <span className="ps">{c.sub}</span>}{c.keys && <kbd>{c.keys}</kbd>}
                </button>
              </div>
            );
          })}
          {!items.length && <div className="muted" style={{ padding: 14 }}>{q.trim().length >= 2 && !lib ? t('Searching the library…', 'Kütüphanede aranıyor…') : t('Nothing matches.', 'Eşleşen yok.')}</div>}
        </div>
        <div className="pal-foot"><kbd>↑</kbd><kbd>↓</kbd> {t('move', 'gez')} · <kbd>Enter</kbd> {t('open', 'aç')} · <kbd>Esc</kbd> {t('close', 'kapat')}</div>
      </div>
    </div>
  );
}

/** Right-click menu. */
export interface MenuItem { label: string; run?: () => void; sep?: boolean; checked?: boolean; disabled?: boolean }
export function ContextMenu({ at, items, onClose }: { at: { x: number; y: number } | null; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(at);
  useEffect(() => {
    if (!at) return;
    const el = ref.current; const w = el?.offsetWidth ?? 220, h = el?.offsetHeight ?? 200;
    setPos({ x: Math.min(at.x, window.innerWidth - w - 6), y: Math.min(at.y, window.innerHeight - h - 6) });
    const close = () => onClose();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('mousedown', close); window.addEventListener('keydown', key); window.addEventListener('resize', close); window.addEventListener('scroll', close, true);
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('keydown', key); window.removeEventListener('resize', close); window.removeEventListener('scroll', close, true); };
  }, [at, onClose]);
  if (!at) return null;
  return (
    <div ref={ref} className="ctxmenu" style={{ left: (pos ?? at).x, top: (pos ?? at).y }} role="menu" onMouseDown={(e) => e.stopPropagation()}>
      {items.map((it, i) => it.sep ? <div key={i} className="sep" /> : (
        <button key={i} role="menuitem" disabled={it.disabled} onClick={() => { onClose(); it.run?.(); }}>
          <span className="ck">{it.checked ? '✓' : ''}</span>{it.label}
        </button>
      ))}
    </div>
  );
}
