// Derivatives Exercises: quick sets of 10 with instant feedback and a worked solution after every answer.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { DERIV_SETS, type DQ } from '../lib/derivgen';
import { fresh } from '../lib/fresh';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { parseNum, pick } from '../lib/util';
import { MathText, NumBox, ResultScreen, Seg } from '../ui/kit';

export const derivCorrect = (q: DQ, s: string) => {
  if (typeof q.ans === 'string') return s === q.ans;
  const v = parseNum(s); if (v === null) return false;
  return Math.abs(v - q.ans) <= Math.max(Math.abs(q.ans) * (q.tol ?? 0.005), 0.011);
};

export default function Exercises({ gameId, onFinish }: GameProps) {
  const t = useT();
  const sets = DERIV_SETS[gameId];
  const [set, setSet] = useState(() => loadPrefs(gameId, { set: 'mix' }).set);
  const [run, setRun] = useState(0);
  if (!run) {
    return (
      <div className="panel col" style={{ maxWidth: 760 }}>
        <div className="panel-h">{t('Choose an exercise set', 'Alıştırma seti seçin')}</div>
        <Seg value={set} options={[{ v: 'mix', label: t('Mixed', 'Karışık') }, ...sets.map((s) => ({ v: s.id, label: t(s.name[0], s.name[1]) }))]} onChange={setSet} />
        <p className="muted">{t('10 questions, untimed, with the solution after every answer. Target: 100%.', '10 soru, süresiz, her cevaptan sonra çözüm. Hedef: %100.')}</p>
        <div><button className="btn primary lg" onClick={() => { savePrefs(gameId, { set }); setRun(1); }}>{t('Start', 'Başla')}</button></div>
      </div>
    );
  }
  return <Run key={run} gen={() => { const st = set === 'mix' ? pick(sets) : sets.find((s) => s.id === set)!; return fresh(`deriv:${gameId}:${st.id}`, () => st.gen(), (q) => q.q[0]); }} label={set} onDone={onFinish} onAgain={() => setRun((k) => k + 1)} onSetup={() => setRun(0)} />;
}

function Run({ gen, label, onDone, onAgain, onSetup }: { gen: () => DQ; label: string; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const qs = useMemo(() => Array.from({ length: 10 }, gen), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [val, setVal] = useState('');
  const [res, setRes] = useState<{ given: string; ok: boolean }[]>([]);
  const [shown, setShown] = useState<{ given: string; ok: boolean } | null>(null);
  const reported = useRef(false);
  const done = res.length >= qs.length;
  const answer = (s: string) => { if (shown || !s.trim()) return; const ok = derivCorrect(qs[i], s); ok ? sfx.good() : sfx.bad(); setShown({ given: s, ok }); };
  const next = () => { if (!shown) return; setRes((r) => [...r, shown]); setShown(null); setVal(''); setI(i + 1); };
  const score = res.filter((r) => r.ok).length * 10;
  useEffect(() => { if (done && !reported.current) { reported.current = true; onDone({ score, label, detail: `${score / 10}/10` }); } }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  if (done) return <ResultScreen score={`${score}%`} onAgain={onAgain} onSetup={onSetup} />;
  const q = qs[i];
  return (
    <div className="col" style={{ maxWidth: 820 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}><span className="mono">{i + 1} / 10</span><span className="mono">{t('Correct', 'Doğru')} {res.filter((r) => r.ok).length}</span></div>
      <div className="panel col">
        <div style={{ fontSize: 16.5, lineHeight: 1.55 }}><MathText text={t(q.q[0], q.q[1])} /></div>
        {!shown && (q.choices
          ? <div className="choices">{q.choices.map((c) => <button key={c} className="btn" onClick={() => answer(c)}>{c === 'Buy ETF, sell stocks' ? t(c, 'ETF al, hisse sat') : c === 'Sell ETF, buy stocks' ? t(c, 'ETF sat, hisse al') : c === 'No arbitrage' ? t(c, 'Arbitraj yok') : c}</button>)}</div>
          : <div className="row"><div className="grow"><NumBox value={val} onChange={setVal} onEnter={() => answer(val)} autoFocus big /></div><button className="btn primary lg" onClick={() => answer(val)}>{t('Check', 'Kontrol')}</button></div>)}
        {shown && (
          <div className="col fade-in">
            <div className={`banner ${shown.ok ? 'good' : 'bad'}`}>{shown.ok ? t('Correct', 'Doğru') : t(`Not quite — answer: ${q.ans}`, `Tam değil — cevap: ${q.ans}`)}</div>
            <div className="muted"><MathText text={t(q.sol[0], q.sol[1])} /></div>
            <div><button className="btn primary" onClick={next} autoFocus>{i + 1 < 10 ? t('Next', 'Sonraki') : t('Results', 'Sonuçlar')}</button></div>
          </div>
        )}
      </div>
    </div>
  );
}
