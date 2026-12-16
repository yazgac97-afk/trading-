# Trading Interview — upgrade checklist (persistent)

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
- [x] Interface density setting (compact / normal / comfortable), CSS variables
- [x] Tabular numerals everywhere numbers are shown
- [x] Command palette (Ctrl/Cmd+K): games, library, pages, actions
- [x] Keyboard shortcuts + help overlay (?)
- [x] Focus (distraction-free) mode + fullscreen toggle
- [x] Collapsible + resizable sidebar (persisted)
- [x] Collapsible panels (panel-h click) persisted per panel
- [x] Customizable watchlist columns: show/hide, drag reorder, persisted
- [x] Right-click context menus (watchlist rows, question rows, lessons)
- [x] Tooltips for parameters (Field hints)
- [x] Workspaces: saved layouts (sidebar, density, theme, columns) switchable
- [x] Linked widgets: selecting a game in watchlist shows a linked detail/inspector pane
- [x] Status bar: mode, session timer, shortcuts hint
- [~] Consistent hover/focus/selection states (ongoing polish)

## 2. Audit of all 52 games (per game: rules, formulas, scoring, penalties, timers, params, generators, validation, edge cases, stats)
(see AUDIT.md for per-game findings)
- [x] all 52 × 3 modes smoke-tested; findings and fixes in AUDIT.md

## 3. Market making games
- [x] Shared trade blotter + position panel (qty, avg price, realized/unrealized P&L, breakeven)
- [x] Per-trade explanation (fair value at the time, edge, outcome) and post-game attribution
- [x] Decision quality (edge vs fair value) separate from realized P&L
- [x] Session replay (store session log, step through)

## 4. Rules and education
- [x] Extend RuleSet: why firms use it, skills, parameters, variables, derivations, strategies (beginner/intermediate/advanced), edge cases, time management, interactive practice
- [x] Rules reachable during play without losing the session (already: tab switch keeps state) — verify for all 52

## 5. Training modes
- [x] Mode selector Reference / Coach / Custom on every game
- [x] Reference = original settings locked; Coach = hints, explanations, adaptive; Custom = all parameters + saved configs
- [x] History records mode + config; stats separated when not comparable

## 6. Mental math / quant
- [x] Fast mental method + conventional solution for every generated question type
- [x] Enter submits, auto-advance, focus kept, per-question ms timing logged
- [x] More generators: square roots and fraction → decimal added to squares, ×11, ×25, two-step and percent-of

## 7. Analytics
- [x] Attempt log (per question: game, mode, type, op, difficulty, correct, ms, given, answer)
- [x] Analytics page: accuracy, mean/median/P90, fastest/slowest, qpm, cpm, error distribution, by difficulty/type/op, rolling averages, records, consistency, speed-vs-accuracy, daily/weekly/monthly, question history, session replay
- [x] Weakness detection + one-click targeted session; spaced repetition; daily plan

## 8. Library
- [x] Bookmarks (questions, lessons, articles)
- [x] Global library search
- [x] Related links: lesson <-> game <-> questions; return to position
- [x] Verify every button/link (library smoke /tmp/lib.py)

## 9. Turkish / English
- [x] Audit untranslated interface strings; rules TR complete
- [x] Language switch keeps game state (verify)

## 10. Desktop / Z Fold
- [x] Fold/unfold (resize) never resets a session (verify)
- [x] Touch targets, numeric keypad, sticky actions, adaptive tables

## 11. Privacy and data
- [x] No external requests (CSP check, YouTube links only open on click)
- [x] Versioned backup incl. all keys; restore with automatic pre-restore snapshot; migration; history cap raised (no silent deletes)

## 12. QA
- [x] tsc, vitest (36), smoke 52×3, library smoke, viewport/fold tests, single-file build with CSP, commit


## Log
- 15 Dec: phase 1 (shell, modes, analytics, palette, backup v2) and phase 2 (game modes, trade analysis, study extensions, library links, fold fixes) committed.
