/** @jsxImportSource ../mathjsx */
// Shared training widgets used by the question-based games: mode notes, coach feedback card,
// saved configurations and the "last answer" strip.
import { useEffect, useState, type ReactNode } from 'react';
import type { B } from '../catalog';
import { loadPrefs, savePrefs, useT } from '../lib/store';
import { MODES, useMode } from '../lib/mode';
import { M, MathText } from './kit';
import { useGameplay } from '../lib/gameplay';

/** One line under a setup panel saying which mode is active and what it changes. */
export function ModeNote({ extra }: { extra?: ReactNode }) {
  const t = useT(); const mode = useMode();
  const m = MODES.find((x) => x.id === mode)!;
  return (
    <div className={`mode-note m-${mode}`}>
      <b>{t(m.name[0], m.name[1])}</b>
      <span>{t(m.desc[0], m.desc[1])}</span>
      {extra}
    </div>
  );
}

/** Coach feedback after an answer: right/wrong, the answer, the fastest method and the written method. */
export function CoachCard({ ok, given, answer, fast, std, rule, onNext, autoNext }: {
  ok: boolean; given: string; answer: string; fast?: B; std?: B; rule?: B; onNext: () => void; autoNext?: number;
}) {
  const t = useT(); const gp = useGameplay();
  // per-game "auto next" wins; otherwise Settings → Gameplay decides how long feedback stays
  const auto = autoNext ? autoNext : gp.feedbackMs >= 0 && (ok || !gp.holdOnMistake) ? gp.feedbackMs / 1000 : 0;
  const instant = !autoNext && gp.feedbackMs === 0 && (ok || !gp.holdOnMistake);
  const [left, setLeft] = useState(auto || 0);
  useEffect(() => { if (instant) { const id = setTimeout(onNext, 0); return () => clearTimeout(id); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!auto) return;
    const end = Date.now() + auto * 1000;
    const id = setInterval(() => { const l = Math.max(0, (end - Date.now()) / 1000); setLeft(l); if (l <= 0) { clearInterval(id); onNext(); } }, 100);
    return () => clearInterval(id);
  }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); onNext(); } };
    // attach on the next tick so the Enter that submitted the answer does not also skip the card
    const id = setTimeout(() => window.addEventListener('keydown', h), 50);
    return () => { clearTimeout(id); window.removeEventListener('keydown', h); };
  }, [onNext]);
  return (
    <div className={`coach-card ${ok ? 'ok' : 'bad'}`} role="status">
      <div className="cc-head">
        <b className={ok ? 'up' : 'down'}>{ok ? t('Correct', 'Doğru') : t('Not quite', 'Yanlış')}</b>
        {!ok && <span>{t('You', 'Siz')}: {given ? <M v={given} big /> : '—'}</span>}
        <span>{t('Answer', 'Cevap')}: <b className="gold"><M v={answer} big /></b></span>
        <span className="sp" />
        <button className="btn primary sm" onClick={onNext} autoFocus>{t('Next', 'Sonraki')} ↵{auto >= 1 ? ` (${Math.ceil(left)})` : ''}</button>
      </div>
      {fast && <div className="cc-row"><span className="k">{t('Fastest way', 'En hızlı yol')}</span><span><MathText dfrac text={t(fast[0], fast[1])} /></span></div>}
      {std && <div className="cc-row"><span className="k">{t('Written method', 'Yazılı yöntem')}</span><span className="muted"><MathText dfrac text={t(std[0], std[1])} /></span></div>}
      {rule && <div className="cc-row"><span className="k">{t('Rule', 'Kural')}</span><span><MathText dfrac text={t(rule[0], rule[1])} /></span></div>}
    </div>
  );
}

/** Named, saved configurations for Custom mode (stored with the game's own preferences key). */
export function SavedConfigs<T extends object>({ family, current, onLoad }: { family: string; current: T; onLoad: (c: T) => void }) {
  const t = useT();
  const [list, setList] = useState<{ name: string; conf: T }[]>(() => loadPrefs(`configs.${family}`, { list: [] as { name: string; conf: T }[] }).list);
  const [name, setName] = useState('');
  const save = (l: typeof list) => { setList(l); savePrefs(`configs.${family}`, { list: l }); };
  return (
    <div className="saved-cfg">
      <span className="muted">{t('Saved configurations', 'Kayıtlı ayarlar')}</span>
      {list.map((c) => (
        <span key={c.name} className="cfg-chip">
          <button className="btn sm" onClick={() => onLoad(c.conf)} title={t('Load', 'Yükle')}>{c.name}</button>
          <button className="btn sm ghost" aria-label={t('Delete', 'Sil')} title={t('Delete', 'Sil')} onClick={() => save(list.filter((x) => x.name !== c.name))}>×</button>
        </span>
      ))}
      <input className="field" style={{ width: 160 }} placeholder={t('Name this setup', 'Bu ayara ad verin')} value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn sm" disabled={!name.trim()} onClick={() => { save([...list.filter((x) => x.name !== name.trim()), { name: name.trim(), conf: current }]); setName(''); }}>{t('Save', 'Kaydet')}</button>
    </div>
  );
}

/** Small parameter label with a tooltip (title + dotted underline). */
export function Tip({ label, tip }: { label: ReactNode; tip: string }) {
  return <span className="tip" title={tip} tabIndex={0}>{label}</span>;
}
