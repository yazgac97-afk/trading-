// Response Conflict: engine split into pure parts (trial generation, rendering, scoring, analysis)
// so the game, the tutorial, the demo player, the scoring calculator and the tests share one implementation.
import { L, LL, h, clear, R, fmt, btn, table, flash, stat, rtStats, kbd } from '../core.js';
import { lineChart, barChart, histogram, scatter, strip, rolling } from '../charts.js';

export const RC_PAIRS = [['T', 'S'], ['K', 'S'], ['H', 'N'], ['C', 'O'], ['E', 'F'], ['X', 'Z'], ['M', 'W'], ['P', 'R']];
export const RC_MODES = ['flanker', 'simon', 'arrows'];
export const RC_TL = { flanker: ['Flanker', 'Flanker'], simon: ['Simon', 'Simon'], arrows: ['Arrows', 'Oklar'], mixed: ['Mixed', 'Karışık'] };
const ACC = '#E2401C';
const now = () => performance.now();

// ---------- trial generation ----------
// a trial: { m, inc, ans:'L'|'R', s: stimulus }
export function rcTrial(m, inc, pair) {
  if (m === 'flanker') { const ans = R.chance(0.5) ? 'L' : 'R'; const tgt = ans === 'L' ? pair[0] : pair[1]; const fl = inc ? (ans === 'L' ? pair[1] : pair[0]) : tgt; return { m, inc, ans, s: { pair, row: [fl, fl, fl, tgt, fl, fl, fl].join('') } }; }
  if (m === 'simon') { const shape = R.chance(0.5) ? 'sq' : 'st'; const ans = shape === 'sq' ? 'L' : 'R'; const side = inc ? (ans === 'L' ? 'R' : 'L') : ans; return { m, inc, ans, s: { shape, side } }; }
  const ans = R.chance(0.5) ? 'L' : 'R'; const fl = inc ? (ans === 'L' ? 'R' : 'L') : ans; return { m: 'arrows', inc, ans, s: { row: [fl, fl, ans, fl, fl].join('') } };
}
// the correct answer is defined by the stimulus alone (used by tests to check generation)
export function rcAnswerOf(t) { if (t.m === 'flanker') return t.s.row[3] === t.s.pair[0] ? 'L' : 'R'; if (t.m === 'simon') return t.s.shape === 'sq' ? 'L' : 'R'; return t.s.row[2]; }
export function rcIsIncongruent(t) { if (t.m === 'flanker') return t.s.row[0] !== t.s.row[3]; if (t.m === 'simon') return t.s.side !== rcAnswerOf(t); return t.s.row[0] !== t.s.row[2]; }
export function rcPickMode(cfg, prev) {
  const modes = cfg.mode === 'mixed' ? RC_MODES : [cfg.mode]; if (modes.length === 1 || !prev) return R.pick(modes);
  const p = cfg.switchP === 'random' || cfg.switchP == null ? null : +cfg.switchP; if (p == null) return R.pick(modes);
  return R.chance(p) ? R.pick(modes.filter((x) => x !== prev)) : prev;
}

