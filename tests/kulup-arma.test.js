// Adı/arması değişmiş kulüp: eski adla gelen kayıt güncel ad ve armayla gösterilir, iki yazım aynı takım sayılır
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { teamLabel, teamKeys, clubLogo } from '../www/js/sports.js';
import { sideLogo } from '../www/js/sports-logos.js';

const ARMA = 'img/kulup/erzurumspor-fk.png';

test('Erzurum BB ile Erzurumspor FK aynı kulüp: güncel ad ve arma', () => {
  for (const n of ['Erzurum BB', 'Erzurumspor FK', 'BB Erzurumspor', 'Erzurumspor', 'Erzurum FK', 'Erzurumspor F.K.', 'Erzurum Büyükşehir Belediyespor', 'ERZURUM BB']) {
    assert.equal(teamLabel(n), 'Erzurumspor FK', n);
    assert.equal(clubLogo(n), ARMA, n);
  }
  const a = teamKeys('Erzurum BB').strong;
  assert.ok([...teamKeys('Erzurumspor FK').strong].some((k) => a.has(k)), 'iki yazım eşleşir');
  // kaynak eski armayı verse de güncel arma
  assert.equal(sideLogo({ name: 'Erzurum BB', logo: 'https://a.espncdn.com/eski.png' }, { name: 'Kasımpaşa' }).src, ARMA);
  assert.equal(sideLogo({ name: 'Erzurumspor FK', logo: '' }, { name: 'Kasımpaşa' }).src, ARMA);
  // başka kulüpler değişmez
  assert.equal(teamLabel('Kasimpasa'), 'Kasimpasa');
  assert.equal(clubLogo('Kasimpasa'), '');
});

test('arma uygulamanın içinde: dosya var', async () => {
  const { existsSync } = await import('node:fs');
  assert.ok(existsSync(new URL('../www/' + ARMA, import.meta.url)));
});

test('sözlükteki kulüp kimliğiyle de güncel arma', async () => {
  const { setClubDict } = await import('../www/js/sports.js');
  setClubDict({ v: 1, k: { 'erzurum buyuksehir bld': 0 }, c: [['Q2426819', 'Erzurumspor FK', '', '']] });
  assert.equal(clubLogo('Erzurum Buyuksehir Bld.'), ARMA);
  setClubDict({ v: 1, k: {}, c: [] });
});

