// Canlı TV vitrininde (yeni arayüz) odaktaki kanalın yayını: saf mantık, DOM yok.
// Odak bir kanala gelince DELAY_MS beklenir (hızlı gezerken her kanala bağlanılmaz); eski yayın yenisi başlayana dek sürer (siyah ekran yanıp sönmez).
// can(it): şimdi oynatılabilir mi (ayar açık, vitrin görünür, sayfa/pencere/tam ekran yok…). active(it): yayın zaten bu kanalda mı.
// start(it): önizlemeyi başlatır. stop(): oynayan önizlemeyi kapatır (yoksa bir şey yapmaz).
export const DELAY_MS = 2000; // odakta 2 sn durunca: gezinirken her kanala bağlanmaya çalışıp kasmasın

export function createHeroLive({ delay = DELAY_MS, can, start, stop, active = () => false, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let timer = 0;
  let want = null; // odaktaki kanal (engel kalkınca buna dönülür)
  const cancel = () => {
    if (timer) clearTimer(timer);
    timer = 0;
  };
  const arm = () => {
    cancel();
    if (!want || !can(want) || active(want)) return;
    timer = setTimer(() => {
      timer = 0;
      if (want && can(want) && !active(want)) start(want);
    }, delay);
  };
  return {
    // Odak yeni bir kanala geldi. Oynatılamıyorsa (ayar kapalı, çocuk modu…) açık önizleme de kapanır.
    focus(it) {
      want = it && it.kind === 'live' ? it : null;
      if (!want || !can(want)) {
        cancel();
        stop();
        return;
      }
      arm();
    },
    // Vitrinde değişiklik yokken engel kalktı (pencere/sayfa kapandı, tam ekrandan dönüldü): odaktaki kanal yeniden denenir.
    resume: arm,
    // Engel çıktı (sayfa/pencere açıldı, uygulama arka planda): yayın durur, odaktaki kanal hatırlanır.
    pause() {
      cancel();
      stop();
    },
    // Vitrin kapandı (sekme/kategori değişti): her şey sıfırlanır.
    stop() {
      cancel();
      want = null;
      stop();
    },
    pending: () => timer !== 0,
    current: () => want,
  };
}
