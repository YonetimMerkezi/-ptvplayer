// LG webOS oynatıcı: kumanda odağı (Geri düğmesi, düğme çubuğu, kanal listesi, ▲▼ kanal değiştirme ayarı).
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

const temizle = []; // oluşturulan oynatıcıların zamanlayıcıları, test başarısız olsa da kapatılır
test.after(() => temizle.forEach((f) => f()));

class F {
  constructor(tag) {
    Object.assign(this, { tag, className: '', style: {}, _html: '', textContent: '', children: [], attrs: {}, paused: true, currentTime: 0, duration: NaN, readyState: 0, clientHeight: 600, clientWidth: 800, parentNode: null, nodeType: 1, firstChild: { style: {} }, l: {}, qs: {} });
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
  addEventListener(a, f) {
    (this.l[a] = this.l[a] || []).push(f);
  }
  removeEventListener(a, f) {
    this.l[a] = (this.l[a] || []).filter((x) => x !== f);
  }
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  getAttribute(k) {
    return k in this.attrs ? this.attrs[k] : null;
  }
  removeAttribute(k) {
    delete this.attrs[k];
  }
  querySelector(sel) {
    if (!this.qs[sel] && sel === '.p-acts') this.qs[sel] = cubukSahte(new F('q'));
    return this.qs[sel] || (this.qs[sel] = new F('q'));
  }
  play() {
    this.paused = false;
  }
  pause() {
    this.paused = true;
  }
  load() {}
}
// Düğme çubuğu ölçümü: her düğme 50 px; çubuk genişliği CUBUK_GENISLIK (varsayılan 300: 6 düğme sığar, gerisi Diğer'e geçer)
let CUBUK_GENISLIK = 300;
function cubukSahte(el) {
  const idler = () => [...el._html.matchAll(/data-a="(\w+)"/g)].map((m) => m[1]);
  Object.defineProperty(el, 'clientWidth', { get: () => CUBUK_GENISLIK });
  Object.defineProperty(el, 'scrollWidth', { get: () => idler().length * 50 });
  Object.defineProperty(el, 'children', { get: () => idler().map((id) => ({ offsetWidth: 50, getAttribute: () => id })) });
  return el;
}
globalThis.window = globalThis.window || {};
globalThis.document = { createElement: (t) => new F(t), getElementById: () => null, querySelectorAll: () => [], documentElement: { style: {} }, body: new F('body') };
globalThis.getComputedStyle = () => ({ fontSize: '20px' });

const { ctx, push, pop, top } = await import('../webos/src/ctx.js');
const { createStore, bellekDepo } = await import('../webos/src/store.js');
const { playerScreen } = await import('../webos/src/screens/player.js');

const KANALLAR = [1, 2, 3].map((n) => ({ id: 'k' + n, kind: 'live', name: 'Kanal ' + n, num: n, streamId: 100 + n }));

function kur(ayar, liste, ag) {
  ctx.stack.length = 0;
  ctx.root = new F('root');
  ctx.store = createStore(bellekDepo());
  ctx.store.addSource({ type: 'xtream', name: 'T', server: 'http://srv:80', user: 'u', pass: 'p' });
  ctx.net = ag || { json: async () => ({ epg_listings: [] }), get: async () => '' };
  ctx.store.setSetting('kalite', 'auto'); // varsayılan 'en yüksek' HLS listesini önce çözer (eşzamansız); bu testler adresi hemen bekler — en yüksek kalite ayrı testlerde
  for (const k in ayar || {}) ctx.store.setSetting(k, ayar[k]);
  push({ el: new F('alt'), name: 'alt', onKey: () => false });
  const scr = playerScreen({ list: liste || KANALLAR, index: 0 });
  push(scr);
  const q = (sel) => scr.el.querySelector(sel);
  temizle.push(() => scr.destroy());
  return { scr, q, tus: (a) => scr.onKey(a), baslik: () => {
      const h = q('.p-title').innerHTML;
      const n = /class="p-no">([^<]*)</.exec(h);
      const a = /class="p-nm">([^<]*)</.exec(h);
      return (n ? n[1] + '  ' : '') + (a ? a[1] : '');
    }, cubuk: () => q('.p-acts').innerHTML, bitir: () => scr.destroy() };
}

test('oynatıcı: ▲ üstteki Geri düğmesine geçer, OK oynatıcıdan çıkar', () => {
  const o = kur();
  assert.equal(o.tus('up'), true);
  assert.equal(o.q('.top-back').className, 'top-back on');
  assert.equal(o.baslik(), '1  Kanal 1', 'kanal değişmedi');
  o.tus('ok');
  assert.equal(top().name, 'alt', 'Geri düğmesinde OK ekranı kapatır');
  o.bitir();
});

test('oynatıcı: ▼ düğme çubuğuna iner, ◀▶ düğme seçer, ▲ Geri düğmesine, ▼ yayına döner', () => {
  const o = kur();
  assert.ok(!/p-b on/.test(o.cubuk()));
  o.tus('down');
  assert.match(o.cubuk(), /p-b on" data-a="list"/);
  o.tus('right');
  assert.match(o.cubuk(), /p-b on" data-a="last"/);
  o.tus('left');
  o.tus('up');
  assert.equal(o.q('.top-back').className, 'top-back on');
  assert.ok(!/p-b on/.test(o.cubuk()), 'çubuktaki seçim kalktı');
  o.tus('down'); // Geri düğmesinden çubuğa
  o.tus('down'); // çubuktan yayına
  assert.equal(o.q('.top-back').className, 'top-back');
  assert.ok(!/p-b on/.test(o.cubuk()));
  assert.equal(o.baslik(), '1  Kanal 1', 'hiçbir adımda kanal değişmedi');
  o.bitir();
});

test('oynatıcı: kanal listesi açılır, seçilen kanal oynar, Geri listeyi kapatır', () => {
  const o = kur();
  o.tus('down');
  o.tus('ok'); // Kanallar
  assert.equal(o.q('.p-list').className, 'p-list on');
  o.tus('down');
  o.tus('down');
  o.tus('ok');
  assert.equal(o.baslik(), '3  Kanal 3');
  assert.equal(o.q('.p-list').className, 'p-list', 'seçimden sonra liste kapanır');
  o.tus('ok'); // odak düğme çubuğunda kaldı: "Kanallar" yeniden açılır
  assert.equal(o.q('.p-list').className, 'p-list on');
  o.tus('back');
  assert.equal(o.q('.p-list').className, 'p-list');
  assert.equal(top().name, 'player', 'Geri yalnız listeyi kapattı');
  o.bitir();
});

test('oynatıcı: P+ sonraki, P− önceki kanalı açar; ▲▼ varsayılanda değiştirmez; ayar açılırsa ▼ sonraki, ▲ önceki', () => {
  const o = kur();
  o.tus('chup');
  assert.equal(o.baslik(), '2  Kanal 2', 'P+ sonraki kanal');
  o.tus('chdown');
  assert.equal(o.baslik(), '1  Kanal 1', 'P− önceki kanal');
  o.bitir();
  const z = kur({ arrowZap: true });
  z.tus('down');
  assert.equal(z.baslik(), '2  Kanal 2', 'ayar açıkken ▼ kanal değiştirir');
  z.tus('up');
  assert.equal(z.baslik(), '1  Kanal 1');
  assert.equal(z.q('.top-back').className, '', 'Geri düğmesine geçilmedi');
  z.bitir();
});

test('oynatıcı: Geri tuşu her odakta çıkar; numara tuşu odağı yayına döndürüp kanal seçer', () => {
  const o = kur();
  o.tus('down');
  o.tus('back');
  assert.equal(top().name, 'alt');
  o.bitir();
  const p = kur();
  p.tus('up');
  p.tus('num2');
  assert.equal(p.q('.top-back').className, 'top-back', 'sayı tuşu odağı yayına döndürür');
  p.bitir();
});

// Düğme çubuğunda n. düğmeye gidip OK basar (canlıda sıra: Kanallar, Önceki, Favori, Ses, Altyazı, Ekran, Senkron, Bilgi, Uyku, Biçim)
// Düğmeyi adıyla açar: çubuktaysa ▶ ile gelinir; az kullanılanlar Diğer (⋯) penceresindedir: Diğer'e gelip Tamam, ▼ ile satır, Tamam
function dugmeAc(o, id) {
  o.tus('down');
  const cubukta = (x) => new RegExp('data-a="' + x + '"').test(o.cubuk());
  const hedef = cubukta(id) ? id : 'more';
  for (let i = 0; i < 20 && !new RegExp('p-b on[^"]*" data-a="' + hedef + '"').test(o.cubuk()); i++) o.tus('right');
  o.tus('ok');
  if (hedef === 'more') {
    const pen = () => o.q('.p-more').innerHTML;
    for (let i = 0; i < 20 && !new RegExp('p-mi on" data-a="' + id + '"').test(pen()); i++) o.tus('down');
    assert.match(pen(), new RegExp('p-mi on" data-a="' + id + '"'), id + ' Diğer penceresinde');
    o.tus('ok');
  }
}

test('oynatıcı: Ses düğmesi ses yollarını listeler, seçileni açar ve paneli kapatır', () => {
  const o = kur();
  const v = o.q('#vid');
  v.audioTracks = [{ label: '', language: 'tur', enabled: true }, { label: 'Dublaj', language: 'eng', enabled: false }];
  dugmeAc(o, 'audio');
  assert.equal(o.q('.p-pick').className, 'p-pick on');
  assert.match(o.q('.p-pick').innerHTML, /Türkçe/);
  assert.match(o.q('.p-pick').innerHTML, /Dublaj \(İngilizce\)/);
  o.tus('down');
  o.tus('ok');
  assert.equal(v.audioTracks[1].enabled, true);
  assert.equal(v.audioTracks[0].enabled, false);
  assert.equal(o.q('.p-pick').className, 'p-pick', 'seçim yapılınca panel kapanır');
  assert.equal(top().name, 'player');
  o.bitir();
});

test('oynatıcı çubuğu: sığıyorsa tüm düğmeler görünür, Diğer düğmesi yok', () => {
  CUBUK_GENISLIK = 2000;
  try {
    const o = kur();
    const cubuk = () => [...o.cubuk().matchAll(/data-a="(\w+)"/g)].map((m) => m[1]);
    assert.deepEqual(cubuk(), ['list', 'last', 'fav', 'audio', 'sub', 'aspect', 'sync', 'info', 'sleep', 'fmt', 'rec'], 'canlı: hepsi çubukta');
    o.bitir();
    const f = kur({}, [{ id: 'm1', kind: 'movie', name: 'Film', streamId: 5, ext: 'mp4' }]);
    assert.deepEqual([...f.cubuk().matchAll(/data-a="(\w+)"/g)].map((m) => m[1]), ['rw', 'pp', 'ff', 'audio', 'sub', 'aspect', 'sync', 'info', 'sleep'], 'film: hepsi çubukta');
    f.bitir();
  } finally {
    CUBUK_GENISLIK = 300;
  }
});

test('oynatıcı çubuğu: sığmayanlar (önce az kullanılanlar, sondan başa) Diğer penceresinde; ▲▼ seçer, Tamam yapar, Geri kapatır', () => {
  const o = kur();
  const cubuk = () => [...o.cubuk().matchAll(/data-a="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(cubuk(), ['list', 'last', 'audio', 'sub', 'rec', 'more'], 'canlı: Kanallar, Önceki, Ses, Altyazı, Kayıt + Diğer');
  o.tus('down');
  for (let i = 0; i < 10; i++) o.tus('right');
  assert.match(o.cubuk(), /p-b on" data-a="more"/, 'son düğme Diğer');
  o.tus('ok');
  assert.equal(o.q('.p-more').className, 'p-more on');
  assert.deepEqual([...o.q('.p-more').innerHTML.matchAll(/data-a="(\w+)"/g)].map((m) => m[1]), ['fav', 'aspect', 'sync', 'info', 'sleep', 'fmt']);
  assert.match(o.q('.p-more').innerHTML, /p-mi on" data-a="fav"/);
  o.tus('down');
  assert.match(o.q('.p-more').innerHTML, /p-mi on" data-a="aspect"/);
  o.tus('back');
  assert.equal(o.q('.p-more').className, 'p-more', 'Geri pencereyi kapatır');
  assert.equal(top().name, 'player', 'oynatıcıdan çıkılmaz');
  assert.match(o.cubuk(), /p-b on" data-a="more"/, 'odak Diğer düğmesine döner');
  o.tus('ok');
  o.tus('down');
  o.tus('ok'); // Ekran
  assert.equal(o.q('.p-more').className, 'p-more', 'seçince pencere kapanır');
  assert.equal(o.q('.p-pick').className, 'p-pick on', 'seçilen iş yapıldı (Ekran paneli)');
  o.bitir();
});

test('oynatıcı çubuğu: Diğer açıkken ◀▶ pencereyi kapatmaz; kanal tuşu pencereyi kapatır ve kanalı değiştirir; pencere açıkken çubuk gizlenmez', () => {
  const o = kur();
  o.tus('down');
  for (let i = 0; i < 10; i++) o.tus('right');
  o.tus('ok');
  o.tus('right');
  o.tus('left');
  assert.equal(o.q('.p-more').className, 'p-more on', '◀▶ pencerede bir şey yapmaz');
  assert.equal(o.q('.p-ov').className, 'p-ov on');
  const once = o.baslik();
  o.tus('chup');
  assert.equal(o.q('.p-more').className, 'p-more', 'kanal tuşu pencereyi kapatır');
  assert.notEqual(o.baslik(), once, 've kanal değişir');
  o.bitir();
});

test('oynatıcı çubuğu: uyku kuruluysa düğme çubuğa gelir ve kalan süreyi adıyla yazar', () => {
  const o = kur();
  o.tus('down');
  for (let i = 0; i < 10; i++) o.tus('right');
  o.tus('ok');
  for (let i = 0; i < 4; i++) o.tus('down'); // Uyku
  assert.match(o.q('.p-more').innerHTML, /p-mi on" data-a="sleep"/);
  o.tus('ok');
  assert.match(o.cubuk(), /class="p-b st" data-a="sleep"[\s\S]*?<em>15 dk<\/em>/);
  o.bitir();
});

test('oynatıcı: Geri ve ◀ paneli kapatır, ekrandan çıkarmaz', () => {
  const o = kur();
  o.q('#vid').audioTracks = [{ label: '', language: 'tur', enabled: true }, { label: 'Dublaj', language: 'eng', enabled: false }];
  dugmeAc(o, 'audio');
  assert.equal(o.q('.p-pick').className, 'p-pick on');
  o.tus('back');
  assert.equal(o.q('.p-pick').className, 'p-pick');
  assert.equal(top().name, 'player', 'Geri yalnız paneli kapattı');
  o.tus('ok'); // odak çubukta kaldı: Ses yeniden açılır
  assert.equal(o.q('.p-pick').className, 'p-pick on');
  o.tus('left');
  assert.equal(o.q('.p-pick').className, 'p-pick', '◀ yan ayarı olmayan paneli kapatır');
  assert.equal(top().name, 'player');
  o.bitir();
});

test('oynatıcı: ses/altyazı yolu yoksa panel bunu söyler, çıkmaz', () => {
  const o = kur();
  dugmeAc(o, 'audio');
  assert.match(o.q('.p-pick').innerHTML, /bildirilmedi/);
  o.tus('ok');
  assert.equal(o.q('.p-pick').className, 'p-pick');
  o.tus('right'); // odak çubukta kaldı: Altyazı
  o.tus('ok');
  assert.match(o.q('.p-pick').innerHTML, /altyazı bildirilmedi/);
  o.bitir();
});

test('oynatıcı: Altyazı düğmesi altyazıyı açar ve kapatır', () => {
  const o = kur();
  const v = o.q('#vid');
  v.textTracks = [{ kind: 'subtitles', label: 'Türkçe', language: 'tur', mode: 'disabled' }, { kind: 'metadata', label: 'x', mode: 'disabled' }];
  dugmeAc(o, 'sub');
  assert.match(o.q('.p-pick').innerHTML, /Kapalı/);
  o.tus('down');
  o.tus('ok');
  assert.equal(v.textTracks[0].mode, 'showing');
  assert.equal(v.textTracks[1].mode, 'disabled', 'altyazı olmayan iz dokunulmadı');
  assert.equal(o.q('.p-pick').className, 'p-pick', 'seçim yapılınca panel kapanır');
  o.tus('ok'); // odak çubukta kaldı: Altyazı paneli yeniden açılır, seçili satır = açık olan
  o.tus('up');
  o.tus('ok');
  assert.equal(v.textTracks[0].mode, 'disabled');
  assert.equal(o.q('.p-pick').className, 'p-pick');
  o.bitir();
});

test('oynatıcı: Ekran düğmesi boyutu seçer, ayara yazar ve videoya uygular', () => {
  const o = kur();
  const v = o.q('#vid');
  assert.equal(v.style.objectFit, 'fill', 'kanallar varsayılan olarak ekranı tam doldurur (Uzat)');
  dugmeAc(o, 'aspect');
  assert.match(o.q('.p-pick').innerHTML, /Yakınlaştır %25/);
  assert.match(o.q('.p-pick').innerHTML, /Ekran boyutu · kanallar/);
  for (let i = 0; i < 2; i++) o.tus('down'); // açılışta seçili: Uzat → Yakınlaştır %10 → Yakınlaştır %25
  o.tus('ok');
  assert.equal(ctx.store.setting('aspectLive', ''), 'z125', 'kanallarda ayrı ayara yazılır');
  assert.equal(ctx.store.setting('aspect', ''), '', 'film/dizi ayarı değişmez');
  assert.equal(v.style.transform, 'scale(1.25)');
  assert.equal(v.style.objectFit, 'contain');
  assert.equal(o.q('.p-pick').className, 'p-pick', 'seçim yapılınca panel kapanır');
  o.tus('ok'); // odak çubuktaki Diğer'de: pencere son seçilen satırla (Ekran) açılır
  o.tus('ok'); // Ekran paneli yeniden açılır; seçili satır = Yakınlaştır %25
  for (let i = 0; i < 7; i++) o.tus('up');
  o.tus('ok');
  assert.equal(v.style.transform, '');
  assert.equal(v.style.objectFit, 'contain');
  o.bitir();
});

test('oynatıcı: film/dizi özgün oranda (Sığdır) açılır; kanal ve film oranı ayrı saklanır', () => {
  const film = kur({}, [{ id: 'fx', kind: 'movie', name: 'Film', streamId: 5, ext: 'mp4' }]);
  assert.equal(film.q('#vid').style.objectFit, 'contain');
  film.bitir();
  const kanal = kur({ aspect: 'cover' }, undefined);
  assert.equal(kanal.q('#vid').style.objectFit, 'fill', 'film oranı ayarı kanalları etkilemez');
  kanal.bitir();
  const secili = kur({ aspectLive: 'cover' }, undefined);
  assert.equal(secili.q('#vid').style.objectFit, 'cover', 'kanallarda yapılan seçim korunur');
  secili.bitir();
});

test('oynatıcı: Senkron ◀▶ ile 1 ms adımla (basılı tutunca hızlanarak) sesi geciktirir; Web Audio yoksa uyarır ve sıfırda kalır', () => {
  const o = kur();
  dugmeAc(o, 'sync');
  assert.match(o.q('.p-pick').innerHTML, /0 ms/);
  o.tus('right'); // Web Audio yok: desteklenmiyor
  assert.match(o.q('.p-pick').innerHTML, /0 ms/);
  o.bitir();
  const gecik = { delayTime: { value: 0 }, connect() {} };
  globalThis.window.AudioContext = class {
    constructor() {
      this.destination = {};
    }
    createMediaElementSource() {
      return { connect() {} };
    }
    createDelay() {
      return gecik;
    }
    close() {}
  };
  try {
    const z = kur();
    dugmeAc(z, 'sync');
    z.tus('right');
    z.tus('right');
    assert.match(z.q('.p-pick').innerHTML, /2 ms/);
    assert.equal(gecik.delayTime.value, 0.002);
    z.tus('left');
    assert.equal(gecik.delayTime.value, 0.001);
    z.tus('left');
    z.tus('left'); // 0'ın altına inilmez (DelayNode sesi yalnız geciktirir)
    assert.equal(gecik.delayTime.value, 0);
    assert.match(z.q('.p-pick').innerHTML, />0 ms</);
    for (let i = 0; i < 8; i++) z.tus('right'); // seri hâlâ sürüyor (önceki 5 basışla 13 basış): ilk 6 basış 1 ms, sonrakiler 5 ms
    assert.equal(gecik.delayTime.value, 0.036, '1×1 + 7×5 = 36 ms');
    z.tus('down');
    z.tus('ok'); // Sıfırla
    assert.equal(gecik.delayTime.value, 0);
    z.tus('back');
    z.bitir();
  } finally {
    delete globalThis.window.AudioContext;
  }
});

test('oynatıcı: kumandanın Bilgi tuşu bilgi panelini açar ve kapatır', () => {
  const o = kur();
  o.tus('info');
  assert.equal(o.q('.p-pick').className, 'p-pick on');
  assert.match(o.q('.p-pick').innerHTML, /Kanal 1/);
  assert.match(o.q('.p-pick').innerHTML, /Kaynak/);
  o.tus('info');
  assert.equal(o.q('.p-pick').className, 'p-pick');
  o.bitir();
});

// ---- Harici altyazı
const SRT = '1\n00:00:10,000 --> 00:00:12,000\nMerhaba dünya\n\n2\n00:00:20,000 --> 00:00:22,000\nİkinci satır\n';
const FILM = { id: 'f1', kind: 'movie', name: 'TR | Esaret (1994)', year: '1994', streamId: 7, ext: 'mp4' };
function altyaziAgi(durum = {}) {
  const istek = [];
  return {
    istek,
    json: async (url) => {
      istek.push(url);
      if (url.indexOf('/catalog/series/top/search=') >= 0) return { metas: [{ id: 'tt0903747', name: 'Dizi', year: '2008–2013' }] };
      if (url.indexOf('/subtitles/series/tt0903747:1:1.json') >= 0) return { subtitles: [{ id: '1', url: 'http://altyazi.test/d.srt', lang: 'tur' }] };
      if (url.indexOf('/catalog/movie/top/search=') >= 0) return { metas: [{ id: 'tt0111161', name: 'Esaret', year: '1994' }, { id: 'tt9', name: 'Esaret', year: '2015' }] };
      if (url.indexOf('/subtitles/movie/tt0111161.json') >= 0) {
        if (durum.bos) return { subtitles: [] };
        return { subtitles: [{ id: '1', url: 'http://altyazi.test/en.srt', lang: 'eng' }, { id: '2', url: 'http://altyazi.test/tr.srt', lang: 'tur' }] };
      }
      return { epg_listings: [] };
    },
    get: async (url) => {
      istek.push(url);
      return SRT;
    },
  };
}
const altMetin = (o) => o.q('.p-sub').children[0].textContent; // metin, .p-sub içindeki span'da
const bekle = (ms = 5) => new Promise((r) => setTimeout(r, ms));
// Koşul gerçekleşene kadar (en çok 3 sn) bekler: ağ sahtesi zamanlayıcılardan geçtiği için süre sabit varsayılmaz
async function bekleKadar(f, ad) {
  for (let i = 0; i < 150 && !f(); i++) await bekle(20);
  assert.ok(f(), ad + ' bekleniyordu');
}

test('altyazı: film için ara → Türkçe listenin başında → seç → metin zamanında görünür, kaydır ve kapat', async () => {
  const ag = altyaziAgi();
  const o = kur({}, [FILM], ag);
  const v = o.q('#vid');
  v.textTracks = [];
  dugmeAc(o, 'sub'); // Altyazı
  assert.match(o.q('.p-pick').innerHTML, /Altyazı ara…/);
  assert.match(o.q('.p-pick').innerHTML, /gömülü altyazısını uygulamaya vermiyor/);
  o.tus('down'); // Kapalı → Altyazı ara…
  o.tus('ok');
  assert.match(o.q('.p-pick').innerHTML, /aranıyor/);
  await bekleKadar(() => /Altyazı seç/.test(o.q('.p-pick').innerHTML), 'altyazı listesi');
  assert.ok(ag.istek.some((u) => /catalog\/movie\/top\/search=Esaret\.json/.test(u)), 'katalog adı temizlenip aranır');
  assert.ok(ag.istek.some((u) => u.endsWith('/subtitles/movie/tt0111161.json')), 'yıl uyan IMDb kimliğiyle altyazı istenir');
  const html = o.q('.p-pick').innerHTML;
  assert.match(html, /Altyazı seç/);
  assert.ok(html.indexOf('Türkçe') < html.indexOf('İngilizce'), 'Türkçe önce');
  o.tus('ok'); // Türkçe
  await bekleKadar(() => o.q('.p-pick').className === 'p-pick', 'panelin kapanması');
  assert.equal(o.q('.p-pick').className, 'p-pick', 'seçilince panel kapanır');
  assert.ok(ag.istek.includes('http://altyazi.test/tr.srt'));
  v.currentTime = 11;
  await bekle(300); // 250 ms'lik çizim döngüsü
  assert.equal(altMetin(o), 'Merhaba dünya');
  assert.equal(o.q('.p-sub').className, 'p-sub on');
  v.currentTime = 15;
  await bekle(300);
  assert.equal(altMetin(o), '');
  // Kaydır: altyazıyı 1 sn geciktir → 11 sn'de artık görünmez, 11,5 sn'de görünür? (kayma +1 sn: metin 11 sn'de başlar)
  o.tus('ok'); // çubukta Altyazı düğmesi: panel yeniden açılır
  const satirlar = o.q('.p-pick').innerHTML;
  assert.match(satirlar, /Türkçe \(harici\)/);
  assert.match(satirlar, /Altyazıyı kaydır/);
  o.tus('down'); // seçili satır "Türkçe (harici)" → "Altyazıyı kaydır"
  o.tus('ok');
  assert.match(o.q('.p-pick').innerHTML, /Altyazı senkronu/);
  o.tus('right'); // 0,1 sn adım
  assert.match(o.q('.p-pick').innerHTML, /\+0,1 sn/);
  for (let i = 0; i < 9; i++) o.tus('right'); // toplam +1,0 sn (art arda 10 basışa kadar adım büyümez)
  assert.match(o.q('.p-pick').innerHTML, /\+1,0 sn/);
  v.currentTime = 10.5;
  await bekle(300);
  assert.equal(altMetin(o), '', '10,5 sn − 1 sn = 9,5 sn: henüz yok');
  v.currentTime = 11.5;
  await bekle(300);
  assert.equal(altMetin(o), 'Merhaba dünya');
  o.tus('back');
  // Kapalı: katman temizlenir
  o.tus('ok'); // panel yeniden açılır, seçili satır "Türkçe (harici)"
  o.tus('up'); // Kapalı
  o.tus('ok');
  assert.equal(altMetin(o), '');
  assert.equal(o.q('.p-sub').className, 'p-sub');
  o.bitir();
});

test('altyazı: Türkçe ad katalogda başka adla çıkar → "Hangi yapım?" seçtirilir, seçilince altyazılar gelir', async () => {
  const ag = altyaziAgi();
  const baz = ag.json;
  ag.json = async (url) => {
    if (/search=Esaretin%20Bedeli\.json/.test(url)) {
      ag.istek.push(url);
      return { metas: [{ id: 'tt0111161', name: 'The Shawshank Redemption', releaseInfo: '1994' }, { id: 'tt0293927', name: 'Shawshank: The Redeeming Feature', releaseInfo: '2001' }] };
    }
    return baz(url);
  };
  const o = kur({}, [{ id: 'f2', kind: 'movie', name: 'TR | Esaretin Bedeli (1994)', year: '1994', streamId: 8, ext: 'mp4' }], ag);
  o.q('#vid').textTracks = [];
  dugmeAc(o, 'sub');
  o.tus('down');
  o.tus('ok');
  await bekleKadar(() => /Hangi yapım\?/.test(o.q('.p-pick').innerHTML), 'aday listesi');
  const html = o.q('.p-pick').innerHTML;
  assert.match(html, /The Shawshank Redemption \(1994\)/);
  assert.ok(html.indexOf('(1994)') < html.indexOf('(2001)'), 'yılı uyan aday önce');
  assert.ok(!ag.istek.some((u) => /\/subtitles\//.test(u)), 'kullanıcı seçmeden altyazı istenmez');
  o.tus('ok'); // ilk aday
  await bekleKadar(() => /Altyazı seç/.test(o.q('.p-pick').innerHTML), 'altyazı listesi');
  assert.ok(ag.istek.some((u) => u.endsWith('/subtitles/movie/tt0111161.json')));
  o.tus('ok');
  await bekleKadar(() => o.q('.p-pick').className === 'p-pick', 'panelin kapanması');
  assert.ok(ag.istek.includes('http://altyazi.test/tr.srt'));
  o.bitir();
});

test('altyazı: sağlayıcının IMDb kimliği doğrudan kullanılır (arama yok); yanlışsa "Başka yapım seç" adayları getirir ve seçim kalıcı saklanır', async () => {
  const ag = altyaziAgi();
  const baz = ag.json;
  ag.json = async (url) => {
    if (/action=get_vod_info/.test(url)) {
      ag.istek.push(url);
      return { info: { o_name: 'The Dark Knight', imdb_id: 'tt0468569', tmdb_id: '155' } };
    }
    if (/\/subtitles\/movie\/tt0468569\.json$/.test(url)) {
      ag.istek.push(url);
      return { subtitles: [{ id: '1', url: 'http://altyazi.test/tr2.srt', lang: 'tur' }, { id: '2', url: 'http://altyazi.test/en2.srt', lang: 'eng' }] };
    }
    if (/\/meta\/movie\/tt0468569\.json/.test(url)) {
      ag.istek.push(url);
      return { meta: { name: 'The Dark Knight', year: '2008', moviedb_id: 155 } };
    }
    if (/media-imdb\.com\/suggestion/.test(url)) {
      ag.istek.push(url);
      return { d: [{ id: 'tt0293927', l: 'Shawshank: The Redeeming Feature', y: 2001, qid: 'video' }, { id: 'tt0468570', l: 'Esaretin Bedeli II', y: 1994, qid: 'movie' }] };
    }
    return baz(url);
  };
  const o = kur({}, [{ id: 'f3', kind: 'movie', name: 'TR | Kara Şövalye (1994)', year: '1994', streamId: 9, ext: 'mp4' }], ag);
  o.q('#vid').textTracks = [];
  dugmeAc(o, 'sub');
  o.tus('down');
  o.tus('ok');
  await bekleKadar(() => /Altyazı seç/.test(o.q('.p-pick').innerHTML), 'altyazı listesi');
  assert.ok(ag.istek.some((u) => u.endsWith('/subtitles/movie/tt0468569.json')), 'sağlayıcının IMDb kimliğiyle altyazı istenir');
  assert.ok(!ag.istek.some((u) => /media-imdb|catalog\/movie/.test(u)), 'kimlik belliyken arama yapılmaz');
  assert.match(o.q('.p-pick').innerHTML, /Altyazı seç · The Dark Knight \(2008\)/, 'kimlik sağlayıcıdan gelse de eşleşen yapımın adı başlıkta görünür');
  assert.match(o.q('.p-pick').innerHTML, /Başka yapım seç/);
  o.tus('down'); // Türkçe → İngilizce
  o.tus('down'); // → Başka yapım seç
  o.tus('ok');
  await bekleKadar(() => /Hangi yapım\?/.test(o.q('.p-pick').innerHTML), 'aday listesi');
  assert.match(o.q('.p-pick').innerHTML, /Esaretin Bedeli II \(1994\)/);
  o.tus('ok'); // ilk satır: yılı uyan aday
  await bekleKadar(() => ag.istek.some((u) => u.endsWith('/subtitles/movie/tt0468570.json')), 'seçilen yapımın altyazıları');
  const kayit = ctx.store.setting('altyaziEs', null);
  assert.equal(kayit.v['movie|kara sovalye|1994'], 'tt0468570', 'seçim kalıcı ayara yazıldı');
  o.bitir();
});

test('altyazı: dizi bölümünde sağlayıcının özgün adı ve IMDb kimliği kullanılır', async () => {
  const ag = altyaziAgi();
  const baz = ag.json;
  ag.json = async (url) => {
    if (/action=get_series_info/.test(url)) {
      ag.istek.push(url);
      return { info: { name: 'Kurtlar Vadisi', o_name: 'Valley of the Wolves', imdb_id: 'tt0903747' }, episodes: {} };
    }
    return baz(url);
  };
  const bolum = { id: 'ep1', kind: 'episode', name: 'Kurtlar Vadisi · 1', seriesName: 'Kurtlar Vadisi', seriesId: '55', season: 1, episodeNum: 1, episodeId: 1, ext: 'mp4' };
  const o = kur({}, [bolum], ag);
  o.q('#vid').textTracks = [];
  dugmeAc(o, 'sub');
  o.tus('down');
  o.tus('ok');
  await bekleKadar(() => /Altyazı seç/.test(o.q('.p-pick').innerHTML), 'altyazı listesi');
  assert.ok(ag.istek.some((u) => /action=get_series_info.*series_id=55/.test(u)), 'dizi bilgisi sağlayıcıdan alınır');
  assert.ok(ag.istek.some((u) => u.endsWith('/subtitles/series/tt0903747:1:1.json')));
  assert.ok(!ag.istek.some((u) => /catalog\/series/.test(u)), 'sağlayıcı kimliği varken arama yok');
  o.bitir();
});

test('altyazı: Altyazı görünümü boyut/renk/arka plan/konumu seçer, saklar ve örnek metin gösterir; Varsayılana dön', () => {
  const o = kur({}, [FILM], altyaziAgi());
  o.q('#vid').textTracks = [];
  dugmeAc(o, 'sub');
  assert.match(o.q('.p-pick').innerHTML, /Altyazı görünümü/);
  o.tus('down');
  o.tus('down'); // Kapalı → Altyazı ara… → Altyazı görünümü
  o.tus('ok');
  const html = o.q('.p-pick').innerHTML;
  assert.match(html, /Altyazı görünümü/);
  for (const a of ['Boyut', 'Renk', 'Arka plan', 'Konum', 'Varsayılana dön']) assert.ok(html.indexOf(a) >= 0, a);
  assert.match(html, /<b>Orta<\/b>/);
  assert.equal(altMetin(o), 'Altyazı örnek metni\nİkinci satır', 'ayar yapılırken örnek görünür');
  assert.equal(o.q('.p-sub').className, 'p-sub on');
  o.tus('right'); // Boyut: Orta → Büyük
  assert.equal(ctx.store.setting('subBoyut', 1), 2);
  assert.equal(o.q('.p-sub').className, 'p-sub sb2 on');
  o.tus('down');
  o.tus('right'); // Renk: Sarı
  o.tus('down');
  o.tus('right');
  o.tus('right'); // Arka plan: Siyah
  o.tus('down');
  o.tus('left'); // Konum: Altta → En yukarıda (başa sarar)
  assert.equal(o.q('.p-sub').className, 'p-sub sb2 sr1 sz2 sk2 on');
  assert.match(o.q('.p-pick').innerHTML, /<b>En yukarıda<\/b>/);
  o.tus('down'); // Varsayılana dön
  o.tus('ok');
  assert.equal(o.q('.p-sub').className, 'p-sub on');
  assert.equal(ctx.store.setting('subRenk', 0), 0);
  o.tus('right'); // Boyut'a dönmeden: seçili satır "Varsayılana dön", ◀▶ etkisiz
  assert.equal(o.q('.p-sub').className, 'p-sub on');
  o.tus('back');
  assert.equal(o.q('.p-pick').className, 'p-pick', 'Geri paneli kapatır');
  assert.equal(altMetin(o), '', 'örnek kalkar');
  assert.equal(o.q('.p-sub').className, 'p-sub');
  o.bitir();
});

test('altyazı: ayar kayıtlıysa harici altyazı onunla çizilir; panel kapanınca gerçek metin geri gelir', async () => {
  const o = kur({ subBoyut: 3, subRenk: 1 }, [FILM], altyaziAgi());
  const v = o.q('#vid');
  v.textTracks = [];
  dugmeAc(o, 'sub');
  o.tus('down');
  o.tus('ok');
  await bekleKadar(() => /Altyazı seç/.test(o.q('.p-pick').innerHTML), 'altyazı listesi');
  o.tus('ok');
  await bekleKadar(() => o.q('.p-pick').className === 'p-pick', 'panelin kapanması');
  v.currentTime = 11;
  await bekle(300);
  assert.equal(altMetin(o), 'Merhaba dünya');
  assert.equal(o.q('.p-sub').className, 'p-sub sb3 sr1 on', 'kayıtlı ayar uygulanır');
  o.tus('ok'); // Altyazı paneli: Kapalı, Türkçe (harici), kaydır, ara, görünüm
  for (let i = 0; i < 4; i++) o.tus('down');
  o.tus('ok');
  assert.match(o.q('.p-pick').innerHTML, /Altyazı görünümü/);
  assert.equal(altMetin(o), 'Altyazı örnek metni\nİkinci satır');
  o.tus('left'); // Boyut: Çok büyük → Büyük
  await bekle(300);
  assert.equal(altMetin(o), 'Altyazı örnek metni\nİkinci satır', 'harici metin örneği ezmez');
  o.tus('back');
  assert.equal(altMetin(o), 'Merhaba dünya', 'panel kapanınca gerçek altyazı döner');
  assert.equal(o.q('.p-sub').className, 'p-sub sb2 sr1 on');
  o.bitir();
});

test('altyazı: senkron 0,1 sn adımla ayarlanır; art arda basılınca adım büyür, yön değişince küçülür; Sıfırla 0 yapar', async () => {
  const o = kur({}, [FILM], altyaziAgi());
  const v = o.q('#vid');
  v.textTracks = [];
  dugmeAc(o, 'sub');
  o.tus('down');
  o.tus('ok');
  await bekleKadar(() => /Altyazı seç/.test(o.q('.p-pick').innerHTML), 'altyazı listesi');
  o.tus('ok');
  await bekleKadar(() => o.q('.p-pick').className === 'p-pick', 'panelin kapanması');
  o.tus('ok'); // Altyazı paneli: Kapalı, Türkçe (harici) [seçili], kaydır, ara, görünüm
  o.tus('down');
  o.tus('ok');
  assert.match(o.q('.p-pick').innerHTML, /Altyazı senkronu/);
  assert.match(o.q('.p-pick').innerHTML, /0,1 sn adımla/);
  o.tus('right');
  assert.match(o.q('.p-pick').innerHTML, /\+0,1 sn/);
  o.tus('left');
  o.tus('left');
  assert.match(o.q('.p-pick').innerHTML, /-0,1 sn/, 'yön değişince 0,1 sn adım');
  for (let i = 0; i < 12; i++) o.tus('right'); // seri: ilk 10 basış 0,1 sn, sonrakiler 0,5 sn
  assert.match(o.q('.p-pick').innerHTML, /\+1,9 sn/, '−0,1 + 10×0,1 + 2×0,5 = +1,9');
  o.tus('left'); // yön değişti: seri sıfırlanır
  assert.match(o.q('.p-pick').innerHTML, /\+1,8 sn/);
  for (let i = 0; i < 3; i++) o.tus('down'); // Geciktir, Şimdiki söze göre eşle, Hız düzeltme, Sıfırla
  o.tus('ok'); // Sıfırla
  assert.match(o.q('.p-pick').innerHTML, /<b>0,0 sn<\/b>/);
  o.bitir();
});

test('oynatıcı: kontroller bir süre sonra kendiliğinden kalkar (odak çubukta olsa da); panel açıkken ve duraklatılmışken kalmaz', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const o = kur();
    const v = o.q('#vid');
    v.paused = false;
    v.readyState = 4; // yayın başlamış sayılsın (30 sn'lik "yayın başlamadı" zamanlayıcısı hata göstermesin)
    const ov = () => o.q('.p-ov').className;
    o.tus('down'); // düğme çubuğu
    assert.equal(ov(), 'p-ov on');
    assert.match(o.cubuk(), /p-b on/);
    mock.timers.tick(7500);
    assert.equal(ov(), 'p-ov on', 'süre dolmadan kalkmaz');
    mock.timers.tick(1000);
    assert.equal(ov(), 'p-ov', 'odak çubukta iken de kalkar');
    assert.doesNotMatch(o.cubuk(), /p-b on/, 'odak yayına döner');
    o.tus('down'); // yayındaki ▼ çubuğu yeniden açar
    assert.equal(ov(), 'p-ov on');
    mock.timers.tick(6000);
    o.tus('right'); // her tuş süreyi yeniler
    mock.timers.tick(6000);
    assert.equal(ov(), 'p-ov on');
    mock.timers.tick(2500);
    assert.equal(ov(), 'p-ov');
    o.tus('down');
    o.tus('up'); // Geri düğmesi
    mock.timers.tick(8500);
    assert.equal(ov(), 'p-ov', 'odak Geri düğmesinde iken de kalkar');
    // Açık panel kontrolleri tutar; panel kapanınca süre işler
    o.tus('down');
    o.tus('right');
    o.tus('right');
    o.tus('right');
    o.tus('ok'); // Ses paneli
    assert.match(o.q('.p-pick').className, /on/);
    mock.timers.tick(10000);
    assert.equal(ov(), 'p-ov on', 'panel açıkken kontroller kalmaz');
    mock.timers.tick(3000); // panelin kendi 12 sn'lik süresi doldu
    assert.equal(o.q('.p-pick').className, 'p-pick');
    assert.equal(ov(), 'p-ov on');
    mock.timers.tick(8500);
    assert.equal(ov(), 'p-ov');
    // Duraklatılmış yayında kontroller kalır
    v.paused = true;
    o.tus('down');
    mock.timers.tick(30000);
    assert.equal(ov(), 'p-ov on', 'duraklatılmışken kalmaz');
    o.bitir();
  } finally {
    mock.timers.reset();
  }
});

const kayitIs = await import('../webos/src/kayit.js');
const sonraki = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); // bekleyen söz zincirleri bitsin (zamanlayıcılar sahte olabilir)
};

const ARSIVLI = [1, 2].map((n) => ({ id: 'a' + n, kind: 'live', name: 'Arşivli ' + n, num: n, streamId: String(200 + n), archive: true, archiveDays: 3 }));
const sunucuAgi = (ts) => ({ json: async (u) => (/get_short_epg/.test(u) ? { epg_listings: [] } : { server_info: { time_now: '2026-11-21 13:00:00', timestamp_now: ts } }), get: async () => '' });

test('geri sarma: arşivli kanalda "Geri sar" düğmesi Kayıt\'tan önce gelir; arşivsiz kanalda ve filmde yoktur', () => {
  CUBUK_GENISLIK = 400; // 8 düğme sığar: az kullanılanlar Diğer'e geçer, Geri sar ve Kayıt çubukta kalır
  const a = kur({}, ARSIVLI);
  CUBUK_GENISLIK = 300;
  assert.match(a.cubuk(), /data-a="geri"[^>]*><span class="p-i">[\s\S]*?<em>Geri sar<\/em><\/span><span class="p-b" data-a="rec">/);
  assert.match(a.q('.p-hint').innerHTML, /◀▶ Geri sar/);
  a.bitir();
  const b = kur();
  assert.ok(!/Geri sar/.test(b.cubuk()), 'arşivsiz kanal');
  assert.ok(!/Geri sar/.test(b.q('.p-hint').innerHTML));
  b.bitir();
});

test('geri sarma: ◀ tuşları birikir, kısa bekleyişten sonra arşiv adresi bir kez açılır; ▶ ile canlıya dönülür', async () => {
  const simdi = Date.UTC(2026, 10, 21, 10, 0, 0);
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: simdi });
  try {
    const o = kur({}, ARSIVLI, sunucuAgi(simdi / 1000));
    const vid = o.q('#vid');
    const canliUrl = vid.src;
    assert.match(canliUrl, /\/live\/u\/p\/201\./);
    assert.equal(o.tus('left'), true);
    o.tus('left');
    assert.equal(o.q('.p-geri').textContent, '◀ −10 dk', 'biriken hedef hemen görünür');
    assert.equal(vid.src, canliUrl, 'bekleyiş bitmeden akış değişmez');
    mock.timers.tick(800);
    await sonraki();
    assert.equal(vid.src, 'http://srv:80/timeshift/u/p/131/2026-11-21:12-50/201.ts', '10 dk geri, sunucu saatiyle 12:50; süre = geri kalış (bekleyişle 10 dk 1 sn) + 2 sa, dakikaya yukarı');
    assert.equal(o.q('.p-geri').className, 'p-geri on');
    vid.currentTime = 120; // 2 dk oynadı: canlıdan 8 dk geride
    mock.timers.tick(2 * 60000);
    assert.equal(o.q('.p-geri').textContent === '' || /−/.test(o.q('.p-geri').textContent), true);
    o.tus('right'); // 8 dk → 3 dk geride kalmak değil: ▶ 5 dk ileri
    mock.timers.tick(800);
    await sonraki();
    assert.match(vid.src, /timeshift/, 'hâlâ arşivde');
    o.tus('rw');
    o.tus('ff');
    o.tus('ff');
    mock.timers.tick(800);
    await sonraki();
    assert.match(vid.src, /\/live\/u\/p\/201\./, 'canlıdan fazla ileri sarınca canlıya dönülür');
    assert.equal(o.q('.p-geri').className, 'p-geri');
    o.bitir();
  } finally {
    mock.timers.reset();
  }
});

test('geri sarma: panel 5-90 dk ve "Programın başına" sunar; seçilince arşiv açılır, "Canlıya dön" canlıya geri getirir; kanal değişince canlıdan başlar', async () => {
  const simdi = Date.UTC(2026, 10, 21, 10, 0, 0);
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: simdi });
  try {
    const ag = {
      json: async (u) => (/get_short_epg/.test(u) ? { epg_listings: [{ title: Buffer.from('Haber').toString('base64'), start_timestamp: String(simdi / 1000 - 40 * 60), stop_timestamp: String(simdi / 1000 + 20 * 60) }] } : { server_info: { time_now: '2026-11-21 13:00:00', timestamp_now: simdi / 1000 } }),
      get: async () => '',
    };
    const o = kur({}, ARSIVLI, ag);
    mock.timers.tick(1500); // EPG zamanlayıcısı
    await sonraki();
    const vid = o.q('#vid');
    o.tus('down');
    for (let i = 0; i < 20 && !/p-b on" data-a="geri"/.test(o.cubuk()); i++) o.tus('right');
    assert.match(o.cubuk(), /p-b on" data-a="geri"/);
    o.tus('ok');
    const h = o.q('.p-pick').innerHTML;
    assert.match(h, /Geri sar/);
    for (const d of ['5 dk geri', '15 dk geri', '30 dk geri', '60 dk geri', '90 dk geri', 'Programın başına']) assert.ok(h.indexOf(d) >= 0, d + ' yok');
    assert.ok(h.indexOf('Canlıya dön') < 0, 'canlıdayken "Canlıya dön" yok');
    o.tus('down'); // 15 dk geri
    o.tus('ok');
    await sonraki();
    assert.equal(vid.src, 'http://srv:80/timeshift/u/p/136/2026-11-21:12-45/201.ts');
    // arşivdeyken panelde "Canlıya dön" en üstte
    if (!/p-b on/.test(o.cubuk())) o.tus('down'); // panel kapanınca odak çubukta kalır
    for (let i = 0; i < 20 && !/p-b on" data-a="geri"/.test(o.cubuk()); i++) o.tus('right');
    o.tus('ok');
    assert.match(o.q('.p-pick').innerHTML, /Canlıya dön/);
    o.tus('ok');
    await sonraki();
    assert.match(vid.src, /\/live\/u\/p\/201\./);
    // arşivdeyken kanal değişirse yeni kanal canlıdan açılır
    o.tus('down'); // çubuktan yayına dön: ◀▶ yine geri sarar
    o.tus('left');
    mock.timers.tick(800);
    await sonraki();
    assert.match(vid.src, /timeshift/);
    o.tus('chup');
    assert.match(vid.src, /\/live\/u\/p\/202\./, 'yeni kanal canlı');
    assert.equal(o.q('.p-geri').className === 'p-geri' || o.q('.p-geri').textContent === '', true);
    o.bitir();
  } finally {
    mock.timers.reset();
  }
});

test('geri sarma: arşiv akışı bitince ya da hata verince canlıya dönülür', async () => {
  const simdi = Date.UTC(2026, 10, 21, 10, 0, 0);
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: simdi });
  try {
    const o = kur({}, ARSIVLI, sunucuAgi(simdi / 1000));
    const vid = o.q('#vid');
    o.tus('rw');
    mock.timers.tick(800);
    await sonraki();
    assert.match(vid.src, /timeshift\/u\/p\/\d+\/2026-11-21:12-45\/201\.ts/, '◀◀ = 15 dk');
    (vid.l.ended || []).forEach((f) => f());
    await sonraki();
    assert.match(vid.src, /\/live\//, 'akış bitti → canlı');
    o.tus('left');
    mock.timers.tick(800);
    await sonraki();
    assert.match(vid.src, /timeshift/);
    vid.setAttribute('src', vid.src); // gerçek video öğesi src özniteliğini taşır
    (vid.l.error || []).forEach((f) => f());
    await sonraki();
    assert.match(vid.src, /\/live\//, 'arşiv hatası → canlı');
    o.bitir();
  } finally {
    mock.timers.reset();
  }
});

test('kayıt: servis disk bilgisini reddederse neden panelde görünür (sessizce yutulmaz)', async () => {
  const eski = { ...kayitIs.api };
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  Object.assign(kayitIs.api, {
    hazir: () => true,
    alan: async () => {
      throw new Error('Denied method call "kayitAlan" for category "/"');
    },
  });
  try {
    const o = kur();
    dugmeAc(o, 'rec');
    await sonraki();
    assert.match(o.q('.p-pick').innerHTML, /Disk bilgisi alınamadı: Denied method call &quot;kayitAlan&quot;|Disk bilgisi alınamadı: Denied method call "kayitAlan"/);
  } finally {
    mock.timers.reset();
    Object.assign(kayitIs.api, eski);
  }
});

test('kayıt: canlı düğme çubuğunda son sıradadır; kayıt başlar, durum görünür, durdurulur ve kayıt oynatılır', async () => {
  const eski = { ...kayitIs.api };
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const cagri = [];
  let durum = { returnValue: true, id: 'k1', durum: 'baglaniyor', bayt: 0, sureMs: 0, dosya: '/tmp/usb/sda/sda1/IPTV-Kayit/Kanal_1-20261121-120000.ts', disk: 'USB 1 (sda1)', http: 0, mesaj: '' };
  Object.assign(kayitIs.api, {
    hazir: () => true,
    alan: async () => ({ diskler: [{ ad: 'USB 2 (sda1)', yazilabilir: false, hata: 'EACCES', bos: null }, { ad: 'Dahili bellek', yazilabilir: true, hata: '', bos: 2 * 1024 * 1024 * 1024 }] }),
    baslat: async (url, ad, sn) => (cagri.push([url, ad, sn]), { ...durum }),
    durum: async () => ({ ...durum }),
    durdur: async () => ((durum = { ...durum, durum: 'bitti', mesaj: 'Durduruldu' }), { ...durum }),
    medyaBaslat: async () => ({ port: 4321, jeton: 'abc' }),
    medyaSor: async () => ({ returnValue: true }),
  });
  try {
    const o = kur();
    assert.match(o.cubuk(), /Kayıt<\/em><\/span><span class="p-b" data-a="more">[\s\S]*?<\/span>$/, 'Kayıt çubukta en sonda, ardından yalnız Diğer');
    dugmeAc(o, 'rec');
    let h = o.q('.p-pick').innerHTML;
    assert.match(h, /Kayıt \(deneme\)/);
    assert.match(h, /Kaydı başlat/);
    assert.match(h, /<b>30 sn<\/b>/);
    await sonraki();
    assert.match(o.q('.p-pick').innerHTML, /USB 2 \(sda1\): yazılamıyor \(EACCES\) · Dahili bellek: 2,00 GB boş \(≈ 35 dk\)/, 'diskler ve boş alan notta');
    o.tus('right');
    assert.match(o.q('.p-pick').innerHTML, /<b>2 dk<\/b>/, '◀▶ süreyi değiştirir');
    o.tus('ok');
    await sonraki();
    assert.equal(cagri.length, 1);
    assert.match(cagri[0][0], /\.ts$/, 'kayıt her zaman TS adresinden');
    assert.equal(cagri[0][1], 'Kanal 1');
    assert.equal(cagri[0][2], 120);
    h = o.q('.p-pick').innerHTML;
    assert.match(h, /Kaydı durdur/);
    assert.match(h, /Yayına bağlanılıyor/);
    durum = { ...durum, durum: 'yaziyor', bayt: 3000000, sureMs: 12000 };
    mock.timers.tick(1000);
    await sonraki();
    h = o.q('.p-pick').innerHTML;
    assert.match(h, /Yazılıyor · 0:12 \/ 2:00 · 2,9 MB · 2,0 Mbps · USB 1 \(sda1\)/);
    assert.equal(o.q('.p-rec').textContent, '● KAYIT 0:12');
    assert.equal(o.q('.p-rec').className, 'p-rec on');
    o.tus('back'); // panel kapanır, kayıt sürer
    assert.equal(o.q('.p-pick').className, 'p-pick');
    assert.equal(o.q('.p-rec').className, 'p-rec on');
    o.tus('ok'); // düğme çubuğunda Kayıt: panel yeniden açılır
    assert.match(o.q('.p-pick').innerHTML, /Kaydı durdur/);
    o.tus('ok');
    await sonraki();
    h = o.q('.p-pick').innerHTML;
    assert.match(h, /Kaydı oynat/);
    assert.match(h, /Bitti \(Durduruldu\)/);
    assert.equal(o.q('.p-rec').className, 'p-rec', 'bitince gösterge kalkar');
    const altta = ctx.stack.length;
    o.tus('ok'); // Kaydı oynat
    await sonraki();
    assert.equal(ctx.stack.length, altta + 1, 'kayıt yeni oynatıcı ekranında açılır');
    const yeni = top();
    assert.notEqual(yeni, o.scr);
    assert.equal(yeni.el.querySelector('#vid').src, 'http://127.0.0.1:4321/abc/' + encodeURIComponent('/tmp/usb/sda/sda1/IPTV-Kayit/Kanal_1-20261121-120000.ts'));
    assert.match(yeni.el.querySelector('.p-acts').innerHTML, /Duraklat|Oynat/, 'kayıtta film gibi sarma düğmeleri');
    pop(); // geri: canlı yayın yeniden başlar
    assert.equal(top(), o.scr);
    o.bitir();
  } finally {
    mock.timers.reset();
    Object.assign(kayitIs.api, eski);
  }
});

test('kayıt: başlatılamazsa (disk yazılamıyor) neden panelde görünür; TV dışında kayıt yok denir; filmde Kayıt düğmesi yoktur', async () => {
  const eski = { ...kayitIs.api };
  Object.assign(kayitIs.api, {
    hazir: () => true,
    baslat: async () => {
      throw new Error('Hiçbir diske yazılamadı (USB 1 (sda1): EROFS; Geliştirici alanı: EACCES)');
    },
  });
  try {
    const o = kur();
    dugmeAc(o, 'rec');
    o.tus('ok');
    await bekleKadar(() => /Başlatılamadı: Hiçbir diske yazılamadı \(USB 1 \(sda1\): EROFS/.test(o.q('.p-pick').innerHTML), 'hata nedeni');
    assert.match(o.q('.p-pick').innerHTML, /Yeniden dene/);
    assert.notEqual(o.q('.p-rec').className, 'p-rec on', 'başlamayan kayıt için gösterge yok');
    o.bitir();
    kayitIs.api.hazir = () => false;
    const c = kur();
    dugmeAc(c, 'rec');
    assert.match(c.q('.p-pick').innerHTML, /Bu ortamda kayıt yok/);
    c.bitir();
    const f = kur({}, [FILM]);
    assert.doesNotMatch(f.cubuk(), /Kayıt/, 'film/dizi oynatıcısında kayıt düğmesi yok');
    f.bitir();
  } finally {
    Object.assign(kayitIs.api, eski);
  }
});

test('altyazı: kaynakta kayıt yoksa ve canlı yayında ne denenir', async () => {
  const o = kur({}, [FILM], altyaziAgi({ bos: true }));
  o.q('#vid').textTracks = [];
  dugmeAc(o, 'sub');
  o.tus('down');
  o.tus('ok');
  await bekleKadar(() => /altyazı bulunamadı/.test(o.q('.p-pick').innerHTML), 'boş sonuç iletisi');
  o.bitir();
  const c = kur();
  c.q('#vid').textTracks = [];
  dugmeAc(c, 'sub');
  assert.doesNotMatch(c.q('.p-pick').innerHTML, /Altyazı ara/, 'canlı yayında altyazı aranmaz');
  c.bitir();
});

test('altyazı: Yeni yapım başlayınca eski harici altyazı kalkar', async () => {
  const bolumler = [1, 2].map((n) => ({ id: 'e' + n, kind: 'episode', name: 'Dizi · ' + n, seriesName: 'Dizi', season: 1, episodeNum: n, episodeId: n, ext: 'mp4' }));
  const ag = altyaziAgi();
  const o = kur({}, bolumler, ag);
  o.q('#vid').textTracks = [];
  dugmeAc(o, 'sub');
  o.tus('down');
  o.tus('ok');
  await bekleKadar(() => /Altyazı seç/.test(o.q('.p-pick').innerHTML), 'altyazı listesi');
  o.tus('ok');
  await bekleKadar(() => o.q('.p-pick').className === 'p-pick', 'panelin kapanması');
  assert.ok(ag.istek.some((u) => u.endsWith('/subtitles/series/tt0903747:1:1.json')), 'dizi: tt…:sezon:bölüm kimliği');
  o.q('#vid').currentTime = 11;
  await bekle(300);
  assert.equal(altMetin(o), 'Merhaba dünya');
  o.tus('back');
  o.scr.onKey('chup'); // sonraki bölüm (P+)
  assert.equal(altMetin(o), '', 'bölüm değişince altyazı kalkar');
  o.bitir();
});

// ---- Yayın kalitesi: HLS ana listesinden en yüksek sürüm
const ANA_LISTE = [
  '#EXTM3U',
  '#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,CODECS="avc1.4d401e,mp4a.40.2"',
  'v1/index.m3u8',
  '#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720,CODECS="avc1.4d401f,mp4a.40.2"',
  'v2/index.m3u8',
  '#EXT-X-STREAM-INF:BANDWIDTH=5200000,RESOLUTION=1920x1080,CODECS="avc1.640028,mp4a.40.2"',
  'v3/index.m3u8',
  '#EXT-X-STREAM-INF:BANDWIDTH=16000000,RESOLUTION=3840x2160,CODECS="hvc1.2.4.L153,mp4a.40.2"',
  'v4/index.m3u8',
].join('\n');
const kaliteAgi = (metin, hata) => ({
  json: async () => ({ epg_listings: [] }),
  istek: [],
  get: async function (url, opt) {
    this.istek.push(url);
    if (hata) throw new Error('bağlanılamadı');
    if (opt && opt.sonUrl) opt.sonUrl(url);
    return metin;
  },
});
const kanalK = (n) => [{ id: 'q' + n, kind: 'live', name: 'Kalite ' + n, num: n, streamId: 900 + n }];

test('kalite: en yüksek seçeneği çözer — 1080p H.264 seçilir (HEVC ve 4K elenir), etiketi gösterilir', async () => {
  const ag = kaliteAgi(ANA_LISTE);
  const o = kur({ kalite: 'max' }, kanalK(1), ag);
  const vid = o.q('#vid');
  await bekleKadar(() => !!vid.src, 'oynatma');
  assert.equal(vid.src, 'http://srv:80/live/u/p/v3/index.m3u8');
  assert.match(o.q('.p-fmt').textContent, /HLS 1080p/);
  assert.equal(ag.istek.length, 1, 'ana liste bir kez alındı');
  o.bitir();
});

test('kalite: “Otomatik” ayarında ana liste çözülmez, özgün adres verilir', async () => {
  const ag = kaliteAgi(ANA_LISTE);
  const o = kur({ kalite: 'auto' }, kanalK(2), ag);
  assert.match(o.q('#vid').src, /\/live\/u\/p\/902\.m3u8$/);
  assert.equal(ag.istek.length, 0);
  o.bitir();
});

test('kalite: liste alınamazsa ya da tek sürümlüyse özgün adresle devam edilir', async () => {
  const hataAg = kaliteAgi('', true);
  const a = kur({ kalite: 'max' }, kanalK(3), hataAg);
  await bekleKadar(() => !!a.q('#vid').src, 'oynatma (hata)');
  assert.match(a.q('#vid').src, /\/live\/u\/p\/903\.m3u8$/);
  a.bitir();
  const medya = kaliteAgi('#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nseg1.ts\n');
  const b = kur({ kalite: 'max' }, kanalK(4), medya);
  await bekleKadar(() => !!b.q('#vid').src, 'oynatma (medya listesi)');
  assert.match(b.q('#vid').src, /\/live\/u\/p\/904\.m3u8$/);
  b.bitir();
});

test('kalite: seçilen sürüm açılmazsa özgün listeyle yeniden denenir (döngüye girmez)', async () => {
  const ag = kaliteAgi(ANA_LISTE);
  const o = kur({ kalite: 'max' }, kanalK(5), ag);
  const vid = o.q('#vid');
  await bekleKadar(() => /v3\/index/.test(vid.src), 'en yüksek sürüm');
  vid.setAttribute('src', vid.src);
  (vid.l.error || []).forEach((f) => f());
  assert.match(vid.src, /\/live\/u\/p\/905\.m3u8$/, 'özgün ana listeye dönüldü');
  vid.setAttribute('src', vid.src);
  (vid.l.error || []).forEach((f) => f());
  assert.match(o.q('.p-msg').innerHTML, /Oynatılamadı|açılmadı|başlamadı|yeniden dene/i, 'ikinci hata normal hata olarak gösterilir');
  o.bitir();
});

test('kalite: kanal hızla değişince eski kanalın çözümü yenisini ezmez', async () => {
  let birak;
  const ag = {
    json: async () => ({ epg_listings: [] }),
    get: async (url, opt) => {
      if (/906\.m3u8/.test(url)) await new Promise((r) => (birak = r)); // ilk kanalın listesi geç gelir
      if (opt && opt.sonUrl) opt.sonUrl(url);
      return ANA_LISTE;
    },
  };
  const liste = [
    { id: 'q6', kind: 'live', name: 'Yavaş', num: 6, streamId: 906 },
    { id: 'q7', kind: 'live', name: 'Hızlı', num: 7, streamId: 907 },
  ];
  const o = kur({ kalite: 'max' }, liste, ag);
  o.tus('chup'); // ikinci kanala geç (P+)
  const vid = o.q('#vid');
  await bekleKadar(() => /907|v3/.test(vid.src), 'ikinci kanal');
  const sonuc = vid.src;
  birak();
  await bekle(60);
  assert.equal(vid.src, sonuc, 'geç gelen eski çözüm kaynağı değiştirmedi');
  o.bitir();
});
