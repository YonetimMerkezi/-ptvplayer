// LG webOS dizi ayrıntısı: sayfa açılınca odak doğrudan "devam edilecek" bölümde (Android'deki Devam et düğmesinin karşılığı).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { devamBolumu } from '../webos/src/screens/detail.js';

const sezonlar = [
  { season: 1, episodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
  { season: 2, episodes: [{ id: 'd' }, { id: 'e' }] },
];
const dizi = { id: 'S', name: 'Gece Yarısı Dizisi', seriesId: 7 };
const kayit = (id, pos, dur, seriesId = 7, seriesName = 'Gece Yarısı Dizisi') => ({ item: { id, kind: 'episode', seriesId, seriesName }, pos, dur });

test('kayıt yoksa ya da başka dizinin kaydıysa null: liste baştan başlar', () => {
  assert.equal(devamBolumu([], dizi, sezonlar), null);
  assert.equal(devamBolumu([kayit('a', 1000, 60000, 8)], dizi, sezonlar), null);
  assert.equal(devamBolumu([{ item: { id: 'S', kind: 'movie' }, pos: 5, dur: 10 }], dizi, sezonlar), null);
  assert.equal(devamBolumu([kayit('yok', 1000, 60000)], dizi, sezonlar), null, 'bölüm listede yoksa');
});

test('yarım kalan bölümün kendisi; son izlenen (listenin başındaki) kayıt kullanılır', () => {
  assert.deepEqual(devamBolumu([kayit('b', 5000, 60000)], dizi, sezonlar), { si: 0, ei: 1 });
  assert.deepEqual(devamBolumu([kayit('d', 100, 60000), kayit('b', 5000, 60000)], dizi, sezonlar), { si: 1, ei: 0 });
  assert.deepEqual(devamBolumu([kayit('x', 1, 2, 8), kayit('c', 100, 60000)], dizi, sezonlar), { si: 0, ei: 2 }, 'başka dizinin kaydı atlanır');
});

test('biten bölümde sıradaki bölüm; sezon sonunda sonraki sezonun ilk bölümü; en sonda kendisi', () => {
  assert.deepEqual(devamBolumu([kayit('a', 59000, 60000)], dizi, sezonlar), { si: 0, ei: 1 });
  assert.deepEqual(devamBolumu([kayit('c', 59000, 60000)], dizi, sezonlar), { si: 1, ei: 0 });
  assert.deepEqual(devamBolumu([kayit('e', 59900, 60000)], dizi, sezonlar), { si: 1, ei: 1 });
  assert.deepEqual(devamBolumu([kayit('a', 59000, 0)], dizi, sezonlar), { si: 0, ei: 0 }, 'süre bilinmiyorsa bitti sayılmaz');
});

test('M3U dizisinde sağlayıcı dizi kimliği yoktur: ad eşleşir, başka dizinin bölümü karışmaz', () => {
  const m3u = { id: 'sabc', name: 'Gece Yarısı Dizisi' };
  assert.deepEqual(devamBolumu([kayit('b', 5000, 60000, undefined)], m3u, sezonlar), { si: 0, ei: 1 });
  assert.equal(devamBolumu([kayit('b', 5000, 60000, undefined, 'Başka Dizi')], m3u, sezonlar), null);
});

test('bağlantı: dizi sayfası açılınca sezon ve bölüm odağı devam edilecek bölüme gider', () => {
  const src = readFileSync(new URL('../webos/src/screens/detail.js', import.meta.url), 'utf8');
  assert.match(src, /const devam = devamBolumu\(ctx\.store\.recents\(sid\), item, info\.seasons\);\n\s+if \(devam\) \{\n\s+seasons\.setIndex\(devam\.si\);\n\s+eps\.setIndex\(devam\.ei\);/);
});
