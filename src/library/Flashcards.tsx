// KNOWLEDGE CENTER → Flashcards: keyboard-driven spaced-repetition review and card management.
// Space/Enter shows the answer, 1 Again · 2 Hard · 3 Good · 4 Easy grade it, E edits, Delete removes.
import { useEffect, useMemo, useState } from 'react';
import { GAMES, gameById } from '../catalog';
import { RULES } from '../content/rules';
import { addCards, conversionDeck, deleteCard, dueCards, grade, retention, schedule, updateCard, useCards, type Card, type CardKind, type Grade } from '../lib/flashcards';
import { useT } from '../lib/store';
import { MathText } from '../ui/kit';

const KINDS: [CardKind, string, string][] = [['formula', 'Formula', 'Formül'], ['conversion', 'Conversion', 'Dönüşüm'], ['definition', 'Definition', 'Tanım'], ['shortcut', 'Mental shortcut', 'Zihinsel kısayol'], ['principle', 'Brain-teaser principle', 'Bulmaca ilkesi'], ['question', 'Interview question', 'Mülakat sorusu'], ['concept', 'Trading concept', 'Trading kavramı'], ['mistake', 'From a mistake', 'Hatadan']];
const days = (d: number) => (d < 1 ? '<1 d' : `${d} d`);

export default function Flashcards() {
  const t = useT(); const cards = useCards();
  const [deck, setDeck] = useState('');
  const [tab, setTab] = useState<'review' | 'cards' | 'add'>('review');
  const decks = useMemo(() => [...new Set(cards.map((c) => c.deck))].sort(), [cards]);
  const due = dueCards(Date.now(), deck || undefined);
  const r = retention();
  const [msg, setMsg] = useState('');
  const addFormulaDeck = () => setMsg(`${addCards(GAMES.flatMap((g) => (RULES[g.id]?.formulas ?? []).map((f) => ({ front: `${f.note ? t(f.note[0], f.note[1]) : t('Formula', 'Formül')} — ${g.name}`, back: `$${f.tex}$`, kind: 'formula' as CardKind, deck: 'Formulas', source: { kind: 'game' as const, id: g.id } }))))} ${t('cards added', 'kart eklendi')}`);
  return (
    <div className="col">
      <h1>{t('Flashcards', 'Kartlar')}</h1>
      <div className="row">
        <div className="seg">{([['review', t('Review', 'Tekrar')], ['cards', t('All cards', 'Tüm kartlar')], ['add', t('Add cards', 'Kart ekle')]] as const).map(([v, l]) => <button key={v} className={tab === v ? 'on' : ''} onClick={() => setTab(v)}>{l}</button>)}</div>
        <select className="field" value={deck} onChange={(e) => setDeck(e.target.value)} aria-label={t('Deck', 'Deste')}><option value="">{t('All decks', 'Tüm desteler')}</option>{decks.map((d) => <option key={d}>{d}</option>)}</select>
        <span className="muted">{t('Due now', 'Şimdi tekrar')}: <b className="mono">{due.length}</b> · {t('Cards', 'Kart')}: <b className="mono">{cards.length}</b> · {t('30-day recall', '30 günlük hatırlama')}: <b className="mono">{r.rate === null ? '—' : `${Math.round(r.rate * 100)}%`}</b> <span className="faint">({r.reviews} {t('reviews', 'tekrar')})</span></span>
      </div>
      {tab === 'review' && <Review cards={due} />}
      {tab === 'cards' && <CardList cards={cards.filter((c) => !deck || c.deck === deck)} />}
      {tab === 'add' && (
        <div className="col">
          <AddCard decks={decks} />
          <div className="panel col">
            <div className="panel-h">{t('Ready-made decks (computed, nothing guessed)', 'Hazır desteler (hesaplanmış, tahmin yok)')}</div>
            <div className="row">
              <button className="btn" onClick={() => setMsg(`${addCards(conversionDeck())} ${t('cards added', 'kart eklendi')}`)}>{t('Fractions ↔ decimals, squares, cubes', 'Kesir ↔ ondalık, kareler, küpler')}</button>
              <button className="btn" onClick={addFormulaDeck}>{t('All game formulas', 'Tüm oyun formülleri')}</button>
              {msg && <span className="muted">{msg}</span>}
            </div>
            <p className="faint" style={{ margin: 0, fontSize: 12 }}>{t('You can also add cards from lessons, articles, questions, mistakes and AI answers (“Turn into flashcards”). Duplicates are skipped.', 'Derslerden, makalelerden, sorulardan, hatalardan ve AI cevaplarından da kart ekleyebilirsiniz (“Karta dönüştür”). Aynı kart iki kez eklenmez.')}</p>
          </div>
          <div className="panel col">
            <div className="panel-h">{t('How the schedule works', 'Tekrar takvimi nasıl çalışır')}</div>
            <MathText text={t('Again: back in 10 minutes, ease −0.20 · Hard: interval × 1.2 (≥ 1 day), ease −0.15 · Good: 1 day, then 3 days, then interval × ease · Easy: Good × 1.3, ease +0.15. New cards start with ease 2.5.', 'Tekrar: 10 dakika sonra, kolaylık −0.20 · Zor: aralık × 1.2 (≥ 1 gün), kolaylık −0.15 · İyi: 1 gün, sonra 3 gün, sonra aralık × kolaylık · Kolay: İyi × 1.3, kolaylık +0.15. Yeni kartlar 2.5 kolaylıkla başlar.')} />
          </div>
        </div>
      )}
    </div>
  );
}

