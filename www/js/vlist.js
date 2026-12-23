// Sanal liste/ızgara: yalnız görünen satırlar DOM'da tutulur (on binlerce öğe için).

// Saf hesap: hangi satırlar çizilmeli?
export function visibleRows({ scrollTop, viewH, rowH, count, cols = 1, overscan = 4 }) {
  const rows = Math.ceil(count / cols);
  const first = Math.max(0, Math.floor(scrollTop / rowH) - overscan);
  const last = Math.min(rows - 1, Math.ceil((scrollTop + viewH) / rowH) + overscan);
  return { first, last, rows, total: rows * rowH };
}

// Görünen alanın üstünde ve altında hazır tutulan satır: yaklaşık bir ekran boyu, en çok 4. Alçak satırlı listede 4 satırdır;
// afiş ızgarasında (ekranda 1-2 satır) 4 satır onlarca fazladan afiş demekti.
export const overscanFor = (viewH, rowH) => Math.max(1, Math.min(4, Math.round(viewH / Math.max(1, rowH)) || 1));

// Kaydırma animasyonunda iki kare arası bu kadar açıldıysa cihaz yetişemiyordur
export const SLOW_FRAME_MS = 34;
export const slowFrame = (prev, now) => prev > 0 && now - prev > SLOW_FRAME_MS;

