// Academy: per-game professional lobby with tabs (overview, tutorial, demo, rulebook, scoring, strategies,
// mathematics, practice, performance, history, AI), tutorial runner, demo player, mastery levels.
import { S, L, LL, h, clear, store, history, fmt, btn, seg, stat, table, sparkline, durTxt } from './core.js';
import { mathify, tex, watchMath } from './tex.js';
import { lineChart, barChart, histogram, rolling } from './charts.js';
import { GUIDES } from './guides/index.js';

let D; // deps from main: { go, play, practise, openAiWith, fmtScore, bestOf, rulesFor, MODULES }
export function initAcademy(deps) { D = deps; }
export const guideOf = (g) => GUIDES[g.id] || null;
export const practiceHist = (id) => store.get('prac.' + id, []);
export const tutState = (id) => store.get('tut.' + id, { step: 0, passed: {}, ready: null, attempts: 0 });
const T = (p) => (p == null ? '' : Array.isArray(p) ? LL(p) : p);
const P = (p, cls = '') => h('p' + cls, T(p));
const sect = (title, ...kids) => h('div.ac-sec', h('div.ac-h', title), ...kids);

// ---------- mastery (transparent, own-history only; targets are app training targets, not external rankings) ----------
export const LEVELS = [['Untrained', 'Eğitimsiz'], ['Beginner', 'Başlangıç'], ['Developing', 'Gelişiyor'], ['Competent', 'Yetkin'], ['Advanced', 'İleri'], ['Expert', 'Uzman'], ['Mastered', 'Ustalaşmış']];
const days = (a) => new Set(a.map((r) => new Date(r.t).toDateString())).size;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export function mastery(g) {
  const hst = history(g.id).filter((r) => Number.isFinite(r.score)); const G = guideOf(g); const tg = G?.targets; const lb = !!g.lowerBetter;
  const beats = (v, t) => (lb ? v <= t : v >= t);
  const lastK = (k) => hst.slice(-k).map((r) => r.score); const accs = hst.slice(-5).map((r) => r.acc).filter(Number.isFinite);
  const cv = (() => { const v = lastK(5); if (v.length < 5) return NaN; const m = avg(v); const sd = Math.sqrt(avg(v.map((x) => (x - m) ** 2))); return Math.abs(m) > 1e-9 ? sd / Math.abs(m) : NaN; })();
  const gapOk = (() => { for (let i = 1; i < hst.length; i++) if (hst[i].t - hst[i - 1].t >= 7 * 864e5 && tg && beats(hst[i].score, tg.advanced)) return true; return false; })();
  const perf = (k, key) => (tg ? beats(avg(lastK(k)), tg[key]) : accs.length ? avg(accs) >= { competent: 0.8, advanced: 0.88, expert: 0.93, mastered: 0.96 }[key] : false);
  const perfTxt = (k, key) => (tg ? L(`average of last ${k} ${lb ? '≤' : '≥'} ${fmt(tg[key], 1, { trim: true })} (${LL(g.scoreLabel || ['score', 'puan'])})`, `son ${k} ortalaması ${lb ? '≤' : '≥'} ${fmt(tg[key], 1, { trim: true })} (${LL(g.scoreLabel || ['score', 'puan'])})`) : L(`recent accuracy ≥ ${Math.round({ competent: 80, advanced: 88, expert: 93, mastered: 96 }[key])}%`, `son isabet ≥ %${Math.round({ competent: 80, advanced: 88, expert: 93, mastered: 96 }[key])}`));
  const crit = [
    [[L('1 scored session', '1 puanlı oturum'), hst.length >= 1]],
    [[L('3 sessions', '3 oturum'), hst.length >= 3], [L('on 2 different days', '2 farklı günde'), days(hst) >= 2]],
    [[L('5 sessions on 3 days', '3 günde 5 oturum'), hst.length >= 5 && days(hst) >= 3], [perfTxt(5, 'competent'), perf(5, 'competent')]],
    [[L('10 sessions on 5 days', '5 günde 10 oturum'), hst.length >= 10 && days(hst) >= 5], [perfTxt(5, 'advanced'), perf(5, 'advanced')], [L('consistency: variation of last 5 ≤ 25%', 'tutarlılık: son 5 değişkenliği ≤ %25'), Number.isFinite(cv) && cv <= 0.25]],
    [[L('20 sessions on 8 days', '8 günde 20 oturum'), hst.length >= 20 && days(hst) >= 8], [perfTxt(10, 'expert'), perf(10, 'expert')], [L('at least 5 sessions on Hard or Custom', 'en az 5 oturum Zor ya da Özel ayarda'), hst.filter((r) => r.ck === 'hard' || r.ck === 'custom').length >= 5]],
    [[L('30 sessions on 12 days', '12 günde 30 oturum'), hst.length >= 30 && days(hst) >= 12], [perfTxt(10, 'mastered'), perf(10, 'mastered')], [L('retention: an Advanced-level score after a 7-day break', 'kalıcılık: 7 günlük aradan sonra İleri seviye puan'), tg ? gapOk : hst.length >= 30]],
  ];
  let lvl = 0; for (let i = 0; i < crit.length; i++) { if (crit[i].every((c) => c[1])) lvl = i + 1; else break; }
  return { lvl, name: LL(LEVELS[lvl]), next: lvl < 6 ? crit[lvl] : null, targets: tg, all: crit };
}
export function masteryEl(g, compact = false) {
  const M = mastery(g); const bar = h('div.mbar', LEVELS.map((_, i) => h('span' + (i <= M.lvl && M.lvl > 0 ? '.on' : ''))));
  return h('div', h('div.row.sb', h('b', L('Mastery: ', 'Ustalık: ') + M.name), h('span.dimc', `${M.lvl}/6`)), bar,
    M.next ? h('div', { style: { fontSize: '12px', marginTop: '4px' } }, h('div.dimc', L('To reach ', 'Sonraki seviye ') + LL(LEVELS[M.lvl + 1]) + L(':', ' için:')), M.next.map(([t, ok]) => h('div', h('span' + (ok ? '.good' : '.dimc'), ok ? '✓ ' : '○ '), t))) : h('div.good', L('Top level reached.', 'En üst seviye.')),
    !compact && M.targets ? h('div.note', { style: { marginTop: '4px' } }, L('Targets are this app\'s training targets, not external rankings.', 'Hedefler bu uygulamanın antrenman hedefleridir, dış sıralama değildir.')) : null);
}

