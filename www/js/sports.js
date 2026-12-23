// Futbol: maç takvimi, skorlar ve maçın hangi kanalda olduğu.
// Veri: ESPN'in herkese açık skor tablosu (anahtarsız). Bu dosya saf mantıktır (ağ ve TV rehberi dışarıdan verilir); ekran sports-ui.js'te.
import { firstGood } from './mirrors.js';
import { dataUrls, stamp } from './data-urls.js';
import { fold, isYouthText } from './util.js';
import { lang } from './i18n.js';

export const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer/';
// Aynı API'nin ikinci sunucusu: ilki ağda engelliyse (Akamai "Access Denied") ona geçilir.
export const ESPN_BASES = [ESPN_BASE, 'https://site.web.api.espn.com/apis/site/v2/sports/soccer/'];
export const DAY = 86400000;

// Sıra, ekrandaki sıralamadır (aynı saatteki maçlar bu sırayla dizilir).
export const LEAGUES = [
  { id: 'tur.1', name: 'Süper Lig' },
  { id: 'uefa.champions', name: 'Şampiyonlar Ligi' },
  { id: 'uefa.europa', name: 'UEFA Avrupa Ligi' },
  { id: 'uefa.europa.conf', name: 'UEFA Konferans Ligi' },
  { id: 'eng.1', name: 'Premier Lig' },
  { id: 'esp.1', name: 'La Liga' },
  { id: 'ita.1', name: 'Serie A' },
  { id: 'ger.1', name: 'Bundesliga' },
  { id: 'fra.1', name: 'Ligue 1' },
  { id: 'uefa.nations', name: 'UEFA Uluslar Ligi' },
  { id: 'fifa.friendly', name: 'Hazırlık maçları (milli)' },
  { id: 'uefa.euroq', name: 'EURO Elemeleri' },
];
export const leagueOf = (id) => LEAGUES.find((l) => l.id === id) || null;
// Maçın lig satırı: "Lig adı · tur" (ekranda ve hatırlatıcıda yayıncı bilinmiyorsa gösterilir)
// Türkiye yarışmalarında ülke adı yazılmaz: dar satırda tur bilgisine yer kalsın ("Türkiye Kupası · 5. Tur")
export const lgLine = (m) => [String(m.lgName || (leagueOf(m.lg) || {}).name || '').replace(/^Türkiye · /, ''), m.round].filter(Boolean).join(' · ');

// Aynı saatteki maçların sırası: önce ESPN ligleri (LEAGUES sırasıyla), sonra diğerleri (kendi sıralarıyla)
export function matchRank(m) {
  const i = LEAGUES.findIndex((l) => l.id === m.lg);
  return i >= 0 ? i : 100 + (Number(m.ord) || 0);
}

// ---- takım adları: eşleştirme sözcük öbekleri ve ekranda gösterilecek Türkçe ad ----

// Rehberde bu adla yazılabilecek ek yazımlar (anahtar: ESPN adının sadeleşmiş hali).
const ALIAS = {
  'manchester united': ['man united', 'man utd', 'manchester utd'],
  'manchester city': ['man city'],
  'newcastle united': ['newcastle'],
  'west ham united': ['west ham'],
  'tottenham hotspur': ['tottenham', 'spurs'],
  'wolverhampton wanderers': ['wolves', 'wolverhampton'],
  'brighton hove albion': ['brighton'],
  'nottingham forest': ['nottingham'],
  'leeds united': ['leeds'],
  'paris saint germain': ['psg', 'paris sg', 'paris st germain', 'paris'],
  'bayern munich': ['bayern munih', 'bayern munchen', 'bayern'],
  'atletico madrid': ['atletico', 'at madrid'],
  'athletic club': ['athletic bilbao', 'bilbao'],
  'real betis': ['betis'],
  'celta vigo': ['celta'],
  'rayo vallecano': ['rayo'],
  'ac milan': ['milan'],
  'inter milan': ['inter', 'internazionale'],
  'internazionale': ['inter'],
  'hellas verona': ['verona'],
  'borussia monchengladbach': ['gladbach', 'monchengladbach', 'm gladbach'],
  'borussia dortmund': ['dortmund'],
  'rb leipzig': ['leipzig'],
  'eintracht frankfurt': ['frankfurt'],
  'werder bremen': ['bremen'],
  '1 fc koln': ['koln'],
  'fc koln': ['koln'],
  'fc cologne': ['koln', '1 fc koln'],
  'olympique marseille': ['marsilya', 'marseille'],
  'olympique lyonnais': ['lyon'],
  'ogc nice': ['nice'],
  'stade rennais': ['rennes'],
  'istanbul basaksehir': ['basaksehir', 'medipol basaksehir'],
  'caykur rizespor': ['rizespor'],
  'gaziantep fk': ['gaziantep'],
  'sporting cp': ['sporting lizbon', 'sporting'],
  'aek athens': ['aek', 'aek atina'],
  'benfica': ['sl benfica'],
  'psv eindhoven': ['psv'],
  'club brugge': ['brugge'],
  'red bull salzburg': ['salzburg'],
  'shakhtar donetsk': ['shakhtar', 'sahtar'],
  'dynamo kyiv': ['dinamo kiev'],
  'red star belgrade': ['kizil yildiz', 'crvena zvezda'],
  'young boys': ['young boys'],
  // Erzurumspor FK: 2022'ye kadar "Büyükşehir Belediye Erzurumspor"du; bazı kaynaklar hâlâ eski adla ("Erzurum BB") yazar. Aynı kulüp.
  'erzurumspor fk': ['erzurum bb', 'bb erzurumspor', 'buyuksehir belediye erzurumspor', 'erzurumspor'],
  'erzurumspor': ['erzurumspor fk', 'erzurum bb', 'bb erzurumspor', 'erzurum'],
  'erzurum bb': ['erzurumspor fk', 'erzurumspor', 'bb erzurumspor', 'erzurum'],
  'bb erzurumspor': ['erzurumspor fk', 'erzurumspor', 'erzurum bb', 'erzurum'],
  'buyuksehir belediye erzurumspor': ['erzurumspor fk', 'erzurumspor', 'erzurum bb', 'erzurum'],
};


