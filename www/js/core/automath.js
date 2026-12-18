/* ===== Auto-math: every number and mathematical symbol in game content is typeset with KaTeX
   Runs after the $…$ / $$…$$ renderer, on the plain-text parts of questions, answer options, feedback, hints,
   explanations, worked solutions, flashcards and laboratory exercises (UI chrome such as clocks, key badges,
   buttons, tables and statistics is left alone).
   · numbers: 1{,}250 · 0.775 · .5 · 12\% · \$12.50 · \pounds 3 · negative numbers
   · fractions a/b → \frac{a}{b} (a chain a/b/c is left as written) · ½ ¼ ¾ ⅓ ⅔ ⅛ …
   · operators × ÷ * + − = < > ≤ ≥ ≈ ± ^ and ratios a:b, inside one expression: 83 × 90 = ?, X > Y, 2^{10}
   · single-letter variables only inside an expression with an operator (“X = 5”, “p < 0.5”), never in prose
   · ranges written 1-6 become 1–6; ordinals (1st, 2nd), identifiers (B2, Q3) and words are untouched
   The source text is kept on each span (data-tex), so the conversion is reversible and idempotent. ===== */
(function (G) {
  'use strict';
  const AM = G.AUTOMATH = {};
  const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+`;
  const UFR = '½¼¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚';
  const RATIO = String.raw`\d+(?:\.\d+)?(?::\d+(?:\.\d+)?)+(?![\d.])`;
  const OPND = String.raw`${RATIO}|(?:[$£€]\s?)?(?:${NUM})(?:%|°)?|[${UFR}]`;
  const VAR = String.raw`(?<![A-Za-z0-9_])[A-Za-z](?![A-Za-z0-9_'’])`;
  const OP = String.raw`<=|>=|!=|[+\-−×÷*/=<>≤≥≈±^≠]`;
  const FN = String.raw`(?<![A-Za-z])(?:E|P|Pr|Var|Cov)[\[(][^\]()\[]{1,20}[\])]`;
  const TERM = String.raw`\(?(?:[−-](?=\d))?(?:${FN}|${OPND}|${VAR})\)?`;
  const RUN = new RegExp(String.raw`(?:(?<![A-Za-z0-9_.,+])[−+-](?=\d))?${TERM}(?:[ \u00a0]*(?:${OP})[ \u00a0]*(?:${TERM}|\?))*`, 'g');
  const UF = { '½': '\\tfrac{1}{2}', '¼': '\\tfrac{1}{4}', '¾': '\\tfrac{3}{4}', '⅓': '\\tfrac{1}{3}', '⅔': '\\tfrac{2}{3}', '⅛': '\\tfrac{1}{8}', '⅜': '\\tfrac{3}{8}', '⅝': '\\tfrac{5}{8}', '⅞': '\\tfrac{7}{8}', '⅕': '\\tfrac{1}{5}', '⅖': '\\tfrac{2}{5}', '⅗': '\\tfrac{3}{5}', '⅘': '\\tfrac{4}{5}', '⅙': '\\tfrac{1}{6}', '⅚': '\\tfrac{5}{6}' };
  const ORD = /^(st|nd|rd|th)\b/i;
  const UNIT = /^(kg|mg|g|km|cm|mm|m|ms|s|sec|secs|min|mins|h|hr|hrs|ml|l|L|bp|bps|x|k|K|M|bn|pm|am)\b/;

  // ---- text → list of [kind, text] segments (kind 'm' = math run, 't' = text)
  AM.split = (s, opt) => {
    const out = []; let last = 0; RUN.lastIndex = 0; let m;
    while ((m = RUN.exec(s))) {
      if (!m[0]) { RUN.lastIndex++; continue; }
      let a = m.index, b = a + m[0].length, run = m[0];
      // balance parentheses at the edges
      const bal = r => (r.match(/\(/g) || []).length - (r.match(/\)/g) || []).length;
      while (run.startsWith('(') && bal(run) > 0) { run = run.slice(1); a++; }
      while (run.endsWith(')') && bal(run) < 0) { run = run.slice(0, -1); b--; }
      // trailing spaces never belong to the run
      while (/\s$/.test(run)) { run = run.slice(0, -1); b--; }
      const before = s[a - 1] || '', after = s.slice(b);
      const isFn = new RegExp('^' + FN).test(run);
      const hasDigit = isFn || /[\d½¼¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚]/.test(run), hasOp = new RegExp(String.raw`[A-Za-z0-9)%?.]\s*(?:${OP})\s*[A-Za-z0-9(?$£€.−-]`).test(run) || /[=<>≤≥≈≠]\s*\?$/.test(run);
      let ok = true;
      if (!hasDigit && !hasOp) ok = false;                         // a lone letter / word piece
      if (!hasDigit && hasOp && !/^[A-Za-z(]/.test(run)) ok = false;
      if (!hasDigit && /^[A-Za-z]\s*\/\s*[A-Za-z]$/.test(run)) ok = false;                 // P/L, A/B testing
      if (/^[A-Za-z]/.test(run) && !hasOp && !isFn) ok = false;
      if (/[A-Za-z0-9_]/.test(before)) ok = false;                 // B2, Q3, x1 …
      // a number glued to letters: ordinals (29th) and units (30kg, 2.5m, 10x) keep the number as maths and the suffix as text; anything else (2D, 4G) stays text
      if (/^[A-Za-z]/.test(after) && !/^[A-Za-z][-‐]/.test(after) && /\d%?$/.test(run) && !UNIT.test(after) && !ORD.test(after)) ok = false;

      if (/^[.,]\d/.test(after)) ok = false;                      // a number cut by an unusual separator
      if (/^:\d{2}\b/.test(run.replace(/^\d{1,2}/, '')) && /^\d{1,2}:\d{2}$/.test(run) && /\b(am|pm|o'clock|time)\b/i.test(after.slice(0, 12))) ok = false;
      if (!ok) continue;
      if (a > last) out.push(['t', s.slice(last, a)]);
      let mr = s.slice(a, b); if (/^€\s?/.test(mr)) { const e = mr.match(/^€\s?/)[0]; out.push(['t', e]); mr = mr.slice(e.length); }   // KaTeX fonts have no € glyph
      out.push(['m', mr]); last = b; RUN.lastIndex = b;
    }
    if (last < s.length) out.push(['t', s.slice(last)]);
    if (opt && opt.nextMath && out.length && out[out.length - 1][0] === 't') {
      const t = out[out.length - 1][1], mm = t.match(/(^|[^A-Za-z0-9_])([A-Za-z]\s*(?:=|<|>|≤|≥|\\le|\\ge))\s*$/);
      if (mm) { const cut = t.length - mm[0].length + mm[1].length; out[out.length - 1][1] = t.slice(0, cut); out.push(['m', t.slice(cut).trim()], ['t', ' ']); }
    }
    return out.filter(x => x[1] !== '');
  };

  // ---- one math run → TeX
  const numTex = n => n.replace(/^\./, '0.').replace(/,(?=\d{3})/g, '{,}');
  AM.tex = run => {
    let s = run.replace(/[\u00a0]/g, ' ').replace(/−/g, '-');
    // chained slashes (dates, a/b/c) keep the slash; a single a/b between plain numbers becomes a fraction
    const slashes = (s.match(/\//g) || []).length;
    const FR = new RegExp(String.raw`(\(?-?(?:${NUM})\)?)\s*\/\s*(\(?-?(?:${NUM})\)?)`, 'g');
    const toks = [];
    const keep = t => { toks.push(t); return '\u0001' + String.fromCharCode(0xE000 + toks.length - 1) + '\u0002'; };
    if (slashes >= 1 && slashes <= 3 && !/\d\/\d+\/\d/.test(s)) s = s.replace(FR, (m0, p, q) => p === q ? m0 : keep(`\\frac{${numTex(p.replace(/^\((.*)\)$/, '$1'))}}{${numTex(q.replace(/^\((.*)\)$/, '$1'))}}`));
    // ranges written without spaces: 1-6 → 1–6
    s = s.replace(new RegExp(String.raw`(\d)-(?=\d)`, 'g'), (m0, d) => `${d}\u0003`);
    s = s.replace(new RegExp(`[${UFR}]`, 'g'), c => keep(UF[c]));
    s = s.replace(new RegExp(String.raw`([$£€])\s?(${NUM})`, 'g'), (_, c, n) => keep((c === '$' ? '\\$' : c === '£' ? '\\pounds ' : '\\text{€}') + numTex(n)));
    s = s.replace(new RegExp(String.raw`(${NUM})`, 'g'), n => keep(numTex(n)));
    s = s.replace(/%/g, '\\%').replace(/°/g, '^{\\circ}');
    s = s.replace(/<=/g, '\\le ').replace(/>=/g, '\\ge ').replace(/!=/g, '\\ne ');
    s = s.replace(/×|\*/g, '\\times ').replace(/÷/g, '\\div ').replace(/≤/g, '\\le ').replace(/≥/g, '\\ge ').replace(/≈/g, '\\approx ').replace(/±/g, '\\pm ').replace(/≠/g, '\\ne ');
    s = s.replace(/\u0003/g, '\\text{–}');
    // exponent: a^b → a^{b}
    s = s.replace(/\^\s*(\u0001[\uE000-\uF8FF]\u0002|[A-Za-z]|\([^)]*\))/g, (_, e) => `^{${e.replace(/^\((.*)\)$/, '$1')}}`);
    s = s.replace(/\s+/g, ' ').trim();
    s = s.replace(/\u0001([\uE000-\uF8FF])\u0002/g, (_, c) => toks[c.charCodeAt(0) - 0xE000]);
    s = s.replace(/(^|[^\\A-Za-z])(Var|Cov|Pr)(?=[\[(])/g, '$1\\operatorname{$2}');
    return s;
  };

  // ---- where it applies
  AM.CONTENT = '.qtext, .qvis, .opts, .opt, .otx, .fbk, .fbk-x, .thint, .hint, .ex-sec, .exw, .expl, .lab-text, .dedlog, #cQ, #lineDrill, .ex-item, .sm-help, .oq, .fc-q, .fc-a, .flash-card, .rev-q, .am-on';
  AM.SKIP = '.katex, .am, kbd, code, pre, script, style, textarea, input, select, option, svg, button.btn, button.tbtn, .tbtn, .okey, .badge, .chip, .clock, .qclock, .k-n, .k-l, .kpi, table, .seg, nav, label, .no-am, [contenteditable], .freqgrid, .sky3, .cand, .tree, .act-row, .fbk-b, .tin, .ans-wrap, .ans-pend, .crumb';
  AM.enabled = () => G.getPref ? G.getPref('autoMath', true) !== false : true;
  const render = tex => { try { return G.katex ? G.katex.renderToString(tex, { throwOnError: false, output: 'html', strict: 'ignore' }) : null; } catch (e) { return null; } };
  const doText = node => {
    const s = node.nodeValue; if (!s || !/[\d½¼¾⅓⅔⅛⅜⅝⅞⅕⅖⅗⅘⅙⅚=<>≤≥×÷±≈]/.test(s)) return;
    const nx = node.nextSibling, nextMath = !!(nx && nx.nodeType === 1 && (nx.classList.contains('katex') || nx.classList.contains('am') || nx.querySelector && nx.querySelector(':scope > .katex')));
    const seg = AM.split(s, { nextMath }); if (!seg.some(x => x[0] === 'm')) return;
    const frag = document.createDocumentFragment();
    seg.forEach(([k, txt]) => {
      if (k === 't') { frag.appendChild(document.createTextNode(txt)); return; }
      const tex = AM.tex(txt), html = render(tex);
      if (!html) { frag.appendChild(document.createTextNode(txt)); return; }
      const sp = document.createElement('span'); sp.className = 'am'; sp.dataset.tex = tex; sp.dataset.src = txt; sp.innerHTML = html; frag.appendChild(sp);
    });
    node.parentNode.replaceChild(frag, node);
  };
  AM.apply = root => {
    if (!root || !AM.enabled() || !G.katex) return;
    const roots = [];
    if (root.matches && root.matches(AM.CONTENT)) roots.push(root);
    if (root.querySelectorAll) root.querySelectorAll(AM.CONTENT).forEach(r => roots.push(r));
    const seen = new Set();
    roots.forEach(r => {
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, { acceptNode: n => (!n.parentElement || n.parentElement.closest(AM.SKIP)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      const list = []; let n; while ((n = w.nextNode())) if (!seen.has(n)) { seen.add(n); list.push(n); }
      list.forEach(doText);
    });
  };
  // plain-text view (for copy, AI context, logs): spans back to their source text
  AM.plain = el => { const c = el.cloneNode(true); c.querySelectorAll('.am').forEach(s => s.replaceWith(document.createTextNode(s.dataset.src || ''))); return c.textContent; };
})(window);
