// Connections to MCP servers: over the web (with or without sign-in) or as a program on this computer. The app is the client, so servers and keys stay between this computer and the server.
const { Client } = require('@modelcontextprotocol/sdk/client/index.js'); const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js'); const { SSEClientTransport } = require('@modelcontextprotocol/sdk/client/sse.js'); const { UnauthorizedError } = require('@modelcontextprotocol/sdk/client/auth.js');
const E = (code, m) => Object.assign(new Error(m || code), { code });
/** host: {fetchFn, stdio(s, env), wait(port-free redirect) -> {redirect, code(), close()}, open(url)} */
module.exports = function ({ vault, servers, offline, version, log, host, changed = () => {}, noEval }) {
  const live = new Map(), st = new Map(), busy = new Map(); const conf = id => servers().find(s => s.id === id); const say = (id, x) => { st.set(id, { ...(st.get(id) || {}), ...x }); changed(); };
  const keep = async (id, x) => vault.set('mcp', id, { ...(vault.get('mcp', id) || {}), ...x });
  const auth = (id, redirect, open) => { const g = k => vault.get('mcp', id)?.[k]; return {
    get redirectUrl() { return redirect; }, get clientMetadata() { return { client_name: 'Shredder', redirect_uris: [redirect], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' }; },
    clientInformation: () => { const c = g('client'); return c && g('redirect') === redirect ? c : undefined; }, saveClientInformation: c => keep(id, { client: c, redirect }), tokens: () => g('tokens'), saveTokens: t => keep(id, { tokens: { ...t, at: Date.now() } }), saveCodeVerifier: v => keep(id, { verifier: v }), codeVerifier: () => g('verifier') || '', redirectToAuthorization: u => { if (!open) throw E('login'); return open(String(u)); },
    invalidateCredentials: w => keep(id, { ...(w === 'all' || w === 'client' ? { client: undefined } : {}), ...(w === 'all' || w === 'tokens' ? { tokens: undefined } : {}), ...(w === 'all' || w === 'verifier' ? { verifier: undefined } : {}) }),
  }; };
  const make = () => new Client({ name: 'Shredder', version }, { capabilities: {}, ...(noEval ? { jsonSchemaValidator: { getValidator: () => v => ({ valid: true, data: v, errorMessage: undefined }) } } : {}) }); // the phone's page may not compile code, which the standard checker does
  async function open(s, ask) {
    const sec = vault.get('mcp', s.id) || {}; if (s.kind === 'cmd') { if (!host.stdio) throw E('nocmd'); const c = make(), t = host.stdio(s, sec.env || {}); await c.connect(t, { timeout: 60000 }); return c; }
    const u = new URL(s.url), headers = { ...(sec.token ? { Authorization: 'Bearer ' + sec.token } : {}), ...(sec.headers || {}) }, own = Object.keys(headers).length; let box = null; const T = (Cls, p) => new Cls(u, { requestInit: { headers }, fetch: host.fetchFn, ...(own ? {} : { authProvider: p }) });
    const red = sec.redirect || 'http://127.0.0.1:41731/done'; let p = auth(s.id, red, null); if (ask && !own) { box = await host.wait(); p = auth(s.id, box.redirect, x => { say(s.id, { state: 'browser' }); return host.open(x); }); }
    try {
      const go = async Cls => { let t = T(Cls, p), c = make(); try { await c.connect(t, { timeout: 30000 }); return c; } catch (e) { if (!(e instanceof UnauthorizedError) || !box) throw e; const code = await box.code(); await t.finishAuth(code); t = T(Cls, p); c = make(); await c.connect(t, { timeout: 30000 }); return c; } };
      try { return await go(StreamableHTTPClientTransport); } catch (e) { if ([404, 405, 406, 415].includes(e.code)) return await go(SSEClientTransport); throw e; }
    } catch (e) { if (e instanceof UnauthorizedError || e.code === 'login' || e.code === 401 || e.code === 403) throw E(own ? 'auth' : 'login', e.message); throw e; } finally { box?.close(); }
  }
  const why = e => (['login', 'auth', 'offline', 'nocmd', 'late', 'closed'].includes(e.code) ? e.code : e.code === 'ENOENT' ? 'missing' : /ERR_|fetch failed|ECONN|ENOTFOUND|network/i.test(e.message) ? 'network' : 'error');
  /** One live connection per server, made when first needed. ask: the user is there and may sign in. */
  function connect(id, ask) {
    if (live.has(id) && !ask) return Promise.resolve(live.get(id)); if (busy.has(id)) return busy.get(id); const p = (async () => {
      const s = conf(id); if (!s) throw E('closed'); if (offline()) { say(id, { state: 'off', why: 'offline' }); throw E('offline'); } say(id, { state: 'busy', why: '', msg: '' }); await drop(id, 1); try {
        const c = await open(s, ask); const tools = []; let cur; do { const r = await c.listTools(cur ? { cursor: cur } : {}, { timeout: 30000 }); tools.push(...r.tools); cur = r.nextCursor; } while (cur && tools.length < 400); const x = { c, tools, at: Date.now() }; c.onclose = () => { if (live.get(id) === x) { live.delete(id); say(id, { state: 'idle' }); } }; c.onerror = () => {}; live.set(id, x); const i = c.getServerVersion?.(); say(id, { state: 'on', n: tools.length, title: i?.title || i?.name || '', tools: tools.map(t => ({ name: t.name, title: t.title || t.annotations?.title || '', ro: t.annotations?.readOnlyHint === true })) }); return x;
      } catch (e) { const m = vault.scrub(e.message || '').slice(0, 240); log('mcp ' + why(e) + ' ' + m.slice(0, 120)); say(id, { state: 'bad', why: why(e), msg: m }); throw E(why(e), m); }
    })(); busy.set(id, p); p.catch(() => {}).finally(() => busy.delete(id)); return p;
  }
  async function drop(id, quiet) { const x = live.get(id); live.delete(id); if (x) { try { await x.c.close(); } catch { /* gone */ } if (!quiet) say(id, { state: 'idle' }); } }
  return {
    list: () => servers().map(s => ({ ...s, ...(st.get(s.id) || { state: 'idle' }), signed: !!vault.get('mcp', s.id)?.tokens, secret: !!(vault.get('mcp', s.id)?.token || vault.get('mcp', s.id)?.headers || vault.get('mcp', s.id)?.env) })), connect: async id => { await connect(id, true); return true; }, drop,
    /** Tools of every server that is switched on; a server that does not answer is left out. */
    tools: async () => { const o = []; await Promise.all(servers().filter(s => s.on !== false).map(async s => { try { const x = await Promise.race([connect(s.id), new Promise((r, j) => setTimeout(() => j(new Error('slow')), 9000))]); for (const t of x.tools) o.push({ sid: s.id, server: s.name, name: t.name, title: t.title || t.annotations?.title || '', description: t.description || '', schema: t.inputSchema, ro: t.annotations?.readOnlyHint === true }); } catch { /* shown in the settings */ } })); return o; },
    call: async (id, name, args) => { let x = await connect(id); const run = () => x.c.callTool({ name, arguments: args || {} }, undefined, { timeout: 90000, resetTimeoutOnProgress: true }); let r; try { r = await run(); } catch (e) { if (e.code === -32602 || e.code === -32601 || e.code === -32603) throw E('tool', vault.scrub(e.message).slice(0, 400)); /* A step that changes something is never sent twice: it may already have been carried out. */ if (x.tools.find(t => t.name === name)?.annotations?.readOnlyHint !== true && ![401, 404].includes(e.code)) throw E(why(e), vault.scrub(e.message).slice(0, 300) + ' (It is not known whether the step was carried out.)'); live.delete(id); try { x = await connect(id); r = await run(); } catch (e2) { throw E(why(e2), vault.scrub(e2.message).slice(0, 400)); } } const text = (r.content || []).map(c => c.type === 'text' ? c.text : c.type === 'resource' && c.resource?.text ? c.resource.text : c.type === 'resource_link' ? c.uri : `[${c.type}]`).join('\n'); return { text: vault.scrub(text || (r.structuredContent ? JSON.stringify(r.structuredContent) : '')), bad: !!r.isError }; },
    forget: async id => { await drop(id, 1); st.delete(id); await vault.set('mcp', id, null); changed(); }, closeAll: () => Promise.all([...live.keys()].map(id => drop(id, 1))),
  };
};