// [ESPN adı, Türkçe ad, rehberde ek yazımlar…] — milli takımlar
const NATIONS = [
  ['Turkey', 'Türkiye', 'turkiye', 'turk milli takimi'],
  ['Germany', 'Almanya'], ['France', 'Fransa'], ['Spain', 'İspanya'], ['Italy', 'İtalya'], ['England', 'İngiltere'],
  ['Netherlands', 'Hollanda'], ['Portugal', 'Portekiz'], ['Belgium', 'Belçika'], ['Croatia', 'Hırvatistan'],
  ['Switzerland', 'İsviçre'], ['Denmark', 'Danimarka'], ['Poland', 'Polonya'], ['Austria', 'Avusturya'],
  ['Sweden', 'İsveç'], ['Norway', 'Norveç'], ['Greece', 'Yunanistan'], ['Serbia', 'Sırbistan'],
  ['Czechia', 'Çekya', 'cek cumhuriyeti', 'czech republic'], ['Czech Republic', 'Çekya', 'cekya', 'cek cumhuriyeti'],
  ['Scotland', 'İskoçya'], ['Wales', 'Galler'], ['Ireland', 'İrlanda'], ['Republic of Ireland', 'İrlanda Cumhuriyeti', 'irlanda'],
  ['Northern Ireland', 'Kuzey İrlanda'], ['Hungary', 'Macaristan'], ['Romania', 'Romanya'], ['Ukraine', 'Ukrayna'],
  ['Slovakia', 'Slovakya'], ['Slovenia', 'Slovenya'], ['Bulgaria', 'Bulgaristan'], ['Georgia', 'Gürcistan'],
  ['Azerbaijan', 'Azerbaycan'], ['Albania', 'Arnavutluk'], ['Bosnia and Herzegovina', 'Bosna-Hersek', 'bosna hersek'],
  ['Bosnia-Herzegovina', 'Bosna-Hersek', 'bosna hersek'], ['North Macedonia', 'Kuzey Makedonya'],
  ['Kazakhstan', 'Kazakistan'], ['Israel', 'İsrail'], ['Iceland', 'İzlanda'], ['Finland', 'Finlandiya'],
  ['Luxembourg', 'Lüksemburg'], ['Montenegro', 'Karadağ'], ['Latvia', 'Letonya'], ['Lithuania', 'Litvanya'],
  ['Estonia', 'Estonya'], ['Kosovo', 'Kosova'], ['Cyprus', 'Kıbrıs'], ['Armenia', 'Ermenistan'],
  ['Faroe Islands', 'Faroe Adaları', 'faroe'], ['Moldova', 'Moldova'], ['Malta', 'Malta'], ['Andorra', 'Andorra'],
  ['Brazil', 'Brezilya'], ['Argentina', 'Arjantin'], ['United States', 'ABD', 'abd'], ['USA', 'ABD', 'abd'],
  ['Mexico', 'Meksika'], ['Japan', 'Japonya'], ['South Korea', 'Güney Kore'], ['Morocco', 'Fas'], ['Uruguay', 'Uruguay'],
];

// Genç/yaş grubu maçı mı (takım adında U19 gibi işaret ya da yarışma adında Youth League): listeye girmez
export const isYouthMatch = (m) => !!m && [m.home && m.home.name, m.home && m.home.label, m.away && m.away.name, m.away && m.away.label, m.lgName, m.round].some((x) => !!x && isYouthText(x));

export const norm = (s) => fold(s).replace(/[^a-z0-9]+/g, ' ').trim();

// Sponsor önekleri: aynı kulüp bir kaynakta "Çaykur Rizespor", ötekinde "Rizespor" / "Rize" diye yazılabilir.
const SPONSOR = new Set(['caykur', 'cay', 'medipol', 'corendon', 'atakas', 'bellona', 'sipay', 'yukatel', 'ikas', 'rams', 'trendyol', 'tumosan', 'global', 'net', 'zecorner']);
// Birden çok kulübün adında geçen şehir adları: tek başına kök sayılmaz (İstanbulspor ≠ İstanbul Başakşehir)
const NO_STEM = new Set(['istanbul', 'ankara', 'izmir']);
const TEAM_MARK = /(?:^| )(w|women|womens|ladies|u ?\d{2}|youth|ii|b|reserves|res)(?= |$)/;
// Takımın "şehir kökü": sponsor, "FK/SK/spor" gibi ekler atılınca kalan tek ayırt edici sözcük ("caykur rizespor" / "rizespor" / "rize spor" / "caykur rize" → "rize").
// Kadın/genç/ikinci takım işaretli adlarda ve birden çok sözcük kalıyorsa boş döner.
const KULUP_EKI = new Set(['spor', 'sport', 'kulubu', 'klubu', 'kulup', 'futbol']); // "Muş Sport Klübü", "Karaman Futbol Kulübü"
export function teamStem(name) {
  const core = norm(name).replace(/(?:^| )a s(?= |$)/g, ' ').trim(); // "A.Ş."
  if (!core || TEAM_MARK.test(core)) return '';
  let toks = core.split(' ').filter((w) => w && !GENERIC.has(w) && !SPONSOR.has(w) && !KULUP_EKI.has(w));
  if (toks.length === 2 && toks[0].length === 1 && toks[1].endsWith('spor')) toks = [toks[1]]; // "Ç. Rizespor"
  if (toks.length !== 1) return '';
  let w = toks[0];
  if (w.endsWith('spor') && w.length - 4 >= 4) w = w.slice(0, -4);
  return w.length >= 4 && !NO_STEM.has(w) ? w : '';
}
const GENERIC = new Set(['fc', 'cf', 'sc', 'afc', 'ac', 'as', 'ssc', 'fk', 'sk', 'sfk', 'bk', 'sv', 'vfb', 'vfl', 'tsg', 'ud', 'cd', 'rcd', 'ca', 'us', 'og', 'club', 'de', 'the', 'calcio', 'bsc', 'cfc', 'kv', 'sl', 'if', 'ik']);
// Tek başına bir takımı ayırt etmeyen sözcükler (tek sözcükle eşleştirmede kullanılmaz)
export const AMBIG_WORDS = new Set(['manchester', 'borussia', 'olympique', 'sporting', 'racing', 'united', 'albion', 'rovers', 'wanderers', 'athletic', 'atletico', 'saint', 'dynamo', 'spartak', 'lokomotiv', 'internacional', 'national', 'republic', 'district', 'herzegovina']);

const AMBIG = AMBIG_WORDS;

