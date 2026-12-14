// tvyayinakisi.com film yayın akışı ayrıştırıcısı. Ağ isteği UI katmanından verilir.
import { parseTvdebugunList, istDayStart } from './epg-free.js';
export const FILM_SCHEDULE_URL = 'https://www.tvyayinakisi.com/film-yayin-akisi/';

function decodeHtml(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

// Belirli bir CSS sınıfına sahip elemanları, iç içe aynı etiketler olsa da doğru kapatır. Dönen: [{ at: başlangıç konumu, html: içerik }]
function classBlocks(html, className) {
  const source = String(html || '');
  const opening = /<([a-z][\w:-]*)\b([^>]*)>/gi;
  const found = [];
  let match;
  while ((match = opening.exec(source))) {
    const attrs = match[2] || '';
    const classMatch = /\bclass\s*=\s*(["'])(.*?)\1/i.exec(attrs);
    if (!classMatch || !classMatch[2].split(/\s+/).includes(className)) continue;
    const tag = match[1];
    if (/\/\s*$/.test(attrs)) {
      found.push({ at: match.index, html: '' });
      continue;
    }
    const token = new RegExp('<\\/?' + tag + '\\b[^>]*>', 'gi');
    token.lastIndex = opening.lastIndex;
    let depth = 1, end = -1, t;
    while ((t = token.exec(source))) {
      if (/^<\//.test(t[0])) depth--;
      else if (!/\/\s*>$/.test(t[0])) depth++;
      if (depth === 0) { end = t.index; break; }
    }
    if (end < 0) continue;
    found.push({ at: match.index, html: source.slice(opening.lastIndex, end) });
    opening.lastIndex = token.lastIndex;
  }
  return found;
}
const classElements = (html, className) => classBlocks(html, className).map((b) => b.html);

function classText(html, names) {
  for (const name of names) {
    const blocks = classElements(html, name);
    if (blocks.length) return decodeHtml(blocks[0]);
  }
  return '';
}

// day: 0 bugün, 1 yarın. Sayfada gün sekmeleri ("Bugünün Filmleri", "Yarının Filmleri") ayrı listelerdir (<ul class="channel-flow-list">); kaçıncı listede olduğu günüdür.
// Saat "<strong>00</strong>:00" biçiminde de yazılabilir (etiketler atılınca "00 :00"): boşluklar atılır.
export function parseFilmSchedule(html) {
  const source = String(html || '');
  const out = [];
  const seen = new Set();
  const lists = [...source.matchAll(/<ul\b[^>]*\bclass\s*=\s*["'](?:[^"']*\s)?channel-flow-list(?:\s[^"']*)?["']/gi)].map((m) => m.index);
  const dayAt = (at) => Math.min(1, Math.max(0, lists.filter((x) => x < at).length - 1));
  // Site zaman zaman li yerine div/article kullanabiliyor; sınıf adına göre kapsayıcıyı bul.
  for (const { at, html: item } of classBlocks(source, 'channel-flow-list__item')) {
    const time = classText(item, ['time', 'channel-flow-list__time', 'program-time']).replace(/\s+/g, '');
    const title = classText(item, ['title', 'channel-flow-list__title', 'program-title']);
    const channel = classText(item, ['channel-name', 'channel', 'channel-flow-list__channel']);
    const hrefMatch = /class=["'][^"']*\b(?:channel-name|channel|channel-flow-list__channel)\b[^"']*["'][^>]*>[\s\S]*?<a\b[^>]*href=["']([^"']+)["']/i.exec(item);
    if (!/^\d{1,2}:\d{2}$/.test(time) || !title || !channel) continue;
    const day = dayAt(at);
    const key = day + '|' + time + '|' + title.toLocaleLowerCase('tr-TR') + '|' + channel.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ day, time, title, channel, channelUrl: hrefMatch ? hrefMatch[1] : '' });
  }
  // Sınıf adları değişse bile yayıncı kanal bağlantılarını esas al.
  if (!out.length) {
    const anchors = [...source.matchAll(/<a\b([^>]*href=["'][^"']*yayin-akisi[^"']*["'][^>]*)>([\s\S]*?)<\/a>/gi)];
    const timeRe = /\b([01]?\d|2[0-3]):([0-5]\d)\b/g;
    for (const a of anchors) {
      const before = source.slice(Math.max(0, a.index - 1400), a.index);
      const times = [...before.matchAll(timeRe)];
      const tm = times[times.length - 1];
      if (!tm) continue;
      const timeEnd = Math.max(0, a.index - 1400) + tm.index + tm[0].length;
      const rawTitle = source.slice(timeEnd, a.index);
      const title = decodeHtml(rawTitle)
        .replace(/^(?:bugünün filmleri|yarının filmleri|filtre|değiştir)\s*/i, '')
        .replace(/\s+/g, ' ').trim();
      const channel = decodeHtml(a[2]);
      if (!title || !channel || title.length > 180 || channel.length > 90) continue;
      // Aradaki alan başka bir program kartını içeriyorsa yanlış eşleşmeyi atla.
      if (/<a\b/i.test(rawTitle) || /\b(?:filtre|menü|kanallar)\b/i.test(title)) continue;
      const time = tm[0];
      const key = time + '|' + title.toLocaleLowerCase('tr-TR') + '|' + channel.toLocaleLowerCase('tr-TR');
      if (seen.has(key)) continue;
      seen.add(key);
      const href = /href=["']([^"']+)["']/i.exec(a[1]);
      out.push({ day: 0, time, title, channel, channelUrl: href ? href[1] : '' });
    }
  }
  return out;
}

// Ekran her açılışta siteye yeniden gitmesin: aynı gün (İstanbul) içinde 1 saat saklanır (bellekte ve kalıcı önbellekte)
export const FILM_SCHEDULE_TTL = 3600e3;
const FILM_CACHE_KEY = 'today-films:v1';
let filmMemo = null; // { day, at, result }
export async function loadFilmScheduleCached({ net, cache = null, now = Date.now(), load = loadFilmSchedule } = {}) {
  const day = istDayStart(now, 0);
  const fresh = (c) => c && c.day === day && now - Number(c.at || 0) < FILM_SCHEDULE_TTL && c.result && Array.isArray(c.result.films) && c.result.films.length;
  if (fresh(filmMemo)) return filmMemo.result;
  const saved = cache ? await cache.get(FILM_CACHE_KEY).catch(() => null) : null;
  if (fresh(saved)) {
    filmMemo = saved;
    return saved.result;
  }
  const result = await load({ net });
  filmMemo = { day, at: now, result };
  if (cache) await cache.set(FILM_CACHE_KEY, filmMemo).catch(() => {});
  return result;
}

export async function loadFilmSchedule({ net, url = FILM_SCHEDULE_URL } = {}) {
  if (!net || typeof net.text !== 'function') throw new Error('Ağ katmanı kullanılamıyor');
  let html = '';
  let films = [];
  let sourceUrl = url;
  let primaryError = '';
  try {
    html = await net.text(url, { fast: true, headers: { Accept: 'text/html' } });
    films = parseFilmSchedule(html);
  } catch (e) { primaryError = e.message || String(e); }
  // Ana sayfanın HTML sınıfları değişirse TV'de Bugün'ün ayrı film listesi yedek kaynaktır.
  if (!films.length) {
    const fallbackUrl = 'https://tvdebugun.net/bugun-hangi-film-var/';
    try {
      const fallbackHtml = await net.text(fallbackUrl, { fast: true, headers: { Accept: 'text/html' } });
      const parsed = parseTvdebugunList(fallbackHtml, istDayStart(Date.now(), 0));
      films = parsed.rows.map((r) => ({
        day: 0,
        time: new Date(r.s).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', hour12: false }),
        title: r.t,
        channel: r.ch,
        channelUrl: '',
      }));
      if (films.length) sourceUrl = fallbackUrl;
    } catch (e) {
      primaryError = [primaryError, e.message || String(e)].filter(Boolean).join(' · ');
    }
  }
  if (!films.length) {
    const bytes = html.length;
    const times = (html.match(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/g) || []).length;
    const channels = (html.match(/yayin-akisi/gi) || []).length;
    throw new Error(`Film listesi boş. Ana kaynak: ${primaryError || `HTML ${bytes} karakter, saat ${times}, kanal bağlantısı ${channels}`}. Yedek film kaynağında da kayıt bulunamadı.`);
  }
  return { films, fetchedAt: Date.now(), url: sourceUrl };
}
