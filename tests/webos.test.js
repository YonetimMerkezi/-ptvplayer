// LG webOS sürümü (webos/): saf modüller (tuşlar, depo, ağ yolu seçimi, veri sağlayıcılar), TV içi JS servisi ve paket tutarlılığı.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { actionOf, rakam } from '../webos/src/keys.js';
import { createStore, bellekDepo } from '../webos/src/store.js';
import { createNet, AgHatasi } from '../webos/src/net.js';
import { createProvider, ara } from '../webos/src/data.js';
import { SERVIS } from '../webos/src/luna.js';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const w = (...p) => join(kok, 'webos', ...p);
const oku = (...p) => readFileSync(w(...p), 'utf8');
const require = createRequire(import.meta.url);

test('keys: LG kumanda tuşları doğru eyleme çevrilir', () => {
  assert.equal(actionOf(461), 'back');
  assert.equal(actionOf(13), 'ok');
  assert.equal(actionOf(37), 'left');
  assert.equal(actionOf(403), 'red');
  assert.equal(actionOf(404), 'green');
  assert.equal(actionOf(405), 'yellow');
  assert.equal(actionOf(406), 'blue');
  assert.equal(actionOf(427), 'chup');
  assert.equal(actionOf(428), 'chdown');
  assert.equal(actionOf(53), 'num5');
  assert.equal(actionOf(101), 'num5');
  assert.equal(actionOf(65), null);
  assert.equal(rakam('num7'), 7);
  assert.equal(rakam('ok'), -1);
});

test('store: kaynak, favori, son izlenen ve ayarlar kalıcıdır', () => {
  const depo = bellekDepo();
  let s = createStore(depo);
  assert.equal(s.active(), null);
  const a = s.addSource({ type: 'xtream', name: 'A', server: 'http://x', user: 'u', pass: 'p' });
  const b = s.addSource({ type: 'm3u', name: 'B', url: 'http://x/l.m3u' });
  assert.equal(s.active().id, b.id, 'son eklenen etkin olur');
  s.setActive(a.id);
  assert.equal(s.active().name, 'A');
  s.setActive('yok');
  assert.equal(s.active().name, 'A', 'olmayan kimlik yok sayılır');

  assert.equal(s.toggleFav(a.id, { id: 'l1', kind: 'live', name: 'Kanal' }), true);
  assert.equal(s.isFav(a.id, 'l1'), true);
  assert.equal(s.isFav(b.id, 'l1'), false, 'favoriler kaynağa özeldir');
  s.touch(a.id, { id: 'm1', kind: 'movie', name: 'Film' }, 61000.7, 7200000);
  assert.deepEqual(s.posOf(a.id, 'm1'), { pos: 61000, dur: 7200000 });
  assert.deepEqual(s.posOf(a.id, 'yok'), { pos: 0, dur: 0 });
  s.setSetting('netMode', 'service');

  s = createStore(depo); // yeniden aç
  assert.equal(s.active().name, 'A');
  assert.equal(s.isFav(a.id, 'l1'), true);
  assert.equal(s.posOf(a.id, 'm1').pos, 61000);
  assert.equal(s.setting('netMode', 'auto'), 'service');
  assert.equal(s.setting('yok', 'varsayılan'), 'varsayılan');

  assert.equal(s.toggleFav(a.id, { id: 'l1' }), false, 'ikinci basış favoriden çıkarır');
  s.clearRecents(a.id);
  assert.equal(s.recents(a.id).length, 0);
  s.removeSource(a.id);
  assert.equal(s.active().id, b.id, 'etkin kaynak silinince diğeri etkin olur');
  assert.equal(s.favs(a.id).length, 0);
  s.removeSource(b.id);
  assert.equal(s.active(), null);
});

test('store: son izlenenler tekrarsız, en yeni başta, üst sınırlı; bozuk depo çökertmez', () => {
  const s = createStore(bellekDepo());
  const src = s.addSource({ type: 'm3u', name: 'x', url: 'http://x' });
  for (let i = 0; i < 80; i++) s.touch(src.id, { id: 'i' + i, name: 'n' + i, kind: 'movie' }, 1000, 5000);
  s.touch(src.id, { id: 'i10', name: 'n10', kind: 'movie' }, 9000, 5000);
  const r = s.recents(src.id);
  assert.equal(r.length, 60);
  assert.equal(r[0].item.id, 'i10');
  assert.equal(r.filter((x) => x.item.id === 'i10').length, 1);
  const bozuk = bellekDepo();
  bozuk.setItem('iptv.webos.v1', '{bozuk json');
  assert.equal(createStore(bozuk).active(), null);
});

