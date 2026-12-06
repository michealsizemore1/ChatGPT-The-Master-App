package com.sizemore.bibletrivia;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/**
 * 📶 Keeps a Wi-Fi game alive while you're in another app or the screen is off (Nov 30 2026).
 * Android freezes apps in the background and lets the Wi-Fi doze when the screen turns off, which cut the
 * link between the two phones. While a Wi-Fi game is open this runs as a foreground service (a quiet
 * "Wi-Fi game on" notification) and holds a Wi-Fi lock and a light CPU wake lock. It stops when the game is
 * closed or the other player leaves. Nothing is sent anywhere but the other phone on the home Wi-Fi.
 */
public class GameLinkService extends Service {
    private static final String CH = "wifi_play";
    private WifiManager.WifiLock wifi;
    private PowerManager.WakeLock cpu;

    public static void start(Context ctx, String text) {
        try {
            Intent i = new Intent(ctx, GameLinkService.class).putExtra("text", text);
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i); else ctx.startService(i);
        } catch (Exception e) { }
    }
    public static void stop(Context ctx) { try { ctx.stopService(new Intent(ctx, GameLinkService.class)); } catch (Exception e) { } }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String text = intent != null && intent.getStringExtra("text") != null ? intent.getStringExtra("text") : "Wi-Fi game on";
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            if (nm.getNotificationChannel(CH) == null) {
                NotificationChannel ch = new NotificationChannel(CH, "Wi-Fi game", NotificationManager.IMPORTANCE_LOW);
                ch.setDescription("Shown while a Wi-Fi game with another phone is open, so the connection stays on.");
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
            b = new Notification.Builder(this, CH);
        } else b = new Notification.Builder(this);
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = b.setSmallIcon(getApplicationInfo().icon).setContentTitle(getApplicationInfo().loadLabel(getPackageManager()) + " · 📶 Wi-Fi game")
            .setContentText(text).setContentIntent(pi).setOngoing(true).build();
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
            else startForeground(7, n);
        } catch (Exception e) { stopSelf(); return START_NOT_STICKY; }
        try {
            if (wifi == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                wifi = wm.createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "game:wifi");
                wifi.setReferenceCounted(false); wifi.acquire();
            }
            if (cpu == null) {
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                cpu = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "game:link");
                cpu.setReferenceCounted(false); cpu.acquire(3 * 60 * 60 * 1000L);   // never longer than 3 hours
            }
        } catch (Exception e) { }
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() {
        try { if (wifi != null && wifi.isHeld()) wifi.release(); } catch (Exception e) { }
        try { if (cpu != null && cpu.isHeld()) cpu.release(); } catch (Exception e) { }
        wifi = null; cpu = null;
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent i) { return null; }
}
