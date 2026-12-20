// Card Game + Market Making Dice Game: market TAKING against a quoting market maker
import { sideL, L, LL, h, clear, R, fmt, money, num, timeBar, btn, numInput, table, cardEl, dieEl, SUITS, rankLabel, flash, panel, stat, seg } from '../core.js';

const CARD_EVENTS = [
  { id: 'ge10', l: ['Only cards worth 10 or more this round', 'Bu tur sadece 10 ve üstü kartlar'], f: (c) => c.v >= 10 },
  { id: 'le7', l: ['Only cards worth 7 or less this round', 'Bu tur sadece 7 ve altı kartlar'], f: (c) => c.v <= 7 },
  { id: 'even', l: ['Only even cards this round', 'Bu tur sadece çift kartlar'], f: (c) => c.v % 2 === 0 },
  { id: 'odd', l: ['Only odd cards this round', 'Bu tur sadece tek kartlar'], f: (c) => c.v % 2 === 1 },
  { id: 'red', l: ['Only red cards this round', 'Bu tur sadece kırmızı kartlar'], f: (c) => c.s === '♥' || c.s === '♦' },
  { id: 'black', l: ['Only black cards this round', 'Bu tur sadece siyah kartlar'], f: (c) => c.s === '♠' || c.s === '♣' },
  { id: 'worth', l: null, f: () => true, worth: true },
];
const DICE_EVENTS = [
  { id: '56', l: ['Only dice showing 5 or 6 this round', 'Bu tur zarlar sadece 5 veya 6 gelir'], faces: [5, 6] },
  { id: '12', l: ['Only dice showing 1 or 2 this round', 'Bu tur zarlar sadece 1 veya 2 gelir'], faces: [1, 2] },
  { id: '16', l: ['Only dice showing 1 and 6 this round', 'Bu tur zarlar sadece 1 veya 6 gelir'], faces: [1, 6] },
  { id: 'ev', l: ['Only dice showing even numbers (2, 4, 6) this round', 'Bu tur sadece çift sayılar (2, 4, 6)'], faces: [2, 4, 6] },
  { id: 'od', l: ['Only dice showing odd numbers (1, 3, 5) this round', 'Bu tur sadece tek sayılar (1, 3, 5)'], faces: [1, 3, 5] },
  { id: 'one7', l: ['A die showing 1 is worth 7 this round', 'Bu tur 1 gelen zar 7 değerindedir'], faces: [1, 2, 3, 4, 5, 6], map: { 1: 7 } },
];

// v1.8: pure helper (tested against an independent oracle): eligible deck after removing the visible cards
export function cardRest(deck, known, value = (c) => c.v) { const rest = deck.filter((c) => !known.some((k) => k.v === c.v && k.s === c.s)); const restVals = rest.map(value).sort((a, b) => a - b); return { rest, restVals, meanRest: restVals.reduce((a, b) => a + b, 0) / restVals.length }; }
export const cardEV = (deck, known, hiddenN, value = (c) => c.v) => known.reduce((a, c) => a + value(c), 0) + hiddenN * cardRest(deck, known, value).meanRest;
function fullDeck() { const d = []; for (const s of SUITS) for (let v = 2; v <= 14; v++) d.push({ v, s }); return d; }

