import test from 'node:test';
import assert from 'node:assert/strict';
import * as X from '../www/js/xtream.js';

const cfg = { server: 'host.example:8080/', user: 'ali', pass: 'p@ss/1' };

test('sunucu adresi düzeltilir', () => {
  assert.equal(X.normalizeServer('host.example:8080/'), 'http://host.example:8080');
  assert.equal(X.normalizeServer('https://h.example/player_api.php?x=1'), 'https://h.example');
  assert.equal(X.normalizeServer(''), '');
});

test('get.php bağlantısından alanlar çıkarılır', () => {
  const r = X.parseXtreamLink('http://h.example:8080/get.php?username=u1&password=p2&type=m3u_plus&output=ts');
  assert.deepEqual(r, { server: 'http://h.example:8080', user: 'u1', pass: 'p2' });
  assert.equal(X.parseXtreamLink('abc'), null);
});

test('adresler kodlanır', () => {
  assert.equal(X.apiUrl(cfg, 'get_live_streams'), 'http://host.example:8080/player_api.php?username=ali&password=p%40ss%2F1&action=get_live_streams');
  assert.equal(X.liveUrl(cfg, 5), 'http://host.example:8080/live/ali/p%40ss%2F1/5.m3u8');
  assert.equal(X.movieUrl(cfg, 7, 'mkv'), 'http://host.example:8080/movie/ali/p%40ss%2F1/7.mkv');
  assert.equal(X.episodeUrl(cfg, 9, ''), 'http://host.example:8080/series/ali/p%40ss%2F1/9.mp4');
  assert.match(X.xmltvUrl(cfg), /xmltv\.php\?username=ali/);
});

test('kimlik doğrulama yanıtları', () => {
  assert.equal(X.checkAuth({}).ok, false);
  assert.equal(X.checkAuth({ user_info: { auth: 0 } }).ok, false);
  assert.match(X.checkAuth({ user_info: { auth: 1, status: 'Expired' } }).reason, /süre/);
  const ok = X.checkAuth({ user_info: { auth: '1', status: 'Active', exp_date: '1900000000', max_connections: '2' } });
  assert.equal(ok.ok, true);
  assert.equal(ok.maxConnections, 2);
  assert.equal(ok.expires, 1900000000000);
});

test('canlı, film, dizi eşlemesi', () => {
  const cats = [{ category_id: '1', category_name: 'Ulusal' }];
  const live = X.mapLive([{ stream_id: 10, name: ' TRT 1 ', stream_icon: 'i.png', category_id: '1', epg_channel_id: 'trt1', num: 3, tv_archive: 1, tv_archive_duration: '3' }], cats);
  assert.deepEqual(live[0], { id: 'x10', streamId: '10', kind: 'live', name: 'TRT 1', logo: 'i.png', group: 'Ulusal', tvgId: 'trt1', num: 3, archive: true, archiveDays: 3, added: 0 });
  assert.equal(X.mapLive([{ stream_id: 11, name: 'A', category_id: '1' }], cats)[0].archiveDays, 0, 'arşiv süresi bildirilmeyen kanalda 0');
  const vod = X.mapVod([{ stream_id: 4, name: 'Film', container_extension: 'mkv', category_id: '9', rating_5based: '3.5' }], []);
  assert.equal(vod[0].ext, 'mkv');
  assert.equal(vod[0].rating, 3.5);
  const ser = X.mapSeries([{ series_id: 2, name: 'Dizi', cover: 'c.jpg', category_id: '1' }], cats);
  assert.equal(ser[0].group, 'Ulusal');
  assert.equal(X.mapLive(null, null).length, 0);
  assert.equal(X.mapLive([{ stream_id: 12, name: 'B', category_id: '1', added: '1700000000' }], cats)[0].added, 1700000000, 'eklenme zamanı (yeni eklenenler sıralaması)');
});

test('dizi bilgisi: nesne ve dizi biçimindeki sezonlar', () => {
  const ep = (id, n) => ({ id, title: 'B' + n, episode_num: n, container_extension: 'mkv', info: { duration_secs: 2400 } });
  const a = X.mapSeriesInfo({ info: { plot: 'P' }, episodes: { 2: [ep(5, 1)], 1: [ep(2, 2), ep(1, 1)] } });
  assert.deepEqual(a.seasons.map((s) => s.season), [1, 2]);
  assert.deepEqual(a.seasons[0].episodes.map((e) => e.episodeId), ['1', '2']);
  assert.equal(a.seasons[0].episodes[0].durationSec, 2400);
  const b = X.mapSeriesInfo({ episodes: [[ep(1, 1)], [ep(2, 1)]] });
  assert.deepEqual(b.seasons.map((s) => s.season), [1, 2]);
});

test('kısa rehber base64 çözülür', () => {
  const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
  const r = X.mapShortEpg({
    epg_listings: [
      { title: b64('Akşam Haberleri'), description: b64('Güncel'), start_timestamp: '200', stop_timestamp: '300' },
      { title: b64('İlk'), description: '', start_timestamp: '100', stop_timestamp: '200' },
    ],
  });
  assert.deepEqual(r.map((e) => e.t), ['İlk', 'Akşam Haberleri']);
  assert.equal(r[1].d, 'Güncel');
  assert.equal(r[0].s, 100000);
});

