package com.sizemore.resolutions;

import android.app.Activity;
import android.content.Context;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private static final String START_URL = "file:///android_asset/www/index.html";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new WebViewClient());
        // 🗄 If BeyondStride left a restore, put it back first (see AllBackupProvider), then open the app.
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
            if (!AllBackupProvider.applyRestore(web, this)) web.loadUrl(START_URL);
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        // 🗄 Snapshot for BeyondStride's all-apps backup when the app goes to the background.
        if (web != null) AllBackupProvider.snapshot(web, this, false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (AllBackupProvider.restorePending(this) && !AllBackupProvider.applying()) AllBackupProvider.applyRestore(web, this);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    /** Bridge for the page and the backup pages. Only the backup calls are here. */
    class Bridge {
        // 🗄 All-apps backup (see AllBackupProvider): the page's snapshot in parts, and putting a restore back.
        @JavascriptInterface public void bsSnapStart() { AllBackupProvider.snapBegin(getApplicationContext()); }
        @JavascriptInterface public void bsSnapPart(String s) { AllBackupProvider.snapPart(s); }
        @JavascriptInterface public void bsSnapDone(String info) { AllBackupProvider.snapDone(getApplicationContext(), info); }
        @JavascriptInterface public int bsRestoreParts() { return AllBackupProvider.restoreParts(); }
        @JavascriptInterface public String bsRestorePart(int i) { return AllBackupProvider.restorePart(i); }
        @JavascriptInterface public void bsRestoreDone(final String msg) {
            AllBackupProvider.restoreDone(getApplicationContext(), msg);
            runOnUiThread(() -> android.widget.Toast.makeText(MainActivity.this, msg != null && msg.startsWith("ok") ? "Restored from your BeyondStride backup" : "Couldn't restore the backup (" + msg + ")", android.widget.Toast.LENGTH_LONG).show());
        }
    }
}