// ---------- lobby ----------
const TABS = [['overview', ['Summary', 'Özet']], ['play', ['Start', 'Başlat']], ['how', ['How to play', 'Nasıl oynanır']], ['tutorial', ['Interactive tutorial', 'Etkileşimli eğitim']], ['demo', ['Watch & learn', 'İzle & öğren']], ['rules', ['Rules', 'Kurallar']], ['scoring', ['Scoring', 'Puanlama']], ['strategies', ['Strategies', 'Stratejiler']], ['math', ['Mathematics', 'Matematik']], ['practice', ['Practice', 'Pratik']], ['performance', ['Performance', 'Performans']], ['history', ['History & replay', 'Geçmiş & tekrar']], ['ai', ['AI Coach', 'AI Koç']]];
// five primary categories; every earlier tab lives inside one of them
// v1.8: three main levels (Play, Learn, Review) + contextual AI; tab ids (deep links) unchanged
const CATS = [['ov', ['PLAY', 'OYNA'], ['overview', 'play', 'practice']], ['learn', ['LEARN', 'ÖĞREN'], ['tutorial', 'demo', 'how', 'rules', 'strategies', 'math', 'scoring']], ['an', ['REVIEW', 'TEKRAR & ANALİZ'], ['performance', 'history']], ['ai', ['AI COACH', 'AI KOÇ'], ['ai']]];
export function academyLobby(g, { settingsEl, start, cfg }) {
  const G = guideOf(g); const lay = store.get('lob.layout', { L: true, R: true, B: true, lw: 320, rw: 300, bh: 230, swap: false });
  const has = { overview: true, play: true, how: true, tutorial: true, demo: !!G?.demo, rules: true, scoring: !!G?.scoring, strategies: true, math: !!G?.math, practice: true, performance: true, history: true, ai: true };
  let tab = store.get('lob.tab.' + g.id, history(g.id).length ? 'play' : 'overview'); if (!has[tab]) tab = 'overview';
  const root = h('div.lob' + (lay.L ? '' : '.noL') + (lay.R ? '' : '.noR') + (lay.B ? '' : '.noB') + (lay.swap ? '.swap' : ''));
  const setVars = () => { root.style.setProperty('--lw', lay.L ? lay.lw + 'px' : '0px'); root.style.setProperty('--rw', lay.R ? lay.rw + 'px' : '0px'); root.style.setProperty('--bh', lay.B ? lay.bh + 'px' : '0px'); };
  setVars(); const save = () => store.set('lob.layout', lay); const tog = (k) => { lay[k] = !lay[k]; save(); D.render(); };
  const head = h('div.lob-head', h('span.back-link', { onclick: () => D.go('#/') }, '← ' + L('Workspace', 'Çalışma alanı')), h('h1', LL(g.name)), h('span.dimc', LL(g.blurb)), h('span.sp'),
    h('button.tbtn', { title: L('Settings panel', 'Ayar paneli'), onclick: () => tog('L') }, '◧'), h('button.tbtn', { title: L('Statistics panel', 'İstatistik paneli'), onclick: () => tog('R') }, '◨'), h('button.tbtn', { title: L('Reference panel', 'Referans paneli'), onclick: () => tog('B') }, '⬓'), h('button.tbtn', { title: L('Swap side panels', 'Yan panelleri değiştir'), onclick: () => { lay.swap = !lay.swap; save(); D.render(); } }, '⇄'));
  // left: configuration
  const left = h('section.lob-l', h('div.wh', L('Configuration', 'Yapılandırma')), h('div.lob-pad', h('div', { style: { marginBottom: '10px' } }, start), settingsEl,
    h('div.row', { style: { marginTop: '6px', gap: '6px' } }, btn(L('Practice (sandbox)', 'Pratik (kum havuzu)'), () => go('practice'), 'sm'), btn(L('Learn how to play', 'Nasıl oynanır öğren'), () => go('tutorial'), 'sm acc'))));
  // right: statistics and mastery
  const hst = history(g.id); const vals = hst.map((r) => r.score).filter(Number.isFinite); const b = D.bestOf(g, hst); const tut = tutState(g.id); const prac = practiceHist(g.id);
  const right = h('section.lob-r', h('div.wh', L('Statistics & progress', 'İstatistik & ilerleme')), h('div.lob-pad',
    h('div.row', { style: { gap: '14px' } }, stat(L('Best', 'En iyi'), D.fmtScore(g, b), 'a'), stat(L('Latest', 'Son'), D.fmtScore(g, vals.at(-1))), stat(L('Average', 'Ort.'), D.fmtScore(g, vals.length ? avg(vals) : null)), stat(L('Sessions', 'Oturum'), String(hst.length))),
    h('div.note', LL(g.scoreLabel || ['Score', 'Puan'])), sparkline(vals.slice(-40), 260, 44),
    h('div.hr'), masteryEl(g, true), h('div.hr'),
    h('div', { style: { fontSize: '12px' } }, h('div', L('Tutorial: ', 'Eğitim: '), tut.ready != null ? h('b.good', L(`completed · readiness ${tut.ready}%`, `tamamlandı · hazırlık %${tut.ready}`)) : h('span.dimc', L('not completed', 'tamamlanmadı'))), h('div', L('Practice sessions (not in stats): ', 'Pratik oturumları (istatistiğe girmez): '), h('b', String(prac.length)))),
    h('div.hr'), h('div', { style: { fontSize: '12px' } }, h('b', L('Recommended now', 'Şimdi önerilen')), recommendation(g, G))));
  // center: tabs
  const tabsEl = h('div.lob-tabs'); const body = watchMath(h('div.lob-body'));
  const go = (k) => { tab = k; store.set('lob.tab.' + g.id, k); drawTabs(); drawBody(); };
  const drawTabs = () => { clear(tabsEl); const cat = CATS.find((c) => c[2].includes(tab)) || CATS[0];
    tabsEl.appendChild(h('div.lob-cats', CATS.map(([id, n, subs]) => { const first = subs.find((k) => has[k]); if (!first) return null; return h('button' + (cat[0] === id ? '.on' : ''), { onclick: () => go(store.get('lob.cat.' + g.id + '.' + id, first)) }, LL(n)); })));
    const subs = cat[2].filter((k) => has[k]); if (subs.length > 1) tabsEl.appendChild(h('div.lob-subs', subs.map((k) => h('button' + (tab === k ? '.on' : ''), { onclick: () => go(k) }, LL(TABS.find((t) => t[0] === k)[1])))));
    store.set('lob.cat.' + g.id + '.' + cat[0], tab); };
  root.cycleTab = (dir) => { const all = CATS.flatMap((c) => c[2]).filter((k) => has[k]); const i = all.indexOf(tab); go(all[(i + dir + all.length) % all.length]); };
  const drawBody = () => { clear(body); let el; try { el = TABVIEW[tab](g, G, { cfg, start, go }); } catch (e) { console.error(e); el = h('pre', String(e.stack || e)); } body.appendChild(el); mathify(body); body.scrollTop = 0; };
  const center = h('section.lob-c', tabsEl, body);
  // bottom: quick reference
  const bottom = h('section.lob-b', h('div.wh', L('Quick reference', 'Hızlı referans'), h('span.sp'), h('button', { onclick: () => tog('B') }, '▾')), h('div.lob-pad', D.rulesFor(g)));
  root.append(head, left, center, right, bottom); drawTabs(); drawBody(); mathify(bottom); watchMath(bottom);
  // drag to resize, saved
  const split = (side) => { const sp = h('div.splitter.lob-sp-' + side); sp.onpointerdown = (e) => { e.preventDefault(); const x0 = e.clientX, y0 = e.clientY, a = { ...lay };
    const mv = (ev) => { const dx = ev.clientX - x0; if (side === 'L') lay.lw = Math.max(220, Math.min(520, a.lw + (lay.swap ? -dx : dx))); else if (side === 'R') lay.rw = Math.max(220, Math.min(520, a.rw - (lay.swap ? -dx : dx))); else lay.bh = Math.max(90, Math.min(600, a.bh - (ev.clientY - y0))); setVars(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); save(); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); }; return sp; };
  left.appendChild(split('L')); right.appendChild(split('R')); bottom.appendChild(split('B'));
  return root;
}
function recommendation(g, G) {
  const hst = history(g.id); const tut = tutState(g.id);
  if (!hst.length && tut.ready == null) return h('div', L('Start with the interactive tutorial, then play one session on Easy to set a baseline.', 'Etkileşimli eğitimle başla, sonra temel seviye için Kolay\'da bir oturum oyna.'));
  if (G?.recommend) return G.recommend(hst);
  const M = mastery(g); if (M.next) return h('div', L('Next step: ', 'Sonraki adım: ') + M.next.filter((c) => !c[1]).map((c) => c[0]).join('; ') + '.');
  return h('div', L('Keep a weekly session to protect retention.', 'Kalıcılık için haftada bir oturum sürdür.'));
}

