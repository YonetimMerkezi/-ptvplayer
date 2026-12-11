// webOS harici altyazı: ayrıştırma, zamanlama, IMDb eşleşmesi ve liste hazırlama.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const A = await import('../webos/src/altyazi.js');

test('altyazı: SRT ve WebVTT ayrıştırılır; etiketler, BOM, CRLF ve ASS kodları temizlenir', () => {
  const srt = '﻿1\r\n00:00:01,000 --> 00:00:03,500\r\n<i>Merhaba</i> &amp; dünya\r\n\r\n2\r\n00:00:03,000 --> 00:00:05,000\r\n{\\an8}İkinci\r\nsatır\r\n\r\nWEBVTT\n\nNOTE yorum\n\n00:07.500 --> 00:09.000\nVTT satırı\n\n3\n00:00:20,000 --> 00:00:21,000\n<font color="#ff0">  </font>\n';
  const c = A.altyaziAyristir(srt);
  assert.deepEqual(c, [
    { b: 1000, s: 3500, m: 'Merhaba & dünya' },
    { b: 3000, s: 5000, m: 'İkinci\nsatır' },
    { b: 7500, s: 9000, m: 'VTT satırı' },
  ]);
  assert.deepEqual(A.altyaziAyristir(''), []);
  assert.deepEqual(A.altyaziAyristir('rastgele metin'), []);
  assert.deepEqual(A.altyaziAyristir('1\n01:02:03,5 --> 01:02:04,25\nSaatli'), [{ b: 3723500, s: 3724250, m: 'Saatli' }]);
});

test('altyazı: aktifMetin başlangıç/bitiş sınırlarını ve üst üste binen satırları doğru verir', () => {
  const c = A.altyaziAyristir('1\n00:00:01,000 --> 00:00:03,500\nA\n\n2\n00:00:03,000 --> 00:00:05,000\nB\n\n3\n00:00:09,000 --> 00:00:10,000\nC');
  const t = (ms) => A.aktifMetin(c, ms);
  assert.equal(t(500), '');
  assert.equal(t(1000), 'A');
  assert.equal(t(3200), 'A\nB');
  assert.equal(t(3500), 'B', 'bitiş anı dahil değil');
  assert.equal(t(5000), '');
  assert.equal(t(9500), 'C');
  assert.equal(t(99999), '');
  assert.equal(A.aktifMetin([], 1000), '');
});

test('altyazı: dil kodları ve liste sırası (Türkçe, İngilizce, sonra öteki; geçersiz adresler atılır)', () => {
  assert.deepEqual(['tr', 'tur', 'TR-tr', 'en', 'deu', 'pt-br', ''].map(A.dilKodu), ['tur', 'tur', 'tur', 'eng', 'ger', 'por', '']);
  const l = A.listeHazirla([
    { url: 'http://a/1', lang: 'eng' },
    { url: 'http://a/2', lang: 'tur' },
    { url: 'http://a/3', lang: 'tr' },
    { url: 'ftp://x/4', lang: 'tur' },
    { url: 'http://a/5', lang: 'fre' },
    { url: 'http://a/6', lang: 'fra' },
    { lang: 'tur' },
    null,
  ]);
  assert.deepEqual(l.map((x) => x.ad), ['Türkçe 1', 'Türkçe 2', 'İngilizce', 'Fransızca']);
  assert.deepEqual(A.listeHazirla(null), []);
  const cok = [];
  for (let i = 0; i < 40; i++) cok.push({ url: 'http://a/' + i, lang: i % 2 ? 'tur' : 'eng' });
  assert.equal(A.listeHazirla(cok).length, 9, 'Türkçe en çok 6, İngilizce en çok 3');
});

test('altyazı: videoKimligi — canlıda yok; filmde ad/yıl; bölümde sezon ve bölüm şart', () => {
  assert.equal(A.videoKimligi({ kind: 'live', name: 'Kanal' }), null);
  assert.equal(A.videoKimligi(null), null);
  assert.deepEqual(A.videoKimligi({ kind: 'movie', name: 'F', year: '2020' }), { tur: 'movie', ad: 'F', yil: 2020, sezon: 0, bolum: 0 });
  assert.deepEqual(A.videoKimligi({ kind: 'episode', seriesName: 'D', season: 2, episodeNum: 5 }), { tur: 'series', ad: 'D', yil: 0, sezon: 2, bolum: 5 });
  assert.equal(A.videoKimligi({ kind: 'episode', seriesName: 'D', episodeNum: 5 }), null, 'sezon yoksa (eski kayıt) aranmaz');
});

