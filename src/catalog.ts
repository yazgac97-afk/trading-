import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { Result } from './lib/store';

export type B = [string, string]; // [English, Türkçe]

export interface GameProps { gameId: string; onFinish: (r: Omit<Result, 'ts'>) => void }

export interface Category { id: string; name: string; tr: string; blurb: B }
export interface GameMeta {
  id: string;
  cat: string;
  name: string;          // original site name
  short?: B;             // one-line description
  time: B;               // typical length
  measures: B[];
  phase: 1 | 2;
  higherIsBetter?: boolean;
  Comp?: LazyExoticComponent<ComponentType<GameProps>>;
}

// The site's eight "More Practice" categories, original names kept.
export const CATEGORIES: Category[] = [
  { id: 'mm', name: 'Market Making Games', tr: 'Piyasa Yapıcılık Oyunları', blurb: ['Quote, take and size trades on cards, dice, fruit, ETFs and live sports.', 'Kart, zar, meyve, ETF ve canlı maç piyasalarında kotasyon ver, işlem al, pozisyon boyutla.'] },
  { id: 'mental', name: 'Mental Math Practice', tr: 'Zihinden Matematik Pratiği', blurb: ['Endless timed drills by topic, plus a fully custom builder.', 'Konuya göre süreli sınırsız alıştırmalar ve tamamen özelleştirilebilir test.'] },
  { id: 'mathtest', name: 'Math Tests', tr: 'Matematik Testleri', blurb: ['Firm-format arithmetic tests: fixed question count, one clock, +1 / −1.', 'Firma formatında aritmetik testleri: sabit soru sayısı, tek saat, +1 / −1.'] },
  { id: 'seqprac', name: 'Sequences Practice', tr: 'Dizi Pratiği', blurb: ['Number sequences at three levels, quick or full challenge.', 'Üç seviyede sayı dizileri, kısa veya tam deneme.'] },
  { id: 'seqtest', name: 'Sequences Tests', tr: 'Dizi Testleri', blurb: ['Firm-format sequence tests, including letter sequences.', 'Firma formatında dizi testleri, harf dizileri dahil.'] },
  { id: 'company', name: 'Company Assessments', tr: 'Firma Testleri', blurb: ['Full online assessments in each firm\'s format.', 'Her firmanın formatında tam online değerlendirmeler.'] },
  { id: 'deriv', name: 'Derivatives Exercises', tr: 'Türev Egzersizleri', blurb: ['Options, futures and ETF pricing drills.', 'Opsiyon, vadeli ve ETF fiyatlama alıştırmaları.'] },
  { id: 'cog', name: 'Cognitive Tests', tr: 'Bilişsel Testler', blurb: ['Reaction, memory, attention and reasoning games.', 'Tepki, hafıza, dikkat ve akıl yürütme oyunları.'] },
];

const L = (f: () => Promise<{ default: ComponentType<GameProps> }>) => lazy(f);
const Mental = L(() => import('./games/MentalMath'));
const Seq = L(() => import('./games/Sequences'));

