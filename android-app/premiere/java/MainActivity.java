package com.sizemore.premiere;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private static final int FILE_REQUEST = 1001;
    private static final int VIDEO_REQUEST = 3101;   // not 2001: that is AppLock.CONFIRM_REQUEST
    private static final String START_URL = "file:///android_asset/www/index.html";
    private static final String SITE = "https://michealsizemore1.github.io/ChatGPT-The-Master-App/";
    private static final String FOLDER = "Premiere";
    private WebView web;
    static MainActivity live;
    /** Runs a line of JavaScript in the page if it's open (import results). */
    static void toPage(final String js) {
        final MainActivity a = live; if (a == null || a.web == null) return;
        a.runOnUiThread(() -> { try { a.web.evaluateJavascript(js, null); } catch (Exception ignored) { } });
    }
    private android.view.View lockView;
    private boolean locked = false, prompting = false;
    private long backgroundAt = 0;
    private ValueCallback<Uri[]> pendingFiles;
    private Uri cameraUri;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        live = this;
        web = new WebView(this);
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.addView(web);
        lockView = buildLockView();
        root.addView(lockView);
        setContentView(root);
        if (AppLock.enabled(this) && AppLock.available(this)) lock(); else lockView.setVisibility(android.view.View.GONE);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setTextZoom(100);

        web.addJavascriptInterface(new Bridge(), "AndroidApp");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                String scheme = u.getScheme();
                if ("file".equals(scheme)) {
                    String path = u.getPath();
                    if (path != null && path.endsWith("/www/index.html")) return false;
                    // Other pages of the website aren't inside the app: open them on the website instead.
                    String page = u.getLastPathSegment();
                    if (page != null && page.endsWith(".html")) {
                        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(SITE + page))); } catch (Exception ignored) { }
                    }
                    return true;
                }
                if ("http".equals(scheme) || "https".equals(scheme) || "mailto".equals(scheme) || "tel".equals(scheme)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                startUpdateCheck(false, true);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                return openFileChooser(callback, params);
            }
        });

        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
            if (!AllBackupProvider.applyRestore(web, this)) web.loadUrl(START_URL);
        }
        openedWith(getIntent());
    }

    // 🎬 "Open with Premiere" / Share to Premiere (videos, or a .movie / .show file) adds them too.
    @Override
    protected void onNewIntent(Intent intent) { super.onNewIntent(intent); setIntent(intent); openedWith(intent); }
    private void openedWith(Intent i) {
        if (i == null) return;
        ArrayList<Uri> us = new ArrayList<>();
        try {
            if (Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) us.add(i.getData());
            else if (Intent.ACTION_SEND.equals(i.getAction())) { Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) us.add(u); }
            else if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) { ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (l != null) us.addAll(l); }
        } catch (Exception ignored) { }
        if (us.isEmpty()) return;
        i.setAction(Intent.ACTION_MAIN); i.setData(null);
        addVideos(us);
    }
    /** Copies picked videos / .movie / .show files into the app in the background, then tells the page. */
    private void addVideos(final List<Uri> us) {
        toast(us.size() == 1 ? "Adding\u2026" : "Adding " + us.size() + " files\u2026");
        toPage("window.PR&&PR.importing()");
        new Thread(() -> {
            String r = VideoStore.importUris(getApplicationContext(), us);
            String msg;
            try { org.json.JSONObject o = new org.json.JSONObject(r);
                msg = !o.optBoolean("ok") ? "Couldn't add: " + o.optString("error", "unknown problem") : o.optString("msg", "Added"); }
            catch (Exception e) { msg = "Couldn't add the video"; }
            toast(msg);
            toPage("window.PR&&PR.imported(" + r + ")");
        }).start();
    }

    // ---------- In-app updates (see Updater) ----------
    private boolean installing = false;

    /** Checks GitHub in the background, then tells the page; on app start, mentions a new version once. */
    private void startUpdateCheck(final boolean force, final boolean announce) {
        new Thread(new Runnable() {
            @Override public void run() {
                Updater.check(getApplicationContext(), force);
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        sendUpdateStatus();
                        if (announce && Updater.updateAvailable(MainActivity.this)) {
                            int latest = Updater.latestBuild(MainActivity.this);
                            android.content.SharedPreferences p = getSharedPreferences("updater", 0);
                            if (p.getInt("announced", 0) != latest) {
                                p.edit().putInt("announced", latest).apply();
                                Toast.makeText(MainActivity.this, "Premiere version 1." + latest + " is ready. Install it from App \u2192 App updates.", Toast.LENGTH_LONG).show();
                            }
                        }
                    }
                });
            }
        }).start();
    }

    private void sendUpdateStatus() {
        if (web == null) return;
        web.evaluateJavascript("window.onAppUpdateStatus && window.onAppUpdateStatus(" + Updater.status(this).toString() + ")", null);
    }

    private void sendUpdateMessage(String msg) {
        if (web == null) return;
        web.evaluateJavascript("window.onAppUpdateMessage && window.onAppUpdateMessage(" + org.json.JSONObject.quote(msg) + ")", null);
    }

    private boolean openFileChooser(ValueCallback<Uri[]> callback, WebChromeClient.FileChooserParams params) {
        if (pendingFiles != null) pendingFiles.onReceiveValue(null);
        pendingFiles = callback;
        cameraUri = null;

        // Photos only, or photos AND documents (receipts, PDFs): the page's accept="" decides.
        boolean images = false, others = false;
        String[] accept = params.getAcceptTypes();
        if (accept != null) {
            for (String group : accept) {
                if (group == null) continue;
                for (String a : group.split(",")) {
                    a = a.trim();
                    if (a.isEmpty()) continue;
                    if (a.startsWith("image")) images = true; else others = true;
                }
            }
        }

        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType(images && !others ? "image/*" : "*/*");

        if (params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
            pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        }

        Intent camera = null;
        if (images) {
            cameraUri = CaptureProvider.newPhotoUri(this);
            camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
            camera.setClipData(ClipData.newRawUri("photo", cameraUri));
            camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            List<ResolveInfo> cams = getPackageManager().queryIntentActivities(camera, PackageManager.MATCH_DEFAULT_ONLY);
            for (ResolveInfo ri : cams) {
                grantUriPermission(ri.activityInfo.packageName, cameraUri,
                        Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
            if (cams.isEmpty()) camera = null;
        }

        Intent launch;
        if (camera != null && params.isCaptureEnabled()) {
            launch = camera;
        } else {
            launch = Intent.createChooser(pick, images && !others ? "Add a photo" : images ? "Add a photo or file" : "Choose a file");
            if (camera != null) launch.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
        }

        try {
            startActivityForResult(launch, FILE_REQUEST);
        } catch (Exception e) {
            pendingFiles.onReceiveValue(null);
            pendingFiles = null;
            toast("No app available to pick a file");
        }
        return true;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == AppLock.CONFIRM_REQUEST) {
            prompting = false;
            if (resultCode == RESULT_OK) unlock();
            return;
        }
        if (requestCode == VIDEO_REQUEST) {
            ArrayList<Uri> us = new ArrayList<>();
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) for (int k = 0; k < data.getClipData().getItemCount(); k++) us.add(data.getClipData().getItemAt(k).getUri());
                else if (data.getData() != null) us.add(data.getData());
            }
            if (us.isEmpty()) { toPage("window.PR&&PR.imported({ok:false,cancel:true})"); return; }
            addVideos(us);
            return;
        }
        if (requestCode != FILE_REQUEST) {
            super.onActivityResult(requestCode, resultCode, data);
            return;
        }
        if (pendingFiles == null) return;
        Uri[] result = null;
        if (resultCode == RESULT_OK) {
            List<Uri> uris = new ArrayList<>();
            if (data != null && data.getClipData() != null) {
                ClipData clip = data.getClipData();
                for (int i = 0; i < clip.getItemCount(); i++) {
                    Uri u = clip.getItemAt(i).getUri();
                    if (u != null) uris.add(u);
                }
            }
            if (uris.isEmpty() && data != null && data.getData() != null) uris.add(data.getData());
            if (uris.isEmpty() && cameraUri != null && CaptureProvider.hasPhoto(this, cameraUri)) uris.add(cameraUri);
            if (!uris.isEmpty()) result = uris.toArray(new Uri[0]);
        }
        pendingFiles.onReceiveValue(result);
        pendingFiles = null;
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    volatile boolean pipOk = false;
    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        if (pipOk && Build.VERSION.SDK_INT >= 26) {
            try { enterPictureInPictureMode(new android.app.PictureInPictureParams.Builder().setAspectRatio(new android.util.Rational(16, 9)).build()); } catch (Exception ignored) { }
        }
    }
    @Override
    public void onPictureInPictureModeChanged(boolean pip, android.content.res.Configuration c) {
        super.onPictureInPictureModeChanged(pip, c);
        toPage("window.PR&&PR.pip(" + pip + ")");
    }
    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
        AllBackupProvider.snapshot(web, this, false);   // 🗄 for BeyondStride's all-apps backup
    }

    // Back closes the App menu first, and only then leaves the app (see handleAndroidBack in app-extras.js).
    @Override
    public void onBackPressed() {
        if (locked) { super.onBackPressed(); return; }
        web.evaluateJavascript("(window.handleAndroidBack && window.handleAndroidBack()) ? 'handled' : 'exit'", value -> {
            if (value == null || !value.contains("handled")) finish();
        });
    }

    // ---------- App lock (see AppLock) ----------
    @Override
    protected void onStart() {
        super.onStart();
        if (!locked && backgroundAt > 0 && System.currentTimeMillis() - backgroundAt > AppLock.RELOCK_AFTER_MS
                && AppLock.enabled(this) && AppLock.available(this)) lock();
        backgroundAt = 0;
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!prompting && !locked) backgroundAt = System.currentTimeMillis();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (AllBackupProvider.restorePending(this) && !AllBackupProvider.applying()) AllBackupProvider.applyRestore(web, this);
        if (locked && !prompting) askToUnlock();
        try { web.evaluateJavascript("window.PR&&PR.resume&&EN.resume()", null); } catch (Exception ignored) { }
    }

    private void lock() {
        locked = true;
        lockView.setVisibility(android.view.View.VISIBLE);
        web.setVisibility(android.view.View.INVISIBLE);
    }

    private void unlock() {
        locked = false;
        lockView.setVisibility(android.view.View.GONE);
        web.setVisibility(android.view.View.VISIBLE);
    }

    private void askToUnlock() {
        if (!AppLock.available(this)) { unlock(); return; } // the phone's screen lock was removed
        prompting = true;
        AppLock.prompt(this, ok -> runOnUiThread(() -> {
            prompting = false;
            if (ok) unlock();
        }));
    }

    private android.view.View buildLockView() {
        android.widget.LinearLayout box = new android.widget.LinearLayout(this);
        box.setOrientation(android.widget.LinearLayout.VERTICAL);
        box.setGravity(android.view.Gravity.CENTER);
        box.setBackgroundColor(0xFF03060D);
        int pad = (int) (32 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, pad, pad, pad);
        android.widget.TextView title = new android.widget.TextView(this);
        title.setText("Premiere is locked");
        title.setTextColor(0xFFFFFFFF);
        title.setTextSize(22);
        title.setGravity(android.view.Gravity.CENTER);
        android.widget.TextView sub = new android.widget.TextView(this);
        sub.setText("Use your fingerprint or screen lock to open Premiere.");
        sub.setTextColor(0xFFCFE6E0);
        sub.setTextSize(16);
        sub.setGravity(android.view.Gravity.CENTER);
        sub.setPadding(0, pad / 3, 0, pad / 2);
        android.widget.Button b = new android.widget.Button(this);
        b.setText("Unlock");
        b.setOnClickListener(v -> { if (!prompting) askToUnlock(); });
        box.addView(title);
        box.addView(sub);
        box.addView(b);
        box.setClickable(true); // nothing behind the lock screen can be tapped
        return box;
    }

    private void toast(final String msg) {
        runOnUiThread(new Runnable() {
            @Override public void run() { Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show(); }
        });
    }

    /** Lets the page save backups and exports into the phone's Downloads folder, use the app lock, and update the app. */
    // 🔊 Phone's own text-to-speech (the WebView has no speechSynthesis), used by the page through AndroidApp.ttsSpeak.
    private android.speech.tts.TextToSpeech tts;
    private boolean ttsReady = false;
    private String[] ttsPending = null;
    private void ttsSay(String text, float rate) {
        if (tts == null) {
            ttsPending = new String[]{text, String.valueOf(rate)};
            tts = new android.speech.tts.TextToSpeech(getApplicationContext(), status -> {
                ttsReady = status == android.speech.tts.TextToSpeech.SUCCESS;
                if (ttsReady) { try { tts.setLanguage(java.util.Locale.US); } catch (Exception ignored) { }
                    String[] p = ttsPending; ttsPending = null; if (p != null) ttsSay(p[0], Float.parseFloat(p[1])); }
            });
            return;
        }
        if (!ttsReady) { ttsPending = new String[]{text, String.valueOf(rate)}; return; }
        tts.setSpeechRate(rate);
        tts.speak(text, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, "u" + System.currentTimeMillis());
    }

    @Override
    protected void onDestroy() {
        if (live == this) live = null;
        try { if (tts != null) tts.shutdown(); } catch (Exception ignored) { }
        super.onDestroy();
    }

    public class Bridge {
        // 🎬 Library (VideoStore); the page plays the videos itself in a <video> element.
        @JavascriptInterface public void importVideos() { runOnUiThread(() -> {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"video/*", "application/zip", "application/octet-stream", "application/x-zip-compressed"})
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try { startActivityForResult(i, VIDEO_REQUEST); } catch (Exception e) { toast("No app available to pick files"); }
        }); }
        @JavascriptInterface public String library() { return VideoStore.list(getApplicationContext()); }
        @JavascriptInterface public boolean deleteTitle(String id) { return VideoStore.delete(getApplicationContext(), id); }
        @JavascriptInterface public boolean deleteFiles(String id, String names) { return VideoStore.deleteFiles(getApplicationContext(), id, names); }
        @JavascriptInterface public boolean saveTitle(String id, String json) { return VideoStore.writeJson(getApplicationContext(), id, json); }
        @JavascriptInterface public boolean setImage(String id, String name, String b64) { return VideoStore.setImage(getApplicationContext(), id, name, b64); }
        /** Full-screen player: sideways + system bars hidden while a video plays. */
        @JavascriptInterface public void fullscreen(final boolean on) { runOnUiThread(() -> {
            setRequestedOrientation(on ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            android.view.View d = getWindow().getDecorView();
            d.setSystemUiVisibility(on ? (android.view.View.SYSTEM_UI_FLAG_FULLSCREEN | android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION) : 0);
            if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }); }
        /** Screen brightness while watching: 0–1, or below 0 for the phone's own setting. */
        @JavascriptInterface public void setBrightness(final float v) { runOnUiThread(() -> {
            android.view.WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.screenBrightness = v < 0 ? android.view.WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.max(0.01f, Math.min(1f, v));
            getWindow().setAttributes(lp);
        }); }
        /** Picture-in-picture when leaving the app during a video (Android 8+). */
        @JavascriptInterface public void setPip(boolean on) { pipOk = on; }
        /** Share text to email, messages, Claude… */
        @JavascriptInterface public void shareText(final String subject, final String text) { runOnUiThread(() -> {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, subject).putExtra(Intent.EXTRA_TEXT, text);
            try { startActivity(Intent.createChooser(i, subject)); } catch (Exception e) { toast("No app available to share"); }
        }); }
        /** Share a file the page made (a quote picture, a sync file) through the phone's share sheet. */
        @JavascriptInterface public void shareFile(final String name, final String mime, final String base64, final String text) { runOnUiThread(() -> {
            try {
                Uri u = ShareFiles.write(getApplicationContext(), name, Base64.decode(base64, Base64.DEFAULT));
                Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                i.setClipData(ClipData.newRawUri(name, u));
                startActivity(Intent.createChooser(i, "Share"));
            } catch (Exception e) { toast("Couldn't share: " + e.getMessage()); }
        }); }
        // 🗄 All-apps backup (see AllBackupProvider): the page's snapshot in parts, and putting a restore back.
        /** Keeps the screen on during a workout or timer (and lets it sleep again afterwards). */
        @JavascriptInterface public void ttsSpeak(final String text, final float rate) { runOnUiThread(() -> ttsSay(text, rate)); }
        @JavascriptInterface public void ttsStop() { runOnUiThread(() -> { ttsPending = null; try { if (tts != null) tts.stop(); } catch (Exception ignored) { } }); }
        @JavascriptInterface public boolean ttsAvailable() { return true; }
        @JavascriptInterface public void keepScreenOn(final boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }
        @JavascriptInterface public void bsSnapStart() { AllBackupProvider.snapBegin(getApplicationContext()); }
        @JavascriptInterface public void bsSnapPart(String s) { AllBackupProvider.snapPart(s); }
        @JavascriptInterface public void bsSnapDone(String info) { AllBackupProvider.snapDone(getApplicationContext(), info); }
        @JavascriptInterface public int bsRestoreParts() { return AllBackupProvider.restoreParts(); }
        @JavascriptInterface public String bsRestorePart(int i) { return AllBackupProvider.restorePart(i); }
        @JavascriptInterface public void bsRestoreDone(final String msg) {
            AllBackupProvider.restoreDone(getApplicationContext(), msg);
            runOnUiThread(() -> android.widget.Toast.makeText(MainActivity.this, msg != null && msg.startsWith("ok") ? "Restored from your BeyondStride backup" : "Couldn't restore the backup (" + msg + ")", android.widget.Toast.LENGTH_LONG).show());
        }
        @JavascriptInterface
        public String appLockStatus() {
            try {
                return new org.json.JSONObject().put("enabled", AppLock.enabled(MainActivity.this))
                        .put("available", AppLock.available(MainActivity.this)).toString();
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface
        public void setAppLock(boolean on) {
            AppLock.setEnabled(MainActivity.this, on);
        }

        /** Printing: Android's print screen (print or Save as PDF). Tells the page when it closes. */
        @JavascriptInterface
        public void printPage() {
            runOnUiThread(() -> {
                final android.print.PrintDocumentAdapter inner = web.createPrintDocumentAdapter("Premiere");
                android.print.PrintDocumentAdapter wrapped = new android.print.PrintDocumentAdapter() {
                    @Override public void onStart() { inner.onStart(); }
                    @Override public void onLayout(android.print.PrintAttributes oldA, android.print.PrintAttributes newA,
                            android.os.CancellationSignal cancel, LayoutResultCallback cb, Bundle extras) {
                        inner.onLayout(oldA, newA, cancel, cb, extras);
                    }
                    @Override public void onWrite(android.print.PageRange[] pages, android.os.ParcelFileDescriptor dest,
                            android.os.CancellationSignal cancel, WriteResultCallback cb) {
                        inner.onWrite(pages, dest, cancel, cb);
                    }
                    @Override public void onFinish() {
                        inner.onFinish();
                        web.evaluateJavascript("window.dispatchEvent(new Event('afterprint'))", null);
                    }
                };
                android.print.PrintManager pm = (android.print.PrintManager) getSystemService(PRINT_SERVICE);
                try { pm.print("Premiere", wrapped, new android.print.PrintAttributes.Builder().build()); }
                catch (Exception e) {
                    toast("Couldn't open printing: " + e.getMessage());
                    web.evaluateJavascript("window.dispatchEvent(new Event('afterprint'))", null);
                }
            });
        }

        @JavascriptInterface
        public String appUpdateStatus() {
            return Updater.status(MainActivity.this).toString();
        }

        @JavascriptInterface
        public void checkForAppUpdate() {
            runOnUiThread(new Runnable() { @Override public void run() { sendUpdateMessage("Checking for updates\u2026"); } });
            startUpdateCheck(true, false);
        }

        @JavascriptInterface
        public void installAppUpdate() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (installing) return;
                    if (!Updater.canInstall(MainActivity.this)) {
                        sendUpdateMessage("Turn on \"Allow from this source\" for Premiere, then come back and tap Install again.");
                        try { startActivity(Updater.permissionIntent(MainActivity.this)); } catch (Exception e) {
                            try { startActivity(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Exception ignored) { }
                        }
                        return;
                    }
                    installing = true;
                    final int build = Updater.latestBuild(MainActivity.this);
                    sendUpdateMessage("Downloading version 1." + build + "\u2026");
                    new Thread(new Runnable() {
                        int last = -1;
                        @Override public void run() {
                            final String err = Updater.install(getApplicationContext(), new Updater.Progress() {
                                @Override public void onProgress(final int pct) {
                                    if (pct / 5 == last) return;
                                    last = pct / 5;
                                    runOnUiThread(new Runnable() { @Override public void run() { sendUpdateMessage("Downloading version 1." + build + "\u2026 " + pct + "%"); } });
                                }
                            });
                            runOnUiThread(new Runnable() {
                                @Override public void run() {
                                    installing = false;
                                    sendUpdateMessage(err != null ? err : "Installing version 1." + build + "\u2026 Confirm if Android asks. The app closes when it's done; open it again to use the new version.");
                                }
                            });
                        }
                    }).start();
                }
            });
        }



        @JavascriptInterface
        public boolean saveFile(String name, String mime, String base64) {
            return write(name, mime, base64, false);
        }

        @JavascriptInterface
        public boolean openFile(String name, String mime, String base64) {
            return write(name, mime, base64, true);
        }

        private boolean write(String name, String mime, String base64, boolean open) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                String safe = (name == null || name.trim().isEmpty() ? "download" : name).replaceAll("[\\\\/:*?\"<>|]", "_");
                String type = (mime == null || mime.isEmpty()) ? "application/octet-stream" : mime;
                String where;
                Uri uri = null;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, type);
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + FOLDER);
                    uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) throw new Exception("Downloads folder unavailable");
                    OutputStream os = getContentResolver().openOutputStream(uri);
                    try { os.write(bytes); } finally { os.close(); }
                    where = "Downloads/" + FOLDER;
                } else {
                    File dir = new File(getExternalFilesDir(null), "Downloads");
                    dir.mkdirs();
                    FileOutputStream os = new FileOutputStream(new File(dir, safe));
                    try { os.write(bytes); } finally { os.close(); }
                    where = dir.getAbsolutePath();
                }
                if (open && uri != null) {
                    final Intent view = new Intent(Intent.ACTION_VIEW);
                    view.setDataAndType(uri, type);
                    view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    final String saved = where;
                    runOnUiThread(new Runnable() {
                        @Override public void run() {
                            try { startActivity(view); }
                            catch (Exception e) { toast("No app found to open this. It's saved in " + saved + "."); }
                        }
                    });
                } else {
                    toast("Saved " + safe + " to " + where);
                }
                return true;
            } catch (Exception e) {
                toast("Couldn't save file: " + e.getMessage());
                return false;
            }
        }
    }
}
