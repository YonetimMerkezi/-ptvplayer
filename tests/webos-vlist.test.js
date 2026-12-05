// webOS sanal liste: odak her tuşta yalnız iki satırın sınıfını değiştirir (tüm satırların stilini yeniden hesaplamak eski TV'lerde odağı geciktiriyordu).
import test from 'node:test';
import assert from 'node:assert/strict';

let yazim = 0; // className yazım sayısı
function dugum() {
  const d = {
    _c: '',
    style: {},
    kids: [],
    innerHTML: '',
    attrs: {},
    set className(v) {
      yazim++;
      this._c = v;
    },
    get className() {
      return this._c;
    },
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
    appendChild(n) {
      this.kids.push(n);
      return n;
    },
    removeChild(n) {
      this.kids.splice(this.kids.indexOf(n), 1);
      return n;
    },
    addEventListener() {},
  };
  return d;
}
globalThis.document = { createElement: dugum };
const { VList } = await import('../webos/src/vlist.js');

function liste(n) {
  const kap = dugum();
  kap.clientHeight = 600;
  kap.clientWidth = 400;
  const odaklar = [];
  const vl = new VList(kap, { rowH: 60, render: (x) => String(x), onFocus: (x) => odaklar.push(x) });
  vl.setItems(Array.from({ length: n }, (_, i) => 'k' + i));
  vl.setActive(true);
  return { vl, odaklar };
}

test('setIndex: yalnız odağı bırakan ve alan satırın sınıfı yazılır; görünen diğer satırlara dokunulmaz', () => {
  const { vl } = liste(200);
  assert.ok(Object.keys(vl.nodes).length >= 10, 'birden çok satır çizili');
  assert.match(vl.nodes[0].className, /\bon\b/);
  yazim = 0;
  vl.setIndex(1);
  assert.equal(yazim, 2, 'iki satır: eski ve yeni');
  assert.equal(vl.nodes[0].className, 'vl-it');
  assert.equal(vl.nodes[1].className, 'vl-it on');
});

test('setIndex: aynı satıra tekrar gelinirse sınıf yeniden yazılmaz; odak olayı yine de bildirilir', () => {
  const { vl, odaklar } = liste(50);
  yazim = 0;
  odaklar.length = 0;
  vl.setIndex(0);
  assert.equal(yazim, 0);
  assert.deepEqual(odaklar, ['k0']);
});

test('setIndex: kayınca ekran dışına çıkan satır kaldırılır, yeni satır doğru sınıfla çizilir', () => {
  const { vl } = liste(200);
  vl.setIndex(120);
  assert.equal(vl.nodes[0], undefined, 'eski satırlar DOM\'dan çıktı');
  assert.equal(vl.nodes[120].className, 'vl-it on');
  const odakliSayi = Object.keys(vl.nodes).filter((k) => /\bon\b/.test(vl.nodes[k].className)).length;
  assert.equal(odakliSayi, 1, 'aynı anda tek satır odaklı');
});

test('setActive: odak başka bölgeye geçince satır seçili (cur) kalır, geri gelince yeniden odaklanır', () => {
  const { vl } = liste(30);
  vl.setIndex(3);
  vl.setActive(false);
  assert.equal(vl.nodes[3].className, 'vl-it cur');
  vl.setActive(true);
  assert.equal(vl.nodes[3].className, 'vl-it on');
});

test('resize: kapsayıcı genişliği değişince çizili satırlar yeni genişliğe oturur (Canlı TV kategori paneli kanal listesini iter)', () => {
  const { vl } = liste(40);
  const onceki = Object.keys(vl.nodes).length;
  assert.equal(vl.nodes[0].style.width, '400px');
  vl.kap.clientWidth = 250;
  vl.resize();
  assert.equal(Object.keys(vl.nodes).length, onceki, 'satır sayısı değişmez');
  for (const k of Object.keys(vl.nodes)) assert.equal(vl.nodes[k].style.width, '250px');
  assert.equal(vl.nodes[0].style.left, '0px');
});
