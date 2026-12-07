// Dış kaynaklar (sinema siteleri, radyo dizini, film/dizi yayın akışı siteleri, ücretsiz rehber, GitHub, logo sunucuları) arayüzü bekletmesin,
// açılışta ağ/işlemci için yarışmasın ve aynı veriyi tekrar tekrar indirmesin.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const oku = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const bellekOnbellek = () => {
  const m = new Map();
  return { get: async (k) => m.get(k) || null, set: async (k, v) => void m.set(k, v), m };
};

test('vizyon (Android): kayıtlı liste yaşı ne olursa olsun ağsız okunur; eskiyse stale işaretlenir', async () => {
  const { readVizyonCache, VIZYON_KEY, VIZYON_TTL } = await import('../www/js/vizyon.js');
  const cache = bellekOnbellek();
  assert.equal(await readVizyonCache(cache, 1), null);
  await cache.set(VIZYON_KEY, { at: 1000, films: [{ name: 'A' }], sources: [] });
  assert.equal((await readVizyonCache(cache, 2000)).stale, false);
  const eski = await readVizyonCache(cache, 1000 + VIZYON_TTL + 1);
  assert.equal(eski.stale, true);
  assert.equal(eski.films[0].name, 'A');
});

test('ana sayfa (Android): sinema satırı ve radyo satırı önce kayıttan dolar, ağ isteği açılış sakinleşince; alınamayan kaynak her çizimde yeniden denenmez', () => {
  const app = oku('www/js/app.js');
  assert.match(app, /const afterBoot = \(ms = 0\) => booted\.then/);
  assert.match(app, /await activate\(src\.id\);\s*\} finally \{\s*bootReady\(\);/);
  for (const f of ['checkForUpdate', 'refreshManaged', 'refreshRemoteConfig']) assert.match(app, new RegExp('afterBoot\\(\\d+\\)\\.then\\(\\(\\) => ' + f + '\\(\\{ launch: true \\}\\)\\)'), f + ' açılış sakinleşince');
  const yeni = app.slice(app.indexOf('function ensureHomeNew()'), app.indexOf('// Yeni arayüz: vizyon vitrini'));
  assert.match(yeni, /readVizyonCache\(store\.cache\)/);
  assert.match(yeni, /afterBoot\(c \? 6000 : 2500\)\.then\(loadVizyonList\)/);
  assert.match(yeni, /RETRY_EXT_MS/);
  const radyo = app.slice(app.indexOf('function ensureHomeRadio()'), app.indexOf('function playRadio('));
  assert.match(radyo, /readStationsCache\(store\.cache, cc\)/);
  assert.match(radyo, /afterBoot\(/);
  assert.match(radyo, /RETRY_EXT_MS/);
  assert.match(oku('www/js/vizyon.js'), /Math\.min\(BEYAZPERDE_PAGES,/, 'Beyazperde en çok 6 sayfa');
});

test('radyo dizini: kayıt ağsız okunur, 24 saatten eskiyse stale', async () => {
  const { readStationsCache, RADIO_TTL } = await import('../www/js/radio.js');
  const cache = bellekOnbellek();
  assert.equal(await readStationsCache(cache, 'TR', 1), null);
  await cache.set('radio:TR', { at: 10, items: [{ id: 'rb:1' }] });
  assert.equal((await readStationsCache(cache, 'tr', 20)).stale, false);
  assert.equal((await readStationsCache(cache, 'TR', 10 + RADIO_TTL)).stale, true);
});

test('Bugün TV’de film akışı: aynı gün 1 saat içinde siteye yeniden gidilmez; ertesi gün yeniden alınır', async () => {
  const { loadFilmScheduleCached, FILM_SCHEDULE_TTL } = await import('../www/js/today-film-source.js');
  const cache = bellekOnbellek();
  let n = 0;
  const load = async () => (n++, { films: [{ time: '20:00', title: 'F', channel: 'K' }], fetchedAt: 1 });
  const t0 = Date.UTC(2026, 11, 7, 9, 0); // İstanbul 12.00
  await loadFilmScheduleCached({ net: {}, cache, now: t0, load });
  await loadFilmScheduleCached({ net: {}, cache, now: t0 + 60e3, load });
  assert.equal(n, 1, 'ikinci açılış önbellekten');
  await loadFilmScheduleCached({ net: {}, cache, now: t0 + FILM_SCHEDULE_TTL + 1, load });
  assert.equal(n, 2, '1 saat sonra yenilenir');
  await loadFilmScheduleCached({ net: {}, cache, now: t0 + 86400e3, load });
  assert.equal(n, 3, 'ertesi gün yenilenir');
});

test('Bugün TV’de dizi akışı: Dizi akışı ekranıyla ortak kayıt; tazeyse 8 sayfa yeniden indirilmez', () => {
  const ui = oku('www/js/today-ui.js');
  assert.match(ui, /readFlowCache\(store, now\(\)\)/);
  assert.match(ui, /now\(\) - Number\(c\.at \|\| 0\) < FLOW_FRESH_MS\) return c;/);
  assert.match(ui, /refreshFlow\(\{ net: env\.net, store, nowMs: now\(\), prev: c \}\)/);
  assert.match(ui, /loadFilmScheduleCached\(\{ net: env\.net, cache: env\.cache \|\| null/);
  assert.match(oku('www/js/app.js'), /flowStore: store,/);
});

test('ücretsiz rehber: aynı 10 dakikada aynı ağ katmanıyla ikinci istek indirmez; başarısız sonuç saklanmaz', async () => {
  const { loadFreeData } = await import('../www/js/epg-free.js');
  let n = 0;
  const net = { json: async () => (n++, Promise.reject(Object.assign(new Error('kapalı'), { status: 0 }))) };
  const NOW = Date.UTC(2026, 11, 7, 9, 0);
  await assert.rejects(loadFreeData(net, { now: NOW, sources: [], aggUrls: ['https://agg.test/epg.json'] }));
  await assert.rejects(loadFreeData(net, { now: NOW, sources: [], aggUrls: ['https://agg.test/epg.json'] }));
  assert.equal(n, 2, 'başarısızlık saklanmadı: yeniden denendi');
  let m = 0;
  const ch = {};
  for (let i = 0; i < 12; i++) ch['k' + i] = { n: 'K' + i, p: [[NOW, NOW + 3600e3, 'Program', '', 'Dizi']] };
  ch.kanald = { n: 'KANAL D', p: [[NOW - 3600e3, NOW, 'Haber', '', 'Haber'], [NOW, NOW + 3600e3, 'Dizi', '', 'Dizi']] };
  const veri = { v: 1, at: NOW, from: NOW - 6 * 3600e3, to: NOW + 40 * 3600e3, ch };
  const iyi = { json: async () => (m++, veri), text: async () => '' };
  const a = loadFreeData(iyi, { now: NOW, sources: [], aggUrls: ['https://agg.test/epg.json'] });
  const b = loadFreeData(iyi, { now: NOW + 1000, sources: [], aggUrls: ['https://agg.test/epg.json'] });
  assert.equal(a, b, 'süren istek paylaşılır');
  await a.catch(() => {});
  assert.equal(m, 1);
});

test('medya kataloğu: kayıt 24 saatten yeniyse GitHub’a gidilmez; uzak dosya 5 sn’de gelmezse paketteki kullanılır', () => {
  const s = oku('www/js/media-catalog.js');
  assert.match(s, /const BUNDLE_FRESH_MS = 24 \* 3600e3;/);
  assert.match(s, /Date\.now\(\) - Number\(saved\.savedAt \|\| 0\) < BUNDLE_FRESH_MS/);
  assert.match(s, /setTimeout\(\(\) => ac\.abort\(\), FETCH_MS\)/);
});

test('webOS vizyon: eski liste beklemeden döner, yenisi arka planda bir kez indirilip kaydedilir', async () => {
  globalThis.window = globalThis.window || {};
  const { vizyonYukle, VIZYON_TTL } = await import('../webos/src/vizyon.js');
  let depo = { at: 1, films: [{ id: 'v1', title: 'Eski' }] };
  const d = { al: () => depo, yaz: (v) => (depo = v) };
  let istek = 0;
  const net = { text: async () => (istek++, '<html></html>') };
  const isler = [];
  const yedek = async () => ({ films: [{ imdbId: 'tt9', name: 'Yeni', year: 2026, poster: '' }] });
  const r = await vizyonYukle({ net, depo: d, simdi: 1 + VIZYON_TTL + 1, yedek, arkaPlan: (is) => isler.push(is) });
  assert.equal(r.eski, true);
  assert.equal(r.films[0].title, 'Eski');
  assert.equal(istek, 0, 'ekran ağı beklemedi');
  await vizyonYukle({ net, depo: d, simdi: 1 + VIZYON_TTL + 2, yedek, arkaPlan: (is) => isler.push(is) });
  assert.equal(isler.length, 1, 'arka plan işi oturumda bir kez');
  await isler[0]();
  assert.equal(depo.films[0].title, 'Yeni', 'yenisi kaydedildi');
  assert.match(oku('webos/src/screens/home.js'), /arkaPlan: \(is\) => setTimeout\(is, VIZYON_ARKA_MS\)/);
});

test('webOS logolar: servisin art arda alamadığı sunucu ölü sayılır; o sunucuya yeniden gidilmez, satırlar <img> koymaz', async () => {
  globalThis.window = globalThis.window || {};
  const resim = await import('../webos/src/resim.js');
  const eski = resim.ayar.cagir;
  let cagri = 0;
  resim.ayar.cagir = async () => {
    cagri++;
    throw new Error('bağlanılamadı');
  };
  try {
    for (let i = 0; i < 3; i++) await resim.resimYukle('https://olu.example/l' + i + '.png').catch(() => {});
    assert.equal(cagri, 3);
    assert.equal(resim.resimOlu('https://olu.example/baska.png'), true);
    await assert.rejects(resim.resimYukle('https://olu.example/baska.png'));
    assert.equal(cagri, 3, 'ölü sunucuya servis çağrısı yok');
    assert.equal(resim.resimOlu('https://canli.example/a.png'), false);
  } finally {
    resim.ayar.cagir = eski;
  }
  assert.match(oku('webos/src/screens/browse.js'), /u && !resimOlu\(u\) \? '<img/);
});