// ---- kulüp sözlüğü (veri-data dalı, kulupler.json; scripts/veri-derle.mjs her gün üretir) ----
// Wikidata'daki kulüplerin bütün dillerdeki adları/takma adları + TheSportsDB'nin alternatif adları: "Kızılyıldız" / "Crvena zvezda" / "Red Star Belgrade"
// aynı kulübün kimliğine bağlanır. teamKeys'in kesin anahtarlarına kulüp kimliği ("#Q…") eklenir; kaynaklar arası eşitlik, favori takip ve logo dizini
// bunu kendiliğinden kullanır. teamPhrases (rehber başlığında arama) kulübün öteki adlarını da tanır. Sözlük yoksa her şey eskisi gibi çalışır.
export const CLUB_DICT_URLS = dataUrls('veri-data', 'kulupler.json');
const CLUB_DICT_KEY = 'kulupler:v2'; // v2: ilk dosyada oyuncular da vardı, eski önbellek kullanılmaz
const CLUB_DICT_TTL = 7 * DAY;
let clubDict = null; // { k: { anahtar: sıra }, c: [[kimlik, ad, logo, rozet]], byClub: Map(sıra → [anahtar]) }
const dictListeners = [];
export const onClubDict = (fn) => dictListeners.push(fn); // sözlük gelince önbellekler (eşleştirme anahtarları) temizlenir
export function setClubDict(json) {
  if (!json || json.v !== 1 || !json.k || !Array.isArray(json.c)) return false;
  const byClub = new Map();
  for (const [key, i] of Object.entries(json.k)) {
    if (!byClub.has(i)) byClub.set(i, []);
    byClub.get(i).push(key);
  }
  clubDict = { k: json.k, c: json.c, byClub };
  phraseCache.clear();
  for (const fn of dictListeners) fn();
  return true;
}
// Adın sözlükteki kulübü: { id, label, logo, badge, keys } ya da null
export function clubOf(name) {
  if (!clubDict) return null;
  const core = norm(name);
  if (!core) return null;
  let i = clubDict.k[core];
  if (i === undefined) {
    const words = core.split(' ').filter((w) => w && !GENERIC.has(w)).join(' ');
    i = clubDict.k[words];
  }
  if (i === undefined) return null;
  const [id, label, logo, badge] = clubDict.c[i] || [];
  return id ? { id, label, logo: logo || '', badge: badge || '', keys: clubDict.byClub.get(i) || [] } : null;
}
// Sözlüğü ağdan (iki adres) ya da önbellekten yükler; 7 gün saklanır, ağ yoksa eski kayıt kullanılır. Bir oturumda bir kez.
let dictLoad = null;
export function loadClubDict({ net, cache = null, now = Date.now() } = {}) {
  if (dictLoad) return dictLoad;
  dictLoad = (async () => {
    const hit = cache ? await cache.get(CLUB_DICT_KEY).catch(() => null) : null;
    if (hit && hit.json && setClubDict(hit.json) && now - Number(hit.at || 0) < CLUB_DICT_TTL) return true;
    try {
      const { value: json } = await firstGood(CLUB_DICT_URLS, (url) => net.json(stamp(url, Math.floor(now / 864e5)), { fast: true }), { check: (j) => (j && j.k && j.c ? '' : 'Beklenmeyen biçim') });
      if (setClubDict(json)) {
        if (cache) await cache.set(CLUB_DICT_KEY, { at: now, json }).catch(() => {});
        return true;
      }
    } catch {
      /* alınamadı: eski kayıt kullanılır */
    }
    return !!clubDict;
  })();
  return dictLoad;
}

// Adı ya da arması değişmiş kulüpler: kaynak eski adı/armayı verse de güncel ad ve arma gösterilir.
// [güncel ad, arma (uygulama içinde: dış siteye bağlı kalmaz), Wikidata kimliği, eski/başka yazımlar…]
const CLUBS = [
  ['Erzurumspor FK', 'img/kulup/erzurumspor-fk.png', 'Q2426819', 'Erzurumspor', 'Erzurum FK', 'Erzurum BB', 'BB Erzurumspor', 'Erzurum BBSK', 'Büyükşehir Belediye Erzurumspor', 'Erzurum Büyükşehir Belediyespor', 'Erzurum Büyükşehir Belediyesi Spor'],
];
const CLUB = new Map();
const CLUB_QID = new Map();
for (const [label, logo, qid, ...names] of CLUBS) {
  CLUB_QID.set(qid, { label, logo });
  for (const n of [label, ...names]) CLUB.set(norm(n), { label, logo });
}
// Kaynaklar aynı kulübü farklı yazar ("Erzurum BB", "Erzurumspor F.K.", "Erzurum Büyükşehir…"): önce ad, sonra adın kesin anahtarları, sonra kulüp sözlüğü kimliği
const clubFix = (name) => {
  const core = norm(name).replace(/\b([a-z]) (?=[a-z]\b)/g, '$1'); // "F.K." → "fk"
  if (!core) return null;
  const hit = CLUB.get(core) || CLUB.get(core.split(' ').filter((w) => !GENERIC.has(w)).join(' '));
  if (hit) return hit;
  for (const k of ALIAS[core] || []) if (CLUB.has(k)) return CLUB.get(k);
  const club = clubOf(name);
  return (club && CLUB_QID.get(club.id)) || null;
};
// Kulübün güncel arması ('' = bilinen bir değişiklik yok; kaynağın logosu kullanılır)
export const clubLogo = (name) => (clubFix(name) || {}).logo || '';

const TR_NAME = new Map();
const NATION_ALIAS = new Map();
for (const [en, tr, ...extra] of NATIONS) {
  TR_NAME.set(norm(en), tr);
  NATION_ALIAS.set(norm(en), [norm(tr), ...extra.map(norm)].filter(Boolean));
}

// Ekranda gösterilecek ad: milli takımlar Türkçe, kulüpler ESPN'deki gibi (adı değişmiş kulüp güncel adıyla).
export const teamLabel = (name) => TR_NAME.get(norm(name)) || (clubFix(name) || {}).label || String(name || '?');

const phraseCache = new Map();
// Takımın rehber başlığında geçebileceği sözcük öbekleri.
export function teamPhrases(name) {
  const core = norm(name);
  let out = phraseCache.get(core);
  if (out) return out;
  const set = new Set([core]);
  for (const a of ALIAS[core] || []) set.add(a);
  for (const a of NATION_ALIAS.get(core) || []) set.add(a);
  const words = core.split(' ').filter((w) => !GENERIC.has(w));
  const stripped = words.join(' ');
  if (stripped) set.add(stripped);
  for (const w of words) if (w.length >= 6 && !AMBIG.has(w)) set.add(w);
  const stem = teamStem(name);
  if (stem) set.add(stem);
  const club = clubOf(name); // kulübün öteki adları (rehber başlığı "Kızılyıldız" yazar, kaynak "Crvena zvezda")
  if (club) for (const k of club.keys) set.add(k);
  out = [...set].filter((p) => p.length >= 3);
  phraseCache.set(core, out);
  return out;
}

