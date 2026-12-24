// v2.1 default interface. Navigation follows the structure seen in the user's own screen recordings:
// left sidebar → hub (search, bookmarks, category chips, illustrated cards) → game page (settings left, statistics right, how to play below)
// → countdown → menu-free round → "session complete" page. The older pages (dashboard widgets, full lobby, analytics) remain one level down; no stored data is changed.
import { S, L, LL, h, clear, store, history, favs, fmt, durTxt } from './core.js';
import { GAMES, MODULES, CASES } from './games/index.js';
import { fold } from './pages.js';
import { FORMATS, startPlaylist } from './train.js';
import { artSvg } from './art.js';
import { SIMPLE_CSS as CSS } from './simplecss.js';
export const SIMPLE_CSS = CSS;

let X = {}; // injected from main.js: { play, go, resume, defaults, bestOf, fmtScore, setLang, render, PRESET_L, setLobby, openAi, bothRules }
export const initSimple = (x) => { X = x; };
export const simpleOn = () => !/[?&]classic=1/.test(location.search) && store.get('ui.simple', true) !== false; // ?classic=1: the automated suites that exercise the classic shell

// ---------- icons (24×24 line) ----------
const IC = { dash: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z', plan: 'M5 6h14v14H5zM5 10h14M9 4v4M15 4v4M9 15l2 2 4-4', miss: 'M12 4l9 16H3zM12 10v5M12 17.500v.5', flash: 'M4 8h13v12H4zM8 8V4h12v12h-3', market: 'M7 4v3M7 15v4M5 7h4v8H5zM16 3v4M16 16v5M14 7h4v9h-4z', train: 'M3 12h3M18 12h3M6 8v8M18 8v8M9 6v12M15 6v12M9 12h6', assess: 'M6 4h12v17H6zM9 9l1.500 1.500L13 8M9 15l1.500 1.500L13 14M15 10h1M15 16h1', course: 'M3 6q5-2 9 1 4-3 9-1v13q-5-2-9 1-4-3-9-1zM12 7v13',
  perf: 'M4 20h16M4 16l5-6 4 4 7-9', hist: 'M12 4a8 8 0 1 1-7.500 5M4 4v5h5M12 8v5l3 2', rec: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4q0 5 4 5M16 6h4q0 5-4 5M12 14v4M8 20h8', set: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', ai: 'M4 5h16v11H11l-4 4v-4H4zM9 10.500h.1M12 10.500h.1M15 10.500h.1', save: 'M12 3v11M8 10l4 4 4-4M4 15v5h16v-5',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', mark: 'M7 4h10v16l-5-4-5 4z', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', list: 'M4 6h16M4 12h16M4 18h16', side: 'M4 5h16v14H4zM9 5v14', close: 'M6 6l12 12M18 6L6 18', play: 'M8 5l11 7-11 7z', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', layers: 'M12 4l9 5-9 5-9-5zM3 14l9 5 9-5' };
const ic = (k, c = '') => h('span.ic' + c, { 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[k]}"/></svg>` });
const art = (id, c = '') => h('div.ilu' + c, { 'data-nomath': '1', html: artSvg(id) });

// ---------- sidebar ----------
const NAV = [
  [null, [['#/', 'dash', ['Dashboard', 'Kontrol paneli']]]],
  [['Practice', 'Çalışma'], [['#/daily', 'plan', ['Daily plan', 'Günlük plan']], ['#/mistakes', 'miss', ['Mistakes', 'Hatalar']], ['#/flashcards', 'flash', ['Flashcards', 'Kartlar']]]],
  [['Library', 'Kütüphane'], [['#/market-games', 'market', ['Market Games', 'Piyasa Oyunları']], ['#/trainers', 'train', ['Trainers', 'Antrenörler']], ['#/assessments', 'assess', ['Assessments', 'Sınavlar']], ['#/courses', 'course', ['Courses', 'Dersler']]]],
  [['Progress', 'İlerleme'], [['#/analytics', 'perf', ['Performance', 'Performans']], ['#/sessions', 'hist', ['History', 'Geçmiş']], ['#/records', 'rec', ['Records', 'Rekorlar']]]],
];
const deskOf = (g) => Object.keys(CASE_OF).find((k) => CASE_OF[k] === g.id);
const DESK = ['etf-mm', 'options-mm', 'futures-basis', 'prediction-mm'];
const CASE_OF = { 'etf-mm': 'etf-case', 'options-mm': 'options-case', 'futures-basis': 'futures-case', 'prediction-mm': 'prediction-case' };
const hubOf = (g) => (g.mod === 'market' ? '#/market-games' : '#/trainers');
const active = (hs) => { const m = hs.match(/^#\/g\/([^/?]+)/); if (m) { const g = GAMES.find((x) => x.id === m[1]); return g ? hubOf(g) : ''; } if (hs.startsWith('#/learn')) return '#/courses'; if (hs.startsWith('#/interview')) return '#/assessments'; if (hs.startsWith('#/dashboard')) return '#/'; if (/^#\/(skills|mastery)/.test(hs)) return '#/analytics'; if (hs.startsWith('#/custom')) return '#/daily'; return hs.split('?')[0].replace(/^(#\/[a-z-]+)\/.*/, '$1'); };
const langBtn = (c = '') => h('button.st-lang' + c, { onclick: () => { X.setLang(S.lang === 'tr' ? 'en' : 'tr'); X.render(); }, title: L('Türkçe', 'English'), 'aria-label': L('Türkçe', 'English') }, S.lang === 'tr' ? 'EN' : 'TR');
export const drawerOpen = () => document.body.classList.contains('sd-open');
export function closeDrawer() { if (!drawerOpen()) return false; document.body.classList.remove('sd-open'); const m = document.querySelector('.shell .main'); if (m) m.inert = false; const b = document.querySelector('.sm-menu'); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus({ preventScroll: true }); } return true; }
function openDrawer() { document.body.classList.add('sd-open'); const m = document.querySelector('.shell .main'); if (m) m.inert = true; const b = document.querySelector('.sm-menu'); if (b) b.setAttribute('aria-expanded', 'true'); setTimeout(() => document.querySelector('.side a.si.on, .side a.si')?.focus({ preventScroll: true }), 30); }
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawerOpen()) { e.stopPropagation(); closeDrawer(); } }, true);

