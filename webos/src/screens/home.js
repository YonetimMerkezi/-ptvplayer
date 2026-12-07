// Ana sayfa: üstte Zevora, açık liste ve sağda Ara · Kumanda · Ayarlar (üst menü, sekmesiz); altında tek sıra 6 bölüm karosu,
// "Kaldığın yerden" (son izlenenler), "Favori kanallar" ve yatay kayan "Vizyondakiler" afişleri.
// Odak satırlarda gezer: ▲▼ satır değiştirir (boş satır atlanır), ◀▶ satırın içinde gider; en üst satırda ▲ üst çubuğa çıkar.
// Satırlar ekrana sığmayınca içerik dikeyde kayar, uzun satırlar yatayda kayar (yalnız transform: eski TV'de yeniden boyama az).
import { ctx, open } from '../ctx.js';
import { el, esc, enYakin } from '../ui.js';
import { eylemi } from '../kumanda.js';
import { vizyonYukle } from '../vizyon.js';
import * as K from '../log.js';
import { t } from '../../../www/js/i18n.js';
import { KAROLAR, KUMANDA_KARO, bul } from '../bolumler.js';
import { ustMenu } from '../ustmenu.js';
import { resimOlu } from '../resim.js';

export { KAROLAR, KUMANDA_KARO };
const VIZYON_ARKA_MS = 30000; // eski vizyon listesi açılıştan bu kadar sonra arka planda yenilenir

// Ana sayfadaki bölüm karoları (tek sıra). Son izlenenler "Kaldığın yerden" satırında; Ara, Kumanda ve Ayarlar üst çubukta.
export const ANA_KAROLAR = ['live', 'movie', 'series', 'guide', 'spor', 'favs'];
export const DEVAM_AZAMI = 10; // "Kaldığın yerden" satırında en çok bu kadar kayıt (sonunda "Tüm geçmiş")
export const FAV_AZAMI = 12;
// Satırlar
const KARO = 0;
const DEVAM = 1;
const FAV = 2;
const VIZ = 3;
const renkSinifi = (i) => 'c' + ((i % 8) + 1); // çok renkli temalarda karonun rengi
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const TUR = { live: 'Canlı', movie: 'Film', series: 'Dizi', episode: 'Dizi' };

