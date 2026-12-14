// TV vitrininin fragman katmanı: tam ekran, kontrolsüz YouTube oynatıcısı (DOM). Denetleyici (hero-trailer.js) ne zaman başlayıp duracağını söyler.
// Ses: önce sesli denenir (TV'de kumandaya basmak oynatmaya izin verir); belirli sürede oynamazsa sessiz yeniden denenir ve sonraki fragmanlar
// baştan sessiz başlar (her seferinde beklenmesin); o da olmazsa sıradaki kimliğe geçilir. toggleMute: kullanıcı sesi açar/kapatır.
// Android uygulamasında sesli oynatma hiç engellenmez (WebView dokunuş beklemez): orada oynamamanın tek nedeni yavaşlıktır; uygulama
// soundWait'i uzatır ve sticky false verir, yavaş açılan bir fragman yüzünden sonrakiler sessiz başlamaz.
import { trailerEmbedUrl } from './cinemeta.js';

export const SOUND_WAIT_MS = 2500;
export const MUTED_WAIT_MS = 6000;
// Kalite: oynatıcı önce yarı boyutlu kurulur ve CSS ile büyütülür (YouTube çözünürlüğü oynatıcının boyutuna göre seçer: düşük çözünürlük hızlı başlar,
// zayıf TV kutusunu yormaz); UPGRADE_MS boyunca sorunsuz oynarsa tam boyuta alınır, çözünürlük yükselir. canUpgrade() false ise (hafif mod) düşük kalır.
export const UPGRADE_MS = 4000;

export function createHeroStage({ host, win = typeof window !== 'undefined' ? window : null, origin = '', onPlaying = () => {}, onEnded = () => {}, soundWait = SOUND_WAIT_MS, sticky = true, upgradeMs = UPGRADE_MS, canUpgrade = () => true, timers = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t) } }) {
  let ids = [];
  let at = 0;
  let muted = false;
  let blocked = false; // sesli başlatma engellendi: sonraki fragmanlar sessiz başlar (sticky false ise yalnız bu fragman sessiz)
  let frame = null;
  let waitT = null;
  let upT = null;
  let live = false;
  const clearWait = () => {
    if (waitT) timers.clear(waitT);
    waitT = null;
  };
  const clearUp = () => {
    if (upT) timers.clear(upT);
    upT = null;
  };
  const html = (id) => `<iframe class="ht-frame lo" src="${trailerEmbedUrl(id, { muted, origin }).replace(/&/g, '&amp;')}" title="" tabindex="-1" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  const setLive = (v) => {
    live = v;
    if (host.classList) host.classList.toggle('live', v);
  };
  const mount = () => {
    clearWait();
    clearUp();
    setLive(false);
    host.innerHTML = html(ids[at]);
    frame = host.querySelector('iframe');
    if (frame) {
      frame.addEventListener('load', () => {
        try { frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch { /* çapraz köken */ }
        command('setPlaybackQuality', ['medium']); // eski ipucu (YouTube artık çoğunlukla boyuta bakar)
      });
    }
    waitT = timers.set(retry, muted ? MUTED_WAIT_MS : soundWait); // sessiz deneme yavaş TV kutularında daha uzun beklenir
  };
  // Oynamadı: sesliyse sessiz yeniden dene, sessizse sıradaki kimlik; kimlik kalmadıysa bitir
  function retry() {
    waitT = null;
    if (!muted) { blocked = sticky; muted = true; mount(); return; }
    next();
  }
  function next() {
    if (at + 1 < ids.length) {
      at += 1;
      mount();
      return;
    }
    stop();
    onEnded();
  }
  function onMsg(e) {
    if (!frame || e.source !== frame.contentWindow) return;
    let d = e.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
    if (!d || typeof d !== 'object') return;
    if (d.event === 'onError') { clearWait(); next(); return; }
    const st = d.event === 'onStateChange' ? d.info : d.info && d.info.playerState;
    if (st === 1 && !live) { clearWait(); setLive(true); armUpgrade(); onPlaying(); } else if (st === 0) { stop(); onEnded(); }
  }
  if (win) win.addEventListener('message', onMsg);
  // Düşük kaliteyle sorunsuz oynadı: oynatıcı tam boyuta alınır (yeniden yüklenmez), çözünürlük yükselir
  function armUpgrade() {
    clearUp();
    upT = timers.set(() => {
      upT = null;
      if (!frame || !canUpgrade()) return;
      if (frame.classList) frame.classList.remove('lo');
      command('setPlaybackQuality', ['large']);
    }, upgradeMs);
  }
  function stop() {
    clearWait();
    clearUp();
    setLive(false);
    frame = null;
    host.innerHTML = '';
  }
  const command = (func, args = []) => {
    try { if (frame && frame.contentWindow) frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*'); } catch { /* çapraz köken */ }
  };
  return {
    // Sesi açar/kapatır; yeni durumu (true = sessiz) döndürür. Oynatıcı yoksa null
    toggleMute() {
      if (!frame) return null;
      muted = !muted;
      if (muted) command('mute');
      else command('unMute'); // sesi sistemin o anki düzeyinde açar (oynatıcının kendi düzeyi sıfırlanmaz)
      return muted;
    },
    // opts.muted: baştan sessiz (telefonda dokunmadan başlayan fragman; ses düğmeyle açılır)
    start(list, opts = {}) {
      ids = (list || []).filter(Boolean);
      at = 0;
      muted = blocked || !!(opts && opts.muted);
      if (!ids.length) return onEnded();
      mount();
    },
    stop,
    destroy() {
      stop();
      if (win) win.removeEventListener('message', onMsg);
    },
    get live() { return live; },
    get muted() { return muted; },
    get index() { return at; },
  };
}
