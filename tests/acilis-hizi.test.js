// Açılış hızı: pahalı hesaplar (film adı temizleme, tür eşleme) açılışta binlerce öğe için yeniden yapılmaz; Android'de hls.js yüklenmez.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare, prepareAsync, movieKey } from '../www/js/catalog.js';
import { genresOfMovie, genreChips } from '../www/js/genre-picks.js';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('katalog dizini: filmlere film anahtarı (mk) eklenir, kanal ve dizilere eklenmez; anahtar ad + yıldan', () => {
  const movies = prepare([{ id: 'm1', kind: 'movie', name: 'Film X (2010) HD' }, { id: 'm2', kind: 'movie', name: 'Film X 2010' }]);
  const live = prepare([{ id: 'l1', kind: 'live', name: 'TRT 1 HD' }]);
  assert.equal(movies[0].mk, movies[1].mk, 'aynı film iki yazımda aynı anahtar');
  assert.equal(movies[0].mk, movieKey({ id: 'm1', name: 'Film X (2010) HD' }));
  assert.match(movies[0].mk, /\|2010$/);
  assert.equal(live[0].mk, undefined);
  assert.equal(typeof live[0].f, 'string');
});

test('eski sürümden kalan katalog (dizin var, film anahtarı yok): anahtar bir kez hesaplanır ve geri yazılması istenir', async () => {
  const eski = [{ id: 'm1', kind: 'movie', name: 'Film Y', f: 'film y' }, { id: 'l1', kind: 'live', name: 'A', f: 'a' }];
  const n = await prepareAsync([eski], { tick: async () => {} });
  assert.equal(n, 1, 'yalnız eksik film anahtarı hesaplandı');
  assert.ok(eski[0].mk);
  assert.equal(await prepareAsync([eski], { tick: async () => {} }), 0, 'ikinci okumada hesaplanacak bir şey kalmaz');
});

test('liste yüklenirken dizin parça parça kurulur (tek uzun donma yok)', () => {
  assert.match(kaynak('www/js/catalog.js'), /await prepareAsync\(\[cat\.live, cat\.movies, cat\.series\]\);\n  return cat;/);
});

test('tür eşleme metne göre bir kez yapılır; tür çipleri saklı film anahtarıyla sayılır', () => {
  const a = { id: '1', kind: 'movie', name: 'A', group: 'Aksiyon Filmleri' };
  const b = { id: '2', kind: 'movie', name: 'B', group: 'Aksiyon Filmleri' };
  assert.deepEqual(genresOfMovie(a), ['aksiyon']);
  assert.equal(genresOfMovie(a), genresOfMovie(b), 'aynı kategori metni aynı (paylaşılan) sonucu verir');
  const movies = prepare([1, 2, 3, 4].map((i) => ({ id: 'x' + i, kind: 'movie', name: `Film ${i}`, group: 'Komedi' })).concat([{ id: 'y', kind: 'movie', name: 'Film 1', group: 'Komedi HD' }]));
  const chips = genreChips(movies, { key: (it) => it.mk });
  assert.equal(chips.find((c) => c.id === 'komedi').n, 4, 'iki kategorideki aynı film bir sayılır');
  const app = kaynak('www/js/app.js');
  assert.match(app, /const picksKey = \(it\) => \(it\.mk !== undefined \? it\.mk : \(it\.mk = movieKey\(it\)\)\);/);
});

test('Android: hls.js (yalnız tarayıcı oynatıcısı) yüklenmez; tarayıcıda uygulamadan önce yüklenir', () => {
  const html = kaynak('www/index.html');
  assert.doesNotMatch(html, /<script src="vendor\/hls\.min\.js"><\/script>/, 'koşulsuz yükleme yok');
  assert.match(html, /isNativePlatform\(\)\)\) document\.write\('<script src="vendor\/hls\.min\.js"><\\\/script>'\)/);
  assert.ok(html.indexOf('vendor/hls.min.js') < html.indexOf('<script type="module" src="js/app.js">'), 'uygulamadan önce');
});

