// Trading Game: market making + market taking vs 3 bots (rotational or open outcry)
import { L, LL, h, clear, R, fmt, num, timeBar, btn, numInput, table, cardEl, flash, stat , dq, dqChips } from '../core.js';
import { dealCards } from './taker.js';

const BOTS = ['Morgan', 'Jessie', 'Jamie'];

export const tradingGame = {
  id: 'trading-game', mod: 'market', icon: '⇅',
  name: ['Trading Game', 'Trading Oyunu'],
  blurb: ['Market making and market taking in one round: quote spreads, then trade a partly hidden hand of cards against three bots.', 'Tek turda piyasa yapıcılık ve alıcılık: spread kote et, sonra kısmen kapalı bir kart eli üzerinde üç bota karşı işlem yap.'],
  scoreLabel: ['P&L (start 500)', 'K/Z (başlangıç 500)'], scoreDp: 0,
  presets: {
    easy: { mode: 'rot', n: 3, hid: 1, rounds: 4, time: 60, minS: 1, maxS: 6, showBal: true, events: false },
    medium: { mode: 'rot', n: 4, hid: 2, rounds: 8, time: 40, minS: 1, maxS: 4, showBal: true, events: true },
    hard: { mode: 'open', n: 5, hid: 3, rounds: 8, time: 25, minS: 1, maxS: 3, showBal: false, events: true },
  },
  settings: [
    { k: 'mode', l: ['Market making mode', 'Piyasa yapıcılık modu'], t: 'seg', o: [{ v: 'rot', l: ['Rotational', 'Sırayla'] }, { v: 'open', l: ['Open outcry', 'Açık artırma'] }], def: 'rot' },
    { k: 'n', l: ['Cards', 'Kart'], t: 'num', min: 2, max: 7, def: 4 },
    { k: 'hid', l: ['Hidden cards', 'Kapalı kart'], t: 'num', min: 1, max: 6, def: 2 },
    { k: 'rounds', l: ['Rounds', 'Tur'], t: 'num', min: 2, max: 20, def: 4 },
    { k: 'time', l: ['Time to answer', 'Cevap süresi'], t: 'num', min: 10, max: 120, def: 60, unit: ['s', 'sn'] },
    { k: 'minS', l: ['Min spread', 'Min spread'], t: 'num', min: 1, max: 5, def: 1 },
    { k: 'maxS', l: ['Max spread', 'Maks spread'], t: 'num', min: 1, max: 12, def: 6 },
    { k: 'showBal', l: ['Show balance', 'Bakiyeyi göster'], t: 'bool', def: true },
    { k: 'events', l: ['Market events', 'Piyasa olayları'], t: 'bool', def: false },
  ],
  howto: () => h('div',
    h('p', L('Four players start with 500 each: you and three bots. Each round a hand of cards is dealt (2–10 face value, J 11, Q 12, K 13, A 14); some are face up. The contract settles at the sum of all cards.',
      'Dört oyuncu 500 ile başlar: sen ve üç bot. Her tur bir kart eli dağıtılır (2–10 kendi değeri, J 11, Q 12, K 13, A 14), bir kısmı açıktır. Kontrat tüm kartların toplamında uzlaşır.')),
    h('ul',
      h('li', h('b', L('Rotational: ', 'Sırayla: ')), L('one player is the market maker each round, in turn. When it is you, enter a bid and an ask with a spread between the min and max. The bots trade against you if your quote leaves them an edge. When a bot quotes, you buy at its ask, sell at its bid, or skip.',
        'her tur sırayla bir oyuncu piyasa yapıcıdır. Sıra sendeyse min ve maks arasında spread olacak şekilde alış ve satış gir. Kotasyonun botlara kenar bırakırsa sana karşı işlem yaparlar. Bot kote ederse onun satışından alır, alışından satar ya da geçersin.')),
      h('li', h('b', L('Open outcry: ', 'Açık artırma: ')), L('everyone quotes every round. You post a quote (bots may hit it), then you may also trade against the best bot bid or ask.', 'her tur herkes kote eder. Önce sen kotasyon verirsin (botlar vurabilir), sonra en iyi bot alış ya da satışına karşı işlem yapabilirsin.'))),
    h('p', L('After the reveal you must type your exact P&L for the round. A wrong answer forfeits the round\'s profit and costs 50.', 'Açılıştan sonra turdaki K/Z\'ni tam olarak yazmalısın. Yanlış cevap turun kârını siler ve 50 ceza yazar.')),
    h('div.tip', h('b', L('Quoting. ', 'Kotasyon. ')), L('Centre your quote on the EV: visible sum + hidden count × average of the cards still in the deck (≈ 8 each). Skew the centre slightly against inventory you do not want. Tight quotes trade more but give informed bots an edge; wide quotes are safe but barely trade.',
      'Kotasyonu BD\'ye ortala: açık toplam + kapalı adet × destede kalan kartların ortalaması (her biri ≈ 8). İstemediğin pozisyonun tersine merkezi hafifçe kaydır. Dar kotasyon daha çok işlem görür ama bilgili botlara kenar verir. Geniş kotasyon güvenlidir ama nadiren işlem görür.')),
    h('div.tip', h('b', L('Mental P&L. ', 'Zihinsel K/Z. ')), L('Your P&L = Σ (settlement − buy price) × units for buys + Σ (sell price − settlement) × units for sells. As market maker, a bot buying from you is a sale by you at your ask.', 'K/Z\'n = alımlar için Σ (uzlaşma − alış fiyatı) × adet + satımlar için Σ (satış fiyatı − uzlaşma) × adet. Piyasa yapıcıyken botun senden alması, senin satış fiyatından satman demektir.')),
  ),
  run(stage, cfg, api) {
    const clock = api.clock; const n = cfg.n, hid = Math.min(cfg.hid, cfg.n);
    const players = [{ name: BOTS[0], bot: true, sc: 500 }, { name: BOTS[1], bot: true, sc: 500 }, { name: L('You', 'Sen'), bot: false, sc: 500 }, { name: BOTS[2], bot: true, sc: 500 }];
    const me = 2; let round = 0; const log = [];
    const header = (txt) => {
      const tiles = h('div.row', { style: { gap: '6px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '10px' } }, players.map((p, i) => h('div.panel', { style: { margin: 0, minWidth: '120px', padding: '8px', borderColor: txt.mm === i ? 'var(--acc)' : '' } },
        h('div.row.sb', h('b', p.name), h('span.badge' + (p.bot ? '' : '.a'), p.bot ? 'bot' : L('you', 'sen'))),
        txt.mm === i ? h('div.warn', { style: { fontSize: '11px' } }, L('Market maker', 'Piyasa yapıcı')) : h('div', { style: { fontSize: '11px' } }, ' '),
        txt.quotes && txt.quotes[i] ? h('div.mono', h('span.good', txt.quotes[i][0]), ' / ', h('span.bad', txt.quotes[i][1])) : h('div.mono.dimc', '· / ·'),
        h('div.note', L('Score ', 'Puan ') + (i === me && !cfg.showBal ? '•••' : fmt(p.sc, 0))))));
      return tiles;
    };
    const botEst = (r, sd) => r.ev + R.normal() * sd;
    const botQuote = (r) => { const s = R.int(cfg.minS, cfg.maxS); const c = botEst(r, 1.3 + hid * 0.5); const b = Math.round(c - s / 2); return [b, b + s]; };
    const next = () => {
      round++; if (round > cfg.rounds) return end();
      const r = dealCards(n, hid, cfg.events);
      const mm = cfg.mode === 'rot' ? (round - 1) % 4 : -1;
      const quotes = {};
      if (cfg.mode === 'rot') { if (mm !== me) quotes[mm] = botQuote(r); }
      else for (const i of [0, 1, 3]) quotes[i] = botQuote(r);
      const st = { r, mm, quotes, myQuote: null, fills: [], myTrade: null };
      clear(stage);
      const tb = timeBar(clock);
      stage.appendChild(h('div.hud', h('span', L('Round ', 'Tur '), h('b', `${round}/${cfg.rounds}`)), h('span', cfg.mode === 'rot' ? L('Rotational', 'Sırayla') : L('Open outcry', 'Açık artırma')), h('span.sp'), h('span', L('Spread ', 'Spread '), h('b', `${cfg.minS}–${cfg.maxS}`))));
      const hdr = h('div', header({ mm, quotes: mm === me ? {} : quotes }));
      stage.appendChild(hdr); stage.appendChild(tb.el);
      stage.appendChild(h('div.cards', { style: { margin: '14px 0 8px' } }, r.items.map((x) => cardEl(x.c.v, x.c.s, { hidden: x.hidden }))));
      if (r.evText) stage.appendChild(h('div.center', h('span.badge.a', '⚡ ' + r.evText)));
      const box = h('div.center', { style: { marginTop: '10px' } }); stage.appendChild(box);
      const needQuote = cfg.mode === 'open' || mm === me;
      const doTake = () => {
        clear(box); tb.start(cfg.time, () => take('timeout'));
        let units = 1; const qs = Object.entries(quotes).map(([i, q]) => ({ i: +i, b: q[0], a: q[1] }));
        const bestAsk = qs.reduce((a, q) => (q.a < a.a ? q : a)); const bestBid = qs.reduce((a, q) => (q.b > a.b ? q : a));
        box.appendChild(h('div.warn', L('Trading phase: you can buy, sell or skip.', 'İşlem aşaması: alabilir, satabilir ya da geçebilirsin.')));
        box.appendChild(h('div.q-big', h('span.good', bestBid.b), h('span.dimc', ' / '), h('span.bad', bestAsk.a)));
        if (cfg.mode === 'open') box.appendChild(h('div.note', L(`best bid ${players[bestBid.i].name} · best ask ${players[bestAsk.i].name}`, `en iyi alış ${players[bestBid.i].name} · en iyi satış ${players[bestAsk.i].name}`)));
        const sizes = h('div.row'); const cust = numInput(L('custom', 'özel'), null, { mode: 'numeric' }); cust.style.width = '80px';
        const draw = () => { clear(sizes); for (const u of [1, 5, 10]) sizes.appendChild(btn(String(u), () => { units = u; cust.value = ''; draw(); }, units === u ? 'sel sm' : 'sm')); sizes.appendChild(cust); };
        cust.addEventListener('input', () => { const v = Math.floor(num(cust.value)); if (v > 0) units = v; }); draw();
        box.appendChild(h('div.dimc', L('Order amount', 'Emir miktarı'))); box.appendChild(sizes);
        const take = (side) => { if (st.myTrade) return; tb.stop(); st.myTrade = { side, units, px: side === 'buy' ? bestAsk.a : side === 'sell' ? bestBid.b : null, cp: side === 'buy' ? bestAsk.i : bestBid.i }; botsTrade(); reveal(); };
        box.appendChild(h('div.row', btn(L('Buy ↗', 'Al ↗'), () => take('buy'), 'buy big'), btn(L('Sell ↘', 'Sat ↘'), () => take('sell'), 'sell big'), btn(L('Skip', 'Geç'), () => take('skip'), 'big')));
        clock.key((e) => { const k = e.key.toLowerCase(); if (k === 'b') take('buy'); else if (k === 's') take('sell'); else if (k === 'k') take('skip'); });
      };
      const doQuote = () => {
        clear(box); tb.start(cfg.time, () => submitQ(true));
        box.appendChild(h('div.warn', cfg.mode === 'rot' ? L(`You are the market maker for round ${round}. Enter your bid and ask.`, `${round}. turda piyasa yapıcı sensin. Alış ve satışını gir.`) : L('Post your two-sided quote.', 'İki yönlü kotasyonunu ver.')));
        box.appendChild(h('span.chip', L(`Min spread: ${cfg.minS} | Max spread: ${cfg.maxS}`, `Min spread: ${cfg.minS} | Maks spread: ${cfg.maxS}`)));
        const bi = numInput(L('bid', 'alış'), () => ai.focus(), { mode: 'numeric' }), ai = numInput(L('ask', 'satış'), () => submitQ(), { mode: 'numeric' });
        bi.style.width = ai.style.width = '110px';
        const msg = h('div.note');
        const submitQ = (timeout) => {
          let b = Math.round(num(bi.value)), a = Math.round(num(ai.value));
          if (timeout && !(isFinite(b) && isFinite(a))) { st.myQuote = null; afterQuote(); return; }
          if (!isFinite(b) || !isFinite(a)) { msg.textContent = L('Type a bid and an ask first (e.g. 28 and 32).', 'Önce alış ve satış fiyatı yaz (ör. 28 ve 32).'); flash(isFinite(b) ? ai : bi, 'bad'); return; }
          if (a - b < cfg.minS || a - b > cfg.maxS) { msg.textContent = L(`Spread must be between ${cfg.minS} and ${cfg.maxS}.`, `Spread ${cfg.minS} ile ${cfg.maxS} arasında olmalı.`); flash(ai, 'bad'); return; }
          tb.stop(); st.myQuote = [b, a]; afterQuote();
        };
        box.appendChild(h('div.row', bi, h('span.dimc', '/'), ai, btn(L('Submit quote', 'Kotasyonu gönder'), () => submitQ(), 'pri')));
        box.appendChild(msg); setTimeout(() => bi.focus(), 50);
      };
      const afterQuote = () => {
        if (st.myQuote) {
          // bots trade against my quote
          for (const i of [0, 1, 3]) {
            if (i === mm) continue; const est = botEst(r, 1.6 + hid * 0.6); const [b, a] = st.myQuote;
            if (est > a + 0.3) st.fills.push({ bot: i, side: 'buy', units: Math.min(10, 1 + Math.floor((est - a) * 2)), px: a });
            else if (est < b - 0.3) st.fills.push({ bot: i, side: 'sell', units: Math.min(10, 1 + Math.floor((b - est) * 2)), px: b });
          }
        }
        if (cfg.mode === 'open') { clear(hdr); hdr.appendChild(header({ mm, quotes: { ...quotes, [me]: st.myQuote } })); doTake(); }
        else { st.myTrade = { side: 'skip' }; botsTrade(); reveal(); }
      };
      const botsTrade = () => {
        for (const [iS, q] of Object.entries(quotes)) {
          const i = +iS; for (const j of [0, 1, 3]) { if (j === i) continue; const est = botEst(r, 1.6 + hid * 0.6);
            if (est > q[1] + 0.5 && R.chance(0.7)) st.fills.push({ bot: j, mm: i, side: 'buy', units: R.int(1, 8), px: q[1] });
            else if (est < q[0] - 0.5 && R.chance(0.7)) st.fills.push({ bot: j, mm: i, side: 'sell', units: R.int(1, 8), px: q[0] }); }
        }
      };
      const reveal = () => {
        const T = r.total; let myPnl = 0; const lines = [];
        const bump = (i, x) => { players[i].sc += x; };
        // fills against my quote
        for (const f of st.fills.filter((f) => f.mm === undefined)) {
          // bot bought from me at my ask => I sold
          const p = f.side === 'buy' ? f.units * (f.px - T) : f.units * (T - f.px);
          myPnl += p; bump(f.bot, -p);
          lines.push(f.side === 'buy' ? L(`${players[f.bot].name} bought ${f.units} from you at ${f.px} → you sold`, `${players[f.bot].name} senden ${f.px} fiyattan ${f.units} aldı → sen sattın`) : L(`${players[f.bot].name} sold ${f.units} to you at ${f.px} → you bought`, `${players[f.bot].name} sana ${f.px} fiyattan ${f.units} sattı → sen aldın`));
        }
        for (const f of st.fills.filter((f) => f.mm !== undefined)) { const p = f.side === 'buy' ? f.units * (T - f.px) : f.units * (f.px - T); bump(f.bot, p); bump(f.mm, -p); }
        const t = st.myTrade;
        if (t && (t.side === 'buy' || t.side === 'sell')) { const p = t.side === 'buy' ? t.units * (T - t.px) : t.units * (t.px - T); myPnl += p; bump(t.cp, -p);
          lines.push(t.side === 'buy' ? L(`You bought ${t.units} at ${t.px}.`, `${t.px} fiyattan ${t.units} aldın.`) : L(`You sold ${t.units} at ${t.px}.`, `${t.px} fiyattan ${t.units} sattın.`)); }
        clear(box);
        // reveal cards
        const cardsRow = stage.querySelector('.cards'); clear(cardsRow); r.items.forEach((x) => cardsRow.appendChild(cardEl(x.c.v, x.c.s)));
        box.appendChild(h('div', L(`All cards are turned face up. Settlement = ${T}.`, `Tüm kartlar açıldı. Uzlaşma = ${T}.`)));
        if (!lines.length) box.appendChild(h('div.dimc', L('You did not trade this round.', 'Bu tur işlem yapmadın.')));
        lines.forEach((l) => box.appendChild(h('div.mono', { style: { fontSize: '13px' } }, l)));
        const rec = { round, T, ev: r.ev, mm, myQuote: st.myQuote, trade: t, fills: st.fills.filter((f) => f.mm === undefined).length, pnl: myPnl };
        if (!lines.length) { rec.ok = true; log.push(rec); return clock.after(1800, next); }
        const inp = numInput(L('your P&L', 'K/Z\'n'), () => sub(), { mode: 'text' });
        const sub = () => { const v = num(inp.value); if (!isFinite(v)) return flash(inp, 'bad');
          const ok = Math.abs(v - myPnl) < 1e-9; rec.ok = ok; const applied = ok ? myPnl : Math.min(myPnl, 0) - 50; players[me].sc += applied; rec.applied = applied; log.push(rec);
          clear(q); q.appendChild(ok ? h('span.good', L('Correct ', 'Doğru ') + fmt(myPnl, 0, { plus: true })) : h('span.bad', L(`Wrong: it was ${fmt(myPnl, 0, { plus: true })}. −50, no profit.`, `Yanlış: doğrusu ${fmt(myPnl, 0, { plus: true })}. −50, kâr yok.`)));
          clock.after(ok ? 1400 : 2800, next); };
        const q = h('div.col', { style: { alignItems: 'center', marginTop: '8px' } }, h('div', L('What was your profit or loss this round?', 'Bu turdaki kâr/zararın neydi?')), h('div.note', L('Exact answers only: a wrong answer forfeits the round\'s profit and adds a 50 point penalty.', 'Sadece tam cevap: yanlışta turun kârı silinir ve 50 puan ceza eklenir.')), h('div.row', inp, btn(L('Submit', 'Gönder'), sub, 'pri')));
        box.appendChild(q); setTimeout(() => inp.focus(), 50);
      };
      if (needQuote) doQuote(); else doTake();
    };
    // ex-ante quality of the round: your aggressive trade vs EV, or your quote's mid vs EV
    const tq = (x) => { if (x.trade && x.trade.px != null) { const b = /buy|al/i.test(String(x.trade.side)); return b ? x.trade.px <= x.ev : x.trade.px >= x.ev; } if (x.myQuote && x.fills) { const [bb, aa] = x.myQuote; return bb <= x.ev && x.ev <= aa; } return null; };
    const end = () => {
      const rank = players.map((p, i) => ({ ...p, i })).sort((a, b) => b.sc - a.sc);
      api.finish({
        score: players[me].sc - 500,
        summary: h('div',
          table([L('Rank', 'Sıra'), L('Player', 'Oyuncu'), L('Score', 'Puan')], rank.map((p, k) => [String(k + 1), p.i === me ? h('b.warn', p.name) : p.name, fmt(p.sc, 0)]), 'nums'),
          dqChips(log.map((x) => [tq(x), x.pnl])),
          h('div', { style: { overflowX: 'auto', marginTop: '10px' } }, table([L('Rd', 'Tur'), 'EV', L('Settle', 'Uzlaşma'), L('Your quote', 'Kotasyonun'), L('Fills', 'Dolum'), L('Your trade', 'İşlemin'), 'P&L', '?', L('Decision quality', 'Karar kalitesi')],
            log.map((x) => [String(x.round), fmt(x.ev, 1), String(x.T), x.myQuote ? x.myQuote.join(' / ') : '—', String(x.fills), x.trade && x.trade.px != null ? `${x.trade.side} ${x.trade.units}@${x.trade.px}` : '—', fmt(x.pnl, 0, { plus: true }), x.ok === false ? h('span.bad', '✗') : '✓', dq(tq(x), x.pnl)]), 'nums'))),
      });
    };
    next();
  },
};
