package com.sizemore.droneacademy;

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
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.webkit.WebView;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * 🗄 All-apps backup (Nov 28 2026). BeyondStride's nightly backup collects a copy of this app's saved data through here,
 * so one file in Downloads/BeyondStride holds everything, and one restore puts every app back.
 *
 * The copy is a snapshot of everything the page keeps (localStorage and IndexedDB, photos included — never API keys,
 * tokens or passwords), made each time the app goes to the background (at most every 5 minutes).
 * Only BeyondStride — the real one, checked by its signing certificate — can read the snapshot or hand back a restore.
 * A restore waits in this app's storage and is put back the next time the app opens, before the page starts.
 */
public class AllBackupProvider extends ContentProvider {
    static final String BS_PKG = "io.github.michealsizemore1.beyondstride";
    static final String BS_CERT = "5fc49193da0f0bde515b72ac2e00c3443bb3a7bce741283d267b0669d4944f71";
    static final String START = "file:///android_asset/www/index.html";
    private static final long MIN_GAP = 5 * 60_000L;

    static File dir(Context c) { File d = new File(c.getFilesDir(), "allbackup"); d.mkdirs(); return d; }
    static File snapFile(Context c) { return new File(dir(c), "snapshot.json"); }
    static File snapTmp(Context c) { return new File(dir(c), "snapshot.tmp"); }
    static File restoreFile(Context c) { return new File(dir(c), "restore.json"); }
    static File restoreTmp(Context c) { return new File(dir(c), "restore.tmp"); }
    private static android.content.SharedPreferences prefs(Context c) { return c.getSharedPreferences("allbackup", 0); }

    // ---------------------------------------------------------------- snapshot (the app side)
    private static long lastStart = 0L;
    private static Writer snapOut;

    /** Called when the app goes to the background: asks the page for a fresh snapshot (at most every 5 minutes). */
    static void snapshot(WebView web, Context c, boolean force) {
        long now = System.currentTimeMillis();
        if (!force && now - lastStart < MIN_GAP) return;
        if (restoreFile(c).exists()) return;   // don't overwrite the backup copy while a restore is waiting
        lastStart = now;
        try { web.evaluateJavascript(SNAP_JS.replace("__PKG__", c.getPackageName()), null); } catch (Exception ignored) { }
    }
    static synchronized void snapBegin(Context c) {
        try { if (snapOut != null) snapOut.close(); } catch (Exception ignored) { }
        try { snapOut = new OutputStreamWriter(new FileOutputStream(snapTmp(c)), StandardCharsets.UTF_8); } catch (Exception e) { snapOut = null; }
    }
    static synchronized void snapPart(String s) { try { if (snapOut != null) snapOut.write(s); } catch (Exception e) { snapOut = null; } }
    static synchronized void snapDone(Context c, String info) {
        if (snapOut == null) return;
        try { snapOut.close(); } catch (Exception e) { snapOut = null; return; }
        snapOut = null;
        File tmp = snapTmp(c), dst = snapFile(c);
        if (tmp.length() > 0 && (!dst.exists() || dst.delete()) && tmp.renameTo(dst))
            prefs(c).edit().putLong("at", System.currentTimeMillis()).putString("info", info == null ? "" : info).apply();
    }

    // ---------------------------------------------------------------- restore (the app side)
    private static String restoreText;
    static boolean restorePending(Context c) { return restoreFile(c).exists(); }
    static boolean applying() { return restoreText != null; }

