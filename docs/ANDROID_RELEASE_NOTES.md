**Trader Math Assessments 3.3.0 — Android + Windows**

**New in 3.3.0**
- AI chat rebuilt. On the phone it is a full-screen sheet that sizes itself to the area above the keyboard, so the text you type and the Send button stay visible; the mode and quick-action rows fold away while the keyboard is open. The keyboard no longer closes when a reply arrives.
- Readable replies: headings, numbered and nested lists, tables, bold, code and quotes are formatted; every formula is typeset with KaTeX; wide formulas and tables scroll sideways. Text size A−/A+ (12–24 px).
- Replies stream in as they are written (own API key on Windows and Android). Send turns into Stop while waiting. Copy on every reply, Try again on errors, a ↓ button back to the newest message, and New chat to clear a topic.
- Desktop: Enter sends, Shift+Enter adds a line, Esc closes; resizable 520×700 window.
- Reply length limit raised from 1500 to 4096 tokens.
- After a wrong or skipped answer the solution stays on screen until you press Next (Enter), whatever feedback duration is set. Switch: Settings › Assessment Preferences › Feedback › "Stay on the solution after a wrong answer" (on by default).

**Android:** download `TraderMathAssessments-3.3.0.apk` on the phone and open it. It is signed with the same key as 3.1.0 and 3.2.0, so it installs over them and keeps your data. (Coming from 3.0.0: uninstall 3.0.0 first.)

**Windows:** download `TraderMathAssessments-3.3.0-Windows.7z`, right-click › Extract All (Windows 11) or open it with 7-Zip, then run `Trader Math Assessments.exe`. Results and settings from earlier versions are kept.

`SHA256SUMS.txt` holds the checksums. Full change log: `docs/CHANGELOG.md`.
