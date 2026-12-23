// Kaynaktan (M3U veya Xtream) kataloğu ve TV rehberini yükler; arama/gruplama/oynatma adresleri.
import { M3UParser, groupSeries } from './m3u.js';
import * as X from './xtream.js';
import { nowNext, unpackProg } from './epg.js';
import { createEpgJob } from './epg-job.js';
import { openEpgWorker } from './epg-bg.js';
import { fold } from './util.js';
import { cleanTitle } from './titleclean.js';

const sourceCfg = (src) => ({ server: src.server, user: src.user, pass: src.pass });

// Film anahtarı: temizlenmiş ad + yıl ("Film X (2010) HD" ile "Film X 2010" aynı film sayılır). Ana sayfa önerileri ve tür çipleri aynı filmi
// farklı kategorilerde bir kez sayar. Ad temizleme pahalı olduğundan anahtar da dizinle birlikte hesaplanıp saklanır.
export function movieKey(it) {
  const ct = cleanTitle(it.name, it.year);
  return ct.key ? `${ct.key}|${ct.year || ''}` : it.id;
}

// Dizin alanları: it.f (aramada sadeleştirilmiş ad), filmlerde it.mk (film anahtarı). Yalnız eksik olanlar hesaplanır; katalogla birlikte diskte
// saklanır, bu yüzden açılışta yeniden hesaplanmaz (100 bin adda ~0,25 sn masaüstünde, zayıf TV kutusunda saniyeler sürüyordu; 40 bin filmde
// film anahtarı açılışı TV kutusunda ~1 sn bekletiyordu).
const missing = (it) => it.f === undefined || (it.kind === 'movie' && it.mk === undefined);
function index(it) {
  if (it.f === undefined) it.f = fold(it.name);
  if (it.kind === 'movie' && it.mk === undefined) it.mk = movieKey(it);
}

// Dönen: liste.
export function prepare(list) {
  for (const it of list) if (missing(it)) index(it);
  return list;
}

const nextTick = () => new Promise((r) => setTimeout(r, 0));

// Aynısının ilerlemeli sürümü: eksik alanlar parça parça hesaplanır, arada arayüze nefes aldırılır. onProgress(0..1); dönen: hesaplanan kayıt sayısı.
export async function prepareAsync(lists, { onProgress = () => {}, chunk = 4000, tick = nextTick } = {}) {
  const todo = [];
  for (const list of lists) for (const it of list) if (missing(it)) todo.push(it);
  for (let i = 0; i < todo.length; i += chunk) {
    for (const it of todo.slice(i, i + chunk)) index(it);
    onProgress(Math.min(1, (i + chunk) / todo.length));
    await tick();
  }
  onProgress(1);
  return todo.length;
}

// Listenin şu anki bağlantı durumu (Xtream): kaç cihaz izliyor, en çok kaç cihaz izleyebilir. Her çağrıda sunucudan taze alınır.
// → { active, max } ya da null (M3U, sağlayıcı bilgiyi vermiyor, ağ hatası)
export async function loadConnections(source, net) {
  if (!source || source.type !== 'xtream') return null;
  try {
    const auth = X.checkAuth(await net.json(X.apiUrl(sourceCfg(source)), { fast: true }));
    if (!auth.ok || !auth.maxConnections || auth.activeConnections == null) return null;
    return { active: auth.activeConnections, max: auth.maxConnections };
  } catch {
    return null;
  }
}

export function emptyCatalog() {
  return { live: [], movies: [], series: [], epgUrls: [], warnings: [], fetchedAt: 0 };
}

