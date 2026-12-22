# Spread Desk — Professional Upgrade Checkpoint

Source of truth for the "Comprehensive Professional Upgrade" brief (15 Dec 2026).
Project: /home/claude/app (src/, build.mjs → dist/index.html). Desktop wrapper: /home/claude/desk (Electron). Android project: /home/claude/spread-desk-repo (Capacitor, local only — do NOT publish).

## Constraints from the brief
- Upgrade existing app; never remove features or user data (localStorage keys `tdk.*` must stay compatible).
- No publishing, no repo upload, no telemetry. AI off by default; only on explicit request.
- Do not hard-code unverified model IDs (fetch model list from the API at runtime).
- Do not claim equivalence to unavailable footage (Response Conflict video not transferable).

## Phase status (updated 15 Dec 2026, v1.1)
| Phase | Scope | Status |
|---|---|---|
| 1 | Audit of all 40 games | done for start/input/quit on every game (e2e, seeded); deep per-game math audit: see checklist |
| 2 | Design tokens, density, terminal workspace (nav / sortable watchlist / detail / bottom panel, collapsible + resizable + saved), command palette Ctrl+K, favourites, recent, status bar, card view kept | done |
| 3 | Market: ex-ante decision classification (4 labels + correct pass / missed edge) | done: Card, Dice, ETF Arbitrage, Higher/Lower, Trading Game. Event Contracts uses calibration, Betting Board uses +EV/−EV per board |
| 4 | Cognitive RT: mean/median/P90/P95/SD, premature presses, anticipations <150 ms, fatigue, per-condition table | done for Task Switch, Response Conflict; Math/numeric engine shows RT + "correct but slow" |
| 5 | Numerical: custom operand ranges, ×0/×1/×10/÷1 exclusion, %/squares/roots/approx, shortcut library on wrong answers, touch keypad, mistakes logged | done (Math Trainer + shared engine) |
| 6 | Trading education: Futures conventions lesson; Options theta/ATM shortcut + synthetics/conversion/reversal; ETF creation-redemption cost band; Prediction binary Kelly; 5 new drill generators | done (lessons appended at the end so saved lesson progress is unchanged) |
| 7 | AI: off by default, offline mode, model list from /v1/models (nothing hard-coded), depth, 10 quick actions, per-game threads, strict assessment mode, error handling 401/404/429/5xx/timeout/network, interview types × levels, dock/resize/minimise, Electron safeStorage key | done; mocked tests pass |
| 8 | Analytics page, Daily Training plans 5/10/15/30/60/custom with reasons, Mistake Review | done |
| 9 | Z Fold: responsive workspace, keypad, resize keeps game state (tested 380↔884 px) | done |
| 10 | Tests: test/run_unit.py (44 unit), test/e2e.py (72 e2e) | done |
| 11 | Windows zip rebuild; Android: no SDK here, project kept local only, never pushed | see report |

## Security / privacy implemented
- CSP in index.html: connect-src only https://api.anthropic.com; Electron blocks every other request and navigation; no telemetry code anywhere.
- API key: Electron safeStorage (OS-encrypted) via preload bridge; browser fallback localStorage on device only; excluded from backups/imports; header-only (test verifies).
- Backup: export JSON, import merge with dedupe, restore point, integrity check, schema v2 migration (auto restore point before migrating).

## Per-game audit checklist (Phase 1)
Legend: ✓ verified · ⚠ issue found/fixed · … pending
Market: trading-game …, card-game …, dice-game …, etf-arb …, event-contracts …, higher-lower …, betting-board …, fermi-est …
Cognitive: task-switch …, response-conflict …, pincode …, cube-folding …, code-match …, grid-recall …, intercept …, hold-fire …, signal-odds …, box-search …, dial-lock …, shape-match …, multitasking …, trust-game …, hidden-rules …, build-pattern …, target-number …, pump …, skyline …, mystery-figure …, sweet-spot …, inductive …
Numerical/Prob/Est: math-trainer …, sequence-trainer …, fractions …, scale-weights …, prob-trainer …, fermi-questions …
Trading: futures-basis …, options-mm …, etf-mm …, prediction-mm …

