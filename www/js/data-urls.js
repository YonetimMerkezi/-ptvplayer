// Uygulamanın kendi veri dosyaları (GitHub Actions üretir). dal: GitHub dalı; yedek: jsDelivr'da kullanılacak dal. jsDelivr "v" ile başlayan dal adında
// dosyayı bulamıyor (veri-data hep 404 verdi; epg-data, data, nobet-data çalışıyor): iş akışı aynı dosyaları data-veri dalına da yazar.
const REPO = 'YonetimMerkezi/-ptvplayer';
export const dataUrls = (dal, file, yedek = dal === 'veri-data' ? 'data-veri' : dal) => [
  `https://raw.githubusercontent.com/${REPO}/${dal}/${file}`,
  `https://cdn.jsdelivr.net/gh/${REPO}@${yedek}/${file}`,
];
// GitHub'da önbelleği aşmak için zaman dilimi eklenir; jsDelivr'da eklenmez (her yeni sorgu CDN önbelleğini boşa düşürüp yanıtı saniyelere çıkarıyor).
export const stamp = (url, slot) => (/^https:\/\/cdn\.jsdelivr\.net\//.test(url) ? url : `${url}?t=${slot}`);
