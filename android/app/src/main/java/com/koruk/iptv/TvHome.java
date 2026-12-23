package com.koruk.iptv;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.provider.BaseColumns;

import androidx.tvprovider.media.tv.Channel;
import androidx.tvprovider.media.tv.ChannelLogoUtils;
import androidx.tvprovider.media.tv.PreviewProgram;
import androidx.tvprovider.media.tv.TvContractCompat;
import androidx.tvprovider.media.tv.WatchNextProgram;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Android TV ana ekranı: (1) "Sıradakiler" (Watch Next) satırı: yarım kalan film ve dizi bölümleri; (2) kendi önizleme kanallarımız
 * (Yeni eklenen filmler, Yeni eklenen diziler, Favori kanallar, Favori filmler, Favori diziler). Kendi eklediğimiz satır ve kartların kimlikleri SharedPreferences'ta
 * tutulur; içerik değişince eski kartlar silinip güncel liste eklenir. Önizleme kanalları Android 8.0+ (API 26) ister; kanal ana ekrana
 * yalnız kullanıcı sistem onayını verince eklenir (requestBrowsable): ilk kanal dahil her kanal için bir kez sorulur, eklenmiş olanlar atlanır.
 * TV olmayan cihazlarda (içerik sağlayıcı yok) sessizce hiçbir şey yapmaz.
 */
final class TvHome {
    private static final String PREFS = "iptv_tvhome";
    private static final String KEY = "ids";
    private static final int MAX = 12;
    private static final int CH_MAX = 30; // önizleme kanalı başına kart (JS tarafındaki HOME_ROW_LIMIT ile aynı)
    private static final String CH_KEY = "channels"; // { ver, satır: { channel, programs: [kimlikler], sig, asked } }
    private static final String[] ROW_KEYS = {"movies", "series", "live", "favMovies", "favSeries"}; // oluşturma sırası (ana ekrandaki sırayı sistem ve kullanıcı belirler)

    private static final int STATE_VER = 3;

    private TvHome() {}

    private static int programType(String key) {
        if ("movies".equals(key) || "favMovies".equals(key)) return TvContractCompat.PreviewPrograms.TYPE_MOVIE;
        if ("series".equals(key) || "favSeries".equals(key)) return TvContractCompat.PreviewPrograms.TYPE_TV_SERIES;
        return TvContractCompat.PreviewPrograms.TYPE_CHANNEL;
    }

