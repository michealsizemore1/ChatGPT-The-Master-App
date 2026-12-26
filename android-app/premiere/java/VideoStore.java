package com.sizemore.premiere;

import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * 🎬 The video library (Dec 24 2026): every title lives in files/videos/<id>/ as title.json + pictures + video files.
 * title.json = {id, title, kind: movie | series | podcast, year, genre, rating, desc, poster (2:3), backdrop (16:9),
 * trailer, file + dur (a movie), seasons: [{n, title, episodes: [{title, file, dur, desc, thumb}]}] (a series or a video
 * podcast)}. Titles arrive as .movie / .show files (a zip holding title.json and the files) or as plain videos: a file
 * named like "Show S01E02 Title" joins that series, anything else becomes a movie with a frame from the video as its picture.
 * Nothing leaves the phone; the videos are never in the public repo.
 */
public class VideoStore {
    static File root(Context c) { File d = new File(c.getFilesDir(), "videos"); d.mkdirs(); return d; }
    static final String[] VID = {".mp4", ".m4v", ".mkv", ".webm", ".mov", ".3gp"};
    static boolean isVideo(String n) { n = n.toLowerCase(java.util.Locale.US); for (String e : VID) if (n.endsWith(e)) return true; return false; }
    static final Pattern EP = Pattern.compile("^(.*?)[ ._-]+[Ss](\\d{1,2})[ ._-]?[Ee](\\d{1,3})[ ._-]*(.*)$");

