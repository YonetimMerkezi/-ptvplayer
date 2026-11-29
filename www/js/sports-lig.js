// Lig katalogu ve ikinci kaynak (LiveScore/Mackolik) eşlemesi: Lig sayfası (webOS) ve Spor ekranının lig görünümü (Android) ortak kullanır.
// ESPN ligleri sports.js'te; burada ESPN'de bulunmayan Türkiye alt ligleri ve "bu maç hangi lige ait" kuralları vardır.
import { LEAGUES, norm, teamKeys, konfOf } from './sports.js';

// Lig katalogu: ESPN ligleri + ESPN'de bulunmayan Türkiye alt ligleri. Alt liglerin haftası yalnız ikinci kaynaktan kurulur.
export const IKINCI_LIGLER = [
  { id: 'tff.1', name: 'Türkiye 1. Lig', ikinci: true },
  { id: 'tff.2', name: 'Türkiye 2. Lig', ikinci: true },
];
export const TUM_LIGLER = LEAGUES.slice(0, 1).concat(IKINCI_LIGLER, LEAGUES.slice(1)); // Süper Lig'in hemen ardından alt ligler
export const ligBul = (id) => TUM_LIGLER.find((l) => l.id === id) || null;
export const ikinciLigMi = (id) => IKINCI_LIGLER.some((l) => l.id === id);

// İkinci kaynağın maçı hangi lige ait? Yarışma adı ve grubundan (lg kimlikleri ESPN'inkilerle aynı değildir: "ls:turkey-super-lig").
const trAd = (re) => (m) => m.grp === 'tr' && re.test(norm(m.lgName || ''));
const adda = (re) => (m) => re.test(norm(m.lgName || ''));
// UEFA kupaları: CAF/AFC/CONCACAF… "Champions League"leri bu lige girmez (ayrı kategoridir)
const uefaKupa = (re) => (m) => { const n = norm(m.lgName || ''); return re.test(n) && !konfOf(n); };
const ESLER = {
  'tur.1': trAd(/(^| )super lig( |$)/),
  'tff.1': trAd(/(^| )(1 lig|1st lig|first lig)( |$)/),
  'tff.2': trAd(/(^| )2 lig( |$)/),
  'eng.1': adda(/(ingiltere|england) premier/),
  'esp.1': adda(/(ispanya|spain) (la ?liga|primera)/),
  'ita.1': adda(/(italya|italy) serie a/),
  'ger.1': adda(/(almanya|germany) bundesliga(?! 2)/),
  'fra.1': adda(/(fransa|france) ligue 1/),
  'uefa.champions': uefaKupa(/(champions league|sampiyonlar ligi)/),
  'uefa.europa': uefaKupa(/(^| )(europa league|avrupa ligi)/),
  'uefa.europa.conf': uefaKupa(/(conference league|konferans ligi)/),
};
export const ligEsler = (id) => ESLER[id] || (() => false);
// İkinci kaynakta tanınan (maç haftası günlerden kurulabilen) ligler: milli maç yarışmalarının eşleme kuralı yoktur, ESPN penceresiyle çalışır
export const ikinciKaynakVar = (id) => !!ESLER[id];
export const HAFTALI_LIGLER = TUM_LIGLER.filter((l) => ESLER[l.id]); // hafta numaralı lig görünümü olan ligler (sıra: katalog sırası)
// Maç bu lige ait mi: ESPN kimliği ya da ikinci kaynağın yarışma adı
export const ligMaci = (m, id) => !!m && (m.lg === id || ligEsler(id)(m));

// LiveScore günü servis içinde yalnız bu ülkelerin yarışmalarına süzülür (arayüz günlük ~600 maçı işlerken 5 sn donuyordu)
const TR_ULKE = 'u=turkey,turkiye';
const AVRUPA_ULKE = 'u=europe,uefa,international,world';
export const LIG_ULKE = { 'tur.1': TR_ULKE, 'tff.1': TR_ULKE, 'tff.2': TR_ULKE, 'eng.1': 'u=england', 'esp.1': 'u=spain', 'ita.1': 'u=italy', 'ger.1': 'u=germany', 'fra.1': 'u=france', 'uefa.champions': AVRUPA_ULKE, 'uefa.europa': AVRUPA_ULKE, 'uefa.europa.conf': AVRUPA_ULKE };

// TFF 2. Lig iki ayrı gruptur (Beyaz / Kırmızı): maçlar ve puan durumu grup grup gösterilir. Grup, ikinci kaynağın yarışma adından ("2. Lig: Beyaz Grup") okunur.
export const GRUPLAR = {
  'tff.2': [
    { id: 'beyaz', name: 'Beyaz Grup', re: /(^| )(beyaz|white)( |$)/ },
    { id: 'kirmizi', name: 'Kırmızı Grup', re: /(^| )(kirmizi|red)( |$)/ },
  ],
};
export const gruplu = (ligId) => !!GRUPLAR[ligId];
export const grupAdiOf = (ligId, grupId) => ((GRUPLAR[ligId] || []).find((g) => g.id === grupId) || {}).name || '';
// Maçın grubu ('' = bilinmiyor): yarışma adından
export const ligGrubu = (m, ligId = 'tff.2') => {
  const t = norm((m && m.lgName) || '');
  const g = (GRUPLAR[ligId] || []).find((x) => x.re.test(t));
  return g ? g.id : '';
};
// Takım adı → grup: grubu adından belli maçlardaki takımlardan öğrenilir (grup adı olmayan haftalık program maçları da takımıyla gruba girer)
export function grupHaritasi(matches, ligId = 'tff.2', onceki = null) {
  const map = new Map();
  // KÖK NEDEN DÜZELTMESİ: harita yalnız o an yüklü maçlardan kurulunca Puan durumu açıldığında takımların çoğu bilinmiyordu.
  // Önceki oturumlarda öğrenilenler (onceki: { takımAnahtarı: grupId }) tohum olarak girer; yüklü maçlar bunları geçersiz kılar.
  for (const [k, g] of Object.entries(onceki || {})) if (GRUPLAR[ligId] && GRUPLAR[ligId].some((x) => x.id === g)) map.set(k, g);
  const taze = new Map();
  for (const m of matches || []) {
    if (!m || !ligMaci(m, ligId)) continue;
    const g = ligGrubu(m, ligId);
    if (!g) continue;
    for (const side of [m.home, m.away]) for (const k of teamKeys(side.name).strong) if (!taze.has(k)) taze.set(k, g);
  }
  for (const [k, g] of taze) map.set(k, g);
  const fn = (name) => {
    for (const k of teamKeys(name).strong) if (map.has(k)) return map.get(k);
    return '';
  };
  fn.ogrenilen = () => Object.fromEntries(map); // kalıcı saklama için
  return fn;
}
