// Numerical (Math Trainer, Sequence Trainer, Fractions to Decimals, Scale Weights), Probability Trainer, Fermi Questions
import { L, LL, h, clear, R, fmt, num, timeBar, btn, numInput, table, flash, stat, store, gcd, choose, fact, rtStats, rtRow } from '../core.js';
import { shapeSvg } from './cog1.js';
import { runQA, keypad } from '../answer.js';

// Generic timed Q&A engine: every numerical game runs on the shared answer-submission engine (src/answer.js)
function qaRun(stage, cfg, api, gen, o = {}) { return runQA(stage, cfg, api, gen, o); }
export { keypad };
// ---------- shortcut library (conventional / fastest / alternative / common mistake) ----------
export function shortcutText(op, a, b, ans) {
  const out = { conv: '', fast: '', alt: '', mist: '' }; const f = (x) => fmt(x, 4, { trim: true, sep: false });
  if (op === '*') { out.conv = L(`Long multiplication: ${a} × ${b} digit by digit.`, `Uzun çarpma: ${a} × ${b} basamak basamak.`);
    const near = (x) => [10, 100, 1000].find((B) => Math.abs(x - B) <= B * 0.15);
    if (a === b && a % 10 === 5) { const t = (a - 5) / 10; out.fast = L(`Square ending in 5: ${t} × ${t + 1} = ${t * (t + 1)}, then append 25 → ${ans}.`, `5 ile biten kare: ${t} × ${t + 1} = ${t * (t + 1)}, sonuna 25 ekle → ${ans}.`); }
    else if (a === b) { const r = Math.round(a / 10) * 10, d = a - r; out.fast = L(`(${r}${d >= 0 ? '+' : '−'}${Math.abs(d)})² = ${r}² ${d >= 0 ? '+' : '−'} 2·${r}·${Math.abs(d)} + ${d * d} = ${r * r} ${d >= 0 ? '+' : '−'} ${2 * r * Math.abs(d)} + ${d * d} = ${ans}.`, `(${r}${d >= 0 ? '+' : '−'}${Math.abs(d)})² = ${r}² ${d >= 0 ? '+' : '−'} 2·${r}·${Math.abs(d)} + ${d * d} = ${r * r} ${d >= 0 ? '+' : '−'} ${2 * r * Math.abs(d)} + ${d * d} = ${ans}.`); }
    else if (b === 5 || a === 5) { const x = b === 5 ? a : b; out.fast = L(`×5 = ×10 ÷ 2: ${x}0 ÷ 2 = ${ans}.`, `×5 = ×10 ÷ 2: ${x}0 ÷ 2 = ${ans}.`); }
    else if (b === 25 || a === 25) { const x = b === 25 ? a : b; out.fast = L(`×25 = ×100 ÷ 4: ${x * 100} ÷ 4 = ${ans}.`, `×25 = ×100 ÷ 4: ${x * 100} ÷ 4 = ${ans}.`); }
    else if (b === 11 || a === 11) { const x = b === 11 ? a : b; out.fast = L(`×11 = ×10 + ×1: ${x * 10} + ${x} = ${ans}.`, `×11 = ×10 + ×1: ${x * 10} + ${x} = ${ans}.`); }
    else if (b === 9 || a === 9) { const x = b === 9 ? a : b; out.fast = L(`×9 = ×10 − ×1: ${x * 10} − ${x} = ${ans}.`, `×9 = ×10 − ×1: ${x * 10} − ${x} = ${ans}.`); }
    else if (near(a) && near(a) === near(b) && near(a) >= 100) { const B = near(a), da = a - B, db = b - B; out.fast = L(`Near ${B}: (${B}${da >= 0 ? '+' : ''}${da})(${B}${db >= 0 ? '+' : ''}${db}) = ${B}·(${a}${db >= 0 ? '+' : ''}${db}) + (${da})(${db}) = ${B * (a + db)} + ${da * db} = ${ans}.`, `${B} civarı: (${B}${da >= 0 ? '+' : ''}${da})(${B}${db >= 0 ? '+' : ''}${db}) = ${B}·(${a}${db >= 0 ? '+' : ''}${db}) + (${da})(${db}) = ${B * (a + db)} + ${da * db} = ${ans}.`); }
    else if (Math.abs(a - b) % 2 === 0 && Math.abs(a - b) <= 20 && a !== b) { const m = (a + b) / 2, d = Math.abs(a - b) / 2; out.fast = L(`Difference of squares: ${m}² − ${d}² = ${m * m} − ${d * d} = ${ans}.`, `Kareler farkı: ${m}² − ${d}² = ${m * m} − ${d * d} = ${ans}.`); }
    else { const [x, y] = a >= b ? [a, b] : [b, a]; const r = Math.round(x / 10) * 10, d = x - r; out.fast = L(`Split the larger number: ${y} × ${r} ${d >= 0 ? '+' : '−'} ${y} × ${Math.abs(d)} = ${y * r} ${d >= 0 ? '+' : '−'} ${y * Math.abs(d)} = ${ans}.`, `Büyük sayıyı böl: ${y} × ${r} ${d >= 0 ? '+' : '−'} ${y} × ${Math.abs(d)} = ${y * r} ${d >= 0 ? '+' : '−'} ${y * Math.abs(d)} = ${ans}.`); }
    out.alt = L(`Check the last digit: ${a % 10} × ${b % 10} ends in ${(a % 10) * (b % 10) % 10}; check the size: about ${f(+a.toPrecision(1) * +b.toPrecision(1))}.`, `Son rakam kontrolü: ${a % 10} × ${b % 10} sonu ${(a % 10) * (b % 10) % 10}; büyüklük kontrolü: yaklaşık ${f(+a.toPrecision(1) * +b.toPrecision(1))}.`);
    out.mist = L('Dropping a carry or a zero when splitting; always re-check the order of magnitude.', 'Bölerken eldeyi ya da sıfırı kaçırmak; büyüklük mertebesini her zaman tekrar kontrol et.'); }
  else if (op === '/') { out.conv = L(`Long division: ${a} ÷ ${b}.`, `Uzun bölme: ${a} ÷ ${b}.`); out.fast = L(`Think "${b} × ? = ${a}": ${b} × ${ans} = ${a}.`, `"${b} × ? = ${a}" diye düşün: ${b} × ${ans} = ${a}.`); out.alt = L(`Simplify first: divide both by a common factor (${gcd(a, b)}).`, `Önce sadeleştir: ikisini ortak bölenle böl (${gcd(a, b)}).`); out.mist = L('Off-by-one in the quotient digit; verify by multiplying back.', 'Bölüm rakamında bir kaydırma; geri çarparak doğrula.'); }
  else if (op === '+') { const r = Math.round(b / 10) * 10, d = r - b; out.conv = L('Column addition right to left with carries.', 'Sağdan sola eldeli sütun toplaması.');
    // v1.8: operand-specific one-liner, e.g. 44 + 81: "44 + 80 = 124, then add 1 → 125"
    out.fast = d === 0 ? L(`${a} + ${b}: add the tens directly → ${ans}.`, `${a} + ${b}: onlukları doğrudan topla → ${ans}.`) : L(`${a} + ${r} = ${a + r}, then ${d > 0 ? 'subtract' : 'add'} ${Math.abs(d)} → ${ans}.`, `${a} + ${r} = ${a + r}, sonra ${Math.abs(d)} ${d > 0 ? 'çıkar' : 'ekle'} → ${ans}.`);
    const pv = (x) => { const u = x % 10, t = x - u; return [t, u]; }; const [ta, ua] = pv(a), [tb, ub] = pv(b);
    out.alt = a < 1000 && b < 1000 && Number.isInteger(a) && Number.isInteger(b) ? L(`Tens then units: ${ta} + ${tb} = ${ta + tb}; ${ua} + ${ub} = ${ua + ub}; ${ta + tb} + ${ua + ub} = ${ans}.`, `Önce onluklar, sonra birlikler: ${ta} + ${tb} = ${ta + tb}; ${ua} + ${ub} = ${ua + ub}; ${ta + tb} + ${ua + ub} = ${ans}.`) : L('Add left to right by place value.', 'Basamak değerine göre soldan sağa topla.');
    out.mist = ua + ub >= 10 ? L(`Forgetting the carry: ${ua} + ${ub} = ${ua + ub} carries 1 ten.`, `Eldeyi unutmak: ${ua} + ${ub} = ${ua + ub}, 1 onluk elde var.`) : L('Mixing up place values.', 'Basamak değerlerini karıştırmak.'); }
  else if (op === '-') { const r = Math.round(b / 10) * 10, d = r - b; out.conv = L('Column subtraction with borrowing.', 'Ödünç almalı sütun çıkarması.'); out.fast = d === 0 ? L(`${a} − ${b} = ${ans}.`, `${a} − ${b} = ${ans}.`) : L(`${a} − ${r} = ${a - r}, then ${d > 0 ? 'add' : 'subtract'} ${Math.abs(d)} → ${ans}.`, `${a} − ${r} = ${a - r}, sonra ${Math.abs(d)} ${d > 0 ? 'ekle' : 'çıkar'} → ${ans}.`); out.alt = L(`Count up from ${b} to ${a}: the gap is ${ans}.`, `${b}'den ${a}'ya yukarı say: aradaki fark ${ans}.`); out.mist = L('Adjusting in the wrong direction after rounding.', 'Yuvarladıktan sonra ters yönde düzeltmek.'); }
  return out;
}
function shortcut(op, a, b, ans) { const t = shortcutText(op, a, b, ans); if (!t.fast) return null;
  return h('div', { style: { fontSize: '13px' } }, ...[[L('Conventional', 'Klasik'), t.conv], [L('Fastest', 'En hızlı'), t.fast], [L('Check / alternative', 'Kontrol / alternatif'), t.alt], [L('Common mistake', 'Sık hata'), t.mist]].filter((x) => x[1]).map(([k, v]) => h('div', { style: { margin: '3px 0' } }, h('b', k + ': '), v))); }
