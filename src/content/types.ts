import type { B } from '../catalog';

/** Rules & strategy page for one game, written for Spread Desk's own implementation. */
export interface Rules {
  summary: B;
  steps: { t: B; d: B }[];      // how to play
  scoring: B[];
  formulas?: { tex: string; note?: B }[];
  tricks: B[];
  mistakes?: B[];
  example?: B;
}
