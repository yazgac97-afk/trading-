// Generic online-assessment runner for the Company Assessments: sections with their own clock (whole section or
// per question), free or one-way navigation, typed or multiple-choice answers, +1 / −1 / 0 scoring and a full
// review with solutions.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { B, GameProps } from '../catalog';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { fmt, mmss } from '../lib/util';
import { Countdown, MathText, NumBox, ResultScreen, Seg, useNow } from '../ui/kit';
import { FIRMS, type FirmConf, type Item, type SectionDef } from './firms';

export default function Assessment({ gameId, onFinish }: GameProps) {
  const t = useT();
  const firm = FIRMS[gameId];
  const [mode, setMode] = useState(() => loadPrefs(gameId, { mode: firm.modes ? firm.modes[0].id : 'full' }).mode);
  const [run, setRun] = useState(0);
  const conf: FirmConf = useMemo(() => (firm.modes ? { ...firm, sections: firm.modes.find((m) => m.id === mode)!.sections } : firm), [firm, mode]);
  if (!run) {
    return (
      <div className="panel col" style={{ maxWidth: 760 }}>
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        {firm.modes && <Seg value={mode} options={firm.modes.map((m) => ({ v: m.id, label: t(m.label[0], m.label[1]) }))} onChange={setMode} />}
        {conf.sections.map((s, i) => (
          <div key={i} className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--line)', padding: '6px 0' }}>
            <b>{t(s.title[0], s.title[1])}</b>
            <span className="muted">{s.count} {t('questions', 'soru')} · {s.clock.kind === 'per' ? t(`${s.clock.secs} s each`, `soru başı ${s.clock.secs} sn`) : mmss(s.clock.secs)} · {s.mc ? t('multiple choice', 'çoktan seçmeli') : t('typed', 'yazarak')} · {s.nav === 'free' ? t('free navigation', 'serbest gezinme') : t('no going back', 'geri dönüş yok')} · +{s.right}/{s.wrong}</span>
          </div>
        ))}
        {conf.note && <p className="muted" style={{ fontSize: 12.5 }}>{t(conf.note[0], conf.note[1])}</p>}
        <div><button className="btn primary lg" onClick={() => { savePrefs(gameId, { mode }); setRun(1); }}>{t('Start', 'Başla')}</button></div>
      </div>
    );
  }
  return <Runner key={run} conf={conf} label={firm.modes ? mode : 'full'} onDone={onFinish} onAgain={() => setRun((k) => k + 1)} onSetup={() => setRun(0)} />;
}

interface Ans { given: string; ok: boolean | null; secs: number }

