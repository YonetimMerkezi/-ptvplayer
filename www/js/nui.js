// Yeni arayüz (Ayarlar › Genel ayarlar › Ana ekran › Yeni arayüz): sol menü + vitrinli ana sayfa. Burada yalnız saf mantık var; DOM işi app.js'tedir.

export const NUI_ROW_MAX = 12; // ana sayfadaki her satırda en çok bu kadar kutu; fazlası satır sonundaki “Tümünü gör” kutusundadır

// Sol menü öğeleri: [kimlik, simge, ad]. Kimlik app.js goTo'sunun anladığı adlardır (home → ana sayfa, search → genel arama).
const ITEMS = [
  ['home', 'home', 'Ana sayfa'],
  ['live', 'tv', 'Canlı TV'],
  ['movies', 'movie', 'Filmler'],
  ['series', 'series', 'Diziler'],
  ['guide', 'guide', 'TV Rehberi'],
  ['sport', 'ball', 'Spor'],
  ['radio', 'radio', 'Radyo'],
  ['local', 'folder', 'Medya merkezi'],
  ['favs', 'star-on', 'Favoriler'],
  ['search', 'search', 'Ara'],
  ['sources', 'gear', 'Ayarlar'],
];

// kid: çocuk modu (radyo, medya merkezi yok; Ayarlar yerine çıkış); native: Android uygulaması (Medya merkezi yalnız orada var)
export function railItems({ kid = false, native = false } = {}) {
  return ITEMS.filter(([id]) => !(id === 'radio' && kid) && !(id === 'local' && (kid || !native))).map(([id, icon, label]) =>
    id === 'sources' && kid ? { id, icon: 'lock', label: 'Çıkış' } : { id, icon, label }
  );
}

// Menüde hangi öğe “şu an” sayılır (sekme adı → öğe kimliği); eşleşmezse ''.
export const railActive = (tab) => (ITEMS.some(([id]) => id === tab) && tab !== 'search' ? tab : '');

// Canlı TV satırı: önce son izlenen kanallar, sonra listenin ilk kanalları; aynı kanal bir kez, en çok max kutu.
export function liveRowItems(recents, all, max = NUI_ROW_MAX) {
  const out = [];
  const seen = new Set();
  const add = (it) => {
    if (!it || it.id == null || seen.has(it.id) || out.length >= max) return;
    seen.add(it.id);
    out.push({ kind: 'live', it });
  };
  for (const it of recents || []) add(it);
  for (const it of all || []) {
    if (out.length >= max) break;
    add(it);
  }
  return out;
}

// Vitrinde ilk gösterilecek yapım: kaldığın yerden devam eden film/dizi, yoksa son eklenen film, yoksa son eklenen dizi. [{kind, it}] listeleri verilir; canlı olan atlanır.
export function heroPick(...lists) {
  for (const list of lists) {
    const hit = (list || []).find((x) => x && x.it && (x.kind === 'movie' || x.kind === 'series'));
    if (hit) return hit.it;
  }
  return null;
}

// Vitrin kutusuna odak: yalnız film/dizi kutusu vitrini değiştirir (canlı kanal ve radyo kutusu önceki yapımı bırakır). → 'movie' | 'series' | ''
export const heroKindOf = (kind) => (kind === 'movie' || kind === 'series' ? kind : '');