// ---------- tab views ----------
const TABVIEW = {
  overview(g, G, ctx) {
    const mod = D.MODULES.find((m) => m.id === g.mod);
    return h('div', h('div.row', { style: { margin: '4px 0 12px' } }, h('button.btn.pri.big.tab-start', { onclick: () => D.startOfficial(g) }, L('Start scored ▶', 'Puanlı başlat ▶')), h('span.dimc', L('Ctrl+Enter starts the session set under Configuration', 'Ctrl+Enter, Yapılandırma\'daki ayarlarla başlatır'))), sect(L('What this game is', 'Bu oyun nedir'), P(G?.overview || g.blurb)),
      sect(L('What it measures', 'Neyi ölçer'), h('div.chips', (G?.measures || (mod ? [mod.name] : [])).map((m) => h('span.tag', T(m))))),
      sect(L('Where to start', 'Nereden başlanır'), h('div.row', btn(L('▶ Learn how to play', '▶ Nasıl oynanır öğren'), () => ctx.go('tutorial'), 'pri'), G?.demo ? btn(L('Watch a demonstration', 'Gösterimi izle'), () => ctx.go('demo')) : null, btn(L('Read the rules', 'Kuralları oku'), () => ctx.go('rules')), btn(L('Practice without scoring', 'Puansız pratik'), () => ctx.go('practice')))),
      G ? null : h('div.note', L('This game uses the standard learning set: quick reference, generated rulebook and parameter tables from the game engine, sandbox, performance and history. Its dedicated tutorial and strategy academy are being expanded.', 'Bu oyun standart öğrenme setini kullanır: hızlı referans, oyun motorundan üretilen kural kitabı ve parametre tabloları, kum havuzu, performans ve geçmiş. Özel eğitimi ve strateji akademisi genişletiliyor.')));
  },
  play(g, G, ctx) {
    return h('div', sect(L('Start a scored session', 'Puanlı oturum başlat'), P([`Runs the settings shown under Configuration. Results go into your statistics and mastery.`, `Yapılandırma bölümündeki ayarlarla çalışır. Sonuçlar istatistiklerine ve ustalığına yazılır.`]), h('div.row', { style: { gap: '8px' } }, h('button.btn.sm', { onclick: () => { const b = document.querySelector('.lob-l .start-main'); if (b) { b.scrollIntoView({ block: 'center' }); b.focus(); } } }, L('See settings', 'Ayarları gör')), h('button.btn.pri.big.tab-start', { onclick: () => D.startOfficial(g) }, L('Start scored ▶', 'Puanlı başlat ▶'))),
      h('div.row', { style: { marginTop: '8px' } }, seg([{ v: true, l: ['Focus mode on', 'Odak modu açık'] }, { v: false, l: ['Focus mode off', 'Odak modu kapalı'] }], store.get('focus', false), (v) => store.set('focus', v)), h('span.dimc', { style: { fontSize: '12px' } }, L('Focus mode hides the top bar, status bar and AI button while you play.', 'Odak modu oyun sırasında üst çubuğu, durum çubuğunu ve AI butonunu gizler.')))),
      sect(L('Other ways to train', 'Diğer çalışma yolları'), h('div.row', btn(L('Interactive tutorial', 'Etkileşimli eğitim'), () => ctx.go('tutorial')), G?.demo ? btn(L('Watch & learn', 'İzle & öğren'), () => ctx.go('demo')) : null, btn(L('Practice sandbox', 'Pratik kum havuzu'), () => ctx.go('practice')))));
  },
  how(g) { return h('div', sect(L('Quick reference', 'Hızlı referans'), D.rulesFor(g))); },
  tutorial(g, G) { return G?.tutorial ? tutorialRunner(g, G) : genericTutorial(g, G); },
  demo(g, G) { return demoPlayer(g, G); },
  rules(g, G) { return rulebook(g, G); },
  scoring(g, G) { return scoringCalc(g, G); },
  strategies(g, G) { return strategyAcademy(g, G); },
  math(g, G) { return h('div', G.math()); },
  practice(g, G) { return practiceTab(g, G); },
  performance(g, G) { return performanceTab(g, G); },
  history(g, G) { return historyTab(g, G); },
  ai(g, G) { return aiTab(g, G); },
};

