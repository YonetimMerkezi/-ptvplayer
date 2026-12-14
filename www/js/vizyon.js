// Vizyondaki filmler: Türkiye sinemalarında şu an gösterilen filmler, yerel sinema sitelerinin "vizyonda" listelerinden alınır ve tek listede birleşir.
// Kaynaklar (öncelik sırasıyla): Beyazperde (sinema sayısına göre sıralı, en eksiksiz; sayfalı), Paribu Cineverse (yalnız "Vizyonda" sekmesi), Biletinial.
// Ağ isteği dışarıdan verilir (net.text). Bir kaynak alınamazsa diğerleri yine kullanılır; hepsi alınamazsa eski önbellek, o da yoksa fallback() (Cinemeta kataloğu).
import { fold, decodeEntities } from './util.js';

export const VIZYON_TTL = 6 * 3600000;
export const VIZYON_MAX = 120;
export const VIZYON_MIN = 5; // bundan az film gelirse liste "alınamadı" sayılır (bozuk sayfa)
export const BEYAZPERDE_URL = 'https://www.beyazperde.com/filmler/vizyondakiler/sinema-sayisi/';
export const BEYAZPERDE_PAGES = 6; // sayfa sayısı sayfadaki bağlantılardan okunur; okunamazsa en çok bu kadar sayfa denenir
export const PARIBU_URL = 'https://www.paribucineverse.com/vizyondakiler';
export const BILETINIAL_URL = 'https://www.biletinial.com/tr-tr/sinema';

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36', 'Accept-Language': 'tr-TR,tr;q=0.9' };
const MONTHS = { ocak: 1, subat: 2, mart: 3, nisan: 4, mayis: 5, haziran: 6, temmuz: 7, agustos: 8, eylul: 9, ekim: 10, kasim: 11, aralik: 12 };

