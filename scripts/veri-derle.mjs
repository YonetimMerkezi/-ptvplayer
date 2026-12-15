// Uygulamanın dış veri dosyaları (GitHub Actions, her gün): `veri-data` dalına yazılır, uygulama oradan okur (APK derlemesini tetiklemez).
//  kulupler.json — kulüp sözlüğü: Wikidata'daki futbol kulüplerinin bütün Latin harfli dillerdeki adları/takma adları ve armaları.
//                  (TheSportsDB'nin takım listesi ücretsiz anahtarla her lig için aynı örnek takımları döndürüyor: kullanılmıyor; rozet uygulamada arama ile gelir.)
//                  Kaynaklar aynı kulübü farklı yazar ("Kızılyıldız" / "Crvena zvezda" / "Red Star Belgrade"): eşleştirme kulüp kimliğine bağlanır.
//  logolar.json  — kanal logosu eşlemi: iptv-org kanal ve logo veritabanından Türkiye kanalları (kanal adı anahtarı → logo adresi).
//  fikstur.json  — maç takvimi yedeği: API_FOOTBALL_KEY tanımlıysa API-Football'dan dünden 6 gün sonrasına (her gün tek istek; ücretsiz planda dün–yarın).
//  yz-takim.json — uygulamanın gösterdiği puan durumu (ESPN, TheSportsDB, LiveScore), maç programı (ESPN) ve fikstürdeki takım adlarından sözlükte
//                  karşılığı olmayanların yapay zekâ eşleşmeleri (scripts/yz-takim.mjs); eşleşenler kulupler.json'a takma ad olur.
// Bir bölüm alınamazsa o dosyanın önceki hali korunur (iş akışı önceki dalın dosyalarını çıktı klasörüne kopyalar).
// Kullanım: node scripts/veri-derle.mjs [çıktı-klasörü] [bölüm,…]
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createNet } from '../www/js/net.js';
import { WDQS, WIKI_UA, rowsOf as wdRows } from '../www/js/wdqs.js';
import { norm, teamKeys, AMBIG_WORDS } from '../www/js/sports.js';
import { AF_COUNTRY } from '../www/js/sports-mk.js';
import { chanKey } from '../www/js/epg-free.js';
import { createAI } from './yz.mjs';
import { resolveTeams, fixtureNames, CACHE_FILE as TEAM_CACHE } from './yz-takim.mjs';
import { loadMatches } from '../www/js/sports.js';
import { loadStandings, TABLE_LEAGUES_ALL } from '../www/js/sports-table.js';

