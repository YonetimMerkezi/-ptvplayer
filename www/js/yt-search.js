// Hazır fragman yoksa başlığı YouTube arama sayfasında arar ve en alakalı fragmanı seçer (anahtarsız; sayfadaki ytInitialData okunur).
// Sayfa düzeni değişirse ya da ağ yoksa boş döner; çağıran "YouTube’da ara" düğmesine düşer. Oynatma resmî gömülü oynatıcıyla yapılır.
import { fold } from './util.js';

export const YT_RESULTS = 'https://www.youtube.com/results';
export const FIND_TTL = 14 * 86400000;
export const FIND_MISS_TTL = 3600000;
export const FIND_SERIES_TTL = 12 * 3600000; // dizide her hafta yeni bölüm fragmanı çıkar: en güncelini görmek için kısa süre saklanır
// Yerel indirme eklentisi varsayılan olarak mobil tarayıcı kimliği gönderir; YouTube buna farklı (mobil) sayfa verir. Masaüstü kimliği ve onay çerezi
// ile ytInitialData'daki videoRenderer düzeni gelir. (Tarayıcıda user-agent başlığı yok sayılır; sorun değil.)
export const YT_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'accept-language': 'tr-TR,tr;q=0.9,en;q=0.8',
  cookie: 'SOCS=CAI; CONSENT=YES+1',
};
export const MAX_FOUND = 3; // doğrulanmış (en alakalı) fragman sayısı
export const MAX_LIST = 10; // yatay sonuç şeridindeki en çok video
export const MIN_SECONDS = 15;
export const MAX_SECONDS = 330; // fragman 5,5 dakikadan uzun değildir; uzunlar çoğunlukla tam film/özet

const trailerish = /trailer|fragman|teaser|tizer|resmi|official/i;
const unwanted = /reaction|tepki|anlatt|özet|ozet|recap|review|inceleme|yorum|bölüm|bolum|episode|sahne|scene|soundtrack|müzik|muzik|ending|explained|analiz|vlog|parody|parodi|fan[ -]?made|tiktok|shorts|tek parça|tek parca|film izle|full movie|tüm film/i;
// Dizide "45. Bölüm Fragmanı" asıl aranan fragmandır: bölüm sözcüğü elenmez (tam bölüm zaten süre sınırından geçemez; "izle" yine elenir)
const unwantedSeries = /reaction|tepki|anlatt|özet|ozet|recap|review|inceleme|yorum|sahne|scene|soundtrack|müzik|muzik|ending|explained|analiz|vlog|parody|parodi|fan[ -]?made|tiktok|shorts|tek parça|tek parca|full episode|tüm bölüm|bölüm izle|bolum izle|izle\b/i;
const officialChannel = /netflix|hbo|\bmax\b|disney|warner|sony|universal|paramount|prime video|amazon|apple tv|marvel|lucasfilm|lionsgate|a24|mgm|focus features|trt|tabii|exxen|gain|blutv|puhu|kanal d|show tv|star tv|\batv\b|tv8|yapım|yapim|film|pictures|studios/i;

const text = (v) => {
  if (!v) return '';
  if (typeof v === 'string') return v;
  if (typeof v.simpleText === 'string') return v.simpleText;
  return Array.isArray(v.runs) ? v.runs.map((r) => (r && r.text) || '').join('') : '';
};
const secondsOf = (s) => {
  const parts = String(s || '').trim().split(':').map(Number);
  if (!parts.length || parts.length > 3 || parts.some((n) => !Number.isFinite(n))) return 0;
  return parts.reduce((a, n) => a * 60 + n, 0);
};
const tokens = (s) => fold(s).split(/[^a-z0-9]+/).filter((t) => t.length > 1);
// Yayın zamanı ("3 gün önce", "2 weeks ago", "Yayınlanma tarihi: 1 ay önce") → kaç gün önce; okunamazsa -1
export function daysAgo(s) {
  const m = /(\d+)\s*(saniye|dakika|saat|gün|gun|hafta|ay|yıl|yil|second|minute|hour|day|week|month|year)/i.exec(String(s || ''));
  if (!m) return -1;
  const n = Number(m[1]);
  const u = fold(m[2]);
  const gun = /^(saniye|dakika|saat|second|minute|hour)/.test(u) ? 0 : /^(gun|day)/.test(u) ? 1 : /^(hafta|week)/.test(u) ? 7 : /^(ay|month)/.test(u) ? 30 : 365;
  return n * gun;
}
// Başlıktaki sezon ve bölüm numarası ("2. Sezon 45. Bölüm Fragmanı", "S02E05", "Episode 7", "Bölüm 12") → { season, episode } (yoksa 0)
export function episodeOf(title) {
  const t = fold(title);
  let season = 0;
  let episode = 0;
  const se = /\bs(\d{1,2})\s*e(\d{1,3})\b/.exec(t);
  if (se) return { season: Number(se[1]), episode: Number(se[2]) };
  const sz = /(\d{1,2})\s*\.?\s*sezon|sezon\s*(\d{1,2})|season\s*(\d{1,2})/.exec(t);
  if (sz) season = Number(sz[1] || sz[2] || sz[3]);
  const bl = /(\d{1,3})\s*\.?\s*bolum|bolum\s*(\d{1,3})|episode\s*(\d{1,3})/.exec(t);
  if (bl) episode = Number(bl[1] || bl[2] || bl[3]);
  return { season, episode };
}

