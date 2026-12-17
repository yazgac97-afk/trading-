// AI WORKSPACE — full-page home of the AI features: Copilot, Tutor, Interviewer, Question generator,
// Personalised curriculum, AI mistake analysis and AI study reports. Everything that is a number here is
// computed by the app from local data; the AI only writes the commentary, and every report shows the
// evidence it was given.
import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { gameById } from '../catalog';
import { explainError, streamChat, useAi } from '../lib/ai';
import { baseRules, DEPTH_RULE, type AiCtx } from '../lib/aicontext';
import { loadAttempts, stats, weaknesses, type Attempt } from '../lib/attempts';
import { buildCurriculum, dayIndex, dayKey, dayProgress, type Curriculum } from '../lib/curriculum';
import { examLocked } from '../lib/examlock';
import { loadCards } from '../lib/flashcards';
import { loadPrefs, loadSettings, savePrefs, useT, type History } from '../lib/store';
import { CLASSES, classify, performanceIndex, SKILLS } from '../Performance';
import type { AiHost, AiMode } from '../ui/AiPanel';
import { Md } from '../ui/Md';

const AiPanel = lazy(() => import('../ui/AiPanel'));
const Generator = lazy(() => import('./Generator'));
export type WsTab = AiMode | 'generator' | 'curriculum' | 'mistakes' | 'reports';
const DAY = 86400000;
const TABS: [WsTab, string, string][] = [['copilot', 'Copilot', 'Copilot'], ['tutor', 'Tutor', 'Öğretmen'], ['interview', 'Interviewer', 'Mülakatçı'], ['generator', 'Question generator', 'Soru üretici'], ['curriculum', 'Curriculum', 'Müfredat'], ['mistakes', 'Mistake analysis', 'Hata analizi'], ['reports', 'Study reports', 'Çalışma raporları']];

interface Report { id: string; ts: number; kind: 'mistakes' | 'week' | 'month' | 'curriculum'; evidence: string; text: string; model: string }
const loadReports = (): Report[] => loadPrefs('ai.reports', { list: [] as Report[] }).list;
const saveReports = (l: Report[]) => savePrefs('ai.reports', { list: l.slice(0, 60) });

