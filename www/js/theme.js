// Tema renkleri: Ayarlar → Genel ayarlar → Tema rengi. Renkler CSS'te (html[data-theme]) tanımlıdır;
// burada yalnız seçenek listesi, seçimin uygulanması ve tarayıcı çubuğu rengi bulunur.
// Her tema kendi tasarım dilidir: renklerin yanında yazı tipi, köşeler, kart ve panel biçimi, zemin dokusu, düğmeler, bölüm başlıkları ve
// odak halkası temaya özgüdür (CSS: “Tema tasarım dilleri” bölümü, html[data-theme="…"]). Yazı tipleri www/fonts (OFL), css/fonts.css.
// multi: sayfa/satır başına renkli palet (--p0…--p8); tek vurgulu temalarda kapalı. vivid: eski ana ekran kutularının biçimi.
// light: açık zemin (html[data-light] uyarlamaları da uygulanır).
export const THEMES = [
  { id: 'zevora', name: 'Zevora', swatch: 'linear-gradient(135deg, #19e6ff 0%, #3d7bff 45%, #8b4dff 75%, #d64dff 100%)', bar: '#04061f', multi: true, vivid: 'glass' },
  { id: 'cinema', name: 'Sinema salonu', swatch: 'radial-gradient(circle at 50% 30%, #f3d27a 0%, #b8862b 38%, #5a0e12 70%, #0b0707 100%)', bar: '#070505', pro: true },
  { id: 'arcade', name: 'Neon arcade', swatch: 'linear-gradient(135deg, #22f0ff 0%, #ff2bd6 55%, #12002a 100%)', bar: '#07011a', multi: true, vivid: 'neon', pro: true },
  { id: 'stadium', name: 'Stadyum', swatch: 'repeating-linear-gradient(90deg, #0f5a2a 0 8px, #0b4a22 8px 16px)', bar: '#04140b', multi: true, pro: true },
  { id: 'gazette', name: 'Gazete', swatch: 'linear-gradient(135deg, #f4efe4 0%, #f4efe4 55%, #161412 55%, #161412 75%, #a4161a 75%)', bar: '#f4efe4', light: true, pro: true },
  { id: 'candy', name: 'Şeker', swatch: 'conic-gradient(#ff7ab8, #ffd35c, #7be0c3, #7cc4ff, #c39bff, #ff7ab8)', bar: '#fff2f8', multi: true, light: true, pro: true },
  { id: 'nordic', name: 'İskandinav', swatch: 'linear-gradient(135deg, #f3f2ef 0%, #f3f2ef 60%, #4a6b5d 60%)', bar: '#f3f2ef', light: true },
  { id: 'sunrise', name: 'Gün doğumu', swatch: 'linear-gradient(160deg, #ffb38a 0%, #ff7aa2 50%, #c9a7ff 100%)', bar: '#ffe4d6', multi: true, light: true, pro: true },
];
export const DEFAULT_THEME = 'zevora';
// Kaldırılan eski temalar (Aralık 2026 öncesi): kayıtlı seçim en yakın yeni temaya taşınır.
export const LEGACY_THEMES = { green: 'zevora', blue: 'zevora', cyan: 'zevora', ocean: 'zevora', neon: 'zevora', purple: 'arcade', cards: 'arcade', solid: 'arcade', midnight: 'arcade', red: 'cinema', orange: 'cinema', graphite: 'cinema', sunset: 'sunrise', rose: 'sunrise', daylight: 'nordic', mint: 'nordic', sand: 'gazette', paper: 'gazette', lavender: 'candy' };

// Pro temalar: yönetici panelinde (Temalar sekmesi) işaretlenir ve yapılandırma dosyasıyla cihazlara gelir.
// Hiç işaretleme yapılmamışsa eski çok renkli temalar (pro: true) Pro'dur; canlı hale gelen eski tek renkli temalar ücretsiz kalır. Varsayılan tema hiçbir zaman Pro olamaz (kilitli açılış teması olmaz).
export const DEFAULT_PRO_THEMES = THEMES.filter((t) => t.pro).map((t) => t.id);
export const cleanProThemes = (ids) =>
  Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === 'string' && id !== DEFAULT_THEME && THEMES.some((t) => t.id === id)))] : null;
export const proThemeIds = (override) => cleanProThemes(override) || DEFAULT_PRO_THEMES;
export const isProTheme = (id, override) => proThemeIds(override).includes(LEGACY_THEMES[id] || id);
// Kartlardaki gerçek ana ekran görüntüsü (scripts/theme-previews.py üretir).
export const previewUrl = (id) => `img/themes/${themeById(id).id}.webp`;

export const themeById = (id) => THEMES.find((t) => t.id === (LEGACY_THEMES[id] || id)) || THEMES[0];

// Seçimi sayfaya uygular (kök öğede data-theme + tarayıcı çubuğu rengi); geçerli kimliği döndürür.
export function applyTheme(id, doc = globalThis.document) {
  const t = themeById(id);
  if (doc && doc.documentElement) {
    doc.documentElement.dataset.theme = t.id;
    if (t.multi) doc.documentElement.dataset.multi = '1';
    else delete doc.documentElement.dataset.multi;
    if (t.vivid) doc.documentElement.dataset.vivid = t.vivid;
    else delete doc.documentElement.dataset.vivid;
    if (t.light) doc.documentElement.dataset.light = '1';
    else delete doc.documentElement.dataset.light;
    const meta = doc.querySelector && doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t.bar);
  }
  return t.id;
}
