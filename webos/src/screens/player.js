// Oynatıcı: HTML5 <video> (webOS yerel HLS/TS/MP4 çözücüsü). Canlıda kanal değiştirme ve sayı tuşları,
// film/bölümde ileri-geri sarma, kaldığı yerden devam ve bölüm sonunda sıradaki bölüm.
import { ctx, provider, push, pop, ikon } from '../ctx.js';
import { rakam } from '../keys.js';
import { VList } from '../vlist.js';
import { el, esc, saat, sure, toast } from '../ui.js';
import { eylemi, atamalar, eylemAdi } from '../kumanda.js';
import * as K from '../log.js';
import { lang } from '../../../www/js/i18n.js';
import { isListRadio } from '../../../www/js/radio.js';
import { hueOf } from '../../../www/js/music-order.js';
import * as kayitIs from '../kayit.js';
import * as arsiv from '../arsiv.js';
import { hlsMi, kaliteCoz, kaliteVazgec } from '../kalite.js';
import { videoKimligi, imdbCoz, imdbAdaylari, imdbHatirla, imdbBilgi, imdbAdi, kaliciHafiza, altyaziListesi, altyaziAyristir, aktifMetin, hizOrani, tercihDili, DIL_ADI } from '../altyazi.js';
import * as gomuluIz from '../gomulu.js';

const HATA = {
  1: 'Oynatma iptal edildi',
  2: 'Ağ hatası: yayın alınamadı',
  3: 'Görüntü çözülemedi (desteklenmeyen kodek olabilir)',
  4: 'Biçim desteklenmiyor ya da adres geçersiz',
};

// Altyazı görünümü: [saklama anahtarı, ad, seçenekler, varsayılan sıra, seçeneğe karşılık gelen CSS sınıfı]
const SUB_AYAR = [
  ['subBoyut', 'Boyut', ['Küçük', 'Orta', 'Büyük', 'Çok büyük'], 1, ['sb0', '', 'sb2', 'sb3']],
  ['subRenk', 'Renk', ['Beyaz', 'Sarı', 'Camgöbeği'], 0, ['', 'sr1', 'sr2']],
  ['subZemin', 'Arka plan', ['Yok', 'Yarı saydam', 'Siyah'], 0, ['', 'sz1', 'sz2']],
  ['subKonum', 'Konum', ['Altta', 'Yukarıda', 'En yukarıda'], 0, ['', 'sk1', 'sk2']],
];
// Ekran boyutu seçenekleri: [ayar, ad, object-fit, ek dönüşüm] (Ayarlar ekranı da kullanır)
export const ORAN = [
  ['contain', 'Sığdır (özgün oran)', 'contain', ''],
  ['z95', 'Küçült %95 (kenar payı)', 'contain', 'scale(.95)'],
  ['z90', 'Küçült %90 (geniş kenar payı)', 'contain', 'scale(.9)'],
  ['z85', 'Küçült %85 (en geniş kenar payı)', 'contain', 'scale(.85)'],
  ['cover', 'Doldur (kenarları kırp)', 'cover', ''],
  ['fill', 'Uzat (tam ekran)', 'fill', ''],
  ['z110', 'Yakınlaştır %10', 'contain', 'scale(1.1)'],
  ['z125', 'Yakınlaştır %25', 'contain', 'scale(1.25)'],
];

// Görüntü oranı ayarı canlı kanallar ve film/dizi için ayrıdır: kanallar varsayılan olarak ekranı tam doldurur (Uzat),
// film/dizi özgün oranda kalır. [ayar anahtarı, varsayılan]
export const ORAN_AYAR = { canli: ['aspectLive', 'fill'], vod: ['aspect', 'contain'] };

