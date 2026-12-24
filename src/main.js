import { S, L, LL, R, h, clear, setLang, store, history, saveResult, Clock, seg, btn, fmt, toast } from './core.js';
import { CSS } from './style.js';
import { CSS2 } from './style2.js';
import { GAMES, MODULES } from './games/index.js';
import { mountAi, setAiContext, openAi, askAi , aiOpen, closeAi } from './ai.js';
import { initAcademy, academyLobby, guideOf } from './academy.js';
import { mathify, autoMath, watchMath } from './tex.js';
import { initWorkspace, workspace, dailyPage, migrate } from './workspace.js';
import { THEMES, applyPrefs, useTheme } from './prefs.js';
import { initKeys, onKey, setContext, getContext, shortcutPanel, confirmDlg, dialog } from './keys.js';
import { sidebar, crumbs, noteVisit, navBack, navFwd, canBack, itemFor, sbMode, setSbMode, pins, findItem } from './nav.js';
import { initPages, dashboard, libraryPage, sessionsPage, recordsPage, masteryPage, skillMapPage, analytics2, paletteItems, openPalette } from './pages.js';
import { initLearn, learnPage } from './learn.js';
import { initTrain, mistakeNotebook, flashcardsPage, customPage, interviewPage, logMistake, playlistNext } from './train.js';
import { initSettings, settingsCenter } from './settings2.js';
import { EX_CSS } from './examples.js';
import { CASE_CSS } from './games/caselib.js';
import { MM_CSS } from './games/mmui.js';
import { initSimple, simpleOn, simpleBar, simpleRoute, simpleResult, countdown, lobbyHash, classicLink, closeDrawer, SIMPLE_CSS } from './simple.js';

