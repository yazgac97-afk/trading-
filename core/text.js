// Text helpers shared by every platform. No DOM, no Node.
const MAP = { 'İ': 'i', 'I': 'i', 'ı': 'i', 'î': 'i', 'Î': 'i', 'â': 'a', 'Â': 'a', 'û': 'u', 'Û': 'u', '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '−': '-', '\u00a0': ' ', '\u00ad': ' ' };
const cache = new Map();
function foldChar(c) {
  let r = cache.get(c);
  if (r !== undefined) return r;
  r = MAP[c];
  if (r === undefined) { r = c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); if (r.length !== 1) r = c.length === 1 ? (r[0] || ' ') : c; }
  cache.set(c, r); return r;
}
/** One-to-one folding: output has the same length as the (NFC) input, so positions can be mapped back. */
export function fold(s) { let o = ''; for (let i = 0; i < s.length; i++) { const c = s[i], k = c.charCodeAt(0); o += k < 128 ? (k >= 65 && k <= 90 ? String.fromCharCode(k + 32) : c) : foldChar(c); } return o; }
export const nfc = s => s.normalize('NFC');
/** Folded, punctuation collapsed to single spaces: for quote checks and comparisons. */
export const norm = s => fold(nfc(String(s || ''))).replace(/-\s*\n\s*/g, '').replace(/[^\p{L}\p{N}%.,]+/gu, ' ').replace(/[.,](?=\s|$)/g, '').replace(/\s+/g, ' ').trim();
export const words = s => (String(s || '').match(/[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu) || []);
export const wc = s => words(s).length;
export function hash(s) { // 2×32-bit FNV-like, stable across platforms; used for cache keys and ids
  let a = 0x811c9dc5, b = 0x1b873593;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ (c + (i & 255)), 0x5bd1e995); b ^= b >>> 13; }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
const TRW = new Set('ve bir bu için ile olarak olan da de ki daha gibi çok ne kadar sonra en değil göre ise veya ancak her mi mı üzerinde arasında tarafından olduğu'.split(' '));
const ENW = new Set('the of and to in is that for it as with be by on are this from or which an at was not have has their can but its'.split(' '));
export function detectLang(s) {
  let t = 0, e = 0; for (const w of (s || '').toLowerCase().match(/[a-zçğıöşü]+/g) || []) { if (TRW.has(w)) t++; if (ENW.has(w)) e++; }
  t += ((s || '').match(/[ğışİĞŞı]/g) || []).length * 0.4;
  if (t + e < 3) return ''; return t > e ? 'tr' : 'en';
}

/* ---------- numbers ---------- */
/** Parse a numeric literal written in Turkish or English style. hint: 'tr' | 'en' | ''. Returns null if not a number. */
export function parseNum(raw, hint = '') {
  let s = String(raw).trim().replace(/[\u2212\u2013]/g, '-').replace(/\u00a0/g, ' ');
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  s = s.replace(/^[^\d\-+.,]+|[^\d.,]+$/g, '');
  if (/^[-+]/.test(s)) { if (s[0] === '-') neg = !neg; s = s.slice(1).trim(); }
  s = s.replace(/(\d)[ '](?=\d{3}(\D|$))/g, '$1');
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const d = (s.match(/\./g) || []).length, c = (s.match(/,/g) || []).length;
  let v;
  if (d && c) { const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ','; const th = dec === '.' ? ',' : '.'; if ((s.split(dec).length - 1) > 1) return null; v = +s.split(th).join('').replace(dec, '.'); }
  else if (d || c) {
    const sep = d ? '.' : ',', n = d || c, parts = s.split(sep), groups = parts.slice(1).every(p => p.length === 3) && parts[0].length >= 1 && parts[0].length <= 3 && parts[0] !== '0' && parts[0] !== '';
    if (n > 1) { if (!groups) return null; v = +parts.join(''); }
    else if (groups && parts[1].length === 3) { // ambiguous: 1.234 or 1,234
      const thousand = sep === '.' ? 'tr' : 'en';
      v = hint && hint !== thousand ? +s.replace(sep, '.') : +parts.join('');
    } else v = +s.replace(sep, '.');
  } else v = +s;
  if (!isFinite(v)) return null;
  return neg ? -v : v;
}
/** Decide whether a text writes decimals with a comma (tr) or a point (en). */
export function numStyle(text, lang) {
  let tr = 0, en = 0;
  for (const m of text.matchAll(/\d[\d.,]*\d/g)) { const s = m[0]; if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) tr += 3; else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(s)) en += 3; else if (/^\d{1,3}(\.\d{3}){2,}$/.test(s)) tr += 2; else if (/^\d{1,3}(,\d{3}){2,}$/.test(s)) en += 2; else if (/^\d+,\d{1,2}$/.test(s) || /^\d+,\d{4,}$/.test(s)) tr++; else if (/^\d+\.\d{1,2}$/.test(s) || /^\d+\.\d{4,}$/.test(s)) en++; }
  if (tr === en) return lang === 'tr' ? 'tr' : lang === 'en' ? 'en' : ''; return tr > en ? 'tr' : 'en';
}
export function fmtNum(v, lang = 'tr', max = 6) { if (v == null || !isFinite(v)) return ''; const a = Math.abs(v); return new Intl.NumberFormat(lang === 'tr' ? 'tr-TR' : 'en-US', { maximumFractionDigits: a >= 1000 ? Math.min(2, max) : a >= 1 ? Math.min(4, max) : max }).format(v); }

