// Yeni arayüz (Aşama 3): Spor, Medya merkezi, Vizyondakiler, Şaşırt beni sayfalarının vitrin yapısı kaynak bağları.
// Saf kurallar kendi test dosyalarındadır; burada eski arayüzün korunduğu ve vitrinin doğru yere bağlandığı doğrulanır.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('Spor (yeni arayüz): kompakt gün/lig satırları, solda maç listesi, sağda lig puan durumu ya da maç paneli; 3 sütunlu TV düzeni yalnız eski arayüzde', () => {
  const ui = kaynak('www/js/sports-ui.js');
  const app = kaynak('www/js/app.js');
  assert.match(ui, /const tvUi = tm \|\| \(!nui && \(env\.tv != null/); // yeni arayüzde sütun düzeni yok
  assert.match(ui, /cls: tm \? 'sp-pg sp-tvx sp-tmx' : tvUi \? 'sp-pg sp-tvx' : nui \? 'sp-pg sp-nx' : 'sp-pg'/);
  assert.match(ui, /html: tvUi \? tvHtml : nui \? nuiHtml : phoneHtml/);
  const nh = ui.slice(ui.indexOf('const nuiHtml'), ui.indexOf('const page = openPage'));
  for (const id of ['sp-days', 'sp-upd', 'sp-ref', 'sp-tab', 'sp-lgs', 'sp-list', 'sp-side', 'sp-sa', 'sp-sk', 'sp-emb']) assert.ok(nh.includes(`id="${id}"`), id);
  assert.match(ui, /if \(nui\) \{\n\s+\/\/ Bölümler: lig başlıkları/);
  assert.match(ui, /if \(nui\) \{\n\s+\/\/ Satırlar: haftanın günleri/);
  assert.match(ui, /const stateRank = \(m\) => \(m\.state === 'in' \? 0/); // canlı önce
  assert.match(ui, /const LIVE_CHIP = '__live'/); // Canlı çipi
  assert.match(ui, /data-daymenu/); // Dün/Bugün/Yarın dışındaki günler tarih menüsünde
  assert.match(ui, /function ligStandHtml\(id\)/); // seçili ligin puan durumu sağ panelde
  assert.match(ui, /if \(tid && !selId\) \{/); // maç seçili değilken panel puan durumu
  assert.match(ui, /data-sclr/); // maç panelinden lige dönüş
  assert.match(ui, /e\.detail > 0/); // parmak/fare ilk dokunuşta panelde seçer, kumanda Tamam'ı ayrıntıyı açar
  assert.match(ui, /querySelectorAll\('\.sp-m, \.sp-nm'\)/); // hatırlatıcı zili iki satır türünde güncellenir
  assert.ok(!/mountShowcase|shelfSizes|heroChs|scMap/.test(ui), 'vitrin bandı kalıntısı yok');
  assert.match(app, /m\.openSports\(\{\n\s+nui: nuiOn\(\),/);
  const css = kaynak('www/css/app.css');
  assert.match(css, /\.sp-nm \{ display: grid; grid-template-columns: 46px/);
  assert.match(css, /@media \(max-width: 699px\) \{\n\s+\.sp-nb \{ display: flex; \}\n\s+\.sp-nl \{ flex: 1; \}\n\s+\.sp-nx \.sp-nside \{ display: none; \}/); // dar ekranda panel yok
  assert.ok(!/\.sp-nui\b|\.mc\b|\.sp-hx\b/.test(css), 'eski vitrin bandı CSS’i kaldırıldı');
  assert.equal((css.match(/html\.kbd \.sp-nm:focus/g) || []).length, 1); // odak halkası
});

test('Medya merkezi (yeni arayüz): ana ekran ve klasör içi vitrin; kutular klasik data-… özniteliklerini taşır, eski ekran korunur', () => {
  const ui = kaynak('www/js/library-ui.js');
  const app = kaynak('www/js/app.js');
  assert.match(ui, /refreshPlayer, nui = \(\) => false, radio = \(\) => null \}\) \{/); // varsayılan: eski ekran
  assert.match(ui, /import \{ mountShowcase, lcHtml, lcSizes \} from '\.\/showcase\.js'/);
  assert.match(ui, /dropSc\(\);\n\s+host\.innerHTML = '<div class="empty">Yükleniyor…<\/div>';/); // her çizimde önceki vitrin bırakılır
  assert.match(ui, /const box = scData && host\.querySelector\('\.lb-sc'\);/);
  assert.match(ui, /if \(nui\(\)\) \{\n\s+const act = /); // ana ekran
  assert.match(ui, /if \(nui\(\) && \(folders\.length \|\| media\.length\)\) \{/); // klasör içi (boş klasör eski iletiyi gösterir)
  for (const a of ['data-act="music"', 'data-act="addfolder"', 'data-act="pickfile"', 'data-act="addnet"', 'data-root=', 'data-dir=', 'data-file=', 'data-rootmenu=']) assert.ok(ui.includes(a), a);
  assert.match(ui, /onOpen: \(\) => \{\}, \/\/ tıklamayı aşağıdaki olay işleyicisi yürütür/); // çift işlem olmasın
  assert.match(ui, /onHero: \(\) => \{\},/);
  assert.match(ui, /new MutationObserver\(\(\) => \{\n\s+if \(!tm\) tm = setTimeout/); // kaydırdıkça çizilen satırların küçük resimleri
  assert.match(app, /refreshPlayer: \(\) => pui\.refresh\(\),\n\s+nui: \(\) => nuiOn\(\),/);
  // klasik ana ekran işaretlemesi yerinde
  assert.match(ui, /<h4 class="lb-h">Cihaz klasörleri<\/h4>/);
  assert.match(ui, /<button class="btn sm" data-act="addfolder">/);
});

test('Vizyondakiler (yeni arayüz): listede olanlar önce, biri boşsa tek satır; bant düğmeleri; eski sayfa korunur', async () => {
  const { releaseRows, releaseHeroHtml, releaseCardHtml, releaseNotes, releasesPageHtml } = await import('../www/js/title-ui.js');
  const f = (id, o = {}) => ({ id, name: 'Film ' + id, year: '2025', type: 'movie', poster: '', local: true, inLib: false, ...o });
  // karışık: iki satır, her satırda yalnız kendi filmleri; sıra korunur
  const rows = releaseRows([f('a', { inLib: true }), f('b'), f('c', { inLib: true }), f('d')]);
  assert.deepEqual(rows.map((r) => [r.id, r.name, r.items.map((x) => x.id)]), [['lib', 'Listende olanlar', ['a', 'c']], ['rest', 'Listende olmayanlar', ['b', 'd']]]);
  // hepsi listede olmayan / hepsi listede: tek satır; Türkiye listesi "Şu an sinemalarda", yedek liste "Yeni çıkanlar"
  assert.deepEqual(releaseRows([f('a'), f('b')]).map((r) => [r.id, r.name, r.items.length]), [['all', 'Şu an sinemalarda', 2]]);
  assert.deepEqual(releaseRows([f('a', { inLib: true, local: false })]).map((r) => [r.id, r.name]), [['all', 'Yeni çıkanlar']]);
  assert.deepEqual(releaseRows([]), []);
  // kimlik: id yoksa imdbId kullanılır; öğe filmi taşır
  const x = releaseRows([{ imdbId: 'tt1', name: 'X', type: 'movie' }])[0].items[0];
  assert.equal(x.id, 'tt1');
  assert.equal(x.f.imdbId, 'tt1');
  // bant: listedeki film "Oynat"/"İzle" + "Ayrıntı", listede olmayan yalnız "Fragman ve bilgi"; ad kaçırılır
  const own = releaseHeroHtml(f('a', { inLib: true, name: '<b>A</b>' }));
  assert.match(own, /data-sc="play"[^>]*>.*Oynat/s);
  assert.match(own, /data-sc="open"[^>]*>.*Ayrıntı/s);
  assert.doesNotMatch(own, /<b>A<\/b>/);
  assert.match(releaseHeroHtml(f('s', { inLib: true, type: 'series' })), /<span>İzle<\/span>/);
  const off = releaseHeroHtml(f('b'));
  assert.doesNotMatch(off, /data-sc="play"/);
  assert.match(off, /data-sc="open"[^>]*>.*Fragman ve bilgi/s);
  // kutu: ek öznitelikler (data-r/data-c) kutuya yazılır; listede etiketi yalnız listedekinde
  assert.match(releaseCardHtml(f('a'), true, 'data-r="1" data-c="2"'), /class="card nw"[^>]*data-r="1" data-c="2"[^>]*data-nid="a"/);
  assert.equal((releaseCardHtml(f('a'), true).match(/nw-tag/g) || []).length, 1);
  assert.equal((releaseCardHtml(f('a'), false).match(/nw-tag/g) || []).length, 0);
  // uyarı satırları klasik sayfayla aynı metinleri kullanır
  assert.deepEqual(releaseNotes({ fallback: true, stale: true, sources: 'Beyazperde 62' }).length, 3);
  assert.match(releasesPageHtml([f('a')], { stale: true }), /Güncel liste alınamadı; son kaydedilen gösteriliyor\./);
  // bağlar
  const app = kaynak('www/js/app.js');
  assert.match(app, /cls: nui \? 'dt-pg ac-pg nw-nui' : 'dt-pg ac-pg'/);
  assert.match(app, /if \(nui && films\.length\) \{\n\s+const again = mountReleasesNui\(/);
  assert.match(app, /posterSizes\(el, w, h, normalizeCaption\(store\.pref\('set\.caption', DEFAULT_CAPTION\)\)\)/);
  assert.match(app, /body\.addEventListener\('click', \(e\) => \{\n\s+const c = e\.target\.closest\('\[data-film\]'\)/); // klasik sayfa kalır
  const css = kaynak('www/css/app.css');
  assert.match(css, /\.nw-hp \{[^}]*aspect-ratio: 2 \/ 3/);
  assert.match(css, /\.nw-tag \{[^}]*color: var\(--accent-ink, #0a1118\)/); // dolgu üstünde koyu yazı
});

test('poster kutusu ölçüsü (posterSizes): ad alanı satırı ayardan; geniş ekranda en çok 2 satır, dar ekranda ayardaki kadar küçük yazıyla', async () => {
  const props = new Map();
  globalThis.document = { documentElement: {} };
  globalThis.getComputedStyle = () => ({ fontSize: '16px' });
  const { posterSizes } = await import('../www/js/showcase.js');
  const el = { style: { setProperty: (k, v) => props.set(k, v) } };
  const wide = posterSizes(el, 960, 300, 3);
  assert.equal(props.get('--cap-lines'), '2');
  assert.equal(props.get('--cap-fs'), '0.72rem');
  const narrow = posterSizes(el, 390, 600, 3);
  assert.equal(props.get('--cap-lines'), '3');
  assert.equal(props.get('--cap-fs'), '0.68rem');
  // kutu yüksekliği ad alanını içerir: afiş en az 1,5 oranında kalır
  assert.ok(wide.ch >= Math.round(wide.cw * 1.5));
  assert.ok(narrow.ch >= Math.round(narrow.cw * 1.5));
  delete globalThis.document;
  delete globalThis.getComputedStyle;
});

test('TV Rehberi ve Ayarlar (yeni arayüz): yalnız görünüm dili; kategori kutuları ızgarada, zaman çizelgesi ve klasik düzen korunur', () => {
  const css = kaynak('www/css/app.css');
  // kategori listesi yalnız yeni arayüzde ve zaman çizelgesi kipinde değilken ızgara olur
  assert.match(css, /html\[data-nui\] \.guide-categories:not\(\.tlmode\) \{ display: grid; grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 13rem\), 1fr\)\);/);
  assert.match(css, /html\[data-nui\] \.guide-categories:not\(\.tlmode\) > :not\(\.guide-category-head\) \{ grid-column: 1 \/ -1; \}/, 'program arama sonuçları ve boş durum tam genişlik');
  assert.match(css, /html\[data-nui\] \.guide-category-head \.chev \{ display: none; \}/);
  assert.match(css, /@media \(max-width: 600px\) \{ html\[data-nui\] \.guide-categories:not\(\.tlmode\) \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/, 'telefon dikeyde iki sütun');
  // klasik düzen (eski arayüz) olduğu gibi: dikey liste
  assert.match(css, /^\.guide-categories \{ flex:1; min-height:0; display:flex; flex-direction:column;/m);
  assert.match(css, /^\.guide-categories\.tlmode \{ overflow:hidden;/m);
  // kategori düğmesi odak halkası ızgarada da çalışır (kumanda geometriyle gezer; Rehber yalnız zaman çizelgesinde kendi tuş işleyicisini kullanır)
  assert.match(css, /html\.kbd \.guide-category-head:focus \{ outline:none; box-shadow:inset 0 0 0 2px var\(--ring\)/);
  const app = kaynak('www/js/app.js');
  assert.match(app, /const el = e\.target\.closest && e\.target\.closest\('\.tl-prog, \.tl-ch'\);/);
  // Ayarlar bölüm başlıkları satır başlığı dilinde
  assert.match(css, /html\[data-nui\] \.page > \.sect \{[^}]*font-weight: 750; text-transform: none;/);
});

test('kısa ekran (yükseklik ≤ 460px): sayfa üst çubuğu ve arama/çip bantları sıkışır, bant gizli, dar-yatay kutu telefon dikey sayılmaz', () => {
  const css = readFileSync(new URL('../www/css/app.css', import.meta.url), 'utf8');
  const blok = css.match(/\/\* Kısa ekran \(yükseklik ≤ 460px[^\n]*\*\/\n@media \(max-height: 460px\) \{\n([\s\S]*?)\n\}\n/);
  assert.ok(blok, 'kısa ekran bloğu var');
  for (const kural of ['.pg-bar { min-height: 40px; }', '.pg-sub { display: none; }', '.gd-sbox {', '.guide-now, .rd-upd { display: none; }', '.lb-search input {']) {
    assert.ok(blok[1].includes(kural), `kısa ekranda sıkışır: ${kural}`);
  }
  const sh = readFileSync(new URL('../www/js/shelves.js', import.meta.url), 'utf8');
  assert.match(sh, /const narrow = viewW < 700 && viewH >= viewW \* 0\.7;/, 'yatay telefonda kutu boyu yüksekliğe göre');
});
