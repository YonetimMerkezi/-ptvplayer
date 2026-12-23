import test from 'node:test';
import assert from 'node:assert/strict';
import { kindOf, knownOther, sportsKeys, channelKind, dayStart, todayRows, normalizeChannels, MAX_ROWS } from '../www/js/today.js';
import { XmltvParser } from '../www/js/epg.js';
import { readFileSync } from 'node:fs';

test('channelKind: sinema ve beIN kanalları kanal adından tanınır', () => {
  for (const n of ['Sinema TV', 'Sinema 2', 'Cinema TV', 'beIN Movies', 'beIN Movies Stars', 'MovieSmart Action', 'FilmBox Premium', 'Cine 1']) assert.equal(channelKind(n), 'film', n);
  for (const n of ['beIN Series', 'beIN Series 1']) assert.equal(channelKind(n), 'dizi', n);
  assert.equal(channelKind('A Para'), 'ignore');
  assert.equal(channelKind('FB TV HD'), 'spor');
  assert.equal(channelKind('TR: FB TV HD'), 'spor');
  assert.equal(channelKind('S Sport 2'), 'spor');
  assert.equal(channelKind('A Spor HEVC'), 'spor');
  assert.equal(channelKind('beIN Sports 2 Premium'), 'spor');
});


test('ülke öneki eklenmiş spor kanalları dizi türüne karışmaz', () => {
  for (const name of ['TR: SPORTS TV HD', 'TR: S SPORT 2 HD', 'TR: beIN SPORTS 2 Premium', 'TR: A SPOR HD']) {
    assert.equal(channelKind(name), 'spor', name);
  }
});

test('kindOf: rehber kategorisi önceliklidir (Türkçe/İngilizce)', () => {
  assert.equal(kindOf({ t: 'X', c: 'Dizi' }), 'dizi');
  assert.equal(kindOf({ t: 'X', c: 'Drama / Series' }), 'dizi');
  assert.equal(kindOf({ t: 'X', c: 'Sinema' }), 'film');
  assert.equal(kindOf({ t: 'X', c: 'Movie / Drama' }), 'film');
  assert.equal(kindOf({ t: 'Akşam Filmi', c: 'Drama', s: 1000, e: 1000 + 120 * 60000 }), 'film');
  assert.equal(kindOf({ t: 'Dizi 12. Bölüm', c: 'Drama', s: 1000, e: 1000 + 120 * 60000 }), 'dizi');
  assert.equal(kindOf({ t: 'Kısa Komedi', c: 'Comedy', s: 1000, e: 1000 + 45 * 60000 }), '');
  assert.equal(kindOf({ t: 'X', c: 'Spor / Futbol' }), 'spor');
  assert.equal(kindOf({ t: 'X', c: 'Sports' }), 'spor');
  assert.equal(kindOf({ t: 'X', c: 'Basketbol' }), 'spor');
  assert.equal(kindOf({ t: 'X', c: 'Belgesel' }), '');
  assert.equal(kindOf({ t: 'Spor Haberleri', c: 'Spor' }), '');
  assert.equal(kindOf({ t: 'Gün Sonu', c: 'Haber' }), '');
  // kategori varsa başlık kalıbı yok sayılır: kategori "Çocuk" olan "12. Bölüm" dizi sayılmaz
  assert.equal(kindOf({ t: 'Pepee 12. Bölüm', c: 'Çocuk' }), '');
});

