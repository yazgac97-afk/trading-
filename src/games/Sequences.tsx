// Sequences Practice (Easy / Medium / Hard) and the firm Sequences Tests (Akuna Capital typed with letters,
// All Options and Flow Traders multiple choice). Free navigation, skip = 0, +1 / −1.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../catalog';
import { genSeq, normSeqAnswer, reduceFrac, seqChoices, type Level, type SeqQ } from '../lib/seqgen';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { sfx } from '../lib/sound';
import { pick } from '../lib/util';
import { Countdown, NumBox, ResultScreen, Seg, useNow } from '../ui/kit';

interface Conf { count: number; minutes: number; typed: boolean; levels: Level[]; letters: boolean; target?: number }
const FIRM: Record<string, Conf> = {
  'st-akuna': { count: 24, minutes: 12, typed: true, levels: ['medium', 'medium', 'hard', 'easy'], letters: true, target: 14 },
  'st-ao': { count: 26, minutes: 25, typed: false, levels: ['easy', 'medium', 'medium', 'hard'], letters: false },
  'st-flow': { count: 26, minutes: 25, typed: false, levels: ['easy', 'medium', 'hard', 'hard'], letters: false },
};
const LEVEL: Record<string, Level> = { 'seq-easy': 'easy', 'seq-med': 'medium', 'seq-hard': 'hard' };
const TARGET: Record<Level, [number, number]> = { easy: [12, 24], medium: [11, 21], hard: [8, 16] };

export default function Sequences({ gameId, onFinish }: GameProps) {
  const t = useT();
  const firm = FIRM[gameId];
  const level = LEVEL[gameId];
  const [prefs, setPrefs] = useState(() => loadPrefs(gameId, { full: false }));
  const [conf, setConf] = useState<Conf | null>(null);
  const [runKey, setRunKey] = useState(0);
  const start = () => {
    savePrefs(gameId, prefs);
    setConf(firm ?? { count: prefs.full ? 26 : 13, minutes: prefs.full ? 25 : 12.5, typed: false, levels: [level], letters: false, target: TARGET[level][prefs.full ? 1 : 0] });
  };
  if (!conf) {
    return (
      <div className="panel col" style={{ maxWidth: 720 }}>
        <div className="panel-h">{t('Setup', 'Ayarlar')}</div>
        {firm ? (
          <p>{t(
            `${firm.count} questions in ${firm.minutes} minutes, ${firm.typed ? 'typed answers (numbers and letters)' : 'multiple choice'}. Move freely between questions; a skipped question scores 0, a right answer +1, a wrong one −1.${firm.target ? ` Aim for ${firm.target}+.` : ''}`,
            `${firm.minutes} dakikada ${firm.count} soru, ${firm.typed ? 'cevabı yazarak (sayı ve harf)' : 'çoktan seçmeli'}. Sorular arasında serbestçe gezinin; boş soru 0, doğru +1, yanlış −1.${firm.target ? ` Hedef ${firm.target}+.` : ''}`)}</p>
        ) : (
          <>
            <Seg value={prefs.full} options={[{ v: false, label: t('Quick · 13 q · 12.5 min', 'Kısa · 13 soru · 12,5 dk') }, { v: true, label: t('Full · 26 q · 25 min', 'Tam · 26 soru · 25 dk') }]} onChange={(v) => setPrefs({ full: v })} />
            <p className="muted">{t('Target', 'Hedef')}: <b className="mono">{TARGET[level][prefs.full ? 1 : 0]}</b> · {t('multiple choice, free navigation, skip = 0', 'çoktan seçmeli, serbest gezinme, boş = 0')}</p>
          </>
        )}
        <div><button className="btn primary lg" onClick={start}>{t('Start', 'Başla')}</button></div>
      </div>
    );
  }
  return <Test key={runKey} conf={conf} onDone={onFinish} onAgain={() => setRunKey((k) => k + 1)} onSetup={() => setConf(null)} />;
}

