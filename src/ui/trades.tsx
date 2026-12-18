/** @jsxImportSource ../mathjsx */
// Trade blotter, position summary, decision-quality attribution and session replay for the market-making games.
// Decision quality = edge against the fair value at the moment of the trade; outcome = P&L at settlement.
// Their difference is the luck of the draw, so a good decision with a bad outcome is shown as such.
import { useEffect, useRef, useState } from 'react';
import { useAttemptLog } from '../lib/mode';
import type { B } from '../catalog';
import { useT } from '../lib/store';
import { fmt, signed } from '../lib/util';
import { LineChart, Tiles } from './kit';

export interface TradeRow {
  when: string;                 // round number or clock time
  market?: string;              // what was traded
  side: 'buy' | 'sell' | 'pass';
  qty: number;
  px: number;                   // price you traded at (ask when buying, bid when selling)
  fair: number;                 // fair value when you decided
  settle: number;               // value it settled at (or current mark)
  bid?: number; ask?: number;   // the quote you faced (for passes: missed edge)
  edge?: number;                // override: expected P&L at decision time
  realized?: number;            // override: realised P&L
  note?: B;
}
/** Signed number that never shows a minus zero after rounding. */
const sg = (x: number, d: number) => signed(Math.abs(x) < 0.5 * 10 ** -d ? 0 : x, d);
const dir = (s: TradeRow['side']) => (s === 'buy' ? 1 : s === 'sell' ? -1 : 0);
export const edgeOf = (r: TradeRow) => r.edge ?? dir(r.side) * (r.fair - r.px) * r.qty;
export const pnlOf = (r: TradeRow) => r.realized ?? dir(r.side) * (r.settle - r.px) * r.qty;
/** For a pass: the best per-lot edge that was available on the quote (0 if none). */
export const missedEdge = (r: TradeRow) => (r.side === 'pass' && r.bid !== undefined && r.ask !== undefined ? Math.max(0, r.fair - r.ask, r.bid - r.fair) : 0);

function explain(r: TradeRow, d: number, t: (en: string, tr: string) => string): string {
  if (r.side === 'pass') {
    const m = missedEdge(r);
    return m > 0
      ? t(`Passed on ${r.bid}–${r.ask} with fair ${fmt(r.fair, d)}: ${fmt(m, d)} per lot was available (${r.fair > r.ask! ? 'buy' : 'sell'}).`, `${r.bid}–${r.ask} kotasyonunu adil değer ${fmt(r.fair, d)} iken geçtiniz: lot başına ${fmt(m, d)} avantaj vardı (${r.fair > r.ask! ? 'alış' : 'satış'}).`)
      : t(`Passed: fair ${fmt(r.fair, d)} was inside ${r.bid}–${r.ask}, no edge. Good discipline.`, `Pas: adil değer ${fmt(r.fair, d)}, ${r.bid}–${r.ask} aralığının içindeydi, avantaj yoktu. Doğru disiplin.`);
  }
  const e = edgeOf(r), p = pnlOf(r), luck = p - e;
  const verb = r.side === 'buy' ? t(`Bought ${r.qty} at ${fmt(r.px, d)}`, `${fmt(r.px, d)}'dan ${r.qty} aldınız`) : t(`Sold ${r.qty} at ${fmt(r.px, d)}`, `${fmt(r.px, d)}'dan ${r.qty} sattınız`);
  const q = e > 0 ? t('a good decision', 'iyi bir karar') : e < 0 ? t('a negative-edge decision', 'eksi avantajlı bir karar') : t('a zero-edge decision', 'sıfır avantajlı bir karar');
  return t(`${verb} with fair ${fmt(r.fair, d)}: expected ${sg(e, d)} (${q}). Settled at ${fmt(r.settle, d)} for ${sg(p, d)}; outcome − expected ${sg(luck, d)}.`,
    `${verb}, adil değer ${fmt(r.fair, d)}: beklenen ${sg(e, d)} (${q}). ${fmt(r.settle, d)}'dan uzlaştı, sonuç ${sg(p, d)}; sonuç − beklenen ${sg(luck, d)}.`);
}