export const GAMES: GameMeta[] = [
  // ---------- Market Making Games ----------
  { id: 'mmm', cat: 'mm', name: 'Make Me a Market - Facts & Guesstimates', time: ['~10 min', '~10 dk'], phase: 1, higherIsBetter: true,
    measures: [['Making a two-sided market under pressure', 'Baskı altında iki yönlü piyasa kurmak'], ['Calibrated 95% intervals', 'Kalibre %95 aralıklar'], ['Position, P&L and break-even arithmetic', 'Pozisyon, K/Z ve başabaş hesabı']],
    Comp: L(() => import('./games/MakeMarket')) },
  { id: 'probbet', cat: 'mm', name: 'Probability Betting Game', time: ['~5 min', '~5 dk'], phase: 1, higherIsBetter: true,
    measures: [['Spotting mispriced odds', 'Yanlış fiyatlanmış oranları görmek'], ['Kelly bet sizing', 'Kelly ile bahis boyutu'], ['Arbitrage with Insurance / Boost', 'Sigorta / Boost ile arbitraj']],
    Comp: L(() => import('./games/ProbBetting')) },
  { id: 'cards', cat: 'mm', name: 'Cards Market Making Game', time: ['~6 min', '~6 dk'], phase: 1, higherIsBetter: true,
    measures: [['Expected value of a sum of cards', 'Kart toplamının beklenen değeri'], ['Tracking a depleting deck', 'Azalan desteyi takip'], ['P&L arithmetic from memory', 'Hafızadan K/Z hesabı']],
    Comp: L(() => import('./games/CardsMM')) },
  { id: 'dicecards', cat: 'mm', name: 'Dice and Cards Game', time: ['~8 min', '~8 dk'], phase: 1, higherIsBetter: true,
    measures: [['Moments of a product of random variables', 'Rassal değişken çarpımının momentleri'], ['Standard deviation questions', 'Standart sapma soruları'], ['P&L from memory', 'Hafızadan K/Z']],
    Comp: L(() => import('./games/DiceCards')) },
  { id: 'fruit', cat: 'mm', name: 'Fruit Market Making Game', time: ['2–10 min', '2–10 dk'], phase: 1, higherIsBetter: true,
    measures: [['Speed of valuation', 'Değerleme hızı'], ['Discipline: skip when there is no edge', 'Disiplin: avantaj yoksa geç'], ['Applying rule changes first', 'Kural değişikliğini önce uygulamak']],
    Comp: L(() => import('./games/Fruit')) },
  { id: 'nextcard', cat: 'mm', name: 'Next Card Betting', time: ['~5 min', '~5 dk'], phase: 1, higherIsBetter: true,
    measures: [['Card counting', 'Kart sayma'], ['Kelly sizing at even money', 'Eşit oranda Kelly boyutlama'], ['Skipping zero-edge bets', 'Avantajsız bahsi geçmek']],
    Comp: L(() => import('./games/NextCard')) },
  { id: 'moc', cat: 'mm', name: 'Market of Cards - Group Game', time: ['~8 min', '~8 dk'], phase: 1, higherIsBetter: true,
    measures: [['Inferring hidden hands from quotes', 'Kotasyonlardan gizli eli çıkarmak'], ['Quoting a two-sided market on a sum', 'Toplam üzerine iki yönlü kotasyon'], ['Trading discipline against bots', 'Botlara karşı işlem disiplini']],
    Comp: L(() => import('./games/MarketOfCards')) },
  { id: 'etf', cat: 'mm', name: 'ETF Challenge', time: ['2–60 min', '2–60 dk'], phase: 1, higherIsBetter: true,
    measures: [['Spotting ETF vs basket arbitrage', 'ETF–sepet arbitrajını görmek'], ['Speed against competing bots', 'Rakip botlara karşı hız'], ['Reacting to news gaps', 'Haber boşluklarına tepki']],
    Comp: L(() => import('./games/ETFChallenge')) },
  { id: 'basketball', cat: 'mm', name: 'Basketball Game', time: ['~8 min', '~8 dk'], phase: 1, higherIsBetter: true,
    measures: [['Pricing live sports markets', 'Canlı maç piyasalarını fiyatlamak'], ['Managing correlated positions', 'İlişkili pozisyonları yönetmek'], ['Reading fatigue and momentum', 'Yorgunluk ve momentumu okumak']],
    Comp: L(() => import('./games/Basketball')) },
  { id: 'marble', cat: 'mm', name: 'The Marble Olympics', time: ['5–30 min', '5–30 dk'], phase: 1, higherIsBetter: true,
    measures: [['Pricing a product of two totals', 'İki toplamın çarpımını fiyatlamak'], ['Sniping stale quotes', 'Eski kalan kotasyonları yakalamak'], ['Pricing side bets with variance', 'Varyansla yan bahis fiyatlama']],
    Comp: L(() => import('./games/Marble')) },
  { id: 'fermi', cat: 'mm', name: 'Fermi Questions', time: ['~5 min', '~5 dk'], phase: 1, higherIsBetter: true,
    measures: [['Order-of-magnitude estimation', 'Büyüklük mertebesi tahmini'], ['General knowledge anchors', 'Genel kültür çapaları'], ['Structured top-down guesstimates', 'Yapılandırılmış yukarıdan-aşağı tahmin']],
    Comp: L(() => import('./games/Fermi')) },

  // ---------- Mental Math Practice ----------
  { id: 'mm-int', cat: 'mental', name: 'Integers Test', time: ['2 / 6 / 8 min', '2 / 6 / 8 dk'], phase: 1, higherIsBetter: true, measures: [['Integer arithmetic speed and accuracy', 'Tam sayı işlem hızı ve doğruluğu']], Comp: Mental },
  { id: 'mm-dec', cat: 'mental', name: 'Decimals Test', time: ['2 / 6 / 8 min', '2 / 6 / 8 dk'], phase: 1, higherIsBetter: true, measures: [['Decimal arithmetic speed and accuracy', 'Ondalık işlem hızı ve doğruluğu']], Comp: Mental },
  { id: 'mm-frac', cat: 'mental', name: 'Fractions Test', time: ['2 / 6 / 8 min', '2 / 6 / 8 dk'], phase: 1, higherIsBetter: true, measures: [['Fraction arithmetic speed and accuracy', 'Kesir işlem hızı ve doğruluğu']], Comp: Mental },
  { id: 'mm-full', cat: 'mental', name: 'Full Math Test', time: ['2 / 6 / 8 min', '2 / 6 / 8 dk'], phase: 1, higherIsBetter: true, measures: [['Switching between question types', 'Soru tipleri arasında geçiş']], Comp: Mental },
  { id: 'mm-custom', cat: 'mental', name: 'Mental Math Practice (Custom)', time: ['1–15 min', '1–15 dk'], phase: 1, higherIsBetter: true, measures: [['Targeted drilling of one weak operation', 'Zayıf bir işleme hedefli çalışma']], Comp: Mental },

  // ---------- Math Tests ----------
  { id: 'mt-akuna', cat: 'mathtest', name: 'Akuna Capital Math Test', time: ['80 q · 8 min', '80 soru · 8 dk'], phase: 1, higherIsBetter: true, measures: [['Typed mental arithmetic under one clock', 'Tek saatte yazarak zihinden işlem']], Comp: Mental },
  { id: 'mt-ao', cat: 'mathtest', name: 'All Options Math Test', time: ['80 q · 8 min', '80 soru · 8 dk'], phase: 1, higherIsBetter: true, measures: [['Multiple-choice arithmetic, no skipping', 'Atlamasız çoktan seçmeli işlem']], Comp: Mental },
  { id: 'mt-flow', cat: 'mathtest', name: 'Flow Traders Math Test', time: ['60 q · 6 min', '60 soru · 6 dk'], phase: 1, higherIsBetter: true, measures: [['Multiple-choice arithmetic, no skipping', 'Atlamasız çoktan seçmeli işlem']], Comp: Mental },

  // ---------- Sequences Practice ----------
  { id: 'seq-easy', cat: 'seqprac', name: 'Easy Sequences', time: ['12.5 / 25 min', '12,5 / 25 dk'], phase: 1, higherIsBetter: true, measures: [['Pattern recognition', 'Örüntü tanıma']], Comp: Seq },
  { id: 'seq-med', cat: 'seqprac', name: 'Medium Sequences', time: ['12.5 / 25 min', '12,5 / 25 dk'], phase: 1, higherIsBetter: true, measures: [['Pattern recognition', 'Örüntü tanıma']], Comp: Seq },
  { id: 'seq-hard', cat: 'seqprac', name: 'Hard Sequences', time: ['12.5 / 25 min', '12,5 / 25 dk'], phase: 1, higherIsBetter: true, measures: [['Layered and interleaved patterns', 'Katmanlı ve iç içe örüntüler']], Comp: Seq },

  // ---------- Sequences Tests ----------
  { id: 'st-akuna', cat: 'seqtest', name: 'Akuna Capital Sequences Test', time: ['24 q · 12 min', '24 soru · 12 dk'], phase: 1, higherIsBetter: true, measures: [['Typed number and letter sequences', 'Yazarak sayı ve harf dizileri']], Comp: Seq },
  { id: 'st-ao', cat: 'seqtest', name: 'All Options Sequences Test', time: ['26 q · 25 min', '26 soru · 25 dk'], phase: 1, higherIsBetter: true, measures: [['Multiple-choice sequences, free navigation', 'Serbest gezinmeli çoktan seçmeli diziler']], Comp: Seq },
  { id: 'st-flow', cat: 'seqtest', name: 'Flow Traders Sequences Test', time: ['26 q · 25 min', '26 soru · 25 dk'], phase: 1, higherIsBetter: true, measures: [['Multiple-choice sequences, free navigation', 'Serbest gezinmeli çoktan seçmeli diziler']], Comp: Seq },

  // ---------- Phase 2 (coming) ----------
  ...([
    ['company', 'Akuna Capital Trading Test (HackerRank)'], ['company', 'Akuna Capital ABC Game'], ['company', 'Citadel Securities Online Assessment'],
    ['company', 'DRW Online Assessment'], ['company', 'Da Vinci Online Assessment'], ['company', 'Five Rings Online Assessment'],
    ['company', 'IMC HackerRank Test'], ['company', 'Mako Aptitude Test'], ['company', 'Maven Securities Numerical Test'], ['company', 'SIG Problem Solving Assessment'],
    ['deriv', 'ETF Market Making Exercises'], ['deriv', 'Futures & Basis Exercises'], ['deriv', 'Options Breakeven Calculations'], ['deriv', 'Options Market Making Exercises'],
    ['cog', 'All Options Multitasking Test'], ['cog', 'All Options Reaction Test'], ['cog', 'Arctic Shores Arrow Game'], ['cog', 'Arctic Shores Balloon Game'],
    ['cog', 'Arctic Shores Expressions Game'], ['cog', 'Arctic Shores Order Game'], ['cog', 'Arctic Shores Security Door'], ['cog', 'Memory Grid Test (NeurOlympics 1)'],
    ['cog', 'Cannon Interception Test (NeurOlympics 2)'], ['cog', 'Connect Test (NeurOlympics 3)'], ['cog', 'Attention Test (NeurOlympics 4)'], ['cog', 'NeurOlympics Full Run'],
    ['cog', 'SHL Inductive Reasoning Test'],
  ] as const).map(([cat, name], i): GameMeta => ({ id: `p2-${i}`, cat, name, time: ['', ''], phase: 2, measures: [] })),
];

export const gameById = (id: string) => GAMES.find((g) => g.id === id);
export const catById = (id: string) => CATEGORIES.find((c) => c.id === id)!;
