package com.sizemore.chronicle;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * ⏰ Daily reading reminder. The page saves the time (Settings) and, each time it opens, the next two weeks of
 * reading titles ({date: "Day 12 · Genesis 32–35"}) and which days are done. The alarm fires once a day at that
 * time; if today's reading is already done it stays quiet. Rescheduled after a reboot or an app update.
 */
public class Reminder extends BroadcastReceiver {
    static final String CH = "chronicle_remind";
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("chronicle", Context.MODE_PRIVATE); }

    static void set(Context c, boolean on, int hour, int min) {
        prefs(c).edit().putBoolean("rem_on", on).putInt("rem_h", hour).putInt("rem_m", min).apply();
        schedule(c);
    }
    static void info(Context c, String json) { prefs(c).edit().putString("rem_info", json).apply(); }

    static PendingIntent pending(Context c) {
        int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getBroadcast(c, 0, new Intent(c, Reminder.class).setAction("com.sizemore.chronicle.REMIND"), fl);
    }

    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = pending(c);
        am.cancel(p);
        SharedPreferences sp = prefs(c);
        if (!sp.getBoolean("rem_on", false)) return;
        Calendar t = Calendar.getInstance();
        t.set(Calendar.HOUR_OF_DAY, sp.getInt("rem_h", 6)); t.set(Calendar.MINUTE, sp.getInt("rem_m", 0)); t.set(Calendar.SECOND, 0); t.set(Calendar.MILLISECOND, 0);
        if (t.getTimeInMillis() <= System.currentTimeMillis() + 1000) t.add(Calendar.DAY_OF_YEAR, 1);
        if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), p);
        else am.set(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), p);
    }

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) { schedule(c); return; }
        try {
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            JSONObject info = new JSONObject(prefs(c).getString("rem_info", "{}"));
            JSONObject done = info.optJSONObject("done");
            if (done == null || !done.has(today)) {
                JSONObject labels = info.optJSONObject("labels");
                String text = labels != null && labels.has(today) ? labels.getString(today) : "Your Bible reading is waiting for you.";
                show(c, "📖 Today's reading", text);
            }
        } catch (Exception ignored) { }
        schedule(c);
    }

    static void show(Context c, String title, String text) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CH, "Daily reminder", NotificationManager.IMPORTANCE_DEFAULT));
        int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        Intent open = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_mono).setContentTitle(title).setContentText(text).setAutoCancel(true)
         .setContentIntent(PendingIntent.getActivity(c, 10, open, fl));
        try { nm.notify(7402, b.build()); } catch (Exception ignored) { }
    }
}
