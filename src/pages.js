// Dashboard, game library, sessions & replay, personal records, mastery tracking, skill map, analytics, command palette.
import { S, L, LL, h, clear, store, history, fmt, btn, seg, favs, table, rtStats, toast, durTxt } from './core.js';
import { mastery, LEVELS, guideOf, tutState } from './academy.js';
import { gameStats, plan, analyticsPage } from './workspace.js';
import { lineChart, barChart, histogram, scatter, rolling } from './charts.js';
import { togglePin, pins, NAV } from './nav.js';
import { dueCards, mistakesDue, SHORTCUT_INDEX, drillDue } from './train.js';
import { LIB_INDEX } from './learn.js';
import { THEMES, useTheme } from './prefs.js';
import { ACTIONS, binding } from './keys.js';

let D; export function initPages(d) { D = d; }
const DAY = 86400000;
const EST_MIN = { 'etf-case': 45, 'options-case': 45, 'futures-case': 45, 'prediction-case': 45, 'betting-board': 15, 'trading-game': 8, 'multitasking': 4, 'futures-basis': 10, 'options-mm': 10, 'etf-mm': 10, 'prediction-mm': 10, 'skyline': 8, 'mystery-figure': 8, 'hidden-rules': 6, 'inductive': 12, 'fermi-questions': 10, 'fermi-est': 8, 'event-contracts': 7, 'higher-lower': 8 };
export const estMin = (g) => EST_MIN[g.id] || 3;
export const REACTION = ['response-conflict', 'hold-fire', 'intercept', 'dial-lock', 'sweet-spot', 'shape-match', 'code-match', 'task-switch'];
const allSessions = () => D.GAMES.flatMap((g) => history(g.id).map((r) => ({ ...r, g })));
const modName = (id) => LL(D.MODULES.find((m) => m.id === id)?.name || [id, id]);
const ago = (t) => { if (!t) return '–'; const d = (Date.now() - t) / DAY; return d < 1 / 24 ? L('now', 'şimdi') : d < 1 ? Math.round(d * 24) + L('h', 's') : Math.round(d) + L('d', 'g'); };
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const lvlTag = (g) => { const M = mastery(g); return h('span.lvl.l' + M.lvl, M.name); };
// fuzzy match: all characters in order, words in TR or EN, plus a few synonyms
const SYN = { mm: 'market making piyasa yapıcı', mental: 'math matematik arithmetic aritmetik', prob: 'probability olasılık', est: 'estimation tahmin fermi', rt: 'reaction tepki', wm: 'working memory bellek hafıza', ev: 'expected value beklenen değer' };
// v1.8: search folds Turkish and English letters (İ/I/ı/i, ş, ğ, ü, ö, ç) and accents, so "bolunebilme" finds "BÖLÜNEBİLME"
export const fold = (t) => String(t).replace(/[İIı]/g, 'i').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ç/g, 'c').replace(/ö/g, 'o').replace(/ü/g, 'u');
export function fuzzy(q, text) { q = fold(q).trim(); if (!q) return 1; text = fold(text); const ex = Object.entries(SYN).filter(([k]) => q === k).map(([, v]) => fold(v)).join(' '); if (ex && ex.split(' ').some((w) => text.includes(w))) return 3;
  if (text.includes(q)) return 4 - Math.min(2, text.indexOf(q) / 20); const ws = q.split(/\s+/); if (ws.every((w) => text.includes(w))) return 2; let i = 0; for (const ch of text) if (ch === q[i]) i++; return i === q.length ? 1 + q.length / text.length : 0; }

