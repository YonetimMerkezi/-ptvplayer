// TV kumandası / klavye ile gezinme: yön tuşları odağı en yakın öğeye taşır, Tamam öğeye dokunur.
// Saf hesap (pickNext) ayrı tutulur ve sahte dikdörtgenlerle test edilir; DOM yapıştırıcısı initDpad'dadır.

export const FOCUSABLE = 'button, [role="button"], [role="radio"], [tabindex], input, select, textarea, a[href]';
const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

// cur ve rects: { l, t, r, b } (piksel). Yönde en uygun adayın indeksini verir; yoksa -1.
// Kurallar (Android'in odak bulucusuna benzer):
//  - Aday yön doğrultusunda olmalı; kapsayıcının içindeki aday, kapsayıcıdan yalnız merkez karşılaştırmasıyla seçilir
//    (içinde düğmeleri olan kutu/kart/hücreden o düğmelere geçilebilsin).
//  - Sağ/sol: aynı satırdaki (dikeyde örtüşen) aday, daha yakın ama satır dışındaki adaya her zaman tercih edilir.
//  - Yukarı/aşağı: Android'in odak bulucusu gibi. Kaynakla yatayda örtüşen ("ışındaki") aday, ışın dışındakine ancak kendi yakın kenarı
//    ötekinin uzak kenarından yakınsa üstün gelir; aksi halde 13·(yön mesafesi)² + (merkez kayması)² küçük olan seçilir.
//    Böylece sağa yaslı seçici/düğme satırları, uzaktaki tam genişlik düğmenin gölgesinde kalıp atlanmaz.
//  - Satır dışı yatay adaylar: yön eksenindeki boşluk + dik eksendeki boşluk (ağırlıklı) + merkez kayması.
// Hedef, kaynağın dikey olarak tamamen ötesinde mi (aynı satırdaki komşu değil)?
export function beyond(r, cur, dir) {
  return dir === 'down' ? r.t >= cur.b - 2 : r.b <= cur.t + 2;
}

// Kaydırma alanını dir yönünde bir adım kaydırır (en çok yarım ekran); kaydıracak yer yoksa false.
export function scrollStep(sc, dir) {
  const horizontal = dir === 'left' || dir === 'right';
  const pos = horizontal ? sc.scrollLeft : sc.scrollTop;
  const size = horizontal ? sc.clientWidth : sc.clientHeight;
  const total = horizontal ? sc.scrollWidth : sc.scrollHeight;
  const forward = dir === 'down' || dir === 'right';
  const room = forward ? total - size - pos : pos;
  if (room <= 1) return false;
  const step = Math.min(room, Math.max(60, Math.round(size * 0.5)));
  if (horizontal) sc.scrollLeft += forward ? step : -step;
  else sc.scrollTop += forward ? step : -step;
  return true;
}

export function pickNext(cur, rects, dir) {
  const cx = (cur.l + cur.r) / 2;
  const cy = (cur.t + cur.b) / 2;
  const vertical = dir === 'up' || dir === 'down';
  let best = -1;
  let bestScore = Infinity;
  let bestC = null; // yalnız dikey hareket: en iyi adayın ölçüleri
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (r === cur) continue;
    const rx = (r.l + r.r) / 2;
    const ry = (r.t + r.b) / 2;
    const inside = r.l >= cur.l && r.r <= cur.r && r.t >= cur.t && r.b <= cur.b;
    let prim;
    let gap;
    let off;
    let far = 0; // yön eksenindeki uzak kenara uzaklık (dikey hareketin ışın karşılaştırması için)
    if (dir === 'right') {
      if (!(rx > cx && (inside || r.r > cur.r))) continue;
      prim = Math.max(0, r.l - cur.r);
      gap = Math.max(0, Math.max(cur.t, r.t) - Math.min(cur.b, r.b));
      off = Math.abs(ry - cy);
    } else if (dir === 'left') {
      if (!(rx < cx && (inside || r.l < cur.l))) continue;
      prim = Math.max(0, cur.l - r.r);
      gap = Math.max(0, Math.max(cur.t, r.t) - Math.min(cur.b, r.b));
      off = Math.abs(ry - cy);
    } else if (dir === 'down') {
      if (!(ry > cy && (inside || r.b > cur.b))) continue;
      prim = Math.max(0, r.t - cur.b);
      far = Math.max(0, r.b - cur.b);
      gap = Math.max(0, Math.max(cur.l, r.l) - Math.min(cur.r, r.r));
      off = Math.max(0, Math.abs(rx - cx) - (r.r - r.l) / 2); // kaynağın merkezine yatay uzaklık; hedefin kapladığı aralığın içindeyse 0
    } else {
      if (!(ry < cy && (inside || r.t < cur.t))) continue;
      prim = Math.max(0, cur.t - r.b);
      far = Math.max(0, cur.t - r.t);
      gap = Math.max(0, Math.max(cur.l, r.l) - Math.min(cur.r, r.r));
      off = Math.max(0, Math.abs(rx - cx) - (r.r - r.l) / 2);
    }
    if (vertical) {
      // Android'in odak bulucusu gibi: kaynağın altındaki/üstündeki "ışında" (yatayda örtüşen) aday, ışın dışındakine ancak ondan belirgin
      // yakınsa üstün gelir; ışın dışı aday daha yakınsa (ör. sağa yaslı seçici satırı, uzaktaki tam genişlik düğme yerine) o seçilir.
      const c = { beam: gap === 0, prim, far, w: 13 * prim * prim + off * off };
      const beats = (a, b) => a.beam && !b.beam && a.prim < b.far;
      if (!bestC || beats(c, bestC) || (!beats(bestC, c) && c.w < bestC.w)) {
        best = i;
        bestC = c;
      }
      continue;
    }
    const score = (gap > 0 ? 1e6 : 0) + prim + gap * 3 + off * 0.35;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}


