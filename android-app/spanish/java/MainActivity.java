package com.sizemore.spanish;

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
    private static final String START_URL = "file:///android_asset/www/index.html";
    private static final String SITE = "https://michealsizemore1.github.io/ChatGPT-The-Master-App/";
    private static final String FOLDER = "Luma Spanish";
    private WebView web;
    private android.view.View lockView;
    private boolean locked = false, prompting = false;
    private long backgroundAt = 0;
    private ValueCallback<Uri[]> pendingFiles;
    private Uri cameraUri;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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
        initVoice();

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
                                Toast.makeText(MainActivity.this, "Luma Spanish version 1." + latest + " is ready. Install it from Settings \u2192 App updates.", Toast.LENGTH_LONG).show();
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

        boolean images = false;
        String[] accept = params.getAcceptTypes();
        if (accept != null) {
            for (String a : accept) {
                if (a != null && a.trim().startsWith("image")) images = true;
            }
        }

        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType(images ? "image/*" : "*/*");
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
            launch = Intent.createChooser(pick, images ? "Add a photo" : "Choose a file");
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
        title.setText("Luma Spanish is locked");
        title.setTextColor(0xFFFFFFFF);
        title.setTextSize(22);
        title.setGravity(android.view.Gravity.CENTER);
        android.widget.TextView sub = new android.widget.TextView(this);
        sub.setText("Use your fingerprint or screen lock to open your portfolio.");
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
    // ---------- 🔊 Voice: Android's text-to-speech and speech recognition ----------
    // The phone's WebView has no Web Speech API, so android-bridge.js stands in for speechSynthesis and
    // SpeechRecognition and calls these. Events go back to the page as __lumaTts(id, event) / __lumaStt(id, event, data).
    private android.speech.tts.TextToSpeech tts;
    private boolean ttsReady = false;
    private final List<String[]> ttsPending = new ArrayList<>();
    private android.speech.SpeechRecognizer recognizer;
    private String[] pendingListen;
    private static final int MIC_REQUEST = 1002;

    private void toPage(final String js) {
        if (web == null) return;
        web.post(new Runnable() { @Override public void run() { web.evaluateJavascript(js, null); } });
    }

    private void initVoice() {
        tts = new android.speech.tts.TextToSpeech(this, new android.speech.tts.TextToSpeech.OnInitListener() {
            @Override public void onInit(int status) {
                ttsReady = status == android.speech.tts.TextToSpeech.SUCCESS;
                synchronized (ttsPending) {
                    for (String[] p : ttsPending) { if (ttsReady) doSpeak(p); else toPage("window.__lumaTts&&__lumaTts(" + org.json.JSONObject.quote(p[0]) + ",'error')"); }
                    ttsPending.clear();
                }
                toPage("window.__lumaVoices&&__lumaVoices()");
            }
        });
        tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
            @Override public void onStart(String id) { toPage("window.__lumaTts&&__lumaTts(" + org.json.JSONObject.quote(id) + ",'start')"); }
            @Override public void onDone(String id) { toPage("window.__lumaTts&&__lumaTts(" + org.json.JSONObject.quote(id) + ",'end')"); }
            @Override public void onError(String id) { toPage("window.__lumaTts&&__lumaTts(" + org.json.JSONObject.quote(id) + ",'error')"); }
            @Override public void onStop(String id, boolean interrupted) { toPage("window.__lumaTts&&__lumaTts(" + org.json.JSONObject.quote(id) + ",'interrupted')"); }
        });
    }

    /** p = {id, text, lang, rate, pitch} */
    private void doSpeak(String[] p) {
        try {
            java.util.Locale loc = java.util.Locale.forLanguageTag(p[2] == null || p[2].isEmpty() ? "es-ES" : p[2]);
            int r = tts.setLanguage(loc);
            if (r == android.speech.tts.TextToSpeech.LANG_MISSING_DATA || r == android.speech.tts.TextToSpeech.LANG_NOT_SUPPORTED) {
                // Spanish voice not installed: try any Spanish, then tell the page.
                if (tts.setLanguage(new java.util.Locale(loc.getLanguage())) < 0) {
                    toPage("window.__lumaTts&&__lumaTts(" + org.json.JSONObject.quote(p[0]) + ",'nolang')"); return;
                }
            }
            tts.setSpeechRate(Float.parseFloat(p[3]));
            tts.setPitch(Float.parseFloat(p[4]));
            tts.speak(p[1], android.speech.tts.TextToSpeech.QUEUE_ADD, null, p[0]);
        } catch (Exception e) {
            toPage("window.__lumaTts&&__lumaTts(" + org.json.JSONObject.quote(p[0]) + ",'error')");
        }
    }

    private void startListening(final String id, final String lang) {
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingListen = new String[]{id, lang};
            requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, MIC_REQUEST);
            return;
        }
        if (!android.speech.SpeechRecognizer.isRecognitionAvailable(this)) {
            toPage("window.__lumaStt&&(__lumaStt(" + org.json.JSONObject.quote(id) + ",'error','service-not-allowed'),__lumaStt(" + org.json.JSONObject.quote(id) + ",'end'))");
            return;
        }
        if (recognizer != null) { try { recognizer.destroy(); } catch (Exception ignored) { } }
        recognizer = android.speech.SpeechRecognizer.createSpeechRecognizer(this);
        final String qid = org.json.JSONObject.quote(id);
        recognizer.setRecognitionListener(new android.speech.RecognitionListener() {
            boolean done = false;
            void end() { if (!done) { done = true; toPage("window.__lumaStt&&__lumaStt(" + qid + ",'end')"); } }
            @Override public void onReadyForSpeech(Bundle b) { toPage("window.__lumaStt&&__lumaStt(" + qid + ",'start')"); }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float v) { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onPartialResults(Bundle b) { }
            @Override public void onEvent(int t, Bundle b) { }
            @Override public void onError(int code) {
                String e;
                switch (code) {
                    case android.speech.SpeechRecognizer.ERROR_NO_MATCH: case android.speech.SpeechRecognizer.ERROR_SPEECH_TIMEOUT: e = "no-speech"; break;
                    case android.speech.SpeechRecognizer.ERROR_AUDIO: e = "audio-capture"; break;
                    case android.speech.SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: e = "not-allowed"; break;
                    case android.speech.SpeechRecognizer.ERROR_NETWORK: case android.speech.SpeechRecognizer.ERROR_NETWORK_TIMEOUT: e = "network"; break;
                    default: e = "aborted";
                }
                toPage("window.__lumaStt&&__lumaStt(" + qid + ",'error'," + org.json.JSONObject.quote(e) + ")"); end();
            }
            @Override public void onResults(Bundle b) {
                java.util.ArrayList<String> r = b.getStringArrayList(android.speech.SpeechRecognizer.RESULTS_RECOGNITION);
                org.json.JSONArray a = new org.json.JSONArray(); if (r != null) for (String x : r) a.put(x);
                if (a.length() > 0) toPage("window.__lumaStt&&__lumaStt(" + qid + ",'result'," + org.json.JSONObject.quote(a.toString()) + ")");
                else toPage("window.__lumaStt&&__lumaStt(" + qid + ",'error','no-speech')");
                end();
            }
        });
        Intent i = new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, lang == null || lang.isEmpty() ? "es-ES" : lang);
        i.putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 5);
        try { recognizer.startListening(i); }
        catch (Exception e) { toPage("window.__lumaStt&&(__lumaStt(" + qid + ",'error','audio-capture'),__lumaStt(" + qid + ",'end'))"); }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode != MIC_REQUEST || pendingListen == null) return;
        String[] p = pendingListen; pendingListen = null;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) startListening(p[0], p[1]);
        else toPage("window.__lumaStt&&(__lumaStt(" + org.json.JSONObject.quote(p[0]) + ",'error','not-allowed'),__lumaStt(" + org.json.JSONObject.quote(p[0]) + ",'end'))");
    }

    @Override
    protected void onDestroy() {
        try { if (tts != null) tts.shutdown(); } catch (Exception ignored) { }
        try { if (recognizer != null) recognizer.destroy(); } catch (Exception ignored) { }
        super.onDestroy();
    }

    public class Bridge {
        // 🔑 The AI conversation key lives in the app's private settings, never in the page's storage (so no backup file
        // or BeyondStride all-apps snapshot ever contains it).
        // Stored in the no-backup folder, so Android's cloud backup skips it too.
        // Hands-free practice keeps the screen on while it runs.
        @JavascriptInterface public void keepScreenOn(final boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }
        @JavascriptInterface public String getSecret(String name) {
            try { java.io.File f = new java.io.File(getNoBackupFilesDir(), "secret_" + name.replaceAll("[^a-z_]", ""));
                if (!f.exists()) return ""; byte[] b = new byte[(int) f.length()];
                try (java.io.FileInputStream in = new java.io.FileInputStream(f)) { int n = in.read(b); return new String(b, 0, Math.max(0, n), "UTF-8"); }
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void setSecret(String name, String value) {
            try { java.io.File f = new java.io.File(getNoBackupFilesDir(), "secret_" + name.replaceAll("[^a-z_]", ""));
                if (value == null || value.isEmpty()) { f.delete(); return; }
                try (java.io.FileOutputStream out = new java.io.FileOutputStream(f)) { out.write(value.getBytes("UTF-8")); }
            } catch (Exception ignored) { }
        }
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
        @JavascriptInterface
        public boolean speak(String id, String text, String lang, float rate, float pitch) {
            String[] p = new String[]{id, text, lang, String.valueOf(rate), String.valueOf(pitch)};
            synchronized (ttsPending) { if (!ttsReady) { ttsPending.add(p); return true; } }
            doSpeak(p); return true;
        }
        @JavascriptInterface
        public void stopSpeaking() { synchronized (ttsPending) { ttsPending.clear(); } try { if (tts != null) tts.stop(); } catch (Exception ignored) { } }
        @JavascriptInterface
        public String voices() {
            org.json.JSONArray a = new org.json.JSONArray();
            try { if (ttsReady && tts.getVoices() != null) for (android.speech.tts.Voice v : tts.getVoices())
                a.put(new org.json.JSONObject().put("name", v.getName()).put("lang", v.getLocale().toLanguageTag()).put("local", !v.isNetworkConnectionRequired())); } catch (Exception ignored) { }
            return a.toString();
        }
        @JavascriptInterface
        public void listen(final String id, final String lang) { runOnUiThread(new Runnable() { @Override public void run() { startListening(id, lang); } }); }
        @JavascriptInterface
        public void stopListening() { runOnUiThread(new Runnable() { @Override public void run() { try { if (recognizer != null) recognizer.stopListening(); } catch (Exception ignored) { } } }); }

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
                final android.print.PrintDocumentAdapter inner = web.createPrintDocumentAdapter("Luma Spanish");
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
                try { pm.print("Luma Spanish", wrapped, new android.print.PrintAttributes.Builder().build()); }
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
                        sendUpdateMessage("Turn on \"Allow from this source\" for Luma Spanish, then come back and tap Install again.");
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
