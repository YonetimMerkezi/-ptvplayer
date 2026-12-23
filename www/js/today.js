// "Bugün TV'de": TV rehberindeki programları tür (spor / film / dizi) ve kanala göre süzer. Saf mantık; ekran today-ui.js'tedir.
import { fold } from './util.js';
import { findPrograms } from './sports.js';

export const KINDS = [
  ['spor', 'Spor'],
  ['film', 'Film'],
  ['dizi', 'Dizi'],
];
export const MAX_ROWS = 400;
const DAY_MS = 24 * 3600e3;

// Rehberin <category> bilgisi (p.c) en güvenilir kaynaktır; yoksa (eski önbellek, kategorisiz rehber) başlık ve açıklamadan yalnız çok belirgin kalıplar.
const RE_SERIES_CAT = /\b(dizi|series|serial|soap|sitcom|telenovela|tv show)\b/;
const RE_FILM_CAT = /\b(film|filmi|movie|movies|sinema|cinema|drama|dramatic|comedy|komedi|action|aksiyon|adventure|macera|romance|romantik|thriller|gerilim|horror|korku|western|science fiction|sci-fi|bilim kurgu|animation|animasyon|documentary|belgesel)\b/;
const RE_SPORT_CAT = /\b(spor|sport|sports|futbol|football|soccer|basket|basketbol|basketball|voleybol|volleyball|tenis|tennis|formula|motorsport|boks|boxing|gures|golf|rugby|hentbol)\b/;
const RE_NEWS = /\b(haber|haberleri|bulten|magazin|news)\b/;
const RE_SPORT_TITLE = /\b(maci|macin|maclar|maclari|canli mac|mac ozeti|super lig|premier lig|sampiyonlar ligi|uefa|euroleague|nba|formula 1|f1|la liga|bundesliga|serie a|tff|[1-3]\.\s?lig|avrupa ligi|konferans ligi|dunya kupasi|avrupa sampiyonasi|futbol|basketbol|voleybol|karsilasmasi)\b/;
const RE_SERIES_TITLE = /(\b\d{1,3}\s*\.?\s*bolum\b|\bsezon\b|\bs\d{1,2}\s*e\d{1,3}\b)/;
const RE_SERIES_DESC = /\b(dizisi|dizisinin|dizinin|yerli dizi|dizi bolumu|yeni bolum)\b/;
const RE_FILM_TITLE = /^(film|sinema)\s*[:\-–]/;
const RE_EPISODE = /\b(\d{1,3}\s*\.?\s*bolum|sezon|s\d{1,2}\s*e\d{1,3})\b/;
const RE_NON_FILM = /\b(haber|haberleri|bulten|news|talk show|sohbet|magazin|magazine|reality|yarismasi|yarisma|cocuk|cocuklar|cizgi film|muzik|music|konser|hava durumu|weather|vaaz|ibadet|egitim|education|game show|program)\b/;

// Kanal türü ve program türü sık sorulur (Bugün TV'de her çizimde aynı programlar için birkaç kez, on binlerce program): sonuçlar saklanır.
// Kanal türü ada göre; program türü program nesnesine göre (rehber aynı programı her seferinde aynı nesneyle verir), yoksa başlık/tür/açıklamaya göre.
const channelKindMemo = new Map();
const kindByProg = new WeakMap();
const kindByText = new Map();
const MEMO_MAX = 20000;
export function channelKind(name) {
  const key = String(name || '');
  let k = channelKindMemo.get(key);
  if (k === undefined) {
    k = channelKindOf(key);
    if (channelKindMemo.size > MEMO_MAX) channelKindMemo.clear();
    channelKindMemo.set(key, k);
  }
  return k;
}
const NEWS_CHANNEL = /(^| )(a para|news|ntv|cnn|cnn turk|halk tv|sozcu|sozcu tv|tele1|tele 1|tv100|tv 100|ulke tv|bloomberg|bloomberg ht|ekoturk|euronews|al jazeera|aljazeera|france 24|trt world|dw|sky news|bbc world|tv net|tvnet|krt)( |$)/;
function channelKindOf(name) {
  const n = fold(String(name || '')).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!n) return '';
  // Kanal türü EPG başlığından/kategorisinden üstündür.
  // Haber ve ekonomi kanalları: programları film, dizi ya da spor sayılmaz (ör. Haber Global'deki "Kontra" programı, adı bir filmle
  // aynı olduğu için Film sekmesine giriyordu). Ad başındaki ülke/kalite etiketi ("TR: … HD") eşleşmeyi bozmaz.
  if (NEWS_CHANNEL.test(n) || n.replace(/ /g, '').includes('haber')) return 'ignore';
  if (/(^| )fb tv( |$)/.test(n)) return 'spor';
  // Bazı IPTV listeleri kanal adının başına ülke/kalite etiketi ekliyor: "TR: SPORTS TV HD".
  if (/(^| )(a spor|trt spor|trt spor yildiz|s sport|s sports|bein sport|bein sports|sports tv|sport tv|tivibu spor|eurosport|b spor)( |$)/.test(n) || n.includes('b n sp rts') || n.includes('b n sports')) return 'spor';
  if (n === 'bein series' || n.startsWith('bein series ')) return 'dizi';
  if (n.includes('sinema') || n.includes('cinema') || n.includes('bein movies') || n.includes('moviesmart') || n.includes('movie smart') || n.includes('movie channel') || n.includes('filmbox') || n.includes('film box') || n.includes('film club') || n.includes('cinefilm') || n.startsWith('cine ') || n.startsWith('cine 1')) return 'film';
  return '';
}

