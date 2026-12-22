// Interview market games, part 1 (v2.0): Make Me a Market, Market of Cards, Cards (running deck), Dice and Cards, Fruit Market, Probability Betting, Next Card.
// Rules and engines are pure (mmcore.js, mmrules.js); this file draws and keeps time.
import { L, LL, h, clear, R, fmt, num, timeBar, btn, numInput, table, cardEl, dieEl, rankLabel, flash, stat, store, clamp, pct, sideL } from '../core.js';
import BANK from './bank.json';
import * as C from './mmcore.js';
import { sum, sg, row, cls, pn, mmss, hud, signed, val, focus, priceBtns, passBtn, keys3, sizes, hintBox, scroll, review, rulesOf, bool, numS, segS, ROUNDS, quoteForm } from './mmui.js';
const rnd = C.rnd;

// ======================= 1. MAKE ME A MARKET =======================
export const kf = (x) => { const a = Math.abs(x); const t = (v, s) => +v.toPrecision(4) + s; return a >= 1e12 ? t(x / 1e12, 'T') : a >= 1e9 ? t(x / 1e9, 'B') : a >= 1e6 ? t(x / 1e6, 'M') : fmt(x, a >= 1000 ? 0 : a >= 10 ? 2 : 4, { trim: true }); };
const plain = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
export const makeMarket = {
  id: 'make-market', mod: 'market', icon: '⇔', name: ['Make Me a Market', 'Bana Piyasa Yap'],
  blurb: ['The classic interview exercise. Quote a bid and an ask on a number you must estimate, while someone who knows the answer trades against you.', 'En klasik mülakat egzersizi. Tahmin etmen gereken bir sayıya alış ve satış ver; cevabı bilen biri sana karşı işlem yapsın.'],
  scoreLabel: ['Final balance (start 1,000)', 'Son bakiye (başlangıç 1,000)'], scoreDp: 0,
  presets: { easy: { rounds: 3, spread: '20', tech: false, news: false }, medium: { rounds: 4, spread: 'bank', tech: true, news: true }, hard: { rounds: 5, spread: '5', tech: true, news: true } },
  settings: [numS('rounds', ROUNDS, 3, 6, 4), segS('kind', ['Questions', 'Sorular'], [['both', 'Mixed', 'Karışık'], ['f', 'Facts', 'Bilgi'], ['g', 'Guesstimates', 'Tahmin']], 'both'), segS('spread', ['Final maximum spread', 'Son en fazla spread'], [['bank', 'Per question', 'Soruya özel'], ['5', '5%'], ['10', '10%'], ['20', '20%']], 'bank'), bool('tech', ['Technical questions', 'Teknik sorular'], true), bool('news', ['News event', 'Haber olayı'], true)],
  howto: () => rulesOf('mmm'),
  run(stage, cfg, api) {
    const pool = BANK.filter((x) => cfg.kind === 'both' || !cfg.kind || x.k === cfg.kind); let seen = store.get('mm.seen', []); let fresh = pool.filter((x) => !seen.includes(x.id)); if (!fresh.length) { seen = []; fresh = pool; }
    const sc = R.pick(fresh); store.set('mm.seen', [...seen, sc.id].slice(-580));
    let ci = null, k = 0, v = sc.a, news = null, sure = 0, size = 1; const tr = [], log = []; const pts = { ci: 0, tech: 0, sure: 0, n: 0, ok: 0 };
    const finalS = () => (cfg.spread === 'bank' ? sc.s : (+cfg.spread / 100) * Math.sqrt(Math.max(ci[0], ci[1] / 100) * ci[1]));
    const maxS = (i) => C.nice(finalS() * 2 ** (cfg.rounds - 1 - i)) || finalS();
    const say = (who, t, c = '') => log.push([who, t, c]);
    const frame = (...body) => {
      clear(stage); stage.append(hud([L('Round', 'Tur'), `${Math.min(k + 1, cfg.rounds)}/${cfg.rounds}`], ci ? [L('My 95%', '%95 aralığım'), `${kf(ci[0])} – ${kf(ci[1])}`] : null, tr.length ? [L('Trades', 'İşlem'), String(tr.length)] : null),
        h('div.panel.mm-q', { 'data-nomath': '1' }, h('span.chip', sc.k === 'f' ? L('Fact', 'Bilgi') : L('Guesstimate', 'Tahmin')), h('div.q-txt', sc.q)),
        h('div.mm-log', { 'data-nomath': '1', 'aria-live': 'polite' }, log.slice(-6).map(([w, t, c]) => h('div.mm-' + w + (c ? '.' + c : ''), t))), h('div.mm-act', ...body));
      const lg = stage.querySelector('.mm-log'); lg.scrollTop = lg.scrollHeight;
    };
    const askCI = () => {
      say('them', L('First, give me an interval you are 95% sure of.', 'Önce %95 emin olduğun bir aralık ver.')); const lo = numInput(L('low', 'alt'), () => hi.focus()), hi = numInput(L('high', 'üst'), () => go()); lo.classList.add('qf'); hi.classList.add('qf'); const m = h('div.note.warn.center', { role: 'status' }); let done = false;
      const go = () => { if (done) return; const a = num(lo.value), b = num(hi.value); if (!isFinite(a) || !isFinite(b) || !(b > a) || a < 0) { m.textContent = L('Low must be below high (k, M and B work: 2.5M).', 'Alt, üstten küçük olmalı (k, M, B yazabilirsin: 2.5M).'); return; } done = true; ci = [a, b]; pts.ci = a <= sc.a && sc.a <= b ? 20 : -20; say('you', `${kf(a)} – ${kf(b)}`); say('them', L(`Now make me a market. Maximum spread ${kf(maxS(0))}.`, `Şimdi bana piyasa yap. En fazla spread ${kf(maxS(0))}.`)); quote(); };
      frame(row(lo, h('span.dimc', '–'), hi, btn(L('Give interval', 'Aralığı ver') + ' ↵', go, 'pri')), m); focus(lo);
    };
    const quote = () => frame(h('div.note.center', { 'data-nomath': '1' }, L(`Maximum spread this round: ${kf(maxS(k))}`, `Bu turda en fazla spread: ${kf(maxS(k))}`)), sizes([1, 2, 5, 10], () => size, (u) => { size = u; }),
      quoteForm({ max: maxS(k), maxTxt: kf(maxS(k)), on: (b, a) => { say('you', L(`${kf(b)} bid, ${kf(a)} ask, ${size} lot${size > 1 ? 's' : ''}`, `Alış ${kf(b)} / satış ${kf(a)}, ${size} lot`)); if (sure < 2 && R.chance(0.3)) { sure++; say('them', L('Are you sure about this market?', 'Bu piyasadan emin misin?')); return askSure(b, a); } exec(b, a); } }));
    const askSure = (b, a) => { let done = false; const ans = (y) => { if (done) return; done = true; const inside = b <= v && v <= a; pts.sure += inside ? (y ? 10 : -10) : y ? 0 : 5; say('you', y ? L('Yes.', 'Evet.') : L('No, let me adjust.', 'Hayır, düzelteyim.')); y ? exec(b, a) : quote(); }; frame(row(btn(L('Yes, I stand by it', 'Evet, arkasındayım'), () => ans(true), 'pri big'), btn(L('No, let me adjust', 'Hayır, düzelteyim'), () => ans(false), 'big'))); };
    const exec = (b, a) => {
      const side = v > a ? 'sell' : v < b ? 'buy' : R.chance(0.5) ? R.pick(['sell', 'buy']) : null;
      if (side) { tr.push({ r: k + 1, side, px: side === 'sell' ? a : b, size }); say('them', side === 'sell' ? L(`I buy ${size} from you at ${kf(a)}.`, `Senden ${kf(a)} fiyattan ${size} alıyorum.`) : L(`I sell you ${size} at ${kf(b)}.`, `Sana ${kf(b)} fiyattan ${size} satıyorum.`), 'fill'); } else say('them', L('Nothing for me there.', 'Bu fiyatta işlem yapmıyorum.'));
      if (cfg.tech && tr.length && R.chance(0.85)) return tech(b, a); adv();
    };
    const tech = (b, a) => {
      const pos = C.position(tr), kind = R.pick(['pos', 'pnl', ...(pos ? ['be'] : [])]); let q, ans;
      if (kind === 'pos') { q = L('What is your position now? (long +, short −)', 'Pozisyonun şu an ne? (uzun +, kısa −)'); ans = pos; } else if (kind === 'be') { q = L('At what value does your whole book break even?', 'Defterinin tamamı hangi değerde başabaş olur?'); ans = C.breakEven(tr); }
      else { let at = C.nice((a + b) / 2 + R.pick([-3, -2, -1, 1, 2, 3]) * Math.max(a - b, maxS(k) / 2)); if (at <= 0) at = C.nice((a + b) / 4); q = L(`If the true value is ${kf(at)}, what is your total P&L?`, `Gerçek değer ${kf(at)} ise toplam K/Z'n ne?`); ans = C.pnlAt(tr, at); }
      say('them', q); const i = signed('', () => go()); let done = false;
      const go = () => { if (done) return; const x = val(i); if (!isFinite(x)) return flash(i, 'bad'); done = true; const ok = Math.abs(x - ans) <= Math.max(1e-6, Math.abs(ans) * 0.005); pts.tech += ok ? 10 : -10; pts.n++; if (ok) pts.ok++; else api.mistake(q, kf(ans), kf(x), { topic: L('Position / P&L / break-even', 'Pozisyon / K/Z / başabaş'), expl: tr.map((t) => `${sideL(t.side)} ${t.size} @ ${kf(t.px)}`).join(', ') });
        say('you', kf(x)); say('sys', ok ? L('Right. +10', 'Doğru. +10') : L(`No, it is ${kf(ans)}. −10`, `Hayır, ${kf(ans)}. −10`), ok ? 'good' : 'bad'); adv(); };
      frame(h('div.note.center', { 'data-nomath': '1' }, L('Your trades: ', 'İşlemlerin: ') + tr.map((t) => `${sideL(t.side)} ${t.size} @ ${kf(t.px)}`).join(' · ')), row(i, btn(L('Answer', 'Cevapla') + ' ↵', go, 'pri'))); focus(i);
    };
    const adv = () => { k++; if (k >= cfg.rounds) return end(); if (cfg.news && !news && k === Math.min(2, cfg.rounds - 1) && (sc.n || sc.nn)) { const up = sc.n && sc.nn ? R.chance(0.5) : !!sc.n; news = plain(up ? sc.n : sc.nn); v = rnd(v * (up ? 1.1 : 0.9), 6); say('sys', '📰 ' + news); } say('them', L(`New market please. Maximum spread ${kf(maxS(k))}.`, `Yeni piyasa lütfen. En fazla spread ${kf(maxS(k))}.`)); quote(); };
    const end = () => {
      const P = (t) => ((t.side === 'buy' ? v - t.px : t.px - v) / v) * 100 * t.size; const tp = sum(tr.map(P)); const score = rnd(1000 + tp + pts.ci + pts.tech + pts.sure, 1);
      api.finish({ score, summary: h('div', h('div.panel', h('b', sc.q), h('div', L('Answer: ', 'Cevap: '), h('b.warn', kf(sc.a)), news ? h('span', L(` · after the news the trades settled at ${kf(v)}`, ` · haberden sonra işlemler ${kf(v)} fiyatından uzlaştı`)) : null)),
        row(stat(L('Trades', 'İşlemler'), sg(tp, 1), cls(tp)[0]), stat(L('95% interval', '%95 aralık'), sg(pts.ci), pts.ci > 0 ? 'g' : 'r'), stat(L('Technicals', 'Teknik'), pts.n ? `${pts.ok}/${pts.n}` : '–'), stat(L('Pressure test', 'Baskı testi'), sg(pts.sure))),
        tr.length ? scroll(table([L('Rd', 'Tur'), L('You', 'Sen'), L('Price', 'Fiyat'), L('Settled', 'Uzlaşma'), L('Points', 'Puan')], tr.map((t) => [t.r, `${sideL(t.side)} ${t.size}`, kf(t.px), kf(v), pn(P(t), 1)]), 'nums')) : h('div.note.center', L('No trades: your markets were close to the value.', 'İşlem olmadı: piyasaların değere yakındı.')),
        sc.g ? h('details.fold', { open: true }, h('summary', L('How to estimate it', 'Nasıl tahmin edilir (İngilizce)')), h('div', { style: { whiteSpace: 'pre-line' } }, plain(sc.g))) : null) });
    };
    askCI();
  },
};