// Sahte ağ: IMDb öneri araması (v3.sg.media-imdb.com) + Cinemeta arama/üstveri. tablo: { 'aranan ad': { imdb: [...], cin: [...] } }
function ag(tablo, meta = {}) {
  const istek = [];
  return {
    istek,
    cokme: false,
    imdbCokme: false,
    json: async function (url) {
      istek.push(url);
      let m;
      if ((m = /media-imdb\.com\/suggestion\/x\/(.+)\.json$/.exec(url))) {
        if (this.cokme || this.imdbCokme) throw new Error('Zaman aşımı');
        const t = tablo[decodeURIComponent(m[1])];
        return { d: (t && t.imdb) || [] };
      }
      if ((m = /\/catalog\/(?:movie|series)\/top\/search=(.+)\.json$/.exec(url))) {
        if (this.cokme) throw new Error('Zaman aşımı');
        const t = tablo[decodeURIComponent(m[1]).toLowerCase()];
        return { metas: (t && t.cin) || [] };
      }
      if ((m = /\/meta\/(?:movie|series)\/(tt\d+)\.json$/.exec(url))) return { meta: { moviedb_id: meta[m[1]] } };
      return {};
    },
  };
}
const IM = (id, l, y, qid) => ({ id, l, y, qid: qid || 'movie' });
const film = (ad, yil) => ({ tur: 'movie', ad, yil: yil || 0, sezon: 0, bolum: 0 });
const dizi = (ad) => ({ tur: 'series', ad, yil: 0, sezon: 1, bolum: 1 });

test('imdbCoz: Türkçe adlı film IMDb aramasının AKA eşleşmesiyle çözülür (yıl tek yapımla uyuşur); bölüm/oyun/kişi sonuçları elenir', async () => {
  const n = ag({ 'esaretin bedeli': { imdb: [IM('tt0111161', 'The Shawshank Redemption', 1994), IM('tt9999991', 'Esaretin Bedeli Belgeseli', 2010, 'tvEpisode'), { id: 'nm0000151', l: 'Morgan Freeman', qid: '' }, IM('tt0293927', 'Shawshank: The Redeeming Feature', 2001, 'video')] } });
  const r = await A.imdbCoz(n, film('TR | Esaretin Bedeli (1994)', 1994), {}, null);
  assert.deepEqual({ id: r.id, kaynak: r.kaynak }, { id: 'tt0111161', kaynak: 'yil' });
  assert.ok(n.istek.some((u) => u.indexOf(A.IMDB_ARAMA + 'esaretin%20bedeli.json') === 0), 'ad küçük harfli ve kodlanmış');
});

test('imdbCoz: kesinlik sırası — kalıcı kayıt > sağlayıcı IMDb > TMDB doğrulaması > birebir ad; ağa hiç gitmeden döner', async () => {
  const n = ag({});
  const depo = {};
  const kalici = A.kaliciHafiza(() => depo.m, (m) => (depo.m = m));
  // sağlayıcının IMDb kimliği doğrudan kullanılır
  assert.deepEqual(await A.imdbCoz(n, film('Bir Film', 2020), { imdb: 'tt1234567' }, kalici), { id: 'tt1234567', kaynak: 'saglayici' });
  assert.equal(n.istek.length, 0);
  // geçersiz kimlik yok sayılır, kalıcı kayıt öne geçer
  kalici.koy('movie|kayitli film|2019', 'tt7654321');
  assert.deepEqual(await A.imdbCoz(n, film('Kayıtlı Film', 2019), { imdb: 'x1' }, kalici), { id: 'tt7654321', kaynak: 'kayit' });
  assert.equal(n.istek.length, 0);
  // birebir ad (özgün ad): IMDb sonuçları aynı adı taşıyan birden çok yapım içerse de yıl doğruyu seçer
  const n2 = ag({ dune: { imdb: [IM('tt1160419', 'Dune', 2021), IM('tt0087182', 'Dune', 1984)], cin: [] } });
  const r = await A.imdbCoz(n2, film('Dune', 1984), {}, null);
  assert.deepEqual({ id: r.id, kaynak: r.kaynak }, { id: 'tt0087182', kaynak: 'tam-ad' });
});

