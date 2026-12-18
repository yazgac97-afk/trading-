/** @jsxImportSource ../mathjsx */
// Probability Betting: odds on dice / cards / coins events; bet only where the house pays more than fair,
// size with Kelly, and use Insurance / Boost to lock in risk-free profit.
import { useMemo, useRef, useState, useEffect } from 'react';
import type { GameProps } from '../catalog';
import { makeOffers, pnlDistribution, rollOutcome, type Offer, type Outcome } from '../lib/probevents';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { clamp, fmt, kelly, mean, pct, round, signed } from '../lib/util';
import { Die, Field, NumBox, PlayingCard, ResultScreen, Seg, Tiles } from '../ui/kit';
import type { Suit } from '../lib/cards';

interface Prefs { rounds: number; perCat: number; aceHigh: boolean; fixed: boolean }
interface RoundLog {
  offers: Offer[]; stakes: number[]; ins: { odds: number; stake: number }; boost: { odds: number; stake: number };
  outcome: Outcome; pnl: number; balBefore: number; arb: boolean; skipped: boolean;
}
const FIXED = 100;

export default function ProbBetting({ gameId, onFinish }: GameProps) {
  const t = useT();
  const [p, setP] = useState<Prefs>(() => loadPrefs(gameId, { rounds: 5, perCat: 2, aceHigh: true, fixed: false }));
  const [run, setRun] = useState(0);
  if (!run) {
    return (
      <div className="panel col" style={{ maxWidth: 720 }}>
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        <Field label={`${t('Rounds', 'Tur')}: ${p.rounds}`}><input type="range" min={3} max={10} value={p.rounds} onChange={(e) => setP({ ...p, rounds: +e.target.value })} style={{ width: '100%' }} /></Field>
        <Field label={t('Events per category', 'Kategori başına olay')}><Seg value={p.perCat} options={[1, 2, 3].map((n) => ({ v: n, label: String(n) }))} onChange={(v) => setP({ ...p, perCat: v })} /></Field>
        <Field label={t('Ace', 'As')}><Seg value={p.aceHigh} options={[{ v: true, label: t('High (14)', 'Yüksek (14)') }, { v: false, label: t('Low (1)', 'Düşük (1)') }]} onChange={(v) => setP({ ...p, aceHigh: v })} /></Field>
        <Field label={t('Bet size', 'Bahis miktarı')}><Seg value={p.fixed} options={[{ v: false, label: t('Variable (you size)', 'Değişken (siz belirlersiniz)') }, { v: true, label: t(`Fixed $${FIXED}`, `Sabit $${FIXED}`) }]} onChange={(v) => setP({ ...p, fixed: v })} /></Field>
        <p className="muted" style={{ fontSize: 12.5 }}>{t('Odds are net (X:1): a winning $10 bet at 3.00:1 pays $30 profit. Two dice, two cards from one deck (no replacement) and three coins are drawn each round.', 'Oranlar nettir (X:1): 3.00:1\'den kazanan $10 bahis $30 kâr öder. Her tur iki zar, aynı desteden iki kart (iadesiz) ve üç para atılır.')}</p>
        <div><button className="btn primary lg" data-go="1" onClick={() => { savePrefs(gameId, p); setRun(1); }}>{t('Start', 'Başla')}</button></div>
      </div>
    );
  }
  return <Game key={run} p={p} onDone={onFinish} onAgain={() => setRun((k) => k + 1)} onSetup={() => setRun(0)} />;
}

