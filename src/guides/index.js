// Game guides registry: every game has a learning environment built from its verified guide
import { RC_GUIDE } from './rc.js';
import { ETF_GUIDE } from './etf.js';
import { CARD_GUIDE } from './card.js';
import { MARKET_GUIDES } from './market.js';
import { COG_GUIDES } from './cog.js';
import { NUM_GUIDES } from './num.js';
export const GUIDES = { ...MARKET_GUIDES, ...COG_GUIDES, ...NUM_GUIDES, 'response-conflict': RC_GUIDE, 'etf-arb': ETF_GUIDE, 'card-game': CARD_GUIDE };
