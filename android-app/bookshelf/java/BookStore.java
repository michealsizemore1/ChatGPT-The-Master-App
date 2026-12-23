package com.sizemore.bookshelf;

import android.content.Context;
import android.net.Uri;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * 📚 The books on this phone. A book arrives as a ".book" file (a zip: book.json + cover + pictures + chapter audio)
 * picked from Downloads; it's unpacked into files/books/<id>/ — never into the page's storage, so the big audio
 * files stay out of the all-apps backup (only highlights, notes and reading positions are backed up).
 */
public class BookStore {
    static File root(Context c) { File d = new File(c.getFilesDir(), "books"); d.mkdirs(); return d; }

    /** Unpacks a .book file. Returns {"ok":true,"id":...,"title":...} or {"ok":false,"error":...}. */
    static String importUri(Context c, Uri uri) {
        File tmp = new File(root(c), ".incoming");
        deleteTree(tmp); tmp.mkdirs();
        try (InputStream raw = c.getContentResolver().openInputStream(uri);
             ZipInputStream z = new ZipInputStream(new BufferedInputStream(raw))) {
            ZipEntry e; byte[] buf = new byte[65536]; int files = 0;
            String base = tmp.getCanonicalPath() + File.separator;
            while ((e = z.getNextEntry()) != null) {
                File out = new File(tmp, e.getName());
                if (!out.getCanonicalPath().startsWith(base)) continue;   // no paths outside the book's folder
                if (e.isDirectory()) { out.mkdirs(); continue; }
                out.getParentFile().mkdirs();
                try (OutputStream os = new FileOutputStream(out)) { int n; while ((n = z.read(buf)) > 0) os.write(buf, 0, n); }
                files++;
            }
            File bj = new File(tmp, "book.json");
            if (files == 0 || !bj.isFile()) throw new Exception("That file isn't a book made for Bookshelf.");
            JSONObject b = new JSONObject(read(bj));
            String id = b.optString("id", "").replaceAll("[^a-zA-Z0-9_-]", "");
            if (id.isEmpty()) id = "book" + System.currentTimeMillis();
            File dst = new File(root(c), id);
            deleteTree(dst);
            if (!tmp.renameTo(dst)) throw new Exception("Couldn't save the book.");
            return new JSONObject().put("ok", true).put("id", id).put("title", b.optString("title")).toString();
        } catch (Exception ex) {
            deleteTree(tmp);
            try { return new JSONObject().put("ok", false).put("error", String.valueOf(ex.getMessage())).toString(); } catch (Exception e2) { return "{\"ok\":false}"; }
        }
    }

    /** [{id, title, author, series, cover (file:// URL), dir, audio:true/false}] */
    static String list(Context c) {
        JSONArray a = new JSONArray();
        File[] ds = root(c).listFiles();
        if (ds != null) for (File d : ds) {
            if (!d.isDirectory() || d.getName().startsWith(".")) continue;
            try {
                JSONObject b = new JSONObject(read(new File(d, "book.json")));
                JSONObject o = new JSONObject().put("id", d.getName()).put("title", b.optString("title")).put("author", b.optString("author"))
                    .put("series", b.optString("series")).put("dir", "file://" + d.getAbsolutePath() + "/")
                    .put("cover", b.has("cover") ? "file://" + new File(d, b.getString("cover")).getAbsolutePath() : "")
                    .put("trailer", b.has("trailer") ? "file://" + new File(d, b.getString("trailer")).getAbsolutePath() : "")
                    .put("added", d.lastModified()).put("shelf", b.optString("shelf")).put("nch", b.has("chapters") ? b.getJSONArray("chapters").length() : 0);
                boolean audio = false; JSONArray ch = b.optJSONArray("chapters");
                if (ch != null) for (int i = 0; i < ch.length(); i++) if (ch.getJSONObject(i).has("audio")) audio = true;
                a.put(o.put("audio", audio));
            } catch (Exception ignored) { }
        }
        return a.toString();
    }

    static String bookJson(Context c, String id) {
        try { return read(new File(new File(root(c), safe(id)), "book.json")); } catch (Exception e) { return ""; }
    }
    static String dir(Context c, String id) { return new File(root(c), safe(id)).getAbsolutePath() + "/"; }
    static boolean delete(Context c, String id) { File d = new File(root(c), safe(id)); deleteTree(d); return !d.exists(); }

    static String safe(String id) { return id == null ? "" : id.replaceAll("[^a-zA-Z0-9_-]", ""); }
    static String read(File f) throws Exception {
        try (InputStream in = new FileInputStream(f)) {
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] b = new byte[65536]; int n;
            while ((n = in.read(b)) > 0) bo.write(b, 0, n);
            return bo.toString("UTF-8");
        }
    }
    static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] k = f.listFiles(); if (k != null) for (File x : k) deleteTree(x);
        f.delete();
    }
}
