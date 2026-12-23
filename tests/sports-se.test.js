import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seDateKey, seUrl, decodeEntities, tokensOf, extractChannels, splitChannels, parseSporEkrani, parseSahadan, parseLiveSoccerTv, loadSchedDay, havuz, SCHED_BASES, imgsOf, seChannelsFor, seInfoFor, seDiagText, seTime, logosOf, splitTitle, seMatches, mergeSe, fixTr, compGroup, findLsMatch, mergeSchedRows, loadSchedDayIkili, hizala } from '../www/js/sports-se.js';

import { collapseDuplicates, sameTeam } from '../www/js/sports-ls.js';

const DAYMS = new Date(2026, 10, 12, 0, 0, 0).getTime();
const href = (id, y, m, d, slug) => `https://www.sporekrani.com/home/match/${id}/${y}/${m}/${d}/${slug}-hangi-kanalda`;

// Sayfa yapısı iki biçimde de denenir: parça parça (span + img alt) ve düz metin
const STRUCT = `<div class="list">
  <a class="row" href="${href(497036, 2026, 11, 11, 'kepez-bld.-balikesirspor-tff-3.-lig')}"><span class="sp">Futbol</span><span class="t">13:00</span><span class="m">Kepez Bld. - Balıkesirspor</span><span class="c">TFF 3. Lig</span><span class="ch"><img src="/x.png" alt="Tivibu Spor 1"><b>Tivibu Spor 1</b></span></a>
  <a class="row" href="${href(497249, 2026, 11, 11, 'c.gauff-l.noskova-wta-indian-wells')}"><span>Tenis</span><span>00:30</span><span>C.Gauff - L.Noskova</span><span>WTA Indian Wells</span><img alt="Bein Sports Max 1"><b>Bein Sports Max 1</b></a>
  <a href="${href(5, 2026, 11, 12, 'gs-fb')}"><span>Futbol</span><span>20:00</span><span>Galatasaray - Fenerbahçe</span><span>Süper Lig</span><img alt="beIN Sports 1"><img alt="beIN Sports Max 2"><b>beIN Sports 1</b><b>beIN Sports Max 2</b></a>
  <a href="${href(6, 2026, 11, 12, 'turkiye-belcika')}"><span>Futbol</span><span>20:00</span><span>Türkiye - Belçika</span><span>UEFA Uluslar Ligi</span><img alt="A Spor"><b>A Spor</b></a>
  <a href="${href(7, 2026, 11, 12, 'san-marino-belarus')}"><span>Futbol</span><span>22:45</span><span>San Marino - Belarus</span><span>UEFA Uluslar Ligi</span><b>Yayın Yok</b><b>Yayın Yok</b></a>
  <a href="/home/team/galatasaray">Galatasaray</a>
</div>`;
const FLAT = [
  `<a href='${href(1, 2026, 11, 12, 'a')}'>Futbol 13:00 Kepez Bld. - Balıkesirspor TFF 3. Lig Tivibu Spor 1 Tivibu Spor 1</a>`,
  `<a href="${href(2, 2026, 11, 12, 'b')}">Futbol 20:45 Leuven - Koge UEFA Kadinlar Şampiyonlar Ligi Disney Plus Disney Plus</a>`,
  `<a href="${href(3, 2026, 11, 12, 'c')}">Futbol 22:45 Arnavutluk - Finlandiya UEFA Uluslar Ligi S Sport Plus S Sport 2 S Sport Plus S Sport 2</a>`,
  `<a href="${href(4, 2026, 11, 12, 'd')}">Basketbol 03:00 Duke - Michigan State NCAA S Sport Plus S Sport 2 S Sport Plus S Sport 2</a>`,
].join('\n');

test('adres ve tarih', () => {
  assert.equal(seDateKey(DAMS()), '2026-11-12');
  assert.equal(seUrl(DAMS()), 'https://www.sporekrani.com/home/day/2026-11-12');
  assert.equal(seUrl(DAMS(), 'http://x.test'), 'http://x.test/home/day/2026-11-12');
  // saat Türkiye saatidir (UTC+3 sabit)
  assert.equal(seTime(2026, 11, 12, 20, 0), Date.UTC(2026, 10, 12, 17, 0));
});
function DAMS() {
  return DAYMS;
}

test('HTML parçaları ve varlıklar', () => {
  assert.equal(decodeEntities('Fenerbah&#231;e &amp; G&#x131;da &quot;x&quot; &nbsp;&unknown; &#0;'), 'Fenerbahçe & Gıda "x"  &unknown; &#0;');
  assert.deepEqual(tokensOf('<span>Futbol</span> <b> 13:00 </b><img src=x alt="Tivibu Spor 1"><i>A &amp; B</i>'), ['Futbol', '13:00', 'Tivibu Spor 1', 'A & B']);
  assert.deepEqual(tokensOf("<img alt='X'>"), ['X']);
  assert.deepEqual(tokensOf(''), []);
});

test('kanal çıkarma: tekrarlı yazım, çiftler, düz metin, tekrarsız marka listesi', () => {
  const ex = (...t) => extractChannels(t);
  assert.deepEqual(ex('A - B', 'Lig', 'Tivibu Spor 1', 'Tivibu Spor 1').channels, ['Tivibu Spor 1']);
  assert.deepEqual(ex('A - B', 'Lig', 'S Sport Plus', 'S Sport 2', 'S Sport Plus', 'S Sport 2').channels, ['S Sport Plus', 'S Sport 2']);
  assert.deepEqual(ex('A - B', 'Lig', 'TRT Spor', 'TRT Spor', 'tabii', 'tabii').channels, ['TRT Spor', 'tabii']);
  assert.deepEqual(ex('A - B Lig S Sport Plus S Sport 2 S Sport Plus S Sport 2').channels, ['S Sport Plus', 'S Sport 2']);
  assert.deepEqual(ex('A - B Lig Bein Sports Max 1 Bein Sports Max 1').channels, ['Bein Sports Max 1']);
  assert.deepEqual(ex('A - B', 'Lig', 'beIN Sports 1', 'TRT Spor').channels, ['beIN Sports 1', 'TRT Spor'], 'tekrarsız ama marka tanınıyor');
  assert.deepEqual(ex('A - B', 'Lig').channels, [], 'kanal yoksa boş');
  assert.deepEqual(ex().channels, []);
  assert.deepEqual(ex('A - B', 'Lig', 'Tivibu Spor 1', 'Tivibu Spor 1').rest, ['A - B', 'Lig']);
  assert.deepEqual(splitChannels('A Spor A Haber S Sport 2 TRT 1 Disney Plus'.split(' ')), ['A Spor', 'A Haber', 'S Sport 2', 'TRT 1', 'Disney Plus']);
});

