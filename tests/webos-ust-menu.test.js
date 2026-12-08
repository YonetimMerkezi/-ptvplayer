// LG webOS üst menü: sol menünün yerini alan ortalı sekmeler ve sağdaki Ara / Kumanda / Ayarlar (kumanda ile gezinme ve çizim).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

globalThis.window = globalThis.window || { setTimeout, clearTimeout };
globalThis.document = globalThis.document || { getElementById: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), body: { appendChild() {} } };
const { tuslariBagla } = await import('../webos/src/app.js');
const { ctx, push, top, geri } = await import('../webos/src/ctx.js');
const { ustMenu, SEKMELER, DUGMELER, sekmeliMi } = await import('../webos/src/ustmenu.js');

const oku = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

function sahte() {
  const dinleyen = {};
  const doc = { activeElement: null, addEventListener: (ad, fn) => (dinleyen[ad] = fn) };
  return { doc, down: (k) => dinleyen.keydown({ keyCode: k, repeat: false, preventDefault() {} }), click: (target) => dinleyen.click({ target }) };
}
// Üst menülü sahte ekran: çubuk düğmeleri data-ub ve sınıf listesi taşır; aktif: bulunulan sekme
function dugme(ub, cur) {
  const set = new Set(cur ? ['cur'] : []);
  return {
    getAttribute: (k) => (k === 'data-ub' ? ub : null),
    classList: { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) },
    on: () => set.has('on'),
  };
}
function menuluEkran(ad, aktif, onKey, ek) {
  const sekmeli = ad !== 'home' && ad !== 'settings' && ad !== 'search' && ad !== 'telefonkumanda' && ad !== 'sources';
  const ids = (sekmeli ? ['home'].concat(SEKMELER.map((s) => s.id)) : []).concat(DUGMELER.map((d) => d.id));
  const d = ids.map((id) => dugme(id, id === aktif));
  const el = {
    style: {},
    querySelectorAll: (s) => (s === '.top [data-ub]' ? d : []),
    querySelector: (s) => (s === '.top .cur[data-ub]' || s === '.um-t.cur' ? d.filter((x) => x.classList.contains('cur'))[0] || null : s === '.um-nav' && sekmeli ? {} : null),
  };
  return { el, name: ad, onKey: onKey || (() => false), dugmeler: d, olay: [], ustGir() { this.olay.push('ustGir'); }, ustCik() { this.olay.push('ustCik'); }, ...ek };
}
const odakta = (t) => t.dugmeler.filter((x) => x.on()).map((x) => x.getAttribute('data-ub'));

// Bölüm ekranları kayıtlı: sekmeye geçince üstteki ekranın yerine yenisi kurulur
let kurulan = [];
function kur() {
  ctx.stack.length = 0;
  geri.odak = false;
  kurulan = [];
  ctx.root = { appendChild() {}, removeChild() {} };
  ctx.reg = {
    browse: (arg) => {
      const e = menuluEkran('browse', arg.kind);
      e.arg = arg;
      kurulan.push(e);
      return e;
    },
    settings: () => menuluEkran('settings', null),
    telefonkumanda: () => menuluEkran('telefonkumanda', null),
    sources: () => menuluEkran('sources', null),
    search: () => menuluEkran('search', null),
  };
  const s = sahte();
  tuslariBagla(s.doc);
  push(menuluEkran('home', null));
  return s;
}

