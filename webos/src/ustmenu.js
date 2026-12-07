// Üst menü: bölüm ekranlarının (Canlı TV, Filmler, Diziler, Rehber, Spor, Favoriler) ortak üst çubuğu. Soldaki menünün yerini aldı.
// Solda Zevora ve açık liste · ortada eşit genişlikte bölüm sekmeleri (tam ortada) · sağda Ara, Kumanda, Ayarlar ve saat.
// Ana sayfada sekme yoktur (karolar zaten menü); sağ üst köşe orada da aynıdır.
// Kumanda: içeriğin üst kenarında ▲ ile çubuğa çıkılır (odak bulunulan sekmede) · ◀▶ sekmeler ve sağdaki düğmeler arasında gezer;
// bir bölüm sekmesinde kısa süre durulunca o bölüm açılır (odak çubukta kalır) · OK seçer (bölümde: içeriğe iner) · ▼ içeriğe iner · Geri ana sayfaya döner.
// Odak durumu ve çizim ctx.js'teki ortak üst çubuk odağıyla (geri / geriOdakla) yönetilir: düğmeler data-ub kimliği taşır.
import { ctx, ikon, open, pop, top, degistir, geri, geriOdakla, ustDugmeler } from './ctx.js';
import { KAROLAR } from './bolumler.js';
import { esc } from './ui.js';

// Sekmeler: Ana sayfa + bölümler (KAROLAR'daki ekran ve açılış bilgisiyle)
const BOLUM = ['live', 'movie', 'series', 'guide', 'spor', 'favs'];
export const SEKMELER = [{ id: 'home', kisa: 'Ana sayfa' }].concat(BOLUM.map((id) => KAROLAR.filter((k) => k.id === id)[0]));
// Sağdaki düğmeler: kimlik, ad, simge
export const DUGMELER = [
  { id: 'ara', ad: 'Ara', ic: ikon.ara },
  { id: 'kumanda', ad: 'Kumanda', ic: ikon.telefon },
  { id: 'ayar', ad: 'Ayarlar', ic: ikon.ayar },
];
// Sekmede bu kadar durulunca bölüm açılır: hızlı geçerken her sekmede ekran kurulmaz (eski TV'de her kurulum tuşları geciktirir)
export const SEKME_BEKLE_MS = 450;

const sekme = (id) => SEKMELER.filter((s) => s.id === id)[0] || null;
const bolumMu = (id) => BOLUM.indexOf(id) >= 0;

// Üst çubuğun HTML'i. aktif: bulunulan bölümün kimliği (yoksa hiçbir sekme seçili değil). sekmesiz: ana sayfa (ortada sekme yok)
export function ustMenu(aktif, { sekmesiz = false } = {}) {
  const src = ctx.store && ctx.store.active ? ctx.store.active() : null;
  let h = '<div class="top um"><div class="um-l"><b class="um-logo">Zevora</b>' + (src ? '<span class="top-src">' + esc(src.name) + '</span>' : '') + '</div>';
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
  return h + '<span class="clock"></span></div></div>';
}

let sekmeT = 0;
const bekleyeniBirak = () => {
  clearTimeout(sekmeT);
  sekmeT = 0;
};

// Bulunulan ekranın sekmesi (çubukta "cur" olan)
function aktifSekme(t) {
  const e = t && t.el && t.el.querySelector ? t.el.querySelector('.um-t.cur') : null;
  return e ? e.getAttribute('data-ub') : '';
}

// Bölüme geç: üstteki ekranın yerine o bölüm konur. icerige: odak içeriğe iner; değilse çubukta, o sekmede kalır
export function sekmeyeGec(id, icerige) {
  bekleyeniBirak();
  const s = sekme(id);
  if (!s || !bolumMu(id)) return;
  if (aktifSekme(top()) !== id) degistir(s.ekran[0], s.ekran[1]);
  if (!icerige) geriOdakla(true, id);
  else geriOdakla(false);
}

// Ana sayfaya dön (bölümler ana sayfanın üstünde açılır)
function anaSayfa() {
  bekleyeniBirak();
  geriOdakla(false);
  while (top() && top().name !== 'home' && pop()) {
    /* yığın ana sayfaya iner */
  }
}

// Çubuktaki bir düğme seçildi (OK ya da tıklama)
export function ustSec(t, id, { geriGit, araAc }) {
  bekleyeniBirak();
  if (id === 'geri') {
    geriOdakla(false);
    return geriGit();
  }
  if (id === 'ara') {
    geriOdakla(false);
    return araAc(t);
  }
  if (id === 'kumanda' || id === 'ayar') {
    geriOdakla(false);
    return open(id === 'ayar' ? 'settings' : 'telefonkumanda');
  }
  if (id === 'home') return anaSayfa();
  if (bolumMu(id)) sekmeyeGec(id, true);
}

// Odak çubuktayken tuşlar (app.js çağırır). true: tüketildi
export function ustKey(t, a, yollar) {
  if (!geri.odak) return false;
  const ids = ustDugmeler();
  const i = ids.indexOf(geri.dugme);
  if (a === 'left' || a === 'right') {
    const n = i + (a === 'right' ? 1 : -1);
    if (n < 0 || n >= ids.length) return true;
    const id = ids[n];
    geriOdakla(true, id);
    bekleyeniBirak();
    // Bölüm sekmesinde durulunca o bölüm açılır; Ana sayfa ve sağdaki düğmeler yalnız OK ile
    if (bolumMu(id) && id !== aktifSekme(t)) sekmeT = setTimeout(() => sekmeyeGec(id, false), SEKME_BEKLE_MS);
    return true;
  }
  if (a === 'up') return true;
  if (a === 'down') {
    // Henüz açılmamış bir sekmedeyken ▼: önce o bölüm açılır, odak içeriğine iner
    if (sekmeT && bolumMu(geri.dugme)) sekmeyeGec(geri.dugme, true);
    else {
      bekleyeniBirak();
      geriOdakla(false);
    }
    return true;
  }
  if (a === 'ok') {
    ustSec(t, geri.dugme, yollar);
    return true;
  }
  if (a === 'back') {
    bekleyeniBirak();
    geriOdakla(false);
    yollar.geriGit();
    return true;
  }
  // Diğer tuşlar (renkli tuşlar vb.): odak içeriğe döner, tuş ekrana gider
  bekleyeniBirak();
  geriOdakla(false);
  return false;
}