function Review({ cards }: { cards: Card[] }) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const c = cards[0];
  useEffect(() => { setShown(false); }, [c?.id]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.altKey || e.metaKey || e.repeat || !c) return;
      if (!shown && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); setShown(true); return; }
      if (shown && /^[1-4]$/.test(e.key)) { e.preventDefault(); grade(c.id, (+e.key - 1) as Grade); setDone((d) => d + 1); }
      if (shown && e.key === 'Enter') { e.preventDefault(); grade(c.id, 2); setDone((d) => d + 1); }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [c, shown]);
  if (!c) return <div className="banner info">{done ? t(`Done — ${done} cards reviewed. Nothing else is due.`, `Bitti — ${done} kart tekrar edildi. Başka zamanı gelen kart yok.`) : t('Nothing is due. Add cards or come back later.', 'Zamanı gelen kart yok. Kart ekleyin veya sonra gelin.')}</div>;
  const labels: [string, string][] = [['Again', 'Tekrar'], ['Hard', 'Zor'], ['Good', 'İyi'], ['Easy', 'Kolay']];
  return (
    <div className="panel col flash-card">
      <div className="row" style={{ justifyContent: 'space-between' }}><span className="faint">{c.deck} · {c.kind}</span><span className="mono faint">{cards.length} {t('left', 'kaldı')} · {done} {t('done', 'bitti')}</span></div>
      <div className="flash-front"><MathText text={c.front} /></div>
      {shown ? <>
        <div className="flash-back"><MathText text={c.back} /></div>
        <div className="row" style={{ justifyContent: 'center' }}>{labels.map((l, g) => {
          const nx = schedule(c, g as Grade);
          return <button key={g} className={`btn ${g === 2 ? 'primary' : ''}`} onClick={() => { grade(c.id, g as Grade); setDone((d) => d + 1); }}>{g + 1} · {t(l[0], l[1])} <span className="faint">({g === 0 ? '10 min' : days(nx.interval)})</span></button>;
        })}</div>
      </> : <div className="row" style={{ justifyContent: 'center' }}><button className="btn primary" onClick={() => setShown(true)}>{t('Show answer', 'Cevabı göster')} <kbd>Space</kbd></button></div>}
    </div>
  );
}

