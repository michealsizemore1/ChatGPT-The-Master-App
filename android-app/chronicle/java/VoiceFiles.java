package com.sizemore.chronicle;

import android.content.Context;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 🎙️ Michael's recorded readings (Dec 12 2026). Each plan day has d###.mp3 + d###.json (the reading) and r###.mp3 +
 * r###.json (the recap) on the CC repo's chronicle-voice-1-days / -recaps releases (made by the "Record Chronicle voice"
 * workflow). The page asks for the next few days; they're kept in files/voice and old ones are removed (prune).
 */
public class VoiceFiles {
    static final String BASE = "https://github.com/michealsizemore1/ChatGPT-The-Master-App/releases/download/";
    static final ExecutorService ex = Executors.newSingleThreadExecutor();
    static final Set<String> busy = new HashSet<>();

    static File dir(Context c) { File d = new File(c.getFilesDir(), "voice"); d.mkdirs(); return d; }
    static boolean ok(String n) { return n != null && n.matches("[dr]\\d{3}"); }
    static String path(Context c, String n) { return ok(n) ? new File(dir(c), n + ".mp3").getAbsolutePath() : ""; }

    /** The timing file's text if both files are here, else "". */
    static String has(Context c, String n) {
        if (!ok(n)) return "";
        File m = new File(dir(c), n + ".mp3"), j = new File(dir(c), n + ".json");
        if (!m.isFile() || m.length() == 0 || !j.isFile()) return "";
        try { return new String(java.nio.file.Files.readAllBytes(j.toPath()), "UTF-8"); } catch (Exception e) { return ""; }
    }

    /** Downloads the named recordings that aren't here yet (one at a time), then tells the page. */
    static void fetch(final Context app, String csv) {
        for (final String n : csv.split(",")) {
            if (!ok(n) || !has(app, n).isEmpty()) continue;
            synchronized (busy) { if (!busy.add(n)) continue; }
            ex.execute(() -> {
                boolean good = false;
                try {
                    String tag = n.startsWith("d") ? "chronicle-voice-1-days/" : "chronicle-voice-1-recaps/";
                    get(BASE + tag + n + ".json", new File(dir(app), n + ".json"));
                    get(BASE + tag + n + ".mp3", new File(dir(app), n + ".mp3"));
                    good = true;
                } catch (Exception e) { new File(dir(app), n + ".json").delete(); }
                synchronized (busy) { busy.remove(n); }
                MainActivity.toPage("window.CRV&&CRV.on({name:'" + n + "',ok:" + good + "})");
            });
        }
    }

    static void get(String url, File to) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20000); c.setReadTimeout(60000); c.setInstanceFollowRedirects(true);
        if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
        File part = new File(to.getPath() + ".part");
        try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part)) {
            byte[] b = new byte[65536]; int r; while ((r = in.read(b)) > 0) out.write(b, 0, r);
        } finally { c.disconnect(); }
        if (part.length() == 0 || !part.renameTo(to)) { part.delete(); throw new Exception("empty"); }
    }

    /** Keeps only the named recordings (and anything still downloading). */
    static void prune(Context c, String keepCsv) {
        Set<String> keep = new HashSet<>(); for (String n : keepCsv.split(",")) keep.add(n);
        File[] fs = dir(c).listFiles(); if (fs == null) return;
        for (File f : fs) { String n = f.getName().replaceAll("\\..*$", ""); boolean b; synchronized (busy) { b = busy.contains(n); } if (!keep.contains(n) && !b) f.delete(); }
    }
}
