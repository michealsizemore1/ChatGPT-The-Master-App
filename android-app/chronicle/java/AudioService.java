package com.sizemore.chronicle;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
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
 * 🎧 Reads the day's passages aloud with the phone's text-to-speech, one verse at a time, as a foreground
 * "media playback" service: it keeps going with the screen off or in another app, shows a notification with
 * Pause / Play / Stop, pauses for calls and other audio (audio focus), and has a sleep timer.
 * The page sends the list of verses (play), and gets progress back through MainActivity.toPage → window.CRA.on.
 */
public class AudioService extends Service {
    static final String CH = "chronicle_audio";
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
    final Runnable sleeper = () -> { emit("sleep", null); pause(); };
    // 🎙️ Recorded mode (Dec 12 2026): Michael's recording of the day (VoiceFiles) played with MediaPlayer; times[k] = start
    // of line k in ms, so verse skipping, follow-along and the notification work the same as with the phone's voice.
    boolean rec = false; String file = ""; long[] times = new long[0]; MediaPlayer mp;
    final Runnable ticker = new Runnable() { @Override public void run() {
        if (!rec || mp == null || !playing) return;
        try { long p = mp.getCurrentPosition() + 60; int k = idx;
            while (k + 1 < times.length && times[k + 1] <= p) k++;
            while (k > 0 && times[k] > p) k--;
            if (k != idx) { idx = k; notifyNow(); emit("pos", null); }
        } catch (Exception ignored) { }
        ui.postDelayed(this, 250); } };

