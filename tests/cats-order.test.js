import test from 'node:test';
import assert from 'node:assert/strict';
import { smartSort, newestItems, newestOrTail, vizyonCategory, categoryItems, groupNames, tvMovieSource, normalizeTvMovieRow, topRatedItems, normalizeCatOrder, CAT_ORDERS, DEFAULT_CAT_ORDER, SPECIAL_MIN } from '../www/js/cats.js';

const g = (...names) => names.map((name) => ({ name }));
const names = (a) => a.map((x) => x.name);
const NOW = new Date(2026, 10, 12).getTime();

test('smartSort: yetişkin en sona, yeni/vizyon başa, platformlar sonra, sonra türler popülerlik sırasıyla', () => {
  const out = smartSort(g('XXX 18+', 'Korku', 'Komedi', 'Aksiyon', 'NETFLIX Dizileri', 'Yeni Eklenenler', 'Dram'), NOW);
  assert.deepEqual(names(out), ['Yeni Eklenenler', 'NETFLIX Dizileri', 'Aksiyon', 'Komedi', 'Dram', 'Korku', 'XXX 18+']);
});

test('smartSort: sağlayıcı önekleri ve işaretler (TR ⇒, |) tanınır; Türkçe/belirsiz içerik yabancı dilden önce', () => {
  const out = smartSort(g('EN ⇒ ACTION', 'DE | KOMEDİ', 'TR ⇒ KOMEDİ', 'TR ⇒ AKSİYON', 'ARAPÇA DRAM', 'Belgesel'), NOW);
  assert.deepEqual(names(out), ['TR ⇒ AKSİYON', 'TR ⇒ KOMEDİ', 'Belgesel', 'EN ⇒ ACTION', 'DE | KOMEDİ', 'ARAPÇA DRAM']);
});

test('smartSort: güncel yıl içeren kategori yeni sayılır, eski yıl sayılmaz', () => {
  const out = smartSort(g('Aksiyon', 'Filmler 2019', 'Filmler 2026', 'Komedi'), NOW);
  assert.equal(out[0].name, 'Filmler 2026');
  assert.deepEqual(names(out).slice(1), ['Aksiyon', 'Komedi', 'Filmler 2019']);
});

test('smartSort: aynı anahtarlı kategoriler sağlayıcı sırasını korur; girdi değişmez; boş liste', () => {
  const input = g('Zeta', 'Alfa', 'Beta');
  const copy = names(input);
  assert.deepEqual(names(smartSort(input, NOW)), ['Zeta', 'Alfa', 'Beta']);
  assert.deepEqual(names(input), copy);
  assert.deepEqual(smartSort([], NOW), []);
});

test('smartSort: "tod" / "max" yalnız tam sözcükse platform; "stodyum" gibi sözcükler karışmaz', () => {
  const out = smartSort(g('Stodyum Filmleri', 'TOD Dizileri', 'Maxi Seçki'), NOW);
  assert.equal(out[0].name, 'TOD Dizileri');
});

const it = (id, added, rating) => ({ id, name: 'F' + id, added, rating });

test('newestItems: eklenme zamanı bilinenlerin en yenileri; yeterince veri yoksa boş', () => {
  const items = Array.from({ length: 10 }, (_, i) => it(i, 1000 + i, 3));
  const out = newestItems(items, 4);
  assert.deepEqual(out.map((x) => x.id), [9, 8, 7, 6]);
  assert.deepEqual(newestItems(items.slice(0, SPECIAL_MIN - 1)), [], 'çok az tarihli yapım: satır yok');
  assert.deepEqual(newestItems(Array.from({ length: 20 }, (_, i) => it(i, 0, 3))), [], 'M3U gibi zamansız liste: satır yok');
});

