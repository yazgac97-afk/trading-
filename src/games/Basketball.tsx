/** @jsxImportSource ../mathjsx */
// Basketball Game: a simulated four-quarter game. Markets open on totals, team scores, quarter / half totals,
// the margin and the biggest lead; each stays open about two game minutes. One-unit trades, settle at the outcome.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { fairValue, GAME, newState, newTeams, QUARTER, settleTime, settleValue, step, clone, type MarketKind, type State } from '../lib/basketball';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { chance, fmt, gauss, pick, round, signed, sum } from '../lib/util';
import { Bar, Field, ResultScreen, Seg, Tiles, useNow } from '../ui/kit';
import { TradeAnalysis, type TradeRow } from '../ui/trades';

interface Prefs { mode: 'easy' | 'hard'; minutes: number }
interface Mkt { id: number; kind: MarketKind; q: number; bid: number; ask: number; fairAtOpen: number; openT: number; closeT: number; fair: number }
interface Pos { mkt: number; side: 'buy' | 'sell'; px: number; t: number; fair?: number }

const label = (m: { kind: MarketKind; q: number }, t: (a: string, b: string) => string) => ({
  total: t('Game total points', 'Maç toplam sayı'), lions: t('Lions final score', 'Lions son skor'), tigers: t('Tigers final score', 'Tigers son skor'),
  margin: t('Final margin (Lions − Tigers)', 'Son fark (Lions − Tigers)'), quarter: t(`Q${m.q + 1} total points`, `${m.q + 1}. çeyrek toplam`),
  half: t(`${m.q === 0 ? '1st' : '2nd'} half total`, `${m.q === 0 ? '1.' : '2.'} yarı toplam`), maxlead: t('Biggest lead in the game', 'Maçtaki en büyük fark'),
}[m.kind]);

export default function Basketball({ gameId, onFinish }: GameProps) {
  const t = useT();
  const [p, setP] = useState<Prefs>(() => loadPrefs(gameId, { mode: 'easy', minutes: 8 }));
  const [run, setRun] = useState(0);
  if (!run) {
    return (
      <div className="panel col" style={{ maxWidth: 720 }}>
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        <Field label={t('Mode', 'Mod')}><Seg value={p.mode} options={[{ v: 'easy', label: t('Easy: live P&L and expected values', 'Kolay: canlı K/Z ve beklenen değerler') }, { v: 'hard', label: t('Hard: hidden until the final whistle', 'Zor: maç sonuna kadar gizli') }]} onChange={(v) => setP({ ...p, mode: v })} /></Field>
        <Field label={t('Real-time length of the 40-minute game', '40 dakikalık maçın gerçek süresi')}><Seg value={p.minutes} options={[5, 8, 12].map((m) => ({ v: m, label: `${m} ${t('min', 'dk')}` }))} onChange={(v) => setP({ ...p, minutes: v })} /></Field>
        <div><button className="btn primary lg" data-go="1" onClick={() => { savePrefs(gameId, p); setRun(1); }}>{t('Tip off', 'Başlama atışı')}</button></div>
      </div>
    );
  }
  return <Game key={run} p={p} onDone={onFinish} onAgain={() => setRun((k) => k + 1)} onSetup={() => setRun(0)} />;
}

