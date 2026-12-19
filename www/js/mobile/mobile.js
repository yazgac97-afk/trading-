/* ===== Android shell (Capacitor) — loaded last; does nothing outside the Android app
   Back button / back gesture, one step at a time, always to the previous menu:
     1. an open dialog, command palette, context menu, AI panel or the mobile menu closes
     2. inside a test, Back asks the test's own "quit?" question (Escape) — answers are never lost silently
     3. an in-page menu (lobby tabs, laboratory steps, flashcard tabs, any tab strip) returns to the tab shown before
     4. otherwise the previous screen; screens that would restart a finished test (#/run/…) are skipped
     5. on the start screen: "press Back again to exit" — a second Back within 2 s closes the app
   File exports (backups, CSV, flashcards, settings) are written to Documents/TraderMath and offered to the share sheet.
   <html class="android"> lets CSS use larger touch targets; the layout follows the screen width (Z Fold outer/inner). ===== */
(function (G) {
  'use strict';
  const C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  document.documentElement.classList.add('android', 'native-app');
  const P = C.Plugins || {}; const TR = () => G.LANG && G.LANG.ui === 'tr';
  const MB = G.MOBILE = {};

  // ---------------------------------------------------------------- screen history (our own, so tests are never re-entered)
  const HOME = ['', '#', '#/', '#/t/dash', '#/classic'];
  const isRun = h => /^#\/(run|practice)\//.test(h);   // these routes start a session
  MB.stack = [location.hash || '#/t/dash']; let goingBack = false;
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#/';
    if (goingBack) { goingBack = false; return; }
    if (MB.stack[MB.stack.length - 1] !== h) MB.stack.push(h);
    if (MB.stack.length > 200) MB.stack.splice(0, MB.stack.length - 200);
  });
  const backScreen = () => {
    const cur = location.hash || '#/';
    while (MB.stack.length && (MB.stack[MB.stack.length - 1] === cur)) MB.stack.pop();
    while (MB.stack.length && isRun(MB.stack[MB.stack.length - 1])) MB.stack.pop();   // never back into a test
    let prev = MB.stack[MB.stack.length - 1];
    if (!prev) { prev = HOME.includes(cur) ? null : '#/t/dash'; if (prev) MB.stack.push(prev); }
    if (!prev) return false;
    goingBack = true; location.hash = prev; return true;
  };

  // ---------------------------------------------------------------- in-page menus (tabs, steps)
  // A click on a tab of a tab strip records which tab was active before; Back clicks that tab again.
  const TAB = '.tabs3 > button, .tabs3 > a, .steps3 > button, .seg.tabs > button, [data-pt], [data-ft], [role="tab"]';
  MB.sub = []; let replaying = false;
  const sig = el => { for (const a of ['data-tab', 'data-pt', 'data-ft']) if (el.hasAttribute(a)) return `[${a}="${CSS.escape(el.getAttribute(a))}"]`;
    const par = el.parentElement; if (!par) return null; const i = [...par.children].indexOf(el); const pc = par.classList.contains('tabs3') ? '.tabs3' : par.classList.contains('steps3') ? '.steps3' : par.classList.contains('tabs') ? '.seg.tabs' : null; return pc ? `${pc} > :nth-child(${i + 1})` : null; };
  document.addEventListener('click', e => {
    if (replaying) return; const el = e.target.closest && e.target.closest(TAB); if (!el || el.classList.contains('on') || el.getAttribute('aria-selected') === 'true') return;
    const strip = el.parentElement; if (!strip) return; const cur = [...strip.children].find(x => x.classList.contains('on') || x.getAttribute('aria-selected') === 'true'); if (!cur) return;
    const s = sig(cur); if (s) MB.sub.push({ hash: location.hash, sel: s });
    if (MB.sub.length > 100) MB.sub.shift();
  }, true);
  const backTab = () => {
    while (MB.sub.length) { const top = MB.sub.pop(); if (top.hash !== location.hash) continue; const el = document.querySelector(top.sel); if (!el) continue; replaying = true; try { el.click(); } finally { replaying = false; } return true; }
    return false;
  };
  window.addEventListener('hashchange', () => { MB.sub = MB.sub.filter(x => x.hash === location.hash || MB.stack.includes(x.hash)); });

  // ---------------------------------------------------------------- overlays
  const esc = () => { const ev = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }); (document.activeElement || document.body).dispatchEvent(ev); };
  const closeOverlay = () => {
    if (document.querySelector('.modal, .pal-ov, .ctx, .cmd-res, .help-ov')) { esc(); return true; }
    const dock = document.querySelector('.aidock'); if (dock && !dock.hidden && G.AI && G.AI.close) { G.AI.close(); return true; }
    const term = document.querySelector('.term.mnav-open'); if (term) { term.classList.remove('mnav-open'); return true; }
    const fs = document.fullscreenElement; if (fs) { document.exitFullscreen(); return true; }
    return false;
  };

  // ---------------------------------------------------------------- exit confirmation
  let exitArmed = 0;
  const toast = msg => { let t = document.getElementById('mbToast'); if (!t) { t = document.createElement('div'); t.id = 'mbToast'; t.className = 'mb-toast'; document.body.appendChild(t); } t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1900); };
  MB.toast = toast;

  MB.back = () => {
    if (closeOverlay()) return 'overlay';
    if (G.ENG && G.ENG.running) { const c = document.getElementById('closeT'); if (c) c.click(); else esc(); return 'test'; }   // the test's own “quit?” question
    if (backTab()) return 'tab';
    if (backScreen()) return 'screen';
    const now = Date.now(); if (now - exitArmed < 2000) { if (P.App && P.App.exitApp) P.App.exitApp(); return 'exit'; }
    exitArmed = now; toast(TR() ? 'Çıkmak için tekrar geri' : 'Press Back again to exit'); return 'armed';
  };
  if (P.App && P.App.addListener) P.App.addListener('backButton', () => MB.back());

  // ---------------------------------------------------------------- AI coach with your own key (same interface as the Windows app)
  // The key is encrypted with AES-GCM under a non-extractable WebCrypto key kept in this app's private IndexedDB;
  // the page can use it but cannot read the raw key back out. Requests go straight to the provider you chose, only when you start them.
  const PROV = { anthropic: 'https://api.anthropic.com', openai: 'https://api.openai.com/v1' };
  const base = (p, u) => String(u || PROV[p] || '').replace(/\/+$/, '');
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('oa-secure', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const kv = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('kv', mode); const st = tx.objectStore('kv'); const r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); }); };
  const master = async () => { let k = await kv('readonly', st => st.get('master')); if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await kv('readwrite', st => st.put(k, 'master')); } return k; };
  const getKey = async p => { const rec = await kv('readonly', st => st.get('key:' + p)); if (!rec) return null; try { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv }, await master(), rec.ct); return new TextDecoder().decode(pt); } catch (e) { return null; } };
  const scrub = (m, key) => String(m || '').split(key || '\u0000').join('•••');
  // streamed chat (Server-Sent Events) for Anthropic Messages and OpenAI-compatible Chat Completions
  const STREAMS = new Map();
  const oaiBody = (o, field, stream) => { const b = { model: o.model, messages: [{ role: 'system', content: o.system }].concat(o.messages) }; b[field] = o.maxTokens || 4096; if (stream) b.stream = true; return b; };
  const streamChat = async (o, key, onText, browser) => {
    const p = o.provider, isA = p === 'anthropic'; const ctl = new AbortController(); if (o.reqId) STREAMS.set(o.reqId, ctl);
    let text = '', err = null, stop = null;
    try {
      const url = base(p, o.baseUrl) + (isA ? '/v1/messages' : '/chat/completions');
      const headers = isA ? Object.assign({ 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, browser ? { 'anthropic-dangerous-direct-browser-access': 'true' } : {}) : { Authorization: 'Bearer ' + key, 'content-type': 'application/json' };
      const go = field => fetch(url, { method: 'POST', headers, signal: ctl.signal, body: JSON.stringify(isA ? { model: o.model, max_tokens: o.maxTokens || 4096, system: o.system, messages: o.messages, stream: true } : oaiBody(o, field, true)) });
      let r = await go(/api\.openai\.com/.test(url) ? 'max_completion_tokens' : 'max_tokens');
      if (!r.ok && !isA && r.status === 400) { let m = ''; try { m = JSON.stringify(await r.clone().json()); } catch (e) { } if (/max_(completion_)?tokens/.test(m)) r = await go(/max_completion_tokens/.test(m) && !/Unsupported parameter: 'max_tokens'/.test(m) ? 'max_tokens' : 'max_completion_tokens'); }
      if (!r.ok) { let j = {}; try { j = await r.json(); } catch (e) { } return { error: scrub((j.error && j.error.message) || ('HTTP ' + r.status), key) }; }
      const line = l => { if (!l.startsWith('data:')) return; const d = l.slice(5).trim(); if (!d || d === '[DONE]') return; let j; try { j = JSON.parse(d); } catch (e) { return; }
        if (isA) { if (j.type === 'content_block_delta' && j.delta && j.delta.type === 'text_delta') text += j.delta.text; else if (j.type === 'message_delta' && j.delta) stop = j.delta.stop_reason; else if (j.type === 'error') err = (j.error && j.error.message) || 'stream error'; }
        else { if (j.error) err = j.error.message || 'stream error'; const c = j.choices && j.choices[0]; if (c && c.delta && typeof c.delta.content === 'string') text += c.delta.content; if (c && c.finish_reason) stop = c.finish_reason; } };
      if (!r.body || !r.body.getReader) { const raw = await r.text(); raw.split('\n').forEach(l => line(l.trim())); }
      else { const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
        for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); const n0 = text.length; let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i).replace(/\r$/, '')); buf = buf.slice(i + 1); } if (text.length !== n0) onText(text); if (err) break; }
        if (buf.trim()) line(buf.trim()); }
      if (err && !text) return { error: scrub(err, key) };
      return { text, truncated: stop === 'max_tokens' || stop === 'length' };
    } catch (e) { if (e && e.name === 'AbortError') return { aborted: true, text }; return text ? { text } : { error: scrub(e && e.message, key) }; }
    finally { if (o.reqId) STREAMS.delete(o.reqId); }
  };
  G.AIWEB = {
    isAndroid: true,
    keyStatus: async p => !!(await kv('readonly', st => st.get('key:' + p))),
    setKey: async (p, v) => { if (!PROV[p]) return { ok: false, error: 'unknown provider' }; const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await master(), new TextEncoder().encode(String(v))); await kv('readwrite', st => st.put({ iv, ct }, 'key:' + p)); return { ok: true }; },
    clearKey: async p => { await kv('readwrite', st => st.delete('key:' + p)); return { ok: true }; },
    listModels: async (p, u) => { const key = await getKey(p); if (!key) return { error: TR() ? 'Kayıtlı API anahtarı yok' : 'No API key stored' };
      try { const r = p === 'anthropic' ? await fetch(base(p, u) + '/v1/models?limit=100', { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } }) : await fetch(base(p, u) + '/models', { headers: { Authorization: 'Bearer ' + key } });
        const j = await r.json(); if (!r.ok) return { error: scrub((j.error && j.error.message) || r.status, key) }; return { models: (j.data || []).map(m => m.id).filter(Boolean) }; } catch (e) { return { error: scrub(e.message, key) + (TR() ? ' — internet bağlantısını kontrol et' : ' — check the internet connection') }; } },
    chatStream: async (o, cb) => { const key = await getKey(o.provider); if (!key) return { error: TR() ? 'Kayıtlı API anahtarı yok' : 'No API key stored' }; return streamChat(o, key, cb, true); },
    abort: id => { const c = STREAMS.get(id); if (c) c.abort(); return true; },
    chat: async o => { const p = o.provider; const key = await getKey(p); if (!key) return { error: TR() ? 'Kayıtlı API anahtarı yok' : 'No API key stored' };
      try { let r, j;
        if (p === 'anthropic') { r = await fetch(base(p, o.baseUrl) + '/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'content-type': 'application/json' }, body: JSON.stringify({ model: o.model, max_tokens: o.maxTokens || 1500, system: o.system, messages: o.messages }) }); j = await r.json(); if (!r.ok) return { error: scrub((j.error && j.error.message) || r.status, key) }; return { text: (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('') }; }
        r = await fetch(base(p, o.baseUrl) + '/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ model: o.model, max_tokens: o.maxTokens || 1500, messages: [{ role: 'system', content: o.system }].concat(o.messages) }) }); j = await r.json(); if (!r.ok) return { error: scrub((j.error && j.error.message) || r.status, key) }; return { text: j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : '' };
      } catch (e) { return { error: scrub(e.message, key) }; } }
  };
  if (G.AI && G.AI.cfg && !localStorage.getItem('oa2.ai')) G.AI.setCfg({ provider: 'off' });
  if (G.AI && G.AI.ensureFab) try { G.AI.ensureFab(); } catch (e) { }

  // ---------------------------------------------------------------- file export through the Filesystem + Share plugins
  const FS = P.Filesystem, SH = P.Share;
  if (G.UI && G.UI.download && FS) {
    const orig = G.UI.download;
    G.UI.download = async (name, text) => {
      try {
        const safe = String(name || 'export.txt').replace(/[^\w.\- ]+/g, '_');
        const r = await FS.writeFile({ path: 'TraderMath/' + safe, data: String(text), directory: 'DOCUMENTS', encoding: 'utf8', recursive: true });
        if (SH && SH.share) { try { await SH.share({ title: safe, url: r.uri, dialogTitle: safe }); } catch (e) { /* share sheet dismissed */ } }
        toast((TR() ? 'Kaydedildi: Belgeler/TraderMath/' : 'Saved: Documents/TraderMath/') + safe);
        return true;
      } catch (e) { return orig(name, text); }
    };
  }
  const css = document.createElement('style');
  css.textContent = '.mb-toast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%) translateY(20px);background:rgba(30,26,24,.92);color:#fff;padding:9px 16px;border-radius:999px;font:500 13px/1.2 var(--font,system-ui);opacity:0;pointer-events:none;transition:opacity .18s,transform .18s;z-index:9999}.mb-toast.on{opacity:1;transform:translateX(-50%) translateY(0)}';
  document.head.appendChild(css);
})(window);
