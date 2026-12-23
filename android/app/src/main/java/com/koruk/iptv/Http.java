package com.koruk.iptv;

import java.io.IOException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.ProtocolException;
import java.net.UnknownServiceException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import javax.net.ssl.SSLException;

import okhttp3.ConnectionPool;
import okhttp3.ConnectionSpec;
import okhttp3.Dns;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;

// Küçük API/JSON istekleri ve görseller için ortak istemci. Sistemin HttpURLConnection'ı yalnız HTTP/1.1 konuşur: aynı sunucuya (ESPN, afiş sunucusu…)
// art arda giden her eşzamanlı istek ayrı bağlantı ve ayrı TLS el sıkışması demektir. Burada bağlantılar paylaşılır, sunucu destekliyorsa (HTTP/2)
// istekler tek bağlantıdan birlikte gider. Sağlayıcının büyük listeleri ve yayınlar bu istemciyi kullanmaz (davranışları değişmesin).
final class Http {
    // Bozuk IPv6'lı ev ağlarında ilk bağlantı saniyelerce bekliyordu: IPv4 adresler önce denenir.
    private static final Dns IPV4_FIRST = host -> {
        List<InetAddress> all = Dns.SYSTEM.lookup(host);
        if (all.size() < 2) return all;
        List<InetAddress> v4 = new ArrayList<>();
        List<InetAddress> rest = new ArrayList<>();
        for (InetAddress a : all) (a instanceof Inet4Address ? v4 : rest).add(a);
        v4.addAll(rest);
        return v4;
    };

    private static final OkHttpClient CLIENT = new OkHttpClient.Builder()
            .dns(IPV4_FIRST)
            .connectionSpecs(Arrays.asList(ConnectionSpec.MODERN_TLS, ConnectionSpec.COMPATIBLE_TLS, ConnectionSpec.CLEARTEXT))
            .connectionPool(new ConnectionPool(12, 3, TimeUnit.MINUTES))
            .connectTimeout(8, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .build();

    private Http() {}

    // Yanıtı döndürür (kod denetimi çağıranda); çağıran kapatır. Yönlendirmeler izlenir (http ↔ https dahil).
    static Response get(String url, Map<String, String> headers) throws IOException {
        Request.Builder b = new Request.Builder().url(url);
        for (Map.Entry<String, String> h : headers.entrySet()) if (h.getValue() != null && !h.getValue().isEmpty()) b.header(h.getKey(), h.getValue());
        return CLIENT.newCall(b.build()).execute();
    }

    // Bu istemcinin kaldıramadığı (eski TLS, kurala uymayan başlık/adres) ama sistem istemcisinin açabileceği durumlar: çağıran eski yolu dener.
    static boolean tryLegacy(Throwable e) {
        return e instanceof SSLException || e instanceof ProtocolException || e instanceof UnknownServiceException || e instanceof IllegalArgumentException;
    }
}
