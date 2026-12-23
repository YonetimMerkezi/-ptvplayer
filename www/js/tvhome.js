// Android TV ana ekranındaki "Devam et" satırı (Watch Next) için liste ve derin bağlantı (saf mantık).

export const WATCH_NEXT_LIMIT = 8;
const SCHEME = 'iptvpro://play';

// Devam edilebilir (yarıda bırakılmış) film ve bölümler: dizide yalnız en son bölüm, en yeni üstte.
// entries: store.continueWatching çıktısı { id, kind: 'movie'|'episode', name, logo, parent, pos, dur, at }
export function watchNextItems(entries, { limit = WATCH_NEXT_LIMIT } = {}) {
  const seen = new Set();
  const out = [];
  const sorted = (entries || []).filter((p) => p && p.id && p.dur > 0 && p.pos >= 15000 && p.pos / p.dur < 0.95).sort((a, b) => (b.at || 0) - (a.at || 0));
  for (const p of sorted) {
    const key = p.kind === 'episode' && p.parent ? 'p:' + p.parent : 'i:' + p.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: String(p.id), kind: p.kind === 'episode' ? 'episode' : 'movie', title: String(p.name || ''), poster: p.logo || '', parent: p.parent ? String(p.parent) : '', pos: Math.round(p.pos), dur: Math.round(p.dur), at: p.at || 0 });
    if (out.length >= limit) break;
  }
  return out;
}

// iptvpro://play?src=..&kind=movie|episode|live|series&id=..&parent=..&pos=..&view=1
// view=1: oynatmak yerine ayrıntı sayfası açılır (ana ekran satırlarındaki film ve dizi kartları); kind=series yalnız ayrıntı sayfasıdır.
export function deepLink({ src = '', kind, id, parent = '', pos = 0, view = false }) {
  const q = new URLSearchParams();
  if (src) q.set('src', src);
  q.set('kind', kind);
  q.set('id', String(id));
  if (parent) q.set('parent', String(parent));
  if (pos > 0) q.set('pos', String(Math.round(pos)));
  if (view) q.set('view', '1');
  return `${SCHEME}?${q.toString()}`;
}

export function parseDeepLink(uri) {
  if (typeof uri !== 'string' || !uri.startsWith(SCHEME)) return null;
  let q;
  try {
    q = new URL(uri.replace('iptvpro://', 'http://x/')).searchParams;
  } catch {
    return null;
  }
  const kind = q.get('kind');
  const id = q.get('id');
  if (!id || !['movie', 'episode', 'live', 'series'].includes(kind)) return null;
  const pos = Number(q.get('pos'));
  const link = { src: q.get('src') || '', kind, id, parent: q.get('parent') || '', pos: Number.isFinite(pos) && pos > 0 ? pos : 0 };
  if (q.get('view') === '1') link.view = true;
  return link;
}

// Eklentiye giden satır: derin bağlantı eklenir.
export function watchNextPayload(items, src) {
  return items.map((it) => ({ ...it, uri: deepLink({ src, kind: it.kind, id: it.id, parent: it.parent, pos: it.pos }) }));
}

// Android TV ana ekranındaki kendi satırlarımız (önizleme kanalları): yeni filmler, yeni diziler, favori kanallar, favori filmler ve favori diziler. Kart film/dizide ayrıntı sayfasını, kanalda yayını açar.
export const HOME_ROW_LIMIT = 30; // satır başına kart (yeni eklenenler en çok 40 adaydan seçilir)
const ROW_TITLES = {
  tr: { movies: 'Yeni eklenen filmler', series: 'Yeni eklenen diziler', live: 'Favori kanallar', favMovies: 'Favori filmler', favSeries: 'Favori diziler' },
  en: { movies: 'Newly added movies', series: 'Newly added series', live: 'Favorite channels', favMovies: 'Favorite movies', favSeries: 'Favorite series' },
};
// rows: { movies, series, live, favMovies, favSeries } her biri [{ id, title, poster }] ; dönüş: eklentiye giden satırlar (kimliği ya da adı olmayan kart atlanır)
// opts.moviesTitle: film satırı sağlayıcının bir kategorisinden dolduruldu (ör. "Vizyon Filmleri") → satır o kategorinin kendi adını alır
export function homeRowsPayload(rows, src, lang = 'tr', opts = {}) {
  const names = ROW_TITLES[lang === 'en' ? 'en' : 'tr'];
  const row = (key, kind, view) => ({
    key,
    title: key === 'movies' && opts && opts.moviesTitle ? String(opts.moviesTitle) : names[key],
    items: ((rows && rows[key]) || [])
      .filter((it) => it && it.id != null && it.title)
      .slice(0, HOME_ROW_LIMIT)
      .map((it) => ({ id: String(it.id), title: String(it.title), poster: it.poster || '', uri: deepLink({ src, kind, id: it.id, view }) })),
  });
  return [row('movies', 'movie', true), row('series', 'series', true), row('live', 'live', false), row('favMovies', 'movie', true), row('favSeries', 'series', true)];
}