test('imdbCoz: sağlayıcının özgün adı önce aranır; TMDB kimliği Cinemeta kaydıyla doğrulanır', async () => {
  const n = ag(
    {
      'kurtlar vadisi irak': { imdb: [IM('tt0455276', 'Valley of the Wolves: Iraq', 2006)], cin: [{ id: 'tt0455276', name: 'Valley of the Wolves: Iraq', year: '2006', moviedb_id: 14137 }] },
      'valley of the wolves: iraq': { imdb: [IM('tt0455276', 'Valley of the Wolves: Iraq', 2006), IM('tt1111111', 'Valley of the Wolves: Iraq (Part 2)', 2006)], cin: [{ id: 'tt0455276', name: 'Valley of the Wolves: Iraq', year: '2006', moviedb_id: 14137 }] },
    },
    { tt1111111: '55', tt0455276: '14137' }
  );
  const r = await A.imdbCoz(n, film('Kurtlar Vadisi Irak', 2006), { adlar: ['Valley of the Wolves: Iraq'], tmdb: '14137' }, null);
  assert.deepEqual({ id: r.id, kaynak: r.kaynak }, { id: 'tt0455276', kaynak: 'tmdb' });
  const ilk = n.istek.find((u) => /media-imdb/.test(u));
  assert.match(decodeURIComponent(ilk), /valley of the wolves: iraq\.json$/, 'özgün ad önce aranır');
  // TMDB kimliği aramada görünmezse adayların kaydı sorulur
  const n2 = ag({ 'gizli film': { imdb: [IM('tt2000001', 'Hidden Movie', 2015), IM('tt2000002', 'Hidden Movie 2', 2015)] } }, { tt2000001: '777', tt2000002: '888' });
  const r2 = await A.imdbCoz(n2, film('Gizli Film', 2015), { tmdb: '888' }, null);
  assert.deepEqual({ id: r2.id, kaynak: r2.kaynak }, { id: 'tt2000002', kaynak: 'tmdb' });
  assert.ok(n2.istek.some((u) => /\/meta\/movie\/tt2000002\.json/.test(u)));
});

test('imdbCoz: dizi — IMDb ve Cinemeta aynı yapımı gösterirse seçilir; film/dizi türü karışmaz', async () => {
  const n = ag({
    'kurtlar vadisi': {
      imdb: [IM('tt0421384', 'Kurtlar Vadisi', 2003, 'tvSeries'), IM('tt0455276', 'Valley of the Wolves: Iraq', 2006, 'movie'), IM('tt1111999', 'Kurtlar Vadisi: Pusu', 2007, 'tvSeries')],
      cin: [{ id: 'tt0421384', name: 'Kurtlar Vadisi', year: '2003–2005' }],
    },
  });
  const r = await A.imdbCoz(n, dizi('TR | Kurtlar Vadisi'), {}, null);
  assert.deepEqual({ id: r.id, kaynak: r.kaynak }, { id: 'tt0421384', kaynak: 'tam-ad' });
  const n2 = ag({ 'yüzüklerin efendisi': { imdb: [IM('tt7631058', 'The Lord of the Rings: The Rings of Power', 2022, 'tvSeries'), IM('tt0120737', 'The Lord of the Rings: The Fellowship of the Ring', 2001), IM('tt0167261', 'The Lord of the Rings: The Two Towers', 2002)] } });
  const f = await A.imdbCoz(n2, film('Yüzüklerin Efendisi', 2002), {}, null);
  assert.deepEqual({ id: f.id, kaynak: f.kaynak }, { id: 'tt0167261', kaynak: 'yil' }, 'dizi sonucu atlanır, yıl iki filmden doğrusunu seçer');
});

test('imdbCoz: IMDb ilk sonucu Cinemeta ile aynıysa seçilir; belirsizse yıl uyanlar önde aday listesi döner ve seçim kalıcıdır', async () => {
  const n = ag({ 'çapraz film': { imdb: [IM('tt3000001', 'Cross Movie', 0), IM('tt3000002', 'Other Cross', 0)], cin: [{ id: 'tt3000001', name: 'Cross Movie', year: '2012' }] } });
  const r = await A.imdbCoz(n, film('Çapraz Film'), {}, null);
  assert.deepEqual({ id: r.id, kaynak: r.kaynak }, { id: 'tt3000001', kaynak: 'capraz' });

  const n2 = ag({
    'belirsiz': { imdb: [IM('tt4000001', 'Foo', 1980), IM('tt4000002', 'Bar', 2016), IM('tt4000003', 'Baz', 2016), IM('tt4000004', 'Qux', 2001, 'tvSeries')] },
  });
  const depo = {};
  const kalici = A.kaliciHafiza(() => depo.m, (m) => (depo.m = m));
  const v = film('Belirsiz', 2016);
  const a = await A.imdbCoz(n2, v, {}, kalici);
  assert.equal(a.id, '');
  assert.deepEqual(a.liste.map((x) => x.id), ['tt4000002', 'tt4000003', 'tt4000001'], 'yılı uyanlar önde; dizi (tür uymaz) listede yok');
  assert.deepEqual(a.adlar, ['Belirsiz']);
  assert.equal(a.yil, 2016);
  assert.equal(depo.m, undefined, 'belirsiz sonuç hafızaya yazılmaz');
  A.imdbHatirla(v, {}, 'tt4000003', kalici);
  const b = await A.imdbCoz(ag({}), v, {}, kalici);
  assert.deepEqual(b, { id: 'tt4000003', kaynak: 'kayit' }, 'seçim ağa gitmeden hatırlanır');
  // yeni oturum (aynı kalıcı hafıza): yine hatırlanır
  assert.equal(kalici.al('movie|belirsiz|2016'), 'tt4000003');
  // başka yapım seç: kayıtlı eşleşmeye bakmadan adaylar
  const c = await A.imdbAdaylari(n2, v, {});
  assert.equal(c.liste[0].id, 'tt4000002');
});

