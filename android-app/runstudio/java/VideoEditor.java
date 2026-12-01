package com.sizemore.runstudio;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.media3.common.C;
import androidx.media3.common.Effect;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.audio.BaseAudioProcessor;
import androidx.media3.common.util.Size;
import androidx.media3.effect.BitmapOverlay;
import androidx.media3.effect.OverlayEffect;
import androidx.media3.effect.OverlaySettings;
import androidx.media3.effect.Presentation;
import androidx.media3.effect.RgbMatrix;
import androidx.media3.effect.SpeedChangeEffect;
import androidx.media3.effect.TextureOverlay;
import androidx.media3.transformer.Composition;
import androidx.media3.transformer.DefaultEncoderFactory;
import androidx.media3.transformer.EditedMediaItem;
import androidx.media3.transformer.EditedMediaItemSequence;
import androidx.media3.transformer.Effects;
import androidx.media3.transformer.ExportException;
import androidx.media3.transformer.ExportResult;
import androidx.media3.transformer.ProgressHolder;
import androidx.media3.transformer.Transformer;
import androidx.media3.transformer.VideoEncoderSettings;

import com.google.common.collect.ImmutableList;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 🎬 Run Studio's video editor (Nov 30 2026). The page (run-studio.html) is the editor: it keeps the project
 * (clips with trims, speed, volume and transitions; titles; music) and previews it. This class picks the video
 * and music files, makes thumbnails, and exports the finished video on the phone with Android's Media3
 * Transformer: every clip trimmed and speed-changed, fitted into 16:9 or 9:16 at 1080p or 4K, the titles
 * drawn on top, dips to black between clips, the music mixed in, saved to Movies/Run Studio.
 * Nothing is uploaded anywhere. Events reach the page as window.RSV.on({t:..., ...}).
 */
public class VideoEditor {
    static final int PICK_VIDEO = 2101, PICK_MUSIC = 2102;
    private final Activity act;
    private final WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService bg = Executors.newFixedThreadPool(2);
    private Transformer transformer;
    private File outFile;
    private String outName;

    public VideoEditor(Activity act, WebView web) { this.act = act; this.web = web; }

    private void emit(JSONObject o) {
        final String js = "window.RSV&&RSV.on(" + o.toString() + ")";
        ui.post(() -> { try { web.evaluateJavascript(js, null); } catch (Exception e) { } });
    }
    private void emitErr(String m) { try { emit(new JSONObject().put("t", "error").put("m", m)); } catch (Exception e) { } }

    // ── picking files ──
    @JavascriptInterface public void pickVideos() {
        ui.post(() -> {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*")
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            try { act.startActivityForResult(i, PICK_VIDEO); } catch (Exception e) { emitErr("Couldn't open your videos."); }
        });
    }
    @JavascriptInterface public void pickMusic() {
        ui.post(() -> {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("audio/*")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            try { act.startActivityForResult(i, PICK_MUSIC); } catch (Exception e) { emitErr("Couldn't open your music."); }
        });
    }

    /** Called from MainActivity.onActivityResult; returns true if it was ours. */
    public boolean onResult(int req, int res, Intent data) {
        if (req != PICK_VIDEO && req != PICK_MUSIC) return false;
        if (res != Activity.RESULT_OK || data == null) { try { emit(new JSONObject().put("t", "cancel")); } catch (Exception e) { } return true; }
        final List<Uri> uris = new ArrayList<>();
        if (data.getClipData() != null) for (int k = 0; k < data.getClipData().getItemCount(); k++) uris.add(data.getClipData().getItemAt(k).getUri());
        else if (data.getData() != null) uris.add(data.getData());
        for (Uri u : uris) { try { act.getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception e) { } }
        final boolean video = req == PICK_VIDEO;
        bg.execute(() -> {
            try {
                JSONArray arr = new JSONArray();
                for (Uri u : uris) arr.put(info(u, video));
                emit(new JSONObject().put("t", video ? "videos" : "music").put("items", arr));
            } catch (Exception e) { emitErr("Couldn't read those files."); }
        });
        return true;
    }

