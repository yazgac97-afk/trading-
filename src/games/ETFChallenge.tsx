/** @jsxImportSource ../mathjsx */
// ETF Challenge: eight ETFs and their component stocks. Execute the package (ETF vs basket) whenever the
// executable sides cross; bots hunt the same gaps; news knocks one side out of line.
import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { chance, fmt, gauss, pick, randInt, round, signed, sum } from '../lib/util';
import { Check, Field, ResultScreen, Seg, Tiles, useNow } from '../ui/kit';
import { TradeAnalysis, type TradeRow } from '../ui/trades';

interface Prefs { bots: number; botLevel: 'easy' | 'medium' | 'hard'; tick: 0.01 | 0.05; update: number; minutes: number; news: boolean; showSums: boolean }
const SHARES = 100; // each package trades 100 ETF units against 100 of each stock

const ETF_DEFS: [string, string, string[]][] = [
  ['TECH', 'Tech Leaders', ['NOVA', 'BYTE', 'CHIP', 'CLDX']], ['BANK', 'Big Banks', ['MRGN', 'CITX', 'WLFG']],
  ['ENRG', 'Energy', ['PETR', 'GASX']], ['HLTH', 'Healthcare', ['PFZR', 'MEDX', 'GENO']],
  ['CONS', 'Consumer', ['SHOP', 'BRND', 'FOOD', 'DRNK']], ['INDU', 'Industrials', ['RAIL', 'AERO']],
  ['UTIL', 'Utilities', ['GRID', 'WATR', 'POWR']], ['RETL', 'Retail', ['MART', 'OUTL']],
];
interface Stock { tk: string; fair: number; half: number }
interface Etf { tk: string; name: string; stocks: Stock[]; mis: number; half: number; news?: { text: string; until: number } }
interface Fill { at: number; etf: string; dir: 'buyETF' | 'sellETF'; edge: number; pnl: number; who: string }

const q = (x: number, tick: number) => round(Math.round(x / tick) * tick, 2);
function quotes(e: Etf, tick: number) {
  const s = e.stocks.map((st) => { const bid = q(st.fair - st.half, tick); return { tk: st.tk, bid, ask: round(bid + Math.max(tick, q(2 * st.half, tick)), 2) }; });
  const fairE = sum(e.stocks.map((st) => st.fair)) + e.mis;
  const ebid = q(fairE - e.half, tick);
  return { stocks: s, bid: ebid, ask: round(ebid + Math.max(tick, q(2 * e.half, tick)), 2) };
}
/** Executable edge per unit: buy ETF & sell stocks = Σ stock bids − ETF ask; sell ETF & buy stocks = ETF bid − Σ stock asks. */
export function etfEdges(qq: ReturnType<typeof quotes>) {
  return { buyETF: round(sum(qq.stocks.map((s) => s.bid)) - qq.ask, 2), sellETF: round(qq.bid - sum(qq.stocks.map((s) => s.ask)), 2) };
}

export default function ETFChallenge({ gameId, onFinish }: GameProps) {
  const t = useT();
  const [p, setP] = useState<Prefs>(() => loadPrefs(gameId, { bots: 3, botLevel: 'medium', tick: 0.01, update: 2, minutes: 5, news: true, showSums: false } as Prefs));
  const [run, setRun] = useState(0);
  if (!run) {
    return (
      <div className="panel col" style={{ maxWidth: 760 }}>
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        <div className="grid2">
          <Field label={`${t('Bots', 'Bot')}: ${p.bots}`}><input type="range" min={0} max={8} value={p.bots} onChange={(e) => setP({ ...p, bots: +e.target.value })} style={{ width: '100%' }} /></Field>
          <Field label={t('Bot speed', 'Bot hızı')}><Seg value={p.botLevel} options={[{ v: 'easy', label: t('Easy', 'Kolay') }, { v: 'medium', label: t('Medium', 'Orta') }, { v: 'hard', label: t('Hard', 'Zor') }]} onChange={(v) => setP({ ...p, botLevel: v })} /></Field>
          <Field label={t('Tick size', 'Fiyat adımı')}><Seg value={p.tick} options={[{ v: 0.01, label: '1¢' }, { v: 0.05, label: '5¢' }]} onChange={(v) => setP({ ...p, tick: v })} /></Field>
          <Field label={`${t('Price update every', 'Fiyat güncelleme')}: ${p.update} s`}><input type="range" min={1} max={5} value={p.update} onChange={(e) => setP({ ...p, update: +e.target.value })} style={{ width: '100%' }} /></Field>
        </div>
        <Field label={t('Duration', 'Süre')}><Seg value={p.minutes} options={[2, 5, 10, 20, 30, 60].map((m) => ({ v: m, label: `${m} ${t('min', 'dk')}` }))} onChange={(v) => setP({ ...p, minutes: v })} /></Field>
        <div className="row"><Check checked={p.news} onChange={(b) => setP({ ...p, news: b })}>{t('News events', 'Haber olayları')}</Check><Check checked={p.showSums} onChange={(b) => setP({ ...p, showSums: b })}>{t('Show basket sums (practice)', 'Sepet toplamlarını göster (pratik)')}</Check></div>
        <p className="muted" style={{ fontSize: 12.5 }}>{t(`Each click trades a full package: ${SHARES} ETF units against ${SHARES} of each component.`, `Her tıklama tam paket işler: ${SHARES} ETF birimine karşı her bileşenden ${SHARES} adet.`)}</p>
        <div><button className="btn primary lg" data-go="1" onClick={() => { savePrefs(gameId, p); setRun(1); }}>{t('Start', 'Başla')}</button></div>
      </div>
    );
  }
  return <Game key={run} p={p} onDone={onFinish} onAgain={() => setRun((k) => k + 1)} onSetup={() => setRun(0)} />;
}

