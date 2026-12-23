import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NUI_ROW_MAX, HERO_ROTATE_MS, HERO_ROTATE_MAX, railItems, moreItems, railActive, railNow, liveRowItems, heroPick, heroList, nextHero, heroFollowsFocus, heroKindOf, heroFocusKind } from '../www/js/nui.js';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('üst menü: Bugün TV’de TV Rehberi’nin yanında (çocuk modunda da var); Android uygulamasında Radyo, Medya merkezinin Dinle sekmesinde (ayrı öğe yok); tarayıcıda Radyo var; çocuk modunda ikisi de yok, Ayarlar yerine Çıkış', () => {
  const ids = (o) => railItems(o).map((x) => x.id);
  assert.deepEqual(ids({ native: true }), ['home', 'live', 'movies', 'series', 'guide', 'today', 'sport', 'local', 'favs', 'search', 'sources']);
  assert.ok(ids({ native: false }).includes('radio') && !ids({ native: false }).includes('local'));
  assert.ok(ids({ kid: true, native: true }).includes('today'));
  assert.deepEqual(railItems({}).find((x) => x.id === 'today'), { id: 'today', icon: 'cal', label: 'Bugün TV’de', short: 'Bugün', group: 1, wide: false });
  assert.deepEqual(railItems({ native: true }).map((x) => x.short), ['Ana sayfa', 'Canlı TV', 'Filmler', 'Diziler', 'Rehber', 'Bugün', 'Spor', 'Medya', 'Favoriler', 'Ara', 'Ayarlar'], 'menüde kısa adlar: bütün öğeler TV genişliğine sığar');
  assert.deepEqual(railItems({ native: true }).filter((x) => x.wide).map((x) => x.id), ['home', 'live', 'movies', 'series', 'favs'], 'ana bölümler ve Favoriler menüde yazılı');
  const kid = railItems({ kid: true, native: true });
  assert.ok(!kid.some((x) => x.id === 'radio' || x.id === 'local'));
  assert.deepEqual(kid.find((x) => x.id === 'sources'), { id: 'sources', icon: 'lock', label: 'Çıkış', short: 'Çıkış', group: 2, wide: false });
});

test('üst menü: Canlı TV ikinci sırada; üç grup (ana bölümler · medya ve araçlar · kişisel) ayraçla ayrılır', () => {
  const items = railItems({ native: true });
  assert.equal(items[1].id, 'live');
  assert.equal(items[1].label, 'Canlı TV');
  const groups = items.map((x) => x.group);
  assert.deepEqual(groups, [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2]);
  assert.ok(groups.every((g, i) => i === 0 || g >= groups[i - 1]), 'grup numaraları azalmaz: ayraç yalnız değişimde çizilir');
  assert.ok(railItems({}).every((x) => x.group >= 0 && x.icon && x.label));
});

test('Diğer (dikey telefonda alt çubuk): alt çubukta olmayan sayfalar listelenir; Android’e özel ve çocuk modu kuralları', () => {
  const ids = (o) => moreItems(o).map((x) => x.id);
  assert.deepEqual(ids({ native: true }), ['guide', 'today', 'sport', 'multi', 'rec', 'dl', 'local', 'search'], 'Android: radyo Medya merkezinde');
  assert.deepEqual(ids({ native: false }), ['guide', 'today', 'sport', 'radio', 'multi', 'search']);
  assert.deepEqual(ids({ kid: true, native: true }), ['guide', 'today', 'sport', 'search'], 'çocuk modunda radyo, çoklu ekran, kayıt, indirme ve medya merkezi yok');
  const tabs = ['home', 'live', 'movies', 'series', 'favs', 'sources'];
  assert.ok(!moreItems({ native: true }).some((x) => tabs.includes(x.id)), 'alt çubuktaki sekmeler tekrarlanmaz');
  assert.ok(moreItems({ native: true }).every((x) => x.icon && x.label));
  // yan menüdeki her sayfa (alt çubuktakiler hariç) Diğer'de de var: dikey telefonda hiçbir sayfa kaybolmaz
  for (const r of railItems({ native: true })) assert.ok(tabs.includes(r.id) || ids({ native: true }).includes(r.id), `${r.id} erişilebilir`);
  const html = kaynak('www/index.html');
  assert.match(html, /<button id="tab-more">[^]*?<span>Diğer<\/span>/);
  assert.match(kaynak('www/css/app.css'), /html\[data-nui\] #tabs #tab-more \{ display: flex; \}/);
  const app = kaynak('www/js/app.js');
  assert.match(app, /closest\('#tab-more'\)\) return moreSheet\(\)/);
  assert.match(app, /moreItems\(\{ kid: kidActive\(\), native: !!nativePlugin \}\)/);
});

test('menüde şu an açık öğe: sekme adı eşleşir, arama ve bilinmeyen sekme eşleşmez', () => {
  assert.equal(railActive('movies'), 'movies');
  assert.equal(railActive('sources'), 'sources');
  assert.equal(railActive('search'), '');
  assert.equal(railActive('multi'), '');
});

test('canlı TV satırı: önce favori kanallar, sonra son izlenenler, sonra listenin ilk kanalları; yinelenmez; en çok NUI_ROW_MAX', () => {
  assert.equal(NUI_ROW_MAX, 12);
  const all = Array.from({ length: 40 }, (_, i) => ({ id: 'c' + i }));
  const rows = liveRowItems([all[5], all[2], all[5]], all);
  assert.equal(rows.length, NUI_ROW_MAX);
  assert.deepEqual(rows.slice(0, 3).map((x) => x.it.id), ['c5', 'c2', 'c0']);
  assert.equal(new Set(rows.map((x) => x.it.id)).size, rows.length);
  assert.ok(rows.every((x) => x.kind === 'live'));
  assert.deepEqual(liveRowItems([], []), []);
  assert.equal(liveRowItems(null, all, 3).length, 3);
  // favoriler son izlenenlerin önüne geçer; hem favori hem son izlenen olan kanal bir kez, favori sırasıyla
  const fav = liveRowItems([all[5], all[2]], all, NUI_ROW_MAX, [all[9], all[5]]);
  assert.deepEqual(fav.slice(0, 4).map((x) => x.it.id), ['c9', 'c5', 'c2', 'c0']);
  assert.equal(new Set(fav.map((x) => x.it.id)).size, fav.length);
  assert.deepEqual(liveRowItems([], [], 12, [all[1]]).map((x) => x.it.id), ['c1']);
});

