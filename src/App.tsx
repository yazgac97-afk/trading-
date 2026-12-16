import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CATEGORIES, GAMES, catById, gameById, type GameMeta } from './catalog';
import { RULES } from './content/rules';
import type { Rules } from './content/types';
import type { B } from './catalog';
import { THEMES, LangCtx, useLang, addResult, clearHistory, loadHistory, loadSettings, saveSettings, useT, type History, type Result, type Settings } from './lib/store';
import { setSound, sfx } from './lib/sound';
import { fmt, fmtAuto, mean } from './lib/util';
import { Check, GameHistoryCtx, LineChart, MathText, Seg, Tex, Tiles } from './ui/kit';
import { App as CapApp } from '@capacitor/app';
import iconUrl from './assets/icon.svg';
import type { LibNav, LibView } from './library/nav';
import { DEFAULT_COLS as DEFAULT_COLS_UI, loadBookmarks as loadBm, DENSITIES, applyWorkspace, cycleDensity, deleteWorkspace, saveWorkspace, setUi, togglePanel, togglePin, toggleBookmark, useBookmarks, useUi, type ColId } from './lib/ui';
import { MODES, ModeCtx, withMode, type Mode } from './lib/mode';
import { clearAttempts } from './lib/attempts';
import { loadPrefs, savePrefs } from './lib/store';
import { ContextMenu, Palette, type Cmd, type MenuItem } from './ui/Palette';
import { dailyPlan, typeLabel } from './Analytics';
import { exportAll, importAll, restoreSnapshot, runMigrations, snapshotInfo, storageReport } from './lib/backup';

runMigrations();

const Analytics = lazy(() => import('./Analytics'));

const IQ = lazy(() => import('./library/IQ'));
const Courses = lazy(() => import('./library/Courses'));
const Reading = lazy(() => import('./library/Reading'));
const LIB_PAGES = { iq: 'iq', q: 'iq', plans: 'plans', plan: 'plans', courses: 'courses', course: 'courses', lesson: 'courses', read: 'read', article: 'read' } as const;
type LibSection = 'iq' | 'plans' | 'courses' | 'read';
const libSection = (v: View): LibSection | undefined => (LIB_PAGES as Record<string, LibSection>)[v.page];