test('net: otomatik modda önce doğrudan, ağ/CORS hatasında TV servisi; öğrenilen yol öne alınır', async () => {
  const cagri = [];
  const tas = {
    hasService: () => true,
    direct: async (u) => {
      cagri.push('direct');
      throw new AgHatasi('CORS', 0);
    },
    service: async (u) => {
      cagri.push('service');
      return '{"a":1}';
    },
  };
  const n = createNet({ ayar: () => 'auto', taşıyıcı: tas });
  assert.deepEqual(await n.json('http://h:80/x'), { a: 1 });
  assert.deepEqual(cagri, ['direct', 'service']);
  cagri.length = 0;
  await n.get('http://h:80/y');
  assert.deepEqual(cagri, ['service'], 'öğrenilen yol ilk denenir');
  assert.equal(n.ogrenilen['h:80'], 'service');
});

test('net: gerçek HTTP hatası yedeğe geçmez; geçersiz JSON anlaşılır hata verir; servis yoksa yalnız doğrudan', async () => {
  const cagri = [];
  const n1 = createNet({
    ayar: () => 'auto',
    taşıyıcı: {
      hasService: () => true,
      direct: async () => {
        cagri.push('d');
        throw new AgHatasi('Sunucu 404 döndürdü', 404);
      },
      service: async () => {
        cagri.push('s');
        return 'x';
      },
    },
  });
  await assert.rejects(() => n1.get('http://a/b'), (e) => e.status === 404);
  assert.deepEqual(cagri, ['d']);

  const n2 = createNet({ ayar: () => 'direct', taşıyıcı: { hasService: () => true, direct: async () => '<html>', service: async () => assert.fail('çağrılmamalı') } });
  await assert.rejects(() => n2.json('http://a/b'), /geçerli bir yanıt/);

  const n3 = createNet({ ayar: () => 'auto', taşıyıcı: { hasService: () => false, direct: async () => { throw new AgHatasi('Bağlanılamadı', 0); }, service: async () => assert.fail('servis yok') } });
  await assert.rejects(() => n3.get('http://a/b'), /Bağlanılamadı/);

  const n4 = createNet({ ayar: () => 'service', taşıyıcı: { hasService: () => true, direct: async () => assert.fail('doğrudan kapalı'), service: async () => 'tamam' } });
  assert.equal(await n4.get('http://a/b'), 'tamam');
});

const CFG = { type: 'xtream', name: 'T', server: 'http://srv:8000', user: 'u', pass: 'p' };

test('data/xtream: kategori, öğe, adres üretimi ve bellek önbelleği', async () => {
  const urls = [];
  const net = {
    json: async (url) => {
      urls.push(url);
      if (url.includes('action=get_live_categories')) return [{ category_id: '5', category_name: 'Haber' }, null, { category_id: '6' }];
      if (url.includes('action=get_live_streams')) return [{ num: 1, name: 'Kanal A', stream_id: 11, category_id: '5' }, { num: 2, name: 'Kanal B', stream_id: 12, category_id: '6' }];
      if (url.includes('action=get_vod_streams')) return [{ name: 'Film', stream_id: 7, container_extension: 'mkv', category_id: '1' }];
      if (url.includes('action=get_vod_categories')) return [{ category_id: '1', category_name: 'Dram' }];
      return { user_info: { auth: 1, status: 'Active' } };
    },
    // liste yanıtları ham metin olarak alınır (ayrıştırma işçide/ana parçada yapılır); gerçek net ikisini de sağlar
    get: async (url) => JSON.stringify(await net.json(url)),
  };
  const p = createProvider(CFG, net);
  assert.equal(p.type, 'xtream');
  assert.equal((await p.auth()).ok, true);
  const cats = await p.categories('live');
  assert.deepEqual(cats.map((c) => c.name), ['Haber', 'Diğer'], 'null kategori atlanır, adsız “Diğer” olur');
  const l = await p.items('live', '5');
  assert.equal(l.length >= 1, true);
  assert.equal(l[0].kind, 'live');
  assert.equal(p.urlFor(l[0], 'm3u8'), 'http://srv:8000/live/u/p/11.m3u8');
  assert.equal(p.urlFor(l[0], 'ts'), 'http://srv:8000/live/u/p/11.ts');
  const f = (await p.items('movie', '1'))[0];
  assert.equal(p.urlFor(f), 'http://srv:8000/movie/u/p/7.mkv');
  const once = urls.length;
  await p.categories('live');
  await p.items('live', '5');
  assert.equal(urls.length, once, 'aynı istek tekrarlanmaz');
  const bul = await ara(p, 'kanal b', 10);
  assert.deepEqual(bul.map((x) => x.name), ['Kanal B']);
});

