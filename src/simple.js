// v1.9 "simple" interface (default): games first, one tap to play, full-screen round, short result.
// Every existing page (dashboard, full lobby, analytics, learning, settings) still exists one level down; no data is changed.
import { S, L, LL, h, clear, store, history, fmt } from './core.js';
import { GAMES, MODULES } from './games/index.js';
import { fold } from './pages.js';

let X = {}; // injected from main.js: { play, go, resume, cfgOf, defaults, cfgSummary, bestOf, fmtScore, setLang, render, PRESET_L, setLobby }
export const initSimple = (x) => { X = x; };
export const simpleOn = () => !/[?&]classic=1/.test(location.search) && store.get('ui.simple', true) !== false; // ?classic=1: the automated suites that exercise the classic shell

const TABS = [['#/', ['Games', 'Oyunlar'], '▦'], ['#/mistakes', ['Mistakes', 'Hatalar'], '✗'], ['#/dashboard', ['Progress', 'İlerleme'], '↗'], ['#/settings', ['Settings', 'Ayarlar'], '⚙']];
const tabOn = (hash, t) => (t === '#/' ? hash === '#/' || hash === '' || hash.startsWith('#/g/') : hash.startsWith(t));

// header (desktop) + bottom tab bar (phone); hidden while a round is running
export function simpleBar() { const hs = location.hash || '#/'; const mis = store.get('mistakes', []).filter((x) => !x.mastered).length;
  const tab = (t) => h('a.st-tab' + (tabOn(hs, t[0]) ? '.on' : ''), { href: t[0], 'aria-current': tabOn(hs, t[0]) ? 'page' : null }, h('span.st-ic', t[2]), h('span', LL(t[1]), t[0] === '#/mistakes' && mis ? h('b.st-n', String(mis)) : null));
  return h('header.sbar', h('a.st-logo', { href: '#/' }, h('img', { src: document.querySelector('link[rel=icon]')?.href || '', alt: '' }), h('span', 'Trader Math Games')),
    h('nav.st-tabs', TABS.map(tab)), h('div.st-r', h('button.st-lang', { onclick: () => { X.setLang(S.lang === 'tr' ? 'en' : 'tr'); X.render(); }, title: L('Türkçe', 'English') }, S.lang === 'tr' ? 'EN' : 'TR'))); }

const short = (t) => { const s = String(t || ''); const i = s.search(/[.!?](\s|$)/); return i > 0 && i < 140 ? s.slice(0, i + 1) : s.slice(0, 140); };
const lastPlayed = (g) => history(g.id).at(-1)?.t || 0;

