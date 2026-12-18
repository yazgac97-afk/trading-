/** @jsxImportSource ../mathjsx */
// Market of Cards – Group Game: you and bots each hold two private cards; centre cards flip one per round.
// The market settles at the value of every card in play. Quote in turn, trade other players' quotes,
// read their hands from their markets.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { type Card, deck, cardLabel, isRed } from '../lib/cards';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { clamp, fmt, gauss, parseNum, randInt, round, shuffle, signed, sum } from '../lib/util';
import { Check, Countdown, Field, NumBox, PlayingCard, ResultScreen, Seg, Tiles, useNow } from '../ui/kit';
import { TradeAnalysis, type TradeRow } from '../ui/trades';

interface Prefs { bots: number; aceHighest: boolean; centre: number; quoteSec: number; reactSec: number; lingo: boolean }
const NAMES = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'];

export const mocValue = (c: Card, aceHighest: boolean) => {
  if (c.r <= 10) return 10 * c.r;
  if (c.r <= 13) return (isRed(c) ? 1 : -1) * (c.r === 11 ? 110 : c.r === 12 ? 120 : 130);
  return aceHighest ? (isRed(c) ? 140 : -140) : 10;
};

interface Quote { by: number; bid: number; ask: number; round: number }
interface Trade { buyer: number; seller: number; px: number; round: number; on: number; fair?: number } // on = whose quote; fair = your naive fair value when it happened
type Turn = { kind: 'bot'; who: number } | { kind: 'you' };

export default function MarketOfCards({ gameId, onFinish }: GameProps) {
  const t = useT();
  const [p, setP] = useState<Prefs>(() => loadPrefs(gameId, { bots: 3, aceHighest: true, centre: 4, quoteSec: 30, reactSec: 10, lingo: false }));
  const [run, setRun] = useState(0);
  if (!run) {
    return (
      <div className="panel col" style={{ maxWidth: 760 }}>
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        <Field label={`${t('Bots', 'Bot')}: ${p.bots}`}><input type="range" min={1} max={5} value={p.bots} onChange={(e) => setP({ ...p, bots: +e.target.value })} style={{ width: '100%' }} /></Field>
        <Field label={t('Centre cards (rounds = centre + 1)', 'Orta kart (tur = orta + 1)')}><Seg value={p.centre} options={[3, 4, 5].map((n) => ({ v: n, label: `${n} · ${n + 1} ${t('rounds', 'tur')}` }))} onChange={(v) => setP({ ...p, centre: v })} /></Field>
        <Field label={t('Ace', 'As')}><Seg value={p.aceHighest} options={[{ v: true, label: t('Highest: ±140', 'En yüksek: ±140') }, { v: false, label: t('Lowest: +10', 'En düşük: +10') }]} onChange={(v) => setP({ ...p, aceHighest: v })} /></Field>
        <div className="grid2">
          <Field label={t('Time to post your quote', 'Kotasyon süresi')}><Seg value={p.quoteSec} options={[15, 30, 45].map((n) => ({ v: n, label: `${n} s` }))} onChange={(v) => setP({ ...p, quoteSec: v })} /></Field>
          <Field label={t('Time to react to a bot quote', 'Bot kotasyonuna tepki süresi')}><Seg value={p.reactSec} options={[5, 10, 20].map((n) => ({ v: n, label: `${n} s` }))} onChange={(v) => setP({ ...p, reactSec: v })} /></Field>
        </div>
        <Check checked={p.lingo} onChange={(b) => setP({ ...p, lingo: b })}>{t('Trading language', 'Trader dili')}</Check>
        <p className="muted" style={{ fontSize: 12.5 }}>{t('Values: 2–10 are worth 10× rank; red J/Q/K +110/+120/+130, black ones negative; ace per setting. Max spread 20. Missing your quote deadline costs 50.', 'Değerler: 2–10 değerin 10 katı; kırmızı J/Q/K +110/+120/+130, siyahlar negatif; as ayara göre. Maks. spread 20. Kotasyon süresini kaçırmak 50 puan.')}</p>
        <div><button className="btn primary lg" data-go="1" onClick={() => { savePrefs(gameId, p); setRun(1); }}>{t('Deal', 'Dağıt')}</button></div>
      </div>
    );
  }
  return <Game key={run} p={p} onDone={onFinish} onAgain={() => setRun((k) => k + 1)} onSetup={() => setRun(0)} />;
}

