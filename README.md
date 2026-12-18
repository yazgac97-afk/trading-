# Trader Math Games

Private trading-interview practice app (41 games, TR/EN) for Eray. Not for distribution.

- `src/` app code; `build.mjs` bundles everything (fonts and KaTeX included, works offline) into `dist/index.html`, copied to `www/index.html`.
- `android/` Capacitor 6 Android project (app id `com.eray.tradermathgames`, min Android 6.0). `SecureKeyPlugin.java` keeps the optional AI key encrypted with an Android Keystore key. Backups to Google are disabled, so data never leaves the phone.
- Every push to `main` runs `.github/workflows/android.yml`, which builds a signed APK and publishes it as the **latest** release (`Trader-Math-Games.apk`).
- Tests: `test/unit.mjs` (run via `test/run_unit.py`), `test/e2e.py`, `test/academy.py`, `test/ux.py` (Playwright + Chrome).