/** Evidence the app computes itself; the same text is shown to the user and sent to the AI. */
export function mistakeEvidence(rows: Attempt[], days = 30): string {
  const since = Date.now() - days * DAY; const r = rows.filter((x) => x.ts >= since); const wrong = r.filter((x) => !x.ok);
  if (!r.length) return '';
  const byCls: Record<string, number> = {}; for (const a of wrong) { const c = classify(a); byCls[c] = (byCls[c] ?? 0) + 1; }
  const byGame: Record<string, [number, number]> = {}; for (const a of r) { const g = (byGame[a.g] ??= [0, 0]); g[0]++; if (!a.ok) g[1]++; }
  const weak = weaknesses(r).slice(0, 8);
  const lines = [
    `Period: last ${days} days. Answers: ${r.length}, wrong or skipped: ${wrong.length} (${Math.round((wrong.length / r.length) * 100)}%).`,
    `Mistake types (automatic classification): ${Object.entries(byCls).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${CLASSES[c]?.[0] ?? c} ${n}`).join(', ') || 'none'}.`,
    `Error rate by game: ${Object.entries(byGame).filter(([, v]) => v[0] >= 5).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).slice(0, 10).map(([g, v]) => `${gameById(g)?.name ?? g} ${v[1]}/${v[0]}`).join(', ')}.`,
    `Weakest question types (error rate and slowness vs own median): ${weak.map((w) => `${gameById(w.g)?.name ?? w.g} · ${w.k}: ${Math.round(w.acc * 100)}% correct, median ${(w.medMs / 1000).toFixed(1)} s (${w.rel.toFixed(2)}× own median), n=${w.n}`).join('; ') || 'not enough data'}.`,
    `Examples (question → answered / correct): ${wrong.slice(-15).map((a) => `${a.q} → ${a.u || '—'} / ${a.a}`).join(' | ')}`,
  ];
  return lines.join('\n');
}
export function periodEvidence(rows: Attempt[], history: History, days: number): string {
  const now = Date.now(); const cur = rows.filter((x) => x.ts >= now - days * DAY); const prev = rows.filter((x) => x.ts < now - days * DAY && x.ts >= now - 2 * days * DAY);
  if (!cur.length) return '';
  const sc = stats(cur), sp = prev.length ? stats(prev) : null;
  const activeDays = new Set(cur.map((x) => dayKey(x.ts))).size;
  const mins = cur.reduce((a, x) => a + Math.min(x.ms, 120000), 0) / 60000;
  const byGame: Record<string, Attempt[]> = {}; for (const a of cur) (byGame[a.g] ??= []).push(a);
  const idx = performanceIndex(history);
  return [
    `Period: last ${days} days (previous ${days} days in brackets). Answers ${cur.length} [${prev.length}], accuracy ${Math.round(sc.acc * 100)}% [${sp ? `${Math.round(sp.acc * 100)}%` : '—'}], median response ${(sc.medMs / 1000).toFixed(1)} s [${sp ? `${(sp.medMs / 1000).toFixed(1)} s` : '—'}], active days ${activeDays}, answering time ${Math.round(mins)} min.`,
    `By game: ${Object.entries(byGame).sort((a, b) => b[1].length - a[1].length).slice(0, 12).map(([g, rs]) => { const s = stats(rs); return `${gameById(g)?.name ?? g}: n=${rs.length}, ${Math.round(s.acc * 100)}%, ${(s.medMs / 1000).toFixed(1)} s`; }).join('; ')}.`,
    `Performance index ${idx.index ?? 'insufficient data'} (skills with enough data ${idx.covered}/16): ${idx.skills.filter((s) => s.score !== null).map((s) => `${s.name[0]} ${s.score}`).join(', ') || 'none'}.`,
    `Flashcards: ${loadCards().length} cards, ${loadCards().flatMap((c) => c.hist).filter((h) => h.ts >= now - days * DAY).length} reviews in the period.`,
  ].join('\n');
}

function useStreamWriter() {
  const ai = useAi(); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const h = useRef<{ cancel: () => void } | null>(null);
  const run = async (task: string, evidence: string, onDone: (t: string) => void) => {
    if (examLocked()) { setErr('AI is paused during a Reference run.'); return; }
    const lang = ai.lang === 'auto' ? loadSettings().lang : ai.lang;
    setBusy(true); setErr(''); setText('');
    const sys = `${baseRules(lang)}\n${DEPTH_RULE[ai.depth]}\nYou write study reports for one trader from the app's own data. Use ONLY the numbers in <data>; never invent statistics, never round them differently, and say "not enough data" when the data is thin. Educational interpretation only — never a medical or psychological diagnosis.\n<data>\n${evidence}\n</data>`;
    let acc = '';
    const s = streamChat(sys, [{ role: 'user', content: task }], (d) => { acc += d; setText(acc); });
    h.current = s; const r = await s.done; h.current = null; setBusy(false);
    if (r.error && !(r.kind === 'cancelled' && acc)) setErr(explainError(r.kind, r.error, lang === 'tr')); else onDone(acc);
  };
  return { text, busy, err, run, stop: () => h.current?.cancel(), ai };
}

function ReportList({ kind }: { kind: Report['kind'][] }) {
  const t = useT(); const [list, setList] = useState(loadReports); const [open, setOpen] = useState<string | null>(null);
  const mine = list.filter((r) => kind.includes(r.kind));
  if (!mine.length) return null;
  return (
    <div className="col"><h2>{t('Saved reports', 'Kaydedilen raporlar')}</h2>
      {mine.map((r) => <div key={r.id} className="panel col">
        <div className="row" style={{ justifyContent: 'space-between' }}><button className="btn sm ghost" onClick={() => setOpen(open === r.id ? null : r.id)}>{new Date(r.ts).toLocaleString()} · {r.kind}</button>
          <span className="row"><span className="faint">{r.model}</span><button className="btn sm ghost" onClick={() => { const n = list.filter((x) => x.id !== r.id); setList(n); saveReports(n); }}>{t('Delete', 'Sil')}</button></span></div>
        {open === r.id && <><Md text={r.text} /><details><summary className="faint">{t('Evidence given to the AI', 'AI’a verilen kanıt')}</summary><pre className="evidence">{r.evidence}</pre></details></>}
      </div>)}
    </div>
  );
}

