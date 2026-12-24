// Terminal-style workspace: watchlist, detail, bottom panel, analytics, daily training, mistakes, settings, command palette
import { S, L, LL, h, clear, store, history, fmt, btn, seg, favs, setLang, setTheme, setDensity, table, toast, durTxt } from './core.js';
import { skillsDashboard } from './academy.js';
import { dialog } from './keys.js';

let D; // deps from main: {GAMES, MODULES, go, play, render, THEMES, bestOf, fmtScore, cfgOf, aiOpen}
export function initWorkspace(deps) { D = deps; }
const DAY = 86400000;
const EST_MIN = { 'etf-case': 45, 'options-case': 45, 'futures-case': 45, 'prediction-case': 45, 'betting-board': 15, 'trading-game': 8, 'multitasking': 4, 'futures-basis': 10, 'options-mm': 10, 'etf-mm': 10, 'prediction-mm': 10, 'skyline': 8, 'mystery-figure': 8, 'hidden-rules': 6, 'inductive': 12, 'fermi-questions': 10, 'fermi-est': 8, 'event-contracts': 7, 'higher-lower': 8 };
const SKILLS = { market: [['Pricing & fair value', 'Fiyatlama & adil değer'], ['Expected value', 'Beklenen değer'], ['Position sizing', 'Pozisyon boyutu'], ['Mental P&L', 'Zihinsel K/Z']],
  cognitive: [['Attention', 'Dikkat'], ['Working memory', 'Çalışan bellek'], ['Speed under pressure', 'Baskı altında hız'], ['Flexibility', 'Esneklik']],
  numerical: [['Mental arithmetic', 'Zihinden aritmetik'], ['Number sense', 'Sayı hissi'], ['Speed & accuracy', 'Hız & isabet']], prob: [['Probability', 'Olasılık'], ['Bayes', 'Bayes'], ['Combinatorics', 'Kombinatorik']],
  estimation: [['Decomposition', 'Parçalama'], ['Orders of magnitude', 'Büyüklük mertebesi']], trading: [['Desk knowledge', 'Masa bilgisi'], ['Arbitrage', 'Arbitraj'], ['Hedging', 'Hedge'], ['Interview narration', 'Mülakat anlatımı']] };
const modName = (id) => LL(D.MODULES.find((m) => m.id === id)?.name || [id, id]);
const allHist = () => D.GAMES.flatMap((g) => history(g.id).map((r) => ({ ...r, g })));

// ---------- per-game statistics ----------
export function gameStats(g) {
  const hst = history(g.id); const v = hst.map((r) => r.score).filter((x) => isFinite(x)); const n = v.length;
  const avg = n ? v.reduce((a, b) => a + b, 0) / n : null; const best = D.bestOf(g, hst);
  const accs = hst.map((r) => r.acc).filter((x) => isFinite(x)); const rts = hst.map((r) => r.rt).filter((x) => isFinite(x));
  const last = hst.at(-1)?.t || null; const mn = Math.min(...v), mx = Math.max(...v);
  const norm = (x) => (mx === mn ? 0.5 : g.lowerBetter ? (mx - x) / (mx - mn) : (x - mn) / (mx - mn));
  const recent = v.slice(-5), prev = v.slice(-10, -5); const ra = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : null; const pa = prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : null;
  let trend = null; if (ra != null && pa != null && pa !== 0) trend = ((ra - pa) / Math.abs(pa)) * (g.lowerBetter ? -1 : 1);
  const form = n >= 3 ? v.slice(-3).map(norm).reduce((a, b) => a + b, 0) / 3 : null;
  const interval = n === 0 ? 0 : form == null ? 1 : form < 0.4 ? 1 : form < 0.7 ? 3 : 7; const next = last ? last + interval * DAY : Date.now();
  return { n, avg, best, acc: accs.length ? accs.reduce((a, b) => a + b, 0) / accs.length : null, rt: rts.length ? rts.reduce((a, b) => a + b, 0) / rts.length : null, last, trend, form, next, spark: v.slice(-12), dur: hst.filter((r) => r.dur).map((r) => r.dur) };
}
function mini(vals) { const ns = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(ns, 'svg'); s.setAttribute('class', 'mini'); s.setAttribute('viewBox', '0 0 64 14'); if (vals.length < 2) return s;
  const mn = Math.min(...vals), mx = Math.max(...vals) || 1, sp = mx - mn || 1; const p = document.createElementNS(ns, 'polyline'); p.setAttribute('points', vals.map((v, i) => `${(i * 62) / (vals.length - 1) + 1},${13 - ((v - mn) / sp) * 12}`).join(' ')); s.appendChild(p); return s; }
const ago = (t) => { if (!t) return '–'; const d = (Date.now() - t) / DAY; return d < 1 / 24 ? L('now', 'şimdi') : d < 1 ? Math.round(d * 24) + L('h', 's') : Math.round(d) + L('d', 'g'); };
const dueTxt = (t, n) => (!n ? L('new', 'yeni') : t <= Date.now() ? L('due', 'şimdi') : Math.ceil((t - Date.now()) / DAY) + L('d', 'g'));

