/* ===== Typography system v3: font families per role, per-area sizes, weight, line height, presets, zoom =====
   Every font is either bundled locally (OFL) or a Windows system font used through local() only. */
(function (G) {
  'use strict';
  const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const SS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const FONTS = {
    inter: { name: 'Inter', css: '"Inter", "Segoe UI Local", "Segoe UI", Roboto, Arial, sans-serif', kind: 'sans' },
    plex: { name: 'IBM Plex Sans', css: '"IBM Plex Sans", "Inter", "Segoe UI", Arial, sans-serif', kind: 'sans' },
    roboto: { name: 'Roboto', css: '"Roboto", "Helvetica Neue", Arial, sans-serif', kind: 'sans' },
    segoe: { name: 'Segoe UI', css: '"Segoe UI Local", "Segoe UI", "Inter", Arial, sans-serif', kind: 'sans', system: true },
    jetbrains: { name: 'JetBrains Mono', css: '"JetBrains Mono", "IBM Plex Mono", Consolas, monospace', kind: 'mono' },
    plexmono: { name: 'IBM Plex Mono', css: '"IBM Plex Mono", "JetBrains Mono", Consolas, monospace', kind: 'mono' },
  };
  // sizes in px; the three presets requested: Compact Terminal, Balanced Professional, Comfortable Learning
  const PRESETS = {
    compact: { name: { en: 'Compact Terminal', tr: 'Kompakt Terminal' }, ui: 13, menu: 13, table: 12.5, q: 18, expl: 15, num: 34, timer: 28, stat: 24, weight: 400, strong: 500, lh: 1.42 },
    balanced: { name: { en: 'Balanced Professional', tr: 'Dengeli Profesyonel' }, ui: 14, menu: 13.5, table: 13.5, q: 20, expl: 16, num: 42, timer: 34, stat: 28, weight: 400, strong: 500, lh: 1.5 },
    comfortable: { name: { en: 'Comfortable Learning', tr: 'Rahat Öğrenme' }, ui: 15, menu: 14, table: 14, q: 23, expl: 17.5, num: 50, timer: 42, stat: 34, weight: 400, strong: 600, lh: 1.62 },
  };
  const DEF = Object.assign({ preset: 'balanced', ui_f: 'inter', read_f: 'plex', num_f: 'jetbrains', zoom: 100 }, PRESETS.balanced);
  const RANGE = { ui: [11, 18], menu: [11, 17], table: [11, 17], q: [16, 30], expl: [13, 20], num: [28, 60], timer: [20, 48], stat: [18, 44], lh: [1.25, 1.8], weight: [300, 500], strong: [500, 700], zoom: [80, 200] };
  const TY = G.TYPO = { FONTS, PRESETS, RANGE, DEF };
  TY.get = () => Object.assign({}, DEF, LS('oa3.typo', {}));
  TY.set = patch => { const c = Object.assign(TY.get(), patch); SS('oa3.typo', c); TY.apply(); return c; };
  TY.preset = id => { const p = PRESETS[id]; if (!p) return; const c = TY.get(); const keep = { ui_f: c.ui_f, read_f: c.read_f, num_f: c.num_f, zoom: c.zoom }; SS('oa3.typo', Object.assign({}, DEF, p, keep, { preset: id })); TY.apply(); };
  TY.reset = () => { SS('oa3.typo', {}); TY.apply(); };
  const clamp = (k, v) => { const r = RANGE[k]; if (!r || typeof v !== 'number' || isNaN(v)) return v; return Math.max(r[0], Math.min(r[1], v)); };
  TY.apply = () => {
    const c = TY.get(), st = document.documentElement.style; const f = k => (FONTS[c[k]] || FONTS.inter).css;
    st.setProperty('--font', f('ui_f')); st.setProperty('--font-read', f('read_f')); st.setProperty('--mono', f('num_f')); st.setProperty('--font-num', f('num_f'));
    [['ui', '--fs-ui'], ['menu', '--fs-menu'], ['table', '--fs-table'], ['q', '--fs-q'], ['expl', '--fs-expl'], ['num', '--fs-num'], ['timer', '--fs-timer'], ['stat', '--fs-stat']].forEach(([k, v]) => st.setProperty(v, clamp(k, +c[k]) + 'px'));
    st.setProperty('--fs', clamp('ui', +c.ui) + 'px'); st.setProperty('--fw', clamp('weight', +c.weight)); st.setProperty('--fw-strong', clamp('strong', +c.strong)); st.setProperty('--lh', clamp('lh', +c.lh));
    const z = clamp('zoom', +c.zoom || 100); document.documentElement.style.zoom = z === 100 ? '' : (z / 100);
    document.documentElement.dataset.typo = c.preset || 'custom';
  };
  // the theme module calls TH.apply() on load and on change; typography is applied after it so the user's
  // font choices always win over the theme's legacy font fields
  const prevApply = G.THEME && G.THEME.apply; if (prevApply) G.THEME.apply = () => { prevApply(); TY.apply(); };
  TY.apply();
})(window);
