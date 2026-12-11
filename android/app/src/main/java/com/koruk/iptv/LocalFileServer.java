package com.koruk.iptv;

import android.content.ContentResolver;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Telefondaki dosyayı (medya merkezi, content:// adresi) TV'de oynatmak için yerel ağda küçük, Range destekli HTTP sunucusu.
 * Dosya kopyalanmaz: TV okudukça telefondan akar. Her dosya tahmin edilemez bir anahtarla (32 onaltılık hane) açılır,
 * anahtar 12 saat geçerlidir; yalnız yerel ağ (192.168…, 10…, 172.16–31…) ve bu cihazdan gelen istekler kabul edilir.
 */
final class LocalFileServer {
    private static final long TTL_MS = 12L * 3600 * 1000;
    private static final int MAX_ROUTES = 30;

    private static final class Route {
        final Uri uri;
        final String mime;
        final long until;

        Route(Uri uri, String mime) {
            this.uri = uri;
            this.mime = mime;
            this.until = System.currentTimeMillis() + TTL_MS;
        }
    }

    private static final ConcurrentHashMap<String, Route> ROUTES = new ConcurrentHashMap<>();
    private static final ExecutorService POOL = Executors.newCachedThreadPool();
    private static final SecureRandom RND = new SecureRandom();
    private static ServerSocket server;
    private static Context app;

    private LocalFileServer() {}

    /** Dosyayı yayına açar; TV'nin erişeceği adresi döndürür. to: TV'nin IP adresi (telefonun hangi ağ adresini vereceği buna göre seçilir). */
    static synchronized String share(Context c, Uri uri, String name, String mime, String to) throws Exception {
        app = c.getApplicationContext();
        if (server == null || server.isClosed()) {
            server = new ServerSocket();
            server.bind(new InetSocketAddress(0));
            final ServerSocket s = server;
            Thread t = new Thread(() -> {
                while (!s.isClosed()) {
                    try {
                        final Socket k = s.accept();
                        POOL.execute(() -> serve(k));
                    } catch (IOException e) {
                        break;
                    }
                }
            }, "iptv-local-file-server");
            t.setDaemon(true);
            t.start();
        }
        prune();
        byte[] b = new byte[16];
        RND.nextBytes(b);
        StringBuilder tok = new StringBuilder();
        for (byte x : b) tok.append(String.format(Locale.ROOT, "%02x", x));
        ROUTES.put(tok.toString(), new Route(uri, mime == null || mime.isEmpty() ? mimeOf(name) : mime));
        String ip = localIpFor(to);
        if (ip == null) throw new Exception("Telefon yerel ağa bağlı değil (Wi‑Fi)");
        return "http://" + ip + ":" + server.getLocalPort() + "/f/" + tok + "/" + Uri.encode(name == null || name.isEmpty() ? "dosya" : name);
    }

    private static void prune() {
        long now = System.currentTimeMillis();
        for (Iterator<Map.Entry<String, Route>> it = ROUTES.entrySet().iterator(); it.hasNext(); ) {
            if (it.next().getValue().until < now) it.remove();
        }
        while (ROUTES.size() >= MAX_ROUTES) {
            String oldest = null;
            long min = Long.MAX_VALUE;
            for (Map.Entry<String, Route> e : ROUTES.entrySet()) {
                if (e.getValue().until < min) {
                    min = e.getValue().until;
                    oldest = e.getKey();
                }
            }
            if (oldest == null) break;
            ROUTES.remove(oldest);
        }
    }

    /** TV'ye giden yolun yerel adresi (UDP "bağlantısı" paket göndermez, yalnız yönlendirmeyi sorar). */
    private static String localIpFor(String to) {
        try (DatagramSocket d = new DatagramSocket()) {
            d.connect(InetAddress.getByName(to == null || to.isEmpty() ? "192.168.1.1" : to), 9);
            InetAddress a = d.getLocalAddress();
            if (a != null && !a.isAnyLocalAddress() && !a.isLoopbackAddress() && a.getAddress().length == 4) return a.getHostAddress();
        } catch (Exception ignored) {
            // aşağıdaki yedek
        }
        return null;
    }

    private static boolean allowed(InetAddress a) {
        return a != null && (a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress());
    }

    static String mimeOf(String name) {
        String n = name == null ? "" : name.toLowerCase(Locale.ROOT);
        if (n.endsWith(".mp4") || n.endsWith(".m4v")) return "video/mp4";
        if (n.endsWith(".mkv")) return "video/x-matroska";
        if (n.endsWith(".webm")) return "video/webm";
        if (n.endsWith(".avi")) return "video/x-msvideo";
        if (n.endsWith(".mov")) return "video/quicktime";
        if (n.endsWith(".3gp")) return "video/3gpp";
        if (n.endsWith(".ts") || n.endsWith(".m2ts")) return "video/mp2t";
        if (n.endsWith(".mp3")) return "audio/mpeg";
        if (n.endsWith(".m4a") || n.endsWith(".aac")) return "audio/mp4";
        if (n.endsWith(".flac")) return "audio/flac";
        if (n.endsWith(".ogg") || n.endsWith(".opus")) return "audio/ogg";
        if (n.endsWith(".wav")) return "audio/wav";
        return "application/octet-stream";
    }

    private static long lengthOf(ContentResolver cr, Uri uri) {
        try (AssetFileDescriptor fd = cr.openAssetFileDescriptor(uri, "r")) {
            if (fd != null) {
                long n = fd.getLength();
                if (n >= 0) return n;
                if (fd.getParcelFileDescriptor() != null) return fd.getParcelFileDescriptor().getStatSize();
            }
        } catch (Exception ignored) {
            // bilinmiyor
        }
        return -1;
    }

    private static void head(OutputStream out, String status) throws IOException {
        out.write(("HTTP/1.1 " + status + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.flush();
    }

    private static void serve(Socket c) {
        InputStream in = null;
        try {
            c.setSoTimeout(30000);
            OutputStream out = c.getOutputStream();
            if (!allowed(c.getInetAddress())) {
                head(out, "403 Forbidden");
                return;
            }
            BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.ISO_8859_1));
            String req = r.readLine();
            if (req == null) return;
            String[] parts = req.split(" ");
            long from = 0, to = -1;
            boolean ranged = false;
            String line;
            while ((line = r.readLine()) != null && !line.isEmpty()) {
                if (line.toLowerCase(Locale.ROOT).startsWith("range:")) {
                    String v = line.substring(6).trim().toLowerCase(Locale.ROOT);
                    if (v.startsWith("bytes=")) {
                        String[] se = v.substring(6).split("-", -1);
                        try {
                            if (!se[0].isEmpty()) from = Long.parseLong(se[0]);
                            if (se.length > 1 && !se[1].isEmpty()) to = Long.parseLong(se[1]);
                            ranged = true;
                        } catch (NumberFormatException ignored) {
                            ranged = false;
                        }
                    }
                }
            }
            String[] seg = parts.length > 1 ? parts[1].split("/") : new String[0];
            Route route = seg.length >= 3 && "f".equals(seg[1]) ? ROUTES.get(seg[2]) : null;
            if (route == null || route.until < System.currentTimeMillis() || app == null) {
                head(out, "404 Not Found");
                return;
            }
            ContentResolver cr = app.getContentResolver();
            long len = lengthOf(cr, route.uri);
            StringBuilder h = new StringBuilder();
            long count = -1;
            if (len >= 0) {
                if (to < 0 || to >= len) to = len - 1;
                if (from >= len && len > 0) {
                    out.write(("HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: bytes */" + len + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                    out.flush();
                    return;
                }
                count = Math.max(0, to - from + 1);
                h.append(ranged ? "HTTP/1.1 206 Partial Content\r\n" : "HTTP/1.1 200 OK\r\n");
                h.append("Accept-Ranges: bytes\r\n");
                if (ranged) h.append("Content-Range: bytes ").append(from).append('-').append(to).append('/').append(len).append("\r\n");
                h.append("Content-Length: ").append(count).append("\r\n");
            } else {
                // boyutu bilinmeyen kaynak: baştan sona akar (arama yapılamaz)
                from = 0;
                h.append("HTTP/1.1 200 OK\r\n");
            }
            h.append("Content-Type: ").append(route.mime).append("\r\nConnection: close\r\n\r\n");
            out.write(h.toString().getBytes(StandardCharsets.US_ASCII));
            if ("HEAD".equals(parts[0])) {
                out.flush();
                return;
            }
            in = cr.openInputStream(route.uri);
            if (in == null) return;
            long skipped = 0;
            while (skipped < from) {
                long n = in.skip(from - skipped);
                if (n <= 0) break;
                skipped += n;
            }
            byte[] buf = new byte[65536];
            long left = count;
            while (count < 0 || left > 0) {
                int n = in.read(buf, 0, (int) (count < 0 ? buf.length : Math.min(buf.length, left)));
                if (n < 0) break;
                out.write(buf, 0, n);
                left -= n;
            }
            out.flush();
        } catch (Exception ignored) {
            // TV bağlantıyı kapattı (arama/durdurma): olağan
        } finally {
            if (in != null) {
                try {
                    in.close();
                } catch (IOException ignored) {
                    // yoksay
                }
            }
            try {
                c.close();
            } catch (IOException ignored) {
                // yoksay
            }
        }
    }
}