// ---------- workspace ----------
let filter = 'all', sortK = 'name', sortDir = 1, selId = null, query = '';
export function workspace() {
  const lay = store.get('ws.layout', { L: true, R: true, B: true, lw: 200, rw: 340, bh: 170 });
  const ws = h('div.ws' + (lay.L ? '' : '.noL') + (lay.R ? '' : '.noR') + (lay.B ? '' : '.noB'));
  ws.style.setProperty('--lw', lay.L ? lay.lw + 'px' : '0px'); ws.style.setProperty('--rw', lay.R ? lay.rw + 'px' : '0px'); ws.style.setProperty('--bh', lay.B ? lay.bh + 'px' : '0px');
  const saveLay = () => store.set('ws.layout', lay);
  const tog = (k) => { lay[k] = !lay[k]; saveLay(); D.render(); };
  // left nav
  const navItems = [['all', ['All games', 'Tüm oyunlar'], D.GAMES.length], ['fav', ['Favorites', 'Favoriler'], favs.all().length], ['recent', ['Recent games', 'Son oynananlar'], null], ['sep'],
    ...D.MODULES.map((m) => [m.id, m.name, D.GAMES.filter((g) => g.mod === m.id).length]), ['sep'],
    ['#/daily', ['Daily Training', 'Günlük antrenman']], ['#/mistakes', ['Mistake Review', 'Hata incelemesi'], store.get('mistakes', []).length], ['#/analytics', ['Performance Analytics', 'Performans analizi']],
    ['ai:coach', ['AI Coach', 'AI Koç']], ['ai:interview', ['AI Interviewer', 'AI Mülakatçı']], ['#/settings', ['Settings', 'Ayarlar']], ['#/cards', ['Card view', 'Kart görünümü']]];
  const nav = h('div.nav', navItems.map(([k, n, c]) => k === 'sep' ? h('div.sep') : h('a' + (filter === k ? '.on' : ''), { onclick: () => { if (k.startsWith('#')) D.go(k); else if (k.startsWith('ai:')) D.aiOpen(k.slice(3)); else { filter = k; D.render(); } } }, h('span', LL(n)), c != null ? h('span.c', String(c)) : null)));
  const left = h('section.wl', h('div.wh', L('Navigator', 'Gezgin'), h('span.sp'), h('button', { title: L('Collapse', 'Daralt'), onclick: () => tog('L') }, '«')), nav);
  // center watchlist
  let rows = D.GAMES.map((g) => ({ g, st: gameStats(g) }));
  if (filter === 'fav') rows = rows.filter((r) => favs.has(r.g.id)); else if (filter === 'recent') rows = rows.filter((r) => r.st.last).sort((a, b) => b.st.last - a.st.last).slice(0, 12); else if (filter !== 'all') rows = rows.filter((r) => r.g.mod === filter);
  if (query) rows = rows.filter((r) => (LL(r.g.name) + ' ' + r.g.name.join(' ')).toLowerCase().includes(query.toLowerCase()));
  const COLS = [['fav', '★'], ['name', L('Game', 'Oyun')], ['cat', L('Category', 'Kategori')], ['diff', L('Difficulty', 'Zorluk')], ['dur', L('Duration', 'Süre')], ['n', L('Attempts', 'Deneme')], ['best', L('Best', 'En iyi')], ['avg', L('Average', 'Ortalama')], ['acc', L('Accuracy', 'İsabet')], ['rt', L('Avg RT', 'Ort. RT')], ['trend', L('Trend', 'Trend')], ['last', L('Last played', 'Son oynama')], ['next', L('Next review', 'Sonraki tekrar')], ['go', '']];
  const val = (r, k) => ({ fav: favs.has(r.g.id) ? 0 : 1, name: LL(r.g.name), cat: modName(r.g.mod), diff: D.cfgOf(r.g).preset || '', dur: EST_MIN[r.g.id] || 3, n: r.st.n, best: r.st.best ?? -1e9, avg: r.st.avg ?? -1e9, acc: r.st.acc ?? -1, rt: r.st.rt ?? 1e9, trend: r.st.trend ?? -1e9, last: r.st.last || 0, next: r.st.n ? r.st.next : 0 })[k];
  if (sortK !== 'go') rows.sort((a, b) => { const x = val(a, sortK), y = val(b, sortK); return (x > y ? 1 : x < y ? -1 : 0) * sortDir; });
  if (!selId || !rows.some((r) => r.g.id === selId)) selId = rows[0]?.g.id || null;
  const PL = { easy: L('Easy', 'Kolay'), medium: L('Medium', 'Orta'), hard: L('Hard', 'Zor'), custom: L('Custom', 'Özel'), case9: L('9 screens', '9 ekran'), case13: L('13 screens', '13 ekran') };
  const tb = h('tbody', rows.map((r) => { const st = r.st; const tr = h('tr' + (r.g.id === selId ? '.sel' : ''), { onclick: () => { selId = r.g.id; D.render(); }, ondblclick: () => D.play(r.g, D.cfgOf(r.g)) },
    h('td', h('span.star' + (favs.has(r.g.id) ? '.on' : ''), { onclick: (e) => { e.stopPropagation(); favs.toggle(r.g.id); D.render(); } }, '★')), h('td.nm', LL(r.g.name)), h('td', { style: { fontFamily: 'var(--sans)', color: 'var(--dim)' } }, modName(r.g.mod)),
    h('td', PL[D.cfgOf(r.g).preset] || '–'), h('td', '~' + (EST_MIN[r.g.id] || 3) + L('m', 'dk')), h('td', String(st.n)), h('td.warn', D.fmtScore(r.g, st.best)), h('td', D.fmtScore(r.g, st.avg)),
    h('td', st.acc != null ? Math.round(st.acc * 100) + '%' : '–'), h('td', st.rt != null ? fmt(st.rt / 1000, 2) + 's' : '–'),
    h('td', st.trend != null ? h('span' + (st.trend >= 0 ? '.good' : '.bad'), (st.trend >= 0 ? '▲' : '▼') + Math.round(Math.abs(st.trend) * 100) + '%') : mini(st.spark)), h('td', ago(st.last)), h('td' + (st.n && st.next <= Date.now() ? '.warn' : ''), dueTxt(st.next, st.n)),
    h('td', h('button.btn.sm.pri', { onclick: (e) => { e.stopPropagation(); D.play(r.g, D.cfgOf(r.g)); } }, '▶'))); return tr; }));
  const search = h('input.inp', { placeholder: L('Search games… (Ctrl+K)', 'Oyun ara… (Ctrl+K)'), value: query, style: { height: '20px', padding: '0 6px', fontSize: '11.5px', width: '200px' }, oninput: (e) => { query = e.target.value; const pos = e.target.selectionStart; D.render(); const n = document.querySelector('.ws .wh input'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } } });
  const center = h('section.wc', h('div.wh', L('Watchlist', 'İzleme listesi') + ' · ' + (filter === 'all' ? L('all', 'tümü') : filter === 'fav' ? L('favorites', 'favoriler') : filter === 'recent' ? L('recent', 'son') : modName(filter)), h('span.c', ` (${rows.length})`), h('span.sp'), search,
    h('button', { title: L('Toggle navigator', 'Gezgini aç/kapa'), onclick: () => tog('L') }, '◧'), h('button', { title: L('Toggle detail', 'Detayı aç/kapa'), onclick: () => tog('R') }, '◨'), h('button', { title: L('Toggle bottom panel', 'Alt paneli aç/kapa'), onclick: () => tog('B') }, '⬓')),
    h('table.grid2', h('thead', h('tr', COLS.map(([k, n]) => h('th' + (sortK === k ? '.sorted' : ''), { onclick: () => { if (sortK === k) sortDir = -sortDir; else { sortK = k; sortDir = k === 'name' || k === 'cat' ? 1 : -1; } D.render(); } }, n + (sortK === k ? (sortDir > 0 ? ' ▲' : ' ▼') : ''))))), tb));
  // right detail
  const g = D.GAMES.find((x) => x.id === selId); const right = h('section.wr', h('div.wh', L('Detail', 'Detay'), h('span.sp'), h('button', { onclick: () => tog('R') }, '»')));
  if (g) { const st = gameStats(g); const cfg = D.cfgOf(g); const hst = history(g.id);
    const rec = !st.n ? L('Not played yet: start on Easy or Medium to set a baseline.', 'Henüz oynanmadı: temel seviye için Kolay ya da Orta ile başla.') : st.trend != null && st.trend < -0.05 ? L('Declining: replay on the same settings and read the strategy notes.', 'Düşüşte: aynı ayarlarla tekrar oyna ve strateji notlarını oku.') : st.form != null && st.form > 0.75 ? L('Strong form: move up a difficulty level.', 'Form iyi: bir zorluk seviyesi yükselt.') : L('Keep a steady rhythm: one session per review cycle.', 'Düzenli ritim: her tekrar döngüsünde bir oturum.');
    right.appendChild(h('div.dt', h('h2', LL(g.name)), h('div.dimc', LL(g.blurb)), h('div', { style: { margin: '6px 0' } }, (SKILLS[g.mod] || []).map((s) => h('span.tag', LL(s)))),
      h('div.kv', h('span', L('Category', 'Kategori')), h('span', modName(g.mod)), h('span', L('Difficulty', 'Zorluk')), h('span', PL[cfg.preset] || '–'), h('span', L('Scoring', 'Puanlama')), h('span', LL(g.scoreLabel || ['Score', 'Puan'])),
        h('span', L('Settings', 'Ayarlar')), h('span', { style: { whiteSpace: 'normal', fontSize: '11px' } }, (g.settings || []).filter((s) => !s.show || s.show(cfg)).map((s) => `${LL(s.l)}: ${Array.isArray(cfg[s.k]) ? cfg[s.k].join('/') : cfg[s.k]}`).join(' · ')),
        h('span', L('Sessions', 'Oturum')), h('span', String(st.n)), h('span', L('Best / avg', 'En iyi / ort.')), h('span', `${D.fmtScore(g, st.best)} / ${D.fmtScore(g, st.avg)}`)),
      h('div', { style: { margin: '6px 0' } }, mini(st.spark)),
      hst.length ? table([L('When', 'Ne zaman'), L('Score', 'Puan'), L('Set', 'Ayar')], hst.slice(-5).reverse().map((r) => [ago(r.t), D.fmtScore(g, r.score), r.tag || ''])) : null,
      h('div.note', { style: { margin: '6px 0' } }, h('b', L('Recommended: ', 'Öneri: ')), rec),
      h('div.row', btn(L('Start ▶', 'Başla ▶'), () => D.play(g, cfg), 'pri'), btn(L('Settings & rules', 'Ayarlar & kurallar'), () => D.go('#/g/' + g.id), 'sm'), btn(L('Ask AI', 'AI\'a sor'), () => D.aiOpen('coach'), 'sm')))); }
  // bottom
  const bt = store.get('ws.btab', 'recent'); const bottom = h('section.wb', h('div.wh', ...[['recent', L('Recent sessions', 'Son oturumlar')], ['activity', L('Activity', 'Aktivite')], ['recs', L('Recommendations', 'Öneriler')]].map(([k, n]) => h('button', { style: { color: bt === k ? 'var(--acc)' : '' }, onclick: () => { store.set('ws.btab', k); D.render(); } }, n)), h('span.sp'), h('button', { onclick: () => tog('B') }, '▾')));
  const all = allHist().sort((a, b) => b.t - a.t);
  if (bt === 'recent') bottom.appendChild(all.length ? h('table.grid2', h('tbody', all.slice(0, 20).map((r) => h('tr', { onclick: () => { selId = r.g.id; D.render(); } }, h('td.nm', LL(r.g.name)), h('td', ago(r.t)), h('td', D.fmtScore(r.g, r.score)), h('td', r.tag || ''), h('td', r.dur ? durTxt(r.dur) : ''))))) : h('div.note', { style: { padding: '8px' } }, L('No sessions yet.', 'Henüz oturum yok.')));
  else if (bt === 'activity') { const days = 60; const cnt = Array(days).fill(0); const now = Date.now(); for (const r of all) { const d = Math.floor((now - r.t) / DAY); if (d < days) cnt[days - 1 - d]++; } const mx = Math.max(1, ...cnt);
    bottom.appendChild(h('div', { style: { padding: '8px' } }, h('div.bars', cnt.map((c) => h('div', { title: String(c), style: { height: (100 * c) / mx + '%' } }))), h('div.note', L(`Sessions per day, last ${days} days · total ${all.length}`, `Gün başı oturum, son ${days} gün · toplam ${all.length}`)))); }
  else bottom.appendChild(h('div', { style: { padding: '8px' } }, plan(15).map((p) => h('div', { style: { fontSize: '12px', margin: '2px 0' } }, h('b', LL(p.g.name)), ' — ', h('span.dimc', p.why)))));
  ws.append(left, center, right, bottom);
  // splitters (drag to resize)
  const mk = (side) => { const sp = h('div.splitter', { style: side === 'L' ? { left: 0, top: 0, bottom: 0, width: '4px', cursor: 'col-resize' } : side === 'R' ? { left: 0, top: 0, bottom: 0, width: '4px', cursor: 'col-resize' } : { left: 0, right: 0, top: 0, height: '4px', cursor: 'row-resize' } });
    sp.onpointerdown = (e) => { e.preventDefault(); const x0 = e.clientX, y0 = e.clientY, w0 = lay.lw, r0 = lay.rw, b0 = lay.bh;
      const mv = (ev) => { if (side === 'L') { lay.lw = Math.max(140, Math.min(360, w0 + ev.clientX - x0)); ws.style.setProperty('--lw', lay.lw + 'px'); } else if (side === 'R') { lay.rw = Math.max(240, Math.min(620, r0 - (ev.clientX - x0))); ws.style.setProperty('--rw', lay.rw + 'px'); } else { lay.bh = Math.max(80, Math.min(500, b0 - (ev.clientY - y0))); ws.style.setProperty('--bh', lay.bh + 'px'); } };
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); saveLay(); }; window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); }; return sp; };
  center.appendChild(Object.assign(mk('L'), {})); right.appendChild(mk('R')); bottom.appendChild(mk('B'));
  center.querySelector('.splitter').style.left = '0';
  // keyboard navigation
  ws.tabIndex = 0; ws.addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; const i = rows.findIndex((r) => r.g.id === selId);
    if (e.key === 'ArrowDown' && i < rows.length - 1) { selId = rows[i + 1].g.id; D.render(); } else if (e.key === 'ArrowUp' && i > 0) { selId = rows[i - 1].g.id; D.render(); } else if (e.key === 'Enter' && g) D.play(g, D.cfgOf(g)); else if (e.key.toLowerCase() === 'f' && g) { favs.toggle(g.id); D.render(); } });
  setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) ws.focus({ preventScroll: true }); }, 0);
  return ws;
}

