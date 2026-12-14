// Canlı TV vitrininde (yeni arayüz) odaktaki kanalın yayını: saf mantık, DOM yok.
// Odak bir kanala gelince DELAY_MS beklenir (hızlı gezerken her kanala bağlanılmaz); eski yayın yenisi başlayana dek sürer (siyah ekran yanıp sönmez).
// can(it): şimdi oynatılabilir mi (ayar açık, vitrin görünür, sayfa/pencere/tam ekran yok…). active(it): yayın zaten bu kanalda mı.
// start(it): önizlemeyi başlatır. stop(): oynayan önizlemeyi kapatır (yoksa bir şey yapmaz).
// Sinema kipi (fragman gibi): yayın ekranın arkasında oynamaya başlayınca cine sonra setCine(true) arayüzü ve gölgeyi soldurur, yayın tam ekran kalır;
// tuş/dokunuş (activity) bilgiyi geri getirir, hareketsiz kalınca yine solar. Yayın durunca, kanal değişince ya da vitrin kapanınca bilgi geri gelir.
import { CINE_MS } from './hero-trailer.js';

export const DELAY_MS = 2000; // odakta 2 sn durunca: gezinirken her kanala bağlanmaya çalışıp kasmasın

// Ayarlar › Genel ayarlar › Otomatik oynatma gecikmesi: odakta ne kadar durunca kanal yayını (live) ve fragman (trailer) başlasın (ms).
// Fragman araması (prefetch) gecikmenin üçte birinde başlar: ağ, oynatma başlamadan hazır olur.
export const AUTO_DELAYS = [
  ['short', 'Kısa (kanal 1 sn, fragman 2 sn)', { live: 1000, trailer: 2000 }],
  ['normal', 'Orta (kanal 2 sn, fragman 3 sn)', { live: 2000, trailer: 3000 }],
  ['long', 'Uzun (kanal 3 sn, fragman 5 sn)', { live: 3000, trailer: 5000 }],
  ['xlong', 'Çok uzun (kanal 5 sn, fragman 8 sn)', { live: 5000, trailer: 8000 }],
];
export const DEFAULT_AUTO_DELAY = 'normal';
export const normalizeAutoDelay = (v) => (AUTO_DELAYS.some(([k]) => k === v) ? v : DEFAULT_AUTO_DELAY);
export const autoDelayOf = (v) => AUTO_DELAYS.find(([k]) => k === normalizeAutoDelay(v))[2];

export function createHeroLive({ delay = DELAY_MS, cine = CINE_MS, setCine = () => {}, can, start, stop, active = () => false, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let timer = 0;
  let want = null; // odaktaki kanal (engel kalkınca buna dönülür)
  let live = false; // yayın ekranın arkasında oynuyor
  let cineOn = false;
  let cineT = 0;
  const cancel = () => {
    if (timer) clearTimer(timer);
    timer = 0;
  };
  const showInfo = () => {
    if (cineT) clearTimer(cineT);
    cineT = 0;
    if (!cineOn) return;
    cineOn = false;
    setCine(false);
  };
  const armCine = () => {
    if (cineT) clearTimer(cineT);
    cineT = setTimer(() => {
      cineT = 0;
      if (!live || cineOn) return;
      cineOn = true;
      setCine(true);
    }, typeof cine === 'function' ? cine() : cine);
  };
  const arm = () => {
    cancel();
    if (!want || !can(want) || active(want)) return;
    timer = setTimer(() => {
      timer = 0;
      if (want && can(want) && !active(want)) start(want);
    }, typeof delay === 'function' ? delay() : delay); // delay: sayı ya da ayardan okuyan işlev
  };
  return {
    // Odak yeni bir kanala geldi. Oynatılamıyorsa (ayar kapalı, çocuk modu…) açık önizleme de kapanır.
    // Aynı kanal yeniden çizildiyse (ayrıntı, rehber, ana sayfa döngüsü vitrini sık çizer) bekleme baştan başlamaz: yoksa çizimler
    // gecikmeden sık geldiğinde (ana sayfa) sayaç hiç dolmuyor, yayın hiç başlamıyordu.
    focus(it) {
      const next = it && it.kind === 'live' ? it : null;
      const same = !!next && !!want && want.id === next.id && timer !== 0;
      if (!next || !want || want.id !== next.id) showInfo(); // başka yapıma geçildi: arayüz görünür
      want = next;
      if (!want || !can(want)) {
        cancel();
        stop();
        return;
      }
      if (!same) arm();
    },
    // Vitrinde değişiklik yokken engel kalktı (pencere/sayfa kapandı, tam ekrandan dönüldü): odaktaki kanal yeniden denenir.
    // Bekleme sürüyorsa dokunulmaz: uygulama engeli saniyede bir yoklar; her yoklama sayacı baştan başlatınca 2 sn'lik bekleme hiç dolmuyor,
    // vitrinde yayın (Canlı TV sayfasında da ana sayfada da) hiç başlamıyordu.
    resume() {
      if (!timer) arm();
    },
    // Engel çıktı (sayfa/pencere açıldı, uygulama arka planda): yayın durur, odaktaki kanal hatırlanır.
    pause() {
      cancel();
      showInfo();
      stop();
    },
    // Vitrin kapandı (sekme/kategori değişti): her şey sıfırlanır.
    stop() {
      cancel();
      showInfo();
      want = null;
      stop();
    },
    // Oynatıcı durumu (yalnız yayın ekranın arkasını kaplarken; değilse 'idle'): 'playing' sinema kipi sayacını kurar, 'buffering' durumu değiştirmez,
    // ötekiler (yükleniyor, hata, kapandı) bilgiyi geri getirir. Her çizimde çağrılır: oynarken süren bekleme baştan başlamaz.
    playback(status) {
      if (status === 'buffering') return;
      if (status !== 'playing') {
        live = false;
        showInfo();
        return;
      }
      if (live) return;
      live = true;
      armCine();
    },
    // Kullanıcı tuşa bastı / dokundu: bilgi geri gelir, yayın sürüyorsa hareketsizlik sayacı yeniden başlar
    activity() {
      if (!live) return;
      showInfo();
      armCine();
    },
    get cine() { return cineOn; },
    pending: () => timer !== 0,
    current: () => want,
  };
}
