/* ===== AI Personal Quant Tutor + AI Quant Interviewer =====
   Providers (modular): 'builtin' = Claude through the artifact runtime (no key, consent on first use);
   'anthropic' / 'openai' = the user's own key, Windows app only: the key lives in the OS-encrypted store in the
   main process and never reaches this page, exports, prompts or logs. Model lists are fetched at run time.
   Every request is started by an explicit click; the exact context is shown before sending. */
(function (G) {
  'use strict';
  const U = G.U, t = k => G.t(k); const AI = G.AI = {};
  const $ = (s, el = document) => el.querySelector(s);
  const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const SS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  AI.native = () => window.oaNative && window.oaNative.isElectron ? window.oaNative : (G.AIWEB || null);   // G.AIWEB: Android app bridge (mobile.js)
  AI.cfg = () => Object.assign({ provider: AI.native() ? 'off' : 'builtin', model: '', baseUrl: '', tier: 'default' }, LS('oa2.ai', {}));
  AI.setCfg = c => SS('oa2.ai', Object.assign(AI.cfg(), c));
  AI.offline = () => !!LS('oa2.offline', false);
  let sampleP = null; const sampleNS = () => { if (!sampleP) sampleP = (window.claude && typeof window.claude.use === 'function') ? window.claude.use('sample').catch(() => null) : Promise.resolve(null); return sampleP; };
  AI.builtinAvailable = () => !!(window.claude && typeof window.claude.use === 'function');
  AI.available = () => { if (AI.offline()) return false; const c = AI.cfg(); if (c.provider === 'off') return false; if (c.provider === 'builtin') return AI.builtinAvailable(); return !!AI.native(); };
  const langLine = () => G.LANG.ai === 'en' ? 'Answer in English.' : G.LANG.ai === 'both' ? 'Answer in English, then give the same answer in Turkish.' : 'Türkçe cevap ver; matematiksel terimlerin İngilizcesini parantez içinde verebilirsin.';
  const SYS = () => `You are a precise quantitative-finance tutor helping one person prepare for trading-firm online assessments. Format with Markdown (short paragraphs, **bold** key results, numbered steps, tables when comparing). Use LaTeX for every formula: $...$ inline and $$...$$ on its own line for displayed equations; never put maths in code blocks. Be correct before being fast; show the key step, not filler. If a number in the provided verified solution conflicts with your own working, trust the verified solution and say so. ${langLine()}`;
  // ---- transport
  AI.call = async (messages, opt = {}) => {
    if (AI.offline()) throw { code: 'offline', message: 'Offline mode is on' };
    const c = AI.cfg(); const system = opt.system || SYS();
    if (c.provider === 'builtin') { const s = await sampleNS(); if (!s) throw { code: 'not_granted', message: 'Built-in Claude is not available in this view' };
      const input = [{ role: 'user', content: `[Instructions]\n${system}\n\n[Conversation]\n` + messages.map(m => (m.role === 'user' ? 'Student: ' : 'Tutor: ') + m.content).join('\n\n') + (opt.json ? '\n\nReturn only JSON.' : '') }];
      if (opt.json) return await s.json(input, { modelTier: c.tier || 'default' });
      const r = await s(input, { modelTier: c.tier || 'default', cache: false, onText: opt.onText ? x => opt.onText(x.text) : undefined }); return r.text; }
    const N = AI.native(); if (!N) throw { code: 'unavailable', message: 'Own-key providers run only in the Windows app' };
    if (!c.model) throw { code: 'no_model', message: 'Choose a model in Settings' };
    const req = { provider: c.provider, baseUrl: c.baseUrl, model: c.model, system, messages, maxTokens: opt.json ? 1500 : 4096 };
    let r;
    if (!opt.json && opt.onText && N.chatStream) {
      // streamed reply: the text appears while it is written; Stop aborts the request
      req.reqId = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const ab = () => { try { N.abort && N.abort(req.reqId); } catch (e) { } };
      if (opt.signal) { if (opt.signal.aborted) throw { code: 'aborted', message: 'Stopped' }; opt.signal.addEventListener('abort', ab, { once: true }); }
      r = await N.chatStream(req, txt => opt.onText(txt));
      if (opt.signal) opt.signal.removeEventListener('abort', ab);
      if (r && r.aborted) { if (r.text) return r.text; throw { code: 'aborted', message: 'Stopped' }; }
    } else r = await N.chat(req);
    if (r.error) throw { code: 'api', message: r.error };
    if (r.truncated && r.text) return r.text + '\n\n_' + TRL('(The reply hit the length limit — type “continue” for the rest.)', '(Cevap uzunluk sınırına ulaştı — devamı için “devam et” yaz.)') + '_';
    if (opt.json) { const m = String(r.text).match(/\{[\s\S]*\}|\[[\s\S]*\]/); return m ? JSON.parse(m[0]) : null; }
    return r.text;
  };
  // ---- deterministic check of numbers in a reply against the verified answer
  const numsIn = txt => { const nums = []; String(txt).replace(/\\[dt]?frac\{(-?\d+(?:\.\d+)?)\}\{(\d+(?:\.\d+)?)\}/g, (_, a, b) => { nums.push(+a / +b); return ' '; }).replace(/(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/g, (_, a, b) => { nums.push(+a / +b); return ' '; }).replace(/-?\d+(?:\.\d+)?/g, m => { nums.push(+m); return ' '; }); return nums; };
  AI.verify = (q, text) => {
    if (!q || !text) return null; const src = q.kind === 'typed' ? String(q.answerText).split(' ')[0] : G.QB.strip(q.options[q.answer]);
    const tv = numsIn(src); if (tv.length !== 1 || !isFinite(tv[0])) return null; const target = tv[0];
    const nums = numsIn(text); if (!nums.length) return null; const hit = nums.some(v => Math.abs(v - target) <= Math.max(1e-6, Math.abs(target) * 0.005));
    return { ok: hit, target };
  };
  // ---- context for a question (what will be sent)
  AI.context = (q, opt = {}) => {
    const strip = s => String(s || '').replace(/<svg[\s\S]*?<\/svg>/g, '[figure]').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    let s = `Question (${q.topic || q.family}):\n${strip(q.q)}`;
    if (q.kind === 'mcq' && q.optStyle !== 'img') s += '\nOptions: ' + q.options.map((o, i) => `${'ABCDE'[i]}) ${strip(o)}`).join('  ');
    if (q.kind === 'typed' && q.chk) s += `\nRequired answer format: ${U.chkRule(q.chk)}`;
    if (!opt.strict) { s += `\nVerified correct answer: ${q.kind === 'mcq' ? (q.optStyle === 'img' ? 'option ' + 'ABCDE'[q.answer] : strip(q.options[q.answer])) : strip(q.answerText)}`; s += `\nVerified solution: ${strip(q.sol)}`; }
    if (opt.user != null) s += `\nStudent's answer: ${q.kind === 'mcq' ? (q.optStyle === 'img' ? 'ABCDE'[opt.user] : strip(q.options[opt.user])) : strip(opt.user)}`;
    if (opt.rt) s += `\nStudent's time: ${(opt.rt / 1000).toFixed(1)} s`;
    return s;
  };
  const ACTS = [['explain', 'Explain this question step by step.', 'Bu soruyu adım adım açıkla.'], ['simpler', 'Explain it more simply, as to a beginner.', 'Daha basit anlat.'], ['formula', 'Which formula applies and what does each variable mean here?', 'Hangi formül uygulanır, değişkenler ne?'], ['fastest', 'Show the fastest mental method under exam time pressure.', 'Sınav baskısında en hızlı zihinden yöntemi göster.'],
    ['hint', 'Give one small hint without revealing the answer.', 'Cevabı söylemeden tek küçük ipucu ver.'], ['hint2', 'Give another, slightly stronger hint, still without the answer.', 'Biraz daha güçlü bir ipucu ver, yine cevapsız.'], ['mistake', 'Explain exactly where my answer went wrong and what misconception it shows.', 'Cevabımın tam olarak nerede yanlış olduğunu ve hangi yanılgıyı gösterdiğini açıkla.'], ['alt', 'Show an alternative solution method.', 'Alternatif bir çözüm yöntemi göster.'],
    ['similar', 'Write one similar question with different numbers (do not give the answer until I ask).', 'Farklı sayılarla benzer bir soru yaz (ben isteyene kadar cevabı verme).'], ['harder', 'Write a harder version of this question (answer hidden until I ask).', 'Bu sorunun daha zor bir sürümünü yaz (cevap gizli).'], ['test', 'Ask me two short questions that test whether I really understood the idea.', 'Fikri gerçekten anladığımı test eden iki kısa soru sor.'], ['revision', 'Design a 10-minute revision session for this concept.', 'Bu kavram için 10 dakikalık bir tekrar oturumu tasarla.']];
  const STRICT_OK = new Set(['hint', 'hint2', 'formula']);
  // coach modes: each adds one explicit instruction to the request; the instruction is shown in the context preview
  const MODES = [['quick', 'Quick explanation', 'Hızlı açıklama', 'Answer in at most 5 short lines.'], ['beginner', 'Beginner', 'Başlangıç', 'Explain for a beginner: define every term, small steps, one simple example.'], ['detailed', 'Detailed', 'Ayrıntılı', 'Give a complete, structured explanation with every intermediate step.'], ['expert', 'Expert', 'Uzman', 'Be concise and technical; skip basics; mention edge cases and generalisations.'], ['shortcut', 'Shortcut', 'Kısayol', 'Focus on the fastest mental shortcut usable under exam time pressure and when it fails.'], ['socratic', 'Socratic', 'Sokratik', 'Do not give the answer. Guide with one question at a time and wait for my reply.'], ['mistake', 'Mistake diagnosis', 'Hata teşhisi', 'Diagnose the likely misconception behind my answer and give a targeted fix.'], ['similar', 'Similar problems', 'Benzer sorular', 'Create practice problems of the same type with different numbers; keep answers hidden until I ask.'], ['strategy', 'Strategy', 'Strateji', 'Talk about test-taking strategy: time allocation, when to skip, checking, pacing.'], ['personal', 'Personal analysis', 'Kişisel analiz', 'Use the attached local performance summary (aggregate numbers only) to give specific, prioritised advice.'], ['interview', 'Interview practice', 'Mülakat pratiği', 'Act as a simulated quant interviewer: ask me to explain my reasoning aloud and probe with one follow-up question.']];
  const STRICT_MODES = new Set(['quick', 'beginner', 'socratic', 'strategy']);
  AI.MODES = MODES;
  const personalSummary = async () => { try { const all = await G.SESS.validSessions(); const ans = G.AN.answers(all); if (!ans.length) return 'No local history yet.'; const st = G.AN3.famStats(ans).filter(x => x.n >= 3).sort((a, b) => a.acc - b.acc); const acc = ans.filter(a => a.ok).length / ans.length; return `Local performance summary (aggregate, ${ans.length} answers in ${all.length} sessions): overall accuracy ${Math.round(acc * 100)}%. Weakest families: ${st.slice(0, 5).map(x => `${G.GENMETA[x.family] || x.family} ${Math.round(x.acc * 100)}% (n=${x.n}, median ${(x.med / 1000).toFixed(1)}s)`).join('; ') || 'n/a'}. Strongest: ${st.slice(-3).map(x => `${G.GENMETA[x.family] || x.family} ${Math.round(x.acc * 100)}%`).join('; ') || 'n/a'}.`; } catch (e) { return 'Local performance summary unavailable.'; } };
  // ---- dock UI (v3.3: persistent layout — only the message list re-renders, so the draft, focus and the phone
  //      keyboard survive replies; full-screen sheet on phones that follows the visible viewport above the keyboard)
  let dock = null, state = { q: null, strict: false, user: null, topic: 'general', msgs: [], busy: false, ctxOpen: false, mode: null, personal: '', req: null };
  const modeOf = () => { if (state.mode == null) state.mode = G.getPref('aiMode', 'quick'); let m = MODES.find(x => x[0] === state.mode) || MODES[0]; if (state.strict && !STRICT_MODES.has(m[0])) m = MODES[0]; return m; };
  const modeNote = () => '\n[Coach mode: ' + modeOf()[1] + '] ' + modeOf()[3] + (modeOf()[0] === 'personal' && state.personal ? '\n' + state.personal : '');
  const histKey = topic => 'ai:' + topic;
  const loadHist = async topic => { const n = (await G.STORE.notes()).find(x => x.id === histKey(topic)); return n ? n.msgs : []; };
  const saveHistFor = (topic, msgs) => G.STORE.putNote({ id: histKey(topic), kind: 'ai', topic, msgs: msgs.filter(m => !m.live).slice(-60).map(m => { const o = Object.assign({}, m); delete o.live; return o; }), at: Date.now() });
  const TRL = (en, tr) => G.LANG.ui === 'tr' ? tr : en;
  const isPhone = () => window.innerWidth <= 760;
  const fsGet = () => { const v = +G.getPref('aiFs', 0); return v >= 12 && v <= 24 ? v : (isPhone() ? 16 : 15); };
  AI.openFor = async (o = {}) => {
    const topic = o.topic || (o.q ? o.q.family : 'general');
    state.q = o.q || null; state.strict = !!o.strict; state.user = o.user; state.rt = o.rt; state.extra = o.extra || '';
    if (!(state.busy && state.topic === topic)) { state.topic = topic; state.msgs = await loadHist(topic); }
    if (!dock) build();
    dock.hidden = false; document.body.classList.add('ai-open'); refresh(); fit();
    if (!isPhone()) { const ta = $('#ait', dock); if (ta && !ta.disabled) ta.focus({ preventScroll: true }); }
  };
  AI.close = () => { if (!dock) return; const a = document.activeElement; if (a && dock.contains(a)) a.blur(); dock.hidden = true; document.body.classList.remove('ai-open', 'ai-kb'); };
  AI.isOpen = () => !!(dock && !dock.hidden);
  // ---------------------------------------------------------------- markdown + maths renderer (no raw HTML from the model)
  AI.render = src => {
    const K = window.katex; const slots = []; const put = h => '\u0000' + (slots.push(h) - 1) + '\u0000';
    const tex = (x, disp) => { x = x.trim(); if (!K) return U.esc(disp ? '$$' + x + '$$' : '$' + x + '$'); try { return K.renderToString(x, { displayMode: disp, throwOnError: false, strict: 'ignore' }); } catch (e) { return U.esc(x); } };
    let s = String(src || '').replace(/\r\n?/g, '\n');
    s = s.replace(/```[^\n`]*\n?([\s\S]*?)(?:```|$)/g, (_, code) => put(`<pre class="ai-code"><code>${U.esc(code.replace(/\n$/, ''))}</code></pre>`));
    s = s.replace(/`([^`\n]+)`/g, (_, c) => put(`<code>${U.esc(c)}</code>`));
    s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, x) => put(`<span class="ai-dm">${tex(x, true)}</span>`));
    s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, x) => put(`<span class="ai-dm">${tex(x, true)}</span>`));
    s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, x) => put(tex(x, false)));
    s = s.replace(/(^|[^\\$])\$(?![\s$])([^$\n]+?)(?<![\s\\])\$(?!\d)/g, (_, pre, x) => pre + put(tex(x, false)));
    s = U.esc(s);
    const inl = x => x.replace(/\*\*(?!\s)(.+?)\*\*/g, '<b>$1</b>').replace(/__(?!\s)(.+?)__/g, '<b>$1</b>')
      .replace(/(^|[^*\w])\*(?![\s*])(.+?)(?<!\s)\*(?![*\w])/g, '$1<i>$2</i>').replace(/(^|[^\w])_(?![\s_])(.+?)(?<!\s)_(?!\w)/g, '$1<i>$2</i>')
      .replace(/~~(.+?)~~/g, '<s>$1</s>').replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<span class="ai-link">$1</span> <span class="muted">($2)</span>');
    const L = s.split('\n'), out = []; let i = 0;
    const isList = x => /^(\s*)([-*+•]|\d+[.)])\s+/.test(x), isHead = x => /^#{1,6}\s/.test(x), isHr = x => /^\s*([-*_])(\s*\1){2,}\s*$/.test(x), isQuote = x => /^&gt;\s?/.test(x);
    const isTbl = j => j + 1 < L.length && L[j].includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(L[j + 1]);
    const cells = x => x.trim().replace(/^\||\|$/g, '').split('|').map(c => inl(c.trim()));
    while (i < L.length) {
      const ln = L[i];
      if (!ln.trim()) { i++; continue; }
      if (isHr(ln) && !isList(ln)) { out.push('<hr>'); i++; continue; }
      let m = ln.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/); if (m) { const lv = m[1].length <= 2 ? 3 : m[1].length === 3 ? 4 : 5; out.push(`<h${lv}>${inl(m[2])}</h${lv}>`); i++; continue; }
      if (isTbl(i)) { const head = cells(L[i]); const al = L[i + 1].trim().replace(/^\||\|$/g, '').split('|').map(c => /:-+:/.test(c) ? 'center' : /-+:/.test(c.trim()) ? 'right' : ''); i += 2; const rows = []; while (i < L.length && L[i].includes('|') && L[i].trim()) { rows.push(cells(L[i])); i++; }
        out.push(`<div class="ai-tw"><table class="ai-t"><thead><tr>${head.map((c, k) => `<th${al[k] ? ` style="text-align:${al[k]}"` : ''}>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${head.map((_, k) => `<td${al[k] ? ` style="text-align:${al[k]}"` : ''}>${r[k] || ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue; }
      if (isQuote(ln)) { const q = []; while (i < L.length && isQuote(L[i])) { q.push(inl(L[i].replace(/^&gt;\s?/, ''))); i++; } out.push(`<blockquote>${q.join('<br>')}</blockquote>`); continue; }
      if (isList(ln)) { const stack = []; let html = '';
        while (i < L.length && (isList(L[i]) || (L[i].trim() && /^\s{2,}\S/.test(L[i]) && stack.length))) {
          const lm = L[i].match(/^(\s*)([-*+•]|\d+[.)])\s+(.*)$/);
          if (!lm) { html += '<br>' + inl(L[i].trim()); i++; continue; }
          const lvl = Math.min(3, Math.floor(lm[1].replace(/\t/g, '  ').length / 2)); const tag = /\d/.test(lm[2]) ? 'ol' : 'ul';
          while (stack.length > lvl + 1) html += '</li></' + stack.pop() + '>';
          if (stack.length === lvl + 1 && stack[lvl] !== tag) { html += '</li></' + stack.pop() + '>'; }
          if (stack.length < lvl + 1) { while (stack.length < lvl + 1) { stack.push(tag); html += `<${tag}${tag === 'ol' && stack.length === 1 && +lm[2] > 1 ? ` start="${parseInt(lm[2])}"` : ''}><li>`; } }
          else html += '</li><li>';
          html += inl(lm[3]); i++;
          if (i < L.length && !L[i].trim() && i + 1 < L.length && isList(L[i + 1])) i++;
        }
        while (stack.length) html += '</li></' + stack.pop() + '>'; out.push(html); continue; }
      const p = []; while (i < L.length && L[i].trim() && !(p.length && (isHead(L[i]) || isList(L[i]) || isQuote(L[i]) || isTbl(i) || isHr(L[i])))) { p.push(inl(L[i])); i++; }
      out.push(`<p>${p.join('<br>')}</p>`);
    }
    return out.join('').replace(/\u0000(\d+)\u0000/g, (_, n) => slots[+n]).replace(/<p>(<span class="ai-dm">[\s\S]*?<\/span>)<\/p>/g, '$1');
  };
  // ---------------------------------------------------------------- in-panel setup
  const setupHTML = () => {
    if (AI.offline()) return `<div class="ai-msg sys">${TRL('Offline mode is on, so no AI request can be sent.', 'Çevrimdışı mod açık; hiçbir AI isteği gönderilemez.')}<div class="act-row" style="margin-top:8px"><button class="tbtn pri" id="aiOn">${TRL('Turn offline mode off', 'Çevrimdışı modu kapat')}</button></div></div>`;
    const N = AI.native(), c = AI.cfg();
    if (!N && !AI.builtinAvailable()) return `<div class="ai-msg sys">${TRL('The AI coach needs the Windows or Android app (your own API key) or Claude.', 'AI eğitmen için Windows ya da Android uygulaması (kendi API anahtarın) veya Claude gerekir.')}</div>`;
    if (!N) return `<div class="ai-msg sys">${TRL('Choose “Claude (built-in)” as provider.', 'Sağlayıcı olarak “Claude (yerleşik)” seç.')}<div class="act-row" style="margin-top:8px"><button class="tbtn pri" id="aiBi">Claude</button></div></div>`;
    const prov = c.provider === 'openai' ? 'openai' : 'anthropic';
    return `<div class="ai-msg sys ai-setup"><b>${TRL('Set up the AI coach', 'AI eğitmeni kur')}</b><div class="muted ai-small" style="margin:4px 0 8px">${TRL('Your key is stored encrypted on this device and is only used for requests you start.', 'Anahtarın bu cihazda şifreli saklanır ve yalnızca senin başlattığın isteklerde kullanılır.')}</div>
      <label class="ai-lbl">${TRL('Provider', 'Sağlayıcı')}<select id="aiSp"><option value="anthropic" ${prov === 'anthropic' ? 'selected' : ''}>Anthropic (Claude)</option><option value="openai" ${prov === 'openai' ? 'selected' : ''}>OpenAI</option></select><span id="aiSst" class="muted ai-small"></span></label>
      <label class="ai-lbl">${TRL('API key', 'API anahtarı')}<input type="password" id="aiSk" autocomplete="off" placeholder="${TRL('leave empty to keep the stored key', 'kayıtlı anahtarı kullanmak için boş bırak')}"></label>
      <button class="btn red wide" id="aiSs">${TRL('Save & load models', 'Kaydet ve modelleri yükle')}</button>
      <label class="ai-lbl" ${c.model ? '' : 'hidden'} id="aiSmL">${TRL('Model', 'Model')}<select id="aiSm">${c.model ? `<option>${U.esc(c.model)}</option>` : ''}</select></label>
      <button class="btn wide" id="aiSu" ${c.model ? '' : 'hidden'}>${TRL('Use this model', 'Bu modeli kullan')}</button><div id="aiSmsg" class="muted" style="margin-top:6px"></div></div>`;
  };
  const bindSetup = () => {
    const on = $('#aiOn', dock); if (on) on.onclick = () => { SS('oa2.offline', false); refresh(); };
    const bi = $('#aiBi', dock); if (bi) bi.onclick = () => { AI.setCfg({ provider: 'builtin' }); refresh(); };
    const N = AI.native(); const sp = $('#aiSp', dock); if (!N || !sp) return;
    const msg = x => { const m = $('#aiSmsg', dock); if (m) m.textContent = x; };
    const status = () => N.keyStatus(sp.value).then(ok => { const e = $('#aiSst', dock); if (e) e.textContent = ok ? TRL('key stored ✓', 'anahtar kayıtlı ✓') : TRL('no key yet', 'henüz anahtar yok'); });
    status(); sp.onchange = () => { AI.setCfg({ provider: sp.value, model: '' }); status(); };
    $('#aiSs', dock).onclick = async () => {
      const k = $('#aiSk', dock).value.trim(); AI.setCfg({ provider: sp.value });
      if (k) { const r = await N.setKey(sp.value, k); $('#aiSk', dock).value = ''; if (!r || !r.ok) return msg((r && r.error) || 'error'); }
      msg(TRL('Loading models…', 'Modeller yükleniyor…')); const r = await N.listModels(sp.value, AI.cfg().baseUrl); status();
      if (r.error) return msg(r.error);
      const sm = $('#aiSm', dock); sm.innerHTML = r.models.map(x => `<option value="${U.esc(x)}">${U.esc(x)}</option>`).join(''); $('#aiSmL', dock).hidden = false; $('#aiSu', dock).hidden = false; msg(TRL(`${r.models.length} models from the provider — pick one.`, `Sağlayıcıdan ${r.models.length} model geldi — birini seç.`));
    };
    $('#aiSu', dock).onclick = () => { const v = $('#aiSm', dock).value; if (!v) return; AI.setCfg({ provider: sp.value, model: v }); refresh(); const ta = $('#ait', dock); if (ta && !isPhone()) ta.focus(); };
  };
  // ---------------------------------------------------------------- layout
  const build = () => {
    dock = document.createElement('div'); dock.className = 'aidock'; dock.setAttribute('role', 'dialog'); dock.setAttribute('aria-label', 'AI');
    dock.innerHTML = `<div class="ai-hd" id="aih"><button class="icon-btn ai-back" id="aiBk" title="${TRL('Close', 'Kapat')}">‹</button><b class="ai-ttl">${t('aiTitle')}</b><span class="ai-topic" id="aiTp"></span><span class="sp"></span>
        <button class="icon-btn" id="aiFm" title="${TRL('Smaller text', 'Küçük yazı')}">A−</button><button class="icon-btn" id="aiFp" title="${TRL('Larger text', 'Büyük yazı')}">A+</button><button class="icon-btn" id="aiNew" title="${TRL('New chat (clears this topic’s history)', 'Yeni sohbet (bu konunun geçmişini siler)')}">⟲</button>
        <button class="icon-btn ai-desk" id="aiDock" title="${TRL('Dock to the right', 'Sağa yerleştir')}">⇥</button><button class="icon-btn ai-desk" id="aiMin" title="${TRL('Minimise', 'Küçült')}">_</button><button class="icon-btn" id="aiX" title="${TRL('Close (Esc)', 'Kapat (Esc)')}">✕</button></div>
      <div class="ai-body" id="aib" aria-live="polite"></div>
      <button class="ai-jump" id="aiJ" hidden title="${TRL('Jump to the latest message', 'Son mesaja git')}">↓</button>
      <div class="ai-tools" id="aiTools"></div>
      <div class="ai-ctx" id="aiCtx" hidden><div class="ctxprev" id="aiCtxT"></div></div>
      <form class="ai-in" id="aiForm" autocomplete="off"><textarea id="ait" rows="1" enterkeyhint="send" autocapitalize="sentences" placeholder="${TRL('Ask the coach…', 'Eğitmene sor…')}"></textarea><button class="ai-send" id="ais" type="submit" title="${TRL('Send (Enter)', 'Gönder (Enter)')}"><span class="ai-go">➤</span><span class="ai-stop">■</span></button></form>`;
    document.body.appendChild(dock);
    const ta = $('#ait', dock), body = $('#aib', dock);
    $('#aiX', dock).onclick = AI.close; $('#aiBk', dock).onclick = AI.close;
    $('#aiMin', dock).onclick = () => dock.classList.toggle('min'); $('#aiDock', dock).onclick = () => { dock.classList.toggle('docked'); dock.style.left = dock.style.top = ''; dock.style.right = dock.style.bottom = ''; };
    const fs = d => { const v = Math.max(12, Math.min(24, fsGet() + d)); G.setPref('aiFs', v); dock.style.setProperty('--ai-fs', v + 'px'); };
    $('#aiFm', dock).onclick = () => fs(-1); $('#aiFp', dock).onclick = () => fs(1);
    let armed = 0; $('#aiNew', dock).onclick = e => { const b = e.currentTarget; if (state.busy) return; if (Date.now() - armed > 3000) { armed = Date.now(); b.classList.add('arm'); b.textContent = TRL('Clear?', 'Silinsin mi?'); setTimeout(() => { b.classList.remove('arm'); b.textContent = '⟲'; }, 3000); return; }
      armed = 0; b.classList.remove('arm'); b.textContent = '⟲'; state.msgs = []; saveHistFor(state.topic, state.msgs); drawMsgs(); };
    $('#aiForm', dock).onsubmit = e => { e.preventDefault(); if (state.busy) { stop(); return; } const v = ta.value.trim(); if (!v || !AI.available()) return; ta.value = ''; grow(); send(v, v); };
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); if (state.busy) stop(); else AI.close(); return; }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#aiForm', dock).requestSubmit ? $('#aiForm', dock).requestSubmit() : $('#ais', dock).click(); } });
    ta.addEventListener('focus', () => { setTimeout(() => { fit(); toBottom(true); }, 60); setTimeout(() => { fit(); toBottom(true); }, 350); });
    ta.addEventListener('blur', () => setTimeout(fit, 120));
    dock.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.stopPropagation(); AI.close(); } });
    body.addEventListener('scroll', () => { stick = nearBottom(); $('#aiJ', dock).hidden = stick; }, { passive: true });
    $('#aiJ', dock).onclick = () => toBottom(true);
    body.addEventListener('click', e => { const b = e.target.closest('[data-ma]'); if (!b) return; const i = +b.dataset.i, m = state.msgs[i]; if (!m) return;
      if (b.dataset.ma === 'copy') copyText(m.content).then(ok => { b.textContent = ok ? '✓ ' + TRL('Copied', 'Kopyalandı') : '✕'; setTimeout(() => b.textContent = TRL('Copy', 'Kopyala'), 1500); });
      if (b.dataset.ma === 'retry' && m.prompt && !state.busy) { state.msgs.splice(i, 1); send(m.prompt, null, true); } });
    const h = $('#aih', dock); h.onpointerdown = e => { if (dock.classList.contains('docked') || dock.classList.contains('full') || e.target.closest('button')) return; const r = dock.getBoundingClientRect(); const ox = e.clientX - r.left, oy = e.clientY - r.top;
      const mv = ev => { dock.style.left = Math.max(0, Math.min(innerWidth - 120, ev.clientX - ox)) + 'px'; dock.style.top = Math.max(0, Math.min(innerHeight - 40, ev.clientY - oy)) + 'px'; dock.style.right = 'auto'; dock.style.bottom = 'auto'; };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); };
    const vv = window.visualViewport; if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); } addEventListener('resize', fit);
  };
  // phone: the sheet follows the visible viewport (the part above the keyboard), so the input and the newest text stay in view
  let maxH = 0;
  const fit = () => {
    if (!dock || dock.hidden) return; const vv = window.visualViewport; const full = isPhone(); dock.classList.toggle('full', full); dock.style.setProperty('--ai-fs', fsGet() + 'px');
    const focused = document.activeElement === $('#ait', dock);
    if (!focused) maxH = Math.max(maxH * 0.98, innerHeight); maxH = Math.max(maxH, innerHeight * 0.9);
    if (full) { const hgt = vv ? vv.height : innerHeight, top = vv ? vv.offsetTop : 0; dock.style.top = Math.round(top) + 'px'; dock.style.height = Math.round(hgt) + 'px'; dock.style.left = dock.style.right = dock.style.bottom = '';
      const kb = focused && (hgt < maxH * 0.8 || (screen.height && hgt < screen.height * 0.6)); dock.classList.toggle('kb', kb); document.body.classList.toggle('ai-kb', kb); }
    else { if (dock.style.height && !dock.classList.contains('was-desk')) { dock.style.top = dock.style.height = ''; } dock.classList.add('was-desk'); dock.classList.remove('kb'); document.body.classList.remove('ai-kb');
      const r = dock.getBoundingClientRect(); if (r.left > innerWidth - 80 || r.top > innerHeight - 40) { dock.style.left = dock.style.top = ''; dock.style.right = dock.style.bottom = ''; } }
    if (full) dock.classList.remove('was-desk');
    grow(); if (stick) toBottom();
  };
  const grow = () => { const ta = dock && $('#ait', dock); if (!ta) return; ta.style.height = 'auto'; const cap = Math.max(48, Math.round(dock.clientHeight * (dock.classList.contains('kb') ? 0.4 : 0.3))); ta.style.height = Math.min(cap, ta.scrollHeight + 2) + 'px'; ta.style.overflowY = ta.scrollHeight + 2 > cap ? 'auto' : 'hidden'; };
  let stick = true;
  const nearBottom = () => { const b = $('#aib', dock); return !b || b.scrollHeight - b.scrollTop - b.clientHeight < 60; };
  const toBottom = force => { const b = dock && $('#aib', dock); if (!b) return; if (force || stick) { b.scrollTop = b.scrollHeight; stick = true; } $('#aiJ', dock).hidden = true; };
  const copyText = async s => { try { await navigator.clipboard.writeText(s); return true; } catch (e) { try { const ta = document.createElement('textarea'); ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e2) { return false; } } };
  const msgHTML = (m, i) => {
    const cls = m.role === 'user' ? 'u' : m.role === 'sys' ? 'sys' + (m.err ? ' err' : '') : 'a';
    const content = m.role === 'user' ? `<div class="ai-txt">${U.esc(m.content).replace(/\n/g, '<br>')}</div>` : m.role === 'sys' ? `<div class="ai-txt">${U.esc(m.content)}</div>` : `<div class="ai-txt md">${m.live && !m.content ? '<span class="ai-dots"><i></i><i></i><i></i></span>' : AI.render(m.content)}</div>`;
    const ver = m.verify ? `<div class="verify ${m.verify.ok ? 'ok' : 'no'}">${m.verify.ok ? '✓ ' + TRL('The reply contains the verified answer', 'Cevaptaki sayılar doğrulanmış cevabı içeriyor') : '⚠ ' + TRL('Numbers in the reply do not match the verified answer (' + U.round(m.verify.target, 6) + ') — trust the verified solution', 'Cevaptaki sayılar doğrulanmış cevapla (' + U.round(m.verify.target, 6) + ') uyuşmuyor — doğrulanmış çözüme güven')}</div>` : '';
    const tools = m.role === 'assistant' && !m.live && m.content ? `<div class="ai-mt"><button class="ai-mb" data-ma="copy" data-i="${i}">${TRL('Copy', 'Kopyala')}</button>${m.stopped ? `<span class="muted ai-small">${TRL('stopped', 'durduruldu')}</span>` : ''}</div>` : m.role === 'sys' && m.prompt ? `<div class="ai-mt"><button class="ai-mb" data-ma="retry" data-i="${i}">↻ ${TRL('Try again', 'Tekrar dene')}</button></div>` : '';
    return `<div class="ai-msg ${cls}" data-i="${i}">${content}${ver}${tools}</div>`;
  };
  const ctxText = () => (state.q ? AI.context(state.q, { strict: state.strict, user: state.user, rt: state.rt }) + (state.extra ? '\n' + state.extra : '') : (state.extra || '')) + modeNote();
  const drawMsgs = (keep) => {
    const b = $('#aib', dock); const avail = AI.available();
    const empty = !state.msgs.length && avail ? `<div class="ai-empty">${state.q ? TRL('Ask anything about this question, or tap one of the buttons below.', 'Bu soruyla ilgili istediğini sor ya da aşağıdaki düğmelerden birine dokun.') : TRL('Ask anything — maths, probability, strategy, your results.', 'İstediğini sor — matematik, olasılık, strateji, sonuçların.')}</div>` : '';
    b.innerHTML = (!avail ? setupHTML() : '') + (state.strict ? `<div class="ai-msg sys">${t('aiStrict')}</div>` : '') + empty + state.msgs.map(msgHTML).join('');
    bindSetup(); if (keep != null) { b.scrollTop = keep; $('#aiJ', dock).hidden = nearBottom(); } else toBottom(true);
  };
  const drawTools = () => {
    const T = G.LANG.ui === 'tr' ? 2 : 1; const avail = AI.available(); const c = AI.cfg();
    const acts = state.q ? ACTS.filter(a => !state.strict || STRICT_OK.has(a[0])).filter(a => a[0] !== 'mistake' || state.user != null) : [];
    $('#aiTools', dock).innerHTML = `<div class="ai-row"><select id="aimode" title="${TRL('Coach mode', 'Koç modu')}">${MODES.filter(m => !state.strict || STRICT_MODES.has(m[0])).map(m => `<option value="${m[0]}" ${modeOf()[0] === m[0] ? 'selected' : ''}>${m[T]}</option>`).join('')}</select>
        <button class="ai-chip ghost ${state.ctxOpen ? 'on' : ''}" id="aiCtxB" type="button" title="${TRL('What will be sent', 'Ne gönderilecek')}">${t('aiContext')}</button><span class="muted ai-small ai-model">${c.provider === 'builtin' ? 'Claude' : U.esc(c.model || c.provider)}</span></div>
      ${acts.length ? `<div class="ai-chips">${acts.map(a => `<button class="ai-chip" type="button" data-a="${a[0]}" ${!avail || state.busy ? 'disabled' : ''}>${a[T].split(/[.,(]/)[0]}</button>`).join('')}</div>` : ''}`;
    $('#aimode', dock).onchange = async e => { state.mode = e.target.value; G.setPref('aiMode', state.mode); if (state.mode === 'personal') state.personal = await personalSummary(); drawCtx(); };
    $('#aiCtxB', dock).onclick = e => { state.ctxOpen = !state.ctxOpen; e.currentTarget.classList.toggle('on', state.ctxOpen); drawCtx(); fit(); };
    dock.querySelectorAll('[data-a]').forEach(x => x.onclick = () => { const a = ACTS.find(y => y[0] === x.dataset.a); send(a[1], a[T]); });
    drawCtx();
  };
  const drawCtx = () => { const p = $('#aiCtx', dock); p.hidden = !state.ctxOpen; if (state.ctxOpen) $('#aiCtxT', dock).textContent = ctxText() || '—'; };
  const drawComposer = () => { const avail = AI.available(); const ta = $('#ait', dock); ta.disabled = !avail; dock.classList.toggle('busy', state.busy); $('#ais', dock).disabled = !avail; $('#ais', dock).title = state.busy ? TRL('Stop', 'Durdur') : TRL('Send (Enter)', 'Gönder (Enter)'); dock.querySelectorAll('[data-a]').forEach(b => b.disabled = !avail || state.busy); };
  const refresh = () => { $('#aiTp', dock).textContent = state.topic; dock.style.setProperty('--ai-fs', fsGet() + 'px'); drawMsgs(); drawTools(); drawComposer(); };
  // ---------------------------------------------------------------- sending, streaming, stopping
  const stop = () => { const r = state.req; if (!r) return; r.stopped = true; try { r.ctl.abort(); } catch (e) { } };
  const send = async (prompt, shown, retry) => {
    if (state.busy) return; state.busy = true;
    const topic = state.topic, msgs = state.msgs;
    const ctx = state.q ? AI.context(state.q, { strict: state.strict, user: state.user, rt: state.rt }) : '';
    const strictNote = state.strict ? '\nSTRICT EXAM MODE: the student has not finished. Never state, imply or confirm the answer or any option; never compute the final result. Only clarify wording, name the relevant concept or give a hint.' : '';
    const history = msgs.filter(m => m.role !== 'sys' && !m.live && m.content).slice(-10).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));
    if (retry && history.length && history[history.length - 1].role === 'user') history.pop();
    const userMsg = (ctx || state.extra ? `[Context]\n${ctx}${state.extra ? '\n' + state.extra : ''}\n\n` : '') + modeNote().trim() + strictNote + '\n\n' + prompt;
    if (!retry) msgs.push({ role: 'user', content: shown, prompt }); const live = { role: 'assistant', content: '', live: true }; msgs.push(live);
    const req = state.req = { ctl: new AbortController(), stopped: false }; stick = true; drawMsgs(); drawComposer();
    const node = () => dock && dock.querySelector(`#aib .ai-msg[data-i="${msgs.indexOf(live)}"] .ai-txt`);
    let raf = 0, last = 0; const paint = () => { raf = 0; last = performance.now(); if (state.msgs !== msgs) return; const n = node(); if (n) { n.innerHTML = AI.render(live.content) || '<span class="ai-dots"><i></i><i></i><i></i></span>'; } if (stick) toBottom(); };
    const onText = s => { if (req.stopped) return; live.content = s; if (!raf) raf = performance.now() - last > 90 ? requestAnimationFrame(paint) : setTimeout(() => requestAnimationFrame(paint), 90); };
    try { const txt = await AI.call(history.concat([{ role: 'user', content: userMsg }]), { onText, signal: req.ctl.signal });
      live.content = req.stopped ? live.content : txt; if (req.stopped) live.stopped = true; if (state.q && !state.strict && live.content) live.verify = AI.verify(state.q, live.content);
      if (!live.content) { live.role = 'sys'; live.err = true; live.prompt = prompt; live.content = TRL('Empty reply from the provider.', 'Sağlayıcıdan boş cevap geldi.'); } }
    catch (e) { if (req.stopped && live.content) live.stopped = true; else { live.role = 'sys'; live.err = !req.stopped; live.prompt = prompt; live.content = req.stopped ? TRL('Stopped.', 'Durduruldu.') : (e && e.message) || TRL('AI request failed', 'AI isteği başarısız'); } }
    delete live.live; if (state.req === req) state.req = null; state.busy = false; saveHistFor(topic, msgs);
    if (dock && state.msgs === msgs) { const b = $('#aib', dock); drawMsgs(stick ? null : b.scrollTop); } if (dock) drawComposer();
  };
  // ---- floating assistant button on every page, with the context of what is on screen
  AI.pageContext = async () => {
    const E = G.ENG && G.ENG.running; const T = G.LANG.ui === 'tr'; const h = location.hash.replace(/^#\/?/, '').split('/');
    if (E && E.q) { const strict = E.tmode === 'reference' && !(E.sess && E.sess.engine === 'shape'); return { q: E.q, strict, topic: E.q.family || 'exam' }; }
    if (E) return { topic: E.A ? E.A.id : 'session', strict: true, extra: `The student is in a timed ${E.A ? E.A.title : ''} session (${E.sess ? E.sess.tmode : ''}). Do not solve live tasks; give technique tips only.` };
    if (h[0] === 'res' && h[1]) { const s = await G.STORE.session(h[1]); if (s && s.sum) return { topic: 'results:' + s.aid, extra: `Results screen — ${(G.ASSESS.find(a => a.id === s.aid) || { title: s.aid }).title}, ${s.tmode}: score ${s.sum.score}/${s.sum.total || '-'}, accuracy ${Math.round((s.sum.acc || 0) * 100)}%, avg time ${((s.sum.avgRt || 0) / 1000).toFixed(1)} s, skipped ${s.sum.skipped}, timeouts ${s.sum.timeouts}. Families answered wrong: ${(s.qs || []).filter((q, i) => s.items[i] && !s.items[i].ok).map(q => q.topic || q.family).slice(0, 12).join(', ') || 'none'}.` }; }
    if (h[0] === 'a' && h[1]) { const A = G.ASSESS.find(a => a.id === h[1]); if (A) return { topic: 'assess:' + A.id, extra: `Lobby of ${A.title} (${A.firm}). Skills: ${(A.skills || []).join(', ')}. Modes: ${A.modes.map(m => G.L(m.label) + ' ' + (m.n || '') + 'Q ' + (m.time ? Math.round(m.time / 60) + 'min' : '')).join('; ')}. Scoring: ${G.L(A.scoring) || ''}` }; }
    if (h[0] === 'firm' && h[1]) return { topic: 'firm:' + h[1], extra: `Firm preparation page for ${h[1]}.` };
    if (h[0] === 'lab' || ['cube', 'sky', 'abc'].includes(h[1])) { const k = h[0] === 'lab' ? h[1] : h[1]; const q = G.LABS && G.LABS.ctx; return q ? { q, topic: q.family || k } : { topic: 'lab:' + k, extra: `The student is using the ${k} lab.` }; }
    if (h[1] === 'formula' || h[1] === 'short') { const e = (G.LIB || []).find(x => x.id === h[2]) || (G.LIB || [])[0]; if (e) return { topic: 'lib:' + e.id, extra: `Library entry: ${e.n[0]} — ${e.purpose[0]} Justification: ${e.just}` }; }
    return { topic: 'general', extra: T ? '' : '' };
  };
  AI.ensureFab = () => {
    if (document.getElementById('aiFab')) return; const b = document.createElement('button'); b.id = 'aiFab'; b.className = 'ai-fab'; b.title = 'AI (' + (G.keyOf ? G.keyOf('ai') : 'Ctrl+I') + ')';
    b.innerHTML = '<span>✦</span><b>AI</b>'; b.onclick = async () => { if (dock && !dock.hidden) { AI.close(); return; } AI.openFor(await AI.pageContext()); }; document.body.appendChild(b);
  };
  // ---- performance analysis prompt (aggregate numbers only, no question text)
  AI.analyze = async summaryText => AI.openFor({ topic: 'performance', extra: summaryText });

  // ======================= AI QUANT INTERVIEWER =======================
  const CATS = { mental: ['Mental Math', ['dr_2x2', 'dr_3x2', 'dr_pct', 'dr_frac', 'mk_pctchange', 'mv_mul']], prob: ['Probability', ['ld_compl_p', 'ld_bayes', 'mk_condprob']], stats: ['Statistics', ['ld_var']], comb: ['Combinatorics', ['ld_ncr', 'mk_combo']], logic: ['Logic', ['ctc_letters', 'sig_seats']], teaser: ['Brain Teasers', ['ld_ruin', 'ld_geo']], mm: ['Market Making', ['cm_king']], ev: ['Expected Value', ['ld_ev_die', 'ld_geo']], options: ['Options', []], futures: ['Futures', []], intuition: ['Trading Intuition', []], mixed: ['Mixed', ['dr_2x2', 'ld_bayes', 'ld_ncr', 'ld_ev_die', 'ld_ruin', 'mk_pctchange']] };
  const FIRMP = { none: 'General quant trading', jane: 'Simulated: puzzle-heavy, probability and betting', opt: 'Simulated: market-making & options intuition', hft: 'Simulated: speed mental maths & sequences', prop: 'Simulated: EV, risk and trading decisions' };
  const STYLES = { neutral: 'neutral and professional', friendly: 'friendly and encouraging', fast: 'fast-paced, expecting quick answers', skeptical: 'skeptical, challenging every assumption', probing: 'follow-up heavy: after each answer ask why, or change one parameter' };
  const DIMS = ['accuracy', 'speed', 'reasoning', 'communication', 'decomposition', 'adaptability', 'calibration', 'error_correction'];
  AI.interviewPage = el => {
    const T = G.LANG.ui === 'tr'; let st = Object.assign({ style: 'neutral' }, LS('oa2.int.last', { cat: 'mixed', firm: 'none', n: 6 })); let run = null;
    const lobby = () => {
      el.innerHTML = `<div class="wpage"><h1>${t('interview')}</h1><p class="muted">${t('intSim')}</p><div class="cols2"><div class="pnl"><div class="pb"><div class="cfg">
        <label>${t('intCat')}<select id="ic">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${st.cat === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label>
        <label>${t('intFirm')}<select id="if">${Object.entries(FIRMP).map(([k, v]) => `<option value="${k}" ${st.firm === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>${T ? 'Mülakatçı tarzı' : 'Interviewer style'}<select id="ist">${Object.entries(STYLES).map(([k, v]) => `<option value="${k}" ${st.style === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>${t('nQ')}<input type="number" id="in" min="3" max="20" value="${st.n}"></label></div>
        <p class="muted" style="font-size:calc(var(--fs-ui)*.82)">${T ? 'Değerlendirme ölçütleri: doğruluk, hız, akıl yürütme, iletişim, problemi parçalama, uyum, kalibrasyon, hata düzeltme. Doğruluk yerel olarak doğrulanır; diğer AI puanları öznel bir değerlendirmedir ve gerçek bir işe alım sonucunu öngörmez.' : 'Rubric: accuracy, speed, reasoning, communication, decomposition, adaptability, calibration, error correction. Correctness is verified locally; all other AI scores are a subjective assessment and do not predict any real hiring outcome.'}</p>
        <div class="row" style="display:flex;gap:8px"><button class="btn red" id="goAI" ${AI.available() ? '' : 'disabled'}>${t('intStart')} (AI)</button><button class="btn" id="goOff">${t('intStart')} (offline)</button></div>
        <p class="muted" style="font-size:calc(var(--fs-ui)*0.8571)">${AI.available() ? '' : t('aiNone') + ' '}${t('intOffline')}</p></div></div><div class="pnl"><div class="ph"><b>${T ? 'Geçmiş mülakatlar' : 'Past interviews'}</b></div><div class="pb" id="ih"></div></div></div></div>`;
      const sv = () => { st = { style: $('#ist', el).value, cat: $('#ic', el).value, firm: $('#if', el).value, n: Math.max(3, Math.min(20, +$('#in', el).value || 6)) }; SS('oa2.int.last', st); };
      $('#goAI', el).onclick = () => { sv(); start(true); }; $('#goOff', el).onclick = () => { sv(); start(false); };
      G.STORE.notes().then(ns => { const iv = ns.filter(n => n.kind === 'interview').sort((a, b) => b.at - a.at).slice(0, 12); $('#ih', el).innerHTML = iv.length ? `<table class="mini"><tr><th>${T ? 'Tarih' : 'Date'}</th><th>${t('intCat')}</th><th class="r">/100</th></tr>${iv.map(n => `<tr><td>${new Date(n.at).toLocaleString()}</td><td>${CATS[n.cat] ? CATS[n.cat][0] : n.cat}${n.ai ? '' : ' (offline)'}</td><td class="r">${n.final}</td></tr>`).join('')}</table>` : `<span class="muted">${t('noData')}</span>`; });
    };
    const start = async (useAI) => {
      run = { useAI, i: 0, turns: [], scores: [], t0: 0 };
      const ask = async () => {
        if (run.i >= st.n) return finish();
        let q = null, text;
        const gens = CATS[st.cat][1].filter(g => G.GEN[g]);
        if (!useAI || (gens.length && run.i % 2 === 0)) { if (!gens.length) { if (!useAI) { el.innerHTML = `<div class="wpage"><p>${T ? 'Bu kategori çevrimdışı modda soru üreticisine sahip değil; AI ile başlat.' : 'This category has no offline generator; start it with AI.'}</p></div>`; return; } } else { q = G.QB.make(G.GEN[U.pick(gens)], { pool: 'interview' }); text = q.q; } }
        if (!q) { el.querySelector('#iq') && (el.querySelector('#iq').innerHTML = '…'); try { const j = await AI.call([{ role: 'user', content: `Act as a ${FIRMP[st.firm]} interviewer (simulated, not affiliated with any firm), style: ${STYLES[st.style] || STYLES.neutral}. Category: ${CATS[st.cat][0]}. Previous questions: ${run.turns.map(x => x.q.slice(0, 80)).join(' | ') || 'none'}. Ask question ${run.i + 1} of ${st.n}; adapt difficulty: last scores ${run.scores.join(',') || 'none'}. Return JSON {"question": string (LaTeX in $...$), "answer": string (concise exact answer), "solution": string}.` }], { json: true }); text = U.esc(j.question).replace(/\$([^$]+)\$/g, (m, x) => '$' + x + '$'); q = { kind: 'ai', q: text, aiAnswer: j.answer, sol: U.esc(j.solution || '') }; } catch (e) { el.innerHTML = `<div class="wpage"><p class="neg">${U.esc(e.message || 'AI error')}</p></div>`; return; } }
        run.cur = q; run.t0 = performance.now();
        el.innerHTML = `<div class="wpage" style="max-width:820px"><div class="ph"><b>${t('interview')}</b><span>${run.i + 1}/${st.n}</span><span class="sp"></span><span>${FIRMP[st.firm]}</span></div><div class="pnl"><div class="pb"><div class="qtext" id="iq">${q.q}</div>${q.visual || ''}${q.kind === 'mcq' ? `<div class="opts">${q.options.map((o, i) => `<div class="opt" style="cursor:default"><b>${'ABCDE'[i]}</b> ${o}</div>`).join('')}</div><p class="muted center" style="font-size:calc(var(--fs-ui)*0.8571)">${T ? 'Harfi yaz (A–E).' : 'Type the letter (A–E).'}</p>` : ''}
          <textarea id="ia" style="width:100%;height:110px" placeholder="${T ? 'Cevabını ve düşünce yolunu yaz…' : 'Your answer and reasoning…'}"></textarea><div style="display:flex;gap:8px;margin-top:8px"><button class="btn red" id="isub">${t('submit')}</button>${useAI ? `<button class="btn ghost" id="ihint">${t('hint')}</button>` : ''}<span class="sp"></span><button class="btn ghost" id="iend">${t('intEnd')}</button></div><div id="ifb"></div></div></div></div>`;
        G.ENG.math(el); $('#ia', el).focus();
        $('#iend', el).onclick = finish;
        if (useAI) $('#ihint', el).onclick = async () => { $('#ifb', el).innerHTML = '…'; try { const h = await AI.call([{ role: 'user', content: `Interview question: ${q.q.replace(/<[^>]+>/g, ' ')}\nGive one short hint without the answer.` }]); $('#ifb', el).innerHTML = `<div class="hint">${AI.render(h)}</div>`; G.ENG.math(el); run.hints = (run.hints || 0) + 1; } catch (e) { $('#ifb', el).textContent = e.message; } };
        $('#isub', el).onclick = async () => {
          const ans = $('#ia', el).value.trim(); if (!ans) return; const rt = performance.now() - run.t0; $('#isub', el).disabled = true; let sc, fb;
          if (q.kind !== 'ai') { const first = ans.split(/[\s,;]+/).find(x => /[-\d]/.test(x)) || ans; const ok = q.kind === 'mcq' ? ans.trim().toUpperCase()[0] === 'ABCDE'[q.answer] : !!G.QB.checker(q)(first); const tgt = 20000 + 10000 * (q.diff || 2); sc = ok ? Math.max(5, Math.round(10 - Math.max(0, rt - tgt) / 6000)) : 0; fb = `${ok ? '✓' : '✕ ' + (q.kind === 'mcq' ? 'ABCDE'[q.answer] : U.esc(q.answerText))} · ${(rt / 1000).toFixed(1)}s<br>${q.sol}`;
            if (useAI) { try { const j = await AI.call([{ role: 'user', content: `Grade this interview answer. Question: ${q.q.replace(/<[^>]+>/g, ' ')}\nVerified answer: ${q.kind === 'mcq' ? 'ABCDE'[q.answer] + ') ' + G.QB.strip(q.options[q.answer]) : q.answerText}\nCandidate answer and reasoning: ${ans}\nTime: ${(rt / 1000).toFixed(0)} s. Interviewer style: ${STYLES[st.style] || STYLES.neutral}. Correctness is ${ok ? 'CORRECT' : 'INCORRECT'} (verified, do not change). Return JSON {"score":0-10,"dims":{${DIMS.map(d => `"${d}":0-10`).join(',')}},"feedback":string,"followup":string}.` }], { json: true }); if (j) { sc = ok ? Math.max(1, Math.min(10, +j.score || sc)) : Math.min(3, +j.score || 0); fb += `<div class="hint">${AI.render(j.feedback || '')}${j.followup ? '<br><b>Follow-up:</b> ' + AI.render(j.followup) : ''}</div>`; run.dims = run.dims || []; run.dims.push(j.dims || {}); } } catch (e) { } } }
          else { try { const j = await AI.call([{ role: 'user', content: `Grade this interview answer strictly. Question: ${q.q.replace(/<[^>]+>/g, ' ')}\nReference answer: ${q.aiAnswer}\nReference solution: ${q.sol}\nCandidate: ${ans}\nTime: ${(rt / 1000).toFixed(0)} s. Return JSON {"correct":bool,"score":0-10,"dims":{${DIMS.map(d => `"${d}":0-10`).join(',')}},"feedback":string,"followup":string}.` }], { json: true }); sc = Math.max(0, Math.min(10, +j.score || 0)); fb = `${j.correct ? '✓' : '✕'} ${U.esc(q.aiAnswer)}<div class="hint">${AI.render(j.feedback || '')}${j.followup ? '<br><b>Follow-up:</b> ' + AI.render(j.followup) : ''}</div>`; run.dims = run.dims || []; run.dims.push(j.dims || {}); } catch (e) { sc = 0; fb = U.esc(e.message || 'AI error'); } }
          run.scores.push(sc); run.turns.push({ q: q.q.replace(/<[^>]+>/g, ' '), ans, sc, rt: Math.round(rt) });
          $('#ifb', el).innerHTML = `<div class="fbk ${sc >= 6 ? 'ok' : 'no'}"><div class="fbk-h"><b>${t('intScore')}: ${sc}/10</b></div><div class="fbk-x">${fb}</div><div class="fbk-b"><button class="btn red" id="inx">${t('next')} ›</button></div></div>`; G.ENG.math(el);
          $('#inx', el).onclick = () => { run.i++; ask(); };
        };
      };
      ask();
    };
    const finish = async () => {
      if (!run || !run.scores.length) return lobby(); const final = Math.round(10 * run.scores.reduce((a, b) => a + b, 0) / run.scores.length);
      const dims = {}; DIMS.forEach(d => { const v = (run.dims || []).map(x => +x[d]).filter(x => !isNaN(x)); dims[d] = v.length ? Math.round(10 * v.reduce((a, b) => a + b, 0) / v.length) / 10 : null; });
      dims.accuracy = dims.accuracy == null ? Math.round(10 * run.scores.filter(s => s >= 5).length / run.scores.length) : dims.accuracy; const avgRt = run.turns.reduce((a, b) => a + b.rt, 0) / run.turns.length; if (dims.speed == null) dims.speed = Math.max(0, Math.min(10, Math.round(10 - avgRt / 12000)));
      let plan = '';
      if (run.useAI) { try { plan = await AI.call([{ role: 'user', content: `Interview summary (simulated ${CATS[st.cat][0]}): per-question scores ${run.scores.join(', ')}; average time ${(avgRt / 1000).toFixed(0)} s; dimension averages ${JSON.stringify(dims)}. Write a concise 1-week study plan (5 bullet points) targeting the weakest dimensions.` }]); } catch (e) { } }
      G.STORE.putNote({ id: 'int:' + Date.now(), kind: 'interview', at: Date.now(), cat: st.cat, firm: st.firm, ai: run.useAI, final, dims, turns: run.turns });
      el.innerHTML = `<div class="wpage"><h1>${t('intFinal')}: ${final}/100</h1><p class="muted">${t('intSim')} ${run.useAI ? (T ? 'Boyut puanları AI’ın öznel değerlendirmesidir.' : 'Dimension scores are the AI’s subjective assessment.') : (T ? 'Çevrimdışı: yalnızca doğruluk ve hız ölçülür.' : 'Offline: only accuracy and speed are measured.')}</p><div class="tiles">${Object.entries(dims).map(([k, v]) => `<div><div class="tile-n">${v == null ? '–' : v}</div><div class="tile-l">${k.replace('_', ' ')}</div></div>`).join('')}</div>
        <table class="mini" style="margin-top:10px"><tr><th>#</th><th>${t('question')}</th><th class="r">/10</th><th class="r">s</th></tr>${run.turns.map((x, i) => `<tr><td>${i + 1}</td><td>${U.esc(x.q.slice(0, 120))}</td><td class="r">${x.sc}</td><td class="r">${(x.rt / 1000).toFixed(0)}</td></tr>`).join('')}</table>${plan ? `<h2>${T ? 'Çalışma planı' : 'Study plan'}</h2><div class="pnl"><div class="pb">${AI.render(plan)}</div></div>` : ''}<div class="rbtns"><button class="btn red" id="ib">${t('backLobby')}</button></div></div>`;
      G.ENG.math(el); $('#ib', el).onclick = lobby; run = null;
    };
    lobby();
  };
})(window);
