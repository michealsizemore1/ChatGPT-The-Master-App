package com.sizemore.bookshelf;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;

/** ⌚ Bookshelf on the watch: the books sent from the phone, newest-listened first; tap one to open the player. */
public class MainActivity extends Activity {
    static final int GOLD = 0xFFE8B04B, BG = 0xFF0F1729, CARD = 0xFF1B2640, MUTED = 0xFF9AA6BF;
    private LinearLayout list;
    private final Handler h = new Handler(Looper.getMainLooper());
    private String lastSig = "";

    static int dp(Activity a, float v) { return Math.round(v * a.getResources().getDisplayMetrics().density); }

    static TextView text(Activity a, String s, float sp, int color, boolean bold) {
        TextView t = new TextView(a); t.setText(s); t.setTextSize(sp); t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        t.setGravity(Gravity.CENTER_HORIZONTAL); return t;
    }

    static View card(Activity a, View inner, View.OnClickListener click) {
        LinearLayout c = new LinearLayout(a); c.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable g = new GradientDrawable(); g.setColor(CARD); g.setCornerRadius(dp(a, 18)); c.setBackground(g);
        c.setPadding(dp(a, 12), dp(a, 9), dp(a, 12), dp(a, 9));
        c.addView(inner); c.setOnClickListener(click); c.setClickable(true);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.topMargin = dp(a, 6); c.setLayoutParams(lp);
        return c;
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0)
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
        ScrollView sv = new ScrollView(this); sv.setBackgroundColor(BG); sv.setFillViewport(true);
        list = new LinearLayout(this); list.setOrientation(LinearLayout.VERTICAL);
        int side = dp(this, 22);
        list.setPadding(side, dp(this, 26), side, dp(this, 40));
        sv.addView(list);
        setContentView(sv);
        sv.requestFocus();
    }

    @Override protected void onResume() { super.onResume(); lastSig = ""; WatchSync.pull(this); h.post(poll); new Thread(() -> Updater.check(this, false)).start(); }
    @Override protected void onPause() { super.onPause(); h.removeCallbacks(poll); }

    private final Runnable poll = new Runnable() { @Override public void run() { render(); h.postDelayed(this, 1500); } };

    /** The watch app on a PHONE (Dec 24 2026: tapped in Downloads, it replaced the phone app). Your books and notes are
     *  untouched (same app storage); one tap installs the phone Bookshelf back over this. */
    private boolean wrongDevice;
    private void phoneScreen() {
        list.removeAllViews();
        list.addView(text(this, "📚 Bookshelf", 22, GOLD, true));
        TextView t = text(this, "This is the WATCH version of Bookshelf, and it's on your phone.\n\nYour books, notes and reading spots are all still here. Tap below to put the phone Bookshelf back.", 16, Color.WHITE, false);
        t.setPadding(0, dp(this, 16), 0, dp(this, 10)); list.addView(t);
        TextView b = text(this, "⬇ Put the phone Bookshelf back", 16, Color.BLACK, true);
        View c = card(this, b, v -> {
            if (!Updater.canInstall(this)) { b.setText("Turn on \"Allow from this source\", then come back and tap again"); try { startActivity(Updater.permissionIntent(this)); } catch (Exception ignored) { } return; }
            b.setText("Downloading…");
            new Thread(() -> { String e = Updater.installPhoneApp(this, pct -> runOnUiThread(() -> b.setText("Downloading… " + pct + "%"))); runOnUiThread(() -> b.setText(e != null ? e : "Installing… confirm on the next screen")); }).start();
        });
        GradientDrawable g = new GradientDrawable(); g.setColor(GOLD); g.setCornerRadius(dp(this, 18)); c.setBackground(g);
        c.setPadding(dp(this, 16), dp(this, 16), dp(this, 16), dp(this, 16));
        list.addView(c);
        TextView n = text(this, "The watch file is Bookshelf-Watch.apk: put it on the watch from BeyondStride on the watch (Settings → 📚 Install Bookshelf), not by tapping it on the phone.", 13, MUTED, false);
        n.setPadding(0, dp(this, 16), 0, 0); list.addView(n);
    }

    private void render() {
        if (wrongDevice) return;
        if (!getPackageManager().hasSystemFeature(android.content.pm.PackageManager.FEATURE_WATCH)) { wrongDevice = true; phoneScreen(); return; }
        JSONArray books = Store.books(this);
        JSONObject st = PlayerService.state();
        long inMb = BkListener.receiving ? Store.incoming(this).length() / 1048576 : -1;
        String sig = books.toString().hashCode() + "|" + st.optString("id") + st.optBoolean("playing") + "|" + inMb + "|" + Updater.updateAvailable(this);
        if (sig.equals(lastSig)) return;
        lastSig = sig;
        list.removeAllViews();
        list.addView(text(this, "📚 Bookshelf", 15, GOLD, true));
        if (inMb >= 0) {
            TextView r = text(this, "⬇ Receiving a book… " + inMb + " MB", 12, MUTED, false); r.setPadding(0, dp(this, 6), 0, 0); list.addView(r);
        }
        if (books.length() == 0) {
            TextView t = text(this, "No books yet.\n\nOn your phone, open Bookshelf, long-press a book and choose ⌚ Send to watch.\n\nThen pair your earbuds with the watch.", 12, MUTED, false);
            t.setPadding(0, dp(this, 10), 0, 0); list.addView(t);
        }
        for (int i = 0; i < books.length(); i++) {
            final JSONObject bk = books.optJSONObject(i);
            final String id = bk.optString("id");
            boolean now = id.equals(st.optString("id", ""));
            LinearLayout in = new LinearLayout(this); in.setOrientation(LinearLayout.VERTICAL);
            TextView t = text(this, bk.optString("title"), 14, Color.WHITE, true); t.setGravity(Gravity.START); in.addView(t);
            JSONObject p = Store.pos(this, id);
            JSONArray ch = bk.optJSONArray("chapters");
            String where = now ? (st.optBoolean("playing") ? "▶ Playing" : "⏸ Paused") : bk.optInt("pct") >= 100 ? "✓ Finished" : bk.optInt("pct") > 0 ? bk.optInt("pct") + "%" : "New";
            if (ch != null && ch.length() > 0 && bk.optInt("pct") > 0 && bk.optInt("pct") < 100) {
                JSONObject c = ch.optJSONObject(Math.min(p.optInt("c", 0), ch.length() - 1));
                if (c != null && !c.optString("label").isEmpty()) where += " · " + c.optString("label");
            }
            TextView m = text(this, where, 11, now ? GOLD : MUTED, false); m.setGravity(Gravity.START); in.addView(m);
            list.addView(card(this, in, v -> startActivity(new Intent(this, PlayerActivity.class).putExtra("id", id))));
        }
        // Updates come from GitHub like the phone app (the watch needs Wi-Fi or LTE for this).
        if (Updater.updateAvailable(this)) {
            TextView u = text(this, "⬆ Update the watch app", 12, Color.BLACK, true);
            View c = card(this, u, v -> { u.setText("Downloading…"); new Thread(() -> { String e = Updater.install(this, pct -> runOnUiThread(() -> u.setText("Downloading… " + pct + "%"))); runOnUiThread(() -> { if (e != null) u.setText(e); }); }).start(); });
            GradientDrawable g = new GradientDrawable(); g.setColor(GOLD); g.setCornerRadius(dp(this, 18)); c.setBackground(g);
            list.addView(c);
        }
        TextView v = text(this, "Watch app build " + (Updater.currentBuild(this) - Updater.BASE), 10, 0xFF5C6784, false);
        v.setPadding(0, dp(this, 10), 0, 0); list.addView(v);
    }
}
