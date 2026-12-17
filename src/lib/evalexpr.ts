// Safe arithmetic evaluator used to verify AI-generated answers deterministically (no eval, no code).
// Supports + − × · ÷ / ^ %, parentheses, unary minus, n!, constants pi and e, and
// sqrt ln log exp abs floor ceil round, C(n,k) / nCr, P(n,k) / nPr, min, max.
type Tok = { t: 'num'; v: number } | { t: 'op'; v: string } | { t: 'id'; v: string } | { t: 'lp' } | { t: 'rp' } | { t: 'comma' } | { t: 'bang' };

function lex(src: string): Tok[] {
  const s = src.replace(/−/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/\s+/g, '').replace(/(\d),(\d{3})(?!\d)/g, '$1$2');
  const out: Tok[] = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; if (s[j] === 'e' && /[-+\d]/.test(s[j + 1] ?? '')) { j += 2; while (/\d/.test(s[j] ?? '')) j++; }
      const v = Number(s.slice(i, j)); if (!Number.isFinite(v)) throw new Error('bad number'); out.push({ t: 'num', v }); i = j; continue; }
    if (/[a-zA-Z]/.test(c)) { let j = i; while (j < s.length && /[a-zA-Z0-9]/.test(s[j])) j++; out.push({ t: 'id', v: s.slice(i, j).toLowerCase() }); i = j; continue; }
    if ('+-*/^%'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    if (c === '(' || c === '[') { out.push({ t: 'lp' }); i++; continue; }
    if (c === ')' || c === ']') { out.push({ t: 'rp' }); i++; continue; }
    if (c === ',') { out.push({ t: 'comma' }); i++; continue; }
    if (c === '!') { out.push({ t: 'bang' }); i++; continue; }
    throw new Error(`unexpected "${c}"`);
  }
  return out;
}
const fact = (n: number) => { if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('factorial domain'); let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
const comb = (n: number, k: number) => { if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || k > n) return 0; k = Math.min(k, n - k); let r = 1; for (let j = 1; j <= k; j++) r = (r * (n - k + j)) / j; return Math.round(r); };
const perm = (n: number, k: number) => { if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || k > n) return 0; let r = 1; for (let j = 0; j < k; j++) r *= n - j; return r; };
const FN: Record<string, (...a: number[]) => number> = {
  sqrt: Math.sqrt, ln: Math.log, log: Math.log10, exp: Math.exp, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  c: comb, ncr: comb, choose: comb, p: perm, npr: perm, min: Math.min, max: Math.max, fact,
};
const CONST: Record<string, number> = { pi: Math.PI, e: Math.E };

export function evaluate(src: string): number {
  const toks = lex(src); let i = 0;
  const peek = () => toks[i]; const take = () => toks[i++];
  function primary(): number {
    const t = take(); if (!t) throw new Error('unexpected end');
    if (t.t === 'num') return t.v;
    if (t.t === 'op' && t.v === '-') return -factor();
    if (t.t === 'op' && t.v === '+') return factor();
    if (t.t === 'lp') { const v = expr(); if (take()?.t !== 'rp') throw new Error('missing )'); return v; }
    if (t.t === 'id') {
      if (peek()?.t === 'lp') { take(); const args = [expr()]; while (peek()?.t === 'comma') { take(); args.push(expr()); } if (take()?.t !== 'rp') throw new Error('missing )');
        const f = FN[t.v]; if (!f) throw new Error(`unknown function ${t.v}`); return f(...args); }
      if (t.v in CONST) return CONST[t.v];
      throw new Error(`unknown name ${t.v}`);
    }
    throw new Error('unexpected token');
  }
  function postfix(): number { let v = primary(); for (;;) { if (peek()?.t === 'bang') { take(); v = fact(v); } else if (peek()?.t === 'op' && (peek() as { v: string }).v === '%') { take(); v = v / 100; } else break; } return v; }
  function factor(): number { const b = postfix(); if (peek()?.t === 'op' && (peek() as { v: string }).v === '^') { take(); return Math.pow(b, factor()); } return b; }
  function term(): number { let v = factor(); for (;;) { const t = peek(); if (t?.t === 'op' && (t.v === '*' || t.v === '/')) { take(); const r = factor(); v = t.v === '*' ? v * r : v / r; } else if (t && (t.t === 'lp' || t.t === 'num' || t.t === 'id')) { v *= factor(); } else break; } return v; }
  function expr(): number { let v = term(); for (;;) { const t = peek(); if (t?.t === 'op' && (t.v === '+' || t.v === '-')) { take(); const r = term(); v = t.v === '+' ? v + r : v - r; } else break; } return v; }
  const v = expr(); if (i < toks.length) throw new Error('trailing input');
  if (!Number.isFinite(v)) throw new Error('not a finite number');
  return v;
}
/** Parse an answer such as "3/8", "0.375", "37.5%", "1 1/2", "-2" or "2,5" into a number. */
export function parseAnswer(s: string): number | null {
  const v = s.trim().replace(/^[^\d\-−.]*?(?=[-−]?\d|[-−]?\.)/, '').replace(/\s*(points?|units?|usd|\$|tl)$/i, '').replace(/−/g, '-');
  if (!v) return null;
  const mixed = v.match(/^(-?\d+)\s+(\d+)\/(\d+)$/); if (mixed) { const w = +mixed[1]; const f = +mixed[2] / +mixed[3]; return w < 0 ? w - f : w + f; }
  const pct = v.match(/^(-?[\d.,]+)\s*%$/); if (pct) return parseFloat(pct[1].replace(',', '.')) / 100;
  if (/^-?\d+,\d+$/.test(v)) return parseFloat(v.replace(',', '.'));
  try { return evaluate(v); } catch { return null; }
}
export const close = (a: number, b: number, tol = 1e-9) => Math.abs(a - b) <= Math.max(tol, 1e-9 * Math.max(1, Math.abs(b)));