function Runner({ conf, label, onDone, onAgain, onSetup }: { conf: FirmConf; label: string; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const sections = useMemo(() => conf.sections.map((s) => ({ def: s, items: s.make() })), [conf]);
  const [si, setSi] = useState(0);
  const [answers, setAnswers] = useState<Ans[][]>(() => sections.map((s) => s.items.map(() => ({ given: '', ok: null, secs: 0 }))));
  const [cur, setCur] = useState(0);
  const [draft, setDraft] = useState('');
  const [endAt, setEndAt] = useState(() => Date.now() + (sections[0].def.clock.kind === 'global' ? sections[0].def.clock.secs : sections[0].def.clock.secs) * 1000);
  const [shownAt, setShownAt] = useState(Date.now());
  const [done, setDone] = useState(false);
  const now = useNow(250, !done);
  const reported = useRef(false);
  const sec = sections[si];
  const def = sec.def;

  const judge = (it: Item, s: string): boolean | null => (s.trim() ? it.check(s) : null);
  const setAnswer = (k: number, s: string) => setAnswers((A) => A.map((row, r) => (r !== si ? row : row.map((a, j) => (j === k ? { given: s, ok: judge(sec.items[k], s), secs: a.secs + (Date.now() - shownAt) / 1000 } : a)))));

  const nextSection = () => {
    if (si + 1 >= sections.length) { setDone(true); return; }
    const n = si + 1; setSi(n); setCur(0); setDraft('');
    setEndAt(Date.now() + sections[n].def.clock.secs * 1000); setShownAt(Date.now());
  };
  const advance = () => {
    // one-way sections move on; the per-question clock restarts
    if (cur + 1 >= sec.items.length) { nextSection(); return; }
    setCur(cur + 1); setDraft(''); setShownAt(Date.now());
    if (def.clock.kind === 'per') setEndAt(Date.now() + def.clock.secs * 1000);
  };
  // timeouts
  useEffect(() => {
    if (done || now < endAt) return;
    if (def.clock.kind === 'per') advance(); else nextSection();
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  const submitTyped = () => {
    if (def.nav === 'free') { setAnswer(cur, draft); if (cur + 1 < sec.items.length) { setCur(cur + 1); setDraft(answers[si][cur + 1]?.given ?? ''); } return; }
    setAnswer(cur, draft); const ok = judge(sec.items[cur], draft); if (def.feedback) ok ? sfx.good() : sfx.bad(); advance();
  };
  const choose = (c: string) => {
    if (def.nav === 'free') { setAnswer(cur, answers[si][cur].given === c ? '' : c); return; }
    setAnswer(cur, c); advance();
  };

  const scores = sections.map((s, r) => answers[r].reduce((acc, a) => acc + (a.ok === true ? s.def.right : a.ok === false ? s.def.wrong : 0), 0));
  const total = scores.reduce((a, b) => a + b, 0);
  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true;
      const right = answers.flat().filter((a) => a.ok).length, wrong = answers.flat().filter((a) => a.ok === false).length;
      onDone({ score: total, label, detail: `${right} ✓ / ${wrong} ✗ · ${sections.map((s, r) => `${s.def.title[0]} ${scores[r]}`).join(' · ')}` });
    }
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done) {
    return (
      <ResultScreen score={fmt(total)} scoreLabel={conf.target ? `${t('Target', 'Hedef')}: ${conf.target}` : undefined} onAgain={onAgain} onSetup={onSetup}
        tiles={sections.map((s, r) => ({ k: t(s.def.title[0], s.def.title[1]), v: `${scores[r]} / ${s.items.length * s.def.right}` }))}>
        {sections.map((s, r) => (
          <div className="panel" key={r}>
            <div className="panel-h">{t(s.def.title[0], s.def.title[1])}</div>
            {s.items.map((it, k) => { const a = answers[r][k]; return (
              <details key={k} style={{ borderBottom: '1px solid var(--line)', padding: '6px 0' }}>
                <summary style={{ cursor: 'pointer' }}><span className={a.ok === true ? 'up' : a.ok === false ? 'down' : 'faint'}>{a.ok === true ? '✓' : a.ok === false ? '✗' : '–'}</span> <b>{k + 1}.</b> <MathText text={t(it.text[0], it.text[1]).slice(0, 140) + (t(it.text[0], it.text[1]).length > 140 ? '…' : '')} /></summary>
                <div className="col" style={{ gap: 4, padding: '6px 0 4px 18px' }}>
                  <div><MathText text={t(it.text[0], it.text[1])} /></div>
                  <div>{t('You', 'Siz')}: <b className="mono">{a.given || '—'}</b> · {t('Answer', 'Cevap')}: <b className="mono gold">{it.answer}</b></div>
                  {it.sol && <div className="muted" style={{ whiteSpace: 'pre-wrap' }}><MathText text={t(it.sol[0], it.sol[1])} /></div>}
                </div>
              </details>); })}
          </div>
        ))}
      </ResultScreen>
    );
  }

  const it = sec.items[cur];
  const answered = answers[si].filter((a) => a.given.trim()).length;
  return (
    <div className="col" style={{ maxWidth: 860, margin: '0 auto' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span><b>{t(def.title[0], def.title[1])}</b> {sections.length > 1 && <span className="faint">({si + 1}/{sections.length})</span>}</span>
        <Countdown endAt={endAt} now={now} warn={def.clock.kind === 'per' ? 8 : 30} />
        <span className="mono">{cur + 1} / {sec.items.length}{def.nav === 'free' ? ` · ${answered} ${t('answered', 'cevaplı')}` : ''}</span>
        {def.nav === 'free' && <button className="btn sm" onClick={() => { if (confirm(t('Submit this section?', 'Bu bölüm teslim edilsin mi?'))) nextSection(); }}>{t('Submit section', 'Bölümü teslim et')}</button>}
      </div>
      {def.nav === 'free' && <div className="qnav">{sec.items.map((_, k) => <button key={k} className={`${k === cur ? 'cur' : ''} ${answers[si][k].given.trim() ? 'ans' : ''}`} onClick={() => { if (!def.mc) setAnswer(cur, draft); setCur(k); setDraft(answers[si][k].given); }}>{k + 1}</button>)}</div>}
      <div className="panel">
        {it.tag && <div className="row" style={{ gap: 6, marginBottom: 6 }}><span className="pill">{t(it.tag[0], it.tag[1])}</span></div>}
        <div style={{ fontSize: it.big ? 28 : 16.5, lineHeight: 1.55, textAlign: it.big ? 'center' : undefined, fontFamily: it.big ? 'Roboto Mono, monospace' : undefined, padding: it.big ? '14px 0' : undefined }}><MathText text={t(it.text[0], it.text[1])} /></div>
        <div style={{ marginTop: 12 }}>
          {def.mc && it.choices ? (
            <div className="choices">{it.choices.map((c) => <button key={c} className={`btn ${answers[si][cur].given === c ? 'sel' : ''}`} onClick={() => choose(c)}>{c}</button>)}</div>
          ) : (
            <div className="row"><div className="grow"><NumBox value={draft} onChange={setDraft} onEnter={submitTyped} autoFocus big placeholder={it.placeholder ? t(it.placeholder[0], it.placeholder[1]) : ''} /></div>
              <button className="btn primary lg" onClick={submitTyped}>{def.nav === 'free' ? t('Save', 'Kaydet') : t('Save and proceed', 'Kaydet ve ilerle')}</button></div>
          )}
        </div>
        {def.nav === 'free' && (
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
            <button className="btn" disabled={cur === 0} onClick={() => { if (!def.mc) setAnswer(cur, draft); setCur(cur - 1); setDraft(answers[si][cur - 1].given); }}>← {t('Previous', 'Önceki')}</button>
            <button className="btn" disabled={cur === sec.items.length - 1} onClick={() => { if (!def.mc) setAnswer(cur, draft); setCur(cur + 1); setDraft(answers[si][cur + 1].given); }}>{t('Next', 'Sonraki')} →</button>
          </div>
        )}
        {def.nav === 'seq' && def.mc && <div className="row" style={{ justifyContent: 'flex-end', marginTop: 10 }}><button className="btn ghost sm" onClick={advance}>{t('Skip', 'Geç')}</button></div>}
      </div>
    </div>
  );
}
export type { SectionDef, B };
