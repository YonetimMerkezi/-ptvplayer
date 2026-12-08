// Üst menü: bölüm ekranlarının (Canlı TV, Filmler, Diziler, Rehber, Favoriler) ortak üst çubuğu. Soldaki menünün yerini aldı.
// Bölüm ekranlarında solda logolu Zevora (Ana sayfa düğmesi) · ortada büyük, eşit genişlikte bölüm sekmeleri · sağda Listeler, Ara,
// Kumanda, Ayarlar ve saat. Ana sayfada sekme yoktur (karolar zaten menü): solda logo, Zevora ve açık liste, tam ortada tarih ve saat,
// sağda aynı düğmeler.
// Kumanda: bölüm ekranında Geri (ekranın kendi işi yoksa) ya da içeriğin üst kenarında ▲ ile çubuğa çıkılır (odak bulunulan sekmede) ·
// ◀▶ sekmeler ve sağdaki düğmeler arasında gezer · OK seçer (sekme o bölümü açar ve odak içeriğe iner) · ▼ içeriğe iner · Geri ana sayfaya döner.
// Odak durumu ve çizim ctx.js'teki ortak üst çubuk odağıyla (geri / geriOdakla) yönetilir: düğmeler data-ub kimliği taşır.
import { ctx, ikon, open, pop, top, degistir, geri, geriOdakla, ustDugmeler } from './ctx.js';
import { KAROLAR } from './bolumler.js';
import { esc } from './ui.js';

// Sekmeler: bölümler (KAROLAR'daki ekran ve açılış bilgisiyle). Ana sayfaya soldaki Zevora düğmesi döner.
const BOLUM = ['live', 'movie', 'series', 'guide', 'favs'];
export const SEKMELER = BOLUM.map((id) => KAROLAR.filter((k) => k.id === id)[0]);
// Sağdaki düğmeler: kimlik, ad, simge
export const DUGMELER = [
  { id: 'liste', ad: 'Listeler', ic: ikon.liste },
  { id: 'ara', ad: 'Ara', ic: ikon.ara },
  { id: 'kumanda', ad: 'Kumanda', ic: ikon.telefon },
  { id: 'ayar', ad: 'Ayarlar', ic: ikon.ayar },
];

// Sağdaki düğmelerin açtığı ekranlar (Ara ayrı: ekranın kapsamına göre arar)
const ACILAN = { liste: 'sources', kumanda: 'telefonkumanda', ayar: 'settings' };

const sekme = (id) => SEKMELER.filter((s) => s.id === id)[0] || null;
const bolumMu = (id) => BOLUM.indexOf(id) >= 0;
// Ekranda bölüm sekmeleri var mı (ana sayfa, arama, ayarlar gibi ekranlarda yok): Geri önce üst menüye çıkar
export const sekmeliMi = (t) => !!(t && t.el && t.el.querySelector && t.el.querySelector('.um-nav'));

// Uygulama logosu (Z işareti, saydam zeminli; uygulama paketindeki logo-z.png)
const LOGO = '<img class="um-z" src="logo-z.png" alt="">';

// Üst çubuğun HTML'i. aktif: bulunulan bölümün kimliği (yoksa hiçbir sekme seçili değil). sekmesiz: ana sayfa (ortada sekme yok)
export function ustMenu(aktif, { sekmesiz = false } = {}) {
  const src = ctx.store && ctx.store.active ? ctx.store.active() : null;
  let h = '<div class="top um' + (sekmesiz ? '' : ' sk') + '"><div class="um-l">';
  if (sekmesiz) h += LOGO + '<b class="um-logo">Zevora</b>' + (src ? '<span class="top-src">' + esc(src.name) + '</span>' : '') + '</div><div class="um-c" translate="no"><span class="tarih"></span><b class="clock"></b></div>';
  else h += '<div class="um-h" data-ub="home">' + LOGO + '<b class="um-logo">Zevora</b><span class="um-e"><i>Ana sayfa</i></span></div></div>';
  if (!sekmesiz) {
    h += '<div class="um-nav">';
    for (let i = 0; i < SEKMELER.length; i++) {
      const s = SEKMELER[i];
      h += '<div class="um-t' + (s.id === aktif ? ' cur' : '') + '" data-ub="' + s.id + '">' + s.kisa + '</div>';
    }
    h += '</div>';
  }
  h += '<div class="um-r">';
  for (let i = 0; i < DUGMELER.length; i++) {
    const d = DUGMELER[i];
    h += '<div class="um-b" data-ub="' + d.id + '">' + d.ic + '<span class="um-e"><i>' + d.ad + '</i></span></div>';
  }
  return h + (sekmesiz ? '' : '<span class="clock"></span>') + '</div></div>';
}

// Bulunulan ekranın sekmesi (çubukta "cur" olan)
function aktifSekme(t) {
  const e = t && t.el && t.el.querySelector ? t.el.querySelector('.um-t.cur') : null;
  return e ? e.getAttribute('data-ub') : '';
}

// Bölüme geç: üstteki ekranın yerine o bölüm konur, odak içeriğe iner (Filmler/Diziler kategori kartlarıyla açılır)
export function sekmeyeGec(id) {
  const s = sekme(id);
  if (!s || !bolumMu(id)) return;
  if (aktifSekme(top()) !== id) degistir(s.ekran[0], s.ekran[1]);
  geriOdakla(false);
}

// Ana sayfaya dön (bölümler ana sayfanın üstünde açılır)
function anaSayfa() {
  geriOdakla(false);
  while (top() && top().name !== 'home' && pop()) {
    /* yığın ana sayfaya iner */
  }
}

// Çubuktaki bir düğme seçildi (OK ya da tıklama)
export function ustSec(t, id, { geriGit, araAc }) {
  if (id === 'geri') {
    geriOdakla(false);
    return geriGit();
  }
  if (id === 'ara') {
    geriOdakla(false);
    return araAc(t);
  }
  if (ACILAN[id]) {
    geriOdakla(false);
    return open(ACILAN[id]);
  }
  if (id === 'home') return anaSayfa();
  if (bolumMu(id)) sekmeyeGec(id);
}

// Odak çubuktayken tuşlar (app.js çağırır). true: tüketildi
export function ustKey(t, a, yollar) {
  if (!geri.odak) return false;
  const ids = ustDugmeler();
  const i = ids.indexOf(geri.dugme);
  if (a === 'left' || a === 'right') {
    const n = i + (a === 'right' ? 1 : -1);
    if (n < 0 || n >= ids.length) return true;
    geriOdakla(true, ids[n]); // yalnız vurgu gezer; sekme OK ile açılır
    return true;
  }
  if (a === 'up') return true;
  if (a === 'down') {
    geriOdakla(false);
    return true;
  }
  if (a === 'ok') {
    ustSec(t, geri.dugme, yollar);
    return true;
  }
  if (a === 'back') {
    geriOdakla(false);
    yollar.geriGit();
    return true;
  }
  // Diğer tuşlar (renkli tuşlar vb.): odak içeriğe döner, tuş ekrana gider
  geriOdakla(false);
  return false;
}
