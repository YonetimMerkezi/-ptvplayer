// Medya merkezi fotoğraf görüntüleyicisi: yakınlaştırma hesapları, bilgi satırları ve yerel eklenti bağlantıları
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fitSize, clampPan, zoomAt, exifDate, exposureText, sizeText, infoRows, MAX_ZOOM, SLIDE_SECONDS } from '../www/js/photo-viewer.js';

const oku = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('sığdırma: döndürülünce genişlik/yükseklik yer değiştirir, ekrana sığar', () => {
  assert.deepEqual(fitSize(1600, 1200, 0, 400, 860), { w: 400, h: 300, ow: 400, oh: 300 });
  const r = fitSize(900, 1600, 90, 400, 860); // dikey fotoğraf yana çevrilince ekranda yatay
  assert.deepEqual([r.ow, r.oh, r.w, r.h], [400, 225, 225, 400]);
  assert.deepEqual(fitSize(0, 0, 0, 400, 800), { w: 0, h: 0, ow: 0, oh: 0 });
});

test('kaydırma sınırı: büyütülen görüntü ekranı aştığı kadar kayar; sığarken ortada kalır', () => {
  assert.deepEqual(clampPan(999, -999, 3, 400, 300, 400, 860), { tx: 400, ty: -20 }); // 900 px yükseklik 860 px ekranı 40 px aşar: ±20
  assert.deepEqual(clampPan(50, 50, 1, 400, 300, 400, 860), { tx: 0, ty: 0 });
});

test('noktaya göre yakınlaştırma: parmakların altındaki nokta yerinde kalır', () => {
  const s = zoomAt({ s: 1, tx: 0, ty: 0 }, 2, 100, -50);
  assert.deepEqual(s, { s: 2, tx: -100, ty: 50 });
  // (100,-50) görüntü noktası: (100 - tx)/s = 100 → yerinde
  assert.equal((100 - s.tx) / s.s, 100);
  assert.ok(MAX_ZOOM >= 5);
  assert.deepEqual(SLIDE_SECONDS, [3, 5, 10]);
});

test('bilgi paneli: EXIF tarihi, pozlama, boyut ve kamera okunur; boş alanlar gösterilmez', () => {
  assert.equal(exifDate('2024:05:01 14:22:10'), '01.05.2024 14:22');
  assert.equal(exifDate(''), '');
  assert.equal(exposureText(0.008), '1/125 sn');
  assert.equal(exposureText(2), '2 sn');
  assert.equal(sizeText(3456789), '3,3 MB');
  assert.equal(sizeText(2048), '2 KB');
  const r = infoRows({ name: 'IMG_1.jpg', dir: 'DCIM/Camera', size: 3456789 }, { w: 4000, h: 3000, make: 'Apple', model: 'Apple iPhone 15', fnum: 1.8, exp: 0.008, iso: 125, focal: 6.3, flash: 1 }, null);
  const m = Object.fromEntries(r);
  assert.equal(m['Çözünürlük'], '4000 × 3000 (12 MP)');
  assert.equal(m['Kamera'], 'Apple', 'model markayla başlıyorsa yinelenmez');
  assert.equal(m['Diyafram'], 'f/1,8');
  assert.equal(m['Flaş'], 'Patladı');
  assert.ok(!('Çekim tarihi' in m), 'boş satır yok');
  // yerel bilgi yoksa (ağ paylaşımı) yüklenen görüntünün boyutu
  assert.equal(Object.fromEntries(infoRows({ name: 'a.jpg' }, null, { w: 800, h: 600 }))['Çözünürlük'], '800 × 600 (0,5 MP)');
});

