// Adı/arması değişmiş kulüp: eski adla gelen kayıt güncel ad ve armayla gösterilir, iki yazım aynı takım sayılır
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { teamLabel, teamKeys, clubLogo } from '../www/js/sports.js';
import { sideLogo } from '../www/js/sports-logos.js';

const ARMA = 'https://erzurumsporfk.org/wp-content/uploads/2025/08/cropped-erzurumsporfklogo-270x270.png';

test('Erzurum BB ile Erzurumspor FK aynı kulüp: güncel ad ve arma', () => {
  for (const n of ['Erzurum BB', 'Erzurumspor FK', 'BB Erzurumspor', 'Erzurumspor']) {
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
