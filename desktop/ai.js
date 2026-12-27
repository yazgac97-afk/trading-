// Provider: Claude API over HTTPS. Runs only in the main process. The key never leaves this file except in the request header.
const { costOf } = require('../core/cost.js');
// The override exists for the test suite and can only point at this computer.
const BASE = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.SHREDDER_API_BASE || '') ? process.env.SHREDDER_API_BASE : 'https://api.anthropic.com';
const wait = (ms, sig) => new Promise((r, j) => { const t = setTimeout(r, ms); sig?.addEventListener('abort', () => { clearTimeout(t); j(Object.assign(new Error('aborted'), { code: 'aborted' })); }, { once: true }); });
const err = (code, message, x = {}) => Object.assign(new Error(message || code), { code, ...x });

module.exports = function ({ getKey, getCfg, db, settings, log, fetchFn, slow }) {
  let count = 0; const active = new Map(); const W = slow || 1;
  const scrub = s => { let t = String(s || ''); const k = getKey(); if (k) t = t.split(k).join('[key]'); return t.replace(/sk-ant-[\w-]+/g, '[key]').slice(0, 600); };
  async function guard(docs = []) {
    const s = settings(); if (s.offline) throw err('offline'); if (!getKey()) throw err('nokey');
    if (docs.length) { const L = await db('list', 'docs', { where: { id__in: docs }, cols: ['id', 'localonly', 'title'] }); const b = L.find(d => d.localonly); if (b) throw err('localonly', b.title); }
    if (s.monthLimit > 0) { const d = new Date(); const used = await db('sum', 'requests', 'cost', { at__gte: new Date(d.getFullYear(), d.getMonth(), 1).getTime() }); if (used >= s.monthLimit) throw err('limit', String(used)); }
  }
  const headers = () => ({ 'content-type': 'application/json', 'x-api-key': getKey(), 'anthropic-version': getCfg().apiVersion || '2026-10-21' });
  async function http(path, opt, signal) { if (settings().offline) throw err('offline'); count++; try { return await fetchFn((/^https?:/.test(path) ? '' : BASE) + path, { ...opt, headers: headers(), signal }); } catch (e) { if (signal?.aborted) throw err('aborted'); throw err('network', scrub(e.message)); } }
  async function fail(r) { let j = {}; try { j = JSON.parse(await r.text()); } catch { /* not JSON */ } const t = j.error?.type || '', m = scrub(j.error?.message || r.statusText); const c = r.status === 401 || r.status === 403 ? 'auth' : r.status === 429 ? 'rate' : r.status === 529 ? 'overloaded' : r.status >= 500 ? 'server' : r.status === 413 ? 'toolarge' : /credit|billing/i.test(m) || r.status === 402 ? 'credit' : 'bad'; return err(c, m, { status: r.status, type: t, after: +(r.headers.get('retry-after') || 0) }); }
  const RETRY = new Set(['rate', 'overloaded', 'server', 'network', 'cut']);

  /** One Messages request with streaming, retries and logging. emit(type, data). */
  async function send(id, { body, meta = {} }, emit) {
    await guard(meta.docs); const ac = new AbortController(); active.set(id, ac); const payload = JSON.stringify({ ...body, stream: true }); const t0 = Date.now(); let last;
    const record = async (status, usage) => { const c = usage ? costOf(body.model, usage, getCfg()) : 0; await db('put', 'requests', { id: id + '-' + Date.now().toString(36), at: t0, doc: (meta.docs || [])[0] || null, kind: meta.kind || '', model: body.model, scope: String(meta.scope || '').slice(0, 300), bytes: Buffer.byteLength(payload), intok: usage ? (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0) : 0, outtok: usage?.output_tokens || 0, cached: usage?.cache_read_input_tokens || 0, cost: c, status, batch: 0 }); return c; };
    try {
      for (let k = 0; k < 6; k++) {
        let usage = null;
        try {
          const r = await http('/v1/messages', { method: 'POST', body: payload }, ac.signal); if (!r.ok) throw await fail(r);
          const out = { content: [], stop: null, usage: {} }; usage = out.usage; let buf = '', ended = false; const dc = new TextDecoder(); const rd = r.body.getReader();
          const on = d => {
            if (d.type === 'message_start') Object.assign(out.usage, d.message.usage);
            else if (d.type === 'content_block_start') { out.content[d.index] = { ...d.content_block }; if (d.content_block.type === 'server_tool_use') out.content[d.index]._j = ''; emit('block', { type: d.content_block.type, name: d.content_block.name }); if (d.content_block.type === 'web_search_tool_result') emit('web', d.content_block.content); }
            else if (d.type === 'content_block_delta') { const b = out.content[d.index], x = d.delta; if (x.type === 'text_delta') { b.text = (b.text || '') + x.text; emit('text', x.text); } else if (x.type === 'input_json_delta') b._j = (b._j || '') + x.partial_json; else if (x.type === 'thinking_delta') b.thinking = (b.thinking || '') + x.thinking; else if (x.type === 'signature_delta') b.signature = (b.signature || '') + x.signature; else if (x.type === 'citations_delta') (b.citations = b.citations || []).push(x.citation); }
            else if (d.type === 'content_block_stop') { const b = out.content[d.index]; if (b && b._j !== undefined) { try { b.input = JSON.parse(b._j || '{}'); } catch { b.input = {}; } delete b._j; if (b.type === 'server_tool_use') emit('query', b.input.query || ''); } }
            else if (d.type === 'message_delta') { Object.assign(out.usage, d.usage || {}); out.stop = d.delta.stop_reason; out.detail = d.delta.stop_details || null; }
            else if (d.type === 'message_stop') ended = true;
            else if (d.type === 'error') throw err(d.error?.type === 'overloaded_error' ? 'overloaded' : d.error?.type === 'rate_limit_error' ? 'rate' : 'server', scrub(d.error?.message));
          };
          try { for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dc.decode(value, { stream: true }); let i; while ((i = buf.search(/\r?\n\r?\n/)) >= 0) { const ev = buf.slice(0, i); buf = buf.slice(i).replace(/^\r?\n\r?\n/, ''); const data = ev.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join(''); if (data) on(JSON.parse(data)); } } } catch (e) { if (ac.signal.aborted) throw err('aborted'); if (e.code) throw e; throw err('cut', scrub(e.message)); }
          if (!ended && !out.stop) throw err('cut');
          const cost = await record(out.stop === 'refusal' ? 'refusal' : 'ok', out.usage); return { content: out.content.filter(Boolean), stop: out.stop, detail: out.detail, usage: out.usage, cost };
        } catch (e) {
          last = e.code ? e : err('server', scrub(e.message)); if (last.code !== 'aborted' || usage) await record(last.code, usage && usage.input_tokens ? usage : null);
          if (!RETRY.has(last.code) || k === 5) throw last; const ms = Math.max(last.after * 1000, Math.min(60000, 1500 * 2 ** k) * (0.8 + Math.random() * 0.4)) * W; emit('retry', { code: last.code, ms, n: k + 1 }); await wait(ms, ac.signal); await guard(meta.docs);
        }
      }
      throw last;
    } finally { active.delete(id); }
  }
  async function simple(path, opt) { let e; for (let k = 0; k < 4; k++) { try { const r = await http(path, opt); if (!r.ok) throw await fail(r); return r; } catch (x) { e = x; if (!RETRY.has(x.code)) throw x; await wait(1500 * 2 ** k * W); } } throw e; }
  return {
    send, cancel(id) { active.get(id)?.abort(); return true; }, cancelAll() { for (const a of active.values()) a.abort(); }, count: () => count, scrub,
    async models() { await guard(); const out = []; let after = ''; for (let i = 0; i < 5; i++) { const j = await (await simple('/v1/models?limit=100' + (after ? '&after_id=' + after : ''), { method: 'GET' })).json(); out.push(...j.data.map(m => ({ id: m.id, name: m.display_name || m.id }))); if (!j.has_more) break; after = j.last_id; } return out; },
    async batchCreate(reqs, meta) { await guard(meta.docs); const j = await (await simple('/v1/messages/batches', { method: 'POST', body: JSON.stringify({ requests: reqs }) })).json(); return { id: j.id, status: j.processing_status }; },
    async batchGet(id) { await guard(); const j = await (await simple('/v1/messages/batches/' + id, { method: 'GET' })).json(); return { id, status: j.processing_status, counts: j.request_counts, url: j.results_url }; },
    async batchCancel(id) { await guard(); await simple('/v1/messages/batches/' + id + '/cancel', { method: 'POST' }); return true; },
    async batchResults(id, meta) {
      await guard(); const s = await (await simple('/v1/messages/batches/' + id, { method: 'GET' })).json(); if (!s.results_url) throw err('bad', 'not ready'); const u = new URL(s.results_url); if (u.origin !== new URL(BASE).origin) throw err('bad', 'unexpected results address'); const txt = await (await simple(u.pathname + u.search, { method: 'GET' })).text(); const out = [];
      for (const l of txt.split('\n')) { if (!l.trim()) continue; const x = JSON.parse(l), m = x.result.message; if (m) { const cost = costOf(m.model, m.usage, getCfg(), true) ?? costOf(meta.model, m.usage, getCfg(), true); await db('put', 'requests', { id: id + '-' + x.custom_id, at: Date.now(), doc: (meta.docs || [])[0] || null, kind: (meta.kind || '') + ' (batch)', model: m.model, scope: meta.scope || '', bytes: meta.bytes?.[x.custom_id] || 0, intok: (m.usage.input_tokens || 0) + (m.usage.cache_creation_input_tokens || 0) + (m.usage.cache_read_input_tokens || 0), outtok: m.usage.output_tokens, cached: m.usage.cache_read_input_tokens || 0, cost, status: m.stop_reason === 'refusal' ? 'refusal' : 'ok', batch: 1 }); out.push({ id: x.custom_id, ok: 1, content: m.content, stop: m.stop_reason, usage: m.usage, cost }); } else out.push({ id: x.custom_id, ok: 0, error: x.result.type, message: scrub(x.result.error?.error?.message || '') }); }
      return out;
    },
  };
};
