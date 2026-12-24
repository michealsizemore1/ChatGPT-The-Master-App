package com.sizemore.bookshelf;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;

/**
 * Plays a book on the watch: one MediaPlayer over the story files in order, a MediaSession (earbud buttons:
 * play/pause, next/previous story, and ±15 s for fast-forward/rewind) and a media notification, which Wear OS also
 * shows as the ongoing "now playing" controls. Pauses when the earbuds disconnect. The spot is saved every 5 s,
 * on pause and when stopped. Sleep timer: minutes or the end of the story. Speed 0.8–1.5×.
 */
public class PlayerService extends Service {
    private static PlayerService inst;
    private static String bid;
    static String bookId() { return bid; }

    private MediaPlayer mp;
    private MediaSession ses;
    private AudioManager am;
    private AudioFocusRequest focus;
    private JSONObject book;
    private int chap;
    private boolean prepared, playing, wantPlay;
    private long sleepAt;            // wall clock, 0 = off
    private boolean sleepEoc;        // stop at the end of this story
    private float speed = 1f;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final BroadcastReceiver noisy = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { pause(); } };

    static void cmd(Context c, String action, String arg) {
        Intent i = new Intent(c, PlayerService.class).setAction(action);
        if (arg != null) i.putExtra("arg", arg);
        if ("stop".equals(action) && inst == null) return;
        if ("open".equals(action) || "toggle".equals(action) || "play".equals(action)) {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } else if (inst != null) c.startService(i);
    }

    /** For the screens: {id, c, ms, dur, playing, speed, sleep (ms left or -1 for end of story, 0 off)}. */
    static JSONObject state() {
        JSONObject o = new JSONObject();
        PlayerService s = inst;
        try {
            if (s == null || s.book == null) return o.put("id", JSONObject.NULL);
            o.put("id", bid).put("c", s.chap).put("playing", s.playing).put("speed", s.speed);
            o.put("ms", s.prepared ? s.mp.getCurrentPosition() : Store.pos(s, bid).optLong("ms", 0));
            o.put("dur", s.prepared ? s.mp.getDuration() : s.chMs(s.chap));
            o.put("sleep", s.sleepEoc ? -1 : s.sleepAt > 0 ? Math.max(1, s.sleepAt - System.currentTimeMillis()) : 0);
        } catch (Exception ignored) { }
        return o;
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        inst = this;
        am = (AudioManager) getSystemService(AUDIO_SERVICE);
        speed = getSharedPreferences("set", 0).getFloat("speed", 1f);
        ses = new MediaSession(this, "Bookshelf");
        ses.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { play(); }
            @Override public void onPause() { pause(); }
            @Override public void onStop() { stopAll(); }
            @Override public void onSkipToNext() { chapter(1); }
            @Override public void onSkipToPrevious() { chapter(-1); }
            @Override public void onFastForward() { skip(15000); }
            @Override public void onRewind() { skip(-15000); }
            @Override public void onSeekTo(long pos) { seek(pos); }
        });
        ses.setActive(true);
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel("play", "Listening", NotificationManager.IMPORTANCE_LOW));
        registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
        h.post(tick);
    }

    @Override
    public int onStartCommand(Intent i, int flags, int startId) {
        String a = i != null && i.getAction() != null ? i.getAction() : "";
        String arg = i != null ? i.getStringExtra("arg") : null;
        foreground();
        switch (a) {
            case "open": open(arg, true); break;
            case "play": if (book == null && arg != null) open(arg, true); else play(); break;
            case "toggle": if (book == null && arg != null) open(arg, true); else if (playing) pause(); else play(); break;
            case "pause": pause(); break;
            case "fwd": skip(15000); break;
            case "back": skip(-15000); break;
            case "next": chapter(1); break;
            case "prev": chapter(-1); break;
            case "goto": try { goChapter(Integer.parseInt(arg)); } catch (Exception ignored) { } break;
            case "speed": try { setSpeed(Float.parseFloat(arg)); } catch (Exception ignored) { } break;
            case "sleep": setSleep(arg); break;
            case "stop": stopAll(); break;
            case "reload": if (bid != null && !playing) { String i2 = bid; release(); book = null; bid = null; open(i2, false); } break;   // 🔄 a newer spot came from the phone
        }
        return START_NOT_STICKY;
    }

    private void open(String id, boolean autoplay) {
        if (id == null) return;
        if (id.equals(bid) && book != null) { if (autoplay) play(); return; }
        save(); release();
        book = Store.book(this, id);
        if (book == null) { stopAll(); return; }
        bid = id;
        JSONObject p = Store.pos(this, id);
        chap = Math.max(0, Math.min(p.optInt("c", 0), chapters().length() - 1));
        long ms = p.optLong("ms", 0);
        if (Store.pct(book, p) >= 100) { chap = 0; ms = 0; }   // finished: start over
        load(chap, ms, autoplay);
    }

    private JSONArray chapters() { JSONArray a = book != null ? book.optJSONArray("chapters") : null; return a != null ? a : new JSONArray(); }
    private long chMs(int c) { JSONObject x = chapters().optJSONObject(c); return x != null ? x.optLong("ms", 0) : 0; }

    private void load(int c, long ms, boolean autoplay) {
        release();
        chap = c; prepared = false; wantPlay = autoplay;
        File f = new File(Store.dir(this, bid), chapters().optJSONObject(c).optString("file"));
        mp = new MediaPlayer();
        mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
        mp.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
        mp.setOnPreparedListener(m -> {
            prepared = true;
            if (ms > 0 && ms < m.getDuration() - 1500) m.seekTo((int) ms);
            applySpeed();
            if (wantPlay) play(); else update();
        });
        mp.setOnCompletionListener(m -> {
            if (sleepEoc) { sleepEoc = false; pause(); Store.savePos(this, bid, Math.min(chap + 1, chapters().length() - 1), 0); return; }
            if (chap + 1 < chapters().length()) load(chap + 1, 0, true);
            else { playing = false; Store.savePos(this, bid, chap, m.getDuration()); update(); WatchSync.push(this, bid); }
        });
        mp.setOnErrorListener((m, w, e) -> { playing = false; prepared = false; update(); return true; });
        try { mp.setDataSource(f.getPath()); mp.prepareAsync(); } catch (Exception e) { playing = false; update(); }
        metadata();
    }

    private void release() {
        if (mp != null) { try { mp.release(); } catch (Exception ignored) { } mp = null; }
        prepared = false;
    }

    private boolean takeFocus() {
        if (Build.VERSION.SDK_INT < 26) return true;
        if (focus == null) focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .setOnAudioFocusChangeListener(ch -> { if (ch == AudioManager.AUDIOFOCUS_LOSS || ch == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) pause(); }).build();
        return am.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    private void play() {
        if (book == null) return;
        if (!prepared) { wantPlay = true; return; }
        if (!takeFocus()) return;
        try { mp.start(); applySpeed(); playing = true; } catch (Exception ignored) { }
        update();
    }

    private void pause() {
        wantPlay = false;
        if (prepared && playing) try { mp.pause(); } catch (Exception ignored) { }
        playing = false; save(); update();
        if (bid != null) WatchSync.push(this, bid);   // 🔄 share the spot with the phone
    }

    private void skip(long d) {
        if (!prepared) return;
        long t = mp.getCurrentPosition() + d;
        if (t < 0 && chap > 0 && d < 0) { long prev = chMs(chap - 1); load(chap - 1, Math.max(0, prev + t), playing); return; }
        if (t >= mp.getDuration() && chap + 1 < chapters().length()) { load(chap + 1, 0, playing); return; }
        seek(Math.max(0, Math.min(t, mp.getDuration() - 500)));
    }

    private void seek(long t) { if (prepared) { mp.seekTo((int) t); save(); update(); } }

    private void chapter(int d) {
        if (book == null) return;
        if (d < 0 && prepared && mp.getCurrentPosition() > 5000) { seek(0); return; }   // previous restarts the story first
        int c = chap + d;
        if (c < 0 || c >= chapters().length()) return;
        load(c, 0, playing || wantPlay);
    }

    private void goChapter(int c) { if (book != null && c >= 0 && c < chapters().length()) load(c, 0, true); }

    private void setSpeed(float s) { speed = Math.max(0.5f, Math.min(2f, s)); applySpeed(); getSharedPreferences("set", 0).edit().putFloat("speed", speed).apply(); update(); }
    private void applySpeed() {
        if (!prepared || Build.VERSION.SDK_INT < 23) return;
        try { boolean was = mp.isPlaying(); mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(speed)); if (!was) mp.pause(); } catch (Exception ignored) { }
    }

    /** arg: "0" off, "eoc" end of story, else minutes. */
    private void setSleep(String arg) {
        sleepEoc = "eoc".equals(arg); sleepAt = 0;
        if (!sleepEoc) try { int m = Integer.parseInt(arg); if (m > 0) sleepAt = System.currentTimeMillis() + m * 60_000L; } catch (Exception ignored) { }
        update();
    }

    private void save() { if (book != null && prepared) Store.savePos(this, bid, chap, mp.getCurrentPosition()); }

    private void stopAll() {
        save(); if (bid != null) WatchSync.push(this, bid); release(); playing = false;
        if (focus != null && Build.VERSION.SDK_INT >= 26) am.abandonAudioFocusRequest(focus);
        book = null; bid = null;
        stopForeground(true); stopSelf();
    }

    private int saveTick;
    private final Runnable tick = new Runnable() { @Override public void run() {
        if (playing) {
            if (++saveTick % 10 == 0) save();
            if (saveTick % 120 == 0 && bid != null) WatchSync.push(PlayerService.this, bid);   // every minute while playing
            if (sleepAt > 0 && System.currentTimeMillis() >= sleepAt) { sleepAt = 0; pause(); }
        }
        h.postDelayed(this, 500);
    } };

    private void metadata() {
        if (book == null) return;
        JSONObject c = chapters().optJSONObject(chap);
        MediaMetadata.Builder b = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, c != null ? (c.optString("label").isEmpty() ? "" : c.optString("label") + " · ") + c.optString("title") : book.optString("title"))
                .putString(MediaMetadata.METADATA_KEY_ARTIST, book.optString("title"))
                .putString(MediaMetadata.METADATA_KEY_ALBUM, book.optString("title"))
                .putLong(MediaMetadata.METADATA_KEY_DURATION, chMs(chap));
        Bitmap cv = cover();
        if (cv != null) b.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, cv);
        ses.setMetadata(b.build());
    }

    private Bitmap coverBm; private String coverOf;
    private Bitmap cover() {
        if (bid == null) return null;
        if (bid.equals(coverOf)) return coverBm;
        coverOf = bid; coverBm = null;
        String cp = book.optString("cover");
        if (!cp.isEmpty()) try { coverBm = BitmapFactory.decodeFile(new File(Store.dir(this, bid), cp).getPath()); } catch (Exception ignored) { }
        return coverBm;
    }

    private void update() {
        long pos = prepared ? mp.getCurrentPosition() : 0;
        ses.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT
                        | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_FAST_FORWARD | PlaybackState.ACTION_REWIND | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_STOP)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, pos, playing ? speed : 0f).build());
        metadata();
        foreground();
    }

    private PendingIntent act(String a, int code) {
        return PendingIntent.getService(this, code, new Intent(this, PlayerService.class).setAction(a), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private void foreground() {
        Intent open = new Intent(this, PlayerActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (bid != null) open.putExtra("id", bid);
        Notification.Builder nb = (Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "play") : new Notification.Builder(this))
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(book != null ? book.optString("title") : "Bookshelf")
                .setContentText(book != null && chapters().optJSONObject(chap) != null ? chapters().optJSONObject(chap).optString("title") : "")
                .setContentIntent(PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .setOngoing(playing).setShowWhen(false).setVisibility(Notification.VISIBILITY_PUBLIC)
                .addAction(new Notification.Action.Builder(null, "Back 15", act("back", 2)).build())
                .addAction(new Notification.Action.Builder(null, playing ? "Pause" : "Play", act("toggle", 3)).build())
                .addAction(new Notification.Action.Builder(null, "Forward 15", act("fwd", 4)).build())
                .setStyle(new Notification.MediaStyle().setMediaSession(ses.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        Bitmap cv = cover(); if (cv != null) nb.setLargeIcon(cv);
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(7, nb.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(7, nb.build());
        } catch (Exception ignored) { }
    }

    @Override
    public void onDestroy() {
        save(); release(); h.removeCallbacksAndMessages(null);
        try { unregisterReceiver(noisy); } catch (Exception ignored) { }
        ses.release(); inst = null; bid = null;
        super.onDestroy();
    }
}