document.head.appendChild(h('style', CSS + CSS2 + SIMPLE_CSS + MM_CSS + EX_CSS + CASE_CSS));
document.documentElement.dataset.theme = S.theme;
document.documentElement.dataset.density = S.density;
if (!THEMES.some((t) => t[0] === S.theme)) useTheme('tradermath');
// v1.7: Android back gesture / button (MainActivity calls window.__tmBack(); false = leave the app)
window.__tmBack = () => {
  const dlgs = document.querySelectorAll('.dlg'); if (dlgs.length) { const d = dlgs[dlgs.length - 1]; const c = d.querySelector('[data-close]'); if (c) c.click(); else d.remove(); return true; }
  for (const sel of ['.pal', '.ctx']) { const e = document.querySelector(sel); if (e) { e.remove(); return true; } }
  if (aiOpen()) { closeAi(); return true; }
  if (closeDrawer()) return true;
  const sh = document.querySelector('.shell.mob-open'); if (sh) { setDrawer(false); return true; }
  if (running && curApi && !curApi.finished) { const q = document.querySelector('.gtop .back-link'); if (q) { q.click(); return true; } }
  const m = location.hash.match(/^#\/g\/([^/?]+)\/play/); if (m) { go('#/g/' + m[1]); return true; }
  if (canBack()) { navBack(); return true; }
  if (location.hash && location.hash !== '#/' && location.hash !== '#') { go('#/'); return true; }
  return false;
};
// v1.7: saved settings from older versions that ended sessions early: timers on, counts raised to "max"
if (!store.get('mig.v17', false)) { store.set('mig.v17', true);
  const MIG = { 'math-trainer': { min: [0, 4], n: [60, 500] }, divisibility: { min: [0, 3], n: [40, 500] }, pincode: { n: [20, 60] }, 'grid-recall': { n: [20, 60] }, intercept: { n: [30, 120] }, 'hold-fire': { n: [60, 300] }, 'signal-odds': { n: [40, 200] }, 'build-pattern': { n: [10, 40] }, pump: { n: [30, 100] }, skyline: { n: [10, 30] }, 'hidden-rules': { rounds: [4, 12] }, 'mystery-figure': { rounds: [5, 10] }, 'trust-game': { matches: [4, 8] } };
  for (const [id, m] of Object.entries(MIG)) { const sv = store.get('cfg.' + id, null); if (!sv?.cfg) continue; for (const [k, [o, nw]] of Object.entries(m)) if (sv.cfg[k] === o || sv.cfg[k] == null) sv.cfg[k] = nw; store.set('cfg.' + id, sv); } }
// v1.7: switch to the new TraderMath theme once (the previous theme stays one click away in the theme menu)
if (!store.get('theme.tm16', false)) { store.set('theme.tm16', true); store.set('theme.before16', S.theme); useTheme('tradermath'); }
applyPrefs();
const app = h('div#app'); document.body.appendChild(app);
let live = null; // running Clock
let curGame = null; let curApi = null; let running = false; let guardSkip = false; let curLobby = null; let lastHash = location.hash || '#/';
// render a game's rules in both languages (TR + EN side by side)
function bothRules(g) { const rl = store.get('rulesLang', 'both'); const keep = S.lang;
  if (rl !== 'both') { S.lang = rl; const one = g.howto(); S.lang = keep; return h('div.howto', one); }
  S.lang = 'tr'; const tr = g.howto(); S.lang = 'en'; const en = g.howto(); S.lang = keep;
  return h('div.rules2', h('div.howto', h('div.lang', 'TÜRKÇE'), tr), h('div.howto', h('div.lang', 'ENGLISH'), en)); }
function rulesText(g) { if (!g) return ''; const keep = S.lang; S.lang = 'en'; const en = g.howto().innerText; S.lang = 'tr'; const tr = g.howto().innerText; S.lang = keep; return en + '\n---\n' + tr; }
function rulesModal(g) { const d = dialog(LL(g.name) + ' · ' + L('Rules', 'Kurallar'), bothRules(g)); mathify(d.box); autoMath(d.box); }

function topbar() {
  return h('div.top',
    h('button.tbtn.menubtn', { title: L('Menu (Ctrl+B)', 'Menü (Ctrl+B)'), 'aria-label': L('Menu', 'Menü'), onclick: () => menuBtn() }, h('span.mb-ic', h('i'), h('i'), h('i'))),
    h('div.logo', { onclick: () => go('#/') }, h('img.logo-ic', { src: document.querySelector('link[rel=icon]')?.href || '', alt: '' }), 'TRADER MATH', h('b', ' GAMES')),
    h('button.tbtn.palbtn', { title: 'Ctrl+K', onclick: () => palette() }, '⌕', h('span.pl', '  ' + L('Search games, lessons, formulas, commands…', 'Oyun, ders, formül, komut ara…') + '   Ctrl+K')),
    h('div.sp'),
    h('button.tbtn.kbdbtn', { title: L('Keyboard shortcuts (?)', 'Klavye kısayolları (?)'), onclick: () => showShortcuts() }, '⌨'),
    h('button.tbtn', { title: L('Simple interface', 'Basit arayüz'), 'aria-label': L('Simple view', 'Basit görünüm'), onclick: () => { store.set('ui.simple', true); go('#/'); render(); } }, '◱', h('span.lbl', ' ' + L('Simple view', 'Basit görünüm'))),
    h('button.tbtn' + (S.lang === 'tr' ? '.on' : ''), { onclick: () => { setLang('tr'); render(); } }, 'TR'),
    h('button.tbtn' + (S.lang === 'en' ? '.on' : ''), { onclick: () => { setLang('en'); render(); } }, 'EN'),
    h('select.inp.thsel', { title: L('Theme', 'Tema'), style: { padding: '3px 6px', fontSize: '12px', fontFamily: 'var(--mono)' }, onchange: (e) => { useTheme(e.target.value); } }, THEMES.map(([v, n]) => h('option', { value: v, selected: S.theme === v }, n))),
  );
}
export function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
window.addEventListener('hashchange', () => {
  const nh = location.hash || '#/';
  if (guardSkip) { guardSkip = false; return; }
  // never silently reset a running game: QA games are saved for resuming, others ask first
  if (running && curApi && !curApi.finished && !curApi.snapshot) {
    const target = nh; window.history.replaceState(null, '', lastHash);
    confirmDlg(L('Leave the running game?', 'Oyundan çıkılsın mı?'), L('This game cannot be resumed later; the current session will be discarded.', 'Bu oyuna sonra devam edilemez; mevcut oturum silinir.'), L('Leave', 'Çık'), () => { running = false; location.hash = target; });
    return; }
  if (running && curApi && curApi.snapshot) { curApi.snapshot(); toast(L('Session saved: continue it from the dashboard or the lobby.', 'Oturum kaydedildi: kontrol panelinden ya da lobiden devam edebilirsin.')); }
  render();
});

function bestOf(g, hst) { if (!hst.length) return null; const vals = hst.map((r) => r.score).filter((x) => x != null && isFinite(x)); if (!vals.length) return null; return g.lowerBetter ? Math.min(...vals) : Math.max(...vals); }
const fmtScore = (g, v) => (v == null ? '–' : g.fmtScore ? g.fmtScore(v) : fmt(v, g.scoreDp ?? 1, { trim: true }));

function home() { // card view (kept)
  const w = h('div.wrap');
  w.appendChild(h('h1', L('Trading interview games', 'Trading mülakat oyunları')));
  w.appendChild(h('div.sub', L(`${GAMES.length} games. Every session is freshly generated, so questions do not repeat.`, `${GAMES.length} oyun. Her oturum yeniden üretilir, sorular tekrar etmez.`)));
  for (const m of MODULES) { const gs = GAMES.filter((g) => g.mod === m.id); if (!gs.length) continue;
    w.appendChild(h('div.modh', h('h2', LL(m.name)), h('div.sub', LL(m.blurb)), h('span.badge', String(gs.length)))); const grid = h('div.grid');
    for (const g of gs) { const hst = history(g.id); const b = bestOf(g, hst); grid.appendChild(h('div.tile', { onclick: () => go('#/g/' + g.id) }, h('div.ti', h('div.ic', g.icon || '◆'), h('div.tn', LL(g.name))), h('div.tb', LL(g.blurb)), h('div.tf', h('span', hst.length ? `${hst.length} ${L('sessions', 'oturum')}` : L('new', 'yeni')), b != null ? h('span.best', `${L('best', 'en iyi')} ${fmtScore(g, b)}`) : h('span', '')))); }
    w.appendChild(grid); }
  return w;
}

function lobby(g) {
  const saved = store.get('cfg.' + g.id, null);
  let preset = saved?.preset || (g.presets ? (g.defaultPreset || 'medium') : null);
  let cfg = Object.assign({}, defaults(g), g.presets && preset !== 'custom' ? g.presets[preset] : {}, saved?.cfg || {});
  if (g.presets && preset !== 'custom') Object.assign(cfg, g.presets[preset]);
  const setBox = h('div');
  const drawSettings = () => {
    clear(setBox);
    const rs = store.get('resume.' + g.id, null);
    if (rs) setBox.appendChild(h('div.panel', { style: { borderColor: 'var(--acc)' } }, h('b', L('Unfinished session', 'Yarım kalan oturum')), h('div.note', L(`Question ${rs.k}${rs.cfg.n ? '/' + rs.cfg.n : ''} · ${rs.c} correct · saved ${new Date(rs.t).toLocaleString(window.__loc ? window.__loc() : undefined)}`, `Soru ${rs.k}${rs.cfg.n ? '/' + rs.cfg.n : ''} · ${rs.c} doğru · kayıt ${new Date(rs.t).toLocaleString(window.__loc ? window.__loc() : undefined)}`)),
      h('div.row', btn(L('Continue ▶', 'Devam et ▶'), () => resume(g), 'pri sm'), btn(L('Discard', 'Sil'), () => { store.set('resume.' + g.id, null); drawSettings(); }, 'sm'))));
    if (g.presets) setBox.appendChild(h('div.f-row', h('span.fl', L('Difficulty', 'Zorluk')), seg([...Object.keys(g.presets).map((k) => ({ v: k, l: PRESET_L[k] || [k, k] })), { v: 'custom', l: ['Custom', 'Özel'] }], preset, (v) => { preset = v; if (v !== 'custom') Object.assign(cfg, g.presets[v]); persist(); drawSettings(); })));
    const locked = g.presets && preset !== 'custom';
    for (const s of g.settings || []) {
      if (s.show && !s.show(cfg)) continue;
      const lockThis = locked && g.presets[preset] && s.k in g.presets[preset]; let ctrl;
      if (s.t === 'seg') ctrl = seg(s.o, cfg[s.k], (v) => { cfg[s.k] = v; persist(); drawSettings(); }, lockThis ? 'dis' : '');
      else if (s.t === 'bool') ctrl = seg([{ v: true, l: ['On', 'Açık'] }, { v: false, l: ['Off', 'Kapalı'] }], !!cfg[s.k], (v) => { cfg[s.k] = v; persist(); drawSettings(); }, lockThis ? 'dis' : '');
      else if (s.t === 'num') { ctrl = h('input.inp', { type: 'number', min: s.min, max: s.max, step: s.step || 1, value: cfg[s.k], disabled: lockThis, onchange: (e) => { let v = Number(e.target.value); if (!isFinite(v)) v = s.def; v = Math.max(s.min, Math.min(s.max, v)); cfg[s.k] = v; e.target.value = v; persist(); } }); if (s.unit) ctrl = h('span.row', ctrl, h('span.dimc', LL(s.unit))); }
      else if (s.t === 'multi') ctrl = h('div.chips', s.o.map((o) => { const on = (cfg[s.k] || []).includes(o.v); return h('button.seg-b' + (on ? '.on' : ''), { style: { border: '1px solid var(--bd)' }, disabled: lockThis, onclick: () => { let a = (cfg[s.k] || []).slice(); if (a.includes(o.v)) { if (a.length > 1) a = a.filter((x) => x !== o.v); } else a.push(o.v); cfg[s.k] = a; persist(); drawSettings(); } }, LL(o.l)); }));
      setBox.appendChild(h('div.f-row', h('span.fl', LL(s.l)), ctrl));
    }
    if (locked) setBox.appendChild(h('div.note', { style: { marginTop: '6px' } }, L('Set by the difficulty level. Pick Custom to change them.', 'Zorluk seviyesine göre ayarlı. Değiştirmek için Özel seç.')));
    setBox.appendChild(h('div.note', { style: { marginTop: '6px' } }, h('span.kbd', 'Ctrl+Enter'), L(' start · ', ' başlat · '), h('span.kbd', 'Ctrl+Shift+Enter'), L(' practice · ', ' pratik · '), h('span.kbd', 'Ctrl+Tab'), L(' next tab', ' sonraki sekme')));
  };
  const hooks = { start: () => {} }; const persist = () => { store.set('cfg.' + g.id, { preset, cfg }); hooks.start(); };
  drawSettings();
  // v1.8: one primary launch control: scored/practice selector, a one-line summary of what will run, one button
  let lmode = store.get('lobmode.' + g.id, 'scored');
  const startBox = h('div.start-box'); const drawStart = () => { clear(startBox); const pr = lmode === 'practice';
    startBox.append(seg([{ v: 'scored', l: ['Scored', 'Puanlı'] }, { v: 'practice', l: ['Practice', 'Pratik'] }], lmode, (v) => { lmode = v; store.set('lobmode.' + g.id, v); drawStart(); }),
      h('div.start-sum', cfgSummary(g, cfg, preset, pr)),
      h('button.btn.pri.big.wide.start-main', { onclick: () => (pr ? curLobby.practice() : curLobby.start()) }, pr ? L('Start practice ▶', 'Pratiği başlat ▶') : L('Start scored ▶', 'Puanlı başlat ▶'))); };
  drawStart(); hooks.start = drawStart; const start = startBox;
  const el = academyLobby(g, { settingsEl: setBox, start, cfg });
  curLobby = { start: () => play(g, Object.assign({}, cfg, { preset })), practice: () => play(g, Object.assign({}, cfg, store.get('sand.' + g.id, {}), { preset: 'practice' }), { mode: 'practice' }), cycle: (d) => el.cycleTab && el.cycleTab(d) };
  return el;
}
const PRESET_L = { easy: ['Easy', 'Kolay'], medium: ['Medium', 'Orta'], hard: ['Hard', 'Zor'], case9: ['Full case · 9 screens', 'Tam vaka · 9 ekran'], case13: ['Extended · 13 screens', 'Uzun vaka · 13 ekran'], single: ['One screen type', 'Tek ekran türü'] };
// one line: preset · limits · "first limit reached ends it" · whether results count
export function cfgSummary(g, cfg, preset, practice) { const S = g.settings || []; const lab = (k) => { const s = S.find((x) => x.k === k); return s ? LL(s.l).replace(/\s*\((max|en çok|maks)\)/i, '').toLowerCase() : k; };
  const parts = []; if (g.presets) parts.push(LL(PRESET_L[preset] || ['Custom', 'Özel']));
  const min = +(cfg.min || cfg.mins || 0); const sess = +(cfg.sess || 0); const lim = [];
  if (min) lim.push(min + L(' min', ' dk')); else if (sess) lim.push(sess + L(' min session', ' dk oturum'));
  const capK = ['n', 'rounds', 'matches'].find((k) => S.some((x) => x.k === k) && +cfg[k] > 0); if (capK) lim.push(`${cfg[capK]} ${lab(capK)}`);
  if (g.sum) parts.push(g.sum(cfg)); else if (lim.length === 2) parts.push(lim.join(L(' or ', ' veya ')) + L(' · first limit reached ends it', ' · önce dolan bitirir')); else if (lim.length) parts.push(lim[0]); else parts.push(L('no time limit', 'süre sınırı yok'));
  if (!g.sum && +cfg.time && S.some((x) => x.k === 'time')) parts.push(`${lab('time').replace(/\s*\(0 = [^)]*\)/, '')} ${cfg.time}${L(' s', ' sn')}`);
  parts.push(practice ? L('practice: not recorded in stats', 'pratik: istatistiğe yazılmaz') : L('scored: counts in stats & mastery', 'puanlı: istatistik ve ustalığa yazılır'));
  return parts.join(' · '); }
export function cfgOf(g) { const saved = store.get('cfg.' + g.id, null); const preset = saved?.preset || (g.presets ? (g.defaultPreset || 'medium') : null); const c = Object.assign({}, defaults(g), saved?.cfg || {}); if (g.presets && preset !== 'custom' && g.presets[preset]) Object.assign(c, g.presets[preset]); return Object.assign(c, { preset }); }
function defaults(g) { const o = {}; for (const s of g.settings || []) o[s.k] = s.def; return o; }
function resume(g) { const rs = store.get('resume.' + g.id, null); if (!rs) return; play(g, Object.assign({}, rs.cfg, { __resume: rs })); }

function play(g, cfg, opts = {}) {
  if (live) live.kill(); curGame = g; const practice = opts.mode === 'practice';
  const clock = new Clock(); live = clock; running = !simpleOn(); curLobby = null;
  const hsh = '#/g/' + g.id + '/play'; if (location.hash !== hsh) { window.history.pushState(null, '', hsh); noteVisit(hsh); } lastHash = hsh;
  clear(app); app.appendChild(topbar());
  document.body.classList.toggle('focus', !!store.get('focus', false)); document.body.classList.add('in-game'); // v1.8: no floating coach/search over a live round
  const w = h('div.wrap.layout-' + (cfg.__layout || store.get('answer', {}).layout || 'standard'));
  const stage = watchMath(h('div.stage'));
  const quit = () => { if (api.finished || !running) return go(lobbyHash(g, cfg)); confirmDlg(L('Quit this game?', 'Oyundan çıkılsın mı?'), api.snapshot ? L('Your progress is saved and can be continued later.', 'İlerlemen kaydedilir, sonra devam edebilirsin.') : L('The current session will be discarded.', 'Mevcut oturum silinir.'), L('Quit', 'Çık'), () => { api.snapshot && api.snapshot(); running = false; clock.kill(); go(lobbyHash(g, cfg)); }); };
  const restart = (quick) => { const fresh = Object.assign({}, cfg); delete fresh.__resume; const doIt = () => { store.set('resume.' + g.id, null); play(g, fresh, opts); }; if (quick || api.finished) doIt(); else confirmDlg(L('Restart the game?', 'Oyun yeniden başlatılsın mı?'), L('The current session will be discarded.', 'Mevcut oturum silinir.'), L('Restart', 'Yeniden başlat'), doIt); };
  w.appendChild(h('div.gtop', h('span.back-link', { onclick: quit, title: 'Ctrl+Q' }, '✕ ' + L('Quit', 'Çık')), h('span.gt', LL(g.name)), practice ? h('span.badge.a', L('PRACTICE · not counted', 'PRATİK · sayılmaz')) : null, cfg.__exam ? h('span.badge', L('EXAM · strict', 'SINAV · katı')) : null, h('span.sp'),
    h('button.tbtn.keep', { title: L('Restart (Ctrl+R)', 'Yeniden başlat (Ctrl+R)'), onclick: () => restart(false) }, '↻'),
    h('button.tbtn', { title: L('Focus mode (Ctrl+M)', 'Odak modu (Ctrl+M)'), onclick: () => toggleFocus() }, '◎ ' + L('Focus', 'Odak')),
    h('button.tbtn.keep', { title: 'F1', onclick: () => rulesModal(g), 'aria-label': L('Rules', 'Kurallar') }, '?', h('span.lbl', ' ' + L('Rules', 'Kurallar'))),
    h('button.tbtn', { title: L('Keyboard shortcuts (?)', 'Klavye kısayolları (?)'), onclick: () => showShortcuts() }, '⌨'),
    h('button.tbtn', { title: 'Ctrl+Shift+F', onclick: () => toggleFull() }, '⛶')));
  w.appendChild(stage); app.appendChild(w);
  let t0 = Date.now();
  const api = {
    clock, cfg, gameId: g.id, practice, finished: false,
    practise: (extra) => play(g, Object.assign({}, cfg, extra, { preset: 'practice' }), { mode: 'practice' }),
    mistake(q, a, y, extra) { logMistake({ g: g.id, q, a, y, ...(extra || {}), practice }); },
    finish(res) {
      if (api.finished) return;
      clock.kill(); api.finished = true; running = false; document.body.classList.remove('in-game'); window.__lastResult = { id: g.id, score: res.score }; store.set('resume.' + g.id, null);
      const tag = res.tag || (cfg.preset && cfg.preset !== 'custom' ? LL(PRESET_L[cfg.preset] || [cfg.preset]) : L('Custom', 'Özel'));
      if (res.score != null && !res.noSave) {
        if (practice) { const ph = store.get('prac.' + g.id, []); ph.push({ t: Date.now(), score: res.score, acc: res.acc, rt: res.rt, tag }); store.set('prac.' + g.id, ph.slice(-100)); }
        else saveResult(g.id, { score: res.score, dur: Date.now() - t0, acc: res.acc, rt: res.rt, ck: cfg.__exam ? 'exam' : cfg.adaptive && res.meta?.adaptive ? 'adaptive' : cfg.preset || 'custom', tag, ...(cfg.__exam ? { exam: cfg.__exam } : {}), ...(res.trials ? { trials: res.trials } : {}), ...(res.rounds ? { rounds: res.rounds } : {}), ...(res.meta ? { meta: res.meta } : {}) });
      }
      if (opts.playlist) { const nx = playlistNext(opts.playlist, g, res); if (nx) return; }
      results(g, cfg, res, stage, practice, Date.now() - t0); mathify(stage); autoMath(stage);
    },
  };
  curApi = api;
  const begin = () => {
  running = true; t0 = Date.now();
  // session countdown (v1.7): shown in the header for games with a session timer; ends the game at 0:00
  const sessMin = g.sess ? +cfg.sess || 0 : 0;
  if (sessMin > 0 && !practice) {
    const total = sessMin * 60000; let left = cfg.__resume?.sessLeft ?? total; let last = Date.now();
    const fill = h('div.tb-fill'); const txt = h('b.mono.sess-t'); const lab = h('div.sessbox', h('span.dimc', L('Time left', 'Kalan süre')), txt);
    const bar = h('div.timebar.sessbar', fill);
    w.querySelector('.gtop').insertBefore(lab, w.querySelector('.gtop .tbtn')); w.insertBefore(bar, stage);
    const mmss = (ms) => { const t = Math.ceil(ms / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
    const tick = () => { if (api.finished || live !== clock) return clearInterval(iv); const now = Date.now(); if (!document.hidden && !api.paused) left -= now - last; last = now; left = Math.max(0, left);
      fill.style.width = (100 * left / total) + '%'; txt.textContent = mmss(left); lab.classList.toggle('low', left < 15000);
      if (left <= 0) { clearInterval(iv); api.timeUp = true; toast(L('Time is up', 'Süre doldu')); if (api.onTimeUp) api.onTimeUp(); } };
    const iv = setInterval(tick, 200); tick();
  }
  setContext({ game: { restart: () => restart(false), quick: () => (store.get('quickRestart', false) ? restart(true) : false), quit, pause: () => api.handlers?.pause ? api.handlers.pause() : (toast(L('This game cannot be paused.', 'Bu oyun duraklatılamaz.')), true), hint: () => { if (cfg.__exam) { toast(L('Hints are off in exam mode.', 'Sınav modunda ipucu kapalı.')); return true; } if (api.handlers?.hint) return api.handlers.hint(); const hb = stage.querySelector('.sandbox-hint'); if (hb) { hb.hidden = !hb.hidden; return true; } toast(L('No hints in this game. Practice mode shows hints where available.', 'Bu oyunda ipucu yok. Pratik modu varsa ipuçlarını gösterir.')); return true; } } });
  if (simpleOn() && cfg.mode === 'learn') { running = false; w.classList.add('lessons'); } // lesson progress is saved as you go: leaving needs no warning
  try { g.run(stage, cfg, api); } catch (e) { console.error(e); stage.appendChild(h('pre', String(e.stack || e))); }
  };
  if (simpleOn() && cfg.mode !== 'learn') { window.scrollTo(0, 0); w.classList.add('counting'); countdown(stage, g, () => live === clock && !api.finished, () => { w.classList.remove('counting'); begin(); }); } else begin();
}
export const startGame = (g, cfg, opts) => play(g, cfg, opts);

function results(g, cfg, res, stage, practice, dur) {
  clear(stage);
  if (practice && !simpleOn()) stage.appendChild(h('div.center', h('span.badge.a', L('Practice session: kept in the practice log, not in your statistics', 'Pratik oturumu: pratik kaydında tutulur, istatistiklerine girmez'))));
  const hst = history(g.id); const b = bestOf(g, hst);
  const isBest = res.score != null && b != null && res.score === b && hst.length > 1;
  const again = () => play(g, Object.assign({}, cfg, { __resume: undefined }), practice ? { mode: 'practice' } : {});
  if (simpleOn()) { document.querySelector('.gtop')?.remove(); document.querySelector('.sessbar')?.remove(); simpleResult(g, cfg, res, stage, { practice, dur, isBest, again }); window.scrollTo(0, 0); } else {
  stage.appendChild(h('div.center', { style: { padding: '10px 0' } }, h('div.dimc', LL(g.scoreLabel || ['Score', 'Puan'])), h('div.res-score', res.scoreText || fmtScore(g, res.score)), isBest ? h('span.badge.g', L('New best!', 'Yeni rekor!')) : null, res.grade ? h('div', res.grade) : null));
  if (res.score != null && hst.length > 1 && !practice) { const prev = hst.slice(0, -1).filter((r) => r.ck === hst.at(-1).ck).map((r) => r.score).filter((x) => isFinite(x)); if (prev.length) { const better = prev.filter((x) => (g.lowerBetter ? res.score < x : res.score > x)).length; const avg = prev.reduce((a, b2) => a + b2, 0) / prev.length;
    stage.appendChild(h('div.center.dimc', { style: { fontSize: '12px' } }, L(`Better than ${better} of your ${prev.length} earlier sessions on the same setting · your average ${fmtScore(g, avg)}`, `Aynı ayardaki önceki ${prev.length} oturumunun ${better} tanesinden iyi · ortalaman ${fmtScore(g, avg)}`))); } }
  if (res.summary) stage.appendChild(h('div', { style: { marginTop: '8px' } }, res.summary));
  if (res.summary2) stage.appendChild(h('details.fold', { open: true }, h('summary', L('Response-time analysis', 'Tepki süresi analizi')), res.summary2));
  stage.appendChild(h('div.row', { style: { justifyContent: 'center', marginTop: '16px' } },
    btn(L('Play again (R)', 'Tekrar oyna (R)'), again, 'pri'), btn(L('Review mistakes (M)', 'Hataları incele (M)'), () => go('#/mistakes?g=' + g.id)), btn(L('Back to lobby (Esc)', 'Lobiye dön (Esc)'), () => go('#/g/' + g.id)), btn(L('Dashboard (D)', 'Kontrol paneli (D)'), () => go('#/')), btn(L('Ask AI to analyse', 'AI analiz etsin'), () => openAi('coach'), 'sm')));
  }
  const onKey2 = (e) => { if (!stage.isConnected || !stage.querySelector('.res-score')) { window.removeEventListener('keydown', onKey2); return; } if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('.dlg,.pal')) return; if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(); if (k === 'r') { window.removeEventListener('keydown', onKey2); again(); } else if (e.key === 'Escape') { window.removeEventListener('keydown', onKey2); go(lobbyHash(g, cfg)); } else if (k === 'm') { window.removeEventListener('keydown', onKey2); go('#/mistakes?g=' + g.id); } else if (k === 'd') { window.removeEventListener('keydown', onKey2); go('#/'); } };
  setTimeout(() => window.addEventListener('keydown', onKey2), 400); window.addEventListener('hashchange', () => window.removeEventListener('keydown', onKey2), { once: true });
}

function statusbar() { const n = GAMES.reduce((a, g) => a + history(g.id).filter((r) => Date.now() - r.t < 86400000).length, 0);
  return h('div.statusbar', h('span', h('span.dot'), L('LOCAL', 'YEREL')), h('span', store.get('offline', false) ? L('OFFLINE MODE', 'ÇEVRİMDIŞI MOD') : L('no telemetry', 'telemetri yok')), h('span', 'AI: ' + (store.get('ai.enabled', false) && !store.get('offline', false) ? L('on', 'açık') : L('off', 'kapalı'))), h('span', L(`today ${n} sessions`, `bugün ${n} oturum`)), h('span', { style: { marginLeft: 'auto' } }, 'Ctrl+K ' + L('command palette', 'komut paleti') + ' · ? ' + L('shortcuts', 'kısayollar') + ' · v2.3.0')); }

// ---------- routing ----------
const parse = (hs) => { const [path, qs] = hs.split('?'); const q = Object.fromEntries(new URLSearchParams(qs || '')); return { path, q }; };
function labelFor(hs, lang) { const keep = S.lang; if (lang) S.lang = lang; let t;
  const m = hs.match(/^#\/g\/([^/?]+)/); const g = m && GAMES.find((x) => x.id === m[1]);
  if (g) t = LL(g.name); else { const it = itemFor(hs); t = it ? LL(it.it[3]) : hs.replace('#/', '') || L('Dashboard', 'Kontrol paneli'); }
  S.lang = keep; return t; }
function trail(hs) { const { path } = parse(hs); const m = path.match(/^#\/g\/([^/]+)/); const g = m && GAMES.find((x) => x.id === m[1]);
  if (g) { const mod = MODULES.find((x) => x.id === g.mod); return [[L('Training', 'Antrenman'), '#/library'], [LL(mod.name), '#/library?m=' + g.mod], [LL(g.name), null]]; }
  const it = itemFor(hs); if (it) return [[LL(it.g.t), null], [LL(it.it[3]), null]];
  return [[labelFor(hs), null]]; }
// v1.7.1: on phones the sidebar is a drawer; the ☰ button opens/closes it (on wide screens it cycles full / icons / hidden)
const narrow = () => window.matchMedia('(max-width: 760px)').matches;
// v1.8: phone drawer is modal: focus moves inside, the page and AI bubble are inert, closing restores focus to ☰
function setDrawer(open) { const sh = document.querySelector('.shell'); if (!sh) return; const was = sh.classList.contains('mob-open'); if (open === was) return;
  if (open) { const t = document.querySelector('.top'); sh.style.setProperty('--toph', Math.round(t ? t.getBoundingClientRect().bottom : 0) + 'px'); }
  sh.classList.toggle('mob-open', open); document.body.classList.toggle('drawer-open', open);
  const main = sh.querySelector('.main'); if (main) main.inert = open; const fab = document.querySelector('.ai-fab'); if (fab) fab.inert = open;
  const mb = document.querySelector('.top .menubtn'); if (mb) mb.setAttribute('aria-expanded', String(open));
  if (open) setTimeout(() => { const f = sh.querySelector('nav.sb input, nav.sb .it'); if (f) f.focus({ preventScroll: true }); }, 0); else if (mb) mb.focus({ preventScroll: true }); }
function menuBtn() { const sh = document.querySelector('.shell'); if (!sh) return; if (narrow()) { setDrawer(!sh.classList.contains('mob-open')); return; } toggleSidebar(); }
function toggleSidebar() { const m = sbMode(); setSbMode(m === 'full' ? 'icons' : m === 'icons' ? 'hidden' : 'full'); const sh = document.querySelector('.shell'); if (sh) { sh.classList.toggle('sbc', sbMode() === 'icons'); sh.classList.toggle('sbh', sbMode() === 'hidden'); } return true; }
function toggleFocus() { const v = !store.get('focus', false); store.set('focus', v); document.body.classList.toggle('focus', v && !!document.querySelector('.stage')); toast(v ? L('Focus mode on', 'Odak modu açık') : L('Focus mode off', 'Odak modu kapalı')); return true; }
function toggleFull() { const d = document.documentElement; if (!document.fullscreenElement) d.requestFullscreen?.(); else document.exitFullscreen?.(); return true; }
function showShortcuts() { const g = curGame; const G = g && guideOf(g); shortcutPanel(G?.rules?.[9] ? LL([G.rules[9].a?.[0] ?? '', G.rules[9].a?.[1] ?? ''].map((x) => (typeof x === 'string' ? x : ''))) : null); return true; }
function actRun(a) { if (a === 'act:continue') return continueTraining(); if (a.startsWith('ai:')) return openAi(a.slice(3)); }
export function continueTraining() { const all = GAMES.map((g) => ({ g, r: store.get('resume.' + g.id, null) })).filter((x) => x.r).sort((a, b) => b.r.t - a.r.t);
  if (all.length) return resume(all[0].g); const last = GAMES.map((g) => ({ g, t: history(g.id).at(-1)?.t || 0 })).sort((a, b) => b.t - a.t)[0]; if (last && last.t) return play(last.g, cfgOf(last.g)); toast(L('Nothing to continue yet: pick a game from the library.', 'Devam edilecek bir şey yok: kütüphaneden bir oyun seç.')); go('#/library'); }

function render() {
  document.body.classList.remove('drawer-open');
  document.body.classList.remove('in-game');
  document.querySelectorAll('.dlg,.pal,.ctx').forEach((e) => e.remove());
  if (live) { live.kill(); live = null; }
  running = false; curApi = null; curLobby = null; setContext({});
  document.body.classList.remove('focus');
  const hs = location.hash || '#/'; lastHash = hs; noteVisit(hs);
  const { path, q } = parse(hs);
  const m = path.match(/^#\/g\/([^/]+)(\/play)?$/);
  const g = m && GAMES.find((x) => x.id === m[1]); curGame = g || null;
  if (g && m[2]) { window.history.replaceState(null, '', '#/g/' + g.id); }
  if (g && q.tab) store.set('lob.tab.' + g.id, q.tab);
  const simple = simpleOn(); document.body.classList.toggle('simple', simple);
  clear(app); app.appendChild(topbar()); if (simple) app.appendChild(simpleBar());
  let page;
  try {
    if (simple) page = simpleRoute(path, q, g);
    if (page) { /* built by the default interface */ }
    else if (path === '#/dashboard') page = dashboard();
    else if (g) page = lobby(g);
    else if (path === '#/cards') page = home();
    else if (path === '#/terminal') page = workspace();
    else if (path === '#/library') page = libraryPage(q);
    else if (path === '#/analytics') page = analytics2(q);
    else if (path === '#/daily') page = dailyPage();
    else if (path === '#/mistakes') page = mistakeNotebook(q);
    else if (path === '#/flashcards') page = flashcardsPage(q);
    else if (path === '#/custom') page = customPage(q);
    else if (path === '#/interview') page = interviewPage(q);
    else if (path.startsWith('#/learn/')) page = learnPage(path.slice(8), q);
    else if (path === '#/skills') page = skillMapPage(q);
    else if (path === '#/sessions') page = sessionsPage(q);
    else if (path === '#/records') page = recordsPage(q);
    else if (path === '#/mastery') page = masteryPage(q);
    else if (path === '#/settings') { page = settingsCenter(q); if (simple) page = h('div', page, classicLink()); }
    else page = dashboard();
  } catch (e) { console.error(e); page = h('pre.wrap', String(e.stack || e)); }
  const shell = h('div.shell' + (sbMode() === 'icons' ? '.sbc' : sbMode() === 'hidden' ? '.sbh' : ''));
  const nsv = store.get('nav', {}); if (nsv.w && sbMode() === 'full') shell.style.setProperty('--sb', nsv.w + 'px');
  const counts = { mis: store.get('mistakes', []).filter((x) => !x.mastered).length || null };
  const sb = sidebar({ go, act: actRun, labelFor, counts });
  const main = h('div.main', crumbs(trail(hs), { onMenu: () => setDrawer(!shell.classList.contains('mob-open')) }), page);
  const back = h('div.sb-back', { onclick: () => setDrawer(false) });
  sb.addEventListener('click', (e) => { if (narrow() && e.target.closest('.it')) setTimeout(() => setDrawer(false), 0); });
  shell.append(sb, back, main); app.append(shell, statusbar());
  window.__sb = sb;
  if (!page.classList.contains('ws')) window.scrollTo(0, 0);
  mathify(page);
  if (/^#\/(mistakes|flashcards|learn\/(shortcuts|formulas|lessons))/.test(hs)) watchMath(page);
  if (g) setContext({ lobby: curLobby });
  const af = page.querySelector('[autofocus]'); if (af) setTimeout(() => af.focus(), 0);
}
// ---------- palette (games, modes, lessons, formulas, shortcuts, settings, sessions, records, commands) ----------
function palette() { openPalette(paletteItems({ play, go, cfgOf, continueTraining, resume, openAi, toggleSidebar, toggleFocus, restart: () => { if (curApi) curGameRestart(); } })); return true; }
function curGameRestart() { if (curGame && curApi) play(curGame, cfgOf(curGame)); }

const __H = {
  palette, search: () => { const s = document.querySelector('[data-search]'); if (s) { s.focus(); s.select?.(); return true; } if (window.__sb) { window.__sb.focusSearch(); return true; } return false; },
  sidebar: toggleSidebar, settings: () => { go('#/settings'); return true; }, pin: (i) => { const it = findItem(pins()[i - 1]); if (!it) return false; if (it[1].startsWith('#')) go(it[1]); else actRun(it[1]); return true; },
  nextTab: () => { if (curLobby) { curLobby.cycle(1); return true; } const t = document.querySelector('[data-tabs]'); if (t?.cycle) { t.cycle(1); return true; } return false; },
  prevTab: () => { if (curLobby) { curLobby.cycle(-1); return true; } const t = document.querySelector('[data-tabs]'); if (t?.cycle) { t.cycle(-1); return true; } return false; },
  back: () => navBack(), fwd: () => navFwd(),
  start: () => { if (curLobby) { curLobby.start(); return true; } return false; }, practice: () => { if (curLobby) { curLobby.practice(); return true; } return false; },
  restart: () => { setContextCall('restart'); return true; }, quickRestart: () => setContextCall('quick'), hints: () => setContextCall('hint'), pause: () => setContextCall('pause'), quit: () => setContextCall('quit'),
  focusMode: toggleFocus, fullscreen: toggleFull, help: () => { if (curGame) rulesModal(curGame); else showShortcuts(); return true; }, shortcuts: showShortcuts,
  library: () => { go('#/library'); return true; }, dashboard: () => { go('#/'); return true; }, mistakes: () => { go('#/mistakes'); return true; }, flashcards: () => { go('#/flashcards'); return true; }, ai: () => { openAi('coach'); return true; },
};
initKeys(__H); window.__tmHandlers = __H;
function setContextCall(k) { const gc = getContext().game; const f = gc && gc[k]; return f ? f() : false; }
window.addEventListener('keydown', onKey, true);
window.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.ctrlKey) document.body.classList.add('kbnav'); }, true);
window.addEventListener('pointerdown', () => document.body.classList.remove('kbnav'), true);
initWorkspace({ GAMES, MODULES, go, play: (g, c) => play(g, Object.assign({}, c)), render, THEMES, bestOf, fmtScore, cfgOf, aiOpen: (m) => openAi(m) });
initAcademy({ go, render, MODULES, bestOf, fmtScore, rulesFor: (g) => bothRules(g), startOfficial: (g) => play(g, cfgOf(g)), practise: (g, extra) => play(g, Object.assign({}, cfgOf(g), extra || {}, { preset: 'practice' }), { mode: 'practice' }), openAiWith: (t) => askAi(t) });
const deps = { GAMES, MODULES, go, play, cfgOf, bestOf, fmtScore, resume, continueTraining, openAi, askAi, render, rulesFor: bothRules, guideOf, THEMES };
initPages(deps); initLearn(deps); initTrain(deps); initSettings(deps);
migrate();
setAiContext(() => { const g = curGame; const st = document.querySelector('.stage'); const hst = g ? history(g.id).slice(-8).map((r) => r.score) : [];
  const share = store.get('ai.share', { game: true, question: true, history: true, mistakes: false });
  return { page: g ? (st ? 'playing' : 'lobby') : 'home', exam: !!(curApi && curApi.cfg && curApi.cfg.__exam), gameId: g ? g.id : '', diff: g ? cfgOf(g).preset : '', game: share.game && g ? LL(g.name) : '', module: g ? g.mod : '', rules: share.game ? rulesText(g) : '', screen: share.question ? (st || document.querySelector('.main') || document.body).innerText.slice(0, 4000) : '', scores: share.history ? hst.join(', ') : '', mistakes: share.mistakes && g ? store.get('mistakes', []).filter((x) => x.g === g.id).slice(-8).map((x) => `${x.q} → ${x.a} (you: ${x.y})`).join('\n') : '' }; });
mountAi();
window.__seed = (n) => R.seed(n);
window.__gameIds = () => GAMES.map((g) => g.id);
window.__games = GAMES;
initSimple({ play, go, resume, defaults, cfgSummary, bestOf, fmtScore, setLang, render: () => render(), openAi, PRESET_L, setLobby: (o) => { curLobby = o; } }); // test/coverage.py reads the registry (ids, names, settings)
render();