function Test({ conf, onDone, onAgain, onSetup }: { conf: Conf; onDone: GameProps['onFinish']; onAgain: () => void; onSetup: () => void }) {
  const t = useT();
  const qs = useMemo<{ q: SeqQ; opts: string[] }[]>(() => {
    const seen = new Set<string>();
    const out: { q: SeqQ; opts: string[] }[] = [];
    let guard = 0;
    while (out.length < conf.count && guard++ < 500) {
      const lv = conf.levels.length === 1 ? conf.levels[0] : pick(conf.levels);
      const q = genSeq(lv, { letters: conf.letters });
      const key = q.terms.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ q, opts: conf.typed ? [] : seqChoices(q) });
    }
    // easier first, like the real tests
    const rank = { easy: 0, medium: 1, hard: 2 } as const;
    return out.sort((a, b) => rank[a.q.level] - rank[b.q.level]);
  }, [conf]);
  const [endAt] = useState(() => Date.now() + conf.minutes * 60_000);
  const [ans, setAns] = useState<string[]>(() => qs.map(() => ''));
  const [cur, setCur] = useState(0);
  const [over, setOver] = useState(false);
  const now = useNow(500, !over);
  const reported = useRef(false);
  useEffect(() => { if (!over && now >= endAt) setOver(true); }, [now, endAt, over]);

  const correct = (i: number) => {
    const a = ans[i]; if (!a.trim()) return null;
    const q = qs[i].q;
    if (q.kind === 'frac') return reduceFrac(normSeqAnswer(a)) === reduceFrac(normSeqAnswer(q.answer));
    return normSeqAnswer(a) === normSeqAnswer(q.answer);
  };
  const results = qs.map((_, i) => correct(i));
  const nOk = results.filter((r) => r === true).length, nBad = results.filter((r) => r === false).length;
  const score = nOk - nBad;
  useEffect(() => {
    if (over && !reported.current) {
      reported.current = true;
      onDone({ score, label: `${conf.count}q · ${conf.minutes} min · ${conf.typed ? 'typed' : 'MC'}`, detail: `${nOk} ✓ / ${nBad} ✗ / ${conf.count - nOk - nBad} skipped${conf.target ? ` · target ${conf.target}` : ''}` });
      score >= (conf.target ?? Infinity) ? sfx.good() : undefined;
    }
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  if (over) {
    return (
      <ResultScreen score={score} scoreLabel={conf.target ? `${t('Target', 'Hedef')} ${conf.target}` : undefined}
        tiles={[{ k: t('Correct', 'Doğru'), v: nOk, cls: 'up' }, { k: t('Wrong', 'Yanlış'), v: nBad, cls: 'down' }, { k: t('Skipped', 'Boş'), v: conf.count - nOk - nBad }]}
        onAgain={onAgain} onSetup={onSetup}>
        <div className="panel scroll-x">
          <div className="panel-h">{t('Review with the rule behind each sequence', 'Her dizinin kuralıyla inceleme')}</div>
          <table className="t"><thead><tr><th>#</th><th>{t('Sequence', 'Dizi')}</th><th className="r">{t('You', 'Siz')}</th><th className="r">{t('Answer', 'Cevap')}</th><th>{t('Rule', 'Kural')}</th></tr></thead>
            <tbody>{qs.map(({ q }, i) => (
              <tr key={i}><td className="faint">{i + 1}</td><td className="mono">{q.terms.join(', ')}, ?</td>
                <td className={`r mono ${results[i] === true ? 'up' : results[i] === false ? 'down' : 'faint'}`}>{ans[i] || '—'}</td>
                <td className="r mono">{q.answer}</td><td className="muted">{t(q.rule[0], q.rule[1])} <span className="pill">{q.level}</span></td></tr>
            ))}</tbody></table>
        </div>
      </ResultScreen>
    );
  }

  const { q, opts } = qs[cur];
  const setA = (v: string) => setAns((a) => a.map((x, i) => (i === cur ? v : x)));
  return (
    <div className="col" style={{ maxWidth: 760, margin: '0 auto' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <Countdown endAt={endAt} now={now} warn={60} />
        <span className="mono">{ans.filter((a) => a.trim()).length} / {conf.count} {t('answered', 'cevaplı')}</span>
        <button className="btn sm" onClick={() => { if (confirm(t('Submit the test now?', 'Test şimdi teslim edilsin mi?'))) setOver(true); }}>{t('Submit test', 'Testi teslim et')}</button>
      </div>
      <div className="qnav">{qs.map((_, i) => <button key={i} className={`${i === cur ? 'cur' : ''} ${ans[i].trim() ? 'ans' : ''}`} onClick={() => setCur(i)}>{i + 1}</button>)}</div>
      <div className="panel">
        <div className="muted" style={{ fontSize: 12 }}>{t('Question', 'Soru')} {cur + 1} · {q.kind === 'letter' ? t('letters', 'harfler') : q.kind === 'frac' ? t('fractions', 'kesirler') : t('numbers', 'sayılar')}</div>
        <div className="qbig">{q.terms.join(',  ')},  ?</div>
        {conf.typed ? (
          <div className="row"><div className="grow"><NumBox value={ans[cur]} onChange={setA} onEnter={() => setCur((c) => Math.min(qs.length - 1, c + 1))} big autoFocus placeholder={t('next term', 'sonraki terim')} /></div></div>
        ) : (
          <div className="choices">{opts.map((o) => <button key={o} className={`btn ${ans[cur] === o ? 'sel' : ''}`} onClick={() => setA(ans[cur] === o ? '' : o)}>{o}</button>)}</div>
        )}
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
          <button className="btn" disabled={cur === 0} onClick={() => setCur(cur - 1)}>← {t('Previous', 'Önceki')}</button>
          {ans[cur] && <button className="btn ghost sm" onClick={() => setA('')}>{t('Clear (skip)', 'Temizle (boş bırak)')}</button>}
          <button className="btn" disabled={cur === qs.length - 1} onClick={() => setCur(cur + 1)}>{t('Next', 'Sonraki')} →</button>
        </div>
      </div>
    </div>
  );
}