// Kaynakları birleştirirken takım eşitliği için: kesin adlar (tam ad, sadeleşmiş ad, bilinen ek yazımlar) ve ayırt edici sözcükler.
// teamPhrases'ten daha tutucudur (tek bir sözcük paylaşmak yetmez: Real Madrid ≠ Atletico Madrid).
export function teamKeys(name) {
  const core = norm(name);
  const strong = new Set([core]);
  for (const a of ALIAS[core] || []) strong.add(a);
  for (const a of NATION_ALIAS.get(core) || []) strong.add(a);
  const words = core.split(' ').filter((w) => w && !GENERIC.has(w));
  if (words.length) strong.add(words.join(' '));
  while (words.length > 1 && /^(kulubu|klubu|kulup)$/.test(words[words.length - 1])) words.pop(); // "Muş Spor Kulübü" → "muş spor"
  if (words.length > 1 && words[words.length - 1] === 'sport') words[words.length - 1] = 'spor'; // yabancı kaynak: "Muş Sport Klübü"
  if (words.length > 1 && words[words.length - 1] === 'spor') strong.add(words.join('')); // "Muş Spor" ↔ "Muşspor", "Serik Spor" ↔ "Serikspor": ayrı ya da bitişik yazım aynı takım
  const stem = teamStem(name);
  if (stem) strong.add(stem);
  const club = clubOf(name);
  if (club) strong.add('#' + club.id); // aynı kulübün başka dildeki/başka yazımdaki adı da bu anahtarı taşır
  return {
    strong: new Set([...strong].filter((p) => p.length >= 3)),
    words: new Set(words.filter((w) => w.length >= 7 && !AMBIG.has(w))),
    single: words.length === 1 && words[0].length >= 7 ? words[0] : '',
  };
}

export const hasAny = (paddedText, phrases) => phrases.some((p) => paddedText.includes(' ' + p + ' '));

// Gevşek takım eşitliği (yalnız "aynı saatte, öteki takım zaten eşleşiyor" durumunda kullanılır): ortak kök, ya da bir adın sözcüğü ötekinin başı (≥4 harf;
// "Menemen FK" ↔ "Menemenspor", "Amed SFK" ↔ "Amedspor"). Bir takım aynı anda iki maç oynayamayacağı için bu bağlamda zayıf ad benzerliği yeter; takıma özel eşleme gerekmez.
export function looseTeam(a, b) {
  const sa = teamStem(a);
  const sb = teamStem(b);
  if (sa && sa === sb) return true;
  const ta = norm(a).split(' ').filter((w) => w.length >= 4 && !GENERIC.has(w) && !SPONSOR.has(w));
  const tb = norm(b).split(' ').filter((w) => w.length >= 4 && !GENERIC.has(w) && !SPONSOR.has(w));
  return ta.some((x) => tb.some((y) => x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x)))));
}

// Program başlığı (+ açıklaması) iki takımı da içeriyorsa ve yayın başlangıcı maça yakınsa o program bu maçındır.
// hits: [{ id, p: { s, e, t, d } }] (TV rehberi). findPrograms: eşleşenlerin hepsi (maça en yakın başlangıçtan uzağa);
// findProgram: yalnız en yakını ({ id, p }) ya da null.
export function findPrograms(match, hits, { before = 90 * 60000, after = 20 * 60000 } = {}) {
  if (!match || !hits || !hits.length) return [];
  const hp = teamPhrases(match.home.name);
  const ap = teamPhrases(match.away.name);
  const found = [];
  for (const h of hits) {
    const p = h.p;
    if (!p || !(p.s >= match.t - before && p.s <= match.t + after && p.e > match.t)) continue;
    const text = ' ' + norm(p.t) + (p.d ? ' ' + norm(p.d) : '') + ' ';
    if (!hasAny(text, hp) || !hasAny(text, ap)) continue;
    found.push({ h, d: Math.abs(p.s - match.t) });
  }
  return found.sort((a, b) => a.d - b.d).map((x) => x.h);
}

export function findProgram(match, hits, opts) {
  return findPrograms(match, hits, opts)[0] || null;
}

// Başlangıca göre sıralı program listesinden [from, to] aralığındakileri verir (ikili arama; binlerce maç × program taramasını önler).
export function slicePrograms(sorted, from, to) {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid].p.s < from) lo = mid + 1;
    else hi = mid;
  }
  const out = [];
  for (let i = lo; i < sorted.length && sorted[i].p.s <= to; i++) out.push(sorted[i]);
  return out;
}

// ---- ESPN verisi ----

const ymd = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
};

export function scoreboardUrl(slug, fromMs, toMs, base = ESPN_BASE) {
  return `${base}${slug}/scoreboard?dates=${ymd(fromMs)}-${ymd(toMs)}&limit=300`;
}

// ESPN günleri ABD doğu saatiyledir (UTC-5/-4): [fromMs, toMs) aralığına düşen ESPN günleri "YYYYAAGG"
export function espnDays(fromMs, toMs) {
  const out = [];
  const last = ymd(toMs - 1 - 4 * 3600e3);
  for (let t = fromMs - 5 * 3600e3; out.length < 40; t += DAY) {
    out.push(ymd(t));
    if (ymd(t) >= last) break;
  }
  return out;
}

// ESPN'in resmî olmayan API'si parametreleri zaman zaman değiştiriyor (Aralık 2026: tarih aralığı "YYYYAAGG-YYYYAAGG" HTTP 400 veriyor; ay ve gün çalışıyor).
// Sırayla denenir: 0) ay (hafta iki aya düşerse iki istek, birlikte), 1) aralık + limit, 2) yalnız aralık, 3) parametresiz (yalnız güncel gün).
// Her basamak birlikte istenecek adreslerin listesidir. Çalışan basamak sonraki liglerde baştan kullanılır.
export function scoreboardLadder(slug, fromMs, toMs, base = ESPN_BASE) {
  const months = [...new Set(espnDays(fromMs, toMs).map((d) => d.slice(0, 6)))];
  return [
    months.map((m) => `${base}${slug}/scoreboard?dates=${m}&limit=300`),
    [scoreboardUrl(slug, fromMs, toMs, base)],
    [`${base}${slug}/scoreboard?dates=${ymd(fromMs)}-${ymd(toMs)}`],
    [`${base}${slug}/scoreboard`],
  ];
}
// Birkaç yanıtın maçlarını tek yanıtta toplar
export const joinBoards = (list) => (list.length === 1 ? list[0] : { ...list[0], events: list.flatMap((j) => (j && Array.isArray(j.events) ? j.events : [])) });

