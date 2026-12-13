import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES, DEFAULT_THEME, DEFAULT_PRO_THEMES, LEGACY_THEMES, themeById, applyTheme, cleanProThemes, proThemeIds, isProTheme, previewUrl } from '../www/js/theme.js';

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/css/app.css'), 'utf8');
const tcss = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/css/themes.css'), 'utf8');
const fcss = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/css/fonts.css'), 'utf8');
const index = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/index.html'), 'utf8');

test('tema listesi: sekiz tasarım dili, varsayılan Zevora, kimlikler benzersiz, bilinmeyen kimlik varsayılana döner', () => {
  assert.equal(DEFAULT_THEME, 'zevora');
  assert.deepEqual(THEMES.map((t) => t.id), ['zevora', 'cinema', 'arcade', 'stadium', 'gazette', 'candy', 'nordic', 'sunrise']);
  assert.deepEqual(THEMES.filter((t) => t.light).map((t) => t.id), ['gazette', 'candy', 'nordic', 'sunrise']);
  assert.equal(themeById('yok').id, 'zevora');
  assert.equal(themeById('cinema').id, 'cinema');
});

test('eski temalar en yakın yeni temaya taşınır; hepsinin karşılığı var', () => {
  const old = ['green', 'blue', 'cyan', 'purple', 'orange', 'red', 'cards', 'solid', 'neon', 'sunset', 'midnight', 'ocean', 'graphite', 'rose', 'daylight', 'sand', 'mint', 'lavender', 'paper'];
  for (const id of old) assert.ok(THEMES.some((t) => t.id === LEGACY_THEMES[id]), `${id}: yeni karşılığı yok`);
  assert.equal(themeById('green').id, 'zevora');
  assert.equal(themeById('red').id, 'cinema');
  assert.equal(themeById('sand').id, 'gazette');
  const doc = { documentElement: { dataset: {} }, querySelector: () => null };
  assert.equal(applyTheme('purple', doc), 'arcade');
  assert.equal(doc.documentElement.dataset.theme, 'arcade');
});

test('her tema kendi tasarım dilini tanımlar: renkler, yazı tipi, köşeler, odak halkası; yazı tipleri dosyada var', () => {
  for (const t of THEMES) {
    const own = (tcss.match(new RegExp(`html\\[data-theme="${t.id}"\\] \\{([^}]*)\\}`)) || [])[1];
    assert.ok(own, `${t.id}: tema bloğu yok`);
    for (const k of ['--bg', '--surface', '--raised', '--line', '--text', '--muted', '--accent', '--accent-ink', '--font-display', '--r', '--r-btn', '--r-chip', '--ring']) assert.ok(own.includes(k + ':'), `${t.id}: ${k} eksik`);
    for (let i = 0; i <= 8; i++) assert.ok(own.includes(`--p${i}:`), `${t.id}: --p${i} eksik`);
    assert.ok((tcss.match(new RegExp(`html\\[data-theme="${t.id}"\\][^{]*\\{`, 'g')) || []).length >= 8, `${t.id}: bileşen kuralları az (yalnız renk değişikliği olmamalı)`);
    const fam = own.match(/--font-display: '([^']+)'/)[1];
    assert.ok(fcss.includes(`font-family: '${fam}'`), `${t.id}: ${fam} yazı tipi tanımlı değil`);
  }
  for (const f of [...fcss.matchAll(/url\(\.\.\/fonts\/([^)]+)\)/g)].map((m) => m[1])) assert.ok(existsSync(join(dirname(fileURLToPath(import.meta.url)), '../www/fonts', f)), `yazı tipi dosyası yok: ${f}`);
  assert.match(fcss, /latin-ext/, 'Türkçe karakterler (latin-ext) dahil');
  assert.ok(index.indexOf('css/fonts.css') < index.indexOf('css/app.css') && index.indexOf('css/app.css') < index.indexOf('css/themes.css'), 'stil sırası: yazı tipleri, uygulama, temalar');
  assert.ok(existsSync(join(dirname(fileURLToPath(import.meta.url)), '../www/fonts/LICENSES')), 'yazı tipi lisansları');
});

