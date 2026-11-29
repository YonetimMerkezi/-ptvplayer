// Spor ekranı TV düzeni (üç sütun): kaynak denetimi; davranış tests/e2e/spor-tv.cjs ile gerçek tarayıcıda denenir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ui = kaynak('www/js/sports-ui.js');
const css = kaynak('www/css/app.css');

test('TV düzeni yalnız TV kipinde kurulur; telefon sayfası aynı kalır', () => {
  assert.match(ui, /const tvUi = env\.tv != null \? !!env\.tv : document\.documentElement\.classList\.contains\('tv'\);/);
  assert.match(ui, /cls: tvUi \? 'sp-pg sp-tvx' : 'sp-pg',/);
  assert.match(ui, /html: tvUi \? tvHtml : phoneHtml,/);
  assert.match(ui, /const phoneHtml = `<div class="sp-top">/);
});

test('TV düzeni: mevcut kimlikler korunur (gün, lig, liste, durum, yenile, puan durumu) ve sağ panel eklenir', () => {
  const tv = ui.slice(ui.indexOf('const tvHtml'), ui.indexOf('const page = openPage'));
  for (const id of ['sp-lgs', 'sp-days', 'sp-list', 'sp-upd', 'sp-ref', 'sp-tab', 'sp-side']) assert.ok(tv.includes(`id="${id}"`), id);
});

test('TV düzeni: canlı sayaç, sütun geçişi, kanal Tamam ve odak korunumu', () => {
  assert.match(ui, /function lgsTvHtml\(all, chips, favN, sayi\)/);
  assert.match(ui, /class="lv"/);
  assert.match(ui, /if \(inLg\) to = q\('\.sp-m\.sel'\)/);
  assert.match(ui, /play\(g\.channels\.map\(\(c\) => c\.item\), ci\)/);
  assert.match(ui, /sch: a\.dataset\.sch/);
});

test('TV düzeni CSS: yalnız .sp-tvx altında ve telefon sınıflarıyla çakışmaz', () => {
  assert.match(css, /\.sp-tv3 \{ flex: 1; min-height: 0; display: grid; grid-template-columns:/);
  assert.match(css, /\.sp-tvx #sp-days \{/);
  assert.match(css, /\.sp-scard \{/);
  assert.doesNotMatch(css, /^\.sp-sc \{ flex: none/m);
});
