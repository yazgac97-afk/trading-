// Betting Board + Fermi Estimation Game
import { L, LL, h, clear, R, fmt, money, num, pct, timeBar, btn, numInput, table, flash, stat, choose, fact } from '../core.js';

// ---------- exact probability helpers ----------
const coinsAtLeast = (n, k) => { let s = 0; for (let i = k; i <= n; i++) s += choose(n, i); return s / 2 ** n; };
const DICE = (n) => { const out = []; const rec = (a) => { if (a.length === n) { out.push(a); return; } for (let f = 1; f <= 6; f++) rec([...a, f]); }; rec([]); return out; };
const D1 = DICE(1), D2 = DICE(2), D3 = DICE(3);
const dprob = (set, f) => set.filter(f).length / set.length;
const DECK = []; for (let s = 0; s < 4; s++) for (let v = 1; v <= 13; v++) DECK.push({ v, s }); // s: 0♠ 1♥ 2♦ 3♣
const PAIRS = []; for (let i = 0; i < 52; i++) for (let j = i + 1; j < 52; j++) PAIRS.push([DECK[i], DECK[j]]);
const cprob = (f) => PAIRS.filter(([a, b]) => f(a, b)).length / PAIRS.length;
const red = (c) => c.s === 1 || c.s === 2;
const VALE = '(ace 1, jack 11, queen 12, king 13)', VALT = '(as 1, vale 11, kız 12, papaz 13)';

