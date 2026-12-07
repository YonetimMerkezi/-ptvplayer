// Bölümler: ana sayfa karoları, üst menü sekmeleri, renkli tuş atamaları ve telefon kumandası aynı kayıtları kullanır.
// id'ler Ayarlar › Kumanda tuşları'ndaki eylem adlarıyla aynıdır. ekran: ctx.open'a giden [ad, arg].
import { ikon } from './ctx.js';

export const KAROLAR = [
  { id: 'live', ad: 'Canlı TV', kisa: 'Canlı TV', ic: ikon.tv, ekran: ['browse', { kind: 'live' }] },
  { id: 'movie', ad: 'Filmler', kisa: 'Filmler', ic: ikon.film, ekran: ['browse', { kind: 'movie' }] },
  { id: 'series', ad: 'Diziler', kisa: 'Diziler', ic: ikon.dizi, ekran: ['browse', { kind: 'series' }] },
  { id: 'guide', ad: 'TV Rehberi', kisa: 'Rehber', ic: ikon.rehber, ekran: ['browse', { kind: 'guide' }] },
  { id: 'spor', ad: 'Spor', kisa: 'Spor', ic: ikon.spor, ekran: ['spor'] },
  { id: 'favs', ad: 'Favoriler', kisa: 'Favoriler', ic: ikon.yildiz, ekran: ['browse', { kind: 'favs' }] },
  { id: 'recents', ad: 'Son izlenenler', kisa: 'Geçmiş', ic: ikon.gecmis, ekran: ['browse', { kind: 'recents' }] },
  { id: 'search', ad: 'Ara', kisa: 'Ara', ic: ikon.ara, ekran: ['search'] },
  { id: 'settings', ad: 'Ayarlar', kisa: 'Ayarlar', ic: ikon.ayar, ekran: ['settings'] },
];
// Telefon kumandası: üst çubuğun sağındaki Kumanda düğmesi açar (renkli tuşlara da atanabilir)
export const KUMANDA_KARO = { id: 'kumanda', ad: 'Telefon kumandası', kisa: 'Kumanda', ic: ikon.telefon, ekran: ['telefonkumanda'] };
export const bul = (id) => (id === KUMANDA_KARO.id ? KUMANDA_KARO : KAROLAR.filter((k) => k.id === id)[0]);
