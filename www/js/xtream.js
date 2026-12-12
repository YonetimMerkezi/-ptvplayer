// Xtream Codes API: adres kurma ve yanıtları ortak biçime çevirme.
import { decodeBase64Utf8, youtubeIdOf } from './util.js';

export function normalizeServer(server) {
  let s = String(server || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
  s = s.replace(/\/(player_api|get|xmltv|panel_api)\.php.*$/i, '');
  return s.replace(/\/+$/, '');
}

// Kullanıcının yapıştırdığı "http://host:port/get.php?username=..&password=.." bağlantısından alanları çıkarır.
export function parseXtreamLink(link) {
  try {
    const u = new URL(String(link).trim());
    const user = u.searchParams.get('username');
    const pass = u.searchParams.get('password');
    if (user && pass) return { server: u.origin + u.pathname.replace(/\/[^/]*\.php$/i, '').replace(/\/+$/, ''), user, pass };
  } catch {
    /* geçersiz bağlantı */
  }
  return null;
}

const q = encodeURIComponent;

export function apiUrl(cfg, action, params = {}) {
  const base = normalizeServer(cfg.server);
  let u = `${base}/player_api.php?username=${q(cfg.user)}&password=${q(cfg.pass)}`;
  if (action) u += `&action=${action}`;
  for (const [k, v] of Object.entries(params)) u += `&${k}=${q(v)}`;
  return u;
}

export function xmltvUrl(cfg) {
  return `${normalizeServer(cfg.server)}/xmltv.php?username=${q(cfg.user)}&password=${q(cfg.pass)}`;
}

export function liveUrl(cfg, streamId, ext = 'm3u8') {
  return `${normalizeServer(cfg.server)}/live/${q(cfg.user)}/${q(cfg.pass)}/${streamId}.${ext}`;
}

export function movieUrl(cfg, streamId, ext = 'mp4') {
  return `${normalizeServer(cfg.server)}/movie/${q(cfg.user)}/${q(cfg.pass)}/${streamId}.${ext || 'mp4'}`;
}

export function episodeUrl(cfg, episodeId, ext = 'mp4') {
  return `${normalizeServer(cfg.server)}/series/${q(cfg.user)}/${q(cfg.pass)}/${episodeId}.${ext || 'mp4'}`;
}

// Arşiv (catch-up) adresi: başlangıç zamanı sunucunun yerel saatiyle "YYYY-MM-DD:HH-MM" yazılır.
export function archiveStamp(ms, timeZone) {
  let fmt;
  try {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || undefined, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  } catch {
    fmt = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); // geçersiz saat dilimi: cihaz saati
  }
  const parts = fmt.formatToParts(new Date(ms));
  const g = (t) => parts.find((x) => x.type === t).value;
  return `${g('year')}-${g('month')}-${g('day')}:${g('hour')}-${g('minute')}`;
}

export function timeshiftUrl(cfg, streamId, startMs, durationMin, timeZone, ext = 'ts') {
  return `${normalizeServer(cfg.server)}/timeshift/${q(cfg.user)}/${q(cfg.pass)}/${Math.max(1, Math.round(durationMin))}/${archiveStamp(startMs, timeZone)}/${streamId}.${ext}`;
}

// Bağlantı durumu metni: { active, max } → "1/2 kullanımda", sınır doluysa full: true. Sağlayıcı bilgiyi vermiyorsa null.
export function connText(c) {
  if (!c || !(c.max > 0) || c.active == null) return null;
  return { text: `${c.active}/${c.max} kullanımda`, full: c.active >= c.max };
}

export function checkAuth(json) {
  const info = json && json.user_info;
  if (!info || typeof info !== 'object') return { ok: false, reason: 'Sunucu geçerli bir Xtream yanıtı vermedi.' };
  const auth = /^(1|true)$/i.test(String(info.auth)); // bazı paneller 1 yerine true döndürür
  if (!auth) return { ok: false, reason: 'Kullanıcı adı veya şifre hatalı.' };
  const status = String(info.status || 'Active');
  if (/disabled|banned/i.test(status)) return { ok: false, reason: 'Hesap devre dışı.' };
  if (/expired/i.test(status)) return { ok: false, reason: 'Abonelik süresi dolmuş.' };
  const exp = Number(info.exp_date);
  return {
    ok: true,
    expires: Number.isFinite(exp) && exp > 0 ? exp * 1000 : null,
    maxConnections: Number(info.max_connections) || null,
    activeConnections: Number.isFinite(Number(info.active_cons)) && String(info.active_cons) !== '' ? Number(info.active_cons) : null, // şu an açık bağlantı (izleyen cihaz) sayısı
    timezone: String((json.server_info && json.server_info.timezone) || ''),
  };
}

// Sunucular listelerde null/bozuk öğe döndürebilir; yalnız nesneler işlenir.
const objs = (list) => (Array.isArray(list) ? list.filter((x) => x && typeof x === 'object') : []);