// ---------- training plan ----------
export function plan(minutes) {
  const st = D.GAMES.filter((g) => !g.caseDef || minutes >= 45).map((g) => ({ g, s: gameStats(g) })); const out = []; let left = minutes; const used = new Set();
  const take = (arr, why) => { for (const x of arr) { if (left <= 0) return; if (used.has(x.g.id)) continue; const m = Math.min(EST_MIN[x.g.id] || 3, Math.max(2, left)); out.push({ g: x.g, min: m, why: why(x) }); used.add(x.g.id); left -= m; } };
  take(st.filter((x) => x.s.trend != null && x.s.trend < -0.05).sort((a, b) => a.s.trend - b.s.trend), (x) => L(`declining ${Math.round(x.s.trend * 100)}% over the last 5 sessions`, `son 5 oturumda %${Math.round(-x.s.trend * 100)} düşüş`));
  const mist = store.get('mistakes', []); const mc = {}; mist.slice(-200).forEach((m) => (mc[m.g] = (mc[m.g] || 0) + 1));
  take(st.filter((x) => mc[x.g.id]).sort((a, b) => mc[b.g.id] - mc[a.g.id]), (x) => L(`${mc[x.g.id]} recent mistakes to revisit`, `tekrar edilecek ${mc[x.g.id]} yeni hata`));
  take(st.filter((x) => x.s.n && x.s.next <= Date.now()).sort((a, b) => a.s.next - b.s.next), () => L('due for spaced review', 'aralıklı tekrar zamanı geldi'));
  take(st.filter((x) => x.s.form != null && x.s.form < 0.5).sort((a, b) => a.s.form - b.s.form), (x) => L(`weak recent form (${Math.round(x.s.form * 100)}% of your range)`, `son form zayıf (aralığının %${Math.round(x.s.form * 100)}'i)`));
  take(R_shuffle(st.filter((x) => !x.s.n)), () => L('not played yet: build a baseline', 'henüz oynanmadı: temel seviye oluştur'));
  take(st.slice().sort((a, b) => (a.s.last || 0) - (b.s.last || 0)), () => L('longest since last played', 'en uzun süredir oynanmayan'));
  return out;
}
function R_shuffle(a) { return a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]); }