## Known issues / next actions
- Response Conflict: the reference video (417 MB) could not be transferred; the game follows the notes from other recordings. It is internally consistent (tested) but not claimed to be identical to TraderMath.
- Windows .exe not runnable in this Linux sandbox: needs a real Windows check.
- Android APK: this sandbox cannot reach dl.google.com / Gradle / Maven (blocked by network policy). Meanwhile dist/index.html runs offline in the phone browser. APK needs Android SDK on Eray's machine (npx cap sync android && gradlew assembleDebug), nothing is uploaded.


## v1.4 — Advanced Professional Upgrade (2026-12-16)
Done:
- KaTeX bundled locally (fonts inlined, no network); mathify() for lessons/guides/AI answers.
- Academy lobby for all 40 games: Overview / Play / How to play / Interactive tutorial / Watch & learn* / Rules (20 questions, rows 17–18 from engine) / Scoring* / Strategies (4 levels) / Mathematics* / Practice / Performance / History / AI Coach. (*where the game has them)
- Layout: left config, centre tabs, right stats-mastery-recommendations, bottom quick reference; resizable, collapsible, swappable, saved. Focus mode.
- Full guides (custom 8-step tutorial, demos with 0.25–2x and take-control, scoring calculator using engine functions, what-if simulators): Response Conflict, ETF Arbitrage, Card Game.
- Guide-driven 8-step tutorial + readiness quiz (options shuffled) for the other 37 games: src/guides/market.js, cog.js, num.js. Rule texts checked against engines; corrections: Target Number timeout = 0 (only Skip −1).
- Response Conflict: training modes, full analysis (omissions, mean/median/P90/P95/SD, conflict & switch cost, PES with n≥3 guard), charts, wrong-trial replay, exact-stimulus practice.
- Practice sandbox separate from stats ('prac.<id>'); tutorial state 'tut.<id>'; mastery levels with transparent criteria; skills dashboard (11 skills).
- App icon: Penrose triangle + "GAMES" (desk/icon.ico, icon.png; exe icon + version info embedded via resedit; favicon + top bar).
Tests: unit 44/44, e2e 72/72, academy 25/25, all-40-games tab/tutorial sweep with no page errors.
Remaining (next iterations): animated demos for the 37 guide-driven games; Mental Math Academy 100-question presets; 35 lessons to 17-element format; personalised sessions with goals; retention curves; Android APK (Google/Gradle hosts blocked here).

## v1.5 — "Complete application redesign & advanced UX" brief (17 Dec 2026). Name stays **Trader Math Games**.
Backup before work: /home/claude/backup-v1.4-202612171002.tgz
| Area | Status |
|---|---|
| Fonts (Inter UI, IBM Plex Sans learning, JetBrains Mono numbers, Roboto) bundled as woff2 data URIs, selectable; global/question/number/learning size, weight, line height (prefs.js) | done |
| Themes: TT Dark/Black/Blue Grid/Slate/Light, Classic, Graphite, OLED, Bloomberg-style, High Contrast, Custom (accent/bg/panel/text/border/good/bad) via CSS tokens; chart palettes (incl. colour-blind) | done |
| Sidebar (nav.js): 5 groups, collapsible, search, pins Ctrl+1–9, recent, drag reorder, icon-only/hidden, width grip, breadcrumbs, back/forward | done |
| Ctrl+K palette (games, modes, lessons, formulas, shortcuts, settings, commands) | done |
| Central keyboard manager (keys.js): default map, customise, conflicts, reserved keys, import/export, reference panel, TR Q/F by key code | done |
| Universal answer engine (answer.js): Enter/NumpadEnter, instant choice, fixed length, typing pause (incomplete input never submitted), manual; no duplicate/held-key submits; autofocus; feedback durations; explanations; pause; hints; resume snapshots; info bar with selectable stats; progress grid; adaptive difficulty with stated reason | done for all question/answer games (numerical, probability, Fermi, trainer drills/case) |
| Lobby regrouped OVERVIEW / LEARN / PRACTICE / ANALYZE / AI COACH; practice modes (guided, hint, unlimited, timed, weakness, custom) | done |
| Dashboard widgets (move/resize/hide, saved); game library grid/table/list, filters, sort, right-click menu | done |
| Learning centre: 22 mental-math shortcuts + divisibility 2–20 (19 rules, proofs, try-it); 16 formulas × 12 facets, KaTeX, depth SHORT/MEDIUM/LONG/XL, exercises, 5 live visualisations | done |
| New game: Divisibility Rules 2–20 (Y/N or quotient, adaptive) with full guide | done |
| Mistake notebook (inferred vs manual categories, repeat/similar/explain/shortcut/flashcard, mastery needs 3 correct on 2 days) | done |
| Flashcards SRS (transparent schedule, 15 new/day, seeded decks) | done |
| Custom training builder + 7 presets, playlists | done |
| Interview simulator (7 formats, strict exam, separate history, comparison, recommendations; labelled as practice formats, not company tests) | done |
| Analytics v2, skill map, sessions + replay, records, mastery | done |
| Settings centre: searchable, 13 categories, explanation per setting, reset per setting/category/all | done |
| Detachable/floating OS windows for panels | NOT done (single-window Electron; panels dock/resize/hide only) |
| Tests: unit 53, e2e (updated to new UI), academy, ux.py 39 (keyboard-only, auto-submit modes, resume, fold, TR, 380 px) | see report |

