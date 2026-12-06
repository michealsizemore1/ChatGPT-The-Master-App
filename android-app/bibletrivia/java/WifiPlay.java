package com.sizemore.bibletrivia;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/**
 * 📶 Two-phone Bible Trivia Wheel over the home Wi-Fi (Nov 30 2026). One phone hosts: it opens a socket and announces
 * itself on the local network (Android's network service discovery, "_sizbtrivia._tcp.). The other phone finds it
 * and connects. The page sends one line of JSON per move; nothing leaves the home network.
 * Events go to the page as window.YNet.on({t:'found'|'conn'|'msg'|'lost'|'err', ...}).
 */
public class WifiPlay {
    private static final String TYPE = "_sizbtrivia._tcp.";
    private final Context ctx;
    private final WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newCachedThreadPool();
    private final ExecutorService out = Executors.newSingleThreadExecutor();
    private NsdManager nsd;
    private ServerSocket server;
    private Socket sock;
    private OutputStream os;
    private NsdManager.RegistrationListener reg;
    private NsdManager.DiscoveryListener disc;
    private WifiManager.MulticastLock lock;
    private final ArrayDeque<NsdServiceInfo> toResolve = new ArrayDeque<>();
    private boolean resolving = false;
    // Staying connected: the guest remembers the host and keeps reconnecting; the host keeps listening.
    private volatile boolean want = false;      // a game link is wanted (until close())
    private volatile String lastHost = null; private volatile int lastPort = 0;
    private volatile long lastIn = 0;
    private Runnable pinger;

    public WifiPlay(Context ctx, WebView web) { this.ctx = ctx; this.web = web; }

    private void emit(JSONObject o) {
        final String js = "window.YNet&&YNet.on(" + o.toString() + ")";
        ui.post(() -> { try { web.evaluateJavascript(js, null); } catch (Exception e) { } });
    }
    private void emit(String t, String k, String v) { try { JSONObject o = new JSONObject().put("t", t); if (k != null) o.put(k, v); emit(o); } catch (Exception e) { } }
    private NsdManager nsd() { if (nsd == null) nsd = (NsdManager) ctx.getSystemService(Context.NSD_SERVICE); return nsd; }

