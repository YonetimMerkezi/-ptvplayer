// Vitrinli satırlar: her kategori yatayda kayan tek bir şerittir; satırlar dikeyde pencerelenir (yalnız görünenler DOM'da).
// Gezinme kuralları ve ölçüler saf işlevlerdir (test edilir); Shelves sınıfı DOM, kumanda tuşları ve odak hatırlamayı yönetir.
import { visibleRows, slowFrame } from './vlist.js';

export const SHELF_CAP = 24; // satırda varsayılan en çok yapım sayısı; fazlası "Tümünü gör" kutusunda
// Ayarlar › Arayüz ve görünüm › Satırdaki yapım sayısı. Üst sınır 100: her satırın kutuları DOM'a tam çizilir, düşük bellekli TV'de binlercesi kaldırılmaz.
export const ROW_CAPS = [12, 24, 36, 48, 72, 100].map((n) => [n, String(n)]);
export const normalizeRowCap = (v) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return ROW_CAPS.some(([x]) => x === n) ? n : SHELF_CAP;
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Ekran ölçüsüne göre kutu ve satır ölçüleri. capPx: kutudaki ad alanı yüksekliği.
// Satır, görünümün ~%80'i kadardır: bir satır tam görünür, altındaki satırın başlığı ve afişinin üst ucu görünür kalır (sıranın ne olduğu belli olur).
// Alçak görünümde (960×540 TV'de vitrinin altı) başlık/boşluk biraz daralır, en küçük kutu 72 px'e iner: satır yine görünümün %80'ini geçmez.
export const SHELF_LOW_H = 420;
export function shelfSizes({ viewW, viewH, scale = 1, capPx = 46, ratio = 1.5, across = null, minW = 0, maxW = 210 }) {
  const low = viewH < SHELF_LOW_H;
  const title = Math.round((low ? 30 : 34) * scale);
  const pad = Math.round((low ? 22 : 28) * scale); // şeridin üst+alt iç boşluğu: odak halkası ve büyüme kırpılmasın
  // telefon (dikey): ekranda ~3,3 kutu (dördüncüsü yarım görünür, kayacağı belli olur). Yatay telefonda (görünüm alçak ve geniş) kutu boyu yüksekliğe göre hesaplanır:
  // genişlikten bulunan boy ekrana sığmaz, tek satır bile görünmez.
  const narrow = viewW < 700 && viewH >= viewW * 0.7;
  // ratio: kutunun yüksekliği/genişliği (afiş 1,5; kanal kutusu yatay ~0,62). across: görünümde yan yana kutu sayısı { narrow, wide }.
  const per = across ? (narrow ? across.narrow : across.wide) : narrow ? 3.5 : 7.8;
  const byWidth = viewW / per;
  const byHeight = (viewH * 0.84 - title - pad - capPx) / ratio; // satır görünümün %84ü: altındaki satırın başlığı yine görünür
  const cw = Math.round(clamp(narrow ? byWidth : Math.min(byWidth, byHeight), Math.max(minW, low ? 72 : 84), maxW));
  const ch = Math.round(cw * ratio + capPx);
  return { cw, ch, title, pad, rowH: title + pad + ch };
}

// Oka göre sıradaki hücre. lenOf(i): i. satırdaki hücre sayısı. null: kumanda bu tuşu başka yere bıraksın (üstte satır yok).
// stay: kenarda, yer değişmez ama tuş yutulur (odak satırlardan kaçmasın).
export function nextCell(lenOf, rows, r, c, key) {
  if (key === 'ArrowRight') return c + 1 < lenOf(r) ? { r, c: c + 1 } : { r, c, stay: true };
  if (key === 'ArrowLeft') return c > 0 ? { r, c: c - 1 } : { r, c, stay: true };
  if (key === 'ArrowDown') return r + 1 < rows ? { r: r + 1, c: Math.min(c, lenOf(r + 1) - 1) } : { r, c, stay: true };
  if (key === 'ArrowUp') return r > 0 ? { r: r - 1, c: Math.min(c, lenOf(r - 1) - 1) } : null;
  return null;
}

