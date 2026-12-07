// LG webOS yeni arayüz: ana sayfa satırları (Kaldığın yerden, Favori kanallar), Canlı TV satırlarında şimdi/sonra,
// Filmler/Diziler'de afişin tüm arka plana yayılması.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { createElement: () => ({ style: {} }), documentElement: { style: {} }, body: {} };
globalThis.getComputedStyle = globalThis.getComputedStyle || (() => ({ fontSize: '20px' }));
const { devamKarti, favKarti, ANA_KAROLAR, DEVAM_AZAMI } = await import('../webos/src/screens/home.js');

const oku = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('ana sayfa: tek sıra 6 bölüm karosu; Son izlenenler, Ara, Kumanda ve Ayarlar karolarda değil', () => {
  assert.deepEqual(ANA_KAROLAR, ['live', 'movie', 'series', 'guide', 'spor', 'favs']);
  const h = oku('webos/src/screens/home.js');
  assert.match(h, /<b>Kaldığın yerden<\/b>/);
  assert.match(h, /<b>Favori kanallar<\/b>/);
  assert.match(h, /<b>Vizyondakiler<\/b>/);
  assert.match(h, /if \(hedef < KARO\) return false; \/\/ en üst satırda ▲: üst çubuk/);
  assert.match(h, /while \(hedef >= KARO && hedef <= VIZ && !adet\(hedef\)\) hedef \+= d;/, 'boş satır atlanır');
  assert.equal(DEVAM_AZAMI, 10);
});

test('ana sayfa: "Kaldığın yerden" kartı ad, tür ve (filmde) ilerleme taşır; logo yoksa baş harfler', () => {
  const film = devamKarti({ item: { id: 'm1', name: 'Uzun Yol <3>', kind: 'movie', logo: 'https://x/a.jpg' }, pos: 1800, dur: 3600 }, 2);
  assert.match(film, /^<div class="hm-k dv" data-r="1" data-i="2">/);
  assert.match(film, /<b>UY<\/b><img class="hk-img" src="https:\/\/x\/a\.jpg" alt="">/);
  assert.match(film, /<b>Uzun Yol &lt;3&gt;<\/b><em>Film · %50<\/em><i class="hk-bar"><i style="width:50%"><\/i><\/i>/);
  const canli = devamKarti({ item: { id: 'c1', name: 'Haber', kind: 'live' }, pos: 0, dur: 0 }, 0);
  assert.match(canli, /<em>Canlı<\/em>/);
  assert.doesNotMatch(canli, /hk-bar|<img/, 'canlı yayında ilerleme yok; logosuz kartta resim yok');
  const fav = favKarti({ id: 'c2', name: 'Spor 1', kind: 'live' }, 3);
  assert.equal(fav, '<div class="hm-k fk" data-r="2" data-i="3"><span class="hk-lg"><b>S1</b></span><b class="hk-n">Spor 1</b></div>');
});

test('Canlı TV: kanal satırında şimdiki program, sonraki ve ilerleme (Rehber gibi); görünen satırların programları sırayla istenir', () => {
  const b = oku('webos/src/screens/browse.js');
  assert.match(b, /if \(canliTur\) return rehberRender\(it\);/);
  assert.match(b, /if \(!canliTur \|\| !list \|\| !provider\(\) \|\| !provider\(\)\.hasEpg\) return;/);
  assert.match(b, /const hazir = !rehber && epgMap\[it\.id\] && epgMap\[it\.id\]\.length \? epgMap\[it\.id\] : null;/, 'panel satırın programını yeniden istemez');
  assert.match(b, /<div class="i-k"><span><b>OK<\/b> İzle<\/span><span><i class="kd d-yellow"><\/i>Favori<\/span><\/div>/);
});

test('Filmler/Diziler: geniş görsel yoksa afiş ekranın tamamına yayılır; karartma yazıyı okunur tutar; ayrıntı sayfasında da', () => {
  const css = oku('webos/css/tv.css');
  assert.match(css, /\n\.v-bg\.pst \{ background-size: cover; background-position: center 18%; \}/);
  assert.match(css, /\n\.v-bg\.pst \+ \.v-vg \{ background: linear-gradient\(to right, rgba\(10,14,23,\.86\)/);
  assert.match(css, /\n\.dt-bg\.pst \{ background-size: cover; background-position: center 18%; \}/);
  assert.doesNotMatch(css, /pst \{ background-size: auto 100%; background-position: right top; \}/, 'afiş artık sağda tam boy durmuyor');
  // Görsel geçişsiz değişir ve hızlı gezinmede bekletilir (eski TV'de tam ekran yeniden boyama)
  const v = oku('webos/src/vitrin.js');
  assert.match(v, /export const ZEMIN_BEKLE_MS = 300;/);
  assert.doesNotMatch(css, /\.v-bg[^{]*\{[^}]*transition/);
});