export function kindOf(p) {
  if (p && typeof p === 'object') {
    const hit = kindByProg.get(p);
    if (hit !== undefined) return hit;
  }
  const text = `${(p && p.c) || ''}\u0001${(p && p.t) || ''}\u0001${(p && p.d) || ''}`;
  let k = kindByText.get(text);
  if (k === undefined) {
    k = kindOfText(p);
    if (kindByText.size > MEMO_MAX) kindByText.clear();
    kindByText.set(text, k);
  }
  if (p && typeof p === 'object') kindByProg.set(p, k);
  return k;
}
function kindOfText(p) {
  const c = fold(String((p && p.c) || ''));
  const t = fold(String((p && p.t) || ''));
  const d = fold(String((p && p.d) || ''));

  // EPG kategori ve program başlığı açıkça tür belirtiyorsa kullan.
  if (RE_SPORT_CAT.test(c)) return RE_NEWS.test(c) || RE_NEWS.test(t) ? '' : 'spor';
  if (RE_SERIES_CAT.test(c)) return 'dizi';
  if (RE_NON_FILM.test(c)) return '';
  if (RE_SERIES_TITLE.test(t) || RE_EPISODE.test(d)) return 'dizi';
  if (RE_SPORT_TITLE.test(t) && !RE_NEWS.test(t)) return 'spor';
  if (RE_NEWS.test(c) || RE_NEWS.test(t)) return '';
  if (['film', 'filmi', 'movie', 'movies', 'sinema', 'cinema'].some((word) => c.includes(word)) || RE_FILM_TITLE.test(t) || /\b(film|filmi|movie|movies|sinema|cinema)\b/.test(t)) return 'film';
  // Açıklamada "… dizisinin yeni bölümü" gibi açık dizi ifadesi (rehber tür yazmamış ya da "Drama" yazmış olabilir)
  if (RE_SERIES_DESC.test(d) && !RE_NON_FILM.test(c)) return 'dizi';
  const sharedFilmGenre = RE_FILM_CAT.test(c) || RE_FILM_CAT.test(d);
  if (sharedFilmGenre && RE_EPISODE.test(t)) return 'dizi';
  if (RE_NON_FILM.test(c) || RE_NON_FILM.test(t)) return '';
  // Süre tek başına film kanıtı değildir; haber, spor, yarışma ve dizi
  // yayınları uzun sürdükleri için bu yolla yanlış sınıflandırılmamalıdır.
  return '';
}

// Program film/dizi/spor değil ama türü BİLİNİYOR mu (haber, yarışma, söyleşi, çocuk, müzik, "Program"…)? Bilinen başka türdeki program film
// aramasına gönderilmez (ör. "Show Ana Haber", "Var Mısın Yok Musun"): ağ ve süre boşa harcanmaz, yanlış eşleşme olmaz.
export function knownOther(p) {
  if (kindOf(p)) return false;
  const c = fold(String((p && p.c) || ''));
  const t = fold(String((p && p.t) || ''));
  return RE_NON_FILM.test(c) || RE_NEWS.test(c) || RE_NON_FILM.test(t) || RE_NEWS.test(t);
}