export function simpleBar() {
  document.body.classList.remove('sd-open'); document.body.classList.toggle('sc', !!store.get('side.collapsed', false));
  const cur = active(location.hash || '#/'); const mis = store.get('mistakes', []).filter((x) => !x.mastered).length;
  const item = ([href, icon, t], cls = '') => h('a.si' + (href === cur ? '.on' : '') + cls, { href, title: LL(t), 'aria-current': href === cur ? 'page' : null, onclick: () => { document.body.classList.remove('sd-open'); for (const k in HUB) HUB[k].y = 0; if (location.hash === href || (!location.hash && href === '#/')) X.render(); } }, ic(icon), h('span.sl', LL(t)), href === '#/mistakes' && mis ? h('b.sn', String(mis)) : null);
  const logo = () => h('a.st-logo', { href: '#/' }, h('img', { src: document.querySelector('link[rel=icon]')?.href || '', alt: '' }), h('span', 'Trader Math Games'));
  return h('div.sbar',
    h('header.sm-top', h('button.sm-menu', { 'aria-label': L('Menu', 'Menü'), 'aria-expanded': 'false', onclick: () => (drawerOpen() ? closeDrawer() : openDrawer()) }, h('i'), h('i'), h('i')), logo(), langBtn()),
    h('nav.side', { 'aria-label': L('Main menu', 'Ana menü') },
      h('div.side-h', logo(), h('button.side-c', { 'aria-label': L('Collapse or expand the menu', 'Menüyü daralt ya da genişlet'), title: L('Collapse / expand', 'Daralt / genişlet'), onclick: () => { if (drawerOpen()) return closeDrawer(); const v = !store.get('side.collapsed', false); store.set('side.collapsed', v); document.body.classList.toggle('sc', v); } }, ic('side'))),
      h('div.side-b', NAV.map(([t, items]) => h('div.sg', t ? h('div.sgt', LL(t)) : null, items.map((x) => item(x))))),
      h('div.side-f', h('button.si', { title: L('AI coach', 'AI koç'), onclick: () => { document.body.classList.remove('sd-open'); const m = document.querySelector('.shell .main'); if (m) m.inert = false; X.openAi('coach'); } }, ic('ai'), h('span.sl', L('AI coach', 'AI koç'))), item(['#/settings', 'set', ['Settings', 'Ayarlar']]), langBtn('.side-l'))),
    h('div.side-x', { onclick: closeDrawer }));
}

// ---------- shared pieces ----------
const lastPlayed = (g) => history(g.id).at(-1)?.t || 0;
const head = (title, lead, { crumb, right } = {}) => h('header.ph', h('div.ph-l', crumb ? h('a.crumb', { href: crumb[0] }, '← ' + LL(crumb[1])) : null, h('h1.st-h1', title), lead ? h('p.st-lead', lead) : null), right ? h('div.ph-r', right) : null);
const markBtn = (id, cls = '') => { const b = h('button.bmk' + cls, { onclick: (e) => { e.preventDefault(); e.stopPropagation(); favs.toggle(id); paint(); } }, ic('mark')); const paint = () => { const on = favs.has(id); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.title = on ? L('Remove bookmark', 'Yer imini kaldır') : L('Bookmark', 'Yer imi ekle'); b.setAttribute('aria-label', b.title); }; paint(); return b; };
const HUB = {}; // per-hub view state, kept while the app is open so that Back returns to the same place
function gcard(g, hub) { const hst = history(g.id); const b = hst.length ? X.bestOf(g, hst) : null;
  return h('a.st-card', { href: '#/g/' + g.id, onclick: () => { if (hub) HUB[hub].y = window.scrollY; } }, art(g.id), h('div.cb', h('b.ct', LL(g.name)), h('span.st-bl', LL(g.blurb)), h('span.cf', h('span.st-meta', hst.length ? L(`Best ${X.fmtScore(g, b)} · ${hst.length}×`, `En iyi ${X.fmtScore(g, b)} · ${hst.length}×`) : ''), h('span.cgo', L('Start', 'Başla'), ' →')))); }
function linkCard({ id, href, on, t, d, meta, cta }) { return h('a.st-card', { href: href || '#', onclick: on ? (e) => { e.preventDefault(); on(); } : null }, art(id), h('div.cb', h('b.ct', LL(t)), h('span.st-bl', LL(d)), h('span.cf', h('span.st-meta', meta || ''), h('span.cgo', LL(cta || ['Start', 'Başla']), ' →')))); }

// ---------- hubs ----------
const MG = [
  ['making', ['Making markets', 'Fiyat verme'], ['Quote a bid and an ask, get traded with, keep your book under control.', 'Alış ve satış fiyatı ver, işlem al, pozisyonunu kontrol altında tut.'], ['make-market', 'trading-game', 'market-of-cards', 'hedge-sum', 'fruit-market']],
  ['taking', ['Cards and dice', 'Kartlar ve zarlar'], ['Work out the fair value of hidden cards or dice, then buy, sell or pass.', 'Kapalı kart ve zarların adil değerini hesapla, sonra al, sat ya da geç.'], ['card-game', 'deck-cards', 'dice-game', 'dice-cards']],
  ['arb', ['ETFs and order books', 'ETF ve emir defterleri'], ['Spot the mispricing before the other traders do.', 'Yanlış fiyatı diğer oyunculardan önce gör.'], ['etf-arb', 'etf-challenge', 'order-books']],
  ['bets', ['Betting and sizing', 'Bahis ve pozisyon büyüklüğü'], ['Judge the odds, then decide how much an edge is worth.', 'Oranı tart, sonra kenarın ne kadar etmesi gerektiğine karar ver.'], ['prob-betting', 'next-card', 'higher-lower', 'betting-board', 'event-contracts', 'kelly-coin', 'akq-poker', 'abc-bets', 'basketball', 'marble']],
  ['est', ['Estimation', 'Tahmin'], ['Put a range around a number you do not know.', 'Bilmediğin bir sayıya aralık ver.'], ['fermi-est']],
];
const G1 = (id) => GAMES.find((g) => g.id === id);
const marketSecs = () => { const used = new Set(MG.flatMap((x) => x[3])); const rest = GAMES.filter((g) => g.mod === 'market' && !used.has(g.id)); return MG.map(([id, t, d, ids]) => ({ id, t, d, games: ids.map(G1).filter(Boolean).concat(id === 'bets' ? rest : []) })); };
const trainerSecs = () => ['numerical', 'trading', 'prob', 'estimation', 'cognitive'].map((id) => { const m = MODULES.find((x) => x.id === id); return { id, t: m.name, d: m.blurb, games: GAMES.filter((g) => g.mod === id) }; });