// ======================= DASHBOARD =======================
const WIDGETS = {
  continue: [['Continue', 'Devam et'], 4], quick: [['Quick start', 'Hızlı başlat'], 4], today: [['Today', 'Bugün'], 4], next: [['Recommended next', 'Sıradaki öneri'], 4],
  plan: [['Daily training plan', 'Günlük plan'], 4], reviews: [['Reviews due', 'Zamanı gelen tekrarlar'], 4], weak: [['Weakest skills', 'En zayıf beceriler'], 4], strong: [['Strongest skills', 'En güçlü beceriler'], 4],
  mastery: [['Mastery progression', 'Ustalık ilerlemesi'], 4], records: [['Personal records', 'Kişisel rekorlar'], 4], recent: [['Recently played', 'Son oynananlar'], 4], favs: [['Favorites', 'Favoriler'], 4], activity: [['Activity, 60 days', 'Aktivite, 60 gün'], 12],
};
const dashCfg = () => { const d = store.get('dash', null); const def = { order: Object.keys(WIDGETS), hidden: [], size: {} }; if (!d || !Array.isArray(d.order)) return def; for (const k of Object.keys(WIDGETS)) if (!d.order.includes(k)) d.order.push(k); d.hidden = d.hidden || []; d.size = d.size || {}; return d; };
// v1.8: layout editing is an explicit mode (with undo and keyboard move buttons); first use shows a starter plus two alternatives
let DEDIT = false; let DUNDO = [];
const dashSave = (c) => { DUNDO.push(JSON.stringify(dashCfg())); if (DUNDO.length > 20) DUNDO.shift(); store.set('dash', c); D.render(); };
export function dashboard() {
  const cfg = dashCfg(); const fresh = !allSessions().length && !store.get('dash', null); for (const k of Object.keys(WIDGETS)) if (!cfg.order.includes(k)) cfg.order.push(k);
  const wrap = h('div'); const grid = h('div.dash');
  const head = h('div.row', { style: { padding: '10px 14px 0', gap: '10px' } }, h('h1', { style: { margin: 0 } }, L('Training dashboard', 'Antrenman kontrol paneli')), h('span.dimc', new Date().toLocaleDateString(S.lang === 'tr' ? 'tr-TR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })), h('span.sp', { style: { flex: 1 } }),
    cfg.hidden.length ? h('select.inp', { style: { height: '26px', fontSize: '12px' }, onchange: (e) => { const c = dashCfg(); c.hidden = c.hidden.filter((x) => x !== e.target.value); store.set('dash', c); D.render(); } }, h('option', { value: '' }, L('+ Show widget…', '+ Bileşen göster…')), cfg.hidden.map((k) => h('option', { value: k }, LL(WIDGETS[k][0])))) : null,
    DEDIT ? h('span.row', { style: { gap: '6px' } }, btn(L('Undo', 'Geri al'), () => { const u = DUNDO.pop(); if (u) { store.set('dash', JSON.parse(u)); D.render(); } }, 'sm' + (DUNDO.length ? '' : ' dis')), btn(L('Reset layout', 'Düzeni sıfırla'), () => dashSave(null), 'sm'), btn(L('Done', 'Bitti'), () => { DEDIT = false; DUNDO = []; D.render(); }, 'pri sm'))
      : btn(L('Edit layout', 'Düzeni düzenle'), () => { DEDIT = true; D.render(); }, 'sm'));
  const FIRST = ['continue', 'quick', 'next'];
  for (const k of cfg.order) { if (cfg.hidden.includes(k) || !WIDGETS[k]) continue; if (fresh && !DEDIT && !FIRST.includes(k)) continue; const size = cfg.size[k] || WIDGETS[k][1];
    let body; try { body = W[k](); } catch (e) { body = h('pre', String(e)); }
    const mv = (d) => { const c = dashCfg(); const i = c.order.indexOf(k); const j = i + d; if (j < 0 || j >= c.order.length) return; [c.order[i], c.order[j]] = [c.order[j], c.order[i]]; dashSave(c); };
    const box = h('section.wdg.w' + size + (DEDIT ? '.editing' : ''), { draggable: DEDIT ? 'true' : 'false', 'data-k': k },
      h('div.wh2', h('span', LL(WIDGETS[k][0])), h('span.sp'), DEDIT ? [h('button', { title: L('Move earlier', 'Öne al'), 'aria-label': L('Move earlier', 'Öne al'), onclick: () => mv(-1) }, '←'), h('button', { title: L('Move later', 'Sona al'), 'aria-label': L('Move later', 'Sona al'), onclick: () => mv(1) }, '→'), h('button', { title: L('Resize', 'Boyutlandır'), 'aria-label': L('Resize', 'Boyutlandır'), onclick: () => { const c = dashCfg(); const seq = [3, 4, 6, 8, 12]; c.size[k] = seq[(seq.indexOf(size) + 1) % seq.length]; dashSave(c); } }, '⇔'), h('button', { title: L('Hide', 'Gizle'), 'aria-label': L('Hide', 'Gizle'), onclick: () => { const c = dashCfg(); c.hidden.push(k); dashSave(c); } }, '✕')] : null), h('div.wb', body));
    box.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', k); box.classList.add('drag'); }); box.addEventListener('dragend', () => box.classList.remove('drag'));
    box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('over'); }); box.addEventListener('dragleave', () => box.classList.remove('over'));
    box.addEventListener('drop', (e) => { e.preventDefault(); const src = e.dataTransfer.getData('text/plain'); if (!src || src === k) return; const c = dashCfg(); const o = c.order.filter((x) => x !== src); o.splice(o.indexOf(k), 0, src); c.order = o; dashSave(c); });
    grid.appendChild(box); }
  wrap.append(...[head, DEDIT ? h('div.note', { style: { padding: '2px 14px' } }, L('Editing: drag a widget or use ← → to move, ⇔ to resize, ✕ to hide. Undo reverts the last change.', 'Düzenleme: bileşeni sürükle ya da ← → ile taşı, boyut için ⇔, gizlemek için ✕. Geri al son değişikliği geri alır.')) : fresh ? h('div.note', { style: { padding: '2px 14px' } }, L('More widgets (plan, reviews, skills, records) appear after your first sessions.', 'Diğer bileşenler (plan, tekrarlar, beceriler, rekorlar) ilk oturumlarından sonra görünür.')) : null, grid].filter(Boolean));
  return wrap;
}
const li = (name, val, on) => h('div.li', { onclick: on, tabIndex: 0, onkeydown: (e) => { if (e.key === 'Enter') on(); } }, h('span.nm', name), val != null ? h('span.v', val) : null);
const W = {
  continue() { const rs = D.GAMES.map((g) => ({ g, r: store.get('resume.' + g.id, null) })).filter((x) => x.r).sort((a, b) => b.r.t - a.r.t);
    const last = allSessions().sort((a, b) => b.t - a.t)[0];
    // v1.8: resume, fresh start and "last preset" are three separate, labelled actions
    const left = (r) => { const m = +r.cfg.min; if (!m) return ''; const ms = Math.max(0, m * 60000 - (r.el || 0)); const sec = Math.ceil(ms / 1000); return ' · ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') + L(' left', ' kaldı'); };
    if (rs.length) return h('div', rs.slice(0, 3).map((x) => h('div.resume-row', h('div', h('b', LL(x.g.name)), h('div.dimc', L('Question ', 'Soru ') + x.r.k + (x.r.cfg.n ? '/' + x.r.cfg.n : '') + left(x.r) + ' · ' + ago(x.r.t))),
      h('div.row', { style: { gap: '6px' } }, h('button.btn.pri.sm', { onclick: () => D.resume(x.g) }, L('Continue ▶', 'Devam et ▶')), h('button.btn.sm', { onclick: () => { store.set('resume.' + x.g.id, null); D.play(x.g, D.cfgOf(x.g)); } }, L('New round', 'Yeni tur'))))));
    if (last) return h('div', h('div.note', L('No unfinished session.', 'Yarım kalan oturum yok.')), h('div.row', { style: { marginTop: '6px', gap: '6px' } }, h('button.btn.pri.sm', { onclick: () => D.play(last.g, D.cfgOf(last.g)) }, L('Start with last settings: ', 'Son ayarla başla: ') + LL(last.g.name) + ' ▶'), h('button.btn.sm', { onclick: () => D.go('#/g/' + last.g.id) }, L('Lobby', 'Lobi'))));
    const p = plan(10)[0]; return h('div', h('div.note', L('Nothing played yet. A good first exercise:', 'Henüz oynanmadı. İyi bir ilk alıştırma:')), p ? h('div.row', { style: { marginTop: '6px', gap: '6px' } }, h('button.btn.pri.sm', { onclick: () => D.play(p.g, D.cfgOf(p.g)) }, LL(p.g.name) + ' ▶')) : null); },
  quick() { const m0 = store.get('quick.min', 15); return h('div', h('div.note', L('A session built from declining skills, mistakes, due reviews and unplayed games, played back to back.', 'Düşen becerilerden, hatalardan, zamanı gelen tekrarlardan ve oynanmamış oyunlardan oluşan, arka arkaya oynanan bir seans.')),
    h('div.qs', { style: { marginTop: '6px' }, role: 'radiogroup', 'aria-label': L('Duration', 'Süre') }, [5, 10, 15, 20, 30, 60].map((m) => h('button.btn.sm' + (m === m0 ? '.sel' : ''), { role: 'radio', 'aria-checked': String(m === m0), onclick: () => { store.set('quick.min', m); D.render(); } }, m + L(' min', ' dk')))),
    h('div', { style: { marginTop: '8px' } }, h('button.btn.pri.sm', { onclick: () => runPlan(m0) }, L(`Start ${m0}-minute session ▶`, `${m0} dakikalık seansı başlat ▶`)))); },
  today() { const t0 = dayStart(); const ss = allSessions().filter((r) => r.t >= t0); const tr = ss.flatMap((r) => r.trials || []); const qn = tr.length; const ok = tr.filter((x) => x.ok).length; const rt = rtStats(tr.filter((x) => x.ok && x.rt).map((x) => x.rt));
    const w7 = allSessions().filter((r) => Date.now() - r.t < 7 * DAY).length, p7 = allSessions().filter((r) => Date.now() - r.t >= 7 * DAY && Date.now() - r.t < 14 * DAY).length;
    return h('div.kpi', ...[[L('Training time', 'Antrenman süresi'), fmt(ss.reduce((a, r) => a + (r.dur || 0), 0) / 60000, 0) + L(' min', ' dk')], [L('Sessions', 'Oturum'), String(ss.length)], [L('Questions answered', 'Cevaplanan soru'), String(qn)], [L('Accuracy', 'İsabet'), qn ? Math.round((100 * ok) / qn) + '%' : '–'], [L('Median response', 'Medyan cevap süresi'), rt ? fmt(rt.median / 1000, 2) + 's' : '–'], [L('Sessions 7d vs prior 7d', '7 gün / önceki 7 gün'), `${w7} / ${p7}`]].map(([k, v]) => h('div', h('b', v), h('i', k)))); },
  next() { const p = plan(10); if (!p.length) return h('div.note', '–'); const x = p[0]; return h('div', h('div', h('b', LL(x.g.name))), h('div.note', x.why), h('div.row', { style: { marginTop: '6px' } }, btn(L('Start ▶', 'Başla ▶'), () => D.play(x.g, D.cfgOf(x.g)), 'pri sm'), btn(L('Lobby', 'Lobi'), () => D.go('#/g/' + x.g.id), 'sm'))); },
  plan() { const p = plan(store.get('plan.min', 15)); return h('div', p.slice(0, 6).map((x) => li(LL(x.g.name), x.min + L('m', 'dk'), () => D.play(x.g, D.cfgOf(x.g)))), h('div', { style: { marginTop: '4px' } }, btn(L('Open the full plan', 'Tam planı aç'), () => D.go('#/daily'), 'sm'))); },
  reviews() { const c = dueCards().length, m = mistakesDue().length; const gd = D.GAMES.map((g) => ({ g, s: gameStats(g) })).filter((x) => x.s.n && x.s.next <= Date.now());
    return h('div', li(L('Flashcards due now (incl. today\'s new cards)', 'Şimdi zamanı gelen kartlar (bugünkü yeniler dahil)'), String(c), () => D.go('#/flashcards')), li(L('Mistakes due to repeat now (of all open mistakes)', 'Şimdi tekrar zamanı gelen hatalar (tüm açık hatalardan)'), `${m} / ${store.get('mistakes', []).filter((x) => !x.mastered).length}`, () => D.go('#/mistakes?due=1')), m ? h('div', { style: { margin: '4px 0 6px' } }, btn(L('Practise my due mistakes (unscored) ▶', 'Hatalarımı çalış (puansız) ▶'), () => drillDue(), 'sm')) : null, li(L('Games due for spaced review', 'Aralıklı tekrar zamanı gelen oyunlar'), String(gd.length), () => D.go('#/library?f=due'))); },
  weak() { return skillRank('weak'); },
  strong() { return skillRank('strong'); },
  mastery() { const cnt = LEVELS.map(() => 0); D.GAMES.forEach((g) => cnt[mastery(g).lvl]++); return barChart(LEVELS.map((n, i) => ({ label: String(i), value: cnt[i], tip: `${LL(n)}: ${cnt[i]}`, color: 'var(--acc)' })), { h: 110, w: 360, cap: L('Games per mastery level (0 = untrained … 6 = mastered)', 'Ustalık seviyesine göre oyun (0 = eğitimsiz … 6 = usta)') }); },
  records() { const rec = records().sort((a, b) => b.t - a.t).slice(0, 6); return rec.length ? h('div', rec.map((r) => li(LL(r.g.name) + ' · ' + r.tag, D.fmtScore(r.g, r.score), () => D.go('#/records')))) : h('div.note', L('Records appear after your first sessions.', 'Rekorlar ilk oturumlardan sonra görünür.')); },
  recent() { const seen = new Set(); const r = allSessions().sort((a, b) => b.t - a.t).filter((x) => !seen.has(x.g.id) && seen.add(x.g.id)).slice(0, 6); return r.length ? h('div', r.map((x) => li(LL(x.g.name), ago(x.t), () => D.go('#/g/' + x.g.id)))) : h('div.note', L('Nothing played yet.', 'Henüz oyun yok.')); },
  favs() { const f = favs.all().map((id) => D.GAMES.find((g) => g.id === id)).filter(Boolean); return f.length ? h('div', f.map((g) => li(LL(g.name), '▶', () => D.play(g, D.cfgOf(g))))) : h('div.note', L('Star games in the library to see them here.', 'Burada görmek için kütüphanede oyunları yıldızla.')); },
  activity() { const days = 60; const cnt = Array(days).fill(0); const now = Date.now(); for (const r of allSessions()) { const d = Math.floor((now - r.t) / DAY); if (d < days) cnt[days - 1 - d]++; } return barChart(cnt.map((c, i) => ({ label: i % 10 ? '' : String(i - days + 1), value: c, tip: `${days - 1 - i} ${L('days ago', 'gün önce')}: ${c}` })), { h: 110, w: 1100, cap: L('Sessions per day', 'Gün başı oturum') }); },
};
export function runPlan(min) { const p = plan(min); if (!p.length) return toast(L('No games to plan.', 'Planlanacak oyun yok.')); const pl = { id: 'plan-' + Date.now(), name: L(`${min}-minute session`, `${min} dakikalık seans`), items: p.map((x) => ({ g: x.g.id })), i: 0, results: [] }; store.set('playlist', pl); D.play(p[0].g, D.cfgOf(p[0].g), { playlist: pl }); }

