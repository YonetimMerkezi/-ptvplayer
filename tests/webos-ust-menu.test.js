// LG webOS üst menü: sol menünün yerini alan ortalı sekmeler ve sağdaki Ara / Kumanda / Ayarlar (kumanda ile gezinme ve çizim).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

globalThis.window = globalThis.window || { setTimeout, clearTimeout };
globalThis.document = globalThis.document || { getElementById: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, appendChild() {}, setAttribute() {} }), body: { appendChild() {} } };
const { tuslariBagla } = await import('../webos/src/app.js');
const { ctx, push, top, geri } = await import('../webos/src/ctx.js');
const { ustMenu, SEKMELER, DUGMELER, SEKME_BEKLE_MS } = await import('../webos/src/ustmenu.js');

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
  const ids = SEKMELER.map((s) => s.id).concat(DUGMELER.map((d) => d.id));
  const d = ids.map((id) => dugme(id, id === aktif));
  const el = {
    style: {},
    querySelectorAll: (s) => (s === '.top [data-ub]' ? d : []),
    querySelector: (s) => (s === '.top .cur[data-ub]' || s === '.um-t.cur' ? d.filter((x) => x.classList.contains('cur'))[0] || null : null),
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
    spor: () => {
      const e = menuluEkran('spor', 'spor');
      kurulan.push(e);
      return e;
    },
    settings: () => menuluEkran('settings', null),
    telefonkumanda: () => menuluEkran('telefonkumanda', null),
    search: () => menuluEkran('search', null),
  };
  const s = sahte();
  tuslariBagla(s.doc);
  push(menuluEkran('home', null));
  return s;
}