function Writer({ kind, evidence, task, label }: { kind: Report['kind']; evidence: string; task: string; label: string }) {
  const t = useT(); const w = useStreamWriter(); const [saved, setSaved] = useState(0);
  return (
    <div className="col">
      <details open><summary><b>{t('Evidence computed by the app', 'Uygulamanın hesapladığı kanıt')}</b></summary><pre className="evidence">{evidence || t('Not enough recorded answers yet.', 'Henüz yeterli kayıtlı cevap yok.')}</pre></details>
      <div className="row">
        {w.busy ? <button className="btn" onClick={w.stop}>{t('Stop', 'Durdur')}</button> : <button className="btn primary" disabled={!evidence || !w.ai.enabled} onClick={() => w.run(task, evidence, (txt) => { const l = [{ id: `r${Date.now().toString(36)}`, ts: Date.now(), kind, evidence, text: txt, model: `${w.ai.provider} · ${w.ai.model}` }, ...loadReports()]; saveReports(l); setSaved((x) => x + 1); })}>{label}</button>}
        {!w.ai.enabled && <span className="faint">{t('The evidence above works offline; AI commentary needs AI switched on in Settings → AI providers.', 'Yukarıdaki kanıt çevrimdışı çalışır; AI yorumu için Ayarlar → AI sağlayıcıları’ndan AI’ı açın.')}</span>}
        {w.err && <span className="down">{w.err}</span>}
      </div>
      {w.text && <div className="panel"><Md text={w.text} /></div>}
      <ReportList key={saved} kind={[kind]} />
    </div>
  );
}