test('applyTheme: data-theme, data-multi, data-light ve tarayıcı çubuğu rengi', () => {
  const attrs = {};
  const doc = { documentElement: { dataset: {} }, querySelector: () => ({ setAttribute: (k, v) => (attrs[k] = v) }) };
  assert.equal(applyTheme('gazette', doc), 'gazette');
  assert.equal(doc.documentElement.dataset.light, '1');
  assert.equal('multi' in doc.documentElement.dataset, false, 'tek vurgulu tema');
  assert.equal(attrs.content, themeById('gazette').bar);
  assert.equal(applyTheme('arcade', doc), 'arcade');
  assert.equal('light' in doc.documentElement.dataset, false);
  assert.equal(doc.documentElement.dataset.multi, '1');
  assert.equal(doc.documentElement.dataset.vivid, 'neon');
  assert.equal(applyTheme('bozuk', doc), 'zevora');
});

test('Pro temalar: işaretleme yoksa işaretli temalar Pro, varsayılan tema hiçbir zaman Pro olamaz; eski kimlik yenisine sayılır', () => {
  assert.deepEqual(DEFAULT_PRO_THEMES, ['cinema', 'arcade', 'stadium', 'gazette', 'candy', 'sunrise']);
  assert.deepEqual(proThemeIds(null), DEFAULT_PRO_THEMES);
  assert.equal(isProTheme('cinema', null), true);
  assert.equal(isProTheme('nordic', null), false);
  assert.equal(isProTheme('red', null), true, 'eski kimlik (red → cinema)');
  assert.deepEqual(proThemeIds(['nordic', 'candy']), ['nordic', 'candy']);
  assert.deepEqual(proThemeIds([]), []);
  assert.deepEqual(cleanProThemes(['nordic', 'nordic', 'yok', 5, null, DEFAULT_THEME, 'candy']), ['nordic', 'candy']);
  assert.equal(cleanProThemes('nordic'), null);
  assert.equal(isProTheme(DEFAULT_THEME, [DEFAULT_THEME]), false);
});