test('üst menü: solda Zevora ve liste, ortada 7 eşit sekme (bulunulan seçili), sağda Ara · Kumanda · Ayarlar ve saat; ana sayfada sekme yok', () => {
  ctx.store = { active: () => ({ id: 's1', name: 'Ev <listesi>' }) };
  const h = ustMenu('movie');
  assert.match(h, /^<div class="top um"><div class="um-l"><b class="um-logo">Zevora<\/b><span class="top-src">Ev &lt;listesi&gt;<\/span><\/div>/);
  assert.deepEqual([...h.matchAll(/class="um-t[^"]*" data-ub="(\w+)">([^<]+)</g)].map((m) => m[1] + ':' + m[2]), ['home:Ana sayfa', 'live:Canlı TV', 'movie:Filmler', 'series:Diziler', 'guide:Rehber', 'spor:Spor', 'favs:Favoriler']);
  assert.match(h, /class="um-t cur" data-ub="movie"/);
  assert.deepEqual([...h.matchAll(/class="um-b" data-ub="(\w+)">.*?<i>([^<]+)<\/i>/g)].map((m) => m[1] + ':' + m[2]), ['ara:Ara', 'kumanda:Kumanda', 'ayar:Ayarlar']);
  assert.match(h, /<span class="clock"><\/span><\/div><\/div>$/);
  const ana = ustMenu(null, { sekmesiz: true });
  assert.doesNotMatch(ana, /um-nav|um-t/);
  assert.match(ana, /data-ub="kumanda"/);
  // Ortalama: sekmelerin iki yanındaki alanlar eşit esner; sekmeler eşit genişlikte
  const css = oku('webos/css/tv.css');
  assert.match(css, /\.um-l, \.um-r \{ -webkit-flex: 1 1 0; flex: 1 1 0; min-width: 0;/);
  assert.match(css, /\.um-t \{ position: relative; width: 7\.4rem;/);
  assert.match(css, /\.um-b\.on \.um-e, \.um-b\.hv \.um-e \{ display: block; \}/, 'odaktaki düğmenin adı altında çıkar');
});

test('üst menü: ▲ bulunulan sekmeye çıkar; ◀▶ gezer, sekmede durulunca bölüm açılır ve odak çubukta kalır; ▼ içeriğe iner', async () => {
  const s = kur();
  ctx.open = null;
  // Ana sayfadan Canlı TV açılmış gibi
  push(ctx.reg.browse({ kind: 'live' }));
  const canli = top();
  s.down(38);
  assert.equal(geri.odak, true);
  assert.deepEqual(odakta(canli), ['live']);
  assert.deepEqual(canli.olay, ['ustGir'], 'içerikte satır vurgusu kalkar');
  s.down(39); // ▶ Filmler: hemen açılmaz
  assert.deepEqual(odakta(canli), ['movie']);
  assert.equal(top(), canli);
  s.down(39); // hızlı geçiş: Diziler
  await bekle(SEKME_BEKLE_MS + 60);
  assert.equal(top().arg.kind, 'series', 'durulan sekme açılır (aradaki Filmler kurulmaz)');
  assert.deepEqual(kurulan.map((e) => e.arg && e.arg.kind), ['live', 'series']);
  assert.equal(ctx.stack.length, 2, 'bölüm değişince yığın büyümez');
  assert.equal(geri.odak, true);
  assert.deepEqual(odakta(top()), ['series']);
  assert.ok(top().olay.includes('ustGir'), 'yeni bölümde de odak çubukta');
  s.down(40);
  assert.equal(geri.odak, false);
  assert.deepEqual(top().olay.slice(-1), ['ustCik']);
});

test('üst menü: henüz açılmamış sekmede OK ya da ▼ o bölümü hemen açar ve odak içeriğe iner; Ana sayfa yalnız OK ile', async () => {
  const s = kur();
  push(ctx.reg.browse({ kind: 'live' }));
  s.down(38);
  s.down(39);
  s.down(13); // OK Filmler
  assert.equal(top().arg.kind, 'movie');
  assert.equal(geri.odak, false);
  s.down(38);
  s.down(39); // Diziler
  s.down(40); // ▼
  assert.equal(top().arg.kind, 'series');
  assert.equal(geri.odak, false);
  await bekle(SEKME_BEKLE_MS + 60);
  assert.equal(top().arg.kind, 'series', 'bekleyen geçiş kalmaz');
  // Ana sayfa sekmesi: durmak açmaz, OK ana sayfaya döner
  s.down(38);
  s.down(37, 1);
  for (let i = 0; i < 5; i++) s.down(37);
  assert.deepEqual(odakta(top()), ['home']);
  await bekle(SEKME_BEKLE_MS + 60);
  assert.equal(top().name, 'browse');
  s.down(13);
  assert.equal(top().name, 'home');
  assert.equal(geri.odak, false);
});

test('üst menü: Favoriler\'den sonra ▶ sağdaki düğmelere geçer; Ara ekranın aramasını, Kumanda telefon kumandasını, Ayarlar ayarları açar; Geri ana sayfaya döner', () => {
  const s = kur();
  let aranan = 0;
  ctx.reg.browse = (arg) => menuluEkran('browse', arg.kind, null, { arg, araAc: () => aranan++ });
  push(ctx.reg.browse({ kind: 'favs' }));
  s.down(38);
  s.down(39);
  assert.deepEqual(odakta(top()), ['ara']);
  s.down(13);
  assert.equal(aranan, 1);
  assert.equal(geri.odak, false);
  s.down(38);
  s.down(39);
  s.down(39);
  assert.deepEqual(odakta(top()), ['kumanda']);
  s.down(13);
  assert.equal(top().name, 'telefonkumanda');
  ctx.stack.pop();
  s.down(38);
  for (let i = 0; i < 3; i++) s.down(39);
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
  const d = top().dugmeler.filter((x) => x.getAttribute('data-ub') === 'spor')[0];
  // enYakin: tıklanan öğe çubuk düğmesi ('.top [data-ub]')
  d.matches = (sel) => sel === '.top [data-ub]';
  d.nodeType = 1;
  d.parentNode = null;
  s.click(d);
  assert.equal(top().name, 'spor');
});

test('sol menü kaldırıldı: kod, stil ve ekranlardaki bağları yok; bölüm ekranları üst menüyü kullanır', () => {
  assert.equal(existsSync(new URL('../webos/src/solmenu.js', import.meta.url)), false);
  const css = oku('webos/css/tv.css');
  assert.doesNotMatch(css, /\.rl-it|\.rl \{|rl-ekran/);
  for (const f of ['app.js', 'ctx.js', 'tema.js', 'vurgu.js', 'screens/browse.js', 'screens/spor.js', 'screens/search.js', 'screens/settings.js']) {
    assert.doesNotMatch(oku('webos/src/' + f), /solmenu|solKenar|solGir|solCik|katAcik|rl-it/, f);
  }
  assert.match(oku('webos/src/screens/browse.js'), /ustMenu\(SEKME\[kind\] \|\| null\)/);
  assert.match(oku('webos/src/screens/spor.js'), /ustMenu\('spor'\)/);
  assert.match(oku('webos/src/screens/home.js'), /ustMenu\(null, \{ sekmesiz: true \}\)/);
});
