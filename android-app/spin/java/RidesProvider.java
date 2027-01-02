package com.sizemore.spin;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;

/** 🚴 Finished rides for BeyondStride's Activities. Only BeyondStride, checked by its signing certificate, can read. */
public class RidesProvider extends ContentProvider {
    @Override public boolean onCreate() { return true; }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] args, String sort) {
        Context ctx = getContext();
        if (ctx == null || !AllBackupProvider.BS_PKG.equals(getCallingPackage())
                || !AllBackupProvider.certOk(ctx, AllBackupProvider.BS_PKG)) return null;
        MatrixCursor m = new MatrixCursor(new String[]{"json"});
        m.addRow(new Object[]{ctx.getSharedPreferences("rides", 0).getString("json", "[]")});
        return m;
    }

    @Override public String getType(Uri uri) { return null; }
    @Override public Uri insert(Uri uri, ContentValues values) { return null; }
    @Override public int delete(Uri uri, String selection, String[] args) { return 0; }
    @Override public int update(Uri uri, ContentValues values, String selection, String[] args) { return 0; }
}
