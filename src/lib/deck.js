export const SUITS = [
  { s: "♠", red: false },
  { s: "♥", red: true },
  { s: "♦", red: true },
  { s: "♣", red: false }
];
export const RANKS = [
  { r: "A", v: 1 }, { r: "2", v: 2 }, { r: "3", v: 3 }, { r: "4", v: 4 },
  { r: "5", v: 5 }, { r: "6", v: 6 }, { r: "7", v: 7 }, { r: "8", v: 8 },
  { r: "9", v: 9 }, { r: "10", v: 10 }, { r: "J", v: 11 }, { r: "Q", v: 12 },
  { r: "K", v: 13 }
];

export function freshDeck() {
  const d = [];
  for (const su of SUITS) for (const ra of RANKS) d.push({ ...ra, suit: su.s, red: su.red });
  return d;
}

export function draw(deck, n) {
  const pool = [...deck];
  const out = [];
  for (let i = 0; i < n && pool.length; i++) {
    out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return out;
}

export const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
export const round1 = (x) => Math.round(x * 10) / 10;
export const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