// ---------- rendering ----------
const star = (size = 46) => { const ns = 'http://www.w3.org/2000/svg'; const sv = document.createElementNS(ns, 'svg'); sv.setAttribute('viewBox', '0 0 24 24'); sv.setAttribute('width', size); sv.setAttribute('height', size); const pp = document.createElementNS(ns, 'polygon'); pp.setAttribute('points', '12,1.5 15,8.6 22.6,9.2 16.8,14.2 18.6,21.7 12,17.7 5.4,21.7 7.2,14.2 1.4,9.2 9,8.6'); pp.setAttribute('fill', ACC); sv.appendChild(pp); return sv; };
const square = (size = 40) => h('div', { style: { width: size + 'px', height: size + 'px', borderRadius: '5px', background: ACC } });
const box = (children, extra = {}) => h('div.rc-box', { style: extra }, children);
// opts: { dim: dim the distractors, hl: outline the relevant feature, small: mini version for replays }
export function rcStim(t, opts = {}) {
  const sm = opts.small; const dim = (on) => (opts.dim && on ? { opacity: 0.18 } : {});
  if (t.m === 'flanker') return box([...t.s.row].map((ch, i) => h('span.rc-ch' + (opts.hl && i === 3 ? '.rc-hl' : ''), { style: dim(i !== 3) }, ch)), { width: sm ? '150px' : 'min(420px, 92vw)', font: `500 ${sm ? 18 : 46}px var(--sans)`, letterSpacing: sm ? '4px' : '16px' });
  if (t.m === 'arrows') return box([...t.s.row].map((ch, i) => h('span.rc-ch' + (opts.hl && i === 2 ? '.rc-hl' : ''), { style: dim(i !== 2) }, ch === 'L' ? '←' : '→')), { width: sm ? '150px' : 'min(420px, 92vw)', font: `600 ${sm ? 16 : 36}px var(--sans)`, letterSpacing: sm ? '3px' : '10px' });
  const sz = sm ? 18 : 46; const cell = (sd) => box(sd === t.s.side ? h('span' + (opts.hl ? '.rc-hl' : ''), t.s.shape === 'sq' ? square(sm ? 16 : 40) : star(sz)) : null, { width: sm ? '70px' : 'min(200px, 44vw)', ...(opts.dim && opts.hlSide ? { outline: sd === t.s.side ? '1px dashed var(--dim)' : 'none' } : {}) });
  return h('div.row', { style: { gap: sm ? '4px' : '10px', flexWrap: 'nowrap', justifyContent: 'center' } }, cell('L'), cell('R'));
}
export function rcButtonLabels(m, pair) { return m === 'flanker' ? pair : m === 'simon' ? [L('Square', 'Kare'), L('Star', 'Yıldız')] : [L('Left', 'Sol'), L('Right', 'Sağ')]; }
export function rcButtons(m, pair, onAnswer, mark) {
  const [a, b] = rcButtonLabels(m, pair);
  const mk = (label, side) => h('button.btn.rc-key' + (mark === side ? '.rc-mark' : ''), { onclick: () => onAnswer && onAnswer(side) }, h('div', { style: { font: '600 20px var(--sans)' } }, label), h('div.dimc', { style: { fontSize: '11px' } }, side === 'L' ? L('← Left arrow', '← Sol ok') : L('Right arrow →', 'Sağ ok →')));
  return h('div.row', { style: { justifyContent: 'center', gap: '10px' } }, mk(a, 'L'), mk(b, 'R'));
}

// ---------- scoring (the single scoring rule used by the game and the calculator) ----------
// +1 per correct, −1 per wrong, omissions 0; reported as net correct per minute of play.
export const rcNet = (c, w) => c - w;
export const rcScore = (c, w, mins) => Math.round(rcNet(c, w) / Math.max(mins, 1 / 60));

// ---------- analysis ----------
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
export const RC_MIN_N = 3; // minimum sample per side before a difference (cost) is reported
export function rcAnalyse(trials, mins) {
  const c = trials.filter((t) => t.ok).length, w = trials.filter((t) => t.r && !t.ok).length, om = trials.filter((t) => !t.r).length;
  const okRT = trials.filter((t) => t.ok).map((t) => t.rt); const st = rtStats(okRT) || {};
  const valid = okRT.filter((x) => x >= 150);
  const grp = (f) => { const tt = trials.filter(f); const ok = tt.filter((t) => t.ok).map((t) => t.rt); return { n: tt.length, nOk: ok.length, acc: tt.length ? tt.filter((t) => t.ok).length / tt.length : NaN, mean: mean(ok), median: rtStats(ok)?.median ?? NaN }; };
  const G = { cong: grp((t) => !t.inc), incong: grp((t) => t.inc), flanker: grp((t) => t.m === 'flanker'), simon: grp((t) => t.m === 'simon'), arrows: grp((t) => t.m === 'arrows'), repeat: grp((t) => t.sw === 0), switch: grp((t) => t.sw === 1) };
  const diff = (a, b) => (a.nOk >= RC_MIN_N && b.nOk >= RC_MIN_N ? a.mean - b.mean : NaN);
  // post-error slowing: correct trials right after an error vs right after a correct answer
  const pe = [], pc = []; for (let i = 1; i < trials.length; i++) { if (!trials[i].ok) continue; if (trials[i - 1].r && !trials[i - 1].ok) pe.push(trials[i].rt); else if (trials[i - 1].ok) pc.push(trials[i].rt); }
  const blocks = []; for (let i = 0; i < trials.length; i += 10) { const b = trials.slice(i, i + 10); blocks.push({ i: blocks.length + 1, acc: b.filter((t) => t.ok).length / b.length, rt: mean(b.filter((t) => t.ok).map((t) => t.rt)) }); }
  return { n: trials.length, c, w, om, acc: trials.length ? c / trials.length : 0, net: rcNet(c, w), perMin: rcScore(c, w, mins), mins, mean: st.mean, median: st.median, p90: st.p90, p95: st.p95, sd: st.sd, fastest: valid.length ? Math.min(...valid) : NaN, antic: okRT.length - valid.length, G,
    conflict: diff(G.incong, G.cong), switchCost: diff(G.switch, G.repeat), pes: pe.length >= RC_MIN_N && pc.length >= RC_MIN_N ? mean(pe) - mean(pc) : NaN, peN: [pe.length, pc.length], blocks };
}
const ms = (x) => (Number.isFinite(x) ? fmt(x, 0) + ' ms' : '–');
const ms1 = (x) => (Number.isFinite(x) ? fmt(x, 1) + ' ms' : '–');
const pctS = (x) => (Number.isFinite(x) ? Math.round(x * 100) + '%' : '–');

