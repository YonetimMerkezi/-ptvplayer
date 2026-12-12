// Gözatma: üstte üst menü (bölüm sekmeleri); Canlı TV ve Rehber'de solda kategoriler, ortada şimdi/sonra yazan kanal satırları,
// sağda kanalın günlük yayın akışı. Filmler/Diziler önce kategori kartlarıyla açılır; kategori seçilince vitrin: odaktaki yapımın
// bilgisi (afişi tüm arka plana yayılır) ve afiş ızgarası. Vitrinde Geri kategorilere, kategorilerde Geri üst menüye döner.
// Canlı TV, Filmler, Diziler: kategorilerin üstünde başlık çubuğu (kategori sırası, klasörler, Liste / Izgara görünümü), içeriğin
// üstünde açık kategorinin adı, Sıralama ve odaktaki öğeyi klasöre ekleme / çıkarma düğmesi. Liste görünümünde kategoriler solda sütundur; ızgarada önce kategori kartları açılır.
// Kategori ya da içeriğin en üstünde ▲ başlık çubuğuna, oradan ▲ üst menüye çıkar.
import { ctx, provider, open, ikon, degistir } from '../ctx.js';
import { ustMenu } from '../ustmenu.js';
import { VList } from '../vlist.js';
import { el, esc, px, saat, toast, enYakin } from '../ui.js';
import * as K from '../log.js';
import { createVitrin } from '../vitrin.js';
import { rafScreen } from './raflar.js';
import { heroName } from '../../../www/js/hero.js';
import { fragmanOynat } from '../fragman.js';
import { createMenu } from '../menu.js';
import * as D from '../duzen.js';
import { gunProgramlari, gunHtml } from '../gunepg.js';
import { resimOlu } from '../resim.js';

const TUR_AD = { live: 'Canlı', movie: 'Filmler', series: 'Diziler' };
const SUTUN = 5;
const ONYUKLE_ILERI = 2; // açılan kategorinin altındaki, arka planda önceden yüklenen kategori sayısı
const ONYUKLE_GERI = 1; // üstündeki
const ONYUKLE_ZINCIR = 1; // aynı anda çalışan önyükleme sayısı (afişlerle aynı bağlantıları paylaşır: tek istek)
const ONYUKLE_BEKLEME = 2500; // içerik ve afişler yerleşmeden komşu önyüklemesi başlamaz
const SUTUN_VITRIN = 8; // kategoriler gizli olduğundan afişler tüm genişliğe dizilir; altta ikinci satırın başı görünür kalır
const KAT_SUTUN = 4; // Filmler/Diziler'in kategori kartları
const EPG_PARALEL = 6; // kanal satırlarının program bilgisi aynı anda en çok bu kadar istekle alınır
const SEKME = { live: 'live', guide: 'guide', movie: 'movie', series: 'series', favs: 'favs' }; // üst menüde seçili sekme (Son izlenenler'de yok)
const SUTUN_VITRIN_LISTE = 6; // Filmler/Diziler liste görünümünde kategori sütunu solda: afiş ızgarası daha dar
// Kategorilerin görünümü (bölüm başına, tüm listelerde aynı): 'liste' solda sütun, 'izgara' önce tam ekran kategori kartları
export const GORUNUM_VARSAYILAN = { live: 'liste', movie: 'izgara', series: 'izgara' };
export const gorunumAnahtar = (kind) => 'gorunum:' + kind;
const KB_IDS = ['kat', 'klasor', 'liste', 'izgara']; // kategori başlık çubuğunun düğmeleri
const IB_IDS = ['sirala', 'klasore']; // içerik başlık çubuğunun düğmeleri
// Başlık çubuğunda simge düğmesi (adı odakta altında çıkar); sec: seçili görünüm (vurgu renginde)
const hbHtml = (id, ic, ad, sec) => '<div class="hb' + (sec ? ' sec' : '') + '" data-hb="' + id + '">' + ic + '<span class="hb-e"><i>' + ad + '</i></span></div>';

// Daha önce yüklenemeyen ya da sunucusu ölü logo için <img> konmaz: kaydırdıkça aynı adrese yeniden bağlanılmaz
const logoHtml = (u) => (u && !resimOlu(u) ? '<img src="' + esc(u) + '" alt="">' : '');
const yildiz = (sid, it) => (ctx.store.isFav(sid, it.id) ? '<i class="star">' + ikon.yildiz + '</i>' : '');

// ilkOdak: 'kb' verilirse kategori başlık çubuğunda (görünüm düğmesinde) açılır: görünüm değişince ekran yeniden kurulurken
// Kategoride odak bu kadar durunca içerik yüklenir (ms): bellekte hazırsa kısa, ağdan gelecekse biraz uzun
const KAT_BEKLE_HAZIR = 250;
const KAT_BEKLE_AG = 450;

