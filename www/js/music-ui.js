// Müzik ve radyo çaları: videodan ayrı, kendine özgü ekran (oynatıcının video düğmeleri burada yok).
// Telefonda dikey: üstte küçült / başlık / seçenekler, ortada kapak (müzik) ya da yuvarlak logo ve nabız halkası (radyo),
// altında ad, ilerleme (müzik) ya da "Şimdi çalan" ve canlı dalga (radyo), çalma düğmeleri ve Uyku / TV'de çal / Liste.
// TV'de yatay: solda kapak, sağda bilgi ve düğmeler; liste sağdan panel.
// Hareketler (telefon): kapakta sola/sağa sonraki/önceki, yukarı liste, aşağı küçült, çift dokunma favori.
// Liste (Sıradakiler / İstasyonlar): dokun çal, sola kaydır sıradan çıkar (müzik), tutamaçtan sürükle sırayı değiştir (müzik).
// Ekran saf görünüm katmanıdır: oynatma işleri dışarıdan verilen işlevlerle yapılır (player-ui.js).
import { esc, fmtDuration } from './util.js';
import { icon } from './ui.js';
import { hueOf } from './music-order.js'; // addan renk tonu: kapağı olmayan şarkı/istasyonun arka plan renkleri

const SWIPE_MIN = 60; // px: bundan kısa yatay kaydırma şarkı değiştirmez (hızlı fiske hariç)
const DOUBLE_TAP_MS = 320;

// Liste satırının sırası taşınınca kuyruk: [i] → [to]; oynayanın yeni sırası döner
export function moveIndex(items, from, to, current) {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return current;
  const [it] = items.splice(from, 1);
  items.splice(to, 0, it);
  if (current === from) return to;
  if (from < current && to >= current) return current - 1;
  if (from > current && to <= current) return current + 1;
  return current;
}
// Kuyruktan satır çıkarılınca oynayanın yeni sırası (oynayan çıkarılamaz: -1 döner)
export function removeIndex(items, i, current) {
  if (i === current || i < 0 || i >= items.length) return -1;
  items.splice(i, 1);
  return i < current ? current - 1 : current;
}
const initials = (name) => String(name || '?').replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '♪';