test('imdbCoz: bir kaynak çökse de diğeri sürer; ikisi de çökerse hata fırlatılır ve önbelleğe yazılmaz', async () => {
  const n = ag({ 'tek kaynak film': { imdb: [IM('tt5000001', 'Single Source', 2011)], cin: [{ id: 'tt5000001', name: 'Single Source', year: '2011' }] } });
  n.imdbCokme = true;
  const r = await A.imdbCoz(n, film('Tek Kaynak Film', 2011), {}, null);
  assert.equal(r.id, '', 'yalnız Cinemeta: kesin eşleşme yok, aday verir');
  assert.equal(r.liste[0].id, 'tt5000001');
  const m = ag({});
  m.cokme = true;
  await assert.rejects(() => A.imdbCoz(m, film('Çöken Film', 2011), {}, null), /Zaman aşımı/);
  m.cokme = false;
  const s = await A.imdbCoz(m, film('Çöken Film', 2011), {}, null);
  assert.deepEqual(s.liste, [], 'hata önbelleğe yazılmadı; bulunamayan boş liste');
});

test('imdbCoz: otomatik eşleşme yalnız oturumda önbelleklenir ve kalıcı yazılmaz; sağlayıcı kimliği onun önüne, kullanıcı seçimi ikisinin önüne geçer', async () => {
  const n = ag({ 'öncelik filmi': { imdb: [IM('tt6000001', 'Priority Movie', 2014)], cin: [{ id: 'tt6000001', name: 'Priority Movie', year: '2014' }] } });
  const depo = {};
  const kalici = A.kaliciHafiza(() => depo.m, (m) => (depo.m = m));
  const v = film('Öncelik Filmi', 2014);
  assert.equal((await A.imdbCoz(n, v, {}, kalici)).id, 'tt6000001');
  assert.equal(depo.m, undefined, 'otomatik eşleşme kalıcı hafızaya yazılmaz');
  const sayi = n.istek.length;
  assert.deepEqual(await A.imdbCoz(n, v, {}, kalici), { id: 'tt6000001', kaynak: 'onbellek' });
  assert.equal(n.istek.length, sayi, 'ikinci çağrı ağa gitmez');
  assert.deepEqual(await A.imdbCoz(n, v, { imdb: 'tt6000002' }, kalici), { id: 'tt6000002', kaynak: 'saglayici' }, 'sağlayıcı kimliği otomatik önbellekten güvenilir');
  A.imdbHatirla(v, {}, 'tt6000003', kalici);
  assert.deepEqual(await A.imdbCoz(n, v, { imdb: 'tt6000002' }, kalici), { id: 'tt6000003', kaynak: 'kayit' }, 'kullanıcı seçimi sağlayıcı kimliğini de geçersiz kılar');
  assert.equal(kalici.al('movie|oncelik filmi|2014'), 'tt6000003');
  const ad = await A.imdbAdi(ag({}, { tt6000009: '1' }), 'movie', 'tt6000009');
  assert.equal(ad, null, 'adı bilinmeyen kimlikte null');
});

test('kaliciHafiza: sınırı aşınca en eskiyi atar, aynı kaydı yeniden yazmaz', () => {
  let yazilan = 0;
  let m = null;
  const k = A.kaliciHafiza(() => m, (x) => ((m = JSON.parse(JSON.stringify(x))), yazilan++), 3);
  for (let i = 1; i <= 5; i++) k.koy('a' + i, 'tt000000' + i);
  assert.equal(k.al('a1'), '');
  assert.equal(k.al('a2'), '');
  assert.equal(k.al('a5'), 'tt0000005');
  assert.deepEqual(m.s, ['a3', 'a4', 'a5']);
  const once = yazilan;
  k.koy('a5', 'tt0000005');
  assert.equal(yazilan, once, 'değişmeyen kayıt yazılmaz');
  assert.equal(A.kaliciHafiza(() => 'bozuk', () => {}).al('x'), '', 'bozuk depo boş sayılır');
});

