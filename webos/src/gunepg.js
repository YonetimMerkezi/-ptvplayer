// Rehber: kanalın gün boyu yayın akışı. Saf işlevler (sınanır); DOM ve ağ yok.
import { esc, saat } from './ui.js';

// Yerel günün başı (ms)
export const gunBasi = (t) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

// Programlardan yerel günün [00:00, ertesi gün 00:00) aralığına değenleri saat sırasıyla alır.
export function gunProgramlari(liste, simdi) {
  const bas = gunBasi(simdi);
  const son = bas + 24 * 3600e3;
  const gor = {};
  return (liste || [])
    .filter((e) => e && e.e > bas && e.s < son)
    .filter((e) => {
      const k = e.s + '|' + e.t;
      return !gor[k] && (gor[k] = true); // aynı program iki kez gelmişse tek
    })
    .sort((a, b) => a.s - b.s);
}

// Gün listesinde şimdi yayınlanan programın indeksi (yoksa bir sonrakinin; hepsi bittiyse son; boşsa -1)
export function simdikiIndeks(l, simdi) {
  for (let i = 0; i < l.length; i++) if (l[i].s <= simdi && simdi < l[i].e) return i;
  for (let i = 0; i < l.length; i++) if (l[i].s > simdi) return i;
  return l.length - 1;
}

const kes = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

// Gün listesi → panel gövdesi. Biten programlar soluk (past), şimdikinin açıklaması altında görünür.
export function gunHtml(l, simdi) {
  const k = simdikiIndeks(l, simdi);
  let h = '';
  for (let i = 0; i < l.length; i++) {
    const e = l[i];
    const yayinda = e.s <= simdi && simdi < e.e;
    const sinif = yayinda ? ' now' : e.e <= simdi ? ' past' : '';
    h += '<div class="g-s' + sinif + '"' + (i === k ? ' id="g-simdi"' : '') + '><b>' + saat(e.s) + '</b>' + esc(e.t) + '</div>';
    if (yayinda && e.d) h += '<div class="g-d">' + esc(kes(e.d, 170)) + '</div>';
  }
  return h;
}
