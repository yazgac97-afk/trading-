import type { Rules } from './types';
import { RULES_MM } from './rules_mm';
import { RULES_MATH } from './rules_math';
import { RULES_P2 } from './rules_p2';
export const RULES: Record<string, Rules> = { ...RULES_MM, ...RULES_MATH, ...RULES_P2 };
