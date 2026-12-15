import { Suspense, lazy, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CATEGORIES, GAMES, catById, gameById, type GameMeta } from './catalog';
import { RULES } from './content/rules';
import { THEMES, LangCtx, useLang, addResult, clearHistory, exportBackup, importBackup, loadHistory, loadSettings, saveSettings, useT, type History, type Result, type Settings } from './lib/store';
import { setSound, sfx } from './lib/sound';
import { fmtAuto, mean } from './lib/util';
import { GameHistoryCtx, LineChart, MathText, Seg, Tex, Tiles } from './ui/kit';
import { App as CapApp } from '@capacitor/app';
import iconUrl from './assets/icon.svg';
import type { LibNav, LibView } from './library/nav';

const IQ = lazy(() => import('./library/IQ'));
const Courses = lazy(() => import('./library/Courses'));
const Reading = lazy(() => import('./library/Reading'));
const LIB_PAGES = { iq: 'iq', q: 'iq', plans: 'plans', plan: 'plans', courses: 'courses', course: 'courses', lesson: 'courses', read: 'read', article: 'read' } as const;
type LibSection = 'iq' | 'plans' | 'courses' | 'read';
const libSection = (v: View): LibSection | undefined => (LIB_PAGES as Record<string, LibSection>)[v.page];

type Tab = 'play' | 'rules' | 'history';
type View = { page: 'home' } | { page: 'cat'; cat: string } | { page: 'game'; id: string; tab: Tab } | { page: 'progress' } | { page: 'settings' } | LibView;

// ---- small drawn glyphs for the categories ----
const G = (d: ReactNode) => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const CAT_ICON: Record<string, ReactNode> = {
  mm: G(<><path d="M2 4h6M2 7h4M2 10h5" /><path d="M14 6h-5M14 9h-3M14 12h-4" /></>),
  mental: G(<><path d="M3 5h4M5 3v4M9 11h4M10 4l3 3M13 4l-3 3M3 11h4" /></>),
  mathtest: G(<><circle cx="8" cy="9" r="5" /><path d="M8 9V6.5M6.5 2h3" /></>),
  seqprac: G(<><circle cx="3" cy="11" r="1.2" /><circle cx="7" cy="8" r="1.2" /><circle cx="11" cy="5" r="1.2" /></>),
  seqtest: G(<><circle cx="3" cy="11" r="1.2" /><circle cx="7" cy="8" r="1.2" /><path d="M10 9l1.8 1.8L14.5 7" /></>),
  company: G(<><path d="M3 14V3h6v11M9 7h4v7M5 6h2M5 9h2M2 14h12" /></>),
  deriv: G(<><path d="M2 12h6l6-7" /><path d="M2 4v10h12" opacity=".4" /></>),
  cog: G(<><circle cx="4" cy="5" r="1.6" /><circle cx="12" cy="5" r="1.6" /><circle cx="8" cy="12" r="1.6" /><path d="M5.5 5h5M5 6.4l2.2 4.2M11 6.4l-2.2 4.2" /></>),
};
const LIB_ICON: Record<LibSection, ReactNode> = {
  iq: G(<><circle cx="8" cy="8" r="6" /><path d="M6.3 6.2a1.8 1.8 0 113 1.4c-.6.4-1.3.8-1.3 1.6M8 11.3v.2" /></>),
  plans: G(<><path d="M3 3.5h10M3 8h10M3 12.5h6" /><path d="M11.5 11l1.3 1.3L15 10" /></>),
  courses: G(<><path d="M2 4l6-2.5L14 4 8 6.5z" /><path d="M4.5 5.2v4.3c0 1 1.6 2 3.5 2s3.5-1 3.5-2V5.2" /></>),
  read: G(<><path d="M2 3h4.5A1.5 1.5 0 018 4.5V14a1.5 1.5 0 00-1.5-1.5H2zM14 3H9.5A1.5 1.5 0 008 4.5V14a1.5 1.5 0 011.5-1.5H14z" /></>),
};
const SearchIcon = () => <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="7" cy="7" r="5" /><path d="M11 11l3.5 3.5" /></svg>;
const Chevron = () => <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4.5 2.5L8 6l-3.5 3.5" /></svg>;

