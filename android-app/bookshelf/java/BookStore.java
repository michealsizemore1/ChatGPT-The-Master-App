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

    /** Unpacks a .book file — or a regular EPUB (unpacked here, turned into book.json by the page), a PDF (each page
     *  drawn to a picture), or a phone-to-phone sync file. Returns {"ok":true,"id":...,"title":...} or {"ok":false,"error":...}. */
    static String importUri(Context c, Uri uri) {
        File tmp = new File(root(c), ".incoming");
        deleteTree(tmp); tmp.mkdirs();
        try (InputStream raw0 = c.getContentResolver().openInputStream(uri)) {
            BufferedInputStream raw = new BufferedInputStream(raw0);
            raw.mark(16); byte[] head = new byte[5]; int hn = raw.read(head); raw.reset();
            if (hn >= 4 && head[0] == '%' && head[1] == 'P' && head[2] == 'D' && head[3] == 'F') return importPdf(c, uri, raw, tmp);
            int files = 0;
            try (ZipInputStream z = new ZipInputStream(raw)) {
                ZipEntry e; byte[] buf = new byte[65536];
                String base = tmp.getCanonicalPath() + File.separator;
                while ((e = z.getNextEntry()) != null) {
                    File out = new File(tmp, e.getName());
                    if (!out.getCanonicalPath().startsWith(base)) continue;   // no paths outside the book's folder
                    if (e.isDirectory()) { out.mkdirs(); continue; }
                    out.getParentFile().mkdirs();
                    try (OutputStream os = new FileOutputStream(out)) { int n; while ((n = z.read(buf)) > 0) os.write(buf, 0, n); }
                    files++;
                }
            }
            File bj = new File(tmp, "book.json");
            File sync = new File(tmp, "bookshelf-sync.json");
            if (!bj.isFile() && sync.isFile()) {   // 🔄 reading spots and notes from the other phone: hand them to the page
                String j = read(sync); deleteTree(tmp);
                MainActivity.toPage("window.BK&&BK.syncIn(" + j + ")");
                return new JSONObject().put("ok", true).put("sync", true).put("title", "sync").toString();
            }
            JSONObject b;
            boolean epub = false;
            if (!bj.isFile() && new File(tmp, "META-INF/container.xml").isFile()) {   // 📗 an EPUB
                String cont = read(new File(tmp, "META-INF/container.xml"));
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("full-path\\s*=\\s*[\"']([^\"']+)[\"']").matcher(cont);
                if (!m.find()) throw new Exception("That EPUB has no table of contents file.");
                String opfPath = m.group(1);
                String opf = read(new File(tmp, opfPath));
                if (new File(tmp, "META-INF/encryption.xml").isFile() && read(new File(tmp, "META-INF/encryption.xml")).contains("EncryptedData")
                        && !read(new File(tmp, "META-INF/encryption.xml")).contains("http://www.idpf.org/2008/embedding"))
                    throw new Exception("That book is copy-protected (DRM), so it can only be read in the store's own app.");
                String title = tag(opf, "dc:title"), author = tag(opf, "dc:creator"), ident = tag(opf, "dc:identifier");
                if (title.isEmpty()) title = displayName(c, uri).replaceAll("\\.epub$", "");
                b = new JSONObject().put("id", "epub-" + Integer.toHexString((ident.isEmpty() ? title + author : ident).hashCode()))
                    .put("title", title).put("author", author).put("epub", opfPath).put("shelf", "short").put("chapters", new JSONArray());
                try (OutputStream os = new FileOutputStream(bj)) { os.write(b.toString().getBytes("UTF-8")); }
                epub = true;
            } else {
                if (files == 0 || !bj.isFile()) throw new Exception("That file isn't a book Bookshelf can read (it reads .book, EPUB and PDF files).");
                b = new JSONObject(read(bj));
            }
            String id = b.optString("id", "").replaceAll("[^a-zA-Z0-9_-]", "");
            if (id.isEmpty()) id = "book" + System.currentTimeMillis();
            File dst = new File(root(c), id);
            deleteTree(dst);
            if (!tmp.renameTo(dst)) throw new Exception("Couldn't save the book.");
            return new JSONObject().put("ok", true).put("id", id).put("title", b.optString("title")).put("epub", epub).toString();
        } catch (Exception ex) {
            deleteTree(tmp);
            try { return new JSONObject().put("ok", false).put("error", String.valueOf(ex.getMessage())).toString(); } catch (Exception e2) { return "{\"ok\":false}"; }
        }
    }
    static String tag(String xml, String t) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("<" + t + "[^>]*>([\\s\\S]*?)</" + t + ">").matcher(xml);
        return m.find() ? android.text.Html.fromHtml(m.group(1).trim()).toString().trim() : "";
    }
    static String displayName(Context c, Uri u) {
        try (android.database.Cursor cu = c.getContentResolver().query(u, new String[]{android.provider.OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cu != null && cu.moveToFirst()) return cu.getString(0);
        } catch (Exception ignored) { }
        String l = u.getLastPathSegment(); return l == null ? "Book" : l;
    }
    /** 📄 A PDF: every page is drawn to a picture (pages/p0001.jpg …), 20 pages to a section. */
    static String importPdf(Context c, Uri uri, InputStream in, File tmp) throws Exception {
        File src = new File(tmp, "src.pdf");
        try (OutputStream os = new FileOutputStream(src)) { byte[] buf = new byte[65536]; int n; while ((n = in.read(buf)) > 0) os.write(buf, 0, n); }
        String name = displayName(c, uri).replaceAll("(?i)\\.pdf$", "");
        File pages = new File(tmp, "pages"); pages.mkdirs();
        int count;
        try (android.os.ParcelFileDescriptor fd = android.os.ParcelFileDescriptor.open(src, android.os.ParcelFileDescriptor.MODE_READ_ONLY);
             android.graphics.pdf.PdfRenderer r = new android.graphics.pdf.PdfRenderer(fd)) {
            count = r.getPageCount();
            if (count == 0) throw new Exception("That PDF has no pages.");
            for (int i = 0; i < count; i++) {
                try (android.graphics.pdf.PdfRenderer.Page pg = r.openPage(i)) {
                    int w = 1300, h = Math.max(1, Math.round(w * (float) pg.getHeight() / Math.max(1, pg.getWidth())));
                    if (h > 2600) { h = 2600; w = Math.max(1, Math.round(h * (float) pg.getWidth() / Math.max(1, pg.getHeight()))); }
                    android.graphics.Bitmap bm = android.graphics.Bitmap.createBitmap(w, h, android.graphics.Bitmap.Config.ARGB_8888);
                    bm.eraseColor(android.graphics.Color.WHITE);
                    pg.render(bm, null, null, android.graphics.pdf.PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                    try (OutputStream os = new FileOutputStream(new File(pages, String.format(java.util.Locale.US, "p%04d.jpg", i + 1)))) { bm.compress(android.graphics.Bitmap.CompressFormat.JPEG, 84, os); }
                    bm.recycle();
                }
                if (i % 5 == 4 || i == count - 1) MainActivity.toPage("window.BK&&BK.progress('Page " + (i + 1) + " of " + count + "')");
            }
        } catch (SecurityException se) { throw new Exception("That PDF is password-protected."); }
        src.delete();
        JSONArray chs = new JSONArray();
        for (int s = 0; s < count; s += 20) {
            int e = Math.min(count, s + 20); JSONArray bl = new JSONArray();
            for (int i = s; i < e; i++) bl.put(new JSONObject().put("t", "img").put("src", String.format(java.util.Locale.US, "pages/p%04d.jpg", i + 1)).put("pdf", true));
            chs.put(new JSONObject().put("label", "").put("title", count <= 20 ? name : "Pages " + (s + 1) + "\u2013" + e).put("blocks", bl));
        }
        String id = "pdf-" + Integer.toHexString((name + count + src.length()).hashCode());
        JSONObject b = new JSONObject().put("id", id).put("title", name).put("author", "").put("pdf", true).put("pages", count)
            .put("shelf", "short").put("cover", "pages/p0001.jpg").put("chapters", chs);
        try (OutputStream os = new FileOutputStream(new File(tmp, "book.json"))) { os.write(b.toString().getBytes("UTF-8")); }
        File dst = new File(root(c), id); deleteTree(dst);
        if (!tmp.renameTo(dst)) throw new Exception("Couldn't save the book.");
        return new JSONObject().put("ok", true).put("id", id).put("title", name).toString();
    }
    /** Saves a converted EPUB's book.json (only inside that book's own folder). */
    static boolean writeJson(Context c, String id, String json) {
        try {
            File d = new File(root(c), safe(id)); if (!d.isDirectory()) return false;
            new JSONObject(json);
            try (OutputStream os = new FileOutputStream(new File(d, "book.json"))) { os.write(json.getBytes("UTF-8")); }
            return true;
        } catch (Exception e) { return false; }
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
                    .put("added", d.lastModified()).put("shelf", b.optString("shelf")).put("nch", b.has("chapters") ? b.getJSONArray("chapters").length() : 0)
                    .put("category", b.optString("category", b.optString("genre", ""))).put("seriesIndex", b.has("seriesIndex") ? String.valueOf(b.opt("seriesIndex")) : "").put("subtitle", b.optString("subtitle")).put("kind", b.optBoolean("pdf") ? "pdf" : b.has("epub") ? "epub" : "book")
                    .put("pending", b.has("epub") && b.optJSONArray("chapters") != null && b.optJSONArray("chapters").length() == 0);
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
