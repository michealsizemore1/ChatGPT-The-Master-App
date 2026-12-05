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
import androidx.media3.effect.Brightness;
import androidx.media3.effect.Contrast;
import androidx.media3.effect.HslAdjustment;
import androidx.media3.effect.MatrixTransformation;
import androidx.media3.effect.RgbAdjustment;
import androidx.media3.effect.VideoCompositorSettings;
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
import java.io.RandomAccessFile;
import java.io.FileOutputStream;
import android.graphics.Matrix;

import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.content.pm.PackageManager;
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

        // Spans where the voiceover talks (output timeline, µs): music (and optionally the clips) duck under it.
        long[] duckSpans = spans(p.optJSONArray("voice"));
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
            addLook(vfx, c.optJSONObject("look"));
            vfx.add(Presentation.createForWidthAndHeight(W, H, Presentation.LAYOUT_SCALE_TO_FIT));
            long[] duck = shifted(duckSpans, c.optLong("at", 0) * 1000L);
            if (!dropAudio && (Math.abs(vol - 1f) > 0.01f || duck.length > 0)) afx.add(new Gain(vol, 0, 0, 0).duck(duck, p.optDouble("duckClips", 1)));
            items.add(new EditedMediaItem.Builder(mi).setRemoveAudio(dropAudio).setEffects(new Effects(afx, vfx)).build());
        }
        List<EditedMediaItemSequence> seqs = new ArrayList<>();
        // Picture-in-picture: its own video sequence, first (the compositor draws the first sequence on top),
        // padded with transparent filler images so it lasts the whole video.
        JSONArray pips = p.optJSONArray("pips");
        final boolean hasPip = pips != null && pips.length() > 0;
        if (hasPip) seqs.add(pipSequence(pips, W, H, totalUs));
        seqs.add(new EditedMediaItemSequence(items));

        // Music → a second, audio-only sequence that loops under the video.
        JSONObject mu = p.optJSONObject("music");
        if (mu != null && mu.optString("uri", "").length() > 0) {
            long fromMs = mu.optLong("from", 0);
            MediaItem.Builder mb = new MediaItem.Builder().setUri(Uri.parse(mu.getString("uri")));
            if (fromMs > 0) mb.setClippingConfiguration(new MediaItem.ClippingConfiguration.Builder().setStartPositionMs(fromMs).build());
            List<AudioProcessor> mfx = new ArrayList<>();
            mfx.add(new Gain((float) mu.optDouble("vol", 0.6), mu.optLong("fadeIn", 0) * 1000L, totalUs - mu.optLong("fadeOut", 0) * 1000L, mu.optLong("fadeOut", 0) * 1000L).duck(duckSpans, p.optDouble("duckMusic", 0.3)));
            EditedMediaItem music = new EditedMediaItem.Builder(mb.build()).setRemoveVideo(true)
                .setEffects(new Effects(mfx, ImmutableList.of())).build();
            seqs.add(new EditedMediaItemSequence(ImmutableList.of(music), /* isLooping= */ true));
        }

        // Voiceover: all recordings mixed into one track the length of the video.
        JSONArray voice = p.optJSONArray("voice");
        if (voice != null && voice.length() > 0) {
            File vt = mixVoice(voice, totalUs);
            if (vt != null) seqs.add(new EditedMediaItemSequence(ImmutableList.of(
                new EditedMediaItem.Builder(MediaItem.fromUri(Uri.fromFile(vt))).setRemoveVideo(true).build())));
        }

        // Transitions (zoom / whip moves), fades and titles on the output timeline.
        List<Effect> cfx = new ArrayList<>();
        JSONArray moves = p.optJSONArray("moves");
        JSONArray efx = p.optJSONArray("efx");   // clip effects over whole clips: push / pull / drift / mirror / vignette
        if ((moves != null && moves.length() > 0) || (efx != null && efx.length() > 0))
            cfx.add(new Moves(moves == null ? new JSONArray() : moves, efx == null ? new JSONArray() : efx, W / (float) H));
        JSONArray texts = p.optJSONArray("texts");
        OverlayEffect overlay = null;
        ImmutableList.Builder<TextureOverlay> ov = ImmutableList.builder(); boolean anyOv = false;
        if (efx != null) { Bitmap vig = null;
            for (int k = 0; k < efx.length(); k++) { JSONObject e = efx.getJSONObject(k); if (!"vignette".equals(e.optString("kind"))) continue;
                if (vig == null) vig = vignette(W, H);
                ov.add(new TimedOverlay(vig, 0f, 0f, e.getLong("t0") * 1000L, e.getLong("t1") * 1000L)); anyOv = true; } }
        if (texts != null && texts.length() > 0) {
            for (int k = 0; k < texts.length(); k++) {
                JSONObject t = texts.getJSONObject(k);
                byte[] png = Base64.decode(t.getString("png"), Base64.DEFAULT);
                Bitmap b = BitmapFactory.decodeByteArray(png, 0, png.length);
                if (b == null) continue;
                ov.add(new TimedOverlay(b, (float) t.getDouble("cx"), (float) t.getDouble("cy"), t.getLong("t0") * 1000L, t.getLong("t1") * 1000L)); anyOv = true;
            }
        }
        if (anyOv) overlay = new OverlayEffect(ov.build());
        JSONArray fades = p.optJSONArray("fades");
        if (fades != null && fades.length() > 0) cfx.add(new Fades(fades));
        if (overlay != null) cfx.add(overlay);

        Composition.Builder cb = new Composition.Builder(seqs);
        if (hasPip) {
            final JSONArray pipArr = pips;
            cb.setVideoCompositorSettings(new VideoCompositorSettings() {
                @Override public Size getOutputSize(List<Size> inputSizes) { return new Size(W, H); }
                @Override public OverlaySettings getOverlaySettings(int inputId, long t) {
                    if (inputId != 0) return new OverlaySettings.Builder().build();
                    String pos = pipPos(pipArr, t);
                    float sx = pos.endsWith("l") ? -1 : 1, sy = pos.startsWith("t") ? 1 : -1, m = 0.05f;
                    return new OverlaySettings.Builder().setBackgroundFrameAnchor(sx * (1 - m), sy * (1 - m)).setOverlayFrameAnchor(sx, sy).build();
                }
            });
        }
        Composition comp = cb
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
                    try { emit(new JSONObject().put("t", "error").put("pip", hasPip).put("m", "The export stopped: " + (e.getMessage() == null ? e.getErrorCodeName() : e.getMessage()))); } catch (Exception x) { }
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

    // ── looks (filters) ──
    /** look = {b brightness -1..1, c contrast -1..1, s saturation -100..100, w warmth -1..1} */
    private static void addLook(List<Effect> vfx, JSONObject look) {
        if (look == null) return;
        float b = (float) look.optDouble("b", 0), c = (float) look.optDouble("c", 0), sat = (float) look.optDouble("s", 0), w = (float) look.optDouble("w", 0);
        if (Math.abs(b) > 0.005f) vfx.add(new Brightness(Math.max(-1f, Math.min(1f, b))));
        if (Math.abs(c) > 0.005f) vfx.add(new Contrast(Math.max(-1f, Math.min(1f, c))));
        if (Math.abs(sat) > 0.5f) vfx.add(new HslAdjustment.Builder().adjustSaturation(Math.max(-100f, Math.min(100f, sat))).build());
        if (Math.abs(w) > 0.01f) vfx.add(new RgbAdjustment.Builder().setRedScale(1 + 0.14f * w).setGreenScale(1 + 0.03f * w).setBlueScale(Math.max(0f, 1 - 0.16f * w)).build());
    }

    // ── picture-in-picture ──
    private File filler;
    private File transparentPng() throws Exception {
        if (filler != null && filler.exists()) return filler;
        Bitmap b = Bitmap.createBitmap(16, 16, Bitmap.Config.ARGB_8888); b.eraseColor(0);
        filler = new File(act.getCacheDir(), "pip-filler.png");
        try (OutputStream o = new FileOutputStream(filler)) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
        return filler;
    }
    private EditedMediaItemSequence pipSequence(JSONArray pips, int W, int H, long totalUs) throws Exception {
        List<EditedMediaItem> list = new ArrayList<>();
        long at = 0;
        for (int k = 0; k < pips.length(); k++) {
            JSONObject q = pips.getJSONObject(k);
            long t = q.getLong("t") * 1000L, in = q.getLong("in"), out = q.getLong("out");
            if (t > at + 50_000) list.add(gap(t - at, W, H, (float) q.optDouble("size", 0.36)));
            int pw = Math.round(W * (float) q.optDouble("size", 0.36)) & ~1, ph = Math.round(pw * H / (float) W) & ~1;
            MediaItem mi = new MediaItem.Builder().setUri(Uri.parse(q.getString("uri")))
                .setClippingConfiguration(new MediaItem.ClippingConfiguration.Builder().setStartPositionMs(in).setEndPositionMs(out).build()).build();
            List<Effect> vfx = new ArrayList<>();
            addLook(vfx, q.optJSONObject("look"));
            vfx.add(Presentation.createForWidthAndHeight(pw, ph, Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP));
            boolean snd = q.optBoolean("sound", false); float pv = (float) q.optDouble("vol", 1);
            List<AudioProcessor> pafx = new ArrayList<>(); if (snd && Math.abs(pv - 1f) > 0.01f) pafx.add(new Gain(pv, 0, 0, 0));
            list.add(new EditedMediaItem.Builder(mi).setRemoveAudio(!snd).setEffects(new Effects(pafx, vfx)).build());
            at = t + (out - in) * 1000L;
        }
        if (totalUs > at + 50_000) list.add(gap(totalUs - at, W, H, 0.36f));
        return new EditedMediaItemSequence(list);
    }
    private EditedMediaItem gap(long durUs, int W, int H, float size) throws Exception {
        int pw = Math.round(W * size) & ~1, ph = Math.round(pw * H / (float) W) & ~1;
        MediaItem mi = new MediaItem.Builder().setUri(Uri.fromFile(transparentPng())).setImageDurationMs(Math.max(1, durUs / 1000)).build();
        return new EditedMediaItem.Builder(mi).setDurationUs(durUs).setFrameRate(30).setRemoveAudio(true)
            .setEffects(new Effects(ImmutableList.of(), ImmutableList.of(Presentation.createForWidthAndHeight(pw, ph, Presentation.LAYOUT_STRETCH_TO_FIT)))).build();
    }
    private static String pipPos(JSONArray pips, long tUs) {
        String pos = "tr";
        try { for (int k = 0; k < pips.length(); k++) { JSONObject q = pips.getJSONObject(k); if (tUs >= q.getLong("t") * 1000L - 100_000) pos = q.optString("pos", "tr"); } } catch (Exception e) { }
        return pos;
    }

    // ── voiceover ──
    private AudioRecord rec; private Thread recThread; private volatile boolean recOn; private File recFile; private long recFrames;
    static final int VO_RATE = 44100;
    /** Start recording the voiceover into a WAV file. Returns false if the microphone needs permission (asks for it). */
    @JavascriptInterface public boolean voStart(final String id) {
        if (Build.VERSION.SDK_INT >= 23 && act.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            ui.post(() -> act.requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, 2103)); return false;
        }
        voStopQuiet();
        try {
            int min = AudioRecord.getMinBufferSize(VO_RATE, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT);
            rec = new AudioRecord(MediaRecorder.AudioSource.MIC, VO_RATE, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT, Math.max(min, VO_RATE));
            File dir = new File(act.getFilesDir(), "voice"); dir.mkdirs();
            recFile = new File(dir, id.replaceAll("[^A-Za-z0-9_]", "") + ".wav");
            final RandomAccessFile f = new RandomAccessFile(recFile, "rw"); f.setLength(0); f.write(new byte[44]);
            recFrames = 0; recOn = true; rec.startRecording();
            final AudioRecord r = rec;
            recThread = new Thread(() -> {
                byte[] buf = new byte[4096]; long lastLvl = 0;
                try {
                    while (recOn) {
                        int n = r.read(buf, 0, buf.length);
                        if (n > 0) { f.write(buf, 0, n); recFrames += n / 2;
                            long now = System.currentTimeMillis();
                            if (now - lastLvl > 120) { lastLvl = now; int peak = 0; for (int k = 0; k + 1 < n; k += 2) { int v = Math.abs((short) ((buf[k] & 0xff) | (buf[k + 1] << 8))); if (v > peak) peak = v; }
                                emit(new JSONObject().put("t", "level").put("v", peak / 32768.0).put("ms", recFrames * 1000 / VO_RATE)); } }
                    }
                    writeWavHeader(f, recFrames * 2, VO_RATE); f.close();
                } catch (Exception e) { try { f.close(); } catch (Exception x) { } }
            });
            recThread.start();
            return true;
        } catch (Exception e) { emitErr("Couldn't start the microphone."); return false; }
    }
    @JavascriptInterface public void voStop() {
        final File f = recFile; final long[] fr = {0};
        if (f == null) return;
        bg.execute(() -> {
            voStopQuiet(); fr[0] = recFrames;
            try { emit(new JSONObject().put("t", "vo").put("uri", Uri.fromFile(f).toString()).put("path", f.getAbsolutePath()).put("dur", fr[0] * 1000 / VO_RATE)); } catch (Exception e) { }
        });
    }
    private void voStopQuiet() {
        recOn = false;
        if (recThread != null) { try { recThread.join(1500); } catch (Exception e) { } recThread = null; }
        if (rec != null) { try { rec.stop(); } catch (Exception e) { } try { rec.release(); } catch (Exception e) { } rec = null; }
    }
    @JavascriptInterface public void voDelete(String path) { try { File f = new File(path); if (f.getAbsolutePath().startsWith(new File(act.getFilesDir(), "voice").getAbsolutePath())) f.delete(); } catch (Exception e) { } }
    private static void writeWavHeader(RandomAccessFile f, long dataBytes, int rate) throws Exception {
        ByteBuffer h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN);
        h.put("RIFF".getBytes()).putInt((int) (36 + dataBytes)).put("WAVE".getBytes()).put("fmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 1)
            .putInt(rate).putInt(rate * 2).putShort((short) 2).putShort((short) 16).put("data".getBytes()).putInt((int) dataBytes);
        f.seek(0); f.write(h.array());
    }
    /** voice = [{path, t (ms), vol}] → one mono WAV as long as the video, recordings placed at their times. */
    private File mixVoice(JSONArray voice, long totalUs) {
        try {
            long total = totalUs * VO_RATE / 1_000_000L;
            File out = new File(act.getCacheDir(), "voice-track.wav");
            try (RandomAccessFile o = new RandomAccessFile(out, "rw")) {
                o.setLength(0); writeWavHeader(o, total * 2, VO_RATE); o.seek(44);
                int CH = VO_RATE; // one second at a time
                List<RandomAccessFile> files = new ArrayList<>(); long[] start = new long[voice.length()], len = new long[voice.length()]; float[] vol = new float[voice.length()];
                for (int k = 0; k < voice.length(); k++) {
                    JSONObject v = voice.getJSONObject(k); File f = new File(v.getString("path"));
                    RandomAccessFile r = f.exists() ? new RandomAccessFile(f, "r") : null; files.add(r);
                    start[k] = v.getLong("t") * VO_RATE / 1000; len[k] = r == null ? 0 : Math.max(0, (r.length() - 44) / 2); vol[k] = (float) v.optDouble("vol", 1);
                }
                float[] mix = new float[CH]; byte[] rb = new byte[CH * 2]; ByteBuffer ob = ByteBuffer.allocate(CH * 2).order(ByteOrder.LITTLE_ENDIAN);
                for (long pos = 0; pos < total; pos += CH) {
                    int n = (int) Math.min(CH, total - pos); java.util.Arrays.fill(mix, 0, n, 0f);
                    for (int k = 0; k < files.size(); k++) {
                        RandomAccessFile r = files.get(k); if (r == null) continue;
                        long a = Math.max(pos, start[k]), b = Math.min(pos + n, start[k] + len[k]); if (b <= a) continue;
                        int cnt = (int) (b - a); r.seek(44 + (a - start[k]) * 2); r.readFully(rb, 0, cnt * 2);
                        for (int i = 0; i < cnt; i++) mix[(int) (a - pos) + i] += (short) ((rb[2 * i] & 0xff) | (rb[2 * i + 1] << 8)) * vol[k];
                    }
                    ob.clear(); for (int i = 0; i < n; i++) ob.putShort((short) Math.max(-32768, Math.min(32767, Math.round(mix[i])))); o.write(ob.array(), 0, n * 2);
                }
                for (RandomAccessFile r : files) if (r != null) r.close();
            }
            return out;
        } catch (Exception e) { return null; }
    }
    private static long[] spans(JSONArray voice) {
        if (voice == null) return new long[0];
        long[] s = new long[voice.length() * 2];
        try { for (int k = 0; k < voice.length(); k++) { JSONObject v = voice.getJSONObject(k); s[2 * k] = v.getLong("t") * 1000L; s[2 * k + 1] = (v.getLong("t") + v.getLong("dur")) * 1000L; } } catch (Exception e) { }
        return s;
    }
    private static long[] shifted(long[] s, long by) { long[] r = new long[s.length]; for (int k = 0; k < s.length; k++) r[k] = s[k] - by; return r; }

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
                String s = f.optString("kind", "dip"); kind[k] = s.equals("in") ? 0 : s.equals("out") ? 1 : s.equals("white") ? 3 : s.equals("flash") ? 4 : 2;
            }
        }
        @Override public float[] getMatrix(long t, boolean useHdr) {
            float g = 1f, w = 0f;   // g: scale toward black; w: blend toward white
            for (int k = 0; k < at.length; k++) {
                float v = 1f;
                if (kind[k] == 0) { if (t < at[k] + dur[k]) v = Math.max(0f, (t - at[k]) / (float) dur[k]); }
                else if (kind[k] == 1) { if (t > at[k] - dur[k]) v = Math.max(0f, (at[k] - t) / (float) dur[k]); }
                else { long d = Math.abs(t - at[k]); if (d < dur[k]) v = d / (float) dur[k]; }
                if (kind[k] >= 3) w = Math.max(w, (1f - v) * (kind[k] == 4 ? 0.85f : 1f)); else g = Math.min(g, v);
            }
            float s = g * (1 - w);
            return new float[]{s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, w, w, w, 1};
        }
    }

    /** A soft dark edge, full frame, for the Vignette clip effect. */
    private static Bitmap vignette(int W, int H) {
        int w = Math.max(16, W / 2), h = Math.max(16, H / 2);   // drawn at half size, then scaled up (smooth anyway)
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        android.graphics.Canvas cv = new android.graphics.Canvas(b);
        android.graphics.Paint pt = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        // An ellipse the shape of the frame (like the preview's CSS radial-gradient "ellipse"), reaching the corners.
        float r = (float) (w / 2.0 * Math.sqrt(2));
        pt.setShader(new android.graphics.RadialGradient(w / 2f, h / 2f, r, new int[]{0x00000000, 0x00000000, 0xB8000000}, new float[]{0f, 0.45f, 1f}, android.graphics.Shader.TileMode.CLAMP));
        cv.save(); cv.scale(1f, h / (float) w, w / 2f, h / 2f); cv.drawRect(-w, -w * 2f, w * 2f, h + w * 2f, pt); cv.restore();
        return Bitmap.createScaledBitmap(b, W, H, true);
    }

    /**
     * Moves on the output timeline, the same numbers as edFx() in the page.
     * At the cuts (moves = [{t, d, kind}]): zoom punch, whip pan, slide up, spin, zoom through, shake.
     * Over whole clips (efx = [{t0, t1, kind}]): push (slow zoom in), pull (slow zoom out), drift (slow pan), mirror.
     * Matrix works in normalised coordinates (−1..1, y up); spin is done in square units so the picture isn't squashed.
     */
    static final class Moves implements MatrixTransformation {
        private final long[] at, dur; private final String[] kind;
        private final long[] e0, e1; private final String[] ek; private final float aspect;
        Moves(JSONArray a, JSONArray fx, float aspect) throws Exception {
            this.aspect = aspect;
            at = new long[a.length()]; dur = new long[a.length()]; kind = new String[a.length()];
            for (int k = 0; k < a.length(); k++) { JSONObject m = a.getJSONObject(k); at[k] = m.getLong("t") * 1000L; dur[k] = Math.max(1, m.getLong("d")) * 1000L; kind[k] = m.optString("kind", "zoom"); }
            e0 = new long[fx.length()]; e1 = new long[fx.length()]; ek = new String[fx.length()];
            for (int k = 0; k < fx.length(); k++) { JSONObject e = fx.getJSONObject(k); e0[k] = e.getLong("t0") * 1000L; e1[k] = e.getLong("t1") * 1000L; ek[k] = e.optString("kind"); }
        }
        @Override public Matrix getMatrix(long t) {
            Matrix m = new Matrix();
            float sc = 1f, tx = 0f, ty = 0f, rot = 0f, mx = 1f;
            for (int k = 0; k < e0.length; k++) {
                if (t < e0[k] || t >= e1[k]) continue;
                float u = (t - e0[k]) / (float) Math.max(1, e1[k] - e0[k]);
                switch (ek[k]) {
                    case "push": sc *= 1f + 0.12f * u; break;
                    case "pull": sc *= 1.12f - 0.12f * u; break;
                    case "drift": sc *= 1.12f; tx += -0.1f + 0.2f * u; break;
                    case "mirror": mx = -1f; break;
                }
            }
            for (int k = 0; k < at.length; k++) {
                long d = t - at[k]; if (Math.abs(d) >= dur[k]) continue;
                float u = 1f - Math.abs(d) / (float) dur[k], e = u * u, s = d < 0 ? -1f : 1f;   // u: 0 → 1 at the cut → 0
                float dm = d / 1000f;
                switch (kind[k]) {
                    case "whip": tx += s * 2.2f * e; break;
                    case "slide": ty += -s * 2.2f * e; break;
                    case "spin": rot += -s * 28f * e; sc *= 1f + 0.4f * e; break;
                    case "through": sc *= 1f + 0.9f * e; break;
                    case "shake": tx += 0.05f * u * (float) Math.sin(dm / 17f); ty += 0.04f * u * (float) Math.cos(dm / 23f); sc *= 1f + 0.06f * u; break;
                    default: sc *= 1f + 0.22f * e;
                }
            }
            m.postScale(sc * mx, sc);
            if (rot != 0f) { m.postScale(aspect, 1f); m.postRotate(-rot); m.postScale(1f / aspect, 1f); }   // clockwise on screen
            m.postTranslate(tx, ty);
            return m;
        }
    }

    /** Volume for a clip or the music, with an optional fade in at the start and fade out near the end (16-bit audio). */
    static final class Gain extends BaseAudioProcessor {
        private final float vol; private final long fadeInUs, fadeOutAtUs, fadeOutUs;
        private long frames; private int rate = 44100, channels = 2;
        private long[] duck = new long[0]; private float duckTo = 1f;
        Gain(float vol, long fadeInUs, long fadeOutAtUs, long fadeOutUs) { this.vol = vol; this.fadeInUs = fadeInUs; this.fadeOutAtUs = fadeOutAtUs; this.fadeOutUs = fadeOutUs; }
        /** Turn down to `to` (0..1) during the given [start,end,…] spans (µs, this item's own timeline), with 0.3 s ramps. */
        Gain duck(long[] spans, double to) { duck = spans == null ? new long[0] : spans; duckTo = (float) to; return this; }
        private float duckAt(long t) {
            float g = 1f;
            for (int k = 0; k + 1 < duck.length; k += 2) {
                long a = duck[k], b = duck[k + 1], R = 300_000;
                float v; if (t < a - R || t > b + R) v = 0; else if (t < a) v = (t - (a - R)) / (float) R; else if (t > b) v = ((b + R) - t) / (float) R; else v = 1;
                g = Math.min(g, 1f - v * (1f - duckTo));
            }
            return g;
        }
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
                if (duck.length > 0 && duckTo < 0.999f) g *= duckAt(tUs);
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