function hub(key, title, lead, secs, ph) {
  const st = (HUB[key] = HUB[key] || { cat: '', q: '', fav: false, y: 0 }); const w = h('div.sw');
  const all = secs.reduce((a, s) => a + s.games.length, 0); const list = h('div');
  const search = h('input.st-search', { type: 'search', placeholder: LL(ph), 'aria-label': LL(ph), value: st.q });
  const favB = h('button.rb', { onclick: () => { st.fav = !st.fav; draw(); }, title: L('Bookmarked only', 'Yalnızca yer imleri'), 'aria-label': L('Bookmarked only', 'Yalnızca yer imleri') }, ic('mark'));
  const vb = (v, t) => h('button.vb', { 'data-v': v, title: LL(t), 'aria-label': LL(t), onclick: () => { store.set('hub.view', v); draw(); } }, ic(v)); const views = h('div.vt', vb('grid', ['Grid', 'Izgara']), vb('list', ['List', 'Liste']));
  const chips = h('div.hc', { role: 'group', 'aria-label': L('Categories', 'Kategoriler') }, [['', ['All', 'Tümü'], all], ...secs.map((s) => [s.id, s.t, s.games.length])].map(([id, t, n]) => h('button.hchip', { 'data-c': id, onclick: () => { st.cat = id; draw(); } }, LL(t), h('span', ` [${n}]`))));
  const draw = () => { clear(list); const s = fold(search.value.trim()); st.q = search.value; const v = store.get('hub.view', 'grid'); favB.classList.toggle('on', st.fav); favB.setAttribute('aria-pressed', String(st.fav));
    chips.querySelectorAll('.hchip').forEach((c) => { c.classList.toggle('on', c.dataset.c === st.cat); c.setAttribute('aria-pressed', String(c.dataset.c === st.cat)); }); views.querySelectorAll('.vb').forEach((b) => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', String(b.dataset.v === v)); });
    for (const sec of secs) { if (st.cat && st.cat !== sec.id) continue; const gs = sec.games.filter((g) => (!st.fav || favs.has(g.id)) && (!s || fold(g.name.join(' ') + ' ' + g.id).includes(s))); if (!gs.length) continue;
      list.appendChild(h('section.st-sec', h('h2', LL(sec.t)), h('p.sd', LL(sec.d)), h('div.st-grid' + (v === 'list' ? '.aslist' : ''), gs.map((g) => gcard(g, key))))); }
    if (!list.children.length) list.appendChild(h('p.st-empty', st.fav && !favs.all().length ? L('No bookmarks yet. Open a game and press the bookmark icon to keep it here.', 'Henüz yer imi yok. Bir oyunu açıp yer imi simgesine bas, burada dursun.') : L('No game matches.', 'Eşleşen oyun yok.'))); };
  search.addEventListener('input', draw);
  w.append(head(LL(title), LL(lead)), h('div.tools', h('label.sbx', ic('search'), search), favB, views), chips, list); draw();
  if (st.y) { const y = st.y; st.y = 0; setTimeout(() => window.scrollTo(0, y), 0); }
  return w;
}

// ---------- assessments ----------
const FQ = { sprint: ['8', '80'], numreason: ['6', null], prob: ['15', '12'], est: ['10', '5'] }; // time limit (min) and question count where the format fixes them
const FART = { sprint: 'math-trainer', numreason: 'sequence-trainer', prob: 'prob-trainer', mm: 'trading-game', est: 'fermi-questions', cog: 'response-conflict', elite: 'hubAssess' };
const pills = (a) => h('div.pls', a.map(([i, t]) => h('span.pl2', ic(i), t)));
const fPills = (f) => [FQ[f.id]?.[0] ? ['clock', `${f.id === 'prob' || f.id === 'est' ? L('up to ', 'en çok ') : ''}${FQ[f.id][0]} ${L('min', 'dk')}`] : null, FQ[f.id]?.[1] ? ['assess', `${FQ[f.id][1]} ${L('questions', 'soru')}`] : null, ['layers', `${f.items.length} ${L(f.items.length > 1 ? 'sections' : 'section', 'bölüm')}`]].filter(Boolean);
function assessHub() { const ih = store.get('iv.hist', []); const w = h('div.sw'); const single = ['scale-weights', 'inductive'].map(G1).filter(Boolean);
  w.append(head(L('Assessments', 'Sınavlar'), L('Timed practice tests without hints or pauses. They follow commonly described interview stages and are not any firm\'s official test.', 'İpucu ve duraklatma olmayan süreli deneme sınavları. Sık anlatılan mülakat aşamalarını izler, hiçbir firmanın resmi testi değildir.')),
    h('section.st-sec', h('h2', L('Full tests', 'Tam sınavlar')), h('p.sd', L('One or more sections in a row, scored section by section.', 'Art arda bir ya da birkaç bölüm, her bölüm ayrı puanlanır.')), h('div.st-grid', FORMATS.map((f) => { const n = ih.filter((x) => x.f === f.id).length; return linkCard({ id: FART[f.id], href: '#/assessments/' + f.id, t: f.name, d: f.d, meta: n ? L(`Taken ${n}×`, `${n} kez alındı`) : '' }); }))),
    h('section.st-sec', h('h2', L('Timed cases', 'Süreli vakalar')), h('p.sd', L('Nine screens on one market in 45 minutes, for each desk.', 'Her masa için tek piyasada 45 dakikada dokuz ekran.')), h('div.st-grid', CASES.map((g) => gcard(g)))),
    h('section.st-sec', h('h2', L('Single tests', 'Tek testler')), h('p.sd', L('One question type, a clock on every question.', 'Tek soru tipi, her soruda süre.')), h('div.st-grid', single.map((g) => gcard(g))))); return w; }
function assessPage(f) { const ih = store.get('iv.hist', []).filter((x) => x.f === f.id); const w = h('div.sw'); let order = 'fixed';
  const start = () => { let items = f.items.map((x) => ({ g: x.g, cfg: { ...x.cfg } })); if (order === 'random') items = items.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); startPlaylist({ id: 'iv-' + f.id, name: LL(f.name), items, exam: f.id, back: '#/assessments/' + f.id, opts: { __mode: 'enter', __stats: ['time', 'q'] } }); };
  const names = f.items.map((x) => LL(G1(x.g).name));
  const left = h('section.pc', h('h2', L('Realistic test mode', 'Gerçekçi sınav modu')), h('p.pd', L('The clock starts with the first section and the sections follow each other. Explanations appear only at the end.', 'Süre ilk bölümle başlar, bölümler art arda gelir. Açıklamalar yalnızca sonda görünür.')), pills(fPills(f)),
    h('div.rows', names.map((n, i) => h('div.rw', h('span', L('Section ', 'Bölüm ') + (i + 1)), h('b', n)))), f.items.length > 1 ? h('div.fld', h('div.fl2', L('Section order', 'Bölüm sırası')), segs([['fixed', ['As listed', 'Listedeki gibi']], ['random', ['Random', 'Rastgele']]], order, (v) => { order = v; }, '.soft')) : null, h('button.st-go', { onclick: start }, L('Start test', 'Sınavı başlat')));
  const rows = ih.slice(-8).reverse().map((x) => h('div.rw', h('span', dt(x.t)), h('b', x.res.map((r) => X.fmtScore(G1(r.g), r.score)).join(' · '))));
  const right = h('section.pc', h('h2', L('Statistics', 'İstatistik')), h('div.rw.big', h('span', L('Attempts', 'Deneme')), h('b', String(ih.length))), rows.length ? h('div.rows', rows) : h('div.empt', h('b', L('No attempts yet', 'Henüz deneme yok')), h('p', L('Your section scores appear here after the first test.', 'İlk sınavdan sonra bölüm puanların burada görünür.'))));
  w.append(head(LL(f.name), LL(f.d), { crumb: ['#/assessments', ['ASSESSMENTS', 'SINAVLAR']] }), h('div.two', left, right)); X.setLobby({ start, practice: start }); return w; }

