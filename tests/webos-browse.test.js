// LG webOS gözatma: detaydan/oynatıcıdan Geri ile dönünce liste kaldığı satırda kalır (kategori yeniden yüklenip başa atlamaz).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

class F {
  constructor(tag) {
    Object.assign(this, { tag, className: '', style: {}, _html: '', textContent: '', children: [], attrs: {}, clientHeight: 600, clientWidth: 800, parentNode: null, nodeType: 1, l: {}, qs: {} });
  }
  set innerHTML(v) {
    this._html = v;
  }
  get innerHTML() {
    return this._html;
  }
  appendChild(c) {
    this.children.push(c);
    c.parentNode = this;
    return c;
  }
  removeChild(c) {
    this.children = this.children.filter((x) => x !== c);
    return c;
  }
  addEventListener() {}
  // sınıf listesi className metni üzerinden (ekranlar kök sınıflarını açıp kapatır)
  get classList() {
    const l = () => this.className.split(' ').filter(Boolean);
    const yaz = (x) => (this.className = x.join(' '));
    return {
      add: (c) => !l().includes(c) && yaz(l().concat(c)),
      remove: (c) => yaz(l().filter((x) => x !== c)),
      toggle: (c, on) => ((on === undefined ? !l().includes(c) : on) ? !l().includes(c) && yaz(l().concat(c)) : yaz(l().filter((x) => x !== c))),
      contains: (c) => l().includes(c),
    };
  }
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  getAttribute(k) {
    return k in this.attrs ? this.attrs[k] : null;
  }
  replaceChild(yeni, eski) {
    yeni.parentNode = this;
    return eski;
  }
  querySelector(sel) {
    if (!this.qs[sel]) {
      this.qs[sel] = new F('q');
      this.qs[sel].parentNode = this;
    }
    return this.qs[sel];
  }
  querySelectorAll() {
    return [];
  }
}
globalThis.window = globalThis.window || {};
globalThis.document = { createElement: (t) => new F(t), getElementById: () => null, querySelectorAll: () => [], documentElement: { style: {} }, body: new F('body') };
globalThis.getComputedStyle = () => ({ fontSize: '20px' });

const { ctx, push, pop, top } = await import('../webos/src/ctx.js');
const { createStore, bellekDepo } = await import('../webos/src/store.js');
const { browseScreen } = await import('../webos/src/screens/browse.js');

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const kanallar = Array.from({ length: 60 }, (_, i) => ({ id: 'c' + i, name: 'Kanal ' + i, kind: 'live', num: i + 1 }));

function kur() {
  ctx.stack.length = 0;
  ctx.root = new F('root');
  ctx.store = createStore(bellekDepo());
  const s = ctx.store.addSource({ type: 'xtream', name: 'T', server: 'http://srv:80', user: 'u', pass: 'p' });
  const say = { items: 0 };
  ctx._prov = {
    hasEpg: false,
    categories: async () => [{ id: 'k1', name: 'Ulusal' }, { id: 'k2', name: 'Spor' }],
    items: async () => {
      say.items++;
      return kanallar;
    },
  };
  ctx._provId = s.id;
  push({ el: new F('alt'), name: 'alt', onKey: () => false });
  const scr = browseScreen({ kind: 'live' });
  push(scr);
  return { scr, say };
}

test('gözatma: detaydan Geri ile dönünce liste kaldığı satırda kalır, kategori yeniden yüklenmez', async () => {
  const { scr, say } = kur();
  await bekle(400); // kategoriler gelir, ilk kategorinin kanalları yüklenir
  assert.equal(say.items, 1);
  scr.onKey('right'); // kategoriden listeye
  for (let i = 0; i < 7; i++) assert.equal(scr.onKey('down'), true);
  // başka ekran açılıp kapanır (detay → oynatıcı → Geri)
  push({ el: new F('detay'), name: 'detay', onKey: () => false });
  await bekle(20);
  pop();
  await bekle(450); // kategori odak zamanlayıcısı (260 ms) dolsun
  assert.equal(say.items, 1, 'geri dönüşte kategori yeniden yüklenmedi');
  // liste hâlâ 8. satırda: 7 kez ▲ ilk satıra iner; başa atlamış olsaydı ilk ▲ listeden çıkardı (false)
  for (let i = 0; i < 7; i++) assert.equal(scr.onKey('up'), true, i + 1 + '. ▲ satırda kaldı');
  assert.equal(scr.onKey('up'), true, 'ilk satırda ▲: içeriğin başlık çubuğu (Sıralama)');
  assert.equal(scr.onKey('up'), false, 'başlık çubuğunda ▲: üst menü');
});

