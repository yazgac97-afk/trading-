/** @jsxImportSource ../mathjsx */
// The Marble Olympics: a simulated marble football final. The main market settles at Orange total × Red total.
// After a goal the quote lags for a moment (snipe it); side bets arrive in batches, each live for 60 seconds.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { bracket, expectedGoals, makeSide, makeTeams, priceSide, type SideBet, type SideKind } from '../lib/marble';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { fmt, gauss, round, sample, signed, sum } from '../lib/util';
import { Field, ResultScreen, Seg, Tiles, useNow } from '../ui/kit';
import { TradeAnalysis, type TradeRow } from '../ui/trades';

interface Prefs { minutes: number }
interface Fill { side: 'buy' | 'sell'; px: number; size: number; minute: number; fair?: number }
interface SideTrade { bet: SideBet; side: 'buy' | 'sell'; px: number; fair?: number }
interface LiveSide { bet: SideBet; bid: number; ask: number; fair: number; until: number; done?: boolean }
const LAG_MS = 2000;

export default function Marble({ gameId, onFinish }: GameProps) {
  const t = useT();
  const [p, setP] = useState<Prefs>(() => loadPrefs(gameId, { minutes: 10 }));
  const [run, setRun] = useState(0);
  if (!run) {
    return (
      <div className="panel col" style={{ maxWidth: 720 }}>
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        <Field label={t('Match length (90 game minutes in…)', 'Maç süresi (90 oyun dakikası…)')}><Seg value={p.minutes} options={[5, 10, 20, 30].map((m) => ({ v: m, label: `${m} ${t('min', 'dk')}` }))} onChange={(v) => setP({ minutes: v })} /></Field>
        <p className="muted" style={{ fontSize: 12.5 }}>{t('Longer matches mean more shots per goal and more side bets. You can pause; trading is disabled while paused.', 'Uzun maçlarda gol başına daha çok şut ve daha çok yan bahis olur. Duraklatabilirsiniz; duraklatınca işlem kapanır.')}</p>
        <div><button className="btn primary lg" data-go="1" onClick={() => { savePrefs(gameId, p); setRun(1); }}>{t('See the bracket', 'Eşleşmeleri gör')}</button></div>
      </div>
    );
  }
  return <Game key={run} p={p} onDone={onFinish} onAgain={() => setRun((k) => k + 1)} onSetup={() => setRun(0)} />;
}

