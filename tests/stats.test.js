import test from 'node:test';
import assert from 'node:assert/strict';
import { fmtBps, fmtBuffer, codecName, bufferLevel, statsRows, targetKind, isSoftwareDecoder, fmtRate, channelLabel } from '../www/js/stats.js';

test('bit hızı: Mb/sn ve kb/sn, geçersizde boş', () => {
  assert.equal(fmtBps(4_500_000), '4,5 Mb/sn');
  assert.equal(fmtBps(12_000_000), '12 Mb/sn');
  assert.equal(fmtBps(640_000), '640 kb/sn');
  assert.equal(fmtBps(0), '');
  assert.equal(fmtBps(undefined), '');
});

test('tampon süresi saniye olarak yazılır', () => {
  assert.equal(fmtBuffer(12400), '12,4 sn');
  assert.equal(fmtBuffer(30), '0 sn');
  assert.equal(fmtBuffer(-1), '');
  assert.equal(fmtBuffer(undefined), '');
});

test('codec adları okunur hale gelir', () => {
  assert.equal(codecName('avc1.64001f'), 'H.264');
  assert.equal(codecName('hvc1.1.6.L93.B0'), 'H.265');
  assert.equal(codecName('', 'video/hevc'), 'H.265');
  assert.equal(codecName('mp4a.40.2'), 'AAC');
  assert.equal(codecName('', 'audio/ac3'), 'AC3');
  assert.equal(codecName('ec-3'), 'E-AC3');
  assert.equal(codecName('', 'video/x-foo'), 'x-foo');
  assert.equal(codecName(''), '');
});

test('tampon düzeyi canlıda 3 sn altı düşük, 10 sn üstü bol', () => {
  assert.equal(bufferLevel(1000), 'low');
  assert.equal(bufferLevel(5000), 'ok');
  assert.equal(bufferLevel(12000), 'good');
  assert.equal(bufferLevel(12000, false), 'ok');
  assert.equal(bufferLevel(undefined), '');
});

test('satırlar: durum, yayın türü, görüntü, bit hızı, bağlantı, tampon, düşen kare', () => {
  const st = { status: 'playing', reconnect: 2, live: true, idx: 1, targets: [{ url: 'http://h.tv:8080/live/u/p/3.m3u8', mime: 'hls' }, { url: 'http://h.tv:8080/live/u/p/3.ts', mime: 'ts' }] };
  const rows = statsRows(st, { width: 1920, height: 1080, fps: 25, videoCodec: 'avc1.640028', videoBps: 4_200_000, audioBps: 128_000, audioCodec: 'mp4a.40.2', bandwidthBps: 18_000_000, bufferMs: 8200, dropped: 12, rendered: 988 });
  const get = (k) => rows.find((r) => r.k === k);
  assert.equal(get('Durum').v, 'Oynuyor · yeniden bağlanma 2');
  assert.equal(get('Yayın').v, 'MPEG-TS · h.tv:8080 · adres 2/2');
  assert.equal(get('Görüntü').v, '1920×1080 · 25 k/sn · H.264');
  assert.equal(get('Bit hızı').v, 'görüntü 4,2 Mb/sn · ses 128 kb/sn');
  assert.equal(get('Ses').v, 'AAC');
  assert.equal(get('Bağlantı hızı').v, '18 Mb/sn (tahmini)');
  assert.deepEqual([get('Tampon').v, get('Tampon').level], ['8,2 sn', 'ok']);
  assert.equal(get('Düşen kare').v, '12 (%1,2)');
});

test('ölçüm yoksa yalnız durum ve yayın satırı; yedek kanal belirtilir', () => {
  const st = { status: 'buffering', reconnect: 0, idx: 1, targets: [{ url: 'http://a/1.m3u8', mime: 'hls' }, { url: 'http://b/2.m3u8', mime: 'hls', alt: 'Kanal HD' }] };
  const rows = statsRows(st, null);
  assert.deepEqual(rows.map((r) => r.k), ['Durum', 'Yayın']);
  assert.match(rows[1].v, /yedek kanal \(Kanal HD\)/);
  assert.deepEqual(statsRows(null, null).map((r) => r.k), ['Durum']);
});

test('adres biçimi: HLS, MPEG-TS, yedek kanal; bilinmeyen boş', () => {
  assert.equal(targetKind({ url: 'http://h/live/1.m3u8', mime: 'hls' }), 'HLS');
  assert.equal(targetKind({ url: 'http://h/live/1.ts?x=1', mime: 'auto' }), 'MPEG-TS');
  assert.equal(targetKind({ url: 'http://h/x', alt: 'Yedek' }), 'yedek kanal (Yedek)');
  assert.equal(targetKind({ url: 'http://h/x', mime: 'auto' }), '');
  assert.equal(targetKind(undefined), '');
});

test('çözücü adı: google/android yazılım, üreticiler donanım', () => {
  for (const n of ['OMX.google.h264.decoder', 'c2.android.avc.decoder', 'c2.google.hevc.decoder', 'OMX.ffmpeg.sw.decoder']) assert.equal(isSoftwareDecoder(n), true, n);
  for (const n of ['OMX.MTK.VIDEO.DECODER.AVC', 'c2.mtk.hevc.decoder', 'OMX.amlogic.avc.decoder.awesome', 'c2.qti.avc.decoder', '']) assert.equal(isSoftwareDecoder(n), false, n);
});