function Game({ p, onDone, onAgain, onSetup }: { p: Prefs; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const newRound = () => ({ offers: makeOffers(p.perCat, p.aceHigh), ins: round(0.8 + Math.random() * 1.7, 2), boost: round(0.5 + Math.random() * 1.0, 2) });
  const [cur, setCur] = useState(newRound);
  const [stakes, setStakes] = useState<string[]>(() => cur.offers.map(() => ''));
  const [ins, setIns] = useState(''); const [boost, setBoost] = useState('');
  const [balance, setBalance] = useState(1000);
  const [logs, setLogs] = useState<RoundLog[]>([]);
  const [reveal, setReveal] = useState<RoundLog | null>(null);
  const reported = useRef(false);
  const done = logs.length >= p.rounds && !reveal;

  const num = (s: string) => Math.max(0, Math.round(Number(s) || 0));
  const totalStake = (p.fixed ? stakes.filter((s) => s === '1').length * FIXED : stakes.reduce((a, s) => a + num(s), 0)) + num(ins) + num(boost);

  const submit = (skip: boolean) => {
    const st = skip ? cur.offers.map(() => 0) : stakes.map((s) => (p.fixed ? (s === '1' ? FIXED : 0) : num(s)));
    const insS = skip ? 0 : num(ins), boostS = skip ? 0 : num(boost);
    if (st.reduce((a, b) => a + b, 0) + insS + boostS > balance) return;
    const o = rollOutcome();
    const reg = cur.offers.reduce((s, of, i) => s + (st[i] ? (of.ev.test(o, p.aceHigh) ? st[i] * of.odds : -st[i]) : 0), 0);
    const insP = insS ? (reg < 0 ? insS * cur.ins : -insS) : 0;
    const boostP = boostS ? (reg > 0 ? boostS * cur.boost : -boostS) : 0;
    const pnl = round(reg + insP + boostP, 2);
    // arbitrage: every possible outcome of the regular bets ends with a profit once the specials are added
    let arb = false;
    if ((insS || boostS) && st.some((x) => x > 0)) {
      const dist = pnlDistribution(cur.offers.map((offer, i) => ({ offer, stake: st[i] })), p.aceHigh);
      arb = [...dist.keys()].every((v) => v + (insS ? (v < 0 ? insS * cur.ins : -insS) : 0) + (boostS ? (v > 0 ? boostS * cur.boost : -boostS) : 0) > 0);
    }
    const log: RoundLog = { offers: cur.offers, stakes: st, ins: { odds: cur.ins, stake: insS }, boost: { odds: cur.boost, stake: boostS }, outcome: o, pnl, balBefore: balance, arb, skipped: skip };
    pnl >= 0 ? sfx.good() : sfx.bad();
    setBalance((b) => round(b + pnl, 2));
    setReveal(log);
  };
  const next = () => {
    if (!reveal) return;
    setLogs((l) => [...l, reveal]); setReveal(null);
    const n = newRound(); setCur(n); setStakes(n.offers.map(() => '')); setIns(''); setBoost('');
  };

  // ---- scoring ----
  const review = useMemo(() => {
    let earned = 0, avail = 0; const effs: number[] = []; let fav = 0, favTaken = 0, arbs = 0;
    for (const r of logs) {
      if (r.arb) arbs++;
      r.offers.forEach((o, i) => {
        if (o.edge > 1e-9) { avail += o.edge * 10; fav++; }
        if (r.stakes[i] > 0) {
          earned += Math.abs(o.edge) < 1e-9 ? 0 : o.edge * 10;
          if (o.edge > 1e-9) {
            favTaken++;
            const k = kelly(o.p, o.odds) * r.balBefore;
            effs.push(k > 0 ? clamp(1 - Math.abs(r.stakes[i] - k) / k, 0, 1) : 0);
          }
        }
      });
    }
    const dq = avail > 0 ? clamp((earned / avail) * (p.fixed ? 10 : 7), 0, p.fixed ? 10 : 7) : 0;
    const sizing = p.fixed ? 0 : fav ? 3 * (effs.length ? mean(effs) : 0) * (favTaken / fav) : 0;
    const bonus = p.rounds >= 9 ? 1.5 : p.rounds >= 7 ? 1 : p.rounds >= 5 ? 0.5 : 0;
    const arbPts = p.fixed ? 0 : arbs * 0.5;
    return { dq, sizing, arbPts, bonus, skill: dq + sizing + arbPts + bonus, arbs };
  }, [logs, p]);
  const pnlTotal = round(balance - 1000, 2);

  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true;
      onDone({ score: round(review.skill * pnlTotal, 1), label: `${p.rounds} rounds · ${p.perCat}/cat · ace ${p.aceHigh ? 'high' : 'low'} · ${p.fixed ? 'fixed' : 'variable'}`, detail: `skill ${fmt(review.skill, 2)} · PnL ${signed(pnlTotal, 2)}`, extra: { skill: review.skill, pnl: pnlTotal } });
    }
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done) {
    return (
      <ResultScreen score={fmt(review.skill * pnlTotal, 1)} scoreLabel={t('Score = skill × PnL', 'Skor = beceri × K/Z')} onAgain={onAgain} onSetup={onSetup}
        tiles={[
          { k: t('Final balance', 'Son bakiye'), v: `$${fmt(balance, 2)}` }, { k: 'PnL', v: signed(pnlTotal, 2), cls: pnlTotal >= 0 ? 'up' : 'down' },
          { k: t('Skill', 'Beceri'), v: fmt(review.skill, 2) }, { k: t('Decision quality', 'Karar kalitesi'), v: `${fmt(review.dq, 2)} / ${p.fixed ? 10 : 7}` },
          ...(p.fixed ? [] : [{ k: t('Sizing (Kelly)', 'Boyutlama (Kelly)'), v: `${fmt(review.sizing, 2)} / 3` }, { k: t('Arbitrage rounds', 'Arbitraj turu'), v: `${review.arbs} (+${fmt(review.arbPts, 1)})` }]),
          { k: t('Round bonus', 'Tur bonusu'), v: `+${fmt(review.bonus, 1)}` },
        ]}>
        <div className="panel scroll-x">
          <div className="panel-h">{t('Game review: true odds and edges', 'Oyun incelemesi: gerçek oranlar ve avantajlar')}</div>
          <table className="t"><thead><tr><th>{t('Rd', 'Tur')}</th><th>{t('Event', 'Olay')}</th><th className="r">p</th><th className="r">{t('Fair', 'Adil')}</th><th className="r">{t('Offered', 'Teklif')}</th><th className="r">{t('Edge', 'Avantaj')}</th><th className="r">{t('Kelly $', 'Kelly $')}</th><th className="r">{t('You $', 'Siz $')}</th><th>{t('Hit', 'Oldu')}</th></tr></thead>
            <tbody>{logs.flatMap((r, ri) => r.offers.map((o, i) => {
              const k = Math.max(0, kelly(o.p, o.odds) * r.balBefore);
              const hit = o.ev.test(r.outcome, p.aceHigh);
              return (
                <tr key={`${ri}-${i}`}><td className="faint">{ri + 1}</td><td>{t(o.ev.en, o.ev.tr)}</td><td className="r mono">{fmt(o.p, 3)}</td><td className="r mono">{fmt(o.fair, 2)}</td><td className="r mono">{fmt(o.odds, 2)}</td>
                  <td className={`r mono ${o.edge > 1e-9 ? 'up' : o.edge < -1e-9 ? 'down' : 'faint'}`}>{Math.abs(o.edge) < 1e-9 ? '0%' : `${o.edge > 0 ? '+' : ''}${pct(o.edge)}`}</td>
                  <td className="r mono">{k > 0 ? fmt(k, 0) : '—'}</td><td className="r mono">{r.stakes[i] || '—'}</td><td>{hit ? '✓' : '✗'}</td></tr>
              );
            }))}</tbody></table>
        </div>
      </ResultScreen>
    );
  }

  const shown = reveal ?? null;
  const cats: ['dice' | 'cards' | 'coins', string, string][] = [['dice', 'Dice (2)', 'Zarlar (2)'], ['cards', 'Cards (2, one deck)', 'Kartlar (2, tek deste)'], ['coins', 'Coins (3)', 'Paralar (3)']];
  return (
    <div className="col">
      <Tiles items={[{ k: t('Round', 'Tur'), v: `${Math.min(logs.length + 1, p.rounds)} / ${p.rounds}` }, { k: t('Balance', 'Bakiye'), v: `$${fmt(balance, 2)}` }, { k: t('Staked now', 'Şu an yatırılan'), v: `$${fmt(totalStake)}`, cls: totalStake > balance ? 'down' : '' }]} />
      <div className="grid3">
        {cats.map(([cat, en, tr]) => (
          <div className="panel" key={cat}>
            <div className="panel-h">{t(en, tr)}</div>
            {cur.offers.map((o, i) => o.ev.cat !== cat ? null : (
              <div key={i} className="row" style={{ justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                <div style={{ flex: 1, minWidth: 140 }}>{t(o.ev.en, o.ev.tr)}<div className="mono gold">{fmt(o.odds, 2)} : 1</div>
                  {shown && <div className={o.ev.test(shown.outcome, p.aceHigh) ? 'up' : 'down'} style={{ fontSize: 12 }}>{o.ev.test(shown.outcome, p.aceHigh) ? t('happened', 'gerçekleşti') : t('did not happen', 'gerçekleşmedi')}{shown.stakes[i] ? ` · ${signed(o.ev.test(shown.outcome, p.aceHigh) ? shown.stakes[i] * o.odds : -shown.stakes[i], 2)}` : ''}</div>}
                </div>
                {!shown && (p.fixed
                  ? <button className={`btn sm ${stakes[i] === '1' ? 'sel' : ''}`} onClick={() => setStakes((s) => s.map((x, j) => (j === i ? (x === '1' ? '' : '1') : x)))}>{stakes[i] === '1' ? `$${FIXED} ✓` : t('Bet', 'Oyna')}</button>
                  : <div className="row" style={{ gap: 4 }}><button className="btn sm ghost" onClick={() => setStakes((s) => s.map((x, j) => (j === i ? String(Math.max(0, num(x) - 10)) : x)))}>−</button><NumBox value={stakes[i]} onChange={(v) => setStakes((s) => s.map((x, j) => (j === i ? v.replace(/[^0-9]/g, '') : x)))} width={70} placeholder="$" /><button className="btn sm ghost" onClick={() => setStakes((s) => s.map((x, j) => (j === i ? String(num(x) + 10) : x)))}>+</button></div>)}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-h">{t('Special bets', 'Özel bahisler')}</div>
        <div className="grid2">
          <div className="row" style={{ justifyContent: 'space-between' }}><div><b>{t('Insurance', 'Sigorta')}</b> <span className="mono gold">{fmt(cur.ins, 2)} : 1</span><div className="muted" style={{ fontSize: 12 }}>{t('Wins if your regular bets lose money overall', 'Normal bahisleriniz toplamda zarar ederse kazanır')}</div></div>{!shown && <NumBox value={ins} onChange={(v) => setIns(v.replace(/[^0-9]/g, ''))} width={90} placeholder="$" disabled={p.fixed} />}</div>
          <div className="row" style={{ justifyContent: 'space-between' }}><div><b>Boost</b> <span className="mono gold">{fmt(cur.boost, 2)} : 1</span><div className="muted" style={{ fontSize: 12 }}>{t('Wins if your regular bets make money overall', 'Normal bahisleriniz toplamda kâr ederse kazanır')}</div></div>{!shown && <NumBox value={boost} onChange={(v) => setBoost(v.replace(/[^0-9]/g, ''))} width={90} placeholder="$" disabled={p.fixed} />}</div>
        </div>
      </div>
      {shown ? (
        <div className="panel col fade-in">
          <div className="panel-h">{t('Result', 'Sonuç')}</div>
          <div className="felt row" style={{ gap: 18 }}>
            <div className="row"><Die v={shown.outcome.dice[0]} /><Die v={shown.outcome.dice[1]} /></div>
            <div className="row"><PlayingCard card={{ r: shown.outcome.cards[0], s: shown.outcome.cards[1] as Suit }} /><PlayingCard card={{ r: shown.outcome.cards[2], s: shown.outcome.cards[3] as Suit }} /></div>
            <div className="row" style={{ color: '#fff', fontSize: 22 }}>{shown.outcome.coins.map((c, i) => <span key={i} className="pill" style={{ fontSize: 14, color: '#fff', background: c ? '#9a7b16' : '#555' }}>{c ? t('H', 'T') : t('T', 'Y')}</span>)}</div>
          </div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>{t('Round P&L', 'Tur K/Z')}: <b className={`mono ${shown.pnl >= 0 ? 'up' : 'down'}`}>{signed(shown.pnl, 2)}</b> {shown.arb && <span className="pill acc">{t('arbitrage locked', 'arbitraj kilitlendi')} +0.5</span>}</span>
            <button className="btn primary" onClick={next} autoFocus>{logs.length + 1 < p.rounds ? t('Next round', 'Sonraki tur') : t('Game review', 'Oyun incelemesi')}</button>
          </div>
        </div>
      ) : (
        <div className="row">
          <button className="btn primary lg" disabled={totalStake > balance} onClick={() => submit(false)}>{t('Submit bets', 'Bahisleri gönder')}</button>
          <button className="btn lg" onClick={() => submit(true)}>{t('Skip round', 'Turu geç')}</button>
          {totalStake > balance && <span className="down">{t('Stakes exceed your balance.', 'Bahisler bakiyeyi aşıyor.')}</span>}
        </div>
      )}
    </div>
  );
}