// ======================= 2. MARKET OF CARDS =======================
const NAMES = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'];
export const marketOfCards = {
  id: 'market-of-cards', mod: 'market', icon: '♣', name: ['Market of Cards', 'Kart Piyasası (Masa)'],
  blurb: ['A table of bots, two private cards each, centre cards opening one by one. Quote in turn, trade the others, read their hands from their prices.', 'Botlarla dolu bir masa, herkeste iki gizli kart, tek tek açılan orta kartlar. Sırayla kotasyon ver, diğerleriyle işlem yap, ellerini fiyatlarından oku.'],
  scoreLabel: ['P&L', 'K/Z'], scoreDp: 0,
  presets: { easy: { bots: 2, centre: 3, qsec: 45, rsec: 20 }, medium: { bots: 3, centre: 4, qsec: 30, rsec: 10 }, hard: { bots: 5, centre: 5, qsec: 15, rsec: 6 } },
  settings: [numS('bots', ['Bots', 'Bot'], 1, 5, 3), numS('centre', ['Centre cards (rounds = centre + 1)', 'Orta kart (tur = orta + 1)'], 3, 5, 4), numS('qsec', ['Seconds to post your quote', 'Kotasyon süresi (saniye)'], 5, 90, 30), numS('rsec', ['Seconds to react to a bot', 'Bota tepki süresi (saniye)'], 2, 60, 10), bool('aceHi', ['Ace is ±140 (off: +10)', 'As ±140 (kapalı: +10)'], true)],
  sum: (c) => L(`${c.bots} bots · ${c.centre + 1} rounds · ${c.qsec} s to quote, ${c.rsec} s to react`, `${c.bots} bot · ${c.centre + 1} tur · kotasyon ${c.qsec} sn, tepki ${c.rsec} sn`),
  howto: () => rulesOf('moc'),
  run(stage, cfg, api) {
    const clock = api.clock, N = cfg.bots + 1, V = (c) => C.mocValue(c, cfg.aceHi), avg = C.mocAvg(cfg.aceHi), d = R.shuffle(C.newDeck()); const hands = Array.from({ length: N }, (_, i) => [d[2 * i], d[2 * i + 1]]), centre = d.slice(2 * N, 2 * N + cfg.centre);
    const rounds = cfg.centre + 1; let rd = 0, turn = 0, pen = 0; const quotes = [], trades = [], log = []; const nm = (i) => (i === 0 ? L('You', 'Sen') : NAMES[i - 1]); const S = (cs) => sum(cs.map(V)); const say = (t) => { log.unshift(t); drawLog(); }; const cn = (c) => rankLabel(c.v) + c.s;
    const pos = (w) => sum(trades.map((x) => (x.b === w ? 1 : x.s === w ? -1 : 0))); const myFair = () => S(hands[0]) + S(centre.slice(0, rd)) + (2 * cfg.bots + cfg.centre - rd) * avg;
    const top = h('div'), act = h('div.mm-act'), logEl = h('div.panel.feed', { 'data-nomath': '1' }); clear(stage); stage.append(top, act, logEl); const tb = timeBar(clock);
    const drawLog = () => { clear(logEl); logEl.append(h('div.panel-h', L('Table log', 'Masa kaydı')), ...log.slice(0, 30).map((t) => h('div', t))); if (!log.length) logEl.append(h('div.note', L('Quotes and trades appear here.', 'Kotasyon ve işlemler burada görünür.'))); };
    const draw = () => { clear(top); top.append(hud([L('Round', 'Tur'), `${rd + 1}/${rounds}`], [L('Position', 'Pozisyon'), sg(pos(0))], [L('Deck average', 'Deste ortalaması'), fmt(avg, 2)], [L('Unknown cards', 'Bilinmeyen kart'), String(2 * cfg.bots + cfg.centre - rd)]),
      h('div.moc-t', { 'data-nomath': '1' }, h('div', h('div.note.center', L(`Your hand: ${S(hands[0])}`, `Elin: ${S(hands[0])}`)), h('div.cards', hands[0].map((c) => cardEl(c.v, c.s, { small: true, value: V(c) })))), h('div', h('div.note.center', L(`Centre (open: ${S(centre.slice(0, rd))})`, `Orta (açık: ${S(centre.slice(0, rd))})`)), h('div.cards', centre.map((c, i) => (i < rd ? cardEl(c.v, c.s, { small: true, value: V(c) }) : h('div.card.sm.back', h('div.card-back-pat'))))))), hintBox(api, h('div', L('Simple fair value: ', 'Basit adil değer: '), h('b', fmt(myFair(), 1))))); };
    // a bot values its own hand, the open cards, and what the others' latest quotes say about their hands
    const est = (w) => { let e = S(hands[w]) + S(centre.slice(0, rd)) + (cfg.centre - rd) * avg; for (let j = 0; j < N; j++) { if (j === w) continue; const q = quotes.filter((x) => x.by === j).at(-1); if (q) { const read = (q.b + q.a) / 2 - S(centre.slice(0, q.rd)) - (2 * (N - 1) + cfg.centre - q.rd) * avg; e += clamp(read, -280, 280) * 0.7 + 2 * avg * 0.3 + R.normal() * 8; } else e += 2 * avg; } return e; };
    const add = (b, s, px, on) => trades.push({ b, s, px, rd: rd + 1, on, fair: myFair() });
    const step = () => {
      draw(); clear(act); tb.stop(); clock.key(() => {});
      if (turn >= N) { if (rd + 1 >= rounds) return end(); const c = centre[rd]; say(L(`Centre card ${rd + 1}: ${cn(c)} (${sg(V(c))})`, `Orta kart ${rd + 1}: ${cn(c)} (${sg(V(c))})`)); rd++; turn = 0; return step(); }
      const who = (rd + turn) % N; if (who === 0) return myTurn(); act.append(h('div.note.center', L(`${nm(who)} is thinking…`, `${nm(who)} düşünüyor…`))); clock.after(700, () => botTurn(who));
    };
    const botTurn = (w) => {
      const e = est(w) - 4 * pos(w) + R.normal() * 10, sp = 2 * R.int(4, 10), b = Math.round(e - sp / 2), q = { by: w, b, a: b + sp, rd }; quotes.push(q); let done = false; clear(act);
      const on = (s) => {
        if (done) return; done = true; tb.stop(); if (s === 'buy') { add(0, w, q.a, w); say(L(`You buy from ${nm(w)} at ${q.a}`, `${nm(w)} satışından ${q.a} fiyattan aldın`)); } else if (s === 'sell') { add(w, 0, q.b, w); say(L(`You sell to ${nm(w)} at ${q.b}`, `${nm(w)} alışına ${q.b} fiyattan sattın`)); }
        for (let j = 1; j < N; j++) { if (j === w) continue; const x = est(j); if (x > q.a + 12 + R.f() * 10) { add(j, w, q.a, w); say(L(`${nm(j)} buys from ${nm(w)} at ${q.a}`, `${nm(j)}, ${nm(w)} satışından ${q.a} fiyattan aldı`)); } else if (x < q.b - 12 - R.f() * 10) { add(w, j, q.b, w); say(L(`${nm(j)} sells to ${nm(w)} at ${q.b}`, `${nm(j)}, ${nm(w)} alışına ${q.b} fiyattan sattı`)); } }
        turn++; step();
      };
      say(`${nm(w)}: ${q.b} / ${q.a}`); act.append(api.practice ? '' : tb.el, h('div.center', h('b', L(`${nm(w)} quotes`, `${nm(w)} fiyat veriyor`))), priceBtns(q.b, q.a, on), row(passBtn(on))); keys3(clock, on); if (!api.practice) tb.start(cfg.rsec, () => on('pass'));
    };
    const myTurn = () => {
      let done = false; act.append(api.practice ? '' : tb.el, h('div.center', h('b', L('Your turn to quote (max spread 20)', 'Kotasyon sırası sende (en fazla spread 20)'))), quoteForm({ max: 20, on: (b, a) => {
        if (done) return; done = true; tb.stop(); quotes.push({ by: 0, b, a, rd }); say(`${nm(0)}: ${b} / ${a}`);
        for (let j = 1; j < N; j++) { const e = est(j); if (e > a + 8 + R.f() * 8) { add(j, 0, a, 0); say(L(`${nm(j)} buys from you at ${a}`, `${nm(j)} senden ${a} fiyattan aldı`)); } else if (e < b - 8 - R.f() * 8) { add(0, j, b, 0); say(L(`${nm(j)} sells to you at ${b}`, `${nm(j)} sana ${b} fiyattan sattı`)); } } turn++; step(); } }));
      if (!api.practice) tb.start(cfg.qsec, () => { if (done) return; done = true; pen += 50; say(L('You missed your quote: −50', 'Kotasyonu kaçırdın: −50')); turn++; step(); });
    };
    const end = () => {
      const T = S(hands.flat()) + S(centre); const mine = trades.filter((x) => x.b === 0 || x.s === 0); const pnl = sum(mine.map((x) => (x.b === 0 ? T - x.px : x.px - T))) - pen;
      api.finish({ score: rnd(pnl, 1), summary: h('div', row(stat(L('Table value', 'Masa değeri'), String(T), 'a'), stat(L('Trades', 'İşlem'), String(mine.length)), stat(L('Final position', 'Son pozisyon'), sg(pos(0))), stat(L('Penalties', 'Cezalar'), sg(-pen))),
        review(mine.map((x) => ({ w: L('R', 'T') + x.rd, m: x.on === 0 ? L('my quote', 'benim kotasyonum') : nm(x.on), side: x.b === 0 ? 'buy' : 'sell', q: 1, px: x.px, fair: x.fair, settle: T }))), scroll(table([L('Player', 'Oyuncu'), L('Cards', 'Kartlar'), L('Value', 'Değer')], [...hands.map((x, i) => [nm(i), x.map(cn).join(' '), S(x)]), [L('Centre', 'Orta'), centre.map(cn).join(' '), S(centre)]], 'nums'))) });
    };
    drawLog(); step();
  },
};

