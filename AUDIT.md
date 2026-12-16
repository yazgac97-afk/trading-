# Trading Interview — per-game audit (Dec 2026 upgrade)

Every game was opened in all three modes (Reference, Coach, Custom), started, played for several answers or
actions, finished where possible, and its rules page opened, in a headless Chromium run (156 runs, 0 page errors,
0 external network requests). Rules, scoring, formulas, clocks and generators were re-read against the rule pages
built from the source site; the unit tests listed below check the maths.

Original rules are kept in Reference mode. Everything added (Coach, Custom, analytics, explanations, decision
analysis, study extensions) is labelled as an enhancement in the interface.

| id | game | reference format | modes | answers logged | decision analysis | maths verified by | changed in this audit |
|---|---|---|---|---|---|---|---|
| `mmm` | Make Me a Market - Facts & Guesstimates | ~10 min | generic (rules docked in Coach; own setup in Custom) | — | yes | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | Adverse-selection analysis of every trade added after the game. |
| `probbet` | Probability Betting Game | ~5 min | generic (rules docked in Coach; own setup in Custom) | — | — | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | — |
| `cards` | Cards Market Making Game | ~6 min | dedicated | yes | yes | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | Reference now hides the EV hint (it was a Trading Interview practice aid, not part of the original); Coach always shows it. |
| `dicecards` | Dice and Cards Game | ~8 min | dedicated | yes | yes | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | Same hint handling as Cards. |
| `fruit` | Fruit Market Making Game | 2–10 min | generic (rules docked in Coach; own setup in Custom) | — | yes | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | — |
| `nextcard` | Next Card Betting | ~5 min | generic (rules docked in Coach; own setup in Custom) | — | — | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | — |
| `moc` | Market of Cards - Group Game | ~8 min | generic (rules docked in Coach; own setup in Custom) | — | yes | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | Your naive fair value at each trade stored for the analysis. |
| `etf` | ETF Challenge | 2–60 min | generic (rules docked in Coach; own setup in Custom) | — | yes | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | — |
| `basketball` | Basketball Game | ~8 min | generic (rules docked in Coach; own setup in Custom) | — | yes | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | Fair value at the moment of each trade is now stored, so decision quality can be judged. |
| `marble` | The Marble Olympics | 5–30 min | generic (rules docked in Coach; own setup in Custom) | — | yes | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | Fair value at each trade stored for the analysis. |
| `fermi` | Fermi Questions | ~5 min | dedicated | yes | — | engines.test (dice/cards SD, card EV, value of information, fruit events, MoC averages, basketball totals, marble side bets), phase2/generators (probability betting exact probabilities, Kelly, fermi log scoring) | Coach: untimed, no forfeit; answers logged (within ×2 = correct). |
| `mm-int` | Integers Test | 2 / 6 / 8 min | dedicated | yes | — | generators.test: every preset answer, operator lists, repetition, parsing; upgrade.test: 600 method explanations end on the right answer | — |
| `mm-dec` | Decimals Test | 2 / 6 / 8 min | dedicated | yes | — | generators.test: every preset answer, operator lists, repetition, parsing; upgrade.test: 600 method explanations end on the right answer | — |
| `mm-frac` | Fractions Test | 2 / 6 / 8 min | dedicated | yes | — | generators.test: every preset answer, operator lists, repetition, parsing; upgrade.test: 600 method explanations end on the right answer | — |
| `mm-full` | Full Math Test | 2 / 6 / 8 min | dedicated | yes | — | generators.test: every preset answer, operator lists, repetition, parsing; upgrade.test: 600 method explanations end on the right answer | — |
| `mm-custom` | Mental Math Practice (Custom) | 1–15 min | dedicated | yes | — | generators.test: every preset answer, operator lists, repetition, parsing; upgrade.test: 600 method explanations end on the right answer | Extended builder in Custom mode (count, seconds per question, penalty, negatives, feedback, saved configs). |
| `mt-akuna` | Akuna Capital Math Test | 80 q · 8 min | dedicated | yes | — | as mental + firm counts/clocks in FIRM table | — |
| `mt-ao` | All Options Math Test | 80 q · 8 min | dedicated | yes | — | as mental + firm counts/clocks in FIRM table | — |
| `mt-flow` | Flow Traders Math Test | 60 q · 6 min | dedicated | yes | — | as mental + firm counts/clocks in FIRM table | — |
| `seq-easy` | Easy Sequences | 12.5 / 25 min | dedicated | yes | — | generators.test: distinct choices containing the answer | — |
| `seq-med` | Medium Sequences | 12.5 / 25 min | dedicated | yes | — | generators.test: distinct choices containing the answer | — |
| `seq-hard` | Hard Sequences | 12.5 / 25 min | dedicated | yes | — | generators.test: distinct choices containing the answer | — |
| `st-akuna` | Akuna Capital Sequences Test | 24 q · 12 min | dedicated | yes | — | generators.test + firm table | — |
| `st-ao` | All Options Sequences Test | 26 q · 25 min | dedicated | yes | — | generators.test + firm table | — |
| `st-flow` | Flow Traders Sequences Test | 26 q · 25 min | dedicated | yes | — | generators.test + firm table | — |
| `co-akuna-tt` | Akuna Capital Trading Test (HackerRank) | 60 q · 28 min | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | — |
| `co-akuna-abc` | Akuna Capital ABC Game | 18 q · 25–60 s each | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | Coach: double time and the working after each answer. |
| `co-citadel` | Citadel Securities Online Assessment | 15 q · 30 min | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | — |
| `co-drw` | DRW Online Assessment | 6 q · 45 min | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | — |
| `co-davinci` | Da Vinci Online Assessment | 20 q · 12 min | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | — |
| `co-fiverings` | Five Rings Online Assessment | 17 q · 1 min each | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | — |
| `co-imc` | IMC HackerRank Test | 4 / 10 / 20 q · 3 min each | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | — |
| `co-mako` | Mako Aptitude Test | 37 q · 15 min | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | — |
| `co-maven` | Maven Securities Numerical Test | 101 q · 4 sections | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | Custom mode can drop sections and change the clock multiplier. |
| `co-sig` | SIG Problem Solving Assessment | 17 q · 60 min | dedicated | yes | — | phase2.test: every firm builds the right number of self-consistent items; quant templates answer themselves; Monte Carlo agrees with closed forms | — |
| `dv-etf` | ETF Market Making Exercises | 10 q | dedicated | yes | — | phase2.test: every derivatives generator checks its own answer | — |
| `dv-fut` | Futures & Basis Exercises | 10 q | dedicated | yes | — | phase2.test: every derivatives generator checks its own answer | — |
| `dv-be` | Options Breakeven Calculations | 10 q | dedicated | yes | — | phase2.test: every derivatives generator checks its own answer | — |
| `dv-omm` | Options Market Making Exercises | 10 q | dedicated | yes | — | phase2.test: every derivatives generator checks its own answer | — |
| `cg-multi` | All Options Multitasking Test | 3 / 6 / 9 min | generic (rules docked in Coach; own setup in Custom) | — | — | browser smoke only (behavioural tasks) | — |
| `cg-reaction` | All Options Reaction Test | 2 / 5 / 10 min | generic (rules docked in Coach; own setup in Custom) | yes | — | browser smoke only (behavioural tasks) | — |
| `cg-arrow` | Arctic Shores Arrow Game | ~2 min | generic (rules docked in Coach; own setup in Custom) | yes | — | browser smoke only (behavioural tasks) | — |
| `cg-balloon` | Arctic Shores Balloon Game | ~5 min | generic (rules docked in Coach; own setup in Custom) | — | — | browser smoke only (behavioural tasks) | — |
| `cg-expr` | Arctic Shores Expressions Game | 3 min | generic (rules docked in Coach; own setup in Custom) | — | — | browser smoke only (behavioural tasks) | — |
| `cg-order` | Arctic Shores Order Game | 15 × 60 s | generic (rules docked in Coach; own setup in Custom) | — | — | browser smoke only (behavioural tasks) | — |
| `cg-door` | Arctic Shores Security Door | ~3 min | generic (rules docked in Coach; own setup in Custom) | — | — | browser smoke only (behavioural tasks) | — |
| `cg-memory` | Memory Grid Test (NeurOlympics 1) | ~4 min | generic (rules docked in Coach; own setup in Custom) | — | — | browser smoke only (behavioural tasks) | — |
| `cg-cannon` | Cannon Interception Test (NeurOlympics 2) | ~2 min | generic (rules docked in Coach; own setup in Custom) | — | — | browser smoke only (behavioural tasks) | — |
| `cg-connect` | Connect Test (NeurOlympics 3) | ~2 min | generic (rules docked in Coach; own setup in Custom) | yes | — | browser smoke only (behavioural tasks) | — |
| `cg-attention` | Attention Test (NeurOlympics 4) | ~2 min | generic (rules docked in Coach; own setup in Custom) | yes | — | browser smoke only (behavioural tasks) | — |
| `cg-full` | NeurOlympics Full Run | ~10 min | generic (rules docked in Coach; own setup in Custom) | yes | — | browser smoke only (behavioural tasks) | — |
| `cg-shl` | SHL Inductive Reasoning Test | 15 items · 18 min | generic (rules docked in Coach; own setup in Custom) | — | — | browser smoke only (behavioural tasks) | — |

## Findings fixed during the audit
- Result screens compared a run with every earlier run of the game; they now compare within the same mode only.
- The EV hint in Cards and Dice & Cards was a Trading Interview addition shown in the original format; it is now off in Reference.
- Market games did not keep the fair value at the moment of a trade (Basketball, Marble, Market of Cards); they do now, which
  makes the expected-vs-realised attribution possible.
- History was capped at 500 runs per game (old runs silently dropped); the cap is now 5,000, and the answer log folds
  old rows into daily totals instead of deleting them.
- Phone/fold layout: the main column was squeezed to a third of the width below 760 px after the sidebar became resizable; fixed.

## Known limits
- Cognitive tests have no dedicated Coach/Custom logic: Coach docks the rules next to the game, Custom uses each game's own setup.
- Betting games (Probability Betting, Next Card) keep their own review tables rather than the trade blotter.
- Library content (1,071 questions, 237 lessons, 125 pages) is the site's English text; the interface around it is bilingual.
