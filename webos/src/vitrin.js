// Vitrin: Filmler/Diziler listesinde odaktaki yapımın geniş görseli, adı, puanı, özeti ve oyuncuları.
// Bekleme, tek istek ve hata sınırı Android ile ortak www/js/hero.js'te; burada yalnız çizim ve görsel yükleme var.
import { createHero, heroModel } from '../../www/js/hero.js';
import { esc } from './ui.js';
import { t } from '../../www/js/i18n.js';

const kes = (s, n) => {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s;
};

// Görünüm modeli → vitrin metni (saf; sınanır)
export function vitrinMetni(m) {
  const parcalar = [];
  if (m.rating) parcalar.push('<b>★ ' + esc(m.rating) + '</b>');
  for (let i = 0; i < m.meta.length; i++) parcalar.push(esc(m.meta[i]));
  let h = '<div class="v-t">' + esc(m.title) + '</div>';
  if (parcalar.length) h += '<div class="v-m">' + parcalar.join('<i>·</i>') + '</div>';
  if (m.plot) h += '<div class="v-p">' + esc(kes(m.plot, 300)) + '</div>';
  const kisiler = [];
  if (m.cast) kisiler.push(t('Oyuncular') + ': ' + kes(m.cast, 90));
  if (m.director) kisiler.push(t('Yönetmen') + ': ' + kes(m.director, 40));
  if (kisiler.length) h += '<div class="v-c">' + esc(kisiler.join('  ·  ')) + '</div>';
  return h;
}

const bos = (a) => (a || []).filter(Boolean);
export const ZEMIN_BEKLE_MS = 300;

// Görseli arka planda dener (sınama için değiştirilebilir)
export function resimDene(url, tamam, hata) {
  const r = new Image();
  r.onload = () => tamam(url);
  r.onerror = () => hata();
  r.src = url;
}

const cssUrl = (u) => 'url("' + String(u).replace(/"/g, '%22') + '")';

// Katman: görsel adayları sırayla denenir, ilk yüklenen gösterilir (yeni istek eskisini geçersiz kılar).
// genis: adayların ilk kaçı yatay (geniş) görsel; gerisi dikey afiş. Afiş yüklenirse katmana "pst" sınıfı eklenir (CSS afişi sağa, tam boy yerleştirir).
export function createArkaPlan(katman, { resim = resimDene } = {}) {
  let no = 0;
  let anahtar = '';
  const sinifSil = () => {
    katman.className = katman.className.replace(/\s*\b(on|pst)\b/g, '');
  };
  return {
    goster(adaylar, genis) {
      const l = bos(adaylar);
      const k = l.join('|') + '#' + (genis == null ? '' : genis);
      if (k === anahtar) return; // aynı görsel: yeniden yükleme/titreme yok
      anahtar = k;
      const n = ++no;
      // Yeni görsel yüklenene dek eskisi durur: zemin boşalıp yeniden dolmaz, geçiş animasyonu da gerekmez (eski TV'lerde tam ekran geçiş tuşları geciktiriyordu)
      const dene = (i) => {
        if (n !== no) return;
        if (i >= l.length) return sinifSil(); // hiçbiri yüklenmedi: zemin boşalır
        resim(
          l[i],
          () => {
            if (n !== no) return;
            sinifSil();
            katman.style.backgroundImage = cssUrl(l[i]);
            katman.className += (genis != null && i >= genis ? ' pst' : '') + ' on';
          },
          () => dene(i + 1),
        );
      };
      dene(0);
    },
    temizle() {
      no++;
      anahtar = '';
      sinifSil();
    },
  };
}

// host: .vit (metin, küçük afiş, ipucu); zemin: ekranın tamamını kaplayan katman (geniş görsel + yumuşatan karartma).
// saglayici(): geçerli sağlayıcı. Dönen: { odak(it), temizle(), bilgi(it) }
export function createVitrin(host, { zemin, saglayici, resim = resimDene, ipucu = true, zamanlayici } = {}) {
  zemin.innerHTML = '<div class="v-bg"></div><div class="v-vg"></div>';
  host.innerHTML = '<div class="v-tx"></div>' + (ipucu ? '<div class="v-h"><i></i>Kırmızı: ▶ Fragman</div>' : '');
  const metin = host.querySelector('.v-tx');
  const arka = createArkaPlan(zemin.querySelector('.v-bg'), { resim });
  const bilgi = {};

  // Hızlı gezinmede (önceki kutudan 300 ms içinde başka kutuya geçildi) tam ekran zemin görseli hemen değişmez: her adımda büyük görsel çözülüp
  // ekranın tamamı yeniden boyanıyordu (webOS 3'te tuşa basılı tutunca takılma). Ad ve bilgi hemen yazılır, zemin durunca gelir.
  const zSet = zamanlayici ? zamanlayici.set : (f, ms) => setTimeout(f, ms);
  const zClr = zamanlayici ? zamanlayici.clear : (n) => clearTimeout(n);
  let sonIt = null;
  let sonAn = 0;
  let zeminT = 0;
  const paint = (it, info) => {
    const m = heroModel(it, info);
    metin.innerHTML = vitrinMetni(m);
    const an = Date.now();
    const hizli = it !== sonIt && an - sonAn < ZEMIN_BEKLE_MS;
    if (it !== sonIt) sonAn = an;
    sonIt = it;
    if (zeminT) zClr(zeminT);
    zeminT = 0;
    // Geniş görsel önce, yoksa (ya da yüklenmezse) dikey afiş: ekran zemininde sağda tam boy gösterilir; zemin hiçbir zaman boş kalmaz
    if (!hizli) return arka.goster(m.bg, m.backs);
    zeminT = zSet(() => {
      zeminT = 0;
      arka.goster(m.bg, m.backs);
    }, ZEMIN_BEKLE_MS);
  };
  const ekstra = zamanlayici ? { setTimer: zamanlayici.set, clearTimer: zamanlayici.clear, delay: zamanlayici.delay } : {};
  const hero = createHero(
    Object.assign(
      {
        peek: (it) => bilgi[it.id] || null,
        canLoad: (it) => {
          const p = saglayici();
          return !!p && p.type === 'xtream' && (it.kind === 'movie' || it.kind === 'series');
        },
        load: (it) => {
          const p = saglayici();
          return (it.kind === 'series' ? p.seriesInfo(it) : p.vodInfo(it)).then((i) => (bilgi[it.id] = i || {}));
        },
        paint,
      },
      ekstra,
    ),
  );
  return {
    odak: (it) => hero.focus(it),
    bilgi: (it) => (it ? bilgi[it.id] || null : null),
    temizle() {
      hero.stop();
      if (zeminT) zClr(zeminT);
      zeminT = 0;
      sonIt = null;
      metin.innerHTML = '';
      arka.temizle();
    },
  };
}