// ======================= 3 + 4. CARDS GAME (running deck) and DICE AND CARDS (product) =======================
const evText = (e) => ({ override: () => L(`Every ${rankLabel(e.r)} is worth ${e.x} this round`, `Bu tur her ${rankLabel(e.r)} ${e.x} değerinde`), blackNeg: () => L('Black J, Q, K count negative', 'Siyah J, Q, K eksi sayılır'), evenOnly: () => L('Only even cards count; odd ones are 0', 'Sadece çift kartlar sayılır, tekler 0'), minX: () => L(`Only cards worth ${e.x} or more count; the rest are 0`, `Sadece ${e.x} ve üstü kartlar sayılır, diğerleri 0`), noRange: () => L(`Cards ${e.a} to ${e.b} are worth 0`, `${e.a} ile ${e.b} arası kartlar 0`) }[e.kind]());
function memoryGame(prod) {
  return {
    id: prod ? 'dice-cards' : 'deck-cards', mod: 'market', icon: prod ? '⚂' : '♥', name: prod ? ['Dice and Cards', 'Zar ve Kart (Çarpım)'] : ['Cards Game: running deck', 'Kart Oyunu: azalan deste'],
    blurb: prod ? ['A market on the PRODUCT of hidden cards and dice. Price it, trade it, see it for a few seconds, then write your P&L from memory.', 'Gizli kart ve zarların ÇARPIMI üzerine piyasa. Fiyatla, işlem yap, birkaç saniye gör, K/Z\'ni hafızadan yaz.'] : ['Trade the sum of hidden cards. Cards never return to the deck, so the fair value moves every round, and you write your P&L from memory.', 'Gizli kartların toplamı üzerine işlem yap. Kartlar desteye dönmez, adil değer her tur değişir; K/Z\'ni hafızadan yazarsın.'],
    scoreLabel: prod ? ['Balance (start 500,000)', 'Bakiye (başlangıç 500,000)'] : ['Balance (start 500)', 'Bakiye (başlangıç 500)'], scoreDp: 0,
    presets: prod ? { easy: { rounds: 4, cards: 1, dice: 1, show: 5, sd: false }, medium: { rounds: 6, cards: 1, dice: 2, show: 4, sd: true }, hard: { rounds: 8, cards: 2, dice: 2, show: 3, sd: true } } : { easy: { rounds: 5, cards: 3, events: false, show: 5 }, medium: { rounds: 7, cards: 3, events: true, show: 3 }, hard: { rounds: 9, cards: 5, events: true, show: 2 } },
    settings: [numS('rounds', ROUNDS, 3, 12, 6), numS('cards', ['Cards', 'Kart'], prod ? 1 : 2, prod ? 2 : 6, prod ? 1 : 3), ...(prod ? [numS('dice', ['Dice', 'Zar'], 1, 2, 2), bool('sd', ['Ask the standard deviation', 'Standart sapmayı sor'], true)] : [bool('events', ['Market events', 'Piyasa olayları'], true)]), numS('show', ['Reveal time', 'Gösterim süresi'], 1, 10, 3, ['s', 'sn']), bool('aceHi', ['Ace = 14 (off: 1)', 'As = 14 (kapalı: 1)'], true)],
    howto: () => rulesOf(prod ? 'dicecards' : 'cards'),
    run(stage, cfg, api) {
      const clock = api.clock, dice = prod ? cfg.dice : 0; let deck = R.shuffle(C.newDeck()), bal = prod ? 500000 : 500, r = 0, bonus = 0, size = 1; const rows = [], st = { a: 0, ok: 0, sd: 0, sdOk: 0 }; const maxSize = () => (prod ? 20 : Math.max(1, Math.floor(bal / 55)));
      const top = (msg) => { clear(stage); stage.append(hud([L('Round', 'Tur'), `${Math.min(r, cfg.rounds)}/${cfg.rounds}`], [L('Balance', 'Bakiye'), fmt(bal, 0)], [L('Cards left', 'Kalan kart'), String(deck.length)]), h('div.center.mm-msg', { 'data-nomath': '1', role: 'status' }, msg || '')); };
      const faces = (M, show) => h('div.cards', { style: { margin: '14px 0' } }, M.cs.map((c) => cardEl(c.v, c.s, { hidden: !show })), M.ds.map((x) => dieEl(x, { hidden: !show })));
      const evEl = (M) => (M.ev ? h('div.center', h('span.badge.a', '⚡ ' + evText(M.ev))) : '');
      const next = (msg) => {
        if (r >= cfg.rounds) return prod ? end(msg) : lastQ(msg); r++; if (deck.length < cfg.cards) { deck = R.shuffle(C.newDeck()); msg = h('span', msg || '', h('div.note', L('The deck ran out: new 52-card deck.', 'Deste bitti: yeni 52 kartlık deste.'))); }
        const ev = !prod && cfg.events && R.chance(0.55) ? C.randomCardEvent() : null, V = (c) => (prod ? C.rankVal(c, cfg.aceHi) : C.cardVal(c, cfg.aceHi, ev)), vals = deck.map(V), N = vals.length, m = sum(vals) / N; let fair, mid, hf;
        if (prod) { fair = C.expCardProduct(vals, cfg.cards) * 3.5 ** dice; mid = Math.round(fair * (1 + (R.chance(0.3) ? (R.f() - 0.5) * 0.015 : R.pick([1, -1]) * (0.08 + R.f() * 0.22)))); hf = Math.max(1, Math.round(fair * 0.01)); }
        else { fair = cfg.cards * m; const sd = Math.sqrt(sum(vals.map((x) => (x - m) ** 2)) / N); mid = Math.round(fair + (R.chance(0.3) ? R.normal() * 0.4 : R.pick([1, -1]) * (0.25 + R.f() * 0.6) * sd * Math.sqrt(cfg.cards))); hf = cfg.cards >= 5 ? 2 : 1; }
        const M = { ev, V, fair, bid: mid - hf, ask: mid + hf, cs: deck.slice(0, cfg.cards), ds: Array.from({ length: dice }, () => R.int(1, 6)) };
        if (prod && cfg.sd) return askNum(msg, L(`What is the standard deviation of the product of ${cfg.cards} card${cfg.cards > 1 ? 's' : ''} and ${dice} ${dice > 1 ? 'dice' : 'die'}? (cards ${cfg.aceHi ? '2–14' : '1–13'} equally likely, drawn with replacement)`, `${cfg.cards} kart ve ${dice} zarın çarpımının standart sapması nedir? (kartlar ${cfg.aceHi ? '2–14' : '1–13'} eşit olasılıklı, iadeli)`), C.productSD(cfg.cards, dice, cfg.aceHi), 0.01, (ok, fb) => { if (ok != null) { st.sd++; if (ok) st.sdOk++; } trade(M, fb); });
        if (!prod && cfg.events && r === 1) return askNum(msg, L(`Before the first round: the market is ${M.bid} / ${M.ask} and you must trade one lot${ev ? ` (${evText(ev)})` : ''}. What is it worth to see the first card before choosing a side?`, `İlk turdan önce: piyasa ${M.bid} / ${M.ask} ve bir lot işlem yapmak zorundasın${ev ? ` (${evText(ev)})` : ''}. Yön seçmeden önce ilk kartı görmek kaç eder?`), C.firstCardValue(vals, cfg.cards, M.bid, M.ask), 0.05, (ok, fb) => { if (ok) bonus += 10; trade(M, fb); });
        trade(M, msg);
      };
      const askNum = (msg, q, ans, tol, cb) => {
        top(msg); const i = numInput('', () => go()); let done = false; const fin = (ok, el) => { if (done) return; done = true; cb(ok, el); };
        const go = () => { const x = num(i.value); if (done) return; if (!isFinite(x)) return flash(i, 'bad'); const ok = Math.abs(x - ans) <= Math.max(0.05, Math.abs(ans) * tol); if (!ok) api.mistake(q, fmt(ans, 2), fmt(x, 2), { topic: L('Interview question', 'Mülakat sorusu') }); fin(ok, h(ok ? 'span.good' : 'span.bad', (ok ? L('Right: ', 'Doğru: ') : L('It was ', 'Doğrusu ')) + fmt(ans, 2))); };
        stage.append(h('div.panel.center', { 'data-nomath': '1' }, h('div.q-txt', { style: { fontSize: '16px', marginBottom: '10px' } }, q), row(i, btn(L('Answer', 'Cevapla') + ' ↵', go, 'pri'), btn(L('Skip', 'Geç'), () => fin(null, h('span.dimc', L('It was ', 'Doğrusu ') + fmt(ans, 2))))))); focus(i);
      };
      const trade = (M, msg) => {
        top(msg); size = Math.min(size, maxSize()); let done = false;
        const on = (s) => { if (done) return; done = true; const q = s === 'pass' ? 0 : size; deck = deck.slice(cfg.cards); const act = prod ? M.cs.reduce((a, c) => a * M.V(c), 1) * M.ds.reduce((a, x) => a * x, 1) : sum(M.cs.map(M.V)); reveal(M, s, q, act, s === 'buy' ? (act - M.ask) * q : s === 'sell' ? (M.bid - act) * q : 0); };
        stage.append(faces(M, false), evEl(M), h('div.note.center', prod ? L('Market on the product of every card and die', 'Tüm kart ve zarların çarpımı üzerine piyasa') : L('Market on the sum of the cards', 'Kartların toplamı üzerine piyasa')), priceBtns(M.bid, M.ask, on), sizes([1, 2, 5, 10, 20].filter((u) => u <= maxSize()), () => size, (u) => { size = u; }), row(passBtn(on)), hintBox(api, h('div', L('Fair value: ', 'Adil değer: '), h('b', fmt(M.fair, 2))))); keys3(clock, on);
      };
      const reveal = (M, s, q, act, pnl) => {
        top(L(`Remember them: ${cfg.show} s`, `Aklında tut: ${cfg.show} sn`)); stage.append(faces(M, true), evEl(M)); clock.key(() => {}); if (s !== 'pass') rows.push({ w: L('R', 'T') + r, m: prod ? L('product', 'çarpım') : L('sum', 'toplam'), side: s, q, px: s === 'buy' ? M.ask : M.bid, fair: M.fair, settle: act });
        clock.after(cfg.show * 1000, () => (s === 'pass' ? next(h('span.dimc', L(`You passed. It was ${fmt(act, 0)}.`, `Pas geçtin. Değer ${fmt(act, 0)} idi.`))) : book(M, s, q, act, pnl)));
      };
      const book = (M, s, q, act, pnl) => {
        top(); let done = false; const i = signed('', () => go()), px = fmt(s === 'buy' ? M.ask : M.bid, 0);
        const go = () => { if (done) return; const x = val(i); if (!isFinite(x)) return flash(i, 'bad'); done = true; const ok = Math.abs(x - pnl) < 1e-9, bk = C.bookPnl(pnl, ok); bal += bk; st.a++; if (ok) st.ok++; else api.mistake(L(`${sideL(s)} ${q} @ ${px}, value ${act}: P&L?`, `${sideL(s)} ${q} @ ${px}, değer ${act}: K/Z?`), sg(pnl), sg(x), { topic: L('P&L from memory', 'Hafızadan K/Z') });
          next(ok ? h('span.good', L(`Right. ${sg(bk)}`, `Doğru. ${sg(bk)}`)) : h('span.bad', L(`Wrong: value ${fmt(act, 0)}, P&L ${sg(pnl)}. Booked ${sg(bk)}.`, `Yanlış: değer ${fmt(act, 0)}, K/Z ${sg(pnl)}. Yazılan ${sg(bk)}.`))); };
        stage.append(faces(M, false), evEl(M), h('div.panel.center', { 'data-nomath': '1' }, h('div', { style: { marginBottom: '10px' } }, s === 'buy' ? L(`You bought ${q} at ${px}. Your P&L?`, `${px} fiyattan ${q} aldın. K/Z'n ne?`) : L(`You sold ${q} at ${px}. Your P&L?`, `${px} fiyattan ${q} sattın. K/Z'n ne?`)), row(i, btn(L('Book it', 'Yaz') + ' ↵', go, 'pri')))); focus(i);
      };
      const lastQ = (msg) => { clear(stage); let done = false; const i = numInput('', () => go()); const go = () => { if (done) return; const x = num(i.value); if (!isFinite(x)) return flash(i, 'bad'); done = true; if (Math.abs(x - bal) < 0.5) bonus += rnd(Math.max(0, bal) * 0.1, 1); end(); }; stage.append(h('div.center.mm-msg', { 'data-nomath': '1' }, msg || ''), h('div.panel.center', { 'data-nomath': '1' }, h('div.q-txt', { style: { fontSize: '16px', marginBottom: '10px' } }, L('Last question: what is your balance now? A right answer adds 10%.', 'Son soru: bakiyen şu an kaç? Doğru cevap %10 ekler.')), row(i, btn(L('Answer', 'Cevapla') + ' ↵', go, 'pri')))); focus(i); };
      const end = (msg) => api.finish({ score: rnd(bal + bonus, 1), summary: h('div', msg ? h('div.center', msg) : null, row(stat(L('Balance', 'Bakiye'), fmt(bal, 0)), prod ? null : stat(L('Bonuses', 'Bonuslar'), sg(bonus, 1)), stat(L('P&L answers', 'K/Z cevapları'), `${st.ok}/${st.a}`), prod && st.sd ? stat(L('SD answers', 'SS cevapları'), `${st.sdOk}/${st.sd}`) : null), review(rows, prod ? 0 : 1)) });
      next();
    },
  };
}
export const deckCards = memoryGame(false), diceCards = memoryGame(true);

