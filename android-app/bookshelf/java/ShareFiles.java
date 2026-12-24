package com.sizemore.bookshelf;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;

/** 📤 Hands files the page made (a quote picture, a phone-to-phone sync file) to the share sheet. Read-only, cache dir only. */
public class ShareFiles extends ContentProvider {
    static final String AUTHORITY = "com.sizemore.bookshelf.share";

    static Uri write(Context c, String name, byte[] bytes) throws Exception {
        File dir = new File(c.getCacheDir(), "share"); dir.mkdirs();
        File[] old = dir.listFiles(); long now = System.currentTimeMillis();
        if (old != null) for (File f : old) if (now - f.lastModified() > 3600000L) f.delete();
        String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
        try (FileOutputStream o = new FileOutputStream(new File(dir, safe))) { o.write(bytes); }
        return Uri.parse("content://" + AUTHORITY + "/" + Uri.encode(safe));
    }
    private static File fileFor(Context c, Uri u) {
        String name = u.getLastPathSegment();
        if (c == null || name == null || name.contains("/") || name.contains("..")) return null;
        return new File(new File(c.getCacheDir(), "share"), name);
    }
    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File f = fileFor(getContext(), uri);
        if (f == null || !f.isFile()) throw new FileNotFoundException(String.valueOf(uri));
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        File f = fileFor(getContext(), uri);
        MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        if (f != null) c.addRow(new Object[]{f.getName(), f.length()});
        return c;
    }
    @Override public String getType(Uri uri) {
        String n = String.valueOf(uri.getLastPathSegment()).toLowerCase();
        return n.endsWith(".jpg") || n.endsWith(".jpeg") ? "image/jpeg" : n.endsWith(".png") ? "image/png" : n.endsWith(".zip") ? "application/zip" : "application/octet-stream";
    }
    @Override public Uri insert(Uri uri, ContentValues values) { return null; }
    @Override public int delete(Uri uri, String selection, String[] selectionArgs) { return 0; }
    @Override public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) { return 0; }
}