function extraQ(kind, S, cfg) {
  const F = (x) => fmt(x, 4, { trim: true, sep: false }); const o = (Q) => Object.assign({ tol: 1e-6, fmt: (x) => F(x), optFmt: (x) => F(x), opts: cfg.fmtA === 'mc' ? mcFrom(Q.a, near(Q.a, Q.dp ?? 0)) : null }, Q);
  if (kind === 'pct') { const p = R.pick([5, 10, 12, 12.5, 15, 20, 25, 30, 35, 40, 45, 60, 75, 80, 120, 150]); const y = R.int(2, [20, 60, 200][S - 1]) * (p === 12.5 ? 8 : 4); const a = p * y / 100; const q = `${F(p)}% × ${y} =`;
    return o({ q, txt: q, a, dp: 1, expl: cfg.expl ? h('div', h('b', L('Fastest: ', 'En hızlı: ')), L(`x% of y = y% of x; ${F(p)}% = ${F(p / 100)} → ${y} × ${F(p / 100)} = ${F(a)}. 10% = ${F(y / 10)} is a quick anchor.`, `y'nin %x'i = x'in %y'si; %${F(p)} = ${F(p / 100)} → ${y} × ${F(p / 100)} = ${F(a)}. %10 = ${F(y / 10)} hızlı bir dayanak.`)) : null }); }
  if (kind === 'sq') { const x = R.int(...[[4, 25], [11, 60], [31, 130]][S - 1]); const q = `${x}² =`; return o({ q, txt: q, a: x * x, expl: cfg.expl ? shortcut('*', x, x, x * x) : null }); }
  if (kind === 'sqrt') { const x = R.int(...[[4, 20], [11, 50], [21, 120]][S - 1]); const q = `√${x * x} =`; return o({ q, txt: q, a: x, expl: cfg.expl ? h('div', h('b', L('Fastest: ', 'En hızlı: ')), L(`Bracket with known squares, then use the last digit: ${x * x} ends in ${(x * x) % 10}, so the root ends in ${[...Array(10).keys()].filter((d) => (d * d) % 10 === (x * x) % 10).join(' or ')}.`, `Bilinen karelerle aralığı bul, sonra son rakamı kullan: ${x * x} sonu ${(x * x) % 10}, kökün sonu ${[...Array(10).keys()].filter((d) => (d * d) % 10 === (x * x) % 10).join(' ya da ')}.`)) : null }); }
  const a = R.int(...[[12, 99], [101, 999], [1001, 9999]][S - 1]), b = R.int(...[[3, 19], [11, 99], [11, 99]][S - 1]); const q = `≈ ${a} × ${b}  (±5%)`;
  return { q, txt: q, a: a * b, check: (v) => Math.abs(num(v) - a * b) <= 0.05 * a * b, fmt: (x) => F(x), expl: cfg.expl ? h('div', h('b', L('Fastest: ', 'En hızlı: ')), L(`Round one factor and compensate the other: ${a} × ${b} ≈ ${Math.round(a / 10) * 10} × ${b} = ${Math.round(a / 10) * 10 * b}. Any answer within ±5% (${Math.round(0.95 * a * b)}–${Math.round(1.05 * a * b)}) scores.`, `Bir çarpanı yuvarla, diğerini dengele: ${a} × ${b} ≈ ${Math.round(a / 10) * 10} × ${b} = ${Math.round(a / 10) * 10 * b}. ±%5 içindeki her cevap (${Math.round(0.95 * a * b)}–${Math.round(1.05 * a * b)}) geçerli.`)) : null };
}
function slowest(log) { const ok = log.filter((x) => x.ok); if (ok.length < 4) return null; const med = rtStats(ok.map((x) => x.rt))?.median || 0; const sl = ok.filter((x) => x.rt > 1.5 * med).sort((a, b) => b.rt - a.rt).slice(0, 5); if (!sl.length) return null;
  return h('details.fold', h('summary', L(`Correct but slow (${sl.length})`, `Doğru ama yavaş (${sl.length})`)), h('div', table(['#', L('Question', 'Soru'), L('Answer', 'Cevap'), 'RT'], sl.map((x) => [String(x.k), x.q.txt || (typeof x.q.q === 'string' ? x.q.q : '…'), x.q.fmt ? x.q.fmt(x.q.a) : String(x.q.a), fmt(x.rt / 1000, 2) + 's'])))); }
const mcFrom = (a, distract, n = 5) => { const s = new Set([a]); for (const d of distract) { if (s.size >= n) break; if (d !== a && isFinite(d)) s.add(d); } let g = 1; while (s.size < n) s.add(a + g++ * (R.chance(0.5) ? 1 : -1)); return R.shuffle([...s]); };
const near = (a, dp = 2) => [a + 10 ** -dp * R.int(1, 9), a - 10 ** -dp * R.int(1, 9), a * 10, a / 10, a + 1, a - 1, Math.round(a * 1.1 * 100) / 100, Math.round(a * 0.9 * 100) / 100].map((x) => Math.round(x * 10 ** (dp + 1)) / 10 ** (dp + 1));

// ======================= MATH TRAINER =======================
export const mathTrainer = {
  id: 'math-trainer', mod: 'numerical', icon: '±',
  name: ['Math Trainer', 'Matematik Antrenörü'],
  blurb: ['Timed mental arithmetic across addition, subtraction, multiplication and division. Track your speed and accuracy.', 'Toplama, çıkarma, çarpma ve bölmede süreli zihinden işlem. Hızını ve isabetini takip et.'],
  scoreLabel: ['Correct per minute', 'Dakikada doğru'], scoreDp: 1,
  presets: { easy: { size: 1, types: 'int', missing: false }, medium: { size: 2, types: 'mix', missing: true }, hard: { size: 3, types: 'mix', missing: true } },
  settings: [
    { k: 'ops', l: ['Operations', 'İşlemler'], t: 'multi', o: [{ v: '+', l: ['Addition', 'Toplama'] }, { v: '-', l: ['Subtraction', 'Çıkarma'] }, { v: '*', l: ['Multiplication', 'Çarpma'] }, { v: '/', l: ['Division', 'Bölme'] }], def: ['+', '-', '*', '/'] },
    { k: 'types', l: ['Number types', 'Sayı tipi'], t: 'seg', o: [{ v: 'int', l: ['Integers', 'Tam sayı'] }, { v: 'dec', l: ['Decimals', 'Ondalık'] }, { v: 'frac', l: ['Fractions', 'Kesir'] }, { v: 'mix', l: ['Mixed', 'Karışık'] }], def: 'mix' },
    { k: 'size', l: ['Number size', 'Sayı büyüklüğü'], t: 'seg', o: [{ v: 1, l: ['Small', 'Küçük'] }, { v: 2, l: ['Medium', 'Orta'] }, { v: 3, l: ['Large', 'Büyük'] }], def: 2 },
    { k: 'missing', l: ['Missing-operand questions (? × 0.35 = 14)', 'Eksik terimli sorular (? × 0.35 = 14)'], t: 'bool', def: true },
    { k: 'fmtA', l: ['Answers', 'Cevaplar'], t: 'seg', o: [{ v: 'open', l: ['Open', 'Açık uçlu'] }, { v: 'mc', l: ['Multiple choice', 'Çoktan seçmeli'] }], def: 'open' },
    { k: 'extra', l: ['Extra question types', 'Ek soru tipleri'], t: 'multi', o: [{ v: 'pct', l: ['Percentages', 'Yüzdeler'] }, { v: 'sq', l: ['Squares', 'Kareler'] }, { v: 'sqrt', l: ['Square roots', 'Karekökler'] }, { v: 'approx', l: ['Approximation (±5%)', 'Yaklaşık (±%5)'] }], def: [] },
    { k: 'custom', l: ['Custom operand ranges (integers)', 'Özel terim aralıkları (tam sayı)'], t: 'bool', def: false },
    { k: 'aMin', l: ['First number min', 'İlk sayı min'], t: 'num', min: 0, max: 99999, def: 12, show: (c) => c.custom },
    { k: 'aMax', l: ['First number max', 'İlk sayı maks'], t: 'num', min: 1, max: 99999, def: 99, show: (c) => c.custom },
    { k: 'bMin', l: ['Second number min', 'İkinci sayı min'], t: 'num', min: 0, max: 99999, def: 3, show: (c) => c.custom },
    { k: 'bMax', l: ['Second number max', 'İkinci sayı maks'], t: 'num', min: 1, max: 99999, def: 19, show: (c) => c.custom },
    { k: 'noTriv', l: ['Exclude ×0, ×1, ×10 and ÷1', '×0, ×1, ×10 ve ÷1 hariç'], t: 'bool', def: true },
    { k: 'expl', l: ['Show shortcut after a wrong answer', 'Yanlış cevaptan sonra kısayolu göster'], t: 'bool', def: true },
    { k: 'min', l: ['Timer in minutes (0 = no timer, play until the questions run out)', 'Süre, dakika (0 = süre yok, sorular bitene kadar)'], t: 'num', min: 0, max: 60, def: 4 },
    { k: 'n', l: ['Questions (max)', 'Soru (en çok)'], t: 'num', min: 10, max: 500, def: 500 },
    { k: 'perQ', l: ['Seconds per question (0 = none)', 'Soru başı saniye (0 = yok)'], t: 'num', min: 0, max: 60, def: 0 },
    { k: 'adaptive', l: ['Adaptive difficulty (off = level locked)', 'Uyarlanır zorluk (kapalı = seviye kilitli)'], t: 'bool', def: false },
  ],
  howto: () => h('div', h('p', L('Quick-fire arithmetic. Type the answer and press Enter (fractions like 3/8 or decimals both accepted), or pick from the options in multiple-choice mode. Score = correct answers per minute.', 'Seri aritmetik. Cevabı yaz ve Enter\'a bas (3/8 gibi kesir ya da ondalık kabul), çoktan seçmeli modda seçeneklerden seç. Puan = dakikada doğru cevap.')),
    h('div.tip', L('Tricks: ×5 = ×10 ÷ 2; ×25 = ×100 ÷ 4; 0.35 = 7/20, so ? × 0.35 = 14 → ? = 14 × 20/7 = 40. Multiply two numbers near 100 with (100−a)(100−b) = 100(100−a−b) + ab.', 'Hileler: ×5 = ×10 ÷ 2; ×25 = ×100 ÷ 4; 0.35 = 7/20, yani ? × 0.35 = 14 → ? = 14 × 20/7 = 40. 100\'e yakın iki sayıyı (100−a)(100−b) = 100(100−a−b) + ab ile çarp.')),
    h('div.tip', L('Open questions build recall; multiple choice trains elimination (estimate the size and last digit, then strike options).', 'Açık uçlu sorular hatırlamayı geliştirir; çoktan seçmeli eleme becerisini (büyüklüğü ve son rakamı tahmin et, seçenekleri ele).'))),
  run(stage, cfg, api) {
    let S = cfg.size; const ops = cfg.ops && cfg.ops.length ? cfg.ops : ['+', '-', '*', '/'];
    const extra = cfg.extra || [];
    const gen0 = () => {
      if (extra.length && R.chance(extra.length / (extra.length + ops.length))) return extraQ(R.pick(extra), S, cfg);
      const op = R.pick(ops); const type = cfg.custom ? 'int' : cfg.types === 'mix' ? R.pick(['int', 'int', 'dec', 'frac']) : cfg.types; let a, b, ans, q;
      if (cfg.custom) { const A = [Math.min(cfg.aMin, cfg.aMax), Math.max(cfg.aMin, cfg.aMax)], B = [Math.min(cfg.bMin, cfg.bMax), Math.max(cfg.bMin, cfg.bMax)]; let k = 0;
        do { a = R.int(...A); b = R.int(...B); k++; } while (k < 50 && cfg.noTriv && (op === '*' || op === '/') && [0, 1, 10].includes(b));
        if (op === '+') ans = a + b; else if (op === '-') { if (b > a) [a, b] = [b, a]; ans = a - b; } else if (op === '*') ans = a * b; else { if (b === 0) b = 1; ans = a; a = a * b; }
        const sym = { '+': '+', '-': '−', '*': '×', '/': '÷' }[op]; q = `${a} ${sym} ${b} =`;
        return { q, txt: q, a: ans, tol: 1e-9, fmt: (x) => fmt(x, 4, { trim: true }), expl: cfg.expl ? shortcut(op, a, b, ans) : null, opts: cfg.fmtA === 'mc' ? mcFrom(ans, near(ans, 0).map(Math.round)) : null, optFmt: (x) => fmt(x, 4, { trim: true }) }; }
      const I = [[2, 20], [10, 99], [100, 999]][S - 1]; const J = [[2, 12], [3, 30], [11, 99]][S - 1];
      if (type === 'frac') { const d1 = R.int(2, [6, 12, 20][S - 1]), d2 = R.int(2, [6, 12, 20][S - 1]), n1 = R.int(1, d1 * 2), n2 = R.int(1, d2 * 2); const fa = n1 / d1, fb = n2 / d2;
        const res = op === '+' ? fa + fb : op === '-' ? fa - fb : op === '*' ? fa * fb : fa / fb; const sym = { '+': '+', '-': '−', '*': '×', '/': '÷' }[op];
        const qn = op === '+' ? n1 * d2 + n2 * d1 : op === '-' ? n1 * d2 - n2 * d1 : op === '*' ? n1 * n2 : n1 * d2; const qd = op === '/' ? d1 * n2 : d1 * d2; const g = gcd(qn, qd) || 1;
        return { q: `${n1}/${d1} ${sym} ${n2}/${d2} =`, txt: `${n1}/${d1} ${sym} ${n2}/${d2}`, a: res, tol: 1e-4, fmt: () => `${qn / g}/${qd / g} = ${fmt(res, 4, { trim: true })}`, opts: cfg.fmtA === 'mc' ? mcFrom(Math.round(res * 1e4) / 1e4, near(res, 3)) : null, optFmt: (x) => fmt(x, 4, { trim: true }), check: cfg.fmtA === 'mc' ? (x) => Math.abs(x - res) < 1e-3 : null }; }
      const dec = type === 'dec'; const r = (x) => (dec ? Math.round(x * 100) / 100 : x);
      if (op === '+') { a = r(R.int(...I) + (dec ? R.int(0, 99) / 100 : 0)); b = r(R.int(...I) + (dec ? R.int(0, 99) / 100 : 0)); ans = r(a + b); }
      if (op === '-') { a = r(R.int(...I) + (dec ? R.int(0, 99) / 100 : 0)); b = r(R.int(...I) + (dec ? R.int(0, 99) / 100 : 0)); if (b > a) [a, b] = [b, a]; ans = r(a - b); }
      if (op === '*') { a = dec ? R.int(...J) / 10 : R.int(...J); b = dec ? R.pick([0.05, 0.15, 0.25, 0.35, 0.45, 0.75, 1.5, 2.5, R.int(2, 99) / 100]) : R.int(...(S === 3 ? [11, 99] : J)); ans = Math.round(a * b * 1e4) / 1e4; }
      if (op === '/') { b = dec ? R.pick([0.2, 0.25, 0.4, 0.5, 0.75, 1.25, 2.5]) : R.int(...J); const qv = dec ? R.int(2, 60) : R.int(...J); a = Math.round(b * qv * 1e4) / 1e4; ans = qv; }
      const sym = { '+': '+', '-': '−', '*': '×', '/': '÷' }[op];
      if (cfg.missing && R.chance(0.3) && (op === '*' || op === '+')) { q = `? ${sym} ${fmt(b, 4, { trim: true, sep: false })} = ${fmt(ans, 4, { trim: true, sep: false })}`; ans = a; }
      else q = `${fmt(a, 4, { trim: true, sep: false })} ${sym} ${fmt(b, 4, { trim: true, sep: false })} =`;
      return { q, txt: q, a: ans, tol: 1e-6, fmt: (x) => fmt(x, 4, { trim: true }), expl: cfg.expl && !dec && !q.startsWith('?') ? shortcut(op, a, b, ans) : null, opts: cfg.fmtA === 'mc' ? mcFrom(ans, near(ans, dec ? 2 : 0).map((x) => (dec ? x : Math.round(x)))) : null, optFmt: (x) => fmt(x, 4, { trim: true }) };
    };
    const gen = () => { for (let i = 0; i < 30; i++) { const Q = gen0(); if (!cfg.noTriv || !/(× ?(0|1|10) =|÷ 1 =|^(0|1|10) ×)/.test(Q.txt || '')) return Q; } return gen0(); };
    // Adaptive levels: Beginner small integers … Elite large mixed numbers with missing operands
    const LV = [[1, 'int', false], [2, 'int', false], [2, 'mix', true], [3, 'int', true], [3, 'mix', true]];
    const adaptive = { levels: [['Beginner', 'Başlangıç'], ['Intermediate', 'Orta'], ['Advanced', 'İleri'], ['Expert', 'Uzman'], ['Elite', 'Elit']], start: Math.max(0, [1, 2, 3].indexOf(cfg.size) * 2), rt: (i) => [3000, 4500, 6000, 8000, 10000][i], set(i) { S = LV[i][0]; cfg.types = LV[i][1]; cfg.missing = LV[i][2]; } };
    qaRun(stage, cfg, api, gen, { adaptive });
  },
};