// JS dizge değişmezinin içeriği ('\\x7b\\x22…' gibi kaçışlı) → düz metin
function unescapeJs(body) {
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch !== '\\') { out += ch; continue; }
    const n = body[++i];
    if (n === 'x') { out += String.fromCharCode(parseInt(body.substr(i + 1, 2), 16)); i += 2; }
    else if (n === 'u') { out += String.fromCharCode(parseInt(body.substr(i + 1, 4), 16)); i += 4; }
    else out += n === 'n' ? '\n' : n === 't' ? '\t' : n === 'r' ? '\r' : n;
  }
  return out;
}

// Parantez sayarak src[start] ('{') ile başlayan JSON nesnesinin kapanış dizinini bulur (dizge içindeki parantezler atlanır); yoksa -1.
function objectEnd(src, start) {
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return i;
  }
  return -1;
}

// Sayfadaki her ytInitialData geçişini sırayla dener: düz nesne ("= {…}") ya da kaçışlı dizge (JSON.parse('\\x7b…')). Çözülen her veri
// görüt(veri)'ye verilir; görüt doğru bir değer dönerse tarama durur ve o değer döner. (Üreteç/for-of kullanılmaz: LG webOS 3.x'in Chromium'unda
// Symbol.iterator yoktur, üreteç üzerinde for-of "Invalid attempt to iterate non-iterable instance" hatası verir.)
function eachInitialData(src, visit) {
  for (let from = 0; ; ) {
    const at = src.indexOf('ytInitialData', from);
    if (at < 0) return undefined;
    from = at + 13;
    const m = /^["'\]]*\s*=\s*(JSON\.parse\(\s*(['"])|\{)/.exec(src.slice(from, from + 80));
    if (!m) continue;
    const bodyAt = from + m[0].length;
    let data = null;
    try {
      if (m[2]) {
        let end = bodyAt;
        while (end < src.length && src[end] !== m[2]) end += src[end] === '\\' ? 2 : 1;
        data = JSON.parse(unescapeJs(src.slice(bodyAt, end)));
      } else {
        const start = bodyAt - 1;
        const end = objectEnd(src, start);
        if (end > start) data = JSON.parse(src.slice(start, end + 1));
      }
    } catch { data = null; /* bu geçiş çözülemedi; sonrakini dene */ }
    if (data) {
      const r = visit(data);
      if (r) return r;
    }
  }
}

// Masaüstü sayfada videoRenderer; mobil sayfada videoWithContextRenderer (başlık "headline") ya da compactVideoRenderer gelir.
const VIDEO_RENDERERS = ['videoRenderer', 'videoWithContextRenderer', 'compactVideoRenderer'];
const lengthOf = (v) => {
  const direct = secondsOf(text(v.lengthText));
  if (direct) return direct;
  const ov = Array.isArray(v.thumbnailOverlays) ? v.thumbnailOverlays : [];
  for (let i = 0; i < ov.length; i++) {
    const o = ov[i];
    const t = o && o.thumbnailOverlayTimeStatusRenderer && text(o.thumbnailOverlayTimeStatusRenderer.text);
    if (t) return secondsOf(t);
  }
  return 0;
};