## v1.6 (18 Dec 2026): maths typesetting everywhere + TraderMath theme
- `src/tex.js`: `mathRuns`/`toTeX`/`autoMath`/`watchMath`/`inputPreview`. Plain-text numbers and arithmetic in every game (stage, lobby body, quick reference, dialogs, results, mistake notebook, flashcards, learning pages) become KaTeX. Covers stacked fractions, × ÷ − ± ≈ ≤ ≥, powers (^n, ², ⁴), roots (√x, √(…)), %, TR "%20", currency, lists "2, 4, 8, …", missing operands "? × 0.35 = 14", single-letter variables, P(A|B), E[X], Σ, n!/(n−k)!. Run–count counters (Round 1/8, HUD) stay "1/8". It skips controls, timers, key legends, inputs, cards and SVG. Elements updating more than 3× a second are marked data-live (tabular mono). TeX that fails a strict compile stays plain text, so broken LaTeX is never shown.
- The answer box shows a live KaTeX preview of what is typed (3/8 → stacked fraction).
- Fractions game: KaTeX \dfrac. Divisibility shows "Yes/No" (not true/false) as the correct answer.
- TraderMath theme (new default, applied once on upgrade; previous theme saved in tdk.theme.before16). Colours were sampled from Eray's own screen recordings (website never opened): bg #F4EFEC, panel #FAF9F7, segment #EDE4DD, selection #E9E2DD/#B9AFAB, border #E4DCD8, text #2A2623, red #B11405, green box #ECF2EC/#C3D1C3. Newsreader serif headings, IBM Plex Mono labels and numbers, red pill primary buttons, thin red timer bar.
- Fix: sidebar CSS `.sb` collided with `.row.sb` (space-between rows) in games and made player cards 100vh tall; now scoped to `nav.sb`.
- Tests: unit 53, e2e 74, academy 25, ux 48 (adds maths and theme checks), 41-game sweep, and a 41-game play probe (no KaTeX errors, no page errors).

## v1.7.0 (2026-12-19)
- Session countdown ("Time left m:ss" + bar) for the 12 games that had no clock; time-up ends the run with a result. Setting "Session timer (minutes, 0 = off)" per game.
- Longer sessions: Math Trainer 4 min / 500 q, Divisibility 3 min / 500, higher round/question caps; one-time migration `mig.v17` raises old saved settings.
- Trainers start in Drill mode. Scores use answered-question denominators.
- Android back gesture: MainActivity → `window.__tmBack()` (dialog → palette → AI panel → sidebar → game quit → previous page → home → background).
- AI: streaming replies, consecutive-turn merge after failures, auto model list, settings panel redraw, Remove key, 180 s timeout.
- Buttons: empty quote feedback, ETF Buy/Sell/Skip lock after a decision, answered options dimmed, dashboard Reset layout fixed, AI fab no longer covers bottom buttons.
- Tests: unit 53, e2e 75, academy 25, ux 55, ai 14, sweep clean.

## v1.7.1 (2026-12-19)
- ☰ menu button bigger (46×42, red border, thick bars). On phones (≤760px) it opens the sidebar as a drawer under the top bar with a dimmed backdrop; tapping an item, the backdrop, the button again or the back gesture closes it. Wide screens keep full / icons / hidden.

## v1.7.2 (2026-12-19)
- AI chat on phones: full-screen, sized to the visible area above the keyboard (visualViewport + Android adjustResize); typed text and focus kept while an answer streams (only the message list redraws); no auto-jump when scrolled up to read; 15.5px text; ⚡ folds quick actions/options; big ✕ and ➤; Enter = new line on phones. test/ai_mobile.py 14/14.
- Wrong / skipped / timed-out answers (QA games, not exam mode) stay on screen with the correct answer (and explanation if any) until Next; the clock is frozen while reading.