function CardList({ cards }: { cards: Card[] }) {
  const t = useT(); const [q, setQ] = useState(''); const [edit, setEdit] = useState<string | null>(null);
  const shown = cards.filter((c) => !q || `${c.front} ${c.back} ${c.deck}`.toLowerCase().includes(q.toLowerCase())).slice(0, 300);
  return (
    <div className="col">
      <input className="field" style={{ maxWidth: 360 }} placeholder={t('Search cards', 'Kartlarda ara')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="panel" style={{ padding: 0 }}><table className="t dense"><thead><tr><th>{t('Front', 'Ön')}</th><th>{t('Back', 'Arka')}</th><th>{t('Deck', 'Deste')}</th><th className="r">{t('Interval', 'Aralık')}</th><th className="r">{t('Lapses', 'Unutma')}</th><th>{t('Due', 'Tarih')}</th><th /></tr></thead>
        <tbody>{shown.map((c) => edit === c.id ? <EditRow key={c.id} c={c} done={() => setEdit(null)} /> : (
          <tr key={c.id}><td><MathText text={c.front} /></td><td><MathText text={c.back} /></td><td className="muted">{c.deck}</td><td className="r mono">{c.interval}</td><td className="r mono">{c.lapses}</td><td className="mono faint">{new Date(c.due).toLocaleDateString()}</td>
            <td className="r"><button className="btn sm ghost" onClick={() => setEdit(c.id)}>{t('Edit', 'Düzenle')}</button><button className="btn sm ghost" onClick={() => { if (confirm(t('Delete this card?', 'Bu kart silinsin mi?'))) deleteCard(c.id); }}>×</button></td></tr>))}</tbody></table></div>
    </div>
  );
}
function EditRow({ c, done }: { c: Card; done: () => void }) {
  const t = useT(); const [f, setF] = useState(c.front); const [b, setB] = useState(c.back);
  return <tr><td colSpan={7}><div className="row"><textarea className="field" rows={2} value={f} onChange={(e) => setF(e.target.value)} /><textarea className="field" rows={2} value={b} onChange={(e) => setB(e.target.value)} /><button className="btn sm primary" onClick={() => { updateCard(c.id, { front: f, back: b }); done(); }}>{t('Save', 'Kaydet')}</button><button className="btn sm ghost" onClick={done}>{t('Cancel', 'Vazgeç')}</button></div></td></tr>;
}
function AddCard({ decks }: { decks: string[] }) {
  const t = useT(); const [f, setF] = useState(''); const [b, setB] = useState(''); const [deck, setDeck] = useState(decks[0] ?? 'My cards'); const [kind, setKind] = useState<CardKind>('definition'); const [msg, setMsg] = useState('');
  return (
    <div className="panel col">
      <div className="panel-h">{t('New card', 'Yeni kart')}</div>
      <div className="row"><select className="field" value={kind} onChange={(e) => setKind(e.target.value as CardKind)}>{KINDS.map(([k, en, tr]) => <option key={k} value={k}>{t(en, tr)}</option>)}</select>
        <input className="field" list="deck-list" value={deck} onChange={(e) => setDeck(e.target.value)} placeholder={t('Deck', 'Deste')} /><datalist id="deck-list">{decks.map((d) => <option key={d} value={d} />)}</datalist></div>
      <textarea className="field" rows={2} placeholder={t('Front (LaTeX allowed: $\\frac{3}{8}$)', 'Ön yüz (LaTeX olur: $\\frac{3}{8}$)')} value={f} onChange={(e) => setF(e.target.value)} />
      <textarea className="field" rows={2} placeholder={t('Back', 'Arka yüz')} value={b} onChange={(e) => setB(e.target.value)} />
      {(f || b) && <div className="row muted"><span><MathText text={f} /></span><span>→</span><span><MathText text={b} /></span></div>}
      <div className="row"><button className="btn primary" disabled={!f.trim() || !b.trim()} onClick={() => { const n = addCards([{ front: f, back: b, kind, deck: deck || 'My cards' }]); setMsg(n ? t('Added.', 'Eklendi.') : t('Already exists.', 'Zaten var.')); setF(''); setB(''); }}>{t('Add card', 'Kartı ekle')}</button>{msg && <span className="muted">{msg}</span>}</div>
    </div>
  );
}
export const cardSourceTitle = (c: Card) => (c.source && 'id' in c.source && c.source.kind === 'game' ? gameById(c.source.id)?.name : '');
