// TFF 2. Lig grupları (Beyaz/Kırmızı), 1./2. Lig puan durumu (TheSportsDB) ve takım logosu kaynakları.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLiveScore, lsLogo, LS_IMG_BASE } from '../www/js/sports-ls.js';
import { ligGrubu, grupHaritasi, gruplu, grupAdiOf, ligMaci } from '../www/js/sports-lig.js';
import { parseTsdbTable, loadStandings, loadTsdbStandings, tsdbTableUrls, TABLE_LEAGUES, TABLE_LEAGUES_ALL, yedekBolunmus } from '../www/js/sports-table.js';
import { makeLogoIndex } from '../www/js/sports-logos.js';

const ev = (eid, a, b, img1) => ({ Eid: eid, Esd: '20261129150000', Eps: 'NS', T1: [{ Nm: a, ...(img1 ? { Img: img1 } : {}) }], T2: [{ Nm: b }] });
const ls = (snm, events) => ({ Stages: [{ Sid: snm, Cnm: 'Turkey', Snm: snm, Events: events }] });

test('LiveScore: takım rozeti göreli yoldan tam adrese çevrilir; yoksa boş', () => {
  assert.equal(lsLogo('enet/123.png'), LS_IMG_BASE + 'enet/123.png');
  assert.equal(lsLogo('/enet/123.png'), LS_IMG_BASE + 'enet/123.png');
  assert.equal(lsLogo('https://x.example/a.png'), 'https://x.example/a.png');
  assert.equal(lsLogo(''), '');
  assert.equal(lsLogo(undefined), '');
  assert.equal(lsLogo('javascript:alert(1)'), '');
  const m = parseLiveScore(ls('2nd Lig: White Group', [ev('1', 'Isparta 32 Spor', 'Kirklarelispor', 'enet/9.png')]), { now: Date.UTC(2026, 10, 29, 6) });
  assert.equal(m.length, 1);
  assert.equal(m[0].home.logo, LS_IMG_BASE + 'enet/9.png');
  assert.equal(m[0].away.logo, '');
});

test('2. Lig: grup yarışma adından okunur; Beyaz ve Kırmızı karışmaz', () => {
  const now = Date.UTC(2026, 10, 29, 6);
  const [b] = parseLiveScore(ls('2nd Lig: White Group', [ev('1', 'Isparta 32 Spor', 'Kirklarelispor')]), { now });
  const [k] = parseLiveScore(ls('2nd Lig: Red Group', [ev('2', 'Karaman FK', 'Bursaspor')]), { now });
  assert.equal(b.lgName, 'Türkiye · 2. Lig: Beyaz Grup');
  assert.ok(ligMaci(b, 'tff.2') && ligMaci(k, 'tff.2'));
  assert.equal(ligGrubu(b), 'beyaz');
  assert.equal(ligGrubu(k), 'kirmizi');
  assert.equal(ligGrubu({ lgName: 'Türkiye · TFF 1. Lig' }), '');
  assert.equal(gruplu('tff.2'), true);
  assert.equal(gruplu('tff.1'), false);
  assert.equal(grupAdiOf('tff.2', 'kirmizi'), 'Kırmızı Grup');
});

test('grupHaritasi: grup adı olmayan maçtaki takım da bilinen grubuna girer', () => {
  const now = Date.UTC(2026, 10, 29, 6);
  const ms = [
    ...parseLiveScore(ls('2nd Lig: White Group', [ev('1', 'Isparta 32 Spor', 'Kirklarelispor')]), { now }),
    ...parseLiveScore(ls('2nd Lig: Red Group', [ev('2', 'Karaman FK', 'Bursaspor')]), { now }),
  ];
  const g = grupHaritasi(ms);
  assert.equal(g('Isparta 32 Spor'), 'beyaz');
  assert.equal(g('Kirklarelispor'), 'beyaz');
  assert.equal(g('Karaman FK'), 'kirmizi');
  assert.equal(g('Galatasaray'), '');
});

const satir = (rank, name, pts, extra = {}) => ({ intRank: String(rank), strTeam: name, intPlayed: '12', intWin: '7', intDraw: '2', intLoss: '3', intGoalDifference: '5', intPoints: String(pts), strBadge: 'https://r2.example/b/' + name + '.png', ...extra });

test('TheSportsDB tablosu: satırlar çevrilir, logo eklenir, sıra yeniden numaralanır', () => {
  const g = parseTsdbTable({ table: [satir(2, 'Bodrumspor', 30), satir(1, 'Erzurumspor', 33), { strTeam: '' }] }, { ligId: 'tff.1' });
  assert.equal(g.length, 1);
  assert.deepEqual(g[0].rows.map((r) => [r.rank, r.name, r.pts]), [[1, 'Erzurumspor', 33], [2, 'Bodrumspor', 30]]);
  assert.match(g[0].rows[0].logo, /Erzurumspor\.png\/tiny$/);
  assert.deepEqual(parseTsdbTable({}, { ligId: 'tff.1' }), []);
  assert.deepEqual(parseTsdbTable({ table: null }, { ligId: 'tff.1' }), []);
});