const CUR = { '₺': 'TRY', 'tl': 'TRY', 'try': 'TRY', 'türk lirası': 'TRY', 'lira': 'TRY', '$': 'USD', 'usd': 'USD', 'dolar': 'USD', 'dollar': 'USD', 'dollars': 'USD', 'abd doları': 'USD', '€': 'EUR', 'eur': 'EUR', 'euro': 'EUR', 'avro': 'EUR', '£': 'GBP', 'gbp': 'GBP', 'sterlin': 'GBP', 'chf': 'CHF', 'jpy': 'JPY', '¥': 'JPY' };
const MUL = { 'bin': 1e3, 'thousand': 1e3, 'milyon': 1e6, 'million': 1e6, 'mn': 1e6, 'mio': 1e6, 'milyar': 1e9, 'billion': 1e9, 'bn': 1e9, 'mlr': 1e9, 'trilyon': 1e12, 'trillion': 1e12 };
const UNITS = 'kg|gr|g|mg|ton|tons|tonnes|km/h|km|cm|mm|m²|m2|m³|m3|m|ha|kwh|mwh|gwh|kw|mw|gw|hz|khz|mhz|ghz|ms|µs|ns|°c|°f|kelvin|bps|bp|baz puan|basis points|puan|points|point|kat|times|x|adet|aded|kilometre|metre|kişi|people|persons|yıl|years|year|ay|months|month|hafta|weeks|week|gün|days|day|saat|hours|hour|dakika|minutes|minute|saniye|seconds|second|lot|sözleşme|contracts|contract|hisse|shares|share|sayfa|pages|page|varil|barrels|ons|oz|litre|liters|kalori|kcal';
const NUM = '[-+−–]?\\(?\\d[\\d.,]*(?:[ \\u00a0]\\d{3}(?!\\d))*\\)?';
const RX = new RegExp('(?<![\\p{L}\\d.,/])(?<pre>[₺$€£¥]|%\\s?|(?:USD|EUR|TRY|TL|GBP|CHF|JPY)\\s)?(?<num>' + NUM + ')(?<post>\\s?(?:%|‰))?(?:\\s?(?<mul>bin|thousand|milyon|million|mn|mio|milyar|billion|bn|mlr|trilyon|trillion)(?![\\p{L}]))?(?:[\\s\'’-]{0,2}(?<cur>₺|\\$|€|£|¥|ABD doları|Türk lirası|TL|TRY|USD|EUR|GBP|CHF|JPY|lira|dolar|dollars?|euro|avro|sterlin)(?![\\p{L}]))?(?:\\s?(?<unit>' + UNITS + ')(?<suf>(?<=\\p{L}{3}|ay)(?:l[ae]r)?(?:[ıiuü]n?|[yn]?[ae]|[dt][ae]n?|l[ıiuü]k|n[ıiuü]n))?(?![\\p{L}\\d]))?', 'giu');
const MONTHS = 'ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
export const DATE_RX = new RegExp('\\b(?:\\d{1,2}[./]\\d{1,2}[./]\\d{2,4}|\\d{4}-\\d{2}-\\d{2})\\b|(?<![\\p{L}\\d])(?:\\d{1,2}\\s+)?(?:' + MONTHS + ')\\s+(?:\\d{1,2},\\s*)?\\d{4}(?!\\d)|(?<![\\p{L}\\d])\\d{1,2}\\s+(?:' + MONTHS + ')(?![\\p{L}])|(?<![\\p{L}\\d])(?:Q[1-4]|[1-4]\\s?[Çç])\\s?[\'’/]?\\s?\\d{2,4}(?!\\d)', 'giu');
const REFW = /(?:tablo|table|şekil|figure|fig\.?|grafik|chart|bölüm|chapter|section|kısım|sayfa|page|pp?\.|s\.|ek|appendix|madde|article|denklem|equation|eq\.|örnek|example|no|numara|cilt|vol\.?|sürüm|version|adım|step)\s*[:.]?\s*\(?$/iu;

/** Find numbers in a sentence. Returns [{i, raw, value, unit, cur, kind, hidden}] */
export function findNumbers(text, style = '') {
  const out = [], dates = [];
  for (const m of text.matchAll(DATE_RX)) { dates.push([m.index, m.index + m[0].length]); const y = m[0].match(/\d{4}/); out.push({ i: m.index, raw: m[0], value: y ? +y[0] : null, unit: '', cur: '', kind: 'date', hidden: 0 }); }
  for (const m of text.matchAll(RX)) {
    const g = m.groups, at = m.index; if (dates.some(d => at < d[1] && at + m[0].length > d[0])) continue;
    let num = g.num; const open = num.includes('('), close = num.includes(')'); if (open !== close) num = num.replace(/[()]/g, '');
    num = num.replace(/[.,]+$/, '').replace(/^[–−]/, '-');
    if (/^-/.test(num) && /[\p{L}\d]\s?$/u.test(text.slice(0, at)) && !/\s$/.test(text.slice(0, at))) num = num.slice(1);
    let v = parseNum(num, style); if (v == null) continue;
    const paren = open && close; if (paren && !(g.cur || g.pre || /[.,]\d/.test(num))) { v = Math.abs(v); }
    let raw = (g.suf && !/aded/i.test(g.unit) ? m[0].slice(0, -g.suf.length) : m[0]).trim().replace(/[.,]+$/, ''); if (!(paren) && /\)$/.test(raw) && !raw.includes('(')) raw = raw.slice(0, -1);
    const pct = (g.post && g.post.includes('%')) || (g.pre && g.pre.includes('%'));
    const before = text.slice(0, at);
    let cur = g.cur || (g.pre && !g.pre.includes('%') ? g.pre.trim() : ''); cur = cur ? CUR[cur.toLowerCase()] || CUR[cur] || cur : '';
    const mul = g.mul ? MUL[g.mul.toLowerCase()] : 1; if (mul) v = +(v * mul).toPrecision(15);
    let unit = pct ? '%' : g.unit ? g.unit.toLowerCase().replace('aded', 'adet') : ''; if (!pct && /^\s?(?:yüzde|percent|per cent)/i.test(text.slice(at + m[0].length))) unit = '%'; if (/yüzde\s*$/i.test(before)) unit = '%';
    const bare = !cur && !unit && mul === 1;
    let kind = cur ? 'money' : unit === '%' ? 'percent' : unit ? 'measure' : 'count', hidden = 0;
    if (bare && Number.isInteger(v) && v >= 1500 && v <= 2100 && /^\d{4}$/.test(num)) kind = 'year';
    if (bare && Number.isInteger(v) && REFW.test(before)) { kind = 'ref'; hidden = 1; }
    if (bare && Number.isInteger(v) && /^\s*$/.test(before) && (/^\s*[.)]\s/.test(text.slice(at + m[0].length)) || /[.]$/.test(g.num)) && v < 200) { kind = 'ref'; hidden = 1; }
    if (bare && /\[\s*$/.test(before) && /^\s*[\],]/.test(text.slice(at + m[0].length))) { kind = 'ref'; hidden = 1; }
    out.push({ i: at, raw, value: v, unit, cur, kind, hidden });
  }
  return out.sort((a, b) => a.i - b.i);
}