// ======================= SEQUENCE TRAINER =======================
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113];
function seqGen(diff) {
  const lvl = diff === 'mix' ? R.pick(['easy', 'medium', 'hard']) : diff; const pool = { easy: ['arith', 'geo', 'square', 'alt2'], medium: ['arith', 'geo', 'second', 'fib', 'interleave', 'mulAdd', 'square', 'prime'], hard: ['second', 'fibSub', 'interleave', 'mulAdd', 'cube', 'prime', 'altOps', 'third'] }[lvl];
  const t = R.pick(pool); let s = [], rule = '';
  const n = 6;
  if (t === 'arith') { const a = R.int(-20, 40), d = R.pick([-9, -7, -4, 3, 4, 6, 7, 8, 9, 11, 13]); for (let i = 0; i < n; i++) s.push(a + d * i); rule = L(`add ${d} each time`, `her seferinde ${d} ekle`); }
  if (t === 'geo') { const a = R.int(1, 6), r = R.pick([2, 3, -2, 4]); for (let i = 0; i < n; i++) s.push(a * r ** i); rule = L(`multiply by ${r}`, `${r} ile çarp`); }
  if (t === 'square') { const o = R.int(0, 6), c = R.int(-3, 5); for (let i = 0; i < n; i++) s.push((i + o) ** 2 + c); rule = L(`squares ${c ? (c > 0 ? '+' : '') + c : ''}`, `kareler ${c ? (c > 0 ? '+' : '') + c : ''}`); }
  if (t === 'cube') { const o = R.int(0, 4), c = R.int(-2, 3); for (let i = 0; i < n; i++) s.push((i + o) ** 3 + c); rule = L('cubes', 'küpler') + (c ? ` ${c > 0 ? '+' : ''}${c}` : ''); }
  if (t === 'second') { let a = R.int(1, 20), d = R.int(1, 5); const dd = R.int(1, 4); for (let i = 0; i < n; i++) { s.push(a); a += d; d += dd; } rule = L(`the differences grow by ${dd}`, `farklar ${dd} artar`); }
  if (t === 'third') { let a = R.int(1, 10); const ds = [R.int(1, 3)]; for (let i = 1; i < n; i++) ds.push(ds[i - 1] * 2); for (let i = 0; i < n; i++) { s.push(a); a += ds[i]; } rule = L('the differences double', 'farklar ikiye katlanır'); }
  if (t === 'fib') { let a = R.int(1, 6), b = R.int(1, 8); for (let i = 0; i < n; i++) { s.push(a); [a, b] = [b, a + b]; } rule = L('each term is the sum of the two before', 'her terim önceki ikisinin toplamı'); }
  if (t === 'fibSub') { let a = R.int(10, 30), b = R.int(-10, 10); for (let i = 0; i < n; i++) { s.push(a); [a, b] = [b, a - b]; } rule = L('each term is the one two back minus the one before', 'her terim iki öncekinden bir öncekinin farkı'); }
  if (t === 'interleave' || t === 'alt2') { const a = R.int(1, 20), d1 = R.pick([2, 3, 5]), b = R.int(20, 60), d2 = R.pick([-1, -2, -3, -4, 4]); for (let i = 0; i < n; i++) s.push(i % 2 ? b + d2 * ((i - 1) / 2) : a + d1 * (i / 2)); rule = L(`two interleaved series (+${d1} and ${d2})`, `iç içe iki seri (+${d1} ve ${d2})`); }
  if (t === 'mulAdd') { let a = R.int(1, 5); const m = R.pick([2, 3]), c = R.pick([-1, 1, 2, -2, 3]); for (let i = 0; i < n; i++) { s.push(a); a = a * m + c; } rule = L(`×${m} then ${c > 0 ? '+' : ''}${c}`, `×${m} sonra ${c > 0 ? '+' : ''}${c}`); }
  if (t === 'prime') { const o = R.int(0, 10), c = R.pick([0, 0, 1, -1, 2]); for (let i = 0; i < n; i++) s.push(PRIMES[o + i] + c); rule = L('primes', 'asal sayılar') + (c ? ` ${c > 0 ? '+' : ''}${c}` : ''); }
  if (t === 'altOps') { let a = R.int(2, 9); const x = R.int(2, 3), y = R.int(1, 9); for (let i = 0; i < n; i++) { s.push(a); a = i % 2 ? a + y : a * x; } rule = L(`×${x}, +${y} in turn`, `sırayla ×${x}, +${y}`); }
  const ans = s.pop(); return { shown: s, ans, rule };
}
export const sequenceTrainer = {
  id: 'sequence-trainer', mod: 'numerical', icon: '…',
  name: ['Sequence Trainer', 'Dizi Antrenörü'],
  blurb: ['Find the next number in the pattern: the same sequence puzzles used in trading aptitude tests.', 'Örüntüdeki sonraki sayıyı bul: trading yetenek testlerindeki dizi bulmacalarının aynısı.'],
  scoreLabel: ['Correct per minute', 'Dakikada doğru'], scoreDp: 1,
  settings: [{ k: 'min', l: ['Timer', 'Süre'], t: 'num', min: 1, max: 15, def: 3, unit: ['min', 'dk'] }, { k: 'diff', l: ['Difficulty', 'Zorluk'], t: 'seg', o: [{ v: 'easy', l: ['Easy', 'Kolay'] }, { v: 'medium', l: ['Medium', 'Orta'] }, { v: 'hard', l: ['Hard', 'Zor'] }, { v: 'mix', l: ['Mix', 'Karışık'] }], def: 'mix' }, { k: 'fmtA', l: ['Answers', 'Cevaplar'], t: 'seg', o: [{ v: 'mc', l: ['Multiple choice, 4', 'Çoktan seçmeli, 4'] }, { v: 'open', l: ['Open', 'Açık uçlu'] }], def: 'mc' }, { k: 'adaptive', l: ['Adaptive difficulty (off = level locked)', 'Uyarlanır zorluk (kapalı = seviye kilitli)'], t: 'bool', def: false }],
  howto: () => h('div', h('p', L('Find the next number. Types include arithmetic and geometric steps, growing differences, Fibonacci-style sums, two interleaved series, squares and cubes with an offset, primes, and alternating operations.', 'Sonraki sayıyı bul. Tipler: aritmetik ve geometrik adımlar, büyüyen farklar, Fibonacci benzeri toplamlar, iç içe iki seri, kaydırılmış kareler ve küpler, asallar ve dönüşümlü işlemler.')),
    h('div.tip', L('Order of checks: (1) differences, (2) ratios, (3) odd and even positions separately, (4) each term vs the two before, (5) closeness to squares, cubes or primes. Write the differences: if they are constant or grow steadily, you are done.', 'Kontrol sırası: (1) farklar, (2) oranlar, (3) tek ve çift konumlar ayrı, (4) her terim önceki ikiyle, (5) kare, küp ya da asala yakınlık. Farkları yaz: sabit ya da düzenli büyüyorsa bitti.'))),
  run(stage, cfg, api) {
    let D = cfg.diff; const SL = ['easy', 'easy', 'medium', 'hard', 'hard'];
    qaRun(stage, cfg, api, () => { const s = seqGen(D); const q = s.shown.join(', ') + ', …';
      return { q, txt: q, a: s.ans, opts: cfg.fmtA === 'mc' ? mcFrom(s.ans, [s.ans + 1, s.ans - 1, s.ans + 2, s.ans - 2, s.ans + 10, s.shown[s.shown.length - 1] * 2], 4) : null, expl: h('div', L('Rule: ', 'Kural: '), s.rule), rule: s.rule, topic: 'sequences' }; }, { adaptive: { levels: [['Beginner', 'Başlangıç'], ['Intermediate', 'Orta'], ['Advanced', 'İleri'], ['Expert', 'Uzman'], ['Elite', 'Elit']], start: ['easy', 'medium', 'hard', 'mix'].indexOf(cfg.diff) === 2 ? 3 : 1, rt: (i) => [8000, 10000, 14000, 18000, 22000][i], set(i) { D = SL[i]; } } });
  },
};

