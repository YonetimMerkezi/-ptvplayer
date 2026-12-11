// Medya merkezi fotoğraf görüntüleyicisi. Yakınlaştırma ve fotoğraf değiştirme düğmeyle değil, hareketle yapılır: iki parmakla
// yakınlaştırma/uzaklaştırma, çift dokunuşla yakınlaştırma/sığdırma, yakınken sürükleme, yana kaydırarak önceki/sonraki.
// Araçlar: fotoğrafı döndürme, ekran yönü (otomatik/yatay/dikey), slayt gösterisi, bilgi, paylaşma, başka uygulamada açma,
// duvar kâğıdı yapma ve küçük resim şeridi. Tek dokunuş araçları gizler/gösterir.
// Kumanda (dokunma yok): ◀▶ önceki/sonraki (yakınken kaydırır), ▲ yakınlaştırır, ▼ araç çubuğuna iner, OK sığdırır, +/− ve P+/P− yakınlaştırır.

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 6;
export const DOUBLE_TAP_ZOOM = 2.5;
export const SLIDE_SECONDS = [3, 5, 10];

// Döndürmeyle birlikte ekrana sığan taban boyut (döndürülmemiş img'nin CSS genişliği/yüksekliği) ve ekranda kapladığı alan
export function fitSize(natW, natH, rot, W, H) {
  if (!(natW > 0 && natH > 0 && W > 0 && H > 0)) return { w: 0, h: 0, ow: 0, oh: 0 };
  const side = rot % 180 !== 0;
  const ow0 = side ? natH : natW; // ekranda görünen genişlik (döndürülmüş)
  const oh0 = side ? natW : natH;
  const k = Math.min(W / ow0, H / oh0);
  const ow = ow0 * k;
  const oh = oh0 * k;
  return { w: side ? oh : ow, h: side ? ow : oh, ow, oh };
}

// Kaydırma sınırı: büyütülmüş görüntü ekranı aştığı kadar kaydırılabilir; aşmıyorsa ortada kalır
export function clampPan(tx, ty, s, ow, oh, W, H) {
  const mx = Math.max(0, (ow * s - W) / 2);
  const my = Math.max(0, (oh * s - H) / 2);
  return { tx: Math.max(-mx, Math.min(mx, tx)), ty: Math.max(-my, Math.min(my, ty)) };
}

// (px, py) noktası (ekran ortasına göre) sabit kalacak biçimde yeni ölçeğe geçiş
export function zoomAt(st, s2, px, py) {
  const k = s2 / st.s;
  return { s: s2, tx: px - (px - st.tx) * k, ty: py - (py - st.ty) * k };
}

