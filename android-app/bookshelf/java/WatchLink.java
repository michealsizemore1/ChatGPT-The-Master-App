package com.sizemore.bookshelf;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import com.google.android.gms.tasks.Tasks;
import com.google.android.gms.wearable.CapabilityClient;
import com.google.android.gms.wearable.CapabilityInfo;
import com.google.android.gms.wearable.ChannelClient;
import com.google.android.gms.wearable.DataClient;
import com.google.android.gms.wearable.DataEvent;
import com.google.android.gms.wearable.DataEventBuffer;
import com.google.android.gms.wearable.DataItem;
import com.google.android.gms.wearable.DataItemBuffer;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.PutDataRequest;
import com.google.android.gms.wearable.MessageClient;
import com.google.android.gms.wearable.MessageEvent;
import com.google.android.gms.wearable.Node;
import com.google.android.gms.wearable.Wearable;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * ⌚ Sends books to the Bookshelf watch app (Dec 24 2026, owner: "a watch app for my books, audio only").
 * The watch app has the same package name and signing key, so the Wear OS data layer connects them. It announces
 * the capability "bookshelf_watch". A book goes over one channel ("/bk/send"): an int length + the manifest JSON,
 * an int file count, then per file a UTF name, a long length and the bytes (cover.jpg, then 01.mp3 …). The watch
 * writes it into a temporary folder and only swaps it in once every byte has arrived. Messages: "/bk/list" (watch
 * answers "/bk/listed" with its books), "/bk/del" (book id), "/bk/got" / "/bk/fail" from the watch when a book lands.
 * Results go to the page as window.BKW.on({t:'status'|'prog'|'done'|'err'|'listed', …}).
 */
public final class WatchLink {
    static final String CAP = "bookshelf_watch";
    static volatile String sending;      // book id on its way, or null
    static volatile int pct;
    static volatile boolean cancel;
    static volatile ChannelClient.Channel channel;
    private static MessageClient.OnMessageReceivedListener listener;
    private static DataClient.OnDataChangedListener dataListener;

    private WatchLink() { }

    static void event(JSONObject o) { MainActivity.toPage("window.BKW&&BKW.on(" + o + ")"); }
    static void err(String msg) { try { event(new JSONObject().put("t", "err").put("msg", msg)); } catch (Exception ignored) { } }

    /** Called from MainActivity.onResume / onPause: answers from the watch only matter while the page is open. */
    static void listen(Context c, boolean on) {
        MessageClient mc = Wearable.getMessageClient(c);
        DataClient dc = Wearable.getDataClient(c);
        if (listener != null) { mc.removeListener(listener); listener = null; }
        if (dataListener != null) { dc.removeListener(dataListener); dataListener = null; }
        if (!on) return;
        // 🔄 the watch's listening spots arrive as data items "/bk/wpos/<id>"
        dataListener = (DataEventBuffer events) -> {
            JSONArray out = new JSONArray();
            for (DataEvent ev : events) {
                if (ev.getType() != DataEvent.TYPE_CHANGED) continue;
                JSONObject o = spot(ev.getDataItem()); if (o != null) out.put(o);
            }
            if (out.length() > 0) try { event(new JSONObject().put("t", "wpos").put("list", out)); } catch (Exception ignored) { }
        };
        dc.addListener(dataListener);
        listener = (MessageEvent e) -> {
            try {
                String body = new String(e.getData(), StandardCharsets.UTF_8);
                if ("/bk/listed".equals(e.getPath())) event(new JSONObject().put("t", "listed").put("books", new JSONArray(body)));
                else if ("/bk/got".equals(e.getPath())) event(new JSONObject().put("t", "done").put("id", body));
                else if ("/bk/fail".equals(e.getPath())) err(body);
            } catch (Exception ignored) { }
        };
        mc.addListener(listener);
    }

    static JSONObject spot(DataItem it) {
        try {
            if (it == null || it.getUri().getPath() == null || !it.getUri().getPath().startsWith("/bk/wpos/")) return null;
            return new JSONObject(DataMapItem.fromDataItem(it).getDataMap().getString("j", "{}"));
        } catch (Exception e) { return null; }
    }