export function dailyPage() {
  const w = h('div.wrap'); const mins = store.get('plan.min', 15);
  const draw = (m) => { store.set('plan.min', m); clear(w); w.append(h('h1', L('Daily Training', 'Günlük antrenman')), h('div.sub', L('A personalised session built from your declining skills, recent mistakes, due reviews, weak form and unplayed games. Each item says why it was chosen.', 'Düşen becerilerinden, son hatalarından, zamanı gelen tekrarlardan, zayıf formdan ve oynanmamış oyunlardan kişisel bir seans. Her maddenin neden seçildiği yazar.')),
    h('div.row', { style: { margin: '10px 0' } }, seg([5, 10, 15, 30, 60].map((v) => ({ v, l: [v + ' min', v + ' dk'] })), m, draw), h('input.inp', { type: 'number', min: 3, max: 240, value: m, style: { width: '80px' }, onchange: (e) => draw(Math.max(3, +e.target.value || 15)) }), h('span.dimc', L('custom minutes', 'özel dakika'))));
    const p = plan(m); w.appendChild(h('table.grid2', h('thead', h('tr', h('th', '#'), h('th', L('Game', 'Oyun')), h('th', L('Minutes', 'Dakika')), h('th', L('Why', 'Neden')), h('th', ''))),
      h('tbody', p.map((x, i) => h('tr', h('td', String(i + 1)), h('td.nm', LL(x.g.name)), h('td', String(x.min)), h('td', { style: { fontFamily: 'var(--sans)', textAlign: 'left' } }, x.why), h('td', h('button.btn.sm.pri', { onclick: () => D.play(x.g, D.cfgOf(x.g)) }, '▶'))))))); };
  draw(mins); return w;
}

