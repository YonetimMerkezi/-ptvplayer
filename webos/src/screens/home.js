// Ana sayfa: üstte Zevora, açık liste ve sağda Ara · Kumanda · Ayarlar (üst menü, sekmesiz). Altında üç satır ekranı tam doldurur
// (sayfa kaymaz): büyük Canlı TV · Filmler · Diziler karoları; satırı dolduran daha küçük Rehber · Favoriler · Ayarlar;
// en altta canlı yayın, film ve dizilerin bir arada durduğu "Kaldığın yerden devam et". Dışarıdan veri alınmaz.
// Odak: ▲▼ satır değiştirir (boş satır atlanır), ◀▶ satırın içinde gider; en üst satırda ▲ üst çubuğa çıkar.
// "Kaldığın yerden" satırında aynı anda dört kart görünür; fazlası yatayda kayar (yalnız transform: eski TV'de yeniden boyama az).
import { ctx, open } from '../ctx.js';
import { el, esc, enYakin } from '../ui.js';
import { eylemi } from '../kumanda.js';
import { KAROLAR, KUMANDA_KARO, bul } from '../bolumler.js';
import { ustMenu } from '../ustmenu.js';
import { resimOlu } from '../resim.js';

export { KAROLAR, KUMANDA_KARO };

// Büyük karolar ve altlarındaki küçük karolar (Ara ve Kumanda üst çubukta; Ayarlar ikisinde de)
export const BUYUK_KAROLAR = ['live', 'movie', 'series'];
export const KUCUK_KAROLAR = ['guide', 'favs', 'settings'];
export const DEVAM_AZAMI = 10; // "Kaldığın yerden devam et" satırında en çok bu kadar kayıt (sonunda "Tüm geçmiş")
export const BITTI_ORAN = 0.95; // filmin/bölümün bu kadarı izlendiyse bitmiş sayılır, devam satırına girmez
// Satırlar
const BUYUK = 0;
const KUCUK = 1;
const DEVAM = 2;
const renkSinifi = (i) => 'c' + ((i % 8) + 1); // çok renkli temalarda karonun rengi
const TUR = { live: 'Canlı', movie: 'Film', series: 'Dizi', episode: 'Dizi' };
const grup = (k) => (k === 'live' ? 'canli' : k === 'movie' ? 'film' : 'dizi');

