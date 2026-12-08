// Açılış, ekran kaydı, tuş dağıtıcı (uzaktan kumanda) ve saat.
import { ctx, open, pop, top, cikis, geriOdakla } from './ctx.js';
import { ustKey, ustSec, sekmeliMi } from './ustmenu.js';
import { createStore, bellekDepo } from './store.js';
import { createNet } from './net.js';
import { varlik } from './luna.js';
import { actionOfEvent } from './keys.js';
import { saatleriYaz, toast, enYakin, boyutla } from './ui.js';
import { temaUygula, VARSAYILAN_TEMA } from './tema.js';
import * as K from './log.js';
import { resimYedegiKur } from './resim.js';
import { baslat as donukluguIzle } from './donukluk.js';
import { homeScreen } from './screens/home.js';
import { addSourceScreen } from './screens/addsource.js';
import { browseScreen } from './screens/browse.js';
import { detailScreen } from './screens/detail.js';
import { searchScreen } from './screens/search.js';
import { settingsScreen, sourcesScreen, logScreen, aboutScreen } from './screens/settings.js';
import { playerScreen } from './screens/player.js';
import { transferScreen } from './screens/transfer.js';
import { temaScreen } from './screens/tema.js';
import { kumandaScreen } from './screens/kumanda.js';
import { tusTestiScreen } from './screens/tustesti.js';
import { fragmanTestiScreen } from './screens/fragmantesti.js';
import { adScreen } from './screens/ad.js';
import { ayarKaynagi, donusKaynagi, qrKaynagi, VARSAYILAN_BICIM, VARSAYILAN_YOL } from './fragman.js';
import { donusHazirla, donusUygula, bekciyiDurdur, acilisParametreleri } from './donus.js';
import { fragmanQrScreen } from './screens/fragmanqr.js';
import { telefonKumandaScreen } from './screens/telefonkumanda.js';
import { telefonuBaslat } from './telefon.js';
import { guncelleScreen } from './screens/guncelle.js';
import { otomatikDenetle, guncellemeSonrasi } from './guncelle.js';
import { MAGAZA } from './version.js';
import { dilKur } from './dil.js';
import { hoverBagla } from './vurgu.js';

const UZUN_BASMA_MS = 650;

function depoSec() {
  try {
    const d = window.localStorage;
    d.setItem('iptv.t', '1');
    d.removeItem('iptv.t');
    return d;
  } catch (e) {
    K.uyar('Kalıcı depo yok: ayarlar yalnız bu oturumda tutulur');
    return bellekDepo();
  }
}

const yaziOlcegi = () => Number(ctx.store.setting('fontScale', '1')) || 1;


