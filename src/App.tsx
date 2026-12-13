import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { CATEGORIES, GAMES, catById, gameById, type GameMeta } from './catalog';
import { RULES } from './content/rules';
import { LangCtx, useLang, addResult, clearHistory, exportBackup, importBackup, loadHistory, loadSettings, saveSettings, useT, type History, type Result, type Settings } from './lib/store';
import { setSound, sfx } from './lib/sound';
import { fmt, fmtAuto, mean } from './lib/util';
import { LineChart, MathText, Seg, Tex, Tiles } from './ui/kit';
import { App as CapApp } from '@capacitor/app';
import iconUrl from './assets/icon.svg';

type View = { page: 'home' } | { page: 'cat'; cat: string } | { page: 'game'; id: string; tab: 'play' | 'rules' | 'history' } | { page: 'progress' } | { page: 'settings' };

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [stack, setStack] = useState<View[]>([{ page: 'home' }]);
  const [history, setHistory] = useState<History>(loadHistory);
  const [playKey, setPlayKey] = useState(0);
  const view = stack[stack.length - 1];

  useEffect(() => { document.documentElement.dataset.theme = settings.theme; document.documentElement.lang = settings.lang; saveSettings(settings); setSound(settings.sound); }, [settings]);

  const go = useCallback((v: View) => setStack((s) => [...s, v]), []);
  const replace = useCallback((v: View) => setStack((s) => [...s.slice(0, -1), v]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);

  // Android hardware back button.
  useEffect(() => {
    let remove: (() => void) | undefined;
    CapApp.addListener('backButton', () => {
      setStack((s) => { if (s.length > 1) return s.slice(0, -1); CapApp.exitApp(); return s; });
    }).then((h) => { remove = () => h.remove(); }).catch(() => { /* not on Android */ });
    return () => remove?.();
  }, []);

  const onFinish = useCallback((gameId: string, r: Omit<Result, 'ts'>) => {
    setHistory(addResult(gameId, { ...r, ts: Date.now() }));
    sfx.end();
  }, []);

  const lang = settings.lang;
  const t = (en: string, tr: string) => (lang === 'tr' ? tr : en);
  const activeCat = view.page === 'cat' ? view.cat : view.page === 'game' ? gameById(view.id)?.cat : undefined;

  return (
    <LangCtx.Provider value={lang}>
      <div className="app">
        <header className="topbar">
          {stack.length > 1 && <button className="btn sm ghost" onClick={back} aria-label="back">←</button>}
          <div className="brand" onClick={() => setStack([{ page: 'home' }])}>
            <img src={iconUrl} alt="" />SPREAD DESK <small>{t('private trading-interview simulator', 'özel trading mülakat simülatörü')}</small>
          </div>
          <div className="spacer" />
          <Seg value={lang} options={[{ v: 'en', label: 'EN' }, { v: 'tr', label: 'TR' }]} onChange={(v) => setSettings({ ...settings, lang: v })} />
          <button className="btn sm ghost" title={t('Theme', 'Tema')} onClick={() => setSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' })}>{settings.theme === 'dark' ? '☾' : '☀'}</button>
        </header>
        <div className="body">
          <nav className="sidebar">
            <button className={`navitem ${view.page === 'home' ? 'active' : ''}`} onClick={() => setStack([{ page: 'home' }])}>{t('All games', 'Tüm oyunlar')}</button>
            <h6>{t('Categories', 'Kategoriler')}</h6>
            {CATEGORIES.map((c) => {
              const n = GAMES.filter((g) => g.cat === c.id);
              const ready = n.filter((g) => g.phase === 1).length;
              return (
                <button key={c.id} className={`navitem ${activeCat === c.id ? 'active' : ''} ${ready ? '' : 'soon'}`} onClick={() => setStack([{ page: 'home' }, { page: 'cat', cat: c.id }])}>
                  <span>{lang === 'tr' ? c.tr : c.name}</span><span className="count">{ready ? n.length : t('soon', 'yakında')}</span>
                </button>
              );
            })}
            <h6>{t('You', 'Siz')}</h6>
            <button className={`navitem ${view.page === 'progress' ? 'active' : ''}`} onClick={() => setStack([{ page: 'home' }, { page: 'progress' }])}>{t('Progress', 'İlerleme')}</button>
            <button className={`navitem ${view.page === 'settings' ? 'active' : ''}`} onClick={() => setStack([{ page: 'home' }, { page: 'settings' }])}>{t('Settings & backup', 'Ayarlar ve yedek')}</button>
          </nav>
          <main className="main">
            {view.page === 'home' && <Home history={history} open={(id) => go({ page: 'game', id, tab: 'play' })} openCat={(cat) => go({ page: 'cat', cat })} />}
            {view.page === 'cat' && <CategoryPage cat={view.cat} history={history} open={(id) => go({ page: 'game', id, tab: 'play' })} />}
            {view.page === 'game' && (
              <GamePage
                meta={gameById(view.id)!} tab={view.tab} setTab={(tab) => replace({ ...view, tab })} history={history[view.id] || []}
                playKey={playKey} restart={() => setPlayKey((k) => k + 1)} onFinish={(r) => onFinish(view.id, r)}
                onClear={() => { clearHistory(view.id); setHistory(loadHistory()); }}
              />
            )}
            {view.page === 'progress' && <Progress history={history} open={(id) => go({ page: 'game', id, tab: 'history' })} />}
            {view.page === 'settings' && <SettingsPage settings={settings} setSettings={setSettings} onImported={() => setHistory(loadHistory())} />}
          </main>
        </div>
      </div>
    </LangCtx.Provider>
  );
}

function GameCard({ g, history, open }: { g: GameMeta; history: History; open: (id: string) => void }) {
  const t = useT();
  const runs = history[g.id]?.length ?? 0;
  if (g.phase === 2) {
    return <div className="gcard soon"><div className="t">{g.name}</div><div className="m">{t('Coming in phase 2', '2. aşamada geliyor')}</div></div>;
  }
  return (
    <button className="gcard" onClick={() => open(g.id)}>
      <div className="t">{g.name}</div>
      <div className="m">{g.measures.map((m) => t(m[0], m[1])).join(' · ')}</div>
      <div className="row" style={{ gap: 6 }}>
        <span className="pill">{t(g.time[0], g.time[1])}</span>
        {runs > 0 && <span className="pill acc">{runs} {t('played', 'oynandı')}</span>}
      </div>
    </button>
  );
}

function Home({ history, open, openCat }: { history: History; open: (id: string) => void; openCat: (c: string) => void }) {
  const t = useT();
  const lang = useLang();
  const played = Object.values(history).reduce((s, a) => s + a.length, 0);
  return (
    <div className="col" style={{ gap: 18 }}>
      <div>
        <h1>{t('Trading interview games', 'Trading mülakat oyunları')}</h1>
        <p className="muted">{t(
          'Every practice game from the site, rebuilt to run offline on your own devices. Pick a category, play, and check the rules and tricks tab before or after each run. Results stay on this device.',
          'Sitedeki pratik oyunlarının hepsi, kendi cihazlarınızda çevrimdışı çalışacak şekilde yeniden yazıldı. Bir kategori seçin, oynayın; her oyundan önce veya sonra kurallar ve taktikler sekmesine bakın. Sonuçlar bu cihazda kalır.')}</p>
        <Tiles items={[
          { k: t('Games', 'Oyun'), v: GAMES.filter((g) => g.phase === 1).length },
          { k: t('Categories', 'Kategori'), v: CATEGORIES.length },
          { k: t('Runs played', 'Oynanan'), v: played },
        ]} />
      </div>
      {CATEGORIES.map((c) => (
        <section key={c.id}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 style={{ cursor: 'pointer' }} onClick={() => openCat(c.id)}>{lang === 'tr' ? c.tr : c.name} <span className="faint" style={{ fontWeight: 400, fontSize: 13 }}>{lang === 'tr' ? c.name : ''}</span></h2>
          </div>
          <p className="muted" style={{ marginTop: -4 }}>{t(c.blurb[0], c.blurb[1])}</p>
          <div className="grid2" style={{ marginTop: 8 }}>{GAMES.filter((g) => g.cat === c.id).map((g) => <GameCard key={g.id} g={g} history={history} open={open} />)}</div>
        </section>
      ))}
    </div>
  );
}

function CategoryPage({ cat, history, open }: { cat: string; history: History; open: (id: string) => void }) {
  const t = useT();
  const c = catById(cat);
  return (
    <div className="col">
      <h1>{t(c.name, c.tr)}</h1>
      <p className="muted">{t(c.blurb[0], c.blurb[1])}</p>
      <div className="grid2">{GAMES.filter((g) => g.cat === cat).map((g) => <GameCard key={g.id} g={g} history={history} open={open} />)}</div>
    </div>
  );
}

function GamePage({ meta, tab, setTab, history, playKey, restart, onFinish, onClear }: {
  meta: GameMeta; tab: 'play' | 'rules' | 'history'; setTab: (t: 'play' | 'rules' | 'history') => void; history: Result[];
  playKey: number; restart: () => void; onFinish: (r: Omit<Result, 'ts'>) => void; onClear: () => void;
}) {
  const t = useT();
  const c = catById(meta.cat);
  const Comp = meta.Comp;
  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div className="muted" style={{ fontSize: 12 }}>{t(c.name, c.tr)}</div>
          <h1>{meta.name}</h1>
          <div className="row" style={{ gap: 6 }}>{meta.measures.map((m, i) => <span key={i} className="pill">{t(m[0], m[1])}</span>)}</div>
        </div>
        {tab === 'play' && <button className="btn sm" onClick={restart}>{t('Restart', 'Yeniden başlat')}</button>}
      </div>
      <div className="tabs">
        <button className={tab === 'play' ? 'on' : ''} onClick={() => setTab('play')}>{t('Play', 'Oyna')}</button>
        <button className={tab === 'rules' ? 'on' : ''} onClick={() => setTab('rules')}>{t('Rules & tricks', 'Kurallar ve taktikler')}</button>
        <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>{t('History', 'Geçmiş')} {history.length ? `(${history.length})` : ''}</button>
      </div>
      {/* The game stays mounted while you read the rules, so a running game is not lost. */}
      <div style={{ display: tab === 'play' ? 'block' : 'none' }}>
        {Comp ? (
          <Suspense fallback={<div className="muted">{t('Loading…', 'Yükleniyor…')}</div>}>
            <Comp key={playKey} gameId={meta.id} onFinish={onFinish} />
          </Suspense>
        ) : <div className="banner">{t('Coming in phase 2.', '2. aşamada geliyor.')}</div>}
      </div>
      {tab === 'rules' && <RulesView id={meta.id} />}
      {tab === 'history' && <HistoryView history={history} onClear={onClear} lower={meta.higherIsBetter === false} />}
    </div>
  );
}