// ---------- courses ----------
const lessonCount = (g) => { try { const ol = g.howto().querySelector('ol'); return ol ? ol.children.length : 0; } catch { return 0; } };
const learnGo = (g, extra) => X.play(g, Object.assign({}, X.defaults(g), store.get('cfg.' + g.id, null)?.cfg || {}, { mode: 'learn' }, extra));
function coursesHub() { const w = h('div.sw'); const c = (id, href, t, d) => linkCard({ id, href, t, d, cta: ['Open', 'Aç'] });
  w.append(head(L('Courses', 'Dersler'), L('Learn the idea first, then drill it in the trainers.', 'Önce fikri öğren, sonra antrenörlerde çalış.')),
    h('section.st-sec', h('h2', L('Desk courses', 'Masa dersleri')), h('p.sd', L('Short lessons with a formula, a live simulator and a quick check.', 'Formül, canlı simülatör ve hızlı kontrol içeren kısa dersler.')), h('div.st-grid', DESK.map(G1).map((g) => { const n = lessonCount(g); const d = store.get('lessons.' + g.id, []).length; return linkCard({ id: g.id, on: () => learnGo(g), t: g.name, d: g.blurb, meta: n ? L(`${d}/${n} lessons`, `${d}/${n} ders`) : '', cta: d ? ['Continue', 'Devam et'] : ['Start', 'Başla'] }); }))),
    h('section.st-sec', h('h2', L('Reference', 'Başvuru')), h('p.sd', L('Look something up, or read before you play.', 'Bir şeye bak ya da oynamadan önce oku.')), h('div.st-grid',
      c('shortcut', '#/learn/shortcuts', ['Mental math shortcuts', 'Zihinden matematik kısayolları'], ['Rules for squares, products, fractions and divisibility, with worked examples.', 'Kareler, çarpımlar, kesirler ve bölünebilme kuralları, çözümlü örneklerle.']),
      c('formula', '#/learn/formulas', ['Formula library', 'Formül kütüphanesi'], ['Probability, statistics, options and futures formulas with an explanation of each term.', 'Olasılık, istatistik, opsiyon ve vadeli formülleri, her terimin açıklamasıyla.']),
      c('knight', '#/learn/strategies', ['Strategies', 'Stratejiler'], ['How to play each game well: what to compute first and the usual traps.', 'Her oyunu iyi oynamanın yolu: önce ne hesaplanır, sık düşülen tuzaklar.']),
      c('play', '#/learn/tutorials', ['Interactive tutorials', 'Etkileşimli eğitimler'], ['A guided first round for each game.', 'Her oyun için adım adım bir ilk tur.']),
      c('rules', '#/learn/rules', ['Rulebooks', 'Kural kitapları'], ['The complete rules and scoring of every game.', 'Her oyunun tam kuralları ve puanlaması.'])))); return w; }

