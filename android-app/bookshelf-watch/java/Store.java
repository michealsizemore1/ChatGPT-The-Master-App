package com.sizemore.bookshelf;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Books on the watch: files/books/<id>/{book.json, cover.jpg, 01.mp3 …}; listening spots in prefs "pos" as {c, ms, at}. */
final class Store {
    private Store() { }

    static File root(Context c) { File d = new File(c.getFilesDir(), "books"); d.mkdirs(); return d; }
    static File incoming(Context c) { return new File(c.getFilesDir(), "incoming.bin"); }
    static String safe(String id) { return id == null ? "" : id.replaceAll("[^a-zA-Z0-9_-]", ""); }
    static File dir(Context c, String id) { return new File(root(c), safe(id)); }

    static JSONObject book(Context c, String id) {
        try { return new JSONObject(read(new File(dir(c, id), "book.json"))); } catch (Exception e) { return null; }
    }

    /** Newest-listened first. Each: the book.json plus pct (0–100) and at (last listened). */
    static JSONArray books(Context c) {
        java.util.List<JSONObject> out = new java.util.ArrayList<>();
        File[] ds = root(c).listFiles();
        if (ds != null) for (File d : ds) {
            if (!d.isDirectory() || d.getName().startsWith(".")) continue;
            try {
                JSONObject b = new JSONObject(read(new File(d, "book.json")));
                JSONObject p = pos(c, b.getString("id"));
                b.put("pct", pct(b, p)); b.put("at", p.optLong("at", b.optLong("sent", 0) / 10));
                out.add(b);
            } catch (Exception ignored) { }
        }
        out.sort((a, b) -> Long.compare(b.optLong("at"), a.optLong("at")));
        JSONArray a = new JSONArray(); for (JSONObject o : out) a.put(o); return a;
    }

    static int pct(JSONObject b, JSONObject p) {
        JSONArray ch = b.optJSONArray("chapters"); if (ch == null) return 0;
        long total = 0, done = 0; int c = p.optInt("c", 0);
        for (int i = 0; i < ch.length(); i++) {
            long ms = ch.optJSONObject(i).optLong("ms", 0); total += ms;
            if (i < c) done += ms; else if (i == c) done += Math.min(ms, p.optLong("ms", 0));
        }
        return total <= 0 ? 0 : (int) Math.min(100, done * 100 / total);
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("pos", 0); }
    static JSONObject pos(Context c, String id) {
        try { return new JSONObject(prefs(c).getString(id, "{}")); } catch (Exception e) { return new JSONObject(); }
    }
    static void savePos(Context c, String id, int ch, long ms) {
        try { prefs(c).edit().putString(id, new JSONObject().put("c", ch).put("ms", ms).put("at", System.currentTimeMillis()).toString()).apply(); } catch (Exception ignored) { }
    }

    static void deleteTree(File f) {
        File[] k = f.listFiles(); if (k != null) for (File x : k) deleteTree(x);
        f.delete();
    }
    static boolean delete(Context c, String id) { File d = dir(c, id); deleteTree(d); prefs(c).edit().remove(safe(id)).apply(); return !d.exists(); }

    static String read(File f) throws Exception {
        try (InputStream in = new FileInputStream(f)) {
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
            return b.toString("UTF-8");
        }
    }
    static void write(File f, String s) throws Exception { try (FileOutputStream o = new FileOutputStream(f)) { o.write(s.getBytes(StandardCharsets.UTF_8)); } }

    static String clock(long ms) {
        long s = Math.max(0, ms / 1000), h = s / 3600, m = (s % 3600) / 60; s %= 60;
        return h > 0 ? String.format(java.util.Locale.US, "%d:%02d:%02d", h, m, s) : String.format(java.util.Locale.US, "%d:%02d", m, s);
    }
}