function RulesView({ id }: { id: string }) {
  const t = useT();
  const r = RULES[id];
  if (!r) return <div className="muted">—</div>;
  return (
    <div className="rules col" style={{ gap: 4, maxWidth: 900 }}>
      <div className="panel"><MathText text={t(r.summary[0], r.summary[1])} /></div>
      <h2>{t('How to play', 'Nasıl oynanır')}</h2>
      {r.steps.map((s, i) => (
        <div className="step" key={i}><b className="n">{i + 1}</b><div><b>{t(s.t[0], s.t[1])}</b><div className="muted"><MathText text={t(s.d[0], s.d[1])} /></div></div></div>
      ))}
      <h2>{t('Scoring', 'Puanlama')}</h2>
      <ul>{r.scoring.map((s, i) => <li key={i}><MathText text={t(s[0], s[1])} /></li>)}</ul>
      {r.formulas && r.formulas.length > 0 && <>
        <h2>{t('Key formulas', 'Temel formüller')}</h2>
        {r.formulas.map((f, i) => <div key={i}><Tex src={f.tex} block />{f.note && <div className="muted" style={{ marginTop: -2, marginBottom: 6, fontSize: 13 }}><MathText text={t(f.note[0], f.note[1])} /></div>}</div>)}
      </>}
      <h2>{t('Strategy and tricks', 'Strateji ve taktikler')}</h2>
      <ul>{r.tricks.map((s, i) => <li key={i}><MathText text={t(s[0], s[1])} /></li>)}</ul>
      {r.mistakes && r.mistakes.length > 0 && <>
        <h2>{t('Common mistakes', 'Sık yapılan hatalar')}</h2>
        <ul>{r.mistakes.map((s, i) => <li key={i}><MathText text={t(s[0], s[1])} /></li>)}</ul>
      </>}
      {r.example && <>
        <h2>{t('Worked example', 'Çözümlü örnek')}</h2>
        <div className="panel"><MathText text={t(r.example[0], r.example[1])} /></div>
      </>}
    </div>
  );
}

