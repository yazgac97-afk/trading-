// ETF Arbitrage, Event Contracts, Higher or Lower
import { sideL, L, LL, h, clear, R, fmt, money, num, pct, timeBar, btn, numInput, table, cardEl, SUITS, flash, stat, seg , dq, dqChips } from '../core.js';

// ======================= ETF ARBITRAGE =======================
const BASKETS = [
  { n: ['Big Tech basket', 'Büyük Teknoloji sepeti'], t: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'NVDA'], p: [80, 420] },
  { n: ['US Banks basket', 'ABD Bankaları sepeti'], t: ['JPM', 'BAC', 'GS', 'MS', 'C', 'WFC'], p: [30, 480] },
  { n: ['Energy basket', 'Enerji sepeti'], t: ['XOM', 'CVX', 'COP', 'SLB', 'EOG'], p: [40, 160] },
  { n: ['BIST 30 mini basket', 'BIST 30 mini sepet'], t: ['THYAO', 'ASELS', 'GARAN', 'AKBNK', 'KCHOL', 'BIMAS', 'EREGL', 'SISE'], p: [20, 520] },
  { n: ['Healthcare basket', 'Sağlık sepeti'], t: ['JNJ', 'PFE', 'MRK', 'ABBV', 'LLY'], p: [25, 700] },
];
const NEWS = [
  [['Tech giants face coordinated antitrust action globally', 'Teknoloji devleri küresel çapta antitröst baskısıyla karşı karşıya'], -1],
  [['Central bank surprises with a 50 bp cut', 'Merkez bankası 50 baz puanlık sürpriz indirim yaptı'], 1],
  [['Inflation print comes in hotter than expected', 'Enflasyon verisi beklentinin üzerinde geldi'], -1],
  [['Strong earnings season lifts the whole sector', 'Güçlü bilanço sezonu tüm sektörü yukarı taşıyor'], 1],
  [['Index provider announces rebalance', 'Endeks sağlayıcı yeniden dengeleme duyurdu'], 0],
  [['Oil spikes after supply disruption', 'Arz kesintisi sonrası petrol sıçradı'], 1],
  [['Risk-off: global equities slide', 'Risk iştahı düştü: küresel hisseler geriliyor'], -1],
  [['One constituent issues a profit warning', 'Sepetteki bir hisse kâr uyarısı verdi'], 0],
  [['Quiet session, low volumes', 'Sakin seans, düşük hacim'], 0],
];
// ---------- pure ETF rules (shared by game, calculator, what-if simulator and tests) ----------
export const etfNav = (prices, w) => prices.reduce((a, p, i) => a + p * w[i], 0);
// buying the ETF at the ask earns NAV − ask per unit; selling at the bid earns bid − NAV; each trade pays a fixed cost
export const etfPnl = (side, units, nav, bid, ask, cost) => Math.round((side === 'buy' ? units * (nav - ask) - cost : side === 'sell' ? units * (bid - nav) - cost : 0) * 100) / 100;
export const etfBest = (nav, bid, ask, cost, units) => (nav - ask > cost / units ? 'buy' : bid - nav > cost / units ? 'sell' : 'skip');
export const etfBreakeven = (cost, units) => cost / units;