// act: { toggle, prev, next, seek(sn→ms), shuffle, repeat, sleep, cast, canCast(), fav, isFav(it), minimize, info, external, canExternal(), play(i), remove(i), move(from,to) }
export function createMusicView(host, act) {
  const el = document.createElement('div');
  el.id = 'pl-mp';
  el.className = 'mz'; // .mz: çoklu ekranın .mp sınıflarıyla çakışmasın (çakışınca çoklu ekran kutuları opak kalıp görüntüyü örtüyordu)
  el.hidden = true;
  el.innerHTML = `
<div class="mz-bg" aria-hidden="true"><img class="mz-bgimg" alt="" hidden><i></i><i></i><i></i></div>
<div class="mz-top">
  <button class="mz-ib" data-mp="min" aria-label="Küçült">${icon('down')}</button>
  <div class="mz-src"><small></small><b></b></div>
  <button class="mz-ib" data-mp="more" aria-label="Seçenekler">${icon('dots')}</button>
</div>
<div class="mz-main">
  <div class="mz-stage">
    <i class="mz-ring" aria-hidden="true"></i><i class="mz-ring" aria-hidden="true"></i>
    <div class="mz-art" role="img"><img alt="" hidden><span></span></div>
  </div>
  <div class="mz-side">
    <div class="mz-meta"><div class="mz-tt"><small class="mz-live">CANLI</small><b></b><span></span></div><button class="mz-ib mz-fav" data-mp="fav" aria-label="Favori">${icon('star')}</button></div>
    <div class="mz-now" hidden><span class="mz-eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="mz-now-t"><small>ŞİMDİ ÇALAN</small><span></span></span></div>
    <div class="mz-seek"><input type="range" min="0" max="1000" value="0" aria-label="Konum"><div class="mz-times"><span></span><span></span></div></div>
    <div class="mz-wave" aria-hidden="true"><svg viewBox="0 0 780 30" preserveAspectRatio="none"><path d="M0 15 Q 24 2 48 15 T 97 15 T 146 15 T 195 15 T 244 15 T 293 15 T 341 15 T 390 15 T 439 15 T 488 15 T 536 15 T 585 15 T 634 15 T 683 15 T 731 15 T 780 15"/></svg></div>
    <div class="mz-ctl">
      <button class="mz-cb mz-sm" data-mp="shuffle" aria-label="Karışık çal">${icon('shuffle')}</button>
      <button class="mz-cb" data-mp="prev" aria-label="Önceki">${icon('prev')}</button>
      <button class="mz-cb mz-pp" data-mp="toggle" aria-label="Oynat/Duraklat">${icon('pause')}</button>
      <button class="mz-cb" data-mp="next" aria-label="Sonraki">${icon('next')}</button>
      <button class="mz-cb mz-sm" data-mp="repeat" aria-label="Tekrar">${icon('repeat')}</button>
      <button class="mz-cb mz-sm mz-tvonly" data-mp="list" aria-label="Liste">${icon('list')}</button>
    </div>
    <div class="mz-row">
      <button class="mz-rb" data-mp="sleep">${icon('timer')}<span>Uyku</span></button>
      <button class="mz-rb" data-mp="cast">${icon('cast')}<span>TV'de çal</span></button>
      <button class="mz-rb" data-mp="list">${icon('list')}<span class="mz-list-l">Sıradakiler</span></button>
    </div>
    <div class="mz-hint" aria-hidden="true"></div>
  </div>
</div>
<div class="mz-menu" role="menu" hidden>
  <button role="menuitem" data-mp="info">${icon('info')}<span>Bilgi</span></button>
  <button role="menuitem" data-mp="external">${icon('play')}<span>Harici oynatıcıda aç</span></button>
</div>
<section class="mz-sheet" hidden aria-label="Liste">
  <div class="mz-grab" aria-hidden="true"></div>
  <div class="mz-sh-h"><b></b><button class="mz-ib" data-mp="close-list" aria-label="Listeyi kapat">${icon('close')}</button></div>
  <div class="mz-list"></div>
  <p class="mz-sh-hint"></p>
</section>`;
  host.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const art = $('.mz-art');
  const seek = $('.mz-seek input');
  const sheet = $('.mz-sheet');
  const list = $('.mz-list');
  const menu = $('.mz-menu');
  let cur = { st: null, ctx: null, radio: false };
  let seeking = false;
  let artKey = '';
  let listSig = '';
  let tv = false;

  // ---- çizim ----
  function render(st, ctx, opts) {
    tv = !!opts.tv;
    el.classList.toggle('mz-tv', tv);
    const it = st.item;
    const radio = !!it.radio;
    cur = { st, ctx, radio };
    el.classList.toggle('mz-radio', radio);
    el.classList.toggle('mz-paused', st.status !== 'playing' && st.status !== 'loading' && st.status !== 'buffering');
    const items = ctx && Array.isArray(ctx.items) ? ctx.items : [];
    $('.mz-src small').textContent = radio ? 'RADYO · CANLI' : 'ÇALIYOR';
    $('.mz-src b').textContent = radio ? (it.country ? it.country + ' · ' : '') + (items.length > 1 ? items.length + ' istasyon' : 'İnternet radyosu') : ctx && ctx.title ? ctx.title : it.album || '';
    $('.mz-tt b').textContent = it.name || '';
    $('.mz-tt span').textContent = radio ? it.artist || 'Canlı radyo' : [it.artist, it.album].filter(Boolean).join(' · ');
    const fav = act.isFav(it);
    const fb = $('.mz-fav');
    fb.classList.toggle('on', fav);
    fb.innerHTML = icon(fav ? 'star-on' : 'star');
    fb.setAttribute('aria-label', fav ? 'Favoriden çıkar' : 'Favoriye ekle');
    const now = radio ? String(st.streamTitle || '') : '';
    $('.mz-now').hidden = !now;
    $('.mz-now-t span').textContent = now;
    const playing = st.status === 'playing' || st.status === 'loading' || st.status === 'buffering';
    const pp = $('.mz-pp');
    const ppIc = playing ? 'pause' : 'play';
    if (pp.dataset.ic !== ppIc) {
      pp.dataset.ic = ppIc;
      pp.innerHTML = icon(ppIc);
    }
    pp.setAttribute('aria-label', playing ? (radio ? 'Durdur' : 'Duraklat') : 'Oynat');
    if (!seeking && !radio) {
      seek.value = st.dur > 0 ? Math.round((st.pos / st.dur) * 1000) : 0;
      $('.mz-times span:first-child').textContent = st.dur > 0 ? fmtDuration(st.pos) : '';
      $('.mz-times span:last-child').textContent = st.dur > 0 ? fmtDuration(st.dur) : '';
    }
    const sh = $('[data-mp="shuffle"]');
    sh.classList.toggle('on', !!opts.shuffle);
    sh.setAttribute('aria-pressed', String(!!opts.shuffle));
    const rp = $('[data-mp="repeat"]');
    rp.classList.toggle('on', opts.repeat !== 'off');
    const rpIc = opts.repeat === 'one' ? 'repeat1' : 'repeat';
    if (rp.dataset.ic !== rpIc) {
      rp.dataset.ic = rpIc;
      rp.innerHTML = icon(rpIc);
    }
    rp.setAttribute('aria-label', opts.repeatLabel || 'Tekrar');
    $('[data-mp="prev"]').setAttribute('aria-label', radio ? 'Önceki istasyon' : 'Önceki');
    $('[data-mp="next"]').setAttribute('aria-label', radio ? 'Sonraki istasyon' : 'Sonraki');
    $('[data-mp="cast"]').hidden = !act.canCast();
    $('[data-mp="external"]').hidden = !act.canExternal();
    $('.mz-list-l').textContent = radio ? 'İstasyonlar' : 'Sıradakiler';
    $('[data-mp="sleep"] span').textContent = opts.sleepLabel || 'Uyku';
    $('[data-mp="sleep"]').classList.toggle('on', !!opts.sleepOn);
    $('.mz-hint').textContent = tv ? 'P+ / P− önceki ve sonraki · Geri küçültür' : radio ? 'Yana kaydır: istasyon değişir · Yukarı: İstasyonlar' : 'Yana kaydır: şarkı değişir · Yukarı: Sıradakiler';
    paintArt(it, radio);
    if (!sheet.hidden) renderList();
  }
  function paintArt(it, radio) {
    const key = it.id + '|' + (it.logo || '') + '|' + radio;
    if (key === artKey) return;
    artKey = key;
    el.style.setProperty('--mh', String(hueOf(it.name)));
    const img = $('.mz-art img');
    const bg = $('.mz-bgimg');
    for (const im of [img, bg]) {
      im.hidden = !it.logo;
      if (it.logo) im.src = it.logo;
      else im.removeAttribute('src');
    }
    img.onerror = () => {
      img.hidden = true;
      bg.hidden = true;
      el.classList.remove('has-art');
    };
    el.classList.toggle('has-art', !!it.logo);
    $('.mz-art span').textContent = it.logo ? '' : initials(it.name);
    art.setAttribute('aria-label', (radio ? 'İstasyon logosu: ' : 'Kapak: ') + (it.name || ''));
  }

  // ---- liste ----
  function renderList() {
    const { st, ctx, radio } = cur;
    const items = ctx && Array.isArray(ctx.items) ? ctx.items : [];
    const idx = ctx ? ctx.index : -1;
    $('.mz-sh-h b').textContent = radio ? 'İstasyonlar' : 'Sıradakiler';
    $('.mz-sh-hint').textContent = tv ? '▲▼ seç · Tamam ' + (radio ? 'aç' : 'çal') + ' · Geri listeyi kapatır' : radio ? 'Dokun: istasyonu aç' : 'Dokun: çal · Sola kaydır: sıradan çıkar · Tutamaçtan sürükle: sırayı değiştir';
    const sig = (radio ? 'r' : 'm') + '|' + idx + '|' + items.map((x) => x.id).join(',') + '|' + (st && st.item ? st.item.id : '');
    if (sig === listSig) return;
    listSig = sig;
    list.innerHTML = items
      .map((x, i) => {
        const on = i === idx;
        const th = x.logo ? `<img src="${esc(x.logo)}" alt="" loading="lazy" onerror="this.remove()">` : `<span>${esc(initials(x.name))}</span>`;
        const sub = radio ? x.artist || '' : x.artist || x.album || '';
        return `<div class="mz-li${on ? ' on' : ''}${radio ? ' r' : ''}" data-i="${i}"><button class="mz-lb" data-i="${i}"><span class="mz-th">${on ? '<span class="mz-eq"><i></i><i></i><i></i></span>' : th}</span><span class="mz-lt"><b>${esc(x.name || '')}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>${radio || on ? '' : `<button class="mz-drag" data-i="${i}" aria-label="Sırasını değiştirmek için sürükle">${icon('sort')}</button>`}</div>`;
      })
      .join('');
    const onRow = list.querySelector('.mz-li.on');
    if (onRow) requestAnimationFrame(() => onRow.scrollIntoView({ block: 'center' }));
  }
  function openList() {
    if (!sheet.hidden) return;
    closeMenu();
    listSig = '';
    sheet.hidden = false;
    el.classList.add('mz-listing');
    renderList();
    if (act.onListOpen) act.onListOpen();
    if (tv) {
      const f = list.querySelector('.mz-li.on .mz-lb') || list.querySelector('.mz-lb');
      if (f) f.focus({ preventScroll: true });
    }
  }
  function closeList(fromLayer) {
    if (sheet.hidden) return;
    const had = sheet.contains(document.activeElement);
    sheet.hidden = true;
    el.classList.remove('mz-listing');
    if (!fromLayer && act.onListClose) act.onListClose();
    if (had) {
      const b = $('.mz-row [data-mp="list"]').offsetParent ? $('.mz-row [data-mp="list"]') : $('.mz-ctl [data-mp="list"]');
      if (b) b.focus({ preventScroll: true });
    }
  }
  function closeMenu() {
    menu.hidden = true;
  }

  // ---- düğmeler ----
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mp]');
    if (b) {
      const k = b.dataset.mp;
      if (k !== 'more') closeMenu();
      if (k === 'toggle') return act.toggle();
      if (k === 'prev') return act.prev();
      if (k === 'next') return act.next();
      if (k === 'shuffle') return act.shuffle();
      if (k === 'repeat') return act.repeat();
      if (k === 'fav') return act.fav();
      if (k === 'min') return act.minimize();
      if (k === 'sleep') return act.sleep();
      if (k === 'cast') return act.cast();
      if (k === 'list') return sheet.hidden ? openList() : closeList();
      if (k === 'close-list') return closeList();
      if (k === 'info') return act.info();
      if (k === 'external') return act.external();
      if (k === 'more') {
        menu.hidden = !menu.hidden;
        if (!menu.hidden && tv) {
          const f = menu.querySelector('button:not([hidden])');
          if (f) f.focus({ preventScroll: true });
        }
        return;
      }
    }
    const row = e.target.closest('.mz-lb');
    if (row && !swallowClick) {
      act.play(Number(row.dataset.i));
      if (!tv) closeList();
      return;
    }
    if (!e.target.closest('.mz-menu')) closeMenu();
  });
  seek.addEventListener('input', () => {
    seeking = true;
    const st = cur.st;
    if (st && st.dur > 0) $('.mz-times span:first-child').textContent = fmtDuration((seek.value / 1000) * st.dur);
  });
  seek.addEventListener('change', () => {
    seeking = false;
    const st = cur.st;
    if (st && st.dur > 0) act.seek((seek.value / 1000) * st.dur);
  });

  // ---- hareketler: kapak alanında yana (şarkı), yukarı (liste), aşağı (küçült), çift dokunma (favori) ----
  const g = { id: null, x0: 0, y0: 0, t0: 0, mode: '' };
  let lastTap = 0;
  let swallowClick = false;
  const main = $('.mz-main');
  main.addEventListener('pointerdown', (e) => {
    if (tv || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('button, input')) return;
    Object.assign(g, { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: Date.now(), mode: '' });
  });
  main.addEventListener('pointermove', (e) => {
    if (e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    if (!g.mode) {
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      g.mode = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      try {
        main.setPointerCapture(e.pointerId);
      } catch {
        /* yakalama yoksa olaylar yine gelir */
      }
    }
    if (g.mode === 'h') {
      art.style.transition = 'none';
      art.style.setProperty('--sx', dx * 0.75 + 'px');
      art.style.opacity = String(Math.max(0.35, 1 - Math.abs(dx) / 420));
    } else el.style.setProperty('--sy', Math.max(-60, Math.min(120, dy * 0.4)) + 'px');
  });
  const endGesture = (e) => {
    if (e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    const dt = Math.max(1, Date.now() - g.t0);
    const mode = g.mode;
    g.id = null;
    el.style.setProperty('--sy', '0px');
    if (!mode) {
      // dokunma: kapağa iki kez hızlı dokunmak favoriye ekler
      if (e.type === 'pointerup' && e.target.closest('.mz-art')) {
        const now = Date.now();
        if (now - lastTap < DOUBLE_TAP_MS) {
          lastTap = 0;
          act.fav();
          art.classList.remove('mz-pop');
          void art.offsetWidth;
          art.classList.add('mz-pop');
        } else lastTap = now;
      }
      return;
    }
    if (mode === 'h') {
      const fast = Math.abs(dx) > 30 && Math.abs(dx) / dt > 0.5;
      const many = cur.ctx && Array.isArray(cur.ctx.items) && cur.ctx.items.length > 1;
      if (e.type === 'pointerup' && many && (Math.abs(dx) > SWIPE_MIN || fast)) {
        const dir = dx < 0 ? 1 : -1;
        art.style.transition = 'transform .14s ease-in, opacity .14s ease-in';
        art.style.setProperty('--sx', -dir * 240 + 'px');
        art.style.opacity = '0';
        setTimeout(() => {
          if (dir > 0) act.next();
          else act.prev();
          art.style.transition = 'none';
          art.style.setProperty('--sx', dir * 120 + 'px');
          requestAnimationFrame(() => requestAnimationFrame(() => {
            art.style.transition = 'transform .22s ease-out, opacity .22s ease-out';
            art.style.setProperty('--sx', '0px');
            art.style.opacity = '';
          }));
        }, 140);
      } else {
        art.style.transition = 'transform .18s ease-out, opacity .18s ease-out';
        art.style.setProperty('--sx', '0px');
        art.style.opacity = '';
      }
      return;
    }
    if (e.type !== 'pointerup') return;
    if (dy < -50 || (dy < -24 && dy / dt < -0.4)) openList();
    else if (dy > 70 || (dy > 30 && dy / dt > 0.5)) act.minimize();
  };
  main.addEventListener('pointerup', endGesture);
  main.addEventListener('pointercancel', endGesture);

  // ---- liste hareketleri: satırı sola kaydır (sıradan çıkar), tutamaçtan sürükle (sıra), tutamaçtan aşağı çek (kapat) ----
  const lg = { id: null, row: null, x0: 0, y0: 0, mode: '', drag: -1, rowH: 60 };
  list.addEventListener('pointerdown', (e) => {
    if (tv) return;
    const drag = e.target.closest('.mz-drag');
    const row = e.target.closest('.mz-li');
    if (!row) return;
    Object.assign(lg, { id: e.pointerId, row, x0: e.clientX, y0: e.clientY, mode: drag ? 'drag' : '', drag: drag ? Number(drag.dataset.i) : -1, rowH: row.offsetHeight || 60 });
    swallowClick = false;
    if (drag) {
      row.classList.add('mz-dragging');
      try {
        list.setPointerCapture(e.pointerId);
      } catch {
        /* yakalama yoksa olaylar yine gelir */
      }
    }
  });
  list.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lg.id) return;
    const dx = e.clientX - lg.x0;
    const dy = e.clientY - lg.y0;
    if (lg.mode === 'drag') {
      lg.row.style.transform = `translateY(${dy}px)`;
      return;
    }
    if (!lg.mode && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4 && !cur.radio && !lg.row.classList.contains('on')) {
      lg.mode = 'swipe';
      swallowClick = true;
      try {
        list.setPointerCapture(e.pointerId);
      } catch {
        /* yakalama yoksa olaylar yine gelir */
      }
    }
    if (lg.mode === 'swipe') lg.row.style.transform = `translateX(${Math.min(0, dx)}px)`;
  });
  const endList = (e) => {
    if (e.pointerId !== lg.id) return;
    const dx = e.clientX - lg.x0;
    const dy = e.clientY - lg.y0;
    const row = lg.row;
    const mode = lg.mode;
    lg.id = null;
    if (mode === 'drag') {
      row.classList.remove('mz-dragging');
      row.style.transform = '';
      const to = Math.max(0, Math.min((cur.ctx ? cur.ctx.items.length : 1) - 1, lg.drag + Math.round(dy / lg.rowH)));
      if (e.type === 'pointerup' && to !== lg.drag) act.move(lg.drag, to);
      setTimeout(() => (swallowClick = false), 0);
      return;
    }
    if (mode === 'swipe') {
      if (e.type === 'pointerup' && dx < -110) {
        row.style.transition = 'transform .16s ease-in';
        row.style.transform = 'translateX(-100%)';
        setTimeout(() => act.remove(Number(row.dataset.i)), 160);
      } else {
        row.style.transition = 'transform .16s ease-out';
        row.style.transform = '';
        setTimeout(() => (row.style.transition = ''), 180);
      }
      setTimeout(() => (swallowClick = false), 0);
    }
  };
  list.addEventListener('pointerup', endList);
  list.addEventListener('pointercancel', endList);
  // Tutamaçtan / başlıktan aşağı çekince liste kapanır
  {
    let y0 = null;
    const top = sheet.querySelector('.mz-grab');
    const head = sheet.querySelector('.mz-sh-h');
    for (const h of [top, head]) {
      h.addEventListener('pointerdown', (e) => (y0 = e.clientY));
      h.addEventListener('pointerup', (e) => {
        if (y0 != null && e.clientY - y0 > 50) closeList();
        y0 = null;
      });
    }
  }

  return {
    el,
    render,
    show(on) {
      el.hidden = !on;
      if (!on) {
        closeList(true);
        closeMenu();
        artKey = '';
      }
    },
    get shown() {
      return !el.hidden;
    },
    get listOpen() {
      return !sheet.hidden;
    },
    openList,
    closeList,
    closeMenu,
    focusPlay() {
      $('.mz-pp').focus({ preventScroll: true });
    },
  };
}
