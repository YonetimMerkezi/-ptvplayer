// Gözatma: üstte üst menü (bölüm sekmeleri); Canlı TV ve Rehber'de solda kategoriler, ortada şimdi/sonra yazan kanal satırları, sağda bilgi;
// Filmler/Diziler'de kategori çipleri, odaktaki yapımın bilgisi (afişi tüm arka plana yayılır) ve afiş ızgarası.
import { ctx, provider, open, ikon } from '../ctx.js';
import { ustMenu } from '../ustmenu.js';
import { VList } from '../vlist.js';
import { el, esc, px, saat, toast, enYakin } from '../ui.js';
import * as K from '../log.js';
import { createVitrin } from '../vitrin.js';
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
const CIP_AZAMI = 9; // Filmler/Diziler'de çip satırındaki en çok kategori (sığmayan gizlenir; hepsi "Tüm kategoriler"de)
const SEKME = { live: 'live', guide: 'guide', movie: 'movie', series: 'series', favs: 'favs' }; // üst menüde seçili sekme (Son izlenenler'de yok)

// Daha önce yüklenemeyen ya da sunucusu ölü logo için <img> konmaz: kaydırdıkça aynı adrese yeniden bağlanılmaz
const logoHtml = (u) => (u && !resimOlu(u) ? '<img src="' + esc(u) + '" alt="">' : '');
const yildiz = (sid, it) => (ctx.store.isFav(sid, it.id) ? '<i class="star">' + ikon.yildiz + '</i>' : '');