// source.text: az önce seçilen dosyanın içeriği; source.local: dosyadan eklenmiş, içerik readFile(id) ile okunur.
export async function loadCatalog(source, net, { onStage = () => {}, onProgress = () => {}, readFile = async () => null } = {}) {
  const cat = emptyCatalog();
  if (source.type === 'xtream') {
    const cfg = sourceCfg(source);
    onStage('Hesap doğrulanıyor…');
    const auth = X.checkAuth(await net.json(X.apiUrl(cfg)));
    if (!auth.ok) throw new Error(auth.reason);
    cat.account = { expires: auth.expires, maxConnections: auth.maxConnections, timezone: auth.timezone };
    // Altı liste aynı anda istenir: sunucunun yanıt süresi (büyük film listesi saniyeler sürebilir) art arda beklenmez, toplam süre en yavaş
    // isteğe iner. Küçük kategori istekleri ayrı havuzdan gider (fast), büyük listelerin arkasında beklemez. Eşzamanlı isteği reddeden
    // sunucular için (429/5xx, bağlantı kesme) başarısız olanlar sırayla bir kez daha denenir.
    const LISTS = [
      ['Canlı kategoriler', 'get_live_categories', true],
      ['Canlı kanallar', 'get_live_streams', false],
      ['Film kategorileri', 'get_vod_categories', true],
      ['Filmler', 'get_vod_streams', false],
      ['Dizi kategorileri', 'get_series_categories', true],
      ['Diziler', 'get_series', false],
    ];
    const fetchOne = (action, fast) => net.json(X.apiUrl(cfg, action, {}), fast ? { fast: true } : {});
    const retryable = (e) => !!e && /HTTP (429|5\d\d)|reset|refused|closed|aborted|unexpected end|EOF|Connection|ECONN/i.test(String((e && e.message) || e));
    onStage('Listeler indiriliyor…');
    let done = 0;
    const out = new Array(LISTS.length);
    const err = new Array(LISTS.length);
    await Promise.all(
      LISTS.map(async ([, action, fast], i) => {
        try {
          out[i] = await fetchOne(action, fast);
        } catch (e) {
          err[i] = e;
        }
        onStage(`Listeler indiriliyor… ${++done}/${LISTS.length}`);
      }),
    );
    for (let i = 0; i < LISTS.length; i++) {
      if (!err[i] || !retryable(err[i])) continue;
      onStage(LISTS[i][0] + ' yeniden deneniyor…');
      try {
        out[i] = await fetchOne(LISTS[i][1], false);
        err[i] = null;
      } catch (e) {
        err[i] = e;
      }
    }
    for (let i = 0; i < LISTS.length; i++) {
      if (err[i]) {
        cat.warnings.push(`${LISTS[i][0]} alınamadı: ${err[i].message}`);
        out[i] = [];
      }
    }
    cat.live = X.mapLive(out[1], out[0]);
    cat.movies = X.mapVod(out[3], out[2]);
    cat.series = X.mapSeries(out[5], out[4]);
  } else {
    const parser = new M3UParser({ tr: true }); // Türkçe bölüm adları ("1. Sezon 5. Bölüm") dizi sayılır
    if (source.text != null || source.local) {
      onStage('Dosya okunuyor…');
      const text = source.text != null ? source.text : await readFile(source.id);
      if (text == null) throw new Error('Kaydedilmiş liste dosyası bulunamadı; dosyayı yeniden seçin.');
      parser.push(text);
    } else {
      onStage('Liste indiriliyor…');
      await net.read(source.url, { headers: source.headers, onText: (t) => parser.push(t), onProgress });
    }
    onStage('Liste işleniyor…');
    const { items, epgUrls } = parser.end();
    cat.epgUrls = epgUrls;
    cat.live = items.filter((i) => i.kind === 'live');
    const g = groupSeries(items.filter((i) => i.kind === 'series'), { tr: true });
    cat.movies = [...items.filter((i) => i.kind === 'movie'), ...g.movies];
    cat.series = g.series;
  }
  if (!cat.live.length && !cat.movies.length && !cat.series.length) {
    throw new Error(cat.warnings[0] || 'Kaynakta oynatılabilir içerik bulunamadı.');
  }
  cat.fetchedAt = Date.now();
  // dizin parça parça kurulur: 50 bin kayıtta tek seferde arayüz TV kutusunda 1 sn'den uzun donuyordu (liste arka planda yenilenirken de)
  await prepareAsync([cat.live, cat.movies, cat.series]);
  return cat;
}