// ======================= FRACTIONS TO DECIMALS =======================
export const fractions = {
  id: 'fractions', mod: 'numerical', icon: '⅞',
  name: ['Fractions to Decimals', 'Kesirden Ondalığa'],
  blurb: ['Drill fraction-to-decimal conversions until they are instant. A core skill for every mental math test.', 'Kesirden ondalığa dönüşümü anlık olana kadar çalış. Her zihinden işlem testinin temel becerisi.'],
  scoreLabel: ['Correct per minute', 'Dakikada doğru'], scoreDp: 1,
  settings: [{ k: 'mode', l: ['Mode', 'Mod'], t: 'seg', o: [{ v: 'practice', l: ['Practice (hints)', 'Pratik (ipuçlu)'] }, { v: 'test', l: ['Test (timed)', 'Test (süreli)'] }], def: 'test' }, { k: 'maxD', l: ['Denominators up to', 'Paydalar en fazla'], t: 'seg', o: [{ v: 12, l: ['12', '12'] }, { v: 20, l: ['20', '20'] }, { v: 50, l: ['50', '50'] }, { v: 99, l: ['99', '99'] }], def: 20 }, { k: 'min', l: ['Timer', 'Süre'], t: 'num', min: 1, max: 15, def: 2, unit: ['min', 'dk'] }, { k: 'improper', l: ['Include fractions above 1', '1\'den büyük kesirleri dahil et'], t: 'bool', def: false }, { k: 'adaptive', l: ['Adaptive difficulty (off = level locked)', 'Uyarlanır zorluk (kapalı = seviye kilitli)'], t: 'bool', def: false }],
  howto: () => h('div', h('p', L('Give the first four decimal places (0.4285 for 3/7; rounded 0.4286 is also accepted). Type just the digits after the point or the whole number.', 'İlk dört ondalık basamağı yaz (3/7 için 0.4285; yuvarlanmış 0.4286 da kabul). Sadece noktadan sonraki rakamları ya da tüm sayıyı yazabilirsin.')),
    h('ul', h('li', L('Sevenths cycle 142857: 1/7 = 0.142857…, 2/7 = 0.285714…, 3/7 = 0.428571… (start the cycle at a different digit).', 'Yedide birler 142857 döngüsü: 1/7 = 0.142857…, 2/7 = 0.285714…, 3/7 = 0.428571… (döngüye farklı rakamdan başla).')),
      h('li', L('Ninths repeat the numerator: 4/9 = 0.4444…; elevenths are multiples of 0.0909…: 3/11 = 0.2727…', 'Dokuzda birler payı tekrarlar: 4/9 = 0.4444…; on birde birler 0.0909… katlarıdır: 3/11 = 0.2727…')),
      h('li', L('Scale to a known denominator: 7/16 = 0.4375 (1/16 = 0.0625); 3/40 = 0.075 (1/40 = 0.025); 5/12 = 0.41666…', 'Bilinen paydaya ölçekle: 7/16 = 0.4375 (1/16 = 0.0625); 3/40 = 0.075 (1/40 = 0.025); 5/12 = 0.41666…'))),
    h('div.tip', L('The lobby statistics keep per-denominator accuracy, so you can see which families still need work.', 'Lobi istatistikleri payda bazında isabet tutar, hangi ailelerin hâlâ çalışılması gerektiğini görürsün.'))),
  run(stage, cfg, api) {
    const st = store.get('frac.stats', {}); let MD = cfg.maxD; const FL = [12, 20, 50, 99, 99];
    qaRun(stage, cfg, api, () => { const d = R.int(2, MD); const n = cfg.improper ? R.int(1, d * 2) : R.int(1, d - 1); const v = n / d;
      const trunc = Math.floor(v * 1e4) / 1e4, rnd = Math.round(v * 1e4) / 1e4;
      const ip = Math.floor(v); const hint = cfg.mode === 'practice' ? h('div.note', L(`1/${d} = ${(1 / d).toFixed(6)}…`, `1/${d} = ${(1 / d).toFixed(6)}…`)) : null;
      const rule = h('div.note.frac-rule', L('Decimal, at least 4 places: cut or rounded both count (0.1666 or 0.1667). Comma or point.', 'Ondalık, en az 4 hane: kesilmiş ya da yuvarlanmış ikisi de doğru (0,1666 veya 0,1667). Virgül ya da nokta.'));
      return { q: h('div.col', { style: { alignItems: 'center' }, 'data-n': n, 'data-d': d }, h('div.q-big.qfrac', tex(`\\dfrac{${n}}{${d}}`)), rule, hint),
        txt: `${n}/${d}`, a: trunc, fmt: () => v.toFixed(6) + '…', len: v < 1 ? 4 : undefined, topic: 'fractions', hint: h('div', L(`1/${d} = ${(1 / d).toFixed(6)}…, so ${n}/${d} = ${n} × that.`, `1/${d} = ${(1 / d).toFixed(6)}…, yani ${n}/${d} = ${n} × bu.`)),
        validate: fracValidate,
        check: (s) => { const ok = fracJudge(n, d, s); const e = st[d] || [0, 0]; e[1]++; if (ok) e[0]++; st[d] = e; store.set('frac.stats', st); return ok; } }; }, { summary: () => {
      const rows = Object.entries(st).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).slice(0, 12).map(([d, [ok, n]]) => [`/${d}`, `${ok}/${n}`, Math.round(100 * ok / n) + '%']);
      return rows.length ? h('details.fold', { open: true }, h('summary', L('Weakest denominators (all sessions)', 'En zayıf paydalar (tüm oturumlar)')), h('div', table([L('Denominator', 'Payda'), L('Right', 'Doğru'), '%'], rows, 'nums'))) : null; },
      adaptive: { levels: [['Beginner', 'Başlangıç'], ['Intermediate', 'Orta'], ['Advanced', 'İleri'], ['Expert', 'Uzman'], ['Elite', 'Elit']], start: Math.max(0, FL.indexOf(cfg.maxD)), rt: (i) => [4000, 5000, 6000, 7000, 7000][i], set(i) { MD = FL[i]; cfg.improper = i === 4 ? true : cfg.improper; } } });
  },
};

