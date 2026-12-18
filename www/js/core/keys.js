/* ===== Keyboard command manager v3 =====
   One capture-phase listener dispatches to a stack of layers (dialog > palette > test answer/nav > game > lab > page > global).
   Every command has an id, scope, default combos and a label; bindings are user-configurable per profile, with
   conflict detection, import/export and reset. Matching is layout-tolerant: e.key first (Turkish Q/F, US/UK), then
   e.code for Ctrl/Alt combos, numpad digits are mapped even with NumLock off. Global shortcuts never fire inside
   text fields unless the command is explicitly allowed there (Ctrl+K, F1, F11, Escape…). */
(function (G) {
  'use strict';
  const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const SS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const K = G.KEYS = {};
  const L2 = (en, tr) => ({ en, tr });
  // scope: global | nav (workspace navigation) | answer (sequential tests) | navtest (navigable tests) | game | lab | flash | dialog
  const C = K.COMMANDS = {
    'app.palette': { scope: 'global', def: ['Ctrl+K'], inText: true, l: L2('Command palette', 'Komut paleti') },
    'app.find': { scope: 'global', def: ['Ctrl+F'], inText: true, l: L2('Search current page', 'Sayfada ara') },
    'app.sidebar': { scope: 'global', def: ['Ctrl+B'], l: L2('Toggle sidebar', 'Kenar çubuğunu aç/kapat') },
    'app.settings': { scope: 'global', def: ['Ctrl+,'], inText: true, l: L2('Settings', 'Ayarlar') },
    'app.tabNext': { scope: 'global', def: ['Ctrl+Tab'], inText: true, l: L2('Next application tab', 'Sonraki uygulama sekmesi') },
    'app.tabPrev': { scope: 'global', def: ['Ctrl+Shift+Tab'], inText: true, l: L2('Previous application tab', 'Önceki uygulama sekmesi') },
    'app.back': { scope: 'global', def: ['Alt+ArrowLeft'], l: L2('Navigate back', 'Geri git') },
    'app.forward': { scope: 'global', def: ['Alt+ArrowRight'], l: L2('Navigate forward', 'İleri git') },
    'app.pin1': { scope: 'global', def: ['Ctrl+1'], l: L2('Pinned section 1', 'Sabit bölüm 1') }, 'app.pin2': { scope: 'global', def: ['Ctrl+2'], l: L2('Pinned section 2', 'Sabit bölüm 2') },
    'app.pin3': { scope: 'global', def: ['Ctrl+3'], l: L2('Pinned section 3', 'Sabit bölüm 3') }, 'app.pin4': { scope: 'global', def: ['Ctrl+4'], l: L2('Pinned section 4', 'Sabit bölüm 4') },
    'app.pin5': { scope: 'global', def: ['Ctrl+5'], l: L2('Pinned section 5', 'Sabit bölüm 5') }, 'app.pin6': { scope: 'global', def: ['Ctrl+6'], l: L2('Pinned section 6', 'Sabit bölüm 6') },
    'app.pin7': { scope: 'global', def: ['Ctrl+7'], l: L2('Pinned section 7', 'Sabit bölüm 7') }, 'app.pin8': { scope: 'global', def: ['Ctrl+8'], l: L2('Pinned section 8', 'Sabit bölüm 8') },
    'app.pin9': { scope: 'global', def: ['Ctrl+9'], l: L2('Pinned section 9', 'Sabit bölüm 9') },
    'app.help': { scope: 'global', def: ['F1'], inText: true, l: L2('Contextual help & shortcuts', 'Bağlamsal yardım ve kısayollar') },
    'app.fullscreen': { scope: 'global', def: ['F11'], inText: true, l: L2('Fullscreen', 'Tam ekran') },
    'app.focus': { scope: 'global', def: ['Ctrl+M'], l: L2('Focus mode', 'Odak modu') },
    'app.restart': { scope: 'global', def: ['Ctrl+R'], inText: 'mod', l: L2('Restart (with confirmation)', 'Yeniden başlat (onaylı)') },
    'app.ai': { scope: 'global', def: ['Ctrl+I'], inText: true, l: L2('AI coach', 'AI eğitmen') },
    'app.theme': { scope: 'global', def: ['Ctrl+Shift+L'], l: L2('Toggle light/dark theme', 'Açık/koyu tema') },
    'app.view': { scope: 'global', def: ['Ctrl+Shift+V'], l: L2('Switch Classic / Terminal', 'Klasik / Terminal geçişi') },
    'app.start': { scope: 'global', def: ['Ctrl+Enter'], l: L2('Start selected assessment', 'Seçili testi başlat') },
    'app.escape': { scope: 'global', def: ['Escape'], inText: true, l: L2('Close or cancel', 'Kapat / iptal') },
    // workspace lists
    'list.up': { scope: 'nav', def: ['ArrowUp'], l: L2('Previous row', 'Önceki satır') },
    'list.down': { scope: 'nav', def: ['ArrowDown'], l: L2('Next row', 'Sonraki satır') },
    'list.open': { scope: 'nav', def: ['Enter'], l: L2('Open lobby', 'Lobiyi aç') },
    'list.quick': { scope: 'nav', def: ['S'], l: L2('Quick start (reference)', 'Hızlı başlat (referans)') },
    'list.coach': { scope: 'nav', def: ['C'], l: L2('Start in Coach mode', 'Koç modunda başlat') },
    'list.learn': { scope: 'nav', def: ['L'], l: L2('Learn (lobby Learn tab)', 'Öğren (lobi)') },
    'list.fav': { scope: 'nav', def: ['*', 'Shift+8'], l: L2('Toggle favourite', 'Favori ekle/çıkar') },
    // sequential tests
    'ans.submit': { scope: 'answer', def: ['Enter'], inText: true, l: L2('Submit numerical answer', 'Sayısal cevabı gönder') },
    'ans.choice': { scope: 'answer', def: ['1..9'], l: L2('Select answer 1–9 (instant)', 'Cevap 1–9 (anında)') },
    'ans.letter': { scope: 'answer', def: ['A..E'], l: L2('Select answer A–E', 'Cevap A–E') },
    'ans.yes': { scope: 'answer', def: ['Y', 'T'], l: L2('Yes / True', 'Evet / Doğru') },
    'ans.no': { scope: 'answer', def: ['N', 'F'], l: L2('No / False', 'Hayır / Yanlış') },
    'ans.skip': { scope: 'answer', def: ['Shift+Enter'], inText: true, l: L2('Skip question (where allowed)', 'Soruyu atla (izin varsa)') },
    'ans.hint': { scope: 'answer', def: ['H', 'Alt+H'], inText: 'mod', l: L2('Hint (learning modes)', 'İpucu (öğrenme modları)') },
    'ans.next': { scope: 'answer', def: ['Enter', 'Space', 'ArrowRight'], l: L2('Continue after feedback', 'Geri bildirimden sonra devam') },
    'ans.explain': { scope: 'answer', def: ['X'], l: L2('Toggle explanation after answering', 'Açıklamayı aç/kapat') },
    'ans.depth': { scope: 'answer', def: ['D'], l: L2('Next explanation depth', 'Sonraki açıklama derinliği') },
    'ans.layout': { scope: 'answer', def: ['Ctrl+Shift+F'], inText: true, l: L2('Cycle assessment layout', 'Test düzenini değiştir') },
    'ans.quit': { scope: 'answer', def: ['Ctrl+Q'], inText: true, l: L2('Quit assessment', 'Testten çık') },
    // navigable tests
    'nt.prev': { scope: 'navtest', def: ['ArrowLeft'], l: L2('Previous question', 'Önceki soru') },
    'nt.next': { scope: 'navtest', def: ['ArrowRight'], l: L2('Next question', 'Sonraki soru') },
    'nt.first': { scope: 'navtest', def: ['Home'], l: L2('First question', 'İlk soru') },
    'nt.last': { scope: 'navtest', def: ['End'], l: L2('Last question', 'Son soru') },
    'nt.flag': { scope: 'navtest', def: ['F'], l: L2('Flag for review', 'İncelemek için işaretle') },
    'nt.clear': { scope: 'navtest', def: ['Delete', 'Backspace'], l: L2('Clear answer', 'Cevabı temizle') },
    'nt.goto': { scope: 'navtest', def: ['Ctrl+G'], l: L2('Jump to question…', 'Soruya git…') },
    'nt.review': { scope: 'navtest', def: ['R'], l: L2('Review flagged / unanswered', 'İşaretli / boş soruları gözden geçir') },
    'nt.finish': { scope: 'navtest', def: ['Ctrl+Enter'], l: L2('Finish assessment (final submission)', 'Testi bitir (son gönderim)') },
    // games
    'game.match': { scope: 'game', def: ['M'], l: L2('Shape: match', 'Şekil: eşleşiyor') },
    'game.nomatch': { scope: 'game', def: ['Z'], l: L2('Shape: no match', 'Şekil: eşleşmiyor') },
    'game.contacts': { scope: 'game', def: ['Alt+C'], l: L2('Multitasking: Contacts panel', 'Çoklu görev: Contacts') },
    'game.schedule': { scope: 'game', def: ['Alt+S'], l: L2('Multitasking: Schedule panel', 'Çoklu görev: Schedule') },
    'game.nextlist': { scope: 'game', def: ['Alt+N'], l: L2('Multitasking: next list', 'Çoklu görev: sonraki liste') },
    // flashcards
    'fc.show': { scope: 'flash', def: ['Space', 'Enter'], l: L2('Show answer', 'Cevabı göster') },
    'fc.again': { scope: 'flash', def: ['1'], l: L2('Again', 'Tekrar') }, 'fc.hard': { scope: 'flash', def: ['2'], l: L2('Hard', 'Zor') },
    'fc.good': { scope: 'flash', def: ['3'], l: L2('Good', 'İyi') }, 'fc.easy': { scope: 'flash', def: ['4'], l: L2('Easy', 'Kolay') },
    // labs
    'lab.left': { scope: 'lab', def: ['ArrowLeft'], l: L2('Rotate / move left', 'Sola döndür / git') }, 'lab.right': { scope: 'lab', def: ['ArrowRight'], l: L2('Rotate / move right', 'Sağa döndür / git') },
    'lab.up': { scope: 'lab', def: ['ArrowUp'], l: L2('Rotate / move up', 'Yukarı döndür / git') }, 'lab.down': { scope: 'lab', def: ['ArrowDown'], l: L2('Rotate / move down', 'Aşağı döndür / git') },
    'lab.step': { scope: 'lab', def: ['Space'], l: L2('Next step / fold', 'Sonraki adım / katla') }, 'lab.back': { scope: 'lab', def: ['Backspace'], l: L2('Previous step / unfold', 'Önceki adım / aç') },
    'lab.reset': { scope: 'lab', def: ['0'], l: L2('Reset view', 'Görünümü sıfırla') }, 'lab.undo': { scope: 'lab', def: ['Ctrl+Z'], l: L2('Undo', 'Geri al') }, 'lab.redo': { scope: 'lab', def: ['Ctrl+Y', 'Ctrl+Shift+Z'], l: L2('Redo', 'Yinele') },
    'lab.hint': { scope: 'lab', def: ['H'], l: L2('Hint', 'İpucu') }, 'lab.mode': { scope: 'lab', def: ['V'], l: L2('Switch view', 'Görünümü değiştir') },
  };
  K.SCOPES = { global: L2('Application', 'Uygulama'), nav: L2('Lists & tables', 'Listeler ve tablolar'), answer: L2('Sequential assessments', 'Sıralı testler'), navtest: L2('Navigable assessments', 'Gezinmeli testler'), game: L2('Games', 'Oyunlar'), flash: L2('Flashcards', 'Kartlar'), lab: L2('Laboratories', 'Laboratuvarlar') };
  // ---- profiles
  K.profile = () => LS('oa3.keys.profile', 'default');
  K.profiles = () => Object.assign({ default: {} }, LS('oa3.keys.profiles', {}));
  K.overrides = () => (K.profiles()[K.profile()] || {});
  K.setProfile = name => { SS('oa3.keys.profile', name); K._cache = null; };
  K.saveOverrides = ov => { const p = K.profiles(); p[K.profile()] = ov; SS('oa3.keys.profiles', p); K._cache = null; };
  K.bind = (id, combos) => { const ov = Object.assign({}, K.overrides()); ov[id] = combos; K.saveOverrides(ov); };
  K.resetCmd = id => { const ov = Object.assign({}, K.overrides()); delete ov[id]; K.saveOverrides(ov); };
  K.resetAll = () => K.saveOverrides({});
  K.newProfile = (name, copy) => { const p = K.profiles(); p[name] = copy ? Object.assign({}, K.overrides()) : {}; SS('oa3.keys.profiles', p); K.setProfile(name); };
  K.deleteProfile = name => { if (name === 'default') return; const p = K.profiles(); delete p[name]; SS('oa3.keys.profiles', p); if (K.profile() === name) K.setProfile('default'); };
  K.export = () => JSON.stringify({ oaKeys: 1, profile: K.profile(), bindings: K.overrides() }, null, 2);
  K.import = txt => { const o = JSON.parse(txt); if (!o || o.oaKeys !== 1 || typeof o.bindings !== 'object') throw new Error('not a Trader Math Assessments keyboard profile'); const ov = {}; Object.keys(o.bindings).forEach(id => { if (C[id] && Array.isArray(o.bindings[id]) && o.bindings[id].every(x => typeof x === 'string' && x.length < 40)) ov[id] = o.bindings[id]; }); K.newProfile(String(o.profile || 'imported').slice(0, 30) + (K.profiles()[o.profile] ? ' (2)' : ''), false); K.saveOverrides(ov); return Object.keys(ov).length; };
  // legacy (v2) single-key bindings migrate once
  (() => { const old = LS('oa2.keys', null); if (!old || LS('oa3.keys.migrated', false)) return; const map = { search: 'app.palette', start: 'app.start', fullscreen: 'app.fullscreen', ai: 'app.ai', theme: 'app.theme', view: 'app.view', match: 'game.match', nomatch: 'game.nomatch' }; const ov = {}; Object.keys(old).forEach(k => { if (map[k]) ov[map[k]] = [old[k]]; }); if (Object.keys(ov).length) { const p = K.profiles(); p.default = Object.assign({}, p.default || {}, ov); SS('oa3.keys.profiles', p); } SS('oa3.keys.migrated', true); })();
  K.combos = id => { const ov = K.overrides(); return (ov[id] || (C[id] ? C[id].def : [])).slice(); };
  K.label = id => C[id] ? G.L(C[id].l) : id;
  K.show = id => K.combos(id).map(K.pretty).join(' / ');
  K.pretty = c => c.replace('ArrowLeft', '←').replace('ArrowRight', '→').replace('ArrowUp', '↑').replace('ArrowDown', '↓').replace('Escape', 'Esc').replace('1..9', '1–9').replace('A..E', 'A–E');
  // ---- conflicts: same combo bound twice within one scope, or a scope combo shadowing a global one
  K.conflicts = () => { const out = []; const by = {}; Object.keys(C).forEach(id => K.combos(id).forEach(c => { const key = C[id].scope + '|' + norm(c); (by[key] = by[key] || []).push(id); }));
    Object.keys(by).forEach(k => { if (by[k].length > 1) { const [scope, combo] = k.split('|'); if (scope === 'answer' && by[k].every(x => /ans\.(submit|next)/.test(x))) return; if (scope === 'flash' && by[k].every(x => x === 'fc.show')) return; out.push({ scope, combo, ids: by[k] }); } });
    Object.keys(C).filter(id => C[id].scope !== 'global').forEach(id => K.combos(id).forEach(c => { Object.keys(C).filter(g => C[g].scope === 'global').forEach(g => { if (K.combos(g).some(x => norm(x) === norm(c))) out.push({ scope: C[id].scope + '>global', combo: c, ids: [id, g], shadow: true }); }); }));
    return out; };
  // ---- matching
  const TRMAP = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'ş': 'Ş', 'ğ': 'Ğ', 'ü': 'Ü', 'ö': 'Ö', 'ç': 'Ç' };
  const keyName = e => { let k = e.key; if (!k) return ''; if (k === ' ' || k === 'Spacebar') return 'Space';
    if (/^Numpad\d$/.test(e.code || '') && !/^\d$/.test(k)) k = e.code.slice(6); // NumLock off
    if (e.code === 'NumpadEnter') return 'Enter'; if (e.code === 'NumpadDecimal' && k !== '.' && k !== ',') k = '.';
    if (k.length === 1) { k = TRMAP[k] || k.toUpperCase(); } return k; };
  const codeName = e => { const c = e.code || ''; if (/^Key[A-Z]$/.test(c)) return c.slice(3); if (/^Digit\d$/.test(c)) return c.slice(5); if (c === 'Comma') return ','; if (c === 'Period') return '.'; return null; };
  function norm(c) { return c.split('+').map(x => x.trim()).map(x => x.length === 1 ? x.toUpperCase() : x).join('+'); }
  K.norm = norm;
  // returns match info: true, or for ranges ('1..9', 'A..E') the index
  K.matchCombo = (e, combo) => {
    const p = norm(combo).split('+'); let k = p.pop(); if (k === '' && combo.endsWith('+')) k = '+';
    const want = { Ctrl: p.includes('Ctrl'), Shift: p.includes('Shift'), Alt: p.includes('Alt') };
    const ctrl = !!(e.ctrlKey || e.metaKey);
    const kn = keyName(e);
    const shiftLoose = kn.length === 1 && !/[A-Z0-9]/.test(kn) && !want.Shift; // '*' etc. need Shift on many layouts
    if (ctrl !== want.Ctrl || e.altKey !== want.Alt || (!shiftLoose && e.shiftKey !== want.Shift)) return false;
    if (k === '1..9') { const d = /^[1-9]$/.test(kn) ? +kn : null; return d ? { idx: d - 1 } : false; }
    if (k === 'A..E') { const i = 'ABCDE'.indexOf(kn); return kn.length === 1 && i >= 0 ? { idx: i } : false; }
    if (kn === k) return true;
    if ((want.Ctrl || want.Alt) && codeName(e) === k) return true;
    return false;
  };
  K.match = (e, id) => { for (const c of K.combos(id)) { const m = K.matchCombo(e, c); if (m) return m; } return false; };
  K.comboOf = e => { if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(e.key)) return null; const p = []; if (e.ctrlKey || e.metaKey) p.push('Ctrl'); if (e.altKey) p.push('Alt'); const kn = keyName(e); if (e.shiftKey && !(kn.length === 1 && !/[A-Z0-9]/.test(kn))) p.push('Shift'); p.push((e.ctrlKey || e.altKey) && codeName(e) && kn.length === 1 && !/[A-Z0-9,.]/.test(kn) ? codeName(e) : kn); return p.join('+'); };
  const isText = el => { if (!el) return false; if (el.isContentEditable) return true; const tg = el.tagName; if (tg === 'TEXTAREA') return true; if (tg === 'SELECT') return true; if (tg === 'INPUT') return !/^(checkbox|radio|button|submit|range|color|file)$/i.test(el.type || 'text'); return false; };
  K.isText = isText;
  // ---- layers
  const stack = []; let seq = 0;
  // handlers: { cmdId: fn(e, match) -> false to pass through }, opts: { name, modal, prio }
  K.push = (name, handlers, opts = {}) => { const layer = { id: ++seq, name, handlers, modal: !!opts.modal, prio: opts.prio || 0, scope: opts.scope || name, text: opts.text || null, repeat: opts.repeat || [] }; stack.push(layer); stack.sort((a, b) => a.prio - b.prio || a.id - b.id); return () => K.pop(layer.id); };
  K.pop = id => { const i = stack.findIndex(l => l.id === id); if (i >= 0) stack.splice(i, 1); };
  K.popAll = name => { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].name === name) stack.splice(i, 1); };
  K.layers = () => stack.map(l => l.name);
  K.PRIO = { global: 0, page: 10, lab: 20, game: 30, test: 40, palette: 80, dialog: 90 };
  K.lastEvent = null;
  const dispatch = e => {
    if (e.isComposing || e.keyCode === 229) return; K.lastEvent = e;
    const inText = isText(document.activeElement) || isText(e.target);
    for (let i = stack.length - 1; i >= 0; i--) {
      const layer = stack[i];
      for (const id of Object.keys(layer.handlers)) {
        const cmd = C[id]; const m = K.match(e, id); if (!m) continue;
        if (inText) { const allow = (layer.text && layer.text.includes(id)) || (cmd && cmd.inText === true) || (cmd && cmd.inText === 'mod' && (e.altKey || e.ctrlKey)); if (!allow) continue; }
        if (e.repeat && !(layer.repeat && layer.repeat.includes(id))) { e.preventDefault(); return; } // held keys never repeat an action
        const r = layer.handlers[id](e, m); if (r === false) continue;
        e.preventDefault(); e.stopPropagation(); return;
      }
      if (layer.modal) return; // a modal layer (dialog / palette) swallows everything below it
    }
  };
  document.addEventListener('keydown', dispatch, true);
  // ---- help overlay (F1): lists the active bindings for every layer currently on the stack
  K.helpHTML = () => { const T = G.LANG && G.LANG.ui === 'tr'; const scopes = new Set(['global']); stack.forEach(l => scopes.add(l.scope)); const ord = ['answer', 'navtest', 'game', 'lab', 'flash', 'nav', 'global'];
    return ord.filter(s => scopes.has(s)).map(s => `<h3>${G.L(K.SCOPES[s])}</h3><table class="mini keyref">${Object.keys(C).filter(id => C[id].scope === s).map(id => `<tr><td>${K.label(id)}</td><td class="r">${K.combos(id).map(c => `<kbd>${K.pretty(c)}</kbd>`).join(' ')}</td></tr>`).join('')}</table>`).join('') + `<p class="muted">${T ? 'Tüm kısayollar Ayarlar › Klavye bölümünden değiştirilebilir.' : 'Every shortcut can be changed in Settings › Keyboard.'}</p>`; };
})(window);
