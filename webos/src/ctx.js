// Ortak bağlam: depo, ağ, etkin kaynağın veri sağlayıcısı ve ekran yığını.
import { createProvider } from './data.js';
import { saatleriYaz } from './ui.js';
import { luna } from './luna.js';
import * as K from './log.js';

export const ctx = {
  store: null,
  net: null,
  root: null,
  stack: [],
  reg: {}, // ekran adı → kurucu işlev
  _prov: null,
  _provId: '',
};

export function provider() {
  const s = ctx.store.active();
  if (!s) return null;
  if (!ctx._prov || ctx._provId !== s.id) {
    ctx._prov = createProvider(s, ctx.net);
    ctx._provId = s.id;
    K.bilgi('Kaynak: ' + s.name + ' (' + s.type + ')');
  }
  return ctx._prov;
}
export function sifirlaSaglayici() {
  ctx._prov = null;
  ctx._provId = '';
}

// Kaynağı doğrular (giriş yapılabiliyor mu) ve ekler; olmazsa hata fırlatır.
// Elle ekleme ve telefondan aktarma aynı yolu kullanır.
export async function kaynakEkle(src) {
  const p = createProvider(src, ctx.net);
  const r = await p.auth();
  if (!r.ok) throw new Error(r.reason || 'Doğrulanamadı');
  const kaydedilen = ctx.store.addSource(src);
  sifirlaSaglayici();
  K.bilgi('Kaynak eklendi: ' + kaydedilen.name);
  return kaydedilen;
}

const ust = () => ctx.stack[ctx.stack.length - 1];

// Üst çubuğun odak durumu. Çubuktaki her düğme data-ub kimliği taşır: eski çubukta "geri" ve (varsa) "ara"; bölüm ekranlarının
// üst menüsünde (ustmenu.js) sekmeler (home, live, movie…) ve sağdaki ara / kumanda / ayar. Ekranın üst kenarında ▲ ile çubuğa çıkılır,
// ▼ ile içeriğe dönülür. geri.dugme: odaktaki düğmenin kimliği.
export const geri = { odak: false, dugme: 'geri' };
const ubDugumleri = (t) => (t && t.el && t.el.querySelectorAll ? t.el.querySelectorAll('.top [data-ub]') : []);
// Üstteki ekranın çubuğundaki düğme kimlikleri, soldan sağa
export function ustDugmeler() {
  const l = ubDugumleri(ust());
  const r = [];
  for (let i = 0; i < l.length; i++) r.push(l[i].getAttribute('data-ub'));
  return r;
}
// Odak çubuğa çıkınca içeriğin odak sınıfları (.on/.on2) geçici kalkar, inince geri gelir: aynı anda iki yerde odak görünmez.
// Ekran bunu kendisi yapıyorsa ustGir() / ustCik() sağlar (örn. sekmeyle açılan bölümde liste sonradan yüklenince vurgulanmasın).
// Ekran içeriğini odak dönünce yeniden çizmesi gerekiyorsa (çizim çubuktayken değiştiyse) odakDon() işlevi sağlar.
let gizlenen = [];
function icerikOdaginiSakla(t) {
  const l = t && t.el && t.el.querySelectorAll ? t.el.querySelectorAll('.on, .on2') : [];
  for (let i = 0; i < l.length; i++) {
    const e = l[i];
    if (e.getAttribute && e.getAttribute('data-ub') != null) continue;
    if (e.classList.contains('on')) { e.classList.remove('on'); gizlenen.push([e, 'on']); }
    if (e.classList.contains('on2')) { e.classList.remove('on2'); gizlenen.push([e, 'on2']); }
  }
}
function icerikOdaginiGeriVer(t) {
  const l = gizlenen;
  gizlenen = [];
  for (let i = 0; i < l.length; i++) if (!t || !t.el || !t.el.contains || t.el.contains(l[i][0])) l[i][0].classList.add(l[i][1]); // yeniden çizilen düğümler atlanır
}
// ac: çubuğa çık (dugme: odaklanacak düğme; verilmezse bulunulan sekme, o da yoksa ilk düğme) · ac false: içeriğe dön.
// Çubuğu olmayan ekranda false döner.
export function geriOdakla(ac, dugme) {
  const t = ust();
  const l = ubDugumleri(t);
  const idi = geri.odak;
  geri.odak = false;
  geri.dugme = 'geri';
  if (!l.length) {
    icerikOdaginiGeriVer(t);
    return false;
  }
  let hedef = '';
  if (ac) {
    const ids = [];
    for (let i = 0; i < l.length; i++) ids.push(l[i].getAttribute('data-ub'));
    if (dugme && ids.indexOf(dugme) >= 0) hedef = dugme;
    else {
      const c = t.el.querySelector('.top .cur[data-ub]');
      hedef = c ? c.getAttribute('data-ub') : ids[0];
    }
  }
  geri.odak = !!ac;
  geri.dugme = hedef || 'geri';
  if (ac) {
    if (t.ustGir) t.ustGir();
    else icerikOdaginiSakla(t);
  } else if (t.ustCik) t.ustCik();
  else icerikOdaginiGeriVer(t);
  for (let i = 0; i < l.length; i++) {
    if (ac && l[i].getAttribute('data-ub') === hedef) l[i].classList.add('on');
    else l[i].classList.remove('on');
  }
  if (idi && !ac && t.odakDon) t.odakDon();
  return true;
}
// Üst çubukta Ara düğmesi var mı (ekran adına bakmadan, çizime göre)
export function araVar() {
  return ustDugmeler().indexOf('ara') >= 0;
}