function coinEvent() {
  const t = R.int(0, 5); const n = R.int(2, 6);
  if (t === 0) { const k = R.int(1, n); return { d: [`${n} coins show at least ${k} heads`, `${n} para en az ${k} tura gelir`], p: coinsAtLeast(n, k) }; }
  if (t === 1) { const k = R.int(0, n); return { d: [`${n} coins show exactly ${k} heads`, `${n} para tam ${k} tura gelir`], p: choose(n, k) / 2 ** n }; }
  if (t === 2) return { d: [`${n} coins all land the same way`, `${n} paranın hepsi aynı yüze gelir`], p: 2 / 2 ** n };
  if (t === 3) return { d: [`${n} coins all land heads`, `${n} paranın hepsi tura gelir`], p: 1 / 2 ** n };
  if (t === 4) { const m = R.pick([3, 5, 7]); return { d: [`${m} coins show more heads than tails`, `${m} parada tura sayısı yazıdan fazladır`], p: coinsAtLeast(m, (m + 1) / 2) }; }
  const k = R.int(1, 5); return { d: [`A coin is flipped until it lands heads. The first head comes on flip ${k}`, `Bir para tura gelene kadar atılır. İlk tura ${k}. atışta gelir`], p: 1 / 2 ** k };
}
function diceEvent() {
  const t = R.int(0, 9);
  if (t === 0) { const x = R.int(3, 11); return { d: [`Two dice sum to ${x} or less`, `İki zarın toplamı ${x} veya daha az`], p: dprob(D2, (a) => a[0] + a[1] <= x) }; }
  if (t === 1) { const x = R.int(4, 11); return { d: [`Two dice sum to ${x} or more`, `İki zarın toplamı ${x} veya daha fazla`], p: dprob(D2, (a) => a[0] + a[1] >= x) }; }
  if (t === 2) return { d: ['Two dice show a double', 'İki zar çift (aynı) gelir'], p: 1 / 6 };
  if (t === 3) { const n = R.int(1, 3); return { d: [`${n === 1 ? 'One die' : n + ' dice'} show no 6 at all`, `${n} zarın hiçbiri 6 gelmez`], p: (5 / 6) ** n }; }
  if (t === 4) return { d: ['Two dice show at least one 6, or sum to 7', 'İki zarda en az bir 6 olur ya da toplam 7 olur'], p: dprob(D2, (a) => a.includes(6) || a[0] + a[1] === 7) };
  if (t === 5) return { d: ['Three dice all show different numbers', 'Üç zarın hepsi farklı gelir'], p: dprob(D3, (a) => new Set(a).size === 3) };
  if (t === 6) { const n = R.int(2, 3); return { d: [`The product of ${n} dice is odd`, `${n} zarın çarpımı tektir`], p: 0.5 ** n }; }
  if (t === 7) { const x = R.int(2, 6); return { d: [`One die shows a ${x} or higher`, `Tek zar ${x} veya daha yüksek gelir`], p: (7 - x) / 6 }; }
  if (t === 8) { const x = R.int(2, 5); return { d: [`Two dice both show ${x} or higher`, `İki zarın ikisi de ${x} veya daha yüksek`], p: ((7 - x) / 6) ** 2 }; }
  const x = R.int(5, 12); return { d: [`Three dice sum to exactly ${x}`, `Üç zarın toplamı tam ${x}`], p: dprob(D3, (a) => a[0] + a[1] + a[2] === x) };
}
function cardEvent() {
  const t = R.int(0, 11);
  const mk = (en, tr, f) => ({ d: [`Two cards dealt from a full deck${en.replace('VAL', VALE)}`, `Tam desteden dağıtılan iki kart ${tr.replace('VAL', VALT)}`], p: cprob(f) });
  switch (t) {
    case 0: return mk(' are both red', 'ikisi de kırmızı', (a, b) => red(a) && red(b));
    case 1: return mk(' are both hearts', 'ikisi de kupa', (a, b) => a.s === 1 && b.s === 1);
    case 2: return mk(' are the same suit', 'aynı türden', (a, b) => a.s === b.s);
    case 3: return mk(' are a pair (same rank)', 'bir çift (aynı değer)', (a, b) => a.v === b.v);
    case 4: return mk(' include at least one ace', 'en az bir as içerir', (a, b) => a.v === 1 || b.v === 1);
    case 5: { const x = R.int(14, 22); return mk(` VAL sum to ${x} or more`, `VAL toplamı ${x} veya fazla`, (a, b) => a.v + b.v >= x); }
    case 6: { const x = R.int(6, 12); return mk(` VAL sum to ${x} or less`, `VAL toplamı ${x} veya az`, (a, b) => a.v + b.v <= x); }
    case 7: { const x = R.pick([30, 40, 50, 60, 80, 100]); return mk(` VAL have a product of ${x} or more`, `VAL çarpımı ${x} veya fazla`, (a, b) => a.v * b.v >= x); }
    case 8: return mk(` VAL have an odd product`, `VAL çarpımı tek`, (a, b) => (a.v * b.v) % 2 === 1);
    case 9: return mk(` VAL have an even sum`, `VAL toplamı çift`, (a, b) => (a.v + b.v) % 2 === 0);
    case 10: { const x = R.int(3, 7); return mk(` VAL both have a value of ${x} or less`, `VAL ikisinin de değeri ${x} veya az`, (a, b) => a.v <= x && b.v <= x); }
    default: return { d: ['One card from a full deck is a heart or a face card (or both)', 'Tam desteden bir kart kupa ya da resimli kart (veya ikisi)'], p: 22 / 52 };
  }
}
// Poisson-binomial: P(at least k of independent events)
function atLeastK(ps, k) { let dp = [1]; for (const p of ps) { const nd = Array(dp.length + 1).fill(0); dp.forEach((v, i) => { nd[i] += v * (1 - p); nd[i + 1] += v * p; }); dp = nd; } return dp.slice(k).reduce((a, b) => a + b, 0); }
// odds formatting
function oddsStr(d, f) {
  if (f === 'dec') return fmt(d, 2);
  if (f === 'us') return d >= 2 ? '+' + Math.round((d - 1) * 100) : '−' + Math.round(100 / (d - 1));
  return fmt(d - 1, 2) + ':1';
}