test('sunucu listelerinde null/bozuk öğe olsa da çökmez, geçerli öğeler alınır', () => {
  const live = X.mapLive([null, { stream_id: 7, name: 'A', category_id: 1 }, 5, 'x'], [null, { category_id: 1, category_name: 'Spor' }]);
  assert.equal(live.length, 1);
  assert.equal(live[0].group, 'Spor');
  assert.equal(X.mapVod([undefined, { stream_id: 1, name: 'F' }], null).length, 1);
  assert.equal(X.mapSeries([null], []).length, 0);
  assert.equal(X.mapShortEpg({ epg_listings: [null, { start_timestamp: 1, stop_timestamp: 2, title: '' }] }).length, 1);
  const info = X.mapSeriesInfo({ episodes: { 1: [null, { id: 3, episode_num: 1, title: 'B' }] } });
  assert.equal(info.seasons[0].episodes.length, 1);
});

test('hesap doğrulama: auth true olarak gelen paneller de kabul edilir; user_info nesne değilse hata', () => {
  assert.equal(X.checkAuth({ user_info: { auth: true, status: 'Active' } }).ok, true);
  assert.equal(X.checkAuth({ user_info: { auth: 0 } }).ok, false);
  assert.equal(X.checkAuth({ user_info: 'x' }).ok, false);
});

test('arşiv adresi sunucunun saat dilimiyle kurulur', () => {
  const t = Date.UTC(2026, 10, 9, 12, 5); // 12:05 UTC
  assert.equal(X.archiveStamp(t, 'UTC'), '2026-11-09:12-05');
  assert.equal(X.archiveStamp(t, 'Europe/Istanbul'), '2026-11-09:15-05');
  assert.equal(X.archiveStamp(t, 'Bozuk/Zaman'), X.archiveStamp(t, ''), 'geçersiz saat dilimi cihaz saatine düşer');
  const cfg = { server: 'http://h:8080', user: 'u', pass: 'p w' };
  assert.equal(X.timeshiftUrl(cfg, '10', t, 45, 'UTC'), 'http://h:8080/timeshift/u/p%20w/45/2026-11-09:12-05/10.ts');
  assert.equal(X.timeshiftUrl(cfg, '10', t, 0.2, 'UTC', 'm3u8'), 'http://h:8080/timeshift/u/p%20w/1/2026-11-09:12-05/10.m3u8');
  assert.equal(X.checkAuth({ user_info: { auth: 1, status: 'Active' }, server_info: { timezone: 'Europe/Istanbul' } }).timezone, 'Europe/Istanbul');
});

test('arşiv rehberi: has_archive işaretli programlar', () => {
  const b64 = (s) => Buffer.from(s).toString('base64');
  const r = X.mapArchiveEpg({ epg_listings: [
    { title: b64('Akşam Haberleri'), description: b64('özet'), start_timestamp: '2000', stop_timestamp: '5600', has_archive: 1 },
    { title: b64('Gece'), start_timestamp: '1000', stop_timestamp: '2000', has_archive: 0 },
    null,
  ] });
  assert.equal(r.length, 2);
  assert.equal(r[0].t, 'Gece');
  assert.equal(r[0].archive, false);
  assert.equal(r[1].archive, true);
  assert.equal(r[1].s, 2000000);
  assert.equal(r[1].t, 'Akşam Haberleri', 'Türkçe harfler doğru çözülür');
  assert.equal(r[1].d, 'özet');
});

test('arşiv rehberi: aralık verilince yalnız o aralığa değen programlar çözülür', () => {
  const cozulen = [];
  const b64 = (s) => {
    const k = Buffer.from(s).toString('base64');
    return { toString: () => (cozulen.push(s), k) };
  };
  const r = X.mapArchiveEpg({ epg_listings: [
    { title: b64('Dün'), start_timestamp: '100', stop_timestamp: '900' },
    { title: b64('Gece yarısını aşan'), start_timestamp: '900', stop_timestamp: '1100' },
    { title: b64('Bugün'), start_timestamp: '1500', stop_timestamp: '1800' },
    { title: b64('Yarın'), start_timestamp: '2000', stop_timestamp: '2500' },
  ] }, [1000000, 2000000]);
  assert.deepEqual(r.map((p) => p.t), ['Gece yarısını aşan', 'Bugün']);
  assert.deepEqual(cozulen, ['Gece yarısını aşan', 'Bugün'], 'aralık dışındakiler çözülmez');
});