// Arama sayfası HTML'i → [{ id, title, channel, seconds, verified }] (sayfadaki sırayla; kısa video/oynatma listesi/kanal olmayanlar)
export function parseYoutubeResults(html) {
  const src = String(html || '');
  const found = eachInitialData(src, (data) => {
    const out = [];
    const seen = {};
    const walk = (node, d) => {
      if (!node || typeof node !== 'object' || d > 40) return;
      if (Array.isArray(node)) { for (let i = 0; i < node.length; i++) walk(node[i], d + 1); return; }
      for (let r = 0; r < VIDEO_RENDERERS.length; r++) {
        const v = node[VIDEO_RENDERERS[r]];
        if (v && typeof v.videoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(v.videoId) && !seen[v.videoId]) {
          seen[v.videoId] = true;
          const badges = Array.isArray(v.ownerBadges) ? v.ownerBadges : [];
          out.push({
            id: v.videoId,
            title: text(v.title) || text(v.headline),
            channel: text(v.ownerText) || text(v.longBylineText) || text(v.shortBylineText),
            seconds: lengthOf(v),
            age: daysAgo(text(v.publishedTimeText)),
            verified: badges.some((b) => /VERIFIED|OFFICIAL/i.test(JSON.stringify((b && b.metadataBadgeRenderer) || {}))),
          });
        }
      }
      const keys = Object.keys(node);
      for (let k = 0; k < keys.length; k++) if (VIDEO_RENDERERS.indexOf(keys[k]) < 0) walk(node[keys[k]], d + 1);
    };
    walk(data, 0);
    return out.length ? out : null;
  });
  return found || [];
}

// Başlıkta geçen yıllar (1900–2099)
const yearsIn = (s) => (String(s || '').match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);

// Sonuçlardan en alakalı fragmanlar; resmî kanal şartı yoktur. YouTube Türkçe adı filmle eşleştirir (yabancı adlı resmî fragmanı da ilk sıraya koyar),
// bu yüzden ilk üç sıradaki fragman gibi görünen sonuçlar başlığı adla örtüşmese de kabul edilir; sonrakiler için başlığın aranan adla
// (Türkçe ya da özgün) örtüşmesi gerekir. Anlatım/özet/tam film, uygun olmayan süre ve aranan yıldan ±1'den fazla farklı başlık yılı elenir.
// Sıralama: YouTube sırası, başlığı ada uyanlar ve "official trailer / resmi fragman" yazanlar hafif öne geçer.
// series (dizi): bölüm fragmanları kabul edilir, yıl süzgeci yoktur (dizi yıllarca sürer) ve en güncel fragman öne gelir: adla örtüşenler önce,
// sonra en büyük sezon/bölüm numarası ("45. Bölüm Fragmanı"), aynı bölümde en yeni yayımlanan ("2. Fragman"), ardından olağan puan.
export const TOP_TRUSTED = 3;
export function pickTrailers(results, wanted = [], { year = 0, series = false } = {}) {
  const names = (Array.isArray(wanted) ? wanted : [wanted]).map(tokens).filter((t) => t.length);
  const overlap = (title) => {
    const have = tokens(title);
    return Math.max.apply(null, [0].concat(names.map((n) => n.filter((t) => have.indexOf(t) >= 0).length / n.length)));
  };
  const y = series ? 0 : Number(year) || 0;
  const bad = series ? unwantedSeries : unwanted;
  const age = (r) => (typeof r.age === 'number' && r.age >= 0 ? r.age : 1e9);
  return (Array.isArray(results) ? results : [])
    .map((r, i) => ({ r, i, official: !!r.verified || officialChannel.test(r.channel || ''), ov: overlap(r.title), ep: episodeOf(r.title) }))
    .filter(({ r, i, ov }) => {
      if (!trailerish.test(r.title) || bad.test(r.title) || r.seconds < MIN_SECONDS || r.seconds > MAX_SECONDS) return false;
      const ys = yearsIn(r.title);
      if (y && ys.length && !ys.some((v) => Math.abs(v - y) <= 1)) return false;
      return ov >= 0.6 || i < TOP_TRUSTED;
    })
    .map((x) => ({ ...x, score: 20 - x.i + (x.ov >= 0.6 ? 3 : 0) + (x.official ? 1 : 0) + (/official trailer|resmi fragman/i.test(x.r.title) ? 2 : 0) }))
    .sort((a, b) => {
      if (series) {
        const d = (b.ov >= 0.6) - (a.ov >= 0.6) || b.ep.season - a.ep.season || b.ep.episode - a.ep.episode || age(a.r) - age(b.r);
        if (d) return d;
      }
      return b.score - a.score || a.i - b.i;
    })
    .slice(0, MAX_FOUND)
    .map(({ r }) => ({ id: r.id, title: r.title, channel: r.channel, seconds: r.seconds }));
}

