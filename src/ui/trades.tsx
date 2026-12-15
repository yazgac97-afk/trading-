// Trade blotter, position summary, decision-quality attribution and session replay for the market-making games.
// Decision quality = edge against the fair value at the moment of the trade; outcome = P&L at settlement.
// Their difference is the luck of the draw, so a good decision with a bad outcome is shown as such.
import { useState } from 'react';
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
  return t(`${verb} with fair ${fmt(r.fair, d)}: expected ${signed(+e.toFixed(d))} (${q}). Settled at ${fmt(r.settle, d)} for ${signed(+p.toFixed(d))}; luck ${signed(+luck.toFixed(d))}.`,
    `${verb}, adil değer ${fmt(r.fair, d)}: beklenen ${signed(+e.toFixed(d))} (${q}). ${fmt(r.settle, d)}'dan uzlaştı, sonuç ${signed(+p.toFixed(d))}; şans payı ${signed(+luck.toFixed(d))}.`);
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
            {showFair && <td className={`r mono ${edgeOf(r) > 0 ? 'up' : edgeOf(r) < 0 ? 'down' : ''}`}>{r.side === 'pass' ? (missedEdge(r) ? `(${fmt(missedEdge(r), d)})` : '') : signed(+edgeOf(r).toFixed(d))}</td>}
            <td className="r mono">{fmt(r.settle, d)}</td><td className={`r mono ${pnlOf(r) > 0 ? 'up' : pnlOf(r) < 0 ? 'down' : ''}`}>{r.side === 'pass' ? '' : signed(+pnlOf(r).toFixed(d))}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

/** Post-game: decision quality versus outcome, trade-by-trade explanations and a step-through replay. */
export function TradeAnalysis({ rows, d = 1, title }: { rows: TradeRow[]; d?: number; title?: string }) {
  const t = useT();
  const [step, setStep] = useState(rows.length);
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
        { k: t('Expected P&L (decisions)', 'Beklenen K/Z (kararlar)'), v: signed(+E.toFixed(d)), cls: E >= 0 ? 'up' : 'down' },
        { k: t('Realised P&L (outcome)', 'Gerçekleşen K/Z (sonuç)'), v: signed(+P.toFixed(d)), cls: P >= 0 ? 'up' : 'down' },
        { k: t('Luck (outcome − expected)', 'Şans (sonuç − beklenen)'), v: signed(+(P - E).toFixed(d)) },
        { k: t('Edge left on passes (per lot)', 'Pas geçilen avantaj (lot başı)'), v: fmt(missed, d) },
      ]} />
      {worst && edgeOf(worst) < 0 && <div className="banner warn">{t('Costliest decision', 'En pahalı karar')}: {explain(worst, d, t)}</div>}
      <div className="muted" style={{ fontSize: 12.5 }}>{t('Expected P&L uses the fair value at the moment you traded; realised P&L uses the settlement. Judge yourself on the first: it is what you control.', 'Beklenen K/Z işlem anındaki adil değeri, gerçekleşen K/Z uzlaşmayı kullanır. Kendinizi ilkine göre değerlendirin: kontrol ettiğiniz odur.')}</div>
      <LineChart series={[{ name: 'expected', pts: cumE, color: 'var(--accent)' }, { name: 'realised', pts: cumP, color: 'var(--gold)' }]} height={150} yLabel={t('cumulative', 'kümülatif')} />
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
          <div className="mono" style={{ fontSize: 12 }}>{t('Running', 'Kümülatif')}: {t('expected', 'beklenen')} {signed(+cumE[Math.min(step, rows.length) - 1].toFixed(d))} · {t('realised', 'gerçekleşen')} {signed(+cumP[Math.min(step, rows.length) - 1].toFixed(d))}</div></div>}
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
      { k: t('Realised', 'Gerçekleşen'), v: signed(+p.realized.toFixed(d)) },
      { k: t('Unrealised @ fair', 'Gerçekleşmemiş @ adil'), v: signed(+p.unrealized.toFixed(d)) },
      { k: t('Breakeven', 'Başabaş'), v: p.qty ? fmt(p.breakeven, d) : '—' },
    ]} />
  );
}