// Lig kimliği → ESPN lig numarası (olayların uid alanında "l:<numara>"): bütün liglerin tek istekte geldiği adreste lig buradan tanınır
export const ESPN_NO = { 'tur.1': 3946, 'uefa.champions': 775, 'uefa.europa': 776, 'uefa.europa.conf': 20296, 'eng.1': 700, 'esp.1': 740, 'ita.1': 730, 'ger.1': 720, 'fra.1': 710, 'uefa.nations': 2395, 'fifa.friendly': 3922, 'uefa.euroq': 3947 };
const ALL_DAYS = 3; // bu kadar güne kadar "bütün ligler" adresi kullanılır: 12 lig × ayrı istek yerine gün başına tek istek
// Kısa aralık (bugün, bugün+yarın): gün başına tek istekle bütün liglerin maçları. Uygun değilse ya da yanıt beklenmedikse null.
async function loadAllBoards({ net, leagues, from, to, bases, timeoutMs }) {
  const days = espnDays(from, to);
  if (days.length > ALL_DAYS || leagues.length <= days.length || leagues.some((l) => !ESPN_NO[l.id])) return null;
  const lgOf = new Map(leagues.map((l) => [String(ESPN_NO[l.id]), l.id]));
  for (const base of bases) {
    try {
      const boards = await Promise.all(days.map((d) => withTimeout(net.json(`${base}all/scoreboard?dates=${d}&limit=500`, { fast: true, proje: 'espn-skor' }), timeoutMs)));
      const by = new Map();
      for (const b of boards) {
        if (!b || !Array.isArray(b.events)) return null;
        for (const ev of b.events) {
          const no = /~l:(\d+)/.exec(String((ev && ev.uid) || ''));
          if (!no) return null;
          const lg = lgOf.get(no[1]);
          if (!lg) continue;
          if (!by.has(lg)) by.set(lg, []);
          by.get(lg).push(ev);
        }
      }
      return [...by].flatMap(([lg, events]) => parseScoreboard({ events }, lg)).filter((m) => m.t >= from && m.t < to);
    } catch {
      /* sıradaki sunucu; ikisi de olmazsa lig lig denenir */
    }
  }
  return null;
}

// Canlı maçların taze durumu. ESPN'in tarih aralıklı yanıtı ~8 dakika önbellekte kalıyor (canlı dakika ve skor eski görünüyordu: maç devre arasındayken
// 37' yazıyordu); tek günlük adres saniyeler içinde tazelenir. Canlı (ya da başlamış olması gereken) maçların ligi ve günü için günlük adres alınır,
// o maçlar yenisiyle değiştirilir. Alınamayan lig olduğu gibi kalır.
export async function patchLive({ net, matches, now = Date.now(), base = ESPN_BASES, timeoutMs = 9000 }) {
  const due = (m) => leagueOf(m.lg) && !m.off && (m.state === 'in' || (m.state === 'pre' && m.t <= now + 10 * 60e3 && m.t > now - 3 * 3600e3));
  const want = new Map();
  for (const m of matches || []) if (due(m)) want.set(`${m.lg}|${ymd(m.t)}`, [m.lg, ymd(m.t)]);
  if (!want.size) return matches;
  const fresh = new Map();
  const bases = Array.isArray(base) ? base : [base];
  await Promise.all([...want.values()].map(async ([lg, day]) => {
    for (const b of bases) {
      try {
        const json = await withTimeout(net.json(`${b}${lg}/scoreboard?dates=${day}`, { fast: true, proje: 'espn-canli' }), timeoutMs);
        for (const m of parseScoreboard(json, lg)) fresh.set(m.id, m);
        return;
      } catch {
        /* sıradaki sunucu */
      }
    }
  }));
  return fresh.size ? matches.map((m) => fresh.get(m.id) || m) : matches;
}

// ESPN durum nesnesi → { state: 'pre'|'in'|'post', text } (text: ekrandaki kısa yazı; 'pre'de boş = saat gösterilir)
export function statusOf(st) {
  const type = (st && st.type) || {};
  const name = String(type.name || '').toUpperCase();
  const state = type.state === 'in' || type.state === 'post' ? type.state : 'pre';
  if (/POSTPONED/.test(name)) return { state: 'pre', text: 'Ertelendi', off: true };
  if (/CANCEL/.test(name)) return { state: 'post', text: 'İptal', off: true };
  if (/SUSPEND|ABANDON/.test(name)) return { state: 'post', text: 'Yarıda kaldı', off: true };
  if (/DELAY/.test(name)) return { state: 'pre', text: 'Gecikmeli', off: false };
  if (state === 'in') {
    if (/HALFTIME/.test(name)) return { state, text: 'Devre arası' };
    if (/SHOOTOUT/.test(name)) return { state, text: 'Penaltılar' };
    const clock = String((st && st.displayClock) || '').trim();
    return { state, text: clock && clock !== "0'" ? clock : 'Canlı' };
  }
  if (state === 'post') {
    if (/PEN/.test(name)) return { state, text: 'MS (pen.)' };
    if (/AET|EXTRA/.test(name)) return { state, text: 'MS (uzatma)' };
    return { state, text: 'MS' };
  }
  return { state, text: '' };
}

// Tur/aşama bilgisini (ESPN notu, LiveScore aşaması) Türkçeleştirir: "Group Stage - Matchday 3" → "Grup aşaması · 3. hafta".
// Tanınmayan parçalar olduğu gibi kalır; boşsa ''.
const ROUND_RULES = [
  [/quarter[- ]?finals?/i, 'Çeyrek final'],
  [/semi[- ]?finals?/i, 'Yarı final'],
  [/round of (\d+)/i, 'Son $1'],
  [/group stage/i, 'Grup aşaması'],
  [/league phase/i, 'Lig aşaması'],
  [/play-?offs?/i, 'Play-off'],
  [/(third|3rd)[- ]place/i, '3.lük maçı'],
  [/^group ([a-z0-9]+)$/i, 'Grup $1'],
  [/matchday\s*(\d+)/i, '$1. hafta'],
  [/^(?:round|week|md)\s*(\d+)$/i, '$1. hafta'],
  [/^leg (\d)$/i, '$1. maç'],
  [/^final$/i, 'Final'],
];
export function trRound(text) {
  const s = String(text == null ? '' : text).trim();
  if (!s) return '';
  const parts = [];
  for (const seg of s.split(/\s+[-–]\s+|\s*[,;|]\s*/)) {
    const t = seg.trim();
    if (!t) continue;
    const rule = ROUND_RULES.find(([re]) => re.test(t));
    const out = rule ? t.replace(rule[0], rule[1]) : t;
    if (!parts.includes(out)) parts.push(out);
  }
  return parts.join(' · ').slice(0, 48);
}