export function playerScreen({ list, index, fresh }) {
  const kok = el('div', 'screen player');
  const src = ctx.store.active();
  const sid = src ? src.id : '';
  kok.innerHTML =
    '<video id="vid"></video>' +
    '<div class="p-ov"><div class="p-top"><div class="p-l"><div class="top-back" data-geri="1">' + ikon.geriOk + '<span>Geri</span></div><div class="p-title"></div></div><div class="p-r"><span class="p-geri"></span><span class="p-rec"></span><span class="p-fmt"></span><span class="clock"></span></div></div>' +
    '<div class="p-bot"><div class="p-epg"></div><div class="p-bar"><i></i></div><div class="p-time"></div><div class="p-acts"></div><div class="p-more" role="menu"></div><div class="p-hint"></div></div></div>' +
    // Radyo: listedeki radyo kanalı (görüntüsü yok) video yerine radyo ekranında çalar: renkli süzülen arka plan, nabız halkalı logo, ad
    '<div class="p-radyo"><div class="pr-bg"><i></i><i></i></div><div class="pr-logo"><i class="pr-ring"></i><i class="pr-ring"></i><span class="pr-l"></span></div><div class="pr-t"><span class="pr-canli">RADYO · CANLI</span><b></b><small></small></div></div>' +
    '<div class="p-sub"></div><div class="p-list"><div class="p-list-in"></div></div><div class="p-pick"></div>' +
    '<div class="p-spin"></div><div class="p-msg"></div><div class="p-num"></div>';
  kok.addEventListener('mousemove', () => {
    if (!kapali) goster();
  });
  const v = kok.querySelector('#vid');
  const ov = kok.querySelector('.p-ov');
  const titleEl = kok.querySelector('.p-title');
  const fmtEl = kok.querySelector('.p-fmt');
  const recEl = kok.querySelector('.p-rec');
  const geriEl = kok.querySelector('.p-geri');
  const epgEl = kok.querySelector('.p-epg');
  const barEl = kok.querySelector('.p-bar');
  const barI = barEl.firstChild;
  const timeEl = kok.querySelector('.p-time');
  const hintEl = kok.querySelector('.p-hint');
  const actsEl = kok.querySelector('.p-acts');
  const moreEl = kok.querySelector('.p-more');
  let digerIdx = -1; // Diğer penceresi açıkken seçili satır (-1: kapalı)
  let digerSon = ''; // Diğer'den en son seçilen (pencere yeniden açılınca o satır seçili gelir)
  const listEl = kok.querySelector('.p-list');
  const pickEl = kok.querySelector('.p-pick');
  const spin = kok.querySelector('.p-spin');
  const msg = kok.querySelector('.p-msg');
  const numEl = kok.querySelector('.p-num');

  let idx = Math.max(0, Math.min(list.length - 1, index || 0));
  let it = list[idx];
  let kapali = false;
  let bekleyenSeek = 0; // ms
  let ovT = 0;
  let medyaDur = null; // yerel medya sunucusunu canlı tutan sorgu (yalnız yerel öğe oynarken)
  let saveT = 0;
  let beklT = 0;
  let epgT = 0;
  let numT = 0;
  let numBuf = '';
  let sonSarma = 0;
  let sarmaAdim = 10;
  let hata = false;
  let onceki = -1; // önceki kanalın sırası ("önceki kanal" eylemi)
  let odak = 'video'; // 'video' (yayın), 'ust' (Geri düğmesi), 'alt' (düğme çubuğu), 'diger' (Diğer penceresi), 'liste' (kanal listesi)
  let altIdx = 0;
  let simdiProg = null; // canlı yayında şu an süren program (ilerleme çubuğu için)
  let kanalListe = null; // VList (ilk açılışta kurulur)
  let uykuDk = 0;
  let secim = null; // açık seçim paneli: { baslik, satirlar:[{ad,sag,on}], idx, calis(i), yan(d), not, bilgi }
  let kaynakUrl = '';
  let kaliteNo = 0; // en yüksek kalite çözümlemesi için istek numarası (eski sonuçlar atılır)
  let cozulenUrl = ''; // seçilen en yüksek sürümün adresi (özgün ana liste yerine oynatılıyorsa)
  // Dosya içi ses/altyazı izleri (TV medya sunucusundan): { mediaId, altyazi: [{ index, dil }], ses: [{ index, dil }], tur, secili (-1 kapalı), sesSecili }
  let gomulu = null;
  let gomuluNo = 0; // kaynak değişince süren okuma bırakılır
  let okumada = false; // izler okunuyor (video bu arada kilitli ya da baştan açık): konum kaydedilmez
  let dansSonrasi = false; // izler okundu, video kaldığı yerden yeniden açıldı, henüz oynamadı
  let dansT = 0; // yeniden açılış oynamazsa normal açılışa dönülür
  let otoBekliyor = false; // yeni öğenin ilk açılışında otomatik altyazı denenecek
  let otoNo = 0; // kullanıcı altyazıyı/sesi elle değiştirirse otomatik seçim uygulanmaz
  let geri = null; // sağlayıcı arşivinden oynatılıyor: { start (ms) } — canlıya dönünce null
  let geriBeklT = 0;
  let geriHedef = null; // ◀▶ ile biriken, henüz uygulanmamış geri kalma (ms)
  let gecikmeMs = 0; // sesi geciktirme (ms); Web Audio ile, yalnız kullanıcı isteyince kurulur
  let sesGrafigi = null;
  let uykuT = 0;
  let uykuUyariT = 0;
  const UYKU = [0, 15, 30, 45, 60, 90];

  const canli = () => it.kind === 'live';
  const fmt = () => ctx.store.setting('liveFmt', 'm3u8');
  // Kodek kurtarma: kanal görüntüsü çözülemezse (bu TV'de olmayan kodek, ör. HEVC, ya da biçim sorunu) kendiliğinden önce öbür biçim
  // (HLS ↔ MPEG-TS), sonra aynı kanalın listedeki öbür sürümleri (HD/SD; HEVC/4K olanlar en son) denenir. Açılan biçim ya da sürüm
  // kanal için hatırlanır: o kanal sonraki açılışta doğrudan çalışan yoldan açılır.
  const kanalFmtMap = () => ctx.store.setting('kanalFmt', {}) || {};
  const kanalYedekMap = () => ctx.store.setting('kanalYedek', {}) || {};
  let kurtar = null; // { id (ilk kanal), adim, alts: [liste sırası], ai, fmt (geçici biçim), ad }
  let kurtarSuruyor = false; // baslat() kurtarma için çağrıldı: kurtarma durumu silinmez
  const kanalFmt = (x) => (kurtar && kurtar.fmt && kurtar.id === x.id ? kurtar.fmt : kanalFmtMap()[x.id] || fmt());

  const oranAyar = () => (canli() ? ORAN_AYAR.canli : ORAN_AYAR.vod);
  const oranBul = () => {
    const k = ctx.store.setting(oranAyar()[0], oranAyar()[1]);
    return ORAN.filter((x) => x[0] === k)[0] || ORAN.filter((x) => x[0] === oranAyar()[1])[0];
  };
  const oranUygula = () => {
    const o = oranBul();
    v.style.objectFit = o[2];
    v.style.webkitTransform = o[3];
    v.style.transform = o[3];
  };
  oranUygula();
  const hostOf = (u) => (/^[a-z]+:\/\/([^/?#]+)/i.exec(String(u)) || [])[1] || '?';

  // Kontroller kumandaya son dokunuştan sonra kendiliğinden kalkar; odak düğme çubuğunda ya da Geri düğmesinde olsa da.
  // Kalmaz: açık panel/kanal listesi, hata iletisi ve duraklatılmış yayın (ms === 0 da süresiz gösterir).
  const ODAK_MS = 8000;
  function goster(ms) {
    ov.className = 'p-ov on';
    clearTimeout(ovT);
    if (ms !== 0) ovT = setTimeout(gizle, ms || 4500);
  }
  function gizle() {
    if (hata || odak === 'sec' || odak === 'liste' || odak === 'diger' || (v.paused && !v.ended)) return;
    if (odak !== 'video') {
      odak = 'video'; // odak yayına döner: sonraki tuş yayın tuşu gibi çalışır
      odakBoya();
    }
    ov.className = 'p-ov';
  }
  function odakBoya() {
    const geri = kok.querySelector('.top-back');
    if (geri) geri.className = 'top-back' + (odak === 'ust' ? ' on' : '');
    barCiz();
    listEl.className = 'p-list' + (odak === 'liste' ? ' on' : '');
    panelSinifi();
  }
  // Sağda panel (ayar paneli ya da kanal listesi) açıkken alt çubuk panelin altına girmez, uyarı iletisi yana çekilir
  function panelSinifi() {
    const c = 'screen player' + (secim || odak === 'liste' ? ' pn' : '') + (radyo() ? ' radyo' : '');
    if (kok.className === c) return;
    kok.className = c;
    barCiz(); // yan panel açılınca çubuk daralır: sığmayan düğmeler Diğer'e geçer
  }
  function radyo() {
    return canli() && isListRadio(it);
  }
  const radyoEl = kok.querySelector('.p-radyo');
  // Radyo ekranı: logo (yoksa baş harfler), ad, grup; renkler addan türetilir
  function radyoCiz() {
    panelSinifi();
    if (!radyo()) return;
    const h = hueOf(it.name);
    radyoEl.style.background = 'hsl(' + h + ', 45%, 9%)';
    const bg = radyoEl.querySelectorAll('.pr-bg i');
    bg[0].style.background = 'radial-gradient(circle, hsla(' + ((h + 300) % 360) + ', 85%, 50%, .7) 0%, hsla(' + ((h + 300) % 360) + ', 85%, 50%, 0) 66%)';
    bg[1].style.background = 'radial-gradient(circle, hsla(' + ((h + 40) % 360) + ', 85%, 50%, .55) 0%, hsla(' + ((h + 40) % 360) + ', 85%, 50%, 0) 66%)';
    const lg = radyoEl.querySelector('.pr-l');
    const bas = String(it.name || '?').replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü ]/g, '').trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase();
    lg.innerHTML = it.logo ? '<img src="' + esc(it.logo) + '" alt="">' : esc(bas || 'R');
    lg.style.background = 'hsl(' + h + ', 60%, 40%)';
    radyoEl.querySelector('.pr-t b').textContent = it.name || '';
    radyoEl.querySelector('.pr-t small').textContent = (it.num ? '#' + it.num + (it.group ? ' · ' : '') : '') + (it.group || '');
  }
  // Odak bölgesini değiştirir
  function odakAyarla(o) {
    odak = o;
    odakBoya();
    goster(o === 'video' ? undefined : o === 'sec' || o === 'liste' ? 0 : ODAK_MS);
  }
  // Düğme simgeleri (Oynat/Duraklat durumuna göre değişir)
  const IKONLAR = { list: 'liste', last: 'onceki', fav: 'yildiz', audio: 'ses', sub: 'altyazi', aspect: 'ekran', sync: 'senkron', info: 'bilgi', sleep: 'uyku', fmt: 'bicim', rec: 'kayit', geri: 'geri10', rw: 'geri10', ff: 'ileri10', next: 'sonraki', more: 'diger' };
  const dugmeIkon = (id) => (id === 'pp' ? (v.paused ? ikon.oynat : ikon.duraklat) : ikon[IKONLAR[id]] || '');
  // Düğme çubuğu: canlıda kanal işlemleri, filmde sarma
  const dugmeler = () =>
    canli()
      ? [['list', 'Kanallar'], ['last', 'Önceki'], ['fav', 'Favori'], ['audio', 'Ses'], ['sub', 'Altyazı'], ['aspect', 'Ekran'], ['sync', 'Senkron'], ['info', 'Bilgi'], ['sleep', 'Uyku'], ['fmt', 'Biçim']].concat(arsivVar() ? [['geri', 'Geri sar']] : [], [['rec', 'Kayıt']])
      : [['rw', '−10 sn'], ['pp', v.paused ? 'Oynat' : 'Duraklat'], ['ff', '+10 sn'], ['audio', 'Ses'], ['sub', 'Altyazı'], ['aspect', 'Ekran'], ['sync', 'Senkron'], ['info', 'Bilgi'], ['sleep', 'Uyku']].concat(it.kind === 'episode' && list.length > 1 ? [['next', 'Sonraki bölüm']] : []);
  // Çubuk: tüm düğmeler görünür, küçük ve yalnız simgeli (adı odakta/imleç üstündeyken düğmenin üstünde görünür). Yalnız ekrana sığmayanlar
  // en sondaki Diğer (⋯) düğmesinin açtığı küçük pencereye geçer: önce az kullanılanlar (sondan başa), gerekirse sık kullanılanlar.
  // Değer gösteren düğme (ayarlı ses gecikmesi, kurulu uyku) çubukta adıyla durur. Yana kaydırma yok.
  const CUBUK = { canli: ['list', 'last', 'sub', 'audio', 'geri', 'rec'], vod: ['rw', 'pp', 'ff', 'sub', 'audio', 'next'] }; // sığmazsa en son taşınacaklar
  let tasan = []; // sığmadığı için Diğer'e geçen düğmeler
  let tasanAnahtar = ''; // düğmeler ve çubuk genişliği aynıysa yeniden ölçülmez
  const durumlu = (id) => (id === 'sync' && gecikmeMs > 0) || (id === 'sleep' && uykuDk > 0);
  const durumAdi = (x) => (x[0] === 'sync' && gecikmeMs > 0 ? '+' + gecikmeMs + ' ms' : x[0] === 'sleep' && uykuDk > 0 ? uykuDk + ' dk' : x[1]);
  function bolum() {
    const d = dugmeler();
    const cubuk = d.filter((x) => tasan.indexOf(x[0]) < 0);
    const diger = d.filter((x) => tasan.indexOf(x[0]) >= 0);
    return { cubuk: diger.length ? cubuk.concat([['more', 'Diğer']]) : cubuk, diger };
  }
  function dugmeHtml(d) {
    return d
      .map((x, i) => {
        const on = (odak === 'alt' && i === altIdx) || (x[0] === 'more' && digerIdx >= 0);
        return '<span class="p-b' + (on ? ' on' : '') + (x[0] === 'more' && digerIdx >= 0 ? ' acik' : '') + (durumlu(x[0]) ? ' st' : '') + '" data-a="' + x[0] + '"><span class="p-i">' + dugmeIkon(x[0]) + '</span><em>' + esc(durumAdi(x)) + '</em></span>';
      })
      .join('');
  }
  // Hangi düğmelerin sığmadığı: hepsi çizilip ölçülür; taşıyorsa Diğer düğmesine yer açılana dek sondan başa düğme çıkarılır
  function tasanBul() {
    const d = dugmeler();
    const genislik = actsEl.clientWidth;
    const anahtar = d.map((x) => x[0] + (durumlu(x[0]) ? durumAdi(x) : '')).join() + '|' + genislik;
    if (!genislik || anahtar === tasanAnahtar) return; // görünmüyorken ölçülemez: sonraki çizimde yeniden denenir
    tasanAnahtar = anahtar;
    tasan = [];
    actsEl.innerHTML = dugmeHtml(d);
    if (actsEl.scrollWidth <= genislik + 1) return;
    const kap = (el) => {
      const cs = getComputedStyle(el);
      return el.offsetWidth + (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0);
    };
    const gen = {};
    let duz = 0; // yalnız simgeli bir düğmenin kapladığı yer (Diğer düğmesi de bu kadar)
    for (let i = 0; i < actsEl.children.length; i++) {
      const el = actsEl.children[i];
      const id = el.getAttribute('data-a');
      gen[id] = kap(el);
      if (!duz && id !== 'pp' && !durumlu(id)) duz = gen[id];
    }
    const ana = CUBUK[canli() ? 'canli' : 'vod'];
    const aday = (onemli) => d.filter((x) => x[0] !== 'pp' && !durumlu(x[0]) && (ana.indexOf(x[0]) >= 0) === onemli).reverse();
    const sira = aday(false).concat(aday(true));
    let toplam = actsEl.scrollWidth + duz;
    for (let i = 0; i < sira.length && toplam > genislik + 1; i++) {
      tasan.push(sira[i][0]);
      toplam -= gen[sira[i][0]] || 0;
    }
  }
  function barCiz() {
    tasanBul();
    const b = bolum();
    const d = b.cubuk;
    altIdx = Math.max(0, Math.min(d.length - 1, altIdx));
    actsEl.innerHTML = dugmeHtml(d);
    if (digerIdx >= 0) digerCiz(b.diger);
  }
  // Diğer penceresi: Diğer düğmesinin hemen üstünde, sağa yaslı tek sütun; ▲▼ seçer, Tamam yapar ve kapanır, Geri kapatır
  function digerCiz(diger) {
    if (!diger.length) return digerKapat();
    digerIdx = Math.max(0, Math.min(diger.length - 1, digerIdx));
    moreEl.innerHTML = diger
      .map((x, i) => '<span class="p-mi' + (i === digerIdx ? ' on' : '') + '" data-a="' + x[0] + '" role="menuitem"><span class="p-i">' + dugmeIkon(x[0]) + '</span>' + esc(durumAdi(x)) + '</span>')
      .join('');
    moreEl.className = 'p-more on';
    ov.style.zIndex = '3'; // yayın iletisi kutusu (p-msg) pencerenin üstünde kalmasın
    // Konum: düğme (position: relative) ve pencere aynı kapsayıcıya (.p-bot) göre ölçülür
    const btn = actsEl.querySelector('[data-a="more"]');
    const bot = moreEl.parentNode;
    if (btn && bot) {
      const ust = btn.offsetParent === bot ? btn.offsetTop : actsEl.offsetTop + btn.offsetTop;
      const sol = btn.offsetParent === bot ? btn.offsetLeft : actsEl.offsetLeft + btn.offsetLeft;
      moreEl.style.bottom = bot.offsetHeight - ust + 10 + 'px';
      moreEl.style.left = Math.max(0, sol + btn.offsetWidth - moreEl.offsetWidth) + 'px';
    }
  }
  function digerAc() {
    const b = bolum();
    if (!b.diger.length) return;
    digerIdx = 0;
    for (let i = 0; i < b.diger.length; i++) if (b.diger[i][0] === digerSon) digerIdx = i;
    odak = 'diger';
    barCiz();
    goster(0);
  }
  function digerKapat() {
    if (digerIdx < 0) return;
    digerIdx = -1;
    moreEl.className = 'p-more';
    moreEl.innerHTML = '';
    ov.style.zIndex = '';
    if (odak === 'diger') odakAyarla('alt');
    else barCiz();
  }
  function listeAc() {
    if (list.length < 2) return toast('Başka kanal yok');
    if (!kanalListe) {
      listEl.className = 'p-list on'; // boyut ölçülebilsin
      kanalListe = new VList(kok.querySelector('.p-list-in'), {
        rowH: Math.round(parseFloat(getComputedStyle(document.documentElement).fontSize) * 3.8),
        render: (c) => '<span class="num">' + (c.num || '') + '</span><span class="nm">' + esc(c.name) + '</span>',
        onActivate: (c, i) => {
          if (i !== idx) {
            onceki = idx;
            idx = i;
            baslat();
          }
          odakAyarla('alt');
        },
      });
    }
    odakAyarla('liste');
    kanalListe.setItems(list, true);
    kanalListe.setIndex(idx);
    kanalListe.setActive(true);
  }
  // Düğme çubuğu ve imleç tıklaması için ortak eylem yürütücüsü
  function dugmeCalistir(id) {
    if (id === 'more') {
      if (digerIdx >= 0) return digerKapat();
      return digerAc();
    }
    if (digerIdx >= 0) {
      // Diğer penceresinden seçildi: pencere kapanır, odak çubukta Diğer düğmesinde kalır
      digerSon = id;
      digerIdx = -1;
      moreEl.className = 'p-more';
      moreEl.innerHTML = '';
      ov.style.zIndex = '';
      odak = 'alt';
      const d = bolum().cubuk;
      for (let i = 0; i < d.length; i++) if (d[i][0] === 'more') altIdx = i;
    }
    if (id === 'list') return listeAc();
    if (id === 'rw') return sar(-1);
    if (id === 'ff') return sar(1);
    if (id === 'pp') {
      if (v.paused) v.play();
      else v.pause();
      barCiz();
      return;
    }
    if (id === 'next') return kanal(1);
    if (id === 'audio') return sesAc();
    if (id === 'sub') return altyaziAc();
    if (id === 'aspect') return ekranAc();
    if (id === 'sync') return senkronAc();
    if (id === 'info') return bilgiAc();
    if (id === 'geri') return geriAc();
    if (id === 'rec') return kayitAc();
    oyunEylem(id);
    barCiz();
  }
  const oklarKanal = () => canli() && ctx.store.setting('arrowZap', false);
  kok.addEventListener('click', (e) => {
    let n = e.target;
    while (n && n !== kok && !(n.getAttribute && n.getAttribute('data-a'))) n = n.parentNode;
    if (n && n !== kok) dugmeCalistir(n.getAttribute('data-a'));
    else if (digerIdx >= 0) digerKapat(); // imleçle pencere dışına tıklandı: Diğer kapanır
  });
  // Renkli tuşlar: renkli nokta + kısa eylem adı (uzun adlar yalnız Ayarlar'da)
  const KISA = { fav: 'Favori', aspect: 'Ekran', fmt: 'Biçim', list: 'Kanallar', sleep: 'Uyku', last: 'Önceki', info: 'Bilgi', audio: 'Ses', sub: 'Altyazı', sync: 'Senkron' };
  const renkliIpucu = () => {
    const at = atamalar(ctx.store, 'oyn');
    const r = [['red', 'r'], ['green', 'g'], ['yellow', 'y'], ['blue', 'b']];
    return r
      .filter((x) => at[x[0]] !== 'none')
      .map((x) => '<span class="p-k"><i class="k-' + x[1] + '"></i>' + esc(KISA[at[x[0]]] || eylemAdi('oyn', at[x[0]])) + '</span>')
      .join('');
  };
  const ipucu = () => {
    hintEl.innerHTML = canli()
      ? '<span class="p-k">▲ Geri</span><span class="p-k">▼ Menü</span><span class="p-k">P+ P− Kanal</span><span class="p-k">0–9 Numara</span>' + (arsivVar() ? '<span class="p-k">◀▶ Geri sar</span>' : '') + renkliIpucu()
      : '<span class="p-k">◀▶ 10 sn</span><span class="p-k">OK Duraklat</span><span class="p-k">▲ Geri</span><span class="p-k">▼ Menü</span>' + (list.length > 1 ? '<span class="p-k">P+ P− Bölüm</span>' : '');
    barCiz();
  };

  function zamanGuncelle() {
    if (!geri && geriHedef == null && geriEl.className !== 'p-geri') {
      geriEl.className = 'p-geri';
      geriEl.textContent = '';
    }
    const d = v.duration;
    const t = v.currentTime || 0;
    if (!canli() && isFinite(d) && d > 0) {
      barEl.style.display = '';
      barI.style.width = Math.min(100, (t / d) * 100) + '%';
      timeEl.textContent = sure(t * 1000) + ' / ' + sure(d * 1000);
    } else if (canli() && geri) {
      barEl.style.display = 'none';
      timeEl.textContent = 'Canlıdan ' + arsiv.etiket(geriMs());
      geriEl.textContent = '◀ ' + arsiv.etiket(geriMs());
      geriEl.className = 'p-geri on';
      return;
    } else if (canli() && simdiProg && Date.now() < simdiProg.e) {
      const n = Date.now();
      barEl.style.display = '';
      barI.style.width = Math.max(0, Math.min(100, ((n - simdiProg.s) / (simdiProg.e - simdiProg.s)) * 100)) + '%';
      timeEl.textContent = 'Bitmesine ' + Math.max(1, Math.round((simdiProg.e - n) / 60000)) + ' dk';
    } else {
      barEl.style.display = 'none';
      timeEl.textContent = canli() ? '' : sure(t * 1000);
    }
  }

  function kaydet() {
    if (!sid || !it || canli() || it.kind === 'local' || okumada || dansSonrasi) return; // iz okuması sırasında video baştan açık olabilir
    const t = v.currentTime || 0;
    const d = v.duration;
    if (t < 5) return;
    // Bitişe çok yakınsa baştan başlasın
    const bitti = isFinite(d) && d > 0 && t > d - 30;
    ctx.store.touch(sid, it, bitti ? 0 : t * 1000, isFinite(d) ? d * 1000 : 0);
  }

  function epgYukle() {
    epgEl.innerHTML = '';
    simdiProg = null;
    clearTimeout(epgT);
    if (!canli() || !provider() || !provider().hasEpg) return;
    const hedef = it;
    epgT = setTimeout(async () => {
      try {
        const l = await provider().shortEpg(hedef);
        if (kapali || hedef !== it) return;
        const t = Date.now();
        const simdi = l.filter((e) => e.s <= t && t < e.e)[0];
        const sonra = l.filter((e) => e.s >= t)[0];
        let h = '';
        if (simdi) h += '<div><b>' + saat(simdi.s) + '–' + saat(simdi.e) + '</b> ' + esc(simdi.t) + '</div>';
        if (sonra) h += '<div class="dim"><b>' + saat(sonra.s) + '</b> ' + esc(sonra.t) + '</div>';
        epgEl.innerHTML = h;
        simdiProg = simdi || null;
        zamanGuncelle();
      } catch (e) {
        /* program bilgisi yok */
      }
    }, 500);
  }

  function durdurKaynak() {
    clearTimeout(beklT);
    gomuluNo++; // süren dosya içi iz okuması bu kaynağa aittir: bırakılır
    if (oynayincaBitir) oynayincaBitir(); // bekleyen otomatik seçim bırakılır (öğe değiştiyse kendisi vazgeçer)
    gomulu = null;
    okumada = false;
    dansSonrasi = false;
    clearTimeout(dansT);
    try {
      v.pause();
    } catch (e) {
      /* yoksay */
    }
    // Kod çözücüyü bırak: webOS'ta yalnız pause yetmez
    try {
      v.removeAttribute('src');
      v.load();
    } catch (e) {
      /* yoksay */
    }
  }

  function baslat() {
    if (!kurtarSuruyor) kurtar = null;
    kurtarSuruyor = false;
    // Bu TV'de açılmayan kanal için daha önce çalışan sürüm bulunduysa doğrudan o açılır
    const yedekId = !kurtar && list[idx] && list[idx].kind === 'live' ? kanalYedekMap()[list[idx].id] : null;
    if (yedekId) {
      const j = list.map((x) => x.id).indexOf(yedekId);
      if (j >= 0) {
        toast(list[idx].name + ' bu TV’de açılmıyor; ' + list[j].name + ' açıldı', 4000);
        idx = j;
      }
    }
    it = list[idx];
    bilgiSoz = null; // sağlayıcının dosya bilgisi (kare hızı, altyazı alanları) yeni öğe için yeniden alınır
    taniYazildi = false;
    geri = null; // yeni kanal ya da yeniden deneme her zaman canlıdan başlar
    geriHedef = null;
    clearTimeout(geriBeklT);
    haricKaldir(); // önceki yapımın harici altyazısı yenisine taşınmaz
    otoBekliyor = true;
    otoNo++;
    if (medyaDur) medyaDur();
    medyaDur = it.kind === 'local' ? kayitIs.medyaCanliTut() : null;
    hata = false;
    msg.className = 'p-msg';
    spin.className = 'p-spin on';
    durdurKaynak();
    radyoCiz();
    titleEl.innerHTML = (canli() && it.num ? '<span class="p-no">' + esc(it.num) + '</span>' : '') + (canli() && it.logo ? '<img class="p-logo" src="' + esc(it.logo) + '" alt="">' : '') + '<span class="p-nm">' + esc(it.name) + '</span>';
    fmtEl.textContent = canli() && provider() && provider().type === 'xtream' ? (kanalFmt(it) === 'ts' ? 'TS' : 'HLS') : '';
    ipucu();
    zamanGuncelle();
    epgYukle();
    const p = provider();
    const url = it.kind === 'local' && it.url ? it.url : p ? p.urlFor(it, canli() ? kanalFmt(it) : fmt()) : ''; // yerel öğe (kayıt/USB) kendi adresini taşır
    kaynakUrl = url;
    if (!url) {
      return hataGoster('Oynatma adresi bulunamadı');
    }
    bekleyenSeek = 0;
    if (it.kind !== 'local' && !canli() && !(fresh && idx === index)) {
      const r = ctx.store.posOf(sid, it.id);
      if (r.pos > 20000 && (!r.dur || r.pos < r.dur - 30000)) bekleyenSeek = r.pos;
    }
    K.bilgi('Oynat: ' + it.name + ' [' + (it.kind || '?') + '] ' + hostOf(url));
    if (sid && canli()) ctx.store.touch(sid, it, 0, 0);
    // En yüksek kalite: HLS ana listesinden en iyi sürüm seçilir (liste kısa sürede gelmezse özgün adresle devam edilir)
    if (it.kind !== 'local' && hlsMi(url) && ctx.store.setting('kalite', 'max') === 'max' && ctx.net) {
      const no = ++kaliteNo;
      kaliteCoz(ctx.net, url).then((vr) => {
        if (kapali || no !== kaliteNo) return; // bu arada başka kanala geçildi
        if (vr) {
          cozulenUrl = vr.url;
          if (vr.h && fmtEl.textContent) fmtEl.textContent += ' ' + vr.h + 'p';
          oynat(vr.url);
        } else oynat(url);
      });
      return;
    }
    kaliteNo++;
    oynat(url);
  }

  // Kaynağı verir ve oynatır; yayın hiç başlamazsa kullanıcıya haber verir.
  function oynat(url) {
    cozulenUrl = url !== kaynakUrl ? url : '';
    const eskiKimlik = v.mediaId ? String(v.mediaId) : ''; // yeni oynatıcı başka kimlik alır (izler onunla okunur)
    v.src = url;
    try {
      v.play();
    } catch (e) {
      /* otomatik oynatma */
    }
    goster();
    // Yayın hiç başlamazsa kullanıcıya haber ver
    clearTimeout(beklT);
    beklT = setTimeout(() => {
      if (!kapali && v.readyState < 3) hataGoster('Yayın başlamadı. OK: yeniden dene' + (canli() ? ' · Sarı: biçimi değiştir' : ''));
    }, 30000);
    if (otoBekliyor) {
      otoBekliyor = false;
      otoBasla(eskiKimlik);
    }
  }

  // Aynı kanalın öbür sürümleri: ad etiketlerden (HEVC, FHD, HD, SD, 4K…) arındırılınca aynı kalan kanallar; HEVC/4K olanlar en sona
  const SURUM = /\b(hevc|h\.?265|x265|uhd|4k|fhd|full ?hd|hd|sd|hq|lq|1080p?|720p?|576p?|50 ?fps|60 ?fps|yedek|backup|raw|\+)\b/gi;
  const agir = (n) => /\b(hevc|h\.?265|x265|uhd|4k)\b/i.test(n);
  const kanalKoku = (n) => String(n || '').toLowerCase().replace(SURUM, ' ').replace(/[^a-z0-9çğıöşü:]+/gi, ' ').replace(/\s+/g, ' ').trim();
  function surumler(x) {
    const kok = kanalKoku(x.name);
    if (!kok) return [];
    const l = [];
    for (let j = 0; j < list.length; j++) if (list[j].kind === 'live' && list[j].id !== x.id && kanalKoku(list[j].name) === kok) l.push(j);
    l.sort((a, b) => agir(list[a].name) - agir(list[b].name));
    return l.slice(0, 4);
  }
  // Hata kodu c (3: çözülemedi, 4: desteklenmeyen kaynak, 2: ağ). Denenecek yol kaldıysa onu başlatır ve true döner.
  function kurtarDene(c) {
    if (!canli() || geri || it.kind === 'local' || (c !== 3 && c !== 4)) return false;
    if (!kurtar) kurtar = { id: it.id, ad: it.name, adim: 0, alts: null, ai: 0, fmt: '' };
    const p = provider();
    if (kurtar.adim === 0 && kurtar.id === it.id && p && p.type === 'xtream') {
      kurtar.adim = 1;
      kurtar.fmt = kanalFmt(it) === 'ts' ? 'm3u8' : 'ts';
      K.uyar('Kodek kurtarma · ' + it.name + ': görüntü açılmadı (kod ' + c + '), ' + (kurtar.fmt === 'ts' ? 'MPEG-TS' : 'HLS') + ' deneniyor');
      toast('Görüntü açılmadı, ' + (kurtar.fmt === 'ts' ? 'MPEG-TS' : 'HLS') + ' biçimi deneniyor', 3000);
      kurtarSuruyor = true;
      baslat();
      return true;
    }
    if (!kurtar.alts) {
      const ilk = list.map((x) => x.id).indexOf(kurtar.id);
      kurtar.alts = ilk >= 0 ? surumler(list[ilk]) : [];
      kurtar.fmt = '';
    }
    if (kurtar.ai < kurtar.alts.length) {
      const j = kurtar.alts[kurtar.ai++];
      K.uyar('Kodek kurtarma · ' + kurtar.ad + ': ' + list[j].name + ' deneniyor');
      toast(kurtar.ad + ' açılmadı, ' + list[j].name + ' deneniyor', 3000);
      idx = j;
      kurtarSuruyor = true;
      baslat();
      return true;
    }
    K.uyar('Kodek kurtarma · ' + kurtar.ad + ': biçim ve sürümler denendi, açılmadı (kod ' + c + ')');
    return false;
  }
  function kurtarBasardi() {
    kurtar.basardi = true;
    if (kurtar.id === it.id && kurtar.fmt) {
      const m = Object.assign({}, kanalFmtMap());
      m[it.id] = kurtar.fmt;
      ctx.store.setSetting('kanalFmt', m);
      K.bilgi('Kodek kurtarma · ' + it.name + ': ' + (kurtar.fmt === 'ts' ? 'MPEG-TS' : 'HLS') + ' ile açıldı, kanal için hatırlandı');
      fmtEl.textContent = kurtar.fmt === 'ts' ? 'TS' : 'HLS';
    } else if (kurtar.id !== it.id) {
      const m = Object.assign({}, kanalYedekMap());
      m[kurtar.id] = it.id;
      ctx.store.setSetting('kanalYedek', m);
      K.bilgi('Kodek kurtarma · ' + kurtar.ad + ' yerine ' + it.name + ' açıldı, hatırlandı');
      toast(kurtar.ad + ' bu TV’de açılmıyor; ' + it.name + ' açıldı', 4000);
    }
  }

  function hataGoster(t) {
    hata = true;
    spin.className = 'p-spin';
    msg.innerHTML = esc(t);
    msg.className = 'p-msg on';
    goster(0);
    K.hata(t + ' (' + (it ? it.name : '?') + ')');
  }

  // --- video olayları
  v.addEventListener('loadedmetadata', () => {
    altyaziTanisi();
    if (bekleyenSeek > 0 && isFinite(v.duration)) {
      try {
        v.currentTime = bekleyenSeek / 1000;
      } catch (e) {
        /* canplay'de yeniden denenir */
      }
    }
  });
  v.addEventListener('canplay', () => {
    if (bekleyenSeek > 0 && Math.abs(v.currentTime - bekleyenSeek / 1000) > 3) {
      try {
        v.currentTime = bekleyenSeek / 1000;
      } catch (e) {
        /* yoksay */
      }
    }
    bekleyenSeek = 0;
  });
  v.addEventListener('playing', () => {
    clearTimeout(beklT);
    if (dansSonrasi) {
      dansSonrasi = false;
      clearTimeout(dansT);
    }
    hata = false;
    spin.className = 'p-spin';
    msg.className = 'p-msg';
    if (kurtar && !kurtar.basardi) kurtarBasardi();
  });
  v.addEventListener('waiting', () => {
    if (!kapali) spin.className = 'p-spin on';
  });
  // Teşhis: canlı yayında oynatıcının kendi başına geri sarması / ileri atlaması Hata kaydına ve Bilgi panelindeki "Atlama" satırına yazılır.
  // Medya saati ile gerçek saat karşılaştırılır (timeupdate ~4 kez/sn): geriye gitme ya da gerçek süreden hızlı ilerleme atlamadır; durup beklemek atlama sayılmaz.
  // (yerel oynatıcı canlı akışta tampon bitince, bağlantı yenilenince ya da sağlayıcı akışı eski konumdan sürdürünce konumu kaydırabilir)
  const atlama = { geri: 0, ileri: 0, son: '', olay: 0 };
  let sonKonum = 0;
  let sonBekleme = 0;
  let sonOrnek = null;
  const tamponYazi = () => {
    try {
      const b = v.buffered;
      const ileri = b && b.length ? Math.round(b.end(b.length - 1) - (v.currentTime || 0)) : 0;
      const sk = v.seekable;
      const kenar = sk && sk.length ? Math.round(sk.end(sk.length - 1) - (v.currentTime || 0)) : null;
      return 'tampon ' + ileri + ' sn, ' + (b ? b.length : 0) + ' aralık' + (kenar != null ? ', canlı kenara ' + kenar + ' sn' : '') + ', durum ' + v.readyState;
    } catch (e) {
      return '';
    }
  };
  v.addEventListener('timeupdate', () => {
    if (!v.seeking) sonKonum = v.currentTime || 0;
    if (kapali || !canli() || v.paused || v.seeking) {
      sonOrnek = null;
      return;
    }
    const ct = v.currentTime || 0;
    const t = Date.now();
    if (sonOrnek) {
      const dm = ct - sonOrnek.ct;
      const dg = (t - sonOrnek.t) / 1000;
      if (dm < -0.4 || dm > dg + 1.5) {
        atlama[dm < 0 ? 'geri' : 'ileri']++;
        atlama.son = (dm > 0 ? '+' : '') + dm.toFixed(1) + ' sn';
        if (atlama.geri + atlama.ileri <= 12) K.uyar('Yayın zamanı atladı: ' + atlama.son + ' (gerçek ' + dg.toFixed(1) + ' sn) · ' + tamponYazi() + (it ? ' · ' + it.name : ''));
      }
    }
    sonOrnek = { ct, t };
  });
  v.addEventListener('seeked', () => {
    if (gomulu && gomulu.secili >= 0) gomuluIz.etkin(gomulu.mediaId, true); // TV sarmadan sonra dosya içi altyazıyı kapatabiliyor
    if (kapali || !canli() || geri) return;
    const fark = (v.currentTime || 0) - sonKonum;
    if (Math.abs(fark) > 2) K.uyar('Yayın konumu atladı (seeked): ' + (fark > 0 ? '+' : '') + Math.round(fark) + ' sn · ' + tamponYazi() + (it ? ' · ' + it.name : ''));
    sonKonum = v.currentTime || 0;
    sonOrnek = null;
  });
  // Oynatıcı akışı kendiliğinden yeniden açarsa (bağlantı yenilenmesi) bu olaylar görünür
  ['stalled', 'emptied', 'loadstart', 'ratechange', 'durationchange'].forEach((ad) => {
    v.addEventListener(ad, () => {
      if (kapali || !canli() || atlama.olay >= 10 || (ad !== 'stalled' && v.readyState < 2 && ad !== 'emptied')) return;
      if (ad === 'loadstart' && !sonKonum) return; // ilk açılış
      atlama.olay++;
      K.uyar('Oynatıcı olayı: ' + ad + ' · ' + tamponYazi());
    });
  });
  v.addEventListener('waiting', () => {
    if (kapali || !canli() || Date.now() - sonBekleme < 5000) return;
    sonBekleme = Date.now();
    K.uyar('Yayın bekliyor · ' + tamponYazi());
  });
  v.addEventListener('timeupdate', zamanGuncelle);
  v.addEventListener('durationchange', zamanGuncelle);
  v.addEventListener('pause', () => {
    barCiz();
    if (!kapali && !v.ended) goster(0);
  });
  v.addEventListener('play', () => {
    barCiz();
    if (!kapali) goster();
  });
  v.addEventListener('error', () => {
    if (kapali || !v.getAttribute('src')) return;
    clearTimeout(beklT);
    if (cozulenUrl && !geri) {
      // Seçilen en yüksek sürüm açılmadı: bu adres için seçim bırakılır, özgün listeyle yeniden denenir
      K.uyar('Seçilen kalite açılmadı, özgün listeyle deneniyor');
      kaliteVazgec(kaynakUrl);
      oynat(kaynakUrl);
      return;
    }
    if (geri) {
      toast('Arşiv oynatılamadı, canlıya dönülüyor', 4000);
      geriGit(0);
      return;
    }
    const c = v.error ? v.error.code : 0;
    if (kurtarDene(c)) return;
    hataGoster((HATA[c] || 'Oynatılamadı') + (canli() ? ' · OK: yeniden dene · Sarı: biçimi değiştir' : ' · OK: yeniden dene'));
  });
  v.addEventListener('ended', () => {
    if (canli()) {
      if (geri) geriGit(0); // arşiv akışı bitti: canlıya dön
      return;
    }
    if (it.kind === 'episode' && idx < list.length - 1 && ctx.store.setting('autoNext', true)) {
      kaydetBitti();
      idx++;
      toast('Sıradaki bölüm');
      baslat();
    } else {
      kaydetBitti();
      pop();
    }
  });
  const kaydetBitti = () => {
    if (sid && it && !canli()) ctx.store.touch(sid, it, 0, 0);
  };

  saveT = setInterval(kaydet, 10000);

  // --- eylemler
  function sar(delta) {
    const t = Date.now();
    sarmaAdim = t - sonSarma < 500 ? Math.min(sarmaAdim * 2, 240) : 10;
    sonSarma = t;
    const d = v.duration;
    if (!isFinite(d) || d <= 0) return;
    const hedef = Math.max(0, Math.min(d - 1, (v.currentTime || 0) + (delta > 0 ? sarmaAdim : -sarmaAdim)));
    try {
      v.currentTime = hedef;
    } catch (e) {
      K.uyar('Sarma başarısız: ' + (e && e.message));
    }
    goster();
    zamanGuncelle();
    toast((delta > 0 ? '+' : '−') + sarmaAdim + ' sn', 800);
  }
  function kanal(d) {
    if (list.length < 2) return;
    onceki = idx;
    idx = (idx + d + list.length) % list.length;
    numBuf = '';
    numEl.className = 'p-num';
    baslat();
  }
  function numaraGit() {
    const n = Number(numBuf);
    numBuf = '';
    numEl.className = 'p-num';
    let h = -1;
    for (let i = 0; i < list.length; i++) if (Number(list[i].num) === n) h = i;
    if (h < 0 && n >= 1 && n <= list.length) h = n - 1; // numarasız listelerde sıra no
    if (h < 0) return toast('Kanal ' + n + ' yok');
    onceki = idx;
    idx = h;
    baslat();
  }

  // --- seçim paneli (Ses, Altyazı, Ekran, Senkron, Bilgi)
  const DIL = { tur: 'Türkçe', tr: 'Türkçe', eng: 'İngilizce', en: 'İngilizce', ger: 'Almanca', deu: 'Almanca', de: 'Almanca', fre: 'Fransızca', fra: 'Fransızca', fr: 'Fransızca', spa: 'İspanyolca', es: 'İspanyolca', ita: 'İtalyanca', it: 'İtalyanca', rus: 'Rusça', ru: 'Rusça', ara: 'Arapça', ar: 'Arapça', per: 'Farsça', fas: 'Farsça', fa: 'Farsça', und: 'Belirsiz' };
  const izAdi = (t, i, on) => {
    const etiket = String(t.label || '').replace(/\s+/g, ' ').trim();
    const dil = DIL[String(t.language || '').toLowerCase().slice(0, 3)] || DIL[String(t.language || '').toLowerCase()] || '';
    if (etiket && dil && etiket.toLowerCase().indexOf(dil.toLowerCase().slice(0, 4)) < 0) return etiket + ' (' + dil + ')';
    return etiket || dil || on + ' ' + (i + 1);
  };
  function secimCiz() {
    const s = secim;
    if (!s) return;
    let h = '<div class="pk-t">' + esc(s.baslik) + '</div><div class="pk-l">';
    h += s.satirlar
      .map((x, i) => '<div class="pk-r' + (!s.bilgi && i === s.idx ? ' on' : '') + '" data-p="' + i + '">' + (x.sag ? '<b>' + esc(x.sag) + '</b>' : '') + '<span class="pk-m">' + (x.on ? '●' : '') + '</span>' + esc(x.ad) + '</div>')
      .join('');
    h += '</div>';
    if (s.not) h += '<div class="pk-n">' + esc(s.not) + '</div>';
    pickEl.innerHTML = h;
    pickEl.className = 'p-pick on';
    secimKaydir(s);
    panelSinifi();
  }
  // Satırlar panele sığmıyorsa liste kayar: odaktaki satır görünür kalır (kaydırma konumu panel yeniden çizilince korunur);
  // üstte ya da altta gizli satır varsa o kenarda ince bir çizgi çıkar
  function secimKaydir(s) {
    const l = pickEl.querySelector('.pk-l');
    if (!l) return;
    l.scrollTop = s.kaydir || 0;
    const r = l.querySelector('.pk-r.on');
    if (r) {
      const ust = r.offsetTop;
      const alt = ust + r.offsetHeight;
      if (ust < l.scrollTop) l.scrollTop = ust;
      else if (alt > l.scrollTop + l.clientHeight) l.scrollTop = alt - l.clientHeight;
    }
    s.kaydir = l.scrollTop;
    const ustte = l.scrollTop > 0;
    const altta = l.scrollTop + l.clientHeight < l.scrollHeight - 1;
    l.className = 'pk-l' + (ustte ? ' ust' : '') + (altta ? ' alt' : '');
  }
  // Panel kendiliğinden kapanır: Geri tuşu bir TV'de ulaşmasa bile ekranda takılı kalmasın
  let secimT = 0;
  function secimZamanla() {
    clearTimeout(secimT);
    const sure = (secim && secim.sure) || 12000; // arama/indirme panellerinde ağı beklemek için daha uzun
    secimT = setTimeout(() => {
      if (secim) secimKapat();
    }, sure);
  }
  function secimAc(s) {
    s.idx = Math.max(0, Math.min(s.satirlar.length - 1, s.idx || 0));
    secim = s;
    odakAyarla('sec');
    secimCiz();
    secimZamanla();
  }
  function secimKapat() {
    clearTimeout(secimT);
    const kapan = secim && secim.kapan;
    secim = null;
    pickEl.className = 'p-pick';
    panelSinifi();
    odakAyarla('alt');
    if (kapan) kapan();
  }
  pickEl.addEventListener('click', (e) => {
    let n = e.target;
    while (n && n !== pickEl && !(n.getAttribute && n.getAttribute('data-p') !== null)) n = n.parentNode;
    if (!n || n === pickEl || !secim) return;
    secim.idx = Number(n.getAttribute('data-p'));
    secim.calis(secim.idx);
  });
  const bosPanel = (baslik, ileti, not) => secimAc({ baslik, satirlar: [{ ad: ileti }], idx: 0, bilgi: true, not, calis: secimKapat });

  function sesAc() {
    const t = v.audioTracks;
    const g = gomulu;
    // TV ses yollarını uygulamaya eksik veriyorsa dosyadaki izler (medya sunucusundan okunmuş) listelenir
    if (g && g.ses.length > 1 && (!t || t.length < g.ses.length)) {
      const yapG = () => g.ses.map((x, i) => ({ ad: izAdi({ language: x.dil }, i, 'Ses'), on: g.sesSecili === x.index }));
      return secimAc({
        baslik: 'Ses',
        satirlar: yapG(),
        idx: Math.max(0, yapG().map((x) => x.on).indexOf(true)),
        calis(i) {
          otoNo++;
          g.sesSecili = g.ses[i].index;
          gomuluIz.sesSec(g.mediaId, g.sesSecili);
          toast('Ses: ' + yapG()[i].ad);
          secimKapat();
        },
      });
    }
    if (!t || !t.length) return bosPanel('Ses', 'Bu yayında ses seçeneği bildirilmedi', 'TV tek bir ses yolu görüyor ya da seçenekleri uygulamaya vermiyor. Başka dil için kaynağın farklı ses sürümlerini deneyin.');
    const yap = () => {
      const l = [];
      for (let i = 0; i < t.length; i++) l.push({ ad: izAdi(t[i], i, 'Ses'), on: !!t[i].enabled });
      return l;
    };
    secimAc({
      baslik: 'Ses',
      satirlar: yap(),
      idx: Math.max(0, yap().map((x) => x.on).indexOf(true)),
      calis(i) {
        otoNo++;
        for (let j = 0; j < t.length; j++) t[j].enabled = j === i;
        toast('Ses: ' + yap()[i].ad);
        secimKapat();
      },
    });
  }

  // --- Harici altyazı: TV gömülü altyazıyı uygulamaya vermediğinde IMDb kimliğiyle aranır ve kendi katmanımızda gösterilir
  const subEl = kok.querySelector('.p-sub');
  const subIc = document.createElement('span'); // metin burada; arka plan yalnız metnin genişliğini kaplasın
  subIc.className = 'p-sub-t';
  subEl.appendChild(subIc);
  let onizleme = false; // Altyazı ayarları paneli açıkken örnek metin gösterilir
  const subDeger = (a) => Math.max(0, Math.min(a[2].length - 1, Number(ctx.store.setting(a[0], a[3])) || 0));
  const subSinif = (acik) => {
    let c = 'p-sub';
    for (let i = 0; i < SUB_AYAR.length; i++) {
      const k = SUB_AYAR[i][4][subDeger(SUB_AYAR[i])];
      if (k) c += ' ' + k;
    }
    return c + (acik ? ' on' : '');
  };
  let harici = null; // { cues, ad, kayma, olcek } — kayma ms; + = altyazı gecikir; olcek: altyazı zamanı = (video zamanı − kayma) × olcek (fps farkından doğan giderek açılan kayma)
  let haricT = 0;
  let aramaNo = 0;
  let sonMetin = '';
  const kaymaYaz = (k) => (k > 0 ? '+' : '') + (k / 1000).toFixed(1).replace('.', lang() === 'en' ? '.' : ',') + ' sn';
  function onizleCiz() {
    subIc.textContent = 'Altyazı örnek metni\nİkinci satır';
    subEl.className = subSinif(true);
  }
  function haricCiz() {
    if (onizleme) return onizleCiz();
    if (!harici) return;
    const m = aktifMetin(harici.cues, Math.round(((v.currentTime || 0) * 1000 - harici.kayma) * harici.olcek));
    if (m === sonMetin) return;
    sonMetin = m;
    subIc.textContent = m;
    subEl.className = subSinif(!!m);
  }
  function haricKaldir() {
    aramaNo++; // süren arama/indirme sonucu artık kullanılmaz
    clearInterval(haricT);
    harici = null;
    sonMetin = '';
    subIc.textContent = '';
    subEl.className = subSinif(false);
  }
  function haricAc(cues, ad) {
    clearInterval(haricT);
    harici = { cues, ad, kayma: 0, olcek: 1 };
    sonMetin = '\u0000';
    haricCiz();
    haricT = setInterval(haricCiz, 250);
    const t = v.textTracks; // gömülü altyazı da açıksa çift görünmesin
    for (let i = 0; t && i < t.length; i++) if (t[i].mode === 'showing') t[i].mode = 'disabled';
    gomuluKapat();
  }
  const haricGecerli = (n) => !kapali && secim && secim.arama === n;
  // Altyazı filmden farklı kare hızında hazırlanmışsa hızı uyarlanır (film ilerledikçe açılan kaymayı önler); uyarlandıysa açıklama döner
  function haricHizUyarla(vfps, x) {
    const oran = hizOrani(vfps, x.fps);
    if (oran === 1) return '';
    // Bilinen oranlardan birine çok yakınsa onu al (23,976 ↔ 25 gibi); değilse hesaplanan oran
    let en = oran;
    for (let i = 0; i < OLCEKLER.length; i++) if (Math.abs(OLCEKLER[i][0] - oran) < 0.0015) en = OLCEKLER[i][0];
    harici.olcek = en;
    return 'hız uyarlandı (' + fpsYaz(x.fps) + ' → ' + fpsYaz(vfps) + ')';
  }
  // vfps: filmin kare hızı (binde fps); altyazınınkiyle farklıysa hız düzeltmesi kendiliğinden uygulanır (film ilerledikçe açılan kaymayı önler)
  async function haricIndir(x, n, vfps) {
    secimAc({ baslik: 'Altyazı', satirlar: [{ ad: x.ad + ' indiriliyor…' }], idx: 0, bilgi: true, arama: n, sure: 60000, calis: secimKapat });
    try {
      const metin = await ctx.net.get(x.url, { timeoutMs: 25000 });
      if (!haricGecerli(n)) return;
      const cues = altyaziAyristir(metin);
      if (!cues.length) return bosPanel('Altyazı', 'Altyazı dosyası okunamadı', 'Dosya boş ya da desteklenmeyen biçimde. Başka bir seçenek deneyin.');
      haricAc(cues, x.ad);
      const uyar = haricHizUyarla(vfps, x);
      if (uyar) toast('Altyazı: ' + x.ad + ' · ' + uyar, 5000);
      else toast('Altyazı: ' + x.ad);
      secimKapat();
    } catch (e) {
      if (!haricGecerli(n)) return;
      K.uyar('Altyazı indirilemedi: ' + (e && e.message));
      bosPanel('Altyazı indirilemedi', (e && e.message) || 'Ağ hatası', 'İnternet bağlantısını kontrol edip başka bir seçenek deneyin.');
    }
  }
  // Sağlayıcının oynayan dosyaya ait bilgisi: film için get_vod_info, bölüm için get_series_info'daki o bölüm (kare hızı, altyazı alanları).
  // Öğe başına bir kez istenir; alınamazsa boş nesne.
  let bilgiSoz = null;
  function dosyaBilgisi() {
    if (!bilgiSoz) {
      const oge = it;
      bilgiSoz = (async () => {
        try {
          const p = provider();
          if (!p) return {};
          if (oge.kind === 'movie') return (await p.vodInfo(oge)) || {};
          if (oge.kind === 'episode' && oge.seriesId) {
            const si = await p.seriesInfo(oge);
            const sezonlar = (si && si.seasons) || [];
            for (let i = 0; i < sezonlar.length; i++) {
              const l = sezonlar[i].episodes || [];
              for (let j = 0; j < l.length; j++) if (String(l[j].episodeId) === String(oge.episodeId)) return l[j];
            }
          }
        } catch (e) {
          /* sağlayıcı bilgisi alınamadı */
        }
        return {};
      })();
    }
    return bilgiSoz;
  }
  const fpsYaz = (f) => String(Math.round(f / 10) / 100).replace('.', lang() === 'en' ? '.' : ',') + ' fps';
  // Altyazı tanısı (Hata kaydı): film ya da bölüm açılınca sağlayıcının altyazıya dair ne verdiği yazılır: dosya biçimi, HLS mi (HLS ise
  // listede altyazı parçası var mı), kare hızı, sağlayıcı yanıtındaki altyazı alanları, TV'nin uygulamaya verdiği gömülü altyazı ve ses yolu sayısı
  let taniYazildi = false;
  async function altyaziTanisi() {
    if (taniYazildi || !it || (it.kind !== 'movie' && it.kind !== 'episode')) return;
    taniYazildi = true;
    const oge = it;
    const url = cozulenUrl || kaynakUrl;
    const bicim = ((/\.(m3u8|ts|mp4|mkv|avi|mov|webm)(?:[?#]|$)/i.exec(kaynakUrl) || [])[1] || '?').toLowerCase();
    const p = ['dosya ' + bicim];
    if (hlsMi(url)) {
      try {
        const m3u = String(await ctx.net.get(url, { timeoutMs: 15000 }));
        const n = (m3u.match(/#EXT-X-MEDIA:[^\n]*TYPE=SUBTITLES/gi) || []).length;
        p.push('HLS · listede ' + (n ? n + ' altyazı parçası var' : 'altyazı parçası yok'));
      } catch (e) {
        p.push('HLS · liste okunamadı');
      }
    } else p.push('HLS değil');
    const b = await dosyaBilgisi();
    if (kapali || oge !== it) return;
    p.push(b.fps ? 'görüntü ' + fpsYaz(b.fps) : 'kare hızı bilinmiyor');
    p.push(b.altyaziAlanlari && b.altyaziAlanlari.length ? 'sağlayıcı alanları: ' + b.altyaziAlanlari.join(' ; ') : 'sağlayıcıda altyazı alanı yok');
    p.push("TV'nin verdiği gömülü altyazı: " + (v.textTracks ? v.textTracks.length : 0) + ', ses yolu: ' + (v.audioTracks ? v.audioTracks.length : 0));
    K.bilgi('Altyazı tanısı · ' + oge.name + ': ' + p.join(' · '));
  }
  // Sağlayıcının verdiği özgün ad, yıl, TMDB/IMDb kimliği (altyazı eşleşmesinde en güvenilir ipuçları)
  async function saglayiciIpucu(kimlik) {
    const ip = { adlar: [], yil: 0, tmdb: String(it.tmdb || ''), imdb: String(it.imdb || '') };
    try {
      const vi = kimlik.tur === 'movie' ? await provider().vodInfo(it) : it.seriesId ? await provider().seriesInfo(it) : null;
      if (vi) {
        if (vi.originalName) ip.adlar.push(vi.originalName);
        ip.tmdb = ip.tmdb || String(vi.tmdb || '');
        ip.imdb = ip.imdb || String(vi.imdb || '');
        ip.yil = Number((/\b(?:19|20)\d{2}\b/.exec(String(vi.year || '')) || [])[0]) || 0;
      }
    } catch (e) {
      /* sağlayıcı bilgisi alınamadı: yalnız katalog adıyla aranır */
    }
    return ip;
  }
  const imdbKalici = kaliciHafiza(
    () => ctx.store.setting('altyaziEs', null),
    (m) => ctx.store.setSetting('altyaziEs', m)
  );
  // Aday yapımlardan seçtirir; seçim hatırlanır ve altyazı listesi açılır
  function haricYapimSec(kimlik, ip, a, n, not) {
    if (!a.liste.length) {
      return bosPanel('Altyazı', 'Bu yapım altyazı kaynağında bulunamadı', 'Aranan: ' + a.adlar.join(' / ') + (a.yil ? ' (' + a.yil + ')' : '') + '. IMDb ve Cinemeta bu adla bir yapım bulamadı.');
    }
    secimAc({
      baslik: 'Hangi yapım?',
      satirlar: a.liste.map((x) => ({ ad: x.ad + (x.yil ? ' (' + x.yil + ')' : '') })),
      idx: 0,
      arama: n,
      not,
      calis(i) {
        imdbHatirla(kimlik, ip, a.liste[i].id, imdbKalici);
        haricListele(kimlik, a.liste[i].id, n, ip);
      },
    });
  }
  async function haricAra(kimlik) {
    const n = ++aramaNo;
    secimAc({ baslik: 'Altyazı ara', satirlar: [{ ad: 'Altyazı aranıyor…' }], idx: 0, bilgi: true, arama: n, sure: 60000, calis: secimKapat });
    try {
      const ip = await saglayiciIpucu(kimlik);
      if (!haricGecerli(n)) return;
      const r = await imdbCoz(ctx.net, kimlik, ip, imdbKalici);
      if (!haricGecerli(n)) return;
      if (r.id) return haricListele(kimlik, r.id, n, ip);
      // Kesin eşleşme yok (Türkçe ad, aynı adlı birden çok yapım): bulunan yapımlar seçtirilir
      haricYapimSec(kimlik, ip, r, n, 'Adı kesin eşleşen yapım bulunamadı. Doğru olanı seçin; seçiminiz hatırlanır, yanlışını seçerseniz altyazı uymaz.');
    } catch (e) {
      if (!haricGecerli(n)) return;
      K.uyar('Altyazı aranamadı: ' + (e && e.message));
      bosPanel('Altyazı aranamadı', (e && e.message) || 'Ağ hatası', 'İnternet bağlantısını kontrol edip yeniden deneyin.');
    }
  }
  // Eşleşme yanlışsa: kayıtlı eşleşmeye bakmadan IMDb/Cinemeta adaylarını gösterir
  async function haricBaskaYapim(kimlik, ip, n) {
    secimAc({ baslik: 'Altyazı ara', satirlar: [{ ad: 'Yapımlar aranıyor…' }], idx: 0, bilgi: true, arama: n, sure: 60000, calis: secimKapat });
    try {
      const a = await imdbAdaylari(ctx.net, kimlik, ip);
      if (!haricGecerli(n)) return;
      haricYapimSec(kimlik, ip, a, n, 'Altyazı hangi yapıma ait olsun? Seçiminiz hatırlanır.');
    } catch (e) {
      if (!haricGecerli(n)) return;
      K.uyar('Yapım aranamadı: ' + (e && e.message));
      bosPanel('Yapım aranamadı', (e && e.message) || 'Ağ hatası', 'İnternet bağlantısını kontrol edip yeniden deneyin.');
    }
  }
  // IMDb kimliği belli: altyazı listesini getirip seçtirir. Eşleşen yapımın adı başlıkta görünür; yanlışsa son satırdan başka yapım seçilir.
  async function haricListele(kimlik, imdb, n, ip) {
    secimAc({ baslik: 'Altyazı ara', satirlar: [{ ad: 'Altyazılar getiriliyor…' }], idx: 0, bilgi: true, arama: n, sure: 60000, calis: secimKapat });
    try {
      const vfps = (await dosyaBilgisi()).fps || 0;
      if (!haricGecerli(n)) return;
      const liste = await altyaziListesi(ctx.net, kimlik, imdb, vfps, tercihDili(ctx.store, lang()));
      if (!haricGecerli(n)) return;
      const bil = imdbBilgi(imdb) || (await imdbAdi(ctx.net, kimlik.tur, imdb));
      if (!haricGecerli(n)) return;
      const yapim = bil && bil.ad ? bil.ad + (bil.yil ? ' (' + bil.yil + ')' : '') : '';
      if (!liste.length) return bosPanel('Altyazı', 'Bu yapım için altyazı bulunamadı', (yapim ? 'Eşleşen yapım: ' + yapim + '. ' : '') + 'Altyazı kaynağında bu film ya da bölüm için kayıt yok. Başka yapım seçmek için Altyazı ara… menüsünü yeniden açın.');
      // Satırda altyazının hazırlandığı sürüm ve kare hızı: dosyayla tam eşleşen ya da filmle aynı hızdakiler başta ve işaretli
      const satirlar = liste.map((x) => ({ ad: x.ad + (x.surum ? ' · ' + x.surum : ''), sag: x.esles ? 'Tam eşleşme' : x.fps ? (x.uyum ? '✓ ' : '') + fpsYaz(x.fps) : '' }));
      satirlar.push({ ad: 'Yanlış yapım mı? Başka yapım seç…' });
      secimAc({
        baslik: yapim ? 'Altyazı seç · ' + yapim : 'Altyazı seç',
        satirlar,
        not: vfps ? 'Film ' + fpsYaz(vfps) + '. ✓ işaretliler aynı hızda hazırlanmış; farklı hızdakilerde hız kendiliğinden uyarlanır.' : '',
        idx: 0,
        arama: n,
        calis(i) {
          if (i >= liste.length) return haricBaskaYapim(kimlik, ip, n);
          haricIndir(liste[i], n, vfps);
        },
      });
    } catch (e) {
      if (!haricGecerli(n)) return;
      K.uyar('Altyazı aranamadı: ' + (e && e.message));
      bosPanel('Altyazı aranamadı', (e && e.message) || 'Ağ hatası', 'İnternet bağlantısını kontrol edip yeniden deneyin.');
    }
  }
  // Altyazı görünümü: boyut, renk, arka plan, konum (yalnız aranan/harici altyazıya uygulanır; gömülü altyazıyı TV çizer)
  function altyaziAyarAc() {
    const yap = () => SUB_AYAR.map((a) => ({ ad: a[1], sag: a[2][subDeger(a)] })).concat([{ ad: 'Varsayılana dön' }]);
    const yenile = (sc) => {
      sc.satirlar = yap();
      secimCiz();
      onizleCiz();
      if (harici) sonMetin = '\u0000'; // panel kapanınca gerçek altyazı yeniden çizilsin
    };
    onizleme = true;
    onizleCiz();
    secimAc({
      baslik: 'Altyazı görünümü',
      satirlar: yap(),
      idx: 0,
      not: '◀▶ değiştirir. Ayarlar aranan (harici) altyazıya uygulanır.',
      kapan() {
        onizleme = false;
        sonMetin = '\u0000';
        if (harici) haricCiz();
        else {
          subIc.textContent = '';
          subEl.className = subSinif(false);
        }
      },
      yan(d) {
        const a = SUB_AYAR[this.idx];
        if (!a) return;
        ctx.store.setSetting(a[0], (subDeger(a) + d + a[2].length) % a[2].length);
        yenile(this);
      },
      calis(i) {
        if (i < SUB_AYAR.length) return this.yan(1);
        for (let j = 0; j < SUB_AYAR.length; j++) ctx.store.setSetting(SUB_AYAR[j][0], SUB_AYAR[j][3]);
        yenile(this);
      },
    });
  }
  // Altyazı senkronu: üç araç.
  //  1) Gecikme: ◀▶ 0,1 sn adımla (tuş basılı tutulursa adım büyür: 10 basıştan sonra 0,5 sn, 25'ten sonra 1 sn). Sabit kaymayı düzeltir.
  //  2) Şimdiki söze göre eşle: videoda duyulan cümleye karşılık gelen altyazı satırı seçilir; gecikme kendiliğinden hesaplanır (uzun kaymalar için en hızlı yol).
  //  3) Hız düzeltme: filmin fps'i altyazınınkinden farklıysa (23,976 ↔ 25 gibi) kayma film ilerledikçe büyür; sabit gecikme bunu düzeltemez, hız oranı seçilir.
  const KAYMA_ADIM = 100;
  const KAYMA_SINIR = 600000; // ±10 dk
  // [ölçek, ad]: altyazı zamanı = (video zamanı − kayma) × ölçek
  const OLCEKLER = [
    [1, 'Yok (özgün hız)'],
    [25 / 23.976, 'Altyazı 23,976 fps · video 25 fps'],
    [23.976 / 25, 'Altyazı 25 fps · video 23,976 fps'],
    [25 / 24, 'Altyazı 24 fps · video 25 fps'],
    [24 / 25, 'Altyazı 25 fps · video 24 fps'],
    [24 / 23.976, 'Altyazı 23,976 fps · video 24 fps'],
    [23.976 / 24, 'Altyazı 24 fps · video 23,976 fps'],
  ];
  const olcekSira = () => {
    for (let i = 0; i < OLCEKLER.length; i++) if (Math.abs(OLCEKLER[i][0] - harici.olcek) < 0.00002) return i;
    return 0;
  };
  const sureYaz = (msn) => {
    const sn = Math.max(0, Math.round(msn / 1000));
    const h = Math.floor(sn / 3600);
    const dk = Math.floor((sn % 3600) / 60);
    const s2 = sn % 60;
    return (h ? h + ':' : '') + (h && dk < 10 ? '0' : '') + dk + ':' + (s2 < 10 ? '0' : '') + s2;
  };
  function haricKaydirAc() {
    const yap = () => [
      { ad: 'Altyazıyı geciktir', sag: kaymaYaz(harici.kayma) },
      { ad: 'Şimdiki söze göre eşle…' },
      { ad: 'Hız düzeltme', sag: olcekSira() ? OLCEKLER[olcekSira()][1] : 'Yok' },
      { ad: 'Sıfırla' },
    ];
    const son = harici.cues.length ? harici.cues[harici.cues.length - 1].s : 0;
    const sure = Math.round((v.duration || 0) * 1000);
    let ipucu = '◀▶ ile 0,1 sn adımla (tuşu basılı tutarsanız adım büyür). Altyazı sesten sonra geliyorsa eksi, önce geliyorsa artı değer verin.';
    if (isFinite(sure) && sure > 0 && son > 0) {
      ipucu += ' Altyazının son satırı ' + sureYaz(son) + ', video ' + sureYaz(sure) + '.' + (son > sure * 1.005 ? ' Altyazı videodan uzun: Hız düzeltme’de “Altyazı 23,976 fps · video 25 fps” seçeneğini deneyin.' : '');
    }
    let seri = 0;
    let sonBasis = 0;
    let sonYon = 0;
    secimAc({
      baslik: 'Altyazı senkronu',
      satirlar: yap(),
      idx: 0,
      sure: 30000,
      not: ipucu,
      yan(d) {
        if (this.idx === 2) {
          // Hız düzeltme satırında ◀▶ oranları gezer
          const k = (olcekSira() + d + OLCEKLER.length) % OLCEKLER.length;
          // Ölçek değişirken şimdiki an sabit kalsın: kayma, aynı videoya göre yeniden hesaplanır
          const t = (v.currentTime || 0) * 1000;
          const simdiki = (t - harici.kayma) * harici.olcek;
          harici.olcek = OLCEKLER[k][0];
          harici.kayma = Math.max(-KAYMA_SINIR, Math.min(KAYMA_SINIR, Math.round(t - simdiki / harici.olcek)));
        } else {
          const simdi = Date.now();
          seri = simdi - sonBasis < 350 && d === sonYon ? seri + 1 : 0;
          sonBasis = simdi;
          sonYon = d;
          const adim = seri >= 25 ? 10 : seri >= 10 ? 5 : 1;
          harici.kayma = Math.max(-KAYMA_SINIR, Math.min(KAYMA_SINIR, harici.kayma + d * adim * KAYMA_ADIM));
        }
        this.satirlar = yap();
        secimCiz();
        haricCiz();
      },
      calis(i) {
        if (i === 1) return haricEsleAc();
        if (i === 2) {
          harici.olcek = OLCEKLER[(olcekSira() + 1) % OLCEKLER.length][0];
          this.satirlar = yap();
          secimCiz();
          haricCiz();
        } else if (i === 3) {
          harici.kayma = 0;
          harici.olcek = 1;
          this.satirlar = yap();
          secimCiz();
          haricCiz();
        } else secimKapat();
      },
    });
  }
  // Videoda şu an duyulan cümleye karşılık gelen altyazı satırını seçtirir; gecikme buna göre hesaplanır.
  function haricEsleAc() {
    const t0 = Math.round((v.currentTime || 0) * 1000);
    const cues = harici.cues;
    const sim = (t0 - harici.kayma) * harici.olcek; // altyazı çizgisindeki şimdiki an
    let k = -1;
    for (let i = 0; i < cues.length; i++) {
      if (cues[i].b <= sim) k = i;
      else break;
    }
    const bas = Math.max(0, k - 4);
    const bit = Math.min(cues.length, Math.max(k, 0) + 6);
    const satirlar = [];
    for (let i = bas; i < bit; i++) satirlar.push({ ad: cues[i].m.replace(/\s*\n\s*/g, ' / ').slice(0, 70), sag: sureYaz(cues[i].b) });
    if (!satirlar.length) return bosPanel('Altyazı', 'Eşlenecek satır yok', 'Altyazı dosyası boş görünüyor.');
    secimAc({
      baslik: 'Şimdi hangi cümle söyleniyor?',
      satirlar,
      idx: Math.max(0, k - bas),
      sure: 60000,
      not: 'Videoda şu an duyduğunuz (ya da az önce duyduğunuz) cümleye en yakın altyazı satırını seçin. Eşleşince gecikme kendiliğinden ayarlanır; gerekirse ◀▶ ile ince ayar yapın.',
      calis(i) {
        const c = cues[bas + i];
        harici.kayma = Math.max(-KAYMA_SINIR, Math.min(KAYMA_SINIR, Math.round(t0 - c.b / harici.olcek)));
        sonMetin = '\u0000';
        haricCiz();
        toast('Altyazı eşlendi: ' + kaymaYaz(harici.kayma));
        haricKaydirAc();
      },
    });
  }

  // --- Dosya içi izler ve otomatik altyazı
  // İzleri okur. TV'de okuma oynatıcıyı kilitlediğinden ardından video kaldığı yerden yeniden açılır.
  // ilk: kaynak az önce verildi (açılışta); değilse (menüden) video önce baştan açılır ki TV izleri yeniden bildirsin.
  async function gomuluYukle(oge, eski, konumMs, ilk) {
    const no = ++gomuluNo;
    const iptal = () => kapali || no !== gomuluNo || oge !== it;
    const url = cozulenUrl || kaynakUrl;
    gomulu = null;
    okumada = true;
    if (!ilk) {
      eski = v.mediaId ? String(v.mediaId) : '';
      spin.className = 'p-spin on';
      try {
        v.removeAttribute('src');
        v.load();
      } catch (e) {
        /* yoksay */
      }
      oynat(url);
    }
    const g = await gomuluIz.oku(v, eski, iptal);
    if (g.durum === 'iptal' || iptal()) return { durum: 'iptal' };
    okumada = false;
    K.bilgi('Dosya içi izler · ' + oge.name + ': ' + gomuluIz.taniMetni(g));
    if (!g.abone && ilk) return g; // abone olunmadı: video hiç kesilmeden oynuyor
    // Okuma oynatıcıyı kapattı (ya da video baştan açıldı): kaldığı yerden yeniden açılır
    const once = g.mediaId || (v.mediaId ? String(v.mediaId) : '');
    bekleyenSeek = konumMs > 0 ? konumMs : 0;
    dansSonrasi = true;
    spin.className = 'p-spin on';
    try {
      v.removeAttribute('src');
      v.load();
    } catch (e) {
      /* yoksay */
    }
    oynat(url);
    clearTimeout(dansT);
    dansT = setTimeout(() => {
      if (kapali || !dansSonrasi || oge !== it) return;
      // Yeniden açılış oynamadı: bu TV'de okuma işe yaramıyor sayılır; açılışta artık okunmaz, film normal açılır
      dansSonrasi = false;
      ctx.store.setSetting('gomuluBozuk', true);
      K.uyar('Dosya içi izler okunduktan sonra yayın yeniden açılmadı: açılışta okuma kapatıldı (Altyazı menüsünden yine okunabilir)');
      baslat();
    }, 20000);
    if (g.durum !== 'tamam') return g;
    const id = await gomuluIz.kimlikBekle(v, once, iptal, 15000);
    if (iptal()) return { durum: 'iptal' };
    if (!id) return { durum: 'kimlik-yok', abone: true };
    gomulu = { mediaId: id, altyazi: g.altyazi, ses: g.ses, tur: g.tur, secili: -1, sesSecili: g.ses.length ? g.ses[0].index : -1 };
    return g;
  }
  function gomuluAc(index) {
    if (!gomulu) return;
    haricKaldir();
    const t = v.textTracks;
    for (let i = 0; t && i < t.length; i++) if (t[i].mode === 'showing') t[i].mode = 'disabled';
    gomulu.secili = index;
    gomuluIz.sec(gomulu.mediaId, index);
  }
  function gomuluKapat() {
    if (!gomulu || gomulu.secili < 0) return;
    gomuluIz.etkin(gomulu.mediaId, false);
    gomulu.secili = -1;
  }
  // Video oynamaya başlayınca (en çok 25 sn beklenir; kaynak değişir ya da oynatıcı kapanırsa hemen biter)
  let oynayincaBitir = null;
  function oynayinca() {
    return new Promise((coz) => {
      if (!v.paused && v.readyState >= 3 && !dansSonrasi) return coz();
      if (oynayincaBitir) oynayincaBitir();
      let t = 0;
      const f = () => {
        clearTimeout(t);
        v.removeEventListener('playing', f);
        if (oynayincaBitir === f) oynayincaBitir = null;
        coz();
      };
      oynayincaBitir = f;
      v.addEventListener('playing', f);
      t = setTimeout(f, 25000);
    });
  }
  const dilAdi = (d) => DIL_ADI[d] || String(d || '').toUpperCase();
  // Film/bölüm açılırken (Ayarlar › Oynatıcı › Otomatik altyazı): ses seçilen dilde değilse o dildeki altyazı açılır
  function otoBasla(eski) {
    if (canli() || (it.kind !== 'movie' && it.kind !== 'episode') || !ctx.store.setting('otoAlt', true)) return;
    const oge = it;
    const no = otoNo;
    const tercih = tercihDili(ctx.store, lang());
    if (tercih === 'tur' && gomuluIz.dublajMi(oge.name)) return K.bilgi('Otomatik altyazı · ' + oge.name + ': adında dublaj/yerli var, altyazı açılmadı');
    if (!gomuluIz.okunabilir() || ctx.store.setting('gomuluBozuk', false)) {
      otoSonra(oge, no);
      return;
    }
    const konum = bekleyenSeek;
    gomuluYukle(oge, eski, konum, true).then((g) => {
      if (g.durum !== 'iptal') otoSonra(oge, no);
    });
  }
  async function otoSonra(oge, no) {
    await oynayinca();
    if (kapali || oge !== it || no !== otoNo) return;
    const tercih = tercihDili(ctx.store, lang());
    const g = gomulu;
    const t = v.audioTracks;
    let ses = g ? g.ses : [];
    let sesSecili = g ? g.sesSecili : null;
    let htmlSes = false;
    // Medya sunucusu ses dilini bildirmediyse TV'nin uygulamaya verdiği ses yollarına bakılır
    if (!ses.some((x) => x.dil) && t && t.length) {
      ses = [];
      sesSecili = null;
      for (let i = 0; i < t.length; i++) {
        ses.push({ index: i, dil: gomuluIz.izDili(t[i].language) });
        if (t[i].enabled) sesSecili = i;
      }
      htmlSes = true;
    }
    const k = gomuluIz.otoKarar({ tercih, ses, sesSecili, altyazi: g ? g.altyazi : [], baslik: oge.name });
    K.bilgi('Otomatik altyazı · ' + oge.name + ': ' + gomuluIz.kararMetni(k) + ' · ses dilleri: ' + (ses.length ? ses.map((x) => x.dil || '?').join(', ') : 'bilinmiyor'));
    if (k.tur === 'ses') {
      if (htmlSes) for (let j = 0; j < t.length; j++) t[j].enabled = j === k.index;
      else {
        g.sesSecili = k.index;
        gomuluIz.sesSec(g.mediaId, k.index);
      }
      toast('Otomatik ses · ' + dilAdi(tercih), 4000);
    } else if (k.tur === 'gomulu' && g) {
      gomuluAc(k.index);
      const d = g.altyazi.filter((x) => x.index === k.index)[0];
      toast('Otomatik altyazı · ' + (d && d.dil ? dilAdi(d.dil) : 'Dosya içi'), 4000);
    } else if (k.tur === 'ara') otoAra(oge, no, tercih, k.yedek);
  }
  // Otomatik altyazı araması: yapım kesin eşleşirse seçilen dildeki en uygun altyazı indirilip açılır (soru sorulmaz)
  async function otoAra(oge, no, tercih, yedek) {
    const gecerli = () => !kapali && oge === it && no === otoNo && !harici && !(gomulu && gomulu.secili >= 0);
    const yedekAc = (neden) => {
      if (!gecerli()) return;
      K.bilgi('Otomatik altyazı · ' + oge.name + ': ' + neden);
      if (yedek >= 0 && gomulu) {
        gomuluAc(yedek);
        toast('Otomatik altyazı · Dosya içi', 4000);
      } else toast('Otomatik altyazı · ' + dilAdi(tercih) + ' altyazı bulunamadı', 4000);
    };
    const kimlik = videoKimligi(oge);
    if (!kimlik) return yedekAc('yapım bilgisi yok');
    try {
      const ip = await saglayiciIpucu(kimlik);
      if (!gecerli()) return;
      const r = await imdbCoz(ctx.net, kimlik, ip, imdbKalici);
      if (!gecerli()) return;
      if (!r.id) return yedekAc('yapım altyazı kaynağında kesin eşleşmedi');
      const vfps = (await dosyaBilgisi()).fps || 0;
      const liste = await altyaziListesi(ctx.net, kimlik, r.id, vfps, tercih);
      if (!gecerli()) return;
      const x = liste.filter((l) => l.dil === tercih)[0];
      if (!x) return yedekAc('internette ' + dilAdi(tercih) + ' altyazı yok');
      const cues = altyaziAyristir(await ctx.net.get(x.url, { timeoutMs: 25000 }));
      if (!gecerli()) return;
      if (!cues.length) return yedekAc('altyazı dosyası okunamadı');
      haricAc(cues, x.ad);
      const uyar = haricHizUyarla(vfps, x);
      toast('Otomatik altyazı · ' + x.ad + (uyar ? ' · ' + uyar : ''), 5000);
      K.bilgi('Otomatik altyazı · ' + oge.name + ': internetten açıldı (' + x.ad + (x.surum ? ', ' + x.surum : '') + ')');
    } catch (e) {
      yedekAc('aranamadı (' + ((e && e.message) || 'ağ hatası') + ')');
    }
  }
  // Altyazı menüsünden: izler okunur (film birkaç saniyeliğine yeniden açılır), ardından menü izlerle yeniden açılır
  async function menudenOku() {
    const oge = it;
    secimAc({ baslik: 'Altyazı', satirlar: [{ ad: 'Dosya içi altyazılar okunuyor…' }], idx: 0, bilgi: true, sure: 30000, not: 'Film birkaç saniyeliğine yeniden açılır ve kaldığı yerden sürer.', calis: secimKapat });
    const g = await gomuluYukle(oge, '', (v.currentTime || 0) * 1000, false);
    if (kapali || oge !== it || g.durum === 'iptal') return;
    if (g.durum !== 'tamam') return bosPanel('Altyazı', 'Dosya içi altyazılar okunamadı', gomuluIz.taniMetni(g));
    oynayinca().then(() => {
      if (!kapali && oge === it && !hata && ctx.store.setting('gomuluBozuk', false)) ctx.store.setSetting('gomuluBozuk', false); // okuma bu TV'de çalışıyor
    });
    if (!g.altyazi.length) return bosPanel('Altyazı', 'Dosyada gömülü altyazı yok', videoKimligi(it) ? '“Altyazı ara…” ile harici altyazı bulunabilir.' : '');
    altyaziAc();
  }

  function altyaziAc() {
    const t = v.textTracks;
    const l = [];
    for (let i = 0; t && i < t.length; i++) if (t[i].kind === 'subtitles' || t[i].kind === 'captions' || !t[i].kind) l.push(t[i]);
    const g = gomulu;
    const gl = !l.length && g ? g.altyazi : []; // TV izleri textTracks'te de veriyorsa onlar kullanılır (çift satır olmasın)
    const okunur = !l.length && !g && !okumada && !canli() && gomuluIz.okunabilir();
    const kimlik = videoKimligi(it);
    if (!l.length && !gl.length && !okunur && !kimlik && !harici) return bosPanel('Altyazı', 'Bu yayında altyazı bildirilmedi', 'Gömülü altyazı yoksa ya da TV altyazıyı uygulamaya vermiyorsa liste boş kalır.');
    const yap = () => {
      const r = [{ ad: 'Kapalı', on: !harici && !l.some((x) => x.mode === 'showing') && !(g && g.secili >= 0), eyl: 'kapali' }];
      for (let i = 0; i < l.length; i++) r.push({ ad: izAdi(l[i], i, 'Altyazı'), on: !harici && l[i].mode === 'showing', eyl: 'iz', iz: i });
      for (let i = 0; i < gl.length; i++) r.push({ ad: izAdi({ language: gl[i].dil }, i, 'Altyazı'), sag: 'Dosya içi', on: !harici && g.secili === gl[i].index, eyl: 'gomulu', iz: gl[i].index });
      if (okunur) r.push({ ad: 'Dosya içi altyazıları oku', eyl: 'oku' });
      if (harici) {
        r.push({ ad: harici.ad + ' (harici)', on: true, eyl: 'harici' });
        r.push({ ad: 'Altyazıyı kaydır', sag: kaymaYaz(harici.kayma), eyl: 'kaydir' });
      }
      if (kimlik) r.push({ ad: 'Altyazı ara…', eyl: 'ara' });
      if (kimlik || harici) r.push({ ad: 'Altyazı görünümü', eyl: 'ayar' });
      return r;
    };
    let not = '';
    if (!l.length && !harici) {
      if (okunur) not = 'Filmin içindeki altyazılar için “Dosya içi altyazıları oku”yu seçin; film birkaç saniyeliğine yeniden açılır.';
      else if (gl.length) not = 'Dosya içi altyazıyı TV çizer; görünüm ayarları yalnız aranan altyazıya uygulanır.';
      else if (g && kimlik) not = 'Dosyada gömülü altyazı yok. “Altyazı ara…” ile harici altyazı bulunabilir.';
      else if (kimlik) not = 'TV bu yayının gömülü altyazısını uygulamaya vermiyor. “Altyazı ara…” ile harici altyazı bulunabilir.';
    }
    secimAc({
      baslik: 'Altyazı',
      satirlar: yap(),
      idx: Math.max(0, yap().map((x) => x.on).indexOf(true)),
      not,
      calis(i) {
        const x = this.satirlar[i];
        if (x.eyl === 'kaydir') return haricKaydirAc();
        if (x.eyl === 'ayar') return altyaziAyarAc();
        if (x.eyl === 'harici') return secimKapat();
        otoNo++; // elle seçim: süren otomatik seçim uygulanmaz
        if (x.eyl === 'oku') return menudenOku();
        if (x.eyl === 'ara') return haricAra(kimlik);
        if (x.eyl === 'gomulu') gomuluAc(x.iz);
        else {
          haricKaldir();
          for (let j = 0; j < l.length; j++) l[j].mode = x.eyl === 'iz' && j === x.iz ? 'showing' : 'disabled';
          gomuluKapat();
        }
        toast(x.eyl === 'kapali' ? 'Altyazı kapalı' : 'Altyazı: ' + x.ad);
        secimKapat();
      },
    });
  }

  // Canlı yayın kaydı (deneme): TV servisi yayını USB belleğe MPEG-TS olarak yazar. Panel kapansa da kayıt sürer.
  let kayit = null; // { id, d (servisin son durumu), sureSn, ad, hata, bekliyor }
  let kayitSure = 30;
  let kayitT = 0;
  // --- Sağlayıcı arşivinden geri sarma (Xtream tv_archive): diske yazılmaz, arşiv adresi o andan açılır
  function arsivVar() {
    const p = provider();
    return !!it && canli() && !!it.archive && !!p && typeof p.arsivUrl === 'function';
  }
  // Şu an oynayan görüntünün canlıdan ne kadar geride olduğu (ms)
  const geriMs = () => (geri ? Math.max(0, Date.now() - (geri.start + (v.currentTime || 0) * 1000)) : 0);
  // geriMs kadar geriye git (0 = canlı)
  async function geriGit(istenen) {
    if (!arsivVar()) return;
    const pl = arsiv.plan(Date.now(), istenen, arsiv.enFazlaGeri(it));
    if (pl.canli) return baslat();
    const hedef = it;
    let url;
    try {
      url = await provider().arsivUrl(it, pl.start, pl.sureDk);
    } catch (e) {
      toast('Arşiv adresi alınamadı', 4000);
      return;
    }
    if (kapali || hedef !== it) return;
    geri = { start: pl.start };
    geriHedef = null;
    hata = false;
    msg.className = 'p-msg';
    spin.className = 'p-spin on';
    durdurKaynak();
    kaliteNo++;
    kaynakUrl = url;
    K.bilgi('Arşiv: ' + it.name + ' ' + arsiv.etiket(Date.now() - pl.start) + ' ' + hostOf(url));
    oynat(url);
    zamanGuncelle();
    barCiz();
  }
  // ◀▶ ile adım adım: tuşlar birikir, kısa bir bekleyişten sonra bir kez uygulanır (her basışta akış yeniden açılmasın)
  function geriAdim(yon, buyuk) {
    const mevcut = geriHedef != null ? geriHedef : geriMs();
    const yeni = Math.max(0, Math.min(arsiv.enFazlaGeri(it), mevcut + yon * (buyuk ? 15 : 5) * arsiv.DK));
    goster();
    if (yeni === mevcut) return;
    geriHedef = yeni;
    geriEl.textContent = '◀ ' + arsiv.etiket(yeni);
    geriEl.className = 'p-geri on';
    clearTimeout(geriBeklT);
    geriBeklT = setTimeout(() => {
      const h = geriHedef;
      geriHedef = null;
      if (!kapali && h != null) geriGit(h);
    }, 800);
  }
  function geriAc() {
    if (!arsivVar()) return;
    const enFazla = arsiv.enFazlaGeri(it);
    const satirlar = [];
    if (geri) satirlar.push({ ad: 'Canlıya dön', ms: 0 });
    arsiv.ADIMLAR.forEach((dk) => {
      if (dk * arsiv.DK <= enFazla) satirlar.push({ ad: dk + ' dk geri', ms: dk * arsiv.DK });
    });
    if (simdiProg && simdiProg.s < Date.now() - arsiv.CANLI_KENAR_MS && Date.now() - simdiProg.s <= enFazla) satirlar.push({ ad: 'Programın başına', sag: simdiProg.t, ms: Date.now() - simdiProg.s });
    secimAc({
      baslik: 'Geri sar',
      satirlar,
      not: 'Sağlayıcının yayın arşivinden oynatır (' + Math.round(arsiv.arsivMs(it) / 86400000) + ' gün). Kumandada ◀▶ 5 dk, ◀◀ ▶▶ 15 dk geri/ileri sarar.',
      idx: 0,
      calis(i) {
        const x = satirlar[i];
        secimKapat();
        if (x) geriGit(x.ms);
      },
    });
  }

  let kayitHata = 0; // art arda başarısız durum sorgusu
  let kayitDiskler = null; // servisin bildirdiği diskler (yazılabilirlik, boş alan)
  let kayitDiskHata = ''; // disk bilgisi alınamadıysa nedeni (sessizce yutulmaz)
  function kayitGoster() {
    const d = kayit && kayit.d;
    recEl.textContent = kayitIs.calisiyor(d) ? '● KAYIT ' + sure(d.sureMs) : '';
    recEl.className = 'p-rec' + (kayitIs.calisiyor(d) ? ' on' : '');
  }
  function kayitSatirlari() {
    const d = kayit && kayit.d;
    const sureAd = kayitIs.sureAdi(kayitSure);
    if (kayit && kayit.bekliyor) return { satirlar: [{ ad: 'Kayıt başlatılıyor…' }], not: 'Disk yazılabilir mi denetleniyor, yayına bağlanılıyor.', bilgi: true };
    if (kayitIs.calisiyor(d)) return { satirlar: [{ ad: 'Kaydı durdur', eyl: 'durdur' }], not: kayitIs.durumMetni(d, kayit.sureSn) };
    if (d && d.durum === 'bitti') return { satirlar: [{ ad: 'Kaydı oynat', eyl: 'oynat' }, { ad: 'Yeniden kaydet', sag: sureAd, eyl: 'basla' }], not: kayitIs.durumMetni(d, 0) };
    const alan = kayitDiskler ? kayitIs.alanMetni(kayitDiskler) : kayitDiskHata ? 'Disk bilgisi alınamadı: ' + kayitDiskHata : '';
    const genel = 'Yayın MPEG-TS olarak yazılır. ◀▶ süreyi değiştirir. Hesabınız tek bağlantıya izin veriyorsa yayın kesilebilir.';
    const ilk = d ? kayitIs.durumMetni(d, 0) : kayit && kayit.hata ? 'Başlatılamadı: ' + kayit.hata : (alan ? alan + ' — ' : '') + genel;
    return { satirlar: [{ ad: d || (kayit && kayit.hata) ? 'Yeniden dene' : 'Kaydı başlat', sag: sureAd, eyl: 'basla' }], not: ilk };
  }
  function kayitPanelYenile() {
    if (!kayitPanel || secim !== kayitPanel) return;
    const k = kayitSatirlari();
    kayitPanel.satirlar = k.satirlar;
    kayitPanel.not = k.not;
    kayitPanel.bilgi = !!k.bilgi;
    kayitPanel.idx = Math.min(kayitPanel.idx, k.satirlar.length - 1);
    secimCiz();
  }
  let kayitPanel = null;
  async function kayitYokla() {
    if (!kayit || !kayit.id || kapali) return;
    try {
      const d = await kayitIs.api.durum(kayit.id);
      if (kapali || !kayit) return;
      kayitHata = 0;
      const once = kayitIs.bitti(kayit.d);
      kayit.d = d;
      kayitGoster();
      kayitPanelYenile();
      if (kayitIs.bitti(d)) {
        clearInterval(kayitT);
        if (!once) toast(d.durum === 'hata' ? 'Kayıt başarısız: ' + d.mesaj : 'Kayıt bitti · ' + kayitIs.boyutYaz(d.bayt), 5000);
      }
    } catch (e) {
      if (++kayitHata >= 8 && kayit) {
        clearInterval(kayitT);
        kayit.d = { durum: 'hata', mesaj: 'Servise ulaşılamıyor', bayt: 0, sureMs: 0, dosya: '', disk: '' };
        kayitGoster();
        kayitPanelYenile();
      }
    }
  }
  async function kayitBasla() {
    const p = provider();
    const url = p ? p.urlFor(it, 'ts') : ''; // kayıt her zaman TS (HLS listesi kaydedilemez)
    if (!url) return toast('Kayıt için yayın adresi yok');
    kayit = { id: '', d: null, sureSn: kayitSure, ad: it.name, hata: '', bekliyor: true };
    const k = kayit;
    kayitPanelYenile();
    try {
      const r = await kayitIs.api.baslat(url, it.name, k.sureSn);
      if (kayit !== k || kapali) return;
      k.bekliyor = false;
      k.id = r.id;
      k.d = r;
      kayitHata = 0;
      clearInterval(kayitT);
      kayitT = setInterval(kayitYokla, 1000);
      kayitGoster();
      kayitPanelYenile();
      toast('Kayıt başladı · ' + (r.disk || ''), 4000);
    } catch (e) {
      if (kayit !== k || kapali) return;
      k.bekliyor = false;
      k.hata = (e && e.message) || 'Servis hatası';
      K.uyar('Kayıt başlatılamadı: ' + k.hata);
      kayitPanelYenile();
    }
  }
  async function kayitOynat() {
    const d = kayit && kayit.d;
    if (!d || d.durum !== 'bitti' || !d.dosya) return;
    try {
      const b = await kayitIs.api.medyaBaslat();
      if (kapali) return;
      secimKapat();
      push(playerScreen({ list: [kayitIs.kayitOgesi(d, kayit.ad || '', b)], index: 0 })); // bu ekran gizlenince yayını durdurur, geri dönünce yeniden başlatır
    } catch (e) {
      toast('Kayıt açılamadı: ' + ((e && e.message) || 'servis hatası'), 5000);
    }
  }
  async function kayitDurdur() {
    if (!kayit || !kayit.id) return;
    try {
      kayit.d = await kayitIs.api.durdur(kayit.id);
    } catch (e) {
      toast('Kayıt durdurulamadı: ' + ((e && e.message) || 'servis hatası'), 4000);
    }
    kayitGoster();
    kayitPanelYenile();
  }
  function kayitAc() {
    if (!canli()) return;
    if (!kayitIs.api.hazir()) return bosPanel('Kayıt', 'Bu ortamda kayıt yok', 'Kayıt yalnızca TV üzerinde, uygulamanın TV servisiyle çalışır.');
    const k = kayitSatirlari();
    const s = {
      baslik: 'Kayıt (deneme)',
      satirlar: k.satirlar,
      not: k.not,
      bilgi: !!k.bilgi,
      idx: 0,
      sure: 120000,
      kapan() {
        if (kayitPanel === s) kayitPanel = null;
      },
      yan(d) {
        const x = this.satirlar[this.idx];
        if (!x || !x.sag) return;
        kayitSure = kayitIs.sonrakiSure(kayitSure, d);
        kayitPanelYenile();
      },
      calis(i) {
        const x = this.satirlar[i];
        if (!x) return;
        if (x.eyl === 'basla') kayitBasla();
        else if (x.eyl === 'durdur') kayitDurdur();
        else if (x.eyl === 'oynat') kayitOynat();
      },
    };
    kayitPanel = s;
    secimAc(s);
    if (kayit && kayit.id && kayitIs.calisiyor(kayit.d)) kayitYokla(); // panel açılırken en güncel durum
    kayitIs.api
      .alan()
      .then((r) => {
        if (kapali) return;
        kayitDiskler = (r && r.diskler) || [];
        kayitDiskHata = '';
        kayitPanelYenile();
      })
      .catch((e) => {
        if (kapali) return;
        kayitDiskHata = (e && e.message) || 'servis hatası';
        kayitPanelYenile();
      });
  }

  function ekranAc() {
    const yap = () => ORAN.map((x) => ({ ad: x[1], on: x[0] === oranBul()[0] }));
    secimAc({
      baslik: canli() ? 'Ekran boyutu · kanallar' : 'Ekran boyutu',
      satirlar: yap(),
      idx: ORAN.map((x) => x[0]).indexOf(oranBul()[0]),
      calis(i) {
        ctx.store.setSetting(oranAyar()[0], ORAN[i][0]);
        oranUygula();
        secimKapat();
      },
    });
  }

  // Ses gecikmesi: HTML5 video'da böyle bir ayar yok; ses Web Audio gecikme düğümünden geçirilir (yalnız sesi geciktirir).
  // Kurulum kullanıcı ilk kez gecikme verdiğinde yapılır; TV desteklemezse özgün ses bozulmaz ya da çıkışta kalınca uyarı verilir.
  function gecikmeUygula() {
    if (!sesGrafigi) {
      if (gecikmeMs === 0) return true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) throw new Error('Web Audio yok');
        const ac = new AC();
        const kaynak = ac.createMediaElementSource(v);
        const d = ac.createDelay ? ac.createDelay(3) : ac.createDelayNode(3);
        kaynak.connect(d);
        d.connect(ac.destination);
        sesGrafigi = { ac, kaynak, d };
      } catch (e) {
        K.uyar('Ses gecikmesi kurulamadı: ' + (e && e.message));
        gecikmeMs = 0;
        toast('Bu TV ses gecikmesini desteklemiyor');
        return false;
      }
    }
    sesGrafigi.d.delayTime.value = gecikmeMs / 1000;
    return true;
  }
  // Ses gecikmesi adımı: ◀▶ tek basışta 1 ms; art arda basılı tutulunca hızlanır (1 → 5 → 25 → 50 ms), 3000 ms'e hızla varılabilsin
  let senkronSon = 0;
  let senkronSeri = 0;
  function senkronAc() {
    const yap = () => [{ ad: 'Sesi geciktir', sag: gecikmeMs + ' ms' }, { ad: 'Sıfırla' }];
    const s = {
      baslik: 'Ses senkronu',
      satirlar: yap(),
      idx: 0,
      not: '◀▶ ile 1 ms adımla ayarlayın; basılı tutunca hızlanır. Ses görüntüden önce geliyorsa gecikme ekleyin. Ses görüntüden geç kalıyorsa bu yöntem sesi öne alamaz; TV’nin kendi ses ayarlarındaki senkron seçeneğini deneyin. Deneysel: ayar sonrası ses kesilirse Geri ile çıkıp yayını yeniden açın.',
      ayarla(ms) {
        gecikmeMs = Math.max(0, Math.min(3000, ms));
        if (!gecikmeUygula()) gecikmeMs = 0;
        this.satirlar = yap();
        secimCiz();
      },
      yan(d) {
        const n = Date.now();
        senkronSeri = n - senkronSon < 260 ? senkronSeri + 1 : 0;
        senkronSon = n;
        this.ayarla(gecikmeMs + d * (senkronSeri < 6 ? 1 : senkronSeri < 14 ? 5 : senkronSeri < 30 ? 25 : 50));
      },
      calis(i) {
        if (i === 1) this.ayarla(0);
        else secimKapat();
      },
    };
    secimAc(s);
  }

  function bilgiAc() {
    if (secim && secim.baslik === 'Bilgi') return secimKapat();
    const r = [{ ad: 'Ad', sag: it.name }];
    if (v.videoWidth) r.push({ ad: 'Çözünürlük', sag: v.videoWidth + '×' + v.videoHeight });
    if (!canli() && isFinite(v.duration) && v.duration > 0) r.push({ ad: 'Süre', sag: sure(v.duration * 1000) });
    try {
      const b = v.buffered;
      if (b && b.length) r.push({ ad: 'Önde tampon', sag: Math.max(0, Math.round(b.end(b.length - 1) - (v.currentTime || 0))) + ' sn' });
    } catch (e) {
      /* tampon bilgisi yok */
    }
    if (canli()) r.push({ ad: 'Atlama (geri / ileri)', sag: atlama.geri + ' / ' + atlama.ileri + (atlama.son ? ' · son ' + atlama.son : '') });
    const bicim = (/\.(m3u8|ts|mp4|mkv|avi|mov|webm)(?:[?#]|$)/i.exec(kaynakUrl) || [])[1];
    r.push({ ad: 'Kaynak', sag: hostOf(kaynakUrl) + (bicim ? ' · ' + bicim.toLowerCase() : '') });
    r.push({ ad: 'Ses / Altyazı yolu', sag: (v.audioTracks ? v.audioTracks.length : 0) + ' / ' + (v.textTracks ? v.textTracks.length : 0) });
    r.push({ ad: 'Ekran', sag: oranBul()[1] });
    if (gecikmeMs) r.push({ ad: 'Ses gecikmesi', sag: gecikmeMs + ' ms' });
    if (canli() && simdiProg) r.push({ ad: 'Program', sag: simdiProg.t });
    if (canli() && provider() && provider().type === 'xtream') r.push({ ad: 'Sağlayıcı arşivi', sag: it.archive ? 'Var · ' + (it.archiveDays || 1) + ' gün' : 'Yok' }); // geri sarma için
    secimAc({ baslik: 'Bilgi', satirlar: r, idx: 0, bilgi: true, calis: secimKapat });
  }

  // Renkli tuşlara atanabilen eylemler (Ayarlar › Kumanda tuşları)
  function oyunEylem(e) {
    if (e === 'fav') {
      if (!sid || (it.kind !== 'live' && it.kind !== 'movie')) return toast('Bu öğe favoriye eklenemez');
      const f = ctx.store.toggleFav(sid, it);
      toast(f ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
    } else if (e === 'aspect') {
      const i = ORAN.map((x) => x[0]).indexOf(oranBul()[0]);
      const y = ORAN[(i + 1) % ORAN.length];
      ctx.store.setSetting(oranAyar()[0], y[0]);
      oranUygula();
      toast('Görüntü oranı: ' + y[1]);
    } else if (e === 'fmt') {
      if (!canli() || !provider() || provider().type !== 'xtream') return toast('Biçim yalnız Xtream canlı yayında değişir');
      ctx.store.setSetting('liveFmt', fmt() === 'ts' ? 'm3u8' : 'ts');
      const km = Object.assign({}, kanalFmtMap()); // elle seçilen biçim, kurtarmanın bu kanal için hatırladığının önüne geçer
      delete km[it.id];
      ctx.store.setSetting('kanalFmt', km);
      toast('Canlı yayın biçimi: ' + (fmt() === 'ts' ? 'MPEG-TS' : 'HLS'));
      baslat();
    } else if (e === 'sleep') {
      uykuDk = UYKU[(UYKU.indexOf(uykuDk) + 1) % UYKU.length];
      clearTimeout(uykuT);
      clearTimeout(uykuUyariT);
      if (uykuDk) {
        uykuUyariT = setTimeout(() => toast('Uyku zamanlayıcısı: 30 sn sonra kapanacak', 5000), Math.max(0, uykuDk * 60000 - 30000));
        uykuT = setTimeout(() => {
          if (kapali) return;
          kaydet();
          pop();
          toast('Uyku zamanlayıcısı: oynatma kapandı');
        }, uykuDk * 60000);
        toast('Uyku zamanlayıcısı: ' + uykuDk + ' dakika');
      } else toast('Uyku zamanlayıcısı kapalı');
    } else if (e === 'last') {
      if (!canli() || onceki < 0 || onceki >= list.length || list.length < 2) return toast('Önceki kanal yok');
      const t = idx;
      idx = onceki;
      onceki = t;
      baslat();
    } else if (e === 'list') {
      listeAc();
      return;
    } else if (e === 'audio') {
      return sesAc();
    } else if (e === 'sub') {
      return altyaziAc();
    } else if (e === 'sync') {
      return senkronAc();
    } else if (e === 'info') {
      return bilgiAc();
    }
    goster();
  }

  return {
    el: kok,
    name: 'player',
    onShow() {
      baslat();
    },
    onHide() {
      durdurKaynak(); // üstüne başka ekran (ör. kayıt oynatma) açılınca yayın arkada çalmasın
      if (medyaDur) medyaDur();
      medyaDur = null;
    },
    onKey(a) {
      // Odak Geri düğmesinde / düğme çubuğunda / kanal listesinde iken yön tuşları oradadır
      if (odak === 'sec') {
        const sc = secim;
        if (sc) secimZamanla();
        if (!sc || a === 'back' || a === 'stop' || a === 'info' || (a === 'left' && !sc.yan)) {
          if (sc) secimKapat();
          else odakAyarla('alt');
          return true;
        }
        if (a === 'up' || a === 'down' || a === 'chup' || a === 'chdown') {
          if (!sc.bilgi) {
            sc.idx = Math.max(0, Math.min(sc.satirlar.length - 1, sc.idx + (a === 'down' || a === 'chdown' ? 1 : -1)));
            secimCiz();
          }
          return true;
        }
        if ((a === 'left' || a === 'right') && sc.yan) sc.yan(a === 'right' ? 1 : -1);
        else if (a === 'ok') sc.calis(sc.idx);
        return true;
      }
      if (odak === 'liste') {
        if (a === 'back' || a === 'left') {
          odakAyarla('alt');
          return true;
        }
        if (a === 'up' || a === 'down' || a === 'ok' || a === 'chup' || a === 'chdown') return kanalListe.key(a);
        return true;
      }
      if (odak === 'ust') {
        if (a === 'ok') {
          kaydet();
          pop();
          return true;
        }
        if (a === 'down') {
          odakAyarla('alt');
          return true;
        }
        if (a === 'up' || a === 'left' || a === 'right') return true;
        if (a !== 'back') odakAyarla('video');
      } else if (odak === 'diger') {
        const dg = bolum().diger;
        if (a === 'up' || a === 'down') {
          digerIdx = Math.max(0, Math.min(dg.length - 1, digerIdx + (a === 'down' ? 1 : -1)));
          digerCiz(dg);
          return true;
        }
        if (a === 'ok') {
          if (dg[digerIdx]) dugmeCalistir(dg[digerIdx][0]);
          return true;
        }
        if (a === 'left' || a === 'right') return true; // tek sütun: yana gidilmez, pencere açık kalır
        digerKapat(); // Geri pencereyi kapatır, odak Diğer düğmesine döner
        if (a === 'back' || a === 'stop') return true;
        // Kanal +/-, rakam, renkli tuşlar: pencere kapanır ve tuş her zamanki işini yapar (aşağıda)
      } else if (odak === 'alt') {
        const d = bolum().cubuk;
        if (a === 'left' || a === 'right') {
          altIdx = Math.max(0, Math.min(d.length - 1, altIdx + (a === 'right' ? 1 : -1)));
          barCiz();
          goster(ODAK_MS);
          return true;
        }
        if (a === 'ok') {
          dugmeCalistir(d[altIdx][0]);
          return true;
        }
        if (a === 'up') {
          odakAyarla('ust');
          return true;
        }
        if (a === 'down') {
          odakAyarla('video');
          return true;
        }
        if (a !== 'back' && a !== 'stop') odakAyarla('video');
      }
      const n = rakam(a);
      if (n >= 0 && canli()) {
        numBuf = (numBuf + n).slice(0, 4);
        numEl.textContent = numBuf;
        numEl.className = 'p-num on';
        clearTimeout(numT);
        numT = setTimeout(numaraGit, 1600);
        return true;
      }
      if (a === 'back' || a === 'stop') {
        kaydet();
        pop();
        return true;
      }
      if (hata && a === 'ok') {
        baslat();
        return true;
      }
      if (a === 'ok' || a === 'play' || a === 'pause') {
        if (canli()) {
          if (a === 'ok') goster();
          else if (a === 'pause') v.pause();
          else v.play();
          return true;
        }
        if (a === 'pause' || (a === 'ok' && !v.paused)) v.pause();
        else v.play();
        goster();
        return true;
      }
      if (a === 'info') {
        bilgiAc();
        return true;
      }
      if (a === 'left' || a === 'rw') {
        if (!canli()) sar(-1);
        else if (arsivVar()) geriAdim(1, a === 'rw');
        else goster();
        return true;
      }
      if (a === 'right' || a === 'ff') {
        if (!canli()) sar(1);
        else if (arsivVar()) geriAdim(-1, a === 'ff');
        else goster();
        return true;
      }
      if (a === 'down' && !oklarKanal()) {
        odakAyarla('alt');
        return true;
      }
      if (a === 'up' && !oklarKanal()) {
        odakAyarla('ust');
        return true;
      }
      // Kumandada P+ sonraki, P− önceki kanaldır (kanal numarası P+ ile artar); bölümde de sonraki/önceki bölüm. Yön tuşları liste gibidir: ▼ sonraki, ▲ önceki.
      if (a === 'chup' || a === 'chdown') {
        if (canli() || it.kind === 'episode') kanal(a === 'chup' ? 1 : -1);
        else goster();
        return true;
      }
      if (a === 'down') {
        if (canli()) kanal(1);
        else goster();
        return true;
      }
      if (a === 'up') {
        if (canli()) kanal(-1);
        else goster();
        return true;
      }
      if (a === 'red' || a === 'green' || a === 'yellow' || a === 'blue') {
        const e = eylemi(ctx.store, 'oyn', a);
        if (!e) return false;
        oyunEylem(e);
        return true;
      }
      return false;
    },
    destroy() {
      kaydet();
      kapali = true;
      clearInterval(saveT);
      clearInterval(kayitT);
      clearTimeout(geriBeklT);
      if (medyaDur) medyaDur();
      clearTimeout(secimT);
      clearInterval(haricT);
      clearTimeout(dansT);
      clearTimeout(ovT);
      clearTimeout(beklT);
      clearTimeout(epgT);
      clearTimeout(numT);
      clearTimeout(uykuT);
      clearTimeout(uykuUyariT);
      durdurKaynak();
      if (sesGrafigi) {
        try {
          sesGrafigi.ac.close();
        } catch (e) {
          /* yoksay */
        }
      }
    },
  };
}