test('kindOf: kategori yoksa yalnız belirgin başlık kalıpları', () => {
  assert.equal(kindOf({ t: 'Kurtuluş Yolu 45. Bölüm' }), 'dizi');
  assert.equal(kindOf({ t: 'Sessiz Ev S02E05' }), 'dizi');
  assert.equal(kindOf({ t: 'Film: Gece Yarısı' }), 'film');
  assert.equal(kindOf({ t: 'Süper Lig: Galatasaray - Fenerbahçe' }), 'spor');
  assert.equal(kindOf({ t: 'Şampiyonlar Ligi Maçı' }), 'spor');
  assert.equal(kindOf({ t: 'Spor Haberleri Maç Özeti Bülteni' }), '');
  assert.equal(kindOf({ t: 'Akşam Haberleri' }), '');
  assert.equal(kindOf({ t: 'Mac and Cheese Tarifi' }), '');
  assert.equal(kindOf({ t: 'Adsız Uzun Metraj', s: 1000, e: 1000 + 110 * 60000 }), '');
  assert.equal(kindOf({ t: 'Drama Filmi', c: 'Drama', s: 1000, e: 1000 + 110 * 60000 }), 'film');
  assert.equal(kindOf({ t: 'Taşacak Bu Deniz', c: 'Dizi', s: 1000, e: 1000 + 255 * 60000 }), 'dizi');
  assert.equal(kindOf({ t: 'Akşam Haberleri', s: 1000, e: 1000 + 90 * 60000 }), '');
  assert.equal(kindOf({ t: 'Spor Ajansı', s: 1000, e: 1000 + 120 * 60000 }), '');
  assert.equal(kindOf({ t: 'Kısa Stüdyo Programı', s: 1000, e: 1000 + 45 * 60000 }), '');
  assert.equal(kindOf({ t: 'Süper Lig Maçı', s: 1000, e: 1000 + 120 * 60000 }), 'spor');
  assert.equal(kindOf(null), '');
  assert.equal(kindOf({}), '');
});

const NOW = new Date(2026, 10, 12, 15, 0, 0).getTime();
const H = (h, m = 0) => new Date(2026, 10, 12, h, m, 0).getTime();
const prog = (sh, eh, t, c = '') => ({ s: H(sh), e: H(eh), t, d: '', c });

test('todayRows: bugünün programları tür ve zamana göre; biten gizli, şimdi/sonra durumlu', () => {
  const entries = [
    { id: 'a', p: prog(13, 15, 'Biten Dizi', 'Dizi') },
    { id: 'a', p: prog(15, 16, 'Şimdi Dizi', 'Dizi') },
    { id: 'b', p: prog(20, 22, 'Akşam Dizi', 'Dizi') },
    { id: 'b', p: prog(18, 20, 'Film X', 'Film') },
    { id: 'movie-channel', channel: 'Sinema TV', p: prog(16, 17, 'Özel Gösterim', '') },
    { id: 'series-channel', channel: 'beIN Series 1', p: prog(17, 18, 'Dizi yayını', 'Drama') },
    { id: 'sport-channel', channel: 'beIN Sports 2 Premium', p: prog(16, 18, 'Antalyaspor - Bodrum FK', 'Dizi') },
    { id: 'economy-channel', channel: 'A Para', p: prog(16, 18, 'Gün Ortası', 'Film') },
    { id: 'fb-channel', channel: 'FB TV HD', p: prog(17, 19, 'Hazırlık Maçları', 'Dizi') },
    { id: 'c', p: prog(17, 19, 'Maç', 'Spor') },
    { id: 'c', p: prog(19, 20, 'Belgesel', 'Belgesel') },
    { id: 'a', p: { s: H(26), e: H(27), t: 'Yarın dizi', d: '', c: 'Dizi' } },
  ];
  const r = todayRows({ entries, kind: 'dizi', now: NOW });
  assert.deepEqual(r.rows.map((x) => [x.p.t, x.state]), [['Şimdi Dizi', 'now'], ['Dizi yayını', 'next'], ['Akşam Dizi', 'next']]);
  assert.deepEqual(r.counts, { spor: 3, film: 2, dizi: 3 });
  const all = todayRows({ entries, kind: 'dizi', now: NOW, includePast: true });
  assert.deepEqual(all.rows.map((x) => [x.p.t, x.state]), [['Biten Dizi', 'past'], ['Şimdi Dizi', 'now'], ['Dizi yayını', 'next'], ['Akşam Dizi', 'next']]);
  const tomorrow = todayRows({ entries, kind: 'dizi', now: NOW, day: 1 });
  assert.deepEqual(tomorrow.rows.map((x) => x.p.t), ['Yarın dizi']);
  assert.deepEqual(todayRows({ entries, kind: 'film', now: NOW }).rows.map((x) => x.p.t), ['Özel Gösterim', 'Film X']);
  assert.equal(todayRows({ entries, kind: 'dizi', now: NOW }).rows.some((x) => x.id === 'series-channel'), true);
  assert.equal(todayRows({ entries, kind: 'dizi', now: NOW }).rows.some((x) => x.id === 'sport-channel' || x.id === 'fb-channel'), false);
  assert.equal(todayRows({ entries, kind: 'film', now: NOW }).rows.some((x) => x.id === 'sport-channel' || x.id === 'economy-channel'), false);
});

