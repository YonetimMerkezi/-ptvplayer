import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOME_SECTIONS, DEFAULT_ORDER, normalizeOrder, moveSection, isDefaultOrder, sectionLabel, sectionsOf, defaultOrderOf, homeOrderKey } from '../www/js/home-order.js';

test('varsayılan sıra bugünkü ana ekran sırasıdır; kimlikler tekil ve etiketli', () => {
  assert.deepEqual(DEFAULT_ORDER, ['explore', 'tools', 'continue', 'recent', 'fresh', 'picks', 'new', 'radio']);
  assert.equal(new Set(DEFAULT_ORDER).size, DEFAULT_ORDER.length);
  assert.ok(HOME_SECTIONS.every((s) => s.label && s.hint));
  assert.equal(sectionLabel('new'), 'Şu an sinemalarda');
  assert.equal(sectionLabel('yok'), 'yok');
});

test('normalizeOrder: geçerli kayıt korunur; bilinmeyen/tekrar atılır; eksikler varsayılan komşusunun arkasına konur', () => {
  assert.deepEqual(normalizeOrder(DEFAULT_ORDER), DEFAULT_ORDER);
  assert.deepEqual(normalizeOrder(null), DEFAULT_ORDER);
  assert.deepEqual(normalizeOrder('x'), DEFAULT_ORDER);
  assert.deepEqual(normalizeOrder([]), DEFAULT_ORDER);
  const swapped = ['new', 'radio', 'explore', 'tools', 'continue', 'recent', 'fresh', 'picks'];
  assert.deepEqual(normalizeOrder(swapped), swapped);
  const dirty = normalizeOrder(['new', 'new', 'zzz', 7, null, 'explore']);
  assert.deepEqual(dirty.slice(0, 3), ['new', 'radio', 'explore'], 'tekrar ve bilinmeyen atılır; eksik “radio” varsayılan komşusu “new”in arkasına');
  assert.deepEqual([...dirty].sort(), [...DEFAULT_ORDER].sort());
  assert.equal(normalizeOrder(['new', 'new', 'zzz']).length, DEFAULT_ORDER.length);
  // eksik bölüm: kayıtta 'recent' yok → varsayılandaki önceki komşusu 'continue'nun arkasına
  assert.deepEqual(normalizeOrder(['radio', 'continue', 'fresh', 'explore', 'tools', 'picks', 'new']), ['radio', 'continue', 'recent', 'fresh', 'explore', 'tools', 'picks', 'new']);
  // ilk bölüm eksik ve komşusu yok → en başa
  assert.equal(normalizeOrder(DEFAULT_ORDER.slice(1))[0], 'explore');
});

test('moveSection: yukarı, aşağı, en üste, en alta; uçlarda yerinde kalır; bilinmeyen kimlik sırayı bozmaz', () => {
  assert.deepEqual(moveSection(DEFAULT_ORDER, 'new', 'top'), ['new', 'explore', 'tools', 'continue', 'recent', 'fresh', 'picks', 'radio']);
  assert.deepEqual(moveSection(DEFAULT_ORDER, 'explore', 'bottom').slice(-2), ['radio', 'explore']);
  assert.deepEqual(moveSection(DEFAULT_ORDER, 'recent', 'up').slice(2, 5), ['recent', 'continue', 'fresh']);
  assert.deepEqual(moveSection(DEFAULT_ORDER, 'recent', 'down').slice(2, 5), ['continue', 'fresh', 'recent']);
  assert.deepEqual(moveSection(DEFAULT_ORDER, 'explore', 'up'), DEFAULT_ORDER);
  assert.deepEqual(moveSection(DEFAULT_ORDER, 'radio', 'down'), DEFAULT_ORDER);
  assert.deepEqual(moveSection(DEFAULT_ORDER, 'yok', 'top'), DEFAULT_ORDER);
  const once = moveSection(null, 'new', 'top');
  assert.equal(once[0], 'new');
  assert.equal(once.length, DEFAULT_ORDER.length);
  assert.equal(isDefaultOrder(DEFAULT_ORDER), true);
  assert.equal(isDefaultOrder(once), false);
  assert.equal(isDefaultOrder(null), true);
});

