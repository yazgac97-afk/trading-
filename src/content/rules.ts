import type { Rules } from './types';
import { RULES_MM } from './rules_mm';
import { RULES_MATH } from './rules_math';
import { RULES_P2 } from './rules_p2';
import { RULES_EXT } from './rules_ext';
const BASE: Record<string, Rules> = { ...RULES_MM, ...RULES_MATH, ...RULES_P2 };
/** Original rule pages with the study extensions merged in (extensions never replace an original field). */
export const RULES: Record<string, Rules> = Object.fromEntries(Object.entries(BASE).map(([id, r]) => [id, { ...RULES_EXT[id], ...r }]));