const bestOf = (g: GameMeta, rs: Result[]) => (rs.length ? (g.higherIsBetter === false ? Math.min(...rs.map((r) => r.score)) : Math.max(...rs.map((r) => r.score))) : null);
const ago = (ts: number, tr: boolean) => {
  const d = Math.floor((Date.now() - ts) / 86400000);
  if (d <= 0) return tr ? 'bugün' : 'today';
  if (d === 1) return tr ? 'dün' : 'yesterday';
  return tr ? `${d} gün önce` : `${d} days ago`;
};

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [stack, setStack] = useState<View[]>([{ page: 'home' }]);
  const [history, setHistory] = useState<History>(loadHistory);
  const [playKey, setPlayKey] = useState(0);
  const [query, setQuery] = useState('');
  const view = stack[stack.length - 1];

  useEffect(() => { document.documentElement.dataset.theme = settings.theme; document.documentElement.lang = settings.lang; saveSettings(settings); setSound(settings.sound); }, [settings]);

  // A new page starts at the top.
  useEffect(() => { document.querySelector('.main')?.scrollTo(0, 0); }, [view]);
  const go = useCallback((v: View) => setStack((s) => [...s, v]), []);
  const replace = useCallback((v: View) => setStack((s) => [...s.slice(0, -1), v]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const home = () => setStack([{ page: 'home' }]);

  useEffect(() => {
    let remove: (() => void) | undefined;
    CapApp.addListener('backButton', () => {
      setStack((s) => { if (s.length > 1) return s.slice(0, -1); CapApp.exitApp(); return s; });
    }).then((h) => { remove = () => h.remove(); }).catch(() => { /* not on Android */ });
    return () => remove?.();
  }, []);

  const onFinish = useCallback((gameId: string, r: Omit<Result, 'ts'>) => { setHistory(addResult(gameId, { ...r, ts: Date.now() })); sfx.end(); }, []);

  const lang = settings.lang;
  const t = (en: string, tr: string) => (lang === 'tr' ? tr : en);
  const activeCat = view.page === 'cat' ? view.cat : view.page === 'game' ? gameById(view.id)?.cat : undefined;
  const openGame = (id: string) => { setQuery(''); go({ page: 'game', id, tab: 'play' }); };
  const libNav: LibNav = useMemo(() => ({ go: (v) => go(v), replace: (v) => replace(v), openGame: (id) => go({ page: 'game', id, tab: 'play' }) }), [go, replace]);
  const sec = libSection(view);
  const libRoot = (v: LibView) => setStack([{ page: 'home' }, v]);

  return (
    <LangCtx.Provider value={lang}>
      <div className="app">
        <header className="topbar">
          <div className="brand" onClick={home} role="button" tabIndex={0}>
            <img src={iconUrl} alt="" />
            <div>Spread Desk<small>{t('Trading interview simulator', 'Trading mülakat simülatörü')}</small></div>
          </div>
          <div className="lead">
            {stack.length > 1 && <button className="iconbtn" onClick={back} aria-label={t('Back', 'Geri')} title={t('Back', 'Geri')}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M10 3L5 8l5 5" /></svg></button>}
            <label className="search">
              <SearchIcon />
              <input value={query} placeholder={t('Find a game, a firm or a skill…', 'Oyun, firma veya beceri ara…')} onChange={(e) => { setQuery(e.target.value); if (view.page !== 'home') setStack([{ page: 'home' }]); }} />
            </label>
          </div>
          <div className="tools">
            <Seg value={lang} options={[{ v: 'en', label: 'EN' }, { v: 'tr', label: 'TR' }]} onChange={(v) => setSettings({ ...settings, lang: v })} />
            <select className="field theme-pick" title={t('Theme', 'Tema')} value={settings.theme} onChange={(e) => setSettings({ ...settings, theme: e.target.value as Settings['theme'] })}>
              {THEMES.map((th) => <option key={th.id} value={th.id}>{t(th.en, th.tr)}</option>)}
            </select>
          </div>
        </header>
        <div className="body">
          <nav className="sidebar">
            <button className={`navitem ${view.page === 'home' ? 'active' : ''}`} onClick={home}><span className="ico">{G(<><rect x="2" y="2" width="5" height="5" /><rect x="9" y="2" width="5" height="5" /><rect x="2" y="9" width="5" height="5" /><rect x="9" y="9" width="5" height="5" /></>)}</span><span>{t('All games', 'Tüm oyunlar')}</span><span className="count">{GAMES.length}</span></button>
            <h6>{t('Categories', 'Kategoriler')}</h6>
            {CATEGORIES.map((c) => {
              const gs = GAMES.filter((g) => g.cat === c.id);
              const played = gs.filter((g) => history[g.id]?.length).length;
              return (
                <button key={c.id} className={`navitem ${activeCat === c.id ? 'active' : ''}`} onClick={() => setStack([{ page: 'home' }, { page: 'cat', cat: c.id }])}>
                  <span className="ico">{CAT_ICON[c.id]}</span><span>{lang === 'tr' ? c.tr : c.name}</span><span className="count">{played ? `${played}/${gs.length}` : gs.length}</span>
                  <span className={`prog ${played ? "" : "empty"}`}><i style={{ width: `${(played / gs.length) * 100}%` }} /></span>
                </button>
              );
            })}
            <h6>{t('Library', 'Kütüphane')}</h6>
            {([['iq', t('Interview questions', 'Mülakat soruları'), '1,071', { page: 'iq', tab: 'cats' }], ['plans', t('Study plans', 'Çalışma planları'), '4', { page: 'plans' }],
              ['courses', t('Courses', 'Kurslar'), '13', { page: 'courses' }], ['read', t('Firms and articles', 'Firmalar ve makaleler'), '125', { page: 'read', tab: 'profiles' }]] as [LibSection, string, string, LibView][]).map(([k, label, n, v]) => (
              <button key={k} className={`navitem ${sec === k ? 'active' : ''}`} onClick={() => libRoot(v)}><span className="ico">{LIB_ICON[k]}</span><span>{label}</span><span className="count">{n}</span></button>
            ))}
            <h6>{t('You', 'Siz')}</h6>
            <button className={`navitem ${view.page === 'progress' ? 'active' : ''}`} onClick={() => setStack([{ page: 'home' }, { page: 'progress' }])}><span className="ico">{G(<path d="M2 13l4-5 3 3 5-7" />)}</span><span>{t('Progress', 'İlerleme')}</span><span /></button>
            <button className={`navitem ${view.page === 'settings' ? 'active' : ''}`} onClick={() => setStack([{ page: 'home' }, { page: 'settings' }])}><span className="ico">{G(<><circle cx="8" cy="8" r="2.2" /><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" /></>)}</span><span>{t('Settings & backup', 'Ayarlar ve yedek')}</span><span /></button>
          </nav>
          <main className="main">
            {view.page === 'home' && <Home history={history} query={query} open={openGame} openLib={libRoot} />}
            {view.page === 'cat' && <CategoryPage cat={view.cat} history={history} open={openGame} />}
            {view.page === 'game' && (
              <GameHistoryCtx.Provider value={{ scores: (history[view.id] || []).map((r) => r.score), lower: gameById(view.id)?.higherIsBetter === false }}>
                <GamePage
                  meta={gameById(view.id)!} tab={view.tab} setTab={(tab) => replace({ ...view, tab })} history={history[view.id] || []}
                  playKey={playKey} restart={() => setPlayKey((k) => k + 1)} onFinish={(r) => onFinish(view.id, r)}
                  onClear={() => { clearHistory(view.id); setHistory(loadHistory()); }}
                  openCat={(cat) => setStack([{ page: 'home' }, { page: 'cat', cat }])}
                />
              </GameHistoryCtx.Provider>
            )}
            {view.page === 'progress' && <Progress history={history} open={(id) => go({ page: 'game', id, tab: 'history' })} />}
            {sec && (
              <Suspense fallback={<div className="muted">{t('Loading…', 'Yükleniyor…')}</div>}>
                {(sec === 'iq' || sec === 'plans') && <IQ view={view as LibView} nav={libNav} />}
                {sec === 'courses' && <Courses view={view as LibView} nav={libNav} />}
                {sec === 'read' && <Reading view={view as LibView} nav={libNav} />}
              </Suspense>
            )}
            {view.page === 'settings' && <SettingsPage settings={settings} setSettings={setSettings} onImported={() => setHistory(loadHistory())} />}
          </main>
        </div>
        <StatusBar history={history} view={view} />
      </div>
    </LangCtx.Provider>
  );
}

/** TT-style status bar: connection (offline, local data), what is open, session count, clock. */
function StatusBar({ history, view }: { history: History; view: View }) {
  const t = useT();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  const today = Object.values(history).flat().filter((r) => Date.now() - r.ts < 86400000).length;
  const where = view.page === 'game' ? gameById(view.id)?.name : view.page === 'cat' ? catById(view.cat).name : view.page === 'progress' ? t('Progress', 'İlerleme') : view.page === 'settings' ? t('Settings', 'Ayarlar') : libSection(view) ? ({ iq: t('Interview questions', 'Mülakat soruları'), plans: t('Study plans', 'Çalışma planları'), courses: t('Courses', 'Kurslar'), read: t('Firms and articles', 'Firmalar ve makaleler') } as Record<LibSection, string>)[libSection(view)!] : t('All games', 'Tüm oyunlar');
  return (
    <footer className="statusbar">
      <span><i className="dot" />{t('Offline · data on this device', 'Çevrimdışı · veriler bu cihazda')}</span>
      <span className="hide-m">{where}</span>
      <span className="sp" />
      <span className="hide-m">{t('Runs today', 'Bugünkü oyun')}: {today}</span>
      <span className="mono">{now.toLocaleTimeString('en-GB')}</span>
    </footer>
  );
}

/** One category as a watchlist: each game is a row, like an instrument on a trading screen. */
function Watchlist({ catId, games, history, open, showHead = true }: { catId: string; games: GameMeta[]; history: History; open: (id: string) => void; showHead?: boolean }) {
  const t = useT(); const lang = useLang();
  const c = catById(catId);
  const played = games.filter((g) => history[g.id]?.length).length;
  return (
    <section className="wl">
      {showHead && (
        <div className="wl-head">
          <span className="ico">{CAT_ICON[catId]}</span>
          <div><h2>{lang === 'tr' ? c.tr : c.name}</h2><p>{t(c.blurb[0], c.blurb[1])}</p></div>
          <span className="meta">{played} / {games.length} {t('played', 'oynandı')}</span>
        </div>
      )}
      <div className="wl-cols"><span>{t('Game', 'Oyun')}</span><span>{t('What it trains', 'Neyi çalıştırır')}</span><span>{t('Length', 'Süre')}</span><span className="r">{t('Runs', 'Oyun')}</span><span className="r">{t('Your best', 'En iyiniz')}</span><span className="r">{t('Last played', 'Son oynama')}</span><span /></div>
      {games.map((g) => {
        const rs = history[g.id] || []; const best = bestOf(g, rs);
        return (
          <button key={g.id} className="wl-row" onClick={() => open(g.id)}>
            <span className="nm">{g.name}</span>
            <span className="ms">{g.measures.map((m) => t(m[0], m[1])).join(', ')}</span>
            <span className="tm">{t(g.time[0], g.time[1])}</span>
            <span className="rn r">{rs.length || '–'}</span>
            <span className="best r">{best !== null ? fmtAuto(best, 1) : <span className="faint">–</span>}</span>
            <span className="lp">{rs.length ? ago(rs[rs.length - 1].ts, lang === 'tr') : '–'}</span>
            <span className="go"><Chevron /></span>
          </button>
        );
      })}
    </section>
  );
}

function Home({ history, query, open, openLib }: { history: History; query: string; open: (id: string) => void; openLib: (v: LibView) => void }) {
  const t = useT(); const lang = useLang();
  const all = Object.entries(history).flatMap(([id, rs]) => rs.map((r) => ({ id, ...r }))).sort((a, b) => b.ts - a.ts);
  const last = all[0];
  const lastGame = last ? gameById(last.id) : undefined;
  const today = all.filter((r) => Date.now() - r.ts < 86400000).length;
  const tried = GAMES.filter((g) => history[g.id]?.length).length;
  const q = query.trim().toLowerCase();
  const match = (g: GameMeta) => !q || g.name.toLowerCase().includes(q) || g.measures.some((m) => m[0].toLowerCase().includes(q) || m[1].toLowerCase().includes(q)) || catById(g.cat).name.toLowerCase().includes(q) || catById(g.cat).tr.toLowerCase().includes(q);
  const cats = CATEGORIES.map((c) => ({ c, games: GAMES.filter((g) => g.cat === c.id && match(g)) })).filter((x) => x.games.length);
  return (
    <div className="col" style={{ gap: 18 }}>
      {!q && (
        <>
          <div>
            <h1>{t('Your trading interview desk', 'Trading mülakat masanız')}</h1>
            <p className="muted" style={{ maxWidth: 720 }}>{t('Every practice game from the site, rebuilt to run offline. Each game has its rules, tricks and your history one tab away.', 'Sitedeki tüm pratik oyunları, çevrimdışı çalışacak şekilde yeniden yazıldı. Her oyunun kuralları, taktikleri ve geçmişiniz bir sekme uzakta.')}</p>
          </div>
          <div className="strip">
            <div className="resume">
              {lastGame ? (<div style={{ minWidth: 0 }}><span className="k">{t('Pick up where you left off', 'Kaldığınız yerden devam')}</span><b>{lastGame.name}</b><span className="faint" style={{ fontSize: 12.5 }}>{ago(last.ts, lang === 'tr')}, {t('score', 'skor')} {fmtAuto(last.score, 1)}</span></div>)
                : (<div style={{ minWidth: 0 }}><span className="k">{t('Start here', 'Buradan başlayın')}</span><b>Make Me a Market - Facts & Guesstimates</b><span className="faint" style={{ fontSize: 12.5 }}>{t('the most common interview exercise', 'en yaygın mülakat egzersizi')}</span></div>)}
              <button className="btn primary" onClick={() => open(lastGame ? lastGame.id : 'mmm')}>{lastGame ? t('Resume', 'Devam et') : t('Play', 'Oyna')}</button>
            </div>
            <div><span className="k">{t('Games tried', 'Denenen oyun')}</span><div className="v">{tried}<span className="faint" style={{ fontSize: 14 }}> / {GAMES.length}</span></div></div>
            <div><span className="k">{t('Runs today', 'Bugünkü oyun')}</span><div className="v">{today}</div></div>
            <div><span className="k">{t('All runs', 'Toplam oyun')}</span><div className="v">{all.length}</div></div>
          </div>
          <div className="lib-tiles">
            {([['iq', t('Interview questions', 'Mülakat soruları'), t('1,071 questions with solutions, by category and firm', '1.071 soru ve çözümü, kategori ve firmaya göre'), { page: 'iq', tab: 'cats' }],
              ['plans', t('Study plans', 'Çalışma planları'), t('Cards, coins, dice and the Quant Guide', 'Kartlar, yazı-tura, zarlar ve Quant Guide'), { page: 'plans' }],
              ['courses', t('Courses', 'Kurslar'), t('13 courses, 237 lessons and topics', '13 kurs, 237 ders ve konu'), { page: 'courses' }],
              ['read', t('Firms and articles', 'Firmalar ve makaleler'), t('Firm profiles, interview guides, articles', 'Firma profilleri, mülakat rehberleri, makaleler'), { page: 'read', tab: 'profiles' }]] as [LibSection, string, string, LibView][]).map(([k, h, d, v]) => (
              <button key={k} className="lib-tile" onClick={() => openLib(v)}><span className="ico">{LIB_ICON[k]}</span><span><b>{h}</b><small>{d}</small></span><Chevron /></button>
            ))}
          </div>
        </>
      )}
      {q && <div className="muted">{cats.reduce((s, x) => s + x.games.length, 0)} {t(`games match “${query}”`, `oyun “${query}” ile eşleşti`)}</div>}
      {cats.map(({ c, games }) => <Watchlist key={c.id} catId={c.id} games={games} history={history} open={open} />)}
      {q && !cats.length && <div className="banner info">{t('No game matches that. Try a firm name (Citadel, IMC) or a skill (Kelly, sequences).', 'Eşleşen oyun yok. Bir firma adı (Citadel, IMC) veya beceri (Kelly, dizi) deneyin.')}</div>}
    </div>
  );
}

function CategoryPage({ cat, history, open }: { cat: string; history: History; open: (id: string) => void }) {
  const t = useT(); const lang = useLang();
  const c = catById(cat);
  return (
    <div className="col" style={{ gap: 16 }}>
      <div><h1>{lang === 'tr' ? c.tr : c.name}</h1><p className="muted">{t(c.blurb[0], c.blurb[1])}{lang === 'tr' && <span className="faint"> ({c.name})</span>}</p></div>
      <Watchlist catId={cat} games={GAMES.filter((g) => g.cat === cat)} history={history} open={open} showHead={false} />
    </div>
  );
}

function GamePage({ meta, tab, setTab, history, playKey, restart, onFinish, onClear, openCat }: {
  meta: GameMeta; tab: Tab; setTab: (t: Tab) => void; history: Result[]; playKey: number; restart: () => void;
  onFinish: (r: Omit<Result, 'ts'>) => void; onClear: () => void; openCat: (c: string) => void;
}) {
  const t = useT(); const lang = useLang();
  const c = catById(meta.cat);
  const Comp = meta.Comp;
  const best = bestOf(meta, history);
  const last = history[history.length - 1];
  return (
    <div>
      <div className="ghead">
        <div>
          <div className="crumb"><span style={{ color: 'var(--accent)', display: 'grid' }}>{CAT_ICON[meta.cat]}</span><button onClick={() => openCat(meta.cat)}>{lang === 'tr' ? c.tr : c.name}</button></div>
          <h1>{meta.name}</h1>
          <div className="chips">{meta.measures.map((m, i) => <span key={i} className="pill">{t(m[0], m[1])}</span>)}<span className="pill" style={{ background: 'transparent' }}>{t(meta.time[0], meta.time[1])}</span></div>
        </div>
        <div className="gstats">
          <div><div className="k">{t('Runs', 'Oyun')}</div><div className="v">{history.length || '–'}</div></div>
          <div><div className="k">{t('Your best', 'En iyiniz')}</div><div className="v gold">{best !== null ? fmtAuto(best, 1) : '–'}</div></div>
          <div><div className="k">{t('Last', 'Son')}</div><div className="v">{last ? fmtAuto(last.score, 1) : '–'}</div></div>
        </div>
      </div>
      <div className="tabs">
        <button className={tab === 'play' ? 'on' : ''} onClick={() => setTab('play')}>{t('Play', 'Oyna')}</button>
        <button className={tab === 'rules' ? 'on' : ''} onClick={() => setTab('rules')}>{t('Rules & tricks', 'Kurallar ve taktikler')}</button>
        <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>{t('History', 'Geçmiş')}{history.length ? ` (${history.length})` : ''}</button>
        <span style={{ flex: 1 }} />
        {tab === 'play' && <button className="btn ghost sm" style={{ alignSelf: 'center' }} onClick={restart}>{t('Restart', 'Yeniden başlat')}</button>}
      </div>
      {/* The game stays mounted while you read the rules, so a running game is not lost. */}
      <div style={{ display: tab === 'play' ? 'block' : 'none' }}>
        {Comp ? (
          <Suspense fallback={<div className="muted">{t('Loading…', 'Yükleniyor…')}</div>}>
            <Comp key={playKey} gameId={meta.id} onFinish={onFinish} />
          </Suspense>
        ) : <div className="banner">{t('Not available yet.', 'Henüz yok.')}</div>}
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
    <div className="rules col" style={{ gap: 4 }}>
      <div className="lead"><MathText text={t(r.summary[0], r.summary[1])} /></div>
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
  if (!history.length) return <div className="banner info">{t('No runs yet. Finish one game and its result shows up here, grouped by the settings you played.', 'Henüz oyun yok. Bir oyunu bitirdiğinizde sonucu, oynadığınız ayara göre gruplanmış olarak burada görünür.')}</div>;
  const rs = history.filter((r) => r.label === label);
  const scores = rs.map((r) => r.score);
  return (
    <div className="col">
      <div className="row">
        <span className="muted">{t('Settings played', 'Oynanan ayar')}</span>
        <select className="field" style={{ maxWidth: 420 }} value={label} onChange={(e) => setLabel(e.target.value)}>
          {labels.map((l) => <option key={l} value={l}>{l} ({history.filter((r) => r.label === l).length})</option>)}
        </select>
      </div>
      <Tiles items={[
        { k: t('Runs', 'Oyun'), v: rs.length },
        { k: t('Best', 'En iyi'), v: fmtAuto(lower ? Math.min(...scores) : Math.max(...scores), 2), cls: 'gold' },
        { k: t('Average', 'Ortalama'), v: fmtAuto(mean(scores), 2) },
        { k: t('Last', 'Son'), v: fmtAuto(scores[scores.length - 1], 2) },
      ]} />
      <div className="panel"><div className="panel-h">{t('Score by attempt', 'Denemeye göre skor')}</div><LineChart series={[{ name: 'score', pts: scores, color: 'var(--gold)' }]} /></div>
      <div className="panel scroll-x" style={{ padding: 0 }}>
        <table className="t">
          <thead><tr><th>{t('Date', 'Tarih')}</th><th className="r">{t('Score', 'Skor')}</th><th>{t('Details', 'Detay')}</th></tr></thead>
          <tbody>{rs.slice().reverse().slice(0, 50).map((r) => (
            <tr key={r.ts}><td style={{ whiteSpace: 'nowrap' }}>{new Date(r.ts).toLocaleString()}</td><td className="r">{fmtAuto(r.score, 2)}</td><td className="muted">{r.detail}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <div><button className="btn sm ghost" onClick={() => { if (confirm(t('Delete this game\'s history?', 'Bu oyunun geçmişi silinsin mi?'))) onClear(); }}>{t('Clear this game\'s history', 'Bu oyunun geçmişini temizle')}</button></div>
    </div>
  );
}

function Progress({ history, open }: { history: History; open: (id: string) => void }) {
  const t = useT(); const lang = useLang();
  const rows = GAMES.filter((g) => history[g.id]?.length);
  return (
    <div className="col">
      <h1>{t('Progress', 'İlerleme')}</h1>
      {!rows.length && <div className="banner info">{t('Nothing played yet. Your best and last score for every game you play will collect here.', 'Henüz oyun yok. Oynadığınız her oyunun en iyi ve son skoru burada toplanır.')}</div>}
      {rows.length > 0 && (
        <div className="panel scroll-x" style={{ padding: 0 }}>
          <table className="t">
            <thead><tr><th>{t('Game', 'Oyun')}</th><th>{t('Category', 'Kategori')}</th><th className="r">{t('Runs', 'Oyun')}</th><th className="r">{t('Best', 'En iyi')}</th><th className="r">{t('Last', 'Son')}</th><th className="r">{t('Last played', 'Son oynama')}</th></tr></thead>
            <tbody>{rows.map((g) => {
              const h = history[g.id]; const last = h[h.length - 1]; const c = catById(g.cat);
              return (
                <tr key={g.id} style={{ cursor: 'pointer' }} onClick={() => open(g.id)}>
                  <td>{g.name}</td><td className="muted">{lang === 'tr' ? c.tr : c.name}</td><td className="r">{h.length}</td><td className="r gold">{fmtAuto(bestOf(g, h)!, 2)}</td>
                  <td className="r">{fmtAuto(last.score, 2)}</td><td className="r muted">{ago(last.ts, lang === 'tr')}</td>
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
  const doImport = (s: string) => { const ok = importBackup(s); setMsg(ok ? t('Backup imported.', 'Yedek içe aktarıldı.') : t('That is not a Spread Desk backup. Export one from Settings on the other device.', 'Bu bir Spread Desk yedeği değil. Diğer cihazda Ayarlar\'dan dışa aktarın.')); if (ok) onImported(); };
  const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="ticket-row"><span className="lbl">{label}</span><div>{children}</div></div>;
  return (
    <div className="col" style={{ maxWidth: 760 }}>
      <h1>{t('Settings & backup', 'Ayarlar ve yedek')}</h1>
      <div className="panel" style={{ paddingTop: 6, paddingBottom: 6 }}>
        <Row label={t('Language', 'Dil')}><Seg value={settings.lang} options={[{ v: 'en', label: 'English' }, { v: 'tr', label: 'Türkçe' }]} onChange={(v) => setSettings({ ...settings, lang: v })} /></Row>
        <Row label={t('Theme', 'Tema')}>
          <div className="themes">{THEMES.map((th) => (
            <button key={th.id} className={`swatch ${settings.theme === th.id ? 'on' : ''}`} onClick={() => setSettings({ ...settings, theme: th.id })}>
              <div className="pv" style={{ background: th.sw[0] }}><i style={{ background: th.sw[1] }} /><i style={{ background: th.sw[2] }} /><i style={{ background: th.sw[3], gridColumn: '1 / 3', height: 6 }} /></div>
              <div className="nm">{t(th.en, th.tr)}</div>
            </button>))}</div>
        </Row>
        <Row label={t('Sound', 'Ses')}><Seg value={settings.sound} options={[{ v: true, label: t('On', 'Açık') }, { v: false, label: t('Off', 'Kapalı') }]} onChange={(v) => setSettings({ ...settings, sound: v })} /></Row>
      </div>
      <div className="panel col">
        <div className="panel-h">{t('Backup', 'Yedek')}</div>
        <p className="muted" style={{ margin: 0 }}>{t('Your history lives only on this device. Export it to move it to another device or keep a copy.', 'Geçmişiniz yalnızca bu cihazda durur. Başka cihaza taşımak veya kopya saklamak için dışa aktarın.')}</p>
        <div className="row">
          <button className="btn primary" onClick={doExport}>{t('Export backup', 'Yedeği dışa aktar')}</button>
          <label className="btn">{t('Import from file', 'Dosyadan içe aktar')}<input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={async (e) => { const f = e.target.files?.[0]; if (f) doImport(await f.text()); }} /></label>
        </div>
        <textarea className="field mono" rows={4} placeholder={t('…or paste a backup here', '…veya yedeği buraya yapıştırın')} value={text} onChange={(e) => setText(e.target.value)} />
        <div><button className="btn sm" disabled={!text.trim()} onClick={() => doImport(text)}>{t('Import pasted text', 'Yapıştırılanı içe aktar')}</button></div>
        {msg && <div className="banner info">{msg}</div>}
      </div>
      <div className="faint" style={{ fontSize: 12 }}>Spread Desk {__APP_VERSION__}, {GAMES.length} {t('games', 'oyun')}</div>
    </div>
  );
}