// ======================= SKILL MAP (hierarchical) =======================
export const SKILLS = [
  { id: 'mm', n: ['Mental mathematics', 'Zihinden matematik'], subs: [['add', ['Addition', 'Toplama'], { g: 'math-trainer', re: /\+/ }], ['sub', ['Subtraction', 'Çıkarma'], { g: 'math-trainer', re: /−/ }], ['mul', ['Multiplication', 'Çarpma'], { g: 'math-trainer', re: /×/ }], ['div', ['Division', 'Bölme'], { g: 'math-trainer', re: /÷/ }], ['frac', ['Fractions', 'Kesirler'], { g: 'fractions' }], ['pct', ['Percentages', 'Yüzdeler'], { g: 'math-trainer', re: /%/ }], ['seq', ['Sequences', 'Diziler'], { g: 'sequence-trainer' }], ['div2', ['Divisibility', 'Bölünebilme'], { g: 'divisibility' }], ['estm', ['Estimation', 'Tahmin'], { g: 'fermi-questions' }]] },
  { id: 'pr', n: ['Probability', 'Olasılık'], subs: [['bayes', ['Conditional & Bayesian', 'Koşullu & Bayesçi'], { g: 'prob-trainer', topic: 'bayes' }], ['ev', ['Expected value', 'Beklenen değer'], { g: 'prob-trainer', topic: 'ev' }], ['comb', ['Combinatorics', 'Kombinatorik'], { g: 'prob-trainer', topic: 'count' }], ['dist', ['Distributions & signals', 'Dağılımlar & sinyaller'], { games: ['signal-odds', 'dice-game'] }], ['logic', ['Logic', 'Mantık'], { g: 'prob-trainer', topic: 'logic' }]] },
  { id: 'td', n: ['Trading', 'Trading'], subs: [['mk', ['Market making', 'Piyasa yapıcılık'], { games: ['make-market', 'trading-game', 'market-of-cards', 'hedge-sum', 'etf-mm', 'options-mm', 'prediction-mm', 'event-contracts'] }], ['arb', ['Arbitrage', 'Arbitraj'], { games: ['etf-arb', 'etf-challenge', 'order-books', 'betting-board'] }], ['price', ['Pricing', 'Fiyatlama'], { games: ['card-game', 'deck-cards', 'dice-game', 'dice-cards', 'marble', 'basketball', 'futures-basis', 'options-mm', 'options-breakeven'] }], ['risk', ['Risk management', 'Risk yönetimi'], { games: ['pump', 'kelly-coin', 'prob-betting', 'next-card', 'betting-board', 'card-game'] }], ['exec', ['Execution speed', 'İşlem hızı'], { games: ['etf-arb', 'etf-challenge', 'fruit-market', 'higher-lower'] }], ['dec', ['Decision-making', 'Karar verme'], { games: ['trust-game', 'akq-poker', 'higher-lower', 'hidden-rules'] }]] },
  { id: 'cg', n: ['Cognitive', 'Bilişsel'], subs: [['att', ['Attention & inhibition', 'Dikkat & ketleme'], { games: ['response-conflict', 'hold-fire', 'code-match'] }], ['wm', ['Working memory', 'Çalışan bellek'], { games: ['pincode', 'grid-recall', 'box-search'] }], ['sp', ['Spatial reasoning', 'Uzamsal akıl'], { games: ['cube-folding', 'skyline', 'shape-match', 'build-pattern'] }], ['rt', ['Reaction & timing', 'Tepki & zamanlama'], { games: ['intercept', 'dial-lock', 'sweet-spot'] }], ['flex', ['Flexibility & induction', 'Esneklik & tümevarım'], { games: ['task-switch', 'inductive', 'mystery-figure'] }], ['multi', ['Multitasking', 'Çoklu görev'], { games: ['multitasking'] }]] },
];
// value of a sub-skill in [0,1] with its sample size; trials-based where possible, else mastery level / 6
export function subValue(spec) {
  if (spec.g && (spec.re || spec.topic)) { const tr = history(spec.g).slice(-25).flatMap((r) => r.trials || []).filter((x) => (spec.re ? spec.re.test(x.q || '') : x.t === spec.topic)); const n = tr.length; const c = tr.filter((x) => x.ok).length; return { n, c, v: n ? c / n : 0, kind: 'acc' }; }
  const ids = spec.games || [spec.g]; const gs = ids.map((id) => D.GAMES.find((x) => x.id === id)).filter(Boolean); const played = gs.filter((g) => history(g.id).length);
  if (!played.length) return { n: 0, v: 0, kind: 'mastery', gs }; return { n: played.reduce((a, g) => a + history(g.id).length, 0), v: played.reduce((a, g) => a + mastery(g).lvl, 0) / played.length / 6, kind: 'mastery', gs };
}
const gamesOf = (spec) => (spec.games || [spec.g]).map((id) => D.GAMES.find((x) => x.id === id)).filter(Boolean);
// v1.8: one honest label per skill: accuracy as correct/answered, mastery as a level (never shown as a percentage)
export function skillLabel(x) { if (!x.n) return L('no data', 'veri yok'); if (x.kind === 'acc') return `${fmt(x.v * 100, 0)}% · ${x.c}/${x.n}`; return `${LL(LEVELS[Math.round(x.v * 6)] || LEVELS[0])} · ${Math.round(x.v * 6)}/6 · ${x.n} ${L(x.n === 1 ? 'session' : 'sessions', 'oturum')}`; }
const RANK_MIN = 10; // answers needed before an accuracy skill can be ranked
function skillRank(which) { const rows = skillRows(); const q = rows.filter((x) => x.kind === 'acc' && x.n >= RANK_MIN).sort((a, b) => a.v - b.v);
  const tie = q.length >= 2 && q[q.length - 1].v - q[0].v < 0.02;
  if (q.length < 2 || tie) { const close = rows.filter((x) => x.kind === 'acc' && x.n && x.n < RANK_MIN).sort((a, b) => b.n - a.n).slice(0, 2);
    if (which === 'strong') return h('div.note', L('Shown once at least two skills can be compared.', 'En az iki beceri karşılaştırılabilince gösterilir.'));
    return h('div', h('div.note', tie ? L(`All ${q.length} measured skills are level (within 2 points): no weakest skill yet.`, `Ölçülen ${q.length} becerinin hepsi aynı düzeyde (2 puan içinde): henüz en zayıf beceri yok.`) : L(`Not enough evidence to rank skills yet: each needs at least ${RANK_MIN} recorded answers.`, `Becerileri sıralamak için henüz yeterli veri yok: her biri en az ${RANK_MIN} kayıtlı cevap ister.`)),
      close.map((x) => li(x.name, `${x.n}/${RANK_MIN} ${L('answers', 'cevap')}`, () => D.go('#/skills?s=' + x.id)))); }
  const half = Math.ceil(q.length / 2); const strong = q.slice(-Math.min(3, half)).reverse(); const weak = q.slice(0, Math.min(3, q.length - strong.length));
  const list = which === 'strong' ? strong : weak; return h('div', list.map((x) => li(x.name, skillLabel(x), () => D.go('#/skills?s=' + x.id)))); }