export function rcReport(A, trials, { onPractice, onFresh } = {}) {
  const groups = [['cong', ['Congruent', 'Uyumlu']], ['incong', ['Incongruent', 'Uyumsuz']], ['flanker', ['Flanker trials', 'Flanker denemeleri']], ['simon', ['Simon trials', 'Simon denemeleri']], ['arrows', ['Arrow trials', 'Ok denemeleri']], ['repeat', ['Rule repeat', 'Kural tekrarı']], ['switch', ['Rule switch', 'Kural değişimi']]].filter(([k]) => A.G[k].n);
  const need = (x, why) => (Number.isFinite(x) ? (x >= 0 ? '+' : '') + fmt(x, 1) + ' ms' : h('span.dimc', why)); // v1.8: one decimal, computed from unrounded trials
  const seq = trials.map((t) => (t.ok ? 'ok' : t.r ? 'bad' : 'miss'));
  const rtPts = trials.map((t, i) => [i + 1, t.rt ?? NaN, t.ok ? 'var(--pos)' : t.r ? 'var(--neg)' : 'var(--dim)', `#${i + 1} ${LL(RC_TL[t.m])} ${t.inc ? L('incongruent', 'uyumsuz') : L('congruent', 'uyumlu')}: ${t.r ? fmt(t.rt, 0) + ' ms' : L('omission', 'cevapsız')}`]).filter((p) => Number.isFinite(p[1]));
  const okRT = trials.filter((t) => t.ok).map((t) => t.rt);
  const wrong = trials.map((t, i) => ({ t, i })).filter((x) => !x.t.ok);
  // v1.8: lead with one observation and one action, then the numbers
  const gc = A.G.cong, gi = A.G.incong; const wrongInc = wrong.filter((x) => x.t.inc).length, wrongCon = wrong.length - wrongInc;
  const accTxt = (g) => `${g.nOk}/${g.n} (${g.n ? fmt(100 * g.nOk / g.n, 1) : '–'}%)`;
  const lead = !wrong.length ? h('div.lead-box', h('b', L('No errors in this session.', 'Bu oturumda hata yok.')), ' ', L('Next: keep accuracy and try a shorter response window.', 'Sıradaki: isabeti koru, daha kısa cevap penceresi dene.'))
    : h('div.lead-box', h('div', h('b', wrongInc >= wrongCon ? L(`Most errors were on incongruent trials (${wrongInc} of ${wrong.length}).`, `Hataların çoğu uyumsuz denemelerde (${wrong.length} hatanın ${wrongInc}'i).`) : L(`Most errors were on congruent trials (${wrongCon} of ${wrong.length}).`, `Hataların çoğu uyumlu denemelerde (${wrong.length} hatanın ${wrongCon}'i).`))),
      gc.n && gi.n ? h('div.dimc', L(`Congruent ${accTxt(gc)} · incongruent ${accTxt(gi)}. One session is too little to call this a lasting weakness.`, `Uyumlu ${accTxt(gc)} · uyumsuz ${accTxt(gi)}. Tek oturum kalıcı bir zayıflık demek için az.`)) : null,
      h('div.row', { style: { gap: '8px', marginTop: '6px', flexWrap: 'wrap' } }, onPractice ? btn(L(`Retry these ${wrong.length} errors (same stimuli)`, `${wrong.length} hatayı tekrar çöz (aynı uyaranlar)`), () => onPractice(wrong.map((x) => x.t)), 'pri') : null, onFresh ? btn(L('Then try new stimuli (practice)', 'Ardından yeni uyaranlarla dene (pratik)'), () => onFresh()) : null));
  const secs = A.mins * 60; const netBox = h('div.note.center', L(`Net / min = (correct ${A.c} − wrong ${A.w}) ÷ ${fmt(secs, 1)} s (${fmt(A.mins, 3)} min) = ${fmt(A.net / A.mins, 2)} → shown rounded: ${A.perMin}. Omissions cost nothing.`, `Net / dk = (doğru ${A.c} − yanlış ${A.w}) ÷ ${fmt(secs, 1)} sn (${fmt(A.mins, 3)} dk) = ${fmt(A.net / A.mins, 2)} → yuvarlanmış: ${A.perMin}. Cevapsızlar puan düşürmez.`));
  return h('div', lead,
    h('div.row', { style: { justifyContent: 'center', gap: '16px', flexWrap: 'wrap' } },
      stat(L('Trials', 'Deneme'), String(A.n)), stat(L('Correct', 'Doğru'), String(A.c), 'g'), stat(L('Wrong', 'Yanlış'), String(A.w), 'r'), stat(L('Omissions', 'Cevapsız'), String(A.om)), stat(L('Accuracy', 'İsabet'), pctS(A.acc)), stat(L('Net / min', 'Net / dk'), String(A.perMin), A.perMin >= 0 ? 'g' : 'r')), netBox,
    h('div.row', { style: { justifyContent: 'center', gap: '16px', flexWrap: 'wrap', marginTop: '6px' } },
      stat(L('Mean RT', 'Ort. RT'), ms(A.mean)), stat(L('Median', 'Medyan'), ms(A.median)), stat('P90', ms(A.p90)), stat('P95', ms(A.p95)), stat(L('Fastest valid', 'En hızlı geçerli'), ms(A.fastest)), stat(L('SD', 'SS'), ms(A.sd))),
    h('div.row', { style: { justifyContent: 'center', gap: '16px', flexWrap: 'wrap', marginTop: '6px' } },
      stat(L('Conflict cost', 'Çatışma maliyeti'), need(A.conflict, L(`needs ≥${RC_MIN_N} correct of each`, `her birinden ≥${RC_MIN_N} doğru gerekir`)), 'a'),
      A.G.switch.n || A.G.repeat.n ? stat(L('Switch cost', 'Geçiş maliyeti'), need(A.switchCost, L('needs Mixed mode data', 'Karışık mod verisi gerekir')), 'a') : null,
      stat(L('Post-error slowing', 'Hata sonrası yavaşlama'), need(A.pes, L(`n=${A.peN[0]}/${A.peN[1]}: too few`, `n=${A.peN[0]}/${A.peN[1]}: yetersiz`)))),
    h('div.note.center', L('Conflict cost = mean correct incongruent RT − mean correct congruent RT. Switch cost = mean correct switch RT − mean correct repeat RT. Post-error slowing = mean correct RT right after an error − right after a correct answer. Differences are shown only with enough correct trials on both sides.', 'Çatışma maliyeti = doğru uyumsuz ort. RT − doğru uyumlu ort. RT. Geçiş maliyeti = doğru geçiş ort. RT − doğru tekrar ort. RT. Hata sonrası yavaşlama = hatadan hemen sonraki doğru RT − doğrudan sonraki doğru RT. Farklar sadece iki tarafta da yeterli doğru deneme varsa gösterilir.')),
    table([L('Group', 'Grup'), 'n', L('Correct', 'Doğru'), L('Accuracy', 'İsabet'), L('Mean RT', 'Ort. RT'), L('Median RT', 'Medyan RT')], groups.map(([k, n]) => [LL(n), String(A.G[k].n), String(A.G[k].nOk), pctS(A.G[k].acc), ms1(A.G[k].mean), ms1(A.G[k].median)]), 'nums'),
    h('div.grid-charts',
      lineChart([{ pts: rtPts, dots: true, color: 'var(--dim)', width: 0.6 }, { pts: rtPts.map((p, i, a) => [p[0], rolling(a.map((q) => q[1]), 8)[i]]), color: 'var(--acc)' }], { cap: L('Reaction time by trial (green correct, red wrong; amber = rolling mean of 8: deterioration)', 'Denemeye göre tepki süresi (yeşil doğru, kırmızı yanlış; turuncu = 8\'lik hareketli ortalama: yorulma)'), xlab: L('trial', 'deneme'), ylab: 'ms' }),
      barChart(A.blocks.map((b) => ({ label: String(b.i), value: b.acc * 100, color: b.acc >= 0.9 ? 'var(--pos)' : b.acc >= 0.75 ? 'var(--acc)' : 'var(--neg)', tip: `${L('block', 'blok')} ${b.i}: ${Math.round(b.acc * 100)}%` })), { cap: L('Accuracy by block of 10 trials (%)', '10 denemelik bloklara göre isabet (%)'), ymax: 100 }),
      barChart([{ label: L('congruent', 'uyumlu'), value: A.G.cong.mean, color: 'var(--blu)' }, { label: L('incongruent', 'uyumsuz'), value: A.G.incong.mean, color: 'var(--red)' }, ...RC_MODES.filter((m) => A.G[m].nOk).map((m) => ({ label: LL(RC_TL[m]), value: A.G[m].mean, color: 'var(--acc)' }))], { cap: L('Mean correct RT: congruent vs incongruent, and by mode (ms)', 'Doğru ort. RT: uyumlu ve uyumsuz, moda göre (ms)') }),
      histogram(okRT, { cap: L('Reaction-time distribution, correct answers (ms)', 'Tepki süresi dağılımı, doğru cevaplar (ms)'), unit: ' ms' }),
      scatter(A.blocks.filter((b) => Number.isFinite(b.rt)).map((b) => [b.rt, b.acc * 100, null, `${L('block', 'blok')} ${b.i}: ${fmt(b.rt, 0)} ms, ${Math.round(b.acc * 100)}%`]), { cap: L('Speed versus accuracy (each dot = one block of 10)', 'Hız ve isabet (her nokta = 10 denemelik blok)'), xlab: 'ms', ylab: '%' }),
      strip(seq, { cap: L('Error sequence (green correct, red wrong, grey omission)', 'Hata dizisi (yeşil doğru, kırmızı yanlış, gri cevapsız)') })),
    wrong.length ? h('details.fold', { open: wrong.length <= 12 }, h('summary', L(`Replay of every incorrect trial (${wrong.length})`, `Her yanlış denemenin tekrarı (${wrong.length})`)),
      h('div', h('div.rc-replays', wrong.map(({ t, i }) => h('div.rc-rep', h('div.dimc', `#${i + 1} · ${LL(RC_TL[t.m])} · ${t.inc ? L('incongruent', 'uyumsuz') : L('congruent', 'uyumlu')}`), rcStim(t, { small: true, hl: true }),
        h('div', { style: { fontSize: '12px' } }, L('Correct: ', 'Doğru: '), h('b.good', t.ans === 'L' ? '←' : '→'), ' · ', L('You: ', 'Sen: '), t.r ? h('b.bad', t.r === 'L' ? '←' : '→') : h('b.dimc', L('no answer', 'cevap yok')), t.r ? ' · ' + fmt(t.rt, 0) + ' ms' : '')))),
        onPractice ? h('div.center', { style: { marginTop: '8px' } }, btn(L('Practise these exact stimuli again', 'Bu uyaranların aynısını tekrar çalış'), () => onPractice(wrong.map((x) => x.t)), 'pri')) : null)) : h('div.note.center', L('No incorrect trials in this session.', 'Bu oturumda yanlış deneme yok.')));
}