    /** If BeyondStride left a restore, loads a small page (same storage as the app) that puts it back, then opens the app. */
    static boolean applyRestore(WebView web, Context c) {
        if (!restorePending(c)) return false;
        try {
            byte[] b = java.nio.file.Files.readAllBytes(restoreFile(c).toPath());
            restoreText = new String(b, StandardCharsets.UTF_8);
        } catch (Exception e) { restoreFile(c).delete(); return false; }
        web.loadDataWithBaseURL(START, SHIM_HTML, "text/html", "utf-8", null);
        return true;
    }
    static int restoreParts() { return restoreText == null ? 0 : (restoreText.length() + 399_999) / 400_000; }
    static String restorePart(int i) {
        if (restoreText == null) return "";
        int a = i * 400_000, b = Math.min(restoreText.length(), a + 400_000);
        return a >= b ? "" : restoreText.substring(a, b);
    }
    static void restoreDone(Context c, String msg) {
        restoreText = null;
        if (msg != null && msg.startsWith("ok")) {
            restoreFile(c).delete();
            prefs(c).edit().putLong("restoredAt", System.currentTimeMillis()).putString("restored", msg).apply();
            lastStart = 0L;
        } else {
            // Keep it for one more try; after 3 failures give up so the app still opens.
            int n = prefs(c).getInt("restoreFails", 0) + 1;
            if (n >= 3) { restoreFile(c).delete(); n = 0; }
            prefs(c).edit().putInt("restoreFails", n).putString("restored", msg == null ? "failed" : msg).apply();
        }
    }