function CurriculumTab({ history, host }: { history: History; host: AiHost }) {
  const t = useT();
  const [cur, setCur] = useState<Curriculum | null>(() => loadPrefs('curriculum', { goal: '' } as Partial<Curriculum>).plan ? loadPrefs('curriculum', {} as Curriculum) : null);
  const [goal, setGoal] = useState(cur?.goal ?? ''); const [days, setDays] = useState(cur?.days ?? 14); const [mins, setMins] = useState(cur?.minPerDay ?? 30); const [focus, setFocus] = useState<string[]>([]);
  const rows = useMemo(() => loadAttempts(), []);
  const idx = useMemo(() => performanceIndex(history), [history]);
  const create = () => {
    const c = buildCurriculum({ goal, days, minPerDay: mins, start: dayKey(Date.now()), focus, skills: SKILLS.map((s) => ({ id: s.id, games: s.games.filter((g) => gameById(g)), score: idx.skills.find((x) => x.id === s.id)?.score ?? null })) });
    setCur(c); savePrefs('curriculum', c);
  };
  const extraFor = (date: string) => {
    const before = new Set(rows.filter((r) => !r.ok && dayKey(r.ts) < date).map((r) => r.q));
    return { reviewed: rows.filter((r) => dayKey(r.ts) === date && before.has(r.q)).length, cards: loadCards().flatMap((c) => c.hist).filter((h) => dayKey(h.ts) === date).length };
  };
  const name = (g: string) => g === 'review' ? t('Mistake review', 'Hata tekrarı') : g === 'flash' ? t('Flashcards', 'Kartlar') : gameById(g)?.name ?? g;
  const skillName = (id: string) => { const s = SKILLS.find((x) => x.id === id); return s ? t(s.name[0], s.name[1]) : ''; };
  const openItem = (g: string) => g === 'review' ? host.go('mistakes') : g === 'flash' ? host.go('flash') : host.openGame(g);
  const today = cur ? dayIndex(cur) : -1;
  const prog = cur ? cur.plan.map((d) => dayProgress(d, rows, extraFor(d.date))) : [];
  const done = prog.filter((p, i) => cur && i <= today && p.done >= 0.999).length;
  return (
    <div className="col">
      <p className="muted" style={{ margin: 0 }}>{t('Built by the app from your performance index: the weakest and untested skills get the most time, every third day adds mistake review and flashcards, and the last day of each week is a Reference benchmark. Progress is measured from your recorded answers on each day (an item counts when you spent at least 60% of its minutes in that game).', 'Performans endeksinizden uygulama tarafından kurulur: en zayıf ve test edilmemiş beceriler en çok zamanı alır, her üçüncü gün hata tekrarı ve kartlar eklenir, her haftanın son günü bir Referans ölçümüdür. İlerleme her gün kayıtlı cevaplarınızdan ölçülür (bir madde, o oyunda dakikasının en az %60’ı kadar zaman geçirildiğinde sayılır).')}</p>
      <div className="panel set-grid">
        <span>{t('Goal', 'Hedef')}</span><input className="field" value={goal} placeholder={t('e.g. Optiver online assessment in two weeks', 'ör. iki hafta sonra Optiver online değerlendirmesi')} onChange={(e) => setGoal(e.target.value)} />
        <span>{t('Length', 'Süre')}</span><div className="seg">{[7, 14, 30, 60].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} {t('days', 'gün')}</button>)}<input className="field sm" style={{ width: 70 }} type="number" min={3} max={120} value={days} onChange={(e) => setDays(Math.max(3, Math.min(120, +e.target.value || 7)))} aria-label={t('Custom days', 'Özel gün')} /></div>
        <span>{t('Minutes per day', 'Günlük dakika')}</span><div className="seg">{[15, 30, 45, 60, 90].map((m) => <button key={m} className={mins === m ? 'on' : ''} onClick={() => setMins(m)}>{m}</button>)}</div>
        <span>{t('Always include', 'Mutlaka dahil et')}</span><div className="ai-topics">{SKILLS.map((s) => <button key={s.id} className={`btn sm ${focus.includes(s.id) ? 'primary' : ''}`} aria-pressed={focus.includes(s.id)} onClick={() => setFocus(focus.includes(s.id) ? focus.filter((x) => x !== s.id) : [...focus, s.id])}>{t(s.name[0], s.name[1])}</button>)}</div>
      </div>
      <div className="row"><button className="btn primary" onClick={() => { if (!cur || confirm(t('Replace the current curriculum? Your recorded answers are not affected.', 'Mevcut müfredat değiştirilsin mi? Kayıtlı cevaplarınız etkilenmez.'))) create(); }}>{cur ? t('Rebuild curriculum', 'Müfredatı yeniden kur') : t('Build curriculum', 'Müfredatı kur')}</button></div>
      {cur && <>
        <div className="row"><b>{cur.goal || t('Curriculum', 'Müfredat')}</b><span className="faint">{cur.start} · {cur.days} {t('days', 'gün')} · {cur.minPerDay} {t('min/day', 'dk/gün')}</span><span className="tag">{t('Completed days', 'Tamamlanan gün')}: {done}/{Math.min(cur.days, Math.max(0, today + 1))}</span></div>
        <div className="cur-grid">
          {cur.plan.map((d, i) => { const p = prog[i]; const st = i > today ? 'future' : p.done >= 0.999 ? 'done' : i === today ? 'today' : p.done > 0 ? 'partial' : 'missed';
            return <div key={d.i} className={`panel cur-day ${st}`}>
              <div className="row" style={{ justifyContent: 'space-between' }}><b>{t('Day', 'Gün')} {d.i + 1}</b><span className="faint">{d.date}</span></div>
              {p.items.map(({ item, spent, ok }, j) => <button key={j} className={`cur-item ${ok ? 'ok' : ''}`} onClick={() => openItem(item.game)} disabled={i > today}>
                <span>{ok ? '✓' : '○'} {name(item.game)}{item.kind === 'benchmark' ? ` · ${t('Reference', 'Referans')}` : ''}</span>
                <small className="faint">{skillName(item.skill)} · {Math.round(spent)}/{item.min} {t('min', 'dk')}</small>
              </button>)}
            </div>; })}
        </div>
        <h2>{t('AI review of this curriculum', 'Bu müfredatın AI değerlendirmesi')}</h2>
        <Writer kind="curriculum" label={t('Ask AI to explain and adjust', 'AI’dan açıklama ve ayar iste')}
          evidence={`Goal: ${cur.goal || '—'}\nPlan (${cur.days} days, ${cur.minPerDay} min/day), skills prioritised: ${cur.skills.map(skillName).join(', ')}.\nCompleted days so far: ${done} of ${Math.max(0, today + 1)}.\nToday's items: ${(cur.plan[today]?.items ?? []).map((x) => `${name(x.game)} ${x.min} min`).join(', ') || '—'}.\n${periodEvidence(rows, history, 14)}`}
          task="Explain why this curriculum fits my data, what to watch for, and suggest at most three concrete adjustments. Do not restate the whole plan." />
      </>}
    </div>
  );
}

