// Playing cards. Rank 2..14 internally where 14 = Ace (high); ace-low games map it to 1.
export type Suit = 0 | 1 | 2 | 3; // ♠ ♥ ♦ ♣
export interface Card { r: number; s: Suit }
export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export const isRed = (c: Card) => c.s === 1 || c.s === 2;
export const RANK_LABEL: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const rankLabel = (r: number) => RANK_LABEL[r] ?? String(r);
export const cardLabel = (c: Card) => `${rankLabel(c.r)}${SUITS[c.s]}`;

/** Full deck with ace high (2..14). */
export function deck(suits: number = 4): Card[] {
  const d: Card[] = [];
  for (let s = 0; s < suits; s++) for (let r = 2; r <= 14; r++) d.push({ r, s: s as Suit });
  return d;
}
/** Numeric rank given the ace setting (ace high → 14, ace low → 1). */
export const rankVal = (c: Card, aceHigh: boolean) => (c.r === 14 ? (aceHigh ? 14 : 1) : c.r);