// Maç listesi → spor sayılacak rehber programları ("kimlik|başlangıç" anahtarları). Rehber çoğu maçı "Canlı Maç" ya da kısaltmayla
// ("GS-FB") yazar ya da hiç tür vermez; spor ekranının maç listesi (saat, takımlar, kanal adları) bu programları tanır.
// matches: [{ t, home, away, channels: [kanal adı] }]; chanIds(adlar) → kullanıcının kanal kimlikleri (Set).
//  a) Kanal + saat: program maçın kanallarından birinde, maçtan en çok 30 dk önce / 15 dk sonra başlıyor, maç başladığında sürüyor ve en az 60 dk.
//  b) Ad: başlıkta iki takımın adı da geçiyor ve saat maça yakın (spor ekranının rehber eşleştirmesiyle aynı kural).
export function sportsKeys(entries, matches, chanIds = () => new Set()) {
  const keys = new Set();
  if (!Array.isArray(matches) || !matches.length) return keys;
  const list = (entries || []).filter((x) => x && x.p);
  for (const m of matches) {
    if (!m || !Number.isFinite(m.t)) continue;
    const ids = m.channels && m.channels.length ? chanIds(m.channels) : new Set();
    if (ids.size) {
      for (const x of list) {
        const p = x.p;
        if (ids.has(String(x.id)) && p.s >= m.t - 30 * 60e3 && p.s <= m.t + 15 * 60e3 && p.e > m.t && p.e - p.s >= 60 * 60e3) keys.add(`${x.id}|${p.s}`);
      }
    }
    if (m.home && m.away) for (const h of findPrograms({ t: m.t, home: { name: m.home }, away: { name: m.away } }, list)) keys.add(`${h.id}|${h.p.s}`);
  }
  return keys;
}

// Film yayın akışı (sitenin listesi) ile rehberdeki aynı film tek kayıt olur: aynı kanal, başlangıç ±10 dk, ad aynı ya da çok benzer
// (dice ≥ 0,75; "Köstebek & Dostları" ↔ "Köstebek ve Dostları"). Eşleşen rehber kaydı film listesinden çıkar; sitenin kaydı rehberin gerçek
// başlangıç/bitiş saatini ve açıklamasını alır. Rehberde karşılığı yoksa bitiş: o kanalda sonraki programın başlangıcı (1–4 saat içindeyse), yoksa +2 saat.
// ext, epg: [{ id, p: { s, e, t, d } }]. Dönen: { ext: zenginleşmiş site kayıtları, dup: listeden çıkacak rehber kayıtları (Set) }
export function mergeFilmSources(ext, epg, sim = () => 0) {
  const byCh = new Map();
  for (const y of epg || []) {
    const k = String(y.id);
    if (!byCh.has(k)) byCh.set(k, []);
    byCh.get(k).push(y);
  }
  for (const list of byCh.values()) list.sort((a, b) => a.p.s - b.p.s);
  const key = (t) => fold(String(t || '')).replace(/[^a-z0-9]+/g, '');
  const same = (a, b) => key(a) === key(b) || sim(a, b) >= 0.75;
  const dup = new Set();
  const out = (ext || []).map((x) => {
    const list = byCh.get(String(x.id)) || [];
    const hit = list.find((y) => !dup.has(y) && Math.abs(y.p.s - x.p.s) <= 10 * 60e3 && same(y.p.t, x.p.t));
    if (hit) {
      dup.add(hit);
      return { ...x, p: { ...x.p, s: hit.p.s, e: hit.p.e, d: hit.p.d || x.p.d || '' } };
    }
    const next = list.find((y) => y.p.s >= x.p.s + 60 * 60e3);
    const e = next && next.p.s <= x.p.s + 4 * 3600e3 ? next.p.s : x.p.s + 120 * 60e3;
    return { ...x, p: { ...x.p, e } };
  });
  return { ext: out, dup };
}

// Yerel takvim gününün başlangıcı; offset: 0 bugün, 1 yarın
export function dayStart(now, offset = 0) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.getTime();
}

// Seçili kanallar boşsa bütün rehber kanalları. entries: [{ id: kanal öğesi no, p: program }] (aynı program+kanal tekrar etmez).
// Döner: { rows: [{ id, p, kind, state: 'past'|'now'|'next' }] başlangıç sırasıyla, counts: { spor, film, dizi }, truncated }
// Dizi akışı kaynağında (haftalık dizi programı) adı geçen dizilerin sadeleşmiş başlıkları → rehber tür yazmasa da dizi sayılır
export const seriesTitleKey = (t) => fold(String(t || '')).replace(/[^a-z0-9]+/g, '');
// Aynı ad gün boyunca onlarca kez geçer ve her çizimde yeniden sorulur: sonuç ad listesi değişene dek saklanır
const knownMemo = new WeakMap(); // ad listesi → Map(program adı → sonuç)
const isKnownSeries = (p, titles) => {
  if (!titles || !titles.size) return false;
  let m = knownMemo.get(titles);
  if (!m) knownMemo.set(titles, (m = new Map()));
  const name = String(p.t || '');
  let r = m.get(name);
  if (r === undefined) m.set(name, (r = knownSeries(name, titles)));
  return r;
};
const knownSeries = (name, titles) => {
  const t = seriesTitleKey(name);
  if (!t) return false;
  if (titles.has(t)) return true;
  for (const k of titles) if (k.length >= 6 && t.startsWith(k) && /^\d{1,3}(bolum)?/.test(t.slice(k.length))) return true; // "Gönül Dağı 45. Bölüm"
  return false;
};