export function skillRows() { return SKILLS.flatMap((s) => s.subs.map(([id, n, spec]) => { const r = subValue(spec); return { id, name: LL(n), v: r.v, n: r.n, c: r.c, kind: r.kind, spec, parent: s }; })); }
export function skillMapPage(q) {
  const w = h('div.wrap', h('h1', L('Skill map', 'Beceri haritası')), h('div.sub', L('Each skill is measured from your own sessions: accuracy on that question type where the app records it, otherwise the mastery level of the related games. Hatched bars mean not enough data, which is different from a low score. Click a skill to train it.', 'Her beceri kendi oturumlarından ölçülür: uygulamanın kaydettiği yerlerde o soru tipindeki isabet, diğerlerinde ilgili oyunların ustalık seviyesi. Taralı çubuk yetersiz veri demektir, düşük skordan farklıdır. Çalışmak için bir beceriye tıkla.')));
  const box = h('div.smap');
  for (const s of SKILLS) { const rows = s.subs.map(([id, n, spec]) => ({ id, n, spec, r: subValue(spec) })); const have = rows.filter((x) => x.r.n); const avg = have.length ? have.reduce((a, x) => a + x.r.v, 0) / have.length : null;
    box.appendChild(h('div.sk' + (q.s && rows.some((x) => x.id === q.s) ? '.kf' : ''), h('div.skh', h('b', LL(s.n)), h('span.sp', { style: { flex: 1 } }), avg == null ? h('span.dimc', L('no data', 'veri yok')) : h('b.mono', Math.round(avg * 100) + '%')),
      rows.map(({ id, n, spec, r }) => h('div.sub2' + (q.s === id ? '.on' : ''), { tabIndex: 0, title: L('Train this skill', 'Bu beceriyi çalış'), onclick: () => trainSkill(spec), onkeydown: (e) => { if (e.key === 'Enter') trainSkill(spec); } },
        h('span', { style: { flex: 1 } }, LL(n)), h('div.bar' + (r.n ? '' : '.na'), h('i', { style: { width: (r.n ? Math.round(r.v * 100) : 100) + '%' } })), h('span.mono', { style: { minWidth: '92px', textAlign: 'right', fontSize: '11px' } }, r.n ? skillLabel({ ...r, n: r.n }) : L('insufficient', 'yetersiz')))))); }
  w.appendChild(box); w.appendChild(h('div.note', { style: { marginTop: '8px' } }, L('n = number of recorded answers (accuracy skills) or sessions (mastery skills). Mastery levels follow the transparent criteria in each game lobby; there are no external percentiles.', 'n = kayıtlı cevap sayısı (isabet becerileri) ya da oturum sayısı (ustalık becerileri). Ustalık seviyeleri her oyun lobisindeki açık kriterlere göredir; dış yüzdelik yoktur.')));
  return w;
}
function trainSkill(spec) { const gs = gamesOf(spec); if (!gs.length) return; const g = gs.slice().sort((a, b) => mastery(a).lvl - mastery(b).lvl)[0]; if (spec.g === 'prob-trainer' && spec.topic) return D.play(g, { ...D.cfgOf(g), topics: [spec.topic] });
  if (spec.g === 'math-trainer' && spec.re) { const op = { '/\\+/': '+', '/−/': '-', '/×/': '*', '/÷/': '/' }[String(spec.re)]; if (op) return D.play(g, { ...D.cfgOf(g), ops: [op], extra: [] }); if (String(spec.re) === '/%/') return D.play(g, { ...D.cfgOf(g), extra: ['pct'], ops: ['*'] }); }
  D.go('#/g/' + g.id); }

