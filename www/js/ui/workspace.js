/* ===== Workspace v3: information architecture, sidebar (icon mode, width, collapsible groups, favourites, pins,
   drag-and-drop order, keyboard navigation), application tabs, breadcrumbs, global keyboard layer, help, focus mode ===== */
(function (G) {
  'use strict';
  const U = G.U, t = k => G.t(k), UI = G.UI; const $ = (s, el = document) => el.querySelector(s);
  const T = () => G.LANG.ui === 'tr';
  const W = G.WS = {}; G.VERSION = '3.2.0';
  // ---------------------------------------------------------------- information architecture
  // [key, icon, route] — labels come from i18n (nav_<key>), descriptions from navd_<key>
  W.GROUPS = [
    ['workspace', [['dash', '◧'], ['daily', '◷'], ['continue', '⏵'], ['fav', '★'], ['recent', '⟲']]],
    ['assessments', [['all', '☰'], ['firms', '▦'], ['skills', '◈'], ['timed', '⏱'], ['custom', '⚙'], ['adaptive', '↯']]],
    ['learning', [['mental', '±'], ['numerical', '#'], ['prob', 'ρ'], ['logic', '∴'], ['spatial', '◫'], ['quant', 'Σ'], ['cog', '◎']]],
    ['labs', [['cube', '▣'], ['sky', '▤'], ['abc', 'Ⓐ'], ['bayes', '⊞'], ['labs', '⚗']]],
    ['knowledge', [['formula', 'ƒ'], ['short', '⚡'], ['examples', '✎'], ['flash', '❏'], ['mist', '✕']]],
    ['performance', [['anal', '◔'], ['matrix', '▦'], ['readiness', '◉'], ['history', '☷'], ['replays', '▶'], ['records', '♛'], ['weak', '⚠']]],
    ['ai', [['ai', '✦'], ['int', '☏'], ['plans', '☰']]],
    ['settings', [['set_appearance', '◐'], ['set_keyboard', '⌨'], ['set_gameplay', '▸'], ['set_assess', '☑'], ['set_language', 'A'], ['set_privacy', '⛨'], ['set_data', '⛁']]],
  ];
  W.route = k => k === 'classic' ? '#/classic' : k.startsWith('set_') ? '#/t/settings/' + k.slice(4) : '#/t/' + k;
  W.groupOf = k => { for (const [g, items] of W.GROUPS) if (items.some(i => i[0] === k)) return g; return null; };
  W.iconOf = k => { for (const [, items] of W.GROUPS) { const i = items.find(x => x[0] === k); if (i) return i[1]; } return '•'; };
  W.label = k => k.startsWith('set_') ? t('setc_' + k.slice(4)) : t('nav_' + k);
  const P = (k, d) => G.getPref(k, d), S = (k, v) => G.setPref(k, v);
  W.pins = () => P('nav.pins', ['dash', 'all', 'daily', 'mist', 'anal']);
  W.favs = () => P('nav.favs', []);
  const ordered = (g, items) => { const o = P('nav.order.' + g, null); if (!o) return items; const m = new Map(items.map(i => [i[0], i])); const out = o.filter(k => m.has(k)).map(k => m.get(k)); items.forEach(i => { if (!o.includes(i[0])) out.push(i); }); return out; };
  const groupsOrdered = () => { const o = P('nav.gorder', null); if (!o) return W.GROUPS; const m = new Map(W.GROUPS); const out = o.filter(g => m.has(g)).map(g => [g, m.get(g)]); W.GROUPS.forEach(g => { if (!o.includes(g[0])) out.push(g); }); return out; };

  // ---------------------------------------------------------------- command bar
  UI.cmdbar = (ctx = {}) => {
    const th = G.THEME.current(); const ai = G.AI.available(); const crumbs = ctx.crumbs || [];
    return `<header class="cmdbar"><button class="icon-btn nav-tg hide-m" id="navTg" title="${W.label('sidebar')} (${G.KEYS.show('app.sidebar')})" aria-label="Toggle sidebar">☰</button><a class="brand" href="#/"><span class="brand-lock"><img class="brand-logo" src="assets/logo-64.png" alt=""><span class="brand-txt"><b>Trader Math</b><small>Assessments</small></span></span></a>
      <nav class="crumbs hide-m" aria-label="Breadcrumb">${crumbs.map((c, i) => c[1] && i < crumbs.length - 1 ? `<a href="${c[1]}">${U.esc(c[0])}</a>` : `<span>${U.esc(c[0])}</span>`).join('<i>›</i>')}</nav>
      <button class="cmd-search" id="gsearch" type="button" title="${G.KEYS.show('app.palette')}"><span class="muted">${t('search')}</span><kbd>${G.KEYS.show('app.palette')}</kbd></button><span class="sp"></span>
      <select id="cbLang" class="hide-m" title="${t('lang')}"><option value="tr" ${G.LANG.ui === 'tr' ? 'selected' : ''}>TR</option><option value="en" ${G.LANG.ui === 'en' ? 'selected' : ''}>EN</option></select>
      <select id="cbTheme" class="hide-m" title="${t('theme')}">${Object.entries(G.THEME.presets).map(([k, v]) => `<option value="${k}" ${th === k ? 'selected' : ''}>${v.name}</option>`).join('')}<option value="custom" ${th === 'custom' ? 'selected' : ''}>Custom</option></select>
      <button class="icon-btn" id="cbAI" title="AI (${G.KEYS.show('app.ai')})" style="${ai ? 'color:var(--accent)' : ''}">AI</button><a class="icon-btn" href="#/t/settings" title="${t('settings')} (${G.KEYS.show('app.settings')})" style="display:grid;place-items:center">⚙</a><button class="icon-btn hide-m" id="cbHelp" title="${t('help')} (F1)">?</button><button class="icon-btn hide-m" id="cbFS" title="${t('fullscreen')} (F11)">⛶</button>
      <span class="cmd-pill hide-m ${G.STORE.mode === 'indexeddb' ? 'ok' : 'warn'}" title="${t('localOnly')}">● <b>${G.STORE.mode === 'indexeddb' ? t('storageOk') : t('storageMem')}</b></span><span class="cmd-pill num hide-m" id="clock"></span></header>`;
  };
  let clockT = null;
  UI.bindCmdbar = el => { const bar = $('.cmdbar', el); if (!bar) return;
    $('#gsearch', bar).onclick = () => G.PALETTE.open();
    $('#cbLang', bar).onchange = e => { G.setLang('ui', e.target.value); G.route(); };
    $('#cbTheme', bar).onchange = e => { G.THEME.set(e.target.value); };
    $('#cbAI', bar).onclick = async () => G.AI.openFor(await G.AI.pageContext()); const fs = $('#cbFS', bar); if (fs) fs.onclick = G.toggleFullscreen; const hp = $('#cbHelp', bar); if (hp) hp.onclick = () => UI.help();
    const tg = $('#navTg', bar); if (tg) tg.onclick = () => W.toggleSidebar();
    clearInterval(clockT); const ck = () => { const c = $('#clock'); if (c) c.textContent = new Date().toLocaleTimeString(G.LANG.ui === 'tr' ? 'tr-TR' : 'en-GB'); }; ck(); clockT = setInterval(ck, 1000); };
  // keep the theme selector in sync however the theme was changed (settings page, shortcut, import)
  const thSet = G.THEME.set; G.THEME.set = id => { thSet(id); document.querySelectorAll('#cbTheme').forEach(s => { s.value = id; }); };

  // ---------------------------------------------------------------- sidebar
  const navItem = (k, i, page, extra = '') => { const pins = W.pins(); const pi = pins.indexOf(k); return `<a href="${W.route(k)}" data-nk="${k}" draggable="true" class="${page === k ? 'on' : ''}" title="${U.esc(W.label(k) + (t('navd_' + k) !== 'navd_' + k ? ' — ' + t('navd_' + k) : ''))}${pi >= 0 && pi < 9 ? ' (Ctrl+' + (pi + 1) + ')' : ''}"><span class="ni">${i}</span><span class="nt">${U.esc(W.label(k))}</span>${pi >= 0 && pi < 9 ? `<span class="npin num">${pi + 1}</span>` : ''}${extra}</a>`; };
  W.sidebar = page => {
    const closed = P('nav.closed', []); const favs = W.favs(); const pins = W.pins();
    let h = '';
    if (favs.length) h += `<div class="ng" data-g="_fav"><button class="ngb" data-tg="_fav"><span class="car">${closed.includes('_fav') ? '▸' : '▾'}</span>★ ${t('ng_fav')}</button></div><div class="ngi ${closed.includes('_fav') ? 'shut' : ''}" data-gi="_fav">${favs.map(k => navItem(k, W.iconOf(k), page)).join('')}</div>`;
    groupsOrdered().forEach(([g, items]) => { const shut = closed.includes(g); h += `<div class="ng" data-g="${g}" draggable="true"><button class="ngb" data-tg="${g}" aria-expanded="${!shut}"><span class="car">${shut ? '▸' : '▾'}</span>${t('ng_' + g)}</button></div><div class="ngi ${shut ? 'shut' : ''}" data-gi="${g}">${ordered(g, items).map(([k, i]) => navItem(k, i, page)).join('')}</div>`; });
    h += `<div class="ng-foot"><a href="#/classic" data-nk="classic" title="${t('nav_classic')}"><span class="ni">◻</span><span class="nt">${t('nav_classic')}</span></a><button class="nb" id="navT" title="${t('collapse')} (${G.KEYS.show('app.sidebar')})"><span class="ni">${P('nav.mode', 'full') === 'icons' ? '»' : '«'}</span><span class="nt">${t('collapse')}</span></button></div>`;
    void pins; return h;
  };
  W.toggleSidebar = () => { const m = P('nav.mode', 'full') === 'full' ? 'icons' : 'full'; S('nav.mode', m); const term = $('.term'); if (term) { term.classList.toggle('navc', m === 'icons'); const b = $('#navT .ni'); if (b) b.textContent = m === 'icons' ? '»' : '«'; } };
  const bindSidebar = (nav, page) => {
    nav.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => { const g = b.dataset.tg; let c = P('nav.closed', []); c = c.includes(g) ? c.filter(x => x !== g) : c.concat(g); S('nav.closed', c); const gi = nav.querySelector(`[data-gi="${g}"]`); if (gi) gi.classList.toggle('shut'); b.querySelector('.car').textContent = c.includes(g) ? '▸' : '▾'; b.setAttribute('aria-expanded', !c.includes(g)); });
    const nt = $('#navT', nav); if (nt) nt.onclick = W.toggleSidebar;
    // context menu: pin / favourite
    nav.querySelectorAll('a[data-nk]').forEach(a => a.oncontextmenu = e => { e.preventDefault(); const k = a.dataset.nk; const pins = W.pins(), favs = W.favs();
      UI.ctxMenu(e, [[pins.includes(k) ? t('unpin') : t('pin') + ' (Ctrl+1–9)', () => { S('nav.pins', pins.includes(k) ? pins.filter(x => x !== k) : pins.concat(k).slice(0, 9)); W.refresh(page); }], [favs.includes(k) ? t('unfav') : t('fav'), () => { S('nav.favs', favs.includes(k) ? favs.filter(x => x !== k) : favs.concat(k)); W.refresh(page); }], [T() ? 'Sıralamayı sıfırla' : 'Reset order', () => { Object.keys(localStorage).filter(x => x.startsWith('oa.pref.nav.order.') || x === 'oa.pref.nav.gorder').forEach(x => localStorage.removeItem(x)); W.refresh(page); }]].concat(W.canDetach() ? [[T() ? 'Yeni pencerede aç' : 'Open in new window', () => W.detach(W.route(k), k)]] : [])); });
    // drag-and-drop: items within a group, groups among groups
    let drag = null;
    nav.querySelectorAll('a[data-nk]').forEach(a => { a.ondragstart = e => { drag = { k: a.dataset.nk, g: a.parentElement.dataset.gi }; e.dataTransfer.setData('text/plain', drag.k); e.dataTransfer.effectAllowed = 'move'; }; a.ondragover = e => { if (drag && drag.k && a.parentElement.dataset.gi === drag.g) { e.preventDefault(); a.classList.add('drag-over'); } }; a.ondragleave = () => a.classList.remove('drag-over');
      a.ondrop = e => { e.preventDefault(); a.classList.remove('drag-over'); if (!drag || !drag.k || drag.k === a.dataset.nk) return; const g = drag.g; if (g === '_fav') { const f = W.favs().filter(x => x !== drag.k); f.splice(f.indexOf(a.dataset.nk), 0, drag.k); S('nav.favs', f); } else { const items = ordered(g, W.GROUPS.find(x => x[0] === g)[1]).map(x => x[0]).filter(x => x !== drag.k); items.splice(items.indexOf(a.dataset.nk), 0, drag.k); S('nav.order.' + g, items); } drag = null; W.refresh(page); }; });
    nav.querySelectorAll('.ng[data-g]').forEach(d => { d.ondragstart = e => { if (e.target !== d) return; drag = { grp: d.dataset.g }; e.dataTransfer.setData('text/plain', d.dataset.g); }; d.ondragover = e => { if (drag && drag.grp) { e.preventDefault(); d.classList.add('drag-over'); } }; d.ondragleave = () => d.classList.remove('drag-over');
      d.ondrop = e => { e.preventDefault(); d.classList.remove('drag-over'); if (!drag || !drag.grp || drag.grp === d.dataset.g || d.dataset.g === '_fav') return; const o = groupsOrdered().map(x => x[0]).filter(x => x !== drag.grp); o.splice(o.indexOf(d.dataset.g), 0, drag.grp); S('nav.gorder', o); drag = null; W.refresh(page); }; });
    // adjustable width
    const rs = $('.lnav-rs'); if (rs) rs.onpointerdown = e => { e.preventDefault(); const x0 = e.clientX, w0 = nav.offsetWidth; const term = nav.closest('.term'); const mv = ev => { const w = Math.max(170, Math.min(380, w0 + ev.clientX - x0)); term.style.setProperty('--nav-w', w + 'px'); }; const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); S('nav.width', parseInt(getComputedStyle(term).getPropertyValue('--nav-w')) || 214); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); };
    // keyboard: arrows move between visible items and group headers, Left/Right collapse/expand
    nav.onkeydown = e => { const els = [...nav.querySelectorAll('.ngb, .ngi:not(.shut) a[data-nk], .ng-foot a')]; const i = els.indexOf(document.activeElement); if (i < 0) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); (els[Math.max(0, Math.min(els.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]).focus(); }
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && document.activeElement.classList.contains('ngb')) { e.preventDefault(); e.stopPropagation(); const shut = document.activeElement.getAttribute('aria-expanded') === 'false'; if ((e.key === 'ArrowLeft') !== shut) document.activeElement.click(); } };
  };
  // ---------------------------------------------------------------- detachable windows (desktop app only)
  W.canDetach = () => !!(window.oaNative && window.oaNative.openWindow);
  W.detach = (route, key) => W.canDetach() ? window.oaNative.openWindow({ route: route || location.hash, key: key || route || location.hash }) : null;
  W.detached = /(?:^|[?&])detached=1/.test(location.search);
  if (W.detached) document.documentElement.classList.add('detached');
  if (window.oaNative && window.oaNative.onRoute) window.oaNative.onRoute(r => { if (r) location.hash = r; });
  W.refresh = page => { const nav = $('.lnav'); if (!nav) return; nav.innerHTML = W.sidebar(page); bindSidebar(nav, page); W.tabsRender(); };

  // ---------------------------------------------------------------- application tabs (Ctrl+Tab / Ctrl+Shift+Tab)
  const tabKey = h => { const p = h.replace(/^#\/?/, '').split('/'); if (p[0] === 't') return '#/t/' + (p[1] || 'dash') + (p[1] === 'settings' && p[2] ? '/' + p[2] : ''); if (['a', 'firm', 'lab', 'res', 'practice'].includes(p[0])) return '#/' + p[0] + '/' + (p[1] || ''); if (p[0] === 'classic') return '#/classic'; return null; };
  W.tabs = () => P('tabs', []);
  W.tabTitle = h => { const p = h.replace(/^#\/?/, '').split('/'); if (p[0] === 't') return p[1] === 'settings' && p[2] ? t('setc_' + p[2]) : W.label(p[1] || 'dash'); if (p[0] === 'a') { const A = G.ASSESS.find(a => a.id === p[1]); return A ? A.title : p[1]; } if (p[0] === 'firm') { const F = G.FIRMS.find(f => f.id === p[1]); return F ? F.name : p[1]; } if (p[0] === 'lab') return W.label(p[1]); if (p[0] === 'res') return t('result'); if (p[0] === 'classic') return t('nav_classic'); return h; };
  W.tabsTouch = () => { const k = tabKey(location.hash || '#/t/dash'); if (!k) return; let tb = W.tabs(); if (!tb.includes(k)) { tb.push(k); if (tb.length > 10) tb = tb.slice(-10); S('tabs', tb); } };
  W.tabsRender = () => { const el = $('#apptabs'); if (!el) return; const cur = tabKey(location.hash || '#/t/dash'); const tb = W.tabs();
    el.innerHTML = tb.map(h => `<a href="${h}" class="atab ${h === cur ? 'on' : ''}" data-tab="${h}" title="${U.esc(W.tabTitle(h))}"><span>${U.esc(W.tabTitle(h))}</span><button class="tx" data-tx="${h}" aria-label="close" tabindex="-1">×</button></a>`).join('');
    el.querySelectorAll('[data-tx]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); W.tabClose(b.dataset.tx); });
    el.querySelectorAll('[data-tab]').forEach(a => a.onauxclick = e => { if (e.button === 1) { e.preventDefault(); W.tabClose(a.dataset.tab); } }); };
  W.tabClose = h => { const tb = W.tabs(); const i = tb.indexOf(h); if (i < 0) return; tb.splice(i, 1); S('tabs', tb); if (tabKey(location.hash) === h && tb.length) G.go(tb[Math.max(0, i - 1)]); else W.tabsRender(); };
  W.tabStep = d => { const tb = W.tabs(); if (!tb.length) return; const cur = tabKey(location.hash || ''); let i = tb.indexOf(cur); i = i < 0 ? 0 : (i + d + tb.length) % tb.length; G.go(tb[i]); };

  // ---------------------------------------------------------------- terminal frame
  UI.frame = (page, ctx = {}) => {
    const el = G.root(); const mode = P('nav.mode', 'full'); const insp = ctx.inspector !== false && P('inspector', true); const w = P('nav.width', 0);
    const g = W.groupOf(page); const crumbs = ctx.crumbs || (g ? [[t('ng_' + g), null], [W.label(page), W.route(page)]] : []);
    if (ctx.assess) crumbs.push([ctx.assess, null]);
    W.tabsTouch();
    el.innerHTML = UI.cmdbar(Object.assign({}, ctx, { crumbs })) + `<div class="apptabs hide-m" id="apptabs" role="tablist"></div><div class="term ${mode === 'icons' ? 'navc' : ''} ${insp ? '' : 'noinsp'}" style="${w ? '--nav-w:' + w + 'px' : ''}"><nav class="lnav" aria-label="Main">${W.sidebar(page)}</nav><div class="lnav-rs" title="${T() ? 'Genişliği ayarla' : 'Resize'}"></div>
      <main class="tmain" id="tmain" tabindex="-1"></main>${insp ? `<aside class="insp" id="insp"></aside>` : ''}<section class="bpanel ${P('bpMin', false) ? 'min' : ''}" id="bpanel"></section></div>
      <nav class="mnav">${[['dash', '◧'], ['all', '☰'], ['daily', '◷'], ['mist', '✕'], ['anal', '◔'], ['more', '⋯']].map(([k, i]) => k === 'more' ? `<button id="mMore"><span>${i}</span>${T() ? 'Menü' : 'Menu'}</button>` : `<a href="#/t/${k}" class="${page === k ? 'on' : ''}"><span>${i}</span>${t('nav_' + k).split(' ')[0]}</a>`).join('')}</nav>`;
    UI.bindCmdbar(el); bindSidebar($('.lnav', el), page); W.tabsRender();
    const mm = $('#mMore', el); if (mm) mm.onclick = () => { $('.term', el).classList.toggle('mnav-open'); };
    const ln = $('.lnav', el); if (ln) ln.addEventListener('click', e => { if (e.target.closest('a[href]')) { const tm = $('.term', el); if (tm) tm.classList.remove('mnav-open'); } });   // phone menu sheet closes after a choice
    if (ctx.bottom !== false) G.PAGES.bottom($('#bpanel', el)); else $('#bpanel', el).remove();
    return { main: $('#tmain', el), insp: $('#insp', el) };
  };

  // ---------------------------------------------------------------- context menu helper (keyboard accessible)
  UI.ctxMenu = (e, items) => { document.querySelectorAll('.ctx').forEach(x => x.remove()); const m = document.createElement('div'); m.className = 'ctx'; m.setAttribute('role', 'menu'); m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px';
    m.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : `<button data-ci="${i}" role="menuitem">${U.esc(it[0])}</button>`).join(''); document.body.appendChild(m);
    const pop = G.KEYS.push('ctx', { 'app.escape': () => close(), 'lab.up': () => mv(-1), 'lab.down': () => mv(1), 'list.up': () => mv(-1), 'list.down': () => mv(1) }, { prio: G.KEYS.PRIO.dialog, modal: false });
    const bs = [...m.querySelectorAll('button')]; const mv = d => { const i = bs.indexOf(document.activeElement); (bs[(i + d + bs.length) % bs.length]).focus(); };
    const close = () => { pop(); m.remove(); }; bs.forEach(b => b.onclick = () => { close(); items[+b.dataset.ci][1](); }); if (bs[0]) bs[0].focus();
    setTimeout(() => document.addEventListener('click', function h(ev) { if (!m.contains(ev.target)) { close(); document.removeEventListener('click', h); } }), 0); };

  // ---------------------------------------------------------------- help (F1)
  const PAGE_HELP = { dash: ['Overview: today’s plan, weakest families and the full assessment table. Arrow keys move through the table; Enter opens the lobby; S starts the reference test.', 'Genel bakış: günün planı, en zayıf aileler ve tam test tablosu. Oklarla tabloda gezin; Enter lobiyi açar; S referans testini başlatır.'],
    all: ['All assessments in table, list or card view. Columns can be shown, hidden, reordered (drag), resized and pinned. Enter = lobby, S = quick start, C = coach, L = learn.', 'Tüm testler: tablo, liste veya kart görünümü. Sütunlar gösterilip gizlenebilir, sürüklenip sıralanabilir, genişletilebilir. Enter = lobi, S = hızlı başlat, C = koç, L = öğren.'],
    lobby: ['Lobby: Overview, Configure, Learn, Practice and Analytics tabs (Ctrl+←/→ switch tabs). Ctrl+Enter starts with the remembered settings.', 'Lobi: Genel, Ayarla, Öğren, Pratik ve Analiz sekmeleri (Ctrl+←/→). Ctrl+Enter kayıtlı ayarlarla başlatır.'],
    test: ['In a test: type and press Enter (or the configured automatic submission). 1–5 / A–E choose; Shift+Enter skips where allowed; H gives a hint in learning modes; Ctrl+Shift+F changes the layout.', 'Test içinde: yaz ve Enter’a bas (veya ayarlı otomatik gönderim). 1–5 / A–E seçer; Shift+Enter izin varsa atlar; H öğrenme modlarında ipucu verir; Ctrl+Shift+F düzeni değiştirir.'] };
  UI.help = () => { const h = location.hash; const ctx = G.ENG && G.ENG.running ? 'test' : /^#\/a\//.test(h) ? 'lobby' : /all|fav/.test(h) ? 'all' : 'dash'; const ph = PAGE_HELP[ctx];
    G.modal(t('help'), `<div class="help-box"><p>${ph ? ph[T() ? 1 : 0] : ''}</p>${G.KEYS.helpHTML()}<p class="muted" style="font-size:calc(var(--fs-ui)*.78)">Trader Math Assessments ${G.VERSION}</p></div>`, [[t('settings') + ' › ' + t('setc_keyboard'), () => { if (!(G.ENG && G.ENG.running)) G.go('#/t/settings/keyboard'); }], ['OK', null, 'red']]); };

  // ---------------------------------------------------------------- global keyboard layer
  const inTest = () => !!(G.ENG && G.ENG.running);
  const notInTest = fn => (e, m) => inTest() ? false : fn(e, m);
  W.focusMode = () => { document.body.classList.toggle('focus-mode'); S('focusMode', document.body.classList.contains('focus-mode')); };
  G.KEYS.push('global', {
    'app.palette': () => G.PALETTE.open(),
    'app.find': notInTest(() => { const f = document.querySelector('#tmain [data-pagesearch], #tmain input[type=search], #tmain #wlf, #tmain #cfq'); if (f) { f.focus(); f.select && f.select(); } else G.PALETTE.open(); }),
    'app.sidebar': notInTest(() => W.toggleSidebar()),
    'app.settings': notInTest(() => G.go('#/t/settings')),
    'app.tabNext': notInTest(() => W.tabStep(1)), 'app.tabPrev': notInTest(() => W.tabStep(-1)),
    'app.back': notInTest(() => history.back()), 'app.forward': notInTest(() => history.forward()),
    ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ['app.pin' + n, notInTest(() => { const k = W.pins()[n - 1]; if (!k) return false; G.go(W.route(k)); })])),
    'app.help': () => UI.help(),
    'app.fullscreen': () => G.toggleFullscreen(),
    'app.focus': () => W.focusMode(),
    'app.restart': () => { if (inTest()) { const r = G.ENG.running; G.modal(T() ? 'Yeniden başlat' : 'Restart', T() ? 'Mevcut deneme bırakılıp aynı ayarlarla yeni bir deneme başlatılsın mı? Bu denemenin cevapları kaydedilmez.' : 'Abandon the current attempt and start a new one with the same settings? Answers from this attempt are not saved.', [[t('keepWorking'), null], [T() ? 'Yeniden başlat' : 'Restart', () => { if (r.restart) r.restart(); }, 'red']]); return; } const again = document.getElementById('again'); if (again) { again.click(); return; } return false; },
    'app.ai': async () => { const c = await G.AI.pageContext(); G.AI.openFor(c); },
    'app.theme': () => G.THEME.toggle(),
    'app.view': notInTest(() => { S('view', P('view', 'term') === 'term' ? 'classic' : 'term'); G.go('#/'); }),
    'app.start': notInTest(() => { const b = $('#go') || $('#inspGo'); if (!b) return false; b.click(); }),
    'app.escape': () => { const c = document.querySelectorAll('.ctx,.colmenu,.cmd-res'); if (c.length) { c.forEach(x => x.remove()); return; } if (document.body.classList.contains('focus-mode') && !inTest()) { W.focusMode(); return; } return false; },
  }, { prio: G.KEYS.PRIO.global, scope: 'global' });
  if (P('focusMode', false)) document.body.classList.add('focus-mode');
  window.addEventListener('hashchange', () => { if (!inTest()) W.tabsRender(); });
})(window);
