// Küçük DOM yardımcıları (Chromium 38: closest/append/NodeList.forEach yok; yalnız eski ve güvenli API'ler).
import { lang } from '../../www/js/i18n.js';
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

const eslesir = (e, sel) => (e.matches || e.webkitMatchesSelector || e.msMatchesSelector).call(e, sel);

export function enYakin(e, sel, kok) {
  while (e && e !== kok && e.nodeType === 1) {
    if (eslesir(e, sel)) return e;
    e = e.parentNode;
  }
  return null;
}

// 1rem = ekran yüksekliğinin 1/54'ü (1080p'de 20px); tüm ölçüler rem ile yazıldığı için her çözünürlükte aynı görünür. olcek: yazı boyutu ayarı.
export function boyutla(olcek) {
  const h = window.innerHeight || 720;
  const o = olcek > 0 ? olcek : 1;
  document.documentElement.style.fontSize = (h / 54) * o + 'px';
  // Sabit yükseklikli kutular (ana sayfa kartları vb.) en büyük boyutta taşmasın diye css [data-fs] ile ayrıca ayarlanır
  const k = document.documentElement;
  if (k.setAttribute) k.setAttribute('data-fs', o >= 1.25 ? 'xl' : o >= 1.1 ? 'l' : o < 0.95 ? 's' : 'n');
}

export const px = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 20; // 1rem kaç piksel

const iki = (n) => (n < 10 ? '0' : '') + n;
export const saat = (ms) => {
  const d = new Date(ms);
  return iki(d.getHours()) + ':' + iki(d.getMinutes());
};
export function sure(ms) {
  if (!(ms >= 0) || ms === Infinity) return '0:00';
  const t = Math.floor(ms / 1000);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return h ? h + ':' + iki(m) + ':' + iki(s) : m + ':' + iki(s);
}

let toastT = 0;
export function toast(metin, ms) {
  let t = document.getElementById('toast');
  if (!t) {
    t = el('div');
    t.id = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = metin;
  t.className = 'on';
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    t.className = '';
  }, ms || 2600);
}

export function kuruResim(kok) {
  // Yüklenemeyen resimleri gizle (olay kabarmaz: yakalama aşamasında dinlenir)
  kok.addEventListener(
    'error',
    (e) => {
      if (e.target && e.target.tagName === 'IMG') e.target.style.visibility = 'hidden';
    },
    true,
  );
}

// Ana sayfanın ortasındaki tarih: "8 Aralık Salı" / "Tuesday, 8 December" (uygulamanın diline göre; çeviri sözlüğünden geçmez)
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function tarihMetni(ms) {
  const d = new Date(ms);
  return lang() === 'en' ? DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()] : d.getDate() + ' ' + AYLAR[d.getMonth()] + ' ' + GUNLER[d.getDay()];
}

// Her .clock öğesine şimdiki saati, her .tarih öğesine bugünün tarihini yazar (ekran açılınca ve dakikada birkaç kez çağrılır).
export function saatleriYaz() {
  const simdi = Date.now();
  const t = saat(simdi);
  const l = document.querySelectorAll('.clock');
  for (let i = 0; i < l.length; i++) l[i].textContent = t;
  const g = tarihMetni(simdi);
  const d = document.querySelectorAll('.tarih');
  for (let i = 0; i < d.length; i++) d[i].textContent = g;
}