test('açık temalar: odak halkası, vitrin gölgesi ve sabit beyaz yazılar açık zemine uyarlanır', () => {
  assert.match(css, /html\[data-light\] \{ --ring: #0b1220;/);
  assert.match(css, /html\[data-light\] #hero-bg::after \{/);
  for (const t of THEMES.filter((x) => x.light)) assert.match(tcss, new RegExp(`html\\[data-theme="${t.id}"\\] \\{[^}]*--text: #[0-3]`), `${t.id}: koyu yazı`);
});

test('ayar kutuları (.set-tile) renklerini temadan alır, sabit renk yok', () => {
  const rules = css.split('\n').filter((l) => l.startsWith('.set-tile'));
  assert.ok(rules.length >= 3, '.set-tile kuralları bulunamadı');
  for (const l of rules) assert.doesNotMatch(l, /#[0-9a-fA-F]{3,8}\b/, `sabit renk kalmış: ${l}`);
  const all = rules.join('\n');
  assert.match(all, /background: var\(--raised\)/);
  assert.match(all, /\.set-tile \.ic \{[^}]*color: var\(--accent\)/);
});

test('canlı temalar: her ana kutu için üç biçimde de kural var, palet kutulara bağlı', () => {
  for (const k of ['live', 'movie', 'series', 'today']) assert.ok(css.includes(`html[data-vivid] .tile.t-${k} {`), `canlı tema: ${k} kutusu`);
  for (const v of ['glass', 'solid', 'neon']) {
    assert.ok(css.includes(`html[data-vivid=${v}] .tile:not(.mini) {`), `${v}: ana kutu biçimi yok`);
    assert.ok(css.includes(`html[data-vivid=${v}] .set-tile`), `${v}: ayar kutusu biçimi yok`);
  }
  // ayar kutusu biçimleri genel .set-tile kurallarından SONRA gelmeli (aynı özgüllükte sıra belirler)
  assert.ok(css.indexOf('html[data-vivid=solid] .set-tile {') > css.indexOf('html[data-multi] .set-tile .ic {'));
});

test('çok renkli temalarda her sekme, her ayar kutusu ve ana kutu için renk kuralı var', () => {
  const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/index.html'), 'utf8');
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/js/app.js'), 'utf8');
  const tabs = [...html.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]);
  assert.ok(tabs.length >= 6);
  for (const t of tabs) assert.ok(css.includes(`html[data-multi] #tabs [data-tab=${t}]`), `sekme rengi yok: ${t}`);
  const sets = new Set([...app.matchAll(/class="set-tile" data-set="([a-z]+)"/g)].map((m) => m[1]));
  assert.ok(sets.size >= 12);
  for (const k of sets) assert.ok(css.includes(`html[data-multi] .set-tile[data-set=${k}]`), `ayar kutusu rengi yok: ${k}`);
});

test('her temanın kartında gerçek ana ekran görüntüsü var (scripts/theme-previews.py üretir)', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  for (const t of THEMES) {
    assert.equal(previewUrl(t.id), `img/themes/${t.id}.webp`);
    const f = join(root, 'www', previewUrl(t.id));
    assert.ok(existsSync(f), `${t.id}: ${previewUrl(t.id)} yok; scripts/theme-previews.py çalıştırın`);
    const size = statSync(f).size;
    assert.ok(size > 4000 && size < 120000, `${t.id}: görüntü boyutu beklenmedik (${size} bayt)`);
    assert.equal(readFileSync(f).subarray(8, 12).toString(), 'WEBP', `${t.id}: WebP değil`);
  }
  assert.equal(previewUrl('bozuk'), 'img/themes/zevora.webp', 'bilinmeyen kimlik varsayılana düşer');
});

test('tema sayfası: Uygula düğmesi yok, dokununca hemen uygulanır; Pro kilidi uygulamadan önce sorulur', () => {
  const app = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../www/js/app.js'), 'utf8');
  const sheet = app.slice(app.indexOf('function themeSheet() {'), app.indexOf('function generalSheet() {'));
  assert.ok(sheet.length > 400);
  assert.doesNotMatch(sheet, /theme-apply|>Uygula<|'Uygula'/, 'Uygula düğmesi kalmamalı');
  assert.match(sheet, /needPro\('themes'\)/, 'Pro tema için üyelik sorulmalı');
  assert.ok(sheet.indexOf("needPro('themes')") < sheet.indexOf('applyTheme('), 'kilit, uygulamadan önce denetlenmeli');
  assert.match(sheet, /store\.setPref\('set\.theme'/, 'seçim hemen kaydedilmeli');
  assert.doesNotMatch(sheet, /api\.close\(\)/, 'sayfa seçimle kapanmamalı');
  assert.doesNotMatch(css, /\.theme-apply-bar|\.theme-preview/, 'eski çizimli önizleme ve Uygula çubuğu CSS\'i kalmamalı');
  assert.match(css, /\.theme-pro \{[^}]*background:#facc15; color:#1a1300/, 'sarı dolguda koyu yazı');
});

test('çok renkli temalarda vurgu rengi bölüme göre: her sekme ve her tam sayfa bir renge bağlı, sekme işareti yazılıyor', () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '../www');
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  const app = readFileSync(join(dir, 'js/app.js'), 'utf8');
  const tabs = [...html.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]);
  for (const t of [...tabs, 'multi']) assert.match(css, new RegExp(`html\\[data-multi\\]\\[data-sec=${t}\\] \\{ --pc: var\\(--p[0-8]\\); \\}`), `bölüm rengi yok: ${t}`);
  assert.match(app, /document\.documentElement\.dataset\.sec = S\.source \? S\.tab : 'home'/);
  // Tüm openPage sınıfları: ya renge bağlı ya da bilerek bulunduğu sekmenin rengini alır (dt-*: film/dizi ayrıntısı); st-pg, sp-pg'den; td-pick, td-pg'den gelir
  const bilerek = new Set(['dt-pg', 'dt-sp', 'st-pg', 'td-pick']);
  const dosyalar = ['app.js', 'ui.js', 'today-ui.js', 'sports-ui.js', 'sports-table-ui.js', 'sports-detail-ui.js', 'series-flow-ui.js', 'library-ui.js', 'cast-ui.js', 'radio-ui.js'];
  const sinif = new Set();
  for (const f of dosyalar) for (const m of readFileSync(join(dir, 'js', f), 'utf8').matchAll(/cls: '([^']*)'/g)) m[1].split(/\s+/).forEach((c) => c && sinif.add(c));
  assert.ok(sinif.size >= 15, 'sayfa sınıfları bulunamadı');
  const secici = css.match(/html\[data-multi\]\[data-sec\], html\[data-multi\] :is\(([^)]*)\) \{/);
  assert.ok(secici, 'sayfa vurgu kuralı yok');
  // lc-… : vitrin kutusu sınıfları (library-ui'daki kutu tanımlarında da `cls:` yazılır); sayfa değildir
  for (const c of sinif) assert.ok(/^lc-/.test(c) || bilerek.has(c) || secici[1].includes('.' + c), `sayfa rengi tanımsız: ${c} (CSS'e ekleyin ya da testte bilerek ayırın)`);
  // Dolgu üstü yazı koyu kalır
  assert.match(css, /--accent: var\(--pc\); --accent-ink: #0a1118;/);
});

test('çok renkli temalarda sayfa içi renk dağılımı: öğeler paletin altı rengini sırayla alır, koyu yazı korunur, liste satırlarına sıra sınıfı yazılır', () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '../www');
  const app = readFileSync(join(dir, 'js/app.js'), 'utf8');
  const sira = ['p1', 'p4', 'p6', 'p2', 'p5', 'p3'];
  sira.forEach((p, i) => {
    assert.ok(css.includes(`html[data-multi] .k${i} { --k: var(--${p}); }`), `.k${i} rengi yok`);
    assert.match(css, new RegExp(`html\\[data-multi\\] :is\\([^\\n]*\\):nth-child\\(6n\\+${i + 1}\\) \\{ --k: var\\(--${p}\\); \\}`), `${i + 1}. sıra döngüsü yok`);
  });
  // Bugün TV'de türleri ve Favoriler sekmeleri kendi rengini taşır
  for (const [k, p] of [['spor', 'p1'], ['film', 'p2'], ['dizi', 'p3']]) assert.ok(css.includes(`html[data-multi] .td-k[data-kind=${k}] { --k: var(--${p}); }`), `tür rengi yok: ${k}`);
  for (const k of ['live', 'movie', 'series']) assert.match(css, new RegExp(`html\\[data-multi\\] #fseg \\[data-k=${k}\\] \\{ --k: var\\(--p[0-8]\\); \\}`), `Favoriler rengi yok: ${k}`);
  // --k → --accent çevirisi: ayar kartlarının içi kartın rengini korur, dolgu üstü yazı koyu
  const benimse = css.match(/html\[data-multi\] :is\(([^\n]*)\):not\(\.set-card \*\) \{ --accent: var\(--k, var\(--pc\)\); --accent-ink: #0a1118;/);
  assert.ok(benimse, 'benimseme kuralı yok');
  for (const c of ['.td-k', '.chips .chip', '.seg button', '.gd-day', '.td-r', '.guide-category-head', '.sp-m', '.src', '.sect', '.home-row', '.cat-tile']) assert.ok(benimse[1].includes(c), `renk dağılımına girmeyen öğe: ${c}`);
  // Sanal liste satırları sıra sınıfı alır: kategori, kanal, rehber kanalı
  assert.match(app, /const kc = \(i\) => ' k' \+ \(i % 6\);/);
  assert.ok((app.match(/\$\{kc\(i\)\}/g) || []).length >= 5, 'liste satırlarında kc(i) kullanılmalı');
  // Sarı (p7) dolguda beyaz yazı olmaz: dağılım kurallarında beyaz yazı yok
  const blok = css.slice(css.indexOf('/* Çok renkli temalarda sayfa içi dağılım'), css.indexOf('* { box-sizing'));
  assert.ok(blok.length > 2500);
  assert.doesNotMatch(blok, /color:\s*#fff\b|color:\s*white/i, 'dağılım kurallarında beyaz yazı olmamalı');
});