test('todayRows: aynı kanal+başlangıç tekrar etmez; üst sınır', () => {
  const p = prog(18, 19, 'Dizi', 'Dizi');
  const dup = todayRows({ entries: [{ id: 'a', p }, { id: 'a', p: { ...p } }, { id: 'b', p }], kind: 'dizi', now: NOW });
  assert.equal(dup.rows.length, 2);
  const many = Array.from({ length: MAX_ROWS + 20 }, (_, i) => ({ id: 'k' + i, p: prog(18, 19, 'Dizi', 'Dizi') }));
  const r = todayRows({ entries: many, kind: 'dizi', now: NOW });
  assert.equal(r.rows.length, MAX_ROWS);
  assert.equal(r.truncated, true);
});

test('dayStart ve kanal seçimi normalleştirme', () => {
  assert.equal(dayStart(NOW), H(0));
  assert.equal(dayStart(NOW, 1), new Date(2026, 10, 13).getTime());
  assert.deepEqual(normalizeChannels(['1', 2, '1']), ['1', '2']);
  assert.deepEqual(normalizeChannels('x'), []);
  assert.equal(normalizeChannels(Array.from({ length: 300 }, (_, i) => i)).length, 200);
});

test('XmltvParser: <category> okunur, birden çoksa birleşir, yoksa boş', () => {
  const now = Date.UTC(2026, 10, 12, 12, 0, 0);
  const xml = `<tv><channel id="a"><display-name>A</display-name></channel>
    <programme start="20261112120000 +0000" stop="20261112130000 +0000" channel="a"><title>Dizi 1</title><category lang="tr">Dizi</category><category>Drama &amp; Aşk</category></programme>
    <programme start="20261112130000 +0000" stop="20261112140000 +0000" channel="a"><title>Başka</title></programme></tv>`;
  const r = new XmltvParser({ now }).push(xml).end();
  const l = r.byChannel.get('a');
  assert.equal(l[0].c, 'Dizi / Drama & Aşk');
  assert.equal(l[1].c, '');
});

test('todayRows: Kanal D dizileri dizi alanına eklenir, haber ve yarışma eklenmez', () => {
  const entries = [
    { id: 'kd', channel: 'TR: KANAL D UHD', p: prog(16, 19, 'Güller ve Günahlar') },
    { id: 'kd', channel: 'TR: KANAL D UHD', p: prog(20, 23, "Beyaz'la Joker") },
    { id: 'kd', channel: 'TR: KANAL D UHD', p: prog(23, 25, 'Daha 17') },
    { id: 'kd', channel: 'TR: KANAL D UHD', p: prog(19, 20, 'Kanal D Ana Haber') },
  ];
  const r = todayRows({ entries, kind: 'dizi', now: H(15) });
  assert.deepEqual(r.rows.map((x) => x.p.t), ['Güller ve Günahlar', 'Daha 17']);
  assert.deepEqual(r.counts, { spor: 0, film: 0, dizi: 2 });
});