// Basılı tutulan yön tuşu: TV saniyede ~30 tekrar gönderir. Bir adım ekrana çizilmeden sonraki tekrarlar işlenirse kuyruk birikir: odak takılarak
// ilerler, tuş bırakılınca da kaymaya devam eder (zayıf TV'lerde "dolaşımda takılma"). Önceki adım çizilene (bir sonraki kare) dek gelen tekrarlar
// atılır; tek tek basışlar ve OK/Geri hiç atılmaz.
const YON = { up: 1, down: 1, left: 1, right: 1 };
const sonrakiKare = (f) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(f) : setTimeout(f, 16));
export function tuslariBagla(doc, { kare = sonrakiKare } = {}) {
  let kareBekliyor = false;
  let okAsagida = false;
  let okUzun = false;
  let okT = 0;
  let geriBasildi = false; // Geri için keydown görüldü mü (bazı yazılımlarda yalnız keyup gelir)
  let sonKokGeri = 0;
  let izSayac = 0;

  // Odaktaki yazı alanı; yalnız üstteki ekranın içindeyse sayılır. Eski TV'de ekran gizlenince odak alttaki ekranın alanında kalıyor,
  // tuşlar (Geri dahil) o görünmez alana gidip hiçbir şey olmuyordu: böyle bir alanın odağı bırakılır.
  const aktifGiris = () => {
    const a = doc.activeElement;
    if (!a || (a.tagName !== 'INPUT' && a.tagName !== 'TEXTAREA')) return null;
    const t = top();
    if (t && t.el && t.el.contains && !t.el.contains(a)) {
      if (a.blur) a.blur();
      return null;
    }
    return a;
  };
  // Geri ve tanınmayan tuşların kodu Hata kaydına yazılır: TV'nin ne gönderdiği ekrandan okunabilsin
  const iz = (tur, e, a) => {
    if (izSayac >= 60 || aktifGiris()) return;
    if (a && a !== 'back') return;
    izSayac++;
    K.bilgi('Tuş ' + tur + ' ' + e.keyCode + (a ? ' → ' + a : ' (tanımsız)'));
  };
  // Kök ekranda Geri: kazara çıkmasın diye iki kez basılması istenir
  const kokGeri = () => {
    const s = Date.now();
    if (sonKokGeri && s - sonKokGeri < 2500) {
      sonKokGeri = 0;
      cikis();
      return;
    }
    sonKokGeri = s;
    toast('Çıkmak için Geri tuşuna tekrar basın');
  };
  const geriGit = () => {
    if (!pop()) kokGeri();
  };
  // Üst çubuktaki Ara düğmesi: ekran kapsamı biliyorsa (Filmler → yalnız filmler) ona göre, yoksa tüm katalogda arar
  const araAc = (t) => {
    if (t && t.araAc) t.araAc();
    else open('search');
  };
  const yollar = { geriGit: () => geriGit(), araAc: (t) => araAc(t) };
  const gonder = (t, a) => {
    if (!t) return;
    // Odak üst çubukta (eski çubukta Geri/Ara, bölüm ekranlarında üst menü): ◀▶ gezer, OK seçer, ▼ içeriğe iner, Geri geri döner
    if (ustKey(t, a, yollar)) return;
    let tuketildi = false;
    try {
      tuketildi = t.onKey ? !!t.onKey(a) : false;
    } catch (e) {
      K.hata(e);
    }
    if (tuketildi) return;
    // Ekranın üst kenarında ▲: odak üst çubuğa çıkar (bölüm ekranlarında bulunulan sekmeye)
    if (a === 'up' && t.name !== 'player' && geriOdakla(true)) return;
    // Bölüm ekranında Geri önce üst menüye çıkar (bölümler arası geçiş tek tuş uzakta); orada Geri ana sayfaya döner
    if (a === 'back' && sekmeliMi(t) && geriOdakla(true)) return;
    if (a === 'back') geriGit();
  };
  // keydown gövdesi; Geri keyup ile gelirse aynı yoldan geçirilir
  const isle = (e, a) => {
    const t = top();
    if (!t) return;
    const giris = aktifGiris();
    if (giris) {
      // Ekran klavyesi açıkken harfler girişe gider; yalnız ekranın istediği tuşlar yakalanır
      if (a && t.onInputKey && t.onInputKey(a, e, giris)) e.preventDefault();
      return;
    }
    if (!a) return;
    e.preventDefault();
    if (a === 'back' && e.repeat) return; // tuşa basılı tutmak art arda çıkış sayılmasın
    if (YON[a] && e.repeat) {
      if (kareBekliyor) return;
      kareBekliyor = true;
      kare(() => {
        kareBekliyor = false;
      });
    }
    if (a === 'ok') {
      if (t.longOk) {
        if (!okAsagida) {
          okAsagida = true;
          okUzun = false;
          okT = setTimeout(() => {
            okUzun = true;
            try {
              if (t.onLong) t.onLong();
            } catch (er) {
              K.hata(er);
            }
          }, UZUN_BASMA_MS);
        }
        return;
      }
      if (e.repeat) return;
    }
    gonder(t, a);
  };

  // Yakalama aşamasında dinlenir: hiçbir öğe olayı durduramadan uygulamaya ulaşır
  doc.addEventListener('keydown', (e) => {
    const a = actionOfEvent(e);
    iz('keydown', e, a);
    if (a === 'back') {
      geriBasildi = true;
    }
    isle(e, a);
  }, true);
  // Magic Remote imleci / fare: üst çubuktaki düğmeye (Geri, Ara, sekme, Kumanda, Ayarlar) tıklama
  doc.addEventListener('click', (e) => {
    const d = enYakin(e.target, '.top [data-ub]', doc.documentElement || null);
    if (!d) return;
    ustSec(top(), d.getAttribute('data-ub'), yollar);
  });
  doc.addEventListener('keyup', (e) => {
    const a = actionOfEvent(e);
    if (a === 'back') {
      const gordu = geriBasildi;
      geriBasildi = false;
      if (!gordu) {
        iz('keyup', e, a);
        isle(e, a);
      }
      return;
    }
    if (a !== 'ok' || !okAsagida) return;
    okAsagida = false;
    clearTimeout(okT);
    const uzundu = okUzun;
    okUzun = false;
    if (!uzundu) gonder(top(), 'ok');
  });
}