// ---------- rulebook ----------
const RB_Q = [['What is this game?', 'Bu oyun nedir?'], ['What is the objective?', 'Amaç nedir?'], ['What abilities does it measure?', 'Hangi becerileri ölçer?'], ['How does the game begin?', 'Oyun nasıl başlar?'], ['What happens during each round?', 'Her turda ne olur?'], ['What information is available?', 'Hangi bilgiler görünür?'], ['What information is hidden?', 'Hangi bilgiler gizli?'], ['What actions are permitted?', 'Hangi hamleler serbest?'], ['What actions are invalid?', 'Hangi hamleler geçersiz?'], ['What are the keyboard shortcuts?', 'Klavye kısayolları neler?'], ['How does the timer work?', 'Zamanlayıcı nasıl çalışır?'], ['What happens on timeout?', 'Süre dolunca ne olur?'], ['How are correct answers scored?', 'Doğru cevaplar nasıl puanlanır?'], ['How are incorrect answers penalised?', 'Yanlışlar nasıl cezalandırılır?'], ['How are skipped answers treated?', 'Geçilen cevaplar nasıl sayılır?'], ['What bonuses exist?', 'Hangi bonuslar var?'], ['What changes between difficulties?', 'Zorluklar arasında ne değişir?'], ['What does every custom parameter mean?', 'Her özel parametre ne demek?'], ['How does the game end?', 'Oyun nasıl biter?'], ['How should the final score be interpreted?', 'Son puan nasıl yorumlanmalı?']];
const RB_F = [['ex', ['Example', 'Örnek']], ['ok', ['Correct action', 'Doğru hamle']], ['bad', ['Incorrect action', 'Yanlış hamle']], ['score', ['Scoring consequence', 'Puan sonucu']], ['exc', ['Exceptions', 'İstisnalar']], ['drill', ['Training exercise', 'Çalışma egzersizi']]];
function presetTable(g) {
  if (!g.presets) return h('div.dimc', L('This game has no difficulty presets: every parameter is set directly.', 'Bu oyunda zorluk ön ayarı yok: her parametre doğrudan ayarlanır.'));
  const keys = [...new Set(Object.values(g.presets).flatMap((p) => Object.keys(p)))]; const lab = (k) => { const s = (g.settings || []).find((x) => x.k === k); return s ? LL(s.l) : k; };
  const val = (k, v) => { const s = (g.settings || []).find((x) => x.k === k); if (s?.o) { const o = s.o.find((x) => x.v === v); if (o) return LL(o.l); } if (typeof v === 'boolean') return v ? L('on', 'açık') : L('off', 'kapalı'); return String(v) + (s?.unit ? ' ' + LL(s.unit) : ''); };
  return table([L('Parameter', 'Parametre'), ...Object.keys(g.presets).map((k) => LL({ easy: ['Easy', 'Kolay'], medium: ['Medium', 'Orta'], hard: ['Hard', 'Zor'], case9: ['Full case · 9 screens', 'Tam vaka · 9 ekran'], case13: ['Extended · 13 screens', 'Uzun vaka · 13 ekran'], single: ['One screen type', 'Tek ekran türü'] }[k] || [k, k]))], keys.map((k) => [lab(k), ...Object.values(g.presets).map((p) => (k in p ? val(k, p[k]) : '–'))]));
}
function paramTable(g) {
  return table([L('Parameter', 'Parametre'), L('Type', 'Tür'), L('Allowed values', 'İzin verilen değerler'), L('Default', 'Varsayılan')], (g.settings || []).map((s) => [LL(s.l), { seg: L('choice', 'seçim'), num: L('number', 'sayı'), bool: L('on/off', 'açık/kapalı'), multi: L('multiple choice', 'çoklu seçim') }[s.t] || s.t,
    s.t === 'num' ? `${s.min} – ${s.max}${s.unit ? ' ' + LL(s.unit) : ''}` : s.o ? s.o.map((o) => LL(o.l)).join(' · ') : L('on / off', 'açık / kapalı'), s.t === 'multi' ? (s.def || []).map((v) => LL(s.o.find((o) => o.v === v)?.l || [v, v])).join(', ') : s.o ? LL(s.o.find((o) => o.v === s.def)?.l || [String(s.def), String(s.def)]) : typeof s.def === 'boolean' ? (s.def ? L('on', 'açık') : L('off', 'kapalı')) : String(s.def)]));
}
function rulebook(g, G) {
  const rows = G?.rules || null; const wrap = h('div');
  const search = h('input.inp', { placeholder: L('Search the rules…', 'Kurallarda ara…'), style: { width: '100%', marginBottom: '8px' }, oninput: () => { const q = search.value.toLowerCase(); for (const d of wrap.querySelectorAll('details')) d.style.display = d.textContent.toLowerCase().includes(q) ? '' : 'none'; } });
  wrap.appendChild(search);
  RB_Q.forEach((q, i) => {
    let content;
    if (i === 16) content = h('div', rows?.[i] ? P(rows[i].a) : null, presetTable(g));
    else if (i === 17) content = h('div', rows?.[i] ? P(rows[i].a) : null, paramTable(g));
    else if (rows?.[i]) content = h('div', P(rows[i].a), ...RB_F.filter(([k]) => rows[i][k]).map(([k, n]) => h('div.rb-f', h('b', LL(n) + ': '), T(rows[i][k]))));
    else if (i === 0) content = P(g.blurb); else content = h('div.dimc', L('See the quick reference below; this answer is being written for this game.', 'Aşağıdaki hızlı referansa bak; bu cevap bu oyun için yazılıyor.'));
    wrap.appendChild(h('details.fold.rb', { open: i < 2 }, h('summary', `${String(i + 1).padStart(2, '0')}. ${LL(q)}`), content));
  });
  wrap.appendChild(h('div.note', L('Rows 17 and 18 are generated directly from the game engine\'s presets and parameter definitions.', '17. ve 18. maddeler doğrudan oyun motorunun ön ayarlarından ve parametre tanımlarından üretilir.')));
  return wrap;
}

// ---------- scoring calculator (calls the game's own scoring functions) ----------
function scoringCalc(g, G) {
  const sc = G.scoring; const v = {}; for (const i of sc.inputs) v[i.k] = i.def; const out = h('div'); const form = h('div.calc-in');
  const draw = () => { clear(out); let r; try { r = sc.calc(v); } catch (e) { r = { out: [[['Error', 'Hata'], String(e)]] }; }
    out.append(h('div.kv', ...(r.out || []).flatMap(([k, x, cls]) => [h('span', T(k)), h('span' + (cls ? '.' + cls : ''), String(x))])), ...(r.tex || []).map((t) => tex(t, true)), r.note ? h('div.note', T(r.note)) : null); };
  for (const i of sc.inputs) { const val = h('b.mono', String(v[i.k])); const inp = i.o ? seg(i.o, v[i.k], (x) => { v[i.k] = x; draw(); }) : h('input', { type: 'range', min: i.min, max: i.max, step: i.step || 1, value: v[i.k], oninput: (e) => { v[i.k] = +e.target.value; val.textContent = e.target.value; draw(); } });
    form.appendChild(h('div.calc-row', h('span', T(i.l)), inp, i.o ? null : val)); }
  draw();
  return h('div', sect(L('Interactive scoring calculator', 'Etkileşimli puan hesaplayıcı'), P(sc.intro || ['Change one input at a time and watch the score update. The calculator calls the same scoring function the game uses.', 'Bir seferde bir girdiyi değiştir ve puanın değişimini izle. Hesaplayıcı oyunun kullandığı puanlama fonksiyonunun aynısını çağırır.']), form, out));
}

// ---------- strategy academy ----------
const SF = [['objective', ['Objective', 'Amaç']], ['principle', ['Underlying principle', 'Temel ilke']], ['why', ['Why it works', 'Neden işe yarar']], ['when', ['When to use it', 'Ne zaman kullanılır']], ['whenNot', ['When not to use it', 'Ne zaman kullanılmaz']], ['how', ['How to execute it', 'Nasıl uygulanır']], ['example', ['Worked example', 'Çözümlü örnek']], ['mistake', ['Common mistake', 'Sık hata']], ['drill', ['Practice drill', 'Pratik drili']], ['metric', ['Performance metric', 'Performans ölçütü']]];
const LV = [['beginner', ['Beginner', 'Başlangıç']], ['intermediate', ['Intermediate', 'Orta']], ['advanced', ['Advanced', 'İleri']], ['expert', ['Expert', 'Uzman']]];
function strategyAcademy(g, G) {
  if (!G?.strategies) return h('div', sect(L('Strategy notes', 'Strateji notları'), D.rulesFor(g)), h('div.note', L('The four-level strategy academy for this game is being written; the notes above come from the game\'s own rules.', 'Bu oyunun dört seviyeli strateji akademisi yazılıyor; yukarıdaki notlar oyunun kendi kurallarından geliyor.')));
  let lv = store.get('strat.lv', 'beginner'); const body = h('div'); const head = h('div');
  const draw = () => { clear(head); head.appendChild(seg(LV.map(([k, n]) => ({ v: k, l: n })), lv, (x) => { lv = x; store.set('strat.lv', x); draw(); })); clear(body);
    for (const s of G.strategies[lv] || []) body.appendChild(h('details.fold.strat', { open: true }, h('summary', T(s.name)), h('div', ...SF.filter(([k]) => s[k]).map(([k, n]) => h('div.rb-f', h('b', LL(n) + ': '), T(s[k]))), s.drillCfg ? btn(L('Run this drill in the sandbox', 'Bu drili kum havuzunda çalış'), () => D.practise(g, s.drillCfg), 'sm acc') : null)));
    if (!(G.strategies[lv] || []).length) body.appendChild(h('div.dimc', '–')); mathify(body); };
  draw(); return h('div', head, body, h('div.note', { style: { marginTop: '6px' } }, L('Strategies marked as heuristics are practical rules of thumb, not proven optimal; optimal claims are justified in the Mathematics tab.', 'Sezgisel olarak işaretlenen stratejiler pratik kurallardır, kanıtlanmış optimum değildir; optimum iddiaları Matematik sekmesinde gerekçelendirilir.')));
}