// ======================= LIBRARY =======================
let LV = null;
export function libraryPage(q) {
  LV = LV || store.get('lib.view', { view: 'grid', sort: 'module', diff: '', dur: '', mas: '', text: '' });
  const set = (k, v) => { LV[k] = v; store.set('lib.view', LV); draw(); };
  const wrap = h('div'); const bar = h('div.lib-bar'); const out = h('div');
  const search = h('input.inp', { 'data-search': '1', placeholder: L('Search games (TR / EN, abbreviations ok)…', 'Oyun ara (TR / EN, kısaltma olur)…'), value: LV.text, style: { width: '280px' }, oninput: (e) => { LV.text = e.target.value; store.set('lib.view', LV); draw(); }, onkeydown: (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); focusCard(0); } else if (e.key === 'Enter') { const c = out.querySelector('.lib-card'); c && c.dispatchEvent(new Event('activate')); } } });
  const sel = (k, opts) => h('select.inp', { onchange: (e) => set(k, e.target.value) }, opts.map(([v, l]) => h('option', { value: v, selected: LV[k] === v }, l)));
  bar.append(search,
    sel('diff', [['', L('Any difficulty', 'Her zorluk')], ['easy', L('Easy', 'Kolay')], ['medium', L('Medium', 'Orta')], ['hard', L('Hard', 'Zor')], ['custom', L('Custom', 'Özel')]]),
    sel('dur', [['', L('Any duration', 'Her süre')], ['3', '≤ 3 ' + L('min', 'dk')], ['8', '≤ 8 ' + L('min', 'dk')], ['99', '> 8 ' + L('min', 'dk')]]),
    sel('mas', [['', L('Any mastery', 'Her ustalık')], ...LEVELS.map((n, i) => [String(i), LL(n)])]),
    sel('sort', [['module', L('Sort: module', 'Sırala: modül')], ['name', L('Sort: name', 'Sırala: ad')], ['recent', L('Sort: recently played', 'Sırala: son oynanan')], ['mastery', L('Sort: mastery', 'Sırala: ustalık')], ['dur', L('Sort: duration', 'Sırala: süre')], ['acc', L('Sort: recent accuracy', 'Sırala: son isabet')]]),
    h('span', { style: { flex: 1 } }), seg([{ v: 'grid', l: ['Grid', 'Izgara'] }, { v: 'table', l: ['Table', 'Tablo'] }, { v: 'list', l: ['List', 'Liste'] }], LV.view, (v) => set('view', v)));
  const chips = h('div.row', { style: { padding: '6px 14px 0', gap: '6px' } }, ...[['', L('All', 'Tümü')], ['fav', '★ ' + L('Favorites', 'Favoriler')], ['recent', L('Recently played', 'Son oynanan')], ['weak', L('Weakness-focused', 'Zayıflık odaklı')], ['due', L('Due for review', 'Tekrar zamanı')], ['new', L('Not played', 'Oynanmamış')]].map(([f, l]) => h('button.btn.sm' + ((q.f || '') === f && !q.m && !q.s ? '.pri' : ''), { onclick: () => D.go('#/library' + (f ? '?f=' + f : '')) }, l)),
    ...D.MODULES.map((m) => h('button.btn.sm' + (q.m === m.id ? '.pri' : ''), { onclick: () => D.go('#/library?m=' + m.id) }, LL(m.name))), h('button.btn.sm' + (q.s === 'reaction' ? '.pri' : ''), { onclick: () => D.go('#/library?s=reaction') }, L('Reaction & attention', 'Tepki & dikkat')));
  let kf = -1; const cards = () => [...out.querySelectorAll('.lib-card,tr[data-id]')];
  const focusCard = (i) => { const a = cards(); if (!a.length) return; kf = Math.max(0, Math.min(a.length - 1, i)); a.forEach((x, j) => x.classList.toggle('kf', j === kf)); a[kf].focus(); };
  const draw = () => { clear(out); let gs = D.GAMES.map((g) => ({ g, s: gameStats(g), m: mastery(g), last: history(g.id).at(-1) }));
    if (q.m) gs = gs.filter((x) => x.g.mod === q.m); if (q.s === 'reaction') gs = gs.filter((x) => REACTION.includes(x.g.id));
    if (q.f === 'fav') gs = gs.filter((x) => favs.has(x.g.id)); if (q.f === 'recent') gs = gs.filter((x) => x.s.last && Date.now() - x.s.last < 14 * DAY); if (q.f === 'new') gs = gs.filter((x) => !x.s.n); if (q.f === 'due') gs = gs.filter((x) => x.s.n && x.s.next <= Date.now());
    if (q.f === 'weak') { const mc = {}; store.get('mistakes', []).forEach((m) => (mc[m.g] = (mc[m.g] || 0) + 1)); gs = gs.filter((x) => (x.s.form != null && x.s.form < 0.5) || mc[x.g.id] >= 3 || (x.s.trend != null && x.s.trend < -0.05)); }
    if (LV.diff) gs = gs.filter((x) => (D.cfgOf(x.g).preset || 'custom') === LV.diff); if (LV.dur) gs = gs.filter((x) => (LV.dur === '99' ? estMin(x.g) > 8 : estMin(x.g) <= +LV.dur)); if (LV.mas !== '') gs = gs.filter((x) => String(x.m.lvl) === LV.mas);
    if (LV.text) gs = gs.map((x) => ({ ...x, f: fuzzy(LV.text, LL(x.g.name) + ' ' + x.g.name.join(' ') + ' ' + x.g.id + ' ' + modName(x.g.mod) + ' ' + LL(x.g.blurb)) })).filter((x) => x.f > 0).sort((a, b) => b.f - a.f);
    else { const sk = { module: (x) => D.MODULES.findIndex((m) => m.id === x.g.mod) * 100, name: (x) => LL(x.g.name), recent: (x) => -(x.s.last || 0), mastery: (x) => -x.m.lvl, dur: (x) => estMin(x.g), acc: (x) => -(x.last?.acc ?? -1) }[LV.sort] || (() => 0); gs.sort((a, b) => { const p = sk(a), r = sk(b); return p > r ? 1 : p < r ? -1 : 0; }); }
    out.appendChild(h('div.note', { style: { padding: '4px 14px' } }, `${gs.length} ${L('games', 'oyun')} · `, h('span.kbd', '↑↓←→'), L(' move · ', ' gez · '), h('span.kbd', 'Enter'), L(' play now · ', ' hemen oyna · '), h('span.kbd', 'L'), L(' lobby · ', ' lobi · '), h('span.kbd', 'F'), L(' favorite · right-click for more', ' favori · daha fazlası için sağ tık')));
    if (LV.view === 'table') { out.appendChild(h('div', { style: { padding: '0 14px', overflowX: 'auto' } }, h('table.grid2', h('thead', h('tr', ['★', L('Game', 'Oyun'), L('Module', 'Modül'), L('Difficulty', 'Zorluk'), L('Duration', 'Süre'), L('Best', 'En iyi'), L('Last acc.', 'Son isabet'), L('Mastery', 'Ustalık'), L('Purpose', 'Amaç'), ''].map((x) => h('th', x)))),
      h('tbody', gs.map((x) => { const tr = h('tr', { 'data-id': x.g.id, tabIndex: 0, oncontextmenu: (e) => ctxMenu(e, x.g), ondblclick: () => D.play(x.g, D.cfgOf(x.g)) }, h('td', h('span.star' + (favs.has(x.g.id) ? '.on' : ''), { onclick: (e) => { e.stopPropagation(); favs.toggle(x.g.id); draw(); } }, '★')), h('td.nm', LL(x.g.name)), h('td', modName(x.g.mod)), h('td', D.cfgOf(x.g).preset || '–'), h('td', '~' + estMin(x.g) + L('m', 'dk')), h('td', D.fmtScore(x.g, x.s.best)), h('td', x.last?.acc != null ? Math.round(x.last.acc * 100) + '%' : '–'), h('td', lvlTag(x.g)), h('td', { style: { fontFamily: 'var(--sans)', textAlign: 'left', maxWidth: '320px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, LL(x.g.blurb)), h('td', h('button.btn.sm.pri', { onclick: () => D.play(x.g, D.cfgOf(x.g)) }, '▶')));
        bindCard(tr, x.g); return tr; }))))); }
    else { const box = h('div.lib-grid' + (LV.view === 'list' ? '.lib-list' : '')); for (const x of gs) { const c = h('div.lib-card', { tabIndex: 0, oncontextmenu: (e) => ctxMenu(e, x.g), onclick: () => D.go('#/g/' + x.g.id) },
        h('div.t', h('div.ic', x.g.icon || '◆'), h('b', LL(x.g.name)), favs.has(x.g.id) ? h('span.warn', '★') : null), LV.view === 'list' ? h('div.dimc', { style: { flex: 1, fontSize: '12px' } }, LL(x.g.blurb)) : h('div.dimc', { style: { fontSize: '12px', flex: 1 } }, LL(x.g.blurb)),
        h('div.m', h('span', modName(x.g.mod)), h('span', '~', h('b', estMin(x.g) + L('m', 'dk'))), h('span', L('best ', 'en iyi '), h('b', D.fmtScore(x.g, x.s.best))), h('span', L('acc ', 'isabet '), h('b', x.last?.acc != null ? Math.round(x.last.acc * 100) + '%' : '–')), lvlTag(x.g)),
        h('div.go', h('button.btn.sm.pri', { title: L('Play now', 'Hemen oyna'), onclick: (e) => { e.stopPropagation(); D.play(x.g, D.cfgOf(x.g)); } }, '▶'), h('button.btn.sm', { title: L('More', 'Daha fazla'), onclick: (e) => { e.stopPropagation(); ctxMenu(e, x.g); } }, '⋯'))); bindCard(c, x.g); box.appendChild(c); } out.appendChild(box); } };
  const bindCard = (el, g) => { el.addEventListener('activate', () => D.play(g, D.cfgOf(g))); el.addEventListener('keydown', (e) => { if (e.target !== el) return; const a = cards(); const i = a.indexOf(el); const cols = LV.view === 'grid' ? Math.max(1, Math.round(out.querySelector('.lib-grid')?.clientWidth / 258) || 1) : 1;
    if (e.key === 'Enter') { e.preventDefault(); D.play(g, D.cfgOf(g)); } else if (e.key.toLowerCase() === 'l') D.go('#/g/' + g.id); else if (e.key.toLowerCase() === 'f') { favs.toggle(g.id); draw(); focusCard(i); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); focusCard(i + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); focusCard(i - 1); } else if (e.key === 'ArrowDown') { e.preventDefault(); focusCard(i + cols); } else if (e.key === 'ArrowUp') { e.preventDefault(); if (i - cols < 0) search.focus(); else focusCard(i - cols); } else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); const r = el.getBoundingClientRect(); ctxMenu({ clientX: r.left + 20, clientY: r.top + 20, preventDefault() {} }, g); } }); };
  wrap.append(bar, chips, out); draw(); return wrap;
}
export function ctxMenu(e, g) { e.preventDefault && e.preventDefault(); document.querySelector('.ctx')?.remove();
  const items = [[L('Play now', 'Hemen oyna'), () => D.play(g, D.cfgOf(g))], [L('Practice (not counted)', 'Pratik (sayılmaz)'), () => D.play(g, { ...D.cfgOf(g), preset: 'practice' }, { mode: 'practice' })], [L('Open lobby', 'Lobiyi aç'), () => D.go('#/g/' + g.id)], [L('Interactive tutorial', 'Etkileşimli eğitim'), () => D.go('#/g/' + g.id + '?tab=tutorial')], [L('Rules', 'Kurallar'), () => D.go('#/g/' + g.id + '?tab=rules')], [L('Performance', 'Performans'), () => D.go('#/g/' + g.id + '?tab=performance')], [favs.has(g.id) ? L('Remove from favorites', 'Favorilerden çıkar') : L('Add to favorites', 'Favorilere ekle'), () => { favs.toggle(g.id); D.render(); }], [L('Mistakes in this game', 'Bu oyundaki hatalar'), () => D.go('#/mistakes?g=' + g.id)]];
  let sel = 0; const m = h('div.ctx', { style: { left: Math.min(e.clientX, innerWidth - 220) + 'px', top: Math.min(e.clientY, innerHeight - 280) + 'px' }, tabIndex: 0 }, items.map(([l, f], i) => h('div' + (i === 0 ? '.on' : ''), { onclick: () => { m.remove(); f(); } }, l)));
  document.body.appendChild(m); m.focus();
  m.addEventListener('keydown', (ev) => { const a = [...m.children]; if (ev.key === 'ArrowDown') { sel = (sel + 1) % a.length; } else if (ev.key === 'ArrowUp') { sel = (sel - 1 + a.length) % a.length; } else if (ev.key === 'Enter') { a[sel].click(); return; } else if (ev.key === 'Escape') { m.remove(); return; } a.forEach((x, j) => x.classList.toggle('on', j === sel)); ev.preventDefault(); ev.stopPropagation(); });
  setTimeout(() => window.addEventListener('pointerdown', function f(ev) { if (!m.contains(ev.target)) { m.remove(); window.removeEventListener('pointerdown', f); } }), 0); }