export const etfArb = {
  id: 'etf-arb', mod: 'market', icon: '≋',
  name: ['ETF Arbitrage Game', 'ETF Arbitraj Oyunu'],
  blurb: ['Calculate NAV from a weighted stock basket, spot mispricings between NAV and the ETF bid/ask, and race three AI traders to the edge.', 'Ağırlıklı hisse sepetinden NAV hesapla, NAV ile ETF alış/satışı arasındaki yanlış fiyatı yakala ve üç yapay zekâ trader\'la yarış.'],
  scoreLabel: ['P&L ($)', 'K/Z ($)'], scoreDp: 0,
  presets: {
    easy: { rounds: 10, time: 20, nStocks: 4, showWP: true, showNav: true, bots: 'slow', cost: 10 },
    medium: { rounds: 12, time: 15, nStocks: 4, showWP: true, showNav: false, bots: 'mid', cost: 10 },
    hard: { rounds: 15, time: 12, nStocks: 5, showWP: false, showNav: false, bots: 'fast', cost: 10 },
  },
  settings: [
    { k: 'rounds', l: ['Rounds', 'Tur'], t: 'num', min: 5, max: 40, def: 12 },
    { k: 'time', l: ['Time per round', 'Tur süresi'], t: 'num', min: 5, max: 60, def: 15, unit: ['s', 'sn'] },
    { k: 'nStocks', l: ['Stocks in basket', 'Sepetteki hisse'], t: 'num', min: 3, max: 6, def: 4 },
    { k: 'showWP', l: ['Show W × P column', 'W × P sütununu göster'], t: 'bool', def: true },
    { k: 'showNav', l: ['Show NAV', 'NAV\'ı göster'], t: 'bool', def: false },
    { k: 'bots', l: ['AI traders', 'YZ trader\'lar'], t: 'seg', o: [{ v: 'slow', l: ['Slow', 'Yavaş'] }, { v: 'mid', l: ['Medium', 'Orta'] }, { v: 'fast', l: ['Fast', 'Hızlı'] }], def: 'mid' },
    { k: 'cost', l: ['Transaction cost per trade', 'İşlem başı maliyet'], t: 'num', min: 0, max: 50, def: 10, unit: ['$', '$'] },
  ],
  howto: () => h('div',
    h('p', L('The ETF holds a basket. Its fair value per unit is the NAV:', 'ETF bir sepet tutar. Birim başına adil değeri NAV\'dır:'), h('div.math', 'NAV = Σ wᵢ · Pᵢ')),
    h('ul',
      h('li', L('If the ETF ask is below NAV by more than the cost per unit, BUY the ETF (and in real life sell the basket).', 'ETF satış fiyatı NAV\'ın birim maliyetten fazla altındaysa ETF\'yi AL (gerçekte sepeti satarsın).')),
      h('li', L('If the ETF bid is above NAV by more than the cost per unit, SELL the ETF.', 'ETF alış fiyatı NAV\'ın birim maliyetten fazla üstündeyse ETF\'yi SAT.')),
      h('li', L('Profit = units × |edge per unit| − transaction cost. A trade with no edge just pays the cost.', 'Kâr = adet × |birim kenar| − işlem maliyeti. Kenarsız işlem sadece maliyet öder.')),
      h('li', L('Three AI traders watch the same screen. The fastest one closes a mispricing; after that the ETF is back at fair value.', 'Üç yapay zekâ trader aynı ekranı izler. En hızlısı yanlış fiyatı kapatır. Ondan sonra ETF adil değere döner.'))),
    h('div.tip', h('b', L('Speed trick. ', 'Hız hilesi. ')), L('You rarely need the full NAV. Compare the ETF mid with the previous NAV and add Σ wᵢ · ΔPᵢ using the Change column. Round weights to tenths first, then correct.', 'Çoğu zaman tam NAV gerekmez. ETF ortasını önceki NAV ile karşılaştır ve Değişim sütunuyla Σ wᵢ · ΔPᵢ ekle. Önce ağırlıkları onda bire yuvarla, sonra düzelt.')),
    h('div.tip', L('Break-even edge per unit = cost / units. With $10 cost and 20 units, any edge above $0.50 pays.', 'Birim başa başabaş kenar = maliyet / adet. 10$ maliyet ve 20 adette 0.50$ üstü her kenar kazandırır.')),
  ),
  run(stage, cfg, api) {
    const clock = api.clock; const B = R.pick(BASKETS); const tick = R.sample(B.t, cfg.nStocks);
    let prices = tick.map(() => R.int(B.p[0] * 100, B.p[1] * 100) / 100);
    let w = tick.map(() => R.int(10, 35) / 100);
    const bots = [{ n: 'Morgan', pnl: 0 }, { n: 'Jessie', pnl: 0 }, { n: 'Jamie', pnl: 0 }];
    const speed = { slow: [8, 16], mid: [5, 12], fast: [2.5, 7] }[cfg.bots];
    let my = 0, round = 0; const log = [];
    const next = () => {
      round++; if (round > cfg.rounds) return end();
      const [news, dir] = R.pick(NEWS);
      const chg = prices.map((p) => { const m = dir * R.f() * 0.04 + R.normal() * 0.012; return Math.round(p * m * 100) / 100; });
      if (dir === 0 && R.chance(0.5)) { const k = R.int(0, prices.length - 1); chg[k] = Math.round(prices[k] * (R.chance(0.5) ? -1 : 1) * (0.04 + R.f() * 0.06) * 100) / 100; }
      prices = prices.map((p, i) => Math.round((p + chg[i]) * 100) / 100);
      if (R.chance(0.15)) w = w.map((x) => Math.max(0.05, Math.round((x + (R.f() - 0.5) * 0.06) * 100) / 100));
      const nav = etfNav(prices, w);
      const mis = R.chance(0.65) ? (R.chance(0.5) ? 1 : -1) * (0.25 + R.f() * 2.2) : (R.f() - 0.5) * 0.2;
      const spr = R.int(4, 24) / 100; let mid = nav + mis;
      let bid = Math.round((mid - spr / 2) * 100) / 100, ask = Math.round((mid + spr / 2) * 100) / 100; const bid0 = bid, ask0 = ask;
      const tBot = speed[0] + R.f() * (speed[1] - speed[0]); const botI = R.int(0, 2);
      let gone = false, done = false;
      clear(stage);
      const tb = timeBar(clock);
      const botsBox = h('div.col', { style: { minWidth: '170px' } });
      const drawBots = () => { clear(botsBox); for (const b of bots) botsBox.appendChild(h('div.panel', { style: { margin: 0, padding: '6px 10px' } }, h('div.row.sb', h('span', '⚙ ' + b.n), h('span.mono' + (b.pnl >= 0 ? '.good' : '.bad'), money(b.pnl))))); botsBox.appendChild(h('div.panel', { style: { margin: 0, padding: '6px 10px', borderColor: 'var(--acc)' } }, h('div.row.sb', h('b', L('You', 'Sen')), h('span.mono' + (my >= 0 ? '.good' : '.bad'), money(my))))); };
      drawBots();
      const quoteEl = h('div.kv');
      const drawQuote = () => { clear(quoteEl); quoteEl.append(h('span', L('ETF bid', 'ETF alış')), h('span.good', fmt(bid, 2)), h('span', L('ETF ask', 'ETF satış')), h('span.bad', fmt(ask, 2)), h('span', 'NAV'), h('span', cfg.showNav ? fmt(nav, 2) : '••••'), h('span', L('Cost', 'Maliyet')), h('span', `$${cfg.cost} ${L('per trade', 'işlem başı')}`)); };
      drawQuote();
      const rows = tick.map((t, i) => [h('b', t), fmt(prices[i], 2), h('span' + (chg[i] >= 0 ? '.good' : '.bad'), fmt(chg[i], 2, { plus: true })), h('span' + (chg[i] >= 0 ? '.good' : '.bad'), fmt(chg[i] / (prices[i] - chg[i]) * 100, 2, { plus: true }) + '%'), fmt(w[i], 2), cfg.showWP ? fmt(w[i] * prices[i], 2) : '•••']);
      let units = 20;
      const uLab = h('b.mono', String(units));
      const slider = h('input', { type: 'range', min: 1, max: 50, value: units, style: { width: '100%' }, oninput: (e) => { units = +e.target.value; uLab.textContent = units; } });
      const msg = h('div.center', { style: { minHeight: '22px' } });
      const act = (side) => {
        if (done) return; done = true; tb.stop(); stage.querySelectorAll('button.buy, button.sell, button.big').forEach((x) => (x.disabled = true));
        const p = etfPnl(side, units, nav, bid, ask, cfg.cost); my += p;
        const best = etfBest(nav, bid0, ask0, cfg.cost, units);
        log.push({ round, nav, bid: bid0, ask: ask0, bidX: bid, askX: ask, side, units, p, best, gone, cost: cfg.cost, tick: tick.slice(), prices: prices.slice(), chg: chg.slice(), w: w.slice(), news: LL(news) });
        clear(msg); msg.appendChild(h('span', side === 'skip' || side === 'timeout' ? L('Skipped. ', 'Geçildi. ') : '', L(`NAV ${fmt(nav, 2)}. `, `NAV ${fmt(nav, 2)}. `), side === 'buy' || side === 'sell' ? h('span' + (p >= 0 ? '.good' : '.bad'), L(`Trade P&L ${money(p, 2)}`, `İşlem K/Z ${money(p, 2)}`)) : null, h('span.dimc', L(` · best: ${sideL(best)}`, ` · en iyisi: ${sideL(best)}`))));
        drawBots(); clock.after(1900, next);
      };
      stage.appendChild(h('div.hud', h('span', L('Round ', 'Tur '), h('b', `${round}/${cfg.rounds}`)), h('span.sp'), h('span', L('Your P&L ', 'K/Z\'n '), h('b', money(my)))));
      stage.appendChild(h('div.panel', { style: { padding: '6px 10px', borderColor: 'var(--acc)' } }, h('span.warn', (dir > 0 ? '↗ ' : dir < 0 ? '↘ ' : '• ') + LL(news))));
      stage.appendChild(tb.el);
      stage.appendChild(h('div.row', { style: { alignItems: 'flex-start', marginTop: '10px', gap: '12px' } },
        h('div.panel', { style: { flex: '1 1 380px', margin: 0 } }, h('div.panel-h', LL(B.n)),
          table(['Ticker', L('Price', 'Fiyat'), L('Change', 'Değişim'), '%', L('Weight', 'Ağırlık'), 'W × P'], rows, 'nums'), h('div.hr'), quoteEl),
        botsBox));
      stage.appendChild(h('div.panel', h('div.row.sb', h('span', L('Your trade', 'İşlemin')), h('span', L('Units: ', 'Adet: '), uLab)), slider,
        h('div.row', { style: { marginTop: '8px' } }, btn(L('Buy ↗', 'Al ↗'), () => act('buy'), 'buy big'), btn(L('Sell ↘', 'Sat ↘'), () => act('sell'), 'sell big'), btn(L('Skip', 'Geç'), () => act('skip'), 'big')),
        h('div.note', L('Keys: B buy · S sell · K skip', 'Tuşlar: B al · S sat · K geç'))));
      stage.appendChild(msg);
      if (cfg.hint) stage.appendChild(h('div.panel.sandbox-hint', h('div.panel-h', L('Sandbox analysis (hidden in scored play)', 'Kum havuzu analizi (puanlı oyunda gizli)')), h('div.kv', h('span', 'NAV = Σ w·P'), h('b.warn', fmt(nav, 3)), h('span', L('Buy edge per unit: NAV − ask', 'Birim alım kenarı: NAV − satış')), h('b', fmt(nav - ask, 3, { plus: true })), h('span', L('Sell edge per unit: bid − NAV', 'Birim satış kenarı: alış − NAV')), h('b', fmt(bid - nav, 3, { plus: true })), h('span', L('Break-even edge per unit (cost / units)', 'Birim başabaş kenar (maliyet / adet)')), h('b', L('cost / units = ', 'maliyet / adet = ') + `${cfg.cost} / units`))));
      if (log.length) stage.appendChild(h('details.fold.blotter', h('summary', L(`Trade blotter (${log.length})`, `İşlem defteri (${log.length})`)), h('div', table([L('Rd', 'Tur'), L('Side', 'Yön'), L('Qty', 'Adet'), L('Price', 'Fiyat'), 'NAV', 'P&L'], log.map((x) => [String(x.round), sideL(x.side), x.side === 'buy' || x.side === 'sell' ? String(x.units) : '–', x.side === 'buy' ? fmt(x.askX, 2) : x.side === 'sell' ? fmt(x.bidX, 2) : '–', fmt(x.nav, 2), money(x.p, 2)]), 'nums'))));
      clock.key((e) => { const k = e.key.toLowerCase(); if (k === 'b') act('buy'); else if (k === 's') act('sell'); else if (k === 'k') act('skip'); });
      // bot race (switched off in the untimed sandbox)
      if (!cfg.noTimer && Math.abs(mis) > 0.3) clock.after(tBot * 1000, () => {
        if (done) return; gone = true;
        const side = mis < 0 ? 'buy' : 'sell'; const u = 25; const p = Math.round((u * Math.abs(mis) - spr / 2 * u - cfg.cost) * 100) / 100;
        bots[botI].pnl += p; mid = nav + (R.f() - 0.5) * 0.04; bid = Math.round((mid - spr / 2) * 100) / 100; ask = Math.round((mid + spr / 2) * 100) / 100;
        drawQuote(); drawBots(); clear(msg); msg.appendChild(h('span.warn', L(`${bots[botI].n} ${side === 'buy' ? 'bought' : 'sold'} the ETF first: the quote snapped back.`, `${bots[botI].n} ETF\'yi önce ${side === 'buy' ? 'aldı' : 'sattı'}: kotasyon geri döndü.`)));
      });
      if (!cfg.noTimer) tb.start(cfg.time, () => act('timeout'));
    };
    const end = () => {
      const caught = log.filter((x) => x.best !== 'skip' && x.side === x.best && x.p > 0).length, opps = log.filter((x) => x.best !== 'skip').length;
      api.finish({ score: Math.round(my), rounds: log, meta: { basket: LL(B.n) },
        summary: h('div', h('div.row', { style: { justifyContent: 'center', gap: '20px' } }, stat(L('Opportunities caught', 'Yakalanan fırsat'), `${caught}/${opps}`, 'a'), ...bots.map((b) => stat(b.n, money(b.pnl)))),
          dqChips(log.map((x) => [x.side === 'buy' || x.side === 'sell' ? x.side === x.best : null, x.p])),
          h('div', { style: { overflowX: 'auto', marginTop: '10px' } }, table([L('Rd', 'Tur'), 'NAV', L('Bid', 'Alış'), L('Ask', 'Satış'), L('You', 'Sen'), L('Best', 'En iyi'), 'P&L', L('Decision quality', 'Karar kalitesi')],
            log.map((x) => [String(x.round), fmt(x.nav, 2), fmt(x.bid, 2), fmt(x.ask, 2), sideL(x.side) + (x.side === 'buy' || x.side === 'sell' ? ' ×' + x.units : ''), h('span' + (x.best === x.side ? '.good' : '.warn'), sideL(x.best) + (x.gone ? ' (bot)' : '')), money(x.p, 2), x.side === 'buy' || x.side === 'sell' ? dq(x.side === x.best, x.p) : x.best === 'skip' ? h('span.good', L('Correct pass', 'Doğru pas')) : h('span.warn', L('Missed edge', 'Kaçan kenar'))]), 'nums')), etfWhatIf(log)) });
    };
    next();
  },
};