/* ---------- sentences ---------- */
const ABBR = /(?:^|[\s(])(?:Dr|Prof|Mr|Mrs|Ms|vs|vb|vd|bkz|örn|Örn|e\.g|i\.e|cf|al|St|Inc|Ltd|Co|Corp|No|no|Şti|A\.Ş|Fig|Eq|Sec|Vol|pp|p|s|yy|çev|Çev|ed|Ed|Mah|Cad|Sok|approx|Jr|Sr|[A-ZÇĞİÖŞÜ])\.$/u;
export function sentences(text) {
  const out = []; let st = 0;
  const rx = /[.!?…]+["'”’)\]]*\s+(?=["'“‘(\[]?[\p{Lu}\d•\-–])/gu;
  for (const m of text.matchAll(rx)) {
    const end = m.index + m[0].trimEnd().length, seg = text.slice(st, end);
    if (m[0][0] === '.' && m[0].trim() === '.') { if (ABBR.test(seg)) continue; if (/(?:^|\s)\d{1,3}\.$/.test(seg) && /^\s*[\p{Ll}\d]|^\s*(?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık|yüzyıl|madde|bölüm)/u.test(text.slice(end))) continue; if (/^\s*\d{1,3}\.$/.test(seg)) continue; }
    if (seg.trim().length < 3) continue;
    out.push({ a: st, b: end }); st = m.index + m[0].length;
  }
  if (text.slice(st).trim()) out.push({ a: st, b: text.length });
  return out;
}

/** Repairs what models and JSON do to formulas: lost backslashes, line breaks inside a formula, bare environments, code fences. */
export function fixTex(t) {
  t = String(t ?? ''); if (!/[$\\\f\x08]/.test(t)) return t;
  t = t.replace(/\f(?=[a-z])/g, '\\f').replace(/\x08(?=[a-z])/g, '\\b').replace(/```(?:latex|math|tex)\s*\n([\s\S]*?)```/g, (m, x) => '$$' + x.trim().replace(/^\$\$|\$\$$/g, '') + '$$');
  t = t.replace(/\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|(?<![\\\d$])\$(?![\s'’.,;:)\/$])(?:\\\$|[^$\n])+?(?<!\\)\$/g, m => m.replace(/\t(?=(?:imes|ext|heta|au|o|an|ilde|op|frac|riangle)(?![a-z])|ext)/g, '\\t').replace(/\r(?=(?:ho|ight|angle|m)(?![a-z]))/g, '\\r').replace(/\n(?=(?:eq|u|abla|e|ot|eg)(?![a-z]))/g, '\\n').replace(/\s*\n\s*/g, ' '));
  if (/\\begin\{/.test(t)) { const P = t.split(/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|(?<![\\\d$])\$(?![\s'’.,;:)\/$])(?:\\\$|[^$\n])+?(?<!\\)\$)/); t = P.map((x, i) => i % 2 ? x : x.replace(/\\begin\{(equation|align|aligned|gather|cases|[bpvB]?matrix)(\*?)\}[\s\S]*?\\end\{\1\2\}/g, m => '$$' + m.replace(/\s*\n\s*/g, ' ') + '$$')).join(''); }
  return t;
}
/** Numbered environments would print a meaningless (1) beside every line. */
export const plainEnv = x => x.replace(/\\(begin|end)\{(align|gather|equation|alignat)\*?\}/g, (m, k, e) => `\\${k}{${e === 'gather' ? 'gathered' : 'aligned'}}`);
/** While an answer is still being written, a formula that is not closed yet is held back. */
export function holdTex(t) { if ((t.match(/\$\$/g) || []).length % 2) return t.slice(0, t.lastIndexOf('$$')); const g = t.lastIndexOf('\\begin{'); if (g >= 0 && !/\\end\{[a-zA-Z*]+\}/.test(t.slice(g))) return t.slice(0, g); const e = t.match(/\\(?:b(?:e(?:g(?:i(?:n)?)?)?)?)?$/); if (e) t = t.slice(0, e.index); const o = t.lastIndexOf('\\['); if (o > t.lastIndexOf('\\]')) return t.slice(0, o); const l = t.slice(t.lastIndexOf('\n') + 1).replace(/\\\$/g, '  ').replace(/\$\$/g, '  '), n = (l.match(/\$/g) || []).length; if (n % 2 && /[\\^_={]/.test(l.slice(l.lastIndexOf('$')))) return t.slice(0, t.lastIndexOf('\n') + 1 + l.lastIndexOf('$')); return t; }

const UNI = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν', pi: 'π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', phi: 'φ', Phi: 'Φ', omega: 'ω', Omega: 'Ω', sum: '∑', int: '∫', prod: '∏', sqrt: '√', times: '×', cdot: '·', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', to: '→', rightarrow: '→', infty: '∞', pm: '±', partial: '∂', ln: 'ln', log: 'log', exp: 'exp', max: 'max', min: 'min' };
/** Formulas in places that can hold only plain characters (labels in the idea map, chat names). */
export function texPlain(t) { t = fixTex(t); return t.replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<![\\\d$])\$(?![\s'’.,;:)\/$])((?:\\\$|[^$\n])+?)(?<!\s)(?<!\\)\$(?!\d)/g, (m, a, b, c, d) => { let x = a || b || c || d; for (let i = 0; i < 4; i++) x = x.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, (q, u, v) => (/^[\w.]+$/.test(u) ? u : `(${u})`) + '/' + (/^[\w.]+$/.test(v) ? v : `(${v})`)).replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}/g, '$1'); return x.replace(/\\(left|right|,|;|!|quad)/g, '').replace(/\\([A-Za-z]+)/g, (q, n) => UNI[n] || n).replace(/[{}]/g, '').replace(/\\/g, ''); }); }

/* ---------- symbols written without LaTeX ---------- */
const TEXRUN = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|(?<![\\\d$])\$(?![\s'’.,;:)\/$])(?:\\\$|[^$\n])+?(?<!\s)(?<!\\)\$(?!\d)/g; const GREEK = Object.fromEntries(Object.entries(UNI).filter(([, v]) => /^[Α-ω∑∏∫]$/.test(v)).map(([k, v]) => [v, '\\' + k]));
const sq = s => s.replace(/[\u2212\u2013\u2010\u2011]/g, '-').replace(/∑/g, 'Σ').replace(/∏/g, 'Π').replace(/[\s_{}]/g, '');
const GRP = '(?:\\{(?:[^{}]|\\{[^{}]*\\})*\\}|[A-Za-z0-9]|\\\\[a-zA-Z]+)', ATOM = new RegExp(`(?:\\\\(?:hat|bar|tilde|vec|dot|widehat|overline|mathbf|mathrm|mathcal|mathbb)\\{[^{}]*\\}|\\\\[A-Za-z]+|[A-Za-z])(?:[_^]${GRP}){1,2}`, 'g');
/** Every symbol with an index that an answer writes properly somewhere, keyed by how it looks as plain text: “Vi,t-1” -> V_{i,t-1}. */
export function symbols(...texts) {
  const m = new Map(); for (const t of texts) for (const r of String(t || '').matchAll(TEXRUN)) { const x = r[0].replace(/^\$\$?|\$\$?$|^\\[[(]|\\[\])]$/g, ''); for (const a of x.matchAll(ATOM)) { if (/^\\(frac|sqrt|text|left|right|begin|end|lim|max|min|int)\b/.test(a[0])) continue; const p = sq(texPlain('$' + a[0] + '$').replace(/\^/g, '')); if (p.length > 1 && !/^[a-z]{2,}$/.test(p) && !m.has(p)) m.set(p, a[0]); } for (const l of x.replace(/\\[A-Za-z]+(?:\{[^{}]*\})?/g, ' ').matchAll(/(?<![A-Za-z])[A-Za-z](?![A-Za-z])/g)) (m.one ??= new Set()).add(l[0]); } return m;
}
const E1 = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), L_ = '[\\p{L}\\p{N}_]'; const idx = s => s.replace(/[\u2212\u2013]/g, '-').replace(/\s+/g, ''); const greek = s => s.replace(/[Α-ω∑∏∫]/g, c => (GREEK[c] || c) + ' ').trim(); const sub = s => { const t = idx(s); return /^[\p{L}]{3,}$/u.test(t) ? `\\text{${t}}` : greek(t); };
/** Turns plain symbols in an answer into formulas: ones known from the answer itself, ones written as V_{i,t-1}, x_1 or P_t, and doubly indexed ones such as Pi,t-1. Simple expressions around them are joined, a quotient becomes a fraction. */
export function mathify(t, sym) {
  t = String(t ?? ''); if (sym?.one && /\*\*[A-Za-z] ?[:=]?\*\*/.test(t)) t = t.replace(/\*\*([A-Za-z])( ?[:=]?)\*\*/g, (m, a, b) => (sym.one.has(a) ? `**$${a}$${b}**` : m)); if (t.length < 2 || !/[_^Α-ω∑]|\p{L},\p{L}|[A-Z]t[\u2212\u2013-]\d/u.test(t) && !(sym?.size)) return t; const hold = []; const keep = x => '\u0002' + (hold.push(x) - 1) + '\u0003'; let s = t.replace(/https?:\/\/\S+|`[^`\n]*`/g, keep).replace(TEXRUN, keep); const n0 = hold.length; const M = x => keep('$' + x + '$');
  if (sym?.size) { const K = [...sym.keys()].sort((a, b) => b.length - a.length).slice(0, 80); const rx = new RegExp(`(?<!${L_}|\\u0002)(?:${K.map(k => [...k].map(c => c === '-' ? '\\s?[\\u2212\\u2013-]\\s?' : c === 'Σ' ? '[Σ∑]\\s?' : c === ',' ? ',' : E1(c)).join('_?\\{?')).join('|')})\\}?(?!${L_}|\\u0003)`, 'gu'); s = s.replace(rx, m => { const x = sym.get(sq(m)); return x ? M(x) : m; }); }
  s = s.replace(/(?<![\p{L}\p{N}\u0002\\/.@])([A-Za-zΑ-ω∑∏∫])(?:_\{([^{}\n]{1,24})\}|_([\p{L}\p{N}]{1,8}))(?:\^\{([^{}\n]{1,24})\}|\^([\p{L}\p{N}]{1,3}))?(?![\p{L}\p{N}_@])/gu, (m, a, b, c, d, e) => M(greek(a) + `_{${sub(b ?? c)}}` + (d ?? e ? `^{${greek(idx(d ?? e))}}` : '')));
  s = s.replace(/(?<![\p{L}\p{N}\u0002\\/.@^])([A-Za-zΑ-ω])\^(?:\{([^{}\n]{1,24})\}|([\p{N}]{1,3}|[a-zA-Z]))(?![\p{L}\p{N}_^])/gu, (m, a, b, c) => M(greek(a) + `^{${greek(idx(b ?? c))}}`));
  s = s.replace(/(?<![\p{L}\p{N}\u0002])([A-Z])([a-z],\s?[a-z](?:\s?[\u2212\u2013+-]\s?\d+)?|t\s?[\u2212\u2013+-]\s?\d+)(?![\p{L}\p{N}])/gu, (m, a, b) => M(`${a}_{${idx(b)}}`));
  /* join what belongs together: ($A$ − $B$) / $C$ */
  const u = '\u0002\\d+\u0003', a1 = `(?:${u}|\\d+(?:[.,]\\d+)?|(?<![\\p{L}\\p{N}])[A-Za-zΑ-ω](?![\\p{L}\\p{N}]))`, at = `(?:${u}|\\d+(?:[.,]\\d+)?|\\(${a1}(?:\\s*[+\\u2212\\u2013\\-×·*]\\s*${a1})+\\))`, op = '\\s*[+\\u2212\\u2013\\-×·*=≈≤≥<>]\\s*'; const own = x => [...x.matchAll(/\u0002(\d+)\u0003/g)].every(q => /^\$[^$]+\$$/.test(hold[q[1]])) && [...x.matchAll(/\u0002(\d+)\u0003/g)].some(q => +q[1] >= n0); const inner = x => x.replace(/\u0002(\d+)\u0003/g, (q, k) => hold[k].slice(1, -1)).replace(/[\u2212\u2013]/g, '-').replace(/\s*×\s*/g, ' \\times ').replace(/\s*[·*]\s*/g, ' \\cdot ').replace(/≈/g, '\\approx ').replace(/≤/g, '\\le ').replace(/≥/g, '\\ge ').replace(/(\d),(\d)/g, '$1{,}$2');
  const sum = `${at}(?:${op}${at})*`; s = s.replace(new RegExp(`(?:\\((${sum})\\)|(${u}))\\s*/\\s*(?:\\((${sum})\\)|(${u}))`, 'gu'), (m, a, b, c, d) => (own(m) ? M(`\\frac{${inner(a ?? b)}}{${inner(c ?? d)}}`) : m));
  s = s.replace(new RegExp(`${at}(?:${op}${at})+`, 'gu'), m => (/\u0002/.test(m) && own(m) && !/^\d.*[<>]/.test(m) ? M(inner(m)) : m));
  if (hold.length === n0) return t; for (let i = 0; i < 6 && /\u0002/.test(s); i++) s = s.replace(/\u0002(\d+)\u0003/g, (q, k) => hold[k]); return s;
}