// Build one round. Returns {items:[{val, face, hidden}], ev, max, min, event, evText}
function dealCards(n, hiddenN, events) {
  let deck = fullDeck(); let ev = null; let worth = null;
  if (events && R.chance(0.45)) {
    ev = R.pick(CARD_EVENTS);
    if (ev.worth) { worth = { from: R.int(2, 14), to: R.pick([0, 1, 5, 10, 15, 20, 25]) }; }
    else deck = deck.filter(ev.f);
  }
  const value = (c) => (worth && c.v === worth.from ? worth.to : c.v);
  const drawn = R.sample(deck, n);
  const hidIdx = new Set(R.sample([...Array(n).keys()], hiddenN));
  const items = drawn.map((c, i) => ({ c, val: value(c), hidden: hidIdx.has(i) }));
  const known = drawn.filter((_, i) => !hidIdx.has(i));
  const { restVals, meanRest } = cardRest(deck, known, value);
  const visSum = items.filter((x) => !x.hidden).reduce((a, x) => a + x.val, 0);
  const maxH = restVals.slice(-hiddenN).reduce((a, b) => a + b, 0);
  const minH = restVals.slice(0, hiddenN).reduce((a, b) => a + b, 0);
  const evText = ev ? (ev.worth ? L(`Card ${rankLabel(worth.from)} is worth ${worth.to} this round`, `Bu tur ${rankLabel(worth.from)} kartı ${worth.to} değerinde`) : LL(ev.l)) : null;
  return { items, ev: visSum + hiddenN * meanRest, max: visSum + maxH, min: visSum + minH, total: items.reduce((a, x) => a + x.val, 0), evText, kind: 'card' };
}
function rollDice(n, hiddenN, events) {
  let faces = [1, 2, 3, 4, 5, 6], map = {}, ev = null;
  if (events && R.chance(0.45)) { ev = R.pick(DICE_EVENTS); faces = ev.faces; map = ev.map || {}; }
  const val = (f) => map[f] ?? f;
  const rolls = Array.from({ length: n }, () => R.pick(faces));
  const hidIdx = new Set(R.sample([...Array(n).keys()], hiddenN));
  const items = rolls.map((f, i) => ({ f, val: val(f), hidden: hidIdx.has(i) }));
  const vals = faces.map(val); const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const visSum = items.filter((x) => !x.hidden).reduce((a, x) => a + x.val, 0);
  return { items, ev: visSum + hiddenN * mean, max: visSum + hiddenN * Math.max(...vals), min: visSum + hiddenN * Math.min(...vals), total: items.reduce((a, x) => a + x.val, 0), evText: ev ? LL(ev.l) : null, kind: 'dice' };
}
function itemEl(r, x, reveal) {
  if (r.kind === 'card') return cardEl(x.c.v, x.c.s, { hidden: x.hidden && !reveal });
  return dieEl(x.f, { hidden: x.hidden && !reveal });
}

// ---------- pure scoring rules (shared by the game, the calculator, the what-if simulator and the tests) ----------
export const TAKER_START = 500, TAKER_PEN = 50;
export const takerPnl = (side, units, bid, ask, total) => (side === 'buy' ? units * (total - ask) : side === 'sell' ? units * (bid - total) : 0);
export const takerExp = (side, units, bid, ask, ev) => (side === 'buy' ? units * (ev - ask) : side === 'sell' ? units * (bid - ev) : 0);
// buy: units × ask ≤ balance; sell: units × (largest possible total − bid) ≤ balance
export const takerLimit = (side, units, bid, ask, bal, max) => (side === 'buy' ? { ok: units * ask <= bal, need: units * ask } : side === 'sell' ? { ok: units * (max - bid) <= bal, need: units * (max - bid) } : { ok: true, need: 0 });
export const takerMaxUnits = (side, bid, ask, bal, max) => (side === 'buy' ? Math.floor(bal / ask) : max - bid > 0 ? Math.floor(bal / (max - bid)) : Infinity);
// wrong P&L answer: the round's profit is lost and 50 is charged (a loss still counts)
export const takerApplied = (pnl, answerOk) => (answerOk ? pnl : Math.min(pnl, 0) - TAKER_PEN);
export const takerBest = (ev, bid, ask) => (ev - ask > 0.05 ? 'buy' : bid - ev > 0.05 ? 'sell' : 'skip');

