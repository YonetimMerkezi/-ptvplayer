// Kulüp sözlüğünde karşılığı bulunamayan takım adlarını (puan durumu, maç programı ve fikstürdeki İngilizce/kısaltılmış adlar: "Besiktas JK", "Istanbul Basaksehir",
// "Fatih Karagümrük") yapay zekâyla sözlükteki kulübe bağlar (veri işi, scripts/veri-derle.mjs → yzTakim bölümü).
// Yapay zekâ kulüp uyduramaz: yalnız sözlükten seçilmiş aday listesinden birini (ya da "hiçbiri") seçebilir. Seçilen kulübe adın anahtarları
// takma ad olarak eklenir; uygulama bu adı da aynı kulübe (arma, takım takibi) bağlar. Kararlar yz-takim.json'da saklanır, her ad bir kez sorulur.
import { norm, setClubDict, clubOf } from '../www/js/sports.js';

export const CACHE_FILE = 'yz-takim.json';
const VERSION = 2; // 1. sürümün kararları (genç/kadın takımlar, yanlış eşleşmeler) atılır
const FOUND_TTL = 120 * 864e5;
const NONE_TTL = 20 * 864e5;
const BATCH = 15;
const LIMIT = 6;
const WEAK = new Set(['fc', 'fk', 'sk', 'jk', 'as', 'cf', 'sc', 'ac', 'afc', 'club', 'clube', 'spor', 'sport', 'kulubu', 'united', 'city', 'de', 'the']);

const words = (s) => norm(s).split(' ').filter((w) => w.length >= 3 && !WEAK.has(w));
// Genç, kadın, B/II takımları: ana kulüple aynı değil, hiç sorulmaz
const SIDE_TEAM = /(?:^| )(w|women|womens|ladies|femenino|feminin|frauen|kadin|u ?\d{2}|sub ?\d{2}|youth|primavera|ii|iii|b|reserves|res|academy|akademi)(?= |$)/;
export const isSideTeam = (name) => SIDE_TEAM.test(norm(name));
// Yapay zekânın seçimi ancak adın bütün ayırt edici parçaları (sayılar, 2+ harfli sözcükler) kulübün adlarında geçiyorsa kabul edilir:
// "Real Bedford" ≠ Real Madrid ("bedford" yok), "İnegöl Kafkas" ≠ İnegölspor ("kafkas" yok), "Adana 1954" ≠ Adanaspor ("1954" yok)
const parts = (s) => norm(s).replace(/\b([a-z]) (?=[a-z]\b)/g, '$1').split(' ').filter((w) => w && (w.length >= 2 || /\d/.test(w)) && !WEAK.has(w));
export function verifyMatch(name, i, dict) {
  const pool = new Set([norm((dict.c[i] || [])[1] || '')]);
  for (const [key, j] of Object.entries(dict.k || {})) if (j === i) pool.add(key);
  const have = [...pool].flatMap((k) => k.split(' ')).filter(Boolean);
  // baş harf kısaltmaları: "erzurum buyuksehir belediyespor" → "ebb", "bb" ("Erzurum BB")
  const initials = [...pool].map((k) => k.split(' ').map((x) => x[0]).join(''));
  const ps = parts(name);
  if (!ps.length) return false;
  return ps.every((w) => have.some((x) => x === w || (w.length >= 3 && x.length > w.length && x.startsWith(w)) || (x.length >= 4 && w.length > x.length && w.startsWith(x)))
    || (/^[a-z]{2,4}$/.test(w) && initials.some((ini) => ini.length > 1 && ini.includes(w))));
}

// Önceki kararlar: { v: 1, k: { ad: [QID | '', zaman] } } → Map (süresi dolanlar atılır)
export function readCache(json, now) {
  const map = new Map();
  const k = json && json.v === VERSION && json.k && typeof json.k === 'object' ? json.k : {};
  for (const [name, row] of Object.entries(k)) {
    if (!Array.isArray(row) || typeof row[0] !== 'string' || typeof row[1] !== 'number') continue;
    if (now - row[1] < (row[0] ? FOUND_TTL : NONE_TTL)) map.set(name, row);
  }
  return map;
}
export const writeCache = (map, now) => ({ v: VERSION, at: now, k: Object.fromEntries(map) });

// Sözcük ortaklığıyla aday kulüpler (dict: kulupler.json). Ortak sözcük ön ekleşmesi de sayılır ("besiktas" ~ "besiktasjk").
// Dönen: [{ i: kulüp sırası, label }] en çok LIMIT, puana göre.
export function teamCandidates(name, dict, limit = LIMIT) {
  const ws = words(name);
  if (!ws.length || !dict) return [];
  const score = new Map();
  for (const [key, i] of Object.entries(dict.k || {})) {
    const kw = key.split(' ');
    let s = 0;
    for (const w of ws) if (kw.some((x) => x === w || (w.length >= 5 && x.length >= 5 && (x.startsWith(w) || w.startsWith(x))))) s++;
    if (s && s > (score.get(i) || 0)) score.set(i, s);
  }
  return [...score].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, limit).map(([i]) => ({ i, label: (dict.c[i] || [])[1] || '' }));
}