export function browseScreen({ kind }) {
  const kok = el('div', 'screen browse k-' + kind);
  const src = ctx.store.active();
  const sid = src ? src.id : '';
  const gercekTur = kind === 'favs' || kind === 'recents' ? '' : kind === 'guide' ? 'live' : kind;
  const canliTur = kind === 'live' || kind === 'guide'; // sağda şimdi/sonra paneli olan, satırlarında program yazan türler
  const solVar = kind !== 'recents';
  const vitrinli = kind === 'movie' || kind === 'series';
  const acilir = vitrinli; // kategori paneli açılıp kapanan bölümler ("Tüm kategoriler"); Canlı TV'de kategoriler hep solda
  kok.innerHTML =
    (vitrinli ? '<div class="v-zm"></div>' : '') +
    ustMenu(SEKME[kind] || null) +
    '<div class="br">' +
    (solVar ? '<div class="cats' + (vitrinli ? ' gizli' : '') + '"></div>' : '') +
    (vitrinli ? '<div class="rt"><div class="cips"></div><div class="vit"></div><div class="content"></div></div>' : '<div class="content' + (solVar ? '' : ' wide') + '"></div>') +
    (canliTur ? '<div class="info"></div>' : '') +
    '</div>' +
    '<div class="hint" id="hint"></div>';

  let catsEl = kok.querySelector('.cats');
  const cipEl = vitrinli ? kok.querySelector('.cips') : null;
  const katAnahtar = 'kat:' + kind + ':' + sid; // Filmler/Diziler'de son açılan kategori hatırlanır
  // Düzen (kategori sırası, liste sıralaması, klasörler): kaynak ve tür başına saklanır; yalnız canlı/film/dizi gözatmasında
  const duzenli = kind === 'live' || kind === 'movie' || kind === 'series';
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
  if (kind === 'guide' && infoEl) {
    // Magic Remote tekerleği: yayın akışı panelini kaydırır
    infoEl.addEventListener('wheel', (e) => {
      const govde = infoEl.querySelector('.g-body');
      if (!govde) return;
      govde.scrollTop += (e.deltaY > 0 ? 1 : -1) * Math.round(px() * 7);
      e.preventDefault();
    });
  }
  const menu = createMenu(kok);
  let bolge = solVar && !vitrinli ? 'cats' : 'list'; // Filmler/Diziler'de kategoriler gizli başlar, odak afişlerde
  let ustte = false; // kumanda odağı üst menüde: içerikte hiçbir satır vurgulanmaz
  let cipler = []; // çip satırındaki kategoriler (görünenler)
  let ci = 0; // çip satırında odaktaki çip (cipler.length: "Tüm kategoriler")
  let cats = null; // VList
  let list = null; // VList
  let yuklendi = false;
  let secilenKat = null;
  let yukSayac = 0;
  let katT = 0;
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
    const sira = duzenli && duzen.sira !== 'default' ? 'Sıralama: ' + D.siraKisa(duzen.sira) + ' · ' : '';
    let h;
    if (kind === 'recents') h = 'Son izlenenler · OK: devam et · Sarı: geçmişi temizle';
    else if (kind === 'favs') h = 'OK: aç · ◀ türler · Sarı: favoriden çıkar · Mavi: ara';
    else if (vitrinli) h = bolge === 'cats' ? '▲▼ kategori seç · OK aç · Geri kapat' : 'OK: aç · ▲ kategoriler · Kırmızı: fragman · Sarı: favori · Mavi: ara · Yeşil: düzenle';
    else h = (bolge === 'cats' ? '▲▼ kategori · ▶ kanallar' : 'OK: izle · ◀ kategoriler') + ' · Sarı: favori · Mavi: ara' + (duzenli ? ' · Yeşil: düzenle' : '') + (kind === 'guide' && bolge !== 'cats' ? ' · ▶ yayın akışı' : '');
    hint.innerHTML = sira + h + (acilir && bolge === 'cats' ? '' : ' · ▲ en üstte: üst menü');
  };

  // --- Filmler/Diziler: kategori çipleri (ilk kategoriler + "Tüm kategoriler"). Seçili kategori ilk çiplerde değilse başa gelir.
  function cipleriCiz() {
    if (!cipEl || !cats) return;
    const l = cats.items;
    const sec = secilenKat ? l.findIndex((x) => String(x.id) === String(secilenKat.id)) : -1;
    cipler = sec >= CIP_AZAMI ? [l[sec]].concat(l.slice(0, CIP_AZAMI - 1)) : l.slice(0, CIP_AZAMI);
    let h = '';
    for (let i = 0; i < cipler.length; i++) h += '<div class="ch" data-ci="' + i + '">' + esc(cipler[i].name) + '</div>';
    cipEl.innerHTML = h + '<div class="ch ch-t" data-ci="t">' + ikon.liste + 'Tüm kategoriler (' + l.length + ')</div>';
    // Sığmayan çipler gizlenir ("Tüm kategoriler" hep görünür ve en sonda durur)
    const els = cipEl.querySelectorAll('.ch');
    const W = cipEl.clientWidth || 0;
    const tum = els[els.length - 1];
    if (W > 0 && tum) {
      const yer = tum.offsetWidth + Math.round(px());
      let n = 0;
      for (let i = 0; i < els.length - 1; i++) {
        if (n === i && els[i].offsetLeft + els[i].offsetWidth + yer <= W) n++;
        else els[i].style.display = 'none';
      }
      cipler = cipler.slice(0, n);
      // gizlenen çiplerin yerine "Tüm kategoriler" ilk boşluğa kayar; data-ci sırası bozulmaz
    }
    if (ci > cipler.length) ci = cipler.length;
    cipBoya();
  }
  function cipBoya() {
    if (!cipEl) return;
    const els = cipEl.querySelectorAll('.ch');
    for (let i = 0; i < els.length; i++) {
      const k = els[i].getAttribute('data-ci');
      const j = k === 't' ? cipler.length : Number(k);
      const cur = k !== 't' && secilenKat && cipler[j] && String(cipler[j].id) === String(secilenKat.id);
      els[i].className = 'ch' + (k === 't' ? ' ch-t' : '') + (cur ? ' cur' : '') + (!ustte && bolge === 'cips' && ci === j ? ' on' : '');
    }
  }
  // "Tüm kategoriler": kategori paneli açılır, imleç açık kategoride
  function tumKategoriler() {
    if (!cats) return;
    katImleciSenkronla();
    odak('cats');
  }
  function cipSec(j) {
    if (j >= cipler.length) return tumKategoriler();
    const c = cipler[j];
    if (c && (!secilenKat || String(secilenKat.id) !== String(c.id) || (list && list.retry))) katYukle(c);
    odak('list');
  }
  if (cipEl) {
    cipEl.addEventListener('click', (e) => {
      const n = enYakin(e.target, '.ch', cipEl);
      if (!n) return;
      const k = n.getAttribute('data-ci');
      ci = k === 't' ? cipler.length : Number(k);
      cipSec(ci);
    });
  }

  // --- sol: kategoriler
  const katRender = (c) => '<span class="cn">' + (c.klasor ? '<i class="kf">' + ikon.klasor + '</i>' : '') + esc(c.name) + '</span>' + (c.count != null ? '<span class="cc">' + c.count + '</span>' : '');
  const katKur = (liste) => {
    cats = new VList(catsEl, {
      rowH: Math.round(px() * 3.1),
      render: katRender,
      empty: 'Kategori yok',
      onFocus: (c) => {
        if (sessiz) return;
        clearTimeout(katT);
        if (acilir) return; // Canlı TV/Filmler/Diziler: panelde gezerken içerik yüklenmez; ▶ ya da OK ile seçilen kategori açılır
        // Bellekte hazır kategori beklemeden açılır; ağdan gelecek olan, hızlı gezinirken istek yağmasın diye kısa süre bekletilir
        const hazir = c.klasor || (provider() && provider().hazir && provider().hazir(gercekTur, c.id));
        if (hazir) katYukle(c);
        else katT = setTimeout(() => katYukle(c), 160);
      },
      onActivate: () => kategoriAc(),
    });
    cats.setItems(liste);
    aktifYaz();
    panelYaz();
    cipleriCiz();
  };

  // Panelde seçili kategoriyi açar (▶, OK ya da tıklama): içerik sağda listelenir, odak içeriğe geçer, panel kapanır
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
    const sutun = vitrinli ? SUTUN_VITRIN : SUTUN;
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
    if (cipEl) {
      if (!cipler.some((x) => String(x.id) === String(c.id))) cipleriCiz();
      else cipBoya();
    }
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
      if (!k.length) list.setMessage('Bu klasör boş — bir öğenin üzerinde Yeşil tuşa basıp “Klasöre ekle / çıkar” seçin');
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
  let onNo = 0;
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
  function rehberOnYukle() {
    if (!canliTur || !list || !provider() || !provider().hasEpg) return;
    const bas = Math.max(0, list.index - 2);
    const son = Math.min(list.items.length - 1, list.index + list.visRows + 2);
    epgKuyruk = [];
    for (let i = bas; i <= son; i++) {
      const it = list.items[i];
      if (it && it.kind === 'live' && !epgIstendi[it.id]) epgKuyruk.push(it);
    }
    epgIsle();
  }
  function epgIsle() {
    while (epgCalisan < 3 && epgKuyruk.length) {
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

  // Canlı TV bilgi panelinin altında görünen kısayollar: favori için basılı tutmayı bilmek gerekmez
  const kisayolHtml = kind === 'live' ? '<div class="i-k"><span><b>OK</b> İzle</span><span><i class="kd d-yellow"></i>Favori</span></div>' : '';
  function epgIste(it) {
    if (!infoEl) return;
    clearTimeout(epgT);
    const n = ++epgNo;
    infoEl.innerHTML = '<div class="i-t">' + esc(it.name) + '</div>' + (kind === 'live' ? kisayolHtml : '');
    if (!provider() || !provider().hasEpg) return;
    epgT = setTimeout(async () => {
      try {
        const rehber = kind === 'guide';
        const p = provider();
        // Canlı TV: satır için gelen program listesi varsa panel onu kullanır (aynı kanal için ikinci istek yok)
        const hazir = !rehber && epgMap[it.id] && epgMap[it.id].length ? epgMap[it.id] : null;
        const l = hazir || (await (rehber && p.gunEpg ? p.gunEpg(it) : p.shortEpg(it, rehber ? 8 : 3)));
        if (n !== epgNo) return;
        const t = Date.now();
        if (rehber) {
          const gun = gunProgramlari(l, t);
          let g = '<div class="i-t">' + esc(it.name) + '</div>';
          if (!gun.length) g += '<div class="i-n dim">Program bilgisi yok</div>';
          else g += '<div class="g-tr">Bugünün yayın akışı</div><div class="g-body">' + gunHtml(gun, t) + '</div>';
          infoEl.innerHTML = g;
          gunKaydir();
          if (bolge === 'info' && !gun.length) odak('list');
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
        infoEl.innerHTML = h + kisayolHtml;
      } catch (e) {
        /* bilgi alınamadı: sessizce geç */
      }
    }, 380);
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

  // Hangi bölgede satır vurgulu: odak üst menüdeyse hiçbiri
  function aktifYaz() {
    if (cats) cats.setActive(!ustte && bolge === 'cats');
    if (list) list.setActive(!ustte && (bolge === 'list' || bolge === 'info'));
    cipBoya();
    if (infoEl && kind === 'guide') {
      const panelde = !ustte && bolge === 'info';
      infoEl.className = 'info' + (panelde ? ' on' : ''); // rehber paneli odaktayken çerçeve ışığı yanar
      kok.classList.toggle('bi', panelde); // o sırada kanal satırında ışık dönmez
    }
    ipucu();
  }
  // Filmler/Diziler: kategori paneli ("Tüm kategoriler") yalnız odaktayken görünür
  const panelSinif = () => 'cats' + (acilir && bolge !== 'cats' ? ' gizli' : '');
  const panelYaz = () => {
    if (acilir && catsEl) catsEl.className = panelSinif() + (cats ? ' vl' : ''); // VList'in kapsayıcıya eklediği 'vl' sınıfı korunur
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
    const yeni = el('div', panelSinif());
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
    const izinli = kind === 'live' ? ['default', 'az', 'za'] : D.SORTS.map((x) => x[0]);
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
  const kategoriMenusu = () => {
    if (acilir) odak('cats'); // kategori paneli kapalıyken olabilir: taşırken görünsün
    const tasi = (nereye) => () => {
      kategoriIslem(D.kategoriTasi, nereye);
      return 'kal'; // art arda taşınabilsin
    };
    return {
      baslik: 'Kategori sırası',
      not: menuKat() ? 'Seçili: ' + menuKat().name : '',
      satirlar: [
        { ad: 'Yukarı taşı', calis: tasi('up') },
        { ad: 'Aşağı taşı', calis: tasi('down') },
        { ad: 'En üste al', calis: tasi('top') },
        { ad: 'Ada göre diz (A → Z)', calis: () => kategoriIslem(D.kategoriAzSirala, false) },
        { ad: 'Ada göre diz (Z → A)', calis: () => kategoriIslem(D.kategoriAzSirala, true) },
        { ad: 'Sırayı sıfırla', calis: () => kategoriIslem(D.kategoriSifirla) },
      ],
    };
  };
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
    not: 'OK: ekle ya da çıkar',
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
        if (acilir && cats.cur) katYukle(cats.cur); // panelde gezerken içerik yüklenmediği için ilk kategori burada açılır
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
      // Filmler/Diziler: kategori çipleri (◀▶ gezer, OK seçer, ▼ afişlere iner, ▲ üst menüye çıkar)
      if (bolge === 'cips') {
        if (a === 'left' || a === 'right') {
          const n = ci + (a === 'right' ? 1 : -1);
          if (n >= 0 && n <= cipler.length) {
            ci = n;
            cipBoya();
          }
          return true;
        }
        if (a === 'ok') {
          cipSec(ci);
          return true;
        }
        if (a === 'down') {
          if (list && list.items.length) odak('list');
          return true;
        }
        return false;
      }
      if (bolge === 'cats') {
        if (a === 'back' && acilir) {
          odak(cipEl ? 'cips' : 'list'); // açık kategori paneli Geri ile kapanır, odak çiplere döner
          return true;
        }
        if (a === 'right' || a === 'ok') {
          if (acilir) kategoriAc();
          else if (list && list.items.length) odak('list');
          else if (list && list.retry) list.retry();
          return true;
        }
        if (acilir && (a === 'left' || (a === 'up' && cats && cats.index === 0))) return true; // panel açıkken üst menüye/sola çıkılmaz
        return cats ? cats.key(a) : false;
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
      // Afişlerin üst satırında ▲: kategori çipleri
      if (a === 'up' && cipEl && cats) {
        const j = secilenKat ? cipler.findIndex((x) => String(x.id) === String(secilenKat.id)) : -1;
        ci = j >= 0 ? j : 0;
        odak('cips');
        return true;
      }
      if (a === 'right' && kind === 'guide' && infoEl && infoEl.querySelector('.g-body .g-s')) {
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
