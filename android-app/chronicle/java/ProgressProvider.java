package com.sizemore.chronicle;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;

/**
 * 🔗 Shares reading progress with BeyondStride's Life tab (authority com.sizemore.chronicle.progress):
 * one row, column "json" = {day, start, done: {"YYYY-MM-DD": planDay, ...last 60 days}, total}. Nothing else
 * (no journal or notes). Only BeyondStride, checked by its signing certificate (same check as the all-apps backup).
 */
public class ProgressProvider extends ContentProvider {
    @Override public boolean onCreate() { return true; }
    @Override public Cursor query(Uri uri, String[] p, String s, String[] a, String o) {
        String caller = getCallingPackage();
        if (!AllBackupProvider.BS_PKG.equals(caller) || !AllBackupProvider.certOk(getContext(), caller)) return null;
        MatrixCursor c = new MatrixCursor(new String[]{"json"});
        c.addRow(new Object[]{Reminder.prefs(getContext()).getString("progress", "{}")});
        return c;
    }
    @Override public String getType(Uri uri) { return "application/json"; }
    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }
}