// ---------- the game ----------
export const responseConflict = {
  id: 'response-conflict', mod: 'cognitive', icon: '⟨⟩',
  name: ['Response Conflict', 'Tepki Çatışması'],
  blurb: ['A timed reaction drill for response inhibition and selective attention: Flanker (letters), Simon (shapes) and Arrows.', 'Tepki ketleme ve seçici dikkat için süreli refleks çalışması: Flanker (harfler), Simon (şekiller) ve Oklar.'],
  scoreLabel: ['Net correct per minute', 'Dakikada net doğru'], scoreDp: 0,
  presets: { easy: { mode: 'arrows', mins: 1 }, medium: { mode: 'flanker', mins: 4 }, hard: { mode: 'mixed', mins: 4 } },
  settings: [
    { k: 'mode', l: ['Mode', 'Mod'], t: 'seg', o: [{ v: 'flanker', l: ['Flanker', 'Flanker'] }, { v: 'simon', l: ['Simon', 'Simon'] }, { v: 'arrows', l: ['Arrows', 'Oklar'] }, { v: 'mixed', l: ['Mixed', 'Karışık'] }], def: 'flanker' },
    { k: 'mins', l: ['Timer', 'Süre'], t: 'num', min: 1, max: 10, def: 4, unit: ['min', 'dk'] },
    { k: 'incong', l: ['Conflicting share', 'Çatışmalı oran'], t: 'seg', o: [{ v: 0, l: ['Only congruent', 'Sadece uyumlu'] }, { v: 0.3, l: ['30%', '%30'] }, { v: 0.5, l: ['50%', '%50'] }, { v: 0.7, l: ['70%', '%70'] }, { v: 1, l: ['Only incongruent', 'Sadece uyumsuz'] }], def: 0.5 },
    { k: 'train', l: ['Training type', 'Antrenman türü'], t: 'seg', o: [{ v: 'standard', l: ['Standard', 'Standart'] }, { v: 'accuracy', l: ['Accuracy first', 'Önce isabet'] }, { v: 'progressive', l: ['Progressive speed', 'Artan hız'] }, { v: 'window', l: ['Fixed response window', 'Sabit cevap penceresi'] }], def: 'standard' },
    { k: 'window', l: ['Response window', 'Cevap penceresi'], t: 'num', min: 300, max: 3000, step: 50, def: 900, unit: ['ms', 'ms'], show: (c) => c.train === 'window' },
    { k: 'switchP', l: ['Rule switching (Mixed)', 'Kural değişimi (Karışık)'], t: 'seg', o: [{ v: 'random', l: ['Random', 'Rastgele'] }, { v: '0.25', l: ['25%', '%25'] }, { v: '0.5', l: ['50%', '%50'] }, { v: '0.9', l: ['90% (switch drill)', '%90 (geçiş drili)'] }], def: 'random', show: (c) => c.mode === 'mixed' },
    { k: 'n', l: ['Stop after N trials (0 = timer only)', 'N denemede bitir (0 = sadece süre)'], t: 'num', min: 0, max: 400, def: 0 },
  ],
  howto: () => h('div',
    h('p', L('Act on the relevant feature of each stimulus and ignore the conflicting one. Answer with the arrow keys (or tap the two buttons).', 'Her uyaranın ilgili özelliğine göre cevap ver, çatışan özelliği yok say. Ok tuşlarıyla (ya da iki butona dokunarak) cevapla.')),
    h('ul', h('li', h('b', 'Flanker: '), L('each session pairs two letters, one for the left and one for the right (e.g. K = ', 'her seans iki harfi eşler, biri sol biri sağ için (ör. K = '), kbd('←'), ', S = ', kbd('→'), L('). A row of seven letters appears: answer the side of the CENTRAL letter and ignore the six around it.', '). Yedi harflik bir satır çıkar: ORTADAKİ harfin tarafını cevapla, etrafındaki altıyı yok say.')),
      h('li', h('b', 'Simon: '), L('a square or a star appears in the left or right box. Answer the SHAPE wherever it appears: Square = ', 'sol ya da sağ kutuda bir kare ya da yıldız çıkar. Nerede çıkarsa çıksın ŞEKLE göre cevap ver: Kare = '), kbd('←'), L(', Star = ', ', Yıldız = '), kbd('→'), '.'),
      h('li', h('b', L('Arrows: ', 'Oklar: ')), L('a row of five arrows. Answer the direction of the MIDDLE arrow; the four around it point the other way about half the time.', 'beş oktan bir satır. ORTADAKİ okun yönünü cevapla; etrafındaki dört ok yaklaşık yarı yarıya ters yönü gösterir.')),
      h('li', h('b', L('Mixed: ', 'Karışık: ')), L('the three tasks interleave trial by trial (app extra).', 'üç görev deneme deneme karışır (uygulama eki).'))),
    h('p', L('Scoring: +1 for each correct answer, −1 for each mistake, 0 for an omission (only possible with a response window). The score is net correct per minute. The results also show your conflict cost: the extra time your correct answers take when the distractors disagree with the target.', 'Puanlama: her doğru +1, her hata −1, cevapsız 0 (sadece cevap penceresi varken olur). Puan dakika başına net doğrudur. Sonuçta çatışma maliyetin de görünür: çeldiriciler hedefle çeliştiğinde doğru cevaplarının fazladan aldığı süre.')),
    h('div.tip', L('Fix your eyes on the centre, answer fast, and do not let a mistake slow the next trial.', 'Gözünü merkeze sabitle, hızlı cevap ver ve bir hatanın sonraki denemeyi yavaşlatmasına izin verme.'))),
  run(stage, cfg, api) {
    const clock = api.clock; const replay = Array.isArray(cfg.replay) && cfg.replay.length ? cfg.replay.map((t) => ({ ...t })) : null;
    const pair = replay?.find((t) => t.m === 'flanker')?.s.pair || R.pick(RC_PAIRS);
    const timed = !cfg.noTimer && !replay; const hintDim = !!cfg.hint;
    let cur = null, t0 = 0, tStart = 0, over = false, prem = 0, wait = false, prevM = null, ri = 0, win = cfg.train === 'progressive' ? 1500 : cfg.train === 'window' ? cfg.window : 0, streak = 0, winTimer = null;
    const trials = [];
    clear(stage); const hud = h('div.hud'); const bar = h('div', { style: { height: '3px', background: 'var(--red)', width: '0%', transition: 'width .25s linear' } });
    const area = h('div.center', { style: { minHeight: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center' } }); const btns = h('div'); const fb = h('div.center', { style: { minHeight: '22px', fontSize: '13px' } });
    stage.append(hud, h('div', { style: { width: '100%', background: 'var(--bd)' } }, bar), area, btns, fb);
    const counts = () => { const c = trials.filter((t) => t.ok).length, w = trials.filter((t) => t.r && !t.ok).length, om = trials.filter((t) => !t.r).length; return { c, w, om }; };
    const tick = () => { const { c, w, om } = counts(); clear(hud);
      const left = timed ? Math.max(0, cfg.mins * 60000 - (now() - tStart)) : null;
      hud.append(...[h('span.mono', timed ? '⏱ ' + Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0') : replay ? L(`Replay ${ri}/${replay.length}`, `Tekrar ${ri}/${replay.length}`) : L('untimed practice', 'süresiz pratik')), h('span', L('Correct ', 'Doğru '), h('b.good', String(c))), h('span', L('Mistakes ', 'Hata '), h('b.bad', String(w))), win ? h('span', L('Window ', 'Pencere '), h('b', win + ' ms'), L(' · missed ', ' · kaçan '), h('b', String(om))) : null, h('span', L('Score ', 'Puan '), h('b', String(c - w)))].filter(Boolean));
      if (timed) { bar.style.width = (100 * left / (cfg.mins * 60000)) + '%'; if (left <= 0) end(); } };
    const next = () => {
      if (over) return; if ((cfg.n && trials.length >= cfg.n) || (replay && ri >= replay.length)) return end();
      let t; if (replay) t = { ...replay[ri++] }; else { const m = rcPickMode(cfg, prevM); t = rcTrial(m, R.chance(cfg.incong ?? 0.5), pair); }
      t.sw = cfg.mode === 'mixed' && prevM ? (t.m === prevM ? 0 : 1) : null;
      clear(btns); btns.appendChild(rcButtons(t.m, pair, answer)); clear(area); clear(fb); cur = null; wait = true;
      clock.after(R.int(250, 600), () => { if (over) return; clear(area); wait = false; area.appendChild(rcStim(t, { dim: hintDim, hl: hintDim })); cur = t; t0 = now(); tick();
        if (win) winTimer = clock.after(win, () => { if (cur === t) record(null); }); });
    };
    const record = (a) => { const t = cur; if (!t) return; cur = null; const rt = a ? now() - t0 : null; const ok = a === t.ans;
      trials.push({ m: t.m, inc: t.inc, ans: t.ans, s: t.s, r: a, rt, ok, sw: t.sw }); prevM = t.m;
      if (a) { const bb = btns.querySelectorAll('.rc-key')[a === 'L' ? 0 : 1]; if (bb) flash(bb, ok ? 'good' : 'bad'); }
      if (cfg.train === 'progressive') { if (ok) { streak++; if (streak % 5 === 0) win = Math.max(400, win - 50); } else { streak = 0; win = Math.min(1500, win + 100); } }
      if (!ok && (cfg.train === 'accuracy' || cfg.feedback)) { clear(fb); fb.append(h('span.bad', a ? L('Wrong. ', 'Yanlış. ') : L('Too slow. ', 'Geç kaldın. ')), L('Correct: ', 'Doğrusu: '), h('b', t.ans === 'L' ? '← ' + L('left', 'sol') : '→ ' + L('right', 'sağ')), ' · ', t.m === 'flanker' ? L('the central letter decides', 'ortadaki harf belirler') : t.m === 'simon' ? L('the shape decides, not its side', 'taraf değil şekil belirler') : L('the middle arrow decides', 'ortadaki ok belirler'));
        area.querySelectorAll('.rc-ch').forEach((x, i, all) => { if (i !== (all.length === 7 ? 3 : 2)) x.style.opacity = 0.18; }); clock.after(1300, next); }
      else next(); tick(); };
    const answer = (a) => { if (over) return; if (!cur) { if (wait) prem++; return; } record(a); };
    clock.key((e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); answer('L'); } else if (e.key === 'ArrowRight') { e.preventDefault(); answer('R'); } });
    const end = () => { if (over) return; over = true; cur = null; const mins = Math.max((now() - tStart) / 60000, 1 / 60); const A = rcAnalyse(trials, mins);
      const head = A.acc >= 0.95 ? L('Sharp work.', 'Keskin iş.') : A.acc >= 0.85 ? L('Solid session.', 'Sağlam seans.') : L('Accuracy first next time.', 'Bir dahakine önce isabet.');
      api.finish({ score: A.perMin, acc: A.n ? A.acc : undefined, rt: A.median, tag: LL(RC_TL[cfg.mode]) + (timed ? ' · ' + (cfg.n ? fmt(mins, 1) : cfg.mins) + L(' min', ' dk') : ''),
        trials: trials.map((t) => ({ m: t.m, inc: t.inc ? 1 : 0, ans: t.ans, s: t.s, r: t.r, rt: t.rt == null ? null : Math.round(t.rt), ok: t.ok ? 1 : 0, sw: t.sw })), meta: { mins: +mins.toFixed(3), prem, pair, mode: cfg.mode },
        summary: h('div', h('div.center', h('div', { style: { font: '600 22px var(--sans)', margin: '4px 0' } }, head)), rcReport(A, trials, { onPractice: api.practise ? (list) => api.practise({ replay: list, noTimer: true, feedback: true }) : null, onFresh: api.practise ? () => api.practise({ feedback: true }) : null })) }); };
    const cd = (k) => { clear(area); clear(btns); area.appendChild(h('div.center', h('div', { style: { font: '600 22px var(--sans)' } }, L('Response Conflict', 'Tepki Çatışması')), h('div', { style: { font: '600 42px var(--mono)', color: 'var(--acc)' } }, String(k)), h('div.dimc', LL(RC_TL[cfg.mode])),
      // v1.8: this session's mapping, large and before the first stimulus (the letters can differ from the tutorial's)
      h('div.rc-rule', { 'aria-live': 'polite' }, cfg.mode === 'flanker' ? L(`Centre letter decides: ${pair[0]} = ← · ${pair[1]} = →`, `Ortadaki harf belirler: ${pair[0]} = ← · ${pair[1]} = →`) : cfg.mode === 'simon' ? L('Shape decides, not position: Square = ← · Star = →', 'Konum değil şekil belirler: Kare = ← · Yıldız = →') : cfg.mode === 'arrows' ? L('Middle arrow decides', 'Ortadaki ok belirler') : L(`Mixed: letters ${pair[0]} = ← · ${pair[1]} = →, Square = ← · Star = →, middle arrow`, `Karışık: harf ${pair[0]} = ← · ${pair[1]} = →, Kare = ← · Yıldız = →, ortadaki ok`)))); if (cfg.mode !== 'mixed') btns.appendChild(rcButtons(cfg.mode, pair, null)); if (k > 1) clock.after(800, () => cd(k - 1)); else clock.after(800, () => { tStart = now(); if (timed) clock.every(250, tick); tick(); next(); }); };
    cd(replay ? 1 : 3);
  },
};
// rebuild trial objects from a stored session record (no regeneration of values)
export const rcFromRecord = (rec) => (rec.trials || []).map((t) => ({ m: t.m, inc: !!t.inc, ans: t.ans, s: t.s, r: t.r, rt: t.rt, ok: !!t.ok, sw: t.sw }));
