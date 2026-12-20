// TiviMate tarzı arayüz (Ayarlar › Genel ayarlar › Ana ekran › Arayüz › TiviMate tarzı): soldan açılan dikey menü, Canlı TV'de üstte önizleme +
// program bilgisi, altta tam EPG ızgarası; Film/Dizi'de solda kategori sütunu, sağda afiş ızgarası; oynatıcıda Tamam ile kanal listesi.
// Yeni arayüzün (nui) bir türüdür: menü, ana sayfa vitrini ve alt sayfalar yeni arayüzünkiyle aynı altyapıyı kullanır, yalnız yerleşim değişir.
// Burada yalnız saf mantık var; DOM işi app.js'te, görünüm tm.css'tedir.

// Ayarlardaki “Arayüz” seçimi. İki ayar anahtarına yazılır: set.newUi (yeni arayüz altyapısı) ve set.tmUi (TiviMate yerleşimi).
export const UI_MODES = [
  ['classic', 'Klasik'],
  ['nui', 'Yeni arayüz'],
  ['tm', 'TiviMate tarzı'],
];

export const uiModeOf = ({ newUi = true, tmUi = false } = {}) => (!newUi ? 'classic' : tmUi ? 'tm' : 'nui');

export function uiModePrefs(mode) {
  if (mode === 'tm') return { newUi: true, tmUi: true };
  if (mode === 'classic') return { newUi: false, tmUi: false };
  return { newUi: true, tmUi: false };
}

// Sol menü: TiviMate'teki gibi Ara en üstte, ardından TV, Film, Dizi; uygulamanın kendi bölümleri (Ana sayfa, Bugün TV'de, Spor, Çoklu ekran,
// Medya merkezi/Radyo, Kayıtlar) de menüde durur. Ayrı “TV Rehberi” öğesi yoktur: TiviMate tarzında Canlı TV ekranının kendisi rehber ızgarasıdır.
// items: nui.js railItems() çıktısı (çocuk modu ve Android'e göre süzülmüş); kid/native: Çoklu ekran ve Kayıtlar için.
const TM_LABEL = { live: 'TV', favs: 'Favoriler' };
export function tmMenuItems(items, { kid = false, native = false } = {}) {
  const list = (Array.isArray(items) ? items : []).filter((x) => x && x.id !== 'guide');
  const by = (id) => list.find((x) => x.id === id);
  const extra = [];
  if (!kid) extra.push({ id: 'multi', icon: 'grid', label: 'Çoklu ekran', short: 'Çoklu', group: 1, wide: false });
  if (!kid && native) extra.push({ id: 'rec', icon: 'rec', label: 'Kayıtlar', short: 'Kayıtlar', group: 1, wide: false });
  const order = ['search', 'home', 'live', 'movies', 'series', 'today', 'sport', 'multi', 'local', 'radio', 'rec', 'favs', 'sources'];
  const out = [];
  for (const id of order) {
    const x = by(id) || extra.find((e) => e.id === id);
    if (!x) continue;
    const label = TM_LABEL[id] || x.label;
    out.push({ ...x, label, short: TM_LABEL[id] || x.short, group: id === 'search' ? -1 : id === 'sources' ? 9 : x.group });
  }
  for (const x of list) if (!order.includes(x.id)) out.push(x); // ileride eklenen öğeler kaybolmasın
  return out;
}

// Canlı TV ızgarasının başladığı an: şimdiden yarım saat önceki, adım (dk) katına yuvarlanmış an (şimdi çizgisi solda, biraz geçmiş görünür).
export function tmWindowStart(now, stepMin = 30) {
  const step = stepMin * 60000;
  return Math.floor((now - 30 * 60000) / step) * step;
}

// Odaktaki programın ilerleme oranı (0..1); program yoksa ya da henüz başlamadıysa 0, bittiyse 1.
export function tmProgress(p, now) {
  if (!p || !Number.isFinite(p.s) || !Number.isFinite(p.e) || p.e <= p.s) return 0;
  return Math.min(1, Math.max(0, (now - p.s) / (p.e - p.s)));
}

// Kanal satırında seçilen programa Tamam basılınca ne olsun: şimdiki program (ya da programı bilinmeyen kanal) yayını açar,
// başka bir an (geçmiş/gelecek) program ayrıntısını (hatırlatıcı, geriye dönük izleme) açar.
export function tmPickAction(p, now) {
  if (!p || !Number.isFinite(p.s) || !Number.isFinite(p.e)) return 'play';
  return p.s <= now && p.e > now ? 'play' : 'details';
}