    // synchronized (Dec 25 2026): two .show files added close together each merged into the same old copy and the second
    // overwrote the first, so an episode vanished (owner: Episodes 4 and 6 missing). One import at a time.
    static synchronized String importUris(Context c, List<Uri> us) {
        int n = 0; String last = "", err = ""; JSONArray ids = new JSONArray();
        for (Uri u : us) {
            try {
                String name = displayName(c, u);
                File tmp = new File(c.getCacheDir(), "in-" + System.nanoTime());
                try (InputStream in = c.getContentResolver().openInputStream(u); OutputStream os = new FileOutputStream(tmp)) { copy(in, os); }
                JSONObject r = isZip(tmp) ? importPack(c, tmp, name) : importVideo(c, tmp, name);
                n++; last = r.optString("title"); ids.put(r.optString("id")); tmp.delete();
            } catch (Exception e) { err = String.valueOf(e.getMessage()); }
        }
        try {
            if (n == 0) return new JSONObject().put("ok", false).put("error", err.isEmpty() ? "nothing to add" : err).toString();
            return new JSONObject().put("ok", true).put("msg", n == 1 ? "Added \u201c" + last + "\u201d" : "Added " + n + " videos").put("ids", ids).put("err", err).toString();
        } catch (Exception e) { return "{\"ok\":false}"; }
    }
    static boolean isZip(File f) {
        try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[4]; return in.read(b) == 4 && b[0] == 'P' && b[1] == 'K' && b[2] == 3 && b[3] == 4; } catch (Exception e) { return false; }
    }

    /** A .movie / .show file: unzip (paths checked), read title.json, fill in lengths, swap it in. */
    static JSONObject importPack(Context c, File zip, String name) throws Exception {
        File tmp = new File(root(c), ".in-" + System.nanoTime()); tmp.mkdirs();
        String base = tmp.getCanonicalPath() + File.separator; String inner = "";
        try (ZipInputStream z = new ZipInputStream(new FileInputStream(zip))) {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null) {
                if (e.isDirectory()) continue;
                File out = new File(tmp, e.getName());
                if (!out.getCanonicalPath().startsWith(base)) throw new Exception("bad file inside");
                out.getParentFile().mkdirs();
                try (OutputStream os = new FileOutputStream(out)) { copy(z, os); }
                if (out.getName().equals("title.json")) inner = e.getName().substring(0, e.getName().length() - "title.json".length());
            }
        }
        File dir = inner.isEmpty() ? tmp : new File(tmp, inner);
        File tj = new File(dir, "title.json"); JSONObject t;
        if (tj.isFile()) t = new JSONObject(read(tj));
        else {   // a zip of videos: one series, episodes in name order
            t = new JSONObject().put("title", stem(name)).put("kind", "series");
            JSONArray eps = new JSONArray(); File[] fs = dir.listFiles();
            if (fs != null) { java.util.Arrays.sort(fs); for (File f : fs) if (isVideo(f.getName())) eps.put(new JSONObject().put("title", stem(f.getName())).put("file", f.getName())); }
            if (eps.length() == 0) { deleteTree(tmp); throw new Exception("no videos inside"); }
            t.put("seasons", new JSONArray().put(new JSONObject().put("n", 1).put("episodes", eps)));
        }
        fill(dir, t);
        String id = safe(t.optString("id", "")); if (id.isEmpty()) id = "t-" + Integer.toHexString((t.optString("kind") + "|" + t.optString("title")).hashCode());
        t.put("id", id).put("added", System.currentTimeMillis());
        File dst0 = new File(root(c), id);
        if ("series".equals(t.optString("kind")) && new File(dst0, "title.json").isFile()) mergeEpisodes(dst0, dir, t);
        try (OutputStream os = new FileOutputStream(tj)) { os.write(t.toString().getBytes("UTF-8")); }
        File dst = new File(root(c), id); deleteTree(dst);
        if (!dir.renameTo(dst)) throw new Exception("couldn't save it");
        if (dir != tmp) deleteTree(tmp);
        return new JSONObject().put("id", id).put("title", t.optString("title"));
    }
    /** A weekly/new-episode .show (Dec 24 2026): episodes already on the phone stay (files, thumbnails, subtitles) unless the
     *  new file brings an episode with the same file name; seasons are matched by number and episodes kept in file-name order. */
    static void mergeEpisodes(File old, File dir, JSONObject t) {
        try {
            JSONObject o = new JSONObject(read(new File(old, "title.json")));
            JSONArray ns = t.optJSONArray("seasons"); if (ns == null) { ns = new JSONArray(); t.put("seasons", ns); }
            java.util.HashSet<String> have = new java.util.HashSet<>();
            for (int i = 0; i < ns.length(); i++) { JSONArray es = ns.getJSONObject(i).optJSONArray("episodes"); if (es != null) for (int k = 0; k < es.length(); k++) have.add(es.getJSONObject(k).optString("file")); }
            JSONArray os = o.optJSONArray("seasons"); if (os == null) return;
            for (int i = 0; i < os.length(); i++) {
                JSONObject so = os.getJSONObject(i); JSONArray es = so.optJSONArray("episodes"); if (es == null) continue;
                JSONObject target = null;
                for (int j = 0; j < ns.length(); j++) if (ns.getJSONObject(j).optInt("n") == so.optInt("n")) target = ns.getJSONObject(j);
                for (int k = 0; k < es.length(); k++) {
                    JSONObject e = es.getJSONObject(k); String fn = e.optString("file");
                    if (fn.isEmpty() || have.contains(fn) || fn.contains("/") || fn.contains("..")) continue;
                    File src = new File(old, fn); if (!src.isFile() || !src.renameTo(new File(dir, fn))) continue;
                    for (String key : new String[]{"thumb", "subs"}) { String a = e.optString(key, ""); if (a.isEmpty() || a.contains("/") || a.contains("..")) continue;
                        File f = new File(old, a); File d = new File(dir, a); if (f.isFile() && !d.exists()) f.renameTo(d); }
                    if (target == null) { target = new JSONObject(so.toString()).put("episodes", new JSONArray()); ns.put(target); }
                    target.getJSONArray("episodes").put(e); have.add(fn);
                }
                if (target != null) {
                    JSONArray te = target.getJSONArray("episodes"); java.util.List<JSONObject> l = new java.util.ArrayList<>();
                    for (int k = 0; k < te.length(); k++) l.add(te.getJSONObject(k));
                    l.sort((a, b) -> a.optString("file").compareTo(b.optString("file"))); target.put("episodes", new JSONArray(l));
                }
            }
        } catch (Exception ignored) { }
    }
    /** Lengths for every video and a picture taken from the video where there's none. */
    static void fill(File dir, JSONObject t) throws Exception {
        if (t.has("file")) { File f = new File(dir, t.getString("file")); if (t.optLong("dur") <= 0) t.put("dur", duration(f));
            if (!t.has("backdrop") && frame(f, new File(dir, "backdrop.jpg"))) t.put("backdrop", "backdrop.jpg"); }
        JSONArray ss = t.optJSONArray("seasons");
        if (ss != null) for (int i = 0; i < ss.length(); i++) {
            JSONArray es = ss.getJSONObject(i).optJSONArray("episodes"); if (es == null) continue;
            for (int k = 0; k < es.length(); k++) { JSONObject e = es.getJSONObject(k); File f = new File(dir, e.getString("file"));
                if (e.optLong("dur") <= 0) e.put("dur", duration(f));
                if (!e.has("thumb")) { String th = "th-" + (i + 1) + "-" + (k + 1) + ".jpg"; if (frame(f, new File(dir, th))) e.put("thumb", th); }
                if (!t.has("backdrop") && e.has("thumb")) t.put("backdrop", e.getString("thumb")); }
        }
    }

    /** One video file: "Show S01E02 Title" joins that series; anything else becomes a movie. */
    static JSONObject importVideo(Context c, File f, String name) throws Exception {
        String title = stem(name); String tagTitle = null;
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try { m.setDataSource(f.getAbsolutePath()); if (m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO) == null) throw new Exception("not a video");
            tagTitle = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE); } finally { try { m.release(); } catch (Exception ignored) { } }
        if (!isVideo(name)) name = name + ".mp4";
        String fn = safeFile(name);
        Matcher em = EP.matcher(stem(name));
        if (em.matches() && !em.group(1).trim().isEmpty()) {
            String show = em.group(1).replace('.', ' ').replace('_', ' ').trim(); int sn = Integer.parseInt(em.group(2)), en = Integer.parseInt(em.group(3));
            String et = em.group(4).replace('.', ' ').replace('_', ' ').trim(); if (et.isEmpty()) et = "Episode " + en;
            String id = "t-" + Integer.toHexString(("series|" + show).hashCode());
            File d = new File(root(c), id); d.mkdirs(); File tj = new File(d, "title.json");
            JSONObject t = tj.isFile() ? new JSONObject(read(tj)) : new JSONObject().put("id", id).put("title", show).put("kind", "series").put("seasons", new JSONArray()).put("added", System.currentTimeMillis());
            JSONArray ss = t.getJSONArray("seasons"); JSONObject season = null;
            for (int i = 0; i < ss.length(); i++) if (ss.getJSONObject(i).optInt("n") == sn) season = ss.getJSONObject(i);
            if (season == null) { season = new JSONObject().put("n", sn).put("episodes", new JSONArray()); ss.put(season); }
            JSONArray es = season.getJSONArray("episodes"), ne = new JSONArray();
            for (int k = 0; k < es.length(); k++) if (!es.getJSONObject(k).optString("file").equals(fn)) ne.put(es.get(k));
            File dst = new File(d, fn); dst.delete(); if (!f.renameTo(dst)) { try (InputStream in = new FileInputStream(f); OutputStream os = new FileOutputStream(dst)) { copy(in, os); } }
            JSONObject e = new JSONObject().put("title", et).put("file", fn).put("n", en).put("dur", duration(dst));
            String th = "th-" + sn + "-" + en + ".jpg"; if (frame(dst, new File(d, th))) e.put("thumb", th);
            ne.put(e);
            java.util.List<JSONObject> l = new java.util.ArrayList<>(); for (int k = 0; k < ne.length(); k++) l.add(ne.getJSONObject(k));
            java.util.Collections.sort(l, (x, y) -> Integer.compare(x.optInt("n", 999), y.optInt("n", 999))); season.put("episodes", new JSONArray(l));
            java.util.List<JSONObject> sl = new java.util.ArrayList<>(); for (int i = 0; i < ss.length(); i++) sl.add(ss.getJSONObject(i));
            java.util.Collections.sort(sl, (x, y) -> Integer.compare(x.optInt("n"), y.optInt("n"))); t.put("seasons", new JSONArray(sl));
            if (!t.has("backdrop") && e.has("thumb")) t.put("backdrop", e.getString("thumb"));
            try (OutputStream os = new FileOutputStream(tj)) { os.write(t.toString().getBytes("UTF-8")); }
            return new JSONObject().put("id", id).put("title", show + " \u00b7 " + et);
        }
        if (tagTitle != null && !tagTitle.trim().isEmpty()) title = tagTitle.trim();
        String id = "t-" + Integer.toHexString(("movie|" + title).hashCode());
        File d = new File(root(c), id); deleteTree(d); d.mkdirs();
        File dst = new File(d, fn); if (!f.renameTo(dst)) { try (InputStream in = new FileInputStream(f); OutputStream os = new FileOutputStream(dst)) { copy(in, os); } }
        JSONObject t = new JSONObject().put("id", id).put("title", title).put("kind", "movie").put("file", fn).put("dur", duration(dst)).put("added", System.currentTimeMillis());
        if (frame(dst, new File(d, "backdrop.jpg"))) t.put("backdrop", "backdrop.jpg");
        try (OutputStream os = new FileOutputStream(new File(d, "title.json"))) { os.write(t.toString().getBytes("UTF-8")); }
        return new JSONObject().put("id", id).put("title", title);
    }

    static String list(Context c) {
        JSONArray out = new JSONArray(); File[] ds = root(c).listFiles();
        if (ds != null) for (File d : ds) {
            if (!d.isDirectory() || d.getName().startsWith(".")) continue;
            try { JSONObject t = new JSONObject(read(new File(d, "title.json")));
                t.put("id", d.getName()).put("dir", "file://" + d.getAbsolutePath() + "/").put("v", new File(d, "title.json").lastModified()); out.put(t); } catch (Exception ignored) { }
        }
        return out.toString();
    }
    static boolean writeJson(Context c, String id, String json) {
        try { File d = new File(root(c), safe(id)); if (!d.isDirectory()) return false; new JSONObject(json);
            try (OutputStream os = new FileOutputStream(new File(d, "title.json"))) { os.write(json.getBytes("UTF-8")); } return true; } catch (Exception e) { return false; }
    }
    /** A new poster/backdrop picture chosen in the app (name = poster.jpg or backdrop.jpg). */
    static boolean setImage(Context c, String id, String name, String b64) {
        try { File d = new File(root(c), safe(id)); if (!d.isDirectory() || !(name.equals("poster.jpg") || name.equals("backdrop.jpg"))) return false;
            try (OutputStream os = new FileOutputStream(new File(d, name))) { os.write(Base64.decode(b64, Base64.DEFAULT)); }
            JSONObject t = new JSONObject(read(new File(d, "title.json"))); t.put(name.startsWith("poster") ? "poster" : "backdrop", name);
            try (OutputStream os = new FileOutputStream(new File(d, "title.json"))) { os.write(t.toString().getBytes("UTF-8")); } return true; } catch (Exception e) { return false; }
    }
    /** Deletes named files inside one title's folder (an episode's video, thumbnail, subtitles); names must stay inside it. */
    static boolean deleteFiles(Context c, String id, String namesJson) {
        try { File d = new File(root(c), safe(id)); String base = d.getCanonicalPath() + File.separator; org.json.JSONArray a = new org.json.JSONArray(namesJson); boolean ok = true;
            for (int i = 0; i < a.length(); i++) { File f = new File(d, a.getString(i)); if (!f.getCanonicalPath().startsWith(base)) continue; if (f.isFile() && !f.delete()) ok = false; }
            return ok; } catch (Exception e) { return false; }
    }
    static boolean delete(Context c, String id) { File d = new File(root(c), safe(id)); deleteTree(d); return !d.exists(); }

    static long duration(File f) {
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try { m.setDataSource(f.getAbsolutePath()); String v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION); return v == null ? 0 : Long.parseLong(v); }
        catch (Exception e) { return 0; } finally { try { m.release(); } catch (Exception ignored) { } }
    }
    /** A frame from 15 % into the video, 960 px wide, as a JPEG. */
    static boolean frame(File f, File out) {
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try { m.setDataSource(f.getAbsolutePath()); long d = Long.parseLong(m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
            Bitmap b = m.getFrameAtTime(d * 150L, MediaMetadataRetriever.OPTION_CLOSEST_SYNC); if (b == null) return false;
            if (b.getWidth() > 960) b = Bitmap.createScaledBitmap(b, 960, Math.round(960f * b.getHeight() / b.getWidth()), true);
            try (OutputStream os = new FileOutputStream(out)) { b.compress(Bitmap.CompressFormat.JPEG, 86, os); } return true;
        } catch (Exception e) { return false; } finally { try { m.release(); } catch (Exception ignored) { } }
    }
    static String displayName(Context c, Uri u) {
        try (Cursor q = c.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (q != null && q.moveToFirst()) { String n = q.getString(0); if (n != null) return n; } } catch (Exception ignored) { }
        String p = u.getLastPathSegment(); return p == null ? "video" : p.substring(p.lastIndexOf('/') + 1);
    }
    static String stem(String n) { int i = n.lastIndexOf('.'); String s = i > 0 ? n.substring(0, i) : n; return s.replace('_', ' ').trim(); }
    static String safe(String id) { return id == null ? "" : id.replaceAll("[^a-zA-Z0-9_-]", ""); }
    static String safeFile(String n) { String s = n.replaceAll("[\\\\/:*?\"<>|]", "_").trim(); return s.isEmpty() || s.startsWith(".") ? "video" + s : s; }
    static void copy(InputStream in, OutputStream os) throws java.io.IOException { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) os.write(b, 0, n); }
    static String read(File f) throws Exception { try (InputStream in = new FileInputStream(f)) { java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); copy(in, bo); return bo.toString("UTF-8"); } }
    static void deleteTree(File f) { if (f == null || !f.exists()) return; File[] k = f.listFiles(); if (k != null) for (File x : k) deleteTree(x); f.delete(); }
}
