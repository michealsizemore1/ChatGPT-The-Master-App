package com.sizemore.encore;

import android.media.MediaMetadataRetriever;
import android.net.Uri;
import com.google.android.gms.wearable.ChannelClient;
import com.google.android.gms.wearable.MessageEvent;
import com.google.android.gms.wearable.Wearable;
import com.google.android.gms.wearable.WearableListenerService;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Talks to Encore on the phone (see the phone's WatchLink.java). An album arrives on the "/en/send" channel; Google
 * Play services writes the whole stream to files/incoming.bin by itself (receiveFile), so a long transfer doesn't
 * depend on this service staying alive. When the stream ends normally the bundle is unpacked into a temporary folder,
 * each song's length is read, and the folder replaces any older copy of the album. Then "/en/got" goes back.
 */
public class EnListener extends WearableListenerService {
    static volatile boolean receiving;

    @Override
    public void onMessageReceived(MessageEvent e) {
        String path = e.getPath();
        if ("/en/del".equals(path)) {
            String id = new String(e.getData(), StandardCharsets.UTF_8);
            if (id.equals(PlayerService.albumId())) PlayerService.cmd(this, "stop", null);
            Store.delete(this, id);
            reply(e.getSourceNodeId());
        } else if ("/en/list".equals(path)) reply(e.getSourceNodeId());
    }

    private void reply(String node) {
        try {
            JSONArray all = Store.albums(this), out = new JSONArray();
            for (int i = 0; i < all.length(); i++) {
                JSONObject b = all.getJSONObject(i);
                out.put(new JSONObject().put("id", b.optString("id")).put("title", b.optString("title")).put("artist", b.optString("artist"))
                        .put("bytes", b.optLong("bytes")).put("n", b.optJSONArray("tracks") != null ? b.optJSONArray("tracks").length() : 0));
            }
            Wearable.getMessageClient(this).sendMessage(node, "/en/listed", out.toString().getBytes(StandardCharsets.UTF_8));
        } catch (Exception ignored) { }
    }

    @Override
    public void onChannelOpened(ChannelClient.Channel ch) {
        if (!"/en/send".equals(ch.getPath())) return;
        File f = Store.incoming(this); f.delete();
        receiving = true;
        Wearable.getChannelClient(this).receiveFile(ch, Uri.fromFile(f), false);
    }

    @Override
    public void onInputClosed(ChannelClient.Channel ch, int closeReason, int appErrorCode) {
        if (!"/en/send".equals(ch.getPath())) return;
        final String node = ch.getNodeId();
        try { Wearable.getChannelClient(this).close(ch); } catch (Exception ignored) { }
        if (closeReason != ChannelClient.ChannelCallback.CLOSE_REASON_NORMAL) {
            Store.incoming(this).delete(); receiving = false;
            send(node, "/en/fail", "The transfer to the watch was interrupted. Try again with the phone close to the watch.");
            return;
        }
        new Thread(() -> {
            String id = null;
            try { id = unpack(); send(node, "/en/got", id); }
            catch (Exception ex) { send(node, "/en/fail", "The watch couldn't save the album: " + (ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName())); }
            finally { Store.incoming(this).delete(); receiving = false; }
        }).start();
    }

    private void send(String node, String path, String body) {
        try { Wearable.getMessageClient(this).sendMessage(node, path, body.getBytes(StandardCharsets.UTF_8)); } catch (Exception ignored) { }
    }

    private String unpack() throws Exception {
        File src = Store.incoming(this);
        try (DataInputStream in = new DataInputStream(new BufferedInputStream(new FileInputStream(src), 64 * 1024))) {
            int ml = in.readInt(); if (ml <= 0 || ml > 4_000_000) throw new Exception("bad header");
            byte[] mb = new byte[ml]; in.readFully(mb);
            JSONObject m = new JSONObject(new String(mb, StandardCharsets.UTF_8));
            String id = Store.safe(m.getString("id")); if (id.isEmpty()) throw new Exception("no id");
            File tmp = new File(Store.root(this), ".in-" + id); Store.deleteTree(tmp); tmp.mkdirs();
            int n = in.readInt(); byte[] buf = new byte[64 * 1024];
            for (int i = 0; i < n; i++) {
                String name = in.readUTF(); long len = in.readLong();
                if (!name.matches("[A-Za-z0-9._-]+") || name.startsWith(".") || len < 0) throw new Exception("bad file name");
                try (OutputStream out = new FileOutputStream(new File(tmp, name))) {
                    long left = len;
                    while (left > 0) { int r = in.read(buf, 0, (int) Math.min(buf.length, left)); if (r < 0) throw new Exception("the album arrived incomplete"); out.write(buf, 0, r); left -= r; }
                }
            }
            JSONArray ch = m.getJSONArray("tracks");
            for (int i = 0; i < ch.length(); i++) {
                JSONObject c = ch.getJSONObject(i); File f = new File(tmp, c.getString("file"));
                if (!f.isFile()) throw new Exception("a song file is missing");
                MediaMetadataRetriever r = new MediaMetadataRetriever();
                try { r.setDataSource(f.getPath()); String d = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION); c.put("ms", d == null ? 0 : Long.parseLong(d)); }
                catch (Exception ignored) { c.put("ms", 0); }
                finally { try { r.release(); } catch (Exception ignored) { } }
            }
            Store.write(new File(tmp, "album.json"), m.toString());
            if (id.equals(PlayerService.albumId())) PlayerService.cmd(this, "stop", null);
            File dst = Store.dir(this, id); Store.deleteTree(dst);
            if (!tmp.renameTo(dst)) throw new Exception("couldn't move the album into place");
            return id;
        }
    }
}