    /** 🔄 Every spot the watch has shared (kept by Play services even while the page was closed). */
    static void positions(final Context c) {
        new Thread(() -> {
            try {
                android.net.Uri u = new android.net.Uri.Builder().scheme(PutDataRequest.WEAR_URI_SCHEME).path("/bk/wpos/").build();
                DataItemBuffer buf = Tasks.await(Wearable.getDataClient(c).getDataItems(u, DataClient.FILTER_PREFIX));
                JSONArray out = new JSONArray();
                for (DataItem it : buf) { JSONObject o = spot(it); if (o != null) out.put(o); }
                buf.release();
                if (out.length() > 0) event(new JSONObject().put("t", "wpos").put("list", out));
            } catch (Exception ignored) { }
        }).start();
    }

    /** 🔄 The phone's spot for a book: {id, ci, ms, at, pct}. Delivered to the watch whenever they're next in touch. */
    static void putPos(Context c, String id, String json) {
        try {
            PutDataMapRequest r = PutDataMapRequest.create("/bk/ppos/" + BookStore.safe(id));
            r.getDataMap().putString("j", json);
            r.getDataMap().putLong("t", System.currentTimeMillis());
            Wearable.getDataClient(c).putDataItem(r.asPutDataRequest().setUrgent());
        } catch (Exception ignored) { }
    }

    static Node watch(Context c) throws Exception {
        CapabilityInfo ci = Tasks.await(Wearable.getCapabilityClient(c).getCapability(CAP, CapabilityClient.FILTER_REACHABLE));
        for (Node n : ci.getNodes()) return n;
        return null;
    }

    /** Is a watch there, does it have the app, what's on it, and is a book on its way? */
    static void status(final Context c) {
        new Thread(() -> {
            try {
                JSONObject o = new JSONObject().put("t", "status").put("sending", sending == null ? JSONObject.NULL : sending).put("pct", pct);
                Node n = watch(c);
                if (n == null) {
                    List<Node> all = Tasks.await(Wearable.getNodeClient(c).getConnectedNodes());
                    o.put("watch", all.isEmpty() ? JSONObject.NULL : all.get(0).getDisplayName()).put("installed", false);
                    event(o); return;
                }
                o.put("watch", n.getDisplayName()).put("installed", true);
                event(o);
                Tasks.await(Wearable.getMessageClient(c).sendMessage(n.getId(), "/bk/list", new byte[0]));
            } catch (Exception e) {
                try { event(new JSONObject().put("t", "status").put("watch", JSONObject.NULL).put("installed", false).put("error", "Google Play services couldn't reach the watch.")); } catch (Exception ignored) { }
            }
        }).start();
    }

    static void delete(final Context c, final String id) {
        new Thread(() -> {
            try { Node n = watch(c); if (n != null) Tasks.await(Wearable.getMessageClient(c).sendMessage(n.getId(), "/bk/del", id.getBytes(StandardCharsets.UTF_8))); }
            catch (Exception e) { err("Couldn't reach the watch."); }
        }).start();
    }

    static void cancelSend(Context c) {
        cancel = true;
        ChannelClient.Channel ch = channel;
        if (ch != null) try { Wearable.getChannelClient(c).close(ch); } catch (Exception ignored) { }
    }

