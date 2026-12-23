package com.koruk.iptv;

import android.media.MediaCrypto;
import android.media.MediaFormat;
import android.os.Build;

import androidx.annotation.Nullable;
import androidx.media3.common.Format;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.container.NalUnitUtil;
import androidx.media3.decoder.DecoderInputBuffer;
import androidx.media3.exoplayer.DecoderReuseEvaluation;
import androidx.media3.exoplayer.ExoPlaybackException;
import androidx.media3.exoplayer.FormatHolder;
import androidx.media3.exoplayer.mediacodec.MediaCodecAdapter;
import androidx.media3.exoplayer.mediacodec.MediaCodecInfo;
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector;
import androidx.media3.exoplayer.mediacodec.MediaCodecUtil;
import androidx.media3.exoplayer.video.MediaCodecVideoRenderer;

import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/**
 * Media3'ün görüntü çözücü katmanı + Amlogic yongalı TV kutuları (Mi Stick 4K, Mi Box…) için çözücü yolları.
 *
 * Sorun: bu yongaların H.264 çözücüsü (OMX.amlogic.avc.decoder.awesome2) geçmeli (1080i) yayında birkaç kare çizip hata vermeden durur: ses gelir, görüntü
 * donar ya da yeşil kalır. Media3 hata görmediği için öteki çözücüye de geçmez. Çözücünün kurulum ayarı değişince davranışı da değişir; hangisinin çalıştığı
 * cihazın yazılımına bağlıdır. Bu yüzden eklentideki donma bekçisi yolları sırayla dener ve çalışanı yayın türüne göre hatırlar (IptvPlayerPlugin.nextPath).
 *
 * Ayrıca gerçek kare hızı (TS/HLS canlıda biçim bilgisinde yazmaz) ve çözücünün giren/çıkan kare sayısı ölçülür; Yayın bilgisinde görünür.
 */
@UnstableApi
final class LiveVideoRenderer extends MediaCodecVideoRenderer {
    interface Host {
        /** Bu yayın türünde (KIND_*) kullanılacak çözücü yolu (PATH_*). Oynatma iş parçacığında çağrılır. */
        int pathFor(int kind);

        /** Kare hızı ölçüldü. Oynatma iş parçacığında çağrılır. */
        void onRate(LiveVideoRenderer renderer, Format format, double fps);
    }

    static final int PATH_NORMAL = 0;
    static final int PATH_RESET = 1; // en büyük boyut yayından bir satır büyük bildirilir: çözücü geçmeli yayında kendini baştan kurar (ExoPlayer #5003)
    static final int PATH_PLAIN = 2; // en büyük boyut, girdi boyu ve öncelik hiç bildirilmez: çözücü uyarlanır kipe girmez
    static final int PATH_SOFT = 3;  // cihazın yazılım çözücüsü
    static final int PATHS = 4;

    static final int KIND_PLAIN = 0;
    static final int KIND_INTERLACED = 1;
    static final int KIND_UHD = 2;
    static final int KINDS = 3;

    private static final int FHD_PIXELS = 1920 * 1088;

    private final Host host;
    private final long[] times = new long[24]; // kare hızı ölçümü
    private int count = 0;
    private boolean rated = false;
    private Format format;
    private MediaCodecInfo opening; // kurulmakta olan çözücü

    private final long[] queued = new long[64]; // çözücüye verilen son karelerin zamanı
    private int queuedAt = 0;
    private int fixIndex = -1;  // zamanı düzeltilen kare (yeniden sorulduğunda aynı yanıt verilsin)
    private long fixRaw = 0;
    private long fixTo = 0;
    private long lastOutUs = Long.MIN_VALUE;

    private volatile int kind = KIND_PLAIN;
    private volatile int fed = 0;     // çözücüye giren kare
    private volatile int out = 0;     // çözücüden çıkan kare
    private volatile int fixed = 0;   // zamanı düzeltilen kare
    private volatile long waitUs = 0; // sırada bekleyen karenin gösterilmesine kalan süre (0: bekleyen yok)

    LiveVideoRenderer(Builder builder, Host host) {
        super(builder);
        this.host = host;
        Arrays.fill(queued, Long.MIN_VALUE);
    }