test('parseSporEkrani: yapılı sayfa — yalnız futbol, saat Türkiye saatiyle, kanallar', () => {
  const { rows, diag } = parseSporEkrani(STRUCT);
  assert.equal(diag.anchors, 5);
  assert.equal(diag.football, 4);
  assert.equal(diag.withChannel, 3);
  assert.deepEqual(rows.map((r) => r.id), ['497036', '5', '6', '7'], 'kanalı olmayan maç da satır olarak gelir');
  assert.equal(rows[0].t, Date.UTC(2026, 10, 11, 10, 0)); // 13:00 TSİ
  assert.equal(rows[0].title, 'Kepez Bld. - Balıkesirspor TFF 3. Lig');
  assert.deepEqual(rows[0].teams, ['Kepez Bld.', 'Balıkesirspor']);
  assert.equal(rows[0].comp, 'TFF 3. Lig');
  assert.deepEqual(rows[0].channels, ['Tivibu Spor 1']);
  assert.deepEqual(rows[0].logos, { 'tivibu spor 1': 'https://www.sporekrani.com/x.png' }, 'logo adresi kanal adına göre, göreli adres tam adrese çevrilir');
  assert.deepEqual(rows[3].channels, [], '"Yayın Yok" kanal sayılmaz');
  assert.equal(rows[3].comp, 'UEFA Uluslar Ligi');
  assert.deepEqual(rows[3].teams, ['San Marino', 'Belarus']);
  assert.deepEqual(rows[1].channels, ['beIN Sports 1', 'beIN Sports Max 2']);
  assert.equal(rows[1].t, Date.UTC(2026, 10, 12, 17, 0));
});

test('parseSporEkrani: düz metin sayfa', () => {
  const { rows, diag } = parseSporEkrani(FLAT);
  assert.equal(diag.anchors, 4);
  assert.deepEqual(rows.map((r) => r.id), ['1', '2', '3']);
  assert.deepEqual(rows[2].channels, ['S Sport Plus', 'S Sport 2']);
  assert.equal(rows[2].title, 'Arnavutluk - Finlandiya UEFA Uluslar Ligi');
  assert.deepEqual(rows[2].teams, ['Arnavutluk', 'Finlandiya']);
  assert.equal(rows[2].comp, 'UEFA Uluslar Ligi', 'tek parça gelen başlıkta yarışma bilinen adlardan ayrılır');
  assert.equal(rows[1].comp, 'UEFA Kadinlar Şampiyonlar Ligi');
  assert.match(diag.sample, /^Futbol/);
});

test('parseSporEkrani: bozuk/boş girdiler hata atmaz, aynı maç tekrarlanmaz', () => {
  for (const j of [null, undefined, 5, '', '<html></html>', '<a href="/home/match/1/2026/11/12/x"></a>', '<a href="/home/match/1/2026/11/12/x">Futbol bozuk</a>', '<a href="/home/match/1/2026/11/12/x">Futbol 25:99 A - B Lig Tivibu Spor 1 Tivibu Spor 1</a>']) assert.deepEqual(parseSporEkrani(j).rows, []);
  const dup = `<a href="/home/match/1/2026/11/12/x">Futbol 13:00 A - B Lig Tivibu Spor 1 Tivibu Spor 1</a><a href="/home/match/1/2026/11/12/x">Futbol 13:00 A - B Lig Tivibu Spor 1 Tivibu Spor 1</a>`;
  assert.equal(parseSporEkrani(dup).rows.length, 1);
});

test('loadSchedDay: birincil kaynak, ağ hatası ve tanınmayan sayfa', async () => {
  const urls = [];
  const net = { text: async (u, o) => (urls.push([u, o]), STRUCT) };
  const r = await loadSchedDay({ net, dayMs: DAYMS, nowMs: DAYMS });
  assert.equal(urls.length, 1, 'ilk kaynak satır verince diğerlerine gidilmez');
  assert.equal(urls[0][0], 'https://www.sporekrani.com/home/day/2026-11-12');
  assert.deepEqual(urls[0][1], { fast: true, nazik: true, chunk: 24576 }); // ağır sayfa TV'de nazik okunur
  assert.equal(r.rows.length, 4);
  assert.equal(r.via, 'se');
  // hiçbir kaynak alınamazsa hata: nedenler kaynak adıyla
  const all = (f) => ({ net: { text: f }, dayMs: DAYMS, nowMs: DAYMS, timeoutMs: 50 });
  await assert.rejects(loadSchedDay(all(async () => Promise.reject(new Error('HTTP 403')))), (e) => /alınamadı/.test(e.message) && /Spor Ekranı: HTTP 403/.test(e.detail) && /Maç Rehberi: HTTP 403/.test(e.detail) && /Sahadan: HTTP 403/.test(e.detail) && /LiveSoccerTV: HTTP 403/.test(e.detail));
  await assert.rejects(loadSchedDay(all(async () => '<html>Just a moment...</html>')), (e) => /bayt, maç bağlantısı yok/.test(e.detail));
  await assert.rejects(loadSchedDay(all(() => new Promise(() => {}))), (e) => /zamanında/.test(e.detail));
  // maç bağlantıları var ama futbol yok: hata değil (satır yok), teşhis var
  const tenis = '<a href="/home/match/9/2026/11/12/t">Tenis 10:00 A - B WTA Bein Sports Max 1 Bein Sports Max 1</a>';
  const nf = await loadSchedDay({ net: { text: async () => tenis }, dayMs: DAYMS, nowMs: DAYMS });
  assert.equal(nf.rows.length, 0);
  assert.equal(nf.via, 'se');
  assert.match(nf.note, /Spor Ekranı: 1 bağlantı, 0 futbol/);
});