export function kaydet() {
  ctx.reg = {
    home: homeScreen,
    addsource: addSourceScreen,
    transfer: transferScreen,
    tema: temaScreen,
    kumanda: kumandaScreen,
    tustesti: tusTestiScreen,
    fragmantesti: fragmanTestiScreen,
    fragmanqr: fragmanQrScreen,
    telefonkumanda: telefonKumandaScreen,
    guncelle: MAGAZA ? null : guncelleScreen,
    ad: adScreen,
    browse: browseScreen,
    detail: detailScreen,
    search: searchScreen,
    settings: settingsScreen,
    sources: sourcesScreen,
    log: logScreen,
    about: aboutScreen,
    player: playerScreen,
  };
}

export function start() {
  K.yakala(window);
  donukluguIzle(() => (top() ? top().name : ''));
  ctx.store = createStore(depoSec());
  dilKur(ctx.store);
  ctx.net = createNet({ ayar: () => ctx.store.setting('netMode', 'auto') });
  ctx.root = document.getElementById('app');
  kaydet();
  boyutla(yaziOlcegi());
  window.addEventListener('resize', () => boyutla(yaziOlcegi()));
  ayarKaynagi(() => ({ bicim: ctx.store.setting('ytBicim2', VARSAYILAN_BICIM), kapat: ctx.store.setting('ytKapat', true), ikinci: ctx.store.setting('ytIkinci', false), yol: ctx.store.setting('ytYol', VARSAYILAN_YOL) }));
  qrKaynagi((p) => open('fragmanqr', p));
  donusKaynagi(() => donusHazirla());
  const tema = ctx.store.setting('theme', VARSAYILAN_TEMA);
  // Seçili tema hazır olana kadar açılış perdesi kalır (önbellekteki CSS eşzamanlı uygulanır; yoksa üretilir): ana sayfa önce başka renkte görünmez
  const temaHazir = temaUygula(tema).catch((e) => K.hata(e)); // varsayılan tema da boyanmış CSS ister; kaldırılmış (tek renkli) kayıtlı tema varsayılana döner
  tuslariBagla(document);
  hoverBagla(document); // Magic Remote / telefon imleci üzerine gelince vurgu
  resimYedegiKur(document); // yüklenemeyen logo: servis yedeği, olmazsa gizle (kırık simge görünmez)
  setInterval(saatleriYaz, 15000);
  K.bilgi('Açıldı: ' + window.innerWidth + '×' + window.innerHeight);
  if (ctx.store.active()) {
    open('home');
    // Fragman sayfasından dönüş: kapanmadan önceki ekranlar geri kurulur (kayıt varsa; elle açıldıysa bekçi sessizce durdurulur)
    const dn = donusUygula();
    const bekciAcmadi = dn.kayit && !acilisParametreleri().donus; // fragmandan çıkıldı ama TV servisindeki bekçi uygulamayı açmadı (elle açıldı)
    if (bekciAcmadi) bekciyiDurdur(); // ikinci kez açmasın
    if (dn.donus) {
      K.bilgi('Fragmandan dönüldü: ' + dn.acilan + ' ekran açıldı' + (dn.tani ? ' · ' + dn.tani : ''));
      if (!bekciAcmadi) setTimeout(() => toast('Fragmandan döndünüz', 2500), 600);
    }
    // Açılışta son kanal: en son izlenen canlı kanal doğrudan oynar (Geri ana sayfaya döner)
    if (!dn.donus && ctx.store.setting('autoplay', false)) {
      const son = ctx.store.recents(ctx.store.active().id).filter((r) => r.item && r.item.kind === 'live')[0];
      if (son) open('player', { list: [son.item], index: 0 });
    }
  } else open('addsource', { first: true });
  saatleriYaz();
  const perdeKaldir = () => {
    const b = document.getElementById('boot');
    if (b && b.parentNode) b.parentNode.removeChild(b);
  };
  let perdeBitti = false;
  const perdeBir = () => {
    if (perdeBitti) return;
    perdeBitti = true;
    perdeKaldir();
  };
  temaHazir.then(perdeBir);
  setTimeout(perdeBir, 10000); // tema üretimi aksarsa uygulama yine de açılır
  if (!MAGAZA) {
    guncellemeSonrasi({ store: ctx.store, bildir: (t) => setTimeout(() => toast(t, 4000), 800) });
    setTimeout(() => {
      if (varlik()) otomatikDenetle({ net: ctx.net, store: ctx.store, bildir: (t) => toast(t, 5000) }).catch((e) => K.hata(e)); // arka planda, en çok 12 saatte bir
    }, 25000);
  }
  setTimeout(telefonuBaslat, 1500); // telefon kumandası açık bırakıldıysa sunucu ve yoklama başlar
}