    // ---------------------------------------------------------------- the provider (BeyondStride's side)
    private boolean callerOk() {
        String caller = getCallingPackage();
        return BS_PKG.equals(caller) && certOk(getContext(), caller);
    }
    @SuppressWarnings("deprecation")
    static boolean certOk(Context ctx, String pkg) {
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
                if (BS_CERT.equals(sb.toString())) return true;
            }
        } catch (Exception ignored) { }
        return false;
    }

    @Override public boolean onCreate() { return true; }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] args, String sort) {
        if (!callerOk()) return null;
        Context c = getContext();
        MatrixCursor m = new MatrixCursor(new String[]{"at", "bytes", "info", "restorePending", "restoredAt", "restored"});
        File f = snapFile(c);
        m.addRow(new Object[]{f.exists() ? prefs(c).getLong("at", f.lastModified()) : 0L, f.exists() ? f.length() : 0L, prefs(c).getString("info", ""),
            restorePending(c) ? 1 : 0, prefs(c).getLong("restoredAt", 0L), prefs(c).getString("restored", "")});
        return m;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!callerOk()) throw new SecurityException("Only BeyondStride can use this");
        Context c = getContext();
        String what = uri.getLastPathSegment();
        if ("snapshot".equals(what) && "r".equals(mode)) {
            File f = snapFile(c);
            if (!f.exists()) throw new FileNotFoundException("No snapshot yet — open the app once");
            return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
        }
        if ("restore".equals(what) && mode.contains("w"))
            return ParcelFileDescriptor.open(restoreTmp(c), ParcelFileDescriptor.MODE_WRITE_ONLY | ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE);
        throw new FileNotFoundException(what);
    }

    /** "restoreReady": the restore file BeyondStride just wrote is complete — it's put back the next time the app opens. */
    @Override
    public Bundle call(String method, String arg, Bundle extras) {
        Bundle out = new Bundle();
        if (!callerOk()) { out.putBoolean("ok", false); return out; }
        Context c = getContext();
        if ("restoreReady".equals(method)) {
            File tmp = restoreTmp(c), dst = restoreFile(c);
            boolean ok = tmp.length() > 0 && (!dst.exists() || dst.delete()) && tmp.renameTo(dst);
            if (ok) prefs(c).edit().putInt("restoreFails", 0).apply();
            out.putBoolean("ok", ok);
        }
        return out;
    }

    @Override public String getType(Uri uri) { return "application/json"; }
    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }

    // ---------------------------------------------------------------- the page side
    /** Copies everything the page keeps (localStorage + every IndexedDB database, photos as data) to AndroidApp.bsSnap*. */
    static final String SNAP_JS = """
(function(){
if(window.__bsSnapBusy&&Date.now()-window.__bsSnapBusy<120000)return 'busy';window.__bsSnapBusy=Date.now();
function safe(k){var l=String(k||'').toLowerCase();return !(l==='ai_key'||/api[_-]?key|apikey|secret|token|password|passcode|service_role|anthropic|openai|gemini/.test(l));}
function b64(buf){var s='',u=new Uint8Array(buf);for(var i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s);}
function blobUrl(b){return new Promise(function(res){var r=new FileReader();r.onload=function(){res(r.result);};r.onerror=function(){res('');};r.readAsDataURL(b);});}
async function walk(v){
  if(v===null||typeof v!=='object')return v;
  if(typeof Blob!=='undefined'&&v instanceof Blob)return {__bsblob:await blobUrl(v),name:(v.name||null)};
  if(v instanceof Date)return {__bsdate:v.toISOString()};
  if(v instanceof ArrayBuffer)return {__bsab:b64(v)};
  if(ArrayBuffer.isView(v))return {__bsta:v.constructor.name,b:b64(v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength))};
  if(Array.isArray(v)){var a=new Array(v.length);for(var i=0;i<v.length;i++)a[i]=await walk(v[i]);return a;}
  var o={};for(var k in v){if(Object.prototype.hasOwnProperty.call(v,k))o[k]=await walk(v[k]);}return o;}
function dumpDb(name){return new Promise(function(res){var done=false,fin=function(x){if(!done){done=true;res(x);}};setTimeout(function(){fin(null);},20000);
  var r;try{r=indexedDB.open(name);}catch(e){fin(null);return;}
  r.onerror=function(){fin(null);};r.onblocked=function(){fin(null);};
  r.onsuccess=function(){var db=r.result,out={version:db.version,stores:{}},names=[].slice.call(db.objectStoreNames);if(!names.length){db.close();fin(out);return;}
    var left=names.length;names.forEach(function(st){var tx,os;try{tx=db.transaction(st,'readonly');os=tx.objectStore(st);}catch(e){if(--left===0){db.close();fin(out);}return;}
      var meta={keyPath:os.keyPath,autoIncrement:os.autoIncrement,indexes:[].slice.call(os.indexNames).map(function(n){var ix=os.index(n);return {name:n,keyPath:ix.keyPath,unique:ix.unique,multiEntry:ix.multiEntry};}),records:[]};
      var c=os.openCursor();c.onsuccess=function(){var cur=c.result;if(cur){meta.records.push([cur.key,cur.value]);cur.continue();}else{out.stores[st]=meta;if(--left===0){db.close();fin(out);}}};
      c.onerror=function(){if(--left===0){db.close();fin(out);}};});};});}
(async function(){try{
  var ls={},n=0;for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(!safe(k))continue;ls[k]=localStorage.getItem(k);n++;}
  var idb={},recs=0,names=[];try{if(indexedDB.databases)names=(await indexedDB.databases()).map(function(d){return d.name;}).filter(Boolean);}catch(e){}
  for(var j=0;j<names.length;j++){var d=await dumpDb(names[j]);if(!d)continue;for(var st in d.stores){var m=d.stores[st];m.records=await walk(m.records);recs+=m.records.length;}idb[names[j]]=d;}
  var json=JSON.stringify({format:'sizemore-app-snapshot',version:1,app:'__PKG__',createdAt:new Date().toISOString(),items:n,records:recs,localStorage:ls,indexedDB:idb});
  AndroidApp.bsSnapStart();for(var p=0;p<json.length;p+=400000)AndroidApp.bsSnapPart(json.slice(p,p+400000));
  AndroidApp.bsSnapDone(n+' saved items'+(recs?' · '+recs+' stored records':''));
}catch(e){}window.__bsSnapBusy=0;})();
return 'started';})()
""";

    /** The page that puts a restore back (same storage as the app), then opens the app. */
    static final String SHIM_HTML = """
<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="background:#0E1517;color:#e5e7eb;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:90vh;text-align:center">
<div><div style="font-size:42px">🗄</div><p style="font-size:17px;font-weight:700">Restoring from your BeyondStride backup…</p><p id="s" style="opacity:.7;font-size:13px"></p></div>
<script>
function safe(k){var l=String(k||'').toLowerCase();return !(l==='ai_key'||/api[_-]?key|apikey|secret|token|password|passcode|service_role|anthropic|openai|gemini/.test(l));}
function unb64(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;}
async function unwalk(v){
  if(v===null||typeof v!=='object')return v;
  if(Array.isArray(v)){var a=new Array(v.length);for(var i=0;i<v.length;i++)a[i]=await unwalk(v[i]);return a;}
  if('__bsblob' in v){try{var b=await (await fetch(v.__bsblob)).blob();if(v.name&&typeof File!=='undefined')return new File([b],v.name,{type:b.type});return b;}catch(e){return null;}}
  if('__bsdate' in v)return new Date(v.__bsdate);
  if('__bsab' in v)return unb64(v.__bsab);
  if('__bsta' in v){var C=window[v.__bsta]||Uint8Array;return new C(unb64(v.b));}
  var o={};for(var k in v)o[k]=await unwalk(v[k]);return o;}
function req(r){return new Promise(function(res,rej){r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};r.onblocked=function(){res(null);};});}
function done(m){try{AndroidApp.bsRestoreDone(m);}catch(e){}setTimeout(function(){location.replace('file:///android_asset/www/index.html');},m.indexOf('ok')===0?400:2500);}
(async function(){try{
  var n=AndroidApp.bsRestoreParts(),s='';for(var i=0;i<n;i++)s+=AndroidApp.bsRestorePart(i);
  var o=JSON.parse(s);s=null;if(!o||o.format!=='sizemore-app-snapshot'){done('not a snapshot');return;}
  var keep={};for(var j=0;j<localStorage.length;j++){var k=localStorage.key(j);if(!safe(k))keep[k]=localStorage.getItem(k);}
  localStorage.clear();var ls=o.localStorage||{},c=0;Object.keys(ls).forEach(function(k){try{localStorage.setItem(k,ls[k]);c++;}catch(e){}});
  Object.keys(keep).forEach(function(k){try{localStorage.setItem(k,keep[k]);}catch(e){}});
  var old=[];try{if(indexedDB.databases)old=(await indexedDB.databases()).map(function(d){return d.name;});}catch(e){}
  var dbs=o.indexedDB||{};
  for(var a=0;a<old.length;a++){try{await req(indexedDB.deleteDatabase(old[a]));}catch(e){}}
  var recs=0;
  for(var name in dbs){var d=dbs[name];document.getElementById('s').textContent=name;
    var r=indexedDB.open(name,d.version||1);
    r.onupgradeneeded=function(dd){return function(){var db=r.result;Object.keys(dd.stores||{}).forEach(function(st){var m=dd.stores[st];if(db.objectStoreNames.contains(st))return;
      var opt={};if(m.keyPath!==null&&m.keyPath!==undefined)opt.keyPath=m.keyPath;if(m.autoIncrement)opt.autoIncrement=true;var os=db.createObjectStore(st,opt);
      (m.indexes||[]).forEach(function(ix){try{os.createIndex(ix.name,ix.keyPath,{unique:!!ix.unique,multiEntry:!!ix.multiEntry});}catch(e){}});});};}(d);
    var db=await req(r);if(!db)continue;
    for(var st in d.stores){var m=d.stores[st];if(!db.objectStoreNames.contains(st))continue;var rows=await unwalk(m.records||[]);
      await new Promise(function(res){var tx=db.transaction(st,'readwrite'),os=tx.objectStore(st);rows.forEach(function(kv){try{if(os.keyPath!==null&&os.keyPath!==undefined)os.put(kv[1]);else os.put(kv[1],kv[0]);recs++;}catch(e){}});
        tx.oncomplete=res;tx.onerror=res;tx.onabort=res;});}
    db.close();}
  done('ok: '+c+' saved items'+(recs?' · '+recs+' stored records':''));
}catch(e){done('failed: '+e);}})();
</script></body></html>
""";
}
