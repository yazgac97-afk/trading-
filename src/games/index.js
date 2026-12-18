import { cardGame, diceGame } from './taker.js';
import { tradingGame } from './trading.js';
import { etfArb, eventContracts, higherLower } from './market2.js';
import { bettingBoard, fermiEst } from './market3.js';
import { taskSwitch, responseConflict, pincode, codeMatch, gridRecall, holdFire, signalOdds, boxSearch } from './cog1.js';
import { intercept, dialLock, sweetSpot, shapeMatch, cubeFolding } from './cog2.js';
import { mathTrainer, sequenceTrainer, fractions, scaleWeights, probTrainer, fermiQ, divisibility } from './num.js';
import { etfMM, optionsMM, futuresBasis, predictionMM } from './trainers.js';
import { multitasking, trustGame, hiddenRules, buildPattern, targetNumber, pump, skyline, mysteryFigure, inductive } from './cog3.js';
export const MODULES = [
  { id: 'market', name: ['Market Games', 'Piyasa Oyunları'], blurb: ['Price a market, weigh risk against reward, know when an edge is worth taking.', 'Piyasa fiyatla, riski ödülle tart, kenarın ne zaman alınmaya değer olduğunu bil.'] },
  { id: 'cognitive', name: ['Cognitive', 'Bilişsel'], blurb: ['Pattern recognition, memory and mental flexibility under time pressure.', 'Zaman baskısı altında örüntü tanıma, hafıza ve zihinsel esneklik.'] },
  { id: 'numerical', name: ['Numerical', 'Sayısal'], blurb: ['Fast, accurate arithmetic: the number sense every mental math test screens for.', 'Hızlı ve doğru aritmetik: her zihinden işlem testinin aradığı sayı hissi.'] },
  { id: 'prob', name: ['Probability & Statistics', 'Olasılık & İstatistik'], blurb: ['Probability, expected value and statistical reasoning.', 'Olasılık, beklenen değer ve istatistiksel akıl yürütme.'] },
  { id: 'estimation', name: ['Estimation', 'Tahmin'], blurb: ['Order-of-magnitude reasoning: break an unknown into parts and defend a number.', 'Büyüklük mertebesi: bilinmeyeni parçalara ayır ve bir sayıyı savun.'] },
  { id: 'trading', name: ['Trading', 'Trading'], blurb: ['Desk skills taught then drilled: fair value, hedging, Greeks, quoting and arbitrage.', 'Masa becerileri: adil değer, hedge, Greek\'ler, kotasyon ve arbitraj; önce ders sonra drill.'] },
];
export const GAMES = [tradingGame, etfArb, cardGame, diceGame, fermiEst, eventContracts, higherLower, bettingBoard,
  taskSwitch, responseConflict, pincode, cubeFolding, codeMatch, gridRecall, intercept, holdFire, signalOdds, boxSearch, dialLock, shapeMatch,
  multitasking, trustGame, hiddenRules, buildPattern, targetNumber, pump, skyline, mysteryFigure, sweetSpot, inductive,
  mathTrainer, sequenceTrainer, fractions, scaleWeights, probTrainer, fermiQ, divisibility, etfMM, optionsMM, futuresBasis, predictionMM];
