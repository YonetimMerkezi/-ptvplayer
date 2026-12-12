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
  get firstChild() {
    return this.children[0] || (this._ilk = this._ilk || new F('ilk'));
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

test('Filmler: ızgara görünümü raflı vitrindir; yalnız görünen raflar sırayla yüklenir, ◀▶ rafta, ▼ raflar arasında gezer, en üstte ▲ üst menüye bırakılır, Yeşil liste görünümüne geçer', async () => {
  const { scr, cagri } = kurHizli('movie');
  assert.match(scr.el.className, /\braf\b/, 'raflı vitrin açıldı');
  await bekle(200);
  const yuklenen = cagri.map((c) => c[0]);
  assert.ok(yuklenen.length >= 2 && yuklenen.length <= 5, 'yalnız odak çevresindeki raflar yüklendi: ' + yuklenen.join(','));
  assert.deepEqual(yuklenen.slice(0, 2), ['k0', 'k1'], 'raflar kullanıcının sırasıyla, odaktan başlayarak');
  assert.deepEqual(scr.durum(), { raf: 0, afis: 0, cizili: 3 }, 'ilk rafın ilk afişi odakta; yalnız odak çevresindeki raflar çizili');
  const ilkRaf = scr.el.qs['.rf-in'].children[0];
  assert.equal(scr.onKey('right'), true);
  assert.deepEqual(scr.durum(), { raf: 0, afis: 1, cizili: 3 }, '▶ rafta bir sonraki afiş');
  assert.equal(scr.el.qs['.rf-in'].children[0], ilkRaf, 'odak değişince raf yeniden çizilmez (yalnız sınıf değişir)');
  assert.equal(scr.onKey('down'), true);
  assert.equal(scr.durum().raf, 1, '▼ bir sonraki raf');
  assert.equal(scr.onKey('up'), true);
  assert.equal(scr.onKey('up'), false, 'en üst rafta ▲: üst menü');
  ctx.reg = Object.assign({}, ctx.reg, { browse: browseScreen });
  assert.equal(scr.onKey('green'), true);
  assert.equal(ctx.store.setting('gorunum:movie'), 'liste', 'Yeşil: liste görünümü kalıcı seçilir');
  assert.doesNotMatch(top().el.className, /\braf\b/, 'ekran liste görünümüyle yeniden kuruldu');
});

test('raflar: devam rafı bitmemiş kayıtlardan kurulur (dizide bölüm → dizi, her dizi bir kez); rafta odak afiş görünür kalır', async () => {
  const { devamOgeleri, raflariKur, ilkGorunen } = await import('../webos/src/screens/raflar.js');
  const k = [
    { item: { id: 'm1', kind: 'movie' }, pos: 10, dur: 100000 },
    { item: { id: 'm2', kind: 'movie' }, pos: 99000, dur: 100000 },
    { item: { id: 'x', kind: 'episode', seriesId: '7', seriesName: 'Dizi' }, pos: 5, dur: 0 },
    { item: { id: 'y', kind: 'episode', seriesId: '7', seriesName: 'Dizi' }, pos: 5, dur: 0 },
    { item: { id: 'c', kind: 'live' }, pos: 0, dur: 0 },
  ];
  assert.deepEqual(devamOgeleri(k, 'movie').map((x) => x.id), ['m1']);
  assert.deepEqual(devamOgeleri(k, 'series').map((x) => [x.id, x.kind, x.name]), [['e7', 'series', 'Dizi']]);
  const r = raflariKur({ devam: [], favs: [{ id: 'f' }], kategoriler: [{ id: 'k1', name: 'A' }] });
  assert.deepEqual(r.map((x) => x.id), ['favs', 'k:k1'], 'boş devam rafı gösterilmez');
  assert.equal(ilkGorunen(0, 3, 8, 50), 0);
  assert.equal(ilkGorunen(0, 7, 8, 50), 1, 'sağ kenara gelince raf kayar');
  assert.equal(ilkGorunen(5, 4, 8, 50), 3, 'sola dönünce geri kayar');
  assert.equal(ilkGorunen(0, 49, 8, 50), 43, 'sonda boşluk kalmaz');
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
