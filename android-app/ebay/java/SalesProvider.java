package com.sizemore.ebay;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Build;

import java.security.MessageDigest;

/**
 * 🔗 Shares the sales (authority com.sizemore.ebay.sales) for New Years Resolutions only:
 * one row, column "json" = {"sales":[{"d":"YYYY-MM-DD","p":price}, ...],"listings":["YYYY-MM-DD", ...]}. Nothing else (no buyers, no
 * costs, no inventory). Only an app signed with the shared Sizemore key may read it.
 */
public class SalesProvider extends ContentProvider {
    static final String PREFS = "sales_share";
    static final String SIZEMORE_CERT = "6c184e3b8f0556d140aaf4a815c0296edaa76009b5fb9093dd22debe5bccaa87";
    static final String RESOLUTIONS_PKG = "com.sizemore.resolutions";

    @Override public boolean onCreate() { return true; }
    @Override public Cursor query(Uri uri, String[] p, String s, String[] a, String o) {
        String caller = getCallingPackage();
        if (!RESOLUTIONS_PKG.equals(caller) || !certIs(getContext(), caller, SIZEMORE_CERT)) return null;
        MatrixCursor c = new MatrixCursor(new String[]{"json"});
        c.addRow(new Object[]{getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("json", "{\"sales\":[]}")});
        return c;
    }
    @Override public String getType(Uri uri) { return "application/json"; }
    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }

    /** True if the package is signed with the certificate with this SHA-256 digest. */
    @SuppressWarnings("deprecation")
    static boolean certIs(Context ctx, String pkg, String want) {
        try {
            PackageManager pm = ctx.getPackageManager();
            Signature[] sigs;
            if (Build.VERSION.SDK_INT >= 28) {
                PackageInfo pi = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                sigs = pi.signingInfo.hasMultipleSigners() ? pi.signingInfo.getApkContentsSigners() : pi.signingInfo.getSigningCertificateHistory();
            } else sigs = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES).signatures;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            for (Signature s : sigs) {
                byte[] h = md.digest(s.toByteArray());
                StringBuilder sb = new StringBuilder();
                for (byte x : h) sb.append(String.format("%02x", x));
                if (want.equals(sb.toString())) return true;
            }
        } catch (Exception ignored) { }
        return false;
    }
}
