# Spread Desk — upgrade checklist (persistent)

Source of the requirements: Eray's upgrade instruction of 15 Dec 2026 (12 sections). This file is the single
place that tracks what is done. Update it after every module. Status: [ ] todo, [~] in progress, [x] done and tested.

Ground rules: upgrade in place; never delete games, content, history, settings or progress; everything local
(no external requests, no telemetry, no cloud); Turkish/English everywhere in the interface; original settings
stay available as Reference mode; enhancements are labelled as enhancements.

## 0. Architecture notes (read first after a context reset)
- Repo: /home/claude/spread-desk (Vite + React 18 + TS; Capacitor Android; Electron). Build: `npx vite build`;
  single file: `npx vite build --mode single` -> dist-single/index.html -> /mnt/user-data/outputs/SpreadDesk.html.
- Tests: `npx vitest run` (tests/*.test.ts). Browser smoke: /tmp/smoke.py, /tmp/smoke2.py (52 games), /tmp/lib.py.
  Serve dist: `python3 -m http.server 4173 --directory dist` (restart with nohup each turn).
- Storage keys (localStorage, prefix spreaddesk.v1): settings, history, prefs.<gameId>, qmarks, read, seen,
  + new in this upgrade: ui (layout/density/columns), attempts (per-question log), bookmarks, srs.
- Library data built by scripts/build_library.py (needs /tmp/page_imgs.json from scripts/page_images.py).
- Game catalog: src/catalog.ts; rules: src/content/rules*.ts (RuleSet). Screens: src/App.tsx.

## 1. TT Autospreader UI
- [ ] Interface density setting (compact / normal / comfortable), CSS variables
- [ ] Tabular numerals everywhere numbers are shown
- [ ] Command palette (Ctrl/Cmd+K): games, library, pages, actions
- [ ] Keyboard shortcuts + help overlay (?)
- [ ] Focus (distraction-free) mode + fullscreen toggle
- [ ] Collapsible + resizable sidebar (persisted)
- [ ] Collapsible panels (panel-h click) persisted per panel
- [ ] Customizable watchlist columns: show/hide, drag reorder, persisted
- [ ] Right-click context menus (watchlist rows, question rows, lessons)
- [ ] Tooltips for parameters (Field hints)
- [ ] Workspaces: saved layouts (sidebar, density, theme, columns) switchable
- [ ] Linked widgets: selecting a game in watchlist shows a linked detail/inspector pane
- [ ] Status bar: mode, session timer, shortcuts hint
- [ ] Consistent hover/focus/selection states; remove leftover rounded/oversized cards

## 2. Audit of all 52 games (per game: rules, formulas, scoring, penalties, timers, params, generators, validation, edge cases, stats)
(see AUDIT.md for per-game findings)
- [ ] Market making (11)  - [ ] Mental math (5)  - [ ] Math tests (3)  - [ ] Sequence practice (3)
- [ ] Sequence tests (3)  - [ ] Company tests (10) - [ ] Derivatives (4) - [ ] Cognitive (13)

## 3. Market making games
- [ ] Shared trade blotter + position panel (qty, avg price, realized/unrealized P&L, breakeven)
- [ ] Per-trade explanation (fair value at the time, edge, outcome) and post-game attribution
- [ ] Decision quality (edge vs fair value) separate from realized P&L
- [ ] Session replay (store session log, step through)

## 4. Rules and education
- [ ] Extend RuleSet: why firms use it, skills, parameters, variables, derivations, strategies (beginner/intermediate/advanced), edge cases, time management, interactive practice
- [ ] Rules reachable during play without losing the session (already: tab switch keeps state) — verify for all 52

## 5. Training modes
- [ ] Mode selector Reference / Coach / Custom on every game
- [ ] Reference = original settings locked; Coach = hints, explanations, adaptive; Custom = all parameters + saved configs
- [ ] History records mode + config; stats separated when not comparable

## 6. Mental math / quant
- [ ] Fast mental method + conventional solution for every generated question type
- [ ] Enter submits, auto-advance, focus kept, per-question ms timing logged
- [ ] More generators: roots, approximation, fraction<->decimal, probability/EV shortcuts

## 7. Analytics
- [ ] Attempt log (per question: game, mode, type, op, difficulty, correct, ms, given, answer)
- [ ] Analytics page: accuracy, mean/median/P90, fastest/slowest, qpm, cpm, error distribution, by difficulty/type/op, rolling averages, records, consistency, speed-vs-accuracy, daily/weekly/monthly, question history, session replay
- [ ] Weakness detection + one-click targeted session; spaced repetition; daily plan

## 8. Library
- [ ] Bookmarks (questions, lessons, articles)
- [ ] Global library search
- [ ] Related links: lesson <-> game <-> questions; return to position
- [ ] Verify every button/link

## 9. Turkish / English
- [ ] Audit untranslated interface strings; rules TR complete
- [ ] Language switch keeps game state (verify)

## 10. Desktop / Z Fold
- [ ] Fold/unfold (resize) never resets a session (verify)
- [ ] Touch targets, numeric keypad, sticky actions, adaptive tables

## 11. Privacy and data
- [ ] No external requests (CSP check, YouTube links only open on click)
- [ ] Versioned backup incl. all keys; restore with automatic pre-restore snapshot; migration; history cap raised (no silent deletes)

## 12. QA
- [ ] tsc, vitest, smoke 52 games, library smoke, viewport tests, single-file build, commit, Turkish report