// ======================= EVENT CONTRACTS =======================
const EVENTS = [
  ['Retail sales beat the consensus forecast', 'Perakende satışlar beklentiyi aştı'], ['The central bank cuts rates at the next meeting', 'Merkez bankası bir sonraki toplantıda faiz indirir'],
  ['The home team wins the derby', 'Ev sahibi takım derbiyi kazanır'], ['It rains in the city on Saturday', 'Cumartesi şehirde yağmur yağar'],
  ['The merger is approved by regulators', 'Birleşme düzenleyiciler tarafından onaylanır'], ['Quarterly earnings beat estimates', 'Çeyreklik kâr tahminleri aşar'],
  ['The film opens at number one at the box office', 'Film gişede bir numaradan açılış yapar'], ['Unemployment falls this month', 'İşsizlik bu ay düşer'],
  ['The launch happens on schedule', 'Fırlatma planlanan tarihte gerçekleşir'], ['The incumbent mayor is re-elected', 'Görevdeki belediye başkanı yeniden seçilir'],
  ['Inflation prints below 3%', 'Enflasyon %3\'ün altında gelir'], ['The startup closes its funding round this quarter', 'Girişim bu çeyrekte yatırım turunu kapatır'],
  ['The striker scores in the final', 'Forvet finalde gol atar'], ['The flight lands on time', 'Uçuş zamanında iner'],
  ['Oil closes above $90 on Friday', 'Petrol cuma günü 90$ üstünde kapanır'], ['The bill passes the first vote', 'Yasa tasarısı ilk oylamadan geçer'],
  ['The tennis favourite wins the match', 'Tenis favorisi maçı kazanır'], ['The product launch sells out in a day', 'Ürün bir günde tükenir'],
];
const EVIDENCE_FOR = [['Insider surveys point the same way.', 'İçeriden anketler aynı yönü gösteriyor.'], ['A strong leading indicator just came out.', 'Güçlü bir öncü gösterge az önce açıklandı.'], ['Late news makes the event more likely.', 'Son dakika haberi olayı daha olası kılıyor.']];
const EVIDENCE_AG = [['Consumer confidence drops sharply.', 'Tüketici güveni sert düştü.'], ['A key participant pulls out.', 'Kilit bir katılımcı çekildi.'], ['Conditions worsen overnight.', 'Koşullar gece boyunca kötüleşti.']];
const odds2p = (o) => o / (1 + o);
export const eventContracts = {
  id: 'event-contracts', mod: 'market', icon: '◑',
  name: ['Event Contracts Game', 'Olay Kontratları Oyunu'],
  blurb: ['Quote two-sided markets on binary events against noise and informed flow. Score on P&L and calibration.', 'İkili olaylara gürültü ve bilgili akışa karşı iki yönlü fiyat ver. K/Z ve kalibrasyonla puanlan.'],
  scoreLabel: ['Points (P&L + calibration)', 'Puan (K/Z + kalibrasyon)'], scoreDp: 0,
  presets: { easy: { rounds: 6, time: 60, band: 3, maxW: 10, informed: 0.2 }, medium: { rounds: 8, time: 45, band: 5, maxW: 9, informed: 0.3 }, hard: { rounds: 10, time: 30, band: 8, maxW: 7, informed: 0.4 } },
  settings: [
    { k: 'rounds', l: ['Rounds', 'Tur'], t: 'num', min: 3, max: 30, def: 6 },
    { k: 'time', l: ['Time per round', 'Tur süresi'], t: 'num', min: 10, max: 120, def: 60, unit: ['s', 'sn'] },
    { k: 'band', l: ['Noise band (± points)', 'Gürültü bandı (± puan)'], t: 'num', min: 0, max: 15, def: 5 },
    { k: 'maxW', l: ['Max width (¢)', 'Maks genişlik (¢)'], t: 'num', min: 2, max: 20, def: 9 },
    { k: 'informed', l: ['Informed share', 'Bilgili trader oranı'], t: 'seg', o: [{ v: 0.2, l: ['20%', '%20'] }, { v: 0.3, l: ['30%', '%30'] }, { v: 0.4, l: ['40%', '%40'] }, { v: 0.5, l: ['50%', '%50'] }], def: 0.3 },
  ],
  howto: () => h('div',
    h('p', L('Each round is one contract that pays 100¢ if the event happens and 0¢ if not.', 'Her tur, olay gerçekleşirse 100¢, gerçekleşmezse 0¢ ödeyen tek bir kontrattır.')),
    h('ol', h('li', h('b', L('Read the brief: ', 'Özeti oku: ')), L('a base rate and, on most rounds, evidence with a likelihood ratio. The truth sits within the noise band around the correct update.', 'bir taban oran ve çoğu turda olabilirlik oranlı bir kanıt. Gerçek değer, doğru güncellemenin etrafındaki gürültü bandı içindedir.')),
      h('li', h('b', L('Update in odds: ', 'Oranlarla güncelle: ')), L('convert to odds, multiply by the ratio if the evidence points toward the event (divide if against), convert back.', 'orana çevir, kanıt olay lehineyse oranla çarp (aleyhineyse böl), geri çevir.'), h('div.math', 'p → p/(1−p) → ×LR → o/(1+o)')),
      h('li', h('b', L('Quote: ', 'Kote et: ')), L('bid and ask in whole cents, width ≤ max. Your mid is your probability.', 'tam sent cinsinden alış ve satış, genişlik ≤ maks. Ortan senin olasılığındır.')),
      h('li', h('b', L('Face the flow: ', 'Akışla yüzleş: ')), L('noise traders pay your spread but walk away if it is too wide; informed traders know the truth and only trade when you leave them an edge.', 'gürültü trader\'lar spread\'ini öder ama çok genişse uzaklaşır. Bilgili trader\'lar gerçeği bilir ve sadece kenar bırakırsan işlem yapar.'))),
    h('p', L('Score = P&L points (every fill marked at the true probability, not the single outcome) + calibration points: 100 × (0.25 − expected Brier score of your mid). A 50/50 mid earns 0.', 'Puan = K/Z puanı (her dolum tek sonuca değil gerçek olasılığa göre değerlenir) + kalibrasyon puanı: 100 × (0.25 − ortanın beklenen Brier skoru). 50/50 orta 0 kazanır.')),
    h('div.tip', L('Worked: base 25% → odds 1:3 → evidence 3× for → odds 1:1 → fair 50¢ → quote 48 / 53.', 'Örnek: taban %25 → oran 1:3 → kanıt 3× lehte → oran 1:1 → adil 50¢ → kotasyon 48 / 53.')),
    h('div.tip', L('Centre on your posterior, not the base rate: a wrong centre costs far more than a wrong width. When the band leaves you unsure, widen rather than shading your mid.', 'Merkezi taban orana değil sonsal olasılığa koy: yanlış merkez, yanlış genişlikten çok daha pahalıdır. Bant seni kararsız bırakıyorsa ortayı kaydırma, genişlet.')),
  ),
  run(stage, cfg, api) {
    const clock = api.clock; let round = 0; let total = 0; const log = [];
    const next = () => {
      round++; if (round > cfg.rounds) return end();
      const title = R.pick(EVENTS); const base = R.pick([5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 75, 80, 85, 90, 95]);
      let lr = 1, evTxt = null, dir = 0;
      if (R.chance(0.8)) { lr = R.pick([1.5, 2, 3, 4, 5, 9]); dir = R.chance(0.5) ? 1 : -1; evTxt = dir > 0 ? R.pick(EVIDENCE_FOR) : R.pick(EVIDENCE_AG); }
      const o = base / (100 - base); const post = odds2p(dir >= 0 ? o * lr : o / lr) * 100;
      const truth = Math.max(1, Math.min(99, post + (R.f() * 2 - 1) * cfg.band));
      clear(stage); const tb = timeBar(clock);
      stage.appendChild(h('div.hud', h('span', L('Round ', 'Tur '), h('b', `${round}/${cfg.rounds}`)), h('span.sp'), h('span', L('Points ', 'Puan '), h('b', fmt(total, 1)))));
      stage.appendChild(tb.el);
      stage.appendChild(h('div.panel', { style: { marginTop: '10px', maxWidth: '640px', marginLeft: 'auto', marginRight: 'auto' } },
        h('div.warn', { style: { fontSize: '12px' } }, L('Event brief', 'Olay özeti')), h('h2', { style: { margin: '4px 0 8px' } }, LL(title)),
        h('div', L('Base rate ', 'Taban oran '), h('b', base + '%'), '.'),
        evTxt ? h('div', LL(evTxt), ' ', dir > 0 ? L(`You judge that this is ${lr}× as likely if it happens.`, `Olay gerçekleşecekse bunun ${lr}× daha olası olduğunu düşünüyorsun.`) : L(`You judge that this is ${lr}× as likely if it does not happen.`, `Olay gerçekleşmeyecekse bunun ${lr}× daha olası olduğunu düşünüyorsun.`)) : h('div.dimc', L('No new evidence this round.', 'Bu tur yeni kanıt yok.')),
        h('div.note', L(`The truth may sit up to ±${cfg.band} points from your update.`, `Gerçek, güncellemenden ±${cfg.band} puana kadar sapabilir.`)),
        h('div.chips', { style: { marginTop: '8px' } }, h('span.chip', L(`Max width ${cfg.maxW}¢`, `Maks genişlik ${cfg.maxW}¢`)), h('span.chip', L('12 traders', '12 trader')), h('span.chip', L('Pays 100¢ if it happens', 'Gerçekleşirse 100¢ öder')))));
      const bi = numInput(L('bid ¢', 'alış ¢'), () => ai.focus(), { mode: 'numeric' }), ai = numInput(L('ask ¢', 'satış ¢'), () => send(), { mode: 'numeric' });
      bi.style.width = ai.style.width = '100px';
      const info = h('div.note'); const upd = () => { const b = num(bi.value), a = num(ai.value); info.textContent = isFinite(b) && isFinite(a) ? L(`Your mid ${fmt((a + b) / 2, 1)} · width ${a - b} / ${cfg.maxW}¢`, `Ortan ${fmt((a + b) / 2, 1)} · genişlik ${a - b} / ${cfg.maxW}¢`) : L(`Width n/a / ${cfg.maxW}¢`, `Genişlik – / ${cfg.maxW}¢`); };
      bi.oninput = ai.oninput = upd; upd();
      const box = h('div.center', { style: { marginTop: '10px' } }, h('div.row', bi, h('span.dimc', L('at', '/')), ai), info,
        h('div.row', btn(L('Send quote', 'Kotasyonu gönder'), () => send(), 'pri'), btn(L('Skip round', 'Turu geç'), () => settle(null), '')), h('div.note', L('Enter to send', 'Enter ile gönder')));
      stage.appendChild(box); setTimeout(() => bi.focus(), 40);
      const send = () => { const b = Math.round(num(bi.value)), a = Math.round(num(ai.value));
        if (!isFinite(b) || !isFinite(a) || b < 0 || a > 100 || a <= b || a - b > cfg.maxW) { flash(ai, 'bad'); info.textContent = L(`Need 0 ≤ bid < ask ≤ 100 and width ≤ ${cfg.maxW}.`, `0 ≤ alış < satış ≤ 100 ve genişlik ≤ ${cfg.maxW} olmalı.`); return; }
        settle([b, a]); };
      const settle = (q) => {
        tb.stop(); clock.cancel; const fills = []; let pnl = 0, cal = 0;
        if (q) {
          const [b, a] = q; const w = a - b; const mid = (a + b) / 2;
          for (let i = 0; i < 12; i++) {
            if (R.f() < cfg.informed) { if (truth > a) fills.push(['inf', 'buy', a]); else if (truth < b) fills.push(['inf', 'sell', b]); }
            else { const tol = 2 + R.f() * (cfg.maxW + 2); if (w <= tol) fills.push(['noise', R.chance(0.5) ? 'buy' : 'sell', R.chance(0.5) ? a : b]); }
          }
          for (const [, s, px] of fills) pnl += s === 'buy' ? px - truth : truth - px; // trader buys => I sell at px
          pnl = pnl / 4; // scale to points
          const pm = mid / 100, pt = truth / 100; cal = 100 * (0.25 - (pt * (1 - pm) ** 2 + (1 - pt) * pm ** 2));
        }
        const pts = pnl + cal; total += pts; log.push({ round, base, lr, dir, post, truth, q, fills: fills.length, inf: fills.filter((f) => f[0] === 'inf').length, pnl, cal, pts });
        clear(box);
        box.appendChild(h('div', L(`Correct update ${fmt(post, 1)}¢ · truth ${fmt(truth, 1)}¢`, `Doğru güncelleme ${fmt(post, 1)}¢ · gerçek ${fmt(truth, 1)}¢`)));
        box.appendChild(h('div', q ? L(`${fills.length} fills (${fills.filter((f) => f[0] === 'inf').length} informed). P&L ${fmt(pnl, 1, { plus: true })} · calibration ${fmt(cal, 1, { plus: true })}`, `${fills.length} dolum (${fills.filter((f) => f[0] === 'inf').length} bilgili). K/Z ${fmt(pnl, 1, { plus: true })} · kalibrasyon ${fmt(cal, 1, { plus: true })}`) : L('Skipped: 0 points.', 'Geçildi: 0 puan.')));
        box.appendChild(h('div.note', L(`Bayes: odds ${fmt(base / (100 - base), 3)} ${dir > 0 ? '×' : dir < 0 ? '÷' : ''} ${dir ? lr : ''} → ${fmt(post, 1)}%`, `Bayes: oran ${fmt(base / (100 - base), 3)} ${dir > 0 ? '×' : dir < 0 ? '÷' : ''} ${dir ? lr : ''} → %${fmt(post, 1)}`)));
        box.appendChild(btn(L('Next', 'Sonraki'), next, 'pri'));
      };
      tb.start(cfg.time, () => settle(null));
    };
    const end = () => api.finish({ score: Math.round(total),
      summary: h('div', { style: { overflowX: 'auto' } }, table([L('Rd', 'Tur'), L('Base', 'Taban'), 'LR', L('Update', 'Güncelleme'), L('Truth', 'Gerçek'), L('Quote', 'Kotasyon'), L('Fills', 'Dolum'), 'P&L', L('Calib.', 'Kalib.')],
        log.map((x) => [String(x.round), x.base + '%', x.dir ? (x.dir > 0 ? '×' : '÷') + x.lr : '—', fmt(x.post, 1), fmt(x.truth, 1), x.q ? x.q.join(' / ') : '—', `${x.fills} (${x.inf})`, fmt(x.pnl, 1, { plus: true }), fmt(x.cal, 1, { plus: true })]), 'nums')) });
    next();
  },
};