test('görüntüleyici: parmak hareketleri, araçlar, kumanda ve yerel eklenti bağlantıları', () => {
  const v = oku('www/js/photo-viewer.js');
  assert.match(v, /stage\.addEventListener\('pointerdown'/);
  assert.ok(!/data-v="(?:prev|next|zoomin|zoomout|fit)"|'(?:prev|next|zoomin|zoomout|fit)', '(?:chev|zoom|aspect)/.test(v), 'yakınlaştırma ve önceki/sonraki düğmesi yok: hareketle yapılır');
  assert.match(v, /return go\(dx < 0 \? 1 : -1\);/, 'yana kaydırınca önceki/sonraki');
  assert.match(v, /kind: 'pinch', d0: d, s0: st\.s/, 'iki parmakla yakınlaştırma');
  assert.match(v, /if \(st\.s > 1\.01\) fit\(\);\s*else setZoom\(DOUBLE_TAP_ZOOM, last\.x, last\.y\);/, 'çift dokunuş');
  assert.match(v, /plugin\.setImmersive\(ORIENT\[k\]\[1\]\)/, 'ekran yönü');
  assert.match(v, /plugin\.setImmersive\(\{ on: false \}\)/, 'kapanınca yön serbest kalır');
  assert.match(v, /plugin\.libFileAction\(\{ uri: r\.uri, mime: r\.mime \|\| 'image\/\*', action, target \}\)/);
  assert.match(v, /plugin\.libImageInfo\(\{ uri: r\.uri \}\)/);
  assert.match(v, /const src = await srcOf\(r, 4096\);/, 'yakınken ayrıntılı sürüm');
  assert.match(v, /window\.addEventListener\('resize', onResize\)/, 'telefon dönünce yeniden sığar');
  const lib = oku('www/js/library-ui.js');
  assert.match(lib, /return openPhotoViewer\(\{ rows, start, srcOf, plugin, icon, pushLayer, popLayer, toast, thumbOf, store, cleanName \}\);/);
  assert.match(lib, /async \(r, max = 1800\) => \(await plugin\.libImage\(\{ uri: r\.uri, max \}\)\)\.data/);
  const html = oku('www/index.html');
  for (const n of ['rotate', 'screen-rot', 'share', 'wallpaper', 'open']) assert.ok(html.includes(`id="i-${n}"`), n);
  const j = oku('android/app/src/main/java/com/koruk/iptv/IptvPlayerPlugin.java');
  assert.match(j, /public void libImageInfo\(final PluginCall call\)/);
  assert.match(j, /public void libFileAction\(final PluginCall call\)/);
  assert.match(j, /it\.addFlags\(Intent\.FLAG_GRANT_READ_URI_PERMISSION\);/, 'dosya izni yalnız açılan uygulamaya');
  assert.match(j, /wm\.setBitmap\(bmp, null, true, which\);/);
  const ml = oku('android/app/src/main/java/com/koruk/iptv/MediaLibrary.java');
  assert.match(ml, /Math\.min\(4096, max\)/);
  assert.match(ml, /static JSONObject imageInfo\(Context c, Uri uri\)/);
  assert.match(oku('android/app/src/main/AndroidManifest.xml'), /android\.permission\.SET_WALLPAPER/);
  const css = oku('www/css/app.css');
  assert.match(css, /\.pv-stage \{[^}]*touch-action: none;/, 'parmak hareketlerini görüntüleyici işler');
});

test('telefondaki dosya TV’de: dosya kopyalanmaz, telefon yerel ağda Range destekli yayına açar; SMB gönderilmez', () => {
  const app = oku('www/js/app.js');
  assert.match(app, /if \(item\.localMedia\) \{[\s\S]*?resolveTargets: \(dev\) => localCastTargets\(item, dev\)/);
  assert.match(app, /nativePlugin\.libServe\(\{ uri: url, name: item\.fileName \|\| item\.name \|\| '', to: dev\.host \}\)/);
  assert.match(app, /\^https\?:\\\/\\\/\(127\\\.\|localhost\)/, 'telefonun kendine açtığı SMB adresi TV’ye gitmez');
  assert.match(oku('www/js/cast-ui.js'), /args = \{ \.\.\.args, targets: await args\.resolveTargets\(dev\) \};/);
  const j = oku('android/app/src/main/java/com/koruk/iptv/LocalFileServer.java');
  assert.match(j, /a\.isLoopbackAddress\(\) \|\| a\.isSiteLocalAddress\(\) \|\| a\.isLinkLocalAddress\(\)/, 'yalnız yerel ağ');
  assert.match(j, /HTTP\/1\.1 206 Partial Content/, 'ileri/geri sarma için Range');
  assert.match(j, /RND\.nextBytes\(b\);/, 'tahmin edilemez anahtar');
  assert.match(oku('android/app/src/main/java/com/koruk/iptv/IptvPlayerPlugin.java'), /public void libServe\(final PluginCall call\)/);
  assert.match(oku('www/js/library-ui.js'), /fileName: row\.name \|\| ''/);
});