// ======================= SESSIONS & REPLAY =======================
export function sessionsPage(q) {
  const w = h('div.wrap'); const gf = q.g || ''; const rng = q.d || '30';
  let ss = allSessions().filter((r) => (!gf || r.g.id === gf) && (rng === 'all' || Date.now() - r.t < +rng * DAY)).sort((a, b) => b.t - a.t);
  const page = +(q.p || 0); const per = 100; const view = ss.slice(page * per, page * per + per);
  const nav2 = (patch) => D.go('#/sessions?' + new URLSearchParams({ ...q, ...patch }).toString());
  w.append(h('h1', q.replay ? L('Session replay', 'Oturum tekrarı') : L('Historical sessions', 'Geçmiş oturumlar')), h('div.sub', L('Every official session on this device. Replay shows the exact recorded questions and answers; nothing is regenerated.', 'Bu cihazdaki tüm resmi oturumlar. Tekrar, kaydedilmiş soruları ve cevapları birebir gösterir; hiçbir şey yeniden üretilmez.')),
    h('div.row', { style: { margin: '8px 0' } }, h('select.inp', { onchange: (e) => nav2({ g: e.target.value, p: 0 }) }, h('option', { value: '' }, L('All games', 'Tüm oyunlar')), D.GAMES.map((g) => h('option', { value: g.id, selected: g.id === gf }, LL(g.name)))),
      seg([['7', '7d'], ['30', '30d'], ['90', '90d'], ['all', L('All', 'Tümü')]].map(([v, l]) => ({ v, l: [l, l] })), rng, (v) => nav2({ d: v, p: 0 })), h('span.dimc', `${ss.length} ${L('sessions', 'oturum')}`),
      btn(L('Export CSV', 'CSV dışa aktar'), () => exportCsv(ss), 'sm')));
  w.appendChild(table([L('When', 'Ne zaman'), L('Game', 'Oyun'), L('Setting', 'Ayar'), L('Score', 'Puan'), L('Accuracy', 'İsabet'), L('Median RT', 'Medyan RT'), L('Duration', 'Süre'), L('Answers', 'Cevap'), ''], view.map((r) => [new Date(r.t).toLocaleString(S.lang === 'tr' ? 'tr-TR' : 'en-GB'), LL(r.g.name), r.tag || r.ck || '', D.fmtScore(r.g, r.score), r.acc != null ? Math.round(r.acc * 100) + '%' : '–', r.rt ? fmt(r.rt / 1000, 2) + 's' : '–', r.dur ? durTxt(r.dur) : '–', r.trials ? String(r.trials.length) : '–',
    (r.trials || r.rounds) ? h('button.btn.sm', { onclick: () => replay(r) }, '⏵ ' + L('Replay', 'Tekrar')) : h('span.dimc', L('summary only', 'sadece özet'))]), 'nums'));
  if (ss.length > per) w.appendChild(h('div.row', { style: { marginTop: '8px' } }, btn('‹', () => nav2({ p: Math.max(0, page - 1) }), 'sm'), h('span.dimc', `${page + 1} / ${Math.ceil(ss.length / per)}`), btn('›', () => nav2({ p: Math.min(Math.ceil(ss.length / per) - 1, page + 1) }), 'sm')));
  return w;
}
function exportCsv(ss) { const rows = [['time', 'game', 'setting', 'score', 'accuracy', 'median_rt_ms', 'duration_ms', 'answers']].concat(ss.map((r) => [new Date(r.t).toISOString(), r.g.id, r.tag || r.ck || '', r.score, r.acc ?? '', r.rt ?? '', r.dur ?? '', r.trials ? r.trials.length : ''])); const csv = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: `TraderMathGames-sessions-${new Date().toISOString().slice(0, 10)}.csv` }); document.body.appendChild(a); a.click(); a.remove(); }
export function replay(rec) {
  const G = guideOf(rec.g); if (G?.replay && (rec.rounds || rec.meta)) { D.go('#/g/' + rec.g.id + '?tab=history'); return; }
  const tr = rec.trials || []; if (!tr.length) return toast(L('No question data stored for this session.', 'Bu oturum için soru verisi saklanmamış.'));
  const box = h('div.dlg'); let i = 0, playing = false, speed = 1, timer = null; const view = h('div'); const pos = h('input', { type: 'range', min: 0, max: tr.length - 1, value: 0, style: { width: '100%' }, oninput: (e) => { i = +e.target.value; draw(); } });
  const draw = () => { const x = tr[i]; pos.value = i; clear(view); view.append(h('div.dimc', `${i + 1} / ${tr.length} · RT ${fmt((x.rt || 0) / 1000, 2)}s${x.h ? ' · ' + L('hint used', 'ipucu kullanıldı') : ''}${x.t ? ' · ' + x.t : ''}`), h('div.q-big', { style: { fontSize: '26px', margin: '10px 0' } }, x.q || x.txt || '…'), h('div', L('Your answer: ', 'Cevabın: '), h('b.' + (x.ok ? 'good' : 'bad'), x.y === '' || x.y == null ? '—' : String(x.y)), '   ', L('Correct: ', 'Doğru: '), h('b.mono', String(x.a ?? ''))),
    h('div.pgrid', { style: { marginTop: '10px' } }, tr.map((t, j) => h('span' + (t.ok ? '.ok' : t.ok === null || t.y === '' ? '.sk' : '.bad') + (j === i ? '.cur' : ''), { title: String(j + 1), onclick: () => { i = j; draw(); } })))); };
  const step = (d) => { i = Math.max(0, Math.min(tr.length - 1, i + d)); draw(); };
  const nextMistake = () => { for (let j = i + 1; j < tr.length; j++) if (!tr[j].ok) { i = j; return draw(); } toast(L('No more mistakes.', 'Başka hata yok.')); };
  const tick = () => { if (!playing) return; if (i >= tr.length - 1) { playing = false; return; } step(1); timer = setTimeout(tick, Math.max(120, (tr[i].rt || 1500) / speed)); };
  const pp = h('button.btn.sm.pri', { onclick: () => { playing = !playing; pp.textContent = playing ? '❚❚' : '▶'; if (playing) tick(); else clearTimeout(timer); } }, '▶');
  const close = () => { playing = false; clearTimeout(timer); box.remove(); };
  box.appendChild(h('div', h('h3', LL(rec.g.name) + ' · ' + new Date(rec.t).toLocaleString(window.__loc ? window.__loc() : undefined)), view, pos, h('div.row', { style: { marginTop: '8px' } }, btn('⏮', () => { i = 0; draw(); }, 'sm'), btn('‹', () => step(-1), 'sm'), pp, btn('›', () => step(1), 'sm'), btn(L('Next mistake', 'Sonraki hata') + ' ⇥', nextMistake, 'sm'), seg([0.5, 1, 2, 4].map((v) => ({ v, l: [v + '×', v + '×'] })), speed, (v) => { speed = v; }), h('span.sp', { style: { flex: 1 } }), h('button.btn.sm', { 'data-close': '1', onclick: close }, L('Close (Esc)', 'Kapat (Esc)'))),
    h('div.note', L('Played at the recorded response times; ← → step, Space play/pause, M next mistake.', 'Kaydedilen cevap sürelerinde oynar; ← → adım, Boşluk oynat/durdur, M sonraki hata.'))));
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === ' ') { e.preventDefault(); pp.click(); } else if (e.key.toLowerCase() === 'm') nextMistake(); });
  box.tabIndex = 0; document.body.appendChild(box); box.focus(); draw();
}

// ======================= RECORDS & MASTERY =======================
function records() { const out = []; for (const g of D.GAMES) { const by = {}; for (const r of history(g.id)) { if (!Number.isFinite(r.score)) continue; const k = r.ck || r.tag || 'custom'; const cur = by[k]; if (!cur || (g.lowerBetter ? r.score < cur.score : r.score > cur.score)) by[k] = { ...r, g, tag: r.tag || k }; } out.push(...Object.values(by)); } return out; }
export function recordsPage() {
  const rec = records().sort((a, b) => LL(a.g.name).localeCompare(LL(b.g.name)));
  const qa = allSessions().filter((r) => r.trials && r.meta?.qa);
  const streak = qa.slice().sort((a, b) => (b.meta.best || 0) - (a.meta.best || 0))[0]; const fast = qa.filter((r) => r.rt && r.acc >= 0.8).sort((a, b) => a.rt - b.rt)[0];
  return h('div.wrap', h('h1', L('Personal records', 'Kişisel rekorlar')), h('div.sub', L('Best score per game and per setting (easy, medium, hard, custom, adaptive and exam are kept apart).', 'Oyun ve ayar başına en iyi skor (kolay, orta, zor, özel, uyarlanır ve sınav ayrı tutulur).')),
    h('div.kpi', { style: { margin: '10px 0' } }, h('div', h('b', String(rec.length)), h('i', L('records', 'rekor'))), streak ? h('div', h('b', String(streak.meta.best)), h('i', L('longest streak · ', 'en uzun seri · ') + LL(streak.g.name))) : null, fast ? h('div', h('b', fmt(fast.rt / 1000, 2) + 's'), h('i', L('fastest median (≥80% acc.) · ', 'en hızlı medyan (≥%80 isabet) · ') + LL(fast.g.name))) : null),
    rec.length ? table([L('Game', 'Oyun'), L('Setting', 'Ayar'), L('Best', 'En iyi'), L('Accuracy', 'İsabet'), L('Date', 'Tarih')], rec.map((r) => [LL(r.g.name), r.tag, D.fmtScore(r.g, r.score), r.acc != null ? Math.round(r.acc * 100) + '%' : '–', new Date(r.t).toLocaleDateString(window.__loc ? window.__loc() : undefined)]), 'nums') : h('div.note', L('No sessions yet.', 'Henüz oturum yok.')));
}
export function masteryPage() {
  const rows = D.GAMES.map((g) => ({ g, M: mastery(g), n: history(g.id).length, tut: tutState(g.id) })).sort((a, b) => b.M.lvl - a.M.lvl || b.n - a.n);
  return h('div.wrap', h('h1', L('Mastery tracking', 'Ustalık takibi')), h('div.sub', L('Levels: Untrained → Beginner → Developing → Competent → Advanced → Expert → Mastered. Each step needs more sessions spread over more days, a performance target, and from Advanced on, consistency and retention after a 7-day gap. Criteria are shown per game; there are no external rankings.', 'Seviyeler: Eğitimsiz → Başlangıç → Gelişiyor → Yetkin → İleri → Uzman → Ustalaşmış. Her adım daha çok güne yayılmış daha çok oturum, bir performans hedefi ve İleri\'den itibaren tutarlılık ve 7 günlük aradan sonra korunan seviye ister. Kriterler oyun başına gösterilir; dış sıralama yoktur.')),
    table([L('Game', 'Oyun'), L('Level', 'Seviye'), L('Sessions', 'Oturum'), L('Tutorial', 'Eğitim'), L('Next requirement', 'Sonraki şart'), ''], rows.map(({ g, M, n, tut }) => [LL(g.name), lvlTag(g), String(n), tut.ready != null ? tut.ready + '%' : '–', M.next ? M.next.filter((c) => !c[1]).map((c) => c[0]).join('; ') : L('Top level', 'En üst seviye'), h('button.btn.sm', { onclick: () => D.go('#/g/' + g.id) }, '→')])));
}