// ======================= HIGHER OR LOWER =======================
export const higherLower = {
  id: 'higher-lower', mod: 'market', icon: '⇵',
  name: ['Higher or Lower', 'Büyük mü Küçük mü'],
  blurb: ['Call each card higher or lower and size every bet to your edge. Grow the bankroll without busting.', 'Her kartı büyük ya da küçük bil ve her bahsi kenarına göre boyutlandır. Batmadan kasayı büyüt.'],
  scoreLabel: ['Score vs Kelly (0–100)', 'Kelly\'ye göre puan (0–100)'], scoreDp: 0,
  presets: { easy: { deck: '13', time: 20 }, medium: { deck: 'full', time: 12 }, hard: { deck: 'full', time: 8 } },
  settings: [
    { k: 'deck', l: ['Deck', 'Deste'], t: 'seg', o: [{ v: '13', l: ['13 cards (one suit)', '13 kart (tek renk)'] }, { v: 'full', l: ['Full deck', 'Tam deste'] }, { v: 'rb', l: ['Red or black', 'Kırmızı ya da siyah'] }], def: '13' },
    { k: 'time', l: ['Time per bet', 'Bahis başı süre'], t: 'num', min: 3, max: 60, def: 8, unit: ['s', 'sn'] },
  ],
  howto: () => h('div',
    h('p', L('You start with 1,000. The deck is dealt one card at a time. Before each card choose a side and a stake (0–100% of capital). Even money: a win adds your stake, a loss takes it, a tie returns it. Ace = 1 (lowest), King = 13. In red-or-black mode you call the colour of the next card.',
      '1.000 ile başlarsın. Deste tek tek açılır. Her karttan önce bir taraf ve bahis (sermayenin %0–100\'ü) seç. Ödeme bire birdir: kazanırsan bahsin eklenir, kaybedersen gider, eşitlikte geri döner. As = 1 (en küçük), Papaz = 13. Kırmızı-siyah modunda sonraki kartın rengini tahmin edersin.')),
    h('p', L('Cards do not come back, so count what is left. W = cards that win your bet, L = cards that lose it (ties do not count). The Kelly stake maximises long-run growth:', 'Açılan kart geri gelmez, kalanı say. W = bahsini kazandıran kartlar, L = kaybettirenler (eşitlik sayılmaz). Kelly bahsi uzun vadeli büyümeyi maksimize eder:'),
      h('div.math', 'f* = (W − L) / (W + L)')),
    h('p', L('Example (13-card deck): the 5 is showing, 2, 3, 4 are gone. Higher: W = 8 (6…K), L = 1 (A). f* = 7/9 = 78%.', 'Örnek (13 kartlık deste): 5 açık, 2, 3, 4 çıkmış. Büyük: W = 8 (6…K), L = 1 (A). f* = 7/9 = %78.')),
    h('p', L('Score: each bet\'s expected log growth g(f) = (W·ln(1+f) + L·ln(1−f)) / N, summed over the deck and divided by Kelly\'s total, × 100. It grades your stakes, not your luck. Above Kelly risk rises and growth falls; half Kelly keeps about three quarters of the growth.',
      'Puan: her bahsin beklenen log büyümesi g(f) = (W·ln(1+f) + L·ln(1−f)) / N. Deste boyunca toplanır, Kelly\'nin toplamına bölünür ve 100 ile çarpılır. Şansını değil bahislerini puanlar. Kelly üstünde risk artar, büyüme düşer. Yarım Kelly büyümenin yaklaşık dörtte üçünü korur.')),
    h('div.tip', L('Keys: H / ↑ higher (or red), L / ↓ lower (or black), Space stand aside. 0–9 sets the stake to 0–90%; two digits fast = exact percent (2 then 3 → 23%).', 'Tuşlar: H / ↑ büyük (ya da kırmızı), L / ↓ küçük (ya da siyah), Boşluk bahis yok. 0–9 bahsi %0–90 yapar. İki rakam hızlıca = tam yüzde (2 sonra 3 → %23).')),
  ),
  run(stage, cfg, api) {
    const clock = api.clock; const rb = cfg.deck === 'rb';
    let deck = cfg.deck === '13' ? Array.from({ length: 13 }, (_, i) => ({ v: i + 1, s: '♥' })) : SUITS.flatMap((s) => Array.from({ length: 13 }, (_, i) => ({ v: i + 1, s })));
    deck = R.shuffle(deck);
    let cap = 1000; let cur = rb ? null : deck.shift(); const gone = cur ? [cur] : []; const bets = [];
    let stakePct = 0; let lastDigit = null, lastT = 0;
    const counts = () => { // based on remaining deck
      if (rb) { const red = deck.filter((c) => c.s === '♥' || c.s === '♦').length; return { hi: red, lo: deck.length - red, tie: 0 }; }
      return { hi: deck.filter((c) => c.v > cur.v).length, lo: deck.filter((c) => c.v < cur.v).length, tie: deck.filter((c) => c.v === cur.v).length };
    };
    const draw = () => {
      if (!deck.length) return end();
      clear(stage); stakePct = 0;
      const c = counts(); const N = deck.length;
      const tb = timeBar(clock);
      const capEl = h('div', h('div.dimc', L('Capital', 'Sermaye')), h('div.res-score', { style: { fontSize: '30px' } }, '$' + fmt(cap, 0)), h('div.note', `${fmt(cap / 1000, 2)}× ${L('your start', 'başlangıcın')}`));
      const pctLab = h('b.mono', '0%');
      const slider = h('input', { type: 'range', min: 0, max: 100, value: 0, style: { width: '100%' }, oninput: (e) => setPct(+e.target.value) });
      const setPct = (p) => { stakePct = Math.max(0, Math.min(100, p)); slider.value = stakePct; pctLab.textContent = stakePct + '%  ($' + fmt(cap * stakePct / 100, 0) + ')'; };
      const chips = h('div.row', [0, 25, 50, 75, 100].map((p) => btn(p === 100 ? L('All in', 'Hepsi') : p + '%', () => setPct(p), 'sm')));
      const call = (side) => { tb.stop(); resolve(side, side === 'aside' ? 0 : stakePct / 100, c, N); };
      stage.appendChild(h('div.hud', h('span', L('Bet ', 'Bahis '), h('b', `${bets.length + 1} / ${bets.length + deck.length}`)), h('span.sp'), h('span', L('Cards left ', 'Kalan kart '), h('b', String(N)))));
      stage.appendChild(tb.el);
      stage.appendChild(h('div.row', { style: { alignItems: 'flex-start', gap: '16px', marginTop: '12px' } },
        h('div.col', { style: { flex: '1 1 300px', alignItems: 'center' } },
          rb ? h('div.card.back') : cardEl(cur.v, cur.s),
          h('div.note', rb ? L('Call the colour of the next card', 'Sonraki kartın rengini tahmin et') : L('Ace is 1, the lowest · King is 13', 'As 1, en küçük · Papaz 13')),
          h('div.row', { style: { gap: '6px' } }, h('div.panel', { style: { margin: 0, padding: '6px 12px', textAlign: 'center' } }, h('div.stat-v', String(c.hi)), h('div.stat-l', rb ? L('Red', 'Kırmızı') : L('Higher wins', 'Büyük kazanır'))),
            h('div.panel', { style: { margin: 0, padding: '6px 12px', textAlign: 'center' } }, h('div.stat-v', String(c.lo)), h('div.stat-l', rb ? L('Black', 'Siyah') : L('Lower wins', 'Küçük kazanır'))),
            rb ? null : h('div.panel', { style: { margin: 0, padding: '6px 12px', textAlign: 'center' } }, h('div.stat-v', String(c.tie)), h('div.stat-l', L('Ties', 'Eşit')))),
          h('div.row', { style: { flexWrap: 'wrap', gap: '3px', maxWidth: '420px' } }, gone.slice(-26).map((g) => cardEl(g.v, g.s, { small: true })))),
        h('div.panel', { style: { flex: '1 1 300px' } }, capEl, h('div.hr'), h('div.row.sb', h('span', L('Stake', 'Bahis')), pctLab), slider, chips,
          h('div.row', { style: { marginTop: '10px' } }, btn(rb ? L('● Red', '● Kırmızı') : L('↑ Higher', '↑ Büyük'), () => call('hi'), 'buy big'), btn(L('Stand aside', 'Bahis yok'), () => call('aside'), 'big'), btn(rb ? L('● Black', '● Siyah') : L('↓ Lower', '↓ Küçük'), () => call('lo'), 'sell big')))));
      clock.key((e) => {
        if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'h') call('hi'); else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'l') call('lo'); else if (e.key === ' ') { e.preventDefault(); call('aside'); }
        else if (/^[0-9]$/.test(e.key)) { const d = +e.key; const now = performance.now(); if (lastDigit != null && now - lastT < 600) { setPct(lastDigit * 10 + d); lastDigit = null; } else { setPct(d * 10); lastDigit = d; lastT = now; } }
      });
      tb.start(cfg.time, () => call('aside'));
    };
    const g = (f, W, Ls, N) => (W * Math.log(1 + f) + Ls * (f >= 1 ? -50 : Math.log(1 - f))) / N;
    const resolve = (side, f, c, N) => {
      const nxt = deck.shift(); gone.push(nxt);
      let W = 0, Lo = 0; if (side === 'hi') { W = c.hi; Lo = c.lo; } else if (side === 'lo') { W = c.lo; Lo = c.hi; }
      const kSide = c.hi >= c.lo ? 'hi' : 'lo'; const kW = Math.max(c.hi, c.lo), kL = Math.min(c.hi, c.lo);
      const kf = kW + kL ? (kW - kL) / (kW + kL) : 0; const kg = kf > 0 ? g(kf, kW, kL, N) : 0;
      const ug = side === 'aside' || f === 0 ? 0 : g(Math.min(f, 0.999999), W, Lo, N);
      let out = 0; if (side !== 'aside' && f > 0) {
        const win = rb ? ((nxt.s === '♥' || nxt.s === '♦') === (side === 'hi')) : side === 'hi' ? nxt.v > cur.v : nxt.v < cur.v;
        const tie = !rb && nxt.v === cur.v; out = tie ? 0 : win ? 1 : -1; cap += out * cap * f;
      }
      let mark = 'good'; if (kf === 0) mark = f > 0 ? 'too large' : 'good'; else if (side !== kSide && f > 0) mark = 'wrong side'; else if (f < kf * 0.75) mark = 'too small'; else if (f > kf * 1.25) mark = 'too large';
      bets.push({ cur: rb ? null : cur, nxt, side, f, kf, kSide, ug, kg, out, mark, cap });
      if (!rb) cur = nxt;
      if (cap < 0.5) { cap = 0; return end(); }
      draw();
    };
    const end = () => {
      const U = bets.reduce((a, b) => a + b.ug, 0), K = bets.reduce((a, b) => a + b.kg, 0);
      const score = K > 0 ? Math.max(0, Math.min(100, 100 * U / K)) : 0;
      const grade = score >= 75 ? L('Strong', 'Güçlü') : score >= 55 ? L('Solid', 'İyi') : score >= 30 ? L('Weak', 'Zayıf') : L('Poor', 'Kötü');
      const cnt = (m) => bets.filter((b) => b.mark === m).length;
      api.finish({ score: Math.round(score), grade: h('span.badge.a', grade),
        summary: h('div', h('div.row', { style: { justifyContent: 'center', gap: '18px' } }, stat(L('Final capital', 'Son sermaye'), '$' + fmt(cap, 0), 'a'), stat(L('Good', 'İyi'), String(cnt('good')), 'g'), stat(L('Wrong side', 'Yanlış taraf'), String(cnt('wrong side')), 'r'), stat(L('Too small', 'Çok küçük'), String(cnt('too small'))), stat(L('Too large', 'Çok büyük'), String(cnt('too large')))),
          dqChips(bets.map((b) => [b.side === 'aside' || b.f === 0 ? null : b.mark === 'good', b.out])),
          h('details.fold', h('summary', L('Bet-by-bet review', 'Bahis bahis inceleme')), h('div', { style: { overflowX: 'auto' } }, table(['#', L('Showing', 'Açık'), L('Your bet', 'Bahsin'), 'Kelly', L('Next', 'Sonraki'), L('Mark', 'Not'), L('Decision quality', 'Karar kalitesi')],
            bets.map((b, i) => [String(i + 1), b.cur ? `${b.cur.v}${b.cur.s}` : '—', b.side === 'aside' ? '—' : `${sideL(b.side)} ${pct(b.f)}`, b.kf > 0 ? `${sideL(b.kSide)} ${pct(b.kf)}` : '0%', `${b.nxt.v}${b.nxt.s}`, h('span' + (b.mark === 'good' ? '.good' : '.bad'), ({ good: L('good', 'iyi'), 'wrong side': L('wrong side', 'yanlış taraf'), 'too small': L('too small', 'çok küçük'), 'too large': L('too large', 'çok büyük') })[b.mark]), b.side === 'aside' || b.f === 0 ? dq(null) : dq(b.mark === 'good', b.out)]), 'nums')))) });
    };
    draw();
  },
};

