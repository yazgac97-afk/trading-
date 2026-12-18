# Trader Math Assessments — mobile (Android)

This is the `assessments` branch. `main` holds a different app (Trader Math Games) with its own workflow and its own `latest` release; the two do not touch each other.

Private training app for quantitative-trading online assessments (independent practice material; not affiliated with any firm).

- `www/` — the web app (same code as the Windows 3.0.0 build) plus `www/js/mobile/mobile.js` (Back button, file export).
- `android/` — Capacitor 9 Android project (app id `com.erayyazgac.tradermath`, Android 8.0+).
- `.github/workflows/android-release.yml` — builds the signed APK on every push to this branch and publishes it as the release `assessments-v<version>` (the version comes from `package.json`).

## New version
1. Replace `www/` with the new web build; bump `version` in `package.json` and `versionCode` / `versionName` in `android/app/build.gradle`.
2. Push to the `assessments` branch.

## Signing
No signing key is stored in this repository. With the repository secrets `ANDROID_KEYSTORE_B64` (base64 of a .jks), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`, every release is signed with that key and installs as an update. Without them each build gets a one-off key, so a new release only installs after the previous one is uninstalled (export a backup first: Settings › Data).
