import test from 'node:test';
import assert from 'node:assert/strict';
import { standingsUrls, parseStandings, loadStandings, TABLE_LEAGUES } from '../www/js/sports-table.js';

const stat = (name, value) => ({ name, value });
const entry = (name, rank, p, w, d, l, gd, pts, extra = {}) => ({
  team: { displayName: name, logos: [{ href: 'https://a.test/' + rank + '.png' }] },
  stats: [stat('rank', rank), stat('gamesPlayed', p), stat('wins', w), stat('ties', d), stat('losses', l), stat('pointDifferential', gd), stat('points', pts), stat('pointsFor', 99)],
  ...extra,
});
const SINGLE = {
  children: [{ name: 'Süper Lig', standings: { entries: [entry('Fenerbahçe', 2, 10, 7, 2, 1, 12, 23), entry('Galatasaray', 1, 10, 8, 1, 1, 15, 25), entry('Turkey', 3, 10, 5, 3, 2, 4, 18)] } }],
};

test('standingsUrls: apis/v2 önce, site/v2 yedek', () => {
  assert.deepEqual(standingsUrls('tur.1', 'https://site.api.espn.com/apis/site/v2/sports/soccer/'), [
    'https://site.api.espn.com/apis/v2/sports/soccer/tur.1/standings',
    'https://site.api.espn.com/apis/site/v2/sports/soccer/tur.1/standings',
  ]);
  assert.deepEqual(standingsUrls('x', 'http://h/'), ['http://h/x/standings']);
});

test('parseStandings: tek tablo, sıraya göre, istatistikler doğru okunur', () => {
  const g = parseStandings(SINGLE);
  assert.equal(g.length, 1);
  assert.equal(g[0].name, '');
  assert.deepEqual(g[0].rows.map((r) => r.name), ['Galatasaray', 'Fenerbahçe', 'Turkey']);
  const r = g[0].rows[0];
  assert.deepEqual([r.rank, r.p, r.w, r.d, r.l, r.gd, r.pts], [1, 10, 8, 1, 1, 15, 25]);
  assert.equal(r.logo, 'https://a.test/1.png');
  assert.equal(g[0].rows[2].label, 'Türkiye');
});

test('parseStandings: gruplar ayrı tablo olur ve adları korunur', () => {
  const g = parseStandings({ children: [{ name: 'Group A', standings: { entries: [entry('A', 1, 2, 2, 0, 0, 3, 6)] } }, { name: 'Group B', standings: { entries: [entry('B', 1, 2, 1, 1, 0, 1, 4)] } }] });
  assert.deepEqual(g.map((x) => x.name), ['Group A', 'Group B']);
});

test('parseStandings: sıra yoksa puana göre dizer; puan yoksa G/B’den hesaplar', () => {
  const e = (n, w, d, gd) => ({ team: { displayName: n }, stats: [stat('wins', w), stat('ties', d), stat('pointDifferential', gd)] });
  const g = parseStandings({ standings: { entries: [e('Küçük', 1, 1, 0), e('Büyük', 3, 0, 5)] } });
  assert.deepEqual(g[0].rows.map((r) => [r.name, r.rank, r.pts]), [['Büyük', 1, 9], ['Küçük', 2, 4]]);
});

test('parseStandings: bozuk yanıtlarda hata atmaz, boş döner', () => {
  for (const bad of [null, undefined, 5, 'x', {}, { children: [] }, { children: [{ standings: { entries: [null, {}, { team: {} }] } }] }]) {
    assert.deepEqual(parseStandings(bad), []);
  }
});

test('loadStandings: ilk adres boşsa ikinciyi dener; hiçbiri olmazsa ayrıntılı hata', async () => {
  const urls = [];
  const net = { json: async (u) => (urls.push(u), u.includes('/apis/v2/') ? { children: [] } : SINGLE) };
  const g = await loadStandings({ net, slug: 'tur.1' });
  assert.equal(g[0].rows.length, 3);
  assert.equal(urls.length, 2);
  const bad = { json: async () => { throw new Error('HTTP 404'); } };
  await assert.rejects(loadStandings({ net: bad, slug: 'eng.1' }), (e) => e.message === 'Puan durumu alınamadı' && e.detail === 'eng.1: HTTP 404');
});

test('TABLE_LEAGUES: tüm kimlikler LEAGUES içinde', () => {
  assert.equal(TABLE_LEAGUES.length, 9);
  assert.equal(TABLE_LEAGUES[0].id, 'tur.1');
});

// ---- LiveScore puan durumu (alt ligler için birinci kaynak) ----
import { parseLsTable, loadLsStandings, lsTabloUrls, LS_TABLO } from '../www/js/sports-table.js';