function Game({ p, onDone, onAgain, onSetup }: { p: Prefs; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const teams = useMemo(() => makeTeams(p.minutes), [p.minutes]);
  const br = useMemo(() => [bracket(teams[0]), bracket(teams[1])], [teams]);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const clock = useRef({ last: 0, min: 0 });
  const [minute, setMinute] = useState(0);
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [shots, setShots] = useState<[number, number]>([0, 0]);
  const scoreRef = useRef<[number, number]>([0, 0]); const shotsRef = useRef<[number, number]>([0, 0]);
  const [feed, setFeed] = useState<string[]>([]);
  const mmBias = useRef(gauss() * 0.04);
  const [quote, setQuote] = useState({ bid: 0, ask: 0, staleUntil: 0 });
  const [fills, setFills] = useState<Fill[]>([]);
  const [size, setSize] = useState(1);
  const [sides, setSides] = useState<LiveSide[]>([]);
  const [sideTrades, setSideTrades] = useState<SideTrade[]>([]);
  const nextBatch = useRef(8);
  const sid = useRef(0);
  const reported = useRef(false);
  const over = minute >= 90;
  const now = useNow(200, started && !over);
  const gpm = 90 / (p.minutes * 60); // game minutes per real second

  const fair = (sc: [number, number], m: number) => {
    const left = Math.max(0, 90 - m);
    return (sc[0] + expectedGoals(teams[0], left)) * (sc[1] + expectedGoals(teams[1], left));
  };
  const setFreshQuote = (sc: [number, number], m: number) => {
    const f = fair(sc, m) * (1 + mmBias.current * Math.max(0, (90 - m) / 90)) + gauss() * 0.25;
    setQuote({ bid: round(f - 0.5, 1), ask: round(f + 0.5, 1), staleUntil: 0 });
  };
  useEffect(() => { setFreshQuote([0, 0], 0); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // match engine: step in 0.1 game-minute slices
  useEffect(() => {
    if (!started || over) return;
    const id = setInterval(() => {
      const c = clock.current; const nowMs = Date.now();
      if (paused) { c.last = nowMs; return; }
      const target = Math.min(90, c.min + ((nowMs - c.last) / 1000) * gpm); c.last = nowMs;
      let sc: [number, number] = [...scoreRef.current] as [number, number]; const sh: [number, number] = [...shotsRef.current] as [number, number];
      let goal = false;
      while (c.min < target) {
        const dt = Math.min(0.1, target - c.min);
        for (const i of [0, 1] as const) {
          if (Math.random() < teams[i].rate * dt) { sh[i]++; if (Math.random() < teams[i].acc) { sc = (i === 0 ? [sc[0] + 1, sc[1]] : [sc[0], sc[1] + 1]) as [number, number]; goal = true; setFeed((f) => [`${Math.floor(c.min)}' ⚽ ${i === 0 ? t('ORANGE scores', 'TURUNCU gol') : t('RED scores', 'KIRMIZI gol')} (${sc[0]}–${sc[1]})`, ...f].slice(0, 30)); } }
        }
        c.min += dt;
      }
      scoreRef.current = sc; shotsRef.current = sh;
      setShots(sh); setScore(sc); setMinute(c.min);
      if (goal) { sfx.news(); setQuote((q) => ({ ...q, staleUntil: Date.now() + LAG_MS })); setTimeout(() => setFreshQuote(sc, clock.current.min), LAG_MS); }
      else if (Math.random() < 0.25) setQuote((q) => (Date.now() < q.staleUntil ? q : (() => { const f = fair(sc, c.min) * (1 + mmBias.current * Math.max(0, (90 - c.min) / 90)) + gauss() * 0.25; return { bid: round(f - 0.5, 1), ask: round(f + 0.5, 1), staleUntil: 0 }; })()));
      // side-bet batches
      if (c.min >= nextBatch.current && c.min < 85) {
        nextBatch.current = c.min + 12 + Math.random() * 8;
        const kinds = sample(['overA', 'overB', 'overTotal', 'sqA', 'diff', 'exactB'] as SideKind[], 2 + (p.minutes >= 20 ? 1 : 0));
        const left = 90 - c.min;
        const batch = kinds.map((k) => {
          const bet = makeSide(sid.current++, k, sc[0], sc[1], teams[0], teams[1], left);
          const fv = priceSide(bet, sc[0], sc[1], teams[0], teams[1], left);
          const mid = fv * (1 + (Math.random() - 0.5) * 0.16);
          const half = Math.max(0.1, fv * 0.02);
          return { bet, fair: fv, bid: round(mid - half, 2), ask: round(mid + half, 2), until: Date.now() + 60_000 };
        });
        setSides((s) => [...s, ...batch]);
        setFeed((f) => [`${Math.floor(c.min)}' 🎟 ${t('New side bets', 'Yeni yan bahisler')}`, ...f].slice(0, 30));
      }
    }, 200);
    return () => clearInterval(id);
  }, [started, paused, over]); // eslint-disable-line react-hooks/exhaustive-deps

  const tradeMain = (side: 'buy' | 'sell') => {
    if (!started || paused || over) return;
    setFills((f) => [...f, { side, px: side === 'buy' ? quote.ask : quote.bid, size, minute, fair: fair(score, minute) }]);
    sfx.fill();
  };
  const tradeSide = (i: number, side: 'buy' | 'sell') => {
    const s = sides[i]; if (!s || s.done || Date.now() > s.until || paused) return;
    setSideTrades((x) => [...x, { bet: s.bet, side, px: side === 'buy' ? s.ask : s.bid, fair: s.fair }]);
    setSides((x) => x.map((y, k) => (k === i ? { ...y, done: true } : y)));
    sfx.fill();
  };

  const finalV = score[0] * score[1];
  const mainPos = sum(fills.map((f) => (f.side === 'buy' ? f.size : -f.size)));
  const mainPnlAt = (v: number) => sum(fills.map((f) => (f.side === 'buy' ? (v - f.px) * f.size : (f.px - v) * f.size)));
  const sidePnl = (a: number, b: number) => sum(sideTrades.map((s) => (s.side === 'buy' ? s.bet.payout(a, b) - s.px : s.px - s.bet.payout(a, b))));
  const total = round(mainPnlAt(finalV) + sidePnl(score[0], score[1]), 2);
  useEffect(() => {
    if (over && !reported.current) { reported.current = true; onDone({ score: total, label: `${p.minutes} min`, detail: `${score[0]}×${score[1]} = ${finalV} · ${fills.length} main trades · ${sideTrades.length} side bets` }); }
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  if (over) {
    return (
      <ResultScreen score={signed(total, 2)} scoreLabel={t('Settled P&L (main market + side bets)', 'Uzlaşmış K/Z (ana piyasa + yan bahisler)')} onAgain={onAgain} onSetup={onSetup}
        tiles={[{ k: t('Final', 'Skor'), v: `${score[0]} × ${score[1]} = ${finalV}`, cls: 'gold' }, { k: t('Main P&L', 'Ana K/Z'), v: signed(mainPnlAt(finalV), 2) }, { k: t('Side-bet P&L', 'Yan bahis K/Z'), v: signed(sidePnl(score[0], score[1]), 2) }, { k: t('Hidden accuracies', 'Gizli isabetler'), v: `${fmt(teams[0].acc * 100, 1)}% / ${fmt(teams[1].acc * 100, 1)}%` }, { k: t('Shots', 'Şut'), v: `${shots[0]} / ${shots[1]}` }]}>
        <div className="panel scroll-x"><div className="panel-h">{t('Side bets', 'Yan bahisler')}</div>
          <table className="t"><tbody>{sideTrades.map((s, i) => { const pay = s.bet.payout(score[0], score[1]); const pl = s.side === 'buy' ? pay - s.px : s.px - pay; return <tr key={i}><td>{t(s.bet.en, s.bet.tr)}</td><td>{s.side === 'buy' ? t('bought', 'alındı') : t('sold', 'satıldı')} @ {s.px}</td><td className="r mono">{t('paid', 'ödedi')} {pay}</td><td className={`r mono ${pl >= 0 ? 'up' : 'down'}`}>{signed(pl, 2)}</td></tr>; })}</tbody></table>
        </div>
        <TradeAnalysis d={2} rows={[
          ...fills.map((f): TradeRow => ({ when: `${f.minute}'`, market: t('A × B', 'A × B'), side: f.side, qty: f.size, px: f.px, fair: f.fair ?? NaN, settle: finalV, ...(f.fair === undefined ? { edge: 0 } : {}) })),
          ...sideTrades.map((x): TradeRow => ({ when: t('side', 'yan'), market: t(x.bet.en, x.bet.tr), side: x.side, qty: 1, px: x.px, fair: x.fair ?? NaN, settle: x.bet.payout(score[0], score[1]) })),
        ]} />
      </ResultScreen>
    );
  }

  if (!started) {
    return (
      <div className="col" style={{ maxWidth: 820 }}>
        <div className="grid2">
          {[0, 1].map((i) => (
            <div key={i} className="panel">
              <div className="panel-h" style={{ color: i === 0 ? '#f0883e' : '#e5484d' }}>{i === 0 ? t('Orange', 'Turuncu') : t('Red', 'Kırmızı')} · {t('road to the final', 'finale giden yol')}</div>
              <table className="t"><thead><tr><th>{t('Round', 'Tur')}</th><th className="r">{t('Shots', 'Şut')}</th><th className="r">{t('Goals', 'Gol')}</th><th className="r">{t('Against', 'Yenen')}</th></tr></thead>
                <tbody>{br[i].map((m, k) => <tr key={k}><td>{m.opp}</td><td className="r mono">{m.shots}</td><td className="r mono">{m.goals}</td><td className="r mono">{m.oppGoals}</td></tr>)}</tbody></table>
            </div>
          ))}
        </div>
        <div className="panel col"><div>{t('Same accuracies and shot counts as in the final. Opening main market (Orange total × Red total):', 'Finalde de aynı isabet ve şut sayıları. Açılış ana piyasası (Turuncu toplam × Kırmızı toplam):')} <b className="mono">{quote.bid} – {quote.ask}</b></div>
          <div><button className="btn primary lg" data-go="1" onClick={() => { clock.current.last = Date.now(); setStarted(true); }}>{t('Kick off', 'Başlama vuruşu')}</button></div></div>
      </div>
    );
  }

  const stale = Date.now() < quote.staleUntil;
  const live = sides.filter((s) => now < s.until);
  return (
    <div className="col">
      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div style={{ textAlign: 'center' }}><div style={{ color: '#f0883e', fontWeight: 600 }}>{t('ORANGE', 'TURUNCU')}</div><div className="mono" style={{ fontSize: 40 }}>{score[0]}</div><div className="faint" style={{ fontSize: 12 }}>{shots[0]} {t('shots', 'şut')}</div></div>
          <div style={{ textAlign: 'center' }}><div className="mono gold" style={{ fontSize: 26 }}>{Math.floor(minute)}'</div><button className="btn sm ghost" onClick={() => setPaused(!paused)}>{paused ? t('Resume', 'Devam') : t('Pause', 'Duraklat')}</button></div>
          <div style={{ textAlign: 'center' }}><div style={{ color: '#e5484d', fontWeight: 600 }}>{t('RED', 'KIRMIZI')}</div><div className="mono" style={{ fontSize: 40 }}>{score[1]}</div><div className="faint" style={{ fontSize: 12 }}>{shots[1]} {t('shots', 'şut')}</div></div>
        </div>
      </div>
      <div className="grid2" style={{ alignItems: 'start' }}>
        <div className="panel col">
          <div className="panel-h"><span>{t('Main market: Orange × Red', 'Ana piyasa: Turuncu × Kırmızı')}</span>{stale && <span className="gold">{t('repricing…', 'yeniden fiyatlanıyor…')}</span>}</div>
          <div className="quote"><div className="bid"><div className="lab">{t('Bid', 'Alış')}</div><div className="px">{fmt(quote.bid, 1)}</div></div><div className="ask"><div className="lab">{t('Ask', 'Satış')}</div><div className="px">{fmt(quote.ask, 1)}</div></div></div>
          <div className="row"><span className="muted">{t('Size', 'Miktar')}</span><Seg value={size} options={[1, 5, 10].map((n) => ({ v: n, label: String(n) }))} onChange={setSize} /></div>
          <div className="row"><button className="btn sell lg grow" disabled={paused} onClick={() => tradeMain('sell')}>{t('Sell', 'Sat')} {fmt(quote.bid, 1)}</button><button className="btn buy lg grow" disabled={paused} onClick={() => tradeMain('buy')}>{t('Buy', 'Al')} {fmt(quote.ask, 1)}</button></div>
          <Tiles items={[{ k: t('Position', 'Pozisyon'), v: mainPos }, { k: t('If it ended now', 'Şimdi bitse'), v: signed(mainPnlAt(score[0] * score[1]), 1) }]} />
        </div>
        <div className="panel col">
          <div className="panel-h">{t('Side bets (60 s each, once)', 'Yan bahisler (60 sn, bir kez)')}</div>
          {!live.length && <div className="muted">{t('Next batch soon…', 'Sıradaki grup birazdan…')}</div>}
          {sides.map((s, i) => now >= s.until ? null : (
            <div key={s.bet.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><span>{t(s.bet.en, s.bet.tr)}</span><span className="mono faint">{Math.ceil((s.until - now) / 1000)}s</span></div>
              {s.done ? <div className="faint">{t('Traded', 'İşlem yapıldı')}</div> : <div className="row"><button className="btn sell sm grow" onClick={() => tradeSide(i, 'sell')}>{t('Sell', 'Sat')} {s.bid}</button><button className="btn buy sm grow" onClick={() => tradeSide(i, 'buy')}>{t('Buy', 'Al')} {s.ask}</button></div>}
            </div>
          ))}
        </div>
      </div>
      <div className="panel" style={{ maxHeight: 180, overflowY: 'auto' }}><div className="panel-h">{t('Match feed', 'Maç akışı')}</div>{feed.map((f, i) => <div key={i} className="mono" style={{ fontSize: 12.5 }}>{f}</div>)}</div>
    </div>
  );
}
