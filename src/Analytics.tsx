// Analytics built only from this device's own logs: per-question attempts and per-run results.
// No peer rankings or percentiles: there is no population data to compare with, so none is shown.
import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { GAMES, gameById } from './catalog';
import { attemptsVersion, groupBy, loadAgg, loadAttempts, quantile, stats, subscribeAttempts, weaknesses, type Attempt, type Mode } from './lib/attempts';
import { MODES } from './lib/mode';
import { dueIds } from './lib/srs';
import { useLang, useT, type History } from './lib/store';
import { fmt, fmtAuto, mean } from './lib/util';
import { LineChart, Tiles } from './ui/kit';

export interface Plan { due: number[]; weak: ReturnType<typeof weaknesses>; mistakes: number; stale?: string }
const MATH = ['mm-int', 'mm-dec', 'mm-frac', 'mm-full', 'mm-custom', 'mt-akuna', 'mt-ao', 'mt-flow'];
export function dailyPlan(history: History): Plan {
  const rows = loadAttempts();
  const last = new Map<string, Attempt>(); for (const r of rows) if (MATH.includes(r.g)) last.set(r.q, r);
  const mistakes = [...last.values()].filter((r) => !r.ok).length;
  const lastPlayed = (id: string) => Math.max(0, ...(history[id] || []).map((r) => r.ts), ...rows.filter((r) => r.g === id).map((r) => r.ts));
  const mm = GAMES.filter((g) => g.cat === 'mm' && g.id !== 'probbet').sort((a, b) => lastPlayed(a.id) - lastPlayed(b.id))[0];
  return { due: dueIds(), weak: weaknesses(rows.filter((r) => Date.now() - r.ts < 30 * 86400000)).slice(0, 3), mistakes, stale: mm?.id };
}

/** Human name of a logged question type, e.g. "int:×" → "Integers ×". */
export function typeLabel(k: string, t: (en: string, tr: string) => string): string {
  const [a, b, c] = k.split(':');
  const fam: Record<string, [string, string]> = { int: ['Integers', 'Tam sayı'], dec: ['Decimals', 'Ondalık'], frac: ['Fractions', 'Kesir'], pct: ['Percent', 'Yüzde'], seq: ['Sequence', 'Dizi'], deriv: ['Derivatives', 'Türev'], fermi: ['Fermi', 'Fermi'], abc: ['ABC', 'ABC'], reaction: ['Reaction', 'Tepki'], arrow: ['Arrows', 'Oklar'], connect: ['Connect', 'Bağlantı'], attention: ['Attention', 'Dikkat'] };
  const lv: Record<string, [string, string]> = { easy: ['easy', 'kolay'], medium: ['medium', 'orta'], hard: ['hard', 'zor'], letter: ['letters', 'harfler'], frac: ['fractions', 'kesirler'], estimate: ['estimate', 'tahmin'], fact: ['fact', 'bilgi'], congruent: ['congruent', 'uyumlu'], incongruent: ['incongruent', 'uyumsuz'], match: ['match', 'eşleşme'], 'no-match': ['no match', 'eşleşmeme'], go: ['go', 'bas'], nogo: ['no-go', 'basma'] };
  const f = fam[a]; if (!f) return k;
  const rest = [b, c].filter(Boolean).map((x) => (lv[x!] ? t(lv[x!][0], lv[x!][1]) : x === '-' ? '−' : a === 'pct' && x === '%' ? '' : x)).filter(Boolean).join(' · ');
  return `${t(f[0], f[1])}${rest ? ` ${rest}` : ''}`;
}

const s1 = (ms: number) => (Number.isFinite(ms) ? fmt(ms / 1000, 2) : '—');
const pct = (x: number) => (Number.isFinite(x) ? `${fmt(x * 100, 1)}%` : '—');
const DAY = 86400000;
const dayKey = (ts: number) => new Date(ts).toISOString().slice(0, 10);
const weekKey = (ts: number) => { const d = new Date(ts); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return `W ${d.toISOString().slice(0, 10)}`; };
const monthKey = (ts: number) => new Date(ts).toISOString().slice(0, 7);