// v1.8: fraction → decimal grading rule (pure, unit-tested): exact value, or at least 4 decimals cut or rounded
export const fracValidate = (s) => { s = String(s).trim(); if (/\//.test(s)) return L('Enter a decimal (e.g. 0.1667): this drill asks for the decimal, not a fraction.', 'Ondalık sayı gir (ör. 0,1667): bu alıştırma kesir değil ondalık ister.'); const t = s.replace(',', '.').replace('−', '-'); if (!/^-?\d*(\.\d+)?$/.test(t) || !/\d/.test(t)) return L('Not a number.', 'Sayı değil.'); return null; };
export function fracJudge(n, d, s) { const v = n / d; const ip = Math.floor(v); const trunc = Math.floor(v * 1e4) / 1e4, rnd = Math.round(v * 1e4) / 1e4;
  s = String(s).trim().replace(',', '.').replace('−', '-'); const x = s.includes('.') ? Number(s) : Number(`${ip}.${s}`); if (!Number.isFinite(x)) return false;
  const dp = s.includes('.') ? s.split('.')[1].length : s.length; const x4c = Math.trunc(x * 1e4 + 1e-9) / 1e4, x4r = Math.round(x * 1e4) / 1e4;
  return Math.abs(x - v) < 1e-12 || (dp >= 4 && (Math.abs(x4c - trunc) < 5e-6 || Math.abs(x4r - rnd) < 5e-6)) || Math.abs(x - trunc) < 5e-6 || Math.abs(x - rnd) < 5e-6; }
// ======================= SCALE WEIGHTS =======================
const SHP = ['circle', 'square', 'triangle', 'diamond'];
const SHN = { circle: ['circle', 'daire'], square: ['square', 'kare'], triangle: ['triangle', 'üçgen'], diamond: ['diamond', 'karo'] };
const SHC = { circle: '#4ea3ff', square: '#2fbf71', triangle: '#f2a93b', diamond: '#a98bff' };
function pan(items) { return h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '2px', justifyContent: 'center', alignItems: 'flex-end', minWidth: '90px', minHeight: '46px', border: '1px solid var(--bd2)', borderTop: 0, borderRadius: '0 0 8px 8px', padding: '4px' } }, items.flatMap(([s, n]) => Array.from({ length: n }, () => shapeSvg(s, SHC[s], 20)))); }
function scaleEl(l, r, label) { return h('div.col', { style: { alignItems: 'center', gap: '2px' } }, h('div.row', { style: { gap: '16px', alignItems: 'flex-end' } }, pan(l), pan(r)), h('div', { style: { width: '220px', borderTop: '3px solid var(--dim)' } }), h('div', { style: { width: 0, height: 0, borderLeft: '12px solid transparent', borderRight: '12px solid transparent', borderBottom: '16px solid var(--dim)' } }), h('div.note', label)); }
const cnt = (items, s) => items.reduce((a, [x, n]) => a + (x === s ? n : 0), 0);
const desc = (items) => items.map(([s, n]) => `${n} ${LL(SHN[s])}${n > 1 && S_PL() ? 's' : ''}`).join(L(' and ', ' ve '));
const S_PL = () => L('1', '') === '1';
export const scaleWeights = {
  id: 'scale-weights', mod: 'numerical', icon: '⚖',
  name: ['Scale Weights', 'Terazi Ağırlıkları'],
  blurb: ['Read balanced scales of shapes with hidden weights and work out a weight, how many balance a group, or which pan goes down, against a per-question clock.', 'Gizli ağırlıklı şekillerle dengede duran terazileri oku: bir ağırlığı, bir grubu kaç tanenin dengelediğini ya da hangi kefenin ineceğini soru başı süreyle bul.'],
  scoreLabel: ['Correct per minute', 'Dakikada doğru'], scoreDp: 1,
  settings: [{ k: 'n', l: ['Questions', 'Soru'], t: 'num', min: 5, max: 60, def: 15 }, { k: 'perQ', l: ['Seconds per question', 'Soru başı saniye'], t: 'num', min: 10, max: 120, def: 40 }],
  howto: () => h('div', h('p', L('Every scale shown is balanced. Use them as equations. Questions ask for a weight (given one known weight), how many of one shape balance a group, or what a new scale does: left down, right down, balance, or "you cannot tell" when a shape on it never appears on a balanced scale.', 'Gösterilen her terazi dengededir. Onları denklem gibi kullan. Sorular bir ağırlığı (bilinen bir ağırlık verilerek), bir grubu kaç tane şeklin dengelediğini ya da yeni bir terazinin ne yapacağını sorar: sol iner, sağ iner, denge ya da üzerindeki bir şekil hiçbir dengeli terazide yoksa "anlaşılamaz".')),
    h('div.tip', L('Express everything in the smallest shape first: if 1 square = 2 circles and 1 triangle = 1 square + 1 circle, then a triangle = 3 circles. Cancel identical shapes from both pans before comparing a new scale.', 'Önce her şeyi en küçük şekil cinsinden yaz: 1 kare = 2 daire ve 1 üçgen = 1 kare + 1 daire ise üçgen = 3 daire. Yeni teraziyi karşılaştırmadan önce iki kefedeki aynı şekilleri sadeleştir.'))),
  run(stage, cfg, api) {
    qaRun(stage, cfg, api, () => {
      const [s1, s2, s3, s4] = R.shuffle(SHP); const w1 = R.int(1, 4); const k2 = R.int(2, 3); const w2 = w1 * k2; const a3 = R.int(1, 2), b3 = R.int(0, 2); const w3 = a3 * w2 + b3 * w1; const W = { [s1]: w1, [s2]: w2, [s3]: w3 };
      const sc1 = [[[s2, 1]], [[s1, k2]]]; const sc2 = [[[s3, 1]], [[s2, a3], ...(b3 ? [[s1, b3]] : [])]];
      const scales = h('div.row', { style: { justifyContent: 'center', gap: '30px', marginBottom: '14px' } }, scaleEl(...sc1, L('Scale 1', 'Terazi 1')), scaleEl(...sc2, L('Scale 2', 'Terazi 2')));
      const t = R.int(0, 3); let qt, a, opts, optFmt = null;
      if (t === 0) { qt = L(`A ${LL(SHN[s1])} weighs ${w1} kg. How many kilograms does a ${LL(SHN[s3])} weigh?`, `Bir ${LL(SHN[s1])} ${w1} kg. Bir ${LL(SHN[s3])} kaç kg?`); a = w3; opts = mcFrom(a, [w3 + w1, w3 - w1, w2, w3 * 2, w3 + 1]); }
      else if (t === 1) { const m = R.int(1, 2); qt = L(`How many ${LL(SHN[s1])}s balance ${m} ${LL(SHN[s3])}${m > 1 ? 's' : ''}?`, `${m} ${LL(SHN[s3])} kaç ${LL(SHN[s1])} ile dengelenir?`); a = m * w3 / w1; opts = mcFrom(a, [a + 1, a - 1, a + 2, a * 2, a + k2]); }
      else if (t === 2) { qt = L(`How many ${LL(SHN[s1])}s balance 1 ${LL(SHN[s2])} and 1 ${LL(SHN[s3])}?`, `1 ${LL(SHN[s2])} ve 1 ${LL(SHN[s3])} kaç ${LL(SHN[s1])} ile dengelenir?`); a = (w2 + w3) / w1; opts = mcFrom(a, [a + 1, a - 1, a + 2, a - 2, a * 2]); }
      else { const unknown = R.chance(0.2); const pick = () => { const it = {}; const k = R.int(1, 3); for (let i = 0; i < k; i++) { const s = R.pick([s1, s2, s3]); it[s] = (it[s] || 0) + 1; } return Object.entries(it); };
        let l = pick(), r = pick(); if (unknown) l.push([s4, 1]); const wl = l.reduce((x, [s, n]) => x + (W[s] ?? NaN) * n, 0), wr = r.reduce((x, [s, n]) => x + W[s] * n, 0);
        const ANS = [['The left pan goes down', 'Sol kefe iner'], ['The right pan goes down', 'Sağ kefe iner'], ['The pans balance', 'Kefeler dengede'], ['You cannot tell from the scales', 'Terazilerden anlaşılamaz']];
        const idx = unknown ? 3 : wl > wr ? 0 : wl < wr ? 1 : 2; qt = L(`A new scale holds ${desc(l)} on the left pan and ${desc(r)} on the right pan. What happens?`, `Yeni bir terazinin sol kefesinde ${desc(l)}, sağ kefesinde ${desc(r)} var. Ne olur?`);
        a = idx; opts = R.shuffle([0, 1, 2, 3]); optFmt = (i) => LL(ANS[i]);
        return { q: h('div', scales, h('div.q-txt', qt)), txt: qt, a, opts, optFmt, fmt: (i) => LL(ANS[i]), expl: h('div', L(`Weights: ${s1} ${w1}, ${s2} ${w2}, ${s3} ${w3} kg. Left ${isFinite(wl) ? wl : '?'} vs right ${wr}.`, `Ağırlıklar: ${LL(SHN[s1])} ${w1}, ${LL(SHN[s2])} ${w2}, ${LL(SHN[s3])} ${w3} kg. Sol ${isFinite(wl) ? wl : '?'} – sağ ${wr}.`)) }; }
      return { q: h('div', scales, h('div.q-txt', qt)), txt: qt, a, opts: opts.map((x) => Math.round(x * 100) / 100), expl: h('div', L(`From scale 1: 1 ${LL(SHN[s2])} = ${k2} ${LL(SHN[s1])}. From scale 2: 1 ${LL(SHN[s3])} = ${a3} ${LL(SHN[s2])}${b3 ? ` + ${b3} ${LL(SHN[s1])}` : ''} = ${w3 / w1} ${LL(SHN[s1])}.`, `Terazi 1: 1 ${LL(SHN[s2])} = ${k2} ${LL(SHN[s1])}. Terazi 2: 1 ${LL(SHN[s3])} = ${a3} ${LL(SHN[s2])}${b3 ? ` + ${b3} ${LL(SHN[s1])}` : ''} = ${w3 / w1} ${LL(SHN[s1])}.`)) };
    });
  },
};

