package com.sizemore.bookshelf;

import android.content.Context;
import android.net.Uri;
import com.google.android.gms.tasks.Tasks;
import com.google.android.gms.wearable.DataClient;
import com.google.android.gms.wearable.DataItem;
import com.google.android.gms.wearable.DataItemBuffer;
import com.google.android.gms.wearable.DataMapItem;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.PutDataRequest;
import com.google.android.gms.wearable.Wearable;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 🔄 Listening spots shared with Bookshelf on the phone (Dec 24 2026, owner: "add syncing"). The watch puts its spot as
 * the data item "/bk/wpos/<id>" = {id, ci (the phone's chapter index), ms, at, pct, nar}; the phone puts "/bk/ppos/<id>"
 * = {id, ci, ms, at, pct}. Play services delivers them whenever the two are next in touch (even after a run without the
 * phone). The newer spot wins; a spot from the phone is never applied to the book that's playing on the watch right now.
 */
final class WatchSync {
    private WatchSync() { }

    static void push(Context c, String id) {
        try {
            JSONObject b = Store.book(c, id); if (b == null) return;
            JSONObject p = Store.pos(c, id); if (!p.has("at")) return;
            JSONArray ch = b.optJSONArray("chapters"); if (ch == null || ch.length() == 0) return;
            int k = Math.max(0, Math.min(p.optInt("c", 0), ch.length() - 1));
            JSONObject o = new JSONObject().put("id", b.optString("id")).put("ci", ch.getJSONObject(k).optInt("ci", k))
                    .put("ms", p.optLong("ms", 0)).put("at", p.optLong("at")).put("pct", Store.pct(b, p)).put("nar", b.optString("nar"));
            PutDataMapRequest r = PutDataMapRequest.create("/bk/wpos/" + Store.safe(id));
            r.getDataMap().putString("j", o.toString());
            Wearable.getDataClient(c).putDataItem(r.asPutDataRequest().setUrgent());
        } catch (Exception ignored) { }
    }

    /** A spot from the phone: {id, ci, ms, at}. */
    static void apply(Context c, String json) {
        try {
            JSONObject o = new JSONObject(json);
            String id = Store.safe(o.optString("id"));
            if (id.isEmpty() || id.equals(PlayerService.bookId()) && PlayerService.state().optBoolean("playing")) return;
            JSONObject b = Store.book(c, id); if (b == null) return;
            JSONObject mine = Store.pos(c, id);
            long at = o.optLong("at");
            if (at <= mine.optLong("at", 0) + 1500) return;
            JSONArray ch = b.optJSONArray("chapters"); if (ch == null) return;
            int ci = o.optInt("ci"), k = -1;
            for (int i = 0; i < ch.length(); i++) if (ch.getJSONObject(i).optInt("ci", i) == ci) { k = i; break; }
            if (k < 0) { // the phone is in a part without a recording (cover, cast): the nearest story at or after it
                for (int i = 0; i < ch.length(); i++) if (ch.getJSONObject(i).optInt("ci", i) > ci) { k = i; break; }
                if (k < 0) return;
                o.put("ms", 0);
            }
            long ms = Math.max(0, Math.min(o.optLong("ms"), Math.max(0, ch.getJSONObject(k).optLong("ms", Long.MAX_VALUE) - 1000)));
            Store.prefs(c).edit().putString(id, new JSONObject().put("c", k).put("ms", ms).put("at", at).put("from", "phone").toString()).apply();
            if (id.equals(PlayerService.bookId())) PlayerService.cmd(c, "reload", null);   // loaded but paused: move it there
        } catch (Exception ignored) { }
    }

    /** Catch up on everything the phone has shared (the listener also gets them as they change). */
    static void pull(final Context c) {
        new Thread(() -> {
            try {
                Uri u = new Uri.Builder().scheme(PutDataRequest.WEAR_URI_SCHEME).path("/bk/ppos/").build();
                DataItemBuffer buf = Tasks.await(Wearable.getDataClient(c).getDataItems(u, DataClient.FILTER_PREFIX));
                for (DataItem it : buf) { String j = json(it); if (j != null) apply(c, j); }
                buf.release();
            } catch (Exception ignored) { }
        }).start();
    }

    static String json(DataItem it) {
        try {
            String path = it.getUri().getPath();
            if (path == null || !path.startsWith("/bk/ppos/")) return null;
            return DataMapItem.fromDataItem(it).getDataMap().getString("j", null);
        } catch (Exception e) { return null; }
    }
}