function makeTaker(kind) {
  const isCard = kind === 'card';
  return {
    id: isCard ? 'card-game' : 'dice-game', mod: 'market', icon: isCard ? '♠' : '⚄',
    name: isCard ? ['Card Game', 'Kart Oyunu'] : ['Market Making Dice Game', 'Zar Piyasa Yapıcılık Oyunu'],
    blurb: isCard ? ['Market taking: a market maker quotes on a hand of mostly hidden cards. Work out the expected value and buy, sell or skip before time runs out.', 'Piyasa alıcılığı: piyasa yapıcı çoğu kapalı bir kart eline fiyat verir. Beklenen değeri bul, süre bitmeden al, sat ya da geç.']
      : ['Trade against a market maker quoting on a set of dice, some hidden. Size within your balance, track your P&L.', 'Bir kısmı kapalı zarlara fiyat veren piyasa yapıcıya karşı işlem yap. Bakiyene göre boyutlandır, K/Z\'ni takip et.'],
    scoreLabel: ['P&L (start 500)', 'K/Z (başlangıç 500)'], scoreDp: 0,
    presets: isCard ? {
      easy: { rounds: 6, n: 3, hid: 1, time: 25, showBal: true, events: false },
      medium: { rounds: 8, n: 4, hid: 2, time: 15, showBal: true, events: true },
      hard: { rounds: 8, n: 5, hid: 3, time: 8, showBal: false, events: true },
    } : {
      easy: { rounds: 5, n: 4, hid: 2, time: 25, showBal: true, events: false, flash: false },
      medium: { rounds: 5, n: 6, hid: 3, time: 15, showBal: true, events: true, flash: false },
      hard: { rounds: 6, n: 8, hid: 4, time: 10, showBal: false, events: true, flash: true },
    },
    settings: [
      { k: 'rounds', l: ['Rounds', 'Tur'], t: 'num', min: 3, max: 30, def: 8 },
      { k: 'n', l: isCard ? ['Cards', 'Kart'] : ['Dice', 'Zar'], t: 'num', min: 2, max: isCard ? 8 : 10, def: 4 },
      { k: 'hid', l: ['Hidden', 'Kapalı'], t: 'num', min: 1, max: isCard ? 7 : 9, def: 2 },
      { k: 'time', l: ['Time to trade', 'İşlem süresi'], t: 'num', min: 4, max: 90, def: 15, unit: ['s', 'sn'] },
      { k: 'showBal', l: ['Show balance', 'Bakiyeyi göster'], t: 'bool', def: true },
      { k: 'events', l: ['Market events', 'Piyasa olayları'], t: 'bool', def: true },
      { k: 'quoteLayout', l: ['Trade buttons', 'İşlem düğmeleri'], t: 'seg', o: [{ v: 'price', l: ['Under the prices (Sell | Buy)', 'Fiyatların altında (Sat | Al)'] }, { v: 'classic', l: ['Classic row (Buy · Sell · Skip)', 'Klasik sıra (Al · Sat · Geç)'] }], def: 'price' },
      ...(isCard ? [] : [{ k: 'flash', l: ['Dice flash 5 s at reveal (add them up)', 'Açılışta zarlar 5 sn görünür (topla)'], t: 'bool', def: false }]),
    ],
    howto: () => h('div',
      h('p', L(`Each round you see ${isCard ? 'a hand of cards (2–10 at face value, J=11, Q=12, K=13, A=14)' : 'a set of six-sided dice'}. Some are face up, the rest hidden. The market maker quotes "bid at ask". The settlement price is the SUM of all ${isCard ? 'card values' : 'dice'} once everything is revealed.`,
        `Her tur ${isCard ? 'bir kart eli (2–10 kendi değeri, J=11, Q=12, K=13, A=14)' : 'bir grup altı yüzlü zar'} görürsün. Bir kısmı açık, kalanı kapalıdır. Piyasa yapıcı "alış / satış" kotasyonu verir. Uzlaşma fiyatı, hepsi açıldığında ${isCard ? 'kart değerlerinin' : 'zarların'} TOPLAMIDIR.`)),
      h('ol',
        h('li', L('Estimate the expected total: visible sum + hidden count × average value still possible.', 'Beklenen toplamı tahmin et: açık toplam + kapalı adet × hâlâ mümkün olan ortalama değer.')),
        h('li', L('If EV > ask, BUY at the ask. If EV < bid, SELL at the bid. Otherwise skip.', 'BD > satış fiyatı ise satıştan AL. BD < alış fiyatı ise alıştan SAT. Aksi halde geç.')),
        h('li', L('Pick the size. Buy: units × ask ≤ balance. Sell: your balance must cover the worst case: units × (largest possible total − bid). An order over the limit is forfeited and costs 50.', 'Miktarı seç. Alım: adet × satış ≤ bakiye. Satım: bakiye en kötü durumu karşılamalı: adet × (mümkün en büyük toplam − alış). Limiti aşan emir iptal edilir ve 50 ceza yazılır.')),
        h('li', L('After the reveal, type your exact P&L for the round. A wrong answer loses the round\'s profit and costs 50.', 'Açılıştan sonra turdaki K/Z\'ni tam olarak yaz. Yanlış cevap turun kârını siler ve 50 ceza yazar.'))),
      h('p', L('Market events change the deck for one round, so they change both the EV and the worst case.', 'Piyasa olayları bir tur için desteyi değiştirir. Hem BD hem en kötü durum değişir.')),
      h('div.tip', h('b', L('Strategy. ', 'Strateji. ')), isCard
        ? L('A full deck averages 8 per card. With visible cards removed, the hidden average is (416 − visible sum)/(52 − visible count). Size up when the edge (EV − ask) is large relative to the hidden-card uncertainty, but always check the sell limit, which uses Aces (14) for every hidden card.',
          'Tam deste kart başına ortalama 8 verir. Açık kartlar çıkınca kapalı ortalama (416 − açık toplam)/(52 − açık adet) olur. Kenar (BD − satış) kapalı kartların belirsizliğine göre büyükse miktarı artır. Ama satış limitini mutlaka kontrol et: her kapalı kart As (14) sayılır.')
        : L('One fair die averages 3.5 (variance 35/12 ≈ 2.92). n hidden dice add 3.5n with standard deviation √(2.92n). Under an event, average the allowed faces: {5,6} → 5.5, evens → 4, odds → 3, {1,6} → 3.5, and "1 is worth 7" → 4.5.',
          'Tek zarın ortalaması 3.5\'tir (varyans 35/12 ≈ 2.92). n kapalı zar 3.5n ekler, standart sapma √(2.92n). Olay varsa izin verilen yüzlerin ortalamasını al: {5,6} → 5.5, çiftler → 4, tekler → 3, {1,6} → 3.5, "1 = 7" → 4.5.')),
      h('div.tip', L('Expected profit of a buy = units × (EV − ask). Of a sell = units × (bid − EV). The review shows the EV-optimal action every round.', 'Alımın beklenen kârı = adet × (BD − satış). Satımın = adet × (alış − BD). Sonuç ekranı her tur için BD\'ye göre en iyi hamleyi gösterir.')),
    ),
    run(stage, cfg, api) {
      const clock = api.clock; let bal = TAKER_START; let round = 0; const log = [];
      const deal = () => (isCard ? dealCards(cfg.n, Math.min(cfg.hid, cfg.n), cfg.events) : rollDice(cfg.n, Math.min(cfg.hid, cfg.n), cfg.events));
      const next = () => {
        round++; if (round > cfg.rounds) return end();
        const r = deal();
        // MM quote: noisy around EV, sometimes with large edge
        const sd = 1.2 + 0.9 * Math.sqrt(cfg.hid) * (isCard ? 1.6 : 1);
        const centre = r.ev + R.normal() * sd;
        const spread = R.int(1, isCard ? 4 : 3);
        const bid = Math.round(centre - spread / 2); const ask = bid + spread;
        let units = 1, side = null;
        clear(stage);
        const tb = timeBar(clock);
        stage.appendChild(h('div.hud', h('span', L('Round ', 'Tur '), h('b', `${round}/${cfg.rounds}`)), h('span.sp'),
          h('span', L('Balance ', 'Bakiye '), h('b', cfg.showBal ? fmt(bal, 0) : '•••'))));
        stage.appendChild(tb.el);
        stage.appendChild(h('div.cards', { style: { margin: '18px 0 10px' } }, r.items.map((x) => itemEl(r, x, false))));
        if (r.evText) stage.appendChild(h('div.center', h('span.badge.a', '⚡ ' + r.evText)));
        const priceLay = (cfg.quoteLayout || 'price') === 'price';
        // v1.8: each action sits under the price it trades at (Sell hits the bid, Buy lifts the ask); text + arrow, not colour alone
        const qSell = h('button.btn.sell.big.q-act', { onclick: () => act('sell'), 'aria-label': L(`Sell at ${bid}, key S`, `${bid} fiyattan sat, tuş S`) }, L(`Sell ${bid}`, `Sat ${bid}`), h('span.kbd', 'S'));
        const qBuy = h('button.btn.buy.big.q-act', { onclick: () => act('buy'), 'aria-label': L(`Buy at ${ask}, key B`, `${ask} fiyattan al, tuş B`) }, L(`Buy ${ask}`, `Al ${ask}`), h('span.kbd', 'B'));
        stage.appendChild(h('div.center', { style: { margin: '12px 0' } }, h('div.dimc', L('Market maker quote', 'Piyasa yapıcı kotasyonu')),
          priceLay ? h('div.quote2', { 'data-nomath': '1' }, h('div.qside', h('i', L('BID · you sell here ↘', 'ALIŞ · burada satarsın ↘')), h('b.good', String(bid)), qSell), h('div.qside', h('i', L('ASK · you buy here ↗', 'SATIŞ · burada alırsın ↗')), h('b.bad', String(ask)), qBuy))
            : h('div.q-big', h('span.good', String(bid)), h('span.dimc', L(' at ', ' / ')), h('span.bad', String(ask))),
          h('div.note', L('bid at ask · you buy at the ask, sell at the bid', 'alış / satış · satıştan alır, alıştan satarsın'))));
        const sizes = h('div.row', { style: { justifyContent: 'center' } });
        const custom = numInput(L('custom', 'özel'), null, { mode: 'numeric' }); custom.style.width = '90px';
        const drawSizes = () => { clear(sizes); for (const u of [1, 5, 10, 20]) sizes.appendChild(btn(String(u), () => { units = u; custom.value = ''; drawSizes(); }, units === u ? 'sel sm' : 'sm')); sizes.appendChild(custom); };
        custom.addEventListener('input', () => { const v = Math.floor(num(custom.value)); if (v > 0) units = v; });
        drawSizes();
        stage.appendChild(h('div.center', h('div.dimc', L('Order amount', 'Emir miktarı')), sizes));
        function act(s) { if (side) return; side = s; tb.stop(); settle(r, bid, ask, s, units); }
        if (priceLay) stage.appendChild(h('div.row', { style: { justifyContent: 'center', marginTop: '10px' } }, h('button.btn.big', { onclick: () => act('skip') }, L('Pass', 'Pas'), h('span.kbd', 'K'))));
        else stage.appendChild(h('div.row', { style: { justifyContent: 'center', marginTop: '12px' } },
          btn(L('Buy ↗', 'Al ↗'), () => act('buy'), 'buy big'), btn(L('Sell ↘', 'Sat ↘'), () => act('sell'), 'sell big'), btn(L('Skip ⏭', 'Geç ⏭'), () => act('skip'), 'big')));
        stage.appendChild(h('div.note.center', { style: { marginTop: '8px' }, 'data-nomath': '1' }, L(`Keys: S sell at ${bid} · B buy at ${ask} · K pass (quantity above)`, `Tuşlar: S ${bid} fiyattan sat · B ${ask} fiyattan al · K pas (adet yukarıda)`)));
        if (cfg.hint) { const vis = r.items.filter((x) => !x.hidden); const hidN = r.items.length - vis.length; const visSum = vis.reduce((a, x) => a + x.val, 0);
          stage.appendChild(h('div.panel.sandbox-hint', h('div.panel-h', L('Sandbox analysis (hidden in scored play)', 'Kum havuzu analizi (puanlı oyunda gizli)')), h('div.kv', h('span', L('Visible sum', 'Açık toplam')), h('b', String(visSum)), h('span', L('Hidden items', 'Kapalı adet')), h('b', String(hidN)), h('span', L('Average still possible per hidden item', 'Kapalı başına hâlâ mümkün ortalama')), h('b', fmt((r.ev - visSum) / Math.max(1, hidN), 3)), h('span', 'EV'), h('b.warn', fmt(r.ev, 2)), h('span', L('Largest possible total', 'Mümkün en büyük toplam')), h('b', String(r.max)), h('span', L('Expected edge: buy / sell per unit', 'Birim beklenen kenar: al / sat')), h('b', `${fmt(r.ev - ask, 2, { plus: true })} / ${fmt(bid - r.ev, 2, { plus: true })}`), h('span', L('Max units: buy / sell', 'En çok adet: al / sat')), h('b', `${takerMaxUnits('buy', bid, ask, bal, r.max)} / ${takerMaxUnits('sell', bid, ask, bal, r.max)}`)))); }
        if (log.length) stage.appendChild(h('details.fold.blotter', h('summary', L(`Trade blotter (${log.length})`, `İşlem defteri (${log.length})`)), h('div', table([L('Rd', 'Tur'), L('Side', 'Yön'), L('Qty', 'Adet'), L('Price', 'Fiyat'), 'P&L'], log.map((x) => [String(x.round), sideL(x.side), x.side === 'buy' || x.side === 'sell' ? String(x.units) : '–', x.side === 'buy' ? String(x.ask) : x.side === 'sell' ? String(x.bid) : '–', fmt(x.pnlApplied ?? 0, 0, { plus: true })]), 'nums'))));
        clock.key((e) => { if (side) return; const k = e.key.toLowerCase(); if (k === 'b') act('buy'); else if (k === 's') act('sell'); else if (k === 'k') act('skip'); });
        if (!cfg.noTimer) tb.start(cfg.time, () => act('timeout'));
      };
      const settle = async (r, bid, ask, side, units) => {
        let valid = true, pnl = 0, reason = ''; const lim = takerLimit(side, units, bid, ask, bal, r.max);
        if (side === 'buy' && !lim.ok) { valid = false; reason = L(`Buy limit: ${units} × ${ask} = ${units * ask} > balance ${fmt(bal, 0)}`, `Alım limiti: ${units} × ${ask} = ${units * ask} > bakiye ${fmt(bal, 0)}`); }
        if (side === 'sell' && !lim.ok) { valid = false; reason = L(`Sell limit: ${units} × (${r.max} − ${bid}) = ${lim.need} > balance ${fmt(bal, 0)}`, `Satış limiti: ${units} × (${r.max} − ${bid}) = ${lim.need} > bakiye ${fmt(bal, 0)}`); }
        if (valid) pnl = takerPnl(side, units, bid, ask, r.total);
        const best = takerBest(r.ev, bid, ask);
        const rec = { round: log.length + 1, bid, ask, ev: r.ev, max: r.max, min: r.min, total: r.total, side, units, valid, pnl, best, evText: r.evText, balBefore: bal, edge: takerExp(side, units, bid, ask, r.ev), items: r.items.map((x) => (r.kind === 'card' ? { v: x.c.v, s: x.c.s, val: x.val, h: x.hidden ? 1 : 0 } : { f: x.f, val: x.val, h: x.hidden ? 1 : 0 })), kind: r.kind };
        clear(stage);
        stage.appendChild(h('div.hud', h('span', L('Round ', 'Tur '), h('b', `${round}/${cfg.rounds}`)), h('span.sp'), h('span', L('Balance ', 'Bakiye '), h('b', cfg.showBal ? fmt(bal, 0) : '•••'))));
        const cardsBox = h('div.cards', { style: { margin: '18px 0 10px' } }, r.items.map((x) => itemEl(r, x, true)));
        stage.appendChild(cardsBox);
        const sideTxt = side === 'buy' ? L(`You bought ${units} at ${ask}.`, `${ask} fiyattan ${units} adet aldın.`) : side === 'sell' ? L(`You sold ${units} at ${bid}.`, `${bid} fiyattan ${units} adet sattın.`) : side === 'skip' ? L('You passed (your choice): no trade, no P&L question.', 'Pas geçtin (kendi kararın): işlem yok, K/Z sorusu yok.') : L('Time ran out: no trade, no P&L question.', 'Süre doldu: işlem yok, K/Z sorusu yok.');
        stage.appendChild(h('div.center', h('div', sideTxt), !valid ? h('div.bad', L('Order over the limit: forfeited, −50. ', 'Limit aşıldı: emir iptal, −50. ') + reason) : null));
        if (!valid) { bal -= TAKER_PEN; rec.pnlApplied = -TAKER_PEN; log.push(rec); return clock.after(2600, next); }
        if (side === 'skip' || side === 'timeout') { rec.pnlApplied = 0; rec.answer = null; log.push(rec); stage.appendChild(h('div.center.dimc', L(`Total was ${r.total}.`, `Toplam ${r.total} idi.`))); return clock.after(1800, next); }
        if (!isCard && cfg.flash) {
          stage.appendChild(h('div.center.warn', L('Every die is showing for 5 seconds: add up the total', 'Her zar 5 saniye görünüyor: toplamı hesapla')));
          await clock.wait(5000);
          for (const d of cardsBox.children) d.replaceWith(dieEl(0, { hidden: true }));
        }
        const inp = numInput(L('your P&L', 'K/Z\'n'), () => submit(), { mode: 'text' });
        const submit = () => {
          const v = num(inp.value); if (!isFinite(v)) { flash(inp, 'bad'); return; }
          const ok = Math.abs(v - pnl) < 1e-9; rec.answer = ok; rec.given = v;
          rec.pnlApplied = takerApplied(pnl, ok); bal += rec.pnlApplied; log.push(rec);
          clear(qbox);
          qbox.appendChild(h('div', ok ? h('span.good', L('Correct. ', 'Doğru. ') + fmt(pnl, 0, { plus: true })) : h('span.bad', L(`Wrong: it was ${fmt(pnl, 0, { plus: true })} (total ${r.total}). −50 and no profit.`, `Yanlış: doğrusu ${fmt(pnl, 0, { plus: true })} (toplam ${r.total}). −50 ve kâr yok.`))));
          clock.after(ok ? 1300 : 2800, next);
        };
        const qbox = h('div.center', { style: { marginTop: '10px' } }, h('div', L('What was your profit or loss this round?', 'Bu turdaki kâr/zararın neydi?')),
          h('div.note', L('Exact answers only. Use a minus sign for losses.', 'Sadece tam cevap. Zarar için eksi işareti kullan.')), h('div.row', inp, btn(L('Submit', 'Gönder'), submit, 'pri')));
        stage.appendChild(qbox); setTimeout(() => inp.focus(), 50);
      };
      const end = () => {
        const totalEdge = log.reduce((a, r) => a + r.edge, 0); const totalPnl = log.reduce((a, r) => a + (r.valid && (r.side === 'buy' || r.side === 'sell') ? r.pnl || 0 : 0), 0); // trade P&L only (excludes P&L-answer penalties)
        const cls = (r) => { const traded = r.side === 'buy' || r.side === 'sell';
          if (!traded) { const to = r.side === 'timeout'; return r.best === 'skip' ? ['g', to ? L('Time up · passing was right', 'Süre doldu · pas doğruydu') : L('Correct pass', 'Doğru pas')] : ['w', to ? L('Time up · missed edge', 'Süre doldu · kaçan kenar') : L('Pass · missed edge', 'Pas · kaçan kenar')]; }
          if (!r.valid) return ['r', L('Invalid size', 'Geçersiz adet')];
          const good = r.edge > 0, fav = (r.pnl || 0) > 0;
          return good ? (fav ? ['g', L('Good decision · favourable outcome', 'İyi karar · olumlu sonuç')] : ['g', L('Good decision · unfavourable outcome', 'İyi karar · olumsuz sonuç')]) : fav ? ['w', L('Poor decision · lucky outcome', 'Zayıf karar · şanslı sonuç')] : ['r', L('Poor decision · unfavourable outcome', 'Zayıf karar · olumsuz sonuç')]; };
        const counts = {}; log.forEach((r) => { const k = cls(r)[1]; counts[k] = (counts[k] || 0) + 1; });
        const rows = log.map((r) => [String(r.round), `${r.bid} / ${r.ask}${r.evText ? ' ⚡' : ''}`, fmt(r.ev, 2), String(r.total),
          h('span', r.side === 'timeout' ? L('Time up', 'Süre doldu') : r.side === 'skip' ? L('Pass', 'Pas') : (sideL(r.side) + (r.side === 'buy' || r.side === 'sell' ? ' ×' + r.units : '')), !r.valid ? h('span.bad', ' ✗') : null),
          h('span' + (r.best === r.side ? '.good' : '.warn'), sideL(r.best)), fmt(r.edge, 1, { plus: true }), h('span' + (r.pnlApplied >= 0 ? '.good' : '.bad'), fmt(r.pnlApplied, 0, { plus: true })), r.answer === false ? h('span.bad', L('✗ wrong', '✗ yanlış')) : r.answer === true ? h('span.good', L('✓ right', '✓ doğru')) : h('span.dimc', L('not asked', 'sorulmadı')), h('span.' + { g: 'good', w: 'warn', r: 'bad' }[cls(r)[0]], { style: { fontFamily: 'var(--sans)', fontSize: '11.5px' } }, cls(r)[1])]);
        api.finish({
          score: bal - TAKER_START, rounds: log.map((r) => ({ ...r, edge: +r.edge.toFixed(3), ev: +r.ev.toFixed(4) })), meta: { kind, start: TAKER_START },
          summary: h('div',
            h('div.row', { style: { gap: '20px', justifyContent: 'center' } }, stat(L('Final balance', 'Son bakiye'), fmt(bal, 0), 'a'), stat(L('Expected edge taken', 'Alınan beklenen kenar'), fmt(totalEdge, 1, { plus: true }), totalEdge >= 0 ? 'g' : 'r'),
              stat(L('P&L answers', 'K/Z cevapları'), (() => { const asked = log.filter((r) => r.answer != null).length; return asked ? L(`${log.filter((r) => r.answer === true).length} right of ${asked}`, `${log.filter((r) => r.answer === true).length} doğru / ${asked} soru`) : L('not asked (no trades)', 'sorulmadı (işlem yok)'); })()), stat(L('Luck (trade P&L − exp. edge)', 'Şans (işlem K/Z − bekl. kenar)'), fmt(totalPnl - totalEdge, 1, { plus: true }))),
            h('div.note', { style: { textAlign: 'center', marginTop: '6px' } }, L('Decisions are judged ex ante (expected value with the information you had), never by the revealed outcome.', 'Kararlar sonuca göre değil, elindeki bilgiyle beklenen değere göre (ex ante) değerlendirilir.')),
            h('div.chips', { style: { justifyContent: 'center' } }, Object.entries(counts).map(([k, v]) => h('span.chip', `${k}: ${v}`))),
            h('div', { style: { overflowX: 'auto', marginTop: '10px' } }, table([L('Rd', 'Tur'), L('Quote', 'Kotasyon'), 'EV', L('Total', 'Toplam'), L('You', 'Sen'), L('Best', 'En iyi'), L('Exp. edge', 'Bekl. kenar'), 'P&L', L('P&L answer', 'K/Z cevabı'), L('Decision quality', 'Karar kalitesi')], rows, 'nums')),
            takerWhatIf(log, isCard)),
        });
      };
      next();
    },
  };
}
export const cardGame = makeTaker('card');
export const diceGame = makeTaker('dice');
export { dealCards, fullDeck, CARD_EVENTS };

