// TiviMate tarzı arayüz: saf mantık (tm.js) ve kritik bağlar (kaynak denetimi).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UI_MODES, uiModeOf, uiModePrefs, tmMenuItems, tmWindowStart, tmProgress, tmPickAction } from '../www/js/tm.js';
import { railItems } from '../www/js/nui.js';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('arayüz seçimi: Klasik / Yeni arayüz / TiviMate tarzı iki ayar anahtarına gidip gelir', () => {
  assert.deepEqual(UI_MODES.map(([k]) => k), ['classic', 'nui', 'tm']);
  for (const [k] of UI_MODES) assert.equal(uiModeOf(uiModePrefs(k)), k);
  assert.equal(uiModeOf({ newUi: false, tmUi: true }), 'classic', 'yeni arayüz kapalıyken TiviMate da kapalı');
  assert.equal(uiModeOf({}), 'nui', 'varsayılan yeni arayüz');
});

test('menü: Ara en üstte, TV/Film/Dizi, uygulamanın kendi bölümleri (Ana sayfa, Bugün, Spor, Çoklu ekran, Medya, Kayıtlar), Ayarlar en sonda; ayrı Rehber yok', () => {
  const ids = tmMenuItems(railItems({ native: true }), { native: true }).map((x) => x.id);
  assert.deepEqual(ids, ['search', 'home', 'live', 'movies', 'series', 'today', 'sport', 'multi', 'local', 'rec', 'favs', 'sources']);
  const web = tmMenuItems(railItems({}), {}).map((x) => x.id);
  assert.ok(web.includes('radio') && !web.includes('rec') && !web.includes('local'), 'tarayıcıda radyo var, kayıt ve medya merkezi yok');
  const kid = tmMenuItems(railItems({ kid: true, native: true }), { kid: true, native: true }).map((x) => x.id);
  assert.ok(!kid.includes('multi') && !kid.includes('rec'), 'çocuk modunda çoklu ekran ve kayıt yok');
  assert.equal(tmMenuItems(railItems({}), {}).find((x) => x.id === 'live').label, 'TV');
});

test('ızgara penceresi ve program seçimi', () => {
  const t = Date.parse('2026-12-20T20:08:00Z');
  assert.equal(tmWindowStart(t), Date.parse('2026-12-20T19:30:00Z'), 'şimdiden yarım saat önceki yarım saat');
  const p = { s: t - 600000, e: t + 3000000 };
  assert.ok(Math.abs(tmProgress(p, t) - 1 / 6) < 1e-9);
  assert.equal(tmPickAction(p, t), 'play', 'şimdiki program yayını açar');
  assert.equal(tmPickAction({ s: t + 60000, e: t + 120000 }, t), 'details', 'gelecek program ayrıntı/hatırlatıcı açar');
  assert.equal(tmPickAction(null, t), 'play', 'programı bilinmeyen kanal da açılır');
});

test('bağlar: ekranlar, önizleme penceresi, rehberi olmayan kanallara kısa EPG, oynatıcıda Tamam ile kanal listesi, sol menü kumandası', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /const tmOn = \(\) => nuiOn\(\) && setting\('tmUi'\);/);
  assert.match(app, /if \(tmLiveTab\) return renderTmLive\(v\);/);
  assert.match(app, /if \(tmOn\(\) && \(S\.tab === 'movies' \|\| S\.tab === 'series'\)\) return renderTmVod\(v, TAB_KIND\[S\.tab\]\);/);
  assert.match(app, /if \(el && \(splitOn\(\) \|\| tmOn\(\)\) && S\.tab === 'live'\) \{/, 'önizleme yayını TiviMate penceresinde');
  assert.match(app, /return l\.length \? l : shortEpgCache\.get\(sid\(\) \+ ':' \+ it\.id\) \|\| \[\];/, 'tam rehberde olmayan kanal kısa EPG ile dolar');
  assert.match(app, /shortEpgCache\.set\(key, await loadShortEpg\(src, net, it, 12\)\);/);
  assert.match(app, /if \(tmLive\(\)\) tmDrawGuide\(\); \/\/ TiviMate tarzı: rehber gelince ızgara programlarla dolar/);
  assert.match(app, /okOpensChannels: \(\) => tmOn\(\),/);
  assert.match(kaynak('www/js/player-ui.js'), /live && env\.okOpensChannels && env\.okOpensChannels\(\) && chpAvailable\(\)\) chpOpen\(\);/);
  const dpad = kaynak('www/js/dpad.js');
  assert.match(dpad, /const sideRail = !!cur && !!railEl && visible\(railEl\) && railVertical\(railEl\);/);
  assert.match(dpad, /if \(sideRail && dir === 'left'\) return toSideRail\(\);/, 'içeriğin sol ucunda sol ok menüye çıkar');
  assert.match(kaynak('www/index.html'), /<link rel="stylesheet" href="css\/tm\.css">/);
  const css = kaynak('www/css/tm.css');
  assert.equal(/(?<![-\w])inset\s*:/.test(css), false, 'eski WebView: inset kısayolu yok');
});

