// Radyo & Müzik ekranı ve ana sayfa satırı (radio.js verisi). Modül ilk kullanımda yüklenir (app.js openRadio).
import { esc, fmtClock, hashId } from './util.js';
import { icon, openPage } from './ui.js';
import { RADIO_COUNTRIES, RADIO_SRC_KEY, genreChips, filterStations, radioFavs, isRadioFav, toggleRadioFav } from './radio.js';
import { mountShowcase } from './showcase.js';
import { CAP_FS, captionPx } from './caption.js';

const SHOW = 120; // liste bir seferde bu kadar satır çizer; kalanı "Daha fazla" ile gelir
const HOME_MAX = 12;
const hueOf = (name) => parseInt(hashId(String(name || '?')), 36) % 360;

// Kapak: logo varsa logo, yoksa adın baş harfi (rengi addan gelir). Logo yüklenirse baş harfi örter.
export function stationLogo(st) {
  const ch = esc((String(st.name || '?').trim()[0] || '?').toUpperCase());
  const img = st.logo ? `<img src="${esc(st.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">` : '';
  return `<span class="rd-logo" style="--h:${hueOf(st.name)}">${img}<i>${ch}</i></span>`;
}

const subOf = (st) => [(st.tags || []).slice(0, 2).join(' · '), st.bitrate ? `${st.codec || ''} ${st.bitrate} kbps`.trim() : ''].filter(Boolean).join(' · ');

// Ana sayfa satırı: önce favoriler, sonra en çok dinlenenler. Veri yoksa satır çıkmaz.
export function homeRadio(favs, items) {
  const seen = new Set();
  const list = [];
  for (const st of [...(favs || []), ...(items || [])]) {
    if (!st || seen.has(st.id)) continue;
    seen.add(st.id);
    list.push(st);
    if (list.length >= HOME_MAX) break;
  }
  return list;
}

export function radioRowHtml(favs, items) {
  const list = homeRadio(favs, items);
  if (!list.length) return '';
  const cards = list.map((st) => `<div class="card rd-card" role="button" tabindex="0" data-rid="${esc(st.id)}"><div class="poster">${stationLogo(st)}</div><div class="cap">${esc(st.name)}</div></div>`).join('');
  const more = `<div class="sh-more" role="button" tabindex="0" data-go="radio"><span class="sh-more-i">${icon('chev-r')}</span><b>Tümünü gör</b></div>`;
  return `<section class="home-row" data-reveal><div class="home-row-h"><b>📻 Radyo &amp; Müzik</b></div><div class="home-row-s rd-s" data-hrow>${cards}${more}</div></section>`;
}

