/* ===== App shell v2: prefs, modal, charts, router, command bar, terminal frame, keyboard, settings ===== */
(function (G) {
  'use strict';
  const U = G.U, t = k => G.t(k); const UI = G.UI = {};
  const $ = (s, el = document) => el.querySelector(s);
  UI.$ = $;
  const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const SS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  G.getPref = (k, d) => LS('oa.pref.' + k, d); G.setPref = (k, v) => SS('oa.pref.' + k, v);
  G.root = () => document.getElementById('app');
  G.go = h => { if (location.hash === h) G.route(); else location.hash = h; };
  G.toggleFullscreen = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { } };
  G.modal = (title, msg, buttons) => { const m = document.createElement('div'); m.className = 'modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); const prevFocus = document.activeElement;
    m.innerHTML = `<div class="mbox"><div class="mh"><b>${title}</b><button class="icon-btn mx" aria-label="Close">✕</button></div><div class="mmsg">${msg}</div><div class="mbtns">${buttons.map((b, i) => `<button class="btn ${b[2] || 'ghost'}" data-i="${i}">${b[0]}</button>`).join('')}</div></div>`; document.body.appendChild(m);
    let pop = null; const close = () => { if (pop) { pop(); pop = null; } m.remove(); if (prevFocus && prevFocus.focus && document.contains(prevFocus)) try { prevFocus.focus({ preventScroll: true }); } catch (e) { } };
    const act = i => { const f = buttons[i][1]; let r; if (f) r = f(); if (r !== false) close(); };
    m.querySelector('.mx').onclick = close; m.onclick = e => { if (e.target === m) close(); }; const bs = [...m.querySelectorAll('.mbtns .btn')]; bs.forEach(b => b.onclick = () => act(+b.dataset.i));
    const pri = bs[bs.length - 1]; if (pri) pri.focus();
    if (G.KEYS) pop = G.KEYS.push('dialog', { 'app.escape': () => close(), 'list.open': () => { const fb = bs.indexOf(document.activeElement); act(fb >= 0 ? fb : bs.length - 1); }, 'lab.left': () => { const i = bs.indexOf(document.activeElement); (bs[Math.max(0, i - 1)] || bs[0]).focus(); }, 'lab.right': () => { const i = bs.indexOf(document.activeElement); (bs[Math.min(bs.length - 1, i + 1)] || pri).focus(); }, 'app.fullscreen': () => false }, { modal: true, prio: G.KEYS.PRIO.dialog, scope: 'dialog', text: ['list.open', 'app.escape'] });
    m._close = close; return m; };
  UI.L = o => G.L(o);
  UI.fmtS = ms => ms == null ? '–' : (ms / 1000).toFixed(ms < 10000 ? 2 : 1) + 's';
  UI.fmtPct = v => v == null ? '–' : Math.round(v * 100) + '%';
  UI.ago = ts => { if (!ts) return t('never'); const d = Math.floor((Date.now() - ts) / 864e5); if (d <= 0) return t('today'); return d + t('days'); };
  UI.date = ts => new Date(ts).toLocaleDateString(G.LANG.ui === 'tr' ? 'tr-TR' : 'en-GB', { day: '2-digit', month: 'short' }) + ' ' + new Date(ts).toLocaleTimeString(G.LANG.ui === 'tr' ? 'tr-TR' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  // ---- charts (SVG, tabular, interactive points with tooltip)
  let tip = null; const showTip = (e, txt) => { if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.appendChild(tip); } tip.textContent = txt; tip.style.left = (e.clientX + 12) + 'px'; tip.style.top = (e.clientY - 28) + 'px'; tip.hidden = false; };
  const hideTip = () => { if (tip) tip.hidden = true; };
  UI.line = (series, o = {}) => { // series: [{name, color, pts:[{x,y,label,href}]}]
    const W = o.w || 520, H = o.h || 150, P = { l: 34, r: 8, t: 8, b: 18 }; const all = series.flatMap(s => s.pts.filter(p => p.y != null));
    if (!all.length) return `<div class="sp-empty">${t('noData')}</div>`;
    const xs = all.map(p => p.x); let mnX = Math.min(...xs), mxX = Math.max(...xs); if (mnX === mxX) { mnX -= 1; mxX += 1; }
    let mnY = o.min != null ? o.min : Math.min(...all.map(p => p.y)), mxY = o.max != null ? o.max : Math.max(...all.map(p => p.y)); if (mnY === mxY) { mnY -= 1; mxY += 1; }
    const X = x => P.l + (x - mnX) / (mxX - mnX) * (W - P.l - P.r), Y = y => H - P.b - (y - mnY) / (mxY - mnY) * (H - P.t - P.b);
    let s = `<svg class="chart2" viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none" style="max-height:${H}px">`;
    for (let i = 0; i <= 3; i++) { const v = mnY + (mxY - mnY) * i / 3; s += `<line class="gl" x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${P.l - 4}" y="${Y(v) + 3}" text-anchor="end">${o.fmtY ? o.fmtY(v) : U.round(v, 1)}</text>`; }
    series.forEach((sr, si) => { const pts = sr.pts.filter(p => p.y != null); const c = sr.color || `var(--c${si + 1})`;
      if (pts.length > 1) s += `<polyline fill="none" stroke="${c}" stroke-width="${sr.w || 1.6}" ${sr.dash ? 'stroke-dasharray="4 3"' : ''} points="${pts.map(p => X(p.x) + ',' + Y(p.y)).join(' ')}"/>`;
      if (!sr.noPts) pts.forEach(p => s += `<circle class="pt" cx="${X(p.x)}" cy="${Y(p.y)}" r="3" fill="${c}" data-tip="${U.esc(p.label || (sr.name + ': ' + U.round(p.y, 2)))}" ${p.href ? `data-href="${p.href}"` : ''}/>`); });
    if (o.xlab) s += `<text x="${P.l}" y="${H - 4}">${U.esc(o.xlab[0])}</text><text x="${W - P.r}" y="${H - 4}" text-anchor="end">${U.esc(o.xlab[1])}</text>`;
    return s + '</svg>';
  };
  UI.bars = (items, o = {}) => { const W = o.w || 520, H = o.h || 130; if (!items.length) return `<div class="sp-empty">${t('noData')}</div>`; const mx = Math.max(...items.map(i => i.v), 1e-9); const bw = (W - 30) / items.length;
    return `<svg class="chart2" viewBox="0 0 ${W} ${H}" width="100%" style="max-height:${H}px">${items.map((it, i) => { const h = it.v / mx * (H - 26); return `<rect class="pt" x="${26 + i * bw + 1}" y="${H - 16 - h}" width="${Math.max(1, bw - 2)}" height="${h}" fill="${it.c || 'var(--bid)'}" data-tip="${U.esc(it.tip || it.l + ': ' + it.v)}"/>${items.length <= 16 ? `<text x="${26 + i * bw + bw / 2}" y="${H - 4}" text-anchor="middle">${U.esc(it.l)}</text>` : ''}`; }).join('')}</svg>`; };
  UI.bindCharts = el => { el.querySelectorAll('[data-tip]').forEach(p => { p.onmousemove = e => showTip(e, p.dataset.tip); p.onmouseleave = hideTip; if (p.dataset.href) p.onclick = () => G.go(p.dataset.href); }); };
  UI.trendSVG = vals => { const v = vals.filter(x => x != null); if (v.length < 2) return ''; const mn = Math.min(...v), mx = Math.max(...v); const W = 60, H = 14; const pts = v.map((y, i) => `${i * W / (v.length - 1)},${H - 1 - (mx === mn ? H / 2 : (y - mn) / (mx - mn) * (H - 2))}`).join(' '); const up = v[v.length - 1] >= v[0]; return `<svg class="trend" width="${W}" height="${H}"><polyline fill="none" stroke="${up ? 'var(--good)' : 'var(--bad)'}" stroke-width="1.3" points="${pts}"/></svg>`; };

  // ---- key bindings (customisable global keys)
  const KDEF = { search: 'Ctrl+K', start: 'Ctrl+Enter', fullscreen: 'F11', ai: 'Ctrl+I', theme: 'Ctrl+Shift+L', view: 'Ctrl+Shift+V', match: 'M', nomatch: 'Z' };
  UI.keys = () => Object.assign({}, KDEF, LS('oa2.keys', {}));
  G.keyOf = a => { const m = { search: 'app.palette', start: 'app.start', fullscreen: 'app.fullscreen', ai: 'app.ai', theme: 'app.theme', view: 'app.view', match: 'game.match', nomatch: 'game.nomatch' }; return G.KEYS ? G.KEYS.show(m[a] || a) : UI.keys()[a]; };
  UI.keyMatch = (e, combo) => { if (!combo) return false; const p = combo.split('+'); const k = p.pop(); const want = { ctrl: p.includes('Ctrl'), shift: p.includes('Shift'), alt: p.includes('Alt') }; if (!!(e.ctrlKey || e.metaKey) !== want.ctrl || e.shiftKey !== want.shift || e.altKey !== want.alt) return false; return e.key.toUpperCase() === k.toUpperCase() || (k === 'Enter' && e.key === 'Enter'); };
  UI.comboOf = e => { const p = []; if (e.ctrlKey || e.metaKey) p.push('Ctrl'); if (e.shiftKey) p.push('Shift'); if (e.altKey) p.push('Alt'); if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null; p.push(e.key.length === 1 ? e.key.toUpperCase() : e.key); return p.join('+'); };
  // v3: the global keyboard listener lives in workspace.js (G.KEYS global layer)

  // ---- global search
  UI.searchIndex = () => { const out = []; G.ASSESS.forEach(A => A.modes.forEach(M => out.push({ k: A.title + ' ' + G.L(M.label) + ' ' + A.firm, l: A.title + ' · ' + G.L(M.label), s: (G.FIRMS.find(f => f.id === A.firm) || {}).name, h: `#/a/${A.id}/${M.id}` })));
    Object.keys(G.GENMETA).forEach(k => out.push({ k: k + ' ' + G.GENMETA[k], l: G.GENMETA[k], s: k, h: '#/practice/' + k }));
    (G.LIB || []).forEach(e => out.push({ k: e.n[0] + ' ' + e.n[1] + ' ' + e.cat, l: G.L({ en: e.n[0], tr: e.n[1] }), s: G.libCat(e.cat), h: '#/t/formula/' + e.id }));
    [['dash'], ['anal'], ['mist'], ['flash'], ['daily'], ['custom'], ['abc'], ['cube'], ['sky'], ['int'], ['ai'], ['settings']].forEach(([p]) => out.push({ k: t('nav_' + p), l: t('nav_' + p), s: '', h: '#/t/' + p })); return out; };
  const bindSearch = bar => { const inp = $('#gsearch', bar); if (!inp) return; let idx = null, sel = 0, res = [];
    const close = () => { const r = $('.cmd-res', bar); if (r) r.remove(); };
    inp.oninput = () => { idx = idx || UI.searchIndex(); const q = inp.value.trim().toLowerCase(); close(); if (!q) return; const words = q.split(/\s+/); res = idx.filter(x => words.every(w => x.k.toLowerCase().includes(w))).slice(0, 14); sel = 0;
      const d = document.createElement('div'); d.className = 'cmd-res'; d.innerHTML = res.map((r, i) => `<a href="${r.h}" class="${i === 0 ? 'on' : ''}"><span>${U.esc(r.l)}</span><small>${U.esc(r.s || '')}</small></a>`).join('') || `<a><span class="muted">—</span></a>`; inp.parentElement.appendChild(d); d.querySelectorAll('a').forEach(a => a.onclick = () => { close(); inp.value = ''; }); };
    inp.onkeydown = e => { const d = $('.cmd-res', bar); if (!d) return; const as = d.querySelectorAll('a'); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((a, i) => a.classList.toggle('on', i === sel)); } if (e.key === 'Enter' && res[sel]) { e.preventDefault(); close(); inp.value = ''; inp.blur(); G.go(res[sel].h); } };
    inp.onblur = () => setTimeout(close, 200); };

  // ---- command bar
  UI.cmdbar = (ctx = {}) => {
    const th = G.THEME.current(); const ai = G.AI.available();
    return `<header class="cmdbar"><a class="brand" href="#/"><span class="brand-lock"><img class="brand-logo" src="assets/logo-64.png" alt=""><span class="brand-txt"><b>Trader Math</b><small>Assessments</small></span></span></a><span class="cmd-pill hide-m">${U.esc(ctx.ws || t('nav_dash'))}</span>
      <div class="cmd-search"><input id="gsearch" placeholder="${t('search')}" autocomplete="off"></div>
      ${ctx.assess ? `<span class="cmd-pill hide-m">${U.esc(ctx.assess)}</span>` : ''}<span class="sp"></span>
      <select id="cbLang" class="hide-m" title="${t('lang')}"><option value="tr" ${G.LANG.ui === 'tr' ? 'selected' : ''}>TR</option><option value="en" ${G.LANG.ui === 'en' ? 'selected' : ''}>EN</option></select>
      <select id="cbTheme" class="hide-m" title="${t('theme')}">${Object.entries(G.THEME.presets).map(([k, v]) => `<option value="${k}" ${th === k ? 'selected' : ''}>${v.name}</option>`).join('')}<option value="custom" ${th === 'custom' ? 'selected' : ''}>Custom</option></select>
      <button class="icon-btn" id="cbAI" title="AI (${G.keyOf('ai')})" style="${ai ? 'color:var(--accent)' : ''}">AI</button><a class="icon-btn" href="#/t/settings" title="${t('settings')}" style="display:grid;place-items:center">⚙</a><button class="icon-btn hide-m" id="cbFS" title="${t('fullscreen')} (F11)">⛶</button>
      <span class="cmd-pill hide-m ${G.STORE.mode === 'indexeddb' ? 'ok' : 'warn'}" title="${t('localOnly')}">● <b>${G.STORE.mode === 'indexeddb' ? t('storageOk') : t('storageMem')}</b></span><span class="cmd-pill num hide-m" id="clock"></span></header>`;
  };
  let clockT = null;
  UI.bindCmdbar = el => { const bar = $('.cmdbar', el); if (!bar) return; bindSearch(bar);
    $('#cbLang', bar).onchange = e => { G.setLang('ui', e.target.value); G.route(); };
    $('#cbTheme', bar).onchange = e => G.THEME.set(e.target.value);
    $('#cbAI', bar).onclick = async () => G.AI.openFor(await G.AI.pageContext()); $('#cbFS', bar).onclick = G.toggleFullscreen;
    clearInterval(clockT); const ck = () => { const c = $('#clock'); if (c) c.textContent = new Date().toLocaleTimeString(G.LANG.ui === 'tr' ? 'tr-TR' : 'en-GB'); }; ck(); clockT = setInterval(ck, 1000); };

  // ---- terminal frame
  const NAV = [['', [['dash', '◧'], ['all', '☰'], ['firms', '▦'], ['fav', '★'], ['recent', '⟲']]], ['TRAIN', [['daily', '◷'], ['custom', '⚙'], ['mental', '±'], ['prob', 'ρ'], ['spatial', '◫'], ['cog', '◎'], ['abc', 'Ⓐ'], ['cube', '▣'], ['sky', '▤']]],
    ['REVIEW', [['mist', '✕'], ['formula', 'ƒ'], ['short', '⚡'], ['flash', '❏'], ['anal', '◔']]], ['AI', [['ai', '✦'], ['int', '☏']]], ['', [['settings', '⚙'], ['classic', '◻']]]];
  UI.frame = (page, ctx = {}) => {
    const el = G.root(); const navc = G.getPref('navCollapsed', false); const insp = ctx.inspector !== false && G.getPref('inspector', true);
    el.innerHTML = UI.cmdbar(ctx) + `<div class="term ${navc ? 'navc' : ''} ${insp ? '' : 'noinsp'}"><nav class="lnav">${NAV.map(([g, items]) => (g ? `<div class="ng">${g}</div>` : '') + items.map(([k, i]) => `<a href="${k === 'classic' ? '#/classic' : '#/t/' + k}" class="${page === k ? 'on' : ''}" title="${t('nav_' + k)}"><span class="ni">${i}</span><span class="nt">${t('nav_' + k)}</span></a>`).join('')).join('')}<button class="nb" id="navT"><span class="ni">${navc ? '»' : '«'}</span><span class="nt">${t('collapse')}</span></button></nav>
      <main class="tmain" id="tmain"></main>${insp ? `<aside class="insp" id="insp"></aside>` : ''}<section class="bpanel ${G.getPref('bpMin', false) ? 'min' : ''}" id="bpanel"></section></div>
      <nav class="mnav">${[['dash', '◧'], ['all', '☰'], ['daily', '◷'], ['mist', '✕'], ['anal', '◔'], ['settings', '⚙']].map(([k, i]) => `<a href="#/t/${k}" class="${page === k ? 'on' : ''}"><span>${i}</span>${t('nav_' + k).split(' ')[0]}</a>`).join('')}</nav>`;
    UI.bindCmdbar(el); $('#navT', el).onclick = () => { G.setPref('navCollapsed', !navc); G.route(); };
    if (ctx.bottom !== false) G.PAGES.bottom($('#bpanel', el)); else $('#bpanel', el).remove();
    return { main: $('#tmain', el), insp: $('#insp', el) };
  };

  // ---- settings page
  UI.settings = main => {
    const T = G.LANG.ui === 'tr'; const c = G.AI.cfg(); const N = G.AI.native(); const K = UI.keys(); const cu = G.THEME.custom();
    const langSel = (id, v, both) => `<select id="${id}"><option value="tr" ${v === 'tr' ? 'selected' : ''}>Türkçe</option><option value="en" ${v === 'en' ? 'selected' : ''}>English</option>${both ? `<option value="both" ${v === 'both' ? 'selected' : ''}>${t('both')}</option>` : ''}</select>`;
    main.innerHTML = `<div class="wpage"><h1>${t('settings')}</h1><div class="cols2">
      <div class="pnl"><div class="ph"><b>${t('s_lang')}</b></div><div class="pb cfg"><label>${t('s_ui')}${langSel('lu', G.LANG.ui)}</label><label>${t('s_expl')}${langSel('le', G.LANG.expl, true)}</label><label>${t('s_ai')}${langSel('la', G.LANG.ai, true)}</label><label>${t('s_q')}<select disabled><option>English</option></select><small class="muted">${t('s_qnote')}</small></label></div></div>
      <div class="pnl"><div class="ph"><b>${t('s_general')}</b></div><div class="pb cfg"><label>${t('s_view')}<select id="sv"><option value="term" ${G.getPref('view', 'term') === 'term' ? 'selected' : ''}>${t('v_term')}</option><option value="classic" ${G.getPref('view', 'term') === 'classic' ? 'selected' : ''}>${t('v_classic')}</option></select></label>
        <label>${t('s_density')}<select id="sd">${['ultra', 'compact', 'standard', 'comfortable'].map(d => `<option value="${d}" ${G.THEME.density() === d ? 'selected' : ''}>${t('den_' + d[0])}</option>`).join('')}</select></label>
        <label class="row"><input type="checkbox" id="skp" ${G.getPref('keypad', false) ? 'checked' : ''}> ${t('s_keypad')}</label><label class="row"><input type="checkbox" id="soff" ${LS('oa2.offline', false) ? 'checked' : ''}> ${t('s_offline')}</label>
        <label class="row"><input type="checkbox" id="sinsp" ${G.getPref('inspector', true) ? 'checked' : ''}> ${t('inspector')}</label></div></div>
      <div class="pnl"><div class="ph"><b>${t('theme')}</b></div><div class="pb"><div class="tmodes" style="grid-template-columns:repeat(2,1fr)">${Object.entries(G.THEME.presets).map(([k, v]) => `<button data-th="${k}" class="${G.THEME.current() === k ? 'on' : ''}"><b>${v.name}</b><span style="display:flex;gap:2px;margin-top:4px">${['bg', 'panel', 'accent', 'bid', 'ask', 'good'].map(x => `<i style="width:14px;height:10px;background:${v.c[x]};border:1px solid var(--line)"></i>`).join('')}</span></button>`).join('')}<button data-th="custom" class="${G.THEME.current() === 'custom' ? 'on' : ''}"><b>Custom</b></button></div>
        <div class="row" style="display:flex;gap:6px;flex-wrap:wrap"><button class="tbtn" id="thx">${t('exportTheme')}</button><label class="tbtn" style="display:inline-flex;align-items:center">${t('importTheme')}<input type="file" id="thi" accept=".json,application/json" hidden></label></div></div></div>
      <div class="pnl"><div class="ph"><b>${t('s_themeEd')}</b></div><div class="pb"><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;font-size:calc(var(--fs-ui)*0.8571)">${G.THEME.keys.map(k => `<label style="display:flex;justify-content:space-between;align-items:center;gap:6px">${G.THEME.label[k]}<input type="color" data-ck="${k}" value="${(cu.c[k] || '#000000').slice(0, 7)}"></label>`).join('')}</div>
        <div class="cfg"><label>Font<input id="tff" value="${U.esc(cu.font.family || '')}"></label><label>Mono<input id="tfm" value="${U.esc(cu.font.mono || '')}"></label><label>Font size (px)<input type="number" id="tfs" min="11" max="20" value="${cu.font.size || 14}"></label><label class="row"><input type="checkbox" id="tdk" ${cu.dark !== false ? 'checked' : ''}> Dark</label></div><button class="tbtn pri" id="tsave">Apply custom</button> <button class="tbtn" id="tcopy">${T ? 'Mevcut temadan kopyala' : 'Copy from current'}</button></div></div>
      <div class="pnl"><div class="ph"><b>AI</b></div><div class="pb cfg"><label>${t('aiProv')}<select id="aip"><option value="off" ${c.provider === 'off' ? 'selected' : ''}>${t('aiOff')}</option><option value="builtin" ${c.provider === 'builtin' ? 'selected' : ''} ${G.AI.builtinAvailable() ? '' : 'disabled'}>${t('aiBuiltin')}</option><option value="anthropic" ${c.provider === 'anthropic' ? 'selected' : ''} ${N ? '' : 'disabled'}>${t('aiAnth')}</option><option value="openai" ${c.provider === 'openai' ? 'selected' : ''} ${N ? '' : 'disabled'}>${t('aiOAI')}</option></select></label>
        ${c.provider === 'builtin' ? `<label>Tier<select id="ait"><option value="quick" ${c.tier === 'quick' ? 'selected' : ''}>quick</option><option value="default" ${c.tier === 'default' ? 'selected' : ''}>default</option><option value="complex" ${c.tier === 'complex' ? 'selected' : ''}>complex</option></select></label>` : ''}
        ${N && (c.provider === 'anthropic' || c.provider === 'openai') ? `<label>${t('aiEndpoint')}<input id="aiu" value="${U.esc(c.baseUrl || (c.provider === 'anthropic' ? 'https://api.anthropic.com' : 'https://api.openai.com/v1'))}"></label><label>${t('aiKey')} <span id="aiks" class="muted"></span><input type="password" id="aik" autocomplete="off" placeholder="••••••••"></label><div style="display:flex;gap:6px;grid-column:1/-1"><button class="tbtn" id="aikSave">Save key</button><button class="tbtn" id="aikDel">Remove key</button><button class="tbtn" id="aiLoad">${t('aiLoad')}</button></div><label style="grid-column:1/-1">${t('aiModel')}<select id="aim"><option value="${U.esc(c.model || '')}">${U.esc(c.model || '—')}</option></select></label>` : ''}
        <p class="muted" style="grid-column:1/-1;font-size:calc(var(--fs-ui)*0.8571)">${N ? t('aiKeyNote') : (T ? 'Kendi API anahtarınla kullanım yalnızca Windows uygulamasında mümkün (anahtar tarayıcı sayfasında saklanmaz).' : 'Own-key use is available only in the Windows app (keys are never stored in a web page).')} ${t('aiVerify')}</p></div></div>
      <div class="pnl"><div class="ph"><b>${t('s_keys')}</b></div><div class="pb"><table class="mini">${Object.keys(KDEF).map(k => `<tr><td>${k}</td><td class="r"><button class="tbtn" data-kb="${k}">${U.esc(K[k])}</button></td></tr>`).join('')}</table><p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${T ? 'Değiştirmek için düğmeye tıkla ve yeni tuşa bas. Test içi tuşlar: Enter gönder, 1–6 / A–D seçim, ← → gezinme, Esc kapat.' : 'Click a button and press the new key. In-test keys: Enter submit, 1–6 / A–D select, ← → navigate, Esc close.'}</p><button class="tbtn" id="kbr">${t('resetDefaults')}</button></div></div>
      <div class="pnl"><div class="ph"><b>${t('s_data')}</b></div><div class="pb"><p class="muted">${t('localOnly')} <span id="usage"></span></p><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="tbtn pri" id="bx">${t('export')}</button><label class="tbtn" style="display:inline-flex;align-items:center">${t('import')}<input type="file" id="bi" accept=".json,application/json" hidden></label><button class="tbtn" id="hc">${t('clearHist')}</button></div><div id="bmsg" class="muted" style="margin-top:6px"></div></div></div>
    </div></div>`;
    const re = () => UI.settings(main);
    $('#lu', main).onchange = e => { G.setLang('ui', e.target.value); G.route(); }; $('#le', main).onchange = e => G.setLang('expl', e.target.value); $('#la', main).onchange = e => G.setLang('ai', e.target.value);
    $('#sv', main).onchange = e => G.setPref('view', e.target.value); $('#sd', main).onchange = e => G.THEME.setDensity(e.target.value);
    $('#skp', main).onchange = e => G.setPref('keypad', e.target.checked); $('#soff', main).onchange = e => SS('oa2.offline', e.target.checked); $('#sinsp', main).onchange = e => { G.setPref('inspector', e.target.checked); };
    main.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { G.THEME.set(b.dataset.th); main.querySelectorAll('[data-th]').forEach(x => x.classList.toggle('on', x === b)); });
    $('#thx', main).onclick = () => UI.download('trader-math-assessments-theme.json', G.THEME.export());
    $('#thi', main).onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(txt => { try { G.THEME.import(txt); re(); } catch (err) { G.modal(t('importTheme'), U.esc(err.message), [['OK', null, 'red']]); } }); };
    $('#tcopy', main).onclick = () => { G.THEME.saveCustom({ base: G.THEME.current(), c: Object.assign({}, G.THEME.colors()), font: G.THEME.font(), dark: G.THEME.isDark() }); G.THEME.set('custom'); re(); };
    $('#tsave', main).onclick = () => { const c2 = {}; main.querySelectorAll('[data-ck]').forEach(i => c2[i.dataset.ck] = i.value); G.THEME.saveCustom({ base: 'custom', c: c2, font: { family: $('#tff', main).value, mono: $('#tfm', main).value, size: +$('#tfs', main).value || 14 }, dark: $('#tdk', main).checked }); G.THEME.set('custom'); };
    main.querySelectorAll('[data-ck]').forEach(i => i.oninput = () => { if (G.THEME.current() === 'custom') document.documentElement.style.setProperty('--' + i.dataset.ck, i.value); });
    $('#aip', main).onchange = e => { G.AI.setCfg({ provider: e.target.value, model: '' }); re(); };
    const ait = $('#ait', main); if (ait) ait.onchange = e => G.AI.setCfg({ tier: e.target.value });
    if (N && $('#aik', main)) { const prov = c.provider; N.keyStatus(prov).then(s => { $('#aiks', main).textContent = s ? '(✓ stored, encrypted)' : '(none)'; });
      $('#aiu', main).onchange = e => G.AI.setCfg({ baseUrl: e.target.value.trim() });
      $('#aikSave', main).onclick = async () => { const v = $('#aik', main).value.trim(); if (!v) return; const r = await N.setKey(prov, v); $('#aik', main).value = ''; $('#aiks', main).textContent = r && r.ok ? '(✓ stored, encrypted)' : '(' + ((r && r.error) || 'error') + ')'; };
      $('#aikDel', main).onclick = async () => { await N.clearKey(prov); $('#aiks', main).textContent = '(none)'; };
      $('#aiLoad', main).onclick = async () => { const r = await N.listModels(prov, G.AI.cfg().baseUrl); const sel = $('#aim', main); if (r.error) { sel.innerHTML = `<option>${U.esc(r.error)}</option>`; return; } sel.innerHTML = r.models.map(m => `<option value="${U.esc(m)}" ${m === c.model ? 'selected' : ''}>${U.esc(m)}</option>`).join(''); G.AI.setCfg({ model: sel.value }); };
      $('#aim', main).onchange = e => G.AI.setCfg({ model: e.target.value }); }
    main.querySelectorAll('[data-kb]').forEach(b => b.onclick = () => { b.textContent = '…'; const h = e => { e.preventDefault(); e.stopPropagation(); const cmb = UI.comboOf(e); if (!cmb) return; document.removeEventListener('keydown', h, true); const k = LS('oa2.keys', {}); k[b.dataset.kb] = cmb; SS('oa2.keys', k); re(); }; document.addEventListener('keydown', h, true); });
    $('#kbr', main).onclick = () => { SS('oa2.keys', {}); re(); };
    G.STORE.usage().then(u => { if (u && u.usage != null) $('#usage', main).textContent = `· ${(u.usage / 1048576).toFixed(1)} MB / ${(u.quota / 1048576).toFixed(0)} MB`; });
    $('#bx', main).onclick = async () => { const b = await G.STORE.exportAll(); UI.download(`trader-math-assessments-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(b)); $('#bmsg', main).textContent = t('exported') + ` (${b.sessions.length})`; };
    $('#bi', main).onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(async txt => { let b; try { b = JSON.parse(txt); } catch (err) { $('#bmsg', main).textContent = 'JSON error'; return; } const errs = G.STORE.validateBackup(b); if (errs.length) { $('#bmsg', main).textContent = errs.join('; '); return; } const r = await G.STORE.importAll(b); $('#bmsg', main).textContent = t('imported').replace('{a}', r.added).replace('{s}', r.skipped); }); };
    $('#hc', main).onclick = () => G.modal(t('clearHist'), G.LANG.ui === 'tr' ? 'Son 1500 sorunun tekrar-önleme geçmişi silinsin mi? Sonuçlar ve istatistikler etkilenmez.' : 'Clear the repetition-avoidance history (last 1,500 questions per pool)? Results and statistics are not affected.', [[t('keepWorking'), null], ['OK', () => { Object.keys(localStorage).filter(k => k.startsWith('oa2.hist.')).forEach(k => localStorage.removeItem(k)); }, 'red']]);
  };
  UI.download = async (name, text) => { const N = G.AI.native(); if (N && N.saveFile) return N.saveFile(name, text);
    try { if (window.claude && window.claude.use) { const d = await window.claude.use('downloads'); if (d) { await d.save({ filename: name, data: text }); return; } } } catch (e) { }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };

  // ---- router
  G.route = () => {
    G.ENG && G.ENG.cleanup(); document.querySelectorAll('.modal,.ctx,.colmenu,.tip').forEach(m => m.remove()); tip = null; G.onLangChange = null;
    const h = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    const P = G.PAGES, S = G.SESS;
    if (h[0] === 'a') return S.lobby(h[1], h[2]);
    if (h[0] === 'run') return S.run(h[1], h[2], h[3]);
    if (h[0] === 'res') return S.results(h[1]);
    if (h[0] === 'replay') return S.replay(h[1]);
    if (h[0] === 'practice') return S.practice(h[1]);
    if (h[0] === 'firm') return P.firm(h[1]);
    if (h[0] === 'lab') { const f = UI.frame(h[1], { inspector: false, bottom: false }); return G.LABS[h[1]] ? G.LABS[h[1]](f.main) : P.dash(f); }
    if (h[0] === 'classic') return P.classic();
    if (h[0] === 't') return P.page(h[1] || 'dash', h[2]);
    return G.getPref('view', 'term') === 'classic' ? P.classic() : P.page('dash');
  };
  window.addEventListener('hashchange', () => G.route());
  window.addEventListener('DOMContentLoaded', async () => {
    try { await G.STORE.init(); } catch (e) { }
    G.AI.ensureFab();
    G.route();
    const N = G.AI.native(); if (N && N.autoBackup && G.getPref('lastAutoBackup', '') !== new Date().toISOString().slice(0, 10)) { try { const b = await G.STORE.exportAll(); if (!G.STORE.validateBackup(b).length) { const r = await N.autoBackup(JSON.stringify(b)); if (r && r.ok) G.setPref('lastAutoBackup', new Date().toISOString().slice(0, 10)); } } catch (e) { } }
    const act = G.STORE.active(); if (act && act.sess && Date.now() - (act.savedAt || 0) < 7 * 864e5) { const A = G.ASSESS.find(a => a.id === act.aid); const name = A ? A.title : (act.cfg && act.cfg.title) || 'Practice';
      G.modal(t('resumeTitle'), t('resumeMsg').replace('{a}', U.esc(name)), [[t('discard'), async () => { const s = act.sess; if (s.items && s.items.filter(Boolean).length) { s.meta.abandoned = true; G.AN.summarize(s); await G.STORE.putSession(s); } G.STORE.clearActive(); }], [t('resume'), () => G.SESS.resume(act), 'red']]); }
  });
})(window);