// Kategori hızı: komşu kategoriler (canlı TV dahil) arka planda önceden yüklenir; bellekte hazır kategori bekletmeden açılır
function kurHizli(kind) {
  ctx.stack.length = 0;
  ctx.root = new F('root');
  ctx.store = createStore(bellekDepo());
  const s = ctx.store.addSource({ type: 'xtream', name: 'H', server: 'http://hiz:80', user: 'u', pass: 'p' });
  const cagri = []; // [kategori, ön plan mı]
  const hazir = {};
  ctx._prov = {
    type: 'xtream',
    hasEpg: false,
    categories: async () => Array.from({ length: 12 }, (_, i) => ({ id: 'k' + i, name: 'Kat ' + i })),
    hazir: (t, id) => !!hazir[id],
    items: async (t, id, grup) => {
      cagri.push([id, grup !== null]);
      await bekle(5);
      hazir[id] = true;
      return kanallar;
    },
  };
  ctx._provId = s.id;
  push({ el: new F('alt'), name: 'alt', onKey: () => false });
  const scr = browseScreen({ kind });
  push(scr);
  return { scr, cagri };
}

test('kategori hızı: açılan kategorinin komşuları (altta 2, üstte 1) içerik yerleşince tek zincirle arka planda yüklenir, hepsi bir kez', async () => {
  const { cagri } = kurHizli('live');
  await bekle(900);
  assert.deepEqual(cagri.map((c) => c[0]), ['k0'], 'önce yalnız seçili kategori; komşular içerik yerleşmeden başlamaz');
  await bekle(3600);
  const yuklenen = cagri.map((c) => c[0]);
  assert.equal(yuklenen[0], 'k0', 'önce seçili kategori ön planda');
  assert.deepEqual(cagri[0], ['k0', true]);
  for (const k of ['k1', 'k2']) assert.ok(yuklenen.indexOf(k) > 0, k + ' önceden yüklendi');
  assert.ok(yuklenen.indexOf('k3') < 0, 'uzaktaki kategoriler önceden yüklenmez (afişlerin bağlantılarını tüketmesin)');
  assert.ok(cagri.slice(1).every((c) => c[1] === false), 'önyükleme ön plan isteğini kesmeyen gruptan gider');
  assert.equal(new Set(yuklenen).size, yuklenen.length, 'aynı kategori iki kez istenmedi');
});

