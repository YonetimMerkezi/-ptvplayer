// Biten maç "16:00" olarak kalıyordu (Amedspor – Alanyaspor): (1) kaynaklarda farklı yazılan takım adı birleşmiyordu (ESPN "Amed SFK", yayın akışı "Amedspor"),
// (2) listede eski kalan "başlamadı" maç kalkıştan 1 dk sonra yenileme istemiyordu, (3) hafta listesinde iki kopyadan kanallı ama skorsuz olan seçiliyordu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sameTeam, collapseDuplicates } from '../www/js/sports-ls.js';
import { mergeSe, seInfoFor } from '../www/js/sports-se.js';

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
  // src:'se'/'tsdb' (yayın sitesinden gelip henüz LiveScore/Mackolik karşılığı bulunamamış) maçlar da dahildir: ilk denemede
  // ağ hatasıyla eşleşemediyse, ayrıntı sayfası gibi liste de kalkıştan sonraki 3 saat boyunca yeniden dener.
  assert.match(ui, /const lsLiveDay = \(d\) => matchesOnDay\(matches, d\)\.some\(\(m\) => \(m\.src === 'ls' \|\| m\.src === 'mk' \|\| m\.src === 'se' \|\| m\.src === 'tsdb'\) && \(m\.state === 'in' \|\| bayatMi\(m\)\)\);/);
  assert.match(ui, /const soon = matches\.some\(\(m\) => bayatMi\(m\)\);/);
  assert.doesNotMatch(ui, /m\.t - now\(\) > -60e3/, 'eski 1 dakikalık pencere kalmadı');
});

test('hafta listesi: aynı maçın iki kopyasında skoru/durumu olan kalır, kanal öbüründen alınır', () => {
  const lig = ui.slice(ui.indexOf('function drawLigNow()'), ui.indexOf('if (gruplu(lg) && grup && grupBilinir()) rows ='));
  assert.match(lig, /const ileri = \(x\) => \(x\.state === 'in' \|\| x\.state === 'post' \? 1 : 0\);/);
  assert.match(lig, /tvFor\.set\(kal\.id, tvFor\.get\(at\.id\)\);/);
  assert.match(lig, /rows\[i\] = kal;/);
});

// Düzeltme takıma özel değildir: aynı saatte bir takım zaten eşleşiyorsa öbürü aynı kulüptür (bir takım aynı anda iki maç oynayamaz); ad benzerliği (≥4 harf) yeter.
test('genel kural: aynı saat + bir takım aynı + öbürünün adı benzer → tek maç (Amed\'e özel değil)', () => {
  const sk = (ad, ek) => mac('x' + ad, ek, ad, 'Alanyaspor');
  for (const [a, b] of [['Bolu Belediyespor', 'Boluspor'], ['Amed SFK', 'Amedspor'], ['Menemen FK', 'Menemenspor'], ['Kepez Belediyespor', 'Kepezspor']]) {
    assert.equal(collapseDuplicates([sk(a, undefined), sk(b, 'ls')]).length, 1, `${a} / ${b}`);
    const row = { id: 7, t: T, title: `${b} - Alanyaspor Süper Lig`, teams: [b, 'Alanyaspor'], comp: 'Süper Lig', channels: ['beIN Sports 1'], logos: {} };
    assert.equal(mergeSe([sk(a, undefined)], [row]).length, 1, `mergeSe ${a} / ${b}`);
    assert.deepEqual(seInfoFor(sk(a, undefined), [row]).channels, ['beIN Sports 1'], `kanal ${a} / ${b}`);
  }
});

test('genel kural sınırları: aynı saatte bir takım iki maç oynayamaz (rakip farklı yazılsa da tek maç); saat uzaksa ya da kadın/genç işareti farklıysa ayrı maç kalır', () => {
  const sk = (ad, ek = {}) => mac('y' + ad, 'ls', ad, 'Alanyaspor', ek);
  assert.equal(collapseDuplicates([sk('Bolu Belediyespor'), sk('Hatayspor', { src: 'mk' })]).length, 1, 'aynı saatte Alanyaspor: rakip adı hiç benzemese de tek maç');
  assert.equal(collapseDuplicates([mac('r1', 'ls', 'Dagenham & Redbridge', 'Chelmsford City'), mac('r2', 'ls', 'Hashtag United', 'Redbridge')]).length, 2, 'aynı kaynağın iki kaydı benzer adlı iki ayrı maçtır');
  assert.equal(collapseDuplicates([sk('Bolu Belediyespor'), sk('Hatayspor', { t: T + 20 * 60000 })]).length, 2, 'başlama saati 10 dakikadan çok farklı ve rakip benzemiyor: ayrı');
  assert.equal(collapseDuplicates([sk('Bolu Belediyespor'), sk('Boluspor', { t: T + 3 * 3600e3 })]).length, 2, 'saatler uzak');
  assert.equal(collapseDuplicates([sk('Bolu Belediyespor'), sk('Boluspor W')]).length, 2, 'kadın takımı ayrı');
  const row = { id: 8, t: T, title: 'Hatayspor - Alanyaspor Süper Lig', teams: ['Hatayspor', 'Alanyaspor'], comp: 'Süper Lig', channels: [], logos: {} };
  const row2 = { ...row, t: T + 3 * 3600e3, title: 'Hatayspor - Alanyaspor Süper Lig' };
  assert.equal(mergeSe([sk('Bolu Belediyespor')], [row2]).length, 2, 'yayın satırı başka saatteki maç');
});

test('maçlar sayfası: Mackolik artık yalnız LiveScore tamamen başarısız olduğunda değil, her seferinde de denenir (ör. TFF 3. Lig LiveScore\'da hiç yok)', () => {
  // Gerçek örnek: Bucaspor-Eskişehirspor, Karşıyaka-Akşehirspor (TFF 3. Lig) LiveScore'un o günkü yanıtında hiç yoktu (lig kapsam dışı),
  // ama LiveScore isteği ağ olarak başarılıydı; eskiden bu durumda Mackolik hiç denenmiyor, bu maçlar skorsuz kalıyordu.
  assert.match(ui, /const af = lsOk \? \[\] : await loadFiksturDay\(\{ net, dayMs: d, now: now\(\) \}\)\.then\(\(r\) => r\.matches, \(\) => \[\]\);/);
  assert.doesNotMatch(ui, /if \(!lsOk\) \{\s*\n\s*\/\/ Yedekler: Mackolik/, 'Mackolik artık yalnız !lsOk koşuluna bağlı değil');
});

test('maçlar sayfası: recompute LiveScore ve Mackolik günlük listelerini birlikte kullanır (yalnız birini değil)', () => {
  assert.match(ui, /if \(l\) ls\.push\(\.\.\.l\.matches\);/);
  assert.match(ui, /if \(k\) ls\.push\(\.\.\.k\.matches\);/);
});
