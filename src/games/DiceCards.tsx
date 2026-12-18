/** @jsxImportSource ../mathjsx */
// Dice and Cards Game: a market on the PRODUCT of cards and dice. Each round opens with a standard-deviation
// question; then take a side, watch the reveal and book your P&L from memory. Cards are not replaced.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { type Card, deck, rankLabel, rankVal } from '../lib/cards';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { chance, clamp, fmt, parseNum, randInt, shuffle, signed } from '../lib/util';
import { Check, Die, Field, NumBox, PlayingCard, Quote, ResultScreen, Seg, Tiles } from '../ui/kit';
import { useMode } from '../lib/mode';
import { ModeNote } from '../ui/train';
import { Blotter, TradeAnalysis, type TradeRow } from '../ui/trades';

type Preset = 'easy' | 'medium' | 'hard' | 'custom';
interface Prefs { preset: Preset; cards: number; dice: number; rounds: number; aceHigh: boolean; revealSec: number; hint: boolean; sdq: boolean }
const PRESETS = { easy: { cards: 1, dice: 1, rounds: 4 }, medium: { cards: 1, dice: 2, rounds: 6 }, hard: { cards: 2, dice: 2, rounds: 8 } };

/** Standard deviation of the product (cards uniform on the 13 ranks with replacement, fair dice). */
export function productSD(cards: number, dice: number, aceHigh: boolean) {
  const ranks = Array.from({ length: 13 }, (_, i) => (aceHigh ? i + 2 : i + 1));
  const m1 = ranks.reduce((a, b) => a + b, 0) / 13, m2 = ranks.reduce((a, b) => a + b * b, 0) / 13;
  const e1 = m1 ** cards * 3.5 ** dice, e2 = m2 ** cards * (91 / 6) ** dice;
  return Math.sqrt(e2 - e1 * e1);
}
/** E[product of k cards drawn without replacement] = e_k / C(N, k) (elementary symmetric polynomial). */
export function expectedCardProduct(vals: number[], k: number): number {
  if (k === 0) return 1;
  const e = new Array(k + 1).fill(0); e[0] = 1;
  for (const v of vals) for (let j = k; j >= 1; j--) e[j] += e[j - 1] * v;
  let c = 1; for (let j = 0; j < k; j++) c = (c * (vals.length - j)) / (j + 1);
  return e[k] / c;
}

interface RoundLog { cards: Card[]; dice: number[]; bid: number; ask: number; fair: number; side: 'buy' | 'sell' | 'pass'; size: number; actual: number; pnl: number; booked: number; okPnl: boolean | null; sdOk: boolean | null }

export default function DiceCards({ gameId, onFinish }: GameProps) {
  const t = useT();
  const mode = useMode();
  const [p, setP] = useState<Prefs>(() => loadPrefs(gameId, { preset: 'easy', cards: 1, dice: 1, rounds: 4, aceHigh: true, revealSec: 3, hint: false, sdq: true } as Prefs));
  const [run, setRun] = useState(0);
  if (!run) {
    return (
      <div className="col" style={{ maxWidth: 760 }}><ModeNote extra={mode === 'coach' ? <span>{t('Here: fair value shown before each trade, live blotter with edge and P&L.', 'Burada: her işlemden önce adil değer, avantaj ve K/Z ile canlı işlem defteri.')}</span> : mode === 'reference' ? <span>{t('Here: no EV hint, P&L from memory as in the original.', 'Burada: BD ipucu yok, orijinaldeki gibi K/Z hafızadan.')}</span> : undefined} />
      <div className="panel col">
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        <Field label={t('Difficulty', 'Zorluk')}><Seg value={p.preset} options={[{ v: 'easy', label: t('Easy', 'Kolay') }, { v: 'medium', label: t('Medium', 'Orta') }, { v: 'hard', label: t('Hard', 'Zor') }, { v: 'custom', label: t('Custom', 'Özel') }]} onChange={(v) => setP(v === 'custom' ? { ...p, preset: v } : { ...p, preset: v, ...PRESETS[v] })} /></Field>
        <p className="muted">{p.cards} {t('card(s)', 'kart')} × {p.dice} {t('dice', 'zar')} · {p.rounds} {t('rounds', 'tur')} · {t('start 500,000', 'başlangıç 500.000')}</p>
        {p.preset === 'custom' && (
          <div className="grid3">
            <Field label={`${t('Cards', 'Kart')}: ${p.cards}`}><input type="range" min={0} max={3} value={p.cards} onChange={(e) => setP({ ...p, cards: +e.target.value })} style={{ width: '100%' }} /></Field>
            <Field label={`${t('Dice', 'Zar')}: ${p.dice}`}><input type="range" min={0} max={3} value={p.dice} onChange={(e) => setP({ ...p, dice: +e.target.value })} style={{ width: '100%' }} /></Field>
            <Field label={`${t('Rounds', 'Tur')}: ${p.rounds}`}><input type="range" min={3} max={10} value={p.rounds} onChange={(e) => setP({ ...p, rounds: +e.target.value })} style={{ width: '100%' }} /></Field>
          </div>
        )}
        <div className="grid2">
          <Field label={t('Ace', 'As')}><Seg value={p.aceHigh} options={[{ v: true, label: t('High = 14', 'Yüksek = 14') }, { v: false, label: t('Low = 1', 'Düşük = 1') }]} onChange={(v) => setP({ ...p, aceHigh: v })} /></Field>
          <Field label={`${t('Reveal time', 'Gösterim süresi')}: ${p.revealSec}s`}><input type="range" min={1} max={8} value={p.revealSec} onChange={(e) => setP({ ...p, revealSec: +e.target.value })} style={{ width: '100%' }} /></Field>
        </div>
        <div className="row"><Check checked={p.sdq} onChange={(b) => setP({ ...p, sdq: b })}>{t('Standard-deviation question each round', 'Her tur standart sapma sorusu')}</Check>{mode === 'custom' && <Check checked={p.hint} onChange={(b) => setP({ ...p, hint: b })}>{t('Show EV hint', 'BD ipucu')}</Check>}</div>
        <div><button className="btn primary lg" data-go="1" disabled={p.cards + p.dice === 0} onClick={() => { savePrefs(gameId, p); setRun(1); }}>{t('Start', 'Başla')}</button></div>
      </div></div>
    );
  }
  return <Game key={run} p={mode === 'coach' ? { ...p, hint: true } : mode === 'reference' ? { ...p, hint: false } : p} coach={mode === 'coach'} onDone={onFinish} onAgain={() => setRun((k) => k + 1)} onSetup={() => setRun(0)} />;
}