function initEtfs(tick: number): Etf[] {
  return ETF_DEFS.map(([tk, name, sts]) => ({
    tk, name, mis: 0, half: tick * randInt(1, 2),
    stocks: sts.map((s) => ({ tk: s, fair: round(15 + Math.random() * 140, 2), half: tick * (chance(0.6) ? 0.5 : 1) })),
  }));
}

function Game({ p, onDone, onAgain, onSetup }: { p: Prefs; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const [start] = useState(() => Date.now());
  const endAt = start + p.minutes * 60_000;
  const [etfs, setEtfs] = useState<Etf[]>(() => initEtfs(p.tick));
  const [fills, setFills] = useState<Fill[]>([]);
  const [feed, setFeed] = useState<string[]>([]);
  const nextNews = useRef(Date.now() + 25_000 + Math.random() * 30_000);
  const now = useNow(200, true);
  const over = now >= endAt;
  const reported = useRef(false);
  const botP = { easy: 0.12, medium: 0.3, hard: 0.6 }[p.botLevel];
  const push = (s: string) => setFeed((f) => [s, ...f].slice(0, 30));

  // price engine
  useEffect(() => {
    if (over) return;
    const id = setInterval(() => {
      setEtfs((prev) => {
        const nx = prev.map((e) => ({ ...e, stocks: e.stocks.map((s) => ({ ...s, fair: Math.max(1, s.fair * (1 + gauss() * 0.0015)) })) }));
        for (const e of nx) {
          if (e.news && Date.now() < e.news.until) e.mis *= 0.8;                 // news gap closes gradually
          else if (chance(0.22)) e.mis = gauss() * p.tick * 2.2 * e.stocks.length; // small dislocation
          else e.mis *= 0.55;
          if (e.news && Date.now() >= e.news.until) e.news = undefined;
        }
        // bots arbitrage any crossing gap
        for (let b = 0; b < p.bots; b++) {
          if (!chance(botP)) continue;
          const crossing = nx.filter((e) => { const ed = etfEdges(quotes(e, p.tick)); return ed.buyETF > 0 || ed.sellETF > 0; });
          if (!crossing.length) continue;
          const e = pick(crossing); const ed = etfEdges(quotes(e, p.tick));
          setTimeout(() => push(`🤖 Bot ${b + 1} ${t('arbs', 'arbitraj:')} ${e.tk} (${fmt(Math.max(ed.buyETF, ed.sellETF) * 100)}¢)`), 0);
          e.mis = 0;
        }
        // news
        if (p.news && Date.now() >= nextNews.current) {
          nextNews.current = Date.now() + 40_000 + Math.random() * 50_000;
          const e = pick(nx); const s = pick(e.stocks);
          const up = chance(0.5); const move = s.fair * (0.02 + Math.random() * 0.03) * (up ? 1 : -1);
          s.fair += move;
          const over = (0.35 + Math.random() * 0.35) * Math.abs(move) * (up ? 1 : -1);
          e.mis = chance(0.5) ? over : -over; // one side over-reacts
          e.news = { text: `${s.tk} ${up ? t('jumps on earnings beat', 'bilanço sürpriziyle yükseldi') : t('falls on profit warning', 'kâr uyarısıyla düştü')}`, until: Date.now() + 15_000 };
          setTimeout(() => { push(`📰 ${e.tk}: ${e.news!.text}`); sfx.news(); }, 0);
        }
        return nx;
      });
    }, p.update * 1000);
    return () => clearInterval(id);
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  const trade = (i: number, dir: 'buyETF' | 'sellETF') => {
    if (over) return;
    const e = etfs[i]; const qq = quotes(e, p.tick); const edge = etfEdges(qq)[dir];
    const pnl = round(edge * SHARES, 2);
    setFills((f) => [...f, { at: Date.now(), etf: e.tk, dir, edge, pnl, who: 'you' }]);
    setEtfs((prev) => prev.map((x, k) => (k === i ? { ...x, mis: 0 } : x)));
    pnl > 0 ? sfx.good() : sfx.bad();
    push(`${t('You', 'Siz')}: ${dir === 'buyETF' ? t('buy', 'al') : t('sell', 'sat')} ${e.tk} ${t('vs basket', 'sepete karşı')} · ${signed(pnl, 2)} $`);
  };

  const total = round(fills.reduce((s, f) => s + f.pnl, 0), 2);
  useEffect(() => {
    if (over && !reported.current) { reported.current = true; onDone({ score: total, label: `${p.minutes} min · ${p.bots} ${p.botLevel} bots · ${p.tick === 0.01 ? '1c' : '5c'} · ${p.update}s · news ${p.news ? 'on' : 'off'}${p.showSums ? ' · sums shown' : ''}`, detail: `${fills.length} packages · ${fills.filter((f) => f.pnl > 0).length} profitable` }); }
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  if (over) {
    return (
      <ResultScreen score={`${signed(total, 2)} $`} scoreLabel={t('Total P&L', 'Toplam K/Z')} onAgain={onAgain} onSetup={onSetup}
        tiles={[{ k: t('Packages', 'Paket'), v: fills.length }, { k: t('Profitable', 'Kârlı'), v: fills.filter((f) => f.pnl > 0).length, cls: 'up' }, { k: t('Losing clicks', 'Zararlı tık'), v: fills.filter((f) => f.pnl <= 0).length, cls: 'down' }, { k: t('Avg edge', 'Ort. avantaj'), v: fills.length ? `${fmt((fills.reduce((s, f) => s + f.edge, 0) / fills.length) * 100, 1)}¢` : '—' }]}>
        <div className="panel scroll-x"><table className="t"><thead><tr><th>{t('Time', 'Zaman')}</th><th>ETF</th><th>{t('Direction', 'Yön')}</th><th className="r">{t('Edge', 'Avantaj')}</th><th className="r">P&L $</th></tr></thead>
          <tbody>{fills.map((f, i) => <tr key={i}><td className="mono faint">{Math.round((f.at - start) / 1000)}s</td><td>{f.etf}</td><td>{f.dir === 'buyETF' ? t('Buy ETF / sell stocks', 'ETF al / hisse sat') : t('Sell ETF / buy stocks', 'ETF sat / hisse al')}</td><td className="r mono">{fmt(f.edge * 100, 0)}¢</td><td className={`r mono ${f.pnl > 0 ? 'up' : 'down'}`}>{signed(f.pnl, 2)}</td></tr>)}</tbody></table></div>
        <TradeAnalysis d={2} rows={fills.map((f): TradeRow => ({ when: `${Math.round((f.at - start) / 1000)}s`, market: f.etf, side: f.dir === 'buyETF' ? 'buy' : 'sell', qty: 1, px: NaN, fair: NaN, settle: NaN, edge: f.edge, realized: f.pnl, note: f.pnl < f.edge ? ['Filled late: part of the edge was taken by a faster bot or the quotes moved.', 'Geç doldu: avantajın bir kısmını daha hızlı bir bot aldı veya kotasyonlar değişti.'] : undefined }))} />
      </ResultScreen>
    );
  }

  const left = Math.max(0, endAt - now);
  return (
    <div className="col">
      <Tiles items={[{ k: t('Time left', 'Kalan süre'), v: `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}` }, { k: 'P&L $', v: signed(total, 2), cls: total >= 0 ? 'up' : 'down' }, { k: t('Packages', 'Paket'), v: fills.length }]} />
      <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        {etfs.map((e, i) => {
          const qq = quotes(e, p.tick);
          return (
            <div key={e.tk} className="panel tight" style={e.news ? { borderColor: 'var(--gold)' } : undefined}>
              <table className="t" style={{ fontSize: 12.5 }}>
                <thead><tr><th>{e.tk} <span className="faint" style={{ textTransform: 'none', letterSpacing: 0 }}>{e.name}</span></th><th className="r">{t('Bid', 'Alış')}</th><th className="r">{t('Ask', 'Satış')}</th></tr></thead>
                <tbody>
                  <tr className="hl"><td><b>ETF</b></td><td className="r mono" style={{ color: 'var(--bid)' }}><b>{qq.bid.toFixed(2)}</b></td><td className="r mono" style={{ color: 'var(--ask)' }}><b>{qq.ask.toFixed(2)}</b></td></tr>
                  {qq.stocks.map((s) => <tr key={s.tk}><td className="mono">{s.tk}</td><td className="r mono">{s.bid.toFixed(2)}</td><td className="r mono">{s.ask.toFixed(2)}</td></tr>)}
                  {p.showSums && <tr><td className="faint">Σ</td><td className="r mono faint">{sum(qq.stocks.map((s) => s.bid)).toFixed(2)}</td><td className="r mono faint">{sum(qq.stocks.map((s) => s.ask)).toFixed(2)}</td></tr>}
                </tbody>
              </table>
              <div className="row" style={{ marginTop: 6, gap: 6 }}>
                <button className="btn buy sm grow" onClick={() => trade(i, 'buyETF')}>{t('Buy ETF · sell stocks', 'ETF al · hisse sat')}</button>
                <button className="btn sell sm grow" onClick={() => trade(i, 'sellETF')}>{t('Sell ETF · buy stocks', 'ETF sat · hisse al')}</button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="panel" style={{ maxHeight: 200, overflowY: 'auto' }}>
        <div className="panel-h">{t('Feed', 'Akış')}</div>
        {feed.map((f, i) => <div key={i} className="mono" style={{ fontSize: 12.5 }}>{f}</div>)}
      </div>
    </div>
  );
}

