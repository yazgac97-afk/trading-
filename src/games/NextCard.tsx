/** @jsxImportSource ../mathjsx */
// Next Card Betting: count the cards, find the side with the edge, size with Kelly at even money (f* = 2P − 1).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { type Card, SUITS, rankVal, deck, cardLabel } from '../lib/cards';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { clamp, fmt, mean, pct, round, shuffle, signed } from '../lib/util';
import { Check, Countdown, Field, PlayingCard, ResultScreen, Seg, Tiles, useNow } from '../ui/kit';

interface Prefs { suits: number; aceHigh: boolean; timer: number; showOdds: boolean }
type BetKind = 'hl' | 'io' | 'ns';
interface Side { id: string; en: string; tr: string; win: (x: Card) => boolean }
interface Bet { cycle: number; kind: BetKind; sides: Side[]; probs: number[]; side: number | null; stakeFrac: number; stake: number; card?: Card; won?: boolean; bal: number }

export default function NextCard({ gameId, onFinish }: GameProps) {
  const t = useT();
  const [p, setP] = useState<Prefs>(() => loadPrefs(gameId, { suits: 4, aceHigh: true, timer: 0, showOdds: false }));
  const [run, setRun] = useState(0);
  if (!run) {
    return (
      <div className="panel col" style={{ maxWidth: 720 }}>
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        <Field label={t('Suits in the deck (13 cards each)', 'Destedeki renk grubu (her biri 13 kart)')}><Seg value={p.suits} options={[1, 2, 3, 4].map((n) => ({ v: n, label: `${n} · ${SUITS.slice(0, n).join('')}` }))} onChange={(v) => setP({ ...p, suits: v })} /></Field>
        <Field label={t('Ace', 'As')}><Seg value={p.aceHigh} options={[{ v: true, label: t('High', 'Yüksek') }, { v: false, label: t('Low', 'Düşük') }]} onChange={(v) => setP({ ...p, aceHigh: v })} /></Field>
        <Field label={t('Round timer', 'Tur süresi')}><Seg value={p.timer} options={[{ v: 0, label: t('Off', 'Kapalı') }, { v: 10, label: '10 s' }, { v: 15, label: '15 s' }, { v: 30, label: '30 s' }]} onChange={(v) => setP({ ...p, timer: v })} /></Field>
        <Check checked={p.showOdds} onChange={(b) => setP({ ...p, showOdds: b })}>{t('Show true probabilities (practice)', 'Gerçek olasılıkları göster (pratik)')}</Check>
        <p className="muted" style={{ fontSize: 12.5 }}>{t(`${4 * p.suits} cycles. Every bet pays even money. The deck is never reshuffled, and each cycle starts from the last card of the previous one.`, `${4 * p.suits} döngü. Her bahis eşit oranda öder. Deste hiç karılmaz; her döngü bir öncekinin son kartından başlar.`)}</p>
        <div><button className="btn primary lg" data-go="1" onClick={() => { savePrefs(gameId, p); setRun(1); }}>{t('Start', 'Başla')}</button></div>
      </div>
    );
  }
  return <Game key={run} p={p} onDone={onFinish} onAgain={() => setRun((k) => k + 1)} onSetup={() => setRun(0)} />;
}

