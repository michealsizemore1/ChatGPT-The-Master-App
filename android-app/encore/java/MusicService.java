package com.sizemore.encore;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaDescription;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.browse.MediaBrowser;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.service.media.MediaBrowserService;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.util.ArrayList;
import java.util.List;

/**
 * 🎵 Plays the queue the page sends (Dec 24 2026) as a foreground media service: keeps playing with the screen off,
 * notification + lock screen controls with the cover, Bluetooth/headphone buttons (MediaSession), pauses when
 * headphones disconnect or a call comes in (ducks for short sounds like navigation), gapless hand-over to the next
 * song (setNextMediaPlayer), repeat off/all/one, sleep timer, play counts, and Android Auto browsing of the albums.
 * The queue (already shuffled by the page if shuffle is on) is saved, so a headphone ▶ or the car can resume it.
 */
public class MusicService extends MediaBrowserService {
    static final String CH = "encore_play"; static final int NOTE = 7501;
    static MusicService me;
    final Handler ui = new Handler(Looper.getMainLooper());
    JSONArray queue = new JSONArray(); String qname = ""; int idx = 0; long qver = 0;
    MediaPlayer mp, nextMp; boolean playing = false, prepared = false; String repeat = "off";
    long sleepAt = 0; boolean sleepEndOfSong = false; float vol = 1f; float podSpeed = 1f;   // 🎙 podcasts play at their own speed; music always 1×
    PowerManager.WakeLock wl; AudioManager am; AudioFocusRequest afr; MediaSession session; boolean fg = false;
    Bitmap art; String artFor = "";
    long countedFor = -1;   // the play (qver*10000+idx) already counted