const intOrNull = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
};

function side(c, played) {
  const team = (c && c.team) || {};
  const raw = team.displayName || team.shortDisplayName || team.name || team.location || '?';
  return {
    name: String(raw),
    label: teamLabel(raw),
    abbr: String(team.abbreviation || '').slice(0, 4),
    logo: typeof team.logo === 'string' && /^https?:\/\//i.test(team.logo) ? team.logo : '',
    color: /^[0-9a-f]{6}$/i.test(String(team.color || '')) ? '#' + team.color : '', // maç kartının takım rengi
    score: played ? intOrNull(c && c.score) : null,
    pen: c && c.shootoutScore != null ? intOrNull(c.shootoutScore) : null,
  };
}

const REGIONS = { us: 'ABD', gb: 'İngiltere', uk: 'İngiltere', ca: 'Kanada', au: 'Avustralya', es: 'İspanya', de: 'Almanya', fr: 'Fransa', it: 'İtalya', tr: 'Türkiye', br: 'Brezilya', mx: 'Meksika', pt: 'Portekiz', nl: 'Hollanda', ar: 'Arjantin', in: 'Hindistan' };

// ESPN yanıtındaki yayıncılar (çoğunlukla ABD/İngiltere/Avrupa kanalları): [{ name, region }]; yoksa boş dizi.
// broadcasts: [{ names: [...] }] ya da [{ media: { shortName } }]; geoBroadcasts: [{ media: { shortName }, region }]
export function parseBroadcasts(obj) {
  const out = [];
  const seen = new Set();
  const add = (name, region) => {
    const n = String(name || '').trim();
    if (!n || n.length > 40) return;
    const r = REGIONS[String(region || '').toLowerCase()] || (region ? String(region).toUpperCase().slice(0, 12) : '');
    const key = n.toLowerCase() + '|' + r;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name: n, region: r });
  };
  for (const b of obj && Array.isArray(obj.broadcasts) ? obj.broadcasts : []) {
    if (typeof b === 'string') add(b, '');
    else if (b && Array.isArray(b.names)) for (const n of b.names) add(n, b.region || '');
    else if (b) add((b.media && (b.media.shortName || b.media.name)) || b.shortName || b.name, b.region || '');
  }
  for (const g of obj && Array.isArray(obj.geoBroadcasts) ? obj.geoBroadcasts : []) {
    if (g) add((g.media && (g.media.shortName || g.media.name)) || g.shortName, g.region || '');
  }
  return out.slice(0, 8);
}

