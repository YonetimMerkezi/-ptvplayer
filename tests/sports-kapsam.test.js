// Maç listesinin kapsamı: önemli ligler ve turnuvalar
import test from 'node:test';
import assert from 'node:assert/strict';
import { isImportant } from '../www/js/sports-kapsam.js';

const m = (lgName, grp, extra = {}) => ({ lg: 'ls:x', lgName, grp, src: 'ls', home: { name: 'A' }, away: { name: 'B' }, ...extra });

test('ESPN ligleri girer; milli hazırlık maçı yalnız Türkiye oynuyorsa', () => {
  assert.ok(isImportant({ lg: 'eng.1', home: { name: 'A' }, away: { name: 'B' } }));
  assert.ok(!isImportant({ lg: 'fifa.friendly', home: { name: 'Brazil' }, away: { name: 'Japan' } }));
  assert.ok(isImportant({ lg: 'fifa.friendly', home: { name: 'Türkiye' }, away: { name: 'Japan' } }));
});

test('Türkiye: resmî ligler ve kupa girer, amatör ligler girmez', () => {
  for (const n of ['Türkiye · Süper Lig', 'Türkiye · 1. Lig', 'Türkiye · 2. Lig · Beyaz Grup', 'Türkiye · 3. Lig · 4. Grup', 'Türkiye · Türkiye Kupası', 'TFF 2. Lig']) assert.ok(isImportant(m(n, 'tr')), n);
  assert.ok(!isImportant(m('Türkiye · Bölgesel Amatör Lig', 'tr')));
});

test('Avrupa turnuvaları ve büyük milli turnuvalar girer; diğer kıtaların kulüp turnuvaları girmez', () => {
  for (const [n, g] of [
    ['Avrupa · UEFA Champions League', 'int'],
    ['UEFA Şampiyonlar Ligi', 'eu'],
    ['Europe · UEFA Europa Conference League', 'int'],
    ['UEFA Uluslar Ligi', 'int'],
    ['Dünya · World Cup Qualification Europe', 'int'],
    ['Dünya · World Cup Qualification South America', 'conmebol'],
    ['Copa America', 'conmebol'],
    ['Avrupa · European Championship Qualification', 'int'],
  ]) assert.ok(isImportant(m(n, g)), n);
  for (const [n, g] of [['CAF Champions League', 'caf'], ['AFC Champions League Elite', 'afc'], ['CONCACAF Nations League', 'concacaf'], ['Asya · Gulf Cup', 'afc']]) assert.ok(!isImportant(m(n, g)), n);
});

test('Ülke ligleri: yalnız seçili ülkelerin birinci ligleri ve büyük 5 ligin kupaları', () => {
  for (const n of [
    'İngiltere · Premier League', 'İngiltere · FA Cup', 'İngiltere · Carabao Cup', 'İspanya · LaLiga', 'İspanya · Copa del Rey', 'İtalya · Serie A', 'İtalya · Coppa Italia',
    'Almanya · Bundesliga', 'Almanya · DFB Pokal', 'Fransa · Ligue 1', 'Hollanda · Eredivisie', 'Portekiz · Liga Portugal', 'Belçika · Pro League', 'İskoçya · Premiership',
    'Suudi Arabistan · Pro League',
  ]) assert.ok(isImportant(m(n, 'eu')), n);
  for (const n of [
    'İngiltere · Championship', 'İngiltere · Premier League 2', 'İngiltere · National League', 'Almanya · 2. Bundesliga', 'Avusturya · Bundesliga', 'Brezilya · Serie A',
    'Rusya · Premier League', 'İspanya · LaLiga 2', 'Fransa · Ligue 2', 'Yunanistan · Super League', 'Hungary · NB I', 'Portekiz · Liga Portugal 2',
  ]) assert.ok(!isImportant(m(n, 'eu')), n);
});

test('API-Football ve yayın akışı yazımları', () => {
  assert.ok(isImportant({ lg: 'af:39', lgName: 'İngiltere · Premier League', grp: 'eu', src: 'af' }));
  assert.ok(isImportant({ lg: 'se:x', lgName: 'Premier Lig', grp: 'eu', src: 'se' }));
  assert.ok(isImportant({ lg: 'se:x', lgName: 'İspanya Kral Kupası Copa Del Rey', grp: 'eu', src: 'se' }));
  assert.ok(!isImportant({ lg: 'se:x', lgName: 'Rusya Premier Lig', grp: 'oth', src: 'se' }));
  assert.ok(isImportant({ lg: 'se:x', lgName: 'Hazırlık Maçı', grp: 'int', src: 'se', home: { name: 'Galatasaray' }, away: { name: 'X' } }), 'Türkiye’de yayınlanan hazırlık maçı');
  assert.ok(!isImportant(m('Dünya · Club Friendlies', 'int')));
});

