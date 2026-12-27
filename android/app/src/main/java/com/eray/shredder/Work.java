package com.eray.shredder;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.*;

/** Keeps a long analysis or AI run alive with the screen off, and shows its progress. */
public class Work extends Service {
    static final int ID = 1; private PowerManager.WakeLock lock;
    static Notification note(Context c, String text, int pct) {
        NotificationManager m = c.getSystemService(NotificationManager.class); m.createNotificationChannel(new NotificationChannel("work", "Shredder", NotificationManager.IMPORTANCE_LOW));
        PendingIntent p = PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(c, "work").setSmallIcon(R.drawable.ic_note).setContentTitle("Shredder").setContentText(text).setOngoing(true).setOnlyAlertOnce(true).setContentIntent(p).setColor(0xFFFFAB00); if (pct >= 0) b.setProgress(100, pct, false); return b.build();
    }
    @Override public int onStartCommand(Intent i, int f, int id) {
        String t = i == null ? "" : i.getStringExtra("t"); startForeground(ID, note(this, t, i == null ? -1 : i.getIntExtra("p", -1)), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC); if (i == null) { stopSelf(); return START_NOT_STICKY; }
        if (lock == null) { lock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "shredder:work"); lock.acquire(6 * 3600 * 1000L); } return START_NOT_STICKY;
    }
    @Override public void onTimeout(int id, int type) { stopSelf(); }
    @Override public void onDestroy() { if (lock != null && lock.isHeld()) lock.release(); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