## v1.8.0 (2026-12-20) — brief "Product redesign, implementation and verification"
See AUDIT.md (39 rows), COVERAGE.md (41 games), DEGISIKLIKLER-1.8.0.md (Turkish changelog), captures/ (before/after, same fixtures).
- Answer engine: one transition per feedback state (advance guard), feedback state = read-only submitted answer + "Your answer / Correct answer" + Next only; deadline rule (input at/after deadline not scored); incomplete input never judged; Q.validate form messages; keypad → inputmode none; on phones the comparison + Next move above the keypad and ↵ reads "Next".
- Grading: parseNum "0,375" = 0.375 (TR comma decimal); fractions: exact or ≥4 places cut/rounded, rule shown, "6/16" → form message (fracJudge/fracValidate exported); addition/subtraction one-liners from the operands.
- Card/Dice: price-ordered "Sell bid [S] / Buy ask [B] / Pass [K]" (Classic row option), Pass vs Time up, P&L answers only when asked; cardRest/cardEV exported.
- Reaction: lead box with n/n by condition + retry/fresh buttons; net/min breakdown; 0.1 ms means from unrounded trials; rule shown big before onset.
- Dashboard: Continue/New round/Start with last settings; first-use 3 widgets; Edit layout mode (← →, Undo, Reset, Done); quick start chips select + one start; skills ranked only with ≥10 answers, disjoint, mastery as "level · n/6 · sessions".
- Lobby: Play · Learn · Review & analysis · AI coach; one launch control at the top of Configuration (Scored/Practice + summary line); narrow screens put it first.
- Phone: in-game top bar/AI bubble/search hidden, compact controls and stats; drawer modal (focus inside, inert page, Back returns focus).
- Notebook/cards/settings/dates: compact mistake rows with Details; "Closed by you" vs evidence mastery; flashcard counts named; reset-all moved to Data & backup; tr-TR/en-GB dates; m:ss durations.
- Backup: validate → summary → Merge (safe) / Replace (restore point first); cards merged by id; Android export as copyable text; import from pasted text.
- Android (local, NOT pushed): keyless builds become a separate "TMG Test" app (applicationIdSuffix .test, pre-release "test"); real releases still need the two secrets.
- Tests: fixtures 48 (independent oracle), brief 43, backup 12, coverage run (41 games × desktop/phone).

## v1.9.0 (2026-12-21) — simple interface (default)
- New src/simple.js: Home = searchable grid of the 41 games (Continue row, Recently played, modules); game page = level chips (Easy/Medium/Hard), one summary line, one big Start (Continue + New round when a round is saved), Practice, "How to play" folded, link to the full lobby (?full=1).
- Navigation: 4 tabs (Games · Mistakes · Progress (old dashboard at #/dashboard) · Settings); desktop top bar, phone bottom tab bar; sidebar/crumbs/status bar hidden. Rounds: tab bar + AI bubble hidden, header keeps only ✕ Quit, ↻ and §.
- Results (simple): Play again / All games / My mistakes right under the score; response-time analysis folded.
- Classic shell kept: "Switch to the classic interface" link on Home; "◱ Simple view" in the classic top bar; ?classic=1 forces it (automated suites use it).
- Tests: test/simple.py 21/21 + all suites green on classic.

## v2.0.0 (22 Dec 2026)
- 16 new games (57 total): make-market, market-of-cards, hedge-sum, deck-cards, dice-cards, fruit-market, prob-betting, next-card, etf-challenge, order-books, basketball, marble, kelly-coin, akq-poker, abc-bets, options-breakeven. Files: src/games/mmcore.js (pure rules), mmrules.js (EN/TR rules), mmui.js, mm1.js, mm2.js, bank.json (595 questions, English).
- Rules of the ten TradingInterview-style games and the ABC game come from the owner's rule PDFs via his TRADING INTERVIEW app; hedge-sum, order-books, akq-poker, kelly-coin are own designs of commonly reported interview formats.
- Fixes: empty rules button on phone, whole-game monospace font after fast play (tex.js data-live), duplicate buttons on the simple result page.
- Tests: test/run_mm.py (23 rule checks), test/mm_play.py (every new game to its result, phone TR + desktop EN).
