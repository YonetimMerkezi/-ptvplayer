// Müzik ve radyo çalar: kuyruk sırası mantığı, oynatıcıya bağlanışı, "Şimdi çalan" (ICY) zinciri, birleşik Medya merkezi ve webOS radyo ekranı
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { moveIndex, removeIndex } from '../www/js/music-ui.js';

const oku = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('moveIndex: satır taşınınca oynayanın yeni sırası doğru hesaplanır', () => {
  const a = ['a', 'b', 'c', 'd', 'e'];
  assert.equal(moveIndex(a, 2, 0, 2), 0); // oynayan taşındı
  assert.deepEqual(a, ['c', 'a', 'b', 'd', 'e']);
  const b = ['a', 'b', 'c', 'd', 'e'];
  assert.equal(moveIndex(b, 0, 3, 2), 1); // oynayanın önünden arkasına geçti
  assert.deepEqual(b, ['b', 'c', 'd', 'a', 'e']);
  const c = ['a', 'b', 'c', 'd', 'e'];
  assert.equal(moveIndex(c, 4, 1, 2), 3); // arkasından önüne geçti
  assert.deepEqual(c, ['a', 'e', 'b', 'c', 'd']);
  const d = ['a', 'b', 'c', 'd'];
  assert.equal(moveIndex(d, 3, 2, 0), 0); // oynayanı etkilemeyen taşıma
  assert.deepEqual(d, ['a', 'b', 'd', 'c']);
  const e = ['a', 'b'];
  assert.equal(moveIndex(e, 0, 5, 1), 1); // sınır dışı: değişmez
  assert.deepEqual(e, ['a', 'b']);
});

test('removeIndex: oynayan çıkarılamaz, öndeki çıkarılınca sıra bir azalır', () => {
  const a = ['a', 'b', 'c', 'd'];
  assert.equal(removeIndex(a, 2, 2), -1);
  assert.deepEqual(a, ['a', 'b', 'c', 'd']);
  assert.equal(removeIndex(a, 0, 2), 1);
  assert.deepEqual(a, ['b', 'c', 'd']);
  assert.equal(removeIndex(a, 2, 1), 1);
  assert.deepEqual(a, ['b', 'c']);
});

test('ses öğesi (radyo/müzik) video denetimleri yerine müzik çalar görünümünde açılır', () => {
  const ui = oku('www/js/player-ui.js');
  assert.match(ui, /import \{ createMusicView, removeIndex, moveIndex \} from '\.\/music-ui\.js'/);
  assert.match(ui, /const musicUi = \(item\) => !!\(item && item\.audio && !item\.cast\)/);
  assert.match(ui, /function renderMusicView\(st\)/);
  assert.match(ui, /classList\.toggle\('mpv'/);
  // Görünüm açıkken oynatıcının video hareketleri ve kısayolları devreye girmez
  assert.match(ui, /if \(mpView\.shown\) \{\s*gest\.id = null;/);
  assert.match(ui, /moreOpen \|\| mpView\.shown \|\|/);
  const css = oku('www/css/app.css');
  assert.match(css, /#player\.mpv #pl-ui/);
  assert.match(css, /@keyframes mp-d1/);
  assert.match(css, /prefers-reduced-motion[\s\S]*\.mz-bg/);
  // Kumandada liste/menü açıkken odak orada kalır
  assert.match(oku('www/js/dpad.js'), /#pl-mp:not\(\[hidden\]\)/);
});

test('müzik çalar: kendi listesi, hareketli arka plan ve kaydırma hareketleri', () => {
  const m = oku('www/js/music-ui.js');
  for (const s of ['mz-bg', 'mz-sheet', 'mz-art', 'mz-wave', 'mz-drag', 'mz-menu']) assert.ok(m.includes(s), s);
  assert.match(m, /openList/);
  assert.match(m, /closeList/);
  assert.match(m, /act\.minimize/);
  assert.match(m, /act\.fav/);
});

test('Şimdi çalan: ICY başlığı yerelden JS oynatıcı durumuna, mini çalara kadar taşınır', () => {
  const j = oku('android/app/src/main/java/com/koruk/iptv/IptvPlayerPlugin.java');
  assert.match(j, /import androidx\.media3\.extractor\.metadata\.icy\.IcyInfo;/);
  assert.match(j, /public void onMetadata\(Metadata metadata\)/);
  assert.match(j, /notifyListeners\("streamTitle"/);
  assert.match(oku('www/js/engine.js'), /add\('streamTitle'/);
  const p = oku('www/js/player.js');
  assert.match(p, /streamTitle: ''/);
  assert.match(p, /type === 'streamTitle'/);
  assert.match(oku('www/js/player-ui.js'), /streamTitle/);
});

test('Medya merkezi: Dinle / İzle / Fotoğraf / Klasörler sekmeleri; radyo ve müzik Dinle sekmesinde', () => {
  const l = oku('www/js/library-ui.js');
  assert.match(l, /const LB_TABS = \[\['listen', 'Dinle'/);
  assert.match(l, /store\.pref\('lb\.tab', 'listen'\)/);
  assert.match(l, /function listenHtml\(/);
  assert.match(l, /data-rfav/);
  assert.match(l, /data-mopen/);
  const a = oku('www/js/app.js');
  assert.match(a, /radio: \(\) => \(kidActive\(\) \? null : \{ favs: \(\) => radioFavs\(store\)/);
});

test('webOS: listedeki radyo kanalı video yerine radyo ekranında çalar (durağan)', () => {
  const p = oku('webos/src/screens/player.js');
  assert.match(p, /import \{ isListRadio \} from '\.\.\/\.\.\/\.\.\/www\/js\/radio\.js'/);
  assert.match(p, /class="p-radyo"/);
  assert.match(p, /\(radyo\(\) \? ' radyo' : ''\)/);
  assert.match(p, /function radyoCiz\(\)/);
  const css = oku('webos/css/tv.css');
  assert.match(css, /\.player\.radyo \.p-radyo \{ display: block; \}/);
  assert.doesNotMatch(css, /pr-[a-z]+ [\d.]+s [^;]*infinite/, 'webOS radyo ekranı durağan (eski TV\'lerde sürekli animasyon tuşları geciktirir)');
  assert.match(css, /\.player\.pn \.pr-logo/);
});

test('müzik çaları .mz sınıflarını kullanır: çoklu ekranın .mp kutuları opak olmaz (yerel video WebView\'in altında görünür)', () => {
  const css = oku('www/css/app.css');
  const kurallar = [...css.matchAll(/(^|\n)([^{}\n]*)\{([^}]*)\}/g)].filter((m) => /(^|[\s,])\.mp(?=[\s.,:{>[)]|$)/.test(m[2]));
  assert.ok(kurallar.length > 0);
  for (const k of kurallar) assert.ok(!/background/.test(k[3]) || /\.mp-/.test(k[2]), 'çoklu ekran .mp arka plan almaz: ' + k[2].trim());
  assert.match(css, /\n\.mz \{ position: absolute;[^}]*background: #070a12;/, 'müzik çaları kendi .mz sınıfında');
  const m = oku('www/js/music-ui.js');
  assert.ok(!/(?<![\w-])mp-[a-z]/.test(m), 'müzik çalarında mp- sınıfı kalmadı');
  assert.match(m, /el\.className = 'mz';/);
  assert.match(oku('www/js/dpad.js'), /\.mz-sheet:not\(\[hidden\]\)/);
});