const bas = (ad) => String(ad || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('');
const resimHtml = (u, cls) => (u && !resimOlu(u) ? '<img class="' + cls + '" src="' + esc(u) + '" alt="">' : '');

// Devam satırının kayıtları (saf; sınanır): son izlenenler en yeniden eskiye gelir. Bitmiş film/bölümler atlanır; canlı yayın, film
// ve diziler sırayla dönüşümlü dizilir (her türün en yenisi önde): çok kanal izlense de yarım kalan film ve dizi satırda görünür.
export function devamListesi(kayitlar, azami = DEVAM_AZAMI) {
  const gruplar = [];
  const ad = {};
  for (let i = 0; i < kayitlar.length; i++) {
    const r = kayitlar[i];
    const it = r && r.item;
    if (!it || !TUR[it.kind]) continue;
    if (it.kind !== 'live' && r.dur > 0 && r.pos / r.dur >= BITTI_ORAN) continue;
    const g = grup(it.kind);
    if (!ad[g]) {
      ad[g] = [];
      gruplar.push(ad[g]);
    }
    ad[g].push(r);
  }
  const sonuc = [];
  for (let tur = 0; sonuc.length < azami; tur++) {
    let eklendi = false;
    for (let j = 0; j < gruplar.length && sonuc.length < azami; j++) {
      if (tur < gruplar[j].length) {
        sonuc.push(gruplar[j][tur]);
        eklendi = true;
      }
    }
    if (!eklendi) break;
  }
  return sonuc;
}

// "Kaldığın yerden devam et" kartı (saf; sınanır): son izlenen kaydı → HTML
export function devamKarti(r, i) {
  const it = r.item || {};
  const yuzde = r.dur > 0 ? Math.min(100, Math.round((r.pos / r.dur) * 100)) : 0;
  const tur = TUR[it.kind] || '';
  return (
    '<div class="hm-k dv" data-r="2" data-i="' + i + '"><span class="hk-im"><b>' + esc(bas(it.name)) + '</b>' + resimHtml(it.logo, 'hk-img') + '</span>' +
    '<span class="hk-tx"><b>' + esc(it.name || '') + '</b><em>' + tur + (yuzde && it.kind !== 'live' ? ' · %' + yuzde : '') + '</em>' +
    (yuzde && it.kind !== 'live' ? '<i class="hk-bar"><i style="width:' + yuzde + '%"></i></i>' : '') + '</span></div>'
  );
}

const karoHtml = (ids, satir, sinif, kaydir) =>
  ids
    .map((id, i) => {
      const k = bul(id);
      return '<div class="tile ' + sinif + ' ' + renkSinifi(i + kaydir) + '" data-r="' + satir + '" data-i="' + i + '"><i class="ic">' + k.ic + '</i><span>' + k.kisa + '</span></div>';
    })
    .join('');

export function homeScreen() {
  const kok = el('div', 'screen home');
  kok.innerHTML =
    ustMenu(null, { sekmesiz: true }) +
    '<div class="hm"><div class="hm-in">' +
    '<div class="hm-c">' + karoHtml(BUYUK_KAROLAR, BUYUK, 'hc', 0) + '</div>' +
    '<div class="hm-b">' + karoHtml(KUCUK_KAROLAR, KUCUK, 'hs', 3) + '</div>' +
    '<div class="hm-s" id="hm-s1"><div class="hm-t"><b>Kaldığın yerden devam et</b></div><div class="hm-sr"><div class="hm-si" id="hm-dv"></div></div></div>' +
    '</div></div><div class="hint">Gezin: ▲▼◀▶ · Seç: OK · En üstte ▲: Listeler · Ara · Kumanda · Ayarlar · Çıkış: Geri ×2</div>';

  const buyukler = kok.querySelectorAll('.hc');
  const kucukler = kok.querySelectorAll('.hs');
  const devamS = kok.querySelector('#hm-s1');
  const devamIc = kok.querySelector('#hm-dv');
  let devam = []; // devam satırının kayıtları (+ sonda "Tüm geçmiş" kartı)
  let devamKartlari = [];
  let r = BUYUK; // odaktaki satır
  const c = [0, 0, 0]; // her satırda son odak sütunu

  const adet = (satir) => (satir === BUYUK ? BUYUK_KAROLAR.length : satir === KUCUK ? KUCUK_KAROLAR.length : devamKartlari.length);

  const tasi = (e, x) => {
    const tr = 'translate(' + -Math.round(x) + 'px,0)';
    e.style.webkitTransform = tr;
    e.style.transform = tr;
  };
  // Devam şeridi: kartlar dörder görünür; seçili kart görünür alanın dışına çıkınca şerit bir kart kayar
  let ilkGorunen = 0;
  const seritKaydir = () => {
    const n = devamKartlari.length;
    if (!n) return;
    const i = c[DEVAM];
    if (i < ilkGorunen) ilkGorunen = i;
    else if (i > ilkGorunen + 3) ilkGorunen = i - 3;
    ilkGorunen = Math.max(0, Math.min(ilkGorunen, Math.max(0, n - 4)));
    const k = devamKartlari[ilkGorunen];
    tasi(devamIc, k && k.offsetLeft !== undefined ? k.offsetLeft : 0);
  };

  const isaretle = () => {
    for (let i = 0; i < buyukler.length; i++) buyukler[i].className = 'tile hc ' + renkSinifi(i) + (r === BUYUK && c[BUYUK] === i ? ' on' : '');
    for (let i = 0; i < kucukler.length; i++) kucukler[i].className = 'tile hs ' + renkSinifi(i + 3) + (r === KUCUK && c[KUCUK] === i ? ' on' : '');
    for (let i = 0; i < devamKartlari.length; i++) devamKartlari[i].classList.toggle('on', r === DEVAM && c[DEVAM] === i);
    seritKaydir();
  };

  // Son izlenenler her gösterilişte yeniden okunur (oynatıcıdan dönünce değişmiş olabilir)
  const satirlariCiz = () => {
    const src = ctx.store.active();
    devam = src ? devamListesi(ctx.store.recents(src.id)) : [];
    devamIc.innerHTML = devam.map(devamKarti).join('') + (devam.length ? '<div class="hm-k dv hk-all" data-r="2" data-i="' + devam.length + '"><span>Tüm geçmiş</span></div>' : '');
    devamKartlari = devamIc.querySelectorAll('.hm-k');
    devamS.style.display = devam.length ? '' : 'none'; // satır yoksa karolar boşluğu doldurur
    if (c[DEVAM] >= adet(DEVAM)) c[DEVAM] = Math.max(0, adet(DEVAM) - 1);
    ilkGorunen = 0;
    tasi(devamIc, 0);
    if (r === DEVAM && !adet(DEVAM)) r = BUYUK;
    // Resmi yüklenemeyen logo gizlenir: baş harfler görünür
    const imgs = kok.querySelectorAll('.hk-img');
    for (let i = 0; i < imgs.length; i++) imgs[i].onerror = function () { this.style.display = 'none'; };
  };

  const ac = (satir, i) => {
    if (satir === DEVAM) {
      if (i >= devam.length) return open('browse', { kind: 'recents' }); // "Tüm geçmiş"
      const o = devam[i].item;
      if (o.kind === 'live') {
        const tum = devam.filter((x) => x.item.kind === 'live').map((x) => x.item);
        open('player', { list: tum, index: Math.max(0, tum.findIndex((x) => x.id === o.id)) });
      } else if (o.kind === 'movie' || o.kind === 'series') open('detail', { item: o });
      else if (o.kind === 'episode') open('player', { list: [o], index: 0 });
      return;
    }
    const k = bul((satir === BUYUK ? BUYUK_KAROLAR : KUCUK_KAROLAR)[i]);
    if (k) open(k.ekran[0], k.ekran[1]);
  };

  kok.addEventListener('click', (e) => {
    const n = enYakin(e.target, '[data-r]', kok);
    if (!n) return;
    r = Number(n.getAttribute('data-r'));
    c[r] = Number(n.getAttribute('data-i'));
    isaretle();
    ac(r, c[r]);
  });

  return {
    el: kok,
    name: 'home',
    onShow() {
      satirlariCiz();
      isaretle();
    },
    onKey(a) {
      if (a === 'ok') {
        ac(r, c[r]);
        return true;
      }
      if (a === 'red' || a === 'green' || a === 'yellow' || a === 'blue') {
        // Renkli tuşlar: Ayarlar › Kumanda tuşları'nda atanan ekranı açar
        const k = bul(eylemi(ctx.store, 'ana', a));
        if (!k) return false;
        open(k.ekran[0], k.ekran[1]);
        return true;
      }
      if (a === 'left' || a === 'right') {
        const n = c[r] + (a === 'right' ? 1 : -1);
        if (n >= 0 && n < adet(r)) {
          c[r] = n;
          isaretle();
        }
        return true;
      }
      if (a === 'up' || a === 'down') {
        const d = a === 'down' ? 1 : -1;
        let hedef = r + d;
        while (hedef >= BUYUK && hedef <= DEVAM && !adet(hedef)) hedef += d; // boş satır atlanır
        if (hedef < BUYUK) return false; // en üst satırda ▲: üst çubuk (Ara · Kumanda · Ayarlar)
        if (hedef > DEVAM) return true;
        // Büyük ve küçük karolar üçer: aynı sütunda kalınır; devam satırı kendi son odağını hatırlar
        if (hedef !== DEVAM && r !== DEVAM) c[hedef] = c[r];
        r = hedef;
        isaretle();
        return true;
      }
      return false;
    },
  };
}
