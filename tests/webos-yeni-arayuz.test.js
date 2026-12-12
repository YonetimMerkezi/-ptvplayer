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
  assert.match(b, /cols: acilir \? KAT_SUTUN : 1,/);
  assert.match(b, /if \(acilir\) kok\.classList\.toggle\('kg', kartlarda\(\)\);/);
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
  assert.match(css, /\n\.dt-bg\.pst \{ left: 30%; background-size: cover; background-position: center 18%; \}/);
  assert.doesNotMatch(css, /pst \{ background-size: auto 100%; background-position: right top; \}/, 'afiş artık sağda tam boy durmuyor');
  // Görsel geçişsiz değişir ve hızlı gezinmede bekletilir (eski TV'de tam ekran yeniden boyama)
  const v = oku('webos/src/vitrin.js');
  assert.match(v, /export const ZEMIN_BEKLE_MS = 300;/);
  assert.doesNotMatch(css, /\.v-bg[^{]*\{[^}]*transition/);
});

test('Canlı TV program bilgisi hızı: önce odaktaki kanal, sonra görünen satırlar, aynı anda 6 istek; panel beklemeden elindekini çizer, gün tablosu satırı da doldurur', () => {
  const b = oku('webos/src/screens/browse.js');
  assert.match(b, /const EPG_PARALEL = 6;/);
  assert.match(b, /while \(epgCalisan < EPG_PARALEL && epgKuyruk\.length\) \{/);
  assert.match(b, /for \(let i = list\.index; i <= alt; i\+\+\) sira\.push\(i\);\s*for \(let i = list\.index - 1; i >= ust; i--\) sira\.push\(i\);/, 'odaktaki kanal ilk, sonra altındakiler, en son üstündekiler');
  assert.match(b, /const hazir = rehber && p0 && p0\.gunEpgHazir \? p0\.gunEpgHazir\(it\) : null;/, 'bellekteki gün tablosu ağa gitmeden çizilir');
  assert.match(b, /if \(rehber && epgMap\[it\.id\] && epgMap\[it\.id\]\.length\) gunPaneliCiz\(it, epgMap\[it\.id\], true\);/, 'gün tablosu gelene dek satırın kısa listesi gösterilir');
  assert.match(b, /\/\/ gün tablosu satırın da şimdi\/sonra bilgisini taşır: satır için ayrıca istek gitmez/);
});

test('Canlı TV program bilgisi önbelleği: kısa liste şimdiki program bitene dek (en az 2, en çok 30 dk) taze; gün tablosu hazırsa eşzamanlı okunur', async () => {
  const { createXtream } = await import('../webos/src/data.js');
  let istek = 0;
  const simdi = Date.now();
  const sn = (ms) => Math.floor(ms / 1000);
  const b64 = (x) => Buffer.from(x).toString('base64');
  const net = {
    json: async (url) => {
      istek++;
      if (/get_short_epg/.test(url)) return { epg_listings: [{ start_timestamp: sn(simdi - 600000), stop_timestamp: sn(simdi + 1200000), title: b64('Haber'), description: '' }] };
      if (/get_simple_data_table/.test(url)) return { epg_listings: [{ start_timestamp: sn(simdi - 600000), stop_timestamp: sn(simdi + 1200000), title: b64('Haber'), description: '', has_archive: 0 }] };
      return {};
    },
  };
  const p = createXtream({ id: 's', type: 'xtream', server: 'http://x', user: 'u', pass: 'p' }, net, { al: async () => null, yaz: async () => {} });
  const it = { id: '1', streamId: 1, kind: 'live', name: 'K' };
  const gercek = Date.now;
  try {
    await p.shortEpg(it, 4);
    Date.now = () => simdi + 5 * 60000; // 5 dk sonra: program sürüyor, yeniden istenmez
    await p.shortEpg(it, 4);
    assert.equal(istek, 1);
    Date.now = () => simdi + 21 * 60000; // program bitti
    await p.shortEpg(it, 4);
    assert.equal(istek, 2);
    Date.now = gercek;
    assert.equal(p.gunEpgHazir(it), null, 'gün tablosu henüz yok');
    await p.gunEpg(it);
    assert.equal(p.gunEpgHazir(it).length, 1, 'gelen gün tablosu eşzamanlı okunur');
  } finally {
    Date.now = gercek;
  }
});

test('Ayarlar: solda 6 bölüm, sağda kısa satırlar; tüm eski ayarlar bir bölümde; kumanda tuşları Kumanda bölümünde tablo', () => {
  const a = oku('webos/src/screens/settings.js');
  const bolumIdleri = [...a.matchAll(/^ {6}id: '(\w+)',$/gm)].map((m) => m[1]);
  assert.deepEqual(bolumIdleri, ['liste', 'gorunum', 'oynatici', 'yayin', 'kumanda', 'yardim']);
  for (const id of ['source', 'add', 'transfer', 'recents', 'theme', 'fontScale', 'lang', 'aspectLive', 'aspect', 'arrowZap', 'autoNext', 'autoplay', 'liveFmt', 'kalite', 'netMode', 'test', 'telefon', 'guncelle', 'ytest', 'keytest', 'log', 'about']) {
    assert.match(a, new RegExp("\\{ id: '" + id + "'"), id + ' satırı');
  }
  assert.doesNotMatch(a, /id: 'keys'/, 'ayrı Kumanda tuşları satırı yok');
  assert.equal(existsSync(new URL('../webos/src/screens/kumanda.js', import.meta.url)), false, 'eski kumanda tuşları ekranı kalktı');
  assert.doesNotMatch(oku('webos/src/app.js'), /kumandaScreen/);
  // Renkli tuş tablosu: 4 renk × (oynatıcıda, ana sayfada); OK sıradaki eylem, ◀▶ hücre
  assert.match(a, /RENKLER\.reduce\(\(l, r\) => l\.concat\(\['oyn', 'ana'\]\.map/);
  assert.match(a, /if \(r\.id === 'tus'\) degistir\(ctx\.store, r\.hedef, r\.renk, yon\);/);
  // Geri: satırlardan bölümlere; bölümlerdeyken ekran kapanır (onKey false)
  assert.match(a, /if \(a === 'back'\) return grubaDon\(\);/);
  assert.match(a, /onKey\(a\) \{\s*return bolge === 'grup' \? grupKey\(a\) : satirKey\(a\);/);
  const css = oku('webos/css/tv.css');
  assert.match(css, /\.ay-g\.on, \.ay-g\.hv \{ background: rgba\(255, 255, 255, \.3\)/, 'odak: yumuşak yarı saydam kutu');
  assert.match(css, /\.ay-g\.cur \{ color: #2dd4bf; \}/, 'seçili bölüm vurgu renginde');
  assert.match(css, /\[data-fs="xl"\] \.ay-g i, \[data-fs="xl"\] \.ay-y \{ display: none; \}/, 'en büyük yazıda tek ekrana sığar');
  assert.doesNotMatch(css, /\.ay-[^{]*\{[^}]*(transition|scale\(|blur)/, 'eski TV kuralları');
});

test('ana sayfa karoları: simge (.ic) esnemez, simge ve ad karonun ortasında birlikte durur (gözatmanın içerik sütunu ayrı adlı)', () => {
  const css = oku('webos/css/tv.css');
  assert.doesNotMatch(css, /\n\.ic \{/, '.ic tek başına kural almaz: karo simgesini büyütüp adı kenara itiyordu');
  assert.match(css, /\n\.isut \{ -webkit-flex: 1; flex: 1;/);
  assert.match(oku('webos/src/screens/browse.js'), /'<div class="isut">' \+ ibHtml/);
  assert.match(css, /\n\.tile \{[^}]*justify-content: center;/);
});