export const bettingBoard = {
  id: 'betting-board', mod: 'market', icon: '⚑',
  name: ['Betting Board Game', 'Bahis Tahtası Oyunu'],
  blurb: ['Find the arbitrage in a board of odds. Work out the fair price of each bet and stake the lines that are wrong.', 'Bir oran tahtasındaki arbitrajı bul. Her bahsin adil fiyatını hesapla ve yanlış fiyatlanan satırlara para koy.'],
  scoreLabel: ['Expected bankroll growth (%)', 'Beklenen kasa büyümesi (%)'], scoreDp: 1,
  presets: { easy: { boards: 3, time: 300, per: 3, fmtO: 'dec' }, medium: { boards: 5, time: 240, per: 4, fmtO: 'mix' }, hard: { boards: 8, time: 180, per: 5, fmtO: 'mix' } },
  settings: [
    { k: 'boards', l: ['Boards', 'Tahta'], t: 'num', min: 1, max: 12, def: 5 },
    { k: 'time', l: ['Time per board', 'Tahta başı süre'], t: 'num', min: 30, max: 900, def: 240, unit: ['s', 'sn'] },
    { k: 'per', l: ['Bets per column', 'Sütun başı bahis'], t: 'num', min: 2, max: 6, def: 4 },
    { k: 'fmtO', l: ['Odds format', 'Oran formatı'], t: 'seg', o: [{ v: 'dec', l: ['Decimal', 'Ondalık'] }, { v: 'us', l: ['American', 'Amerikan'] }, { v: 'ratio', l: ['Ratio to one', 'Bire oran'] }, { v: 'mix', l: ['Mixed', 'Karışık'] }], def: 'mix' },
  ],
  howto: () => h('div',
    h('p', L('Each round is a bookmaker\'s board: columns of bets on coins, dice and cards, plus bets on the board as a whole. Some prices are wrong. Find the ones wrong in your favour, size them, and submit before the clock runs out. You have a $1,000 bankroll carried from board to board.',
      'Her tur bir bahisçi tahtasıdır: para, zar ve kart bahis sütunları ve tahtanın tamamına dair bahisler. Bazı fiyatlar yanlıştır. Lehine yanlış olanları bul, boyutlandır ve süre bitmeden gönder. Tahtadan tahtaya taşınan 1.000$ kasan var.')),
    h('p', L('Every line is its own independent experiment. "The board as a whole" bets count how many of the column events happen.', 'Her satır kendi bağımsız deneyidir. "Tahtanın tamamı" bahisleri sütun olaylarından kaçının gerçekleştiğini sayar.')),
    h('h3', L('Reading the odds (all mean the same payout)', 'Oranları okumak (hepsi aynı ödemeyi anlatır)')),
    h('ul', h('li', L('Decimal 2.50: a $1 stake returns $2.50 including the stake. Break-even probability = 1/2.50 = 40%.', 'Ondalık 2.50: 1$ bahis, bahis dahil 2.50$ döner. Başabaş olasılık = 1/2.50 = %40.')),
      h('li', L('American +150: win $150 per $100 (= decimal 2.50). −200: stake $200 to win $100 (= decimal 1.50).', 'Amerikan +150: 100$ başına 150$ kazanç (= ondalık 2.50). −200: 100$ kazanmak için 200$ koy (= ondalık 1.50).')),
      h('li', L('Ratio 1.5:1: profit per $1 staked (= decimal 2.50).', 'Oran 1.5:1: 1$ başına kâr (= ondalık 2.50).'))),
    h('div.math', L('edge per $1 = p × decimal − 1', '1$ başına kenar = p × ondalık − 1')),
    h('p', L('Score = expected log growth of the bankroll from your stakes (in %), summed over boards: sizing counts as much as spotting the edge. Kelly for one bet: f* = edge / (decimal − 1).', 'Puan = bahislerinin kasada yarattığı beklenen log büyüme (%), tahtalar boyunca toplanır: boyutlandırma, kenarı bulmak kadar önemlidir. Tek bahis için Kelly: f* = kenar / (ondalık − 1).')),
    h('div.tip', L('Fast fair odds: coins → count C(n,k)/2ⁿ; two dice → count of 36; two cards → count of 1326 pairs (e.g. same suit = 12/51, pair = 3/51, both red = 25/102).', 'Hızlı adil oran: paralar → C(n,k)/2ⁿ say; iki zar → 36\'da kaç; iki kart → 1326 çiftte kaç (aynı tür = 12/51, çift = 3/51, ikisi kırmızı = 25/102).')),
  ),
  run(stage, cfg, api) {
    const clock = api.clock; let bank = 1000; let board = 0; let totalG = 0; const log = [];
    const next = () => {
      board++; if (board > cfg.boards) return end();
      const cols = [['Coins', 'Paralar', coinEvent, '◎'], ['Dice', 'Zarlar', diceEvent, '⚄'], ['Cards', 'Kartlar', cardEvent, '♥']].map(([en, tr, gen, ic]) => {
        const seen = new Set(); const arr = [];
        while (arr.length < cfg.per) { const e = gen(); const key = e.d[0]; if (seen.has(key) || e.p <= 0.03 || e.p >= 0.95) continue; seen.add(key); arr.push(e); }
        return { n: [en, tr], ic, lines: arr };
      });
      const flat = cols.flatMap((c, ci) => c.lines.map((l) => ({ ...l, col: ci }))); flat.forEach((x, k) => (x.idx = k));
      // board-as-whole bets
      const cardPs = cols[2].lines.map((x) => x.p), allPs = flat.map((x) => x.p);
      const bopts = [
        () => { const k = R.int(2, cfg.per - 1 || 1); return { d: [`At least ${k} of the ${cfg.per} cards events happen`, `${cfg.per} kart olayından en az ${k} tanesi gerçekleşir`], p: atLeastK(cardPs, k), f: (o) => o.filter((x, i) => flat[i].col === 2 && x).length >= k }; },
        () => { const ex = allPs.reduce((a, b) => a + b, 0); const k = Math.max(1, Math.round(ex + R.int(-1, 2))); return { d: [`At least ${k} of the ${flat.length} events above happen`, `Yukarıdaki ${flat.length} olaydan en az ${k} tanesi gerçekleşir`], p: atLeastK(allPs, k), f: (o) => o.filter(Boolean).length >= k }; },
        () => ({ d: ['Every dice event happens', 'Tüm zar olayları gerçekleşir'], p: cols[1].lines.reduce((a, x) => a * x.p, 1), f: (o) => o.every((x, i) => flat[i].col !== 1 || x) }),
        () => ({ d: ['No coins event happens', 'Hiçbir para olayı gerçekleşmez'], p: cols[0].lines.reduce((a, x) => a * (1 - x.p), 1), f: (o) => o.every((x, i) => flat[i].col !== 0 || !x) }),
      ];
      const boardBets = R.sample(bopts, 2).map((f) => f()).filter((b) => b.p > 0.01 && b.p < 0.95);
      const all = [...flat, ...boardBets.map((b) => ({ ...b, col: 3 }))];
      for (const x of all) { const good = R.chance(0.3); const e = good ? 0.06 + R.f() * 0.3 : -(0.03 + R.f() * 0.3); x.dec = Math.max(1.01, Math.round((1 / x.p) * (1 + e) * 100) / 100); x.edge = x.p * x.dec - 1; x.fmt = cfg.fmtO === 'mix' ? R.pick(['dec', 'us', 'ratio']) : cfg.fmtO; x.stake = 0; }
      clear(stage); const tb = timeBar(clock);
      const left = h('span.mono'); const upd = () => { const s = all.reduce((a, x) => a + x.stake, 0); left.textContent = L(`Staked $${fmt(s, 0)} of $${fmt(bank, 0)}`, `Yatırılan $${fmt(s, 0)} / $${fmt(bank, 0)}`); left.className = 'mono ' + (s > bank ? 'bad' : ''); };
      const lineEl = (x) => { const inp = numInput('$', null, { mode: 'numeric' }); inp.style.width = '74px'; inp.oninput = () => { const v = num(inp.value); x.stake = isFinite(v) && v > 0 ? v : 0; upd(); }; x.inp = inp;
        const row = h('div.panel', { style: { margin: '0 0 6px', padding: '7px 9px' } }, h('div', { style: { fontSize: '13px' } }, LL(x.d)), h('div.row.sb', h('span.mono', L('pays ', 'öder '), h('b', oddsStr(x.dec, x.fmt))), inp)); x.row = row; return row; };
      stage.appendChild(h('div.hud', h('span', L('Board ', 'Tahta '), h('b', `${board}/${cfg.boards}`)), h('span', L('Bankroll ', 'Kasa '), h('b', money(bank))), h('span', L('Growth so far ', 'Şimdiye kadar büyüme '), h('b', fmt(totalG * 100, 1, { plus: true }) + '%')), h('span.sp'), left));
      stage.appendChild(tb.el);
      stage.appendChild(h('div.grid', { style: { marginTop: '10px', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' } }, cols.map((c, ci) => h('div', h('div.panel-h', c.ic + ' ' + LL(c.n)), all.filter((x) => x.col === ci).map(lineEl)))));
      stage.appendChild(h('div.panel-h', { style: { marginTop: '8px' } }, L('The board as a whole', 'Tahtanın tamamı')));
      stage.appendChild(h('div.grid', { style: { gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' } }, all.filter((x) => x.col === 3).map(lineEl)));
      let done = false;
      const submit = () => {
        if (done) return; const s = all.reduce((a, x) => a + x.stake, 0); if (s > bank) { toastBad(); return; } done = true; tb.stop();
        // expected log growth via enumeration over the 3*per column outcomes
        const n = flat.length; let EG = 0; const staked = all.filter((x) => x.stake > 0);
        if (staked.length) {
          for (let m = 0; m < 1 << n; m++) {
            let pr = 1; const o = []; for (let i = 0; i < n; i++) { const b = (m >> i) & 1; o.push(!!b); pr *= b ? flat[i].p : 1 - flat[i].p; }
            if (pr < 1e-12) continue; let W = bank - s;
            for (const x of staked) { const won = x.col === 3 ? x.f(o) : o[x.idx]; if (won) W += x.stake * x.dec; }
            EG += pr * Math.log(Math.max(W, 1e-9) / bank);
          }
        }
        // realised
        const o = flat.map((x) => R.f() < x.p); let W = bank - s;
        for (const x of all) { x.won = x.col === 3 ? x.f(o) : o[x.idx]; if (x.stake > 0 && x.won) W += x.stake * x.dec; }
        const kellyRef = all.filter((x) => x.edge > 0).reduce((a, x) => { const f = x.edge / (x.dec - 1); return a + x.p * Math.log(1 + f * (x.dec - 1)) + (1 - x.p) * Math.log(1 - f); }, 0);
        log.push({ board, EG, kellyRef, before: bank, after: W, found: all.filter((x) => x.edge > 0 && x.stake > 0).length, good: all.filter((x) => x.edge > 0).length, bad: all.filter((x) => x.edge <= 0 && x.stake > 0).length });
        totalG += EG; bank = W;
        for (const x of all) { x.row.appendChild(h('div', { style: { fontSize: '12px', marginTop: '3px' } }, h('span.mono', `${L('fair', 'adil')} ${oddsStr(1 / x.p, x.fmt)} · `), h('span' + (x.edge > 0 ? '.good' : '.bad'), (x.edge > 0 ? L('Above fair: ', 'Adilin üstünde: ') : L('Below fair: ', 'Adilin altında: ')) + fmt(x.edge * 100, 0, { plus: true }) + L('% a dollar', '% dolar başı')), ' ', x.won ? h('span.good', '✓') : h('span.dimc', '✗'), x.stake > 0 ? h('span' + (x.won ? '.good' : '.bad'), ` ${x.won ? '+' + money(x.stake * (x.dec - 1)) : '−' + money(x.stake)}`) : null)); x.inp.disabled = true; }
        sb.replaceWith(h('div.center', { style: { marginTop: '10px' } }, h('div', L(`Expected log growth this board: ${fmt(EG * 100, 2, { plus: true })}% (independent-Kelly reference ≈ ${fmt(kellyRef * 100, 2, { plus: true })}%). Bankroll ${money(W)}.`, `Bu tahtada beklenen log büyüme: %${fmt(EG * 100, 2, { plus: true })} (bağımsız Kelly referansı ≈ %${fmt(kellyRef * 100, 2, { plus: true })}). Kasa ${money(W)}.`)), btn(L('Next board', 'Sonraki tahta'), next, 'pri')));
      };
      const toastBad = () => { left.classList.add('bad'); flash(left, 'bad'); };
      const sb = h('div.center', { style: { marginTop: '10px' } }, btn(L('Submit stakes', 'Bahisleri gönder'), submit, 'pri big'));
      stage.appendChild(sb); upd();
      tb.start(cfg.time, () => { const s = all.reduce((a, x) => a + x.stake, 0); if (s > bank) all.forEach((x) => (x.stake = 0)); submit(); });
    };
    const end = () => api.finish({ score: Math.round(totalG * 1000) / 10,
      summary: h('div', h('div.row', { style: { justifyContent: 'center', gap: '20px' } }, stat(L('Final bankroll', 'Son kasa'), money(bank), 'a')),
        table([L('Board', 'Tahta'), L('+EV found', '+BD bulunan'), L('−EV staked', '−BD bahis'), L('E[log growth]', 'E[log büyüme]'), L('Kelly ref.', 'Kelly ref.'), L('Bankroll', 'Kasa')],
          log.map((x) => [String(x.board), `${x.found}/${x.good}`, String(x.bad), fmt(x.EG * 100, 2, { plus: true }) + '%', fmt(x.kellyRef * 100, 2, { plus: true }) + '%', money(x.after)]), 'nums')) });
    next();
  },
};

// ======================= FERMI ESTIMATION (confidence intervals) =======================
// Reference facts (stable, well-known values)
const FACTS = [
  ['Height of Mount Everest', 'Everest Dağı\'nın yüksekliği', 'm', 8849], ['Average distance from the Earth to the Moon', 'Dünya ile Ay arasındaki ortalama uzaklık', 'km', 384400],
  ['Average distance from the Earth to the Sun', 'Dünya ile Güneş arasındaki ortalama uzaklık', 'km', 1.496e8], ['Speed of light in vacuum', 'Işığın boşluktaki hızı', 'km/s', 299792],
  ['Speed of sound in air at 20 °C', '20 °C havada sesin hızı', 'm/s', 343], ['Bones in the adult human body', 'Yetişkin insan vücudundaki kemik sayısı', ['bones', 'kemik'], 206],
  ['Mean diameter of the Earth', 'Dünya\'nın ortalama çapı', 'km', 12742], ['Seconds in a 365-day year', '365 günlük bir yıldaki saniye', 's', 31536000],
  ['Minutes in a week', 'Bir haftadaki dakika', 'min', 10080], ['Keys on a standard piano', 'Standart bir piyanodaki tuş', ['keys', 'tuş'], 88],
  ['Length of a marathon', 'Maraton uzunluğu', 'm', 42195], ['UN member states', 'BM üye devlet sayısı', ['states', 'devlet'], 193],
  ['Mass of the Earth', 'Dünya\'nın kütlesi', 'kg', 5.97e24], ['Squares of all sizes on an 8×8 chessboard', '8×8 satranç tahtasındaki her boyuttaki kare', ['squares', 'kare'], 204],
  ['Possible 5-card poker hands from 52 cards', '52 karttan olası 5 kartlık el', ['hands', 'el'], 2598960], ['Orderings of a 52-card deck (52!)', '52 kartlık destenin dizilişleri (52!)', ['orderings', 'diziliş'], 8.0658e67],
  ['Equatorial circumference of the Earth', 'Dünya\'nın ekvator çevresi', 'km', 40075], ['Height of the Eiffel Tower (with antennas)', 'Eyfel Kulesi\'nin yüksekliği (antenlerle)', 'm', 330],
  ['Height of the Burj Khalifa', 'Burj Khalifa\'nın yüksekliği', 'm', 828], ['Distance light travels in one year', 'Işığın bir yılda aldığı yol', 'km', 9.461e12],
  ['Age of the universe', 'Evrenin yaşı', ['years', 'yıl'], 1.38e10], ['Age of the Earth', 'Dünya\'nın yaşı', ['years', 'yıl'], 4.54e9],
  ['Days in one billion seconds', 'Bir milyar saniyedeki gün', ['days', 'gün'], 11574], ['Seconds in a day', 'Bir gündeki saniye', 's', 86400],
  ['Volume of an Olympic pool (50 × 25 × 2 m)', 'Olimpik havuz hacmi (50 × 25 × 2 m)', ['litres', 'litre'], 2.5e6], ['Chromosomes in a human body cell', 'İnsan vücut hücresindeki kromozom', '', 46],
  ['Normal body temperature', 'Normal vücut sıcaklığı', 'K', 310], ['Number of IPv4 addresses (2³²)', 'IPv4 adres sayısı (2³²)', ['addresses', 'adres'], 4294967296],
  ['Area of Turkey', 'Türkiye\'nin yüzölçümü', 'km²', 783562], ['Orbital speed of the Earth around the Sun', 'Dünya\'nın Güneş etrafındaki yörünge hızı', 'km/s', 29.8],
  ['Avogadro\'s number', 'Avogadro sayısı', 'mol⁻¹', 6.022e23], ['Days in 100 years (with leap years)', '100 yıldaki gün (artık yıllarla)', ['days', 'gün'], 36525],
  ['Depth of the Challenger Deep', 'Challenger Çukuru\'nun derinliği', 'm', 10935], ['Boiling point of water at sea level', 'Deniz seviyesinde suyun kaynama noktası', '°F', 212],
  ['Ways to choose 6 numbers from 49', '49 sayıdan 6 seçme yolu', ['ways', 'yol'], 13983816], ['Heartbeats in a day at 70 bpm', 'Dakikada 70 atışla bir günde kalp atışı', ['beats', 'atış'], 100800],
];
function computed() {
  const t = R.int(0, 6);
  if (t === 0) { const a = R.int(11, 99) + R.int(0, 9) / 10, b = R.int(101, 999), c = R.int(2, 99) / 100; return { q: [`${fmt(a, 1)} × ${b} × ${fmt(c, 2)}`, `${fmt(a, 1)} × ${b} × ${fmt(c, 2)}`], u: '', v: a * b * c }; }
  if (t === 1) { const b = R.int(2, 9), e = R.int(8, 30); return { q: [`${b}^${e}`, `${b}^${e}`], u: '', v: b ** e }; }
  if (t === 2) { const n = R.int(8, 25); return { q: [`${n}!`, `${n}!`], u: '', v: fact(n) }; }
  if (t === 3) { const r = R.pick([3, 4, 5, 6, 7, 8, 10, 12, 15]), n = R.int(10, 60); return { q: [`$1,000 compounded at ${r}% a year for ${n} years`, `Yılda %${r} bileşik faizle ${n} yılda 1.000$`], u: '$', v: 1000 * (1 + r / 100) ** n }; }
  if (t === 4) { const n = R.int(20, 60), k = R.int(3, 10); return { q: [`C(${n}, ${k}): ways to choose ${k} from ${n}`, `C(${n}, ${k}): ${n} içinden ${k} seçme yolu`], u: '', v: choose(n, k) }; }
  if (t === 5) { const x = R.int(1000, 999999); return { q: [`√${fmt(x, 0)}`, `√${fmt(x, 0)}`], u: '', v: Math.sqrt(x) }; }
  const a = R.int(1, 9) * 10 ** R.int(2, 5) + R.int(1, 999), b = R.int(3, 97); return { q: [`${fmt(a, 0)} ÷ ${b}`, `${fmt(a, 0)} ÷ ${b}`], u: '', v: a / b };
}
export function fermiScore(lo, hi, ans) {
  const gm = Math.sqrt(lo * hi); const dist = Math.abs(Math.log(gm / ans)); const wid = Math.log(hi / lo);
  const base = dist <= 0.05 ? 100 : dist <= 0.1 ? 80 : dist <= 0.2 ? 60 : dist <= 0.3 ? 40 : dist <= 0.5 ? 20 : dist <= 1 ? 10 : 0;
  const [mult, ded] = wid <= 0.3 ? [1.5, 50] : wid <= 0.5 ? [1.2, 30] : wid <= 1.0 ? [1.0, 15] : [0.8, 10];
  const hit = ans >= lo && ans <= hi;
  return { hit, dist, wid, base, mult, pts: hit ? 50 + base * mult : Math.max(0, 50 - ded) };
}
const fmtBig = (v) => (Math.abs(v) >= 1e7 || (Math.abs(v) < 1e-2 && v !== 0) ? v.toExponential(3).replace('e+', ' × 10^').replace('e-', ' × 10^-') : fmt(v, v < 100 ? 2 : 0, { trim: true }));
export const fermiEst = {
  id: 'fermi-est', mod: 'market', icon: '⟷',
  name: ['Fermi Estimation Game', 'Fermi Tahmin Oyunu'],
  blurb: ['Estimate unknown quantities with confidence intervals. Scored on accuracy, precision and speed.', 'Bilinmeyen büyüklükleri güven aralıklarıyla tahmin et. Doğruluk, kesinlik ve hızla puanlanır.'],
  scoreLabel: ['Points', 'Puan'], scoreDp: 0,
  presets: { easy: { n: 8, time: 60, src: 'facts' }, medium: { n: 10, time: 45, src: 'mix' }, hard: { n: 12, time: 30, src: 'mix' } },
  settings: [
    { k: 'n', l: ['Questions', 'Soru'], t: 'num', min: 3, max: 40, def: 10 },
    { k: 'time', l: ['Time per question', 'Soru başı süre'], t: 'num', min: 10, max: 180, def: 45, unit: ['s', 'sn'] },
    { k: 'src', l: ['Question source', 'Soru kaynağı'], t: 'seg', o: [{ v: 'facts', l: ['Facts', 'Bilgiler'] }, { v: 'calc', l: ['Mental calculation', 'Zihinden hesap'] }, { v: 'mix', l: ['Mixed', 'Karışık'] }], def: 'mix' },
  ],
  howto: () => h('div',
    h('p', L('For each question enter a LOW and a HIGH estimate: your confidence interval. You accept shorthand like 3.2e6, 4k, 2.5m, 1.2b.', 'Her soru için bir ALT ve bir ÜST tahmin gir: güven aralığın. 3.2e6, 4k, 2.5m, 1.2b gibi kısaltmalar kabul edilir.')),
    h('ul', h('li', L('Every submitted estimate starts with a 50-point credit.', 'Gönderilen her tahmin 50 puanlık bir krediyle başlar.')),
      h('li', L('Hit (answer inside): credit + base points × width multiplier. Base points from the log distance of your interval\'s geometric mean √(low·high) to the answer: ≤0.05 → 100, ≤0.10 → 80, ≤0.20 → 60, ≤0.30 → 40, ≤0.50 → 20, ≤1.00 → 10, more → 0.', 'İsabet (cevap içeride): kredi + taban puan × genişlik çarpanı. Taban puan, aralığın geometrik ortalaması √(alt·üst) ile cevap arasındaki log mesafeden: ≤0.05 → 100, ≤0.10 → 80, ≤0.20 → 60, ≤0.30 → 40, ≤0.50 → 20, ≤1.00 → 10, fazlası → 0.')),
      h('li', L('Width ln(high/low): ≤0.30 ×1.5, ≤0.50 ×1.2, ≤1.00 ×1.0, wider ×0.8.', 'Genişlik ln(üst/alt): ≤0.30 ×1.5, ≤0.50 ×1.2, ≤1.00 ×1.0, daha geniş ×0.8.')),
      h('li', L('Miss: a width-based deduction from the credit (tight −50, −30, −15, wide −10). Tight misses earn nothing; skips and timeouts score 0.', 'Iska: kredi genişliğe göre düşülür (dar −50, −30, −15, geniş −10). Dar ıskalar hiçbir şey kazanmaz. Geçme ve süre dolması 0 puandır.'))),
    h('div.tip', L('Over- and under-estimating by the same factor are penalised equally, so think in factors: decompose, estimate each part, multiply, then set the interval around your point estimate by a factor you believe (e.g. ÷1.5 to ×1.5).', 'Aynı katsayıyla fazla ve eksik tahmin eşit cezalandırılır, katsayılarla düşün: parçala, her parçayı tahmin et, çarp. Sonra aralığı nokta tahmininin etrafına inandığın bir katsayıyla kur (ör. ÷1.5 ile ×1.5).')),
  ),
  run(stage, cfg, api) {
    const clock = api.clock; const qs = []; const pool = R.shuffle(FACTS.slice());
    for (let i = 0; i < cfg.n; i++) { const useCalc = cfg.src === 'calc' || (cfg.src === 'mix' && R.chance(0.4)); if (!useCalc && pool.length) { const f = pool.pop(); qs.push({ q: [f[0], f[1]], u: f[2], v: f[3] }); } else qs.push(computed()); }
    let i = 0, total = 0; const log = [];
    const show = () => {
      if (i >= qs.length) return end(); const q = qs[i]; clear(stage); const tb = timeBar(clock);
      stage.appendChild(h('div.hud', h('span', L('Question ', 'Soru '), h('b', `${i + 1}/${qs.length}`)), h('span.sp'), h('span', L('Total ', 'Toplam '), h('b', fmt(total, 0)))));
      stage.appendChild(tb.el);
      const lo = numInput(L('low', 'alt'), () => hi.focus()), hi = numInput(L('high', 'üst'), () => sub());
      const box = h('div.center', { style: { marginTop: '28px' } }, h('div.q-txt', { style: { fontSize: '19px', fontWeight: 600 } }, LL(q.q) + (q.u ? '' : ' = ?')), q.u ? h('span.chip', LL(q.u)) : null,
        h('div.row', lo, h('span.dimc', '—'), hi), h('div.row', btn(L('Submit', 'Gönder'), () => sub(), 'pri'), btn(L('Skip', 'Geç'), () => fin(null), '')));
      stage.appendChild(box); setTimeout(() => lo.focus(), 40);
      const sub = () => { let a = num(lo.value), b = num(hi.value); if (!(a > 0 && b > 0)) { flash(lo, 'bad'); return; } if (a > b) [a, b] = [b, a]; fin([a, b]); };
      const fin = (iv) => {
        tb.stop(); const r = iv ? fermiScore(iv[0], iv[1], q.v) : { pts: 0, hit: false }; total += r.pts; log.push({ q, iv, ...r }); clear(box);
        box.appendChild(h('div.q-txt', LL(q.q))); box.appendChild(h('div', L('Answer: ', 'Cevap: '), h('b.mono', fmtBig(q.v) + ' ' + (q.u ? LL(q.u) : ''))));
        if (iv) box.appendChild(h('div', h('span' + (r.hit ? '.good' : '.bad'), r.hit ? L('Hit', 'İsabet') : L('Miss', 'Iska')), ` · ${L('your interval', 'aralığın')} ${fmtBig(iv[0])} – ${fmtBig(iv[1])} · ${L('log distance', 'log mesafe')} ${fmt(r.dist, 2)} · ${L('width', 'genişlik')} ${fmt(r.wid, 2)}`));
        box.appendChild(h('div.res-score', { style: { fontSize: '26px' } }, '+' + fmt(r.pts, 0))); box.appendChild(btn(L('Next', 'Sonraki'), () => { i++; show(); }, 'pri'));
      };
      tb.start(cfg.time, () => fin(null));
    };
    const end = () => api.finish({ score: Math.round(total), summary: h('div', { style: { overflowX: 'auto' } }, table([L('Question', 'Soru'), L('Answer', 'Cevap'), L('Interval', 'Aralık'), L('Points', 'Puan')],
      log.map((x) => [LL(x.q.q), fmtBig(x.q.v), x.iv ? `${fmtBig(x.iv[0])} – ${fmtBig(x.iv[1])}` : '—', h('span' + (x.hit ? '.good' : '.bad'), fmt(x.pts, 0))]))) });
    show();
  },
};