test('vitrin dönüşü: her listeden en çok 2 film/dizi, canlı atlanır, yinelenmez, en çok 6; sıradaki sona varınca başa sarar', () => {
  assert.equal(HERO_ROTATE_MS, 8000);
  assert.equal(HERO_ROTATE_MAX, 6);
  const mk = (k, n, p) => Array.from({ length: n }, (_, i) => ({ kind: k, it: { id: p + i } }));
  const list = heroList([mk('movie', 5, 'c'), [...mk('live', 2, 'l'), ...mk('movie', 5, 'f')], mk('series', 5, 's'), mk('movie', 5, 'x')]);
  assert.deepEqual(list.map((x) => x.id), ['c0', 'c1', 'f0', 'f1', 's0', 's1']);
  assert.deepEqual(heroList([mk('movie', 3, 'a'), mk('movie', 3, 'a')]).map((x) => x.id), ['a0', 'a1', 'a2'], 'aynı yapım iki kez gelmez; ikinci liste yeni olanı ekler');
  assert.deepEqual(heroList([[{ kind: 'live', it: { id: 'l1' } }]]), []);
  assert.deepEqual(heroList(null), []);
  const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(nextHero(l, l[0]).id, 'b');
  assert.equal(nextHero(l, l[2]).id, 'a', 'sondan başa sarar');
  assert.equal(nextHero(l, { id: 'z' }).id, 'a', 'listede olmayan yapımdan ilkine geçer');
  assert.equal(nextHero(l, null).id, 'a');
  assert.equal(nextHero([l[0]], l[0]), null, 'tek yapımda dönecek yer yok');
  assert.equal(nextHero([], null), null);
});

test('menü altı “şimdi çalıyor”: yalnız müzik/radyo (audio) çalarken ya da duraklatılmışken', () => {
  const st = (status, item) => ({ status, item });
  const song = { name: 'Gesi Bağları', audio: true };
  assert.deepEqual(railNow(st('playing', song)), { name: 'Gesi Bağları', sub: 'Çalıyor', playing: true });
  assert.deepEqual(railNow(st('paused', song)), { name: 'Gesi Bağları', sub: 'Duraklatıldı', playing: false });
  assert.equal(railNow(st('buffering', song)).sub, 'Yükleniyor…');
  assert.equal(railNow(st('loading', song)).sub, 'Yükleniyor…');
  assert.equal(railNow(st('idle', song)), null);
  assert.equal(railNow(st('error', song)), null);
  assert.equal(railNow(st('playing', { name: 'Film', kind: 'movie' })), null, 'video çalarken gösterilmez');
  assert.equal(railNow(st('playing', null)), null);
  assert.equal(railNow(null), null);
});

test('vitrin: ilk film/dizi seçilir (devam → film → dizi); canlı kutu vitrini değiştirmez', () => {
  const m = { kind: 'movie', it: { id: 'm1' } };
  const s = { kind: 'series', it: { id: 's1' } };
  const l = { kind: 'live', it: { id: 'l1' } };
  assert.equal(heroPick([l, s], [m]).id, 's1');
  assert.equal(heroPick([], [m], [s]).id, 'm1');
  assert.equal(heroPick([], [], [s]).id, 's1');
  assert.equal(heroPick([l], []), null);
  assert.equal(heroKindOf('movie'), 'movie');
  assert.equal(heroKindOf('live'), '');
  // ana sayfada odak vitrini belirler: canlı kanal da (yayın penceresi), radyo değil; dönüş listesi yine yalnız film/dizi
  assert.equal(heroFocusKind('live'), 'live');
  assert.equal(heroFocusKind('movie'), 'movie');
  assert.equal(heroFocusKind('series'), 'series');
  assert.equal(heroFocusKind('radio'), '');
  assert.equal(heroFocusKind(undefined), '');
});