// ---- HTML yardımcıları (kaynak sayfaların işaretlemesi değişse de çalışsın diye yalnız sıra ve bağlantı/görsel desenlerine dayanır) ----
const IMG_URL = /(?:https?:)?\/\/[^\s"'<>()]+?\.(?:jpe?g|png|webp)(?:\?[^\s"'<>()]*)?/i;
const attr = (tag, name) => {
  const m = new RegExp('(?<![\\w-])' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i').exec(tag);
  return m ? decodeEntities(m[1] !== undefined ? m[1] : m[2]).trim() : '';
};
const imgSrc = (tag) => {
  for (const n of ['data-src', 'data-original', 'data-lazy-src', 'src']) {
    const v = attr(tag, n);
    if (v && !/^data:/i.test(v)) return v;
  }
  const ss = attr(tag, 'srcset') || attr(tag, 'data-srcset');
  const first = ss.split(',')[0].trim().split(/\s+/)[0];
  if (first && !/^data:/i.test(first)) return first;
  const any = IMG_URL.exec(String(tag).replace(/^<img\b/i, '').replace(/(?<![\w-])alt\s*=\s*(?:"[^"]*"|'[^']*')/i, '')); // tembel yükleme başka bir öznitelikteyse (alt metni hariç) etikette geçen görsel adresi
  return any ? decodeEntities(any[0]) : '';
};
const textOf = (html) => decodeEntities(String(html || '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const absUrl = (u, origin) => {
  const s = String(u || '').trim();
  if (/^https:\/\//i.test(s)) return s;
  if (/^http:\/\//i.test(s)) return 'https://' + s.slice(7);
  if (s.startsWith('//')) return 'https:' + s;
  return s.startsWith('/') ? origin + s : '';
};
const cleanName = (s) => String(s || '').replace(/\s*(posteri|afişi|afisi)\s*$/i, '').replace(/\s+/g, ' ').trim();
const wordKey = (s) => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();

function dateOf(segment) {
  const m = /(\d{1,2})\s+(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s+((?:19|20)\d{2})/i.exec(String(segment || ''));
  if (!m) return { year: 0, date: '' };
  const mo = MONTHS[fold(m[2])];
  return { year: Number(m[3]), date: `${m[3]}-${String(mo).padStart(2, '0')}-${String(Number(m[1])).padStart(2, '0')}` };
}

// Kart ayrıntıları (Beyazperde kartı): bilgi satırı ("4 Aralık 2026 | 2s 23dk | Aile, Komedi"), yönetmen, oyuncular ve Türkçe konu (synopsis).
// Her alan yoksa boş kalır; konu çok kısaysa (bozuk/boş kart) alınmaz.
const PLOT_MAX = 900;
const divText = (seg, cls) => {
  const m = new RegExp('<div\\b[^>]*class\\s*=\\s*["\'][^"\']*\\b' + cls + '\\b[^"\']*["\'][^>]*>([\\s\\S]*?)</div>', 'i').exec(seg);
  return m ? textOf(m[1]) : '';
};
export const clipPlot = (t) => {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  if (s.length < 40) return '';
  if (s.length <= PLOT_MAX) return s;
  const cut = s.slice(0, PLOT_MAX);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return (end > 200 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…').trim();
};
// "2s 23dk" → 143, "95 dk" → 95; okunamazsa 0
export function runtimeOf(text) {
  const s = fold(text);
  const hm = /(\d{1,2})\s*s(?:a|aat)?\s*(\d{1,2})\s*d(?:k|akika)?\b/.exec(s);
  if (hm) return Number(hm[1]) * 60 + Number(hm[2]);
  const m = /\b(\d{2,3})\s*(?:dk|dakika)\b/.exec(s);
  return m ? Number(m[1]) : 0;
}
function cardDetails(seg) {
  const info = divText(seg, 'meta-body-info');
  const parts = info.split('|').map((x) => x.trim()).filter(Boolean);
  const last = parts.length > 1 ? parts[parts.length - 1] : '';
  const genres = last && !/\d/.test(last) ? last.split(',').map((x) => x.trim()).filter((x) => x.length >= 2 && x.length <= 30).slice(0, 4) : [];
  const director = divText(seg, 'meta-body-direction').replace(/^Yönetmen\s*/i, '').replace(/\s+,/g, ',').trim();
  const cast = divText(seg, 'meta-body-actor').replace(/^Oyuncular\s*:?\s*/i, '').replace(/\s+,/g, ',').trim();
  const syn = /class\s*=\s*["'][^"']*\bsynopsis\b[^"']*["'][^>]*>\s*<div\b[^>]*>([\s\S]*?)<\/div>/i.exec(seg);
  return { plot: clipPlot(syn ? textOf(syn[1]) : ''), genres, runtime: runtimeOf(info), director: director.slice(0, 120), cast: cast.slice(0, 240) };
}

// ---- Beyazperde ----
// Kart: görsel (alt = "<ad> posteri"), başlık bağlantısı (/filmler/film-<kimlik>/), tarih satırı ("13 Kasım 2026 | 1s 21dk | Animasyon"), yönetmen, oyuncular, konu.
// "Seanslar!" bağlantısı (/filmler/film-<kimlik>/seanslar/) ve oyuncu bağlantıları başlık sayılmaz.
// Sayfa başındaki arama önerileri de film sayfasına bağlantıdır ("Dijital Esaret", "Indiana Jones 5"…) ama kart değildir: kartın başlığından hemen önce "… posteri" görseli yoksa film sayılmaz.
export function parseBeyazperde(html) {
  const s = String(html || '');
  const imgs = [];
  for (const m of s.matchAll(/<img\b[^>]*>/gi)) {
    const rawAlt = attr(m[0], 'alt');
    if (!/posteri\s*$/i.test(rawAlt)) continue; // yalnız film kartı afişleri
    imgs.push({ at: m.index, src: absUrl(imgSrc(m[0]), 'https://www.beyazperde.com'), alt: cleanName(rawAlt) });
  }
  const links = [];
  for (const m of s.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']*\/filmler\/film-(\d+)\/?)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    if (/<img\b/i.test(m[3])) continue;
    const title = textOf(m[3]);
    if (title.length >= 2) links.push({ id: m[2], at: m.index, end: m.index + m[0].length, title });
  }
  const out = [];
  const seen = new Set();
  let prev = 0;
  links.forEach((l, i) => {
    if (seen.has(l.id)) return;
    const key = wordKey(l.title);
    const win = imgs.filter((x) => x.at >= prev && x.at < l.at); // önceki kartın başlığından bu başlığa kadar olan afişler
    const card = win.find((x) => wordKey(x.alt) === key) || win[win.length - 1];
    if (!card) return; // afişi yok: üst menü / arama önerisi / kenar çubuğu bağlantısı
    seen.add(l.id);
    const next = links.slice(i + 1).find((x) => !seen.has(x.id));
    const seg = s.slice(l.end, Math.min(next ? next.at : s.length, l.end + 1500));
    const d = dateOf(textOf(seg));
    const more = cardDetails(s.slice(l.end, Math.min(next ? next.at : s.length, l.end + 25000))); // konu kartın sonundadır (puanlardan sonra)
    out.push({ title: l.title, year: d.year, date: d.date, poster: card.src, url: `https://www.beyazperde.com/filmler/film-${l.id}/`, ...more });
    prev = l.end;
  });
  return out;
}

// Sayfadaki "?page=N" bağlantılarından en büyük sayfa numarası (yoksa 1)
export function lastPage(html) {
  let max = 1;
  for (const m of String(html || '').matchAll(/[?&;]page=(\d{1,3})/gi)) max = Math.max(max, Number(m[1]));
  return max;
}

// ---- Paribu Cineverse ----
// "Vizyonda" kartı: afiş (cdn-web.marsgate.tr), başlık (başlık etiketi), "İncele" bağlantısı (/<tür>-filmleri/<ad>-filmi-izle). "Yakında" sekmesindekilerin afişi yoktur: alınmaz.
export function parseParibu(html) {
  const s = String(html || '');
  const posters = [];
  for (const m of s.matchAll(/<img\b[^>]*>/gi)) {
    const src = imgSrc(m[0]);
    if (/marsgate\.tr/i.test(src) && /(movie_posters|\/poster\/)/i.test(src)) posters.push({ at: m.index, src, alt: cleanName(attr(m[0], 'alt')), title: attr(m[0], 'title') });
  }
  const out = [];
  const seen = new Set();
  posters.forEach((p, i) => {
    const end = i + 1 < posters.length ? posters[i + 1].at : Math.min(s.length, p.at + 3000);
    const seg = s.slice(p.at, end);
    const head = /<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(seg);
    const link = /href\s*=\s*["']([^"']*-filmi-izle[^"']*)["']/i.exec(seg);
    const generic = (t) => !t || /^(poster|afiş|afis|film)$/i.test(t);
    const title = textOf(head ? head[1] : '') || (generic(p.alt) ? '' : p.alt) || (generic(p.title) ? '' : p.title);
    const key = wordKey(title);
    if (!title || !key || seen.has(key)) return;
    seen.add(key);
    out.push({ title, year: 0, date: '', poster: p.src, url: link ? absUrl(link[1], 'https://www.paribucineverse.com') : '' });
  });
  return out;
}

// ---- Biletinial ----
// Kart: görsel bağlantısı <a href=".../tr-tr/sinema/<ad>" title="<Ad>"><img alt="<Ad>" src=".../Uploads/Films/…"></a> ve aynı adrese başlık bağlantısı.
export function parseBiletinial(html) {
  const s = String(html || '');
  const out = [];
  const seen = new Set();
  for (const m of s.matchAll(/<a\b([^>]*?)href\s*=\s*["']([^"']*\/tr-tr\/sinema\/([a-z0-9-]+))\/?["']([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const img = /<img\b[^>]*>/i.exec(m[5]);
    if (!img) continue;
    const poster = imgSrc(img[0]);
    if (!/Uploads\/Films\//i.test(poster)) continue;
    const title = cleanName(attr(img[0], 'alt') || attr(m[1] + ' ' + m[4], 'title'));
    if (!title || seen.has(m[3])) continue;
    seen.add(m[3]);
    out.push({ title, year: 0, date: '', poster, url: absUrl(m[2], 'https://biletinial.com') });
  }
  return out;
}

// ---- birleştirme ----
const STOP = new Set(['the', 'a', 'an']);
export function filmKey(title) {
  const w = wordKey(title).split(' ').filter(Boolean);
  if (w.length > 1 && STOP.has(w[0])) w.shift();
  return w.join(' ');
}
const hasNum = (k) => k.split(' ').some((w) => /^\d+$/.test(w));
const sansNum = (k) => k.split(' ').filter((w) => !/^\d+$/.test(w)).join(' ');
// Aynı film: ad aynı ("The Odyssey" ↔ "Odyssey") ya da yalnız bir tarafta sıra numarası var ("Pırıl 3: Kayıp Anahtarın Gizemi" ↔ "Pırıl: Kayıp Anahtarın Gizemi")
export function sameFilm(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const x = sansNum(a);
  return x.length >= 5 && x === sansNum(b) && hasNum(a) !== hasNum(b);
}

// lists: [{ id, items: [{ title, year, date, poster }] }] — öncelik sırasıyla. Çıktı: uygulamanın film kayıtları (Cinemeta kaydı yok: imdbId boş, kimlik "v:<ad>").
export function mergeLists(lists, max = VIZYON_MAX) {
  const films = [];
  for (const list of lists) {
    for (const it of list.items || []) {
      const name = String(it.title || '').trim();
      const key = filmKey(name);
      if (!name || !key) continue;
      const hit = films.find((f) => sameFilm(f._key, key));
      if (hit) {
        if (!hit.src.includes(list.id)) hit.src.push(list.id);
        for (const k of ['poster', 'year', 'date', 'plot', 'runtime', 'director', 'cast']) if (!hit[k] && it[k]) hit[k] = it[k];
        if (!hit.genres.length && Array.isArray(it.genres)) hit.genres = it.genres;
        if (it.url && !hit.pages.includes(it.url)) hit.pages.push(it.url);
        continue;
      }
      // pages: sinema sitelerindeki film sayfaları (öncelik sırasıyla); konu listede yoksa bilgi ekranı oradan alır
      films.push({
        _key: key, id: 'v:' + key.replace(/ /g, '-'), imdbId: '', type: 'movie', name, year: it.year || 0, date: it.date || '', poster: it.poster || '', trNames: [name], trGuess: [], local: true, src: [list.id],
        plot: it.plot || '', genres: Array.isArray(it.genres) ? it.genres : [], runtime: it.runtime || 0, director: it.director || '', cast: it.cast || '', pages: it.url ? [it.url] : [],
      });
    }
  }
  return films.slice(0, max).map(({ _key, ...f }) => f);
}

// ---- yükleme ----
const withTimeout = (p, ms) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('Sunucu zamanında yanıt vermedi')), ms);
  p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
});
const getText = (net, url) => net.text(url, { fast: true, headers: HEADERS });

async function loadBeyazperde(net) {
  const first = await getText(net, BEYAZPERDE_URL);
  const items = parseBeyazperde(first);
  const last = Math.min(BEYAZPERDE_PAGES, Math.max(lastPage(first), items.length >= 10 ? BEYAZPERDE_PAGES : 1)); // en çok 6 sayfa: sinema sayısına göre sıralı listenin sonu zaten diğer iki kaynakta var
  const pages = await Promise.allSettled(Array.from({ length: Math.max(0, last - 1) }, (_, i) => getText(net, `${BEYAZPERDE_URL}?page=${i + 2}`)));
  for (const p of pages) if (p.status === 'fulfilled') items.push(...parseBeyazperde(p.value));
  return items;
}

export const SOURCES = [
  { id: 'beyazperde', name: 'Beyazperde', load: loadBeyazperde },
  { id: 'paribu', name: 'Paribu Cineverse', load: async (net) => parseParibu(await getText(net, PARIBU_URL)) },
  { id: 'biletinial', name: 'Biletinial', load: async (net) => parseBiletinial(await getText(net, BILETINIAL_URL)) },
];

export const VIZYON_KEY = 'vizyon:v3'; // v3: Türkçe konu, tür, süre, yönetmen, oyuncular ve film sayfaları; v2: arama önerileri film sayılmıyor

// Ağa gitmeden kayıtlı liste (yaşı ne olursa olsun): ana sayfa satırı hemen dolar; eskiyse yenisi arka planda, açılış sakinleşince alınır.
// Dönüş: { films, at, stale (6 saatten eski mi), sources, fallback: false } | null
export async function readVizyonCache(cache, now = Date.now()) {
  const hit = cache ? await cache.get(VIZYON_KEY).catch(() => null) : null;
  if (!hit || !Array.isArray(hit.films) || !hit.films.length) return null;
  return { films: hit.films, at: hit.at, stale: now - Number(hit.at || 0) >= VIZYON_TTL, sources: hit.sources || [], fallback: false };
}

// Dönüş: { films, at, stale, sources: [{ id, name, count, error }], fallback }
// 6 saat önbellekten; hiçbir kaynak film vermezse eski önbellek (stale), o da yoksa fallback() (Cinemeta "yeni çıkanlar"), o da yoksa hata.
export async function loadVizyon({ net, cache = null, now = Date.now(), fallback = null, sources = SOURCES, timeoutMs = 25000 } = {}) {
  const key = VIZYON_KEY;
  const hit = cache ? await cache.get(key).catch(() => null) : null;
  const ok = hit && Array.isArray(hit.films) && hit.films.length;
  if (ok && now - Number(hit.at || 0) < VIZYON_TTL) return { films: hit.films, at: hit.at, stale: false, sources: hit.sources || [], fallback: false };
  const results = await Promise.allSettled(sources.map((s) => withTimeout(Promise.resolve().then(() => s.load(net)), timeoutMs)));
  const info = sources.map((s, i) => {
    const r = results[i];
    return r.status === 'fulfilled'
      ? { id: s.id, name: s.name, count: r.value.length, error: r.value.length ? '' : 'Film bulunamadı' }
      : { id: s.id, name: s.name, count: 0, error: String((r.reason && r.reason.message) || r.reason || 'hata').slice(0, 80) };
  });
  const lists = sources.map((s, i) => ({ id: s.id, items: results[i].status === 'fulfilled' ? results[i].value : [] }));
  const films = mergeLists(lists);
  if (films.length >= VIZYON_MIN) {
    if (cache) await cache.set(key, { at: now, films, sources: info }).catch(() => {});
    return { films, at: now, stale: false, sources: info, fallback: false };
  }
  if (ok) return { films: hit.films, at: hit.at, stale: true, sources: info, fallback: false };
  if (fallback) {
    const r = await fallback();
    return { ...r, sources: info, fallback: true };
  }
  const err = new Error('Vizyondaki filmler alınamadı');
  err.sources = info;
  throw err;
}

// "Beyazperde 62 · Paribu Cineverse 31 · Biletinial alınamadı (HTTP 403)"
export function sourcesNote(sources) {
  return (Array.isArray(sources) ? sources : []).map((s) => (s.error ? `${s.name} alınamadı (${s.error})` : `${s.name} ${s.count}`)).join(' · ');
}

// Sinema sitesinden afişi gelmeyen filmlerin afişini, bilgi ekranının kullandığı kaynaktan (IMDb kaydı) tamamlar.
// resolve(film) → { imdbId } | null; posterOf(imdbId, film) → https adresi | ''. Filmi yerinde günceller; eklenen afiş sayısını döner.
export async function fillPosters(films, { resolve, posterOf, max = 24, concurrency = 3 } = {}) {
  const need = (Array.isArray(films) ? films : []).filter((f) => f && f.local && !f.poster).slice(0, max);
  let added = 0;
  let next = 0;
  const work = async () => {
    while (next < need.length) {
      const f = need[next++];
      try {
        const o = f.imdbId ? { imdbId: f.imdbId } : await resolve(f);
        if (!o || !o.imdbId) continue;
        if (!f.imdbId) f.imdbId = o.imdbId;
        const url = await posterOf(f.imdbId, f);
        if (/^https:\/\//.test(String(url || ''))) {
          f.poster = url;
          added++;
        }
      } catch {
        /* bu filmin afişi bulunamadı: baş harfler kalır */
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, need.length) }, work));
  return added;
}

// ---- Konu yedekleri: listede konu yoksa sinema sitesinin film sayfası, o da yoksa Türkçe Vikipedi ----
// Film sayfası: önce bilinen konu kutuları (synopsis, content-txt, …), sonra sayfa açıklaması (og:description). Site tanıtım metni ("… bilet al") konu sayılmaz.
const PLOT_BOXES = ['synopsis', 'content-txt', 'film-ozet', 'film-konu', 'movie-description', 'film-description', 'ozet', 'konu', 'description'];
const BOILER = /(bilet|seans|satın al|satin al|vizyondaki filmler|beyazperde|paribu|biletinial|cineverse)/i;
export function pagePlot(html) {
  const s = String(html || '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ');
  for (const cls of PLOT_BOXES) {
    const re = new RegExp('<(div|p|section)\\b[^>]*class\\s*=\\s*["\'][^"\']*\\b' + cls + '\\b[^"\']*["\'][^>]*>([\\s\\S]*?)</\\1>', 'gi');
    for (const m of s.matchAll(re)) {
      const t = clipPlot(textOf(m[2]));
      if (t && !BOILER.test(t.slice(0, 120))) return t;
    }
  }
  for (const m of s.matchAll(/<meta\b[^>]*(?:name|property)\s*=\s*["'](?:og:description|description|twitter:description)["'][^>]*>/gi)) {
    const t = clipPlot(attr(m[0], 'content'));
    if (t && !BOILER.test(t)) return t;
  }
  return '';
}

// Türkçe Vikipedi özeti: "<ad> (<yıl> filmi)", "<ad> (film)", "<ad>" sırayla; yalnız açıklamasında film geçen ve (yıl biliniyorsa) yılı ±1 tutan madde
export const WIKI_TR = 'https://tr.wikipedia.org/api/rest_v1/page/summary/';
export async function wikiPlot(net, film) {
  const name = String((film && (film.trTitle || film.name)) || '').trim();
  if (!name) return '';
  const year = Number(film.year) || 0;
  const tries = [year ? `${name} (${year} filmi)` : '', `${name} (film)`, name].filter(Boolean);
  for (const t of tries) {
    let j = null;
    try {
      j = await net.json(WIKI_TR + encodeURIComponent(t.replace(/ /g, '_')), { fast: true });
    } catch {
      continue; // madde yok (404) ya da ağ hatası: sıradaki ad
    }
    if (!j || j.type !== 'standard') continue;
    const about = fold(`${j.description || ''} ${String(j.extract || '').slice(0, 240)}`);
    if (!/\bfilm/.test(about)) continue;
    const years = about.match(/\b(?:19|20)\d{2}\b/g) || [];
    if (year && years.length && !years.some((y) => Math.abs(Number(y) - year) <= 1)) continue;
    const plot = clipPlot(j.extract);
    if (plot) return plot;
  }
  return '';
}

// Bilgi ekranı için Türkçe konu: film sayfaları (sırayla), wiki açıksa Vikipedi. Dönen: { plot, src } ya da null.
// Bulunan konu 30 gün, hiçbir kaynakta bulunamayan film 1 gün saklanır (ağ hatasında saklanmaz).
export async function vizyonPlot({ net, cache = null, film, wiki = true, now = Date.now() } = {}) {
  if (!net || !film) return null;
  const key = `vizyon-konu:v1:${wiki ? 'w' : 's'}:${film.id || filmKey(film.name)}`;
  const hit = cache ? await cache.get(key).catch(() => null) : null;
  if (hit && typeof hit.at === 'number' && now - hit.at < (hit.plot ? 30 * 864e5 : 864e5)) return hit.plot ? { plot: hit.plot, src: hit.src || '' } : null;
  let out = null;
  let answered = false;
  for (const url of Array.isArray(film.pages) ? film.pages : []) {
    try {
      const plot = pagePlot(await getText(net, url));
      answered = true;
      if (plot) {
        out = { plot, src: url };
        break;
      }
    } catch {
      /* bu sayfa alınamadı: sıradaki */
    }
  }
  if (!out && wiki) {
    const plot = await wikiPlot(net, film).catch(() => '');
    answered = true;
    if (plot) out = { plot, src: 'vikipedi' };
  }
  if (cache && (out || answered)) await cache.set(key, { at: now, plot: out ? out.plot : '', src: out ? out.src : '' }).catch(() => {});
  return out;
}

