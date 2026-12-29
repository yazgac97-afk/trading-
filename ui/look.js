// Colours of the app: themes, the accent colour and the small window where they are chosen.
import { h, L, S, btn, ib, icon, seg, dialog, emit, clear } from './lib.js'; import { get, put, THEMES, LIGHT } from './store.js';
const sys = matchMedia('(prefers-color-scheme: light)');
export const ACC = [['', 'Temanın rengi', 'Theme colour'], ['amber', 'Kehribar', 'Amber'], ['blue', 'Mavi', 'Blue'], ['teal', 'Turkuaz', 'Teal'], ['green', 'Yeşil', 'Green'], ['violet', 'Mor', 'Violet'], ['red', 'Kırmızı', 'Red']];
export const themeId = () => { const t = get('theme'); return t === 'auto' ? (sys.matches ? 'white' : 'tt-dark') : THEMES.some(x => x[0] === t) ? t : 'tt-dark'; };
export function applyLook() { const e = document.documentElement, t = themeId(); e.dataset.theme = t; e.dataset.tone = LIGHT.has(t) ? 'light' : 'dark'; const a = get('accent'); if (a) e.dataset.accent = a; else delete e.dataset.accent; }
sys.addEventListener('change', () => { if (get('theme') === 'auto') applyLook(); });
const mini = id => h('span.tmini', { 'data-theme': id, 'data-tone': LIGHT.has(id) ? 'light' : 'dark', 'aria-hidden': 'true' }, h('i.t1', h('b'), h('b.o'), h('b')), h('i.t2', h('u'), h('s'), h('s'), h('s.k'), h('em')));
/** Theme, accent, page colour and size in one place; every choice shows at once behind the window. */
export async function lookDialog() {
  const { applyZoom } = await import('./app.js'); const body = h('div.bd'); const set = async (k, v) => { await put(k, v); applyLook(); emit('set', k); draw(); };
  const draw = () => { const y = body.scrollTop; clear(body).append(h('h3', L('Tema', 'Theme')), h('div.tgrid', { role: 'radiogroup', 'aria-label': L('Tema', 'Theme') }, THEMES.map(([k, tr, en]) => h('button.tcard', { type: 'button', role: 'radio', 'aria-checked': String(get('theme') === k), class: get('theme') === k ? 'on' : '', 'data-theme-pick': k, onclick: () => set('theme', k) }, k === 'auto' ? h('span.tduo', mini('white'), mini('tt-dark')) : mini(k), h('span', L(tr, en), get('theme') === k && icon('check', 14))))),
    h('h3', L('Vurgu rengi', 'Accent colour')), h('div.row.wrap', { role: 'radiogroup', 'aria-label': L('Vurgu rengi', 'Accent colour') }, ACC.map(([k, tr, en]) => h('button.acd', { type: 'button', role: 'radio', 'aria-checked': String((get('accent') || '') === k), class: (get('accent') || '') === k ? 'on' : '', 'data-acc-pick': k || 'none', title: L(tr, en), 'aria-label': L(tr, en), onclick: () => set('accent', k || null) }, k ? h('i', { 'data-accent': k, 'data-tone': document.documentElement.dataset.tone }) : L('Otomatik', 'Automatic')))),
    h('h3', L('PDF sayfaları', 'PDF pages')), seg([['white', L('Beyaz', 'White')], ['sepia', L('Krem', 'Cream')], ['dark', L('Koyu', 'Dark')]], get('pageTheme'), v => set('pageTheme', v)),
    h('h3', L('Yazı ve düğme boyutu', 'Size of text and buttons')), h('div.row', ib('minus', L('Küçült', 'Smaller'), () => applyZoom(get('zoom') - 0.1)), h('b.zv', { style: { minWidth: '54px', textAlign: 'center' } }, Math.round(get('zoom') * 100) + '%'), ib('plus', L('Büyüt', 'Larger'), () => applyZoom(get('zoom') + 0.1)))); body.scrollTop = y; };
  draw(); dialog(L('Görünüm', 'Appearance'), body, c => [btn(L('Tamam', 'Done'), () => c(), { c: 'pri' })]); void S;
}