test('oynatıcı pencereleri: dışarı dokununca kapanır (bilgi, kanal listesi, ses senkronu); o dokunuş başka iş yapmaz', () => {
  const ui = kaynak('www/js/player-ui.js');
  assert.match(ui, /if \(statsOn && !q\('#pl-stats-box'\)\.contains\(t\) && !t\.closest\('#pl-stats'\)\) \{/);
  assert.match(ui, /if \(chp\.open && chp\.el && !chp\.el\.contains\(t\) && !t\.closest\('#pl-chs'\)\) \{/);
  assert.match(ui, /if \(!\(t instanceof Element\) \|\| t\.closest\('#sheets'\)\) return;/, 'üstteki alt pencereye dokunmak sayılmaz');
  assert.match(ui, /outsideSwallowUntil = Date\.now\(\) \+ 700;/);
  const css = kaynak('www/css/app.css');
  assert.doesNotMatch(css, /\.sheet-back\.sync-player-sheet \{[^}]*pointer-events:none/, 'ses senkronu arka planı dokunuş alır');
});

test('çözülemeyen ses: oynatıcının Ses sekmesinde yazılım ses çözücüsü anahtarı; Genel ayarlarla aynı işlev', () => {
  const ui = kaynak('www/js/player-ui.js');
  const app = kaynak('www/js/app.js');
  assert.match(ui, /env\.softAudio && env\.softAudio\.available\(\) && \(bad\.length \|\| env\.softAudio\.on\(\)\)/);
  assert.match(ui, /b\.dataset\.sw === 'softaud'/);
  assert.match(app, /softAudio: \{ available: \(\) => softAudioAvailable\(\), on: \(\) => store\.pref\('set\.softAudio', 'off'\) === 'on', set: \(on\) => setSoftAudio\(on\) \}/);
  assert.match(app, /if \(gsaud\) gsaud\.addEventListener\('change', \(e\) => setSoftAudio\(e\.target\.value === 'on'\)\);/);
});

test('rehber aralık sorgusu (between): saate göre dizinle aynı sonucu aynı sırayla verir; aynı aralık önbellekten', async () => {
  const { EpgView } = await import('../www/js/catalog.js');
  const { packProg } = await import('../www/js/epg.js');
  const H = 3600e3;
  const prog = {};
  for (const [eid, off] of [['e1', 0], ['e2', 0.5], ['e3', 0.25]]) prog[eid] = Array.from({ length: 30 }, (_, i) => packProg({ s: (i + off) * H, e: (i + off + 1) * H, t: `${eid} ${i}`, d: '', c: '' }));
  const view = new EpgView({ map: { a: 'e1', b: 'e2', c: 'e3', c2: 'e3' }, prog });
  const eski = (from, to) => { const out = []; const rep = new Map(); for (const [id, eid] of Object.entries(view.data.map)) if (!rep.has(eid)) rep.set(eid, id); for (const [eid, list] of Object.entries(prog)) { const id = rep.get(eid); if (!id) continue; for (const row of list) if (row[0] >= from && row[0] <= to) out.push({ id, s: row[0], t: row[2] }); } return out; };
  for (const [f, t] of [[0, 5 * H], [2.5 * H, 2.5 * H], [10 * H, 20 * H], [-H, 0], [100 * H, 200 * H]]) {
    assert.deepEqual(view.between(f, t).map((h) => ({ id: h.id, s: h.p.s, t: h.p.t })), eski(f, t), `${f}-${t}`);
  }
  assert.equal(view.between(0, 5 * H), view.between(0, 5 * H), 'aynı aralık: aynı sonuç dizisi');
  assert.equal(view.between(0, 5 * H)[0].p, view.listFor({ id: 'a' })[0], 'programlar listFor ile aynı nesne');
});

test('Bugün TV\'de: program/kanal türü sonuçları saklanır; yalnız seçili günün programları türlerine ayrılır', async () => {
  const { kindOf, channelKind } = await import('../www/js/today.js');
  const p = { t: 'Galatasaray - Fenerbahçe maçı', c: 'Spor', d: '' };
  assert.equal(kindOf(p), 'spor');
  assert.equal(kindOf({ ...p }), 'spor');
  assert.equal(channelKind('TR: beIN SPORTS 1 HD'), 'spor');
  assert.equal(channelKind('TR: beIN SPORTS 1 HD'), 'spor');
  const ui = kaynak('www/js/today-ui.js');
  assert.match(ui, /const allEntries = entries\(\)\.filter\(\(x\) => x\.p && x\.p\.s >= dayFrom && x\.p\.s < dayTo && match\(x\)\);/);
  const css = kaynak('www/css/app.css');
  assert.match(css, /\.td-nr \{[^}]*content-visibility: auto;/);
  assert.match(css, /\.tl-row \{[^}]*content-visibility:auto;/);
});

test('fold: Türkçe harfler doğrudan eşlenir, diğer aksanlarda eski yol; sonuç aynı', async () => {
  const { fold } = await import('../www/js/util.js');
  assert.equal(fold('  ÇAĞRI  Gökşen İstanbul Işık  '), 'cagri goksen istanbul isik');
  assert.equal(fold('Pokémon Señor'), 'pokemon senor');
  assert.equal(fold('hikâye Ümit'), 'hikaye umit');
  assert.equal(fold('Çay bahçesi'), 'cay bahcesi');
});

test('ana sayfa vitrini: "Şu an sinemalarda" kutusuna gelince vitrin o filme geçer (canlı yayın penceresi kapanır)', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /const nw = e\.target\.closest && e\.target\.closest\('\.nui-home \.card\.nw\[data-nid\]'\);/);
  assert.match(app, /function nwHeroItem\(film\) \{\n  const lib = inLibrary\(film\);\n  if \(lib\) return lib;/);
  assert.match(app, /if \(it\.cinema\) return openTitleInfo\(it\.cinema\);/);
  assert.match(app, /canLoad: \(it\) => !!S\.source && S\.source\.type === 'xtream' && it\.kind === 'movie' && !it\.cinema/);
});

test('ana sayfa vitrini: sinema filmi işareti Xtream dosya uzantısıyla (it.ext) karışmaz; listedeki filmde Bilgi/Oynat kendi sayfasını açar, ayrıntısı yüklenir', async () => {
  const app = kaynak('www/js/app.js');
  const { mapVod } = await import('../www/js/xtream.js');
  const [film] = mapVod([{ stream_id: 7, name: 'Oak Caddesi\'nin Sonu', container_extension: 'mkv' }], []);
  assert.equal(film.ext, 'mkv', 'Xtream filmi dosya uzantısını ext alanında taşır');
  const vitrin = app.slice(app.indexOf('const hero = createHero('), app.indexOf('function paintHero('));
  assert.doesNotMatch(vitrin, /it\.ext\b/, 'vitrin ayrıntısı ext alanına bakmaz');
  const tik = app.slice(app.indexOf('function nuiHeroClick('), app.indexOf('function nuiHomeScroll('));
  assert.doesNotMatch(tik, /it\.ext\b/);
  assert.doesNotMatch(app.slice(app.indexOf('function nwHeroItem('), app.indexOf('function nuiFocusIn(')), /\bext: film\b/);
});

test('Bugün TV\'de: haber ve ekonomi kanallarının programları Film/Dizi/Spor sekmelerine girmez ("TR: … HD" ön/son ekleriyle de)', async () => {
  const { channelKind, todayRows } = await import('../www/js/today.js');
  for (const n of ['TR: HABER GLOBAL HD', 'TR: HABERTÜRK HD', 'TR: CNN TÜRK', 'TR: NTV HD', 'TR: A HABER', 'TR: A PARA HD', 'TR: TRT HABER', 'TR: HALK TV', 'TR: SÖZCÜ TV', 'TR: BLOOMBERG HT', 'TR: TV100']) assert.equal(channelKind(n), 'ignore', n);
  for (const n of ['TR: SHOW TV HEVC', 'TR: TRT 2 HD', 'TR: DMAX HEVC', 'TR: Bi KANAL HD', 'TR: STAR TV HEVC', 'TR: KANAL 7', 'TR: TV8', 'TR: TGRT EU', 'TR: FLASH TV']) assert.equal(channelKind(n), '', n);
  const now = new Date(2026, 11, 7, 18, 0).getTime();
  const p = (t, c) => ({ s: now + 4 * 3600e3, e: now + 6 * 3600e3, t, c, d: '' });
  const r = todayRows({ entries: [{ id: 'hg', channel: 'TR: HABER GLOBAL HD', p: p('Kontra', 'Film') }, { id: 'tv', channel: 'TR: TRT 2 HD', p: p('Aile Gibi', 'Film') }], kind: 'film', now });
  assert.deepEqual(r.rows.map((x) => x.id), ['tv'], 'haber kanalındaki "Kontra" film sayılmaz');
});
