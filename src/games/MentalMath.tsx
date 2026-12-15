// Mental Math Practice (Integers / Decimals / Fractions / Full / Custom) and the firm Math Tests
// (Akuna Capital, All Options, Flow Traders). One question at a time, no skipping, +1 / −1.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { choices, genPreset, genQ, isCorrect, PRESET, type GenOpts, type MathQ, type Op } from '../lib/mathgen';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { fmt, mean, mmss, parseNum } from '../lib/util';
import { Check, Countdown, Field, Keypad, NumBox, ResultScreen, Seg, useNow } from '../ui/kit';

type Fmt = 'open' | 'mc';
interface Conf { minutes: number; format: Fmt; count?: number; target?: number; custom?: GenOpts; preset?: keyof typeof PRESET }

const TARGETS: Record<string, Record<number, number>> = {
  'mm-int': { 2: 30, 6: 90, 8: 120 }, 'mm-dec': { 2: 10, 6: 30, 8: 40 }, 'mm-frac': { 2: 10, 6: 30, 8: 40 }, 'mm-full': { 2: 15, 6: 45, 8: 60 },
};
const FIRM: Record<string, Conf> = {
  'mt-akuna': { minutes: 8, format: 'open', count: 80, target: 56, preset: 'firm' },
  'mt-ao': { minutes: 8, format: 'mc', count: 80, preset: 'firm' },
  'mt-flow': { minutes: 6, format: 'mc', count: 60, preset: 'firm' },
};
const PRESET_OF: Record<string, keyof typeof PRESET> = { 'mm-int': 'int', 'mm-dec': 'dec', 'mm-frac': 'frac', 'mm-full': 'full' };

interface Answered { q: MathQ; given: string; ok: boolean; ms: number }

