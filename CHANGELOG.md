# Changelog

## 3.0.0 — 17 Dec 2026 — AI-powered quantitative training terminal

Built on top of 2.1 without a rewrite. No data is reset or migrated destructively: the storage keys (`spreaddesk.v1.*`), the Electron data folder and every 2.x preference stay the same.

### P0 — AI, keyboard, auto-submit, numeric input, data
- **AI providers:** Anthropic, OpenAI, any OpenAI-compatible endpoint, and local servers (Ollama / LM Studio).
  - Streaming, Stop, and 2 automatic retries that honour `retry-after`.
  - Timeouts, plus clear errors for auth, model, rate limit, overload, context, network and missing key.
  - A "Load models" list, a live connection test, and per-answer time, tokens and model.
- **Keys:** desktop keys are encrypted with Windows DPAPI (Electron safeStorage) and live only in the main process. The page never sees them, and they are never in backups, logs or exports.
  - The renderer's own network block stays in place.
  - Plain `http` is allowed only for localhost.
- **Exam lock:** while a Reference run is active, no context is collected and no AI action can run. This is enforced in code, not by a prompt.
- **Gameplay:**
  - Enter / Numpad Enter submit.
  - Optional submit-after-inactivity (250–2000 ms). It never sends an unfinished number (`-`, `3.`, `3/`) and never looks at the answer. The time recorded is the last keystroke.
  - Double-submit and held-key protection.
  - Feedback durations from instant to wait-for-Enter.
  - The cursor stays in the answer box.
  - ↑/↓ steps a number by its last decimal; Shift steps ×10.
- **Universal game keys:**
  - 1–9 / A–E pick a choice; Y/N and T/F answer.
  - B / S / P buy, sell and pass.
  - Enter with nothing focused presses Start / Again.
- **Shortcuts:**
  - Ctrl+K palette, Ctrl+J AI, Ctrl+F search, Ctrl+B sidebar, Ctrl+, settings.
  - Ctrl+Tab between tabs, Alt+←/→ back and forward, Ctrl+1–9 pinned games, F1 help.
  - Ctrl+M focus; Ctrl+R restarts but needs a second press during a Reference run.
  - Alt+G cycles the game layout.
  - Shortcuts can be customised. The editor warns about duplicates and about keys that games use, and works with a Turkish keyboard.
  - The Electron default menu is removed, so it can no longer steal Ctrl+R, Ctrl+M or Ctrl+W.

### P1 — Workspace and design
- **Navigation:** Workspace, Training, Knowledge Center, AI Workspace, Performance and System.
- **Density presets:** Compact Terminal, Balanced Professional, Comfortable Learning.
- **Game screen layouts:** Focus (large question, no chrome), Professional and Terminal.
- **New themes:** Professional Light and High Contrast.
- **Settings:** a search box that filters settings rows and points to matching settings pages.
- **Daily briefing** on the dashboard. It shows the app's own numbers first; the AI commentary is optional and uses those facts only.
- **Command palette:** Turkish ↔ English synonyms, typo tolerance (ranked after exact matches), exact-title priority, "Ask AI: …", and AI commands.
- **Game page:** Learn, Analytics and AI tabs.

### P2 — AI and learning
- **AI Copilot:** available as a dock, a full page (AI Workspace) or a separate window on another monitor.
  - Conversation history with search, pin and delete.
  - Short, Medium, Long and XL depth, and seven explanation styles.
  - Internal sources `[S1]…` as clickable chips.
  - A "Sent context" line on every answer.
  - Copy, save as card, and regenerate at another depth.
  - Typed app actions (open, flashcards, note, practice, plan), each with a preview and an Apply button. The AI cannot change scores, read hidden answers, run commands or delete anything.
- **Reasoning Map:** facts → given values → assumptions → relationship → steps → alternatives → limits → conclusion. Every statement is labelled verified, deduction, assumption, interpretation or unverified.
- **Tutor:** a 10-step teaching flow.
- **Interviewer:**
  - 12 topics, 4 interviewer personalities, firm style, difficulty, number of questions, time, follow-ups, hints and feedback.
  - Numerical answers are graded by the app from a hidden key, which is itself checked with the app's evaluator.
  - The six report scores are labelled as subjective coaching scores.
- **AI question generator:**
  - Each answer is checked by the app's own calculator. A question whose arithmetic contradicts its answer is rejected; one without a check expression is marked "not independently verified".
  - Questions are saved to a personal library and can be practised from the keyboard.
  - They never enter the standard games, records or index.
- **Personalized curriculum:** 7, 14, 30 or 60 days, or a custom length.
  - Built offline from the performance index.
  - Mistake review and flashcards every third day; a Reference benchmark at the end of each week.
  - Progress comes only from recorded answers on each day.
- **AI mistake analysis and weekly / monthly AI study reports:** the evidence is computed and shown by the app. Reports are saved locally together with the evidence they were given.
- **Flashcards** with an Again / Hard / Good / Easy schedule.
  - Ready decks: fraction↔decimal, squares, cubes and every game formula.
  - Card editing and retention statistics.
  - The mistake schedule from 2.x is unchanged.
- **Interactive labs:** expected value, Bayes, option payoffs (presets plus your own legs), Black–Scholes and Greeks, futures basis and carry, bond duration and convexity, and a market-making inventory simulation.
  - All lab maths is unit-tested, including Hull's textbook values, put–call parity, finite-difference Greeks and the duration/convexity approximation.
- **Brainteaser lab** for the 110 teasers: a hypothesis box, a progressive hint ladder (hint → tools → first step → full solution), answer checking and status marking.

### P3 — Charts and windows
- **Line charts:** zoom (wheel, +/−), pan (drag, ←/→), crosshair and tooltip; double-click or 0 resets.
- **Detached windows:** the AI Copilot opens in its own window, which remembers its size and position and checks the monitor is still connected. It follows the module open in the main window and can open links there.

### Verification
- **Unit tests:** 78 / 78 (52 before).
  - New: AI provider plumbing against a local mock SSE server (formats, streaming, usage, 429 retry, cancel, auth / model / context errors, no-key); lab maths; curriculum; evaluator; question validation; gameplay.
- **Browser end-to-end:** 52 games × 3 modes with 0 errors and 0 external requests.
- **New-feature suite:** 27 / 27 checks, AI mocked.
- **Keyboard and auto-submit suite:** 13 / 13.
- **Migration, navigation, notes, Z Fold and file:// suites:** passed.
- **Electron on Linux:** IPC streaming and cancel through a local mock server, renderer network block, detached window and cross-window navigation.
- **Windows exe:** version 3.0.0; all 7 icon sizes byte-identical to `TI_Navy_Diagonal.ico`.

**Real AI status:** not verified. No request has gone to a real provider, because no authorised key was used. All AI tests use mocks.
