// "Seen recently" memory, so questions and numbers do not come back too soon.
// Each pool (a generator or a fixed bank) remembers the keys it showed last; the memory survives restarts.
import { pick, shuffle } from './util';

const KEY = 'spreaddesk.v1.seen';
const MAX = 1500;
let mem: Record<string, string[]> = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } })();
let timer: ReturnType<typeof setTimeout> | undefined;
const persist = () => {
  if (timer) return;
  timer = setTimeout(() => { timer = undefined; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* storage full */ } }, 400);
};
function remember(pool: string, k: string, cap = MAX) {
  const a = (mem[pool] ||= []);
  const i = a.indexOf(k); if (i >= 0) a.splice(i, 1);
  a.push(k); if (a.length > cap) a.splice(0, a.length - cap);
  persist();
}
const seen = (pool: string) => new Set(mem[pool] || []);

/** Draw from a generator, retrying while the result was shown recently. */
export function fresh<T>(pool: string, gen: () => T, key: (x: T) => string, tries = 60): T {
  const s = seen(pool);
  let x = gen();
  for (let i = 0; i < tries && s.has(key(x)); i++) x = gen();
  remember(pool, key(x));
  return x;
}

/** Pick from a fixed list, preferring items not shown yet; once all were shown, the oldest come back first. */
export function pickFresh<T>(pool: string, items: readonly T[], key: (x: T) => string): T {
  return sampleFresh(pool, items, 1, key)[0] ?? pick(items);
}
export function sampleFresh<T>(pool: string, items: readonly T[], k: number, key: (x: T) => string): T[] {
  const order = mem[pool] || [];
  const age = new Map(order.map((x, i) => [x, i]));
  const unseen = shuffle(items.filter((x) => !age.has(key(x))));
  const old = items.filter((x) => age.has(key(x))).sort((a, b) => age.get(key(a))! - age.get(key(b))!);
  const out = [...unseen, ...old].slice(0, k);
  out.forEach((x) => remember(pool, key(x), Math.max(MAX, items.length)));
  return shuffle(out);
}