    /** manifest: {id,title,author,narrator,cover,chapters:[{label,title,audio}]} with paths inside the book's folder. Returns "" or an error. */
    static String send(final Context c, final String manifest) {
        if (sending != null) return "A book is already on its way to the watch.";
        final JSONObject m;
        final File dir;
        try {
            m = new JSONObject(manifest);
            dir = new File(BookStore.dir(c, m.getString("id")));
            JSONArray ch = m.getJSONArray("chapters");
            for (int i = 0; i < ch.length(); i++) if (!new File(dir, ch.getJSONObject(i).getString("audio")).isFile()) return "This book's recording is missing a file. Add the book again.";
        } catch (Exception e) { return "Couldn't read this book."; }
        sending = m.optString("id"); pct = 0; cancel = false;
        WatchSendService.start(c);   // keeps going when you leave the app
        new Thread(() -> {
            OutputStream raw = null; boolean ok = false;
            try {
                Node n = watch(c);
                if (n == null) throw new Exception("The watch isn't connected, or Bookshelf isn't installed on it.");
                // Small cover for the watch (it's a 450-px screen); the book's own cover can be several MB.
                byte[] cover = null;
                String cp = m.optString("cover", "");
                if (!cp.isEmpty() && new File(dir, cp).isFile()) {
                    BitmapFactory.Options o = new BitmapFactory.Options(); o.inSampleSize = 1;
                    BitmapFactory.Options b = new BitmapFactory.Options(); b.inJustDecodeBounds = true; BitmapFactory.decodeFile(new File(dir, cp).getPath(), b);
                    while (b.outWidth / (o.inSampleSize * 2) >= 360) o.inSampleSize *= 2;
                    Bitmap bm = BitmapFactory.decodeFile(new File(dir, cp).getPath(), o);
                    if (bm != null) {
                        int w = 360, h = Math.round(bm.getHeight() * 360f / bm.getWidth());
                        Bitmap s = Bitmap.createScaledBitmap(bm, w, h, true);
                        ByteArrayOutputStream bos = new ByteArrayOutputStream(); s.compress(Bitmap.CompressFormat.JPEG, 82, bos); cover = bos.toByteArray();
                    }
                }
                JSONArray ch = m.getJSONArray("chapters");
                long total = 0;
                for (int i = 0; i < ch.length(); i++) total += new File(dir, ch.getJSONObject(i).getString("audio")).length();
                // The watch stores each chapter as NN.mp3; the manifest it keeps says so.
                JSONObject wm = new JSONObject().put("id", m.getString("id")).put("title", m.optString("title")).put("author", m.optString("author"))
                        .put("narrator", m.optString("narrator")).put("nar", m.optString("nar")).put("cover", cover != null ? "cover.jpg" : "").put("bytes", total).put("sent", System.currentTimeMillis());
                JSONArray wch = new JSONArray();
                for (int i = 0; i < ch.length(); i++) {
                    JSONObject x = ch.getJSONObject(i);
                    wch.put(new JSONObject().put("label", x.optString("label")).put("title", x.optString("title")).put("file", String.format(java.util.Locale.US, "%02d.mp3", i + 1)).put("ci", x.optInt("ci", i)));
                }
                wm.put("chapters", wch);
                ChannelClient cc = Wearable.getChannelClient(c);
                channel = Tasks.await(cc.openChannel(n.getId(), "/bk/send"));
                raw = Tasks.await(cc.getOutputStream(channel));
                DataOutputStream out = new DataOutputStream(new java.io.BufferedOutputStream(raw, 64 * 1024));
                byte[] mj = wm.toString().getBytes(StandardCharsets.UTF_8);
                out.writeInt(mj.length); out.write(mj);
                out.writeInt(ch.length() + (cover != null ? 1 : 0));
                if (cover != null) { out.writeUTF("cover.jpg"); out.writeLong(cover.length); out.write(cover); }
                long done = 0; byte[] buf = new byte[64 * 1024]; int last = -1;
                for (int i = 0; i < ch.length(); i++) {
                    File f = new File(dir, ch.getJSONObject(i).getString("audio"));
                    out.writeUTF(wch.getJSONObject(i).getString("file")); out.writeLong(f.length());
                    try (InputStream in = new FileInputStream(f)) {
                        int r;
                        while ((r = in.read(buf)) > 0) {
                            if (cancel) throw new Exception("cancel");
                            out.write(buf, 0, r); done += r;
                            pct = (int) (done * 100 / Math.max(1, total));
                            if (pct != last) { last = pct; event(new JSONObject().put("t", "prog").put("id", sending).put("pct", pct)); }
                        }
                    }
                }
                out.flush(); out.close(); raw = null; ok = true;
                // "done" comes from the watch ("/bk/got") once it has checked and saved every file.
            } catch (Exception e) {
                if (cancel) { try { event(new JSONObject().put("t", "err").put("msg", "Sending stopped.").put("cancel", true)); } catch (Exception ignored) { } }
                else err(e.getMessage() != null && !e.getMessage().isEmpty() ? e.getMessage() : "Sending to the watch failed.");
            } finally {
                if (raw != null) try { raw.close(); } catch (Exception ignored) { }
                ChannelClient.Channel chn = channel; channel = null;
                // After a good send the watch closes the channel when it has read everything (closing here could drop the tail).
                if (chn != null && !ok) try { Wearable.getChannelClient(c).close(chn); } catch (Exception ignored) { }
                sending = null;
            }
        }).start();
        return "";
    }
}