test('todayRows: giriş ipucu (kütüphane kanıtı) yalnız rehber tür çıkarmıyorsa filme çevirir; haber/dizi/spor kanıtını ezmez', () => {
  const entries = [
    { id: 'trt1', channel: 'TR: TRT 1 HD', p: prog(20, 23, 'Yüzüklerin Efendisi: İki Kule', ''), hint: 'film' },
    { id: 'trt1', channel: 'TR: TRT 1 HD', p: prog(23, 24, 'Başka Program', '') },
    { id: 'n', channel: 'TR: Haber TV', p: prog(21, 22, 'Ana Haber', 'Haber'), hint: 'film' },
    { id: 's', channel: 'TR: Dizi TV', p: prog(21, 22, 'Bir Dizi 12. Bölüm', ''), hint: 'film' },
    { id: 'x', channel: 'TR: Kanal X', p: prog(21, 22, 'Bilinmeyen Tür', ''), hint: 'saçma' },
  ];
  assert.deepEqual(todayRows({ entries, kind: 'film', now: NOW }).rows.map((x) => x.p.t), ['Yüzüklerin Efendisi: İki Kule']);
  assert.equal(todayRows({ entries, kind: 'film', now: NOW }).counts.film, 1);
  assert.deepEqual(todayRows({ entries, kind: 'dizi', now: NOW }).rows.map((x) => x.p.t), ['Bir Dizi 12. Bölüm']);
  assert.deepEqual(todayRows({ entries: entries.map(({ hint, ...e }) => e), kind: 'film', now: NOW }).rows, [], 'ipucu yokken eskisi gibi tahmin yok');
});

test('Bugün TV\'de: türü boş, film uzunluğundaki program adı kaynaklarda film bulunursa film sayılır (film-lookup çözücüsü)', () => {
  const ui = readFileSync(new URL('../www/js/today-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /const filmLike = \(x\) => !x\.p\.c && x\.p\.e - x\.p\.s >= FILM_MIN_MS && x\.p\.e - x\.p\.s <= FILM_MAX_MS && !channelKind\(x\.channel\) && !kindOf\(x\.p\) && !knownOther\(x\.p\);/);
  assert.match(ui, /looked\.set\(x, filmLike\(x\) && env\.films \? env\.films\.verdict\(x\.p\.t\) : ''\)/, 'karar çizim başına bir kez alınır');
  assert.match(ui, /const isFilmByLookup = \(x\) => lookup\(x\) === 'film';/);
  assert.match(ui, /\|\| isFilmByLookup\(x\)\)\s*\.map\(\(x\) => \(isFilmByLookup\(x\) \? \{ \.\.\.x, hint: 'film' \} : x\)\);/);
  assert.match(ui, /env\.films\.request\(list\.map\(\(x\) => x\.p\.t\), \(\) => \{ if \(root\.isConnected\) drawLater\(\); \}\);/, 'sonuç gelince ekran (tuşa basılmıyorken, birleştirilerek) yeniden çizilir');
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /createFilmResolver\(\{ net, cache: store\.cache, local: libraryFilm, ready: \(\) => !!libraryIndex\(false\)\.movie \}\)/);
  assert.match(app, /hasExactTitle\(k, ix\.movie\) && !hasExactTitle\(k, ix\.series\)/, 'kütüphane kanıtı: dizi kütüphanesinde de varsa film sayılmaz');
  assert.match(app, /epgReady: \(\) => S\.epg\.ready,\s*slices,\s*films: filmResolver,/);
});