// ---------- interactive tutorial ----------
const STEP_N = [['Objective', 'Amaç'], ['Interface', 'Arayüz'], ['Controls', 'Kontroller'], ['Guided example', 'Rehberli örnek'], ['Incorrect example', 'Yanlış örnek'], ['Guided practice', 'Rehberli pratik'], ['Independent practice', 'Bağımsız pratik'], ['Readiness check', 'Hazırlık testi']];
function tutorialRunner(g, G) {
  const st = tutState(g.id); let i = Math.min(st.step || 0, G.tutorial.length - 1); const root = h('div.tut'); const steps = h('div.tut-steps'); const box = h('div.tut-box'); const ctrl = h('div.row.tut-ctrl'); const note = h('div.tut-note');
  const persist = () => store.set('tut.' + g.id, st);
  const ctl = { pass: (k = i) => { st.passed[k] = true; persist(); drawSteps(); }, note: (x) => { clear(note); if (x) note.append(x instanceof Node ? x : T(x)); mathify(note); }, ready: (pct) => { st.ready = pct; st.attempts = (st.attempts || 0) + 1; persist(); }, next: () => goStep(i + 1), retry: () => goStep(i), practise: (cfg) => D.practise(g, cfg), start: () => D.startOfficial(g) };
  const goStep = (k) => { i = Math.max(0, Math.min(G.tutorial.length - 1, k)); st.step = i; persist(); drawSteps(); clear(box); ctl.note(null); const s = G.tutorial[i]; box.appendChild(h('div.tut-title', `${i + 1}. ${T(s.t || STEP_N[i])}`)); const inner = h('div'); box.appendChild(inner); s.run(inner, ctl); mathify(box); drawCtrl(); };
  const drawSteps = () => { clear(steps); G.tutorial.forEach((s, k) => steps.appendChild(h('button' + (k === i ? '.on' : '') + (st.passed[k] ? '.done' : ''), { onclick: () => goStep(k) }, `${k + 1} ${T(s.t || STEP_N[k])}`))); };
  const drawCtrl = () => { clear(ctrl); ctrl.append(btn('◀ ' + L('Previous step', 'Önceki adım'), () => goStep(i - 1), 'sm'), btn(L('Next step', 'Sonraki adım') + ' ▶', () => goStep(i + 1), 'sm pri'), btn('⟲ ' + L('Replay demonstration', 'Gösterimi tekrarla'), () => goStep(i), 'sm'), btn('↻ ' + L('Try again', 'Tekrar dene'), () => goStep(i), 'sm'), h('span.sp'), btn(L('Restart tutorial', 'Eğitimi baştan başlat'), () => { st.passed = {}; goStep(0); }, 'sm'), btn(L('Skip tutorial', 'Eğitimi atla'), () => { st.step = G.tutorial.length - 1; persist(); D.render(); }, 'sm'), btn(L('Start actual game ▶', 'Gerçek oyunu başlat ▶'), () => D.startOfficial(g), 'sm acc')); };
  root.append(steps, box, note, ctrl); goStep(i);
  root.appendChild(h('div.note', L('Tutorial answers are stored separately and never count in your official statistics.', 'Eğitim cevapları ayrı saklanır ve resmi istatistiklerine hiç girmez.')));
  return root;
}
function genericTutorial(g, G) {
  // 8-step tutorial assembled from this game's verified guide (rulebook, strategies, quiz) and its engine quick reference
  const st = tutState(g.id); const N = 8; let i = Math.min(st.step || 0, N - 1); const root = h('div.tut'); const stepsEl = h('div.tut-steps'); const box = h('div.tut-box'); const ctrl = h('div.row.tut-ctrl');
  const persist = () => store.set('tut.' + g.id, st); const R = (k) => G?.rules?.[k]?.a; const S0 = (lv) => G?.strategies?.[lv]?.[0];
  const field = (label, txt) => (txt ? h('div.rb-f', h('b', LL(label) + ': '), T(txt)) : null);
  const steps = [
    () => h('div', P(G?.overview || g.blurb), field(['Goal', 'Amaç'], R(1)), G?.measures ? h('div.chips', G.measures.map((m) => h('span.tag', T(m)))) : null, field(['How a round works', 'Bir tur nasıl işler'], R(4))),
    () => h('div', field(['You can see', 'Görebildiklerin'], R(5)), field(['Hidden from you', 'Senden gizli olanlar'], R(6)), field(['Timer', 'Zamanlayıcı'], R(10)), h('div', { style: { marginTop: '8px' } }, D.rulesFor(g))),
    () => h('div', field(['Allowed actions', 'Serbest hamleler'], R(7)), field(['Keys', 'Tuşlar'], R(9)), field(['Invalid actions', 'Geçersiz hamleler'], R(8)), field(['On timeout', 'Süre dolunca'], R(11))),
    () => { const x = S0('beginner'); return h('div', x ? h('div', h('div.ac-h', T(x.name)), field(['Principle', 'İlke'], x.principle), field(['How', 'Nasıl'], x.how), field(['Worked example', 'Çözümlü örnek'], x.example)) : null, field(['Scoring of a correct action', 'Doğru hamlenin puanı'], R(12))); },
    () => { const lvs = ['beginner', 'intermediate', 'advanced', 'expert']; return h('div', P(['Typical mistakes and what they cost:', 'Tipik hatalar ve maliyetleri:']), ...lvs.map((lv) => S0(lv)).filter((x) => x && x.mistake && LL(x.mistake) !== '—').map((x) => h('div.rb-f', h('b', '✗ '), T(x.mistake), h('span.dimc', ' — ' + LL(x.name)))), field(['Penalty', 'Ceza'], R(13)), field(['Skips', 'Geçmeler'], R(14))); },
    () => h('div', P(['Guided practice: hints on, feedback after every action, and the timer disabled where the game supports it. Nothing is recorded in your statistics.', 'Rehberli pratik: ipuçları açık, her hamleden sonra geri bildirim ve oyun destekliyorsa zamanlayıcı kapalı. İstatistiklerine hiçbir şey yazılmaz.']), btn(L('Start guided practice', 'Rehberli pratiği başlat'), () => { st.passed[5] = true; persist(); D.practise(g, { hint: true, feedback: true, noTimer: true }); }, 'pri')),
    () => h('div', P(['Independent practice: the real rules and timer with the configuration on the left, still outside your statistics.', 'Bağımsız pratik: soldaki yapılandırmayla gerçek kurallar ve süre, yine istatistik dışında.']), btn(L('Start independent practice', 'Bağımsız pratiği başlat'), () => { st.passed[6] = true; persist(); D.practise(g, {}); }, 'pri')),
    () => readiness(),
  ];
  const readiness = () => {
    const Q = G?.quiz || []; if (!Q.length) return h('div', P(['When the practice rounds feel comfortable, start a scored session.', 'Pratik turları rahat gelince puanlı oturuma başla.']), btn(L('Start actual game ▶', 'Gerçek oyunu başlat ▶'), () => D.startOfficial(g), 'pri'));
    const ans = {}; const res = h('div'); const wrap = h('div');
    Q.forEach((q, qi) => wrap.appendChild(h('div.ac-sec', h('div', h('b', `${qi + 1}. `), T(q.q)), h('div.row', q.o.map((o, oi) => [o, oi]).sort(() => Math.random() - 0.5).map(([o, oi]) => h('label.tq', h('input', { type: 'radio', name: 'tq' + qi, 'data-oi': oi, onchange: () => { ans[qi] = oi; } }), ' ', T(o)))))));
    const check = () => { let ok = 0; clear(res); Q.forEach((q, qi) => { const good = ans[qi] === q.a; if (good) ok++; res.appendChild(h('div.rb-f', h('b', good ? '✓ ' : '✗ '), T(q.q), ' — ', T(q.o[q.a]), h('span.dimc', ' · '), T(q.why))); }); const pct = Math.round((ok / Q.length) * 100); st.ready = pct; st.attempts = (st.attempts || 0) + 1; if (pct === 100) st.passed[7] = true; persist(); drawSteps();
      res.appendChild(h('div', { style: { marginTop: '6px' } }, h('b', pct === 100 ? L('Ready — start the real game.', 'Hazırsın — gerçek oyunu başlat.') : L(`Readiness ${pct}%. Review the steps marked ✗ and try again.`, `Hazırlık %${pct}. ✗ olanları gözden geçir ve tekrar dene.`)))); mathify(res); };
    return h('div', P(['Answer every question. The check is stored with your tutorial progress, separately from official statistics.', 'Her soruyu cevapla. Sonuç eğitim ilerlemenle birlikte, resmi istatistiklerden ayrı saklanır.']), wrap, h('div.row', btn(L('Check my answers', 'Cevaplarımı kontrol et'), check, 'pri'), btn(L('Start actual game ▶', 'Gerçek oyunu başlat ▶'), () => D.startOfficial(g), 'acc')), res);
  };
  const drawSteps = () => { clear(stepsEl); STEP_N.forEach((n, k) => stepsEl.appendChild(h('button' + (k === i ? '.on' : '') + (st.passed[k] ? '.done' : ''), { onclick: () => goStep(k) }, `${k + 1}. ${LL(n)}`))); };
  const goStep = (k) => { i = Math.max(0, Math.min(N - 1, k)); st.step = i; if (i < 5 && i > 0) st.passed[i - 1] = true; persist(); drawSteps(); clear(box); box.append(h('div.tut-title', `${i + 1}/${N} · ${LL(STEP_N[i])}`), steps[i]()); mathify(box);
    clear(ctrl); ctrl.append(btn('◀ ' + L('Previous step', 'Önceki adım'), () => goStep(i - 1), 'sm'), btn(L('Next step', 'Sonraki adım') + ' ▶', () => goStep(i + 1), 'sm pri'), btn('↻ ' + L('Try again', 'Tekrar dene'), () => goStep(i), 'sm'), h('span.sp'), btn(L('Restart tutorial', 'Eğitimi baştan başlat'), () => { st.passed = {}; goStep(0); }, 'sm'), btn(L('Skip tutorial', 'Eğitimi atla'), () => goStep(N - 1), 'sm'), btn(L('Start actual game ▶', 'Gerçek oyunu başlat ▶'), () => D.startOfficial(g), 'sm acc')); };
  root.append(stepsEl, box, ctrl, h('div.note', L('Tutorial answers are stored separately and never count in your official statistics.', 'Eğitim cevapları ayrı saklanır ve resmi istatistiklerine hiç girmez.'))); goStep(i); return root;
}

