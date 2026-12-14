// Sayfa içi vitrin (yeni arayüz): sayfanın üstünde odaktaki öğenin geniş bandı, altında yatay kayan satırlar (shelves.js).
// Ana ekran, Canlı TV, Film ve Diziler ile aynı dil; sayfalar (Radyo, Bugün TV'de, Spor, Medya merkezi…) genel vitrin yerine kendi bandını taşır.
// Saf ölçü/gezinme kuralları shelves.js'tedir; burada yalnız bant + satır yerleşimi ve odak → bant bağı vardır.
import { Shelves, SHELF_CAP, shelfSizes } from './shelves.js';
import { icon, imgSrcAttrs } from './ui.js';
import { esc } from './util.js';
import { rowCapFs, DEFAULT_CAPTION, captionPx } from './caption.js';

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
    sizes: (w, h) => (o.sizes ? o.sizes(box, w, h) : shelfSizes({ viewW: w, viewH: h, scale: 1, ...(o.size || {}) })),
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
      const same = cur && sh.findItem(cur.it.id);
      if (same) paint(same, cur.row); // aynı öğe: bant güncel bilgiyle (durum, favori…) yeniden boyanır
      else paint(sh.firstItem(), rows[0] || null);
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

// ---- Dikey afiş kutusu (.card): ad alanının satır sayısı ayardan (want) gelir; geniş ekranda en çok 2 satır, dar ekranda ayardaki kadar ve biraz küçük yazı.
// Kutu yüksekliği ad alanını da içerir (CSS --cap-lines ile aynı formül), afiş sıkışmaz. el: satırların kabı (CSS değişkenleri buraya yazılır).
export function posterSizes(el, w, h, want = DEFAULT_CAPTION) {
  const narrow = w < 700;
  const lines = narrow ? want : Math.min(2, want);
  const fs = rowCapFs(narrow);
  const scale = Math.max(1, (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16);
  el.style.setProperty('--cap-lines', String(lines || DEFAULT_CAPTION));
  el.style.setProperty('--cap-fs', fs + 'rem');
  return shelfSizes({ viewW: w, viewH: h, scale, capPx: captionPx(lines, scale, fs) });
}

// ---- Yatay "program/kanal kutusu" (.lc): logo alanı + altında iki satır (başlık, alt başlık); isteğe bağlı rozet, ilerleme çubuğu ve favori yıldızı.
// Canlı TV, Bugün TV'de, Spor gibi sayfalar aynı kutuyu paylaşır. Ad alanı yüksekliği ölçülür (CSS: --lc-cap, --lc-fs), kutu taşmaz.
export const LC_RATIO = 0.62; // kutu yüksekliği/genişliği (logo alanı); ad alanı bunun altına eklenir
export const LC_SIZE = { ratio: LC_RATIO, across: { narrow: 2.6, wide: 5.6 }, minW: 124, maxW: 250 };
// lines: ad alanındaki satır sayısı (2: başlık + alt başlık; 3: başlık 2 satıra kadar uzar — program adları uzundur)
export function lcSetup(el, narrow, lines = 2) {
  const fs = rowCapFs(narrow);
  const scale = Math.max(1, (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16);
  const px = captionPx(lines, scale, fs);
  el.style.setProperty('--lc-fs', fs + 'rem');
  el.style.setProperty('--lc-cap', px + 'px');
  return { px, scale };
}
export function lcSizes(el, w, h, lines = 2) {
  const { px, scale } = lcSetup(el, w < 700, lines);
  return shelfSizes({ viewW: w, viewH: h, scale, capPx: px, ...LC_SIZE });
}
// o: { attrs, logo (adres), logoAlt (yedek adresler: yüklenemezse sırayla), art (hazır html: logo yerine simge/küçük resim), name (logo yoksa baş harfleri), title, sub, pct (0–100 ya da null), badge (metin), fav (null | bool), cls, tl2 (başlık 2 satır) }
export function lcHtml(o) {
  const imgA = o.art != null ? '' : imgSrcAttrs([o.logo, ...(o.logoAlt || [])]);
  const logo = o.art != null ? o.art : imgA ? `<img ${imgA} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span>${esc(String(o.name || o.title || '?').slice(0, 2).toUpperCase())}</span>`;
  const fav = o.fav == null ? '' : `<button class="lc-fav${o.fav ? ' on' : ''}" data-fav tabindex="-1" aria-label="${o.fav ? 'Favoriden çıkar' : 'Favoriye ekle'}">${icon(o.fav ? 'star-on' : 'star')}</button>`;
  const bar = o.pct == null ? '' : `<div class="lc-bar"><i style="width:${Math.max(0, Math.min(100, Math.round(o.pct)))}%"></i></div>`;
  const badge = o.badge ? `<span class="lc-badge">${esc(o.badge)}</span>` : '';
  return `<div class="lc${o.tl2 ? ' lc-t2' : ''}${o.cls ? ' ' + o.cls : ''}" role="button" tabindex="0" ${o.attrs || ''}><div class="lc-art"><div class="lc-logo">${logo}</div>${badge}${fav}${bar}</div><div class="lc-cap"><b>${esc(o.title)}</b><small>${esc(o.sub || '')}</small></div></div>`;
}