// ---------- What-if simulator for one stored ETF round ----------
export function etfWhatIf(log) {
  if (!log.length) return null; const box = h('div'); let k = 0; const v = {};
  const reset = () => { const r = log[k]; Object.assign(v, { side: r.side === 'buy' || r.side === 'sell' ? r.side : etfBest(r.nav, r.bid, r.ask, r.cost, 20) === 'skip' ? 'buy' : etfBest(r.nav, r.bid, r.ask, r.cost, 20), units: r.units || 20, bid: r.bid, ask: r.ask, cost: r.cost }); };
  const draw = () => { clear(box); const r = log[k]; const p = etfPnl(v.side, v.units, r.nav, v.bid, v.ask, v.cost); const orig = r.p; const best = etfBest(r.nav, v.bid, v.ask, v.cost, v.units); const bestP = best === 'skip' ? 0 : etfPnl(best, v.units, r.nav, v.bid, v.ask, v.cost);
    const sl = (key, lo, hi, step) => h('input', { type: 'range', min: lo, max: hi, step, value: v[key], oninput: (e) => { v[key] = +e.target.value; draw(); } });
    box.append(h('div.row', h('span', L('Round', 'Tur')), seg(log.map((x, i) => ({ v: i, l: [String(x.round), String(x.round)] })), k, (x) => { k = x; reset(); draw(); })),
      h('div.whatif', h('div', h('div.f-row', h('span.fl', L('Decision', 'Karar')), seg([{ v: 'buy', l: ['Buy', 'Al'] }, { v: 'sell', l: ['Sell', 'Sat'] }, { v: 'skip', l: ['Skip', 'Geç'] }], v.side, (x) => { v.side = x; draw(); })),
        h('div.f-row', h('span.fl', L('Units', 'Adet') + ' ' + v.units), sl('units', 1, 50, 1)), h('div.f-row', h('span.fl', L('Bid', 'Alış') + ' ' + fmt(v.bid, 2)), sl('bid', +(r.nav - 3).toFixed(2), +(r.nav + 3).toFixed(2), 0.01)), h('div.f-row', h('span.fl', L('Ask', 'Satış') + ' ' + fmt(v.ask, 2)), sl('ask', +(r.nav - 3).toFixed(2), +(r.nav + 3).toFixed(2), 0.01)), h('div.f-row', h('span.fl', L('Cost per trade', 'İşlem maliyeti') + ' $' + v.cost), sl('cost', 0, 50, 1))),
        h('div.kv', h('span', 'NAV'), h('b', fmt(r.nav, 3)), h('span', L('Original decision', 'Orijinal karar')), h('b', `${sideL(r.side)}${r.side === 'buy' || r.side === 'sell' ? ' ×' + r.units : ''} → ${money(orig, 2)}`), h('span', L('This decision', 'Bu karar')), h('b' + (p >= 0 ? '.good' : '.bad'), money(p, 2)), h('span', L('Break-even edge per unit', 'Birim başabaş kenar')), h('b', fmt(etfBreakeven(v.cost, v.units), 3)), h('span', L('Best action at these inputs', 'Bu girdilerle en iyi hamle')), h('b', `${sideL(best)} → ${money(bestP, 2)}`), h('span', L('Opportunity cost', 'Fırsat maliyeti')), h('b', money(bestP - p, 2)))),
      h('div.note', L('ETF P&L is known once NAV is known, so decision quality and outcome coincide here. The simulator ignores the AI traders: in the real round a bot may have closed the mispricing first (simulated competitor behaviour).', 'ETF K/Z\'si NAV bilinince bellidir; burada karar kalitesi ve sonuç örtüşür. Simülatör YZ trader\'ları yok sayar: gerçek turda bir bot yanlış fiyatı önce kapatmış olabilir (simüle rakip davranışı).'))); };
  reset(); draw(); return h('details.fold', h('summary', L('What-if simulator', 'Ya şöyle olsaydı simülatörü')), box);
}