// ======================= PROBABILITY TRAINER =======================
const frac = (n, d) => { const g = gcd(n, d) || 1; return `${n / g}/${d / g}`; };
function probQ(topic, diff) {
  const H = diff === 'hard', M = diff !== 'easy';
  if (topic === 'count') { const t = R.int(0, 6);
    if (t === 0) { const k = R.int(3, 5), b = R.pick([10, 26, 36]); return { q: L(`How many different ${k}-character codes are possible if each character can be any of ${b} symbols?`, `Her karakter ${b} sembolden biri olabiliyorsa kaç farklı ${k} karakterli kod mümkündür?`), a: b ** k, expl: L(`${b}^${k} = ${b ** k}`, `${b}^${k} = ${b ** k}`) }; }
    if (t === 1) { const n = R.int(4, 8); return { q: L(`${n} people are to be arranged in a row. How many arrangements exist if 2 specific people must sit next to each other?`, `${n} kişi bir sıraya dizilecek. Belirli 2 kişinin yan yana oturması gerekiyorsa kaç diziliş vardır?`), a: 2 * fact(n - 1), expl: L(`Glue the pair into one block: (${n}−1)! orders × 2 inside = ${2 * fact(n - 1)}`, `Çifti tek blok yap: (${n}−1)! sıra × içeride 2 = ${2 * fact(n - 1)}`) }; }
    if (t === 2) { const n = R.int(6, 12), k = R.int(2, 4); return { q: L(`In how many ways can a committee of ${k} be chosen from ${n} people?`, `${n} kişiden ${k} kişilik bir komite kaç şekilde seçilir?`), a: choose(n, k), expl: `C(${n},${k}) = ${choose(n, k)}` }; }
    if (t === 3) { const n = R.int(5, 9), k = R.int(2, 3); return { q: L(`How many ways can gold, silver and bronze${k === 2 ? ' (only gold and silver)' : ''} be awarded among ${n} runners?`, `${n} koşucu arasında ${k === 2 ? 'altın ve gümüş' : 'altın, gümüş ve bronz'} kaç şekilde verilebilir?`), a: fact(n) / fact(n - k), expl: `P(${n},${k}) = ${fact(n) / fact(n - k)}` }; }
    if (t === 4) { const w = R.pick([['LEVEL', 30], ['BANANA', 60], ['TRADER', 360], ['OPTION', 360], ['MARKET', 720], ['LETTER', 180], ['SETTLE', 180]]); return { q: L(`How many distinct arrangements of the letters of ${w[0]} are there?`, `${w[0]} kelimesinin harfleriyle kaç farklı diziliş yapılır?`), a: w[1], expl: L('n! divided by the factorial of each repeated letter count.', 'n!, tekrar eden her harfin sayısının faktöriyeline bölünür.') }; }
    if (t === 5) { const n = R.int(5, 10); return { q: L(`How many handshakes happen if each of ${n} people shakes hands with every other person once?`, `${n} kişiden her biri diğer herkesle bir kez tokalaşırsa kaç tokalaşma olur?`), a: choose(n, 2), expl: `C(${n},2) = ${choose(n, 2)}` }; }
    const n = R.int(4, 7); return { q: L(`How many ways can ${n} people sit around a round table (rotations count as the same)?`, `${n} kişi yuvarlak bir masaya kaç şekilde oturur (dönmeler aynı sayılır)?`), a: fact(n - 1), expl: `(${n}−1)! = ${fact(n - 1)}` }; }
  if (topic === 'bayes') { const t = R.int(0, 4);
    if (t === 0) { const prev = R.pick([1, 2, 5, 10]), sens = R.pick([90, 95, 99]), fp = R.pick([5, 10, 2]); const p = (prev * sens) / (prev * sens + (100 - prev) * fp); return { q: L(`A condition affects ${prev}% of people. A test catches ${sens}% of cases and gives a false positive ${fp}% of the time. Given a positive test, what is the probability of having the condition?`, `Bir durum insanların %${prev}'ini etkiler. Test vakaların %${sens}'ini yakalar ve %${fp} yanlış pozitif verir. Test pozitifse durumun var olma olasılığı nedir?`), a: p, tol: 0.005, decimal: true, expl: `${prev}·${sens} / (${prev}·${sens} + ${100 - prev}·${fp}) = ${fmt(p, 4)}` }; }
    if (t === 1) { const r = R.int(3, 6), b = R.int(2, 5); const p = (r / (r + b)) * ((r - 1) / (r + b - 1)); return { q: L(`An urn has ${r} red and ${b} blue balls. Two are drawn without replacement. What is the probability both are red?`, `Bir torbada ${r} kırmızı ve ${b} mavi top var. Yerine koymadan iki top çekiliyor. İkisinin de kırmızı olma olasılığı nedir?`), a: p, tol: 0.002, expl: `${r}/${r + b} × ${r - 1}/${r + b - 1} = ${frac(r * (r - 1), (r + b) * (r + b - 1))}` }; }
    if (t === 2) { const ps = [R.pick([0.3, 0.4, 0.5]), R.pick([0.5, 0.6, 0.7]), R.pick([0.5, 0.6]), R.pick([0.7, 0.8])]; const p = ps.reduce((a, b) => a * b, 1); return { q: L(`An interview has 4 rounds passed with probabilities ${ps.join(', ')}, each conditional on passing the one before. What is the probability of passing all four?`, `Bir mülakatın 4 aşaması sırasıyla ${ps.join(', ')} olasılıkla geçiliyor (her biri öncekini geçmeye koşullu). Dördünü de geçme olasılığı nedir?`), a: p, tol: 0.002, expl: ps.join(' × ') + ' = ' + fmt(p, 4) }; }
    if (t === 3) { return { q: L('A family has two children and at least one is a boy. What is the probability both are boys?', 'Bir ailenin iki çocuğu var ve en az biri erkek. İkisinin de erkek olma olasılığı nedir?'), a: 1 / 3, tol: 0.003, expl: L('Equally likely: BB, BG, GB (GG excluded) → 1/3', 'Eşit olasılıklı: EE, EK, KE (KK hariç) → 1/3') }; }
    const n = R.int(2, 4); const pf = 1 / (1 + (n - 1) * 0.5 ** 0); const fair = n - 1; const p = 1 / (1 + fair * 0.5 ** n * 2 ** n / 2 ** n); const two = 2 ** n; const post = 1 / (1 + fair / two); return { q: L(`One of ${n === 2 ? 'two' : n} coins is double-headed, the rest are fair. You pick one at random and flip it ${n} times: all heads. Probability it is the double-headed coin?`, `${n} paradan biri çift turalı, diğerleri adil. Rastgele birini seçip ${n} kez atıyorsun: hepsi tura. Çift turalı para olma olasılığı?`), a: post, tol: 0.003, expl: `1 / (1 + ${fair} × (1/2)^${n}) = ${frac(two, two + fair)}` }; }
  if (topic === 'ev') { const t = R.int(0, 5);
    if (t === 0) return { q: L('You roll a fair die and may re-roll once, keeping the second roll. With the best strategy, what is your expected payout (the face value)?', 'Adil bir zar atıyorsun ve bir kez yeniden atabilirsin, ikinci atış geçerli. En iyi stratejiyle beklenen ödemen (yüz değeri) nedir?'), a: 4.25, tol: 0.001, expl: L('Keep 4, 5, 6 (avg 5), re-roll 1–3 (EV 3.5): ½·5 + ½·3.5 = 4.25', '4, 5, 6 tut (ort. 5), 1–3\'ü yeniden at (BD 3.5): ½·5 + ½·3.5 = 4.25') };
    if (t === 1) return { q: L('What is the expected value of the maximum of two fair dice?', 'İki adil zarın büyüğünün beklenen değeri nedir?'), a: 161 / 36, tol: 0.002, expl: 'Σ k·(2k−1)/36 = 161/36 ≈ 4.472' };
    if (t === 2) { const f = R.int(2, 6); return { q: L(`On average, how many rolls of a fair die until you see a ${f}?`, `Adil bir zarda ${f} görene kadar ortalama kaç atış gerekir?`), a: 6, expl: L('Geometric with p = 1/6 → mean 1/p = 6', 'p = 1/6 geometrik → ortalama 1/p = 6') }; }
    if (t === 3) { const n = R.int(2, 4); const a = 2 ** (n + 1) - 2; return { q: L(`On average, how many fair coin flips until you get ${n} heads in a row?`, `Art arda ${n} tura gelene kadar ortalama kaç atış gerekir?`), a, expl: `2^(${n}+1) − 2 = ${a}` }; }
    if (t === 4) { const n = R.int(3, 6); let s = 0; for (let i = 1; i <= n; i++) s += n / i; return { q: L(`A die with ${n} equally likely faces is rolled until every face has appeared. Expected number of rolls?`, `${n} eşit olasılıklı yüzü olan bir zar her yüz görünene kadar atılıyor. Beklenen atış sayısı?`), a: s, tol: 0.01, expl: `${n}·(1 + 1/2 + … + 1/${n}) = ${fmt(s, 3)}` }; }
    const k = R.int(1, 5) * 10, p = R.pick([0.2, 0.25, 0.4]); return { q: L(`A bet pays ${k} with probability ${p} and costs ${Math.round(k * p * 0.8)} to enter. What is its expected profit?`, `Bir bahis ${p} olasılıkla ${k} öder ve girişi ${Math.round(k * p * 0.8)}. Beklenen kârı nedir?`), a: k * p - Math.round(k * p * 0.8), tol: 0.001, expl: `${k}·${p} − ${Math.round(k * p * 0.8)}` }; }
  // logic
  const names = R.sample(['Alex', 'Emery', 'Jordan', 'Taylor', 'Casey', 'Morgan'], 4); const order = R.shuffle(names.slice()); // order[0] largest
  const rel = (a, b) => order.indexOf(a) < order.indexOf(b);
  const facts = []; for (let i = 0; i < 3; i++) { const [a, b] = [order[i], order[i + 1]]; facts.push(R.chance(0.5) ? L(`${a} has a larger portfolio than ${b}.`, `${a}'nın portföyü ${b}'ninkinden büyük.`) : L(`${b} has a smaller portfolio than ${a}.`, `${b}'nin portföyü ${a}'nınkinden küçük.`)); }
  const drop = R.chance(0.3) ? R.int(0, 2) : -1; const used = facts.filter((_, i) => i !== drop);
  const [x, y] = R.sample(names, 2); let ans; if (drop < 0) ans = rel(x, y) ? 0 : 1; else { const ix = order.indexOf(x), iy = order.indexOf(y); const lo = Math.min(ix, iy), hi = Math.max(ix, iy); ans = lo <= drop && drop < hi ? 2 : rel(x, y) ? 0 : 1; }
  const ANS = [['Yes', 'Evet'], ['No', 'Hayır'], ['Not enough information to answer', 'Cevaplamak için yeterli bilgi yok']];
  return { q: R.shuffle(used).join(' ') + ' ' + L('Casey works part-time at the library. ', 'Casey kütüphanede yarı zamanlı çalışıyor. ') + L(`Does ${x} have a larger portfolio than ${y}?`, `${x}'nın portföyü ${y}'ninkinden büyük mü?`), a: ans, opts: [0, 1, 2], optFmt: (i) => LL(ANS[i]), fmt: (i) => LL(ANS[i]), expl: L('Chain the comparisons; if a link between the two is missing, there is not enough information.', 'Karşılaştırmaları zincirle; ikisi arasında bir halka eksikse bilgi yetersizdir.') };
}
export const probTrainer = {
  id: 'prob-trainer', mod: 'prob', icon: 'P',
  name: ['Probability Trainer', 'Olasılık Antrenörü'],
  blurb: ['Timed probability and expected-value problems. Build the fast intuition trading interviews screen for.', 'Süreli olasılık ve beklenen değer problemleri. Trading mülakatlarının aradığı hızlı sezgiyi geliştir.'],
  scoreLabel: ['Correct per minute', 'Dakikada doğru'], scoreDp: 1,
  settings: [
    { k: 'topics', l: ['Topics', 'Konular'], t: 'multi', o: [{ v: 'count', l: ['Counting & Combinatorics', 'Sayma & Kombinatorik'] }, { v: 'bayes', l: ['Conditional & Bayes', 'Koşullu & Bayes'] }, { v: 'ev', l: ['Expected value', 'Beklenen değer'] }, { v: 'logic', l: ['Logic puzzles', 'Mantık bulmacaları'] }], def: ['count', 'bayes', 'ev', 'logic'] },
    { k: 'diff', l: ['Difficulty', 'Zorluk'], t: 'seg', o: [{ v: 'easy', l: ['Easy', 'Kolay'] }, { v: 'medium', l: ['Medium', 'Orta'] }, { v: 'hard', l: ['Hard', 'Zor'] }], def: 'medium' },
    { k: 'fmtA', l: ['Answers', 'Cevaplar'], t: 'seg', o: [{ v: 'mc', l: ['Multiple choice, 5', 'Çoktan seçmeli, 5'] }, { v: 'open', l: ['Open', 'Açık uçlu'] }], def: 'mc' },
    { k: 'n', l: ['Questions', 'Soru'], t: 'num', min: 5, max: 60, def: 15 },
    { k: 'perQ', l: ['Seconds per question', 'Soru başı saniye'], t: 'num', min: 0, max: 300, def: 90 },
    { k: 'adaptive', l: ['Adaptive difficulty (off = level locked)', 'Uyarlanır zorluk (kapalı = seviye kilitli)'], t: 'bool', def: false },
  ],
  howto: () => h('div', h('p', L('Questions inspired by trading-firm interviews. In open mode, type a number, a fraction (3/7) or a decimal; answers are accepted within a small tolerance. A worked solution follows every miss.', 'Trading firması mülakatlarından esinlenen sorular. Açık uçlu modda sayı, kesir (3/7) ya da ondalık yaz; küçük bir toleransla kabul edilir. Her hatadan sonra çözüm gösterilir.')),
    h('ul', h('li', L('Counting: multiply independent choices; divide by orderings that do not matter (n! / (n−k)!, C(n,k)).', 'Sayma: bağımsız seçimleri çarp; önemsiz sıralamalara böl (n! / (n−k)!, C(n,k)).')), h('li', L('Bayes: P(A|B) = P(B|A)P(A) / P(B). Use natural frequencies: imagine 1,000 people.', 'Bayes: P(A|B) = P(B|A)P(A) / P(B). Doğal frekans kullan: 1.000 kişi düşün.')), h('li', L('Expected value: Σ value × probability; for "stop or continue" games, compare the value of stopping with the EV of continuing.', 'Beklenen değer: Σ değer × olasılık; "dur ya da devam" oyunlarında durmanın değerini devam etmenin BD\'si ile karşılaştır.'))),
    h('div.tip', L('Before computing, bound the answer (is it above or below ½? roughly 10% or 1%?). It catches most mistakes and is what interviewers listen for.', 'Hesaplamadan önce cevabı sınırla (½\'nin üstünde mi altında mı? kabaca %10 mu %1 mi?). Çoğu hatayı yakalar ve mülakatçının dinlediği şey budur.'))),
  run(stage, cfg, api) {
    const topics = cfg.topics && cfg.topics.length ? cfg.topics : ['count', 'bayes', 'ev', 'logic'];
    let PD = cfg.diff; const PL2 = ['easy', 'easy', 'medium', 'hard', 'hard'];
    qaRun(stage, cfg, api, () => { const tp = R.pick(topics); const Q = probQ(tp, PD); const base = { q: Q.q, txt: Q.q, big: false, a: Q.a, expl: h('div', Q.expl), tol: Q.tol ?? 1e-6, topic: tp };
      if (Q.opts) return { ...base, opts: Q.opts, optFmt: Q.optFmt, fmt: Q.fmt };
      const isInt = Number.isInteger(Q.a); const show = (x) => (isInt ? fmt(x, 0) : fmt(x, 4, { trim: true }));
      if (cfg.fmtA === 'mc') { const ds = isInt ? [Q.a * 2, Q.a / 2, Q.a + 1, Q.a - 1, Q.a * 3, Math.round(Q.a * 1.5)].map(Math.round).filter((x) => x > 0) : [Q.a * 1.5, Q.a * 0.5, 1 - Q.a, Q.a + 0.1, Q.a * 0.8, Q.a * 1.2].map((x) => Math.round(x * 1e4) / 1e4).filter((x) => x > 0);
        return { ...base, opts: mcFrom(isInt ? Q.a : Math.round(Q.a * 1e4) / 1e4, ds), optFmt: show, fmt: show, check: (x) => Math.abs(x - Q.a) <= (Q.tol ?? 1e-6) * Math.max(1, Math.abs(Q.a)) + 1e-4 }; }
      return { ...base, fmt: show, check: (s) => Math.abs(num(s) - Q.a) <= (Q.tol ?? 1e-6) * Math.max(1, Math.abs(Q.a)) + 5e-5 }; }, { alwaysExplain: false, adaptive: { levels: [['Beginner', 'Başlangıç'], ['Intermediate', 'Orta'], ['Advanced', 'İleri'], ['Expert', 'Uzman'], ['Elite', 'Elit']], start: ['easy', 'medium', 'hard'].indexOf(cfg.diff) * 2, rt: (i) => [40000, 50000, 60000, 75000, 90000][i], set(i) { PD = PL2[i]; } } });
  },
};