// ---------- demo player ----------
const SPEEDS = [0.25, 0.5, 1, 2];
function demoPlayer(g, G) {
  const root = h('div.demo'); let lvl = store.get('demo.lvl', 'easy'); if (!G.demo[lvl]) lvl = Object.keys(G.demo)[0]; let frames = G.demo[lvl](); let k = 0, playing = false, speed = 1, timer = null;
  const stageEl = h('div.demo-stage'); const noteEl = h('div.demo-note'); const keyEl = h('div.demo-key'); const prog = h('div.demo-prog'); const ctrl = h('div.row.demo-ctrl'); const lvSel = h('div');
  const show = () => { const f = frames[k]; clear(stageEl); stageEl.appendChild(f.show()); clear(noteEl); noteEl.append(T(f.note)); mathify(noteEl); clear(keyEl); if (f.key) keyEl.append(h('span.kbd.big', f.key)); if (f.delta) keyEl.append(h('span.badge' + (String(f.delta).startsWith('−') || String(f.delta).startsWith('-') ? '.r' : '.g'), String(f.delta))); clear(prog); prog.append(`${k + 1} / ${frames.length}`); };
  const stop = () => { playing = false; clearTimeout(timer); drawCtrl(); };
  const loop = () => { if (!playing || !root.isConnected) return; timer = setTimeout(() => { if (!root.isConnected) return; if (k < frames.length - 1) { k++; show(); loop(); } else stop(); }, (frames[k].ms || 2200) / speed); };
  const drawCtrl = () => { clear(ctrl); ctrl.append(btn(playing ? '❚❚ ' + L('Pause', 'Duraklat') : '▶ ' + L('Play', 'Oynat'), () => { if (playing) stop(); else { playing = true; drawCtrl(); loop(); } }, 'sm pri'), btn('⟲ ' + L('Restart', 'Baştan'), () => { stop(); k = 0; show(); }, 'sm'), btn('◀ ' + L('Previous action', 'Önceki hamle'), () => { stop(); k = Math.max(0, k - 1); show(); }, 'sm'), btn(L('Next action', 'Sonraki hamle') + ' ▶', () => { stop(); k = Math.min(frames.length - 1, k + 1); show(); }, 'sm'),
    seg(SPEEDS.map((s) => ({ v: s, l: [s + '×', s + '×'] })), speed, (x) => { speed = x; }), h('span.sp'), G.takeover ? btn(L('Take control of this scenario', 'Bu senaryonun kontrolünü al'), () => { stop(); D.practise(g, G.takeover(lvl, k)); }, 'sm acc') : null); };
  const drawLv = () => { clear(lvSel); lvSel.appendChild(seg(Object.keys(G.demo).map((x) => ({ v: x, l: { easy: ['Easy situation', 'Kolay durum'], intermediate: ['Intermediate', 'Orta'], advanced: ['Advanced', 'İleri'] }[x] || [x, x] })), lvl, (x) => { lvl = x; store.set('demo.lvl', x); stop(); frames = G.demo[lvl](); k = 0; show(); })); };
  root.append(lvSel, h('div.demo-grid', stageEl, h('div', keyEl, noteEl)), prog, ctrl); drawLv(); show(); drawCtrl();
  root.appendChild(h('div.note', L('The demonstration uses the game\'s own stimulus generator, renderer and scoring. Pause at any point and take control to continue the same scenario in the sandbox.', 'Gösterim oyunun kendi uyaran üreticisini, çizimini ve puanlamasını kullanır. İstediğin yerde durdur ve aynı senaryoya kum havuzunda devam etmek için kontrolü al.')));
  return root;
}