// ---------- dashboard ----------
function dashHome() { const w = h('div.sw'); const DAY = 86400000; const now = Date.now(); let d1 = 0, d7 = 0, tot = 0; for (const g of GAMES) for (const r of history(g.id)) { tot++; if (now - r.t < 7 * DAY) d7++; if (new Date(r.t).toDateString() === new Date().toDateString()) d1++; }
  const mis = store.get('mistakes', []).filter((x) => !x.mastered).length; const res = GAMES.map((g) => ({ g, r: store.get('resume.' + g.id, null) })).filter((x) => x.r).sort((a, b) => b.r.t - a.r.t).slice(0, 3);
  const recent = GAMES.filter(lastPlayed).sort((a, b) => lastPlayed(b) - lastPlayed(a)).slice(0, 3); const marks = favs.all().map(G1).filter(Boolean).slice(0, 6);
  const leftT = (r) => { if (r.sessLeft > 0) { const q = Math.ceil(r.sessLeft / 1000); return ' · ' + Math.floor(q / 60) + ':' + String(q % 60).padStart(2, '0'); } const m = +r.cfg.min; if (!m) return ''; const s = Math.max(0, Math.ceil((m * 60000 - (r.el || 0)) / 1000)); return ' · ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  w.appendChild(head(L('Dashboard', 'Kontrol paneli'), L('Pick up where you left off, or choose what to practise.', 'Kaldığın yerden devam et ya da ne çalışacağını seç.')));
  if (res.length) w.appendChild(h('section.st-sec', h('h2', L('Continue', 'Devam et')), h('div.st-row', res.map(({ g, r }) => h('button.st-cont', { onclick: () => X.resume(g) }, h('b', LL(g.name)), h('span', (g.caseDef ? L('Screen ', 'Ekran ') : L('Question ', 'Soru ')) + r.k + leftT(r)), h('i', L('Continue', 'Devam') + ' →'))))));
  const big = (id, href, k, t, d, n) => h('a.bigc', { href }, art(id), h('div.cb', h('span.ey', LL(k)), h('b.ct', LL(t)), h('span.st-bl', LL(d)), h('span.cf', h('span.st-meta', n), h('span.pill', L('Open', 'Aç')))));
  w.appendChild(h('div.bigs', big('hubMarket', '#/market-games', ['Trade', 'İşlem yap'], ['Market Games', 'Piyasa Oyunları'], ['Quote, take and size positions against a clock.', 'Süreye karşı fiyat ver, işlem al, pozisyon büyüklüğünü ayarla.'], L(`${GAMES.filter((g) => g.mod === 'market').length} games`, `${GAMES.filter((g) => g.mod === 'market').length} oyun`)),
    big('hubTrainers', '#/trainers', ['Build your reflexes', 'Reflekslerini geliştir'], ['Trainers', 'Antrenörler'], ['Mental math, probability, desk skills and cognitive drills.', 'Zihinden matematik, olasılık, masa becerileri ve bilişsel çalışmalar.'], L(`${GAMES.filter((g) => g.mod !== 'market').length} trainers`, `${GAMES.filter((g) => g.mod !== 'market').length} antrenör`)),
    big('hubAssess', '#/assessments', ['Test yourself', 'Kendini sına'], ['Assessments', 'Sınavlar'], ['Strict timed tests, no hints.', 'Katı süreli sınavlar, ipucu yok.'], L(`${FORMATS.length + 6} tests`, `${FORMATS.length + 6} sınav`))));
  w.appendChild(h('section.pc.strip', [[d1, ['Sessions today', 'Bugünkü oturum']], [d7, ['Last 7 days', 'Son 7 gün']], [tot, ['All sessions', 'Tüm oturumlar']]].map(([n, t]) => h('div.sx', h('b', String(n)), h('span', LL(t)))), h('a.sx', { href: '#/mistakes' }, h('b', String(mis)), h('span', L('Open mistakes →', 'Açık hatalar →')))));
  if (recent.length) w.appendChild(h('section.st-sec', h('h2', L('Recently played', 'Son oynananlar')), h('div.st-grid', recent.map((g) => gcard(g)))));
  if (marks.length) w.appendChild(h('section.st-sec', h('h2', L('Bookmarks', 'Yer imleri')), h('div.st-grid', marks.map((g) => gcard(g)))));
  w.appendChild(h('p.st-more', h('a', { href: '#/dashboard' }, L('Detailed training dashboard →', 'Ayrıntılı antrenman paneli →')))); return w; }

// ---------- controls ----------
function segs(opts, val, on, cls = '') { const el = h('div.sgm' + cls, { role: 'radiogroup' }); const draw = () => { clear(el); for (const [v, t] of opts) el.appendChild(h('button.st-lv' + (v === val ? '.on' : ''), { role: 'radio', 'aria-checked': String(v === val), onclick: () => { val = v; draw(); on(v); } }, LL(t))); }; draw(); return el; }
const shown = (s, v) => (s.t === 'bool' ? (v ? L('On', 'Açık') : L('Off', 'Kapalı')) : s.t === 'seg' ? LL(s.o.find((o) => o.v === v)?.l || [String(v), String(v)]) : s.t === 'multi' ? (v || []).map((x) => LL(s.o.find((o) => o.v === x)?.l || [x, x])).join(', ') : String(v) + (s.unit ? ' ' + LL(s.unit) : ''));
function control(s, cfg, onCh, redraw) { const lab = LL(s.l);
  if (s.t === 'bool') return h('label.ckb', h('input', { type: 'checkbox', checked: !!cfg[s.k], onchange: (e) => { cfg[s.k] = e.target.checked; onCh(); redraw(); } }), h('span', lab));
  if (s.t === 'seg') return h('div.fld', h('div.fl2', lab), segs(s.o.map((o) => [o.v, o.l]), cfg[s.k], (v) => { cfg[s.k] = v; onCh(); redraw(); }, '.soft' + (s.o.length > 4 || s.o.some((o) => LL(o.l).length > 16) ? '.wrapit' : '')));
  if (s.t === 'multi') return h('div.fld', h('div.fl2', lab), h('div.mch', s.o.map((o) => { const on = (cfg[s.k] || []).includes(o.v); return h('button.hchip' + (on ? '.on' : ''), { 'aria-pressed': String(on), onclick: () => { let a = (cfg[s.k] || []).slice(); if (on) { if (a.length > 1) a = a.filter((x) => x !== o.v); } else a.push(o.v); cfg[s.k] = a; onCh(); redraw(); } }, LL(o.l)); })));
  const u = s.unit ? ' ' + LL(s.unit) : ''; const step = s.step || 1; const clampV = (v) => (isFinite(v) ? Math.max(s.min, Math.min(s.max, v)) : s.def);
  if (s.max - s.min > 2000 * step) return h('div.fld.rowf', h('div.fl2', lab), h('input.inp', { type: 'number', min: s.min, max: s.max, step, value: cfg[s.k], 'aria-label': lab, onchange: (e) => { cfg[s.k] = clampV(+e.target.value); e.target.value = cfg[s.k]; onCh(); } }));
  const out = h('b.mono', String(cfg[s.k]) + u); const rg = h('input.rng', { type: 'range', min: s.min, max: s.max, step, 'aria-label': lab }); rg.value = cfg[s.k]; const fill = () => rg.style.setProperty('--p', (100 * (rg.value - s.min)) / (s.max - s.min) + '%'); fill();
  rg.addEventListener('input', () => { cfg[s.k] = +rg.value; out.textContent = rg.value + u; fill(); }); rg.addEventListener('change', () => { onCh(); if (S_DEP.has(s.k)) redraw(); });
  return h('div.fld', h('div.fl2.sbt', h('span', lab), out), rg, h('div.mm2', h('span', s.min + u), h('span', s.max + u))); }
const S_DEP = new Set(['mode']);
const dt = (t) => new Date(t).toLocaleString(S.lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// ---------- statistics card ----------
function chart(g, rows, mode) { let pts = rows.map((r) => ({ v: r.score, t: r.t })); if (mode === 'day') { const m = new Map(); for (const p of pts) { const k = new Date(p.t).toDateString(); if (!m.has(k)) m.set(k, []); m.get(k).push(p); } pts = [...m.values()].map((a) => ({ v: a.reduce((s, p) => s + p.v, 0) / a.length, t: a[0].t })); } pts = pts.slice(-20);
  const W = 640, H = 220, l = 58, r = 14, t = 16, b = 28; const vs = pts.map((p) => p.v); let lo = Math.min(0, ...vs), hi = Math.max(0, ...vs); if (hi === lo) hi = lo + 1; const raw = (hi - lo) / 4; const mag = 10 ** Math.floor(Math.log10(raw)); const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw); lo = Math.floor(lo / step + 1e-9) * step; hi = Math.ceil(hi / step - 1e-9) * step;
  const x = (i) => (pts.length === 1 ? (l + W - r) / 2 : l + ((W - r - l) * i) / (pts.length - 1)), y = (v) => H - b - ((H - b - t) * (v - lo)) / (hi - lo); const avg = vs.reduce((a, c) => a + c, 0) / vs.length; const f = (v) => fmt(v, step < 1 ? 2 : step % 1 ? 1 : 0, { trim: true }); let s = '';
  for (let v = lo; v <= hi + step / 2; v += step) { const z = Math.abs(v) < step / 1e6; s += `<line x1="${l}" x2="${W - r}" y1="${y(v)}" y2="${y(v)}" class="${z ? 'z' : 'g'}"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${f(z ? 0 : v)}</text>`; }
  s += `<line x1="${l}" x2="${W - r}" y1="${y(avg)}" y2="${y(avg)}" class="av"/><polyline points="${pts.map((p, i) => x(i) + ',' + y(p.v)).join(' ')}"/>` + pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="4.500"><title>${dt(p.t)} · ${String(X.fmtScore(g, p.v)).replace(/[<&]/g, '')}</title></circle>`).join('');
  const d = (q) => new Date(q).toLocaleDateString(S.lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'short' }); s += `<text x="${pts.length === 1 ? x(0) : l}" y="${H - 6}" text-anchor="${pts.length === 1 ? 'middle' : 'start'}">${d(pts[0].t)}</text>` + (pts.length > 1 ? `<text x="${W - r}" y="${H - 6}" text-anchor="end">${d(pts.at(-1).t)}</text>` : '');
  return h('div.stc', { 'data-nomath': '1', role: 'img', 'aria-label': L(`Score chart, ${pts.length} points, average ${f(avg)}`, `Puan grafiği, ${pts.length} nokta, ortalama ${f(avg)}`), html: `<svg viewBox="0 0 ${W} ${H}">${s}</svg>` }); }
function statCard(g, rows, name) { const box = h('section.pc.stx'); let mode = 'sess'; const vals = rows.map((r) => r.score).filter(Number.isFinite); const ok = rows.filter((r) => Number.isFinite(r.score)); const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  const cell = (t, v) => h('div', h('span', t), h('b', v)); const ch = h('div'); const draw = () => { clear(ch); ch.appendChild(chart(g, ok, mode)); };
  box.append(h('h2', L('Statistics', 'İstatistik')), h('div.st1', h('div.bst', h('span', L('Your best result', 'En iyi sonucun')), h('b', X.fmtScore(g, X.bestOf(g, rows))), h('i', LL(g.scoreLabel || ['Score', 'Puan']))), h('div.cells', cell(L('Latest', 'Son'), X.fmtScore(g, vals.at(-1))), cell(L('Average', 'Ortalama'), X.fmtScore(g, avg)), cell(L('Sessions', 'Oturum'), String(rows.length)))));
  if (vals.length) { box.append(h('div.ctop', h('span.avk', L('dashed line: average', 'kesikli çizgi: ortalama')), segs([['sess', ['Last sessions', 'Son oturumlar']], ['day', ['By day', 'Günlük']]], mode, (v) => { mode = v; draw(); }, '.soft.sm2')), ch); draw(); }
  else box.appendChild(h('div.empt', h('b', name ? L(`No sessions on ${name} yet`, `${name} seviyesinde henüz oturum yok`) : L('No sessions yet', 'Henüz oturum yok')), h('p', L('Your first session starts the chart.', 'İlk oturumun grafiği başlatır.')), h('div.ln')));
  return box; }
function bestCard(g, rows) { const top = rows.filter((r) => Number.isFinite(r.score)).slice().sort((a, b) => (g.lowerBetter ? a.score - b.score : b.score - a.score)).slice(0, 6); if (top.length < 2) return null;
  return h('section.pc', h('h2', L('Your best sessions', 'En iyi oturumların')), h('div.lb', top.map((r, i) => h('div.rw', h('span', h('i.rk' + (i < 3 ? '.hi' : ''), String(i + 1)), dt(r.t)), h('b', X.fmtScore(g, r.score))))), h('p.sm3', L('Stored only on this device.', 'Yalnızca bu cihazda saklanır.'))); }
function lastCard(g) { const r = history(g.id).at(-1); if (!r) return null; const c = []; if (Number.isFinite(r.score)) c.push([LL(g.scoreLabel || ['Score', 'Puan']), X.fmtScore(g, r.score)]); if (Number.isFinite(r.acc)) c.push([L('Accuracy', 'İsabet'), Math.round(r.acc * 100) + '%']); if (r.rt > 0) c.push([L('Median time', 'Medyan süre'), fmt(r.rt / 1000, 1) + (S.lang === 'tr' ? ' sn' : ' s')]); if (r.dur > 0) c.push([L('Duration', 'Süre'), durTxt(r.dur)]);
  const mis = store.get('mistakes', []).filter((x) => x.g === g.id && !x.mastered).length; return h('section.pc', h('div.pct', h('h2', L('Last session', 'Son oturum')), mis ? h('a.pill', { href: '#/mistakes?g=' + g.id }, L(`View mistakes (${mis})`, `Hataları gör (${mis})`)) : null), h('div.cells.l4', c.map(([t, v]) => h('div', h('span', t), h('b', v))))); }

// ---------- desk trainers: three doors (drills, case, lessons) ----------
function deskPage(g) { const n = lessonCount(g), d = store.get('lessons.' + g.id, []).length; const w = h('div.sw'); const go = (s) => X.go('#/g/' + g.id + '?s=' + s);
  const c = (cls, pic, pl, ey, t, txt, cta, on, pri, extra) => h('section.dk' + cls, art(pic), h('div.dkp', pills(pl)), h('div.cb', h('span.ey', ey), h('b.ct', t, extra || null), h('span.st-bl', txt), h('div.dkb', h('button.pbtn' + (pri ? '.pri2' : ''), { onclick: on }, cta))));
  w.append(head(LL(g.name), LL(g.blurb), { crumb: ['#/trainers', ['TRAINERS', 'ANTRENÖRLER']], right: markBtn(g.id) }), h('div.dks',
    c('', 'prob-trainer', [['bolt', L('instant feedback', 'anında geri bildirim')]], L('Build your reflexes', 'Reflekslerini geliştir'), L('Quick drills', 'Hızlı alıştırmalar'), L('Short numeric questions on every topic, each with a worked answer.', 'Her konuda kısa sayısal sorular, her biri çözümüyle.'), L('Start drilling', 'Alıştırmaya başla'), () => go('drill')),
    c('', g.id, [['layers', L('9 screens', '9 ekran')], ['clock', L('45 min', '45 dk')]], L('Test yourself', 'Kendini sına'), L('The case', 'Vaka'), L('Nine screens on one market, one clock, a worked solution after every screen. New numbers each time.', 'Tek piyasada dokuz ekran, tek süre, her ekrandan sonra çözüm. Her seferinde yeni sayılar.'), L('Open the case', 'Vakayı aç'), () => X.go('#/g/' + CASE_OF[g.id]), true),
    c('.wide', 'book', [['set', L('live simulators', 'canlı simülatörler')], ['assess', L('quick checks', 'hızlı kontroller')], ['ai', L('interview tips', 'mülakat ipuçları')]], L('Learn the concepts', 'Kavramları öğren'), L('Lessons', 'Dersler'), L('Short lessons from the basics to the case, each with a formula and an example.', 'Temelden vakaya kısa dersler, her birinde formül ve örnek.'), d ? L('Continue learning', 'Öğrenmeye devam et') : L('Start learning', 'Öğrenmeye başla'), () => learnGo(g), true, n ? h('span.cnt2', `${d}/${n}`) : null)));
  X.setLobby({ start: () => go('drill'), practice: () => learnGo(g) }); return w; }

// ---------- game page ----------
export function simpleGame(g, q = {}) {
  const desk = DESK.includes(g.id); if (desk && !['drill', 'case'].includes(q.s)) return deskPage(g);
  const saved = store.get('cfg.' + g.id, null); let preset = g.presets ? saved?.preset || g.defaultPreset || 'medium' : null; if (g.presets && preset !== 'custom' && !g.presets[preset]) preset = g.presets[g.defaultPreset] ? g.defaultPreset : 'medium';
  const cfg = Object.assign({}, X.defaults(g), saved?.cfg || {}); if (preset && preset !== 'custom') Object.assign(cfg, g.presets[preset]); if (desk) cfg.mode = q.s;
  const persist = () => store.set('cfg.' + g.id, { preset, cfg }); const w = h('div.sw.st-game'); const box = h('section.pc.sgc'), right = h('div.rcol');
  const isM = g.mod === 'market'; const word = desk ? (q.s === 'case' ? L('Start the case', 'Vakaya başla') : L('Start drill', 'Alıştırmaya başla')) : g.caseDef ? L('Start the case', 'Vakaya başla') : isM ? L('Start game', 'Oyunu başlat') : L('Start session', 'Oturumu başlat');
  const cd = g.caseDef; const start = () => X.play(g, Object.assign({}, cfg, { preset })); const practice = () => X.play(g, Object.assign({}, cfg, { preset: 'practice' }), { mode: 'practice' }); const PN = (p) => LL(X.PRESET_L[p] || ['Custom', 'Özel']);
  let advOpen = false;
  const draw = () => { clear(box); const vis = (g.settings || []).filter((s) => (!s.show || s.show(cfg)) && !(desk && s.k === 'mode')); const locked = preset && preset !== 'custom'; const pk = locked ? g.presets[preset] : {}; const rs = store.get('resume.' + g.id, null);
    box.appendChild(h('div.pct', h('h2', L('Settings', 'Ayarlar')), markBtn(g.id)));
    if (rs) box.appendChild(h('div.rsm', h('div', h('b', L('Unfinished session', 'Yarım kalan oturum')), h('span', (cd ? L('Screen ', 'Ekran ') : L('Question ', 'Soru ')) + rs.k + ' · ' + dt(rs.t))), h('button.pbtn.pri2.st-res', { onclick: () => X.resume(g) }, L('Continue', 'Devam et'))));
    if (g.presets) box.appendChild(h('div.fld', h('div.fl2', cd ? L('Length', 'Uzunluk') : L('Difficulty', 'Zorluk')), segs([...Object.keys(g.presets), 'custom'].map((p) => [p, X.PRESET_L[p] || ['Custom', 'Özel']]), preset, (p) => { preset = p; if (p !== 'custom') Object.assign(cfg, g.presets[p]); persist(); draw(); side(); }, '.st-levels')));
    const adv = [];
    if (locked) { box.appendChild(h('div.rows', vis.filter((s) => s.k in pk).map((s) => h('div.rw', h('span', LL(s.l)), h('b', shown(s, cfg[s.k])))))); box.appendChild(h('p.sm3', L(cd ? 'Set by the chosen length. Pick Custom to change them.' : `Set by ${PN(preset)}. Pick Custom to change them.`, cd ? `Seçilen uzunluk belirler. Değiştirmek için Özel'i seç.` : `${PN(preset)} seviyesi belirler. Değiştirmek için Özel'i seç.`))); adv.push(...vis.filter((s) => !(s.k in pk))); }
    else if (g.presets) for (const s of vis) box.appendChild(control(s, cfg, persist, draw)); else { const main = vis.filter((s, i) => i < 3); for (const s of main) box.appendChild(control(s, cfg, persist, draw)); adv.push(...vis.slice(3)); }
    if (adv.length) { const d = h('details.adv', { open: advOpen, ontoggle: (e) => { advOpen = e.target.open; } }, h('summary', L('Advanced settings', 'Gelişmiş ayarlar')), adv.map((s) => control(s, cfg, persist, draw))); box.appendChild(d); }
    box.appendChild(h('button.st-go', { onclick: start }, ic('play'), rs ? L('Start a new session', 'Yeni oturum başlat') : word)); box.appendChild(h('button.st-prac', { onclick: practice }, L('Practise without recording the score', 'Puanı kaydetmeden çalış'))); };
  const side = () => { clear(right); const all = history(g.id).filter((r) => r.ck !== 'exam'); const pn = preset && X.PRESET_L[preset]; const rows = !preset ? all : all.filter((r) => r.ck === preset || (r.ck === 'adaptive' && (pn ? pn.includes(r.tag) : ['Custom', 'Özel'].includes(r.tag)))); for (const c of [lastCard(g), statCard(g, rows, preset ? PN(preset) : null), bestCard(g, rows)]) if (c) right.appendChild(c); };
  draw(); side(); let how = null; try { how = g.howto ? g.howto() : null; } catch {}
  const howEl = how ? h('details.st-how', { open: true, id: 'how' }, h('summary', L('How to play', 'Nasıl oynanır')), h('div.howto', how)) : null;
  const lead = LL(g.blurb); const cut = lead.search(/[.:!?](\s|$)/); const leadEl = cut > 0 && cut < 110 ? [h('b', lead.slice(0, cut + 1)), lead.slice(cut + 1)] : lead;
  const crumb = desk ? ['#/g/' + g.id, [g.name[0].toUpperCase(), g.name[1].toLocaleUpperCase('tr-TR')]] : cd ? ['#/g/' + deskOf(g), G1(deskOf(g)).name.map((x, i) => x.toLocaleUpperCase(i ? 'tr-TR' : 'en-US'))] : isM ? ['#/market-games', ['MARKET GAMES', 'PİYASA OYUNLARI']] : ['#/trainers', ['TRAINERS', 'ANTRENÖRLER']];
  w.append(head(desk ? (q.s === 'case' ? L('The case', 'Vaka') : L('Quick drills', 'Hızlı alıştırmalar')) : LL(g.name), leadEl, { crumb, right: howEl ? h('button.pill.howb', { onclick: () => { howEl.open = true; howEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, L('How to play', 'Nasıl oynanır') + ' ↓') : null }), h('div.two', box, right));
  if (cd) w.appendChild(h('section.pc.onesc', h('h2', L('Practise one screen type', 'Tek ekran türü çalış')), h('p.pd', L('Five screens of the same kind in a row, new numbers each time, no clock.', 'Aynı türden art arda beş ekran, her seferinde yeni sayılar, süre yok.')),
    h('div.osl', cd.screens.map((s) => h('button.osb', { 'data-scr': s.id, onclick: () => X.play(g, Object.assign({}, X.defaults(g), { len: 'one', scr: s.id, n: 5, sess: 0, preset: 'single' })) }, h('span', LL(s.t)), h('i', { 'aria-hidden': 'true' }, '→'))))));
  if (howEl) w.appendChild(howEl);
  w.appendChild(h('p.st-more', h('a', { href: '#/g/' + g.id + '?full=1' }, L('Complete rules, strategy, tutorial and analysis →', 'Tam kurallar, strateji, eğitim ve analiz →'))));
  X.setLobby({ start, practice }); return w;
}

// ---------- routes that exist only in this interface; anything else falls through to the shared pages ----------
export function simpleRoute(path, q, g) {
  if (path === '#/' || path === '#') return dashHome();
  if (path === '#/market-games') return hub('market', ['Market Games', 'Piyasa Oyunları'], ['Interview-style trading games: price, quote, take and size positions.', 'Mülakat tarzı trading oyunları: fiyatla, kotasyon ver, işlem al, pozisyonu ayarla.'], marketSecs(), ['Search market games', 'Piyasa oyunu ara']);
  if (path === '#/trainers') return hub('trainers', ['Trainers', 'Antrenörler'], ['Short, repeatable drills for the skills that interview tests measure.', 'Mülakat testlerinin ölçtüğü beceriler için kısa, tekrarlanabilir çalışmalar.'], trainerSecs(), ['Search trainers', 'Antrenör ara']);
  if (path === '#/assessments' || path === '#/interview') return assessHub();
  const m = path.match(/^#\/assessments\/(\w+)$/); if (m) { const f = FORMATS.find((x) => x.id === m[1]); return f ? assessPage(f) : assessHub(); }
  if (path === '#/courses') return coursesHub();
  if (g && !q.full) return simpleGame(g, q);
  return null;
}
export const lobbyHash = (g, cfg) => '#/g/' + g.id + (simpleOn() && DESK.includes(g.id) && ['drill', 'case'].includes(cfg?.mode) ? '?s=' + cfg.mode : '');
export const classicLink = () => h('p.st-more.sw', h('a', { href: '#/', onclick: (e) => { e.preventDefault(); store.set('ui.simple', false); X.go('#/'); X.render(); } }, L('Switch to the classic interface (terminal style, all tools in one menu)', 'Klasik arayüze geç (terminal tarzı, tüm araçlar tek menüde)')));

// ---------- 3-2-1 before a round; click, tap or any key skips it ----------
export function countdown(stage, g, alive, done) {
  if (store.get('countdown', true) === false) return done(); let n = 3, over = false; const num = h('b', '3'); const el = h('div.cdn', { role: 'status', onclick: () => end() }, h('span', LL(g.name)), num, h('i'), h('small', L('tap to skip', 'atlamak için dokun')));
  const end = () => { if (over) return; over = true; clearInterval(iv); window.removeEventListener('keydown', key, true); el.remove(); if (alive()) done(); };
  const key = (e) => { if (e.ctrlKey || e.altKey || e.metaKey || e.key === 'Escape' || document.querySelector('.dlg')) return; e.preventDefault(); e.stopPropagation(); end(); };
  const iv = setInterval(() => { if (!alive()) { over = true; clearInterval(iv); window.removeEventListener('keydown', key, true); return; } if (--n <= 0) end(); else num.textContent = String(n); }, 800); window.addEventListener('keydown', key, true); stage.appendChild(el); }

// ---------- result page ----------
export function simpleResult(g, cfg, res, stage, { practice, dur, isBest, again }) {
  const has = Number.isFinite(res.score); const prev = history(g.id).slice(0, practice ? undefined : -1).filter((r) => r.ck === (cfg.preset || 'custom')).map((r) => r.score).filter(Number.isFinite); const avg = prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : null; const up = has && avg != null ? (g.lowerBetter ? res.score < avg : res.score > avg) : null;
  let t, d; const cmp = avg != null && has ? L(` Your average on this setting is ${X.fmtScore(g, avg)}.`, ` Bu ayardaki ortalaman ${X.fmtScore(g, avg)}.`) : '';
  if (!has) { t = L('Done.', 'Tamamlandı.'); d = ''; } else if (isBest && !practice && prev.length) { t = L('A new personal best.', 'Yeni kişisel rekor.'); d = L('Your highest result in this game so far.', 'Bu oyundaki en iyi sonucun.') + cmp; }
  else if (up === true) { t = L('Above your average.', 'Ortalamanın üstünde.'); d = L('Keep this pace.', 'Bu tempoyu koru.') + cmp; } else if (up === false && res.score !== avg) { t = L('Below your average.', 'Ortalamanın altında.'); d = L('Look at the misses below, then go again.', 'Aşağıdaki hatalara bak, sonra tekrar dene.') + cmp; }
  else if (Number.isFinite(res.acc)) { t = res.acc >= 0.85 ? L('Accurate round.', 'İsabetli tur.') : res.acc >= 0.6 ? L('A solid start.', 'Sağlam bir başlangıç.') : L('A hard round.', 'Zor bir tur.'); d = res.acc >= 0.85 ? L('Try a harder level next.', 'Sırada daha zor bir seviye dene.') : L('Slow down a little and aim for accuracy first.', 'Biraz yavaşla, önce isabeti hedefle.'); } else { t = L('Round complete.', 'Tur tamamlandı.'); d = cmp.trim(); }
  const best = X.bestOf(g, history(g.id)); const mis = store.get('mistakes', []).filter((x) => x.g === g.id && !x.mastered).length;
  const cells = [[LL(g.scoreLabel || ['Score', 'Puan']), res.scoreText || X.fmtScore(g, res.score), 1]]; if (Number.isFinite(res.acc)) cells.push([L('Accuracy', 'İsabet'), Math.round(res.acc * 100) + '%']); if (res.rt > 0) cells.push([L('Median time', 'Medyan süre'), fmt(res.rt / 1000, 1) + (S.lang === 'tr' ? ' sn' : ' s')]); if (has && best != null) cells.push([L('Your best', 'En iyin'), X.fmtScore(g, best)]); if (cells.length < 4 && dur > 0) cells.push([L('Duration', 'Süre'), durTxt(dur)]);
  stage.appendChild(h('div.rs', h('div.rs-k', practice ? L('Practice complete', 'Pratik tamamlandı') : L('Session complete', 'Oturum tamamlandı')), h('h1.rs-t', t), d ? h('p.rs-d', d) : null, h('div.rs-c', { 'data-nomath': '1' }, cells.slice(0, 4).map(([l, v, m]) => h('div', h(m ? 'b.res-score' : 'b', v), h('span', l)))), res.grade ? h('div.rs-g', res.grade) : null,
    h('div.res-actions', h('button.txtb', { onclick: () => X.go(lobbyHash(g, cfg)) }, L('Change settings', 'Ayarları değiştir')), h('button.pbtn.pri2.again', { onclick: again }, L('Play again', 'Tekrar oyna'))),
    h('p.sm3', practice ? L('Practice: kept in the practice log, not in your statistics.', 'Pratik: pratik kaydında tutulur, istatistiklerine girmez.') : has && !res.noSave ? L('Result saved on this device.', 'Sonuç bu cihaza kaydedildi.') : ''),
    h('div.rs-l', h('a', { href: hubOf(g) }, g.mod === 'market' ? L('All market games', 'Tüm piyasa oyunları') : L('All trainers', 'Tüm antrenörler')), mis ? h('a', { href: '#/mistakes?g=' + g.id }, L(`My mistakes here (${mis})`, `Buradaki hatalarım (${mis})`)) : null, h('button.txtb', { onclick: () => X.openAi('coach') }, L('Ask AI to analyse', 'AI analiz etsin')))));
  if (res.summary) stage.appendChild(h('section.rs-s', h('h2', L('Session details', 'Oturum ayrıntıları')), res.summary));
  if (res.summary2) stage.appendChild(h('details.fold', h('summary', L('Response-time analysis', 'Tepki süresi analizi')), res.summary2));
}