test('vizyonCategory: sağlayıcının Vizyon kategorisi (Türkçe harf ve işaretten bağımsız), kendi adıyla, eklenme zamanına göre en yeni üstte; zamansızlar sonda', () => {
  const m = (id, group, added) => ({ id, name: 'F' + id, group, added });
  const items = [m(1, 'VİZYON FİLMLERİ', 100), m(2, 'Aksiyon', 900), m(3, 'VİZYON FİLMLERİ', 300), m(4, 'VİZYON FİLMLERİ', 0), m(5, 'VİZYON FİLMLERİ', 200), m(6, 'Eski Vizyonsuz', 999), m(7, undefined, 50)];
  const r = vizyonCategory(items);
  assert.equal(r.name, 'VİZYON FİLMLERİ');
  assert.deepEqual(r.items.map((x) => x.id), [3, 5, 1, 4], 'yeniden eskiye; zamansızlar sonda');
  assert.deepEqual(vizyonCategory(items, 2).items.map((x) => x.id), [3, 5]);
  assert.equal(vizyonCategory([m(1, '  TR | Vizyon Filmleri ', 1)]).name, 'TR | Vizyon Filmleri', 'ad olduğu gibi (kırpılmış) alınır');
  assert.deepEqual(vizyonCategory([m(1, 'Vizyon', 0), m(2, 'Vizyon', 0), m(3, 'Vizyon', 0)]).items.map((x) => x.id), [3, 2, 1], 'tarihsiz kategori: listenin sonu en yeni');
});

test('vizyonCategory: birden çok eşleşmede tek kategori seçilir (adında film geçen, sonra listede ilk); birleştirilmez', () => {
  const m = (id, group, added) => ({ id, name: 'F' + id, group, added });
  const items = [m(1, 'Vizyondakiler', 900), m(2, 'TR | VİZYON FİLMLERİ', 10), m(3, 'Vizyon Dizileri', 800), m(4, 'TR | VİZYON FİLMLERİ', 20), m(5, 'Vizyon Filmleri 4K', 500)];
  const r = vizyonCategory(items);
  assert.equal(r.name, 'TR | VİZYON FİLMLERİ');
  assert.deepEqual(r.items.map((x) => x.id), [4, 2]);
  assert.equal(vizyonCategory([m(1, 'Vizyon', 5), m(2, 'Vizyonda 2', 6)]).name, 'Vizyon', 'film geçen yoksa listede ilk görünen');
});

test('vizyonCategory: vizyon kategorisi yoksa boş (çağıran yeni eklenenlere döner)', () => {
  assert.deepEqual(vizyonCategory([{ id: 1, group: 'Aksiyon', added: 5 }, { id: 2, group: 'Komedi', added: 6 }]), { name: '', items: [] });
  assert.deepEqual(vizyonCategory([]), { name: '', items: [] });
  assert.deepEqual(vizyonCategory([null, {}, { id: 9, group: 'ViZYoN', added: 1 }]).items.map((x) => x.id), [9]);
});

test('newestOrTail: tarihli listede newestItems gibi; hiç tarih yoksa listenin sonu en yeni; az tarihli listede boş', () => {
  const dated = Array.from({ length: 10 }, (_, i) => it(i, 1000 + i, 3));
  assert.deepEqual(newestOrTail(dated, 3).map((x) => x.id), [9, 8, 7]);
  const undated = Array.from({ length: 10 }, (_, i) => it(i, 0, 3));
  assert.deepEqual(newestOrTail(undated, 3).map((x) => x.id), [9, 8, 7], 'M3U: listenin sonu');
  assert.deepEqual(newestOrTail([...dated.slice(0, 3), ...undated.slice(3)]).length, 0, 'az tarihli liste: yedeğe düşülmez');
  assert.deepEqual(newestOrTail([]), []);
  assert.deepEqual(newestOrTail(undefined), []);
});

test('categoryItems ve groupNames: tek kategori en yeni üstte; tarihsizlerde listenin sonu; kategorisizler "Diğer"', () => {
  const m = (id, group, added) => ({ id, name: 'F' + id, group, added });
  const items = [m(1, 'A', 5), m(2, 'B', 0), m(3, 'A', 9), m(4, 'B', 0), m(5, undefined, 1), m(6, 'B', 0)];
  assert.deepEqual(categoryItems(items, 'A').map((x) => x.id), [3, 1]);
  assert.deepEqual(categoryItems(items, 'B').map((x) => x.id), [6, 4, 2], 'hiç tarih yok: sondaki en yeni');
  assert.deepEqual(categoryItems(items, 'Diğer').map((x) => x.id), [5]);
  assert.deepEqual(categoryItems(items, 'Yok'), []);
  assert.deepEqual(categoryItems(items, 'B', 2).map((x) => x.id), [6, 4]);
  assert.deepEqual(groupNames(items), ['A', 'B', 'Diğer']);
  assert.deepEqual(groupNames(undefined), []);
});

