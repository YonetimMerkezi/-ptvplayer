// Oynatıcının alt düğmeleri: hangilerinin adı (etiketi) simgenin yanında yazacak. Ayarlar › Genel ayarlar › Oynatıcı düğme etiketleri.
// Seçilmeyen düğmeler yalnız simge gösterir; düğmeler ortalanmış tek satırdadır.

// [kimlik (#pl-<kimlik>), görünen ad]
export const PLAYER_TOOLS = [
  ['audio', 'Ses'],
  ['text', 'Altyazı'],
  ['sync', 'Ses senkronu'],
  ['pip', 'Resim içinde resim'],
  ['external', 'Harici oynatıcı'],
  ['tv', "TV'de oynat"],
  ['dl', 'İndir'],
  ['rec', 'Kaydet'],
  ['golive', 'Canlıya dön'],
  ['last', 'Son kanal'],
  ['stats', 'Bilgi'],
  ['night', 'Gece modu'],
  ['sleep', 'Uyku'],
  ['aspect', 'Sığdır'],
  ['match', 'Maç'],
];

const KNOWN = new Set(PLAYER_TOOLS.map(([id]) => id));

// Kayıtlı değerden bilinen kimlikleri (tekrarsız, sıralı) süzer; bozuk/eski veri boş liste olur.
export function normalizeLabels(v) {
  if (!Array.isArray(v)) return [];
  const seen = new Set(v.filter((x) => typeof x === 'string' && KNOWN.has(x)));
  return PLAYER_TOOLS.map(([id]) => id).filter((id) => seen.has(id));
}

// ---- Çubuk ve "Diğer" (yana kaydırma yok) ----
// Sık kullanılanlar çubukta küçük düğmeler olarak durur; az kullanılanlar ve sığmayanlar en sondaki Diğer (⋯) düğmesinin açtığı küçük pencerededir.
// prio: çubuktaki gösterim sırası; rank: yer azken hangisinin kalacağı (önce gelen kalır).
// Yatay (ve TV): bütün düğmeler çubuktadır (fill); ekrana sığmayan en alttaki (rank, sonra MORE_ORDER) düğme Diğer'e geçer (ölçüm player-ui.js'te).
export const BAR_LAND = ['match', 'text', 'audio', 'chs', 'last', 'rec', 'pip', 'dl', 'settings', 'sync'];
export const RANK_LAND = ['match', 'settings', 'text', 'chs', 'audio', 'sync', 'last', 'rec', 'dl', 'pip'];
// Dikey (videonun altı): tek satır, 6 eşit sütun = 5 düğme + Diğer
export const BAR_PORT_LIVE = ['chs', 'text', 'sync', 'rec', 'settings'];
export const RANK_PORT_LIVE = ['chs', 'text', 'settings', 'sync', 'rec'];
export const BAR_PORT_VOD = ['text', 'audio', 'sync', 'dl', 'settings'];
export const RANK_PORT_VOD = ['text', 'settings', 'audio', 'sync', 'dl'];
export const PORT_SLOTS = 5;
// Diğer penceresinin sırası; dikeyde boş kalan sütunlar da bu sırayla dolar
export const MORE_ORDER = ['match', 'last', 'stats', 'pip', 'night', 'aspect', 'sleep', 'lock', 'tv', 'external', 'golive', 'fix', 'dl', 'audio', 'text', 'chs', 'rec', 'sync', 'settings'];

// avail: görünür araçlar; pinned: durumu olan araçlar (kayıt sürüyor, ses senkronu ayarlı, uyku kurulu…) her zaman çubukta;
// max: çubukta Diğer dışındaki yer; fill: boş yerler Diğer'dekilerle doldurulur (dikey). Diğer'e tek araç kalacaksa o da çubuğa çıkar (Diğer düğmesi gerekmez).
// Dönüş: { bar (gösterim sırasıyla), more (Diğer penceresinin sırasıyla) }
export function planTools({ avail = [], prio = BAR_LAND, rank = null, pinned = [], max = Infinity, fill = false } = {}) {
  const has = new Set(avail);
  const picked = new Set();
  const add = (id) => {
    if (has.has(id) && !picked.has(id) && picked.size < max) picked.add(id);
  };
  pinned.forEach(add);
  (rank || prio).forEach(add);
  prio.forEach(add);
  if (fill) MORE_ORDER.forEach(add);
  const bar = [...new Set([...prio, ...MORE_ORDER, ...avail])].filter((id) => picked.has(id));
  let more = [...new Set([...MORE_ORDER, ...avail])].filter((id) => has.has(id) && !picked.has(id));
  if (more.length === 1 && bar.length <= max) {
    bar.push(more[0]);
    more = [];
  }
  return { bar, more };
}
