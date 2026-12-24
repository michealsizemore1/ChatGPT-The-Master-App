package com.sizemore.bookshelf;

import android.app.Activity;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;

/**
 * The player: story label and title, time in the story, ⏪15 ⏯ ⏩15, ⏮ 🔊 ⏭, then speed, sleep timer, earbuds
 * and the story list. Turning the crown changes the volume. When no Bluetooth earbuds are connected, a line offers
 * the watch's Bluetooth screen (Wear OS plays through the earbuds; some watches won't play books on the speaker).
 */
public class PlayerActivity extends Activity {
    private String id;
    private JSONObject book;
    private TextView label, title, time, playBtn, speedBtn, sleepBtn, warn;
    private AudioManager am;
    private final Handler h = new Handler(Looper.getMainLooper());
    private static final float[] SPEEDS = {0.8f, 0.9f, 1f, 1.1f, 1.25f, 1.5f};
    private static final String[] SLEEPS = {"0", "15", "30", "45", "60", "eoc"};

    private TextView btn(String s, float sp, int sizeDp, View.OnClickListener l) {
        TextView t = MainActivity.text(this, s, sp, Color.WHITE, true);
        t.setGravity(Gravity.CENTER);
        GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(0xCC1B2640); t.setBackground(g);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(MainActivity.dp(this, sizeDp), MainActivity.dp(this, sizeDp));
        lp.leftMargin = lp.rightMargin = MainActivity.dp(this, 4); t.setLayoutParams(lp);
        t.setOnClickListener(l); return t;
    }
    private LinearLayout row() { LinearLayout r = new LinearLayout(this); r.setGravity(Gravity.CENTER); r.setPadding(0, MainActivity.dp(this, 5), 0, 0); return r; }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        am = (AudioManager) getSystemService(AUDIO_SERVICE);
        id = getIntent().getStringExtra("id");
        if (id == null) id = PlayerService.bookId();
        book = id != null ? Store.book(this, id) : null;
        if (book == null) { finish(); return; }

        FrameLayout root = new FrameLayout(this); root.setBackgroundColor(MainActivity.BG);
        String cp = book.optString("cover");
        if (!cp.isEmpty()) {
            ImageView iv = new ImageView(this); iv.setScaleType(ImageView.ScaleType.CENTER_CROP); iv.setAlpha(0.22f);
            try { iv.setImageBitmap(BitmapFactory.decodeFile(new File(Store.dir(this, id), cp).getPath())); } catch (Exception ignored) { }
            root.addView(iv, new FrameLayout.LayoutParams(-1, -1));
        }
        ScrollView sv = new ScrollView(this); sv.setFillViewport(true);
        LinearLayout col = new LinearLayout(this); col.setOrientation(LinearLayout.VERTICAL); col.setGravity(Gravity.CENTER_HORIZONTAL);
        int side = MainActivity.dp(this, 26);
        col.setPadding(side, MainActivity.dp(this, 22), side, MainActivity.dp(this, 36));
        label = MainActivity.text(this, "", 10, MainActivity.GOLD, true); col.addView(label);
        title = MainActivity.text(this, "", 13, Color.WHITE, true); title.setMaxLines(2); col.addView(title);
        time = MainActivity.text(this, "", 10, MainActivity.MUTED, false); col.addView(time);

