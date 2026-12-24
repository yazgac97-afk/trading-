import { h } from '../core.js';
import { cardGame, diceGame } from './taker.js';
import { tradingGame } from './trading.js';
import { etfArb, eventContracts, higherLower } from './market2.js';
import { bettingBoard, fermiEst } from './market3.js';
import { taskSwitch, responseConflict, pincode, codeMatch, gridRecall, holdFire, signalOdds, boxSearch } from './cog1.js';
import { intercept, dialLock, sweetSpot, shapeMatch, cubeFolding } from './cog2.js';
import { mathTrainer, sequenceTrainer, fractions, scaleWeights, probTrainer, fermiQ, divisibility } from './num.js';
import { etfMM, optionsMM, futuresBasis, predictionMM } from './trainers.js';
import { multitasking, trustGame, hiddenRules, buildPattern, targetNumber, pump, skyline, mysteryFigure, inductive } from './cog3.js';
import { makeMarket, marketOfCards, deckCards, diceCards, fruitMarket, probBetting, nextCard } from './mm1.js';
import { etfChallenge, basketball, marble, optionsBE, abcGame, orderBooks, akq, hedgeSum, kellyCoin } from './mm2.js';
import { makeCase } from './caselib.js';
import { ETF, OPT } from './cases1.js';
import { FUT, PM } from './cases2.js';
import { exampleEl } from '../examples.js';
export const MODULES = [
  { id: 'market', name: ['Market Games', 'Piyasa Oyunları'], blurb: ['Price a market, weigh risk against reward, know when an edge is worth taking.', 'Piyasa fiyatla, riski ödülle tart, kenarın ne zaman alınmaya değer olduğunu bil.'] },
  { id: 'cognitive', name: ['Cognitive', 'Bilişsel'], blurb: ['Pattern recognition, memory and mental flexibility under time pressure.', 'Zaman baskısı altında örüntü tanıma, hafıza ve zihinsel esneklik.'] },
  { id: 'numerical', name: ['Numerical', 'Sayısal'], blurb: ['Fast, accurate arithmetic: the number sense every mental math test screens for.', 'Hızlı ve doğru aritmetik: her zihinden işlem testinin aradığı sayı hissi.'] },
  { id: 'prob', name: ['Probability & Statistics', 'Olasılık & İstatistik'], blurb: ['Probability, expected value and statistical reasoning.', 'Olasılık, beklenen değer ve istatistiksel akıl yürütme.'] },
  { id: 'estimation', name: ['Estimation', 'Tahmin'], blurb: ['Order-of-magnitude reasoning: break an unknown into parts and defend a number.', 'Büyüklük mertebesi: bilinmeyeni parçalara ayır ve bir sayıyı savun.'] },
  { id: 'trading', name: ['Trading', 'Trading'], blurb: ['Desk skills taught then drilled: fair value, hedging, Greeks, quoting and arbitrage.', 'Masa becerileri: adil değer, hedge, Greek\'ler, kotasyon ve arbitraj; önce ders sonra drill.'] },
];
export const CASES = [ETF, OPT, FUT, PM].map(makeCase); // v2.3: the four timed cases
export const GAMES = [makeMarket, tradingGame, marketOfCards, hedgeSum, cardGame, deckCards, diceGame, diceCards, fruitMarket, probBetting, nextCard, etfArb, etfChallenge, orderBooks, basketball, marble, bettingBoard, eventContracts, higherLower, fermiEst, kellyCoin, akq, abcGame,
  taskSwitch, responseConflict, pincode, cubeFolding, codeMatch, gridRecall, intercept, holdFire, signalOdds, boxSearch, dialLock, shapeMatch,
  multitasking, trustGame, hiddenRules, buildPattern, targetNumber, pump, skyline, mysteryFigure, sweetSpot, inductive,
  mathTrainer, sequenceTrainer, fractions, scaleWeights, probTrainer, fermiQ, divisibility, etfMM, optionsMM, futuresBasis, predictionMM, optionsBE, ...CASES];
// v1.7: session timer for games that had no clock. The framework shows a countdown in the game header and,
// at 0:00, ends the game through api.onTimeUp; round counts become upper limits ("max").
export const SESSION_DEFAULTS = { pincode: 4, 'grid-recall': 4, intercept: 3, 'hold-fire': 3, 'signal-odds': 4, 'box-search': 5, 'trust-game': 6, 'hidden-rules': 6, 'build-pattern': 5, pump: 4, skyline: 6, 'mystery-figure': 6 };
for (const g of GAMES) {
  const d = SESSION_DEFAULTS[g.id]; if (d == null || g.settings.some((x) => x.k === 'sess')) continue;
  g.sess = true;
  g.settings.unshift({ k: 'sess', l: ['Session timer (minutes, 0 = off)', 'Oturum süresi (dakika, 0 = kapalı)'], t: 'num', min: 0, max: 30, def: d });
  if (g.presets) for (const p of Object.values(g.presets)) if (p.sess == null) p.sess = d;
}
// v2.2: every rules page ends with a worked example
for (const g of GAMES) { const base = g.howto; g.howto = () => { const x = exampleEl(g.id); return x ? h('div', base(), x) : base(); }; }
