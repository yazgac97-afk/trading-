/* ===== Themes: TT-style design tokens, 10 presets, custom editor, density, import/export =====
   Theme changes only touch CSS variables on <html>; they never re-render or reset an active session. */
(function (G) {
  'use strict';
  const KEYS = ['bg', 'bg2', 'panel', 'phead', 'grid', 'line', 'text', 'muted', 'dim', 'accent', 'bid', 'ask', 'good', 'bad', 'sel', 'focus', 'timer', 'prog', 'c1', 'c2', 'c3', 'c4'];
  const LABEL = { bg: 'Main background', bg2: 'Secondary background', panel: 'Panel', phead: 'Panel header', grid: 'Grid background', line: 'Grid separators', text: 'Primary text', muted: 'Secondary text', dim: 'Muted text', accent: 'Accent', bid: 'Bid / info', ask: 'Ask / alert', good: 'Correct / positive', bad: 'Incorrect / negative', sel: 'Selected row', focus: 'Active border', timer: 'Timer', prog: 'Progress', c1: 'Chart 1', c2: 'Chart 2', c3: 'Chart 3', c4: 'Chart 4' };
  const TT = { bg: '#101215', bg2: '#15181C', panel: '#1B1E23', phead: '#252930', grid: '#171A1E', line: '#343A43', text: '#E8EBF0', muted: '#A4ADBB', dim: '#87909E', accent: '#FFAB00', bid: '#368CFF', ask: '#F04455', good: '#22C98B', bad: '#FF5263', sel: '#253A52', focus: '#529BFF', timer: '#FFAB00', prog: '#368CFF', c1: '#FFAB00', c2: '#368CFF', c3: '#22C98B', c4: '#F04455' };
  const P = {
    'tt-dark': { name: 'TT Dark', dark: true, c: TT },
    'tt-black': { name: 'TT Black OLED', dark: true, c: Object.assign({}, TT, { bg: '#000000', bg2: '#050505', panel: '#0B0B0C', phead: '#141518', grid: '#060607', line: '#24272C', sel: '#1A2B3F' }) },
    'tt-classic': { name: 'TT Classic', dark: true, c: Object.assign({}, TT, { bg: '#1E1E1E', bg2: '#232323', panel: '#2A2A2A', phead: '#3A3A3A', grid: '#252525', line: '#444444', text: '#F0F0F0', muted: '#B5B5B5', dim: '#8E8E8E', accent: '#FFC000', bid: '#4F9DFF', ask: '#FF4F4F', sel: '#34465C' }) },
    'tt-midnight': { name: 'TT Midnight', dark: true, c: Object.assign({}, TT, { bg: '#0B1020', bg2: '#0F152A', panel: '#141B33', phead: '#1C2546', grid: '#10172C', line: '#2A3560', muted: '#A3AECF', dim: '#7F8AAE', sel: '#22356A', focus: '#6A8CFF' }) },
    'tt-bluegrid': { name: 'TT Blue Grid', dark: true, c: Object.assign({}, TT, { bg: '#0D1418', bg2: '#101A20', panel: '#13212A', phead: '#1A2E3A', grid: '#0F1C24', line: '#24414F', muted: '#9DB4C0', dim: '#7A929E', accent: '#FFAB00', sel: '#1D4258', focus: '#3FB3FF' }) },
    'tt-slate': { name: 'TT Slate', dark: true, c: Object.assign({}, TT, { bg: '#1A1D21', bg2: '#1F2328', panel: '#262B31', phead: '#30363E', grid: '#22262B', line: '#3E454F', muted: '#AEB6C1', dim: '#8B94A0', sel: '#2E4560' }) },
    'tt-light': { name: 'TT Light', dark: false, c: { bg: '#E9ECF0', bg2: '#F1F3F6', panel: '#FFFFFF', phead: '#DDE2E8', grid: '#F7F8FA', line: '#C5CCD5', text: '#14181D', muted: '#4D5866', dim: '#6B7684', accent: '#B36B00', bid: '#1F64D1', ask: '#C42235', good: '#0E8A5C', bad: '#C8283B', sel: '#D3E2F5', focus: '#2F6FD6', timer: '#B36B00', prog: '#1F64D1', c1: '#B36B00', c2: '#1F64D1', c3: '#0E8A5C', c4: '#C42235' } },
    'amber': { name: 'Bloomberg-inspired Amber', dark: true, c: Object.assign({}, TT, { bg: '#000000', bg2: '#070604', panel: '#0E0C08', phead: '#1E1A10', grid: '#080705', line: '#3A3220', text: '#FFB000', muted: '#D8A040', dim: '#A57D35', accent: '#FFB000', bid: '#4FA3FF', ask: '#FF5F4A', good: '#3FD08F', bad: '#FF5F4A', sel: '#2C2410', focus: '#FFB000', timer: '#FFB000', prog: '#FFB000' }) },
    // colours sampled from the user's own screen recordings of the Tradermath practice tests (paper background, deep-red actions)
    'tm-paper': { name: 'Paper Red (Tradermath-style)', dark: false, skin: 'tm', c: { bg: '#F4F0ED', bg2: '#EFEAE6', panel: '#FBFAF8', phead: '#F1ECE8', grid: '#F8F5F2', line: '#E4DDD8', text: '#2D2926', muted: '#6F6765', dim: '#817D7A', accent: '#D31D08', bid: '#9C1406', ask: '#D31D08', good: '#2E7D4F', bad: '#C0261A', sel: '#FEECEC', focus: '#E8796C', timer: '#E63A26', prog: '#E63A26', c1: '#D31D08', c2: '#2D2926', c3: '#2E7D4F', c4: '#9C1406' } },
    'mono': { name: 'Monochrome', dark: true, c: { bg: '#111111', bg2: '#161616', panel: '#1C1C1C', phead: '#272727', grid: '#181818', line: '#3A3A3A', text: '#EDEDED', muted: '#B0B0B0', dim: '#8A8A8A', accent: '#FFFFFF', bid: '#D0D0D0', ask: '#9A9A9A', good: '#FFFFFF', bad: '#8C8C8C', sel: '#333333', focus: '#FFFFFF', timer: '#FFFFFF', prog: '#BBBBBB', c1: '#FFFFFF', c2: '#BBBBBB', c3: '#888888', c4: '#555555' } },
  };
  const DEF_FONT = { family: 'Roboto, Helvetica Neue, Arial, sans-serif', mono: 'Roboto, Helvetica Neue, Arial, sans-serif', size: 14, row: 26 };
  const DENS = { ultra: { row: 20, pad: 4, fs: 12 }, compact: { row: 24, pad: 6, fs: 13 }, standard: { row: 28, pad: 8, fs: 14 }, comfortable: { row: 34, pad: 11, fs: 15 } };
  const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const SS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const TH = G.THEME = { presets: P, keys: KEYS, label: LABEL, dens: DENS };
  TH.current = () => LS('oa2.theme', 'tt-dark');
  TH.custom = () => LS('oa2.theme.custom', { base: 'tt-dark', c: Object.assign({}, TT), font: Object.assign({}, DEF_FONT), dark: true });
  TH.density = () => LS('oa2.density', 'compact');
  TH.colors = () => { const id = TH.current(); if (id === 'custom') return TH.custom().c; return (P[id] || P['tt-dark']).c; };
  TH.font = () => TH.current() === 'custom' ? Object.assign({}, DEF_FONT, TH.custom().font) : DEF_FONT;
  TH.isDark = () => TH.current() === 'custom' ? TH.custom().dark !== false : (P[TH.current()] || P['tt-dark']).dark;
  const mix = (a, b, w) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const r = (x, s) => (x >> s) & 255; const m = s => Math.round(r(pa, s) * (1 - w) + r(pb, s) * w); return '#' + [16, 8, 0].map(s => m(s).toString(16).padStart(2, '0')).join(''); };
  TH.apply = () => {
    const c = TH.colors(), f = TH.font(), d = DENS[TH.density()] || DENS.compact, st = document.documentElement.style;
    KEYS.forEach(k => st.setProperty('--' + k, c[k] || TT[k]));
    // legacy aliases used by v1 components
    st.setProperty('--panel2', c.phead); st.setProperty('--line2', mix(c.line, c.text, .18)); st.setProperty('--accent2', c.bid); st.setProperty('--red', c.ask); st.setProperty('--red2', mix(c.ask, '#000000', .2));
    st.setProperty('--paper', c.panel); st.setProperty('--qfill', c.phead); st.setProperty('--shade', mix(c.muted, c.bg, .35)); st.setProperty('--ink', c.text); st.setProperty('--bar', c.timer);
    st.setProperty('--shadow', TH.isDark() ? '0 1px 0 rgba(255,255,255,.02), 0 6px 18px rgba(0,0,0,.35)' : '0 1px 2px rgba(0,0,0,.06), 0 6px 16px rgba(20,30,40,.08)');
    st.setProperty('--font', f.family); st.setProperty('--mono', f.mono); st.setProperty('--fs', (f.size || d.fs) + 'px'); st.setProperty('--row', (d.row) + 'px'); st.setProperty('--pad', d.pad + 'px');
    document.documentElement.dataset.theme = TH.isDark() ? 'dark' : 'light'; document.documentElement.dataset.density = TH.density();
    const pr = P[TH.current()]; if (pr && pr.skin) document.documentElement.dataset.skin = pr.skin; else delete document.documentElement.dataset.skin;
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = c.bg;
  };
  TH.set = id => { SS('oa2.theme', id); TH.apply(); };
  TH.setDensity = d => { SS('oa2.density', d); TH.apply(); };
  TH.saveCustom = cu => { SS('oa2.theme.custom', cu); TH.apply(); };
  TH.export = () => { const id = TH.current(); return JSON.stringify({ oaTheme: 1, name: id === 'custom' ? 'Custom' : P[id].name, dark: TH.isDark(), colors: TH.colors(), font: TH.font(), density: TH.density() }, null, 2); };
  TH.import = txt => { const o = JSON.parse(txt); if (!o || o.oaTheme !== 1 || !o.colors) throw new Error('not a Trader Math Assessments theme file'); const c = {}; KEYS.forEach(k => { const v = o.colors[k]; if (v && /^#[0-9a-fA-F]{6}$/.test(v)) c[k] = v; else c[k] = TT[k]; }); TH.saveCustom({ base: 'import', c, font: Object.assign({}, DEF_FONT, o.font || {}), dark: o.dark !== false }); TH.set('custom'); if (o.density && DENS[o.density]) TH.setDensity(o.density); };
  TH.toggle = () => TH.set(TH.isDark() ? 'tt-light' : 'tt-dark');
  G.toggleTheme = TH.toggle;
  try { const cu = LS('oa2.theme.custom', null); if (cu && cu.font && (/Segoe UI/.test(cu.font.family || '') || /Cascadia/.test(cu.font.mono || ''))) { cu.font.family = DEF_FONT.family; cu.font.mono = DEF_FONT.mono; SS('oa2.theme.custom', cu); } } catch (e) { }
  // migrate v1 theme pref
  if (LS('oa2.theme', null) == null) { const old = LS('oa.theme', 'dark'); SS('oa2.theme', old === 'light' ? 'tt-light' : 'tt-dark'); }
  TH.apply();
})(window);
