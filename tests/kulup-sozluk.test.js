import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setClubDict, clubOf, teamKeys, teamPhrases, findPrograms } from '../www/js/sports.js';
import { sameTeam } from '../www/js/sports-ls.js';
import { keysOf, keyOk } from '../scripts/veri-derle.mjs';

const dict = () => {
  const c = [['Q190480', 'Crvena zvezda', 'https://commons.example/zvezda.png', ''], ['Q2001', 'Shakhtar Donetsk', '', 'https://r2.thesportsdb.com/s.png']];
  const k = {};
  for (const n of ['Crvena zvezda', 'Red Star Belgrade', 'Kızılyıldız', 'FK Crvena zvezda']) for (const key of keysOf(n)) k[key] = 0;
  for (const n of ['Shakhtar Donetsk', 'Şahtar Donetsk', 'FC Shakhtar Donetsk']) for (const key of keysOf(n)) k[key] = 1;
  return { v: 1, at: 1, k, c };
};

test('kulüp sözlüğü: farklı dillerdeki adlar aynı kulüp kimliğine bağlanır; eşitlik, rehber araması ve logo sözlükten', () => {
  assert.equal(sameTeam('Kızılyıldız', 'Crvena zvezda'), false, 'sözlük yokken bilinmez');
  assert.ok(setClubDict(dict()));
  assert.equal(clubOf('Red Star Belgrade').id, 'Q190480');
  assert.equal(clubOf('Şahtar Donetsk').badge, 'https://r2.thesportsdb.com/s.png');
  assert.ok(teamKeys('Kızılyıldız').strong.has('#Q190480'));
  assert.equal(sameTeam('Kızılyıldız', 'Crvena zvezda'), true, 'sözlük gelince önbellek temizlenir, eşleşir');
  assert.ok(teamPhrases('Crvena zvezda').includes('kizilyildiz'), 'rehber başlığındaki Türkçe ad tanınır');
  const T = Date.UTC(2026, 11, 10, 17, 45);
  const hits = [{ id: 'trt', p: { s: T - 10 * 60e3, e: T + 110 * 60e3, t: 'Kızılyıldız - Şahtar Donetsk', d: '' } }];
  assert.equal(findPrograms({ t: T, home: { name: 'Crvena zvezda' }, away: { name: 'Shakhtar Donetsk' } }, hits).length, 1);
  assert.equal(clubOf('Galatasaray'), null);
});

test('sözlük anahtarları: şehir ve genel sözcükler tek başına anahtar olmaz', () => {
  assert.equal(keyOk('istanbul'), false);
  assert.equal(keyOk('united'), false);
  assert.equal(keyOk('manchester united'), true, 'şehir + ayırt edici sözcük geçerli');
  assert.equal(keyOk('united city'), false, 'yalnız genel sözcükler');
  assert.ok(keysOf('Manchester United F.C.').has('manchester united'), 'noktalı kısaltma atılır');
  assert.equal(keyOk('kizilyildiz'), true);
  assert.equal(keyOk('napoli'), true, 'kulübün yaygın kısa adı olan şehir');
  assert.equal(keyOk('lazio'), true);
  assert.equal(keyOk('inter'), false, 'Inter Milan / Inter Miami');
  assert.ok(keysOf('Galatasaray Spor Kulübü').has('galatasaray'));
  assert.ok(!keysOf('İstanbul').size);
});

test('bağlantı: sözlük açılışta, spor ekranında ve Bugün TV’de yüklenir; iş akışı her gün veri-data dalına yazar', () => {
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  const sp = readFileSync(new URL('../www/js/sports-ui.js', import.meta.url), 'utf8');
  const yml = readFileSync(new URL('../.github/workflows/veri-derle.yml', import.meta.url), 'utf8');
  assert.match(app, /import\('\.\/sports\.js'\)\)\.then\(\(m\) => m\.loadClubDict\(\{ net, cache: store\.cache \}\)\)/);
  assert.match(sp, /loadClubDict\(\{ net, cache: store && store\.cache \}\)\.then\(\(ok\) => \{\n\s+if \(!ok \|\| !root\.isConnected \|\| !matches\.length\) return;\n\s+recompute\(\);\n\s+matchChannels\(\);/);
  assert.match(yml, /git push -f [^\n]* veri-data/);
  assert.match(yml, /API_FOOTBALL_KEY: \$\{\{ secrets\.API_FOOTBALL_KEY \}\}/);
});