    /** items: [{id, kind: "movie"|"episode", title, poster, pos, dur, at, uri}] */
    static synchronized int sync(Context c, JSONArray items) {
        try {
            ContentResolver cr = c.getContentResolver();
            clear(c, cr);
            JSONArray ids = new JSONArray();
            int n = Math.min(items.length(), MAX);
            for (int i = 0; i < n; i++) {
                JSONObject o = items.optJSONObject(i);
                if (o == null) continue;
                String uri = o.optString("uri", "");
                String title = o.optString("title", "");
                if (uri.isEmpty() || title.isEmpty()) continue;
                Intent launch = new Intent(Intent.ACTION_VIEW, Uri.parse(uri)).setPackage(c.getPackageName());
                boolean episode = "episode".equals(o.optString("kind"));
                WatchNextProgram.Builder b = new WatchNextProgram.Builder();
                b.setType(episode ? TvContractCompat.WatchNextPrograms.TYPE_TV_EPISODE : TvContractCompat.WatchNextPrograms.TYPE_MOVIE)
                        .setWatchNextType(TvContractCompat.WatchNextPrograms.WATCH_NEXT_TYPE_CONTINUE)
                        .setLastEngagementTimeUtcMillis(o.optLong("at", System.currentTimeMillis()))
                        .setTitle(title)
                        .setLastPlaybackPositionMillis((int) Math.min(Integer.MAX_VALUE, o.optLong("pos", 0L)))
                        .setDurationMillis((int) Math.min(Integer.MAX_VALUE, o.optLong("dur", 0L)))
                        .setInternalProviderId(o.optString("id", ""))
                        .setIntentUri(Uri.parse(launch.toUri(Intent.URI_INTENT_SCHEME)));
                String poster = o.optString("poster", "");
                if (poster.startsWith("http")) {
                    b.setPosterArtUri(Uri.parse(poster)).setPosterArtAspectRatio(TvContractCompat.WatchNextPrograms.ASPECT_RATIO_2_3);
                }
                Uri row = cr.insert(TvContractCompat.WatchNextPrograms.CONTENT_URI, b.build().toContentValues());
                if (row != null) ids.put(ContentUris.parseId(row));
            }
            c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, ids.toString()).apply();
            return ids.length();
        } catch (Exception e) {
            return -1; // TV içerik sağlayıcısı yok / izin yok: ana ekran satırı olmadan devam
        }
    }

    /**
     * rows: [{key: "movies"|"series"|"live"|"favMovies"|"favSeries", title, items: [{id, title, poster, uri}]}]. Satırın kartları değişmediyse dokunulmaz.
     * Yanıt: toplam kart sayısı; -1: bu cihazda önizleme kanalı yok (Android 8.0 öncesi / TV içerik sağlayıcısı yok).
     */
    static synchronized int syncChannels(Context c, JSONArray rows) {
        if (Build.VERSION.SDK_INT < 26) return -1;
        try {
            ContentResolver cr = c.getContentResolver();
            android.content.SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            JSONObject state = loadState(sp);
            int total = 0;
            for (String key : ROW_KEYS) {
                JSONObject row = null;
                for (int i = 0; i < rows.length(); i++) {
                    JSONObject r = rows.optJSONObject(i);
                    if (r != null && key.equals(r.optString("key"))) row = r;
                }
                if (row == null) continue;
                JSONArray items = row.optJSONArray("items");
                int n = items == null ? 0 : Math.min(items.length(), CH_MAX);
                JSONObject st = state.optJSONObject(key);
                if (st == null) st = new JSONObject();
                long channelId = st.optLong("channel", -1L);
                if (channelId >= 0 && !channelExists(cr, channelId)) {
                    channelId = -1L; // kullanıcı ya da sistem kanalı kaldırdı: yeniden kurulur
                    st = new JSONObject();
                    state.remove(key);
                }
                if (channelId < 0) {
                    if (n == 0) continue; // boş kanal açılmaz
                    channelId = createChannel(c, cr, key, row.optString("title", key));
                    if (channelId < 0) continue;
                    st.put("channel", channelId);
                    st.put("asked", false); // ana ekrana eklenmesi için sistem onayı istenecek
                }
                String rowTitle = row.optString("title", key);
                if (!rowTitle.equals(st.optString("title", ""))) {
                    ContentValues nameValues = new ContentValues();
                    nameValues.put("display_name", rowTitle); // satırın adı değişti (ör. Yeni eklenen filmler → sağlayıcının Vizyon Filmleri kategorisi)
                    cr.update(TvContractCompat.buildChannelUri(channelId), nameValues, null, null);
                    st.put("title", rowTitle);
                }
                StringBuilder sig = new StringBuilder(row.optString("title", ""));
                for (int i = 0; i < n; i++) {
                    JSONObject o = items.optJSONObject(i);
                    if (o != null) sig.append('|').append(o.optString("uri")).append('~').append(o.optString("title")).append('~').append(o.optString("poster"));
                }
                String signature = Integer.toHexString(sig.toString().hashCode()) + ":" + sig.length();
                JSONArray old = st.optJSONArray("programs");
                if (signature.equals(st.optString("sig")) && old != null && old.length() > 0) {
                    total += old.length();
                    state.put(key, st);
                    continue; // kartlar aynı: ana ekran gereksiz yenilenmez
                }
                if (old != null) {
                    for (int i = 0; i < old.length(); i++) {
                        long id = old.optLong(i, -1L);
                        if (id >= 0) cr.delete(TvContractCompat.buildPreviewProgramUri(id), null, null);
                    }
                }
                JSONArray ids = new JSONArray();
                for (int i = 0; i < n; i++) {
                    JSONObject o = items.optJSONObject(i);
                    if (o == null) continue;
                    String uri = o.optString("uri", "");
                    String title = o.optString("title", "");
                    if (uri.isEmpty() || title.isEmpty()) continue;
                    Intent launch = new Intent(Intent.ACTION_VIEW, Uri.parse(uri)).setPackage(c.getPackageName());
                    PreviewProgram.Builder b = new PreviewProgram.Builder();
                    b.setChannelId(channelId);
                    b.setType(programType(key));
                    b.setTitle(title);
                    b.setInternalProviderId(o.optString("id", ""));
                    b.setIntentUri(Uri.parse(launch.toUri(Intent.URI_INTENT_SCHEME)));
                    b.setWeight(100 - i); // en yeni/ilk kart başta
                    String poster = o.optString("poster", "");
                    if (poster.startsWith("http")) {
                        b.setPosterArtUri(Uri.parse(poster));
                        b.setPosterArtAspectRatio("live".equals(key) ? TvContractCompat.PreviewPrograms.ASPECT_RATIO_1_1 : TvContractCompat.PreviewPrograms.ASPECT_RATIO_2_3);
                    }
                    Uri res = cr.insert(TvContractCompat.PreviewPrograms.CONTENT_URI, b.build().toContentValues());
                    if (res != null) ids.put(ContentUris.parseId(res));
                }
                st.put("programs", ids);
                st.put("sig", signature);
                state.put(key, st);
                total += ids.length();
            }
            sp.edit().putString(CH_KEY, state.toString()).apply();
            return total;
        } catch (Exception e) {
            return -1; // TV içerik sağlayıcısı yok / izin yok: ana ekran satırı olmadan devam
        }
    }

    /** Sistem onayı henüz istenmemiş kanalların kimlikleri (varsayılan kanal hariç); her kanal için bir kez sorulur. */
    static synchronized long[] unaskedChannels(Context c) {
        try {
            ContentResolver cr = c.getContentResolver();
            JSONObject state = loadState(c.getSharedPreferences(PREFS, Context.MODE_PRIVATE));
            java.util.ArrayList<Long> out = new java.util.ArrayList<>();
            for (String key : ROW_KEYS) {
                JSONObject st = state.optJSONObject(key);
                if (st == null || st.optBoolean("asked", false)) continue;
                long id = st.optLong("channel", -1L);
                if (id >= 0 && !isBrowsable(cr, id)) out.add(id);
            }
            long[] r = new long[out.size()];
            for (int i = 0; i < r.length; i++) r[i] = out.get(i);
            return r;
        } catch (Exception e) {
            return new long[0];
        }
    }

    static synchronized void markAsked(Context c, long channelId) {
        try {
            android.content.SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            JSONObject state = new JSONObject(sp.getString(CH_KEY, "{}"));
            for (String key : ROW_KEYS) {
                JSONObject st = state.optJSONObject(key);
                if (st != null && st.optLong("channel", -1L) == channelId) st.put("asked", true);
            }
            sp.edit().putString(CH_KEY, state.toString()).apply();
        } catch (Exception ignored) {
            // kayıt bozuksa bir sonraki eşitlemede yeniden yazılır
        }
    }

    /**
     * Kayıtlı durum. Sürüm 1, ilk kanalı kendiliğinden görünür sanıp onay istemiyordu; Android TV kanalı yalnız sistem onayıyla
     * ana ekrana ekliyor. Eski kayıtta her kanalın onayı yeniden istenir (ana ekrana eklenmiş olanlar atlanır). Sürüm 3: onayı daha önce
     * kaçırılmış "Favori kanallar" satırı, favori film ve dizi satırlarıyla birlikte bir kez daha sorulur.
     */
    private static JSONObject loadState(android.content.SharedPreferences sp) {
        JSONObject state;
        try {
            state = new JSONObject(sp.getString(CH_KEY, "{}"));
        } catch (Exception e) {
            state = new JSONObject();
        }
        try {
            int ver = state.optInt("ver", 1);
            if (ver < STATE_VER) {
                for (String key : ROW_KEYS) {
                    JSONObject st = state.optJSONObject(key);
                    if (st != null && (ver < 2 || "live".equals(key))) st.put("asked", false);
                }
                state.put("ver", STATE_VER);
            }
        } catch (Exception ignored) {
            // kayıt bozuksa bir sonraki eşitlemede yeniden yazılır
        }
        return state;
    }

    /** Kanal kullanıcı onayıyla ana ekrana eklenmiş mi (okunamazsa hayır sayılır; onay kanal başına yine bir kez istenir). */
    private static boolean isBrowsable(ContentResolver cr, long id) {
        Cursor q = null;
        try {
            q = cr.query(TvContractCompat.buildChannelUri(id), new String[] {"browsable"}, null, null, null);
            return q != null && q.moveToFirst() && q.getInt(0) == 1;
        } catch (Exception e) {
            return false;
        } finally {
            if (q != null) q.close();
        }
    }

    private static boolean channelExists(ContentResolver cr, long id) {
        Cursor q = null;
        try {
            q = cr.query(TvContractCompat.buildChannelUri(id), new String[] {BaseColumns._ID}, null, null, null);
            return q != null && q.moveToFirst();
        } catch (Exception e) {
            return false;
        } finally {
            if (q != null) q.close();
        }
    }

    private static long createChannel(Context c, ContentResolver cr, String key, String title) {
        Channel.Builder b = new Channel.Builder();
        b.setType(TvContractCompat.Channels.TYPE_PREVIEW);
        b.setDisplayName(title);
        b.setInternalProviderId(key);
        Intent app = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER).setPackage(c.getPackageName());
        b.setAppLinkIntentUri(Uri.parse(app.toUri(Intent.URI_INTENT_SCHEME)));
        Uri u = cr.insert(TvContractCompat.Channels.CONTENT_URI, b.build().toContentValues());
        if (u == null) return -1L;
        long id = ContentUris.parseId(u);
        try {
            int res = c.getResources().getIdentifier("ic_launcher", "mipmap", c.getPackageName());
            Drawable d = res != 0 ? c.getDrawable(res) : null;
            if (d != null) {
                Bitmap bmp = Bitmap.createBitmap(192, 192, Bitmap.Config.ARGB_8888);
                d.setBounds(0, 0, 192, 192);
                d.draw(new Canvas(bmp));
                ChannelLogoUtils.storeChannelLogo(c, id, bmp);
            }
        } catch (Exception ignored) {
            // simge olmadan da kanal çalışır
        }
        return id;
    }

    private static void clear(Context c, ContentResolver cr) {
        String raw = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]");
        try {
            JSONArray old = new JSONArray(raw);
            for (int i = 0; i < old.length(); i++) {
                long id = old.optLong(i, -1L);
                if (id >= 0) cr.delete(TvContractCompat.buildWatchNextProgramUri(id), null, null);
            }
        } catch (Exception ignored) {
            // bozuk kayıt: yeni listeyle üzerine yazılır
        }
    }
}
