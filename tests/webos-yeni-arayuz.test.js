// LG webOS sade arayüz: ana sayfa satırları (Kaldığın yerden, Favori kanallar), Canlı TV satırlarında şimdi/sonra ve sağda günlük akış,
// Filmler/Diziler'de afişin tüm arka plana yayılması; dışarıdan veri yalnız altyazı (ve istenince fragman, güncelleme) için.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { createElement: () => ({ style: {} }), documentElement: { style: {} }, body: {} };
globalThis.getComputedStyle = globalThis.getComputedStyle || (() => ({ fontSize: '20px' }));
const { devamKarti, devamListesi, BUYUK_KAROLAR, KUCUK_KAROLAR, DEVAM_AZAMI } = await import('../webos/src/screens/home.js');

const oku = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('ana sayfa: üstte büyük Canlı TV · Filmler · Diziler, altında satırı dolduran küçük Rehber · Favoriler · Ayarlar, en altta "Kaldığın yerden devam et"; ekranı doldurur, kaymaz', () => {
  assert.deepEqual(BUYUK_KAROLAR, ['live', 'movie', 'series']);
  assert.deepEqual(KUCUK_KAROLAR, ['guide', 'favs', 'settings']);
  const h = oku('webos/src/screens/home.js');
  assert.match(h, /<b>Kaldığın yerden devam et<\/b>/);
  assert.doesNotMatch(h, /Favori kanallar|Vizyon|vizyon|spor|translate\(0,/, 'favori kanallar satırı yok, dikey kaydırma yok');
  assert.match(h, /if \(hedef < BUYUK\) return false; \/\/ en üst satırda ▲: üst çubuk/);
  assert.match(h, /while \(hedef >= BUYUK && hedef <= DEVAM && !adet\(hedef\)\) hedef \+= d;/, 'boş satır atlanır');
  assert.match(h, /if \(hedef !== DEVAM && r !== DEVAM\) c\[hedef\] = c\[r\];/, 'büyük ve küçük karolar arasında aynı sütunda kalınır');
  assert.equal(DEVAM_AZAMI, 10);
  // Esnek sütun: satırlar kalan yüksekliği paylaşır (5 : 2 : 5); kartlar şeridin dörtte biri genişlikte ve tam yükseklikte
  const css = oku('webos/css/tv.css');
  assert.match(css, /\n\.hm-in \{[^}]*bottom: 0;[^}]*flex-direction: column;/);
  assert.match(css, /\n\.hm-c \{ -webkit-flex: 5 1 0; flex: 5 1 0; min-height: 0;/);
  assert.match(css, /\n\.hm-b \{ -webkit-flex: 2 1 0; flex: 2 1 0; min-height: 0;/);
  assert.match(css, /\n\.hm-s \{ -webkit-flex: 5 1 0; flex: 5 1 0; min-height: 0;/);
  assert.match(css, /\n\.hm-k \{[^}]*width: calc\(\(100% - 4\.2rem\) \/ 4\); height: 100%;/);
  assert.match(css, /\n\.tile\.hs \{ -webkit-flex-direction: row; flex-direction: row; \}/);
});

test('ana sayfa: "Kaldığın yerden devam et" canlı yayın, film ve dizileri bir arada, dönüşümlü dizer; bitmiş film/bölüm girmez', () => {
  const k = (id, kind, pos = 0, dur = 0) => ({ item: { id, name: id, kind }, pos, dur });
  const l = [k('c1', 'live'), k('c2', 'live'), k('c3', 'live'), k('f1', 'movie', 10, 100), k('c4', 'live'), k('b1', 'episode', 20, 100), k('f2', 'movie', 99, 100), k('d1', 'series')];
  assert.deepEqual(devamListesi(l).map((r) => r.item.id), ['c1', 'f1', 'b1', 'c2', 'd1', 'c3', 'c4']);
  assert.deepEqual(devamListesi(l, 4).map((r) => r.item.id), ['c1', 'f1', 'b1', 'c2']);
  assert.deepEqual(devamListesi([k('x', 'radyo'), { item: null }]), []);
  assert.equal(devamListesi(Array.from({ length: 30 }, (_, i) => k('c' + i, 'live'))).length, DEVAM_AZAMI);
});

test('ana sayfa: "Kaldığın yerden" kartı ad, tür ve (filmde) ilerleme taşır; logo yoksa baş harfler', () => {
  const film = devamKarti({ item: { id: 'm1', name: 'Uzun Yol <3>', kind: 'movie', logo: 'https://x/a.jpg' }, pos: 1800, dur: 3600 }, 2);
  assert.match(film, /^<div class="hm-k dv" data-r="2" data-i="2">/);
  assert.match(film, /<b>UY<\/b><img class="hk-img" src="https:\/\/x\/a\.jpg" alt="">/);
  assert.match(film, /<b>Uzun Yol &lt;3&gt;<\/b><em>Film · %50<\/em><i class="hk-bar"><i style="width:50%"><\/i><\/i>/);
  const canli = devamKarti({ item: { id: 'c1', name: 'Haber', kind: 'live' }, pos: 0, dur: 0 }, 0);
  assert.match(canli, /<em>Canlı<\/em>/);
  assert.doesNotMatch(canli, /hk-bar|<img/, 'canlı yayında ilerleme yok; logosuz kartta resim yok');
});

test('Canlı TV: kanal satırında şimdiki program, sonraki ve ilerleme; sağ panelde kanalın bugünkü yayın akışının tamamı (▶ ile panele geçilip kaydırılır)', () => {
  const b = oku('webos/src/screens/browse.js');
  assert.match(b, /if \(canliTur\) return rehberRender\(it\);/);
  assert.match(b, /if \(!canliTur \|\| !list \|\| !provider\(\) \|\| !provider\(\)\.hasEpg\) return;/);
  assert.match(b, /const rehber = canliTur; \/\/ Canlı TV ve Rehber: kanalın bugünkü yayın akışının tamamı/);
  assert.match(b, /const l = await \(rehber && p\.gunEpg \? p\.gunEpg\(it\) : p\.shortEpg\(it, rehber \? 8 : 3\)\);/);
  assert.match(b, /if \(a === 'right' && canliTur/, '▶ yayın akışı paneline geçer');
  assert.match(b, /if \(infoEl && canliTur\) \{/);
});

test('Filmler/Diziler önce kategori kartlarıyla açılır, kategori seçilince vitrin; vitrinde Geri kartlara, kartlarda Geri üst menüye', () => {
  const b = oku('webos/src/screens/browse.js');
  assert.match(b, /let bolge = solVar \? 'cats' : 'list';/);
  assert.match(b, /cols: vitrinli \? KAT_SUTUN : 1,/);
  assert.match(b, /if \(acilir\) kok\.classList\.toggle\('kg', bolge === 'cats'\);/);
  assert.doesNotMatch(b, /cipleriCiz|cipSec|'cips'/, 'kategori çipleri kalktı');
  const a = oku('webos/src/app.js');
  assert.match(a, /if \(a === 'back' && sekmeliMi\(t\) && geriOdakla\(true\)\) return;/, 'bölüm ekranında Geri önce üst menüye');
});

// webOS paketine giren dosyalar (main.js ve işçiden içe aktarma zinciri)
const kok = resolve(dirname(fileURLToPath(import.meta.url)), '..');
function paket() {
  const gorulen = new Set();
  const sira = ['webos/src/main.js', 'webos/src/isci.js'].map((g) => resolve(kok, g));
  while (sira.length) {
    const f = sira.pop();
    if (gorulen.has(f)) continue;
    gorulen.add(f);
    for (const m of readFileSync(f, 'utf8').matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) sira.push(resolve(dirname(f), m[1]));
  }
  return [...gorulen].map((f) => f.slice(kok.length + 1));
}

test('webOS dışarıdan veri almaz: Spor ve Vizyondakiler kaldırıldı; pakette yalnız altyazı, fragman ve güncelleme için dış adres var', () => {
  for (const f of ['webos/src/screens/spor.js', 'webos/src/screens/mac.js', 'webos/src/spor-veri.js', 'webos/src/vizyon.js', 'webos/src/screens/vizyon-detay.js']) assert.equal(existsSync(new URL('../' + f, import.meta.url)), false, f);
  const dosyalar = paket();
  assert.ok(dosyalar.includes('webos/src/altyazi.js') && dosyalar.includes('webos/src/fragman.js') && dosyalar.includes('webos/src/guncelle.js'));
  assert.ok(!dosyalar.some((f) => /sports|vizyon|spor/.test(f)), 'spor ve vizyon modülleri pakette yok: ' + dosyalar.filter((f) => /sports|vizyon|spor/.test(f)));
  const IZINLI = {
    'opensubtitles-v3.strem.io': 'altyazı', 'v3-cinemeta.strem.io': 'altyazı için özgün ad (ve fragman adı)', 'v3.sg.media-imdb.com': 'altyazı için özgün ad',
    'www.youtube.com': 'fragman', 'youtu.be': 'fragman', 'i.ytimg.com': 'fragman görseli', 'image.tmdb.org': 'Cinemeta sonuç görseli (kullanılmaz)',
    'api.github.com': 'güncelleme', 'www.w3.org': 'SVG ad alanı (ağ değil)',
    'de1.api.radio-browser.info': 'radio.js (webOS yalnız isListRadio kullanır, ağa gitmez)', 'nl1.api.radio-browser.info': '', 'at1.api.radio-browser.info': '',
  };
  const yorumsuz = (k) => k.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  const yabanci = [];
  for (const f of dosyalar) for (const m of yorumsuz(readFileSync(resolve(kok, f), 'utf8')).matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) if (!(m[1] in IZINLI)) yabanci.push(m[1] + ' (' + f + ')');
  assert.deepEqual(yabanci, []);
  // servisteki spor yanıt budaması da kalktı
  const svc = oku('webos/service/service.js');
  assert.doesNotMatch(svc, /espn|ESPN|LiveScore|lsSuz|PROJE/);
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