test('üst menü: solda ev simgeli Zevora (Ana sayfa düğmesi), ortada 5 büyük eşit sekme (bulunulan seçili), sağda Listeler · Ara · Kumanda · Ayarlar ve saat; ana sayfada sekme yok, solda Zevora ve liste', () => {
  ctx.store = { active: () => ({ id: 's1', name: 'Ev <listesi>' }) };
  const h = ustMenu('movie');
  assert.match(h, /^<div class="top um sk"><div class="um-l"><div class="um-h" data-ub="home"><svg[^]*?<\/svg><b class="um-logo">Zevora<\/b><span class="um-e"><i>Ana sayfa<\/i><\/span><\/div><\/div>/);
  assert.doesNotMatch(h, /top-src/, 'bölüm ekranında liste adı yok (Listeler düğmesi var); sekmelere yer açılır');
  assert.deepEqual([...h.matchAll(/class="um-t[^"]*" data-ub="(\w+)">([^<]+)</g)].map((m) => m[1] + ':' + m[2]), ['live:Canlı TV', 'movie:Filmler', 'series:Diziler', 'guide:Rehber', 'favs:Favoriler']);
  assert.match(h, /class="um-t cur" data-ub="movie"/);
  assert.deepEqual([...h.matchAll(/class="um-b" data-ub="(\w+)">.*?<i>([^<]+)<\/i>/g)].map((m) => m[1] + ':' + m[2]), ['liste:Listeler', 'ara:Ara', 'kumanda:Kumanda', 'ayar:Ayarlar']);
  assert.match(h, /<span class="clock"><\/span><\/div><\/div>$/);
  const ana = ustMenu(null, { sekmesiz: true });
  assert.match(ana, /^<div class="top um"><div class="um-l"><b class="um-logo">Zevora<\/b><span class="top-src">Ev &lt;listesi&gt;<\/span><\/div>/);
  assert.doesNotMatch(ana, /um-nav|um-t|um-h/);
  assert.match(ana, /data-ub="kumanda"/);
  assert.match(ana, /data-ub="liste"/, 'ana sayfada da liste yönetimi düğmesi var');
  // Sekmeler büyük ve eşit genişlikte; iki yandaki boşluk eşit (sekme bloğu soldaki ve sağdaki düğmelerin arasında ortalanır)
  const css = oku('webos/css/tv.css');
  assert.match(css, /\.um\.sk \.um-l, \.um\.sk \.um-r \{ -webkit-flex: none; flex: none; \}/);
  assert.match(css, /\.um-nav \{[^}]*margin: 0 auto;/);
  assert.match(css, /\.um-t \{ position: relative; width: 10\.4rem; height: 4\.8rem; line-height: 4\.8rem;[^}]*font-size: 1\.9rem; font-weight: 700;/);
  assert.match(css, /\.um-b\.on \.um-e, \.um-b\.hv \.um-e \{ display: block; \}/, 'odaktaki düğmenin adı altında çıkar');
  assert.match(css, /\.um-h\.on \.um-e, \.um-h\.hv \.um-e \{ display: block; \}/);
});

test('üst menü: ▲ ya da Geri bulunulan sekmeye çıkar; ◀▶ yalnız vurguyu gezdirir; OK sekmeyi açar ve odak içeriğe iner; ▼ içeriğe iner', async () => {
  const s = kur();
  push(ctx.reg.browse({ kind: 'live' }));
  const canli = top();
  s.down(461); // Geri: ekranın işi yok → üst menü
  assert.equal(geri.odak, true);
  assert.deepEqual(odakta(canli), ['live']);
  assert.deepEqual(canli.olay, ['ustGir'], 'içerikte satır vurgusu kalkar');
  s.down(40);
  assert.equal(geri.odak, false);
  s.down(38); // ▲: ekranın üst kenarı
  assert.deepEqual(odakta(canli), ['live']);
  s.down(39);
  s.down(39); // Filmler, Diziler: açılmaz
  await bekle(600);
  assert.equal(top(), canli, 'sekmede durmak bölümü açmaz');
  assert.deepEqual(odakta(canli), ['series']);
  s.down(13); // OK: Diziler açılır, odak içeriğe iner
  assert.equal(top().arg.kind, 'series');
  assert.equal(geri.odak, false);
  assert.equal(ctx.stack.length, 2, 'bölüm değişince yığın büyümez');
  assert.deepEqual(kurulan.map((e) => e.arg && e.arg.kind), ['live', 'series']);
  s.down(461);
  s.down(37);
  s.down(40); // ▼: açmadan içeriğe döner
  assert.equal(top().arg.kind, 'series');
  assert.equal(geri.odak, false);
});

test('üst menü: soldaki Zevora (Ana sayfa) OK ile ana sayfaya döner; çubuktayken Geri de ana sayfaya döner; sekmesiz ekranda Geri geri gider', () => {
  const s = kur();
  push(ctx.reg.browse({ kind: 'movie' }));
  s.down(461);
  for (let i = 0; i < 5; i++) s.down(37);
  assert.deepEqual(odakta(top()), ['home']);
  s.down(13);
  assert.equal(top().name, 'home');
  push(ctx.reg.browse({ kind: 'guide' }));
  s.down(461);
  s.down(461);
  assert.equal(top().name, 'home');
  assert.equal(geri.odak, false);
  assert.equal(sekmeliMi(top()), false);
  assert.equal(sekmeliMi({ el: { querySelector: (q) => (q === '.um-nav' ? {} : null) } }), true);
});

test('üst menü: Favoriler\'den sonra ▶ sağdaki düğmelere geçer; Listeler liste yönetimini, Ara ekranın aramasını, Kumanda telefon kumandasını, Ayarlar ayarları açar; Geri ana sayfaya döner', () => {
  const s = kur();
  let aranan = 0;
  ctx.reg.browse = (arg) => menuluEkran('browse', arg.kind, null, { arg, araAc: () => aranan++ });
  push(ctx.reg.browse({ kind: 'favs' }));
  s.down(38);
  s.down(39);
  assert.deepEqual(odakta(top()), ['liste']);
  s.down(13);
  assert.equal(top().name, 'sources', 'Listeler liste yönetimini açar');
  assert.equal(geri.odak, false);
  ctx.stack.pop();
  s.down(38);
  s.down(39);
  s.down(39);
  assert.deepEqual(odakta(top()), ['ara']);
  s.down(13);
  assert.equal(aranan, 1);
  assert.equal(geri.odak, false);
  s.down(38);
  for (let i = 0; i < 3; i++) s.down(39);
  assert.deepEqual(odakta(top()), ['kumanda']);
  s.down(13);
  assert.equal(top().name, 'telefonkumanda');
  ctx.stack.pop();
  s.down(38);
  for (let i = 0; i < 4; i++) s.down(39);
  assert.deepEqual(odakta(top()), ['ayar']);
  s.down(39); // sağ uç: yerinde
  assert.deepEqual(odakta(top()), ['ayar']);
  s.down(13);
  assert.equal(top().name, 'settings');
  ctx.stack.pop();
  s.down(38);
  s.down(461); // çubuktayken Geri: ana sayfa
  assert.equal(top().name, 'home');
});

test('üst menü: fareyle sekmeye tıklamak o bölümü açar', () => {
  const s = kur();
  push(ctx.reg.browse({ kind: 'live' }));
  const d = top().dugmeler.filter((x) => x.getAttribute('data-ub') === 'favs')[0];
  // enYakin: tıklanan öğe çubuk düğmesi ('.top [data-ub]')
  d.matches = (sel) => sel === '.top [data-ub]';
  d.nodeType = 1;
  d.parentNode = null;
  s.click(d);
  assert.equal(top().arg.kind, 'favs');
});

test('sol menü kaldırıldı: kod, stil ve ekranlardaki bağları yok; bölüm ekranları üst menüyü kullanır', () => {
  assert.equal(existsSync(new URL('../webos/src/solmenu.js', import.meta.url)), false);
  const css = oku('webos/css/tv.css');
  assert.doesNotMatch(css, /\.rl-it|\.rl \{|rl-ekran/);
  for (const f of ['app.js', 'ctx.js', 'tema.js', 'vurgu.js', 'screens/browse.js', 'screens/search.js', 'screens/settings.js']) {
    assert.doesNotMatch(oku('webos/src/' + f), /solmenu|solKenar|solGir|solCik|katAcik|rl-it/, f);
  }
  assert.match(oku('webos/src/screens/browse.js'), /ustMenu\(SEKME\[kind\] \|\| null\)/);
  assert.match(oku('webos/src/screens/home.js'), /ustMenu\(null, \{ sekmesiz: true \}\)/);
});