// Yatay kaydırma: odaktaki kutu görünür kalsın, komşu kutudan biraz görünsün (kayacağı belli olur).
export function hTarget({ left, width, view, cur, max }) {
  const m = Math.min(width, view / 4);
  let to = cur;
  if (left - m < cur) to = left - m;
  else if (left + width + m > cur + view) to = left + width + m - view;
  return clamp(to, 0, Math.max(0, max));
}

const reduced = () => document.documentElement.hasAttribute('data-lite') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

// kaydırma yumuşatma: eleman başına tek canlı animasyon
function animate(el, prop, to, instant) {
  if (el.__tw) cancelAnimationFrame(el.__tw.raf);
  el.__tw = null;
  const from = el[prop];
  if (instant || reduced() || typeof requestAnimationFrame !== 'function' || Math.abs(to - from) < 1) {
    el[prop] = to;
    return;
  }
  const t0 = performance.now();
  const tw = { goal: to, raf: 0 };
  let prev = 0;
  const step = (now) => {
    // Cihaz kare yetiştiremiyorsa kaydırma sürdürülmez, hedefe tek adımda gidilir: yarım yamalak kayma takılma gibi görünür ve sıradaki tuşu bekletir
    const k = slowFrame(prev, now) ? 1 : Math.min(1, (now - t0) / 150);
    prev = now;
    el[prop] = from + (to - from) * (1 - Math.pow(1 - k, 3));
    tw.raf = k < 1 ? requestAnimationFrame(step) : 0;
    if (k >= 1) el.__tw = null;
  };
  el.__tw = tw;
  tw.raf = requestAnimationFrame(step);
}

// Satır kurulurken çizilecek kutu sayısı: görünenler + 2. Gerisinin yerini boşluk kutusu (.sh-gap) tutar; satırda ilerleyince ya da kaydırınca
// tamamlanır. Bir satırda 25 kutu varken ekranda ~8'i görünür: açılışta ve satır geçişinde çizilen kutu sayısı üçte bire iner.
export const CELL_GAP = 10; // .sh-strip boşluğu (app.css)
export const FILL_STEP = 12; // kumandayla ilerlerken bir seferde eklenen kutu
export function cellsToDraw({ len, viewW, cw, left = 0 }) {
  if (!(cw > 0) || !(viewW > 0)) return len;
  return Math.min(len, Math.ceil((left + viewW) / (cw + CELL_GAP)) + 2);
}

const TILE_SEL = '[data-more],[data-lock],[data-edit]';

