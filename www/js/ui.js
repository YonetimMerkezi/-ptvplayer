// Ortak arayüz yardımcıları: simge, bildirim, alt sayfa, logo.
import { esc } from './util.js';
import { pushLayer, popLayer } from './nav.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const icon = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;

let toastTimer = 0;
export function toast(msg, ms = 2800) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), ms);
}

// ---- görsel yedek zinciri ----
// img etiketinin data-alt'ındaki ("|" ile ayrılmış) adresler, görsel yüklenemedikçe sırayla denenir; hiçbiri yüklenmezse görsel kalkar (baş harf görünür).
export function imgNext(img) {
  const alt = String((img && img.dataset && img.dataset.alt) || '').split('|').filter(Boolean);
  if (!alt.length) return img && img.remove();
  img.dataset.alt = alt.slice(1).join('|');
  img.src = alt[0];
}
if (typeof window !== 'undefined') window.zvImg = imgNext; // onerror="zvImg(this)" (HTML dizgelerinde)
// Adres listesi → img öznitelikleri: ilk adres src, kalanlar data-alt; boş liste → ''
export function imgSrcAttrs(urls) {
  const u = [...new Set((urls || []).filter((x) => typeof x === 'string' && /^(https?:|data:|\/)/i.test(x)))];
  if (!u.length) return '';
  return `src="${esc(u[0])}"${u.length > 1 ? ` data-alt="${esc(u.slice(1).join('|'))}"` : ''} onerror="zvImg(this)"`;
}
// Kanal logosu yedeği (veri-data/logolar.json: iptv-org Türkiye kanalları; app.js yükler): sağlayıcının logosu yoksa ya da yüklenemezse
let chanAltFn = () => '';
export const setChanLogoAlt = (fn) => { chanAltFn = typeof fn === 'function' ? fn : () => ''; };
export const chanAlt = (name) => {
  const u = chanAltFn(name);
  return u ? [u] : [];
};

// alts: sağlayıcının logosu yüklenemezse sırayla denenecek adresler (kanallarda chanAlt(ad))
export function logo(url, name, alts = []) {
  const ch = esc((String(name || '?').trim()[0] || '?').toUpperCase());
  const attrs = imgSrcAttrs([url, ...alts]);
  const img = attrs ? `<img ${attrs} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onload="this.parentNode.classList.add('ok')">` : '';
  return `<div class="logo">${img}${ch}</div>`;
}

let seq = 0;

function removeLayerWithMotion(el, closeClass) {
  if (!el || !el.isConnected) return;
  const mode = document.documentElement.dataset.motion || 'full';
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (mode === 'off' || reduced) {
    el.remove();
    return;
  }
  el.classList.add(closeClass);
  const delay = mode === 'light' ? 120 : 230;
  setTimeout(() => el.remove(), delay);
}
// html: gövde; mount(bodyEl, api): içerik bağlama. Döndürür { el, body, close, setTitle }.
export function openSheet({ title, html = '', mount, full = false, className = '' }) {
  // full: Ayarlar alt sayfaları. TV'de küçük (alttan kesilen) pencere yerine tam sayfa açılır; telefon ve bilgisayarda alt pencere kalır.
  if (full && document.documentElement.classList.contains('tv')) return openPage({ title, html, mount, cls: 'set-pg' });
  const id = 'sheet' + ++seq;
  const back = document.createElement('div');
  back.className = 'sheet-back' + (document.body.classList.contains('player-open') ? ' over-player' : '') + (className ? ' ' + className : '');
  back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-h"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Kapat">${icon('close')}</button></div><div class="sheet-b">${html}</div></div>`;
  $('#sheets').append(back);
  pushLayer(id, () => removeLayerWithMotion(back, 'is-closing'));
  back.addEventListener('click', (e) => {
    if (e.target === back || e.target.closest('[data-close]')) popLayer(id);
  });
  const body = $('.sheet-b', back);
  const api = {
    el: back,
    body,
    close: () => popLayer(id),
    setTitle: (t) => {
      $('h3', back).textContent = t;
    },
  };
  if (mount) mount(body, api);
  return api;
}

// Tam ekran sayfa (film/dizi ayrıntısı, genel arama, kanal seçici): alt sayfadan farklı olarak tüm ekranı kaplar;
// geri tuşu/geri oku onu kapatır, altındaki sayfa olduğu gibi kalır.
// sub verilirse üst çubuk zengin görünür: başlığın altında açıklama satırı; lead başlığın önünde simge, actions sağda düğmeler
// (setLead / setActions ile sonradan değişir). api.onBack: geri okuna basılınca true dönerse sayfa kapanmaz (sayfa içi adım geri alınır).
export function openPage({ title = '', html = '', mount, cls = '', sub = null, lead = '', actions = '' }) {
  const id = 'page' + ++seq;
  const el = document.createElement('div');
  el.className = 'pg' + (cls ? ' ' + cls : '') + (document.body.classList.contains('player-open') ? ' over-player' : '');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', title || 'Sayfa');
  const head = sub == null ? `<h3>${esc(title)}</h3>` : `<div class="pg-ttl"><h3>${esc(title)}</h3><p class="pg-sub">${esc(sub)}</p></div>`;
  const rich = sub != null;
  el.innerHTML = `<header class="pg-bar${rich ? ' pg-bar-rich' : ''}"><button class="icon-btn" data-close aria-label="Geri">${icon('back')}</button>${rich ? `<span class="pg-lead">${lead}</span>` : ''}${head}${rich ? `<span class="pg-act">${actions}</span>` : ''}</header><div class="pg-body">${html}</div>`;
  $('#sheets').append(el);
  pushLayer(id, () => removeLayerWithMotion(el, 'is-closing'));
  el.addEventListener('click', (e) => {
    if (!e.target.closest('[data-close]')) return;
    if (api.onBack && api.onBack()) return;
    popLayer(id);
  });
  const body = $('.pg-body', el);
  const api = {
    el,
    body,
    onBack: null,
    close: () => popLayer(id),
    setTitle: (t) => {
      $('h3', el).textContent = t;
    },
    setSub: (t) => {
      const n = $('.pg-sub', el);
      if (n) n.textContent = t;
    },
    setLead: (h) => {
      const n = $('.pg-lead', el);
      if (n) n.innerHTML = h;
    },
    setActions: (h) => {
      const n = $('.pg-act', el);
      if (n) n.innerHTML = h;
    },
  };
  if (mount) mount(body, api);
  return api;
}

export function fmtAgo(ts) {
  if (!ts) return 'hiç';
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'az önce';
  if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} sa önce`;
  return `${Math.round(h / 24)} gün önce`;
}
