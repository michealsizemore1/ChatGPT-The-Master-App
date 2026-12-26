package com.sizemore.encore;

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
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Plays music on the watch (Dec 26 2026, owner: "create the Encore app for the Samsung watch like you did for the
 * Bookshelf"). The queue is a list of {album, track}: one album in order, or every song on the watch shuffled.
 * 🔀 shuffle, 🔁 repeat off/all/one, earbud buttons through a MediaSession (play/pause, next/previous), a media
 * notification (Wear OS shows it as the now-playing controls), pauses when the earbuds disconnect, sleep timer
 * (minutes or end of the song). Podcasts (album kind "podcast") resume where you left off and can play faster.
 */
public class PlayerService extends Service {
    private static PlayerService inst;
    static String albumId() { return inst != null && inst.cur() != null ? inst.cur()[0] : null; }

    private MediaPlayer mp;
    private MediaSession ses;
    private AudioManager am;
    private AudioFocusRequest focus;
    private final List<String[]> queue = new ArrayList<>(), orig = new ArrayList<>();   // [albumId, trackIndex]
    private int idx;
    private String name = "";
    private boolean prepared, playing, wantPlay, shuffle;
    private int repeat;              // 0 off, 1 all, 2 one
    private long sleepAt; private boolean sleepEos;
    private float speed = 1f;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final BroadcastReceiver noisy = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { pause(); } };

    static void cmd(Context c, String action, String arg) {
        Intent i = new Intent(c, PlayerService.class).setAction(action);
        if (arg != null) i.putExtra("arg", arg);
        if ("stop".equals(action) && inst == null) return;
        if ("album".equals(action) || "all".equals(action) || "toggle".equals(action) || "play".equals(action)) {
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } else if (inst != null) c.startService(i);
    }

    /** {aid, t, title, artist, album, ms, dur, playing, shuffle, repeat, speed, pod, sleep, name, n, i} */
    static JSONObject state() {
        JSONObject o = new JSONObject();
        PlayerService s = inst;
        try {
            if (s == null || s.cur() == null) return o.put("aid", JSONObject.NULL).put("shuffle", s != null && s.shuffle).put("repeat", s != null ? s.repeat : 0);
            String[] c = s.cur(); JSONObject tr = s.track(c);
            o.put("aid", c[0]).put("t", Integer.parseInt(c[1])).put("title", tr != null ? tr.optString("title") : "").put("artist", s.albumOf(c[0]).optString("artist"))
             .put("album", s.albumOf(c[0]).optString("title")).put("playing", s.playing).put("shuffle", s.shuffle).put("repeat", s.repeat).put("speed", s.speed)
             .put("pod", s.isPod(c[0])).put("name", s.name).put("n", s.queue.size()).put("i", s.idx)
             .put("ms", s.prepared ? s.mp.getCurrentPosition() : 0).put("dur", s.prepared ? s.mp.getDuration() : (tr != null ? tr.optLong("ms") : 0))
             .put("sleep", s.sleepEos ? -1 : s.sleepAt > 0 ? Math.max(1, s.sleepAt - System.currentTimeMillis()) : 0);
        } catch (Exception ignored) { }
        return o;
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        inst = this;
        am = (AudioManager) getSystemService(AUDIO_SERVICE);
        android.content.SharedPreferences sp = getSharedPreferences("set", 0);
        speed = sp.getFloat("speed", 1f); shuffle = sp.getBoolean("shuffle", false); repeat = sp.getInt("repeat", 0);
        ses = new MediaSession(this, "Encore");
        ses.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { play(); }
            @Override public void onPause() { pause(); }
            @Override public void onStop() { stopAll(); }
            @Override public void onSkipToNext() { next(true); }
            @Override public void onSkipToPrevious() { prev(); }
            @Override public void onSeekTo(long pos) { seek(pos); }
            @Override public void onFastForward() { skip(30000); }
            @Override public void onRewind() { skip(-15000); }
        });
        ses.setActive(true);
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel("play", "Playing", NotificationManager.IMPORTANCE_LOW));
        registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
        h.post(tick);
    }

    @Override
    public int onStartCommand(Intent i, int flags, int startId) {
        String a = i != null && i.getAction() != null ? i.getAction() : "";
        String arg = i != null ? i.getStringExtra("arg") : null;
        foreground();
        switch (a) {
            case "album": playAlbum(arg, -1); break;                       // arg = id or id:track
            case "all": playAll(); break;
            case "play": if (cur() == null && arg != null) playAlbum(arg, -1); else play(); break;
            case "toggle": if (cur() == null && arg != null) playAlbum(arg, -1); else if (playing) pause(); else play(); break;
            case "pause": pause(); break;
            case "next": next(true); break;
            case "prev": prev(); break;
            case "fwd": skip(30000); break;
            case "back": skip(-15000); break;
            case "shuffle": setShuffle(!shuffle); break;
            case "repeat": repeat = (repeat + 1) % 3; getSharedPreferences("set", 0).edit().putInt("repeat", repeat).apply(); update(); break;
            case "speed": try { setSpeed(Float.parseFloat(arg)); } catch (Exception ignored) { } break;
            case "sleep": setSleep(arg); break;
            case "stop": stopAll(); break;
        }
        return START_NOT_STICKY;
    }

    private String[] cur() { return idx >= 0 && idx < queue.size() ? queue.get(idx) : null; }
    private final java.util.Map<String, JSONObject> albums = new java.util.HashMap<>();
    private JSONObject albumOf(String id) { JSONObject a = albums.get(id); if (a == null) { a = Store.album(this, id); if (a == null) a = new JSONObject(); albums.put(id, a); } return a; }
    private JSONObject track(String[] c) { JSONArray t = albumOf(c[0]).optJSONArray("tracks"); return t != null ? t.optJSONObject(Integer.parseInt(c[1])) : null; }
    private boolean isPod(String id) { return "podcast".equals(albumOf(id).optString("kind")); }

    /** One album (or podcast) in order; "id:track" starts at that track. A podcast picks up at its saved episode and spot. */
    private void playAlbum(String arg, int ignored) {
        if (arg == null) return;
        String id = arg, at = null; int k = arg.indexOf(':'); if (k > 0) { id = arg.substring(0, k); at = arg.substring(k + 1); }
        albums.remove(id); JSONObject a = albumOf(id); JSONArray t = a.optJSONArray("tracks");
        if (t == null || t.length() == 0) return;
        save(); release(); queue.clear(); orig.clear(); name = a.optString("title");
        for (int i = 0; i < t.length(); i++) orig.add(new String[]{id, String.valueOf(i)});
        int start = 0; long ms = 0;
        if (at != null) try { start = Integer.parseInt(at); } catch (Exception ignored) { }
        else if (isPod(id)) { JSONObject p = Store.pos(this, id); start = Math.max(0, Math.min(p.optInt("t", 0), t.length() - 1)); ms = p.optLong("ms", 0); }
        queue.addAll(orig);
        boolean sh = shuffle && !isPod(id) && at == null;
        if (sh) { Collections.shuffle(queue); }
        else if (shuffle && !isPod(id)) { String[] first = queue.remove(start); Collections.shuffle(queue); queue.add(0, first); start = 0; }
        idx = sh ? 0 : start;
        load(ms, true);
    }

    /** Every song on the watch (podcasts left out), shuffled. */
    private void playAll() {
        save(); release(); queue.clear(); orig.clear(); albums.clear(); name = "All songs";
        JSONArray as = Store.albums(this);
        for (int i = 0; i < as.length(); i++) { JSONObject a = as.optJSONObject(i); if ("podcast".equals(a.optString("kind"))) continue; JSONArray t = a.optJSONArray("tracks");
            if (t != null) for (int k = 0; k < t.length(); k++) orig.add(new String[]{a.optString("id"), String.valueOf(k)}); }
        if (orig.isEmpty()) return;
        queue.addAll(orig); Collections.shuffle(queue); idx = 0;
        if (!shuffle) setShuffle(true);
        load(0, true);
    }

    private void setShuffle(boolean on) {
        shuffle = on; getSharedPreferences("set", 0).edit().putBoolean("shuffle", on).apply();
        String[] c = cur();
        if (c != null && !orig.isEmpty() && !isPod(c[0])) {
            queue.clear(); queue.addAll(orig);
            if (on) { int k = indexIn(queue, c); if (k >= 0) queue.remove(k); Collections.shuffle(queue); queue.add(0, c); idx = 0; }
            else idx = Math.max(0, indexIn(queue, c));
        }
        update();
    }
    private static int indexIn(List<String[]> q, String[] c) { for (int i = 0; i < q.size(); i++) if (q.get(i)[0].equals(c[0]) && q.get(i)[1].equals(c[1])) return i; return -1; }

    private void load(long ms, boolean autoplay) {
        release();
        String[] c = cur(); if (c == null) { playing = false; update(); return; }
        JSONObject tr = track(c); if (tr == null) { next(false); return; }
        prepared = false; wantPlay = autoplay;
        File f = new File(Store.dir(this, c[0]), tr.optString("file"));
        boolean pod = isPod(c[0]);
        mp = new MediaPlayer();
        mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(pod ? AudioAttributes.CONTENT_TYPE_SPEECH : AudioAttributes.CONTENT_TYPE_MUSIC).build());
        mp.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
        mp.setOnPreparedListener(m -> { prepared = true; if (ms > 0 && ms < m.getDuration() - 1500) m.seekTo((int) ms); applySpeed(); if (wantPlay) play(); else update(); });
        mp.setOnCompletionListener(m -> {
            String[] cc = cur();
            if (cc != null && isPod(cc[0])) Store.savePos(this, cc[0], Math.min(Integer.parseInt(cc[1]) + 1, albumOf(cc[0]).optJSONArray("tracks").length() - 1), 0);
            if (sleepEos) { sleepEos = false; playing = false; next(false); pause(); return; }
            if (repeat == 2) { load(0, true); return; }
            next(false);
        });
        mp.setOnErrorListener((m, w, e) -> { playing = false; prepared = false; update(); return true; });
        try { mp.setDataSource(f.getPath()); mp.prepareAsync(); } catch (Exception e) { playing = false; update(); }
        metadata();
    }

    private void release() { if (mp != null) { try { mp.release(); } catch (Exception ignored) { } mp = null; } prepared = false; }

    private boolean takeFocus() {
        if (Build.VERSION.SDK_INT < 26) return true;
        if (focus == null) focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                .setOnAudioFocusChangeListener(ch -> { if (ch == AudioManager.AUDIOFOCUS_LOSS || ch == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) pause(); }).build();
        return am.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }

    private void play() {
        if (cur() == null) return;
        if (!prepared) { wantPlay = true; return; }
        if (!takeFocus()) return;
        try { mp.start(); applySpeed(); playing = true; } catch (Exception ignored) { }
        update();
    }

    private void pause() {
        wantPlay = false;
        if (prepared && playing) try { mp.pause(); } catch (Exception ignored) { }
        playing = false; save(); update();
    }

    /** user = a skip button (repeat-one doesn't hold it); at the end of the queue: repeat all starts over, else stop. */
    private void next(boolean user) {
        if (queue.isEmpty()) return;
        if (idx + 1 < queue.size()) { idx++; load(0, playing || wantPlay || !user); return; }
        if (repeat == 1) { if (shuffle) { String[] last = cur(); Collections.shuffle(queue); if (queue.size() > 1 && queue.get(0) == last) Collections.swap(queue, 0, 1); } idx = 0; load(0, true); return; }
        if (!user) { playing = false; if (prepared) try { mp.seekTo(0); } catch (Exception ignored) { } update(); }
    }

    private void prev() {
        if (prepared && mp.getCurrentPosition() > 4000) { seek(0); return; }
        if (idx > 0) { idx--; load(0, playing || wantPlay); } else seek(0);
    }

    private void skip(long d) { if (prepared) seek(Math.max(0, Math.min(mp.getCurrentPosition() + d, mp.getDuration() - 500))); }
    private void seek(long t) { if (prepared) { mp.seekTo((int) t); save(); update(); } }

    private void setSpeed(float s) { speed = Math.max(0.5f, Math.min(2f, s)); getSharedPreferences("set", 0).edit().putFloat("speed", speed).apply(); applySpeed(); update(); }
    /** Speed only for podcasts; music always plays at 1×. */
    private void applySpeed() {
        if (!prepared || Build.VERSION.SDK_INT < 23) return;
        String[] c = cur(); float s = c != null && isPod(c[0]) ? speed : 1f;
        try { boolean was = mp.isPlaying(); mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(s)); if (!was) mp.pause(); } catch (Exception ignored) { }
    }

    private void setSleep(String arg) {
        sleepEos = "eos".equals(arg); sleepAt = 0;
        if (!sleepEos) try { int m = Integer.parseInt(arg); if (m > 0) sleepAt = System.currentTimeMillis() + m * 60_000L; } catch (Exception ignored) { }
        update();
    }

    private void save() { String[] c = cur(); if (c != null && prepared && isPod(c[0])) Store.savePos(this, c[0], Integer.parseInt(c[1]), mp.getCurrentPosition()); else if (c != null) Store.savePos(this, c[0], Integer.parseInt(c[1]), 0); }

    private void stopAll() {
        save(); release(); playing = false;
        if (focus != null && Build.VERSION.SDK_INT >= 26) am.abandonAudioFocusRequest(focus);
        queue.clear(); orig.clear();
        stopForeground(true); stopSelf();
    }

    private int saveTick;
    private final Runnable tick = new Runnable() { @Override public void run() {
        if (playing) { if (++saveTick % 10 == 0) save(); if (sleepAt > 0 && System.currentTimeMillis() >= sleepAt) { sleepAt = 0; pause(); } }
        h.postDelayed(this, 500);
    } };

    private void metadata() {
        String[] c = cur(); if (c == null) return;
        JSONObject tr = track(c), a = albumOf(c[0]);
        MediaMetadata.Builder b = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, tr != null ? tr.optString("title") : a.optString("title"))
                .putString(MediaMetadata.METADATA_KEY_ARTIST, a.optString("artist"))
                .putString(MediaMetadata.METADATA_KEY_ALBUM, a.optString("title"))
                .putLong(MediaMetadata.METADATA_KEY_DURATION, tr != null ? tr.optLong("ms") : 0);
        Bitmap cv = cover(c[0]); if (cv != null) b.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, cv);
        ses.setMetadata(b.build());
    }

    private Bitmap coverBm; private String coverOf;
    Bitmap cover(String id) {
        if (id == null) return null;
        if (id.equals(coverOf)) return coverBm;
        coverOf = id; coverBm = null;
        String cp = albumOf(id).optString("cover");
        if (!cp.isEmpty()) try { coverBm = BitmapFactory.decodeFile(new File(Store.dir(this, id), cp).getPath()); } catch (Exception ignored) { }
        return coverBm;
    }

    private void update() {
        long pos = prepared ? mp.getCurrentPosition() : 0;
        ses.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT
                        | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_STOP | PlaybackState.ACTION_FAST_FORWARD | PlaybackState.ACTION_REWIND)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, pos, playing ? 1f : 0f).build());
        metadata();
        foreground();
    }

    private PendingIntent act(String a, int code) {
        return PendingIntent.getService(this, code, new Intent(this, PlayerService.class).setAction(a), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private void foreground() {
        String[] c = cur(); JSONObject tr = c != null ? track(c) : null;
        Intent open = new Intent(this, PlayerActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Notification.Builder nb = (Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "play") : new Notification.Builder(this))
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(tr != null ? tr.optString("title") : "Encore")
                .setContentText(c != null ? albumOf(c[0]).optString("artist") : "")
                .setContentIntent(PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .setOngoing(playing).setShowWhen(false).setVisibility(Notification.VISIBILITY_PUBLIC)
                .addAction(new Notification.Action.Builder(null, "Previous", act("prev", 2)).build())
                .addAction(new Notification.Action.Builder(null, playing ? "Pause" : "Play", act("toggle", 3)).build())
                .addAction(new Notification.Action.Builder(null, "Next", act("next", 4)).build())
                .setStyle(new Notification.MediaStyle().setMediaSession(ses.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        Bitmap cv = c != null ? cover(c[0]) : null; if (cv != null) nb.setLargeIcon(cv);
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(7, nb.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(7, nb.build());
        } catch (Exception ignored) { }
    }

    @Override
    public void onDestroy() {
        save(); release(); h.removeCallbacksAndMessages(null);
        try { unregisterReceiver(noisy); } catch (Exception ignored) { }
        ses.release(); inst = null;
        super.onDestroy();
    }
}