export function push(ekran) {
  geriOdakla(false);
  const t = ust();
  if (t) {
    if (t.onHide) t.onHide();
    t.el.style.display = 'none';
  }
  ctx.stack.push(ekran);
  ctx.root.appendChild(ekran.el);
  saatleriYaz();
  if (ekran.onShow) ekran.onShow();
}

export function pop() {
  if (ctx.stack.length <= 1) return false;
  geriOdakla(false);
  const e = ctx.stack.pop();
  if (e.onHide) e.onHide();
  if (e.destroy) e.destroy();
  ctx.root.removeChild(e.el);
  const t = ust();
  if (t) {
    t.el.style.display = '';
    if (t.onShow) t.onShow();
  }
  return true;
}

export function open(ad, arg) {
  if (!ctx.reg[ad]) throw new Error('Ekran yok: ' + ad);
  const e = ctx.reg[ad](arg);
  e.acilis = { ad, arg }; // fragmandan dönüşte ekranı yeniden kurmak için (donus.js)
  push(e);
}

// Üst menüden bölüm değiştirme: üstteki ekranın yerine yenisi konur (geri tuşu aynı yere döner; yığın şişmez).
// Alttaki ekran zaten gizli ve onHide almıştı: yeniden gösterilmez.
// ek: yalnız kurucuya giden geçici seçenekler (kayıtlı açılış verisine, yani fragmandan dönüşe girmez)
export function degistir(ad, arg, ek) {
  if (!ctx.reg[ad]) throw new Error('Ekran yok: ' + ad);
  if (ctx.stack.length <= 1) return open(ad, arg);
  geriOdakla(false);
  const eski = ctx.stack.pop();
  if (eski.onHide) eski.onHide();
  if (eski.destroy) eski.destroy();
  if (eski.el.parentNode) eski.el.parentNode.removeChild(eski.el);
  let kurucuArg = arg;
  if (ek) {
    kurucuArg = {};
    for (const k in arg) kurucuArg[k] = arg[k];
    for (const k in ek) kurucuArg[k] = ek[k];
  }
  const e = ctx.reg[ad](kurucuArg);
  e.acilis = { ad, arg };
  ctx.stack.push(e);
  ctx.root.appendChild(e.el);
  saatleriYaz();
  if (e.onShow) e.onShow();
}

// Yığını tek ekrana indir (örn. kaynak değişince ana sayfaya dön)
export function resetTo(ad, arg) {
  geriOdakla(false);
  while (ctx.stack.length) {
    const e = ctx.stack.pop();
    if (e.onHide) e.onHide();
    if (e.destroy) e.destroy();
    if (e.el.parentNode) e.el.parentNode.removeChild(e.el);
  }
  open(ad, arg);
}

export const top = ust;

// Uygulamadan çıkış. TV yazılımına göre işe yarayan yol değiştiği için sırayla denenir:
// platformBack → window.close → (hâlâ açıksak) TV ana ekranını açma.
export function cikis() {
  let yontem = 'yok';
  try {
    if (window.PalmSystem && window.PalmSystem.platformBack) {
      window.PalmSystem.platformBack();
      yontem = 'platformBack';
    }
  } catch (e) {
    K.hata(e);
  }
  K.bilgi('Çıkış istendi (' + yontem + ')');
  setTimeout(() => {
    try {
      window.close();
    } catch (e) {
      /* yoksay */
    }
  }, 250);
  setTimeout(() => {
    // Buraya gelindiyse uygulama kapanmamıştır; en azından TV ana ekranına dön
    K.uyar('Uygulama kapanmadı; ana ekran açılıyor');
    luna('luna://com.webos.applicationManager/launch', { id: 'com.webos.app.home' }, 5000).catch((e) => K.hata(e));
  }, 1000);
}

