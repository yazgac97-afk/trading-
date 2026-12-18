#!/usr/bin/env bash
# Install the APK on the CI emulator, start it, and check it really runs:
# the app process stays alive, no crash in logcat, the web UI renders (screenshots), also at a Z Fold-like size.
set -u
APK="$1"; PKG=com.kumcap.spreaddesk; OUT=smoke; mkdir -p "$OUT"
adb wait-for-device
adb shell 'while [ -z "$(getprop sys.boot_completed)" ]; do sleep 2; done'
adb shell settings put global window_animation_scale 0; adb shell settings put global transition_animation_scale 0; adb shell settings put global animator_duration_scale 0
adb install -r "$APK" || exit 1
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 25
adb exec-out screencap -p > "$OUT/1_phone.png"
PID=$(adb shell pidof "$PKG" | tr -d '\r')
# Z Fold 8 inner-screen-like size
adb shell wm size 1812x2176; adb shell wm density 420; sleep 8
adb exec-out screencap -p > "$OUT/2_fold_inner.png"
adb shell wm size reset; adb shell wm density reset; sleep 5
adb shell input keyevent KEYCODE_BACK; sleep 2
adb logcat -d > "$OUT/logcat.txt"
grep -E "Capacitor/Console|chromium" "$OUT/logcat.txt" | grep -E "Uncaught|TypeError|ReferenceError|SyntaxError" > "$OUT/js-errors.txt" || true
echo "pid=$PID"
if [ -z "$PID" ]; then echo "APP NOT RUNNING"; exit 1; fi
if grep -q "FATAL EXCEPTION" "$OUT/logcat.txt"; then echo "CRASH"; grep -A20 "FATAL EXCEPTION" "$OUT/logcat.txt"; exit 1; fi
if [ -s "$OUT/js-errors.txt" ]; then echo "JS errors:"; cat "$OUT/js-errors.txt"; exit 1; fi
SIZE=$(stat -c %s "$OUT/1_phone.png"); echo "screenshot bytes=$SIZE"
[ "$SIZE" -gt 30000 ] || { echo "screen looks empty"; exit 1; }
echo SMOKE OK