test('bağlantı: ana ekran bölümleri kayıtlı sırayla dizilir; ayarlarda sıra sayfası ve sıfırlama var', () => {
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /from '\.\/home-order\.js'/);
  assert.match(app, /normalizeOrder\(store\.pref\('set\.homeOrder', \[\]\)\)\.map\(\(id\) => sections\[id\] \|\| ''\)\.join\(''\)/, 'bölümler kayıtlı sırayla birleşir');
  for (const id of DEFAULT_ORDER) assert.match(app, new RegExp(`\\b${id}: `), `renderHome bölümü: ${id}`);
  assert.match(app, /btnRow\('ui-ord', 'Ana sayfa bölüm sırası'/);
  assert.match(app, /function homeOrderSheet\(/);
  assert.match(app, /save\(moveSection\(order\(\), row\.dataset\.id, b\.dataset\.m, ui\)\)/);
  assert.match(app, /store\.setPref\(key, list\)/);
  assert.match(app, /const key = homeOrderKey\(ui\)/);
  assert.match(app, /reset\.addEventListener\('click', \(\) => save\(\[\]\)\)/, 'varsayılan sıraya dön');
});

test('ana ekran: "Son eklenen" bölümü filmlerin yanında son eklenen dizileri de gösterir (aynı bölüm, aynı sıra ayarı)', () => {
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  assert.equal(sectionLabel('fresh'), 'Son eklenen filmler ve diziler');
  assert.match(app, /const freshOf = \(kind\) => freshUnique\(kind, 12\);/);
  assert.match(app, /function freshUnique\(kind, limit\) \{\s*return uniqueTitles\(newestItems\(visibleAll\(kind\)\), kind, limit\);/, 'yeni eklenenler ortak yardımcıdan gelmeli');
  assert.match(app, /function uniqueTitles\(list, kind, limit\) \{[\s\S]*?\.slice\(0, limit\)/, 'adı+yılı aynı olan tek kutu yardımcısı bulunamadı');
  assert.match(app, /fresh: homeRow\('✨ Son eklenen filmler', fresh, 'movies'\) \+ homeRow\('📺 Son eklenen diziler', freshSeries, 'series'\)/);
  assert.equal(DEFAULT_ORDER.filter((id) => id === 'fresh').length, 1, 'yeni bölüm kimliği eklenmedi');
});

test('yeni arayüz: kendi bölümleri, varsayılan sırası ve kayıt anahtarı var; klasik sıra etkilenmez', () => {
  assert.deepEqual(defaultOrderOf('nui'), ['football', 'continue', 'live', 'fresh', 'new', 'picks', 'radio']);
  assert.deepEqual(defaultOrderOf('classic'), DEFAULT_ORDER);
  assert.deepEqual(defaultOrderOf(), DEFAULT_ORDER);
  assert.deepEqual(sectionsOf('nui').map((s) => s.id).sort(), [...defaultOrderOf('nui')].sort(), 'sayfada gösterilen bölümler varsayılan sıradakilerle aynı');
  assert.deepEqual(sectionsOf('classic').map((s) => s.id), DEFAULT_ORDER);
  assert.ok(!sectionsOf('classic').some((s) => s.id === 'live'), 'Canlı TV satırı yalnız yeni arayüzde');
  assert.ok(!sectionsOf('nui').some((s) => ['explore', 'tools', 'recent'].includes(s.id)), 'menü varken Keşfet, Hızlı erişim ve Son izlenenler satırı yok');
  assert.equal(homeOrderKey('nui'), 'set.homeOrderNui');
  assert.equal(homeOrderKey('classic'), 'set.homeOrder');
  assert.equal(homeOrderKey(), 'set.homeOrder');
  assert.ok(HOME_SECTIONS.every((s) => s.label && s.hint));
  assert.deepEqual(normalizeOrder(null, 'nui'), defaultOrderOf('nui'));
  assert.deepEqual(normalizeOrder(['radio', 'new', 'explore', 'continue', 'zzz', 'radio'], 'nui'), ['football', 'radio', 'new', 'picks', 'continue', 'live', 'fresh'], 'klasik kimlikler yeni arayüz sırasına girmez; eksikler varsayılan komşusunun arkasına');
  assert.deepEqual(moveSection(null, 'new', 'top', 'nui'), ['new', 'football', 'continue', 'live', 'fresh', 'picks', 'radio']);
  assert.deepEqual(moveSection(null, 'live', 'down', 'nui').slice(0, 4), ['football', 'continue', 'fresh', 'live']);
  assert.equal(isDefaultOrder(null, 'nui'), true);
  assert.equal(isDefaultOrder(moveSection(null, 'radio', 'top', 'nui'), 'nui'), false);
  assert.equal(isDefaultOrder(defaultOrderOf('nui'), 'classic'), false, 'yeni arayüz sırası klasik için varsayılan değildir');
});

test('bağlantı: Bölüm sırası sayfası etkin ana ekranın bölümlerini ve kendi kaydını kullanır', () => {
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /const ui = nuiOn\(\) \? 'nui' : 'classic';/);
  assert.match(app, /const key = homeOrderKey\(ui\);/);
  assert.match(app, /store\.setPref\(key, list\);/);
  assert.match(app, /moveSection\(order\(\), row\.dataset\.id, b\.dataset\.m, ui\)/);
  assert.match(app, /sectionsOf\(ui\)\.find/);
});

test('TV ana ekranı film satırı: ayar, tercih anahtarı ve kaynak seçimi app.js ile cats.js arasında bağlı; ayar yalnız TV\'de görünür', () => {
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /nativePlugin && tvDetected \? selRow\('g-tvmv', 'TV ana ekranı film satırı'/);
  assert.match(app, /tvMovieSource\(visibleAll\('movie'\), store\.pref\(TV_MOVIE_ROW_KEY, 'auto'\)\)/);
  assert.match(app, /moviesTitle: src\.mode === 'category' \? src\.name : ''/);
  assert.match(app, /store\.setPref\(TV_MOVIE_ROW_KEY, normalizeTvMovieRow\(e\.target\.value\)\);\s*syncWatchNext\(true\)/, 'seçim hemen TV satırına yansımalı');
  assert.match(app, /<option value="\$\{esc\(v\)\}"/, 'kategori adı seçenek değerinde kaçışlanmalı');
});
