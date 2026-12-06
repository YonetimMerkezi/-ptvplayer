// IMDb kimliğinden Türkçe ad(lar): Wikidata'da tek SPARQL isteğiyle (P345 = IMDb kimliği; Türkçe özgün ad (P1476) + Türkçe etiket + takma adlar).
// Oyuncu / vizyon listelerindeki yapımlar Cinemeta'dan İngilizce adla gelir, kullanıcının listesi ise çoğunlukla Türkçe adlıdır; bu adlar eşleştirmeyi sağlar,
// title (Türkçe özgün ad, yoksa Türkçe etiket) kartta ve bilgi ekranında İngilizce adın yerine gösterilir.
// Ağ yoksa ya da Wikidata yanıt vermezse sessizce boş döner (eşleştirme eskisi gibi çalışır); sonuçlar kimlik başına önbelleğe yazılır.
import { WDQS, sparql } from './wdqs.js';
export { WDQS };
export const TR_TTL = 30 * 86400000;
export const TR_MISS_TTL = 3 * 86400000;
export const BATCH = 40;
const IMDB_ID = /^tt\d+$/;

export function trNamesQuery(ids) {
  const values = ids.map((id) => `"${id}"`).join(' ');
  return `SELECT ?imdb ?label ?orig ?alias WHERE { VALUES ?imdb { ${values} } ?item wdt:P345 ?imdb . OPTIONAL { ?item rdfs:label ?label . FILTER(LANG(?label) = "tr") } OPTIONAL { ?item wdt:P1476 ?orig . FILTER(LANG(?orig) = "tr") } OPTIONAL { ?item skos:altLabel ?alias . FILTER(LANG(?alias) = "tr") } }`;
}

// SPARQL sonucu → Map(imdbId → { names: [Türkçe adlar], title }); title ekranda gösterilen ad (Türkçe özgün ad, yoksa Türkçe etiket, o da yoksa '').
// Wikidata'da kaydı olup Türkçe adı olmayan kimlik { names: [], title: '' } alır. Takma adlar yalnız eşleştirme içindir, asla başlık olmaz.
export function parseTrNames(json) {
  const out = new Map();
  const rows = json && json.results && Array.isArray(json.results.bindings) ? json.results.bindings : [];
  const val = (r, k) => (r[k] && typeof r[k].value === 'string' ? r[k].value.trim() : '');
  for (const r of rows) {
    const id = r && r.imdb && r.imdb.value;
    if (!IMDB_ID.test(id || '')) continue;
    if (!out.has(id)) out.set(id, { names: [], title: '', label: '' });
    const e = out.get(id);
    for (const k of ['label', 'orig', 'alias']) {
      const v = val(r, k);
      if (v && !e.names.includes(v)) e.names.push(v);
    }
    if (!e.label) e.label = val(r, 'label');
    if (!e.orig) e.orig = val(r, 'orig');
  }
  for (const [id, e] of out) out.set(id, { names: e.names, title: e.orig || e.label || '' });
  return out;
}

// Yedek yol (SPARQL hizmeti yanıt vermezse): Wikidata API'sinde "haswbstatement:P345=<kimlik>" araması + toplu etiket sorgusu. Kimlik başına bir istek: en çok API_MAX kimlik.
export const WD_API = 'https://www.wikidata.org/w/api.php';
export const API_MAX = 24;
const API_PAR = 4;
export async function namesViaApi(net, ids) {
  const list = ids.slice(0, API_MAX);
  const qids = new Map(); // imdb → Q kimliği
  let at = 0;
  const worker = async () => {
    while (at < list.length) {
      const id = list[at++];
      const j = await net.json(`${WD_API}?action=query&list=search&srsearch=${encodeURIComponent('haswbstatement:P345=' + id)}&srlimit=1&format=json&origin=*`, { fast: true });
      const hit = j && j.query && Array.isArray(j.query.search) ? j.query.search[0] : null;
      if (hit && /^Q\d+$/.test(hit.title || '')) qids.set(id, hit.title);
    }
  };
  await Promise.all(Array.from({ length: Math.min(API_PAR, list.length) }, worker));
  const out = new Map(list.map((id) => [id, { names: [], title: '' }]));
  const q = [...new Set(qids.values())];
  if (!q.length) return out;
  const detail = await net.json(`${WD_API}?action=wbgetentities&ids=${q.join('|')}&props=labels|aliases&languages=tr&format=json&origin=*`, { fast: true });
  const ents = (detail && detail.entities) || {};
  for (const [id, qid] of qids) {
    const e = ents[qid] || {};
    const names = [];
    const label = (e.labels && e.labels.tr && e.labels.tr.value) || '';
    if (label) names.push(label);
    for (const a of (e.aliases && e.aliases.tr) || []) if (a && a.value && !names.includes(a.value)) names.push(a.value);
    out.set(id, { names, title: label || '' }); // API yolunda özgün ad alınmaz: başlık Türkçe etiket
  }
  return out;
}

// ids: IMDb kimlikleri. Dönen Map: kimlik → { names: [ad…], title } (bulunamayanlar { names: [], title: '' }). Önbellekte olanlar için istek yapılmaz.
export async function loadTrNames({ net, cache = null, ids, now = Date.now() }) {
  const want = [...new Set((Array.isArray(ids) ? ids : []).filter((x) => IMDB_ID.test(x || '')))];
  const out = new Map();
  const todo = [];
  for (const id of want) {
    const hit = cache ? await cache.get('tr-names:v2:' + id).catch(() => null) : null;
    if (hit && Array.isArray(hit.names) && typeof hit.at === 'number' && now - hit.at < (hit.names.length ? TR_TTL : TR_MISS_TTL)) out.set(id, { names: hit.names, title: typeof hit.title === 'string' ? hit.title : '' });
    else todo.push(id);
  }
  for (let i = 0; i < todo.length; i += BATCH) {
    const part = todo.slice(i, i + BATCH);
    let found;
    try {
      found = parseTrNames(await sparql(net, trNamesQuery(part)));
    } catch {
      try {
        found = await namesViaApi(net, part); // SPARQL hizmeti yanıt vermedi: API'den (kimlik başına) denenir
      } catch {
        continue; // bu parça için ağ hatası: önbelleğe yazılmaz, sonra yeniden denenir
      }
    }
    for (const id of part) {
      const e = found.get(id) || { names: [], title: '' };
      out.set(id, e);
      if (cache) await cache.set('tr-names:v2:' + id, { at: now, names: e.names, title: e.title }).catch(() => {});
    }
  }
  return out;
}