function Game({ p, onDone, onAgain, onSetup }: { p: Prefs; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const v = (c: Card) => rankVal(c, p.aceHigh);
  const cycles = 4 * p.suits;
  const kinds: BetKind[] = p.suits >= 2 ? ['hl', 'io', 'ns'] : ['hl', 'io'];
  const [stack, setStack] = useState<Card[]>(() => shuffle(deck(p.suits)));
  const [table, setTable] = useState<Card[][]>(() => [[]]); // cards dealt per cycle (index 0 holds the first reference)
  const [ref, setRef] = useState<Card | null>(null);
  const [cycle, setCycle] = useState(0);
  const [step, setStep] = useState(0);
  const [balance, setBalance] = useState(1000);
  const [bets, setBets] = useState<Bet[]>([]);
  const [side, setSide] = useState<number | null>(null);
  const [frac, setFrac] = useState(0.1);
  const [last, setLast] = useState<Bet | null>(null);
  const [deadline, setDeadline] = useState(0);
  const reported = useRef(false);
  const done = cycle >= cycles;
  const now = useNow(250, p.timer > 0 && !done);

  // deal the very first reference card
  useEffect(() => {
    if (!ref) { const [c, ...rest] = stack; setRef(c); setStack(rest); setTable([[c]]); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cycleCards = table[cycle] ?? [];
  const seen = useMemo(() => new Set(table.flat().map(cardLabel)), [table]);
  const rem = stack; // unseen cards (order hidden from the player)
  void seen;

  const current = useMemo(() => {
    if (!ref || done) return null;
    const kind = kinds[step];
    let sides: Side[] = [];
    if (kind === 'hl') {
      const r = v(ref);
      sides = [
        { id: 'higher', en: `Higher than ${cardLabel(ref)}`, tr: `${cardLabel(ref)}'den yüksek`, win: (x) => v(x) > r },
        { id: 'lower', en: `Lower than ${cardLabel(ref)}`, tr: `${cardLabel(ref)}'den düşük`, win: (x) => v(x) < r },
        { id: 'same', en: 'Same rank', tr: 'Aynı değer', win: (x) => v(x) === r },
      ];
    } else if (kind === 'io') {
      const a = cycleCards[cycleCards.length - 1];
      const lo = Math.min(v(ref), v(a)), hi = Math.max(v(ref), v(a));
      sides = [
        { id: 'inside', en: `Inside ${lo}–${hi}`, tr: `${lo}–${hi} arası (içeride)`, win: (x) => v(x) > lo && v(x) < hi },
        { id: 'outside', en: `Outside ${lo}–${hi}`, tr: `${lo}–${hi} dışı`, win: (x) => v(x) < lo || v(x) > hi },
        { id: 'same', en: `Equals ${lo} or ${hi}`, tr: `${lo} veya ${hi}'e eşit`, win: (x) => v(x) === lo || v(x) === hi },
      ];
    } else {
      const suits = new Set([ref, ...cycleCards.slice(cycle === 0 ? 1 : 0)].map((c) => c.s));
      sides = [
        { id: 'new', en: 'A suit not seen this cycle', tr: 'Bu döngüde görülmemiş renk', win: (x) => !suits.has(x.s) },
        { id: 'seen', en: `A suit already seen (${[...suits].map((s) => SUITS[s]).join('')})`, tr: `Görülmüş renk (${[...suits].map((s) => SUITS[s]).join('')})`, win: (x) => suits.has(x.s) },
      ];
    }
    const probs = sides.map((s) => rem.filter(s.win).length / rem.length);
    const keep = sides.map((_, i) => i).filter((i) => sides[i].id !== 'same' || probs[i] > 0);
    return { kind, sides: keep.map((i) => sides[i]), probs: keep.map((i) => probs[i]) };
  }, [ref, cycle, step, rem, cycleCards, done]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (current && p.timer) setDeadline(Date.now() + p.timer * 1000); setSide(null); }, [current, p.timer]);
  useEffect(() => { if (p.timer && current && deadline && now >= deadline) place(true); }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  const place = (skip: boolean) => {
    if (!current || !ref) return;
    const sIdx = skip ? null : side;
    const stake = sIdx === null ? 0 : Math.floor(balance * clamp(frac, 0, 1));
    const [card, ...rest] = stack;
    const won = sIdx !== null ? current.sides[sIdx].win(card) : undefined;
    const bet: Bet = { cycle, kind: current.kind, sides: current.sides, probs: current.probs, side: sIdx, stakeFrac: sIdx === null ? 0 : frac, stake, card, won, bal: balance };
    if (sIdx !== null) { setBalance((b) => b + (won ? stake : -stake)); won ? sfx.good() : sfx.bad(); } else sfx.tick();
    setBets((b) => [...b, bet]); setLast(bet);
    setStack(rest);
    const nt = table.map((r) => r.slice()); (nt[cycle] ||= []).push(card);
    if (step + 1 >= kinds.length) {
      setRef(card); setStep(0); setCycle(cycle + 1); nt[cycle + 1] = [];
    } else setStep(step + 1);
    setTable(nt);
  };

  // ---- skill ----
  const skill = useMemo(() => {
    const ops = bets.filter((b) => Math.max(...b.probs) > 0.5 + 1e-9);
    const took = ops.filter((b) => b.side !== null && b.probs[b.side] > 0.5 + 1e-9);
    const effs = ops.map((b) => {
      if (b.side === null || b.probs[b.side] <= 0.5) return 0;
      const fs = 2 * b.probs[b.side] - 1;
      return clamp(1 - Math.abs(b.stakeFrac - fs) / fs, 0, 1);
    });
    const dq = ops.length ? (3 * took.length) / ops.length : 3;
    const sz = ops.length ? 7 * mean(effs) : 7;
    const bonus = p.suits - 1;
    return { dq, sz, bonus, total: dq + sz + bonus, ops: ops.length };
  }, [bets, p.suits]);

  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true;
      onDone({ score: round((balance * skill.total) / 10, 1), label: `${p.suits} suit(s) · ace ${p.aceHigh ? 'high' : 'low'}${p.showOdds ? ' · odds shown' : ''}`, detail: `balance ${fmt(balance)} · skill ${fmt(skill.total, 1)}` });
    }
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done) {
    return (
      <ResultScreen score={fmt((balance * skill.total) / 10, 1)} scoreLabel={t('Score = balance × skill ÷ 10', 'Skor = bakiye × beceri ÷ 10')} onAgain={onAgain} onSetup={onSetup}
        tiles={[{ k: t('Final balance', 'Son bakiye'), v: fmt(balance) }, { k: t('Skill', 'Beceri'), v: fmt(skill.total, 1) }, { k: t('Decision quality', 'Karar kalitesi'), v: `${fmt(skill.dq, 1)} / 3` }, { k: t('Sizing (Kelly)', 'Boyutlama (Kelly)'), v: `${fmt(skill.sz, 1)} / 7` }, { k: t('Cycle bonus', 'Döngü bonusu'), v: `+${skill.bonus}` }]}>
        <div className="panel scroll-x"><table className="t">
          <thead><tr><th>{t('Cycle', 'Döngü')}</th><th>{t('Bet', 'Bahis')}</th><th>{t('Best side', 'En iyi taraf')}</th><th className="r">P</th><th className="r">{t('Kelly', 'Kelly')}</th><th>{t('You', 'Siz')}</th><th className="r">{t('Stake', 'Miktar')}</th><th>{t('Card', 'Kart')}</th></tr></thead>
          <tbody>{bets.map((b, i) => { const bi = b.probs.indexOf(Math.max(...b.probs)); const P = b.probs[bi]; return (
            <tr key={i}><td className="faint">{b.cycle + 1}</td><td>{b.kind === 'hl' ? t('Higher/Lower', 'Yüksek/Düşük') : b.kind === 'io' ? t('Inside/Outside', 'İç/Dış') : t('New suit', 'Yeni renk')}</td>
              <td>{t(b.sides[bi].en, b.sides[bi].tr)}</td><td className="r mono">{pct(P)}</td><td className="r mono">{P > 0.5 ? pct(2 * P - 1) : '—'}</td>
              <td>{b.side === null ? t('skip', 'geç') : t(b.sides[b.side].en, b.sides[b.side].tr)}</td><td className="r mono">{b.side === null ? '—' : `${pct(b.stakeFrac)}`}</td>
              <td className={b.won === undefined ? '' : b.won ? 'up' : 'down'}>{b.card ? cardLabel(b.card) : ''}</td></tr>); })}</tbody>
        </table></div>
      </ResultScreen>
    );
  }

  const quick = [0.05, 0.1, 0.2, 0.25, 0.33, 0.5, 1];
  return (
    <div className="col">
      <Tiles items={[{ k: t('Cycle', 'Döngü'), v: `${cycle + 1} / ${cycles}` }, { k: t('Balance', 'Bakiye'), v: fmt(balance) }, { k: t('Cards left', 'Kalan kart'), v: stack.length }]} />
      <div className="felt">
        <div className="col" style={{ gap: 6 }}>
          {table.map((row, i) => row.length ? (
            <div key={i} className="row" style={{ gap: 6 }}><span className="mono" style={{ color: '#9fc9b4', width: 26, fontSize: 12 }}>{i + 1}</span>
              {(i > 0 ? [table[i - 1][table[i - 1].length - 1]] : []).map((c, k) => <div key={`r${k}`} style={{ opacity: 0.45 }}><PlayingCard card={c} small /></div>)}
              {row.map((c, k) => <PlayingCard key={k} card={c} small mark={last && last.card === c && last.won !== undefined ? (last.won ? 'win' : 'loss') : undefined} />)}
            </div>) : null)}
        </div>
      </div>
      {last && last.won !== undefined && <div className={`banner ${last.won ? 'good' : 'bad'}`}>{cardLabel(last.card!)} · {last.won ? t('won', 'kazandı') : t('lost', 'kaybetti')} {signed(last.won ? last.stake : -last.stake)}</div>}
      {current && (
        <div className="panel col">
          <div className="panel-h"><span>{current.kind === 'hl' ? t('Higher or lower?', 'Yüksek mi düşük mü?') : current.kind === 'io' ? t('Inside or outside?', 'İçeride mi dışarıda mı?') : t('New suit?', 'Yeni renk mi?')}</span>{p.timer > 0 && <Countdown endAt={deadline} now={now} warn={5} />}</div>
          <div className="row">{current.sides.map((s, i) => (
            <button key={s.id} className={`btn grow ${side === i ? 'sel' : ''}`} onClick={() => setSide(i)}>{t(s.en, s.tr)}{p.showOdds && <span className="mono faint"> · {pct(current.probs[i])}</span>}</button>
          ))}</div>
          <div className="row">
            <input type="range" min={0} max={100} value={Math.round(frac * 100)} onChange={(e) => setFrac(+e.target.value / 100)} style={{ flex: 1 }} />
            <span className="mono" style={{ width: 120, textAlign: 'right' }}>{Math.round(frac * 100)}% · {fmt(Math.floor(balance * frac))}</span>
          </div>
          <div className="row" style={{ gap: 4 }}>{quick.map((q) => <button key={q} className={`btn sm ${Math.abs(frac - q) < 1e-6 ? 'sel' : ''}`} onClick={() => setFrac(q)}>{Math.round(q * 100)}%</button>)}</div>
          <div className="row">
            <button className="btn primary lg grow" disabled={side === null || frac <= 0} onClick={() => place(false)}>{t('Lock in bet', 'Bahsi kilitle')}</button>
            <button className="btn lg" onClick={() => place(true)}>{t('Skip (no bet)', 'Geç (bahis yok)')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