// ESPN scoreboard yanıtı → maç listesi (bozuk kayıtlar atlanır, hata atmaz).
export function parseScoreboard(json, leagueId) {
  const out = [];
  const events = json && Array.isArray(json.events) ? json.events : [];
  const lgObj = json && Array.isArray(json.leagues) ? json.leagues[0] : null;
  const lgLogo = ((lgObj && Array.isArray(lgObj.logos) && lgObj.logos.map((l) => l && l.href).find((h) => /^https?:\/\//i.test(h || ''))) || ''); // lig logosu (maç kartı ve bölüm başlığı)
  for (const ev of events) {
    try {
      const comp = ev && Array.isArray(ev.competitions) ? ev.competitions[0] : null;
      if (!comp) continue;
      const cs = Array.isArray(comp.competitors) ? comp.competitors : [];
      const home = cs.find((c) => c && c.homeAway === 'home') || cs[0];
      const away = cs.find((c) => c && c.homeAway === 'away') || cs[1];
      if (!home || !away || home === away) continue;
      const t = Date.parse(ev.date || comp.date || comp.startDate || '');
      if (!Number.isFinite(t)) continue;
      const status = statusOf(comp.status || ev.status);
      const played = status.state !== 'pre';
      out.push({
        id: `${leagueId}:${ev.id || t}`,
        lg: leagueId,
        lgLogo,
        t,
        state: status.state,
        text: status.text,
        off: !!status.off,
        home: side(home, played),
        away: side(away, played),
        venue: String((comp.venue && comp.venue.fullName) || '').slice(0, 80),
        intl: parseBroadcasts(comp),
        round: trRound([...(Array.isArray(comp.notes) ? comp.notes : []), ...(Array.isArray(ev.notes) ? ev.notes : [])].map((n) => (typeof n === 'string' ? n : n && (n.headline || n.text))).find((x) => x && String(x).trim())),
      });
    } catch {
      /* bozuk kayıt atlanır */
    }
  }
  return out;
}

const startOfDay = (ms) => new Date(ms).setHours(0, 0, 0, 0);

export function withTimeout(p, ms) {
  let timer;
  return Promise.race([p, new Promise((_, rej) => (timer = setTimeout(() => rej(new Error('Sunucu zamanında yanıt vermedi')), ms)))]).finally(() => clearTimeout(timer));
}

// Dün'den (back) bugünden itibaren ahead gün sonrasına kadar tüm liglerin maçları. Bir lig alınamazsa diğerleri yine gelir.
// Döner: { matches, okCount, failed: [lig kimlikleri], errors: { lig: ilk hata iletisi }, level }; hiçbir lig alınamazsa hata atar
// (hata.detail: "tur.1: HTTP 403" gibi ilk nedenler, ekranda gösterilir).
// vazgec: hiçbir lig alınamadan art arda bu kadar lig başarısız olursa sunucuya ulaşılamıyor sayılır, kalan ligler denenmez (engelli/yavaş ağda dakikalarca beklenmez).
// onPart(maçlar): her lig alındıkça o ana kadarki (süzülmüş, sıralı) liste verilir; ekran ligler bitmeden ilk satırları gösterebilir.
// Çalışan adres basamağı sunucu başına hatırlanır: ilk basamak o ağda hata veriyorsa (ör. HTTP 400) her yüklemede aynı boşa giden istekler tekrarlanmaz
export const espnHatirasi = {}; // uygulama boyunca ortak; loadMatches'e hatira olarak verilir (verilmezse her çağrı baştan başlar)
export async function loadMatches({ net, now = Date.now(), back = 1, ahead = 7, leagues = LEAGUES, base = ESPN_BASES, timeoutMs = 12000, parallel = 4, budgetMs = 60000, onPart = null, vazgec = 3, hatira = {} } = {}) {
  const bases = Array.isArray(base) ? base : [base];
  const today = startOfDay(now);
  const from = today - back * DAY;
  const to = today + (ahead + 1) * DAY;
  const matches = [];
  const failed = [];
  const errors = {};
  let okCount = 0;
  const anahtar = [].concat(base).join('|');
  let level = hatira[anahtar] || 0; // çalışan en yalın basamak (sonraki ligler buradan başlar)
  const votes = hatira[anahtar + '#oy'] || (hatira[anahtar + '#oy'] = [0, 0, 0, 0]); // oylar da çağrılar arasında kalır: tek ligli çağrılar (lig sayfası) da basamağı öğrenir
  let ardisik = 0; // hiç başarı yokken art arda alınamayan lig sayısı
  // Bağlantı kurulamadı ya da süre doldu: aynı sunucudaki daha yalın adresler de aynı sonucu verir, basamaklara inilmez
  const ulasilamaz = (e) => !!e && (e.status === 0 || /zamanında yanıt/i.test(String(e.message || '')));
  // Sunucu bu ağa kapalı (ulaşılamadı, süre doldu ya da erişim engeli 401/403/451): bir lige özgü değil, sunucuya özgüdür; sıradaki sunucu denenir
  const sunucuSorunu = (e) => ulasilamaz(e) || (!!e && (e.status === 401 || e.status === 403 || e.status === 451));
  let sunucu = 0; // çalışan sunucu (sonraki ligler buradan başlar)
  const deadline = Date.now() + budgetMs;
  const queue = [...leagues];
  // Gençlik maçları ayıklanır, tekrarlar tekilleşir, saat sırasına dizilir
  const topla = () => {
    const seen = new Set();
    const uniq = matches.filter((m) => !isYouthMatch(m) && !seen.has(m.id) && seen.add(m.id));
    uniq.sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
    return uniq;
  };
  async function worker() {
    for (let lg = queue.shift(); lg; lg = queue.shift()) {
      if (Date.now() > deadline) {
        failed.push(lg.id);
        errors[lg.id] = errors[lg.id] || 'Süre doldu';
        continue;
      }
      if (!okCount && ardisik >= vazgec) {
        failed.push(lg.id);
        errors[lg.id] = errors[lg.id] || 'Sunucuya ulaşılamadı (atlandı)';
        continue;
      }
      let json = null;
      for (let h = sunucu; h < bases.length && json === null; h++) {
        const steps = scoreboardLadder(lg.id, from, to, bases[h]);
        let engel = false; // bu sunucu bu ağda kapalı mı
        for (let k = Math.min(level, steps.length - 1); k < steps.length && json === null; k++) {
          try {
            const parts = await Promise.all(steps[k].map((u) => withTimeout(net.json(u, { fast: true, proje: 'espn-skor' }), timeoutMs)));
            if (parts.some((j) => j === null || typeof j !== 'object')) throw new Error('Boş yanıt');
            json = joinBoards(parts);
            if (k > level && ++votes[k] >= 2) hatira[anahtar] = level = k; // iki ayrı ligde aynı basamağa düşülürse sonrakiler (ve sonraki yüklemeler) oradan başlar (tek seferlik ağ hatası yalınlaştırmaz)
            if (h > sunucu) sunucu = h; // ilk sunucu kapalı, ikincisi açık: sonraki ligler doğrudan ikinciden başlar
          } catch (e) {
            json = null;
            if (!errors[lg.id]) errors[lg.id] = String((e && e.message) || e || 'hata').slice(0, 140);
            if (sunucuSorunu(e)) {
              engel = true;
              break; // aynı sunucudaki daha yalın adresler de aynı sonucu verir
            }
          }
        }
        if (json === null && !engel) break; // lige özgü hata (ör. 404): diğer sunucu da aynısını verir
      }
      if (json === null) {
        failed.push(lg.id);
        ardisik++;
        continue;
      }
      ardisik = 0;
      delete errors[lg.id];
      okCount++;
      for (const m of parseScoreboard(json, lg.id)) if (m.t >= from && m.t < to) matches.push(m);
      if (onPart) {
        try {
          onPart(topla());
        } catch (e) {
          /* ekrandaki hata veri yüklemeyi bozmaz */
        }
      }
    }
  }
  const all = await loadAllBoards({ net, leagues, from, to, bases, timeoutMs });
  if (all) {
    matches.push(...all);
    const list = topla();
    if (onPart) {
      try {
        onPart(list);
      } catch {
        /* ekrandaki hata veri yüklemeyi bozmaz */
      }
    }
    return { matches: list, okCount: leagues.length, failed, errors, level, sunucu: sunucu + 1 };
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(parallel, leagues.length)) }, worker));
  if (!okCount) {
    const err = new Error('Maç bilgisi alınamadı. İnternet bağlantınızı denetleyin.');
    err.detail = Object.entries(errors).slice(0, 3).map(([id, m]) => `${id}: ${m}`).join(' · ');
    throw err;
  }
  return { matches: topla(), okCount, failed, errors, level, sunucu: sunucu + 1 };
}

// ---- gün ve lig süzgeci ----

const DAYS_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const MONTHS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
// İngilizce'de sözlükten değil buradan seçilir ('Ara' Türkçe'de hem Aralık hem Ara/Search olduğundan)
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Yerel takvim gününün sayısal anahtarı (gece yarısı, ms)
export const dayStart = startOfDay;

export function dayLabel(dayMs, now = Date.now()) {
  const diff = Math.round((dayMs - startOfDay(now)) / DAY);
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Yarın';
  if (diff === -1) return 'Dün';
  const d = new Date(dayMs);
  return lang() === 'en' ? `${DAYS_EN[d.getDay()]} ${d.getDate()} ${MONTHS_EN[d.getMonth()]}` : `${DAYS_TR[d.getDay()]} ${d.getDate()} ${MONTHS_TR[d.getMonth()]}`;
}

// "27 Kas" / "27 Nov": hafta başlığı vb. için kısa tarih
export function dayMonth(dayMs) {
  const d = new Date(dayMs);
  return `${d.getDate()} ${lang() === 'en' ? MONTHS_EN[d.getMonth()] : MONTHS_TR[d.getMonth()]}`;
}

// Gün şeridi: dünden başlayıp ahead gün sonrasına kadar gün başlangıçları
export function dayStrip(now = Date.now(), back = 1, ahead = 7) {
  const today = startOfDay(now);
  const out = [];
  for (let i = -back; i <= ahead; i++) out.push(new Date(today).setDate(new Date(today).getDate() + i));
  return out;
}

export const matchesOnDay = (matches, dayMs) => matches.filter((m) => startOfDay(m.t) === dayMs);

