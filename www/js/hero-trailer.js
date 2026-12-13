// TV vitrininde fragman denetleyicisi (saf mantık, DOM yok). Akış:
//   odaktaki yapımda PREFETCH_MS sonra fragman kimliği çözülmeye başlar (hızlı gezerken ağa gidilmez), DWELL_MS dolunca oynar
//   → oynamaya başlayınca CINE_MS sonra ekrandaki bilgiler kaybolur (sinema kipi)
//   → herhangi bir tuş/dokunuş bilgiyi geri getirir, hareketsiz kalınca yine kaybolur → odak başka yapıma geçince ya da video bitince durur.
// resolve(it): Promise<string[]> (YouTube kimlikleri; boşsa fragman yok). start(ids, it): oynatıcıyı kurar. stop(): kaldırır.
// setCine(bool): bilgileri gizler/gösterir. enabled(it): bu yapım için KENDİLİĞİNDEN çalışsın mı (ayar açıkken). timers: sınama için sahte zamanlayıcı.
// idle: dokunuş/tuştan sonra bilgi yeniden kaybolana dek bekleme (sayı ya da sayı döndüren işlev; verilmezse cine ile aynı).
// dwell, prefetch: sayı ya da her odakta yeniden okunan işlev (Ayarlar › Otomatik oynatma gecikmesi).
// play(it): "Fragmanı oynat" düğmesi; beklemeden ve otomatik oynatma ayarından bağımsız başlar (allowed(it) izin vermeli); fragman yoksa notFound(it) çağrılır.
export const DWELL_MS = 3000; // odakta 3 sn durunca fragman oynar: gezinirken oynatıcı kurulup kasmasın
export const PREFETCH_MS = 1000; // fragman araması da yapımda 1 sn durunca başlar (hızlı gezerken ağ ve işlemci boş kalır)
export const CINE_MS = 4000;

const ms = (v) => (typeof v === 'function' ? v() : v); // bekleme süreleri sayı ya da ayardan okuyan işlev
export function createHeroTrailer({ dwell = DWELL_MS, prefetch = PREFETCH_MS, cine = CINE_MS, idle = null, resolve, start, stop, setCine, enabled = () => true, allowed = enabled, notFound = () => {}, timers = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t) } }) {
  let cur = null; // odaktaki yapım
  let state = 'idle'; // idle | arming | resolving | loading | playing
  let cineOn = false;
  let seq = 0;
  let dwellT = null;
  let preT = null;
  let cineT = null;
  const clearTimers = () => {
    if (dwellT) timers.clear(dwellT);
    if (preT) timers.clear(preT);
    if (cineT) timers.clear(cineT);
    dwellT = preT = cineT = null;
  };
  const showInfo = () => {
    if (!cineOn) return;
    cineOn = false;
    setCine(false);
  };
  // Oynatıcıyı ve zamanlayıcıları bırakır; bilgi geri gelir
  const halt = () => {
    clearTimers();
    seq += 1;
    if (state === 'loading' || state === 'playing') stop();
    state = 'idle';
    showInfo();
  };
  const idleMs = () => {
    const v = typeof idle === 'function' ? idle() : idle;
    return v > 0 ? v : cine;
  };
  const armCine = (ms = cine) => {
    if (cineT) timers.clear(cineT);
    cineT = timers.set(() => {
      cineT = null;
      if (state !== 'playing' || cineOn) return;
      cineOn = true;
      setCine(true);
    }, ms);
  };
  return {
    // Vitrin bir yapımı gösterdi (aynı yapım yeniden boyanırsa süren fragman kesilmez)
    focus(it) {
      if (it && cur && it.id === cur.id) return;
      halt();
      cur = it || null;
      if (!cur || !enabled(cur)) return;
      state = 'arming';
      const my = seq;
      const target = cur;
      let found = null; // çözme bekleme süresiyle paralel yürür: bekleme dolduğunda sonuç çoktan hazır olabilir
      const lookup = () => (found = found || Promise.resolve().then(() => resolve(target)).then((r) => r || [], () => []));
      preT = timers.set(() => { preT = null; lookup(); }, ms(prefetch));
      dwellT = timers.set(async () => {
        dwellT = null;
        if (my !== seq || state !== 'arming') return;
        state = 'resolving';
        const ids = await lookup();
        if (my !== seq || state !== 'resolving') return;
        if (!ids.length) { state = 'idle'; return; }
        state = 'loading';
        start(ids, cur);
      }, ms(dwell));
    },
    // Kullanıcı "Fragmanı oynat"a bastı: bekleme yok, otomatik oynatma ayarına bakılmaz. Başlatılamazsa false (izin yok / yapım yok).
    play(it) {
      const target = it || cur;
      if (!target || !allowed(target)) return false;
      halt();
      cur = target;
      state = 'resolving';
      const my = seq;
      Promise.resolve()
        .then(() => resolve(target))
        .then((r) => r || [], () => [])
        .then((ids) => {
          if (my !== seq || state !== 'resolving') return;
          if (!ids.length) {
            state = 'idle';
            notFound(target);
            return;
          }
          state = 'loading';
          start(ids, target);
        });
      return true;
    },
    // Kullanıcı fragmanı kapattı: oynatıcı kalkar, aynı yapımda kendiliğinden yeniden başlamaz
    stop() {
      halt();
    },
    // Oynatıcıdan: video oynamaya başladı
    playing() {
      if (state !== 'loading' && state !== 'playing') return;
      state = 'playing';
      armCine();
    },
    // Oynatıcıdan: video bitti ya da hiçbir kimlik oynatılamadı
    ended() {
      if (state === 'idle') return;
      halt();
    },
    // Kullanıcı tuşa bastı / dokundu: bilgi geri gelir, hareketsizlik sayacı yeniden başlar
    activity() {
      if (state !== 'playing') return;
      showInfo();
      armCine(idleMs());
    },
    // Vitrin kapandı, sayfa/oynatıcı açıldı, uygulama arka plana gitti
    cancel() {
      halt();
      cur = null;
    },
    get state() { return state; },
    get cine() { return cineOn; },
  };
}