test('altyazı: altyaziListesi bölüm kimliğini tt…:sezon:bölüm biçiminde ister', async () => {
  const istek = [];
  const net = { json: async (u) => (istek.push(u), { subtitles: [{ url: 'https://s/1.srt', lang: 'tur' }] }) };
  const l = await A.altyaziListesi(net, { tur: 'series', sezon: 3, bolum: 7 }, 'tt0903747');
  assert.equal(istek[0], A.ALTYAZI_KAYNAK + '/subtitles/series/tt0903747:3:7.json');
  assert.equal(l[0].ad, 'Türkçe');
  await A.altyaziListesi(net, { tur: 'movie', sezon: 0, bolum: 0 }, 'tt0111161');
  assert.equal(istek[1], A.ALTYAZI_KAYNAK + '/subtitles/movie/tt0111161.json');
});

test('altyazı listesi: her dilde önce dosyayla tam eşleşen, sonra filmle aynı kare hızındaki altyazılar; sürüm adı ve hız bilgisi taşınır', () => {
  const u = (n) => 'https://subs.example/' + n;
  const subs = [
    { url: u(1), lang: 'tur', fpsMilli: 23980, subtitleFileName: 'Film.2020.1080p.BluRay.x264-AAA.srt', m: 'i' },
    { url: u(2), lang: 'tur', fpsMilli: 25000, releaseGroup: 'BBB', m: 'i' },
    { url: u(3), lang: 'tur', fpsMilli: 23980, releaseGroup: 'CCC', m: 'h' },
    { url: u(4), lang: 'eng', fpsMilli: 25000, m: 'i' },
  ];
  const l = A.listeHazirla(subs, 25000);
  assert.deepEqual(l.map((x) => x.url), [u(3), u(2), u(1), u(4)], 'tam eşleşme, sonra aynı hız (25), sonra öteki; Türkçe önce');
  assert.equal(l[0].esles, true);
  assert.equal(l[1].uyum, true);
  assert.equal(l[2].uyum, false);
  assert.equal(l[1].surum, 'BBB');
  assert.equal(l[2].surum, 'Film 2020 1080p BluRay x264-AAA');
  assert.equal(l[2].fps, 23980);
  // Kare hızı bilinmiyorsa sıra eklentinin sırasıdır (tam eşleşme yine önde)
  assert.deepEqual(A.listeHazirla(subs, 0).map((x) => x.url), [u(3), u(1), u(2), u(4)]);
});