// ======================= ANALYTICS =======================
export function analytics2(q) {
  const rng = q.d || '30'; const ss = allSessions().filter((r) => rng === 'all' || Date.now() - r.t < +rng * DAY).sort((a, b) => a.t - b.t);
  const qa = ss.filter((r) => r.trials && r.trials.length); const tr = qa.flatMap((r) => r.trials); const okRt = tr.filter((x) => x.ok && x.rt).map((x) => x.rt); const rs = rtStats(okRt);
  const w = h('div.wrap', h('h1', q.v === 'weak' ? L('Weakness analysis', 'Zayıflık analizi') : L('Performance overview', 'Performans özeti')),
    h('div.row', { style: { margin: '6px 0 10px' } }, seg([['7', '7d'], ['30', '30d'], ['90', '90d'], ['all', L('All', 'Tümü')]].map(([v, l]) => ({ v, l: [l, l] })), rng, (v) => D.go('#/analytics?' + new URLSearchParams({ ...q, d: v }))), h('span.dimc', L(`${ss.length} sessions · ${tr.length} recorded answers in range`, `aralıkta ${ss.length} oturum · ${tr.length} kayıtlı cevap`))));
  if (q.v !== 'weak') {
    const mins = qa.reduce((a, r) => a + (r.meta?.mins || (r.dur || 0) / 60000), 0);
    w.appendChild(h('div.kpi', ...[[L('Answers', 'Cevap'), String(tr.length)], [L('Accuracy', 'İsabet'), tr.length ? Math.round((100 * tr.filter((x) => x.ok).length) / tr.length) + '%' : '–'], [L('Correct / min', 'Doğru / dk'), mins ? fmt(tr.filter((x) => x.ok).length / mins, 1) : '–'], [L('Mean RT', 'Ort. RT'), rs ? fmt(rs.mean / 1000, 2) + 's' : '–'], [L('Median RT', 'Medyan RT'), rs ? fmt(rs.median / 1000, 2) + 's' : '–'], ['P90 / P95', rs ? fmt(rs.p90 / 1000, 1) + ' / ' + fmt(rs.p95 / 1000, 1) + 's' : '–'], [L('Sample', 'Örneklem'), 'n = ' + okRt.length]].map(([k, v]) => h('div', h('b', v), h('i', k)))));
    const charts = h('div.lobby', { style: { marginTop: '10px' } });
    // rolling accuracy over sessions
    if (qa.length >= 2) charts.appendChild(h('div', lineChart([{ pts: rolling(qa.map((r) => r.acc ?? 0), 5).map((v, i) => [i + 1, v * 100]) }], { cap: L('Rolling accuracy (5 sessions, %)', 'Hareketli isabet (5 oturum, %)'), ymin: 0, ymax: 100 })));
    if (okRt.length >= 5) charts.appendChild(h('div', histogram(okRt.map((x) => x / 1000), { bins: 16, unit: 's', cap: L(`Response-time distribution, correct answers (n=${okRt.length})`, `Cevap süresi dağılımı, doğru cevaplar (n=${okRt.length})`) })));
    if (qa.length >= 3) charts.appendChild(h('div', scatter(qa.filter((r) => r.rt && r.acc != null).map((r) => [r.rt / 1000, r.acc * 100, null, `${LL(r.g.name)}: ${fmt(r.rt / 1000, 2)}s, ${Math.round(r.acc * 100)}%`]), { cap: L('Speed vs accuracy per session (x = median s, y = %)', 'Oturum başına hız / isabet (x = medyan sn, y = %)') })));
    // by topic
    const tp = {}; tr.forEach((x) => { const k = x.t || ''; if (!k) return; (tp[k] = tp[k] || [0, 0])[1]++; if (x.ok) tp[k][0]++; }); const tk = Object.entries(tp).filter(([, v]) => v[1] >= 3);
    if (tk.length) charts.appendChild(h('div', barChart(tk.map(([k, v]) => ({ label: k.slice(0, 8), value: (100 * v[0]) / v[1], tip: `${k}: ${v[0]}/${v[1]}` })), { ymax: 100, cap: L('Accuracy by topic (%, topics with ≥3 answers)', 'Konuya göre isabet (%, ≥3 cevaplı konular)') })));
    // by difficulty / setting
    const ck = {}; ss.forEach((r) => { if (r.acc == null) return; const k = r.ck || 'custom'; (ck[k] = ck[k] || []).push(r.acc); }); const ckk = Object.entries(ck);
    if (ckk.length) charts.appendChild(h('div', barChart(ckk.map(([k, v]) => ({ label: k.slice(0, 8), value: (100 * v.reduce((a, b) => a + b, 0)) / v.length, tip: `${k}: n=${v.length}` })), { ymax: 100, cap: L('Mean accuracy by setting (%)', 'Ayara göre ortalama isabet (%)') })));
    // within-session fatigue estimate
    const fat = qa.filter((r) => r.trials.length >= 15).map((r) => { const t = r.trials; const k = Math.floor(t.length / 3); const a1 = t.slice(0, k).filter((x) => x.ok).length / k, a3 = t.slice(-k).filter((x) => x.ok).length / k; const m1 = rtStats(t.slice(0, k).filter((x) => x.ok).map((x) => x.rt)), m3 = rtStats(t.slice(-k).filter((x) => x.ok).map((x) => x.rt)); return { da: a3 - a1, dr: m1 && m3 ? m3.median - m1.median : null }; });
    if (fat.length) { const da = fat.reduce((a, x) => a + x.da, 0) / fat.length; const drs = fat.filter((x) => x.dr != null); const dr = drs.length ? drs.reduce((a, x) => a + x.dr, 0) / drs.length : null;
      charts.appendChild(h('div.panel', h('div.panel-h', L('Within-session change (estimate)', 'Oturum içi değişim (tahmin)')), h('div', L(`Last third vs first third, over ${fat.length} sessions with ≥15 answers: accuracy ${da >= 0 ? '+' : ''}${fmt(da * 100, 1)} points, median RT ${dr == null ? '–' : (dr >= 0 ? '+' : '') + fmt(dr / 1000, 2) + 's'}.`, `≥15 cevaplı ${fat.length} oturumda son üçte bir / ilk üçte bir: isabet ${da >= 0 ? '+' : ''}${fmt(da * 100, 1)} puan, medyan RT ${dr == null ? '–' : (dr >= 0 ? '+' : '') + fmt(dr / 1000, 2) + ' sn'}.`)), h('div.note', L('A statistical estimate of how performance changes during a session. It is not a medical or psychological conclusion.', 'Oturum boyunca performansın nasıl değiştiğine dair istatistiksel bir tahmindir. Tıbbi ya da psikolojik bir sonuç değildir.')))); }
    // learning curve for one game
    const gsel = q.g || qa.at(-1)?.g.id; const gh = gsel ? history(gsel).filter((r) => Number.isFinite(r.score)) : [];
    const lc = h('div', h('select.inp', { style: { marginBottom: '4px' }, onchange: (e) => D.go('#/analytics?' + new URLSearchParams({ ...q, g: e.target.value })) }, D.GAMES.filter((g) => history(g.id).length).map((g) => h('option', { value: g.id, selected: g.id === gsel }, LL(g.name)))),
      gh.length >= 2 ? lineChart([{ pts: gh.map((r, i) => [i + 1, r.score]), dots: true }, { pts: rolling(gh.map((r) => r.score), 5).map((v, i) => [i + 1, v]), color: 'var(--acc)' }], { cap: L('Learning curve (dots = sessions, line = 5-session average)', 'Öğrenme eğrisi (noktalar = oturumlar, çizgi = 5 oturum ortalaması)') }) : h('div.note', L('Needs 2+ sessions.', '2+ oturum gerekir.')));
    charts.appendChild(lc); w.appendChild(charts);
    w.appendChild(h('h2', L('Skill heatmap', 'Beceri ısı haritası'))); const hm = h('div.chips'); skillRows().forEach((x) => hm.appendChild(h('span.chip', { style: { background: x.n ? `color-mix(in srgb, var(--acc) ${Math.round(x.v * 70)}%, transparent)` : 'transparent', border: '1px solid var(--bd2)', cursor: 'pointer' }, title: x.n ? `n=${x.n}` : L('insufficient data', 'yetersiz veri'), onclick: () => D.go('#/skills?s=' + x.id) }, `${x.name} ${x.n ? Math.round(x.v * 100) + '%' : '·'}`))); w.appendChild(hm);
    w.appendChild(h('h2', L('Classic analytics', 'Klasik analiz')));
  }
  const old = analyticsPage(); old.classList.remove('wrap'); w.appendChild(old);
  return w;
}