test('loadSchedDay: yedek kaynaklar sırayla denenir (Sahadan yalnız bugün için)', async () => {
  const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
  const TODAY = new Date(2026, 10, 11, 0, 0, 0).getTime();
  const calls = [];
  const mk = (ok) => ({ text: async (u) => { calls.push(u); const k = ok.find(([re]) => re.test(u)); if (!k) throw new Error('HTTP 503'); return k[1]; } });
  // Spor Ekranı çökük → Maç Rehberi
  let r = await loadSchedDay({ net: mk([[/macrehberi/, fx('mr-rows.html')]]), dayMs: new Date(2026, 10, 13).getTime(), nowMs: TODAY });
  assert.equal(r.via, 'mr');
  assert.equal(calls[0], 'https://www.sporekrani.com/home/day/2026-11-13');
  assert.equal(calls[1], 'https://www.macrehberi.com/gun/2026-11-13');
  assert.ok(r.rows.length >= 5);
  assert.match(r.note, /Spor Ekranı: HTTP 503/);
  // ikisi de çökük, ileri gün: Sahadan atlanır (yalnız bugünü gösterir) → LiveSoccerTV
  calls.length = 0;
  r = await loadSchedDay({ net: mk([[/livesoccertv/, fx('lst-rows.html')]]), dayMs: new Date(2026, 10, 13).getTime(), nowMs: TODAY });
  assert.equal(r.via, 'lst');
  assert.ok(!calls.some((u) => /sahadan/.test(u)), 'ileri gün için Sahadan istenmez');
  assert.equal(calls.at(-1), 'https://www.livesoccertv.com/tr/schedules/2026-11-13/');
  // bugün: Sahadan LiveSoccerTV'den önce
  calls.length = 0;
  r = await loadSchedDay({ net: mk([[/sahadan/, fx('sd-rows.html')], [/livesoccertv/, fx('lst-rows.html')]]), dayMs: TODAY, nowMs: TODAY });
  assert.equal(r.via, 'sd');
  assert.ok(!calls.some((u) => /livesoccertv/.test(u)));
  // ilk kaynak tanınan ama boş sayfa verirse yedeğe geçilir; yedek de boşsa boş sonuç (hata değil)
  const tenis = '<a href="/home/match/9/2026/11/13/t">Tenis 10:00 A - B WTA Bein Sports Max 1 Bein Sports Max 1</a>';
  r = await loadSchedDay({ net: mk([[/sporekrani/, tenis], [/macrehberi/, fx('mr-rows.html')]]), dayMs: new Date(2026, 10, 13).getTime(), nowMs: TODAY });
  assert.equal(r.via, 'mr');
  r = await loadSchedDay({ net: mk([[/sporekrani/, tenis]]), dayMs: new Date(2026, 10, 13).getTime(), nowMs: TODAY });
  assert.deepEqual(r.rows, []);
});

test('loadSchedDay: yavaş kaynak beklenmez (hedge), kötü kaynak sona alınır (hafıza)', async () => {
  const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
  const DAY = new Date(2026, 10, 13).getTime();
  const TODAY = new Date(2026, 10, 11).getTime();
  const calls = [];
  // Spor Ekranı yanıt vermiyor: 20 sn beklemek yerine hedgeMs sonra Maç Rehberi paralel başlar ve onun sonucu kullanılır
  const net = { text: (u) => { calls.push(u); return /macrehberi/.test(u) ? Promise.resolve(fx('mr-rows.html')) : new Promise(() => {}); } };
  const t0 = Date.now();
  const r = await loadSchedDay({ net, dayMs: DAY, nowMs: TODAY, timeoutMs: 5000, hedgeMs: 30 });
  assert.equal(r.via, 'mr');
  assert.ok(Date.now() - t0 < 1500, 'zaman aşımı beklenmedi');
  assert.deepEqual(calls.map((u) => new URL(u).hostname), ['www.sporekrani.com', 'www.macrehberi.com']);
  // hafıza: hata veren kaynak sonraki günde sona alınır; çalışan kaynak ilk istenir
  const hafiza = {};
  calls.length = 0;
  const net2 = { text: async (u) => { calls.push(u); if (/sporekrani/.test(u)) throw new Error('HTTP 503'); return fx('mr-rows.html'); } };
  await loadSchedDay({ net: net2, dayMs: DAY, nowMs: TODAY, hafiza });
  assert.ok(hafiza.se, 'çöken kaynak not edilir');
  calls.length = 0;
  const r2 = await loadSchedDay({ net: net2, dayMs: DAY, nowMs: TODAY, hafiza });
  assert.equal(r2.via, 'mr');
  assert.equal(calls.length, 1, 'ikinci günde çöken kaynağa boşuna gidilmez');
  assert.match(calls[0], /macrehberi/);
  // bütün kaynaklar hata verirse yine hepsi denenir (sona alınmış olsa da) ve hata nedenleri kaynak adıyla gelir
  await assert.rejects(loadSchedDay({ net: { text: async () => { throw new Error('HTTP 403'); } }, dayMs: DAY, nowMs: TODAY, hafiza }), (e) => /Spor Ekranı: HTTP 403/.test(e.detail) && /Maç Rehberi: HTTP 403/.test(e.detail));
});

test('havuz: en çok es iş eşzamanlı, hata diğerlerini durdurmaz', async () => {
  let aktif = 0;
  let en = 0;
  const bitti = [];
  await havuz([1, 2, 3, 4, 5, 6], 3, async (x) => {
    aktif++;
    en = Math.max(en, aktif);
    await new Promise((c) => setTimeout(c, 5));
    aktif--;
    if (x === 2) throw new Error('x');
    bitti.push(x);
  });
  assert.equal(en, 3);
  assert.deepEqual(bitti.sort(), [1, 3, 4, 5, 6]);
  await havuz([], 3, async () => assert.fail('boş liste'));
});

test('Amed SFK (ESPN) = Amedspor (yayın akışı) = Amed (TheSportsDB): yayın satırı ayrı maç olmaz, kanal ESPN maçına yazılır', () => {
  const T = Date.parse('2026-12-05T16:00:00+03:00');
  const espn = { id: 'e1', t: T, src: undefined, state: 'post', lg: 'tur.1', home: { name: 'Amed SFK', label: 'Amed SFK', score: 1 }, away: { name: 'Alanyaspor', label: 'Alanyaspor', score: 1 } };
  const row = { id: 9, t: T, title: 'Amedspor - Alanyaspor Trendyol Süper Lig', teams: ['Amedspor', 'Alanyaspor'], comp: 'Trendyol Süper Lig', channels: ['beIN Sports 1'], logos: {} };
  const out = mergeSe([espn], [row]);
  assert.equal(out.length, 1, 'aynı maç ikinci kez eklenmez (skorsuz kopya "16:00" görünüyordu)');
  assert.equal(out[0].id, 'e1');
  assert.deepEqual(seInfoFor(espn, [row]).channels, ['beIN Sports 1']);
  for (const ad of ['Amed SK', 'Amed', 'Amedspor']) assert.equal(mergeSe([{ ...espn, home: { name: ad, label: ad, score: 1 } }], [row]).length, 1, ad);
});