    private JSONObject info(Uri u, boolean video) throws Exception {
        JSONObject o = new JSONObject().put("uri", u.toString()).put("name", displayName(u));
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        try {
            r.setDataSource(act, u);
            o.put("dur", parse(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)));
            if (video) {
                long w = parse(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)), h = parse(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
                long rot = parse(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION));
                if (rot == 90 || rot == 270) { long t = w; w = h; h = t; }
                o.put("w", w).put("h", h).put("audio", "yes".equals(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)));
                String date = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DATE);
                if (date != null) o.put("date", date);
                Bitmap b = r.getFrameAtTime(Math.min(1_000_000L, parse(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)) * 500L), MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                if (b != null) o.put("thumb", dataUrl(b, 220));
            }
        } finally { try { r.release(); } catch (Exception e) { } }
        return o;
    }
    private static long parse(String s) { try { return s == null ? 0 : Long.parseLong(s.trim()); } catch (Exception e) { return 0; } }
    private String displayName(Uri u) {
        try (Cursor c = act.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0);
        } catch (Exception e) { }
        return u.getLastPathSegment();
    }
    private static String dataUrl(Bitmap b, int maxH) {
        float s = Math.min(1f, maxH / (float) Math.max(1, b.getHeight()));
        Bitmap sm = s < 1f ? Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * s)), Math.max(1, Math.round(b.getHeight() * s)), true) : b;
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        sm.compress(Bitmap.CompressFormat.JPEG, 72, bo);
        return "data:image/jpeg;base64," + Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
    }

    /** Film-strip frames for a clip (for the trim view): n frames between startMs and endMs. */
    @JavascriptInterface public void frames(final String key, final String uri, final long startMs, final long endMs, final int n) {
        bg.execute(() -> {
            MediaMetadataRetriever r = new MediaMetadataRetriever();
            try {
                r.setDataSource(act, Uri.parse(uri));
                JSONArray arr = new JSONArray();
                for (int k = 0; k < n; k++) {
                    long t = startMs + (endMs - startMs) * k / Math.max(1, n - 1);
                    Bitmap b = r.getFrameAtTime(t * 1000L, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                    arr.put(b == null ? "" : dataUrl(b, 96));
                }
                emit(new JSONObject().put("t", "frames").put("key", key).put("items", arr));
            } catch (Exception e) { }
            finally { try { r.release(); } catch (Exception e) { } }
        });
    }

    /** Can this phone still read the file? (It may have been deleted or moved.) */
    @JavascriptInterface public boolean exists(String uri) {
        try (InputStream in = act.getContentResolver().openInputStream(Uri.parse(uri))) { return in != null; } catch (Exception e) { return false; }
    }

    /** Keep the screen on while exporting (Android would otherwise pause the export when the phone sleeps). */
    @JavascriptInterface public void keepOn(final boolean on) {
        ui.post(() -> { if (on) act.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else act.getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
    }

    // ── export ──
    /**
     * Export a project. JSON: {w,h,bitrate, clips:[{uri,in,out (ms), speed, vol, hasAudio}],
     * fades:[{t (ms on the output timeline), d (ms), kind:'in'|'out'|'dip'}], texts:[{png (base64), cx, cy (NDC), t0, t1 (ms)}],
     * music:{uri, from (ms), vol, fadeIn, fadeOut (ms)}, total (ms), name}
     */
    @JavascriptInterface public void export(final String json) {
        ui.post(() -> {
            try { startExport(new JSONObject(json)); }
            catch (Throwable e) { emitErr("Couldn't start the export: " + e.getMessage()); }
        });
    }

    private void startExport(JSONObject p) throws Exception {
        if (transformer != null) { emitErr("An export is already running."); return; }
        final int W = p.getInt("w"), H = p.getInt("h");
        final long totalUs = p.getLong("total") * 1000L;

        // Clips → one video sequence.
        JSONArray clips = p.getJSONArray("clips");
        List<EditedMediaItem> items = new ArrayList<>();
        for (int k = 0; k < clips.length(); k++) {
            JSONObject c = clips.getJSONObject(k);
            float speed = (float) c.optDouble("speed", 1);
            float vol = (float) c.optDouble("vol", 1);
            MediaItem mi = new MediaItem.Builder().setUri(Uri.parse(c.getString("uri")))
                .setClippingConfiguration(new MediaItem.ClippingConfiguration.Builder()
                    .setStartPositionMs(c.getLong("in")).setEndPositionMs(c.getLong("out")).build())
                .build();
            List<Effect> vfx = new ArrayList<>();
            List<AudioProcessor> afx = new ArrayList<>();
            boolean dropAudio = speed != 1f || vol <= 0.001f || !c.optBoolean("hasAudio", true);
            if (speed != 1f) vfx.add(new SpeedChangeEffect(speed));
            vfx.add(Presentation.createForWidthAndHeight(W, H, Presentation.LAYOUT_SCALE_TO_FIT));
            if (!dropAudio && Math.abs(vol - 1f) > 0.01f) afx.add(new Gain(vol, 0, 0, 0));
            items.add(new EditedMediaItem.Builder(mi).setRemoveAudio(dropAudio).setEffects(new Effects(afx, vfx)).build());
        }
        List<EditedMediaItemSequence> seqs = new ArrayList<>();
        seqs.add(new EditedMediaItemSequence(items));

        // Music → a second, audio-only sequence that loops under the video.
        JSONObject mu = p.optJSONObject("music");
        if (mu != null && mu.optString("uri", "").length() > 0) {
            long fromMs = mu.optLong("from", 0);
            MediaItem.Builder mb = new MediaItem.Builder().setUri(Uri.parse(mu.getString("uri")));
            if (fromMs > 0) mb.setClippingConfiguration(new MediaItem.ClippingConfiguration.Builder().setStartPositionMs(fromMs).build());
            List<AudioProcessor> mfx = new ArrayList<>();
            mfx.add(new Gain((float) mu.optDouble("vol", 0.6), mu.optLong("fadeIn", 0) * 1000L, totalUs - mu.optLong("fadeOut", 0) * 1000L, mu.optLong("fadeOut", 0) * 1000L));
            EditedMediaItem music = new EditedMediaItem.Builder(mb.build()).setRemoveVideo(true)
                .setEffects(new Effects(mfx, ImmutableList.of())).build();
            seqs.add(new EditedMediaItemSequence(ImmutableList.of(music), /* isLooping= */ true));
        }

        // Titles and fades on the output timeline.
        List<Effect> cfx = new ArrayList<>();
        JSONArray texts = p.optJSONArray("texts");
        if (texts != null && texts.length() > 0) {
            ImmutableList.Builder<TextureOverlay> ov = ImmutableList.builder();
            for (int k = 0; k < texts.length(); k++) {
                JSONObject t = texts.getJSONObject(k);
                byte[] png = Base64.decode(t.getString("png"), Base64.DEFAULT);
                Bitmap b = BitmapFactory.decodeByteArray(png, 0, png.length);
                if (b == null) continue;
                ov.add(new TimedOverlay(b, (float) t.getDouble("cx"), (float) t.getDouble("cy"), t.getLong("t0") * 1000L, t.getLong("t1") * 1000L));
            }
            cfx.add(new OverlayEffect(ov.build()));
        }
        JSONArray fades = p.optJSONArray("fades");
        if (fades != null && fades.length() > 0) cfx.add(new Fades(fades));

        Composition comp = new Composition.Builder(seqs)
            .setEffects(new Effects(ImmutableList.of(), cfx))
            .experimentalSetForceAudioTrack(true)
            .setHdrMode(Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL)
            .build();

        int bitrate = p.optInt("bitrate", W * H >= 3840 * 2160 ? 45_000_000 : 16_000_000);
        transformer = new Transformer.Builder(act)
            .setVideoMimeType(MimeTypes.VIDEO_H264)
            .setAudioMimeType(MimeTypes.AUDIO_AAC)
            .setEncoderFactory(new DefaultEncoderFactory.Builder(act)
                .setRequestedVideoEncoderSettings(new VideoEncoderSettings.Builder().setBitrate(bitrate).build())
                .setEnableFallback(true).build())
            .addListener(new Transformer.Listener() {
                @Override public void onCompleted(Composition composition, ExportResult result) { finish(); }
                @Override public void onError(Composition composition, ExportResult result, ExportException e) {
                    transformer = null; if (outFile != null) outFile.delete();
                    emitErr("The export stopped: " + (e.getMessage() == null ? e.getErrorCodeName() : e.getMessage()));
                }
            })
            .build();
        outName = safeName(p.optString("name", "Run Studio")) + ".mp4";
        File dir = new File(act.getCacheDir(), "export"); dir.mkdirs();
        for (File f : dir.listFiles() == null ? new File[0] : dir.listFiles()) f.delete();
        outFile = new File(dir, "export.mp4");
        transformer.start(comp, outFile.getAbsolutePath());
        emit(new JSONObject().put("t", "progress").put("p", 0));
        pollProgress();
    }

    private void pollProgress() {
        ui.postDelayed(() -> {
            if (transformer == null) return;
            ProgressHolder ph = new ProgressHolder();
            int state = transformer.getProgress(ph);
            try { emit(new JSONObject().put("t", "progress").put("p", state == Transformer.PROGRESS_STATE_AVAILABLE ? ph.progress : -1)); } catch (Exception e) { }
            pollProgress();
        }, 500);
    }

    @JavascriptInterface public void cancel() {
        ui.post(() -> { if (transformer != null) { try { transformer.cancel(); } catch (Exception e) { } transformer = null; if (outFile != null) outFile.delete(); } });
    }

    /** Move the finished file into Movies/Run Studio so it shows in Gallery and YouTube's upload picker. */
    private void finish() {
        transformer = null;
        final File f = outFile;
        bg.execute(() -> {
            try {
                Uri dest; String where;
                ContentResolver cr = act.getContentResolver();
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Video.Media.DISPLAY_NAME, outName);
                    cv.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
                    cv.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/Run Studio");
                    cv.put(MediaStore.Video.Media.IS_PENDING, 1);
                    dest = cr.insert(MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), cv);
                    try (InputStream in = new FileInputStream(f); OutputStream out = cr.openOutputStream(dest)) { copy(in, out); }
                    cv.clear(); cv.put(MediaStore.Video.Media.IS_PENDING, 0); cr.update(dest, cv, null, null);
                    where = "Movies/Run Studio/" + outName;
                } else {
                    File dir = new File(act.getExternalFilesDir(Environment.DIRECTORY_MOVIES), "Run Studio"); dir.mkdirs();
                    File out = new File(dir, outName);
                    try (InputStream in = new FileInputStream(f); OutputStream o = new java.io.FileOutputStream(out)) { copy(in, o); }
                    dest = Uri.fromFile(out);
                    where = out.getAbsolutePath();
                }
                long size = f.length(); f.delete();
                emit(new JSONObject().put("t", "done").put("uri", dest.toString()).put("where", where).put("bytes", size));
            } catch (Exception e) { emitErr("Exported, but couldn't save it to Movies: " + e.getMessage()); }
        });
    }
    private static void copy(InputStream in, OutputStream out) throws Exception { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); }
    private static String safeName(String s) { String n = s.replaceAll("[\\\\/:*?\"<>|]", " ").trim(); if (n.isEmpty()) n = "Run Studio"; return n.length() > 60 ? n.substring(0, 60) : n; }

    /** ▶ Watch the exported video in the phone's player. */
    @JavascriptInterface public void play(final String uri) {
        ui.post(() -> { try { act.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(uri), "video/mp4").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); } catch (Exception e) { emitErr("No video player found."); } });
    }
    /** Hand the video to the YouTube app's upload screen (or let you pick another app). */
    @JavascriptInterface public void share(final String uri, final String title) {
        ui.post(() -> {
            Intent s = new Intent(Intent.ACTION_SEND).setType("video/mp4").putExtra(Intent.EXTRA_STREAM, Uri.parse(uri))
                .putExtra(Intent.EXTRA_TITLE, title).putExtra(Intent.EXTRA_SUBJECT, title).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent yt = new Intent(s).setPackage("com.google.android.youtube");
            try { act.startActivity(yt); } catch (Exception e) {
                try { act.startActivity(Intent.createChooser(s, "Share video")); } catch (Exception e2) { emitErr("Couldn't share the video."); }
            }
        });
    }

    // ── effects ──

    /** A title/caption image shown between t0 and t1 on the output timeline, fading in and out over 0.3 s. */
    static final class TimedOverlay extends BitmapOverlay {
        private final Bitmap bmp; private final float cx, cy; private final long t0, t1;
        TimedOverlay(Bitmap b, float cx, float cy, long t0, long t1) { this.bmp = b; this.cx = clamp(cx); this.cy = clamp(cy); this.t0 = t0; this.t1 = t1; }
        private static float clamp(float v) { return Math.max(-1f, Math.min(1f, v)); }
        @Override public Bitmap getBitmap(long presentationTimeUs) { return bmp; }
        @Override public OverlaySettings getOverlaySettings(long t) {
            float a;
            if (t < t0 || t > t1) a = 0f;
            else a = Math.min(1f, Math.min((t - t0) / 300_000f, (t1 - t) / 300_000f));
            return new OverlaySettings.Builder().setBackgroundFrameAnchor(cx, cy).setAlphaScale(Math.max(0f, a)).build();
        }
    }

    /** Fade from black at the start, to black at the end, and dips to black between clips. */
    static final class Fades implements RgbMatrix {
        private final long[] at, dur; private final int[] kind;
        Fades(JSONArray a) throws Exception {
            at = new long[a.length()]; dur = new long[a.length()]; kind = new int[a.length()];
            for (int k = 0; k < a.length(); k++) {
                JSONObject f = a.getJSONObject(k);
                at[k] = f.getLong("t") * 1000L; dur[k] = Math.max(1, f.getLong("d")) * 1000L;
                String s = f.optString("kind", "dip"); kind[k] = s.equals("in") ? 0 : s.equals("out") ? 1 : 2;
            }
        }
        @Override public float[] getMatrix(long t, boolean useHdr) {
            float g = 1f;
            for (int k = 0; k < at.length; k++) {
                float v = 1f;
                if (kind[k] == 0) { if (t < at[k] + dur[k]) v = Math.max(0f, (t - at[k]) / (float) dur[k]); }
                else if (kind[k] == 1) { if (t > at[k] - dur[k]) v = Math.max(0f, (at[k] - t) / (float) dur[k]); }
                else { long d = Math.abs(t - at[k]); if (d < dur[k]) v = d / (float) dur[k]; }
                g = Math.min(g, v);
            }
            return new float[]{g, 0, 0, 0, 0, g, 0, 0, 0, 0, g, 0, 0, 0, 0, 1};
        }
    }

    /** Volume for a clip or the music, with an optional fade in at the start and fade out near the end (16-bit audio). */
    static final class Gain extends BaseAudioProcessor {
        private final float vol; private final long fadeInUs, fadeOutAtUs, fadeOutUs;
        private long frames; private int rate = 44100, channels = 2;
        Gain(float vol, long fadeInUs, long fadeOutAtUs, long fadeOutUs) { this.vol = vol; this.fadeInUs = fadeInUs; this.fadeOutAtUs = fadeOutAtUs; this.fadeOutUs = fadeOutUs; }
        @Override protected AudioFormat onConfigure(AudioFormat f) throws UnhandledAudioFormatException {
            if (f.encoding != C.ENCODING_PCM_16BIT) throw new UnhandledAudioFormatException(f);
            rate = f.sampleRate; channels = f.channelCount; return f;
        }
        @Override public void queueInput(ByteBuffer in) {
            int n = in.remaining();
            if (n == 0) return;
            ByteBuffer out = replaceOutputBuffer(n);
            in.order(ByteOrder.nativeOrder()); out.order(ByteOrder.nativeOrder());
            int frameBytes = 2 * channels;
            while (in.remaining() >= frameBytes) {
                long tUs = frames * 1_000_000L / rate; frames++;
                float g = vol;
                if (fadeInUs > 0 && tUs < fadeInUs) g *= tUs / (float) fadeInUs;
                if (fadeOutUs > 0 && tUs > fadeOutAtUs) g *= Math.max(0f, 1f - (tUs - fadeOutAtUs) / (float) fadeOutUs);
                for (int c = 0; c < channels; c++) {
                    int s = Math.round(in.getShort() * g);
                    out.putShort((short) Math.max(Short.MIN_VALUE, Math.min(Short.MAX_VALUE, s)));
                }
            }
            while (in.hasRemaining()) out.put(in.get());
            out.flip();
        }
        @Override protected void onReset() { frames = 0; }
    }
}
