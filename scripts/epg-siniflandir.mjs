// Birleşik rehberin türsüz programlarını sunucuda bir kez sınıflandırır (rehber işi çağırır). Cihaz kararı hazır bulur: her TV kutusu
// aynı adları Wikidata'da, Cinemeta'da tek tek aramaz; "Bugün TV'de" film/dizi sekmeleri rehber tür yazmasa da dolar.
// Sıra (yalnız uygulamanın kendi kuralları bir şey söylemiyorsa):
//   1) TVmaze: Türkiye kanalında/Türkçe yapım, ad birebir → kurgu 'Dizi', spor 'Spor', yarışma/söyleşi/haber… 'Program'
//   2) Film uzunluğunda (75–200 dk) ve iki günde aynı kanalda aynı saatte tekrarlanmayan program → film-lookup (Wikidata, Cinemeta, çeviri): 'Film' / 'Dizi'
//   3) Hâlâ karar yoksa ve yapay zekâ anahtarı tanımlıysa (scripts/yz.mjs) kalan adlar toplu sorulur; yalnız emin yanıt yazılır (yz-tur.mjs).
//      Bu kararlar önbellekte üçüncü alanla ('yz2') işaretlenir: aynı ad süre dolana kadar yeniden sorulmaz.
// Kararlar başlık anahtarıyla siniflar.json'da saklanır (bulunan 60 gün, bulunamayan 5 gün); her çalışmada yalnız yeni adlar sorulur.
import { channelKind, kindOf, knownOther } from '../www/js/today.js';
import { keyOf, searchText, lookupFilm, tvmazeVerdict, TVMAZE_SEARCH, FILM_TTL } from '../www/js/film-lookup.js';
import { seriesTitle } from '../www/js/series-follow.js';
import { classifyTypes } from './yz-tur.mjs';

export const CACHE_FILE = 'siniflar.json';
const NONE_TTL = 5 * 864e5;
const FILM_MIN = 75 * 60e3;
const FILM_MAX = 200 * 60e3;
const SHOW_MIN = 25 * 60e3;
const AI_MARK = 'yz2';
const CATEGORY = { film: 'Film', series: 'Dizi', sport: 'Spor', program: 'Program' };

export const titleKey = (t) => keyOf(seriesTitle(t));

// Önceki kararlar: { v: 1, k: { anahtar: [karar, zaman] } } → Map (süresi dolanlar atılır)
export function readCache(json, now) {
  const map = new Map();
  const k = json && json.v === 1 && json.k && typeof json.k === 'object' ? json.k : {};
  for (const [key, row] of Object.entries(k)) {
    if (!Array.isArray(row) || typeof row[0] !== 'string' || typeof row[1] !== 'number') continue;
    if (row[2] && row[2] !== AI_MARK) continue; // eski yapay zekâ kararları (ilk sürümün gevşek kuralları) yeniden sorulur
    if (now - row[1] < (row[0] ? FILM_TTL : NONE_TTL)) map.set(key, row);
  }
  return map;
}
export const writeCache = (map, now) => ({ v: 1, at: now, k: Object.fromEntries(map) });

