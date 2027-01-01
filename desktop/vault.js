// Keys of data sources and MCP servers. Encrypted by the operating system; they never reach the interface, the AI, a log, an export or a backup.
const fs = require('node:fs');
module.exports = function ({ file, safeStorage }) {
  let v = { src: {}, mcp: {} }, secure = false, q = Promise.resolve(); const write = () => (q = q.then(async () => { if (!Object.keys(v.src).length && !Object.keys(v.mcp).length) { fs.rmSync(file, { force: true }); return; } fs.writeFileSync(file, await safeStorage.encryptStringAsync(JSON.stringify(v))); }).catch(() => {}));
  const all = () => { const o = []; const w = x => { if (typeof x === 'string') { if (x.length >= 6) o.push(x); } else if (x && typeof x === 'object') for (const k in x) if (!/^(redirect_uris?|client_name|grant_types|response_types|scope|token_type|client_id_issued_at|issuer|resource)$/.test(k)) w(x[k]); }; w(v); return o.sort((a, b) => b.length - a.length); };
  return {
    load: async () => { try { secure = await safeStorage.isAsyncEncryptionAvailable(); if (secure && fs.existsSync(file)) v = { src: {}, mcp: {}, ...JSON.parse((await safeStorage.decryptStringAsync(fs.readFileSync(file))).result) }; } catch { v = { src: {}, mcp: {} }; } },
    secure: () => secure, get: (k, id) => v[k][id], set: async (k, id, x) => { if (!secure) return false; if (x === undefined || x === null || x === '') delete v[k][id]; else v[k][id] = x; await write(); return true; },
    scrub: s => { let t = String(s ?? ''); for (const k of all()) { t = t.split(k).join('[key]'); const e = encodeURIComponent(k); if (e !== k) t = t.split(e).join('[key]'); } return t; },
  };
};
