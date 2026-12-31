// Starts the small Python helper that talks to the Bloomberg Terminal on this computer, and keeps it only while it is needed.
const { spawn } = require('node:child_process'); const fs = require('node:fs'), path = require('node:path');
const bad = (code, why) => Object.assign(new Error(why || code), { code });
module.exports = function ({ script, log, idle = 90000, fake }) {
  let p = null, ready = null, seq = 0, timer = null, good = null, info = null; const wait = new Map();
  const places = () => {
    if (fake) return [fake]; const L = [['python', []], ['py', ['-3']], ['python3', []]]; const la = process.env.LOCALAPPDATA, dirs = [la && path.join(la, 'Programs', 'Python'), process.env.ProgramFiles, 'C:\\'].filter(Boolean);
    for (const d of dirs) { try { for (const n of fs.readdirSync(d).filter(n => /^Python3\d*(-32)?$/i.test(n)).sort().reverse()) { const e = path.join(d, n, 'python.exe'); if (fs.existsSync(e)) L.push([e, []]); } } catch { /* not there */ } } return L;
  };
  const stop = () => { clearTimeout(timer); const q = p; p = null; ready = null; if (q) { try { q.stdin.end(); } catch { /* gone */ } setTimeout(() => { try { q.kill(); } catch { /* gone */ } }, 1500).unref?.(); } };
  const start1 = ([exe, args]) => new Promise((res, rej) => {
    let c, buf = '', up = false; const no = (code, why) => { if (up) return; up = true; clearTimeout(t); try { c?.kill(); } catch { /* gone */ } rej(bad(code, why)); }; const t = setTimeout(() => no('slowpy'), 20000);
    try { c = spawn(exe, [...args, '-u', script], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }); } catch (e) { return no('nopython', e.message); }
    c.on('error', e => no('nopython', e.message)); c.stdin.on('error', () => {});
    c.on('exit', () => { no('nopython', 'exit'); if (p === c) { p = null; ready = null; for (const w of wait.values()) w[1](bad('helper')); wait.clear(); } });
    c.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); let m; try { m = JSON.parse(l); } catch { continue; } if ('hello' in m) { if (!m.hello) return no('noblpapi', m.why); up = true; clearTimeout(t); info = { blpapi: m.blpapi, python: m.python }; res(c); continue; } const w = wait.get(m.id); if (!w) continue; wait.delete(m.id); m.code ? w[1](bad(m.code, m.why)) : w[0](m.r); } });
  });
  const start = async () => { let worst = null; for (const x of good ? [good] : places()) { try { const c = await start1(x); good = x; p = c; return; } catch (e) { if (!worst || e.code === 'noblpapi') worst = e; } } good = null; log('bbg ' + worst.code); throw worst; };
  const call = async (op, a) => {
    if (!p) await (ready ??= start().catch(e => { ready = null; throw e; })); clearTimeout(timer); timer = setTimeout(stop, idle); timer.unref?.(); const id = ++seq;
    return new Promise((r, j) => { const t = setTimeout(() => { if (wait.delete(id)) { j(bad('slow')); stop(); } }, 30000); const end = f => v => { clearTimeout(t); f(v); }; wait.set(id, [end(r), end(j)]); try { p.stdin.write(JSON.stringify({ id, op, a }) + '\n'); } catch (e) { wait.delete(id); end(j)(bad('helper', e.message)); } });
  };
  return { ref: (secs, fields) => call('ref', { secs, fields }), search: (q, max) => call('search', { q, max }), test: async () => { await call('test', {}); return info; }, stop };
};
