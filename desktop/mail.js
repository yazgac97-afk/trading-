// Sends the alarm mails through the user's own mail account. The password is kept encrypted by the operating system and never leaves this file except to the mail server.
const nodemailer = require('nodemailer'); const fs = require('node:fs');
const KIND = e => { const s = String(e.response || e.message || ''); return e.code === 'EAUTH' || e.responseCode === 535 || e.responseCode === 534 ? 'auth' : ['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS', 'ENOTFOUND', 'ECONNREFUSED', 'ECONNRESET'].includes(e.code) ? (/certificate|self.signed|altname/i.test(s) ? 'cert' : 'net') : e.code === 'EENVELOPE' ? 'addr' : 'other'; };
module.exports = function ({ file, safeStorage, get, test }) {
  let pass = null, secure = false;
  const load = async () => { try { secure = await safeStorage.isAsyncEncryptionAvailable(); if (secure && fs.existsSync(file)) pass = (await safeStorage.decryptStringAsync(fs.readFileSync(file))).result; } catch { pass = null; } };
  const setPass = async v => { v = String(v || '').trim(); if (!v) { pass = null; fs.rmSync(file, { force: true }); return true; } if (!secure) return false; if (/^(\w{4}\s){3}\w{4}$/.test(v)) v = v.replace(/\s/g, ''); fs.writeFileSync(file, await safeStorage.encryptStringAsync(v)); pass = v; return true; };
  const scrub = s => { let t = String(s || ''); if (pass) t = t.split(pass).join('[password]').split(Buffer.from(pass).toString('base64')).join('[password]'); return t.slice(0, 240); };
  const ok = () => { const c = get(); return !!(c && c.user && c.host && c.to && pass); };
  const send = async m => {
    const c = get(); if (!ok()) throw Object.assign(new Error('nomail'), { code: 'nomail' }); const port = +c.port || 465, local = test && c.host === '127.0.0.1';
    const T = nodemailer.createTransport({ host: c.host, port, secure: port === 465, requireTLS: !local && port !== 465, ignoreTLS: local, auth: { user: c.user, pass }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 25000, disableFileAccess: true, disableUrlAccess: true, tls: { minVersion: 'TLSv1.2' } });
    try { await T.sendMail({ from: { name: 'Shredder', address: c.user }, to: c.to, subject: m.subject, text: m.text, html: m.html }); return true; } catch (e) { throw Object.assign(new Error(scrub(e.response || e.message)), { code: KIND(e) }); } finally { T.close(); }
  };
  return { load, setPass, send, ok, has: () => !!pass, scrub };
};
