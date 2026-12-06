import test from 'node:test';
import assert from 'node:assert/strict';
import { trNamesQuery, parseTrNames, loadTrNames, WDQS, BATCH, API_MAX } from '../www/js/tr-names.js';

const row = (imdb, label, alias, orig) => ({ imdb: { value: imdb }, ...(label ? { label: { value: label } } : {}), ...(alias ? { alias: { value: alias } } : {}), ...(orig ? { orig: { value: orig } } : {}) });
const mem = () => { const m = new Map(); return { m, get: async (k) => m.get(k) ?? null, set: async (k, v) => void m.set(k, v) }; };

test('SPARQL sorgusu: kimlikler VALUES içinde, Türkçe etiket, Türkçe özgün ad (P1476) ve takma ad', () => {
  const q = trNamesQuery(['tt0383574', 'tt0325980']);
  assert.match(q, /VALUES \?imdb \{ "tt0383574" "tt0325980" \}/);
  assert.match(q, /wdt:P345 \?imdb/);
  assert.match(q, /FILTER\(LANG\(\?label\) = "tr"\)/);
  assert.match(q, /wdt:P1476 \?orig \. FILTER\(LANG\(\?orig\) = "tr"\)/);
  assert.match(q, /skos:altLabel/);
});

test('sonuç ayrıştırma: etiket + takma adlar tekrarsız toplanır; bozuk satır yoksayılır', () => {
  const m = parseTrNames({ results: { bindings: [row('tt1', 'Ölü Gelin', 'Tim Burton’s Ölü Gelin'), row('tt1', 'Ölü Gelin', 'Cesetler Gelini'), row('tt2'), { imdb: { value: 'kötü' } }, row('tt3', ' Hero ')] } });
  assert.deepEqual(m.get('tt1'), { names: ['Ölü Gelin', 'Tim Burton’s Ölü Gelin', 'Cesetler Gelini'], title: 'Ölü Gelin' });
  assert.deepEqual(m.get('tt2'), { names: [], title: '' }, 'Türkçe adı yok');
  assert.deepEqual(m.get('tt3'), { names: ['Hero'], title: 'Hero' });
  assert.equal(m.has('kötü'), false);
  assert.equal(parseTrNames(null).size, 0);
});

test('başlık: Türkçe özgün ad etiketten önce gelir; yalnız takma ad varsa başlık boş kalır (takma ad başlık olmaz)', () => {
  const m = parseTrNames({ results: { bindings: [
    row('tt1', 'Arog', 'A.R.O.G.', 'A.R.O.G'), row('tt1', 'Arog', 'Arog Filmi', 'A.R.O.G'),
    row('tt2', '', 'Kısa Ad'),
    row('tt3', '', '', 'Vizontele'),
    row('tt4', 'Başlangıç'),
  ] } });
  assert.equal(m.get('tt1').title, 'A.R.O.G', 'özgün ad etiketten önce');
  assert.deepEqual(m.get('tt1').names, ['Arog', 'A.R.O.G', 'A.R.O.G.', 'Arog Filmi'], 'eşleştirme için hepsi, tekrarsız');
  assert.deepEqual(m.get('tt2'), { names: ['Kısa Ad'], title: '' }, 'takma ad başlık olmaz');
  assert.equal(m.get('tt3').title, 'Vizontele', 'etiket yoksa özgün ad');
  assert.equal(m.get('tt4').title, 'Başlangıç', 'özgün ad yoksa Türkçe etiket');
});

test('yükleme: tek istekte toplu sorgu, sonuç kimlik başına önbelleğe yazılır; ikinci çağrı ağa gitmez', async () => {
  const cache = mem();
  const urls = [];
  const net = { json: async (u) => { urls.push(u); return { results: { bindings: [row('tt1', 'Ölü Gelin'), row('tt2')] } }; } };
  const a = await loadTrNames({ net, cache, ids: ['tt1', 'tt2', 'tt1', 'xx'] });
  assert.equal(urls.length, 1);
  assert.ok(urls[0].startsWith(WDQS + '?format=json&query='));
  assert.deepEqual(a.get('tt1'), { names: ['Ölü Gelin'], title: 'Ölü Gelin' });
  assert.deepEqual(a.get('tt2'), { names: [], title: '' });
  const b = await loadTrNames({ net, cache, ids: ['tt1', 'tt2'] });
  assert.equal(urls.length, 1, 'önbellekten');
  assert.deepEqual(b.get('tt1'), { names: ['Ölü Gelin'], title: 'Ölü Gelin' }, 'başlık da önbellekten gelir');
});

test('yükleme: ağ hatasında boş döner ve önbelleğe yazılmaz; kimlikler BATCH\'lik parçalara bölünür', async () => {
  const cache = mem();
  const bad = { json: async () => { throw new Error('ağ yok'); } };
  const r = await loadTrNames({ net: bad, cache, ids: ['tt1'] });
  assert.equal(r.size, 0);
  assert.equal(cache.m.size, 0);
  const ids = Array.from({ length: BATCH + 5 }, (_, i) => 'tt' + (100 + i));
  let calls = 0;
  const net = { json: async () => { calls += 1; return { results: { bindings: [] } }; } };
  await loadTrNames({ net, cache: null, ids });
  assert.equal(calls, 2);
});

test('yedek yol: SPARQL hizmeti hata verirse Wikidata API ile (haswbstatement + toplu etiket) Türkçe adlar bulunur ve önbelleğe yazılır', async () => {
  const cache = mem();
  const urls = [];
  const net = { json: async (u) => {
    urls.push(u);
    if (u.includes('query.wikidata.org')) throw new Error('503');
    if (u.includes('list=search')) return { query: { search: u.includes('tt1') ? [{ title: 'Q111' }] : [] } };
    return { entities: { Q111: { labels: { tr: { value: 'Ölü Gelin' } }, aliases: { tr: [{ value: 'Cesetler Gelini' }] } } } };
  } };
  const r = await loadTrNames({ net, cache, ids: ['tt1', 'tt2'] });
  assert.deepEqual(r.get('tt1'), { names: ['Ölü Gelin', 'Cesetler Gelini'], title: 'Ölü Gelin' });
  assert.deepEqual(r.get('tt2'), { names: [], title: '' }, 'Wikidata kaydı yok');
  assert.ok(urls.some((u) => /haswbstatement%3AP345%3Dtt1/.test(u)));
  assert.ok(urls.some((u) => u.includes('action=wbgetentities') && u.includes('ids=Q111')));
  assert.deepEqual(cache.m.get('tr-names:v2:tt1').names, ['Ölü Gelin', 'Cesetler Gelini']);
  assert.equal(cache.m.get('tr-names:v2:tt1').title, 'Ölü Gelin');
});

test('yedek yol: o da başarısız olursa boş döner, önbelleğe yazılmaz; API en çok API_MAX kimlik için denenir', async () => {
  const cache = mem();
  const dead = { json: async () => { throw new Error('ağ yok'); } };
  assert.equal((await loadTrNames({ net: dead, cache, ids: ['tt1'] })).size, 0);
  assert.equal(cache.m.size, 0);
  const ids = Array.from({ length: 30 }, (_, i) => 'tt' + (500 + i));
  let searches = 0;
  const net = { json: async (u) => { if (u.includes('query.wikidata.org')) throw new Error('x'); if (u.includes('list=search')) { searches += 1; return { query: { search: [] } }; } return { entities: {} }; } };
  await loadTrNames({ net, cache: null, ids });
  assert.equal(searches, API_MAX);
});
