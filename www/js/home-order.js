// Ana ekran bölümlerinin sırası (saf işlevler): ayarlardan değiştirilir, kayıtlı sıra bozuk ya da eksik olsa da tam bir sıra döner.
// İki ana ekran vardır: klasik (varsayılan) ve Yeni arayüzün vitrinli ana sayfası ('nui'). Her birinin bölüm kümesi, varsayılan sırası ve kayıt anahtarı ayrıdır.

// Varsayılan sıra bu dizinin sırasıdır. Durum çubuğu ve alt bilgi sabittir, burada değildir. ui: yalnız o ana ekranda olan bölüm (yoksa ikisinde de var).
export const HOME_SECTIONS = [
  { id: 'explore', label: 'Keşfet', hint: 'Canlı TV · Filmler · Diziler · Bugün TV’de', ui: 'classic' },
  { id: 'tools', label: 'Hızlı erişim', hint: 'Rehber · Çoklu ekran · Favoriler · Spor', ui: 'classic' },
  { id: 'continue', label: 'Kaldığın yerden devam et', hint: 'Yarım kalan film ve diziler' },
  { id: 'recent', label: 'Son izlenenler', hint: 'Kanallar · Filmler · Diziler sekmeleri', ui: 'classic' },
  { id: 'fresh', label: 'Son eklenen filmler ve diziler', hint: 'Listenize en son eklenenler' },
  { id: 'picks', label: 'Ne izleyeceğine karar veremedin mi?', hint: 'Türe göre film önerileri' },
  { id: 'new', label: 'Şu an sinemalarda', hint: 'Sinemada gösterilen filmler; listende olmayabilir' },
  { id: 'radio', label: 'Radyo & Müzik', hint: 'Favori radyolarınız' },
  { id: 'live', label: 'Canlı TV', hint: 'Favori kanallar önde, sonra son izlenenler', ui: 'nui' },
  { id: 'football', label: 'Futbol', hint: 'Maç vitrini · canlı ve yaklaşan maçlar · takip ettiğin takımlar önde', ui: 'nui' },
];

// Yeni arayüzün bugünkü sırası: futbol, devam, canlı, filmler ve diziler, vizyon, karar veremedin, radyo.
const NUI_ORDER = ['football', 'continue', 'live', 'fresh', 'new', 'picks', 'radio'];
const inUi = (s, ui) => !s.ui || s.ui === ui;
export const DEFAULT_ORDER = HOME_SECTIONS.filter((s) => inUi(s, 'classic')).map((s) => s.id);
export const defaultOrderOf = (ui = 'classic') => (ui === 'nui' ? NUI_ORDER : DEFAULT_ORDER);
export const sectionsOf = (ui = 'classic') => HOME_SECTIONS.filter((s) => inUi(s, ui));
export const homeOrderKey = (ui = 'classic') => (ui === 'nui' ? 'set.homeOrderNui' : 'set.homeOrder');
export const sectionLabel = (id) => (HOME_SECTIONS.find((s) => s.id === id) || {}).label || id;

// Kayıtlı sıra → tam sıra: bilinmeyen ve tekrarlanan kimlikler atılır; kayıtta olmayan bölüm (yeni eklenen ya da
// kayıt bozuksa) varsayılan sıradaki önceki komşusunun hemen arkasına, yoksa en başa konur.
export function normalizeOrder(saved, ui = 'classic') {
  const base = defaultOrderOf(ui);
  const out = [];
  for (const id of Array.isArray(saved) ? saved : []) {
    if (base.includes(id) && !out.includes(id)) out.push(id);
  }
  base.forEach((id, i) => {
    if (out.includes(id)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = out.indexOf(base[j]);
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    out.splice(at, 0, id);
  });
  return out;
}

// where: 'up' | 'down' | 'top' | 'bottom'. Tam sırayı döner; bilinmeyen kimlikte sıra değişmez.
export function moveSection(order, id, where, ui = 'classic') {
  const list = normalizeOrder(order, ui);
  const i = list.indexOf(id);
  if (i < 0) return list;
  list.splice(i, 1);
  const to = where === 'top' ? 0 : where === 'bottom' ? list.length : where === 'up' ? Math.max(0, i - 1) : Math.min(list.length, i + 1);
  list.splice(to, 0, id);
  return list;
}

export const isDefaultOrder = (order, ui = 'classic') => normalizeOrder(order, ui).every((id, i) => id === defaultOrderOf(ui)[i]);