test('data/xtream: istek başarısız olunca önbellek zehirlenmez, yeniden denenir', async () => {
  let n = 0;
  const net = { json: async () => { if (++n === 1) throw new AgHatasi('Zaman aşımı', 0); return [{ category_id: '1', category_name: 'X' }]; } };
  const p = createProvider(CFG, net);
  await assert.rejects(() => p.categories('live'), /Zaman aşımı/);
  assert.equal((await p.categories('live')).length, 1);
});

test('data/m3u: liste bir kez indirilir; gruplar, adres ve arama çalışır', async () => {
  let indirme = 0;
  const metin = ['#EXTM3U', '#EXTINF:-1 group-title="Haber",Kanal Bir', 'http://h/live/1.m3u8', '#EXTINF:-1 group-title="Spor",Kanal İki', 'http://h/live/2.ts', '#EXTINF:-1 group-title="Filmler",Büyük Film', 'http://h/movie/9.mp4'].join('\n');
  const net = { get: async () => { indirme++; return metin; } };
  const p = createProvider({ type: 'm3u', name: 'L', url: 'http://h/l.m3u' }, net);
  assert.equal((await p.auth()).ok, true);
  const cats = await p.categories('live');
  assert.deepEqual(cats.map((c) => c.name).sort(), ['Haber', 'Spor']);
  const h = await p.items('live', 'Haber');
  assert.equal(h[0].name, 'Kanal Bir');
  assert.equal(p.urlFor(h[0]), 'http://h/live/1.m3u8');
  assert.equal((await ara(p, 'kanal iki', 10))[0].name, 'Kanal İki', 'Türkçe büyük/küçük harf duyarsız');
  assert.equal(indirme, 1);
  // Kapsam: yalnız verilen türlerde aranır (Filmler ekranından yapılan arama canlı kataloğu taramaz)
  const turler = [];
  const sadeceFilm = await ara(p, 'film', 10, (tur) => turler.push(tur), ['movie']);
  assert.deepEqual(turler, ['movie']);
  assert.deepEqual(sadeceFilm.map((x) => x.name), ['Büyük Film']);
  assert.deepEqual((await ara(p, 'kanal', 10, null, ['live'])).map((x) => x.kind), ['live', 'live']);
  const hepsi = [];
  await ara(p, 'kanal', 10, (tur) => hepsi.push(tur), []);
  assert.deepEqual(hepsi, ['live', 'movie', 'series'], 'boş kapsam = tümü');
  const bos = createProvider({ type: 'm3u', name: 'B', url: 'http://h/b' }, { get: async () => '#EXTM3U\n' });
  assert.equal((await bos.auth()).ok, false);
});

// ---- TV içi JS servisi (Node 0.12 uyumlu ES5; burada güncel Node ile çalıştırılır)
const svc = require(w('service', 'service.js'));
const getir = (p) => new Promise((coz, red) => svc.getir(p, (e, r) => (e ? red(e) : coz(r))));

async function sunucu(t) {
  const BUYUK = 'ğüşiöçİĞ-' .repeat(90000); // ~810k karakter: birden çok parça
  const s = http.createServer((req, res) => {
    const u = req.url;
    if (u === '/kucuk') return res.writeHead(200).end('merhaba ğüş');
    if (u === '/bom') return res.writeHead(200).end('﻿{"a":1}');
    if (u === '/buyuk') return res.writeHead(200).end(BUYUK);
    if (u === '/yon') return res.writeHead(302, { Location: '/kucuk' }).end();
    if (u === '/dongu') return res.writeHead(302, { Location: '/dongu' }).end();
    if (u === '/gz') return res.writeHead(200, { 'Content-Encoding': 'gzip' }).end(gzipSync('sıkıştırılmış'));
    if (u === '/yok') return res.writeHead(404).end('bulunamadı');
    if (u === '/ua') return res.writeHead(200).end(String(req.headers['user-agent']) + '|' + String(req.headers['x-ozel']));
    // /yavas: yanıt hiç gelmez
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => { s.closeAllConnections?.(); s.close(r); }));
  return { url: 'http://127.0.0.1:' + s.address().port, BUYUK };
}