// ======================= FERMI QUESTIONS =======================
const FT = [
  () => { const P = R.pick([1, 2, 3.5, 5, 8, 15]); const N = P * 1e6 / 2.5 * 0.05 * 1 / (4 * 250); return { q: [`How many piano tuners work in a city of ${P} million people?`, `${P} milyon nüfuslu bir şehirde kaç piyano akortçusu çalışır?`], u: ['tuners', 'akortçu'], v: N,
    ex: [['Households = population / 2.5 people per household', 'Hane = nüfus / hane başı 2.5 kişi'], ['Share of households with a piano ≈ 5%', 'Piyanosu olan hane oranı ≈ %5'], ['Each piano tuned once a year', 'Her piyano yılda bir akort edilir'], ['A tuner does 4 pianos a day, 250 days a year', 'Bir akortçu günde 4, yılda 250 gün çalışır']], f: `N = ${P}·10⁶ / 2.5 × 0.05 × 1 / (4 × 250)` }; },
  () => { const W = R.pick([20, 50, 100, 250]) * 1000; const v = W * 0.7 * 2; return { q: [`How many cups of coffee are brewed on a workday in an office district with ${fmt(W, 0)} workers?`, `${fmt(W, 0)} çalışanı olan bir ofis bölgesinde bir iş gününde kaç fincan kahve demlenir?`], u: ['cups', 'fincan'], v, ex: [['About 70% are on site on a given day', 'Bir günde yaklaşık %70\'i işte'], ['Each drinks about 2 cups brewed on the premises', 'Her biri iş yerinde demlenen yaklaşık 2 fincan içer']], f: `N = ${fmt(W, 0)} × 0.7 × 2` }; },
  () => { const km = R.pick([10000, 15000, 20000, 30000]), e = R.pick([5, 6, 7, 8, 10]); return { q: [`How many litres of fuel does a car driving ${fmt(km, 0)} km a year use, at ${e} L/100 km?`, `Yılda ${fmt(km, 0)} km yapan ve 100 km'de ${e} L yakan bir araba yılda kaç litre yakıt kullanır?`], u: ['litres per year', 'litre/yıl'], v: km * e / 100, ex: [['Fuel = distance × consumption per km', 'Yakıt = mesafe × km başı tüketim']], f: `G = ${fmt(km, 0)} × ${e}/100` }; },
  () => { const a = R.pick([25, 50]), b = R.pick([10, 12.5, 20, 25]), d = R.pick([1.5, 1.8, 2, 2.5]); return { q: [`How many litres of water are in a ${a} m × ${b} m pool with an average depth of ${d} m?`, `${a} m × ${b} m ve ortalama derinliği ${d} m olan bir havuzda kaç litre su var?`], u: ['litres', 'litre'], v: a * b * d * 0.95 * 1000, ex: [['Treat the pool as a box with the average depth', 'Havuzu ortalama derinlikte bir kutu say'], ['Filled to about 95% of the brim', 'Ağzının yaklaşık %95\'ine kadar dolu'], ['1 m³ = 1,000 L', '1 m³ = 1.000 L']], f: `V = ${a} × ${b} × ${d} × 0.95 × 1000` }; },
  () => { const v = 2.5 * 2.4 * 10 * 0.64 / (4 / 3 * Math.PI * 0.12 ** 3); return { q: ['How many basketballs fit inside a city bus?', 'Bir şehir otobüsüne kaç basketbol topu sığar?'], u: ['balls', 'top'], v, ex: [['Usable box ≈ 10 m × 2.5 m × 2.4 m', 'Kullanılabilir kutu ≈ 10 m × 2.5 m × 2.4 m'], ['Ball diameter ≈ 24 cm → volume (4/3)π(0.12)³ ≈ 0.0072 m³', 'Top çapı ≈ 24 cm → hacim (4/3)π(0.12)³ ≈ 0.0072 m³'], ['Random packing fills ≈ 64%', 'Rastgele istifleme ≈ %64 doldurur']], f: 'N = 60 m³ × 0.64 / 0.0072' }; },
  () => { const y = R.pick([50, 70, 80, 90]); return { q: [`How many times does a human heart beat in ${y} years?`, `İnsan kalbi ${y} yılda kaç kez atar?`], u: ['beats', 'atış'], v: 70 * 60 * 24 * 365 * y, ex: [['Resting rate ≈ 70 beats a minute', 'Dinlenme nabzı ≈ dakikada 70'], ['Minutes in a year ≈ 525,600', 'Yılda dakika ≈ 525.600']], f: `N = 70 × 525,600 × ${y}` }; },
  () => { const P = R.pick([10, 85, 330, 1400]); return { q: [`How many active mobile subscriptions are there in a country of ${P} million people?`, `${P} milyon nüfuslu bir ülkede kaç aktif mobil abonelik vardır?`], u: ['subscriptions', 'abonelik'], v: P * 1e6 * 1.1, ex: [['About 1.1 subscriptions per resident (second SIMs and devices offset children)', 'Kişi başı yaklaşık 1.1 abonelik (ikinci SIM ve cihazlar çocukları dengeler)']], f: `N = ${P}·10⁶ × 1.1` }; },
  () => { const P = R.pick([1, 3, 8, 15]); const trips = P * 1e6 * 0.03; const v = trips * (25 / 60) / 10; return { q: [`How many taxis does a city of ${P} million people need?`, `${P} milyon nüfuslu bir şehrin kaç taksiye ihtiyacı var?`], u: ['taxis', 'taksi'], v, ex: [['Taxi trips a day ≈ 3% of the population', 'Günlük taksi yolculuğu ≈ nüfusun %3\'ü'], ['A trip takes ≈ 25 minutes including the pickup', 'Bir yolculuk alış dahil ≈ 25 dakika'], ['A taxi drives ≈ 10 hours a day', 'Bir taksi günde ≈ 10 saat çalışır']], f: `N = ${P}·10⁶ × 0.03 × (25/60) / 10` }; },
  () => { const P = R.pick([0.5, 2, 5, 15]); return { q: [`How many pizzas are eaten in a year in a city of ${P} million people?`, `${P} milyon nüfuslu bir şehirde yılda kaç pizza yenir?`], u: ['pizzas per year', 'pizza/yıl'], v: P * 1e6 * 30 / 8, ex: [['Each person eats ≈ 30 slices a year', 'Kişi başı yılda ≈ 30 dilim'], ['A pizza has ≈ 8 slices', 'Bir pizza ≈ 8 dilim']], f: `N = ${P}·10⁶ × 30 / 8` }; },
  () => { const y = R.pick([60, 75, 80]); return { q: [`How many litres of water does a person drink in ${y} years?`, `Bir insan ${y} yılda kaç litre su içer?`], u: ['litres', 'litre'], v: 2 * 365 * y, ex: [['≈ 2 litres a day from all drinks', 'Tüm içeceklerden günde ≈ 2 litre']], f: `V = 2 × 365 × ${y}` }; },
  () => { const pg = R.pick([200, 300, 400, 600, 900]); return { q: [`How many words are in a ${pg}-page novel?`, `${pg} sayfalık bir romanda kaç kelime vardır?`], u: ['words', 'kelime'], v: pg * 300, ex: [['A dense page holds ≈ 300 words', 'Dolu bir sayfa ≈ 300 kelime']], f: `N = ${pg} × 300` }; },
  () => { const c = R.pick([150, 300, 500, 800]), p = R.pick([3, 4, 5]); return { q: [`What is the annual revenue of a coffee shop serving ${c} customers a day at about $${p} each?`, `Günde ${c} müşteriye müşteri başı yaklaşık ${p}$ ile hizmet veren bir kahvecinin yıllık cirosu nedir?`], u: ['$ per year', '$/yıl'], v: c * p * 360, ex: [['Open ≈ 360 days a year', 'Yılda ≈ 360 gün açık']], f: `R = ${c} × ${p} × 360` }; },
  () => { const P = R.pick([1, 5, 15]); return { q: [`What is the total mass of all passenger cars in a city of ${P} million people?`, `${P} milyon nüfuslu bir şehirdeki tüm binek araçların toplam kütlesi nedir?`], u: ['tonnes', 'ton'], v: P * 1e6 * 0.3 * 1.4, ex: [['≈ 0.3 cars per person', 'Kişi başı ≈ 0.3 araç'], ['An average car weighs ≈ 1.4 t', 'Ortalama araç ≈ 1.4 t']], f: `M = ${P}·10⁶ × 0.3 × 1.4` }; },
  () => ({ q: ['How many tonnes of e-waste are generated worldwide each year?', 'Dünyada her yıl kaç ton elektronik atık oluşur?'], u: ['tonnes per year', 'ton/yıl'], v: (8e9 / 4 * 100 / 5 + 8e9 * 2) / 1000, ex: [['World population 8×10⁹, 4 people per household', 'Dünya nüfusu 8×10⁹, hane başı 4 kişi'], ['A large-appliance equivalent of 100 kg per household, replaced every 5 years', 'Hane başı 100 kg büyük cihaz eşdeğeri, 5 yılda bir yenilenir'], ['Personal electronics ≈ 2 kg per person per year', 'Kişisel elektronik ≈ kişi başı yılda 2 kg']], f: 'M = (8·10⁹/4 × 100/5 + 8·10⁹ × 2) / 1000' }),
];
export const fermiQ = {
  id: 'fermi-questions', mod: 'estimation', icon: '≈',
  name: ['Fermi Questions', 'Fermi Soruları'],
  blurb: ['Order-of-magnitude estimation questions. Break the unknown into parts and reason to a defensible answer.', 'Büyüklük mertebesi tahmin soruları. Bilinmeyeni parçalara ayır ve savunulabilir bir cevaba ulaş.'],
  scoreLabel: ['Points (100 per question max)', 'Puan (soru başı maks 100)'], scoreDp: 0,
  settings: [{ k: 'n', l: ['Questions', 'Soru'], t: 'num', min: 3, max: 30, def: 8 }, { k: 'perQ', l: ['Seconds per question (0 = none)', 'Soru başı saniye (0 = yok)'], t: 'num', min: 0, max: 600, def: 120 }],
  howto: () => h('div', h('p', L('Give one number. After you answer, the model estimate is shown with its decomposition and assumptions. Points = 100 − 100 × |log₁₀(your answer / model)|: within 1.26× scores 90+, within 2× scores 70, a factor of 10 scores 0.', 'Tek bir sayı ver. Cevaptan sonra model tahmini, parçalanışı ve varsayımlarıyla gösterilir. Puan = 100 − 100 × |log₁₀(cevabın / model)|: 1.26× içinde 90+, 2× içinde 70, 10 kat farkta 0.')),
    h('ol', h('li', L('Break it down into quantities you can estimate (people → households → share that do X → frequency).', 'Tahmin edebileceğin büyüklüklere ayır (insan → hane → X yapan oran → sıklık).')), h('li', L('Make reasonable round assumptions and say them out loud.', 'Makul ve yuvarlak varsayımlar yap ve sesli söyle.')), h('li', L('Multiply with powers of ten, then sanity-check against something you know.', 'On\'un kuvvetleriyle çarp, sonra bildiğin bir şeyle sağlamasını yap.'))),
    h('div.tip', L('Interviewers grade the structure more than the number: clear decomposition, sensible assumptions, and a quick check of whether the result is plausible.', 'Mülakatçılar sayıdan çok yapıyı puanlar: net parçalama, mantıklı varsayımlar ve sonucun makul olup olmadığına hızlı kontrol.'))),
  run(stage, cfg, api) {
    let total = 0; const used = [];
    qaRun(stage, { ...cfg, perQ: cfg.perQ || 0 }, api, () => { let t; do t = R.int(0, FT.length - 1); while (used.length < FT.length && used.includes(t)); used.push(t); const F = FT[t]();
      return { q: h('div', h('div.q-txt', { style: { fontSize: '19px', fontWeight: 600 } }, LL(F.q)), h('span.chip', LL(F.u))), txt: LL(F.q), a: F.v, fmt: (x) => fmt(x, 0),
        check: (s) => { const x = num(s); if (!(x > 0)) return false; const p = Math.max(0, 100 - 100 * Math.abs(Math.log10(x / F.v))); total += p; F.pts = p; return p >= 70; },
        expl: h('div', h('b', L('Model estimate: ', 'Model tahmini: ')), fmt(F.v, 0), ' ', LL(F.u), h('ul', F.ex.map((e) => h('li', LL(e)))), h('div.math', F.f)) }; }, { alwaysExplain: true, score: () => Math.round(total) });
  },
};