test('akış: açılışta içerik tam ekran; sol uçtan kategoriler, sonra yazılı menü; menüden sağ ok bölüme ve kategorilerine; Spor kategorili', () => {
  const app = kaynak('www/js/app.js');
  const dpad = kaynak('www/js/dpad.js');
  const css = kaynak('www/css/tm.css');
  assert.match(app, /if \(tm && !root\.dataset\.tmz\) root\.dataset\.tmz = 'main'; \/\/ açılışta içerik tam ekran/);
  assert.match(app, /revealRail: \(\) => tmOn\(\) && tmZone\('rail'\),/);
  assert.match(app, /railEnter: \(b\) => tmRailEnter\(b\),/);
  assert.match(dpad, /if \(railEnter\(cur\)\) return true;/);
  assert.match(dpad, /const toSideRail = \(\) => \{\n\s+revealRail\(\);/);
  assert.match(app, /if \(!main \|\| !host\.querySelector\('\.tm-cats'\) \|\| !tmAtLeftEdge\(main, t\)\) return;/, 'içeriğin sol ucunda önce kategoriler');
  assert.match(css, /html\.tm-wide\.tm-k\[data-tmz="main"\]\[data-nui\] #rail \{ width: var\(--tm-hide\);/, 'içerikteyken menü gizli');
  assert.match(css, /html\.tm-wide\.tm-k\[data-tmz="rail"\]\[data-nui\] #app, [^{]+\{ padding-left: calc\(var\(--safe-l\) \+ var\(--tm-rail-open\)\); \}/, 'menü açılınca içerik sağa kayar');
  assert.match(css, /--tm-hi: var\(--text\);/, 'odak rengi temadan');
  assert.match(app, /card\('tm', 'TiviMate tarzı', '[^']*'\)/, 'Ayarlar › Arayüz kartı');
  const sp = kaynak('www/js/sports-ui.js');
  assert.match(sp, /const tvUi = tm \|\| /);
  assert.match(sp, /item\(LIVE_CHIP, 'Canlı maçlar', liveN, 0, ' live'\)/);
  assert.match(sp, /item\('', 'Günün maçları', all, liveN\)/);
  assert.match(sp, /data-tmtab="1"><span class="nm">Puan durumu<\/span>/);
  assert.match(sp, /if \(tm\) return false; \/\/ TiviMate tarzı: sağ panel yok, maçta Tamam ayrıntıyı açar/);
});

test('TiviMate akışı: menüde odaklanılan bölüm sağda açılır, kanal odakta önizlenir, sütunlar GPU animasyonuyla gelir', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /const TM_PEEK = new Set\(\['home', 'live', 'movies', 'series', 'favs', 'today', 'sport', 'radio'\]\);/, 'yalnız güvenli bölümler odakla açılır');
  assert.match(app, /if \(t\.closest\('#rail \[data-rail\]'\)\) tmPeek\(t\.closest\('\[data-rail\]'\)\);/, 'menü öğesine odak gelince bölüm açılır');
  assert.match(app, /if \(tmPeekBtn && !t\.closest\('#rail'\) && Date\.now\(\) < tmPeekUntil && tmPeekBtn\.isConnected\) return tmPeekBtn\.focus/, 'açılan bölüm odağı menüden çalmaz');
  assert.match(app, /tmPvT = setTimeout\(\(\) => \{[\s\S]{0,500}previewLive\(tmRows, i\);/, 'kanal üzerinde durulunca önizleme açılır');
  const css = kaynak('www/css/tm.css');
  assert.match(css, /@keyframes tm-slide \{ from \{ transform: translateX\(-1\.2rem\); opacity: 0; \}/);
  assert.doesNotMatch(css, /#app \{[^}]*transition: padding-left/, 'içerik her karede yeniden yerleşmez');
  const pl = kaynak('www/js/player-ui.js');
  assert.match(pl, /statsFocused\(\) \|\| macpFocused\(\)\)\) return;/, 'maç panelinde oklar Puan durumu düğmesine iner');
  assert.match(kaynak('www/css/app.css'), /\.st-wrap \{ background: var\(--surface\);/, 'puan durumu tablosu düz zeminde');
});

test('TiviMate önizlemesi "Önizleme oynat" ayarına bağlı değil; tam ekrandan dönünce kanal pencerede sürer', () => {
  const app = kaynak('www/js/app.js');
  const play = app.slice(app.indexOf('function tmPlay('), app.indexOf('function tmMarkPlaying('));
  assert.doesNotMatch(play, /autoPreview|onSplitTap/);
  assert.match(play, /if \(S\.pv && S\.pv\.id === it\.id && pui\.isPreviewing\(\)\) return pui\.expand\(\);\n\s+previewLive\(tmRows, idx\);/);
  assert.match(app, /if \(!tmLive\(\) \|\| !S\.pv \|\| pui\.isPreviewing\(\) \|\| pui\.isOpen\(\)\) return;/);
});

test('hız: TiviMate ızgarası 12 saat ve 16 kanallık parçalarla çizilir, ekran dışı satırlar atlanır', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /const TM_SPAN = 12 \* 60;\nconst TM_CHUNK = 16;/);
  assert.match(app, /guideAxisHtml\(tmWs, TM_SPAN\)/);
  assert.match(app, /tlTick\(\$\('#tm-guide \.tl'\), tmWs, TM_SPAN\);/);
  assert.match(kaynak('www/css/tm.css'), /\.tm \.tl-row \{ content-visibility: auto; contain-intrinsic-size: auto 2\.6rem; \}/);
});