export function browseScreen({ kind, ilkOdak }) {
  const src = ctx.store.active();
  const sid = src ? src.id : '';
  const gercekTur = kind === 'favs' || kind === 'recents' ? '' : kind === 'guide' ? 'live' : kind;
  const canliTur = kind === 'live' || kind === 'guide'; // sağda şimdi/sonra paneli olan, satırlarında program yazan türler
  const solVar = kind !== 'recents';
  const vitrinli = kind === 'movie' || kind === 'series';
  // Düzen (kategori sırası, liste sıralaması, klasörler) ve başlık çubukları: yalnız canlı/film/dizi gözatmasında
  const duzenli = kind === 'live' || kind === 'movie' || kind === 'series';
  // Izgara görünümü: önce kategori kartları, seçilince içerik (vitrin ya da kanal listesi); liste görünümünde kategoriler hep solda
  const acilir = duzenli && ctx.store.setting(gorunumAnahtar(kind), GORUNUM_VARSAYILAN[kind]) === 'izgara';
  // Filmler ve Diziler'in ızgara görünümü raflı vitrindir (üstte tanıtım, altında yatay kategori rafları)
  if (acilir && vitrinli) return rafScreen({ kind });
  const kok = el('div', 'screen browse k-' + kind + (acilir ? ' gz' : ''));
  const kbHtml = duzenli ? '<div class="kb"><span class="kb-t">Kategoriler</span>' + hbHtml('kat', ikon.sira, 'Kategori sırası') + hbHtml('klasor', ikon.klasor, 'Klasörler') + hbHtml('liste', ikon.liste, 'Liste görünümü', !acilir) + hbHtml('izgara', ikon.izgara, 'Izgara görünümü', acilir) + '</div>' : '';
  const ibHtml = duzenli ? '<div class="ib"><span class="ib-t"></span><div class="hb hp" data-hb="sirala">' + ikon.sira + '<b></b></div>' + hbHtml('klasore', ikon.klasorEkle, 'Klasöre ekle / çıkar') + '</div>' : '';
  kok.innerHTML =
    (vitrinli ? '<div class="v-zm"></div>' : '') +
    ustMenu(SEKME[kind] || null) +
    '<div class="br">' +
    (solVar ? '<div class="kc">' + kbHtml + '<div class="cats"></div></div>' : '') +
    (vitrinli ? '<div class="rt">' + ibHtml + '<div class="vit"></div><div class="content"></div></div>' : '<div class="isut">' + ibHtml + '<div class="content' + (solVar ? '' : ' wide') + '"></div></div>') +
    (canliTur ? '<div class="info"></div>' : '') +
    '</div>' +
    '<div class="hint" id="hint"></div>';

  let catsEl = kok.querySelector('.cats');
  const kcEl = solVar ? kok.querySelector('.kc') : null;
  const kbEl = duzenli ? kok.querySelector('.kb') : null;
  const ibEl = duzenli ? kok.querySelector('.ib') : null;
  const katBasEl = ibEl ? ibEl.querySelector('.ib-t') : null; // içeriğin üstünde açık kategorinin adı
  const katAnahtar = 'kat:' + kind + ':' + sid; // Filmler/Diziler'de son açılan kategori hatırlanır
  const duzAnahtar = 'duzen:' + sid + ':' + kind;
  let duzen = D.duzenOku(duzenli ? ctx.store.setting(duzAnahtar, null) : null);
  const duzenYaz = (d) => {
    duzen = d;
    ctx.store.setSetting(duzAnahtar, d);
  };
  const duzenle = (l) => (duzenli ? D.kategorileriDuzenle(l, duzen) : l); // sağlayıcı kategorileri → klasörler + kayıtlı sıra
  const sirala = (l) => (duzenli ? D.listeSirala(l, duzen) : l);
  let hamKats = []; // sağlayıcının kategorileri (düzenlenmemiş)
  let bekleyenYenile = false; // ad girişi ekranından dönünce kategori listesi yenilenir
  // Bölümün adı üst menüdeki sekmede; varsayılan dışındaki liste sıralaması ipucu satırının başında yazar
  const baslikYaz = () => ipucu();
  let contEl = kok.querySelector('.content');
  const infoEl = kok.querySelector('.info');
  const hint = kok.querySelector('#hint');
  const vitrin = vitrinli ? createVitrin(kok.querySelector('.vit'), { zemin: kok.querySelector('.v-zm'), saglayici: provider }) : null;
  if (canliTur && infoEl) {
    // Magic Remote tekerleği: yayın akışı panelini kaydırır
    infoEl.addEventListener('wheel', (e) => {
      const govde = infoEl.querySelector('.g-body');
      if (!govde) return;
      govde.scrollTop += (e.deltaY > 0 ? 1 : -1) * Math.round(px() * 7);
      e.preventDefault();
    });
  }
  const menu = createMenu(kok);
  // Magic Remote: başlık çubuğu düğmesine tıklamak OK gibi çalışır
  kok.addEventListener('click', (e) => {
    const d = enYakin(e.target, '[data-hb]', kok);
    if (d) basliktaSec(d.getAttribute('data-hb'));
  });
  let bolge = solVar ? 'cats' : 'list'; // kategoriler (kart ya da sütun) ile başlar; 'kb' / 'ib': başlık çubukları
  const hbi = { kb: 0, ib: 0 }; // başlık çubuklarında odaktaki düğme
  if (ilkOdak === 'kb' && kbEl) {
    bolge = 'kb';
    hbi.kb = KB_IDS.indexOf(acilir ? 'izgara' : 'liste');
  }
  let tasinan = null; // elle taşınan kategorinin kimliği (taşıma kipinde ▲▼ / ◀▶ onu taşır)
  let ustte = false; // kumanda odağı üst menüde: içerikte hiçbir satır vurgulanmaz
  let cats = null; // VList
  let list = null; // VList
  let yuklendi = false;
  let secilenKat = null;
  let yukSayac = 0;
  let katT = 0;
  let onNo = 0; // komşu kategorilerin arka plan ön yüklemesi (gezinirken durur)
  let sessiz = false; // geri dönüşte kategori listesi yenilenirken odak olayı içeriği yeniden yüklemesin (liste başa atlıyordu)
  let epgT = 0;
  let epgNo = 0;
  let kapali = false;
  // Rehber: satırlarda görünen kanalların programları (kanal kimliği → liste); en çok 3 istek aynı anda
  const epgMap = {};
  const epgIstendi = {};
  let epgKuyruk = [];
  let epgCalisan = 0;

  const ipucu = () => {
    if (!hint) return;
    if (bolge === 'info') {
      hint.innerHTML = '▲▼ yayın akışını kaydır · ◀ / Geri: kanal listesi';
      return;
    }
    if (tasinan != null) {
      hint.innerHTML = (acilir ? '▲▼◀▶' : '▲▼') + ' kategoriyi taşı · OK / Geri: bitti';
      return;
    }
    if (bolge === 'kb' || bolge === 'ib') {
      hint.innerHTML = '◀▶ seç · OK: ' + (bolge === 'kb' ? 'uygula · ▼ kategoriler' : 'sıralamayı seç · ▼ içerik') + ' · ▲ üst menü';
      return;
    }
    let h;
    if (kind === 'recents') h = 'Son izlenenler · OK: devam et · Sarı: geçmişi temizle';
    else if (kind === 'favs') h = 'OK: aç · ◀ türler · Sarı: favoriden çıkar · Mavi: ara';
    else if (acilir && bolge === 'cats') h = 'OK: kategoriyi aç · Yeşil: düzenle';
    else if (bolge === 'cats') h = '▲▼ kategori · ▶ ' + (vitrinli ? 'afişler' : 'kanallar') + ' · Mavi: ara' + (duzenli ? ' · Yeşil: düzenle' : '');
    else if (vitrinli) h = 'OK: aç · ' + (acilir ? 'Geri: kategoriler' : '◀ kategoriler') + ' · Kırmızı: fragman · Sarı: favori · Mavi: ara · Yeşil: düzenle';
    else h = 'OK: izle · ' + (acilir ? 'Geri: kategoriler' : '◀ kategoriler') + ' · ▶ yayın akışı · Sarı: favori · Mavi: ara' + (duzenli ? ' · Yeşil: düzenle' : '');
    hint.innerHTML = h + (acilir && bolge === 'list' ? '' : ' · Geri: üst menü');
  };

  // --- sol: kategoriler
  // Taşınan kategorinin başında ↕ işareti
  const tasimaIsareti = (c) => (tasinan != null && String(c.id) === tasinan ? '<i class="mvi">' + ikon.sira + '</i>' : '');
  const katRender = (c) => '<span class="cn">' + tasimaIsareti(c) + (c.klasor ? '<i class="kf">' + ikon.klasor + '</i>' : '') + esc(c.name) + '</span>' + (c.count != null ? '<span class="cc">' + c.count + '</span>' : '');
  // Izgara görünümü: kategori kartı (yarı saydam, adı ortada)
  const katKartRender = (c) => '<div class="kk' + (tasimaIsareti(c) ? ' mv' : '') + '"><span class="cn">' + tasimaIsareti(c) + (c.klasor ? '<i class="kf">' + ikon.klasor + '</i>' : '') + esc(c.name) + '</span>' + (c.count != null ? '<span class="cc">' + c.count + '</span>' : '') + '</div>';
  const katKur = (liste) => {
    cats = new VList(catsEl, {
      cols: acilir ? KAT_SUTUN : 1,
      rowH: Math.round(px() * (acilir ? 8 : 3.1)),
      render: acilir ? katKartRender : katRender,
      empty: 'Kategori yok',
      onFocus: (c) => {
        if (sessiz) return;
        clearTimeout(katT);
        if (acilir) return; // Filmler/Diziler: kartlarda gezerken içerik yüklenmez; OK ile seçilen kategori açılır
        // Kategoriler arasında gezerken sağdaki içerik her adımda yeniden çizilmez (eski TV'de takılmanın asıl sebebi buydu):
        // yalnız başlık değişir, arka plandaki ön yükleme durur; içerik, odak kategoride kısa süre durunca yüklenir.
        // Bellekte hazır kategori daha kısa bekler; ağdan gelecek olan, basılı tutarken istek yağmasın diye biraz daha bekler.
        onNo++;
        if (katBasEl) katBasEl.textContent = c.name || '';
        const hazir = c.klasor || (provider() && provider().hazir && provider().hazir(gercekTur, c.id));
        if (!secilenKat || c.klasor) return katYukle(c); // ekran açılırken ilk kategori ve (küçük, ağsız) klasörler beklemeden açılır
        katT = setTimeout(() => katYukle(c), hazir ? KAT_BEKLE_HAZIR : KAT_BEKLE_AG);
      },
      onActivate: () => kategoriAc(),
    });
    cats.setItems(liste);
    aktifYaz();
    panelYaz();
  };

  // Seçili kategoriyi açar (OK ya da tıklama): Filmler/Diziler'de vitrin gösterilir, kategori kartları kalkar
  function kategoriAc() {
    const c = cats && cats.cur;
    if (c && (!secilenKat || String(secilenKat.id) !== String(c.id) || (list && list.retry))) katYukle(c);
    odak('list');
  }
  // Panel açılırken imleç içerikte gösterilen kategoride durur (gezinip vazgeçilen satırda kalmaz)
  function katImleciSenkronla() {
    if (!acilir || !cats || !secilenKat) return;
    const i = cats.items.findIndex((x) => String(x.id) === String(secilenKat.id));
    if (i < 0 || i === cats.index) return;
    sessiz = true;
    try {
      cats.setIndex(i);
    } finally {
      sessiz = false;
    }
  }

  // --- sağ: içerik
  // Rehber satırının program metni ve ilerleme yüzdesi
  const programSatiri = (it) => {
    if (!provider() || !provider().hasEpg) return { h: '<span class="dim">Bu kaynakta program rehberi yok</span>', y: -1 };
    const l = epgMap[it.id];
    if (!l) return { h: '<span class="dim">…</span>', y: -1 };
    const t = Date.now();
    const simdi = l.filter((e) => e.s <= t && t < e.e)[0];
    const sonra = l.filter((e) => e.s >= t)[0];
    if (!simdi && !sonra) return { h: '<span class="dim">Program bilgisi yok</span>', y: -1 };
    let h = '';
    let y = -1;
    if (simdi) {
      y = Math.max(0, Math.min(100, Math.round(((t - simdi.s) / (simdi.e - simdi.s)) * 100)));
      h += '<b>' + saat(simdi.s) + '</b>' + esc(simdi.t);
    }
    if (sonra) h += '<span class="sn">' + saat(sonra.s) + ' ' + esc(sonra.t) + '</span>';
    return { h, y };
  };
  const rehberRender = (it) => {
    const p = programSatiri(it);
    return (
      '<span class="num">' + (it.num || '') + '</span><span class="logo">' + logoHtml(it.logo) + '</span><span class="g2"><span class="g-n">' + esc(it.name) + '</span><span class="g-p">' + p.h + '</span>' +
      (p.y >= 0 ? '<span class="g-b"><i style="width:' + p.y + '%"></i></span>' : '') +
      '</span>' + yildiz(sid, it)
    );
  };
  const satirRender = (it) => {
    if (canliTur) return rehberRender(it); // Canlı TV ve Rehber: kanal satırında şimdiki program, sonraki ve ilerleme
    if (it.kind === 'live') {
      return '<span class="num">' + (it.num || '') + '</span><span class="logo">' + logoHtml(it.logo) + '</span><span class="nm">' + esc(it.name) + '</span>' + yildiz(sid, it);
    }
    return '<span class="nm">' + esc(it.name) + '</span>' + yildiz(sid, it);
  };
  const hucreRender = (it) => '<div class="poster">' + logoHtml(it.logo) + '<b>' + esc(it.name.charAt(0)) + '</b></div><div class="ct">' + esc(heroName(it.name, it.year).title) + '</div>' + yildiz(sid, it);
  const sonRender = (r) => {
    const it = r.item;
    const yuzde = r.dur > 0 ? Math.min(100, Math.round((r.pos / r.dur) * 100)) : 0;
    return '<span class="logo">' + logoHtml(it.logo) + '</span><span class="nm">' + esc(it.name) + '</span><span class="rk">' + (TUR_AD[it.kind === 'episode' ? 'series' : it.kind] || '') + (yuzde ? ' · %' + yuzde : '') + '</span>';
  };

  const listeKur = (izgara) => {
    // VList kendi dinleyicilerini kapsayıcıya kurar: türü değişince kapsayıcıyı yenisiyle değiştir
    const yeni = el('div', 'content' + (solVar ? '' : ' wide') + (izgara ? ' grid' : ''));
    contEl.parentNode.replaceChild(yeni, contEl);
    contEl = yeni;
    const sutun = vitrinli ? (acilir ? SUTUN_VITRIN : SUTUN_VITRIN_LISTE) : SUTUN;
    const rowH = izgara ? Math.round((contEl.clientWidth / sutun) * 1.5 + px() * 3.2) : Math.round(px() * (kind === 'guide' ? 6.2 : kind === 'live' ? 5.6 : 4.2));
    list = new VList(contEl, {
      cols: izgara ? sutun : 1,
      rowH,
      render: kind === 'recents' ? sonRender : izgara ? hucreRender : satirRender,
      empty: 'Burada gösterilecek bir şey yok',
      onFocus: (it) => {
        if (it && it.kind === 'live') {
          epgIste(it);
          rehberOnYukle();
        }
        if (vitrin && it && (it.kind === 'movie' || it.kind === 'series')) vitrin.odak(it);
      },
      onActivate: (it, i) => ac(it, i),
    });
    aktifYaz();
  };

  const ac = (it, i) => {
    const kayit = kind === 'recents' ? it : null;
    const o = kayit ? kayit.item : it;
    if (o.kind === 'live') {
      const tum = kind === 'recents' ? list.items.filter((x) => x.item.kind === 'live').map((x) => x.item) : list.items;
      const idx = tum.findIndex((x) => x.id === o.id);
      open('player', { list: tum, index: Math.max(0, idx) });
    } else if (o.kind === 'movie' || o.kind === 'series') {
      open('detail', { item: o });
    } else if (o.kind === 'episode') {
      open('player', { list: [o], index: 0 });
    }
  };

  // İki liste aynı mı: uzunluk ve ilk/son öğenin kimliği (tam karşılaştırma gereksiz)
  const ayniListe = (a, b) => !!a && !!b && a.length === b.length && (!a.length || (a[0].id === b[0].id && a[a.length - 1].id === b[b.length - 1].id));

  async function katYukle(c, koru) {
    if (!c) return;
    secilenKat = c;
    if (katBasEl) katBasEl.textContent = c.name || '';
    if (vitrinli && ctx.store.setting(katAnahtar, '') !== String(c.id)) ctx.store.setSetting(katAnahtar, String(c.id));
    const n = ++yukSayac;
    const izgara = (kind === 'favs' ? c.id : gercekTur) !== 'live';
    if (vitrin) vitrin.temizle();
    if (!list || (list.o.cols > 1) !== izgara) listeKur(izgara);
    list.retry = null;
    if (c.klasor) {
      // Kullanıcı klasörü: içindekiler kayıtlı özetlerden gelir (ağ gerekmez), liste sıralaması uygulanır
      const k = sirala(D.klasorOgeleri(duzen, c.fid));
      list.setItems(k, !!koru);
      if (!k.length) list.setMessage('Bu klasör boş — bir kategoride öğeyi seçip üstteki “Klasöre ekle / çıkar” düğmesine basın');
      return;
    }
    if (kind === 'favs') {
      list.setItems(ctx.store.favs(sid).filter((x) => x.kind === c.id), !!koru);
      return;
    }
    list.setMessage('Yükleniyor…');
    epgKuyruk = [];
    try {
      // Güncel liste hemen istenir; bu sırada önceki oturumdan kayıtlı liste varsa (kalıcı önbellek) o anında gösterilir, güncel gelince yerini alır.
      const tazeSoz = provider().items(gercekTur, c.id);
      let taze = false;
      let eskiGoruldu = false;
      if (provider().onbellekten) {
        provider()
          .onbellekten(gercekTur, c.id)
          .then((e) => {
            if (!e || !e.length || taze || n !== yukSayac) return;
            eskiGoruldu = true;
            list.setItems(sirala(e));
          })
          .catch(() => {});
      }
      const l = sirala(await tazeSoz);
      taze = true;
      if (n !== yukSayac) return;
      if (!(eskiGoruldu && ayniListe(list.items, l))) list.setItems(l, eskiGoruldu); // kayıtlı liste güncelle aynıysa yeniden çizilmez; farklıysa odak yeri korunur
      if (vitrin && !l.length) vitrin.temizle();
      komsuOnYukle(c);
    } catch (e) {
      if (n !== yukSayac) return;
      K.hata(e);
      list.setMessage('Yüklenemedi: ' + (e && e.message ? e.message : e) + ' — OK ile yeniden dene');
      list.retry = () => katYukle(c);
    }
  }

  // Açık kategorinin altındaki ve üstündeki komşular, ön planı bekletmeden sırayla arka planda önbelleğe alınır:
  // kategoriler arasında gezerken içerik hazır gelir. Aynı anda tek istek; kategori değişince zincir durur.
  function komsuOnYukle(c) {
    if (kind === 'favs' || kind === 'recents' || kind === 'guide' || !cats || !provider() || provider().type !== 'xtream' || c.klasor) return;
    const no = ++onNo;
    const i = cats.items.findIndex((x) => x.id === c.id);
    if (i < 0) return;
    // Önce aşağıdakiler (en çok gezilen yön), sonra yukarıdakiler; iki zincir birlikte çalışır, her biri bitince sıradakini alır
    const sira = [];
    for (let k = 1; k <= ONYUKLE_ILERI; k++) if (cats.items[i + k]) sira.push(cats.items[i + k]);
    for (let k = 1; k <= ONYUKLE_GERI; k++) if (cats.items[i - k]) sira.splice(k * 2 - 1, 0, cats.items[i - k]);
    const adim = () => {
      if (kapali || no !== onNo || !sira.length) return;
      const x = sira.shift();
      if (x.klasor || (provider().hazir && provider().hazir(gercekTur, x.id))) return adim();
      provider()
        .items(gercekTur, x.id, null)
        .then(
          () => setTimeout(adim, 100),
          () => {
            /* önyükleme başarısız: kategori seçilince normal yoldan yüklenir */
          },
        );
    };
    for (let z = 0; z < ONYUKLE_ZINCIR; z++) setTimeout(adim, ONYUKLE_BEKLEME + z * 60);
  }

  // --- canlı TV: şimdi / sonra
  // Canlı TV ve Rehber: görünen kanalların programlarını sırayla, en çok 3 istekle ister; gelen satır yeniden çizilir
  // Sıra: önce odaktaki kanal, sonra altındakiler (görünen satırlar), en son üstündekiler; aynı anda en çok EPG_PARALEL istek
  function rehberOnYukle() {
    if (!canliTur || !list || !provider() || !provider().hasEpg) return;
    const ust = Math.max(0, list.top - 1);
    const alt = Math.min(list.items.length - 1, list.top + list.visRows + 2);
    const sira = [];
    for (let i = list.index; i <= alt; i++) sira.push(i);
    for (let i = list.index - 1; i >= ust; i--) sira.push(i);
    epgKuyruk = [];
    for (let j = 0; j < sira.length; j++) {
      const it = list.items[sira[j]];
      if (it && it.kind === 'live' && !epgIstendi[it.id]) epgKuyruk.push(it);
    }
    epgIsle();
  }
  function epgIsle() {
    while (epgCalisan < EPG_PARALEL && epgKuyruk.length) {
      const it = epgKuyruk.shift();
      if (epgIstendi[it.id]) continue;
      epgIstendi[it.id] = 1;
      epgCalisan++;
      provider()
        .shortEpg(it, 4)
        .then(
          (l) => {
            epgMap[it.id] = l;
          },
          () => {
            epgMap[it.id] = [];
            setTimeout(() => {
              delete epgIstendi[it.id]; // başarısız olanlar yarım dakika sonra yeniden denenebilir
              delete epgMap[it.id];
            }, 30000);
          },
        )
        .then(() => {
          epgCalisan--;
          if (!kapali && list) {
            const i = list.items.indexOf(it);
            if (i >= 0) list.redraw(i);
          }
          epgIsle();
        });
    }
  }

  // Rehber paneli: kanalın bugünkü tüm yayın akışı (00:00–24:00); şimdiki program görünür alanda başlar, ▶ ile panele geçilip kaydırılır
  function gunKaydir() {
    const govde = infoEl && infoEl.querySelector('.g-body');
    const simdi = infoEl && infoEl.querySelector('#g-simdi');
    if (govde && simdi) govde.scrollTop = Math.max(0, simdi.offsetTop - Math.round(govde.clientHeight * 0.22));
  }

  // Günlük akış panelini çizer. eksik: elde yalnız satırın kısa listesi var (şimdiki ve sonraki birkaç program), gün tablosu yolda
  function gunPaneliCiz(it, l, eksik) {
    const t = Date.now();
    const gun = gunProgramlari(l, t);
    let g = '<div class="i-t">' + esc(it.name) + '</div>';
    if (!gun.length) g += eksik ? '<div class="i-n dim">Yayın akışı yükleniyor…</div>' : '<div class="i-n dim">Program bilgisi yok</div>';
    else g += '<div class="g-tr">Bugünün yayın akışı' + (eksik ? ' · yükleniyor…' : '') + '</div><div class="g-body">' + gunHtml(gun, t) + '</div>';
    infoEl.innerHTML = g;
    gunKaydir();
    return gun.length;
  }
  function epgIste(it) {
    if (!infoEl) return;
    clearTimeout(epgT);
    const n = ++epgNo;
    const p0 = provider();
    const rehber = canliTur; // Canlı TV ve Rehber: kanalın bugünkü yayın akışının tamamı
    // Bekletmeden: gün tablosu bellekteyse hemen o, değilse satırın kısa listesi (varsa) çizilir; gün tablosu gelince tamamlanır
    const hazir = rehber && p0 && p0.gunEpgHazir ? p0.gunEpgHazir(it) : null;
    if (hazir) {
      gunPaneliCiz(it, hazir, false);
      return;
    }
    if (rehber && epgMap[it.id] && epgMap[it.id].length) gunPaneliCiz(it, epgMap[it.id], true);
    else infoEl.innerHTML = '<div class="i-t">' + esc(it.name) + '</div>';
    if (!p0 || !p0.hasEpg) return;
    epgT = setTimeout(async () => {
      try {
        const p = provider();
        const l = await (rehber && p.gunEpg ? p.gunEpg(it) : p.shortEpg(it, rehber ? 8 : 3));
        if (rehber && l.length && !(epgMap[it.id] && epgMap[it.id].length)) {
          // gün tablosu satırın da şimdi/sonra bilgisini taşır: satır için ayrıca istek gitmez
          epgMap[it.id] = l;
          epgIstendi[it.id] = 1;
          if (list && !kapali) {
            const i = list.items.indexOf(it);
            if (i >= 0) list.redraw(i);
          }
        }
        if (n !== epgNo) return;
        const t = Date.now();
        if (rehber) {
          const dolu = gunPaneliCiz(it, l, false);
          if (bolge === 'info' && !dolu) odak('list');
          return;
        }
        const simdi = l.filter((e) => e.s <= t && t < e.e)[0];
        const sonra = l.filter((e) => e.s >= t)[0];
        let h = '<div class="i-t">' + esc(it.name) + '</div>';
        if (simdi) {
          const y = Math.max(0, Math.min(100, Math.round(((t - simdi.s) / (simdi.e - simdi.s)) * 100)));
          h += '<div class="i-n"><b>' + saat(simdi.s) + '–' + saat(simdi.e) + '</b> ' + esc(simdi.t) + '</div><div class="bar"><i style="width:' + y + '%"></i></div>';
        } else h += '<div class="i-n dim">Program bilgisi yok</div>';
        if (sonra) h += '<div class="i-s"><b>' + saat(sonra.s) + '</b> ' + esc(sonra.t) + '</div>';
        infoEl.innerHTML = h;
      } catch (e) {
        /* bilgi alınamadı: sessizce geç */
      }
    }, 300);
  }

  const favDegis = () => {
    if (!list || !list.items.length) return;
    const it = kind === 'recents' ? list.cur.item : list.cur;
    if (!it || (it.kind !== 'live' && it.kind !== 'movie' && it.kind !== 'series')) return toast('Bu öğe favoriye eklenemez');
    const eklendi = ctx.store.toggleFav(sid, it);
    toast(eklendi ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
    if (kind === 'favs' && !eklendi) katYukle(secilenKat);
    else list.redraw(list.index);
  };

  // Başlık çubukları: odaktaki düğme .on; içerik başlığında açık kategorinin adı ve geçerli sıralama
  function basliklariYaz() {
    const yaz = (kap, ids, b) => {
      if (!kap) return;
      for (let i = 0; i < ids.length; i++) {
        const d = kap.querySelector('[data-hb="' + ids[i] + '"]');
        if (d) d.classList.toggle('on', !ustte && bolge === b && hbi[b] === i);
      }
    };
    yaz(kbEl, KB_IDS, 'kb');
    yaz(ibEl, IB_IDS, 'ib');
    const s = ibEl && ibEl.querySelector('.hp b');
    if (s) s.textContent = 'Sıralama: ' + (duzen.sira === 'default' ? 'Varsayılan' : D.siraKisa(duzen.sira));
  }
  // Hangi bölgede satır vurgulu: odak üst menüdeyse hiçbiri
  function aktifYaz() {
    basliklariYaz();
    if (cats) cats.setActive(!ustte && bolge === 'cats');
    if (list) list.setActive(!ustte && (bolge === 'list' || bolge === 'info'));
    if (infoEl && canliTur) {
      const panelde = !ustte && bolge === 'info';
      infoEl.className = 'info' + (panelde ? ' on' : ''); // rehber paneli odaktayken çerçeve ışığı yanar
      kok.classList.toggle('bi', panelde); // o sırada kanal satırında ışık dönmez
    }
    ipucu();
  }
  // Izgara görünümü: kategori kartları (ve başlık çubukları) görünürken içerik (vitrin, kanal listesi, yayın akışı) gizlenir;
  // kategori seçilince kartlar kalkar
  const kartlarda = () => bolge === 'cats' || bolge === 'kb';
  const panelYaz = () => {
    if (acilir && kcEl) kcEl.className = 'kc' + (kartlarda() ? '' : ' gizli');
    if (acilir) kok.classList.toggle('kg', kartlarda());
  };
  function odak(b) {
    bolge = b;
    aktifYaz();
    panelYaz();
  }

  // Kategoriler yüklenirken/yüklenemezken ileti: Filmler/Diziler'de kategori sütunu gizli olduğundan içerik alanında gösterilir
  function kategoriMesaji(html) {
    const hedef = acilir ? contEl : catsEl;
    hedef.innerHTML = '<div class="vl-msg" style="display:block">' + html + '</div>';
  }

  const ayniKategoriler = (a, b) => a.length === b.length && a.every((x, i) => String(x.id) === String(b[i].id));

  // --- düzenleme (Yeşil tuş): kategori sırası, liste sıralaması, klasörler
  // Kategori sütununu kayıtlı düzene göre yeniden kurar; odak aynı kategoride kalır, içerik yeniden yüklenmez (odaktaki kategori yoksa yenisi yüklenir)
  function katYenile(odakId) {
    if (!cats) return;
    const liste = duzenle(hamKats);
    const hedef = String(odakId != null ? odakId : cats.cur ? cats.cur.id : '');
    const yeni = el('div', 'cats');
    catsEl.parentNode.replaceChild(yeni, catsEl); // VList dinleyicileri kapsayıcıda durur: eskisini bırakıp yenisini kur
    catsEl = yeni;
    const i = liste.findIndex((x) => String(x.id) === hedef);
    sessiz = true;
    try {
      katKur(liste);
      if (i > 0) cats.setIndex(i);
    } finally {
      sessiz = false;
    }
    if (acilir) {
      // İmleç taşınan kategoridedir; içerikte açık olan kategori değişmez (silindiyse imlecin kategorisi açılır)
      const j = secilenKat ? cats.items.findIndex((x) => String(x.id) === String(secilenKat.id)) : -1;
      if (j >= 0) secilenKat = cats.items[j];
      else if (cats.cur) katYukle(cats.cur);
    } else if (i >= 0) secilenKat = cats.items[i];
    else if (cats.cur) katYukle(cats.cur);
  }
  // Klasör satırlarının sayıları (öğe eklenip çıkarılınca) — sütunu yeniden kurmadan
  const sayilariTazele = () => {
    if (!cats) return;
    for (let i = 0; i < cats.items.length; i++) {
      const r = cats.items[i];
      if (!r.klasor) continue;
      const f = D.klasorBul(duzen, r.fid);
      if (f) {
        r.count = f.items.length;
        cats.redraw(i);
      }
    }
  };
  // Menü işlemlerinin hedefi: odak kategori panelindeyse imlecin üstündeki kategori (içerik ona geçilene dek yüklenmez), değilse açık kategori
  const menuKat = () => (acilir && bolge === 'cats' && cats && cats.cur ? cats.cur : secilenKat);
  const kategoriIslem = (fn, ...arg) => {
    const c = menuKat();
    if (!cats || !c) return;
    duzenYaz(fn(duzen, cats.items, c, ...arg));
    katYenile(c.id);
  };
  const siraUygula = (k) => {
    duzenYaz(D.siraDegistir(duzen, k));
    baslikYaz();
    basliklariYaz();
    if (secilenKat) katYukle(secilenKat);
    toast('Sıralama: ' + D.siraAdi(k));
  };
  const ogeKlasorde = (fid, it) => {
    const r = D.klasorDegistir(duzen, fid, it);
    duzenYaz(r.d);
    const f = D.klasorBul(duzen, fid);
    toast(r.acik ? '“' + (f ? f.name : '') + '” klasörüne eklendi' : 'Klasörden çıkarıldı');
    sayilariTazele();
    if (secilenKat && secilenKat.klasor && secilenKat.fid === fid) katYukle(secilenKat, true);
  };
  // Ad girişi ekranı açılır (menü kapanır); kayıt yapılınca bu ekrana dönülünce sütun yenilenir
  const yeniKlasor = (it) => {
    open('ad', {
      baslik: 'Yeni klasör',
      ipucu: 'Klasör adını yazın; OK ile kaydedin.',
      tamam(ad) {
        const r = D.klasorEkle(duzen, ad);
        if (!r.klasor) return;
        duzenYaz(r.d);
        if (it) {
          const x = D.klasorDegistir(duzen, r.klasor.id, it);
          duzenYaz(x.d);
        }
        bekleyenYenile = true;
        toast(it ? '“' + r.klasor.name + '” oluşturuldu, öğe eklendi' : '“' + r.klasor.name + '” oluşturuldu');
      },
    });
  };
  const klasorAdlandir = () => {
    const c = menuKat();
    if (!c || !c.klasor) return;
    open('ad', {
      baslik: 'Klasör adı',
      deger: c.name,
      ipucu: 'Yeni adı yazın; OK ile kaydedin.',
      tamam(ad) {
        duzenYaz(D.klasorAdlandir(duzen, c.fid, ad));
        bekleyenYenile = true;
      },
    });
  };
  const klasorSil = () => {
    const c = menuKat();
    if (!c || !c.klasor) return;
    duzenYaz(D.klasorSil(duzen, c.fid));
    toast('Klasör silindi');
    katYenile(null);
  };

  const siraMenusu = () => {
    // Kanallarda puan ve yapım yılı yok: varsayılan, ada göre ve eklenme zamanına göre (yeni eklenenler önce / eski önce)
    const izinli = kind === 'live' ? ['default', 'az', 'za', 'new', 'old'] : D.SORTS.map((x) => x[0]);
    const liste = D.SORTS.filter((x) => izinli.indexOf(x[0]) >= 0);
    return {
      baslik: 'Liste sıralaması',
      idx: Math.max(0, liste.findIndex((x) => x[0] === duzen.sira)),
      satirlar: () =>
        liste.map((x) => ({
          ad: x[1],
          sag: duzen.sira === x[0] ? '✓' : '',
          calis: () => siraUygula(x[0]),
        })),
    };
  };
  // Elle taşıma kipi: imlecin üstündeki kategori tutulur, oklar onu taşır, OK ya da Geri bırakır (sıra her adımda kaydedilir)
  function tasimaBaslat() {
    const c = menuKat();
    if (!cats || !c) return;
    tasinan = String(c.id);
    katYenile(c.id);
    odak('cats');
  }
  function tasimaBitir() {
    tasinan = null;
    katYenile(cats && cats.cur ? cats.cur.id : null);
    ipucu();
    toast('Kategori sırası kaydedildi');
  }
  function tasimaKey(a) {
    if (a === 'ok' || a === 'back') {
      tasimaBitir();
      return true;
    }
    const adim = { up: acilir ? -KAT_SUTUN : -1, down: acilir ? KAT_SUTUN : 1, left: acilir ? -1 : 0, right: acilir ? 1 : 0 }[a];
    if (!adim || !cats || !cats.cur) return true;
    const c = cats.cur;
    let d = duzen;
    for (let k = 0; k < Math.abs(adim); k++) d = D.kategoriTasi(d, D.kategorileriDuzenle(hamKats, d), c, adim < 0 ? 'up' : 'down');
    duzenYaz(d);
    katYenile(c.id);
    return true;
  }
  const kategoriMenusu = () => {
    if (acilir) odak('cats'); // kategori kartları kapalıyken olabilir: taşırken görünsün
    return {
      baslik: 'Kategori sırası',
      not: menuKat() ? 'Seçili: ' + menuKat().name : '',
      satirlar: [
        { ad: 'Elle taşı (oklarla)', calis: () => tasimaBaslat() },
        { ad: 'Ada göre diz (A → Z)', calis: () => kategoriIslem(D.kategoriAzSirala, false) },
        { ad: 'Ada göre diz (Z → A)', calis: () => kategoriIslem(D.kategoriAzSirala, true) },
        { ad: 'Sağlayıcının sırası', calis: () => kategoriIslem(D.kategoriSifirla) },
      ],
    };
  };
  // Görünüm değişince ekran yeni görünümle yeniden kurulur; odak başlık çubuğunda seçilen görünüm düğmesinde kalır
  function gorunumSec(g) {
    const simdi = acilir ? 'izgara' : 'liste';
    if (g === simdi) return toast(g === 'izgara' ? 'Izgara görünümü açık' : 'Liste görünümü açık');
    ctx.store.setSetting(gorunumAnahtar(kind), g);
    degistir('browse', { kind }, { ilkOdak: 'kb' });
  }
  // Başlık çubuğu düğmesinin işi
  function basliktaSec(id) {
    if (id === 'kat') {
      if (!cats || !hamKats.length) return toast('Kategoriler yüklenince düzenleyebilirsiniz');
      menu.ac(kategoriMenusu());
    } else if (id === 'klasor') menu.ac(klasorMenusu());
    else if (id === 'liste' || id === 'izgara') gorunumSec(id);
    else if (id === 'sirala') menu.ac(siraMenusu());
    else if (id === 'klasore') {
      // İçerikte imlecin üstündeki öğe (başlık çubuğuna çıkınca imleç listede yerinde kalır)
      const it = list && list.items.length ? list.cur : null;
      if (!it || (it.kind !== 'live' && it.kind !== 'movie' && it.kind !== 'series')) return toast('Önce listeden bir öğe seçin');
      menu.ac(klasoreEkleMenusu(it));
    }
  }
  function baslikKey(a) {
    const ids = bolge === 'kb' ? KB_IDS : IB_IDS;
    if (a === 'left' || a === 'right') {
      const n = hbi[bolge] + (a === 'right' ? 1 : -1);
      if (n >= 0 && n < ids.length) hbi[bolge] = n;
      else if (!acilir && bolge === 'kb' && a === 'right' && ibEl) {
        hbi.ib = 0;
        bolge = 'ib'; // liste görünümünde kategori başlığının sağı içerik başlığı
      } else if (!acilir && bolge === 'ib' && a === 'left' && kbEl) {
        hbi.kb = KB_IDS.length - 1;
        bolge = 'kb';
      }
      aktifYaz();
      return true;
    }
    if (a === 'down' || a === 'back') {
      odak(bolge === 'kb' ? 'cats' : 'list');
      return true;
    }
    if (a === 'ok') {
      basliktaSec(ids[hbi[bolge]]);
      return true;
    }
    return a !== 'up'; // ▲: üst menü
  }
  const klasorMenusu = () => {
    const l = [{ ad: 'Yeni klasör…', calis: () => yeniKlasor(null) }];
    const hedef = menuKat();
    if (hedef && hedef.klasor) {
      l.push({ ad: 'Yeniden adlandır…', calis: () => klasorAdlandir() });
      l.push({
        ad: 'Bu klasörü sil',
        calis: () => ({
          baslik: '“' + hedef.name + '” silinsin mi?',
          not: 'İçindeki öğeler yalnız klasörden kalkar, kaynağınızdan silinmez.',
          satirlar: [
            { ad: 'Evet, sil', calis: () => klasorSil() },
            { ad: 'Vazgeç', calis: () => undefined },
          ],
        }),
      });
    }
    return { baslik: 'Klasörler', satirlar: l };
  };
  const klasoreEkleMenusu = (it) => ({
    baslik: 'Klasöre ekle / çıkar',
    not: it.name + ' · OK: ekle ya da çıkar',
    satirlar: () =>
      duzen.klasorler
        .map((f) => ({
          ad: f.name,
          sag: D.klasordeMi(duzen, f.id, it.id) ? '✓ içinde' : '',
          calis: () => {
            ogeKlasorde(f.id, it);
            return 'kal';
          },
        }))
        .concat([{ ad: '＋ Yeni klasör…', calis: () => yeniKlasor(it) }]),
  });
  const duzenMenusu = () => {
    // Listedeyken seçili öğe işlemleri başta, kategori sütunundayken kategori işlemleri
    const it = bolge === 'list' && list && list.items.length ? list.cur : null;
    const ogeUygun = it && (it.kind === 'live' || it.kind === 'movie' || it.kind === 'series');
    menu.ac({
      baslik: 'Düzenle',
      satirlar: () => {
        const l = [];
        if (ogeUygun) l.push({ ad: 'Klasöre ekle / çıkar', calis: () => klasoreEkleMenusu(it) });
        l.push({ ad: 'Liste sıralaması', sag: D.siraAdi(duzen.sira), calis: () => siraMenusu() });
        l.push({ ad: 'Kategori sırası', calis: () => kategoriMenusu() });
        l.push({ ad: 'Klasörler', sag: duzen.klasorler.length ? String(duzen.klasorler.length) : '', calis: () => klasorMenusu() });
        return l;
      },
    });
  };

  async function ilkYukle() {
    yuklendi = true;
    if (!src) return;
    if (kind === 'recents') {
      listeKur(false);
      list.setItems(ctx.store.recents(sid));
      list.setActive(true);
      return;
    }
    if (kind === 'favs') {
      const f = ctx.store.favs(sid);
      const say = (t) => f.filter((x) => x.kind === t).length;
      const liste = ['live', 'movie', 'series'].map((t) => ({ id: t, name: TUR_AD[t], count: say(t) }));
      katKur(liste);
      // İçeriği olan ilk türle başla
      const ilk = liste.findIndex((x) => x.count > 0);
      if (ilk > 0) cats.setIndex(ilk);
      return;
    }
    kategoriMesaji('Yükleniyor…');
    if (vitrinli) {
      // Son açılan kategorinin içeriği, kategori listesi gelmeden istenir (kategori listesiyle paralel)
      const sonKat = String(ctx.store.setting(katAnahtar, ''));
      if (sonKat && sonKat.indexOf('f:') !== 0) provider().items(gercekTur, sonKat).catch(() => {});
    }
    try {
      // Önceki oturumdan kayıtlı kategori listesi varsa hemen gösterilir (güncel liste gelene dek kategori beklenmez)
      let gosterildi = false;
      const kur = (ham) => {
        hamKats = ham;
        const liste = duzenle(ham);
        (acilir ? contEl : catsEl).innerHTML = '';
        katKur(liste);
        if (vitrinli) {
          const son = String(ctx.store.setting(katAnahtar, ''));
          const i = liste.findIndex((x) => String(x.id) === son);
          if (i > 0) cats.setIndex(i);
        }
      };
      let taze = false;
      const tazeSoz = provider().categories(gercekTur);
      if (provider().categoriesOnbellekten) {
        provider()
          .categoriesOnbellekten(gercekTur)
          .then((e) => {
            if (!e || !e.length || taze || kapali) return;
            gosterildi = true;
            kur(e);
          })
          .catch(() => {});
      }
      const ham = await tazeSoz;
      taze = true;
      if (!gosterildi) kur(ham);
      else {
        hamKats = ham;
        // Kategori listesi değişmiş: odaktaki kategoriyi koruyarak yeniden kur (içerik yeniden yüklenmesin)
        if (!ayniKategoriler(cats.items, duzenle(ham))) katYenile(cats.cur ? cats.cur.id : null);
      }
    } catch (e) {
      K.hata(e);
      yuklendi = false;
      kategoriMesaji('Yüklenemedi: ' + esc(e && e.message ? e.message : e) + '<br>OK ile yeniden dene');
    }
  }

  return {
    el: kok,
    name: 'browse',
    longOk: true,
    onShow() {
      ipucu();
      if (!yuklendi) ilkYukle();
      else {
        if (bekleyenYenile) {
          bekleyenYenile = false; // ad girişinden dönüldü: klasör eklendi/adı değişti
          katYenile(secilenKat ? secilenKat.id : null);
        }
        // geri dönüşte (display:none sonrası) boyutları yeniden hesapla; favori/son izlenen değişmiş olabilir
        if (kind === 'recents' && list) list.setItems(ctx.store.recents(sid), true);
        else if (kind === 'favs' && secilenKat) katYukle(secilenKat, true);
        else if (list) list.setItems(list.items, true);
        if (cats) {
          sessiz = true;
          try {
            cats.setItems(cats.items, true);
          } finally {
            sessiz = false;
          }
        }
        odak(bolge);
        rehberOnYukle();
      }
    },
    onLong() {
      if (!menu.acik) favDegis();
    },
    // Üst menü odaktayken içerikte satır vurgulanmaz (sekmeyle açılan bölümde liste sonradan yüklense de)
    ustGir() {
      ustte = true;
      aktifYaz();
    },
    ustCik() {
      ustte = false;
      aktifYaz();
    },
    // Ara düğmesi / Mavi tuş: bulunulan bölümde (Filmler, Diziler, Canlı TV) aranır; Favoriler'de tüm katalogda
    araAc() {
      open('search', gercekTur ? { tur: gercekTur } : undefined);
    },
    onKey(a) {
      if (menu.acik) return menu.key(a);
      if (tasinan != null) return tasimaKey(a);
      if (bolge === 'kb' || bolge === 'ib') return baslikKey(a);
      if (a === 'green' && duzenli) {
        if (cats && hamKats.length) duzenMenusu();
        else toast('Kategoriler yüklenince düzenleyebilirsiniz');
        return true;
      }
      if (a === 'yellow') {
        if (kind === 'recents') {
          ctx.store.clearRecents(sid);
          list.setItems([]);
          toast('Geçmiş temizlendi');
        } else favDegis();
        return true;
      }
      if (a === 'red' && vitrin) {
        const it = list && list.cur;
        if (it && (it.kind === 'movie' || it.kind === 'series')) fragmanOynat(it, vitrin.bilgi(it), { net: ctx.net, bildir: (t) => toast(t, 3500) });
        return true;
      }
      if (a === 'blue' && kind !== 'recents') {
        this.araAc();
        return true;
      }
      if (!yuklendi && a === 'ok') {
        ilkYukle();
        return true;
      }
      if (bolge === 'cats') {
        // Filmler/Diziler: kategori kartlarında oklar gezer, OK açar; üst sırada ▲ ve Geri üst menüye çıkar
        if (acilir) {
          if (a === 'ok') {
            kategoriAc();
            return true;
          }
          if (cats && cats.key(a)) return true;
          if (a === 'up' && kbEl) {
            odak('kb'); // üst sırada ▲: başlık çubuğu
            return true;
          }
          return a === 'left' || a === 'right' || a === 'down';
        }
        if (a === 'right' || a === 'ok') {
          if (list && list.items.length) odak('list');
          else if (list && list.retry) list.retry();
          return true;
        }
        if (cats && cats.key(a)) return true;
        if (a === 'up' && kbEl) {
          odak('kb');
          return true;
        }
        return false;
      }
      // rehber: sağdaki yayın akışı paneli (▲▼ kaydırır, ◀/Geri kanal listesine döner)
      if (bolge === 'info') {
        if (a === 'left' || a === 'back') {
          odak('list');
          return true;
        }
        const govde = infoEl && infoEl.querySelector('.g-body');
        if (govde && (a === 'up' || a === 'down')) {
          govde.scrollTop += (a === 'down' ? 1 : -1) * Math.round(px() * 7);
          return true;
        }
        return true;
      }
      // içerik
      if (a === 'ok' && list && !list.items.length && list.retry) {
        list.retry();
        return true;
      }
      if (list && list.key(a)) return true;
      if (a === 'up' && ibEl) {
        odak('ib'); // içeriğin üst sırasında ▲: açık kategorinin başlık çubuğu (Sıralama)
        return true;
      }
      // Izgara görünümünde Geri: kategori kartlarına dönülür (imleç açık kategoride)
      if (a === 'back' && acilir && cats) {
        katImleciSenkronla();
        odak('cats');
        return true;
      }
      if (a === 'right' && canliTur && infoEl && infoEl.querySelector('.g-body .g-s')) {
        odak('info');
        return true;
      }
      if (a === 'left' && cats && !acilir && (!list || list.o.cols === 1 || list.index % list.o.cols === 0)) {
        odak('cats');
        return true;
      }
      return false;
    },
    onHide() {
      menu.kapat();
      clearTimeout(katT);
      clearTimeout(epgT);
      epgKuyruk = [];
      if (vitrin) vitrin.temizle(); // geri dönüşte liste yeniden odak verip vitrini çizer
    },
    destroy() {
      kapali = true;
      clearTimeout(katT);
      clearTimeout(epgT);
      epgKuyruk = [];
      if (vitrin) vitrin.temizle();
    },
  };
}