        LinearLayout r1 = row();
        r1.addView(btn("⏪", 15, 40, v -> PlayerService.cmd(this, "back", null)));
        playBtn = btn("▶", 22, 56, v -> PlayerService.cmd(this, "toggle", id)); r1.addView(playBtn);
        r1.addView(btn("⏩", 15, 40, v -> PlayerService.cmd(this, "fwd", null)));
        col.addView(r1);
        LinearLayout r2 = row();
        r2.addView(btn("⏮", 13, 36, v -> PlayerService.cmd(this, "prev", null)));
        r2.addView(btn("🔊", 13, 36, v -> am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_SAME, AudioManager.FLAG_SHOW_UI)));
        r2.addView(btn("⏭", 13, 36, v -> PlayerService.cmd(this, "next", null)));
        col.addView(r2);
        warn = MainActivity.text(this, "🎧 No earbuds connected · tap to pair", 10, MainActivity.GOLD, false);
        warn.setPadding(0, MainActivity.dp(this, 6), 0, 0);
        warn.setOnClickListener(v -> openBluetooth());
        col.addView(warn);
        LinearLayout r3 = row();
        speedBtn = btn("1×", 10, 36, v -> cycleSpeed()); r3.addView(speedBtn);
        sleepBtn = btn("😴", 12, 36, v -> cycleSleep()); r3.addView(sleepBtn);
        r3.addView(btn("🎧", 12, 36, v -> openBluetooth()));
        col.addView(r3);

        // The stories, to jump straight to one.
        JSONArray ch = book.optJSONArray("chapters");
        TextView hd = MainActivity.text(this, book.optString("title"), 11, MainActivity.MUTED, true); hd.setPadding(0, MainActivity.dp(this, 14), 0, 0); col.addView(hd);
        if (!book.optString("narrator").isEmpty()) col.addView(MainActivity.text(this, "Read by " + book.optString("narrator"), 10, MainActivity.MUTED, false));
        if (ch != null) for (int i = 0; i < ch.length(); i++) {
            final int k = i; JSONObject c = ch.optJSONObject(i);
            LinearLayout in = new LinearLayout(this); in.setOrientation(LinearLayout.VERTICAL);
            if (!c.optString("label").isEmpty()) { TextView l = MainActivity.text(this, c.optString("label"), 9, MainActivity.GOLD, true); l.setGravity(Gravity.START); in.addView(l); }
            TextView t = MainActivity.text(this, c.optString("title") + "  ·  " + Store.clock(c.optLong("ms")), 12, Color.WHITE, false); t.setGravity(Gravity.START); in.addView(t);
            col.addView(MainActivity.card(this, in, v -> { if (id.equals(PlayerService.bookId())) PlayerService.cmd(this, "goto", String.valueOf(k)); else { PlayerService.cmd(this, "open", id); h.postDelayed(() -> PlayerService.cmd(this, "goto", String.valueOf(k)), 400); } }));
        }
        sv.addView(col);
        root.addView(sv, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        sv.requestFocus();
        // Tapping a book in the list starts it at its saved spot (a finished book starts over).
        if (!id.equals(PlayerService.bookId())) PlayerService.cmd(this, "open", id);
    }

    @Override protected void onResume() { super.onResume(); h.post(poll); }
    @Override protected void onPause() { super.onPause(); h.removeCallbacks(poll); }

    private final Runnable poll = new Runnable() { @Override public void run() { show(); h.postDelayed(this, 500); } };

    private void show() {
        JSONObject st = PlayerService.state();
        JSONArray ch = book.optJSONArray("chapters");
        boolean mine = id.equals(st.optString("id", ""));
        int c = mine ? st.optInt("c") : Store.pos(this, id).optInt("c", 0);
        JSONObject cj = ch != null ? ch.optJSONObject(Math.max(0, Math.min(c, ch.length() - 1))) : null;
        label.setText(cj != null ? cj.optString("label").toUpperCase() : "");
        title.setText(cj != null ? cj.optString("title") : book.optString("title"));
        long ms = mine ? st.optLong("ms") : Store.pos(this, id).optLong("ms", 0), dur = mine ? st.optLong("dur") : (cj != null ? cj.optLong("ms") : 0);
        time.setText(Store.clock(ms) + " / " + Store.clock(dur) + (ch != null ? "  ·  " + (c + 1) + " of " + ch.length() : ""));
        playBtn.setText(mine && st.optBoolean("playing") ? "⏸" : "▶");
        float sp = (float) st.optDouble("speed", getSharedPreferences("set", 0).getFloat("speed", 1f));
        speedBtn.setText((sp == Math.round(sp) ? String.valueOf(Math.round(sp)) : String.valueOf(sp)) + "×");
        long sl = st.optLong("sleep", 0);
        sleepBtn.setText(sl == -1 ? "😴⏹" : sl > 0 ? (sl + 59_999) / 60_000 + "m" : "😴");
        warn.setVisibility(earbuds() ? View.GONE : View.VISIBLE);
    }

    private boolean earbuds() {
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            int t = d.getType();
            if (t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || t == 26 /* BLE headset */ || t == 27 /* BLE speaker */ || t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || t == AudioDeviceInfo.TYPE_USB_HEADSET) return true;
        }
        return false;
    }

    private void openBluetooth() {
        // Wear OS's own Bluetooth picker, closing itself once earbuds connect (from Android's Wear audio guidance).
        Intent i = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .putExtra("EXTRA_CONNECTION_ONLY", true).putExtra("EXTRA_CLOSE_ON_CONNECT", true)
                .putExtra("android.bluetooth.devicepicker.extra.FILTER_TYPE", 1);
        try { startActivity(i); } catch (Exception e) { try { startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { } }
    }

    private void cycleSpeed() {
        float cur = (float) PlayerService.state().optDouble("speed", 1);
        int k = 0; for (int i = 0; i < SPEEDS.length; i++) if (Math.abs(SPEEDS[i] - cur) < 0.01) k = i;
        PlayerService.cmd(this, "speed", String.valueOf(SPEEDS[(k + 1) % SPEEDS.length]));
    }

    private int sleepK;
    private void cycleSleep() {
        sleepK = (sleepK + 1) % SLEEPS.length;
        PlayerService.cmd(this, "sleep", SLEEPS[sleepK]);
        String s = SLEEPS[sleepK];
        android.widget.Toast.makeText(this, s.equals("0") ? "Sleep timer off" : s.equals("eoc") ? "Stops at the end of this story" : "Stops in " + s + " minutes", android.widget.Toast.LENGTH_SHORT).show();
    }

    // The crown turns the volume instead of scrolling.
    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (e.getAction() == MotionEvent.ACTION_SCROLL && e.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER)) {
            float d = -e.getAxisValue(MotionEvent.AXIS_SCROLL);
            accum += d;
            if (Math.abs(accum) >= 1f) {
                am.adjustStreamVolume(AudioManager.STREAM_MUSIC, accum > 0 ? AudioManager.ADJUST_RAISE : AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI);
                accum = 0;
            }
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }
    private float accum;
}