const pad = (n) => String(n).padStart(2, '0');
// EXIF tarihi "2024:05:01 14:22:10" → "01.05.2024 14:22"
export function exifDate(s) {
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/.exec(String(s || ''));
  return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` : '';
}
// Pozlama süresi (sn) → "1/125 sn" ya da "2 sn"
export function exposureText(sec) {
  if (!(sec > 0)) return '';
  if (sec >= 1) return (Math.round(sec * 10) / 10).toString().replace('.', ',') + ' sn';
  return '1/' + Math.round(1 / sec) + ' sn';
}
export function sizeText(bytes) {
  if (!(bytes > 0)) return '';
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  return (Math.round((bytes / 1048576) * 10) / 10).toString().replace('.', ',') + ' MB';
}
const dateText = (ms) => {
  if (!(ms > 0)) return '';
  const d = new Date(ms);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
// Bilgi paneli satırları: [ad, değer] (boş değerli satırlar atılır)
export function infoRows(row, info, nat) {
  const x = info || {};
  const w = x.w || (nat && nat.w) || 0;
  const h = x.h || (nat && nat.h) || 0;
  const mp = w && h ? Math.round((w * h) / 100000) / 10 : 0;
  const kamera = [x.make, x.model && x.make && String(x.model).toLowerCase().startsWith(String(x.make).toLowerCase()) ? '' : x.model].filter(Boolean).join(' ');
  const flash = x.flash == null || x.flash < 0 ? '' : x.flash & 1 ? 'Patladı' : 'Patlamadı';
  return [
    ['Ad', row.name || row.title || ''],
    ['Klasör', row.dir || ''],
    ['Çözünürlük', w && h ? `${w} × ${h}` + (mp >= 0.1 ? ` (${String(mp).replace('.', ',')} MP)` : '') : ''],
    ['Boyut', sizeText(row.size)],
    ['Çekim tarihi', exifDate(x.date)],
    ['Değiştirilme', dateText(row.mod)],
    ['Kamera', kamera],
    ['Diyafram', x.fnum > 0 ? 'f/' + String(Math.round(x.fnum * 10) / 10).replace('.', ',') : ''],
    ['Pozlama', exposureText(x.exp)],
    ['ISO', x.iso > 0 ? String(x.iso) : ''],
    ['Odak uzaklığı', x.focal > 0 ? String(Math.round(x.focal * 10) / 10).replace('.', ',') + ' mm' : ''],
    ['Flaş', flash],
  ].filter((r) => r[1]);
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// rows: [{ uri?, url?, name, title?, dir?, size?, mod?, mime? }]; srcOf(row, max) → görüntü adresi (data: ya da http)
// plugin: yerel eklenti (yoksa paylaş/duvar kâğıdı/ekran yönü/bilgi okuma gizlenir); thumbOf(row) → küçük resim (yerel dosyalarda)
export function openPhotoViewer({ rows, start = 0, srcOf, plugin = null, icon, pushLayer, popLayer, toast = () => {}, thumbOf = null, store = null, cleanName = (s) => s }) {
  let i = Math.max(0, Math.min(rows.length - 1, start));
  const local = (r) => !!(r && r.uri && plugin);
  const tv = document.documentElement.classList.contains('tv');
  const st = { s: 1, tx: 0, ty: 0, rot: 0 };
  let nat = { w: 0, h: 0 };
  let base = { w: 0, h: 0, ow: 0, oh: 0 };
  let hiFor = null; // yüksek çözünürlüklü sürümü yüklenen satır
  let slideT = 0;
  let orient = 'auto';
  let chromeOn = true;
  const slideSec = () => {
    const v = store ? Number(store.pref('lb.slideSec', 5)) : 5;
    return SLIDE_SECONDS.includes(v) ? v : 5;
  };

  const el = document.createElement('div');
  el.className = 'pv';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Fotoğraf görüntüleyici');
  const b = (v, ic, label, cls = '') => `<button class="pv-b${cls}" data-v="${v}" aria-label="${esc(label)}">${icon(ic)}</button>`;
  const t = (v, ic, label) => `<button class="pv-t" data-v="${v}" aria-label="${esc(label)}">${icon(ic)}<span>${esc(label)}</span></button>`;
  el.innerHTML =
    '<div class="pv-stage"><img class="pv-img" alt="" draggable="false"></div>' +
    '<div class="pv-msg" hidden></div><div class="pv-zoom" hidden></div><div class="pv-spin" hidden></div>' +
    '<div class="pv-top">' +
    b('close', 'back', 'Kapat') +
    '<div class="pv-title"><b></b><small></small></div>' +
    b('info', 'info', 'Bilgi') +
    (plugin ? b('share', 'share', 'Paylaş', ' pv-lo') : '') +
    b('more', 'dots', 'Diğer') +
    '</div>' +
    '<div class="pv-bot">' +
    (rows.length > 1 && thumbOf ? '<div class="pv-strip" role="list"></div>' : '') +
    '<div class="pv-tools">' +
    t('rotate', 'rotate', 'Döndür') +
    (plugin && !tv ? t('orient', 'screen-rot', 'Yön: Oto') : '') +
    (rows.length > 1 ? t('show', 'play', 'Slayt') : '') +
    '</div>' +
    (tv ? '<div class="pv-hint">▲ yakınlaştır · ◀▶ önceki/sonraki · ▼ araçlar · Geri kapatır</div>' : '') +
    '</div>' +
    '<div class="pv-panel" hidden></div>';
  document.body.appendChild(el);
  const stage = el.querySelector('.pv-stage');
  const img = el.querySelector('.pv-img');
  const msg = el.querySelector('.pv-msg');
  const zoomBadge = el.querySelector('.pv-zoom');
  const spin = el.querySelector('.pv-spin');
  const panel = el.querySelector('.pv-panel');
  const strip = el.querySelector('.pv-strip');
  const id = 'pv' + Date.now();

  // ---- yerleşim ----
  const box = () => ({ W: stage.clientWidth, H: stage.clientHeight });
  function layout(anim) {
    const { W, H } = box();
    base = fitSize(nat.w, nat.h, st.rot, W, H);
    const c = clampPan(st.tx, st.ty, st.s, base.ow, base.oh, W, H);
    st.tx = c.tx;
    st.ty = c.ty;
    img.style.width = base.w + 'px';
    img.style.height = base.h + 'px';
    img.style.marginLeft = -base.w / 2 + 'px';
    img.style.marginTop = -base.h / 2 + 'px';
    img.classList.toggle('pv-anim', !!anim);
    img.style.transform = `translate(${st.tx}px, ${st.ty}px) scale(${st.s}) rotate(${st.rot}deg)`;
    el.classList.toggle('pv-zoomed', st.s > 1.01);
    maybeHi();
  }
  let badgeT = 0;
  function badge() {
    zoomBadge.hidden = false;
    zoomBadge.textContent = '%' + Math.round(st.s * 100);
    clearTimeout(badgeT);
    badgeT = setTimeout(() => (zoomBadge.hidden = true), 900);
  }
  function setZoom(s2, px = 0, py = 0, anim = true) {
    const s = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, s2));
    Object.assign(st, zoomAt(st, s, px, py));
    if (s <= MIN_ZOOM + 0.001) Object.assign(st, { s: 1, tx: 0, ty: 0 });
    layout(anim);
    badge();
  }
  const fit = () => setZoom(1);
  // Parmaklar kalkınca: esneyen ölçek sınıra döner, kaydırma sınırlar içine çekilir
  function settle() {
    if (st.s < MIN_ZOOM || st.s > MAX_ZOOM) setZoom(st.s, 0, 0, true);
    else layout(true);
  }

  // Yakınlaştırınca ekrandaki boyut yüklenen görüntüyü aşarsa (yerel dosyada) daha ayrıntılı sürüm istenir
  async function maybeHi() {
    const r = rows[i];
    if (!local(r) || hiFor === r || st.s < 1.8) return;
    if (Math.max(base.w, base.h) * st.s * (window.devicePixelRatio || 1) <= Math.max(nat.w, nat.h) * 1.15) return;
    hiFor = r;
    try {
      const src = await srcOf(r, 4096);
      if (rows[i] !== r || !src) return;
      const pre = new Image();
      pre.onload = () => {
        if (rows[i] !== r) return;
        img.src = src; // boyut değişse de taban CSS boyutu aynı kalır (yalnız keskinlik artar)
      };
      pre.src = src;
    } catch (e) {
      // bellek yetmezse düşük çözünürlükte kalınır
    }
  }

  // ---- gösterim ----
  let loadNo = 0;
  async function show() {
    const r = rows[i];
    const no = ++loadNo;
    el.querySelector('.pv-title b').textContent = r.title || cleanName(r.name || '');
    el.querySelector('.pv-title small').textContent = rows.length > 1 ? `${i + 1} / ${rows.length}` : '';
    Object.assign(st, { s: 1, tx: 0, ty: 0 });
    hiFor = null;
    msg.hidden = true;
    spin.hidden = false;
    img.classList.add('pv-loading');
    el.querySelectorAll('.pv-lo').forEach((x) => (x.hidden = !local(r)));
    markStrip();
    if (!panel.hidden && panel.dataset.k === 'info') infoPanel();
    try {
      const src = await srcOf(r, 1800);
      if (no !== loadNo) return;
      await new Promise((ok, bad) => {
        const pre = new Image();
        pre.onload = () => ok(pre);
        pre.onerror = bad;
        pre.src = src;
      }).then((pre) => {
        if (no !== loadNo) return;
        nat = { w: pre.naturalWidth, h: pre.naturalHeight };
        img.src = src;
        img.classList.remove('pv-loading');
        spin.hidden = true;
        layout(false);
      });
    } catch (e) {
      if (no !== loadNo) return;
      spin.hidden = true;
      img.classList.remove('pv-loading');
      img.removeAttribute('src');
      msg.hidden = false;
      msg.textContent = 'Fotoğraf açılamadı';
    }
  }
  const go = (d) => {
    if (rows.length < 2) return;
    i = (i + d + rows.length) % rows.length;
    show();
  };

  // ---- araçlar ----
  function chrome(on) {
    chromeOn = on;
    el.classList.toggle('pv-bare', !on);
  }
  function stopSlide() {
    clearInterval(slideT);
    slideT = 0;
    const s = el.querySelector('[data-v="show"]');
    if (s) s.innerHTML = icon('play') + '<span>Slayt</span>';
  }
  function startSlide() {
    clearInterval(slideT);
    slideT = setInterval(() => go(1), slideSec() * 1000);
    const s = el.querySelector('[data-v="show"]');
    if (s) s.innerHTML = icon('pause') + '<span>Durdur</span>';
    chrome(false);
  }
  // Ekran yönü: Oto (telefonun dönmesine göre), Yatay, Dikey (kilitli)
  const ORIENT = { auto: ['Oto', { on: false }], land: ['Yatay', { on: true, landscape: true }], port: ['Dikey', { on: true, landscape: false }] };
  function setOrient(k) {
    orient = k;
    const o = el.querySelector('[data-v="orient"]');
    if (o) o.innerHTML = icon('screen-rot') + '<span>Yön: ' + ORIENT[k][0] + '</span>';
    if (plugin && plugin.setImmersive) plugin.setImmersive(ORIENT[k][1]).catch(() => {});
  }
  function closePanel() {
    panel.hidden = true;
    panel.dataset.k = '';
    panel.innerHTML = '';
  }
  async function infoPanel() {
    const r = rows[i];
    panel.dataset.k = 'info';
    panel.hidden = false;
    const draw = (info) =>
      (panel.innerHTML =
        '<div class="pv-ph"><b>Bilgi</b>' +
        `<button class="pv-b" data-v="panel-close" aria-label="Kapat">${icon('close')}</button></div>` +
        '<dl class="pv-dl">' +
        infoRows(r, info, nat)
          .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
          .join('') +
        '</dl>');
    draw(null);
    if (local(r) && plugin.libImageInfo) {
      const info = await plugin.libImageInfo({ uri: r.uri }).catch(() => null);
      if (rows[i] === r && panel.dataset.k === 'info') draw(info);
    }
    if (tv) focusIn(panel);
  }
  function morePanel() {
    const r = rows[i];
    panel.dataset.k = 'more';
    panel.hidden = false;
    const it = (v, ic, label, extra = '') => `<button class="pv-mi" data-v="${v}">${icon(ic)}<span>${esc(label)}</span>${extra}</button>`;
    panel.innerHTML =
      '<div class="pv-ph"><b>Diğer</b>' +
      `<button class="pv-b" data-v="panel-close" aria-label="Kapat">${icon('close')}</button></div>` +
      (local(r) ? it('wall', 'wallpaper', 'Duvar kâğıdı yap') + it('open', 'open', 'Başka uygulamada aç') : '') +
      (rows.length > 1 ? it('slidesec', 'timer', 'Slayt süresi', `<small>${slideSec()} sn</small>`) : '') +
      it('rotate', 'rotate', 'Döndür');
    if (tv) focusIn(panel);
  }
  function wallPanel() {
    panel.dataset.k = 'wall';
    panel.hidden = false;
    const it = (target, label) => `<button class="pv-mi" data-v="wallset" data-target="${target}">${icon('wallpaper')}<span>${esc(label)}</span></button>`;
    panel.innerHTML =
      '<div class="pv-ph"><b>Duvar kâğıdı yap</b>' +
      `<button class="pv-b" data-v="panel-close" aria-label="Kapat">${icon('close')}</button></div>` +
      it('home', 'Ana ekran') +
      it('lock', 'Kilit ekranı') +
      it('both', 'Ana ekran ve kilit ekranı');
    if (tv) focusIn(panel);
  }
  async function fileAction(action, target) {
    const r = rows[i];
    if (!local(r) || !plugin.libFileAction) return;
    try {
      await plugin.libFileAction({ uri: r.uri, mime: r.mime || 'image/*', action, target });
      if (action === 'wallpaper') toast('Duvar kâğıdı ayarlandı');
    } catch (e) {
      toast(String((e && e.message) || e || 'İşlem yapılamadı'), 3500);
    }
  }
  function act(v, btn) {
    if (btn && panel.contains(btn) && v === 'rotate') closePanel(); // Diğer menüsünden seçilince menü kapanır
    if (v === 'close') return popLayer(id);
    if (v === 'rotate') {
      st.rot = (st.rot + 90) % 360;
      Object.assign(st, { s: 1, tx: 0, ty: 0 });
      return layout(true);
    }
    if (v === 'orient') return setOrient(orient === 'auto' ? 'land' : orient === 'land' ? 'port' : 'auto');
    if (v === 'show') return slideT ? stopSlide() : startSlide();
    if (v === 'info') return panel.dataset.k === 'info' ? closePanel() : infoPanel();
    if (v === 'more') return panel.dataset.k === 'more' ? closePanel() : morePanel();
    if (v === 'panel-close') return closePanel();
    if (v === 'share') return fileAction('share');
    if (v === 'open') {
      closePanel();
      return fileAction('view');
    }
    if (v === 'wall') return wallPanel();
    if (v === 'wallset') {
      closePanel();
      return fileAction('wallpaper', btn.dataset.target || 'both');
    }
    if (v === 'slidesec') {
      const n = SLIDE_SECONDS[(SLIDE_SECONDS.indexOf(slideSec()) + 1) % SLIDE_SECONDS.length];
      if (store) store.setPref('lb.slideSec', n);
      const sm = btn.querySelector('small');
      if (sm) sm.textContent = n + ' sn';
      if (slideT) startSlide();
      return;
    }
    if (v === 'thumb') {
      i = Number(btn.dataset.i) || 0;
      return show();
    }
  }
  el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-v]');
    if (!btn || !el.contains(btn)) return;
    e.stopPropagation();
    act(btn.dataset.v, btn);
  });

  // ---- küçük resim şeridi (yalnız yerel dosyalarda resim yüklenir) ----
  if (strip) {
    strip.innerHTML = rows.map((r, k) => `<button class="pv-th" data-v="thumb" data-i="${k}" aria-label="${k + 1}"><span>${k + 1}</span></button>`).join('');
    const io =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            (es) =>
              es.forEach((en) => {
                if (!en.isIntersecting) return;
                const th = en.target;
                io.unobserve(th);
                const r = rows[Number(th.dataset.i)];
                if (!r || !r.uri) return;
                Promise.resolve(thumbOf({ uri: r.uri, kind: 'image' })).then((d) => {
                  if (d) th.style.backgroundImage = `url("${d}")`;
                });
              }),
            { root: strip, rootMargin: '0px 200px' }
          )
        : null;
    if (io) strip.querySelectorAll('.pv-th').forEach((th) => io.observe(th));
  }
  function markStrip() {
    if (!strip) return;
    const on = strip.querySelector('.pv-th.on');
    if (on) on.classList.remove('on');
    const cur = strip.children[i];
    if (!cur) return;
    cur.classList.add('on');
    const want = cur.offsetLeft - (strip.clientWidth - cur.offsetWidth) / 2;
    strip.scrollTo ? strip.scrollTo({ left: want, behavior: 'smooth' }) : (strip.scrollLeft = want);
  }

  // ---- dokunma: iki parmak yakınlaştırır, tek parmak yakınken sürükler, değilken yana kaydırınca fotoğraf değişir ----
  const pts = new Map();
  let g = null; // süren hareket
  let lastTap = 0;
  let tapT = 0;
  const rel = (x, y) => {
    const r = stage.getBoundingClientRect();
    return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 };
  };
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      stage.setPointerCapture(e.pointerId); // parmak sahneden çıksa da hareket izlenir
    } catch (err) {
      /* yoksay */
    }
    pts.set(e.pointerId, rel(e.clientX, e.clientY));
    const p = [...pts.values()];
    if (p.length === 2) {
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1;
      g = { kind: 'pinch', d0: d, s0: st.s, tx0: st.tx, ty0: st.ty, m0: { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 } };
    } else if (p.length === 1) {
      g = { kind: st.s > 1.01 ? 'pan' : 'swipe', p0: p[0], tx0: st.tx, ty0: st.ty, t0: Date.now(), moved: false };
    }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !g) return;
    pts.set(e.pointerId, rel(e.clientX, e.clientY));
    const p = [...pts.values()];
    const { W, H } = box();
    if (g.kind === 'pinch' && p.length >= 2) {
      const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1;
      const m = { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 };
      const s = Math.max(0.7, Math.min(MAX_ZOOM * 1.2, (g.s0 * d) / g.d0)); // sınır dışına biraz esner, bırakınca döner
      const q = { x: (g.m0.x - g.tx0) / g.s0, y: (g.m0.y - g.ty0) / g.s0 }; // parmakların altındaki görüntü noktası
      st.s = s;
      st.tx = m.x - q.x * s;
      st.ty = m.y - q.y * s;
      img.classList.remove('pv-anim');
      img.style.transform = `translate(${st.tx}px, ${st.ty}px) scale(${st.s}) rotate(${st.rot}deg)`;
      badge();
      return;
    }
    if (p.length !== 1) return;
    const dx = p[0].x - g.p0.x;
    const dy = p[0].y - g.p0.y;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) g.moved = true;
    if (g.kind === 'pan') {
      const c = clampPan(g.tx0 + dx, g.ty0 + dy, st.s, base.ow, base.oh, W, H);
      st.tx = c.tx;
      st.ty = c.ty;
      img.classList.remove('pv-anim');
      img.style.transform = `translate(${st.tx}px, ${st.ty}px) scale(${st.s}) rotate(${st.rot}deg)`;
    } else if (g.kind === 'swipe' && rows.length > 1 && Math.abs(dx) > Math.abs(dy)) {
      img.classList.remove('pv-anim');
      img.style.transform = `translate(${dx}px, 0px) scale(1) rotate(${st.rot}deg)`;
    }
  });
  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    const last = pts.get(e.pointerId);
    pts.delete(e.pointerId);
    if (!g) return;
    const { W } = box();
    if (g.kind === 'pinch') {
      if (pts.size === 1) {
        // bir parmak kaldı: kaydırmaya geçilir
        const p = [...pts.values()][0];
        g = { kind: st.s > 1.01 ? 'pan' : 'swipe', p0: p, tx0: st.tx, ty0: st.ty, t0: Date.now(), moved: true };
      } else {
        g = null;
        settle();
      }
      return;
    }
    if (pts.size) return;
    const dx = last.x - g.p0.x;
    const dy = last.y - g.p0.y;
    const kind = g.kind;
    const moved = g.moved;
    const dt = Date.now() - g.t0;
    g = null;
    if (kind === 'swipe' && moved) {
      if (rows.length > 1 && Math.abs(dx) > Math.abs(dy) && (Math.abs(dx) > W * 0.18 || (Math.abs(dx) > 40 && dt < 250))) return go(dx < 0 ? 1 : -1);
      return layout(true); // yerine döner
    }
    if (moved) return settle(); // sürükleme ya da iki parmağın biri önce kalktıysa: sınırlar içine çekilir
    // dokunuş: çift dokunuş yakınlaştırır/sığdırır, tek dokunuş araçları gizler/gösterir
    const now = Date.now();
    if (now - lastTap < 300) {
      clearTimeout(tapT);
      lastTap = 0;
      if (st.s > 1.01) fit();
      else setZoom(DOUBLE_TAP_ZOOM, last.x, last.y);
      return;
    }
    lastTap = now;
    tapT = setTimeout(() => {
      if (!panel.hidden) closePanel();
      else chrome(!chromeOn);
    }, 300);
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const p = rel(e.clientX, e.clientY);
      setZoom(st.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), p.x, p.y, false);
    },
    { passive: false }
  );
  const onResize = () => layout(false); // telefon döndürülünce ya da ekran yönü değişince yeniden sığdırılır
  window.addEventListener('resize', onResize);

  // ---- kumanda / klavye ----
  const bars = () => [el.querySelector('.pv-tools'), el.querySelector('.pv-top')].filter(Boolean);
  const visibleBtns = (root) => [...root.querySelectorAll('button')].filter((x) => !x.hidden && x.offsetParent !== null);
  function focusIn(root, k = 0) {
    const l = visibleBtns(root);
    if (l.length) l[Math.max(0, Math.min(l.length - 1, k))].focus();
  }
  function onKey(e) {
    const k = e.key;
    const a = document.activeElement;
    const inPanel = !panel.hidden && panel.contains(a);
    const bar = bars().find((x) => x.contains(a));
    let handled = true;
    if (k === 'Escape' || k === 'Backspace' || k === 'GoBack' || e.keyCode === 461) {
      if (!panel.hidden) closePanel();
      else if (bar) a.blur();
      else popLayer(id);
    } else if (inPanel && (k === 'ArrowUp' || k === 'ArrowDown')) {
      const l = visibleBtns(panel);
      const j = l.indexOf(a) + (k === 'ArrowDown' ? 1 : -1);
      if (l[j]) l[j].focus();
    } else if (inPanel && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      // panel içinde yatay hareket yok
    } else if (bar && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      const l = visibleBtns(bar);
      const j = l.indexOf(a) + (k === 'ArrowRight' ? 1 : -1);
      if (l[j]) l[j].focus();
    } else if (bar && (k === 'ArrowUp' || k === 'ArrowDown')) {
      const [tools, top] = bars();
      if (bar === tools && k === 'ArrowUp' && top) focusIn(top);
      else if (bar === top && k === 'ArrowDown' && tools) focusIn(tools);
      else a.blur(); // fotoğrafa dönülür
    } else if (bar || inPanel) {
      handled = false; // OK: odaktaki düğmeye basılır
    } else if (k === '+' || k === '=' || k === 'PageUp' || e.keyCode === 427) setZoom(st.s * 1.5);
    else if (k === '-' || k === 'PageDown' || e.keyCode === 428) setZoom(st.s / 1.5);
    else if (k === '0') fit();
    else if (k === 'r' || k === 'R') act('rotate');
    else if (st.s > 1.01 && k.indexOf('Arrow') === 0) {
      const step = 80;
      const { W, H } = box();
      const c = clampPan(st.tx + (k === 'ArrowLeft' ? step : k === 'ArrowRight' ? -step : 0), st.ty + (k === 'ArrowUp' ? step : k === 'ArrowDown' ? -step : 0), st.s, base.ow, base.oh, W, H);
      st.tx = c.tx;
      st.ty = c.ty;
      layout(true);
    } else if (st.s > 1.01 && k === 'Enter') fit();
    else if (k === 'ArrowRight') go(1);
    else if (k === 'ArrowLeft') go(-1);
    else if (k === 'ArrowUp') setZoom(st.s * 1.5);
    else if (k === 'ArrowDown') {
      chrome(true);
      const tools = el.querySelector('.pv-tools');
      if (tools) focusIn(tools);
    } else if (k === 'Enter' || k === ' ') chrome(!chromeOn);
    else handled = false;
    if (!handled) return;
    e.preventDefault();
    e.stopPropagation();
  }

  function close() {
    stopSlide();
    clearTimeout(tapT);
    clearTimeout(badgeT);
    loadNo++;
    if (orient !== 'auto' && plugin && plugin.setImmersive) plugin.setImmersive({ on: false }).catch(() => {}); // ekran yönü serbest kalır
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
    el.remove();
  }
  document.addEventListener('keydown', onKey, true);
  pushLayer(id, close);
  show();
  return { close: () => popLayer(id) };
}
