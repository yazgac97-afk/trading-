/* ===== Pages: terminal dashboard, watchlist grid + inspector, bottom panels, classic home, firm prep,
   topic hubs, daily/custom training, mistakes, library, flashcards, analytics ===== */
(function (G) {
  'use strict';
  const U = G.U, t = k => G.t(k); const P = G.PAGES = {}; const $ = (s, el = document) => el.querySelector(s); const UI = () => G.UI;
  const T = () => G.LANG.ui === 'tr';
  const firmName = id => (G.FIRMS.find(f => f.id === id) || { name: id === 'practice' ? (T() ? 'Pratik' : 'Practice') : id }).name;
  const sessions = () => G.SESS.validSessions();

  // ------------------------------------------------ rows for the watchlist
  P.rows = async () => {
    const all = await sessions(); const srs = await G.STORE.srs(); const rows = [];
    G.ASSESS.forEach(A => A.modes.forEach(M => {
      const ss = G.AN.modeSessions(all, A.id, M.id, 'reference'); const sc = ss.map(G.AN.score).filter(v => v != null); const ac = ss.map(G.AN.acc).filter(v => v != null); const rt = ss.map(G.AN.avgRt).filter(v => v != null);
      const due = srs.filter(c => c.src === A.id).map(c => c.due); const eng = M.engine || A.engine;
      rows.push({ key: A.id + '/' + M.id, A, M, firm: firmName(A.firm), fid: A.firm, assess: A.title, mode: G.L(M.label), q: M.n || (eng === 'abc' ? 18 : null), dur: M.time || null, budget: M.n && M.time ? M.time / M.n : null, att: ss.length,
        best: sc.length ? Math.max(...sc) : null, latest: sc.length ? sc[sc.length - 1] : null, avg: sc.length ? U.sum(sc) / sc.length : null, acc: ac.length ? U.sum(ac) / ac.length : null, rt: rt.length ? U.sum(rt) / rt.length : null, trend: sc.slice(-10), last: ss.length ? ss[ss.length - 1].at : null, next: due.length ? Math.min(...due) : null, eng });
    }));
    return rows;
  };
  const COLS = [['firm', 'col_firm'], ['assess', 'col_assess'], ['mode', 'col_mode'], ['q', 'col_q', 1], ['dur', 'col_dur', 1], ['budget', 'col_budget', 1], ['att', 'col_att', 1], ['best', 'col_best', 1], ['latest', 'col_latest', 1], ['avg', 'col_avg', 1], ['acc', 'col_acc', 1], ['rt', 'col_rt', 1], ['trend', 'col_trend'], ['last', 'col_last', 1], ['next', 'col_next', 1], ['start', 'col_start']];
  const cellOf = (r, k) => { switch (k) { case 'dur': return r.dur ? Math.round(r.dur / 60 * 10) / 10 + 'm' : '–'; case 'budget': return r.budget ? U.round(r.budget, 1) + 's' : '–'; case 'avg': return r.avg == null ? '–' : U.round(r.avg, 1); case 'acc': return UI().fmtPct(r.acc); case 'rt': return UI().fmtS(r.rt); case 'trend': return UI().trendSVG(r.trend); case 'last': return r.last ? UI().ago(r.last) : '–'; case 'next': return r.next ? (r.next <= Date.now() ? `<span class="tmode-badge">${t('due')}</span>` : UI().ago(Date.now() - (r.next - Date.now()))) : '–'; case 'start': return `<button class="go" data-start="${r.key}">▶</button>`; default: return r[k] == null ? '–' : U.esc(String(r[k])); } };
  const LAYK = 'oa2.wl.layout';
  const defLayout = () => ({ order: COLS.map(c => c[0]), hidden: ['budget', 'next'], widths: {}, sort: null, dir: 1, group: 'firm', pinned: [], filter: '', firm: '' });
  const getL = () => Object.assign(defLayout(), JSON.parse(localStorage.getItem(LAYK) || '{}'));
  const setL = l => localStorage.setItem(LAYK, JSON.stringify(l));
  P.watchlist = async (main, insp, opts = {}) => {
    let L = getL(); const rowsAll = await P.rows(); let sel = G.getPref('wlSel', rowsAll[0].key); const favs = new Set(G.getPref('favs', []));
    const draw = () => {
      let rows = rowsAll.filter(r => (!opts.fav || favs.has(r.key)) && (!L.firm || r.fid === L.firm) && (!L.filter || (r.firm + ' ' + r.assess + ' ' + r.mode).toLowerCase().includes(L.filter.toLowerCase())));
      if (L.sort) rows.sort((a, b) => { const x = a[L.sort], y = b[L.sort]; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * L.dir; });
      const pinned = rows.filter(r => L.pinned.includes(r.key)), rest = rows.filter(r => !L.pinned.includes(r.key));
      const cols = L.order.filter(k => !L.hidden.includes(k)).map(k => COLS.find(c => c[0] === k)).filter(Boolean);
      const rowHTML = r => `<tr data-k="${r.key}" tabindex="-1" class="${r.key === sel ? 'on' : ''} ${L.pinned.includes(r.key) ? 'pinned' : ''}"><td style="width:22px"><span class="star ${favs.has(r.key) ? 'on' : ''}" data-fav="${r.key}">★</span></td>${cols.map(c => `<td class="${c[2] ? 'r n' : ''}">${cellOf(r, c[0])}</td>`).join('')}</tr>`;
      let body = pinned.map(rowHTML).join('');
      if (L.group && L.group !== 'none') { const g = G.AN.group(rest, r => L.group === 'firm' ? r.firm : L.group === 'engine' ? r.eng : r.mode); g.forEach((rs, k) => { body += `<tr class="grp"><td colspan="${cols.length + 1}">${U.esc(k)} · ${rs.length}</td></tr>` + rs.map(rowHTML).join(''); }); } else body += rest.map(rowHTML).join('');
      const lays = JSON.parse(localStorage.getItem('oa2.wl.saved') || '{}');
      main.innerHTML = `<div class="wl-tools"><input id="wlf" placeholder="${t('filter')}…" value="${U.esc(L.filter)}"><select id="wlF"><option value="">${t('col_firm')}: ${t('all')}</option>${G.FIRMS.map(f => `<option value="${f.id}" ${L.firm === f.id ? 'selected' : ''}>${f.name}</option>`).join('')}</select>
        <select id="wlG">${['firm', 'engine', 'none'].map(g => `<option value="${g}" ${L.group === g ? 'selected' : ''}>${t('groupBy')}: ${g}</option>`).join('')}</select><button class="tbtn" id="wlC">${t('columns')} ▾</button>
        <span class="sp"></span><select id="wlL"><option value="">${t('layouts')}…</option>${Object.keys(lays).map(n => `<option>${U.esc(n)}</option>`).join('')}</select><button class="tbtn" id="wlS">${t('saveLayout')}</button><button class="tbtn" id="wlR">${t('resetLayout')}</button></div>
        <div class="grid-wrap"><table class="wl"><thead><tr><th style="width:22px"></th>${cols.map(c => `<th data-c="${c[0]}" draggable="true" class="${c[2] ? 'r' : ''}" style="${L.widths[c[0]] ? 'width:' + L.widths[c[0]] + 'px;min-width:' + L.widths[c[0]] + 'px' : ''}">${t(c[1])}${L.sort === c[0] ? (L.dir > 0 ? ' ▲' : ' ▼') : ''}<span class="rs" data-rs="${c[0]}"></span></th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
      UI().bindCharts(main);
      $('#wlf', main).oninput = e => { L.filter = e.target.value; setL(L); const p = e.target.selectionStart; draw(); const i = $('#wlf', main); i.focus(); i.setSelectionRange(p, p); };
      $('#wlF', main).onchange = e => { L.firm = e.target.value; setL(L); draw(); }; $('#wlG', main).onchange = e => { L.group = e.target.value; setL(L); draw(); };
      $('#wlR', main).onclick = () => { L = defLayout(); setL(L); draw(); };
      $('#wlS', main).onclick = () => { const n = prompt ? null : null; const name = (L.firm || 'layout') + ' ' + new Date().toLocaleTimeString(); const l2 = JSON.parse(localStorage.getItem('oa2.wl.saved') || '{}'); l2[name] = L; localStorage.setItem('oa2.wl.saved', JSON.stringify(l2)); draw(); };
      $('#wlL', main).onchange = e => { const l2 = JSON.parse(localStorage.getItem('oa2.wl.saved') || '{}'); if (l2[e.target.value]) { L = Object.assign(defLayout(), l2[e.target.value]); setL(L); draw(); } };
      $('#wlC', main).onclick = e => { document.querySelectorAll('.colmenu').forEach(x => x.remove()); const m = document.createElement('div'); m.className = 'colmenu'; const r = e.target.getBoundingClientRect(); m.style.left = r.left + 'px'; m.style.top = (r.bottom + 2 + scrollY) + 'px'; m.innerHTML = COLS.filter(c => c[0] !== 'start').map(c => `<label><input type="checkbox" data-col="${c[0]}" ${L.hidden.includes(c[0]) ? '' : 'checked'}> ${t(c[1])}</label>`).join(''); document.body.appendChild(m);
        m.querySelectorAll('[data-col]').forEach(cb => cb.onchange = () => { const k = cb.dataset.col; L.hidden = cb.checked ? L.hidden.filter(x => x !== k) : L.hidden.concat(k); setL(L); draw(); }); setTimeout(() => document.addEventListener('click', function h(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('click', h); } }), 0); };
      main.querySelectorAll('th[data-c]').forEach(th => { th.onclick = e => { if (e.target.dataset.rs) return; const k = th.dataset.c; if (k === 'start' || k === 'trend') return; if (L.sort === k) L.dir = -L.dir; else { L.sort = k; L.dir = 1; } setL(L); draw(); };
        th.ondragstart = e => e.dataTransfer.setData('text/plain', th.dataset.c); th.ondragover = e => { e.preventDefault(); th.classList.add('drag-over'); }; th.ondragleave = () => th.classList.remove('drag-over');
        th.ondrop = e => { e.preventDefault(); const from = e.dataTransfer.getData('text/plain'), to = th.dataset.c; if (from === to) return; const o = L.order.filter(k => k !== from); o.splice(o.indexOf(to), 0, from); L.order = o; setL(L); draw(); }; });
      main.querySelectorAll('[data-rs]').forEach(h => h.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); const th = h.parentElement; const x0 = e.clientX, w0 = th.offsetWidth; const mv = ev => { const w = Math.max(40, w0 + ev.clientX - x0); th.style.width = th.style.minWidth = w + 'px'; L.widths[h.dataset.rs] = w; }; const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); setL(L); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); });
      main.querySelectorAll('tbody tr[data-k]').forEach(tr => { tr.onclick = () => select(tr.dataset.k); tr.ondblclick = () => G.go('#/a/' + tr.dataset.k); tr.oncontextmenu = e => { e.preventDefault(); select(tr.dataset.k); ctx(e, tr.dataset.k); }; });
      main.querySelectorAll('[data-fav]').forEach(s => s.onclick = e => { e.stopPropagation(); const k = s.dataset.fav; favs.has(k) ? favs.delete(k) : favs.add(k); G.setPref('favs', [...favs]); draw(); });
      main.querySelectorAll('[data-start]').forEach(b => b.onclick = e => { e.stopPropagation(); G.go('#/run/' + b.dataset.start + '/reference'); });
    };
    const ctx = (e, k) => { document.querySelectorAll('.ctx').forEach(x => x.remove()); const m = document.createElement('div'); m.className = 'ctx'; m.style.left = e.clientX + 'px'; m.style.top = e.clientY + 'px';
      m.innerHTML = `<button data-a="lobby">${t('openLobby')}</button><button data-a="ref">${t('startRef')}</button><button data-a="coach">${t('startCoach')}</button><hr><button data-a="pin">${L.pinned.includes(k) ? t('unpin') : t('pin')}</button><button data-a="fav">${favs.has(k) ? t('unfav') : t('fav')}</button><button data-a="firm">${t('firmPage')}</button>`; document.body.appendChild(m);
      m.querySelectorAll('button').forEach(b => b.onclick = () => { m.remove(); const a = b.dataset.a; const r = rowsAll.find(x => x.key === k);
        if (a === 'lobby') G.go('#/a/' + k); if (a === 'ref') G.go('#/run/' + k + '/reference'); if (a === 'coach') G.go('#/run/' + k + '/coach');
        if (a === 'pin') { L.pinned = L.pinned.includes(k) ? L.pinned.filter(x => x !== k) : L.pinned.concat(k); setL(L); draw(); } if (a === 'fav') { favs.has(k) ? favs.delete(k) : favs.add(k); G.setPref('favs', [...favs]); draw(); } if (a === 'firm') G.go('#/firm/' + r.fid); });
      setTimeout(() => document.addEventListener('click', function h() { m.remove(); document.removeEventListener('click', h); }), 0); };
    const select = k => { sel = k; G.setPref('wlSel', k); main.querySelectorAll('tbody tr[data-k]').forEach(tr => tr.classList.toggle('on', tr.dataset.k === k)); if (insp) P.inspector(insp, rowsAll.find(r => r.key === k)); };
    main.onkeydown = e => { if (/INPUT|SELECT/.test(e.target.tagName)) return; const trs = [...main.querySelectorAll('tbody tr[data-k]')]; const i = trs.findIndex(tr => tr.dataset.k === sel);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const j = Math.max(0, Math.min(trs.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); select(trs[j].dataset.k); trs[j].scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'Enter') G.go('#/a/' + sel); if (e.key.toLowerCase() === 's' && !e.ctrlKey) G.go('#/run/' + sel + '/reference'); };
    main.tabIndex = 0; draw(); if (insp) select(sel); main.focus();
  };
  P.inspector = async (insp, r) => {
    if (!r) { insp.innerHTML = ''; return; } const A = r.A, M = r.M; const all = await sessions(); const ans = G.AN.answers(all.filter(s => s.aid === A.id)); const fams = G.AN.famStats(ans);
    const rd = G.AN.readiness(all, A); const fl = M.flags || {};
    insp.innerHTML = `<div class="ph"><b>${t('inspector')}</b></div><div class="pb" style="padding:10px 12px"><div style="font-weight:600">${U.esc(A.title)}</div><div class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${U.esc(r.firm)} · ${U.esc(r.mode)}</div>
      <p style="font-size:calc(var(--fs-ui)*0.8929)">${G.L(A.blurb)}</p><dl class="kv"><dt>${t('nQ')}</dt><dd>${M.n || '–'}<span class="prov ${fl.n || 'R'}">${fl.n || 'R'}</span></dd><dt>${t('col_dur')}</dt><dd>${M.time ? Math.round(M.time / 6) / 10 + 'm' : '–'}<span class="prov ${fl.time || 'R'}">${fl.time || 'R'}</span></dd><dt>${t('col_att')}</dt><dd>${r.att}</dd><dt>${t('best')}</dt><dd>${r.best ?? '–'}</dd><dt>${t('accuracy')}</dt><dd>${UI().fmtPct(r.acc)}</dd><dt>${t('readiness')}</dt><dd>${rd && rd.val != null ? rd.val + '%' : '–'}</dd></dl>
      <h2 style="font-size:calc(var(--fs-ui)*0.8571)">${t('skills')}</h2><div class="chips">${(A.skills || []).map(s => `<span class="chip">${U.esc(s)}</span>`).join('')}</div>
      <h2 style="font-size:calc(var(--fs-ui)*0.8571)">${t('scoring')}</h2><p style="font-size:calc(var(--fs-ui)*0.8571)" class="muted">${G.L(A.scoring) || ''}</p><p style="font-size:calc(var(--fs-ui)*0.8571)" class="muted">${G.L(A.nav) || ''}</p>
      ${fams.length ? `<h2 style="font-size:calc(var(--fs-ui)*0.8571)">${t('weak')}</h2><table class="mini">${fams.slice(0, 5).map(f => `<tr><td><a href="#/practice/${f.family}">${U.esc(f.topic)}</a></td><td class="r">${UI().fmtPct(f.recentAcc)}</td></tr>`).join('')}</table>` : ''}
      <div style="display:flex;flex-direction:column;gap:6px;margin-top:10px"><button class="btn red" id="inspGo">${t('startRef')}</button><a class="btn sm" href="#/run/${r.key}/coach">${t('startCoach')}</a><a class="btn sm" href="#/a/${r.key}">${t('openLobby')}</a><a class="btn sm" href="#/firm/${A.firm}">${t('firmPage')}</a></div></div>`;
    $('#inspGo', insp).onclick = () => G.go('#/run/' + r.key + '/reference');
  };

  // ------------------------------------------------ bottom panel
  P.bottom = async bp => {
    const tab = G.getPref('bpTab', 'recent'); const tabs = [['recent', 'recentSessions'], ['perf', 'perfChart'], ['obj', 'objectives'], ['mist', 'mistakeHist'], ['rec', 'recommended'], ['cal', 'calendar']];
    bp.innerHTML = `<div class="bp-tabs">${tabs.map(([k, l]) => `<button data-bt="${k}" class="${k === tab ? 'on' : ''}">${t(l)}</button>`).join('')}<span class="sp"></span><button data-bt="_min" title="min">${bp.classList.contains('min') ? '▴' : '▾'}</button></div><div class="bp-body" id="bpb"></div>`;
    bp.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { if (b.dataset.bt === '_min') { bp.classList.toggle('min'); G.setPref('bpMin', bp.classList.contains('min')); b.textContent = bp.classList.contains('min') ? '▴' : '▾'; return; } G.setPref('bpTab', b.dataset.bt); P.bottom(bp); });
    const body = $('#bpb', bp); const all = await sessions();
    if (tab === 'recent') body.innerHTML = all.length ? `<table class="mini"><tr><th>${t('col_last')}</th><th>${t('col_assess')}</th><th>${t('col_mode')}</th><th>${t('training')}</th><th class="r">${t('score')}</th><th class="r">${t('accuracy')}</th><th class="r">${t('col_rt')}</th></tr>${all.slice(-30).reverse().map(s => { const A = G.ASSESS.find(a => a.id === s.aid); return `<tr><td>${UI().date(s.at)}</td><td>${s.legacy ? '' : `<a href="#/res/${s.id}">`}${U.esc(A ? A.title : (s.cfg && s.cfg.title) || s.aid)}${s.legacy ? '' : '</a>'}</td><td>${U.esc(s.mid)}</td><td>${s.legacy ? 'v1' : t('tm_' + s.tmode)}</td><td class="r">${G.AN.score(s) ?? '–'}${s.sum && s.sum.total ? '/' + s.sum.total : ''}</td><td class="r">${UI().fmtPct(G.AN.acc(s))}</td><td class="r">${UI().fmtS(G.AN.avgRt(s))}</td></tr>`; }).join('')}</table>` : `<span class="muted">${t('noData')}</span>`;
    if (tab === 'perf') { const ss = all.filter(s => G.AN.acc(s) != null).slice(-60); body.innerHTML = UI().line([{ name: t('accuracy'), pts: ss.map((s, i) => ({ x: i, y: G.AN.acc(s) * 100, label: `${UI().date(s.at)} · ${UI().fmtPct(G.AN.acc(s))}`, href: s.legacy ? null : '#/res/' + s.id })) }, { name: 'MA5', dash: 1, noPts: 1, color: 'var(--accent)', pts: G.AN.rolling(ss.map(s => G.AN.acc(s) * 100), 5).map((y, i) => ({ x: i, y })) }], { h: 160, min: 0, max: 100, fmtY: v => Math.round(v) + '%' }); UI().bindCharts(body); }
    if (tab === 'obj') { const today = all.filter(s => s.at >= new Date().setHours(0, 0, 0, 0)); const nQ = today.reduce((a, s) => a + ((s.sum && s.sum.answered) || 0), 0); const due = (await G.SRS.due()).length; const mins = Math.round(today.reduce((a, s) => a + ((s.sum && s.sum.totalMs) || 0), 0) / 60000);
      const goals = G.getPref('goals', { q: 60, min: 30, ref: 1 }); const row = (l, v, g) => `<tr><td>${l}</td><td style="width:50%"><div class="bar-h"><i style="width:${Math.min(100, 100 * v / g)}%;background:${v >= g ? 'var(--good)' : 'var(--bid)'}"></i></div></td><td class="r">${v} / ${g}</td></tr>`;
      body.innerHTML = `<table class="mini">${row(T() ? 'Cevaplanan soru' : 'Questions answered', nQ, goals.q)}${row(T() ? 'Antrenman dakikası' : 'Training minutes', mins, goals.min)}${row(T() ? 'Referans testi' : 'Reference tests', today.filter(s => s.tmode === 'reference').length, goals.ref)}<tr><td>${T() ? 'Vadesi gelen kart' : 'Cards due'}</td><td></td><td class="r"><a href="#/t/flash">${due}</a></td></tr></table>`; }
    if (tab === 'mist') { const m = (await G.AN.mistakes()).filter(x => x.cat !== 'slow').slice(-25).reverse(); body.innerHTML = m.length ? `<table class="mini">${m.map(x => `<tr><td>${UI().date(x.at)}</td><td>${U.esc(x.topic || x.family)}</td><td class="neg">${G.AN.catLabel(x.cat)}</td><td><a href="#/res/${x.sid}">›</a></td></tr>`).join('')}</table>` : `<span class="muted">${t('noData')}</span>`; }
    if (tab === 'rec') { const fams = G.AN.famStats(G.AN.answers(all)).filter(f => f.n >= 2).slice(0, 8); body.innerHTML = fams.length ? `<table class="mini">${fams.map(f => `<tr><td>${U.esc(f.topic)}</td><td class="r">${UI().fmtPct(f.recentAcc)}</td><td class="r">${UI().fmtS(f.med)}</td><td><a class="tbtn" href="#/practice/${f.family}">▶</a></td></tr>`).join('')}</table>` : `<span class="muted">${t('noData')}</span>`; }
    if (tab === 'cal') body.innerHTML = P.heat(all);
  };
  P.heat = all => { const day = 864e5; const today = Math.floor(Date.now() / day); const cnt = {}; all.forEach(s => { const d = Math.floor(s.at / day); cnt[d] = (cnt[d] || 0) + ((s.sum && s.sum.answered) || 1); });
    const start = today - 52 * 7 - ((new Date().getDay() + 6) % 7); let h = '<div class="heat" style="grid-auto-flow:column;grid-template-rows:repeat(7,1fr);grid-template-columns:none">'; for (let d = start; d <= today; d++) { const c = cnt[d] || 0; h += `<i class="${c ? 'l' + Math.min(4, 1 + Math.floor(c / 15)) : ''}" title="${new Date(d * day).toISOString().slice(0, 10)}: ${c}"></i>`; } return h + '</div>'; };

  // ------------------------------------------------ dashboard
  P.dash = async (f) => {
    const all = await sessions(); const ans = G.AN.answers(all); const fams = G.AN.famStats(ans); const due = await G.SRS.due(); const mist = (await G.AN.mistakes()).filter(m => !m.resolved && m.cat !== 'slow');
    const week = all.filter(s => s.at > Date.now() - 7 * 864e5); const acc = week.map(G.AN.acc).filter(v => v != null);
    const tile = (v, l) => `<div><div class="tile-n">${v}</div><div class="tile-l">${l}</div></div>`;
    f.main.innerHTML = `<div class="dash"><div class="pnl w12"><div class="tiles">${tile(all.length, t('sessions'))}${tile(week.length, t('sessions') + ' · 7' + t('days'))}${tile(acc.length ? UI().fmtPct(U.sum(acc) / acc.length) : '–', t('accuracy') + ' · 7' + t('days'))}${tile(ans.length, t('questions'))}${tile(`<a href="#/t/flash">${due.length}</a>`, t('q_due'))}${tile(`<a href="#/t/mist">${mist.length}</a>`, t('mistakes'))}</div></div>
      <div class="pnl w8"><div class="ph"><b>${t('nav_all')}</b><span class="sp"></span><a href="#/t/all">›</a></div><div id="dwl" style="max-height:420px;overflow:auto"></div></div>
      <div class="pnl"><div class="ph"><b>${t('daily')}</b></div><div class="pb"><p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${t('dailyWhy')}</p><div style="display:flex;gap:4px;flex-wrap:wrap">${[5, 10, 15, 20, 30, 60].map(m => `<a class="tbtn" href="#/t/daily/${m}">${m} ${t('minutes')}</a>`).join('')}</div>
        <h2 style="font-size:calc(var(--fs-ui)*0.8571)">${t('weak')}</h2>${fams.filter(x => x.n >= 2).slice(0, 6).map(x => `<div style="display:flex;justify-content:space-between;font-size:calc(var(--fs-ui)*0.8929);padding:2px 0"><a href="#/practice/${x.family}">${U.esc(x.topic)}</a><span class="num ${x.recentAcc < .5 ? 'neg' : ''}">${UI().fmtPct(x.recentAcc)}</span></div>`).join('') || `<span class="muted">${t('noData')}</span>`}</div></div>
      <div class="pnl w6"><div class="ph"><b>${t('perfChart')}</b></div><div class="pb" id="dperf"></div></div><div class="pnl w6"><div class="ph"><b>${t('calendar')}</b></div><div class="pb">${P.heat(all)}</div></div></div>`;
    const ss = all.filter(s => G.AN.acc(s) != null).slice(-40); $('#dperf', f.main).innerHTML = UI().line([{ name: t('accuracy'), pts: ss.map((s, i) => ({ x: i, y: G.AN.acc(s) * 100, label: `${UI().date(s.at)} · ${(G.ASSESS.find(a => a.id === s.aid) || {}).title || s.aid} · ${UI().fmtPct(G.AN.acc(s))}`, href: s.legacy ? null : '#/res/' + s.id })) }], { h: 150, min: 0, max: 100, fmtY: v => Math.round(v) + '%' }); UI().bindCharts(f.main);
    await P.watchlist($('#dwl', f.main), f.insp);
  };

  // ------------------------------------------------ classic home (v1 layout preserved)
  const dotsIcon = (color, kind) => { const pat = { linear: [[0, 1, 0], [1, 1, 1], [0, 1, 0]], nav: [[1, 1, 1], [1, 0, 1], [1, 1, 1]], abc: [[1, 0, 1], [1, 1, 1], [1, 0, 1]], multi: [[1, 1, 0], [1, 1, 1], [0, 1, 1]], shape: [[1, 0, 0], [1, 1, 0], [1, 1, 1]] }[kind] || [[1, 1, 1], [0, 1, 0], [1, 1, 1]]; let s = ''; pat.forEach((r, i) => r.forEach((v, j) => { s += `<circle cx="${12 + j * 10}" cy="${12 + i * 10}" r="3.2" fill="${v ? 'var(--accent)' : 'var(--line)'}"/>`; })); return `<div class="aicon" style="--fc:${color}"><svg viewBox="0 0 44 44" width="44" height="44">${s}</svg></div>`; };
  P.classic = async () => {
    const el = G.root(); const all = await sessions();
    let h = UI().cmdbar({ ws: t('nav_classic') }) + `<main class="page classic"><div class="hero"><div class="hero-lock"><img src="assets/logo-text-256.png" alt="Trader Math Assessments"><div class="t1">Trader Math</div></div><h1>${t('home')}</h1><p>${t('homeSub')}</p><p><a class="tbtn" href="#/t/dash">${t('v_term')} ›</a></p></div>`;
    for (const F of G.FIRMS) { const as = G.ASSESS.filter(a => a.firm === F.id); if (!as.length) continue;
      h += `<section class="firm"><div class="firm-h"><div><h2><a href="#/firm/${F.id}">${F.name}</a></h2><p>${G.L(F.desc)}</p></div></div><div class="cards">`;
      for (const A of as) { const M = A.modes[0]; const sc = G.AN.modeSessions(all, A.id, M.id).map(G.AN.score).filter(v => v != null); h += `<a class="acard" href="#/a/${A.id}">${dotsIcon(F.color, A.engine || M.engine)}<div class="ac-mid"><div class="ac-t">${A.title}</div><div class="ac-d">${G.L(A.blurb)}</div></div><div class="ac-r">${sc.length ? `<span class="ac-best">★ ${Math.max(...sc)}</span>` : ''}<span class="ac-go">${t('start')} →</span></div></a>`; }
      h += '</div></section>'; }
    el.innerHTML = h + '</main>'; UI().bindCmdbar(el); window.scrollTo(0, 0);
  };

  // ------------------------------------------------ firm preparation page
  P.firm = async fid => {
    const F = G.FIRMS.find(f => f.id === fid); if (!F) return G.go('#/'); const f = UI().frame('firms', { ws: F.name, inspector: false }); const all = await sessions(); const as = G.ASSESS.filter(a => a.firm === fid);
    const ans = G.AN.answers(all.filter(s => as.some(a => a.id === s.aid))); const fams = G.AN.famStats(ans);
    f.main.innerHTML = `<div class="wpage"><h1>${F.name}</h1><p class="muted">${G.L(F.desc)}</p><p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${t('readinessNote')}</p>
      ${as.map(A => { const rd = G.AN.readiness(all, A); return `<div class="pnl" style="margin-bottom:10px"><div class="ph"><b>${A.title}</b><span class="sp"></span><span>${t('readiness')}: ${rd && rd.val != null ? rd.val + '%' : '–'}</span></div><div class="pb cols2"><div><p style="font-size:calc(var(--fs-ui)*0.9286)">${G.L(A.blurb)}</p><div class="chips">${(A.skills || []).map(s => `<span class="chip">${U.esc(s)}</span>`).join('')}</div>
        <table class="mini"><tr><th>${t('modes')}</th><th class="r">${t('nQ')}</th><th class="r">${t('col_dur')}</th><th class="r">${t('col_att')}</th><th class="r">${t('best')}</th><th></th></tr>${A.modes.map(M => { const ss = G.AN.modeSessions(all, A.id, M.id); const sc = ss.map(G.AN.score).filter(v => v != null); const fl = M.flags || {}; return `<tr><td>${G.L(M.label)}</td><td class="r">${M.n || '–'}<span class="prov ${fl.n || 'R'}">${fl.n || 'R'}</span></td><td class="r">${M.time ? Math.round(M.time / 6) / 10 + 'm' : '–'}<span class="prov ${fl.time || 'R'}">${fl.time || 'R'}</span></td><td class="r">${ss.length}</td><td class="r">${sc.length ? Math.max(...sc) : '–'}</td><td><a class="tbtn" href="#/a/${A.id}/${M.id}">›</a></td></tr>`; }).join('')}</table>
        <p style="font-size:calc(var(--fs-ui)*0.8571)" class="muted">${t('scoring')}: ${G.L(A.scoring) || ''}<br>${G.L(A.nav) || ''}</p></div>
        <div><div class="kv">${rd ? `<dt>${t('accuracy')} (last 5)</dt><dd>${UI().fmtPct(rd.acc)}</dd><dt>${T() ? 'Kapsama' : 'Coverage'}</dt><dd>${UI().fmtPct(rd.cover)}</dd><dt>${T() ? 'Eğilim' : 'Trend'}</dt><dd class="${rd.trend > 0 ? 'pos' : rd.trend < 0 ? 'neg' : ''}">${rd.trend == null || isNaN(rd.trend) ? '–' : (rd.trend > 0 ? '+' : '') + Math.round(rd.trend * 100) + ' pp'}</dd>` : `<dt>${t('noAttempts')}</dt><dd></dd>`}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><a class="btn red sm" href="#/run/${A.id}/${A.modes[0].id}/reference">${t('mock')}</a><a class="btn sm" href="#/run/${A.id}/${A.modes[0].id}/coach">${t('practiceEx')}</a>${A.modes[0].engine !== 'multi' && A.modes[0].engine !== 'shape' ? `<a class="btn sm" href="#/run/${A.id}/${A.modes[0].id}/adaptive">${t('revision')}</a>` : ''}</div></div></div></div>`; }).join('')}
      <div class="cols2"><div class="pnl"><div class="ph"><b>${t('weak')}</b></div><div class="pb">${fams.filter(x => x.n >= 2).slice(0, 8).map(x => `<div style="display:flex;justify-content:space-between;font-size:calc(var(--fs-ui)*0.8929)"><a href="#/practice/${x.family}">${U.esc(x.topic)}</a><span class="num">${UI().fmtPct(x.recentAcc)} · ${UI().fmtS(x.med)}</span></div>`).join('') || `<span class="muted">${t('noData')}</span>`}</div></div>
      <div class="pnl"><div class="ph"><b>${t('strengths')}</b></div><div class="pb">${fams.filter(x => x.n >= 3).slice().reverse().slice(0, 8).map(x => `<div style="display:flex;justify-content:space-between;font-size:calc(var(--fs-ui)*0.8929)"><span>${U.esc(x.topic)}</span><span class="num pos">${UI().fmtPct(x.recentAcc)}</span></div>`).join('') || `<span class="muted">${t('noData')}</span>`}</div></div></div></div>`;
  };
  P.firms = async f => { const all = await sessions(); f.main.innerHTML = `<div class="wpage"><h1>${t('nav_firms')}</h1><table class="wl"><thead><tr><th>${t('col_firm')}</th><th>${t('col_assess')}</th><th class="r">${t('col_att')}</th><th class="r">${t('readiness')}</th></tr></thead><tbody>${G.FIRMS.map(F => { const as = G.ASSESS.filter(a => a.firm === F.id); const rd = as.map(A => G.AN.readiness(all, A)).filter(x => x && x.val != null); return `<tr onclick="location.hash='#/firm/${F.id}'" style="cursor:pointer"><td><b>${F.name}</b></td><td>${as.map(a => U.esc(a.title)).join(', ')}</td><td class="r n">${all.filter(s => as.some(a => a.id === s.aid)).length}</td><td class="r n">${rd.length ? Math.round(U.sum(rd.map(x => x.val)) / rd.length) + '%' : '–'}</td></tr>`; }).join('')}</tbody></table><p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${t('readinessNote')}</p></div>`; };

  // ------------------------------------------------ topic hubs
  const HUB = {
    mental: [/^(mv_|dr_|ld_(x11|sq5|near100|diffsq|x25|div5|compl$|pctswap|cube|sqrt|pow2|fracadd|est))|^mk_(simple|pctchange|proportion|wavg|units|mixture|margin|numcmp|workrate)|^dv_|^ctc_(commission|discount|calls|sum|rate|shares|pctof)/, [['#/t/custom', 'nav_custom']]],
    prob: [/^p_|^ld_(compl_p|bayes|ncr|ev_die|geo|var|ruin)|^cm_|^mk_(condprob|combo)|^sig_table/, [['#/lab/bayes', 'Bayes']]],
    spatial: [/^mk_cube|^ctc_(odd_fig|matrix|series_fig)|^sig_sky/, [['#/t/cube', 'cube'], ['#/t/sky', 'sky'], ['#/run/ao-shape/short/coach', 'coachShape']]],
    cog: [/^ctc_(analogy|sentence|antonym|tfu|letters|neither|minboth|extreme|compare|team)|^sig_seats|^abc/, [['#/t/abc', 'academy'], ['#/run/ao-multi/short/coach', 'mt_full']]],
  };
  P.hub = async (f, key) => {
    const [re, links] = HUB[key]; const all = await sessions(); const st = {}; G.AN.famStats(G.AN.answers(all)).forEach(x => st[x.family] = x);
    const fams = Object.keys(G.GENMETA).filter(k => re.test(k)).concat(key === 'prob' ? (G.PNAMES || []).map(k => 'p_' + k) : []).filter((v, i, a) => a.indexOf(v) === i);
    const T2 = { mental: 'nav_mental', prob: 'nav_prob', spatial: 'nav_spatial', cog: 'nav_cog' }[key];
    f.main.innerHTML = `<div class="wpage"><h1>${t(T2)}</h1><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${links.map(([h, l]) => `<a class="tbtn" href="${h}">${G.STR.en[l] ? t(l) : l}</a>`).join('')}<button class="tbtn pri" id="mix">${T() ? 'Karışık 15 soru' : 'Mixed set of 15'}</button></div>
      <table class="wl"><thead><tr><th>${T() ? 'Aile' : 'Family'}</th><th>id</th><th class="r">n</th><th class="r">${t('accuracy')}</th><th class="r">${t('median')}</th><th></th></tr></thead><tbody>${fams.map(k => { const s = st[k]; return `<tr><td>${U.esc(G.GENMETA[k] || k.replace(/^p_/, ''))}</td><td class="n muted">${k}</td><td class="r n">${s ? s.n : 0}</td><td class="r n ${s && s.recentAcc < .5 ? 'neg' : ''}">${s ? UI().fmtPct(s.recentAcc) : '–'}</td><td class="r n">${s ? UI().fmtS(s.med) : '–'}</td><td><a class="go" href="#/practice/${k}">▶</a></td></tr>`; }).join('')}</tbody></table></div>`;
    $('#mix', f.main).onclick = () => { const rec = fams.map(k => k.startsWith('p_') ? ['dp4', k.slice(2), 3] : ['gen', k]); G.SESS.practice('mix_' + key, { questions: G.QB.fromRecipes(rec, 15, 'practice', new Set()), title: t(T2) }); };
  };

  // ------------------------------------------------ custom training (any families)
  P.custom = f => {
    const saved = G.getPref('customTrain', { fams: [], n: 20, min: 0, tmode: 'coach' }); const groups = {}; Object.keys(G.GENMETA).forEach(k => { const g = (G.GENMETA[k] || 'Other').split(':')[0]; (groups[g] = groups[g] || []).push(k); }); groups.Probability = (groups.Probability || []).concat((G.PNAMES || []).map(k => 'p_' + k));
    f.main.innerHTML = `<div class="wpage"><h1>${t('nav_custom')}</h1><div class="pnl"><div class="pb"><div class="cfg"><label>${t('nQ')}<input type="number" id="cn" min="1" max="200" value="${saved.n}"></label><label>${t('timeTotal')}<input type="number" id="cm" min="0" max="240" value="${saved.min}"></label><label>${t('training')}<select id="ct"><option value="coach" ${saved.tmode === 'coach' ? 'selected' : ''}>${t('tm_coach')}</option><option value="custom" ${saved.tmode === 'custom' ? 'selected' : ''}>${t('tm_custom')} (${t('fbNone')})</option></select></label></div>
      <input id="cfq" placeholder="${t('filter')}…" style="width:100%;margin:6px 0"><div class="famlist" style="max-height:52vh" id="cfl">${Object.entries(groups).sort().map(([g, ks]) => `<div style="grid-column:1/-1;color:var(--accent);font-size:calc(var(--fs-ui)*0.7857);margin-top:4px">${U.esc(g)}</div>` + ks.map(k => `<label data-s="${U.esc((k + ' ' + (G.GENMETA[k] || '')).toLowerCase())}"><input type="checkbox" data-f="${k}" ${saved.fams.includes(k) ? 'checked' : ''}> ${U.esc(G.GENMETA[k] || k.replace(/^p_/, ''))} <small class="muted">${k}</small></label>`).join('')).join('')}</div>
      <button class="btn red big" id="go">${t('startSession')}</button></div></div></div>`;
    $('#cfq', f.main).oninput = e => { const q = e.target.value.toLowerCase(); f.main.querySelectorAll('#cfl label').forEach(l => l.hidden = q && !l.dataset.s.includes(q)); };
    $('#go', f.main).onclick = () => { const fams = [...f.main.querySelectorAll('[data-f]')].filter(b => b.checked).map(b => b.dataset.f); if (!fams.length) return; const cfg = { fams, n: Math.max(1, +$('#cn', f.main).value || 20), min: +$('#cm', f.main).value || 0, tmode: $('#ct', f.main).value }; G.setPref('customTrain', cfg);
      const rec = fams.map(k => k.startsWith('p_') ? ['dp4', k.slice(2), 3] : ['gen', k]); const qs = G.QB.fromRecipes(rec, cfg.n, 'custom', new Set());
      const A = { id: 'practice', title: t('nav_custom'), firm: 'practice' }; const M = { id: 'custom', engine: 'linear', n: qs.length, time: cfg.min * 60 };
      G.SESS.run(null, null, null, { A, M, cfg: { tmode: cfg.tmode, n: qs.length, time: cfg.min * 60, perQ: 0, feedback: cfg.tmode === 'coach' ? 'immediate' : 'end', hintsAllowed: cfg.tmode === 'coach', questions: qs } }); };
  };

  // ------------------------------------------------ daily training
  P.daily = async (f, arg) => {
    const mins = +arg || 0;
    if (!mins) { f.main.innerHTML = `<div class="wpage"><h1>${t('daily')}</h1><p class="muted">${t('dailyWhy')}</p><div style="display:flex;gap:6px;flex-wrap:wrap">${[5, 10, 15, 20, 30, 60].map(m => `<a class="btn" href="#/t/daily/${m}">${m} ${t('minutes')}</a>`).join('')}<label class="tbtn" style="display:inline-flex;gap:6px;align-items:center">${T() ? 'Özel' : 'Custom'} <input type="number" id="dm" min="1" max="180" value="45" style="width:60px"><button class="tbtn pri" id="dg">▶</button></label></div></div>`; $('#dg', f.main).onclick = () => G.go('#/t/daily/' + Math.max(1, +$('#dm', f.main).value || 10)); return; }
    f.main.innerHTML = `<div class="wpage"><p class="muted">…</p></div>`; const qs = await G.AN.dailyPlan(mins);
    f.main.innerHTML = `<div class="wpage"><h1>${t('daily')} · ${mins} ${t('minutes')}</h1><p class="muted">${t('dailyWhy')}</p><table class="mini"><tr><th>#</th><th>${t('category')}</th><th>${t('why')}</th></tr>${qs.map((q, i) => `<tr><td>${i + 1}</td><td>${U.esc(q.topic || q.family)}</td><td>${U.esc(G.L(q._why))}</td></tr>`).join('')}</table><button class="btn red big" id="go">${t('startSession')}</button></div>`;
    $('#go', f.main).onclick = () => G.SESS.practice('daily', { questions: qs, title: t('daily'), time: mins * 60 });
  };

  // ------------------------------------------------ mistakes
  P.mist = async f => {
    const all = await G.AN.mistakes(); const q = G.getPref('mistQ', 'wrong'); const due = await G.SRS.due(); const T2 = T();
    const famCount = {}; all.filter(m => m.cat !== 'slow').forEach(m => famCount[m.family] = (famCount[m.family] || 0) + 1);
    const lists = { wrong: all.filter(m => !m.skipped && m.cat !== 'slow'), skip: all.filter(m => m.skipped), slow: all.filter(m => m.cat === 'slow'), rep: all.filter(m => famCount[m.family] >= 3 && m.cat !== 'slow'), weak: [], due: [] };
    const fams = G.AN.famStats(G.AN.answers(await sessions())).filter(x => x.n >= 2).slice(0, 15);
    let body;
    if (q === 'weak') body = `<table class="mini">${fams.map(x => `<tr><td>${U.esc(x.topic)}</td><td class="r">${UI().fmtPct(x.recentAcc)}</td><td class="r">${x.n}</td><td><a class="tbtn" href="#/practice/${x.family}">${t('practice')}</a></td></tr>`).join('')}</table>`;
    else if (q === 'due') body = due.length ? `<p>${due.length} ${t('q_due')}</p><a class="btn red" href="#/t/flash">${t('flash')} ›</a>` : `<span class="muted">${t('noCards')}</span>`;
    else { const L = lists[q].filter(m => !m.resolved || G.getPref('showResolved', false)).slice(-150).reverse();
      body = L.length ? `<table class="mini"><tr><th>${t('col_last')}</th><th>${t('category')}</th><th>${t('question')}</th><th>${t('mistakeType')}</th><th>${t('col_rt')}</th><th></th></tr>${L.map(m => `<tr data-key="${m.key}"><td>${UI().date(m.at)}</td><td>${U.esc(m.topic || m.family)}</td><td style="max-width:320px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${U.esc(G.QB.strip(m.q ? m.q.q : m.family).slice(0, 90))}</td><td><select data-rc="${m.key}">${G.AN.CATS.map(c => `<option value="${c}" ${m.cat === c ? 'selected' : ''}>${G.AN.catLabel(c)}</option>`).join('')}</select></td><td class="r">${UI().fmtS(m.rt)}</td><td style="white-space:nowrap"><button class="tbtn" data-ma="retry">↻</button><button class="tbtn" data-ma="new" ${m.q && m.q.recipe ? '' : 'disabled'}>⟳#</button><button class="tbtn" data-ma="ten" ${m.q && m.q.recipe ? '' : 'disabled'}>×10</button><button class="tbtn" data-ma="rev">＋</button>${G.AI.available() ? '<button class="tbtn" data-ma="ai">AI</button>' : ''}<button class="tbtn" data-ma="ok" title="resolved">✓</button><a class="tbtn" href="#/res/${m.sid}">›</a></td></tr>`).join('')}</table>` : `<span class="muted">${t('noData')}</span>`; }
    f.main.innerHTML = `<div class="wpage"><h1>${t('mistakes')}</h1><div class="cols2" style="grid-template-columns:2fr 1fr"><div class="pnl"><div class="bp-tabs">${['wrong', 'skip', 'slow', 'rep', 'weak', 'due'].map(k => `<button data-q="${k}" class="${k === q ? 'on' : ''}">${t('q_' + k)} ${lists[k].length ? '(' + lists[k].length + ')' : k === 'due' ? '(' + due.length + ')' : ''}</button>`).join('')}<span class="sp"></span><label style="font-size:calc(var(--fs-ui)*0.7857);padding:0 8px"><input type="checkbox" id="shr" ${G.getPref('showResolved', false) ? 'checked' : ''}> resolved</label></div><div class="pb" style="overflow:auto">${body}</div></div>
      <div class="pnl"><div class="ph"><b>${t('daily')}</b></div><div class="pb"><p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${t('dailyWhy')}</p><div style="display:flex;gap:4px;flex-wrap:wrap">${[5, 10, 15, 20, 30, 60].map(m => `<a class="tbtn" href="#/t/daily/${m}">${m}′</a>`).join('')}<a class="tbtn" href="#/t/daily">${T2 ? 'Özel' : 'Custom'}</a></div>
      <h2 style="font-size:calc(var(--fs-ui)*0.8571)">${T2 ? 'Hata tipi dağılımı' : 'Mistake types'}</h2>${UI().bars(Object.entries(G.AN.group(lists.wrong.concat(lists.skip), m => m.cat)).map ? [...G.AN.group(lists.wrong.concat(lists.skip), m => m.cat).entries()].map(([k, v]) => ({ l: k.slice(0, 5), v: v.length, tip: G.AN.catLabel(k) + ': ' + v.length, c: 'var(--bad)' })) : [], { h: 120 })}</div></div></div></div>`;
    UI().bindCharts(f.main);
    f.main.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { G.setPref('mistQ', b.dataset.q); P.mist(f); });
    $('#shr', f.main).onchange = e => { G.setPref('showResolved', e.target.checked); P.mist(f); };
    f.main.querySelectorAll('[data-rc]').forEach(s => s.onchange = () => G.AN.setMistake(s.dataset.rc, { cat: s.value }));
    f.main.querySelectorAll('[data-ma]').forEach(b => b.onclick = async () => { const key = b.closest('tr').dataset.key; const m = all.find(x => x.key === key); const a = b.dataset.ma;
      if (a === 'ok') { await G.AN.setMistake(key, { resolved: true }); b.closest('tr').remove(); return; } if (!m.q) return;
      const map = { retry: 'retry', new: 'new', ten: 'ten', rev: 'rev', ai: 'ai' }; G.SESS.qAction(map[a], m.q, m.it, m.s, b); });
  };

  // ------------------------------------------------ library & flashcards
  P.library = async (f, sel, mode) => {
    const L = G.LIB; const books = new Set((await G.STORE.srs()).filter(c => c.kind === 'tech').map(c => c.ref)); const e = L.find(x => x.id === sel) || L[0]; const li = G.LANG.ui === 'tr' ? 1 : 0;
    const cats = G.LIB_CATS.filter(c => mode === 'short' ? !/Probab|Bayes|Combin|Expected|Variance|Binom|Geomet|Markov|Logical/.test(c) : true);
    f.main.innerHTML = `<div class="wpage"><h1>${mode === 'short' ? t('nav_short') : t('nav_formula')}</h1><div class="lib"><div class="pnl lib-list">${cats.map(c => `<div class="lg">${G.libCat(c)}</div>` + L.filter(x => x.cat === c).map(x => `<a href="#/t/${mode}/${x.id}" class="${x.id === e.id ? 'on' : ''}">${books.has(x.id) ? '★ ' : ''}${U.esc(x.n[li])}</a>`).join('')).join('')}</div>
      <div class="pnl"><div class="ph"><b>${U.esc(e.n[li])}</b><span>${G.libCat(e.cat)}</span><span class="sp"></span><button class="tbtn ${books.has(e.id) ? 'on' : ''}" id="bm">${books.has(e.id) ? t('bookmarked') : t('bookmark')}</button></div><div class="pb ex">
        <div class="ex-sec"><b>${t('purpose')}</b>${e.purpose[li]}</div><div class="ex-sec"><b>${t('whenUse')}</b>${e.when[li]}</div><div class="ex-sec"><b>${t('justification')}</b>${e.just}</div>
        <div class="ex-sec"><b>${t('method')}</b><ol>${e.steps.map(s => `<li>${s[li]}</li>`).join('')}</ol></div><div class="ex-sec ans"><b>${t('examples')}</b>${e.ex.map(x => `<div>${x[0]} → ${x[1]}</div>`).join('')}</div>
        ${e.vis[li] ? `<div class="ex-sec"><b>${t('visual')}</b>${e.vis[li]}</div>` : ''}<div class="ex-sec mist"><b>${t('errors')}</b><ul>${e.err.map(x => `<li>${x[li]}</li>`).join('')}</ul></div>
        <div class="ex-sec"><b>${t('drill')}</b>${t('target')}: <span class="num">${e.target}s</span> / ${t('question').toLowerCase()} <div style="margin-top:6px;display:flex;gap:6px"><button class="btn red sm" id="dr10">▶ 10</button><button class="btn sm" id="drT">⏱ ${T() ? 'Hedef süreli' : 'Timed at target'}</button></div></div></div></div></div></div>`;
    G.ENG.math(f.main);
    $('#bm', f.main).onclick = async () => { if (books.has(e.id)) await G.STORE.delSrs('t:' + e.id); else await G.SRS.addTech(e.id); P.library(f, e.id, mode); };
    const drill = timed => { if (!G.GEN[e.drill]) return; const qs = G.QB.fromRecipes([['gen', e.drill]], 10, 'library', new Set()); const A = { id: 'practice', title: e.n[li], firm: 'practice' }; const M = { id: e.drill, engine: 'linear', n: 10, time: 0 }; G.SESS.run(null, null, null, { A, M, cfg: { tmode: timed ? 'custom' : 'coach', n: 10, time: 0, perQ: timed ? e.target : 0, feedback: 'immediate', hintsAllowed: !timed, questions: qs } }); };
    $('#dr10', f.main).onclick = () => drill(false); $('#drT', f.main).onclick = () => drill(true);
  };
  P.flash = async f => {
    const due = await G.SRS.due(); const all = await G.STORE.srs(); const li = G.LANG.ui === 'tr' ? 1 : 0;
    if (!due.length) { f.main.innerHTML = `<div class="wpage"><h1>${t('flash')}</h1><p class="muted">${t('noCards')}</p><p class="muted">${all.length} ${T() ? 'kart toplam' : 'cards in total'}${all.length ? ' · ' + (T() ? 'sıradaki' : 'next') + ': ' + UI().date(Math.min(...all.map(c => c.due))) : ''}</p></div>`; return; }
    const c = due[0]; let front, back;
    if (c.kind === 'tech') { const e = G.LIB.find(x => x.id === c.ref); if (!e) { await G.STORE.delSrs(c.id); return P.flash(f); } front = `<h2>${U.esc(e.n[li])}</h2><p class="muted">${t('whenUse')}: ${e.when[li]}</p>`; back = `<p>${e.just}</p><ol>${e.steps.map(s => `<li>${s[li]}</li>`).join('')}</ol><p>${e.ex.map(x => x[0] + ' → ' + x[1]).join('<br>')}</p>`; }
    else { const q = c.q; front = G.ENG.qHTML(q) + (q.kind === 'mcq' && q.optStyle !== 'img' ? `<div class="opts">${q.options.map(o => `<div class="opt">${o}</div>`).join('')}</div>` : q.kind === 'mcq' ? `<div class="opts imgs">${q.options.map((o, i) => `<div class="opt img"><span class="oimg">${o}</span><span class="olab">${'ABCDE'[i]}</span></div>`).join('')}</div>` : ''); back = `<div class="ex-sec ans"><b>${t('corrAns')}</b>${q.kind === 'mcq' ? (q.optStyle === 'img' ? 'ABCDE'[q.answer] : q.options[q.answer]) : U.esc(q.answerText)}</div><div>${q.sol || ''}</div>`; }
    f.main.innerHTML = `<div class="wpage"><h1>${t('flash')} <span class="muted num" style="font-size:calc(var(--fs-ui)*0.9286)">${due.length} ${t('due')}</span></h1><div class="pnl flash"><div class="face">${front}<div id="bk" hidden><hr>${back}</div></div><div class="acts" id="ac"><button class="btn red" id="sa">${t('showAns')} ↵</button></div></div></div>`;
    G.ENG.math(f.main);
    const show = () => { $('#bk', f.main).hidden = false; $('#ac', f.main).innerHTML = ['again', 'hard', 'good', 'easy'].map((g, i) => `<button class="btn ${i === 2 ? 'red' : ''}" data-g="${i}">${t(g)} <kbd>${i + 1}</kbd></button>`).join(''); f.main.querySelectorAll('[data-g]').forEach(b => b.onclick = () => grade(+b.dataset.g)); G.ENG.math(f.main); };
    const grade = async g => { G.ENG.setKeys(null); await G.SRS.grade(c, g); P.flash(f); };
    $('#sa', f.main).onclick = show; G.ENG.setKeys(e => { if (e.key === 'Enter' && !$('#bk', f.main).hidden === false) { e.preventDefault(); show(); } else if (!$('#bk', f.main).hidden && /^[1-4]$/.test(e.key)) grade(+e.key - 1); });
  };

  // ------------------------------------------------ analytics workstation
  P.anal = async f => {
    const per = G.getPref('anPer', 30); const all0 = await sessions(); const all = G.AN.period(all0, per === 'all' ? 0 : per); const ans = G.AN.answers(all).filter(a => !a.skipped || a.timeout); const T2 = T();
    const tile = (v, l) => `<div><div class="tile-n">${v}</div><div class="tile-l">${l}</div></div>`;
    const rts = ans.filter(a => !a.skipped && a.rt).map(a => a.rt); const acc = ans.length ? ans.filter(a => a.ok).length / ans.length : null;
    const totMs = all.reduce((s, x) => s + ((x.sum && x.sum.totalMs) || 0), 0); const fams = G.AN.famStats(ans);
    const scoreSd = (() => { const g = G.AN.group(all.filter(s => !s.legacy && s.sum && s.sum.total), s => s.cfgKey); const sds = [...g.values()].filter(v => v.length >= 3).map(v => G.AN.sd(v.map(s => s.sum.acc))); return sds.length ? U.sum(sds) / sds.length : null; })();
    const by = (key, label) => { const g = G.AN.group(ans, key); return `<table class="mini"><tr><th>${label}</th><th class="r">n</th><th class="r">${t('accuracy')}</th><th class="r">${t('median')}</th><th class="r">P90</th></tr>${[...g.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, v]) => { const r = v.filter(a => !a.skipped).map(a => a.rt); return `<tr><td>${U.esc(k)}</td><td class="r">${v.length}</td><td class="r">${UI().fmtPct(v.filter(a => a.ok).length / v.length)}</td><td class="r">${UI().fmtS(G.AN.pct(r, .5))}</td><td class="r">${UI().fmtS(G.AN.pct(r, .9))}</td></tr>`; }).join('')}</table>`; };
    const sAcc = all.filter(s => !s.legacy && s.sum && s.sum.acc != null && s.sum.avgRt);
    const hist = G.AN.hist(rts, 18); const fat = G.AN.fatigue(ans);
    // learning curve: accuracy by attempt index within each family (first 10 attempts)
    const lc = [...Array(10)].map(() => ({ ok: 0, n: 0 })); const seen = {}; ans.forEach(a => { const k = seen[a.family] = (seen[a.family] || 0) + 1; if (k <= 10) { lc[k - 1].n++; if (a.ok) lc[k - 1].ok++; } });
    // records
    const rec = []; G.ASSESS.forEach(A => A.modes.forEach(M => { const ss = G.AN.modeSessions(all0, A.id, M.id); if (!ss.length) return; const b = ss.reduce((x, y) => G.AN.score(y) > G.AN.score(x) ? y : x); rec.push([A.title + ' · ' + G.L(M.label), G.AN.score(b), b.at, b.legacy ? null : b.id]); }));
    // retention: accuracy on families revisited after ≥ 3 days
    const lastSeen = {}; let ret = { ok: 0, n: 0 }; ans.forEach(a => { const l = lastSeen[a.family]; if (l && a.at - l > 3 * 864e5) { ret.n++; if (a.ok) ret.ok++; } lastSeen[a.family] = a.at; });
    f.main.innerHTML = `<div class="wpage"><div style="display:flex;align-items:center;gap:8px"><h1 style="margin:0">${t('analytics')}</h1><span class="sp"></span><div class="seg sm">${[[7, 'p7'], [30, 'p30'], [90, 'p90'], ['all', 'pall']].map(([v, l]) => `<button data-p="${v}" class="${per == v ? 'on' : ''}">${t(l)}</button>`).join('')}</div>${G.AI.available() ? `<button class="tbtn" id="aiA">AI</button>` : ''}</div><p class="muted" style="font-size:calc(var(--fs-ui)*0.8214)">${t('compatNote')} ${t('latencyNote')}</p>
      <div class="tiles">${tile(all.length, t('sessions'))}${tile(ans.length, t('questions'))}${tile(UI().fmtPct(acc), t('accuracy'))}${tile(UI().fmtS(G.AN.pct(rts, .5)), t('median'))}${tile(UI().fmtS(G.AN.pct(rts, .9)), 'P90')}${tile(UI().fmtS(G.AN.pct(rts, .95)), 'P95')}${tile(totMs ? U.round(ans.length / (totMs / 60000), 2) : '–', t('qpm'))}${tile(totMs ? U.round(ans.filter(a => a.ok).length / (totMs / 60000), 2) : '–', t('cpm'))}${tile(scoreSd == null ? '–' : '±' + Math.round(scoreSd * 100) + ' pp', t('consistency'))}${tile(ret.n ? UI().fmtPct(ret.ok / ret.n) + ` (${ret.n})` : '–', T2 ? 'Kalıcılık (3+ gün sonra)' : 'Retention (after 3+ days)')}</div>
      <div class="dash" style="padding:8px 0"><div class="pnl w6"><div class="ph"><b>${t('accuracy')} · ${T2 ? 'eğilim' : 'trend'}</b></div><div class="pb" id="c1"></div></div><div class="pnl w6"><div class="ph"><b>${t('rtDist')}</b></div><div class="pb">${UI().bars(hist.map(b => ({ l: (b.lo / 1000).toFixed(0), v: b.c, tip: `${(b.lo / 1000).toFixed(1)}–${(b.hi / 1000).toFixed(1)}s: ${b.c}` })), { h: 150 })}</div></div>
        <div class="pnl w4"><div class="ph"><b>${t('speedAcc')}</b></div><div class="pb" id="c3"></div></div><div class="pnl w4"><div class="ph"><b>${t('fatigue')}</b></div><div class="pb">${UI().bars(fat.map((v, i) => ({ l: `${i * 20}–${i * 20 + 20}%`, v: v == null ? 0 : v * 100, tip: UI().fmtPct(v), c: 'var(--accent)' })), { h: 140 })}</div></div><div class="pnl w4"><div class="ph"><b>${t('learning')}</b></div><div class="pb">${UI().line([{ name: t('accuracy'), pts: lc.map((b, i) => ({ x: i + 1, y: b.n ? b.ok / b.n * 100 : null, label: `#${i + 1}: ${b.n ? UI().fmtPct(b.ok / b.n) : '–'} (n=${b.n})` })) }], { h: 140, min: 0, max: 100, fmtY: v => Math.round(v) + '%' })}</div></div>
        <div class="pnl w6"><div class="ph"><b>${t('byFam')}</b></div><div class="pb" style="max-height:320px;overflow:auto"><table class="mini"><tr><th></th><th class="r">n</th><th class="r">${t('accuracy')}</th><th class="r">${T2 ? 'Son 20' : 'Last 20'}</th><th class="r">${t('median')}</th><th class="r">P90</th><th></th></tr>${fams.map(x => `<tr><td>${U.esc(x.topic)}</td><td class="r">${x.n}</td><td class="r">${UI().fmtPct(x.acc)}</td><td class="r ${x.recentAcc < .5 ? 'neg' : ''}">${UI().fmtPct(x.recentAcc)}</td><td class="r">${UI().fmtS(x.med)}</td><td class="r">${UI().fmtS(x.p90)}</td><td><a href="#/practice/${x.family}">▶</a></td></tr>`).join('')}</table></div></div>
        <div class="pnl w6"><div class="ph"><b>${t('byFirm')} · ${t('byMode')}</b></div><div class="pb" style="max-height:320px;overflow:auto">${by(a => firmName(a.firm || 'practice'), t('col_firm'))}<br>${by(a => t('tm_' + a.tmode), t('training'))}<br>${by(a => 'D' + (a.diff || '?'), T2 ? 'Zorluk' : 'Difficulty')}</div></div>
        <div class="pnl w6"><div class="ph"><b>${t('records')}</b></div><div class="pb"><table class="mini">${rec.map(r => `<tr><td>${U.esc(r[0])}</td><td class="r">${r[1]}</td><td class="r">${r[3] ? `<a href="#/res/${r[3]}">${UI().date(r[2])}</a>` : UI().date(r[2])}</td></tr>`).join('') || `<tr><td class="muted">${t('noData')}</td></tr>`}</table></div></div>
        <div class="pnl w6"><div class="ph"><b>${t('calendar')}</b></div><div class="pb">${P.heat(all0)}</div></div></div></div>`;
    const ss = all.filter(s => G.AN.acc(s) != null); $('#c1', f.main).innerHTML = UI().line([{ name: t('accuracy'), pts: ss.map((s, i) => ({ x: i, y: G.AN.acc(s) * 100, label: `${UI().date(s.at)} · ${UI().fmtPct(G.AN.acc(s))}`, href: s.legacy ? null : '#/res/' + s.id })) }, { name: 'MA5', color: 'var(--accent)', noPts: 1, dash: 1, pts: G.AN.rolling(ss.map(s => G.AN.acc(s) * 100), 5).map((y, i) => ({ x: i, y })) }], { h: 150, min: 0, max: 100, fmtY: v => Math.round(v) + '%' });
    $('#c3', f.main).innerHTML = UI().line(sAcc.length ? [{ name: 'session', noLine: 1, pts: sAcc.map(s => ({ x: s.sum.avgRt / 1000, y: s.sum.acc * 100, label: `${(s.sum.avgRt / 1000).toFixed(1)}s · ${UI().fmtPct(s.sum.acc)} · ${(G.ASSESS.find(a => a.id === s.aid) || {}).title || ''}`, href: '#/res/' + s.id })).sort((a, b) => a.x - b.x) }] : [], { h: 140, min: 0, max: 100, fmtY: v => Math.round(v) + '%', xlab: [T2 ? 'ort. süre (sn) →' : 'avg time (s) →', ''] }).replace(/<polyline[^>]*>/, '');
    UI().bindCharts(f.main);
    f.main.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { G.setPref('anPer', b.dataset.p === 'all' ? 'all' : +b.dataset.p); P.anal(f); });
    const ai = $('#aiA', f.main); if (ai) ai.onclick = () => G.AI.analyze(`Aggregate training statistics (${per === 'all' ? 'all time' : per + ' days'}): ${all.length} sessions, ${ans.length} answers, accuracy ${UI().fmtPct(acc)}, median time ${UI().fmtS(G.AN.pct(rts, .5))}. Per family (accuracy last20 / median time / n): ${fams.slice(0, 25).map(x => `${x.topic}: ${UI().fmtPct(x.recentAcc)} / ${UI().fmtS(x.med)} / ${x.n}`).join('; ')}. Fatigue bins: ${fat.map(UI().fmtPct).join(', ')}. Identify the 3 biggest weaknesses and a concrete plan.`);
  };

  // ------------------------------------------------ page dispatcher
  P.page = async (name, arg) => {
    if (name === 'classic') return P.classic();
    if (['abc', 'cube', 'sky'].includes(name)) G.LABS.ctx = null;
    const f = UI().frame(name, { inspector: ['dash', 'all', 'fav'].includes(name), bottom: !['abc', 'cube', 'sky', 'int', 'flash'].includes(name) });
    switch (name) {
      case 'dash': return P.dash(f);
      case 'all': return P.watchlist(f.main, f.insp);
      case 'fav': return P.watchlist(f.main, f.insp, { fav: true });
      case 'firms': return P.firms(f);
      case 'recent': { G.setPref('bpTab', 'recent'); const all = await sessions(); f.main.innerHTML = `<div class="wpage"><h1>${t('nav_recent')}</h1><div id="rl"></div></div>`; const bp = document.createElement('div'); $('#rl', f.main).appendChild(bp); bp.className = 'pnl'; await P.bottom(bp); bp.querySelector('.bp-body').style.height = 'auto'; return; }
      case 'daily': return P.daily(f, arg);
      case 'custom': return P.custom(f);
      case 'mental': case 'prob': case 'spatial': case 'cog': return P.hub(f, name);
      case 'mist': return P.mist(f);
      case 'formula': return P.library(f, arg, 'formula');
      case 'short': return P.library(f, arg || 'mul-11', 'short');
      case 'flash': return P.flash(f);
      case 'anal': return P.anal(f);
      case 'ai': f.main.innerHTML = `<div class="wpage"><h1>${t('aiTitle')}</h1><p class="muted">${G.AI.available() ? '' : t('aiNone')}</p><p>${T() ? 'Eğitmen bir soru bağlamında en verimli çalışır: Koç modunda "AI Eğitmen" düğmesini ya da sonuç ekranındaki "Hatamı açıkla"yı kullan. Burada genel sorular sorabilirsin.' : 'The tutor works best in the context of a question: use the "AI Tutor" button in Coach mode or "Explain my mistake" on the results screen. You can ask general questions here.'}</p><button class="btn red" id="aio">${t('aiTitle')}</button> <a class="btn ghost" href="#/t/settings">${t('settings')}</a></div>`; $('#aio', f.main).onclick = () => G.AI.openFor({ topic: 'general' }); return;
      case 'int': return G.AI.interviewPage(f.main);
      case 'settings': return G.UI.settings(f.main);
      case 'abc': return G.LABS.abc(f.main);
      case 'cube': return G.LABS.cube(f.main);
      case 'sky': return G.LABS.sky(f.main);
      default: return P.dash(f);
    }
  };
})(window);