// ---- gerçek sayfalardan alınmış satırlar (tests/fixtures) ----
const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const hhmm = (t) => new Date(t + 3 * 3600e3).toISOString().slice(11, 16); // Türkiye saati

test('gerçek Spor Ekranı satırları: futbol, yarışma, kanallar (görsellerden), “Yayın Yok”', () => {
  const { rows, diag } = parseSporEkrani(fx('se-rows.html'), 'https://www.sporekrani.com');
  assert.equal(diag.anchors, 7);
  assert.deepEqual(rows.map((r) => r.teams.join(' - ')), ['Türkiye - Çekya', 'Moldova - Kazakistan', 'Andorra - Cebelitarık', 'Slovenya - İsviçre', 'Sırbistan - Almanya']);
  const tr = rows[0];
  assert.equal(tr.comp, 'UEFA U21 Avrupa Şampiyonasi Elemeleri');
  assert.deepEqual(tr.channels, ['Tivibu Spor']);
  assert.equal(hhmm(tr.t), '19:00');
  assert.match(tr.logos['tivibu spor'], /^https:\/\/img\.sporekrani\.com\/.*channels\//);
  assert.deepEqual(rows[1].channels, [], '“Yayın Yok” kanal sayılmaz');
  assert.deepEqual(rows[3].channels, ['A Para']);
  assert.ok(rows.every((r) => !/Futbol|\d{2}:\d{2}/.test(r.comp)));
});

test('gerçek Maç Rehberi satırları: aynı veri, saat sporun önünde, simge yazısı karışmaz', () => {
  const { rows } = parseSporEkrani(fx('mr-rows.html'), 'https://www.macrehberi.com');
  assert.deepEqual(rows.map((r) => r.teams.join(' - ')), ['Türkiye - Çekya', 'Moldova - Kazakistan', 'Andorra - Cebelitarık', 'Slovenya - İsviçre', 'Sırbistan - Almanya']);
  assert.equal(rows[0].comp, 'UEFA U21 Avrupa Şampiyonasi Elemeleri', 'chevron_right gibi simge adı yarışmaya karışmaz');
  assert.deepEqual(rows[0].channels, ['Tivibu Spor']);
  assert.equal(hhmm(rows[0].t), '19:00');
  assert.deepEqual(rows[1].channels, []);
  assert.equal(rows[0].id, '496986');
});

test('gerçek Sahadan satırları: yalnız bugün, yarışma yok, kanallar metinden', () => {
  const html = fx('sd-rows.html');
  const day = new Date(2026, 10, 11).getTime();
  const { rows } = parseSahadan(html, 'https://www.sahadan.com', day);
  assert.ok(rows.length >= 4);
  assert.equal(rows[0].teams.join(' - '), 'Eskişehir Anadolu SF - Eskişehirspor');
  assert.deepEqual(rows[0].channels, ['Tivibu Spor']);
  assert.equal(hhmm(rows[0].t), '10:00');
  assert.equal(rows[0].comp, '');
  // sayfa başka günü gösteriyorsa (istenen gün bugün değil) satır alınmaz
  assert.deepEqual(parseSahadan(html, 'https://www.sahadan.com', new Date(2026, 10, 13).getTime()).rows, []);
});

test('gerçek LiveSoccerTV satırları: UTC kickoff, yarışma başlığı, Türkçe takım adı, kanallar', () => {
  const { rows } = parseLiveSoccerTv(fx('lst-rows.html'));
  assert.ok(rows.length >= 4);
  const md = rows[0];
  assert.equal(md.teams.join(' - '), 'Moldovya - Kazakistan');
  assert.equal(md.comp, 'UEFA Uluslar Ligi', 'kıta adı (Avrupa - …) yarışmadan ayrılır');
  assert.equal(md.t, 1794589200000, 'saat tarayıcının dilimine değil UTC milisaniyesine bağlı');
  assert.ok(md.channels.includes('fuboTV'));
  const none = rows.find((r) => /Czechia U18/.test(r.teams[0]));
  assert.deepEqual(none.channels, []);
});

test('imgsOf: srcset (boyutlu) önce, sonra data-src, sonra src', () => {
  const html = '<img src="/a.png" srcset="/a-256.png 1x" alt="A"><img data-src="/b-30.png" src="/b-prev.png" alt="B"><img src="/c.png" alt="C"><img src="data:x" alt="D">';
  assert.deepEqual(imgsOf(html, 'https://x.test').map((i) => [i.alt, i.url]), [['A', 'https://x.test/a-256.png'], ['B', 'https://x.test/b-30.png'], ['C', 'https://x.test/c.png']]);
});

const M = (home, away, t) => ({ home: { name: home }, away: { name: away }, t });

test('seChannelsFor: Türkçe satır başlığıyla ESPN/LiveScore takım adları eşleşir', () => {
  const { rows } = parseSporEkrani(STRUCT);
  const gs = Date.UTC(2026, 10, 12, 17, 0);
  assert.deepEqual(seChannelsFor(M('Galatasaray', 'Fenerbahçe', gs), rows), ['beIN Sports 1', 'beIN Sports Max 2']);
  assert.deepEqual(seChannelsFor(M('Galatasaray', 'Fenerbahce', gs + 20 * 60000), rows), ['beIN Sports 1', 'beIN Sports Max 2'], 'LiveScore yazımı, 20 dk fark');
  assert.deepEqual(seChannelsFor(M('Turkey', 'Belgium', gs), rows), ['A Spor'], 'milli takım İngilizce adıyla; satırda Türkçe');
  assert.deepEqual(seChannelsFor(M('Galatasaray', 'Fenerbahçe', gs + 2 * 3600e3), rows), [], 'saat uzaksa eşleşmez');
  assert.deepEqual(seChannelsFor(M('Galatasaray', 'Beşiktaş', gs), rows), [], 'iki takım da geçmeli');
  assert.deepEqual(seChannelsFor(M('Kepez Bld.', 'Balıkesirspor', Date.UTC(2026, 10, 11, 10, 0)), rows), ['Tivibu Spor 1']);
  assert.deepEqual(seChannelsFor(M('A', 'B', gs), null), []);
});

test('seChannelsFor: kadın/genç maçı erkek maçıyla karışmaz', () => {
  const rows = [
    { id: '1', t: 1000, title: 'Arsenal Kadın - Chelsea Kadın UEFA Kadınlar Şampiyonlar Ligi', channels: ['Disney Plus'] },
    { id: '2', t: 1000, title: 'Arsenal - Chelsea Premier Lig', channels: ['beIN Sports 1'] },
    { id: '3', t: 1000, title: 'Türkiye U21 - Belçika U21 Hazırlık', channels: ['TRT Spor'] },
  ];
  assert.deepEqual(seChannelsFor(M('Arsenal', 'Chelsea', 1000), rows), ['beIN Sports 1']);
  assert.deepEqual(seChannelsFor(M('Arsenal W', 'Chelsea W', 1000), rows), ['Disney Plus']);
  assert.deepEqual(seChannelsFor(M('Turkey', 'Belgium', 1000), rows), []);
  assert.deepEqual(seChannelsFor(M('Turkiye U21', 'Belcika U21', 1000), rows), ['TRT Spor']);
});

test('seInfoFor: kanallar ve logolar birlikte gelir; "Yayın Yok" satırı kanal vermez', () => {
  const t0 = Date.UTC(2026, 10, 12, 17, 0);
  const rows = [
    { id: '1', t: t0, title: 'Galatasaray - Fenerbahçe Süper Lig', teams: ['Galatasaray', 'Fenerbahçe'], comp: 'Süper Lig', channels: ['beIN Sports 1'], logos: { 'bein sports 1': 'https://x/b.png' } },
    { id: '2', t: t0, title: 'Beşiktaş - Trabzonspor Süper Lig', teams: ['Beşiktaş', 'Trabzonspor'], comp: 'Süper Lig', channels: [], logos: {} },
  ];
  assert.deepEqual(seInfoFor(M('Galatasaray', 'Fenerbahce', t0), rows), { channels: ['beIN Sports 1'], logos: { 'bein sports 1': 'https://x/b.png' } });
  assert.deepEqual(seInfoFor(M('Beşiktaş', 'Trabzonspor', t0), rows).channels, []);
  assert.deepEqual(seInfoFor(M('A', 'B', t0), null), { channels: [], logos: {} });
});

test('splitTitle: parçalı ve tek parça başlık', () => {
  assert.deepEqual(splitTitle(['Türkiye - Belçika', 'UEFA Uluslar Ligi']), { teams: ['Türkiye', 'Belçika'], comp: 'UEFA Uluslar Ligi' });
  assert.deepEqual(splitTitle(['Türkiye - Belçika UEFA Uluslar Ligi']), { teams: ['Türkiye', 'Belçika'], comp: 'UEFA Uluslar Ligi' });
  assert.deepEqual(splitTitle(['Navalcarnero - Real Betis İspanya Kral Kupasi Copa Del Rey']), { teams: ['Navalcarnero', 'Real Betis'], comp: 'İspanya Kral Kupasi Copa Del Rey' });
  assert.deepEqual(splitTitle(['Litvanya - Surinam Hazirlik Maçi']), { teams: ['Litvanya', 'Surinam'], comp: 'Hazirlik Maçi' });
  assert.deepEqual(splitTitle(['Bilinmeyen A - Bilinmeyen B']), { teams: ['Bilinmeyen A', 'Bilinmeyen B'], comp: '' }, 'tanınmayan yarışma uydurulmaz');
  assert.deepEqual(splitTitle(['Milli Takım Antrenman']), { teams: null, comp: '' });
  assert.deepEqual(splitTitle([]), { teams: null, comp: '' });
});

test('logosOf: alt metni kanal adı; data-src öncelikli; geçersiz ve data: adresler atlanır', () => {
  const html = '<img alt="ATV" src="/c/atv.png"><img alt="A Spor" data-src="https://cdn.x/a.png" src="data:image/gif;base64,AAA"><img alt="X" src="javascript:alert(1)"><img src="/n.png"><img alt="Y" src="data:image/png;base64,AAA">';
  assert.deepEqual(logosOf(html, 'https://www.sporekrani.com'), { atv: 'https://www.sporekrani.com/c/atv.png', 'a spor': 'https://cdn.x/a.png' });
  assert.deepEqual(logosOf('', 'https://x'), {});
});

test('seMatches / mergeSe: takvimde karşılığı olmayan satırlar maç olur, olanlar çoğaltılmaz', () => {
  const t0 = Date.UTC(2026, 10, 12, 17, 0);
  const rows = [
    { id: '1', t: t0, title: 'Türkiye - Belçika UEFA Uluslar Ligi', teams: ['Türkiye', 'Belçika'], comp: 'UEFA Uluslar Ligi', channels: ['ATV'], logos: { atv: 'https://x/a.png' } },
    { id: '2', t: t0, title: 'Ermenistan - Güney Kıbrıs UEFA Uluslar Ligi', teams: ['Ermenistan', 'Güney Kıbrıs'], comp: 'UEFA Uluslar Ligi', channels: [], logos: {} },
    { id: '3', t: t0 + 3600e3, title: 'Litvanya - Surinam Hazirlik Maçi', teams: ['Litvanya', 'Surinam'], comp: 'Hazirlik Maçi', channels: ['S Sport Plus'], logos: {} },
    { id: '4', t: t0, title: 'Milli Takım Antrenman', teams: null, comp: '', channels: ['TRT Spor'], logos: {} },
  ];
  const espn = [{ id: 'uefa.nations:9', lg: 'uefa.nations', t: t0, state: 'pre', home: { name: 'Turkey' }, away: { name: 'Belgium' } }];
  const all = mergeSe(espn, rows);
  assert.deepEqual(all.map((m) => m.id), ['se:2', 'uefa.nations:9', 'se:3'], 'Türkiye–Belçika ESPN maçıyla aynı: eklenmez; takımsız satır maç olmaz');
  const se2 = all.find((m) => m.id === 'se:2');
  assert.equal(se2.src, 'se');
  assert.equal(se2.lgName, 'UEFA Uluslar Ligi');
  assert.equal(se2.grp, 'int');
  assert.deepEqual([se2.home.label, se2.away.label], ['Ermenistan', 'Güney Kıbrıs']);
  assert.deepEqual(se2.channels, []);
  const se3 = all.find((m) => m.id === 'se:3');
  assert.equal(se3.lgName, 'Hazırlık Maçı', 'yazım düzeltilir');
  assert.deepEqual(se3.channels, ['S Sport Plus']);
  assert.equal(mergeSe(espn, [rows[0]]), espn, 'eklenecek yoksa aynı liste');
  assert.deepEqual(mergeSe([], null), []);
  assert.equal(seMatches(rows).length, 3);
});

test('fixTr / compGroup', () => {
  assert.equal(fixTr('Hazirlik Maçi'), 'Hazırlık Maçı');
  assert.equal(fixTr('UEFA Kadinlar Sampiyonlar Ligi'), 'UEFA Kadınlar Şampiyonlar Ligi');
  assert.equal(fixTr('Ispanya Kral Kupasi'), 'İspanya Kral Kupası');
  assert.equal(compGroup('TFF 1. Lig'), 'tr');
  assert.equal(compGroup('Süper Lig'), 'tr');
  assert.equal(compGroup('UEFA Uluslar Ligi'), 'int');
  assert.equal(compGroup('Hazırlık Maçı'), 'int');
  assert.equal(compGroup('UEFA Kadınlar Şampiyonlar Ligi'), 'eu');
  assert.equal(compGroup('Bundesliga'), 'eu');
  assert.equal(compGroup('Brezilya Serie A'), 'oth');
  assert.equal(compGroup(''), 'oth');
});

test('mergeSe / seInfoFor: aynı saatte tek takım eşleşirse (kısaltılmış ad) satır aynı maçtır; skorlu maç çoğaltılmaz, kanalı yine gelir', () => {
  const t0 = Date.UTC(2026, 10, 11, 10, 0);
  const rows = [
    { id: '9', t: t0, title: 'Kepez Bld. - Balıkesirspor TFF 3. Lig', teams: ['Kepez Bld.', 'Balıkesirspor'], comp: 'TFF 3. Lig', channels: ['Tivibu Spor 1'], logos: {} },
    { id: '10', t: t0 + 3 * 3600e3, title: 'Kepez Bld. - Balıkesirspor TFF 3. Lig', teams: ['Kepez Bld.', 'Balıkesirspor'], comp: 'TFF 3. Lig', channels: [], logos: {} },
  ];
  const ls = [{ id: 'ls:1', lg: 'tr:3', t: t0, state: 'post', text: 'MS', home: { name: 'Kepez Belediyespor', score: 2 }, away: { name: 'Balıkesirspor', score: 1 } }];
  const all = mergeSe(ls, [rows[0]]);
  assert.equal(all, ls, 'satır skorlu maçla aynı: eklenmez');
  assert.deepEqual(seInfoFor(ls[0], rows).channels, ['Tivibu Spor 1'], 'kanal, skorlu maçın üzerinde görünür (3 saat sonraki satır sayılmaz)');
  assert.equal(mergeSe(ls, [rows[1]]).length, 2, 'başka saatteki satır aynı maç değildir');
  // kadın maçı kapsam dışıdır: erkek maçıyla birleşmez, listeye de eklenmez
  const w = [{ id: '11', t: t0, title: 'Balıkesirspor Kadın - Ankara FK Kadın', teams: ['Balıkesirspor Kadın', 'Ankara FK Kadın'], comp: 'Kadınlar Ligi', channels: [], logos: {} }];
  assert.equal(mergeSe(ls, w).length, 1, 'kadın satırı listeye girmez, erkek maçı değişmez');
});

test('seMatches: kadın maçları kapsam dışıdır (yarışma adı ya da takım adı)', () => {
  const rows = [
    { id: 'a', comp: 'Süper Lig', teams: ['Galatasaray', 'Fenerbahce'], t: 1 },
    { id: 'b', comp: 'Kadınlar Süper Ligi', teams: ['Galatasaray', 'Fenerbahce'], t: 2 },
    { id: 'c', comp: 'Premier Lig', teams: ['Arsenal W', 'Chelsea W'], t: 3 },
    { id: 'd', comp: "Women's Champions League", teams: ['Lyon', 'Barcelona'], t: 4 },
  ];
  assert.deepEqual(seMatches(rows).map((m) => m.id), ['se:a']);
});

test('mergeSe / seInfoFor: aynı saatte "Menemen FK" ↔ "Menemenspor" (sözcük başı) aynı maçtır; LiveScore maçı çoğaltılmaz, kanalı gelir', () => {
  const t0 = Date.UTC(2026, 10, 18, 10, 0);
  const rows = [{ id: '21', t: t0, title: 'Elazığspor - Menemenspor TFF 2. Lig', teams: ['Elazığspor', 'Menemenspor'], comp: 'TFF 2. Lig', channels: ['Tivibu Spor 1'], logos: {} }];
  const ls = [{ id: 'ls:s1:1831291', lg: 'ls:turkiye-2nd-lig-white-group', t: t0, state: 'post', text: 'MS', home: { name: 'Elazigspor', score: 1 }, away: { name: 'Menemen FK', score: 1 } }];
  assert.equal(mergeSe(ls, rows), ls, 'satır LiveScore maçıyla aynı: ikinci kez eklenmez');
  assert.deepEqual(seInfoFor(ls[0], rows).channels, ['Tivibu Spor 1']);
  // başka bir takımla paylaşılan kısa sözcük eşleştirmez
  const other = [{ id: '22', t: t0, title: 'Elazığspor - Menemenspor TFF 2. Lig', teams: ['Elazığspor', 'Menemenspor'], comp: 'TFF 2. Lig', channels: [], logos: {} }];
  const ls2 = [{ id: 'ls:x', lg: 'x', t: t0, state: 'pre', text: '', home: { name: 'Elazigspor', score: null }, away: { name: 'Mus Spor', score: null } }];
  assert.equal(mergeSe(ls2, other).length, 2, 'aynı saatte rakip farklıysa satır ayrı maçtır');
});

test('ESPN "AEK Athens" ↔ yayın akışında "AEK" / "AEK Atina": aynı takım; satır çoğaltılmaz, kanalı (TRT 1) ESPN maçına gelir', () => {
  const t0 = Date.UTC(2026, 11, 8, 20, 0);
  const side = (name) => ({ name, label: name, logo: 'x', score: null });
  const espn = [{ id: 'espn:1', lg: 'uefa.champions', lgName: 'Şampiyonlar Ligi', t: t0, state: 'pre', text: '', home: side('AEK Athens'), away: side('Galatasaray') }];
  for (const baslik of ['AEK - Galatasaray', 'AEK Atina - Galatasaray', 'AEK Athens - Galatasaray']) {
    const rows = [{ id: 'r1', t: t0, title: baslik, teams: baslik.split(' - '), comp: 'UEFA Şampiyonlar Ligi', channels: ['TRT 1'], logos: {} }];
    assert.equal(mergeSe(espn, rows), espn, baslik + ': satır ESPN maçıyla aynı, ikinci maç olarak eklenmez');
    assert.deepEqual(seInfoFor(espn[0], rows).channels, ['TRT 1'], baslik + ': kanal ESPN maçına gelir');
  }
});

test('findLsMatch: yayın sitesi maçının LiveScore karşılığı (saat ±35 dk, iki takım, sözcük başı), en yakın saatli seçilir', () => {
  const t0 = Date.UTC(2026, 10, 18, 10, 0);
  const se = seMatches([{ id: '21', t: t0, title: 'Elazığspor - Menemenspor TFF 2. Lig', teams: ['Elazığspor', 'Menemenspor'], comp: 'TFF 2. Lig', channels: [], logos: {} }])[0];
  const mk = (id, t, h, a) => ({ id, t, home: { name: h }, away: { name: a } });
  const ls = [mk('a', t0, 'Adana Demirspor', 'Kastamonuspor 1966'), mk('b', t0 + 10 * 60000, 'Elazigspor', 'Menemen FK'), mk('c', t0 + 5 * 3600e3, 'Elazigspor', 'Menemen FK')];
  assert.equal(findLsMatch(se, ls).id, 'b');
  assert.equal(findLsMatch(se, [ls[0], ls[2]]), null, 'saat çok uzaksa eşleşmez');
  assert.equal(findLsMatch(se, []), null);
  assert.equal(findLsMatch(null, ls), null);
});

test('parseSporEkraniDilimli: eşzamanlı ayrıştırmayla aynı satırları verir ve arada ara() bekler', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('./fixtures/se-rows.html', import.meta.url), 'utf8');
  const { parseSporEkrani, parseSporEkraniDilimli } = await import('../www/js/sports-se.js');
  let ara = 0;
  const a = await parseSporEkraniDilimli(html, undefined, async () => { ara++; }, 0);
  const b = parseSporEkrani(html);
  assert.deepEqual(a.rows, b.rows);
  assert.ok(ara > 0, 'dilim sonunda ara() çağrıldı');
});