test('servis: küçük yanıt tek seferde, BOM temizlenir, gzip açılır, yönlendirme izlenir', async (t) => {
  const { url } = await sunucu(t);
  const k = await getir({ url: url + '/kucuk' });
  assert.deepEqual([k.returnValue, k.status, k.done, k.data], [true, 200, true, 'merhaba ğüş']);
  assert.equal((await getir({ url: url + '/bom' })).data, '{"a":1}');
  assert.equal((await getir({ url: url + '/gz' })).data, 'sıkıştırılmış');
  assert.equal((await getir({ url: url + '/yon' })).data, 'merhaba ğüş');
  const y = await getir({ url: url + '/yok' });
  assert.equal(y.status, 404, 'HTTP hata kodu istemciye iletilir');
  const ua = (await getir({ url: url + '/ua', headers: { 'X-Ozel': 'evet' } })).data;
  assert.match(ua, /Web0S.*\|evet/);
});

test('servis: büyük yanıt parça parça okunur ve birleşince birebir aynıdır; oturum bitince temizlenir', async (t) => {
  const { url, BUYUK } = await sunucu(t);
  const CHUNK = 262144;
  let r = await getir({ url: url + '/buyuk', chunk: CHUNK });
  assert.equal(r.done, false);
  assert.equal(r.data.length, CHUNK);
  let metin = r.data;
  const id = r.id;
  while (!r.done) {
    r = svc.oku({ id, offset: metin.length, length: CHUNK });
    assert.equal(r.returnValue, true);
    metin += r.data;
  }
  assert.equal(metin.length, BUYUK.length);
  assert.equal(metin, BUYUK);
  assert.equal(svc.oku({ id, offset: 0, length: 10 }).returnValue, false, 'okuma bitince kayıt silinir');
  assert.match(svc.oku({ id: 'yok' }).errorText, /Oturum/);
});

test('servis: yönlendirme döngüsü, zaman aşımı, boş/hatalı adres anlaşılır hata verir', async (t) => {
  const { url } = await sunucu(t);
  await assert.rejects(() => getir({ url: url + '/dongu' }), /yönlendirme/);
  await assert.rejects(() => getir({ url: url + '/yavas', timeoutMs: 300 }), /Zaman aşımı/);
  await assert.rejects(() => getir({}), /Adres yok/);
  await assert.rejects(() => getir({ url: 'ftp://x/y' }), /Desteklenmeyen/);
  await assert.rejects(() => getir({ url: 'http://127.0.0.1:1/x', timeoutMs: 2000 }));
});