export default function Analytics({ history, openGame, train, openDue }: {
  history: History; openGame: (id: string) => void; train: (g: string, k: string) => void; openDue: (ids: number[]) => void;
}) {
  const t = useT(); const lang = useLang();
  useSyncExternalStore(subscribeAttempts, attemptsVersion);
  const all = loadAttempts();
  const [game, setGame] = useState('');
  const [mode, setMode] = useState<'' | Mode>('');
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState<'overview' | 'types' | 'time' | 'sessions' | 'questions' | 'results'>('overview');
  const [session, setSession] = useState<string | null>(null);
  const [qFind, setQFind] = useState('');
  const rows = useMemo(() => all.filter((r) => (!game || r.g === game) && (!mode || r.m === mode) && (!days || Date.now() - r.ts < days * DAY)), [all, all.length, game, mode, days]); // eslint-disable-line react-hooks/exhaustive-deps
  const st = stats(rows);
  const plan = dailyPlan(history);
  const gamesWithData = [...new Set(all.map((r) => r.g))];
  const agg = loadAgg();
  const name = (id: string) => gameById(id)?.name ?? id;

  // daily series for charts
  const daily = [...groupBy(rows, (r) => dayKey(r.ts)).entries()].sort(([a], [b]) => a.localeCompare(b));
  // rolling accuracy over the last 200 answers, window 20
  const roll = rows.slice(-200).map((_, i, arr) => { const w = arr.slice(Math.max(0, i - 19), i + 1); return (w.filter((r) => r.ok).length / w.length) * 100; });
  // speed vs accuracy: five buckets by response time
  const sorted = [...rows].sort((a, b) => a.ms - b.ms);
  const buckets = rows.length >= 10 ? Array.from({ length: 5 }, (_, i) => sorted.slice(Math.floor((i * sorted.length) / 5), Math.floor(((i + 1) * sorted.length) / 5))) : [];
  const sessions = [...groupBy(rows, (r) => r.s).entries()].map(([s, rs]) => ({ s, rs, ts: rs[0].ts, g: rs[0].g, m: rs[0].m, st: stats(rs) })).sort((a, b) => b.ts - a.ts);
  const records = (() => {
    const bySess = sessions.filter((x) => x.rs.length >= 10);
    return {
      bestAcc: bySess.reduce<typeof sessions[number] | null>((b, x) => (!b || x.st.acc > b.st.acc ? x : b), null),
      fastest: bySess.reduce<typeof sessions[number] | null>((b, x) => (!b || x.st.medMs < b.st.medMs ? x : b), null),
      bestCpm: bySess.reduce<typeof sessions[number] | null>((b, x) => (!b || x.st.cpm > b.st.cpm ? x : b), null),
    };
  })();

  const table = (groups: Map<string, Attempt[]>, label: (k: string) => string, extra?: (k: string, rs: Attempt[]) => ReactNode) => (
    <div className="panel scroll-x" style={{ padding: 0 }}>
      <table className="t dense">
        <thead><tr><th>{t('Group', 'Grup')}</th><th className="r">n</th><th className="r">{t('Accuracy', 'İsabet')}</th><th className="r">{t('Mean s', 'Ort. sn')}</th><th className="r">{t('Median s', 'Medyan sn')}</th><th className="r">P90 s</th><th className="r">{t('Fastest ✓', 'En hızlı ✓')}</th><th className="r">{t('Q/min', 'Soru/dk')}</th><th className="r">{t('✓/min', '✓/dk')}</th>{extra && <th />}</tr></thead>
        <tbody>{[...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, rs]) => { const s = stats(rs); return (
          <tr key={k}><td>{label(k)}</td><td className="r">{s.n}</td><td className={`r ${s.acc >= 0.9 ? 'up' : s.acc < 0.7 ? 'down' : ''}`}>{pct(s.acc)}</td><td className="r">{s1(s.meanMs)}</td><td className="r">{s1(s.medMs)}</td><td className="r">{s1(s.p90Ms)}</td><td className="r">{s1(s.fastOk)}</td><td className="r">{fmtAuto(s.qpm, 1)}</td><td className="r">{fmtAuto(s.cpm, 1)}</td>{extra && <td>{extra(k, rs)}</td>}</tr>); })}</tbody>
      </table>
    </div>
  );

  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div><h1>{t('Analytics', 'Analiz')}</h1><p className="muted" style={{ margin: 0 }}>{t('Every number here comes from your own answers on this device. There are no peer rankings or percentiles because there is no population data to compare with.', 'Buradaki her sayı bu cihazdaki kendi cevaplarınızdan gelir. Karşılaştırılacak bir kitle verisi olmadığı için akran sıralaması veya yüzdelik gösterilmez.')}</p></div>
      </div>

      <div className="panel daily-plan">
        <div className="panel-h">{t('Today’s plan', 'Bugünün planı')}</div>
        <div className="plan-grid">
          <div><b>{plan.due.length}</b> {t('library questions due for spaced review', 'kütüphane sorusu tekrar zamanı gelmiş')}<button className="btn sm" disabled={!plan.due.length} onClick={() => openDue(plan.due)}>{t('Review', 'Tekrar et')}</button></div>
          <div><b>{plan.mistakes}</b> {t('mental math mistakes not yet corrected', 'henüz düzeltilmemiş zihinden matematik hatası')}<button className="btn sm" disabled={!plan.mistakes} onClick={() => openGame('mm-custom')}>{t('Open', 'Aç')}</button></div>
          {plan.weak.map((w) => <div key={w.g + w.k}><span><b>{typeLabel(w.k, t)}</b> · {name(w.g)} · {t('accuracy', 'isabet')} {pct(w.acc)} · {t('median', 'medyan')} {s1(w.medMs)} s</span><button className="btn sm" onClick={() => train(w.g, w.k)}>{t('Train this', 'Bunu çalış')}</button></div>)}
          {!plan.weak.length && <div className="muted">{t('Weak spots appear after about six answers of one question type.', 'Zayıf noktalar bir soru tipinde yaklaşık altı cevaptan sonra görünür.')}</div>}
          {plan.stale && <div>{t('Least recently played market-making game', 'En uzun süredir oynanmayan piyasa yapıcılık oyunu')}: <b>{name(plan.stale)}</b><button className="btn sm" onClick={() => openGame(plan.stale!)}>{t('Play', 'Oyna')}</button></div>}
        </div>
      </div>

      <div className="row filters">
        <select className="field" value={game} onChange={(e) => setGame(e.target.value)} aria-label={t('Game', 'Oyun')}>
          <option value="">{t('All games', 'Tüm oyunlar')}</option>
          {gamesWithData.map((g) => <option key={g} value={g}>{name(g)}</option>)}
        </select>
        <select className="field" value={mode} onChange={(e) => setMode(e.target.value as Mode | '')} aria-label={t('Mode', 'Mod')}>
          <option value="">{t('All modes', 'Tüm modlar')}</option>
          {MODES.map((m) => <option key={m.id} value={m.id}>{t(m.name[0], m.name[1])}</option>)}
        </select>
        <select className="field" value={days} onChange={(e) => setDays(+e.target.value)} aria-label={t('Period', 'Dönem')}>
          {[[7, t('Last 7 days', 'Son 7 gün')], [30, t('Last 30 days', 'Son 30 gün')], [90, t('Last 90 days', 'Son 90 gün')], [0, t('All time', 'Tüm zamanlar')]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <div className="tabs">
        {([['overview', t('Overview', 'Genel')], ['types', t('By type', 'Tipe göre')], ['time', t('Day / week / month', 'Gün / hafta / ay')], ['sessions', t('Sessions & replay', 'Oturumlar ve tekrar izleme')], ['questions', t('Question history', 'Soru geçmişi')], ['results', t('Game results', 'Oyun sonuçları')]] as const).map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setSession(null); }}>{l}</button>
        ))}
      </div>

      {!rows.length && tab !== 'results' && <div className="banner info">{t('No answers logged for this filter yet. Mental math, math tests, sequences, company assessments, the ABC game, derivatives exercises, Fermi and the reaction, arrow, connect and attention tests log every answer with its response time.', 'Bu filtre için henüz cevap kaydı yok. Zihinden matematik, matematik testleri, diziler, firma testleri, ABC oyunu, türev egzersizleri, Fermi ve tepki, ok, bağlantı ve dikkat testleri her cevabı süresiyle kaydeder.')}</div>}

      {tab === 'overview' && rows.length > 0 && (
        <>
          <Tiles items={[
            { k: t('Answers', 'Cevap'), v: st.n }, { k: t('Accuracy', 'İsabet'), v: pct(st.acc), cls: st.acc >= 0.9 ? 'up' : '' },
            { k: t('Mean s', 'Ort. sn'), v: s1(st.meanMs) }, { k: t('Median s', 'Medyan sn'), v: s1(st.medMs) }, { k: 'P90 s', v: s1(st.p90Ms) },
            { k: t('Fastest correct', 'En hızlı doğru'), v: s1(st.fastOk), cls: 'gold' }, { k: t('Slowest correct', 'En yavaş doğru'), v: s1(st.slowOk) },
            { k: t('Questions / min', 'Soru / dk'), v: fmtAuto(st.qpm, 1) }, { k: t('Correct / min', 'Doğru / dk'), v: fmtAuto(st.cpm, 1) },
            { k: t('Consistency (CV)', 'Tutarlılık (CV)'), v: Number.isFinite(st.sdMs / st.meanMs) ? fmt(st.sdMs / st.meanMs, 2) : '—' },
            { k: t('Sessions', 'Oturum'), v: sessions.length },
          ]} />
          <div className="an-grid">
            <div className="panel"><div className="panel-h">{t('Daily accuracy %', 'Günlük isabet %')}</div><LineChart series={[{ name: 'acc', pts: daily.map(([, rs]) => (rs.filter((r) => r.ok).length / rs.length) * 100), color: 'var(--up)' }]} height={150} /></div>
            <div className="panel"><div className="panel-h">{t('Daily median response (s)', 'Günlük medyan cevap süresi (sn)')}</div><LineChart series={[{ name: 'med', pts: daily.map(([, rs]) => quantile(rs.map((r) => r.ms), 0.5) / 1000), color: 'var(--gold)' }]} height={150} /></div>
            <div className="panel"><div className="panel-h">{t('Rolling accuracy, last 20 answers', 'Kayan isabet, son 20 cevap')}</div><LineChart series={[{ name: 'roll', pts: roll }]} height={150} /></div>
            <div className="panel">
              <div className="panel-h">{t('Speed vs accuracy (five equal groups by response time)', 'Hız ve isabet (cevap süresine göre beş eşit grup)')}</div>
              {buckets.length ? <table className="t dense"><thead><tr><th>{t('Response time', 'Cevap süresi')}</th><th className="r">n</th><th className="r">{t('Accuracy', 'İsabet')}</th></tr></thead>
                <tbody>{buckets.map((b, i) => <tr key={i}><td className="mono">{s1(b[0]?.ms)}–{s1(b[b.length - 1]?.ms)} s</td><td className="r">{b.length}</td><td className="r">{pct(b.filter((r) => r.ok).length / b.length)}</td></tr>)}</tbody></table>
                : <div className="muted">{t('Needs at least 10 answers.', 'En az 10 cevap gerekir.')}</div>}
            </div>
          </div>
          <div className="an-grid">
            <div className="panel">
              <div className="panel-h">{t('Personal records (sessions of 10+ answers)', 'Kişisel rekorlar (10+ cevaplı oturumlar)')}</div>
              {records.bestAcc ? <table className="t dense"><tbody>
                <tr><td>{t('Best accuracy', 'En iyi isabet')}</td><td className="r gold">{pct(records.bestAcc.st.acc)}</td><td className="muted">{name(records.bestAcc.g)} · {new Date(records.bestAcc.ts).toLocaleDateString()}</td></tr>
                <tr><td>{t('Fastest median', 'En hızlı medyan')}</td><td className="r gold">{s1(records.fastest!.st.medMs)} s</td><td className="muted">{name(records.fastest!.g)} · {new Date(records.fastest!.ts).toLocaleDateString()}</td></tr>
                <tr><td>{t('Most correct per minute', 'Dakikada en çok doğru')}</td><td className="r gold">{fmtAuto(records.bestCpm!.st.cpm, 1)}</td><td className="muted">{name(records.bestCpm!.g)} · {new Date(records.bestCpm!.ts).toLocaleDateString()}</td></tr>
              </tbody></table> : <div className="muted">{t('No session with 10+ answers yet.', 'Henüz 10+ cevaplı oturum yok.')}</div>}
            </div>
            <div className="panel">
              <div className="panel-h">{t('Where the errors are', 'Hatalar nerede')}</div>
              {(() => {
                const errs = rows.filter((r) => !r.ok); const g = groupBy(errs, (r) => r.k);
                if (!errs.length) return <div className="muted">{t('No errors in this period.', 'Bu dönemde hata yok.')}</div>;
                return <table className="t dense"><tbody>{[...g.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 8).map(([k, rs]) => (
                  <tr key={k}><td>{typeLabel(k, t)}</td><td className="r">{rs.length}</td><td className="r muted">{pct(rs.length / errs.length)} {t('of errors', 'hataların')}</td><td className="r muted">{rs.filter((r) => !r.u).length} {t('blank / timed out', 'boş / süre doldu')}</td></tr>))}</tbody></table>;
              })()}
            </div>
          </div>
          <div className="panel">
            <div className="panel-h">{t('Weak spots (last 30 days, error rate and slowness against your own median)', 'Zayıf noktalar (son 30 gün, hata oranı ve kendi medyanınıza göre yavaşlık)')}</div>
            {(() => { const w = weaknesses(rows); return w.length ? (
              <table className="t dense"><thead><tr><th>{t('Game', 'Oyun')}</th><th>{t('Type', 'Tip')}</th><th className="r">n</th><th className="r">{t('Accuracy', 'İsabet')}</th><th className="r">{t('Median s', 'Medyan sn')}</th><th className="r">{t('vs your median', 'medyanınıza göre')}</th><th /></tr></thead>
                <tbody>{w.slice(0, 10).map((x) => <tr key={x.g + x.k}><td>{name(x.g)}</td><td>{typeLabel(x.k, t)}</td><td className="r">{x.n}</td><td className="r">{pct(x.acc)}</td><td className="r">{s1(x.medMs)}</td><td className="r">×{fmt(x.rel, 2)}</td><td><button className="btn sm" onClick={() => train(x.g, x.k)}>{t('Train this', 'Bunu çalış')}</button></td></tr>)}</tbody></table>
            ) : <div className="muted">{t('Needs about six answers per question type.', 'Soru tipi başına yaklaşık altı cevap gerekir.')}</div>; })()}
          </div>
        </>
      )}

      {tab === 'types' && rows.length > 0 && (
        <>
          <div className="panel-h">{t('By game', 'Oyuna göre')}</div>
          {table(groupBy(rows, (r) => r.g), name)}
          <div className="panel-h">{t('By question type / operation', 'Soru tipi / işleme göre')}</div>
          {table(groupBy(rows, (r) => r.k), (k) => typeLabel(k, t), (k, rs) => <button className="btn sm ghost" onClick={() => train(rs[rs.length - 1].g, k)}>{t('Train', 'Çalış')}</button>)}
          <div className="panel-h">{t('By difficulty', 'Zorluğa göre')}</div>
          {table(groupBy(rows, (r) => r.d || '—'), (k) => ({ easy: t('easy', 'kolay'), medium: t('medium', 'orta'), hard: t('hard', 'zor'), int: t('integers preset', 'tam sayı ayarı'), dec: t('decimals preset', 'ondalık ayarı'), frac: t('fractions preset', 'kesir ayarı'), full: t('full preset', 'tam ayar'), firm: t('firm test', 'firma testi'), custom: t('custom', 'özel') } as Record<string, string>)[k] ?? k)}
          <div className="panel-h">{t('By mode', 'Moda göre')}</div>
          {table(groupBy(rows, (r) => r.m), (k) => { const m = MODES.find((x) => x.id === k); return m ? t(m.name[0], m.name[1]) : k; })}
        </>
      )}

      {tab === 'time' && rows.length > 0 && (
        <>
          <div className="panel-h">{t('Daily', 'Günlük')}</div>{table(groupBy(rows, (r) => dayKey(r.ts)), (k) => k)}
          <div className="panel-h">{t('Weekly', 'Haftalık')}</div>{table(groupBy(rows, (r) => weekKey(r.ts)), (k) => k)}
          <div className="panel-h">{t('Monthly', 'Aylık')}</div>{table(groupBy(rows, (r) => monthKey(r.ts)), (k) => k)}
          {agg.length > 0 && <div className="muted">{t(`Older answers kept as daily totals: ${agg.reduce((s, a) => s + a.n, 0)} answers.`, `Günlük toplam olarak saklanan eski cevaplar: ${agg.reduce((s, a) => s + a.n, 0)} cevap.`)}</div>}
        </>
      )}

      {tab === 'sessions' && rows.length > 0 && !session && (
        <div className="panel scroll-x" style={{ padding: 0 }}>
          <table className="t dense">
            <thead><tr><th>{t('Started', 'Başlangıç')}</th><th>{t('Game', 'Oyun')}</th><th>{t('Mode', 'Mod')}</th><th className="r">n</th><th className="r">{t('Accuracy', 'İsabet')}</th><th className="r">{t('Median s', 'Medyan sn')}</th><th className="r">{t('✓/min', '✓/dk')}</th><th /></tr></thead>
            <tbody>{sessions.slice(0, 200).map((x) => (
              <tr key={x.s} className="click" onClick={() => setSession(x.s)}><td>{new Date(x.ts).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB')}</td><td>{name(x.g)}</td><td>{(() => { const m = MODES.find((y) => y.id === x.m); return m ? t(m.name[0], m.name[1]) : x.m; })()}</td><td className="r">{x.st.n}</td><td className="r">{pct(x.st.acc)}</td><td className="r">{s1(x.st.medMs)}</td><td className="r">{fmtAuto(x.st.cpm, 1)}</td><td className="r"><button className="btn sm ghost">{t('Replay', 'İzle')}</button></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {tab === 'sessions' && session && (() => {
        const x = sessions.find((y) => y.s === session); if (!x) return null;
        const t0 = x.rs[0].ts - x.rs[0].ms; const maxMs = Math.max(...x.rs.map((r) => r.ms));
        return (
          <div className="col">
            <div className="row"><button className="btn sm" onClick={() => setSession(null)}>← {t('All sessions', 'Tüm oturumlar')}</button><b>{name(x.g)}</b><span className="muted">{new Date(x.ts).toLocaleString()}</span></div>
            <Tiles items={[{ k: t('Answers', 'Cevap'), v: x.st.n }, { k: t('Accuracy', 'İsabet'), v: pct(x.st.acc) }, { k: t('Median s', 'Medyan sn'), v: s1(x.st.medMs) }, { k: 'P90 s', v: s1(x.st.p90Ms) }, { k: t('✓/min', '✓/dk'), v: fmtAuto(x.st.cpm, 1) }]} />
            <div className="panel"><div className="panel-h">{t('Response time by question (s)', 'Soruya göre cevap süresi (sn)')}</div><LineChart series={[{ name: 'ms', pts: x.rs.map((r) => r.ms / 1000), color: 'var(--gold)' }]} height={140} /></div>
            <div className="panel scroll-x" style={{ padding: 0 }}>
              <table className="t dense"><thead><tr><th>#</th><th className="r">{t('at', 'an')}</th><th>{t('Question', 'Soru')}</th><th className="r">{t('You', 'Siz')}</th><th className="r">{t('Answer', 'Cevap')}</th><th className="r">s</th><th style={{ width: 160 }} /></tr></thead>
                <tbody>{x.rs.map((r, i) => <tr key={i}><td className="faint">{i + 1}</td><td className="r faint mono">{fmt((r.ts - t0) / 1000, 0)}s</td><td className="mono">{r.q}</td><td className={`r mono ${r.ok ? 'up' : 'down'}`}>{r.u || '—'}</td><td className="r mono">{r.a}</td><td className="r mono">{s1(r.ms)}</td><td><div className="bar"><i style={{ width: `${(r.ms / maxMs) * 100}%`, background: r.ok ? 'var(--up)' : 'var(--down)' }} /></div></td></tr>)}</tbody></table>
            </div>
          </div>
        );
      })()}

      {tab === 'questions' && rows.length > 0 && (() => {
        const byQ = [...groupBy(rows, (r) => r.q).entries()].map(([q, rs]) => ({ q, rs, wrong: rs.filter((r) => !r.ok).length }));
        const f = qFind.trim().toLowerCase();
        const shown = (f ? byQ.filter((x) => x.q.toLowerCase().includes(f)) : byQ.filter((x) => x.rs.length > 1 || x.wrong)).sort((a, b) => b.wrong - a.wrong || b.rs.length - a.rs.length).slice(0, 150);
        return (
          <div className="col">
            <input className="field" placeholder={t('Find a question (e.g. 17 × or 3/4)', 'Soru bul (ör. 17 × veya 3/4)')} value={qFind} onChange={(e) => setQFind(e.target.value)} style={{ maxWidth: 360 }} />
            <div className="panel scroll-x" style={{ padding: 0 }}>
              <table className="t dense"><thead><tr><th>{t('Question', 'Soru')}</th><th className="r">{t('Seen', 'Görüldü')}</th><th className="r">{t('Wrong', 'Yanlış')}</th><th>{t('History (oldest → newest, seconds)', 'Geçmiş (eskiden yeniye, saniye)')}</th></tr></thead>
                <tbody>{shown.map((x) => <tr key={x.q}><td className="mono">{x.q} = {x.rs[0].a}</td><td className="r">{x.rs.length}</td><td className={`r ${x.wrong ? 'down' : ''}`}>{x.wrong}</td><td className="mono" style={{ fontSize: 12 }}>{x.rs.map((r, i) => <span key={i} className={r.ok ? 'up' : 'down'}>{s1(r.ms)}{i < x.rs.length - 1 ? ' · ' : ''}</span>)}</td></tr>)}</tbody></table>
            </div>
          </div>
        );
      })()}

      {tab === 'results' && (
        <div className="panel scroll-x" style={{ padding: 0 }}>
          <table className="t dense">
            <thead><tr><th>{t('Game', 'Oyun')}</th><th>{t('Settings / mode', 'Ayar / mod')}</th><th className="r">{t('Runs', 'Oyun')}</th><th className="r">{t('Best', 'En iyi')}</th><th className="r">{t('Average', 'Ortalama')}</th><th className="r">{t('Last 5 avg', 'Son 5 ort.')}</th><th className="r">{t('Last', 'Son')}</th></tr></thead>
            <tbody>{GAMES.flatMap((g) => [...groupBy(history[g.id] || [], (r) => r.label).entries()].map(([l, rs]) => {
              const sc = rs.map((r) => r.score); const lower = g.higherIsBetter === false;
              return <tr key={g.id + l} className="click" onClick={() => openGame(g.id)}><td>{g.name}</td><td className="muted">{l}</td><td className="r">{rs.length}</td><td className="r gold">{fmtAuto(lower ? Math.min(...sc) : Math.max(...sc), 2)}</td><td className="r">{fmtAuto(mean(sc), 2)}</td><td className="r">{fmtAuto(mean(sc.slice(-5)), 2)}</td><td className="r">{fmtAuto(sc[sc.length - 1], 2)}</td></tr>;
            }))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