export default function Workspace({ tab, setTab, ctx, history, lang, host, openSettings, retryMath }: { tab: WsTab; setTab: (t: WsTab) => void; ctx: AiCtx; history: History; lang: string; host: AiHost; openSettings: () => void; retryMath: (qs: { text: string; display: string }[]) => void }) {
  const t = useT();
  const rows = useMemo(() => loadAttempts(), [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const [period, setPeriod] = useState(7);
  const isChat = tab === 'copilot' || tab === 'tutor' || tab === 'interview';
  return (
    <div className="col ai-ws">
      <div className="row" style={{ justifyContent: 'space-between' }}><h1 style={{ margin: 0 }}>{t('AI workspace', 'AI çalışma alanı')}</h1><button className="btn sm ghost" onClick={openSettings}>{t('AI providers', 'AI sağlayıcıları')}</button></div>
      <div className="tabs" role="tablist">{TABS.map(([v, en, tr]) => <button key={v} role="tab" aria-selected={tab === v} className={`tab ${tab === v ? 'on' : ''}`} onClick={() => setTab(v)}>{t(en, tr)}</button>)}</div>
      <Suspense fallback={<div className="muted">{t('Loading…', 'Yükleniyor…')}</div>}>
        {isChat && <AiPanel ctx={ctx} history={history} lang={lang} openSettings={openSettings} host={host} layout="page" initialMode={tab as AiMode} />}
        {tab === 'generator' && <Generator practise={retryMath} />}
        {tab === 'curriculum' && <CurriculumTab history={history} host={host} />}
        {tab === 'mistakes' && <Writer kind="mistakes" evidence={mistakeEvidence(rows)} label={t('Write AI mistake analysis', 'AI hata analizi yaz')}
          task="Analyse my mistakes: group them into patterns with the evidence (counts, examples), separate conceptual gaps, slow calculation, repeated procedural errors and difficulty applying known concepts, give the fastest correct method for the top three, and recommend concrete drills in this app (games by name)." />}
        {tab === 'reports' && <>
          <div className="seg">{[[7, t('Weekly', 'Haftalık')], [30, t('Monthly', 'Aylık')]].map(([d, l]) => <button key={d} className={period === d ? 'on' : ''} onClick={() => setPeriod(d as number)}>{l}</button>)}</div>
          <Writer key={period} kind={period === 7 ? 'week' : 'month'} evidence={periodEvidence(rows, history, period)} label={t('Write AI study report', 'AI çalışma raporu yaz')}
            task="Write my study report for this period: summary, what improved and what got worse versus the previous period (with the numbers), strengths, weaknesses, and a focused plan for the next period with games from this app." />
        </>}
      </Suspense>
    </div>
  );
}