// ---- Paket tutarlılığı
test('paket: sürüm, kimlik ve servis adı birbiriyle tutarlı; gerekli dosyalar var', () => {
  const app = JSON.parse(oku('appinfo.json'));
  const pkg = JSON.parse(oku('package.json'));
  const sp = JSON.parse(oku('service', 'package.json'));
  const sj = JSON.parse(oku('service', 'services.json'));
  assert.equal(app.version, pkg.version);
  assert.equal(sp.version, pkg.version);
  assert.equal(app.type, 'web');
  assert.equal(app.main, 'index.html');
  assert.equal(sj.id, SERVIS.replace(/^luna:\/\//, '').replace(/\/$/, ''), 'uygulamanın çağırdığı servis adı services.json ile aynı');
  assert.equal(sj.id, sp.name);
  assert.ok(sj.id.startsWith(app.id + '.'), 'servis kimliği uygulama kimliğiyle başlamalı (webOS kuralı)');
  assert.deepEqual(sj.services[0].commands.map((c) => c.name).sort(), ['aliciBaslat', 'aliciDurdur', 'aliciSonuc', 'aliciSor', 'donusDurum', 'donusIptal', 'donusKur', 'fetch', 'guncelleBaslat', 'guncelleDurum', 'kayitAlan', 'kayitBaslat', 'kayitDurdur', 'kayitDurum', 'kumandaBaslat', 'kumandaDurdur', 'kumandaSor', 'medyaBaslat', 'medyaDurdur', 'medyaKokler', 'medyaListele', 'medyaSor', 'read', 'resim', 'servisYenile']);
  for (const f of [app.icon, app.largeIcon, app.bgImage, app.splashBackground]) assert.ok(existsSync(w('assets', f)), f + ' eksik');
  assert.match(oku('src', 'version.js'), /__VERSION__/);
});

test('paket: Chromium 38 (webOS 3) için yasak API/özellikler kaynakta kullanılmamış', () => {
  const dosyalar = [];
  for (const d of ['src', 'src/screens']) for (const f of readdirSync(w(d))) if (f.endsWith('.js')) dosyalar.push(join(d, f));
  const YASAK = [
    [/\bfetch\(/, 'fetch() (Chromium 42+)'],
    [/\.closest\(/, 'Element.closest (Chromium 41+)'],
    [/\.(append|prepend)\(/, 'ParentNode.append/prepend (Chromium 54+)'],
    [/\.key\s*===/, 'KeyboardEvent.key (Chromium 51+)'],
    [/IntersectionObserver|ResizeObserver|requestIdleCallback/, 'yeni gözlemciler'],
    [/new Intl\./, 'Intl biçimleyici (eski motorda sınırlı)'],
    [/querySelectorAll\([^)]*\)\.forEach/, 'NodeList.forEach (Chromium 51+)'],
  ];
  const sorunlar = [];
  for (const f of dosyalar) {
    const kaynak = oku(f).replace(/\/\/.*$/gm, '');
    for (const [re, ad] of YASAK) if (re.test(kaynak)) sorunlar.push(f + ': ' + ad);
  }
  const css = oku('css', 'tv.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/var\(--|display\s*:\s*grid|(^|[;{\s])gap\s*:|(^|[;{\s])inset\s*:/m.test(css), 'tv.css Chromium 38 dışı özellik içeriyor');
  assert.deepEqual(sorunlar, []);
});

test('data/xtream: shortEpg adet parametresi, kısa süreli önbellek ve hata sonrası yeniden deneme', async () => {
  const istekler = [];
  let bozuk = true;
  const b64 = (t) => Buffer.from(t, 'utf8').toString('base64');
  const net = {
    json: async (url) => {
      istekler.push(url);
      if (!url.includes('action=get_short_epg')) return {};
      if (bozuk) throw new AgHatasi('Zaman aşımı', 0);
      return { epg_listings: [{ start_timestamp: '2000', stop_timestamp: '3000', title: b64('Haber'), description: b64('Gün özeti') }, { start_timestamp: '3000', stop_timestamp: '4000', title: b64('Dizi') }] };
    },
  };
  const p = createProvider(CFG, net);
  const kanal = { streamId: 11 };
  await assert.rejects(() => p.shortEpg(kanal, 8), /Zaman aşımı/);
  bozuk = false;
  const l = await p.shortEpg(kanal, 8);
  assert.deepEqual(l.map((e) => e.t), ['Haber', 'Dizi']);
  assert.equal(l[0].s, 2000000);
  assert.ok(istekler[istekler.length - 1].includes('limit=8') && istekler[istekler.length - 1].includes('stream_id=11'));
  const n = istekler.length;
  await p.shortEpg(kanal, 8);
  assert.equal(istekler.length, n, 'taze önbellek varken yeniden istenmez');
  await p.shortEpg(kanal, 3);
  assert.equal(istekler.length, n + 1, 'farklı adet ayrı istektir');
});

test('data/xtream: gunEpg program tablosundan (get_simple_data_table) bugünü alır; tablo boşsa/hata verirse sıradaki programlara düşer; önbellekli', async () => {
  const istekler = [];
  const b64 = (t) => Buffer.from(t, 'utf8').toString('base64');
  const g = new Date();
  g.setHours(0, 0, 0, 0);
  const sn = (saat) => String(Math.round(g.getTime() / 1000 + saat * 3600)); // bugünün saatinden zaman damgası (sn)
  let tablo = 'dolu';
  const net = {
    json: async (url) => {
      istekler.push(url);
      if (url.includes('action=get_simple_data_table')) {
        if (tablo === 'hata') throw new AgHatasi('Zaman aşımı', 0);
        if (tablo === 'bos') return { epg_listings: [] };
        return {
          epg_listings: [
            { start_timestamp: sn(-20), stop_timestamp: sn(-19), title: b64('Dünkü'), description: '' },
            { start_timestamp: sn(8), stop_timestamp: sn(9), title: b64('Sabah'), description: '', has_archive: 1 },
            { start_timestamp: sn(12), stop_timestamp: sn(13), title: b64('Öğle'), description: '' },
            { start_timestamp: sn(30), stop_timestamp: sn(31), title: b64('Yarınki'), description: '' },
          ],
        };
      }
      if (url.includes('action=get_short_epg')) return { epg_listings: [{ start_timestamp: '5000', stop_timestamp: '6000', title: b64('Sıradaki'), description: '' }] };
      return {};
    },
  };
  const p = createProvider(CFG, net);
  const l = await p.gunEpg({ streamId: 21 });
  assert.deepEqual(l.map((e) => e.t), ['Sabah', 'Öğle'], 'yalnız bugünün programları (dün ve yarın çözülmez)');
  assert.ok(l[0].archive && !l[1].archive);
  assert.ok(istekler.some((u) => u.includes('get_simple_data_table') && u.includes('stream_id=21')));
  const n = istekler.length;
  await p.gunEpg({ streamId: 21 });
  assert.equal(istekler.length, n, 'taze önbellek varken yeniden istenmez');
  tablo = 'bos';
  assert.deepEqual((await p.gunEpg({ streamId: 22 })).map((e) => e.t), ['Sıradaki'], 'tablo boş: sıradaki programlar');
  assert.ok(istekler.some((u) => u.includes('get_short_epg') && u.includes('stream_id=22') && u.includes('limit=60')));
  tablo = 'hata';
  assert.deepEqual((await p.gunEpg({ streamId: 23 })).map((e) => e.t), ['Sıradaki'], 'tablo hatası: sıradaki programlar');
  const m3u = createProvider({ id: 'x', type: 'm3u', name: 'M', url: 'http://x/l.m3u' }, { text: async () => '#EXTM3U\n', json: async () => ({}) });
  assert.deepEqual(await m3u.gunEpg({ id: 'a' }), [], 'M3U kaynağında program tablosu yok');
});

test('keys: TV keyCode göndermese de key / keyIdentifier adından Geri tanınır', async () => {
  const { actionOfEvent } = await import('../webos/src/keys.js');
  assert.equal(actionOfEvent({ keyCode: 461 }), 'back');
  assert.equal(actionOfEvent({ keyCode: 0, key: 'GoBack' }), 'back');
  assert.equal(actionOfEvent({ keyCode: 0, keyIdentifier: 'U+0008' }), 'back');
  assert.equal(actionOfEvent({ keyCode: 0, key: 'BrowserBack' }), 'back');
  assert.equal(actionOfEvent({ keyCode: 0, key: 'Unidentified' }), null);
  assert.equal(actionOfEvent({ keyCode: 13 }), 'ok');
  assert.equal(actionOfEvent(null), null);
});

// ---- Geri tuşu ve seçim paneli
test('paket: Geri tuşu uygulamaya ulaşsın diye geçmiş (History) API\'si kapalı', () => {
  const app = JSON.parse(oku('appinfo.json'));
  // LG kuralı: true değilse Geri'yi TV kendi geçmişiyle yönetir, keydown 461 uygulamaya gelmeyebilir
  assert.strictEqual(app.disableBackHistoryAPI, true);
  assert.match(oku('src', 'keys.js'), /461: 'back'/);
});

test('oynatıcı: Ses/Altyazı/Ekran seçilince panel kapanır; ◀ ve zaman aşımı da kapatır', () => {
  const k = oku('src', 'screens', 'player.js');
  for (const ad of ["toast('Ses: '", "toast(x.eyl === 'kapali' ? 'Altyazı kapalı'", "ctx.store.setSetting(oranAyar()[0], ORAN[i][0]);"]) {
    const i = k.indexOf(ad);
    assert.ok(i > 0, ad + ' bulunamadı');
    assert.match(k.slice(i, i + 160), /secimKapat\(\);/, ad + ' sonrası panel kapanmalı');
  }
  assert.match(k, /a === 'left' && !sc\.yan/, 'yan ayarı olmayan panelde ◀ kapatır');
  assert.match(k, /const sure = \(secim && secim\.sure\) \|\| 12000;/, 'panel varsayılan 12 sn sonra kapanır (arama/indirme panelleri daha uzun bekler)');
  assert.match(k, /setTimeout\(\(\) => \{\s*if \(secim\) secimKapat\(\);\s*\}, sure\)/, 'zamanlayıcı kapatır');
  assert.match(k, /function secimKapat\(\) \{\s*clearTimeout\(secimT\);/, 'kapanınca zamanlayıcı temizlenir');
});

// LG QA (pretest): "Uygulama simgesinin arka planı düz bir renk değil" — simge saydam olmamalı, köşeleri/kenarı düz zeminle bitmeli.
function pngPikselleri(yol) {
  const b = readFileSync(yol);
  const g = b.readUInt32BE(16);
  const y = b.readUInt32BE(20);
  assert.equal(b[24], 8, 'simge 8 bit olmalı');
  assert.equal(b[25], 2, 'simge alfa kanalsız RGB olmalı (saydam piksel yok): ' + yol);
  const idat = [];
  for (let o = 8; o < b.length;) {
    const len = b.readUInt32BE(o);
    if (b.toString('latin1', o + 4, o + 8) === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const ham = require('node:zlib').inflateSync(Buffer.concat(idat));
  const bpp = 3;
  const satir = g * bpp;
  const px = Buffer.alloc(y * satir);
  for (let r = 0; r < y; r++) {
    const f = ham[r * (satir + 1)];
    for (let i = 0; i < satir; i++) {
      const x = ham[r * (satir + 1) + 1 + i];
      const sol = i >= bpp ? px[r * satir + i - bpp] : 0;
      const ust = r ? px[(r - 1) * satir + i] : 0;
      const sus = r && i >= bpp ? px[(r - 1) * satir + i - bpp] : 0;
      const pa = Math.abs(ust - sus), pb = Math.abs(sol - sus), pc = Math.abs(sol + ust - 2 * sus);
      const paeth = pa <= pb && pa <= pc ? sol : pb <= pc ? ust : sus;
      px[r * satir + i] = (x + (f === 0 ? 0 : f === 1 ? sol : f === 2 ? ust : f === 3 ? (sol + ust) >> 1 : paeth)) & 255;
    }
  }
  return { g, y, at: (cx, cy) => [px[cy * satir + cx * 3], px[cy * satir + cx * 3 + 1], px[cy * satir + cx * 3 + 2]] };
}

test('webOS simgeleri: doğru boyut, saydamlık yok, dört köşe aynı düz renk', () => {
  for (const [ad, boyut] of [['icon.png', 80], ['largeIcon.png', 130]]) {
    const p = pngPikselleri(w('assets', ad));
    assert.deepEqual([p.g, p.y], [boyut, boyut], ad + ' boyutu');
    const k = [[0, 0], [p.g - 1, 0], [0, p.y - 1], [p.g - 1, p.y - 1]].map(([x, y]) => p.at(x, y).join(','));
    assert.equal(new Set(k).size, 1, ad + ' köşeleri aynı düz renk olmalı: ' + k.join(' | '));
    for (const [x, y] of [[2, 2], [p.g - 3, 2], [2, p.y - 3], [p.g - 3, p.y - 3]]) assert.deepEqual(p.at(x, y).join(','), k[0], ad + ' köşe bölgesi düz zeminde ' + x + ',' + y);
  }
});

test('webOS mağaza başlığı: LG QA "aynı başlıkla zaten yayınlandı" — başlık özgün ve her yerde tutarlı', () => {
  const app = JSON.parse(oku('appinfo.json'));
  assert.equal(app.title, 'Zevora IPTV');
  assert.ok(oku('index.html').includes('<title>' + app.title + '</title>'));
  assert.ok(!/^iptv player pro$/i.test(app.title), 'LG mağazasında başka bir uygulama bu başlığı kullanıyor');
});

test('webOS başlatıcı: uygulama kutusunun rengi simgenin zemin rengiyle aynı (simge kutuda ayrı kare gibi durmaz)', async () => {
  const app = JSON.parse(oku('appinfo.json'));
  assert.equal(app.iconColor, '#000127', 'başlatıcı kutu rengi = icon.png zemini (0,1,39)');
  assert.equal(app.bgColor, app.iconColor);
});