export class Shelves {
  // opts: cap (satırdaki en çok yapım, ROW_CAPS), sizes(viewW, viewH) → shelfSizes sonucu, itemsOf(row) → öğe listesi (sıralı), titleHtml(row),
  //       renderCard(item, r, c) → html, renderTile(kind, row, r, c) → html (kind: more | lock | edit),
  //       onOpen(item, row, ev), onMore(row), onLock(row), onEdit(), onFocusItem(item, row), onLongPress(item, ev, el)
  constructor(el, opts) {
    this.el = el;
    this.o = opts;
    this.cap = normalizeRowCap(opts.cap);
    this.items = []; // satırlar: { id, name, count, locked?, edit? }
    this._rows = new Map(); // satır no → { el, id, html, n } (n: çizilmiş kutu sayısı)
    this._cache = new Map(); // satır kimliği → { top, total }
    this._h = new Map(); // satır kimliği → yatay kaydırma
    this._cur = null; // son odaklanan { id, c }
    this._raf = 0;
    this._al = 0; // odak sonrası satır hizalama karesi
    this.rowH = 300;
    el.classList.add('sh');
    el.innerHTML = '<div class="sh-sizer"></div><div class="sh-win"></div>';
    this.sizer = el.firstChild;
    this.win = el.lastChild;
    this._onScroll = () => this._schedule();
    el.addEventListener('scroll', this._onScroll, { passive: true });
    // Şeritlerin yatay kaydırması olaydan saklanır: satır kaldırılırken scrollLeft okumak her seferinde zorunlu yerleşim hesabı yaptırıyordu.
    this._onStrip = (ev) => this._stripScroll(ev.target);
    el.addEventListener('scroll', this._onStrip, { capture: true, passive: true });
    this._onKey = (ev) => this._key(ev);
    el.addEventListener('keydown', this._onKey);
    this._onClick = (ev) => this._click(ev);
    el.addEventListener('click', this._onClick);
    this._onFocusIn = (ev) => this._focusIn(ev);
    el.addEventListener('focusin', this._onFocusIn);
    this._ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.layout()) : null;
    if (this._ro) this._ro.observe(el);
    this._lp = { timer: 0, x: 0, y: 0 };
    this._lpFired = false;
    this._lpCancel = () => {
      clearTimeout(this._lp.timer);
      this._lp.timer = 0;
    };
    this._onDown = (ev) => {
      this._lpFired = false;
      if (!this.o.onLongPress || (ev.button != null && ev.button > 0)) return;
      const t = ev.target.closest('[data-r]');
      if (!t || t.matches(TILE_SEL)) return;
      this._lp.x = ev.clientX;
      this._lp.y = ev.clientY;
      this._lpCancel();
      this._lp.timer = setTimeout(() => {
        this._lp.timer = 0;
        const it = this._itemOf(t);
        if (!it) return;
        this._lpFired = true;
        this.o.onLongPress(it, ev, t);
      }, 550);
    };
    this._onMove = (ev) => {
      if (this._lp.timer && Math.hypot(ev.clientX - this._lp.x, ev.clientY - this._lp.y) > 10) this._lpCancel();
    };
    this._onCtx = (ev) => {
      if (this.o.onLongPress && ev.target.closest('[data-r]') && !ev.target.closest(TILE_SEL)) ev.preventDefault();
    };
    el.addEventListener('pointerdown', this._onDown);
    el.addEventListener('pointermove', this._onMove);
    el.addEventListener('pointerup', this._lpCancel);
    el.addEventListener('pointercancel', this._lpCancel);
    el.addEventListener('contextmenu', this._onCtx);
    if (this.o.onLongPress) el.dataset.lp = ''; // kumanda: bu listenin kutularında Tamam basılı tutulabilir (dpad.js canHold)
  }

  // ---- veri
  setItems(rows, keepScroll = false) {
    const focus = this._focusedCell();
    this.items = rows;
    this._cache.clear();
    this._topId = undefined;
    if (!keepScroll) {
      this.el.scrollTop = 0;
      const open = new Set([...this._rows.values()].map((o) => o.id));
      for (const id of [...this._h.keys()]) if (!open.has(id)) this._h.delete(id); // ekrandaki satırlar yatay yerini korur
    }
    this.win.textContent = '';
    this._rows.clear();
    this.layout();
    if (focus) this._refocus(focus);
  }

  // satırdaki hücreler: { top: öğeler, total, tile: 'more'|'lock'|'edit'|null, len }
  _cells(r) {
    const row = this.items[r];
    if (!row) return { top: [], total: 0, tile: null, len: 0 };
    if (row.edit) return { top: [], total: 0, tile: 'edit', len: 1 };
    if (row.locked) return { top: [], total: 0, tile: 'lock', len: 1 };
    let c = this._cache.get(row.id);
    if (!c) {
      const all = this.o.itemsOf(row) || [];
      c = { top: all.slice(0, this.cap), total: all.length };
      this._cache.set(row.id, c);
    }
    const tile = c.total > this.cap ? 'more' : null;
    return { top: c.top, total: c.total, tile, len: c.top.length + (tile ? 1 : 0) };
  }

  _itemOf(el) {
    if (!el || el.matches(TILE_SEL)) return null;
    return this._cells(Number(el.dataset.r)).top[Number(el.dataset.c)] || null;
  }

  itemAt(r, c) {
    return this._cells(r).top[c] || null;
  }

  firstItem() {
    for (let r = 0; r < this.items.length; r++) {
      const it = this._cells(r).top[0];
      if (it) return it;
    }
    return null;
  }

  // yalnız hesaplanmış (görünen) satırlara bakar: tüm kategorileri sıralamak gerekmez
  hasItem(id) {
    return !!this.findItem(id);
  }

  findItem(id) {
    for (const c of this._cache.values()) {
      const it = c.top.find((x) => x.id === id);
      if (it) return it;
    }
    return null;
  }

  // ---- çizim
  layout() {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h) return;
    const s = this.o.sizes(w, h);
    // ölçü aynıysa satırlar yerinde kalır (ilk ResizeObserver çağrısı kurulu satırları ve odağı bozmasın)
    const same = this.sz && this._rows.size && ['cw', 'ch', 'title', 'pad', 'rowH'].every((k) => this.sz[k] === s[k]);
    this.rowH = s.rowH;
    this.sz = s;
    this.viewW = w;
    if (same) return this.draw();
    const focus = this._focusedCell();
    const st = this.el.style;
    st.setProperty('--sh-w', s.cw + 'px');
    st.setProperty('--sh-h', s.ch + 'px');
    st.setProperty('--sh-title', s.title + 'px');
    st.setProperty('--sh-pad', s.pad + 'px');
    // ölçü değiştiyse satırlar yeni ölçüyle baştan kurulur
    this.win.textContent = '';
    this._rows.clear();
    this.draw();
    if (focus) this._refocus(focus);
  }

  _schedule() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      this.draw();
    });
  }

  _stripScroll(strip) {
    if (!strip || !strip.classList || !strip.classList.contains('sh-strip')) return;
    const r = Number(strip.parentElement.dataset.row);
    const o = this._rows.get(r);
    if (!o || !o.el.contains(strip)) return;
    const left = strip.scrollLeft;
    if (o.id != null) this._h.set(o.id, left);
    // parmakla/tekerlekle kaydırma: görünecek kutular boşluğa gelmeden eklenir
    this._fill(r, cellsToDraw({ len: Infinity, viewW: this.viewW, cw: this.sz && this.sz.cw, left }) + FILL_STEP / 2);
  }

  // r. satırda en az n kutu çizili olsun (eksikler boşluk kutusunun yerine eklenir)
  _fill(r, n) {
    const o = this._rows.get(r);
    if (!o) return;
    const len = this._cells(r).len;
    if (o.n >= len || o.n >= n) return;
    const to = Math.min(len, Math.max(n, o.n + FILL_STEP));
    const strip = o.el.querySelector('.sh-strip');
    const gap = strip.querySelector('.sh-gap');
    if (gap) gap.remove();
    strip.insertAdjacentHTML('beforeend', this._cellsHtml(r, o.n, to) + this._gapHtml(len - to));
    o.n = to;
    o.html = this._rowHtml(r, to);
  }

  _gapHtml(left) {
    return left > 0 && this.sz ? `<i class="sh-gap" style="width:${left * (this.sz.cw + CELL_GAP) - CELL_GAP}px"></i>` : '';
  }

  _cellsHtml(r, from, to) {
    const row = this.items[r];
    const cells = this._cells(r);
    if (cells.tile === 'edit' || cells.tile === 'lock') return from === 0 ? this.o.renderTile(cells.tile, row, r, 0) : '';
    let html = '';
    for (let c = from; c < Math.min(to, cells.top.length); c++) html += this.o.renderCard(cells.top[c], r, c);
    if (cells.tile === 'more' && to > cells.top.length) html += this.o.renderTile('more', { ...row, count: cells.total }, r, cells.top.length);
    return html;
  }

  // n: çizilecek kutu sayısı (gerisi boşluk)
  _rowHtml(r, n) {
    const row = this.items[r];
    const cells = this._cells(r);
    const html = this._cellsHtml(r, 0, n) + this._gapHtml(cells.len - n);
    const count = row.edit ? '' : `<small>${cells.total || row.count || ''}</small>`;
    return `<h3 class="sh-t">${this.o.titleHtml(row)}${count}</h3><div class="sh-strip">${html}</div>`;
  }

  _mount(r) {
    const row = this.items[r];
    if (!row || this._rows.has(r)) return;
    const el = document.createElement('section');
    el.className = 'sh-row';
    el.dataset.row = r;
    el.setAttribute('style', `top:${r * this.rowH}px;height:${this.rowH}px`);
    const saved = this._h.get(row.id);
    const n = cellsToDraw({ len: this._cells(r).len, viewW: this.viewW, cw: this.sz && this.sz.cw, left: saved || 0 });
    const html = this._rowHtml(r, n);
    el.innerHTML = html;
    let next = null;
    for (const [q, o] of this._rows) if (q > r && (!next || q < next.q)) next = { q, el: o.el };
    this.win.insertBefore(el, next ? next.el : null);
    if (saved) el.querySelector('.sh-strip').scrollLeft = saved;
    this._rows.set(r, { el, id: row.id, html, n }); // üretilen metin saklanır (innerHTML'i geri okumak her satır kurulumunda ek serileştirme demekti)
  }

  // En üstteki satırın ilk yapımı değişince haber verir (onTopItem): dokunmatikte odak olmadığından vitrin kaydırmayı izler.
  _top() {
    if (!this.o.onTopItem || !this.items.length) return;
    const r = clamp(Math.round(this.el.scrollTop / this.rowH), 0, this.items.length - 1);
    let it = null;
    for (let k = r; k < this.items.length && !it; k++) it = this._cells(k).top[0] || null;
    const id = it ? it.id : null;
    if (id === this._topId) return;
    this._topId = id;
    if (it) this.o.onTopItem(it, this.items[r]);
  }

  draw() {
    if (!this.rowH) return;
    this._top();
    const v = visibleRows({ scrollTop: this.el.scrollTop, viewH: this.el.clientHeight || 600, rowH: this.rowH, count: this.items.length, cols: 1,
      // Kumandada satır satır inilir ve sıradaki satır geçişte zaten kurulur: ekran dışında birer satır yeter. Parmakla hızlı kaydırmada ikişer.
      overscan: document.documentElement.classList.contains('kbd') ? 1 : 2 });
    this.sizer.style.height = v.total + 'px';
    const act = document.activeElement;
    const focus = this.win.contains(act) ? this._cellOf(act) : null;
    for (const [r, o] of this._rows) {
      if (r >= v.first && r <= v.last) continue;
      o.el.remove();
      this._rows.delete(r);
    }
    for (let r = v.first; r <= v.last; r++) this._mount(r);
    if (focus && !this.win.contains(document.activeElement)) this._refocus(focus);
  }

  // Beğeni/ilerleme gibi kart içeriği değişince görünen satırları günceller (kaydırma ve odak korunur)
  refreshRows() {
    const act = document.activeElement;
    const focus = this.win.contains(act) ? this._cellOf(act) : null;
    for (const [r, o] of [...this._rows]) {
      const html = this._rowHtml(r, o.n);
      if (html === o.html) continue;
      const strip = o.el.querySelector('.sh-strip');
      const left = strip.scrollLeft;
      o.el.innerHTML = html;
      o.el.querySelector('.sh-strip').scrollLeft = left;
      o.html = html;
    }
    if (focus && !this.win.contains(document.activeElement)) this._refocus(focus);
  }

  // ---- odak
  _cellOf(el) {
    const t = el && el.closest && el.closest('[data-r]');
    if (!t || !this.win.contains(t)) return null;
    const row = this.items[Number(t.dataset.r)];
    return row ? { id: row.id, c: Number(t.dataset.c) } : null;
  }

  _focusedCell() {
    const act = document.activeElement;
    return this.win.contains(act) ? this._cellOf(act) : null;
  }

  _refocus(cell) {
    const r = this.items.findIndex((x) => x.id === cell.id);
    if (r < 0) return;
    this._mount(r);
    const t = this._find(r, Math.min(cell.c, this._cells(r).len - 1));
    if (t) t.focus({ preventScroll: true });
  }

  _find(r, c) {
    const o = this._rows.get(r);
    if (!o) return null;
    this._fill(r, c + 3); // odaklanacak kutu ve sağındaki komşuları çizili olsun
    return o.el.querySelector(`[data-c="${c}"]`);
  }

  // r. satırın c. hücresine odak verir; satır üste oturur, kutu yatayda görünür kalır. hızlı: uzak atlamada anında konumlanır.
  focusCell(r, c) {
    if (r < 0 || r >= this.items.length) return false;
    const len = this._cells(r).len;
    if (!len) return false;
    c = clamp(c, 0, len - 1);
    const h = this.el.clientHeight || 400;
    const max = Math.max(0, this.items.length * this.rowH - h);
    const to = clamp(r * this.rowH, 0, max);
    const near = Math.abs(to - this.el.scrollTop) <= h * 1.5;
    if (!near) animate(this.el, 'scrollTop', to, true);
    this.draw();
    this._mount(r); // pencere dışındaysa yine de kur (uzak atlama dışında olmaz)
    const t = this._find(r, c);
    if (!t) return false;
    t.focus({ preventScroll: true });
    if (near && to !== this.el.scrollTop) animate(this.el, 'scrollTop', to, false);
    this._show(t);
    return true;
  }

  // kutu şeritte görünür kalsın
  _show(t) {
    const strip = t.parentElement;
    if (!strip || !strip.classList.contains('sh-strip')) return;
    const cur = strip.__tw ? strip.__tw.goal : strip.scrollLeft;
    const to = hTarget({ left: t.offsetLeft, width: t.offsetWidth, view: strip.clientWidth, cur, max: strip.scrollWidth - strip.clientWidth });
    if (Math.abs(to - cur) >= 1) animate(strip, 'scrollLeft', to, false);
  }

  // Liste yeniden kurulurken kumandanın kaldığı kutu: where(el) yerini söyler, cellAt(yer) yeni listedeki aynı yapımı (yoksa en yakın kutuyu) çizip döndürür.
  where(el) {
    const cell = this._cellOf(el);
    if (!cell) return null;
    const it = this._itemOf(el.closest('[data-r]'));
    return { ...cell, r: this.items.findIndex((x) => x.id === cell.id), item: it ? it.id : null };
  }

  cellAt(at) {
    if (!at || !this.items.length) return null;
    let r = this.items.findIndex((x) => x.id === at.id);
    if (r < 0) r = clamp(at.r, 0, this.items.length - 1);
    const { top, len } = this._cells(r);
    if (!len) return null;
    const i = at.item == null ? -1 : top.findIndex((x) => x.id === at.item);
    this.el.scrollTop = clamp(r * this.rowH, 0, Math.max(0, this.items.length * this.rowH - (this.el.clientHeight || 400)));
    this.draw();
    this._mount(r);
    const t = this._find(r, i < 0 ? Math.min(at.c, len - 1) : i);
    if (t) this._show(t);
    return t;
  }

  // VirtualList uyumu: i. satırın ilk (ya da son) hücresi
  focusIndex(i, last = false) {
    const row = this.items[i];
    if (!row) return false;
    return this.focusCell(i, last ? this._cells(i).len - 1 : 0);
  }

  scrollToIndex(i) {
    const h = this.el.clientHeight || 400;
    const max = Math.max(0, this.items.length * this.rowH - h);
    animate(this.el, 'scrollTop', clamp(i * this.rowH, 0, max), true);
    this.draw();
  }

  _focusIn(ev) {
    const t = ev.target.closest && ev.target.closest('[data-r]');
    if (!t || !this.win.contains(t)) return;
    const r = Number(t.dataset.r);
    this._show(t);
    this._alignSoon();
    const it = this._itemOf(t);
    if (it && this.o.onFocusItem) this.o.onFocusItem(it, this.items[r]);
  }

  // Kumandada odaktaki satır hep üste oturur: başlığı (kategori adı) görünür kalır. Odak dışarıdan geldiğinde (genel kumanda gezinmesi,
  // vitrin açılıp liste alanı küçüldüğünde yeniden kurulum) kaydırma yarım kalmasın diye bir sonraki karede düzeltilir; süren kaydırma varsa dokunulmaz.
  _alignSoon() {
    if (typeof requestAnimationFrame !== 'function' || !document.documentElement.classList.contains('kbd')) return;
    if (this._al) cancelAnimationFrame(this._al);
    this._al = requestAnimationFrame(() => {
      this._al = 0;
      if (this.el.__tw) return;
      const t = document.activeElement && document.activeElement.closest ? document.activeElement.closest('[data-r]') : null;
      if (!t || !this.win.contains(t)) return;
      const h = this.el.clientHeight || 400;
      const to = clamp(Number(t.dataset.r) * this.rowH, 0, Math.max(0, this.items.length * this.rowH - h));
      if (Math.abs(to - this.el.scrollTop) < 1) return;
      this.el.scrollTop = to;
      this.draw();
    });
  }

  _key(ev) {
    const t = ev.target.closest && ev.target.closest('[data-r]');
    if (!t || !this.win.contains(t)) return;
    const r = Number(t.dataset.r);
    const c = Number(t.dataset.c);
    if (ev.key === 'ContextMenu' && this.o.onLongPress) {
      const it = this._itemOf(t);
      if (it) {
        ev.preventDefault();
        this.o.onLongPress(it, ev, t);
      }
      return;
    }
    if (!/^Arrow(Left|Right|Up|Down)$/.test(ev.key) || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const n = nextCell((i) => this._cells(i).len, this.items.length, r, c, ev.key);
    if (!n) return; // üst satır yok: kumandanın genel gezinmesi üst çubuğa geçirir
    ev.preventDefault();
    if (!n.stay) this.focusCell(n.r, n.c);
  }

  _click(ev) {
    if (this._lpFired) {
      this._lpFired = false; // uzun basmadan sonra gelen tıklama işlenmez
      return;
    }
    const t = ev.target.closest && ev.target.closest('[data-r]');
    if (!t || !this.win.contains(t)) return;
    const row = this.items[Number(t.dataset.r)];
    if (!row) return;
    if (t.dataset.edit != null) return this.o.onEdit && this.o.onEdit();
    if (t.dataset.lock != null) return this.o.onLock && this.o.onLock(row);
    if (t.dataset.more != null) return this.o.onMore && this.o.onMore(row);
    const it = this._itemOf(t);
    if (it) this.o.onOpen(it, row, ev);
  }

  destroy() {
    this.el.removeEventListener('scroll', this._onScroll);
    this.el.removeEventListener('scroll', this._onStrip, { capture: true });
    this.el.removeEventListener('keydown', this._onKey);
    this.el.removeEventListener('click', this._onClick);
    this.el.removeEventListener('focusin', this._onFocusIn);
    this.el.removeEventListener('pointerdown', this._onDown);
    this.el.removeEventListener('pointermove', this._onMove);
    this.el.removeEventListener('pointerup', this._lpCancel);
    this.el.removeEventListener('pointercancel', this._lpCancel);
    this.el.removeEventListener('contextmenu', this._onCtx);
    delete this.el.dataset.lp;
    this._lpCancel();
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    if (this._al) cancelAnimationFrame(this._al);
    this._al = 0;
    if (this.el.__tw) cancelAnimationFrame(this.el.__tw.raf);
    if (this._ro) this._ro.disconnect();
  }
}
