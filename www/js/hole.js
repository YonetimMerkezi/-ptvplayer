// Android'de video WebView'ın altındaki yerel görünümlerde oynar. Sayfa saydam olur, #bgfill ise ekranı opak örter;
// video pencerelerinin yerinde delik açmak için clip-path çokgeni üretilir (evenodd).
//
// rects: [{ x, y, w, h, r? }] (CSS piksel; r = köşe yuvarlama yarıçapı, yoksa köşeli). Her delikten sonra başlangıç köşesine (0 0) dönülür; böylece bağlantı
// kenarları ikişer kez (gidiş-dönüş) çizilir, alanı sıfır olur ve evenodd'da fazladan dolu/boş bölge oluşmaz.
export function holeClip(rects) {
  const list = (rects || []).filter((r) => r && r.w > 0 && r.h > 0);
  if (!list.length) return '';
  const outer = '0 0, 100% 0, 100% 100%, 0 100%, 0 0';
  const holes = list.map((r) => {
    const rad = Math.min(Math.max(r.r || 0, 0), r.w / 2, r.h / 2);
    if (rad < 1) return `${r.x}px ${r.y}px, ${r.x}px ${r.y + r.h}px, ${r.x + r.w}px ${r.y + r.h}px, ${r.x + r.w}px ${r.y}px, ${r.x}px ${r.y}px, 0 0`;
    // yuvarlak köşe: her köşe 8 parça çokgenle yaklaşıklanır (eski TV WebView'inde path() yok, polygon her yerde var)
    const pts = [[r.x, r.y + rad]];
    const arc = (cx, cy, from) => {
      for (let k = 1; k <= 8; k++) {
        const a = ((from - (90 * k) / 8) * Math.PI) / 180;
        pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
      }
    };
    pts.push([r.x, r.y + r.h - rad]);
    arc(r.x + rad, r.y + r.h - rad, 180); // sol alt
    pts.push([r.x + r.w - rad, r.y + r.h]);
    arc(r.x + r.w - rad, r.y + r.h - rad, 90); // sağ alt
    pts.push([r.x + r.w, r.y + rad]);
    arc(r.x + r.w - rad, r.y + rad, 0); // sağ üst
    pts.push([r.x + rad, r.y]);
    arc(r.x + rad, r.y + rad, -90); // sol üst, başlangıç noktasında kapanır
    return pts.map((p) => `${Math.round(p[0] * 100) / 100}px ${Math.round(p[1] * 100) / 100}px`).join(', ') + ', 0 0';
  });
  return `polygon(evenodd, ${[outer, ...holes].join(', ')})`;
}