// ---------- Home: what to play ----------
export function simpleHome(q) {
  const w = h('div.sw'); const resumes = GAMES.map((g) => ({ g, r: store.get('resume.' + g.id, null) })).filter((x) => x.r).sort((a, b) => b.r.t - a.r.t);
  const recent = GAMES.filter((g) => lastPlayed(g)).sort((a, b) => lastPlayed(b) - lastPlayed(a)).slice(0, 4);
  w.appendChild(h('button.st-lang.st-lang-m', { onclick: () => { X.setLang(S.lang === 'tr' ? 'en' : 'tr'); X.render(); } }, S.lang === 'tr' ? 'EN' : 'TR'));
  w.appendChild(h('h1.st-h1', L('What do you want to practise?', 'Ne çalışmak istiyorsun?')));
  const left = (r) => { const m = +r.cfg.min; if (!m) return ''; const s = Math.max(0, Math.ceil((m * 60000 - (r.el || 0)) / 1000)); return ' · ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  if (resumes.length) w.appendChild(h('section.st-sec', h('h2', L('Continue', 'Devam et')), h('div.st-row', resumes.slice(0, 3).map(({ g, r }) => h('button.st-cont', { onclick: () => X.resume(g) }, h('b', LL(g.name)), h('span', L('Question ', 'Soru ') + r.k + left(r)), h('i', L('Continue ▶', 'Devam ▶')))))));
  const search = h('input.st-search', { type: 'search', placeholder: L('Find a game…', 'Oyun ara…'), 'aria-label': L('Find a game', 'Oyun ara'), value: q.s || '' });
  const list = h('div'); w.append(search, list);
  const draw = () => { clear(list); const s = fold(search.value.trim());
    if (!s && recent.length) list.appendChild(h('section.st-sec', h('h2', L('Recently played', 'Son oynananlar')), h('div.st-grid', recent.map(card))));
    for (const m of MODULES) { const gs = GAMES.filter((g) => g.mod === m.id && (!s || fold(LL(g.name) + ' ' + g.name.join(' ') + ' ' + g.id).includes(s))); if (!gs.length) continue;
      list.appendChild(h('section.st-sec', h('h2', LL(m.name), h('span.st-cnt', String(gs.length))), h('div.st-grid', gs.map(card)))); }
    if (!list.children.length) list.appendChild(h('p.st-empty', L('No game matches.', 'Eşleşen oyun yok.'))); };
  search.addEventListener('input', draw); draw();
  w.appendChild(h('p.st-more', h('a', { href: '#/', onclick: (e) => { e.preventDefault(); store.set('ui.simple', false); X.render(); } }, L('Switch to the classic interface (sidebar, dashboard, all tools)', 'Klasik arayüze geç (kenar menü, panel, tüm araçlar)'))));
  return w;
}
function card(g) { const hst = history(g.id); const b = hst.length ? X.bestOf(g, hst) : null;
  return h('a.st-card', { href: '#/g/' + g.id }, h('b', LL(g.name)), h('span.st-bl', short(LL(g.blurb))), h('span.st-meta', hst.length ? L(`Best ${X.fmtScore(g, b)} · ${hst.length} played`, `En iyi ${X.fmtScore(g, b)} · ${hst.length} kez`) : L('Not played yet', 'Henüz oynanmadı'))); }

// ---------- Game page: pick a level, press Start ----------
export function simpleGame(g) {
  const saved = store.get('cfg.' + g.id, null); let preset = saved?.preset || (g.presets ? g.defaultPreset || 'medium' : null);
  const cfgFor = (p) => { const c = Object.assign({}, X.defaults(g), saved?.cfg || {}); if (g.presets && p !== 'custom' && g.presets[p]) Object.assign(c, g.presets[p]); return c; };
  const w = h('div.sw.st-game'); const hst = history(g.id); const b = hst.length ? X.bestOf(g, hst) : null;
  w.appendChild(h('a.st-back', { href: '#/' }, '← ' + L('All games', 'Tüm oyunlar')));
  w.appendChild(h('h1.st-h1', LL(g.name))); w.appendChild(h('p.st-lead', LL(g.blurb)));
  const rs = store.get('resume.' + g.id, null);
  const box = h('div.st-start'); const sum = h('div.st-sum');
  const levels = g.presets ? h('div.st-levels', { role: 'radiogroup', 'aria-label': L('Level', 'Seviye') }) : null;
  const drawLv = () => { if (!levels) return; clear(levels); for (const p of [...Object.keys(g.presets), ...(saved?.preset === 'custom' ? ['custom'] : [])]) levels.appendChild(h('button.st-lv' + (p === preset ? '.on' : ''), { role: 'radio', 'aria-checked': String(p === preset), onclick: () => { preset = p; store.set('cfg.' + g.id, { preset: p, cfg: saved?.cfg || {} }); drawLv(); } }, LL(X.PRESET_L[p] || ['Custom', 'Özel'])));
    sum.textContent = X.cfgSummary(g, cfgFor(preset), preset, false).split(' · ').filter((x) => !/stats|istatistik/.test(x)).join(' · '); };
  const start = () => X.play(g, Object.assign({}, cfgFor(preset), { preset }));
  const practice = () => X.play(g, Object.assign({}, cfgFor(preset), { preset: 'practice' }), { mode: 'practice' });
  if (levels) box.appendChild(levels); box.appendChild(sum); drawLv(); if (!levels) sum.textContent = X.cfgSummary(g, cfgFor(null), null, false).split(' · ').filter((x) => !/stats|istatistik/.test(x)).join(' · ');
  box.appendChild(h('div.st-btns', rs ? h('button.st-go', { onclick: () => X.resume(g) }, L('Continue ▶', 'Devam et ▶')) : null, h('button.st-go' + (rs ? '.sec' : ''), { onclick: start, autofocus: !rs }, rs ? L('New round', 'Yeni tur') : L('Start ▶', 'Başla ▶')), h('button.st-prac', { onclick: practice }, L('Practice (not recorded)', 'Pratik (kaydedilmez)'))));
  w.appendChild(box);
  if (hst.length) w.appendChild(h('p.st-meta', L(`Your best: ${X.fmtScore(g, b)} · last: ${X.fmtScore(g, hst.at(-1).score)} · ${hst.length} sessions`, `En iyin: ${X.fmtScore(g, b)} · son: ${X.fmtScore(g, hst.at(-1).score)} · ${hst.length} oturum`)));
  let how = null; try { how = g.howto ? g.howto() : null; } catch {}
  if (how) w.appendChild(h('details.st-how', h('summary', L('How to play', 'Nasıl oynanır')), h('div', how)));
  w.appendChild(h('p.st-more', h('a', { href: '#/g/' + g.id + '?full=1' }, L('All settings, rules, tutorial and statistics →', 'Tüm ayarlar, kurallar, eğitim ve istatistikler →'))));
  X.setLobby({ start, practice });
  setTimeout(() => { const s = w.querySelector('.st-go:not(.sec)') || w.querySelector('.st-go'); if (s && !('ontouchstart' in window)) s.focus({ preventScroll: true }); }, 0);
  return w;
}

export const SIMPLE_CSS = `
.st-lang-m{display:none}
.simple .shell{display:block}.simple nav.sb,.simple .sb-back,.simple .crumbs,.simple .statusbar,.simple .top{display:none!important}
.simple .main{padding:0 0 calc(76px + env(safe-area-inset-bottom,0px))!important;margin:0;max-width:none}
.sbar{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:18px;height:56px;padding:0 20px;background:var(--pn);border-bottom:1px solid var(--bd)}
.st-logo{display:flex;align-items:center;gap:9px;font:600 17px var(--serif,Georgia,serif);color:var(--tx);text-decoration:none;white-space:nowrap}.st-logo img{width:26px;height:26px;border-radius:6px}
.st-tabs{display:flex;gap:4px;flex:1}.st-tab{display:flex;align-items:center;gap:7px;padding:8px 14px;border-radius:8px;color:var(--dim);text-decoration:none;font-size:14.5px;font-weight:500}
.st-tab:hover{background:var(--hv,rgba(0,0,0,.04));color:var(--tx)}.st-tab.on{color:var(--tx);background:var(--sel,#E9E2DD)}.st-ic{font-size:15px;opacity:.8}
.st-n{margin-left:6px;font-size:11px;padding:1px 6px;border-radius:9px;background:var(--acc);color:#fff}
.st-lang{border:1px solid var(--bd2,var(--bd));background:transparent;color:var(--tx);border-radius:8px;height:36px;min-width:44px;font-weight:600;cursor:pointer}
.sw{max-width:1100px;margin:0 auto;padding:22px 20px 40px}
.st-h1{font:500 30px var(--serif,Georgia,serif);margin:4px 0 14px;color:var(--tx)}
.st-sec{margin:22px 0 6px}.st-sec h2{font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:var(--dim);font-weight:600;margin:0 0 10px;display:flex;gap:8px;align-items:center}.st-cnt{font-weight:400}
.st-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.st-card{display:flex;flex-direction:column;gap:6px;padding:14px 15px;border:1px solid var(--bd);border-radius:10px;background:var(--pn);text-decoration:none;color:var(--tx);min-height:104px;transition:border-color .12s,transform .12s}
.st-card:hover,.st-card:focus-visible{border-color:var(--acc);outline:none}.st-card:active{transform:scale(.99)}
.st-card b{font-size:15.5px;font-weight:600}.st-bl{font-size:13px;color:var(--dim);line-height:1.4;flex:1}.st-meta{font-size:12px;color:var(--dim);font-variant-numeric:tabular-nums}
.st-search{width:100%;max-width:420px;height:44px;padding:0 14px;border:1px solid var(--bd);border-radius:10px;background:var(--pn);color:var(--tx);font-size:15px;margin:4px 0 4px}
.st-row{display:flex;gap:10px;flex-wrap:wrap}.st-cont{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:12px 16px;border:1px solid var(--acc);border-radius:10px;background:var(--pn);color:var(--tx);cursor:pointer;min-width:220px;text-align:left}
.st-cont span{font-size:12.5px;color:var(--dim);font-variant-numeric:tabular-nums}.st-cont i{font-style:normal;color:var(--acc);font-weight:600;font-size:13px}
.st-empty{color:var(--dim)}
.st-game{max-width:720px}.st-back{display:inline-block;color:var(--dim);text-decoration:none;font-size:14px;margin-bottom:6px;padding:6px 0}.st-lead{color:var(--dim);font-size:15px;line-height:1.5;margin:0 0 18px}
.st-start{padding:18px;border:1px solid var(--bd);border-radius:12px;background:var(--pn);display:flex;flex-direction:column;gap:12px}
.st-levels{display:flex;gap:6px;flex-wrap:wrap}.st-lv{flex:1;min-width:84px;height:44px;border:1px solid var(--bd);border-radius:9px;background:transparent;color:var(--tx);font-size:15px;cursor:pointer}
.st-lv.on{border-color:var(--acc);background:var(--sel,#E9E2DD);font-weight:600}
.st-sum{font-size:13.5px;color:var(--dim);line-height:1.4}
.st-btns{display:flex;gap:10px;flex-wrap:wrap}.st-go{flex:1;min-width:160px;height:52px;border:0;border-radius:10px;background:var(--acc);color:#fff;font-size:17px;font-weight:600;cursor:pointer}
.st-go.sec{background:transparent;color:var(--tx);border:1px solid var(--bd2,var(--bd))}.st-prac{height:52px;padding:0 16px;border:1px solid var(--bd);border-radius:10px;background:transparent;color:var(--dim);font-size:14px;cursor:pointer}
.st-how{margin:18px 0 0;border:1px solid var(--bd);border-radius:10px;background:var(--pn);padding:0 14px}.st-how summary{cursor:pointer;padding:12px 0;font-weight:600}.st-how>div{padding:0 0 14px;font-size:14px;line-height:1.55}
.st-more{margin-top:16px;font-size:13.5px}.st-more a{color:var(--dim)}
/* rounds: nothing but the game */
.simple.in-game .sbar{display:none}.simple.in-game .gtop .tbtn:not(.keep){display:none}.simple.in-game .wrap{max-width:860px;margin:0 auto;padding-top:8px}
.simple .res-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:6px 0 14px}.simple .res-actions .btn{min-height:46px;padding:0 20px;font-size:15px}
@media(max-width:760px){
 .sbar{position:fixed;top:auto;bottom:0;left:0;right:0;height:auto;padding:4px 4px calc(4px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--bd);border-bottom:0;gap:0}
 .st-logo,.st-r{display:none}.st-tabs{justify-content:space-around}.st-tab{flex-direction:column;gap:2px;padding:6px 4px;font-size:11.5px;flex:1;align-items:center;min-height:52px;justify-content:center}.st-ic{font-size:19px}.st-tab.on{background:transparent;color:var(--acc)}
 .st-n{position:absolute;margin:-30px 0 0 28px}.st-tab{position:relative}
 .sw{padding:14px 14px 28px}.st-h1{font-size:24px}.st-grid{grid-template-columns:1fr 1fr;gap:8px}.st-card{min-height:92px;padding:12px}.st-card b{font-size:14.5px}.st-bl{display:none}
 .st-search{max-width:none}.st-go{min-width:0;flex:none;width:100%}.st-btns{flex-direction:column}.st-prac{height:46px}
 .st-lang-m{display:block;float:right}}
@media(max-width:760px){.simple .ai-fab{bottom:calc(76px + env(safe-area-inset-bottom,0px))!important;width:46px;height:46px;font-size:13px}}
@media(max-width:340px){.st-grid{grid-template-columns:1fr}}
`;
