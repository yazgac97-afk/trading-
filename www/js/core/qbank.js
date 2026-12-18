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
        const norm = q.options.map(o => q.optStyle === 'img' ? o : strip(o).toLowerCase());
        if (new Set(norm).size !== norm.length) errs.push('duplicate options');
      }
    } else if (q.kind === 'typed') {
      if (!q.chk) errs.push('no checker');
      else { const ok = U.chkFromSpec(q.chk)(String(q.answerText).split(' ')[0]); if (!ok) errs.push('answer does not satisfy its own checker'); }
    }
    return errs;
  };

  // ---------- normalise a freshly generated question into a serialisable instance ----------
  QB.normalise = (q, meta) => {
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
  QB.fromRecipes = (list, n, pool, avoid = new Set()) => { const out = []; let bag = []; let guard = 0; while (out.length < n && guard++ < n * 4) { if (!bag.length) bag = U.shuffle(list); const q = QB.fromRecipe(bag.pop(), pool, avoid); if (q) out.push(q); } return out; };
})(window);
