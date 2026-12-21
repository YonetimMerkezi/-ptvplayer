// Spor ekranı TV düzeni (üç sütun): kaynak denetimi; davranış tests/e2e/spor-tv.cjs ile gerçek tarayıcıda denenir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ui = kaynak('www/js/sports-ui.js');
const css = kaynak('www/css/app.css');

test('TV düzeni yalnız TV kipinde kurulur; telefon sayfası aynı kalır', () => {
  assert.match(ui, /const tvUi = tm \|\| \(!nui && \(env\.tv != null \? !!env\.tv : document\.documentElement\.classList\.contains\('tv'\)\)\);/); // yeni arayüzde sütunlu düzen yok (vitrin)
  assert.match(ui, /cls: tm \? 'sp-pg sp-tvx sp-tmx' : tvUi \? 'sp-pg sp-tvx' : nui \? 'sp-pg sp-nx' : 'sp-pg',/);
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
  assert.match(ui, /play\(g\.channels\.map\(\(c\) => c\.item\), ci, findMatch\(selId\)\)/);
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

test('Spor (yeni arayüz): sayfaya girişte odak ilk maçta; gün çiplerinde data-autofocus yok', () => {
  assert.match(ui, /function nrowHtml\(m, first = false\)/);
  assert.match(ui, /const focus = focusOnce \? focusOnce === m\.id : first;/, 'ana sayfadan gelinen maç yoksa ilk satır');
  assert.match(ui, /data-id="\$\{esc\(m\.id\)\}"\$\{focus \? ' data-autofocus' : ''\}/);
  assert.match(ui, /nrowHtml\(e\[0\], n\+\+ === 0\)/, 'listenin yalnız ilk satırı işaretlenir');
  // gün seçici (nui): ne kısa gün çipleri ne tarih düğmesi odağı çeker
  const nuiDay = ui.slice(ui.indexOf('// Kompakt gün seçici'), ui.indexOf('    } else {\n      const strip = dayStrip(t);')); // klasik gün şeridi (nui dışı) ayrı dal
  assert.ok(nuiDay.includes('data-day="${d}">'), 'gün çipi');
  assert.doesNotMatch(nuiDay, /data-autofocus/);
});

test('Spor sağ panel: sekmelerde sol/sağ ok sekmeler arasında gezer; yalnız ilk sekmeden Sol maç listesine döner', () => {
  assert.match(ui, /const tabs = t\.closest\('\.sp-stab'\) \? \[\.\.\.root\.querySelectorAll\('\.sp-stab'\)\] : null;/);
  assert.match(ui, /if \(ti >= 0 && \(e\.key === 'ArrowRight' \|\| ti > 0\)\) \{/);
  assert.match(ui, /to = tabs\[ti \+ \(e\.key === 'ArrowRight' \? 1 : -1\)\] \|\| t;/, 'sondan sonra Sağ yerinde kalır');
  assert.match(ui, /\} else if \(inSide\) to = q\('\.sp-m\.sel, \.sp-nm\.sel'\) \|\| q\(ROWS\);/, 'ilk sekme / kanal / tam tablo: Sol listeye döner');
});

test('Maç ayrıntısı: kompakt yatay skor kartı; olay satırı genel .home/.away sınıflarıyla çakışmaz; olay + istatistik/kadro iki sütun', () => {
  const det = kaynak('www/js/sports-detail-ui.js');
  // yan panel kartı: üstte lig · stadyum ve durum, altta tek satır "ad + logo | skor | logo + ad"
  assert.match(ui, /<div class="sp-slg"><span class="lg">\$\{esc\(where\)\}<\/span><b class="sp-sst/);
  assert.match(ui, /<div class="sp-sT h"><span>\$\{esc\(m\.home\.label\)\}<\/span>\$\{logo\(m\.home, m\.away\)\}<\/div>/);
  assert.doesNotMatch(ui, /sp-sven/);
  assert.match(css, /\.sp-stabs \{ flex: none; display: flex; gap: 2px;/); // tek parça sekme şeridi
  assert.match(css, /\.sp-stab \{ flex: 1 1 auto; min-width: 0;/);
  // tam sayfa: lig satırı + yenile düğmesi aynı satırda; takip yalnız yıldız
  assert.match(det, /<div class="sd-hl"><div class="sd-lg" id="sd-lg"><\/div>[\s\S]*?<button class="icon-btn" id="sd-ref"/);
  assert.match(det, /<div class="sd-team h">\$\{follow\('home'\)\}<span class="sd-tn">/);
  assert.doesNotMatch(det, /<span>\$\{on \? 'Takipte' : 'Takip et'\}<\/span>/);
  // ev sahibi/deplasman olay satırı: .home ana ekran sınıfıdır (padding 10px 28px 16px) — olay satırı sd-h / sd-a kullanır
  assert.match(det, /e\.side === 'home' \? 'sd-h' : e\.side === 'away' \? 'sd-a' : 'mid'/);
  assert.doesNotMatch(det, /class="sd-e \$\{e\.side \|\| 'mid'\}/);
  // iki sütun: olaylar solda; yayın, istatistik, kadro sağda (yalnız olay ile istatistik/kadro birlikte varken)
  assert.match(det, /box\.classList\.toggle\('two', !!\(el\.querySelector\('\.t-olay'\) && el\.querySelector\('\.t-ist, \.t-kadro'\)\)\);/);
  assert.match(css, /\.sd\.two \.t-olay \{ grid-column: 1; grid-row: 2 \/ 6; align-self: start; \}/);
  assert.match(css, /\.sd\.two \.t-kadro \{ grid-column: 2; grid-row: 4; \}/);
  assert.match(css, /#sd-body \{ display: contents; \}/);
  assert.match(css, /\.sd-sc \{ white-space: nowrap;/);
});

test('sağdaki maç paneli: aşağı/yukarı ok panelin içinde gezer, sola maç listesine atlamaz', () => {
  assert.match(ui, /import \{ scrollStep \} from '\.\/dpad\.js';/);
  const blok = ui.slice(ui.indexOf("if ((tvUi || (nui && sideOn())) && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.closest) {"));
  assert.ok(blok.length > 100, 'dikey ok bloğu yok');
  const b = blok.slice(0, blok.indexOf('Left/Right') > 0 ? blok.indexOf('Left/Right') : 2500);
  assert.match(b, /e\.target\.closest\('\.sp-sch, \.sp-sdet, \.sp-stab, \.sp-sback'\)/); // yalnız panelin kendi öğeleri
  assert.match(b, /scrollStep\(body, up \? 'up' : 'down'\)/); // içerik uzunsa panel kayar
  assert.match(b, /e\.preventDefault\(\);\n\s+if \(to !== here\) to\.focus\(\);\n\s+return;/); // ok tuşu hiçbir koşulda dpad'in sol sütuna atlamasına kalmaz
});

test('lig görünümü: aynı maçın iki kopyasında (ESPN + yayın akışı) kaynak sırası kazananı belirler, kanal öbüründen alınır; ad ve logo ESPN\'den kalır', () => {
  const ui = readFileSync(new URL('../www/js/sports-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /import \{[^}]*\brankOf\b[^}]*\} from '\.\/sports-ls\.js'/);
  assert.match(ui, /: rankOf\(m\) < rankOf\(k\) \? \[m, k\] : \[k, m\];\s*if \(!kanalli\(kal\) && kanalli\(at\)\) \{\s*tvFor\.set\(kal\.id, tvFor\.get\(at\.id\)\);/);
  assert.doesNotMatch(ui, /!kanalli\(k\) && kanalli\(m\) \? \[m, k\]/, 'kanalı olan kopya yalnız kanalı olduğu için kazanmaz');
});
