import test from 'node:test';
import assert from 'node:assert/strict';
import { CAT_SORTS, normalizeCatSort, newestOfGroups, sortGroups, arrange, emptyPrefs, groupKey } from '../www/js/cats.js';

const G = [
  { name: 'Komedi', count: 30 },
  { name: 'Aksiyon', count: 120 },
  { name: 'Dram', count: 75 },
  { name: 'Çocuk', count: 75 },
];

test('normalizeCatSort: bilinmeyen değer varsayılana düşer', () => {
  assert.equal(normalizeCatSort('az'), 'az');
  assert.equal(normalizeCatSort('x'), 'default');
  assert.equal(normalizeCatSort(undefined), 'default');
  assert.ok(CAT_SORTS.every(([k, l]) => k && l));
});

test('sortGroups: varsayılan girdiyi aynen döndürür; A→Z Türkçe sıralar, Z→A tersi', () => {
  assert.equal(sortGroups(G, 'default'), G);
  assert.deepEqual(sortGroups(G, 'az').map((g) => g.name), ['Aksiyon', 'Çocuk', 'Dram', 'Komedi']);
  assert.deepEqual(sortGroups(G, 'za').map((g) => g.name), ['Komedi', 'Dram', 'Çocuk', 'Aksiyon']);
  assert.deepEqual(G.map((g) => g.name), ['Komedi', 'Aksiyon', 'Dram', 'Çocuk']); // girdi bozulmaz
});

test('sortGroups: içerik sayısı çoktan aza, eşitlikte ilk sıra korunur', () => {
  assert.deepEqual(sortGroups(G, 'count').map((g) => g.name), ['Aksiyon', 'Dram', 'Çocuk', 'Komedi']);
});

test('newestOfGroups + sortGroups new: eklenme tarihi olan en yeni içeriğe göre', () => {
  const items = [
    { group: 'Komedi', added: 100 }, { group: 'Aksiyon', added: 50 }, { group: 'Dram', added: 300 },
    { group: 'Aksiyon', added: 90 }, { group: 'Çocuk', added: 200 }, { group: null, added: 10 },
  ];
  const nw = newestOfGroups(items);
  assert.equal(nw.get('Dram').t, 300);
  assert.equal(nw.get('Aksiyon').t, 90);
  assert.equal(nw.get('Diğer').t, 10);
  assert.deepEqual(sortGroups(G, 'new', nw).map((g) => g.name), ['Dram', 'Çocuk', 'Komedi', 'Aksiyon']);
});

test('sortGroups new: tarihsiz listede (M3U) listede en sona eklenen kategori önce gelir', () => {
  const items = [{ group: 'Komedi' }, { group: 'Aksiyon' }, { group: 'Dram' }, { group: 'Komedi' }, { group: 'Çocuk' }];
  const nw = newestOfGroups(items);
  assert.deepEqual(sortGroups(G, 'new', nw).map((g) => g.name), ['Çocuk', 'Komedi', 'Dram', 'Aksiyon']);
});

test('elle verilen sıra sıralamanın üstündedir (arrange)', () => {
  const base = sortGroups(G, 'az').map((g) => ({ id: groupKey(g.name), name: g.name }));
  const prefs = { ...emptyPrefs(), order: [groupKey('Komedi')] };
  assert.deepEqual(arrange(base, prefs).map((r) => r.name), ['Komedi', 'Aksiyon', 'Çocuk', 'Dram']);
});

test('sortGroups: boş ve tek elemanlı girdide hata vermez', () => {
  assert.deepEqual(sortGroups([], 'az'), []);
  assert.deepEqual(sortGroups([G[0]], 'new', new Map()), [G[0]]);
  assert.equal(sortGroups(null, 'az'), null);
});
