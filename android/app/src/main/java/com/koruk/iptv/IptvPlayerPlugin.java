package com.koruk.iptv;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.app.RemoteAction;
import android.app.UiModeManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Environment;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Rational;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.provider.Settings;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.Surface;
import android.view.SurfaceView;
import android.webkit.WebView;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.Metadata;
import androidx.media3.extractor.metadata.icy.IcyInfo;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.TrackSelectionParameters;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.DecoderCounters;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.Renderer;
import androidx.media3.exoplayer.analytics.AnalyticsListener;
import androidx.media3.exoplayer.audio.AudioSink;
import androidx.media3.exoplayer.audio.DefaultAudioSink;
import androidx.media3.exoplayer.mediacodec.MediaCodecInfo;
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector;
import androidx.media3.exoplayer.mediacodec.MediaCodecUtil;
import androidx.media3.exoplayer.video.MediaCodecVideoRenderer;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.exoplayer.video.VideoRendererEventListener;
import androidx.media3.extractor.DefaultExtractorsFactory;
import androidx.media3.extractor.ts.DefaultTsPayloadReaderFactory;
import androidx.media3.exoplayer.upstream.DefaultBandwidthMeter;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.CaptionStyleCompat;
import androidx.media3.ui.PlayerView;
import androidx.media3.ui.SubtitleView;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URLEncoder;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.Locale;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * IPTV oynatıcı eklentisi.
 * - Video, saydam WebView'in ARKASINDA bir Media3 PlayerView'da çizilir; denetimler HTML ile çizilir.
 * - download: büyük liste/JSON/XMLTV dosyalarını önbelleğe indirir (WebView'de CORS ve köprü sınırı olmaz).
 */
@CapacitorPlugin(name = "IptvPlayer")
public class IptvPlayerPlugin extends Plugin {
    private static final String UA = "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
    // File.createTempFile en az 3 karakterlik önek ister; "dl" gibi kısa önek IllegalArgumentException atar.
    private static final String TMP_PREFIX = "iptvdl";
    private static final long MAX_DOWNLOAD_BYTES = 400L * 1024L * 1024L;

    private final Handler main = new Handler(Looper.getMainLooper());
    // Medya merkezi: müzik arka planda çalarken ekran kapanınca duraklatılmaz; harici altyazı (UTF-8'e çevrilmiş dosya adresi).
    private volatile boolean bgAudio = false;
    // KÖK NEDEN DÜZELTMESİ: oturum (bildirim + kilit ekranı + Bluetooth tuşları) arka plan anahtarından bağımsızdır; müzik ekran açıkken de oturum açar.
    // audioOnly: içerik yalnız ses (müzik); görüntü penceresi (PiP) açılmaz. sessionOn: medya oturumu/bildirimi şu an açık.
    private volatile boolean audioOnly = false;
    private volatile boolean sessionOn = false;
    private boolean navPrev = false;
    private boolean navNext = false;
    private String subUri = "";
    private final ExecutorService io = Executors.newFixedThreadPool(3);
    private final ExecutorService probeIo = Executors.newFixedThreadPool(2); // yayın sağlık testi: indirmeleri bekletmesin
    // Küçük API/JSON istekleri (maç skorları…): büyük liste/rehber indirmelerinin arkasında beklemesin. Üç iş parçacığı yetmiyordu: yanıt vermeyen birkaç
    // kaynak üçünü de tutunca bütün spor/film istekleri onların süresinin dolmasını bekliyordu. Boşta kalan iş parçacıkları kapanır.
    private static final int API_THREADS = 8;
    private final ExecutorService apiIo = apiPool();
    private static ExecutorService apiPool() {
        ThreadPoolExecutor p = new ThreadPoolExecutor(API_THREADS, API_THREADS, 30, TimeUnit.SECONDS, new LinkedBlockingQueue<>(), r -> {
            Thread t = new Thread(r, "api-io");
            t.setPriority(Thread.NORM_PRIORITY - 1); // arayüz ve oynatıcının önüne geçmesin
            return t;
        });
        p.allowCoreThreadTimeOut(true);
        return p;
    }
    private static final int INLINE_MAX = 96 * 1024; // bundan küçük metin yanıtı dosyaya yazılmadan köprüden döner

    private PlayerView playerView;
    // Kullanıcının seçtiği en-boy kipi: görünüm henüz kurulmamışken (uygulama açıldıktan sonraki ilk yayın) de saklanır, görünüm kurulunca uygulanır.
    private int resizeModeWanted = AspectRatioFrameLayout.RESIZE_MODE_FIT;
    private ExoPlayer player;
    private String curUrl = "";
    // Ses senkronu (ms; + sesi geciktirir, − öne alır). Ana oynatıcı sıfırdan farklı değerle kurulursa ses işlemcisi takılır.
    private volatile int audioDelayMs = 0;
    private AudioDelayProcessor delayProc = null;
    // Gece modu (off | light | medium | strong): açıkken (ya da ses gecikmesi varken) PCM ses işlemcileri takılır.
    private volatile String nightLevel = "off";
    // Görüntü çözücü (auto | software): "software" yazılım çözücüyü başa alır; donanım çözücüsü bozuk kare veren TV kutuları için.
    private volatile String decoderMode = "auto";
    // Yazılım ses çözücüsü (FFmpeg eklentisi; AC3/E-AC3/DTS): Ayarlar'dan açılır, varsayılan kapalı. Esas olan yerel durumdur; JS yalnız yansıtır.
    // "trying": çözücü açıkken oynatıcı kurulunca yazılır; yayın 12 sn sağlıklı oynayınca ya da oynatıcı düzgün bırakılınca silinir. Uygulama çözücüyü
    // yüklerken ya da çalarken kapanırsa (yerel çökme yakalanamaz) bayrak kalır ve sonraki açılışta çözücü kendiliğinden kapatılır.
    private static final String SOFT_AUDIO_PREFS = "iptv_soft_audio";
    private static boolean softAudioChecked = false; // süreç başına bir kez denetlenir (etkinlik yeniden kurulunca bayrak yanlışlıkla çökme sayılmasın)
    private volatile boolean softAudio = false;
    private volatile boolean softAudioCrashed = false;
    private volatile String softAudioInfo = ""; // kapanma nedeni özeti (Ayarlar'da gösterilir)
    private volatile boolean softAudioTryingNow = false;
    private final Runnable softAudioOk = () -> softAudioTrying(false);
    // Performans profili: auto | low | balanced | high. Otomatik profil cihaz belleği/CPU gücüne göre seçilir.
    private volatile String performanceMode = "auto";
    private volatile String activePerformance = "balanced";
    // Altyazı görünümü (Genel ayarlar / oynatıcıdaki altyazı penceresi): {size, color, bgAlpha, bottom, outline}
    private JSObject subStyle = null;
    private NightAudioProcessor nightProc = null;
    // Diyalog vurgulama (konuşmayı öne çıkarır) ve oynatma hızı (yalnız film/dizi): oynatıcı bırakılınca sıfırlanmaz, her yeni açılışta JS yeniden iletir.
    private volatile boolean dialogOn = false;
    private DialogueAudioProcessor dialogProc = null;
    private volatile float speedReq = 1f;
    private String lastMime = "auto";
    private JSObject lastHeaders = null;
    private String lastBuffer = "high";
    private boolean lastLive = false; // JS'in bildirdiği: canlı yayın mı (progressive .ts için Media3 bunu bilmez)
    // Uyumlu mod (bu yayın için): görüntü donunca ya da kullanıcı isteyince açılır; yazılım çözücü başta, TS'de erişim birimi/anahtar kare ayrıştırması
    // geniş tutulur. Aynı yayına yeniden bağlanmada sürer, başka yayına geçilince kapanır.
    private volatile boolean compat = false;
    private volatile String videoDecoder = ""; // açık yayının video çözücüsü (Yayın bilgisi ve donma raporu için)
    private volatile String audioDecoder = ""; // açık yayının ses çözücüsü (Yayın bilgisi)
    private volatile int audioUnderruns = 0;   // yayın açılalı beri ses hattının boşalma sayısı: cızırtı/kesilmenin doğrudan belirtisi (Yayın bilgisi)
    private volatile long audioGapMs = 0;      // en uzun boşalma: ses hattı son beslemeden bu kadar sonra boşaldı
    // Görüntü donma bekçisi: oynuyor görünürken çizilen kare sayısı ilerlemiyorsa (karar vermesi için ticker'da bakılır)
    private long vwAt = -1;
    private long vwRendered = -1;
    private static final long VIDEO_FIRST_MS = 9000; // oynuyor göründükten sonra ilk kare bu sürede çizilmezse
    private static final long VIDEO_FREEZE_MS = 7000; // kareler bu kadar süre hiç ilerlemezse
    // Amlogic çözücü yolları (LiveVideoRenderer): birkaç kare sonra duran çözücü kısa sürede anlaşılır, sıradaki yol aynı yayında denenir, çalışan hatırlanır.
    private static final long AML_FIRST_MS = 5000;
    private static final long AML_STUCK_MS = 2500;
    private static final int STUCK_FRAMES = 30; // bundan az kare çizip durduysa yayın değil çözücü takılmıştır
    private static final int GOOD_FRAMES = 100; // bu kadar kare çizildiyse yol çalışıyordur
    private static final String DECODER_PREFS = "iptv_decoder";
    private static final String[] PATH_NAMES = {"standart", "boyut sıfırlama", "yalın ayar", "yazılım çözücü"};
    private final java.util.concurrent.atomic.AtomicIntegerArray decPath = new java.util.concurrent.atomic.AtomicIntegerArray(LiveVideoRenderer.KINDS);
    private boolean decPathRead = false;
    private int pathFrom = 0;    // bu yayında ilk denenen yol
    private int pathTried = 0;   // bu yayında ondan sonra denenen yol sayısı
    private boolean pathKept = true; // çalışan yol yazıldı (ya da değişmedi)
    private volatile LiveVideoRenderer videoRenderer; // ana oynatıcının görüntü çözücü katmanı
    private double videoFps = 0; // zaman damgalarından ölçülen gerçek kare hızı
    // Telefondan TV'ye oynatma (alıcı): durum anlık görüntüsü ana iş parçacığında güncellenir, sunucu iş parçacığı okur.
    private CastServer cast;
    private volatile boolean castActive = false;
    private volatile String castState = "idle";
    private volatile boolean castLive = false;
    private volatile long castPos = 0;
    private volatile long castDur = -1;
    private volatile String castTitle = "";
    private volatile String castKind = "";
    // JS'in bildirdiği oynatıcı denetimleri (ses/altyazı izleri, uyku, gece modu…); telefon kumandası /state ile okur
    private volatile String castExt = "";
    // Veri eşitleme: telefondan gelen istek uygulamaya (JS) iletilir, yanıt castSyncReply ile dönene kadar beklenir.
    private final ConcurrentHashMap<String, BlockingQueue<String[]>> syncWaiting = new ConcurrentHashMap<>();
    private final AtomicInteger syncSeq = new AtomicInteger();
    private volatile boolean foreground = true;
    private WifiManager.MulticastLock castLock; // bazı cihazlar uyku/ekran kapalıyken yayın paketlerini (UDP) süzer; TV'nin bulunması için tutulur
    private boolean ticking = false;
    private static volatile IptvPlayerPlugin activePlugin;
    private volatile boolean pipMode = false;
    private volatile boolean autoFrameRate = false;

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (player == null) {
                ticking = false;
                return;
            }
            emitTime();
            watchVideo();
            if (StreamRecorder.active()) notifyListeners("recording", recState());
            main.postDelayed(this, 1000);
        }
    };

    @Override
    public void load() {
        activePlugin = this;
        SharedPreferences sa = getContext().getSharedPreferences(SOFT_AUDIO_PREFS, Context.MODE_PRIVATE);
        if (!softAudioChecked) {
            softAudioChecked = true;
            if (sa.getBoolean("trying", false)) {
                // önceki oturum çözücü açıkken kapanmış: çözücü kapatılır, ayarlarda bilgi ve kapanma nedeni gösterilir
                String info = sa.getString("crash_java", "");
                if (info.isEmpty()) info = lastExitSummary();
                sa.edit().putBoolean("on", false).putBoolean("trying", false).putBoolean("crashed", true).putString("info", info).remove("crash_java").commit();
            } else if (sa.contains("crash_java")) {
                sa.edit().remove("crash_java").apply();
            }
            installCrashRecorder();
        }
        softAudio = sa.getBoolean("on", false);
        softAudioCrashed = sa.getBoolean("crashed", false);
        softAudioInfo = sa.getString("info", "");
        // Kamera çentiği payı değişince (dönme, klavye vb.) sayfaya bildirilir
        SafeArea.listen(px -> main.post(() -> notifyListeners("insets", insetsObject(px))));
        RemoteKeys.listen(name -> {
            JSObject o = new JSObject();
            o.put("key", name);
            main.post(() -> notifyListeners("remote", o));
        });
        // İndirme ilerlemesi/durumu (hizmet arka planda çalışır; uygulama açıkken sayfaya iletilir)
        Downloads.setListener(job -> {
            try {
                JSObject o = new JSObject(job.toString());
                main.post(() -> notifyListeners("dlProgress", o));
            } catch (JSONException ignored) {
                // geçersiz JSON üretilemez
            }
        });
        // Eski geçici indirmeleri temizle
        io.execute(() -> {
            File[] files = getContext().getCacheDir().listFiles();
            if (files == null) return;
            long limit = System.currentTimeMillis() - 3600_000L;
            for (File f : files) {
                if (f.getName().startsWith(TMP_PREFIX) && f.getName().endsWith(".tmp") && f.lastModified() < limit) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
            // Kurulumdan arta kalan güncelleme dosyaları (bir günden eski)
            File[] old = updateDir().listFiles();
            if (old != null) {
                for (File f : old) {
                    if (f.lastModified() < System.currentTimeMillis() - 24 * 3600_000L) {
                        //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    }
                }
            }
        });
    }

    // ------------------------------------------------------------------ oynatma

    @PluginMethod
    public void openExternal(final PluginCall call) {
        final String url = call.getData().optString("url", "").trim();
        final String mime = call.getData().optString("mime", "");
        if (url.isEmpty()) {
            call.reject("Oynatma adresi gerekli");
            return;
        }
        main.post(() -> {
            try {
                Intent view = new Intent(Intent.ACTION_VIEW);
                view.setDataAndType(Uri.parse(url), mime.isEmpty() ? "*/*" : mime);
                view.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                Intent chooser = Intent.createChooser(view, "Harici oynatıcı seçin");
                getContext().startActivity(chooser);
                call.resolve();
            } catch (Exception e) {
                call.reject("Harici oynatıcı açılamadı: " + String.valueOf(e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void play(final PluginCall call) {
        final String url = call.getData().optString("url", "");
        if (url.isEmpty()) {
            call.reject("url gerekli");
            return;
        }
        final String mime = call.getData().optString("mime", "auto");
        final long startMs = call.getData().optLong("startMs", 0L);
        final JSObject headers = call.getObject("headers");
        final String buffer = call.getData().optString("buffer", "high");
        final boolean keepRec = call.getData().optBoolean("keepRecording", false);
        final boolean live = call.getData().optBoolean("live", false);
        final boolean compatReq = call.getData().optBoolean("compat", false);
        final boolean audioBg = call.getData().optBoolean("bgAudio", false);
        final boolean audioOnlyReq = call.getData().optBoolean("audioOnly", false);
        final boolean prevReq = call.getData().optBoolean("canPrev", false);
        final boolean nextReq = call.getData().optBoolean("canNext", false);
        final String audioTitle = call.getData().optString("title", "");
        final String subtitle = call.getData().optString("subUri", "");
        audioDelayMs = clampDelay(call.getData().optInt("audioDelay", audioDelayMs));
        nightLevel = cleanNight(call.getData().optString("night", nightLevel));
        dialogOn = call.getData().optBoolean("dialog", dialogOn);
        main.post(() -> {
            try {
                subUri = subtitle;
                if (!keepRec) speedReq = 1f; // yeni içerik normal hızda başlar; aynı yayına yeniden bağlanırken hız korunur
                audioOnly = audioOnlyReq;
                navPrev = prevReq && !live;
                navNext = nextReq && !live;
                // Müzikte (ekran açıkken de) ya da arka plan sesi açık videoda oturum açılır; açık oturumun başlığı/düğmeleri tazelenir.
                if (audioBg || audioOnlyReq) startSession(audioTitle, live);
                else if (sessionOn) endSession();
                bgAudio = audioBg;
                startPlayback(url, mime, startMs, headers, buffer, keepRec, live, compatReq);
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    // Oynatıcı ayarlarından arka plan sesini anında açıp kapatır.
    // Tercih JS tarafında saklanır; bu metot açık oynatma oturumunu ve ön plan hizmetini eşitler.
    @PluginMethod
    public void setBackgroundAudio(final PluginCall call) {
        final boolean enabled = call.getData().optBoolean("on", false);
        final String title = call.getData().optString("title", "");
        main.post(() -> {
            bgAudio = enabled;
            if (enabled && player != null) {
                startSession(title, lastLive);
                player.setPlayWhenReady(true);
                player.setVolume(1f);
            } else if (!audioOnly) {
                endSession(); // müzikte oturum arka plan anahtarından bağımsız sürer
            }
            call.resolve();
        });
    }

    // Cihaz sınıfını tahmin eder; yazılım kod çözücüye otomatik geçmez (düşük cihazlarda CPU'yu aşırı yükler).
    private String resolvePerformanceProfile(String requested) {
        if (!"auto".equals(requested)) return requested;
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        int memoryClass = am != null ? am.getMemoryClass() : 128;
        long ramMb = 0;
        boolean lowRamDevice = false;
        try {
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            if (am != null) {
                am.getMemoryInfo(mi);
                ramMb = mi.totalMem / (1024L * 1024L);
                lowRamDevice = am.isLowRamDevice();
            }
        } catch (Exception ignored) { }
        int cores = Runtime.getRuntime().availableProcessors();
        // Dört çekirdekli güncel cihazları doğrudan düşük sınıfa atma; RAM sınıfı ve Android'in low-RAM işaretini önceliklendir.
        if (lowRamDevice || memoryClass <= 128 || (ramMb > 0 && ramMb <= 3072) || cores <= 2) return "low";
        if (memoryClass <= 192 || (ramMb > 0 && ramMb <= 5120) || cores <= 4) return "balanced";
        return "high";
    }

    // Kalite tavanı (yükseklik, piksel). Otomatik modda tavanı RAM değil, cihazın donanım video çözücüsünün gerçekten çözebildiği en büyük boyut belirler
    // (2 GB'lık bir TV çubuğunun çözücüsü 1080p'yi rahat çözer); RAM yalnız tampon boyutunu ve çoklu ekran sayısını sınırlar. Düşen kare görülürse
    // tavan kendiliğinden bir kademe iner (adaptStep). Elle seçilen profil ve çoklu ekran kutuları RAM sınıfına göre kalır.
    private int capHeight(boolean multi) {
        int ram = "low".equals(activePerformance) ? 480 : "balanced".equals(activePerformance) ? 720 : 1080;
        if (multi || !"auto".equals(performanceMode)) return ram;
        int dec = decoderCapHeight();
        int cap = dec > 0 ? Math.min(1080, dec) : ram;
        for (int i = 0; i < adaptStep && cap > 480; i++) cap = cap > 720 ? 720 : 480;
        return cap;
    }

    private static int widthForHeight(int height) {
        return height >= 1080 ? 1920 : height >= 720 ? 1280 : 854;
    }

    private void applyVideoLimits(ExoPlayer target) {
        applyVideoLimits(target, false);
    }

    private void applyVideoLimits(ExoPlayer target, boolean multi) {
        if (target == null) return;
        int height = capHeight(multi);
        target.setTrackSelectionParameters(target.getTrackSelectionParameters().buildUpon()
                .setMaxVideoSize(widthForHeight(height), height)
                .build());
    }

    // Yazılım video çözücüler (Google'ın referans çözücüleri) sayılmaz: akıcılığı donanım çözücü belirler.
    private static boolean softwareDecoder(android.media.MediaCodecInfo info) {
        if (Build.VERSION.SDK_INT >= 29) return info.isSoftwareOnly();
        String n = info.getName() == null ? "" : info.getName().toLowerCase(Locale.US);
        return n.startsWith("omx.google.") || n.startsWith("c2.android.");
    }

    private static volatile int decoderCap = -1;

    // H.264/HEVC donanım çözücülerinin 30 kare/sn'de çözebildiği en büyük standart yükseklik (480/720/1080); donanım çözücü bulunamazsa 0.
    private static int decoderCapHeight() {
        if (decoderCap >= 0) return decoderCap;
        int best = 0;
        try {
            for (android.media.MediaCodecInfo info : new android.media.MediaCodecList(android.media.MediaCodecList.REGULAR_CODECS).getCodecInfos()) {
                if (info.isEncoder() || softwareDecoder(info)) continue;
                for (String type : info.getSupportedTypes()) {
                    if (!"video/avc".equalsIgnoreCase(type) && !"video/hevc".equalsIgnoreCase(type)) continue;
                    try {
                        android.media.MediaCodecInfo.VideoCapabilities vc = info.getCapabilitiesForType(type).getVideoCapabilities();
                        if (vc == null) continue;
                        if (vc.areSizeAndRateSupported(1920, 1080, 30)) best = Math.max(best, 1080);
                        else if (vc.areSizeAndRateSupported(1280, 720, 30)) best = Math.max(best, 720);
                        else if (vc.areSizeAndRateSupported(854, 480, 30)) best = Math.max(best, 480);
                    } catch (Exception ignored) { }
                }
            }
        } catch (Exception ignored) { }
        decoderCap = best;
        return best;
    }

    // Hiçbir donanım çözücü bu biçimi (boyut ve kare hızı) çözemiyorsa false. O türde donanım çözücü hiç yoksa ya da sorgu başarısızsa karar verilemez: true.
    private static boolean hardwareDecodes(String mime, int w, int h, double fps) {
        if (mime == null || w <= 0 || h <= 0) return true;
        boolean any = false;
        try {
            for (android.media.MediaCodecInfo info : new android.media.MediaCodecList(android.media.MediaCodecList.REGULAR_CODECS).getCodecInfos()) {
                if (info.isEncoder() || softwareDecoder(info)) continue;
                for (String type : info.getSupportedTypes()) {
                    if (!mime.equalsIgnoreCase(type)) continue;
                    any = true;
                    try {
                        android.media.MediaCodecInfo.VideoCapabilities vc = info.getCapabilitiesForType(type).getVideoCapabilities();
                        if (vc != null && vc.areSizeAndRateSupported(w, h, fps > 0 ? fps : 30)) return true;
                    } catch (Exception ignored) { }
                }
            }
        } catch (Exception ignored) {
            return true;
        }
        return !any;
    }

    // ---- Otomatik kalite basamağı (yalnız "otomatik" profilde) ----
    private String playerSig = "";        // ana oynatıcının kurulum özeti (playerSignature)
    private int reuseCount = 0;            // oynatıcı art arda kaç kanal geçişinde yeniden kullanıldı
    private int adaptStep = 0;          // 0 = çözücü sınırı; her basamak tavanı bir kademe indirir (1080 → 720 → 480)
    private long adaptStepAt = 0;       // basamağın son değiştiği an (elapsedRealtime)
    private long playStartedAt = 0;     // yayının açıldığı an: açılıştaki kare kaybı sayılmaz
    private long dropWinAt = 0;         // son kare kaybı bildiriminin anı
    private long dropFrames = 0;        // pencerede biriken düşen kare
    private long dropMs = 0;            // bu karelerin düştüğü süre
    private String limitUrl = "";       // çözücü sınırı uyarısı bu yayın için verildi

    private int videoVariants(Player p) {
        int n = 0;
        try {
            for (Tracks.Group g : p.getCurrentTracks().getGroups()) if (g.getType() == C.TRACK_TYPE_VIDEO) n += g.length;
        } catch (Exception ignored) { }
        return n;
    }

    // ExoPlayer düşen kareleri en geç saniyede bir bildirir. Açılıştan 8 sn sonra, biriken ≥4 sn'lik kayıp süresinde saniyede 5 kareden
    // fazla düşüyorsa (≈ %20) tavan indirilir. Tek sürümlü yayında (ör. çıplak TS) tavanın etkisi yoktur: o durumda basamak değişmez.
    private void noteDroppedFrames(int dropped, long elapsedMs) {
        if (!"auto".equals(performanceMode) || player == null || dropped <= 0 || elapsedMs <= 0) return;
        long now = SystemClock.elapsedRealtime();
        if (now - playStartedAt < 8000 || now - adaptStepAt < 8000) return;
        if (now - dropWinAt > 20000) { dropFrames = 0; dropMs = 0; }
        dropWinAt = now;
        dropFrames += dropped;
        dropMs += elapsedMs;
        if (dropMs < 4000) return;
        double fps = dropFrames * 1000.0 / dropMs;
        dropFrames = 0;
        dropMs = 0;
        if (fps < 5.0 || videoVariants(player) < 2 || capHeight(false) <= 480) return;
        int curH = player.getVideoSize().height;
        int target = curH > 0 ? curH : capHeight(false);
        do { adaptStep++; } while (capHeight(false) > 480 && capHeight(false) >= target);
        adaptStepAt = now;
        applyVideoLimits(player);
        JSObject o = new JSObject();
        o.put("kind", "step");
        o.put("height", capHeight(false));
        notifyListeners("qualityNotice", o);
    }

    // Yayının biçimini hiçbir donanım çözücü kaldırmıyorsa (ör. 4K 60 kare) bir kez bildirilir: takılma buradan gelir, ayardan değil.
    private void checkDecoderLimit(VideoSize size) {
        if (player == null || size == null || size.width <= 0 || size.height <= 0 || curUrl.equals(limitUrl)) return;
        Format f = player.getVideoFormat();
        double fps = videoFps > 0 ? videoFps : f != null && f.frameRate > 0 ? f.frameRate : 0;
        if (hardwareDecodes(f != null ? f.sampleMimeType : null, size.width, size.height, fps)) return;
        limitUrl = curUrl;
        JSObject o = new JSObject();
        o.put("kind", "limit");
        o.put("width", size.width);
        o.put("height", size.height);
        o.put("fps", Math.round(fps));
        notifyListeners("qualityNotice", o);
    }

    @PluginMethod
    public void setPerformanceProfile(final PluginCall call) {
        String requested = call.getData().optString("mode", "auto");
        if (!"auto".equals(requested) && !"low".equals(requested) && !"balanced".equals(requested) && !"high".equals(requested)) requested = "auto";
        final String mode = requested;
        main.post(() -> {
            performanceMode = mode;
            adaptStep = 0; // profil elle değişti: otomatik basamak sıfırlanır
            getContext().getSharedPreferences("iptv_performance", Context.MODE_PRIVATE)
                    .edit().putString("mode", mode).apply();
            activePerformance = resolvePerformanceProfile(mode);
            if (player != null) {
                applyVideoLimits(player);
                String buffer = "low".equals(activePerformance) ? "fast" : "balanced".equals(activePerformance) ? "normal" : "high";
                if (!buffer.equals(lastBuffer) && !curUrl.isEmpty()) {
                    long pos = (lastLive || player.isCurrentMediaItemLive()) ? 0L : Math.max(0L, player.getCurrentPosition());
                    startPlayback(curUrl, lastMime, pos, lastHeaders, buffer, true, lastLive, false);
                }
            }
            // Profil değişikliği açık çoklu ekran kutularına da hemen uygulanır.
            for (Slot slot : slots.values()) if (slot.player != null) applyVideoLimits(slot.player, true);
            JSObject result = new JSObject();
            result.put("mode", performanceMode);
            result.put("active", activePerformance);
            result.put("maxVideo", capHeight(false) + "p");
            result.put("maxMultiScreens", maxMultiScreens());
            call.resolve(result);
            notifyListeners("performanceProfile", result);
        });
    }

    @PluginMethod
    public void getPerformanceProfile(final PluginCall call) {
        if ("auto".equals(performanceMode)) activePerformance = resolvePerformanceProfile(performanceMode);
        JSObject result = new JSObject();
        result.put("mode", performanceMode);
        result.put("active", activePerformance);
        result.put("maxVideo", capHeight(false) + "p");
        result.put("decoderCap", decoderCapHeight()); // donanım çözücünün çözebildiği en büyük yükseklik (0 = bulunamadı)
        result.put("adaptStep", adaptStep);
        result.put("maxMultiScreens", maxMultiScreens());
        result.put("availableRamMb", availableRamMb());

        // Cihaz tanılama: RAM, işlemci, Android sürümü ve kullanılabilir donanım video çözücüleri.
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        result.put("memoryClassMb", am != null ? am.getMemoryClass() : 0);
        long totalRamMb = 0;
        try {
            ActivityManager.MemoryInfo memoryInfo = new ActivityManager.MemoryInfo();
            if (am != null) {
                am.getMemoryInfo(memoryInfo);
                totalRamMb = memoryInfo.totalMem / (1024L * 1024L);
            }
        } catch (Exception ignored) { }
        result.put("totalRamMb", totalRamMb);
        long availableRamMb = 0;
        boolean lowRamDevice = false;
        try {
            ActivityManager.MemoryInfo memoryInfo = new ActivityManager.MemoryInfo();
            if (am != null) {
                am.getMemoryInfo(memoryInfo);
                availableRamMb = memoryInfo.availMem / (1024L * 1024L);
                lowRamDevice = am.isLowRamDevice();
            }
        } catch (Exception ignored) { }
        result.put("availableRamMb", availableRamMb);
        result.put("lowRamDevice", lowRamDevice);
        result.put("maxHeapMb", Runtime.getRuntime().maxMemory() / (1024L * 1024L));
        result.put("cores", Runtime.getRuntime().availableProcessors());
        result.put("androidSdk", Build.VERSION.SDK_INT);
        result.put("androidVersion", Build.VERSION.RELEASE == null ? "" : Build.VERSION.RELEASE);
        result.put("manufacturer", Build.MANUFACTURER == null ? "" : Build.MANUFACTURER);
        result.put("model", Build.MODEL == null ? "" : Build.MODEL);

        JSArray videoDecoders = new JSArray();
        try {
            android.media.MediaCodecInfo[] codecs = new android.media.MediaCodecList(
                    android.media.MediaCodecList.REGULAR_CODECS).getCodecInfos();
            for (android.media.MediaCodecInfo codecInfo : codecs) {
                if (codecInfo.isEncoder()) continue;
                JSArray videoTypes = new JSArray();
                for (String type : codecInfo.getSupportedTypes()) {
                    if (type != null && type.toLowerCase(Locale.US).startsWith("video/")) videoTypes.put(type);
                }
                if (videoTypes.length() == 0) continue;
                JSObject decoder = new JSObject();
                decoder.put("name", codecInfo.getName());
                decoder.put("types", videoTypes);
                if (Build.VERSION.SDK_INT >= 29) {
                    decoder.put("hardwareAccelerated", codecInfo.isHardwareAccelerated());
                    decoder.put("vendor", codecInfo.isVendor());
                }
                videoDecoders.put(decoder);
            }
        } catch (Exception ignored) { }
        result.put("videoDecoders", videoDecoders);
        call.resolve(result);
    }

    // Yayın önbelleği düzeyi (Ayarlar > Genel): süreler ms; üst sınır bayt olarak da konur ki yüksek bithızlı yayın belleği doldurmasın.
    // Canlı yayın gerçek hızda gelir (önden indirilemez): başlamak ve kesintiden sonra sürmek için çok tampon beklenirse her takılma uzun süre donar ve
    // JS bekçisi (7 sn) yayını baştan açar; bu yüzden canlıda bu iki eşik sınırlanır (en çok 2,5 sn ve 3 sn). Üst/alt tampon süreleri ayardaki gibi kalır.
    private static DefaultLoadControl loadControlFor(String level, boolean live) {
        DefaultLoadControl.Builder b = new DefaultLoadControl.Builder();
        int min;
        int max;
        int start;
        int resume;
        long bytes = 0;
        if ("max".equals(level)) {
            min = 45000; max = 180000; start = 4000; resume = 15000; bytes = 96L * 1024 * 1024;
        } else if ("fast".equals(level)) {
            // hızlı kanal geçişi: az biriktir, 1 sn dolunca başla (küçük bellek kullanır)
            min = 5000; max = 20000; start = 1000; resume = 2000; bytes = 24L * 1024 * 1024;
        } else if ("normal".equals(level)) {
            min = 15000; max = 60000; start = 2500; resume = 5000;
        } else {
            min = 30000; max = 120000; start = 3000; resume = 10000; bytes = 64L * 1024 * 1024;
        }
        if (live) {
            start = Math.min(start, 2500);
            resume = Math.min(resume, 3000);
        }
        b.setBufferDurationsMs(min, max, start, resume);
        if (bytes > 0) b.setTargetBufferBytes((int) bytes);
        return b.build();
    }

    private void startPlayback(String url, String mime, long startMs, JSObject headers, String buffer, boolean keepRec, boolean live, boolean compatReq) {
        // Kayıt, aynı yayına yeniden bağlanırken sürer; başka bir yayına/dosyaya geçilince biter.
        if (!keepRec) {
            StreamRecorder.stop(null);
            StreamSniff.reset(); // önceki yayının biçim bilgisi yeni yayına karışmasın
        }
        if (!keepRec) compat = false; // başka yayına geçildi: uyumlu mod bu yayın içindi
        if (!keepRec) { // çözücü yolları yeni yayında baştan denenebilir
            pathTried = 0;
            pathKept = true;
        }
        readPaths();
        if (playerView != null && viewDirect != wantDirect()) dropView(); // ekran katmanı ayarı değişti
        if (compatReq) compat = true;
        activePerformance = resolvePerformanceProfile(performanceMode);
        String effectiveBuffer = "low".equals(activePerformance) ? "fast" : "balanced".equals(activePerformance) ? "normal" : buffer;
        // Başka bir kanala/içeriğe geçişte (aynı yayına yeniden bağlanma değil) oynatıcı kurulum ayarları aynıysa oynatıcı yeniden kullanılır:
        // eskisini bırakmak ana iş parçacığını bekletir ve çözücü baştan açılır. Hata aldıysa, ayar değiştiyse ya da her 30 geçişte bir baştan kurulur.
        final String sig = playerSignature(headers, effectiveBuffer, live);
        // Az önce durdurulan oynatıcı hâlâ kapanıyorsa bırakılmaz, yeni yayını o devralır (menüden dönünce ya da önizlemeden tam ekrana geçince).
        final boolean resumed = player == null && closing != null;
        if (resumed) {
            player = closing;
            closing = null;
        }
        final boolean reuse = player != null && !keepRec && (resumed || !url.equals(curUrl)) && sig.equals(playerSig) && reuseCount < 30 && player.getPlayerError() == null;
        if (reuse) {
            reuseCount++;
            castPos = 0;
            castDur = -1;
            main.removeCallbacks(softAudioOk);
            softAudioTrying(false);
            player.stop();
            // Ses işlemcileri oynatıcıyla kalır; yeni içeriğin ayarları (gecikme, gece modu, diyalog) yeniden okunur
            if (delayProc != null) delayProc.setDelayMs(audioDelayMs);
            if (nightProc != null) nightProc.setLevel(nightLevel);
            if (dialogProc != null) dialogProc.setOn(dialogOn);
            player.setVolume(1f);
            player.setRepeatMode(Player.REPEAT_MODE_OFF);
            player.setTrackSelectionParameters(new TrackSelectionParameters.Builder(getContext()).build()); // önceki yayında seçilen ses/altyazı yenisine taşınmaz
        } else {
            reuseCount = 0;
            releasePlayer();
        }
        ensureView();
        vwAt = -1;
        vwRendered = -1;
        videoFps = 0;
        curUrl = url;
        lastMime = mime;
        lastHeaders = headers;
        lastBuffer = buffer;
        lastLive = live;
        castActive = true;
        castState = "buffering";

        if (!reuse) videoDecoder = ""; // yeniden kullanılan oynatıcıda çözücü açık kalabilir: adı korunur
        if (!reuse) audioDecoder = "";
        audioUnderruns = 0;
        audioGapMs = 0;
        lastBuffer = effectiveBuffer;
        long nowMs = SystemClock.elapsedRealtime();
        if (adaptStep > 0 && nowMs - adaptStepAt > 20 * 60 * 1000L) { adaptStep--; adaptStepAt = nowMs; } // 20 dk sorunsuzsa tavan bir kademe geri açılır
        playStartedAt = nowMs;
        dropFrames = 0;
        dropMs = 0;
        final boolean softExt = softAudio;
        if (softExt) softAudioTrying(true); // çözücü yüklenirken uygulama kapanırsa bir sonraki açılışta kapatılır
        if (!reuse) {
            player = buildExo(headers, true, loadControlFor(effectiveBuffer, live), true, true, compat);
            playerSig = sig;
            attachPlayerListeners();
        }
        applyVideoLimits(player);
        playerView.setPlayer(player);
        playerView.setVisibility(View.VISIBLE);
        applySubStyle();

        player.setMediaItem(mediaItemOf(url, mime, subUri));
        if (reuse || speedReq != 1f) player.setPlaybackSpeed(speedReq);
        if (startMs > 0) player.seekTo(startMs);
        player.setPlayWhenReady(true);
        player.prepare();

        getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (!ticking) {
            ticking = true;
            main.postDelayed(tick, 1000);
        }
        emitState();
    }

    // Ana oynatıcıya olay dinleyicilerini bağlar; oynatıcı her kurulduğunda bir kez (yeniden kullanımda tekrar bağlanmaz).
    private void attachPlayerListeners() {
        player.addAnalyticsListener(new AnalyticsListener() {
            @Override
            public void onVideoDecoderInitialized(AnalyticsListener.EventTime eventTime, String decoderName, long initializedTimestampMs, long initializationDurationMs) {
                videoDecoder = decoderName == null ? "" : decoderName;
            }

            @Override
            public void onDroppedVideoFrames(AnalyticsListener.EventTime eventTime, int droppedFrames, long elapsedMs) {
                noteDroppedFrames(droppedFrames, elapsedMs);
            }

            @Override
            public void onAudioDecoderInitialized(AnalyticsListener.EventTime eventTime, String decoderName, long initializedTimestampMs, long initializationDurationMs) {
                audioDecoder = decoderName == null ? "" : decoderName;
            }

            // Ses hattı (AudioTrack) boşaldı: çözülen ses yetişmedi. Sayı arttıkça cızırtı/kesilme duyulur; Yayın bilgisi'nde görünür.
            @Override
            public void onAudioUnderrun(AnalyticsListener.EventTime eventTime, int bufferSize, long bufferSizeMs, long elapsedSinceLastFeedMs) {
                audioUnderruns++;
                if (elapsedSinceLastFeedMs > audioGapMs) audioGapMs = elapsedSinceLastFeedMs;
            }
        });
        player.setWakeMode(C.WAKE_MODE_NETWORK); // uygulama arka plandayken de (kayıt) ağ ve işlemci uyumasın
        player.addListener(new Player.Listener() {
            @Override
            public void onPlaybackStateChanged(int state) {
                if (state == Player.STATE_READY && softAudioTryingNow) {
                    main.removeCallbacks(softAudioOk);
                    main.postDelayed(softAudioOk, 12000); // 12 sn kapanmadan oynadıysa çözücü sağlıklı sayılır
                }
                emitState();
            }

            @Override
            public void onIsPlayingChanged(boolean isPlaying) {
                emitState();
            }

            // Ses odağı kaybında (arama) ya da bildirimden duraklatınca oynat/duraklat durumu bildirime ve oturuma yansır.
            @Override
            public void onPlayWhenReadyChanged(boolean playWhenReady, int reason) {
                syncSession();
            }

            // Sarma/parça geçişinde sistemin ilerleme çubuğu yeni konuma alınır.
            @Override
            public void onPositionDiscontinuity(Player.PositionInfo oldPosition, Player.PositionInfo newPosition, int reason) {
                syncSession();
            }

            @Override
            public void onVideoSizeChanged(VideoSize size) {
                updatePipParams(); // PiP penceresi yayının en-boy oranına uysun
                applyAutoFrameRate();
                emitVideoSize();
                checkDecoderLimit(size);
            }

            // Ses/altyazı parçaları yayın çözüldükçe sonradan da ortaya çıkabilir (özellikle TS yayınlarda).
            @Override
            public void onTracksChanged(Tracks tracks) {
                notifyListeners("tracks", new JSObject());
            }

            // İnternet radyosu (ICY) şarkı değişince "Sanatçı - Şarkı" adını gönderir: müzik çaların "Şimdi çalan" satırı.
            @Override
            public void onMetadata(Metadata metadata) {
                for (int i = 0; i < metadata.length(); i++) {
                    Metadata.Entry e = metadata.get(i);
                    if (!(e instanceof IcyInfo)) continue;
                    String t = ((IcyInfo) e).title;
                    if (t == null || t.trim().isEmpty()) continue;
                    JSObject o = new JSObject();
                    o.put("title", t.trim());
                    notifyListeners("streamTitle", o);
                }
            }

            @Override
            public void onPlayerError(PlaybackException error) {
                if (player == null) return; // yayın durduruldu, oynatıcı kapanıyor
                if (!pathKept && error.errorCode >= 4000 && error.errorCode < 5000 && nextPath("çözücü açılamadı (" + error.getErrorCodeName() + ")")) return;
                JSObject o = new JSObject();
                o.put("message", error.getErrorCodeName());
                o.put("code", error.errorCode);
                int http = httpStatusOf(error);
                if (http > 0) o.put("http", http);
                o.put("cause", causeOf(error));
                if (!videoDecoder.isEmpty()) o.put("decoder", videoDecoder);
                notifyListeners("error", o);
            }
        });
    }

    // Oynatıcının kurulumda sabitlenen ayarlarının özeti: aynıysa oynatıcı kanaldan kanala yeniden kullanılabilir.
    // Ses işlemcileri, tampon (canlı/film), istek başlıkları, uyumlu mod, çözücü tercihi, FFmpeg ses çözücüsü ve müzik/film ses türü kurulumda belirlenir.
    private String playerSignature(JSObject headers, String effectiveBuffer, boolean live) {
        boolean procs = audioDelayMs != 0 || NightCompressor.isActive(nightLevel) || dialogOn;
        return effectiveBuffer + "|" + live + "|" + (headers == null ? "" : headers.toString()) + "|" + procs + "|" + compat + "|" + decoderMode + "|" + softAudio + "|" + audioOnly;
    }

    // Ortak oynatıcı kurulumu: başlıklar (User-Agent dahil), arabellek ayarı, ses odağı.
    // Çoklu ekran kutuları ses odağı istemez (yoksa birbirini duraklatırlar).
    private ExoPlayer buildExo(JSObject headers, boolean audioFocus, DefaultLoadControl load, boolean tap, boolean delay, boolean compatMode) {
        Map<String, String> props = new HashMap<>();
        String ua = UA;
        if (headers != null) {
            Iterator<String> keys = headers.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                String v = headers.optString(k, "");
                if ("User-Agent".equalsIgnoreCase(k)) ua = v;
                else if (!v.isEmpty()) props.put(k, v);
            }
        }
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setAllowCrossProtocolRedirects(true)
                .setConnectTimeoutMs(15000)
                .setReadTimeoutMs(20000)
                .setUserAgent(ua)
                .setDefaultRequestProperties(props);
        AudioAttributes audio = new AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(audioOnly ? C.AUDIO_CONTENT_TYPE_MUSIC : C.AUDIO_CONTENT_TYPE_MOVIE) // müzik içerik türü: arama/navigasyon sesinde doğru kısma ve duraklatma
                .build();
        // DefaultDataSource: ağ adreslerinin yanında kayıtların file:// adreslerini de açar. tap: kayıt açıkken baytları da dosyaya yazar.
        DataSource.Factory base = new DefaultDataSource.Factory(getContext(), http);
        if (tap) base = new TapDataSource.Factory(base);
        final MediaCodecSelector selector = "software".equals(decoderMode) ? SOFTWARE_FIRST
                : "hardware".equals(decoderMode) ? HARDWARE_FIRST
                : compatMode ? SOFTWARE_FIRST_SD : MediaCodecSelector.DEFAULT;
        // Uyumlu modda TS ayrıştırması geniş tutulur: erişim birimi sınırları AUD olmadan da bulunur, IDR olmayan anahtar kareler de başlangıç sayılır
        // (aksi halde bazı yayıncı kodlayıcılarında görüntü hiç çizilmez ya da donar). Varsayılanda hiçbir şey değişmez.
        DefaultExtractorsFactory extractors = new DefaultExtractorsFactory();
        if (compatMode) extractors.setTsExtractorFlags(DefaultTsPayloadReaderFactory.FLAG_DETECT_ACCESS_UNITS | DefaultTsPayloadReaderFactory.FLAG_ALLOW_NON_IDR_KEYFRAMES);
        // Yazılım ses çözücüsü (FFmpeg eklentisi) cihazın kendi çözücülerinden SONRA denenir: cihaz biçimi çözebiliyorsa o kullanılır,
        // çözemiyorsa (AC3/E-AC3/DTS) ses yazılımla çözülür. Kapalıyken eklenti hiç yüklenmez. Yalnız ana oynatıcıda (ses odağı isteyen);
        // çoklu ekran kutuları (audioFocus=false) kullanmaz: çökme bayrağı yalnız ana oynatıcıda yönetilir.
        final boolean softExt = softAudio && audioFocus;
        final int extMode = softExt ? DefaultRenderersFactory.EXTENSION_RENDERER_MODE_ON : DefaultRenderersFactory.EXTENSION_RENDERER_MODE_OFF;
        ExoPlayer.Builder eb;
        if (delay && (audioDelayMs != 0 || NightCompressor.isActive(nightLevel) || dialogOn)) {
            // Gecikme ve gece modu PCM ses ister: kodlu (AC3/DTS) geçiş kapatılır, ses çözülüp işlenir.
            // İkisi de takılır; kullanılmayan (0 ms / off) olan sesi olduğu gibi geçirir, böylece oynarken açılıp kapanabilir.
            final AudioDelayProcessor proc = new AudioDelayProcessor(audioDelayMs);
            final NightAudioProcessor night = new NightAudioProcessor(nightLevel);
            final DialogueAudioProcessor dialog = new DialogueAudioProcessor(dialogOn);
            delayProc = proc;
            nightProc = night;
            dialogProc = dialog;
            final LiveVideoRenderer.Host host = audioFocus ? decoderHost : null; // yalnız ana oynatıcı
            eb = new ExoPlayer.Builder(getContext(), new IptvRenderersFactory(getContext(), host) {
                @Override
                protected AudioSink buildAudioSink(Context context, boolean enableFloatOutput, boolean enableAudioTrackPlaybackParams) {
                    return new DefaultAudioSink.Builder()
                            .setEnableFloatOutput(enableFloatOutput)
                            .setEnableAudioTrackPlaybackParams(enableAudioTrackPlaybackParams)
                            .setAudioProcessors(new AudioProcessor[] {proc, night, dialog})
                            .build();
                }
            }.setEnableDecoderFallback(true).setMediaCodecSelector(selector).setExtensionRendererMode(extMode));
        } else {
            eb = new ExoPlayer.Builder(getContext(), new IptvRenderersFactory(getContext(), audioFocus ? decoderHost : null).setEnableDecoderFallback(true).setMediaCodecSelector(selector).setExtensionRendererMode(extMode));
        }
        return eb
                .setMediaSourceFactory(new DefaultMediaSourceFactory(base, extractors))
                .setLoadControl(load)
                .setAudioAttributes(audio, audioFocus)
                .setHandleAudioBecomingNoisy(true)
                .build();
    }

    private static MediaItem mediaItemOf(String url, String mime) {
        return mediaItemOf(url, mime, "");
    }

    // sub: harici altyazı dosyasının adresi (.srt/.vtt); boşsa altyazı eklenmez. Varsayılan işaretli olduğundan kendiliğinden açılır.
    private static MediaItem mediaItemOf(String url, String mime, String sub) {
        MediaItem.Builder item = new MediaItem.Builder().setUri(url);
        if ("hls".equals(mime)) item.setMimeType(MimeTypes.APPLICATION_M3U8);
        if (sub != null && !sub.isEmpty()) {
            String subMime = sub.toLowerCase(java.util.Locale.ROOT).endsWith(".vtt") ? MimeTypes.TEXT_VTT : MimeTypes.APPLICATION_SUBRIP;
            item.setSubtitleConfigurations(java.util.Collections.singletonList(
                new MediaItem.SubtitleConfiguration.Builder(Uri.parse(sub))
                    .setMimeType(subMime)
                    .setLabel("Harici altyazı")
                    .setSelectionFlags(C.SELECTION_FLAG_DEFAULT)
                    .build()));
        }
        return item.build();
    }

    // Ekran katmanı. TV'de görüntü doğrudan cihazın video katmanına verilir (SurfaceView): 4K tam çözünürlükte çizilir, geçmeli yayın orada düzeltilir, kareler
    // arayüzün çizimini beklemez. Eskiden her cihazda arayüzün içinden geçiyordu (TextureView); telefonda öyle kalır (küçük pencere hareketleri için).
    private volatile boolean uiLayer = false; // ayar: TV'de de eski katman
    private boolean viewDirect = false;

    private boolean wantDirect() {
        return !uiLayer && tvDevice(getContext());
    }

    @PluginMethod
    public void setVideoLayer(final PluginCall call) {
        uiLayer = call.getData().optBoolean("ui", false); // bir sonraki açılışta geçerli
        call.resolve();
    }

    private void dropView() {
        releasePlayer();
        ((ViewGroup) playerView.getParent()).removeView(playerView);
        playerView = null;
    }

    private void ensureView() {
        if (playerView != null) return;
        Activity a = getActivity();
        WebView web = getBridge().getWebView();
        ViewGroup parent = (ViewGroup) web.getParent();
        viewDirect = wantDirect();
        playerView = (PlayerView) LayoutInflater.from(a).inflate(viewDirect ? R.layout.iptv_player_direct : R.layout.iptv_player_view, parent, false);
        parent.addView(playerView, 0); // WebView'in altında
        playerView.setResizeMode(resizeModeWanted); // açılıştan önce seçilen kip (Sığdır/Yakınlaştır/Doldur) ilk yayında da geçerli
        web.setBackgroundColor(Color.TRANSPARENT);
        applyRect();
    }

    // Önizleme penceresi (CSS piksel: x, y, genişlik, yükseklik). null → tüm ekran.
    private double[] rect = null;

    private void applyRect() {
        // Sistem PiP penceresinde görüntü pencereyi doldurur; uygulama içi küçük pencere ölçüsü çıkınca geri uygulanır.
        if (playerView != null) placeView(playerView, pipMode ? null : rect);
    }

    // Görünümü CSS piksel dikdörtgenine yerleştirir (null → tüm ekran).
    private void placeView(PlayerView v, double[] r) {
        ViewGroup.LayoutParams lp = v.getLayoutParams();
        if (!(lp instanceof ViewGroup.MarginLayoutParams)) return;
        ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams) lp;
        if (r == null) {
            m.width = ViewGroup.LayoutParams.MATCH_PARENT;
            m.height = ViewGroup.LayoutParams.MATCH_PARENT;
            m.setMargins(0, 0, 0, 0);
        } else {
            float d = getContext().getResources().getDisplayMetrics().density;
            m.width = Math.max(1, Math.round((float) (r[2] * d)));
            m.height = Math.max(1, Math.round((float) (r[3] * d)));
            m.setMargins(Math.round((float) (r[0] * d)), Math.round((float) (r[1] * d)), 0, 0);
        }
        v.setLayoutParams(m);
    }

    @PluginMethod
    public void setRect(final PluginCall call) {
        final double x = call.getData().optDouble("x", 0);
        final double y = call.getData().optDouble("y", 0);
        final double w = call.getData().optDouble("w", 0);
        final double h = call.getData().optDouble("h", 0);
        main.post(() -> {
            rect = (w > 0 && h > 0) ? new double[] {x, y, w, h} : null;
            applyRect();
            call.resolve();
        });
    }

    @PluginMethod
    public void clearRect(final PluginCall call) {
        main.post(() -> {
            rect = null;
            applyRect();
            call.resolve();
        });
    }

    private void releasePlayer() {
        delayProc = null;
        nightProc = null;
        dialogProc = null;
        castActive = false;
        castState = "idle";
        castPos = 0;
        castDur = -1;
        main.removeCallbacks(softAudioOk);
        softAudioTrying(false); // oynatıcı düzgün bırakıldı: çözücü bu oturumda çökmedi
        ExoPlayer old = player != null ? player : closing;
        player = null;
        closing = null;
        if (old != null) {
            if (playerView != null) playerView.setPlayer(null);
            old.release();
        }
        updatePipParams(); // oynatıcı yokken Ana ekrana çıkınca boş PiP penceresi açılmasın
    }

    // KÖK NEDEN DÜZELTMESİ: ExoPlayer.release() ve yüzeyin ayrılması, donanım çözücüsü kapanana dek arayüz iş parçacığını bekletir (zayıf TV'de yarım
    // saniyeye varır). Kumanda tuşları da aynı iş parçacığından geçtiği için Canlı TV önizlemesi açıkken başka menüye geçmek ve gezinmek takılıyordu.
    // Artık yalnız "dur" denir; akış ve çözücü oynatma iş parçacığında kapanır, bitince (bekleyecek bir şey kalmayınca) oynatıcı bırakılır.
    // Görünüm o ana dek kapatılmaz: önünde sayfa vardır. Bu arada yeni yayın başlarsa oynatıcıyı o devralır (startPlayback).
    private ExoPlayer closing;

    private void closePlayer() {
        final ExoPlayer p = player;
        if (p == null) {
            if (closing == null) hidePlayerView();
            return;
        }
        castActive = false;
        castState = "idle";
        castPos = 0;
        castDur = -1;
        main.removeCallbacks(softAudioOk);
        softAudioTrying(false);
        player = null;
        closing = p;
        updatePipParams();
        p.stop();
        p.createMessage((type, payload) -> main.post(() -> finishClose(p))).send(); // oynatma iş parçacığında "dur"dan sonra sıraya girer
        main.postDelayed(() -> finishClose(p), 3000); // ileti gelmezse oynatıcı yine de bırakılır
    }

    private void finishClose(ExoPlayer p) {
        if (closing != p) return; // yeni yayın devraldı ya da çoktan bırakıldı
        releasePlayer();
        hidePlayerView();
    }

    private void hidePlayerView() {
        if (playerView != null) playerView.setVisibility(View.GONE);
    }

    @PluginMethod
    public void stop(final PluginCall call) {
        main.post(() -> {
            StreamRecorder.stop(null);
            endSession();
            bgAudio = false;
            audioOnly = false;
            subUri = "";
            closePlayer();
            getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            JSObject o = new JSObject();
            o.put("state", "idle");
            o.put("playing", false);
            o.put("live", false);
            notifyListeners("state", o);
            call.resolve();
        });
    }

    private static int clampDelay(int ms) {
        return Math.max(-1000, Math.min(2000, ms));
    }

    // Ses senkronu tanısı: ses işlemcisi takılı mı, bu yayının ses biçimi işlenebiliyor mu, istenen değer ses hattına uygulandı mı.
    @PluginMethod
    public void audioDelayInfo(final PluginCall call) {
        final JSObject o = new JSObject();
        final AudioDelayProcessor p = delayProc;
        o.put("delay", audioDelayMs);
        o.put("installed", p != null);
        if (p != null) {
            o.put("configured", p.isConfigured());
            o.put("active", p.isFormatActive());
            o.put("encoding", p.encodingName());
            o.put("rate", p.rate());
            o.put("flushes", p.flushes());
            o.put("queued", p.queued());
            o.put("applied", p.applied());
        }
        call.resolve(o);
    }

    // Ses senkronu (ms): + sesi geciktirir, − öne alır. Açık oynatıcıya anında uygulanır.
    @PluginMethod
    public void setAudioDelay(final PluginCall call) {
        final int ms = clampDelay(call.getData().optInt("ms", 0));
        audioDelayMs = ms;
        main.post(() -> {
            if (player != null) {
                if (delayProc != null) {
                    delayProc.setDelayMs(ms);
                    player.seekTo(player.getCurrentPosition()); // sarma ses hattını boşaltır, yeni değer okunur
                } else if (ms != 0 && !curUrl.isEmpty()) {
                    // oynatıcı ses işlemcisiz kurulmuştu: yeniden kur (canlıda yayın yeniden açılır, filmde konum korunur)
                    long pos = (lastLive || player.isCurrentMediaItemLive()) ? 0L : Math.max(0L, player.getCurrentPosition());
                    startPlayback(curUrl, lastMime, pos, lastHeaders, lastBuffer, true, lastLive, false);
                }
            }
            call.resolve();
        });
    }

    // Altyazı görünümü: boyut (ekran yüksekliğine oran), renk, arka plan saydamsızlığı, alt boşluk. Açık ve sonraki oynatmalara uygulanır.
    private void applySubStyle() {
        if (subStyle == null || playerView == null) return;
        SubtitleView sv = playerView.getSubtitleView();
        if (sv == null) return;
        try {
            int fg = Color.parseColor(subStyle.optString("color", "#FFFFFF"));
            double a = Math.max(0.0, Math.min(1.0, subStyle.optDouble("bgAlpha", 0.55)));
            int bg = Color.argb((int) Math.round(a * 255.0), 0, 0, 0);
            int edge = subStyle.optBoolean("outline", false) ? CaptionStyleCompat.EDGE_TYPE_OUTLINE : CaptionStyleCompat.EDGE_TYPE_NONE;
            sv.setApplyEmbeddedStyles(false);
            sv.setApplyEmbeddedFontSizes(false);
            sv.setStyle(new CaptionStyleCompat(fg, bg, Color.TRANSPARENT, edge, Color.BLACK, null));
            sv.setFractionalTextSize((float) subStyle.optDouble("size", 0.0533));
            sv.setBottomPaddingFraction((float) subStyle.optDouble("bottom", 0.08));
        } catch (Exception ignored) {
            // geçersiz renk gibi bozuk değer: altyazı varsayılan görünümde kalır
        }
    }

    @PluginMethod
    public void setSubtitleStyle(final PluginCall call) {
        subStyle = call.getData();
        main.post(() -> {
            applySubStyle();
            call.resolve();
        });
    }

    // Bayrak yalnız değişince yazılır (diske gereksiz yazılmasın); commit: yazma, olası çökmeden önce bitmiş olmalı.
    private void softAudioTrying(boolean on) {
        if (softAudioTryingNow == on) return;
        softAudioTryingNow = on;
        getContext().getSharedPreferences(SOFT_AUDIO_PREFS, Context.MODE_PRIVATE).edit().putBoolean("trying", on).commit();
    }

    // Yazılım ses çözücüsü açık/kapalı (kalıcı). Açık yayın yeniden kurulur (canlıda yayın yeniden açılır, filmde konum korunur).
    @PluginMethod
    public void setSoftAudio(final PluginCall call) {
        final boolean on = call.getData().optBoolean("on", false);
        final boolean changed = on != softAudio;
        softAudio = on;
        softAudioCrashed = false; // kullanıcı kendisi seçti: önceki çökme bilgisi geçerliliğini yitirir
        softAudioInfo = "";
        getContext().getSharedPreferences(SOFT_AUDIO_PREFS, Context.MODE_PRIVATE).edit().putBoolean("on", on).putBoolean("crashed", false).putString("info", "").apply();
        main.post(() -> {
            if (changed && player != null && !curUrl.isEmpty()) {
                long pos = (lastLive || player.isCurrentMediaItemLive()) ? 0L : Math.max(0L, player.getCurrentPosition());
                startPlayback(curUrl, lastMime, pos, lastHeaders, lastBuffer, true, lastLive, false);
            }
            call.resolve();
        });
    }

    // Yerel durum esastır: JS açılışta bunu okuyup ayarlara yansıtır (çökme sonrası kapanmış olabilir).
    @PluginMethod
    public void getSoftAudio(final PluginCall call) {
        JSObject o = new JSObject();
        o.put("on", softAudio);
        o.put("crashed", softAudioCrashed);
        o.put("info", softAudioInfo);
        call.resolve(o);
    }

    // TV'nin gösterdiği eşleştirme QR kodunu okur: Google'ın kod tarayıcısı (Play hizmetleri), kamera izni gerektirmez.
    // Yanıt { text } (vazgeçilirse boş); tarayıcı yoksa (Play hizmetleri olmayan cihaz) reddedilir ve JS kodu elle girdirir.
    @PluginMethod
    public void scanQr(final PluginCall call) {
        final android.app.Activity act = getActivity();
        if (act == null) {
            call.reject("unavailable");
            return;
        }
        try {
            com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions opts = new com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions.Builder()
                    .setBarcodeFormats(com.google.mlkit.vision.barcode.common.Barcode.FORMAT_QR_CODE)
                    .build();
            com.google.mlkit.vision.codescanner.GmsBarcodeScanning.getClient(act, opts).startScan()
                    .addOnSuccessListener(b -> {
                        JSObject o = new JSObject();
                        o.put("text", b.getRawValue() == null ? "" : b.getRawValue());
                        call.resolve(o);
                    })
                    .addOnCanceledListener(() -> {
                        JSObject o = new JSObject();
                        o.put("text", "");
                        call.resolve(o);
                    })
                    .addOnFailureListener(e -> call.reject("unavailable"));
        } catch (Throwable t) {
            call.reject("unavailable");
        }
    }

    // Görsel önbelleği (ImageCache): önceden indirme yalnız ölçüsüz (Wi-Fi/ethernet) ağda yapılır; JS her parçadan önce bunu sorar.
    private boolean unmeteredNet() {
        try {
            android.net.ConnectivityManager cm = (android.net.ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            android.net.NetworkInfo ni = cm == null ? null : cm.getActiveNetworkInfo();
            return ni != null && ni.isConnected() && !cm.isActiveNetworkMetered();
        } catch (Throwable t) {
            return false;
        }
    }

    @PluginMethod
    public void imageCacheInfo(final PluginCall call) {
        JSObject o = new JSObject();
        o.put("bytes", ImageCache.bytes());
        o.put("count", ImageCache.count());
        o.put("unmetered", unmeteredNet());
        call.resolve(o);
    }

    // urls: önbellekte olmayanlar sırayla indirilir (en çok 40); ölçülü ağa geçilmişse hiçbiri indirilmez. Yanıt: { added }.
    @PluginMethod
    public void warmImages(final PluginCall call) {
        final List<String> raw = new ArrayList<>();
        JSArray arr = call.getArray("urls");
        if (arr != null) for (int i = 0; i < arr.length(); i++) raw.add(arr.optString(i, ""));
        final List<String> urls = ImageCache.clean(raw, 40);
        if (urls.isEmpty() || !unmeteredNet()) {
            JSObject o = new JSObject();
            o.put("added", 0);
            call.resolve(o);
            return;
        }
        new Thread(() -> {
            JSObject o = new JSObject();
            o.put("added", ImageCache.warm(urls));
            call.resolve(o);
        }, "img-warm").start();
    }

    @PluginMethod
    public void clearImageCache(final PluginCall call) {
        ImageCache.clear();
        call.resolve();
    }

    // Telefondan hata kaydı alınamadığı için kapanma nedeni uygulamanın içinde yakalanır: Java hatası çökmeden hemen önce yazılır; yerel çökme
    // (ve diğer kapanmalar) sonraki açılışta Android'in çıkış kaydından okunur. Yalnız kısa bir özet tutulur.
    private void installCrashRecorder() {
        final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        final Context app = getContext().getApplicationContext();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            try {
                StringBuilder sb = new StringBuilder("[").append(t.getName()).append("] ").append(e.getClass().getSimpleName());
                if (e.getMessage() != null) sb.append(": ").append(e.getMessage());
                StackTraceElement[] st = e.getStackTrace();
                for (int i = 0; i < st.length && i < 4; i++) {
                    sb.append(" <- ").append(st[i].getClassName().replaceAll("^.*\\.", "")).append('.').append(st[i].getMethodName());
                }
                Throwable c = e.getCause();
                if (c != null) {
                    sb.append(" | neden: ").append(c.getClass().getSimpleName());
                    if (c.getMessage() != null) sb.append(": ").append(c.getMessage());
                }
                String text = sb.length() > 400 ? sb.substring(0, 400) : sb.toString();
                app.getSharedPreferences(SOFT_AUDIO_PREFS, Context.MODE_PRIVATE).edit().putString("crash_java", text).commit();
            } catch (Throwable ignored) {
                // kayıt tutulamadıysa çökme olduğu gibi sürer
            }
            if (prev != null) prev.uncaughtException(t, e);
        });
    }

    private String lastExitSummary() {
        if (Build.VERSION.SDK_INT < 30) return "Android " + Build.VERSION.SDK_INT + ": çıkış kaydı yok";
        try {
            return exitSummary30();
        } catch (Throwable t) {
            return "çıkış kaydı okunamadı: " + t.getClass().getSimpleName();
        }
    }

    @android.annotation.TargetApi(30)
    private String exitSummary30() throws IOException {
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        List<android.app.ApplicationExitInfo> list = am == null ? null : am.getHistoricalProcessExitReasons(getContext().getPackageName(), 0, 1);
        if (list == null || list.isEmpty()) return "çıkış kaydı yok";
        android.app.ApplicationExitInfo info = list.get(0);
        int reason = info.getReason();
        String name = reason == android.app.ApplicationExitInfo.REASON_CRASH ? "CRASH (Java)"
                : reason == android.app.ApplicationExitInfo.REASON_CRASH_NATIVE ? "CRASH_NATIVE"
                : reason == android.app.ApplicationExitInfo.REASON_ANR ? "ANR"
                : reason == android.app.ApplicationExitInfo.REASON_LOW_MEMORY ? "LOW_MEMORY"
                : reason == android.app.ApplicationExitInfo.REASON_SIGNALED ? "SIGNALED"
                : reason == android.app.ApplicationExitInfo.REASON_EXIT_SELF ? "EXIT_SELF" : "sebep " + reason;
        StringBuilder sb = new StringBuilder(name).append(" durum=").append(info.getStatus());
        String d = info.getDescription();
        if (d != null && !d.isEmpty()) sb.append(" ").append(d);
        if (reason == android.app.ApplicationExitInfo.REASON_CRASH_NATIVE) {
            InputStream in = info.getTraceInputStream();
            if (in != null) {
                try {
                    // yerel çökme kaydı (protobuf): içindeki okunur dizgelerden kitaplık/işlev adlarını ve sinyali ayıkla
                    byte[] buf = new byte[512 * 1024];
                    int n = 0;
                    int r;
                    while (n < buf.length && (r = in.read(buf, n, buf.length - n)) > 0) n += r;
                    java.util.LinkedHashSet<String> keep = new java.util.LinkedHashSet<>();
                    int start = -1;
                    for (int k = 0; k <= n; k++) {
                        boolean printable = k < n && buf[k] >= 32 && buf[k] < 127;
                        if (printable) {
                            if (start < 0) start = k;
                        } else {
                            if (start >= 0 && k - start >= 5) {
                                String str = new String(buf, start, k - start, java.nio.charset.StandardCharsets.US_ASCII);
                                if (str.contains(".so") || str.startsWith("Java_") || str.contains("ffmpeg") || str.contains("avcodec") || str.startsWith("SIG")) {
                                    keep.add(str.length() > 80 ? str.substring(0, 80) : str);
                                }
                            }
                            start = -1;
                        }
                    }
                    int count = 0;
                    sb.append(" iz:");
                    for (String str : keep) {
                        if (count++ >= 8) break;
                        sb.append(' ').append(str).append(';');
                    }
                } finally {
                    in.close();
                }
            }
        }
        return sb.length() > 400 ? sb.substring(0, 400) : sb.toString();
    }

    private static String cleanDecoder(String v) {
        return "software".equals(v) || "hardware".equals(v) ? v : "auto";
    }

    // Eklenti çözücüler (FFmpeg) yalnız SES için yüklenir. Jellyfin paketindeki deneysel FFmpeg VİDEO çözücüsü (ExperimentalFfmpegVideoRenderer),
    // Media3 1.3.1'de olmayan RendererCapabilities.create(int) yöntemini çağırır ve parça seçiminde uygulamayı düşürür (NoSuchMethodError);
    // bu yüzden video her zaman cihazın kendi çözücüsüyle çalar.
    private class IptvRenderersFactory extends DefaultRenderersFactory {
        private final LiveVideoRenderer.Host host; // ana oynatıcıda; çoklu ekran kutularında null

        IptvRenderersFactory(Context context, LiveVideoRenderer.Host host) {
            super(context);
            this.host = host;
        }

        // Görüntü her zaman cihazın çözücüsüyle; ana oynatıcıda LiveVideoRenderer (Media3 çözücüsü + Amlogic yolları). Eklentinin görüntü çözücüsü yüklenmez.
        @Override
        protected void buildVideoRenderers(Context context, int extensionRendererMode, MediaCodecSelector mediaCodecSelector, boolean enableDecoderFallback,
                                           Handler eventHandler, VideoRendererEventListener eventListener, long allowedVideoJoiningTimeMs, ArrayList<Renderer> out) {
            if (host == null) {
                super.buildVideoRenderers(context, EXTENSION_RENDERER_MODE_OFF, mediaCodecSelector, enableDecoderFallback, eventHandler, eventListener, allowedVideoJoiningTimeMs, out);
                return;
            }
            videoRenderer = new LiveVideoRenderer(new MediaCodecVideoRenderer.Builder(context)
                    .setCodecAdapterFactory(getCodecAdapterFactory())
                    .setMediaCodecSelector(mediaCodecSelector)
                    .setAllowedJoiningTimeMs(allowedVideoJoiningTimeMs)
                    .setEnableDecoderFallback(enableDecoderFallback)
                    .setEventHandler(eventHandler)
                    .setEventListener(eventListener)
                    .setMaxDroppedFramesToNotify(MAX_DROPPED_VIDEO_FRAME_COUNT_TO_NOTIFY), host);
            out.add(videoRenderer);
        }
    }

    private final LiveVideoRenderer.Host decoderHost = new LiveVideoRenderer.Host() {
        @Override
        public int pathFor(int kind) {
            return decPath.get(kind);
        }

        @Override
        public void onRate(LiveVideoRenderer r, Format format, double fps) {
            main.post(() -> {
                if (player == null || r != videoRenderer) return;
                videoFps = fps;
                checkDecoderLimit(player.getVideoSize()); // gerçek hız bilinince cihazın sınırı yeniden denetlenir
            });
        }
    };

    private void readPaths() {
        if (decPathRead) return;
        decPathRead = true;
        SharedPreferences sp = getContext().getSharedPreferences(DECODER_PREFS, Context.MODE_PRIVATE);
        for (int k = 0; k < LiveVideoRenderer.KINDS; k++) decPath.set(k, Math.max(0, Math.min(LiveVideoRenderer.PATHS - 1, sp.getInt("path" + k, 0))));
    }

    private void keepPath(int kind) {
        pathKept = true;
        getContext().getSharedPreferences(DECODER_PREFS, Context.MODE_PRIVATE).edit().putInt("path" + kind, decPath.get(kind)).apply();
        decoderNote("çözücü yolu çalıştı: " + PATH_NAMES[decPath.get(kind)]);
    }

    // Yayın bilgisindeki olay kaydına satır ekler
    private void decoderNote(String text) {
        JSObject o = new JSObject();
        o.put("text", text);
        notifyListeners("decoderNote", o);
    }

    private static boolean softwareAvc() {
        try {
            for (MediaCodecInfo i : MediaCodecUtil.getDecoderInfos(MimeTypes.VIDEO_H264, false, false)) if (i.softwareOnly) return true;
        } catch (MediaCodecUtil.DecoderQueryException ignored) {
            // liste okunamadı: yok sayılır
        }
        return false;
    }

    // Amlogic çözücüsü takıldı: aynı yayın sıradaki çözücü yoluyla hemen yeniden kurulur. Hepsi denendiyse false (JS yeniden bağlanma sırası işler).
    private boolean nextPath(String why) {
        LiveVideoRenderer lv = videoRenderer;
        if (lv == null || player == null || curUrl.isEmpty()) return false;
        final int kind = lv.kind();
        if (pathTried == 0) pathFrom = decPath.get(kind);
        while (pathTried < LiveVideoRenderer.PATHS - 1) {
            pathTried++;
            int next = (pathFrom + pathTried) % LiveVideoRenderer.PATHS;
            if (next == LiveVideoRenderer.PATH_PLAIN && Build.VERSION.SDK_INT < 29) continue;
            if (next == LiveVideoRenderer.PATH_SOFT && kind == LiveVideoRenderer.KIND_UHD) continue; // 4K'ya yazılım çözücü yetişemez
            if (next == LiveVideoRenderer.PATH_SOFT && !softwareAvc()) {
                decoderNote("cihazda yazılım çözücü yok");
                continue;
            }
            decPath.set(kind, next);
            pathKept = false;
            decoderNote(why + " → çözücü yolu: " + PATH_NAMES[next]);
            final long pos = (lastLive || player.isCurrentMediaItemLive()) ? 0L : Math.max(0L, player.getCurrentPosition());
            final String url = curUrl;
            main.post(() -> { // bildirimin içinde oynatıcı bırakılmaz
                if (player != null && url.equals(curUrl)) startPlayback(curUrl, lastMime, pos, lastHeaders, lastBuffer, true, lastLive, false);
            });
            return true;
        }
        if (!pathKept) {
            decPath.set(kind, pathFrom);
            pathKept = true;
            decoderNote("çözücü yollarının hiçbiri çalışmadı");
        }
        return false;
    }

    // Video için yazılım çözücüleri donanım çözücülerinin önüne alır (sıralama kendi içinde korunur); ses ve diğer türler değişmez.
    // Yazılım çözücü yoksa ya da açılamazsa setEnableDecoderFallback sayesinde donanım çözücüye düşülür.
    private static final MediaCodecSelector SOFTWARE_FIRST = (mimeType, requiresSecureDecoder, requiresTunnelingDecoder) -> {
        List<MediaCodecInfo> all = MediaCodecSelector.DEFAULT.getDecoderInfos(mimeType, requiresSecureDecoder, requiresTunnelingDecoder);
        if (mimeType == null || !mimeType.startsWith("video/")) return all;
        List<MediaCodecInfo> sorted = new ArrayList<>(all.size());
        for (MediaCodecInfo i : all) if (i.softwareOnly) sorted.add(i);
        for (MediaCodecInfo i : all) if (!i.softwareOnly) sorted.add(i);
        return sorted;
    };

    // Donanım öncelikli kip: video çözücülerinde donanım kodlayıcılarını öne alır; yoksa Media3'ün fallback mekanizması diğerlerini deneyebilir.
    private static final MediaCodecSelector HARDWARE_FIRST = (mimeType, requiresSecureDecoder, requiresTunnelingDecoder) -> {
        List<MediaCodecInfo> all = MediaCodecSelector.DEFAULT.getDecoderInfos(mimeType, requiresSecureDecoder, requiresTunnelingDecoder);
        if (mimeType == null || !mimeType.startsWith("video/")) return all;
        List<MediaCodecInfo> sorted = new ArrayList<>(all.size());
        for (MediaCodecInfo i : all) if (!i.softwareOnly) sorted.add(i);
        for (MediaCodecInfo i : all) if (i.softwareOnly) sorted.add(i);
        return sorted;
    };

    // Otomatik uyumlu mod: yazılım çözücü yalnız H.264 / MPEG-2'de öne alınır. HEVC (UHD kanallar) yazılımda yetişemez, donanım çözücüde kalınır.
    private static final MediaCodecSelector SOFTWARE_FIRST_SD = (mimeType, requiresSecureDecoder, requiresTunnelingDecoder) ->
            ("video/avc".equals(mimeType) || "video/mpeg2".equals(mimeType)) ? SOFTWARE_FIRST.getDecoderInfos(mimeType, requiresSecureDecoder, requiresTunnelingDecoder)
                    : MediaCodecSelector.DEFAULT.getDecoderInfos(mimeType, requiresSecureDecoder, requiresTunnelingDecoder);

    // Çözücü seçimi bir sonraki oynatıcı kurulumunda geçerlidir; oynatıcı açıksa hemen yeniden kurulur (canlıda yayın yeniden açılır, filmde konum korunur).
    @PluginMethod
    public void setDecoder(final PluginCall call) {
        final String mode = cleanDecoder(call.getData().optString("mode", "auto"));
        final boolean changed = !mode.equals(decoderMode);
        decoderMode = mode;
        main.post(() -> {
            if (changed && player != null && !curUrl.isEmpty()) {
                long pos = (lastLive || player.isCurrentMediaItemLive()) ? 0L : Math.max(0L, player.getCurrentPosition());
                startPlayback(curUrl, lastMime, pos, lastHeaders, lastBuffer, true, lastLive, false);
            }
            call.resolve();
        });
    }

    private static String cleanNight(String v) {
        return "light".equals(v) || "medium".equals(v) || "strong".equals(v) ? v : "off";
    }

    // Gece modu: açık oynatıcıya anında uygulanır; işlemci takılı değilse oynatıcı yeniden kurulur (canlıda yayın yeniden açılır, filmde konum korunur).
    @PluginMethod
    public void setNightMode(final PluginCall call) {
        final String level = cleanNight(call.getData().optString("level", "off"));
        nightLevel = level;
        main.post(() -> {
            if (player != null) {
                if (nightProc != null) {
                    nightProc.setLevel(level);
                    player.seekTo(player.getCurrentPosition()); // sarma ses hattını boşaltır, yeni düzey okunur
                } else if (NightCompressor.isActive(level) && !curUrl.isEmpty()) {
                    long pos = (lastLive || player.isCurrentMediaItemLive()) ? 0L : Math.max(0L, player.getCurrentPosition());
                    startPlayback(curUrl, lastMime, pos, lastHeaders, lastBuffer, true, lastLive, false);
                }
            }
            call.resolve();
        });
    }

    // Diyalog vurgulama: açık oynatıcıya anında uygulanır; işlemci takılı değilse oynatıcı yeniden kurulur (canlıda yayın yeniden açılır, filmde konum korunur).
    @PluginMethod
    public void setDialogBoost(final PluginCall call) {
        final boolean on = call.getData().optBoolean("on", false);
        dialogOn = on;
        main.post(() -> {
            if (player != null) {
                if (dialogProc != null) {
                    dialogProc.setOn(on);
                    player.seekTo(player.getCurrentPosition()); // sarma ses hattını boşaltır, yeni durum okunur
                } else if (on && !curUrl.isEmpty()) {
                    long pos = (lastLive || player.isCurrentMediaItemLive()) ? 0L : Math.max(0L, player.getCurrentPosition());
                    startPlayback(curUrl, lastMime, pos, lastHeaders, lastBuffer, true, lastLive, false);
                }
            }
            call.resolve();
        });
    }

    // Oynatma hızı (0,25–3x): yalnız film/dizi için kullanılır; ses perdesi korunur.
    @PluginMethod
    public void setSpeed(final PluginCall call) {
        final float sp = (float) Math.max(0.25, Math.min(3.0, call.getData().optDouble("speed", 1.0)));
        speedReq = sp;
        main.post(() -> {
            if (player != null) player.setPlaybackSpeed(sp);
            call.resolve();
        });
    }

    @PluginMethod
    public void pause(final PluginCall call) {
        main.post(() -> {
            if (player != null) player.setPlayWhenReady(false);
            call.resolve();
        });
    }

    @PluginMethod
    public void resume(final PluginCall call) {
        main.post(() -> {
            if (player != null) {
                if (player.getPlaybackState() == Player.STATE_ENDED) player.seekTo(0);
                player.setPlayWhenReady(true);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void seekTo(final PluginCall call) {
        final long ms = call.getData().optLong("ms", 0L);
        main.post(() -> {
            if (player != null) player.seekTo(Math.max(0L, ms));
            call.resolve();
        });
    }

    // Android 11+: destekleyen ekranlarda kaynağın kare hızını yüzey üzerinden bildirir.
    private void applyAutoFrameRate() {
        if (Build.VERSION.SDK_INT < 30 || playerView == null) return;
        View surfaceView = playerView.getVideoSurfaceView();
        if (!(surfaceView instanceof SurfaceView)) return;
        Surface surface = ((SurfaceView) surfaceView).getHolder().getSurface();
        if (surface == null || !surface.isValid()) return;
        float fps = 0f;
        if (autoFrameRate && player != null && player.getVideoFormat() != null) {
            fps = videoFps > 0 ? (float) videoFps : player.getVideoFormat().frameRate;
            if (!(fps > 0f) || fps > 120f) fps = 0f;
        }
        surface.setFrameRate(fps, fps > 0f ? Surface.FRAME_RATE_COMPATIBILITY_FIXED_SOURCE : Surface.FRAME_RATE_COMPATIBILITY_DEFAULT);
    }

    @PluginMethod
    public void setAutoFrameRate(final PluginCall call) {
        autoFrameRate = call.getData().optBoolean("on", false);
        main.post(() -> {
            applyAutoFrameRate();
            call.resolve();
        });
    }

    @PluginMethod
    public void setResizeMode(final PluginCall call) {
        final String mode = call.getData().optString("mode", "fit");
        main.post(() -> {
            int m = AspectRatioFrameLayout.RESIZE_MODE_FIT;
            if ("fill".equals(mode)) m = AspectRatioFrameLayout.RESIZE_MODE_FILL;
            else if ("zoom".equals(mode)) m = AspectRatioFrameLayout.RESIZE_MODE_ZOOM;
            resizeModeWanted = m;
            if (playerView != null) playerView.setResizeMode(m);
            call.resolve();
        });
    }

    // Hata zincirinin sınıf adları ("ParserException ← UnrecognizedInputFormatException"): bozuk yayın / çözücü / ağ ayrımı için Yayın bilgisinde gösterilir.
    private static String causeOf(Throwable error) {
        StringBuilder sb = new StringBuilder();
        Throwable t = error == null ? null : error.getCause();
        for (int i = 0; t != null && i < 3; i++, t = t.getCause()) {
            if (sb.length() > 0) sb.append(" ← ");
            sb.append(t.getClass().getSimpleName());
        }
        return sb.toString();
    }

    // Sunucunun döndürdüğü HTTP durum kodu (hata zincirinde varsa); 0 = yok. Arayüz "403" ile "404" ayrımını gösterir.
    private static int httpStatusOf(Throwable error) {
        Throwable t = error;
        for (int i = 0; t != null && i < 6; i++, t = t.getCause()) {
            if (t instanceof androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException) {
                return ((androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException) t).responseCode;
            }
        }
        return 0;
    }

    // Uygulama zaten tam ekran (MainActivity: çubuklar gizli, çentiğin altına çizim); burada yalnız yön değişir:
    // oynatıcı yatayı kilitler, çıkınca yön serbest kalır.
    @PluginMethod
    public void setImmersive(final PluginCall call) {
        final boolean on = call.getData().optBoolean("on", false);
        final boolean landscape = call.getData().optBoolean("landscape", on);
        main.post(() -> {
            // TV modu oynatıcı kapatıldığında da yatay kalır; telefonda ise seçilen yön uygulanır.
            final boolean keepLandscape = (on && landscape) || tvMode;
            getActivity().setRequestedOrientation(keepLandscape
                    ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    : (on ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED));
            call.resolve();
        });
    }

    // TV modu: tüm uygulama yatay kilitli (oynatıcıdan çıkınca da döner değil). MainActivity Geri tuşunda okur.
    static volatile boolean tvMode = false;

    @PluginMethod
    public void setTvMode(final PluginCall call) {
        final boolean on = call.getData().optBoolean("on", false);
        tvMode = on;
        main.post(() -> {
            getActivity().setRequestedOrientation(on
                    ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            call.resolve();
        });
    }

    // Sayfadaki "Uygulamadan çıkılsın mı?" penceresinde Çık'a basıldı
    @PluginMethod
    public void leaveApp(final PluginCall call) {
        call.resolve();
        main.post(() -> {
            if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).leaveApp();
        });
    }

    // Kamera çentiği payı (CSS piksel). Sayfa bunu --na-* değişkenlerine yazar.
    private JSObject insetsObject(int[] px) {
        float d = getContext().getResources().getDisplayMetrics().density;
        JSObject o = new JSObject();
        o.put("l", px[0] / d);
        o.put("t", px[1] / d);
        o.put("r", px[2] / d);
        o.put("b", px[3] / d);
        return o;
    }

    // Android TV / kumandalı cihaz mı? (arayüz odak halkasını ve geniş kenar boşluklarını açar)
    @PluginMethod
    public void isTv(final PluginCall call) {
        JSObject o = new JSObject();
        o.put("tv", tvDevice(getContext()));
        call.resolve(o);
    }

    private static Boolean tvDeviceCache;

    // TV / kumandalı cihaz mı (TV modu ayarından bağımsız, cihazın kendisi): TV'de PiP yoktur.
    static boolean tvDevice(Context c) {
        if (tvDeviceCache == null) {
            UiModeManager um = (UiModeManager) c.getSystemService(Context.UI_MODE_SERVICE);
            PackageManager pm = c.getPackageManager();
            tvDeviceCache = (um != null && um.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION)
                    || pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
                    || !pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
        }
        return tvDeviceCache;
    }

    @PluginMethod
    public void getInsets(final PluginCall call) {
        call.resolve(insetsObject(SafeArea.get()));
    }

    // ------------------------------------------------------------------ çoklu ekran

    private static final class Slot {
        PlayerView view;
        ExoPlayer player;
        String decoder = ""; // görüntü çözücünün adı (donanım mı yazılım mı anlaşılsın diye teşhis bilgisi)
    }

    private final Map<Integer, Slot> slots = new HashMap<>();

    @PluginMethod
    public void multiPlay(final PluginCall call) {
        final int id = call.getData().optInt("slot", 0);
        final String url = call.getData().optString("url", "");
        if (url.isEmpty()) {
            call.reject("url gerekli");
            return;
        }
        final String mime = call.getData().optString("mime", "auto");
        final boolean muted = call.getData().optBoolean("muted", true);
        final boolean fill = call.getData().optBoolean("fill", true);
        final JSObject headers = call.getObject("headers");
        final double[] r = rectOf(call);
        main.post(() -> {
            try {
                activePerformance = resolvePerformanceProfile(performanceMode);
                if (!slots.containsKey(id) && slots.size() >= maxMultiScreens()) {
                    call.reject("Bu cihazın " + activePerformance + " performans profili en fazla " + maxMultiScreens() + " eşzamanlı ekranı destekliyor. Daha fazla ekran için performans profilini yükseltebilirsiniz.");
                    return;
                }
                startSlot(id, url, mime, headers, r, muted, fill);
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    private static double[] rectOf(PluginCall call) {
        double w = call.getData().optDouble("w", 0);
        double h = call.getData().optDouble("h", 0);
        return (w > 0 && h > 0) ? new double[] {call.getData().optDouble("x", 0), call.getData().optDouble("y", 0), w, h} : null;
    }

    // Anlık kullanılabilir belleği ölç; üreticinin RAM sınıfı tek başına yeterli değildir.
    private long availableRamMb() {
        try {
            ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
            if (am == null) return -1L;
            ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(info);
            return info.availMem / (1024L * 1024L);
        } catch (Exception ignored) {
            return -1L;
        }
    }

    // Çoklu ekran sınırı: profilin yanı sıra anlık bellek baskısına göre de düşürülür.
    private int maxMultiScreens() {
        int profileLimit = "low".equals(activePerformance) ? 2 : "balanced".equals(activePerformance) ? 4 : 9;
        long available = availableRamMb();
        if (available < 0) return profileLimit;
        if (available < 350) return 1;
        if (available < 550) return Math.min(profileLimit, 2);
        if (available < 850) return Math.min(profileLimit, 3);
        if (available < 1200) return Math.min(profileLimit, 4);
        return profileLimit;
    }

    private void startSlot(final int id, String url, String mime, JSObject headers, double[] r, boolean muted, boolean fill) {
        stopSlot(id);
        // Tek oynatıcı ile çoklu ekran birlikte çalışmaz: tam ekran/önizleme oynatıcısı durdurulur.
        StreamRecorder.stop(null);
        releasePlayer();
        if (playerView != null) playerView.setVisibility(View.GONE);
        Activity a = getActivity();
        ViewGroup parent = (ViewGroup) getBridge().getWebView().getParent();
        final Slot s = new Slot();
        s.view = (PlayerView) LayoutInflater.from(a).inflate(R.layout.iptv_player_view, parent, false);
        s.view.setVisibility(View.VISIBLE);
        s.view.setResizeMode(fill ? AspectRatioFrameLayout.RESIZE_MODE_ZOOM : AspectRatioFrameLayout.RESIZE_MODE_FIT); // doldur: şerit kalmaz, taşan kenarlar kırpılır
        parent.addView(s.view, 0); // WebView'in altında
        getBridge().getWebView().setBackgroundColor(Color.TRANSPARENT);
        placeView(s.view, r);
        String slotBuffer = "low".equals(activePerformance) ? "fast" : "balanced".equals(activePerformance) ? "normal" : "high";
        s.player = buildExo(headers, false, loadControlFor(slotBuffer, true), false, false, false);
        applyVideoLimits(s.player, true);
        s.player.setVolume(muted ? 0f : 1f);
        s.player.setWakeMode(C.WAKE_MODE_NETWORK);
        // Çoklu video yüzeylerinde hazırlık sırasında son kareyi koru ve boşta kalan shutter'ı saydam tut.
        s.view.setKeepContentOnPlayerReset(true);
        s.view.setShutterBackgroundColor(Color.TRANSPARENT);
        // Kutu küçüktür: uyarlanır (HLS) yayınlarda kutuya yetecek çözünürlük seçilir, kod çözücüler gereksiz yüklenmez.
        if (r != null) {
            float dens = getContext().getResources().getDisplayMetrics().density;
            s.player.setTrackSelectionParameters(s.player.getTrackSelectionParameters().buildUpon()
                    .setViewportSize(Math.max(1, Math.round((float) (r[2] * dens))), Math.max(1, Math.round((float) (r[3] * dens))), true)
                    .build());
        }
        s.player.addAnalyticsListener(new AnalyticsListener() {
            @Override
            public void onVideoDecoderInitialized(AnalyticsListener.EventTime eventTime, String decoderName, long initializedTimestampMs, long initializationDurationMs) {
                s.decoder = decoderName == null ? "" : decoderName;
            }
        });
        s.player.addListener(new Player.Listener() {
            @Override
            public void onPlaybackStateChanged(int state) {
                emitSlot(id, s.player);
            }

            @Override
            public void onIsPlayingChanged(boolean isPlaying) {
                emitSlot(id, s.player);
            }

            // Görüntü karesi çizildi: sayfadaki kutu bekçisi "ses var görüntü yok" durumunu buna bakarak ayırt eder.
            @Override
            public void onRenderedFirstFrame() {
                JSObject o = new JSObject();
                o.put("slot", id);
                o.put("state", "frame");
                o.put("info", videoInfo(s));
                notifyListeners("multi", o);
            }

            // Yayında görüntü izi var mı, bu cihaz çözebiliyor mu?
            @Override
            public void onTracksChanged(Tracks tracks) {
                boolean has = false;
                boolean supported = false;
                for (int g = 0; g < tracks.getGroups().size(); g++) {
                    Tracks.Group group = tracks.getGroups().get(g);
                    if (group.getType() != C.TRACK_TYPE_VIDEO) continue;
                    has = true;
                    for (int t = 0; t < group.length; t++) if (group.isTrackSupported(t)) supported = true;
                }
                if (!has) return; // yalnız ses (radyo) ya da izler henüz bilinmiyor
                JSObject o = new JSObject();
                o.put("slot", id);
                o.put("state", "video");
                o.put("has", true);
                o.put("supported", supported);
                o.put("info", videoInfo(s));
                notifyListeners("multi", o);
            }

            @Override
            public void onPlayerError(PlaybackException error) {
                JSObject o = new JSObject();
                o.put("slot", id);
                o.put("state", "error");
                o.put("message", error.getErrorCodeName());
                int http = httpStatusOf(error);
                if (http > 0) o.put("http", http);
                notifyListeners("multi", o);
            }
        });
        s.view.setPlayer(s.player);
        s.player.setMediaItem(mediaItemOf(url, mime));
        s.player.setPlayWhenReady(true);
        s.player.prepare();
        slots.put(id, s);
        a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // "hevc 1920x1080 50fps · c2.qti.hevc.decoder": hata iletisinde ve teşhiste kullanılır.
    private static String videoInfo(Slot s) {
        StringBuilder b = new StringBuilder();
        Format f = s.player == null ? null : s.player.getVideoFormat();
        if (f != null) {
            if (f.sampleMimeType != null) b.append(f.sampleMimeType.startsWith("video/") ? f.sampleMimeType.substring(6) : f.sampleMimeType);
            if (f.width > 0 && f.height > 0) b.append(b.length() > 0 ? " " : "").append(f.width).append("x").append(f.height);
            if (f.frameRate > 0) b.append(" ").append(Math.round(f.frameRate)).append("fps");
        }
        if (!s.decoder.isEmpty()) b.append(b.length() > 0 ? " · " : "").append(s.decoder);
        return b.toString();
    }

    private void emitSlot(int id, ExoPlayer p) {
        int st = p.getPlaybackState();
        String name;
        if (st == Player.STATE_IDLE) name = "idle";
        else if (st == Player.STATE_BUFFERING) name = "buffering";
        else if (st == Player.STATE_ENDED) name = "ended";
        else name = p.isPlaying() ? "playing" : "buffering";
        JSObject o = new JSObject();
        o.put("slot", id);
        o.put("state", name);
        notifyListeners("multi", o);
    }

    private void stopSlot(int id) {
        Slot s = slots.remove(id);
        if (s == null) return;
        s.view.setPlayer(null);
        s.player.release();
        ((ViewGroup) s.view.getParent()).removeView(s.view);
    }

    private void stopAllSlots() {
        for (Integer id : new java.util.ArrayList<>(slots.keySet())) stopSlot(id);
        if (player == null) getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // Tüm kutularda görüntüyü doldur (kırp) / sığdır (şeritli) olarak değiştirir.
    @PluginMethod
    public void multiFit(final PluginCall call) {
        final boolean fill = call.getData().optBoolean("fill", true);
        main.post(() -> {
            for (Slot s : slots.values()) {
                if (s.view != null) s.view.setResizeMode(fill ? AspectRatioFrameLayout.RESIZE_MODE_ZOOM : AspectRatioFrameLayout.RESIZE_MODE_FIT);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void multiRect(final PluginCall call) {
        final int id = call.getData().optInt("slot", 0);
        final double[] r = rectOf(call);
        main.post(() -> {
            Slot s = slots.get(id);
            if (s != null && r != null) placeView(s.view, r);
            call.resolve();
        });
    }

    @PluginMethod
    public void multiMute(final PluginCall call) {
        final int id = call.getData().optInt("slot", 0);
        final boolean muted = call.getData().optBoolean("muted", true);
        main.post(() -> {
            Slot s = slots.get(id);
            if (s != null) s.player.setVolume(muted ? 0f : 1f);
            call.resolve();
        });
    }

    @PluginMethod
    public void multiStop(final PluginCall call) {
        final int id = call.getData().optInt("slot", 0);
        main.post(() -> {
            stopSlot(id);
            if (slots.isEmpty() && player == null) getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    @PluginMethod
    public void multiStopAll(final PluginCall call) {
        main.post(() -> {
            stopAllSlots();
            call.resolve();
        });
    }

    // ------------------------------------------------------------------ ses / altyazı

    // Oynatıcıdaki "Yayın bilgisi": tampon süresi, görüntü/ses biçimi, bit hızı, tahmini bağlantı hızı, düşen kare.
    @PluginMethod
    public void getStats(final PluginCall call) {
        main.post(() -> {
            JSObject o = new JSObject();
            try {
                if (player != null) {
                    o.put("bufferMs", Math.max(0L, player.getTotalBufferedDuration()));
                    Format v = player.getVideoFormat();
                    if (v != null) {
                        if (v.width > 0 && v.height > 0) {
                            o.put("width", v.width);
                            o.put("height", v.height);
                        }
                        double rate = videoFps > 0 ? videoFps : v.frameRate; // canlıda biçim bilgisinde yazmaz, ölçülür
                        if (rate > 0) o.put("fps", Math.round(rate * 10) / 10.0);
                        if (LiveVideoRenderer.isInterlaced(v)) o.put("interlaced", true);
                        if (v.bitrate > 0) o.put("videoBps", v.bitrate);
                        if (v.sampleMimeType != null) o.put("videoMime", v.sampleMimeType);
                        if (v.codecs != null) o.put("videoCodec", v.codecs);
                    }
                    Format a = player.getAudioFormat();
                    if (a != null) {
                        if (a.bitrate > 0) o.put("audioBps", a.bitrate);
                        if (a.sampleMimeType != null) o.put("audioMime", a.sampleMimeType);
                        if (a.codecs != null) o.put("audioCodec", a.codecs);
                        if (a.sampleRate > 0) o.put("audioRate", a.sampleRate);
                        if (a.channelCount > 0) o.put("audioChannels", a.channelCount);
                    }
                    if (!audioDecoder.isEmpty()) o.put("audioDecoder", audioDecoder);
                    o.put("audioUnderruns", audioUnderruns);
                    o.put("audioGapMs", audioGapMs);
                    DecoderCounters dc = player.getVideoDecoderCounters();
                    if (dc != null) {
                        dc.ensureUpdated();
                        o.put("dropped", dc.droppedBufferCount);
                        o.put("rendered", dc.renderedOutputBufferCount);
                    }
                    LiveVideoRenderer lv = videoRenderer;
                    if (lv != null) {
                        o.put("flow", lv.flow());
                        if (LiveVideoRenderer.isAmlogic(videoDecoder) && decPath.get(lv.kind()) != 0) o.put("path", PATH_NAMES[decPath.get(lv.kind())]);
                    }
                    if (playerView != null) o.put("layer", viewDirect ? "direct" : "ui");
                    o.put("compat", compat);
                    if (!videoDecoder.isEmpty()) o.put("decoder", videoDecoder);
                    long bw = DefaultBandwidthMeter.getSingletonInstance(getContext()).getBitrateEstimate();
                    if (bw > 0) o.put("bandwidthBps", bw);
                }
            } catch (Exception ignored) {
                // ölçüm alınamadıysa eldeki alanlarla dönülür
            }
            call.resolve(o);
        });
    }

    @PluginMethod
    public void getTracks(final PluginCall call) {
        main.post(() -> {
            JSObject out = new JSObject();
            JSArray audio = new JSArray();
            JSArray text = new JSArray();
            // KÖK NEDEN DÜZELTMESİ: Desteklenmeyen (cihazda çözücüsü olmayan) ses izleri eskiden listeden tamamen siliniyordu.
            // Projeksiyon/TV cihazlarında AC3/E-AC3/DTS çözücüsü sık yoktur: tek ses izi bu biçimdeyse liste boş kalır,
            // "Ses dili" düğmesi gizlenir ve kullanıcı neden ses olmadığını göremezdi. Artık ayrı "audioBad" listesinde bildirilir;
            // "audio" yalnız çalınabilir izleri taşır (dil tercihi ve telefon kumandası bozulmasın).
            JSArray audioBad = new JSArray();
            boolean textOn = false;
            if (player != null) {
                Tracks tracks = player.getCurrentTracks();
                for (int g = 0; g < tracks.getGroups().size(); g++) {
                    Tracks.Group group = tracks.getGroups().get(g);
                    int type = group.getType();
                    if (type != C.TRACK_TYPE_AUDIO && type != C.TRACK_TYPE_TEXT) continue;
                    for (int t = 0; t < group.length; t++) {
                        Format f = group.getTrackFormat(t);
                        if (!group.isTrackSupported(t)) {
                            if (type == C.TRACK_TYPE_AUDIO) {
                                JSObject bad = new JSObject();
                                bad.put("id", g + ":" + t);
                                bad.put("label", trackLabel(f, "Ses", t + 1));
                                bad.put("codec", f.sampleMimeType == null ? "" : f.sampleMimeType);
                                audioBad.put(bad);
                            }
                            continue;
                        }
                        JSObject o = new JSObject();
                        o.put("id", g + ":" + t);
                        o.put("label", trackLabel(f, type == C.TRACK_TYPE_AUDIO ? "Ses" : "Altyazı", t + 1));
                        o.put("lang", f.language == null ? "" : f.language);
                        o.put("selected", group.isTrackSelected(t));
                        o.put("forced", (f.selectionFlags & C.SELECTION_FLAG_FORCED) != 0); // zorunlu (forced) altyazı: yalnız yabancı konuşmaları çevirir
                        if (type == C.TRACK_TYPE_AUDIO) audio.put(o);
                        else {
                            text.put(o);
                            if (group.isTrackSelected(t)) textOn = true;
                        }
                    }
                }
            }
            out.put("audio", audio);
            out.put("audioBad", audioBad);
            out.put("text", text);
            out.put("textOn", textOn);
            call.resolve(out);
        });
    }

    private static String trackLabel(Format f, String fallback, int n) {
        StringBuilder sb = new StringBuilder();
        if (f.label != null && !f.label.isEmpty()) sb.append(f.label);
        else if (f.language != null && !f.language.isEmpty() && !"und".equals(f.language)) {
            sb.append(java.util.Locale.forLanguageTag(f.language).getDisplayLanguage(java.util.Locale.forLanguageTag("tr")));
        } else sb.append(fallback).append(' ').append(n);
        if (f.channelCount > 2) sb.append(" ").append(f.channelCount > 6 ? "5.1" : f.channelCount + "ch");
        return sb.toString();
    }

    // type: "audio" | "text"; id: "grup:iz" ya da boş (altyazıyı kapat)
    @PluginMethod
    public void selectTrack(final PluginCall call) {
        final String type = call.getData().optString("type", "audio");
        final String id = call.getData().optString("id", "");
        main.post(() -> {
            if (player == null) {
                call.resolve();
                return;
            }
            int trackType = "text".equals(type) ? C.TRACK_TYPE_TEXT : C.TRACK_TYPE_AUDIO;
            TrackSelectionParameters.Builder b = player.getTrackSelectionParameters().buildUpon();
            if (id.isEmpty()) {
                b.setTrackTypeDisabled(trackType, true);
            } else {
                String[] p = id.split(":");
                try {
                    Tracks.Group group = player.getCurrentTracks().getGroups().get(Integer.parseInt(p[0]));
                    b.setTrackTypeDisabled(trackType, false);
                    b.setOverrideForType(new TrackSelectionOverride(group.getMediaTrackGroup(), Integer.parseInt(p[1])));
                } catch (Exception e) {
                    call.reject("Geçersiz iz");
                    return;
                }
            }
            player.setTrackSelectionParameters(b.build());
            call.resolve();
        });
    }

    // ------------------------------------------------------------------ parlaklık ve ses

    // Geçerli parlaklık (0..1; sistem varsayılanındaysa sistem ayarı) ve medya sesi (0..1)
    @PluginMethod
    public void getLevels(final PluginCall call) {
        main.post(() -> {
            float b = getActivity().getWindow().getAttributes().screenBrightness;
            if (b < 0) {
                try {
                    b = Settings.System.getInt(getContext().getContentResolver(), Settings.System.SCREEN_BRIGHTNESS) / 255f;
                } catch (Exception e) {
                    b = 0.5f;
                }
            }
            double vol = 0.5;
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                if (max > 0) vol = am.getStreamVolume(AudioManager.STREAM_MUSIC) / (double) max;
            }
            JSObject o = new JSObject();
            o.put("brightness", b);
            o.put("volume", vol);
            call.resolve(o);
        });
    }

    // value: 0..1; negatif → sistem varsayılan parlaklığına dön
    @PluginMethod
    public void setBrightness(final PluginCall call) {
        final double v = call.getData().optDouble("value", -1);
        main.post(() -> {
            WindowManager.LayoutParams lp = getActivity().getWindow().getAttributes();
            lp.screenBrightness = v < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : (float) Math.max(0.02, Math.min(1.0, v));
            getActivity().getWindow().setAttributes(lp);
            call.resolve();
        });
    }

    // value: 0..1 (medya sesi)
    @PluginMethod
    public void setVolume(final PluginCall call) {
        final double v = Math.max(0, Math.min(1, call.getData().optDouble("value", 0.5)));
        main.post(() -> {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                am.setStreamVolume(AudioManager.STREAM_MUSIC, (int) Math.round(v * max), 0);
            }
            call.resolve();
        });
    }

    // ------------------------------------------------------------------ kayıt

    private File recDir() {
        return StreamRecorder.dirOf(getContext());
    }

    private static String safeName(String name) {
        return StreamRecorder.safeName(name);
    }

    private JSObject recState() {
        JSObject o = new JSObject();
        long[] snap = StreamRecorder.snapshot();
        File f = StreamRecorder.currentFile();
        o.put("active", snap != null);
        if (snap != null) {
            o.put("startedAt", snap[0]);
            o.put("bytes", snap[1]);
            o.put("elapsedMs", Math.max(0, System.currentTimeMillis() - snap[0]));
        }
        if (f != null) o.put("id", f.getName());
        return o;
    }

    private JSObject recInfo(StreamRecorder.Info info, String reason) {
        JSObject o = new JSObject();
        o.put("active", false);
        o.put("id", info.file.getName());
        o.put("url", Uri.fromFile(info.file).toString());
        o.put("name", info.name);
        o.put("startedAt", info.startedAt);
        o.put("durationMs", info.durationMs);
        o.put("bytes", info.bytes);
        if (info.empty) { // hiç medya verisi yazılamadı: dosya silindi
            o.put("empty", true);
            if (info.detail != null) o.put("detail", info.detail);
        }
        if (reason != null) o.put("reason", reason);
        return o;
    }

    private final StreamRecorder.Listener recListener = (info, reason) -> {
        final JSObject o = recInfo(info, reason);
        main.post(() -> notifyListeners("recording", o));
    };

    @PluginMethod
    public void recordStart(final PluginCall call) {
        final String name = call.getData().optString("name", "Kanal");
        final long maxMs = call.getData().optLong("maxMs", 0L);
        main.post(() -> {
            try {
                if (player == null || !curUrl.startsWith("http")) {
                    call.reject("Önce bir canlı yayın açın");
                    return;
                }
                if (StreamRecorder.active()) {
                    call.reject("Zaten kayıt yapılıyor");
                    return;
                }
                File dir = recDir();
                if (dir.getUsableSpace() < StreamRecorder.MIN_FREE_BYTES) {
                    call.reject("Yetersiz depolama alanı (en az 300 MB boş yer gerekir)");
                    return;
                }
                // Yayının biçimi kayıttan önce denetlenir: kaydedilemeyecekse baştan söylenir, boş dosya oluşmaz.
                StreamSniff.Verdict verdict = StreamSniff.verdict();
                if (verdict.error != null) {
                    call.reject(verdict.error);
                    return;
                }
                String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new Date());
                File f = new File(dir, stamp + "_" + safeName(name) + (verdict.init != null ? ".mp4" : ".ts"));
                StreamRecorder.start(f, name, maxMs, recListener, verdict.init);
                final long startedAt = StreamRecorder.snapshot()[0];
                // Biçimi henüz bilinmeyen (ilk parça okunmamış) yayında 40 sn içinde hiç veri yazılamazsa kayıt boş sayılıp bitirilir.
                main.postDelayed(() -> {
                    long[] snap = StreamRecorder.snapshot();
                    if (snap != null && snap[0] == startedAt && StreamRecorder.mediaBytes() == 0) StreamRecorder.stop("nodata");
                }, 40000);
                JSObject st = recState();
                call.resolve(st);
                notifyListeners("recording", st);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void recordStop(final PluginCall call) {
        main.post(() -> {
            StreamRecorder.Info info = StreamRecorder.stop(null);
            if (info == null) {
                JSObject o = new JSObject();
                o.put("active", false);
                call.resolve(o);
            } else {
                call.resolve(recInfo(info, null));
            }
        });
    }

    // Kayıt klasörü: {items: [{id, url, name, startedAt, durationMs, size, active}], freeBytes, usedBytes}
    @PluginMethod
    public void recordList(final PluginCall call) {
        io.execute(() -> {
            try {
                File dir = recDir();
                File[] files = dir.listFiles((d, n) -> n.endsWith(".ts") || n.endsWith(".mp4"));
                if (files == null) files = new File[0];
                Arrays.sort(files, (a, b) -> Long.compare(b.lastModified(), a.lastModified())); // en yeni başta
                File live = StreamRecorder.currentFile();
                JSArray items = new JSArray();
                long used = 0;
                for (File f : files) {
                    used += f.length();
                    JSObject o = new JSObject();
                    o.put("id", f.getName());
                    o.put("url", Uri.fromFile(f).toString());
                    o.put("size", f.length());
                    o.put("active", live != null && live.equals(f));
                    readMeta(f, o);
                    items.put(o);
                }
                JSObject res = new JSObject();
                res.put("items", items);
                res.put("freeBytes", dir.getUsableSpace());
                res.put("usedBytes", used);
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    // Yan dosyadan ad/başlangıç/süre; yoksa dosya adından ve değişiklik tarihinden türetilir.
    private static void readMeta(File ts, JSObject o) {
        String name = null;
        long startedAt = 0;
        long dur = -1;
        try (java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader(StreamRecorder.metaOf(ts)))) {
            name = r.readLine();
            startedAt = Long.parseLong(String.valueOf(r.readLine()).trim());
            dur = Long.parseLong(String.valueOf(r.readLine()).trim());
        } catch (Exception ignored) {
            // yan dosya yok ya da bozuk: aşağıdaki varsayılanlar kullanılır
        }
        if (name == null || name.isEmpty()) {
            String n = ts.getName();
            int u = n.indexOf('_');
            name = (u >= 0 ? n.substring(u + 1) : n).replaceAll("\\.(ts|mp4)$", "").replace('-', ' ');
        }
        if (startedAt <= 0) startedAt = ts.lastModified();
        o.put("name", name);
        o.put("startedAt", startedAt);
        o.put("durationMs", dur);
    }

    @PluginMethod
    public void recordDelete(final PluginCall call) {
        final String id = call.getData().optString("id", "");
        io.execute(() -> {
            try {
                if (id.isEmpty() || !id.equals(new File(id).getName()) || !(id.endsWith(".ts") || id.endsWith(".mp4"))) {
                    call.reject("Geçersiz kayıt");
                    return;
                }
                File f = new File(recDir(), id);
                File live = StreamRecorder.currentFile();
                if (live != null && live.equals(f)) {
                    call.reject("Kayıt sürerken silinemez");
                    return;
                }
                //noinspection ResultOfMethodCallIgnored
                f.delete();
                //noinspection ResultOfMethodCallIgnored
                StreamRecorder.metaOf(f).delete();
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    // ------------------------------------------------------------------ çevrimdışı indirmeler

    // Yeni indirme: {id, url, headers, name, ext, meta, wifiOnly} → işin durumu. Sıraya girer, hizmet arka planda indirir.
    @PluginMethod
    public void dlStart(final PluginCall call) {
        final JSObject data = call.getData();
        io.execute(() -> {
            try {
                call.resolve(new JSObject(Downloads.add(getContext(), data).toString()));
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    // {items: [iş durumları], freeBytes, usedBytes}
    @PluginMethod
    public void dlList(final PluginCall call) {
        io.execute(() -> {
            try {
                JSArray items = new JSArray();
                for (JSONObject o : Downloads.list(getContext())) items.put(o);
                File dir = Downloads.dirOf(getContext());
                JSObject res = new JSObject();
                res.put("items", items);
                res.put("freeBytes", dir.getUsableSpace());
                res.put("usedBytes", Downloads.usedBytes(getContext()));
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void dlPause(final PluginCall call) {
        final String id = call.getData().optString("id", "");
        io.execute(() -> {
            Downloads.pause(getContext(), id);
            call.resolve();
        });
    }

    @PluginMethod
    public void dlPauseAll(final PluginCall call) {
        io.execute(() -> {
            Downloads.pauseAll(getContext());
            call.resolve();
        });
    }

    @PluginMethod
    public void dlResume(final PluginCall call) {
        final String id = call.getData().optString("id", "");
        io.execute(() -> {
            Downloads.resume(getContext(), id);
            call.resolve();
        });
    }

    // Uygulama açılışı: yarım kalanları sürdürür; {paused:true} → kullanıcının durdurduklarını da başlatır.
    @PluginMethod
    public void dlResumeAll(final PluginCall call) {
        final boolean paused = call.getData().optBoolean("paused", false);
        io.execute(() -> {
            Downloads.resumeAll(getContext(), paused);
            call.resolve();
        });
    }

    @PluginMethod
    public void dlRemove(final PluginCall call) {
        final String id = call.getData().optString("id", "");
        io.execute(() -> {
            Downloads.remove(getContext(), id);
            call.resolve();
        });
    }

    // ------------------------------------------------------------------ olaylar

    // Görüntü donma bekçisi (saniyede bir): oynuyor görünürken (hazır + oynatılıyor) çizilen kare sayısı ilerlemiyorsa çözücü takılmıştır —
    // ses sürerken görüntü donar ya da hiç gelmez. Bu durum Media3'te hata sayılmaz, bu yüzden JS tarafı da fark edemezdi: "VIDEO_FROZEN" hatası
    // bildirilir (JS aynı yayına yeniden bağlanır, ardından yedek adrese geçer) ve bu yayın için uyumlu mod açılır.
    private void watchVideo() {
        final ExoPlayer p = player;
        if (p == null || playerView == null) return;
        Format vf = p.getVideoFormat();
        boolean slowByDesign = vf != null && vf.frameRate > 0 && vf.frameRate < 2f; // sabit resimli radyo gibi yayınlar
        if (!p.isPlaying() || vf == null || slowByDesign || pipMode || playerView.getWindowVisibility() != View.VISIBLE || !playerView.isShown()) {
            vwAt = -1;
            return;
        }
        DecoderCounters dc = p.getVideoDecoderCounters();
        if (dc == null) return;
        dc.ensureUpdated();
        long r = dc.renderedOutputBufferCount;
        long t = SystemClock.elapsedRealtime();
        final LiveVideoRenderer lv = videoRenderer;
        if (vwAt < 0 || r != vwRendered) {
            vwAt = t;
            vwRendered = r;
            if (!pathKept && lv != null && r >= GOOD_FRAMES) keepPath(lv.kind());
            return;
        }
        final boolean aml = lv != null && r < STUCK_FRAMES && LiveVideoRenderer.isAmlogic(videoDecoder);
        if (t - vwAt < (r == 0 ? (aml ? AML_FIRST_MS : VIDEO_FIRST_MS) : aml ? AML_STUCK_MS : VIDEO_FREEZE_MS)) return;
        vwAt = -1;
        final String flow = lv == null ? "" : lv.flow();
        if ((aml || !pathKept) && nextPath("çözücü " + r + " karede durdu (" + flow + ")")) return;
        compat = true;
        JSObject o = new JSObject();
        o.put("message", "VIDEO_FROZEN");
        o.put("code", -2);
        o.put("rendered", r);
        o.put("frozen", true); // JS yeniden bağlanma yöneticisi uyumlu mod/alternatif adres sırasını uygulasın
        if (!flow.isEmpty()) o.put("flow", flow);
        if (!videoDecoder.isEmpty()) o.put("decoder", videoDecoder);
        notifyListeners("error", o);
    }

    // Web katmanı ekran yönünü videoya göre seçebilsin (dönüş açısı uygulanmamışsa en-boy yer değiştirir).
    // ExoPlayer aynı boyutu ikinci kez bildirmez (aynı videoyu yeniden açınca olay gelmez): durum değişince de gönderilir, web katmanı tekrarı yok sayar.
    private void emitVideoSize() {
        if (player == null) return;
        VideoSize size = player.getVideoSize();
        if (size.width <= 0 || size.height <= 0) return;
        boolean swap = size.unappliedRotationDegrees % 180 != 0;
        JSObject vs = new JSObject();
        vs.put("width", swap ? size.height : size.width);
        vs.put("height", swap ? size.width : size.height);
        notifyListeners("videoSize", vs);
    }

    private void emitState() {
        if (player == null) return;
        int s = player.getPlaybackState();
        String name;
        if (s == Player.STATE_IDLE) name = "idle";
        else if (s == Player.STATE_BUFFERING) name = "buffering";
        else if (s == Player.STATE_ENDED) name = "ended";
        else name = player.isPlaying() ? "playing" : (player.getPlayWhenReady() ? "buffering" : "paused");
        castState = name;
        castLive = player.isCurrentMediaItemLive();
        JSObject o = new JSObject();
        o.put("state", name);
        o.put("playing", player.isPlaying());
        o.put("live", player.isCurrentMediaItemLive());
        notifyListeners("state", o);
        if (name.equals("playing") || name.equals("paused")) emitVideoSize();
        syncSession();
        updatePipParams();
    }

    private void emitTime() {
        if (player == null) return;
        JSObject o = new JSObject();
        long dur = player.getDuration();
        castPos = player.getCurrentPosition();
        castDur = dur == C.TIME_UNSET ? -1L : dur;
        o.put("pos", player.getCurrentPosition());
        o.put("dur", dur == C.TIME_UNSET ? -1L : dur);
        o.put("buffered", player.getBufferedPosition());
        notifyListeners("time", o);
    }

    // ------------------------------------------------------------------ indirme

    @PluginMethod
    public void download(final PluginCall call) {
        final String url = call.getData().optString("url", "");
        final JSObject headers = call.getObject("headers");
        if (url.isEmpty()) {
            call.reject("url gerekli");
            return;
        }
        if (Boolean.TRUE.equals(call.getBoolean("fast", false))) {
            apiIo.execute(() -> fastDownload(call, url, headers));
            return;
        }
        io.execute(() -> {
            File out = null;
            HttpURLConnection conn = null;
            try {
                out = File.createTempFile(TMP_PREFIX, ".tmp", getContext().getCacheDir());
                conn = connect(url, headers);
                copy(conn.getInputStream(), out);
                JSObject r = new JSObject();
                r.put("path", out.getAbsolutePath());
                r.put("size", out.length());
                call.resolve(r);
            } catch (Exception e) {
                if (out != null) {
                    //noinspection ResultOfMethodCallIgnored
                    out.delete();
                }
                String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
                call.reject(msg);
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    // Küçük istek: paylaşılan bağlantı (Http). Yanıt INLINE_MAX'tan küçük metinse doğrudan { text } olarak döner (geçici dosya yazma, WebView'den okuma
    // ve silme turu atlanır); büyükse ya da sıkıştırılmış dosyaysa eskisi gibi { path }.
    private void fastDownload(PluginCall call, String url, JSObject headers) {
        File out = null;
        HttpURLConnection old = null;
        try {
            Map<String, String> h = new HashMap<>();
            h.put("User-Agent", UA);
            if (headers != null) {
                Iterator<String> keys = headers.keys();
                while (keys.hasNext()) {
                    String k = keys.next();
                    if ("User-Agent".equalsIgnoreCase(k)) h.put("User-Agent", headers.optString(k, UA));
                    else h.put(k, headers.optString(k, ""));
                }
            }
            okhttp3.Response res = null;
            try {
                res = Http.get(url, h);
            } catch (Exception e) {
                if (!Http.tryLegacy(e)) throw e;
                old = connect(url, headers);
            }
            try {
                if (res != null && !res.isSuccessful()) throw new IOException("HTTP " + res.code());
                InputStream in = res != null ? res.body().byteStream() : old.getInputStream();
                byte[] head = new byte[INLINE_MAX];
                int n = 0;
                int r;
                while (n < head.length && (r = in.read(head, n, head.length - n)) > 0) n += r;
                JSObject o = new JSObject();
                boolean gz = n > 1 && (head[0] & 0xff) == 0x1f && (head[1] & 0xff) == 0x8b;
                if (n < head.length && !gz) {
                    o.put("text", new String(head, 0, n, java.nio.charset.StandardCharsets.UTF_8));
                    o.put("size", n);
                    call.resolve(o);
                    return;
                }
                out = File.createTempFile(TMP_PREFIX, ".tmp", getContext().getCacheDir());
                copy(new java.io.SequenceInputStream(new java.io.ByteArrayInputStream(head, 0, n), in), out);
                o.put("path", out.getAbsolutePath());
                o.put("size", out.length());
                call.resolve(o);
            } finally {
                if (res != null) res.close();
            }
        } catch (Exception e) {
            if (out != null) {
                //noinspection ResultOfMethodCallIgnored
                out.delete();
            }
            call.reject(e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
        } finally {
            if (old != null) old.disconnect();
        }
    }

    // Yönlendirmeleri (farklı sunucuya geçenler dahil) izleyip başarılı yanıtın bağlantısını döndürür.
    private HttpURLConnection connect(String url, JSObject headers) throws IOException {
        String cur = url;
        for (int hop = 0; hop < 8; hop++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(cur).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(20000);
            conn.setReadTimeout(40000);
            conn.setRequestProperty("User-Agent", UA);
            if (headers != null) {
                Iterator<String> keys = headers.keys();
                while (keys.hasNext()) {
                    String k = keys.next();
                    String v = headers.optString(k, "");
                    if (!v.isEmpty()) conn.setRequestProperty(k, v);
                }
            }
            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) throw new IOException("Yönlendirme adresi yok");
                cur = new URL(new URL(cur), loc).toString();
                continue;
            }
            if (code < 200 || code >= 300) {
                conn.disconnect();
                throw new IOException("HTTP " + code);
            }
            return conn;
        }
        throw new IOException("Çok fazla yönlendirme");
    }

    // ------------------------------------------------------------------ yayın sağlık testi

    // Adrese kısa bir GET atar (WebView dışından: CORS ve karışık içerik engeli yoktur), ilk baytları okuyup bağlantıyı kapatır.
    // Hata da bir sonuçtur: { error, timeout, ms } ile çözülür; bağlantı kopması kanalı "çalışmıyor" gösterir.
    @PluginMethod
    public void probe(final PluginCall call) {
        final String url = call.getData().optString("url", "");
        final JSObject headers = call.getObject("headers");
        final int timeout = Math.max(2000, Math.min(20000, call.getData().optInt("timeoutMs", 8000)));
        if (url.isEmpty()) {
            call.reject("url gerekli");
            return;
        }
        probeIo.execute(() -> {
            final long t0 = System.currentTimeMillis();
            HttpURLConnection conn = null;
            JSObject r = new JSObject();
            try {
                String cur = url;
                int code = 0;
                for (int hop = 0; hop < 6; hop++) {
                    conn = (HttpURLConnection) new URL(cur).openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(timeout);
                    conn.setReadTimeout(timeout);
                    conn.setRequestProperty("User-Agent", UA);
                    if (headers != null) {
                        Iterator<String> keys = headers.keys();
                        while (keys.hasNext()) {
                            String k = keys.next();
                            String v = headers.optString(k, "");
                            if (!v.isEmpty()) conn.setRequestProperty(k, v);
                        }
                    }
                    code = conn.getResponseCode();
                    if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                        String loc = conn.getHeaderField("Location");
                        conn.disconnect();
                        conn = null;
                        if (loc == null || loc.isEmpty()) throw new IOException("Yönlendirme adresi yok");
                        cur = new URL(new URL(cur), loc).toString();
                        continue;
                    }
                    break;
                }
                if (conn == null) throw new IOException("Çok fazla yönlendirme");
                r.put("status", code);
                r.put("ms", System.currentTimeMillis() - t0);
                String ct = conn.getContentType();
                r.put("contentType", ct == null ? "" : ct);
                if (code >= 200 && code < 300) {
                    int n = 0;
                    boolean playlist = false;
                    try {
                        InputStream in = conn.getInputStream();
                        byte[] buf = new byte[512];
                        n = Math.max(0, in.read(buf));
                        playlist = n >= 7 && "#EXTM3U".equals(new String(buf, 0, 7, java.nio.charset.StandardCharsets.ISO_8859_1));
                    } catch (IOException ignored) {
                        n = 0; // yanıt başlığı geldi ama veri gelmedi/kesildi
                    }
                    r.put("bytes", n);
                    r.put("playlist", playlist);
                }
                call.resolve(r);
            } catch (Exception e) {
                JSObject err = new JSObject();
                err.put("error", e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
                err.put("timeout", e instanceof SocketTimeoutException);
                err.put("ms", System.currentTimeMillis() - t0);
                call.resolve(err);
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    // ------------------------------------------------------------------ uygulama içi güncelleme

    private File updateDir() {
        return new File(getContext().getCacheDir(), "update");
    }

    // Yeni sürümün APK'sını önbelleğe indirir; ilerleme "apkProgress" olayıyla bildirilir. Gerçek iş ApkUpdate'te (src/direct); Play sürümünde reddeder.
    @PluginMethod
    public void downloadApk(final PluginCall call) {
        ApkUpdate.download(getContext(), call, io, updateDir(), url -> connect(url, null), (event, data) -> notifyListeners(event, data));
    }

    // İndirilen APK için Android kurulum ekranını açar (src/direct); Play sürümünde reddeder.
    @PluginMethod
    public void installApk(final PluginCall call) {
        ApkUpdate.install(getContext(), call, main, updateDir());
    }

    // Google Play abonelikleri (yalnız Play sürümünde gerçek; doğrudan APK'da reddedilir). Ayrıntı: PlayBilling.
    private PlayBilling playBilling;

    private PlayBilling billing() {
        if (playBilling == null) playBilling = new PlayBilling(getContext(), main);
        return playBilling;
    }

    @PluginMethod
    public void billingProducts(final PluginCall call) {
        main.post(() -> billing().products(call));
    }

    @PluginMethod
    public void billingState(final PluginCall call) {
        main.post(() -> billing().state(call));
    }

    @PluginMethod
    public void billingBuy(final PluginCall call) {
        main.post(() -> billing().buy(call, getActivity()));
    }

    @PluginMethod
    public void billingManage(final PluginCall call) {
        main.post(() -> billing().manage(call));
    }

    // Dağıtım türü: Google Play sürümünde uygulama içi güncelleme, yönetici paneli, davet kodlu listeler ve FFmpeg ses çözücüsü yoktur.
    @PluginMethod
    public void distInfo(final PluginCall call) {
        JSObject r = new JSObject();
        r.put("play", BuildConfig.PLAY);
        call.resolve(r);
    }

    private static void copy(InputStream in, File dest) throws IOException {
        try (InputStream src = in; OutputStream os = new FileOutputStream(dest)) {
            byte[] buf = new byte[64 * 1024];
            long total = 0;
            int n;
            while ((n = src.read(buf)) > 0) {
                total += n;
                if (total > MAX_DOWNLOAD_BYTES) throw new IOException("Dosya çok büyük");
                os.write(buf, 0, n);
            }
        }
    }

    // Metni paylaşım menüsünden gönderir (WhatsApp, e-posta…): sorun raporu ve davet metni için.
    @PluginMethod
    public void shareText(final PluginCall call) {
        final String text = call.getData().optString("text", "");
        final String title = call.getData().optString("title", "Paylaş");
        try {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            Intent chooser = Intent.createChooser(send, title);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
        }
    }

    // Metni dosya olarak kaydeder (yedek). Android 10+: İndirilenler/Zevora IPTV; daha eskide paylaşım menüsü açılır.
    @PluginMethod
    public void saveText(final PluginCall call) {
        final String name = call.getData().optString("name", "yedek.json").replaceAll("[^A-Za-z0-9._-]", "_");
        final String text = call.getData().optString("text", "");
        final String mime = call.getData().optString("mime", "application/json");
        io.execute(() -> {
            try {
                Context ctx = getContext();
                byte[] bytes = text.getBytes(java.nio.charset.StandardCharsets.UTF_8);
                JSObject res = new JSObject();
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Zevora IPTV");
                    Uri uri = ctx.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (uri == null) throw new IOException("Dosya oluşturulamadı");
                    try (OutputStream os = ctx.getContentResolver().openOutputStream(uri)) {
                        if (os == null) throw new IOException("Dosya açılamadı");
                        os.write(bytes);
                    }
                    res.put("where", "İndirilenler/Zevora IPTV");
                } else {
                    File dir = new File(ctx.getCacheDir(), "yedek");
                    //noinspection ResultOfMethodCallIgnored
                    dir.mkdirs();
                    File f = new File(dir, name);
                    try (OutputStream os = new FileOutputStream(f)) {
                        os.write(bytes);
                    }
                    Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", f);
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType(mime);
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    Intent chooser = Intent.createChooser(send, "Yedeği kaydet");
                    chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(chooser);
                    res.put("where", "paylaşım menüsü");
                }
                call.resolve(res);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
            }
        });
    }

    @PluginMethod
    public void deleteFile(final PluginCall call) {
        final String path = call.getData().optString("path", "");
        io.execute(() -> {
            try {
                File f = new File(path).getCanonicalFile();
                File cache = getContext().getCacheDir().getCanonicalFile();
                if (f.getPath().startsWith(cache.getPath() + File.separator) && f.getName().startsWith(TMP_PREFIX)) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            } catch (IOException ignored) {
                // silinemediyse bir saat sonra load() temizler
            }
            call.resolve();
        });
    }


    // ------------------------------------------------------------------ telefondan TV'ye oynatma

    private SharedPreferences castPrefs() {
        return getContext().getSharedPreferences("cast", Context.MODE_PRIVATE);
    }

    private String castDeviceId() {
        SharedPreferences sp = castPrefs();
        String id = sp.getString("id", "");
        if (id.isEmpty()) {
            id = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
            sp.edit().putString("id", id).apply();
        }
        return id;
    }

    private Map<String, String> castLoadTokens() {
        Map<String, String> m = new HashMap<>();
        try {
            JSONObject o = new JSONObject(castPrefs().getString("tokens", "{}"));
            Iterator<String> it = o.keys();
            while (it.hasNext()) {
                String k = it.next();
                m.put(k, o.optString(k, "Telefon"));
            }
        } catch (JSONException ignored) {
            // bozuk kayıt: eşleşmeler yok sayılır
        }
        return m;
    }

    private void castSaveTokens(Map<String, String> tokens) {
        JSONObject o = new JSONObject();
        try {
            for (Map.Entry<String, String> e : tokens.entrySet()) o.put(e.getKey(), e.getValue());
        } catch (JSONException ignored) {
            // anahtar/değer her zaman geçerli
        }
        castPrefs().edit().putString("tokens", o.toString()).apply();
    }

    private JSObject castInfoObject() {
        JSObject o = new JSObject();
        o.put("running", cast != null && cast.isRunning());
        if (cast != null && cast.isRunning()) {
            o.put("port", cast.port());
            o.put("id", cast.id());
            o.put("name", cast.name());
            o.put("pairing", cast.pairingOpen());
            JSArray ips = new JSArray();
            for (String ip : CastServer.localAddresses()) ips.put(ip);
            o.put("ips", ips);
            JSArray pl = new JSArray();
            for (String[] p : cast.paired()) {
                JSObject d = new JSObject();
                d.put("id", p[0]);
                d.put("name", p[1]);
                pl.put(d);
            }
            o.put("paired", pl);
        }
        return o;
    }

    private final CastServer.Host castHost = new CastServer.Host() {
        @Override
        public String onPlay(String body, String from) {
            final JSObject o;
            try {
                o = new JSObject(body);
            } catch (JSONException e) {
                return "Geçersiz istek";
            }
            if (o.optJSONArray("targets") == null || o.optJSONArray("targets").length() == 0) return "Oynatma adresi yok";
            main.post(() -> {
                if (!foreground) bringToFront();
                notifyListeners("castPlay", o);
            });
            return null;
        }

        @Override
        public String onCommand(String body) {
            return castCommand(body);
        }

        @Override
        public String state() {
            return castStateJson();
        }

        @Override
        public void onTokens(Map<String, String> tokens) {
            castSaveTokens(tokens);
        }

        @Override
        public CastServer.Reply onSync(final String body) {
            final String id = Integer.toHexString(syncSeq.incrementAndGet()) + Long.toHexString(System.nanoTime());
            final BlockingQueue<String[]> q = new ArrayBlockingQueue<>(1);
            syncWaiting.put(id, q);
            try {
                main.post(() -> {
                    JSObject o = new JSObject();
                    o.put("id", id);
                    o.put("body", body);
                    notifyListeners("castSync", o);
                });
                String[] r = q.poll(25, TimeUnit.SECONDS);
                if (r == null) return new CastServer.Reply(504, "{\"error\":\"TV yanıt vermedi. TV’de uygulamanın açık olduğundan emin olun\"}");
                return new CastServer.Reply("1".equals(r[0]) ? 200 : 422, r[1]);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return new CastServer.Reply(504, "{\"error\":\"Eşitleme kesildi\"}");
            } finally {
                syncWaiting.remove(id);
            }
        }
    };

    private void holdMulticast(boolean on) {
        try {
            if (on && castLock == null) {
                WifiManager wm = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    castLock = wm.createMulticastLock("iptvpro-cast");
                    castLock.setReferenceCounted(false);
                    castLock.acquire();
                }
            } else if (!on && castLock != null) {
                if (castLock.isHeld()) castLock.release();
                castLock = null;
            }
        } catch (RuntimeException ignored) {
            // izin/Wi-Fi yoksa bulma yayını yine de çoğu cihazda çalışır; elle IP kalır
        }
    }

    private void bringToFront() {
        try {
            Intent i = new Intent(getContext(), MainActivity.class);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            getContext().startActivity(i);
        } catch (RuntimeException ignored) {
            // Android 10+ arka plandan açmayı engelleyebilir; uygulama açıkken çalışır
        }
    }

    private String castCommand(String body) {
        final JSONObject o;
        try {
            o = new JSONObject(body);
        } catch (JSONException e) {
            return "Geçersiz komut";
        }
        final String a = o.optString("a", "");
        final long v = o.optLong("v", 0L);
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        switch (a) {
            case "pause":
            case "play":
            case "toggle":
            case "seekBy":
            case "seekTo":
                main.post(() -> {
                    if (player == null) return;
                    if ("pause".equals(a)) {
                        player.setPlayWhenReady(false);
                    } else if ("play".equals(a) || ("toggle".equals(a) && !player.getPlayWhenReady())) {
                        if (player.getPlaybackState() == Player.STATE_ENDED) player.seekTo(0);
                        player.setPlayWhenReady(true);
                    } else if ("toggle".equals(a)) {
                        player.setPlayWhenReady(false);
                    } else if (!player.isCurrentMediaItemLive()) {
                        long dur = player.getDuration();
                        long t = "seekBy".equals(a) ? player.getCurrentPosition() + v : v;
                        if (dur != C.TIME_UNSET) t = Math.min(t, dur);
                        player.seekTo(Math.max(0L, t));
                    }
                });
                return null;
            case "stop":
                main.post(() -> notifyListeners("castStop", new JSObject()));
                return null;
            case "volUp":
            case "volDown":
                if (am == null) return "Ses ayarlanamıyor";
                am.adjustStreamVolume(AudioManager.STREAM_MUSIC, "volUp".equals(a) ? AudioManager.ADJUST_RAISE : AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI);
                return null;
            case "setVol":
                if (am == null) return "Ses ayarlanamıyor";
                am.setStreamVolume(AudioManager.STREAM_MUSIC, (int) Math.max(0, Math.min(am.getStreamMaxVolume(AudioManager.STREAM_MUSIC), v)), AudioManager.FLAG_SHOW_UI);
                return null;
            case "mute":
                if (am == null) return "Ses ayarlanamıyor";
                if (Build.VERSION.SDK_INT < 23) return "Bu Android sürümünde sessize alma desteklenmiyor";
                am.adjustStreamVolume(AudioManager.STREAM_MUSIC, am.isStreamMute(AudioManager.STREAM_MUSIC) ? AudioManager.ADJUST_UNMUTE : AudioManager.ADJUST_MUTE, AudioManager.FLAG_SHOW_UI);
                return null;
            case "next":
            case "prev":
            case "last":
            case "golive":
            case "fav":
            case "stats":
            case "aspect":
            case "night":
            case "sleep":
            case "audio":
            case "text":
            case "key":
            case "mouse":
            case "click":
            case "scroll":
            case "type":
            case "screen":
                // oynatıcı denetimleri, fare alanı, yazı ve bölüm kısayolları uygulamanın (JS) elinde: komut doğrulanıp orada uygulanır
                try {
                    final JSObject cmd = new JSObject(body);
                    main.post(() -> notifyListeners("castCmd", cmd));
                } catch (JSONException e) {
                    return "Geçersiz komut";
                }
                return null;
            default:
                return "Bilinmeyen komut";
        }
    }

    private String castStateJson() {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        int cur = 0;
        int max = 0;
        boolean fixed = false;
        boolean muted = false;
        if (am != null) {
            cur = am.getStreamVolume(AudioManager.STREAM_MUSIC);
            max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            fixed = Build.VERSION.SDK_INT >= 21 && am.isVolumeFixed();
            muted = Build.VERSION.SDK_INT >= 23 && am.isStreamMute(AudioManager.STREAM_MUSIC);
        }
        final String ext = castExt;
        return "{\"active\":" + castActive + ",\"state\":" + CastServer.q(castState) + ",\"pos\":" + castPos + ",\"dur\":" + castDur + ",\"live\":" + castLive
                + ",\"title\":" + CastServer.q(castTitle) + ",\"kind\":" + CastServer.q(castKind) + ",\"vol\":{\"cur\":" + cur + ",\"max\":" + max + ",\"fixed\":" + fixed + ",\"muted\":" + muted + "}"
                + (ext.isEmpty() ? "" : ",\"ext\":" + ext) + "}";
    }

    // Alıcıyı açar (TV'de ayar açıksa uygulama başlarken çağrılır). Eşleşmiş telefonlar korunur.
    @PluginMethod
    public void castStart(final PluginCall call) {
        final String name = call.getData().optString("name", "");
        io.execute(() -> {
            try {
                if (cast == null) cast = new CastServer(castHost, castDeviceId(), name.isEmpty() ? Build.MODEL : name);
                else cast.setName(name);
                if (!cast.isRunning()) cast.start(CastServer.PORT, castLoadTokens());
                holdMulticast(true);
                call.resolve(castInfoObject());
            } catch (Exception e) {
                call.reject("Alıcı açılamadı: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void castStop(final PluginCall call) {
        io.execute(() -> {
            if (cast != null) cast.stop();
            holdMulticast(false);
            call.resolve(castInfoObject());
        });
    }

    @PluginMethod
    public void castInfo(final PluginCall call) {
        call.resolve(castInfoObject());
    }

    // TV ekranında gösterilecek 6 haneli eşleştirme kodunu açar (5 dakika geçerli, tek kullanımlık).
    @PluginMethod
    public void castPairOpen(final PluginCall call) {
        if (cast == null || !cast.isRunning()) {
            call.reject("Alıcı kapalı");
            return;
        }
        String code = String.format("%06d", new SecureRandom().nextInt(1000000));
        cast.openPairing(code, 5 * 60_000L);
        JSObject o = castInfoObject();
        o.put("code", code);
        call.resolve(o);
    }

    @PluginMethod
    public void castPairClose(final PluginCall call) {
        if (cast != null) cast.closePairing();
        call.resolve(castInfoObject());
    }

    @PluginMethod
    public void castUnpair(final PluginCall call) {
        if (cast != null) cast.unpair(call.getData().optString("id", ""));
        call.resolve(castInfoObject());
    }

    // Çalan şeyin adı (TV'nin kendi oynatması dahil); telefon uzaktan kumandası bunu gösterir.
    @PluginMethod
    public void castNow(final PluginCall call) {
        castTitle = call.getData().optString("title", "");
        castKind = call.getData().optString("kind", "");
        call.resolve();
    }

    // Oynatıcının telefon kumandasına gösterilecek denetim durumu (JSON nesnesi); boş/geçersizse temizlenir.
    @PluginMethod
    public void castExt(final PluginCall call) {
        String raw = call.getData().optString("json", "");
        String ok = "";
        if (raw.length() > 0 && raw.length() <= 16384) {
            try {
                ok = new JSONObject(raw).toString(); // geçerli bir nesne değilse atılır; /state yanıtı bozulmasın
            } catch (JSONException e) {
                ok = "";
            }
        }
        castExt = ok;
        call.resolve();
    }

    // Uygulamanın (JS) eşitleme yanıtı: bekleyen telefon isteğine iletilir.
    @PluginMethod
    public void castSyncReply(final PluginCall call) {
        BlockingQueue<String[]> q = syncWaiting.get(call.getData().optString("id", ""));
        if (q != null) q.offer(new String[] {call.getData().optBoolean("ok", false) ? "1" : "0", call.getData().optString("body", "{}")});
        call.resolve();
    }

    // Ağdaki TV alıcılarını arar.
    @PluginMethod
    public void castDiscover(final PluginCall call) {
        final int timeout = Math.max(300, Math.min(4000, call.getData().optInt("timeoutMs", 1500)));
        io.execute(() -> {
            try {
                List<CastClient.Found> found = CastClient.discover(CastServer.PORT, timeout, null);
                JSArray arr = new JSArray();
                for (CastClient.Found f : found) {
                    try {
                        JSObject d = new JSObject(f.json);
                        d.put("host", f.host);
                        d.put("port", f.port);
                        arr.put(d);
                    } catch (JSONException ignored) {
                        // bozuk yanıt yok sayılır
                    }
                }
                JSObject o = new JSObject();
                o.put("devices", arr);
                call.resolve(o);
            } catch (Exception e) {
                call.reject("Arama yapılamadı: " + e.getMessage());
            }
        });
    }

    // TV alıcısına HTTP isteği: { host, port, method, path, token, code, name, body, timeoutMs } → { status, body, error }.
    @PluginMethod
    public void castRequest(final PluginCall call) {
        final JSONObject d = call.getData();
        io.execute(() -> {
            Map<String, String> h = new HashMap<>();
            String token = d.optString("token", "");
            if (!token.isEmpty()) h.put("X-Token", token);
            String code = d.optString("code", "");
            if (!code.isEmpty()) h.put("X-Code", code);
            if (!code.isEmpty()) {
                String n = d.optString("name", "");
                if (n.isEmpty()) n = Build.MODEL;
                try {
                    h.put("X-Name", URLEncoder.encode(n, "UTF-8").replace("+", "%20"));
                } catch (Exception ignored) {
                    // ad gönderilmez
                }
            }
            CastClient.Response r = CastClient.request(d.optString("host", ""), d.optInt("port", CastServer.PORT), d.optString("method", "GET"), d.optString("path", "/"), h, d.optString("body", ""), Math.max(500, Math.min(30000, d.optInt("timeoutMs", 4000))));
            JSObject o = new JSObject();
            o.put("status", r.status);
            o.put("body", r.body);
            if (r.error != null) o.put("error", r.error);
            call.resolve(o);
        });
    }


    // Android Picture-in-Picture: mevcut ExoPlayer ve PlayerView oturumu korunur.
    @PluginMethod
    public void enterPip(final PluginCall call) {
        main.post(() -> {
            if (tvDevice(getContext())) {
                call.reject("TV'de resim içinde resim yok");
                return;
            }
            if (player == null || playerView == null) {
                call.reject("Önce bir yayın başlatın");
                return;
            }
            if (audioOnly) {
                call.reject("Müzikte resim içinde resim yok");
                return;
            }
            if (Build.VERSION.SDK_INT < 26) {
                call.reject("PiP için Android 8.0 veya üzeri gerekir");
                return;
            }
            try {
                updatePipParams();
                boolean entered = getActivity().enterPictureInPictureMode(buildPipParams());
                if (entered) call.resolve();
                else call.reject("PiP penceresi açılamadı");
            } catch (RuntimeException e) {
                call.reject("PiP açılamadı: " + e.getMessage());
            }
        });
    }

    // Ana ekrana çıkınca PiP'e geçilebilir mi: oynayan (ya da yüklenen) bir yayın var ve çoklu ekran açık değil.
    private boolean pipWanted() {
        if (tvDevice(getContext())) return false; // TV'de Ana ekran/Geri ile PiP penceresi açılmaz
        if (audioOnly) return false; // KÖK NEDEN DÜZELTMESİ: müzikte görüntü yok; uygulamadan çıkınca boş bir video penceresi (PiP) açılmasın, ses bildirimden yönetilir
        return player != null && player.getPlayWhenReady() && player.getPlaybackState() != Player.STATE_ENDED;
    }

    // PiP penceresinin en-boy oranı yayından alınır; Android yalnız 1:2,39 – 2,39:1 aralığını kabul eder.
    private Rational pipRatio() {
        if (player != null) {
            VideoSize v = player.getVideoSize();
            if (v.width > 0 && v.height > 0) {
                double r = (double) v.width * (v.pixelWidthHeightRatio > 0 ? v.pixelWidthHeightRatio : 1f) / v.height;
                r = Math.max(1 / 2.39, Math.min(2.39, r));
                return new Rational(Math.round((float) (r * 1000)), 1000);
            }
        }
        return new Rational(16, 9);
    }

    private PictureInPictureParams buildPipParams() {
        PictureInPictureParams.Builder builder = new PictureInPictureParams.Builder()
                .setAspectRatio(pipRatio())
                .setActions(pipActions());
        if (Build.VERSION.SDK_INT >= 31) builder.setAutoEnterEnabled(pipWanted());
        return builder.build();
    }

    private List<RemoteAction> pipActions() {
        Activity activity = getActivity();
        boolean playing = player != null && player.isPlaying();
        List<RemoteAction> actions = new java.util.ArrayList<>();
        actions.add(pipAction(activity, 21, "pip_previous", "Önceki kanal", android.R.drawable.ic_media_previous));
        actions.add(pipAction(activity, 22, playing ? "pip_pause" : "pip_play",
                playing ? "Duraklat" : "Oynat",
                playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play));
        actions.add(pipAction(activity, 23, "pip_next", "Sonraki kanal", android.R.drawable.ic_media_next));
        return actions;
    }

    private RemoteAction pipAction(Activity activity, int requestCode, String action, String title, int iconRes) {
        Intent intent = new Intent(activity, MainActivity.class);
        intent.setAction("com.koruk.iptv.PIP_ACTION");
        intent.putExtra("pip_action", action);
        intent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pending = PendingIntent.getActivity(activity, requestCode, intent, flags);
        return new RemoteAction(Icon.createWithResource(activity, iconRes), title, title, pending);
    }

    private void updatePipParams() {
        if (Build.VERSION.SDK_INT < 26 || getActivity() == null || getActivity().isFinishing()) return;
        try {
            getActivity().setPictureInPictureParams(buildPipParams());
        } catch (RuntimeException ignored) {
            // Activity henüz hazır değilse sonraki oynatma durumu parametreleri günceller.
        }
    }

    // ------------------------------------------------------------------ medya oturumu (kilit ekranı, bildirim, Bluetooth tuşları)

    private void startSession(String title, boolean live) {
        sessionOn = true;
        AudioKeepAliveService.start(getContext(), title, navPrev, navNext, live);
    }

    private void endSession() {
        if (!sessionOn) return;
        sessionOn = false;
        AudioKeepAliveService.stop(getContext());
    }

    // Oynatıcının durumunu oturuma/bildirime yansıtır. Parça bitince kısa bir süre sonra (sıradaki başlamadıysa) oturum kapanır.
    private void syncSession() {
        if (!sessionOn || player == null) return;
        int s = player.getPlaybackState();
        boolean ended = s == Player.STATE_ENDED;
        boolean playing = player.getPlayWhenReady() && !ended && s != Player.STATE_IDLE;
        long dur = player.getDuration();
        AudioKeepAliveService.update(playing, ended, player.getCurrentPosition(), dur == C.TIME_UNSET ? -1L : dur, player.getPlaybackParameters().speed);
        if (ended) {
            final String u = curUrl;
            main.postDelayed(() -> {
                // KÖK NEDEN DÜZELTMESİ: liste sonu / otomatik sıradaki kapalı: bitmiş parçanın bildirimi sonsuza dek kalmasın.
                if (sessionOn && player != null && player.getPlaybackState() == Player.STATE_ENDED && u.equals(curUrl)) endSession();
            }, 4000);
        }
    }

    // Bildirim düğmelerinden, kilit ekranından ve Bluetooth/kulaklık tuşlarından gelen komutlar. false → eklenti yok (hizmet kendini kapatır).
    public static boolean mediaCommand(String cmd, long arg) {
        final IptvPlayerPlugin plugin = activePlugin;
        if (plugin == null) return false;
        plugin.main.post(() -> plugin.onMediaCommand(cmd, arg));
        return true;
    }

    private void onMediaCommand(String cmd, long arg) {
        if ("close".equals(cmd)) {
            // Önce yerelde hemen durdur (web katmanı arka planda yavaş kalabilir); sonra arayüz de kapansın.
            if (player != null) player.setPlayWhenReady(false);
            endSession();
            JSObject o = new JSObject();
            o.put("action", "close");
            notifyListeners("mediaCmd", o);
            return;
        }
        if (player == null) return;
        if ("play".equals(cmd)) {
            if (player.getPlaybackState() == Player.STATE_ENDED) player.seekTo(0);
            player.setPlayWhenReady(true);
        } else if ("pause".equals(cmd)) {
            player.setPlayWhenReady(false);
        } else if ("seek".equals(cmd)) {
            player.seekTo(Math.max(0L, arg));
        } else if ("next".equals(cmd) || "prev".equals(cmd)) {
            // Sıra mantığı web katmanındadır (karıştır/tekrar dahil); komut olay olarak gider.
            JSObject o = new JSObject();
            o.put("action", cmd);
            notifyListeners("mediaCmd", o);
        }
    }

    // Ana ekran / Geri ile uygulamadan çıkılırken yayın varsa PiP'e geçilir (Android 12+ bunu kendisi yapar). true → PiP istendi.
    public static boolean enterPipFromUserLeave() {
        IptvPlayerPlugin plugin = activePlugin;
        if (plugin == null || Build.VERSION.SDK_INT < 26 || !plugin.pipWanted()) return false;
        plugin.main.post(() -> {
            try {
                plugin.updatePipParams();
                plugin.getActivity().enterPictureInPictureMode(plugin.buildPipParams());
            } catch (RuntimeException ignored) {
                // PiP kullanılamıyorsa normal arka plan davranışı korunur.
            }
        });
        return true;
    }

    public static void onPipModeChanged(boolean inPip) {
        IptvPlayerPlugin plugin = activePlugin;
        if (plugin == null) return;
        plugin.main.post(() -> {
            plugin.pipMode = inPip;
            WebView web = plugin.getBridge() != null ? plugin.getBridge().getWebView() : null;
            if (web != null) web.setVisibility(inPip ? View.GONE : View.VISIBLE);
            if (plugin.playerView != null) plugin.playerView.setVisibility(plugin.player == null ? View.GONE : View.VISIBLE);
            plugin.applyRect(); // PiP'te görüntü pencereyi doldurur, çıkınca küçük pencere ölçüsüne döner
            JSObject o = new JSObject();
            o.put("active", inPip);
            plugin.notifyListeners("pip", o);
        });
    }

    // PiP penceresi X ile kapatıldı: etkinlik görünmez kaldı, yayın duraklatılır (sesi arka planda sürmez).
    public static void onPipDismissed() {
        IptvPlayerPlugin plugin = activePlugin;
        if (plugin == null) return;
        plugin.main.post(plugin::pauseForBackground);
    }

    // Uygulama görünmez oldu: kayıt sürerken yayın sessiz akar, yoksa duraklatılır.
    private void pauseForBackground() {
        if (player == null) return;
        if (bgAudio) return; // müzik arka planda çalmaya devam eder (ön plan hizmeti süreci canlı tutar)
        if (StreamRecorder.active()) player.setVolume(0f);
        else player.setPlayWhenReady(false);
    }

    public static void handlePipAction(Intent intent) {
        IptvPlayerPlugin plugin = activePlugin;
        if (plugin == null || intent == null || !"com.koruk.iptv.PIP_ACTION".equals(intent.getAction())) return;
        String action = intent.getStringExtra("pip_action");
        plugin.main.post(() -> {
            if (plugin.player == null) return;
            if ("pip_pause".equals(action)) plugin.player.setPlayWhenReady(false);
            else if ("pip_play".equals(action)) {
                if (plugin.player.getPlaybackState() == Player.STATE_ENDED) plugin.player.seekTo(0);
                plugin.player.setPlayWhenReady(true);
            } else if ("pip_previous".equals(action) || "pip_next".equals(action)) {
                JSObject event = new JSObject();
                event.put("direction", "pip_previous".equals(action) ? -1 : 1);
                plugin.notifyListeners("pipChannel", event);
            }
            plugin.updatePipParams();
        });
    }

    // ------------------------------------------------------------------ planlananlar (hatırlatıcı + zamanlı kayıt)

    private static String launchCh = "";
    private static String launchUri = ""; // TV ana ekranı "Devam et" satırından derin bağlantı (iptvpro://play?...)
    private static String launchSrc = "";

    // JS planların tam listesini verir; yerel katman alarmları buna göre kurar (yeniden başlatmada da geri kurulur).
    @PluginMethod
    public void planSync(final PluginCall call) {
        JSArray plans = call.getArray("plans");
        PlanStore.replaceAll(getContext(), plans == null ? new JSArray() : plans);
        call.resolve();
    }

    // Bildirim gösterilebilir mi: Android 13+ izni verilmiş olmalı; ayrıca uygulama bildirimleri/hatırlatıcı kanalı ayarlardan kapatılmamış olmalı.
    private boolean notifyAllowed() {
        if (Build.VERSION.SDK_INT >= 33 && getContext().checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) return false;
        return Notifier.blockedReason(getContext()) == null;
    }

    private JSObject planStatusObj() {
        JSObject o = new JSObject();
        o.put("notify", notifyAllowed());
        o.put("exact", PlanStore.canExact(getContext()));
        return o;
    }

    @PluginMethod
    public void planStatus(final PluginCall call) {
        call.resolve(planStatusObj());
    }

    // Bildirim izni (Android 13+) ya da tam zamanlı alarm ayarı (Android 12+) eksikse ilgili ekranı açar.
    @PluginMethod
    public void planPermissions(final PluginCall call) {
        main.post(() -> {
            Activity a = getActivity();
            if (a != null) {
                try {
                    if (Build.VERSION.SDK_INT >= 33 && getContext().checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                        a.requestPermissions(new String[] {"android.permission.POST_NOTIFICATIONS"}, 7101);
                    } else if (!notifyAllowed()) {
                        // izin var ama bildirimler (ya da hatırlatıcı kanalı) ayarlardan kapatılmış: uygulama bildirim ayarları
                        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
                        a.startActivity(i);
                    } else if (Build.VERSION.SDK_INT >= 31 && !PlanStore.canExact(getContext())) {
                        Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getContext().getPackageName()));
                        a.startActivity(i);
                    }
                } catch (Exception ignored) {
                    // ayar ekranı açılamadıysa durum yine de döner
                }
            }
            call.resolve(planStatusObj());
        });
    }

    // Bildirime dokunarak açılışta hangi kanalın açılacağı: {ch, src}; okununca sıfırlanır.
    @PluginMethod
    public void planLaunch(final PluginCall call) {
        JSObject o = new JSObject();
        o.put("ch", launchCh);
        o.put("src", launchSrc);
        o.put("uri", launchUri);
        launchCh = "";
        launchSrc = "";
        launchUri = "";
        call.resolve(o);
    }

    public static void handleLaunch(Intent intent) {
        if (intent == null) return;
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && intent.getData() != null && "iptvpro".equals(intent.getData().getScheme())) {
            // TV ana ekranındaki "Devam et" satırı: derin bağlantı sayfaya olduğu gibi iletilir, orada çözülür
            launchUri = intent.getData().toString();
            launchCh = "";
            launchSrc = "";
            intent.setAction(Intent.ACTION_MAIN);
        } else if (Notifier.ACTION_OPEN.equals(intent.getAction())) {
            String ch = intent.getStringExtra("plan_ch");
            if (ch == null || ch.isEmpty()) return;
            String src = intent.getStringExtra("plan_src");
            launchCh = ch;
            launchSrc = src == null ? "" : src;
            launchUri = "";
            intent.setAction(Intent.ACTION_MAIN); // aynı niyet yeniden işlenmesin
        } else {
            return;
        }
        final IptvPlayerPlugin plugin = activePlugin;
        if (plugin == null) return; // uygulama henüz yüklenmedi: JS açılışta planLaunch ile alır
        plugin.main.post(() -> {
            JSObject e = new JSObject();
            e.put("ch", launchCh);
            e.put("src", launchSrc);
            e.put("uri", launchUri);
            plugin.notifyListeners("planLaunch", e);
        });
    }

    // TV ana ekranı "Devam et" satırı: yarım kalan film/bölümler eşitlenir (TV olmayan cihazda etkisiz). Yanıt: {count} (-1: satır yok)
    @PluginMethod
    public void tvSyncWatchNext(final PluginCall call) {
        final org.json.JSONArray items = call.getData().optJSONArray("items");
        final Context ctx = getContext();
        new Thread(() -> {
            JSObject o = new JSObject();
            o.put("count", TvHome.sync(ctx, items == null ? new org.json.JSONArray() : items));
            call.resolve(o);
        }, "tv-watchnext").start();
    }


    // TV ana ekranındaki kendi satırlarımız (önizleme kanalları): Yeni eklenen filmler / diziler, favori kanallar / filmler / diziler. Yanıt: {count} (-1: kanal desteği yok)
    @PluginMethod
    public void tvSyncChannels(final PluginCall call) {
        final org.json.JSONArray rows = call.getData().optJSONArray("rows");
        final Context ctx = getContext();
        new Thread(() -> {
            JSObject o = new JSObject();
            o.put("count", TvHome.syncChannels(ctx, rows == null ? new org.json.JSONArray() : rows));
            call.resolve(o);
        }, "tv-channels").start();
    }

    // Yeni kanalların ana ekranda görünmesi için sistem onayı: onay istenmemiş kanallar için sırayla sorulur (kanal başına bir kez). Yanıt: {asked}
    private long[] chPending = new long[0];
    private int chIdx = 0;

    @PluginMethod
    public void tvRequestChannels(final PluginCall call) {
        chPending = Build.VERSION.SDK_INT >= 26 ? TvHome.unaskedChannels(getContext()) : new long[0];
        chIdx = 0;
        askNextChannel(call);
    }

    private void askNextChannel(PluginCall call) {
        while (chIdx < chPending.length) {
            long id = chPending[chIdx++];
            TvHome.markAsked(getContext(), id);
            Intent i = new Intent(androidx.tvprovider.media.tv.TvContractCompat.ACTION_REQUEST_CHANNEL_BROWSABLE);
            i.putExtra(androidx.tvprovider.media.tv.TvContractCompat.EXTRA_CHANNEL_ID, id);
            try {
                startActivityForResult(call, i, "channelBrowsableResult");
                return;
            } catch (Exception e) {
                // sistem onay ekranı yok (TV olmayan cihaz): sıradaki kanala geç
            }
        }
        JSObject o = new JSObject();
        o.put("asked", chPending.length);
        call.resolve(o);
    }

    @ActivityCallback
    private void channelBrowsableResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        askNextChannel(call); // sıradaki kanal için sor; kalmadıysa yanıtla
    }

    // Cihazdaki video/ses dosyalarını Android'in sistem dosya seçicisiyle açar; birden fazla dosya seçilebilir.
    // SAF URI izni kalıcı alınır; dosya uygulama deposuna kopyalanmaz.
    // Yanıt: { items: [{uri, name, mime}], uri, name, mime } — üstteki üç alan ilk dosyaya aittir (eski arayüzle uyum).
    @PluginMethod
    public void pickLocalMedia(final PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "video/*", "audio/*" });
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, intent, "localMediaResult");
    }

    // Seçilen tek bir URI için kalıcı izin alır ve {uri, name, mime} döndürür.
    private JSObject describeLocalMedia(Uri uri, int grantFlags) {
        try {
            if (grantFlags != 0) getContext().getContentResolver().takePersistableUriPermission(uri, grantFlags);
        } catch (Exception ignored) {
            // Bazı sağlayıcılar kalıcı izin vermez; geçerli oturumdaki URI yine kullanılabilir.
        }
        String mime = getContext().getContentResolver().getType(uri);
        String name = "Cihaz medyası";
        android.database.Cursor cursor = null;
        try {
            cursor = getContext().getContentResolver().query(uri, new String[] { android.provider.OpenableColumns.DISPLAY_NAME }, null, null, null);
            if (cursor != null && cursor.moveToFirst()) {
                int col = cursor.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME);
                if (col >= 0 && cursor.getString(col) != null) name = cursor.getString(col);
            }
        } catch (Exception ignored) {
        } finally {
            if (cursor != null) cursor.close();
        }
        JSObject out = new JSObject();
        out.put("uri", uri.toString());
        out.put("name", name);
        out.put("mime", mime == null ? "" : mime);
        return out;
    }

    @ActivityCallback
    private void localMediaResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result == null || result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Dosya seçilmedi");
            return;
        }
        Intent data = result.getData();
        final int flags = data.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION;
        java.util.ArrayList<Uri> uris = new java.util.ArrayList<>();
        android.content.ClipData clip = data.getClipData();
        if (clip != null) {
            for (int i = 0; i < clip.getItemCount(); i++) {
                Uri u = clip.getItemAt(i).getUri();
                if (u != null) uris.add(u);
            }
        } else if (data.getData() != null) {
            uris.add(data.getData());
        }
        if (uris.isEmpty()) {
            call.reject("Dosya seçilmedi");
            return;
        }
        JSArray items = new JSArray();
        JSObject first = null;
        for (Uri u : uris) {
            JSObject one = describeLocalMedia(u, flags);
            if (first == null) first = one;
            items.put(one);
        }
        JSObject out = new JSObject();
        out.put("items", items);
        out.put("uri", first.getString("uri"));
        out.put("name", first.getString("name"));
        out.put("mime", first.getString("mime"));
        call.resolve(out);
    }

    // ------------------------------------------------------------------ medya merkezi: cihaz kütüphanesi

    // Klasör seçici: seçilen ağaç için kalıcı okuma izni alınır. Yanıt: {uri, name}.
    @PluginMethod
    public void libAddFolder(final PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        startActivityForResult(call, intent, "libFolderResult");
    }

    @ActivityCallback
    private void libFolderResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result == null || result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Klasör seçilmedi");
            return;
        }
        final Uri tree = result.getData().getData();
        try {
            getContext().getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Exception ignored) {
            // kalıcı izin verilmediyse bu oturumda yine okunur
        }
        io.execute(() -> {
            JSObject o = new JSObject();
            o.put("uri", tree.toString());
            o.put("name", MediaLibrary.rootName(getContext(), tree));
            call.resolve(o);
        });
    }

    // Klasör ağacını tarar. Yanıt: {files:[{uri,name,kind,mime,size,mod,dir}], truncated}.
    @PluginMethod
    public void libScan(final PluginCall call) {
        final String uri = call.getData().optString("uri", "");
        if (uri.isEmpty()) {
            call.reject("uri gerekli");
            return;
        }
        io.execute(() -> {
            try {
                call.resolve(new JSObject(MediaLibrary.scan(getContext(), Uri.parse(uri)).toString()));
            } catch (Exception e) {
                call.reject("Klasör taranamadı: " + String.valueOf(e.getMessage()));
            }
        });
    }

    // Küçük resim. Yanıt: {data} (data: adresi; yoksa boş).
    @PluginMethod
    public void libThumb(final PluginCall call) {
        final String uri = call.getData().optString("uri", "");
        final String kind = call.getData().optString("kind", "video");
        final int size = call.getData().optInt("size", 240);
        io.execute(() -> {
            JSObject o = new JSObject();
            String d = uri.isEmpty() ? null : MediaLibrary.thumb(getContext(), Uri.parse(uri), kind, size);
            o.put("data", d == null ? "" : d);
            call.resolve(o);
        });
    }

    // Ses dosyası etiketleri (toplu, en çok 24). Girdi: {uris:[...]}. Yanıt: {tags:{uri:{title,artist,album,track,year,dur}}}.
    @PluginMethod
    public void libTags(final PluginCall call) {
        final org.json.JSONArray uris = call.getData().optJSONArray("uris");
        if (uris == null) {
            call.reject("uris gerekli");
            return;
        }
        io.execute(() -> {
            try {
                JSObject tags = new JSObject();
                for (int i = 0; i < uris.length() && i < 24; i++) {
                    String u = uris.optString(i, "");
                    if (u.isEmpty()) continue;
                    tags.put(u, new JSObject(MediaLibrary.tags(getContext(), Uri.parse(u)).toString()));
                }
                JSObject o = new JSObject();
                o.put("tags", tags);
                call.resolve(o);
            } catch (Throwable e) {
                call.reject("Etiketler okunamadı: " + String.valueOf(e.getMessage()));
            }
        });
    }

    // Galeri için büyük fotoğraf. Yanıt: {data}.
    @PluginMethod
    public void libImage(final PluginCall call) {
        final String uri = call.getData().optString("uri", "");
        final int max = call.getData().optInt("max", 1600);
        io.execute(() -> {
            try {
                JSObject o = new JSObject();
                o.put("data", MediaLibrary.image(getContext(), Uri.parse(uri), max));
                call.resolve(o);
            } catch (Throwable e) {
                call.reject("Fotoğraf açılamadı: " + String.valueOf(e.getMessage()));
            }
        });
    }

    // Telefondaki dosyayı TV'de oynatmak için yerel ağda yayına açar (dosya kopyalanmaz, TV okudukça akar). Yanıt: {url}.
    @PluginMethod
    public void libServe(final PluginCall call) {
        final String uri = call.getData().optString("uri", "");
        final String name = call.getData().optString("name", "");
        final String mime = call.getData().optString("mime", "");
        final String to = call.getData().optString("to", "");
        if (!uri.startsWith("content://")) {
            call.reject("Yalnız cihazdaki dosyalar yayına açılabilir");
            return;
        }
        io.execute(() -> {
            try {
                JSObject o = new JSObject();
                o.put("url", LocalFileServer.share(getContext(), Uri.parse(uri), name, mime, to));
                call.resolve(o);
            } catch (Throwable e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    // Fotoğraf bilgisi (görüntüleyicinin Bilgi paneli). Yanıt: {w, h, date, make, model, fnum, exp, iso, focal, flash}.
    @PluginMethod
    public void libImageInfo(final PluginCall call) {
        final String uri = call.getData().optString("uri", "");
        io.execute(() -> {
            try {
                call.resolve(new JSObject(MediaLibrary.imageInfo(getContext(), Uri.parse(uri)).toString()));
            } catch (Throwable e) {
                call.reject("Bilgi okunamadı: " + String.valueOf(e.getMessage()));
            }
        });
    }

    // Fotoğraf görüntüleyicinin dosya işlemleri. action: share (paylaş), view (başka uygulamada aç),
    // wallpaper (duvar kâğıdı; target: home | lock | both). Dosyaya okuma izni yalnız açılan uygulamaya verilir.
    @PluginMethod
    public void libFileAction(final PluginCall call) {
        final String uriS = call.getData().optString("uri", "");
        final String mime = call.getData().optString("mime", "image/*");
        final String action = call.getData().optString("action", "share");
        final String target = call.getData().optString("target", "both");
        if (uriS.isEmpty()) {
            call.reject("Dosya yok");
            return;
        }
        final Uri uri = Uri.parse(uriS);
        if ("wallpaper".equals(action)) {
            io.execute(() -> {
                try {
                    android.graphics.Bitmap bmp = MediaLibrary.wallpaperBitmap(getContext(), uri);
                    android.app.WallpaperManager wm = android.app.WallpaperManager.getInstance(getContext());
                    int which = "home".equals(target)
                            ? android.app.WallpaperManager.FLAG_SYSTEM
                            : "lock".equals(target)
                                    ? android.app.WallpaperManager.FLAG_LOCK
                                    : (android.app.WallpaperManager.FLAG_SYSTEM | android.app.WallpaperManager.FLAG_LOCK);
                    wm.setBitmap(bmp, null, true, which);
                    call.resolve();
                } catch (Throwable e) {
                    call.reject("Duvar kâğıdı ayarlanamadı: " + String.valueOf(e.getMessage()));
                }
            });
            return;
        }
        try {
            Intent it;
            if ("view".equals(action)) {
                it = new Intent(Intent.ACTION_VIEW);
                it.setDataAndType(uri, mime);
            } else {
                it = new Intent(Intent.ACTION_SEND);
                it.setType(mime);
                it.putExtra(Intent.EXTRA_STREAM, uri);
                it.setClipData(android.content.ClipData.newRawUri("", uri));
            }
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(it, "view".equals(action) ? "Birlikte aç" : "Paylaş");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
        }
    }

    // Harici altyazıyı oynatıcıya uygun UTF-8 dosyaya çevirir. Yanıt: {uri}.
    @PluginMethod
    public void libPrepareSub(final PluginCall call) {
        final String uri = call.getData().optString("uri", "");
        io.execute(() -> {
            try {
                JSObject o = new JSObject();
                o.put("uri", MediaLibrary.prepareSubtitle(getContext(), Uri.parse(uri)));
                call.resolve(o);
            } catch (Exception e) {
                call.reject("Altyazı hazırlanamadı: " + String.valueOf(e.getMessage()));
            }
        });
    }

    // ------------------------------------------------------------------ medya merkezi: ağ paylaşımları

    @PluginMethod
    public void netDavList(final PluginCall call) {
        final String url = call.getData().optString("url", "");
        final String user = call.getData().optString("user", "");
        final String pass = call.getData().optString("pass", "");
        io.execute(() -> {
            try {
                call.resolve(new JSObject(NetShares.davList(url, user, pass).toString()));
            } catch (Throwable e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void netUpnpDiscover(final PluginCall call) {
        final int ms = call.getData().optInt("timeoutMs", 3500);
        io.execute(() -> {
            try {
                JSObject o = new JSObject();
                o.put("servers", NetShares.upnpDiscover(ms));
                call.resolve(o);
            } catch (Throwable e) {
                call.reject("Ağ taranamadı: " + String.valueOf(e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void netUpnpBrowse(final PluginCall call) {
        final String control = call.getData().optString("control", "");
        final String id = call.getData().optString("id", "0");
        io.execute(() -> {
            try {
                call.resolve(new JSObject(NetShares.upnpBrowse(control, id).toString()));
            } catch (Throwable e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void netSmbList(final PluginCall call) {
        final String host = call.getData().optString("host", "");
        final String path = call.getData().optString("path", "");
        final String user = call.getData().optString("user", "");
        final String pass = call.getData().optString("pass", "");
        io.execute(() -> {
            try {
                call.resolve(new JSObject(NetShares.smbList(host, path, user, pass).toString()));
            } catch (Throwable e) {
                call.reject("SMB bağlantısı kurulamadı: " + String.valueOf(e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void netSmbUrl(final PluginCall call) {
        final String host = call.getData().optString("host", "");
        final String path = call.getData().optString("path", "");
        final String user = call.getData().optString("user", "");
        final String pass = call.getData().optString("pass", "");
        io.execute(() -> {
            try {
                JSObject o = new JSObject();
                o.put("url", NetShares.smbPlayUrl(host, path, user, pass));
                call.resolve(o);
            } catch (Throwable e) {
                call.reject("SMB dosyası açılamadı: " + String.valueOf(e.getMessage()));
            }
        });
    }

    // Sesli arama: Android konuşma tanıma ekranı açılır, söylenen metin {text} olarak döner (boş: iptal).
    @PluginMethod
    public void voiceSearch(final PluginCall call) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "tr-TR");
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Kanal, film veya dizi adını söyleyin");
        if (i.resolveActivity(getContext().getPackageManager()) == null) {
            call.reject("Bu cihazda sesli arama yok");
            return;
        }
        startActivityForResult(call, i, "voiceResult");
    }

    @ActivityCallback
    private void voiceResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        String text = "";
        if (result != null && result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            java.util.ArrayList<String> r = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (r != null && !r.isEmpty() && r.get(0) != null) text = r.get(0);
        }
        JSObject o = new JSObject();
        o.put("text", text);
        call.resolve(o);
    }

    // ------------------------------------------------------------------ yaşam döngüsü

    @Override
    protected void handleOnStop() {
        foreground = false;
        if (Build.VERSION.SDK_INT >= 26 && getActivity().isInPictureInPictureMode()) {
            // PiP'e geçişte etkinlik görünür kalır; X ile kapatmada ise kısa süre sonra PiP'ten çıkılmış olur.
            main.postDelayed(() -> {
                if (!foreground && !getActivity().isInPictureInPictureMode()) pauseForBackground();
            }, 500);
            return;
        }
        pauseForBackground();
    }

    @Override
    protected void handleOnResume() {
        foreground = true;
        if (player != null) player.setVolume(1f);
    }

    @Override
    protected void handleOnDestroy() {
        // KÖK NEDEN DÜZELTMESİ: oturum yalnız arka plan sesi açıkken değil müzikte de açık olabilir; koşulsuz kapatılır (hayalet bildirim kalmasın).
        endSession();
        bgAudio = false;
        audioOnly = false;
        if (activePlugin == this) activePlugin = null;
        Downloads.setListener(null);
        main.removeCallbacksAndMessages(null);
        if (cast != null) cast.stop();
        holdMulticast(false);
        StreamRecorder.stop(null);
        stopAllSlots();
        releasePlayer();
        io.shutdownNow();
        apiIo.shutdownNow();
    }
}