function Game({ p, onDone, onAgain, onSetup }: { p: Prefs; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const N = p.bots + 1; // player 0 = you
  const val = (c: Card) => mocValue(c, p.aceHighest);
  const deal = useMemo(() => {
    const d = shuffle(deck());
    const hands = Array.from({ length: N }, (_, i) => [d[2 * i], d[2 * i + 1]]);
    const centre = d.slice(2 * N, 2 * N + p.centre);
    return { hands, centre };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const avg = (p.aceHighest ? 2160 : 2200) / 52;
  const rounds = p.centre + 1;
  const [roundNo, setRoundNo] = useState(0);
  const [turnIdx, setTurnIdx] = useState(0);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [penalty, setPenalty] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const [phase, setPhase] = useState<'turn' | 'react' | 'quote' | 'done'>('turn');
  const [botQ, setBotQ] = useState<Quote | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [bid, setBid] = useState(''); const [ask, setAsk] = useState('');
  const [err, setErr] = useState('');
  const reported = useRef(false);
  const now = useNow(250, phase === 'react' || phase === 'quote');

  const revealed = deal.centre.slice(0, roundNo);
  const order: Turn[] = useMemo(() => Array.from({ length: N }, (_, k) => { const who = (roundNo + k) % N; return who === 0 ? { kind: 'you' } : { kind: 'bot', who }; }), [roundNo, N]);
  const pos = (who: number) => sum(trades.map((x) => (x.buyer === who ? 1 : x.seller === who ? -1 : 0)));
  const say = (s: string) => setLog((l) => [s, ...l].slice(0, 60));
  const name = (i: number) => (i === 0 ? t('You', 'Siz') : NAMES[i - 1]);

  /** A bot's fair value: own hand + revealed centre + other hands read from their latest quotes (noisy) + unknown centre. */
  const botEstimate = (who: number) => {
    let est = sum(deal.hands[who].map(val)) + sum(revealed.map(val)) + (p.centre - revealed.length) * avg;
    for (let j = 0; j < N; j++) {
      if (j === who) continue;
      const q = [...quotes].reverse().find((x) => x.by === j);
      if (q) {
        const rev = sum(deal.centre.slice(0, q.round).map(val));
        const unknownFromJ = 2 * (N - 1) + (p.centre - q.round);
        const read = (q.bid + q.ask) / 2 - rev - unknownFromJ * avg;
        est += clamp(read, -280, 280) * 0.7 + 2 * avg * 0.3 + gauss() * 8;
      } else est += 2 * avg;
    }
    return est;
  };

  // run the queue
  useEffect(() => {
    if (phase !== 'turn') return;
    if (turnIdx >= N) {
      // round over
      if (roundNo + 1 >= rounds) { setPhase('done'); return; }
      const c = deal.centre[roundNo];
      say(`🂠 ${t('Centre card', 'Orta kart')} ${roundNo + 1}: ${cardLabel(c)} (${signed(val(c))})`);
      setRoundNo(roundNo + 1); setTurnIdx(0);
      return;
    }
    const tr = order[turnIdx];
    if (tr.kind === 'you') {
      setPhase('quote'); setDeadline(Date.now() + p.quoteSec * 1000); setBid(''); setAsk(''); setErr('');
      return;
    }
    const id = setTimeout(() => {
      const who = tr.who;
      const est = botEstimate(who) - 4 * pos(who) + gauss() * 10;
      const spread = 2 * randInt(4, 10);
      const b = Math.round(est - spread / 2);
      const q: Quote = { by: who, bid: b, ask: b + spread, round: roundNo };
      setQuotes((qs) => [...qs, q]);
      say(p.lingo ? `${name(who)}: ${q.bid} at ${q.ask}` : `${name(who)}: ${t('bid', 'alış')} ${q.bid} / ${t('ask', 'satış')} ${q.ask}`);
      setBotQ(q); setPhase('react'); setDeadline(Date.now() + p.reactSec * 1000);
    }, 900);
    return () => clearTimeout(id);
  }, [phase, turnIdx, roundNo]); // eslint-disable-line react-hooks/exhaustive-deps

  const otherBotsHit = (q: Quote, newTrades: Trade[]) => {
    for (let j = 1; j < N; j++) {
      if (j === q.by) continue;
      const e = botEstimate(j);
      if (e > q.ask + 12 + Math.random() * 10) { newTrades.push({ buyer: j, seller: q.by, px: q.ask, round: roundNo, on: q.by }); say(`${name(j)} ${t('buys from', 'alıyor:')} ${name(q.by)} @ ${q.ask}`); }
      else if (e < q.bid - 12 - Math.random() * 10) { newTrades.push({ buyer: q.by, seller: j, px: q.bid, round: roundNo, on: q.by }); say(`${name(j)} ${t('sells to', 'satıyor:')} ${name(q.by)} @ ${q.bid}`); }
    }
  };

  const react = (act: 'buy' | 'sell' | 'pass') => {
    if (!botQ) return;
    const nt: Trade[] = [];
    if (act === 'buy') { nt.push({ buyer: 0, seller: botQ.by, px: botQ.ask, round: roundNo, on: botQ.by }); say(`${t('You buy', 'Siz alıyorsunuz')} @ ${botQ.ask}`); sfx.fill(); }
    if (act === 'sell') { nt.push({ buyer: botQ.by, seller: 0, px: botQ.bid, round: roundNo, on: botQ.by }); say(`${t('You sell', 'Siz satıyorsunuz')} @ ${botQ.bid}`); sfx.fill(); }
    otherBotsHit(botQ, nt);
    setTrades((x) => [...x, ...nt.map((tr) => (tr.buyer === 0 || tr.seller === 0 ? { ...tr, fair: myFair } : tr))]);
    setBotQ(null); setTurnIdx((k) => k + 1); setPhase('turn');
  };
  useEffect(() => { if (phase === 'react' && now >= deadline) react('pass'); if (phase === 'quote' && now >= deadline) missQuote(); }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  const missQuote = () => { setPenalty((x) => x + 50); say(t('You missed your quote: −50', 'Kotasyonu kaçırdınız: −50')); sfx.bad(); setTurnIdx((k) => k + 1); setPhase('turn'); };
  const postQuote = () => {
    const b = parseNum(bid), a = parseNum(ask);
    if (b === null || a === null || a <= b) { setErr(t('Ask must be above bid.', 'Satış alıştan yüksek olmalı.')); return; }
    if (a - b > 20) { setErr(t('Maximum spread is 20.', 'Maksimum spread 20.')); return; }
    const q: Quote = { by: 0, bid: b, ask: a, round: roundNo };
    setQuotes((qs) => [...qs, q]);
    say(p.lingo ? `${t('You', 'Siz')}: ${b} at ${a}` : `${t('You', 'Siz')}: ${t('bid', 'alış')} ${b} / ${t('ask', 'satış')} ${a}`);
    const nt: Trade[] = [];
    for (let j = 1; j < N; j++) {
      const e = botEstimate(j);
      if (e > a + 8 + Math.random() * 8) { nt.push({ buyer: j, seller: 0, px: a, round: roundNo, on: 0 }); say(`${name(j)} ${t('lifts your offer', 'satışınızı alıyor')} @ ${a}`); }
      else if (e < b - 8 - Math.random() * 8) { nt.push({ buyer: 0, seller: j, px: b, round: roundNo, on: 0 }); say(`${name(j)} ${t('hits your bid', 'alışınıza satıyor')} @ ${b}`); }
    }
    if (nt.length) sfx.fill();
    setTrades((x) => [...x, ...nt.map((tr) => (tr.buyer === 0 || tr.seller === 0 ? { ...tr, fair: myFair } : tr))]);
    setTurnIdx((k) => k + 1); setPhase('turn');
  };

  // ---- settlement ----
  const tableValue = sum(deal.hands.flat().map(val)) + sum(deal.centre.map(val));
  const myTrades = trades.filter((x) => x.buyer === 0 || x.seller === 0);
  const myPnl = sum(myTrades.map((x) => (x.buyer === 0 ? tableValue - x.px : x.px - tableValue))) - penalty;
  const myFair = sum(deal.hands[0].map(val)) + sum(revealed.map(val)) + (2 * p.bots + p.centre - revealed.length) * avg;
  useEffect(() => {
    if (phase === 'done' && !reported.current) {
      reported.current = true;
      onDone({ score: round(myPnl, 1), label: `${p.bots} bots · ${rounds} rounds · ace ${p.aceHighest ? 'highest' : 'lowest'}`, detail: `${myTrades.length} trades · position ${pos(0)} · table ${tableValue}` });
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'done') {
    return (
      <ResultScreen score={signed(myPnl)} scoreLabel={t('Your P&L against the table value', 'Masa değerine karşı K/Z\'niz')} onAgain={onAgain} onSetup={onSetup}
        tiles={[{ k: t('Table value', 'Masa değeri'), v: tableValue, cls: 'gold' }, { k: t('Trades', 'İşlem'), v: myTrades.length }, { k: t('Final position', 'Son pozisyon'), v: pos(0) }, { k: t('Penalties', 'Cezalar'), v: -penalty }]}>
        <div className="panel scroll-x">
          <div className="panel-h">{t('Hands', 'Eller')}</div>
          <table className="t"><thead><tr><th>{t('Player', 'Oyuncu')}</th><th>{t('Cards', 'Kartlar')}</th><th className="r">{t('Hand value', 'El değeri')}</th><th className="r">{t('Position', 'Pozisyon')}</th></tr></thead>
            <tbody>{deal.hands.map((h, i) => <tr key={i} className={i === 0 ? 'hl' : ''}><td>{name(i)}</td><td className="mono">{h.map(cardLabel).join(' ')}</td><td className="r mono">{sum(h.map(val))}</td><td className="r mono">{pos(i)}</td></tr>)}
              <tr><td>{t('Centre', 'Orta')}</td><td className="mono">{deal.centre.map(cardLabel).join(' ')}</td><td className="r mono">{sum(deal.centre.map(val))}</td><td /></tr></tbody></table>
        </div>
        <div className="panel scroll-x">
          <div className="panel-h">{t('Your trades', 'İşlemleriniz')}</div>
          <table className="t"><tbody>{myTrades.map((x, i) => { const pl = x.buyer === 0 ? tableValue - x.px : x.px - tableValue; return <tr key={i}><td>{t('R', 'T')}{x.round + 1}</td><td>{x.buyer === 0 ? t('Bought from', 'Alındı:') : t('Sold to', 'Satıldı:')} {name(x.buyer === 0 ? x.seller : x.buyer)}</td><td className="r mono">@ {x.px}</td><td className={`r mono ${pl >= 0 ? 'up' : 'down'}`}>{signed(pl)}</td></tr>; })}</tbody></table>
        </div>
        <TradeAnalysis d={1} rows={myTrades.map((x): TradeRow => ({ when: `R${x.round + 1}`, market: x.on === 0 ? t('your quote', 'sizin kotasyonunuz') : `${t('quote of', 'kotasyon:')} ${name(x.on)}`, side: x.buyer === 0 ? 'buy' : 'sell', qty: 1, px: x.px, fair: x.fair ?? NaN, settle: tableValue, ...(x.fair === undefined ? { edge: 0 } : {}),
          note: x.on === 0 ? ['A bot traded on your quote: it hit you because its own estimate disagreed with your price (adverse selection risk).', 'Bir bot kotasyonunuzdan işlem yaptı: kendi tahmini fiyatınızla çeliştiği için (ters seçim riski).'] : undefined }))} />
      </ResultScreen>
    );
  }

  return (
    <div className="grid2" style={{ alignItems: 'start' }}>
      <div className="col">
        <Tiles items={[{ k: t('Round', 'Tur'), v: `${roundNo + 1} / ${rounds}` }, { k: t('Your position', 'Pozisyonunuz'), v: pos(0) }, { k: t('Trades', 'İşlem'), v: myTrades.length }, { k: t('Deck average', 'Deste ortalaması'), v: fmt(avg, 2) }]} />
        <div className="felt col">
          <div className="row" style={{ justifyContent: 'space-between', color: '#cfe8dc', fontSize: 12 }}><span>{t('Centre', 'Orta')}</span><span>{t('Unknown cards', 'Bilinmeyen kart')}: {2 * p.bots + p.centre - revealed.length}</span></div>
          <div className="row">{deal.centre.map((c, i) => <PlayingCard key={i} card={i < roundNo ? c : undefined} back={i >= roundNo} small />)}</div>
          <div className="row" style={{ justifyContent: 'space-between', color: '#cfe8dc', fontSize: 12, marginTop: 8 }}><span>{t('Your hand', 'Eliniz')}</span><span className="mono">{sum(deal.hands[0].map(val))}</span></div>
          <div className="row">{deal.hands[0].map((c, i) => <PlayingCard key={i} card={c} />)}</div>
        </div>
        <details className="panel tight"><summary className="muted" style={{ cursor: 'pointer' }}>{t('Naive fair value (own hand + revealed + unknown × average)', 'Basit adil değer (el + açık kartlar + bilinmeyen × ortalama)')}</summary><div className="mono" style={{ marginTop: 6 }}>{fmt(myFair, 1)}</div></details>
      </div>
      <div className="col">
        {phase === 'react' && botQ && (
          <div className="panel col fade-in">
            <div className="panel-h"><span>{name(botQ.by)} {t('quotes', 'kotasyonu')}</span><Countdown endAt={deadline} now={now} warn={3} /></div>
            <div className="quote"><div className="bid"><div className="lab">{t('Bid', 'Alış')}</div><div className="px">{botQ.bid}</div></div><div className="ask"><div className="lab">{t('Ask', 'Satış')}</div><div className="px">{botQ.ask}</div></div></div>
            <div className="row"><button className="btn sell grow" onClick={() => react('sell')}>{t('Sell', 'Sat')} {botQ.bid}</button><button className="btn buy grow" onClick={() => react('buy')}>{t('Buy', 'Al')} {botQ.ask}</button><button className="btn" onClick={() => react('pass')}>{t('Pass', 'Pas')}</button></div>
          </div>
        )}
        {phase === 'quote' && (
          <div className="panel col fade-in">
            <div className="panel-h"><span>{t('Your turn to quote', 'Kotasyon sırası sizde')}</span><Countdown endAt={deadline} now={now} warn={5} /></div>
            <div className="row"><div className="grow"><label className="lbl">{t('Bid', 'Alış')}</label><NumBox value={bid} onChange={setBid} autoFocus /></div><div className="grow"><label className="lbl">{t('Ask', 'Satış')}</label><NumBox value={ask} onChange={setAsk} onEnter={postQuote} /></div></div>
            {err && <div className="down">{err}</div>}
            <button className="btn primary" onClick={postQuote}>{t('Post market', 'Piyasayı ilan et')}</button>
          </div>
        )}
        {phase === 'turn' && <div className="banner info">{t('Waiting for the next quote…', 'Sıradaki kotasyon bekleniyor…')}</div>}
        <div className="panel" style={{ maxHeight: 360, overflowY: 'auto' }}>
          <div className="panel-h">{t('Market log', 'Piyasa kaydı')}</div>
          {log.map((l, i) => <div key={i} className="mono" style={{ fontSize: 12.5, padding: '2px 0', opacity: i ? 0.8 : 1 }}>{l}</div>)}
        </div>
      </div>
    </div>
  );
}
