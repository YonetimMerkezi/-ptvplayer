import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NUI_ROW_MAX, railItems, railActive, liveRowItems, heroPick, heroKindOf } from '../www/js/nui.js';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('sol menü: Radyo ve Medya merkezi var; Medya merkezi yalnız Android uygulamasında; çocuk modunda ikisi de yok, Ayarlar yerine Çıkış', () => {
  const ids = (o) => railItems(o).map((x) => x.id);
  assert.deepEqual(ids({ native: true }), ['home', 'live', 'movies', 'series', 'guide', 'sport', 'radio', 'local', 'favs', 'search', 'sources']);
  assert.ok(ids({ native: false }).includes('radio') && !ids({ native: false }).includes('local'));
  const kid = railItems({ kid: true, native: true });
  assert.ok(!kid.some((x) => x.id === 'radio' || x.id === 'local'));
  assert.deepEqual(kid.find((x) => x.id === 'sources'), { id: 'sources', icon: 'lock', label: 'Çıkış' });
});

test('menüde şu an açık öğe: sekme adı eşleşir, arama ve bilinmeyen sekme eşleşmez', () => {
  assert.equal(railActive('movies'), 'movies');
  assert.equal(railActive('sources'), 'sources');
  assert.equal(railActive('search'), '');
  assert.equal(railActive('multi'), '');
});

test('canlı TV satırı: önce son izlenenler, sonra listenin ilk kanalları; yinelenmez; en çok NUI_ROW_MAX', () => {
  assert.equal(NUI_ROW_MAX, 12);
  const all = Array.from({ length: 40 }, (_, i) => ({ id: 'c' + i }));
  const rows = liveRowItems([all[5], all[2], all[5]], all);
  assert.equal(rows.length, NUI_ROW_MAX);
  assert.deepEqual(rows.slice(0, 3).map((x) => x.it.id), ['c5', 'c2', 'c0']);
  assert.equal(new Set(rows.map((x) => x.it.id)).size, rows.length);
  assert.ok(rows.every((x) => x.kind === 'live'));
  assert.deepEqual(liveRowItems([], []), []);
  assert.equal(liveRowItems(null, all, 3).length, 3);
});

test('vitrin: ilk film/dizi seçilir (devam → film → dizi); canlı kutu vitrini değiştirmez', () => {
  const m = { kind: 'movie', it: { id: 'm1' } };
  const s = { kind: 'series', it: { id: 's1' } };
  const l = { kind: 'live', it: { id: 'l1' } };
  assert.equal(heroPick([l, s], [m]).id, 's1');
  assert.equal(heroPick([], [m], [s]).id, 'm1');
  assert.equal(heroPick([], [], [s]).id, 's1');
  assert.equal(heroPick([l], []), null);
  assert.equal(heroKindOf('movie'), 'movie');
  assert.equal(heroKindOf('live'), '');
});

test('bağlantı: ayar varsayılan kapalı, Pro kapılı; menü kabuğu, ana sayfa satır sırası ve D-pad geçişi yerinde', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /const UI_DEFAULTS = \{ newUi: false \};/);
  assert.match(app, /const nuiOn = \(\) => setting\('newUi'\) && proOk\('rows'\);/);
  assert.match(app, /chkRow\('newUi', 'Yeni arayüz', '[^']*', 'rows'\)/);
  assert.match(app, /if \(nu && !needPro\('rows'\)\) return;/, 'Pro olmadan açılmaz');
  // satır sırası: devam, canlı, filmler, diziler, vizyon, şaşırt beni/karar veremedin, radyo
  const i = (s) => app.indexOf(s, app.indexOf('function nuiHomeHtml'));
  const order = ["'▶️ Kaldığın yerden devam et'", "'🔴 Canlı TV'", "'✨ Son eklenen filmler'", "'📺 Son eklenen diziler'", 'id="home-new"', 'id="home-picks"', 'id="home-radio"'].map(i);
  assert.ok(order.every((x) => x > 0) && order.every((x, k) => k === 0 || x > order[k - 1]), 'satır sırası');
  assert.match(app, /homeRow\('🔴 Canlı TV', live, 'live'\)/, 'her satırın sonunda Tümünü gör');
  assert.match(app, /v\.innerHTML = nuiOn\(\) \? nuiHomeHtml\(/);
  assert.match(app, /goTo\(b\.dataset\.rail\)/);
  const html = kaynak('www/index.html');
  assert.match(html, /<nav id="rail" aria-label="Ana menü" hidden><\/nav>/);
  const dpad = kaynak('www/js/dpad.js');
  assert.match(dpad, /satırın başında sol ok sol menüye geçer/);
  assert.match(dpad, /#searchbar, #rail/, 'ilk odak menüde değil içerikte');
  const css = kaynak('www/css/app.css');
  assert.match(css, /#rail:hover, #rail:focus-within \{ width:/, 'üzerine gelince ve odakla açılır');
  assert.match(css, /html\.kbd \.rail-it:focus \{[^}]*box-shadow: inset/, 'odak halkası içeride, kırpılmaz');
});