// ======================= DIVISIBILITY 2–20 =======================
// Yes/No (Y/N or ←/→) or "find the quotient". Every answer is followed by the rule and the exact quotient in the explanation.
import { divCheck } from '../learn.js';
import { tex } from '../tex.js';
export const divisibility = {
  id: 'divisibility', mod: 'numerical', icon: '÷',
  name: ['Divisibility Rules 2–20', 'Bölünebilme Kuralları 2–20'],
  blurb: ['Decide at a glance whether a number divides by 2 to 20, then see the rule and the quotient. Builds the factor sense used for fractions, lot splits and mental division.', 'Bir sayının 2–20 ile bölünüp bölünmediğine bir bakışta karar ver, sonra kuralı ve bölümü gör. Kesirler, lot bölme ve zihinden bölme için çarpan sezgisi kazandırır.'],
  scoreLabel: ['Correct per minute', 'Dakikada doğru'], scoreDp: 1,
  presets: { easy: { divs: [2, 3, 4, 5, 6, 9, 10], digits: 3 }, medium: { divs: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], digits: 4 }, hard: { divs: [7, 11, 13, 14, 15, 16, 17, 18, 19, 20], digits: 5 } },
  settings: [
    { k: 'task', l: ['Task', 'Görev'], t: 'seg', o: [{ v: 'yn', l: ['Divisible? (Y/N)', 'Bölünür mü? (E/H)'] }, { v: 'quot', l: ['Find the quotient', 'Bölümü bul'] }], def: 'yn' },
    { k: 'divs', l: ['Divisors', 'Bölenler'], t: 'multi', o: Array.from({ length: 19 }, (_, i) => ({ v: i + 2, l: [String(i + 2), String(i + 2)] })), def: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
    { k: 'digits', l: ['Digits in the number', 'Sayının basamak sayısı'], t: 'num', min: 2, max: 7, def: 4 },
    { k: 'min', l: ['Timer in minutes (0 = none)', 'Süre, dakika (0 = yok)'], t: 'num', min: 0, max: 60, def: 3 },
    { k: 'n', l: ['Questions (max)', 'Soru (en çok)'], t: 'num', min: 5, max: 500, def: 500 },
    { k: 'adaptive', l: ['Adaptive difficulty (off = level locked)', 'Uyarlanır zorluk (kapalı = seviye kilitli)'], t: 'bool', def: false },
  ],
  howto: () => h('div', h('p', L('A number and a divisor appear. In Y/N mode press Y (or →) for divisible and N (or ←) for not divisible; with instant-choice submission this answers at once. In quotient mode type n ÷ d, or 0 if it does not divide exactly. Half of the numbers are true multiples, so guessing scores about 50%.', 'Bir sayı ve bir bölen görünür. E/H modunda bölünür için Y (ya da →), bölünmez için N (ya da ←) tuşuna bas; anında seçim gönderiminde hemen cevaplar. Bölüm modunda n ÷ d yaz; tam bölünmüyorsa 0 yaz. Sayıların yarısı gerçek kattır, tahminle yaklaşık %50 alınır.')),
    h('ul', ...[2, 3, 4, 7, 8, 11, 13, 17, 19].map((d) => h('li', h('b', `${d}: `), LL({ 2: ['last digit even', 'son rakam çift'], 3: ['digit sum divisible by 3', 'rakam toplamı 3\'e bölünür'], 4: ['last two digits', 'son iki rakam'], 7: ['double the last digit, subtract from the rest', 'son rakamın iki katını kalandan çıkar'], 8: ['last three digits', 'son üç rakam'], 11: ['alternating digit sum', 'dönüşümlü rakam toplamı'], 13: ['add 4 × last digit to the rest', 'son rakamın 4 katını kalana ekle'], 17: ['subtract 5 × last digit from the rest', 'son rakamın 5 katını kalandan çıkar'], 19: ['add 2 × last digit to the rest', 'son rakamın 2 katını kalana ekle'] }[d])))),
    h('div.tip', L('Composite divisors (6, 12, 14, 15, 18, 20) need both coprime factors. All 19 rules with proofs are in Learning Center → Mental math shortcuts.', 'Bileşik bölenler (6, 12, 14, 15, 18, 20) iki aralarında asal çarpanın ikisini de ister. 19 kuralın tamamı ispatlarıyla Öğrenme Merkezi → Zihinden matematik kısayollarında.'))),
  run(stage, cfg, api) {
    let DG = cfg.digits; const divs = (cfg.divs && cfg.divs.length ? cfg.divs : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).map(Number);
    const LV = [3, 4, 5, 6, 7];
    qaRun(stage, cfg, api, () => { const d = R.pick(divs); const lo = 10 ** (DG - 1), hi = 10 ** DG - 1; let n;
      if (R.int(0, 1)) { n = d * R.int(Math.ceil(lo / d), Math.floor(hi / d)); } else { do { n = R.int(lo, hi); } while (n % d === 0); }
      const c = divCheck(n, d); const expl = h('div', ...c.steps.map((s) => h('div', s)), h('b', c.result));
      const rule = L(`Divisibility by ${d}`, `${d} ile bölünebilme`); const topic = 'div' + d;
      const qn = h('div.col', { style: { alignItems: 'center', gap: '6px' } }, h('div.q-big', n.toLocaleString('en-US')), h('div', { style: { font: 'var(--fw-strong) 18px var(--sans)', color: 'var(--dim)' } }, cfg.task === 'quot' ? L(`÷ ${d} = ?  (0 if not exact)`, `÷ ${d} = ?  (tam değilse 0)`) : L(`divisible by ${d}?`, `${d} ile bölünür mü?`)));
      if (cfg.task === 'quot') return { q: qn, txt: `${n} ÷ ${d}`, a: c.yes ? n / d : 0, expl, rule, topic, hint: h('div', LL(c.steps[0] ? [c.steps[0], c.steps[0]] : ['', ''])) };
      return { q: qn, txt: L(`${n}: divisible by ${d}?`, `${n}: ${d} ile bölünür mü?`), opts: [true, false], keys: ['Y', 'N'], alias: { E: 0, H: 1, ArrowRight: 0, ArrowLeft: 1 }, fmt: () => (c.yes ? L('Yes', 'Evet') : L('No', 'Hayır')), optFmt: (v) => (v ? L('Yes  (Y · →)', 'Evet  (Y · E · →)') : L('No  (N · ←)', 'Hayır  (N · H · ←)')), a: c.yes, expl, rule, topic, hint: h('div', c.steps[0] || '') };
    }, { adaptive: cfg.adaptive && { levels: [['Beginner', 'Başlangıç'], ['Intermediate', 'Orta'], ['Advanced', 'İleri'], ['Expert', 'Uzman'], ['Elite', 'Elit']], start: Math.max(0, LV.indexOf(cfg.digits)), rt: (i) => [2500, 3500, 4500, 6000, 7500][i], set(i) { DG = LV[i]; } } });
  },
};