// ======================= 5. FRUIT MARKET =======================
export const FEV = { appleInf: ['Apple inflation: every apple counts double', 'Elma enflasyonu: her elma iki sayılır'], orangeInf: ['Orange inflation: every orange counts double', 'Portakal enflasyonu: her portakal iki sayılır'], appleDef: ['Apple deflation: halve the apple total, round up', 'Elma deflasyonu: elma toplamını yarıya indir, yukarı yuvarla'], orangeDef: ['Orange deflation: halve the orange total, round up', 'Portakal deflasyonu: portakal toplamını yarıya indir, yukarı yuvarla'], noApplesA: ['Apples in bag A do not count', 'A torbasındaki elmalar sayılmaz'], noOrangesA: ['Oranges in bag A do not count', 'A torbasındaki portakallar sayılmaz'], noApplesB: ['Apples in bag B do not count', 'B torbasındaki elmalar sayılmaz'], noOrangesB: ['Oranges in bag B do not count', 'B torbasındaki portakallar sayılmaz'], round10: ['Rounding: final value to the nearest 10 (5 goes up)', 'Yuvarlama: son değer en yakın 10\'a (5 yukarı)'] };
const WIN = 15000, GAP = 1500;
export const fruitMarket = {
  id: 'fruit-market', mod: 'market', icon: '◍', name: ['Fruit Market', 'Meyve Piyasası'],
  blurb: ['Two bags of apples and oranges. Value = all apples × all oranges. A new price every 15 seconds: hit the wrong side fast, or let it go.', 'İki torba elma ve portakal. Değer = tüm elmalar × tüm portakallar. Her 15 saniyede yeni fiyat: yanlış tarafı hızla vur ya da bırak.'],
  scoreLabel: ['Raw profit × first-click accuracy', 'Ham kâr × ilk tık doğruluğu'], scoreDp: 1,
  presets: { easy: { min: 3, max: 15, events: false, timer: true }, medium: { min: 4, max: 20, events: true, timer: true }, hard: { min: 5, max: 25, events: true, timer: false } },
  settings: [numS('min', ['Minutes', 'Dakika'], 1, 15, 4), numS('max', ['Most fruit of one kind in a bag', 'Torbada bir türden en fazla'], 6, 25, 20), bool('events', ['Market events', 'Piyasa olayları'], true), bool('timer', ['Show the 15-second timer', '15 saniyelik sayacı göster'], true)],
  howto: () => rulesOf('fruit'),
  run(stage, cfg, api) {
    const clock = api.clock; let left = cfg.min * 60000, last = performance.now(), M = null, prev = null, gap = 0, paused = false, over = false; const all = [], fills = []; const total = () => sum(fills.map((f) => f.pnl));
    const bags = () => { const st = (x) => { const y = x + R.int(-3, 3); return y > cfg.max || y < 0 ? R.int(3, Math.min(8, cfg.max)) : y; }, f = () => R.int(3, cfg.max - 1); return prev ? { aA: st(prev.aA), oA: st(prev.oA), aB: st(prev.aB), oB: st(prev.oB) } : { aA: f(), oA: f(), aB: f(), oB: f() }; };
    const tl = h('b.mono'), pl = h('b.mono'), mn = h('b.mono'), fill = h('div.tb-fill'), body = h('div'), msg = h('div.center.mm-msg', { role: 'status', 'data-nomath': '1' }); clear(stage); stage.append(h('div.hud', h('span', L('Time ', 'Süre '), tl), h('span', L('Market ', 'Piyasa '), mn), h('span.sp'), h('span', L('Raw profit ', 'Ham kâr '), pl)), cfg.timer ? h('div.timebar', fill) : '', body, msg);
    const fr = (ch, n, off) => h('div.fruit' + (off ? '.off' : ''), Array.from({ length: Math.ceil(n / 5) }, (_, i) => h('span', ch.repeat(Math.min(5, n - 5 * i)))), n ? null : '—');
    const open = () => {
      const b = bags(); prev = b; const ev = cfg.events && R.chance(0.4) ? R.pick(Object.keys(FEV)) : null, v = C.fruitValue(b, ev), sp = R.int(4, 10), x = R.f(), off = R.int(3, Math.max(4, Math.round(v * 0.15))), bid = x < 0.3 ? v - R.int(1, sp - 1) : x < 0.65 ? v - off - sp : v + off; M = { b, ev, v, bid, ask: bid + sp, left: WIN, n: all.length + 1 }; all.push(M); msg.textContent = ''; clear(body); mn.textContent = String(M.n);
      body.append(h('div.center.ev-line', ev ? h('span.badge.a', '⚡ ' + LL(FEV[ev])) : h('span.dimc', L('No event', 'Olay yok'))), h('div.bags', [['A', b.aA, b.oA], ['B', b.aB, b.oB]].map(([n, a, o]) => h('div.panel', h('div.panel-h', L('Bag ', 'Torba ') + n), fr('🍎', a, ev === 'noApples' + n), fr('🍊', o, ev === 'noOranges' + n)))), priceBtns(M.bid, M.ask, trade), hintBox(api, h('div', L('Value: ', 'Değer: '), h('b', String(v)))));
    };
    const trade = (s) => { if (s === 'pass' || !M || gap > 0 || paused || over) return; const mine = fills.filter((f) => f.n === M.n), px = s === 'buy' ? M.ask : M.bid, edge = s === 'buy' ? M.v - px : px - M.v; const pnl = edge > 0 ? rnd(edge * clamp(M.left / WIN, 0, 1) * 0.85 ** mine.filter((f) => f.pnl > 0).length) : edge; fills.push({ n: M.n, side: s, px, pnl, first: !mine.length }); msg.className = 'center mm-msg ' + (pnl > 0 ? 'good' : 'bad'); msg.textContent = `${s === 'buy' ? L('Bought', 'Aldın') : L('Sold', 'Sattın')} @ ${px} · ${sg(pnl, 2)}`; };
    keys3(clock, trade); api.handlers = { pause: () => { paused = !paused; msg.className = 'center mm-msg'; msg.textContent = paused ? L('PAUSED · Ctrl+P', 'DURAKLATILDI · Ctrl+P') : ''; body.style.visibility = paused ? 'hidden' : ''; return true; } };
    const tick = () => {
      if (over) return; const now = performance.now(), dt = now - last; last = now; if (paused) return; left -= dt;
      if (gap > 0) { gap -= dt; if (gap <= 0) open(); } else { M.left -= dt; if (M.left <= 0) { const did = fills.some((f) => f.n === M.n); clear(body); body.append(h('div.panel.center', { 'data-nomath': '1' }, L(`The value was ${M.v}. `, `Değer ${M.v} idi. `), did ? '' : M.v > M.ask || M.v < M.bid ? h('span.warn', L('There was an edge.', 'Avantaj vardı.')) : h('span.good', L('Skipping was right.', 'Geçmek doğruydu.')), h('div.note', L('New prices coming…', 'Yeni fiyatlar geliyor…')))); gap = GAP; } }
      fill.style.width = clamp((100 * (gap > 0 ? 0 : M.left)) / WIN, 0, 100) + '%'; tl.textContent = mmss(left); pl.textContent = sg(total(), 1); if (left <= 0) end();
    };
    const end = () => {
      over = true; const ms = [...new Set(fills.map((f) => f.n))], ok = ms.filter((n) => fills.find((f) => f.n === n && f.first).pnl > 0).length, acc = ms.length ? ok / ms.length : 0, raw = total();
      api.finish({ score: rnd(raw * acc, 1), acc, summary: h('div', row(stat(L('Raw profit', 'Ham kâr'), sg(raw, 1), cls(raw)[0]), stat(L('First click right', 'İlk tık doğru'), `${ok}/${ms.length}`), stat(L('Markets', 'Piyasa'), String(all.length))),
        scroll(table(['#', '🍎', '🍊', L('Event', 'Olay'), L('Value', 'Değer'), L('Quote', 'Kotasyon'), L('Best', 'En iyi'), L('You', 'Sen'), 'P&L'], all.map((m) => { const f = fills.filter((x) => x.n === m.n); return [m.n, `${m.b.aA}+${m.b.aB}`, `${m.b.oA}+${m.b.oB}`, m.ev ? LL(FEV[m.ev]).split(':')[0] : '–', m.v, `${m.bid} / ${m.ask}`, sideL(m.v > m.ask ? 'buy' : m.v < m.bid ? 'sell' : 'skip'), f.length ? f.map((x) => sideL(x.side)).join(', ') : '–', f.length ? pn(sum(f.map((x) => x.pnl)), 1) : '–']; }), 'nums'))) });
    };
    open(); clock.every(100, tick);
  },
};