export const tarihYaz = (f) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((f && f.date) || '');
  if (m) return Number(m[3]) + ' ' + t(AYLAR[Number(m[2]) - 1]) + ' ' + m[1];
  return f && f.year ? String(f.year) : '';
};
const bas = (ad) => String(ad || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('');
const resimHtml = (u, cls) => (u && !resimOlu(u) ? '<img class="' + cls + '" src="' + esc(u) + '" alt="">' : '');

// "Kaldığın yerden" kartı (saf; sınanır): son izlenen kaydı → HTML
export function devamKarti(r, i) {
  const it = r.item || {};
  const yuzde = r.dur > 0 ? Math.min(100, Math.round((r.pos / r.dur) * 100)) : 0;
  const tur = TUR[it.kind] || '';
  return (
    '<div class="hm-k dv" data-r="1" data-i="' + i + '"><span class="hk-im"><b>' + esc(bas(it.name)) + '</b>' + resimHtml(it.logo, 'hk-img') + '</span>' +
    '<span class="hk-tx"><b>' + esc(it.name || '') + '</b><em>' + tur + (yuzde && it.kind !== 'live' ? ' · %' + yuzde : '') + '</em>' +
    (yuzde && it.kind !== 'live' ? '<i class="hk-bar"><i style="width:' + yuzde + '%"></i></i>' : '') + '</span></div>'
  );
}
export function favKarti(it, i) {
  return '<div class="hm-k fk" data-r="2" data-i="' + i + '"><span class="hk-lg"><b>' + esc(bas(it.name)) + '</b>' + resimHtml(it.logo, 'hk-img') + '</span><b class="hk-n">' + esc(it.name || '') + '</b></div>';
}

export function homeScreen() {
  const kok = el('div', 'screen home');
  kok.innerHTML =
    ustMenu(null, { sekmesiz: true }) +
    '<div class="hm"><div class="hm-in">' +
    '<div class="hm-c">' +
    ANA_KAROLAR.map((id, i) => {
      const k = bul(id);
      return '<div class="tile hc ' + renkSinifi(i) + '" data-r="0" data-i="' + i + '"><i class="ic">' + k.ic + '</i><span>' + k.kisa + '</span></div>';
    }).join('') +
    '</div>' +
    '<div class="hm-s" id="hm-s1"><div class="hm-t"><b>Kaldığın yerden</b></div><div class="hm-sr"><div class="hm-si" id="hm-dv"></div></div></div>' +
    '<div class="hm-s" id="hm-s2"><div class="hm-t"><b>Favori kanallar</b></div><div class="hm-sr hm-sf"><div class="hm-si" id="hm-fk"></div></div></div>' +
    '<div class="hm-s hm-sv"><div class="hm-t"><b>Vizyondakiler</b><em id="hm-d"></em></div>' +
    '<div class="hm-p"><div class="hm-pi" id="hm-pi"></div><div class="hm-m" id="hm-m">Vizyondakiler yükleniyor…</div></div></div>' +
    '</div></div><div class="hint">Gezin: ▲▼◀▶ · Seç: OK · En üstte ▲: Ara · Kumanda · Ayarlar · Çıkış: Geri ×2</div>';

  const hm = kok.querySelector('.hm');
  const hmIc = kok.querySelector('.hm-in');
  const kartlar = kok.querySelectorAll('.hc');
  const devamS = kok.querySelector('#hm-s1');
  const favS = kok.querySelector('#hm-s2');
  const devamIc = kok.querySelector('#hm-dv');
  const favIc = kok.querySelector('#hm-fk');
  const serit = kok.querySelector('#hm-pi');
  const ileti = kok.querySelector('#hm-m');
  const tarihEl = kok.querySelector('#hm-d');
  const satirEl = [kok.querySelector('.hm-c'), devamS, favS, kok.querySelector('.hm-sv')];
  let devam = []; // son izlenen kayıtları (+ sonda "Tüm geçmiş" kartı)
  let devamKartlari = [];
  let favlar = []; // favori canlı kanallar
  let favKartlari = [];
  let filmler = [];
  let afisler = [];
  let yukleniyor = false;
  let olu = false;
  let r = KARO; // odaktaki satır
  const c = [0, 0, 0, 0]; // her satırda son odak sütunu
  let dikey = 0; // içeriğin dikey kayması (px)

  const adet = (satir) => (satir === KARO ? ANA_KAROLAR.length : satir === DEVAM ? devamKartlari.length : satir === FAV ? favKartlari.length : filmler.length);

  const tasi = (e, x, y) => {
    const tr = 'translate(' + -Math.round(x) + 'px,' + -Math.round(y) + 'px)';
    e.style.webkitTransform = tr;
    e.style.transform = tr;
  };
  // Yatay şerit: seçili öğeden önce bir öğe görünsün; son öğelerde şerit sonda dursun
  const seritKaydir = (ic, dugum) => {
    if (!dugum || dugum.offsetLeft === undefined) return;
    const goruntu = ic.parentNode.clientWidth || 0;
    const toplam = ic.scrollWidth || 0;
    const hedef = Math.max(0, Math.min(dugum.offsetLeft - dugum.offsetWidth - 16, Math.max(0, toplam - goruntu)));
    tasi(ic, hedef, 0);
  };
  // Dikey: odaktaki satır görünür alanda kalır (en üst satırda içerik başa döner)
  const dikeyKaydir = () => {
    const s = satirEl[r];
    const H = hm.clientHeight || 0;
    if (!s || !H || s.offsetTop === undefined) return;
    if (r === KARO) dikey = 0;
    else {
      const ust = s.offsetTop;
      const alt = ust + s.offsetHeight;
      if (ust < dikey) dikey = ust;
      else if (alt > dikey + H) dikey = alt - H;
    }
    tasi(hmIc, 0, dikey);
  };

  // Görünür afişlerin (ve yakınındakilerin) resmi yüklenir: 40 resmi birden istemek eski TV'yi yorar
  const resimleriYukle = () => {
    for (let i = Math.max(0, c[VIZ] - 3); i < Math.min(afisler.length, c[VIZ] + 10); i++) {
      const a = afisler[i];
      if (a.istendi || !a.url) continue;
      a.istendi = true;
      const im = a.dugum.querySelector('.pr-im');
      im.onload = () => {
        a.dugum.className = a.dugum.className.replace(/\bok\b/, '') + ' ok';
      };
      im.onerror = () => {
        a.istendi = false;
        a.url = ''; // bu afiş yüklenemedi: baş harfleri kalır
      };
      im.src = a.url;
    }
  };

  const isaretle = () => {
    for (let i = 0; i < kartlar.length; i++) kartlar[i].className = 'tile hc ' + renkSinifi(i) + (r === KARO && c[KARO] === i ? ' on' : '');
    for (let i = 0; i < devamKartlari.length; i++) devamKartlari[i].classList.toggle('on', r === DEVAM && c[DEVAM] === i);
    for (let i = 0; i < favKartlari.length; i++) favKartlari[i].classList.toggle('on', r === FAV && c[FAV] === i);
    for (let i = 0; i < afisler.length; i++) {
      const a = afisler[i];
      a.dugum.className = 'pr' + (a.dugum.className.indexOf(' ok') >= 0 ? ' ok' : '') + (r === VIZ && c[VIZ] === i ? ' on' : '');
    }
    const f = r === VIZ ? filmler[c[VIZ]] : null;
    tarihEl.textContent = f ? tarihYaz(f) : '';
    if (r === DEVAM) seritKaydir(devamIc, devamKartlari[c[DEVAM]]);
    if (r === FAV) seritKaydir(favIc, favKartlari[c[FAV]]);
    if (afisler.length) {
      seritKaydir(serit, afisler[c[VIZ]] && afisler[c[VIZ]].dugum);
      resimleriYukle();
    }
    dikeyKaydir();
  };

  // Son izlenenler ve favori kanallar her gösterilişte yeniden okunur (oynatıcıdan dönünce değişmiş olabilir)
  const satirlariCiz = () => {
    const src = ctx.store.active();
    const sid = src ? src.id : '';
    devam = sid ? ctx.store.recents(sid).slice(0, DEVAM_AZAMI) : [];
    devamIc.innerHTML = devam.map(devamKarti).join('') + (devam.length ? '<div class="hm-k dv hk-all" data-r="1" data-i="' + devam.length + '"><span>Tüm geçmiş</span></div>' : '');
    devamKartlari = devamIc.querySelectorAll('.hm-k');
    devamS.style.display = devam.length ? '' : 'none';
    favlar = sid ? ctx.store.favs(sid).filter((x) => x.kind === 'live').slice(0, FAV_AZAMI) : [];
    favIc.innerHTML = favlar.map(favKarti).join('');
    favKartlari = favIc.querySelectorAll('.hm-k');
    favS.style.display = favlar.length ? '' : 'none';
    for (let s = DEVAM; s <= FAV; s++) if (c[s] >= adet(s)) c[s] = Math.max(0, adet(s) - 1);
    tasi(devamIc, 0, 0);
    tasi(favIc, 0, 0);
    if (r !== KARO && !adet(r)) r = KARO; // odaktaki satır boşaldı
    // Resmi yüklenemeyen logo gizlenir: baş harfler görünür
    const imgs = kok.querySelectorAll('.hk-img');
    for (let i = 0; i < imgs.length; i++) imgs[i].onerror = function () { this.style.display = 'none'; };
  };

  const afisCiz = () => {
    serit.innerHTML = '';
    afisler = filmler.map((f, i) => {
      const d = el('div', 'pr');
      d.setAttribute('data-r', '3');
      d.setAttribute('data-i', String(i));
      d.innerHTML = '<div class="pr-ph">' + esc(bas(f.title)) + '</div><img class="pr-im" alt=""><div class="pr-g"><div class="pr-n">' + esc(f.title) + '</div></div>';
      serit.appendChild(d);
      return { dugum: d, url: /^https:\/\//.test(f.poster || '') ? f.poster : '', istendi: false };
    });
    if (c[VIZ] >= afisler.length) c[VIZ] = 0;
    // Afiş genişliği yükseklikten (2:3) türetilir; ölçülemezse CSS'teki varsayılan kalır
    const h = serit.clientHeight || 0;
    if (h > 0) for (let i = 0; i < afisler.length; i++) afisler[i].dugum.style.width = Math.round(h / 1.5) + 'px';
  };

  const yukle = () => {
    if (yukleniyor || olu || filmler.length) return;
    yukleniyor = true;
    ileti.style.display = '';
    ileti.textContent = 'Vizyondakiler yükleniyor…';
    const depo = { al: () => ctx.store.setting('vizyon.onbellek', null), yaz: (v) => ctx.store.setSetting('vizyon.onbellek', v) };
    vizyonYukle({ net: ctx.net, depo, arkaPlan: (is) => setTimeout(is, VIZYON_ARKA_MS) }).then(
      (s) => {
        yukleniyor = false;
        if (olu) return;
        filmler = s.films;
        ileti.style.display = 'none';
        afisCiz();
        isaretle();
        K.bilgi('Vizyondakiler: ' + filmler.length + ' film (' + s.kaynak + (s.eski ? ', eski' : '') + ')');
      },
      (e) => {
        yukleniyor = false;
        if (olu) return;
        K.uyar('Vizyondakiler alınamadı: ' + (e && e.message ? e.message : e));
        ileti.textContent = 'Vizyondakiler alınamadı (ana sayfaya dönünce yeniden denenir)';
      },
    );
  };

  const ac = (satir, i) => {
    if (satir === VIZ) {
      if (filmler[i]) open('vizyon', { film: filmler[i] });
      return;
    }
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
    if (satir === FAV) {
      if (favlar[i]) open('player', { list: favlar, index: i });
      return;
    }
    const k = bul(ANA_KAROLAR[i]);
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
      yukle();
    },
    destroy() {
      olu = true;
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
        while (hedef >= KARO && hedef <= VIZ && !adet(hedef)) hedef += d; // boş satır (ya da afişler henüz gelmediyse) atlanır
        if (hedef < KARO) return false; // en üst satırda ▲: üst çubuk (Ara · Kumanda · Ayarlar)
        if (hedef > VIZ) return true;
        // Her satır kendi son odağını hatırlar (yatay kayan satırlarda ekran konumu satırdan satıra değişir)
        r = hedef;
        isaretle();
        return true;
      }
      return false;
    },
  };
}