export default function MentalMath({ gameId, onFinish }: GameProps) {
  const t = useT();
  const firm = FIRM[gameId];
  const isCustom = gameId === 'mm-custom';
  const [prefs, setPrefs] = useState(() => loadPrefs(gameId, {
    minutes: isCustom ? 3 : 2, format: 'open' as Fmt,
    custom: { ...PRESET.int, ops: ['+', '-', '×', '÷'] as Op[], addRange: [10, 999] as [number, number], mulRange: [2, 99] as [number, number], decShare: 0.2, decPlaces: 1 as 1 | 2, fractions: false, missing: false, percent: false, extras: false },
  }));
  const [phase, setPhase] = useState<'setup' | 'play'>('setup');
  const [conf, setConf] = useState<Conf | null>(null);
  const [runKey, setRunKey] = useState(0);

  const start = () => {
    savePrefs(gameId, prefs);
    if (firm) setConf(firm);
    else if (isCustom) setConf({ minutes: prefs.minutes, format: prefs.format, custom: prefs.custom });
    else setConf({ minutes: prefs.minutes, format: prefs.format, target: TARGETS[gameId]?.[prefs.minutes], preset: PRESET_OF[gameId] });
    setPhase('play');
  };

  if (phase === 'setup') {
    const c = prefs.custom;
    const setC = (p: Partial<GenOpts>) => setPrefs({ ...prefs, custom: { ...c, ...p } });
    const toggleOp = (op: Op) => setC({ ops: c.ops.includes(op) ? (c.ops.length > 1 ? c.ops.filter((x) => x !== op) : c.ops) : [...c.ops, op] });
    return (
      <div className="col" style={{ maxWidth: 760 }}>
        <div className="panel col">
          <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
          {firm ? (
            <p>{t(
              `${firm.count} questions in ${firm.minutes} minutes, ${firm.format === 'open' ? 'typed answers' : 'four answer choices'}, one at a time with no going back. +1 for a right answer, −1 for a wrong one, 0 for questions you do not reach.${firm.target ? ` Target: ${firm.target}.` : ''}`,
              `${firm.minutes} dakikada ${firm.count} soru, ${firm.format === 'open' ? 'cevabı kendiniz yazıyorsunuz' : 'dört şıklı'}, tek tek ve geri dönüş yok. Doğru +1, yanlış −1, ulaşamadığınız soru 0.${firm.target ? ` Hedef: ${firm.target}.` : ''}`)}</p>
          ) : (
            <>
              <Field label={t('Duration', 'Süre')}>
                {isCustom ? (
                  <div className="row"><input type="range" min={1} max={15} value={prefs.minutes} onChange={(e) => setPrefs({ ...prefs, minutes: +e.target.value })} style={{ flex: 1 }} /><span className="mono">{prefs.minutes} {t('min', 'dk')}</span></div>
                ) : <Seg value={prefs.minutes} options={[2, 6, 8].map((m) => ({ v: m, label: `${m} ${t('min', 'dk')}` }))} onChange={(v) => setPrefs({ ...prefs, minutes: v })} />}
              </Field>
              <Field label={t('Answer format', 'Cevap biçimi')}>
                <Seg value={prefs.format} options={[{ v: 'open', label: t('Open ended (type)', 'Açık uçlu (yaz)') }, { v: 'mc', label: t('Multiple choice', 'Çoktan seçmeli') }]} onChange={(v) => setPrefs({ ...prefs, format: v })} />
              </Field>
              {!isCustom && TARGETS[gameId] && <p className="muted">{t('Target', 'Hedef')}: <b className="mono">{TARGETS[gameId][prefs.minutes]}</b> · {t('endless stream, no skipping, +1 / −1', 'sınırsız akış, atlama yok, +1 / −1')}</p>}
              {isCustom && (
                <>
                  <Field label={t('Operators', 'İşlemler')}>
                    <div className="row">{(['+', '-', '×', '÷'] as Op[]).map((op) => <button key={op} className={`btn sm ${c.ops.includes(op) ? 'sel' : ''}`} onClick={() => toggleOp(op)}>{op === '-' ? '−' : op}</button>)}</div>
                  </Field>
                  <div className="grid2">
                    <Field label={t('+ / − range', '+ / − aralığı')}>
                      <div className="row"><NumBox value={String(c.addRange[0])} onChange={(s) => setC({ addRange: [Math.max(0, +s || 0), c.addRange[1]] })} width={100} /> – <NumBox value={String(c.addRange[1])} onChange={(s) => setC({ addRange: [c.addRange[0], Math.max(1, +s || 1)] })} width={100} /></div>
                    </Field>
                    <Field label={t('× / ÷ range', '× / ÷ aralığı')}>
                      <div className="row"><NumBox value={String(c.mulRange[0])} onChange={(s) => setC({ mulRange: [Math.max(1, +s || 1), c.mulRange[1]] })} width={100} /> – <NumBox value={String(c.mulRange[1])} onChange={(s) => setC({ mulRange: [c.mulRange[0], Math.max(2, +s || 2)] })} width={100} /></div>
                    </Field>
                  </div>
                  <Field label={`${t('Share with decimals', 'Ondalıklı soru payı')}: ${Math.round(c.decShare * 100)}%`}>
                    <input type="range" min={0} max={100} step={5} value={Math.round(c.decShare * 100)} onChange={(e) => setC({ decShare: +e.target.value / 100 })} style={{ width: '100%' }} />
                  </Field>
                  <div className="row">
                    <span className="muted">{t('Decimal places', 'Ondalık basamak')}</span>
                    <Seg value={c.decPlaces} options={[{ v: 1, label: '1' }, { v: 2, label: '2' }]} onChange={(v) => setC({ decPlaces: v })} />
                    <Check checked={c.fractions} onChange={(b) => setC({ fractions: b })}>{t('Fractions', 'Kesirler')}</Check>
                    <Check checked={c.missing} onChange={(b) => setC({ missing: b })}>{t('Missing operand', 'Eksik terim')}</Check>
                    <Check checked={c.percent} onChange={(b) => setC({ percent: b })}>{t('Percentages', 'Yüzdeler')}</Check>
                  </div>
                </>
              )}
            </>
          )}
          <div className="muted" style={{ fontSize: 12.5 }}>{t('Fractions can be typed as 3/4 or 5 1/2. No calculator; pen and paper are fine.', 'Kesirleri 3/4 veya 5 1/2 olarak yazabilirsiniz. Hesap makinesi yok; kâğıt kalem serbest.')}</div>
          <div><button className="btn primary lg" onClick={start}>{t('Start', 'Başla')}</button></div>
        </div>
      </div>
    );
  }
  return <Runner key={runKey} conf={conf!} onDone={onFinish} onAgain={() => setRunKey((k) => k + 1)} onSetup={() => setPhase('setup')} />;
}