// ---------- mistakes ----------
export function mistakesPage() {
  const w = h('div.wrap'); const m = store.get('mistakes', []).slice().reverse();
  w.append(h('h1', L('Mistake Review', 'Hata incelemesi')), h('div.sub', L(`${m.length} recorded mistakes (wrong or skipped answers). Retry the game to drill the same kind of question.`, `${m.length} kayıtlı hata (yanlış ya da geçilen cevaplar). Aynı tür soruyu çalışmak için oyunu tekrar aç.`)));
  const by = {}; m.forEach((x) => (by[x.g] = by[x.g] || []).push(x));
  for (const [gid, arr] of Object.entries(by)) { const g = D.GAMES.find((x) => x.id === gid); if (!g) continue;
    w.appendChild(h('details.fold', h('summary', `${LL(g.name)} · ${arr.length}`), h('div', h('div.row', { style: { margin: '4px 0' } }, btn(L('Retry this game', 'Bu oyunu tekrar oyna'), () => D.play(g, D.cfgOf(g)), 'sm pri'), btn(L('Ask AI about these', 'Bunları AI\'a sor'), () => D.aiOpen('coach'), 'sm')),
      table([L('When', 'Ne zaman'), L('Question', 'Soru'), L('Answer', 'Cevap'), L('You', 'Sen')], arr.slice(0, 40).map((x) => [ago(x.t), x.q, x.a, x.y]))))); }
  if (!m.length) w.appendChild(h('div.note', L('No mistakes recorded yet.', 'Henüz kayıtlı hata yok.')));
  if (m.length) w.appendChild(btn(L('Clear mistake list', 'Hata listesini temizle'), () => { if (confirmBox()) { store.set('mistakes', []); D.render(); } }, 'sm'));
  return w;
}
const confirmBox = () => window.confirm(L('Clear the mistake list? Session history is kept.', 'Hata listesi temizlensin mi? Oturum geçmişi korunur.'));

// ---------- analytics ----------
export function analyticsPage() {
  const w = h('div.wrap'); const all = allHist(); const now = Date.now();
  const inP = (d) => all.filter((r) => now - r.t < d * DAY).length;
  w.append(h('h1', L('Performance Analytics', 'Performans analizi')), h('div.sub', L('All data stays on this device.', 'Tüm veriler bu cihazda kalır.')));
  w.appendChild(h('div.row', { style: { gap: '22px', margin: '10px 0' } }, ...[[L('Today', 'Bugün'), inP(1)], [L('7 days', '7 gün'), inP(7)], [L('30 days', '30 gün'), inP(30)], [L('All time', 'Tümü'), all.length], [L('Games played', 'Oynanan oyun'), new Set(all.map((r) => r.g.id)).size + '/' + D.GAMES.length], [L('Training time', 'Antrenman süresi'), fmt(all.reduce((a, r) => a + (r.dur || 0), 0) / 3600000, 1) + L('h', 's')]].map(([k, v]) => h('div.stat', h('div.stat-v', String(v)), h('div.stat-l', k)))));
  w.append(h('h2', L('Skills', 'Beceriler')), skillsDashboard(D.GAMES, D.go));
  // by category
  const cat = D.MODULES.map((m) => { const gs = D.GAMES.filter((g) => g.mod === m.id).map((g) => gameStats(g)); const f = gs.filter((s) => s.form != null).map((s) => s.form); return [LL(m.name), String(gs.reduce((a, s) => a + s.n, 0)), f.length ? Math.round((100 * f.reduce((a, b) => a + b, 0)) / f.length) + '%' : '–', String(gs.filter((s) => s.n).length) + '/' + gs.length]; });
  w.append(h('h2', L('By category', 'Kategoriye göre')), table([L('Category', 'Kategori'), L('Sessions', 'Oturum'), L('Recent form', 'Son form'), L('Games tried', 'Denenen oyun')], cat, 'nums'));
  // weakness ranking + improving/deteriorating
  const st = D.GAMES.map((g) => ({ g, s: gameStats(g) })).filter((x) => x.s.n);
  const weak = st.filter((x) => x.s.form != null).sort((a, b) => a.s.form - b.s.form).slice(0, 8), up = st.filter((x) => x.s.trend > 0.05).sort((a, b) => b.s.trend - a.s.trend), down = st.filter((x) => x.s.trend < -0.05).sort((a, b) => a.s.trend - b.s.trend);
  const slow = st.filter((x) => x.s.rt != null && x.s.acc != null && x.s.acc > 0.8).sort((a, b) => b.s.rt - a.s.rt).slice(0, 5);
  w.append(h('h2', L('Weakness ranking', 'Zayıflık sıralaması')), weak.length ? table([L('Game', 'Oyun'), L('Recent form (0–100% of your own range)', 'Son form (kendi aralığının %0–100\'ü)'), L('Sessions', 'Oturum')], weak.map((x) => [LL(x.g.name), Math.round(x.s.form * 100) + '%', String(x.s.n)]), 'nums') : h('div.note', L('Needs at least 3 sessions per game.', 'Oyun başına en az 3 oturum gerekir.')),
    h('div.lobby', { style: { marginTop: '10px' } }, h('div', h('h3.good', L('Improving', 'Gelişen')), up.length ? table(null, up.map((x) => [LL(x.g.name), '▲' + Math.round(x.s.trend * 100) + '%'])) : h('div.note', '–')), h('div', h('h3.bad', L('Deteriorating', 'Gerileyen')), down.length ? table(null, down.map((x) => [LL(x.g.name), '▼' + Math.round(-x.s.trend * 100) + '%'])) : h('div.note', '–'))),
    h('h3', L('Correct but slow', 'Doğru ama yavaş')), slow.length ? table(null, slow.map((x) => [LL(x.g.name), fmt(x.s.rt / 1000, 2) + 's', Math.round(x.s.acc * 100) + '%'])) : h('div.note', L('Recorded for games that report response times.', 'Tepki süresi raporlayan oyunlar için kaydedilir.')));
  // per game table + personal records
  w.append(h('h2', L('By game', 'Oyuna göre')), table([L('Game', 'Oyun'), L('Sessions', 'Oturum'), L('Best', 'En iyi'), L('Average', 'Ortalama'), L('Trend', 'Trend'), L('Last', 'Son')], st.sort((a, b) => b.s.n - a.s.n).map((x) => [LL(x.g.name), String(x.s.n), D.fmtScore(x.g, x.s.best), D.fmtScore(x.g, x.s.avg), x.s.trend != null ? (x.s.trend >= 0 ? '▲' : '▼') + Math.round(Math.abs(x.s.trend) * 100) + '%' : '–', ago(x.s.last)]), 'nums'));
  // error heat by category from mistakes
  const mist = store.get('mistakes', []); if (mist.length) { const c = {}; mist.forEach((m) => (c[m.g] = (c[m.g] || 0) + 1)); w.append(h('h2', L('Error heatmap (mistakes by game)', 'Hata ısı haritası (oyuna göre hata)')), h('div.chips', Object.entries(c).sort((a, b) => b[1] - a[1]).map(([gid, n]) => { const g = D.GAMES.find((x) => x.id === gid); const a = Math.min(1, n / 20); return h('span.chip', { style: { background: `rgba(255,82,99,${0.1 + a * 0.6})`, color: 'var(--tx)' } }, `${g ? LL(g.name) : gid} ${n}`); }))); }
  return w;
}

