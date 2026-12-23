import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liveHeroModel, favList } from '../www/js/nui.js';
import { shelfSizes } from '../www/js/shelves.js';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('kanal vitrini modeli: ad, kategori, logo, şimdiki program ve ilerleme; rehber yoksa yalnız kanal', () => {
  const it = { id: 'c1', name: 'TRT 1', group: 'Ulusal', logo: 'http://x/l.png' };
  const m = liveHeroModel(it, { now: { t: 'Haber', d: 'Özet', s: 10, e: 20 }, next: { t: 'Dizi', s: 20 }, progress: 0.4 });
  assert.equal(m.title, 'TRT 1');
  assert.equal(m.group, 'Ulusal');
  assert.equal(m.logo, 'http://x/l.png');
  assert.deepEqual(m.now, { t: 'Haber', d: 'Özet', s: 10, e: 20 });
  assert.deepEqual(m.next, { t: 'Dizi', s: 20 });
  assert.equal(m.progress, 0.4);
  const none = liveHeroModel({ id: 'c2', name: 'X' }, { now: null, next: null, progress: 0 });
  assert.equal(none.now, null);
  assert.equal(none.progress, 0);
  assert.equal(none.group, '');
  assert.equal(liveHeroModel({ name: 'Y' }, null).now, null, 'rehber hiç yoksa da çökmez');
  assert.equal(liveHeroModel({ name: 'Y' }, { now: { t: 'A', s: 1, e: 2 }, progress: 9 }).progress, 1, 'ilerleme 0–1 arasına kısılır');
});

test('Favoriler satırı: yalnız canlı favoriler, kayıt sırasıyla, yinelenmez; gizli/kilitli kategorideki ve katalogda olmayan görünmez', () => {
  const cat = { a: { id: 'a', name: 'A' }, b: { id: 'b', name: 'B' }, h: { id: 'h', name: 'H' } };
  const favs = [{ id: 'b', kind: 'live' }, { id: 'film', kind: 'movie' }, { id: 'a', kind: 'live' }, { id: 'b', kind: 'live' }, { id: 'yok', kind: 'live' }, { id: 'h', kind: 'live' }];
  const out = favList(favs, (f) => cat[f.id] || null, new Set(['a', 'b']));
  assert.deepEqual(out.map((x) => x.id), ['b', 'a']);
  assert.deepEqual(favList(null, () => null, null), []);
  assert.deepEqual(favList([{ id: 'm1', kind: 'movie' }, { id: 'a', kind: 'live' }, { id: 'm2', kind: 'movie' }], (f) => ({ id: f.id }), new Set(['a', 'm1']), 'movie').map((x) => x.id), ['m1'], 'film favorileri: yalnız o tür, yalnız görünenler');
  assert.deepEqual(favList(favs, (f) => cat[f.id] || null, null).map((x) => x.id), ['b', 'a', 'h'], 'görünür kimlik kümesi verilmezse süzme yok');
});

test('shelfSizes: yatay kanal kutusu (oran 0,62) afiş kutusundan geniş ve alçaktır; varsayılan davranış değişmez', () => {
  const poster = shelfSizes({ viewW: 960, viewH: 300, capPx: 46 });
  assert.deepEqual(poster, shelfSizes({ viewW: 960, viewH: 300, capPx: 46, ratio: 1.5, across: null, minW: 0, maxW: 210 }), 'yeni parametrelerin varsayılanı eski ölçüyü verir');
  const live = shelfSizes({ viewW: 960, viewH: 300, capPx: 40, ratio: 0.62, across: { narrow: 2.7, wide: 6.2 }, minW: 118, maxW: 250 });
  assert.ok(live.cw > poster.cw, 'kanal kutusu daha geniş');
  assert.ok(live.ch < live.cw + 40, 'yükseklik = genişlik × 0,62 + ad alanı');
  assert.ok(live.rowH <= 300 * 0.8 + 1, 'satır görünümün %80ini geçmez (bir satır tam görünür)');
  const phone = shelfSizes({ viewW: 400, viewH: 800, capPx: 40, ratio: 0.62, across: { narrow: 2.7, wide: 6.2 }, minW: 118, maxW: 250 });
  assert.ok(phone.cw >= 118 && phone.cw <= 250);
  assert.ok(Math.abs(phone.cw - 400 / 2.7) < 2, 'telefonda ekranda ~2,7 kutu görünür (üçüncüsü yarım kalır, kayacağı belli olur)');
  const tiny = shelfSizes({ viewW: 860, viewH: 200, capPx: 40, ratio: 0.62, across: { narrow: 2.7, wide: 6.2 }, minW: 118, maxW: 250 });
  assert.ok(tiny.cw >= 118, 'en küçük genişlik korunur');
});