// ======================= 6. PROBABILITY BETTING =======================
const CATL = { dice: ['Two dice', 'İki zar'], cards: ['Two cards from one deck', 'Tek desteden iki kart'], coins: ['Three coins', 'Üç para'] };
export const probBetting = {
  id: 'prob-betting', mod: 'market', icon: '%', name: ['Probability Betting', 'Olasılık Bahisleri'],
  blurb: ['The house prices events on dice, cards and coins. Find the odds that pay more than fair, size with Kelly, insure the round.', 'Kasa zar, kart ve para olaylarına oran verir. Adilden fazla ödeyenleri bul, Kelly ile boyutla, turu sigortala.'],
  scoreLabel: ['Skill × P&L', 'Beceri × K/Z'], scoreDp: 0,
  presets: { easy: { rounds: 4, per: 2, time: 0 }, medium: { rounds: 5, per: 3, time: 120 }, hard: { rounds: 7, per: 4, time: 90 } },
  settings: [numS('rounds', ROUNDS, 2, 10, 5), numS('per', ['Events per category', 'Kategori başına olay'], 1, 5, 3), numS('time', ['Time per round (0 = off)', 'Tur süresi (0 = kapalı)'], 0, 300, 120, ['s', 'sn'])],
  howto: () => rulesOf('probbet'),
  run(stage, cfg, api) {
    const clock = api.clock, timed = cfg.time > 0 && !api.practice; let bal = 1000, r = 0; const logs = [];
    const next = () => {
      if (r >= cfg.rounds || bal < 1) return end(); r++; clock.key(() => {}); const offers = C.makeOffers(cfg.per), io = rnd(0.8 + R.f() * 1.7), bo = rnd(0.5 + R.f()), n = offers.length; clear(stage); window.scrollTo(0, 0); const tb = timeBar(clock), used = h('b.mono', '0'); stage.append(hud([L('Round', 'Tur'), `${r}/${cfg.rounds}`], [L('Balance', 'Bakiye'), fmt(bal, 0)], [L('Staked', 'Yatırılan'), used]), timed ? tb.el : '');
      const fields = [], stake = (i) => { const x = Math.round(num(i.value)); return isFinite(x) && x > 0 ? x : 0; }, tot = () => sum(fields.map(stake)), msg = h('div.note.warn.center', { role: 'status' }); let done = false;
      const inp = (lab) => { const i = numInput('0', () => go(), { mode: 'numeric' }); i.classList.add('stake'); i.setAttribute('aria-label', L('Stake: ', 'Bahis: ') + lab); i.addEventListener('input', () => { used.textContent = fmt(tot(), 0); msg.textContent = tot() > bal ? L('More than your balance.', 'Bakiyenden fazla.') : ''; }); fields.push(i); return i; };
      const line = (l, o, extra) => h('div.bet-row', h('span.bl', l, extra || null), h('b.mono', fmt(o, 2) + ' : 1'), inp(l));
      for (const cat of ['dice', 'cards', 'coins']) stage.append(h('div.panel', { 'data-nomath': '1' }, h('div.panel-h', LL(CATL[cat])), offers.filter((o) => o.ev.cat === cat).map((o) => line(LL(o.ev.l), o.odds, api.practice ? h('span.note', ` p = ${pct(o.p, 1)} · Kelly ${pct(C.kelly(o.p, o.odds), 0)}`) : null))));
      stage.append(h('div.panel', { 'data-nomath': '1' }, h('div.panel-h', L('Special bets on the total of the bets above', 'Yukarıdaki bahislerin toplamına özel bahisler')), line(L('Insurance: pays if they lose money', 'Sigorta: toplam zarardaysa öder'), io), line(L('Boost: pays if they make money', 'Boost: toplam kârdaysa öder'), bo)));
      const go = (force) => {
        if (done) return; let st = fields.map(stake); if (sum(st) > bal) { if (!force) { msg.textContent = L('You staked more than your balance.', 'Bakiyenden fazla yatırdın.'); return; } st = st.map(() => 0); } done = true; tb.stop();
        const bets = offers.map((offer, i) => ({ offer, stake: st[i] })).filter((b) => b.stake), w = C.rollWorld(), res = C.settleRound(bets, st[n], st[n + 1], w, io, bo), [lo, hi] = C.roundRange(bets, st[n], st[n + 1], io, bo), arb = bets.length > 0 && st[n] + st[n + 1] > 0 && lo > 0; logs.push({ r, offers, st, w, res, bal, arb, lo, hi }); bal = rnd(bal + res.net); show(logs.at(-1));
      };
      stage.append(msg, row(btn(L('Place bets and roll', 'Bahsi koy ve at') + ' ↵', () => go(), 'pri big'), btn(L('Skip round', 'Turu geç'), () => { fields.forEach((f) => { f.value = ''; }); go(); }, 'big'))); if (timed) tb.start(cfg.time, () => go(true)); if (!('ontouchstart' in window)) focus(fields[0]);
    };
    const show = (g) => {
      clear(stage); window.scrollTo(0, 0); const w = g.w, sn = C.SUITS4; let done = false; const cont = () => { if (done) return; done = true; next(); };
      stage.append(hud([L('Round', 'Tur'), `${g.r}/${cfg.rounds}`], [L('Balance', 'Bakiye'), fmt(bal, 0)]), h('div.cards', { 'data-nomath': '1' }, w.dice.map((x) => dieEl(x)), cardEl(w.cards[0], sn[w.cards[1]], { small: true }), cardEl(w.cards[2], sn[w.cards[3]], { small: true }), w.coins.map((c) => h('div.coin', c ? L('H', 'T') : L('T', 'Y')))), h('div.center', { style: { fontSize: '30px', fontWeight: 600 }, 'data-nomath': '1' }, pn(g.res.net, 2)), h('div.note.center', { 'data-nomath': '1' }, L(`Worst case was ${sg(g.lo, 0)}, best case ${sg(g.hi, 0)}.`, `En kötü durum ${sg(g.lo, 0)}, en iyi durum ${sg(g.hi, 0)} idi.`) + (g.arb ? L(' Every outcome was a profit!', ' Her sonuç kârlıydı!') : '')), row(btn((r >= cfg.rounds || bal < 1 ? L('Finish', 'Bitir') : L('Next round', 'Sonraki tur')) + ' ↵', cont, 'pri big')), oTable(g)); clock.key((e) => { if (e.key === 'Enter') { e.preventDefault(); cont(); } });
    };
    const oTable = (g) => h('div', { 'data-nomath': '1' }, scroll(table([L('Event', 'Olay'), L('Chance', 'Olasılık'), L('Fair', 'Adil'), L('Offered', 'Verilen'), 'Kelly', L('You', 'Sen'), ''], g.offers.map((o, i) => [LL(o.ev.l), pct(o.p, 1), fmt(o.fair, 2), h('span' + (o.edge > 1e-9 ? '.good' : o.edge < -1e-9 ? '.bad' : ''), fmt(o.odds, 2)), o.edge > 1e-9 ? fmt(C.kelly(o.p, o.odds) * g.bal, 0) : '–', g.st[i] || '–', o.ev.test(g.w) ? '✓' : '✗']), 'nums')));
    const end = () => {
      let earned = 0, avail = 0, fav = 0, took = 0; const eff = []; for (const g of logs) g.offers.forEach((o, i) => { if (o.edge > 1e-9) { avail += o.edge * 10; fav++; } if (g.st[i]) { earned += o.edge * 10; if (o.edge > 1e-9) { took++; const k = C.kelly(o.p, o.odds) * g.bal; eff.push(k > 0 ? clamp(1 - Math.abs(g.st[i] - k) / k, 0, 1) : 0); } } });
      const q = avail ? clamp((earned / avail) * 7, 0, 7) : 0, sz = eff.length ? ((3 * sum(eff)) / eff.length) * (took / fav) : 0, bn = cfg.rounds >= 9 ? 1.5 : cfg.rounds >= 7 ? 1 : cfg.rounds >= 5 ? 0.5 : 0, skill = q + sz + 0.5 * logs.filter((g) => g.arb).length + bn, pnl = rnd(bal - 1000);
      api.finish({ score: rnd(skill * pnl, 0), summary: h('div', row(stat('P&L', sg(pnl, 0), cls(pnl)[0]), stat(L('Skill', 'Beceri'), fmt(skill, 1)), stat(L('Good bets found', 'Bulunan iyi bahis'), `${took}/${fav}`), stat(L('Decisions', 'Karar'), fmt(q, 1) + '/7'), stat(L('Sizing', 'Boyutlama'), fmt(sz, 1) + '/3')), logs.map((g) => h('details.fold', h('summary', L(`Round ${g.r}: ${sg(g.res.net, 0)}`, `Tur ${g.r}: ${sg(g.res.net, 0)}`)), oTable(g)))) });
    };
    next();
  },
};