// ---------- settings, backup / restore ----------
const SCHEMA = 2;
export function settingsPage() {
  const w = h('div.wrap'); const ai = store.get('ai.enabled', false), off = store.get('offline', false);
  const row = (k, c) => h('div.f-row', h('span.fl', k), c);
  w.append(h('h1', L('Settings', 'Ayarlar')), h('div.panel', h('div.panel-h', L('Display', 'Görünüm')),
    row(L('Language', 'Dil'), seg([{ v: 'tr', l: ['Türkçe', 'Türkçe'] }, { v: 'en', l: ['English', 'English'] }], S.lang, (v) => { setLang(v); D.render(); })),
    row(L('Theme', 'Tema'), seg(D.THEMES.map(([v, n]) => ({ v, l: [n, n] })), S.theme, (v) => { setTheme(v); })),
    row(L('Density', 'Yoğunluk'), seg([{ v: 'compact', l: ['Compact', 'Sıkı'] }, { v: 'comfortable', l: ['Comfortable', 'Rahat'] }], S.density, (v) => setDensity(v))),
    row(L('On-screen number keypad', 'Ekran sayı tuş takımı'), seg([{ v: false, l: ['Auto (touch screens)', 'Otomatik (dokunmatik)'] }, { v: true, l: ['Always', 'Her zaman'] }], store.get('keypad', false), (v) => store.set('keypad', v))),
    row(L('Home view', 'Ana görünüm'), seg([{ v: 'ws', l: ['Terminal workspace', 'Terminal çalışma alanı'] }, { v: 'cards', l: ['Cards', 'Kartlar'] }], store.get('homeView', 'ws'), (v) => store.set('homeView', v)))),
    h('div.panel', h('div.panel-h', L('AI and network', 'AI ve ağ')),
      row(L('AI features (off by default)', 'AI özellikleri (varsayılan kapalı)'), seg([{ v: true, l: ['On', 'Açık'] }, { v: false, l: ['Off', 'Kapalı'] }], ai, (v) => { store.set('ai.enabled', v); D.render(); })),
      row(L('Offline mode (blocks every network request)', 'Çevrimdışı mod (tüm ağ isteklerini engeller)'), seg([{ v: true, l: ['On', 'Açık'] }, { v: false, l: ['Off', 'Kapalı'] }], off, (v) => { store.set('offline', v); D.render(); })),
      h('div.note', L('No telemetry, analytics or cloud sync exists in this app. The only network request is an AI message you send yourself, to api.anthropic.com.', 'Bu uygulamada telemetri, analitik ya da bulut senkronu yok. Tek ağ isteği, senin gönderdiğin bir AI mesajıdır ve api.anthropic.com\'a gider.'))),
    h('div.panel', h('div.panel-h', L('Data: backup, restore, integrity', 'Veri: yedek, geri yükleme, bütünlük')), dataTools()));
  return w;
}
export function snapshot() { const data = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('tdk.') && !k.startsWith('tdk.ai.key')) data[k] = localStorage.getItem(k); } return { app: 'spread-desk', schema: SCHEMA, at: new Date().toISOString(), data }; }
export function integrity() { let sessions = 0, bad = 0, dups = 0; for (const g of D.GAMES) { const hst = history(g.id); const seen = new Set(); for (const r of hst) { sessions++; if (!isFinite(r.t)) bad++; const k = r.t + '|' + r.score; if (seen.has(k)) dups++; seen.add(k); } } return { sessions, bad, dups }; }
export function dataTools() {
  const msg = h('div.note');
  const exp = () => { const txt = JSON.stringify(snapshot(), null, 1); const name = `TraderMathGames-backup-${new Date().toISOString().slice(0, 10)}.json`;
    // v1.8: the Android WebView ignores <a download>; there the backup is shown as text with Copy / Share so it can be saved through the OS
    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) { const ta = h('textarea.inp', { readOnly: true, style: { width: '100%', height: '160px', fontFamily: 'var(--mono)', fontSize: '11px' } }, txt);
      dialog(L('Backup (copy and keep it safe)', 'Yedek (kopyala ve güvenli bir yerde sakla)'), h('div', h('div.note', L(`${(txt.length / 1024).toFixed(0)} KB · API key excluded. Copy, then paste it into a file (e.g. Google Drive, Files) named ${name}. Import accepts the pasted text too.`, `${(txt.length / 1024).toFixed(0)} KB · API anahtarı hariç. Kopyala, sonra ${name} adlı bir dosyaya yapıştır (Drive, Dosyalar vb.). İçe aktarma yapıştırılan metni de kabul eder.`)), ta),
        [[L('Copy', 'Kopyala'), () => { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast(L('Copied.', 'Kopyalandı.')), () => { ta.select(); document.execCommand('copy'); toast(L('Copied.', 'Kopyalandı.')); }); }, 'pri']]); msg.textContent = L('Backup ready to copy (API key excluded).', 'Yedek kopyalanmaya hazır (API anahtarı hariç).'); return; }
    const blob = new Blob([txt], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); a.remove(); msg.textContent = L('Backup exported (API key excluded).', 'Yedek dışa aktarıldı (API anahtarı hariç).'); };
  const auto = () => { store.set('autobackup', snapshot()); msg.textContent = L('Local restore point saved.', 'Yerel geri yükleme noktası kaydedildi.'); };
  const file = h('input', { type: 'file', accept: '.json,application/json,text/plain', style: { display: 'none' }, onchange: (e) => { const f = e.target.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => { importFlow(fr.result, msg); e.target.value = ''; }; fr.readAsText(f); } });
  const paste = () => { const ta = h('textarea.inp', { style: { width: '100%', height: '140px' }, placeholder: L('Paste the backup text here', 'Yedek metnini buraya yapıştır') }); dialog(L('Import from text', 'Metinden içe aktar'), ta, [[L('Continue', 'Devam'), () => importFlow(ta.value, msg), 'pri']]); setTimeout(() => ta.focus(), 0); };
  const chk = () => { const r = integrity(); msg.textContent = L(`Integrity: ${r.sessions} sessions, ${r.bad} invalid, ${r.dups} duplicates.`, `Bütünlük: ${r.sessions} oturum, ${r.bad} geçersiz, ${r.dups} tekrar.`); };
  const dedupe = () => { let n = 0; for (const g of D.GAMES) { const hst = history(g.id); const seen = new Set(); const keep = hst.filter((r) => { const k = r.t + '|' + r.score; if (seen.has(k)) { n++; return false; } seen.add(k); return isFinite(r.t); }); store.set('hist.' + g.id, keep); } msg.textContent = L(`Removed ${n} duplicates.`, `${n} tekrar kaldırıldı.`); };
  const restoreAuto = () => { const s = store.get('autobackup', null); if (!s) { msg.textContent = L('No restore point yet.', 'Henüz geri yükleme noktası yok.'); return; } const r = importData(s); msg.textContent = L(`Restore point merged: ${r.added} sessions added.`, `Geri yükleme noktası birleştirildi: ${r.added} oturum eklendi.`); };
  return h('div', h('div.row', btn(L('Export backup', 'Yedeği dışa aktar'), exp, 'sm pri'), btn(L('Import / restore', 'İçe aktar / geri yükle'), () => file.click(), 'sm'), btn(L('Import from text', 'Metinden içe aktar'), paste, 'sm'), btn(L('Save restore point', 'Geri yükleme noktası kaydet'), auto, 'sm'), btn(L('Restore point', 'Geri yükleme noktası'), restoreAuto, 'sm'), btn(L('Integrity check', 'Bütünlük kontrolü'), chk, 'sm'), btn(L('Remove duplicates', 'Tekrarları kaldır'), dedupe, 'sm')), file, msg);
}
// v1.8: import is two-step: validate the whole file, show what would change, then merge (safe) or replace (after a restore point)
export function previewImport(snap) {
  if (!snap || snap.app !== 'spread-desk' || typeof snap.data !== 'object') throw new Error(L('Not a Trader Math Games backup.', 'Trader Math Games yedeği değil.'));
  let sess = 0, dup = 0, mist = 0, cardsN = 0, keysNew = 0, keysKept = 0;
  for (const [k, v] of Object.entries(snap.data)) { if (k.startsWith('tdk.ai.key')) continue; if (typeof v !== 'string') throw new Error(L(`Damaged entry: ${k}`, `Bozuk kayıt: ${k}`));
    if (k.startsWith('tdk.hist.')) { let arr; try { arr = JSON.parse(v); } catch { throw new Error(L(`Damaged history: ${k}`, `Bozuk geçmiş: ${k}`)); } if (!Array.isArray(arr)) throw new Error(L(`Damaged history: ${k}`, `Bozuk geçmiş: ${k}`)); const seen = new Set(JSON.parse(localStorage.getItem(k) || '[]').map((r) => r.t + '|' + r.score)); for (const r of arr) { if (!r || !isFinite(r.t)) throw new Error(L(`Damaged session in ${k}`, `${k} içinde bozuk oturum`)); if (seen.has(r.t + '|' + r.score)) dup++; else { sess++; seen.add(r.t + '|' + r.score); } } }
    else if (k === 'tdk.mistakes') { const cur = new Set(JSON.parse(localStorage.getItem(k) || '[]').map((m) => m.id || m.t + m.q)); for (const m of JSON.parse(v)) if (!cur.has(m.id || m.t + m.q)) mist++; }
    else if (k === 'tdk.cards') { const cur = new Set(JSON.parse(localStorage.getItem(k) || '[]').map((c) => c.id)); for (const c of JSON.parse(v)) if (!cur.has(c.id)) cardsN++; }
    else if (localStorage.getItem(k) == null) keysNew++; else keysKept++; }
  return { sess, dup, mist, cards: cardsN, keysNew, keysKept, at: snap.at };
}
function importFlow(text, msg) { let snap, pv; try { snap = JSON.parse(String(text).trim()); pv = previewImport(snap); } catch (er) { msg.textContent = '⚠ ' + (er.message || er) + ' ' + L('Nothing was changed.', 'Hiçbir şey değiştirilmedi.'); return; }
  dialog(L('Import backup', 'Yedeği içe aktar'), h('div', h('div.note', L(`Backup from ${pv.at ? new Date(pv.at).toLocaleString(window.__loc && window.__loc()) : '?'}.`, `${pv.at ? new Date(pv.at).toLocaleString(window.__loc && window.__loc()) : '?'} tarihli yedek.`)),
    h('ul', h('li', L(`${pv.sess} new sessions (${pv.dup} already here, skipped)`, `${pv.sess} yeni oturum (${pv.dup} tanesi zaten var, atlanır)`)), h('li', L(`${pv.mist} new mistakes, ${pv.cards} new flashcards`, `${pv.mist} yeni hata, ${pv.cards} yeni kart`)), h('li', L(`${pv.keysNew} settings added; ${pv.keysKept} of your current settings kept`, `${pv.keysNew} ayar eklenir; mevcut ${pv.keysKept} ayarın korunur`))),
    h('div.note', L('Merge keeps everything you have and adds what is missing. Replace first saves a restore point, then makes this device match the backup.', 'Birleştir, sende olan her şeyi korur ve eksikleri ekler. Değiştir, önce bir geri yükleme noktası kaydeder, sonra bu cihazı yedekle aynı yapar.'))),
    [[L('Merge (safe)', 'Birleştir (güvenli)'), () => { const r = importData(snap); msg.textContent = L(`Merged: ${r.added} sessions added, ${r.skipped} duplicates skipped, ${r.keys} settings.`, `Birleştirildi: ${r.added} oturum eklendi, ${r.skipped} tekrar atlandı, ${r.keys} ayar.`); }, 'pri'],
     [L('Replace…', 'Değiştir…'), () => { store.set('autobackup', snapshot()); const keep = localStorage.getItem('tdk.ai.key'); const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('tdk.') && k !== 'tdk.autobackup' && !k.startsWith('tdk.ai.key')) ks.push(k); } ks.forEach((k) => localStorage.removeItem(k)); for (const [k, v] of Object.entries(snap.data)) if (!k.startsWith('tdk.ai.key') && k !== 'tdk.autobackup') localStorage.setItem(k, v); if (keep != null) localStorage.setItem('tdk.ai.key', keep); msg.textContent = L('Replaced. Your previous data is kept as a restore point.', 'Değiştirildi. Önceki verin geri yükleme noktası olarak duruyor.'); }]]); }