test('satırlar: çözücü, uyumlu mod ve olay kaydı (ilk olaya göre saniye, son 7 satır)', () => {
  const st = { status: 'buffering', reconnect: 2, live: true, idx: 0, targets: [{ url: 'http://h/1.ts', mime: 'ts' }], log: Array.from({ length: 9 }, (_, i) => ({ t: 1000 + i * 1500, text: `olay ${i}` })) };
  const rows = statsRows(st, { decoder: 'OMX.google.h264.decoder', compat: true, dropped: 0, rendered: 0 });
  const get = (k) => rows.filter((r) => r.k === k).map((r) => r.v);
  assert.deepEqual(get('Çözücü'), ['OMX.google.h264.decoder · yazılım']);
  assert.match(get('Mod')[0], /^Uyumlu/);
  const ev = rows.slice(rows.findIndex((r) => r.k === 'Olaylar'));
  assert.equal(ev.length, 7, 'son 7 olay');
  assert.deepEqual([ev[0].k, ev[1].k], ['Olaylar', ''], 'başlık yalnız ilk satırda');
  assert.equal(ev[0].v, '+3,0 sn · olay 2');
  assert.equal(ev[6].v, '+12,0 sn · olay 8');
  const none = statsRows({ status: 'playing', targets: [], idx: 0 }, {});
  assert.ok(!none.some((r) => ['Çözücü', 'Mod', 'Olaylar'].includes(r.k)), 'veri yokken bu satırlar çıkmaz');
});

test('ses: biçim satırı (kodek · örnekleme · kanal), ses çözücüsü ve kesinti sayacı; bit hızı yoksa "Bit hızı" satırı çıkmaz', () => {
  const st = { status: 'playing', live: false };
  const get = (rows, k) => rows.find((r) => r.k === k);
  // bit hızı bildirilmeyen kapsayıcı (ör. MKV): satır etiketi yalnızca kodeği "bit hızı" diye göstermemeli
  const a = statsRows(st, { audioCodec: 'mp4a.40.2', audioRate: 48000, audioChannels: 2, audioDecoder: 'c2.android.aac.decoder', audioUnderruns: 0, audioGapMs: 0 });
  assert.equal(get(a, 'Bit hızı'), undefined);
  assert.equal(get(a, 'Ses').v, 'AAC · 48 kHz · stereo');
  assert.equal(get(a, 'Ses çözücü').v, 'c2.android.aac.decoder · yazılım');
  assert.deepEqual([get(a, 'Ses kesintisi').v, get(a, 'Ses kesintisi').level], ['Yok', 'good']);
  const b = statsRows(st, { audioCodec: 'ac-3', audioRate: 44100, audioChannels: 6, audioDecoder: 'OMX.MTK.AUDIO.DECODER.AC3', audioUnderruns: 7, audioGapMs: 183.6 });
  assert.equal(get(b, 'Ses').v, 'AC3 · 44,1 kHz · 5.1');
  assert.equal(get(b, 'Ses çözücü').v, 'OMX.MTK.AUDIO.DECODER.AC3 · donanım');
  assert.deepEqual([get(b, 'Ses kesintisi').v, get(b, 'Ses kesintisi').level], ['7 kez · en uzun boşluk 184 ms', 'low']);
  // eski sürümden/web motorundan gelen ölçümde ses alanları yoksa bu satırlar hiç eklenmez
  const c = statsRows(st, { width: 1280, height: 720 });
  assert.deepEqual(['Ses', 'Ses çözücü', 'Ses kesintisi'].map((k) => get(c, k)), [undefined, undefined, undefined]);
  assert.equal(fmtRate(48000), '48 kHz');
  assert.equal(fmtRate(22050), '22,1 kHz');
  assert.equal(fmtRate(0), '');
  assert.deepEqual([1, 2, 6, 8, 4, 0].map(channelLabel), ['mono', 'stereo', '5.1', '7.1', '4 ch', '']);
});

test('satırlar: geçmeli yayın "1080i", çözücü yolu, kare akışı ve ekran katmanı yalnız bildirildiyse görünür', () => {
  const st = { status: 'playing', live: true, targets: [{ url: 'http://a.b/1.m3u8', mime: 'hls' }], idx: 0 };
  const v = (raw, k) => (statsRows(st, raw).find((r) => r.k === k) || {}).v;
  const raw = { width: 1920, height: 1080, interlaced: true, fps: 25, videoMime: 'video/avc', decoder: 'OMX.amlogic.avc.decoder.awesome2', path: 'boyut sıfırlama', flow: 'giren 48 · çıkan 5', rendered: 5, dropped: 0, layer: 'direct' };
  assert.equal(v(raw, 'Görüntü'), '1920×1080i · 25 k/sn · H.264');
  assert.equal(v(raw, 'Çözücü'), 'OMX.amlogic.avc.decoder.awesome2 · donanım · yol: boyut sıfırlama');
  assert.equal(v(raw, 'Kare akışı'), 'giren 48 · çıkan 5 · çizilen 5');
  assert.equal(v(raw, 'Ekran katmanı'), 'Doğrudan (video katmanı)');
  assert.equal(v({ width: 1280, height: 720 }, 'Görüntü'), '1280×720');
  assert.equal(v({ width: 1280, height: 720 }, 'Kare akışı'), undefined);
  assert.equal(v({}, 'Ekran katmanı'), undefined);
});