// ======================= COMMAND PALETTE =======================
export function paletteItems(A) {
  const it = (t, s, run, extra = '') => ({ t, s, run, k: (t + ' ' + s + ' ' + extra).toLowerCase() });
  const out = [];
  out.push(it(L('Start Mental Math', 'Zihinden matematiği başlat'), L('command', 'komut'), () => { const g = D.GAMES.find((x) => x.id === 'math-trainer'); A.play(g, A.cfgOf(g)); }, 'math trainer arithmetic'));
  out.push(it(L('Resume last session', 'Son oturuma devam et'), L('command', 'komut'), () => A.continueTraining(), 'continue devam'));
  out.push(it(L('Practice weakest skill', 'En zayıf beceriyi çalış'), L('command', 'komut'), () => { const s = skillRows().filter((x) => x.n).sort((a, b) => a.v - b.v)[0]; if (s) trainSkill(s.spec); else D.go('#/skills'); }, 'weakness zayıf'));
  out.push(it(L('Open formula library', 'Formül kütüphanesini aç'), L('command', 'komut'), () => D.go('#/learn/formulas'), 'math library matematik'));
  out.push(it(L('Open mistake notebook', 'Hata defterini aç'), L('command', 'komut'), () => D.go('#/mistakes')));
  out.push(it(L('Restart current game', 'Mevcut oyunu yeniden başlat'), L('command', 'komut'), () => A.restart()));
  out.push(it(L('Toggle sidebar', 'Kenar çubuğunu aç/kapa'), 'Ctrl+B', () => A.toggleSidebar()), it(L('Toggle focus mode', 'Odak modu'), 'Ctrl+M', () => A.toggleFocus()));
  out.push(it(L('Flashcards due', 'Zamanı gelen kartlar'), L('command', 'komut'), () => D.go('#/flashcards')), it(L('Interview simulator', 'Mülakat simülatörü'), L('command', 'komut'), () => D.go('#/interview')), it(L('Custom training builder', 'Özel antrenman oluşturucu'), L('command', 'komut'), () => D.go('#/custom')));
  [5, 10, 15, 20, 30, 60].forEach((m) => out.push(it(L(`Quick session: ${m} minutes`, `Hızlı seans: ${m} dakika`), L('command', 'komut'), () => runPlan(m))));
  for (const g of D.GAMES) { out.push(it(LL(g.name), modName(g.mod), () => A.play(g, A.cfgOf(g)), g.name.join(' ') + ' ' + g.id)); out.push(it(LL(g.name) + ' · ' + L('lobby', 'lobi'), L('settings, rules, tutorial', 'ayarlar, kurallar, eğitim'), () => D.go('#/g/' + g.id), g.name.join(' ')));
    if (g.presets) for (const p of Object.keys(g.presets)) out.push(it(LL(g.name) + ' · ' + LL({ easy: ['Easy', 'Kolay'], medium: ['Medium', 'Orta'], hard: ['Hard', 'Zor'], case9: ['Full case · 9 screens', 'Tam vaka · 9 ekran'], case13: ['Extended · 13 screens', 'Uzun vaka · 13 ekran'], single: ['One screen type', 'Tek ekran türü'] }[p] || [p, p]), L('game mode', 'oyun modu'), () => A.play(g, { ...A.cfgOf(g), ...g.presets[p], preset: p }), g.name.join(' '))); }
  for (const grp of NAV) for (const [, target, , lab] of grp.items) out.push(it(LL(lab), LL(grp.t), () => (target.startsWith('#') ? D.go(target) : target === 'act:continue' ? A.continueTraining() : A.openAi(target.slice(3))), lab.join(' ')));
  for (const x of (LIB_INDEX || [])) out.push(it(x.t, x.s, () => D.go(x.href), x.k || ''));
  for (const x of (SHORTCUT_INDEX || [])) out.push(it(x.t, x.s, () => D.go(x.href), x.k || ''));
  for (const [v, n] of THEMES) out.push(it(L('Theme: ', 'Tema: ') + n, L('setting', 'ayar'), () => useTheme(v), 'tema theme'));
  out.push(it('Language: English', L('setting', 'ayar'), () => { S.lang = 'en'; localStorage.setItem('tdk.lang', 'en'); D.render(); }), it('Dil: Türkçe', L('setting', 'ayar'), () => { S.lang = 'tr'; localStorage.setItem('tdk.lang', 'tr'); D.render(); }));
  for (const [id, [, lab]] of Object.entries(ACTIONS)) out.push(it(LL(lab), binding(id) || '', () => document.dispatchEvent(new CustomEvent('tm-act', { detail: id })), 'shortcut kısayol'));
  out.push(it('AI Coach / AI Koç', 'AI', () => A.openAi('coach')), it('AI Interviewer / AI Mülakatçı', 'AI', () => A.openAi('interview')));
  for (const r of allSessions().sort((a, b) => b.t - a.t).slice(0, 15)) out.push(it(`${LL(r.g.name)} · ${new Date(r.t).toLocaleString(window.__loc ? window.__loc() : undefined)} · ${D.fmtScore(r.g, r.score)}`, L('previous session', 'önceki oturum'), () => replay(r)));
  for (const r of records().slice(0, 40)) out.push(it(`${LL(r.g.name)} · ${L('record', 'rekor')} ${D.fmtScore(r.g, r.score)} (${r.tag})`, L('personal record', 'kişisel rekor'), () => D.go('#/records')));
  return out;
}
export function openPalette(items) {
  const recent = store.get('pal.recent', []); let sel = 0, list = items;
  const inp = h('input', { placeholder: L('Search games, modes, lessons, formulas, shortcuts, settings, sessions, commands…', 'Oyun, mod, ders, formül, kısayol, ayar, oturum, komut ara…'), 'aria-label': 'Command palette' }); const res = h('div', { style: { overflow: 'auto' } });
  const close = () => ov.remove(); const ov = h('div.pal', { onclick: (e) => { if (e.target === ov) close(); } }, h('div', inp, res, h('div.note', { style: { padding: '4px 10px' } }, '↑↓ ', L('move', 'gez'), ' · Enter ', L('open', 'aç'), ' · Esc ', L('close', 'kapat'))));
  const runIt = (x) => { close(); const r = store.get('pal.recent', []).filter((t) => t !== x.t); r.unshift(x.t); store.set('pal.recent', r.slice(0, 12)); x.run(); };
  const draw = () => { const q = inp.value.trim(); if (!q) list = recent.map((t) => items.find((x) => x.t === t)).filter(Boolean).concat(items.filter((x) => x.s === L('command', 'komut'))).slice(0, 40);
    else list = items.map((x) => ({ x, f: fuzzy(q, x.k) })).filter((y) => y.f > 0).sort((a, b) => b.f - a.f).slice(0, 60).map((y) => y.x);
    sel = Math.min(sel, Math.max(0, list.length - 1)); clear(res); if (!q && list.length) res.appendChild(h('div.note', { style: { padding: '4px 10px' } }, L('Recent and frequent commands', 'Son ve sık komutlar')));
    list.forEach((x, i) => res.appendChild(h('div.it' + (i === sel ? '.on' : ''), { onclick: () => runIt(x) }, h('span', x.t), h('span.dimc', x.s)))); res.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); };
  inp.oninput = () => { sel = 0; draw(); }; inp.onkeydown = (e) => { if (e.key === 'ArrowDown') { sel = Math.min(list.length - 1, sel + 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); } else if (e.key === 'Enter' && list[sel]) runIt(list[sel]); else if (e.key === 'Escape') close(); };
  document.body.appendChild(ov); draw(); setTimeout(() => inp.focus(), 0);
}
document.addEventListener('tm-act', (e) => { const id = e.detail; const ev = new KeyboardEvent('keydown', {}); const fn = window.__tmHandlers?.[id]; if (fn) fn(ev); });
