package com.sizemore.encore;

import android.content.Context;
import android.database.Cursor;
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
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * 💿 The music library (Dec 24 2026): every album lives in files/music/<id>/ as album.json + cover + the song files.
 * album.json = {id, title, artist, year, genre, about, cover, tracks:[{title, file, dur (ms), lyrics?, artist?, style?}]}.
 * Music arrives as .album files (a zip holding album.json, the cover and the songs: made for the owner's AI albums) or as
 * plain song files (mp3, m4a, wav, flac, ogg): their tags (title, artist, album, track, picture) put them in an album.
 * Nothing leaves the phone; the music is never in the public repo.
 */
public class MusicStore {
    static File root(Context c) { File d = new File(c.getFilesDir(), "music"); d.mkdirs(); return d; }
    static final String[] AUDIO = {".mp3", ".m4a", ".aac", ".wav", ".flac", ".ogg", ".opus"};
    static boolean isAudio(String n) { n = n.toLowerCase(java.util.Locale.US); for (String e : AUDIO) if (n.endsWith(e)) return true; return false; }

    // synchronized (Dec 25 2026): two .show files added close together each merged into the same old copy and the second
    // overwrote the first, so an episode vanished (owner: Episodes 4 and 6 missing). One import at a time.
    static synchronized String importUris(Context c, List<Uri> us) {
        int albums = 0, songs = 0; String last = "", err = ""; JSONArray ids = new JSONArray();
        for (Uri u : us) {
            try {
                String name = displayName(c, u);
                File tmp = new File(c.getCacheDir(), "in-" + System.nanoTime());
                try (InputStream in = c.getContentResolver().openInputStream(u); OutputStream os = new FileOutputStream(tmp)) { copy(in, os); }
                if (isZip(tmp)) { JSONObject r = importAlbum(c, tmp); albums++; songs += r.optInt("n"); last = r.optString("title"); ids.put(r.optString("id")); }
                else { JSONObject r = importSong(c, tmp, name); songs++; last = r.optString("title"); ids.put(r.optString("id")); }
                tmp.delete();
            } catch (Exception e) { err = String.valueOf(e.getMessage()); }
        }
        try {
            if (albums == 0 && songs == 0) return new JSONObject().put("ok", false).put("error", err.isEmpty() ? "nothing to add" : err).toString();
            String msg = albums == 1 && us.size() == 1 ? "Added the album \u201c" + last + "\u201d" : songs == 1 ? "Added \u201c" + last + "\u201d" : "Added " + songs + " songs";
            return new JSONObject().put("ok", true).put("msg", msg).put("ids", ids).put("err", err).toString();
        } catch (Exception e) { return "{\"ok\":false}"; }
    }

    static boolean isZip(File f) {
        try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[4]; return in.read(b) == 4 && b[0] == 'P' && b[1] == 'K' && b[2] == 3 && b[3] == 4; } catch (Exception e) { return false; }
    }

    /** An .album file: unzip into a temp folder (paths checked), read album.json, fill missing durations, swap it in. */
    static JSONObject importAlbum(Context c, File zip) throws Exception {
        File tmp = new File(root(c), ".in-" + System.nanoTime()); tmp.mkdirs();
        String base = tmp.getCanonicalPath() + File.separator; String inner = "";
        try (ZipInputStream z = new ZipInputStream(new FileInputStream(zip))) {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null) {
                if (e.isDirectory()) continue;
                File out = new File(tmp, e.getName());
                if (!out.getCanonicalPath().startsWith(base)) throw new Exception("bad file inside the album");
                out.getParentFile().mkdirs();
                try (OutputStream os = new FileOutputStream(out)) { copy(z, os); }
                if (out.getName().equals("album.json")) inner = e.getName().substring(0, e.getName().length() - "album.json".length());
            }
        }
        File dir = inner.isEmpty() ? tmp : new File(tmp, inner);
        File aj = new File(dir, "album.json");
        JSONObject a;
        if (aj.isFile()) a = new JSONObject(read(aj));
        else {   // a plain zip of songs: make an album of them
            a = new JSONObject().put("title", zip.getName()).put("artist", "").put("tracks", new JSONArray());
            File[] fs = dir.listFiles(); if (fs != null) { java.util.Arrays.sort(fs); for (File f : fs) if (isAudio(f.getName())) a.getJSONArray("tracks").put(new JSONObject().put("title", stem(f.getName())).put("file", f.getName())); }
        }
        JSONArray t = a.optJSONArray("tracks"); if (t == null || t.length() == 0) { deleteTree(tmp); throw new Exception("the album has no songs"); }
        for (int k = 0; k < t.length(); k++) {
            JSONObject s = t.getJSONObject(k);
            if (s.optLong("dur", 0) <= 0) s.put("dur", duration(new File(dir, s.getString("file"))));
        }
        String id = safe(a.optString("id", "")); if (id.isEmpty()) id = "al-" + Integer.toHexString((a.optString("artist") + "|" + a.optString("title")).hashCode());
        a.put("id", id).put("added", System.currentTimeMillis());
        File dst = new File(root(c), id);
        // A weekly show (Dec 24 2026): a .podcast with only the newest episode(s) ADDS them to the show already here —
        // earlier episodes (files + entries) are kept unless the new file has an episode with the same file name.
        if ("podcast".equals(a.optString("kind")) && new File(dst, "album.json").isFile()) try {
            JSONObject old = new JSONObject(read(new File(dst, "album.json")));
            java.util.HashSet<String> have = new java.util.HashSet<>();
            for (int k = 0; k < t.length(); k++) have.add(t.getJSONObject(k).optString("file"));
            JSONArray ot = old.optJSONArray("tracks"); if (ot == null) ot = new JSONArray();
            for (int k = 0; k < ot.length(); k++) {
                JSONObject s = ot.getJSONObject(k); String fn = s.optString("file");
                if (fn.isEmpty() || have.contains(fn) || fn.contains("/") || fn.contains("..")) continue;
                File src = new File(dst, fn); if (!src.isFile()) continue;
                if (!src.renameTo(new File(dir, fn))) continue;
                t.put(s); have.add(fn);
            }
        } catch (Exception ignored) { }
        try (OutputStream os = new FileOutputStream(aj)) { os.write(a.toString().getBytes("UTF-8")); }
        deleteTree(dst);
        if (!dir.renameTo(dst)) throw new Exception("couldn't save the album");
        if (dir != tmp) deleteTree(tmp);
        return new JSONObject().put("id", id).put("title", a.optString("title")).put("n", t.length());
    }

    /** One song file: its tags decide the album (or "Singles"); the embedded picture becomes the cover if there's none. */
    static JSONObject importSong(Context c, File f, String name) throws Exception {
        if (!isAudio(name)) {   // shared without an extension: trust the tags
            MediaMetadataRetriever m = new MediaMetadataRetriever();
            try { m.setDataSource(f.getAbsolutePath()); if (m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) == null) throw new Exception("not a song or .album file"); } finally { try { m.release(); } catch (Exception ignored) { } }
            name = name + ".mp3";
        }
        String title = stem(name), artist = "", album = "", year = "", genre = ""; int no = 0; long dur = 0; byte[] pic = null;
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try {
            m.setDataSource(f.getAbsolutePath());
            String v;
            if ((v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE)) != null && !v.trim().isEmpty()) title = v.trim();
            if ((v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST)) != null) artist = v.trim();
            if ((v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUMARTIST)) != null && artist.isEmpty()) artist = v.trim();
            if ((v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM)) != null) album = v.trim();
            if ((v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_YEAR)) != null) year = v.trim();
            if ((v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_GENRE)) != null) genre = v.trim();
            if ((v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_CD_TRACK_NUMBER)) != null) try { no = Integer.parseInt(v.split("/")[0].trim()); } catch (Exception ignored) { }
            if ((v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)) != null) dur = Long.parseLong(v);
            pic = m.getEmbeddedPicture();
        } catch (Exception ignored) { } finally { try { m.release(); } catch (Exception ignored) { } }
        if (album.isEmpty()) album = "Singles";
        String id = "al-" + Integer.toHexString(((album.equals("Singles") ? "" : artist) + "|" + album).hashCode());
        File d = new File(root(c), id); d.mkdirs();
        File aj = new File(d, "album.json");
        JSONObject a = aj.isFile() ? new JSONObject(read(aj)) : new JSONObject().put("id", id).put("title", album).put("artist", album.equals("Singles") ? "" : artist)
            .put("year", year).put("genre", genre).put("tracks", new JSONArray()).put("added", System.currentTimeMillis());
        String fn = safeFile(name);
        JSONArray t = a.getJSONArray("tracks"); JSONArray nt = new JSONArray();
        for (int k = 0; k < t.length(); k++) if (!t.getJSONObject(k).optString("file").equals(fn)) nt.put(t.get(k));
        JSONObject s = new JSONObject().put("title", title).put("file", fn).put("dur", dur).put("n", no);
        if (!artist.isEmpty() && !artist.equals(a.optString("artist"))) s.put("artist", artist);
        nt.put(s);
        // keep tag track numbers in order (untagged ones at the end in the order added)
        java.util.List<JSONObject> l = new java.util.ArrayList<>(); for (int k = 0; k < nt.length(); k++) l.add(nt.getJSONObject(k));
        java.util.Collections.sort(l, (x, y) -> Integer.compare(x.optInt("n", 0) == 0 ? 9999 : x.optInt("n"), y.optInt("n", 0) == 0 ? 9999 : y.optInt("n")));
        a.put("tracks", new JSONArray(l));
        File dst = new File(d, fn); dst.delete();
        if (!f.renameTo(dst)) { try (InputStream in = new FileInputStream(f); OutputStream os = new FileOutputStream(dst)) { copy(in, os); } }
        if (pic != null && !a.has("cover")) { try (OutputStream os = new FileOutputStream(new File(d, "cover.jpg"))) { os.write(pic); } a.put("cover", "cover.jpg"); }
        try (OutputStream os = new FileOutputStream(aj)) { os.write(a.toString().getBytes("UTF-8")); }
        return new JSONObject().put("id", id).put("title", title);
    }

    /** [album.json + dir (file:// URL) + coverUrl] for every album. */
    static String list(Context c) {
        JSONArray out = new JSONArray();
        File[] ds = root(c).listFiles();
        if (ds != null) for (File d : ds) {
            if (!d.isDirectory() || d.getName().startsWith(".")) continue;
            try {
                JSONObject a = new JSONObject(read(new File(d, "album.json")));
                a.put("id", d.getName()).put("dir", "file://" + d.getAbsolutePath() + "/").put("path", d.getAbsolutePath() + "/");
                if (a.has("cover")) a.put("coverUrl", "file://" + new File(d, a.getString("cover")).getAbsolutePath() + "?v=" + new File(d, a.getString("cover")).lastModified());
                out.put(a);
            } catch (Exception ignored) { }
        }
        return out.toString();
    }

    static boolean writeJson(Context c, String id, String json) {
        try {
            File d = new File(root(c), safe(id)); if (!d.isDirectory()) return false;
            new JSONObject(json);
            try (OutputStream os = new FileOutputStream(new File(d, "album.json"))) { os.write(json.getBytes("UTF-8")); }
            return true;
        } catch (Exception e) { return false; }
    }
    static boolean setCover(Context c, String id, String b64) {
        try {
            File d = new File(root(c), safe(id)); if (!d.isDirectory()) return false;
            try (OutputStream os = new FileOutputStream(new File(d, "cover.jpg"))) { os.write(Base64.decode(b64, Base64.DEFAULT)); }
            JSONObject a = new JSONObject(read(new File(d, "album.json"))); a.put("cover", "cover.jpg");
            try (OutputStream os = new FileOutputStream(new File(d, "album.json"))) { os.write(a.toString().getBytes("UTF-8")); }
            return true;
        } catch (Exception e) { return false; }
    }
    static boolean delete(Context c, String id) { File d = new File(root(c), safe(id)); deleteTree(d); return !d.exists(); }
    static boolean deleteTrack(Context c, String id, String file) {
        try {
            File d = new File(root(c), safe(id)); File aj = new File(d, "album.json");
            JSONObject a = new JSONObject(read(aj)); JSONArray t = a.getJSONArray("tracks"), nt = new JSONArray();
            for (int k = 0; k < t.length(); k++) if (!t.getJSONObject(k).optString("file").equals(file)) nt.put(t.get(k));
            new File(d, safeFile(file)).delete();
            if (nt.length() == 0) { deleteTree(d); return true; }
            a.put("tracks", nt);
            try (OutputStream os = new FileOutputStream(aj)) { os.write(a.toString().getBytes("UTF-8")); }
            return true;
        } catch (Exception e) { return false; }
    }

    static long duration(File f) {
        MediaMetadataRetriever m = new MediaMetadataRetriever();
        try { m.setDataSource(f.getAbsolutePath()); String v = m.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION); return v == null ? 0 : Long.parseLong(v); }
        catch (Exception e) { return 0; } finally { try { m.release(); } catch (Exception ignored) { } }
    }
    static String displayName(Context c, Uri u) {
        try (Cursor q = c.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (q != null && q.moveToFirst()) { String n = q.getString(0); if (n != null) return n; }
        } catch (Exception ignored) { }
        String p = u.getLastPathSegment(); return p == null ? "song" : p.substring(p.lastIndexOf('/') + 1);
    }
    static String stem(String n) { int i = n.lastIndexOf('.'); String s = i > 0 ? n.substring(0, i) : n; return s.replaceFirst("^\\d{1,2}[ ._-]+", "").replace('_', ' ').trim(); }
    static String safe(String id) { return id == null ? "" : id.replaceAll("[^a-zA-Z0-9_-]", ""); }
    static String safeFile(String n) { String s = n.replaceAll("[\\\\/:*?\"<>|]", "_").trim(); return s.isEmpty() || s.startsWith(".") ? "song" + s : s; }
    static void copy(InputStream in, OutputStream os) throws java.io.IOException { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) os.write(b, 0, n); }
    static String read(File f) throws Exception {
        try (InputStream in = new FileInputStream(f)) { java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); copy(in, bo); return bo.toString("UTF-8"); }
    }
    static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] k = f.listFiles(); if (k != null) for (File x : k) deleteTree(x);
        f.delete();
    }
}