test('altyazı hız oranı: 23,976 ile 23,980 aynı sayılır; 23,976 altyazı 25 fps filmde 25 ÷ 23,98 hızla akar', () => {
  assert.equal(A.hizUyumlu(23976, 23980), true);
  assert.equal(A.hizUyumlu(25000, 23980), false);
  assert.equal(A.hizOrani(23976, 23980), 1);
  assert.equal(A.hizOrani(0, 23980), 1, 'filmin hızı bilinmiyorsa düzeltme yok');
  assert.ok(Math.abs(A.hizOrani(25000, 23980) - 25 / 23.976) < 0.0015, 'oynatıcıdaki "23,976 → 25" seçeneğine yakın');
  const p = readFileSync(new URL('../webos/src/screens/player.js', import.meta.url), 'utf8');
  assert.match(p, /const oran = hizOrani\(vfps, x\.fps\);/);
  assert.match(p, /if \(Math\.abs\(OLCEKLER\[i\]\[0\] - oran\) < 0\.0015\) en = OLCEKLER\[i\]\[0\];\s*harici\.olcek = en;/, 'bilinen orana yakınsa o oran');
  // Tanı kaydı: film/bölüm açılınca bir kez
  assert.match(p, /v\.addEventListener\('loadedmetadata', \(\) => \{\s*altyaziTanisi\(\);/);
  assert.match(p, /K\.bilgi\('Altyazı tanısı · ' \+ oge\.name \+ ': ' \+ p\.join\(' · '\)\);/);
  assert.ok(p.includes('/#EXT-X-MEDIA:[^\\n]*TYPE=SUBTITLES/gi'), 'HLS listesinde altyazı parçası aranır');
});

test('oynatıcı seçim paneli: satırlar sığmazsa liste kayar, odaktaki satır görünür kalır (altyazı listesi aşağı iner)', () => {
  const p = readFileSync(new URL('../webos/src/screens/player.js', import.meta.url), 'utf8');
  assert.match(p, /'<div class="pk-t">' \+ esc\(s\.baslik\) \+ '<\/div><div class="pk-l">'/);
  assert.match(p, /pickEl\.className = 'p-pick on';\s*secimKaydir\(s\);/);
  assert.match(p, /else if \(alt > l\.scrollTop \+ l\.clientHeight\) l\.scrollTop = alt - l\.clientHeight;/);
  const css = readFileSync(new URL('../webos/css/tv.css', import.meta.url), 'utf8');
  assert.match(css, /\n\.p-pick\.on \{ display: -webkit-flex; display: flex; -webkit-flex-direction: column; flex-direction: column; \}/);
  assert.match(css, /\n\.pk-l \{ position: relative; -webkit-flex: 0 1 auto; flex: 0 1 auto; min-height: 0; overflow: hidden; \}/);
});

test('dosya içi izler: sourceInfo yanıtından altyazı ve ses izleri dilleriyle çıkarılır; "(null)", "und" etiketsiz sayılır', async () => {
  const G = await import('../webos/src/gomulu.js');
  assert.equal(G.izleriCoz({}), null);
  const z = G.izleriCoz({ programInfo: [{ numAudioTracks: 2, audioTrackInfo: [{ language: 'tur' }, { language: 'en' }], subtitleType: 'text_plain', subtitleTrackInfo: [{ language: '(null)' }, { language: 'und' }, { language: 'Turkish' }] }] });
  assert.deepEqual(z, { altyazi: [{ index: 0, dil: '' }, { index: 1, dil: '' }, { index: 2, dil: 'tur' }], ses: [{ index: 0, dil: 'tur' }, { index: 1, dil: 'eng' }], tur: 'text_plain' });
  assert.match(G.taniMetni({ durum: 'tamam', altyazi: z.altyazi, ses: z.ses, tur: 'text_plain' }), /altyazı 3 \(\?, \?, tur\), ses 2 \(tur, eng\), tür text_plain/);
  assert.match(G.taniMetni({ durum: 'red', hata: 'Denied' }), /hata \(Denied\)/);
});

test('dosya içi izler: abone olunur, izler gelince oynatıcı kapatılır (unload) ve abonelik bırakılır; eski kimliğe abone olunmaz', async () => {
  const G = await import('../webos/src/gomulu.js');
  const sakla = globalThis.window;
  const cagrilar = [];
  let iptal = 0;
  class Kopru {
    call(uri, json) {
      cagrilar.push([uri.split('/').pop(), JSON.parse(json)]);
      if (uri.endsWith('/subscribe')) {
        setTimeout(() => this.onservicecallback(JSON.stringify({ returnValue: true, subscribed: true })), 1);
        setTimeout(() => this.onservicecallback(JSON.stringify({ bufferRange: {} })), 2);
        setTimeout(() => this.onservicecallback(JSON.stringify({ sourceInfo: { programInfo: [{ audioTrackInfo: [{ language: 'eng' }], subtitleTrackInfo: [{ language: 'tur' }, { language: 'eng' }] }] } })), 3);
      } else setTimeout(() => this.onservicecallback(JSON.stringify({ returnValue: true })), 1);
    }
    cancel() {
      iptal++;
    }
  }
  globalThis.window = { WebOSServiceBridge: Kopru };
  try {
    const v = { mediaId: '_eski' };
    setTimeout(() => (v.mediaId = '_yeni'), 200); // yeni kaynağın oynatıcısı biraz sonra kimlik alır
    const g = await G.oku(v, '_eski', () => false);
    assert.equal(g.durum, 'tamam');
    assert.equal(g.abone, true, 'çağıran videoyu yeniden açmalı');
    assert.equal(g.mediaId, '_yeni');
    assert.deepEqual(g.altyazi.map((x) => x.dil), ['tur', 'eng']);
    assert.deepEqual(cagrilar.map((c) => c[0]), ['subscribe', 'unload'], 'izler alınınca oynatıcı bırakılır');
    assert.deepEqual(cagrilar[0][1], { mediaId: '_yeni', subscribe: true });
    assert.equal(iptal, 1);
    cagrilar.length = 0;
    await G.sec('_x', 1);
    assert.deepEqual(cagrilar, [['setSubtitleEnable', { mediaId: '_x', enable: true }], ['selectTrack', { mediaId: '_x', type: 'text', index: 1 }]]);
    cagrilar.length = 0;
    await G.sesSec('_x', 1);
    assert.deepEqual(cagrilar, [['selectTrack', { mediaId: '_x', type: 'audio', index: 1 }]]);
    // yeni oynatıcı kimliği beklenir: eskisi sayılmaz
    assert.equal(await G.kimlikBekle({ mediaId: 'a' }, 'a', () => false, 400), '');
    // Reddedilen abonelik de oynatıcıyı kapatır (çağıran yeniden açar), hata tanıya yazılır
    class Red extends Kopru {
      call(uri, json) {
        cagrilar.push([uri.split('/').pop(), JSON.parse(json)]);
        setTimeout(() => this.onservicecallback(JSON.stringify(uri.endsWith('/subscribe') ? { returnValue: false, errorText: 'Denied' } : { returnValue: true })), 1);
      }
    }
    globalThis.window = { WebOSServiceBridge: Red };
    const r = await G.oku({ mediaId: 'x' }, '', () => false);
    assert.deepEqual([r.durum, r.hata, r.abone], ['red', 'Denied', true]);
    globalThis.window = {};
    assert.deepEqual(await G.oku({}, '', () => false), { durum: 'kopru-yok', abone: false });
  } finally {
    globalThis.window = sakla;
  }
});

test('otomatik altyazı kararı: seçilen dilde ses varsa o ses; yoksa o dildeki dosya içi altyazı; yoksa internette arama', async () => {
  const G = await import('../webos/src/gomulu.js');
  const K = (o) => G.otoKarar(Object.assign({ tercih: 'tur', ses: [], altyazi: [], baslik: 'Film' }, o));
  assert.deepEqual(K({ ses: [{ index: 0, dil: 'tur' }] }), { tur: 'yok', neden: 'ses zaten bu dilde' });
  assert.deepEqual(K({ ses: [{ index: 0, dil: 'eng' }, { index: 1, dil: 'tur' }], sesSecili: 0 }), { tur: 'ses', index: 1 }, 'Türkçe ses varsa ona geçilir');
  assert.deepEqual(K({ ses: [{ index: 0, dil: 'eng' }], altyazi: [{ index: 0, dil: 'eng' }, { index: 1, dil: 'tur' }] }), { tur: 'gomulu', index: 1 });
  assert.deepEqual(K({ ses: [{ index: 0, dil: 'eng' }], altyazi: [{ index: 0, dil: '' }] }), { tur: 'gomulu', index: 0 }, 'tek etiketsiz iz: sağlayıcının altyazısı');
  assert.deepEqual(K({ ses: [{ index: 0, dil: 'eng' }], altyazi: [{ index: 0, dil: '' }, { index: 1, dil: '' }] }), { tur: 'ara', yedek: 0 }, 'iki etiketsiz iz: önce internet, bulunamazsa ilk iz');
  assert.deepEqual(K({ ses: [{ index: 0, dil: 'eng' }], altyazi: [{ index: 0, dil: 'eng' }] }), { tur: 'ara', yedek: -1 });
  // Ses dili bilinmiyor: yapım adındaki ipucu
  assert.equal(K({ baslik: 'Film | TR Dublaj' }).tur, 'yok');
  assert.equal(G.dublajMi('Film | Türkçe Dublaj'), true);
  assert.deepEqual(K({ baslik: 'Balina Düşüşü | 2026 | Altyazılı', altyazi: [{ index: 0, dil: '' }, { index: 1, dil: '' }] }), { tur: 'gomulu', index: 0 });
  assert.equal(K({ baslik: 'Balina Düşüşü | 2026 | Altyazılı' }).neden, 'altyazılı yapım: altyazı görüntüye işlenmiş olmalı');
  assert.deepEqual(K({ baslik: 'Dead Eyes | 2026' }), { tur: 'yok', neden: 'ses dili bilinmiyor' });
  // İngilizce seçiliyse İngilizce ses yeterli, Türkçe ses İngilizce altyazı ister
  assert.equal(G.otoKarar({ tercih: 'eng', ses: [{ index: 0, dil: 'eng' }], altyazi: [] }).tur, 'yok');
  assert.deepEqual(G.otoKarar({ tercih: 'eng', ses: [{ index: 0, dil: 'tur' }], altyazi: [{ index: 0, dil: '' }] }), { tur: 'ara', yedek: 0 });
});

test('altyazı listesi: seçilen dil başta gelir (en çok 6), sonra Türkçe ve İngilizce', () => {
  const s = (lang, i) => ({ url: 'https://x/' + lang + i, lang, fpsMilli: 0 });
  const l = A.listeHazirla([s('eng', 1), s('tur', 1), s('ger', 1), s('ger', 2), s('fre', 1)], 0, 'ger');
  assert.deepEqual(l.map((x) => x.dil), ['ger', 'ger', 'tur', 'eng', 'fre']);
  assert.deepEqual(A.listeHazirla([s('eng', 1), s('tur', 1)], 0).map((x) => x.dil), ['tur', 'eng'], 'varsayılan Türkçe');
  assert.equal(A.tercihDili({ setting: (k, d) => d }, 'en'), 'eng');
  assert.equal(A.tercihDili({ setting: (k, d) => d }, 'tr'), 'tur');
});

test('oynatıcı: izler açılışta (otomatik) ya da menüden okunur, video kaldığı yerden yeniden açılır; açılmazsa okuma kapatılır', () => {
  const p = readFileSync(new URL('../webos/src/screens/player.js', import.meta.url), 'utf8');
  assert.match(p, /if \(otoBekliyor\) \{\s*otoBekliyor = false;\s*otoBasla\(eskiKimlik\);/, 'yeni öğenin ilk açılışında');
  assert.match(p, /if \(!g\.abone && ilk\) return g;/, 'abone olunmadıysa video kesilmez');
  assert.match(p, /bekleyenSeek = konumMs > 0 \? konumMs : 0;\s*dansSonrasi = true;/, 'kaldığı yerden');
  assert.match(p, /ctx\.store\.setSetting\('gomuluBozuk', true\);/, 'yeniden açılış oynamazsa açılışta okuma kapanır');
  assert.match(p, /\|\| okumada \|\| dansSonrasi\) return; \/\/ iz okuması sırasında/, 'okuma sırasında kaldığı yer bozulmaz');
  assert.match(p, /if \(okunur\) r\.push\(\{ ad: 'Dosya içi altyazıları oku', eyl: 'oku' \}\);/);
  assert.match(p, /sag: 'Dosya içi', on: !harici && g\.secili === gl\[i\]\.index, eyl: 'gomulu'/);
  assert.match(p, /if \(t\[i\]\.mode === 'showing'\) t\[i\]\.mode = 'disabled';\s*gomuluKapat\(\);/, 'harici açılınca dosya içi kapanır');
  assert.match(p, /if \(gomulu && gomulu\.secili >= 0\) gomuluIz\.etkin\(gomulu\.mediaId, true\);/, 'sarmadan sonra yeniden açılır');
  assert.match(p, /otoNo\+\+; \/\/ elle seçim/, 'elle seçim otomatiği iptal eder');
  assert.match(p, /const x = liste\.filter\(\(l\) => l\.dil === tercih\)\[0\];/, 'otomatik aramada seçilen dildeki ilk (en uygun) altyazı');
  const st = readFileSync(new URL('../webos/src/screens/settings.js', import.meta.url), 'utf8');
  assert.match(st, /\{ id: 'altDil', ad: 'Ses ve altyazı dili'/);
  assert.match(st, /\{ id: 'otoAlt', ad: 'Otomatik altyazı', deger: \(\) => acikKapali\(st\.setting\('otoAlt', true\)\)/);
  assert.match(st, /\|altDil\|otoAlt\)\$\//, '◀▶ ile değişir');
});

test('kodek kurtarma: görüntü çözülemezse önce öbür biçim, sonra kanalın öbür sürümleri (HEVC/4K en son); çalışan yol hatırlanır', () => {
  const p = readFileSync(new URL('../webos/src/screens/player.js', import.meta.url), 'utf8');
  assert.match(p, /if \(kurtarDene\(c\)\) return;\s*hataGoster\(/, 'hata gösterilmeden önce denenir');
  assert.match(p, /if \(!canli\(\) \|\| geri \|\| it\.kind === 'local' \|\| \(c !== 3 && c !== 4\)\) return false;/, 'yalnız canlıda, çözme/desteklenmeyen kaynak hatasında');
  assert.match(p, /kurtar\.fmt = kanalFmt\(it\) === 'ts' \? 'm3u8' : 'ts';/);
  assert.match(p, /l\.sort\(\(a, b\) => agir\(list\[a\]\.name\) - agir\(list\[b\]\.name\)\);/, 'HEVC/4K sürümler en son');
  assert.match(p, /ctx\.store\.setSetting\('kanalFmt', m\);/);
  assert.match(p, /ctx\.store\.setSetting\('kanalYedek', m\);/);
  assert.match(p, /p\.urlFor\(it, canli\(\) \? kanalFmt\(it\) : fmt\(\)\)/, 'kanal için hatırlanan biçimle açılır');
  // kök ad: etiketler atılınca aynı kalan kanallar
  const SURUM = /\b(hevc|h\.?265|x265|uhd|4k|fhd|full ?hd|hd|sd|hq|lq|1080p?|720p?|576p?|50 ?fps|60 ?fps|yedek|backup|raw|\+)\b/gi;
  const kok = (n) => String(n || '').toLowerCase().replace(SURUM, ' ').replace(/[^a-z0-9çğıöşü:]+/gi, ' ').replace(/\s+/g, ' ').trim();
  assert.ok(p.includes(String(SURUM).slice(1, 40)));
  assert.equal(kok('TR: TRT 1 HEVC'), kok('TR: TRT 1 HD'));
  assert.equal(kok('TR: BOX OFFICE 3'), kok('TR: BOX OFFICE 3 FHD'));
  assert.notEqual(kok('TR: BOX OFFICE 3'), kok('TR: BOX OFFICE 2'));
});
