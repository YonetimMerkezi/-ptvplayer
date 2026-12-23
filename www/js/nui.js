// Yeni arayüz (Ayarlar › Genel ayarlar › Ana ekran › Yeni arayüz): üst menü + vitrinli ana sayfa. Burada yalnız saf mantık var; DOM işi app.js'tedir.

export const NUI_ROW_MAX = 12; // ana sayfadaki her satırda en çok bu kadar kutu; fazlası satır sonundaki “Tümünü gör” kutusundadır

export const HERO_ROTATE_MS = 8000; // kumandaya dokunulmadıkça vitrin bu sürede bir sıradaki yapıma geçer
export const HERO_ROTATE_MAX = 6; // dönüşte en çok bu kadar yapım (vitrindeki sayfa noktaları kadar)

// Üst menü öğeleri: [kimlik, simge, ad, grup]. Kimlik app.js goTo'sunun anladığı adlardır (home → ana sayfa, search → genel arama).
// Grup numarası değişince menüde ince bir ayraç çizilir: ana bölümler · medya ve araçlar · kişisel.
// wide: ana bölümler ve Favoriler (menüde her öğenin adı yazar; bu işaret öğeyi ana bölüm olarak belirtir).
const ITEMS = [
  ['home', 'home', 'Ana sayfa', 0],
  ['live', 'tv', 'Canlı TV', 0],
  ['movies', 'movie', 'Filmler', 0],
  ['series', 'series', 'Diziler', 0],
  ['guide', 'guide', 'TV Rehberi', 1],
  ['today', 'cal', 'Bugün TV’de', 1],
  ['sport', 'ball', 'Spor', 1],
  ['radio', 'radio', 'Radyo', 1],
  ['local', 'folder', 'Medya merkezi', 1],
  ['favs', 'star-on', 'Favoriler', 2],
  ['search', 'search', 'Ara', 2],
  ['sources', 'gear', 'Ayarlar', 2],
];

// kid: çocuk modu (radyo, medya merkezi yok; Ayarlar yerine çıkış); native: Android uygulaması (Medya merkezi yalnız orada var).
// Android uygulamasında Radyo ayrı öğe değildir: Medya merkezinin Dinle sekmesindedir (radyo ve müzik bir arada).
// short: menüde simgenin altında yazan kısa ad (bütün öğeler TV genişliğine sığsın); tam ad erişilebilirlik etiketindedir.
const SHORT = { guide: 'Rehber', today: 'Bugün', local: 'Medya' };
export function railItems({ kid = false, native = false } = {}) {
  return ITEMS.filter(([id]) => !(id === 'radio' && (kid || native)) && !(id === 'local' && (kid || !native))).map(([id, icon, label, group]) => {
    const wide = group === 0 || id === 'favs';
    return id === 'sources' && kid ? { id, icon: 'lock', label: 'Çıkış', short: 'Çıkış', group, wide } : { id, icon, label, short: SHORT[id] || label, group, wide };
  });
}

// Dikey telefonda yan menü yoktur, alt çubukta yalnız altı sekme vardır (Ana, Canlı, Film, Dizi, Favoriler, Ayarlar). Geriye kalan sayfalar alt çubuktaki
// “Diğer” düğmesinin sayfasında listelenir: [kimlik, simge, ad, yalnız Android uygulamasında, çocuk modunda yok].
const MORE = [
  ['guide', 'guide', 'TV Rehberi', false, false],
  ['today', 'cal', 'Bugün TV’de', false, false],
  ['sport', 'ball', 'Spor', false, false],
  ['radio', 'radio', 'Radyo & Müzik', false, true],
  ['multi', 'grid', 'Çoklu ekran', false, true],
  ['rec', 'rec', 'Kayıtlar', true, true],
  ['dl', 'dl', 'İndirilenler', true, true],
  ['local', 'folder', 'Medya merkezi', true, true],
  ['search', 'search', 'Ara', false, false],
];
export function moreItems({ kid = false, native = false } = {}) {
  return MORE.filter(([id, , , nativeOnly, noKid]) => !(nativeOnly && !native) && !(noKid && kid) && !(id === 'radio' && native)).map(([id, icon, label]) => ({ id, icon, label }));
}

// Menüde hangi öğe “şu an” sayılır (sekme adı → öğe kimliği); eşleşmezse ''.
export const railActive = (tab) => (ITEMS.some(([id]) => id === tab) && tab !== 'search' ? tab : '');