export const ikon = {
  telefon: '<svg viewBox="0 0 24 24"><path d="M17 1.01L7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14z"/></svg>',
  tv: '<svg viewBox="0 0 24 24"><path d="M21 3H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5v2h8v-2h5a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 14H3V5h18v12z"/></svg>',
  film: '<svg viewBox="0 0 24 24"><path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V4h-4z"/></svg>',
  dizi: '<svg viewBox="0 0 24 24"><path d="M4 6H2v14a2 2 0 0 0 2 2h14v-2H4V6zm16-4H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-8 12.5v-9l6 4.5-6 4.5z"/></svg>',
  klasor: '<svg viewBox="0 0 24 24"><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z"/></svg>',
  yildiz: '<svg viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>',
  gecmis: '<svg viewBox="0 0 24 24"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></svg>',
  ara: '<svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>',
  rehber: '<svg viewBox="0 0 24 24"><path d="M17 10H7v2h10v-2zm2-7h-1V1h-2v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V8h14v11zm-5-5H7v2h7v-2z"/></svg>',
  ayar: '<svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z"/></svg>',
  oynat: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  duraklat: '<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>',
  geri10: '<svg viewBox="0 0 24 24"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z"/></svg>',
  ileri10: '<svg viewBox="0 0 24 24"><path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"/></svg>',
  sonraki: '<svg viewBox="0 0 24 24"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>',
  onceki: '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>',
  liste: '<svg viewBox="0 0 24 24"><path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/></svg>',
  ses: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
  altyazi: '<svg viewBox="0 0 24 24"><path d="M19 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1c0 .55-.45 1-1 1H7c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1zm7 0h-1.5v-.5h-2v3h2V13H18v1c0 .55-.45 1-1 1h-3c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1z"/></svg>',
  klasorEkle: '<svg viewBox="0 0 24 24"><path d="M20 6h-8l-2-2H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z"/></svg>',
  ev: '<svg viewBox="0 0 24 24"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>',
  sira: '<svg viewBox="0 0 24 24"><path d="M16 17.01V10h-2v7.01h-3L15 21l4-3.99h-3zM9 3L5 6.99h3V14h2V6.99h3L9 3z"/></svg>',
  izgara: '<svg viewBox="0 0 24 24"><path d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm8-2h8v8h-8v-8zm2 2v4h4v-4h-4z"/></svg>',
  palet: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>',
  ekran: '<svg viewBox="0 0 24 24"><path d="M19 12h-2v3h-3v2h5v-5zM7 9h3V7H5v5h2V9zm14-6H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16.01H3V4.99h18v14.02z"/></svg>',
  senkron: '<svg viewBox="0 0 24 24"><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0 0 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 0 0 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg>',
  diger: '<svg viewBox="0 0 24 24"><path d="M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>',
  bilgi: '<svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>',
  uyku: '<svg viewBox="0 0 24 24"><path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z"/></svg>',
  bicim: '<svg viewBox="0 0 24 24"><path d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z"/></svg>',
  kayit: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 16a6 6 0 1 1 0-12 6 6 0 0 1 0 12z"/><circle cx="12" cy="12" r="4"/></svg>',
  geriOk: '<svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>',
};

// Üst çubuk: solda "‹ Geri" düğmesi ve başlık (kök ekranda düğme yok), sağda (isteğe bağlı) "Ara" düğmesi, kaynak adı ve saat
export function ustCubuk(baslik, alt, kok, ara) {
  return '<div class="top"><div class="top-l">' + (kok ? '' : '<div class="top-back" data-geri="1" data-ub="geri">‹ Geri</div>') + '<h1>' + baslik + '</h1></div><div class="top-r">' + (ara ? '<div class="top-ara" data-ara="1" data-ub="ara">' + ikon.ara + '<span>Ara</span></div>' : '') + (alt ? '<span class="top-src">' + alt + '</span>' : '') + '<span class="clock"></span></div></div>';
}