// startInRail(): TV'de uygulama açılınca ilk odak içerik yerine üst menüde (bulunulan bölümün öğesinde) başlasın mı.
// menuBack(): Geri tuşu önce buna sorulur; true dönerse (odak menüye alındı) katman kapanmaz.
// rootBack(): gidilecek katman kalmadı (ana sayfa); çıkış onayı açıldıysa true.
// canHold(el): bu kutunun seçenek menüsü var mı (favori, klasör…). Varsa Tamam'ın kısa basışı tuş bırakılınca açar, basılı tutmak menüyü çıkarır.
// itemMenu(el): kutunun seçenek menüsünü açar (listelerin kendi Menü tuşu işleyicisi yoksa); açtıysa true.
// revealRail(): sol menü gizliyken (TiviMate tarzı: içerik tam ekran) içeriğin sol ucundan menüye çıkılmadan hemen önce çağrılır; menüyü açar.
// railEnter(el): sol menüdeki öğede sağ ok; true dönerse işi o yapmıştır (sayfaya geçip kategorilere odaklanır).
export function initDpad({ doc = document, win = window, topLayer = () => null, tv = false, startInRail = () => false, menuBack = () => false, rootBack = () => false, canHold = () => false, itemMenu = () => false, revealRail = () => {}, railEnter = () => false } = {}) {
  const root = doc.documentElement;
  const memory = new WeakMap(); // kapsam -> son odaklanan öğe (katman kapanınca oraya dönülür)
  let kbd = false;

  const setKbd = (on) => {
    if (kbd === on) return;
    kbd = on;
    root.classList.toggle('kbd', on);
  };
  let isTv = false;
  const isTextInput = (el) => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|url|email|tel|password|number)$/.test(el.type)));

  // TV'de kumandayla gezerken metin alanından geçmek ekran klavyesini açmasın: alan salt okunur kalır, Tamam'a (Enter) ya da dokunmaya basılınca
  // düzenlenir ve klavye açılır; odak alandan çıkınca yeniden salt okunur olur.
  const guardInput = (el) => {
    if (isTv && isTextInput(el) && !el.dataset.editing && !el.readOnly) {
      el.readOnly = true;
      el.dataset.tvRo = '1'; // salt okunurluğu bizim koyduğumuzu ayırt eder
    }
  };
  const ownRo = (el) => isTextInput(el) && !!el.dataset.tvRo && el.readOnly && !el.dataset.editing;
  const guardAll = () => {
    if (isTv) doc.querySelectorAll('input, textarea').forEach(guardInput);
  };
  let restarting = false;
  function beginEdit(el) {
    el.dataset.editing = '1';
    delete el.dataset.tvRo;
    el.readOnly = false;
    restarting = true;
    el.blur();
    el.focus(); // klavyeyi açar
    restarting = false;
    try {
      el.setSelectionRange(el.value.length, el.value.length);
    } catch {
      /* bazı alan türlerinde imleç ayarlanamaz */
    }
  }
  // TV kipi: odak halkası her zaman görünür, kenar boşlukları genişler (CSS html.tv)
  const setTv = (on) => {
    isTv = !!on;
    root.classList.toggle('tv', isTv);
    if (isTv) {
      setKbd(true);
      guardAll();
    } else {
      doc.querySelectorAll('[data-tv-ro]').forEach((el) => {
        el.readOnly = false;
        delete el.dataset.tvRo;
      });
    }
  };
  setTv(tv);

  // Şu an etkin kapsam: en üstteki alt sayfa/sayfa, tam ekran oynatıcının açık denetimleri ya da uygulama kabuğu.
  function scopeEl() {
    const lock = doc.getElementById('lock'); // şifre ekranı her şeyin üstünde: odak yalnız onun içinde gezer
    if (lock) return lock;
    const layers = doc.querySelectorAll('#sheets > .sheet-back, #sheets > .pg');
    const playing = doc.body.classList.contains('player-open');
    if (layers.length) {
      const top = layers[layers.length - 1];
      // Tam ekran oynatıcı açıkken altında kalan sayfa (ör. film ayrıntısı) kumandanın değildir: yalnız oynatıcının üstüne açılan katmanlar kapsam olur.
      if (!playing || top.classList.contains('over-player')) return top.classList.contains('sheet-back') ? top.querySelector('.sheet') || top : top;
    }
    if (playing) {
      const more = doc.querySelector('#pl-more-menu:not([hidden])'); // Diğer penceresi açıkken odak yalnız onun içinde gezer (Geri kapatır)
      if (more) return more;
      // Müzik/radyo çaları: liste ya da seçenekler açıkken odak onların içinde, değilse çaların düğmelerinde gezer
      const mp = doc.querySelector('#pl-mp:not([hidden])');
      if (mp) return mp.querySelector('.mz-sheet:not([hidden])') || mp.querySelector('.mz-menu:not([hidden])') || mp;
      const chp = doc.querySelector('#pl-chpanel:not([hidden])'); // iki seviyeli kanal paneli açıkken odak yalnız onun içinde gezer
      if (chp) return chp;
      const stats = doc.getElementById('pl-stats-box'); // yayın bilgisi penceresi denetimlerin dışındadır: odak içindeyse oklar yalnız onun içinde gezer
      if (stats && !stats.hidden && stats.contains(doc.activeElement)) return stats;
      const macp = doc.getElementById('pl-macp'); // maç paneli de denetimlerin dışındadır (#pl-ui'nin kardeşi): odak içindeyse oklar yalnız onun içinde gezer
      if (macp && !macp.hidden && macp.contains(doc.activeElement)) return macp;
      return doc.querySelector('#pl-ui.show');
    }
    return doc.getElementById('app');
  }

  // Bir tuş basışı boyunca öğe ölçüleri ve üst kapsayıcıların kaydırma durumu bir kez okunur: aynı basışta adaylar 3-5 kez baştan ölçülüyordu.
  // Odak değişince (alan kayar, yerleşim değişir) bırakılır; tuş dışında kullanılmaz.
  let measured = null; // { rects: Map<el, DOMRect>, boxes: Map<el, kaydırma bilgisi> }
  const boxOf = (el) => {
    if (!measured) return el.getBoundingClientRect();
    let b = measured.rects.get(el);
    if (!b) measured.rects.set(el, (b = el.getBoundingClientRect()));
    return b;
  };
  const rectOf = (el) => {
    const b = boxOf(el);
    return { l: b.left, t: b.top, r: b.right, b: b.bottom, el };
  };
  const clipOf = (p) => {
    let x = measured && measured.boxes.get(p);
    if (x) return x;
    const o = win.getComputedStyle(p);
    const cx = o.overflowX !== 'visible';
    const cy = o.overflowY !== 'visible';
    x = { cx, cy };
    if (cx || cy) {
      x.c = boxOf(p);
      x.sx = cx && /auto|scroll/.test(o.overflowX) && p.scrollWidth > p.clientWidth + 1;
      x.sy = cy && /auto|scroll/.test(o.overflowY) && p.scrollHeight > p.clientHeight + 1;
    }
    if (measured) measured.boxes.set(p, x);
    return x;
  };

  const visible = (el) => {
    if (el.disabled || el.hidden || el.closest('[hidden], [inert]')) return false;
    if (el.tagName === 'INPUT' && el.type === 'hidden') return false;
    const b = boxOf(el);
    if (b.width < 2 || b.height < 2) return false;
    return win.getComputedStyle(el).visibility !== 'hidden';
  };

  // Öğe şu an görünmese bile bir kaydırma alanını (ya da sayfayı) kaydırarak görünür kılınabiliyorsa ulaşılabilirdir: kumanda ona gidince alan kayar.
  // Kaydırılamayan bir kutu tarafından kırpılan (gizli) öğeler ulaşılamaz sayılır; yalnız başka aday kalmazsa son çare olarak denenirler.
  function reachable(el, scope) {
    const b = boxOf(el);
    const x = (b.left + b.right) / 2;
    const y = (b.top + b.bottom) / 2;
    const need = { x: x < 0 || x > win.innerWidth, y: y < 0 || y > win.innerHeight };
    const can = { x: false, y: false };
    for (let p = el.parentElement; p && p !== scope.parentElement; p = p.parentElement) {
      const { cx, cy, c, sx, sy } = clipOf(p);
      if (!cx && !cy) continue;
      const outX = cx && (x < c.left - 1 || x > c.right + 1);
      const outY = cy && (y < c.top - 1 || y > c.bottom + 1);
      if ((outX && !sx) || (outY && !sy)) return false;
      if (outX) need.x = true;
      if (outY) need.y = true;
      if (sx) can.x = true;
      if (sy) can.y = true;
    }
    const se = doc.scrollingElement || root;
    return (!need.x || can.x || se.scrollWidth > win.innerWidth + 1) && (!need.y || can.y || se.scrollHeight > win.innerHeight + 1);
  }

  // Öğenin en yakın dikey kaydırma alanı (kapsam içinde), yoksa null
  function scrollerOf(el, scope) {
    for (let p = el.parentElement; p && p !== scope.parentElement; p = p.parentElement) {
      if (/auto|scroll/.test(win.getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
    }
    return null;
  }

  const candidates = (scope) => [...scope.querySelectorAll(FOCUSABLE)].filter((el) => !el.matches('[tabindex="-1"]') && visible(el));

  // scrollIntoView bazı Android TV WebView sürümlerinde tüm üst kapsayıcıları birden kaydırabiliyor.
  // Yalnızca gerçekten kaydırılabilir üst kapsayıcıları, en yakından başlayarak düzelt.
  function revealInScrollParents(el, scope) {
    for (let p = el.parentElement; p && p !== scope.parentElement; p = p.parentElement) {
      const style = win.getComputedStyle(p);
      const canX = /auto|scroll/.test(style.overflowX) && p.scrollWidth > p.clientWidth + 1;
      const canY = /auto|scroll/.test(style.overflowY) && p.scrollHeight > p.clientHeight + 1;
      if (!canX && !canY) continue;
      const b = el.getBoundingClientRect();
      const c = p.getBoundingClientRect();
      const pad = 14;
      if (canX) {
        if (b.left < c.left + pad) p.scrollLeft -= c.left + pad - b.left;
        else if (b.right > c.right - pad) p.scrollLeft += b.right - (c.right - pad);
      }
      if (canY) {
        if (b.top < c.top + pad) p.scrollTop -= c.top + pad - b.top;
        else if (b.bottom > c.bottom - pad) p.scrollTop += b.bottom - (c.bottom - pad);
      }
    }
  }

  // Odak [data-reveal] bölümünün (başlık + kartlar) içindeyse, bölüm tam görünmüyorsa ya da altındaki bölümün başlığı ekranda değilse üst kenarı
  // kaydırma alanının başına hizalanır: başlık hep görünür, altındaki bölümün başlığı da ekranda kalır. İkisi de görünüyorsa sayfa kıpırdamaz.
  function revealSection(el, scope) {
    const sec = el.closest('[data-reveal]');
    if (!sec || !scope.contains(sec)) return;
    const sc = scrollerOf(sec, scope);
    if (!sc) return;
    const c = sc.getBoundingClientRect();
    const s = sec.getBoundingClientRect();
    const pad = 8;
    const b = el.getBoundingClientRect();
    const whole = s.top >= c.top + pad - 1 && s.bottom <= c.bottom - pad + 1;
    const cardIn = b.top >= c.top + pad && b.bottom <= c.bottom - pad;
    let nx = sec.nextElementSibling;
    while (nx && !nx.offsetHeight) nx = nx.nextElementSibling; // boş (gizli) bölümler atlanır
    const nextSeen = !nx || nx.getBoundingClientRect().top + 40 <= c.bottom; // altındaki bölümün başlığı görünüyor
    if (whole && cardIn && nextSeen) return;
    const delta = s.top - (c.top + pad);
    // Bölüm ekrandan uzunsa (ör. telefon dikeyinde alt alta dizilen "Ne izleyeceğine karar veremedin mi?" önerileri) başlığı üste
    // sabitlemek, revealInScrollParents'ın az önce görünür kıldığı odaktaki kartı yeniden ekran dışına itebilir: odaktaki kart zaten
    // görünüyorsa ve bu düzeltme onu dışarı çıkaracaksa dokunulmaz; başlığın görünmemesi, odağın kaybolmasından iyidir.
    if (cardIn && (b.top - delta < c.top + pad || b.bottom - delta > c.bottom - pad)) return;
    sc.scrollTop += delta;
  }

  function focusEl(el, scope) {
    measured = null;
    el.focus({ preventScroll: true });
    if (scope) {
      revealInScrollParents(el, scope);
      revealSection(el, scope);
      if (!el.closest('#rail')) memory.set(scope, el); // menü öğesi kapsamın "kaldığın yer" kaydı olmaz: menüden aşağı basınca içerikteki yere dönülür
    }
    railReveal(el);
  }
  // Üst menü yazılarıyla ekrana sığmayınca yatay kayar: odaklanan öğe (yanındaki öğeden bir parça da) görünür alana getirilir
  function railReveal(el) {
    const nav = el.closest && el.closest('.rail-nav');
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const pay = 40;
    const n = nav.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (r.left < n.left + pay) nav.scrollLeft -= n.left + pay - r.left;
    else if (r.right > n.right - pay) nav.scrollLeft += r.right - (n.right - pay);
  }

  function initialIn(scope) {
    const all = [...scope.querySelectorAll(FOCUSABLE)].filter((e) => !e.matches('[tabindex="-1"]'));
    const pref = all.find((e) => e.matches('[data-autofocus]') && visible(e));
    if (pref) return pref;
    // .nui-top: anasayfanın sağ üstündeki simgeler (mikrofon, arama, planlananlar, kumanda) giriş odağı olmaz; vitrin / ilk kart varken ilk ok onlara atlamasın
    // Yalnız bulunana kadar ölçülür: sayfadaki yüzlerce kutunun hepsini ölçmek her yeniden çizimde zorunlu yerleşim hesabıydı.
    const content = all.find((e) => !e.closest('[data-close], .pg-bar, .sheet-h, #bar, #tabs, #searchbar, #rail, .nui-top, #upd-note, #banner') && e.tagName !== 'INPUT' && e.tagName !== 'SELECT' && visible(e));
    return content || all.find(visible) || null;
  }

  // Yeni arayüzün üst menüsü (#rail) uygulama kabuğunun (#app) ve alt sayfaların (.pg) üstünde, kapsamın dışında durur; kumanda her ikisinden de menüye çıkar.
  const railOf = (scope) => {
    const inside = scope.querySelector('#rail');
    if (inside) return inside;
    const out = scope.id === 'app' || (scope.classList && scope.classList.contains('pg') && !scope.classList.contains('over-player')) ? doc.getElementById('rail') : null;
    return out && !out.hidden ? out : null;
  };

  // Menü dikey mi (TiviMate tarzı arayüzde ekranın solunda): yüksekliği genişliğinden belirgin büyükse
  const railVertical = (el) => {
    const r = el.getBoundingClientRect();
    return r.height > r.width * 1.5;
  };

  // Tek sütunlu uzun liste ([data-vlist], ör. TiviMate tarzında kategoriler): yukarı/aşağı komşu öğeye geçer. Genel arama sayfadaki bütün kutuları,
  // ekran dışında olduğu için çizilmeyen rehber satırlarını da ölçtürüyordu. Listenin ucunda genel kurallar geçerlidir.
  function stepInList(dir, cur, scope) {
    const box = (dir === 'up' || dir === 'down') && cur && cur.parentElement && cur.parentElement.matches('[data-vlist]') ? cur.parentElement : null;
    if (!box) return false;
    const step = dir === 'down' ? 'nextElementSibling' : 'previousElementSibling';
    let e = cur[step];
    while (e && !(e.matches(FOCUSABLE) && visible(e))) e = e[step];
    if (!e) return false;
    focusEl(e, scope);
    return true;
  }

  function move(dir, from) {
    measured = { rects: new Map(), boxes: new Map() };
    try {
      return moveFrom(dir, from);
    } finally {
      measured = null;
    }
  }

  function moveFrom(dir, from) {
    // Oynatıcı kilitliyken tek hedef kilit açma düğmesidir: oklar gizli denetimlere değil ona odaklar
    const unlock = doc.body.classList.contains('player-open') && doc.querySelector('#player.locked #pl-unlock:not([hidden])');
    if (unlock && !doc.getElementById('lock')) {
      if (doc.activeElement !== unlock) unlock.focus({ preventScroll: true });
      return true;
    }
    const scope = scopeEl();
    if (!scope) return false;
    const cur = from && (scope.contains(from) || (from.closest && from.closest('#rail') && railOf(scope))) ? from : null;
    if (stepInList(dir, cur, scope)) return true;
    let list = candidates(scope);
    const railEl = railOf(scope);
    if (railEl && !scope.contains(railEl)) list = list.concat(candidates(railEl));
    if (!list.length) return false;
    // Sol menü (TiviMate tarzı arayüz: menü dikey, ekranın solunda): menüdeyken yukarı/aşağı yalnız menü öğelerinde gezer, sağ ok içerikte kaldığın
    // yere döner; içerikteyken yön tuşları menüye girmez, yalnız içeriğin sol ucunda (solda başka öğe kalmayınca) sol ok menüye çıkar.
    const sideRail = !!cur && !!railEl && visible(railEl) && railVertical(railEl);
    if (sideRail && railEl.contains(cur)) {
      if (dir === 'up' || dir === 'down') {
        const items = list.filter((e) => e !== cur && railEl.contains(e));
        const i = pickNext(rectOf(cur), items.map(rectOf), dir);
        if (i >= 0) focusEl(items[i], scope);
        return true;
      }
      if (dir === 'right') {
        if (railEnter(cur)) return true;
        measured = null;
        const back = memory.get(scope);
        const to = back && back.isConnected && visible(back) && !railEl.contains(back) ? back : initialIn(scope);
        if (to && !railEl.contains(to)) focusEl(to, scope);
        return true;
      }
      return true; // menünün solunda bir şey yok
    }
    if (sideRail) list = list.filter((e) => !railEl.contains(e));
    // Üst menü ile içerik ayrı bölgelerdir: sağ/sol ok menüden içeriğe (ya da içerikten menüye) atlamaz
    const railBox = !sideRail && cur && railEl;
    if (railBox && (dir === 'left' || dir === 'right') && visible(railBox)) {
      // Ana sayfanın sağ üst simgeleri (mikrofon, arama, bildirim, kumanda) menünün yanı sayılır: menünün sağ ucundan ▶ ile geçilir
      const ustte = (e) => railBox.contains(e) || !!(e.closest && e.closest('.nui-top'));
      const inTop = ustte(cur);
      list = list.filter((e) => ustte(e) === inTop);
    }
    if (!cur) {
      const t = memory.get(scope);
      const first = t && t.isConnected && visible(t) ? t : initialIn(scope);
      if (!first) return false;
      focusEl(first, scope);
      return true;
    }
    const curRect = rectOf(cur);
    const pass = (arr) => {
      const rects = arr.map(rectOf);
      const i = pickNext(curRect, rects, dir);
      return i < 0 ? null : arr[i];
    };
    // Yeni arayüzün üst menüsü (#rail): menüdeyken aşağı ok içerikte kaldığın yere döner; içeriğin en üstünde yukarı ok menüye çıkar.
    const rail = railEl;
    const railOn = !sideRail && !!rail && visible(rail);
    // Sol menüye çıkış: menünün bulunulan bölüm öğesi (yoksa ilk öğesi) odaklanır
    const toSideRail = () => {
      revealRail();
      measured = null; // menü açıldı: ölçüler değişti
      const items = candidates(railEl);
      // menü açılış animasyonunun başında öğeler henüz dar olabilir (görünür sayılmaz): bulunulan bölümün öğesi yine de seçilir
      const on = items.find((e) => e.classList.contains('cur')) || items[0] || railEl.querySelector('.cur[tabindex], button.cur') || railEl.querySelector('button');
      if (on) focusEl(on, scope);
      return true;
    };
    // Üst menü → alt satırdaki araç düğmeleri (mikrofon, ara, sırala, kumanda…) → içerik. Menüden aşağı ok önce o satıra iner, tekrar aşağı listeye geçer;
    // listenin en üstünden yukarı ok önce vitrindeki düğmelere (Oynat, Fragman, Sesi aç), oradan araç satırına, sonra menüye çıkar.
    const toolRow = railOn ? list.filter((e) => !rail.contains(e) && e.closest && e.closest('.nui-top, #bar') && !e.closest('#searchbar')) : [];
    // Bildirim şeridi (yeni sürüm: Güncelle / kapat): araç satırıyla içerik arasında kendi basamağıdır; odağın kaldığı yer içerikte olsa da atlanmaz.
    const noteRow = railOn ? list.filter((e) => !rail.contains(e) && e.closest && e.closest('#upd-note, #banner')) : [];
    const strips = [toolRow, noteRow].filter((a) => a.length).sort((a, b) => rectOf(a[0]).t - rectOf(b[0]).t);
    const at = strips.findIndex((a) => a.includes(cur));
    const toStrip = (a) => {
      focusEl(a === noteRow ? a[0] : nearX(a), scope);
      return true;
    };
    const heroRow = railOn ? list.filter((e) => !rail.contains(e) && e.closest && e.closest('#hero') && !e.closest('.nui-top')) : [];
    const nearX = (arr) => {
      const x = (curRect.l + curRect.r) / 2;
      let best = arr[0];
      let bd = Infinity;
      for (const e of arr) {
        const r = rectOf(e);
        const d = Math.abs((r.l + r.r) / 2 - x);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      return best;
    };
    const railTo = () => {
      const items = list.filter((e) => rail.contains(e));
      const on = items.find((e) => e.classList.contains('cur')) || items[0];
      if (on) focusEl(on, scope);
      return true;
    };
    if (dir === 'down' && strips.length && rail.contains(cur)) return toStrip(strips[0]);
    if (dir === 'down' && at >= 0 && strips[at + 1]) return toStrip(strips[at + 1]);
    if (dir === 'up' && at >= 0) return at > 0 ? toStrip(strips[at - 1]) : railTo();
    if (railOn && dir === 'up' && heroRow.includes(cur)) {
      const above = pass(heroRow.filter((e) => e !== cur));
      if (above && beyond(rectOf(above), curRect, 'up')) focusEl(above, scope);
      else if (strips.length) return toStrip(strips[strips.length - 1]);
      else return railTo();
      return true;
    }
    if (railOn && dir === 'up' && !rail.contains(cur) && at < 0 && !heroRow.includes(cur) && heroRow.length) {
      // içerikteyken yukarı ok menüye ya da araç satırına atlamadan önce vitrin düğmelerine uğrar
      const up = pass(list.filter((e) => e !== cur && !e.contains(cur) && reachable(e, scope)));
      const over = !up || rail.contains(up) || strips.some((a) => a.includes(up));
      const hb = heroRow.filter((e) => rectOf(e).b <= curRect.t + 2);
      if (over && hb.length) {
        const play = hb.find((e) => e.classList.contains('hero-b-play')) || hb[hb.length - 1];
        focusEl(play, scope);
        return true;
      }
    }
    if (railOn && dir === 'down' && (rail.contains(cur) || at >= 0)) {
      // Hafızadaki "son odak" araç satırının kendisiyse (az önce menüden oraya inildiği için) yoksayılır; yoksa aşağı ok hep araç satırında sıkışıp kalırdı.
      const back = memory.get(scope);
      const inStrip = (e) => rail.contains(e) || strips.some((a) => a.includes(e));
      const to = back && back.isConnected && !inStrip(back) && visible(back) ? back : initialIn(scope);
      if (to && !inStrip(to)) focusEl(to, scope);
      return true;
    }
    // Menünün sağ ucunda ▶: ana sayfanın sağ üst simgelerine (mikrofon, arama, bildirim, kumanda) geçer; ilk simgede ◀ menüye döner
    const tools = railOn ? list.filter((e) => e.closest && e.closest('.nui-top')) : [];
    if (tools.length && dir === 'right' && rail.contains(cur)) {
      const items = list.filter((e) => rail.contains(e));
      if (cur === items[items.length - 1]) {
        focusEl(tools[0], scope);
        return true;
      }
    }
    if (tools.length && dir === 'left' && cur === tools[0]) {
      const items = list.filter((e) => rail.contains(e));
      if (items.length) focusEl(items[items.length - 1], scope);
      return true;
    }
    const toRail = () => {
      const items = list.filter((e) => rail.contains(e));
      const on = items.find((e) => e.classList.contains('cur')) || items[0];
      if (on) focusEl(on, scope);
      return true;
    };
    // [data-hrow] (ana ekran şeritleri, çip sıraları): sağ/sol yalnız o satırda gezer; satırın sonunda alt/üst satıra geçmez, odak yerinde kalır.
    if (dir === 'left' || dir === 'right') {
      const hrow = cur.closest('[data-hrow]');
      if (hrow && scope.contains(hrow)) {
        const next = pass(list.filter((e) => e !== cur && !e.contains(cur) && hrow.contains(e)));
        if (next) focusEl(next, scope);
        else if (sideRail && dir === 'left') return toSideRail(); // satırın başında sol ok: sol menü (yan şeritli arayüzde)
        return true;
      }
    }
    // Odaklanabilir bir satırın içinde odaklanabilir öğe varsa (program satırındaki ⋮ düğmesi gibi) sağ ok içeri girer; yoksa sağ ok alttaki satıra inerdi.
    if (dir === 'right') {
      const inner = list.find((e) => e !== cur && cur.contains(e) && reachable(e, scope));
      if (inner) {
        focusEl(inner, scope);
        return true;
      }
    }
    let target = null;
    if (dir === 'up' || dir === 'down') {
      // Odak bir kaydırma alanının içindeyse ve alan o yöne hâlâ kayabiliyorsa, alanın kendi (şimdilik görünmeyen) öğeleri alan dışındaki
      // uzak ama görünür düğmelere (başlıktaki kapat tuşu gibi) tercih edilir; yoksa kumanda içeriği atlayıp başlığa sıçrardı.
      const sc = scrollerOf(cur, scope);
      if (sc && (dir === 'down' ? sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1 : sc.scrollTop > 1)) {
        target = pass(list.filter((e) => e !== cur && sc.contains(e) && reachable(e, scope)));
      }
    }
    // Yaklaşım dışlamaları: odaktaki öğeyi içeren kapsayıcı (ör. içinde düğmeler olan satır) komşu düğmeye gitmeden önce seçilmez;
    // yoksa satırdaki göster/gizle düğmesinden sağa basınca kilit düğmesi atlanıp satırın kendisine dönülürdü.
    const notAncestor = (e) => e !== cur && !e.contains(cur);
    target = target || pass(list.filter((e) => notAncestor(e) && reachable(e, scope))) || pass(list.filter(notAncestor)) || pass(list.filter((e) => e !== cur && reachable(e, scope))) || pass(list.filter((e) => e !== cur));
    // Sağ/sol ok satır değiştirmez: hedef yalnız aynı hizadaki (dikeyde çakışan) öğedir; satırın ucunda alt/üst satıra sarılmaz, odak yerinde kalır
    // Alt satırdaki öğelere aşağı/yukarı okla gidilir.
    if (dir === 'left' || dir === 'right') {
      const sameRow = (e) => e !== cur && Math.min(rectOf(e).b, curRect.b) - Math.max(rectOf(e).t, curRect.t) > 2;
      if (!target || !sameRow(target)) {
        // İçteki öğeden (⋮ düğmesi) sol ok, onu içeren satıra döner.
        const outer = dir === 'left' ? list.filter((e) => e !== cur && e.contains(cur)).pop() : null;
        if (outer) {
          focusEl(outer, scope);
          return true;
        }
        if (sideRail && dir === 'left') return toSideRail(); // içeriğin sol ucu (solda aynı hizada öğe yok; ör. Puan durumu'nda ilk lig çipi, tablo satırı): sol menüye çıkılır
        return true;
      }
    }
    // Dikey harekette odağı taşıyacak yer yoksa (içerik uzun bir yazı ise) ya da hedef kaydırma alanının dışındaysa, alan hâlâ o yöne kayabiliyorsa alan kaydırılır;
    // odak aynı kalır. Böylece film konusu gibi uzun metin kumandayla aşağı okunabilir ve yukarı basınca en üste dönülür.
    if (dir === 'up' || dir === 'down') {
      const sc = scrollerOf(cur, scope);
      // Alanın dışındaki hedefe (vitrindeki "Fragmanı oynat" düğmesi, başlık) giderken alan yalnızca birkaç piksel kaymışsa (odak halkasını göstermek
      // için payı kadar), o kayma bir basış harcamasın: alan başa alınır ve odak aynı basışta hedefe geçer.
      if (sc && dir === 'up' && target && !sc.contains(target) && sc.scrollTop > 0 && sc.scrollTop <= 48) sc.scrollTop = 0;
      if (sc && (!target || !sc.contains(target) || !beyond(rectOf(target), curRect, dir)) && scrollStep(sc, dir)) return true;
    }
    if (!target && railOn && dir === 'up' && !rail.contains(cur)) return toRail(); // içeriğin en üstünde yukarı ok menüye çıkar
    if (!target) return false;
    if (dir === 'up' && noteRow.length && at < 0 && (rail.contains(target) || strips.some((x) => x.includes(target)))) return toStrip(strips[strips.length - 1]); // yana kaysa da şerit atlanmaz
    if (railOn && rail.contains(target) && !rail.contains(cur)) return toRail(); // menüye hangi öğeden girilirse girilsin odak bulunulan bölümün öğesine gelir
    focusEl(target, scope);
    return true;
  }

  const isText = (el) => el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|url|email|tel|password|number)$/.test(el.type));

  function onKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const dir = DIRS[e.key];
    if (dir) setKbd(true); // oku başka bileşen (ör. TV rehberi çizelgesi) işlese de kumanda kipi açılır, odak halkası görünür
    if (e.defaultPrevented) return;
    const el = doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : null;
    if (dir) {
      setKbd(true);
      if (el && isText(el) && (dir === 'left' || dir === 'right')) {
        // metin alanında imleç kenara gelmeden oklar imleci taşır
        const atStart = el.selectionStart === 0 && el.selectionEnd === 0;
        const atEnd = el.selectionStart === el.value.length && el.selectionEnd === el.value.length;
        if (!((dir === 'left' && atStart) || (dir === 'right' && atEnd))) return;
      }
      const isRange = !!el && el.tagName === 'INPUT' && el.type === 'range';
      if (isRange && (dir === 'left' || dir === 'right')) return;
      // ↑↓ kaydırıcının değerini oynatmasın (ilerleme çubuğunda film ileri-geri giderdi): odak komşu öğeye geçer, geçecek yer yoksa tuş yutulur
      // TV kumandasında boş yönde de varsayılan WebView kaydırmasını/odak kaçışını engelle.
      if (move(dir, el) || isRange || isTv) e.preventDefault();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && el) {
      setKbd(true);
      // yerel düğme/alan kendi Tamam davranışını bilir; role="button" gibi öğelere biz dokunuruz
      if (!/^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(el.tagName) && el.matches(FOCUSABLE)) {
        e.preventDefault();
        el.click();
      }
      return;
    }
    if (e.key === 'ContextMenu') {
      if (el && itemMenu(el)) e.preventDefault();
      return;
    }
    // Geri: Esc, tarayıcı/TV "geri" tuşu ve metin alanı dışında Backspace bir adım geri gider (Android geri tuşunu MainActivity işler)
    const back = e.key === 'Escape' || e.key === 'BrowserBack' || e.key === 'GoBack' || (e.key === 'Backspace' && !(el && isText(el)));
    if (back && menuBack()) {
      e.preventDefault(); // içerikteyken Geri: odak üst menüdeki bulunulan bölüme geçer (sayfa kapanmaz)
      return;
    }
    if (back && topLayer()) {
      e.preventDefault();
      win.history.back();
    } else if (back && e.key !== 'Backspace' && rootBack()) e.preventDefault(); // Geri tuşunu sayfaya ileten kumandalar: çıkmadan önce sorulur
  }

  // Tamam'ı basılı tutma: menüsü olan kutuda karar tuş bırakılınca verilir. Tuş basılıyken gelen her Enter tekrar sayılır (Android WebView
  // tekrarları "repeat" olarak işaretlemeyebilir) ve yutulur: açılan menünün ilk düğmesine kendiliğinden basılmaz.
  // Betikle gönderilen Enter (telefondaki kumanda) bırakma olayı üretmez: beklemeden eskisi gibi açar.
  const HOLD_MS = 550;
  const NO_UP_MS = 900; // bırakma olayı hiç gelmezse kısa basış sayılır
  let hold = null; // { el, t, fired, timer }
  const holdEl = (h) => {
    const el = h.el.isConnected ? h.el : doc.activeElement; // basılıyken satır yeniden çizildiyse odaktaki kopyası
    const scope = scopeEl();
    return el && scope && scope.contains(el) && canHold(el) ? el : null;
  };
  const endHold = (tap) => {
    const h = hold;
    hold = null;
    clearTimeout(h.timer);
    const el = tap && !h.fired ? holdEl(h) : null;
    if (el) el.click();
  };
  doc.addEventListener('keydown', (e) => {
    if (!e.isTrusted) return;
    if (e.key !== 'Enter') {
      if (hold) endHold(true); // Tamam bırakılmadan başka tuşa geçildi: basış geçerlidir
      return;
    }
    if (hold) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (hold.fired || win.performance.now() - hold.t < HOLD_MS) return;
      hold.fired = true;
      clearTimeout(hold.timer);
      const el = holdEl(hold);
      if (el) el.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true })); // Menü tuşuyla aynı yol
      return;
    }
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = doc.activeElement;
    if (!el || el === doc.body || !holdEl({ el })) return;
    e.preventDefault();
    setKbd(true);
    hold = { el, t: win.performance.now(), fired: false, timer: win.setTimeout(() => hold && endHold(true), NO_UP_MS) };
  }, true);
  doc.addEventListener('keyup', (e) => {
    if (!hold || e.key !== 'Enter') return;
    e.preventDefault();
    endHold(true);
  }, true);
  win.addEventListener('blur', () => hold && endHold(false));

  doc.addEventListener('keydown', onKey);
  doc.addEventListener('pointerdown', () => !isTv && setKbd(false), true);
  doc.addEventListener('focusin', (e) => {
    guardInput(e.target); // kod odak verdiyse (ör. arama açılınca) de klavye kendiliğinden açılmasın
    const scope = scopeEl();
    if (scope && scope.contains(e.target)) memory.set(scope, e.target);
  }, true);
  doc.addEventListener('focusout', (e) => {
    const el = e.target;
    if (!restarting && isTv && isTextInput(el) && el.dataset.editing) {
      delete el.dataset.editing;
      guardInput(el);
    }
  });
  // Tamam (Enter): salt okunur metin alanında düzenlemeyi başlatır. Yakalama aşamasında çalışır ki alanın kendi Enter işleyicisi (ör. "ekle") boş alanla tetiklenmesin.
  doc.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = doc.activeElement;
      if (isTv && el && ownRo(el)) {
        e.preventDefault();
        e.stopPropagation();
        beginEdit(el);
      }
    },
    true,
  );
  // dokunma/tıklama alanı açıkça seçmektir: düzenleme başlar
  doc.addEventListener('click', (e) => {
    const el = e.target;
    if (e.isTrusted && isTv && el && ownRo(el)) beginEdit(el);
  });

  // Ekran/katman değişince odak kaybolursa (öğe silindi) uygun yere taşı; dokunmatikte klavye açılmasın diye yalnız kumanda kipinde.
  let raf = 0;
  // Yerleşim kendiliğinden odak verdiği öğe: kullanıcı kıpırdamadıkça içerik geç dolarsa (dizi/film sayfası yüklenirken yalnız Geri düğmesi vardır) ilk içerik öğesine taşınır
  let landed = null;
  // Sayfa veri gelince odaktaki öğeyi yeniden çizerse (ör. Spor: gün çipleri) eski öğe DOM'dan düşer, yenisi odağı alır; bu kullanıcı kıpırdaması değildir.
  // Öğe, veri öznitelikleri/kimliğiyle tanınır (öznitelik ve kimliği olmayan öğe için tanıma yapılmaz).
  let landedSig = '';
  const sigOf = (el) => {
    const d = Object.entries(el.dataset || {}).filter(([k]) => k !== 'autofocus').map(([k, v]) => `${k}=${v}`).join('&');
    return el.id || d ? `${el.tagName}#${el.id}?${d}` : '';
  };
  const land = (el) => {
    landed = el;
    landedSig = el ? sigOf(el) : '';
  };
  doc.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') landed = null; }, true); // yön tuşu yer değiştirmezse (içerik yok) kıpırdama sayılmaz; Tamam/boşluk seçimdir
  doc.addEventListener('pointerdown', () => { landed = null; }, true);
  const ensure = () => {
    raf = 0;
    if (!kbd) return;
    const scope = scopeEl();
    if (!scope) return;
    const a = doc.activeElement;
    const rail = railOf(scope);
    if (landed && !landed.isConnected && landedSig && a && a.isConnected && sigOf(a) === landedSig) land(a); // yeniden çizim: aynı öğenin yeni kopyası
    if (landed && a !== landed) landed = null; // odak başka yere gitti: kullanıcı kıpırdadı
    if (landed && a === landed && a.isConnected && scope.contains(a)) {
      const better = initialIn(scope);
      if (better && better !== a && !(rail && rail.contains(better)) && visible(better)) {
        focusEl(better, scope);
        land(better);
      }
      return;
    }
    if (a && a !== doc.body && (scope.contains(a) || (rail || { contains: () => false }).contains(a)) && visible(a)) return; // alt sayfa açıkken menü şeridindeki odak da yerinde kalır
    const t = memory.get(scope);
    const kept = !!(t && t.isConnected && visible(t));
    if (!kept && !booted && startInRail() && focusRail()) return (booted = true); // açılış: odak üst menüde başlar
    booted = true;
    const target = kept ? t : initialIn(scope);
    if (target) {
      focusEl(target, scope);
      land(kept ? null : target); // kaldığın yere dönüş (kayıtlı odak) sayılmaz: yalnız "ilk öğe" ataması içerik gelince yenilenir
    }
  };
  let booted = false;
  // Odak üst menüde bulunulan bölümün öğesine (yoksa ilk öğeye) alınır; menü görünmüyorsa false
  function focusRail() {
    const scope = scopeEl();
    const rail = scope && railOf(scope);
    if (!rail || !visible(rail)) return false;
    const items = [...rail.querySelectorAll(FOCUSABLE)].filter((e) => visible(e));
    const on = items.find((e) => e.classList.contains('cur')) || items[0];
    if (!on) return false;
    focusEl(on, scope);
    return true;
  }
  const schedule = () => {
    if (!raf) raf = win.requestAnimationFrame(ensure);
  };
  const mo = new win.MutationObserver(() => {
    guardAll();
    schedule();
  });
  for (const id of ['app', 'sheets', 'player']) {
    const n = doc.getElementById(id);
    if (n) mo.observe(n, { childList: true, subtree: true });
  }
  doc.addEventListener('keydown', schedule, true);

  return {
    isKbd: () => kbd,
    focusRail,
    inRail: () => {
      const scope = scopeEl();
      const rail = scope && railOf(scope);
      return !!rail && rail.contains(doc.activeElement);
    },
    move,
    ensure,
    // Uygulama kabuğunda kumandanın kaldığı öğe (üstte pencere/sayfa varsa kapanınca dönülecek olan)
    kept: () => {
      const app = doc.getElementById('app');
      const a = doc.activeElement;
      return app ? (a && a !== doc.body && app.contains(a) ? a : memory.get(app) || null) : null;
    },
    keep: (el) => {
      const app = doc.getElementById('app');
      if (!app || !el || !app.contains(el)) return;
      memory.set(app, el);
      if (kbd && scopeEl() === app) focusEl(el, app);
    },
    setKbd,
    setTv,
    // Yerel kumanda tuşlarını (kanal +/-, medya, menü…) sayfadaki klavye olayına çevirir
    sendKey(key) {
      const target = doc.activeElement || doc;
      const ev = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      target.dispatchEvent(ev);
      // Betikle gönderilen Enter, düğmenin kendi tıklamasını başlatmaz (yalnız gerçek tuş başlatır): kimse işlemediyse biz tıklarız
      if (key === 'Enter' && !ev.defaultPrevented && target !== doc && target !== doc.body && /^(BUTTON|A|SUMMARY)$/.test(target.tagName) && !target.disabled) target.click();
    },
  };
}