// Sınıflanacak adaylar: türü boş, kanalı haber kanalı değil, uygulamanın kuralları bir tür ya da "bilinen başka tür" bulamıyor.
// Dönen: Map(anahtar → { title, film: film uzunluğunda mı, repeat: iki gün aynı kanalda ~aynı saatte mi, refs: [program satırları] })
export function candidates(data) {
  const out = new Map();
  for (const c of Object.values((data && data.ch) || {})) {
    if (channelKind(c.n) === 'ignore') continue;
    const seen = new Map(); // anahtar → başlangıç saatleri (gün içi dakika) ve günler
    for (const row of c.p) {
      if (row[4]) continue;
      const p = { s: row[0], e: row[1], t: row[2], d: row[3] || '', c: '' };
      const dur = p.e - p.s;
      if (dur < SHOW_MIN || kindOf(p) || knownOther(p)) continue;
      const key = titleKey(p.t);
      if (!key || key.length < 3) continue;
      let x = out.get(key);
      if (!x) out.set(key, (x = { title: seriesTitle(p.t), ch: c.n || '', film: false, repeat: false, refs: [] }));
      x.refs.push(row);
      if (dur >= FILM_MIN && dur <= FILM_MAX) x.film = true;
      const day = Math.floor((p.s + 3 * 3600e3) / 864e5);
      const min = Math.floor(((p.s + 3 * 3600e3) % 864e5) / 60e3);
      const prev = seen.get(key) || [];
      if (prev.some((q) => q.day !== day && Math.abs(q.min - min) <= 90)) x.repeat = true;
      prev.push({ day, min });
      seen.set(key, prev);
    }
  }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// TVmaze: 10 saniyede en çok 20 istek → istekler arası en az 550 ms (bütün işçiler için ortak)
let tvAt = 0;
const tvGate = async () => {
  const wait = tvAt - Date.now();
  tvAt = Math.max(Date.now(), tvAt) + 550;
  if (wait > 0) await sleep(wait);
};

// data: birleşik rehber (yerinde güncellenir). prev: önceki siniflar.json. Dönen: { cache: yeni siniflar.json, stats }
export async function classify(data, { net, prev = null, now = Date.now(), tvmazeBudget = 500, lookupBudget = 150, ai = null, log = () => {} } = {}) {
  const cache = readCache(prev, now);
  const cands = candidates(data);
  const stats = { adaylar: cands.size, onbellek: 0, tvmaze: 0, arama: 0, yz: 0, yazilan: 0, film: 0, dizi: 0, spor: 0, program: 0, hata: 0 };
  const decide = async (key, x) => {
    if (cache.has(key)) {
      stats.onbellek++;
      return cache.get(key)[0];
    }
    let v = '';
    let answered = false;
    if (stats.tvmaze < tvmazeBudget) {
      stats.tvmaze++;
      await tvGate();
      try {
        v = tvmazeVerdict(await net.json(TVMAZE_SEARCH + encodeURIComponent(searchText(x.title))), x.title); // TÜMÜ BÜYÜK yazılmış ad Türkçe kuralıyla küçültülür
        answered = true;
      } catch {
        stats.hata++;
      }
    }
    if (!v && x.film && !x.repeat && stats.arama < lookupBudget) {
      stats.arama++;
      const r = await lookupFilm({ net, title: x.title, now }).catch(() => '');
      if (r === 'film' || r === 'series') v = r;
      if (r) answered = true;
    }
    if (answered) cache.set(key, [v, now]);
    return v;
  };
  // Önce önbellekte olanlar (ağsız), sonra yeni adlar: en çok yayında görünen (çok tekrar eden) önce sorulur
  const list = [...cands].sort((a, b) => Number(cache.has(b[0])) - Number(cache.has(a[0])) || b[1].refs.length - a[1].refs.length);
  const apply = (x, v) => {
    const cat = CATEGORY[v];
    if (!cat) return false;
    for (const row of x.refs) row[4] = cat;
    stats.yazilan += x.refs.length;
    stats[{ series: 'dizi', sport: 'spor' }[v] || v]++;
    return true;
  };
  const left = [];
  let next = 0;
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (next < list.length) {
      const [key, x] = list[next++];
      if (!apply(x, await decide(key, x)) && !(cache.get(key) || [])[2]) left.push([key, x]);
    }
  }));
  // 3) yapay zekâ: kalan adlar, en çok yayında görünen önce (bütçe createAI içinde)
  if (ai && ai.enabled && left.length) {
    left.sort((a, b) => b[1].refs.length - a[1].refs.length);
    const items = left.map(([key, x]) => {
      const r = x.refs.find((q) => q[3]) || x.refs[0];
      const minutes = Math.max(...x.refs.map((q) => (q[1] - q[0]) / 60e3));
      return { key, title: x.title, channel: x.ch, minutes, desc: r[3] || '', repeat: x.repeat };
    });
    const got = await classifyTypes(ai, items);
    const byKey = new Map(left);
    for (const [key, v] of got) {
      stats.yz++;
      cache.set(key, [v, now, AI_MARK]);
      apply(byKey.get(key), v);
    }
  }
  log(`Sınıflandırma: ${stats.adaylar} ad (${stats.onbellek} önbellekten), TVmaze ${stats.tvmaze}, arama ${stats.arama}, yapay zekâ ${stats.yz}, hata ${stats.hata} · ${stats.film} film, ${stats.dizi} dizi, ${stats.spor} spor, ${stats.program} program → ${stats.yazilan} programa tür yazıldı`);
  return { cache: writeCache(cache, now), stats };
}
