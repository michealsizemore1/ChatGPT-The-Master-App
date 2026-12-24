package com.sizemore.bookshelf;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.service.media.MediaBrowserService;
import android.media.browse.MediaBrowser;
import android.media.MediaDescription;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Bundle;
import java.util.List;
import java.util.ArrayList;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.content.BroadcastReceiver;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Locale;

/**
 * 🎧 Reads a book aloud as a foreground "media playback" service (screen off, other apps, notification controls,
 * pauses for calls, sleep timer). Two ways: the book's recorded narration (chapter MP3s, `files`, with the start time
 * of every paragraph, `times`, and which file each paragraph is in, `fidx`) or the phone's text-to-speech, one
 * paragraph at a time, reporting the word being spoken (onRangeStart) so the page can highlight it.
 * The page sends the paragraphs (play) and gets progress back through MainActivity.toPage → window.BKA.on.
 * (Started from Chronicle's player, Dec 15 2026.)
 */
public class AudioService extends MediaBrowserService {
    static final String CH = "bookshelf_audio";
    static final int NOTE = 7401;
    static AudioService me;

    final Handler ui = new Handler(Looper.getMainLooper());
    TextToSpeech tts; boolean ready = false;
    String[] ids = new String[0], texts = new String[0];
    String title = "", sub = "", lang = "en-US", voiceName = "";
    float rate = 1f, pitch = 1f;
    int idx = 0; boolean playing = false, wantPlay = false; long sleepAt = 0; int gapMs = 100;
    int queuedTo = -1;   // last verse already handed to the speech engine (queued ahead so there's no wait between verses)
    long gen = 0;        // bumps on every restart, so callbacks from a stopped queue are ignored
    PowerManager.WakeLock wl; AudioManager am; AudioFocusRequest afr;
    final Runnable sleeper = () -> { emit("sleep", null); pause(); sleepAt = 0; shakeUntil = System.currentTimeMillis() + 60000; ui.postDelayed(this::shakeCheckStop, 61000); };
    // 🎙️ Recorded mode (Dec 12 2026): Michael's recording of the day (VoiceFiles) played with MediaPlayer; times[k] = start
    // of line k in ms, so verse skipping, follow-along and the notification work the same as with the phone's voice.
    boolean rec = false; String file = ""; long[] times = new long[0]; MediaPlayer mp;
    String[] files = new String[0]; int[] fidx = new int[0]; int curFile = -1;
    int wordAt = -1;   // phone voice: character offset of the word being spoken in the current paragraph
    final Runnable ticker = new Runnable() { @Override public void run() {
        if (!rec || mp == null || !playing) return;
        if (System.currentTimeMillis() < seekGuard) { ui.postDelayed(this, 250); return; }   // a seek is still landing
        try { long p = mp.getCurrentPosition() + 60; int k = idx;
            while (k + 1 < times.length && fidx[k + 1] == curFile && times[k + 1] <= p) k++;
            while (k > 0 && fidx[k - 1] == curFile && times[k] > p) k--;
            if (k != idx) { idx = k; notifyNow(); emit("pos", null); }
        } catch (Exception ignored) { }
        ui.postDelayed(this, 250); } };

