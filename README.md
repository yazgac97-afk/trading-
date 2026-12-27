# Shredder

Private PDF analysis app for Windows and Android. One shared core (`core/`, `workers/`) and interface (`ui/`), with a desktop shell (`desktop/`, Electron) and an Android shell (`android/`, Java + WebView).

- Windows: `npm ci && node pack.mjs`
- Android: `npm ci && node build-android.mjs`, then `android/gradlew assembleRelease`. Every push to this branch builds the APK and tests it on an emulator; a commit message with `[release]` publishes it.
- Tests: `tests/` (simulated AI service, made-up documents). No keys are stored in this repository.
