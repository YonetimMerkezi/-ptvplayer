// Maç listesinin kapsamı: Türkiye'nin bütün resmî maçları, Avrupa kulüp turnuvaları, büyük 5 lig ve kupaları, birkaç önemli ülkenin birinci ligi
// ve büyük milli turnuvalar. Kaynakların (ESPN, LiveScore, Mackolik, API-Football, yayın akışı) getirdiği alt ligler, küçük ülke ligleri ve
// diğer kıtaların kulüp maçları listeye girmez. Takip edilen takımın maçı her zaman girer (sports-ui.js).
// Saf mantık; maç nesnesi: { lg, lgName, grp, src, home: { name }, away: { name } }.
import { norm, leagueOf } from './sports.js';

const KONF = new Set(['caf', 'afc', 'concacaf', 'conmebol', 'ofc']);

// Ülke ligleri: [ülke adları (Türkçe/İngilizce, sadeleşmiş), yarışma adı (ülke adı çıkarılmış, sadeleşmiş, tam eşleşme)]
const COUNTRY = [
  [['ingiltere', 'england'], /^(premier league|premier lig|fa cup|fa kupasi|federasyon kupasi|efl cup|carabao cup|league cup|lig kupasi|efl lig kupasi)$/],
  [['ispanya', 'spain'], /^(la ?liga|laliga ea sports|primera division|copa del rey|kral kupasi|kral kupasi copa del rey)$/],
  [['italya', 'italy'], /^(serie a|coppa italia|italya kupasi)$/],
  [['almanya', 'germany'], /^(bundesliga|dfb pokal|dfb kupasi|almanya kupasi)$/],
  [['fransa', 'france'], /^(ligue 1|ligue 1 mcdonald s)$/],
  [['hollanda', 'netherlands'], /^eredivisie$/],
  [['portekiz', 'portugal'], /^(primeira liga|liga portugal|liga portugal betclic|liga betclic)$/],
  [['belcika', 'belgium'], /^(pro league|jupiler pro league|first division a|1 lig|birinci lig)$/],
  [['iskocya', 'scotland'], /^(premiership|premier league|premier lig)$/],
  [['suudi arabistan', 'saudi arabia', 'suudi'], /^(pro league|saudi pro league|roshn saudi league|pro lig|super lig)$/],
];
const COUNTRY_NAMES = COUNTRY.flatMap(([names]) => names).sort((a, b) => b.length - a.length);

// Uluslararası: UEFA kulüp turnuvaları ve büyük milli turnuvalar (elemeleri dahil)
const INTL = /(champions league|sampiyonlar ligi|europa league|avrupa ligi|conference league|konferans ligi|uefa super (cup|kupa)|nations league|uluslar ligi|world cup|dunya kupasi|euro 20\d\d|european championship|avrupa sampiyonasi|euro qualif|euro elemeleri|copa america)/;
const INTL_ANY_KONF = /(world cup|dunya kupasi|copa america)/; // diğer kıtaların Dünya Kupası elemeleri ve Copa América da girer; kulüp turnuvaları girmez
const FRIENDLY = /(friendl|hazirlik)/;
const TR_LOWER = /(amator|bolgesel|(^| )bal( |$))/;
const TURKEY = new Set(['turkiye', 'turkey']);

const turkeyPlays = (m) => [m.home, m.away].some((s) => s && TURKEY.has(norm(s.name)));

// Yarışma adının başındaki ülke adını ayırır: { country, rest }
function splitCountry(text) {
  for (const c of COUNTRY_NAMES) if (text === c || text.startsWith(c + ' ')) return { country: c, rest: text.slice(c.length).trim() };
  return { country: '', rest: text };
}

export function isImportant(m) {
  if (!m) return false;
  if (leagueOf(m.lg)) return m.lg !== 'fifa.friendly' || turkeyPlays(m);
  const g = m.grp || 'oth';
  const name = String(m.lgName || '');
  const text = norm(name);
  if (g === 'tr') return !TR_LOWER.test(text);
  if (FRIENDLY.test(text)) return turkeyPlays(m) || m.src === 'se'; // Türkiye'de yayınlanan hazırlık maçı (çoğu Türk takımı) girer
  if (INTL.test(text)) return !KONF.has(g) || INTL_ANY_KONF.test(text);
  // Ülke ligi: "Ülke · Yarışma" (LiveScore, API-Football) ya da yayın akışındaki "İspanya Kral Kupası" / "Premier Lig"
  const parts = name.split(' · ');
  const head = parts.length > 1 ? norm(parts[0]) : '';
  const comp = parts.length > 1 ? norm(parts.slice(1).join(' ')) : text;
  if (head) {
    const entry = COUNTRY.find(([names]) => names.includes(head));
    return !!entry && entry[1].test(comp);
  }
  if (g === 'oth') return false; // yayın akışı: başka bir ülkenin ligi
  const { country, rest } = splitCountry(comp);
  return COUNTRY.some(([names, re]) => (!country || names.includes(country)) && re.test(rest));
}

// Maçın ESPN lig karşılığı (lig logosu için: diğer kaynakların maçı da ESPN'den gelen lig logosunu kullanır). Bilinmiyorsa ''.
const ESPN_OF = [
  ['tur.1', /(^| )(super lig|trendyol super lig)$/, ['turkiye', 'turkey', '']],
  ['eng.1', /^premier (league|lig)$/, ['ingiltere', 'england', '']],
  ['esp.1', /^(la ?liga|laliga ea sports|primera division)$/, ['ispanya', 'spain']],
  ['ita.1', /^serie a$/, ['italya', 'italy']],
  ['ger.1', /^bundesliga$/, ['almanya', 'germany']],
  ['fra.1', /^(ligue 1|ligue 1 mcdonald s)$/, ['fransa', 'france']],
];
const ESPN_INTL = [
  ['uefa.champions', /(uefa )?(champions league|sampiyonlar ligi)/],
  ['uefa.europa.conf', /(conference league|konferans ligi)/],
  ['uefa.europa', /(europa league|avrupa ligi)/],
  ['uefa.nations', /(nations league|uluslar ligi)/],
];
export function espnLeagueOf(m) {
  if (!m) return '';
  if (leagueOf(m.lg)) return m.lg;
  const name = String(m.lgName || '');
  const text = norm(name);
  if (!KONF.has(m.grp || '')) for (const [id, re] of ESPN_INTL) if (re.test(text)) return id;
  const parts = name.split(' · ');
  const head = parts.length > 1 ? norm(parts[0]) : '';
  const comp = parts.length > 1 ? norm(parts[1]) : splitCountry(text).rest;
  const country = head || splitCountry(text).country;
  for (const [id, re, cs] of ESPN_OF) if (cs.includes(country) && re.test(comp)) return id;
  return '';
}
