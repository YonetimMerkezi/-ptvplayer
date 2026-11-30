// Liste sıralama: A→Z, Z→A, eklenme zamanı, puan. Saf mantık (aynı girdi → aynı çıktı, kararlı).
import { fold } from './util.js';

// Intl olmayan ya da sınırlı eski TV tarayıcılarında (webOS 3) Türkçe duyarsız, sayıları değerine göre karşılaştıran yedek kullanılır.
function dogal(a, b) {
  const x = fold(a).split(/(\d+)/);
  const y = fold(b).split(/(\d+)/);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    if (x[i] === y[i]) continue;
    if (i % 2 === 1) return Number(x[i]) - Number(y[i]) || (x[i] < y[i] ? -1 : 1);
    return x[i] < y[i] ? -1 : 1;
  }
  return x.length - y.length;
}
function yapCollator() {
  try {
    if (typeof Intl !== 'undefined' && Intl.Collator) return new Intl.Collator('tr', { sensitivity: 'base', numeric: true });
  } catch (e) {
    /* yedeğe geç */
  }
  return { compare: dogal };
}
// Intl.Collator kurmak ICU verisini yükler (zayıf cihazda onlarca ms): açılışta değil, ilk sıralamada kurulur.
let kurulu = null;
const collator = { compare: (a, b) => (kurulu || (kurulu = yapCollator())).compare(a, b) };

export const yedekKarsilastir = dogal;
// Ad karşılaştırma (Türkçe duyarsız, sayılar değerine göre): kategori sıralaması da aynı kuralı kullanır.
export const compareNames = (a, b) => collator.compare(a, b);

export const SORTS = [
  ['default', 'Varsayılan sıra'],
  ['az', 'A → Z'],
  ['za', 'Z → A'],
  ['new', 'Eklenme: yeniden eskiye'],
  ['old', 'Eklenme: eskiden yeniye'],
  ['rate', 'Puan: yüksekten düşüğe'],
  ['yearnew', 'Yıl: yeniden eskiye'],
  ['yearold', 'Yıl: eskiden yeniye'],
];

export const isSortMode = (m) => SORTS.some(([k]) => k === m);

// Yapım yılı: öğede yıl alanı varsa o, yoksa addaki “(2019)” / “[2019]” ya da adın sonundaki “ 2019”; bulunamazsa 0 (sıralamada sona gider). Adın tamamı yıl olan filmler (“1917”) yıl sayılmaz.
export function itemYear(it) {
  const f = String((it && it.year) || '').match(/(?:19|20)\d{2}/);
  if (f) return Number(f[0]);
  const name = String((it && it.name) || '');
  const re = /[(\[]\s*((?:19|20)\d{2})\s*[)\]]/g; // webOS 3 paketinde matchAll yok: exec döngüsü
  let last = 0;
  for (let m = re.exec(name); m; m = re.exec(name)) last = Number(m[1]);
  if (last) return last;
  const tail = name.match(/^.*\S\s+[-–]?\s*((?:19|20)\d{2})\s*$/);
  return tail ? Number(tail[1]) : 0;
}

// Eklenme zamanı yoksa (M3U) listedeki sıra yerine geçer: liste sonuna eklenenler daha yeni sayılır.
export function sortItems(items, mode) {
  if (!mode || mode === 'default' || items.length < 2) return items;
  const rows = items.map((it, i) => ({ it, i, t: it.added > 0 ? it.added : 0, r: Number(it.rating) > 0 ? Number(it.rating) : 0, y: mode === 'yearnew' || mode === 'yearold' ? itemYear(it) : 0 }));
  const byName = (a, b) => collator.compare(a.it.name, b.it.name) || a.i - b.i;
  if (mode === 'az') rows.sort(byName);
  else if (mode === 'za') rows.sort((a, b) => -collator.compare(a.it.name, b.it.name) || a.i - b.i);
  else if (mode === 'new') rows.sort((a, b) => b.t - a.t || b.i - a.i);
  else if (mode === 'old') rows.sort((a, b) => a.t - b.t || a.i - b.i);
  else if (mode === 'rate') rows.sort((a, b) => b.r - a.r || a.i - b.i);
  else if (mode === 'yearnew') rows.sort((a, b) => (b.y > 0) - (a.y > 0) || b.y - a.y || a.i - b.i); // yılı bilinmeyenler sonda
  else if (mode === 'yearold') rows.sort((a, b) => (b.y > 0) - (a.y > 0) || a.y - b.y || a.i - b.i);
  else return items;
  return rows.map((r) => r.it);
}