const OUT = process.argv[2] || 'veri-out';
const ONLY = new Set(String(process.argv[3] || '').split(',').filter(Boolean));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const fetchImpl = (url, init = {}) => {
  const headers = new Headers({ 'user-agent': UA, accept: '*/*' });
  for (const [k, v] of new Headers(init.headers || {})) headers.set(k, v);
  return fetch(url, { ...init, redirect: 'follow', headers });
};
const net = createNet({ fetchImpl, timeoutMs: 90000 });
const now = Date.now();
const write = (name, v) => writeFile(`${OUT}/${name}`, JSON.stringify(v));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- kulüp sözlüğü
// Ligler İngilizce Wikidata etiketiyle bulunur (kimlik ezberlemeye gerek yok); her ligin kulüp sayısı günlüğe yazılır.
const LEAGUES_EN = [
  'Süper Lig', 'TFF First League', 'TFF Second League', 'TFF Third League',
  'Premier League', 'EFL Championship', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1', 'Eredivisie', 'Primeira Liga', 'Belgian Pro League',
  'Scottish Premiership', 'Russian Premier League', 'Ukrainian Premier League', 'Super League Greece', 'Swiss Super League', 'Austrian Football Bundesliga',
  'Austrian Bundesliga', 'Danish Superliga', 'Czech First League', 'Serbian SuperLiga', 'Croatian Football League', 'Ekstraklasa', 'Allsvenskan', 'Eliteserien',
  'Israeli Premier League', 'Cypriot First Division', 'Azerbaijan Premier League', 'Saudi Pro League', 'Liga I', 'Nemzeti Bajnokság I', 'Kazakhstan Premier League',
];
const LANGS = ['tr', 'en', 'de', 'es', 'it', 'fr', 'pt', 'nl', 'sr', 'hr', 'cs', 'pl', 'ro', 'hu', 'sv', 'da', 'nb', 'az'];
// Çok sözcüklü anahtar yalnız bunlardan oluşuyorsa atılır ("united city", "sport club"); şehir adları sayılmaz ("manchester united" geçerli)
const GENERIC_W = new Set(['club', 'football', 'futbol', 'sport', 'spor', 'kulubu', 'united', 'city', 'fc', 'sc', 'ac', 'cf', 'fk', 'sk', 'afc', 'the']);
// Birden çok kulübün şehri ya da genel sözcük: tek başına anahtar olmaz. Kulübün yaygın kısa adı olan şehirler (Napoli, Porto, Lyon…) burada değil.
const CITY = new Set(['istanbul', 'ankara', 'izmir', 'london', 'madrid', 'milan', 'milano', 'manchester', 'glasgow', 'lisbon', 'lizbon', 'paris', 'munich', 'munih', 'moscow', 'moskova', 'kiev', 'kyiv', 'belgrade', 'belgrad', 'prague', 'prag', 'athens', 'atina', 'bucharest', 'budapest', 'vienna', 'viyana', 'turin', 'club', 'football', 'futbol', 'sport', 'spor', 'kulubu', 'united', 'city', 'inter', 'union', 'royal', 'stade', 'metro', 'liga', 'real']);
export const keyOk = (k) => {
  const w = k.split(' ');
  if (k.length < 4) return false;
  if (w.length === 1) return k.length >= 5 && !CITY.has(k) && !AMBIG_WORDS.has(k); // tek sözcük: en az 5 harf, şehir/genel sözcük değil
  return !w.every((x) => GENERIC_W.has(x));
};
// Adın eşleştirme anahtarları: uygulamanın kesin anahtarları (teamKeys) + "futbol kulübü / football club" gibi eklerin atıldığı biçim
const LONG_SUFFIX = /\b(futbol kulubu|spor kulubu|football club|fussball club|futebol clube|futbol club|calcio|sportclub|sport club|jimnastik kulubu)\b/g;
export function keysOf(name) {
  const out = new Set();
  name = String(name || '').replace(/\./g, ''); // "F.C." → "FC"
  const plain = norm(name).replace(LONG_SUFFIX, ' ').replace(/\s+/g, ' ').trim();
  for (const n of new Set([name, plain])) for (const k of teamKeys(n).strong) if (keyOk(k)) out.add(k);
  if (plain && keyOk(plain)) out.add(plain);
  return out;
}
const commonsThumb = (file) => (file ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(String(file).replace(/^.*\/Special:FilePath\//, '').replace(/^.*\//, ''))}?width=120` : '');

async function kulupler() {
  const wd = (q) => net.json(`${WDQS}?format=json&query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/sparql-results+json', 'User-Agent': WIKI_UA } });
  // 1) Lig kimlikleri (küçük sorgu). Spor dalı futbol (P641) yazılı olan alınır; bazı liglerde (Serie A gibi) bu bilgi yok,
  // onlarda bilinen kimlik kullanılır (aynı adlı basketbol/voleybol ligleri karışmasın). Tek sorguda birleştirmek WDQS'te zaman aşımına düşüyordu.
  const lj = await wd(`SELECT ?league ?lname ?fb WHERE {
  VALUES ?lname { ${LEAGUES_EN.map((l) => `"${l}"@en`).join(' ')} }
  ?league rdfs:label ?lname .
  FILTER NOT EXISTS { ?league wdt:P31 wd:Q4167410 }
  BIND(EXISTS { ?league wdt:P641 wd:Q2736 } AS ?fb)
}`);
  const byName = new Map(); // ad → [{ id, fb }]
  for (const r of wdRows(lj)) {
    const id = String(r.league || '').split('/').pop();
    if (!/^Q\d+$/.test(id)) continue;
    if (!byName.has(r.lname)) byName.set(r.lname, []);
    byName.get(r.lname).push({ id, fb: r.fb === true || r.fb === 'true' });
  }
  const KNOWN = { 'Serie A': 'Q15804' };
  const leagues = new Map();
  const loose = [];
  for (const [name, list] of byName) {
    const fb = list.filter((x) => x.fb);
    if (fb.length) for (const x of fb) leagues.set(x.id, name);
    else loose.push(name);
  }
  for (const [name, id] of Object.entries(KNOWN)) if (![...leagues.values()].includes(name)) leagues.set(id, name);
  if (loose.length) console.log(`Spor dalı yazılı olmayan ligler: ${loose.join(', ')} (bilinen kimlik: ${loose.map((n) => KNOWN[n] || 'yok').join(', ')})`);
  console.log(`Wikidata: ${leagues.size} lig`);
  if (leagues.size < 10) throw new Error(`çok az lig (${leagues.size})`);
  // 2) Bu liglerde oynamış kulüpler: lig bilgisi (P118, bütün sıralar; eski ligler de) ya da 1990'dan beri lig sezonlarının katılımcısı
  // (P3450 sezonu, P1923 katılan takım; İtalyan kulüplerinde lig bilgisi çoğu kez yok). WDQS'i yormamak için 6'şar liglik parçalar,
  // her parça en çok 3 deneme. P118 oyunculara da yazılır: insanlar (Q5) atılır.
  const ids = [...leagues.keys()];
  const rows = [];
  const STEP = 6;
  for (let i = 0; i < ids.length; i += STEP) {
    const q = `SELECT ?club ?league ?lbl ?lg ?main ?afc ?logo WHERE {
  VALUES ?league { ${ids.slice(i, i + STEP).map((id) => `wd:${id}`).join(' ')} }
  { ?club p:P118/ps:P118 ?league } UNION {
    ?season wdt:P3450 ?league ; wdt:P1923 ?club .
    OPTIONAL { ?season wdt:P580 ?st }
    FILTER(!BOUND(?st) || YEAR(?st) >= 1990)
  }
  FILTER NOT EXISTS { ?club wdt:P31 wd:Q5 }
  { ?club rdfs:label ?lbl BIND("1" AS ?main) } UNION { ?club skos:altLabel ?lbl }
  FILTER(LANG(?lbl) IN (${LANGS.map((l) => `"${l}"`).join(', ')}))
  BIND(LANG(?lbl) AS ?lg)
  BIND(EXISTS { ?club wdt:P31 wd:Q476028 } AS ?afc)
  OPTIONAL { ?club wdt:P154 ?logo }
}`;
    for (let n = 1; ; n++) {
      try {
        rows.push(...wdRows(await wd(q)));
        break;
      } catch (e) {
        if (n >= 3) throw e;
        console.log(`  parça ${i / STEP + 1}: ${(e && e.message) || e}, yeniden deneniyor`);
        await sleep(5000 * n);
      }
    }
    await sleep(1500);
  }
  const clubs = new Map(); // QID → { id, names: Set, main: { dil: ad }, afc, logo, leagues: Set, strict }
  for (const r of rows) {
    const id = String(r.club || '').split('/').pop();
    if (!/^Q\d+$/.test(id)) continue;
    let c = clubs.get(id);
    if (!c) clubs.set(id, (c = { id, names: new Set(), main: {}, afc: false, logo: '', leagues: new Set(), strict: false }));
    if (r.lbl) c.names.add(r.lbl);
    if (r.lbl && r.main && !c.main[r.lg]) c.main[r.lg] = r.lbl;
    if (r.afc === 'true') c.afc = true;
    if (r.logo && !c.logo) c.logo = commonsThumb(r.logo);
    const lname = leagues.get(String(r.league || '').split('/').pop()) || '';
    c.leagues.add(lname);
    if (!(lname in KNOWN)) c.strict = true;
  }
  const perLeague = {};
  for (const c of clubs.values()) for (const l of c.leagues) perLeague[l] = (perLeague[l] || 0) + 1;
  console.log(`Wikidata: ${clubs.size} kulüp`);
  for (const l of LEAGUES_EN) console.log(`  ${l}: ${perLeague[l] || 0}`);

  // Anahtar → kulüp. Bir anahtar birden çok kulübe düşerse puanla seçilir: kadın/genç/yedek takımı geride, "futbol kulübü" (Q476028)
  // türündeki öne, spor dalı yazılı ligde oynamış öne. Puanlar eşitse anahtar belirsizdir, atılır.
  const WEAK = /(women|woman|kadin|femminile|femenino|feminino|feminin|frauen|damen|ladies|w\.?\s?f\.?\s?c|\bu-?\d\d\b|reserves?\b|primavera|\bii\b|\bb team)/;
  const c = [];
  const score = [];
  const cand = new Map(); // anahtar → Set(sıra)
  for (const club of clubs.values()) {
    const i = c.length;
    const main = Object.values(club.main);
    const label = club.main.tr || club.main.en || main[0] || [...club.names][0] || club.id;
    c.push([club.id, label, club.logo || '', club.badge || '']);
    score.push((main.some((n) => WEAK.test(norm(n))) ? -4 : 0) + (club.afc ? 2 : 0) + (club.strict ? 1 : 0));
    for (const n of club.names) for (const key of keysOf(n)) {
      if (!cand.has(key)) cand.set(key, new Set());
      cand.get(key).add(i);
    }
  }
  const k = {};
  const amb = [];
  let chosen = 0;
  for (const [key, set] of cand) {
    const list = [...set].sort((a, b) => score[b] - score[a]);
    if (list.length === 1 || score[list[0]] > score[list[1]]) {
      k[key] = list[0];
      if (list.length > 1) chosen++;
    } else amb.push([key, list]);
  }
  const show = (i) => `${c[i][0]} ${c[i][1]} (${score[i]})`;
  for (const [key, list] of amb.slice(0, 30)) console.log(`  belirsiz: ${key} → ${list.slice(0, 3).map(show).join(' | ')}`);
  console.log(`Puanla seçilen anahtar: ${chosen}`);
  const probe = ['galatasaray', 'fenerbahce', 'juventus', 'internazionale', 'ac milan', 'napoli', 'ajax', 'fc porto', 'paris saint germain', 'shakhtar donetsk', 'red bull salzburg'];
  console.log(`Örnek denetim: ${probe.map((x) => `${x}=${k[x] === undefined ? 'YOK' : c[k[x]][1]}`).join(', ')}`);
  console.log(`Kulüp sözlüğü: ${c.length} kulüp, ${Object.keys(k).length} anahtar (${amb.length} belirsiz anahtar atıldı)`);
  if (c.length < 100) throw new Error(`çok az kulüp (${c.length})`);
  await write('kulupler.json', { v: 1, at: now, k, c });
}

// ---------------------------------------------------------------- kanal logoları
// iptv-org: kanallar (ad, alternatif adlar, ülke) + logolar (kanal kimliği, adres, boyut, kullanımda mı). Yalnız Türkiye kanalları.
async function logolar() {
  const [channels, logos] = await Promise.all([net.json('https://iptv-org.github.io/api/channels.json'), net.json('https://iptv-org.github.io/api/logos.json')]);
  const tr = new Map((Array.isArray(channels) ? channels : []).filter((ch) => ch && ch.country === 'TR' && !ch.closed).map((ch) => [ch.id, ch]));
  const best = new Map(); // kanal kimliği → logo
  const score = (l) => (l.in_use ? 4 : 0) + (/png|svg|webp/i.test(l.format || '') ? 2 : 0) + (l.feed ? 0 : 1) + Math.min(1, (Number(l.width) || 0) / 400);
  for (const l of Array.isArray(logos) ? logos : []) {
    if (!l || !tr.has(l.channel) || !/^https:\/\//.test(l.url || '')) continue;
    const cur = best.get(l.channel);
    if (!cur || score(l) > score(cur)) best.set(l.channel, l);
  }
  const k = {};
  const cat = {};
  for (const [id, ch] of tr) {
    const l = best.get(id);
    for (const n of [ch.name, ...(ch.alt_names || [])]) {
      const key = chanKey(n);
      if (!key || key.length < 2) continue;
      if (l && !k[key]) k[key] = l.url;
      if (Array.isArray(ch.categories) && ch.categories.length && !cat[key]) cat[key] = ch.categories.join(',');
    }
  }
  console.log(`Kanal logoları: ${tr.size} Türkiye kanalı, ${best.size} logolu, ${Object.keys(k).length} ad anahtarı`);
  if (Object.keys(k).length < 50) throw new Error('çok az logo');
  await write('logolar.json', { v: 1, at: now, k, cat });
}

// ---------------------------------------------------------------- fikstür (API-Football)
// Her gün tek istek: /fixtures?date=YYYY-MM-DD (bütün liglerin o günkü maçları). Ücretsiz planda günde 100 istek: 8 gün × 1 = 8 istek.
const istDate = (ms) => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10);
async function fikstur() {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key) {
    console.log('Fikstür: API_FOOTBALL_KEY tanımlı değil, atlandı.');
    return;
  }
  const days = {};
  let n = 0;
  for (let d = -1; d <= 6; d++) {
    const date = istDate(now + d * 864e5);
    const json = await net.json(`https://v3.football.api-sports.io/fixtures?date=${date}&timezone=Europe/Istanbul`, { headers: { 'x-apisports-key': key } });
    const errs = json && json.errors && !Array.isArray(json.errors) ? json.errors : {};
    // Ücretsiz plan yalnız dün–yarın aralığını verir ("try from 2026-12-14 to 2026-12-16"): aralık dışındaki ilk günde durulur, alınanlar yazılır
    if (errs.plan && /access to this date/i.test(String(errs.plan))) {
      console.log(`Fikstür: ${date} planın tarih aralığı dışında, sonraki günler istenmedi (${String(errs.plan).slice(0, 120)})`);
      if (d > 0) break;
      continue;
    }
    if (Object.keys(errs).length) throw new Error('API-Football: ' + JSON.stringify(errs).slice(0, 200));
    const list = (Array.isArray(json && json.response) ? json.response : []).map((x) => [
      x.fixture && x.fixture.id,
      Date.parse(x.fixture && x.fixture.date) || 0,
      x.fixture && x.fixture.status && x.fixture.status.short,
      x.league && x.league.id, x.league && x.league.name, x.league && x.league.country, x.league && x.league.round,
      x.teams && x.teams.home && x.teams.home.name, x.teams && x.teams.away && x.teams.away.name,
      x.goals && x.goals.home, x.goals && x.goals.away,
      x.teams && x.teams.home && x.teams.home.logo, x.teams && x.teams.away && x.teams.away.logo,
    ]).filter((r) => r[0] && r[1] && AF_COUNTRY[r[5]]); // yalnız uygulamanın gösterdiği ülkeler (dosya küçük kalsın)
    days[date] = list;
    n += list.length;
    await sleep(6500); // ücretsiz plan: dakikada 10 istek
  }
  console.log(`Fikstür: ${Object.keys(days).length} gün, ${n} maç`);
  if (!Object.keys(days).length) throw new Error('hiç gün alınamadı');
  await write('fikstur.json', { v: 1, at: now, alanlar: ['id', 't', 'durum', 'ligNo', 'lig', 'ulke', 'tur', 'ev', 'dep', 'evGol', 'depGol', 'evLogo', 'depLogo'], days });
}

// ---------------------------------------------------------------- takım adı eşleştirme (yapay zekâ, isteğe bağlı)
// Kulüp sözlüğü ve fikstür hazırlandıktan sonra: önbellekteki eşleşmeler her gün uygulanır, yeni adlar yalnız anahtar tanımlıysa sorulur.
const readJson = async (name) => JSON.parse(await readFile(`${OUT}/${name}`, 'utf8').catch(() => 'null'));
// Uygulamanın ekranlarında görünen takım adları: cihazların kullandığı yükleyicilerle aynı kaynaklardan (puan durumları ve ESPN maç programı)
async function screenNames() {
  const names = [];
  let tablo = 0;
  for (const lg of TABLE_LEAGUES_ALL) {
    try {
      for (const g of await loadStandings({ net, slug: lg.id, now, timeoutMs: 20000 })) for (const r of g.rows) names.push(r.name);
      tablo++;
    } catch (e) {
      console.log(`  puan durumu ${lg.id} alınamadı: ${(e && (e.detail || e.message)) || e}`);
    }
  }
  let mac = 0;
  try {
    const { matches } = await loadMatches({ net, now, back: 3, ahead: 7, timeoutMs: 20000, budgetMs: 120000 });
    for (const m of matches) names.push(m.home && m.home.name, m.away && m.away.name);
    mac = matches.length;
  } catch (e) {
    console.log(`  maç programı alınamadı: ${(e && e.message) || e}`);
  }
  console.log(`Takım adları: ${tablo}/${TABLE_LEAGUES_ALL.length} puan durumu, ${mac} maç`);
  return names.filter((n) => typeof n === 'string' && n.trim());
}

async function yzTakim() {
  const [dict, fx, prev] = await Promise.all([readJson('kulupler.json'), readJson('fikstur.json'), readJson(TEAM_CACHE)]);
  if (!dict || !Array.isArray(dict.c)) throw new Error('kulupler.json yok');
  const names = [...fixtureNames(fx), ...(await screenNames())];
  if (!names.length) {
    console.log('Takım eşleştirme: takım adı toplanamadı, atlandı.');
    return;
  }
  const ai = createAI({ env: process.env, budget: 20, log: console.log });
  if (!ai.enabled) console.log('Takım eşleştirme: yapay zekâ anahtarı tanımlı değil, yalnız önceki eşleşmeler uygulanır.');
  const { cache, stats } = await resolveTeams(dict, names, { ai, prev, now, log: console.log });
  await write(TEAM_CACHE, cache);
  if (stats.takma) await write('kulupler.json', dict);
}

const PARTS = { kulupler, logolar, fikstur, yzTakim };
async function main() {
  await mkdir(OUT, { recursive: true });
  let failed = 0;
  for (const [name, fn] of Object.entries(PARTS)) {
    if (ONLY.size && !ONLY.has(name)) continue;
    try {
      await fn();
    } catch (e) {
      failed++;
      console.log(`${name} üretilemedi (önceki dosya korunur): ${e.message}`);
    }
  }
  if (failed === Object.keys(PARTS).length) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
