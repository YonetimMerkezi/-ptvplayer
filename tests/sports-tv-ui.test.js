// Spor ekranı TV düzeni (üç sütun): kaynak denetimi; davranış tests/e2e/spor-tv.cjs ile gerçek tarayıcıda denenir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ui = kaynak('www/js/sports-ui.js');
const css = kaynak('www/css/app.css');

test('TV düzeni yalnız TV kipinde kurulur; telefon sayfası aynı kalır', () => {
  assert.match(ui, /const tvUi = !nui && \(env\.tv != null \? !!env\.tv : document\.documentElement\.classList\.contains\('tv'\)\);/); // yeni arayüzde sütunlu düzen yok (vitrin)
  assert.match(ui, /cls: tvUi \? 'sp-pg sp-tvx' : nui \? 'sp-pg sp-nx' : 'sp-pg',/);
  assert.match(ui, /html: tvUi \? tvHtml : nui \? nuiHtml : phoneHtml,/);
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
  assert.match(ui, /\(tvUi \|\| \(nui && sideOn\(\)\)\) && \(e\.key === 'ArrowRight'/); // yeni arayüzde de satır ↔ panel geçişi
  assert.match(ui, /play\(g\.channels\.map\(\(c\) => c\.item\), ci\)/);
  assert.match(ui, /sch: a\.dataset\.sch/);
});

test('TV düzeni CSS: yalnız .sp-tvx altında ve telefon sınıflarıyla çakışmaz', () => {
  assert.match(css, /\.sp-tv3 \{ flex: 1; min-height: 0; display: grid; grid-template-columns:/);
  assert.match(css, /\.sp-tvx #sp-days \{/);
  assert.match(css, /\.sp-scard \{/);
  assert.doesNotMatch(css, /^\.sp-sc \{ flex: none/m);
});

test('TV sağ panel: sekmeler, gömülü ayrıntı, puan durumu; ayrıntı modülü gömülü kipi destekler', () => {
  const det = readFileSync(new URL('../www/js/sports-detail-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /const SIDE_TABS = \[\['skor', 'Skor'\], \['olay', 'Olaylar'\], \['kadro', 'Kadro'\], \['ist', 'İstatistik'\], \['puan', 'Puan durumu'\]\];/);
  assert.match(ui, /mod\.openMatchDetail\(detailEnv\(true\), m, \{ mount: emb \}\);/); // gömülü: takip ve hatırlatıcı yok
  assert.match(ui, /if \(!hasPro\('sportdetail'\)\)/); // Pro kapısı ayrıntı ekranıyla aynı
  assert.match(ui, /fav: embed \? null :/);
  assert.match(ui, /remind: rem && !embed/);
  assert.match(det, /export function openMatchDetail\(env, m, opts = \{\}\)/);
  assert.match(det, /opts\.mount\.replaceChildren\(host\)/);
  for (const k of ['t-olay', 't-kadro', 't-ist']) assert.ok(det.includes(`sd-sec ${k}`), k);
  assert.match(css, /\.sp-emb\[data-tab="olay"\] \.sd-sec:not\(\.t-olay\)/);
});
