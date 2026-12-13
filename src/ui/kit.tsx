import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import katex from 'katex';
import { type Card, isRed, rankLabel, SUITS } from '../lib/cards';
import { fmt, mmss } from '../lib/util';
import { useT } from '../lib/store';

export function Seg<T extends string | number | boolean>({ value, options, onChange }: {
  value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={String(o.v)} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)} type="button">{o.label}</button>
      ))}
    </div>
  );
}

/** Order-ticket row: label on the left, control on the right (stacks on narrow screens). */
export function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return <div className="ticket-row"><label className="lbl">{label}</label><div style={{ minWidth: 0 }}>{children}</div></div>;
}

/** The current game's past results, provided by the app shell so result screens can compare. */
export const GameHistoryCtx = createContext<{ scores: number[]; lower: boolean }>({ scores: [], lower: false });

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (b: boolean) => void; children: ReactNode }) {
  return <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{children}</label>;
}

const coarse = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
export function NumBox({ value, onChange, onEnter, placeholder, big, autoFocus, width, disabled, padOnly }: {
  value: string; onChange: (s: string) => void; onEnter?: () => void; placeholder?: string; big?: boolean; autoFocus?: boolean; width?: number | string; disabled?: boolean;
  padOnly?: boolean; // on touch screens use the on-screen keypad instead of the system keyboard
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  return (
    <input
      ref={ref} className={`field num mono ${big ? 'big' : ''}`} inputMode={padOnly && coarse ? 'none' : 'decimal'} value={value} placeholder={placeholder}
      disabled={disabled} style={width ? { width } : undefined}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter(); } }}
    />
  );
}

/** On-screen keypad for phones (hidden when a mouse is present unless forced). */
export function Keypad({ value, onChange, onEnter, allowNeg = true, allowFrac = false, force }: {
  value: string; onChange: (s: string) => void; onEnter: () => void; allowNeg?: boolean; allowFrac?: boolean; force?: boolean;
}) {
  const keys = ['7', '8', '9', '⌫', '4', '5', '6', allowNeg ? '−' : '', '1', '2', '3', allowFrac ? '/' : '', '0', '.', allowFrac ? '␣' : '', '↵'];
  const press = (k: string) => {
    if (k === '⌫') onChange(value.slice(0, -1));
    else if (k === '↵') onEnter();
    else if (k === '−') onChange(value.startsWith('-') ? value.slice(1) : '-' + value);
    else if (k === '␣') onChange(value + ' ');
    else if (k) onChange(value + k);
  };
  return (
    <div className={`keypad ${force ? '' : 'auto'}`}>
      {keys.map((k, i) => <button key={i} type="button" disabled={!k} onClick={() => press(k)} style={k === '↵' ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : undefined}>{k}</button>)}
    </div>
  );
}

export function PlayingCard({ card, back, small, mark }: { card?: Card; back?: boolean; small?: boolean; mark?: 'win' | 'loss' }) {
  if (back || !card) return <div className={`pcard back ${small ? 'sm' : ''}`} />;
  return (
    <div className={`pcard ${isRed(card) ? 'red' : ''} ${small ? 'sm' : ''} ${mark ?? ''}`}>
      <span className="r">{rankLabel(card.r)}</span><span className="s">{SUITS[card.s]}</span>
    </div>
  );
}

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export function Die({ v, back }: { v?: number; back?: boolean }) {
  if (back || !v) return <div className="die back" />;
  return <div className="die">{Array.from({ length: 9 }, (_, i) => <i key={i} className={PIPS[v].includes(i) ? 'on' : ''} />)}</div>;
}

export function Quote({ bid, ask, d = 0, bidLabel, askLabel }: { bid: number; ask: number; d?: number; bidLabel?: string; askLabel?: string }) {
  const t = useT();
  return (
    <div className="quote">
      <div className="bid"><div className="lab">{bidLabel ?? t('Bid', 'Alış (Bid)')}</div><div className="px">{fmt(bid, d)}</div></div>
      <div className="ask"><div className="lab">{askLabel ?? t('Ask', 'Satış (Ask)')}</div><div className="px">{fmt(ask, d)}</div></div>
    </div>
  );
}