test('bağlantı: ayar varsayılan açık, Pro kapılı; menü kabuğu, ana sayfa satır sırası ve D-pad geçişi yerinde', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /const UI_DEFAULTS = \{ newUi: true, newUiHideHome: false, tmUi: false \};/);
  assert.match(app, /const nuiOn = \(\) => setting\('newUi'\) && proOk\('rows'\);/);
  assert.doesNotMatch(app, /chkRow\('newUi'/, 'düzen yalnız Arayüz ve görünüm kartlarından seçilir');
  assert.match(app, /card\('tm', 'TiviMate tarzı', '[^']*'\)/, 'Ayarlar › Arayüz: TiviMate tarzı üçüncü kart');
  assert.match(app, /if \(want !== 'classic' && !needPro\('rows'\)\) return;/, 'Pro olmadan açılmaz');
  assert.match(app, /if \(want !== 'classic' && !needPro\('rows'\)\) return; \/\/ yeni arayüz ve TiviMate tarzı Pro kapısındadır/);
  // satır sırası “Bölüm sırası” ayarından gelir (yeni arayüzün kendi kaydı); varsayılan: devam, canlı, filmler+diziler, vizyon, karar veremedin, radyo
  const body = app.slice(app.indexOf('function nuiHomeHtml'), app.indexOf('// Ana ekran kutuları ve kumanda renkli tuşları'));
  assert.match(body, /normalizeOrder\(store\.pref\(homeOrderKey\('nui'\), \[\]\), 'nui'\)\.map\(\(id\) => sections\[id\] \|\| ''\)\.join\(''\)/);
  const order = ["continue: homeRow('▶️ Kaldığın yerden devam et'", "live: homeRow('🔴 Canlı TV'", "fresh: homeRow('✨ Son eklenen filmler'", "homeRow('📺 Son eklenen diziler'", 'id="home-new"', 'id="home-picks"', 'id="home-radio"'].map((x) => body.indexOf(x));
  assert.ok(order.every((x) => x > 0) && order.every((x, k) => k === 0 || x > order[k - 1]), 'bölümler tanımlı');
  assert.match(body, /liveRowItems\(recentItems\('live'\), visLive, NUI_ROW_MAX, favLive\)/, 'canlı satırda favoriler önde');
  assert.match(body, /visIds\.has\(x\.id\)/, 'gizli/kilitli kategorideki favori satıra girmez');
  assert.match(app, /homeRow\('🔴 Canlı TV', live, 'live'\)/, 'her satırın sonunda Tümünü gör');
  assert.match(app, /v\.innerHTML = nuiOn\(\) \? nuiHomeHtml\(/);
  assert.match(app, /railGo\(b\.dataset\.rail\)/);
  const html = kaynak('www/index.html');
  assert.match(html, /<nav id="rail" aria-label="Ana menü" hidden><\/nav>/);
  const dpad = kaynak('www/js/dpad.js');
  assert.match(dpad, /içeriğin en üstünde yukarı ok menüye çıkar/);
  assert.match(dpad, /#searchbar, #rail/, 'ilk odak menüde değil içerikte');
  const css = kaynak('www/css/app.css');
  assert.match(css, /#rail \{ position: fixed; top: 0; left: 0; right: 0; z-index: 31;/, 'menü üstte tam genişlik satır; alt sayfaların (z 30) üstünde, alt pencerelerin (z 40) altında');
  assert.match(css, /html\.kbd \.rail-it:focus, html\.kbd \.rn-open:focus, html\.kbd \.rn-play:focus \{[^}]*box-shadow: inset/, 'odak halkası içeride, kırpılmaz');
});

test('menü: yatayda her sayfanın üstünde, hep aynı yerde ve boyda hap (simge üstte, kısa ad altta; ana sayfada solda logo); çubuk ve simgeler altında; sığmazsa yatay kayar; çalıyor kutusu ve vitrin noktaları bağlı', () => {
  const css = kaynak('www/css/app.css');
  const app = kaynak('www/js/app.js');
  const rail = css.slice(css.indexOf('#rail { display: none; }'), css.indexOf('/* Ana sayfa: üstte vitrin'));
  assert.doesNotMatch(rail, /rgba\(6, 10, 16/, 'sabit koyu renk yok: hap temanın yüzey renginden');
  assert.match(rail, /#rail \{[^}]*background: transparent;[^}]*pointer-events: none;/, 'satırın kendisi saydam; yalnız hap tıklanır');
  assert.match(rail, /\.rail-nav \{[^}]*border-radius: 20px; background: rgba\(255, 255, 255, 0\.1\);[^}]*pointer-events: auto;/, 'koyu ekranda da görünen açık hap');
  assert.match(rail, /\.rail-it \{[^}]*flex-direction: column;[^}]*\}/, 'simge üstte, kısa ad altta');
  assert.match(rail, /body\.on-home \.rail-logo \{ display: block; \}/, 'ana sayfada en solda uygulama logosu');
  assert.match(rail, /html\[data-pg\] \.rail-logo \{ display: none; \}/);
  assert.doesNotMatch(rail, /\.rail-nav \{[^}]*backdrop-filter/, 'bulanıklık yok (zayıf TV kutusu)');
  const css2 = kaynak('www/css/app.css');
  assert.match(rail, /html\[data-nui\] \{ --rail-h: 3\.9rem; --rail-top: var\(--safe-t\); \}/);
  assert.match(rail, /html\.tv\[data-nui\] \{ --rail-top: 14px; \}/, 'TV\'de üst çubukla aynı hizada');
  assert.match(rail, /\.rail-it span \{ font-size: 0\.7rem; line-height: 1\.1; font-weight: 700; \}/, 'her öğenin adı yazar');
  assert.doesNotMatch(rail, /\.rail-it[^{]*span \{[^}]*display: none/, 'adlar hiçbir durumda gizlenmez');
  assert.match(rail, /\.rail-nav \{[^}]*overflow-x: auto;[^}]*scrollbar-width: none; \}/, 'sığmayınca menü yatay kayar');
  assert.doesNotMatch(rail, /\.rail-it[^{]*\{[^}]*transition/, 'öğelerde geçiş animasyonu yok');
  assert.match(rail, /\.rail-it\.cur \{ color: var\(--text\); background: var\(--accent-soft\); \}/, 'bulunulan bölüm tema renginde');
  assert.match(rail, /html\[data-nui\] \.pg:not\(\.over-player\) \{ padding-top: calc\(var\(--rail-top\) \+ var\(--rail-h\)\); \}/, 'alt sayfalar menünün altından başlar');
  assert.match(rail, /html\.tv\[data-nui\] \.pg:not\(\.over-player\) \{ padding-top:/);
  assert.match(rail, /html\.tv\[data-nui-hide\]:not\(\[data-pg\]\) #rail \{ transform: translateY\(-110%\); \}/, 'ana sayfada gizli menü (alt sayfa açıkken geri gelir)');
  assert.match(rail, /html\.tv\[data-nui-hide\]:not\(\[data-pg\]\) #rail:focus-within \{ transform: none; \}/, 'yukarı okla görünür');
  assert.match(rail, /html\.hero-cine #rail \{ opacity: 0; pointer-events: none; \}/, '#app dışında olduğundan sinema kipinde de solar');
  assert.match(rail, /html\.native-playing #rail \{ visibility: hidden; \}/);
  assert.match(rail, /#rail-now \{[^}]*background: var\(--accent-soft\)/);
  assert.match(css, /#hero-dots i\.on \{ width: 22px; background: var\(--accent\); \}/);
  const html = kaynak('www/index.html');
  assert.ok(html.indexOf('<nav id="rail"') < html.indexOf('<div id="app">'), 'menü #app dışında: alt sayfaların da üstünde durur');
  assert.match(app, /'<div class="rail-nav" data-hrow>'/, 'menüde ◀▶ yalnız menüde gezer');
  assert.match(app, /<button class="rail-it\$\{x\.wide \? ' lb' : ''\}" type="button" data-rail="\$\{x\.id\}" aria-label="\$\{esc\(x\.label\)\}">\$\{icon\(x\.icon\)\}<span>\$\{esc\(x\.short\)\}<\/span>/, 'tam ad erişilebilirlik etiketinde, kısa ad görünür');
  assert.match(app, /'<div class="rail-logo brand-logo" aria-hidden="true"><i class="brand-z"><\/i><b class="rail-brand">Zevora<\/b><\/div>'/);
  assert.match(app, /const cur = nav && \$\('\.rail-it\.cur', nav\);\n\s+if \(cur && tasar\)/, 'kayan menüde bulunulan bölüm görünür alanda');
  assert.doesNotMatch(app, /rail\.style\.padding(Left|Right)/, 'menü üst çubuğa ya da simgelere göre kaymaz, daralmaz');
  assert.match(rail, /html\[data-nui\] #app \{ padding-top: calc\(var\(--rail-top\) \+ var\(--rail-h\)\); \}/, 'içerik (üst çubuk dahil) menünün altından başlar');
  assert.match(rail, /html\.tv\[data-nui\] #app \{ padding-top: calc\(var\(--rail-top\) \+ var\(--rail-h\)\); \}/);
  assert.match(kaynak('www/js/dpad.js'), /function railReveal\(el\) \{/, 'kumandada odaklanan menü öğesi görünür alana gelir');
  assert.match(app, /const UI_DEFAULTS = \{ newUi: true, newUiHideHome: false, tmUi: false \};/);
  assert.match(app, /root\.toggleAttribute\('data-nui-hide', on && !tm && setting\('newUiHideHome'\) && S\.tab === 'home'\)/);
  assert.match(app, /chkRow\('newUiHideHome', 'Ana sayfada menüyü gizle'/);
  assert.doesNotMatch(app, /RAIL_MINI_KEY|railMini|data-rail="fold"|classList\.add\('fold'\)/);
  assert.match(app, /function railGo\(id\) \{\n[^\n]*\n\s+for \(let n = 0; n < 20 && topLayer\(\) && topLayer\(\) !== 'tab'; n\+\+\) popLayer\(\);/, 'menüden bölüme geçmek açık alt sayfaları kapatır');
  assert.match(app, /toggleAttribute\('data-pg', !!document\.querySelector\('#sheets > \.pg:not\(\.over-player\):not\(\.is-closing\)'\)\)/);
  assert.match(app, /player\.on\(syncRailNow\)/);
  assert.match(app, /nuiHeroInit\(v, heroList\(\[cont, fresh, freshSeries\]\)\)/);
  assert.match(app, /function heroRotTick\(\)[\s\S]*hero-live[\s\S]*nextHero\(heroRot\.list, hero\.current\)/, 'fragman oynarken dönmez');
  assert.match(app, /function heroOff\(\) \{\s*heroRotStop\(\);/, 'ana sayfadan çıkınca dönüş durur');
  assert.match(app, /syncHeroDots\(it\);/);
  assert.match(app, /<div id="hero-dots" aria-hidden="true"><\/div>/);
  const dpad = kaynak('www/js/dpad.js');
  assert.match(dpad, /const railOf = \(scope\) =>/, 'menü hem #app hem alt sayfa kapsamından erişilir');
  assert.match(dpad, /if \(railOn && rail\.contains\(target\) && !rail\.contains\(cur\)\) return toRail\(\);/, 'menüye girişte bulunulan bölüm seçilir');
  assert.match(dpad, /alt sayfa açıkken menü şeridindeki odak da yerinde kalır/);
});

test('menü gezinmesi: açılışta ve bölüm seçilince odak menüde; içerikteyken Geri ve en üstte yukarı ok menüye, menüde aşağı ok içerikte kalınan yere', () => {
  const app = kaynak('www/js/app.js');
  const dpad = kaynak('www/js/dpad.js');
  const css = kaynak('www/css/app.css');
  const sh = kaynak('www/js/shelves.js');
  const vl = kaynak('www/js/vlist.js');
  assert.match(app, /if \(!\(tmIn && tmRailHere\(b\.dataset\.rail\)\)\) railGo\(b\.dataset\.rail\);\n\s+if \(tmIn\) requestAnimationFrame\(\(\) => tmEnterSection\(\)\);\n\s+if \(!dpad\.isKbd\(\)\) b\.blur\(\);/, 'kumandada odak menüde kalır (bölümler arasında hızlı gezilir)');
  assert.match(app, /goTo\(id\);\n\s+if \(railActive\(S\.tab\) !== id\) railOpen = id;/, 'alt sayfa açıldıysa menüde o öğe bulunulan bölüm olur');
  assert.match(app, /const cur = railOpen \|\| railActive\(S\.tab\) \|\| \(S\.tab === 'multi' \? 'multi' : ''\);/);
  assert.match(app, /else if \(!railOpenPg\.isConnected \|\| railOpenPg\.classList\.contains\('is-closing'\)\) \{ railOpen = ''; railOpenPg = null; \}/, 'sayfa kapanınca ana sekmeye döner');
  assert.match(app, /new MutationObserver\(\(\) => \{\n\s+syncPg\(\);\n\s+syncRailCur\(\);\n\s+\}\)\.observe\(\$\('#sheets'\)/, 'sayfa açılıp kapanınca menü işareti güncellenir');
  assert.doesNotMatch(dpad, /leaveRail|leaveUntil/, 'menüden içeriğe otomatik geçiş yok');
  assert.match(dpad, /if \(!kept && !booted && startInRail\(\) && focusRail\(\)\) return \(booted = true\);/, 'açılışta odak menüde');
  assert.match(dpad, /if \(back && menuBack\(\)\) \{/, 'Geri önce menüye sorar');
  assert.match(app, /startInRail: \(\) => isTvUi\(\) && nuiOn\(\) && !tmOn\(\),/); // TiviMate tarzında açılışta içerik tam ekran
  assert.match(app, /function menuBack\(\) \{\n\s+if \(heroPvCtl\.cine\) \{\n[^\n]*\n\s+return true;\n\s+\}\n\s+if \(!isTvUi\(\) \|\| !nuiOn\(\) \|\| !dpad\.isKbd\(\) \|\| isPlay\(\)\) return false;\n\s+const l = topLayer\(\);\n\s+if \(l && l !== 'tab'\) return false;\n\s+if \(dpad\.inRail\(\)\) return false;\n\s+return dpad\.focusRail\(\);/, 'alt sayfa, oynatıcı, açık kategori varken Geri eskisi gibi; menüdeyken Geri ana sayfaya / çıkışa');
  assert.match(app, /window\.zevoraBack = \(\) => \{\n\s+if \(pad\.isOpen\(\)\) return pad\.back\(\);[^\n]*\n\s+if \(menuBack\(\)\) return true;\n\s+if \(!topLayer\(\)\) return false;\n\s+window\.history\.back\(\);\n\s+return true;/);
  assert.match(kaynak('android/app/src/main/java/com/koruk/iptv/MainActivity.java'), /return window\.zevoraBack\?\(window\.zevoraBack\(\)\?1:0\):-1/, 'Android geri tuşu önce sayfaya sorar');
  assert.match(dpad, /if \(railOn && dir === 'down' && \(rail\.contains\(cur\) \|\| at >= 0\)\) \{/, 'menüde aşağı ok içerikte kalınan yere döner');
  assert.match(dpad, /const inStrip = \(e\) => rail\.contains\(e\) \|\| strips\.some\([\s\S]*?back && back\.isConnected && !inStrip\(back\) && visible\(back\) \? back : initialIn\(scope\);/, 'hafızadaki son odak araç satırının ya da bildirim şeridinin kendisiyse yoksayılır (yoksa aşağı ok orada sıkışır)');
  assert.match(dpad, /if \(!target && railOn && dir === 'up' && !rail\.contains\(cur\)\) return toRail\(\);/, 'içeriğin en üstünde yukarı ok menüye çıkar');
  assert.match(dpad, /const ustte = \(e\) => railBox\.contains\(e\) \|\| !!\(e\.closest && e\.closest\('\.nui-top'\)\);\n\s+const inTop = ustte\(cur\);\n\s+list = list\.filter\(\(e\) => ustte\(e\) === inTop\);/, 'sağ/sol ok menü+araçlar ile içerik arasında atlamaz');
  assert.match(dpad, /if \(tools\.length && dir === 'right' && rail\.contains\(cur\)\) \{[\s\S]{0,160}focusEl\(tools\[0\], scope\)/, 'menünün son öğesinde sağ ok mikrofon/arama/kumanda/bildirim düğmelerine geçer');
  assert.match(dpad, /dir === 'left' && cur === tools\[0\]\)/, 'ilk araçta sol ok menüye döner');
  assert.match(dpad, /nx\.getBoundingClientRect\(\)\.top \+ 40 <= c\.bottom/, 'sonraki sıranın başlığı görünmüyorsa bölüm üste hizalanır');
  assert.match(css, /html\.tv\[data-nui\] \.home-row-s \{ --hp-h: clamp\(106px, 23vh, 212px\); \}/, 'TV anasayfa sırası alttaki başlığa yer bırakır');
  assert.match(kaynak('android/app/src/main/java/com/koruk/iptv/MainActivity.java'), /setMediaPlaybackRequiresUserGesture\(false\)/, 'ses tuşu sessiz fragmanın sesini açabilir (dokunuş şartı yok)');
  assert.match(app, /querySelector\('\.tr-unmute:not\(\[hidden\]\)'\)/, 'ayrıntı fragmanında da ses tuşu sesi açar');
  assert.match(css, /\.dt-pg:not\(\.dt-sp\) \.dt-pos \{ grid-area: auto; position: fixed;[^}]*align-self: stretch;/, 'film ayrıntısı görseli ekranın sağını üstten alta kaplar (sağ alt boş kalmaz)');
  assert.match(css, /html\.tv \.dt-sp \.dt-pos \{ position: fixed;[^}]*align-self: stretch;/, 'dizi ayrıntısı görseli de tam yükseklikte');
  assert.match(css, /@media not \(\(orientation: landscape\) and \(min-width: 640px\)\) \{\n\s+\.home-row\.hp-picks \{ padding: 12px 12px 14px; \}/, 'telefonda öneri bölümü içeriği çerçevenin içinde');
  assert.doesNotMatch(dpad, /dir === 'left' && !rail\.contains\(cur\)\) \{\n\s+const peer/, 'sol ok artık menüye götürmez');
  assert.doesNotMatch(sh, /railShown/, 'satırın başındaki sol ok yutulur (odak satırdan kaçmaz)');
  assert.match(vl, /ArrowRight: this\.cols > 1 && col < this\.cols - 1 \? 1 : 0, ArrowLeft: this\.cols > 1 && col > 0 \? -1 : 0/, 'kutu ızgarasında sağ/sol ok satır değiştirmez');
  assert.doesNotMatch(dpad, /lower = dir === 'right'/, 'satır sonunda alt/üst satıra sarma yok');
  assert.match(dpad, /Sağ\/sol ok satır değiştirmez/);
});

test('Güncelle sayfası: düğme devre dışı bırakılmaz (odak menüye kaçmasın), aria-disabled ile beklenir', () => {
  const app = kaynak('www/js/app.js');
  const f = app.slice(app.indexOf('function updateSheet(info) {'), app.indexOf('// ------------------------------------------------------------------ yayın kayıtları (Android)'));
  assert.doesNotMatch(f, /go\.disabled/);
  assert.match(f, /go\.setAttribute\('aria-disabled', on \? 'true' : 'false'\);/);
  assert.match(f, /if \(busy \|\| go\.getAttribute\('aria-disabled'\) === 'true'\) return;/);
  assert.match(f, /if \(!on && \(!document\.activeElement \|\| document\.activeElement === document\.body\)\) go\.focus\(\);/);
  assert.match(kaynak('www/css/app.css'), /\.btn\[disabled\],\n\.btn\[aria-disabled="true"\] \{ opacity: 0\.5; \}/);
});

test('anasayfa: giriş odağı sağ üstteki simgelere (mikrofon, arama…) değil vitrine / ilk karta düşer', () => {
  const dpad = kaynak('www/js/dpad.js');
  assert.match(dpad, /#searchbar, #rail, \.nui-top, #upd-note, #banner'\) && e\.tagName !== 'INPUT'/);
  assert.match(kaynak('www/js/app.js'), /<div class="nui-top">/); // simgeler hâlâ yukarı okla erişilebilir (odaklanabilir düğmeler)
});

test('Sırala: üst çubukta simge; tek sayfa (kategoriler + taşıma + kategori içeriği sırası); eski iki menü ve yazılı düğme yok; yıl seçenekleri film/dizide var, canlıda yok', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /SORTS\.filter\(\(\[k\]\) => \(k !== 'rate' \|\| rated\) && \(kind !== 'live' \|\| !k\.startsWith\('year'\)\)\)/);
  // eski yapı gitti: iki aşamalı menü, ayrı kategori sıralama sayfası, çubuktaki yazılı düğme, vitrindeki kutu
  assert.doesNotMatch(app, /sortMenuSheet|catSortSheet|id="cat-sort"|#cat-sort|onSort|__sort/);
  assert.doesNotMatch(kaynak('www/js/shelves.js'), /data-sort|onSort|row\.sort/);
  // üst çubuktaki simge: favorilerde genel sıra, kategori listesi/satırlarda Sırala sayfası, kategori içinde sayfa o kategoriyle açılır
  assert.match(app, /if \(S\.tab === 'favs'\) return sortSheet\(S\.favKind\);/);
  assert.match(app, /orderSheet\(kind, g != null && !isFixedList\(g\) \? g : null\);/);
  // bölmeli ekranın kendi düğmesi kategori içeriğini kategoriye özel sıralar
  assert.match(app, /sortSheet\('live', S\.group\.live\)/);
});

test('Sırala sayfası: kategori listesi + yukarı/aşağı, kategori seçince taşıma ve içerik sırası, otomatik sıra elle sırayı siler', () => {
  const app = kaynak('www/js/app.js');
  const sh = app.slice(app.indexOf('function orderSheet'), app.indexOf('// ---- özel klasörler ----'));
  assert.match(sh, /data-act="up"/);
  assert.match(sh, /data-act="down"/);
  assert.match(sh, /b\('top', 'top', 'En üste al'\)/, 'seçili kategoride en üste al da var');
  assert.match(sh, /contentSorts\(kind\)\.map/, 'seçili kategoride içerik sıralama şekilleri');
  assert.match(sh, /withGroupSort\(groupSorts\(kind\), sel, so\.dataset\.s\)/, 'içerik sırası kategoriye özel saklanır');
  assert.match(sh, /savePrefs\(kind, clearOrder\(prefsOf\(kind\)\)\)/, 'otomatik sıra seçilince elle verilen sıra silinir');
  assert.match(sh, /move\(prefs, ids, id, dir\)/);
  assert.match(sh, /api\.onBack = back/, 'TV sayfasında geri oku önce bir adım geri döner');
  // içerik sırası kategoriye özel okunur
  assert.match(app, /sortItems\(base, contentSortOf\(kind, g\)\)/);
  assert.match(app, /sortItems\(base, contentSortOf\(kind, row\.id\)\)/);
  assert.match(app, /const contentSortOf = \(kind, g\) => groupSortOf\(groupSorts\(kind\), g, S\.sort\[kind\]\);/);
});

test('CSS: <html> durum sınıflarıyla aynı adlı yalın seçici yok (hero-live rozeti <html>e kırmızı dolgu ve boşluk veriyordu)', () => {
  const css = kaynak('www/css/app.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const js = ['app', 'hero-live', 'hero-stage', 'hero-trailer', 'nui', 'dpad'].map((f) => kaynak('www/js/' + f + '.js')).join('\n');
  const durum = new Set([...js.matchAll(/(?:documentElement|root)\.classList\.(?:add|toggle|remove)\('([a-z0-9-]+)'/g)].map((m) => m[1]));
  assert.ok(durum.has('hero-live') && durum.has('hero-ch'), 'durum sınıfları bulunamadı');
  const kotu = [];
  for (const m of css.matchAll(/(?:^|\})\s*([^{}@]+)\{/g)) {
    for (const parca of m[1].split(',')) {
      const k = parca.trim().split(/[\s>+~]+/)[0]; // yalnız ilk parça <html> (kök) olabilir; sonrakilerin atası vardır
      const c = /^\.([a-z0-9-]+)/.exec(k); // etiketsiz, #kimliksiz, :not() olmayan: <html> de eşleşir
      if (c && durum.has(c[1]) && !/^\.(?:tv|kbd)$/.test(k)) kotu.push(parca.trim());
    }
  }
  assert.deepEqual(kotu, [], 'yalın durum sınıfı seçicisi: ' + kotu.join(' | '));
  assert.match(css, /b\.hero-live \{ align-self: center; padding: 0 0\.7em;/);
  assert.match(css, /div\.hero-ch \{ display: flex;/);
});

test('heroFollowsFocus: odak bir film kutusundayken vitrin onu gösteriyorsa dönüş durur (fragmanı olmasa da ilk yapıma kaymaz)', () => {
  const cur = { id: 'f9', kind: 'movie' };
  assert.equal(heroFollowsFocus({ hk: 'movie', id: 'f9' }, cur), true);
  assert.equal(heroFollowsFocus({ hk: 'movie', id: 9 }, { id: '9', kind: 'movie' }), true, 'kimlik sayı/metin farkı önemsiz');
  assert.equal(heroFollowsFocus({ hk: 'series', id: 'f9' }, cur), false, 'kanal/film/dizi kimlikleri çakışabilir: tür de eşleşmeli');
  assert.equal(heroFollowsFocus({ hk: 'movie', id: 'x' }, cur), false, 'vitrin başka yapımdaysa (kullanıcı kutudan ayrıldı) dönüş serbest');
  assert.equal(heroFollowsFocus(null, cur), false, 'odak kutuda değilse (menü, vitrin düğmesi, dokunmatik) dönüş sürer');
  assert.equal(heroFollowsFocus({ hk: 'movie', id: 'f9' }, null), false);
  assert.equal(heroFollowsFocus({ hk: 'movie' }, cur), false);
});

test('bağlantı: vitrin dönüşü odaktaki kutu vitrindeyse durur ve zamanlayıcı yeniden kurulur', () => {
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  const tick = app.slice(app.indexOf('function heroRotTick'), app.indexOf('function syncHeroDots'));
  assert.match(tick, /closest\('\.nui-home \[data-hid\]'\)/);
  assert.match(tick, /heroFollowsFocus\(\{ hk: fc\.dataset\.hk, id: fc\.dataset\.hid \}, hero\.current\)\) return heroRotArm\(\);/);
  assert.ok(tick.indexOf('heroFollowsFocus') < tick.indexOf('nextHero('), 'durma denetimi sıradaki yapıma geçmeden önce yapılır');
});

test('varsayılanlar: yeni arayüz açık, “menüyü gizle” kapalı; vitrinli satır görünümü otomatikte açık', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /const UI_DEFAULTS = \{ newUi: true, newUiHideHome: false, tmUi: false \};/);
  // film/dizi: görünüm 'auto' iken ve TV vitrini kapatılmamışsa vitrinli satırlar
  assert.match(app, /set\.mvView/);
  assert.match(app, /set\.tvHero/);
});

test('bağlantı: Sırala simgesi (üst çubuk) kategori listesinde, satırlarda ve kategori içinde görünür; çubuk satırlarda yok, içi boşsa yer tutmaz', () => {
  const app = kaynak('www/js/app.js');
  const bar = app.slice(app.indexOf('function drawCatbar'), app.indexOf('function renderBrowse'));
  assert.match(bar, /const visible = \(mode === 'cats' \|\| mode === 'items'\) && all;/, 'satırlarda çubuk yok');
  assert.match(bar, /const sortIcon = !!all && !S\.catEdit && \(mode === 'cats' \|\| rows \|\| inGroup\)/);
  assert.match(bar, /\$\('#crumb-sort'\)\.hidden = !sortIcon;/);
  assert.match(bar, /contentSortOf\(kind, g\) !== 'default' : catSortMode\(kind\) !== 'default' \|\| prefsOf\(kind\)\.order\.length > 0/);
  assert.match(bar, /\$\('#cat-view'\)\.hidden = !visible \|\| S\.catEdit \|\|/);
  assert.match(bar, /!\[\.\.\.\$\('#catbar'\)\.children\]\.some\(\(c\) => !c\.hidden\)/);
});

test('bağlantı: Vizyon bölümü “Şu an sinemalarda” adını ve “uygulamada olmayabilir” notunu taşır', async () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /title: 'Şu an sinemalarda',/);
  assert.doesNotMatch(app, /title: 'Vizyondaki filmler'|actorLoadingHtml\('Vizyondaki/);
  const { releasesRowHtml, releasesPageHtml, RELEASE_AVAIL } = await import('../www/js/title-ui.js');
  const f = { id: 'tt1', imdbId: 'tt1', name: 'Film', local: true };
  assert.match(releasesRowHtml([f]), /Şu an sinemalarda<\/b><small>Bu filmler uygulamada olmayabilir<\/small>/);
  assert.match(releasesPageHtml([f]), /Bu filmler uygulamada olmayabilir/);
  assert.match(releasesPageHtml([{ ...f, local: false }]), /Bu filmler uygulamada olmayabilir/);
  assert.match(app, /<p class="nw-note">\$\{RELEASE_AVAIL\}<\/p>/, 'yeni arayüz vitrininde de aynı not');
  assert.equal(RELEASE_AVAIL, 'Bu filmler uygulamada olmayabilir');
});

test('vitrin ve film ayrıntısı (yatay): görsel sağda, sola doğru gölgelenip zemine karışır; ayrıntılar solda, geniş görsel varsa o kullanılır', () => {
  const css = kaynak('www/css/app.css');
  const app = kaynak('www/js/app.js');
  // görsel sağda (left 28%), sola ve aşağı doğru kendisi saydamlaşır (iki maske kesişir): arkada temanın zemini görünür
  assert.match(css, /@media \(orientation: landscape\) \{\n  #hero-bg i:not\(\.poster\), #hero-bg canvas\.glow \{ -webkit-mask-image: linear-gradient\(90deg, transparent 0,/, 'vitrin görseli sağda, sola saydamlaşır');
  assert.match(css, /\n  #hero-bg i:not\(\.poster\) \{ left: 28%; \}/);
  assert.match(css, /#hero-bg i\.poster \{ left: auto; right: 0;[^}]*mask-image: linear-gradient\(90deg, transparent 0, #000 45%\); \}/, 'yalnız afiş varsa sağ kenarda, sol yanı erir');
  assert.match(css, /\.dt-pg:not\(\.dt-sp\) \.dt-pos \{ grid-area: auto; position: fixed; z-index: 0;[^}]*width: 64vw;/, 'film ayrıntısında görsel sağ arka plan; ızgarada sütun açmaz');
  assert.match(css, /\.dt-pg:not\(\.dt-sp\) \.dt \{ grid-template-columns: minmax\(0, 1fr\); grid-template-areas: "head" "body"; max-width: min\(62%, 980px\);/);
  assert.match(css, /\.dt-pg:not\(\.dt-sp\) \.dt\[data-tr\] \{ grid-template-areas: "trl" "head" "trx" "body";/);
  assert.match(app, /const bd = \(info && info\.backdrop\) \|\| it\.backdrop \|\| '';\n\s+const posEl = bd \? \$\('\.dt-pos', body\) : null;/, 'film bilgisinde geniş görsel varsa afişin yerini alır');
});

test('TV (üst menülü): TV Rehberi, Bugün TV’de ve Medya merkezinde başlık, arama, çip ve gün şeridi sıkışır; ayrıntıda öneriler en altta tam genişlik', () => {
  const css = kaynak('www/css/app.css');
  const app = kaynak('www/js/app.js');
  assert.match(css, /html\.tv\[data-nui\] \.pg-sub \{ display: none; \}/);
  assert.match(css, /html\.tv\[data-nui\] \.guide-now, html\.tv\[data-nui\] \.rd-upd \{ display: none; \}/);
  assert.match(css, /html\.tv\[data-nui\] \.gd-day \{ min-height: 34px;[^}]*flex-direction: row;/, 'gün kartları tek satır');
  assert.match(css, /html\.tv\[data-nui\] \.tl \{ --tl-row: 58px;/, 'zaman çizelgesinde ekrana daha çok kanal sığar');
  assert.match(css, /html\.tv\[data-nui\] \.td-pg \.td-k \{ min-height: 38px;/);
  assert.match(css, /html\.tv\[data-nui\] \.lb-nui \.sc-hero \{ display: none; \}/, 'Medya merkezinde raflar alta kesilmez');
  assert.match(app, /<div class="dt-pp" id="mv-people"><\/div><\/div><\/div><section class="mv-similar" id="mv-similar" hidden>/, 'öneriler ayrıntı sütununun dışında');
  assert.match(css, /\.dt-pg:not\(\.dt-sp\) \.mv-similar \{ position: relative; z-index: 1; \}/);
});

test('TV (üst menülü): vitrin alçalır, satırın altında sonraki satırın başlığı görünür; öneri bölümü bütün olarak sığar', () => {
  const css = kaynak('www/css/app.css');
  assert.match(css, /html\.tv\[data-nui\]\.hero-on #hero \{ height: max\(33vh, 178px\); \}/);
  assert.match(css, /html\.tv\[data-nui\]\.hero-on \.hero-p \{ margin-top: 0\.3em; line-height: 1\.35; -webkit-line-clamp: 3; \}/, 'vitrinde konu 3 satır');
  assert.match(css, /html\.tv\[data-nui\]\.hero-on \.hero-m:empty \{ display: none; \}/, 'boş künye satırı yer kaplamaz');
  assert.match(css, /html\.tv\[data-nui\]\.hero-home \.hero-p \{ -webkit-line-clamp: 2; \}/, 'ana sayfada konu 2 satır (alttaki satırlar sığar)');
  assert.match(css, /html\.tv\[data-nui\] #bar \{ padding-top: 0; min-height: 40px; \}/);
  assert.match(css, /html\.tv\[data-nui\] \.hp-rk-s \{ --hp-h: clamp\(96px, 21vh, 200px\); \}/);
  assert.match(css, /html\.tv\[data-nui\] \.hp-sur-plot \{[^}]*-webkit-line-clamp: 3; \}/);
});

test('bildirim şeridi (yeni sürüm): menüden aşağı ok Güncelle düğmesine uğrar, içerikten yukarı çıkarken de atlanmaz; içerik sayılmaz', () => {
  const dpad = kaynak('www/js/dpad.js');
  assert.match(dpad, /const noteRow = railOn \? list\.filter\([\s\S]*?closest\('#upd-note, #banner'\)\) : \[\];/);
  assert.match(dpad, /if \(dir === 'down' && strips\.length && rail\.contains\(cur\)\) return toStrip\(strips\[0\]\);/);
  assert.match(dpad, /if \(dir === 'down' && at >= 0 && strips\[at \+ 1\]\) return toStrip\(strips\[at \+ 1\]\);/);
  assert.match(dpad, /if \(dir === 'up' && at >= 0\) return at > 0 \? toStrip\(strips\[at - 1\]\) : railTo\(\);/);
  assert.match(dpad, /dir === 'up' && noteRow\.length && at < 0/);
});

test('TiviMate Canlı TV: kategorilerden içeriğe geçiş kanal adına, oynatıcıdan dönüş şimdiki programa', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /if \(host\.id === 'tm-live'\) return tmFocusGrid\(true, back && back\.closest\('\.tl-row'\)\);/);
  assert.match(app, /if \(go\) tmFocusGrid\(true\);/);
  assert.match(app, /if \(dpad\.isKbd\(\) && tmLive\(\)\) tmFocusGrid\(\);/);
});
