# Trading Interview

Private trading-interview game simulator for Windows and Android (Galaxy Z Fold friendly), EN/TR, TT Dark / TT Light themes.
Every game runs offline; results stay on the device (Settings → Backup exports/imports them).

## Games (52)

| Category | Games |
| --- | --- |
| Market Making Games (11) | Make Me a Market – Facts & Guesstimates · Probability Betting · Cards Market Making · Dice and Cards · Fruit Market Making · Next Card Betting · Market of Cards – Group Game · ETF Challenge · Basketball · The Marble Olympics · Fermi Questions |
| Mental Math Practice (5) | Integers · Decimals · Fractions · Full Math Test · Custom |
| Math Tests (3) | Akuna Capital (80 typed / 8 min) · All Options (80 MC / 8 min) · Flow Traders (60 MC / 6 min) |
| Sequences Practice (3) | Easy · Medium · Hard (quick 13 / full 26) |
| Sequences Tests (3) | Akuna Capital (24 typed incl. letters / 12 min) · All Options · Flow Traders (26 MC / 25 min) |
| Company Assessments (10) | Akuna Trading Test · Akuna ABC Game · Citadel · DRW · Da Vinci · Five Rings · IMC (captured bank) · Mako · Maven (4 sections) · SIG |
| Derivatives Exercises (4) | ETF Market Making · Futures & Basis · Options Breakeven · Options Market Making |
| Cognitive Tests (13) | Multitasking · Reaction · Arrow · Balloon · Expressions · Order · Security Door · Memory Grid · Cannon · Connect · Attention · NeurOlympics Full Run · SHL Inductive |


Each game has **Play**, **Rules & tricks** (what it measures, how to play, scoring, LaTeX formulas, strategy, common mistakes, worked example) and **History** (score chart per setup).

## Build

```bash
npm ci            # ELECTRON_SKIP_BINARY_DOWNLOAD=1 on Linux CI
npm test          # generators, probabilities, engines
npm run build     # web build in dist/
npm run dist:win  # Windows installer + portable exe (on Windows)
npx cap sync android && cd android && ./gradlew assembleRelease
```

Every push to `main` runs `.github/workflows/build.yml`: tests, then the Android APK and the Windows Setup / portable EXE, published together on the Releases page.

## Layout

- `src/catalog.ts` — categories (original site names) and the game list
- `src/games/*` — one component per game; `src/lib/*` — generators and simulation engines
- `src/content/rules_*.ts` — bilingual rules and strategy pages
- `src/content/bank.json` — 595 facts and guesstimates (Make Me a Market and Fermi)
