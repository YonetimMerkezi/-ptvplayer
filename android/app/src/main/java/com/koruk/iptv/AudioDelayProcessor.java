package com.koruk.iptv;

import androidx.media3.common.C;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.audio.BaseAudioProcessor;

import java.nio.ByteBuffer;

/**
 * Ses senkronu: sesi görüntüye göre geciktirir (+) ya da öne alır (−). Doğrusal PCM sesle çalışır (16/24/32 bit ve float:
 * sessizlik hepsinde sıfır bayttır); kodlu ya da 8 bit sesde etkisiz kalır (ses olduğu gibi geçer). Değer her sarmada (flush)
 * yeniden okunur, bu yüzden oynarken değiştirildiğinde bir sarma ile anında uygulanır. Hesap AudioDelay'dedir.
 * Tanı alanları (encodingName, rate, flushes, queued, applied) ses senkronu penceresinde hattın gerçek durumunu göstermek içindir.
 */
final class AudioDelayProcessor extends BaseAudioProcessor {
    private volatile int delayMs;
    private final AudioDelay core = new AudioDelay();
    private int sampleRate = 0;
    private int bytesPerFrame = 0;
    private volatile boolean configured = false;
    private volatile boolean active = false;
    private volatile int cfgEncoding = -1;
    private volatile int cfgRate = 0;
    private volatile int flushCount = 0;
    private volatile int queuedSinceFlush = 0;
    private volatile int appliedMs = 0;

    AudioDelayProcessor(int delayMs) {
        this.delayMs = delayMs;
    }

    void setDelayMs(int ms) {
        delayMs = ms;
    }

    static boolean isLinearPcm(int encoding) {
        return encoding == C.ENCODING_PCM_16BIT
                || encoding == C.ENCODING_PCM_16BIT_BIG_ENDIAN
                || encoding == C.ENCODING_PCM_24BIT
                || encoding == C.ENCODING_PCM_32BIT
                || encoding == C.ENCODING_PCM_FLOAT;
    }

    static String nameOf(int encoding) {
        if (encoding == C.ENCODING_PCM_16BIT) return "PCM 16 bit";
        if (encoding == C.ENCODING_PCM_16BIT_BIG_ENDIAN) return "PCM 16 bit BE";
        if (encoding == C.ENCODING_PCM_24BIT) return "PCM 24 bit";
        if (encoding == C.ENCODING_PCM_32BIT) return "PCM 32 bit";
        if (encoding == C.ENCODING_PCM_FLOAT) return "PCM float";
        if (encoding == C.ENCODING_PCM_8BIT) return "PCM 8 bit";
        if (encoding == -1) return "?";
        return "kodlu (" + encoding + ")";
    }

    boolean isConfigured() {
        return configured;
    }

    boolean isFormatActive() {
        return active;
    }

    String encodingName() {
        return nameOf(cfgEncoding);
    }

    int rate() {
        return cfgRate;
    }

    int flushes() {
        return flushCount;
    }

    int queued() {
        return queuedSinceFlush;
    }

    int applied() {
        return appliedMs;
    }

    @Override
    protected AudioProcessor.AudioFormat onConfigure(AudioProcessor.AudioFormat input) {
        configured = true;
        cfgEncoding = input.encoding;
        cfgRate = input.sampleRate;
        if (!isLinearPcm(input.encoding)) {
            active = false;
            return AudioProcessor.AudioFormat.NOT_SET;
        }
        active = true;
        sampleRate = input.sampleRate;
        bytesPerFrame = input.bytesPerFrame;
        return input;
    }

    @Override
    protected void onFlush() {
        appliedMs = delayMs;
        flushCount++;
        queuedSinceFlush = 0;
        core.reset(delayMs, sampleRate, bytesPerFrame);
    }

    @Override
    public void queueInput(ByteBuffer input) {
        if (!input.hasRemaining()) return;
        queuedSinceFlush++;
        int size = core.prepare(input);
        if (size == 0) return;
        ByteBuffer out = replaceOutputBuffer(size);
        core.write(input, out);
        out.flip();
    }
}
