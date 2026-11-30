// "Bugün TV'de" ekranı: TV rehberinden bugünün (ya da yarının) spor, film ve dizi programları saatleriyle; kanallar seçilebilir.
// Modül ilk kullanımda yüklenir (app.js openToday).
import { needPro } from './membership.js';
import { loc } from './i18n.js';
import { esc, fmtClock, fold } from './util.js';
import { $, icon, logo, openPage, openSheet } from './ui.js';
import { KINDS, todayRows, todaySlots, dayStart, normalizeChannels, channelKind, kindOf, seriesTitleKey } from './today.js';
import { mountShowcase, lcHtml, lcSizes } from './showcase.js';
import { keyOf } from './film-lookup.js';
import { loadSeriesWeek, dayIndex, isSportsChannel } from './series-flow.js';
import { istDayStart, IST_MS } from './epg-free.js';
import { channelsByName } from './sports-tv.js';
import { makePlan, planId } from './plan.js';
import { loadFilmSchedule } from './today-film-source.js';

const HINT_NONE = 'Hiçbiri seçili değil: bütün rehber kanalları gösterilir. Rehberi olan kanallar listelenir.';
const KIND_EMPTY = { spor: 'spor', film: 'film', dizi: 'dizi' };
const KIND_ICON = { spor: 'ball', film: 'movie', dizi: 'tv' };
const DAYS = 3; // rehber en çok bugünden başlayarak üç gün (entries) gösterilir

// env: { liveItems(): görünür canlı kanallar, epgReady(), listFor(item): kanalın programları, epgBetween(from, to), programSheet(item, p),
//        channels(): seçili kanal no listesi, setChannels(ids), openFlow?(): Dizi akışı ekranını açar, now?, nui? → yeni arayüz: vitrin + zaman dilimi satırları }
const FILM_MIN_MS = 70 * 60e3; // film adayı: en az 70 dk, en çok 5,5 saat (reklamlı yayın)
const FILM_MAX_MS = 330 * 60e3;