test('Filmler: önce kategori kartları açılır, kartlarda gezerken içerik yüklenmez; OK ile seçilen kategori hemen açılır (vitrin), Geri kartlara döner; kartlarda Geri üst menüye bırakılır', async () => {
  const { scr, cagri } = kurHizli('movie');
  await bekle(300);
  const kartlar = () => !/\bgizli\b/.test(scr.el.qs['.kc'].className);
  assert.equal(kartlar(), true, 'kategori kartları görünür');
  assert.match(scr.el.className, /\bkg\b/, 'vitrin ve arka plan görseli gizli');
  assert.equal(cagri.length, 0, 'kategori seçilmeden içerik istenmez');
  // kartlar 4 sütun: ▶ ▶ ▼ ile k6'ya
  scr.onKey('right');
  scr.onKey('right');
  scr.onKey('down');
  await bekle(400);
  assert.equal(cagri.length, 0, 'kartlarda gezinirken ağa istek gitmez');
  assert.equal(scr.onKey('ok'), true);
  await bekle(40);
  assert.deepEqual(cagri[0], ['k6', true], 'seçilen kategori ön planda hemen istendi');
  assert.equal(kartlar(), false, 'vitrine geçildi');
  assert.doesNotMatch(scr.el.className, /\bkg\b/);
  assert.equal(scr.el.qs['.ib'].qs['.ib-t'].textContent, 'Kat 6', 'vitrinin üstünde açık kategorinin adı');
  // Geri: kartlara dönülür, imleç açık kategoride; aynı kategori yeniden açılınca tekrar istenmez
  scr.onKey('left');
  assert.equal(scr.onKey('back'), true);
  assert.equal(kartlar(), true);
  scr.onKey('ok');
  await bekle(40);
  assert.equal(cagri.filter((c) => c[0] === 'k6' && c[1] === true).length, 1);
  // kartlarda Geri ve üst sıradaki ▲ ekrana ait değil: uygulama üst menüye çıkarır
  scr.onKey('back');
  assert.equal(scr.onKey('back'), false);
  assert.equal(scr.onKey('up'), true, 'imleç ikinci sıradaki k6\'da: ▲ üst sıraya');
  assert.equal(scr.onKey('up'), true, 'üst sırada ▲: kategori başlık çubuğu (sıra, Liste / Izgara)');
  assert.equal(kartlar(), true, 'başlık çubuğundayken kartlar görünür kalır');
  assert.equal(scr.onKey('up'), false, 'başlık çubuğunda ▲: üst menü');
});

test('yazı boyutu: kök boyut ve [data-fs] kademesi birlikte ayarlanır (sabit yükseklikli kutular en büyük boyutta sıkılaşır)', async () => {
  const { boyutla } = await import('../webos/src/ui.js');
  const kok = document.documentElement;
  const sakla = kok.setAttribute;
  const ozellik = {};
  kok.setAttribute = (k, v) => (ozellik[k] = v);
  try {
    const kademe = (o) => (boyutla(o), ozellik['data-fs']);
    assert.equal(kademe(0.9), 's');
    assert.equal(kademe(1), 'n');
    assert.equal(kademe(1.15), 'l');
    assert.equal(kademe(1.3), 'xl');
    assert.equal(kademe(0), 'n', 'geçersiz değer normal sayılır');
    boyutla(1.3);
    assert.equal(parseFloat(kok.style.fontSize), (720 / 54) * 1.3);
  } finally {
    kok.setAttribute = sakla;
    boyutla(1);
  }
});

test('Canlı TV: kategoriler hep solda görünür; ◀ ile kategorilere, ▶ ile kanallara geçilir; üst menüdeyken satır vurgulanmaz', async () => {
  const { scr } = kur();
  await bekle(400);
  assert.doesNotMatch(scr.el.qs['.kc'].className, /\bgizli\b/);
  assert.doesNotMatch(scr.el.className, /\bgz\b/, 'Canlı TV varsayılanı liste görünümü');
  assert.equal(scr.onKey('right'), true); // kategoriden listeye
  assert.equal(scr.onKey('left'), true); // listenin solunda ◀: kategoriler
  assert.equal(scr.onKey('right'), true);
  assert.doesNotMatch(scr.el.qs['.kc'].className, /\bgizli\b/, 'panel kapanıp açılmaz');
  assert.equal(scr.onKey('up'), true, 'listenin üst satırında ▲: içerik başlık çubuğu');
  assert.equal(scr.onKey('down'), true, '▼ listeye döner');
  assert.equal(scr.onKey('up'), true);
  assert.equal(scr.onKey('up'), false, 'başlık çubuğunda ▲ üst menüye bırakılır');
  assert.equal(scr.onKey('back'), true, 'başlık çubuğunda Geri listeye döner');
  assert.equal(scr.onKey('back'), false, 'listede Geri üst menüye bırakılır');
  scr.ustGir();
  scr.ustCik();
});