test('todaySlots: şimdi yayında önce, kalanlar Sabah/Öğleden sonra/Akşam/Gece; boş dilim çıkmaz, sıra korunur', async () => {
  const { todaySlots, SLOTS } = await import('../www/js/today.js');
  const at = (h) => new Date(2026, 10, 30, h, 0, 0).getTime();
  const row = (id, h, state) => ({ id, p: { s: at(h), e: at(h) + 3600000, t: 'P' + h }, state });
  const rows = [row('a', 6, 'past'), row('a', 11, 'past'), row('b', 13, 'now'), row('c', 14, 'next'), row('a', 19, 'next'), row('d', 23, 'next')];
  const out = todaySlots(rows);
  assert.deepEqual(out.map((s) => s.id), ['now', 'morning', 'noon', 'evening', 'night']);
  assert.deepEqual(out[0].rows.map((r) => r.id), ['b']);
  assert.deepEqual(out[1].rows.map((r) => r.p.t), ['P6', 'P11']);
  assert.deepEqual(out[2].rows.map((r) => r.id), ['c']); // 'now' satırı dilimde yinelenmez
  assert.equal(out.reduce((n, s) => n + s.rows.length, 0), rows.length);
  assert.deepEqual(todaySlots([]), []);
  assert.deepEqual(todaySlots(null), []);
  assert.deepEqual(todaySlots([row('x', 3, 'next')]).map((s) => s.id), ['morning']);
  assert.equal(SLOTS.length, 4);
  assert.deepEqual(todaySlots([row('x', 0, 'next'), row('y', 12, 'next'), row('z', 17, 'next'), row('w', 21, 'next')]).map((s) => s.id), ['morning', 'noon', 'evening', 'night']);
});