    // ---- called by the page (through MainActivity.Bridge) ----
    static final java.util.concurrent.ConcurrentLinkedQueue<String> PENDING = new java.util.concurrent.ConcurrentLinkedQueue<>();
    static void play(Context c, String json) {
        // Dec 21 2026 (owner: ▶ closed the app on Nothing Covered): the whole book's text went inside the Intent, and a
        // three-book omnibus (~320k characters) is over Android's ~1 MB limit for one Intent, so starting the service
        // crashed. The JSON now waits in this queue and the Intent only says "load the next one".
        PENDING.add(json);
        Intent i = new Intent(c, AudioService.class).setAction("load");
        try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i); }
        catch (Exception e) { PENDING.poll(); MainActivity.toPage("window.BKA&&BKA.on({\"ev\":\"error\",\"msg\":\"Couldn't start the player.\"})"); }
    }
    static void cmd(Context c, String action) {
        final AudioService s = me; if (s == null) return;
        s.ui.post(() -> s.handle(action, null));
    }
    static String state() {
        try {
            JSONObject o = new JSONObject();
            AudioService s = me;
            if (s == null) return o.put("active", false).toString();
            o.put("active", true).put("playing", s.playing || s.wantPlay).put("idx", s.idx).put("n", s.ids.length)
             .put("id", s.idx < s.ids.length ? s.ids[s.idx] : "").put("title", s.title).put("rate", s.rate)
             .put("rec", s.rec).put("word", s.wordAt).put("file", s.curFile)
             .put("ms", s.rec && s.mp != null ? safePos(s.mp) : -1).put("dur", s.rec && s.mp != null ? safeDur(s.mp) : -1).put("sleepLeft", s.sleepAt > 0 ? Math.max(0, s.sleepAt - System.currentTimeMillis()) : 0);
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }
    static long safeDur(MediaPlayer m) { try { return m.getDuration(); } catch (Exception e) { return -1; } }
    static long safePos(MediaPlayer m) { try { return m.getCurrentPosition(); } catch (Exception e) { return -1; } }
    static String voices(Context c) {
        AudioService s = me; JSONArray a = new JSONArray();
        try { if (s != null && s.ready && s.tts.getVoices() != null) for (Voice v : s.tts.getVoices()) {
            Locale l = v.getLocale(); if (l == null || !"en".equals(l.getLanguage())) continue;
            a.put(new JSONObject().put("name", v.getName()).put("lang", l.toLanguageTag()).put("net", v.isNetworkConnectionRequired()).put("q", v.getQuality()));
        } } catch (Exception ignored) { }
        return a.toString();
    }

    @Override public void onCreate() {
        super.onCreate(); me = this;
        am = (AudioManager) getSystemService(AUDIO_SERVICE);
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bookshelf:audio"); wl.setReferenceCounted(false);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CH, "Listening", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shows while Bookshelf reads aloud"); ch.setShowBadge(false);
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        }
        // 🎧 Bluetooth headphone / car buttons (Dec 23 2026, owner: "I can listen but can't pause"): a MediaSession
        // receives play/pause/next/previous from headsets; next/previous jump 15 s like the notification.
        try {
            session = new MediaSession(this, "Bookshelf");
            session.setCallback(new MediaSession.Callback() {
                @Override public void onPlay() { resume(); }
                @Override public void onPause() { pause(); }
                @Override public void onStop() { pause(); }
                @Override public void onSkipToNext() { nextChapter(); }
                @Override public void onSkipToPrevious() { prevChapter(); }
                @Override public void onPlayFromMediaId(String mediaId, Bundle extras) { if (mediaId.equals(bookId) && ids.length > 0) resume(); else loadSaved(mediaId); }
                @Override public void onFastForward() { jump(15000); }
                @Override public void onRewind() { jump(-15000); }
            });
            session.setActive(true);
            setSessionToken(session.getSessionToken());
            setSession();
        } catch (Exception ignored) { session = null; }
        // Headphones unplugged / Bluetooth disconnected → pause, so the book doesn't start playing out loud.
        try { registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)); } catch (Exception ignored) { }
        tts = new TextToSpeech(getApplicationContext(), st -> ui.post(() -> {
            ready = st == TextToSpeech.SUCCESS;
            if (!ready) { if (!rec) { emit("error", "Text-to-speech isn't available on this phone"); stop(); } return; }
            applyVoice();
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String u) { ui.post(() -> started(u)); }
                @Override public void onDone(String u) { ui.post(() -> done(u)); }
                @Override public void onError(String u) { ui.post(() -> done(u)); }
                @Override public void onStop(String u, boolean interrupted) { }
                @Override public void onRangeStart(String u, int start, int end, int frame) { ui.post(() -> {
                    int k = verseOf(u); if (k < 0 || k != idx) return; wordAt = start; emit("word", null); }); }
            });
            if (wantPlay && !rec) speakCurrent();
        }));
    }

    void applyVoice() {
        if (!ready) return;
        try {
            Locale loc = Locale.forLanguageTag(lang);
            tts.setLanguage(loc);
            if (voiceName != null && !voiceName.isEmpty() && tts.getVoices() != null)
                for (Voice v : tts.getVoices()) if (v.getName().equals(voiceName)) { tts.setVoice(v); break; }
            tts.setSpeechRate(rate); tts.setPitch(pitch);
        } catch (Exception ignored) { }
    }

    @Override public int onStartCommand(Intent i, int flags, int startId) {
        startFg();
        if (i != null) handle(i.getAction(), i);
        return START_NOT_STICKY;
    }

    void handle(String a, Intent i) {
        if (a == null) return;
        switch (a) {
            case "load": { String j = PENDING.poll(); if (j != null) load(j); break; }
            case "pause": pause(); break;
            case "resume": resume(); break;
            case "toggle": if (playing || wantPlay) pause(); else resume(); break;
            case "next": seek(idx + 1); break;
            case "prev": seek(Math.max(0, idx - 1)); break;
            case "nextch": nextChapter(); break;
            case "prevch": prevChapter(); break;
            case "stop": stop(); break;
            case "back15": jump(-15000); break;
            case "fwd15": jump(15000); break;
        }
    }

    void load(String json) {
        try {
            JSONObject o = new JSONObject(json);
            if (o.has("sub") && !o.has("items")) { sub = o.optString("sub", sub); notifyNow(); if (o.length() == 1) return; }
            if (o.has("seekMs")) { if (rec && mp != null) { try { mp.seekTo((int) Math.max(0, o.getLong("seekMs"))); seekGuard = 0; ui.removeCallbacks(ticker); ui.post(ticker); } catch (Exception ignored) { } } return; }
            if (o.has("seek")) { seekExtra = Math.max(0, o.optLong("ms", 0)); seek(o.getInt("seek")); seekExtra = 0; return; }
            if (o.has("rate")) { rate = (float) o.getDouble("rate"); }
            if (o.has("voice")) voiceName = o.optString("voice", "");
            if (o.has("sleep")) { setSleep(o.getInt("sleep")); if (!o.has("items")) { applyVoice(); return; } }
            if (!o.has("items")) { applyVoice(); if (rec) { if (playing) speed(); } else if (playing) { tts.stop(); speakCurrent(); } return; }
            String bid = o.optString("book", "");
            if (!bid.isEmpty()) { bookId = bid; savePlaylist(bid, json); }
            JSONArray it = o.getJSONArray("items");
            ids = new String[it.length()]; texts = new String[it.length()];
            for (int k = 0; k < it.length(); k++) { JSONArray p = it.getJSONArray(k); ids[k] = p.getString(0); texts[k] = p.getString(1); }
            title = o.optString("title", "Bookshelf"); sub = o.optString("sub", "");
            gapMs = o.optInt("gap", 100);
            idx = Math.max(0, Math.min(o.optInt("start", 0), ids.length - 1));
            // Recorded? Only when the timing list matches the lines one for one and the file is here.
            recRelease(); try { tts.stop(); } catch (Exception ignored) { }
            JSONArray fl = o.optJSONArray("files"), fi = o.optJSONArray("fidx"), tm = o.optJSONArray("times");
            recBook = fl != null;
            rec = fl != null && fi != null && tm != null && fi.length() == ids.length && tm.length() == ids.length;
            // Dec 20 2026 (owner: the phone voice must never read a recorded book): a recorded book with a missing file
            // or a bad timing list stops with a message instead of falling back to the phone's voice.
            if (fl != null && !rec) { emit("error", "This recording's timing doesn't match the book. Re-add the book."); stopQuiet(); return; }
            files = new String[rec ? fl.length() : 0]; int missing = 0;
            for (int k = 0; k < files.length; k++) { files[k] = fl.getString(k); if (!new java.io.File(files[k]).isFile()) missing++; }
            if (missing > 0) { emit("error", missing + " recording file" + (missing > 1 ? "s are" : " is") + " missing from this book. Re-add the .book file to fix it."); stopQuiet(); return; }
            fidx = new int[rec ? ids.length : 0]; times = new long[rec ? ids.length : 0];
            for (int k = 0; k < fidx.length; k++) { fidx[k] = fi.getInt(k); times[k] = tm.getLong(k); }
            curFile = -1; wordAt = -1;
            applyVoice();
            resume();
        } catch (Exception e) { emit("error", String.valueOf(e.getMessage())); }
    }

    long seekExtra = 0, seekGuard = 0;   // ms into the item (page turn while listening starts at the page's first word)
    void seek(int k) {
        if (k >= ids.length) { finished(); return; }
        idx = Math.max(0, k);
        wordAt = -1; seekGuard = System.currentTimeMillis() + 900;
        if (rec) { if (mp != null && fidx[idx] == curFile) { try { mp.seekTo((int) (times[idx] + seekExtra)); } catch (Exception ignored) { } }
                   else if (playing || wantPlay) { recRelease(); recPlay(); } else recRelease(); }
        else if (playing || wantPlay) { try { tts.stop(); } catch (Exception ignored) { } speakCurrent(); }
        emit("pos", null); notifyNow();
    }

    void resume() {
        if (ids.length == 0) { String last = getSharedPreferences("plays", 0).getString("last", ""); loadSaved(last); return; }
        if (!fg) { try { startService(new Intent(this, AudioService.class)); } catch (Exception ignored) { } startFg(); }
        if (!focus()) { emit("error", "Another app is using audio"); }
        wantPlay = true; if (!wl.isHeld()) wl.acquire(4 * 60 * 60 * 1000L);
        lisLast = System.currentTimeMillis(); ui.removeCallbacks(lisTick); ui.postDelayed(lisTick, 15000);
        if (rec) recPlay(); else if (ready) speakCurrent();
        emit("state", null); notifyNow();
    }

    void recPlay() {
        try {
            if (mp == null) {
                curFile = fidx[idx]; file = files[curFile];
                mp = new MediaPlayer();
                mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
                mp.setDataSource(file); mp.prepare();
                mp.setOnCompletionListener(x -> ui.post(this::fileDone));
                mp.seekTo((int) (times[idx] + seekExtra));
            }
            playing = true; speed(); mp.start();
            ui.removeCallbacks(ticker); ui.post(ticker);
            emit("pos", null);
        } catch (Exception e) {   // never delete the book's file and never switch to the phone's voice: retry once, then stop
            recRelease();
            if (!retried) { retried = true; ui.postDelayed(() -> { if (wantPlay && rec) recPlay(); }, 600); return; }
            retried = false;
            emit("error", "Couldn't play the recording (" + e.getClass().getSimpleName() + "). Tap ▶ to try again.");
            pause();
            return;
        }
        retried = false;
    }
    /** One chapter's recording ended: go on to the first paragraph of the next file, or finish. */
    void fileDone() {
        if (!rec) return;
        int k = idx; while (k < fidx.length && fidx[k] <= curFile) k++;
        if (k >= fidx.length) { finished(); return; }
        idx = k; recRelease(); curFile = -1; emit("pos", null); notifyNow();
        if (wantPlay) recPlay();
    }
    /** ±15 s within the recording (the phone's voice skips a paragraph instead). */
    void jump(long d) {
        if (!rec) { seek(Math.max(0, idx + (d > 0 ? 1 : -1))); return; }
        if (mp == null) return;
        try {
            long p = Math.max(0, mp.getCurrentPosition() + d);
            if (p >= mp.getDuration() - 500) { fileDone(); return; }
            mp.seekTo((int) p); ui.removeCallbacks(ticker); ui.post(ticker);
        } catch (Exception ignored) { }
    }
    void speed() {
        if (mp == null || Build.VERSION.SDK_INT < 23) return;
        try { mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(Math.max(0.5f, Math.min(2f, rate)))); } catch (Exception ignored) { }
    }
    boolean retried = false, recBook = false;   // recBook: the page sent a recording, so the phone voice never reads
    /** Stop without TTS and without clearing the player's book (used when a recording can't be played). */
    void stopQuiet() { rec = false; pause(); }
    void recRelease() { ui.removeCallbacks(ticker); if (mp != null) { try { mp.release(); } catch (Exception ignored) { } mp = null; } curFile = -1; }

    void pause() {
        lisAdd(); ui.removeCallbacks(lisTick); lisLast = 0;
        wantPlay = false; playing = false;
        try { tts.stop(); } catch (Exception ignored) { }
        ui.removeCallbacks(ticker); if (mp != null) try { if (mp.isPlaying()) mp.pause(); } catch (Exception ignored) { }
        if (wl.isHeld()) wl.release();
        emit("state", null); notifyNow();
    }

    void stop() {
        pause(); emit("stopped", null); shakeStop(); shakeUntil = 0;
        unfocus(); ui.removeCallbacks(sleeper); sleepAt = 0;
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        stopSelf();
    }

    void finished() { emit("done", null); stop(); }

    void setSleep(int min) {
        ui.removeCallbacks(sleeper);
        if (min <= 0) { sleepAt = 0; shakeUntil = 0; shakeStop(); } else { sleepMin = min; sleepAt = System.currentTimeMillis() + min * 60000L; ui.postDelayed(sleeper, min * 60000L); shakeStart(); }
        emit("state", null);
    }

    // ---- 📳 Shake to start the sleep timer over (Dec 23 2026): while a timer runs, or up to a minute after it paused the
    // book, a shake sets it back to its full length (and resumes if it had paused), with a short buzz.
    int sleepMin = 0; long shakeUntil = 0, lastShake = 0, peakAt = 0; int peaks = 0; SensorManager sm; boolean shaking = false;
    final SensorEventListener shakeL = new SensorEventListener() {
        @Override public void onSensorChanged(SensorEvent e) {
            float x = e.values[0], y = e.values[1], z = e.values[2];
            double g = Math.sqrt(x * x + y * y + z * z) - SensorManager.GRAVITY_EARTH;
            long now = System.currentTimeMillis();
            if (g > 11) { if (now - peakAt > 120) { peaks = now - peakAt < 900 ? peaks + 1 : 1; peakAt = now; } }
            if (peaks >= 3 && now - lastShake > 2500) { peaks = 0; lastShake = now; ui.post(AudioService.this::shaken); }
        }
        @Override public void onAccuracyChanged(Sensor s, int a) { }
    };
    void shakeStart() {
        if (shaking) return;
        try { sm = (SensorManager) getSystemService(SENSOR_SERVICE); Sensor a = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER); if (a != null) { sm.registerListener(shakeL, a, SensorManager.SENSOR_DELAY_GAME); shaking = true; } } catch (Exception ignored) { }
    }
    void shakeStop() { if (!shaking) return; try { sm.unregisterListener(shakeL); } catch (Exception ignored) { } shaking = false; }
    void shakeCheckStop() { if (sleepAt == 0 && System.currentTimeMillis() >= shakeUntil - 500) shakeStop(); }
    void shaken() {
        if (sleepMin <= 0) return;
        boolean after = sleepAt == 0 && System.currentTimeMillis() < shakeUntil;
        if (sleepAt == 0 && !after) return;
        setSleep(sleepMin);
        if (after) resume();
        try { android.os.Vibrator v = (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE); if (Build.VERSION.SDK_INT >= 26) v.vibrate(android.os.VibrationEffect.createOneShot(140, 180)); else v.vibrate(140); } catch (Exception ignored) { }
        emit("sleepext", null);
    }

    // ---- 📊 Listening time per day (Dec 23 2026), counted here so it keeps counting with the screen off ----
    long lisLast = 0;
    final Runnable lisTick = new Runnable() { @Override public void run() { lisAdd(); if (wantPlay) ui.postDelayed(this, 15000); } };
    void lisAdd() {
        long now = System.currentTimeMillis();
        if (lisLast > 0 && (playing || wantPlay)) {
            long d = Math.min(30000, now - lisLast) / 1000;
            String k = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(new java.util.Date());
            android.content.SharedPreferences p = getSharedPreferences("listen", 0);
            p.edit().putLong(k, p.getLong(k, 0) + d).apply();
        }
        lisLast = (playing || wantPlay) ? now : 0;
    }
    static String listenDays(Context c) {
        JSONObject o = new JSONObject();
        try { for (java.util.Map.Entry<String, ?> e : c.getSharedPreferences("listen", 0).getAll().entrySet()) o.put(e.getKey(), e.getValue()); } catch (Exception ignored) { }
        return o.toString();
    }

    // ---- ⏮ ⏭ Chapters (Dec 23 2026): headphones' next/previous and the notification jump by chapter; ±15 s stays on ⏪ ⏩.
    String secOf(int k) { if (k < 0 || k >= ids.length) return ""; String s = ids[k]; int c = s.indexOf(':'); return c < 0 ? s : s.substring(0, c); }
    int chapterStart(int k) { String s = secOf(k); while (k > 0 && secOf(k - 1).equals(s)) k--; return k; }
    void nextChapter() {
        if (ids.length == 0) return;
        int k = idx + 1; String s = secOf(idx); while (k < ids.length && secOf(k).equals(s)) k++;
        if (k >= ids.length) return;
        seek(k);
    }
    void prevChapter() {
        if (ids.length == 0) return;
        int st = chapterStart(idx); boolean intoIt;
        if (rec && mp != null && fidx[st] == curFile) { long p = safePos(mp); intoIt = p - times[st] > 5000; }
        else intoIt = idx > st + 1;
        if (intoIt || st == 0) seek(st); else seek(chapterStart(st - 1));
    }

    // ---- 🚗 Android Auto / "continue listening" (Dec 23 2026): every book the page plays is kept (files/plays/<book>.json)
    // with its last spot, so a car screen (or a headphone ▶ after the app was closed) can start it without the page.
    String bookId = "";
    java.io.File playsDir() { java.io.File d = new java.io.File(getFilesDir(), "plays"); d.mkdirs(); return d; }
    void savePlaylist(String bid, String json) {
        try (java.io.FileOutputStream f = new java.io.FileOutputStream(new java.io.File(playsDir(), BookStore.safe(bid) + ".json"))) { f.write(json.getBytes("UTF-8")); } catch (Exception ignored) { }
        getSharedPreferences("plays", 0).edit().putString("last", bid).apply();
    }
    void savePos() {
        if (bookId.isEmpty() || ids.length == 0) return;
        long ms = 0; if (rec && mp != null) { long p = safePos(mp); if (p >= 0 && idx < times.length) ms = Math.max(0, p - times[idx]); }
        getSharedPreferences("plays", 0).edit().putInt("idx_" + bookId, idx).putLong("ms_" + bookId, ms).putLong("at_" + bookId, System.currentTimeMillis()).apply();
    }
    boolean loadSaved(String bid) {
        try {
            String j = BookStore.read(new java.io.File(playsDir(), BookStore.safe(bid) + ".json"));
            JSONObject o = new JSONObject(j);
            android.content.SharedPreferences p = getSharedPreferences("plays", 0);
            o.put("start", p.getInt("idx_" + bid, o.optInt("start", 0)));
            seekExtra = p.getLong("ms_" + bid, 0);
            load(o.toString()); seekExtra = 0;
            return true;
        } catch (Exception e) { seekExtra = 0; return false; }
    }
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
            java.io.File[] fs = playsDir().listFiles();
            android.content.SharedPreferences p = getSharedPreferences("plays", 0);
            if (fs != null) {
                java.util.Arrays.sort(fs, (a, b) -> Long.compare(p.getLong("at_" + b.getName().replace(".json", ""), b.lastModified()), p.getLong("at_" + a.getName().replace(".json", ""), a.lastModified())));
                for (java.io.File f : fs) {
                    String bid = f.getName().replace(".json", "");
                    JSONObject o = new JSONObject(BookStore.read(f));
                    MediaDescription.Builder d = new MediaDescription.Builder().setMediaId(bid).setTitle(o.optString("title", "Book"))
                        .setSubtitle(p.contains("idx_" + bid) ? "Continue listening" : "Start listening");
                    String cov = o.optString("cover", "");
                    if (!cov.isEmpty()) try { android.graphics.BitmapFactory.Options op = new android.graphics.BitmapFactory.Options(); op.inSampleSize = 4; d.setIconBitmap(android.graphics.BitmapFactory.decodeFile(cov, op)); } catch (Exception ignored) { }
                    out.add(new MediaBrowser.MediaItem(d.build(), MediaBrowser.MediaItem.FLAG_PLAYABLE));
                }
            }
        } catch (Exception ignored) { }
        result.sendResult(out);
    }

    // Verses are queued two ahead (QUEUE_ADD), with an optional short silence between them, so the engine has the
    // next verse ready the moment one ends. Before (Dec 7 2026) each verse was only requested after the previous one
    // finished, which added the engine's start-up delay on top of the pause: the owner found the gaps too long.
    // Utterance ids: "v<gen>_<k>" for verse k, "g<gen>_<k>" for the silence before it.
    static final int AHEAD = 2;

    void speakCurrent() {
        if (recBook) return;
        if (rec) { recPlay(); return; }
        if (!ready || idx >= texts.length) return;
        playing = true; gen++; wordAt = -1;
        tts.speak(texts[idx], TextToSpeech.QUEUE_FLUSH, null, "v" + gen + "_" + idx);
        queuedTo = idx;
        topUp();
        emit("pos", null);
    }

    void topUp() {
        while (queuedTo < texts.length - 1 && queuedTo < idx + AHEAD) {
            int k = queuedTo + 1;
            if (gapMs > 0) tts.playSilentUtterance(gapMs, TextToSpeech.QUEUE_ADD, "g" + gen + "_" + k);
            tts.speak(texts[k], TextToSpeech.QUEUE_ADD, null, "v" + gen + "_" + k);
            queuedTo = k;
        }
    }

    /** -1 if the id isn't a verse of the current queue. */
    int verseOf(String u) {
        if (u == null || !u.startsWith("v" + gen + "_")) return -1;
        try { return Integer.parseInt(u.substring(u.indexOf('_') + 1)); } catch (Exception e) { return -1; }
    }

    void started(String u) {
        int k = verseOf(u);
        if (!wantPlay || k < 0 || k == idx) return;
        idx = k; wordAt = -1; notifyNow(); emit("pos", null);
        topUp();
    }

    void done(String u) {
        int k = verseOf(u);
        if (!wantPlay || k < 0) return;
        if (k >= texts.length - 1) { finished(); return; }
        // The next verse normally starts on its own (already queued). If the queue ran dry, start it.
        if (k == idx && queuedTo <= k) { idx = k + 1; notifyNow(); speakCurrent(); }
    }

    // ---- audio focus: pause for phone calls, navigation prompts, other media ----
    final AudioManager.OnAudioFocusChangeListener afl = ch -> ui.post(() -> {
        if (ch == AudioManager.AUDIOFOCUS_LOSS || ch == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) { if (wantPlay) { pause(); emit("interrupted", null); } }
    });
    boolean focus() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                afr = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    .setOnAudioFocusChangeListener(afl).build();
                return am.requestAudioFocus(afr) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
            return am.requestAudioFocus(afl, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        } catch (Exception e) { return true; }
    }
    void unfocus() { try { if (Build.VERSION.SDK_INT >= 26 && afr != null) am.abandonAudioFocusRequest(afr); else am.abandonAudioFocus(afl); } catch (Exception ignored) { } }

    // ---- notification ----
    Notification build() {
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        String where = sub;
        b.setSmallIcon(R.drawable.ic_mono)
         .setContentTitle(title.isEmpty() ? "Bookshelf" : title)
         .setContentText((playing || wantPlay ? "" : "Paused · ") + where)
         .setContentIntent(PendingIntent.getActivity(this, 0, open, fl))
         .setOngoing(playing || wantPlay).setShowWhen(false).setOnlyAlertOnce(true)
         .setVisibility(Notification.VISIBILITY_PUBLIC);
        b.addAction(act(android.R.drawable.ic_media_previous, "Previous chapter", pi("prevch", 5, fl)));
        b.addAction(act(android.R.drawable.ic_media_rew, "Back 15 seconds", pi("back15", 1, fl)));
        b.addAction(act((playing || wantPlay) ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, (playing || wantPlay) ? "Pause" : "Play", pi("toggle", 2, fl)));
        b.addAction(act(android.R.drawable.ic_media_ff, "Forward 15 seconds", pi("fwd15", 3, fl)));
        b.addAction(act(android.R.drawable.ic_media_next, "Next chapter", pi("nextch", 6, fl)));
        if (!(playing || wantPlay)) b.setDeleteIntent(pi("stop", 4, fl));   // swiping the paused notification away stops the player
        Notification.MediaStyle ms = new Notification.MediaStyle().setShowActionsInCompactView(1, 2, 3);
        if (session != null) ms.setMediaSession(session.getSessionToken());
        b.setStyle(ms);
        if (ids.length > 0) b.setProgress(ids.length, idx, false);
        return b.build();
    }
    Notification.Action act(int icon, String label, PendingIntent p) {
        return new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, icon), label, p).build();
    }
    PendingIntent pi(String a, int code, int fl) { return PendingIntent.getService(this, code, new Intent(this, AudioService.class).setAction(a), fl); }
    boolean fg = false;
    void startFg() {
        if (fg) return; fg = true;
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE, build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(NOTE, build());
        } catch (Exception e) { fg = false; }
    }
    MediaSession session;
    final BroadcastReceiver noisy = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { if (playing || wantPlay) pause(); } };
    void setSession() {
        if (session == null) return;
        try {
            boolean on = playing || wantPlay;
            session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP
                    | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_FAST_FORWARD | PlaybackState.ACTION_REWIND | PlaybackState.ACTION_PLAY_FROM_MEDIA_ID)
                .setState(on ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, on ? 1f : 0f).build());
            session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, title.isEmpty() ? "Bookshelf" : title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, sub).build());
        } catch (Exception ignored) { }
    }
    void notifyNow() { setSession(); savePos(); if (!fg) return; try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(NOTE, build()); } catch (Exception ignored) { } }

    void emit(String ev, String msg) {
        try {
            JSONObject o = new JSONObject(state()).put("ev", ev); if (msg != null) o.put("msg", msg);
            MainActivity.toPage("window.BKA&&BKA.on(" + o.toString() + ")");
        } catch (Exception ignored) { }
    }

    @Override public void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        try { tts.stop(); tts.shutdown(); } catch (Exception ignored) { }
        recRelease();
        if (wl != null && wl.isHeld()) wl.release();
        unfocus();
        try { unregisterReceiver(noisy); } catch (Exception ignored) { }
        try { if (session != null) { session.setActive(false); session.release(); } } catch (Exception ignored) { }
        if (me == this) me = null;
        super.onDestroy();
    }
    @Override public void onTaskRemoved(Intent rootIntent) { /* keep reading if the app is swiped away while playing */ if (!wantPlay) stop(); }
    @Override public IBinder onBind(Intent i) { return super.onBind(i); }
}