export function Tex({ src, block }: { src: string; block?: boolean }) {
  const html = useMemo(() => {
    try { return katex.renderToString(src, { displayMode: !!block, throwOnError: false }); } catch { return src; }
  }, [src, block]);
  return block ? <div className="formula" dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Render text with inline $...$ math. */
export function MathText({ text }: { text: string }) {
  const parts = text.split(/(\$[^$]+\$)/g);
  return <>{parts.map((p, i) => (p.startsWith('$') && p.endsWith('$') && p.length > 2 ? <Tex key={i} src={p.slice(1, -1)} /> : <span key={i}>{p}</span>))}</>;
}

export function Tiles({ items }: { items: { k: ReactNode; v: ReactNode; cls?: string }[] }) {
  return <div className="tiles">{items.map((it, i) => <div className="tile" key={i}><div className="k">{it.k}</div><div className={`v ${it.cls ?? ''}`}>{it.v}</div></div>)}</div>;
}

/** Wall-clock ticker (Date.now based, so it never drifts when the window is in the background). */
export function useNow(ms = 200, active = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, active]);
  return now;
}

export function Countdown({ endAt, now, warn = 10 }: { endAt: number; now: number; warn?: number }) {
  const left = Math.max(0, (endAt - now) / 1000);
  return <span className={`timer ${left <= warn ? 'low' : ''}`}>{mmss(left)}</span>;
}

/** Minimal SVG line chart. */
export function LineChart({ series, height = 180, yLabel }: { series: { name: string; pts: number[]; color?: string }[]; height?: number; yLabel?: string }) {
  const all = series.flatMap((s) => s.pts);
  if (!all.length) return null;
  let lo = Math.min(...all), hi = Math.max(...all);
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const W = 640, H = height, L = 46, R = 10, T = 10, B = 22;
  const n = Math.max(...series.map((s) => s.pts.length));
  const x = (i: number) => L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];
  const colors = ['var(--accent)', 'var(--gold)', 'var(--up)', 'var(--down)'];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label={yLabel}>
      {ticks.map((v, i) => (
        <g key={i}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray="3 4" />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="10.5" fill="var(--muted)" fontFamily="Roboto Mono">{fmt(v, Math.abs(hi - lo) < 10 ? 1 : 0)}</text>
        </g>
      ))}
      {lo < 0 && hi > 0 && <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="var(--line2)" />}
      {series.map((s, si) => (
        <g key={si}>
          <polyline fill="none" stroke={s.color ?? colors[si % 4]} strokeWidth="2" points={s.pts.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
          {s.pts.length < 40 && s.pts.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.8" fill={s.color ?? colors[si % 4]} />)}
        </g>
      ))}
      <text x={L} y={H - 5} fontSize="10.5" fill="var(--muted)">1</text>
      <text x={W - R} y={H - 5} fontSize="10.5" fill="var(--muted)" textAnchor="end">{n}</text>
    </svg>
  );
}

export function Bar({ frac }: { frac: number }) {
  return <div className="bar"><i style={{ width: `${Math.max(0, Math.min(1, frac)) * 100}%` }} /></div>;
}

/** Standard end-of-game screen. */
export function ResultScreen({ title, score, scoreLabel, tiles, children, onAgain, onSetup }: {
  title?: ReactNode; score: ReactNode; scoreLabel?: ReactNode; tiles?: { k: ReactNode; v: ReactNode; cls?: string }[]; children?: ReactNode; onAgain: () => void; onSetup?: () => void;
}) {
  const t = useT();
  const { scores, lower } = useContext(GameHistoryCtx);
  const best = scores.length ? (lower ? Math.min(...scores) : Math.max(...scores)) : null;
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  return (
    <div className="col fade-in">
      <div className="panel">
        <div className="result-hero">
          <div>
            <div className="muted" style={{ fontSize: 13 }}>{title ?? t('Final score', 'Son skor')}</div>
            <div className="score">{score}</div>
            {scoreLabel && <div className="lbl2">{scoreLabel}</div>}
          </div>
          <div className="vs">
            {best !== null && <div>{t('Your best', 'En iyiniz')}<b className="gold">{fmt(best, Math.abs(best) < 100 && !Number.isInteger(best) ? 1 : 0)}</b></div>}
            {avg !== null && <div>{t('Your average', 'Ortalamanız')}<b>{fmt(avg, Math.abs(avg) < 100 ? 1 : 0)}</b></div>}
            {scores.length > 0 && <div>{t('Runs', 'Oyun')}<b>{scores.length}</b></div>}
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            {onSetup && <button className="btn" onClick={onSetup}>{t('Change settings', 'Ayarları değiştir')}</button>}
            <button className="btn primary lg" onClick={onAgain}>{t('Play again', 'Tekrar oyna')}</button>
          </div>
        </div>
      </div>
      {tiles && <Tiles items={tiles} />}
      {children}
    </div>
  );
}