export function importData(snap) { previewImport(snap); // validates everything before the first write
  if (!snap || snap.app !== 'spread-desk' || typeof snap.data !== 'object') throw new Error(L('Not a Trader Math Games backup.', 'Trader Math Games yedeği değil.'));
  let added = 0, skipped = 0, keys = 0;
  for (const [k, v] of Object.entries(snap.data)) {
    if (k.startsWith('tdk.ai.key')) continue;
    if (k.startsWith('tdk.hist.')) { const cur = JSON.parse(localStorage.getItem(k) || '[]'); const seen = new Set(cur.map((r) => r.t + '|' + r.score)); for (const r of JSON.parse(v)) { const kk = r.t + '|' + r.score; if (seen.has(kk)) { skipped++; continue; } seen.add(kk); cur.push(r); added++; } cur.sort((a, b) => a.t - b.t); localStorage.setItem(k, JSON.stringify(cur)); }
    else if (k === 'tdk.mistakes') { const cur = JSON.parse(localStorage.getItem(k) || '[]'); const seen = new Set(cur.map((m) => m.id || m.t + m.q)); for (const m of JSON.parse(v)) if (!seen.has(m.id || m.t + m.q)) { cur.push(m); seen.add(m.id || m.t + m.q); } localStorage.setItem(k, JSON.stringify(cur.slice(-500))); }
    else if (k === 'tdk.cards') { const cur = JSON.parse(localStorage.getItem(k) || '[]'); const seen = new Set(cur.map((c) => c.id)); for (const c of JSON.parse(v)) if (!seen.has(c.id)) { cur.push(c); seen.add(c.id); } localStorage.setItem(k, JSON.stringify(cur)); }
    else { if (localStorage.getItem(k) == null) { localStorage.setItem(k, v); keys++; } }
  }
  return { added, skipped, keys };
}
// versioned data migration (runs at start-up)
export function migrate() { const v = store.get('schema', 1); if (v < 2) { try { store.set('autobackup', snapshot()); } catch {} store.set('schema', 2); } }

