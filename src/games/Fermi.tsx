/** @jsxImportSource ../mathjsx */
// Fermi Questions: one numeric estimate per round, scored on a log scale.
import { answerNow } from '../lib/gameplay';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { sampleFresh } from '../lib/fresh';
import { BANK, BANK_CATS, CAT_TR, compact, fermiPoints, safeHtml, type Scenario } from '../lib/bank';
import { loadPrefs, savePrefs, useLang, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { fmt, mean, parseNum, sample } from '../lib/util';
import { Countdown, Field, NumBox, ResultScreen, Seg, useNow } from '../ui/kit';
import { useAttemptLog, useMode } from '../lib/mode';
import { ModeNote } from '../ui/train';

interface Row { s: Scenario; guess: number | null; pts: number; factor: number; forfeited?: boolean }

export default function Fermi({ gameId, onFinish }: GameProps) {
  const t = useT();
  const lang = useLang();
  const mode = useMode();
  const [p, setP] = useState(() => loadPrefs(gameId, { rounds: 10, secs: 60, kind: 'both' as 'both' | 'f' | 'g', cat: 'all' }));
  const [qs, setQs] = useState<Scenario[] | null>(null);
  const [runKey, setRunKey] = useState(0);
  const pool = BANK.filter((x) => (p.kind === 'both' || x.k === p.kind) && (p.cat === 'all' || x.c === p.cat));
  const start = () => { savePrefs(gameId, p); setQs(sampleFresh('fermi', pool, Math.min(p.rounds, pool.length), (x) => String(x.id))); setRunKey((k) => k + 1); };

  if (!qs) {
    return (
      <div className="col" style={{ maxWidth: 760 }}><ModeNote extra={mode === 'coach' ? <span>{t('Here: no clock, no forfeit for switching apps, the full estimation guide after each answer.', 'Burada: süre yok, uygulamadan çıkma cezası yok, her cevaptan sonra tam tahmin rehberi.')}</span> : undefined} />
      <div className="panel col">
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        <div className="grid2">
          <Field label={`${t('Rounds', 'Tur')}: ${p.rounds}`}><input type="range" min={5} max={20} value={p.rounds} onChange={(e) => setP({ ...p, rounds: +e.target.value })} style={{ width: '100%' }} /></Field>
          <Field label={`${t('Seconds per round', 'Tur başına saniye')}: ${p.secs}`}><input type="range" min={20} max={300} step={10} value={p.secs} onChange={(e) => setP({ ...p, secs: +e.target.value })} style={{ width: '100%' }} /></Field>
        </div>
        <Field label={t('Question type', 'Soru tipi')}><Seg value={p.kind} options={[{ v: 'both', label: t('Mixed', 'Karışık') }, { v: 'f', label: t('Facts', 'Bilgi') }, { v: 'g', label: t('Guesstimates', 'Tahmin') }]} onChange={(v) => setP({ ...p, kind: v })} /></Field>
        <Field label={t('Category', 'Kategori')}>
          <select className="field" value={p.cat} onChange={(e) => setP({ ...p, cat: e.target.value })}>
            <option value="all">{t('All categories', 'Tüm kategoriler')}</option>
            {BANK_CATS.map((c) => <option key={c} value={c}>{lang === 'tr' ? CAT_TR[c] ?? c : c}</option>)}
          </select>
        </Field>
        <p className="muted">{pool.length} {t('questions in this pool. Questions and explanations are in English.', 'soru var. Sorular ve açıklamalar İngilizce.')}</p>
        <div><button className="btn primary lg" data-go="1" disabled={!pool.length} onClick={start}>{t('Start', 'Başla')}</button></div>
      </div></div>
    );
  }
  return <Run key={runKey} qs={qs} secs={mode === 'coach' ? 0 : p.secs} label={`${qs.length} rounds · ${mode === 'coach' ? 'untimed' : `${p.secs}s`} · ${p.kind}`} onDone={onFinish} onAgain={start} onSetup={() => setQs(null)} />;
}

function Run({ qs, secs, label, onDone, onAgain, onSetup }: { qs: Scenario[]; secs: number; label: string; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const log$ = useAttemptLog();
  const [i, setI] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [val, setVal] = useState('');
  const [shownAt, setShownAt] = useState(Date.now());
  const [endAt, setEndAt] = useState(() => (secs ? Date.now() + secs * 1000 : Infinity));
  const [revealed, setRevealed] = useState<Row | null>(null);
  const tabbed = useRef(false);
  const now = useNow(250, !revealed && rows.length < qs.length);
  const done = rows.length >= qs.length;
  const reported = useRef(false);

  useEffect(() => {
    const h = () => { if (document.hidden && secs) tabbed.current = true; };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, []);

  const lock = (guess: number | null) => {
    const s = qs[i];
    let row: Row;
    if (tabbed.current) row = { s, guess, pts: 0, factor: guess ? fermiPoints(guess, s.a).factor : Infinity, forfeited: true };
    else if (guess === null || !(guess > 0)) row = { s, guess: null, pts: -2, factor: Infinity };
    else { const { pts, factor } = fermiPoints(guess, s.a); row = { s, guess, pts, factor }; }
    tabbed.current = false;
    row.pts >= 4 ? sfx.good() : sfx.bad();
    log$({ k: `fermi:${s.k === 'f' ? 'fact' : 'estimate'}`, d: s.c, q: s.q.slice(0, 160), a: compact(s.a), u: guess !== null ? compact(guess) : '', ok: Number.isFinite(row.factor) && row.factor <= 2, ms: answerNow() - shownAt, c: label });
    setRevealed(row);
  };
  useEffect(() => { if (!revealed && !done && now >= endAt) lock(parseNum(val)); }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => {
    if (!revealed) return;
    setRows((r) => [...r, revealed]); setRevealed(null); setVal('');
    setI((k) => k + 1); setEndAt(secs ? Date.now() + secs * 1000 : Infinity); setShownAt(Date.now());
  };

  const total = useMemo(() => rows.reduce((s, r) => s + r.pts, 0), [rows]);
  const fin = rows.filter((r) => Number.isFinite(r.factor));
  const avgFactor = fin.length ? Math.exp(mean(fin.map((r) => Math.log(r.factor)))) : NaN;
  useEffect(() => {
    if (done && !reported.current) { reported.current = true; onDone({ score: Math.round(total * 10) / 10, label, detail: `avg factor off ×${fmt(avgFactor, 2)}`, extra: { factor: avgFactor } }); }
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done) {
    return (
      <ResultScreen score={fmt(total, 1)} scoreLabel={`${t('Average factor off', 'Ortalama sapma çarpanı')} ×${fmt(avgFactor, 2)} (${t('1× is perfect', '1× mükemmel')})`} onAgain={onAgain} onSetup={onSetup}>
        <div className="panel scroll-x"><table className="t">
          <thead><tr><th>{t('Question', 'Soru')}</th><th className="r">{t('You', 'Siz')}</th><th className="r">{t('Answer', 'Cevap')}</th><th className="r">×</th><th className="r">{t('Pts', 'Puan')}</th></tr></thead>
          <tbody>{rows.map((r, k) => <tr key={k}><td>{r.s.q}</td><td className="r mono">{r.guess !== null ? compact(r.guess) : '—'}</td><td className="r mono">{compact(r.s.a)}</td><td className="r mono">{Number.isFinite(r.factor) ? fmt(r.factor, 2) : '—'}</td><td className={`r mono ${r.pts >= 4 ? 'up' : r.pts <= 0 ? 'down' : ''}`}>{fmt(r.pts, 1)}</td></tr>)}</tbody>
        </table></div>
      </ResultScreen>
    );
  }

  const s = qs[i];
  return (
    <div className="col" style={{ maxWidth: 760, margin: '0 auto' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="mono">{t('Round', 'Tur')} {i + 1} / {qs.length}</span>
        {!revealed && (Number.isFinite(endAt) ? <Countdown endAt={endAt} now={now} warn={10} /> : <span className="faint">{t('untimed', 'süresiz')}</span>)}
        <span className="mono">{t('Points', 'Puan')} <b>{fmt(total, 1)}</b></span>
      </div>
      <div className="panel">
        <div className="row" style={{ gap: 6 }}><span className={`pill ${s.k === 'f' ? '' : 'acc'}`}>{s.k === 'f' ? t('Fact', 'Bilgi') : t('Guesstimate', 'Tahmin')}</span><span className="pill">{s.c}</span></div>
        <h2 style={{ fontSize: 20 }}>{s.q}</h2>
        {!revealed ? (
          <div className="col">
            <div className="row"><div className="grow"><NumBox value={val} onChange={setVal} onEnter={() => lock(parseNum(val))} big autoFocus placeholder={t('e.g. 2.5M, 80000, 3e6', 'örn. 2.5M, 80000, 3e6')} /></div><button className="btn primary lg" onClick={() => lock(parseNum(val))}>{t('Lock in', 'Kilitle')}</button></div>
            <div className="muted" style={{ fontSize: 12.5 }}>{t('You can type k / M / B (2.5M = 2,500,000). Leaving it blank costs 2 points; switching away from the app forfeits the round.', 'k / M / B yazabilirsiniz (2.5M = 2.500.000). Boş bırakmak 2 puan kaybettirir; uygulamadan çıkmak turu yakar.')}</div>
          </div>
        ) : (
          <div className="col fade-in">
            <div className="tiles">
              <div className="tile"><div className="k">{t('Your answer', 'Cevabınız')}</div><div className="v">{revealed.guess !== null ? compact(revealed.guess) : '—'}</div></div>
              <div className="tile"><div className="k">{t('Answer', 'Cevap')}</div><div className="v gold">{compact(s.a)}</div></div>
              <div className="tile"><div className="k">{t('Factor off', 'Sapma çarpanı')}</div><div className="v">{Number.isFinite(revealed.factor) ? `×${fmt(revealed.factor, 2)}` : '—'}</div></div>
              <div className="tile"><div className="k">{t('Points', 'Puan')}</div><div className={`v ${revealed.pts >= 4 ? 'up' : 'down'}`}>{fmt(revealed.pts, 1)}</div></div>
            </div>
            {revealed.forfeited && <div className="banner bad">{t('Round forfeited: the app was left during the round.', 'Tur yandı: tur sırasında uygulamadan çıkıldı.')}</div>}
            {s.g && <div className="panel tight" style={{ background: 'var(--panel2)' }} dangerouslySetInnerHTML={{ __html: safeHtml(s.g) }} />}
            <div><button className="btn primary" onClick={next} autoFocus>{i + 1 < qs.length ? t('Next question', 'Sonraki soru') : t('See results', 'Sonuçları gör')}</button></div>
          </div>
        )}
      </div>
    </div>
  );
}