test('mergeSchedRows: aynı maç birleşir (kanallar birleşimi, iki kaynak aynı kanalı söylüyorsa onay 2); yalnız ikinci kaynakta olan maç eklenir', () => {
  const T = Date.UTC(2026, 11, 15, 17, 0);
  const a = [{ id: '1', t: T, teams: ['Galatasaray', 'Fenerbahçe'], title: 'Galatasaray - Fenerbahçe Süper Lig', channels: ['beIN SPORTS 1'], logos: {} }];
  const b = [
    { id: 'x', t: T + 10 * 60000, teams: ['Galatasaray A.Ş.', 'Fenerbahce'], title: 'Galatasaray A.Ş. - Fenerbahce', channels: ['beIN Sports 1', 'beIN SPORTS 4K'], logos: {} },
    { id: 'y', t: T + 3 * 3600e3, teams: ['Kopenhag', 'Brugge'], title: 'Kopenhag - Brugge', channels: ['TRT Spor'], logos: {} },
  ];
  const r = mergeSchedRows(a, b, 'mr');
  assert.equal(r.length, 2);
  assert.deepEqual(r[0].channels, ['beIN SPORTS 1', 'beIN SPORTS 4K']);
  assert.equal(r[0].onay, 2, 'iki kaynak aynı kanalı söyledi');
  assert.equal(r[1].id, 'mr:y', 'ikinci kaynağın maçı kendi kimliğiyle eklenir');
  assert.deepEqual(r[1].channels, ['TRT Spor']);
});

