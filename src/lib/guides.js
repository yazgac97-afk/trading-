// Rules & How-to-Play content for every game. All original text.
export const GUIDES = {
  guess: {
    overview: "Make Me a Market is the classic interview exercise: you are the market maker for a numeric fact you only partially know, and an informed counterparty trades against your quotes. It trains three skills at once — calibrated estimation, quote management under adverse flow, and keeping a mental blotter (position, average price, break-even) while under pressure.",
    settings: [
      "Max spread (5% / 10% / 20% / 30%): the widest your ask − bid may be, measured against your own mid-price. Tighter caps force you to commit to a level; 5% is genuinely hard because almost any uncertainty exceeds it.",
      "Rounds (3 / 5): how many times the counterparty gets to trade against you. More rounds means more fills to track and a heavier technicals section.",
      "Counterparty (Standard / Sharp): how accurate the trader's private view of the answer is. Standard is ±3% noisy; Sharp is ±0.8%, meaning almost every quote that misses the truth gets punished.",
      "Lot size (1 / 5 / 10): how many lots each fill carries. Larger lots multiply both PnL and the arithmetic in the technicals."
    ],
    rules: [
      "A question with a numeric answer is drawn; that reference value is the settlement price every trade is judged against at the end.",
      "Step 1 — the interval: before quoting, you enter a lower and upper bound you are 95% confident contain the answer. It is locked and graded at settlement.",
      "Step 2 — the market: each round you enter a bid (the price you are committed to BUY at) and an ask (the price you are committed to SELL at). The ask must be above the bid, and the width may not exceed the max-spread setting; an invalid market is rejected and the round waits.",
      "The counterparty holds a noisy private view of the true answer. If your ask sits below their view, they buy from you at the ask — you are now SHORT that many lots. If your bid sits above their view, they sell to you at the bid — you are LONG. If your market contains their view, no trade happens.",
      "One trade at most per round; every fill is logged in the game activity table with its side and price.",
      "Between rounds you may move your bid and ask freely (subject to the width cap). This is where the game is really played: your fills tell you which way your level is wrong.",
      "After the final round, the technicals: with the log still visible but from your own tracking, you state your net position in lots (+ long, − short, 0 flat), your average traded price across fills, and your break-even — the single price at which closing your entire net position would make total PnL exactly zero. Break-even is only asked when you are not flat.",
      "Settlement: each long fill earns (truth − price) × lots; each short fill earns (price − truth) × lots. All fills sum to your PnL."
    ],
    scoring: [
      "PnL component: your total PnL is normalised by 1% of the reference value, then capped to the range −10…+10. This keeps big-number questions and small-number questions comparable.",
      "+2 if your stated net position is exactly right.",
      "+1 if your stated average price is within ±0.5 of the true average.",
      "+1 if your stated break-even is within ±0.5 of the true break-even (granted automatically when you finish flat).",
      "+1 if the reference value landed inside your 95% interval.",
      "Maximum realistic score ≈ 15; a disciplined flat game with correct technicals still scores positively."
    ],
    howto: [
      "Estimate before touching the inputs: decompose the quantity Fermi-style and settle on a single number plus an honest uncertainty band.",
      "Set the interval from that band — if your gut says 300 ± a lot, an interval like 180–520 is honest; 280–320 is bravado.",
      "Round 1: centre the market on your estimate at (or near) full allowed width.",
      "After a fill, shift the whole market in the direction of the flow: lifted (they bought) → both prices up; hit (they sold) → both prices down. The size of the shift should reflect how sharp the counterparty setting is.",
      "Keep a running blotter out loud in your head after every fill: 'short 2, sold at 140 and 170, cash +310, break-even 155'.",
      "Before submitting technicals, recompute break-even from first principles: cash = sell proceeds − buy costs; break-even = −cash ÷ net position."
    ],
    mistakes: [
      "Quoting around the mid of your interval instead of your best estimate — the interval is a confidence statement, not a price.",
      "Nudging the market by 1–2 after a fill against a Sharp counterparty; their view is nearly exact, so a small nudge just donates another lot.",
      "Confusing average price with break-even. They only coincide when all your fills are on one side.",
      "Forgetting the sign convention in the technicals: being lifted makes you SHORT, not long."
    ],
    tips: [
      "Flow is information you paid for — a fill should always move your next quote, never leave it unchanged.",
      "If you truly have no idea, quote wide, stay near the width cap, and treat the first two fills purely as price discovery.",
      "In a real interview, verbalise the update rule ('I was lifted so I'm shifting up by half my spread') — the reasoning is what's being graded."
    ],
    example: "Question: litres in a US oil barrel, max spread 20%, 1 lot, 3 rounds. Your estimate: ~150, so you quote 135 at 160 (mid 147.5, width 25 ≤ 29.5 allowed). Round 1: trader buys at 160 → you are short 1. You shift up: 150 at 175. Round 2: trader buys at 175 → short 2. You shift again: 165 at 190. Round 3: no trade — your market contained their view. Truth: 159. PnL = (160 − 159) + (175 − 159) = +17 → strongly positive. Technicals: position −2; average (160+175)/2 = 167.5; cash = +335, so break-even = 335 ÷ 2 = 167.5 (equal to the average because both fills were sells). Interval 120–200 contained 159 → +1."
  },

  cards: {
    overview: "The Cards Game is a market-taking exercise wrapped around a memory drill. A dealer quotes a two-sided market on the sum of hidden cards; the quote is deliberately unreliable, and your job is to compare it against a fair value that drifts as the deck depletes — then prove you can settle your own trade from a brief glimpse of the cards.",
    settings: [
      "Rounds (5 / 8 / 10): session length. Longer sessions make deck drift a bigger factor, because more cards leave without replacement.",
      "Cards per round (3 / 4 / 5): how many cards are summed. More cards raise both the fair value and the memorisation load.",
      "Deck EV helper (shown / hidden): whether the header displays the live average value of the remaining deck. Hiding it forces you to track departures yourself — the true hard mode.",
      "Ace value (1 / 14): with ace = 1 a full deck averages 7.0 per card; with ace = 14 it averages 8.0.",
      "Reveal time (10s / 7s / 4s / 2s): how long the cards stay face up before you must settle from memory."
    ],
    rules: [
      "Card values: 2–10 at face value, J = 11, Q = 12, K = 13, ace per setting.",
      "Each round, N cards are drawn face down from the REMAINING deck — dealt cards never return until you start a new session.",
      "The house quotes a bid and an ask on the sum. The quote's mid is fair value plus a random shift of up to about ±4 points, with a spread of 2–4 points; sometimes it is honest, often it is not.",
      "Fair value = (current average of the remaining deck) × (cards per round). Because the deck shrinks, this number moves every round.",
      "You act once per round: Buy at the ask, Sell at the bid, or No trade — choosing 1, 5 or 10 shares.",
      "The cards flip face up for the reveal time, then hide. You then type your settlement: if you traded, your exact PnL — (sum − price) × shares for a buy, (price − sum) × shares for a sell; if you passed, the exact sum of the cards.",
      "Your bankroll (starting 500) moves by your true PnL regardless of what you type; typing the settlement correctly is scored separately."
    ],
    scoring: [
      "Session score = (final bankroll − 500) ÷ 10 + 2 × (number of exact settlements).",
      "An exact settlement means matching the true figure precisely — no tolerance.",
      "A passed round still requires the sum; getting it exactly right earns the same +2."
    ],
    howto: [
      "Read the deck average in the header (or your own tracked figure), multiply by the card count, and fix that fair value in mind before looking at the quote.",
      "Trade only when fair is strictly outside the quoted market; when the quote straddles fair, press No trade.",
      "Size to the gap: fair beyond the quote by 3+ points justifies 5–10 shares; a 1-point edge is a 1-share trade at most.",
      "During the reveal: add left to right once, subtract the price, multiply by shares, and rehearse the final number until the input box appears.",
      "If the EV helper is hidden, keep a running tally of high/low cards seen and adjust 7.0 (or 8.0) up or down accordingly."
    ],
    mistakes: [
      "Anchoring on 21 forever: after two rounds heavy with face cards, fair for 3 cards may be 19.5, not 21.",
      "Trading every round — the pass is a scoring decision, and forced trades against fair quotes bleed the bankroll.",
      "Recomputing the sum during settlement instead of rehearsing it during the reveal; at 2 seconds there is no second chance.",
      "Sign slips on short PnL: sold at 24, sum 19 is PLUS five per share."
    ],
    tips: [
      "Deck drift compounds late in 8–10 round sessions — the last rounds are where the biggest honest edges appear.",
      "The 2-second Expert reveal is a chunking drill: read the cards as one group ('9-4-6 → 19'), not three separate values.",
      "Exact settlements are the steadier half of the score; protect them before chasing PnL."
    ],
    example: "Settings: 3 cards, ace = 1, EV shown. Header reads deck EV 6.82 (several kings already gone), so fair = 20.5. The quote is 23 bid / 25 ask — entirely above fair. You sell 10 shares at 23. Reveal: 8♦ 3♣ 7♠ = 18, hidden again. Settlement: (23 − 18) × 10 = +50. You type 50 → bankroll +50 and the +2 exactness bonus."
  },

  fermi: {
    overview: "Fermi Questions trains order-of-magnitude estimation — the skill of getting usefully close to a number nobody knows by decomposing it into factors everybody half-knows. Traders use it constantly: sizing markets, sanity-checking models, quoting guesstimates.",
    settings: [
      "Time per question (60s / 45s / 30s): the countdown. At zero, whatever is in the box is submitted; an empty or invalid box scores 0.",
      "Mode (single / run of 5): single questions record individually; a run of 5 shows a running cumulative total across five consecutive questions."
    ],
    rules: [
      "Each question is badged FACT (a real figure you could look up) or GUESSTIMATE (a quantity that only exists through estimation). Both are answered the same way.",
      "You enter one positive number; plain (2500000) and scientific (2.5e6) notation are both accepted.",
      "Grading compares your answer G with the reference R via the ratio max(G/R, R/G) — direction of error doesn't matter, only the multiple.",
      "References are deliberately rough; the game is about landing in the right region, not hitting a decimal."
    ],
    scoring: [
      "Ratio ≤ 2 → 3 points. Ratio ≤ 5 → 2 points. Ratio ≤ 10 → 1 point. Beyond 10× → 0.",
      "Timeouts with no valid number score 0 and are recorded as timeouts in your stats.",
      "In run mode the five scores sum; 11+ out of 15 is strong calibration."
    ],
    howto: [
      "Pick a decomposition within the first ten seconds: population × rate, area × density, count × frequency × size.",
      "Estimate each factor to one significant figure and track the powers of ten separately from the leading digits.",
      "Multiply, reassemble, and write the result in scientific notation directly.",
      "Spend the final seconds on a magnitude sanity check against an anchor you trust ('more than a million? less than a billion?')."
    ],
    mistakes: [
      "Typing long zero-strings under pressure and losing a factor of ten — use e-notation.",
      "Polishing one factor to three digits while another is off by 5× — precision belongs to the weakest factor.",
      "Freezing on GUESSTIMATE questions looking for a remembered fact that doesn't exist; the decomposition IS the answer."
    ],
    tips: [
      "Memorise a small anchor kit: world population 8e9, seconds per year 3.15e7, a big city 1e7 people, Earth circumference 4e7 m.",
      "Two independent decompositions agreeing within one order of magnitude is as good as certainty here.",
      "Review every miss: find WHICH factor broke, not just that the total missed."
    ],
    example: "'How many litres of water fill an Olympic pool?' Decompose: 50 m × 25 m × 2 m = 2,500 m³; each m³ is 1,000 L → 2.5e6 litres. Reference 2.5e6 → ratio 1.0 → 3 points, with 40 seconds to spare."
  },

  math: {
    overview: "The Mental Math Sprint is the raw speed layer under every other game: quote comparisons, product markets and Kelly stakes all reduce to fast, accurate arithmetic. The format mirrors the timed screening tests used by trading firms.",
    settings: [
      "Duration (2 / 5 / 8 minutes): the classic screening formats. Eight minutes is an endurance test as much as a speed test.",
      "Level (1 / 2 / 3): 1 uses 2-digit add/subtract and times-table multiply/divide; 2 moves to 3-digit add/subtract and 2-digit × 2-digit; 3 is 4-digit add/subtract and up to 3-digit × 2-digit.",
      "Operations (mixed / add-sub / multiplication / division): focus drills for a single operation family."
    ],
    rules: [
      "Questions stream one at a time; submitting (Enter) immediately shows the next.",
      "Correct = +1. Wrong = −0.5. There is no skip and no partial credit; division questions always divide cleanly.",
      "The timer bar and the ✅/❌ counters stay visible throughout."
    ],
    scoring: [
      "Score = correct − 0.5 × wrong.",
      "Accuracy (correct ÷ attempted) and pace (correct per minute) are stored with every session for the stats page."
    ],
    howto: [
      "Compute left to right — hundreds, tens, units — so the answer forms in typing order.",
      "Split multiplications into anchor products: 47 × 23 = 47 × 20 + 47 × 3.",
      "For subtraction, complement up: 703 − 458 = (458 → 500 is 42) + 203 = 245.",
      "Type with one hand on the number keys, submit with Enter as the last digit lands."
    ],
    mistakes: [
      "Guessing when unsure: at −0.5 a guess must be over 33% likely to be right just to break even — rework instead.",
      "Losing the carry in 3-digit sums by jumping around; strict left-to-right order prevents it.",
      "Sprinting the first minute and misfiring for the rest — the penalty structure rewards even pacing."
    ],
    tips: [
      "The trend line on your stats page matters more than any single sprint — short daily sessions compound fast.",
      "Multiplication-only drills at Level 2 are the highest-transfer practice for the Fruit and Dice product markets."
    ],
    example: "Level 2, question '386 + 547': left to right — 800, then 120 → 920, then 13 → 933. Enter. Target rhythm is one such question every 6–8 seconds with zero misses."
  },

  prob: {
    overview: "Probability Betting turns odds-reading into a discipline: every round the house prices a menu of random events, and your edge comes from pricing them yourself first, betting only where the house is generous, and sizing with the Kelly criterion instead of feel.",
    settings: [
      "House pricing (Generous / Realistic / Razor): how far quoted odds stray from fair. Generous leaves obvious value; Razor leaves edges of only a few percent that still deserve (small) bets.",
      "Events per round (6 / 9 / 12): the size of the menu you must price inside one round.",
      "Rounds (5 / 8): session length; the bankroll compounds across rounds."
    ],
    rules: [
      "Each round independently rolls two dice, draws two distinct cards from a fresh 52-card deck, and flips three coins.",
      "Events are quoted with net odds 'X : 1' — a winning 100 stake returns the 100 plus 100 × X profit; a loss forfeits the stake.",
      "A quote of X : 1 implies probability 1/(X + 1). Fair odds for a true probability p are (1 − p)/p.",
      "You may stake any subset of events; total staked (including specials) cannot exceed your balance.",
      "Specials settle on the NET result of your regular bets in that round: the Put pays 1.2 : 1 if that net is a loss; the Call pays 0.9 : 1 if it is a profit. Zero regular stakes means the Call cannot win.",
      "After submitting, the round's dice, cards and coins are shown with every bet's outcome, the fair odds beside the taken odds, and the round net."
    ],
    scoring: [
      "Session score = final balance − 1,000 after the last round.",
      "The results table shows fair odds next to the odds you took — the honest measure of decision quality independent of luck."
    ],
    howto: [
      "Price the menu before reading a single quote: 15/36, 25/51, 3/8 — write the fractions mentally in true-probability terms.",
      "Compare each quote's implied probability with yours; stake only where implied < true.",
      "Kelly-size each stake: f = (bp − q)/b of current balance, then halve it for robustness.",
      "Check the specials last: if the round is one concentrated bet, price the Put as insurance using two-outcome algebra."
    ],
    mistakes: [
      "Betting the most likely event rather than the best-priced one — a 7/8 event at 0.1 : 1 is a donation.",
      "Full-Kelly stacking across many simultaneous events; correlated round outcomes make combined full Kelly overweight. Halve everything.",
      "Buying the Call as a 'bonus' on thin edges — it only pays 0.9 : 1 against a roughly 50/50 net, which is negative value unless your round edge is real.",
      "Reading 6.2 : 1 as a probability of 1/6.2; it is 1/7.2."
    ],
    tips: [
      "Two dice sum probabilities are worth memorising cold: 7 is 6/36, each step away loses one 36th.",
      "Card pair events use 51 in the denominator after the first card is fixed — both-same-suit is 12/51, not 13/52.",
      "Judge every round by the odds table afterwards, not by the money — variance is loud and meaningless in fives of rounds."
    ],
    example: "Razor pricing. 'Both dice show the same number': true p = 6/36 ≈ 0.1667, fair odds 5.0 : 1. The house shows 5.6 : 1 → implied 0.152 < 0.167, a real but thin edge. Kelly: f = (5.6 × 0.1667 − 0.8333)/5.6 ≈ 0.018 → about 1.8% of balance full-Kelly, so you stake ~1% (9 on a 1,000 balance). It loses this round — and was still the right bet."
  },

  dice: {
    overview: "Dice and Cards is a product market: the quoted asset is the multiplication of hidden card and die values. Products punish sloppy expectations far harder than sums do, and the game layers a fair-value warm-up, a depleting deck, and memory settlement on top.",
    settings: [
      "Cards (1 / 2) and Dice (1 / 2): the composition of the product. Two-and-two is the heaviest arithmetic.",
      "Rounds (4 / 6 / 8): session length; the deck depletes across all of it.",
      "Reveal time (5s / 3s / 2s): how long the values stay visible before settlement."
    ],
    rules: [
      "Card values 1–13 (ace low) from a deck that is never refilled during a session; dice are fair six-sided.",
      "Round structure: (1) warm-up — compute fair value from the shown remaining-deck average and E[die] = 3.5, correct within 10%; (2) the market — a bid/ask whose mid is randomly shifted up to ±25% from fair; (3) your trade — buy or sell 1/5/10 shares; (4) reveal and hide; (5) settlement — type your exact PnL.",
      "Fair value ≈ (deck average)^(number of cards) × 3.5^(number of dice). With two cards this slightly understates true fair (draws aren't independent) but is the interview-grade estimate.",
      "PnL = (product − price) × shares if long, (price − product) × shares if short. The bankroll (500,000) moves by true PnL."
    ],
    scoring: [
      "Session score = (final bankroll − 500,000) ÷ 1,000.",
      "Warm-up correctness and exact settlements are tracked per round in your stats metadata."
    ],
    howto: [
      "Take the warm-up seriously — writing the fair value first is the whole defence against anchoring on the quote.",
      "Recompute the deck average each round; a departed king moves a two-card product's fair noticeably.",
      "Demand a wide gap before sizing up: products realise far from fair routinely, so a 5% mispricing is thinner than it looks.",
      "During the reveal: multiply once, subtract the price, multiply by shares, rehearse."
    ],
    mistakes: [
      "Comparing the quote to the previous round's fair value after the deck has shifted.",
      "Sizing 10 shares on a small edge because the bankroll looks huge — the score divides by 1,000 either way.",
      "Multiplying at settlement time instead of during the reveal; 2 seconds is only enough for rehearsal."
    ],
    tips: [
      "E[product] ≠ product of typical values: one six or one king dominates the outcome. Respect the variance.",
      "The 1-card 1-die setting is the best place to build the settle-from-memory reflex before scaling up."
    ],
    example: "1 card, 2 dice, deck average shown as 7.15. Warm-up: 7.15 × 3.5 × 3.5 ≈ 87.6 — you type 88, within 10%. Quote: 71 bid / 78 ask. Fair 87.6 sits far above the ask → buy 10 at 78. Reveal: J♠ (11), 4, 2 → product 88. PnL = (88 − 78) × 10 = +100. You type 100 for the exact settlement."
  },

  nextcard: {
    overview: "Next Card Betting is a pure counting-and-sizing game: because every dealt card stays in view, the probability of each bet is exactly computable, and the only real decisions are which side has the edge and how much of the bankroll it deserves — the Kelly criterion made tangible.",
    settings: [
      "Mode (Higher/Lower · Inside/Outside · Suit): the bet structure of each cycle.",
      "Deck (ranks 1–9, 36 cards / ranks 1–13, 52 cards): the full-rank deck lengthens sessions and shifts the counting arithmetic.",
      "Cycles (8 / 12): how many betting opportunities before the session settles.",
      "Table visibility (visible / blind): blind mode hides the dealt-card table so the count must live in your memory."
    ],
    rules: [
      "Each cycle deals the reference card(s) face up: one for Higher/Lower or Suit, two (sorted) for Inside/Outside. References join the table permanently.",
      "You choose a side and a stake (a slider percentage of current balance), or Skip for free.",
      "The next card is drawn from what remains. Higher/Lower: win if it is on your side of the reference; exact rank match is a push (stake returned). Inside/Outside: win if it falls strictly between / strictly outside the two references; matching either reference rank is a push. Suit: win if the suit matches (or differs, per your side) — no pushes.",
      "Payout is even money: +stake or −stake. The drawn card also joins the table.",
      "The session ends after the set cycles, if the deck runs too low, or if the balance hits zero."
    ],
    scoring: [
      "Session score = final balance − 1,000.",
      "After every resolved bet the game shows the true probability of your chosen side and the full-Kelly fraction it implied — your calibration feedback."
    ],
    howto: [
      "Count the remaining deck before each decision: total remaining = deck size − table size; then split by your bet's condition.",
      "Convert to p; the edge is 2p − 1 and full Kelly for an even-money bet is exactly that edge as a fraction of balance.",
      "Stake half-Kelly on clear edges; Skip anything within a few cards of 50/50.",
      "In blind mode, track a compressed count (how many high / low / of the key suit have gone) rather than every card."
    ],
    mistakes: [
      "Betting first-card intuition mid-session — after 15 cards leave, a reference of 5 can be a lopsided bet either way.",
      "Forgetting that pushes remove cards from the winning pool: with a 7 reference, the remaining 7s are neither higher nor lower.",
      "Riding the slider at 50%+ on modest edges; one loss undoes many wins. Kelly is a ceiling, not a target."
    ],
    tips: [
      "Inside/Outside with close references (e.g. 4 and 6) is almost always an Outside bet — count it anyway.",
      "The late cycles of a 12-cycle session are where near-certain bets appear; arrive there with bankroll intact.",
      "Suit mode on the 52-card deck is the cleanest half-Kelly drill: probabilities move in clean 1/remaining steps."
    ],
    example: "Higher/Lower, 36-card deck, cycle 6. Table shows 14 dealt cards; reference is 6. Remaining 22 cards: you count 5 cards below 6 still live, 15 above, 2 sixes. Higher has p = 15/22 ≈ 0.68 → edge 0.36 → full Kelly 36%, half-Kelly 18%. You set the slider to 18% (180 of a 1,000 balance) on Higher; an 8♦ lands → +180."
  },

  fruit: {
    overview: "The Fruit Market is a speed valuation game: a two-bag basket is worth total apples × total oranges, the quote is frequently wrong, and everything refreshes on a timer. It trains rapid double-digit multiplication and instant buy/sell/stand-aside decisions under a moving deadline.",
    settings: [
      "Session length (2 / 3 / 5 minutes): total trading time.",
      "Period length (15s / 10s / 7s): how often the bags and quote regenerate. Shorter periods mean less thinking time per valuation.",
      "Bag size (up to 9 / up to 15 per fruit): larger counts push fair values from double digits into the several-hundreds."
    ],
    rules: [
      "Fair value = (apples in bag A + apples in bag B) × (oranges in A + oranges in B).",
      "The quoted mid is fair value ± up to 15%, with a spread of about 6% around it — so one side is often clearly wrong.",
      "You trade at will within a period: Buy at the ask or Sell at the bid, size 1/5/10. Each fill immediately banks the edge you captured — (fair − price) × size for buys, (price − fair) × size for sells — and drags the quote about 85% of the way to fair, so repeat trades in the same period earn little.",
      "Market events appear on some periods and change the valuation for that period only: a fruit counts double; a fruit counts half (round the halved TOTAL up); a bag is worthless. The banner is part of the price.",
      "When the clock ends, accumulated edge is your score."
    ],
    scoring: [
      "Score = the sum of all captured edges across the session (wrong-direction trades subtract).",
      "The trade log shows side, price, fair, and edge per fill — your post-session review material."
    ],
    howto: [
      "Fixed recount ritual every period: apples A + apples B, oranges A + oranges B, multiply. Same order every time.",
      "Read the event banner FIRST and transform the totals before multiplying.",
      "Split big products: 14 × 17 = 14 × 10 + 14 × 7 = 140 + 98 = 238.",
      "Compare fair to both quoted sides; hit the wrong one at size sized to the gap, or stand aside when the quote is honest."
    ],
    mistakes: [
      "Applying inflation to the wrong fruit under time pressure — say the transformed totals to yourself before multiplying.",
      "Trading twice in the same direction in one period; the second fill is at a nearly-fair price.",
      "Rounding halved totals down; the rule is up (9 → 5).",
      "Forcing a trade every period — flat is a position, and honest quotes appear regularly."
    ],
    tips: [
      "At 7-second periods with 15-count bags you are doing 20×20-scale multiplication on a metronome — exactly the Level 2 Mental Math drill, so train there first.",
      "Trade the moment your number disagrees with a quoted side by more than the spread; conviction decays with the clock."
    ],
    example: "Bag A: 12🍎 7🍊, Bag B: 5🍎 9🍊 (15-count setting). Banner: orange deflation, halve oranges rounding up. Totals: apples 17, oranges 16 → halved up = 8. Fair = 17 × 8 = 136. Quote: 128 bid / 136... ask shows 147 — bid side honest, ask rich? No: fair 136 vs 147 ask means the ask is too HIGH, nothing to buy; bid 128 is below fair, nothing to sell. You stand aside — correctly — and the next period rolls."
  },

  moc: {
    overview: "Market of Cards is the group market-making simulation: everyone at the table quotes, everyone trades everyone, and private hands mean asymmetric information. It reproduces the classic final-round assessment game at trading firms — estimation, quoting, flow-reading and inventory control at once, against bots that adapt to you.",
    settings: [
      "Difficulty (Standard / Hard / Expert): jointly sets the number of bots (3/4/5), your maximum spread (20/15/12), and how noisy the bots' private estimates are (very / somewhat / barely). Expert bots read the table almost perfectly.",
      "Centre cards (4 / 6): also the number of rounds; six centre cards make a longer game with more information revealed and more chances to trade.",
      "Ace value (+10 / +140): low or high ace mode; changes the per-card average materially."
    ],
    rules: [
      "Deal: you and each bot receive 2 private cards; the centre cards start face down. Settlement value = the sum of point values of EVERY card at the table.",
      "Point values: number cards 2–10 count rank × 10 (a 7 is 70). Red J/Q/K count +110/+120/+130. Black J/Q/K count NEGATIVE −110/−120/−130. Aces count +10 or +140 per setting.",
      "The full-deck per-card average (shown in the header, ≈ +42.3 with low aces) is the base rate for unseen cards.",
      "Each round: (1) you quote a bid/ask within the spread cap; (2) each bot, using its private hand plus the revealed centre plus the base rate — with noise per difficulty — lifts your ask, hits your bid, or passes; the flow also nudges the bots' own views; (3) the bots publish their markets and you may trade each bot at most once; (4) one centre card is revealed.",
      "After the last round, all hands and centre cards are revealed and every trade settles against the true total: longs earn (total − price), shorts earn (price − total)."
    ],
    scoring: [
      "Score = total PnL across all your trades ÷ 10.",
      "The result screen shows the true table total, every bot's revealed hand, your final position and trade count — reconstruct where your estimate diverged."
    ],
    howto: [
      "One-line estimate each round: own hand + revealed centre + (unseen count × per-card average). All three inputs are displayed.",
      "Centre your quote on the estimate and lean it in the direction your PRIVATE cards push relative to average — that lean is your informational edge.",
      "Treat fills as data: two lifts in a row means hidden hands are strong; raise the estimate itself, not just the quote.",
      "Scan the bots' mids: they cluster around table consensus, and a bot quoting far from the cluster is either holding extremes or (on Standard) just noisy — trade the ones far from YOUR estimate.",
      "Say your net position aloud every round; inventory amnesia is the classic way to lose this game."
    ],
    mistakes: [
      "Valuing black face cards as positives in the quick sum — a black king in your hand is −130 of YOUR private information.",
      "Quoting your hand value instead of the whole-table estimate; the asset is the table, your hand is just evidence.",
      "Fighting Expert bots on their quotes: with near-exact views, their markets are honest and the money is in quoting well, not picking them off.",
      "Letting inventory run one-way for four rounds and discovering it at the reveal."
    ],
    tips: [
      "The unseen-count × average term dominates early; your two cards move the estimate by their DIFFERENCE from 2 × average, not their raw value.",
      "On Standard, bot noise is the profit centre — their stray quotes are gifts. On Expert, your edge is discipline, not sniping.",
      "The 6-centre game rewards patience: early rounds are estimation, late rounds are execution."
    ],
    example: "Standard, 4 centre cards, ace low, per-card average 42.3. Your hand: K♦ (+130), 3♣ (+30) = +160 — that's +75 above an average pair, so you lean high. Round 1, nothing revealed, unseen = 6 bot cards + 4 centre = 10 → base 423; estimate = 160 + 423 = 583... minus your own two cards' base? No: unseen excludes your hand, so estimate = 160 + 10 × 42.3 ≈ 583. You quote 576 at 592 (width 16 ≤ 20). AI-2 lifts 592 → you are short 1 and informed: someone's hand is strong. Round 2 reveals a centre 9♥ (+90): new estimate = 160 + 90 + 9 × 42.3 ≈ 631 — and you now quote higher and look to buy back from a lagging bot."
  },

  bball: {
    overview: "Basketball is the multi-market live-trading simulation: a hidden engine plays the game while eight related markets quote in real time. The lesson is portfolio thinking — projecting several settlement values at once, trading the gaps, and hedging correlated exposure instead of betting a single line.",
    settings: [
      "Quarter length (40s blitz / 1 min / 1.5 min): real seconds per quarter, i.e. how much thinking time you get per unit of game.",
      "Mode (Standard / Hard): Hard hides your positions, realised PnL and open PnL until the final buzzer, and trims the trade log — you must run the blotter mentally, as in the source lesson's hard mode."
    ],
    rules: [
      "Two teams drawn from a pool, each with hidden strength (60–100), per-shot-type precision (3-pointers, 2-pointers, free throws) and fitness starting at 100.",
      "Engine: possession is recalculated continuously from strength × fitness with randomness; roughly one shot attempt per tick with type probabilities ~25% threes / 55% twos / 20% free-throw pairs; success depends on that team's precision scaled by current fitness; fitness decays every tick and decays faster for the team in possession.",
      "Markets: Game Total, Q1–Q4 Totals, each team's Total, and Absolute Difference (unsigned final margin). Quarter markets quote only during their own quarter.",
      "Quotes: an imperfect projection (current score + observed pace × remaining time, ±3% noise) with fixed spreads (1 point on Game Total, 2 elsewhere), refreshing every ~2 seconds.",
      "Trading: one lot per click, buy at ask / sell at bid, any number of markets simultaneously, no position limits.",
      "Settlement: each quarter total settles at its buzzer; team totals, game total and absolute difference settle at the final. Each settlement pays position × settle + cash for that market."
    ],
    scoring: [
      "Score = total realised PnL across all settled markets.",
      "During play (Standard mode) the header shows realised PnL plus open positions marked to the current mids."
    ],
    howto: [
      "Spend the opening seconds measuring pace (points per real second) before taking any position.",
      "Maintain one projection per market you trade; act when the quote diverges from YOUR number by more than the spread.",
      "Hedge structurally: long Game Total + short both Team Totals is nearly flat; long a hot team + short the game isolates the other team.",
      "Trade quarter markets hardest in their final seconds, when the settle is nearly known but the quote still carries projection noise.",
      "After each buzzer, treat banked PnL as risk budget and rebalance the remaining book."
    ],
    mistakes: [
      "Projecting the full game from a hot first quarter — fatigue mechanically drags late-game scoring below early pace.",
      "Adding lots in the same direction as the quote moves against you without a projection change to justify it.",
      "Holding Absolute Difference to settlement; a two-minute scoring run can halve it. Take profits into spikes.",
      "In Hard mode, trading more markets than you can mentally track — the blotter, not the market, is the test."
    ],
    tips: [
      "Fitness under ~70% visibly flattens scoring; watch both bars and lean short totals late.",
      "The team-strength asymmetry reveals itself through possession share — the team holding the ball more is usually the stronger (and tiring faster).",
      "Blitz pace at 40s/quarter is a decision-speed drill: pre-decide your trades during the breaks between refreshes."
    ],
    example: "Q1 ends 24 total (pace ≈ 96 for the game) but Game Total quotes 108 at 110 — the projection is anchored high. You sell 2 at 108. By mid-Q3 both fitness bars are near 65%, scoring slows, the quote drifts to 97 at 99: you buy 2 back at 99 for +18 realised, and separately buy Q3 Total at 21 with 10 seconds left when the quarter already shows 22 points — a near-riskless +1 at the buzzer."
  },

  optionsbe: {
    overview: "Options Breakeven drills the five calculations every derivatives interview assumes are instant: at-the-money delta, breakeven prices, delta-hedge quantities, maximum loss and expiry PnL. Options here are on one share each, so every answer is pure structure with clean numbers.",
    settings: [
      "Practice with (Calls / Puts / Mix): the option type of every scenario, or a 50/50 blend.",
      "Question focus (All / Breakevens / Delta hedging / PnL & max loss): drill one calculation family or rotate all five.",
      "Questions (3 / 5 / 10): session length.",
      "Clock (untimed / 45s per question): the timed mode auto-submits whatever is in the box at zero."
    ],
    rules: [
      "Each scenario shows: ticker, stock price S, strike K, premium, number of options N, option type, and delta (hidden only when the question IS the delta).",
      "Scenarios are generated at, in or out of the money; deltas are consistent with moneyness (ATM |δ| ≈ 0.5, ITM 0.6–0.8, OTM 0.2–0.4; puts negative) and premiums include intrinsic value plus time value.",
      "The five question types and their answers: ATM delta → ±0.5; long-call breakeven → K + premium; long-put breakeven → K − premium; delta-hedge shares → N × |δ|, traded opposite to the option exposure; maximum loss (long) → premium × N; expiry PnL → (intrinsic − premium) × N, with intrinsic = max(0, S_T − K) for calls, max(0, K − S_T) for puts.",
      "Tolerances: ±0.06 on deltas, about a cent on prices, ±1 on share counts and dollar totals. The full worked solution appears after every answer."
    ],
    scoring: [
      "Score = questions answered correctly out of the session length.",
      "Timed-out questions grade whatever was in the box; empty counts as wrong."
    ],
    howto: [
      "Classify first — breakeven, delta, hedge, max loss, or PnL — then apply that one formula; never blend two.",
      "Breakeven intuition: the stock must travel far enough past the strike to repay the premium — upward for calls, downward for puts.",
      "Hedging: position delta = N × δ with sign; neutralise with |that many| shares the other way (long calls → short stock, long puts → long stock).",
      "PnL discipline: intrinsic first, premium second, count last — three steps, fixed order.",
      "In timed mode, write the intermediate number (intrinsic, or K ± premium) into the box early and refine; a close number beats an empty box."
    ],
    mistakes: [
      "Sign slips: put deltas are negative, put breakevens are BELOW the strike, and hedge answers are magnitudes.",
      "Answering per-option dollars when the question asks totals (or the reverse) — the N multiplier is half the marks.",
      "Treating max loss as unlimited for bought options; only short options have open-ended risk, and this game only ever buys.",
      "Using S (today's price) instead of S_T (the given expiry price) in PnL questions."
    ],
    tips: [
      "Say the four anchors before each session: K+p, K−p, half-delta ATM, premium×N. They cover four of the five question types.",
      "The breakevens-only focus with the 45s clock is the closest thing here to a real screening test — score 9/10 before calling this topic done."
    ],
    example: "Scenario: NVDA put, S = $402.10, K = $410, premium = $14.60, N = 300, δ = −0.62 (in the money). Breakeven = 410 − 14.60 = $395.40. Hedge for being long the puts: 300 × 0.62 = 186 shares, BOUGHT. If expiry lands at $380: intrinsic = 410 − 380 = 30 → PnL = (30 − 14.60) × 300 = +$4,620. Max loss if the stock finishes above 410: 14.60 × 300 = $4,380."
  }
};