// Saklanan katalog: arama dizini (f) dahil, olduğu gibi (kopya yapılmaz; bellekte ikinci bir liste de oluşmaz).
export function catalogToStorable(cat) {
  return cat;
}

export function catalogFromStorable(raw) {
  if (!raw || !Array.isArray(raw.live)) return null;
  prepare(raw.live);
  prepare(raw.movies || (raw.movies = []));
  prepare(raw.series || (raw.series = []));
  return raw;
}

// Saklanandan okuma, ilerlemeli: dizini eksik (eski sürümden kalma) katalog parça parça tamamlanır. Dönen: { cat, computed } (computed > 0 ise
// katalog dizinle birlikte yeniden saklanmalıdır; bir kez yapılır). Geçersiz kayıtta cat null.
export async function catalogFromStorableAsync(raw, opts = {}) {
  if (!raw || !Array.isArray(raw.live)) return { cat: null, computed: 0 };
  raw.movies = raw.movies || [];
  raw.series = raw.series || [];
  const computed = await prepareAsync([raw.live, raw.movies, raw.series], opts);
  return { cat: raw, computed };
}

export function search(list, query, limit = 300) {
  const terms = fold(query).split(' ').filter(Boolean);
  if (!terms.length) return [];
  const starts = [];
  const rest = [];
  for (const it of list) {
    const f = it.f ?? fold(it.name);
    if (terms.every((t) => f.includes(t))) (f.startsWith(terms[0]) ? starts : rest).push(it);
  }
  return starts.concat(rest).slice(0, limit);
}

export function groupList(list) {
  const m = new Map();
  for (const it of list) {
    const g = it.group || 'Diğer';
    m.set(g, (m.get(g) || 0) + 1);
  }
  return [...m.entries()].map(([name, count]) => ({ name, count }));
}

// Kategori → öğeler dizini, liste başına bir kez kurulur: her satır için on binlerce yapımı baştan süzmek TV kutusunda satır geçişini kasıyordu.
// Dönen liste paylaşılır; çağıranlar onu değiştirmez (sıralama yeni liste döndürür).
const groupIdx = new WeakMap(); // liste → { n, m }
export function inGroup(list, group) {
  if (!group) return list;
  let x = groupIdx.get(list);
  if (!x || x.n !== list.length) {
    const m = new Map();
    for (const it of list) {
      const g = it.group || 'Diğer';
      const a = m.get(g);
      if (a) a.push(it);
      else m.set(g, [it]);
    }
    x = { n: list.length, m };
    groupIdx.set(list, x);
  }
  return x.m.get(group) || [];
}

function mimeOf(url) {
  if (/\.m3u8?(\?|$)/i.test(url)) return 'hls';
  if (/\.ts(\?|$)/i.test(url)) return 'ts';
  return 'auto';
}

// ---- yedek adres: aynı adlı başka canlı kanal ----
const NOISE = /\b(hd|fhd|uhd|sd|4k|8k|hevc|h ?26[45]|\d+ ?fps|1080p?|720p?|576p?|backup|yedek|raw|lq|hq)\b/g;

// Kanal adını kalite/ülke ekleri olmadan karşılaştırma anahtarına çevirir ("TR: TRT 1 HD" ≈ "TRT 1").
export function altKey(name) {
  let s = fold(name)
    .replace(/^\s*[a-z]{2,3}\s*[:|]\s*/, '')
    .replace(/[\[(][^\])]*[\])]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ');
  s = s.replace(NOISE, ' ').replace(/\s+/g, ' ').trim();
  return s.length >= 2 ? s : '';
}

