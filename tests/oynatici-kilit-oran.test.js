// Android oynatıcı: (1) kilit yazısı kendiliğinden solar, dokununca/tuşa basınca döner; (2) seçilen en-boy kipi her yayında ve ilk açılışta geçerlidir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const oku = (yol) => readFileSync(new URL('../' + yol, import.meta.url), 'utf8');
const ui = oku('www/js/player-ui.js');
const css = oku('www/css/app.css');
const java = oku('android/app/src/main/java/com/koruk/iptv/IptvPlayerPlugin.java');

test('kilit yazısı: kilitlenince görünür, birkaç saniye sonra solar; boşa dokununca/tuşa basınca yeniden görünür', () => {
  assert.match(ui, /const LOCK_HINT_MS = 3000;/);
  assert.match(ui, /root\.classList\.add\('lock-hint'\);[\s\S]*?setTimeout\(\(\) => root\.classList\.remove\('lock-hint'\), LOCK_HINT_MS\)/);
  // kilitlenince bir kez gösterilir; kilit açılınca sınıf ve sayaç temizlenir
  assert.match(ui, /clearTimeout\(lockHintTimer\);\s*root\.classList\.remove\('lock-hint'\);\s*if \(playerLocked\) lockHint\(\);/);
  // yazının kendisine dokunmak kilidi açar, başka yere dokunmak yazıyı gösterir
  assert.match(ui, /root\.addEventListener\('pointerdown', \(e\) => \{\s*if \(playerLocked && !e\.target\.closest\('#pl-unlock'\)\) lockHint\(\);/);
  assert.match(ui, /if \(open && playerLocked\) lockHint\(\);/); // kumanda
  assert.match(css, /#player\.locked \.pl-unlock \{[^}]*opacity: 0;[^}]*pointer-events: none;/);
  assert.match(css, /#player\.locked\.lock-hint \.pl-unlock \{[^}]*opacity: 1;[^}]*pointer-events: auto;/);
});

test('en-boy kipi: seçim her yayında (kanal/bölüm değişince de) yeniden uygulanır; dikey video istisnası yalnız o yayına özeldir', () => {
  assert.match(ui, /function keepResize\(st\) \{[\s\S]*?if \(resizeFor !== key\) \{[\s\S]*?engine\.setResize\(RESIZE\[resizeIdx\]\[0\]\)/);
  assert.match(ui, /\n    keepResize\(st\);\n/);
  assert.ok(!/fitPortraitVideo/.test(ui), 'eski ad kalmamalı');
  // açılış/kapanışta yayın anahtarları sıfırlanır
  assert.ok((ui.match(/resizeFor = null;/g) || []).length >= 3);
});

test('en-boy kipi: Android yerel görünüm henüz kurulmamışken seçilen kip saklanır ve görünüm kurulunca uygulanır', () => {
  assert.match(java, /private int resizeModeWanted = AspectRatioFrameLayout\.RESIZE_MODE_FIT;/);
  assert.match(java, /resizeModeWanted = m;\s*if \(playerView != null\) playerView\.setResizeMode\(m\);/);
  assert.match(java, /parent\.addView\(playerView, 0\);[^\n]*\n\s*playerView\.setResizeMode\(resizeModeWanted\);/);
});