test('loadSchedDayIkili: ilk çalışan kaynak + ilkini dışarıda bırakan ikinci kaynak birleşir; ikinci yoksa ilki döner', async () => {
  const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
  const TODAY = new Date(2026, 10, 11, 0, 0, 0).getTime();
  const D = new Date(2026, 10, 13).getTime();
  const calls = [];
  const mk = (ok) => ({ text: async (u) => { calls.push(u); const k = ok.find(([re]) => re.test(u)); if (!k) throw new Error('HTTP 503'); return k[1]; } });
  const r = await loadSchedDayIkili({ net: mk([[/macrehberi/, fx('mr-rows.html')], [/livesoccertv/, fx('lst-rows.html')]]), dayMs: D, nowMs: TODAY, hedgeMs: 1 });
  assert.equal(r.via, 'mr+lst');
  const tek = await loadSchedDay({ net: mk([[/macrehberi/, fx('mr-rows.html')]]), dayMs: D, nowMs: TODAY });
  assert.ok(r.rows.length >= tek.rows.length, 'ikinci kaynağın maçları eklenir');
  const yalniz = await loadSchedDayIkili({ net: mk([[/macrehberi/, fx('mr-rows.html')]]), dayMs: D, nowMs: TODAY, hedgeMs: 1 });
  assert.equal(yalniz.via, 'mr', 'ikinci kaynak yoksa ilki');
  const app = readFileSync(new URL('../www/js/sports-ui.js', import.meta.url), 'utf8');
  assert.match(app, /const r = await \(yakin \? loadSchedDayIkili : loadSchedDay\)\(/, 'bugün ve yarın iki kaynak');
  assert.match(app, /const events = yakin \? await loadTvDay\(/, 'TheSportsDB tamamlayıcı');
  assert.match(app, /for \(const c of \[\.\.\.\(m\.channels \|\| \[\]\), \.\.\.\(v\.events && v\.events\.length \? tvChannelsFor\(m, v\.events\) : \[\]\)\]\)/, 'birleşen maçın taşıdığı kanal da sayılır');
  assert.match(app, /p\.s >= m\.t - 30 \* 60e3 && p\.s <= m\.t \+ 15 \* 60e3 && p\.e > m\.t && p\.e - p\.s >= 60 \* 60e3/, 'kanal + saat eşleşmesi');
});

// ---- 23 Aralık 2026'da görülen hatalar: aynı maç iki kez (17:30 / 20:30), kadın maçları, kanalı ve logosu olmayan satırlar ----
const SD_SATIR = (ad, uuid, saat, kanal) => `<a href="/mac/${ad}/${uuid}" title="${ad}"><img alt="1" src="https://www.mackolik.com/ad-img/icons/sports/1.png"><div>${saat}</div><p>${ad.split('-vs-').map((x) => x.replace(/_/g, ' ')).join(' - ')}</p><span>${kanal}</span><span>${kanal}</span></a>`;
const SD_VERI = (list) => {
  const a = [];
  const ekle = (v) => a.push(v) - 1;
  for (const [t, uuid] of list) {
    const i = ekle(null);
    a[i] = { date_time_utc: ekle(t), match: ekle(null), channels: ekle([]) };
    a[a[i].match] = { uuid: ekle(uuid) };
  }
  return `<script type="application/json" data-nuxt-data="nuxt-app" data-ssr="true" id="__NUXT_DATA__">${JSON.stringify(a)}</script>`;
};
const G23 = new Date(2026, 11, 23).getTime();
const TSI = (h, m = 0) => Date.UTC(2026, 11, 23, h - 3, m);

test('Sahadan: sayfadaki saat UTC yazılır, kesin zaman veri bölümünden okunur; bölüm yoksa yazı kullanılır', () => {
  const html = `<h1>23 Aralık 2026</h1>${SD_SATIR('galatasaray-vs-mus', 'c1h443b7mbif6nm07td2z4sus', '17:30', 'ATV')}`;
  assert.equal(parseSahadan(html + SD_VERI([['2026-12-23 17:30:00', 'c1h443b7mbif6nm07td2z4sus']]), undefined, G23).rows[0].t, TSI(20, 30));
  assert.equal(parseSahadan(html, undefined, G23).rows[0].t, TSI(17, 30));
  assert.equal(parseSahadan(html + '<script id="__NUXT_DATA__">bozuk</script>', undefined, G23).rows.length, 1, 'bozuk veri bölümü sayfayı okutmaz hale getirmez');
});

const satir = (id, t, ev, dep, channels, comp = '') => ({ id, t, title: `${ev} - ${dep} ${comp}`.trim(), teams: [ev, dep], comp, channels, logos: {} });
const lsMac = (src, t, ev, dep, ek = {}) => ({ id: `${src}:${ev}`, src, grp: 'tr', lg: 'x', lgName: 'Türkiye · Türkiye Kupası', t, state: 'pre', text: '', off: false, home: { name: ev, label: ev, logo: '', score: null }, away: { name: dep, label: dep, logo: '', score: null }, ...ek });

test('hizala: saatleri topluca kaymış yayın akışı öteki kaynağa göre düzeltilir; tek maçın farkı günü kaydırmaz', () => {
  const dogru = [satir('1', TSI(13), 'Bandırmaspor', 'Gençlerbirliği', ['A Spor'], 'Ziraat Türkiye Kupası'), satir('2', TSI(15), 'Sivasspor', 'Samsunspor', ['A Spor'], 'Ziraat Türkiye Kupası'), satir('3', TSI(20, 30), 'Galatasaray', 'Muşspor', ['ATV'], 'Ziraat Türkiye Kupası')];
  const geri = [satir('a', TSI(10), 'Bandırmaspor', 'Gençlerbirliği', ['A Spor']), satir('b', TSI(12), 'Sivasspor', 'Samsunspor', ['A Spor']), satir('c', TSI(17, 30), 'Galatasaray', 'Muş Spor', ['ATV'])];
  assert.deepEqual(hizala(geri, dogru).map((r) => r.t), [TSI(13), TSI(15), TSI(20, 30)]);
  assert.deepEqual(mergeSchedRows(dogru, geri, 'sd').map((r) => [r.teams[0], r.onay]), [['Bandırmaspor', 2], ['Sivasspor', 2], ['Galatasaray', 2]], 'aynı maçlar iki kez eklenmez');
  const tek = [satir('a', TSI(10), 'Bandırmaspor', 'Gençlerbirliği', []), satir('b', TSI(15), 'Sivasspor', 'Samsunspor', []), satir('c', TSI(20, 30), 'Galatasaray', 'Muş Spor', [])];
  assert.equal(hizala(tek, dogru), tek);
  assert.equal(hizala(geri, []), geri);
});

test('"(K)" yazılan kadın maçı listeye girmez ve aynı saatteki erkek maçıyla birleşmez', () => {
  const k = satir('k', TSI(13), 'Trabzonspor (K)', 'Kayseri KFK (K)', ['TFF YouTube']);
  assert.deepEqual(seMatches([k, satir('k2', TSI(13), 'Amedspor', 'Beşiktaş', [], 'Suwen Kadinlar Futbol Ligi')]), []);
  assert.deepEqual(seInfoFor(lsMac('ls', TSI(13), 'Trabzonspor', 'Kayserispor'), [k]).channels, []);
  assert.equal(collapseDuplicates([lsMac('ls', TSI(13), 'Trabzonspor', 'X'), lsMac('se', TSI(13), 'Trabzonspor (K)', 'X')]).length, 2);
});

test('"Muş Sport Klübü" = "Muşspor" = "Muş Spor Kulübü": tek maç, kanalı ve logoları birleşir; sunucu fikstürü canlı kaynağın önüne geçmez', () => {
  const adlar = ['Muş Sport Klübü', 'Muşspor', 'Muş Spor', 'Muş Spor Kulübü', 'Mus Spor'];
  for (const a of adlar) for (const b of adlar) assert.ok(sameTeam(a, b), `${a} = ${b}`);
  assert.ok(sameTeam('FC Cologne', 'Köln') && !sameTeam('Ankara Demirspor', 'Ankaragücü'));
  const af = lsMac('af', TSI(20, 30), 'Galatasaray', 'Muş Sport Klübü');
  af.home.logo = 'https://x/gs.png';
  af.away.logo = 'https://x/mus.png';
  const mk = lsMac('mk', TSI(20, 30), 'Galatasaray', 'Muş Spor Kulübü', { state: 'in', text: "34'" });
  const rows = [satir('1', TSI(20, 30), 'Galatasaray', 'Muşspor', ['ATV'], 'Ziraat Türkiye Kupası')];
  assert.deepEqual(seInfoFor(af, rows).channels, ['ATV']);
  const [m, ...kalan] = collapseDuplicates(mergeSe([af, mk], rows));
  assert.equal(kalan.length, 0);
  assert.equal(m.src, 'mk', 'günde bir üretilen dosya değil, canlı kaynak');
  assert.equal(m.state, 'in');
  assert.deepEqual([m.home.logo, m.away.logo], ['https://x/gs.png', 'https://x/mus.png'], 'logolar öteki kayıttan alınır');
});

test('Türkiye maçında iki ad da farklı yazılmışsa ("Adana 1954 – Amed Sportif" / "Adana 01 FK – Amedspor") aynı dakikada tek maçtır', () => {
  const l = [lsMac('ls', TSI(18), 'Adana 1954', 'Amed Sportif'), lsMac('mk', TSI(18), 'Adana 01 FK', 'Amedspor'), lsMac('mk', TSI(18), 'Ankara Demirspor', 'İnegölspor')];
  assert.equal(collapseDuplicates(l).length, 2);
  assert.equal(collapseDuplicates([lsMac('ls', TSI(18), 'Adana 1954', 'Amed Sportif'), lsMac('mk', TSI(19), 'Adana 01 FK', 'Amedspor')]).length, 2, 'saat farklıysa birleşmez');
});
