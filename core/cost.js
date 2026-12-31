export function priceOf(model, cfg) { const P = cfg.prices || {}; if (P[model]) return P[model]; const k = Object.keys(P).filter(x => model.startsWith(x)).sort((a, b) => b.length - a.length)[0]; return k ? P[k] : null; }
/** u: {input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens, server_tool_use:{web_search_requests}} */
export function costOf(model, u, cfg, batch = false) {
  const p = priceOf(model, cfg); if (!p) return null; const i = u.input_tokens || 0, w1 = u.cache_creation?.ephemeral_1h_input_tokens || 0, w = (u.cache_creation_input_tokens || 0) - w1, r = u.cache_read_input_tokens || 0, o = u.output_tokens || 0; const big = p.over && i + w + w1 + r > p.over;
  const c = (i * (big ? p.inOver : p.in) + w * (big ? p.writeOver : p.write) + w1 * 2 * (big ? p.inOver : p.in) + r * (big ? p.readOver : p.read) + o * (big ? p.outOver : p.out)) / 1e6; const s = (u.server_tool_use?.web_search_requests || 0) * (cfg.webSearchPer1000 || 0) / 1000; return c * (batch ? cfg.batchFactor ?? 1 : 1) + s;
}
export const tokensOf = (chars, cfg) => Math.ceil(chars / (cfg.charsPerToken || 2.5));
