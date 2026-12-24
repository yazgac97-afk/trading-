// Timed cases: seeded random numbers, small text format and the nine-screen engine shared by the four desks.
// Text format: «latex» inline, ««latex»» on its own line, **bold**, \n = new line.
import { L, LL, h, clear, num, store } from '../core.js';
import { tex } from '../tex.js';
import { confirmDlg } from '../keys.js';
import { signed } from './mmui.js';

export function rng(seed) { let a = seed >>> 0; const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)); const pick = (x) => x[int(0, x.length - 1)];
  const shuffle = (x) => { const b = x.slice(); for (let i = b.length - 1; i > 0; i--) { const j = int(0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }; return { f, int, pick, shuffle, chance: (p) => f() < p, sign: () => (f() < 0.5 ? -1 : 1) }; }
export const mix = (seed, s) => { let x = seed >>> 0; for (const c of String(s)) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
export const n = (x, d = 2) => { const v = Math.round((x + Number.EPSILON * Math.sign(x)) * 10 ** d) / 10 ** d; return String(Object.is(v, -0) ? 0 : v); }; // plain number, trailing zeros removed
export const F = (x, d = 2) => (Math.round((x + 1e-9 * Math.sign(x)) * 10 ** d) / 10 ** d).toFixed(d);
export const near = (x, d = 2) => Math.abs(x * 10 ** d - Math.round(x * 10 ** d)) < 1e-6;
export const N = (k, l, a, dp = 0, o = {}) => ({ k, l, a, dp, ...o }); // numeric field; o.rel relative tolerance, o.sg shows a ± key, o.u unit shown after the answer
export const C = (k, l, a, opts) => ({ k, l, a, opts });
export const BUYSELL = [['buy', ['Buy', 'Al']], ['sell', ['Sell', 'Sat']]];
export const YESNO = [['yes', ['Yes', 'Evet']], ['no', ['No', 'Hayır']]];
export const ACT = [['buy', ['BUY', 'AL']], ['sell', ['SELL', 'SAT']], ['pass', ['PASS', 'PAS']]];

const minus = (s) => s.replace(/(^|[\s(/@=])-(?=[\d.])/g, '$1−');
const pctFix = (x) => x.replace(/\\%\s*-(?=\d)/g, '-\\%');
export function rich(pair) { const s = String(LL(pair)); const out = [];
  for (const [i, line] of s.split('\n').entries()) { if (i && !out.at(-1)?.classList?.contains('cs-fx')) out.push(h('br')); for (const p of line.split(/(««.+?»»|«.+?»|\*\*.+?\*\*)/)) { if (!p) continue; if (p.startsWith('««')) { const e = h('div.cs-fx', p.slice(2, -2).split(/,?\\qquad/).map((x) => h('div', tex('\\displaystyle ' + pctFix(x))))); if (out.at(-1)?.tagName === 'BR') out.pop(); out.push(e); } else if (p[0] === '«') out.push(tex(pctFix(p.slice(1, -1)))); else if (p.startsWith('**')) out.push(h('b', minus(p.slice(2, -2)))); else out.push(minus(p)); } }
  return out; }
export const fieldsOf = (sc) => [...(sc.tables || []).flatMap((t) => t.rows.flat().filter((c) => c && typeof c === 'object' && !Array.isArray(c))), ...(sc.fields || [])];
export const showA = (f) => (f.opts ? LL(f.opts.find((o) => o[0] === f.a)[1]) : minus((f.dp ? (f.fix ? F(f.a, f.dp) : n(f.a, f.dp)) : n(f.a, 0))) + (f.u || ''));
export function right(f, v) { if (v == null || v === '') return false; if (f.opts) return v === f.a; const x = num(String(v).replace(/[%¢$€₺]/g, '').trim()); if (!Number.isFinite(x)) return false; return Math.abs(x - f.a) <= Math.max(0.6 * 10 ** -f.dp, (f.rel || 0) * Math.abs(f.a), f.ab || 0) + 1e-9; }
const has = (v) => v != null && String(v).trim() !== '';

function tableEl(t, cell) { return h('div.cs-tw', h('table.cs-t' + (t.rows.some((r) => r.filter((c) => c && typeof c === 'object' && !Array.isArray(c)).length > 2) ? '.stk' : ''), h('thead', h('tr', t.head.map((x) => h('th', ...rich(x))))), h('tbody', t.rows.map((r) => h('tr', r.map((c, j) => (c && typeof c === 'object' && !Array.isArray(c) ? h('td.cs-f', { 'data-h': LL(t.head[j]) }, cell(c)) : h('td', { 'data-h': LL(t.head[j]) }, ...rich(c ?? ''))))))))); }
// draws one screen; st = { v: {field: value}, open: [mark], sub: bool }
export function screenEl(sc, st, { onChange, ro } = {}) {
  const cell = (f) => { const done = st.sub; const ok = done && right(f, st.v[f.k]); let el;
    if (f.opts) el = h('div.cs-ch', { role: 'group', 'aria-label': LL(f.l) }, f.opts.map(([v, t]) => h('button.cs-c' + (st.v[f.k] === v ? '.on' : '') + (done && v === f.a ? '.good' : ''), { type: 'button', disabled: done, 'aria-pressed': String(st.v[f.k] === v), 'data-f': f.k, 'data-v': v, onclick: (e) => { st.v[f.k] = v; for (const b of e.currentTarget.parentNode.children) { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-pressed', String(b === e.currentTarget)); } onChange && onChange(); } }, LL(t))));
    else { const w = signed(f.ph || (f.dp ? '0.00' : '0')); const i = w.querySelector('input'); if (!f.sg) w.querySelector('button').remove(); else w.querySelector('button').addEventListener('click', () => { st.v[f.k] = i.value; onChange && onChange(); }); i.value = st.v[f.k] ?? ''; i.disabled = done; i.dataset.f = f.k; i.setAttribute('aria-label', LL(f.l) + (f.rw ? ', ' + LL(f.rw) : '')); i.classList.add(done ? (ok ? 'cs-ok' : 'cs-no') : 'cs-i'); i.addEventListener('input', () => { st.v[f.k] = i.value; onChange && onChange(); }); if (done) { const b = w.querySelector('button'); if (b) b.remove(); } el = w; }
    return h('div.cs-cell', el, done ? h('span.cs-a' + (ok ? '.ok' : ''), ok ? '✓ ' + L('Correct', 'Doğru') : '✕ ' + L('Answer: ', 'Cevap: ') + showA(f)) : null); };
  const box = h('div.cs', { 'data-nomath': '1' }, h('h2.cs-h', LL(sc.t)), h('p.cs-d', ...rich(sc.d)));
  for (const g of sc.given || []) box.appendChild(g.basket ? h('div.cs-g', h('div', ...rich(g.text)), h('details', h('summary', LL(g.basket.sum)), tableEl(g.basket, () => ''))) : g.head ? tableEl(g, () => '') : h('div.cs-g', ...rich(g)));
  for (const t of sc.tables || []) box.appendChild(tableEl(t, cell));
  if (sc.fields?.length) box.appendChild(h('div.cs-fs', sc.fields.map((f) => h('div.cs-fl', h('div.cs-l', ...rich(f.l)), cell(f)))));
  (sc.open || []).forEach((o, i) => { const kids = [h('div.cs-l', ...rich(o.q))]; const ta = h('textarea.inp.cs-ta', { rows: 2, placeholder: L('Your reasoning…', 'Gerekçen…'), disabled: st.sub, 'aria-label': LL(o.q), 'data-open': i }); ta.value = st.v['open' + i] || ''; ta.addEventListener('input', () => { st.v['open' + i] = ta.value; onChange && onChange(); }); kids.push(ta);
    if (st.sub) { const marks = h('div.cs-mk', h('span', L('Mark yourself:', 'Kendini değerlendir:'))); [['2', ['Got it', 'Bildim']], ['1', ['Partly', 'Kısmen']], ['0', ['Missed it', 'Kaçırdım']]].forEach(([v, t]) => marks.appendChild(h('button.cs-c' + (st.open[i] === v ? '.on' : ''), { type: 'button', disabled: !!ro, onclick: (e) => { st.open[i] = v; for (const b of marks.querySelectorAll('button')) b.classList.toggle('on', b === e.currentTarget); onChange && onChange(); } }, LL(t)))); kids.push(h('div.cs-g.cs-m', h('b', L('Model answer', 'Örnek cevap')), h('div', ...rich(o.a)), marks)); }
    box.appendChild(h('div.cs-o', kids)); });
  if (st.sub) { const fs = fieldsOf(sc); const c = fs.filter((f) => right(f, st.v[f.k])).length; box.append(h('div.cs-n', h('b', `${c}/${fs.length}`), ' ' + L('graded automatically', 'otomatik puanlandı')), h('div.cs-w', h('b', L('Worked solution', 'Çözüm')), h('div', ...rich(sc.s)))); }
  return box;
}

// def = { id, name, blurb, world(r), screens: [{ id, t, x (extra), gen(r, w), make(w, p) }] }
export const buildScreen = (def, seed, id) => { const s = def.screens.find((x) => x.id === id); const w = def.world(rng(mix(seed, 'w'))); const r = rng(mix(seed, id)); return s.make(w, s.gen(r, w)); };
export function makeCase(def) {
  const std = def.screens.filter((s) => !s.x).map((s) => s.id), all = def.screens.map((s) => s.id);
  const listOf = (st) => (st.len === 'one' ? Array.from({ length: st.n }, (_, i) => [st.seed + i * 7919, st.scr]) : (st.len === 'ext' ? all : std).map((id) => [st.seed, id]));
  return {
    id: def.id, mod: 'trading', icon: def.icon, name: def.name, blurb: def.blurb, sess: true, caseDef: def, scoreLabel: ['Case score (%)', 'Vaka puanı (%)'], scoreDp: 0, defaultPreset: 'case9',
    settings: [
      { k: 'len', l: ['Screens', 'Ekranlar'], t: 'seg', o: [{ v: 'std', l: ['Full case (9)', 'Tam vaka (9)'] }, { v: 'ext', l: [`Extended (${all.length})`, `Uzun vaka (${all.length})`] }, { v: 'one', l: ['One screen type', 'Tek ekran türü'] }], def: 'std' },
      { k: 'scr', l: ['Screen type', 'Ekran türü'], t: 'seg', o: def.screens.map((s) => ({ v: s.id, l: s.t })), def: std[0], show: (c) => c.len === 'one' },
      { k: 'n', l: ['How many in a row', 'Art arda kaç tane'], t: 'num', min: 1, max: 20, def: 5, show: (c) => c.len === 'one' },
      { k: 'sess', l: ['Clock for the whole case', 'Tüm vakanın süresi'], t: 'num', min: 0, max: 90, def: 45, unit: ['min', 'dk'] },
    ],
    presets: { case9: { len: 'std', sess: 45 }, case13: { len: 'ext', sess: 65 } },
    howto: () => h('div', h('p', L(`A desk case with ${std.length} screens in a fixed order. All screens use the same market, so what you work out early helps you later. Every start creates a new market with new numbers.`, `Sabit sırayla ${std.length} ekranlık bir masa vakası. Bütün ekranlar aynı piyasayı kullanır; başta bulduğun sayılar sonra işine yarar. Her başlangıçta yeni bir piyasa ve yeni sayılar üretilir.`)),
      h('ul', h('li', L('One clock runs for the whole case: 45 minutes for 9 screens. The solution pages use the same clock.', 'Tüm vaka için tek süre işler: 9 ekran için 45 dakika. Çözüm sayfaları da aynı süreden yer.')), h('li', L('Fill in a screen and press "Submit and show solution". You then see the answers and the worked solution, and you cannot go back to change that screen.', 'Ekranı doldur ve "Gönder ve çözümü göster"e bas. Sonra cevapları ve çözümü görürsün; o ekrana dönüp değiştiremezsin.')), h('li', L('Numbers and choices are graded automatically. For written questions you compare your text with a model answer and mark yourself; those marks are shown separately and do not change the score.', 'Sayılar ve seçimler otomatik puanlanır. Yazılı sorularda metnini örnek cevapla karşılaştırıp kendini değerlendirirsin; bu notlar ayrı gösterilir, puanı değiştirmez.')), h('li', L('Score = the average share of correct answers per screen. An empty screen counts as 0.', 'Puan = ekran başına doğru cevap oranlarının ortalaması. Boş ekran 0 sayılır.')), h('li', L('You can quit and continue later with the clock where you left it.', 'Çıkıp daha sonra, sürenin kaldığı yerden devam edebilirsin.'))),
      h('p', L('Round to the decimals shown in the box; small rounding differences are accepted. Company, index and city names only make the story readable: all prices, rates and contract sizes are invented.', 'Kutuda görünen ondalık kadar yuvarla; küçük yuvarlama farkları kabul edilir. Şirket, endeks ve şehir adları yalnızca hikâye içindir: bütün fiyatlar, oranlar ve kontrat büyüklükleri uydurmadır.')),
      h('h3', L('Screens', 'Ekranlar')), h('ol', def.screens.map((s) => h('li', LL(s.t), s.x ? h('span.dimc', ' · ' + L('extended case', 'uzun vaka')) : null)))),
    run(stage, cfg, api) {
      const rs = cfg.__resume?.cs; const st = rs || { seed: Number.isInteger(cfg.seed) ? cfg.seed : Math.floor(Math.random() * 2 ** 31), len: cfg.len || 'std', scr: all.includes(cfg.scr) ? cfg.scr : std[0], n: Math.max(1, Math.min(20, +cfg.n || 5)), i: 0, a: [] };
      const list = listOf(st), get = (i) => buildScreen(def, list[i][0], list[i][1]); let t0 = Date.now(), over = false;
      const blank = () => ({ v: {}, open: [], sub: false, ms: 0 }); const cur = () => (st.a[st.i] = st.a[st.i] || blank());
      const left = () => { const m = document.querySelector('.sess-t')?.textContent.match(/(\d+):(\d+)/); return m ? (+m[1] * 60 + +m[2]) * 1000 : undefined; };
      const snap = () => { if (over || api.practice || cfg.__exam) return; const c = Object.assign({}, cfg); delete c.__resume; store.set('resume.' + def.id, { t: Date.now(), k: st.i + 1, el: 0, sessLeft: left(), cfg: c, cs: st }); };
      if (!api.practice && !cfg.__exam) api.snapshot = snap;
      const grade = (sc, a) => { const fs = fieldsOf(sc); a.c = fs.filter((f) => right(f, a.v[f.k])).length; a.n = fs.length; a.ms = (a.ms || 0) + Date.now() - t0; a.sub = true; if (a.c < a.n) api.mistake(`${LL(def.name)} · ${LL(sc.t)} (${a.c}/${a.n})`, '= ' + fs.filter((f) => !right(f, a.v[f.k])).map(showA).join(', '), fs.filter((f) => !right(f, a.v[f.k])).map((f) => (has(a.v[f.k]) ? a.v[f.k] : '—')).join(', '), { topic: sc.t }); };
      const finish = () => { if (over) return; over = true; const sc = st.a.map((a, i) => ({ a, s: get(i) })); const tot = list.length; const score = Math.round((100 * sc.reduce((x, { a }) => x + (a.sub ? a.c / a.n : 0), 0)) / tot); const C1 = sc.reduce((x, { a }) => x + (a.c || 0), 0), N1 = sc.reduce((x, { a }) => x + (a.n || 0), 0); const op = sc.flatMap(({ a }) => a.open || []).filter((x) => x != null);
        const sum = h('div', { 'data-nomath': '1' }, h('p.dimc', L(`${C1} of ${N1} answers correct on ${sc.filter((x) => x.a.sub).length} of ${tot} screens.`, `${tot} ekranın ${sc.filter((x) => x.a.sub).length} tanesinde ${N1} cevabın ${C1} tanesi doğru.`) + (op.length ? ' ' + L(`Written answers, your own marks: ${op.filter((x) => x === '2').length} got it, ${op.filter((x) => x === '1').length} partly, ${op.filter((x) => x === '0').length} missed.`, `Yazılı cevaplar, kendi notun: ${op.filter((x) => x === '2').length} bildim, ${op.filter((x) => x === '1').length} kısmen, ${op.filter((x) => x === '0').length} kaçırdım.`) : '')),
          sc.map(({ a, s }, i) => { const d = h('details.fold.cs-r', h('summary', h('span', `${i + 1}. ${LL(s.t)}`), h('b' + (a.c === a.n ? '.good' : a.c ? '' : '.bad'), a.sub ? `${a.c}/${a.n}` : '–'), h('i', a.ms ? Math.round(a.ms / 1000) + (L(' s', ' sn')) : ''))); d.addEventListener('toggle', () => { if (d.open && d.children.length === 1) d.appendChild(screenEl(s, a, { ro: true })); }); return d; }));
        const by = {}; sc.forEach(({ a }, i) => { if (a.sub) by[list[i][1]] = Math.round((100 * a.c) / a.n); }); api.finish({ score, acc: N1 ? C1 / N1 : 0, summary: sum, meta: { screens: by, len: st.len }, ...(st.len === 'one' ? { tag: LL(def.screens.find((x) => x.id === st.scr).t) } : {}) }); };
      const ask = (yes) => confirmDlg(L('Nothing answered yet', 'Henüz cevap yok'), L('This screen will count as 0 and the solution will be shown. You cannot come back to it.', 'Bu ekran 0 sayılır ve çözüm gösterilir. Bu ekrana geri dönemezsin.'), L('Submit anyway', 'Yine de gönder'), yes);
      const draw = (top) => { if (over) return; clear(stage); const sc = get(st.i), a = cur(), tot = list.length; t0 = Date.now();
        const next = () => { if (st.i + 1 >= tot) return finish(); st.i++; draw(true); snap(); };
        const submit = () => { const go = () => { if (a.sub || over) return; grade(sc, a); draw(true); snap(); }; if (!fieldsOf(sc).some((f) => has(a.v[f.k])) && !(sc.open || []).some((_, i) => has(a.v['open' + i]))) return ask(go); go(); };
        const bar = h('div.cs-top', h('span', L(`Screen ${st.i + 1} of ${tot}`, `Ekran ${st.i + 1} / ${tot}`)), h('div.cs-pr', Array.from({ length: tot }, (_, i) => h('i' + (i < st.i || (i === st.i && a.sub) ? '.d' : i === st.i ? '.c' : '')))));
        const b = a.sub ? h('button.btn.pri.big.cs-next', { onclick: next }, st.i + 1 >= tot ? L('Finish and see results', 'Bitir ve sonucu gör') : L('Next screen', 'Sonraki ekran')) : h('button.btn.pri.big.cs-sub', { onclick: submit }, L('Submit and show solution', 'Gönder ve çözümü göster'));
        const el = screenEl(sc, a); el.prepend(bar); el.appendChild(h('div.cs-act', b)); stage.appendChild(el);
        const ins = [...el.querySelectorAll('input.cs-i')]; ins.forEach((i, k) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (e.ctrlKey || k === ins.length - 1) { if (e.ctrlKey) submit(); else (el.querySelector('.cs-ch button:not(:disabled), textarea') || b).focus(); } else ins[k + 1].focus(); } }));
        if (top) window.scrollTo(0, 0); if (matchMedia('(pointer:fine)').matches) setTimeout(() => (a.sub ? b : ins[0] || b).focus({ preventScroll: true }), 40); };
      api.onTimeUp = () => { document.querySelector('.dlg')?.remove(); if (over) return; const a = cur(); if (!a.sub) grade(get(st.i), a); finish(); };
      api.caseState = () => ({ st, screen: get(st.i) }); window.__case = api.caseState; // read by the automated tests
      draw();
    },
  };
}
export const CASE_CSS = `
.cs{max-width:820px;margin:0 auto;font-size:15.5px;line-height:1.6}.cs-top{display:flex;align-items:center;gap:14px;margin-bottom:10px;color:var(--dim);font-size:14px}.cs-pr{display:flex;gap:4px;flex:1}.cs-pr i{flex:1;height:4px;border-radius:2px;background:var(--bd)}.cs-pr .d{background:var(--acc)}.cs-pr .c{background:color-mix(in srgb,var(--acc) 45%,var(--bd))}
.cs h2.cs-h{font-family:var(--serif,inherit);font-size:25px;line-height:1.2;font-weight:400;margin:0 0 4px}.cs-d{color:var(--dim);margin:0 0 14px}.cs-g{border:1px solid var(--bd);border-radius:10px;background:var(--pn);padding:12px 16px;margin:0 0 14px}.cs-g summary{cursor:pointer;color:var(--dim);margin-top:4px;min-height:32px;display:flex;align-items:center}.cs-g summary::before{content:'▸';margin-right:8px}.cs-g details[open] summary::before{content:'▾'}
.cs-tw{overflow-x:auto;margin:0 0 14px}.cs-t{width:100%;border-collapse:collapse;font-size:15px}.cs-t th{text-align:left;font-weight:500;color:var(--dim);font-size:13.5px;padding:8px 12px 8px 2px;border-bottom:1px solid var(--bd);background:none;white-space:normal}.cs-t td{padding:8px 12px 8px 2px;border-bottom:1px solid var(--bd);vertical-align:middle;white-space:normal}
.cs-cell{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px}.cs input.inp{width:132px;height:44px;background:var(--pn);font-size:15.5px;border:1.5px solid var(--bd2);opacity:1}.cs .pm{display:inline-flex;gap:4px}.cs .pm-b{min-width:40px;height:44px}.cs input.cs-ok{border-color:var(--grn,#2f8f4e)}.cs input.cs-no{border-color:var(--red)}.cs-a{font-size:14px;color:var(--red);white-space:nowrap}.cs-a.ok{color:var(--grn,#2f8f4e)}
.cs-fs{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px 22px;margin:0 0 16px;align-items:end}.cs-l{font-weight:500;margin-bottom:6px}.cs-ch{display:flex;flex-wrap:wrap;gap:8px}.cs-c{min-height:44px;min-width:52px;padding:0 15px;border:1.5px solid var(--bd2);border-radius:9px;background:var(--pn);color:var(--tx);font:500 14.5px var(--sans);cursor:pointer}.cs-c.on{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}.cs-c:disabled{cursor:default;opacity:1}.cs-c.good{border-color:var(--grn,#2f8f4e);color:var(--grn,#2f8f4e);box-shadow:none}
.cs-o{margin:0 0 16px}.cs-ta{width:100%;font-family:var(--sans);font-size:15px;resize:vertical;background:var(--pn);opacity:1}.cs-m{margin-top:8px}.cs-mk{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px;color:var(--dim);font-size:14px}.cs-mk .cs-c{min-height:40px;font-size:14px}.cs-n{display:inline-block;padding:4px 14px;border-radius:999px;background:var(--pn2);font-size:14px;margin-bottom:12px}
.cs-w{border:1.5px solid var(--bd2);border-radius:12px;padding:14px 18px}.cs .mathd{overflow-x:auto;overflow-y:hidden;padding:6px 0}.cs .mathi,.cs .mathd{background:none!important;border:0;color:inherit}.cs-act{display:flex;justify-content:flex-end;margin:18px 0 30px}.cs-act .btn{min-height:52px;padding:0 26px;border-radius:999px}
.cs-r summary{display:flex;gap:12px;align-items:center}.cs-r summary span{flex:1}.cs-r summary i{font-style:normal;color:var(--dim);min-width:52px;text-align:right;font-size:13px}.cs-r>.cs{padding:10px 4px}
.cs-fx{text-align:center;padding:10px 0}.cs-fx>div{padding:4px 0}.cs-fx .katex{white-space:normal;line-height:1.9}.cs-g .cs-fx{padding:4px 0}.gtop .back-link{white-space:nowrap}
@media(max-width:620px){.sessbox .dimc{display:none}.cs-t.stk thead{display:none}.cs-t.stk tr{display:grid;grid-template-columns:repeat(6,1fr);gap:8px 10px;padding:12px 0;border-bottom:1px solid var(--bd)}.cs-t.stk td{border:0;padding:0;grid-column:span 2;min-width:0!important}.cs-t.stk td:first-child{grid-column:1/-1;font-weight:500}.cs-t.stk td:not(.cs-f):not(:first-child){grid-column:span 3}.cs-t.stk td:not(:first-child)::before{content:attr(data-h);display:block;color:var(--dim);font-size:13px}.cs-t.stk td:not(.cs-f):not(:first-child)::before{display:inline;margin-right:6px}.cs-t.stk input.inp{min-width:0}.cs-act .btn{width:100%}.cs-fs{grid-template-columns:1fr 1fr;gap:14px 12px}.cs input.inp{width:100%;min-width:92px;max-width:150px}.cs-t td,.cs-t th{padding-right:8px}.cs h2.cs-h{font-size:22px}.cs-t td.cs-f{min-width:104px}.cs-a{white-space:normal}}`;