test('tvMovieSource: otomatik Vizyon kategorisini, yoksa en yenileri alır; kategori seçimi ve kapatma; kalkmış kategori otomatiğe döner', () => {
  const m = (id, group, added) => ({ id, name: 'F' + id, group, added });
  const withViz = Array.from({ length: 8 }, (_, i) => m(i, i < 3 ? 'VİZYON FİLMLERİ' : 'Aksiyon', 100 + i));
  const a = tvMovieSource(withViz, 'auto');
  assert.deepEqual([a.mode, a.name, a.items.map((x) => x.id)], ['category', 'VİZYON FİLMLERİ', [2, 1, 0]]);
  assert.equal(tvMovieSource(withViz, undefined).mode, 'category', 'tercih yoksa otomatik');
  const n = tvMovieSource(withViz, 'new');
  assert.deepEqual([n.mode, n.name, n.items.length, n.items[0].id], ['new', '', 8, 7], 'tüm filmlerin en yenileri');
  const c = tvMovieSource(withViz, 'cat:Aksiyon');
  assert.deepEqual([c.mode, c.name, c.items.map((x) => x.id)], ['category', 'Aksiyon', [7, 6, 5, 4, 3]]);
  assert.deepEqual(tvMovieSource(withViz, 'off'), { mode: 'off', name: '', items: [] });
  assert.equal(tvMovieSource(withViz, 'cat:Silinmiş').name, 'VİZYON FİLMLERİ', 'kalkmış kategori: otomatiğe döner');
  const noViz = withViz.map((x) => ({ ...x, group: 'Aksiyon' }));
  assert.deepEqual([tvMovieSource(noViz, 'auto').mode, tvMovieSource(noViz, 'auto').name], ['new', ''], 'Vizyon yoksa en yeniler, ad değişmez');
  assert.equal(tvMovieSource(noViz, 'cat:Silinmiş').mode, 'new');
  const m3u = Array.from({ length: 10 }, (_, i) => m(i, 'Film', 0));
  assert.deepEqual(tvMovieSource(m3u, 'auto', 3).items.map((x) => x.id), [9, 8, 7], 'tarihsiz liste: listenin sonu');
  assert.deepEqual(tvMovieSource([], 'auto'), { mode: 'new', name: '', items: [] });
  assert.deepEqual(tvMovieSource(undefined, 'new'), { mode: 'new', name: '', items: [] });
});

test('normalizeTvMovieRow: bilinmeyen değer otomatiğe, kategori seçimi korunur', () => {
  for (const v of ['auto', 'new', 'off', 'cat:Vizyon Filmleri']) assert.equal(normalizeTvMovieRow(v), v);
  for (const v of [undefined, null, '', 'x', 'cat:', 'CAT:A']) assert.equal(normalizeTvMovieRow(v), 'auto', String(v));
});

test('topRatedItems: 5 üzerinden en az 4 puanlılar, puana göre; hepsi 3,5 ise satır yok', () => {
  const items = Array.from({ length: 10 }, (_, i) => it(i, 0, 4 + i / 20));
  assert.deepEqual(topRatedItems(items, 3).map((x) => x.id), [9, 8, 7]);
  assert.deepEqual(topRatedItems(Array.from({ length: 24 }, (_, i) => it(i, 0, 3.5))), []);
  assert.deepEqual(topRatedItems(items.slice(0, SPECIAL_MIN - 1)), []);
});

test('normalizeCatOrder: bilinmeyen değer varsayılana (akıllı) döner', () => {
  assert.equal(DEFAULT_CAT_ORDER, 'smart');
  assert.equal(normalizeCatOrder('provider'), 'provider');
  assert.equal(normalizeCatOrder('x'), 'smart');
  assert.equal(normalizeCatOrder(undefined), 'smart');
  assert.deepEqual(CAT_ORDERS.map((x) => x[0]), ['smart', 'provider']);
});
