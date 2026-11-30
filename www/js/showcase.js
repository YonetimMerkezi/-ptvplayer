// Sayfa içi vitrin (yeni arayüz): sayfanın üstünde odaktaki öğenin geniş bandı, altında yatay kayan satırlar (shelves.js).
// Ana ekran, Canlı TV, Film ve Diziler ile aynı dil; sayfalar (Radyo, Bugün TV'de, Spor, Medya merkezi…) genel vitrin yerine kendi bandını taşır.
// Saf ölçü/gezinme kuralları shelves.js'tedir; burada yalnız bant + satır yerleşimi ve odak → bant bağı vardır.
import { Shelves, SHELF_CAP, shelfSizes } from './shelves.js';
import { icon } from './ui.js';

const isKbd = () => document.documentElement.classList.contains('kbd');

// Satırın son kutusu: kategorinin tamamına geçer ("Tümünü gör")
export const moreTile = (row, r, c) =>
  `<div class="sh-more" role="button" tabindex="0" data-r="${r}" data-c="${c}" data-more><span class="sh-more-i">${icon('chev-r')}</span><b>Tümünü gör</b><small>${row.count == null ? '' : row.count}</small></div>`;

// host: sayfa gövdesinde boş bir kap (yüksekliği sayfa verir: flex:1, min-height:0).
// o: { itemsOf(row) → öğeler, titleHtml(row), renderCard(it, r, c, row) → html, paint(it, row) → bant html,
//      onOpen(it, row, ev), onMore(row), onHero(eylem, it, row) (bant düğmeleri: data-sc="play"…; kumanda dışında bandın kendisine dokunmak 'open'),
//      onLongPress(it, ev, el), size: shelfSizes'a ek ölçüt { ratio, across, minW, maxW, capPx }, cap }
export function mountShowcase(host, o) {
  host.classList.add('sc');
  host.innerHTML = '<div class="sc-hero" hidden></div><div class="sc-rows"></div>';
  const hero = host.firstChild;
  const box = host.lastChild;
  let cur = null; // { it, row }: bantta gösterilen
  const paint = (it, row) => {
    if (!it) {
      hero.hidden = true;
      hero.innerHTML = '';
      cur = null;
      return;
    }
    cur = { it, row: row || null };
    hero.hidden = false;
    hero.innerHTML = o.paint(it, row || null);
  };
  const sh = new Shelves(box, {
    cap: o.cap || SHELF_CAP,
    sizes: (w, h) => shelfSizes({ viewW: w, viewH: h, scale: 1, ...(o.size || {}) }),
    itemsOf: o.itemsOf,
    titleHtml: o.titleHtml,
    renderCard: (it, r, c) => o.renderCard(it, r, c, sh.items[r]),
    renderTile: (kind, row, r, c) => moreTile(row, r, c),
    onOpen: o.onOpen,
    onMore: o.onMore,
    onLongPress: o.onLongPress,
    onFocusItem: (it, row) => paint(it, row),
    // Dokunmatikte odak yoktur: bant en üstteki satırın ilk öğesini gösterir ve kaydırdıkça değişir
    onTopItem: (it, row) => !isKbd() && paint(it, row),
  });
  hero.addEventListener('click', (e) => {
    if (!cur || !o.onHero) return;
    const b = e.target.closest('[data-sc]');
    if (b) return o.onHero(b.dataset.sc, cur.it, cur.row);
    if (!isKbd()) o.onHero('open', cur.it, cur.row);
  });
  return {
    sh,
    paint,
    get current() {
      return cur;
    },
    // rows: [{ id, name, count, … }]; yeniden kurulunca bant ilk öğeyi gösterir (odaktaki öğe hâlâ varsa onu korur)
    setRows(rows, keep = false) {
      sh.setItems(rows, keep);
      const first = sh.firstItem();
      const keepIt = cur && sh.hasItem(cur.it.id);
      if (!keepIt) paint(first, rows[0] || null);
    },
    focusFirst() {
      return sh.focusIndex(0);
    },
    destroy() {
      sh.destroy();
      host.classList.remove('sc');
      host.textContent = '';
    },
  };
}