test('Canlı TV (yeni arayüz): vitrinli satırlar, favoriler satırı, splitOn, kanal kutusu ve vitrin bağları', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /const splitOn = \(\) => S\.split && !nuiOn\(\);/, 'yeni arayüzde sol listeli önizleme bölmesi yok');
  assert.doesNotMatch(app.replace(/const splitOn = [^\n]*/, ''), /\bS\.split\b[^\n]*(&& S\.tab === 'live'|\.list && S\.pv)/, 'S.split doğrudan değil splitOn() ile okunur');
  assert.match(app, /const liveVitrin = \(kind\) => kind === 'live' && nuiOn\(\) && !tmOn\(\);/); // TiviMate tarzında Canlı TV kendi ekranıdır
  assert.match(app, /if \(liveVitrin\(kind\)\) return !S\.catEdit && !S\.catFilter \? 'rows' : 'cats';/, 'Canlı TV de film gibi satır kipinde; düzenleme ve kategori süzgeci klasik listeyi açar');
  assert.match(app, /if \(liveVitrin\(kind\)\) return mode === 'rows' \|\| mode === 'items';/, 'kanal vitrini satırlarda ve kategori içinde açık');
  assert.match(app, /const fav = favGroup\(kind\);\n\s+if \(fav\) out\.splice\(out\.length && out\[0\]\.id === '__cont' \? 1 : 0, 0, fav\);/, 'Favoriler en üst satır (Devam et varsa onun altında), her türde');
  assert.match(app, /g === '__fav'\) return favGroupItems\(kind\)/);
  assert.match(app, /g === '__top' \|\| g === '__fav';/, 'Favoriler kendi sırası olan özel liste');
  assert.match(app, /function liveCard\(it, attrs\)/);
  assert.match(app, /lv \? liveCard\(it, `data-r="\$\{r\}" data-c="\$\{c\}"`\)/, 'satırlarda kanal kutusu');
  assert.match(app, /if \(lv\) return liveShelfSizes\(el, w, h\);/);
  assert.match(app, /const liveShelfSizes = \(el, w, h\) => lcSizes\(el, w, h, 3\);/, 'kanal adı alanı 3 satır');
  assert.match(app, /pct: nn\.now \? nn\.progress \* 100 : null, fav: isFav\(it\), cls: bad \? 'bad' : '', tl2: true/, 'kanal adı 2 satıra kadar uzar');
  assert.match(kaynak('www/js/showcase.js'), /export const LC_SIZE = \{ ratio: LC_RATIO, across: \{ narrow: 2\.6, wide: 5\.6 \}, minW: 124, maxW: 250 \};/);
  assert.match(app, /\.\.\.\(lv \? \{[\s\S]*?fitRow: true, snapRow: true,[\s\S]*?render: \(it, i\) => liveCard\(it, `data-i="\$\{i\}"`\)/, 'kategori içi de vitrinin altında kutu ızgarası');
  assert.match(app, /items:\$\{liveVitrin\(kind\) \? 'vitrin' : displayMode\(kind\)\}/, 'liste anahtarı: yerleşim değişince baştan kurulur');
  assert.match(app, /return paintLiveHero\(box, it\); \/\/ kanal vitrini: fragman, puan, özet yok/, 'canlı kutuda fragman/puan yok');
  assert.match(app, /function paintLiveHero\(box, it\)[\s\S]*liveHeroModel\(it, S\.epg\.nowNext\(it\)\)[\s\S]*paintHeroBg\(\[\]\);/);
  assert.match(app, /classList\.toggle\('hero-ch', on && kind === 'live' && forceOn == null\)/);
  assert.match(app, /'hero-rows', 'hero-home', 'hero-ch'/, 'vitrin kapanınca sınıf da kalkar');
  assert.match(app, /const liveCtxOf = \(it\) =>/, 'vitrinden oynatınca kanal ↑↓ kendi kategorisinde sürer');
  assert.match(app, /TAB_KIND\[S\.tab\] === it\.kind && \(S\.listMode === 'rows' \|\| S\.group\[it\.kind\] === '__fav'\)[\s\S]{0,300}if \(here\) refreshList\(true\);/, 'favori değişince (her türde) Favoriler satırı da güncellenir');
  assert.match(app, /closest\('\.card, \.media-row, \.lc'\)/, 'kutuya odak vitrini izler');
  assert.match(app, /\(liveVitrin\(kind\) && mode === 'items'\); \/\/ yeni arayüzde kanallar hep kutu ızgarasıdır/, 'liste/ızgara düğmesi gizli');
  assert.match(app, /if \(S\.source && S\.tab === 'live' && !nuiOn\(\)\) renderTab\(\);/, 'yön değişince yeni arayüzde Canlı TV baştan kurulmaz');
  assert.match(app, /function itemSheet\(it, fromRecent = false\)/, 'uzun basma menüsü her türde (favori, klasör; kanalda rehber ve bilgi)');
  assert.match(app, /paintLiveHero\(lhb, hero\.current\)/, 'rehber yenilenince vitrin tazelenir');
  const css = kaynak('www/css/app.css');
  assert.match(css, /\.sh \.lc \{ flex: none; width: var\(--sh-w\); height: var\(--sh-h\); \}/);
  assert.match(css, /html\.kbd \.card:focus, html\.kbd \.lc:focus, (html\.kbd \.mc:focus, )?html\.kbd \.sh-more:focus/, 'kanal kutusunun odak halkası kartla aynı');
  assert.match(css, /html\[data-lite\]\.kbd \.card:focus, html\[data-lite\]\.kbd \.lc:focus/, 'hafif modda da halka var');
  assert.match(css, /\.lc-cap \{[^}]*height: var\(--lc-cap, 40px\);/, 'ad alanı ölçülen yükseklikte: kutu taşmaz');
  assert.match(css, /\.lc-cap b \{[^}]*text-overflow: ellipsis; white-space: nowrap;/, 'uzun kanal adı kırpılır');
  assert.match(css, /html\.kbd \.lc-fav \{ display: none; \}/, 'kumandada yıldız düğmesi odak çalmaz');
  assert.match(css, /\.hero-logo > img \{/, 'logo kuralı iç içe radyo logosunu bozmaz');
});

test('Radyo (yeni arayüz): sayfa içi vitrin + tür satırları; arama ve tür listesi düz liste; geri oku önce satırlara döner', () => {
  const r = kaynak('www/js/radio-ui.js');
  assert.match(r, /import \{ mountShowcase \} from '\.\/showcase\.js';/);
  assert.match(r, /cls: env\.nui \? 'rd-pg rd-nui' : 'rd-pg'/);
  assert.match(r, /const rowsView = \(\) => !!env\.nui && !flat && !query\.trim\(\);/);
  assert.match(r, /if \(fav\.length\) rows\.push\(\{ id: 'fav', name: 'Favoriler'/, 'Favoriler satırı varsa en üstte');
  assert.match(r, /for \(const g of genreChips\(all\)\) rows\.push/, 'her tür bir satır');
  assert.match(r, /if \(all\.length && rowsView\(\)\) return drawRows\(\);\s*dropRows\(\);/);
  assert.match(r, /onMore: \(row\) => \{\s*flat = true;/, '"Tümünü gör" o türün düz listesini açar');
  assert.match(r, /if \(env\.nui\) page\.onBack = \(\) => \(!rowsView\(\) && all\.length && !loading && !error \? \(backToRows\(\), true\) : false\);/);
  assert.match(r, /bar\.hidden = rowsView\(\) && all\.length > 0;/, 'satırlarda çip çubuğu yok');
  assert.match(r, /if \(env\.nui\) chips\.unshift\(`<button class="chip\$\{rowsView\(\) \? ' on' : ''\}" data-rows>Satırlar<\/button>`\);/);
  assert.match(r, /onLongPress: \(st\) => \{\s*favToggle\(st\);/, 'uzun basma favori');
  const app = kaynak('www/js/app.js');
  assert.match(app, /openRadioPage\(\{ store, nui: nuiOn\(\),/);
});

test('sayfa içi vitrin (showcase.js): bant + Shelves; odak bandı boyar, dokunmatikte üst satır; bant düğmeleri ve dokunuş', () => {
  const s = kaynak('www/js/showcase.js');
  assert.match(s, /import \{ Shelves, SHELF_CAP, shelfSizes \} from '\.\/shelves\.js';/);
  assert.match(s, /onFocusItem: \(it, row\) => paint\(it, row\),/);
  assert.match(s, /onTopItem: \(it, row\) => !isKbd\(\) && paint\(it, row\),/);
  assert.match(s, /e\.target\.closest\('\[data-sc\]'\)/);
  assert.match(s, /if \(!isKbd\(\)\) o\.onHero\('open', cur\.it, cur\.row\);/, 'kumandada bantın kendisi eylem yapmaz; dokunmatikte açar');
  assert.match(s, /destroy\(\) \{\s*sh\.destroy\(\);/);
  const css = kaynak('www/css/app.css');
  assert.match(css, /\.sc-hero \{ flex: none;[^}]*height: clamp\(116px, 28vh, 210px\);/);
  assert.match(css, /@media \(max-height: 460px\) \{ \.sc-hero \{ display: none; \} \}/, 'kısa ekranda (telefon yatay; kumanda/TV arayüzü de olsa) bant gizli: satırlar tüm yüksekliği kullanır');
  assert.doesNotMatch(css, /max-height: 460px\) \{ #hero/, 'ana vitrin (Ana sayfa, Filmler, Diziler, Canlı TV: fragman/kanal yayını alanı) TV arayüzü ve kumanda kipinde kısa ekranda da görünür');
  assert.match(css, /@media \(max-width: 600px\) \{ \.sc-hero \{ font-size: 14px;/, 'dar ekranda bant yazısı küçülür, taşmaz');
  assert.match(css, /html\.kbd \.sc-btns \.hero-b:focus \{/, 'bant düğmelerinde odak halkası');
});

test('Favoriler (yeni arayüz): Canlı/Film/Dizi satırları, karışık vitrin odağa göre kanal ya da film düzenine geçer, klasik liste korunur', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /const FAV_ROWS = \[\['live', 'Canlı TV'\], \['movie', 'Filmler'\], \['series', 'Diziler'\]\];/);
  assert.match(app, /if \(!nui\) S\.favNui = false;/);
  assert.match(app, /if \(!nui && S\.favKind === 'all'\) S\.favKind = 'live';/); // eski arayüzde "Satırlar" yok
  assert.match(app, /onMore: \(row\) => \{\n\s+S\.favKind = row\.id;/); // Tümünü gör → o türün klasik listesi
  assert.match(app, /box\.toggleAttribute\('data-mixed', forceOn != null\)/);
  assert.match(app, /classList\.toggle\('hero-ch', it\.kind === 'live'\)/);
  assert.match(app, /heroSync\('movie', 'rows', rows\.length > 0\)/);
  assert.match(app, /heroSync\('movie', 'items', false\); \/\/ klasik liste: vitrin kapalı/);
});

test('Canlı TV vitrini yumuşak: panel dolgusu yok (zeminle aynı), yayın Filmler’deki fragman gibi ekranın arkasını kaplar ve kenarları gölgelenir, rozetler yuvarlak', () => {
  const css = kaynak('www/css/app.css');
  const app = kaynak('www/js/app.js');
  assert.ok(!/html\.hero-ch #hero \{[^}]*background/.test(css), 'vitrin paneli zemin renginden farklı dolgu taşımaz');
  assert.ok(!/#rail \{[^}]*border-right/.test(css.replace(/#rail:not\([^}]*\}/g, '')), 'sol menüde kenar çizgisi yok');
  assert.match(css, /#rail \{ position: fixed;[^}]*background: transparent;/);
  // yükleniyor/hata yazısının yeri vitrinin sağı; aspect-ratio yok (eski TV WebView'inde yükseklik 0 kalıp yayın hiç başlamıyordu)
  const pv = css.match(/html\.hero-ch\.hero-pvon \.hero-pv \{([^}]*)\}/)[1];
  assert.match(pv, /top: 0; right: 0; bottom: 0; width: 38%;/);
  assert.ok(!/aspect-ratio/.test(pv), 'yuvada aspect-ratio yok');
  assert.ok(!/\.hero-pv \{[^}]*outline:/.test(css), 'yayın yerinde ince çerçeve yok');
  // gölge fragmanınkiyle aynı: solda ve altta koyulaşır; yerelde #bgfill, web oynatıcıda ::after; açık modda zemin rengine açılır
  const trailer = css.match(/#hero-tr::after \{[^}]*background: ([^;]*);/)[1];
  assert.ok(css.includes(`html.native-preview.hero-pvfull #bgfill, html.hero-pvfull:not(.native-preview) #player.preview::after { background: ${trailer}; }`));
  assert.match(css, /html\[data-light\]\.native-preview\.hero-pvfull #bgfill, [^{]*\{ background: linear-gradient\(90deg, rgba\(255, 255, 255, 0\.9\)/);
  assert.match(css, /html\.hero-pvbg:not\(\.native-preview\) #player\.preview \{ z-index: 0; \}/, 'web oynatıcı önizleme süresince arayüzün arkasında');
  assert.match(css, /html\.hero-pvbg:not\(\.hero-pvfull\):not\(\.native-preview\) #player\.preview \{ opacity: 0; \}/, 'yayın oynamadan siyah görünmez');
  assert.match(app, /document\.documentElement\.classList\.toggle\('hero-pvbg', full\);/);
  assert.ok(!/--pv-r/.test(css), 'eski pencere yarıçapı kalmadı');
  assert.match(css, /b\.hero-live \{[^}]*border-radius: 999px;/);
  assert.match(css, /\.hero-r \{[^}]*border-radius: 999px;/);
  // yayın tüm ekranı kaplar; delik açılmaz, #bgfill yayın oynayınca gölgeye döner (önce siyah yüzey görünmez), hatada ve kapanınca zemin geri gelir
  assert.match(app, /if \(heroPvFull\(\)\) return \{ x: 0, y: 0, w: Math\.round\(window\.innerWidth\), h: Math\.round\(window\.innerHeight\) \};/);
  assert.match(app, /const heroPvFull = \(\) => heroPvMode\(\) && pui\.isPreviewing\(\) && !S\.miniplayer && !M\.on && !!\$\('#hero-pv'\);/);
  assert.match(app, /\$\('#bgfill'\)\.style\.clipPath = holeClip\(full \? \[\] : holeRects\(\)\);/);
  assert.match(app, /if \(!heroPvFull\(\) \|\| st\.status === 'error' \|\| st\.status === 'idle'\) html\.classList\.remove\('hero-pvfull'\);\n\s*else if \(st\.status === 'playing'\) html\.classList\.add\('hero-pvfull'\);/);
  // sinema kipi (fragman gibi): yayın arkada oynarken bir süre sonra arayüz ve gölge solar, yayın tam ekran kalır
  assert.match(app, /setCine: \(on\) => document\.documentElement\.classList\.toggle\('hero-cine', on\), \/\/ fragman gibi/);
  assert.match(app, /html\.classList\.add\('hero-pvfull'\);\n\s*heroPvCtl\.playback\(html\.classList\.contains\('hero-pvfull'\) \? st\.status : 'idle'\);/);
  assert.match(app, /document\.documentElement\.classList\.remove\('hero-pvfull'\);\n\s*heroPvCtl\.playback\('idle'\);/, 'küçük oynatıcı/çoklu ekranda sinema kipi biter');
  assert.match(app, /const cine = heroTrailer\.cine \|\| heroPvCtl\.cine;/, 'ilk tuş yalnız arayüzü geri getirir');
  assert.match(app, /if \(!\/\^\(Audio\|Volume\)\/\.test\(e\.key\)\) heroPvCtl\.activity\(\);/, 'ses tuşu kanal yayınında arayüzü geri getirmez');
  assert.match(app, /heroTrailer\.activity\(\); heroPvCtl\.activity\(\); \}, \{ capture: true, passive: true \}\);/, 'dokunuş da arayüzü getirir');
  assert.match(app, /function menuBack\(\) \{\n\s+if \(heroPvCtl\.cine\) \{\n\s+heroPvCtl\.activity\(\);[^\n]*\n\s+return true;/, 'Android Geri tuşu yalnız arayüzü geri getirir');
  assert.match(css, /html\.native-preview\.hero-pvfull\.hero-cine #bgfill, html\.hero-pvfull\.hero-cine:not\(\.native-preview\) #player\.preview::after \{ opacity: 0; \}/, 'gölge de solar');
  assert.match(css, /html\.native-preview\.hero-pvfull #bgfill, html\.hero-pvfull:not\(\.native-preview\) #player\.preview::after \{ transition: opacity 0\.9s ease; \}/);
  assert.match(css, /html\.hero-cine #app \{ opacity: 0; \}/);
});

test('Canlı TV vitrininde yayın: yuva, önizleme dikdörtgeni, ayar, durma/sürme ve tam ekran bağları', () => {
  const app = kaynak('www/js/app.js');
  const css = kaynak('www/css/app.css');
  assert.match(app, /import \{ createHeroLive, AUTO_DELAYS, DEFAULT_AUTO_DELAY, normalizeAutoDelay, autoDelayOf \} from '\.\/hero-live\.js';/);
  // yuva vitrin işaretlemesinin ilk öğesi; html sınıfı yuva sınıfından ayrı (".hero-pv" kuralı <html>'e de uyardı: sayfa kayboluyordu)
  assert.match(app, /<div class="hero-pv" id="hero-pv" aria-hidden="true"><div class="hero-pv-s"><\/div><\/div>`/);
  assert.match(app, /classList\.toggle\('hero-pvon', heroPvAllowed\(\)\)/);
  assert.match(app, /classList\.remove\('hero-rows', 'hero-home', 'hero-ch', 'hero-pvon', 'hero-pvfull', 'hero-pvbg'\)/);
  assert.ok(!/classList\.(toggle|add|remove)\([^)]*'hero-pv'[,)]/.test(app), 'html üzerinde "hero-pv" sınıfı kullanılmaz');
  // yalnız yeni arayüz + TV kipi + ayar açık + çocuk modu değil; bölmeli ekran açıkken yok
  // Canlı TV sekmesinde ve yeni arayüz ana sayfasında (vitrin açıkken) çalışır
  assert.match(app, /const heroPvMode = \(\) => \(\(S\.tab === 'live' && liveVitrin\('live'\)\) \|\| \(S\.tab === 'home' && nuiOn\(\) && document\.documentElement\.classList\.contains\('hero-home'\)\)\) && isTvUi\(\) && !splitOn\(\);/);
  assert.match(app, /const heroPvAllowed = \(\) => heroPvMode\(\) && !!S\.source && setting\('autoPreview'\) && !kidActive\(\);/);
  // vitrin yayını tüm ekran (bölmeli ekranın yuvasından sonra, küçük oynatıcıdan önce; küçük oynatıcı açıksa kendi yerinde)
  const pr = app.slice(app.indexOf('function previewRect()'), app.indexOf('function updateMiniPlayerOverlay'));
  assert.ok(pr.indexOf("$('#sp-slot')") < pr.indexOf('if (heroPvFull())') && pr.indexOf('if (heroPvFull())') < pr.indexOf('if (S.miniplayer)'));
  // odak değişince boyama yayını zamanlar; vitrin kapanınca durur; tam ekrandan dönünce sürer
  assert.match(app, /heroPvCtl\.focus\(it\);/);
  assert.match(app, /heroPvCtl\.stop\(\); \/\/ kanal vitrini kapandı/);
  assert.match(app, /onClose: \(\) => \{\s*heroPvCtl\.resume\(\);/);
  assert.match(app, /if \(heroPvBlocked\(\)\) heroPvCtl\.pause\(\);\s*else if \(!pui\.isPreviewing\(\)\) heroPvCtl\.resume\(\);/);
  // önizleme "son izlenen"e yazılmaz (odaklanmak izlemek değildir); tam ekran açılırken zaten yazılır
  const ps = app.slice(app.indexOf('function heroPvStart'), app.indexOf('function heroPvStop'));
  assert.ok(!ps.includes('pushRecent') && ps.includes('pui.preview(it, targets, { ctx })'));
  // Tamam/dokunma: pencere aynı kanaldaysa yayın kesilmeden tam ekran; kanal kutusu, vitrin ve ızgara aynı yolu kullanır
  assert.match(app, /if \(it && heroPvMode\(\) && heroPvOn\(it\)\) return pui\.expand\(\);/);
  assert.equal((app.match(/playLiveVitrin\(/g) || []).length, 6, 'tanım + satırdaki kutu + ızgaradaki kutu + vitrin dokunuşu + ana sayfa kutusu + ana sayfa vitrin dokunuşu');
  // tam ekrandan dönünce (önizleme geri gelir) odaktaki kanal esastır
  assert.match(app, /if \(heroPvMode\(\)\) return heroPvCtl\.focus\(heroPvCtl\.current\(\)\);/);
  // CSS: yalnız hero-pvon iken yuva görünür; yuvanın dolgusu yok (yayın tüm ekranın arkasında, yuva yalnız durum yazısının yeri)
  assert.match(css, /^\.hero-pv \{ display: none; \}/m);
  assert.match(css, /html\.hero-ch\.hero-pvon \.hero-pv \{ display: block; position: absolute; top: 0; right: 0; bottom: 0; width: 38%; pointer-events: none; \}/);
  // ayar açıklaması yeni davranışı söyler (ve İngilizcesi var)
  assert.match(app, /TV kipinde Canlı TV vitrininde odaktaki kanalın yayını oynar/);
  assert.match(kaynak('www/js/i18n-en-b.js'), /TV kipinde Canlı TV vitrininde odaktaki kanalın yayını oynar; kapalıyken doğrudan tam ekran", "In landscape/);
});

test('Canlı TV kanal kutusu: ad 2 satıra kadar uzar (ad alanı 3 satır), vitrinli satırlarda yazı küçük', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /lcSetup\(el, window\.innerWidth < 700, 3\)\.px : captionPx\(3, remScale\(\)\)/);
  assert.match(app, /fav: isFav\(it\), cls: bad \? 'bad' : '', tl2: true/);
  const cap = kaynak('www/js/caption.js');
  assert.match(cap, /export const ROW_CAP_FS = 0\.72;/);
  assert.match(cap, /export const ROW_CAP_FS_NARROW = 0\.68;/);
  assert.equal((app.match(/const fs = rowCapFs\(narrow\);/g) || []).length, 2);
  assert.equal((kaynak('www/js/showcase.js').match(/const fs = rowCapFs\(narrow\);/g) || []).length, 2);
});

test('Ana sayfa (yeni arayüz): odaktaki canlı kanal vitrinde yayınlanır, filmin fragmanı durur; filme dönünce yayın kapanır', () => {
  const app = kaynak('www/js/app.js');
  const nui = kaynak('www/js/nui.js');
  // canlı kanal kutusuna odak vitrini değiştirir (radyo değiştirmez); dönüş listesi hâlâ yalnız film/dizi
  assert.match(nui, /export const heroFocusKind = \(kind\) => \(kind === 'live' \? 'live' : heroKindOf\(kind\)\);/);
  assert.match(app, /if \(!c \|\| !heroFocusKind\(c\.dataset\.hk\)\) return;/);
  assert.match(app, /hero\.current\.id === it\.id && hero\.current\.kind === it\.kind/, 'kanal ve film kimlikleri çakışsa da vitrin değişir');
  // vitrin karışık: film düzeni ↔ kanal düzeni (hero-ch) odaktaki kutuya göre; kanala geçince süren fragman durur
  assert.match(app, /box\.setAttribute\('data-mixed', ''\);/);
  assert.match(app, /if \(it\.kind === 'live'\) \{\n    heroTrailer\.cancel\(\);/);
  // yayın penceresi ana sayfada da açık: vitrin (hero-home) varken
  assert.match(app, /S\.tab === 'home' && nuiOn\(\) && document\.documentElement\.classList\.contains\('hero-home'\)/);
  // vitrin kanalda dururken dönüş filme atlamaz; Tamam/dokunma yayını kesmeden tam ekran yapar; vitrinde Rehber/Favori düğmeleri çalışır
  assert.match(app, /const onLive = !!hero\.current && hero\.current\.kind === 'live';/);
  assert.match(app, /return hc\.dataset\.hk === 'live' \? playLiveVitrin\(\[it\], 0\)|hc\.dataset\.hk === 'live' \? playLiveVitrin\(\[it\], 0\)/);
  const click = app.slice(app.indexOf('function nuiHeroClick'), app.indexOf('function nuiHeroInit'));
  assert.match(click, /if \(it && it\.kind === 'live'\) \{[\s\S]*epgSheet\(it\)[\s\S]*toggleFav\(it\)[\s\S]*playLiveVitrin\(\[it\], 0\)/);
  assert.ok(click.indexOf("it.kind === 'live'") < click.indexOf('openMovie(it)'), 'canlı kanal film/dizi ayrıntısı olarak açılmaz');
  // canlı kanal için fragman aranmaz (sayfa/pencere kapanınca ve yön değişince vitrin odağı yeniden denendiğinde de)
  assert.match(app, /enabled: \(it\) => heroTrailerOn\(\) && !\(it && it\.kind === 'live'\)/);
});

test('TV vitrininde Sırala düğmesi yayın penceresinin üstüne binmez: vitrinin hemen altında, sağda; liste ondan sonra gelir', () => {
  const css = kaynak('www/css/app.css');
  const r = css.match(/html\.tv\.hero-on \.catbar \{([^}]*)\}/);
  assert.ok(r, 'TV vitrini çubuk kuralı var');
  assert.ok(!/position: absolute/.test(r[1]) && !/top: 0/.test(r[1]), 'vitrinin sağ üst köşesine (yayın penceresinin üstüne) sabitlenmez');
  assert.match(r[1], /order: 1;/);
  assert.match(r[1], /align-self: flex-end;/);
  assert.match(r[1], /align-items: flex-start;/);
  assert.match(r[1], /height: 0;/, 'listeden yer almaz');
  assert.match(css, /html\.tv\.hero-on #list, html\.tv\.hero-on #empty \{ order: 2; \}/);
});