export class VirtualList {
  // opts: rowH, minCellW (ızgara için), cellH, render(item, index) -> html, onTap(index, ev), gap,
  //       pad (üstte ve altta boşluk, px: ilk/son satırdaki kutunun odak halkası kırpılmasın),
  //       fitRow (ızgara: bir satır görünüme sığmıyorsa sütun artırılır; alçak ekranda kutu ekran dışına taşmasın),
  //       snapRow (kumandada odaktaki satır görünümün üstüne oturur; üstte yarım satır kalmaz),
  //       onLongPress(index, ev, el) (isteğe bağlı: uzun basma / sağ tık / Menü tuşu)
  constructor(el, opts) {
    this.el = el;
    this.o = { gap: 0, pad: 0, ...opts };
    this.items = [];
    this.cols = 1;
    this._raf = 0;
    this._rows = new Map(); // satır no → { el, sig, cells } — DOM yeniden kullanılır, yalnız değişen parça güncellenir
    this._tw = 0; // yumuşak kaydırma çerçevesi
    this._goal = 0;
    el.classList.add('vl');
    el.innerHTML = '<div class="vl-sizer"></div><div class="vl-win"></div>';
    this.sizer = el.firstChild;
    this.win = el.lastChild;
    this._onScroll = () => this._schedule();
    el.addEventListener('scroll', this._onScroll, { passive: true });
    this._onUser = () => this._stopTween();
    el.addEventListener('wheel', this._onUser, { passive: true });
    el.addEventListener('touchstart', this._onUser, { passive: true });
    this._ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.layout()) : null;
    if (this._ro) this._ro.observe(el);
    this._onKey = (ev) => this._key(ev);
    this._onClick = (ev) => {
      if (this._lpFired) {
        this._lpFired = false; // uzun basmadan sonra gelen tıklama işlenmez
        return;
      }
      const t = ev.target.closest('[data-i]');
      if (t && this.el.contains(t)) this.o.onTap(Number(t.dataset.i), ev, t);
    };
    el.addEventListener('keydown', this._onKey);
    el.addEventListener('click', this._onClick);
    this._lp = { timer: 0, x: 0, y: 0 };
    this._lpFired = false;
    this._lpCancel = () => {
      clearTimeout(this._lp.timer);
      this._lp.timer = 0;
    };
    this._onDown = (ev) => {
      this._lpFired = false;
      if (!this.o.onLongPress || (ev.button != null && ev.button > 0)) return;
      const t = ev.target.closest('[data-i]');
      if (!t || ev.target.closest('button')) return;
      this._lp.x = ev.clientX;
      this._lp.y = ev.clientY;
      this._lpCancel();
      this._lp.timer = setTimeout(() => {
        this._lp.timer = 0;
        this._lpFired = true;
        this.o.onLongPress(Number(t.dataset.i), ev, t);
      }, 550);
    };
    this._onMove = (ev) => {
      if (this._lp.timer && Math.hypot(ev.clientX - this._lp.x, ev.clientY - this._lp.y) > 10) this._lpCancel();
    };
    this._onCtx = (ev) => {
      if (this.o.onLongPress && ev.target.closest('[data-i]')) ev.preventDefault();
    };
    if (opts.onLongPress) {
      el.addEventListener('pointerdown', this._onDown);
      el.addEventListener('pointermove', this._onMove);
      el.addEventListener('pointerup', this._lpCancel);
      el.addEventListener('pointercancel', this._lpCancel);
      el.addEventListener('contextmenu', this._onCtx);
      el.dataset.lp = ''; // kumanda: bu listenin kutularında Tamam basılı tutulabilir (dpad.js canHold)
    }
  }

  setItems(items, keepScroll = false) {
    this.items = items;
    if (!keepScroll) this.el.scrollTop = 0;
    this.layout();
  }

  layout() {
    const w = this.el.clientWidth;
    if (this.o.minCellW) this.cols = Math.max(1, Math.floor((w + this.o.gap) / (this.o.minCellW + this.o.gap)));
    if (this.o.minCellW && this.o.fitRow) {
      const room = (this.el.clientHeight || 0) - 2 * this.o.pad;
      while (room > 0 && this.cols < 24 && this.o.cellH(w, this.cols) > room) this.cols++;
    }
    this.rowH = this.o.minCellW ? this.o.cellH(w, this.cols) + this.o.gap : this.o.rowH;
    this.cellW = this.o.minCellW ? (w - this.o.gap * (this.cols - 1)) / this.cols : w;
    this.draw();
  }

  _schedule() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      this.draw(true);
    });
  }

  // scrolling: yalnız kaydırma; ekrandaki satırların içeriği değişmemiştir, yeniden üretilmez (her karede görünen bütün kutuların HTML'i kuruluyordu).
  // Yalnız görünen aralığı günceller: aynı satır/hücre HTML'i değişmediyse DOM'a dokunulmaz (görsel yeniden yüklenmez,
  // odak ve yer korunur); kaydırınca yalnız giren satırlar eklenir, çıkanlar silinir. Titreme/yanıp sönme böylece olmaz.
  draw(scrolling = false) {
    const pad = this.o.pad;
    const viewH = this.el.clientHeight || 600;
    const v = visibleRows({ scrollTop: Math.max(0, this.el.scrollTop - pad), viewH, rowH: this.rowH, count: this.items.length, cols: this.cols, overscan: overscanFor(viewH, this.rowH) });
    this.sizer.style.height = (this.items.length ? v.total + 2 * pad : 0) + 'px';
    if (!this.items.length) {
      this.win.textContent = '';
      this._rows.clear();
      return;
    }
    const act = document.activeElement;
    const focused = this.win.contains(act) && act.dataset ? act.dataset.i : null;
    let changed = false;
    for (const [r, o] of this._rows) {
      if (r >= v.first && r <= v.last) continue;
      o.el.remove();
      this._rows.delete(r);
      changed = true;
    }
    const grid = !!this.o.minCellW;
    for (let r = v.first; r <= v.last; r++) {
      if (scrolling && this._rows.has(r)) continue;
      const cells = [];
      for (let c = 0; c < this.cols; c++) {
        const i = r * this.cols + c;
        if (i >= this.items.length) break;
        cells.push(this.o.render(this.items[i], i));
      }
      const style = `top:${pad + r * this.rowH}px;height:${this.rowH - this.o.gap}px` + (grid ? `;grid-template-columns:repeat(${this.cols},1fr);gap:${this.o.gap}px` : '');
      const old = this._rows.get(r);
      if (old && old.sig === style && old.cells.length === cells.length) {
        // aynı satır: yalnız değişen hücreleri değiştir
        for (let c = 0; c < cells.length; c++) {
          if (old.cells[c] === cells[c]) continue;
          const t = document.createElement('template');
          t.innerHTML = cells[c];
          if (t.content.children.length !== 1 || old.el.children.length !== cells.length) {
            old.sig = ''; // beklenmedik yapı: satırı baştan kur
            break;
          }
          old.el.children[c].replaceWith(t.content.firstElementChild);
          old.cells[c] = cells[c];
          changed = true;
        }
        if (old.sig === style) continue;
      }
      const el = document.createElement('div');
      el.className = grid ? 'vl-row vl-grid' : 'vl-row';
      el.setAttribute('style', style);
      el.innerHTML = cells.join('');
      if (old) old.el.replaceWith(el);
      else {
        let next = null;
        for (let q = r + 1; q <= v.last && !next; q++) next = this._rows.has(q) ? this._rows.get(q).el : null;
        this.win.insertBefore(el, next);
      }
      this._rows.set(r, { el, sig: style, cells });
      changed = true;
    }
    if (focused != null && !this.win.contains(document.activeElement)) {
      const t = this.win.querySelector(`[data-i="${focused}"]`);
      if (t) t.focus({ preventScroll: true });
    }
    if (changed) this.win.dispatchEvent(new CustomEvent('vl-draw', { bubbles: true }));
  }

  // Kumanda/klavye: oklarla satırlar arasında gezinme (görünmeyen satırı önce çizer).
  _key(ev) {
    const cur = ev.target.closest && ev.target.closest('[data-i]');
    if (!cur) return;
    const i = Number(cur.dataset.i);
    if (ev.key === 'ContextMenu' && this.o.onLongPress) {
      ev.preventDefault();
      this.o.onLongPress(i, ev, cur);
      return;
    }
    // Sağ/sol ok satır değiştirmez: satırın ucunda tuş kumandanın genel gezinmesine kalır (yandaki panel, sol menü); yoksa odak yerinde kalır
    const col = i % this.cols;
    const step = { ArrowDown: this.cols, ArrowUp: -this.cols, ArrowRight: this.cols > 1 && col < this.cols - 1 ? 1 : 0, ArrowLeft: this.cols > 1 && col > 0 ? -1 : 0 }[ev.key];
    if (!step) return;
    const n = i + step;
    if (n < 0 || n >= this.items.length) return;
    ev.preventDefault();
    this.focusIndex(n);
  }

  // Odağı n. öğeye taşır; satır görünümün dışına çıkıyorsa yalnız gerektiği kadar (komşu satır görünür kalacak biçimde)
  // ve yumuşakça kaydırır. Uzak atlamada doğrudan konumlanır.
  focusIndex(n) {
    const h = this.el.clientHeight || 600;
    const pad = this.o.pad;
    const top = pad + Math.floor(n / this.cols) * this.rowH;
    const cur = this._tw ? this._goal : this.el.scrollTop;
    // komşu satıra pay: görünüm bir satıra güç yetiriyorsa (alçak TV ekranı + büyük kutular) odaktaki satır halkasıyla birlikte tam görünür kalır
    const m = Math.max(0, Math.min(this.rowH, h / 4, (h - this.rowH) / 2));
    let to = cur;
    if (this.o.snapRow) to = top - pad;
    else if (top - m < cur) to = top - m;
    else if (top + this.rowH + m > cur + h) to = top + this.rowH + m - h;
    const max = Math.max(0, Math.ceil(this.items.length / this.cols) * this.rowH + 2 * pad - h);
    to = Math.min(max, Math.max(0, to));
    const find = () => this.win.querySelector(`[data-i="${n}"]`);
    this.draw();
    let t = find();
    if (!t || Math.abs(to - this.el.scrollTop) > h) {
      this._stopTween();
      this.el.scrollTop = to;
      this.draw();
      t = find();
    } else if (to !== cur) {
      this._tweenTo(to);
    }
    if (t) t.focus({ preventScroll: true });
  }

  // Shelves uyumu: liste yenilenirken kumandanın kaldığı öğe (kimliğiyle; listeden çıktıysa aynı sıradaki)
  where(el) {
    const t = el && el.closest && el.closest('[data-i]');
    if (!t || !this.win.contains(t)) return null;
    const i = Number(t.dataset.i);
    return { i, item: this.items[i] ? this.items[i].id : null };
  }

  cellAt(at) {
    if (!at || !this.items.length) return null;
    const k = at.item == null ? -1 : this.items.findIndex((x) => x.id === at.item);
    const i = k < 0 ? Math.min(at.i, this.items.length - 1) : k;
    const find = () => this.win.querySelector(`[data-i="${i}"]`);
    this.draw();
    if (!find()) {
      this.scrollToIndex(i);
      this.draw();
    }
    return find();
  }

  _stopTween() {
    if (this._tw) cancelAnimationFrame(this._tw);
    this._tw = 0;
  }

  _tweenTo(y) {
    this._stopTween();
    const from = this.el.scrollTop;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof requestAnimationFrame !== 'function' || Math.abs(y - from) < 1) {
      this.el.scrollTop = y;
      return;
    }
    this._goal = y;
    const t0 = performance.now();
    let prev = 0;
    const step = (now) => {
      const k = slowFrame(prev, now) ? 1 : Math.min(1, (now - t0) / 150); // cihaz kare yetiştiremiyorsa hedefe tek adımda gidilir 
      prev = now;
      this.el.scrollTop = from + (y - from) * (1 - Math.pow(1 - k, 3));
      this._tw = k < 1 ? requestAnimationFrame(step) : 0;
    };
    this._tw = requestAnimationFrame(step);
  }

  refreshRows() {
    this.draw();
  }

  scrollToIndex(i) {
    this._stopTween();
    const row = Math.floor(i / this.cols);
    this.el.scrollTop = Math.max(0, this.o.pad + row * this.rowH - this.el.clientHeight / 2 + this.rowH / 2);
  }

  destroy() {
    this._stopTween();
    this.el.removeEventListener('wheel', this._onUser);
    this.el.removeEventListener('touchstart', this._onUser);
    this.el.removeEventListener('scroll', this._onScroll);
    this.el.removeEventListener('keydown', this._onKey);
    this.el.removeEventListener('click', this._onClick);
    this._lpCancel();
    for (const [n, f] of [['pointerdown', this._onDown], ['pointermove', this._onMove], ['pointerup', this._lpCancel], ['pointercancel', this._lpCancel], ['contextmenu', this._onCtx]]) {
      this.el.removeEventListener(n, f);
    }
    delete this.el.dataset.lp;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    if (this._ro) this._ro.disconnect();
  }
}