function Game({ p, coach, onDone, onAgain, onSetup }: { p: Prefs; coach?: boolean; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const [rem, setRem] = useState<Card[]>(() => shuffle(deck()));
  const [balance, setBalance] = useState(500_000);
  const [logs, setLogs] = useState<RoundLog[]>([]);
  const [phase, setPhase] = useState<'sd' | 'trade' | 'reveal' | 'pnl' | 'done'>(p.sdq ? 'sd' : 'trade');
  const [size, setSize] = useState('1');
  const [ans, setAns] = useState('');
  const [sdOk, setSdOk] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<{ text: string; tone: 'good' | 'bad' | 'info' } | null>(null);
  const [cur, setCur] = useState<RoundLog | null>(null);
  const reported = useRef(false);
  const maxSize = 20;
  const roundIdx = logs.length;
  const sd = productSD(p.cards, p.dice, p.aceHigh);

  const market = useMemo(() => {
    const pool = rem.length < p.cards ? shuffle(deck()) : rem;
    const vals = pool.map((c) => rankVal(c, p.aceHigh));
    const fair = expectedCardProduct(vals, p.cards) * 3.5 ** p.dice;
    const off = chance(0.3) ? (Math.random() - 0.5) * 0.015 : (chance(0.5) ? 1 : -1) * (0.08 + Math.random() * 0.22);
    const mid = fair * (1 + off);
    const half = Math.max(1, Math.round(fair * 0.01));
    return { pool, fair, bid: Math.round(mid) - half, ask: Math.round(mid) + half };
  }, [roundIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  const answerSD = (skip: boolean) => {
    if (!skip) {
      const v = parseNum(ans);
      const ok = v !== null && Math.abs(v - sd) <= sd * 0.01 + 0.01;
      setSdOk(ok); ok ? sfx.good() : sfx.bad();
      setMsg(ok ? { text: t(`Correct: σ ≈ ${fmt(sd, 2)}`, `Doğru: σ ≈ ${fmt(sd, 2)}`), tone: 'good' } : { text: t(`σ ≈ ${fmt(sd, 2)}`, `σ ≈ ${fmt(sd, 2)}`), tone: 'bad' });
    } else setSdOk(null);
    setAns(''); setPhase('trade');
  };

  const trade = (side: 'buy' | 'sell' | 'pass') => {
    const sz = side === 'pass' ? 0 : clamp(Math.round(parseNum(size) ?? 1), 1, maxSize);
    const cards = market.pool.slice(0, p.cards);
    setRem(market.pool.slice(p.cards));
    const dice = Array.from({ length: p.dice }, () => randInt(1, 6));
    const actual = cards.reduce((s, c) => s * rankVal(c, p.aceHigh), 1) * dice.reduce((s, d) => s * d, 1);
    const pnl = side === 'buy' ? (actual - market.ask) * sz : side === 'sell' ? (market.bid - actual) * sz : 0;
    setCur({ cards, dice, bid: market.bid, ask: market.ask, fair: market.fair, side, size: sz, actual, pnl, booked: 0, okPnl: null, sdOk });
    setMsg(null); setPhase('reveal'); sfx.fill();
    setTimeout(() => setPhase('pnl'), p.revealSec * 1000);
  };

  const book = () => {
    if (!cur) return;
    let booked = 0; let okPnl: boolean | null = null;
    if (cur.side !== 'pass') {
      const v = parseNum(ans); okPnl = v !== null && Math.abs(v - cur.pnl) < 1e-9;
      booked = cur.pnl > 0 ? (okPnl ? cur.pnl : 0) : cur.pnl < 0 ? (okPnl ? cur.pnl : 2 * cur.pnl) : 0;
      okPnl ? sfx.good() : sfx.bad();
      setMsg(okPnl ? { text: t(`Correct: ${signed(cur.pnl)}`, `Doğru: ${signed(cur.pnl)}`), tone: 'good' } : { text: t(`P&L was ${signed(cur.pnl)} (value ${fmt(cur.actual)}).`, `K/Z ${signed(cur.pnl)} idi (değer ${fmt(cur.actual)}).`), tone: 'bad' });
    }
    setLogs((l) => [...l, { ...cur, booked, okPnl }]);
    setBalance((b) => b + booked);
    setAns(''); setCur(null); setSdOk(null);
    setPhase(logs.length + 1 >= p.rounds ? 'done' : p.sdq ? 'sd' : 'trade');
  };

  useEffect(() => {
    if (phase === 'done' && !reported.current) {
      reported.current = true;
      onDone({ score: balance, label: `${p.preset === 'custom' ? `custom ${p.cards}c×${p.dice}d` : p.preset} · ace ${p.aceHigh ? 'high' : 'low'}${p.hint ? ' · hint' : ''}`, detail: `SD ${logs.filter((l) => l.sdOk).length}/${logs.filter((l) => l.sdOk !== null).length} · P&L ${logs.filter((l) => l.okPnl).length}/${logs.filter((l) => l.okPnl !== null).length}` });
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows: TradeRow[] = logs.map((l, i) => ({ when: `R${i + 1}`, market: t('product', 'çarpım'), side: l.side, qty: l.size, px: l.side === 'buy' ? l.ask : l.bid, fair: l.fair, settle: l.actual, bid: l.bid, ask: l.ask }));
  if (phase === 'done') {
    return (
      <ResultScreen score={fmt(balance)} scoreLabel={t('Final score (start 500,000)', 'Son skor (başlangıç 500.000)')} onAgain={onAgain} onSetup={onSetup}
        tiles={[{ k: 'P&L', v: signed(balance - 500_000), cls: balance >= 500_000 ? 'up' : 'down' }, { k: t('SD answers', 'SS cevapları'), v: `${logs.filter((l) => l.sdOk).length} / ${logs.filter((l) => l.sdOk !== null).length}` }]}>
        <div className="panel scroll-x"><table className="t">
          <thead><tr><th>#</th><th>{t('Cards', 'Kartlar')}</th><th>{t('Dice', 'Zarlar')}</th><th className="r">{t('Market', 'Piyasa')}</th><th className="r">{t('Fair', 'Adil')}</th><th>{t('You', 'Siz')}</th><th className="r">{t('Value', 'Değer')}</th><th className="r">P&L</th><th className="r">{t('Booked', 'Yazılan')}</th></tr></thead>
          <tbody>{logs.map((l, i) => <tr key={i}><td className="faint">{i + 1}</td><td className="mono">{l.cards.map((c) => rankLabel(c.r)).join(' ') || '—'}</td><td className="mono">{l.dice.join(' ') || '—'}</td><td className="r mono">{fmt(l.bid)}–{fmt(l.ask)}</td><td className="r mono">{fmt(l.fair, 1)}</td><td>{l.side === 'pass' ? t('pass', 'pas') : `${l.side === 'buy' ? t('buy', 'al') : t('sell', 'sat')} ${l.size}`}</td><td className="r mono">{fmt(l.actual)}</td><td className="r mono">{signed(l.pnl)}</td><td className={`r mono ${l.booked >= 0 ? 'up' : 'down'}`}>{signed(l.booked)}</td></tr>)}</tbody>
        </table></div>
        <TradeAnalysis rows={rows} d={0} />
      </ResultScreen>
    );
  }

  const showing = phase === 'reveal' && cur;
  return (
    <div className="col" style={{ maxWidth: 820 }}>
      <Tiles items={[{ k: t('Round', 'Tur'), v: `${Math.min(roundIdx + 1, p.rounds)} / ${p.rounds}` }, { k: t('Balance', 'Bakiye'), v: fmt(balance) }, { k: t('Cards left', 'Kalan kart'), v: phase === 'sd' || phase === 'trade' ? market.pool.length : rem.length }]} />
      {msg && <div className={`banner ${msg.tone}`}>{msg.text}</div>}
      <div className="felt row" style={{ justifyContent: 'center', minHeight: 110, gap: 14 }}>
        {Array.from({ length: p.cards }, (_, i) => <PlayingCard key={`c${i}`} card={showing ? cur.cards[i] : undefined} back={!showing} />)}
        {Array.from({ length: p.dice }, (_, i) => <Die key={`d${i}`} v={showing ? cur.dice[i] : undefined} back={!showing} />)}
      </div>
      {phase === 'sd' && (
        <div className="panel col">
          <div className="panel-h">{t('Interview question', 'Mülakat sorusu')}</div>
          <div>{t(`What is the standard deviation of the product of ${p.cards} card(s) and ${p.dice} dice? (Cards uniform on ${p.aceHigh ? '2–14' : '1–13'}, drawn with replacement for this question.)`, `${p.cards} kart ve ${p.dice} zarın çarpımının standart sapması nedir? (Bu soru için kartlar ${p.aceHigh ? '2–14' : '1–13'} arasında eşit olasılıklı, iadeli.)`)}</div>
          <div className="row"><div className="grow"><NumBox value={ans} onChange={setAns} onEnter={() => answerSD(false)} autoFocus /></div><button className="btn primary" onClick={() => answerSD(false)}>{t('Answer', 'Cevapla')}</button><button className="btn ghost" onClick={() => answerSD(true)}>{t('Skip', 'Geç')}</button></div>
        </div>
      )}
      {phase === 'trade' && (
        <div className="panel col">
          <div className="muted">{t('Market on the product of every card and die', 'Tüm kart ve zarların çarpımı üzerine piyasa')}</div>
          <Quote bid={market.bid} ask={market.ask} />
          {p.hint && <div className="muted">{t('EV hint', 'BD ipucu')}: <b className="mono">{fmt(market.fair, 2)}</b></div>}
          <div className="row">
            <div style={{ width: 110 }}><label className="lbl">{t('Size', 'Miktar')} (1–{maxSize})</label><NumBox value={size} onChange={setSize} /></div>
            <button className="btn sell lg grow" onClick={() => trade('sell')}>{t('SELL', 'SAT')} {fmt(market.bid)}</button>
            <button className="btn buy lg grow" onClick={() => trade('buy')}>{t('BUY', 'AL')} {fmt(market.ask)}</button>
            <button className="btn lg pass" onClick={() => trade('pass')}>{t('Pass', 'Pas')}</button>
          </div>
        </div>
      )}
      {phase === 'reveal' && <div className="banner info">{t('Memorise them…', 'Ezberleyin…')}</div>}
      {phase === 'pnl' && cur && (
        <div className="panel col">
          {cur.side === 'pass' ? <div className="row"><span>{t('Passed.', 'Pas geçildi.')}</span><button className="btn primary" onClick={book} autoFocus>{t('Next', 'Sonraki')}</button></div> : (
            <>
              <div>{t(`You ${cur.side === 'buy' ? `bought ${cur.size} at ${fmt(cur.ask)}` : `sold ${cur.size} at ${fmt(cur.bid)}`}. Your P&L?`, `${cur.side === 'buy' ? `${fmt(cur.ask)}'dan ${cur.size} aldınız` : `${fmt(cur.bid)}'dan ${cur.size} sattınız`}. K/Z?`)}</div>
              <div className="row"><div className="grow"><NumBox value={ans} onChange={setAns} onEnter={book} autoFocus big /></div><button className="btn primary lg" onClick={book}>{t('Book', 'Yaz')}</button></div>
            </>
          )}
        </div>
      )}
      {coach && logs.length > 0 && <div className="panel"><div className="panel-h">{t('Blotter (coach)', 'İşlem defteri (koç)')}</div><Blotter rows={rows} d={0} compact /></div>}
      <div className="faint" style={{ fontSize: 12 }}>{t('Value = product of all card ranks and dice.', 'Değer = tüm kart değerleri ve zarların çarpımı.')}</div>
    </div>
  );
}