test('geniş arka plan: backdrop_path dizi ya da metin gelebilir, geçersiz adres alınmaz', () => {
  assert.equal(X.firstUrl(['', 'ftp://x', 'https://i.example/b1.jpg', 'https://i.example/b2.jpg']), 'https://i.example/b1.jpg');
  assert.equal(X.firstUrl('http://i.example/b.jpg'), 'http://i.example/b.jpg');
  assert.equal(X.firstUrl([]), '');
  assert.equal(X.firstUrl(undefined), '');
  assert.equal(X.firstUrl([null, 5, 'javascript:alert(1)']), '');
  const ser = X.mapSeries([{ series_id: 2, name: 'Dizi', cover: 'c.jpg', backdrop_path: ['https://i.example/s.jpg'] }], []);
  assert.equal(ser[0].backdrop, 'https://i.example/s.jpg');
  assert.equal(X.mapSeries([{ series_id: 3, name: 'D' }], [])[0].backdrop, '');
  const info = X.mapVodInfo({ info: { plot: 'P', movie_image: 'm.jpg', backdrop_path: ['https://i.example/v.jpg'] } });
  assert.equal(info.backdrop, 'https://i.example/v.jpg');
  assert.equal(info.logo, 'm.jpg');
  assert.equal(X.mapVodInfo({ info: { movie_image: 'm.jpg' } }).backdrop, '');
});

test('sağlayıcı fragmanı ve özgün ad: youtube_trailer kimlik ya da adres olabilir; yoksa boş; o_name film ayrıntısında', () => {
  const v = X.mapVodInfo({ info: { youtube_trailer: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', o_name: ' The Original ' } });
  assert.equal(v.trailer, 'dQw4w9WgXcQ');
  assert.equal(v.originalName, 'The Original');
  assert.equal(X.mapVodInfo({ info: { youtube_trailer: 'dQw4w9WgXcQ', original_name: 'Orig' } }).originalName, 'Orig');
  assert.equal(X.mapVodInfo({ info: { youtube_trailer: 'geçersiz' } }).trailer, '');
  assert.equal(X.mapVodInfo({}).trailer, '');
  assert.equal(X.mapSeriesInfo({ info: { youtube_trailer: 'dQw4w9WgXcQ' }, episodes: {} }).trailer, 'dQw4w9WgXcQ');
  assert.equal(X.mapSeriesInfo({ episodes: {} }).trailer, '');
  assert.equal(X.mapSeries([{ series_id: 4, name: 'D', youtube_trailer: 'https://youtu.be/dQw4w9WgXcQ' }], [])[0].trailer, 'dQw4w9WgXcQ');
  assert.equal(X.mapSeries([{ series_id: 5, name: 'D' }], [])[0].trailer, '');
});

test('dosya bilgisi: kare hızı (binde fps) ve sağlayıcının altyazı alanları (tanı ve altyazı hız uyumu için)', () => {
  assert.equal(X.kareHizi({ video: { avg_frame_rate: '24000/1001' } }), 23976);
  assert.equal(X.kareHizi({ video: { r_frame_rate: '25/1' } }), 25000);
  assert.equal(X.kareHizi({ video: { avg_frame_rate: '0/0', r_frame_rate: '30000/1001' } }), 29970);
  assert.equal(X.kareHizi({ video: [] }), 0);
  assert.equal(X.kareHizi({}), 0);
  const vi = X.mapVodInfo({ info: { name: 'Film', video: { avg_frame_rate: '25/1' }, subtitles: [{ lang: 'tr', url: 'http://s/x.srt' }], audio: { subtitle: '' } }, movie_data: { stream_id: 4, sub_list: [] } });
  assert.equal(vi.fps, 25000);
  assert.deepEqual(vi.altyaziAlanlari, ['info.subtitles=[{"lang":"tr","url":"http://s/x.srt"}]'], 'boş alanlar (sub_list: [], subtitle: "") yazılmaz');
  const si = X.mapSeriesInfo({ episodes: { 1: [{ id: 7, episode_num: 1, info: { video: { r_frame_rate: '24000/1001' } }, subtitles: [] }] } });
  assert.equal(si.seasons[0].episodes[0].fps, 23976);
  assert.deepEqual(si.seasons[0].episodes[0].altyaziAlanlari, []);
  assert.deepEqual(X.mapVodInfo({ info: {} }).altyaziAlanlari, []);
});

test('bağlantı durumu: kaç cihaz izliyor / en çok kaç; sınır doluysa işaretlenir; bilgi yoksa null', () => {
  const a = X.checkAuth({ user_info: { auth: 1, status: 'Active', max_connections: '2', active_cons: '2' } });
  assert.equal(a.maxConnections, 2);
  assert.equal(a.activeConnections, 2);
  assert.equal(X.checkAuth({ user_info: { auth: 1, max_connections: '2' } }).activeConnections, null, 'sağlayıcı vermiyorsa bilinmiyor');
  assert.equal(X.checkAuth({ user_info: { auth: 1, max_connections: '2', active_cons: 0 } }).activeConnections, 0);
  assert.deepEqual(X.connText({ active: 2, max: 2 }), { text: '2/2 kullanımda', full: true });
  assert.deepEqual(X.connText({ active: 1, max: 3 }), { text: '1/3 kullanımda', full: false });
  assert.equal(X.connText({ active: null, max: 2 }), null);
  assert.equal(X.connText(null), null);
});