    /** This phone's address on the Wi-Fi (shown so the other phone can type it in if it can't find the game). */
    @JavascriptInterface public String ip() {
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses()))
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) return a.getHostAddress();
            }
        } catch (Exception e) { }
        return "";
    }

    /** Host a game: listen on a port and announce it as "Trivia · <name>". */
    @JavascriptInterface public int host(final String name) {
        close();
        try {
            server = new ServerSocket(0);
            final int port = server.getLocalPort();
            NsdServiceInfo info = new NsdServiceInfo();
            info.setServiceName("Trivia · " + (name == null || name.isEmpty() ? "Player" : name));
            info.setServiceType(TYPE);
            info.setPort(port);
            reg = new NsdManager.RegistrationListener() {
                public void onServiceRegistered(NsdServiceInfo i) { }
                public void onRegistrationFailed(NsdServiceInfo i, int c) { emit("err", "m", "Couldn't announce the game (" + c + "). The other phone can still join by typing this phone's address."); }
                public void onServiceUnregistered(NsdServiceInfo i) { }
                public void onUnregistrationFailed(NsdServiceInfo i, int c) { }
            };
            try { nsd().registerService(info, NsdManager.PROTOCOL_DNS_SD, reg); } catch (Exception e) { reg = null; }
            final ServerSocket ss = server;
            want = true; lastHost = null;
            GameLinkService.start(ctx, "Hosting a game"); askNotify();
            io.execute(() -> {
                // Keep accepting: if the other phone drops off and comes back, its new connection replaces the old one.
                while (!ss.isClosed()) {
                    try { Socket s = ss.accept(); Socket old = sock; if (old != null) { sock = null; try { old.close(); } catch (Exception e) { } } attach(s); }
                    catch (Exception e) { if (ss.isClosed()) break; }
                }
            });
            return port;
        } catch (Exception e) { emit("err", "m", "Couldn't start hosting: " + e.getMessage()); return 0; }
    }

    /** Look for games hosted on this Wi-Fi. */
    @JavascriptInterface public void find() {
        stopFind();
        try {
            WifiManager wm = (WifiManager) ctx.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            lock = wm.createMulticastLock("trivia"); lock.setReferenceCounted(false); lock.acquire();
        } catch (Exception e) { }
        disc = new NsdManager.DiscoveryListener() {
            public void onDiscoveryStarted(String t) { }
            public void onDiscoveryStopped(String t) { }
            public void onStartDiscoveryFailed(String t, int c) { emit("err", "m", "Couldn't search the Wi-Fi (" + c + ")."); }
            public void onStopDiscoveryFailed(String t, int c) { }
            public void onServiceFound(NsdServiceInfo i) { synchronized (toResolve) { toResolve.add(i); } nextResolve(); }
            public void onServiceLost(NsdServiceInfo i) { emit("gone", "name", i.getServiceName()); }
        };
        try { nsd().discoverServices(TYPE, NsdManager.PROTOCOL_DNS_SD, disc); } catch (Exception e) { disc = null; emit("err", "m", "Couldn't search the Wi-Fi."); }
    }
    @SuppressWarnings("deprecation")
    private void nextResolve() {
        NsdServiceInfo i;
        synchronized (toResolve) { if (resolving || toResolve.isEmpty()) return; resolving = true; i = toResolve.poll(); }
        try {
            nsd().resolveService(i, new NsdManager.ResolveListener() {
                public void onResolveFailed(NsdServiceInfo s, int c) { synchronized (toResolve) { resolving = false; } nextResolve(); }
                public void onServiceResolved(NsdServiceInfo s) {
                    try {
                        InetAddress h = s.getHost();
                        emit(new JSONObject().put("t", "found").put("name", s.getServiceName()).put("host", h == null ? "" : h.getHostAddress()).put("port", s.getPort()));
                    } catch (Exception e) { }
                    synchronized (toResolve) { resolving = false; } nextResolve();
                }
            });
        } catch (Exception e) { synchronized (toResolve) { resolving = false; } }
    }
    @JavascriptInterface public void stopFind() {
        if (disc != null) { try { nsd().stopServiceDiscovery(disc); } catch (Exception e) { } disc = null; }
        synchronized (toResolve) { toResolve.clear(); resolving = false; }
        if (lock != null) { try { lock.release(); } catch (Exception e) { } lock = null; }
    }

    /** Join a hosted game at host:port. */
    @JavascriptInterface public void join(final String host, final int port) {
        stopFind();
        want = true; lastHost = host; lastPort = port;
        GameLinkService.start(ctx, "Joining a game"); askNotify();
        io.execute(() -> {
            try { Socket s = new Socket(); s.connect(new InetSocketAddress(host, port), 6000); attach(s); }
            catch (Exception e) { want = false; lastHost = null; GameLinkService.stop(ctx); emit("err", "m", "Couldn't connect to " + host + ". Are both phones on the same Wi-Fi?"); }
        });
    }
    /** Guest: after a drop, try the host again every few seconds for up to 20 minutes. */
    private void reconnect() {
        final String h = lastHost; final int p = lastPort;
        if (!want || h == null) return;
        io.execute(() -> {
            long until = System.currentTimeMillis() + 20 * 60 * 1000L;
            while (want && lastHost != null && sock == null && System.currentTimeMillis() < until) {
                try { Thread.sleep(3000); } catch (Exception e) { }
                if (!want || sock != null) return;
                try { Socket s = new Socket(); s.connect(new InetSocketAddress(h, p), 4000); attach(s); return; } catch (Exception e) { }
            }
            if (want && sock == null) emit("err", "m", "Couldn't reach the other phone. Host or join again from the menu.");
        });
    }
    /** Android 13+: ask once to show the quiet "Wi-Fi game on" notification (the game works either way). */
    private void askNotify() {
        if (android.os.Build.VERSION.SDK_INT < 33 || !(ctx instanceof android.app.Activity)) return;
        ui.post(() -> { try { if (ctx.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED)
            ((android.app.Activity) ctx).requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 77); } catch (Exception e) { } });
    }
    private void startPings() {
        if (pinger != null) return;
        pinger = new Runnable() { public void run() {
            if (!want) { pinger = null; return; }
            if (sock != null) {
                send("{\"t\":\"ping\"}");
                // Nothing heard for 40 s: the link is dead even if Android hasn't noticed. Drop it so we reconnect.
                if (lastIn > 0 && System.currentTimeMillis() - lastIn > 40_000) { Socket s = sock; try { if (s != null) s.close(); } catch (Exception e) { } }
            }
            ui.postDelayed(this, 10_000);
        } };
        ui.postDelayed(pinger, 10_000);
    }

    private void attach(Socket s) throws Exception {
        s.setTcpNoDelay(true); s.setKeepAlive(true);
        sock = s; os = s.getOutputStream(); lastIn = System.currentTimeMillis();
        GameLinkService.start(ctx, "Connected — the game stays on in the background");
        ui.post(this::startPings);
        emit("conn", "peer", s.getInetAddress().getHostAddress());
        final Socket me = s;
        io.execute(() -> {
            try {
                BufferedReader r = new BufferedReader(new InputStreamReader(me.getInputStream(), StandardCharsets.UTF_8));
                String line;
                while ((line = r.readLine()) != null) { lastIn = System.currentTimeMillis(); if (line.equals("{\"t\":\"ping\"}")) continue; emit("msg", "d", line); }
            } catch (Exception e) { }
            try { me.close(); } catch (Exception e) { }
            if (me == sock) { sock = null; os = null; emit("lost", null, null); if (want) reconnect(); }
        });
    }

    /** Send one message (a line of JSON) to the other phone. */
    @JavascriptInterface public boolean send(final String line) {
        final OutputStream o = os;
        if (o == null) return false;
        out.execute(() -> {
            try { o.write((line.replace("\n", " ") + "\n").getBytes(StandardCharsets.UTF_8)); o.flush(); }
            catch (Exception e) { }
        });
        return true;
    }
    @JavascriptInterface public boolean connected() { return sock != null && sock.isConnected() && !sock.isClosed(); }

    private void unregister() { if (reg != null) { try { nsd().unregisterService(reg); } catch (Exception e) { } reg = null; } }

    /** Hang up: stop hosting, searching and the connection. */
    @JavascriptInterface public void close() {
        want = false; lastHost = null; GameLinkService.stop(ctx);
        stopFind(); unregister();
        Socket s = sock; sock = null; os = null;
        if (s != null) { try { s.close(); } catch (Exception e) { } }
        if (server != null) { try { server.close(); } catch (Exception e) { } server = null; }
    }
}