export function buildPrompt(items) {
  return [
    'Futbol puan durumu ve maç listelerindeki takım adlarını bir kulüp sözlüğüyle eşleştiriyorum. Her ad için verilen adaylardan aynı kulübü seç.',
    'Kurallar: yalnız adayların içinden seç; aynı kulüp değilse ya da emin değilsen -1 yaz. Kadın, genç (U19, U21) ve B/II takımları',
    'ana kulüple eşleşmez: -1. Aynı şehirden farklı kulüpleri karıştırma; adı değişmiş kulüp aynı kulüptür (Erzurum BB = Erzurumspor FK).',
    'Yanıt yalnız JSON dizisi: [{"i":0,"secim":2}, …] — secim adayın sıra numarası (0\'dan başlar) ya da -1.',
    JSON.stringify(items.map((x, i) => ({ i, ad: x.name, adaylar: x.cands.map((c) => c.label) }))),
  ].join('\n');
}

// Yanıt → Map(i → aday sırası; -1 = hiçbiri). Geçersiz seçimler atılır.
export function parseAnswer(json, items) {
  const out = new Map();
  for (const r of Array.isArray(json) ? json : []) {
    const i = Number(r && r.i);
    const s = Number(r && r.secim);
    if (!Number.isInteger(i) || !items[i] || out.has(i) || !Number.isInteger(s)) continue;
    if (s === -1 || (s >= 0 && s < items[i].cands.length)) out.set(i, s);
  }
  return out;
}

// Sözlüğe takma ad ekler (yalnız boş anahtarlara; var olan bir anahtar asla başka kulübe çevrilmez). Dönen: eklenen anahtar sayısı.
export function addAlias(dict, name, i) {
  let n = 0;
  const core = norm(name);
  for (const key of new Set([core, words(name).join(' ')])) {
    if (key.length < 4 || dict.k[key] !== undefined) continue;
    dict.k[key] = i;
    n++;
  }
  return n;
}

// dict: kulupler.json (yerinde güncellenir). names: takım adları. prev: önceki yz-takim.json. ai: createAI() (kapalıysa yalnız önbellek uygulanır).
// Dönen: { cache: yeni yz-takim.json, stats }
export async function resolveTeams(dict, names, { ai = null, prev = null, now = Date.now(), log = () => {} } = {}) {
  const cache = readCache(prev, now);
  const stats = { ad: 0, cozulu: 0, onbellek: 0, sorulan: 0, eslesen: 0, reddedilen: 0, takma: 0 };
  const qidIndex = new Map(dict.c.map((c, i) => [c[0], i]));
  setClubDict(dict);
  const ask = [];
  for (const name of new Set(names.filter(Boolean).map(String))) {
    stats.ad++;
    if (clubOf(name)) {
      stats.cozulu++;
      continue;
    }
    if (isSideTeam(name)) continue;
    const hit = cache.get(name);
    if (hit) {
      stats.onbellek++;
      const i = qidIndex.get(hit[0]);
      if (i !== undefined && verifyMatch(name, i, dict)) stats.takma += addAlias(dict, name, i);
      continue;
    }
    const cands = teamCandidates(name, dict);
    if (cands.length) ask.push({ name, cands });
  }
  if (ai && ai.enabled) {
    for (let a = 0; a < ask.length; a += BATCH) {
      const part = ask.slice(a, a + BATCH);
      const json = await ai.ask(buildPrompt(part));
      if (json == null) {
        if (ai.stats.sinir) break;
        continue;
      }
      stats.sorulan += part.length;
      for (const [i, s] of parseAnswer(json, part)) {
        const x = part[i];
        let club = s >= 0 ? x.cands[s].i : -1;
        if (club >= 0 && !verifyMatch(x.name, club, dict)) {
          stats.reddedilen++;
          club = -1;
        }
        cache.set(x.name, [club >= 0 ? dict.c[club][0] : '', now]);
        if (club < 0) continue;
        stats.eslesen++;
        stats.takma += addAlias(dict, x.name, club);
      }
    }
  }
  setClubDict(dict);
  log(`Takım eşleştirme: ${stats.ad} ad (${stats.cozulu} zaten tanınıyor, ${stats.onbellek} önbellekten), yapay zekâya ${stats.sorulan} soruldu, ${stats.eslesen} eşleşti (${stats.reddedilen} seçim denetimden geçmedi) → ${stats.takma} takma ad`);
  return { cache: writeCache(cache, now), stats };
}

// fikstur.json'daki ev/deplasman adları
export function fixtureNames(fx) {
  const out = [];
  for (const list of Object.values((fx && fx.days) || {})) for (const r of Array.isArray(list) ? list : []) out.push(r[7], r[8]);
  return out.filter((x) => typeof x === 'string' && x.trim());
}