function catMap(list) {
  const m = new Map();
  for (const c of objs(list)) m.set(String(c.category_id), String(c.category_name || '').trim());
  return m;
}

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

// Sağlayıcının verdiği TMDB sayısı ve IMDb kimliği (yoksa ''). Alan adları paneller arasında değişir.
export const tmdbOf = (o) => {
  const v = String((o && (o.tmdb_id || o.tmdb || o.tmdbid || o.themoviedb)) || '').trim();
  return /^\d{1,9}$/.test(v) && Number(v) > 0 ? v : '';
};
export const imdbOf = (o) => {
  const v = String((o && (o.imdb_id || o.imdb || o.imdbid)) || '').trim();
  return /^tt\d{5,10}$/.test(v) ? v : '';
};

export function mapLive(list, cats) {
  const cm = catMap(cats);
  return objs(list).map((s) => ({
    id: 'x' + s.stream_id,
    streamId: String(s.stream_id),
    kind: 'live',
    name: String(s.name || '').trim(),
    logo: s.stream_icon || '',
    group: cm.get(String(s.category_id)) || '',
    tvgId: s.epg_channel_id || '',
    num: num(s.num),
    archive: num(s.tv_archive) === 1,
    archiveDays: num(s.tv_archive_duration), // arşivin kaç gün geriye gittiği; yoksa 0 (geri sarmada 1 gün sayılır)
    added: num(s.added), // sağlayıcıya eklenme zamanı (sn): "yeni eklenenler önce" sıralaması için
  }));
}