// Gerçek yanıttan (2nd-lig-white-group) kısaltılmış: Stages[].LeagueTable.L[].Tables[] içinde LTT 1 genel, 2 ev sahibi, 3 deplasman; takım alanı "team"
const lsRow = (rnk, id, nm, win, drw, lst, gf, ga, gd, pts, pld, img = 'enet/1.png') => ({ rnk, Tid: String(id), win, winn: String(win), wot: 0, Tnm: nm, lst, drw, gf, ga, gd, pts, ptsn: String(pts), pld, Img: img });
const LS_BEYAZ = {
  Stages: [
    {
      Sid: '25823',
      Snm: '2. Lig: White Group',
      Events: [{ Eid: '1' }],
      LeagueTable: {
        L: [
          {
            Tables: [
              { LTT: 1, team: [lsRow(1, 225854, 'Mus Spor', 10, 2, 1, 40, 15, 25, 32, 13, 'enet/874731.png'), lsRow(11, 4759, 'Ankaraspor', 5, 1, 8, 21, 23, -2, 16, 14), lsRow(12, 84681, 'Isparta 32 Spor', 4, 4, 6, 21, 23, -2, 16, 14), lsRow(17, 4693, 'Hatayspor', 1, 1, 12, 6, 33, -27, -2, 14)] },
              { LTT: 2, team: [lsRow(1, 99, 'Yalnız Evde', 7, 0, 0, 26, 6, 20, 21, 7)] },
              { LTT: 3, team: [lsRow(1, 98, 'Yalnız Deplasmanda', 6, 1, 0, 15, 3, 12, 19, 7)] },
            ],
          },
        ],
      },
    },
  ],
};

test('parseLsTable: yalnız genel tablo (LTT 1) alınır; sıra LiveScore’unkidir, alanlar doğru eşlenir', () => {
  const rows = parseLsTable(LS_BEYAZ);
  assert.deepEqual(rows.map((r) => r.name), ['Mus Spor', 'Ankaraspor', 'Isparta 32 Spor', 'Hatayspor']);
  const r = rows[0];
  assert.deepEqual([r.rank, r.p, r.w, r.d, r.l, r.gd, r.pts], [1, 13, 10, 2, 1, 25, 32]);
  assert.equal(r.logo, 'https://lsm-static-prod.livescore.com/medium/enet/874731.png');
  // eşit puan ve averajda LiveScore sırası korunur (Ankaraspor 11., Isparta 12.): yeniden sıralanmaz
  assert.deepEqual([rows[1].rank, rows[2].rank], [11, 12]);
  // puan silme cezası: eksi puan olduğu gibi gelir
  assert.equal(rows[3].pts, -2);
});

test('parseLsTable: bozuk yanıtlarda hata atmaz, boş döner', () => {
  for (const bad of [null, undefined, 5, 'x', {}, { Stages: [] }, { Stages: [{ LeagueTable: { L: [{ Tables: [{ LTT: 2, team: [lsRow(1, 1, 'A', 1, 0, 0, 1, 0, 1, 3, 1)] }] }] } }] }, { Stages: [{ LeagueTable: { L: [{ Tables: [{ LTT: 1, team: [null, {}, { Tnm: '' }] }] }] } }] }]) {
    assert.deepEqual(parseLsTable(bad), []);
  }
});

test('lsTabloUrls: aşama adresi, saat dilimi ve locale; doğrulanan cdn sunucusu önce', () => {
  const [a, b] = lsTabloUrls('turkey/2nd-lig-white-group', Date.UTC(2026, 10, 29, 9), ['https://prod-cdn-public-api.livescore.com', 'https://prod-public-api.livescore.com']);
  assert.match(a, /^https:\/\/prod-cdn-public-api\.livescore\.com\/v1\/api\/app\/stage\/soccer\/turkey\/2nd-lig-white-group\/-?[\d.]+\?locale=en$/);
  assert.ok(b.startsWith('https://prod-public-api.livescore.com/'));
  assert.deepEqual(LS_TABLO['tff.2'].map((x) => x.grup), ['beyaz', 'kirmizi']);
});

const LS_KIRMIZI = JSON.parse(JSON.stringify(LS_BEYAZ).replace('White Group', 'Red Group').replace('Mus Spor', 'Kırmızı Lider'));
const tsdbRow = (grp, rank, name, pts) => ({ strTeam: name, strGroup: grp, intRank: String(rank), intPlayed: '5', intWin: '1', intDraw: '1', intLoss: '1', intGoalDifference: '0', intPoints: String(pts) });
const TSDB_5 = { table: [tsdbRow('Lig B: White Group', 1, 'TSDB Beyaz', 9), tsdbRow('Lig B: Red Group', 1, 'TSDB Kırmızı', 9)] };
const lsNet = (opts = {}) => {
  const calls = [];
  return {
    calls,
    json: async (u) => {
      calls.push(u);
      if (u.includes('lookuptable.php')) {
        if (opts.tsdbHata) throw new Error('HTTP 429');
        return TSDB_5;
      }
      if (u.includes('2nd-lig-white-group')) {
        if (opts.beyazHata) throw new Error('HTTP 404');
        return LS_BEYAZ;
      }
      if (u.includes('2nd-lig-red-group')) {
        if (opts.kirmiziHata) throw new Error('HTTP 404');
        return LS_KIRMIZI;
      }
      throw new Error('beklenmeyen adres ' + u);
    },
  };
};