// Yalnız yayın takviminden gelen (skor veren kaynakta karşılığı olmayan) maç, başlamasının üzerinden uzun süre geçtiyse: skor bilinmiyor.
// Saatiyle "oynanmamış" gibi göstermek yanıltır; ekran "Skor yok" der.
export const NO_SCORE_AFTER_MS = 150 * 60000;
export const noScore = (m, now = Date.now()) => !!m && m.src === 'se' && m.state === 'pre' && !m.off && m.home.score == null && now - m.t > NO_SCORE_AFTER_MS;

// İkinci kaynaktan (LiveScore) gelen, ESPN tablosunda olmayan yarışmaların grupları. Sıra ekrandaki sıradır.
// "oth" yalnız kendi düğmesinden görünür ("Tümü" listesini binlerce alt lig maçıyla doldurmaz).
export const GROUPS = [
  { id: 'tr', name: 'Türkiye · diğer' },
  { id: 'int', name: 'Uluslararası' },
  { id: 'eu', name: 'Avrupa ligleri' },
  { id: 'caf', name: 'Afrika · CAF' },
  { id: 'afc', name: 'Asya · AFC' },
  { id: 'concacaf', name: 'K. Amerika · CONCACAF' },
  { id: 'conmebol', name: 'G. Amerika · CONMEBOL' },
  { id: 'ofc', name: 'Okyanusya · OFC' },
  { id: 'oth', name: 'Diğer ülkeler' },
];
// UEFA dışı kıta yarışmaları (CAF/AFC Şampiyonlar Ligi, Libertadores, Altın Kupa…) UEFA'dan ayrı kategoridir: yarışma/ülke adından konfederasyon kimliği ('' = değil).
// UEFA/Avrupa geçen ad hiçbir zaman bunlardan sayılmaz. Yalnız KULÜP kupaları ayrılır (Şampiyonlar Ligi, Konfederasyon Kupası, AFC Cup, Libertadores…);
// milli takım turnuvaları (Afrika Uluslar Kupası, Asya Kupası, Nations League) “Uluslararası”da kalır.
const KULUP = /(^| )(champions|confederation|konfederasyon|libertadores|sudamericana|sampiyonlar|afc cup|club|kulupler|cup winners)( |$)/;
const KONF = [
  ['caf', /(^| )(caf|afrika|africa|african)( |$)/],
  ['afc', /(^| )(afc|asya|asia|asian)( |$)/],
  ['concacaf', /(^| )(concacaf|kuzey amerika|north america|central america|orta amerika)( |$)/],
  ['conmebol', /(^| )(conmebol|guney amerika|south america|libertadores|sudamericana)( |$)/],
  ['ofc', /(^| )(ofc|okyanusya|oceania)( |$)/],
];
export function konfOf(text) {
  const t = norm(text);
  if (!t || /(^| )(uefa|avrupa|europe|european)( |$)/.test(t) || !KULUP.test(t)) return '';
  for (const [id, re] of KONF) if (re.test(t)) return id;
  return '';
}
const groupIndex = (id) => {
  const i = GROUPS.findIndex((g) => g.id === id);
  return i < 0 ? GROUPS.length - 1 : i;
};

// Liglere göre bölümler: önce LEAGUES sırasıyla ESPN ligleri, sonra ikinci kaynağın yarışmaları (grup, sıra, ad).
// leagueId: '' (tümü: LiveScore'un "oth" grubu hariç), bir lig/yarışma kimliği ya da 'g:<grup>' (grubun tümü).
export function sections(matches, leagueId = '') {
  const out = [];
  const byGroup = leagueId.startsWith('g:') ? leagueId.slice(2) : '';
  for (const lg of LEAGUES) {
    if (leagueId && lg.id !== leagueId) continue;
    const list = matches.filter((m) => m.lg === lg.id).sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
    if (list.length) out.push({ lg, matches: list });
  }
  const extra = new Map();
  for (const m of matches) {
    if (leagueOf(m.lg)) continue;
    const g = m.grp || 'oth';
    if (leagueId) {
      if (byGroup ? g !== byGroup : m.lg !== leagueId) continue;
    } else if (g === 'oth' && m.src === 'ls') continue; // LiveScore'un dünya geneli yığını “Tümü”ne girmez; yayın akışındaki maçlar girer
    let sec = extra.get(m.lg);
    if (!sec) extra.set(m.lg, (sec = { lg: { id: m.lg, name: m.lgName || 'Diğer', grp: g, ord: Number(m.ord) || 0 }, matches: [] }));
    sec.matches.push(m);
  }
  const rest = [...extra.values()];
  for (const s of rest) s.matches.sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
  rest.sort((a, b) => groupIndex(a.lg.grp) - groupIndex(b.lg.grp) || a.lg.ord - b.lg.ord || a.lg.name.localeCompare(b.lg.name, 'tr'));
  return out.concat(rest);
}

// Seçili günün lig düğmeleri: { all: "Tümü" sayısı, chips: [{ id, name, count }] } (ESPN ligleri, sonra ikinci kaynağın grupları).
export function chipsFor(dayMatches) {
  const counts = new Map();
  const groups = new Map();
  let all = 0;
  for (const m of dayMatches) {
    if (leagueOf(m.lg)) {
      counts.set(m.lg, (counts.get(m.lg) || 0) + 1);
      all++;
      continue;
    }
    const g = m.grp || 'oth';
    groups.set(g, (groups.get(g) || 0) + 1);
    if (!(g === 'oth' && m.src === 'ls')) all++;
  }
  const chips = LEAGUES.filter((l) => counts.has(l.id)).map((l) => ({ id: l.id, name: l.name, count: counts.get(l.id) }));
  for (const g of GROUPS) if (groups.has(g.id)) chips.push({ id: 'g:' + g.id, name: g.name, count: groups.get(g.id) });
  return { all, chips };
}

// Çok uzun listeleri keser (alt lig yığınları düşük güçlü TV kutularını yormasın): en çok max maç; kesilen sayısı hidden.
export function capSections(secs, max = 500) {
  let left = max;
  let hidden = 0;
  const out = [];
  for (const s of secs) {
    if (left <= 0) {
      hidden += s.matches.length;
      continue;
    }
    if (s.matches.length <= left) {
      out.push(s);
      left -= s.matches.length;
    } else {
      out.push({ lg: s.lg, matches: s.matches.slice(0, left) });
      hidden += s.matches.length - left;
      left = 0;
    }
  }
  return { secs: out, hidden };
}

export const hasLive = (matches) => matches.some((m) => m.state === 'in');