test('2. Lig tablosu: iki grup, bilinen takım gruplarına göre bölünür', () => {
  const beyaz = ['A1', 'A2', 'A3', 'A4'];
  const kirmizi = ['B1', 'B2', 'B3', 'B4'];
  const table = [...beyaz.map((n, i) => satir(i + 1, n, 30 - i)), ...kirmizi.map((n, i) => satir(i + 1, n, 40 - i))];
  const grupOf = (n) => (beyaz.includes(n) ? 'beyaz' : kirmizi.includes(n) ? 'kirmizi' : '');
  const g = parseTsdbTable({ table }, { ligId: 'tff.2', grupOf });
  assert.deepEqual(g.map((x) => x.name), ['Beyaz Grup', 'Kırmızı Grup']);
  assert.deepEqual(g[1].rows.map((r) => r.name), ['B1', 'B2', 'B3', 'B4']);
  assert.deepEqual(g[0].rows.map((r) => r.rank), [1, 2, 3, 4]);
});

test('2. Lig tablosu: grup bilgisi yoksa sıra numarasının baştan başlamasıyla bölünür', () => {
  const table = [satir(1, 'A1', 30), satir(2, 'A2', 28), satir(1, 'B1', 35), satir(2, 'B2', 31)];
  const g = parseTsdbTable({ table }, { ligId: 'tff.2' });
  assert.deepEqual(g.map((x) => x.name), ['1. Grup', '2. Grup']);
  assert.deepEqual(g.map((x) => x.rows.length), [2, 2]);
  assert.equal(parseTsdbTable({ table: [satir(1, 'A1', 30), satir(2, 'A2', 28)] }, { ligId: 'tff.2' })[0].name, '');
});

test('2. Lig tablosu: güvenilmez sıra numaraları 2 grubu 3+ parçaya bölmez; parçalar bilinen takımlara göre birleşir', () => {
  // her satır “1.” geliyor → sıra numarasıyla bölme 4 parça üretirdi; grup başına <4 takım bilindiği için ilk yol da devreye girmez
  const table = [satir(1, 'B1', 32), satir(1, 'A1', 31), satir(1, 'B2', 30), satir(1, 'A2', 29)];
  const grupOf = (n) => ({ B1: 'kirmizi', B2: 'kirmizi', A1: 'beyaz' })[n] || '';
  const g = parseTsdbTable({ table }, { ligId: 'tff.2', grupOf });
  assert.deepEqual(g.map((x) => x.name), ['Beyaz Grup', 'Kırmızı Grup', 'Diğer']);
  assert.deepEqual(g[1].rows.map((r) => [r.rank, r.name]), [[1, 'B1'], [2, 'B2']]);
  assert.ok(g.every((x) => !/^\d+\. Grup$/.test(x.name)));
  // grup bilgisi hiç yoksa eski davranış: numaralı bölme
  assert.deepEqual(parseTsdbTable({ table }, { ligId: 'tff.2', grupOf: () => '' }).map((x) => x.name), ['1. Grup', '2. Grup', '3. Grup', '4. Grup']);
});

test('2. Lig tablosu: TheSportsDB gerçek yanıtı — satırlar sıraya göre iç içe gelir, grup strGroup alanından okunur', () => {
  const r = (rank, name, pts, grp, p = '13') => satir(rank, name, pts, { strGroup: grp, intPlayed: p });
  const table = [
    r(1, 'Muşspor', 32, 'Lig B: White Group'),
    r(1, '52 Orduspor', 30, 'Lig B: Red Group'),
    r(2, 'Aliağa', 32, 'Lig B: White Group', '14'),
    r(2, 'Erzincanspor', 27, 'Lig B: Red Group'),
    r(3, 'Elazığspor', 30, 'Lig B: White Group'),
  ];
  const g = parseTsdbTable({ table }, { ligId: 'tff.2' });
  assert.deepEqual(g.map((x) => x.name), ['Beyaz Grup', 'Kırmızı Grup']);
  assert.deepEqual(g[0].rows.map((x) => [x.rank, x.name, x.pts]), [[1, 'Muşspor', 32], [2, 'Aliağa', 32], [3, 'Elazığspor', 30]]);
  assert.deepEqual(g[1].rows.map((x) => [x.rank, x.name]), [[1, '52 Orduspor'], [2, 'Erzincanspor']]);
  assert.equal(g[0].rows.length, 3);
  // strGroup olmayan satır bilinen takım haritasına bakar, o da yoksa “Diğer”
  const k = parseTsdbTable({ table: [r(1, 'A', 30, 'Lig B: White Group'), satir(1, 'B', 29), satir(2, 'C', 28)] }, { ligId: 'tff.2', grupOf: (n) => (n === 'B' ? 'kirmizi' : '') });
  assert.deepEqual(k.map((x) => x.name), ['Beyaz Grup', 'Kırmızı Grup', 'Diğer']);
  // Türkçe grup adı da tanınır
  assert.deepEqual(parseTsdbTable({ table: [r(1, 'A', 30, '2. Lig Kırmızı Grup')] }, { ligId: 'tff.2' }).map((x) => x.name), ['Kırmızı Grup']);
});