// env: { store, country(), setCountry(cc), load(cc, force) → { items, at, stale }, play(station, list), toast(msg), playingId?(), listStations() → listedeki radyolar, nui? → yeni arayüz: vitrin + tür satırları }
// Listede radyo kanalı varsa ekran onlarla açılır; internet dizini yedek kaynaktır ("İnternet radyoları"). Listede hiç yoksa doğrudan internet dizini yüklenir.
export function openRadio(env) {
  const listed = typeof env.listStations === 'function' ? env.listStations() : [];
  let src = listed.length && env.store.pref(RADIO_SRC_KEY, 'list') !== 'net' ? 'list' : 'net'; // 'list' listedeki radyolar, 'net' internet dizini
  let all = src === 'list' ? listed : [];
  let loading = src === 'net';
  let error = '';
  let stale = false;
  let at = 0;
  let genre = ''; // '' tümü, 'fav' favoriler, ya da tür kimliği
  let query = '';
  let shown = SHOW;
  let country = env.country();
  let flat = false; // yeni arayüzde: true iken satırlar yerine düz liste (bir türün tamamı, arama); false iken vitrin + tür satırları
  let sc = null; // sayfa içi vitrin (showcase.js)

  const page = openPage({
    title: 'Radyo & Müzik',
    cls: env.nui ? 'rd-pg rd-nui' : 'rd-pg',
    html: `<div class="gd-search"><label class="gd-sbox">${icon('search')}<input id="rd-q" type="search" placeholder="Radyo ara" autocomplete="off" enterkeyhint="search"></label><select id="rd-cc" class="rd-cc" aria-label="Ülke"${src === 'list' ? ' hidden' : ''}>${RADIO_COUNTRIES.map(([cc, n]) => `<option value="${cc}"${cc === country ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div><div class="chips" id="rd-src" role="group" aria-label="Kaynak"></div><div class="chips" id="rd-chips" role="group" aria-label="Tür"></div><small class="rd-upd" id="rd-upd" aria-live="polite"></small><div class="rd-list" id="rd-list"></div>`,
  });
  const q = (s) => page.el.querySelector(s);

  const favs = () => radioFavs(env.store);
  const base = () => (genre === 'fav' ? favs() : all);
  const current = () => filterStations(base(), { genre: genre === 'fav' ? '' : genre, query });

  // ---- yeni arayüz: vitrin (odaktaki radyo) + yatay tür satırları. Arama ve bir türün tamamı düz listede açılır.
  const rowsView = () => !!env.nui && !flat && !query.trim();
  const rowsOfRadio = () => {
    const rows = [];
    const fav = favs();
    if (fav.length) rows.push({ id: 'fav', name: 'Favoriler', count: fav.length });
    for (const g of genreChips(all)) rows.push({ id: g.id, name: g.label, count: g.n });
    if (all.length) rows.push({ id: '', name: 'Tüm radyolar', count: all.length });
    return rows;
  };
  const rowStations = (row) => (row.id === 'fav' ? favs() : filterStations(all, { genre: row.id }));
  const heroHtml = (st) => {
    const fav = isRadioFav(env.store, st.id);
    const meta = [subOf(st), st.country || ''].filter(Boolean).join(' · ');
    return `<div class="hero-logo">${stationLogo(st)}</div><div class="sc-x"><div class="hero-m hero-k"><b class="hero-live"><i></i>CANLI</b><span>Radyo</span></div><h2 class="hero-t">${esc(st.name)}</h2><div class="hero-m"><span>${esc(meta || 'İnternet radyosu')}</span></div><div class="sc-btns"><button class="hero-b hero-b-play" data-sc="play">${icon('play')}<span>Dinle</span></button><button class="hero-b" data-sc="fav">${icon(fav ? 'star-on' : 'star')}<span>${fav ? 'Favoride' : 'Favori'}</span></button></div></div>`;
  };
  const favToggle = (st) => {
    const on = toggleRadioFav(env.store, st);
    env.toast(on ? 'Favori radyolara eklendi' : 'Favori radyolardan çıkarıldı', 1600);
    return on;
  };
  function drawRows() {
    const box = q('#rd-list');
    box.classList.add('rd-sc');
    if (!sc) {
      const fs = CAP_FS;
      box.style.setProperty('--cap-lines', '2');
      sc = mountShowcase(box, {
        itemsOf: rowStations,
        titleHtml: (row) => `<span>${esc(row.name)}</span>`,
        renderCard: (st, r, c) => `<div class="card rd-card${env.playingId && env.playingId() === st.id ? ' now' : ''}" role="button" tabindex="0" data-r="${r}" data-c="${c}"><div class="poster">${stationLogo(st)}</div><div class="cap">${esc(st.name)}</div></div>`,
        paint: heroHtml,
        onOpen: (st, row) => {
          const list = rowStations(row);
          env.play(st, list.length > 300 ? list.slice(0, 300) : list);
        },
        onMore: (row) => {
          flat = true;
          genre = row.id;
          shown = SHOW;
          drawChips();
          drawList();
        },
        // Uzun basma / menü tuşu: favori
        onLongPress: (st) => {
          favToggle(st);
          drawChips();
          drawRows();
        },
        onHero: (a, st, row) => {
          if (a === 'fav') {
            favToggle(st);
            sc.setRows(rowsOfRadio(), true);
            sc.paint(st, row);
            const b = box.querySelector('[data-sc="fav"]');
            if (b && document.documentElement.classList.contains('kbd')) b.focus({ preventScroll: true });
            return;
          }
          const list = row ? rowStations(row) : [st];
          env.play(st, list.length > 300 ? list.slice(0, 300) : list);
        },
        size: { ratio: 1, capPx: captionPx(2, Math.max(1, (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16), fs), across: { narrow: 3.4, wide: 7.4 }, minW: 72, maxW: 190 },
      });
    }
    sc.setRows(rowsOfRadio(), true);
  }
  const dropRows = () => {
    if (!sc) return;
    sc.destroy();
    sc = null;
    const box = q('#rd-list');
    box.classList.remove('rd-sc');
    box.style.removeProperty('--cap-lines');
  };

  // Kaynak seçimi yalnız listede radyo varsa görünür: "Listem" öncelikli, "İnternet radyoları" yedek
  function drawSrc() {
    q('#rd-src').innerHTML = listed.length ? `<button class="chip${src === 'list' ? ' on' : ''}" data-src="list">Listem<small>${listed.length}</small></button><button class="chip${src === 'net' ? ' on' : ''}" data-src="net">İnternet radyoları</button>` : '';
    q('#rd-cc').hidden = src === 'list';
  }

  function drawChips() {
    const fav = favs().length;
    const chips = [`<button class="chip${genre === '' ? ' on' : ''}" data-g="">Tümü${all.length ? `<small>${all.length}</small>` : ''}</button>`, `<button class="chip${genre === 'fav' ? ' on' : ''}" data-g="fav">${icon('star')}Favoriler${fav ? `<small>${fav}</small>` : ''}</button>`];
    for (const g of genreChips(all)) chips.push(`<button class="chip${genre === g.id ? ' on' : ''}" data-g="${g.id}">${esc(g.label)}<small>${g.n}</small></button>`);
    if (env.nui) chips.unshift(`<button class="chip${rowsView() ? ' on' : ''}" data-rows>Satırlar</button>`);
    const bar = q('#rd-chips');
    bar.innerHTML = chips.join('');
    bar.hidden = rowsView() && all.length > 0; // vitrin satırlarında çip çubuğu yok: türler zaten satırlardır
  }

  function row(st, i) {
    const on = env.playingId && env.playingId() === st.id;
    const fav = isRadioFav(env.store, st.id);
    return `<div class="row rd-row k${i % 6}${on ? ' now' : ''}" role="button" tabindex="0" data-id="${esc(st.id)}">${stationLogo(st)}<div class="meta"><div class="nm">${esc(st.name)}</div><div class="sub">${esc(subOf(st))}</div></div><button class="act${fav ? ' on' : ''}" data-fav aria-label="${fav ? 'Favoriden çıkar' : 'Favoriye ekle'}">${icon(fav ? 'star-on' : 'star')}</button></div>`;
  }

  function drawList() {
    const box = q('#rd-list');
    const upd = q('#rd-upd');
    if (loading || error) dropRows();
    if (loading) {
      upd.textContent = '';
      box.innerHTML = '<p class="rd-msg">Radyolar yükleniyor…</p>';
      return;
    }
    if (error) {
      upd.textContent = '';
      box.innerHTML = `<p class="rd-msg">${esc(error)}</p><button class="btn" data-retry>Tekrar dene</button>`;
      return;
    }
    upd.textContent = src === 'list' ? `${all.length} radyo · listenizden` : stale ? `Çevrimdışı liste · ${fmtClock(at)}` : at ? `${all.length} radyo · liste ${fmtClock(at)}` : '';
    if (all.length && rowsView()) return drawRows();
    dropRows();
    const list = current();
    if (!list.length) {
      box.innerHTML = `<p class="rd-msg">${genre === 'fav' ? 'Henüz favori radyo yok. Yıldıza dokunarak ekle.' : 'Bu aramayla radyo bulunamadı.'}</p>`;
      return;
    }
    const part = list.slice(0, shown);
    box.innerHTML = part.map(row).join('') + (list.length > shown ? `<button class="btn rd-more" data-more>Daha fazla göster (${list.length - shown})</button>` : '');
  }

  async function load(force) {
    loading = true;
    error = '';
    drawList();
    try {
      const r = await env.load(country, !!force);
      if (src !== 'net') return; // yüklenirken listeye dönüldü
      all = r.items;
      at = r.at;
      stale = !!r.stale;
      if (stale) env.toast('İnternet yok: kayıtlı radyo listesi gösteriliyor', 2800);
    } catch (e) {
      if (src !== 'net') return;
      all = [];
      error = 'Radyo listesi alınamadı. İnternet bağlantını kontrol et.';
    }
    loading = false;
    drawChips();
    drawList();
  }

  page.el.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-src]');
    if (sw) {
      if (sw.dataset.src === src) return;
      src = sw.dataset.src;
      env.store.setPref(RADIO_SRC_KEY, src);
      genre = '';
      query = '';
      flat = false;
      shown = SHOW;
      q('#rd-q').value = '';
      drawSrc();
      if (src === 'list') {
        all = listed;
        at = 0;
        stale = false;
        loading = false;
        error = '';
        drawChips();
        return drawList();
      }
      all = [];
      drawChips();
      return load(false);
    }
    if (e.target.closest('[data-rows]')) return backToRows();
    const c = e.target.closest('[data-g]');
    if (c) {
      genre = c.dataset.g;
      flat = true; // bir türün (ya da tümünün) düz listesi
      shown = SHOW;
      drawChips();
      return drawList();
    }
    if (e.target.closest('[data-retry]')) return load(true);
    if (e.target.closest('[data-more]')) {
      shown += SHOW;
      return drawList();
    }
    const r = e.target.closest('.rd-row');
    if (!r) return;
    const st = base().find((x) => x.id === r.dataset.id) || all.find((x) => x.id === r.dataset.id);
    if (!st) return;
    if (e.target.closest('[data-fav]')) {
      const on = toggleRadioFav(env.store, st);
      env.toast(on ? 'Favori radyolara eklendi' : 'Favori radyolardan çıkarıldı', 1600);
      drawChips();
      return drawList();
    }
    const list = current();
    env.play(st, list.length > 300 ? list.slice(0, 300) : list);
  });
  page.el.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('rd-row')) {
      e.preventDefault();
      e.target.click();
    }
  });
  q('#rd-q').addEventListener('input', (e) => {
    query = e.target.value;
    shown = SHOW;
    if (env.nui) drawChips(); // arama başlayınca satırlar düz listeye, silinince geri satırlara döner; çip çubuğu buna uyar
    drawList();
  });
  q('#rd-cc').addEventListener('change', (e) => {
    country = e.target.value;
    env.setCountry(country);
    genre = '';
    query = '';
    flat = false;
    q('#rd-q').value = '';
    load(false);
  });

  // Yeni arayüz: düz listeden (bir tür ya da arama) geri oku önce vitrin satırlarına döner; satırlardayken sayfayı kapatır
  function backToRows() {
    flat = false;
    genre = '';
    query = '';
    shown = SHOW;
    q('#rd-q').value = '';
    drawChips();
    drawList();
  }
  if (env.nui) page.onBack = () => (!rowsView() && all.length && !loading && !error ? (backToRows(), true) : false);

  drawSrc();
  drawChips();
  if (src === 'net') load(false);
  else drawList();
  return page;
}
