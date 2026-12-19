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
# AI connection self-test: one request to the Anthropic API with a dummy key through the app's native HTTP path.
# A 401 answer proves the phone reaches the provider; the result line is read from the screen's accessibility tree.
adb shell am start -a android.intent.action.VIEW -d "tradinginterview://ci-ai-probe" "$PKG" >/dev/null
PROBE=""
for i in $(seq 1 15); do
  sleep 2
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  PROBE=$(adb shell cat /sdcard/ui.xml 2>/dev/null | grep -o 'AI-PROBE[^"]*' | head -1)
  [ -n "$PROBE" ] && break
done
adb exec-out screencap -p > "$OUT/3_ai_probe.png"
echo "probe: $PROBE"
echo "$PROBE" > "$OUT/ai-probe.txt"
# back gesture: from a sub-page back returns inside the app (the app keeps running)
adb shell input keyevent KEYCODE_BACK; sleep 2
adb logcat -d > "$OUT/logcat.txt"
grep -E "Capacitor/Console|chromium" "$OUT/logcat.txt" | grep -E "Uncaught|TypeError|ReferenceError|SyntaxError" > "$OUT/js-errors.txt" || true
echo "pid=$PID"
if [ -z "$PID" ]; then echo "APP NOT RUNNING"; exit 1; fi
if grep -q "FATAL EXCEPTION" "$OUT/logcat.txt"; then echo "CRASH"; grep -A20 "FATAL EXCEPTION" "$OUT/logcat.txt"; exit 1; fi
if [ -s "$OUT/js-errors.txt" ]; then echo "JS errors:"; cat "$OUT/js-errors.txt"; exit 1; fi
SIZE=$(stat -c %s "$OUT/1_phone.png"); echo "screenshot bytes=$SIZE"
[ "$SIZE" -gt 30000 ] || { echo "screen looks empty"; exit 1; }
case "$PROBE" in
  *"status=401"*) echo "AI path OK (provider reached, dummy key rejected as expected)";;
  *) echo "AI PROBE FAILED: $PROBE"; exit 1;;
esac
echo SMOKE OK
