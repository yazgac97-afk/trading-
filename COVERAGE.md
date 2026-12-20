# Coverage matrix — 41 registered activities (v1.8.0)

Smoke = `test/coverage.py`: start from the lobby, generic keys/taps for up to 22 s with the smallest time/round limits the game's settings allow, then result or a clean exit through Back. Desktop 1366×768 and phone 390×800 are **viewport emulation in headless Chrome**, not an Android device or emulator.
Probe = game-specific evidence in `test/run_unit.py`, `test/run_fixtures.py`, `test/brief.py`, `test/ux.py`. "Open" means the brief's game-specific check has not been implemented yet.

| ID | Registry id | Game | Brief probe | Desktop smoke | Phone smoke | Probe evidence |
|---|---|---|---|---|---|---|
| M01 | `trading-game` | Trading Oyunu | Quote-maker/taker phases, inventory signs, end reconciliation | ↩ exited cleanly (117 inputs) | ↩ exited cleanly (118 inputs) | Open: no dedicated probe; smoke only |
| M02 | `etf-arb` | ETF Arbitraj Oyunu | Basket sum, fee basis, quantity limit, NAV hidden in assessment | ✓ finished (12 inputs) | ✓ finished (13 inputs) | Partly: etfPnl fixtures (S07, 7 cases incl. break-even 14/15, zero edge); NAV-hiding not probed |
| M03 | `card-game` | Kart Oyunu | Eligible deck after events, signed payoff, pass vs timeout, settlement | ↩ exited cleanly (118 inputs) | ↩ exited cleanly (118 inputs) | Partly: cardRest/cardEV fixtures (38.72, black-only 13.4583, toy enumeration); pass vs timeout + P&L answers (brief S17); "worth" events not probed |
| M04 | `dice-game` | Zar Piyasa Yapıcılık Oyunu | Hidden-dice EV 3.5 each, limits, balance | ✓ finished (10 inputs) | ✓ finished (11 inputs) | Partly: shares taker engine (pass/timeout, price-ordered buttons); dice EV not fixture-tested |
| M05 | `fermi-est` | Fermi Tahmin Oyunu | Units, bound order, interval scoring | ✓ finished (3 inputs) | ✓ finished (13 inputs) | Partly: fermiScore unit tests (5 cases); reversed endpoints not probed |
| M06 | `event-contracts` | Olay Kontratları Oyunu | Fill direction, binary settlement, calibration | ✓ finished (8 inputs) | ✓ finished (15 inputs) | Open: smoke only |
| M07 | `higher-lower` | Büyük mü Küçük mü | Equal-rank rule, replacement, stake bounds | ✓ finished (0 inputs) | ✓ finished (0 inputs) | Open: smoke only |
| M08 | `betting-board` | Bahis Tahtası Oyunu | Odds format, exclusive outcomes, net by outcome | ✓ finished (19 inputs) | ✓ finished (18 inputs) | Open: smoke only |
| N01 | `math-trainer` | Matematik Antrenörü | Carries, negatives, filters, caps, numpad, last question at expiry | ✓ finished (18 inputs) | ✓ finished (13 inputs) | Covered: brief A04–A07 (commit rules, held Enter, double input, deadline), shortcut library 3,000 random, 44 + 81 method |
| N02 | `sequence-trainer` | Dizi Antrenörü | Rule proof, no competing answers | ✓ finished (13 inputs) | ✓ finished (46 inputs) | Open: smoke only |
| N03 | `fractions` | Kesirden Ondalığa | Terminating/recurring, exact vs rounded, separators, fraction input | ✓ finished (19 inputs) | ✓ finished (14 inputs) | Covered: fracJudge 12 cases + validate; brief S20 (rule shown, 6/16 message, comma decimal) |
| N04 | `scale-weights` | Terazi Ağırlıkları | Solvability, unique answer | ✓ finished (40 inputs) | ✓ finished (19 inputs) | Open: smoke only |
| N05 | `divisibility` | Bölünebilme Kuralları 2–20 | Rule vs remainder incl. zero/negative intermediates, Y/N | ✓ finished (12 inputs) | ✓ finished (10 inputs) | Covered: 1..2,500 × 2–20 rule = remainder, 95/57 by 19, 21/49 by 7, quotient/remainder text; existing 5,700 random |
| P01 | `prob-trainer` | Olasılık Antrenörü | Sample space, replacement, tolerance, payout vs profit | ✓ finished (13 inputs) | ✓ finished (33 inputs) | Partly: Kelly / binary Kelly unit tests; 25% × 30 = 7.5 oracle only |
| F01 | `fermi-questions` | Fermi Soruları | Assumptions, units, defensible ranges | ✓ finished (14 inputs) | ✓ finished (27 inputs) | Open: smoke only |
| T01 | `etf-mm` | ETF Piyasa Yapıcılığı | Two-sided quote, hedge direction, cost, inventory | ✓ finished (7 inputs) | ✓ finished (33 inputs) | Partly: 6 generators × 300 produce valid answers |
| T02 | `options-mm` | Opsiyon Piyasa Yapıcılığı | Strike/expiry/vol conventions, payoff and hedge sign | ✓ finished (28 inputs) | ✓ finished (50 inputs) | Partly: 8 generators × 300; ATM 0.4σS√T within 1% of Black–Scholes |
| T03 | `futures-basis` | Vadeli & Baz | Basis sign, day count, carry, dividends | ✓ finished (25 inputs) | ✓ finished (83 inputs) | Partly: 8 generators × 300; cost-of-carry unit test |
| T04 | `prediction-mm` | Tahmin Piyasaları | Payout scale, implied probability, fees, complements | ✓ finished (18 inputs) | ✓ finished (100 inputs) | Partly: 6 generators × 300 |
| C01 | `task-switch` | Görev Değiştirme | Cue→rule, repeat/switch labels, warm-up | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Open: smoke only |
| C02 | `response-conflict` | Tepki Çatışması | Flanker/Simon/arrows/mixed, mapping, breakdowns | ✓ finished (20 inputs) | ✓ finished (15 inputs) | Covered: rcAnalyse fixture (36/4, 20/21 vs 16/19, unrounded cost, net/min); session mapping shown before onset |
| C03 | `pincode` | Pinkod Oyunu | Leading zeros, repeat/reverse/sort, no answer leak | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Partly: string comparison (0041 stays 0041) by code reading; phase labels added; session timer (ux) |
| C04 | `cube-folding` | Küp Katlama | Rotation vs mirror, no duplicate choices | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Partly: 11 nets fold closed, 24-element rotation group |
| C05 | `code-match` | Kod Eşleştirme | One exact match, I/l/1 and O/0 | ✓ finished (14 inputs) | ✓ finished (6 inputs) | Open: smoke only |
| C06 | `grid-recall` | Izgara Hatırlama | Targets independent of orientation | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Partly: session timer + denominators (ux v1.7) |
| C07 | `intercept` | Önleme | Collision timing across refresh rates | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Open: smoke only |
| C08 | `hold-fire` | Ateşi Tut | Withhold vs miss vs false alarm | ✓ finished (9 inputs) | ✓ finished (12 inputs) | Open: smoke only |
| C09 | `signal-odds` | Sinyal Olasılıkları | Forecast frozen before outcome | ✓ finished (12 inputs) | ✓ finished (13 inputs) | Partly: answered-count denominator (v1.7) |
| C10 | `box-search` | Kutu Arama | Stable cell IDs, one-time credit | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Open: smoke only |
| C11 | `dial-lock` | Kadran Kilidi | Wraparound, direction, timing | ↩ exited cleanly (118 inputs) | ↩ exited cleanly (119 inputs) | Open: smoke only |
| C12 | `shape-match` | Şekil Eşleştirme | Symmetric cases, timing from presentation | ↩ exited cleanly (119 inputs) | ↩ exited cleanly (119 inputs) | Open: smoke only |
| C13 | `multitasking` | Çoklu Görev | Concurrent deadlines, focus, subscores | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Open: smoke only |
| C14 | `trust-game` | Güven Oyunu | Payoff matrix, no premature hidden action | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Open: smoke only |
| C15 | `hidden-rules` | Gizli Kurallar | Transitions, equivalent rules | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Open: smoke only |
| C16 | `build-pattern` | Deseni Kur | Equivalent constructions | ✓ finished (13 inputs) | ✓ finished (13 inputs) | Open: smoke only |
| C17 | `target-number` | Hedef Sayı | Restricted parser, reachability | ✓ finished (0 inputs) | ✓ finished (0 inputs) | Partly: solver finds 24 from 1,2,3,4, evaluates, reports impossible |
| C18 | `pump` | Pompa | Pump/burst/cash-out exclusive | ✓ finished (0 inputs) | ✓ finished (0 inputs) | Open: smoke only |
| C19 | `skyline` | Silüet | Legal moves, minimum vs solver | ✓ finished (12 inputs) | ✓ finished (11 inputs) | Open: smoke only |
| C20 | `mystery-figure` | Gizemli Figür | Repeated symbols, exact feedback counts | ✓ finished (13 inputs) | ✓ finished (7 inputs) | Open: smoke only |
| C21 | `sweet-spot` | Tatlı Nokta | Arcs across 0°, single-hit credit | ↩ exited cleanly (118 inputs) | ↩ exited cleanly (119 inputs) | Open: smoke only |
| C22 | `inductive` | Tümevarımsal Akıl Yürütme Testi | Unique correct panel, distinct choices | ✓ finished (19 inputs) | ✓ finished (17 inputs) | Open: smoke only |

Registry ids not mapped: none. Smoke: desktop 41/41, phone 41/41.
Game-specific probes: Covered 4 · Partly 14 · Open 23.