// ---------- practice sandbox ----------
function practiceTab(g, G) {
  const opts = Object.assign({ noTimer: false, hint: false, feedback: true }, store.get('sand.' + g.id, {})); const box = h('div');
  const toggles = [['noTimer', ['Disable the timer (where the game has one)', 'Zamanlayıcıyı kapat (oyunda varsa)']], ['feedback', ['Immediate feedback and correct answer after mistakes', 'Hatadan sonra anında geri bildirim ve doğru cevap']], ['hint', ['Hints: highlight the relevant information', 'İpucu: ilgili bilgiyi vurgula']], ...((G?.sandbox) || [])];
  const draw = () => { clear(box); for (const [k, n] of toggles) box.appendChild(h('div.f-row', h('span.fl', T(n)), seg([{ v: true, l: ['On', 'Açık'] }, { v: false, l: ['Off', 'Kapalı'] }], !!opts[k], (v) => { opts[k] = v; store.set('sand.' + g.id, opts); draw(); }))); };
  draw(); const ph = practiceHist(g.id);
  return h('div', sect(L('Practice sandbox', 'Pratik kum havuzu'), P(['Practice sessions never enter your official statistics, mastery or analytics. Scores are kept in a separate practice log. Games that support it also let you disable the timer, see hints and get the correct answer after each mistake.', 'Pratik oturumları resmi istatistiklerine, ustalığına ve analizlerine hiç girmez. Puanlar ayrı bir pratik kaydında tutulur. Destekleyen oyunlarda zamanlayıcıyı kapatabilir, ipucu görebilir ve her hatadan sonra doğru cevabı alabilirsin.']), box,
    h('div.row', { style: { marginTop: '8px' } }, btn(L('Start practice ▶', 'Pratiği başlat ▶'), () => D.practise(g, opts), 'pri'))),
    sect(L('Practice modes', 'Pratik modları'), h('div.row',
      btn(L('Guided (tutorial)', 'Rehberli (eğitim)'), () => D.go('#/g/' + g.id + '?tab=tutorial'), 'sm'),
      btn(L('Hint-assisted', 'İpuçlu'), () => D.practise(g, { ...opts, hint: true, feedback: true }), 'sm'),
      btn(L('Unlimited (no clock)', 'Sınırsız (süresiz)'), () => D.practise(g, { ...opts, noTimer: true, n: 500, min: 0, perQ: 0 }), 'sm'),
      btn(L('Timed (as configured)', 'Süreli (ayarlandığı gibi)'), () => D.practise(g, { ...opts, noTimer: false }), 'sm'),
      btn(L('Weakness-focused', 'Zayıflığa odaklı'), () => D.go('#/mistakes?g=' + g.id), 'sm'),
      btn(L('Custom question set', 'Özel soru seti'), () => D.go('#/custom?g=' + g.id), 'sm')),
      h('div.note', L('Every mode runs in the sandbox: nothing enters your statistics.', 'Her mod kum havuzunda çalışır: istatistiklere hiçbir şey girmez.'))),
    sect(L('Practice log', 'Pratik kaydı'), ph.length ? table([L('When', 'Ne zaman'), L('Score', 'Puan'), L('Settings', 'Ayar')], ph.slice(-12).reverse().map((r) => [new Date(r.t).toLocaleString(window.__loc ? window.__loc() : undefined), D.fmtScore(g, r.score), r.tag || ''])) : h('div.dimc', L('No practice sessions yet.', 'Henüz pratik oturumu yok.'))));
}

// ---------- performance ----------
function performanceTab(g, G) {
  const hst = history(g.id).filter((r) => Number.isFinite(r.score)); if (!hst.length) return h('div', masteryEl(g), h('div.note', { style: { marginTop: '8px' } }, L('Play a scored session to see performance charts.', 'Performans grafikleri için puanlı bir oturum oyna.')));
  const sc = hst.map((r) => r.score); const roll = rolling(sc, 5);
  const byTag = {}; for (const r of hst) (byTag[r.tag || '–'] = byTag[r.tag || '–'] || []).push(r.score);
  const acc = hst.filter((r) => Number.isFinite(r.acc)), rt = hst.filter((r) => Number.isFinite(r.rt));
  const best = D.bestOf(g, hst); const bestR = hst.find((r) => r.score === best);
  return h('div', h('div.row', { style: { gap: '18px', flexWrap: 'wrap' } }, stat(L('Personal record', 'Kişisel rekor'), D.fmtScore(g, best), 'a'), stat(L('Record date', 'Rekor tarihi'), bestR ? new Date(bestR.t).toLocaleDateString(window.__loc ? window.__loc() : undefined) : '–'), stat(L('Last 5 average', 'Son 5 ort.'), D.fmtScore(g, avg(sc.slice(-5)))), stat(L('All-time average', 'Genel ort.'), D.fmtScore(g, avg(sc))), stat(L('Training time', 'Çalışma süresi'), fmt(hst.reduce((a, r) => a + (r.dur || 0), 0) / 60000, 0) + L(' min', ' dk'))),
    h('div.grid-charts', lineChart([{ pts: sc.map((v, i) => [i + 1, v, null, new Date(hst[i].t).toLocaleString(window.__loc ? window.__loc() : undefined) + ': ' + D.fmtScore(g, v)]), dots: true, color: 'var(--dim)', width: 0.8 }, { pts: roll.map((v, i) => [i + 1, v]), color: 'var(--acc)' }], { cap: L('Score by session (amber = rolling mean of 5: learning curve)', 'Oturuma göre puan (turuncu = 5\'lik hareketli ortalama: öğrenme eğrisi)'), xlab: L('session', 'oturum') }),
      histogram(sc, { cap: L('Score distribution', 'Puan dağılımı') }),
      barChart(Object.entries(byTag).map(([k, v]) => ({ label: k.slice(0, 14), value: avg(v), tip: `${k}: ${fmt(avg(v), 1)} (n=${v.length})` })), { cap: L('Average score by difficulty / setting', 'Zorluk / ayara göre ortalama puan') }),
      acc.length ? lineChart([{ pts: acc.map((r, i) => [i + 1, r.acc * 100]), dots: true }], { cap: L('Accuracy over sessions (%)', 'Oturumlara göre isabet (%)'), ymin: 0, ymax: 100 }) : null,
      rt.length ? lineChart([{ pts: rt.map((r, i) => [i + 1, r.rt]), dots: true, color: 'var(--red)' }], { cap: L('Median response time over sessions (ms)', 'Oturumlara göre medyan tepki süresi (ms)') }) : null),
    h('div.hr'), masteryEl(g));
}