    static boolean isAmlogic(String decoder) {
        return decoder != null && decoder.toLowerCase(Locale.US).contains("amlogic");
    }

    static boolean isUhd(Format f) {
        return f != null && f.width > 0 && f.height > 0 && f.width * f.height > FHD_PIXELS;
    }

    /** H.264 yayın geçmeli (1080i/576i) kodlanabiliyor mu: SPS'teki frame_mbs_only_flag = 0. */
    static boolean isInterlaced(Format f) {
        if (f == null || !MimeTypes.VIDEO_H264.equals(f.sampleMimeType) || f.initializationData.isEmpty()) return false;
        byte[] sps = f.initializationData.get(0);
        int at = 0;
        while (at < sps.length && at < 4 && sps[at] == 0) at++;
        if (at < 2 || at + 4 >= sps.length || sps[at] != 1) return false;
        try {
            return !NalUnitUtil.parseSpsNalUnit(sps, at + 1, sps.length).frameMbsOnlyFlag;
        } catch (RuntimeException e) {
            return false; // bozuk başlık: düz yayın sayılır
        }
    }

    static int kindOf(Format f) {
        return isUhd(f) ? KIND_UHD : isInterlaced(f) ? KIND_INTERLACED : KIND_PLAIN;
    }

    int kind() {
        return kind;
    }

    /** "giren 48 · çıkan 5 · sıradaki kare +2,4 sn": çözücü mü durdu, kare mi bekletiliyor ayırt edilsin. */
    String flow() {
        String s = "giren " + fed + " · çıkan " + out;
        if (waitUs > 60_000) s += String.format(Locale.US, " · sıradaki kare +%.1f sn", waitUs / 1e6).replace('.', ',');
        if (fixed > 0) s += " · zamanı düzeltilen " + fixed;
        return s;
    }

    @Override
    protected DecoderReuseEvaluation onInputFormatChanged(FormatHolder holder) throws ExoPlaybackException {
        Format next = holder.format;
        if (format == null || next == null || next.width != format.width || next.height != format.height) {
            count = 0;
            rated = false;
        }
        format = next;
        kind = kindOf(next);
        return super.onInputFormatChanged(holder);
    }

    // Yazılım yolu: yalnız sorunlu yayın türünde ve yalnız Amlogic'te; çözücü yoksa sıra değişmez.
    @Override
    protected List<MediaCodecInfo> getDecoderInfos(MediaCodecSelector selector, Format f, boolean secure) throws MediaCodecUtil.DecoderQueryException {
        List<MediaCodecInfo> all = super.getDecoderInfos(selector, f, secure);
        if (all.isEmpty() || !isAmlogic(all.get(0).name) || host.pathFor(kindOf(f)) != PATH_SOFT) return all;
        List<MediaCodecInfo> sorted = new ArrayList<>(all.size());
        for (MediaCodecInfo i : all) if (i.softwareOnly) sorted.add(i);
        for (MediaCodecInfo i : all) if (!i.softwareOnly) sorted.add(i);
        return sorted;
    }

    @Override
    protected MediaCodecAdapter.Configuration getMediaCodecConfiguration(MediaCodecInfo info, Format f, @Nullable MediaCrypto crypto, float rate) {
        opening = info;
        fed = 0;
        out = 0;
        fixed = 0;
        waitUs = 0;
        fixIndex = -1;
        lastOutUs = Long.MIN_VALUE;
        Arrays.fill(queued, Long.MIN_VALUE);
        return super.getMediaCodecConfiguration(info, f, crypto, rate);
    }