// ---------- command palette ----------
export function palette() {
  const items = [...D.GAMES.map((g) => ({ t: LL(g.name), s: modName(g.mod), run: () => D.play(g, D.cfgOf(g)) })), ...D.GAMES.map((g) => ({ t: LL(g.name) + ' · ' + L('settings & rules', 'ayarlar & kurallar'), s: L('lobby', 'lobi'), run: () => D.go('#/g/' + g.id) })),
    { t: L('Home workspace', 'Ana çalışma alanı'), s: '', run: () => D.go('#/') }, { t: L('Daily Training', 'Günlük antrenman'), s: '', run: () => D.go('#/daily') }, { t: L('Mistake Review', 'Hata incelemesi'), s: '', run: () => D.go('#/mistakes') }, { t: L('Performance Analytics', 'Performans analizi'), s: '', run: () => D.go('#/analytics') }, { t: L('Settings', 'Ayarlar'), s: '', run: () => D.go('#/settings') },
    { t: 'AI Coach / AI Koç', s: 'AI', run: () => D.aiOpen('coach') }, { t: 'AI Interviewer / AI Mülakatçı', s: 'AI', run: () => D.aiOpen('interview') }, ...D.THEMES.map(([v, n]) => ({ t: L('Theme: ', 'Tema: ') + n, s: '', run: () => setTheme(v) })), { t: 'Language: English', s: '', run: () => { setLang('en'); D.render(); } }, { t: 'Dil: Türkçe', s: '', run: () => { setLang('tr'); D.render(); } }];
  let sel = 0, list = items; const box = h('div'); const inp = h('input', { placeholder: L('Type a game or command…', 'Oyun ya da komut yaz…') }); const res = h('div', { style: { overflow: 'auto' } });
  const close = () => ov.remove(); const ov = h('div.pal', { onclick: (e) => { if (e.target === ov) close(); } }, h('div', inp, res));
  const draw = () => { const q = inp.value.toLowerCase(); list = items.filter((i) => (i.t + ' ' + i.s).toLowerCase().includes(q)).slice(0, 40); sel = Math.min(sel, Math.max(0, list.length - 1)); clear(res); list.forEach((it, i) => res.appendChild(h('div.it' + (i === sel ? '.on' : ''), { onclick: () => { close(); it.run(); } }, h('span', it.t), h('span.dimc', it.s)))); };
  inp.oninput = () => { sel = 0; draw(); }; inp.onkeydown = (e) => { if (e.key === 'ArrowDown') { sel = Math.min(list.length - 1, sel + 1); draw(); e.preventDefault(); } else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); } else if (e.key === 'Enter' && list[sel]) { close(); list[sel].run(); } else if (e.key === 'Escape') close(); };
  document.body.appendChild(ov); draw(); setTimeout(() => inp.focus(), 0);
}