function HistoryView({ history, onClear, lower }: { history: Result[]; onClear: () => void; lower?: boolean }) {
  const t = useT();
  const labels = useMemo(() => [...new Set(history.map((r) => r.label))], [history]);
  const [label, setLabel] = useState<string>(labels[labels.length - 1] ?? '');
  useEffect(() => { if (!labels.includes(label) && labels.length) setLabel(labels[labels.length - 1]); }, [labels, label]);
  if (!history.length) return <div className="banner">{t('No runs yet. Play once and your results appear here.', 'Henüz oyun yok. Bir kez oynayın, sonuçlarınız burada görünür.')}</div>;
  const rs = history.filter((r) => r.label === label);
  const scores = rs.map((r) => r.score);
  return (
    <div className="col">
      <div className="row">
        <label className="lbl" style={{ margin: 0 }}>{t('Setup', 'Ayar')}</label>
        <select className="field" style={{ maxWidth: 420 }} value={label} onChange={(e) => setLabel(e.target.value)}>
          {labels.map((l) => <option key={l} value={l}>{l} ({history.filter((r) => r.label === l).length})</option>)}
        </select>
      </div>
      <Tiles items={[
        { k: t('Runs', 'Oyun'), v: rs.length },
        { k: t('Best', 'En iyi'), v: fmtAuto(lower ? Math.min(...scores) : Math.max(...scores), 2) },
        { k: t('Average', 'Ortalama'), v: fmtAuto(mean(scores), 2) },
        { k: t('Last', 'Son'), v: fmtAuto(scores[scores.length - 1], 2) },
      ]} />
      <div className="panel"><div className="panel-h">{t('Score by attempt', 'Denemeye göre skor')}</div><LineChart series={[{ name: 'score', pts: scores }]} /></div>
      <div className="panel scroll-x">
        <table className="t">
          <thead><tr><th>{t('Date', 'Tarih')}</th><th className="r">{t('Score', 'Skor')}</th><th>{t('Details', 'Detay')}</th></tr></thead>
          <tbody>{rs.slice().reverse().slice(0, 50).map((r) => (
            <tr key={r.ts}><td className="mono" style={{ whiteSpace: 'nowrap' }}>{new Date(r.ts).toLocaleString()}</td><td className="r mono">{fmtAuto(r.score, 2)}</td><td className="muted">{r.detail}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <div><button className="btn sm ghost" onClick={() => { if (confirm(t('Delete this game\'s history?', 'Bu oyunun geçmişi silinsin mi?'))) onClear(); }}>{t('Clear this game\'s history', 'Bu oyunun geçmişini temizle')}</button></div>
    </div>
  );
}

function Progress({ history, open }: { history: History; open: (id: string) => void }) {
  const t = useT();
  const rows = GAMES.filter((g) => history[g.id]?.length);
  return (
    <div className="col">
      <h1>{t('Progress', 'İlerleme')}</h1>
      {!rows.length && <div className="banner">{t('Nothing played yet.', 'Henüz bir şey oynanmadı.')}</div>}
      {rows.length > 0 && (
        <div className="panel scroll-x">
          <table className="t">
            <thead><tr><th>{t('Game', 'Oyun')}</th><th className="r">{t('Runs', 'Oyun')}</th><th className="r">{t('Best', 'En iyi')}</th><th className="r">{t('Last', 'Son')}</th><th>{t('Last played', 'Son oynama')}</th></tr></thead>
            <tbody>{rows.map((g) => {
              const h = history[g.id]; const last = h[h.length - 1];
              return (
                <tr key={g.id} style={{ cursor: 'pointer' }} onClick={() => open(g.id)}>
                  <td>{g.name}</td><td className="r mono">{h.length}</td><td className="r mono">{fmtAuto(Math.max(...h.map((r) => r.score)), 2)}</td>
                  <td className="r mono">{fmtAuto(last.score, 2)}</td><td className="muted">{new Date(last.ts).toLocaleDateString()}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SettingsPage({ settings, setSettings, onImported }: { settings: Settings; setSettings: (s: Settings) => void; onImported: () => void }) {
  const t = useT();
  const [msg, setMsg] = useState('');
  const [text, setText] = useState('');
  const doExport = async () => {
    const data = exportBackup();
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.download = `spread-desk-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    } catch { /* fall through to the text box */ }
    try { await navigator.clipboard.writeText(data); setMsg(t('Backup saved and copied to the clipboard.', 'Yedek kaydedildi ve panoya kopyalandı.')); } catch { setText(data); setMsg(t('Copy the text below to keep your backup.', 'Yedeği saklamak için aşağıdaki metni kopyalayın.')); }
  };
  const doImport = (s: string) => { const ok = importBackup(s); setMsg(ok ? t('Backup imported.', 'Yedek içe aktarıldı.') : t('That is not a Spread Desk backup.', 'Bu bir Spread Desk yedeği değil.')); if (ok) onImported(); };
  return (
    <div className="col" style={{ maxWidth: 720 }}>
      <h1>{t('Settings & backup', 'Ayarlar ve yedek')}</h1>
      <div className="panel col">
        <div className="row"><span style={{ width: 120 }}>{t('Language', 'Dil')}</span><Seg value={settings.lang} options={[{ v: 'en', label: 'English' }, { v: 'tr', label: 'Türkçe' }]} onChange={(v) => setSettings({ ...settings, lang: v })} /></div>
        <div className="row"><span style={{ width: 120 }}>{t('Theme', 'Tema')}</span><Seg value={settings.theme} options={[{ v: 'dark', label: 'TT Dark' }, { v: 'light', label: 'TT Light' }]} onChange={(v) => setSettings({ ...settings, theme: v })} /></div>
        <div className="row"><span style={{ width: 120 }}>{t('Sound', 'Ses')}</span><Seg value={settings.sound} options={[{ v: true, label: t('On', 'Açık') }, { v: false, label: t('Off', 'Kapalı') }]} onChange={(v) => setSettings({ ...settings, sound: v })} /></div>
      </div>
      <div className="panel col">
        <div className="panel-h">{t('Backup', 'Yedek')}</div>
        <p className="muted">{t('Your history lives only on this device. Export it to move it to another device or keep a copy.', 'Geçmişiniz yalnızca bu cihazda durur. Başka cihaza taşımak veya kopya saklamak için dışa aktarın.')}</p>
        <div className="row">
          <button className="btn primary" onClick={doExport}>{t('Export backup', 'Yedeği dışa aktar')}</button>
          <label className="btn">{t('Import from file', 'Dosyadan içe aktar')}<input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={async (e) => { const f = e.target.files?.[0]; if (f) doImport(await f.text()); }} /></label>
        </div>
        <textarea className="field mono" rows={4} placeholder={t('…or paste a backup here', '…veya yedeği buraya yapıştırın')} value={text} onChange={(e) => setText(e.target.value)} />
        <div><button className="btn sm" disabled={!text.trim()} onClick={() => doImport(text)}>{t('Import pasted text', 'Yapıştırılanı içe aktar')}</button></div>
        {msg && <div className="banner info">{msg}</div>}
      </div>
      <div className="faint" style={{ fontSize: 12 }}>Spread Desk {__APP_VERSION__} · {fmt(GAMES.filter((g) => g.phase === 1).length)} {t('games', 'oyun')}</div>
    </div>
  );
}
