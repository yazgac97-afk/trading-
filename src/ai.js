// AI Coach + AI Interviewer (optional, off by default). Uses the user's own Anthropic API key.
// Key storage: Electron safeStorage (window.spreadDeskSecure) on Windows, Android Keystore (SecureKey plugin) on Android, otherwise local storage on this device.
import { S, L, h, clear, store, btn, seg, history } from './core.js';
import { mathifyAI } from './tex.js';

const API = 'https://api.anthropic.com/v1';
let open = false, mode = 'coach', busy = false, showSet = false, maxed = false; let pendingImg = null; let ctxFn = () => ({});
const threads = {}; // key: mode|gameId -> messages
export function setAiContext(fn) { ctxFn = fn; }
// Android app: the SecureKey plugin encrypts the key with an Android Keystore AES key (see android/…/SecureKeyPlugin.java)
const capSec = () => { const P = window.Capacitor?.Plugins?.SecureKey; return P ? { get: async () => (await P.get()).value || '', set: (v) => P.set({ value: v || '' }) } : null; };
const sec = () => window.spreadDeskSecure || capSec();
async function getKey() { if (sec()) { try { return (await sec().get()) || ''; } catch { return ''; } } return store.get('ai.key', ''); }
async function setKey(v) { if (sec()) { try { await sec().set(v); store.set('ai.key', ''); return; } catch {} } store.set('ai.key', v); }
const enabled = () => store.get('ai.enabled', false) && !store.get('offline', false);
const fetcher = (...a) => (window.__aiFetch || fetch)(...a); // tests inject a mock here
const thread = () => { const c = ctxFn(); const k = mode + '|' + (c.gameId || 'general'); return (threads[k] = threads[k] || []); };
const DEPTH = { short: [400, 'Answer in at most 4 sentences.'], medium: [900, 'Answer concisely with the key steps.'], long: [1800, 'Answer thoroughly with full derivations and examples.'], xlong: [3500, 'Answer exhaustively: teach from first principles, derive every formula, give several worked examples and practice questions with solutions.'], expert: [3000, 'Answer at expert quant-desk level: rigorous derivations, edge cases, alternative methods.'] };
const ITYPES = [['mixed', 'Mixed Quant Trading', 'Karışık Quant Trading'], ['math', 'Mental Math', 'Zihinden Matematik'], ['prob', 'Probability', 'Olasılık'], ['mm', 'Market Making', 'Piyasa Yapıcılık'], ['opt', 'Options', 'Opsiyonlar'], ['fut', 'Futures', 'Vadeliler'], ['etf', 'ETF Trading', 'ETF Trading'], ['fermi', 'Fermi Estimation', 'Fermi Tahmini'], ['gt', 'Game Theory', 'Oyun Teorisi'], ['logic', 'Logic', 'Mantık']];
const ILEVELS = [['intern', 'Intern', 'Stajyer'], ['grad', 'Graduate', 'Yeni mezun'], ['junior', 'Junior Trader', 'Junior Trader'], ['exp', 'Experienced Trader', 'Deneyimli Trader'], ['senior', 'Senior Trader', 'Kıdemli Trader'], ['expert', 'Expert', 'Uzman']];