test('Bugün TV\'de (yeni arayüz): dilim çipleri + satırlar + sağ panel, eski liste korunur, odak/kumanda/dokunma bağları', () => {
  const ui = readFileSync(new URL('../www/js/today-ui.js', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../www/css/app.css', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /showcase\.js/); // vitrin bandı kalktı: sağ panel var
  assert.match(ui, /cls: env\.nui \? 'td-pg td-nx' : 'td-pg'/);
  assert.match(ui, /if \(env\.nui\) paintBarsNui\(res, slots\);\n\s+else \{/); // eski sekme/çip çubuğu klasik yolda aynen sürer
  assert.match(ui, /if \(env\.nui\) return paintNui\(res, slots, map, t\);/);
  assert.match(ui, /todaySlots\(res\.rows\.filter\(\(r\) => map\.get\(r\.id\)\)\)/);
  assert.match(ui, /const ROW_SEL = '\.td-r\[data-k\], \.td-nr\[data-k\]'/);
  // panel: canlı → İzle, yaklaşan → Hatırlat; dar ekranda aynı içerik alttan pencerede
  assert.match(ui, /data-act="watch"/);
  assert.match(ui, /data-act="remind"/);
  assert.match(ui, /if \(!panelOn\(\)\) return openPanelSheet\(x\)/);
  // dokunma/fare: ilk dokunuş panelde seçer, ikincisi ayrıntıyı açar; kumandada odak seçer, Tamam ayrıntıyı açar
  assert.match(ui, /if \(!same && e\.detail > 0\) return drawSide\(\);/);
  assert.match(ui, /if \(!env\.nui \|\| byPtr\(\) \|\| !panelOn\(\)\) return;/);
  assert.match(ui, /e\.key === 'ArrowRight' \? \(e\.target\.closest\('\.td-nr'\) \? q\('#td-side \[data-act\]'\)/);
  // eski liste (klasik satır, üç nokta, zil) bozulmadan
  assert.match(ui, /class="td-r \$\{state\}"/);
  assert.match(ui, /data-more aria-label="Seçenekler"/);
  assert.match(app, /m\.openToday\(\{\n\s+nui: nuiOn\(\),/);
  assert.match(app, /play: \(items, index\) => playLive\(items, index\)/);
  // stil: vitrin kuralları gitti, yeni arayüz sınıfları eklendi; sarı dolguda koyu yazı
  assert.doesNotMatch(css, /\.td-list\.td-sc|\.td-pg \.sc-hero/);
  assert.match(css, /\.td-nx \.td-seg \.chip\.on \{ background: var\(--accent\); color: var\(--accent-ink\); \}/);
  assert.match(css, /\.td-pa\.go \{ background: var\(--accent\); border-color: var\(--accent\); color: var\(--accent-ink\); \}/);
  assert.match(css, /html\.kbd \.td-nr:focus \{/);
});

test('knownOther: haber, yarışma, "Program" türü bilinir (film aranmaz); film/dizi/spor ya da türsüz program bilinmez', () => {
  assert.equal(knownOther({ t: 'Show Ana Haber', c: '' }), true);
  assert.equal(knownOther({ t: 'Var Mısın Yok Musun', c: 'Program' }), true);
  assert.equal(knownOther({ t: 'Gelinim Mutfakta', c: 'Yarışma' }), true);
  assert.equal(knownOther({ t: 'Dönüş Yükü', c: '' }), false);
  assert.equal(knownOther({ t: 'Hercai', c: 'Dizi' }), false);
  assert.equal(kindOf({ t: 'TRENDYOL 1.LİG FUTBOL KARŞILAŞMASI', c: '' }), 'spor');
  assert.equal(kindOf({ t: 'Gündem Futbol', c: '' }), 'spor');
});

test('sportsKeys: maçın kanalında maç saatini kapsayan uzun program ve iki takımı da yazan program spor sayılır', () => {
  const T = Date.UTC(2026, 11, 15, 17, 0);
  const P = (s, e, t) => ({ s: T + s * 60e3, e: T + e * 60e3, t, c: '' });
  const entries = [
    { id: 'bein1', p: P(-15, 105, 'Canlı Maç') },
    { id: 'bein1', p: P(-60, -15, 'Maç Önü') },
    { id: 'trt1', p: P(-5, 110, 'Kızılyıldız - Şahtar Donetsk') },
    { id: 'trt1', p: P(0, 110, 'Akşam Haberleri Özel') },
    { id: 'atv', p: P(0, 120, 'Galatasaray - Fenerbahçe') },
  ];
  const ids = (names) => new Set(names.includes('beIN SPORTS 1') ? ['bein1'] : []);
  const keys = sportsKeys(entries, [{ t: T, home: 'Galatasaray', away: 'Fenerbahçe', channels: ['beIN SPORTS 1'] }], ids);
  assert.deepEqual([...keys].sort(), [`atv|${T}`, `bein1|${T - 15 * 60e3}`]);
  assert.equal(sportsKeys(entries, [], ids).size, 0);
});

test('mergeFilmSources: aynı kanal ±10 dk ve benzer ad tek kayıt (rehberin saati/açıklaması); karşılığı yoksa bitiş sonraki programdan', async () => {
  const { mergeFilmSources } = await import('../www/js/today.js');
  const { tokensOf, dice } = await import('../www/js/title-match.js');
  const T = Date.UTC(2026, 11, 15, 18, 0);
  const P = (id, s, e, t, d = '') => ({ id, p: { s: T + s * 60e3, e: T + e * 60e3, t, d, c: '' } });
  const epg = [P('stv', 2, 98, 'Köstebek ve Dostları', 'Rehber açıklaması'), P('stv', 98, 160, 'Ana Haber'), P('trt2', 0, 60, 'Belgesel'), P('trt2', 135, 200, 'Gece Programı')];
  const ext = [P('stv', 0, 120, 'Köstebek & Dostları'), P('trt2', 15, 135, 'Dönüş Yükü'), P('x', 0, 120, 'Başka')];
  const r = mergeFilmSources(ext, epg, (a, b) => dice(tokensOf(a), tokensOf(b)));
  assert.equal(r.dup.size, 1);
  assert.ok(r.dup.has(epg[0]));
  assert.deepEqual([r.ext[0].p.s, r.ext[0].p.e, r.ext[0].p.d], [T + 2 * 60e3, T + 98 * 60e3, 'Rehber açıklaması']);
  assert.equal(r.ext[1].p.e, T + 135 * 60e3, 'bitiş: sonraki program');
  assert.equal(r.ext[2].p.e, T + 120 * 60e3, 'rehberde kanal yok: +2 saat');
});
