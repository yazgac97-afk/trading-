/* ===== Utility layer: randomness, maths, fractions, answer checking ===== */
(function (G) {
  'use strict';
  const U = {};

  // ---------- random (seedable, deterministic) ----------
  // mulberry32: fast 32-bit PRNG. U.rand is the single source of randomness for all generators.
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let _rng = mulberry((Date.now() ^ (Math.random() * 4294967296)) >>> 0);
  U.rand = () => _rng();
  U.newSeed = () => (Math.floor(Math.random() * 4294967296) ^ Date.now()) >>> 0;
  // run fn with a deterministic RNG seeded by `seed`, restore afterwards
  U.withSeed = (seed, fn) => { const prev = _rng; _rng = mulberry(seed >>> 0); try { return fn(); } finally { _rng = prev; } };
  U.ri = (a, b) => Math.floor(U.rand() * (b - a + 1)) + a;          // int in [a,b]
  U.pick = arr => arr[Math.floor(U.rand() * arr.length)];
  U.shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(U.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  U.sample = (arr, k) => U.shuffle(arr).slice(0, k);
  U.chance = p => U.rand() < p;
  U.uid = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  // stable 53-bit string hash (cyrb53)
  U.hash = (str, seed = 0) => { let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed; for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).slice(0, 9); };

  // ---------- integer maths ----------
  U.gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  U.lcm = (a, b) => a / U.gcd(a, b) * b;
  U.fact = n => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  U.C = (n, k) => { if (k < 0 || k > n) return 0; k = Math.min(k, n - k); let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); };
  U.P = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r *= (n - i); return r; };
  U.isPrime = n => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
  U.primes = n => { const r = []; for (let i = 2; r.length < n; i++) if (U.isPrime(i)) r.push(i); return r; };
  U.nextPrime = n => { let k = n + 1; while (!U.isPrime(k)) k++; return k; };
  U.derange = n => { if (n === 0) return 1; if (n === 1) return 0; let a = 1, b = 0; for (let i = 2; i <= n; i++) { const c = (i - 1) * (a + b); a = b; b = c; } return b; };
  U.sum = arr => arr.reduce((s, x) => s + x, 0);
  U.range = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
  U.round = (x, d) => { const m = Math.pow(10, d); return Math.round((x + Number.EPSILON * Math.sign(x)) * m) / m; };
  U.fix = (x, d) => U.round(x, d).toFixed(d);
  U.harm = n => { let s = 0; for (let i = 1; i <= n; i++) s += 1 / i; return s; };

  // ---------- fractions (exact, Number based, small denominators) ----------
  class Fr {
    constructor(n, d = 1) { if (d < 0) { n = -n; d = -d; } const g = U.gcd(n, d) || 1; this.n = n / g; this.d = d / g; }
    static of(x) { return x instanceof Fr ? x : new Fr(x, 1); }
    add(o) { o = Fr.of(o); return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { o = Fr.of(o); return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { o = Fr.of(o); return new Fr(this.n * o.n, this.d * o.d); }
    div(o) { o = Fr.of(o); return new Fr(this.n * o.d, this.d * o.n); }
    val() { return this.n / this.d; }
    eq(o) { o = Fr.of(o); return this.n === o.n && this.d === o.d; }
    toString() { return this.d === 1 ? String(this.n) : this.n + '/' + this.d; }
    tex() { if (this.d === 1) return String(this.n); return (this.n < 0 ? '-' : '') + '\\frac{' + Math.abs(this.n) + '}{' + this.d + '}'; }
  }
  U.Fr = Fr;
  U.fr = (n, d) => new Fr(n, d);

  // best rational approximation (for displaying computed probabilities)
  U.toFrac = (x, maxDen = 100000) => {
    let [h1, h0, k1, k0] = [1, 0, 0, 1]; let b = x;
    for (let i = 0; i < 64; i++) {
      const a = Math.floor(b); const h2 = a * h1 + h0; const k2 = a * k1 + k0;
      if (k2 > maxDen) break; [h0, h1, k0, k1] = [h1, h2, k1, k2];
      if (Math.abs(x - h1 / k1) < 1e-12) break; b = 1 / (b - a); if (!isFinite(b)) break;
    }
    return new Fr(h1, k1);
  };

  // ---------- parsing user answers ----------
  // returns number or null. accepts "3/7", "0.43", "43%", "-12", "1 1/2", "1,234"
  U.parseNum = s => {
    if (s == null) return null; s = String(s).trim().replace(/\s+/g, ' ').replace(/,/g, '').replace(/^\$/, '').replace(/−/g, '-');
    if (s === '') return null;
    let m;
    if ((m = s.match(/^(-?\d+)\s+(\d+)\/(\d+)$/))) { const w = +m[1]; const f = +m[2] / +m[3]; return w < 0 ? w - f : w + f; }
    if ((m = s.match(/^(-?\d*\.?\d+)\s*\/\s*(-?\d*\.?\d+)$/))) { const d = +m[2]; return d === 0 ? null : +m[1] / d; }
    if ((m = s.match(/^(-?\d*\.?\d+)\s*%$/))) return +m[1] / 100;
    if ((m = s.match(/^-?\d*\.?\d+(e-?\d+)?$/i))) return +s;
    return null;
  };
  U.parseFracStrict = s => { const m = String(s).trim().match(/^(-?\d+)\s*\/\s*(\d+)$/); return m ? new Fr(+m[1], +m[2]) : null; };

  // checker factories ------------------------------------------------------
  // Every checker carries a JSON-serialisable `.spec`, so a question instance can be stored and re-checked later.
  const mk = (spec, fn) => { fn.spec = spec; return fn; };
  // exact numeric value (fraction or decimal accepted). tol: absolute tolerance for decimals
  U.chkNum = (target, opts = {}) => {
    const t = typeof target === 'object' && target instanceof Fr ? target.val() : target;
    const tol = opts.tol != null ? opts.tol : (Number.isInteger(t) ? 1e-9 : Math.max(1e-9, Math.abs(t) * 1e-6));
    return mk({ k: 'num', t, tol, fracOnly: !!opts.fracOnly, dp: opts.dp == null ? null : opts.dp }, input => {
      if (opts.fracOnly) { const f = U.parseFracStrict(input); if (f) return Math.abs(f.val() - t) <= 1e-9; const v = U.parseNum(input); return v != null && Number.isInteger(t) && Math.abs(v - t) < 1e-9; }
      const v = U.parseNum(input); if (v == null) return false;
      if (opts.dp != null && !/\//.test(String(input))) return Math.abs(v - t) <= 0.5 * Math.pow(10, -opts.dp) + 1e-9; // rounded decimal
      return Math.abs(v - t) <= tol;
    });
  };
  // probability-style answer: fraction exact, or decimal correct to its stated precision (min dpTol places)
  U.chkProb = (target, dpTol = 2) => {
    const t = target instanceof Fr ? target.val() : target;
    return mk({ k: 'prob', t, dpTol }, input => {
      const s = String(input).trim(); const v = U.parseNum(s); if (v == null) return false;
      if (/\//.test(s)) return Math.abs(v - t) < 1e-9;
      const m = s.match(/\.(\d+)/); const dp = m ? m[1].length : 0;
      if (dp >= 6) return Math.abs(v - t) < 1e-6;
      return Math.abs(v - t) <= Math.max(0.5 * Math.pow(10, -Math.max(dp, dpTol)), 1e-9) + 1e-12;
    });
  };
  U.chkStr = target => mk({ k: 'str', t: String(target) }, input => String(input).trim().toLowerCase().replace(/\s+/g, '') === String(target).toLowerCase().replace(/\s+/g, ''));
  // HH:MM — accepts 7:05, 07:05, 0705
  U.chkTime = target => mk({ k: 'time', t: String(target) }, input => { const n = s => { const m = String(s).trim().match(/^(\d{1,2})[:.]?(\d{2})$/); return m ? (+m[1]) * 60 + (+m[2]) : null; }; const a = n(input), b = n(target); return a != null && a === b; });
  // rebuild a checker from its stored spec
  U.chkFromSpec = sp => { if (!sp) return () => false; if (sp.k === 'num') return U.chkNum(sp.t, { tol: sp.tol, fracOnly: sp.fracOnly, dp: sp.dp == null ? undefined : sp.dp }); if (sp.k === 'prob') return U.chkProb(sp.t, sp.dpTol); if (sp.k === 'time') return U.chkTime(sp.t); return U.chkStr(sp.t); };
  // human-readable tolerance rule (shown in Coach mode / explanations)
  U.chkRule = sp => { if (!sp) return ''; if (sp.k === 'num') return sp.dp != null ? 'decimal rounded to ' + sp.dp + ' d.p.' : (Number.isInteger(sp.t) ? 'exact integer' : 'exact value (±' + sp.tol.toExponential(0) + ')'); if (sp.k === 'prob') return 'exact fraction, or a decimal correct to its last shown digit (at least ' + sp.dpTol + ' d.p.)'; if (sp.k === 'time') return 'HH:MM'; return 'exact text'; };

  // ---------- option builders ----------
  // build distinct numeric distractors around a correct value
  U.numOptions = (correct, count, makeWrong, fmt = x => String(x)) => {
    const out = [fmt(correct)]; let guard = 0;
    while (out.length < count && guard++ < 500) {
      const w = makeWrong(); const s = fmt(w);
      if (w == null || (typeof w === 'number' && !isFinite(w))) continue;
      if (!out.includes(s)) out.push(s);
    }
    let k = 1; while (out.length < count) { const s = fmt(typeof correct === 'number' ? correct + k * (U.chance(.5) ? 1 : -1) * (Number.isInteger(correct) ? 1 : 0.01) : correct + '' + k); if (!out.includes(s)) out.push(s); k++; }
    const sh = U.shuffle(out); return { options: sh, answer: sh.indexOf(fmt(correct)) };
  };
  U.optsFromList = (correctStr, wrongs, count) => {
    const set = [correctStr]; for (const w of U.shuffle(wrongs)) { if (set.length >= count) break; if (!set.includes(w)) set.push(w); }
    const sh = U.shuffle(set); return { options: sh, answer: sh.indexOf(correctStr) };
  };
  U.nearInts = (c, spread = 10) => () => { let w; do { w = c + U.ri(-spread, spread); } while (w === c); return w; };
  U.nearDec = (c, dp, spread) => () => U.round(c + (U.ri(1, 12) * (U.chance(.5) ? 1 : -1)) * spread, dp);

  // ---------- formatting ----------
  U.money = (x, cur = '$') => cur + Number(x).toLocaleString('en-US');
  U.ordinal = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  U.esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  U.nf = x => Number(x).toLocaleString('en-US');
  U.dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  U.letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  U.shiftWord = (w, fn) => w.split('').map((c, i) => U.letters[((U.letters.indexOf(c) + fn(i)) % 26 + 26) % 26]).join('');

  // number word
  const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  U.word = n => ones[n] || String(n);

  G.U = U;
})(window);