// anahtar → aynı anahtarlı kanallar (yalnız birden fazla olanlar saklanır).
// st verilirse parça parça kurulur (st: { i, m }; until: bu dilimin bitişi): bitmediyse null döner.
export function buildAltIndex(list, st = { i: 0, m: new Map() }, until = Infinity) {
  const m = st.m;
  while (st.i < list.length) {
    const it = list[st.i++];
    const k = altKey(it.name);
    if (k) {
      const a = m.get(k);
      if (a) a.push(it);
      else m.set(k, [it]);
    }
    if ((st.i & 31) === 0 && performance.now() > until && st.i < list.length) return null;
  }
  for (const [k, a] of m) if (a.length < 2) m.delete(k);
  return m;
}

export function altsOf(index, item, max = 3) {
  const k = altKey(item.name);
  const a = k && index.get(k);
  if (!a) return [];
  return a.filter((x) => x.id !== item.id && x.url !== item.url).slice(0, max);
}

// Sırayla denenecek oynatma adresleri (ilki olmazsa ikincisi); yedek kanalların ilk adresi sona eklenir.
export function playTargets(source, item, ep, alts = []) {
  const own = ownTargets(source, item, ep);
  if (!own.length || !alts.length) return own;
  const extra = [];
  for (const a of alts) {
    const t = ownTargets(source, a)[0];
    if (t) extra.push({ ...t, alt: a.name });
  }
  return own.concat(extra);
}

function ownTargets(source, item, ep) {
  if (source.type === 'xtream') {
    const cfg = sourceCfg(source);
    if (item.kind === 'live') {
      return [
        { url: X.liveUrl(cfg, item.streamId, 'm3u8'), mime: 'hls', live: true },
        { url: X.liveUrl(cfg, item.streamId, 'ts'), mime: 'ts', live: true },
      ];
    }
    if (item.kind === 'movie') return [{ url: X.movieUrl(cfg, item.streamId, item.ext), mime: 'auto' }];
    if (ep) return [{ url: X.episodeUrl(cfg, ep.episodeId, ep.ext), mime: 'auto' }];
    return [];
  }
  const src = ep && ep.url ? ep : item;
  if (!src.url) return [];
  const mime = mimeOf(src.url);
  const first = { url: src.url, mime, headers: src.headers || null, ...(item.kind === 'live' ? { live: true } : {}) };
  // Uzantısız canlı adres HLS çıkabilir: ikinci denemede HLS olarak aç.
  return item.kind === 'live' && mime === 'auto' ? [first, { ...first, mime: 'hls' }] : [first];
}

export async function loadSeriesInfo(source, net, item) {
  if (item.local) return { plot: '', cast: '', genre: '', year: '', logo: item.logo, seasons: item.seasons };
  const info = X.mapSeriesInfo(await net.json(X.apiUrl(sourceCfg(source), 'get_series_info', { series_id: item.seriesId })));
  return info;
}

// Film ayrıntısı: odakta önizleme ile ayrıntı sayfası aynı sonucu kullanır (bir film için tek istek, sonuç bellekte kalır).
// Hata önbelleğe alınmaz; sonraki deneme yeniden ister. En eski kayıt belirli sayıdan sonra atılır.
const VOD_CACHE_MAX = 300;
const vodDone = new Map();
const vodBusy = new Map();
const vodKey = (source, item) => `${source.id || ''}|${item.streamId}`;

export function peekVodInfo(source, item) {
  return source.type === 'xtream' ? vodDone.get(vodKey(source, item)) || null : null;
}

export function loadVodInfo(source, net, item) {
  if (source.type !== 'xtream') return Promise.resolve(null);
  const k = vodKey(source, item);
  if (vodDone.has(k)) return Promise.resolve(vodDone.get(k));
  if (vodBusy.has(k)) return vodBusy.get(k);
  const p = (async () => {
    try {
      const info = X.mapVodInfo(await net.json(X.apiUrl(sourceCfg(source), 'get_vod_info', { vod_id: item.streamId })));
      vodDone.set(k, info);
      while (vodDone.size > VOD_CACHE_MAX) vodDone.delete(vodDone.keys().next().value);
      return info;
    } finally {
      vodBusy.delete(k);
    }
  })();
  vodBusy.set(k, p);
  return p;
}

