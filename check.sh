set -e
A="Shredder-$(cat VERSION).apk"; sleep 20; adb logcat -c; adb install "$A"; adb install -r "$A"
adb shell am start -W -n com.eray.shredder/.MainActivity; sleep 15; adb exec-out screencap -p > start.png
adb shell pidof com.eray.shredder; adb shell dumpsys activity activities | grep -q "topResumedActivity.*com.eray.shredder"
adb logcat -d > log.txt; ! grep -q "FATAL EXCEPTION" log.txt; ! grep "Shredder:" log.txt | grep -iE "js .*error"
adb shell am force-stop com.eray.shredder; adb shell am start -W -n com.eray.shredder/.MainActivity; sleep 8; adb shell pidof com.eray.shredder
adb shell dumpsys package com.eray.shredder | grep -E "versionName|versionCode" | head -2
