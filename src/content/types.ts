import type { B } from '../catalog';

/** Rules & strategy page for one game, written for Trading Interview's own implementation. */
export interface Rules {
  summary: B;
  steps: { t: B; d: B }[];      // how to play
  scoring: B[];
  formulas?: { tex: string; note?: B }[];
  tricks: B[];
  mistakes?: B[];
  example?: B;
  // ---- education extensions (upgrade, Dec 2026) ----
  origin?: B;                   // what is original (source site) and what Trading Interview adds
  why?: B;                      // why firms use this exercise
  params?: { n: B; v: string; d: B }[];   // every parameter: name, value/range, meaning
  vars?: { s: string; d: B }[]; // variable definitions (TeX symbol, meaning)
  derivation?: B;               // derivation of the key formula
  levels?: { beginner?: B[]; intermediate?: B[]; advanced?: B[] };
  time?: B[];                   // time management
  edge?: B[];                   // edge cases
  practice?: { q: B; a: string[]; tol?: number; w: B }[];  // self-check questions with working
}
