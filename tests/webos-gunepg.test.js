// LG webOS rehber: kanalın gün boyu yayın akışı (günün 00:00–24:00 aralığı, şimdiki program, biten programlar soluk).
import test from 'node:test';
import assert from 'node:assert/strict';

class F {
  constructor() {
    Object.assign(this, { className: '', style: {}, innerHTML: '', qs: {} });
  }
  querySelector(sel) {
    return this.qs[sel] || (this.qs[sel] = new F());
  }
}
globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { createElement: () => new F() };

const { gunBasi, gunProgramlari, simdikiIndeks, gunHtml } = await import('../webos/src/gunepg.js');

const S = 3600e3;
const gun = new Date(2026, 11, 3).getTime(); // 3 Aralık 2026 00:00 (yerel)
const p = (b, e, t, d = '') => ({ s: gun + b * S, e: gun + e * S, t, d });

test('rehber: gün başı yerel gece yarısıdır', () => {
  assert.equal(gunBasi(gun + 17 * S), gun);
  assert.equal(gunBasi(gun), gun);
});

test('rehber: günün tüm programları alınır (öncesi/sonrası gün hariç), sıralı ve tekil', () => {
  const l = [
    p(20, 22, 'Akşam Filmi'),
    p(-3, 0, 'Dünün gece programı'), // gece yarısında biter: bugüne değmez
    p(-1, 1, 'Gece yarısını aşan'), // bugüne değer
    p(6, 9, 'Sabah Kuşağı'),
    p(6, 9, 'Sabah Kuşağı'), // yinelenen kayıt
    p(23, 26, 'Gece Seansı'), // ertesi güne taşar ama bugün başlar
    p(24, 26, 'Yarının programı'), // yarın başlar: hariç
  ];
  const g = gunProgramlari(l, gun + 12 * S);
  assert.deepEqual(g.map((e) => e.t), ['Gece yarısını aşan', 'Sabah Kuşağı', 'Akşam Filmi', 'Gece Seansı']);
});

test('rehber: şimdiki program indeksi; yoksa sıradaki; hepsi bittiyse sonuncu; boşsa -1', () => {
  const l = [p(0, 6, 'A'), p(6, 12, 'B'), p(14, 20, 'C')];
  assert.equal(simdikiIndeks(l, gun + 7 * S), 1);
  assert.equal(simdikiIndeks(l, gun + 13 * S), 2, 'boşluktaysa sıradaki');
  assert.equal(simdikiIndeks(l, gun + 21 * S), 2, 'gün bittiyse sonuncu');
  assert.equal(simdikiIndeks([], gun), -1);
});

test('rehber: panel gövdesi — biten soluk, şimdiki işaretli ve açıklamalı, kaçışlı metin', () => {
  const l = [p(0, 6, 'Gece <b>'), p(6, 12, 'Sabah & Haber', 'Günün haberleri'), p(12, 18, 'Öğle')];
  const h = gunHtml(l, gun + 8 * S);
  assert.ok(h.includes('g-s past'), 'biten program soluk');
  assert.ok(h.includes('g-s now" id="g-simdi"'), 'şimdiki program işaretli (kaydırma hedefi)');
  assert.ok(h.includes('Gece &lt;b&gt;') && h.includes('Sabah &amp; Haber'), 'metin kaçışlı');
  assert.ok(h.includes('<div class="g-d">Günün haberleri</div>'), 'şimdikinin açıklaması');
  assert.equal(h.split('id="g-simdi"').length - 1, 1, 'tek işaretli satır');
  assert.ok(!/g-s past[^>]*><b>[^<]*<\/b>Öğle/.test(h), 'gelecek program soluk değil');
  const uzun = gunHtml([p(6, 12, 'X', 'a'.repeat(300))], gun + 8 * S);
  assert.ok(uzun.includes('…') && uzun.length < 400, 'uzun açıklama kısaltılır');
});