function Game({ p, onDone, onAgain, onSetup }: { p: Prefs; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const teams = useMemo(() => newTeams(), []);
  const speed = GAME / (p.minutes * 60); // game seconds per real second
  const [st, setSt] = useState<State>(() => newState());
  const [mkts, setMkts] = useState<Mkt[]>([]);
  const [pos, setPos] = useState<Pos[]>([]);
  const [feed, setFeed] = useState<string[]>([]);
  const [paused, setPaused] = useState(false);
  const clockRef = useRef({ last: Date.now(), gameT: 0 });
  const nextMktT = useRef(30);
  const mid = useRef(0);
  const reported = useRef(false);
  const over = st.t >= GAME;
  useNow(250, !over);

  // advance the simulation in real time
  useEffect(() => {
    if (over) return;
    const id = setInterval(() => {
      const c = clockRef.current; const nowMs = Date.now();
      if (paused) { c.last = nowMs; return; }
      c.gameT += ((nowMs - c.last) / 1000) * speed; c.last = nowMs;
      setSt((prev) => {
        if (prev.t >= c.gameT) return prev;
        const s = clone(prev);
        const ev: string[] = [];
        while (s.t < c.gameT && s.t < GAME) { step(s, teams); if (s.lastEvent && /\+/.test(s.lastEvent)) ev.push(s.lastEvent); }
        if (ev.length) setFeed((f) => [...ev.reverse().map((e) => `${clockText(s.t)} ${e}`), ...f].slice(0, 40));
        return s;
      });
    }, 200);
    return () => clearInterval(id);
  }, [paused, over]); // eslint-disable-line react-hooks/exhaustive-deps

  // open / close / re-price markets
  useEffect(() => {
    setMkts((ms) => {
      let changed = false;
      let out = ms.map((m) => {
        if (st.t >= m.closeT) return m;
        if (Math.random() < 0.15) { changed = true; return { ...m, fair: fairValue(m.kind, st, teams, m.q, 120) }; }
        return m;
      });
      const open = out.filter((m) => st.t < m.closeT).length;
      if (!over && st.t >= nextMktT.current && open < 4 && st.t < GAME - 60) {
        nextMktT.current = st.t + 40 + Math.random() * 60;
        const q = Math.min(3, Math.floor(st.t / QUARTER));
        const cands: { kind: MarketKind; q: number }[] = [{ kind: 'total', q: 0 }, { kind: 'lions', q: 0 }, { kind: 'tigers', q: 0 }, { kind: 'margin', q: 0 }, { kind: 'maxlead', q: 0 }];
        if (st.t < (q + 1) * QUARTER - 150) cands.push({ kind: 'quarter', q });
        const h = st.t < 2 * QUARTER ? 0 : 1; if (st.t < (2 * h + 2) * QUARTER - 200) cands.push({ kind: 'half', q: h });
        const c = pick(cands.filter((x) => !out.some((m) => st.t < m.closeT && m.kind === x.kind && m.q === x.q)));
        if (c) {
          const fair = fairValue(c.kind, st, teams, c.q, 300);
          const sd = c.kind === 'quarter' ? 3 : c.kind === 'half' ? 4 : 5;
          const m0 = fair + gauss() * sd * (chance(0.25) ? 0.2 : 1);
          const half = c.kind === 'margin' || c.kind === 'maxlead' ? 0.5 : 1;
          const closeT = Math.min(settleTime(c.kind, c.q) - 10, st.t + 120);
          out = [...out, { id: mid.current++, kind: c.kind, q: c.q, bid: round(m0 - half, 1), ask: round(m0 + half, 1), fairAtOpen: fair, openT: st.t, closeT, fair }];
          changed = true;
        }
      }
      return changed ? out : ms;
    });
  }, [Math.floor(st.t / 5)]); // eslint-disable-line react-hooks/exhaustive-deps

  const trade = (m: Mkt, side: 'buy' | 'sell') => {
    if (st.t >= m.closeT || over) return;
    setPos((x) => [...x, { mkt: m.id, side, px: side === 'buy' ? m.ask : m.bid, t: st.t, fair: m.fair }]);
    sfx.fill();
  };

  const settled = (m: Mkt) => st.t >= settleTime(m.kind, m.q);
  const valueOf = (m: Mkt) => (settled(m) ? settleValue(m.kind, st, m.q) : m.fair);
  const pnlOf = (x: Pos) => { const m = mkts.find((y) => y.id === x.mkt)!; const v = valueOf(m); return x.side === 'buy' ? v - x.px : x.px - v; };
  const total = round(sum(pos.map(pnlOf)), 2);

  useEffect(() => {
    if (over && !reported.current) {
      reported.current = true;
      onDone({ score: total, label: `${p.mode} · ${p.minutes} min`, detail: `${pos.length} trades · ${st.score[0]}–${st.score[1]}` });
    }
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  if (over) {
    return (
      <ResultScreen score={signed(total, 1)} scoreLabel={t('Combined P&L across all markets', 'Tüm piyasalarda toplam K/Z')} onAgain={onAgain} onSetup={onSetup}
        tiles={[{ k: t('Final', 'Skor'), v: `${st.score[0]} – ${st.score[1]}` }, { k: t('Trades', 'İşlem'), v: pos.length }, { k: t('Biggest lead', 'En büyük fark'), v: st.maxLead }]}>
        <div className="panel scroll-x"><table className="t">
          <thead><tr><th>{t('Market', 'Piyasa')}</th><th className="r">{t('Quote', 'Kotasyon')}</th><th className="r">{t('Fair at open', 'Açılış adil')}</th><th className="r">{t('Settled', 'Uzlaşma')}</th><th>{t('Your trades', 'İşlemleriniz')}</th><th className="r">P&L</th></tr></thead>
          <tbody>{mkts.map((m) => { const ps = pos.filter((x) => x.mkt === m.id); const pl = sum(ps.map(pnlOf)); return (
            <tr key={m.id}><td>{label(m, t)}</td><td className="r mono">{m.bid}–{m.ask}</td><td className="r mono">{fmt(m.fairAtOpen, 1)}</td><td className="r mono">{settleValue(m.kind, st, m.q)}</td><td className="mono">{ps.map((x) => `${x.side === 'buy' ? 'B' : 'S'}@${x.px}`).join(' ') || '—'}</td><td className={`r mono ${pl >= 0 ? 'up' : 'down'}`}>{ps.length ? signed(pl, 1) : '—'}</td></tr>); })}</tbody>
        </table></div>
        <TradeAnalysis d={1} rows={pos.map((x): TradeRow => { const m = mkts.find((y) => y.id === x.mkt)!; return { when: `${Math.floor(x.t / 60)}:${String(Math.floor(x.t % 60)).padStart(2, '0')}`, market: label(m, t), side: x.side, qty: 1, px: x.px, fair: x.fair ?? m.fairAtOpen, settle: valueOf(m) }; })} />
      </ResultScreen>
    );
  }

  const q = Math.min(3, Math.floor(st.t / QUARTER));
  const possShare = st.poss[0] + st.poss[1] ? st.poss[0] / (st.poss[0] + st.poss[1]) : 0.5;
  const open = mkts.filter((m) => st.t < m.closeT);
  const easy = p.mode === 'easy';
  return (
    <div className="col">
      <div className="panel">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div style={{ textAlign: 'center', minWidth: 110 }}><div className="muted">LIONS</div><div className="mono" style={{ fontSize: 40, fontWeight: 600 }}>{st.score[0]}</div></div>
          <div style={{ textAlign: 'center' }}><div className="mono gold" style={{ fontSize: 22 }}>Q{q + 1} · {clockText(st.t)}</div><button className="btn sm ghost" onClick={() => setPaused(!paused)}>{paused ? t('Resume', 'Devam') : t('Pause', 'Duraklat')}</button></div>
          <div style={{ textAlign: 'center', minWidth: 110 }}><div className="muted">TIGERS</div><div className="mono" style={{ fontSize: 40, fontWeight: 600 }}>{st.score[1]}</div></div>
        </div>
        <div className="grid3" style={{ marginTop: 8 }}>
          <div><div className="muted" style={{ fontSize: 11 }}>{t('Lions fitness', 'Lions kondisyon')} {Math.round(st.fit[0])}</div><Bar frac={st.fit[0] / 100} /></div>
          <div><div className="muted" style={{ fontSize: 11 }}>{t('Possession share Lions', 'Lions top payı')} {Math.round(possShare * 100)}%</div><Bar frac={possShare} /></div>
          <div><div className="muted" style={{ fontSize: 11 }}>{t('Tigers fitness', 'Tigers kondisyon')} {Math.round(st.fit[1])}</div><Bar frac={st.fit[1] / 100} /></div>
        </div>
        <div className="faint mono" style={{ fontSize: 11.5, marginTop: 6 }}>{t('Quarters', 'Çeyrekler')}: {st.qScore.slice(0, q + 1).map((x, i) => `Q${i + 1} ${x[0]}-${x[1]}`).join(' · ')}</div>
      </div>
      <div className="grid2" style={{ alignItems: 'start' }}>
        <div className="panel">
          <div className="panel-h"><span>{t('Open markets', 'Açık piyasalar')}</span>{easy && <span className={total >= 0 ? 'up' : 'down'}>P&L {signed(total, 1)}</span>}</div>
          {!open.length && <div className="muted">{t('Next market opening soon…', 'Sıradaki piyasa birazdan…')}</div>}
          {open.map((m) => { const ps = pos.filter((x) => x.mkt === m.id); const net = sum(ps.map((x) => (x.side === 'buy' ? 1 : -1))); return (
            <div key={m.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><b>{label(m, t)}</b><span className="faint mono" style={{ fontSize: 11 }}>{t('closes', 'kapanış')} {clockText(m.closeT)}</span></div>
              <div className="row" style={{ marginTop: 4 }}>
                <button className="btn sell sm grow" onClick={() => trade(m, 'sell')}>{t('Sell', 'Sat')} {m.bid}</button>
                <button className="btn buy sm grow" onClick={() => trade(m, 'buy')}>{t('Buy', 'Al')} {m.ask}</button>
                <span className="mono" style={{ width: 70, textAlign: 'right' }}>{net > 0 ? `+${net}` : net}</span>
              </div>
              {easy && ps.length > 0 && <div className="faint" style={{ fontSize: 12 }}>EV {fmt(m.fair, 1)} · P&L {signed(sum(ps.map(pnlOf)), 1)}</div>}
            </div>); })}
          {pos.length > 0 && <div className="faint" style={{ fontSize: 12, marginTop: 6 }}>{t('Positions in closed markets stay on the book until they settle.', 'Kapanan piyasalardaki pozisyonlar uzlaşmaya kadar defterde kalır.')}</div>}
        </div>
        <div className="panel" style={{ maxHeight: 340, overflowY: 'auto' }}>
          <div className="panel-h">{t('Play-by-play', 'Maç akışı')}</div>
          {feed.map((f, i) => <div key={i} className="mono" style={{ fontSize: 12.5 }}>{f}</div>)}
        </div>
      </div>
    </div>
  );
}

function clockText(t: number) {
  const inQ = t >= GAME ? QUARTER : t % QUARTER;
  const left = QUARTER - inQ;
  return `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
}