/** Running position and P&L (average-cost method). */
export function position(rows: TradeRow[], mark: number) {
  let qty = 0, cost = 0, realized = 0;
  for (const r of rows) {
    const s = dir(r.side) * r.qty; if (!s) continue;
    if (qty === 0 || Math.sign(qty) === Math.sign(s)) { qty += s; cost += s * r.px; continue; }
    const avg = cost / qty; const close = Math.min(Math.abs(s), Math.abs(qty)) * Math.sign(s);
    realized += -close * (r.px - avg); qty += close; cost += close * avg;
    const rest = s - close; if (rest) { qty += rest; cost += rest * r.px; }
  }
  const avg = qty ? cost / qty : 0;
  return { qty, avg, realized, unrealized: qty * (mark - avg), breakeven: qty ? avg - realized / qty : NaN };
}

export function Blotter({ rows, d = 1, showFair = true, compact }: { rows: TradeRow[]; d?: number; showFair?: boolean; compact?: boolean }) {
  const t = useT();
  if (!rows.length) return <div className="muted" style={{ fontSize: 12.5 }}>{t('No trades yet.', 'Henüz işlem yok.')}</div>;
  return (
    <div className="scroll-x">
      <table className="t dense blotter">
        <thead><tr><th>{t('When', 'Zaman')}</th>{!compact && <th>{t('Market', 'Piyasa')}</th>}<th>{t('Side', 'Yön')}</th><th className="r">{t('Qty', 'Mik.')}</th><th className="r">{t('Price', 'Fiyat')}</th>{showFair && <th className="r">{t('Fair', 'Adil')}</th>}{showFair && <th className="r">{t('Edge', 'Avantaj')}</th>}<th className="r">{t('Settle', 'Uzlaşma')}</th><th className="r">P&L</th></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i}><td className="mono faint">{r.when}</td>{!compact && <td className="muted">{r.market ?? ''}</td>}
            <td className={r.side}>{r.side === 'buy' ? t('BUY', 'AL') : r.side === 'sell' ? t('SELL', 'SAT') : t('pass', 'pas')}</td>
            <td className="r mono">{r.side === 'pass' ? '' : r.qty}</td><td className="r mono">{r.side === 'pass' ? (r.bid !== undefined ? `${r.bid}–${r.ask}` : '') : fmt(r.px, d)}</td>
            {showFair && <td className="r mono">{fmt(r.fair, d)}</td>}
            {showFair && <td className={`r mono ${edgeOf(r) > 0 ? 'up' : edgeOf(r) < 0 ? 'down' : ''}`}>{r.side === 'pass' ? (missedEdge(r) ? `(${fmt(missedEdge(r), d)})` : '') : sg(edgeOf(r), d)}</td>}
            <td className="r mono">{fmt(r.settle, d)}</td><td className={`r mono ${pnlOf(r) > 0 ? 'up' : pnlOf(r) < 0 ? 'down' : ''}`}>{r.side === 'pass' ? '' : sg(pnlOf(r), d)}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

/** Post-game: decision quality versus outcome, trade-by-trade explanations and a step-through replay. */
export function TradeAnalysis({ rows, d = 1, title }: { rows: TradeRow[]; d?: number; title?: string }) {
  const t = useT();
  const [step, setStep] = useState(rows.length);
  const log$ = useAttemptLog();
  const logged = useRef(false);
  // every trade and pass goes into the permanent log (decision quality = edge at decision time ≥ 0)
  useEffect(() => {
    if (logged.current || !rows.length) return; logged.current = true;
    for (const r of rows) {
      const e = r.side === 'pass' ? -missedEdge(r) : edgeOf(r);
      log$({ k: `mm:${r.side === 'pass' ? 'pass' : 'trade'}`, q: `${r.when}${r.market ? ` ${r.market}` : ''}${r.bid !== undefined ? ` ${r.bid}–${r.ask}` : ''}`, a: Number.isFinite(r.fair) ? String(+r.fair.toFixed(d)) : '', u: r.side === 'pass' ? 'pass' : `${r.side} ${r.qty}@${Number.isFinite(r.px) ? r.px : ''}`, ok: e >= 0, ms: 0,
        x: { edge: +e.toFixed(4), pnl: r.side === 'pass' ? 0 : +pnlOf(r).toFixed(4), qty: r.qty, px: Number.isFinite(r.px) ? r.px : 0, fair: Number.isFinite(r.fair) ? r.fair : 0, settle: Number.isFinite(r.settle) ? r.settle : 0 } });
    }
  }, [rows, d, log$]);
  if (!rows.length) return null;
  const traded = rows.filter((r) => r.side !== 'pass');
  const E = traded.reduce((s, r) => s + edgeOf(r), 0), P = traded.reduce((s, r) => s + pnlOf(r), 0);
  const good = traded.filter((r) => edgeOf(r) > 0).length;
  const missed = rows.reduce((s, r) => s + missedEdge(r), 0);
  const worst = [...traded].sort((a, b) => edgeOf(a) - edgeOf(b))[0];
  const cumE: number[] = [], cumP: number[] = [];
  rows.reduce(([e, p], r) => { const ne = e + (r.side === 'pass' ? 0 : edgeOf(r)), np = p + (r.side === 'pass' ? 0 : pnlOf(r)); cumE.push(ne); cumP.push(np); return [ne, np]; }, [0, 0]);
  const cur = rows[Math.max(0, Math.min(rows.length, step) - 1)];
  return (
    <div className="panel col">
      <div className="panel-h">{title ?? t('Decision quality vs outcome', 'Karar kalitesi ve sonuç')}</div>
      <Tiles items={[
        { k: t('Trades', 'İşlem'), v: traded.length }, { k: t('Positive-edge decisions', 'Artı avantajlı karar'), v: traded.length ? `${good} / ${traded.length}` : '—', cls: good === traded.length && traded.length ? 'up' : '' },
        { k: t('Expected P&L (decisions)', 'Beklenen K/Z (kararlar)'), v: sg(E, d), cls: E >= 0 ? 'up' : 'down' },
        { k: t('Realised P&L (outcome)', 'Gerçekleşen K/Z (sonuç)'), v: sg(P, d), cls: P >= 0 ? 'up' : 'down' },
        { k: t('Outcome − expected', 'Sonuç − beklenen'), v: sg(P - E, d) },
        { k: t('Edge left on passes (per lot)', 'Pas geçilen avantaj (lot başı)'), v: fmt(missed, d) },
      ]} />
      <Attribution rows={rows} d={d} />
      {worst && edgeOf(worst) < 0 && <div className="banner warn">{t('Costliest decision', 'En pahalı karar')}: {explain(worst, d, t)}</div>}
      <div className="muted" style={{ fontSize: 12.5 }}>{t('Expected P&L uses the fair value at the moment you traded (only what was known then); realised P&L uses the settlement. The gap is not pure luck: it also contains model error wherever the fair value itself is an estimate (for example a naive fair value that ignores other players\' information). Judge yourself mainly on decisions.', 'Beklenen K/Z işlem anındaki adil değeri (yalnızca o an bilineni) kullanır; gerçekleşen K/Z uzlaşmayı kullanır. Aradaki fark yalnızca şans değildir: adil değerin kendisi bir tahmin olduğunda (örneğin diğer oyuncuların bilgisini yok sayan basit adil değer) model hatasını da içerir. Kendinizi esas olarak kararlarınızla değerlendirin.')}</div>
      <div style={{ maxWidth: 900 }}><LineChart series={[{ name: 'expected', pts: cumE, color: 'var(--accent)' }, { name: 'realised', pts: cumP, color: 'var(--gold)' }]} height={150} yLabel={t('cumulative', 'kümülatif')} /></div>
      <div className="row" style={{ gap: 14, fontSize: 12 }}><span><i className="legend" style={{ background: 'var(--accent)' }} />{t('expected (decisions)', 'beklenen (kararlar)')}</span><span><i className="legend" style={{ background: 'var(--gold)' }} />{t('realised (outcome)', 'gerçekleşen (sonuç)')}</span></div>
      <div className="replay">
        <div className="row">
          <b>{t('Replay', 'Tekrar izle')}</b>
          <button className="btn sm" disabled={step <= 1} onClick={() => setStep((s) => Math.max(1, s - 1))}>‹</button>
          <input type="range" min={1} max={rows.length} value={Math.min(step, rows.length)} onChange={(e) => setStep(+e.target.value)} style={{ flex: 1 }} aria-label={t('Replay step', 'Tekrar adımı')} />
          <button className="btn sm" disabled={step >= rows.length} onClick={() => setStep((s) => Math.min(rows.length, s + 1))}>›</button>
          <span className="mono">{Math.min(step, rows.length)} / {rows.length}</span>
        </div>
        {cur && <div className="replay-step"><span className="mono faint">{cur.when}{cur.market ? ` · ${cur.market}` : ''}</span><div>{explain(cur, d, t)}</div>{cur.note && <div className="muted">{t(cur.note[0], cur.note[1])}</div>}
          <div className="mono" style={{ fontSize: 12 }}>{t('Running', 'Kümülatif')}: {t('expected', 'beklenen')} {sg(cumE[Math.min(step, rows.length) - 1], d)} · {t('realised', 'gerçekleşen')} {sg(cumP[Math.min(step, rows.length) - 1], d)}</div></div>}
      </div>
      <details><summary className="muted" style={{ cursor: 'pointer' }}>{t('Full blotter with explanations', 'Açıklamalı tam işlem defteri')}</summary>
        <Blotter rows={rows} d={d} />
        <ol className="explain-list">{rows.map((r, i) => <li key={i}><span className="mono faint">{r.when}</span> {explain(r, d, t)}</li>)}</ol>
      </details>
    </div>
  );
}

/** Live position panel for coach mode (net position, average price, realised and unrealised P&L, breakeven). */
export function PositionPanel({ rows, mark, d = 1 }: { rows: TradeRow[]; mark: number; d?: number }) {
  const t = useT();
  const p = position(rows, mark);
  return (
    <Tiles items={[
      { k: t('Position', 'Pozisyon'), v: p.qty > 0 ? `+${p.qty}` : p.qty, cls: p.qty > 0 ? 'up' : p.qty < 0 ? 'down' : '' },
      { k: t('Avg price', 'Ort. fiyat'), v: p.qty ? fmt(p.avg, d) : '—' },
      { k: t('Realised', 'Gerçekleşen'), v: sg(p.realized, d) },
      { k: t('Unrealised @ fair', 'Gerçekleşmemiş @ adil'), v: sg(p.unrealized, d) },
      { k: t('Breakeven', 'Başabaş'), v: p.qty ? fmt(p.breakeven, d) : '—' },
    ]} />
  );
}

/** Transaction-level attribution: volumes, prices, inventory, drawdown, win/loss profile and the four
 *  decision/outcome quadrants. Decisions are judged with the fair value known when they were made. */
export function attribution(rows: TradeRow[]) {
  const tr = rows.filter((r) => r.side !== 'pass');
  const buys = tr.filter((r) => r.side === 'buy'), sells = tr.filter((r) => r.side === 'sell');
  const vol = (xs: TradeRow[]) => xs.reduce((s, r) => s + r.qty, 0);
  const vwap = (xs: TradeRow[]) => { const q = vol(xs); return q ? xs.reduce((s, r) => s + r.qty * r.px, 0) / q : NaN; };
  let inv = 0, maxInv = 0, cum = 0, peak = 0, dd = 0;
  for (const r of tr) { inv += dir(r.side) * r.qty; maxInv = Math.max(maxInv, Math.abs(inv)); cum += pnlOf(r); peak = Math.max(peak, cum); dd = Math.max(dd, peak - cum); }
  const pn = tr.map(pnlOf); const wins = pn.filter((x) => x > 0), losses = pn.filter((x) => x < 0);
  const q = { gg: 0, gb: 0, bg: 0, bb: 0 };
  for (const r of tr) { const g = edgeOf(r) > 0, o = pnlOf(r) > 0; q[g ? (o ? 'gg' : 'gb') : (o ? 'bg' : 'bb')]++; }
  return {
    n: tr.length, buyVol: vol(buys), sellVol: vol(sells), avgBuy: vwap(buys), avgSell: vwap(sells), maxInv, endInv: inv, maxDD: dd,
    hit: tr.length ? wins.length / tr.length : NaN, avgWin: wins.length ? wins.reduce((a, b) => a + b, 0) / wins.length : NaN,
    avgLoss: losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : NaN,
    pf: losses.length ? wins.reduce((a, b) => a + b, 0) / -losses.reduce((a, b) => a + b, 0) : NaN,
    missed: rows.filter((r) => missedEdge(r) > 0).length, unnecessary: tr.filter((r) => edgeOf(r) <= 0).length, quad: q,
  };
}
function Attribution({ rows, d }: { rows: TradeRow[]; d: number }) {
  const t = useT(); const a = attribution(rows);
  if (!a.n && !a.missed) return null;
  const f = (x: number, dd = d) => (Number.isFinite(x) ? fmt(x, dd) : '—');
  return (
    <div className="attr">
      <table className="t dense"><tbody>
        <tr><td>{t('Buy / sell volume', 'Alış / satış hacmi')}</td><td className="r">{a.buyVol} / {a.sellVol}</td><td>{t('Average buy / sell price', 'Ortalama alış / satış fiyatı')}</td><td className="r">{f(a.avgBuy)} / {f(a.avgSell)}</td></tr>
        <tr><td>{t('Max inventory / final position', 'En yüksek envanter / son pozisyon')}</td><td className="r">{a.maxInv} / {a.endInv > 0 ? `+${a.endInv}` : a.endInv}</td><td>{t('Max drawdown (realised path)', 'En büyük düşüş (gerçekleşen yol)')}</td><td className="r">{f(a.maxDD)}</td></tr>
        <tr><td>{t('Hit ratio', 'İsabet oranı')}</td><td className="r">{Number.isFinite(a.hit) ? `${fmt(a.hit * 100, 0)}%` : '—'}</td><td>{t('Average win / loss', 'Ortalama kazanç / kayıp')}</td><td className="r">{f(a.avgWin)} / {f(a.avgLoss)}</td></tr>
        <tr><td>{t('Profit factor', 'Kâr faktörü')}</td><td className="r">{f(a.pf, 2)}</td><td>{t('Missed opportunities / unnecessary trades', 'Kaçırılan fırsat / gereksiz işlem')}</td><td className="r">{a.missed} / {a.unnecessary}</td></tr>
      </tbody></table>
      <div className="quad">
        <div className="up"><b>{a.quad.gg}</b>{t('good decision, good outcome', 'iyi karar, iyi sonuç')}</div>
        <div><b>{a.quad.gb}</b>{t('good decision, bad outcome', 'iyi karar, kötü sonuç')}</div>
        <div><b>{a.quad.bg}</b>{t('bad decision, good outcome', 'kötü karar, iyi sonuç')}</div>
        <div className="down"><b>{a.quad.bb}</b>{t('bad decision, bad outcome', 'kötü karar, kötü sonuç')}</div>
      </div>
    </div>
  );
}