const channelKeyMemo = new Map();
function channelKeyOf(channel) {
  const key = String(channel || '');
  let k = channelKeyMemo.get(key);
  if (k === undefined) {
    k = fold(key).replace(/[^a-z0-9]+/g, '').replace(/^tr/, '').replace(/(uhd|fhd|hd|hevc)$/g, '');
    if (channelKeyMemo.size > MEMO_MAX) channelKeyMemo.clear();
    channelKeyMemo.set(key, k);
  }
  return k;
}

export function todayRows({ entries, kind, now, day = 0, includePast = false, maxRows = MAX_ROWS, seriesTitles = null }) {
  const from = dayStart(now, day);
  const to = from + DAY_MS;
  const seen = new Set();
  const counts = { spor: 0, film: 0, dizi: 0 };
  const rows = [];
  // entry.hint: dışarıdan gelen tür kanıtı (ör. adı kullanıcının film kütüphanesinde geçiyor); yalnız rehber hiçbir tür çıkarmıyorsa ve programın kendi türü (p.c) boşsa kullanılır (haber/yarışma gibi bilinen türü ezmez).
  for (const { id, p, channel, hint } of entries) {
    if (!p || p.s < from || p.s >= to) continue;
    const byChannel = channelKind(channel);
    if (byChannel === 'ignore') continue;
    const channelKey = channelKeyOf(channel);
    const title = channelKey === 'kanald' ? fold(String(p.t || '')).replace(/[^a-z0-9]+/g, '') : '';
    const kanalDSeries = channelKey === 'kanald' && [
      'gullervegunahlar', 'daha17', 'uzaksehir', 'esrefruya', 'haysiyet',
      'uckizkardes', 'kucukaga', 'yaprakdokumu', 'siyahbeyazask', 'ikizlermemocan',
    ].some((name) => title === name || title.startsWith(name));
    const k = byChannel || (kanalDSeries ? 'dizi' : kindOf(p) || (isKnownSeries(p, seriesTitles) && !RE_NEWS.test(fold(String(p.c || ''))) ? 'dizi' : '') || (!p.c && KINDS.some(([id]) => id === hint) ? hint : ''));
    if (!k) continue;
    const key = `${id}|${p.s}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const past = p.e <= now;
    if (!past || includePast) counts[k]++;
    if (k !== kind) continue;
    if (past && !includePast) continue;
    rows.push({ id, p, kind: k, state: past ? 'past' : p.s <= now ? 'now' : 'next' });
  }
  rows.sort((a, b) => a.p.s - b.p.s || String(a.id).localeCompare(String(b.id)));
  return { rows: rows.slice(0, maxRows), counts, truncated: rows.length > maxRows };
}

// Kanal seçimi tercihinde yalnız metin kimlikleri tutulur (bozuk/eski kayıt olursa boş)
export const normalizeChannels = (v) => (Array.isArray(v) ? [...new Set(v.map(String))].slice(0, 200) : []);

// Yeni arayüz: programlar yatay satırlara bölünür. "Şimdi yayında" ilk satırdır; kalanlar başlangıç saatine (yerel) göre Sabah / Öğleden sonra / Akşam / Gece.
// Boş dilim çıkmaz; her satırda sıra korunur (rows zaten saate göre sıralıdır). rows: todayRows().rows ({ id, p, state }).
export const SLOTS = [['morning', 'Sabah', 0, 12], ['noon', 'Öğleden sonra', 12, 17], ['evening', 'Akşam', 17, 21], ['night', 'Gece', 21, 24]];
export function todaySlots(rows, hourOf = (ms) => new Date(ms).getHours()) {
  const out = [];
  const list = Array.isArray(rows) ? rows : [];
  const now = list.filter((r) => r.state === 'now');
  if (now.length) out.push({ id: 'now', name: 'Şimdi yayında', rows: now });
  const rest = list.filter((r) => r.state !== 'now');
  for (const [id, name, from, to] of SLOTS) {
    const rs = rest.filter((r) => {
      const h = hourOf(r.p.s);
      return h >= from && h < to;
    });
    if (rs.length) out.push({ id, name, rows: rs });
  }
  return out;
}