test('yedekBolunmus: yalnız gruplu ligde “N. Grup” adlı tablo güvenilmez sayılır', () => {
  assert.equal(yedekBolunmus('tff.2', [{ name: '1. Grup' }, { name: '2. Grup' }]), true);
  assert.equal(yedekBolunmus('tff.2', [{ name: 'Beyaz Grup' }, { name: 'Kırmızı Grup' }]), false);
  assert.equal(yedekBolunmus('tff.1', [{ name: '1. Grup' }]), false);
  assert.equal(yedekBolunmus('tff.2', []), false);
});

test('grupHaritasi: önceki oturumdan öğrenilen takımlar tohum olur; yüklü maçlar onları geçersiz kılar', () => {
  const now = Date.UTC(2026, 10, 29, 6);
  const ms = parseLiveScore(ls('2nd Lig: Red Group', [ev('2', 'Karaman FK', 'Bursaspor')]), { now });
  const f = grupHaritasi(ms, 'tff.2', { ...grupHaritasi(parseLiveScore(ls('2nd Lig: White Group', [ev('1', 'Isparta 32 Spor', 'Kirklarelispor')]), { now }), 'tff.2').ogrenilen() });
  assert.equal(f('Isparta 32 Spor'), 'beyaz', 'kayıtlı eşleşme');
  assert.equal(f('Karaman FK'), 'kirmizi', 'yüklü maç');
  assert.equal(grupHaritasi([], 'tff.2', { x: 'yok-grup' }).ogrenilen().x, undefined, 'geçersiz grup kimliği alınmaz');
});

test('loadStandings: LiveScore alınamazsa TFF ligleri TheSportsDB’den; ikinci adres yedek; boşsa ayrıntılı hata', async () => {
  const urls = [];
  const net = {
    json: async (u) => {
      if (u.includes('livescore')) throw new Error('HTTP 404');
      urls.push(u);
      return urls.length === 1 ? { table: null } : { table: [satir(1, 'Erzurumspor', 33)] };
    },
  };
  const g = await loadTsdbStandings({ net, slug: 'tff.1', now: Date.UTC(2026, 10, 29), hosts: ['https://a.test/api', 'https://b.test/api'] });
  assert.equal(g[0].rows[0].name, 'Erzurumspor');
  assert.match(urls[0], /lookuptable\.php\?l=4676&s=2026-2027$/);
  assert.equal(urls.length, 2);
  assert.match(tsdbTableUrls('tff.2', '2026-2027')[0], /l=4679/);
  await assert.rejects(loadStandings({ net: { json: async () => ({}) }, slug: 'tff.2' }), (e) => e.message === 'Puan durumu alınamadı' && /^tff\.2: LiveScore: beyaz: tablo verisi boş; kirmizi: tablo verisi boş; TheSportsDB: tff\.2: tablo verisi boş$/.test(e.detail));
});

test('Puan durumu sayfası lig sırası: Süper Lig, 1. Lig, 2. Lig, ardından ESPN ligleri (webOS listesi aynı kalır)', () => {
  assert.deepEqual(TABLE_LEAGUES_ALL.slice(0, 4).map((l) => l.id), ['tur.1', 'tff.1', 'tff.2', 'eng.1']);
  assert.equal(TABLE_LEAGUES.length, 9);
});

test('Logo dizini: başka maçta ya da tabloda görülen logo, logosuz kaynağın aynı takımına uygulanır', () => {
  const ix = makeLogoIndex();
  ix.learn('Fenerbahçe', 'https://cdn.example/fb.png');
  ix.learn('Bodrum FK', 'javascript:x');
  ix.learn('', 'https://cdn.example/none.png');
  assert.equal(ix.find('Fenerbahçe'), 'https://cdn.example/fb.png');
  assert.equal(ix.find('Fenerbahce'), 'https://cdn.example/fb.png');
  assert.equal(ix.find('Bodrum FK'), '');
  assert.equal(ix.find('Başka Takım'), '');
  assert.equal(ix.find(''), '');
});
