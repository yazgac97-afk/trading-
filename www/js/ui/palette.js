/* ===== Global command palette (Ctrl+K): fuzzy search across assessments, preparation categories, question families,
   formulas, shortcuts, labs, past sessions, mistakes, flashcards, settings and AI functions, with Turkish/English
   synonyms, recent and pinned commands, full keyboard operation. Inside a running test only test commands are offered. */
(function (G) {
  'use strict';
  const U = G.U, t = k => G.t(k); const $ = (s, el = document) => el.querySelector(s); const T = () => G.LANG.ui === 'tr';
  const PAL = G.PALETTE = {};
  const fold = s => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/[^a-z0-9%+/ ]+/g, ' ');
  // Turkish → English synonym expansion (and common English variants)
  const SYN = { olasilik: 'probability', kosullu: 'conditional', beklenen: 'expected', deger: 'value', kombinasyon: 'combinatorics combination', permutasyon: 'permutation', zar: 'dice', kart: 'card flashcard cards', kartlar: 'flashcards', kup: 'cube', gokdelen: 'skyscraper', kesir: 'fraction', yuzde: 'percent percentage', oran: 'ratio', ortalama: 'average mean', agirlikli: 'weighted', carpma: 'multiplication multiply', bolme: 'division divide', toplama: 'addition add', cikarma: 'subtraction', bolunebilme: 'divisibility', tahmin: 'estimation estimate', dizi: 'sequence', mantik: 'logic logical', uzamsal: 'spatial', sayisal: 'numerical', zihinden: 'mental', hesap: 'arithmetic math', hata: 'mistake mistakes error', hatalar: 'mistakes', ayar: 'settings', ayarlar: 'settings', tema: 'theme', acik: 'light open', koyu: 'dark', klavye: 'keyboard', baslat: 'start', ac: 'open', tekrar: 'review repeat restart', gunluk: 'daily', dakika: 'minute minutes', en: 'most', zayif: 'weakest weak', beceri: 'skill', firma: 'company firm', hazirlik: 'preparation', test: 'assessment test', testler: 'assessments', sonuc: 'result', gecmis: 'history', kayit: 'record', rekor: 'record records', analiz: 'analytics analysis', egitmen: 'coach tutor', mulakat: 'interview', formul: 'formula', kisayol: 'shortcut', ornek: 'example examples', lab: 'laboratory', laboratuvar: 'laboratory', odak: 'focus', tam: 'full', ekran: 'screen', dil: 'language', turkce: 'turkish', ingilizce: 'english', yedek: 'backup', disa: 'export', gizlilik: 'privacy', yeniden: 'restart', duzen: 'layout', sekme: 'tab', kenar: 'sidebar', cubuk: 'bar' };
  const expand = q => { const w = fold(q).split(/\s+/).filter(Boolean); return w.map(x => [x].concat(SYN[x] ? SYN[x].split(' ') : [])); };
  // fuzzy score of one token against text: substring > word-start > subsequence
  const tokScore = (tok, text) => { const i = text.indexOf(tok); if (i >= 0) return (i === 0 || text[i - 1] === ' ') ? 3 : 2; let j = 0; for (const ch of text) { if (ch === tok[j]) j++; if (j === tok.length) return tok.length >= 3 ? 1 : 0; } return 0; };
  const score = (groups, text) => { let s = 0; for (const alts of groups) { let best = 0; for (const a of alts) best = Math.max(best, tokScore(a, text)); if (!best) return 0; s += best; } return s; };
  // ---- command sources
  const go = h => () => G.go(h);
  const item = (id, label, sub, kw, run, cat) => ({ id, label, sub: sub || '', kw: fold(label + ' ' + (sub || '') + ' ' + (kw || '')), run, cat });
  PAL.sources = async () => {
    const out = []; const L = (en, tr) => T() ? tr : en;
    // navigation pages (both languages searchable)
    G.WS.GROUPS.forEach(([g, items]) => items.forEach(([k]) => { const en = G.STR.en['nav_' + k] || G.STR.en['setc_' + k.slice(4)] || k, tr = G.STR.tr['nav_' + k] || G.STR.tr['setc_' + k.slice(4)] || k; out.push(item('nav:' + k, G.WS.label(k), t('ng_' + g), en + ' ' + tr + ' open go page', go(G.WS.route(k)), 'nav')); }));
    // assessments: lobby, quick start, coach, learn
    G.ASSESS.forEach(A => { const F = G.FIRMS.find(f => f.id === A.firm) || {}; A.modes.forEach(M => { const base = `${A.title} · ${G.L(M.label)}`; const kw = `${F.name} ${A.firm} ${(A.skills || []).join(' ')}`;
      out.push(item(`as:${A.id}/${M.id}`, base, L('Open lobby', 'Lobiyi aç') + ' · ' + F.name, kw + ' open lobby preparation', go(`#/a/${A.id}/${M.id}`), 'assess'));
      out.push(item(`qs:${A.id}/${M.id}`, L('Start ', 'Başlat: ') + base, L('Reference test', 'Referans testi'), kw + ' start quick reference timed', go(`#/run/${A.id}/${M.id}/reference`), 'assess'));
      out.push(item(`co:${A.id}/${M.id}`, L('Coach: ', 'Koç: ') + base, L('Coach mode', 'Koç modu'), kw + ' coach learn practice', go(`#/run/${A.id}/${M.id}/coach`), 'assess')); }); });
    G.FIRMS.forEach(F => out.push(item('firm:' + F.id, L(`Open ${F.name} preparation`, `${F.name} hazırlığını aç`), L('Preparation by company', 'Firmaya göre hazırlık'), F.id + ' company firm preparation', go('#/firm/' + F.id), 'assess')));
    // question families
    Object.keys(G.GENMETA).forEach(k => out.push(item('fam:' + k, L('Practice ', 'Çalış: ') + G.GENMETA[k], L('Question family', 'Soru ailesi') + ' · ' + k, 'practice train drill family ' + k, go('#/practice/' + k), 'family')));
    (G.PNAMES || []).forEach(k => out.push(item('fam:p_' + k, L('Practice ', 'Çalış: ') + k.replace(/_/g, ' '), L('Probability family', 'Olasılık ailesi'), 'probability practice', go('#/practice/p_' + k), 'family')));
    // formulas & shortcuts
    (G.LIB || []).forEach(e => out.push(item('lib:' + e.id, G.L({ en: e.n[0], tr: e.n[1] }), G.libCat(e.cat), e.n[0] + ' ' + e.n[1] + ' formula shortcut technique', go('#/t/formula/' + e.id), 'lib')));
    // labs
    (G.LABS3 ? Object.keys(G.LABS3.DEFS) : []).forEach(k => { const d = G.LABS3.DEFS[k]; out.push(item('lab:' + k, G.L(d.title), L('Laboratory', 'Laboratuvar'), 'lab laboratory ' + d.title.en + ' ' + d.title.tr, go('#/lab/' + k), 'lab')); });
    // past sessions, mistakes, flashcards
    try { const ss = (await G.SESS.validSessions()).filter(s => !s.legacy).slice(-25).reverse(); ss.forEach(s => { const A = G.ASSESS.find(a => a.id === s.aid); out.push(item('ses:' + s.id, `${A ? A.title : (s.cfg && s.cfg.title) || s.aid} · ${G.UI.date(s.at)}`, L('Past session', 'Geçmiş oturum') + ` · ${G.AN.score(s) ?? '–'}`, 'session result history past', go('#/res/' + s.id), 'hist')); }); } catch (e) { }
    try { const ms = (await G.AN.mistakes()).filter(m => m.cat !== 'slow' && !m.resolved).slice(-15).reverse(); ms.forEach(m => out.push(item('mis:' + m.key, G.QB.strip(m.q ? m.q.q : m.family).slice(0, 70), L('Mistake', 'Hata') + ' · ' + (m.topic || m.family), 'mistake error review wrong', go('#/res/' + m.sid), 'mist'))); } catch (e) { }
    try { const due = await G.SRS.due(); out.push(item('fc:due', L(`Review ${due.length} due flashcards`, `Vadesi gelen ${due.length} kartı çalış`), L('Flashcards', 'Kartlar'), 'flashcards review cards due', go('#/t/flash'), 'flash')); } catch (e) { }
    // actions
    const A = (id, en, tr, kw, run) => out.push(item('act:' + id, L(en, tr), L('Action', 'Eylem'), kw, run, 'act'));
    [5, 10, 15, 20, 30, 45, 60, 90].forEach(m => A('daily' + m, `Start a ${m}-minute session`, `${m} dakikalık oturum başlat`, `daily session ${m} minute minutes`, go('#/t/daily/' + m)));
    A('weakest', 'Practice weakest skill', 'En zayıf beceriyi çalış', 'weakest weak skill practice train', async () => { const fams = G.AN.famStats(G.AN.answers(await G.SESS.validSessions())).filter(f => f.n >= 3); if (fams.length) G.go('#/practice/' + fams[0].family); else G.go('#/t/matrix'); });
    A('lastmist', 'Review last mistakes', 'Son hataları gözden geçir', 'review last mistakes errors', async () => { const ms = (await G.AN.mistakes()).filter(m => m.q && m.cat !== 'slow' && !m.resolved).slice(-10); if (!ms.length) return G.go('#/t/mist'); G.SESS.practice('mist', { questions: ms.map(m => JSON.parse(JSON.stringify(m.q))), title: t('mistakes') }); });
    A('light', 'Switch to light theme', 'Açık temaya geç', 'light theme switch', () => G.THEME.set('tt-light'));
    A('dark', 'Switch to dark theme', 'Koyu temaya geç', 'dark theme switch', () => G.THEME.set('tt-dark'));
    A('hc', 'Switch to high-contrast theme', 'Yüksek kontrast temaya geç', 'high contrast theme accessibility', () => G.THEME.set('hc'));
    if (G.WS && G.WS.canDetach && G.WS.canDetach()) A('detach', 'Open this page in a new window', 'Bu sayfayı yeni pencerede aç', 'new window detach float monitor', () => G.WS.detach(location.hash));
    A('keys', 'Open keyboard settings', 'Klavye ayarlarını aç', 'keyboard shortcuts settings', go('#/t/settings/keyboard'));
    A('typo', 'Open typography settings', 'Yazı tipi ayarlarını aç', 'font typography size settings', go('#/t/settings/appearance'));
    A('focus', 'Toggle focus mode', 'Odak modunu aç/kapat', 'focus mode distraction', () => G.WS.focusMode());
    A('sidebar', 'Toggle sidebar', 'Kenar çubuğunu aç/kapat', 'sidebar menu', () => G.WS.toggleSidebar());
    A('lang', T() ? 'Switch interface to English' : 'Arayüzü Türkçe yap', T() ? 'Arayüzü İngilizce yap' : 'Switch interface to Turkish', 'language english turkish', () => { G.setLang('ui', T() ? 'en' : 'tr'); G.route(); });
    A('backup', 'Export backup (JSON)', 'Yedeği dışa aktar (JSON)', 'backup export json data', go('#/t/settings/data'));
    A('csv', 'Export scores (CSV)', 'Skorları dışa aktar (CSV)', 'csv export scores', () => G.DATA && G.DATA.exportCSV());
    A('aicoach', 'Ask the AI coach', 'AI eğitmene sor', 'ai coach tutor ask', async () => G.AI.openFor(await G.AI.pageContext()));
    A('aiint', 'Start an AI interview', 'AI mülakatı başlat', 'ai interview interviewer', go('#/t/int'));
    A('plan', 'Generate a personalised study plan', 'Kişisel çalışma planı oluştur', 'study plan personalised', go('#/t/plans'));
    A('help', 'Keyboard shortcut reference', 'Klavye kısayolları listesi', 'help shortcuts keyboard reference f1', () => G.UI.help());
    return out;
  };
  const testCommands = () => { const r = G.ENG.running; const out = []; const L = (en, tr) => T() ? tr : en;
    out.push(item('t:restart', L('Restart current assessment', 'Mevcut testi yeniden başlat'), 'Ctrl+R', 'restart again', () => G.KEYS.COMMANDS['app.restart'] && document.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', code: 'KeyR', ctrlKey: true, bubbles: true })), 'act'));
    out.push(item('t:layout', L('Change assessment layout', 'Test düzenini değiştir'), G.KEYS.show('ans.layout'), 'layout focus exam coach standard', () => { const b = document.querySelector('.lay-seg button.on'); const n = b && b.nextElementSibling ? b.nextElementSibling : document.querySelector('.lay-seg button'); if (n) n.click(); }, 'act'));
    out.push(item('t:focus', L('Toggle focus mode', 'Odak modu'), 'Ctrl+M', 'focus', () => G.WS.focusMode(), 'act'));
    out.push(item('t:help', L('Keyboard help', 'Klavye yardımı'), 'F1', 'help keys', () => G.UI.help(), 'act'));
    out.push(item('t:quit', L('Quit assessment', 'Testten çık'), G.KEYS.show('ans.quit'), 'quit exit close', () => { const b = document.getElementById('closeT'); if (b) b.click(); }, 'act'));
    if (r && r.tmode !== 'reference' && G.AI.available()) out.push(item('t:ai', L('AI coach for this question', 'Bu soru için AI eğitmen'), 'Ctrl+I', 'ai coach', async () => G.AI.openFor(await G.AI.pageContext()), 'act'));
    return out; };
  PAL.recent = () => G.getPref('pal.recent', []); PAL.pins = () => G.getPref('pal.pins', []);
  const remember = id => { const r = PAL.recent().filter(x => x !== id); r.unshift(id); G.setPref('pal.recent', r.slice(0, 12)); };
  let openEl = null;
  PAL.open = async (initial = '') => {
    if (openEl) { const i = $('input', openEl); i.focus(); i.select(); return; }
    const all = G.ENG && G.ENG.running ? testCommands() : await PAL.sources(); const byId = new Map(all.map(x => [x.id, x]));
    const el = document.createElement('div'); el.className = 'pal-ov'; el.innerHTML = `<div class="pal" role="dialog" aria-label="Command palette"><div class="pal-in"><span class="muted">⌕</span><input id="palq" autocomplete="off" spellcheck="false" placeholder="${T() ? 'Komut, test, formül, ayar ara… (Türkçe veya İngilizce)' : 'Search commands, assessments, formulas, settings… (English or Turkish)'}" value="${U.esc(initial)}"></div><div class="pal-res" id="palr" role="listbox"></div><div class="pal-foot muted"><span><kbd>↑↓</kbd> ${T() ? 'seç' : 'select'}</span><span><kbd>↵</kbd> ${T() ? 'çalıştır' : 'run'}</span><span><kbd>Alt+P</kbd> ${T() ? 'sabitle' : 'pin'}</span><span><kbd>Esc</kbd> ${T() ? 'kapat' : 'close'}</span></div></div>`;
    document.body.appendChild(el); openEl = el; const inp = $('#palq', el), res = $('#palr', el); let sel = 0, list = [];
    const prevFocus = document.activeElement;
    const close = () => { pop(); el.remove(); openEl = null; if (prevFocus && document.contains(prevFocus) && prevFocus.focus) try { prevFocus.focus({ preventScroll: true }); } catch (e) { } };
    const render = () => { const q = inp.value.trim(); const pins = PAL.pins();
      if (!q) { const p = pins.map(id => byId.get(id)).filter(Boolean); const r = PAL.recent().filter(id => !pins.includes(id)).map(id => byId.get(id)).filter(Boolean); list = p.concat(r); if (!list.length) list = all.filter(x => x.cat === 'nav').slice(0, 12);
        res.innerHTML = (p.length ? `<div class="pal-h">${T() ? 'Sabitlenmiş' : 'Pinned'}</div>` : '') + list.map((x, i) => (i === p.length && r.length ? `<div class="pal-h">${T() ? 'Son kullanılan' : 'Recent'}</div>` : '') + row(x, i, pins)).join(''); }
      else { const g = expand(q); list = all.map(x => ({ x, s: score(g, x.kw) + (pins.includes(x.id) ? .5 : 0) + (PAL.recent().includes(x.id) ? .3 : 0) + (x.cat === 'nav' || x.cat === 'act' ? .4 : 0) })).filter(o => o.s > 0).sort((a, b) => b.s - a.s).slice(0, 40).map(o => o.x); res.innerHTML = list.map((x, i) => row(x, i, pins)).join('') || `<div class="pal-empty muted">${T() ? 'Sonuç yok' : 'No results'}</div>`; }
      sel = Math.min(sel, Math.max(0, list.length - 1)); paint();
      res.querySelectorAll('[data-pi]').forEach(a => { a.onclick = () => run(+a.dataset.pi); a.onmousemove = () => { sel = +a.dataset.pi; paint(); }; }); };
    const row = (x, i, pins) => `<div class="pal-row" data-pi="${i}" role="option"><span class="pal-cat c-${x.cat}">${({ nav: '◧', assess: '▶', family: '#', lib: 'ƒ', lab: '⚗', hist: '☷', mist: '✕', flash: '❏', act: '⚡' })[x.cat] || '•'}</span><span class="pal-l">${U.esc(x.label)}</span><span class="pal-s muted">${U.esc(x.sub)}</span>${pins.includes(x.id) ? '<span class="pal-pin">★</span>' : ''}</div>`;
    const paint = () => res.querySelectorAll('[data-pi]').forEach(a => { const on = +a.dataset.pi === sel; a.classList.toggle('on', on); if (on) a.scrollIntoView({ block: 'nearest' }); });
    const run = i => { const x = list[i]; if (!x) return; remember(x.id); close(); x.run(); };
    const pin = () => { const x = list[sel]; if (!x) return; let p = PAL.pins(); p = p.includes(x.id) ? p.filter(y => y !== x.id) : [x.id].concat(p).slice(0, 12); G.setPref('pal.pins', p); render(); };
    const pop = G.KEYS.push('palette', { 'app.escape': () => close(), 'list.up': () => { sel = (sel - 1 + list.length) % Math.max(1, list.length); paint(); }, 'list.down': () => { sel = (sel + 1) % Math.max(1, list.length); paint(); }, 'list.open': () => run(sel), 'app.palette': () => close() }, { modal: true, prio: G.KEYS.PRIO.palette, scope: 'palette', text: ['list.up', 'list.down', 'list.open', 'app.escape'], repeat: ['list.up', 'list.down'] });
    inp.oninput = () => { sel = 0; render(); }; inp.onkeydown = e => { if (e.altKey && (e.key === 'p' || e.key === 'P')) { e.preventDefault(); pin(); } };
    el.onclick = e => { if (e.target === el) close(); };
    render(); inp.focus(); inp.select();
  };
})(window);
