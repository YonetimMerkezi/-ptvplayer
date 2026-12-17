import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
const dpad = readFileSync(new URL('../www/js/dpad.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../www/css/app.css', import.meta.url), 'utf8');

test('Ayarlar: Arayüz bölümü düzen seçimi ve özelleştirmeyi içerir', () => {
  assert.ok(app.includes('data-set="ui"') && app.includes('<span>Arayüz</span>'));
  assert.match(app, /if \(k === 'ui'\) return uiSettingsSheet\(\);/);
  for (const id of ['ui-hms', 'ui-ring', 'ui-fs', 'ui-ord', 'data-ui-choice', "chkRow('heroRotate'"]) assert.ok(app.includes(id), id);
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
