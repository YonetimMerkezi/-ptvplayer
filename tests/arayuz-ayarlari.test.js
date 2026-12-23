import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
const dpad = readFileSync(new URL('../www/js/dpad.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../www/css/app.css', import.meta.url), 'utf8');

const between = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const ui = between('function uiSettingsSheet() {', 'function onSourcesClick(e) {');
const general = between('function generalSheet() {', 'async function copyText(');

test('Ayarlar › Arayüz ve görünüm: tasarımla ilgili bütün ayarlar tek sayfada', () => {
  assert.ok(app.includes('data-set="ui">') && app.includes('<span>Arayüz ve görünüm</span>'));
  assert.match(app, /if \(k === 'ui'\) return uiSettingsSheet\(\);/);
  for (const id of ['ui-theme', 'data-ui-choice', 'g-tv', 'ui-hms', 'ui-ord', 'ui-fs', 'ui-ring', 'motion-profile', 'g-mv', 'g-cord', 'g-rcap', 'g-cap']) assert.ok(ui.includes(id), id);
  for (const k of ['newUiHideHome', 'showProg', 'epThumbs', 'epgRows', 'numbers']) assert.ok(ui.includes(`chkRow('${k}'`), k);
  assert.ok(!/data-set="(theme|motion)"/.test(app), 'tema ve animasyon ayrı kutu değil');
});

test('her ayar tek yerde: Genel ayarlar tasarım ayarı içermez, aynı kimlik iki sayfada yok', () => {
  const ids = (s) => [...s.matchAll(/(?:selRow|btnRow|numRow|chkRow)\('([\w-]+)'/g)].map((m) => m[1]);
  assert.ok(ids(general).length > 5);
  assert.deepEqual(ids(general).filter((x) => ids(ui).includes(x)), []);
  assert.ok(!/newUi|fontScale|set\.lite|homeOrderSheet|set\.tvmode|set\.caption/.test(general));
  const all = ids(app);
  assert.deepEqual(all.filter((x, i) => all.indexOf(x) !== i).filter((x) => x !== 'g-buf'), [], 'yinelenen ayar satırı');
});

test('açma/kapama ayarlarının hepsi kodda okunur (etkisiz anahtar kalmaz)', () => {
  const keys = [...app.matchAll(/chkRow\('([\w]+)'/g)].map((m) => m[1]);
  assert.ok(keys.length > 10);
  assert.deepEqual(keys.filter((k) => !app.includes(`setting('${k}'`) && !app.includes(`'set.${k}'`)), []);
});

test('vitrin dönüşü ayara bağlı', () => {
  assert.match(app, /heroRot\.list\.length > 1 && setting\('heroRotate'\)/);
});

test('dpad: menü → araç satırı → liste ve vitrine uğrama', () => {
  assert.match(dpad, /toolRow/);
  assert.match(dpad, /heroRow/);
  assert.match(dpad, /player\.locked #pl-unlock/);
});

test('kilit açma düğmesi odakta simgeyi koyu yapar; vitrin yazısı gölgeli', () => {
  assert.match(css, /\.pl-unlock:focus \.ic \{ color: #0b1020/);
  assert.match(css, /#hero \.hero-t, #hero \.hero-p/);
});
