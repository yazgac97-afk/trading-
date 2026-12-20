// Cognitive 1: Task Switch, Response Conflict, Pincode, Code Match, Grid Recall, Hold Fire, Signal Odds, Box Search
import { L, LL, h, clear, R, fmt, num, timeBar, btn, table, flash, stat, kbd, rtStats, cogDetail } from '../core.js';

const now = () => performance.now();
const ms = (x) => fmt(x / 1000, 2) + 's';
const yesNo = (onAns) => h('div.row', { style: { justifyContent: 'center', gap: '10px', marginTop: '14px' } },
  h('button.btn.big', { style: { minWidth: '150px' }, onclick: () => onAns(false) }, h('div', L('No', 'Hayır')), h('div.note', '← ' + L('Left arrow', 'Sol ok'))),
  h('button.btn.big', { style: { minWidth: '150px' }, onclick: () => onAns(true) }, h('div', L('Yes', 'Evet')), h('div.note', L('Right arrow', 'Sağ ok') + ' →')));

// ======================= TASK SWITCH =======================
export const taskSwitch = {
  id: 'task-switch', mod: 'cognitive', icon: '⤭',
  name: ['Task Switch', 'Görev Değiştirme'],
  blurb: ['Each round a stimulus appears under one of two rules and you classify it against that rule. Trains cognitive flexibility.', 'Her tur bir uyaran iki kuraldan birinin altında çıkar ve onu o kurala göre sınıflandırırsın. Bilişsel esneklik çalıştırır.'],
  scoreLabel: ['Net correct per minute', 'Dakikada net doğru'], scoreDp: 1,
  settings: [
    { k: 'mode', l: ['Mode', 'Mod'], t: 'seg', o: [{ v: 'classic', l: ['Classic', 'Klasik'] }, { v: 'position', l: ['Position', 'Konum'] }, { v: 'realistic', l: ['Realistic', 'Gerçekçi'] }], def: 'position' },
    { k: 'min', l: ['Timer', 'Süre'], t: 'num', min: 1, max: 10, def: 3, unit: ['min', 'dk'] },
  ],
  howto: () => h('div',
    h('p', L('Two rule panels are on screen. The stimulus appears in one of them, and that panel\'s question is the one you answer: ', 'Ekranda iki kural paneli var. Uyaran bunlardan birinde çıkar ve o panelin sorusunu cevaplarsın: '), kbd('←'), L(' No, ', ' Hayır, '), kbd('→'), L(' Yes.', ' Evet.')),
    h('ul', h('li', h('b', L('Classic: ', 'Klasik: ')), L('a digit inside a circle or a square. Upper half: is the number even? Lower half: is the shape curved (circle)?', 'bir daire ya da kare içinde rakam. Üst yarı: sayı çift mi? Alt yarı: şekil eğri mi (daire)?')),
      h('li', h('b', L('Position: ', 'Konum: ')), L('a digit-letter pair like 5E. Left panel: is the letter a vowel? Right panel: is the number even?', '5E gibi rakam-harf çifti. Sol panel: harf sesli mi? Sağ panel: sayı çift mi?')),
      h('li', h('b', L('Realistic: ', 'Gerçekçi: ')), L('left: are the two arrow sets identical? Right: is the arithmetic result odd?', 'sol: iki ok grubu aynı mı? Sağ: işlemin sonucu tek mi?'))),
    h('p', L('Score = (correct − wrong) per minute. The result also shows your switch cost: how much slower you are on a rule change than on a repeat.', 'Puan = dakikada (doğru − yanlış). Sonuç ekranı geçiş maliyetini de gösterir: kural değiştiğinde tekrara göre ne kadar yavaşladığın.')),
    h('div.tip', L('Read the location first, then the stimulus. Keep one finger on each arrow key. Do not "prepare" the old rule; let the panel tell you.', 'Önce yeri oku, sonra uyaranı. Her ok tuşunda bir parmak dursun. Eski kurala hazırlanma, paneli dinle.'))),
  run(stage, cfg, api) {
    const clock = api.clock; const T = cfg.min * 60; let c = 0, w = 0; const rts = { sw: [], rep: [] }; let prevRule = null; let t0 = 0; let trial = null; let over = false; const trials = [];
    clear(stage); const tb = timeBar(clock); const hud = h('div.hud'); stage.append(hud, tb.el); const area = h('div', { style: { marginTop: '20px' } }); stage.appendChild(area);
    const drawHud = () => { clear(hud); hud.append(h('span', L('Correct ', 'Doğru '), h('b', String(c))), h('span', L('Wrong ', 'Yanlış '), h('b', String(w)))); };
    const VOW = 'AEIOU', CON = 'BCDFGHKLMNPRSTVZ';
    const gen = () => {
      const rule = R.int(0, 1); let stim, ans, q;
      if (cfg.mode === 'classic') { const d = R.int(1, 9), circ = R.chance(0.5); stim = { d, circ }; ans = rule === 0 ? d % 2 === 0 : circ; }
      else if (cfg.mode === 'position') { const d = R.int(1, 9), vow = R.chance(0.5), ch = vow ? R.pick([...VOW]) : R.pick([...CON]); stim = R.chance(0.5) ? `${d}${ch}` : `${ch}${d}`; ans = rule === 0 ? vow : d % 2 === 0; }
      else { if (rule === 0) { const a = Array.from({ length: 4 }, () => (R.chance(0.5) ? '←' : '→')); const same = R.chance(0.5); const b = a.slice(); if (!same) { const k = R.int(0, 3); b[k] = b[k] === '←' ? '→' : '←'; } stim = a.join('') + '  |  ' + b.join(''); ans = same; }
        else { const op = R.pick(['+', '−', '×']); let x = R.int(2, 12), y = R.int(2, 12); if (op === '−' && y > x) [x, y] = [y, x]; const v = op === '+' ? x + y : op === '−' ? x - y : x * y; stim = `${x}${op}${y}`; ans = v % 2 === 1; } }
      return { rule, stim, ans };
    };
    const QS = { classic: [['Is the number even?', 'Sayı çift mi?'], ['Is the shape curved?', 'Şekil eğri mi?']], position: [['Is the letter a vowel?', 'Harf sesli mi?'], ['Is the number even?', 'Sayı çift mi?']], realistic: [['Are the arrow sets identical?', 'Ok grupları aynı mı?'], ['Is the result an odd number?', 'Sonuç tek sayı mı?']] }[cfg.mode];
    const show = () => {
      trial = gen(); clear(area); drawHud();
      const pan = (i) => {
        const on = trial.rule === i; let content = '';
        if (on) { if (cfg.mode === 'classic') content = h('div', { style: { width: '84px', height: '84px', border: '3px solid var(--tx)', borderRadius: trial.stim.circ ? '50%' : '6px', display: 'grid', placeItems: 'center', font: '700 34px var(--mono)', margin: '0 auto' } }, String(trial.stim.d)); else content = h('div.q-big', { style: { fontSize: cfg.mode === 'realistic' ? '26px' : '40px' } }, trial.stim); }
        return h('div.panel', { style: { flex: '1 1 240px', minHeight: cfg.mode === 'classic' ? '150px' : '170px', margin: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', borderColor: on ? 'var(--acc)' : '', opacity: on ? 1 : 0.45 } }, h('div', { style: { minHeight: '90px', display: 'grid', placeItems: 'center' } }, content), h('div.chip', LL(QS[i])));
      };
      area.appendChild(h('div', { style: { display: 'flex', flexDirection: cfg.mode === 'classic' ? 'column' : 'row', gap: '10px', maxWidth: '700px', margin: '0 auto' } }, pan(0), pan(1)));
      area.appendChild(yesNo(answer)); t0 = now();
    };
    const answer = (a) => { if (over || !trial) return; const rt = now() - t0; const ok = a === trial.ans; if (ok) c++; else w++; trials.push({ rt, ok, cond: prevRule == null ? 'first' : prevRule === trial.rule ? 'rep' : 'sw' }); if (prevRule != null && ok) (prevRule === trial.rule ? rts.rep : rts.sw).push(rt); prevRule = trial.rule; flash(area.firstChild, ok ? 'good' : 'bad'); trial = null; clock.after(ok ? 120 : 450, show); };
    clock.key((e) => { if (e.key === 'ArrowLeft') answer(false); else if (e.key === 'ArrowRight') answer(true); });
    tb.start(T, () => { over = true; const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
      api.finish({ score: Math.round(((c - w) / cfg.min) * 10) / 10, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Correct', 'Doğru'), String(c), 'g'), stat(L('Wrong', 'Yanlış'), String(w), 'r'), stat(L('Accuracy', 'İsabet'), c + w ? Math.round(100 * c / (c + w)) + '%' : '–'), stat(L('Repeat RT', 'Tekrar RT'), ms(avg(rts.rep))), stat(L('Switch RT', 'Geçiş RT'), ms(avg(rts.sw))), stat(L('Switch cost', 'Geçiş maliyeti'), ms(avg(rts.sw) - avg(rts.rep)), 'a')), acc: c + w ? c / (c + w) : undefined, rt: rtStats(trials.filter((t) => t.ok).map((t) => t.rt))?.median, summary2: cogDetail(trials, 0, [['rep', ['Repeat', 'Tekrar']], ['sw', ['Switch', 'Geçiş']]]) }); });
    show();
  },
};

// ======================= RESPONSE CONFLICT =======================
export { responseConflict } from './rc.js';

// ======================= PINCODE =======================
export const pincode = {
  id: 'pincode', mod: 'cognitive', icon: '#',
  name: ['Pincode Game', 'Pinkod Oyunu'],
  blurb: ['Memorise a flashing digit sequence and type it back in order, reversed, or sorted.', 'Yanıp sönen rakam dizisini ezberle ve aynı sırayla, ters ya da sıralı yaz.'],
  scoreLabel: ['Points (+1 / −1)', 'Puan (+1 / −1)'], scoreDp: 0,
  settings: [
    { k: 'mode', l: ['Mode', 'Mod'], t: 'seg', o: [{ v: 'repeat', l: ['Repeat', 'Tekrar'] }, { v: 'reverse', l: ['Reverse', 'Ters'] }, { v: 'sort', l: ['Sort', 'Sırala'] }, { v: 'mix', l: ['Mixed', 'Karışık'] }], def: 'repeat' },
    { k: 'plan', l: ['Length plan', 'Uzunluk planı'], t: 'seg', o: [{ v: 'adaptive', l: ['Adaptive', 'Uyarlanır'] }, { v: 'fixed', l: ['Fixed', 'Sabit'] }], def: 'adaptive' },
    { k: 'len', l: ['Max / fixed length', 'Maks / sabit uzunluk'], t: 'num', min: 3, max: 12, def: 8 },
    { k: 'n', l: ['Sequences (max)', 'Dizi sayısı (en çok)'], t: 'num', min: 5, max: 200, def: 60 },
    { k: 'speed', l: ['Flash per digit', 'Rakam başı gösterim'], t: 'num', min: 250, max: 1500, step: 50, def: 700, unit: ['ms', 'ms'] },
  ],
  howto: () => h('div',
    h('p', L('Digits flash one at a time. When the sequence ends, type it back (on-screen pad or keyboard, Backspace to fix, Enter to send).', 'Rakamlar tek tek yanıp söner. Dizi bitince geri yaz (ekran tuş takımı ya da klavye, düzeltmek için Backspace, göndermek için Enter).')),
    h('ul', h('li', h('b', L('Repeat', 'Tekrar')), ': ', L('same order', 'aynı sıra')), h('li', h('b', L('Reverse', 'Ters')), ': ', L('last digit first', 'son rakam önce')), h('li', h('b', L('Sort', 'Sırala')), ': ', L('lowest to highest', 'küçükten büyüğe'))),
    h('p', L('Adaptive: start at 5 digits, +1 after a correct answer, −1 after a mistake, between 4 and your cap. +1 point per correct, −1 per wrong.', 'Uyarlanır: 5 rakamla başla, doğrudan sonra +1, hatadan sonra −1, 4 ile tavanın arasında. Doğru başına +1, yanlış başına −1 puan.')),
    h('div.tip', L('Chunk: hear 7 digits as 3-2-2 ("481 · 92 · 57"). For Reverse, read your chunks backwards; for Sort, keep a mental tally of how many of each digit you saw.', 'Gruplara böl: 7 rakamı 3-2-2 diye duy ("481 · 92 · 57"). Ters modda grupları sondan oku. Sırala modunda her rakamdan kaç tane gördüğünü aklında say.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; let len = cfg.plan === 'fixed' ? cfg.len : Math.min(5, cfg.len); let k = 0, pts = 0, maxOk = 0; const log = [];
    const round = async () => {
      if (k >= cfg.n || api.timeUp) return end(); k++;
      const mode = cfg.mode === 'mix' ? R.pick(['repeat', 'reverse', 'sort']) : cfg.mode; const seq = Array.from({ length: len }, () => R.int(0, 9));
      clear(stage); stage.appendChild(h('div.hud', h('span', L('Sequence ', 'Dizi '), h('b', `${k}/${cfg.n}`)), h('span', L('Length ', 'Uzunluk '), h('b', String(len))), h('span', L('Mode ', 'Mod '), h('b', { repeat: L('Repeat', 'Tekrar'), reverse: L('Reverse', 'Ters'), sort: L('Sort', 'Sırala') }[mode])), h('span.sp'), h('span', L('Points ', 'Puan '), h('b', String(pts)))));
      const phase = h('div.dimc.pin-phase', { 'aria-live': 'polite' }, L('Watch the digits', 'Rakamları izle')); const big = h('div', { style: { font: '700 72px var(--mono)', height: '110px', display: 'grid', placeItems: 'center' } }); stage.appendChild(h('div.center', phase, big));
      await clock.wait(500);
      for (const d of seq) { big.textContent = d; await clock.wait(cfg.speed); big.textContent = ''; await clock.wait(140); }
      const want = mode === 'repeat' ? seq : mode === 'reverse' ? seq.slice().reverse() : seq.slice().sort((a, b) => a - b);
      let typed = [];
      const boxes = h('div.row', { style: { justifyContent: 'center' } });
      const drawBoxes = () => { clear(boxes); for (let i = 0; i < len; i++) boxes.appendChild(h('div', { style: { width: '38px', height: '46px', border: '1px solid ' + (i === typed.length ? 'var(--acc)' : 'var(--bd2)'), borderRadius: '5px', display: 'grid', placeItems: 'center', font: '600 22px var(--mono)' } }, typed[i] ?? '')); };
      phase.textContent = L(`Your turn: ${len} digits (leading zeros count)`, `Sıra sende: ${len} rakam (baştaki sıfırlar da sayılır)`); drawBoxes(); big.replaceWith(h('div.col', { style: { alignItems: 'center' } }, h('div.dimc', { repeat: L('Type it in the same order', 'Aynı sırayla yaz'), reverse: L('Type it reversed', 'Ters yaz'), sort: L('Type it sorted, lowest first', 'Küçükten büyüğe sıralı yaz') }[mode]), boxes));
      let done = false;
      const press = (d) => { if (done) return; if (d === 'del') typed.pop(); else if (d === 'ok') { if (typed.length === len) submit(); return; } else if (typed.length < len) typed.push(d); drawBoxes(); };
      const pad = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,64px)', gap: '6px', justifyContent: 'center', marginTop: '12px' } },
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'ok'].map((d) => btn(d === 'del' ? '⌫' : d === 'ok' ? '⏎' : String(d), () => press(d), d === 'ok' ? 'pri' : '')));
      stage.appendChild(pad);
      clock.key((e) => { if (/^[0-9]$/.test(e.key)) press(+e.key); else if (e.key === 'Backspace') press('del'); else if (e.key === 'Enter') press('ok'); });
      const submit = () => { done = true; const ok = typed.join('') === want.join(''); pts += ok ? 1 : -1; if (ok) maxOk = Math.max(maxOk, len); log.push({ len, mode, ok, seq: seq.join(''), want: want.join(''), got: typed.join('') });
        stage.appendChild(h('div.center', { style: { marginTop: '10px' } }, ok ? h('span.good', L('Correct', 'Doğru')) : h('span.bad', L(`Wrong. Answer: ${want.join('')}`, `Yanlış. Cevap: ${want.join('')}`))));
        if (cfg.plan === 'adaptive') len = Math.max(Math.min(4, cfg.len), Math.min(cfg.len, len + (ok ? 1 : -1)));
        clock.after(ok ? 700 : 1600, round); };
    };
    const end = () => api.finish({ score: pts, summary: h('div', h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Longest correct', 'En uzun doğru'), String(maxOk), 'a'), stat(L('Accuracy', 'İsabet'), Math.round(100 * log.filter((x) => x.ok).length / Math.max(1, log.length)) + '%')),
      h('details.fold', h('summary', L('All sequences', 'Tüm diziler')), h('div', table(['#', L('Len', 'Uz.'), L('Mode', 'Mod'), L('Shown', 'Gösterilen'), L('Answer', 'Cevap'), L('You', 'Sen')], log.map((x, i) => [String(i + 1), String(x.len), { repeat: L('Repeat', 'Tekrar'), reverse: L('Reverse', 'Ters'), sort: L('Sort', 'Sırala') }[x.mode] || x.mode, x.seq, x.want, h('span' + (x.ok ? '.good' : '.bad'), x.got)]))))) });
    round();
  },
};

// ======================= CODE MATCH =======================
const LOOK = { O: '0', '0': 'O', S: '5', '5': 'S', I: '1', '1': 'I', B: '8', '8': 'B', Z: '2', '2': 'Z', G: '6', '6': 'G', Q: 'O', D: '0', U: 'V', V: 'U' };
const ALNUM = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789OI';
function mutate(s, hard) {
  const a = s.split(''); const n = a.length; const mid = () => (hard ? R.int(2, n - 3) : R.int(0, n - 1));
  const types = hard ? ['look', 'look', 'nswap', 'far', 'change'] : ['change', 'nswap', 'look', 'far'];
  for (let tries = 0; tries < 20; tries++) {
    const t = R.pick(types); const b = a.slice();
    if (t === 'nswap') { const i = Math.min(n - 2, mid()); if (b[i] === b[i + 1]) continue; [b[i], b[i + 1]] = [b[i + 1], b[i]]; }
    else if (t === 'far') { const i = R.int(0, n - 4), j = R.int(i + 3, n - 1); if (b[i] === b[j]) continue; [b[i], b[j]] = [b[j], b[i]]; }
    else if (t === 'look') { const idx = [...b.keys()].filter((i) => LOOK[b[i]]); if (!idx.length) continue; const i = R.pick(idx); b[i] = LOOK[b[i]]; }
    else { const i = mid(); let c; do c = R.pick([...ALNUM]); while (c === b[i]); b[i] = c; }
    const r = b.join(''); if (r !== s) return r;
  }
  const b = a.slice(); b[0] = b[0] === 'X' ? 'Y' : 'X'; return b.join('');
}
export const codeMatch = {
  id: 'code-match', mod: 'cognitive', icon: '▥',
  name: ['Code Match', 'Kod Eşleştirme'],
  blurb: ['A perceptual-speed drill against a shrinking clock: spot the exact match among near-identical codes.', 'Daralan süreye karşı algısal hız: neredeyse aynı kodlar arasında birebir eşi bul.'],
  scoreLabel: ['Correct (of rounds)', 'Doğru (tur içinden)'], scoreDp: 0,
  settings: [
    { k: 'mode', l: ['Mode', 'Mod'], t: 'seg', o: [{ v: 'std', l: ['Standard 6→3.5 s', 'Standart 6→3.5 sn'] }, { v: 'press', l: ['Pressure 5→2 s', 'Baskı 5→2 sn'] }], def: 'std' },
    { k: 'n', l: ['Rounds', 'Tur'], t: 'num', min: 10, max: 80, def: 30 },
  ],
  howto: () => h('div',
    h('p', L('A reference code of 7–10 letters and digits and four candidates; exactly one is identical. Click it (or press 1–4) before the round timer runs out.', '7–10 harf ve rakamdan bir referans kod ve dört aday. Sadece biri birebir aynıdır. Tur süresi bitmeden onu tıkla (ya da 1–4\'e bas).')),
    h('p', L('Every wrong option is exactly one mutation away: two neighbours swapped, a lookalike (O↔0, S↔5, I↔1, B↔8, Z↔2, G↔6), a plainly changed character, or two characters swapped far apart. Harder mutations, buried mid-string, appear more as rounds progress.', 'Her yanlış seçenek tam bir değişiklik uzaklıktadır: iki komşu yer değiştirmiş, benzer karakter (O↔0, S↔5, I↔1, B↔8, Z↔2, G↔6), düz değişmiş bir karakter ya da uzak iki karakter yer değiştirmiş. Turlar ilerledikçe ortaya gömülü zor değişiklikler artar.')),
    h('div.tip', L('Technique: encode the reference once in chunks of three, then scan each option and reject it at its first mismatch. Re-reading the reference for every option does not fit in a few seconds.', 'Teknik: referansı bir kez üçlü gruplar halinde kodla, sonra her seçeneği tara ve ilk uyumsuzlukta ele. Her seçenek için referansı yeniden okumak birkaç saniyeye sığmaz.'))),
  run(stage, cfg, api) {
    const clock = api.clock; let k = 0, c = 0, wrong = 0, to = 0; const [w0, w1] = cfg.mode === 'std' ? [6, 3.5] : [5, 2];
    const next = () => {
      if (k >= cfg.n || api.timeUp) return end(); k++; const prog = (k - 1) / Math.max(1, cfg.n - 1); const win = w0 + (w1 - w0) * prog; const hard = cfg.mode === 'press' || R.chance(prog);
      const len = R.int(7, 10); let ref = ''; for (let i = 0; i < len; i++) ref += R.pick([...ALNUM]);
      const opts = new Set([ref]); while (opts.size < 4) opts.add(mutate(ref, hard)); const arr = R.shuffle([...opts]);
      clear(stage); const tb = timeBar(clock);
      stage.append(h('div.hud', h('span', L('Round ', 'Tur '), h('b', `${k}/${cfg.n}`)), h('span', L('Correct ', 'Doğru '), h('b', String(c))), h('span.sp'), h('span', fmt(win, 1) + 's')), tb.el);
      stage.appendChild(h('div.center', { style: { margin: '26px 0' } }, h('div.dimc', L('Reference', 'Referans')), h('div', { style: { font: '700 34px var(--mono)', letterSpacing: '4px' } }, ref)));
      let done = false; const pick = (i) => { if (done) return; done = true; tb.stop(); const ok = arr[i] === ref; if (ok) c++; else if (i >= 0) wrong++; else to++; [...grid.children].forEach((b, j) => b.classList.add(arr[j] === ref ? 'right' : j === i ? 'wrong' : 'x')); clock.after(ok ? 250 : 900, next); };
      const grid = h('div.opts', { style: { margin: '0 auto', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' } }, arr.map((s, i) => h('div.opt', { style: { fontSize: '22px', letterSpacing: '3px' }, onclick: () => pick(i) }, h('span.dimc', { style: { fontSize: '11px', marginRight: '8px' } }, String(i + 1)), s)));
      stage.appendChild(h('div.center', grid));
      clock.key((e) => { if (/^[1-4]$/.test(e.key)) pick(+e.key - 1); });
      tb.start(win, () => pick(-1));
    };
    const end = () => api.finish({ score: c, scoreText: `${c}/${cfg.n}`, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Correct', 'Doğru'), String(c), 'g'), stat(L('Wrong clicks', 'Yanlış tık'), String(wrong), 'r'), stat(L('Timeouts', 'Süre dolumu'), String(to))) });
    next();
  },
};

// ======================= GRID RECALL =======================
export const gridRecall = {
  id: 'grid-recall', mod: 'cognitive', icon: '▦',
  name: ['Grid Recall', 'Izgara Hatırlama'],
  blurb: ['A pattern of cells flashes on a grid; rebuild it from memory while red decoy cells try to enter your answer.', 'Izgarada bir hücre deseni yanar. Kırmızı tuzak hücrelerini dışarıda tutarak deseni hafızadan yeniden kur.'],
  scoreLabel: ['Longest pattern recalled', 'Hatırlanan en uzun desen'], scoreDp: 0,
  settings: [
    { k: 'mode', l: ['Mode', 'Mod'], t: 'seg', o: [{ v: 'std', l: ['Standard', 'Standart'] }, { v: 'seq', l: ['Sequential', 'Sıralı gösterim'] }, { v: 'order', l: ['In order', 'Sırayla'] }], def: 'std' },
    { k: 'size', l: ['Grid size', 'Izgara boyutu'], t: 'seg', o: [{ v: 4, l: ['4×4', '4×4'] }, { v: 5, l: ['5×5', '5×5'] }, { v: 6, l: ['6×6', '6×6'] }], def: 5 },
    { k: 'n', l: ['Rounds (max)', 'Tur (en çok)'], t: 'num', min: 5, max: 200, def: 60 },
    { k: 'start', l: ['Starting pattern size', 'Başlangıç desen boyu'], t: 'num', min: 2, max: 10, def: 3 },
  ],
  howto: () => h('div',
    h('p', L('The grid flashes a set of blue cells; click them back from memory. Half the rounds add red decoy cells: never click a red one. Two correct rounds grow the pattern by one cell; a miss shrinks it by one, so the drill settles at your span.', 'Izgarada mavi hücreler yanar. Onları hafızadan tıkla. Turların yarısına kırmızı tuzak hücreler eklenir: kırmızıya asla tıklama. Art arda iki doğru tur deseni bir hücre büyütür, bir hata bir hücre küçültür. Böylece drill senin kapasitende dengelenir.')),
    h('ul', h('li', h('b', L('Standard', 'Standart')), ': ', L('all cells flash together.', 'tüm hücreler birlikte yanar.')), h('li', h('b', L('Sequential', 'Sıralı gösterim')), ': ', L('cells light one at a time; click them in any order.', 'hücreler tek tek yanar, istediğin sırayla tıkla.')), h('li', h('b', L('In order', 'Sırayla')), ': ', L('cells light one at a time; click them in the same order.', 'hücreler tek tek yanar, aynı sırayla tıkla.'))),
    h('div.tip', L('Group the cells into a shape (an L, a diagonal, a box). Ignore red cells while they flash: label them "not mine" instead of memorising them.', 'Hücreleri bir şekle grupla (L, çapraz, kutu). Kırmızılar yanarken onları ezberleme, "benim değil" diye etiketle.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; const N = cfg.size; let size = cfg.start, streak = 0, k = 0, best = 0, good = 0, done = 0;
    const round = async () => {
      if (k >= cfg.n || api.timeUp) return end(); k++; size = Math.min(size, N * N - 3);
      const cells = R.sample([...Array(N * N).keys()], size + 3); const pat = cells.slice(0, size); const decoy = k % 2 === 0 ? cells.slice(size, size + R.int(1, 3)) : [];
      clear(stage); stage.appendChild(h('div.hud', h('span', L('Round ', 'Tur '), h('b', `${k}/${cfg.n}`)), h('span', L('Pattern ', 'Desen '), h('b', String(size))), decoy.length ? h('span.bad', L('decoys!', 'tuzak!')) : null, h('span.sp'), h('span', L('Best ', 'En iyi '), h('b', String(best)))));
      const g = h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${N},1fr)`, gap: '6px', width: 'min(92vw,380px)', margin: '20px auto' } });
      const els = [...Array(N * N).keys()].map((i) => h('div', { style: { aspectRatio: '1', background: 'var(--pn2)', border: '1px solid var(--bd2)', borderRadius: '6px', cursor: 'pointer' } }));
      els.forEach((e) => g.appendChild(e)); stage.appendChild(g); const msg = h('div.center'); stage.appendChild(msg);
      const col = (i, c) => { els[i].style.background = c; };
      await clock.wait(600);
      if (cfg.mode === 'std') { pat.forEach((i) => col(i, 'var(--blu)')); decoy.forEach((i) => col(i, 'var(--red)')); await clock.wait(900 + size * 220); [...pat, ...decoy].forEach((i) => col(i, 'var(--pn2)')); }
      else { const order = R.shuffle([...pat.map((i) => [i, 'b']), ...decoy.map((i) => [i, 'r'])]); const seq = cfg.mode === 'order' ? [...pat.map((i) => [i, 'b'])] : order; if (cfg.mode === 'order') decoy.forEach((d) => seq.splice(R.int(0, seq.length), 0, [d, 'r']));
        for (const [i, t] of seq) { col(i, t === 'b' ? 'var(--blu)' : 'var(--red)'); await clock.wait(550); col(i, 'var(--pn2)'); await clock.wait(140); } }
      msg.textContent = cfg.mode === 'order' ? L('Click the blue cells in the order shown.', 'Mavi hücreleri gösterilen sırayla tıkla.') : L('Click the blue cells.', 'Mavi hücreleri tıkla.');
      const got = []; let over = false;
      els.forEach((e, i) => (e.onclick = () => { if (over || got.includes(i)) return; got.push(i); col(i, 'var(--acc)');
        const bad = decoy.includes(i) || !pat.includes(i) || (cfg.mode === 'order' && pat[got.length - 1] !== i);
        if (bad || got.length === pat.length) { over = true; const ok = !bad; pat.forEach((p) => { if (!got.includes(p)) col(p, 'rgba(78,163,255,.35)'); }); if (bad) col(i, 'var(--red)');
          done++; if (ok) { good++; best = Math.max(best, size); streak++; if (streak >= 2) { size++; streak = 0; } } else { streak = 0; size = Math.max(2, size - 1); }
          msg.innerHTML = ''; msg.appendChild(ok ? h('span.good', L('Correct', 'Doğru')) : h('span.bad', L('Miss', 'Hata'))); clock.after(ok ? 700 : 1300, round); } }));
    };
    const end = () => api.finish({ score: best, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Correct rounds', 'Doğru tur'), `${good}/${done}`, 'g'), stat(L('Final size', 'Son boyut'), String(size))) });
    round();
  },
};

// ======================= HOLD FIRE =======================
const SHAPES = ['circle', 'square', 'triangle', 'diamond'];
const COLS = { red: '#f0524f', blue: '#4ea3ff', green: '#2fbf71', yellow: '#f2c14e' };
export function shapeSvg(shape, color, size = 90, fill = true, rot = 0) {
  const ns = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('width', size); s.setAttribute('height', size);
  let el; if (shape === 'circle') { el = document.createElementNS(ns, 'circle'); el.setAttribute('cx', 50); el.setAttribute('cy', 50); el.setAttribute('r', 40); }
  else { el = document.createElementNS(ns, 'polygon'); el.setAttribute('points', { square: '12,12 88,12 88,88 12,88', triangle: '50,8 92,88 8,88', diamond: '50,6 94,50 50,94 6,50', star: '50,6 61,38 95,38 67,58 78,92 50,71 22,92 33,58 5,38 39,38', arrow: '10,40 60,40 60,20 92,50 60,80 60,60 10,60', hex: '27,10 73,10 95,50 73,90 27,90 5,50' }[shape] || '12,12 88,12 88,88 12,88'); }
  el.setAttribute('fill', fill ? color : 'none'); el.setAttribute('stroke', color); el.setAttribute('stroke-width', fill ? 0 : 6); if (rot) el.setAttribute('transform', `rotate(${rot} 50 50)`); s.appendChild(el); return s;
}
export const holdFire = {
  id: 'hold-fire', mod: 'cognitive', icon: '⊝',
  name: ['Hold Fire', 'Ateşi Tut'],
  blurb: ['A response inhibition drill: press fast for the targets and hold fire for everything else, while the cue rule keeps changing and the window tightens.', 'Tepki ketleme drill\'i: hedeflerde hızlı bas, diğerlerinde bekle. İpucu kuralı değişir, süre penceresi daralır.'],
  scoreLabel: ['Balanced accuracy (%)', 'Dengeli isabet (%)'], scoreDp: 0,
  settings: [
    { k: 'n', l: ['Stimuli (max)', 'Uyaran (en çok)'], t: 'num', min: 20, max: 600, def: 300 },
    { k: 'switching', l: ['Switching mode (rule changes 8 in 10)', 'Değişim modu (kural 10\'da 8 değişir)'], t: 'bool', def: false },
  ],
  howto: () => h('div',
    h('p', L('Each coloured shape is preceded by a cue word. After ', 'Her renkli şekilden önce bir ipucu kelimesi gelir. '), h('b', L('COLOUR', 'RENK')), L(' press SPACE (or tap) only for a RED shape. After ', ' sonrası SADECE KIRMIZI şekilde BOŞLUK\'a bas (ya da dokun). '), h('b', L('SHAPE', 'ŞEKİL')), L(' press only for a CIRCLE. Hold fire for everything else.', ' sonrası sadece DAİRE için bas. Diğer her şeyde bekle.')),
    h('p', L('8 in 10 stimuli are targets, so your hands settle into pressing: the drill measures whether you can stop a prepared press. A wrong press costs about four times a miss; pressing on everything scores 50%. Two correct in a row tighten the deadline; an error relaxes it.', '10 uyarandan 8\'i hedeftir, ellerin basmaya alışır: drill, hazırlanmış bir basışı durdurabiliyor musun onu ölçer. Yanlış basış, kaçırmanın yaklaşık dört katı maliyetlidir. Her şeye basmak %50 verir. Art arda iki doğru süreyi kısaltır, hata gevşetir.')),
    h('p', L('Score = balanced accuracy: the average of the share of targets you pressed and the share of non-targets you held.', 'Puan = dengeli isabet: bastığın hedef oranı ile beklediğin hedef-dışı oranının ortalaması.')),
    h('div.tip', L('Read the cue every time. A red square is a target after COLOUR but not after SHAPE; that flip is where errors happen.', 'İpucunu her seferinde oku. Kırmızı kare RENK sonrası hedeftir ama ŞEKİL sonrası değildir. Hatalar bu dönüşte olur.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; let k = 0, deadline = 900, streak = 0; let rule = 'colour'; const st = { hit: 0, miss: 0, cr: 0, fa: 0 }; let cur = null;
    clear(stage); const hud = h('div.hud'); const cue = h('div', { style: { font: '700 28px var(--mono)', height: '44px', letterSpacing: '3px' } }); const box = h('div', { style: { height: '140px', display: 'grid', placeItems: 'center', cursor: 'pointer' }, onclick: () => press() }); const fb = h('div', { style: { height: '24px' } });
    stage.append(hud, h('div.center', { style: { marginTop: '30px' } }, cue, box, fb, btn(L('Fire (Space)', 'Ateş (Boşluk)'), () => press(), 'pri big')));
    const next = async () => {
      if (k >= cfg.n || api.timeUp) return end(); k++; clear(hud); hud.append(h('span', L('Stimulus ', 'Uyaran '), h('b', `${k}/${cfg.n}`)), h('span', L('Window ', 'Pencere '), h('b', deadline + 'ms')));
      if (k === 1 || R.chance(cfg.switching ? 0.8 : 0.4)) rule = R.chance(0.5) ? 'colour' : 'shape';
      clear(box); fb.textContent = ''; cue.textContent = rule === 'colour' ? L('COLOUR', 'RENK') : L('SHAPE', 'ŞEKİL'); cue.style.color = 'var(--acc)';
      await clock.wait(650);
      const target = R.chance(0.8); let shape, color;
      if (rule === 'colour') { color = target ? 'red' : R.pick(['blue', 'green', 'yellow']); shape = R.pick(SHAPES); } else { shape = target ? 'circle' : R.pick(SHAPES.slice(1)); color = R.pick(Object.keys(COLS)); }
      box.appendChild(shapeSvg(shape, COLS[color], 110)); cur = { target, done: false };
      const id = clock.after(deadline, () => { if (cur.done) return; cur.done = true; resolve(false); }); cur.id = id;
    };
    const press = () => { if (!cur || cur.done) return; cur.done = true; clock.cancel(cur.id); resolve(true); };
    const resolve = (pressed) => { const t = cur.target; let ok;
      if (t && pressed) { st.hit++; ok = true; } else if (t && !pressed) { st.miss++; ok = false; } else if (!t && !pressed) { st.cr++; ok = true; } else { st.fa++; ok = false; }
      if (ok) { streak++; if (streak >= 2) { deadline = Math.max(280, deadline - 40); streak = 0; } } else { streak = 0; deadline = Math.min(1400, deadline + 70); }
      fb.innerHTML = ''; fb.appendChild(ok ? h('span.good', pressed ? L('Hit', 'İsabet') : L('Held', 'Tutuldu')) : h('span.bad', pressed ? L('Should have held', 'Beklemeliydin') : L('Missed', 'Kaçırdın')));
      cur = null; clock.after(ok ? 350 : 800, next); };
    clock.key((e) => { if (e.key === ' ') { e.preventDefault(); press(); } });
    const end = () => { const hr = st.hit / Math.max(1, st.hit + st.miss), crr = st.cr / Math.max(1, st.cr + st.fa);
      api.finish({ score: Math.round(50 * (hr + crr)), summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Hits', 'İsabet'), `${st.hit}/${st.hit + st.miss}`, 'g'), stat(L('Held', 'Tutulan'), `${st.cr}/${st.cr + st.fa}`, 'g'), stat(L('Wrong presses', 'Yanlış basış'), String(st.fa), 'r'), stat(L('Final window', 'Son pencere'), deadline + 'ms', 'a')) }); };
    next();
  },
};

// ======================= SIGNAL ODDS =======================
const SYMS = ['◆', '●', '▲', '■'];
export const signalOdds = {
  id: 'signal-odds', mod: 'cognitive', icon: '☼',
  name: ['Signal Odds', 'Sinyal Olasılıkları'],
  blurb: ['Forecast Sun or Rain from symbols that each point to one outcome with fixed odds; scored on the forecast, not the luck.', 'Her biri sabit olasılıkla bir sonuca işaret eden sembollerden Güneş ya da Yağmur tahmin et. Puan şansa değil tahmine göre.'],
  scoreLabel: ['Optimal forecasts (%)', 'Doğru yöndeki tahmin (%)'], scoreDp: 0,
  settings: [{ k: 'n', l: ['Forecasts (max)', 'Tahmin (en çok)'], t: 'num', min: 20, max: 400, def: 200 }],
  howto: () => h('div',
    h('p', L('Each trial shows one, two or three of four symbols; forecast Sun or Rain. Each symbol points to one outcome with a fixed probability (e.g. 80% or 60%), and you learn which from feedback alone. Symbol meanings are re-drawn every session.', 'Her denemede dört sembolden bir, iki ya da üçü görünür. Güneş ya da Yağmur tahmin et. Her sembol sabit bir olasılıkla bir sonuca işaret eder (ör. %80 ya da %60). Hangisi olduğunu sadece geri bildirimden öğrenirsin. Anlamlar her oturumda yeniden çekilir.')),
    h('p', L('The weather is random: a strong combination still brings the other outcome sometimes. Your score is the share of trials where you picked the more likely outcome.', 'Hava rastgeledir: güçlü bir kombinasyon bile bazen diğer sonucu getirir. Puanın, daha olası sonucu seçtiğin denemelerin oranıdır.')),
    h('div.tip', L('Avoid win-stay / lose-shift: one wrong forecast says almost nothing. Keep a tally per symbol and combine them: two symbols pointing the same way make the outcome more likely than either alone.', 'Kazanınca-kal / kaybedince-değiştir yapma: tek yanlış tahmin neredeyse hiçbir şey söylemez. Her sembol için sayım tut ve birleştir: aynı yönü gösteren iki sembol, tek başına her birinden daha güçlüdür.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; const probs = R.shuffle([0.8, 0.6, 0.4, 0.2]); // P(sun | symbol present)
    const lo = (p) => Math.log(p / (1 - p)); let k = 0, opt = 0, right = 0, answered = 0;
    const next = () => {
      if (k >= cfg.n || api.timeUp) return end(); k++;
      const m = R.int(1, 3); const set = R.sample([0, 1, 2, 3], m).sort();
      const pSun = 1 / (1 + Math.exp(-set.reduce((a, i) => a + lo(probs[i]), 0))); const sun = R.f() < pSun;
      clear(stage); stage.appendChild(h('div.hud', h('span', L('Forecast ', 'Tahmin '), h('b', `${k}/${cfg.n}`)), h('span', L('Block ', 'Blok '), h('b', k <= cfg.n / 2 ? '1' : '2'))));
      stage.appendChild(h('div.row', { style: { justifyContent: 'center', gap: '14px', margin: '40px 0 20px' } }, [0, 1, 2, 3].map((i) => h('div', { style: { width: '74px', height: '74px', border: '1px solid var(--bd2)', borderRadius: '8px', display: 'grid', placeItems: 'center', font: '40px var(--mono)', color: set.includes(i) ? ['var(--acc)', 'var(--cy)', 'var(--pur)', 'var(--grn)'][i] : 'transparent' } }, SYMS[i]))));
      const fb = h('div.center', { style: { minHeight: '30px' } });
      const pick = (s) => { if (fb.dataset.d) return; fb.dataset.d = 1; answered++; const best = pSun >= 0.5; if ((s === 'sun') === best) opt++; if ((s === 'sun') === sun) right++;
        fb.appendChild(h('div', { style: { fontSize: '22px' } }, sun ? L('☀ Sun', '☀ Güneş') : L('☂ Rain', '☂ Yağmur'), ' ', (s === 'sun') === sun ? h('span.good', '✓') : h('span.bad', '✗'))); clock.after(900, next); };
      stage.appendChild(h('div.row', { style: { justifyContent: 'center' } }, btn(L('☀ Sun (S)', '☀ Güneş (S)'), () => pick('sun'), 'big'), btn(L('☂ Rain (R)', '☂ Yağmur (R)'), () => pick('rain'), 'big')));
      stage.appendChild(fb);
      clock.key((e) => { const x = e.key.toLowerCase(); if (x === 's' || x === 'g' || e.key === 'ArrowLeft') pick('sun'); else if (x === 'r' || x === 'y' || e.key === 'ArrowRight') pick('rain'); });
    };
    const end = () => api.finish({ score: Math.round(100 * opt / Math.max(1, answered)), summary: h('div', h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Outcomes called right', 'Doğru bilinen sonuç'), Math.round(100 * right / Math.max(1, answered)) + '%')),
      h('div.center', { style: { marginTop: '8px' } }, h('div.dimc', L('The hidden rules this session (P(Sun) when the symbol appears):', 'Bu oturumun gizli kuralları (sembol varken P(Güneş)):')), h('div.row', [0, 1, 2, 3].map((i) => h('span.chip', `${SYMS[i]} ${Math.round(probs[i] * 100)}%`))))) });
    next();
  },
};

// ======================= BOX SEARCH =======================
export const boxSearch = {
  id: 'box-search', mod: 'cognitive', icon: '▣',
  name: ['Box Search', 'Kutu Arama'],
  blurb: ['Find a token in every box without opening a box that already gave one, or one you just looked in.', 'Daha önce jeton vermiş ya da az önce baktığın kutuyu açmadan her kutuda bir jeton bul.'],
  scoreLabel: ['Errors (lower is better)', 'Hata (düşük iyi)'], scoreDp: 0, lowerBetter: true,
  settings: [{ k: 'sizes', l: ['Rounds', 'Turlar'], t: 'seg', o: [{ v: 'short', l: ['3, 4 boxes', '3, 4 kutu'] }, { v: 'full', l: ['3,3,4,4,6,6,8,8', '3,3,4,4,6,6,8,8'] }, { v: 'big', l: ['6, 8, 10, 12', '6, 8, 10, 12'] }], def: 'full' }],
  howto: () => h('div',
    h('p', L('A token is hidden in one of the boxes. Open boxes until you find it; the next token is hidden in a box that has not held one yet. The round ends when every box has given a token.', 'Kutulardan birinde jeton saklı. Bulana kadar kutu aç. Sonraki jeton henüz jeton vermemiş bir kutuya saklanır. Her kutu birer jeton verince tur biter.')),
    h('ul', h('li', h('b', L('Between-search error: ', 'Aramalar arası hata: ')), L('opening a box that already gave you a token this round (a token is never hidden there again).', 'bu tur zaten jeton vermiş bir kutuyu açmak (oraya bir daha jeton saklanmaz).')),
      h('li', h('b', L('Within-search error: ', 'Arama içi hata: ')), L('reopening an empty box while looking for the current token.', 'mevcut jetonu ararken boş bir kutuyu tekrar açmak.'))),
    h('div.tip', L('Use a fixed search path (e.g. left to right, top to bottom) and remember the token boxes as a shape. Boxes do not move, so let the path do the memory work.', 'Sabit bir arama yolu kullan (ör. soldan sağa, yukarıdan aşağı) ve jeton veren kutuları bir şekil olarak hatırla. Kutular yer değiştirmez, hafıza işini yol yapsın.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; const plan = { short: [3, 4], full: [3, 3, 4, 4, 6, 6, 8, 8], big: [6, 8, 10, 12] }[cfg.sizes]; let ri = 0, between = 0, within = 0;
    const round = () => {
      if (ri >= plan.length || api.timeUp) return end(); const n = plan[ri++];
      const pos = []; while (pos.length < n) { const p = [R.int(6, 86), R.int(8, 80)]; if (pos.every((q) => Math.abs(q[0] - p[0]) > 13 || Math.abs(q[1] - p[1]) > 15)) pos.push(p); }
      const given = new Set(); let opened = new Set(); let tok = R.pick([...Array(n).keys()]);
      clear(stage); const hud = h('div.hud'); const drawHud = () => { clear(hud); hud.append(h('span', L('Round ', 'Tur '), h('b', `${ri}/${plan.length}`)), h('span', L('Tokens ', 'Jeton '), h('b', `${given.size}/${n}`)), h('span.sp'), h('span', L('Errors ', 'Hata '), h('b', String(between + within)))); };
      drawHud(); stage.appendChild(hud);
      const tray = h('div.row', { style: { justifyContent: 'center', minHeight: '30px' } });
      const field = h('div', { style: { position: 'relative', height: 'min(60vh,420px)', background: 'var(--bg2)', border: '1px solid var(--bd)', borderRadius: '8px' } });
      const boxes = pos.map((p, i) => { const b = h('div', { style: { position: 'absolute', left: p[0] + '%', top: p[1] + '%', width: '52px', height: '52px', background: 'var(--pn2)', border: '2px solid var(--bd2)', borderRadius: '6px', cursor: 'pointer', display: 'grid', placeItems: 'center', fontSize: '22px' } }); b.onclick = () => open(i); field.appendChild(b); return b; });
      stage.append(tray, field);
      let lock = false;
      const open = (i) => { if (lock) return;
        if (given.has(i)) { between++; flash(boxes[i], 'bad'); drawHud(); return; }
        if (opened.has(i)) { within++; flash(boxes[i], 'bad'); drawHud(); return; }
        opened.add(i);
        if (i === tok) { given.add(i); lock = true; boxes[i].textContent = '◉'; boxes[i].style.color = 'var(--acc)'; tray.appendChild(h('span', { style: { color: 'var(--acc)', fontSize: '20px' } }, '◉')); drawHud();
          clock.after(600, () => { boxes.forEach((b) => (b.textContent = '')); boxes.forEach((b) => (b.style.borderColor = 'var(--bd2)')); lock = false; opened = new Set();
            if (given.size === n) return clock.after(300, round); tok = R.pick([...Array(n).keys()].filter((j) => !given.has(j))); }); }
        else { boxes[i].style.borderColor = 'var(--dim)'; boxes[i].textContent = '·'; clock.after(350, () => { if (boxes[i].textContent === '·') boxes[i].textContent = ''; }); }
      };
    };
    const end = () => api.finish({ score: between + within, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Between-search errors', 'Aramalar arası hata'), String(between), 'r'), stat(L('Within-search errors', 'Arama içi hata'), String(within), 'r')) });
    round();
  },
};
