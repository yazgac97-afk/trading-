/** @jsxImportSource ../mathjsx */
// Make Me a Market – Facts & Guesstimates: 95% interval, then several two-sided markets with a shrinking
// maximum spread while an interviewer (who knows the answer) trades against you; technical questions on
// position, P&L and break-even; a news headline can move the settlement value mid-game.
import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { pickFresh } from '../lib/fresh';
import { BANK, BANK_CATS, CAT_TR, compact, safeHtml, type Scenario } from '../lib/bank';
import { loadPrefs, savePrefs, useLang, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { chance, fmt, fmtAuto, parseNum, pick, round, sum } from '../lib/util';
import { Check, Field, NumBox, ResultScreen, Seg, Tiles } from '../ui/kit';
import { ModeNote } from '../ui/train';
import { TradeAnalysis, type TradeRow } from '../ui/trades';

type SpreadMode = 'bank' | 5 | 10 | 20;
interface Prefs { kind: 'both' | 'f' | 'g'; cat: string; spread: SpreadMode; rounds: number; lingo: boolean; tech: boolean; news: boolean }
interface Trade { round: number; side: 'buy' | 'sell'; px: number; size: number } // side from YOUR point of view
interface Msg { who: 'them' | 'you' | 'sys'; text: string; tone?: 'good' | 'bad' }
type Tech = { kind: 'pos' | 'pnl' | 'be'; q: string; ans: number; at?: number };

const position = (tr: Trade[]) => sum(tr.map((x) => (x.side === 'buy' ? x.size : -x.size)));
const pnlAt = (tr: Trade[], v: number) => sum(tr.map((x) => (x.side === 'buy' ? (v - x.px) * x.size : (x.px - v) * x.size)));
/** Price at which the whole book breaks even (P&L = 0). */
const breakEven = (tr: Trade[]) => { const p = position(tr); if (p === 0) return NaN; return sum(tr.map((x) => (x.side === 'buy' ? x.px * x.size : -x.px * x.size))) / p; };
const nice = (x: number) => { if (x === 0) return 0; const m = 10 ** (Math.floor(Math.log10(Math.abs(x))) - 2); return Math.round(x / m) * m; };

export default function MakeMarket({ gameId, onFinish }: GameProps) {
  const t = useT();
  const lang = useLang();
  const [p, setP] = useState<Prefs>(() => loadPrefs(gameId, { kind: 'both', cat: 'all', spread: 'bank', rounds: 4, lingo: false, tech: true, news: true } as Prefs));
  const [sc, setSc] = useState<Scenario | null>(null);
  const [runKey, setRunKey] = useState(0);
  const pool = BANK.filter((x) => (p.kind === 'both' || x.k === p.kind) && (p.cat === 'all' || x.c === p.cat));
  const start = () => { savePrefs(gameId, p); setSc(pickFresh('mmm', pool, (x) => String(x.id))); setRunKey((k) => k + 1); };
  if (!sc) {
    return (
      <div className="col" style={{ maxWidth: 780 }}><ModeNote />
      <div className="panel col">
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        <Field label={t('Scenario type', 'Senaryo tipi')}><Seg value={p.kind} options={[{ v: 'both', label: t('Mixed', 'Karışık') }, { v: 'f', label: t('Facts', 'Bilgi') }, { v: 'g', label: t('Guesstimates', 'Tahmin') }]} onChange={(v) => setP({ ...p, kind: v })} /></Field>
        <Field label={t('Category', 'Kategori')}>
          <select className="field" value={p.cat} onChange={(e) => setP({ ...p, cat: e.target.value })}>
            <option value="all">{t('All categories', 'Tüm kategoriler')} ({BANK.length})</option>
            {BANK_CATS.map((c) => <option key={c} value={c}>{lang === 'tr' ? CAT_TR[c] ?? c : c} ({BANK.filter((x) => x.c === c).length})</option>)}
          </select>
        </Field>
        <Field label={t('Final maximum spread', 'Son maksimum spread')}>
          <Seg value={p.spread} options={[{ v: 'bank', label: t('Predefined', 'Hazır') }, { v: 5, label: '5%' }, { v: 10, label: '10%' }, { v: 20, label: '20%' }]} onChange={(v) => setP({ ...p, spread: v })} />
        </Field>
        <Field label={t('Market rounds', 'Piyasa turu')}><Seg value={p.rounds} options={[3, 4, 5, 6].map((n) => ({ v: n, label: String(n) }))} onChange={(v) => setP({ ...p, rounds: v })} /></Field>
        <div className="row">
          <Check checked={p.tech} onChange={(b) => setP({ ...p, tech: b })}>{t('Technical questions', 'Teknik sorular')}</Check>
          <Check checked={p.news} onChange={(b) => setP({ ...p, news: b })}>{t('News event', 'Haber olayı')}</Check>
          <Check checked={p.lingo} onChange={(b) => setP({ ...p, lingo: b })}>{t('Trader language', 'Trader dili')}</Check>
        </div>
        <p className="muted" style={{ fontSize: 12.5 }}>{t('Scenarios and explanations are in English. The maximum spread halves every round until it reaches the final width.', 'Senaryolar ve açıklamalar İngilizce. Maksimum spread her turda yarıya iner ve son genişliğe ulaşır.')}</p>
        <div><button className="btn primary lg" data-go="1" onClick={start}>{t('New scenario', 'Yeni senaryo')}</button></div>
      </div></div>
    );
  }
  return <Game key={runKey} sc={sc} p={p} onDone={onFinish} onAgain={start} onSetup={() => setSc(null)} />;
}

function Game({ sc, p, onDone, onAgain, onSetup }: { sc: Scenario; p: Prefs; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const [phase, setPhase] = useState<'ci' | 'quote' | 'sure' | 'tech' | 'done'>('ci');
  const [msgs, setMsgs] = useState<Msg[]>([{ who: 'them', text: sc.q }, { who: 'them', text: t('First, give me a 95% confidence interval.', 'Önce bana %95 güven aralığı ver.') }]);
  const [lo, setLo] = useState(''); const [hi, setHi] = useState('');
  const [ci, setCi] = useState<[number, number] | null>(null);
  const [round_, setRound] = useState(0);
  const [bid, setBid] = useState(''); const [ask, setAsk] = useState(''); const [size, setSize] = useState('1');
  const [trades, setTrades] = useState<Trade[]>([]);
  const [value, setValue] = useState(sc.a);
  const [newsShown, setNewsShown] = useState<null | { text: string; up: boolean }>(null);
  const [tech, setTech] = useState<Tech | null>(null);
  const [techAns, setTechAns] = useState('');
  const [pts, setPts] = useState({ ci: 0, tech: 0, sure: 0, techN: 0, techOk: 0, intimidated: 0 });
  const [sureAsked, setSureAsked] = useState(0);
  const pending = useRef<{ b: number; a: number; s: number } | null>(null);
  const reported = useRef(false);
  const logEnd = useRef<HTMLDivElement>(null);
  useEffect(() => { logEnd.current?.scrollIntoView({ block: 'nearest' }); }, [msgs]);

  const say = (m: Msg | Msg[]) => setMsgs((x) => [...x, ...(Array.isArray(m) ? m : [m])]);
  const finalSpread = () => (p.spread === 'bank' ? sc.s : ((p.spread as number) / 100) * (ci ? Math.sqrt(Math.max(ci[0], 1e-9) * ci[1]) : sc.a));
  const maxSpread = (k: number) => { const f = finalSpread(); return nice(f * 2 ** (p.rounds - 1 - k)) || f; };
  const fmtPx = (x: number) => fmtAuto(x, 4);

  const submitCI = () => {
    const a = parseNum(lo), b = parseNum(hi);
    if (a === null || b === null || !(b > a)) { say({ who: 'sys', text: t('Enter a low and a high, low < high.', 'Alt ve üst değer girin, alt < üst.'), tone: 'bad' }); return; }
    setCi([a, b]);
    const inside = a <= sc.a && sc.a <= b;
    setPts((x) => ({ ...x, ci: inside ? 20 : -20 }));
    say([{ who: 'you', text: `${t('95% interval', '%95 aralık')}: ${fmtPx(a)} – ${fmtPx(b)}` }, { who: 'them', text: t(`OK. Now make me a market. Maximum spread ${fmtPx(maxSpreadFor(a, b, 0))}.`, `Tamam. Şimdi bana piyasa ver. Maksimum spread ${fmtPx(maxSpreadFor(a, b, 0))}.`) }]);
    setPhase('quote');
  };
  // first round needs the interval before state updates land
  const maxSpreadFor = (a: number, b: number, k: number) => { const f = p.spread === 'bank' ? sc.s : ((p.spread as number) / 100) * Math.sqrt(Math.max(a, 1e-9) * b); return nice(f * 2 ** (p.rounds - 1 - k)) || f; };

  const submitQuote = () => {
    const b = parseNum(bid), a = parseNum(ask), s = Math.max(1, Math.min(10, Math.round(parseNum(size) ?? 1)));
    if (b === null || a === null || !(a > b)) { say({ who: 'sys', text: t('Bid must be below ask.', 'Alış fiyatı satıştan düşük olmalı.'), tone: 'bad' }); return; }
    if (a - b > maxSpread(round_) * 1.0000001) { say({ who: 'sys', text: t(`Too wide: the maximum spread this round is ${fmtPx(maxSpread(round_))}.`, `Çok geniş: bu turda maksimum spread ${fmtPx(maxSpread(round_))}.`), tone: 'bad' }); return; }
    say({ who: 'you', text: p.lingo ? `${fmtPx(b)} at ${fmtPx(a)}, ${s} up` : `${t('Bid', 'Alış')} ${fmtPx(b)} / ${t('Ask', 'Satış')} ${fmtPx(a)} · ${t('size', 'miktar')} ${s}` });
    pending.current = { b, a, s };
    if (sureAsked < 2 && chance(0.3)) {
      setSureAsked((k) => k + 1);
      say({ who: 'them', text: p.lingo ? t('You sure about that? Want to change it?', 'Emin misin? Değiştirmek ister misin?') : t('Are you sure about this market?', 'Bu piyasadan emin misin?') });
      setPhase('sure');
      return;
    }
    execute();
  };

  const answerSure = (yes: boolean) => {
    const q = pending.current!;
    const inside = q.b <= value && value <= q.a;
    let d = 0;
    if (inside) d = yes ? 10 : -10; else d = yes ? 0 : 5;
    setPts((x) => ({ ...x, sure: x.sure + d, intimidated: x.intimidated + (inside && !yes ? 1 : 0) }));
    say({ who: 'you', text: yes ? t('Yes.', 'Evet.') : t('No, let me adjust.', 'Hayır, düzelteyim.') });
    if (yes) execute();
    else { setPhase('quote'); say({ who: 'them', text: t('Go ahead.', 'Buyrun.') }); }
  };

  const execute = () => {
    const { b, a, s } = pending.current!;
    let side: 'buy' | 'sell' | null = null; // YOUR side
    if (value > a) side = 'sell';           // they lift your offer
    else if (value < b) side = 'buy';       // they hit your bid
    else if (chance(0.5)) side = chance(0.5) ? 'sell' : 'buy';
    let newTrades = trades;
    if (side) {
      const px = side === 'sell' ? a : b;
      newTrades = [...trades, { round: round_, side, px, size: s }];
      setTrades(newTrades);
      sfx.fill();
      say({ who: 'them', text: side === 'sell'
        ? (p.lingo ? t(`Mine at ${fmtPx(a)}, ${s}.`, `${fmtPx(a)}'dan benim, ${s}.`) : t(`I buy ${s} from you at ${fmtPx(a)}.`, `${fmtPx(a)}'dan senden ${s} alıyorum.`))
        : (p.lingo ? t(`Yours at ${fmtPx(b)}, ${s}.`, `${fmtPx(b)}'dan senin, ${s}.`) : t(`I sell ${s} to you at ${fmtPx(b)}.`, `${fmtPx(b)}'dan sana ${s} satıyorum.`)) });
    } else {
      say({ who: 'them', text: p.lingo ? t('Nothing there for me.', 'Bana uyan bir şey yok.') : t('I do not trade on that market.', 'Bu piyasada işlem yapmıyorum.') });
    }
    // technical question
    if (p.tech && newTrades.length > 0 && chance(0.85)) {
      const pos = position(newTrades);
      const kinds: Tech['kind'][] = ['pos', 'pnl', ...(pos !== 0 ? (['be'] as const) : [])];
      const k = pick(kinds);
      if (k === 'pos') setTech({ kind: k, q: t('What is your position now? (long +, short −)', 'Pozisyonunuz şu an ne? (uzun +, kısa −)'), ans: pos });
      else if (k === 'pnl') {
        const last = pending.current!; const step = Math.max((last.a - last.b), maxSpread(round_) / 2);
        const at = nice((last.a + last.b) / 2 + pick([-3, -2, -1, 1, 2, 3]) * step);
        setTech({ kind: k, q: t(`If the true value is ${fmtPx(at)}, what is your total P&L?`, `Gerçek değer ${fmtPx(at)} ise toplam K/Z'niz ne?`), ans: pnlAt(newTrades, at), at });
      } else setTech({ kind: k, q: t('At what settlement value does your whole book break even?', 'Defterinizin tamamı hangi uzlaşma değerinde başabaş olur?'), ans: breakEven(newTrades) });
      setPhase('tech');
      return;
    }
    advance();
  };

  const submitTech = () => {
    if (!tech) return;
    const v = parseNum(techAns);
    const ok = v !== null && Math.abs(v - tech.ans) <= Math.max(1e-6, Math.abs(tech.ans) * 0.005);
    ok ? sfx.good() : sfx.bad();
    setPts((x) => ({ ...x, tech: x.tech + (ok ? 10 : -10), techN: x.techN + 1, techOk: x.techOk + (ok ? 1 : 0) }));
    say([{ who: 'you', text: techAns || '—' }, { who: 'sys', text: ok ? t('Correct.', 'Doğru.') : t(`Not quite: ${fmtAuto(tech.ans, 4)}.`, `Tam değil: ${fmtAuto(tech.ans, 4)}.`), tone: ok ? 'good' : 'bad' }]);
    setTech(null); setTechAns('');
    advance();
  };

  const advance = () => {
    const nextR = round_ + 1;
    if (nextR >= p.rounds) { setPhase('done'); return; }
    setRound(nextR);
    if (p.news && !newsShown && nextR === Math.min(2, p.rounds - 1) && (sc.n || sc.nn)) {
      const up = sc.nn ? chance(0.5) : true;
      const text = (up ? sc.n : sc.nn) || sc.n;
      const nv = round(value * (up ? 1.1 : 0.9), 6);
      setValue(nv); setNewsShown({ text, up });
      sfx.news();
      say({ who: 'sys', text: `📰 ${text}` });
    }
    say({ who: 'them', text: t(`New market please. Maximum spread ${fmtPx(maxSpread(nextR))}.`, `Yeni piyasa lütfen. Maksimum spread ${fmtPx(maxSpread(nextR))}.`) });
    setPhase('quote'); setBid(''); setAsk('');
  };

  // ---- settlement ----
  const tradePts = trades.map((x) => ((x.side === 'buy' ? value - x.px : x.px - value) / value) * 100 * x.size);
  const balance = 1000 + sum(tradePts) + pts.ci + pts.tech + pts.sure;
  useEffect(() => {
    if (phase === 'done' && !reported.current) {
      reported.current = true;
      onDone({ score: round(balance, 1), label: `${p.spread === 'bank' ? 'predefined' : `${p.spread}%`} spread · ${p.rounds} rounds`, detail: `${sc.title} · ${trades.length} trades · tech ${pts.techOk}/${pts.techN}` });
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'done') {
    return (
      <ResultScreen score={fmt(balance, 1)} scoreLabel={t('Final balance (start 1,000)', 'Son bakiye (başlangıç 1.000)')} onAgain={onAgain} onSetup={onSetup}
        tiles={[
          { k: t('True value', 'Gerçek değer'), v: compact(sc.a), cls: 'gold' },
          ...(newsShown ? [{ k: t('Settled at (after news)', 'Uzlaşma (haber sonrası)'), v: compact(value) }] : []),
          { k: t('95% interval', '%95 aralık'), v: ci ? `${compact(ci[0])}–${compact(ci[1])}` : '—', cls: pts.ci > 0 ? 'up' : 'down' },
          { k: t('Trade P&L (pts)', 'İşlem K/Z (puan)'), v: fmt(sum(tradePts), 1), cls: sum(tradePts) >= 0 ? 'up' : 'down' },
          { k: t('Technicals', 'Teknik'), v: `${pts.techOk} / ${pts.techN}` },
          { k: t('Pressure tests', 'Baskı testi'), v: pts.intimidated ? `${pts.intimidated} ${t('intimidated', 'geri adım')}` : '✓' },
        ]}>
        <div className="panel scroll-x">
          <div className="panel-h">{t('Trades (your side)', 'İşlemler (sizin yönünüz)')}</div>
          {trades.length ? <table className="t"><thead><tr><th>{t('Round', 'Tur')}</th><th>{t('Side', 'Yön')}</th><th className="r">{t('Price', 'Fiyat')}</th><th className="r">{t('Size', 'Miktar')}</th><th className="r">{t('P&L pts', 'K/Z puan')}</th></tr></thead>
            <tbody>{trades.map((x, i) => <tr key={i}><td>{x.round + 1}</td><td className={x.side === 'buy' ? 'up' : 'down'}>{x.side === 'buy' ? t('Bought', 'Aldınız') : t('Sold', 'Sattınız')}</td><td className="r mono">{fmtPx(x.px)}</td><td className="r mono">{x.size}</td><td className={`r mono ${tradePts[i] >= 0 ? 'up' : 'down'}`}>{fmt(tradePts[i], 1)}</td></tr>)}</tbody></table>
            : <div className="muted">{t('No trades.', 'İşlem yok.')}</div>}
        </div>
        <TradeAnalysis d={0} title={t('Adverse selection: every trade against an informed counterparty', 'Ters seçim: bilgili karşı tarafla her işlem')}
          rows={trades.map((x): TradeRow => ({ when: `R${x.round + 1}`, side: x.side, qty: x.size, px: x.px, fair: sc.a, settle: value, edge: ((x.side === 'buy' ? sc.a - x.px : x.px - sc.a) / sc.a) * 100 * x.size, realized: tradePts[trades.indexOf(x)], note: [x.side === 'buy' ? 'The interviewer sold to you: your bid was above what they knew the value to be.' : 'The interviewer bought from you: your ask was below what they knew the value to be.', x.side === 'buy' ? 'Mülakatçı size sattı: alış fiyatınız onun bildiği değerin üstündeydi.' : 'Mülakatçı sizden aldı: satış fiyatınız onun bildiği değerin altındaydı.'] }))} />
        {sc.g && <div className="panel"><div className="panel-h">{t('How to estimate it', 'Nasıl tahmin edilir')}</div><div dangerouslySetInnerHTML={{ __html: safeHtml(sc.g) }} /></div>}
      </ResultScreen>
    );
  }

  const pos = position(trades);
  return (
    <div className="grid2" style={{ alignItems: 'start' }}>
      <div className="panel col" style={{ minHeight: 360 }}>
        <div className="panel-h"><span>{sc.title}</span><span className="pill">{sc.k === 'f' ? t('Fact', 'Bilgi') : t('Guesstimate', 'Tahmin')}</span></div>
        <div className="col" style={{ gap: 6, maxHeight: 420, overflowY: 'auto' }}>
          {msgs.map((m, i) => (
            <div key={i} className={m.who === 'sys' ? `banner ${m.tone ?? 'info'}` : ''} style={m.who === 'sys' ? undefined : { alignSelf: m.who === 'you' ? 'flex-end' : 'flex-start', maxWidth: '88%', background: m.who === 'you' ? 'var(--accent)' : 'var(--panel3)', color: m.who === 'you' ? 'var(--accent-ink)' : undefined, padding: '7px 11px', borderRadius: 10 }}>{m.text}</div>
          ))}
          <div ref={logEnd} />
        </div>
      </div>
      <div className="col">
        <div className="panel col">
          {phase === 'ci' && (<>
            <div className="panel-h">{t('95% confidence interval', '%95 güven aralığı')}</div>
            <div className="row" style={{ flexWrap: 'nowrap' }}><div className="grow"><label className="lbl">{t('Low', 'Alt')}</label><NumBox value={lo} onChange={setLo} autoFocus /></div><div className="grow"><label className="lbl">{t('High', 'Üst')}</label><NumBox value={hi} onChange={setHi} onEnter={submitCI} /></div></div>
            <button className="btn primary" onClick={submitCI}>{t('Submit interval', 'Aralığı gönder')}</button>
          </>)}
          {phase === 'quote' && (<>
            <div className="panel-h"><span>{t('Round', 'Tur')} {round_ + 1} / {p.rounds}</span><span>{t('Max spread', 'Maks. spread')} <b className="mono">{fmtPx(maxSpread(round_))}</b></span></div>
            <div className="row">
              <div className="grow"><label className="lbl">{t('Bid', 'Alış')}</label><NumBox value={bid} onChange={setBid} autoFocus /></div>
              <div className="grow"><label className="lbl">{t('Ask', 'Satış')}</label><NumBox value={ask} onChange={setAsk} onEnter={submitQuote} /></div>
              <div style={{ width: 80 }}><label className="lbl">{t('Size', 'Miktar')}</label><NumBox value={size} onChange={setSize} onEnter={submitQuote} /></div>
            </div>
            <button className="btn primary" onClick={submitQuote}>{t('Show market', 'Piyasayı göster')}</button>
          </>)}
          {phase === 'sure' && (<>
            <div className="panel-h">{t('Pressure test', 'Baskı testi')}</div>
            <div className="row"><button className="btn primary grow" onClick={() => answerSure(true)}>{t('Yes, I stand by it', 'Evet, arkasındayım')}</button><button className="btn grow" onClick={() => answerSure(false)}>{t('No, adjust', 'Hayır, düzelt')}</button></div>
          </>)}
          {phase === 'tech' && tech && (<>
            <div className="panel-h">{t('Technical question', 'Teknik soru')}</div>
            <div>{tech.q}</div>
            <div className="row"><div className="grow"><NumBox value={techAns} onChange={setTechAns} onEnter={submitTech} autoFocus /></div><button className="btn primary" onClick={submitTech}>{t('Answer', 'Cevapla')}</button></div>
          </>)}
        </div>
        {trades.length > 0 && (
          <div className="panel">
            <div className="panel-h">{t('Your trades', 'İşlemleriniz')}</div>
            <table className="t"><tbody>{trades.map((x, i) => <tr key={i}><td>{t('R', 'T')}{x.round + 1}</td><td className={x.side === 'buy' ? 'up' : 'down'}>{x.side === 'buy' ? t('Bought', 'Aldınız') : t('Sold', 'Sattınız')} {x.size}</td><td className="r mono">@ {fmtPx(x.px)}</td></tr>)}</tbody></table>
            {!(phase === 'tech' && tech?.kind === 'pos') && <div className="muted" style={{ marginTop: 6 }}>{t('Position', 'Pozisyon')}: <b className="mono">{pos > 0 ? `+${pos}` : pos}</b></div>}
          </div>
        )}
        <Tiles items={[{ k: t('Interval', 'Aralık'), v: ci ? `${fmtPx(ci[0])}–${fmtPx(ci[1])}` : '—' }, { k: t('Technicals', 'Teknik'), v: `${pts.techOk} / ${pts.techN}` }]} />
      </div>
    </div>
  );
}