type Tab = 'play' | 'rules' | 'history';
type View = { page: 'home' } | { page: 'cat'; cat: string } | { page: 'game'; id: string; tab: Tab; mode?: Mode } | { page: 'progress' } | { page: 'settings' } | { page: 'analytics' } | { page: 'bookmarks' } | LibView;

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
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const ui = useUi();
  const view = stack[stack.length - 1];

  useEffect(() => { document.documentElement.dataset.theme = settings.theme; document.documentElement.lang = settings.lang; saveSettings(settings); setSound(settings.sound); }, [settings]);
  useEffect(() => { document.documentElement.dataset.density = ui.density; }, [ui.density]);

  // A new page starts at the top; going back returns to where you were on the previous page.
  const scrolls = useRef<number[]>([]);
  const depth = useRef(stack.length);
  useEffect(() => {
    const el = document.querySelector('.main'); if (!el) return;
    const back_ = stack.length < depth.current; depth.current = stack.length;
    if (back_) { const y = scrolls.current[stack.length - 1] ?? 0; requestAnimationFrame(() => { el.scrollTo(0, y); setTimeout(() => el.scrollTo(0, y), 120); }); }
    else el.scrollTo(0, 0);
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = useCallback((v: View) => setStack((s) => { scrolls.current[s.length - 1] = document.querySelector('.main')?.scrollTop ?? 0; return [...s, v]; }), []);
  const replace = useCallback((v: View) => setStack((s) => [...s.slice(0, -1), v]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const home = () => setStack([{ page: 'home' }]);
  const root = useCallback((v: View) => setStack([{ page: 'home' }, v]), []);

  useEffect(() => {
    let remove: (() => void) | undefined;
    CapApp.addListener('backButton', () => {
      setStack((s) => { if (s.length > 1) return s.slice(0, -1); CapApp.exitApp(); return s; });
    }).then((h) => { remove = () => h.remove(); }).catch(() => { /* not on Android */ });
    return () => remove?.();
  }, []);

  const onFinish = useCallback((gameId: string, mode: Mode, r: Omit<Result, 'ts'>) => { setHistory(addResult(gameId, { ...r, label: withMode(mode, r.label), ts: Date.now() })); sfx.end(); }, []);

  const lang = settings.lang;
  const t = (en: string, tr: string) => (lang === 'tr' ? tr : en);
  const activeCat = view.page === 'cat' ? view.cat : view.page === 'game' ? gameById(view.id)?.cat : undefined;
  const openGame = useCallback((id: string, mode?: Mode, tab: Tab = 'play') => { setQuery(''); go({ page: 'game', id, tab, mode }); }, [go]);
  const libNav: LibNav = useMemo(() => ({ go: (v) => go(v), replace: (v) => replace(v), openGame: (id) => go({ page: 'game', id, tab: 'play' }) }), [go, replace]);
  const sec = libSection(view);
  const libRoot = (v: LibView) => root(v);
  const toggleFull = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch { /* not allowed here */ } };

  /** A targeted session for a weak question type: mental math types open the custom builder set to that type. */
  const train = useCallback((g: string, k: string) => {
    const [kind, op] = k.split(':');
    if (['mm-int', 'mm-dec', 'mm-frac', 'mm-full', 'mm-custom', 'mt-akuna', 'mt-ao', 'mt-flow'].includes(g) && kind) {
      const cur = loadPrefs('mm-custom', {} as Record<string, unknown>);
      const ops = ['+', '-', '×', '÷'].includes(op) ? [op] : ['+', '-', '×', '÷'];
      savePrefs('mm-custom', { ...cur, minutes: 3, format: 'open', count: 0, perQ: 0, penalty: 1, feedback: 'coach',
        custom: { ops, addRange: [10, 999], mulRange: [2, 99], decShare: kind === 'dec' ? 1 : 0, decPlaces: 2, fractions: kind === 'frac', missing: true, percent: kind === 'pct', extras: kind === 'int', negatives: false } });
      savePrefs('mode.mm-custom', { m: 'custom' });
      setStack([{ page: 'home' }, { page: 'game', id: 'mm-custom', tab: 'play', mode: 'custom' }]);
    } else setStack([{ page: 'home' }, { page: 'game', id: g, tab: 'play', mode: 'coach' }]);
  }, []);

  // ---- command palette entries ----
  const cmds: Cmd[] = useMemo(() => {
    const G_ = t('Games', 'Oyunlar'), P_ = t('Go to', 'Git'), A_ = t('Actions', 'Eylemler');
    return [
      ...GAMES.map((g) => ({ id: `g-${g.id}`, label: g.name, sub: lang === 'tr' ? catById(g.cat).tr : catById(g.cat).name, group: G_, run: () => openGame(g.id) })),
      ...GAMES.map((g) => ({ id: `gc-${g.id}`, label: `${g.name} · ${t('Coach mode', 'Koç modu')}`, group: G_, run: () => openGame(g.id, 'coach') })),
      { id: 'p-home', label: t('All games', 'Tüm oyunlar'), group: P_, keys: 'Alt+H', run: home },
      ...CATEGORIES.map((c) => ({ id: `c-${c.id}`, label: lang === 'tr' ? c.tr : c.name, group: P_, run: () => root({ page: 'cat', cat: c.id }) })),
      { id: 'p-iq', label: t('Interview questions', 'Mülakat soruları'), group: P_, run: () => root({ page: 'iq', tab: 'cats' }) },
      { id: 'p-plans', label: t('Study plans', 'Çalışma planları'), group: P_, run: () => root({ page: 'plans' }) },
      { id: 'p-courses', label: t('Courses', 'Kurslar'), group: P_, run: () => root({ page: 'courses' }) },
      { id: 'p-read', label: t('Firms and articles', 'Firmalar ve makaleler'), group: P_, run: () => root({ page: 'read', tab: 'profiles' }) },
      { id: 'p-an', label: t('Analytics', 'Analiz'), group: P_, keys: 'Alt+A', run: () => root({ page: 'analytics' }) },
      { id: 'p-bm', label: t('Bookmarks', 'Yer imleri'), group: P_, run: () => root({ page: 'bookmarks' }) },
      { id: 'p-prog', label: t('Progress', 'İlerleme'), group: P_, run: () => root({ page: 'progress' }) },
      { id: 'p-set', label: t('Settings & backup', 'Ayarlar ve yedek'), group: P_, run: () => root({ page: 'settings' }) },
      { id: 'a-lang', label: t('Switch to Türkçe', 'Switch to English'), group: A_, keys: 'Alt+L', run: () => setSettings((s) => ({ ...s, lang: s.lang === 'tr' ? 'en' : 'tr' })) },
      ...THEMES.map((th) => ({ id: `th-${th.id}`, label: `${t('Theme', 'Tema')}: ${t(th.en, th.tr)}`, group: A_, run: () => setSettings((s) => ({ ...s, theme: th.id })) })),
      ...DENSITIES.map((d) => ({ id: `d-${d}`, label: `${t('Density', 'Yoğunluk')}: ${d === 'compact' ? t('compact', 'sıkı') : d === 'normal' ? t('normal', 'normal') : t('comfortable', 'rahat')}`, group: A_, run: () => setUi({ density: d }) })),
      { id: 'a-focus', label: t('Focus mode on/off', 'Odak modu aç/kapat'), group: A_, keys: 'Alt+F', run: () => setUi((u) => ({ focus: !u.focus })) },
      { id: 'a-full', label: t('Full screen on/off', 'Tam ekran aç/kapat'), group: A_, keys: 'F11', run: toggleFull },
      { id: 'a-side', label: t('Collapse / expand sidebar', 'Kenar çubuğunu daralt / genişlet'), group: A_, keys: 'Alt+B', run: () => setUi((u) => ({ sidebarCollapsed: !u.sidebarCollapsed })) },
      { id: 'a-insp', label: t('Game inspector pane on/off', 'Oyun inceleme paneli aç/kapat'), group: A_, run: () => setUi((u) => ({ inspector: !u.inspector })) },
      { id: 'a-help', label: t('Keyboard shortcuts', 'Klavye kısayolları'), group: A_, keys: '?', run: () => setHelp(true) },
      ...ui.workspaces.map((w) => ({ id: `w-${w.name}`, label: `${t('Workspace', 'Çalışma alanı')}: ${w.name}`, group: A_, run: () => { const th = applyWorkspace(w.name); if (th) setSettings((s) => ({ ...s, theme: th as Settings['theme'] })); } })),
    ];
  }, [lang, ui.workspaces, openGame, root]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- keyboard shortcuts ----
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable);
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); setPalette((p) => !p); return; }
      if (e.key === 'Escape') { if (palette) setPalette(false); else if (help) setHelp(false); else if (ui.focus) setUi({ focus: false }); return; }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const map: Record<string, () => void> = {
          h: home, a: () => root({ page: 'analytics' }), f: () => setUi((u) => ({ focus: !u.focus })), b: () => setUi((u) => ({ sidebarCollapsed: !u.sidebarCollapsed })),
          l: () => setSettings((s) => ({ ...s, lang: s.lang === 'tr' ? 'en' : 'tr' })), d: cycleDensity, arrowleft: back,
        };
        if (view.page === 'game') { map['1'] = () => replace({ ...view, tab: 'play' }); map['2'] = () => replace({ ...view, tab: 'rules' }); map['3'] = () => replace({ ...view, tab: 'history' }); map.r = () => setUi((u) => ({ rulesDock: !u.rulesDock })); }
        const f = map[k] || map[e.code.replace('Digit', '')];
        if (f) { e.preventDefault(); f(); }
        return;
      }
      if (typing) return;
      if (e.key === '?' ) { e.preventDefault(); setHelp((x) => !x); }
      else if (e.key === '/') { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [palette, help, ui.focus, view, back, replace, root]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- sidebar resize ----
  const dragging = useRef(false);
  useEffect(() => {
    const move = (e: PointerEvent) => { if (dragging.current) setUi({ sidebarW: Math.min(420, Math.max(180, e.clientX)) }); };
    const up = () => { dragging.current = false; document.body.classList.remove('resizing'); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);
  const sideW = ui.sidebarCollapsed ? 52 : ui.sidebarW;
  const bm = useBookmarks();
  const nb = Object.keys(bm).length;
  const nav = (active: boolean, ico: ReactNode, label: string, count: ReactNode, onClick: () => void, extra?: ReactNode) => (
    <button className={`navitem ${active ? 'active' : ''}`} onClick={onClick} title={ui.sidebarCollapsed ? label : undefined}><span className="ico">{ico}</span><span className="lbl">{label}</span><span className="count">{count}</span>{extra}</button>
  );

  return (
    <LangCtx.Provider value={lang}>
      <div className={`app ${ui.focus ? 'focus' : ''}`} style={{ ['--side-w' as string]: `${sideW}px` }}>
        <header className="topbar">
          <div className="brand" onClick={home} role="button" tabIndex={0}>
            <img src={iconUrl} alt="" />
            <div>Spread Desk<small>{t('Trading interview simulator', 'Trading mülakat simülatörü')}</small></div>
          </div>
          <div className="lead">
            {stack.length > 1 && <button className="iconbtn" onClick={back} aria-label={t('Back', 'Geri')} title={`${t('Back', 'Geri')} (Alt+←)`}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M10 3L5 8l5 5" /></svg></button>}
            <label className="search">
              <SearchIcon />
              <input value={query} placeholder={t('Filter games by name, firm or skill…', 'Oyunları ad, firma veya beceriyle süz…')} onChange={(e) => { setQuery(e.target.value); if (view.page !== 'home') setStack([{ page: 'home' }]); }} />
            </label>
            <button className="btn sm cmdk" onClick={() => setPalette(true)} title={t('Search everything and run commands', 'Her şeyde ara ve komut çalıştır')} aria-label={t('Search everything', 'Her şeyde ara')}><span className="cmdk-i"><SearchIcon /></span><span className="cmdk-t">{t('Go to…', 'Git…')}</span> <kbd>Ctrl K</kbd></button>
          </div>
          <div className="tools">
            <Seg value={lang} options={[{ v: 'en', label: 'EN' }, { v: 'tr', label: 'TR' }]} onChange={(v) => setSettings({ ...settings, lang: v })} />
            <select className="field theme-pick" title={t('Theme', 'Tema')} value={settings.theme} onChange={(e) => setSettings({ ...settings, theme: e.target.value as Settings['theme'] })}>
              {THEMES.map((th) => <option key={th.id} value={th.id}>{t(th.en, th.tr)}</option>)}
            </select>
            <button className="iconbtn hide-s" onClick={toggleFull} title={`${t('Full screen', 'Tam ekran')} (F11)`} aria-label={t('Full screen', 'Tam ekran')}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M6 2H2v4M14 6V2h-4M10 14h4v-4M2 10v4h4" /></svg></button>
            <button className="iconbtn hide-m" onClick={cycleDensity} title={`${t('Density', 'Yoğunluk')}: ${ui.density} (Alt+D)`} aria-label={t('Density', 'Yoğunluk')}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">{ui.density === 'compact' ? <path d="M2 4h12M2 7h12M2 10h12M2 13h12" /> : ui.density === 'normal' ? <path d="M2 4h12M2 8h12M2 12h12" /> : <path d="M2 5h12M2 11h12" />}</svg></button>
            <button className={`iconbtn ${ui.focus ? 'on' : ''}`} onClick={() => setUi((u) => ({ focus: !u.focus }))} title={`${t('Focus mode', 'Odak modu')} (Alt+F)`} aria-label={t('Focus mode', 'Odak modu')}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="8" cy="8" r="5.5" /><circle cx="8" cy="8" r="1.6" fill="currentColor" /></svg></button>
            <button className="iconbtn hide-m" onClick={() => setHelp(true)} title={`${t('Keyboard shortcuts', 'Klavye kısayolları')} (?)`} aria-label={t('Keyboard shortcuts', 'Klavye kısayolları')}>?</button>
          </div>
        </header>
        <div className="body">
          <nav className={`sidebar ${ui.sidebarCollapsed ? 'collapsed' : ''}`}>
            {nav(view.page === 'home', G(<><rect x="2" y="2" width="5" height="5" /><rect x="9" y="2" width="5" height="5" /><rect x="2" y="9" width="5" height="5" /><rect x="9" y="9" width="5" height="5" /></>), t('All games', 'Tüm oyunlar'), GAMES.length, home)}
            <h6 className="sec" onClick={() => togglePanel('side-cats')}>{t('Categories', 'Kategoriler')}<span>{ui.collapsed['side-cats'] ? '+' : '−'}</span></h6>
            {!ui.collapsed['side-cats'] && CATEGORIES.map((c) => {
              const gs = GAMES.filter((g) => g.cat === c.id);
              const played = gs.filter((g) => history[g.id]?.length).length;
              return <span key={c.id}>{nav(activeCat === c.id, CAT_ICON[c.id], lang === 'tr' ? c.tr : c.name, played ? `${played}/${gs.length}` : gs.length, () => root({ page: 'cat', cat: c.id }), <span className={`prog ${played ? '' : 'empty'}`}><i style={{ width: `${(played / gs.length) * 100}%` }} /></span>)}</span>;
            })}
            <h6 className="sec" onClick={() => togglePanel('side-lib')}>{t('Library', 'Kütüphane')}<span>{ui.collapsed['side-lib'] ? '+' : '−'}</span></h6>
            {!ui.collapsed['side-lib'] && ([['iq', t('Interview questions', 'Mülakat soruları'), '1,071', { page: 'iq', tab: 'cats' }], ['plans', t('Study plans', 'Çalışma planları'), '4', { page: 'plans' }],
              ['courses', t('Courses', 'Kurslar'), '13', { page: 'courses' }], ['read', t('Firms and articles', 'Firmalar ve makaleler'), '125', { page: 'read', tab: 'profiles' }]] as [LibSection, string, string, LibView][]).map(([k, label, n, v]) => (
              <span key={k}>{nav(sec === k, LIB_ICON[k], label, n, () => libRoot(v))}</span>
            ))}
            {!ui.collapsed['side-lib'] && nav(view.page === 'bookmarks', G(<path d="M4 2h8v12l-4-3-4 3z" />), t('Bookmarks', 'Yer imleri'), nb || '', () => root({ page: 'bookmarks' }))}
            <h6 className="sec" onClick={() => togglePanel('side-you')}>{t('You', 'Siz')}<span>{ui.collapsed['side-you'] ? '+' : '−'}</span></h6>
            {!ui.collapsed['side-you'] && <>
              {nav(view.page === 'analytics', G(<><path d="M2 14h12" /><path d="M4 11V7M8 11V3M12 11V8" /></>), t('Analytics', 'Analiz'), '', () => root({ page: 'analytics' }))}
              {nav(view.page === 'progress', G(<path d="M2 13l4-5 3 3 5-7" />), t('Progress', 'İlerleme'), '', () => root({ page: 'progress' }))}
              {nav(view.page === 'settings', G(<><circle cx="8" cy="8" r="2.2" /><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" /></>), t('Settings & backup', 'Ayarlar ve yedek'), '', () => root({ page: 'settings' }))}
            </>}
            <button className="side-collapse" onClick={() => setUi((u) => ({ sidebarCollapsed: !u.sidebarCollapsed }))} title={`${ui.sidebarCollapsed ? t('Expand', 'Genişlet') : t('Collapse', 'Daralt')} (Alt+B)`}>{ui.sidebarCollapsed ? '»' : '«'}</button>
          </nav>
          {!ui.sidebarCollapsed && <div className="side-resizer" onPointerDown={(e) => { dragging.current = true; document.body.classList.add('resizing'); e.preventDefault(); }} onDoubleClick={() => setUi({ sidebarW: 248 })} title={t('Drag to resize, double-click to reset', 'Boyutlandırmak için sürükleyin, sıfırlamak için çift tıklayın')} />}
          <main className="main">
            {view.page === 'home' && <Home history={history} query={query} open={openGame} openLib={libRoot} openAnalytics={() => root({ page: 'analytics' })} />}
            {view.page === 'cat' && <CategoryPage cat={view.cat} history={history} open={openGame} />}
            {view.page === 'game' && (
              <>
                <GamePage
                  key={view.id}
                  meta={gameById(view.id)!} tab={view.tab} setTab={(tab) => replace({ ...view, tab })} history={history[view.id] || []} initialMode={view.mode}
                  playKey={playKey} restart={() => setPlayKey((k) => k + 1)} onFinish={(m, r) => onFinish(view.id, m, r)}
                  onClear={() => { clearHistory(view.id); clearAttempts(view.id); setHistory(loadHistory()); }}
                  openCat={(cat) => root({ page: 'cat', cat })}
                />
              </>
            )}
            {view.page === 'progress' && <Progress history={history} open={(id) => go({ page: 'game', id, tab: 'history' })} />}
            {view.page === 'analytics' && (
              <Suspense fallback={<div className="muted">{t('Loading…', 'Yükleniyor…')}</div>}>
                <Analytics history={history} openGame={(id) => openGame(id)} train={train} openDue={(ids) => go({ page: 'q', id: ids[0], list: ids, session: true })} />
              </Suspense>
            )}
            {view.page === 'bookmarks' && <BookmarksPage open={(k) => {
              const [kind, a, b] = k.split(':');
              if (kind === 'q') go({ page: 'q', id: +a }); else if (kind === 'l') go({ page: 'lesson', c: +a, i: +b }); else if (kind === 'a') go({ page: 'article', i: +a }); else if (kind === 'g') openGame(a);
            }} />}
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
        <Palette open={palette} onClose={() => setPalette(false)} cmds={cmds}
          openQuestion={(id) => root({ page: 'q', id })} openLesson={(c, i) => root({ page: 'lesson', c, i })} openArticle={(i) => root({ page: 'article', i })} />
        {help && <ShortcutHelp onClose={() => setHelp(false)} />}
      </div>
    </LangCtx.Provider>
  );
}

function ShortcutHelp({ onClose }: { onClose: () => void }) {
  const t = useT();
  const rows: [string, string][] = [
    ['Ctrl/⌘ K  ·  /', t('Command palette: search games, questions, lessons, articles, commands', 'Komut paleti: oyun, soru, ders, makale, komut ara')],
    ['?', t('This list', 'Bu liste')],
    ['Alt H', t('All games', 'Tüm oyunlar')], ['Alt A', t('Analytics', 'Analiz')], ['Alt ←', t('Back', 'Geri')],
    ['Alt 1 / 2 / 3', t('In a game: Play / Rules / History tab', 'Oyunda: Oyna / Kurallar / Geçmiş sekmesi')],
    ['Alt R', t('In a game: rules docked next to the game', 'Oyunda: kurallar oyunun yanında')],
    ['Alt F', t('Focus mode (hides everything but the work)', 'Odak modu (iş dışındaki her şeyi gizler)')], ['F11', t('Full screen', 'Tam ekran')],
    ['Alt B', t('Collapse / expand sidebar', 'Kenar çubuğunu daralt / genişlet')], ['Alt D', t('Cycle density', 'Yoğunluğu değiştir')], ['Alt L', t('English / Türkçe', 'English / Türkçe')],
    ['Enter', t('Submit an answer; on a coach card, go to the next question', 'Cevabı gönder; koç kartında sonraki soruya geç')],
    ['1 – 4', t('Pick a multiple-choice answer', 'Çoktan seçmeli şık seç')], ['Esc', t('Close a dialog, leave focus mode', 'Pencereyi kapat, odak modundan çık')],
    [t('Right-click', 'Sağ tık'), t('Context menu on game rows and column headers', 'Oyun satırları ve sütun başlıklarında bağlam menüsü')],
  ];
  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="dialog" role="dialog" aria-label={t('Keyboard shortcuts', 'Klavye kısayolları')} onMouseDown={(e) => e.stopPropagation()}>
        <div className="panel-h">{t('Keyboard shortcuts', 'Klavye kısayolları')}<button className="btn sm ghost" onClick={onClose}>×</button></div>
        <table className="t dense"><tbody>{rows.map(([k, d]) => <tr key={k}><td style={{ whiteSpace: 'nowrap' }}><kbd>{k}</kbd></td><td>{d}</td></tr>)}</tbody></table>
      </div>
    </div>
  );
}

function BookmarksPage({ open }: { open: (k: string) => void }) {
  const t = useT();
  const bm = useBookmarks();
  const rows = Object.entries(bm).sort((a, b) => b[1].ts - a[1].ts);
  const kindName = (k: string) => ({ q: t('Question', 'Soru'), l: t('Lesson', 'Ders'), a: t('Article', 'Makale'), g: t('Game', 'Oyun') } as Record<string, string>)[k.split(':')[0]] ?? '';
  return (
    <div className="col">
      <h1>{t('Bookmarks', 'Yer imleri')}</h1>
      {!rows.length && <div className="banner info">{t('Nothing bookmarked yet. Use the ☆ button on a question, lesson, article or game.', 'Henüz yer imi yok. Soru, ders, makale veya oyundaki ☆ düğmesini kullanın.')}</div>}
      {rows.length > 0 && <div className="panel" style={{ padding: 0 }}><table className="t dense">
        <thead><tr><th>{t('Type', 'Tür')}</th><th>{t('Title', 'Başlık')}</th><th>{t('Added', 'Eklendi')}</th><th /></tr></thead>
        <tbody>{rows.map(([k, v]) => <tr key={k} className="click" onClick={() => open(k)}><td className="muted">{kindName(k)}</td><td>{v.t}</td><td className="muted">{new Date(v.ts).toLocaleDateString()}</td><td className="r"><button className="btn sm ghost" onClick={(e) => { e.stopPropagation(); toggleBookmark(k, v.t); }}>{t('Remove', 'Kaldır')}</button></td></tr>)}</tbody>
      </table></div>}
    </div>
  );
}

/** TT-style status bar: connection (offline, local data), what is open, mode, answers today, clock. */
function StatusBar({ history, view }: { history: History; view: View }) {
  const t = useT(); const ui = useUi();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  const today = Object.values(history).flat().filter((r) => Date.now() - r.ts < 86400000).length;
  const where = view.page === 'game' ? gameById(view.id)?.name : view.page === 'cat' ? catById(view.cat).name : view.page === 'progress' ? t('Progress', 'İlerleme') : view.page === 'settings' ? t('Settings', 'Ayarlar') : view.page === 'analytics' ? t('Analytics', 'Analiz') : view.page === 'bookmarks' ? t('Bookmarks', 'Yer imleri') : libSection(view) ? ({ iq: t('Interview questions', 'Mülakat soruları'), plans: t('Study plans', 'Çalışma planları'), courses: t('Courses', 'Kurslar'), read: t('Firms and articles', 'Firmalar ve makaleler') } as Record<LibSection, string>)[libSection(view)!] : t('All games', 'Tüm oyunlar');
  return (
    <footer className="statusbar">
      <span><i className="dot" />{t('Offline · data on this device', 'Çevrimdışı · veriler bu cihazda')}</span>
      <span className="hide-m">{where}</span>
      <span className="sp" />
      <span className="hide-m faint">{ui.density} · {t('Ctrl K search · ? shortcuts', 'Ctrl K arama · ? kısayollar')}</span>
      <span className="hide-m">{t('Runs today', 'Bugünkü oyun')}: {today}</span>
      <span className="mono">{now.toLocaleTimeString('en-GB')}</span>
    </footer>
  );
}

const COLS: Record<ColId, { en: string; tr: string; w: string; r?: boolean }> = {
  name: { en: 'Game', tr: 'Oyun', w: 'minmax(200px, 2.2fr)' }, trains: { en: 'What it trains', tr: 'Neyi çalıştırır', w: 'minmax(160px, 2.4fr)' },
  length: { en: 'Length', tr: 'Süre', w: '110px' }, runs: { en: 'Runs', tr: 'Oyun', w: '56px', r: true }, best: { en: 'Your best', tr: 'En iyiniz', w: '84px', r: true },
  avg: { en: 'Average', tr: 'Ortalama', w: '84px', r: true }, last: { en: 'Last', tr: 'Son', w: '76px', r: true }, lastPlayed: { en: 'Last played', tr: 'Son oynama', w: '96px', r: true },
  cat: { en: 'Category', tr: 'Kategori', w: '150px' },
};

/** One category as a watchlist: each game is a row, like an instrument on a trading screen.
 *  Columns can be shown/hidden and dragged into a new order (saved); right-click a row for actions. */
function Watchlist({ catId, games, history, open, showHead = true, title, onHover }: { catId: string; games: GameMeta[]; history: History; open: (id: string, mode?: Mode, tab?: Tab) => void; showHead?: boolean; title?: string; onHover?: (id: string) => void }) {
  const t = useT(); const lang = useLang(); const ui = useUi();
  const c = catId === 'pinned' ? null : catById(catId);
  const played = games.filter((g) => history[g.id]?.length).length;
  const [menu, setMenu] = useState<{ at: { x: number; y: number }; items: MenuItem[] } | null>(null);
  const [drag, setDrag] = useState<ColId | null>(null);
  const cols = ui.wlCols.filter((x) => x.on).map((x) => x.id);
  const grid = `${cols.map((id) => COLS[id].w).join(' ')} 30px`;
  const colMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenu({ at: { x: e.clientX, y: e.clientY }, items: [
      ...ui.wlCols.map((x) => ({ label: t(COLS[x.id].en, COLS[x.id].tr), checked: x.on, disabled: x.id === 'name', run: () => setUi((u) => ({ wlCols: u.wlCols.map((y) => (y.id === x.id ? { ...y, on: !y.on } : y)) })) })),
      { sep: true, label: '' }, { label: t('Reset columns', 'Sütunları sıfırla'), run: () => setUi({ wlCols: DEFAULT_COLS_UI }) },
    ] });
  };
  const rowMenu = (e: React.MouseEvent, g: GameMeta) => {
    e.preventDefault();
    setMenu({ at: { x: e.clientX, y: e.clientY }, items: [
      { label: t('Play (Reference)', 'Oyna (Referans)'), run: () => open(g.id, 'reference') },
      { label: t('Play in Coach mode', 'Koç modunda oyna'), run: () => open(g.id, 'coach') },
      { label: t('Play in Custom mode', 'Özel modda oyna'), run: () => open(g.id, 'custom') },
      { sep: true, label: '' },
      { label: t('Rules & tricks', 'Kurallar ve taktikler'), run: () => open(g.id, undefined, 'rules') },
      { label: t('History', 'Geçmiş'), run: () => open(g.id, undefined, 'history') },
      { sep: true, label: '' },
      { label: ui.pinned.includes(g.id) ? t('Unpin', 'Sabitlemeyi kaldır') : t('Pin to top', 'Üste sabitle'), run: () => togglePin(g.id) },
      { label: t('Bookmark', 'Yer imi'), checked: !!loadBm()[`g:${g.id}`], run: () => toggleBookmark(`g:${g.id}`, g.name) },
    ] });
  };
  const onDrop = (target: ColId) => {
    if (!drag || drag === target) return;
    setUi((u) => { const arr = [...u.wlCols]; const from = arr.findIndex((x) => x.id === drag); const [it] = arr.splice(from, 1); arr.splice(arr.findIndex((x) => x.id === target), 0, it); return { wlCols: arr }; });
    setDrag(null);
  };
  const cell = (id: ColId, g: GameMeta, rs: Result[]) => {
    const sc = rs.map((r) => r.score);
    switch (id) {
      case 'name': return <span key={id} className="nm">{ui.pinned.includes(g.id) && <span className="pin" title={t('Pinned', 'Sabit')}>▪ </span>}{g.name}</span>;
      case 'trains': return <span key={id} className="ms">{g.measures.map((m) => t(m[0], m[1])).join(', ')}</span>;
      case 'length': return <span key={id} className="tm">{t(g.time[0], g.time[1])}</span>;
      case 'runs': return <span key={id} className="rn r">{rs.length || '–'}</span>;
      case 'best': { const b = bestOf(g, rs); return <span key={id} className="best r">{b !== null ? fmtAuto(b, 1) : <span className="faint">–</span>}</span>; }
      case 'avg': return <span key={id} className="r">{sc.length ? fmtAuto(mean(sc), 1) : '–'}</span>;
      case 'last': return <span key={id} className="r">{sc.length ? fmtAuto(sc[sc.length - 1], 1) : '–'}</span>;
      case 'lastPlayed': return <span key={id} className="lp">{rs.length ? ago(rs[rs.length - 1].ts, lang === 'tr') : '–'}</span>;
      case 'cat': return <span key={id} className="tm">{lang === 'tr' ? catById(g.cat).tr : catById(g.cat).name}</span>;
    }
  };
  return (
    <section className="wl">
      {showHead && (
        <div className="wl-head">
          <span className="ico">{c ? CAT_ICON[catId] : G(<path d="M4 2h8v12l-4-3-4 3z" />)}</span>
          <div><h2>{title ?? (lang === 'tr' ? c!.tr : c!.name)}</h2>{c && <p>{t(c.blurb[0], c.blurb[1])}</p>}</div>
          <span className="meta">{played} / {games.length} {t('played', 'oynandı')}</span>
          <button className="btn sm ghost col-btn" onClick={colMenu} title={t('Choose columns', 'Sütunları seç')} aria-label={t('Choose columns', 'Sütunları seç')}>⋮</button>
        </div>
      )}
      <div className="wl-cols" style={{ gridTemplateColumns: grid }} onContextMenu={colMenu}>
        {cols.map((id) => <span key={id} className={`${COLS[id].r ? 'r' : ''} ${drag === id ? 'dragging' : ''}`} draggable onDragStart={() => setDrag(id)} onDragOver={(e) => e.preventDefault()} onDrop={() => onDrop(id)} title={t('Drag to reorder · right-click to choose columns', 'Sıralamak için sürükleyin · sütun seçmek için sağ tıklayın')}>{t(COLS[id].en, COLS[id].tr)}</span>)}<span />
      </div>
      {games.map((g) => {
        const rs = history[g.id] || [];
        return (
          <button key={g.id} className="wl-row" style={{ gridTemplateColumns: grid }} onClick={() => open(g.id)} onContextMenu={(e) => rowMenu(e, g)} onMouseEnter={() => onHover?.(g.id)} onFocus={() => onHover?.(g.id)}>
            {cols.map((id) => cell(id, g, rs))}
            <span className="go"><Chevron /></span>
          </button>
        );
      })}
      <ContextMenu at={menu?.at ?? null} items={menu?.items ?? []} onClose={() => setMenu(null)} />
    </section>
  );
}

/** Linked inspector: shows the game under the pointer in the watchlist. */
function Inspector({ id, history, open }: { id: string; history: History; open: (id: string, mode?: Mode, tab?: Tab) => void }) {
  const t = useT(); const lang = useLang();
  const g = gameById(id); if (!g) return null;
  const rs = history[id] || []; const r = RULES[id]; const sc = rs.map((x) => x.score);
  return (
    <aside className="inspector panel">
      <div className="panel-h">{t('Inspector', 'İnceleme')}</div>
      <b>{g.name}</b>
      <div className="muted" style={{ fontSize: 12 }}>{lang === 'tr' ? catById(g.cat).tr : catById(g.cat).name} · {t(g.time[0], g.time[1])}</div>
      {r && <p style={{ fontSize: 12.5 }}><MathText text={t(r.summary[0], r.summary[1])} /></p>}
      <table className="t dense"><tbody>
        <tr><td>{t('Runs', 'Oyun')}</td><td className="r">{rs.length}</td></tr>
        <tr><td>{t('Best', 'En iyi')}</td><td className="r gold">{rs.length ? fmtAuto(bestOf(g, rs)!, 2) : '–'}</td></tr>
        <tr><td>{t('Last 5 average', 'Son 5 ortalama')}</td><td className="r">{sc.length ? fmtAuto(mean(sc.slice(-5)), 2) : '–'}</td></tr>
      </tbody></table>
      {sc.length > 1 && <LineChart series={[{ name: 's', pts: sc.slice(-30), color: 'var(--gold)' }]} height={90} />}
      <div className="row" style={{ gap: 6 }}>{MODES.map((m) => <button key={m.id} className={`btn sm ${m.id === 'reference' ? 'primary' : ''}`} onClick={() => open(id, m.id)} title={t(m.desc[0], m.desc[1])}>{t(m.name[0], m.name[1])}</button>)}</div>
    </aside>
  );
}

function Home({ history, query, open, openLib, openAnalytics }: { history: History; query: string; open: (id: string, mode?: Mode, tab?: Tab) => void; openLib: (v: LibView) => void; openAnalytics: () => void }) {
  const t = useT(); const lang = useLang(); const ui = useUi();
  const [hover, setHover] = useState<string>('mmm');
  const all = Object.entries(history).flatMap(([id, rs]) => rs.map((r) => ({ id, ...r }))).sort((a, b) => b.ts - a.ts);
  const last = all[0];
  const lastGame = last ? gameById(last.id) : undefined;
  const today = all.filter((r) => Date.now() - r.ts < 86400000).length;
  const tried = GAMES.filter((g) => history[g.id]?.length).length;
  const q = query.trim().toLowerCase();
  const match = (g: GameMeta) => !q || g.name.toLowerCase().includes(q) || g.measures.some((m) => m[0].toLowerCase().includes(q) || m[1].toLowerCase().includes(q)) || catById(g.cat).name.toLowerCase().includes(q) || catById(g.cat).tr.toLowerCase().includes(q);
  const cats = CATEGORIES.map((c) => ({ c, games: GAMES.filter((g) => g.cat === c.id && match(g)) })).filter((x) => x.games.length);
  const pinned = GAMES.filter((g) => ui.pinned.includes(g.id) && match(g));
  const plan = useMemo(() => dailyPlan(history), [history]);
  return (
    <div className={`home ${ui.inspector ? 'with-insp' : ''}`}>
      <div className="col" style={{ gap: 14, minWidth: 0 }}>
        {!q && (
          <>
            <div>
              <h1>{t('Your trading interview desk', 'Trading mülakat masanız')}</h1>
              <p className="muted" style={{ maxWidth: 720, margin: 0 }}>{t('Every practice game from the site, rebuilt to run offline. Each game has its rules, tricks and your history one tab away.', 'Sitedeki tüm pratik oyunları, çevrimdışı çalışacak şekilde yeniden yazıldı. Her oyunun kuralları, taktikleri ve geçmişiniz bir sekme uzakta.')}</p>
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
            <div className="plan-strip">
              <span className="k">{t('Today', 'Bugün')}</span>
              <span>{plan.due.length} {t('questions due', 'soru tekrar zamanı')}</span>
              <span>{plan.mistakes} {t('math mistakes to fix', 'düzeltilecek matematik hatası')}</span>
              {plan.weak[0] && <span>{t('weakest', 'en zayıf')}: <b>{typeLabel(plan.weak[0].k, t)}</b></span>}
              <button className="btn sm" onClick={openAnalytics}>{t('Open plan and analytics', 'Plan ve analizi aç')}</button>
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
        {pinned.length > 0 && <Watchlist catId="pinned" title={t('Pinned', 'Sabitlenenler')} games={pinned} history={history} open={open} onHover={setHover} />}
        {cats.map(({ c, games }) => <Watchlist key={c.id} catId={c.id} games={games} history={history} open={open} onHover={setHover} />)}
        {q && !cats.length && <div className="banner info">{t('No game matches that. Try a firm name (Citadel, IMC) or a skill (Kelly, sequences). Ctrl K also searches the library.', 'Eşleşen oyun yok. Bir firma adı (Citadel, IMC) veya beceri (Kelly, dizi) deneyin. Ctrl K kütüphanede de arar.')}</div>}
      </div>
      {ui.inspector && <div className="insp-col"><Inspector id={hover} history={history} open={open} /></div>}
    </div>
  );
}

function CategoryPage({ cat, history, open }: { cat: string; history: History; open: (id: string, mode?: Mode, tab?: Tab) => void }) {
  const t = useT(); const lang = useLang(); const ui = useUi();
  const c = catById(cat);
  const [hover, setHover] = useState(GAMES.find((g) => g.cat === cat)!.id);
  return (
    <div className={`home ${ui.inspector ? 'with-insp' : ''}`}>
      <div className="col" style={{ gap: 14, minWidth: 0 }}>
        <div><h1>{lang === 'tr' ? c.tr : c.name}</h1><p className="muted" style={{ margin: 0 }}>{t(c.blurb[0], c.blurb[1])}{lang === 'tr' && <span className="faint"> ({c.name})</span>}</p></div>
        <Watchlist catId={cat} games={GAMES.filter((g) => g.cat === cat)} history={history} open={open} showHead={false} onHover={setHover} />
      </div>
      {ui.inspector && <div className="insp-col"><Inspector id={hover} history={history} open={open} /></div>}
    </div>
  );
}

/** Games whose own code implements Coach and Custom behaviour. The rest get the generic treatment:
 *  Coach docks the rules and strategy next to the game; Custom uses the game's own setup parameters. */
const MODE_DEDICATED = new Set(['mm-int', 'mm-dec', 'mm-frac', 'mm-full', 'mm-custom', 'mt-akuna', 'mt-ao', 'mt-flow', 'seq-easy', 'seq-med', 'seq-hard', 'st-akuna', 'st-ao', 'st-flow',
  'co-akuna-tt', 'co-akuna-abc', 'co-citadel', 'co-drw', 'co-davinci', 'co-fiverings', 'co-imc', 'co-mako', 'co-maven', 'co-sig', 'dv-etf', 'dv-fut', 'dv-be', 'dv-omm', 'cards', 'dicecards', 'fermi']);

function GamePage({ meta, tab, setTab, history, playKey, restart, onFinish, onClear, openCat, initialMode }: {
  meta: GameMeta; tab: Tab; setTab: (t: Tab) => void; history: Result[]; playKey: number; restart: () => void;
  onFinish: (m: Mode, r: Omit<Result, 'ts'>) => void; onClear: () => void; openCat: (c: string) => void; initialMode?: Mode;
}) {
  const t = useT(); const lang = useLang(); const ui = useUi(); const bm = useBookmarks();
  const c = catById(meta.cat);
  const Comp = meta.Comp;
  const [mode, setModeState] = useState<Mode>(() => initialMode ?? loadPrefs(`mode.${meta.id}`, { m: 'reference' as Mode }).m);
  const [modeKey, setModeKey] = useState(0);
  const setMode = (m: Mode) => { if (m === mode) return; setModeState(m); savePrefs(`mode.${meta.id}`, { m }); setModeKey((k) => k + 1); };
  useEffect(() => { if (initialMode) savePrefs(`mode.${meta.id}`, { m: initialMode }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const modeHist = history.filter((r) => (mode === 'reference' ? !/^(Coach|Custom) · /.test(r.label) : r.label.startsWith(`${mode === 'coach' ? 'Coach' : 'Custom'} · `)));
  const best = bestOf(meta, modeHist);
  const last = modeHist[modeHist.length - 1];
  const bkey = `g:${meta.id}`;
  const generic = !MODE_DEDICATED.has(meta.id) && mode !== 'reference';
  const dock = (ui.rulesDock || (generic && mode === 'coach')) && tab === 'play' && !!RULES[meta.id];
  const dragging = useRef(false);
  useEffect(() => {
    const move = (e: PointerEvent) => { if (dragging.current) setUi({ rulesW: Math.min(900, Math.max(280, window.innerWidth - e.clientX - 12)) }); };
    const up = () => { dragging.current = false; document.body.classList.remove('resizing'); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);
  const m = MODES.find((x) => x.id === mode)!;
  return (
    <div className="gamepage">
      <div className="ghead">
        <div>
          <div className="crumb"><span style={{ color: 'var(--accent)', display: 'grid' }}>{CAT_ICON[meta.cat]}</span><button onClick={() => openCat(meta.cat)}>{lang === 'tr' ? c.tr : c.name}</button></div>
          <h1>{meta.name} <button className={`star ${bm[bkey] ? 'on' : ''}`} onClick={() => toggleBookmark(bkey, meta.name)} title={t('Bookmark', 'Yer imi')} aria-label={t('Bookmark', 'Yer imi')}>{bm[bkey] ? '★' : '☆'}</button></h1>
          <div className="chips">{meta.measures.map((x, i) => <span key={i} className="pill">{t(x[0], x[1])}</span>)}<span className="pill" style={{ background: 'transparent' }}>{t(meta.time[0], meta.time[1])}</span></div>
        </div>
        <div className="gstats">
          <div><div className="k">{t('Runs', 'Oyun')}</div><div className="v">{modeHist.length || '–'}</div></div>
          <div><div className="k">{t('Your best', 'En iyiniz')}</div><div className="v gold">{best !== null ? fmtAuto(best, 1) : '–'}</div></div>
          <div><div className="k">{t('Last', 'Son')}</div><div className="v">{last ? fmtAuto(last.score, 1) : '–'}</div></div>
        </div>
      </div>
      <div className="modebar" role="radiogroup" aria-label={t('Training mode', 'Çalışma modu')}>
        {MODES.map((x) => <button key={x.id} role="radio" aria-checked={mode === x.id} className={`mode-btn m-${x.id} ${mode === x.id ? 'on' : ''}`} onClick={() => setMode(x.id)} title={t(x.desc[0], x.desc[1])}>{t(x.name[0], x.name[1])}{x.id !== 'reference' && <small>{t('enhancement', 'geliştirme')}</small>}</button>)}
        <span className="mode-desc">{t(m.desc[0], m.desc[1])}</span>
      </div>
      <div className="tabs">
        <button className={tab === 'play' ? 'on' : ''} onClick={() => setTab('play')} title="Alt+1">{t('Play', 'Oyna')}</button>
        <button className={tab === 'rules' ? 'on' : ''} onClick={() => setTab('rules')} title="Alt+2">{t('Rules & tricks', 'Kurallar ve taktikler')}</button>
        <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')} title="Alt+3">{t('History', 'Geçmiş')}{history.length ? ` (${history.length})` : ''}</button>
        <span style={{ flex: 1 }} />
        {tab === 'play' && RULES[meta.id] && <button className={`btn ghost sm hide-m ${ui.rulesDock ? 'sel' : ''}`} style={{ alignSelf: 'center' }} onClick={() => setUi((u) => ({ rulesDock: !u.rulesDock }))} title={t('Show the rules next to the game without stopping it (Alt+R)', 'Kuralları oyunu durdurmadan yanında göster (Alt+R)')}>{t('Rules alongside', 'Kurallar yanda')}</button>}
        {tab === 'play' && <button className="btn ghost sm" style={{ alignSelf: 'center' }} onClick={restart}>{t('Restart', 'Yeniden başlat')}</button>}
      </div>
      {generic && tab === 'play' && <div className={`mode-note m-${mode}`} style={{ marginBottom: 10 }}><b>{t(m.name[0], m.name[1])}</b><span>{mode === 'coach'
        ? t('In this game Coach mode keeps the rules, formulas and strategy docked next to the board and adds the decision analysis at the end; the game itself runs with its original rules.', 'Bu oyunda Koç modu kuralları, formülleri ve stratejiyi tahtanın yanında açık tutar ve sonda karar analizini ekler; oyunun kendisi orijinal kurallarıyla çalışır.')
        : t('In this game Custom mode uses every parameter of the game’s own setup screen; results are stored separately from Reference runs.', 'Bu oyunda Özel mod, oyunun kendi ayar ekranındaki tüm parametreleri kullanır; sonuçlar Referans oyunlarından ayrı saklanır.')}</span></div>}
      {/* The game stays mounted while you read the rules, so a running game is not lost. */}
      <div className={dock ? 'dock' : ''} style={dock ? { gridTemplateColumns: `minmax(0, 1fr) 6px ${ui.rulesW}px` } : undefined}>
        <div style={{ display: tab === 'play' ? 'block' : 'none', minWidth: 0 }}>
          {Comp ? (
            <ModeCtx.Provider value={{ mode, gameId: meta.id }}>
              <GameHistoryCtx.Provider value={{ scores: modeHist.map((r) => r.score), lower: meta.higherIsBetter === false }}>
              <Suspense fallback={<div className="muted">{t('Loading…', 'Yükleniyor…')}</div>}>
                <Comp key={`${playKey}-${modeKey}`} gameId={meta.id} onFinish={(r) => onFinish(mode, r)} />
              </Suspense>
              </GameHistoryCtx.Provider>
            </ModeCtx.Provider>
          ) : <div className="banner">{t('Not available yet.', 'Henüz yok.')}</div>}
        </div>
        {dock && <div className="dock-resizer" onPointerDown={(e) => { dragging.current = true; document.body.classList.add('resizing'); e.preventDefault(); }} />}
        {dock && <aside className="dock-rules panel"><RulesView id={meta.id} meta={meta} compact /></aside>}
      </div>
      {tab === 'rules' && <RulesView id={meta.id} meta={meta} />}
      {tab === 'history' && <HistoryView history={history} onClear={onClear} lower={meta.higherIsBetter === false} />}
    </div>
  );
}

function RulesView({ id, meta, compact }: { id: string; meta?: GameMeta; compact?: boolean }) {
  const t = useT(); const ui = useUi();
  const r = RULES[id];
  const [find, setFind] = useState('');
  const box = useRef<HTMLDivElement>(null);
  // the search hides sections whose rendered text does not contain the words (works on both languages)
  useEffect(() => {
    const words = find.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    box.current?.querySelectorAll<HTMLElement>('.rsec').forEach((el) => { const tx = (el.textContent || '').toLocaleLowerCase(); el.style.display = words.every((w) => tx.includes(w)) ? '' : 'none'; });
  });
  if (!r) return <div className="muted">—</div>;
  const Sec = ({ k, title, children }: { k: string; title: string; children: ReactNode }) => {
    const shut = ui.collapsed[`rules-${k}`];
    return <section className="rsec"><h2 onClick={() => togglePanel(`rules-${k}`)} className="rsec-h">{title}<span>{shut ? '+' : '−'}</span></h2>{!shut && children}</section>;
  };
  const L = (xs: B[]) => <ul>{xs.map((s, i) => <li key={i}><MathText text={t(s[0], s[1])} /></li>)}</ul>;
  return (
    <div ref={box} className={`rules col ${compact ? 'compact' : ''}`} style={{ gap: 4 }}>
      {!compact && <input className="field" style={{ maxWidth: 320 }} placeholder={t('Find in these rules…', 'Bu kurallarda ara…')} value={find} onChange={(e) => setFind(e.target.value)} />}
      <div className="lead"><MathText text={t(r.summary[0], r.summary[1])} /></div>
      {r.origin && <div className="origin-note"><b>{t('Original vs enhancement', 'Orijinal ve geliştirme')}</b> <MathText text={t(r.origin[0], r.origin[1])} /></div>}
      {(r.why || meta) && <Sec k="why" title={t('What it tests and why firms use it', 'Neyi ölçer, firmalar neden kullanır')}>
        {meta && <ul>{meta.measures.map((x, i) => <li key={i}>{t(x[0], x[1])}</li>)}</ul>}
        {r.why && <p><MathText text={t(r.why[0], r.why[1])} /></p>}
      </Sec>}
      <Sec k="steps" title={t('How to play', 'Nasıl oynanır')}>
        {r.steps.map((s, i) => (
          <div className="step" key={i}><b className="n">{i + 1}</b><div><b>{t(s.t[0], s.t[1])}</b><div className="muted"><MathText text={t(s.d[0], s.d[1])} /></div></div></div>
        ))}
      </Sec>
      {r.params && r.params.length > 0 && <Sec k="params" title={t('Parameters', 'Parametreler')}>
        <table className="t dense"><tbody>{r.params.map((p, i) => <tr key={i}><td><b>{t(p.n[0], p.n[1])}</b></td><td className="mono">{p.v}</td><td className="muted"><MathText text={t(p.d[0], p.d[1])} /></td></tr>)}</tbody></table>
      </Sec>}
      <Sec k="scoring" title={t('Scoring', 'Puanlama')}>{L(r.scoring)}</Sec>
      {r.formulas && r.formulas.length > 0 && <Sec k="formulas" title={t('Key formulas', 'Temel formüller')}>
        {r.formulas.map((f, i) => <div key={i}><Tex src={f.tex} block />{f.note && <div className="muted" style={{ marginTop: -2, marginBottom: 6, fontSize: 13 }}><MathText text={t(f.note[0], f.note[1])} /></div>}</div>)}
      </Sec>}
      {r.vars && r.vars.length > 0 && <Sec k="vars" title={t('Variables', 'Değişkenler')}>
        <table className="t dense"><tbody>{r.vars.map((v, i) => <tr key={i}><td style={{ width: 90 }}><Tex src={v.s} /></td><td><MathText text={t(v.d[0], v.d[1])} /></td></tr>)}</tbody></table>
      </Sec>}
      {r.derivation && <Sec k="deriv" title={t('Derivation', 'Türetme')}><div className="panel"><MathText text={t(r.derivation[0], r.derivation[1])} /></div></Sec>}
      <Sec k="tricks" title={t('Strategy and tricks', 'Strateji ve taktikler')}>{L(r.tricks)}</Sec>
      {r.levels && <Sec k="levels" title={t('Strategy by level', 'Seviyeye göre strateji')}>
        <div className="levels">{(['beginner', 'intermediate', 'advanced'] as const).map((lv) => r.levels![lv] && <div key={lv}><b>{lv === 'beginner' ? t('Beginner', 'Başlangıç') : lv === 'intermediate' ? t('Intermediate', 'Orta') : t('Advanced', 'İleri')}</b>{L(r.levels![lv]!)}</div>)}</div>
      </Sec>}
      {r.time && <Sec k="time" title={t('Time management', 'Zaman yönetimi')}>{L(r.time)}</Sec>}
      {r.mistakes && r.mistakes.length > 0 && <Sec k="mistakes" title={t('Common mistakes', 'Sık yapılan hatalar')}>{L(r.mistakes)}</Sec>}
      {r.edge && r.edge.length > 0 && <Sec k="edge" title={t('Edge cases', 'Uç durumlar')}>{L(r.edge)}</Sec>}
      {r.example && <Sec k="example" title={t('Worked example', 'Çözümlü örnek')}><div className="panel"><MathText text={t(r.example[0], r.example[1])} /></div></Sec>}
      {r.practice && r.practice.length > 0 && <Sec k="practice" title={t('Try it', 'Kendiniz deneyin')}><PracticeCards items={r.practice} /></Sec>}
    </div>
  );
}

/** Small self-check questions inside the rules page: type an answer, see if it matches, reveal the working. */
function PracticeCards({ items }: { items: NonNullable<Rules['practice']> }) {
  const t = useT();
  const [val, setVal] = useState<Record<number, string>>({});
  const [shown, setShown] = useState<Record<number, boolean>>({});
  return (
    <div className="col">{items.map((p, i) => {
      const v = val[i] ?? ''; const num = Number(v.replace(',', '.'));
      const ok = v.trim() !== '' && (p.a.some((a) => a.toLowerCase() === v.trim().toLowerCase()) || (Number.isFinite(num) && p.a.some((a) => Math.abs(Number(a) - num) <= (p.tol ?? 1e-9) * Math.max(1, Math.abs(Number(a))))));
      return (
        <div key={i} className="practice">
          <div><MathText text={t(p.q[0], p.q[1])} /></div>
          <div className="row"><input className="field mono" style={{ width: 160 }} value={v} onChange={(e) => setVal({ ...val, [i]: e.target.value })} placeholder={t('your answer', 'cevabınız')} />
            {v.trim() && <b className={ok ? 'up' : 'down'}>{ok ? '✓' : '✗'}</b>}
            <button className="btn sm ghost" onClick={() => setShown({ ...shown, [i]: !shown[i] })}>{shown[i] ? t('Hide working', 'Çözümü gizle') : t('Show working', 'Çözümü göster')}</button></div>
          {shown[i] && <div className="muted"><b className="gold mono">{p.a[0]}</b> — <MathText text={t(p.w[0], p.w[1])} /></div>}
        </div>
      );
    })}</div>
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
  const t = useT(); const ui = useUi();
  const [msg, setMsg] = useState('');
  const [text, setText] = useState('');
  const [wsName, setWsName] = useState('');
  const [, force] = useState(0);
  const download = (data: string, name: string) => {
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      return true;
    } catch { return false; }
  };
  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const doExport = async () => {
    const data = exportAll();
    const ok = download(data, `spread-desk-backup-${stamp()}.json`);
    try { await navigator.clipboard.writeText(data); setMsg(t('Full backup saved as a file and copied to the clipboard.', 'Tam yedek dosya olarak kaydedildi ve panoya kopyalandı.')); }
    catch { if (!ok) { setText(data); setMsg(t('Copy the text below to keep your backup.', 'Yedeği saklamak için aşağıdaki metni kopyalayın.')); } else setMsg(t('Full backup saved as a file.', 'Tam yedek dosya olarak kaydedildi.')); }
  };
  const doImport = (s: string) => {
    download(exportAll(), `spread-desk-before-import-${stamp()}.json`); // a copy of what is here now, always, before anything changes
    const r = importAll(s);
    setMsg(r.ok ? t('Backup merged. Nothing already here was removed; a snapshot of the previous state was kept and also downloaded.', 'Yedek birleştirildi. Buradaki hiçbir veri silinmedi; önceki durumun anlık görüntüsü saklandı ve ayrıca indirildi.') : t('That is not a Spread Desk backup. Export one from Settings on the other device.', 'Bu bir Spread Desk yedeği değil. Diğer cihazda Ayarlar\'dan dışa aktarın.'));
    if (r.ok) { onImported(); setTimeout(() => location.reload(), 600); }
  };
  const snap = snapshotInfo();
  const rep = storageReport();
  const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="ticket-row"><span className="lbl">{label}</span><div>{children}</div></div>;
  return (
    <div className="col" style={{ maxWidth: 820 }}>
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
        <Row label={t('Density', 'Yoğunluk')}><Seg value={ui.density} options={[{ v: 'compact', label: t('Compact', 'Sıkı') }, { v: 'normal', label: t('Normal', 'Normal') }, { v: 'comfortable', label: t('Comfortable', 'Rahat') }]} onChange={(v) => setUi({ density: v })} /></Row>
        <Row label={t('Panels', 'Paneller')}>
          <div className="row">
            <Check checked={ui.inspector} onChange={(b) => setUi({ inspector: b })}>{t('Game inspector next to the game list (wide screens)', 'Oyun listesinin yanında inceleme paneli (geniş ekran)')}</Check>
            <Check checked={ui.rulesDock} onChange={(b) => setUi({ rulesDock: b })}>{t('Rules alongside the game', 'Kurallar oyunun yanında')}</Check>
            <Check checked={ui.sidebarCollapsed} onChange={(b) => setUi({ sidebarCollapsed: b })}>{t('Narrow sidebar', 'Dar kenar çubuğu')}</Check>
          </div>
        </Row>
        <Row label={t('Sound', 'Ses')}><Seg value={settings.sound} options={[{ v: true, label: t('On', 'Açık') }, { v: false, label: t('Off', 'Kapalı') }]} onChange={(v) => setSettings({ ...settings, sound: v })} /></Row>
      </div>
      <div className="panel col">
        <div className="panel-h">{t('Workspaces', 'Çalışma alanları')}</div>
        <p className="muted" style={{ margin: 0 }}>{t('A workspace stores the layout: density, sidebar width, panels, columns, pinned games and the theme.', 'Çalışma alanı düzeni saklar: yoğunluk, kenar çubuğu genişliği, paneller, sütunlar, sabitlenen oyunlar ve tema.')}</p>
        <div className="row">
          {ui.workspaces.map((w) => <span key={w.name} className="cfg-chip"><button className="btn sm" onClick={() => { const th = applyWorkspace(w.name); if (th) setSettings({ ...settings, theme: th as Settings['theme'] }); }}>{w.name}</button><button className="btn sm ghost" onClick={() => deleteWorkspace(w.name)} aria-label={t('Delete', 'Sil')}>×</button></span>)}
          <input className="field" style={{ width: 180 }} placeholder={t('Name for current layout', 'Mevcut düzen için ad')} value={wsName} onChange={(e) => setWsName(e.target.value)} />
          <button className="btn sm" disabled={!wsName.trim()} onClick={() => { saveWorkspace(wsName.trim(), settings.theme); setWsName(''); }}>{t('Save layout', 'Düzeni kaydet')}</button>
        </div>
      </div>
      <div className="panel col">
        <div className="panel-h">{t('Backup and restore', 'Yedekleme ve geri yükleme')}</div>
        <p className="muted" style={{ margin: 0 }}>{t('Everything lives only on this device: results, every logged answer, library progress, bookmarks, spaced-repetition schedule, settings and layouts. The backup file contains all of it. Importing merges: nothing already here is removed, and before every import the current state is downloaded and kept as a snapshot.', 'Her şey yalnızca bu cihazda durur: sonuçlar, kaydedilen her cevap, kütüphane ilerlemesi, yer imleri, aralıklı tekrar takvimi, ayarlar ve düzenler. Yedek dosyası hepsini içerir. İçe aktarma birleştirir: buradaki hiçbir şey silinmez ve her içe aktarmadan önce mevcut durum indirilir ve anlık görüntü olarak saklanır.')}</p>
        <div className="row">
          <button className="btn primary" onClick={doExport}>{t('Export full backup', 'Tam yedeği dışa aktar')}</button>
          <label className="btn">{t('Import from file', 'Dosyadan içe aktar')}<input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={async (e) => { const f = e.target.files?.[0]; if (f) doImport(await f.text()); }} /></label>
          {snap && <button className="btn" onClick={() => { if (confirm(t('Put back the snapshot from before the last import? The current state becomes the new snapshot, so this can be undone.', 'Son içe aktarmadan önceki anlık görüntü geri yüklensin mi? Mevcut durum yeni anlık görüntü olur, yani geri alınabilir.'))) { restoreSnapshot(); location.reload(); } }}>{t('Restore snapshot', 'Anlık görüntüyü geri yükle')} ({new Date(snap.ts).toLocaleString()})</button>}
        </div>
        <textarea className="field mono" rows={3} placeholder={t('…or paste a backup here', '…veya yedeği buraya yapıştırın')} value={text} onChange={(e) => setText(e.target.value)} />
        <div><button className="btn sm" disabled={!text.trim()} onClick={() => doImport(text)}>{t('Import pasted text', 'Yapıştırılanı içe aktar')}</button></div>
        {msg && <div className="banner info">{msg}</div>}
        <details>
          <summary className="muted">{t('Storage on this device', 'Bu cihazdaki depolama')}: {fmt(rep.total / 1024, 0)} KB{rep.snap ? ` + ${t('snapshot', 'anlık görüntü')} ${fmt(rep.snap / 1024, 0)} KB` : ''}</summary>
          <table className="t dense"><tbody>{rep.rows.map((r) => <tr key={r.k}><td className="mono">{r.k}</td><td className="r mono">{fmt(r.bytes / 1024, 1)} KB</td></tr>)}</tbody></table>
        </details>
      </div>
      <div className="panel col">
        <div className="panel-h">{t('Privacy', 'Gizlilik')}</div>
        <p className="muted" style={{ margin: 0 }}>{t('Spread Desk makes no network requests: no analytics, tracking, telemetry, cloud sync or AI services. Fonts, maths rendering and images are bundled. The only way out is a link you click yourself (the YouTube videos open in your browser).', 'Spread Desk hiçbir ağ isteği yapmaz: analiz, izleme, telemetri, bulut senkronizasyonu veya yapay zekâ servisi yok. Yazı tipleri, matematik gösterimi ve görseller pakete dahil. Dışarı çıkmanın tek yolu kendiniz tıkladığınız bağlantılardır (YouTube videoları tarayıcınızda açılır).')}</p>
        <div><button className="btn sm ghost" onClick={() => { if (confirm(t('Delete every logged answer (analytics)? Game results stay. Export a backup first if unsure.', 'Kaydedilen tüm cevaplar (analiz) silinsin mi? Oyun sonuçları kalır. Emin değilseniz önce yedek alın.'))) { download(exportAll(), `spread-desk-before-clear-${stamp()}.json`); clearAttempts(); force((x) => x + 1); } }}>{t('Clear answer log', 'Cevap kaydını temizle')}</button></div>
      </div>
      <div className="faint" style={{ fontSize: 12 }}>Spread Desk {__APP_VERSION__}, {GAMES.length} {t('games', 'oyun')} · {t('data schema', 'veri şeması')} 2</div>
    </div>
  );
}