test('ana sayfa maç kanalı: aynı adla birden çok aday ve rehber doğrulaması yoksa kanal seçilmez; rehberdeki maç programı kazanır', async () => {
  const { matchChannel } = await import('../www/js/home-futbol.js');
  const t = Date.UTC(2026, 11, 15, 19, 30);
  const m = { id: 'x', t, home: { name: 'Manchester City' }, away: { name: 'Bradford City' } };
  const items = [{ id: 'a', name: 'TR: S Sport Plus 1 SD' }, { id: 'b', name: 'TR: S Sport Plus 2 SD' }];
  assert.deepEqual(matchChannel(m, { items, names: ['S Sport Plus'] }), { name: 'S Sport Plus', id: '' });
  const epg = () => [
    { id: 'a', p: { s: t - 10 * 60e3, e: t + 110 * 60e3, t: 'EuroLeague: Valencia - Dubai' } },
    { id: 'b', p: { s: t - 5 * 60e3, e: t + 115 * 60e3, t: 'Manchester City - Bradford City' } },
  ];
  assert.equal(matchChannel(m, { items, names: ['S Sport Plus'], epgBetween: epg }).id, 'b');
  assert.equal(matchChannel(m, { items: [items[1]], names: ['S Sport Plus'] }).id, 'b', 'tek aday');
});

test('patchLive: canlı maç günlük ESPN adresinden tazelenir (aralıklı yanıt önbellekte eski kalıyordu)', async () => {
  const { patchLive } = await import('../www/js/sports.js');
  const t = Date.UTC(2026, 11, 15, 20, 0);
  const ev = (state, detail) => ({ events: [{ id: '9', date: new Date(t).toISOString(), status: { type: { state, name: state === 'in' ? 'STATUS_HALFTIME' : 'STATUS_SCHEDULED', shortDetail: detail } }, competitions: [{ competitors: [{ homeAway: 'home', score: '2', team: { displayName: 'Manchester City' } }, { homeAway: 'away', score: '0', team: { displayName: 'Bradford City' } }] }] }] });
  const urls = [];
  const net = { json: async (u) => (urls.push(u), ev('in', 'HT')) };
  const old = { id: 'eng.1:9', lg: 'eng.1', t, state: 'in', text: "37'", home: { name: 'Manchester City', score: 2 }, away: { name: 'Bradford City', score: 0 } };
  const out = await patchLive({ net, matches: [old], now: t + 50 * 60e3, base: 'https://x/' });
  assert.equal(urls[0], 'https://x/eng.1/scoreboard?dates=20261215');
  assert.equal(out[0].text, 'Devre arası');
  const none = await patchLive({ net, matches: [{ ...old, state: 'post' }], now: t, base: 'https://x/' });
  assert.equal(urls.length, 1, 'canlı maç yoksa istek yok');
  assert.equal(none[0].state, 'post');
});

test('patchLiveLs: canlı LiveScore maçı küçük skor tablosundan güncellenir; biten maç MS olur', async () => {
  const { patchLiveLs } = await import('../www/js/sports-ls.js');
  const now = Date.UTC(2026, 11, 15, 21, 55);
  const urls = [];
  const net = { json: async (u) => (urls.push(u), { Eps: 'FT', Tr1: '5', Tr2: '0' }) };
  const live = { id: 'ls:1:1925000', eid: '1925000', src: 'ls', t: now - 115 * 60e3, state: 'in', text: "70'", home: { name: 'Manchester City', score: 3 }, away: { name: 'Bradford City', score: 0 } };
  const done = { ...live, id: 'ls:1:1925001', eid: '1925001', state: 'post', text: 'MS' };
  const out = await patchLiveLs({ net, matches: [live, done], now, hosts: ['https://h'] });
  assert.equal(urls.length, 1, 'yalnız canlı maç sorulur');
  assert.match(urls[0], /scoreboard\/soccer\/1925000/);
  assert.equal(out[0].state, 'post');
  assert.equal(out[0].text, 'MS');
  assert.equal(out[0].home.score, 5);
  assert.equal(out[1], done);
});
