// Small shared helpers: randomness, numbers, formatting, probability.

export const rand = Math.random;
export const randInt = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(rand() * a.length)];
export const chance = (p: number) => rand() < p;
export function shuffle<T>(a: T[]): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
export function sample<T>(a: readonly T[], k: number): T[] { return shuffle(a.slice()).slice(0, k); }
/** Standard normal (Box–Muller). */
export function gauss(): number {
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
/** Poisson sample (Knuth; fine for small lambda). */
export function poisson(lambda: number): number {
  const L = Math.exp(-lambda); let k = 0, p = 1;
  do { k++; p *= rand(); } while (p > L);
  return k - 1;
}
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const sum = (a: readonly number[]) => a.reduce((s, x) => s + x, 0);
export const mean = (a: readonly number[]) => (a.length ? sum(a) / a.length : 0);
export const round = (x: number, d = 0) => { const f = 10 ** d; return Math.round(x * f) / f; };
export const gcd = (a: number, b: number): number => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** 1,234.50 style (his preferred number format). */
export function fmt(x: number, d = 0): string {
  if (!Number.isFinite(x)) return '—';
  return x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
export function fmtAuto(x: number, maxD = 4): string {
  if (!Number.isFinite(x)) return '—';
  return x.toLocaleString('en-US', { maximumFractionDigits: maxD });
}
export const signed = (x: number, d = 0) => (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), d);
export const pct = (x: number, d = 0) => `${fmt(x * 100, d)}%`;
export const mmss = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Kelly fraction for net odds b (win b per 1 staked) and win probability p. */
export const kelly = (p: number, b: number) => (b * p - (1 - p)) / b;
/** Fair net odds for probability p. */
export const fairOdds = (p: number) => (1 - p) / p;

/** Parse a typed number: accepts 1,234.5 / 1234,5 / fractions a/b / mixed "5 1/2" / percentages. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(/\s+/g, ' ').replace(/−/g, '-');
  if (!t) return null;
  const mixed = t.match(/^(-?\d+) (\d+)\/(\d+)$/);
  if (mixed) { const w = +mixed[1]; const v = +mixed[2] / +mixed[3]; return w < 0 ? w - v : w + v; }
  const frac = t.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (frac) { const d = +frac[2]; return d === 0 ? null : +frac[1] / d; }
  let u = t.replace(/%$/, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(u)) u = u.replace(/,/g, '');
  else if (/^-?\d+,\d+$/.test(u)) u = u.replace(',', '.');
  const k = u.match(/^(-?\d+(?:\.\d+)?)\s*([kKmMbB])$/);
  if (k) return +k[1] * ({ k: 1e3, m: 1e6, b: 1e9 } as Record<string, number>)[k[2].toLowerCase()];
  const n = Number(u);
  return Number.isFinite(n) ? n : null;
}
export const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