// backdrop_path: bazı panellerde dizi, bazılarında düz metin; ilk geçerli adres alınır.
export function firstUrl(v) {
  const a = Array.isArray(v) ? v : [v];
  for (const x of a) if (typeof x === 'string' && /^https?:\/\//i.test(x.trim())) return x.trim();
  return '';
}

export function mapVod(list, cats) {
  const cm = catMap(cats);
  return objs(list).map((s) => ({
    id: 'm' + s.stream_id,
    streamId: String(s.stream_id),
    kind: 'movie',
    name: String(s.name || '').trim(),
    logo: s.stream_icon || '',
    group: cm.get(String(s.category_id)) || '',
    genre: typeof s.genre === 'string' ? s.genre.trim() : '', // bazı paneller liste yanıtında türü de verir; yoksa kategori adından çıkarılır
    ext: s.container_extension || 'mp4',
    rating: num(s.rating_5based || s.rating),
    added: num(s.added),
    tmdb: tmdbOf(s),
    imdb: imdbOf(s),
  }));
}

export function mapSeries(list, cats) {
  const cm = catMap(cats);
  return objs(list).map((s) => ({
    id: 'e' + s.series_id,
    seriesId: String(s.series_id),
    kind: 'series',
    name: String(s.name || '').trim(),
    logo: s.cover || '',
    group: cm.get(String(s.category_id)) || '',
    plot: s.plot || '',
    backdrop: firstUrl(s.backdrop_path),
    trailer: youtubeIdOf(s.youtube_trailer),
    rating: num(s.rating_5based || s.rating),
    added: num(s.last_modified),
    tmdb: tmdbOf(s),
    imdb: imdbOf(s),
  }));
}

// Görüntünün kare hızı, binde fps (23976, 25000): panelin dosyadan okuduğu bilgi (info.video.avg_frame_rate / r_frame_rate, "24000/1001").
// Bilinmiyorsa 0. Altyazının hangi hızda hazırlandığıyla karşılaştırılır (fark varsa altyazı film ilerledikçe kayar).
export function kareHizi(info) {
  const v = info && info.video;
  if (!v || typeof v !== 'object') return 0;
  const oku = (x) => {
    const m = /^(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/.exec(String(x || '').trim());
    if (!m) return 0;
    const f = Number(m[1]) / (m[2] ? Number(m[2]) || 1 : 1);
    return f > 5 && f < 121 ? Math.round(f * 1000) : 0;
  };
  return oku(v.avg_frame_rate) || oku(v.r_frame_rate);
}

// Sağlayıcı yanıtında altyazıyla ilgili dolu alanlar ("yol=değer", en çok 8). Standart bir alan yok: adı panelden panele değişir
// (subtitles, sub_url, altyazi…); tanı kaydında hangisinin geldiği görülsün diye anahtar adına göre aranır.
const ALTYAZI_ANAHTARI = /subtit|altyaz|caption|^subs?$|^srt|^vtt|_srt$|_vtt$/i;
export function altyaziAlanlari(o, yol = '', l = [], derinlik = 0) {
  if (!o || typeof o !== 'object' || derinlik > 4 || l.length >= 8) return l;
  for (const k of Object.keys(o)) {
    if (l.length >= 8) break;
    const d = o[k];
    const y = yol ? yol + '.' + k : k;
    const bos = d == null || d === '' || d === 0 || (Array.isArray(d) && !d.length) || (typeof d === 'object' && !Object.keys(d).length);
    if (ALTYAZI_ANAHTARI.test(k) && !bos) l.push(y + '=' + String(typeof d === 'object' ? JSON.stringify(d) : d).slice(0, 120));
    else if (d && typeof d === 'object') altyaziAlanlari(d, y, l, derinlik + 1);
  }
  return l;
}

export function mapSeriesInfo(json) {
  const info = (json && json.info) || {};
  const raw = (json && json.episodes) || {};
  const seasonsRaw = Array.isArray(raw) ? raw.map((eps, i) => [String(i + 1), eps]) : Object.entries(raw);
  const seasons = seasonsRaw
    .map(([season, eps]) => ({
      season: num(season),
      episodes: objs(eps).map((e) => ({
        id: 'ep' + e.id,
        episodeId: String(e.id),
        title: String(e.title || `Bölüm ${e.episode_num}`).trim(),
        episodeNum: num(e.episode_num),
        ext: e.container_extension || 'mp4',
        durationSec: num(e.info && e.info.duration_secs),
        plot: (e.info && e.info.plot) || '',
        logo: (e.info && e.info.movie_image) || '',
        fps: kareHizi(e.info), // altyazı hız uyumu için
        altyaziAlanlari: altyaziAlanlari(e), // sağlayıcının verdiği altyazı alanları (varsa; tanı kaydı)
      })),
    }))
    .filter((s) => s.episodes.length)
    .sort((a, b) => a.season - b.season);
  for (const s of seasons) s.episodes.sort((a, b) => a.episodeNum - b.episodeNum);
  return {
    plot: info.plot || '',
    cast: info.cast || '',
    director: info.director || '',
    genre: info.genre || '',
    year: info.releaseDate || info.release_date || '',
    rating: info.rating_5based || info.rating || '',
    logo: info.cover || '',
    trailer: youtubeIdOf(info.youtube_trailer), // sağlayıcının fragmanı (Türk yapımlarında Cinemeta'da çoğu zaman yok)
    originalName: String(info.o_name || info.original_name || '').trim(),
    tmdb: tmdbOf(info),
    imdb: imdbOf(info),
    seasons,
  };
}

export function mapVodInfo(json) {
  const i = (json && json.info) || {};
  return {
    plot: i.plot || i.description || '',
    cast: i.cast || i.actors || '',
    director: i.director || '',
    genre: i.genre || '',
    year: i.releasedate || i.release_date || '',
    country: i.country || '',
    rating: i.rating_5based || i.rating || '',
    durationSec: num(i.duration_secs),
    logo: i.movie_image || (Array.isArray(i.backdrop_path) ? i.backdrop_path[0] : '') || '',
    backdrop: firstUrl(i.backdrop_path),
    trailer: youtubeIdOf(i.youtube_trailer),
    originalName: String(i.o_name || i.original_name || '').trim(), // Türkçe adlı filmlerde IMDb eşleşmesi özgün adla da aranır
    tmdb: tmdbOf(i),
    imdb: imdbOf(i),
    fps: kareHizi(i), // altyazı hız uyumu için
    altyaziAlanlari: altyaziAlanlari(json), // sağlayıcının verdiği altyazı alanları (varsa; tanı kaydı)
  };
}

export function mapShortEpg(json) {
  return objs(json && json.epg_listings)
    .map((e) => ({
      s: num(e.start_timestamp) * 1000,
      e: num(e.stop_timestamp || e.end_timestamp) * 1000,
      t: decodeBase64Utf8(e.title),
      d: decodeBase64Utf8(e.description),
    }))
    .filter((e) => e.s && e.e)
    .sort((a, b) => a.s - b.s);
}

// get_simple_data_table: kanalın geçmiş ve gelecek programları; has_archive=1 olanlar arşivden izlenebilir.
// aralik: [başlangıç, bitiş] (ms) verilirse yalnız bu aralığa değen programların başlık ve açıklaması çözülür:
// tablo günlerce program taşır, TV'de hepsini çözmek arayüzü saniyelerce donduruyordu.
export function mapArchiveEpg(json, aralik) {
  const bas = aralik ? aralik[0] : -Infinity;
  const son = aralik ? aralik[1] : Infinity;
  const ham = objs(json && json.epg_listings);
  const l = [];
  for (let i = 0; i < ham.length; i++) {
    const p = ham[i];
    const s = num(p.start_timestamp) * 1000;
    const e = num(p.stop_timestamp || p.end_timestamp) * 1000;
    if (!s || !e || e <= bas || s >= son) continue;
    l.push({ s, e, t: decodeBase64Utf8(p.title), d: decodeBase64Utf8(p.description), archive: num(p.has_archive) === 1 });
  }
  return l.sort((a, b) => a.s - b.s);
}
