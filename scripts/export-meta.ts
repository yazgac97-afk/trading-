// Writes the game catalog and rules (both languages) to JSON, for the screenshot guide.
import { writeFileSync } from 'node:fs';
import { CATEGORIES, GAMES } from '../src/catalog';
import { RULES } from '../src/content/rules';
const games = GAMES.map(({ Comp: _c, ...g }) => ({ ...g, rules: RULES[g.id] ?? null }));
writeFileSync(process.argv[2], JSON.stringify({ categories: CATEGORIES, games }, null, 1));
console.log('games', games.length, 'with rules', games.filter((g) => g.rules).length);
