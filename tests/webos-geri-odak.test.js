// Üst çubuktaki Geri düğmesine çıkınca içeriğin odağı kalkar, inince geri gelir (maç ekranında satır hâlâ odaklı görünüyordu).
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis.window || {};
globalThis.document = globalThis.document || { createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), getElementById: () => null, querySelectorAll: () => [], documentElement: { style: {} }, body: { appendChild() {} } };
globalThis.getComputedStyle = globalThis.getComputedStyle || (() => ({ fontSize: '20px' }));
const { ctx, geriOdakla, geri } = await import('../webos/src/ctx.js');

function dugum(sinif, ub) {
  const set = new Set(sinif.split(' ').filter(Boolean));
  const d = {
    getAttribute: (k) => (k === 'data-ub' && ub ? ub : null),
    classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) },
    get className() { return Array.from(set).join(' '); },
    set className(v) { set.clear(); String(v).split(' ').filter(Boolean).forEach((c) => set.add(c)); },
  };
  return d;
}
function ekran(...ogeler) {
  const g = dugum('top-back', 'geri');
  const kayip = new Set();
  const el = {
    querySelector: () => null,
    // üst çubuğun düğmeleri data-ub taşır; içerikteki odak sınıfları ayrıca aranır
    querySelectorAll: (s) => (s === '.top [data-ub]' ? [g] : [g].concat(ogeler).filter((e) => e.classList.contains('on') || e.classList.contains('on2'))),
    contains: (e) => !kayip.has(e),
  };
  const t = { el, name: 'mac', kayip, geriDugme: g };
  ctx.stack.length = 0;
  ctx.stack.push(t);
  geri.odak = false;
  return t;
}

test('▲ ile Geri\'ye çıkınca içerik satırının .on sınıfı kalkar, Geri .on alır; ▼ ile satır geri alır', () => {
  const satir = dugum('f-btn on');
  const t = ekran(satir);
  assert.ok(geriOdakla(true));
  assert.ok(t.geriDugme.classList.contains('on'));
  assert.ok(!satir.classList.contains('on'), 'satır hâlâ odaklı görünmemeli');
  geriOdakla(false);
  assert.ok(satir.classList.contains('on'));
  assert.ok(!t.geriDugme.classList.contains('on'));
});

test('Geri\'de ◀▶ ile tekrar tekrar çağrılsa da içerik odağı kaybolmaz', () => {
  const satir = dugum('vl-it on');
  const kutu = dugum('s-in on2');
  ekran(satir, kutu);
  geriOdakla(true);
  geriOdakla(true, 'geri');
  assert.ok(!satir.classList.contains('on') && !kutu.classList.contains('on2'));
  geriOdakla(false);
  assert.ok(satir.classList.contains('on') && kutu.classList.contains('on2'));
});

test('odak dönünce ekranın odakDon işlevi çağrılır; Geri\'deyken yeniden çizilen (kaybolan) düğüme sınıf eklenmez', () => {
  const eski = dugum('f-btn on');
  const t = ekran(eski);
  let cagri = 0;
  t.odakDon = () => { cagri++; };
  geriOdakla(true);
  t.kayip.add(eski); // ekran yeniden çizdi: eski düğüm artık ekranda değil
  geriOdakla(false);
  assert.equal(cagri, 1);
  assert.ok(!eski.classList.contains('on'));
  geriOdakla(false); // Geri'de değilken tekrar çağrı odakDon'u çağırmaz
  assert.equal(cagri, 1);
});
