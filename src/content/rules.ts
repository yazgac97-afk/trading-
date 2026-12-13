import type { Rules } from './types';
import { RULES_MM } from './rules_mm';
import { RULES_MATH } from './rules_math';
export const RULES: Record<string, Rules> = { ...RULES_MM, ...RULES_MATH };
