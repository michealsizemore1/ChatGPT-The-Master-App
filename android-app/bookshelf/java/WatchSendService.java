package com.sizemore.bookshelf;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/**
 * Keeps a send to the watch going when you leave the app (Dec 26 2026, owner: the transfer stopped as soon as he
 * switched apps). WatchLink's sending thread runs inside this foreground service's process lifetime, with a partial
 * wake lock and a "Sending to your watch… N%" notification; the service stops itself when WatchLink.sending is null.
 */
public class WatchSendService extends Service {
    static void start(Context c) {
        try {
            Intent i = new Intent(c, WatchSendService.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Exception ignored) { }
    }

    private PowerManager.WakeLock wl;
    private final Handler h = new Handler(Looper.getMainLooper());
    private int shown = -1;

    private Notification note(int pct) {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "watchsend") : new Notification.Builder(this);
        return b.setSmallIcon(android.R.drawable.stat_sys_upload).setContentTitle("Sending to your watch")
                .setContentText(pct > 0 ? pct + "% · you can use other apps" : "Starting… you can use other apps")
                .setProgress(100, Math.max(0, pct), pct <= 0).setOngoing(true).setOnlyAlertOnce(true).build();
    }

    @Override public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel("watchsend", "Sending to the watch", NotificationManager.IMPORTANCE_LOW);
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        }
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(4242, note(0), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            else startForeground(4242, note(0));
        } catch (Exception e) { stopSelf(); return; }
        try {
            wl = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bookshelf:watchsend");
            wl.acquire(3 * 60 * 60 * 1000L);
        } catch (Exception ignored) { }
        h.postDelayed(tick, 1000);
    }

    private final Runnable tick = new Runnable() { @Override public void run() {
        if (WatchLink.sending == null) { stopForeground(true); stopSelf(); return; }
        int p = WatchLink.pct;
        if (p != shown) { shown = p; try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(4242, note(p)); } catch (Exception ignored) { } }
        h.postDelayed(this, 1000);
    } };

    @Override public int onStartCommand(Intent i, int f, int id) { return START_NOT_STICKY; }
    @Override public void onDestroy() { h.removeCallbacks(tick); try { if (wl != null && wl.isHeld()) wl.release(); } catch (Exception ignored) { } super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