export function openToday(env) {
  const now = env.now || (() => Date.now());
  let kind = 'spor';
  let day = 0;
  let past = false;
  let term = ''; // üst çubuktaki arama: program ya da kanal adı
  let sel = normalizeChannels(env.channels());
  const savedFilmChannels = env.filmChannels ? env.filmChannels() : null;
  let filmSel = savedFilmChannels == null || (Array.isArray(savedFilmChannels) && savedFilmChannels.length === 0) ? null : normalizeChannels(savedFilmChannels);
  let seriesData = null;
  let epgLoading = !!env.ensureEpg && !env.epgReady();
  let epgError = '';
  let filmSource = { loaded: false, loading: false, films: [], entries: [], channels: [], error: '' };
  let filmLoadToken = 0;
  let sc = null; // yeni arayüz: sayfa içi vitrin (showcase.js)
  let slotRows = new Map(); // satır kimliği → o dilimin program kutuları

  async function refreshFilmSource() {
    if (!env.net || filmSource.loading) return;
    const token = ++filmLoadToken;
    filmSource = { ...filmSource, loading: true, error: '' };
    if (root.isConnected) drawLater(0);
    try {
      const result = await loadFilmSchedule({ net: env.net });
      const live = env.liveItems() || [];
      const mapped = [];
      const channelIds = new Set();
      const base = new Date(now()); base.setHours(0, 0, 0, 0);
      for (const film of result.films) {
        const match = /^(\d{1,2}):(\d{2})$/.exec(film.time);
        if (!match) continue;
        const startDate = new Date(base);
        startDate.setHours(Number(match[1]), Number(match[2]), 0, 0);
        const start = startDate.getTime();
        const it = channelsByName(live, [film.channel], 14)[0] || null;
        // Film yayını, kullanıcının kanal listesinde bulunmasa da rehberde gösterilir.
        const id = it ? String(it.id) : 'film-source:' + film.channel.toLocaleLowerCase('tr-TR').replace(/[^\\p{L}\\p{N}]+/gu, '-');
        const channel = it ? it.name : film.channel;
        if (it) channelIds.add(String(it.id));
        mapped.push({ id, channel, p: { s: start, e: start + 120 * 60000, t: film.title, d: '', c: 'Film', u: true }, sourceChannel: film.channel, sourceOnly: !it });
      }
      if (token !== filmLoadToken) return;
      filmSource = { loaded: true, loading: false, films: result.films, entries: mapped, channels: [...channelIds], fetchedAt: result.fetchedAt, error: '' };
    } catch (e) {
      if (token !== filmLoadToken) return;
      filmSource = { ...filmSource, loading: false, error: String((e && e.message) || e || 'Kaynak alınamadı') };
    }
    if (root.isConnected) drawLater(0);
  }

  const dayLabel = (d) => (d === 0 ? 'Bugün' : d === 1 ? 'Yarın' : new Date(dayStart(now(), d)).toLocaleDateString(loc(), { weekday: 'long' }));
  const dayDate = (d) => new Date(dayStart(now(), d)).toLocaleDateString(loc(), { day: 'numeric', month: 'long', weekday: 'long' });

  const page = openPage({
    title: `${dayLabel(day)} TV’de`,
    sub: dayDate(day),
    lead: `<span class="pg-ico" aria-hidden="true">${icon('tv')}</span>`,
    actions: `<button class="icon-btn pg-hb" id="td-search" aria-label="Ara" aria-pressed="false">${icon('search')}</button><button class="icon-btn pg-hb" id="td-cal" aria-label="Gün seç">${icon('cal')}</button>`,
    cls: 'td-pg',
    html: `<div class="td-kinds" id="td-kinds" role="group" aria-label="Tür"></div>
      <div class="td-sbar" id="td-sbar" hidden><input id="td-s" type="search" placeholder="Program veya kanal ara…" autocomplete="off" aria-label="Program veya kanal ara"></div>
      <div class="td-bar"><div class="chips" id="td-opts" role="group" aria-label="Süzgeç"></div></div>
      <div id="td-list" class="td-list"></div>`,
    mount: () => {},
  });
  const root = page.el;
  const q = (s) => $(s, root);
  const byId = () => {
    const map = new Map(env.liveItems().map((it) => [String(it.id), it]));
    for (const x of filmSource.entries) {
      if (x.sourceOnly && !map.has(String(x.id))) map.set(String(x.id), { id: String(x.id), name: x.sourceChannel, logo: '' });
    }
    return map;
  };
  function seriesEntries() {
    if (!seriesData || !Array.isArray(seriesData.days)) return [];
    const from = istDayStart(now(), day);
    const idx = dayIndex(from);
    const items = env.liveItems() || [];
    const out = [];
    for (const r of seriesData.days[idx] || []) {
      if (isSportsChannel(r.channel)) continue;
      const it = channelsByName(items, [r.channel])[0];
      if (!it || (sel.length && !sel.includes(it.id))) continue;
      const m = /^(\d{1,2}):(\d{2})$/.exec(r.time || '');
      const start = Number.isFinite(Number(r.startAt)) && r.startAt != null ? Number(r.startAt) : m
        ? (() => { const d = new Date(from + IST_MS); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), Number(m[1]), Number(m[2])) - IST_MS; })()
        : NaN;
      if (!Number.isFinite(start)) continue;
      const end = r.endAt != null && Number.isFinite(Number(r.endAt)) ? Number(r.endAt) : start + 150 * 60000;
      out.push({ id: it.id, channel: it.name, p: { s: start, e: end, t: r.title, d: [r.ep, r.status].filter(Boolean).join(' · '), c: 'Dizi' } });
    }
    return out;
  }

  // Haftalık dizi akışındaki tüm dizi adları: rehber bir diziyi türsüz ya da "Drama" diye verse de (ör. TRT 1 20.00 Gönül Dağı) dizi sayılır
  function knownSeriesTitles() {
    const set = new Set();
    if (seriesData && Array.isArray(seriesData.days)) for (const d of seriesData.days) for (const r of d || []) { const k = seriesTitleKey(r && r.title); if (k.length >= 4) set.add(k); }
    return set;
  }

  function entries() {
    const t = now();
    if (sel.length) {
      const map = byId();
      const out = [];
      const series = seriesEntries();
      for (const id of sel) {
        const it = map.get(id);
        if (it) for (const p of env.listFor(it)) out.push({ id: it.id, channel: it.name, p });
        out.push(...series.filter((x) => x.id === id));
      }
      return series.concat(out);
    }
    const from = dayStart(t, 0);
    const map = byId();
    return seriesEntries().concat(env.epgBetween(from, from + 3 * 24 * 3600e3).map((h) => ({ id: h.id, channel: (map.get(h.id) || {}).name || '', p: h.p })));
  }

  function reminderIds() {
    try { return new Set(((env.reminders && env.reminders.list()) || []).filter((x) => x && x.kind === 'rem').map((x) => x.id)); }
    catch { return new Set(); }
  }

  function toggleReminder(it, p) {
    if (!env.reminders || !p || !Number.isFinite(p.s) || p.s <= now()) return;
    const id = planId('rem', it.id, p.s, env.sourceId ? env.sourceId() : 'today');
    if (reminderIds().has(id)) {
      env.reminders.remove(id);
      env.toast && env.toast('Hatırlatıcı kaldırıldı', 1800);
    } else {
      if (!needPro('remind')) return;
      const plan = makePlan('rem', it, p, { src: env.sourceId ? env.sourceId() : 'today' });
      env.reminders.set(plan);
      env.toast && env.toast('Film hatırlatıcısı kuruldu', 2000);
    }
    draw();
  }

  // Görünen günün, bitmemiş ve günlük tekrarlanmayan (dizi/sohbet değil) adaylarını akşam filmleri önce olacak sırayla çözücüye verir.
  function requestFilmLookups(cands) {
    const t = now();
    const from = dayStart(t, day);
    const to = from + 24 * 3600e3;
    const repeats = new Map();
    for (const x of cands) {
      const k = `${x.id}|${keyOf(x.p.t)}`;
      repeats.set(k, (repeats.get(k) || 0) + 1);
    }
    const hour = (ms) => new Date(ms).getHours();
    const list = cands
      .filter((x) => x.p.s >= from && x.p.s < to && x.p.e > t && repeats.get(`${x.id}|${keyOf(x.p.t)}`) === 1)
      .sort((a, b) => (hour(a.p.s) >= 19 ? 0 : 1) - (hour(b.p.s) >= 19 ? 0 : 1) || a.p.s - b.p.s);
    env.films.request(list.map((x) => x.p.t), () => { if (root.isConnected) drawLater(); });
  }

  // Çizim her seferinde listeyi baştan kurar; odaktaki öğe silinince kumanda imleci kaybolup başa atlıyordu. Odak aynı öğeye (satır, sekme, süzgeç) geri verilir.
  const ROW_SEL = '.td-r[data-k]';
  function focusKey() {
    const a = document.activeElement;
    if (!a || !root.contains(a) || a === document.body) return null;
    const row = a.closest(ROW_SEL);
    if (row) return { row: row.dataset.k, i: Number(row.dataset.i), more: !!a.closest('[data-more]') };
    for (const sel of ['[data-kind]', '[data-day]', '[data-past]', '[data-pick]', '[data-film-pick]', '[data-film-refresh]']) {
      const n = a.closest(sel);
      if (n) {
        const attr = sel.slice(1, -1);
        return { sel: n.hasAttribute(attr) && n.getAttribute(attr) !== '' ? `[${attr}="${n.getAttribute(attr)}"]` : sel };
      }
    }
    return null;
  }
  function restoreFocus(key) {
    if (!key) return;
    let n = null;
    if (key.row) {
      const rows = [...root.querySelectorAll(ROW_SEL)];
      n = rows.find((r) => r.dataset.k === key.row) || rows[Math.min(key.i, rows.length - 1)] || null;
      if (n && key.more) n = n.querySelector('[data-more]') || n;
    } else if (key.sel) n = root.querySelector(key.sel);
    if (n) n.focus({ preventScroll: true });
  }
  const scrollers = () => {
    const out = [];
    for (let n = q('#td-list'); n && n !== root.parentElement; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 1) out.push([n, n.scrollTop]);
    return out;
  };
  function draw(keepScroll = false) {
    const key = focusKey();
    const sc = keepScroll ? scrollers() : null;
    paint();
    if (sc) for (const [n, top] of sc) n.scrollTop = top;
    restoreFocus(key);
  }
  // Arka plandaki tetikler (film çözümleri, kaynak yüklemeleri) tuşa basılırken çizmez: son tuştan 0,8 sn sonra tek çizim yapılır.
  let drawTimer = null;
  let lastKeyAt = 0;
  root.addEventListener('keydown', () => { lastKeyAt = Date.now(); }, true);
  function drawLater(ms = 350) {
    if (drawTimer) return;
    drawTimer = setTimeout(() => {
      drawTimer = null;
      if (!root.isConnected) return;
      if (Date.now() - lastKeyAt < 800) return drawLater(250);
      draw(true);
    }, ms);
  }

  function paint() {
    const t = now();
    const ready = env.epgReady() || !!seriesData || (kind === 'film' && day === 0 && filmSource.loaded);
    const needle = fold(term.trim());
    const match = (x) => !needle || fold(`${(x.p && x.p.t) || ''} ${x.channel || ''}`).includes(needle);
    const allEntries = entries().filter(match);
    const seriesTitles = knownSeriesTitles();
    const externalFilmDay = day === 0 && filmSource.loaded && filmSource.entries.length > 0;
    const sourceFilmEntries = externalFilmDay ? filmSource.entries.filter((x) => x.sourceOnly || !sel.length || sel.includes(String(x.id))) : [];
    // Tüm EPG kanallarını tara: ulusal kanalların yanında Sinema TV, beIN Movies,
    // Movies Smart, FilmBox ve benzeri tematik film kanalları da listeye girer.
    // Rehberlerin çoğu tür vermez (ücretsiz kaynaklarda programların ~%98'inde boş): türü boş ve film uzunluğundaki programın adı
    // listenizde, Wikidata'da ya da Cinemeta'da (Türkçe adı çevrilerek de) film olarak bulunursa film sayılır (film-lookup.js; haber/yarışma/dizi gibi bilinen türe dokunmaz).
    const filmLike = (x) => !x.p.c && x.p.e - x.p.s >= FILM_MIN_MS && x.p.e - x.p.s <= FILM_MAX_MS && !channelKind(x.channel) && !kindOf(x.p);
    const isFilmByLookup = (x) => filmLike(x) && !!env.films && env.films.verdict(x.p.t) === 'film';
    if (ready && env.films) requestFilmLookups(allEntries.filter(filmLike));
    const epgFilmEntries = allEntries
      .filter((x) => channelKind(x.channel) === 'film' || kindOf(x.p) === 'film' || isFilmByLookup(x))
      .map((x) => (isFilmByLookup(x) ? { ...x, hint: 'film' } : x));
    const selectedEpgFilms = filmSel == null
      ? epgFilmEntries
      : epgFilmEntries.filter((x) => filmSel.includes(String(x.id)));
    const selectedExternalFilms = externalFilmDay
      ? sourceFilmEntries.filter((x) => x.sourceOnly || !sel.length || sel.includes(String(x.id)))
        .filter((x) => filmSel == null || filmSel.includes(String(x.id)))
      : [];
    const filmKey = (x) => `${String(x.id)}|${Number(x.p && x.p.s)}|${fold(String(x.p && x.p.t || ''))}`;
    const filmEntries = [...new Map([...selectedEpgFilms, ...selectedExternalFilms].filter(match).map((x) => [filmKey(x), x])).values()];
    const resAll = ready ? todayRows({ entries: allEntries, kind, now: t, day, includePast: past && day === 0, seriesTitles }) : { rows: [], counts: { spor: 0, film: 0, dizi: 0 }, truncated: false };
    const resFilm = ready ? todayRows({ entries: filmEntries, kind: 'film', now: t, day, includePast: past && day === 0, seriesTitles }) : { rows: [], counts: { spor: 0, film: 0, dizi: 0 }, truncated: false };
    const res = {
      rows: kind === 'film' ? resFilm.rows : resAll.rows,
      counts: { ...resAll.counts, film: resFilm.counts.film },
      truncated: kind === 'film' ? resFilm.truncated : resAll.truncated,
    };
    q('#td-kinds').innerHTML = KINDS.map(([id, label]) => `<button class="td-k${id === kind ? ' on' : ''}" data-kind="${id}"${id === kind ? ' data-autofocus aria-pressed="true"' : ' aria-pressed="false"'}>${icon(KIND_ICON[id])}<span>${label}</span><small>${res.counts[id]}</small></button>`).join('');
    // Sekme adları sığmıyorsa (dar ekran, büyük yazı ölçeği) simgeler gizlenir; adın kırpılması simgeden önemlidir.
    const kindsEl = q('#td-kinds');
    kindsEl.classList.remove('compact');
    if ([...kindsEl.querySelectorAll('.td-k span')].some((n) => n.scrollWidth > n.clientWidth)) kindsEl.classList.add('compact');
    q('#td-opts').innerHTML =
      `<button class="chip${day === 0 ? ' on' : ''}" data-day="0">${icon('cal')} Bugün</button><button class="chip${day === 1 ? ' on' : ''}" data-day="1">${icon('cal')} Yarın</button>` +
      (day >= 2 ? `<button class="chip on" data-day="${day}">${icon('cal')} ${esc(dayLabel(day))}</button>` : '') +
      (day === 0 ? `<button class="chip${past ? ' on' : ''}" data-past aria-pressed="${past}">${icon('check')} Bitenler</button>` : '') +
      `<button class="chip" data-pick>${icon('tv')} Kanallar${sel.length ? `<small>${sel.length}</small>` : ''}${icon('down')}</button>` +
      (kind === 'film' ? `<button class="chip" data-film-pick>Film kanalları<small>${filmSel == null ? 'Otomatik' : filmSel.length}</small></button>` : '');
    page.setTitle(`${dayLabel(day)} TV’de`);
    page.setSub(dayDate(day));
    const el = q('#td-list');
    if (!ready) {
      dropSc();
      el.innerHTML = epgLoading
        ? '<div class="empty"><h3>Programlar yükleniyor…</h3><p>Spor yayınları, TV rehberi ve diğer içerikler hazırlanıyor.</p></div>'
        : `<div class="empty"><h3>TV rehberi yok</h3><p>${esc(epgError || 'Programlar TV rehberinden gelir. Ayarlar > TV rehberi bölümünden rehber adresi ekleyin ya da listenizin rehberini yenileyin.')}</p></div>`;
      return;
    }
    if (!res.rows.length) {
      dropSc();
      const what = KIND_EMPTY[kind];
      if (needle) {
        el.innerHTML = `<div class="empty"><h3>Sonuç yok</h3><p>“${esc(term.trim())}” ile eşleşen ${what} programı bulunamadı.</p></div>`;
        return;
      }
      el.innerHTML = `<div class="empty"><h3>${esc(dayLabel(day))} ${what} programı yok</h3><p>${sel.length ? 'Seçili kanallarda bulunamadı. “Kanallar” düğmesinden başka kanal seçebilir ya da tümünü gösterebilirsiniz.' : 'Rehberde bu türde program bulunamadı.'}${day === 0 && !past ? ' Bitenleri görmek için “Bitenler”e dokunun.' : ''}</p></div>`;
      return;
    }
    const map = byId();
    if (env.nui) return paintNui(res, map, t);
    dropSc();
    const reminders = reminderIds();
    const sourceNote = kind === 'film' && day === 0 && externalFilmDay
      ? '<p class="hint" style="padding:0 12px 8px">Kaynak: TV Yayın Akışı · ' + filmSource.films.length + ' yayın / ' + filmSource.channels.length + ' eşleşen kanal</p>'
      : '';
    const html = res.rows
      .map(({ id, p, state }, i) => {
        const it = map.get(id);
        if (!it) return '';
        const mins = Math.max(1, Math.round((p.e - p.s) / 60000));
        const pct = Math.min(100, Math.max(0, Math.round(((t - p.s) / Math.max(1, p.e - p.s)) * 100)));
        return `<div class="td-r ${state}" role="button" tabindex="0" data-i="${i}" data-k="${esc(`${id}|${p.s}`)}">
          <div class="td-t"><time>${fmtClock(p.s)}</time>${state === 'now' ? `<b class="td-now">${icon('play')}ŞİMDİ</b>` : `<small>${p.u ? '' : `${mins} dk`}</small>`}</div>
          <div class="td-m"><b>${esc(p.t || 'Program')}</b><span>${esc(it.name)}${p.c ? ` · ${esc(p.c.split(' / ')[0])}` : ''}</span>${state === 'now' ? `<i class="td-pr" style="--p:${pct}%" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><u></u></i>` : ''}</div>${logo(it.logo, it.name)}<button class="td-dots" type="button" data-more aria-label="Seçenekler">${icon('dots')}</button></div>`;
      })
      .join('');
    el.innerHTML = sourceNote + html + (res.truncated ? '<p class="hint td-more">Çok program var; ilk 400 gösteriliyor. Kanalları seçerek daraltın.</p>' : '');
    el._rows = res.rows;
  }

  // ---- yeni arayüz: üstte odaktaki programın bandı, altında zaman dilimi satırları (Şimdi yayında · Sabah · Öğleden sonra · Akşam · Gece)
  function dropSc() {
    if (!sc) return;
    sc.destroy();
    sc = null;
    const el = q('#td-list');
    el.classList.remove('td-sc');
    el.style.removeProperty('--cap-lines');
  }
  const progMins = (p) => Math.max(1, Math.round((p.e - p.s) / 60000));
  function nuiHeroHtml(x) {
    const it = x.it;
    const p = x.p;
    const upcoming = x.state === 'next' && env.reminders;
    const has = upcoming && reminderIds().has(planId('rem', it.id, p.s, env.sourceId ? env.sourceId() : 'today'));
    const kicker = x.state === 'now' ? '<b class="hero-live"><i></i>ŞİMDİ</b>' : `<b class="hero-r">${esc(fmtClock(p.s))} – ${esc(fmtClock(p.e))}</b>`;
    const meta = [it.name, p.c ? p.c.split(' / ')[0] : '', p.u ? '' : `${progMins(p)} dk`].filter(Boolean);
    return `<div class="hero-logo">${it.logo ? `<img src="${esc(it.logo)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span>${esc(String(it.name || '?').slice(0, 2).toUpperCase())}</span>`}</div><div class="sc-x"><h2 class="hero-t">${esc(p.t || 'Program')}</h2><div class="hero-m">${kicker}${meta.map((m) => `<span>${esc(m)}</span>`).join('')}</div>${p.d ? `<p class="hero-p">${esc(p.d)}</p>` : ''}<div class="sc-btns"><button class="hero-b hero-b-play" data-sc="detail">${icon('info')}<span>Ayrıntılar</span></button>${upcoming ? `<button class="hero-b" data-sc="remind">${icon('bell')}<span>${has ? 'Hatırlatıcıyı kaldır' : 'Hatırlatıcı kur'}</span></button>` : ''}</div></div>`;
  }
  function openProgram(x) {
    if (String(x.ch).startsWith('film-source:')) return env.toast && env.toast('Bu yayın akışındaki kanal canlı listenizde bulunmuyor.', 2500);
    env.programSheet(x.it, x.p);
  }
  function paintNui(res, map, t) {
    const el = q('#td-list');
    const slots = todaySlots(res.rows.filter((r) => map.get(r.id)));
    slotRows = new Map(slots.map((s) => [s.id, s.rows.map((r) => ({ id: `${r.id}|${r.p.s}`, ch: r.id, it: map.get(r.id), p: r.p, state: r.state }))]));
    el.classList.add('td-sc');
    if (!sc) {
      el.innerHTML = '';
      sc = mountShowcase(el, {
        itemsOf: (row) => slotRows.get(row.id) || [],
        titleHtml: (row) => `<span>${esc(row.name)}</span>`,
        renderCard: (x, r, c) => {
          const n = now();
          const pct = x.state === 'now' ? ((n - x.p.s) / Math.max(1, x.p.e - x.p.s)) * 100 : null;
          return lcHtml({ attrs: `data-r="${r}" data-c="${c}"`, logo: x.it.logo, name: x.it.name, title: x.p.t || 'Program', sub: `${fmtClock(x.p.s)} · ${x.it.name}`, pct, badge: x.state === 'now' ? 'ŞİMDİ' : '', cls: x.state === 'past' ? 'past' : '', tl2: true });
        },
        paint: nuiHeroHtml,
        onOpen: openProgram,
        onMore: () => env.toast && env.toast('Çok program var; “Kanallar” düğmesiyle kanalları seçerek daraltın.', 2600),
        onLongPress: (x) => x.it && !String(x.ch).startsWith('film-source:') && moreSheet(x.it, x.p),
        onHero: (a, x) => {
          if (a === 'remind') return toggleReminder(x.it, x.p);
          openProgram(x);
        },
        sizes: (el, w, h) => lcSizes(el, w, h, 3), // ad alanı 3 satır: program adı 2 satıra kadar, altında saat · kanal
        cap: 100, // bir dilimdeki program kutuları (fazlası "Tümünü gör" kutusunda; "Kanallar" süzgeciyle daraltılır)
      });
    }
    sc.setRows(slots.map((s) => ({ id: s.id, name: s.name, count: s.rows.length })), true);
  }

  function pick(filmOnly = false) {
    let term = '';
    if (filmOnly && filmSel == null) filmSel = normalizeChannels(filmSource.loaded && filmSource.channels.length ? filmSource.channels : env.liveItems().filter((it) => channelKind(it.name) === 'film').map((it) => it.id));
    let allCache = null;
    const all = () => allCache || (allCache = env.liveItems().filter((it) => env.listFor(it).length > 0));
    const pg = openPage({
      title: filmOnly ? 'Film kanallarını seç' : 'Kanalları seç',
      cls: 'td-pg td-pick',
      html: `<div class="td-ptools"><input id="td-q" type="search" placeholder="Kanal ara…" autocomplete="off"><button class="btn sm ghost" id="td-clear">${filmOnly ? 'Otomatik film kanalları' : 'Tümü (seçimi temizle)'}</button></div><p class="hint" id="td-ph"></p><div id="td-pl" class="td-list"></div>`,
      mount: () => {},
    });
    const pq = (s) => $(s, pg.el);
    const render = () => {
      const t = fold(term);
      const items = all();
      const pickItems = filmOnly && filmSource.loaded
        ? [...new Map([...items, ...env.liveItems().filter((it) => filmSource.channels.includes(String(it.id)))].map((it) => [String(it.id), it])).values()]
        : items;
      const chosen = new Set(filmOnly ? (filmSel || []) : sel);
      const shown = pickItems.filter((it) => !t || fold(it.name).includes(t)).sort((a, b) => Number(chosen.has(b.id)) - Number(chosen.has(a.id))).slice(0, 150);
      pq('#td-ph').textContent = filmOnly ? 'Yalnız seçtiğiniz kanallardaki EPG tarafından açıkça Film/Sinema olarak tanımlanan programlar gösterilir. Tür bilgisi olmayan yayınlar tahminle eklenmez.' : (sel.length ? `${sel.length} kanal seçili. Yalnız bu kanalların programları gösterilir.` : HINT_NONE);
      pq('#td-pl').innerHTML = shown.length
        ? shown.map((it) => `<div class="td-c${chosen.has(it.id) ? ' on' : ''}" role="button" tabindex="0" data-id="${esc(it.id)}" aria-pressed="${chosen.has(it.id)}">${logo(it.logo, it.name)}<div class="td-m"><b>${esc(it.name)}</b><span>${esc(it.group || '')}</span></div><i class="td-ck">${chosen.has(it.id) ? icon('check') : ''}</i></div>`).join('')
        : '<div class="empty"><p>Kanal bulunamadı. Yalnız TV rehberi bilgisi olan kanallar listelenir.</p></div>';
    };
    // Tik koyunca liste yeniden kurulmaz (odak o satırda kalır, tik anında görünür, sıra oynamaz); arka plandaki liste kullanıcı durunca güncellenir.
    const chosenNow = () => new Set(filmOnly ? (filmSel || []) : sel);
    const paintHint = () => {
      if (!filmOnly) pq('#td-ph').textContent = sel.length ? `${sel.length} kanal seçili. Yalnız bu kanalların programları gösterilir.` : HINT_NONE;
    };
    pg.el.addEventListener('click', (e) => {
      if (e.target.closest('#td-clear')) {
        if (filmOnly) {
          filmSel = null;
          env.setFilmChannels && env.setFilmChannels(null);
        } else {
          sel = [];
          env.setChannels(sel);
        }
        render();
        drawLater();
        return;
      }
      const c = e.target.closest('.td-c');
      if (!c) return;
      const id = c.dataset.id;
      if (filmOnly) {
        const chosen = filmSel || [];
        filmSel = chosen.includes(id) ? chosen.filter((x) => x !== id) : normalizeChannels([...chosen, id]);
        env.setFilmChannels && env.setFilmChannels(filmSel);
      } else {
        sel = sel.includes(id) ? sel.filter((x) => x !== id) : normalizeChannels([...sel, id]);
        env.setChannels(sel);
      }
      const on = chosenNow().has(id);
      c.classList.toggle('on', on);
      c.setAttribute('aria-pressed', String(on));
      const ck = c.querySelector('.td-ck');
      if (ck) ck.innerHTML = on ? icon('check') : '';
      paintHint();
      drawLater();
    });
    pg.el.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('td-c')) {
        e.preventDefault();
        e.target.click();
      }
    });
    pq('#td-q').addEventListener('input', (e) => {
      term = e.target.value;
      render();
    });
    render();
  }

  // ⋮ düğmesi: programın seçenekleri (ayrıntı, hatırlatıcı, dizi takibi, kanal süzgeci)
  function moreSheet(it, p) {
    const upcoming = !!env.reminders && Number.isFinite(p.s) && p.s > now();
    const remId = upcoming ? planId('rem', it.id, p.s, env.sourceId ? env.sourceId() : 'today') : '';
    const has = upcoming && reminderIds().has(remId);
    const real = !String(it.id).startsWith('film-source:');
    const sf = env.seriesFollow;
    const series = real && !!sf && sf.is(p);
    const following = series && sf.on(p);
    const rows = [
      real ? ['detail', 'info', 'Program ayrıntıları'] : null,
      upcoming ? ['remind', 'bell', has ? 'Hatırlatıcıyı kaldır' : 'Hatırlatıcı kur'] : null,
      series ? ['follow', following ? 'star-on' : 'star', following ? 'Dizi takibini bırak' : 'Diziyi takip et'] : null,
      real ? ['only', 'tv', 'Yalnız bu kanalı göster'] : null,
      sel.length ? ['all', 'check', 'Tüm kanalları göster'] : null,
    ].filter(Boolean);
    if (!rows.length) return env.toast && env.toast('Bu yayın akışındaki kanal canlı listenizde bulunmuyor.', 2500);
    const sh = openSheet({
      title: (p.t || 'Program').slice(0, 60),
      html: rows.map(([act, ic, label]) => `<button class="list-item" data-act="${act}">${icon(ic)}<span class="t">${esc(label)}</span></button>`).join(''),
    });
    sh.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      sh.close();
      const act = b.dataset.act;
      if (act === 'detail') env.programSheet(it, p);
      else if (act === 'remind') toggleReminder(it, p);
      else if (act === 'follow') sf.toggle(it, p);
      else if (act === 'only') {
        sel = [String(it.id)];
        env.setChannels(sel);
        draw();
      } else if (act === 'all') {
        sel = [];
        env.setChannels(sel);
        draw();
      }
    });
  }

  function pickDay() {
    const sh = openSheet({
      title: 'Gün seç',
      html: Array.from({ length: DAYS }, (_, d) => `<button class="list-item" data-pickday="${d}"><span class="t">${esc(dayLabel(d))}<small>${esc(dayDate(d))}</small></span>${d === day ? icon('check').replace('class="ic"', 'class="ic ok"') : ''}</button>`).join(''),
    });
    sh.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pickday]');
      if (!b) return;
      day = Number(b.dataset.pickday);
      if (day) past = false;
      sh.close();
      draw();
    });
  }

  function toggleSearch() {
    const bar = q('#td-sbar');
    const on = bar.hidden;
    bar.hidden = !on;
    q('#td-search').classList.toggle('on', on);
    q('#td-search').setAttribute('aria-pressed', String(on));
    if (on) return q('#td-s').focus();
    if (term) {
      term = '';
      q('#td-s').value = '';
      draw();
    }
  }
  q('#td-s').addEventListener('input', (e) => {
    term = e.target.value;
    draw();
  });

  root.addEventListener('click', (e) => {
    if (e.target.closest('#td-search')) return toggleSearch();
    if (e.target.closest('#td-cal')) return pickDay();
    const k = e.target.closest('[data-kind]');
    if (k) {
      kind = k.dataset.kind;
      return draw();
    }
    const d = e.target.closest('[data-day]');
    if (d) {
      day = Number(d.dataset.day);
      if (day) past = false;
      return draw();
    }
    if (e.target.closest('[data-past]')) {
      past = !past;
      return draw();
    }
    if (e.target.closest('[data-pick]')) return pick(false);
    if (e.target.closest('[data-film-refresh]')) return refreshFilmSource();
    if (e.target.closest('[data-film-pick]')) return pick(true);
    const r = e.target.closest('.td-r');
    if (r) {
      const row = (q('#td-list')._rows || [])[Number(r.dataset.i)];
      const it = row && byId().get(row.id);
      if (it && e.target.closest('[data-more]')) return moreSheet(it, row.p);
      if (it && e.target.closest('[data-bell]')) return toggleReminder(it, row.p);
      if (it && !String(it.id).startsWith('film-source:')) env.programSheet(it, row.p);
      else if (it && env.toast) env.toast('Bu yayın akışındaki kanal canlı listenizde bulunmuyor.', 2500);
    }
  });
  root.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('td-r')) {
      e.preventDefault();
      e.target.click();
    }
  });

  draw();
  // Sayfa açılır açılmaz üç veri kaynağı birlikte başlatılır: EPG (spor), film yayın akışı ve haftalık dizi akışı.
  const startupTasks = [];
  if (env.ensureEpg) {
    epgLoading = !env.epgReady();
    startupTasks.push(Promise.resolve().then(() => env.ensureEpg()).then(() => {
      epgError = '';
    }).catch((e) => {
      epgError = String((e && e.message) || e || 'TV rehberi alınamadı');
    }).finally(() => {
      epgLoading = false;
      if (root.isConnected) drawLater(0);
    }));
  }
  if (env.net) startupTasks.push(refreshFilmSource());
  if (env.net) startupTasks.push(loadSeriesWeek({ net: env.net, nowMs: now() }).then((r) => {
    seriesData = r;
    if (root.isConnected) drawLater(0);
  }).catch(() => {}));
  Promise.allSettled(startupTasks);
  // şimdi/biten durumu dakikada bir yenilenir
  const timer = setInterval(() => {
    if (!root.isConnected) return clearInterval(timer);
    drawLater(0);
  }, 60e3);
  return page;
}
