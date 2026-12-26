package com.sizemore.encore;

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
 * The player: song, artist, time, ⏮ ⏯ ⏭, then 🔀 shuffle, 🔁 repeat, 🔊, sleep, 🎧 earbuds, and the album's songs to
 * jump to. Turning the crown changes the volume. Podcasts get ⏪15 / ⏩30 and speed instead of shuffle/repeat.
 */
public class PlayerActivity extends Activity {
    private String id;
    private JSONObject album;
    private TextView label, title, time, playBtn, shufBtn, repBtn, sleepBtn, speedBtn, warn;
    private AudioManager am;
    private final Handler h = new Handler(Looper.getMainLooper());
    private static final float[] SPEEDS = {1f, 1.1f, 1.25f, 1.5f, 1.75f, 2f};
    private static final String[] SLEEPS = {"0", "15", "30", "45", "60", "eos"};

    private TextView btn(String s, float sp, int sizeDp, View.OnClickListener l) {
        TextView t = MainActivity.text(this, s, sp, Color.WHITE, true);
        t.setGravity(Gravity.CENTER);
        GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(0xCC1F1F23); t.setBackground(g);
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
        boolean start = id != null && !id.equals(PlayerService.albumId());
        if (id == null) id = PlayerService.albumId();
        album = id != null ? Store.album(this, id) : null;
        if (album == null) { finish(); return; }
        boolean pod = "podcast".equals(album.optString("kind"));

        FrameLayout root = new FrameLayout(this); root.setBackgroundColor(MainActivity.BG);
        String cp = album.optString("cover");
        if (!cp.isEmpty()) {
            ImageView iv = new ImageView(this); iv.setScaleType(ImageView.ScaleType.CENTER_CROP); iv.setAlpha(0.28f);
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
        r1.addView(btn("⏮", 15, 40, v -> PlayerService.cmd(this, "prev", null)));
        playBtn = btn("▶", 22, 56, v -> PlayerService.cmd(this, "toggle", id)); r1.addView(playBtn);
        r1.addView(btn("⏭", 15, 40, v -> PlayerService.cmd(this, "next", null)));
        col.addView(r1);
        LinearLayout r2 = row();
        if (pod) {
            r2.addView(btn("↺15", 10, 36, v -> PlayerService.cmd(this, "back", null)));
            r2.addView(btn("🔊", 13, 36, v -> am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_SAME, AudioManager.FLAG_SHOW_UI)));
            r2.addView(btn("↻30", 10, 36, v -> PlayerService.cmd(this, "fwd", null)));
        } else {
            shufBtn = btn("🔀", 13, 36, v -> PlayerService.cmd(this, "shuffle", null)); r2.addView(shufBtn);
            r2.addView(btn("🔊", 13, 36, v -> am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_SAME, AudioManager.FLAG_SHOW_UI)));
            repBtn = btn("🔁", 13, 36, v -> PlayerService.cmd(this, "repeat", null)); r2.addView(repBtn);
        }
        col.addView(r2);
        warn = MainActivity.text(this, "🎧 No earbuds connected · tap to pair", 10, MainActivity.GOLD, false);
        warn.setPadding(0, MainActivity.dp(this, 6), 0, 0);
        warn.setOnClickListener(v -> openBluetooth());
        col.addView(warn);
        LinearLayout r3 = row();
        if (pod) { speedBtn = btn("1×", 10, 36, v -> cycleSpeed()); r3.addView(speedBtn); }
        sleepBtn = btn("😴", 12, 36, v -> cycleSleep()); r3.addView(sleepBtn);
        r3.addView(btn("🎧", 12, 36, v -> openBluetooth()));
        col.addView(r3);

        JSONArray tr = album.optJSONArray("tracks");
        TextView hd = MainActivity.text(this, album.optString("title"), 11, MainActivity.MUTED, true); hd.setPadding(0, MainActivity.dp(this, 14), 0, 0); col.addView(hd);
        if (!album.optString("artist").isEmpty()) col.addView(MainActivity.text(this, album.optString("artist"), 10, MainActivity.MUTED, false));
        if (tr != null) for (int i = 0; i < tr.length(); i++) {
            final int k = i; JSONObject c = tr.optJSONObject(i);
            TextView t = MainActivity.text(this, (i + 1) + ". " + c.optString("title") + "  ·  " + Store.clock(c.optLong("ms")), 12, Color.WHITE, false); t.setGravity(Gravity.START);
            col.addView(MainActivity.card(this, t, v -> PlayerService.cmd(this, "album", id + ":" + k)));
        }
        sv.addView(col);
        root.addView(sv, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        sv.requestFocus();
        if (start) PlayerService.cmd(this, "album", id);
    }

    @Override protected void onResume() { super.onResume(); h.post(poll); }
    @Override protected void onPause() { super.onPause(); h.removeCallbacks(poll); }

    private final Runnable poll = new Runnable() { @Override public void run() { show(); h.postDelayed(this, 500); } };

    private void show() {
        JSONObject st = PlayerService.state();
        boolean any = !st.isNull("aid");
        label.setText(any ? (st.optString("name").isEmpty() ? "" : st.optString("name").toUpperCase()) + (st.optInt("n") > 1 ? "  " + (st.optInt("i") + 1) + "/" + st.optInt("n") : "") : album.optString("title").toUpperCase());
        title.setText(any ? st.optString("title") : "Tap ▶ to play");
        time.setText(any ? Store.clock(st.optLong("ms")) + " / " + Store.clock(st.optLong("dur")) + "  ·  " + st.optString("artist") : album.optString("artist"));
        playBtn.setText(any && st.optBoolean("playing") ? "⏸" : "▶");
        if (shufBtn != null) shufBtn.setAlpha(st.optBoolean("shuffle") ? 1f : 0.4f);
        if (repBtn != null) { int r = st.optInt("repeat"); repBtn.setText(r == 2 ? "🔂" : "🔁"); repBtn.setAlpha(r == 0 ? 0.4f : 1f); }
        if (speedBtn != null) { float sp = (float) st.optDouble("speed", 1); speedBtn.setText((sp == Math.round(sp) ? String.valueOf(Math.round(sp)) : String.valueOf(sp)) + "×"); }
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
        android.widget.Toast.makeText(this, s.equals("0") ? "Sleep timer off" : s.equals("eos") ? "Stops at the end of this song" : "Stops in " + s + " minutes", android.widget.Toast.LENGTH_SHORT).show();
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