// Canlı TV satırı: önce favori kanallar, sonra son izlenenler, sonra listenin ilk kanalları; aynı kanal bir kez, en çok max kutu.
export function liveRowItems(recents, all, max = NUI_ROW_MAX, favs = []) {
  const out = [];
  const seen = new Set();
  const add = (it) => {
    if (!it || it.id == null || seen.has(it.id) || out.length >= max) return;
    seen.add(it.id);
    out.push({ kind: 'live', it });
  };
  for (const it of favs || []) add(it);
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

// Ana sayfada vitrini odaklanan kutu belirler: film/dizi kutusu yapımı, canlı kanal kutusu kanalı (şimdiki program + yayın penceresi) gösterir; radyo kutusu değiştirmez.
// Dönüş listesi (heroList) hâlâ yalnız film/dizidir: canlı kanal vitrine kendiliğinden dönmez. → 'movie' | 'series' | 'live' | ''
export const heroFocusKind = (kind) => (kind === 'live' ? 'live' : heroKindOf(kind));

// Vitrin dönüşü: her listeden en çok perList film/dizi (canlı olan atlanır), yinelenmez, toplam en çok max. Böylece dönüş devam eden + yeni film + yeni dizi karışımıdır.
export function heroList(lists, perList = 2, max = HERO_ROTATE_MAX) {
  const out = [];
  const seen = new Set();
  for (const list of lists || []) {
    let n = 0;
    for (const x of list || []) {
      if (n >= perList || out.length >= max) break;
      if (!x || !x.it || x.it.id == null || !heroKindOf(x.kind) || seen.has(x.it.id)) continue;
      seen.add(x.it.id);
      out.push(x.it);
      n++;
    }
  }
  return out;
}

// Dönüşte sıradaki yapım: listede şu anki yapımın arkasındakini döner, sondaysa başa sarar; şu anki listede yoksa ilkini döner. Tek yapımda null (dönecek yer yok).
export function nextHero(list, current) {
  if (!Array.isArray(list) || list.length < 2) return null;
  const i = current ? list.findIndex((x) => x.id === current.id) : -1;
  return list[(i + 1) % list.length];
}
// Kullanıcı bir film/dizi kutusunda gezerken vitrin o kutuyu gösterir (nuiFocusIn); vitrin dönüşü bu sırada durur. Dönüş sürseydi, odaktaki yapımın fragmanı
// olmasa bile vitrin listenin ilk yapımına geçer ve onun fragmanını başlatırdı. focus: odaktaki kutunun { hk (tür), id } değeri ya da null.
export const heroFollowsFocus = (focus, current) => !!(focus && current && focus.id != null && String(focus.id) === String(current.id) && focus.hk === current.kind);

// Menü altındaki “şimdi çalıyor” kutusu: yalnız müzik ya da radyo (item.audio) çalarken/duraklatılmışken görünür. → { name, sub, playing } | null
export function railNow(st) {
  const it = st && st.item;
  if (!it || !it.audio || !['playing', 'paused', 'buffering', 'loading'].includes(st.status)) return null;
  return { name: String(it.name || it.title || ''), sub: st.status === 'paused' ? 'Duraklatıldı' : st.status === 'playing' ? 'Çalıyor' : 'Yükleniyor…', playing: st.status === 'playing' };
}

// Canlı TV vitrini: odaktaki kanalın adı, kategorisi, şimdiki ve sonraki programı. nn: EpgView.nowNext(it) sonucu (rehber yoksa şimdi/sonraki null).
// Yıl, puan gibi film alanları yoktur; zamanlar ms olarak verilir, biçimi çağıran yapar.
export function liveHeroModel(it, nn) {
  const n = nn || {};
  const now = n.now || null;
  const next = n.next || null;
  return {
    title: String((it && it.name) || ''),
    group: String((it && it.group) || ''),
    logo: (it && it.logo) || '',
    now: now ? { t: String(now.t || ''), d: String(now.d || ''), s: now.s, e: now.e } : null,
    next: next ? { t: String(next.t || ''), s: next.s } : null,
    progress: now ? Math.min(1, Math.max(0, Number(n.progress) || 0)) : 0,
  };
}

// Canlı TV, Filmler ve Diziler'deki "Favoriler" satırı/kategorisi: o türün favorileri (gizli/kilitli kategoridekiler görünmez), kayıt sırasıyla; yinelenmez.
export function favList(favs, resolveFn, visibleIds, kind = 'live') {
  const seen = new Set();
  const out = [];
  for (const f of favs || []) {
    if (!f || f.kind !== kind) continue;
    const it = resolveFn(f);
    if (!it || seen.has(it.id) || (visibleIds && !visibleIds.has(it.id))) continue;
    seen.add(it.id);
    out.push(it);
  }
  return out;
}