    // ---- called by the page ----
    static final java.util.concurrent.ConcurrentLinkedQueue<String> PENDING = new java.util.concurrent.ConcurrentLinkedQueue<>();
    static void play(Context c, String json) {
        PENDING.add(json);   // a long queue can be over the Intent size limit, so the Intent only says "load"
        Intent i = new Intent(c, MusicService.class).setAction("load");
        try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i); } catch (Exception e) { PENDING.poll(); }
    }
    static void cmd(Context c, String a) {
        MusicService s = me;
        if (s == null) { if (!"resume".equals(a) && !"toggle".equals(a)) return;
            Intent i = new Intent(c, MusicService.class).setAction("resume");
            try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i); } catch (Exception ignored) { } return; }
        s.ui.post(() -> s.handle(a));
    }
    static void set(Context c, String json) { MusicService s = me; if (s != null) s.ui.post(() -> s.settings(json)); else try {
        JSONObject o = new JSONObject(json); if (o.has("repeat")) c.getSharedPreferences("player", 0).edit().putString("repeat", o.getString("repeat")).apply(); } catch (Exception ignored) { } }
    static String state() {
        try {
            MusicService s = me; JSONObject o = new JSONObject();
            if (s == null) return o.put("active", false).toString();
            JSONObject t = s.cur();
            o.put("active", true).put("playing", s.playing).put("idx", s.idx).put("n", s.queue.length()).put("qver", s.qver)
             .put("key", t == null ? "" : t.optString("key")).put("ms", s.pos()).put("dur", s.dur()).put("repeat", s.repeat)
             .put("speed", s.podSpeed).put("sleepLeft", s.sleepAt > 0 ? Math.max(0, s.sleepAt - System.currentTimeMillis()) : 0).put("sleepEnd", s.sleepEndOfSong).put("name", s.qname);
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }
    /** {key: {n: plays, at: last played ms}} */
    static String plays(Context c) { return c.getSharedPreferences("player", 0).getString("plays", "{}"); }

    @Override public void onCreate() {
        super.onCreate(); me = this;
        am = (AudioManager) getSystemService(AUDIO_SERVICE);
        wl = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "encore:play"); wl.setReferenceCounted(false);
        repeat = getSharedPreferences("player", 0).getString("repeat", "off"); podSpeed = getSharedPreferences("player", 0).getFloat("speed", 1f);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CH, "Now playing", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false); ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        }
        session = new MediaSession(this, "Encore");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { resume(); }
            @Override public void onPause() { pause(); }
            @Override public void onStop() { pause(); }
            @Override public void onSkipToNext() { next(true); }
            @Override public void onSkipToPrevious() { prev(); }
            @Override public void onSeekTo(long p) { seekMs(p); }
            @Override public void onSkipToQueueItem(long id) { jump((int) id); }
            @Override public void onPlayFromMediaId(String id, Bundle extras) { playFromBrowse(id); }
        });
        session.setActive(true); setSessionToken(session.getSessionToken());
        try { registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)); } catch (Exception ignored) { }
        restoreQueue();
    }
    final BroadcastReceiver noisy = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { if (playing) pause(); } };

    @Override public int onStartCommand(Intent i, int flags, int startId) {
        startFg();
        if (i != null && i.getAction() != null) handle(i.getAction());
        return START_NOT_STICKY;
    }
    void handle(String a) {
        switch (a) {
            case "load": { String j = PENDING.poll(); if (j != null) load(j); break; }
            case "toggle": if (playing) pause(); else resume(); break;
            case "pause": pause(); break;
            case "resume": resume(); break;
            case "next": next(true); break;
            case "prev": prev(); break;
            case "stop": stop(); break;
        }
    }

    void load(String json) {
        try {
            JSONObject o = new JSONObject(json);
            if (o.has("seek")) { seekMs(o.getLong("seek")); return; }
            if (o.has("jump") && !o.has("queue")) { jump(o.getInt("jump")); return; }
            if (o.has("queue")) {
                JSONObject was = cur(); String wasKey = was == null ? "" : was.optString("key");
                queue = o.getJSONArray("queue"); qname = o.optString("name", ""); qver++;
                idx = Math.max(0, Math.min(o.optInt("start", 0), queue.length() - 1));
                saveQueue();
                // keep playing the same song when only the order changed (shuffle on/off, "play next", reorder)
                if (o.optBoolean("keep") && cur() != null && cur().optString("key").equals(wasKey) && mp != null) { dropNext(); prepareNext(); updateSession(); notifyNow(); emit(); return; }
                open(o.optLong("ms", 0), !o.optBoolean("paused"));
            }
        } catch (Exception e) { toPageErr(String.valueOf(e.getMessage())); }
    }
    void settings(String json) {
        try {
            JSONObject o = new JSONObject(json);
            if (o.has("speed")) { podSpeed = (float) Math.max(0.5, Math.min(3, o.getDouble("speed"))); getSharedPreferences("player", 0).edit().putFloat("speed", podSpeed).apply(); applySpeed(); }
            if (o.has("repeat")) { repeat = o.getString("repeat"); getSharedPreferences("player", 0).edit().putString("repeat", repeat).apply(); dropNext(); prepareNext(); }
            if (o.has("sleep")) { int m = o.getInt("sleep"); ui.removeCallbacks(sleeper); sleepEndOfSong = m < 0; sleepAt = 0;
                if (m > 0) { sleepAt = System.currentTimeMillis() + m * 60000L; ui.postDelayed(sleeper, m * 60000L); } dropNext(); prepareNext(); }
            emit();
        } catch (Exception ignored) { }
    }
    final Runnable sleeper = () -> { sleepAt = 0; fadeOutThenPause(); };

    JSONObject cur() { return idx >= 0 && idx < queue.length() ? queue.optJSONObject(idx) : null; }
    long pos() { try { return mp != null && prepared ? mp.getCurrentPosition() : 0; } catch (Exception e) { return 0; } }
    long dur() { try { return mp != null && prepared ? mp.getDuration() : (cur() == null ? 0 : cur().optLong("dur")); } catch (Exception e) { return 0; } }

    MediaPlayer make(String path) throws Exception {
        MediaPlayer m = new MediaPlayer();
        m.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
        m.setDataSource(path); m.prepare(); m.setVolume(vol, vol);
        return m;
    }
    /** Opens the current song (from ms), then plays if asked. A missing file skips ahead. */
    void open(long ms, boolean go) {
        release();
        JSONObject t = cur(); if (t == null) { stop(); return; }
        String path = t.optString("path");
        if (!new File(path).isFile()) { toPageErr("\u201c" + t.optString("title") + "\u201d is missing, skipping it"); if (idx + 1 < queue.length()) { idx++; open(0, go); } else stop(); return; }
        try {
            mp = make(path); prepared = true;
            mp.setOnCompletionListener(this::completed);
            mp.setOnErrorListener((x, w, e) -> { ui.post(() -> next(false)); return true; });
            if (ms > 0) mp.seekTo((int) ms);
            prepareNext();
        } catch (Exception e) { toPageErr("Couldn't play \u201c" + t.optString("title") + "\u201d"); release(); if (idx + 1 < queue.length()) { idx++; open(0, go); } return; }
        updateSession();
        if (go) resume(); else { notifyNow(); emit(); }
        saveQueue();
    }
    /** Gapless: the next song waits prepared and Android starts it the moment this one ends. */
    void prepareNext() {
        dropNext();
        if (mp == null || sleepEndOfSong) return;
        int n = nextIndex(false); if (n < 0 || n == idx) return;
        try { JSONObject t = queue.getJSONObject(n); if (!new File(t.optString("path")).isFile()) return;
            nextMp = make(t.optString("path")); mp.setNextMediaPlayer(nextMp); } catch (Exception e) { dropNext(); }
    }
    void dropNext() { if (nextMp != null) { try { if (mp != null) mp.setNextMediaPlayer(null); } catch (Exception ignored) { } try { nextMp.release(); } catch (Exception ignored) { } nextMp = null; } }
    int nextIndex(boolean user) {
        if (!user && "one".equals(repeat)) return idx;
        if (idx + 1 < queue.length()) return idx + 1;
        return "all".equals(repeat) || ("one".equals(repeat) && user) ? 0 : -1;
    }
    void completed(MediaPlayer done) {
        ui.post(() -> {
            countPlay();
            if (sleepEndOfSong) { sleepEndOfSong = false; pause(); seekMs(0); emit(); return; }
            if (nextMp != null) {   // Android already started it
                try { done.release(); } catch (Exception ignored) { }
                mp = nextMp; nextMp = null; idx = nextIndex(false); prepared = true;
                mp.setOnCompletionListener(this::completed);
                mp.setOnErrorListener((x, w, e) -> { ui.post(() -> next(false)); return true; });
                applySpeed(); prepareNext(); updateSession(); notifyNow(); emit(); saveQueue();
                return;
            }
            int n = nextIndex(false);
            if (n < 0) { idx = 0; open(0, false); toPage("window.EN&&EN.on({ev:'end'})"); pause(); return; }
            idx = n; open(0, true);
        });
    }
    void countPlay() {
        long k = qver * 10000 + idx; if (k == countedFor) return; countedFor = k;
        JSONObject t = cur(); if (t == null) return;
        try {
            SharedPreferences p = getSharedPreferences("player", 0);
            JSONObject pl = new JSONObject(p.getString("plays", "{}"));
            JSONObject e = pl.optJSONObject(t.optString("key")); if (e == null) e = new JSONObject();
            e.put("n", e.optInt("n") + 1).put("at", System.currentTimeMillis());
            pl.put(t.optString("key"), e); p.edit().putString("plays", pl.toString()).apply();
        } catch (Exception ignored) { }
    }
    final Runnable counter = () -> { if (playing && pos() > 30000) countPlay(); };   // a play counts after 30 s

    void resume() {
        if (queue.length() == 0) return;
        if (mp == null) { open(getSharedPreferences("player", 0).getLong("ms", 0), true); return; }
        if (!fg) startFg();
        if (!focus()) return;
        try { vol = 1f; mp.setVolume(1f, 1f); mp.start(); playing = true; applySpeed(); } catch (Exception e) { open(0, true); return; }
        if (!wl.isHeld()) wl.acquire(6 * 60 * 60 * 1000L);
        ui.removeCallbacks(ticker); ui.post(ticker);
        updateState(); notifyNow(); emit();
    }
    void applySpeed() {
        if (mp == null || Build.VERSION.SDK_INT < 23) return;
        JSONObject t = cur(); float sp = t != null && t.optBoolean("pod") ? podSpeed : 1f;
        try { boolean was = mp.isPlaying(); mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(sp)); if (!was && !playing) mp.pause(); } catch (Exception ignored) { }
    }
    void pause() {
        playing = false;
        try { if (mp != null && mp.isPlaying()) mp.pause(); } catch (Exception ignored) { }
        if (wl.isHeld()) wl.release();
        ui.removeCallbacks(ticker); saveQueue();
        updateState(); notifyNow(); emit();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_DETACH); else stopForeground(false); fg = false;
    }
    void stop() {
        pause(); release(); unfocus();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        fg = false; emit(); stopSelf();
    }
    void release() { ui.removeCallbacks(ticker); dropNext(); if (mp != null) { try { mp.release(); } catch (Exception ignored) { } mp = null; } prepared = false; }
    void next(boolean user) { int n = nextIndex(true); if (n < 0) { if (user) { idx = 0; open(0, false); } else pause(); return; } boolean go = playing || !user; idx = n; open(0, go || user); }
    void prev() { if (pos() > 3000 || idx == 0) { seekMs(0); return; } idx--; open(0, true); }
    void jump(int k) { if (k < 0 || k >= queue.length()) return; idx = k; open(0, true); }
    void seekMs(long p) { try { if (mp != null) mp.seekTo((int) Math.max(0, p)); } catch (Exception ignored) { } updateState(); emit(); }
    void fadeOutThenPause() {
        final long t0 = System.currentTimeMillis();
        ui.post(new Runnable() { @Override public void run() {
            float f = 1f - (System.currentTimeMillis() - t0) / 8000f;
            if (f <= 0 || mp == null) { pause(); vol = 1f; try { if (mp != null) mp.setVolume(1f, 1f); } catch (Exception ignored) { } return; }
            vol = f; try { mp.setVolume(f, f); } catch (Exception ignored) { } ui.postDelayed(this, 200); } });
    }
    final Runnable ticker = new Runnable() { @Override public void run() {
        if (!playing) return;
        if (pos() > 30000) countPlay();
        ui.postDelayed(this, 1000); } };

    // ---- saved queue (resume after the app or phone restarts; headphone ▶ with the app closed) ----
    void saveQueue() {
        try {
            File f = new File(getFilesDir(), "queue.json");
            try (java.io.FileOutputStream os = new java.io.FileOutputStream(f)) { os.write(new JSONObject().put("queue", queue).put("name", qname).toString().getBytes("UTF-8")); }
            getSharedPreferences("player", 0).edit().putInt("idx", idx).putLong("ms", pos()).apply();
        } catch (Exception ignored) { }
    }
    void restoreQueue() {
        try {
            JSONObject o = new JSONObject(MusicStore.read(new File(getFilesDir(), "queue.json")));
            queue = o.getJSONArray("queue"); qname = o.optString("name"); idx = Math.min(getSharedPreferences("player", 0).getInt("idx", 0), Math.max(0, queue.length() - 1));
        } catch (Exception ignored) { }
    }

    // ---- session, notification, lock screen ----
    Bitmap artOf(JSONObject t) {
        String c = t == null ? "" : t.optString("cover");
        if (c.equals(artFor)) return art;
        artFor = c; art = null;
        if (!c.isEmpty()) try { BitmapFactory.Options op = new BitmapFactory.Options(); op.inJustDecodeBounds = true; BitmapFactory.decodeFile(c, op);
            op.inSampleSize = Math.max(1, Math.min(op.outWidth, op.outHeight) / 512); op.inJustDecodeBounds = false; art = BitmapFactory.decodeFile(c, op); } catch (Exception ignored) { }
        return art;
    }
    void updateSession() {
        JSONObject t = cur(); if (t == null) return;
        MediaMetadata.Builder b = new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, t.optString("title")).putString(MediaMetadata.METADATA_KEY_ARTIST, t.optString("artist"))
            .putString(MediaMetadata.METADATA_KEY_ALBUM, t.optString("album")).putLong(MediaMetadata.METADATA_KEY_DURATION, dur());
        Bitmap a = artOf(t); if (a != null) b.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, a);
        session.setMetadata(b.build());
        try { List<MediaSession.QueueItem> q = new ArrayList<>(); int from = Math.max(0, idx - 2);
            for (int k = from; k < Math.min(queue.length(), from + 60); k++) { JSONObject x = queue.getJSONObject(k);
                q.add(new MediaSession.QueueItem(new MediaDescription.Builder().setMediaId(x.optString("key")).setTitle(x.optString("title")).setSubtitle(x.optString("artist")).build(), k)); }
            session.setQueue(q); session.setQueueTitle(qname); } catch (Exception ignored) { }
        updateState();
    }
    void updateState() {
        try {
            session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT
                    | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_STOP | PlaybackState.ACTION_SKIP_TO_QUEUE_ITEM | PlaybackState.ACTION_PLAY_FROM_MEDIA_ID)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, pos(), playing ? 1f : 0f)
                .setActiveQueueItemId(idx).build());
        } catch (Exception ignored) { }
    }
    PendingIntent act(String a, int rq) {
        Intent i = new Intent(this, MusicService.class).setAction(a);
        int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        return Build.VERSION.SDK_INT >= 26 ? PendingIntent.getForegroundService(this, rq, i, fl) : PendingIntent.getService(this, rq, i, fl);
    }
    Notification build() {
        JSONObject t = cur();
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_media_play).setContentTitle(t == null ? "Encore" : t.optString("title"))
         .setContentText(t == null ? "" : t.optString("artist") + (t.optString("album").isEmpty() ? "" : " \u00b7 " + t.optString("album")))
         .setContentIntent(pi).setOngoing(playing).setShowWhen(false).setVisibility(Notification.VISIBILITY_PUBLIC)
         .setDeleteIntent(act("stop", 9))
         .addAction(new Notification.Action.Builder(null, "Previous", act("prev", 2)).build())
         .addAction(new Notification.Action.Builder(null, playing ? "Pause" : "Play", act("toggle", 3)).build())
         .addAction(new Notification.Action.Builder(null, "Next", act("next", 4)).build())
         .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        Bitmap a = artOf(t); if (a != null) b.setLargeIcon(a);
        return b.build();
    }
    void startFg() {
        try { if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE, build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); else startForeground(NOTE, build()); fg = true; } catch (Exception ignored) { }
    }
    void notifyNow() { try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(NOTE, build()); } catch (Exception ignored) { } }

    // ---- audio focus ----
    boolean resumeAfterFocus = false;
    final AudioManager.OnAudioFocusChangeListener afl = ch -> ui.post(() -> {
        if (ch == AudioManager.AUDIOFOCUS_LOSS) { if (playing) pause(); }
        else if (ch == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) { if (playing) { pause(); resumeAfterFocus = true; } }
        else if (ch == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) { try { if (mp != null) mp.setVolume(0.25f, 0.25f); } catch (Exception ignored) { } }
        else if (ch == AudioManager.AUDIOFOCUS_GAIN) { try { if (mp != null) mp.setVolume(vol, vol); } catch (Exception ignored) { } if (resumeAfterFocus) { resumeAfterFocus = false; resume(); } }
    });
    boolean focus() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                if (afr == null) afr = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                    .setOnAudioFocusChangeListener(afl).setWillPauseWhenDucked(false).build();
                return am.requestAudioFocus(afr) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
            return am.requestAudioFocus(afl, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        } catch (Exception e) { return true; }
    }
    void unfocus() { try { if (Build.VERSION.SDK_INT >= 26 && afr != null) am.abandonAudioFocusRequest(afr); else am.abandonAudioFocus(afl); } catch (Exception ignored) { } }

    // ---- to the page ----
    void emit() { toPage("window.EN&&EN.on({ev:'state'})"); }
    void toPageErr(String m) { toPage("window.EN&&EN.on({ev:'error',msg:" + JSONObject.quote(m) + "})"); }
    static void toPage(String js) { MainActivity.toPage(js); }

    // ---- 🚗 Android Auto: Albums → songs, plus "Continue" (the saved queue) ----
    static final java.util.Set<String> AUTO_OK = new java.util.HashSet<>(java.util.Arrays.asList(
        "com.google.android.projection.gearhead", "com.google.android.wearable.app", "com.android.systemui",
        "com.google.android.googlequicksearchbox", "com.google.android.carassistant", "com.android.bluetooth"));
    @Override public BrowserRoot onGetRoot(String pkg, int uid, Bundle hints) {
        if (pkg.equals(getPackageName()) || AUTO_OK.contains(pkg) || uid == android.os.Process.SYSTEM_UID) return new BrowserRoot("root", null);
        return null;
    }
    @Override public void onLoadChildren(String parent, Result<List<MediaBrowser.MediaItem>> result) {
        List<MediaBrowser.MediaItem> out = new ArrayList<>();
        try {
            JSONArray al = new JSONArray(MusicStore.list(this));
            if (parent.equals("root")) {
                if (queue.length() > 0) out.add(new MediaBrowser.MediaItem(new MediaDescription.Builder().setMediaId("continue").setTitle("Continue").setSubtitle(qname).build(), MediaBrowser.MediaItem.FLAG_PLAYABLE));
                for (int k = 0; k < al.length(); k++) { JSONObject a = al.getJSONObject(k);
                    MediaDescription.Builder d = new MediaDescription.Builder().setMediaId("al:" + a.optString("id")).setTitle(a.optString("title")).setSubtitle(a.optString("artist"));
                    if (a.has("cover")) try { BitmapFactory.Options op = new BitmapFactory.Options(); op.inSampleSize = 4; d.setIconBitmap(BitmapFactory.decodeFile(a.optString("path") + a.optString("cover"), op)); } catch (Exception ignored) { }
                    out.add(new MediaBrowser.MediaItem(d.build(), MediaBrowser.MediaItem.FLAG_BROWSABLE)); }
            } else if (parent.startsWith("al:")) {
                for (int k = 0; k < al.length(); k++) { JSONObject a = al.getJSONObject(k); if (!parent.equals("al:" + a.optString("id"))) continue;
                    JSONArray t = a.getJSONArray("tracks");
                    for (int j = 0; j < t.length(); j++) out.add(new MediaBrowser.MediaItem(new MediaDescription.Builder().setMediaId("tr:" + a.optString("id") + ":" + j)
                        .setTitle(t.getJSONObject(j).optString("title")).setSubtitle(a.optString("artist")).build(), MediaBrowser.MediaItem.FLAG_PLAYABLE)); }
            }
        } catch (Exception ignored) { }
        result.sendResult(out);
    }
    void playFromBrowse(String id) {
        try {
            if (id.equals("continue")) { resume(); return; }
            if (!id.startsWith("tr:")) return;
            String[] p = id.split(":"); JSONArray al = new JSONArray(MusicStore.list(this));
            for (int k = 0; k < al.length(); k++) { JSONObject a = al.getJSONObject(k); if (!a.optString("id").equals(p[1])) continue;
                JSONArray t = a.getJSONArray("tracks"), q = new JSONArray();
                for (int j = 0; j < t.length(); j++) { JSONObject s = t.getJSONObject(j);
                    q.put(new JSONObject().put("key", a.optString("id") + "/" + s.optString("file")).put("path", a.optString("path") + s.optString("file")).put("title", s.optString("title"))
                        .put("artist", s.optString("artist", a.optString("artist"))).put("album", a.optString("title")).put("cover", a.has("cover") ? a.optString("path") + a.optString("cover") : "").put("dur", s.optLong("dur"))); }
                queue = q; qname = a.optString("title"); qver++; idx = Integer.parseInt(p[2]); open(0, true); }
        } catch (Exception ignored) { }
    }

    @Override public void onDestroy() {
        saveQueue(); release(); unfocus();
        try { unregisterReceiver(noisy); } catch (Exception ignored) { }
        try { session.release(); } catch (Exception ignored) { }
        if (me == this) me = null; super.onDestroy();
    }
}