function systemPrompt() {
  const c = ctxFn(); const al = store.get('ai.lang', 'auto'); const lang = (al === 'auto' ? S.lang : al) === 'tr' ? 'Turkish (trading terms may stay in English)' : 'English';
  const strict = c.page === 'playing' && (c.exam || store.get('ai.strict', true)); if (c.exam) c.screen = '';
  const mist = store.get('mistakes', []).filter((m) => !c.gameId || m.g === c.gameId).slice(-12).map((m) => `Q: ${m.q} | correct: ${m.a} | his answer: ${m.y}`).join('\n');
  const ctx = `CONTEXT (shared by the user's own action)\nPAGE: ${c.page}\nGAME: ${c.game || '-'} (${c.module || '-'}) DIFFICULTY: ${c.diff || '-'}\nRULES:\n${(c.rules || '').slice(0, 5000)}\nSCREEN TEXT:\n${(c.screen || '').slice(0, 2500)}\nRECENT SCORES: ${c.scores || '-'}\nRECENT MISTAKES:\n${mist || '-'}`;
  const depth = DEPTH[store.get('ai.depth', 'medium')][1];
  if (mode === 'interview') { const t = ITYPES.find((x) => x[0] === store.get('ai.itype', 'mixed')), lv = ILEVELS.find((x) => x[0] === store.get('ai.ilevel', 'junior'));
    return `You run a SIMULATED quantitative trading interview (label it as simulated; use original questions, never real firms' proprietary questions). Type: ${t[1]}. Candidate level: ${lv[1]}. Language: ${lang}.
Protocol: ask exactly ONE question at a time and wait. Challenge assumptions, ask follow-ups, demand numerical justification, sometimes change the information mid-question, add time pressure, flag inconsistencies, adapt difficulty to performance. After every answer: verdict, the correct answer with the shortest clean reasoning, and a score out of 10 split into accuracy /4, reasoning speed /2, communication /2, risk awareness /2. When the candidate writes "bitir" or "end": produce a report with transparent criteria, final score /100, strengths, weaknesses, questions to retry, and which Trader Math Games games to drill. Use LaTeX ($...$) for formulas.\n\n${ctx}`; }
  return `You are the AI Coach inside Eray's private trading-interview training app "Trader Math Games". Language: ${lang}. ${depth} Use LaTeX ($...$) for formulas. Never contradict the app's rules below.${c.exam ? '\nEXAM SIMULATION IN PROGRESS: give no hints, no methods and no answers about any question of this session until it ends; only answer questions about the app itself or say you can review everything afterwards.' : ''}${strict ? '\nSTRICT ASSESSMENT MODE IS ON: a scored game is in progress. Do NOT reveal the answer, the fair value, the hidden values or the optimal action for the CURRENT question on screen. You may explain rules and general method only. After the session ends you may analyse everything.' : ''}\n\n${ctx}`;
}
function errMsg(status, body) {
  if (status === 401 || status === 403) return L('Authentication failed: check your API key in ⚙.', 'Kimlik doğrulama başarısız: ⚙ bölümündeki API anahtarını kontrol et.');
  if (status === 404) return L('Model not available: load the model list again in ⚙ and pick another.', 'Model kullanılamıyor: ⚙ bölümünde model listesini yeniden yükle ve başka birini seç.');
  if (status === 429) return L('Rate limit reached: wait a little and try again.', 'Kullanım sınırına ulaşıldı: biraz bekleyip tekrar dene.');
  if (status === 529 || status >= 500) return L('The AI service is temporarily unavailable. Try again shortly.', 'AI servisi geçici olarak kullanılamıyor. Biraz sonra tekrar dene.');
  return (body && body.error && body.error.message) || L('Request failed.', 'İstek başarısız.');
}
async function call(path, opt, ms = 60000) { const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms); try { return await fetcher(API + path, { ...opt, signal: ac.signal }); } finally { clearTimeout(t); } }
const headers = (key) => ({ 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' });
export async function loadModels() {
  const key = await getKey(); if (!key) throw new Error(L('No API key.', 'API anahtarı yok.'));
  const r = await call('/models?limit=50', { method: 'GET', headers: headers(key) }, 20000); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(errMsg(r.status, j));
  const list = (j.data || []).map((m) => [m.id, m.display_name || m.id]); store.set('ai.models', list); if (list[0] && !list.some((x) => x[0] === store.get('ai.model', ''))) store.set('ai.model', list[0][0]); return list;
}
// messages for the API: only user/assistant turns that belong together; consecutive turns of the same role are merged
// (a failed request leaves a user turn without an answer, which used to make every later request fail)
function apiMessages(th) {
  const out = [];
  for (const m of th.filter((x) => !x.err && !x.pending).slice(-30)) {
    const blocks = typeof m.content === 'string' ? [{ type: 'text', text: m.content || '…' }] : m.content;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content = last.content.concat(blocks); else out.push({ role: m.role, content: blocks.slice() });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}
async function send(text) {
  const th = thread(); const push = (m) => { th.push(m); draw(); };
  if (busy) return;
  if (!enabled()) { showSet = true; return push({ role: 'assistant', content: store.get('offline', false) ? L('Offline mode is on (Settings → AI coach): AI requests are blocked.', 'Çevrimdışı mod açık (Ayarlar → AI koç): AI istekleri engelli.') : L('AI is off. Switch "AI features" to On below, add your API key and save.', 'AI kapalı. Aşağıda "AI özellikleri"ni Açık yap, API anahtarını ekle ve kaydet.'), err: true }); }
  const key = await getKey(); if (!key) { showSet = true; return push({ role: 'assistant', content: L('Add your Anthropic API key below and press Save.', 'Aşağıya Anthropic API anahtarını ekle ve Kaydet\'e bas.'), err: true }); }
  let model = store.get('ai.model', '');
  if (!model) { try { await loadModels(); model = store.get('ai.model', ''); } catch (e) { showSet = true; return push({ role: 'assistant', content: '⚠ ' + e.message, err: true }); } }
  if (!model) { showSet = true; return push({ role: 'assistant', content: L('No model available for this key.', 'Bu anahtar için kullanılabilir model yok.'), err: true }); }
  const content = []; if (pendingImg) content.push({ type: 'image', source: { type: 'base64', media_type: pendingImg.type, data: pendingImg.data } }); content.push({ type: 'text', text: text || L('Explain this screen.', 'Bu ekranı açıkla.') });
  th.push({ role: 'user', content, img: pendingImg && pendingImg.url }); pendingImg = null; busy = true;
  const ans = { role: 'assistant', content: '', pending: true }; th.push(ans); draft = ''; if (inpRef) inpRef.value = ''; refreshMsgs(true);
  let lastDraw = 0; const upd = () => { const now = Date.now(); if (now - lastDraw > 80) { lastDraw = now; refreshMsgs(); } };
  try {
    const body = { model, max_tokens: DEPTH[store.get('ai.depth', 'medium')][0], system: systemPrompt(), messages: apiMessages(th), stream: true };
    const r = await call('/messages', { method: 'POST', headers: headers(key), body: JSON.stringify(body) }, 180000);
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(errMsg(r.status, j)); }
    const ct = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
    if (ct.includes('event-stream') && r.body && r.body.getReader) {
      const rd = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
      for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith('data:')) continue;
          let ev; try { ev = JSON.parse(line.slice(5)); } catch { continue; }
          if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') { ans.content += ev.delta.text; upd(); }
          else if (ev.type === 'error') throw new Error(ev.error?.message || L('The AI service returned an error.', 'AI servisi hata döndürdü.')); } }
    } else { const j = await r.json().catch(() => ({})); ans.content = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n'); }
    if (!ans.content) ans.content = '…'; delete ans.pending;
  } catch (e) { const i = th.indexOf(ans); if (i >= 0 && !ans.content) th.splice(i, 1); else delete ans.pending;
    th.push({ role: 'assistant', content: '⚠ ' + (e.name === 'AbortError' ? L('Timed out: no answer within 3 minutes.', 'Zaman aşımı: 3 dakika içinde cevap gelmedi.') : /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? L('Connection failed: check your internet connection.', 'Bağlantı başarısız: internet bağlantını kontrol et.') : e.message), err: true }); }
  busy = false; refreshMsgs();
}
function md(t) { const esc = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); return mathifyAI(esc).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/^#+ (.*)$/gm, '<b>$1</b>').replace(/\n/g, '<br>'); }