test('Canlı TV: başlık çubuğundan Izgara görünümü seçilir; ekran ızgarayla yeniden kurulur ve seçim kalıcıdır; kartta OK kanalları açar, Geri kartlara döner', async () => {
  const { scr } = kur();
  ctx.reg = { browse: browseScreen };
  await bekle(400);
  assert.equal(scr.onKey('up'), true, 'kategori sütununun en üstünde ▲: başlık çubuğu');
  for (let i = 0; i < 3; i++) scr.onKey('right'); // Kategori sırası → Klasörler → Liste → Izgara
  assert.equal(scr.onKey('ok'), true);
  const yeni = top();
  assert.notEqual(yeni, scr, 'ekran yeni görünümle yeniden kuruldu');
  assert.match(yeni.el.className, /\bgz\b/);
  assert.equal(ctx.store.setting('gorunum:live', null), 'izgara', 'görünüm kalıcı');
  yeni.onShow();
  await bekle(400);
  assert.equal(yeni.onKey('down'), true, 'başlık çubuğundan kartlara');
  assert.doesNotMatch(yeni.el.qs['.kc'].className, /\bgizli\b/);
  assert.equal(yeni.onKey('ok'), true, 'kartta OK: kategorinin kanalları');
  assert.match(yeni.el.qs['.kc'].className, /\bgizli\b/, 'kartlar kalkar, kanal listesi tam genişlikte');
  assert.equal(yeni.onKey('back'), true);
  assert.doesNotMatch(yeni.el.qs['.kc'].className, /\bgizli\b/, 'Geri kartlara döner');
});

test('sıralama: kanallarda da yeni eklenenler önce / eski önce seçilebilir; içerik başlığında geçerli sıralama yazar', () => {
  const b = readFileSync(new URL('../webos/src/screens/browse.js', import.meta.url), 'utf8');
  assert.match(b, /const izinli = kind === 'live' \? \['default', 'az', 'za', 'new', 'old'\]/);
  assert.match(b, /s\.textContent = 'Sıralama: ' \+ \(duzen\.sira === 'default' \? 'Varsayılan' : D\.siraKisa\(duzen\.sira\)\)/);
});

test('klasörler: kategori başlık çubuğunda Klasörler (yeni klasör, adlandır, sil); içerik başlık çubuğunda odaktaki öğeyi klasöre ekle / çıkar', () => {
  const b = readFileSync(new URL('../webos/src/screens/browse.js', import.meta.url), 'utf8');
  assert.match(b, /const KB_IDS = \['kat', 'klasor', 'liste', 'izgara'\];/);
  assert.match(b, /const IB_IDS = \['sirala', 'klasore'\];/);
  assert.match(b, /else if \(id === 'klasor'\) menu\.ac\(klasorMenusu\(\)\);/);
  assert.match(b, /const it = list && list\.items\.length \? list\.cur : null;\s*if \(!it \|\| \(it\.kind !== 'live' && it\.kind !== 'movie' && it\.kind !== 'series'\)\) return toast\('Önce listeden bir öğe seçin'\);\s*menu\.ac\(klasoreEkleMenusu\(it\)\);/);
  assert.match(b, /\{ ad: '＋ Yeni klasör…', calis: \(\) => yeniKlasor\(it\) \}/, 'eklerken yeni klasör de açılabilir');
});

test('kategori gezinme: sağdaki içerik her adımda çizilmez; odak kategoride durunca yüklenir, ön yükleme gezinirken durur', () => {
  const b = readFileSync(new URL('../webos/src/screens/browse.js', import.meta.url), 'utf8');
  assert.match(b, /onNo\+\+;\s*if \(katBasEl\) katBasEl\.textContent = c\.name \|\| '';/);
  assert.match(b, /katT = setTimeout\(\(\) => katYukle\(c\), hazir \? KAT_BEKLE_HAZIR : KAT_BEKLE_AG\);/);
  assert.ok(!/if \(hazir\) katYukle\(c\);/.test(b), 'hazır kategori bile her adımda çizilmez');
  assert.match(b, /if \(!secilenKat \|\| c\.klasor\) return katYukle\(c\);/, 'ilk açılışta ve klasörde bekleme yok');
});
