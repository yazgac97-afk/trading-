/* ===== Question bank: seeded generation, validation, canonical identity, repetition control =====
   Every question that reaches the user passes through QB.make(). It gets:
   - a seed (so the exact instance can be rebuilt / reviewed / replayed)
   - a canonical id (normalised text + options + answer) and a structural id (template + sorted numbers)
   - validation (solvable, finite, unique options, correct option in range, typed answer self-checks)
   - repetition control against a persistent history (last 1,500 ids per pool)                       */
(function (G) {
  'use strict';
  const U = G.U;
  const QB = {}; G.QB = QB;
  const HIST_MAX = 1500;
  const strip = s => String(s == null ? '' : s).replace(/<svg[\s\S]*?<\/svg>/g, '[fig]').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  QB.strip = strip;
  const nums = s => (strip(s).match(/-?\d+(\.\d+)?/g) || []).map(Number).sort((a, b) => a - b).join(',');

  // ---------- persistent history (localStorage, small) ----------
  const hk = pool => 'oa2.hist.' + pool;
  const histGet = pool => { try { return JSON.parse(localStorage.getItem(hk(pool)) || '[]'); } catch (e) { return []; } };
  const histPut = (pool, arr) => { try { localStorage.setItem(hk(pool), JSON.stringify(arr.slice(-HIST_MAX))); } catch (e) { } };
  QB.historySize = pool => histGet(pool).length;
  QB.clearHistory = pool => { try { localStorage.removeItem(hk(pool)); } catch (e) { } };

  // ---------- validation ----------
  const BAD = /\b(NaN|undefined|Infinity|null)\b/;
  QB.validate = q => {
    const errs = [];
    if (!q || !q.q || !strip(q.q)) errs.push('empty question');
    const txt = [q.q, q.sol, q.answerText].concat(q.options || []).map(strip).join(' | ');
    if (BAD.test(txt)) errs.push('non-finite or undefined value in text');
    if (q.kind === 'mcq') {
      if (!Array.isArray(q.options) || q.options.length < 2) errs.push('fewer than 2 options');
      else {
        if (!(q.answer >= 0 && q.answer < q.options.length)) errs.push('answer index out of range');
        // options are compared by value as well as text: "$\frac5{36}$" and "$\frac{5}{36}$", or "0.50" and "0.5", are the same option
        const canon = o => { let t = strip(o).toLowerCase().replace(/\$/g, '').replace(/\\[dt]?frac\s*(?:\{([^{}]+)\}|(\d))\s*(?:\{([^{}]+)\}|(\d))/g, (_, a, b, c, d) => `(${a || b})/(${c || d})`).replace(/\s+/g, '');
          if (/^[-+]?[\d.()/]+$/.test(t) && /\d/.test(t)) { try { const v = Function('"use strict";return (' + t + ')')(); if (isFinite(v)) return 'v:' + (+v.toPrecision(12)); } catch (e) { } } return t; };
        const norm = q.options.map(o => q.optStyle === 'img' ? o : canon(o));
        if (new Set(norm).size !== norm.length) errs.push('duplicate options');
      }
    } else if (q.kind === 'typed') {
      if (!q.chk) errs.push('no checker');
      else { const ok = U.chkFromSpec(q.chk)(String(q.answerText).split(' ')[0]); if (!ok) errs.push('answer does not satisfy its own checker'); }
    }
    return errs;
  };

  // ---------- normalise a freshly generated question into a serialisable instance ----------
  // A "$" that opens currency ("borrow $250 with …") is not a math delimiter: it would pair with the next "$" and typeset
  // the prose in between. Currency amounts become small formulas ($\$250$); real $…$ formulas are left untouched.
  const prose = c => /\b[a-zA-Z]{4,}\b/.test(c.replace(/\\text\{[^}]*\}|\\operatorname\{[^}]*\}|\\[a-zA-Z]+/g, ' ')) || /[.!?]\s+[A-Z]/.test(c);
  QB.fixCurrency = s => {
    if (typeof s !== 'string' || s.indexOf('$') < 0) return s;
    let out = '', i = 0; const n = s.length;
    const nextDollar = k => { for (let j = k; j < n; j++) { if (s[j] === '\\') { j++; continue; } if (s[j] === '$') return j; } return -1; };
    while (i < n) {
      const c = s[i];
      if (c === '\\') { out += s.slice(i, i + 2); i += 2; continue; }
      if (c !== '$') { out += c; i++; continue; }
      if (s[i + 1] === '$') { const j = s.indexOf('$$', i + 2); if (j > 0) { out += s.slice(i, j + 2); i = j + 2; continue; } }
      const j = nextDollar(i + 1);
      if (j > i + 1) { const inner = s.slice(i + 1, j); if (!prose(inner) && !/^\d[\d,.]*\s+[a-zA-Z]/.test(inner) && !/\s$/.test(inner) && !/^\d[\d,.]*[,;]\s/.test(inner)) { out += s.slice(i, j + 1); i = j + 1; continue; } }
      const m = /^\$(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)/.exec(s.slice(i));
      if (m) { out += '$\\$' + m[1].replace(/,(?=\d{3})/g, '{,}') + '$'; i += m[0].length; continue; }
      out += '\\$'; i++;
    }
    return out;
  };
  QB.normalise = (q, meta) => {
    q.q = QB.fixCurrency(q.q); if (q.sol) q.sol = QB.fixCurrency(q.sol);
    if (Array.isArray(q.options) && q.optStyle !== 'img') q.options = q.options.map(QB.fixCurrency);
    if (q.check && !q.chk) q.chk = q.check.spec || null;
    delete q.check;
    q.family = q.family || q.gen || meta.family;
    q.pool = meta.pool;
    q.seed = meta.seed;
    q.diff = q.diff || meta.diff || 2;
    q.cid = U.hash([q.kind, strip(q.q), (q.options || []).map(strip).join('|'), q.answer, q.answerText || ''].join('#'));
    q.sid = U.hash([q.family, nums(q.q)].join('#'));
    return q;
  };
  // runtime checker for typed answers
  QB.checker = q => q.chk ? U.chkFromSpec(q.chk) : (typeof q.check === 'function' ? q.check : () => false);

  // ---------- make: generate one validated, non-repeated instance ----------
  // producer: () => raw question (uses U.rand); pool: repetition pool key; family: template id
  QB.stats = { made: 0, rejected: 0, repeats: 0 };
  QB.make = (producer, opts = {}) => {
    const pool = opts.pool || opts.family || 'misc'; const hist = opts.noHistory ? [] : histGet(pool); const seen = new Set(hist);
    const avoid = opts.avoid || new Set();
    let best = null;
    for (let attempt = 0; attempt < (opts.tries || 14); attempt++) {
      const seed = opts.seed != null && attempt === 0 ? opts.seed : U.newSeed();
      let q; try { q = U.withSeed(seed, producer); } catch (e) { QB.stats.rejected++; continue; }
      if (!q) { QB.stats.rejected++; continue; }
      q = QB.normalise(q, { pool, seed, family: opts.family, diff: opts.diff });
      q.recipe = opts.recipe || null;
      const errs = QB.validate(q); if (errs.length) { QB.stats.rejected++; if (opts.onReject) opts.onReject(q, errs); continue; }
      const repeated = seen.has(q.cid) || seen.has('s' + q.sid) || avoid.has(q.cid) || avoid.has('s' + q.sid);
      if (!repeated || opts.seed != null) { best = q; break; }
      QB.stats.repeats++; if (!best) best = q; // keep the first valid one as fallback when the pool is exhausted
    }
    if (!best) return null;
    if (!opts.noHistory) { hist.push(best.cid, 's' + best.sid); histPut(pool, hist); }
    avoid.add(best.cid); avoid.add('s' + best.sid);
    QB.stats.made++;
    return best;
  };
  // rebuild an exact instance from its recipe + seed (used for "retry this question")
  QB.rebuild = q => { if (!q.recipe) return JSON.parse(JSON.stringify(q)); const r = QB.recipe(q.recipe); return QB.make(r.producer, { pool: q.pool, family: q.family, seed: q.seed, noHistory: true, recipe: q.recipe, tries: 1 }) || JSON.parse(JSON.stringify(q)); };

  // ---------- recipes: serialisable descriptions of a producer ----------
  // ['gen', name] | ['dp4', pname, dp] | ['frac', pname] | ['typed', pname, style] | ['abc', kind]
  QB.recipe = rc => {
    const [k, a, b] = rc;
    if (k === 'gen') return { producer: () => G.GEN[a](), family: a };
    if (k === 'dp4') return { producer: () => G.asDp4(a, b), family: 'p_' + a };
    if (k === 'frac') return { producer: () => G.asFracMcq(a), family: 'p_' + a };
    if (k === 'typed') return { producer: () => G.asTyped(a, b), family: 'p_' + a };
    throw new Error('unknown recipe ' + k);
  };
  QB.fromRecipe = (rc, pool, avoid, seed) => { const r = QB.recipe(rc); return QB.make(r.producer, { pool: pool || r.family, family: r.family, recipe: rc, avoid, seed }); };
  // n questions cycling through a list of recipes without immediate repetition
  // Practice sessions (family drills, labs, library drills, skill training) were short (5–15 questions).
  // Their length is now scaled by the "Practice length" setting: short ×1, standard ×2 (default), long ×3, marathon ×5.
  // Explicit counts chosen by the user (custom tests, speed builder, 30+ question drills) are not scaled.
  QB.PRACTICE_POOLS = new Set(['practice', 'lab', 'library']);
  QB.LEN = { short: 1, standard: 2, long: 3, marathon: 5 };
  QB.scaleN = (n, pool) => { if (!QB.PRACTICE_POOLS.has(pool) || n >= 30) return n; const f = QB.LEN[G.getPref ? G.getPref('practiceLen', 'standard') : 'standard'] || 2; return Math.max(1, Math.round(n * f)); };
  QB.fromRecipes = (list, n, pool, avoid = new Set()) => { n = QB.scaleN(n, pool); const out = []; let bag = []; let guard = 0; while (out.length < n && guard++ < n * 4) { if (!bag.length) bag = U.shuffle(list); const q = QB.fromRecipe(bag.pop(), pool, avoid); if (q) out.push(q); } return out; };
})(window);
