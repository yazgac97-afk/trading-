// Cognitive 3: Multitasking, Trust Game, Hidden Rules, Build the Pattern, Target Number, Pump, Skyline, Mystery Figure, Inductive Reasoning
import { L, LL, h, clear, R, fmt, money, num, timeBar, btn, numInput, table, flash, stat, kbd, seg } from '../core.js';
import { shapeSvg } from './cog1.js';

// ======================= MULTITASKING =======================
const FIRST = ['Ayla', 'Burak', 'Cem', 'Deniz', 'Ece', 'Emre', 'Ozan', 'Selin', 'Tolga', 'Zeynep', 'Alex', 'Maya', 'Noah', 'Ivy', 'Leo'];
const ROLES = [['Trader', 'Trader'], ['Quant', 'Quant'], ['Risk manager', 'Risk yöneticisi'], ['Sales', 'Satış'], ['Compliance', 'Uyum'], ['Developer', 'Yazılımcı'], ['Analyst', 'Analist'], ['Ops', 'Operasyon']];
const OFFICES = ['London', 'Istanbul', 'New York', 'Amsterdam', 'Chicago', 'Hong Kong', 'Sydney', 'Zurich'];
const EVENTS2 = [['Risk meeting', 'Risk toplantısı'], ['Client call', 'Müşteri görüşmesi'], ['Desk lunch', 'Masa yemeği'], ['Earnings release', 'Bilanço açıklaması'], ['Training', 'Eğitim'], ['Strategy review', 'Strateji değerlendirmesi'], ['Auction', 'İhale'], ['Fed minutes', 'Fed tutanakları']];
const DAYS = [['Mon', 'Pzt'], ['Tue', 'Sal'], ['Wed', 'Çar'], ['Thu', 'Per'], ['Fri', 'Cum']];
const ODD = [[['apple', 'pear', 'plum', 'chair'], 'chair'], [['red', 'blue', 'green', 'table'], 'table'], [['bond', 'swap', 'future', 'banana'], 'banana'], [['dog', 'cat', 'horse', 'piano'], 'piano'], [['euro', 'yen', 'lira', 'river'], 'river'], [['oak', 'pine', 'birch', 'cloud'], 'cloud'], [['delta', 'gamma', 'vega', 'tomato'], 'tomato'], [['Paris', 'Rome', 'Oslo', 'violin'], 'violin']];
export const multitasking = {
  id: 'multitasking', mod: 'cognitive', icon: '⧈',
  name: ['Multitasking', 'Çoklu Görev'],
  blurb: ['Two tasks at once: find the pairs in each list of numbers while you answer questions that need a lookup in a contact list or a schedule.', 'Aynı anda iki görev: sayı listelerindeki çiftleri bul, bir yandan rehber ya da takvime bakarak soruları cevapla.'],
  scoreLabel: ['Points', 'Puan'], scoreDp: 0,
  settings: [{ k: 'min', l: ['Duration', 'Süre'], t: 'num', min: 2, max: 10, def: 4, unit: ['min', 'dk'] }, { k: 'speak', l: ['Speak the questions aloud', 'Soruları sesli oku'], t: 'bool', def: false }, { k: 'gap', l: ['Seconds between questions', 'Sorular arası saniye'], t: 'num', min: 8, max: 60, def: 18 }],
  howto: () => h('div',
    h('p', h('b', L('Task 1, number lists: ', 'Görev 1, sayı listeleri: ')), L('10 rows of five four-digit numbers. A row holds no pair, one pair or two pairs of equal numbers: click both copies of every pair. Watch for numbers that differ by a single digit. Press Next list when done. Each list starts at 12 points; each missed pair −2, each click on a number with no copy −2; a perfect list earns +3 (max 15).', 'beşer dört haneli sayıdan 10 satır. Bir satırda çift yok, bir çift ya da iki çift eşit sayı olabilir: her çiftin iki kopyasını da tıkla. Tek rakamı farklı sayılara dikkat. Bitince Sonraki liste\'ye bas. Her liste 12 puanla başlar. Kaçan her çift −2, kopyası olmayan sayıya her tık −2. Kusursuz liste +3 (maks 15).')),
    h('p', h('b', L('Task 2, questions: ', 'Görev 2, sorular: ')), L('a question appears (optionally spoken) and stays open for 12 seconds: a person\'s role or office (open Contacts), what is on at a day and time (open Schedule), a sum, or the word that does not belong. Answer on the button grid. Right +1, wrong or no answer −1; only your first click counts.', 'bir soru çıkar (istersen sesli) ve 12 saniye açık kalır: bir kişinin rolü ya da ofisi (Rehber\'i aç), bir gün ve saatte ne var (Takvim\'i aç), bir toplam ya da gruba uymayan kelime. Düğme ızgarasından cevapla. Doğru +1, yanlış ya da cevapsız −1. Sadece ilk tık sayılır.')),
    h('div.tip', L('Keep scanning numbers row by row; when a question appears, answer it before returning. The lookup panels cover the list, so close them immediately.', 'Sayıları satır satır taramaya devam et. Soru çıkınca önce onu cevapla. Arama panelleri listeyi kapatır, hemen kapat.'))),
  run(stage, cfg, api) {
    const clock = api.clock; const people = R.sample(FIRST, 8).map((n) => ({ n, role: R.pick(ROLES), off: R.pick(OFFICES) }));
    const sched = []; for (const d of DAYS) for (const t of ['09:00', '11:00', '14:00', '16:00']) if (R.chance(0.55)) sched.push({ d, t, e: R.pick(EVENTS2) });
    let listPts = 0, qPts = 0, lists = 0, qN = 0, qRight = 0;
    clear(stage); const tb = timeBar(clock); const hud = h('div.hud'); const drawHud = () => { clear(hud); hud.append(h('span', L('Lists ', 'Liste '), h('b', String(lists))), h('span', L('List pts ', 'Liste puanı '), h('b', String(listPts))), h('span', L('Question pts ', 'Soru puanı '), h('b', String(qPts)))); }; drawHud();
    const qbar = h('div.panel', { style: { minHeight: '44px', margin: '8px 0', borderColor: 'var(--acc)' } }); const listBox = h('div'); const answers = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '5px', marginTop: '8px' } });
    const overlay = h('div', { style: { display: 'none', position: 'absolute', inset: '60px 10px auto 10px', zIndex: 5, maxHeight: '70%', overflow: 'auto' } });
    const openPanel = (which) => { clear(overlay); overlay.style.display = 'block'; overlay.appendChild(h('div.panel', { style: { boxShadow: '0 6px 30px rgba(0,0,0,.5)' } }, h('div.row.sb', h('b', which === 'c' ? L('Contacts', 'Rehber') : L('Schedule', 'Takvim')), btn('✕', () => (overlay.style.display = 'none'), 'sm')),
      which === 'c' ? table([L('Name', 'Ad'), L('Role', 'Rol'), L('Office', 'Ofis')], people.map((p) => [p.n, LL(p.role), p.off])) : table([L('Day', 'Gün'), L('Time', 'Saat'), L('Event', 'Etkinlik')], sched.map((s) => [LL(s.d), s.t, LL(s.e)])))); };
    stage.append(hud, tb.el, qbar, h('div.row', btn(L('Contacts', 'Rehber'), () => openPanel('c'), 'sm'), btn(L('Schedule', 'Takvim'), () => openPanel('s'), 'sm'), h('span.sp')), listBox, answers, overlay);
    // ---- answer buttons pool
    let pool = []; const refreshPool = () => { pool = R.shuffle([...new Set([...people.map((p) => LL(p.role)), ...R.sample(OFFICES, 4), ...R.sample(sched, 3).map((s) => LL(s.e))])]).slice(0, 12); };
    let curQ = null;
    const drawAnswers = () => { clear(answers); let opts = pool.slice(); if (curQ && !opts.includes(curQ.a)) opts[R.int(0, opts.length - 1)] = curQ.a; if (curQ && curQ.extra) opts = R.shuffle([...curQ.extra, ...opts.filter((o) => !curQ.extra.includes(o))]).slice(0, 15); else opts = opts.concat(R.sample(['17', '23', '41', '58', '64', '72', '89', '95'], 15 - opts.length));
      opts.slice(0, 15).forEach((o) => answers.appendChild(btn(o, () => answer(o), 'sm'))); };
    const ask = () => {
      const t = R.int(0, 4); let q, a, extra = null;
      if (t === 0) { const p = R.pick(people); q = L(`What is ${p.n}'s role?`, `${p.n} hangi rolde?`); a = LL(p.role); }
      else if (t === 1) { const p = R.pick(people); q = L(`Which office is ${p.n} in?`, `${p.n} hangi ofiste?`); a = p.off; extra = R.shuffle([...new Set([p.off, ...OFFICES])]).slice(0, 8); if (!extra.includes(a)) extra[0] = a; }
      else if (t === 2 && sched.length) { const s = R.pick(sched); q = L(`What is on ${s.d[0]} at ${s.t}?`, `${s.d[1]} ${s.t}'de ne var?`); a = LL(s.e); extra = [...new Set([a, ...EVENTS2.map(LL)])]; }
      else if (t === 3) { const x = R.int(12, 89), y = R.int(11, 79); q = `${x} + ${y} = ?`; a = String(x + y); extra = R.shuffle([...new Set([a, String(x + y + 10), String(x + y - 1), String(x + y + 1), String(x + y - 10)])]); }
      else { const [ws, odd] = R.pick(ODD); const sh = R.shuffle(ws); q = L(`Which word does not belong: ${sh.join(', ')}?`, `Hangi kelime gruba uymuyor: ${sh.join(', ')}?`); a = odd; extra = sh; }
      curQ = { q, a, extra, open: true }; qN++; drawAnswers(); clear(qbar); const qt = timeBar(clock); qbar.append(h('div', { style: { fontSize: '15px' } }, q), qt.el);
      if (cfg.speak && window.speechSynthesis) { try { const u = new SpeechSynthesisUtterance(q.replace(/\?$/, '')); u.lang = L('en-GB', 'tr-TR'); speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} }
      qt.start(12, () => { if (curQ && curQ.open) { curQ.open = false; qPts--; clear(qbar); qbar.append(h('span.bad', L(`Too late: ${curQ.a}`, `Geç kaldın: ${curQ.a}`))); drawHud(); } });
      curQ.qt = qt; clock.after(cfg.gap * 1000, ask);
    };
    const answer = (o) => { if (!curQ || !curQ.open) { qPts--; drawHud(); return; } curQ.open = false; curQ.qt.stop(); const ok = o === curQ.a; if (ok) { qPts++; qRight++; } else qPts--; clear(qbar); qbar.append(ok ? h('span.good', L('Right', 'Doğru')) : h('span.bad', L(`Wrong: ${curQ.a}`, `Yanlış: ${curQ.a}`))); drawHud(); };
    // ---- number lists
    let curList = null;
    const makeList = () => {
      const rows = []; for (let r = 0; r < 10; r++) { const np = R.pick([0, 1, 1, 2]); const nums = []; const used = new Set(); const rnd = () => { let x; do x = R.int(1000, 9999); while (used.has(x)); used.add(x); return x; };
        for (let p = 0; p < np; p++) { const x = rnd(); nums.push(x, x); } while (nums.length < 5) { if (R.chance(0.45) && nums.length) { const b = String(R.pick(nums)); const i = R.int(0, 3); let d; do d = String(R.int(0, 9)); while (d === b[i] || (i === 0 && d === '0')); const x = +(b.slice(0, i) + d + b.slice(i + 1)); if (!used.has(x)) { used.add(x); nums.push(x); continue; } } nums.push(rnd()); }
        rows.push(R.shuffle(nums).map((v) => ({ v, sel: false, found: false }))); }
      return { rows, wrong: 0 };
    };
    const scoreList = (l) => { let missed = 0; for (const row of l.rows) { const cnt = {}; row.forEach((c) => (cnt[c.v] = (cnt[c.v] || 0) + 1)); const pairs = Object.values(cnt).filter((x) => x === 2).length; const found = row.filter((c) => c.found).length / 2; missed += pairs - found; } let p = 12 - 2 * missed - 2 * l.wrong; if (!missed && !l.wrong) p += 3; return p; };
    const drawList = () => { clear(listBox); const l = curList;
      const tbl = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '4px', maxWidth: '520px', margin: '6px auto' } });
      l.rows.forEach((row, ri) => row.forEach((c) => tbl.appendChild(h('div.opt', { style: { padding: '5px', fontSize: '14px', background: c.found ? 'rgba(47,191,113,.2)' : c.sel ? 'rgba(242,169,59,.25)' : '' }, onclick: () => click(ri, c) }, String(c.v)))));
      listBox.append(tbl, h('div.center', btn(L('Next list ▶', 'Sonraki liste ▶'), () => { listPts += scoreList(curList); lists++; drawHud(); curList = makeList(); drawList(); }, 'pri sm'))); };
    const click = (ri, c) => { if (c.found) return; const row = curList.rows[ri]; const other = row.find((x) => x !== c && x.sel);
      if (!other) { if (!row.some((x) => x !== c && x.v === c.v)) { curList.wrong++; flash(listBox, 'bad'); return; } c.sel = !c.sel; }
      else if (other.v === c.v) { other.sel = false; other.found = c.found = true; } else { other.sel = false; c.sel = true; if (!row.some((x) => x !== c && x.v === c.v)) { c.sel = false; curList.wrong++; } }
      drawList(); };
    refreshPool(); drawAnswers(); curList = makeList(); drawList(); clock.every(165000, refreshPool); clock.after(4000, ask);
    tb.start(cfg.min * 60, () => { listPts += scoreList(curList); lists++; try { speechSynthesis.cancel(); } catch {}
      api.finish({ score: listPts + qPts, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Lists', 'Liste'), String(lists)), stat(L('List points', 'Liste puanı'), String(listPts), 'a'), stat(L('Questions right', 'Doğru soru'), `${qRight}/${qN}`, 'g'), stat(L('Question points', 'Soru puanı'), String(qPts))) }); });
  },
};

// ======================= TRUST GAME =======================
const RIVALS = [
  { id: 'tft', n: ['Mirror (tit-for-tat)', 'Ayna (kısasa kısas)'], f: (my, op) => (my.length ? my[my.length - 1] : 'H') },
  { id: 'grudge', n: ['Grudger', 'Kinci'], f: (my) => (my.includes('L') ? 'L' : 'H') },
  { id: 'alwaysL', n: ['Always Low', 'Hep Düşük'], f: () => 'L' },
  { id: 'random', n: ['Coin flipper', 'Yazı-turacı'], f: () => (R.chance(0.5) ? 'H' : 'L') },
  { id: 'tf2t', n: ['Patient (tit-for-two-tats)', 'Sabırlı (iki kısasa bir kısas)'], f: (my) => (my.length >= 2 && my.slice(-2).every((x) => x === 'L') ? 'L' : 'H') },
  { id: 'pavlov', n: ['Pavlov (win-stay, lose-shift)', 'Pavlov (kazanınca kal, kaybedince değiş)'], f: (my, op) => { if (!op.length) return 'H'; return my[my.length - 1] === op[op.length - 1] ? 'H' : 'L'; } },
  { id: 'gtft', n: ['Generous mirror', 'Cömert ayna'], f: (my) => (my.length && my[my.length - 1] === 'L' && R.chance(0.7) ? 'L' : 'H') },
  { id: 'exploit', n: ['Prober', 'Yoklayıcı'], f: (my, op) => { if (op.length === 1) return 'L'; if (my.length >= 2 && my[1] === 'H' && my.slice(-1)[0] === 'H' && op.length > 2) return R.chance(0.3) ? 'L' : 'H'; return my.length ? my[my.length - 1] : 'H'; } },
];
const PAY = { HH: [5, 5], HL: [0, 10], LH: [10, 0], LL: [2, 2] };
export const trustGame = {
  id: 'trust-game', mod: 'cognitive', icon: '◎',
  name: ['Trust Game', 'Güven Oyunu'],
  blurb: ['A game of cooperation: you and a rival seller price High or Low each round. Trust pays, betrayal pays more once, and the rival remembers.', 'İş birliği oyunu: sen ve rakip satıcı her tur Yüksek ya da Düşük fiyat verirsiniz. Güven kazandırır, ihanet bir kez daha çok kazandırır ve rakip unutmaz.'],
  scoreLabel: ['Points (vs always-High pair)', 'Puan (hep-Yüksek çifte göre)'], scoreDp: 0,
  settings: [{ k: 'matches', l: ['Matches (different rivals, max)', 'Maç (farklı rakipler, en çok)'], t: 'num', min: 1, max: 8, def: 8 }],
  howto: () => h('div', h('p', L('You and a rival seller each set a price every round without seeing the other\'s choice. Both High: 5 each. You Low while they stay High: you 10, they 0 (and the other way round). Both Low: 2 each. A match lasts about a dozen rounds; the exact length is hidden so the last round is not special.', 'Sen ve rakip satıcı her tur birbirinizin seçimini görmeden fiyat verirsiniz. İkiniz de Yüksek: 5\'er. Onlar Yüksek kalırken sen Düşük: sen 10, onlar 0 (tersi de geçerli). İkiniz de Düşük: 2\'şer. Bir maç yaklaşık bir düzine tur sürer. Kesin uzunluk gizlidir, son tur özel değildir.')),
    h('p', L('Each match is against a different rival style. The result compares your total with two sellers who always price High (5 per round) and shows your style: how you open, whether you hit back, whether you forgive, and whether you defect when trusted.', 'Her maç farklı bir rakip tarzına karşıdır. Sonuç toplamını hep Yüksek fiyat veren iki satıcıyla (tur başı 5) karşılaştırır ve tarzını gösterir: nasıl açtığın, karşılık verip vermediğin, affedip affetmediğin ve güvenildiğinde ihanet edip etmediğin.')),
    h('div.tip', L('Robust play against unknown rivals: open High, answer a Low with a Low once, then return to High when they do. Probe early only if you can afford a grudge for the rest of the match.', 'Bilinmeyen rakiplere karşı sağlam oyun: Yüksek aç, bir Düşük\'e bir kez Düşük ile karşılık ver, onlar dönünce Yüksek\'e dön. Erken yoklama sadece maçın geri kalanında kin tutulmasını kaldırabiliyorsan.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; const rivals = R.sample(RIVALS, cfg.matches); let mi = 0, total = 0, base = 0; const log = []; const style = { open: 0, defectAfterHH: [0, 0], forgive: [0, 0], lastLow: 0 };
    const match = () => {
      if (mi >= rivals.length || api.timeUp) return end(); const rv = rivals[mi++]; const len = R.int(10, 14); const my = [], op = []; let mine = 0, theirs = 0;
      const turn = () => {
        clear(stage); stage.append(h('div.hud', h('span', L('Match ', 'Maç '), h('b', `${mi}/${rivals.length}`)), h('span', L('Round ', 'Tur '), h('b', String(my.length + 1))), h('span.sp'), h('span', L('You ', 'Sen '), h('b', String(mine))), h('span', L('Rival ', 'Rakip '), h('b', String(theirs)))));
        stage.append(h('div', { style: { overflowX: 'auto', margin: '10px 0' } }, h('div.row', { style: { flexWrap: 'nowrap', gap: '4px' } }, my.map((m, i) => h('div.panel', { style: { margin: 0, padding: '4px 6px', textAlign: 'center', minWidth: '44px' } }, h('div.mono' + (m === 'H' ? '.good' : '.bad'), m), h('div.mono' + (op[i] === 'H' ? '.good' : '.bad'), op[i]))))));
        stage.append(h('div.center', { style: { marginTop: '30px' } }, h('div.dimc', L('Your price this round', 'Bu turki fiyatın')), h('div.row', btn(L('High (H)', 'Yüksek (H)'), () => play('H'), 'buy big'), btn(L('Low (L)', 'Düşük (L)'), () => play('L'), 'sell big')),
          h('div.note', L('Payoffs: H/H 5·5 · L/H 10·0 · H/L 0·10 · L/L 2·2', 'Ödemeler: Y/Y 5·5 · D/Y 10·0 · Y/D 0·10 · D/D 2·2'))));
        clock.key((e) => { const k = e.key.toLowerCase(); if (k === 'h' || k === 'y') play('H'); else if (k === 'l' || k === 'd') play('L'); });
      };
      const play = (m) => { const o = rv.f(my, op); const r = my.length;
        if (r === 0 && m === 'H') style.open++;
        if (r > 0 && my[r - 1] === 'H' && op[r - 1] === 'H') { style.defectAfterHH[1]++; if (m === 'L') style.defectAfterHH[0]++; }
        if (r > 1 && op[r - 2] === 'L' && op[r - 1] === 'H') { style.forgive[1]++; if (m === 'H') style.forgive[0]++; }
        my.push(m); op.push(o); const [a, b] = PAY[m + o]; mine += a; theirs += b; log.push({ match: mi, round: my.length, m, o, a, b });
        if (my.length >= len) { if (m === 'L') style.lastLow++; total += mine; base += 5 * len; return summary(); } turn(); };
      const summary = () => { clear(stage); stage.append(h('div.center', { style: { marginTop: '20px' } }, h('div', L('You faced: ', 'Rakibin: '), h('b.warn', LL(rv.n))), h('div', L(`You ${mine} · rival ${theirs} · always-High pair ${5 * len}`, `Sen ${mine} · rakip ${theirs} · hep-Yüksek çift ${5 * len}`)),
        h('div.row', { style: { flexWrap: 'wrap', gap: '3px', justifyContent: 'center' } }, my.map((m, i) => h('span.badge', `${m}${op[i]}`))), btn(L('Next match', 'Sonraki maç'), match, 'pri'))); };
      turn();
    };
    const pc = (a) => (a[1] ? Math.round(100 * a[0] / a[1]) + '%' : '–');
    const end = () => api.finish({ score: total, scoreText: `${total} / ${base}`, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Opened High', 'Yüksek açılış'), `${style.open}/${rivals.length}`), stat(L('Low after mutual High', 'Karşılıklı Yüksek sonrası Düşük'), pc(style.defectAfterHH)), stat(L('Forgave a returning rival', 'Dönen rakibi affetme'), pc(style.forgive)), stat(L('Last round Low', 'Son tur Düşük'), `${style.lastLow}/${rivals.length}`)) });
    match();
  },
};

// ======================= HIDDEN RULES =======================
function makeRule(type) {
  const g = R.int(8, 14) + (type === 'gamble' ? 10 : 0);
  if (type === 'steady') return { type, f: (k) => g };
  if (type === 'growing') { const a = R.int(3, 8), s = R.int(2, 5); return { type, f: (k) => a + s * k }; }
  if (type === 'fading') { const a = R.int(28, 42), s = R.int(3, 6); return { type, f: (k) => Math.max(0, a - s * k) }; }
  if (type === 'alt') { const a = R.int(22, 32), l = R.int(8, 14); return { type, f: (k) => (k % 2 === 0 ? a : -l) }; }
  if (type === 'third') { const a = R.int(10, 16), l = R.int(5, 10); return { type, f: (k) => (k % 3 === 2 ? -l : a) }; }
  const at = R.int(2, 4); return { type, f: (k) => (k === at || (k > at && (k - at) % 4 === 0) ? 'reset' : g), reset: at };
}
const RULE_NAMES = { steady: ['Steady', 'Sabit'], growing: ['Growing', 'Artan'], fading: ['Fading', 'Azalan'], alt: ['Alternating', 'Dönüşümlü'], third: ['Every third', 'Her üçüncü'], gamble: ['Gamble', 'Kumar'] };
const RULE_DESC = { steady: ['The same gain every click.', 'Her tıkta aynı kazanç.'], growing: ['Each click gives more than the one before.', 'Her tık bir öncekinden fazla verir.'], fading: ['Each click gives less than the one before, down to nothing.', 'Her tık bir öncekinden az verir, sıfıra kadar.'], alt: ['A gain, then a loss, then a gain, in turn.', 'Sırayla kazanç, kayıp, kazanç.'], third: ['A gain on most clicks, but every third click loses.', 'Çoğu tıkta kazanç, ama her üçüncü tık kaybettirir.'], gamble: ['A big gain, but some clicks reset the energy to 0.', 'Büyük kazanç, ama bazı tıklar enerjiyi 0\'a sıfırlar.'] };
export const hiddenRules = {
  id: 'hidden-rules', mod: 'cognitive', icon: '⚙',
  name: ['Hidden Rules', 'Gizli Kurallar'],
  blurb: ['A rule-discovery game: four generators change an energy meter by rules you cannot see. Reach the target in as few clicks as you can, then name each rule.', 'Kural keşfi oyunu: dört jeneratör enerji göstergesini göremediğin kurallarla değiştirir. Hedefe en az tıkla ulaş, sonra her kuralı adlandır.'],
  scoreLabel: ['Points (max 100 per round)', 'Puan (tur başı maks 100)'], scoreDp: 0,
  settings: [{ k: 'rounds', l: ['Rounds (max)', 'Tur (en çok)'], t: 'num', min: 1, max: 20, def: 12 }],
  howto: () => h('div', h('p', L('Each generator follows its own rule. Press them to find out how, and use the best ones to reach the target energy. Each generator\'s history of changes is shown under it. When the target is reached, name every rule from the list.', 'Her jeneratörün kendi kuralı var. Nasıl çalıştığını görmek için bas ve hedef enerjiye ulaşmak için en iyilerini kullan. Her jeneratörün değişim geçmişi altında görünür. Hedefe ulaşınca her kuralı listeden adlandır.')),
    h('ul', Object.keys(RULE_NAMES).map((k) => h('li', h('b', LL(RULE_NAMES[k])), ': ', LL(RULE_DESC[k])))),
    h('p', L('Each round scores up to 100: 60 for the rules you name right (15 each) and 40 for efficiency: fewest clicks that reach the target ÷ clicks you used. Not reaching the target gives no efficiency credit.', 'Her tur en fazla 100 puan: doğru adlandırdığın kurallar için 60 (her biri 15) ve verimlilik için 40: hedefe ulaşan en az tık ÷ senin kullandığın tık. Hedefe ulaşmazsan verimlilik puanı yok.')),
    h('div.tip', L('Spend two or three clicks per generator to identify it, then exploit: Growing gets better the more you use it; Fading and Gamble are best early; Alternating is worth it only in pairs.', 'Her jeneratöre iki üç tık harcayıp tanı, sonra kullan: Artan kullandıkça iyileşir. Azalan ve Kumar başta iyidir. Dönüşümlü sadece çift tıkta değer.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; let ri = 0, total = 0; const log = [];
    const round = () => {
      if (ri >= cfg.rounds || api.timeUp) return end(); ri++; const types = R.sample(Object.keys(RULE_NAMES), 4); const gens = types.map((t) => ({ ...makeRule(t), k: 0, hist: [] })); const target = R.int(15, 25) * 10;
      // fewest clicks (knowing rules), gamble only before its first reset
      const cum = (gn, c) => { let s = 0; for (let k = 0; k < c; k++) { const v = gn.f(k); if (v === 'reset') return -Infinity; s += v; } return s; };
      let best = 99; const MX = 14; for (let a = 0; a <= MX; a++) for (let b = 0; b <= MX; b++) for (let c = 0; c <= MX; c++) for (let d = 0; d <= MX; d++) { const n = a + b + c + d; if (n >= best) continue; if (cum(gens[0], a) + cum(gens[1], b) + cum(gens[2], c) + cum(gens[3], d) >= target) best = n; }
      let E = 0, clicks = 0, reached = false;
      clear(stage); const meter = h('div'); const grid = h('div.grid', { style: { gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', marginTop: '10px' } }); const bottom = h('div');
      const drawMeter = () => { clear(meter); meter.append(h('div.row.sb', h('span', L(`Reach ${target} energy in as few clicks as you can.`, `${target} enerjiye en az tıkla ulaş.`)), h('b.mono', `${E} / ${target}`)), h('div.timebar', h('div.tb-fill', { style: { width: Math.min(100, 100 * E / target) + '%', background: 'var(--grn)' } }), h('span.tb-txt', L(`clicks ${clicks}`, `tık ${clicks}`)))); };
      const drawGens = () => { clear(grid); gens.forEach((g, i) => grid.appendChild(h('div.panel', { style: { margin: 0 } }, h('div.row.sb', h('b', L('Generator ', 'Jeneratör ') + 'ABCD'[i]), btn(L('Press', 'Bas'), () => press(i), reached ? 'sm' : 'pri sm')), h('div.mono', { style: { fontSize: '12px', minHeight: '18px', wordBreak: 'break-word' } }, g.hist.map((x) => (x === 'reset' ? L('Reset to 0', '0\'a sıfırla') : (x >= 0 ? '+' : '') + x)).join('  '))))); };
      const press = (i) => { if (reached) return; const g = gens[i]; const v = g.f(g.k++); g.hist.push(v); clicks++; E = v === 'reset' ? 0 : E + v; if (E >= target) { reached = true; nameStep(); } drawMeter(); drawGens(); };
      stage.append(h('div.hud', h('span', L('Round ', 'Tur '), h('b', `${ri}/${cfg.rounds}`)), h('span.sp'), h('span', L('Total ', 'Toplam '), h('b', String(Math.round(total))))), meter, grid, bottom);
      bottom.append(h('div.center', { style: { marginTop: '10px' } }, h('div.note', L('Each generator follows its own rule. Press them to find out how, and use the best ones to reach the target.', 'Her jeneratör kendi kuralını izler. Nasıl çalıştığını görmek için bas, hedefe ulaşmak için en iyilerini kullan.')), btn(L('Give up and name rules', 'Pes et ve kuralları adlandır'), () => { reached = true; nameStep(true); }, 'sm')));
      const nameStep = (gaveUp) => { clear(bottom); const picks = [null, null, null, null];
        bottom.append(h('div.panel', h('div.panel-h', L('Target reached: name each generator\'s rule', 'Hedefe ulaşıldı: her jeneratörün kuralını adlandır')),
          ...gens.map((g, i) => h('div.f-row', h('span', L('Generator ', 'Jeneratör ') + 'ABCD'[i]), seg(Object.keys(RULE_NAMES).map((k) => ({ v: k, l: RULE_NAMES[k] })), null, (v) => (picks[i] = v)))),
          h('div.center', { style: { marginTop: '8px' } }, btn(L('Finish', 'Bitir'), () => { const right = picks.filter((p, i) => p === gens[i].type).length; const eff = !gaveUp && E >= target ? 40 * Math.min(1, best / clicks) : 0; const pts = right * 15 + eff; total += pts; log.push({ ri, right, clicks, best, pts });
            clear(bottom); bottom.append(h('div.center', h('div', L(`Rules right ${right}/4 · clicks ${clicks} (fewest ${best}) · ${fmt(pts, 0)} points`, `Doğru kural ${right}/4 · tık ${clicks} (en az ${best}) · ${fmt(pts, 0)} puan`)), h('div', gens.map((g, i) => h('span.chip', `${'ABCD'[i]}: ${LL(RULE_NAMES[g.type])}`))), btn(L('Next', 'Sonraki'), round, 'pri'))); }, 'pri')))); };
      drawMeter(); drawGens();
    };
    const end = () => api.finish({ score: Math.round(total), summary: table([L('Round', 'Tur'), L('Rules right', 'Doğru kural'), L('Clicks', 'Tık'), L('Fewest', 'En az'), L('Points', 'Puan')], log.map((x) => [String(x.ri), `${x.right}/4`, String(x.clicks), String(x.best), fmt(x.pts, 0)]), 'nums') });
    round();
  },
};

// ======================= BUILD THE PATTERN =======================
export const buildPattern = {
  id: 'build-pattern', mod: 'cognitive', icon: '⊞',
  name: ['Build the Pattern', 'Deseni Kur'],
  blurb: ['A non-verbal reasoning game: three frames follow a rule, and you build the fourth yourself by setting the count, shading and turn of its shapes.', 'Sözsüz akıl yürütme: üç kare bir kurala uyar, dördüncüyü şekillerin sayısını, dolgusunu ve dönüşünü ayarlayarak sen kurarsın.'],
  scoreLabel: ['Score (%)', 'Puan (%)'], scoreDp: 0,
  settings: [{ k: 'n', l: ['Items (max)', 'Soru (en çok)'], t: 'num', min: 3, max: 60, def: 40 }],
  howto: () => h('div', h('p', L('Work out what changes from one frame to the next (how many shapes, outline or filled, how far they are turned clockwise), then set the fourth frame.', 'Bir kareden diğerine neyin değiştiğini bul (kaç şekil, boş ya da dolu, saat yönünde ne kadar dönük), sonra dördüncü kareyi ayarla.')),
    h('p', L('Each item scores the share of its changing properties you built right; changing a property that should stay the same counts against you. A turn on a shape that looks the same turned (a circle or a square) is never marked wrong.', 'Her soru, değişen özelliklerden doğru kurduklarının oranıyla puanlanır. Sabit kalması gereken bir özelliği değiştirmek aleyhine sayılır. Döndüğünde aynı görünen şekillerdeki (daire, kare) dönüş asla yanlış sayılmaz.')),
    h('div.tip', L('Check one property at a time across all three frames: count first (write the differences: +1, +2, alternating…), then shading (constant or alternating), then turn (+90°, +180°).', 'Her seferinde tek özelliği üç karede kontrol et: önce sayı (farkları yaz: +1, +2, dönüşümlü…), sonra dolgu (sabit ya da dönüşümlü), sonra dönüş (+90°, +180°).'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; let k = 0, sum = 0; const log = [];
    const frame = (st, size = 96) => { const f = h('div.panel', { style: { margin: 0, width: size + 'px', height: size + 'px', display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: '2px', padding: '4px' } });
      for (let i = 0; i < st.c; i++) f.appendChild(shapeSvg(st.shape, 'var(--tx)', st.c > 4 ? 24 : 30, st.fill, st.rot)); return f; };
    const next = () => {
      if (k >= cfg.n || api.timeUp) return end(); k++;
      const shape = R.pick(['triangle', 'arrow', 'triangle', 'arrow', 'square', 'circle']); const sym = shape === 'square' || shape === 'circle';
      const props = R.sample(['c', 'fill', 'rot'], R.int(1, sym ? 2 : 3)).filter((p) => !(sym && p === 'rot')); if (!props.length) props.push('c');
      const c0 = R.int(1, 3), dc = R.pick([1, 1, 2, -1]); const altC = R.chance(0.25);
      const f0 = R.chance(0.5), r0 = R.pick([0, 90, 180, 270]), dr = R.pick([90, 180, 270]);
      const st = (i) => ({ shape, c: props.includes('c') ? (altC ? (i % 2 ? c0 + 2 : c0) : Math.max(1, c0 + (dc < 0 ? 3 : 0) + dc * i)) : c0, fill: props.includes('fill') ? (i % 2 ? !f0 : f0) : f0, rot: props.includes('rot') ? (r0 + dr * i) % 360 : r0 });
      const ans = st(3); if (ans.c > 6 || ans.c < 1) return (k--, next());
      let cur = { ...st(2) };
      clear(stage); stage.append(h('div.hud', h('span', L('Item ', 'Soru '), h('b', `${k}/${cfg.n}`)), h('span.sp'), h('span', L('Score ', 'Puan '), h('b', k > 1 ? Math.round(100 * sum / (k - 1)) + '%' : '–'))));
      const row = h('div.row', { style: { justifyContent: 'center', margin: '24px 0' } }); const mine = h('div'); const ctrls = h('div.col', { style: { alignItems: 'center' } });
      const draw = () => { clear(row); row.append(frame(st(0)), frame(st(1)), frame(st(2)), h('div', { style: { outline: '2px dashed var(--acc)', borderRadius: '6px' } }, frame(cur)));
        clear(ctrls); ctrls.append(h('div.row', h('span.dimc', L('Count', 'Sayı')), btn('−', () => { cur.c = Math.max(1, cur.c - 1); draw(); }, 'sm'), h('b.mono', String(cur.c)), btn('+', () => { cur.c = Math.min(6, cur.c + 1); draw(); }, 'sm')),
          h('div.row', h('span.dimc', L('Shading', 'Dolgu')), seg([{ v: false, l: ['Outline', 'Boş'] }, { v: true, l: ['Filled', 'Dolu'] }], cur.fill, (v) => { cur.fill = v; draw(); })),
          h('div.row', h('span.dimc', L('Turn', 'Dönüş')), seg([0, 90, 180, 270].map((v) => ({ v, l: [v + '°', v + '°'] })), cur.rot, (v) => { cur.rot = v; draw(); })),
          btn(L('Next pattern', 'Sonraki desen'), submit, 'pri')); };
      const submit = () => { let right = 0, bad = 0; const two = st(2);
        for (const p of ['c', 'fill', 'rot']) { const ok = p === 'rot' && sym ? true : cur[p] === ans[p]; if (props.includes(p)) { if (ok) right++; } else if (!ok && !(p === 'rot' && sym)) bad++; }
        const sc = Math.max(0, (right - bad) / props.length); sum += sc; log.push({ k, sc, props });
        clear(ctrls); ctrls.append(h('div', sc === 1 ? h('span.good', L('Correct', 'Doğru')) : h('span.bad', L(`${Math.round(sc * 100)}%: the answer is shown on the right`, `%${Math.round(sc * 100)}: doğru cevap sağda`))), h('div.row', frame(cur, 80), h('span', '→'), frame(ans, 80)), h('div.note', L('Changing: ', 'Değişen: ') + props.map((p) => ({ c: L('count', 'sayı'), fill: L('shading', 'dolgu'), rot: L('turn', 'dönüş') })[p]).join(', ')), btn(L('Next', 'Sonraki'), next, 'pri')); };
      stage.append(row, ctrls); draw();
    };
    const end = () => api.finish({ score: Math.round(100 * sum / Math.max(1, log.length)) });
    next();
  },
};

// ======================= TARGET NUMBER =======================
function solutions(nums, target) { // count distinct solution paths (unordered pairs)
  let count = 0; const ex = [];
  const rec = (arr, path) => { if (arr.length === 1) { if (arr[0].v === target) { count++; if (ex.length < 3) ex.push(path); } return; }
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) { const a = arr[i], b = arr[j]; const rest = arr.filter((_, k) => k !== i && k !== j);
      const outs = [[a.v + b.v, `${a.s}+${b.s}`], [a.v * b.v, `${a.s}×${b.s}`]];
      if (a.v !== b.v) outs.push(a.v > b.v ? [a.v - b.v, `${a.s}−${b.s}`] : [b.v - a.v, `${b.s}−${a.s}`]);
      if (b.v && a.v % b.v === 0) outs.push([a.v / b.v, `${a.s}÷${b.s}`]); if (a.v && b.v % a.v === 0 && a.v !== b.v) outs.push([b.v / a.v, `${b.s}÷${a.s}`]);
      for (const [v, s] of outs) if (v > 0) rec([...rest, { v, s: `(${s})` }], path); } };
  rec(nums.map((v) => ({ v, s: String(v) })), ''); return { count, ex: [] };
}
export function solveOne(nums, target) { let found = null; const rec = (arr) => { if (found) return; if (arr.length === 1) { if (arr[0].v === target) found = arr[0].s; return; }
  for (let i = 0; i < arr.length; i++) for (let j = 0; j < arr.length; j++) { if (i === j) continue; const a = arr[i], b = arr[j]; const rest = arr.filter((_, k) => k !== i && k !== j);
    const outs = [[a.v + b.v, '+'], [a.v * b.v, '×'], [a.v - b.v, '−']]; if (b.v && a.v % b.v === 0) outs.push([a.v / b.v, '÷']);
    for (const [v, o] of outs) if (v > 0) rec([...rest, { v, s: `(${a.s} ${o} ${b.s})` }]); } };
  rec(nums.map((v) => ({ v, s: String(v) }))); return found; }
export const targetNumber = {
  id: 'target-number', mod: 'cognitive', icon: '24',
  name: ['Target Number', 'Hedef Sayı'],
  blurb: ['Combine four numbers with + − × ÷ to reach a target, searching backward from the goal under a round clock.', 'Dört sayıyı + − × ÷ ile birleştirip hedefe ulaş, süre içinde hedeften geriye doğru ara.'],
  scoreLabel: ['Points', 'Puan'], scoreDp: 0,
  settings: [{ k: 'n', l: ['Puzzles', 'Bulmaca'], t: 'num', min: 3, max: 40, def: 10 }, { k: 'sec', l: ['Seconds each', 'Her biri için saniye'], t: 'num', min: 10, max: 180, def: 45 }, { k: 'big', l: ['Numbers up to', 'Sayılar en fazla'], t: 'seg', o: [{ v: 13, l: ['13', '13'] }, { v: 20, l: ['20', '20'] }, { v: 50, l: ['50', '50'] }], def: 13 }],
  howto: () => h('div', h('p', L('Four number tiles and a target. Pick a tile, an operator, another tile: the two tiles are replaced by their result, which is a tile itself. Keep going until one tile remains; all four numbers must be used. This gives full bracketing without bracket notation: 5+7 → 12, 10−8 → 2, 12×2 → 24 is (5+7)×(10−8).', 'Dört sayı kutusu ve bir hedef. Bir kutu, bir işlem, bir kutu daha seç: iki kutunun yerini sonuçları alır ve sonuç da bir kutudur. Tek kutu kalana kadar devam et. Dört sayının hepsi kullanılmalı. Bu, parantez yazmadan tam parantezleme sağlar: 5+7 → 12, 10−8 → 2, 12×2 → 24, yani (5+7)×(10−8).')),
    h('p', L('Division is allowed only when it divides evenly; results must stay positive. Every puzzle is verified solvable and puzzles get harder: from many solution paths down to nearly one. Solved +1, skip −1.', 'Bölme sadece tam bölünüyorsa serbest. Sonuçlar pozitif kalmalı. Her bulmacanın çözülebilir olduğu doğrulanır ve bulmacalar zorlaşır: çok çözüm yolundan neredeyse teke. Çözüm +1, geçme −1.')),
    h('div.tip', L('Search backward: factor the target (24 = 3×8 = 4×6 = 2×12) and ask which pair of tiles can make one factor while the other two make the other.', 'Geriye doğru ara: hedefi çarpanlarına ayır (24 = 3×8 = 4×6 = 2×12) ve hangi iki kutunun bir çarpanı, diğer ikisinin öbür çarpanı yapabileceğine bak.'))),
  run(stage, cfg, api) {
    const clock = api.clock; const puzzles = [];
    let guard = 0; while (puzzles.length < cfg.n * 3 && guard++ < 4000) { const nums = Array.from({ length: 4 }, () => R.int(1, cfg.big)); const t = R.chance(0.4) ? 24 : R.int(10, cfg.big <= 13 ? 99 : 200); const c = solutions(nums, t).count; if (c > 0) puzzles.push({ nums, t, c }); }
    puzzles.sort((a, b) => b.c - a.c); const chosen = []; for (let i = 0; i < cfg.n; i++) chosen.push(puzzles[Math.floor(i * puzzles.length / cfg.n)]);
    let k = 0, pts = 0, solved = 0; const log = [];
    const next = () => {
      if (k >= chosen.length) return end(); const P = chosen[k++]; let tiles = P.nums.map((v, i) => ({ v, id: i })); const hist = []; let selA = null, op = null; let done = false;
      clear(stage); const tb = timeBar(clock); stage.append(h('div.hud', h('span', L('Puzzle ', 'Bulmaca '), h('b', `${k}/${chosen.length}`)), h('span', L('Paths ', 'Yol '), h('b', String(P.c))), h('span.sp'), h('span', L('Points ', 'Puan '), h('b', String(pts)))), tb.el);
      const area = h('div.center', { style: { marginTop: '20px' } }); stage.appendChild(area);
      const draw = () => { clear(area); area.append(h('div.dimc', L('Reach the target', 'Hedefe ulaş')), h('div.res-score', String(P.t)),
        h('div.row', { style: { justifyContent: 'center' } }, tiles.map((t) => h('button.btn.big', { style: { minWidth: '64px', fontSize: '22px', background: selA === t ? 'var(--acc)' : '', color: selA === t ? '#111' : '' }, onclick: () => tap(t) }, String(t.v)))),
        h('div.row', ['+', '−', '×', '÷'].map((o) => h('button.btn', { style: { width: '50px', fontSize: '20px', outline: op === o ? '2px solid var(--acc)' : '' }, onclick: () => { if (selA) { op = o; draw(); } } }, o))),
        h('div.row', btn(L('↶ Undo', '↶ Geri al'), () => { if (hist.length) { tiles = hist.pop(); selA = null; op = null; draw(); } }, 'sm'), btn(L('Skip (−1)', 'Geç (−1)'), () => fin(false, true), 'sm')),
        h('div.note', L('Tile, operator, tile: the result becomes a new tile. Use all four numbers.', 'Kutu, işlem, kutu: sonuç yeni bir kutu olur. Dört sayıyı da kullan.'))); };
      const tap = (t) => { if (done) return; if (!selA || !op) { selA = selA === t ? null : t; op = null; draw(); return; } if (t === selA) return;
        const a = selA.v, b = t.v; let v = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : b && a % b === 0 ? a / b : NaN;
        if (!(v > 0) || !Number.isInteger(v)) { flash(area, 'bad'); selA = null; op = null; draw(); return; }
        hist.push(tiles); tiles = tiles.filter((x) => x !== selA && x !== t).concat([{ v, id: Math.random() }]); selA = null; op = null; draw();
        if (tiles.length === 1) { if (tiles[0].v === P.t) fin(true); else { flash(area, 'bad'); } } };
      const fin = (ok, skip) => { if (done) return; done = true; tb.stop(); if (ok) { pts++; solved++; } else if (skip) pts--; log.push({ P, ok });
        clear(area); area.append(ok ? h('div.good', L('Solved!', 'Çözüldü!')) : h('div.bad', L('Not solved. One way: ', 'Çözülmedi. Bir yol: ') + (solveOne(P.nums, P.t) || '')), btn(L('Next', 'Sonraki'), next, 'pri')); };
      clock.key((e) => { if (e.key === 'Backspace' && hist.length) { tiles = hist.pop(); draw(); } });
      draw(); tb.start(cfg.sec, () => fin(false, false));
    };
    const end = () => api.finish({ score: pts, summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Solved', 'Çözülen'), `${solved}/${chosen.length}`, 'g')) });
    next();
  },
};

// ======================= PUMP (BART) =======================
export const pump = {
  id: 'pump', mod: 'cognitive', icon: '◯',
  name: ['Pump', 'Pompa'],
  blurb: ['The balloon risk game: pump for money, cash in before the pop, and learn the distribution. Measures risk appetite and how you adjust after losses.', 'Balon risk oyunu: para için pompala, patlamadan nakde çevir ve dağılımı öğren. Risk iştahını ve kayıp sonrası uyumunu ölçer.'],
  scoreLabel: ['Banked ($)', 'Kasaya giren ($)'], scoreDp: 2,
  settings: [{ k: 'n', l: ['Balloons (max)', 'Balon (en çok)'], t: 'num', min: 5, max: 150, def: 100 }, { k: 'mode', l: ['Mode', 'Mod'], t: 'seg', o: [{ v: 'manual', l: ['Manual (10¢ a pump)', 'Manuel (pompa başı 10¢)'] }, { v: 'stakes', l: ['Stakes (varies per balloon)', 'Bahisli (balona göre değişir)'] }], def: 'manual' }],
  howto: () => h('div', h('p', L('Every pump adds money to the balloon\'s round balance. Cash in to bank it, or keep pumping and risk the pop that wipes the round. Each balloon\'s breakpoint is drawn fairly from 1 to 128 pumps, so the pop chance rises with every pump: 1 in 128 at the first pump, 1 in 2 by pump 127.', 'Her pompa balonun tur bakiyesine para ekler. Kasaya koymak için nakde çevir ya da pompalamaya devam et ve turu silen patlamayı riske at. Her balonun patlama noktası 1 ile 128 pompa arasından adil çekilir, her pompada patlama şansı artar: ilk pompada 128\'de 1, 127. pompada 2\'de 1.')),
    h('div.tip', L('With a uniform breakpoint on 1–128 and a fixed value per pump, the expected banked amount v·n·(1 − n/128) peaks at n = 64 pumps. Most people stop far earlier, and pump less right after a pop: watch both in your results.', '1–128 arası düzgün dağılmış patlama noktası ve pompa başı sabit değerle, beklenen kazanç v·n·(1 − n/128), n = 64 pompada zirve yapar. Çoğu kişi çok daha erken durur ve patlamadan hemen sonra daha az pompalar: ikisini de sonuçlarında izle.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; let b = 0, bank = 0; const log = [];
    const next = () => {
      if (b >= cfg.n || api.timeUp) return end(); b++; const bp = R.int(1, 128); const val = cfg.mode === 'stakes' ? R.pick([0.05, 0.1, 0.25]) : 0.1; let p = 0, popped = false;
      clear(stage); const hud = h('div.hud'); const ball = h('div', { style: { width: '60px', height: '72px', borderRadius: '50% 50% 48% 48%', background: 'var(--red)', margin: '0 auto', transition: 'all .08s' } }); const info = h('div.center');
      const draw = () => { clear(hud); hud.append(h('span', L('Balloon ', 'Balon '), h('b', `${b}/${cfg.n}`)), h('span', L('Per pump ', 'Pompa başı '), h('b', money(val, 2))), h('span.sp'), h('span', L('Banked ', 'Kasada '), h('b', money(bank, 2)))); const s = 60 + p * 2.2; ball.style.width = s + 'px'; ball.style.height = s * 1.18 + 'px';
        clear(info); info.append(h('div.res-score', { style: { fontSize: '28px' } }, money(p * val, 2)), h('div.note', L(`${p} pumps`, `${p} pompa`))); };
      const pumpIt = () => { if (popped) return; p++; if (p >= bp) { popped = true; ball.style.background = 'transparent'; ball.style.border = '2px dashed var(--red)'; log.push({ p, bp, popped: true, cash: 0 }); clear(info); info.append(h('div.bad', { style: { fontSize: '22px' } }, L('POP! Round lost.', 'PATLADI! Tur kaybedildi.'))); clock.after(900, next); return; } draw(); };
      const cash = () => { if (popped) return; popped = true; bank += p * val; log.push({ p, bp, popped: false, cash: p * val }); clear(info); info.append(h('div.good', L(`Banked ${money(p * val, 2)} (it would have popped at ${bp})`, `${money(p * val, 2)} kasaya girdi (${bp}. pompada patlayacaktı)`))); clock.after(900, next); };
      stage.append(hud, h('div', { style: { height: '320px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden' } }, ball), info, h('div.row', { style: { justifyContent: 'center', marginTop: '8px' } }, btn(L('Pump (Space)', 'Pompala (Boşluk)'), pumpIt, 'pri big'), btn(L('Cash in (Enter)', 'Nakde çevir (Enter)'), cash, 'buy big')));
      clock.key((e) => { if (e.key === ' ') { e.preventDefault(); pumpIt(); } else if (e.key === 'Enter') cash(); }); draw();
    };
    const end = () => { const unp = log.filter((x) => !x.popped); const adj = unp.length ? unp.reduce((a, x) => a + x.p, 0) / unp.length : 0; const after = (pop) => { const xs = []; for (let i = 1; i < log.length; i++) if (log[i - 1].popped === pop) xs.push(log[i].p); return xs.length ? xs.reduce((a, c) => a + c, 0) / xs.length : NaN; };
      api.finish({ score: Math.round(bank * 100) / 100, scoreText: money(bank, 2), summary: h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Pops', 'Patlama'), `${log.filter((x) => x.popped).length}/${log.length}`, 'r'), stat(L('Avg pumps (unpopped)', 'Ort. pompa (patlamayan)'), fmt(adj, 1), 'a'), stat(L('Pumps after a pop', 'Patlama sonrası pompa'), fmt(after(true), 1)), stat(L('Pumps after a cash-in', 'Nakit sonrası pompa'), fmt(after(false), 1)), stat(L('Risk-neutral optimum', 'Risk-nötr optimum'), '64')) }); };
    next();
  },
};

// ======================= SKYLINE (Tower of London) =======================
const sk = (s) => s.map((p) => p.join('')).join('|');
export const skyline = {
  id: 'skyline', mod: 'cognitive', icon: '▙',
  name: ['Skyline', 'Silüet'],
  blurb: ['A tower-rearrangement planning puzzle scored against a verified minimum move count, with no clock: pausing to plan before the first move is the skill.', 'Doğrulanmış minimum hamle sayısına göre puanlanan, süresiz bir kule düzenleme bulmacası: ilk hamleden önce durup plan yapmak asıl beceridir.'],
  scoreLabel: ['Efficiency (%)', 'Verimlilik (%)'], scoreDp: 0,
  settings: [{ k: 'n', l: ['Levels (max)', 'Seviye (en çok)'], t: 'num', min: 3, max: 40, def: 30 }, { k: 'mode', l: ['Mode', 'Mod'], t: 'seg', o: [{ v: 'capped', l: ['Capped (3 / 2 / 1)', 'Sınırlı (3 / 2 / 1)'] }, { v: 'open', l: ['Open', 'Açık'] }], def: 'capped' }, { k: 'blocks', l: ['Floors', 'Kat'], t: 'num', min: 3, max: 5, def: 3 }],
  howto: () => h('div', h('p', L('Recreate the target skyline by moving one floor at a time: click (or press 1–3) a tower to lift its top floor, then click a tower to place it. In Capped mode the towers hold at most 3, 2 and 1 floors.', 'Hedef silüeti her seferinde bir kat taşıyarak oluştur: bir kulenin en üst katını kaldırmak için tıkla (ya da 1–3), sonra yerleştirmek için bir kuleye tıkla. Sınırlı modda kuleler en fazla 3, 2 ve 1 kat alır.')),
    h('p', L('Each level scores minimum moves ÷ your moves. There is no clock. The time before your first move is recorded as planning time: planning the whole sequence first is the behaviour the test rewards.', 'Her seviye minimum hamle ÷ senin hamlen ile puanlanır. Süre yok. İlk hamleden önceki süre planlama süresi olarak kaydedilir: önce tüm diziyi planlamak, testin ödüllendirdiği davranıştır.')),
    h('div.tip', L('Work from the bottom of the target up: the bottom floor of each target tower must be placed first, so clear whatever sits on top of it.', 'Hedefe alttan yukarı çalış: her hedef kulenin alt katı önce yerleşmeli, üstündekileri temizle.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const clock = api.clock; const caps = cfg.mode === 'capped' ? [3, 2, 1] : [cfg.blocks, cfg.blocks, cfg.blocks]; const colors = ['var(--red)', 'var(--grn)', 'var(--blu)', 'var(--acc)', 'var(--pur)'].slice(0, cfg.blocks); const letters = 'RGBYP'.slice(0, cfg.blocks).split('');
    const moves = (s) => { const out = []; for (let i = 0; i < 3; i++) if (s[i].length) for (let j = 0; j < 3; j++) if (j !== i && s[j].length < caps[j]) { const t = s.map((p) => p.slice()); t[j].push(t[i].pop()); out.push(t); } return out; };
    const bfs = (start) => { const dist = new Map([[sk(start), 0]]); const q = [start]; const all = [start]; while (q.length) { const s = q.shift(); for (const t of moves(s)) { const kk = sk(t); if (!dist.has(kk)) { dist.set(kk, dist.get(sk(s)) + 1); q.push(t); all.push(t); } } } return { dist, all }; };
    const randState = () => { const s = [[], [], []]; for (const b of R.shuffle(letters)) { const opts = [0, 1, 2].filter((i) => s[i].length < caps[i]); s[R.pick(opts)].push(b); } return s; };
    let lv = 0, eff = 0, plans = []; const log = [];
    const next = () => {
      if (lv >= cfg.n || api.timeUp) return end(); lv++; const want = Math.min(2 + Math.floor(Math.min(lv, 10) * 5 / 10) + (cfg.blocks - 3), 8);
      let start, target, d; for (let t = 0; t < 200; t++) { start = randState(); const { dist, all } = bfs(start); const cands = all.filter((x) => dist.get(sk(x)) === want); if (cands.length) { target = R.pick(cands); d = want; break; } const mx = Math.max(...dist.values()); target = all.find((x) => dist.get(sk(x)) === mx); d = mx; }
      let cur = start.map((p) => p.slice()), held = null, used = 0; const t0 = performance.now(); let tFirst = null;
      clear(stage); const hud = h('div.hud'); const tgt = h('div'); const area = h('div'); const msg = h('div.center'); stage.append(hud, h('div.panel', h('div.panel-h', L('Target', 'Hedef')), tgt), h('div.note.center', L('Your towers: click or press 1–3 to lift, then again to place', 'Kulelerin: kaldırmak için tıkla ya da 1–3, yerleştirmek için tekrar')), area, msg, h('div.center', btn(L('Skip level', 'Seviyeyi geç'), () => finish(true), 'sm')));
      const towers = (s, small, onclick) => h('div.row', { style: { justifyContent: 'center', alignItems: 'flex-end', gap: small ? '16px' : '28px', minHeight: small ? '70px' : '150px' } }, s.map((p, i) => h('div', { style: { display: 'flex', flexDirection: 'column-reverse', alignItems: 'center', width: small ? '50px' : '96px', minHeight: (small ? 18 : 34) * caps[i] + 10 + 'px', borderBottom: '3px solid var(--bd2)', cursor: onclick ? 'pointer' : 'default', background: onclick && held && held.from === i ? 'rgba(242,169,59,.12)' : '' }, onclick: onclick ? () => onclick(i) : null },
        p.map((b) => h('div', { style: { width: small ? '40px' : '80px', height: small ? '14px' : '28px', background: colors[letters.indexOf(b)], borderRadius: '4px', margin: '2px 0' } })))));
      const draw = () => { clear(hud); hud.append(h('span', L('Level ', 'Seviye '), h('b', `${lv}/${cfg.n}`)), h('span', L('Moves ', 'Hamle '), h('b', String(used))), h('span', L('Minimum ', 'Minimum '), h('b', String(d)))); clear(tgt); tgt.append(towers(target, true)); clear(area);
        area.append(held ? h('div.center', h('div', { style: { width: '80px', height: '28px', background: colors[letters.indexOf(held.b)], borderRadius: '4px', margin: '6px auto' } })) : h('div', { style: { height: '40px' } }), towers(cur, false, click)); };
      const click = (i) => { if (!held) { if (!cur[i].length) return; if (tFirst == null) tFirst = performance.now() - t0; held = { b: cur[i].pop(), from: i }; } else { if (cur[i].length >= caps[i]) { flash(area, 'bad'); return; } cur[i].push(held.b); if (i !== held.from) used++; held = null; if (sk(cur) === sk(target)) return finish(false); } draw(); };
      const finish = (skip) => { const e = skip ? 0 : Math.min(1, d / used); eff += e; plans.push(tFirst || 0); log.push({ lv, d, used: skip ? '—' : used, e, plan: tFirst });
        clear(msg); msg.append(h('div', skip ? h('span.bad', L('Skipped', 'Geçildi')) : h('span.good', L(`Done in ${used} (minimum ${d})`, `${used} hamlede bitti (minimum ${d})`))), btn(L('Next', 'Sonraki'), next, 'pri')); };
      clock.key((e) => { if (/^[1-3]$/.test(e.key)) click(+e.key - 1); }); draw();
    };
    const end = () => api.finish({ score: Math.round(100 * eff / Math.max(1, log.length)), summary: table([L('Level', 'Seviye'), L('Minimum', 'Minimum'), L('Your moves', 'Hamlen'), L('Efficiency', 'Verimlilik'), L('Planning time', 'Planlama süresi')], log.map((x) => [String(x.lv), String(x.d), String(x.used), Math.round(100 * x.e) + '%', x.plan != null ? fmt(x.plan / 1000, 1) + 's' : '—']), 'nums') });
    next();
  },
};

// ======================= MYSTERY FIGURE =======================
const ATTRS = [
  { k: 'shape', n: ['Shape', 'Şekil'], v: [['Circle', 'Daire'], ['Square', 'Kare'], ['Triangle', 'Üçgen'], ['Diamond', 'Karo'], ['Star', 'Yıldız']] },
  { k: 'col', n: ['Colour', 'Renk'], v: [['Flame', 'Alev'], ['Blue', 'Mavi'], ['Green', 'Yeşil'], ['Violet', 'Mor'], ['Gold', 'Altın']] },
  { k: 'pat', n: ['Pattern', 'Desen'], v: [['Solid', 'Düz'], ['Striped', 'Çizgili'], ['Dotted', 'Noktalı'], ['Checked', 'Kareli']] },
  { k: 'size', n: ['Size', 'Boyut'], v: [['Small', 'Küçük'], ['Medium', 'Orta'], ['Large', 'Büyük']] },
  { k: 'border', n: ['Border', 'Kenar'], v: [['None', 'Yok'], ['Thin', 'İnce'], ['Thick', 'Kalın']] },
];
export const mysteryFigure = {
  id: 'mystery-figure', mod: 'cognitive', icon: '?',
  name: ['Mystery Figure', 'Gizemli Figür'],
  blurb: ['A hidden-figure deduction game with count-only feedback and no clock: only attempts score, and the results show your gap to information-efficient play.', 'Sadece sayı geri bildirimli, süresiz gizli figür çıkarım oyunu: sadece deneme sayısı puanlanır, sonuç bilgi açısından verimli oyuna olan farkını gösterir.'],
  scoreLabel: ['Guesses (lower is better)', 'Tahmin (düşük iyi)'], scoreDp: 0, lowerBetter: true,
  settings: [{ k: 'mode', l: ['Mode', 'Mod'], t: 'seg', o: [{ v: 'std', l: ['Standard', 'Standart'] }, { v: 'deep', l: ['Deep (more values)', 'Derin (daha çok değer)'] }], def: 'std' }, { k: 'rounds', l: ['Rounds (max)', 'Tur (en çok)'], t: 'num', min: 1, max: 10, def: 10 }],
  howto: () => h('div', h('p', L('A figure is hidden. Build a guess from its attributes and submit: the only feedback is HOW MANY attributes matched, never which. Every count eliminates part of the possibilities. Rounds grow from 2 to 5 attributes.', 'Bir figür gizli. Özelliklerinden bir tahmin kur ve gönder: tek geri bildirim KAÇ özelliğin tuttuğudur, hangileri olduğu asla söylenmez. Her sayı olasılıkların bir kısmını eler. Turlar 2\'den 5 özelliğe büyür.')),
    h('p', L('Time never scores: only attempts do. The result compares your guesses with a solver that always picks the guess minimising the worst-case number of remaining candidates.', 'Süre asla puanlanmaz, sadece deneme sayısı. Sonuç, tahminlerini her zaman en kötü durumda kalan aday sayısını en aza indiren bir çözücüyle karşılaştırır.')),
    h('div.tip', L('Change one attribute at a time from a known baseline: the count moving up or down by one tells you exactly about that attribute. Keep a written list of what is still possible.', 'Bilinen bir temelden her seferinde tek özellik değiştir: sayının bir artması ya da azalması tam o özellik hakkında bilgi verir. Hâlâ mümkün olanları bir listede tut.'))),
  run(stage, cfg, api) {
    api.onTimeUp = () => end(); // session timer (framework) ends the game at 0:00
    const plan = [2, 3, 3, 4, 5, 4, 5, 5, 5, 5].slice(0, cfg.rounds); let ri = 0, total = 0, solverTotal = 0; const log = [];
    const round = () => {
      if (ri >= plan.length || api.timeUp) return end(); const na = plan[ri++]; const attrs = ATTRS.slice(0, na).map((a) => ({ ...a, v: cfg.mode === 'deep' ? a.v : a.v.slice(0, Math.min(a.v.length, a.k === 'size' || a.k === 'border' ? 3 : 4)) }));
      const all = []; const rec = (i, acc) => { if (i === attrs.length) { all.push(acc); return; } for (let j = 0; j < attrs[i].v.length; j++) rec(i + 1, [...acc, j]); }; rec(0, []);
      const secret = R.pick(all); const match = (a, b) => a.reduce((s, x, i) => s + (x === b[i] ? 1 : 0), 0);
      // solver (minimax)
      let cand = all.slice(), sg = 0; while (true) { sg++; let best = null, bw = Infinity; for (const g of all) { const parts = {}; for (const c of cand) { const m = match(g, c); parts[m] = (parts[m] || 0) + 1; } const w = Math.max(...Object.values(parts)) - (cand.some((c) => c === g) ? 0.5 : 0); if (w < bw) { bw = w; best = g; } } const fb = match(best, secret); if (fb === na) break; cand = cand.filter((c) => match(best, c) === fb); if (sg > 30) break; }
      const guesses = []; let cur = attrs.map(() => null);
      const draw = () => { clear(stage); stage.append(h('div.hud', h('span', L('Round ', 'Tur '), h('b', `${ri}/${plan.length}`)), h('span', L('Attributes ', 'Özellik '), h('b', String(na))), h('span.sp'), h('span', L('Guesses ', 'Tahmin '), h('b', String(guesses.length)))));
        stage.append(h('div.row', { style: { alignItems: 'flex-start', gap: '14px', marginTop: '10px' } },
          h('div.panel', { style: { flex: '1 1 320px', margin: 0 } }, h('div.panel-h', L('Build your guess', 'Tahminini kur')), ...attrs.map((a, i) => h('div', h('div.dimc', { style: { fontSize: '12px', margin: '6px 0 3px' } }, LL(a.n)), seg(a.v.map((v, j) => ({ v: j, l: v })), cur[i], (x) => { cur[i] = x; }))),
            h('div.row', { style: { marginTop: '10px' } }, btn(L('Submit guess', 'Tahmini gönder'), submit, 'pri'), btn(L('Reveal', 'Göster'), () => done(true), 'sm')), h('div.note', L('Time never scores: only attempts do. Reason each guess out fully.', 'Süre puanlanmaz, sadece deneme sayısı. Her tahmini iyice düşün.'))),
          h('div.panel', { style: { flex: '1 1 260px', margin: 0, maxHeight: '420px', overflow: 'auto' } }, h('div.panel-h', L('Your guesses', 'Tahminlerin')), guesses.length ? guesses.map((g, i) => h('div.row.sb', { style: { padding: '3px 0', borderBottom: '1px solid var(--bd)' } }, h('span', `${i + 1}. ` + g.g.map((x, k) => LL(attrs[k].v[x])).join(' · ')), h('span.badge.a', `${g.m} / ${na}`))) : h('div.note', L('No guesses yet. Each entry shows how many attributes matched, never which.', 'Henüz tahmin yok. Her satır kaç özelliğin tuttuğunu gösterir, hangileri olduğunu değil.'))))); };
      const submit = () => { if (cur.some((x) => x == null)) { flash(stage, 'bad'); return; } const m = match(cur, secret); guesses.push({ g: cur.slice(), m }); if (m === na) return done(false); draw(); };
      const done = (rev) => { const n = rev ? guesses.length + 5 : guesses.length; total += n; solverTotal += sg; log.push({ ri, na, n, sg, rev }); clear(stage);
        stage.append(h('div.center', { style: { marginTop: '30px' } }, h('div', rev ? h('span.bad', L('Revealed (+5 penalty)', 'Gösterildi (+5 ceza)')) : h('span.good', L(`Found in ${guesses.length} guesses`, `${guesses.length} tahminde bulundu`))), h('div', L('Secret: ', 'Gizli: '), h('b', secret.map((x, k) => LL(attrs[k].v[x])).join(' · '))), h('div.dimc', L(`Information-efficient solver: ${sg} guesses`, `Bilgi-verimli çözücü: ${sg} tahmin`)), btn(L('Next round', 'Sonraki tur'), round, 'pri'))); };
      draw();
    };
    const end = () => api.finish({ score: total, summary: h('div', h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Solver total', 'Çözücü toplamı'), String(solverTotal), 'a'), stat(L('Gap', 'Fark'), fmt(total - solverTotal, 0, { plus: true }), total - solverTotal > 0 ? 'r' : 'g')),
      table([L('Round', 'Tur'), L('Attributes', 'Özellik'), L('You', 'Sen'), L('Solver', 'Çözücü')], log.map((x) => [String(x.ri), String(x.na), x.rev ? x.n + ' (rev)' : String(x.n), String(x.sg)]), 'nums')) });
    round();
  },
};

// ======================= INDUCTIVE REASONING =======================
function panelSvg(p, size = 92) {
  const ns = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', '0 0 90 90'); s.setAttribute('width', size); s.setAttribute('height', size);
  const r = document.createElementNS(ns, 'rect'); Object.entries({ x: 1, y: 1, width: 88, height: 88, rx: 4, fill: 'var(--pn2)', stroke: 'var(--bd2)' }).forEach(([k, v]) => r.setAttribute(k, v)); s.appendChild(r);
  // moving marker at one of 8 border positions
  const POS = [[15, 15], [45, 15], [75, 15], [75, 45], [75, 75], [45, 75], [15, 75], [15, 45]]; const [mx, my] = POS[((p.pos % 8) + 8) % 8];
  const m = document.createElementNS(ns, 'circle'); Object.entries({ cx: mx, cy: my, r: 6, fill: 'var(--acc)' }).forEach(([k, v]) => m.setAttribute(k, v)); s.appendChild(m);
  // central shape (rotated) with fill
  const g = shapeSvg(p.shape, 'var(--tx)', 40, p.fill, p.rot); g.setAttribute('x', 25); g.setAttribute('y', 25); s.appendChild(g);
  // dots count along bottom-inner row
  for (let i = 0; i < p.dots; i++) { const d = document.createElementNS(ns, 'circle'); Object.entries({ cx: 26 + (i % 5) * 9.5, cy: i < 5 ? 63 : 27 - 0, r: 2.8, fill: 'var(--blu)' }).forEach(([k, v]) => d.setAttribute(k, v)); if (i >= 5) d.setAttribute('cy', 22); s.appendChild(d); }
  return s;
}
export const inductive = {
  id: 'inductive', mod: 'cognitive', icon: '⋯',
  name: ['Inductive Reasoning Test', 'Tümevarımsal Akıl Yürütme Testi'],
  blurb: ['A timed test of series of abstract shapes: find the rules and pick the one of 4 panels that fits, against a clock on every question.', 'Soyut şekil serilerinden oluşan süreli test: kuralları bul ve 4 panelden uyanı seç, her soruda süre var.'],
  scoreLabel: ['Correct', 'Doğru'], scoreDp: 0,
  settings: [{ k: 'n', l: ['Questions', 'Soru'], t: 'num', min: 5, max: 40, def: 20 }, { k: 'sec', l: ['Seconds per question', 'Soru başı saniye'], t: 'num', min: 10, max: 120, def: 40 }],
  howto: () => h('div', h('p', L('Each question shows a series of panels. Several things can change from panel to panel: the orange marker moves around the border, the number of blue dots follows a sequence, the central shape turns, and its shading alternates. Find every rule and pick the panel that continues the series. Skipping and timeouts score nothing.', 'Her soru bir panel serisi gösterir. Panelden panele birkaç şey değişebilir: turuncu işaret kenar boyunca ilerler, mavi nokta sayısı bir diziyi izler, merkezdeki şekil döner ve dolgusu değişir. Tüm kuralları bul ve seriyi devam ettiren paneli seç. Geçme ve süre dolumu puan getirmez.')),
    h('div.tip', L('Track one element across the whole series before looking at the next. Eliminate options that break any rule; usually two options die on the first rule you check.', 'Bir sonrakine bakmadan önce tek öğeyi bütün seri boyunca takip et. Herhangi bir kuralı bozan seçenekleri ele; genelde ilk kontrol ettiğin kural iki seçeneği eler.'))),
  run(stage, cfg, api) {
    const clock = api.clock; let k = 0, c = 0; const log = [];
    const next = () => {
      if (k >= cfg.n || api.timeUp) return end(); k++;
      const shape = R.pick(['triangle', 'arrow', 'diamond', 'square']); const rules = R.sample(['pos', 'dots', 'rot', 'fill'], R.int(2, 3)); if (shape !== 'arrow' && shape !== 'triangle' && rules.includes('rot')) rules[rules.indexOf('rot')] = 'pos';
      const p0 = { pos: R.int(0, 7), dots: R.int(1, 3), rot: R.pick([0, 90, 180, 270]), fill: R.chance(0.5), shape };
      const dp = R.pick([1, 2, 3, -1]); const dotSeq = R.pick(['+1', '+2', 'alt']); const dr = R.pick([90, 180, 270]);
      const at = (i) => ({ shape, pos: rules.includes('pos') ? p0.pos + dp * i : p0.pos, dots: rules.includes('dots') ? (dotSeq === '+1' ? p0.dots + i : dotSeq === '+2' ? p0.dots + 2 * i : p0.dots + 3 * Math.ceil(i / 2) - Math.floor(i / 2)) : p0.dots, rot: rules.includes('rot') ? (p0.rot + dr * i) % 360 : p0.rot, fill: rules.includes('fill') ? (i % 2 ? !p0.fill : p0.fill) : p0.fill });
      const ans = at(4); if (ans.dots > 10) return (k--, next());
      const sig = (p) => `${((p.pos % 8) + 8) % 8}|${p.dots}|${p.rot}|${p.fill}`; const opts = [ans]; const seen = new Set([sig(ans)]);
      let g = 0; while (opts.length < 4 && g++ < 200) { const o = { ...ans }; const brk = R.pick(['pos', 'dots', 'rot', 'fill']); if (brk === 'pos') o.pos += R.pick([1, -1, 2, 4]); if (brk === 'dots') o.dots = Math.max(0, o.dots + R.pick([1, -1, 2])); if (brk === 'rot') o.rot = (o.rot + R.pick([90, 180, 270])) % 360; if (brk === 'fill') o.fill = !o.fill; if (!seen.has(sig(o))) { seen.add(sig(o)); opts.push(o); } }
      const order = R.shuffle([0, 1, 2, 3]); const t0 = performance.now();
      clear(stage); const tb = timeBar(clock); stage.append(h('div.hud', h('span', L('Question ', 'Soru '), h('b', `${k}/${cfg.n}`)), h('span.sp'), h('span', L('Correct ', 'Doğru '), h('b', String(c)))), tb.el);
      stage.append(h('div.center', { style: { marginTop: '14px' } }, h('div', L('Which panel continues the series?', 'Seriyi hangi panel devam ettirir?')), h('div.row', { style: { justifyContent: 'center' } }, [0, 1, 2, 3].map((i) => panelSvg(at(i))), h('div', { style: { width: '92px', height: '92px', border: '2px dashed var(--acc)', borderRadius: '6px', display: 'grid', placeItems: 'center', font: '700 28px var(--mono)' } }, '?'))));
      let done = false; const pick = (j) => { if (done) return; done = true; tb.stop(); const ok = j >= 0 && order[j] === 0; if (ok) c++; log.push({ k, ok, skip: j < 0, t: (performance.now() - t0) / 1000, rules }); [...row.children].forEach((b, i) => b.classList.add(order[i] === 0 ? 'right' : i === j ? 'wrong' : 'x'));
        const expl = rules.map((r) => ({ pos: L(`the marker moves ${Math.abs(dp)} step${Math.abs(dp) > 1 ? 's' : ''} ${dp > 0 ? 'clockwise' : 'anticlockwise'}`, `işaret ${Math.abs(dp)} adım ${dp > 0 ? 'saat yönünde' : 'saat yönünün tersine'} ilerler`), dots: dotSeq === 'alt' ? L('the dots go +3, −1 in turn', 'noktalar sırayla +3, −1') : L(`the dots go ${dotSeq} each time`, `noktalar her seferinde ${dotSeq}`), rot: L(`the shape turns ${dr}° clockwise`, `şekil saat yönünde ${dr}° döner`), fill: L('the shading alternates', 'dolgu dönüşümlü değişir') })[r]);
        stage.append(h('div.center', { style: { marginTop: '10px' } }, h('div.note', L('Worked solution: ', 'Çözüm: ') + expl.join('; ') + '.'), btn(L('Next', 'Sonraki'), next, 'pri'))); };
      const row = h('div.row', { style: { justifyContent: 'center', marginTop: '16px' } }, order.map((oi, j) => h('div.opt', { style: { padding: '4px' }, onclick: () => pick(j) }, panelSvg(opts[oi], 84), h('div.note', 'ABCD'[j]))));
      stage.append(row, h('div.center', { style: { marginTop: '6px' } }, btn(L('Skip', 'Geç'), () => pick(-1), 'sm')));
      clock.key((e) => { const m = 'abcd'.indexOf(e.key.toLowerCase()); if (m >= 0) pick(m); }); tb.start(cfg.sec, () => pick(-1));
    };
    const end = () => { const pctc = c / cfg.n; const grade = pctc >= 0.85 ? 'A' : pctc >= 0.7 ? 'B' : pctc >= 0.55 ? 'C' : pctc >= 0.4 ? 'D' : 'E';
      api.finish({ score: c, scoreText: `${c}/${cfg.n}`, grade: h('span.badge.a', L('Grade ', 'Not ') + grade), summary: table(['#', L('Result', 'Sonuç'), L('Time', 'Süre')], log.map((x) => [String(x.k), x.skip ? L('Skipped', 'Geçildi') : x.ok ? h('span.good', L('Right', 'Doğru')) : h('span.bad', L('Wrong', 'Yanlış')), fmt(x.t, 1) + 's'])) }); };
    next();
  },
};