// ---------- history and replay ----------
function historyTab(g, G) {
  const hst = history(g.id); if (!hst.length) return h('div', h('p', L('No scored sessions yet. Every scored session of this game will be listed here with its date, settings, score, accuracy, response time and duration; question games can be replayed step by step, and you can train from the mistakes of selected sessions.', 'Henüz puanlı oturum yok. Bu oyunun her puanlı oturumu tarih, ayar, puan, isabet, cevap süresi ve süreyle burada listelenir; soru oyunları adım adım tekrar izlenebilir ve seçili oturumların hatalarından çalışabilirsin.')), btn(L('Start a scored session ▶', 'Puanlı oturum başlat ▶'), () => D.startOfficial(g), 'pri'));
  const view = h('div'); const sel = new Set();
  const rows = hst.map((r, i) => ({ r, i })).reverse().map(({ r, i }) => h('tr', h('td', G?.fromMistakes ? h('input', { type: 'checkbox', onchange: (e) => { e.target.checked ? sel.add(i) : sel.delete(i); } }) : ''), h('td', new Date(r.t).toLocaleString(window.__loc ? window.__loc() : undefined)), h('td', r.tag || ''), h('td', D.fmtScore(g, r.score)), h('td', Number.isFinite(r.acc) ? Math.round(r.acc * 100) + '%' : '–'), h('td', Number.isFinite(r.rt) ? fmt(r.rt, 0) + ' ms' : '–'), h('td', r.dur ? durTxt(r.dur) : '–'),
    h('td', G?.replay && (r.trials || r.rounds) ? btn(L('Replay', 'Tekrar izle'), () => { clear(view); view.append(btn('← ' + L('Back to the list', 'Listeye dön'), () => { clear(view); view.append(list); }, 'sm'), G.replay(r, { practise: (cfg) => D.practise(g, cfg) })); mathify(view); }, 'sm') : h('span.dimc', r.trials || r.rounds ? '' : L('summary only', 'sadece özet')))));
  const list = h('div', G?.fromMistakes ? h('div.row', { style: { marginBottom: '6px' } }, btn(L('Train from the mistakes in the selected sessions', 'Seçili oturumlardaki hatalardan çalış'), () => { const recs = [...sel].map((i) => hst[i]); const cfg = G.fromMistakes(recs.length ? recs : hst.slice(-5)); if (cfg) D.practise(g, cfg); }, 'sm acc'), h('span.dimc', { style: { fontSize: '12px' } }, L('(no selection = last 5 sessions)', '(seçim yoksa = son 5 oturum)'))) : null,
    h('table.tbl.nums', h('thead', h('tr', h('th', ''), h('th', L('When', 'Ne zaman')), h('th', L('Setting', 'Ayar')), h('th', L('Score', 'Puan')), h('th', L('Accuracy', 'İsabet')), h('th', 'RT'), h('th', L('Duration', 'Süre')), h('th', ''))), h('tbody', rows)),
    h('div.note', L('Replays show the stored values of the original session; nothing is regenerated. Detailed trial data is kept for your most recent 25 sessions per game.', 'Tekrarlar orijinal oturumun saklanan değerlerini gösterir; hiçbir şey yeniden üretilmez. Ayrıntılı deneme verisi her oyun için son 25 oturumda saklanır.')));
  view.append(list); return view;
}

// ---------- AI coach tab ----------
const AI_ACTIONS = [['Explain this game.', 'Bu oyunu açıkla.'], ['Teach me from zero.', 'Bana sıfırdan öğret.'], ['Show an example.', 'Bir örnek göster.'], ['Demonstrate the correct move in a typical situation.', 'Tipik bir durumda doğru hamleyi göster.'], ['Explain my most recent mistakes.', 'Son hatalarımı açıkla.'], ['Explain the mathematics.', 'Matematiğini açıkla.'], ['Show the fastest method.', 'En hızlı yöntemi göster.'], ['Give me a hint for this game.', 'Bu oyun için bir ipucu ver.'], ['Give me a harder exercise.', 'Daha zor bir alıştırma ver.'], ['Test my understanding with 3 questions.', 'Anlayışımı 3 soruyla test et.'], ['Analyze my recent sessions.', 'Son oturumlarımı analiz et.'], ['Create a training plan for this game.', 'Bu oyun için bir antrenman planı oluştur.']];
function aiTab(g) {
  return h('div', sect(L('AI coach for this game', 'Bu oyun için AI koç'), P(['Each button opens the coach with the game, its rules, your configuration and recent scores as context. Nothing is sent unless AI is enabled in Settings and you press a button or send a message. During a scored session the coach will not reveal the current answer (strict mode).', 'Her buton koçu oyun, kuralları, yapılandırman ve son puanların bağlamıyla açar. AI Ayarlar\'da açık değilse ve sen bir butona basmadan ya da mesaj göndermeden hiçbir şey gönderilmez. Puanlı oturum sırasında koç o anki cevabı vermez (sıkı mod).']),
    h('div.chips', AI_ACTIONS.map((a) => h('button.chip', { style: { cursor: 'pointer' }, onclick: () => D.openAiWith(LL(a)) }, LL(a))))));
}

// ---------- personal skills dashboard ----------
export const SKILL_MAP = [
  [['Market making', 'Piyasa yapıcılık'], ['trading-game', 'etf-mm', 'options-mm', 'prediction-mm', 'event-contracts']],
  [['Probability', 'Olasılık'], ['prob-trainer', 'dice-game', 'card-game', 'higher-lower', 'signal-odds', 'betting-board']],
  [['Mental arithmetic', 'Zihinden aritmetik'], ['math-trainer', 'sequence-trainer', 'fractions', 'scale-weights', 'target-number', 'etf-arb']],
  [['Spatial reasoning', 'Uzamsal akıl yürütme'], ['cube-folding', 'shape-match', 'skyline', 'build-pattern']],
  [['Reaction time', 'Tepki süresi'], ['response-conflict', 'hold-fire', 'intercept', 'sweet-spot']],
  [['Working memory', 'Çalışan bellek'], ['pincode', 'grid-recall', 'code-match', 'box-search']],
  [['Attention', 'Dikkat'], ['response-conflict', 'task-switch', 'hold-fire', 'dial-lock']],
  [['Multitasking', 'Çoklu görev'], ['multitasking', 'task-switch']],
  [['Estimation', 'Tahmin'], ['fermi-est', 'fermi-questions']],
  [['Decision-making', 'Karar verme'], ['trust-game', 'hidden-rules', 'pump', 'mystery-figure', 'inductive', 'higher-lower']],
  [['Risk management', 'Risk yönetimi'], ['card-game', 'dice-game', 'betting-board', 'kelly-coin', 'prob-betting', 'next-card', 'hedge-sum', 'pump', 'futures-basis']],
];
export function skillsDashboard(GAMES, go) {
  const wrap = h('div'); const detail = h('div');
  const grid = h('div.skills', SKILL_MAP.map(([name, ids]) => { const gs = ids.map((id) => GAMES.find((x) => x.id === id)).filter(Boolean); const lv = gs.map((x) => mastery(x).lvl); const avgLv = lv.length ? lv.reduce((a, b) => a + b, 0) / lv.length : 0; const played = gs.filter((x) => history(x.id).length).length;
    return h('button.skill', { onclick: () => { clear(detail); detail.append(h('div.ac-h', LL(name)), table([L('Game', 'Oyun'), L('Mastery', 'Ustalık'), L('Sessions', 'Oturum'), L('Next requirement', 'Sonraki şart'), ''], gs.map((x) => { const M = mastery(x); return [LL(x.name), M.name, String(history(x.id).length), M.next ? M.next.filter((c) => !c[1]).map((c) => c[0]).join('; ') : '✓', btn(L('Open', 'Aç'), () => go('#/g/' + x.id), 'sm')]; }))); } },
      h('div.skill-n', LL(name)), h('div.mbar', LEVELS.map((_, i) => h('span' + (i < Math.round(avgLv) + (avgLv > 0 ? 1 : 0) && avgLv > 0 ? '.on' : '')))), h('div.dimc', { style: { fontSize: '11px' } }, `${LL(LEVELS[Math.floor(avgLv)])} · ${played}/${gs.length} ${L('games played', 'oyun oynandı')}`)); }));
  wrap.append(grid, detail, h('div.note', L('A skill\'s level is the average mastery level of its games. Mastery uses only your own history and the transparent criteria shown in each game; there are no external percentiles.', 'Bir becerinin seviyesi, oyunlarının ortalama ustalık seviyesidir. Ustalık sadece kendi geçmişini ve her oyunda gösterilen şeffaf ölçütleri kullanır; dış yüzdelik yoktur.')));
  return wrap;
}