export function clearVodInfoCache() {
  vodDone.clear();
  vodBusy.clear();
}

// Arşivli (catch-up) kanalın geçmiş programları; yalnız Xtream. Dönen her program { s, e, t, d, archive }.
export async function loadArchiveEpg(source, net, item) {
  if (source.type !== 'xtream' || item.kind !== 'live' || !item.archive) return [];
  return X.mapArchiveEpg(await net.json(X.apiUrl(sourceCfg(source), 'get_simple_data_table', { stream_id: item.streamId })));
}

// Bir programı baştan izleme adresleri (Xtream timeshift); arşivi olmayan kanal/kaynakta boş liste.
export function archiveTargets(source, item, p, timeZone = '') {
  if (source.type !== 'xtream' || item.kind !== 'live' || !item.archive || !p) return [];
  const cfg = sourceCfg(source);
  const mins = Math.max(1, Math.ceil((p.e - p.s) / 60000));
  return [
    { url: X.timeshiftUrl(cfg, item.streamId, p.s, mins, timeZone, 'ts'), mime: 'ts' },
    { url: X.timeshiftUrl(cfg, item.streamId, p.s, mins, timeZone, 'm3u8'), mime: 'hls' },
  ];
}

// Zamanlı kayıt: kayıt hizmeti doğrudan TS akışı okur; yalnız doğrudan TS adresi olan kanallar kaydedilebilir.
export function recordTarget(source, item, ep) {
  const t = playTargets(source, item, ep).find((x) => x.mime === 'ts' || /\.ts(?:$|[?#])/i.test(x.url));
  return t ? { url: t.url, headers: t.headers || null } : null;
}

export async function loadShortEpg(source, net, item, limit = 6) {
  if (source.type !== 'xtream' || item.kind !== 'live') return [];
  return X.mapShortEpg(await net.json(X.apiUrl(sourceCfg(source), 'get_short_epg', { stream_id: item.streamId, limit })));
}

// ---- TV rehberi ----

export function epgSourceUrls(source, cat) {
  if (source.epgUrl) return [source.epgUrl];
  if (source.type === 'xtream') return [X.xmltvUrl(sourceCfg(source))];
  return cat.epgUrls || [];
}

// XMLTV'yi indirir; yalnız canlı kanallarla eşleşen kanalların programlarını döndürür.
// Ayrıştırma arka planda (Web Worker) yapılır; worker yoksa burada sürer.
export async function loadEpg(source, cat, net, { onProgress = () => {}, now = Date.now(), openWorker = typeof Worker === 'undefined' ? async () => null : openEpgWorker } = {}) {
  const urls = epgSourceUrls(source, cat);
  if (!urls.length) return null;
  let lastErr = null;
  for (const url of urls) {
    try {
      const bg = await openWorker().catch(() => null);
      const job = bg || createEpgJob({ now });
      try {
        if (bg) bg.start(now);
        await net.read(url, { onBytes: (b) => job.push(b), onProgress });
        return { fetchedAt: now, ...(await job.end(cat.live)) };
      } finally {
        if (bg) bg.close();
      }
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Rehber alınamadı');
}

export class EpgView {
  constructor(data) {
    this.data = data && data.prog ? data : { map: {}, prog: {} };
    this._cache = new Map();
  }
  get ready() {
    return Object.keys(this.data.map).length > 0;
  }
  listFor(item) {
    const eid = this.data.map[item.id];
    if (!eid) return [];
    return this._list(eid);
  }
  // Rehber kanalının açılmış program listesi (bir kez açılır, saklanır): aynı program her çağrıda aynı nesnedir.
  _list(eid) {
    let l = this._cache.get(eid);
    if (!l) {
      l = (this.data.prog[eid] || []).map(unpackProg);
      this._cache.set(eid, l);
    }
    return l;
  }
  nowNext(item, now = Date.now()) {
    return nowNext(this.listFor(item), now);
  }
  _ensureRep() {
    if (this._rep) return;
    this._rep = new Map();
    for (const [itemId, eid] of Object.entries(this.data.map)) if (!this._rep.has(eid)) this._rep.set(eid, itemId);
    this._folded = new Map();
  }
  // Program adında arama: { id: kanal öğesi no, p: program }, başlangıç sırasıyla. Aynı rehber kanalını paylaşan kanallardan biri alınır.
  search(term, { from = Date.now() - 2 * 3600e3, limit = 150 } = {}) {
    const t = fold(String(term || ''));
    if (t.length < 2) return [];
    this._ensureRep();
    const out = [];
    for (const [eid, list] of Object.entries(this.data.prog)) {
      const itemId = this._rep.get(eid);
      if (!itemId) continue;
      let ft = this._folded.get(eid);
      if (!ft) this._folded.set(eid, (ft = list.map((r) => fold(r[2]))));
      for (let i = 0; i < list.length; i++) {
        if (list[i][1] >= from && ft[i].includes(t)) out.push({ id: itemId, p: unpackProg(list[i]) });
      }
    }
    out.sort((a, b) => a.p.s - b.p.s);
    return out.slice(0, limit);
  }
  // Başlangıcı [from, to] aralığında olan tüm programlar ({ id: kanal öğesi no, p }); her rehber kanalı için bir öğe (search ile aynı).
  // Başlangıcı [from, to] aralığında olan programlar: { id: kanal öğesi no, p: program }; sıra rehberdeki gibi (kanal kanal, kanal içinde saat sırası).
  // Başlangıç saatine göre sıralı dizin bir kez kurulur; her çağrı yalnız aralıktaki programlara bakar (maç başına kanal eşleme, Bugün TV'de
  // ve Spor sayfaları her seferinde 100 binlerce programı baştan taramıyordu artık). Aynı aralık ikinci kez istenirse önceki sonuç verilir.
  // Dönen dizi ve programlar paylaşılır: çağıran değiştirmemeli (süzme/eşleme yeni dizi üretir).
  between(from, to) {
    if (this._btw && this._btw.from === from && this._btw.to === to) return this._btw.out;
    const ix = this._timeIndex();
    let lo = 0;
    let hi = ix.s.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (ix.s[mid] < from) lo = mid + 1;
      else hi = mid;
    }
    const hits = [];
    for (let k = lo; k < ix.s.length && ix.s[k] <= to; k++) hits.push(k);
    hits.sort((a, b) => ix.c[a] - ix.c[b] || ix.j[a] - ix.j[b]);
    const out = new Array(hits.length);
    for (let n = 0; n < hits.length; n++) {
      const k = hits[n];
      out[n] = { id: ix.items[ix.c[k]], p: this._list(ix.eids[ix.c[k]])[ix.j[k]] };
    }
    this._btw = { from, to, out };
    return out;
  }
  _timeIndex() {
    if (this._tix) return this._tix;
    this._ensureRep();
    const eids = [];
    const items = [];
    let n = 0;
    for (const [eid, list] of Object.entries(this.data.prog)) {
      const itemId = this._rep.get(eid);
      if (!itemId) continue;
      eids.push(eid);
      items.push(itemId);
      n += list.length;
    }
    const order = new Array(n);
    const st = new Float64Array(n);
    const ch = new Int32Array(n);
    const jj = new Int32Array(n);
    let k = 0;
    for (let c = 0; c < eids.length; c++) {
      const list = this.data.prog[eids[c]];
      for (let j = 0; j < list.length; j++, k++) {
        st[k] = list[j][0];
        ch[k] = c;
        jj[k] = j;
        order[k] = k;
      }
    }
    order.sort((a, b) => st[a] - st[b]);
    const s = new Float64Array(n);
    const c2 = new Int32Array(n);
    const j2 = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      s[i] = st[order[i]];
      c2[i] = ch[order[i]];
      j2[i] = jj[order[i]];
    }
    this._tix = { s, c: c2, j: j2, eids, items };
    return this._tix;
  }
}
