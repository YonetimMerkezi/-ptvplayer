// Uygulamanın dış veri dosyaları (GitHub Actions, her gün): `veri-data` dalına yazılır, uygulama oradan okur (APK derlemesini tetiklemez).
//  kulupler.json — kulüp sözlüğü: Wikidata'daki futbol kulüplerinin bütün Latin harfli dillerdeki adları/takma adları ve armaları.
//                  (TheSportsDB'nin takım listesi ücretsiz anahtarla her lig için aynı örnek takımları döndürüyor: kullanılmıyor; rozet uygulamada arama ile gelir.)
//                  Kaynaklar aynı kulübü farklı yazar ("Kızılyıldız" / "Crvena zvezda" / "Red Star Belgrade"): eşleştirme kulüp kimliğine bağlanır.
//  logolar.json  — kanal logosu eşlemi: iptv-org kanal ve logo veritabanından Türkiye kanalları (kanal adı anahtarı → logo adresi).
//  fikstur.json  — maç takvimi yedeği: API_FOOTBALL_KEY tanımlıysa API-Football'dan dünden 6 gün sonrasına (her gün tek istek).
//  yz-takim.json — fikstürde sözlükte karşılığı olmayan takım adlarının yapay zekâ eşleşmeleri (scripts/yz-takim.mjs); eşleşenler kulupler.json'a takma ad olur.
// Bir bölüm alınamazsa o dosyanın önceki hali korunur (iş akışı önceki dalın dosyalarını çıktı klasörüne kopyalar).
// Kullanım: node scripts/veri-derle.mjs [çıktı-klasörü] [bölüm,…]
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createNet } from '../www/js/net.js';
import { WDQS, WIKI_UA, rowsOf as wdRows } from '../www/js/wdqs.js';
import { norm, teamKeys, AMBIG_WORDS } from '../www/js/sports.js';
import { chanKey } from '../www/js/epg-free.js';
import { createAI } from './yz.mjs';
import { resolveTeams, fixtureNames, CACHE_FILE as TEAM_CACHE } from './yz-takim.mjs';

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
// Tek sözcüklü anahtar ancak ayırt ediciyse: şehir/genel sözcük değil, en az 6 harf
const CITY = new Set(['istanbul', 'ankara', 'izmir', 'london', 'madrid', 'milan', 'milano', 'roma', 'manchester', 'liverpool', 'glasgow', 'lisbon', 'lizbon', 'paris', 'munich', 'munih', 'moscow', 'moskova', 'kiev', 'kyiv', 'belgrade', 'belgrad', 'prague', 'prag', 'athens', 'atina', 'bucharest', 'budapest', 'vienna', 'viyana', 'sevilla', 'seville', 'valencia', 'genoa', 'turin', 'torino', 'napoli', 'lyon', 'marseille', 'porto', 'braga', 'club', 'football', 'futbol', 'sport', 'spor', 'kulubu', 'united', 'city']);
export const keyOk = (k) => {
  const w = k.split(' ');
  if (k.length < 4) return false;
  if (w.length === 1) return k.length >= 6 && !CITY.has(k) && !AMBIG_WORDS.has(k);
  return !w.every((x) => CITY.has(x) || AMBIG_WORDS.has(x));
};
// Adın eşleştirme anahtarları: uygulamanın kesin anahtarları (teamKeys) + "futbol kulübü / football club" gibi eklerin atıldığı biçim
const LONG_SUFFIX = /\b(futbol kulubu|spor kulubu|football club|fussball club|futebol clube|futbol club|calcio|sportclub|sport club|jimnastik kulubu)\b/g;
export function keysOf(name) {
  const out = new Set();
  const plain = norm(name).replace(LONG_SUFFIX, ' ').replace(/\s+/g, ' ').trim();
  for (const n of new Set([name, plain])) for (const k of teamKeys(n).strong) if (keyOk(k)) out.add(k);
  if (plain && keyOk(plain)) out.add(plain);
  return out;
}
const commonsThumb = (file) => (file ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(String(file).replace(/^.*\/Special:FilePath\//, '').replace(/^.*\//, ''))}?width=120` : '');

async function kulupler() {
  const wd = (q) => net.json(`${WDQS}?format=json&query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/sparql-results+json', 'User-Agent': WIKI_UA } });
  // 1) Lig kimlikleri (küçük sorgu). Spor dalı futbol (P641) yazılı olan tercih edilir; bazı liglerde (Serie A gibi) bu bilgi yok,
  // o adlarda anlam ayrımı sayfaları dışındaki bütün eşleşmeler alınır. Tek sorguda birleştirmek WDQS'te zaman aşımına düşüyordu.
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
  const leagues = new Map();
  const loose = [];
  for (const [name, list] of byName) {
    const fb = list.filter((x) => x.fb);
    if (!fb.length) loose.push(name);
    for (const x of fb.length ? fb : list) leagues.set(x.id, name);
  }
  if (loose.length) console.log(`Spor dalı yazılı olmayan ligler (bütün eşleşmeler alındı): ${loose.join(', ')}`);
  console.log(`Wikidata: ${leagues.size} lig`);
  if (leagues.size < 10) throw new Error(`çok az lig (${leagues.size})`);
  // 2) Bu liglerde oynamış kulüpler; WDQS'i yormamak için 8'er liglik parçalar, her parça en çok 3 deneme.
  // P118 oyunculara da yazılır: insanlar (Q5) atılır.
  const ids = [...leagues.keys()];
  const rows = [];
  for (let i = 0; i < ids.length; i += 8) {
    const q = `SELECT ?club ?league ?lbl ?logo WHERE {
  VALUES ?league { ${ids.slice(i, i + 8).map((id) => `wd:${id}`).join(' ')} }
  ?club wdt:P118 ?league .
  FILTER NOT EXISTS { ?club wdt:P31 wd:Q5 }
  { ?club rdfs:label ?lbl } UNION { ?club skos:altLabel ?lbl }
  FILTER(LANG(?lbl) IN (${LANGS.map((l) => `"${l}"`).join(', ')}))
  OPTIONAL { ?club wdt:P154 ?logo }
}`;
    for (let n = 1; ; n++) {
      try {
        rows.push(...wdRows(await wd(q)));
        break;
      } catch (e) {
        if (n >= 3) throw e;
        console.log(`  parça ${i / 8 + 1}: ${(e && e.message) || e}, yeniden deneniyor`);
        await sleep(5000 * n);
      }
    }
    await sleep(1500);
  }
  const clubs = new Map(); // QID → { id, names: Set, label, logo, leagues: Set }
  for (const r of rows) {
    const id = String(r.club || '').split('/').pop();
    if (!/^Q\d+$/.test(id)) continue;
    let c = clubs.get(id);
    if (!c) clubs.set(id, (c = { id, names: new Set(), logo: '', leagues: new Set() }));
    if (r.lbl) c.names.add(r.lbl);
    if (r.logo && !c.logo) c.logo = commonsThumb(r.logo);
    c.leagues.add(leagues.get(String(r.league || '').split('/').pop()) || '');
  }
  const perLeague = {};
  for (const c of clubs.values()) for (const l of c.leagues) perLeague[l] = (perLeague[l] || 0) + 1;
  console.log(`Wikidata: ${clubs.size} kulüp`);
  for (const l of LEAGUES_EN) console.log(`  ${l}: ${perLeague[l] || 0}`);

  // Anahtar → kulüp; birden çok kulübe düşen anahtar belirsizdir, atılır
  const c = [];
  const k = {};
  const amb = new Set();
  for (const club of clubs.values()) {
    const i = c.length;
    const label = [...club.names][0] || club.id;
    c.push([club.id, label, club.logo || '', club.badge || '']);
    for (const n of club.names) for (const key of keysOf(n)) {
      if (amb.has(key)) continue;
      if (k[key] !== undefined && k[key] !== i) {
        delete k[key];
        amb.add(key);
      } else k[key] = i;
    }
  }
  console.log(`Kulüp sözlüğü: ${c.length} kulüp, ${Object.keys(k).length} anahtar (${amb.size} belirsiz anahtar atıldı)`);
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
    if (json && json.errors && Object.keys(json.errors).length) throw new Error('API-Football: ' + JSON.stringify(json.errors).slice(0, 200));
    const list = (Array.isArray(json && json.response) ? json.response : []).map((x) => [
      x.fixture && x.fixture.id,
      Date.parse(x.fixture && x.fixture.date) || 0,
      x.fixture && x.fixture.status && x.fixture.status.short,
      x.league && x.league.id, x.league && x.league.name, x.league && x.league.country, x.league && x.league.round,
      x.teams && x.teams.home && x.teams.home.name, x.teams && x.teams.away && x.teams.away.name,
      x.goals && x.goals.home, x.goals && x.goals.away,
      x.teams && x.teams.home && x.teams.home.logo, x.teams && x.teams.away && x.teams.away.logo,
    ]).filter((r) => r[0] && r[1]);
    days[date] = list;
    n += list.length;
    await sleep(6500); // ücretsiz plan: dakikada 10 istek
  }
  console.log(`Fikstür: ${Object.keys(days).length} gün, ${n} maç`);
  await write('fikstur.json', { v: 1, at: now, alanlar: ['id', 't', 'durum', 'ligNo', 'lig', 'ulke', 'tur', 'ev', 'dep', 'evGol', 'depGol', 'evLogo', 'depLogo'], days });
}

// ---------------------------------------------------------------- takım adı eşleştirme (yapay zekâ, isteğe bağlı)
// Kulüp sözlüğü ve fikstür hazırlandıktan sonra: önbellekteki eşleşmeler her gün uygulanır, yeni adlar yalnız anahtar tanımlıysa sorulur.
const readJson = async (name) => JSON.parse(await readFile(`${OUT}/${name}`, 'utf8').catch(() => 'null'));
async function yzTakim() {
  const [dict, fx, prev] = await Promise.all([readJson('kulupler.json'), readJson('fikstur.json'), readJson(TEAM_CACHE)]);
  if (!dict || !Array.isArray(dict.c)) throw new Error('kulupler.json yok');
  const names = fixtureNames(fx);
  if (!names.length) {
    console.log('Takım eşleştirme: fikstür yok, atlandı.');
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