    // ---- called by the page (through MainActivity.Bridge) ----
    static void play(Context c, String json) {
        Intent i = new Intent(c, AudioService.class).setAction("load").putExtra("json", json);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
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
             .put("rec", s.rec).put("sleepLeft", s.sleepAt > 0 ? Math.max(0, s.sleepAt - System.currentTimeMillis()) : 0);
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }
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
        wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "chronicle:audio"); wl.setReferenceCounted(false);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CH, "Listening", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shows while Chronicle reads the Bible aloud"); ch.setShowBadge(false);
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        }
        tts = new TextToSpeech(getApplicationContext(), st -> ui.post(() -> {
            ready = st == TextToSpeech.SUCCESS;
            if (!ready) { if (!rec) { emit("error", "Text-to-speech isn't available on this phone"); stop(); } return; }
            applyVoice();
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String u) { ui.post(() -> started(u)); }
                @Override public void onDone(String u) { ui.post(() -> done(u)); }
                @Override public void onError(String u) { ui.post(() -> done(u)); }
                @Override public void onStop(String u, boolean interrupted) { }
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
            case "load": load(i.getStringExtra("json")); break;
            case "pause": pause(); break;
            case "resume": resume(); break;
            case "toggle": if (playing || wantPlay) pause(); else resume(); break;
            case "next": seek(idx + 1); break;
            case "prev": seek(Math.max(0, idx - 1)); break;
            case "stop": stop(); break;
        }
    }

    void load(String json) {
        try {
            JSONObject o = new JSONObject(json);
            if (o.has("seek")) { seek(o.getInt("seek")); return; }
            if (o.has("rate")) { rate = (float) o.getDouble("rate"); }
            if (o.has("voice")) voiceName = o.optString("voice", "");
            if (o.has("sleep")) { setSleep(o.getInt("sleep")); if (!o.has("items")) { applyVoice(); return; } }
            if (!o.has("items")) { applyVoice(); if (rec) { if (playing) speed(); } else if (playing) { tts.stop(); speakCurrent(); } return; }
            JSONArray it = o.getJSONArray("items");
            ids = new String[it.length()]; texts = new String[it.length()];
            for (int k = 0; k < it.length(); k++) { JSONArray p = it.getJSONArray(k); ids[k] = p.getString(0); texts[k] = p.getString(1); }
            title = o.optString("title", "Chronicle"); sub = o.optString("sub", "");
            gapMs = o.optInt("gap", 100);
            idx = Math.max(0, Math.min(o.optInt("start", 0), ids.length - 1));
            // Recorded? Only when the timing list matches the lines one for one and the file is here.
            recRelease(); try { tts.stop(); } catch (Exception ignored) { }
            file = o.optString("file", ""); JSONArray tm = o.optJSONArray("times");
            rec = !file.isEmpty() && tm != null && tm.length() == ids.length && new java.io.File(file).isFile();
            times = new long[rec ? tm.length() : 0]; for (int k = 0; k < times.length; k++) times[k] = tm.getLong(k);
            applyVoice();
            resume();
        } catch (Exception e) { emit("error", String.valueOf(e.getMessage())); }
    }

    void seek(int k) {
        if (k >= ids.length) { finished(); return; }
        idx = Math.max(0, k);
        if (rec) { if (mp != null) try { mp.seekTo((int) times[idx]); } catch (Exception ignored) { } }
        else if (playing || wantPlay) { try { tts.stop(); } catch (Exception ignored) { } speakCurrent(); }
        emit("pos", null); notifyNow();
    }

    void resume() {
        if (ids.length == 0) return;
        if (!focus()) { emit("error", "Another app is using audio"); }
        wantPlay = true; if (!wl.isHeld()) wl.acquire(4 * 60 * 60 * 1000L);
        if (rec) recPlay(); else if (ready) speakCurrent();
        emit("state", null); notifyNow();
    }

    void recPlay() {
        try {
            if (mp == null) {
                mp = new MediaPlayer();
                mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
                mp.setDataSource(file); mp.prepare();
                mp.setOnCompletionListener(x -> ui.post(() -> { if (rec) finished(); }));
                mp.seekTo((int) times[idx]);
            }
            playing = true; speed(); mp.start();
            ui.removeCallbacks(ticker); ui.post(ticker);
            emit("pos", null);
        } catch (Exception e) {   // a bad file: forget it and use the phone's voice from here
            recRelease(); rec = false; try { new java.io.File(file).delete(); } catch (Exception ignored) { }
            emit("error", "Couldn't play the recording, using the phone's voice"); if (ready) speakCurrent();
        }
    }
    void speed() {
        if (mp == null || Build.VERSION.SDK_INT < 23) return;
        try { mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(Math.max(0.5f, Math.min(2f, rate)))); } catch (Exception ignored) { }
    }
    void recRelease() { ui.removeCallbacks(ticker); if (mp != null) { try { mp.release(); } catch (Exception ignored) { } mp = null; } }

    void pause() {
        wantPlay = false; playing = false;
        try { tts.stop(); } catch (Exception ignored) { }
        ui.removeCallbacks(ticker); if (mp != null) try { if (mp.isPlaying()) mp.pause(); } catch (Exception ignored) { }
        if (wl.isHeld()) wl.release();
        emit("state", null); notifyNow();
    }

    void stop() {
        pause(); emit("stopped", null);
        unfocus(); ui.removeCallbacks(sleeper); sleepAt = 0;
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        stopSelf();
    }

    void finished() { emit("done", null); stop(); }

    void setSleep(int min) {
        ui.removeCallbacks(sleeper);
        if (min <= 0) { sleepAt = 0; } else { sleepAt = System.currentTimeMillis() + min * 60000L; ui.postDelayed(sleeper, min * 60000L); }
        emit("state", null);
    }

    // Verses are queued two ahead (QUEUE_ADD), with an optional short silence between them, so the engine has the
    // next verse ready the moment one ends. Before (Dec 7 2026) each verse was only requested after the previous one
    // finished, which added the engine's start-up delay on top of the pause: the owner found the gaps too long.
    // Utterance ids: "v<gen>_<k>" for verse k, "g<gen>_<k>" for the silence before it.
    static final int AHEAD = 2;

    void speakCurrent() {
        if (rec) { recPlay(); return; }
        if (!ready || idx >= texts.length) return;
        playing = true; gen++;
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
        idx = k; notifyNow(); emit("pos", null);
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
        String where = idx < ids.length ? ref(ids[idx]) : "";
        b.setSmallIcon(R.drawable.ic_mono)
         .setContentTitle(title.isEmpty() ? "Chronicle" : title)
         .setContentText((playing || wantPlay ? "Reading " : "Paused · ") + where)
         .setContentIntent(PendingIntent.getActivity(this, 0, open, fl))
         .setOngoing(playing || wantPlay).setShowWhen(false).setOnlyAlertOnce(true)
         .setVisibility(Notification.VISIBILITY_PUBLIC);
        b.addAction(act(android.R.drawable.ic_media_previous, "Back a verse", pi("prev", 1, fl)));
        b.addAction(act((playing || wantPlay) ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, (playing || wantPlay) ? "Pause" : "Play", pi("toggle", 2, fl)));
        b.addAction(act(android.R.drawable.ic_media_next, "Next verse", pi("next", 3, fl)));
        b.addAction(act(android.R.drawable.ic_menu_close_clear_cancel, "Stop", pi("stop", 4, fl)));
        Notification.MediaStyle ms = new Notification.MediaStyle().setShowActionsInCompactView(0, 1, 2);
        b.setStyle(ms);
        if (ids.length > 0) b.setProgress(ids.length, idx, false);
        return b.build();
    }
    Notification.Action act(int icon, String label, PendingIntent p) {
        return new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, icon), label, p).build();
    }
    PendingIntent pi(String a, int code, int fl) { return PendingIntent.getService(this, code, new Intent(this, AudioService.class).setAction(a), fl); }
    static String ref(String id) {   // "b:c:v" → "Genesis 1:1" is done in the page; here a short form is enough
        try { String[] p = id.split(":"); if (p[0].equals("r")) return "the recap"; return MainActivity.bookName(Integer.parseInt(p[0])) + " " + p[1] + (p[2].equals("0") ? "" : ":" + p[2]); } catch (Exception e) { return ""; }
    }
    boolean fg = false;
    void startFg() {
        if (fg) return; fg = true;
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE, build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(NOTE, build());
        } catch (Exception e) { fg = false; }
    }
    void notifyNow() { if (!fg) return; try { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(NOTE, build()); } catch (Exception ignored) { } }

    void emit(String ev, String msg) {
        try {
            JSONObject o = new JSONObject(state()).put("ev", ev); if (msg != null) o.put("msg", msg);
            MainActivity.toPage("window.CRA&&CRA.on(" + o.toString() + ")");
        } catch (Exception ignored) { }
    }

    @Override public void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        try { tts.stop(); tts.shutdown(); } catch (Exception ignored) { }
        recRelease();
        if (wl != null && wl.isHeld()) wl.release();
        unfocus();
        if (me == this) me = null;
        super.onDestroy();
    }
    @Override public void onTaskRemoved(Intent rootIntent) { /* keep reading if the app is swiped away while playing */ if (!wantPlay) stop(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