// ---------- What-if simulator: replay one stored round with different decisions ----------
export function takerWhatIf(log, isCard) {
  if (!log.length) return null; const box = h('div'); let k = 0; const v = {};
  const reset = () => { const r = log[k]; Object.assign(v, { side: r.side === 'buy' || r.side === 'sell' ? r.side : 'buy', units: r.units || 1, bid: r.bid, ask: r.ask, avgHidden: (r.ev - r.items.filter((x) => !x.h).reduce((a, x) => a + x.val, 0)) / Math.max(1, r.items.filter((x) => x.h).length) }); };
  const draw = () => { clear(box); const r = log[k]; const visSum = r.items.filter((x) => !x.h).reduce((a, x) => a + x.val, 0), hidN = r.items.filter((x) => x.h).length; const ev = visSum + hidN * v.avgHidden;
    const lim = takerLimit(v.side, v.units, v.bid, v.ask, r.balBefore, r.max); const expP = takerExp(v.side, v.units, v.bid, v.ask, ev), real = lim.ok ? takerPnl(v.side, v.units, v.bid, v.ask, r.total) : -TAKER_PEN;
    const sl = (key, lo, hi, step = 1) => h('input', { type: 'range', min: lo, max: hi, step, value: v[key], oninput: (e) => { v[key] = +e.target.value; draw(); } });
    box.append(h('div.row', h('span', L('Round', 'Tur')), seg(log.map((x, i) => ({ v: i, l: [String(x.round), String(x.round)] })), k, (x) => { k = x; reset(); draw(); })),
      h('div.whatif', h('div', h('div.f-row', h('span.fl', L('Decision', 'Karar')), seg([{ v: 'buy', l: ['Buy', 'Al'] }, { v: 'sell', l: ['Sell', 'Sat'] }, { v: 'skip', l: ['Skip', 'Geç'] }], v.side, (x) => { v.side = x; draw(); })),
        h('div.f-row', h('span.fl', L('Size', 'Adet') + ' ' + v.units), sl('units', 1, 40)), h('div.f-row', h('span.fl', L('Bid', 'Alış') + ' ' + v.bid), sl('bid', r.bid - 10, r.bid + 10)), h('div.f-row', h('span.fl', L('Ask', 'Satış') + ' ' + v.ask), sl('ask', r.ask - 10, r.ask + 10)),
        h('div.f-row', h('span.fl', L('Assumed average per hidden item', 'Kapalı başına varsayılan ortalama') + ' ' + fmt(v.avgHidden, 2)), sl('avgHidden', 0, isCard ? 25 : 7, 0.05))),
        h('div.kv', h('span', L('Original decision', 'Orijinal karar')), h('b', `${sideL(r.side)}${r.side === 'buy' || r.side === 'sell' ? ' ×' + r.units : ''} @ ${r.bid}/${r.ask}`), h('span', L('EV under this assumption', 'Bu varsayımla BD')), h('b', fmt(ev, 2)), h('span', L('Balance check', 'Bakiye kontrolü')), h('b' + (lim.ok ? '.good' : '.bad'), lim.ok ? L(`OK (${fmt(lim.need, 0)} ≤ ${fmt(r.balBefore, 0)})`, `Tamam (${fmt(lim.need, 0)} ≤ ${fmt(r.balBefore, 0)})`) : L(`over the limit (${fmt(lim.need, 0)} > ${fmt(r.balBefore, 0)}): −50`, `limit aşıldı (${fmt(lim.need, 0)} > ${fmt(r.balBefore, 0)}): −50`)),
          h('span', L('Expected P&L (decision quality)', 'Beklenen K/Z (karar kalitesi)')), h('b' + (expP >= 0 ? '.good' : '.bad'), fmt(expP, 2, { plus: true })), h('span', L('Realised P&L with the actual total', 'Gerçek toplamla K/Z')) , h('b' + (real >= 0 ? '.good' : '.bad'), fmt(real, 0, { plus: true }) + ` (${L('total', 'toplam')} ${r.total})`),
          h('span', L('Opportunity cost vs best EV action', 'En iyi BD hamlesine göre fırsat maliyeti')), h('b', fmt(Math.max(takerExp('buy', v.units, v.bid, v.ask, ev), takerExp('sell', v.units, v.bid, v.ask, ev), 0) - expP, 2)))),
      h('div.note', L('Expected P&L uses only what was known before the reveal (and your probability assumption); the realised P&L uses the actual total. A changed bid or ask assumes the market maker would have shown that quote; nothing else about the round changes.', 'Beklenen K/Z sadece açılıştan önce bilineni (ve olasılık varsayımını) kullanır; gerçek K/Z gerçek toplamı kullanır. Değiştirilmiş alış ya da satış, piyasa yapıcının bu kotasyonu vereceğini varsayar; turun başka hiçbir şeyi değişmez.'))); };
  reset(); draw(); return h('details.fold', h('summary', L('What-if simulator', 'Ya şöyle olsaydı simülatörü')), box);
}