let root, fab;
// v1.7.2: chat state kept between redraws so typing is never lost (streaming no longer rebuilds the input box)
let draft = '', msgsRef = null, inpRef = null, optsOpen = false;
const isPhone = () => window.matchMedia('(max-width: 760px)').matches;
function fitViewport() {
  if (!root) return; const vv = window.visualViewport;
  const hgt = vv ? vv.height : window.innerHeight, top = vv ? vv.offsetTop : 0;
  root.style.setProperty('--vvh', Math.round(hgt) + 'px'); root.style.setProperty('--vvt', Math.round(top) + 'px');
}
const nearBottom = (el) => el.scrollHeight - el.scrollTop - el.clientHeight < 90;
function renderMsgs(el, th, force) {
  const stick = force || nearBottom(el); const keep = el.scrollTop; clear(el);
  if (!th.length) el.appendChild(h('div.note', { style: { padding: '8px' } }, mode === 'coach' ? L('Ask about the open game, paste (Ctrl+V) or attach a screenshot, or use a quick action. Context is sent only when you send a message.', 'Açık oyunu sor, ekran görüntüsü yapıştır (Ctrl+V) ya da ekle, veya hızlı bir eylem seç. Bağlam sadece mesaj gönderdiğinde iletilir.') : L('Pick a type and level, then Start interview. Answer in the box; "end" for the report.', 'Tür ve seviye seç, sonra Mülakatı başlat. Kutuya cevap yaz; rapor için "bitir".')));
  for (const m of th) { if (m.pending && !m.content) continue; const b = h('div.ai-msg.' + m.role + (m.err ? '.err' : '')); if (m.img) b.appendChild(h('img', { src: m.img, style: { maxWidth: '100%', marginBottom: '4px' } })); const t = typeof m.content === 'string' ? m.content : m.content.filter((x) => x.type === 'text').map((x) => x.text).join('\n'); b.appendChild(h('div', { html: md(t) })); el.appendChild(b); }
  if (busy && !th.some((m) => m.pending && m.content)) el.appendChild(h('div.ai-msg.assistant.dimc', L('Thinking…', 'Düşünüyor…')));
  if (stick) el.scrollTop = el.scrollHeight; else el.scrollTop = keep;
}
function refreshMsgs(force) { if (!open || !msgsRef || !msgsRef.isConnected) return draw(); renderMsgs(msgsRef, thread(), force); const sb = root.querySelector('.ai-send'); if (sb) sb.disabled = busy; }
export function mountAi() {
  fab = h('button.ai-fab', { title: 'AI', onclick: () => { open = !open; draw(); } }, 'AI'); root = h('div.ai-panel'); document.body.append(fab, root);
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', () => { fitViewport(); if (msgsRef && open) msgsRef.scrollTop = msgsRef.scrollHeight; }); window.visualViewport.addEventListener('scroll', fitViewport); } addEventListener('resize', fitViewport); fitViewport();
  document.addEventListener('paste', (e) => { if (!open) return; const it = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/')); if (it) { readImg(it.getAsFile()); e.preventDefault(); } });
  draw();
}
export const aiOpen = () => !!open;
export function closeAi() { open = false; draw(); }
export function openAi(m) { mode = m === 'interview' ? 'interview' : 'coach'; open = true; draw(); }
export function askAi(text) { mode = 'coach'; open = true; draw(); send(text); }
function readImg(file) { const fr = new FileReader(); fr.onload = () => { const url = fr.result; pendingImg = { url, type: file.type || 'image/png', data: url.split(',')[1] }; draw(); }; fr.readAsDataURL(file); }
const QUICK = [['Explain this', 'Bunu açıkla'], ['Explain more simply', 'Daha basit anlat'], ['Show the mathematics', 'Matematiğini göster'], ['Show the mental shortcut', 'Zihinsel kısayolu göster'], ['Why was I wrong?', 'Neden yanlış yaptım?'], ['What should I have done?', 'Ne yapmalıydım?'], ['Give me a similar question', 'Benzer bir soru ver'], ['Test me again', 'Beni tekrar test et'], ['Analyze my performance', 'Performansımı analiz et'], ["Create today's training plan", 'Bugünün antrenman planını oluştur']];
function draw() {
  if (!root) return; fab.style.display = open ? 'none' : ''; root.classList.toggle('on', open); root.style.width = maxed ? '100vw' : store.get('ai.w', 440) + 'px'; root.classList.toggle('phone', isPhone()); fitViewport(); root.style.left = store.get('ai.dock', 'right') === 'left' ? '0' : 'auto'; root.style.right = store.get('ai.dock', 'right') === 'left' ? 'auto' : '0'; const hadFocus = inpRef && document.activeElement === inpRef; clear(root); msgsRef = null; if (!open) { inpRef = null; return; }
  const c = ctxFn(); const th = thread();
  const handle = h('div', { style: { position: 'absolute', top: 0, bottom: 0, [store.get('ai.dock', 'right') === 'left' ? 'right' : 'left']: 0, width: '5px', cursor: 'col-resize', zIndex: 2 } });
  handle.onpointerdown = (e) => { e.preventDefault(); const x0 = e.clientX, w0 = store.get('ai.w', 440); const left = store.get('ai.dock', 'right') === 'left'; const mv = (ev) => { const w = Math.max(300, Math.min(window.innerWidth, w0 + (left ? ev.clientX - x0 : x0 - ev.clientX))); root.style.width = w + 'px'; store.set('ai.w', w); }; const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); };
  root.appendChild(handle);
  root.appendChild(h('div.ai-head', h('b', 'AI'), seg([{ v: 'coach', l: ['Coach', 'Koç'] }, { v: 'interview', l: ['Interviewer', 'Mülakatçı'] }], mode, (v) => { mode = v; draw(); }), h('span.sp'),
    h('button.tbtn.ai-opt-t', { title: L('Quick actions & options', 'Hızlı eylemler & seçenekler'), onclick: () => { optsOpen = !optsOpen; draw(); } }, optsOpen ? '▴' : '⚡'),
    h('button.tbtn.ai-wide', { title: L('Dock left/right', 'Sola/sağa yerleştir'), onclick: () => { store.set('ai.dock', store.get('ai.dock', 'right') === 'left' ? 'right' : 'left'); draw(); } }, '⇄'),
    h('button.tbtn.ai-wide', { title: L('Expand', 'Genişlet'), onclick: () => { maxed = !maxed; draw(); } }, maxed ? '❐' : '□'), h('button.tbtn', { onclick: () => { showSet = !showSet; draw(); } }, '⚙'),
    h('button.tbtn', { title: L('New conversation', 'Yeni sohbet'), onclick: () => { th.length = 0; draw(); } }, '⟲'), h('button.tbtn.ai-close', { title: L('Close', 'Kapat'), 'aria-label': L('Close', 'Kapat'), onclick: () => { open = false; draw(); } }, isPhone() ? '✕' : '—')));
  root.appendChild(h('div.note.ai-ctx', { style: { padding: '3px 10px', borderBottom: '1px solid var(--bd)' } }, (c.game ? c.game + ' · ' : L('General · ', 'Genel · ')) + (mode === 'coach' ? L('separate conversation per game', 'her oyun için ayrı sohbet') : L('simulated interview', 'simüle mülakat')) + (c.page === 'playing' && store.get('ai.strict', true) ? ' · ' + L('strict mode: no live answers', 'sıkı mod: canlı cevap yok') : '')));
  if (showSet || !enabled()) root.appendChild(settingsBox());
  if (mode === 'interview') root.appendChild(h('div.ai-bar' + (optsOpen ? '.open' : ''), { style: { padding: '6px 8px', display: 'flex', gap: '6px', flexWrap: 'wrap', borderBottom: '1px solid var(--bd)' } },
    h('select.inp', { onchange: (e) => store.set('ai.itype', e.target.value) }, ITYPES.map(([v, en, tr]) => h('option', { value: v, selected: store.get('ai.itype', 'mixed') === v }, L(en, tr)))),
    h('select.inp', { onchange: (e) => store.set('ai.ilevel', e.target.value) }, ILEVELS.map(([v, en, tr]) => h('option', { value: v, selected: store.get('ai.ilevel', 'junior') === v }, L(en, tr)))),
    btn(L('Start interview', 'Mülakatı başlat'), () => send(L('Start the interview.', 'Mülakatı başlat.')), 'sm pri'), btn(L('End & report', 'Bitir & rapor'), () => send(L('end', 'bitir')), 'sm')));
  else root.appendChild(h('div.ai-bar' + (optsOpen ? '.open' : ''), { style: { padding: '6px 8px', display: 'flex', gap: '4px', flexWrap: 'wrap', borderBottom: '1px solid var(--bd)' } }, h('span.dimc', { style: { fontSize: '11px' } }, L('Depth', 'Derinlik')), seg([{ v: 'short', l: ['Short', 'Kısa'] }, { v: 'medium', l: ['Medium', 'Orta'] }, { v: 'long', l: ['Long', 'Uzun'] }, { v: 'xlong', l: ['Extra long', 'Çok uzun'] }, { v: 'expert', l: ['Expert', 'Uzman'] }], store.get('ai.depth', 'medium'), (v) => store.set('ai.depth', v)), h('span.dimc', { style: { fontSize: '11px', marginLeft: '6px' } }, L('Language', 'Dil')), seg([{ v: 'auto', l: ['App', 'Uygulama'] }, { v: 'tr', l: ['TR', 'TR'] }, { v: 'en', l: ['EN', 'EN'] }], store.get('ai.lang', 'auto'), (v) => store.set('ai.lang', v)),
    ...QUICK.map(([en, tr]) => h('button.chip', { style: { cursor: 'pointer' }, onclick: () => { if (isPhone()) optsOpen = false; send(L(en, tr)); } }, L(en, tr)))));
  const msgsEl = h('div.ai-msgs'); msgsRef = msgsEl;
  root.appendChild(msgsEl); renderMsgs(msgsEl, th, true); setTimeout(() => (msgsEl.scrollTop = msgsEl.scrollHeight), 0);
  const file = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: (e) => e.target.files[0] && readImg(e.target.files[0]) });
  const grow = (el) => { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight + 2, Math.round((window.visualViewport ? window.visualViewport.height : innerHeight) * 0.35)) + 'px'; };
  const inp = h('textarea.inp.ai-ta', { rows: 1, enterkeyhint: 'send', oninput: (e) => { draft = e.target.value; grow(e.target); }, onfocus: () => { root.classList.add('typing'); setTimeout(() => { fitViewport(); msgsEl.scrollTop = msgsEl.scrollHeight; }, 300); }, onblur: () => setTimeout(() => root && root.classList.remove('typing'), 150), placeholder: mode === 'coach' ? L('Ask the coach…', 'Koça sor…') : L('Your answer…', 'Cevabın…'), style: { flex: 1, resize: 'none', fontFamily: 'var(--sans)' }, onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey && !isPhone()) { e.preventDefault(); go(); } } });
  const go = () => { if (busy) return; const v = inp.value.trim(); if (!v && !pendingImg) return; draft = ''; inp.value = ''; grow(inp); send(v); };
  root.appendChild(h('div.ai-in', pendingImg ? h('div.row', h('img', { src: pendingImg.url, style: { height: '40px' } }), btn('✕', () => { pendingImg = null; draw(); }, 'sm')) : null,
    h('div.row', { style: { flexWrap: 'nowrap' } }, file, h('button.tbtn', { title: L('Attach screenshot', 'Ekran görüntüsü ekle'), onclick: () => file.click() }, '📎'), inp, h('button.btn.pri.ai-send', { title: L('Send', 'Gönder'), 'aria-label': L('Send', 'Gönder'), disabled: busy, onclick: go }, '➤'))));
  inpRef = inp; inp.value = draft; if (draft) setTimeout(() => grow(inp), 0); if (hadFocus) inp.focus({ preventScroll: true });
}
let note = ''; // shared so a status message survives the panel being redrawn
export function settingsBox() {
  const box = h('div.panel', { style: { margin: '8px' } });
  const redraw = async () => {
    const hasKey = !!(await getKey()); const models = store.get('ai.models', []); clear(box);
    const msg = h('div.note', note); const keyIn = h('input.inp', { type: 'password', autocomplete: 'off', placeholder: hasKey ? L('key saved (hidden) · paste a new one to replace it', 'anahtar kayıtlı (gizli) · değiştirmek için yenisini yapıştır') : 'sk-ant-…', style: { width: '100%', margin: '4px 0' } });
    const save = async () => { const v = keyIn.value.trim(); if (!v) { note = L('Paste your key first.', 'Önce anahtarını yapıştır.'); return redraw(); }
      await setKey(v); keyIn.value = ''; store.set('ai.enabled', true); note = L('Key saved. Loading models…', 'Anahtar kaydedildi. Modeller yükleniyor…'); await redraw();
      try { const l = await loadModels(); note = L(`Ready: ${l.length} models, using ${store.get('ai.model', '')}.`, `Hazır: ${l.length} model, kullanılan ${store.get('ai.model', '')}.`); showSet = true; } catch (e) { note = '⚠ ' + e.message; }
      await redraw(); draw(); };
    keyIn.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } };
    box.append(
      h('div.f-row', h('span.fl', L('AI features', 'AI özellikleri')), seg([{ v: true, l: ['On', 'Açık'] }, { v: false, l: ['Off', 'Kapalı'] }], store.get('ai.enabled', false), (v) => { store.set('ai.enabled', v); redraw(); draw(); })),
      store.get('offline', false) ? h('div.bad', L('Offline mode is on (Settings): AI requests are blocked.', 'Çevrimdışı mod açık (Ayarlar): AI istekleri engelli.'), ' ', btn(L('Turn offline mode off', 'Çevrimdışı modu kapat'), () => { store.set('offline', false); redraw(); draw(); }, 'sm')) : null,
      h('div.note', sec() ? L('Key stored with the operating system\'s secure storage.', 'Anahtar işletim sisteminin güvenli deposunda saklanır.') : L('Key stored only on this device; never included in prompts, logs or backups.', 'Anahtar sadece bu cihazda saklanır; istemlere, kayıtlara ve yedeklere hiç eklenmez.')),
      h('div.row', { style: { flexWrap: 'nowrap' } }, keyIn, btn(L('Save', 'Kaydet'), save, 'sm pri')),
      h('div.row', btn(L('Reload model list', 'Model listesini yenile'), async () => { note = '…'; await redraw(); try { const l = await loadModels(); note = L(`${l.length} models available.`, `${l.length} model mevcut.`); } catch (e) { note = '⚠ ' + e.message; } await redraw(); draw(); }, 'sm'),
        models.length ? h('select.inp', { onchange: (e) => { store.set('ai.model', e.target.value); } }, models.map(([v, n]) => h('option', { value: v, selected: store.get('ai.model', '') === v }, n))) : h('span.dimc', hasKey ? L('no model loaded yet', 'henüz model yüklenmedi') : L('save a key first', 'önce anahtar kaydet'))),
      hasKey ? h('div.row', btn(L('Remove key', 'Anahtarı sil'), async () => { await setKey(''); store.set('ai.models', []); store.set('ai.model', ''); note = L('Key removed.', 'Anahtar silindi.'); await redraw(); draw(); }, 'sm')) : null,
      h('div.f-row', h('span.fl', L('Strict assessment mode (no live answers during scored play)', 'Sıkı değerlendirme modu (puanlı oyunda canlı cevap yok)')), seg([{ v: true, l: ['On', 'Açık'] }, { v: false, l: ['Off', 'Kapalı'] }], store.get('ai.strict', true), (v) => { store.set('ai.strict', v); draw(); })), msg);
  };
  redraw(); return box;
}