function Runner({ conf, onDone, onAgain, onSetup }: { conf: Conf; onDone: (r: { score: number; label: string; detail: string }) => void; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const gen = useMemo(() => () => (conf.custom ? genQ(conf.custom) : genPreset(conf.preset!)), [conf]);
  const [endAt] = useState(() => Date.now() + conf.minutes * 60_000);
  const [q, setQ] = useState<MathQ>(gen);
  const [opts, setOpts] = useState<string[]>(() => []);
  const [val, setVal] = useState('');
  const [log, setLog] = useState<Answered[]>([]);
  const [shownAt, setShownAt] = useState(Date.now());
  const [flash, setFlash] = useState<'' | 'flash-up' | 'flash-down'>('');
  const [over, setOver] = useState(false);
  const now = useNow(250, !over);
  const reported = useRef(false);

  useEffect(() => { if (conf.format === 'mc') setOpts(choices(q)); }, [q, conf.format]);
  const finished = over || now >= endAt || (conf.count !== undefined && log.length >= conf.count);
  useEffect(() => { if (finished && !over) setOver(true); }, [finished, over]);

  const score = log.filter((a) => a.ok).length - log.filter((a) => !a.ok).length;
  const label = conf.custom ? `${conf.minutes} min · ${conf.format} · ${conf.custom.ops.join('')}${conf.custom.fractions ? ' frac' : ''}${conf.custom.decShare ? ` dec${Math.round(conf.custom.decShare * 100)}%` : ''}` : `${conf.count ? `${conf.count}q · ` : ''}${conf.minutes} min · ${conf.format === 'open' ? 'open' : 'multiple choice'}`;

  useEffect(() => {
    if (over && !reported.current) {
      reported.current = true;
      const ok = log.filter((a) => a.ok).length;
      onDone({ score, label, detail: `${ok} ✓ / ${log.length - ok} ✗ · ${fmt(mean(log.map((a) => a.ms)) / 1000, 1)} s/q${conf.target ? ` · target ${conf.target}` : ''}` });
    }
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (given: string) => {
    if (over || !given.trim()) return;
    const ok = isCorrect(q, parseNum(given));
    ok ? sfx.good() : sfx.bad();
    setFlash(ok ? 'flash-up' : 'flash-down');
    setLog((l) => [...l, { q, given, ok, ms: Date.now() - shownAt }]);
    setVal(''); setQ(gen()); setShownAt(Date.now());
    setTimeout(() => setFlash(''), 400);
  };

  if (over) {
    const ok = log.filter((a) => a.ok).length;
    const byOp = new Map<string, number[]>();
    for (const a of log) { const k = `${a.q.kind}:${a.q.op}`; (byOp.get(k) || byOp.set(k, []).get(k)!).push(a.ms); }
    return (
      <ResultScreen
        score={score} scoreLabel={conf.target ? `${t('Target', 'Hedef')} ${conf.target} · ${score >= conf.target ? t('target reached', 'hedefe ulaşıldı') : t('below target', 'hedefin altında')}` : undefined}
        tiles={[{ k: t('Correct', 'Doğru'), v: ok, cls: 'up' }, { k: t('Wrong', 'Yanlış'), v: log.length - ok, cls: 'down' }, { k: t('Answered', 'Cevaplanan'), v: log.length }, { k: t('Sec / question', 'Sn / soru'), v: fmt(mean(log.map((a) => a.ms)) / 1000, 1) }]}
        onAgain={onAgain} onSetup={onSetup}
      >
        <div className="panel scroll-x">
          <div className="panel-h">{t('Average time by question type', 'Soru tipine göre ortalama süre')}</div>
          <table className="t"><thead><tr><th>{t('Type', 'Tip')}</th><th className="r">n</th><th className="r">{t('Avg s', 'Ort. sn')}</th></tr></thead>
            <tbody>{[...byOp.entries()].sort((a, b) => mean(b[1]) - mean(a[1])).map(([k, ms]) => <tr key={k}><td className="mono">{k.replace('int:', t('integer ', 'tam sayı ')).replace('dec:', t('decimal ', 'ondalık ')).replace('frac:', t('fraction ', 'kesir ')).replace('pct:%', t('percent', 'yüzde'))}</td><td className="r mono">{ms.length}</td><td className="r mono">{fmt(mean(ms) / 1000, 1)}</td></tr>)}</tbody></table>
        </div>
        <div className="panel scroll-x">
          <div className="panel-h">{t('Review', 'İnceleme')}</div>
          <table className="t"><thead><tr><th>#</th><th>{t('Question', 'Soru')}</th><th className="r">{t('You', 'Siz')}</th><th className="r">{t('Answer', 'Cevap')}</th><th className="r">s</th></tr></thead>
            <tbody>{log.map((a, i) => <tr key={i}><td className="faint">{i + 1}</td><td className="mono">{a.q.text}</td><td className={`r mono ${a.ok ? 'up' : 'down'}`}>{a.given}</td><td className="r mono">{a.q.display}</td><td className="r mono faint">{fmt(a.ms / 1000, 1)}</td></tr>)}</tbody></table>
        </div>
      </ResultScreen>
    );
  }

  return (
    <div className="col" style={{ maxWidth: 620, margin: '0 auto' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <Countdown endAt={endAt} now={now} warn={15} />
        <span className="mono">{conf.count ? `${log.length + 1} / ${conf.count}` : `#${log.length + 1}`}</span>
        <span className="mono">{t('Score', 'Skor')} <b className={score >= 0 ? 'up' : 'down'}>{score}</b>{conf.target ? <span className="faint"> / {conf.target}</span> : null}</span>
      </div>
      <div className={`panel ${flash}`}>
        <div className="qbig">{q.text.includes('?') ? q.text : `${q.text} = ?`}</div>
        {conf.format === 'open' ? (
          <div className="col">
            <div className="row"><div className="grow"><NumBox value={val} onChange={setVal} onEnter={() => submit(val)} big autoFocus padOnly placeholder={q.frac ? 'a/b' : ''} /></div><button className="btn primary lg" onClick={() => submit(val)}>↵</button></div>
            <Keypad value={val} onChange={setVal} onEnter={() => submit(val)} allowFrac={!!q.frac || q.kind === 'frac'} />
          </div>
        ) : (
          <div className="choices">{opts.map((o, i) => <button key={o + i} className="btn" onClick={() => submit(o)}>{o}</button>)}</div>
        )}
      </div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="faint" style={{ fontSize: 12 }}>{t('Elapsed', 'Geçen')} {mmss((now - (endAt - conf.minutes * 60_000)) / 1000)}</span>
        <button className="btn sm ghost" onClick={() => setOver(true)}>{t('Finish now', 'Şimdi bitir')}</button>
      </div>
    </div>
  );
}