test('loadStandings tff.2: iki grup da LiveScore’dan gelirse TheSportsDB’ye hiç gidilmez', async () => {
  const net = lsNet();
  const g = await loadStandings({ net, slug: 'tff.2', now: Date.UTC(2026, 10, 29, 9) });
  assert.deepEqual(g.map((x) => x.name), ['Beyaz Grup', 'Kırmızı Grup']);
  assert.equal(g[0].rows[0].name, 'Mus Spor');
  assert.equal(g[1].rows[0].name, 'Kırmızı Lider');
  assert.ok(!net.calls.some((u) => u.includes('lookuptable.php')));
});

test('loadStandings tff.2: Kırmızı Grup adresi çalışmazsa o grup TheSportsDB’den tamamlanır, Beyaz LiveScore’da kalır', async () => {
  const g = await loadStandings({ net: lsNet({ kirmiziHata: true }), slug: 'tff.2', now: Date.UTC(2026, 10, 29, 9) });
  assert.deepEqual(g.map((x) => x.name), ['Beyaz Grup', 'Kırmızı Grup']);
  assert.equal(g[0].rows[0].name, 'Mus Spor');
  assert.equal(g[1].rows[0].name, 'TSDB Kırmızı');
});

test('loadStandings tff.2: LiveScore tümüyle başarısızsa TheSportsDB tablosu gelir', async () => {
  const g = await loadStandings({ net: lsNet({ beyazHata: true, kirmiziHata: true }), slug: 'tff.2', now: Date.UTC(2026, 10, 29, 9) });
  assert.deepEqual(g.map((x) => x.name), ['Beyaz Grup', 'Kırmızı Grup']);
  assert.equal(g[0].rows[0].name, 'TSDB Beyaz');
});

test('loadStandings tff.2: iki kaynak da başarısızsa hata ikisinin nedenini birlikte yazar; yalnız TheSportsDB bozuksa LiveScore gösterilir', async () => {
  await assert.rejects(loadStandings({ net: lsNet({ beyazHata: true, kirmiziHata: true, tsdbHata: true }), slug: 'tff.2', now: Date.UTC(2026, 10, 29, 9) }), (e) => e.message === 'Puan durumu alınamadı' && /LiveScore: beyaz: HTTP 404.*TheSportsDB: .*HTTP 429/.test(e.detail));
  const g = await loadStandings({ net: lsNet({ kirmiziHata: true, tsdbHata: true }), slug: 'tff.2', now: Date.UTC(2026, 10, 29, 9) });
  assert.deepEqual(g.map((x) => x.name), ['Beyaz Grup']);
});

test('loadStandings tff.1: tablo LiveScore’un 1. Lig aşamasından (tüm takımlar), TheSportsDB’ye (5 satır) gidilmez; LiveScore çalışmazsa TheSportsDB', async () => {
  assert.deepEqual(LS_TABLO['tff.1'].map((x) => x.yol), ['turkey/1st-lig']);
  const ls = { calls: [], json: async function (u) { this.calls.push(u); if (u.includes('/turkey/1st-lig/')) return LS_BEYAZ; throw new Error('beklenmeyen adres ' + u); } };
  const g = await loadStandings({ net: ls, slug: 'tff.1', now: Date.UTC(2026, 10, 29, 9) });
  assert.equal(g.length, 1);
  assert.equal(g[0].name, '', 'tek tablo: grup başlığı yok');
  assert.equal(g[0].rows[0].name, 'Mus Spor');
  assert.equal(g[0].rows.length, parseLsTable(LS_BEYAZ).length);
  assert.ok(!ls.calls.some((u) => u.includes('lookuptable.php')));
  const net = { calls: [], json: async function (u) { this.calls.push(u); if (u.includes('livescore')) throw new Error('HTTP 404'); return { table: [tsdbRow('', 1, 'Birinci', 9), tsdbRow('', 2, 'İkinci', 7)] }; } };
  const y = await loadStandings({ net, slug: 'tff.1', now: Date.UTC(2026, 10, 29, 9) });
  assert.equal(y[0].rows[0].name, 'Birinci');
});