// Ekrandaki yatay sonuç şeridi: önce en alakalı fragmanlar (good: true; ilki oynatılır), sonra YouTube sırasıyla kalan makul videolar
// (süresi fragmana uygun, anlatım/özet/tam film değil, yılı uyumlu). Uygun fragman seçilemese de kullanıcı sonuçlardan kendisi seçebilir.
export function listTrailers(results, wanted = [], { year = 0, series = false } = {}) {
  const src = Array.isArray(results) ? results : [];
  const best = pickTrailers(src, wanted, { year, series }).map((p) => ({ ...p, good: true }));
  const y = series ? 0 : Number(year) || 0;
  const bad = series ? unwantedSeries : unwanted;
  const used = best.map((p) => p.id);
  const rest = src
    .filter((r) => used.indexOf(r.id) < 0 && !bad.test(r.title) && r.seconds >= MIN_SECONDS && r.seconds <= MAX_SECONDS)
    .filter((r) => { const ys = yearsIn(r.title); return !(y && ys.length && !ys.some((v) => Math.abs(v - y) <= 1)); })
    .map((r) => ({ id: r.id, title: r.title, channel: r.channel, seconds: r.seconds, good: false }));
  return best.concat(rest).slice(0, MAX_LIST);
}

export const resultsUrl = (query) => `${YT_RESULTS}?search_query=${encodeURIComponent(String(query || '').trim())}&sp=EgIQAQ%253D%253D`; // sp: yalnız videolar

// query ile arar → şerit listesi ([{ id, title, channel, seconds, good }]; ilk good olanlar en alakalı); sonuç yalnız sayfa okunabildiyse (video sayısı > 0)
// önbelleğe yazılır (uygun fragman çıkmayan liste kısa süre), ağ hatasında null döner ve yazılmaz.
// onInfo({ read, bytes, error, cached }): ekranda "neden bulunamadı" bilgisi göstermek için.
// series: dizi araması (bölüm fragmanları, en güncel önce; sonuç kısa süre saklanır)
export async function findTrailerOnYoutube({ net, cache = null, query, wanted = [], year = 0, series = false, now = Date.now(), onInfo = null }) {
  const q = String(query || '').trim();
  if (!q) return [];
  const info = (i) => { if (onInfo) onInfo(i); };
  const key = 'yt-trailer:v5:' + fold(q) + ':' + (series ? 'd' : Number(year) || 0);
  const hit = cache ? await cache.get(key).catch(() => null) : null;
  const ttl = (picks) => (!picks.some((p) => p.good) ? FIND_MISS_TTL : series ? FIND_SERIES_TTL : FIND_TTL);
  if (hit && Array.isArray(hit.picks) && typeof hit.at === 'number' && now - hit.at < ttl(hit.picks)) {
    info({ read: Number(hit.read) || hit.picks.length, bytes: 0, error: '', cached: true, first: Array.isArray(hit.first) ? hit.first : [] });
    return hit.picks;
  }
  let html;
  try {
    html = await net.text(resultsUrl(q), { fast: true, headers: YT_HEADERS });
  } catch (e) {
    info({ read: 0, bytes: 0, error: String((e && e.message) || e || 'bağlantı hatası'), cached: false });
    return null;
  }
  const results = parseYoutubeResults(html);
  const picks = listTrailers(results, wanted, { year, series });
  const first = results.slice(0, 2).map((r) => r.title);
  info({ read: results.length, bytes: String(html || '').length, error: '', cached: false, first });
  if (cache && results.length) await cache.set(key, { at: now, picks, read: results.length, first }).catch(() => {});
  return picks;
}

// Hiç fragman seçilemediğinde kullanıcıya gösterilecek kısa neden (tüm denemelerin bilgisinden).
export function describeFind(infos) {
  const list = (Array.isArray(infos) ? infos : []).filter(Boolean);
  if (!list.length) return '';
  const read = Math.max(...list.map((i) => Number(i.read) || 0));
  if (read > 0) {
    const first = (list.find((i) => Array.isArray(i.first) && i.first.length) || {}).first || [];
    const short = (t) => (t.length > 42 ? t.slice(0, 41) + '…' : t);
    return `YouTube aramasında ${read} video bulundu, uygun fragman çıkmadı${first.length ? ` (ilk sonuçlar: ${first.map((t) => `“${short(t)}”`).join(', ')})` : ''}`;
  }
  if (list.every((i) => i.error)) return `YouTube araması yapılamadı: ${String(list[0].error).slice(0, 60)}`;
  const kb = Math.round(Math.max(...list.map((i) => Number(i.bytes) || 0)) / 1024);
  return `YouTube sayfası okunamadı (${kb} KB yanıt, 0 video)`;
}
