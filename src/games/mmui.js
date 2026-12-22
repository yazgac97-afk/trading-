// Shared drawing helpers of the interview market games (mm1.js, mm2.js).
import { L, LL, h, clear, R, fmt, num, btn, numInput, table, flash, clamp, dq, dqChips, sideL } from '../core.js';
import { texHTML } from '../tex.js';
import { RULES } from './mmrules.js';
export const sum = (a) => a.reduce((x, y) => x + y, 0);
export const sg = (x, d = 0) => fmt(x, d, { plus: true });
export const row = (...k) => h('div.row', { 'data-nomath': '1', style: { justifyContent: 'center', gap: '8px', flexWrap: 'wrap' } }, ...k);
export const cls = (x) => (x >= 0 ? 'good' : 'bad');
export const pn = (x, d = 0) => h('span.' + cls(x), sg(x, d));
export const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const hud = (...items) => h('div.hud', items.filter(Boolean).map(([l, v]) => h('span', l + ' ', v instanceof Node ? v : h('b', String(v)))));
// numeric field with a ± key (phone number pads have no minus)
export function signed(ph, onEnter) { const i = numInput(ph, onEnter); i.classList.add('pm-in'); return h('span.pm', h('button.btn.pm-b', { type: 'button', 'aria-label': L('Change sign', 'İşareti değiştir'), onclick: () => { i.value = /^[-−]/.test(i.value) ? i.value.slice(1) : '-' + i.value; i.focus(); } }, '±'), i); }
const inputOf = (w) => (w.tagName === 'INPUT' ? w : w.querySelector('input'));
export const val = (w) => num(inputOf(w).value);
export const focus = (w) => setTimeout(() => inputOf(w)?.focus(), 40);
// price buttons: Sell under the bid, Buy under the ask (left = bid everywhere)
export function priceBtns(bid, ask, on, d = 0) {
  const side = (s, lab, px, c, act, key) => h('div.qside', h('i', lab), h('b.' + c, fmt(px, d)), h('button.btn.big.q-act.' + s, { onclick: () => on(s) }, act + ' ' + fmt(px, d), h('span.kbd', key)));
  return h('div.quote2', { 'data-nomath': '1' }, side('sell', L('BID', 'ALIŞ'), bid, 'good', L('Sell', 'Sat'), 'S'), side('buy', L('ASK', 'SATIŞ'), ask, 'bad', L('Buy', 'Al'), 'B'));
}
export const passBtn = (on) => h('button.btn.big', { onclick: () => on('pass') }, L('Pass', 'Pas'), h('span.kbd', 'K'));
export const keys3 = (clock, on) => clock.key((e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 's') on('sell'); else if (k === 'b') on('buy'); else if (k === 'k') on('pass'); });
export const sizes = (opts, get, set) => { const box = h('div.row', { style: { justifyContent: 'center', gap: '6px' } }); const draw = () => { clear(box); box.appendChild(h('span.dimc', L('Size', 'Miktar'))); for (const u of opts) box.appendChild(btn(String(u), () => { set(u); draw(); }, get() === u ? 'sel sm' : 'sm')); }; draw(); return box; };
export const hintBox = (api, ...k) => (api.practice ? h('div.panel.sandbox-hint', { 'data-nomath': '1' }, h('div.note', L('Practice help (not shown in scored play)', 'Pratik yardımı (puanlı oyunda görünmez)')), ...k) : '');
export const scroll = (t) => h('div.mm-t', { style: { overflowX: 'auto', marginTop: '10px' } }, t);
// every trade is judged on the edge it had when it was made, separately from how it turned out
export function review(rows, d = 1) {
  if (!rows.length) return h('div.note.center', L('You made no trades.', 'Hiç işlem yapmadın.'));
  const E = (r) => (r.side === 'buy' ? r.fair - r.px : r.px - r.fair) * r.q, P = (r) => (r.side === 'buy' ? r.settle - r.px : r.px - r.settle) * r.q;
  const e = sum(rows.map(E)), p = sum(rows.map(P));
  return h('div', dqChips(rows.map((r) => [E(r) > 0, P(r)])), h('div.note.mm-c', L(`Edge when you traded: ${sg(e, d)} · result: ${sg(p, d)}. The difference is luck.`, `İşlem anındaki avantajın: ${sg(e, d)} · sonuç: ${sg(p, d)}. Aradaki fark şans.`)),
    scroll(table([L('When', 'Zaman'), L('Market', 'Piyasa'), L('You', 'Sen'), L('Price', 'Fiyat'), L('Fair then', 'O anki adil'), L('Settled', 'Uzlaşma'), L('Edge', 'Avantaj'), 'P&L', L('Decision quality', 'Karar kalitesi')],
      rows.map((r) => [r.w, r.m ?? '', `${sideL(r.side)} ${r.q}`, fmt(r.px, d), fmt(r.fair, d), fmt(r.settle, d), pn(E(r), d), pn(P(r), d), dq(E(r) > 0, P(r))]), 'nums')));
}
// rules page built from the EN/TR rule set; $…$ is typeset
const mth = (s) => { const el = h('span'); for (const p of String(s).split(/(\$[^$\n]+\$)/)) { if (/^\$[^$]*[\\^_={}/][^$]*\$$|^\$[a-zA-Z]\$$/.test(p)) { const m = h('span'); m.innerHTML = texHTML(p.slice(1, -1)); el.appendChild(m); } else el.appendChild(document.createTextNode(p)); } return el; };
export function rulesOf(key) {
  const r = RULES[key]; const ul = (a) => h('ul', a.map((x) => h('li', mth(LL(x)))));
  const f = (r.formulas || []).map((x) => { const e = h('div.math'); e.innerHTML = texHTML(x.tex); return h('div', e, x.note ? h('div.note', mth(LL(x.note))) : null); });
  return h('div', h('p', mth(LL(r.summary))), h('ol', r.steps.map((s) => h('li', h('b', LL(s.t) + '. '), mth(LL(s.d))))), h('h3', L('Scoring', 'Puanlama')), ul(r.scoring), h('h3', L('Formulas', 'Formüller')), f, h('h3', L('Worked example', 'Çözümlü örnek')), h('p', mth(LL(r.example))), h('h3', L('Tips', 'İpuçları')), ul(r.tricks), h('h3', L('Common mistakes', 'Sık hatalar')), ul(r.mistakes));
}
export const bool = (k, l, def) => ({ k, l, t: 'bool', def });
export const numS = (k, l, min, max, def, unit) => ({ k, l, t: 'num', min, max, def, ...(unit ? { unit } : {}) });
export const segS = (k, l, o, def) => ({ k, l, t: 'seg', o: o.map(([v, en, tr]) => ({ v, l: [en, tr ?? en] })), def });
export const ROUNDS = ['Rounds', 'Tur'];
// two numbers: bid / ask, checked against the maximum spread
export function quoteForm(o) {
  const b = numInput(L('bid', 'alış'), () => a.focus()), a = numInput(L('ask', 'satış'), () => go()); b.classList.add('qf'); a.classList.add('qf'); const msg = h('div.note.warn.center', { role: 'status' }); let done = false;
  const go = () => {
    if (done) return; const x = num(b.value), y = num(a.value), mt = o.maxTxt ?? fmt(o.max, 2, { trim: true });
    if (!isFinite(x) || !isFinite(y)) { msg.textContent = L('Type a bid and an ask.', 'Alış ve satış fiyatını yaz.'); return flash(isFinite(x) ? a : b, 'bad'); }
    if (!(y > x)) { msg.textContent = L('The ask must be above the bid.', 'Satış, alıştan yüksek olmalı.'); return flash(a, 'bad'); }
    if (y - x > o.max * 1.000001) { msg.textContent = L(`Too wide: maximum spread is ${mt}.`, `Çok geniş: en fazla spread ${mt}.`); return flash(a, 'bad'); }
    done = true; o.on(x, y);
  };
  focus(b); return h('div', row(b, h('span.dimc', '/'), a, btn(L('Show my market', 'Piyasamı göster') + ' ↵', go, 'pri')), msg);
}
export { clamp, R };
export const MM_CSS = `
.mm-c{text-align:center}.mm-t td,.mm-t th{white-space:nowrap}.stage>.row+.row,.mm-act>.row+.row{margin-top:10px}
.mm-log{display:flex;flex-direction:column;gap:6px;max-height:230px;overflow-y:auto;margin:10px 0}.mm-log>div{max-width:86%;padding:8px 12px;border-radius:12px;font-size:14.5px;line-height:1.35}
.mm-them{align-self:flex-start;background:var(--pn2,var(--pn));border:1px solid var(--bd)}.mm-them.fill{border-color:var(--acc);font-weight:600}.mm-you{align-self:flex-end;background:var(--sel,#E9E2DD);color:var(--tx)}.mm-sys{align-self:center;font-weight:600;border:1px dashed var(--bd)}
.mm-act{margin:12px 0;display:flex;flex-direction:column;gap:10px}.mm-msg{min-height:22px;margin:6px 0;font-weight:600}.mm-q .q-txt{font-size:19px;margin-top:6px}
.pm{display:inline-flex;gap:4px;align-items:center}.pm-b{min-width:46px;font-size:18px}.inp.pm-in{width:150px}.inp.qf{width:120px}
.moc-t{display:flex;justify-content:center;gap:26px;flex-wrap:wrap;margin:10px 0}.feed{max-height:210px;overflow-y:auto;font-size:13px;line-height:1.6}.feed-1{min-height:20px;font-size:13px}
.bags{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.fruit{font-size:20px;line-height:1.4;min-height:30px}.fruit span{display:inline-block;margin:0 9px 2px 0;white-space:nowrap}.fruit.off{opacity:.28}.ev-line{min-height:26px;margin-top:8px}
.bet-row{display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--bd)}.bet-row:last-child{border-bottom:0}.bet-row .bl{flex:1;font-size:14.5px;line-height:1.3}.inp.stake{width:88px;text-align:right}.coin{width:46px;height:46px;border-radius:50%;border:2px solid var(--acc);display:flex;align-items:center;justify-content:center;font-weight:700}
.nc-tb{display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:center;margin:10px 0}.nc-r{display:flex;gap:4px}.nc{min-width:38px;padding:5px 6px;text-align:center;border:1px solid var(--bd);border-radius:6px;background:#fff;color:#1b1b1b;font:600 14px var(--mono)}.nc.red{color:#c0262d}.nc.ref{outline:2px solid var(--acc);outline-offset:1px}
.nc-sides{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0}.nc-st{display:flex;align-items:center;gap:14px;max-width:460px;margin:10px auto}.nc-st input{flex:1;min-width:0;height:34px}.nc-st b{min-width:112px;text-align:right}
.etf-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:10px;margin:10px 0}.etf-g .panel{margin:0}.etf-g .tbl{width:100%}.etf-g td,.etf-g th{padding:3px 6px!important}.etf-g .etf-r td{font-weight:700}.etf-g .newsy{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc)}
.score-b{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;text-align:center;margin:6px 0}.score-b span{font-size:12px;letter-spacing:.08em;font-weight:700}.score-b .big-n{display:block;font:600 42px var(--mono)}.mk{padding:9px 0}.panel.mk{padding:10px 12px}.mk .row{margin-top:4px}
.abc{margin:8px auto;border-collapse:collapse;font-family:var(--mono)}.abc td{border:1px solid var(--bd);text-align:center;min-width:34px;padding:5px 2px}.abc i{display:block;font-style:normal;font-size:10.5px;color:var(--dim)}.tbl.ob{margin:0 auto;max-width:440px;width:100%}
@media(max-width:760px){.bags{gap:6px}.fruit{font-size:16px}.fruit span{margin-right:6px}.abc{width:100%}.abc td{min-width:0;width:7.6%;padding:4px 0;font-size:13px}.moc-t{gap:14px}.etf-g{grid-template-columns:1fr}.nc-sides .btn{width:100%}.score-b .big-n{font-size:34px}.mm-q .q-txt{font-size:17px}.inp.stake{width:74px}.inp.qf{width:104px}}
`;