// ======================= 7. NEXT CARD BETTING =======================
export const nextCard = {
  id: 'next-card', mod: 'market', icon: '♦', name: ['Next Card Betting', 'Sıradaki Kart Bahsi'],
  blurb: ['Higher or lower, inside or outside, new suit or seen suit. Every dealt card stays visible: count the deck and size with Kelly.', 'Yüksek mi düşük mü, içeride mi dışarıda mı, yeni seri mi görülmüş mü. Dağıtılan her kart açık kalır: desteyi say, Kelly ile boyutla.'],
  scoreLabel: ['Balance × skill ÷ 10', 'Bakiye × beceri ÷ 10'], scoreDp: 0,
  presets: { easy: { suits: 2, time: 0, seen: true }, medium: { suits: 3, time: 30, seen: true }, hard: { suits: 4, time: 15, seen: false } },
  settings: [numS('suits', ['Suits in the deck (13 cards each)', 'Destedeki seri (her biri 13 kart)'], 1, 4, 3), numS('time', ['Time per bet (0 = off)', 'Bahis süresi (0 = kapalı)'], 0, 90, 30, ['s', 'sn']), bool('seen', ['Keep dealt cards visible', 'Dağıtılan kartlar açık kalsın'], true), bool('aceHi', ['Ace is high (off: low)', 'As yüksek (kapalı: düşük)'], true)],
  sum: (c) => L(`${13 * c.suits} cards · ${4 * c.suits} cycles`, `${13 * c.suits} kart · ${4 * c.suits} döngü`) + (c.time ? L(` · ${c.time} s per bet`, ` · bahis başı ${c.time} sn`) : ''),
  howto: () => rulesOf('nextcard'),
  run(stage, cfg, api) {
    const clock = api.clock, V = (c) => C.rankVal(c, cfg.aceHi), nm = (c) => rankLabel(c.v) + c.s, cycles = 4 * cfg.suits, kinds = cfg.suits > 1 ? ['hl', 'io', 'ns'] : ['hl', 'io'], timed = cfg.time > 0 && !api.practice, rl = rankLabel; let st = R.shuffle(C.newDeck(cfg.suits)), ref = st.shift(), cyc = 0, step = 0, bal = 1000, frac = 0.1, lastMsg = ''; const dealt = [[ref]], bets = [];
    const mk = () => {
      const cy = [ref, ...dealt[cyc].filter((c) => c !== ref)], k = kinds[step]; let s; if (k === 'hl') { const r = V(ref); s = [[L(`Higher than ${nm(ref)}`, `${nm(ref)} kartından yüksek`), (x) => V(x) > r], [L(`Lower than ${nm(ref)}`, `${nm(ref)} kartından düşük`), (x) => V(x) < r], [L('Same rank', 'Aynı değer'), (x) => V(x) === r, 1]]; }
      else if (k === 'io') { const a = V(ref), b = V(cy.at(-1)), lo = Math.min(a, b), hi = Math.max(a, b); s = [[L(`Inside ${rl(lo)}–${rl(hi)}`, `${rl(lo)}–${rl(hi)} arasında`), (x) => V(x) > lo && V(x) < hi], [L(`Outside ${rl(lo)}–${rl(hi)}`, `${rl(lo)}–${rl(hi)} dışında`), (x) => V(x) < lo || V(x) > hi], [lo === hi ? L(`Equal to ${rl(lo)}`, `${rl(lo)} ile eşit`) : L(`Equal to ${rl(lo)} or ${rl(hi)}`, `${rl(lo)} ya da ${rl(hi)} ile eşit`), (x) => V(x) === lo || V(x) === hi, 1]]; }
      else { const ss = [...new Set(cy.map((c) => c.s))]; s = [[L('A new suit this cycle', 'Bu döngüde yeni bir seri'), (x) => !ss.includes(x.s)], [L(`A suit already seen (${ss.join('')})`, `Görülmüş bir seri (${ss.join('')})`), (x) => ss.includes(x.s)]]; }
      return { k, s: s.map(([l, win, opt]) => ({ l, win, opt, p: st.filter(win).length / st.length })).filter((x) => !x.opt || x.p > 0) };
    };
    const next = () => {
      if (cyc >= cycles || !st.length || bal < 1) return end(); const B = mk(); let side = -1, done = false; clear(stage); const tb = timeBar(clock);
      stage.append(hud([L('Cycle', 'Döngü'), `${cyc + 1}/${cycles}`], [L('Balance', 'Bakiye'), fmt(bal, 0)], [L('Cards left', 'Kalan kart'), String(st.length)]), timed ? tb.el : '', h('div.nc-tb', { 'data-nomath': '1' }, (cfg.seen ? dealt : [[...new Set([ref, ...dealt[cyc]])]]).filter((x) => x.length).map((rw) => h('div.nc-r', rw.map((c) => h('span.nc' + (C.isRed(c) ? '.red' : '') + (c === ref ? '.ref' : ''), nm(c)))))), h('div.center.mm-msg', { role: 'status', 'data-nomath': '1' }, lastMsg));
      const bt = h('div.nc-sides', { 'data-nomath': '1' }), go = btn(L('Bet', 'Bahsi koy') + ' ↵', () => place(false), 'pri big'), am = h('b.mono'); const sl = h('input', { type: 'range', min: 1, max: 100, value: Math.round(frac * 100), 'aria-label': L('Stake, percent of balance', 'Bahis, bakiyenin yüzdesi'), oninput: () => { frac = +sl.value / 100; dA(); } }); const dA = () => { am.textContent = `${Math.round(frac * 100)}% = ${fmt(Math.floor(bal * frac), 0)}`; };
      const dS = () => { clear(bt); B.s.forEach((x, i) => bt.appendChild(h('button.btn.big' + (i === side ? '.sel' : ''), { 'aria-pressed': String(i === side), onclick: () => { side = i; dS(); } }, h('span.kbd', String(i + 1)), ' ' + x.l, api.practice ? h('span.note', ' ' + pct(x.p, 0)) : null))); go.disabled = side < 0; };
      const place = (skip) => {
        if (done || (!skip && side < 0)) return; done = true; tb.stop(); const c = st.shift(), s = skip ? null : B.s[side], stake = s ? Math.floor(bal * frac) : 0, won = s ? s.win(c) : null; bets.push({ cyc: cyc + 1, B, side: skip ? -1 : side, f: skip ? 0 : frac, c, won }); bal += won === null ? 0 : won ? stake : -stake;
        lastMsg = h('span' + (won === null ? '.dimc' : won ? '.good' : '.bad'), nm(c) + (won === null ? L(' · no bet', ' · bahis yok') : won ? L(` · won ${fmt(stake, 0)}`, ` · ${fmt(stake, 0)} kazandın`) : L(` · lost ${fmt(stake, 0)}`, ` · ${fmt(stake, 0)} kaybettin`))); dealt[cyc].push(c); if (++step >= kinds.length) { ref = c; step = 0; cyc++; dealt[cyc] = []; } next();
      };
      stage.append(h('div.center', h('b', B.k === 'hl' ? L('Next card: higher or lower?', 'Sıradaki kart: yüksek mi düşük mü?') : B.k === 'io' ? L('Next card: inside or outside?', 'Sıradaki kart: arada mı dışarıda mı?') : L('Next card: new suit or seen?', 'Sıradaki kart: yeni seri mi görülmüş mü?'))), bt, h('div.nc-st', { 'data-nomath': '1' }, sl, am), row(...[5, 10, 20, 40, 100].map((p) => btn(p + '%', () => { frac = p / 100; sl.value = p; dA(); }, 'sm'))), row(go, btn(L('No bet', 'Bahis yok') + ' (K)', () => place(true), 'big'))); dS(); dA();
      clock.key((e) => { if (e.ctrlKey || e.altKey || e.metaKey) return; const n = +e.key; if (n >= 1 && n <= B.s.length) { side = n - 1; dS(); } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); place(false); } else if (e.key.toLowerCase() === 'k') place(true); }); if (timed) tb.start(cfg.time, () => place(true));
    };
    const end = () => {
      const best = (b) => b.B.s.reduce((a, x) => (x.p > a.p ? x : a)), ops = bets.filter((b) => best(b).p > 0.5 + 1e-9), took = ops.filter((b) => b.side >= 0 && b.B.s[b.side].p > 0.5 + 1e-9), eff = ops.map((b) => { if (b.side < 0 || b.B.s[b.side].p <= 0.5) return 0; const f = 2 * b.B.s[b.side].p - 1; return clamp(1 - Math.abs(b.f - f) / f, 0, 1); }); const q = ops.length ? (3 * took.length) / ops.length : 3, sz = ops.length ? (7 * sum(eff)) / ops.length : 7, sk = q + sz + cfg.suits - 1;
      api.finish({ score: rnd((bal * sk) / 10, 0), summary: h('div', row(stat(L('Balance', 'Bakiye'), fmt(bal, 0)), stat(L('Skill', 'Beceri'), fmt(sk, 1)), stat(L('Right side taken', 'Doğru taraf'), `${took.length}/${ops.length}`), stat(L('Kelly sizing', 'Kelly boyutlama'), fmt(sz, 1) + '/7')), scroll(table([L('Cycle', 'Döngü'), L('Best side', 'En iyi taraf'), L('Chance', 'Olasılık'), 'Kelly', L('You', 'Sen'), L('Stake', 'Bahis'), L('Card', 'Kart'), ''], bets.map((b) => { const x = best(b); return [b.cyc, x.l, pct(x.p, 0), x.p > 0.5 ? pct(2 * x.p - 1, 0) : '–', b.side < 0 ? L('no bet', 'bahis yok') : b.B.s[b.side].l, b.side < 0 ? '–' : pct(b.f, 0), nm(b.c), b.won === null ? '' : b.won ? h('span.good', '✓') : h('span.bad', '✗')]; }), 'nums'))) });
    };
    next();
  },
};
