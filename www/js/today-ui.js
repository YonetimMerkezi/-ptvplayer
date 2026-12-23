// "Bugün TV'de" ekranı: TV rehberinden bugünün (ya da yarının) spor, film ve dizi programları saatleriyle; kanallar seçilebilir.
// Modül ilk kullanımda yüklenir (app.js openToday).
import { needPro } from './membership.js';
import { loc, lang } from './i18n.js';
import { esc, fmtClock, fold } from './util.js';
import { $, icon, logo, chanAlt, openPage, openSheet } from './ui.js';
import { KINDS, todayRows, todaySlots, dayStart, normalizeChannels, channelKind, kindOf, knownOther, sportsKeys, mergeFilmSources, seriesTitleKey } from './today.js';
import { tokensOf, dice } from './title-match.js';
import { SCHED_CACHE_KEY, loadSchedDay } from './sports-se.js';
import { loadClubDict } from './sports.js';
import { keyOf } from './film-lookup.js';
import { loadSeriesWeek, dayIndex, isSportsChannel, readFlowCache, refreshFlow, FLOW_FRESH_MS } from './series-flow.js';
import { istDayStart, IST_MS } from './epg-free.js';
import { channelsByName } from './sports-tv.js';
import { makePlan, planOrTwin } from './plan.js';
import { loadFilmScheduleCached } from './today-film-source.js';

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
  let slot = 'all'; // yeni arayüz: zaman dilimi çipi (all | now | morning | noon | evening | night)
  let selKey = ''; // yeni arayüz: sağ panelde gösterilen program (`kanal|başlangıç`)
  let tdRows = []; // yeni arayüz: listede çizilen programlar (sağ panel ve seçim bunlardan)
  let ptrAt = 0; // son parmak/fare basışı: odak onun yüzünden geldiyse panel seçimi odakla değişmez, tıklama yürütür

  // Spor ekranının maç listesi (gün bazlı yayın akışı: saat, takımlar, kanal adları): rehberde "Canlı Maç" gibi yazılan ya da türsüz maç programlarını
  // Spor sekmesine taşır. Önce spor ekranının kaydı okunur; Spor sekmesi açıkken seçili günün kaydı yoksa yayın akışı bir kez indirilir (yazılmaz).
  let sportDays = new Map(); // gün → { rows (yayın akışı sitesi) | events (TheSportsDB) }
  const sportTried = new Set();
  let sportVer = 0;
  function sportMatches(d0) {
    const v = sportDays.get(d0);
    if (!v && kind === 'spor' && env.net && !sportTried.has(d0)) {
      sportTried.add(d0);
      loadSchedDay({ net: env.net, dayMs: d0, nowMs: now() }).then((r) => {
        sportDays.set(d0, { src: 'se', rows: r.rows });
        sportVer++;
        if (root.isConnected) drawLater(150);
      }, () => {});
    }
    if (!v) return [];
    if (Array.isArray(v.rows)) return v.rows.filter((r) => r && Array.isArray(r.teams)).map((r) => ({ t: r.t, home: r.teams[0], away: r.teams[1], channels: r.channels || [] }));
    if (Array.isArray(v.events)) return v.events.map((e) => ({ t: e.t, home: e.home, away: e.away, channels: e.channel ? [e.channel] : [] }));
    return [];
  }
  const chanMemo = new Map();
  const chanIdsOf = (names) => {
    const k = names.join('|');
    if (!chanMemo.has(k)) chanMemo.set(k, new Set(channelsByName(env.liveItems() || [], names, 6).map((it) => String(it.id))));
    return chanMemo.get(k);
  };
  let sportMemo = { key: '', keys: new Set() };
  function sportKeysFor(list, d0) {
    const key = `${d0}|${list.length}|${sportVer}`;
    if (sportMemo.key !== key) sportMemo = { key, keys: sportsKeys(list, sportMatches(d0), chanIdsOf) };
    return sportMemo.keys;
  }

  async function refreshFilmSource() {
    if (!env.net || filmSource.loading) return;
    const token = ++filmLoadToken;
    filmSource = { ...filmSource, loading: true, error: '' };
    if (root.isConnected) drawLater(150);
    try {
      const result = await loadFilmScheduleCached({ net: env.net, cache: env.cache || null, now: now() });
      const live = env.liveItems() || [];
      const mapped = [];
      const channelIds = new Set();
      const base = new Date(now()); base.setHours(0, 0, 0, 0);
      for (const film of result.films) {
        const match = /^(\d{1,2}):(\d{2})$/.exec(film.time);
        if (!match) continue;
        const startDate = new Date(base);
        startDate.setDate(startDate.getDate() + (film.day === 1 ? 1 : 0)); // kaynakta bugünün ve yarının listesi ayrı: yarınki film yarının gününe yazılır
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
    if (root.isConnected) drawLater(150);
  }

  // Haftalık dizi akışı: Dizi akışı ekranıyla aynı kayıt kullanılır; 3 saatten yeniyse 8 sayfa yeniden indirilmez, eskiyse eski kayıt hemen görünür, yenisi gelince değişir.
  async function seriesWeek() {
    const store = env.flowStore;
    if (!store) return loadSeriesWeek({ net: env.net, nowMs: now() });
    const c = await readFlowCache(store, now());
    if (c && now() - Number(c.at || 0) < FLOW_FRESH_MS) return c;
    if (c) {
      seriesData = c;
      if (root.isConnected) drawLater(150);
    }
    try {
      return await refreshFlow({ net: env.net, store, nowMs: now(), prev: c });
    } catch (e) {
      if (c) return c;
      throw e;
    }
  }

  const dayLabel = (d) => (d === 0 ? 'Bugün' : d === 1 ? 'Yarın' : new Date(dayStart(now(), d)).toLocaleDateString(loc(), { weekday: 'long' }));
  const dayDate = (d) => new Date(dayStart(now(), d)).toLocaleDateString(loc(), { day: 'numeric', month: 'long', weekday: 'long' });

  const page = openPage({
    title: `${dayLabel(day)} TV’de`,
    sub: dayDate(day),
    lead: `<span class="pg-ico" aria-hidden="true">${icon('tv')}</span>`,
    actions: `<button class="icon-btn pg-hb" id="td-search" aria-label="Ara" aria-pressed="false">${icon('search')}</button><button class="icon-btn pg-hb" id="td-cal" aria-label="Gün seç">${icon('cal')}</button>`,
    cls: env.nui ? 'td-pg td-nx' : 'td-pg',
    html: env.nui
      // Yeni arayüz: üstte tür + gün seçici ve kanal süzgeci, altında zaman dilimi çipleri, altında program listesi | seçili programın paneli
      ? `<div class="td-nh"><div class="td-seg" id="td-kinds" role="group" aria-label="Tür"></div><div class="td-seg" id="td-days" role="group" aria-label="Gün"></div><span class="td-ext" id="td-ext"></span></div>
      <div class="td-sbar" id="td-sbar" hidden><input id="td-s" type="search" placeholder="Program veya kanal ara…" autocomplete="off" aria-label="Program veya kanal ara"></div>
      <div class="chips td-slots" id="td-opts" role="group" aria-label="Zaman"></div>
      <div class="td-nb"><section class="td-nl"><div id="td-list" class="td-list"></div></section><aside class="td-nside" id="td-side" aria-label="Program paneli"></aside></div>`
      : `<div class="td-kinds" id="td-kinds" role="group" aria-label="Tür"></div>
      <div class="td-sbar" id="td-sbar" hidden><input id="td-s" type="search" placeholder="Program veya kanal ara…" autocomplete="off" aria-label="Program veya kanal ara"></div>
      <div class="td-bar"><div class="chips" id="td-opts" role="group" aria-label="Süzgeç"></div></div>
      <div id="td-list" class="td-list"></div>`,
    mount: () => {},
  });
  const root = page.el;
  if (env.net) loadClubDict({ net: env.net, cache: env.cache || null }).then((ok) => { if (ok) { sportVer++; if (root.isConnected) drawLater(150); } }, () => {}); // kulüp sözlüğü: rehberde Türkçe yazılan takım adları
  if (env.cache) env.cache.get(SCHED_CACHE_KEY).then((c) => {
    if (c && Array.isArray(c.days)) for (const [d, v] of c.days) if (!sportDays.has(d)) sportDays.set(d, v);
    sportVer++;
    if (root.isConnected) drawLater(150);
  }).catch(() => {});
  const q = (s) => $(s, root);
  const byId = () => {
    const map = new Map(env.liveItems().map((it) => [String(it.id), it]));
    for (const x of filmSource.entries) {
      if (x.sourceOnly && !map.has(String(x.id))) map.set(String(x.id), { id: String(x.id), name: x.sourceChannel, logo: '' });
    }
    return map;
  };
  // Akıştaki kanal adları kullanıcının (on binlerce olabilen) listesinde aranır: arama dilimlere bölünür, bitince dizi satırları gelir (sayfa donmaz)
  let prepOf = null;
  let prepDone = false;
  function seriesPrepared() {
    const items = env.liveItems() || [];
    if (!env.slices || !Array.isArray(items)) return true;
    if (prepOf && prepOf.data === seriesData && prepOf.items === items) return prepDone;
    const names = [...new Set(seriesData.days.flatMap((d) => (d || []).map((r) => r.channel)))].filter((n) => !isSportsChannel(n));
    const me = (prepOf = { data: seriesData, items });
    prepDone = false;
    env.slices((until) => {
      while (names.length && me === prepOf) {
        channelsByName(items, [names.pop()]);
        if (performance.now() > until) break;
      }
      return !names.length || me !== prepOf;
    }).then(() => {
      if (me !== prepOf) return;
      prepDone = true;
      if (root.isConnected) drawLater(0);
    });
    return false;
  }
  function seriesEntries() {
    if (!seriesData || !Array.isArray(seriesData.days) || !seriesPrepared()) return [];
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
  let knownOf = null; // hesaplandığı akış
  let knownSet = new Set();
  function knownSeriesTitles() {
    if (knownOf === seriesData) return knownSet;
    knownOf = seriesData;
    const set = (knownSet = new Set());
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
    const from = dayStart(t, day);
    const map = byId();
    return seriesEntries().concat(env.epgBetween(from, from + 24 * 3600e3).map((h) => ({ id: h.id, channel: (map.get(h.id) || {}).name || '', p: h.p })));
  }

  function remList() {
    try { return ((env.reminders && env.reminders.list()) || []).filter((x) => x && x.kind === 'rem'); }
    catch { return []; }
  }
  const remPlan = (it, p) => makePlan('rem', it, p, { src: env.sourceId ? env.sourceId() : 'today' });
  // Programın hatırlatıcısı ya da aynı maça fikstürden kurulmuş ikizi (zil açık görünür, dokununca o kaldırılır)
  const remOf = (list, it, p) => planOrTwin(list, remPlan(it, p));

  function toggleReminder(it, p) {
    if (!env.reminders || !p || !Number.isFinite(p.s) || p.s <= now()) return;
    const cur = remOf(remList(), it, p);
    if (cur) {
      env.reminders.remove(cur.id);
      env.toast && env.toast('Hatırlatıcı kaldırıldı', 1800);
    } else {
      if (!needPro('remind')) return;
      const plan = remPlan(it, p);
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
  const ROW_SEL = '.td-r[data-k], .td-nr[data-k]';
  function focusKey() {
    const a = document.activeElement;
    if (!a || !root.contains(a) || a === document.body) return null;
    const row = a.closest(ROW_SEL);
    if (row) return { row: row.dataset.k, i: Number(row.dataset.i), more: !!a.closest('[data-more]') };
    for (const sel of ['[data-kind]', '[data-day]', '[data-past]', '[data-pick]', '[data-film-pick]', '[data-film-refresh]', '[data-slot]', '[data-act]', '[data-alt]']) {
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
      let rows = [...root.querySelectorAll(ROW_SEL)];
      if (!rows.some((r) => r.dataset.k === key.row) && moreRows(true)) rows = [...root.querySelectorAll(ROW_SEL)];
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
    const list = q('#td-list');
    keepRows = env.nui && keepScroll && list && list.scrollTop > 0 ? list.children.length : key && key.row ? key.i + 12 : 0;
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
    const ready = env.epgReady() || !!seriesData || (kind === 'film' && day <= 1 && filmSource.loaded);
    const needle = fold(term.trim());
    const match = (x) => !needle || fold(`${(x.p && x.p.t) || ''} ${x.channel || ''}`).includes(needle);
    // Yalnız seçili günün programları türlerine ayrılır (sayaçlar ve satırlar zaten yalnız seçili günü sayar)
    const dayFrom = dayStart(t, day);
    const dayTo = dayFrom + 24 * 3600e3;
    const allEntries = entries().filter((x) => x.p && x.p.s >= dayFrom && x.p.s < dayTo && match(x));
    const seriesTitles = knownSeriesTitles();
    const externalFilmDay = day <= 1 && filmSource.loaded && filmSource.entries.length > 0; // film kaynağı bugün ve yarını verir (filmler güne todayRows'ta ayrılır)
    const sourceFilmEntries = externalFilmDay ? filmSource.entries.filter((x) => x.sourceOnly || !sel.length || sel.includes(String(x.id))) : [];
    // Tüm EPG kanallarını tara: ulusal kanalların yanında Sinema TV, beIN Movies,
    // Movies Smart, FilmBox ve benzeri tematik film kanalları da listeye girer.
    // Rehberlerin çoğu tür vermez (ücretsiz kaynaklarda programların ~%98'inde boş): türü boş ve film uzunluğundaki programın adı
    // listenizde, Wikidata'da ya da Cinemeta'da (Türkçe adı çevrilerek de) film olarak bulunursa film sayılır (film-lookup.js; haber/yarışma/dizi gibi bilinen türe dokunmaz).
    // Haber, yarışma, söyleşi gibi türü bilinen programlar aranmaz (knownOther)
    const filmLike = (x) => !x.p.c && x.p.e - x.p.s >= FILM_MIN_MS && x.p.e - x.p.s <= FILM_MAX_MS && !channelKind(x.channel) && !kindOf(x.p) && !knownOther(x.p);
    // Aynı program bu çizimde birkaç kez sorulur: karar bir kez alınır
    const looked = new Map();
    const lookup = (x) => {
      if (!looked.has(x)) looked.set(x, filmLike(x) && env.films ? env.films.verdict(x.p.t) : '');
      return looked.get(x);
    };
    const isFilmByLookup = (x) => lookup(x) === 'film';
    // Aramanın "dizi" kararı da kullanılır (rehber tür yazmasa da Dizi sekmesine girer); spor ekranının maç listesiyle tanınan programlar Spor'a
    const isSeriesByLookup = (x) => lookup(x) === 'series';
    const sk = sportKeysFor(allEntries, dayFrom);
    const typedEntries = allEntries.map((x) => (sk.size && sk.has(`${x.id}|${x.p.s}`) ? { ...x, hint: 'spor' } : isSeriesByLookup(x) ? { ...x, hint: 'dizi' } : x));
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
    // Sitenin film listesi ile rehberdeki aynı film tek kayıt (aynı kanal, ±10 dk, benzer ad): rehberin gerçek saati ve açıklaması alınır
    const merged = mergeFilmSources(selectedExternalFilms, allEntries, (a, b) => dice(tokensOf(a), tokensOf(b)));
    const filmKey = (x) => `${String(x.id)}|${Number(x.p && x.p.s)}|${fold(String(x.p && x.p.t || ''))}`;
    const filmEntries = [...new Map([...selectedEpgFilms.filter((x) => !merged.dup.has(x)), ...merged.ext].filter(match).map((x) => [filmKey(x), x])).values()];
    const resAll = ready ? todayRows({ entries: typedEntries, kind, now: t, day, includePast: past && day === 0, seriesTitles }) : { rows: [], counts: { spor: 0, film: 0, dizi: 0 }, truncated: false };
    const resFilm = ready ? todayRows({ entries: filmEntries, kind: 'film', now: t, day, includePast: past && day === 0, seriesTitles }) : { rows: [], counts: { spor: 0, film: 0, dizi: 0 }, truncated: false };
    const res = {
      rows: kind === 'film' ? resFilm.rows : resAll.rows,
      counts: { ...resAll.counts, film: resFilm.counts.film },
      truncated: kind === 'film' ? resFilm.truncated : resAll.truncated,
    };
    const map = byId();
    const slots = env.nui ? todaySlots(res.rows.filter((r) => map.get(r.id))) : null;
    if (env.nui) paintBarsNui(res, slots);
    else {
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
    }
    page.setTitle(`${dayLabel(day)} TV’de`);
    page.setSub(dayDate(day));
    const el = q('#td-list');
    if (!ready || !res.rows.length) el._parts = null; // liste yerine açıklama yazılacak
    if (!ready) {
      clearNui();
      el.innerHTML = epgLoading
        ? '<div class="empty"><h3>Programlar yükleniyor…</h3><p>Spor yayınları, TV rehberi ve diğer içerikler hazırlanıyor.</p></div>'
        : `<div class="empty"><h3>TV rehberi yok</h3><p>${esc(epgError || 'Programlar TV rehberinden gelir. Ayarlar > TV rehberi bölümünden rehber adresi ekleyin ya da listenizin rehberini yenileyin.')}</p></div>`;
      return;
    }
    if (!res.rows.length) {
      clearNui();
      const what = KIND_EMPTY[kind];
      if (needle) {
        el.innerHTML = `<div class="empty"><h3>Sonuç yok</h3><p>“${esc(term.trim())}” ile eşleşen ${what} programı bulunamadı.</p></div>`;
        return;
      }
      el.innerHTML = `<div class="empty"><h3>${esc(dayLabel(day))} ${what} programı yok</h3><p>${sel.length ? 'Seçili kanallarda bulunamadı. “Kanallar” düğmesinden başka kanal seçebilir ya da tümünü gösterebilirsiniz.' : 'Rehberde bu türde program bulunamadı.'}${day === 0 && !past ? ' Bitenleri görmek için “Bitenler”e dokunun.' : ''}</p></div>`;
      return;
    }
    if (env.nui) return paintNui(res, slots, map, t);
    const sourceNote = kind === 'film' && externalFilmDay
      ? '<p class="hint" style="padding:0 12px 8px">Kaynak: TV Yayın Akışı · ' + filmSource.films.filter((f) => (f.day || 0) === day).length + ' yayın / ' + filmSource.channels.length + ' eşleşen kanal</p>'
      : '';
    const html = res.rows
      .map(({ id, p, state }, i) => {
        const it = map.get(id);
        if (!it) return '';
        const mins = Math.max(1, Math.round((p.e - p.s) / 60000));
        const pct = Math.min(100, Math.max(0, Math.round(((t - p.s) / Math.max(1, p.e - p.s)) * 100)));
        return `<div class="td-r ${state}" role="button" tabindex="0" data-i="${i}" data-k="${esc(`${id}|${p.s}`)}">
          <div class="td-t"><time>${fmtClock(p.s)}</time>${state === 'now' ? `<b class="td-now">${icon('play')}ŞİMDİ</b>` : `<small>${p.u ? '' : `${mins} dk`}</small>`}</div>
          <div class="td-m"><b>${esc(p.t || 'Program')}</b><span>${esc(it.name)}${p.c ? ` · ${esc(p.c.split(' / ')[0])}` : ''}</span>${state === 'now' ? `<i class="td-pr" style="--p:${pct}%" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><u></u></i>` : ''}</div>${logo(it.logo, it.name, chanAlt(it.name))}<button class="td-dots" type="button" data-more aria-label="Seçenekler">${icon('dots')}</button></div>`;
      })
      .join('');
    el.innerHTML = sourceNote + html + (res.truncated ? '<p class="hint td-more">Çok program var; ilk 400 gösteriliyor. Kanalları seçerek daraltın.</p>' : '');
    el._rows = res.rows;
  }

  // ---- yeni arayüz: solda zaman dilimlerine bölünmüş program satırları, sağda seçili programın paneli
  // Panel: canlı pencere alanı (kanal logosu, CANLI/SIRADAKİ rozeti, saat), ad, tür · süre · ilerleme, açıklama, eylemler (İzle / Hatırlat / ⋯), aynı anda yayındaki diğer kanallar.
  // Dar ekranda panel yoktur: satıra dokununca aynı içerik alttan açılan pencerede görünür.
  const progMins = (p) => Math.max(1, Math.round((p.e - p.s) / 60000));
  // Sayı içeren kısa metinler dile göre kurulur ("{0} dk" gibi genel kalıplar kullanıcı içeriğini de çevirirdi)
  const L = (tr, en) => (lang() === 'en' ? en : tr);
  const minText = (m) => L(`${m} dk`, `${m} min`);
  const durText = (ms) => {
    const m = Math.max(1, Math.round(ms / 60000));
    const h = Math.floor(m / 60);
    const r = m % 60;
    return m < 60 ? minText(m) : L(`${h} sa${r ? ` ${r} dk` : ''}`, `${h} h${r ? ` ${r} min` : ''}`);
  };
  const realCh = (x) => !String(x.ch).startsWith('film-source:');
  const panelOn = () => {
    const el = q('#td-side');
    return !!el && el.offsetWidth > 0;
  };
  const byPtr = () => Date.now() - ptrAt < 600;
  let tdAll = []; // yeni arayüz: görünen türün tüm zaman dilimlerindeki programlar ("aynı anda yayında" için)
  let selT = 0;
  function clearNui() {
    if (!env.nui) return;
    tdRows = [];
    tdAll = [];
    selKey = '';
    const side = q('#td-side');
    if (side) side.innerHTML = '';
  }
  function paintBarsNui(res, slots) {
    q('#td-kinds').innerHTML = KINDS.map(([id, label]) => `<button class="chip${id === kind ? ' on' : ''}" data-kind="${id}"${id === kind ? ' data-autofocus aria-pressed="true"' : ' aria-pressed="false"'}>${icon(KIND_ICON[id])}<span>${label}</span><small>${res.counts[id]}</small></button>`).join('');
    q('#td-days').innerHTML =
      `<button class="chip${day === 0 ? ' on' : ''}" data-day="0">Bugün</button><button class="chip${day === 1 ? ' on' : ''}" data-day="1">Yarın</button>` +
      (day >= 2 ? `<button class="chip on" data-day="${day}">${esc(dayLabel(day))}</button>` : '') +
      (day === 0 ? `<button class="chip${past ? ' on' : ''}" data-past aria-pressed="${past}">Bitenler</button>` : '');
    q('#td-ext').innerHTML =
      `<button class="chip" data-pick>${icon('tv')}<span>Kanallar</span>${sel.length ? `<small>${sel.length}</small>` : ''}</button>` +
      (kind === 'film' ? `<button class="chip" data-film-pick><span>Film kanalları</span><small>${filmSel == null ? 'Otomatik' : filmSel.length}</small></button>` : '');
    if (slot !== 'all' && !slots.some((x) => x.id === slot)) slot = 'all';
    const live = slots.find((x) => x.id === 'now');
    q('#td-opts').innerHTML = !slots.length ? '' :
      (live ? `<button class="chip live${slot === 'now' ? ' on' : ''}" data-slot="now"><i></i>Şimdi<small>${live.rows.length}</small></button>` : '') +
      `<button class="chip${slot === 'all' ? ' on' : ''}" data-slot="all">Tümü<small>${slots.reduce((n, x) => n + x.rows.length, 0)}</small></button>` +
      slots.filter((x) => x.id !== 'now').map((x) => `<button class="chip${slot === x.id ? ' on' : ''}" data-slot="${x.id}">${esc(x.name)}<small>${x.rows.length}</small></button>`).join('');
  }
  function nrowHtml(x, i, reminders) {
    const { it, p } = x;
    const live = x.state === 'now';
    const pct = live ? Math.min(100, Math.max(0, Math.round(((now() - p.s) / Math.max(1, p.e - p.s)) * 100))) : 0;
    const bell = x.state === 'next' && !!env.reminders && realCh(x) && Number.isFinite(p.s);
    const has = bell && !!remOf(reminders, it, p);
    const sub = [it.name, p.c ? p.c.split(' / ')[0] : '', live || p.u ? '' : minText(progMins(p))].filter(Boolean).join(' · ');
    return `<div class="td-nr ${x.state}${x.key === selKey ? ' sel' : ''}" role="button" tabindex="0" data-i="${i}" data-k="${esc(x.key)}"><span class="td-nt">${live ? '<b class="td-nlive"><i></i>ŞİMDİ</b>' : ''}<time>${esc(fmtClock(p.s))}</time></span>${logo(it.logo, it.name, chanAlt(it.name))}<span class="td-nm"><b>${esc(p.t || 'Program')}</b><small>${esc(sub)}</small>${live ? `<i class="td-np" style="--p:${pct}%" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><u></u></i>` : ''}</span><span class="td-ne">${bell ? `<button class="td-nbell${has ? ' on' : ''}" type="button" tabindex="-1" data-bell aria-label="${has ? 'Hatırlatıcıyı kaldır' : 'Hatırlatıcı kur'}">${icon('bell')}</button>` : ''}</span></div>`;
  }
  function panelHtml(x) {
    const { it, p } = x;
    const t = now();
    const live = x.state === 'now';
    const past = x.state === 'past';
    const pct = live ? Math.min(100, Math.max(0, Math.round(((t - p.s) / Math.max(1, p.e - p.s)) * 100))) : 0;
    const real = realCh(x);
    const bell = !live && !past && !!env.reminders && real && Number.isFinite(p.s) && p.s > t;
    const has = bell && !!remOf(remList(), it, p);
    const badge = live ? `<b class="td-nbadge live"><i></i>CANLI · ${esc(it.name)}</b>` : `<b class="td-nbadge">${past ? 'BİTTİ' : 'SIRADAKİ'} · ${esc(it.name)}</b>`;
    const genre = p.c ? p.c.split(' / ')[0] : '';
    const meta = (genre ? `<span>${esc(genre)}</span>` : '') + (p.u ? '' : `<span>${minText(progMins(p))}</span>`) +
      (live ? `<span class="td-npr"><i style="--p:${pct}%"><u></u></i>${L(`%${pct}`, `${pct}%`)} · ${esc(durText(p.e - t))} ${L('kaldı', 'left')}</span>` : past ? '' : `<span class="td-npr">${esc(durText(p.s - t))} ${L('sonra', 'from now')}</span>`);
    const acts = [];
    if (live && real && env.play) acts.push(`<button class="td-pa" type="button" data-act="watch">${icon('play')}<span>İzle</span><small>${esc(it.name)}</small></button>`);
    if (bell) acts.push(`<button class="td-pa" type="button" data-act="remind">${icon('bell')}<span>${has ? 'Hatırlatıcı açık' : 'Hatırlat'}</span></button>`);
    if (!live && real && env.play) acts.push(`<button class="td-pa" type="button" data-act="watch">${icon('play')}<span>Kanalı aç</span></button>`);
    acts.push(`<button class="td-pa dots" type="button" data-act="more" aria-label="Seçenekler">${icon('dots')}</button>`);
    const same = fold(p.t || '');
    const seen = new Set();
    const alts = same ? tdAll.filter((y) => y.ch !== x.ch && fold(y.p.t || '') === same && Math.abs(y.p.s - p.s) <= 45 * 60e3 && !seen.has(y.ch) && seen.add(y.ch)).slice(0, 4) : [];
    return `<div class="td-npv"><div class="td-nscr"><div class="td-nbig">${it.logo ? `<img src="${esc(it.logo)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span>${esc(String(it.name || '?').slice(0, 3).toUpperCase())}</span>`}</div>${badge}<span class="td-ntime">${esc(fmtClock(p.s))} – ${esc(fmtClock(p.e))}</span></div></div>
      <div class="td-npb"><h3>${esc(p.t || 'Program')}</h3><div class="td-nmeta">${meta}</div><div class="td-nacts">${acts.map((a, i) => (i === 0 ? a.replace('class="td-pa', 'class="td-pa go') : a)).join('')}</div>${p.d ? `<p class="td-nd">${esc(p.d)}</p>` : ''}
      ${alts.length ? `<h4>Aynı anda yayında <small>${L(`${alts.length} kanal`, `${alts.length} channels`)}</small></h4><div class="td-nalt">${alts.map((y) => `<button class="td-na" type="button" data-alt="${esc(y.key)}">${logo(y.it.logo, y.it.name, chanAlt(y.it.name))}<span>${esc(y.it.name)}</span><small>${esc(fmtClock(y.p.s))}</small></button>`).join('')}</div>` : ''}</div>`;
  }
  function drawSide() {
    const side = q('#td-side');
    if (!env.nui || !side || !panelOn()) return;
    const x = tdRows.find((r) => r.key === selKey);
    side.innerHTML = x ? panelHtml(x) : '<div class="td-sempty"><p>Listeden bir program seçin.</p></div>';
  }
  function markSel() {
    for (const r of root.querySelectorAll('.td-nr')) r.classList.toggle('sel', r.dataset.k === selKey);
  }
  function openProgram(x) {
    if (!realCh(x)) return env.toast && env.toast('Bu yayın akışındaki kanal canlı listenizde bulunmuyor.', 2500);
    env.programSheet(x.it, x.p);
  }
  // Panelin eylemleri (sağ panelde ve dar ekrandaki alt pencerede aynı)
  function panelAct(act, x) {
    if (act === 'watch') return env.play && env.play([x.it], 0);
    if (act === 'remind') return toggleReminder(x.it, x.p);
    if (act === 'more') return moreSheet(x.it, x.p);
  }
  function openPanelSheet(x) {
    let cur = x;
    const sh = openSheet({ title: (cur.p.t || 'Program').slice(0, 60), html: `<div class="td-nsheet">${panelHtml(cur)}</div>` });
    const box = sh.el.querySelector('.td-nsheet');
    sh.el.addEventListener('click', (e) => {
      const alt = e.target.closest('[data-alt]');
      if (alt) {
        const y = tdAll.find((r) => r.key === alt.dataset.alt);
        if (y) {
          cur = y;
          box.innerHTML = panelHtml(cur);
          sh.setTitle((cur.p.t || 'Program').slice(0, 60));
        }
        return;
      }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'remind') {
        toggleReminder(cur.it, cur.p);
        box.innerHTML = panelHtml(cur);
        return;
      }
      sh.close();
      panelAct(b.dataset.act, cur);
    });
  }
  function paintNui(res, slots, map, t) {
    const el = q('#td-list');
    const shown = slot === 'all' ? slots : slots.filter((x) => x.id === slot);
    const mk = (r) => ({ key: `${r.id}|${r.p.s}`, ch: r.id, it: map.get(r.id), p: r.p, state: r.state });
    tdAll = slots.flatMap((x) => x.rows.map(mk));
    tdRows = shown.flatMap((x) => x.rows.map(mk));
    if (!tdRows.some((x) => x.key === selKey)) {
      // Seçili program yoksa (tür, gün ya da dilim değişti) öne çıkan program: canlı olan, yoksa ilk yaklaşan
      const pick = tdRows.find((x) => x.state === 'now') || tdRows.find((x) => x.state === 'next') || tdRows[0];
      selKey = pick ? pick.key : '';
    }
    const reminders = remList();
    // Önce ekrana sığan satırlar çizilir, yüzlercesi (en çok 400) arkadan parça parça eklenir: sayfa açılınca ve her yeni veride hepsini bir anda kurmak
    // zayıf TV'de menüyü donduruyordu. Satırlar değişmediyse listeye dokunulmaz.
    const parts = [];
    let i = 0;
    for (const x of shown) {
      parts.push(`<h4 class="td-gh">${esc(x.name)}<small>${x.rows.length}</small></h4>`);
      for (let n = 0; n < x.rows.length; n++, i++) parts.push(nrowHtml(tdRows[i], i, reminders));
    }
    if (res.truncated) parts.push('<p class="hint td-more">Çok program var; ilk 400 gösteriliyor. Kanalları seçerek daraltın.</p>');
    const old = el._parts;
    if (!old || el._left !== 0 || old.length !== parts.length || old.some((h, n) => h !== parts[n]) || !el.firstChild) {
      el._parts = parts;
      const first = Math.max(FIRST_ROWS, Math.min(parts.length, keepRows));
      el.innerHTML = parts.slice(0, first).join('');
      el._left = Math.max(0, parts.length - first);
      moreLater();
    }
    drawSide();
  }
  const FIRST_ROWS = 24;
  const MORE_ROWS = 40;
  let keepRows = 0; // yeniden çizimde en az bu kadar satır hemen kurulur (kumandanın ve kaydırmanın olduğu yer kaybolmasın)
  let moreT = 0;
  // Sıradaki parçayı ekler; all: kalanın hepsi
  function moreRows(all = false) {
    clearTimeout(moreT);
    moreT = 0;
    const el = q('#td-list');
    if (!el || !el._parts || !el._left) return false;
    const from = el._parts.length - el._left;
    const n = all ? el._left : Math.min(MORE_ROWS, el._left);
    el.insertAdjacentHTML('beforeend', el._parts.slice(from, from + n).join(''));
    el._left -= n;
    moreLater();
    return true;
  }
  function moreLater() {
    const el = q('#td-list');
    if (moreT || !el || !el._left) return;
    moreT = setTimeout(() => {
      moreT = 0;
      if (!root.isConnected) return;
      if (Date.now() - lastKeyAt < 400) return moreLater(); // tuşa basılırken bekler
      moreRows();
    }, 120);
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
        ? shown.map((it) => `<div class="td-c${chosen.has(it.id) ? ' on' : ''}" role="button" tabindex="0" data-id="${esc(it.id)}" aria-pressed="${chosen.has(it.id)}">${logo(it.logo, it.name, chanAlt(it.name))}<div class="td-m"><b>${esc(it.name)}</b><span>${esc(it.group || '')}</span></div><i class="td-ck">${chosen.has(it.id) ? icon('check') : ''}</i></div>`).join('')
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
    const has = upcoming && !!remOf(remList(), it, p);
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

  root.addEventListener('pointerdown', () => {
    ptrAt = Date.now();
  }, true);
  root.addEventListener('click', (e) => {
    if (e.target.closest('#td-search')) return toggleSearch();
    if (e.target.closest('#td-cal')) return pickDay();
    const sl = e.target.closest('[data-slot]');
    if (sl) {
      slot = sl.dataset.slot;
      return draw();
    }
    const pa = e.target.closest('#td-side [data-act]');
    if (pa) {
      const x = tdRows.find((r) => r.key === selKey);
      return x && panelAct(pa.dataset.act, x);
    }
    const alt = e.target.closest('#td-side [data-alt]');
    if (alt) {
      const y = tdAll.find((r) => r.key === alt.dataset.alt);
      if (!y) return;
      if (!tdRows.some((r) => r.key === y.key)) slot = 'all'; // başka dilimdeyse tüm dilimler gösterilir
      selKey = y.key;
      draw();
      const row = [...root.querySelectorAll('.td-nr')].find((r) => r.dataset.k === y.key);
      if (row) {
        row.scrollIntoView({ block: 'nearest' });
        row.focus({ preventScroll: true });
      }
      return;
    }
    const nr = e.target.closest('.td-nr');
    if (nr) {
      const x = tdRows.find((r) => r.key === nr.dataset.k);
      if (!x) return;
      if (e.target.closest('[data-bell]')) return toggleReminder(x.it, x.p);
      if (!panelOn()) return openPanelSheet(x);
      // Panel açıkken: parmak/fare ilk dokunuşta panelde seçer; seçili satıra (ya da kumandada Tamam'a) yeniden basınca program ayrıntıları açılır
      const same = selKey === x.key;
      selKey = x.key;
      markSel();
      if (!same && e.detail > 0) return drawSide();
      return openProgram(x);
    }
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
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && (e.target.classList.contains('td-r') || e.target.classList.contains('td-nr'))) {
      e.preventDefault();
      e.target.click();
    }
    // Yeni arayüz (kumanda): satırdan Sağ → sağ panelin ilk eylemi, panelden Sol → seçili satır (dpad.js aynı hizada aday yoksa alttaki satıra sarardı)
    if (env.nui && panelOn() && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.closest) {
      const to = e.key === 'ArrowRight' ? (e.target.closest('.td-nr') ? q('#td-side [data-act]') : null) : e.target.closest('#td-side') ? q('.td-nr.sel') || q('.td-nr') : null;
      if (to) {
        e.preventDefault();
        to.focus();
      }
    }
  });
  // Yeni arayüz: odak bir satıra kumanda/klavye ile gelince sağ panel o programı gösterir (hızlı gezinmede her satır için çizilmez); dokunma/fare tıklamayla seçer
  root.addEventListener('focusin', (e) => {
    if (!env.nui || byPtr() || !panelOn()) return;
    const row = e.target.closest && e.target.closest('.td-nr');
    if (!row || row.dataset.k === selKey) return;
    selKey = row.dataset.k;
    const el = q('#td-list');
    if (el && el._left && Number(row.dataset.i) > el.children.length - 14) moreRows(); // sona yaklaşıldı: sıradakiler hazır olsun
    markSel();
    clearTimeout(selT);
    selT = setTimeout(() => root.isConnected && drawSide(), 120);
  });
  // Uzun basma (dokunmatik) / sağ tık: programın seçenekleri
  root.addEventListener('contextmenu', (e) => {
    const nr = env.nui && e.target.closest && e.target.closest('.td-nr');
    if (!nr) return;
    const x = tdRows.find((r) => r.key === nr.dataset.k);
    if (!x || !realCh(x)) return;
    e.preventDefault();
    moreSheet(x.it, x.p);
  });
  // Yeni arayüz: ekran döndürülünce panel görünürlüğü değişir; panel yeniden eşitlenir
  if (env.nui) {
    let rzT = 0;
    const onResize = () => {
      if (!root.isConnected) return window.removeEventListener('resize', onResize);
      clearTimeout(rzT);
      rzT = setTimeout(() => {
        markSel();
        drawSide();
      }, 150);
    };
    window.addEventListener('resize', onResize);
  }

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
      if (root.isConnected) drawLater(150);
    }));
  }
  if (env.net) startupTasks.push(refreshFilmSource());
  if (env.net) startupTasks.push(seriesWeek().then((r) => {
    seriesData = r;
    if (root.isConnected) drawLater(150);
  }).catch(() => {}));
  Promise.allSettled(startupTasks);
  // şimdi/biten durumu dakikada bir yenilenir
  const timer = setInterval(() => {
    if (!root.isConnected) return clearInterval(timer);
    drawLater(0);
  }, 60e3);
  return page;
}
