// Biten maç "16:00" olarak kalıyordu (Amedspor – Alanyaspor): (1) kaynaklarda farklı yazılan takım adı birleşmiyordu (ESPN "Amed SFK", yayın akışı "Amedspor"),
// (2) listede eski kalan "başlamadı" maç kalkıştan 1 dk sonra yenileme istemiyordu, (3) hafta listesinde iki kopyadan kanallı ama skorsuz olan seçiliyordu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sameTeam, collapseDuplicates } from '../www/js/sports-ls.js';

const ui = readFileSync(new URL('../www/js/sports-ui.js', import.meta.url), 'utf8');
const T = Date.parse('2026-12-05T16:00:00+03:00');
const mac = (id, src, h, a, ek = {}) => ({ id, src, t: T, state: 'post', lg: 'tur.1', home: { name: h, label: h, score: 1 }, away: { name: a, label: a, score: 1 }, ...ek });

test('Amed SFK / Amedspor / Amed SK / Amed aynı takımdır; iki kaynaktaki kopya tek maça iner (ESPN kalır)', () => {
  for (const ad of ['Amedspor', 'Amed SK', 'Amed']) assert.ok(sameTeam('Amed SFK', ad), ad);
  assert.ok(!sameTeam('Amed SFK', 'Alanyaspor'));
  const out = collapseDuplicates([mac('e1', undefined, 'Amed SFK', 'Alanyaspor'), mac('ls:9', 'ls', 'Amedspor', 'Alanyaspor', { state: 'pre', home: { name: 'Amedspor', label: 'Amedspor', score: null }, away: { name: 'Alanyaspor', label: 'Alanyaspor', score: null } })]);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'e1');
  assert.equal(out[0].home.score, 1);
});

test('başlamış olması gereken ama "başlamadı" görünen maç: dakikalık yenileme ve LiveScore günü bunu ister (3 saate kadar)', () => {
  assert.match(ui, /const BAYAT_MS = 3 \* 3600e3;/);
  assert.match(ui, /const bayatMi = \(m\) => m\.state === 'pre' && !m\.off && m\.t - now\(\) < 10 \* 60e3 && m\.t - now\(\) > -BAYAT_MS;/);
  assert.match(ui, /const lsLiveDay = \(d\) => matchesOnDay\(matches, d\)\.some\(\(m\) => \(m\.src === 'ls' \|\| m\.src === 'mk'\) && \(m\.state === 'in' \|\| bayatMi\(m\)\)\);/);
  assert.match(ui, /const soon = matches\.some\(\(m\) => m\.src !== 'se' && bayatMi\(m\)\);/);
  assert.doesNotMatch(ui, /m\.t - now\(\) > -60e3/, 'eski 1 dakikalık pencere kalmadı');
});

test('hafta listesi: aynı maçın iki kopyasında skoru/durumu olan kalır, kanal öbüründen alınır', () => {
  const lig = ui.slice(ui.indexOf('function drawLigNow()'), ui.indexOf('if (gruplu(lg) && grup && grupBilinir()) rows ='));
  assert.match(lig, /const ileri = \(x\) => \(x\.state === 'in' \|\| x\.state === 'post' \? 1 : 0\);/);
  assert.match(lig, /tvFor\.set\(kal\.id, tvFor\.get\(at\.id\)\);/);
  assert.match(lig, /rows\[i\] = kal;/);
});