    @Override
    protected MediaFormat getMediaFormat(Format f, String mime, CodecMaxValues max, float rate, boolean noPost, int tunnelingId) {
        MediaFormat m = super.getMediaFormat(f, mime, max, rate, noPost, tunnelingId);
        if (opening == null || !isAmlogic(opening.name)) return m;
        int path = host.pathFor(kindOf(f));
        if (path == PATH_RESET) {
            m.setInteger(MediaFormat.KEY_MAX_WIDTH, Math.max(1920, max.width));
            m.setInteger(MediaFormat.KEY_MAX_HEIGHT, (max.height + 15) / 16 * 16 + 1); // 1080 → 1089
        } else if (path == PATH_PLAIN && Build.VERSION.SDK_INT >= 29) {
            m.removeKey(MediaFormat.KEY_MAX_WIDTH);
            m.removeKey(MediaFormat.KEY_MAX_HEIGHT);
            m.removeKey(MediaFormat.KEY_MAX_INPUT_SIZE);
            m.removeKey(MediaFormat.KEY_OPERATING_RATE);
            m.removeKey(MediaFormat.KEY_PRIORITY);
        }
        return m;
    }

    // Amlogic'te açık çözücünün yüzeyi değiştirilmez, çözücü yeni yüzeyle baştan kurulur.
    @Override
    protected boolean codecNeedsSetOutputSurfaceWorkaround(String name) {
        return isAmlogic(name) || super.codecNeedsSetOutputSurfaceWorkaround(name);
    }

    @Override
    protected void onQueueInputBuffer(DecoderInputBuffer buffer) throws ExoPlaybackException {
        fed++;
        queued[queuedAt++ % queued.length] = buffer.timeUs;
        if (!rated) measure(buffer.timeUs);
        super.onQueueInputBuffer(buffer);
    }

    private void measure(long timeUs) {
        times[count++] = timeUs;
        if (count < times.length) return;
        count = 0;
        double rate = rateOf(times);
        if (rate <= 0) return; // zaman damgaları düzensiz: sonraki karelerle yeniden ölçülür
        rated = true;
        host.onRate(this, format, rate);
    }

    /** Kare zamanlarından (çözme sırasında, µs) saniyedeki kare; ölçülemezse 0. */
    static double rateOf(long[] decodeOrder) {
        long[] t = decodeOrder.clone();
        Arrays.sort(t);
        long[] gaps = new long[t.length];
        int n = 0;
        for (int i = 1; i < t.length; i++) {
            long g = t[i] - t[i - 1];
            if (g >= 4000 && g <= 200000) gaps[n++] = g; // aynı damgalı alanlar ve kopukluklar sayılmaz
        }
        if (n < t.length / 3) return 0;
        long[] g = Arrays.copyOf(gaps, n);
        Arrays.sort(g);
        return Math.round(1e7 / g[n / 2]) / 10.0;
    }

    @Override
    protected boolean processOutputBuffer(long positionUs, long elapsedRealtimeUs, @Nullable MediaCodecAdapter codec, @Nullable ByteBuffer buffer, int bufferIndex, int bufferFlags,
                                          int sampleCount, long timeUs, boolean decodeOnly, boolean last, Format f) throws ExoPlaybackException {
        if (timeUs != lastOutUs) {
            lastOutUs = timeUs;
            out++;
        }
        long t = timeUs;
        MediaCodecInfo info = getCodecInfo();
        if (info != null && isAmlogic(info.name) && getState() == STATE_STARTED) t = sane(bufferIndex, timeUs, positionUs);
        boolean done = super.processOutputBuffer(positionUs, elapsedRealtimeUs, codec, buffer, bufferIndex, bufferFlags, sampleCount, t, decodeOnly, last, f);
        waitUs = done ? 0 : Math.max(0, t - positionUs);
        return done;
    }

    // Çözücü, verilen karelerin hiçbirine ait olmayan ileri bir zaman uydurursa kare o ana dek bekletilir ve görüntü donar: sıradaki gerçek kare zamanı kullanılır.
    private long sane(int index, long timeUs, long positionUs) {
        if (index == fixIndex && timeUs == fixRaw) return fixTo;
        fixIndex = -1;
        if (timeUs - positionUs < 500_000) return timeUs;
        long next = Long.MAX_VALUE;
        for (long q : queued) {
            if (q == Long.MIN_VALUE) continue;
            if (Math.abs(q - timeUs) <= 2000) return timeUs; // gerçek bir karenin zamanı
            if (q > positionUs && q < next) next = q;
        }
        if (next > timeUs) next = positionUs;
        fixIndex = index;
        fixRaw = timeUs;
        fixTo = next;
        fixed++;
        return next;
    }
}
