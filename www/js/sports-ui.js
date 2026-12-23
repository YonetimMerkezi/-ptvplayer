// Spor (futbol) ekranı: gün/lig seçimi, maç listesi, canlı skor (dakikada bir tazelenir), maçın kanalına tek dokunuşla geçiş.
// Mantık sports.js'te; burada yalnız ekran var. Uygulama ilk açıldığında yüklenmez (ana ekrandan "Spor"a basınca yüklenir).
import { needPro, hasPro } from './membership.js';
import { esc, fmtClock, fold } from './util.js';
import { scrollStep } from './dpad.js';
import { $, icon, openPage, openSheet, chanAlt } from './ui.js';
import { MATCH_LEADS, MATCH_LEAD_DEFAULT, leadLabel, matchPlanId, canRemind, makeMatchPlan } from './plan.js';
import {
  ESPN_BASE, ESPN_BASES, leagueOf, findPrograms, lgLine, loadMatches, matchRank, findProgram, slicePrograms, dayStrip, dayStart, dayLabel,
  matchesOnDay, sections, chipsFor, capSections, hasLive, noScore, isYouthMatch, DAY, loadClubDict, patchLive,
} from './sports.js';
import { LS_HOSTS, loadLiveScoreDay, mergeSources, collapseDuplicates, sameTeam, rankOf, patchLiveLs } from './sports-ls.js';
import { HAFTALI_LIGLER, ligMaci, ikinciLigMi, gruplu, ligGrubu, grupHaritasi, GRUPLAR, grupAdiOf } from './sports-lig.js';
import { turCoz, turEtiketi, turNoKomsu, turNoTablodan, gunEkle, ayniMac } from './sports-tur.js';
import { haftaCoz, eslestir } from './sports-hafta.js';
import { TABLE_IDS, TABLE_LEAGUES_ALL, TABLE_CACHE_KEY, loadStandings } from './sports-table.js';
import { loadMackolikDay, loadFiksturDay } from './sports-mk.js';
import { broadcastGroups } from './sports-detail.js';
import { TV_HOSTS, loadTvDay, tvChannelsFor, channelsByName, yerliKanal } from './sports-tv.js';
import { isImportant } from './sports-kapsam.js';
import { leagueLogos, cardColor } from './mac-tema.js';
import { SCHED_BASES, SCHED_CACHE_KEY, loadSchedDay, loadSchedDayIkili, havuz, seInfoFor, mergeSe, hizala } from './sports-se.js';
import { BADGE_HOST, badgeSearchUrl, pickBadge, sideLogo, logoHtml, nationFlags, makeLogoIndex } from './sports-logos.js';
import { FAV_CHIP, FAV_KEY, LEAD_KEY, cleanFavs, isFavSide, hasFavMatch, toggleFav, applyAutoRemind, readDone as readDoneOf } from './sports-fav.js';

const CACHE_KEY = 'sports:v1'; // ESPN maçları
const LS_CACHE_KEY = 'sports-ls:v3'; // LiveScore gün listeleri
const MK_CACHE_KEY = 'sports-mk:v2'; // Mackolik gün listeleri (LiveScore alınamazsa Türkiye ligleri için yedek)
const LS_DOWN_MS = 10 * 60e3; // LiveScore alınamadıysa bu süre yeniden denenmez; doğrudan yedek kaynağa gidilir
const LS_CACHE_DAYS = 5;
const BADGE_CACHE_KEY = 'sports-badges:v1'; // kulüp rozeti arama sonuçları (ad → adres ya da boş)
const BADGE_HIT_MS = 30 * 864e5; // bulunan rozet bu süre geçerli
const BADGE_MISS_MS = 3 * 864e5; // bulunamayan ad bu süre yeniden aranmaz
const BADGE_GAP_MS = 2200; // aramalar arası bekleme (ücretsiz anahtar dakikada ~30 istek)
const BADGE_BACKOFF_MS = 2 * 60e3; // hata/sınır aşımında bu süre aranmaz
const TV_CACHE_KEY = SCHED_CACHE_KEY; // yayın akışı (gün bazlı): hem takvim hem kanal bilgisi; yedek kaynak yalnız kanal (Bugün TV'de de okur)
const TV_FRESH_MS = 3 * 3600e3; // yayın programı sık değişmez
const SCHED_HAFIZA = {}; // yayın akışı kaynaklarının sağlığı (uygulama boyunca ortak): çöken kaynak günler boyu yeniden beklenmez
const TV_ES = 3; // haftalık görünümde aynı anda indirilen gün sayısı
const CACHE_MAX_AGE = 6 * 3600e3; // kayıtlı veri bundan eskiyse hiç gösterilmez
const FRESH_MS = 2 * 60e3; // bundan yeni veri yeniden indirilmez
const LS_FUTURE_MS = 30 * 60e3; // ileri günlerin LiveScore listesi bu süre yeni sayılır
const LS_LIVE_MS = 2 * 60e3; // canlı maç varken LiveScore günü en sık bu aralıkla yenilenir (gün yanıtı büyüktür)
const LIVE_REFRESH_MS = 60e3;
const EPG_BEFORE = 90 * 60000;
const EPG_AFTER = 20 * 60000;
const MAX_ROWS = 500;
const HAFTALI = new Set(HAFTALI_LIGLER.map((l) => l.id)); // lig düğmesine basılınca maç haftası (14. hafta gibi) görünümü açılan ligler
const TUR_BEKLE_MS = 350; // art arda hafta değiştirirken her haftaya istek atılmaz

// env: { net, store, toast, liveItems(): görünür canlı kanallar, epgBetween(from, to), play(items, index), reminders?: { list(), set(plan), remove(id) }, sourceId?(), base?, lsHosts?, tvHosts?, schedBases?, now?, nui? → yeni arayüz: vitrin + lig satırları (3 sütunlu TV düzeni yerine) }
export function openSports(env) {
  const { net, store, toast, liveItems, epgBetween, play } = env;
  const rem = env.reminders || null; // maç hatırlatıcıları (plan listesi uygulamada tutulur)
  const base = env.base || ESPN_BASE;
  const lsHosts = env.lsHosts || LS_HOSTS;
  const tvHosts = env.tvHosts || TV_HOSTS;
  const badgeHost = env.badgeHost || BADGE_HOST;
  const schedBases = env.schedBases || SCHED_BASES;
  const now = env.now || (() => Date.now());
  // TV düzeni (kumanda): üç sütun — sol lig listesi, orta maç listesi, sağ maç paneli. Telefon düzeni değişmez.
  // TiviMate tarzı (geniş ekran): TV düzeninin sol sütunu kategoriler olur (Canlı maçlar, Günün maçları, Takımlarım, Puan durumu, ligler); sağda maç
  // programı tam genişlikte, sağ panel yok: maçta Tamam doğrudan maç ayrıntısını açar. Kategoride gezerken liste anında o kategoriye geçer.
  const tm = !!env.tm;
  const nui = !tm && !!env.nui; // yeni arayüz: tek düzen — üstte kompakt gün seçici ve lig çipleri, solda maç listesi, sağda panel (seçili ligin puan durumu / seçili maçın ayrıntısı); dar ekranda panel yok
  const LIVE_CHIP = '__live'; // yeni arayüz: yalnız canlı maçlar
  const tvUi = tm || (!nui && (env.tv != null ? !!env.tv : document.documentElement.classList.contains('tv')));

  let matches = []; // birleşik liste (ESPN + diğer kaynaklarda olup ESPN'de olmayanlar)
  let espn = [];
  const lsDays = new Map(); // gün → { at, matches } (LiveScore)
  const mkDays = new Map(); // gün → { at, matches } (Mackolik; yalnız Türkiye ligleri)
  const lsPending = new Map(); // gün → devam eden indirme (LiveScore, olmazsa Mackolik)
  let lsDownAt = 0;
  let mkErr = '';
  let mkDetail = '';
  let lsBusy = 0;
  let lsErr = '';
  let lsDetail = '';
  let espnErr = '';
  let espnDetail = '';
  const tvDays = new Map(); // gün → { at, src: 'se'|'tsdb', rows (Spor Ekranı) | events (TheSportsDB), seNote? }
  const tvPending = new Map();
  const tvFailAt = new Map(); // gün → son başarısız deneme (art arda denenmez)
  let tvErr = '';
  let tvDetail = '';
  let tvFor = new Map(); // maç kimliği → yayın listesindeki kanal adları
  let tvLogo = new Map(); // maç kimliği → { kanal adı (sadeleşmiş): logo adresi }
  const logoByName = new Map(); // kanal adı → listenizdeki karşılığının logosu
  const badges = new Map(); // takım adı (sadeleşmiş) → { u: rozet adresi | '', at }
  const badgeQ = []; // aranacak takım adları
  let badgeBusy = false;
  let badgePause = 0;
  let badgeSaveT = 0;
  let showDiag = false; // durum satırına dokununca teknik ayrıntı açılır
  let fetchedAt = 0;
  let failed = [];
  let err = '';
  let errDetail = '';
  let loading = false;
  let day = dayStart(env.focusT || now()); // ana sayfadaki maç kartından gelindiyse o maçın günü
  let lg = '';
  let grup = ''; // TFF 2. Lig'de seçili grup ('beyaz' | 'kirmizi'); öteki liglerde ''
  // Lig görünümü (HAFTALI liglerden biri seçiliyken): gün şeridi yerine ‹ hafta ›; hedef = hangi turun aranacağı, tur = bulunan tur, turRef = numara çıkarmak için komşu tur
  let hedef = { merkez: dayStart(now()), yon: 0, no: 0, hafta: 0, sezon: '', guncel: true }; // hafta: istenen hafta numarası (0 = güncel)
  let tur = null;
  let turRef = null;
  let turYuk = false;
  let turHata = '';
  let turN = 0; // her yeni yükleme/değişiklikte artar: eskiyen yüklemeler sonucu atılır
  let turT = 0;
  const turOnb = new Map(); // lig → Map(gün → o günün lig maçları): gün gün yöntemde günler yeniden indirilmez
  const hafOnb = new Map(); // ligId|sezon|no → hafta listesi (TheSportsDB)
  let ligRows = new Map(); // lig görünümünde çizilen satırlar (kimlik → maç): yalnız hafta listesinde olan maçlara da dokunulabilsin
  const tabloOnb = new Map(); // lig → puan durumu grupları (hafta numarası ikinci kaynaktan gelmezse tablodan çıkarılır)
  let favs = cleanFavs(store.pref(FAV_KEY, []));
  let chan = new Map(); // maç kimliği → { item, p }
  let byId = new Map();
  let timer = 0;
  let firstPick = true;

  const phoneHtml = `<div class="sp-top"><div class="chips" id="sp-days" role="group" aria-label="Gün"></div><small id="sp-upd" aria-live="polite"></small><button class="sp-table-btn" id="sp-tab" aria-label="Puan durumu" title="Puan durumu">${icon('list')}<span>Puan durumu</span></button><button class="icon-btn" id="sp-ref" aria-label="Skorları yenile">${icon('refresh')}</button></div>
      <div class="chips" id="sp-lgs" role="group" aria-label="Lig"></div>
      <div id="sp-list" class="sp-list"><div class="empty"><p>Maçlar yükleniyor…</p></div></div>`;
  const tvHtml = `<div class="sp-tv3${tm ? ' tm-host' : ''}">
      <aside class="sp-c1${tm ? ' tm-cats' : ''}"><div class="sp-c1h"><small id="sp-upd" aria-live="polite"></small><button class="sp-table-btn" id="sp-tab" aria-label="Puan durumu" title="Puan durumu">${icon('list')}<span>Puan durumu</span></button><button class="icon-btn" id="sp-ref" aria-label="Skorları yenile">${icon('refresh')}</button></div><div class="sp-lgv" id="sp-lgs" role="group" aria-label="Lig"></div></aside>
      <section class="sp-c2${tm ? ' tm-main' : ''}"><div class="chips" id="sp-days" role="group" aria-label="Gün"></div><div id="sp-list" class="sp-list"><div class="empty"><p>Maçlar yükleniyor…</p></div></div></section>
      <aside class="sp-c3" id="sp-side" aria-label="Maç özeti"><div id="sp-sa"></div><div class="sp-sbd" id="sp-sbd"><div id="sp-sk"></div><div class="sp-emb" id="sp-emb" hidden></div></div></aside>
    </div>`;
  // Yeni arayüz: üstte gün seçici (Dün / Bugün / Yarın / tarih), güncelleme durumu ve yenile; altında tek satır lig çipleri; altında liste | panel
  const nuiHtml = `<div class="sp-nh"><div class="sp-seg" id="sp-days" role="group" aria-label="Gün"></div><small id="sp-upd" aria-live="polite"></small><button class="sp-table-btn" id="sp-tab" aria-label="Puan durumu" title="Puan durumu">${icon('list')}<span>Puan durumu</span></button><button class="icon-btn" id="sp-ref" aria-label="Skorları yenile">${icon('refresh')}</button></div>
      <div class="chips sp-nlg" id="sp-lgs" role="group" aria-label="Lig"></div>
      <div class="sp-nb"><section class="sp-nl"><div id="sp-list" class="sp-list"><div class="empty"><p>Maçlar yükleniyor…</p></div></div></section>
      <aside class="sp-c3 sp-nside" id="sp-side" aria-label="Lig ve maç paneli"><div id="sp-sa"></div><div class="sp-sbd" id="sp-sbd"><div id="sp-sk"></div><div class="sp-emb" id="sp-emb" hidden></div></div></aside></div>`;
  // gün çipleri, güncelleme durumu ve yenile düğmesi tek satırda (dar ekranda durum + yenile üstte, günler altta)
  const page = openPage({
    title: 'Spor · Futbol',
    cls: tm ? 'sp-pg sp-tvx sp-tmx' : tvUi ? 'sp-pg sp-tvx' : nui ? 'sp-pg sp-nx' : 'sp-pg',
    html: tvUi ? tvHtml : nui ? nuiHtml : phoneHtml,
    mount: () => {},
  });
  const root = page.el;
  // Kulüp sözlüğü (oturumda bir kez; 7 gün saklanır): gelince maçlar ve kanalları sözlükle yeniden eşleşir
  loadClubDict({ net, cache: store && store.cache }).then((ok) => {
    if (!ok || !root.isConnected || !matches.length) return;
    recompute();
    matchChannels();
    keepFocus(draw);
  }, () => {});
  const q = (s) => $(s, root);

  // ---- kanal eşleştirme: TV rehberindeki program başlığından ----
  function matchChannels() {
    matchTv();
    chan = new Map();
    const items = liveItems() || [];
    byId = new Map(items.map((i) => [i.id, i]));
    const t0 = now();
    const upcoming = matches.filter((m) => m.state !== 'post' && !m.off);
    if (!upcoming.length || !byId.size) return;
    const from = Math.min(...upcoming.map((m) => m.t)) - EPG_BEFORE;
    const to = Math.max(...upcoming.map((m) => m.t)) + EPG_AFTER;
    let hits = [];
    try {
      hits = (epgBetween(Math.max(from, t0 - 6 * 3600e3), to) || []).filter((h) => byId.has(h.id) && yerliKanal(byId.get(h.id))); // FR/DE/AZ… ön ekli yabancı kanallar rehber eşleşmesine girmez
    } catch {
      hits = [];
    }
    if (!hits.length) return;
    hits.sort((a, b) => a.p.s - b.p.s);
    for (const m of upcoming) {
      const found = findProgram(m, slicePrograms(hits, m.t - EPG_BEFORE, m.t + EPG_AFTER));
      if (found) chan.set(m.id, { item: byId.get(found.id), p: found.p });
    }
  }

  // ---- çizim ----
  const score = (m) => {
    if (m.home.score == null || m.away.score == null) return '';
    const pen = m.home.pen != null && m.away.pen != null && m.state === 'post' ? `<small> (${m.home.pen}-${m.away.pen})</small>` : '';
    return `<b class="sp-sc">${m.home.score} – ${m.away.score}${pen}</b>`;
  };

  // Listenizde bu adla bulunan kanalın logosu (ad başına bir kez aranır)
  function playlistLogo(name) {
    if (!logoByName.has(name)) {
      let logo = '';
      try {
        const it = channelsByName(liveItems() || [], [name], 1)[0];
        logo = (it && it.logo) || '';
      } catch {
        logo = '';
      }
      logoByName.set(name, logo);
    }
    return logoByName.get(name);
  }

  // Maçın yayıncı kanalı: kaynağın yazdığı ad önce gelir (örn. beIN Sports 1; listenizdeki kanalla eşleştirme dokununca yapılır), yoksa TV rehberinden bulunan kanal.
  function chInfo(m) {
    const ch = chan.get(m.id);
    const names = tvFor.get(m.id) || [];
    if (names.length) return { label: names[0], logos: [(tvLogo.get(m.id) || {})[fold(names[0])], playlistLogo(names[0]), ...chanAlt(names[0])], names };
    if (ch) return { label: ch.item.name, logos: [ch.item.logo, ...chanAlt(ch.item.name)], names };
    return { label: '', logos: [], names };
  }
  // logos: sırayla denenecek adresler; hiçbiri yüklenemezse kanalın adı yazılır
  const chImg = (label, logos) => {
    const [src, ...alt] = [...new Set((logos || []).filter(Boolean))];
    return src
      ? `<img src="${esc(src)}"${alt.length ? ` data-alt="${esc(alt.join('|'))}"` : ''} alt="${esc(label)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.dataset.alt?zvImg(this):this.replaceWith(document.createTextNode(this.alt))">`
      : `<span>${esc(label)}</span>`;
  };

  // Sağdaki kutu: kanalın logosu (yoksa adı); bilgi yoksa "Yayın yok". Biten maçta kutu yok.
  function chBox(m) {
    if (m.state === 'post' || m.off) return '';
    const { label, logos, names } = chInfo(m);
    if (!label) return '<div class=\"sp-cb none\">Yayın yok</div>';
    const more = names.length > 1 ? `<small>+${names.length - 1}</small>` : '';
    return `<div class="sp-cb" title="${esc(names.length ? names.join(', ') : label)}">${chImg(label, logos)}${more}</div>`;
  }

  // ---- takım simgeleri: bayrak (milli takım) / ESPN logosu / rozet araması ----
  const bkey = (name) => fold(name);
  // Rozet adresi; boyut eki: satırda '/tiny' (50px), ayrıntı başlığında '/small' (200px)
  const badgeOf = (name, size = 'tiny') => {
    const e = badges.get(bkey(name));
    return e && e.u ? `${e.u}/${size}` : knownLogo(name);
  };
  const asked = new Set(); // bu oturumda aranan (ya da kuyruktaki) adlar
  function saveBadgesSoon() {
    clearTimeout(badgeSaveT);
    badgeSaveT = setTimeout(() => {
      const map = {};
      for (const [k, v] of [...badges].slice(-600)) map[k] = [v.u, v.at];
      Promise.resolve(store.cache.set(BADGE_CACHE_KEY, { at: now(), map })).catch(() => {});
    }, 1500);
  }
  let redrawT = 0;
  function redrawSoon() {
    clearTimeout(redrawT);
    redrawT = setTimeout(() => {
      if (page.el.isConnected) drawList();
    }, 400);
  }
  async function runBadges() {
    if (badgeBusy) return;
    badgeBusy = true;
    try {
      while (badgeQ.length && page.el.isConnected && now() >= badgePause) {
        const name = badgeQ.shift();
        try {
          const json = await net.json(badgeSearchUrl(name, badgeHost), { fast: true });
          badges.set(bkey(name), { u: pickBadge(json, name), at: now() });
          saveBadgesSoon();
          redrawSoon();
        } catch {
          // sınır aşımı/ağ hatası: bir süre aranmaz, sonuç kaydedilmez (sonra yeniden denenir)
          badgePause = now() + BADGE_BACKOFF_MS;
          asked.delete(bkey(name));
          for (const n of badgeQ.splice(0)) asked.delete(bkey(n));
          break;
        }
        await new Promise((r) => setTimeout(r, env.badgeGapMs ?? globalThis.__sportsBadgeGapMs ?? BADGE_GAP_MS)); // __sportsBadgeGapMs: yalnız testler için
      }
    } finally {
      badgeBusy = false;
    }
  }
  // Görünen maçlarda logosu olmayan kulüpler için rozet araması (milli takım maçlarında bayrak olduğu için aranmaz)
  function queueBadges(rows) {
    // oynanmamış/canlı maçlar önce (biten maçın rozeti sonra aranır)
    for (const m of [...rows.filter((x) => x.state !== 'post'), ...rows.filter((x) => x.state === 'post')]) {
      if (nationFlags(m.home.name, m.away.name)) continue;
      for (const side of [m.home, m.away]) {
        const k = bkey(side.name);
        if (side.logo || side.logoAlt || asked.has(k) || !k || knownLogo(side.name)) continue;
        const e = badges.get(k);
        if (e && now() - e.at < (e.u ? BADGE_HIT_MS : BADGE_MISS_MS)) continue;
        asked.add(k);
        badgeQ.push(side.name);
      }
    }
    if (badgeQ.length) runBadges();
  }
  const teamHtml = (side, other) => `<span class="sp-tm">${favs.length && isFavSide(favs, side) ? '<i class="sp-fv" aria-label="Takip ediliyor">★</i>' : ''}${logoHtml(sideLogo(side, other, badgeOf), side.label, esc)}<span>${esc(side.label)}</span></span>`;

  // ---- maç hatırlatıcısı: satırdaki zil (dokunmatik; kumandada ayrıntı sayfasındaki seçeneklerle kurulur) ----
  let remIds = new Set();
  const bellAttrs = (on) => `aria-label="${on ? 'Hatırlatıcıyı kaldır' : 'Maç için hatırlat'}" title="${on ? 'Hatırlatıcıyı kaldır' : 'Maç için hatırlat'}"`;
  const bellHtml = (m) => (rem && canRemind(m, now()) ? `<button class="sp-bell${remIds.has(matchPlanId(m)) ? ' on' : ''}" tabindex="-1" data-bell ${bellAttrs(remIds.has(matchPlanId(m)))}>${icon('bell')}</button>` : '');

  function loadRem() {
    try {
      remIds = new Set(((rem && rem.list()) || []).map((x) => x.id));
    } catch {
      remIds = new Set();
    }
  }

  // Listedeki zilleri kurulu hatırlatıcılara göre tazeler (yeniden çizmeden: kaydırma yeri bozulmaz)
  function syncBells() {
    loadRem();
    for (const row of root.querySelectorAll('.sp-m, .sp-nm')) {
      const b = row.querySelector('.sp-bell');
      const m = b && (matches.find((x) => x.id === row.dataset.id) || ligRows.get(row.dataset.id));
      if (!m) continue;
      const on = remIds.has(matchPlanId(m));
      b.classList.toggle('on', on);
      b.setAttribute('aria-label', on ? 'Hatırlatıcıyı kaldır' : 'Maç için hatırlat');
      b.setAttribute('title', on ? 'Hatırlatıcıyı kaldır' : 'Maç için hatırlat');
    }
  }

  // Hatırlatıcıda dokununca açılacak kanal ve bildirimde görünecek yayıncı: rehberdeki eşleşme, yoksa yayın listesindeki ad; yayın bilgisi yoksa lig adı
  function remindInfo(m) {
    const ch = chan.get(m.id);
    const names = tvFor.get(m.id) || [];
    let item = ch && ch.item;
    if (!item && names.length) item = channelsByName(liveItems() || [], names, 1)[0];
    return { chId: item ? item.id : '', chName: names[0] || (item && item.name) || lgLine(m), src: env.sourceId ? env.sourceId() : '' };
  }

  function setReminder(m, lead) {
    if (!canRemind(m, now())) {
      toast('Bu maç başladı ya da bitti; hatırlatıcı kurulamaz', 2600);
      return null;
    }
    if (!needPro('remind')) return null;
    const plan = rem.set(makeMatchPlan(m, { lead, ...remindInfo(m) }));
    try {
      store.setPref(LEAD_KEY, lead);
    } catch {
      /* son seçim kaydedilemedi */
    }
    const when = m.t - lead * 60000;
    toast(when - now() < 5000 ? 'Maç yakında başlıyor; hemen haber verilir' : `Hatırlatıcı kuruldu · ${fmtClock(when)} (${leadLabel(lead)})`, 2800);
    syncBells();
    return plan;
  }

  function clearReminder(m) {
    rem.remove(matchPlanId(m));
    toast('Hatırlatıcı kaldırıldı', 1800);
    syncBells();
  }

  function toggleBell(m) {
    if (remIds.has(matchPlanId(m))) clearReminder(m);
    else setReminder(m, Number(store.pref(LEAD_KEY, MATCH_LEAD_DEFAULT)));
  }

  // ---- favori takımlar: takip edilen takımların oynanmamış maçları için hatırlatıcı kendiliğinden kurulur ----
  // Aynı maç tekrar kurulmaz (kaldırdığınız hatırlatıcı geri gelmez); takip bırakılırsa kendiliğinden kurulanlar kaldırılır.
  const readDone = () => readDoneOf(store);
  function autoRemind() {
    if (!rem || !favs.length || !matches.length || !hasPro('teamfollow')) return 0;
    const ids = applyAutoRemind({ matches, favs, rem, store, now: now(), info: remindInfo });
    if (ids.length) syncBells();
    return ids.length;
  }

  // Takımı takip eder / bırakır; döner: takip ediliyor mu
  function toggleTeam(side, lg) {
    if (!isFavSide(favs, side) && !needPro('teamfollow')) return false; // takibi bırakmak her zaman serbest
    const r = toggleFav(favs, side, lg);
    if (r.full) {
      toast('En fazla 30 takım takip edilebilir', 2600);
      return false;
    }
    favs = r.favs;
    try {
      store.setPref(FAV_KEY, favs);
    } catch {
      /* kayıt başarısız */
    }
    const name = side.label || side.name;
    if (r.on) {
      const n = autoRemind();
      toast(n ? `${name} takip ediliyor · ${n} maç için hatırlatıcı kuruldu` : `${name} takip ediliyor`, 2800);
    } else {
      // takipten çıkınca, yalnızca bu takım yüzünden kendiliğinden kurulmuş hatırlatıcılar kalkar
      if (rem) {
        loadRem();
        const done = new Set(readDone());
        let n = 0;
        for (const m of matches) {
          const id = matchPlanId(m);
          if (done.has(id) && remIds.has(id) && !hasFavMatch(favs, m) && canRemind(m, now())) {
            rem.remove(id);
            n++;
          }
        }
        if (n) syncBells();
      }
      toast(`${name} takipten çıkarıldı`, 2200);
    }
    if (page.el.isConnected) draw();
    return r.on;
  }

  function rowHtml(m) {
    const when = m.state === 'in' ? `<span class="sp-live">${esc(m.text)}</span>` : m.state === 'post' || m.off ? `<span class="sp-ft">${esc(m.text)}</span>` : noScore(m, now()) ? `<span class="sp-ft">Skor yok</span>` : `<time>${fmtClock(m.t)}</time>${bellHtml(m)}`;
    const sc = score(m);
    const title = `${teamHtml(m.home, m.away)}<span class="sp-vs">${sc ? ` ${sc} ` : ' - '}</span>${teamHtml(m.away, m.home)}`;
    const lgl = ligMod() ? (/hafta/i.test(m.round || '') ? '' : m.round || '') : lgLine(m); // lig görünümünde lig adı ve hafta numarası üstte
    return `<div class="sp-m${m.state === 'in' ? ' on' : ''}" role="button" tabindex="0" data-id="${esc(m.id)}">
      <div class="sp-main"><div class="sp-l1"><span class="sp-when">${when}</span><span class="sp-tt">${title}</span></div>${lgl ? `<div class="sp-l2">${esc(lgl)}</div>` : ''}</div>${chBox(m)}</div>`;
  }

  // Çizimler odağı korur ve içerik değişmediyse DOM'a dokunmaz: rozet/logo geldikçe yinelenen yeniden çizim, kumandada odaktaki satırı yok edip
  // bir sonraki tuşta odağı gün çiplerine fırlatıyordu.
  const drawn = new Map();
  function put(el, html) {
    if (drawn.get(el) === html && el.isConnected) return false;
    drawn.set(el, html);
    el.innerHTML = html;
    return true;
  }
  const drawChips = () => keepFocus(drawChipsNow);
  const drawList = () => {
    keepFocus(drawListNow);
    if (panelUi) {
      markSel();
      drawSide();
    }
  };

  const ligMod = () => HAFTALI.has(lg);
  const ligAdi = (id) => (HAFTALI_LIGLER.find((l) => l.id === id) || {}).name || id;
  // Numara: kaynak verisinden; yoksa komşu turdan; yoksa önceki çözümden (güncel turda ayrıca puan durumundan: numaraTamamla)
  const turNumarali = (x, ref, yon) => {
    if (!x) return null;
    const c = Object.assign({}, x);
    if (!c.no) c.no = turNoKomsu(x, ref, yon) || hedef.no || 0;
    return c;
  };
  const turBasligi = () => (tur ? turEtiketi(tur) : turYuk ? 'Hafta aranıyor…' : 'Hafta bulunamadı');

  // ---- TFF 2. Lig: Beyaz / Kırmızı grup ayrı gösterilir ----
  let gmFor = null;
  let gmN = -1;
  let gmFn = () => '';
  // KÖK NEDEN DÜZELTMESİ: öğrenilen takım→grup eşleşmeleri oturumlar arasında saklanır (Puan durumu, yüklü maçlardan bağımsız grupları tanısın).
  const GRUP_KEY = 'sports-grup:v1';
  let gmSaved = {};
  let gmSavedN = 0;
  (async () => {
    try {
      const c = await store.cache.get(GRUP_KEY);
      if (c && c.map && typeof c.map === 'object') {
        gmSaved = c.map;
        gmSavedN = Object.keys(gmSaved).length;
        gmFor = null; // harita yeniden kurulsun
      }
    } catch {
      /* kayıtlı eşleşme yok */
    }
  })();
  const grupFn = () => {
    if (gmFor !== matches || gmN !== matches.length) {
      gmFor = matches;
      gmN = matches.length;
      gmFn = grupHaritasi(matches, 'tff.2', gmSaved);
      const ogr = gmFn.ogrenilen();
      const n = Object.keys(ogr).length;
      if (n > gmSavedN) {
        gmSaved = ogr;
        gmSavedN = n;
        Promise.resolve(store.cache.set(GRUP_KEY, { at: now(), map: ogr })).catch(() => {});
      }
    }
    return gmFn;
  };
  const grupOfM = (m) => ligGrubu(m, 'tff.2') || grupFn()(m.home.name) || grupFn()(m.away.name);
  const grupBilinir = () => matches.some((x) => ligMaci(x, 'tff.2') && ligGrubu(x, 'tff.2')); // hiçbir maçta grup adı yoksa süzülmez (kaynak çökmüşse tümü görünür)
  const ligGrupAdi = (id, g) => (g ? `${ligAdi(id)} · ${grupAdiOf(id, g)}` : ligAdi(id));

  // ---- takım logosu dizini: bir kaynakta logosu olmayan takım, başka maçta ya da puan durumunda görülen logosuyla gösterilir ----
  const logoIdx = makeLogoIndex();
  const learnLogo = (name, url) => logoIdx.learn(name, url);
  let logoFor = null;
  let logoN = -1;
  const knownLogo = (name) => {
    if (logoFor !== matches || logoN !== matches.length) {
      logoFor = matches;
      logoN = matches.length;
      for (const m of matches) for (const x of [m.home, m.away]) if (x.logo) logoIdx.learn(x.name, x.logo);
    }
    return logoIdx.find(name);
  };
  // kayıtlı puan durumlarındaki logolar (tablo sayfası açılmış olmasa da önceki oturumdan kalan)
  (async () => {
    try {
      const c = await store.cache.get(TABLE_CACHE_KEY);
      let n = 0;
      for (const [, v] of c && Array.isArray(c.map) ? c.map : []) for (const g of (v && v.groups) || []) for (const r of g.rows || []) if (r.logo) (learnLogo(r.name, r.logo), n++);
      if (n && page.el.isConnected) redrawSoon();
    } catch {
      /* kayıtlı tablo yok */
    }
  })();

  // ---- TV düzeni: sol lig listesi (canlı maç sayacıyla), seçili maç ve sağ panel ----
  const liveIn = (pred) => matches.filter((m) => m.state === 'in' && !m.off && pred(m)).length;
  const inAll = (m) => !!leagueOf(m.lg) || !((m.grp || 'oth') === 'oth' && m.src === 'ls'); // “Tümü” sayısıyla aynı kural (chipsFor)
  function lgsTvHtml(all, chips, favN, sayi) {
    const item = (id, name, n, live, cls = '', g = '') => `<button class="sp-lgb${cls}${lg === id && grup === g ? ' on' : ''}" data-lg="${esc(id)}"${g ? ` data-grup="${g}"` : ''}${lg === id && grup === g ? ' data-autofocus' : ''}><span class="nm">${esc(name)}</span>${live ? `<i class="lv" aria-label="${live} canlı maç">${live}</i>` : ''}${n ? `<small>${n}</small>` : ''}</button>`;
    const lm = ligMod();
    const liveN = liveIn(inAll);
    const tmTop = tm
      ? (liveN ? item(LIVE_CHIP, 'Canlı maçlar', liveN, 0, ' live') : '') + item('', 'Günün maçları', all, liveN) +
        `<button class="sp-lgb sp-lgtab" data-tmtab="1"><span class="nm">Puan durumu</span></button>`
      : '';
    return (tm ? tmTop : item('', 'Tümü', all, liveIn(inAll))) +
      (favs.length ? item(FAV_CHIP, '★ Takımlarım', favN, liveIn((m) => hasFavMatch(favs, m)), ' fav') : '') +
      HAFTALI_LIGLER.map((l) => gruplu(l.id)
        ? GRUPLAR[l.id].map((g) => item(l.id, `${l.name} · ${g.name.replace(' Grup', '')}`, lm ? 0 : sayi(l.id, g.id), liveIn((m) => ligMaci(m, l.id) && grupOfM(m) === g.id), '', g.id)).join('')
        : item(l.id, l.name, lm ? 0 : sayi(l.id), liveIn((m) => ligMaci(m, l.id)))).join('') +
      chips.filter((c) => !HAFTALI.has(c.id)).map((c) => item(c.id, c.name, c.count, liveIn(c.id.startsWith('g:') ? (m) => !leagueOf(m.lg) && (m.grp || 'oth') === c.id.slice(2) : (m) => m.lg === c.id))).join('');
  }

  let selId = env.focus || ''; // sağ panelde gösterilen maç (odak bir satıra gelince o maç seçilir); ana sayfadaki maç kartından gelindiyse o maç
  let focusOnce = env.focus || ''; // ana sayfadan gelinen maçın satırına ilk çizimde bir kez odaklanılır
  let lgLogoOf = () => '';
  let selT = 0;
  let tvRows = []; // ortadaki listede çizilen maçlar
  let sideGroups = []; // sağ paneldeki kanal grupları (tıklanınca bunlardan açılır)
  const findMatch = (id) => matches.find((x) => x.id === id) || ligRows.get(id) || tvRows.find((x) => x.id === id) || null;
  const ROWS = '.sp-m, .sp-nm'; // maç satırları (klasik/TV düzeni ve yeni arayüz)
  const panelUi = tvUi || nui; // sağda maç paneli olan düzenler
  // Yeni arayüzde panel dar ekranda (CSS) gizlidir; gizliyken çizilmez, satıra dokunmak doğrudan ayrıntıyı açar
  const sideOn = () => {
    if (tm) return false; // TiviMate tarzı: sağ panel yok, maçta Tamam ayrıntıyı açar
    if (tvUi) return true;
    const el = nui ? q('#sp-side') : null;
    return !!el && el.offsetWidth > 0;
  };
  const kbdOn = () => document.documentElement.classList.contains('kbd');
  let ptrAt = 0; // son parmak/fare basışı: odak onun yüzünden geldiyse (kumanda gezinmesi değil) panel seçimi odakla değişmez, tıklama yürütür
  const byPtr = () => Date.now() - ptrAt < 600;
  function markSel() {
    for (const r of root.querySelectorAll(ROWS)) r.classList.toggle('sel', r.dataset.id === selId);
  }
  // Maçın rehberde göründüğü kanallar (sports-detail-ui.js channelsFor ile aynı kural; o modül yalnız ayrıntı açılınca yüklenir)
  function sideChannels(m) {
    const byId = new Map((liveItems() || []).map((i) => [i.id, i]));
    if (!byId.size) return [];
    let hits = [];
    try {
      hits = (epgBetween(m.t - EPG_BEFORE, m.t + EPG_AFTER) || []).filter((h) => byId.has(h.id) && yerliKanal(byId.get(h.id)));
    } catch {
      hits = [];
    }
    const seen = new Set();
    const out = [];
    for (const h of findPrograms(m, hits)) {
      if (seen.has(h.id)) continue;
      seen.add(h.id);
      out.push({ item: byId.get(h.id), p: h.p });
      if (out.length >= 12) break;
    }
    // Kanal + saat: yayın akışının söylediği kanalda maç saatini kapsayan uzun program (rehber "Canlı Maç" ya da kısaltmayla yazsa da) maçın yayınıdır;
    // rehber yayın akışını doğrulamış olur ("Rehberinizde" grubunda programıyla görünür)
    const names = tvFor.get(m.id) || [];
    if (names.length) {
      const ids = new Set(channelsByName(liveItems() || [], names, 6).map((i) => i.id));
      for (const h of hits) {
        const p = h.p;
        if (seen.has(h.id) || !ids.has(h.id) || !(p.s >= m.t - 30 * 60e3 && p.s <= m.t + 15 * 60e3 && p.e > m.t && p.e - p.s >= 60 * 60e3)) continue;
        seen.add(h.id);
        out.push({ item: byId.get(h.id), p });
        if (out.length >= 12) break;
      }
    }
    return out;
  }
  const sideGroupHtml = (g, gi) => `<div class="sp-sg"><h5>${esc(g.title)}</h5>${g.note ? `<p class="sp-snote">${esc(g.note)}</p>` : ''}${g.channels.map((c, i) => `<div class="sp-sch" role="button" tabindex="0" data-sch="${gi}.${i}"><span class="nm">${esc(c.item.name)}</span>${c.p ? `<small>${fmtClock(c.p.s)}</small>` : ''}${icon('play')}</div>`).join('')}</div>`;
  // Sağ panel: üstte maç kartı ve sekmeler, altta seçili sekmenin içeriği.
  // Skor = yayın kanalları; Olaylar / Kadro / İstatistik = ayrıntı ekranının aynısı panelin içinde (Pro); Puan durumu = ligin tablosu, iki takım vurgulu.
  const SIDE_TABS = [['skor', 'Skor'], ['olay', 'Olaylar'], ['kadro', 'Kadro'], ['ist', 'İstatistik'], ['puan', 'Puan durumu']];
  let sideTab = 'skor';
  let embedFor = ''; // ayrıntısı panele gömülü maç
  let embedT = 0;
  const cardHtml = (m) => {
    const done = m.state === 'post' || !!m.off;
    const logo = (side, other) => logoHtml(sideLogo(side, other, (n) => badgeOf(n, 'small')), side.label, esc);
    const has = m.home.score != null && m.away.score != null;
    const mid = has ? `<b class="sp-sn">${esc(m.home.score)} – ${esc(m.away.score)}</b>` : `<b class="sp-sn vs">${noScore(m, now()) ? '– –' : fmtClock(m.t)}</b>`;
    const pen = has && m.home.pen != null && m.away.pen != null && m.state === 'post' ? `<small>Penaltılar ${esc(m.home.pen)}–${esc(m.away.pen)}</small>` : '';
    const st = m.state === 'in' || done ? m.text || '' : noScore(m, now()) ? 'Skor yok' : dayLabel(dayStart(m.t), now()); // saat ortadaki skor yerinde görünür
    const back = nui && ligTableId() ? `<button class="sp-sback" data-sclr>‹ ${esc((TABLE_LEAGUES_ALL.find((l) => l.id === lg) || {}).name || 'Lig')} tablosu</button>` : '';
    // Kompakt skor kartı: üstte lig · stadyum solda, durum sağda; altta tek satırda "ev sahibi adı + logo | skor | logo + deplasman adı"
    const where = [lgLine(m), m.venue].filter(Boolean).join(' · ');
    return `${back}<div class="sp-scard"><div class="sp-slg"><span class="lg">${esc(where)}</span><b class="sp-sst${m.state === 'in' ? ' live' : ''}">${esc(st)}</b></div>
      <div class="sp-st3"><div class="sp-sT h"><span>${esc(m.home.label)}</span>${logo(m.home, m.away)}</div><div class="sp-sM">${mid}${pen}</div><div class="sp-sT a">${logo(m.away, m.home)}<span>${esc(m.away.label)}</span></div></div></div>
      <div class="sp-stabs" role="tablist" aria-label="Maç bilgisi">${SIDE_TABS.map(([id, n]) => `<button class="sp-stab${id === sideTab ? ' on' : ''}" role="tab" aria-selected="${id === sideTab}" data-stab="${id}">${n}</button>`).join('')}</div>`;
  };
  function skorHtml(m, groups) {
    const done = m.state === 'post' || !!m.off;
    const bc = done
      ? `<p class="sp-snote">${m.off ? esc(m.text) : 'Maç sona erdi.'}</p>`
      : groups.length ? groups.map(sideGroupHtml).join('') : '<p class="sp-snote">Bu maç için yayın bilgisi bulunamadı.</p>';
    return `<div class="sp-sb"><h4>Yayın</h4>${bc}</div><button class="btn ghost sp-sdet" data-sdet>Maç ayrıntısı</button>`;
  }

  // ---- Puan durumu sekmesi ----
  const standCache = new Map(); // lig kimliği → { at, groups } | { at, err, detail }
  const standPend = new Set();
  const STAND_FRESH_MS = 20 * 60e3;
  const standLigOf = (m) => {
    const t = TABLE_LEAGUES_ALL.find((l) => ligMaci(m, l.id));
    return t ? t.id : '';
  };
  function ensureStand(id) {
    const c = standCache.get(id);
    if (standPend.has(id) || (c && now() - c.at < (c.err ? 60e3 : STAND_FRESH_MS))) return;
    standPend.add(id);
    loadStandings({ net, slug: id, base, grupOf: grupFn(), now: now() })
      .then((groups) => {
        standCache.set(id, { at: now(), groups });
        for (const g of groups) for (const r of g.rows) learnLogo(r.name, r.logo);
      })
      .catch((e) => standCache.set(id, { at: now(), err: (e && e.message) || 'Puan durumu alınamadı', detail: (e && e.detail) || '' }))
      .finally(() => {
        standPend.delete(id);
        if (page.el.isConnected) drawSide();
      });
  }
  // Puan tablosu gövdesi: groups = [{ name, rows }]; mine(row) vurgulanır; wide = G/B/M sütunları da (yeni arayüzde seçili ligin paneli)
  function stbHtml(groups, mine, wide) {
    const n = (v) => (v == null ? '–' : String(v));
    const av = (r) => (r.gd == null ? '–' : r.gd > 0 ? `+${r.gd}` : String(r.gd));
    return groups
      .map((g) => `${g.name ? `<h5 class="sp-sgh">${esc(g.name)}</h5>` : ''}<table class="sp-stb${wide ? ' w' : ''}"><thead><tr><th>#</th><th class="t">Takım</th><th>O</th>${wide ? '<th>G</th><th>B</th><th>M</th>' : ''}<th>AV</th><th>P</th></tr></thead><tbody>${g.rows
        .map((r) => `<tr${mine(r) ? ' class="hi"' : ''}><td>${n(r.rank)}</td><td class="t">${r.logo ? `<img src="${esc(r.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span>${esc(r.label)}</span></td><td>${n(r.p)}</td>${wide ? `<td>${n(r.w)}</td><td>${n(r.d)}</td><td>${n(r.l)}</td>` : ''}<td>${av(r)}</td><td><b>${n(r.pts)}</b></td></tr>`)
        .join('')}</tbody></table>`)
      .join('');
  }
  const standNote = (id) => {
    ensureStand(id);
    const c = standCache.get(id);
    if (!c) return '<p class="sp-snote">Puan durumu yükleniyor…</p>';
    if (c.err) return `<p class="sp-snote">${esc(c.err)}</p>${c.detail ? `<p class="sp-snote">${esc(c.detail)}</p>` : ''}`;
    return '';
  };
  function standHtml(m) {
    const id = standLigOf(m);
    if (!id) return '<p class="sp-snote">Bu yarışma için puan durumu yok.</p>';
    const note = standNote(id);
    if (note) return note;
    const c = standCache.get(id);
    const mine = (r) => sameTeam(r.name, m.home.name) || sameTeam(r.name, m.away.name);
    const gs = c.groups.filter((g) => g.rows.some(mine));
    const show = gs.length ? gs : c.groups.length === 1 ? c.groups : [];
    if (!show.length) return '<p class="sp-snote">Bu maçın takımları tabloda bulunamadı.</p>';
    return stbHtml(show, mine, false);
  }
  // Yeni arayüz: ligin tablosu (seçili lig ya da maçsız panel). Takip edilen takımlar vurgulanır; gruplu ligde (2. Lig) seçili grup.
  const ligTableId = () => (TABLE_LEAGUES_ALL.some((l) => l.id === lg) ? lg : '');
  function ligStandHtml(id) {
    const note = standNote(id);
    const name = (TABLE_LEAGUES_ALL.find((l) => l.id === id) || {}).name || ligAdi(id);
    const head = `<div class="sp-sbh"><h4>${esc(name)} · Puan durumu</h4><button class="chip" data-fulltab>Tam tablo</button></div>`;
    if (note) return `<div class="sp-sb">${head}${note}</div>`;
    let groups = standCache.get(id).groups;
    if (grup && groups.length > 1) {
      const gn = grupAdiOf(id, grup);
      const hit = groups.filter((g) => g.name === gn || fold(g.name) === fold(gn));
      if (hit.length) groups = hit;
    }
    if (!groups.length) return `<div class="sp-sb">${head}<p class="sp-snote">Bu yarışma için puan durumu yok.</p></div>`;
    return `<div class="sp-sb">${head}${stbHtml(groups, (r) => favs.some((f) => sameTeam(f.n, r.name)), true)}</div>`;
  }

  // Olaylar / Kadro / İstatistik: ayrıntı modülü panelin içine gömülür. Odak satırlar arasında hızlı gezerken her satır için yüklenmez (kısa bekleme).
  function drawEmbed(m) {
    const emb = q('#sp-emb');
    sideGroups = [];
    if (!hasPro('sportdetail')) {
      embedFor = '';
      clearTimeout(embedT);
      emb.innerHTML = '<p class="sp-snote">Olaylar, kadro ve istatistik Pro üyelikle açılır.</p><button class="btn ghost" data-spro>Pro hakkında</button>';
      return;
    }
    emb.dataset.tab = sideTab;
    if (embedFor === m.id && emb.firstElementChild) return;
    embedFor = m.id;
    clearTimeout(embedT);
    emb.innerHTML = '<p class="sd-note">Ayrıntılar yükleniyor…</p>';
    const id = m.id;
    embedT = setTimeout(async () => {
      if (embedFor !== id || !page.el.isConnected) return;
      try {
        const mod = await import('./sports-detail-ui.js');
        if (embedFor !== id || !page.el.isConnected) return;
        mod.openMatchDetail(detailEnv(true), m, { mount: emb });
      } catch (e) {
        if (embedFor === id) emb.innerHTML = `<p class="sp-snote">Ayrıntı açılamadı: ${esc((e && e.message) || e)}</p>`;
      }
    }, 450);
  }

  function drawSide() {
    const sa = q('#sp-sa');
    const sk = q('#sp-sk');
    const emb = q('#sp-emb');
    if (!panelUi || !sa || !sk || !emb || !sideOn()) return;
    const tid = nui ? ligTableId() : '';
    if (!tvRows.some((x) => x.id === selId)) {
      // Yeni arayüzde tablosu olan lig seçiliyken maç seçilmediyse panel ligin puan durumunu gösterir; diğer durumlarda öne çıkan maç (canlı, yoksa yaklaşan) seçilir
      const pick = tid ? null : tvRows.find((x) => x.state === 'in') || tvRows.find((x) => x.state !== 'post' && !x.off) || tvRows[0];
      selId = pick ? pick.id : '';
      markSel();
    }
    if (tid && !selId) {
      sideGroups = [];
      clearTimeout(embedT);
      embedFor = '';
      sk.hidden = false;
      emb.hidden = true;
      keepFocus(() => put(sa, ''));
      keepFocusPut(sk, ligStandHtml(tid));
      return;
    }
    const m = selId ? findMatch(selId) : null;
    if (!m) {
      sideGroups = [];
      sk.hidden = false;
      emb.hidden = true;
      put(sa, '<div class="sp-sempty"><p>Listeden bir maç seçin.</p></div>');
      put(sk, '');
      return;
    }
    keepFocus(() => put(sa, cardHtml(m)));
    const dataTab = sideTab === 'olay' || sideTab === 'kadro' || sideTab === 'ist';
    sk.hidden = dataTab;
    emb.hidden = !dataTab;
    if (dataTab) return drawEmbed(m);
    if (sideTab === 'puan') {
      sideGroups = [];
      if (keepFocusPut(sk, standHtml(m))) {
        const hi = sk.querySelector('tr.hi');
        if (hi && hi.scrollIntoView) hi.scrollIntoView({ block: 'nearest' });
      }
      return;
    }
    const done = m.state === 'post' || !!m.off;
    sideGroups = done ? [] : broadcastGroups({ epgChans: sideChannels(m), tvNames: tvFor.get(m.id) || [], items: liveItems() || [], allItems: env.liveAllItems ? env.liveAllItems() : null });
    keepFocusPut(sk, skorHtml(m, sideGroups));
  }
  function keepFocusPut(el, html) {
    let changed = false;
    keepFocus(() => {
      changed = put(el, html);
    });
    return changed;
  }

  function drawChipsNow() {
    const t = now();
    const dayMs = matchesOnDay(matches, day);
    q('#sp-days').classList.toggle('hf', ligMod());
    if (ligMod()) {
      put(q('#sp-days'),
        `<button class="chip sp-st" data-hafta="-1" aria-label="Önceki hafta"${turYuk && !tur && !turRef ? ' disabled' : ''}>‹ Önceki</button><span class="sp-hafta" aria-live="polite">${esc(turBasligi())}</span><button class="chip sp-st" data-hafta="1" aria-label="Sonraki hafta"${turYuk && !tur && !turRef ? ' disabled' : ''}>Sonraki ›</button>`);
    } else if (nui) {
      // Kompakt gün seçici: Dün · Bugün · Yarın ve diğer günler için tarih düğmesi (seçili gün bunlardan biriyse tarihi gösterir)
      const strip = dayStrip(t);
      const quick = strip.slice(0, 3);
      const seg = (d) => {
        const n = chipsFor(matchesOnDay(matches, d)).all;
        return `<button class="chip${d === day ? ' on' : ''}" data-day="${d}">${esc(dayLabel(d, t))}${n ? `<small>${n}</small>` : ''}</button>`;
      };
      const far = !quick.includes(day);
      put(q('#sp-days'), quick.map(seg).join('') + `<button class="chip sp-dm${far ? ' on' : ''}" data-daymenu aria-haspopup="dialog">${icon('cal')}<span>${far ? esc(dayLabel(day, t)) : 'Tarih'}</span></button>`);
    } else {
      const strip = dayStrip(t);
      put(q('#sp-days'), strip
        .map((d) => {
          const n = chipsFor(matchesOnDay(matches, d)).all; // “Tümü” sayısıyla aynı (diğer ülkeler hariç)
          return `<button class="chip${d === day ? ' on' : ''}" data-day="${d}"${d === day && !tvUi ? ' data-autofocus' : ''}>${esc(dayLabel(d, t))}${n ? `<small>${n}</small>` : ''}</button>`;
        })
        .join(''));
    }
    const { all, chips } = chipsFor(dayMs);
    const liveN = nui || tm ? dayMs.filter((m) => m.state === 'in' && !m.off && inAll(m)).length : 0;
    if (lg === FAV_CHIP ? !favs.length : lg === LIVE_CHIP ? !liveN : lg && !HAFTALI.has(lg) && !chips.some((c) => c.id === lg)) lg = '';
    const favN = favs.length ? dayMs.filter((m) => hasFavMatch(favs, m)).length : 0;
    // Ligler (maç haftalı) her zaman görünür; sayı seçili günün maçıdır (lig görünümünde sayı gösterilmez). Sonra ülke/diğer grupları.
    const sayi = (id, g = '') => dayMs.filter((m) => ligMaci(m, id) && (!g || grupOfM(m) === g)).length;
    put(q('#sp-lgs'), tvUi ? lgsTvHtml(all, chips, favN, sayi) :
      (liveN ? `<button class="chip live${lg === LIVE_CHIP ? ' on' : ''}" data-lg="${LIVE_CHIP}"><i></i>Canlı<small>${liveN}</small></button>` : '') +
      `<button class="chip${lg === '' ? ' on' : ''}" data-lg="">Tümü<small>${all}</small></button>` +
      (favs.length ? `<button class="chip fav${lg === FAV_CHIP ? ' on' : ''}" data-lg="${FAV_CHIP}">★ Takımlarım<small>${favN}</small></button>` : '') +
      HAFTALI_LIGLER.map((l) => {
        if (gruplu(l.id)) {
          return GRUPLAR[l.id].map((g) => {
            const n = ligMod() ? 0 : sayi(l.id, g.id);
            return `<button class="chip${lg === l.id && grup === g.id ? ' on' : ''}" data-lg="${esc(l.id)}" data-grup="${g.id}">${esc(l.name)} · ${esc(g.name.replace(' Grup', ''))}${n ? `<small>${n}</small>` : ''}</button>`;
          }).join('');
        }
        const n = ligMod() ? 0 : sayi(l.id);
        return `<button class="chip${lg === l.id ? ' on' : ''}" data-lg="${esc(l.id)}">${esc(l.name)}${n ? `<small>${n}</small>` : ''}</button>`;
      }).join('') +
      chips.filter((c) => !HAFTALI.has(c.id)).map((c) => `<button class="chip${lg === c.id ? ' on' : ''}" data-lg="${esc(c.id)}">${esc(c.name)}<small>${c.count}</small></button>`).join(''));
    const on = q('#sp-days .chip.on');
    if (on && on.scrollIntoView && !on.dataset.seen) {
      on.dataset.seen = '1'; // yalnız seçili gün değişince ortala (her çizimde kaydırma yerini bozmasın)
      on.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }

  function drawStatus() {
    const el = q('#sp-upd');
    if (!el) return;
    const have = matches.length > 0;
    const at = lastAt();
    let text;
    if (ligMod() && turYuk) text = 'Hafta yükleniyor…';
    else if (loading && !at && !have) text = 'Maçlar yükleniyor…';
    else if (loading || lsPending.has(day)) text = 'Güncelleniyor…'; // seçili günün LiveScore listesi inerken de belirtilir
    else if (err && !have) text = err;
    else if (err && at) text = `Güncellenemedi · kayıtlı veri (${fmtClock(at)})`;
    else if (at) text = `Son güncelleme ${fmtClock(at)}${espnErr || failed.length || (lsErr && !lsDays.has(day) && !mkDays.has(day)) ? ' · bazı veriler alınamadı' : ''}`;
    else if (lsBusy || tvPending.size) text = 'Maçlar yükleniyor…';
    else text = '';
    el.textContent = text;
  }

  // Teknik ayrıntı (kaynak adlarıyla): yalnız durum satırına dokununca görünür; sorun bildirirken ekran görüntüsü için.
  function sourceNote() {
    const bits = [];
    if (espnErr && matches.length) bits.push(`ESPN: ${espnDetail || espnErr}`);
    if (lsErr && !lsBusy && !lsDays.has(day)) bits.push(`LiveScore: ${lsDetail || lsErr}${mkDays.has(day) ? ' · yedek kaynak Mackolik kullanılıyor' : mkErr ? ` · Mackolik: ${mkDetail || mkErr}` : ''}`);
    if (tvErr && !tvDays.has(day)) bits.push(tvDetail || tvErr);
    const tvd = tvDays.get(day);
    if (tvd && tvd.seNote) bits.push(`Yayın akışı: ${tvd.seNote}`);
    return bits.length ? `<p class="hint sp-detail sp-src"${showDiag ? '' : ' hidden'}>${bits.map(esc).join(' · ')}</p>` : '';
  }

  // Lig görünümü: seçili haftanın maçları günlere bölünmüş (yeni skorlar için liste her çizimde güncel `matches`'ten süzülür)
  function drawLigNow() {
    const list = q('#sp-list');
    if (!list) return;
    tvRows = [];
    if (!tur) {
      put(list, turYuk
        ? '<div class="empty"><p>Hafta yükleniyor…</p></div>'
        : turHata
          ? `<div class="empty"><h3>Hafta alınamadı</h3><p>${esc(turHata)}</p><button class="btn" id="sp-retry">Yeniden dene</button></div>`
          : `<div class="empty"><h3>Maç yok</h3><p>${esc(ligAdi(lg))} için maç haftası bulunamadı.</p></div>${sourceNote()}`);
      return;
    }
    // Satırlar haftanın maçlarıdır (hafta listesi); her biri için canlı kaynaklardaki karşılık (skor, durum, kanal, ayrıntı) varsa o gösterilir
    const adaylar = matches.filter((x) => ligMaci(x, lg));
    const byId = new Map(adaylar.map((x) => [x.id, x]));
    let rows = [];
    for (const m of tur.maclar.map((x) => byId.get(x.id) || eslestir(x, adaylar) || x).sort((a, b) => a.t - b.t || matchRank(a) - matchRank(b) || a.id.localeCompare(b.id))) {
      // aynı maçın iki kaynakta farklı yazılmış kopyası tek satır olur: skoru/durumu olan kalır (yoksa biten maç "16:00" görünürdü), yayın kanalı öbüründen alınır
      const i = rows.findIndex((x) => x.id === m.id || ayniMac(x, m));
      if (i < 0) rows.push(m);
      else {
        const k = rows[i];
        const ileri = (x) => (x.state === 'in' || x.state === 'post' ? 1 : 0);
        const kanalli = (x) => (tvFor.get(x.id) || []).length > 0;
        // eşitse kaynak sırası belirler (ESPN: logo, tam ad, ayrıntı; yayın akışı satırı yalnız kanal taşır): kanal yoksa öbüründen alınır, ad/logo ESPN'den kalır
        const [kal, at] = ileri(m) !== ileri(k) ? (ileri(m) > ileri(k) ? [m, k] : [k, m]) : rankOf(m) < rankOf(k) ? [m, k] : [k, m];
        if (!kanalli(kal) && kanalli(at)) {
          tvFor.set(kal.id, tvFor.get(at.id));
          if (tvLogo.has(at.id)) tvLogo.set(kal.id, tvLogo.get(at.id));
        }
        rows[i] = kal;
      }
    }
    if (gruplu(lg) && grup && grupBilinir()) rows = rows.filter((m) => grupOfM(m) === grup); // 2. Lig: yalnız seçili grubun maçları
    ligRows = new Map(rows.map((x) => [x.id, x]));
    tvRows = rows;
    if (!rows.length) {
      put(list, `<div class="empty"><h3>Maç yok</h3><p>${esc(ligGrupAdi(lg, grup))} için bu haftada maç bulunamadı.</p></div>${sourceNote()}`);
      return;
    }
    loadRem();
    if (nui) {
      // Satırlar: haftanın günleri (gün başlığı = satır başlığı)
      const days = [];
      for (const m of rows) {
        const d = dayStart(m.t);
        let g = days[days.length - 1];
        if (!g || g.d !== d) days.push((g = { d, id: 'd' + d, name: dayLabel(d, now()), matches: [] }));
        g.matches.push(m);
      }
      drawNuiList(list, days);
      queueBadges(rows);
      return;
    }
    let html = sourceNote();
    let cur = -1;
    for (const m of rows) {
      const d = dayStart(m.t);
      if (d !== cur) {
        cur = d;
        html += `<h4 class="sp-dh">${esc(dayLabel(d, now()))}</h4>`;
      }
      html += rowHtml(m);
    }
    put(list, html + (favs.length ? '' : '<p class="hint sp-more">Bir maça dokunup takım adının yanındaki ★ ile takımı takip edebilirsiniz; maçları için hatırlatıcı otomatik kurulur.</p>'));
    queueBadges(rows);
  }

  function drawListNow() {
    const list = q('#sp-list');
    if (!list) return;
    tvRows = [];
    if (ligMod()) return drawLigNow();
    const dayMs = matchesOnDay(matches, day);
    const { secs, hidden } = capSections(lg === FAV_CHIP ? [{ lg: { id: FAV_CHIP, name: 'Takımlarım' }, matches: dayMs.filter((m) => hasFavMatch(favs, m)) }].filter((x) => x.matches.length) : lg === LIVE_CHIP ? sections(dayMs.filter((m) => m.state === 'in' && !m.off), '') : sections(dayMs, lg), MAX_ROWS);
    if (!secs.length) {
      // Gün için yayın akışı henüz indirilmediyse (ya da iniyorsa) “Maç yok” yerine “yükleniyor”: takvim oradan da gelebilir
      const waiting = loading || lsBusy || tvPending.has(day) || (!tvDays.has(day) && !tvFailAt.has(day));
      put(list, waiting
        ? '<div class="empty"><p>Maçlar yükleniyor…</p></div>'
        : err
          ? `<div class="empty"><h3>Maçlar alınamadı</h3><p>${esc(err)}</p>${errDetail ? `<p class="hint sp-detail">Ayrıntı: ${esc(errDetail)}</p>` : ''}<button class="btn" id="sp-retry">Yeniden dene</button></div>`
          : lg === FAV_CHIP
            ? `<div class="empty"><h3>Maç yok</h3><p>Takip ettiğiniz takımların ${esc(dayLabel(day, now()))} maçı yok.</p></div>`
            : lg === LIVE_CHIP
              ? '<div class="empty"><h3>Canlı maç yok</h3></div>'
            : `<div class="empty"><h3>Maç yok</h3><p>${esc(dayLabel(day, now()))} için seçili liglerde maç bulunamadı.</p></div>${sourceNote()}`);
      return;
    }
    loadRem();
    const rows = secs.flatMap((x) => x.matches).sort((a, b) => a.t - b.t || matchRank(a) - matchRank(b) || a.id.localeCompare(b.id));
    tvRows = rows;
    if (nui) {
      // Bölümler: lig başlıkları (Tümü'nde ligler sırayla; tek lig seçiliyse tek bölüm)
      drawNuiList(list, secs.map((x) => ({ id: String(x.lg.id), name: x.lg.name, matches: x.matches })), hidden ? `<p class="hint sp-more">… ve ${hidden} maç daha. Listeyi daraltmak için yukarıdan bir lig seçin.</p>` : '');
      queueBadges(rows);
      return;
    }
    put(list,
      sourceNote() +
      rows.map(rowHtml).join('') +
      (hidden ? `<p class="hint sp-more">… ve ${hidden} maç daha. Listeyi daraltmak için yukarıdan bir lig seçin.</p>` : '') +
      (favs.length ? '' : '<p class="hint sp-more">Bir maça dokunup takım adının yanındaki ★ ile takımı takip edebilirsiniz; maçları için hatırlatıcı otomatik kurulur.</p>'));
    queueBadges(rows);
  }

  // ---- yeni arayüz: solda maç listesi (lig ya da gün başlıklarıyla bölünmüş kompakt satırlar); sağdaki panel drawSide'da ----
  // Satır: durum/saat | iki takım (alt alta) | skor | yayın kanalı. Grup içinde önce canlı maçlar, sonra yaklaşanlar, en sonda bitenler (saat sırası korunur).
  const stateRank = (m) => (m.state === 'in' ? 0 : m.state === 'post' || m.off ? 2 : 1);
  function nrowHtml(m, first = false) {
    const live = m.state === 'in';
    const done = m.state === 'post' || !!m.off;
    const has = m.home.score != null && m.away.score != null;
    const st = live ? `<b class="sx-live"><i></i>${esc(m.text || 'Canlı')}</b>` : done ? `<b>${esc(m.text || 'MS')}</b>` : noScore(m, now()) ? '<b>Skor yok</b>' : `<b>${fmtClock(m.t)}</b>`;
    const team = (side, other) => `<span class="sx-tn">${favs.length && isFavSide(favs, side) ? '<i class="sp-fv" aria-label="Takip ediliyor">★</i>' : ''}${logoHtml(sideLogo(side, other, (n) => badgeOf(n, 'small')), side.label, esc)}<b>${esc(side.label)}</b></span>`;
    const focus = focusOnce ? focusOnce === m.id : first;
    return `<div class="sp-nm${live ? ' on' : ''}${done ? ' done' : ''}" role="button" tabindex="0" data-id="${esc(m.id)}"${focus ? ' data-autofocus' : ''} style="--c1:${cardColor(m.home)};--c2:${cardColor(m.away)}"><span class="sx-t">${st}</span><span class="sx-tm">${team(m.home, m.away)}${team(m.away, m.home)}</span><span class="sx-sc">${has ? `<b>${esc(m.home.score)}</b><b>${esc(m.away.score)}</b>` : ''}</span>${chBox(m)}${bellHtml(m)}</div>`;
  }
  // Bölüm başlığındaki lig logosu (gün başlıklarında yok: bir günde farklı ligler var)
  const lgHead = (m) => {
    const src = m && lgLogoOf(m);
    return src ? `<img class="sp-lgl" src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  };
  function drawNuiList(list, secs, tail = '') {
    let n = 0; // listenin ilk satırı (n === 0): sayfaya girişte odak buraya gelir (gün/lig çiplerine değil)
    const body = secs
      .map((x) => `<h4 class="sp-dh">${lgHead(x.matches[0])}<span>${esc(x.name)}</span><small>${x.matches.length}</small></h4>${x.matches.map((m, i) => [m, i]).sort((a, b) => stateRank(a[0]) - stateRank(b[0]) || a[1] - b[1]).map((e) => nrowHtml(e[0], n++ === 0)).join('')}`)
      .join('');
    put(list, sourceNote() + body + tail + (favs.length ? '' : '<p class="hint sp-more">Bir maça dokunup takım adının yanındaki ★ ile takımı takip edebilirsiniz; maçları için hatırlatıcı otomatik kurulur.</p>'));
    const row = focusOnce && list.querySelector(`[data-id="${CSS.escape(focusOnce)}"]`);
    if (row) {
      focusOnce = '';
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: 'center' });
    }
  }

  function draw() {
    drawChips();
    drawStatus();
    drawList();
  }

  // ---- veri ----
  async function readCache() {
    let e = null;
    try {
      const c = await store.cache.get(CACHE_KEY);
      if (c && Array.isArray(c.matches) && c.at && now() - c.at < CACHE_MAX_AGE) e = c;
    } catch {
      /* kayıtlı veri yok */
    }
    try {
      const c = await store.cache.get(LS_CACHE_KEY);
      if (c && Array.isArray(c.days)) {
        for (const [d, v] of c.days) if (v && Array.isArray(v.matches) && v.at && now() - v.at < CACHE_MAX_AGE) lsDays.set(Number(d), v);
      }
    } catch {
      /* kayıtlı veri yok */
    }
    try {
      const c = await store.cache.get(MK_CACHE_KEY);
      if (c && Array.isArray(c.days)) {
        for (const [d, v] of c.days) if (v && Array.isArray(v.matches) && v.at && now() - v.at < CACHE_MAX_AGE) mkDays.set(Number(d), v);
      }
    } catch {
      /* kayıtlı veri yok */
    }
    try {
      const c = await store.cache.get(BADGE_CACHE_KEY);
      if (c && c.map && typeof c.map === 'object') {
        for (const [k, v] of Object.entries(c.map)) if (Array.isArray(v) && typeof v[1] === 'number') badges.set(k, { u: typeof v[0] === 'string' ? v[0] : '', at: v[1] });
      }
    } catch {
      /* kayıtlı rozet yok */
    }
    try {
      const c = await store.cache.get(TV_CACHE_KEY);
      if (c && Array.isArray(c.days)) {
        for (const [d, v] of c.days) if (v && (v.src === 'se' ? Array.isArray(v.rows) : Array.isArray(v.events)) && v.at && now() - v.at < CACHE_MAX_AGE) tvDays.set(Number(d), v);
      }
    } catch {
      /* kayıtlı veri yok */
    }
    return e;
  }

  // Birleşik liste: ESPN + diğer kaynaklarda olup ESPN'de karşılığı bulunmayan maçlar (yayın akışı sayfasındaki satırlar dahil).
  // Günün ikinci kaynak listesi: LiveScore; alınamıyorsa (ya da Mackolik daha yeniyse) Mackolik
  function dayList(d) {
    const l = lsDays.get(d);
    const k = mkDays.get(d);
    if (l && k) return k.at > l.at + FRESH_MS ? k : l;
    return l || k || null;
  }

  let seSatir = new Map();
  function recompute() {
    // LiveScore ve Mackolik'in o günkü listeleri birlikte kullanılır (yalnız biri değil): LiveScore'un ağ isteği başarılı olsa
    // bile içeriği her ligi kapsamayabilir (ör. TFF 3. Lig). Çakışan maçlar aşağıdaki collapseDuplicates'te LiveScore lehine tek maça iner.
    const ls = [];
    for (const d of new Set([...lsDays.keys(), ...mkDays.keys()])) {
      const l = lsDays.get(d);
      const k = mkDays.get(d);
      if (l) ls.push(...l.matches);
      if (k) ls.push(...k.matches);
    }
    const base = ls.length ? mergeSources(espn, ls).matches : espn;
    const rows = [];
    seSatir = new Map(); // gün → saatleri öteki kaynaklara göre denetlenmiş yayın akışı satırları
    for (const [d, v] of tvDays) {
      if (v.src !== 'se') continue;
      const r = hizala(v.rows, base, v.via);
      seSatir.set(d, r);
      rows.push(...r);
    }
    // genç takım (U19…) maçları gösterilmez; kaynaklar arası yazım farkıyla çift kalan maçlar tek olur.
    // Kapsam: Türkiye, Avrupa kulüp turnuvaları, büyük ligler ve milli turnuvalar (sports-kapsam.js); takip edilen takımın maçı her zaman.
    matches = collapseDuplicates(rows.length ? mergeSe(base, rows) : base).filter((m) => !isYouthMatch(m) && (isImportant(m) || hasFavMatch(favs, m)));
    lgLogoOf = leagueLogos(matches);
  }

  // Yayın akışındaki kanal adlarını maçlara eşler (yalnız oynanmamış maçlar). Yayın akışından gelen ya da onunla birleşen maçın kanalı kendi üzerindedir.
  function matchTv() {
    tvFor = new Map();
    tvLogo = new Map();
    for (const m of matches) {
      if (m.channels && m.channels.length) {
        tvFor.set(m.id, m.channels);
        tvLogo.set(m.id, m.logos || {});
      }
    }
    for (const [d, v] of tvDays) {
      const items = v.src === 'se' ? seSatir.get(d) || v.rows : v.events;
      if (!items || !items.length) continue;
      for (const m of matchesOnDay(matches, d)) {
        if (m.state === 'post' || m.off || m.src === 'se') continue;
        if (v.src === 'se') {
          const r = seInfoFor(m, items);
          // TheSportsDB'nin kanalı (tamamlayıcı) yayın akışı sitesininkine eklenir
          const adlar = [...r.channels];
          for (const c of [...(m.channels || []), ...(v.events && v.events.length ? tvChannelsFor(m, v.events) : [])]) if (!adlar.some((x) => fold(x) === fold(c))) adlar.push(c);
          if (adlar.length) {
            tvFor.set(m.id, adlar);
            tvLogo.set(m.id, { ...(m.logos || {}), ...r.logos });
          }
        } else if (!tvFor.has(m.id)) {
          const names = tvChannelsFor(m, items);
          if (names.length) tvFor.set(m.id, names);
        }
      }
    }
  }

  // Önce yayın akışı siteleri (maç takvimi + Türkiye'ye özel kanal bilgisi; biri alınamazsa sıradaki denenir); hiçbiri olmazsa ya da futbol kaydı yoksa yedek olarak TheSportsDB (yalnız kanal).
  // Bugün ve yarın: iki yayın akışı kaynağı birleşir (ilk sitede eksik maç ikinciden gelir, iki sitenin söylediği kanal doğrulanır) ve TheSportsDB'nin
  // Türkiye yayın listesi tamamlayıcı olarak sorulur (maç kanalı birleşir). İleri günlerde tek kaynak (TV kutusunda her gün için iki büyük sayfa indirilmesin).
  const yakinGun = (d) => d >= dayStart(now()) && d <= dayStart(now()) + DAY;
  function loadTv(d) {
    if (tvPending.has(d)) return tvPending.get(d);
    const p = (async () => {
      let seNote = '';
      try {
        const yakin = yakinGun(d);
        const r = await (yakin ? loadSchedDayIkili : loadSchedDay)({ net, dayMs: d, bases: schedBases, nowMs: now(), hafiza: SCHED_HAFIZA });
        seNote = r.note;
        if (r.rows.length) {
          const events = yakin ? await loadTvDay({ net, dayMs: d, hosts: tvHosts }).then((x) => x.events, () => []) : [];
          await saveTv(d, { at: now(), src: 'se', via: r.via, rows: r.rows, events, seNote });
          return;
        }
      } catch (e) {
        seNote = (e && e.detail) || (e && e.message) || 'hata';
      }
      try {
        const r = await loadTvDay({ net, dayMs: d, hosts: tvHosts });
        const old = tvDays.get(d);
        const oldLen = old ? (old.src === 'se' ? old.rows.length : old.events.length) : 0;
        if (!r.events.length && oldLen) return; // yedek kaynakta da bir şey yok: önceki (iyi) liste korunur
        await saveTv(d, { at: now(), src: 'tsdb', events: r.events, seNote });
      } catch (e) {
        tvErr = (e && e.message) || 'Yayın listesi alınamadı';
        tvDetail = `${seNote} · TheSportsDB: ${(e && e.detail) || tvErr}`;
        tvFailAt.set(d, now());
      }
    })().finally(() => tvPending.delete(d));
    tvPending.set(d, p);
    return p;
  }

  async function saveTv(d, entry) {
    tvDays.delete(d);
    tvDays.set(d, entry);
    tvErr = '';
    tvDetail = '';
    try {
      await store.cache.set(TV_CACHE_KEY, { at: now(), days: [...tvDays].slice(-LS_CACHE_DAYS) });
    } catch {
      /* kayıt başarısız olsa da liste çalışır */
    }
  }

  // Günün yayın listesi eskiyse indirilir; ana liste beklemez, gelince satırlar tazelenir.
  async function ensureTv(d, force = false) {
    const v = tvDays.get(d);
    if (!force && v && now() - v.at < TV_FRESH_MS) return;
    if (tvPending.has(d)) {
      await tvPending.get(d); // indirmeyi başlatan çağrı ekranı tazeler; burada yalnız beklenir
      return;
    }
    if (tvFailAt.has(d) && now() - tvFailAt.get(d) < 10 * 60e3) return; // başarısızsa 10 dakika sonra yeniden
    await loadTv(d);
    if (!page.el.isConnected) return;
    recompute(); // yayın akışındaki maçlar takvime eklenir
    matchChannels();
    pickFirstDay();
    if (matches.length) {
      err = '';
      errDetail = '';
    }
    keepFocus(draw);
  }

  const lastAt = () => Math.max(fetchedAt, ...[...lsDays.values()].map((v) => v.at), ...[...mkDays.values()].map((v) => v.at), ...[...tvDays.values()].map((v) => v.at));

  async function loadEspn() {
    try {
      const r = await loadMatches({ net, now: now(), base: env.base || ESPN_BASES });
      espn = await patchLive({ net, matches: r.matches, now: now(), base: env.base || ESPN_BASES }); // canlı maçlar günlük (taze) adresten
      failed = r.failed;
      fetchedAt = now();
      espnErr = '';
      espnDetail = '';
      try {
        await store.cache.set(CACHE_KEY, { at: fetchedAt, matches: espn });
      } catch {
        /* kayıt başarısız olsa da liste çalışır */
      }
    } catch (e) {
      espnErr = (e && e.message) || 'Maç bilgisi alınamadı';
      espnDetail = (e && e.detail) || '';
    }
  }

  // Bir günün ikinci kaynak listesi: LiveScore + (Türkiye ligleri için) her zaman ayrıca Mackolik. LiveScore'un ağ isteği başarılı
  // olması, içeriğinin her ligi kapsadığı anlamına gelmez (ör. TFF 3. Lig LiveScore'da hiç yok): bu yüzden Mackolik yalnız
  // LiveScore tamamen başarısız olduğunda değil, her seferinde de denenir; recompute() ikisini birleştirir, çakışan maçlarda
  // LiveScore'unki kalır (collapseDuplicates). Aynı gün için indirme sürüyorsa onu bekler.
  function loadLs(d) {
    if (lsPending.has(d)) return lsPending.get(d);
    lsBusy++;
    const p = (async () => {
      let lsOk = false;
      if (!lsDownAt || now() - lsDownAt >= LS_DOWN_MS) {
        try {
          const r = await loadLiveScoreDay({ net, dayMs: d, now: now(), hosts: lsHosts });
          lsDays.delete(d);
          lsDays.set(d, { at: now(), matches: r.matches });
          lsErr = '';
          lsDetail = '';
          lsDownAt = 0;
          lsOk = true;
          try {
            await store.cache.set(LS_CACHE_KEY, { at: now(), days: [...lsDays].slice(-LS_CACHE_DAYS) });
          } catch {
            /* kayıt başarısız olsa da liste çalışır */
          }
        } catch (e) {
          lsErr = (e && e.message) || 'LiveScore verisi alınamadı';
          lsDetail = (e && e.detail) || '';
          lsDownAt = now();
        }
      }
      {
        // Mackolik (Türkiye ligleri) her zaman; LiveScore başarısızsa Mackolik'in yabancı lig ve kupaları (genis) ve ayrıca sunucudaki fikstür (API-Football: büyük ligler, UEFA, milli
        // maçlar; dosya varsa). Çift maçlar recompute'ta tek olur (collapseDuplicates, LiveScore > Mackolik > fikstür > yayın sitesi).
        const af = lsOk ? [] : await loadFiksturDay({ net, dayMs: d, now: now() }).then((r) => r.matches, () => []);
        try {
          const r = await loadMackolikDay({ net, dayMs: d, now: now(), genis: !lsOk });
          mkDays.delete(d);
          mkDays.set(d, { at: now(), matches: [...r.matches, ...af] });
          mkErr = '';
          mkDetail = '';
          try {
            await store.cache.set(MK_CACHE_KEY, { at: now(), days: [...mkDays].slice(-LS_CACHE_DAYS) });
          } catch {
            /* kayıt başarısız olsa da liste çalışır */
          }
        } catch (e) {
          mkErr = (e && e.message) || 'Mackolik verisi alınamadı';
          mkDetail = (e && e.detail) || '';
          if (af.length) {
            mkDays.delete(d);
            mkDays.set(d, { at: now(), matches: af });
          }
        }
      }
    })().finally(() => {
      lsBusy--;
      lsPending.delete(d);
    });
    lsPending.set(d, p);
    return p;
  }

  // Günün LiveScore listesi eskiyse (ya da hiç yoksa) indirir; gelince ekranı tazeler. Odak, düğme yeniden çizilse de korunur.
  function lsStale(d) {
    const v = dayList(d);
    if (!v) return true;
    const t0 = dayStart(now());
    const age = now() - v.at;
    return age > (d < t0 ? CACHE_MAX_AGE : d === t0 ? FRESH_MS : LS_FUTURE_MS);
  }

  async function ensureLs(d) {
    if (!lsStale(d) || lsPending.has(d)) return;
    drawStatus();
    if (!matchesOnDay(matches, d).length) drawList();
    await loadLs(d);
    if (!page.el.isConnected) return;
    recompute();
    matchChannels();
    pickFirstDay();
    keepFocus(draw);
  }

  // Yeniden çizimde odaktaki düğme/satır kaybolmasın (kumanda).
  function keepFocus(fn) {
    const a = document.activeElement;
    const had = a && a !== document.body && root.contains(a);
    const key = had ? { day: a.dataset.day, hafta: a.dataset.hafta, lg: a.dataset.lg, grup: a.dataset.grup, id: a.dataset.id, sch: a.dataset.sch, stab: a.dataset.stab, ref: a.id } : null;
    fn();
    if (!key || (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement))) return;
    const sel = key.day ? `[data-day="${key.day}"]` : key.hafta ? `[data-hafta="${key.hafta}"]` : key.lg != null ? `[data-lg="${key.lg}"]${key.grup ? `[data-grup="${key.grup}"]` : ''}` : key.id ? `[data-id="${key.id}"]` : key.sch ? `[data-sch="${key.sch}"]` : key.stab ? `[data-stab="${key.stab}"]` : key.ref ? `#${key.ref}` : '';
    const el = sel && root.querySelector(sel);
    if (el && el.focus) el.focus({ preventScroll: true });
  }

  // Başlamış olması gereken (ya da 10 dk içinde başlayacak) ama listede hâlâ "başlamadı" görünen maç: liste eski kalmıştır. Yenileme bunu ister; yoksa maç
  // bittikten sonra bile "16:00" olarak kalırdı (yalnız kalkıştan sonraki 1 dakika yenileniyordu, uygulama o sırada açık değilse sonuç hiç gelmezdi).
  const BAYAT_MS = 3 * 3600e3;
  const bayatMi = (m) => m.state === 'pre' && !m.off && m.t - now() < 10 * 60e3 && m.t - now() > -BAYAT_MS;
  // Yayın sitesinden gelip henüz LiveScore/Mackolik karşılığı bulunamamış maç (src:'se'/'tsdb') da sayılır: ilk denemede ağ hatasıyla
  // eşleşemediyse (detay sayfası açılınca ayrı bir deneme ile skorun geldiği görülüyor), liste de kalkıştan sonraki 3 saat boyunca
  // yeniden dener; yoksa tek seferlik bir ağ hatasından sonra o maç elle yenileyene kadar hiç skor/logo almazdı.
  const lsLiveDay = (d) => matchesOnDay(matches, d).some((m) => (m.src === 'ls' || m.src === 'mk' || m.src === 'se' || m.src === 'tsdb') && (m.state === 'in' || bayatMi(m)));

  // Kayıtlı bütün LiveScore günlerindeki canlı maçların durumu/skoru tazelenir (gece yarısını geçen maçlar dünün listesindedir)
  async function patchLsDays() {
    for (const [d, v] of lsDays) {
      const next = await patchLiveLs({ net, matches: v.matches, now: now(), hosts: lsHosts });
      if (next !== v.matches) lsDays.set(d, { ...v, matches: next });
    }
  }

  async function refresh({ quiet = false } = {}) {
    if (loading) return;
    loading = true;
    err = '';
    errDetail = '';
    if (!quiet) drawStatus();
    const d0 = liveDay(); // lig görünümünde: haftanın bugünü (haftada değilse seçili gün)
    if (!quiet) tvFailAt.clear(); // elle yenilemede yayın listesi de yeniden denenir
    const lsDue = !quiet || (lsLiveDay(d0) && now() - ((dayList(d0) || {}).at || 0) >= LS_LIVE_MS);
    try {
      await Promise.all([loadEspn(), lsDue ? loadLs(d0) : null]);
      await patchLsDays(); // canlı LiveScore maçları maçın küçük skor tablosundan (gün listesi alınamasa ya da başka günde kalsa da)
    } finally {
      loading = false;
    }
    const lsAny = [...lsDays.values(), ...mkDays.values()].some((v) => v.matches.length);
    if (espnErr && !lsAny) {
      // ESPN yok ve ikinci kaynaktan da maç gelmedi: kayıtlı veri varsa onu gösterir, yoksa (yayın akışı da maç getirmezse) hata ekranı
      err = espnErr;
      errDetail = [espnDetail || espnErr, lsErr && (lsDetail || lsErr)].filter(Boolean).join(' · ');
      if (fetchedAt && !quiet) toast('Skorlar güncellenemedi', 2200);
    } else if (lsDays.size || mkDays.size) {
      fetchedAt = Math.max(fetchedAt, lastAt());
    }
    if (!page.el.isConnected) return;
    recompute();
    matchChannels();
    pickFirstDay();
    const tvP = ensureTv(d0, !quiet); // elle yenilemede yayın akışı da yeniden indirilir
    if (err && !matches.length) await tvP; // maç yoksa yayın akışı (takvim olarak) gelene kadar hata ekranı gösterilmez
    if (!page.el.isConnected) return;
    if (matches.length) {
      err = '';
      errDetail = '';
    }
    keepFocus(draw);
    if (autoRemind()) toast('Takip ettiğiniz takımların maçları için hatırlatıcı kuruldu', 2800);
    if (ligMod()) {
      if (!quiet && tur) turYukle(true); // elle yenilemede hafta listesi de yeniden alınır
    } else if (day !== d0) ensureLs(day);
  }

  // ---- lig görünümü: maç haftası ----
  // Hafta listesi TheSportsDB'den numarasıyla tek istekte gelir (sports-hafta.js). O kaynak çalışmazsa ya da lig için yoksa haftanın sınırı gün gün
  // ikinci kaynaktan (LiveScore, olmazsa Mackolik) kurulur; numara kaynaktan, komşu turdan ya da puan durumundan gelir. Skor, durum, kanal canlı listeden eklenir.
  const trLig = (id) => id === 'tur.1' || ikinciLigMi(id);
  const lsDown = () => !!lsDownAt && now() - lsDownAt < LS_DOWN_MS;
  function liveDay() {
    const t0 = dayStart(now());
    return ligMod() && tur && t0 >= tur.bas && t0 <= tur.son ? t0 : day;
  }

  // turCoz'un günlük yükleyicisi: günün ikinci kaynak listesi inince ESPN'le birleşmiş listeden ligin maçları süzülür; hiç veri yoksa (alınamadı) null
  async function turGun(id, d, aktif) {
    if (lsStale(d) && !(lsDown() && !trLig(id))) await loadLs(d); // ikinci kaynak çökmüşken Türkiye dışı ligler için boşuna denenmez
    if (!aktif()) return null;
    recompute();
    const l = matchesOnDay(matches, d).filter((m) => ligMaci(m, id));
    return !l.length && !dayList(d) ? null : l;
  }

  async function turYukle(zorla = false) {
    const id = lg;
    if (!HAFTALI.has(id)) return;
    const n = ++turN;
    clearTimeout(turT);
    turYuk = true;
    turHata = '';
    tur = null;
    draw();
    const yon = hedef.yon;
    const ref = turRef;
    const guncel = !!hedef.guncel;
    const aktif = () => n === turN && lg === id && page.el.isConnected;
    let sonuc = null;
    // 1) numaralı hafta tek istekte; kaynak çalışmazsa ya da lig/yön için uygun değilse 2) günler ikinci kaynaktan gün gün
    try {
      const r = await haftaCoz({ net, ligId: id, no: hedef.hafta || 0, yon, sezon: hedef.sezon || '', now: now(), lgName: ligAdi(id), onbellek: hafOnb, zorla });
      if (r && (r.tur || (r.yok && yon !== 0))) sonuc = { tur: r.tur, eksik: [] };
    } catch {
      /* hafta kaynağı alınamadı: gün gün kurulur */
    }
    if (!aktif()) return;
    if (!sonuc) {
      let onb = turOnb.get(id);
      if (!onb) turOnb.set(id, (onb = new Map()));
      try {
        sonuc = await turCoz({
          gunYukle: (d) => turGun(id, d, aktif),
          onbellek: onb,
          merkez: hedef.merkez,
          yon,
          aktif,
          onPart: (_turlar, x) => {
            if (!aktif()) return;
            tur = turNumarali(x, ref, yon);
            draw();
          },
        });
      } catch (e) {
        if (!aktif()) return;
        turHata = (e && e.message) || 'Maç bilgisi alınamadı';
      }
    }
    if (!aktif()) return;
    if (sonuc && sonuc.tur) {
      tur = turNumarali(sonuc.tur, ref, yon);
      hedef = { merkez: sonuc.tur.bas, yon: 0, no: tur.no, hafta: sonuc.tur.kaynak === 'tsdb' ? tur.no : 0, sezon: sonuc.tur.sezon || '', guncel }; // bulunan tur artık hedeftir (yeniden çizimde aynı tur kurulur)
      turRef = null;
    } else if (sonuc && yon !== 0 && ref) {
      tur = ref; // o yönde başka tur yok: eski turda kalınır
      hedef = { merkez: ref.bas, yon: 0, no: ref.no, hafta: ref.kaynak === 'tsdb' ? ref.no : 0, sezon: ref.sezon || '', guncel: false };
      turRef = null;
      toast('Bu yönde maç bulunamadı', 2200);
    } else if (sonuc && sonuc.eksik && sonuc.eksik.length) {
      turHata = 'Maç bilgisi alınamadı';
    }
    turYuk = false;
    matchChannels();
    draw();
    await numaraTamamla(id, n);
    if (n === turN) turKanallar(n);
  }

  // Kaynakta hafta numarası yoksa güncel turun numarası puan durumundan çıkarılır (yalnız ESPN tablosu olan ligler)
  async function numaraTamamla(id, n) {
    if (!tur || tur.no || !hedef.guncel || TABLE_IDS.indexOf(id) < 0) return;
    let g = tabloOnb.get(id);
    if (!g) {
      try {
        g = await loadStandings({ net, slug: id, base });
        tabloOnb.set(id, g);
      } catch {
        return;
      }
    }
    if (n !== turN || !tur || tur.no || !page.el.isConnected) return;
    const no = turNoTablodan(tur, g);
    if (!no) return;
    tur.no = no;
    hedef.no = no;
    draw();
  }

  // Haftanın henüz oynanmamış maçı olan günlerin yayın akışı (her biri tek ağır sayfa) birkaç günlük gruplar hâlinde paralel indirilir, açık gün önce;
  // her gün gelince kanallar listede görünür
  async function turKanallar(n) {
    if (!tur) return;
    const t0 = dayStart(now());
    const gunler = [...new Set(tur.maclar.filter((m) => m.state !== 'post' && !m.off && dayStart(m.t) >= t0).map((m) => dayStart(m.t)))].sort((x, y) => (y === day) - (x === day) || x - y);
    await havuz(gunler, TV_ES, async (d) => {
      if (n !== turN || !page.el.isConnected) return;
      await ensureTv(d);
    });
  }

  function haftaDegis(yon) {
    const kaynak = tur || turRef;
    if (!ligMod() || !kaynak) return;
    turRef = kaynak; // numara komşu turdan çıkarılabilsin; yeni tur bulunamazsa buraya dönülür
    hedef = { merkez: yon > 0 ? gunEkle(kaynak.son, 1) : gunEkle(kaynak.bas, -1), yon, no: 0, hafta: kaynak.no > 0 ? kaynak.no + yon : 0, sezon: kaynak.sezon || '', guncel: false };
    clearTimeout(turT);
    ++turN;
    tur = null;
    turHata = '';
    turYuk = true;
    draw();
    turT = setTimeout(turYukle, TUR_BEKLE_MS); // art arda basışta her haftaya istek atılmaz
  }

  // İlk açılışta bugün maç yoksa maçı olan ilk güne geçilir.
  function pickFirstDay() {
    if (!firstPick || !matches.length) return;
    firstPick = false;
    const t = dayStart(now());
    if (matchesOnDay(matches, t).length) return;
    const next = dayStrip(now()).find((d) => d >= t && matchesOnDay(matches, d).length);
    if (next) day = next;
  }

  function tick() {
    if (!page.el.isConnected) {
      clearInterval(timer);
      return;
    }
    // 'se' (yayın sitesi) kaynaklı maçlar da dahil: ilk denemede LiveScore/Mackolik'e ulaşılamadıysa kalkıştan sonraki 3 saat
    // boyunca (bayatMi'nin kapsadığı süre) periyodik olarak yeniden denenir; yoksa o maç elle yenileyene kadar skorsuz kalırdı.
    const soon = matches.some((m) => bayatMi(m));
    if (hasLive(matches) || soon) refresh({ quiet: true });
  }

  // ---- dokunmalar ----
  // Maça dokununca ayrıntı ekranı açılır; yayın kanalları (rehber, yayın akışı) o ekrandadır.
  // Maç ayrıntısı (olaylar, kadro, yayın kanalları): ayrı modül, ilk dokunuşta yüklenir.
  // Maç ayrıntısı ortamı: ayrı sayfa (embed=false) ve TV sağ paneline gömülü (embed=true; takip ve hatırlatıcı yok)
  const detailEnv = (embed) => ({
      net, toast, liveItems, liveAllItems: env.liveAllItems, epgBetween, play, base, now, lsHosts,
      openTable: (x) => openTable(x && x.lg),
      badgeOf: (name) => badgeOf(name, 'small'),
      tvOf: (x) => tvFor.get(x.id) || [],
      ensureTv: embed ? undefined : (x) => ensureTv(dayStart(x.t)),
      fav: embed ? null : { on: (side) => isFavSide(favs, side), toggle: (side) => toggleTeam(side) },
      remind: rem && !embed
        ? {
          leads: MATCH_LEADS,
          label: leadLabel,
          can: (x) => canRemind(x, now()),
          get: (x) => (rem.list() || []).find((p) => p.id === matchPlanId(x)) || null,
          set: (x, lead) => setReminder(x, lead),
          clear: (x) => clearReminder(x),
          last: () => Number(store.pref(LEAD_KEY, MATCH_LEAD_DEFAULT)),
        }
        : null,
  });

  async function openDetail(m) {
    if (!needPro('sportdetail')) return;
    try {
      const mod = await import('./sports-detail-ui.js');
      mod.openMatchDetail(detailEnv(false), m);
    } catch (e) {
      toast('Ayrıntı açılamadı: ' + ((e && e.message) || e), 3000);
    }
  }

  // Puan durumu: ayrı modül, ilk dokunuşta yüklenir
  async function openTable(leagueId = lg) {
    try {
      const mod = await import('./sports-table-ui.js');
      mod.openStandings({ net, store, toast, base, now, favs: () => favs, toggleTeam, leagueId, grupOf: () => grupFn() });
    } catch (e) {
      toast('Puan durumu açılamadı: ' + ((e && e.message) || e), 3000);
    }
  }

  // Yeni arayüz: Dün / Bugün / Yarın dışındaki günler için tarih listesi (alt pencere)
  function openDayMenu() {
    const t = now();
    const items = dayStrip(t)
      .map((d) => {
        const n = chipsFor(matchesOnDay(matches, d)).all;
        return `<button class="list-item sp-dl${d === day ? ' on' : ''}" data-pickday="${d}"${d === day ? ' data-autofocus' : ''}><span>${esc(dayLabel(d, t))}</span>${n ? `<small>${n} maç</small>` : ''}</button>`;
      })
      .join('');
    openSheet({
      title: 'Tarih seç',
      html: `<div class="sp-daylist">${items}</div>`,
      mount: (body, api) => {
        body.addEventListener('click', (ev) => {
          const b = ev.target.closest('[data-pickday]');
          if (!b) return;
          day = Number(b.dataset.pickday);
          selId = '';
          api.close();
          draw();
          ensureLs(day);
          ensureTv(day);
          const nd = q('#sp-days .chip.on');
          if (nd && nd.focus) nd.focus({ preventScroll: true });
        });
      },
    });
  }

  root.addEventListener('pointerdown', () => {
    ptrAt = Date.now();
  }, true);
  // Lig/kategori seçimi (go: TiviMate tarzında Tamam ile seçilince odak maç listesine iner)
  function pickLg(l, go) {
    lg = l.dataset.lg;
    if (nui) selId = ''; // yeni arayüz: lig değişince panel o ligin puan durumuna (tablosu yoksa öne çıkan maça) döner
    grup = gruplu(lg) ? l.dataset.grup || grup || GRUPLAR[lg][0].id : '';
    clearTimeout(turT);
    ++turN; // önceki yüklemeler sonucu atılır
    if (ligMod()) {
      // lig seçilince (ya da seçili ligin düğmesine yeniden basılınca) güncel maç haftası açılır
      hedef = { merkez: dayStart(now()), yon: 0, no: 0, hafta: 0, sezon: '', guncel: true };
      turRef = null;
      tur = null;
      turHata = '';
      turYuk = true;
      draw();
    } else {
      turYuk = false;
      tur = null;
      draw();
    }
    const nl = q(`#sp-lgs [data-lg="${lg}"]${grup ? `[data-grup="${grup}"]` : ''}`);
    if (nl && nl.focus) nl.focus({ preventScroll: true });
    if (ligMod()) turYukle();
    if (go) {
      const r = q('#sp-list .sp-m');
      if (r) r.focus({ preventScroll: false });
    }
  }
  root.addEventListener('click', (e) => {
    const d = e.target.closest('[data-day]');
    if (d) {
      day = Number(d.dataset.day);
      if (nui) selId = '';
      draw();
      const nd = q(`#sp-days [data-day="${day}"]`);
      if (nd && nd.focus) nd.focus({ preventScroll: true });
      ensureLs(day);
      ensureTv(day);
      return;
    }
    const hf = e.target.closest('[data-hafta]');
    if (hf) return haftaDegis(Number(hf.dataset.hafta));
    if (e.target.closest('[data-tmtab]')) return openTable(lg === LIVE_CHIP || lg === FAV_CHIP ? '' : lg); // TiviMate kategorisi: seçili ligin (yoksa genel) puan durumu
    const l = e.target.closest('[data-lg]');
    if (l) {
      pickLg(l, tm && kbdOn() && !l.dataset.tmAuto);
      delete l.dataset.tmAuto;
      return;
    }
    if (e.target.closest('#sp-tab')) return openTable(lg);
    if (e.target.closest('#sp-retry') && ligMod() && !tur) {
      lsDownAt = 0; // elle yeniden denemede ikinci kaynak da yeniden denenir
      return turYukle();
    }
    if (e.target.closest('#sp-ref') || e.target.closest('#sp-retry')) return refresh();
    if (e.target.closest('#sp-upd')) {
      showDiag = !showDiag;
      const n = q('.sp-src');
      if (n) n.hidden = !showDiag;
      return;
    }
    const stab = e.target.closest('[data-stab]');
    if (stab) {
      sideTab = stab.dataset.stab;
      drawSide();
      return;
    }
    if (e.target.closest('[data-spro]')) return needPro('sportdetail');
    const sch = e.target.closest('[data-sch]');
    if (sch) {
      // sağ panel: kanala dokununca (Tamam) yayın açılır
      const [gi, ci] = sch.dataset.sch.split('.').map(Number);
      const g = sideGroups[gi];
      if (g && g.channels[ci]) play(g.channels.map((c) => c.item), ci, findMatch(selId)); // maç da verilir: oynatıcıdaki Maç paneli bu maçı gösterir
      return;
    }
    if (e.target.closest('[data-sdet]')) {
      const m = findMatch(selId);
      if (m) openDetail(m);
      return;
    }
    if (e.target.closest('[data-sclr]')) {
      selId = '';
      markSel();
      drawSide();
      const nl = q('#sp-lgs .chip.on');
      if (nl && nl.focus && kbdOn()) nl.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('[data-fulltab]')) return openTable();
    if (e.target.closest('[data-daymenu]')) return openDayMenu();
    const row = e.target.closest(ROWS);
    if (row) {
      const m = matches.find((x) => x.id === row.dataset.id) || ligRows.get(row.dataset.id);
      if (!m) return;
      if (e.target.closest('[data-bell]')) return rem && toggleBell(m);
      if (panelUi && sideOn()) {
        // Panel açıkken: dokunma/tıklama maçı sağ panelde seçer; seçili maça (ya da D-pad'de Tamam'a) yeniden basınca tam ayrıntı açılır
        const same = selId === m.id;
        selId = m.id;
        markSel();
        if (nui && !same && e.detail > 0) return drawSide(); // parmak/fare: ilk dokunuş panelde seçer (kumandada Tamam, detail 0, doğrudan ayrıntıyı açar)
      }
      openDetail(m);
    }
  });
  // TiviMate tarzı: kategorilerde (ligler) aşağı/yukarı gezerken maç programı kısa bir duraksamada o kategoriye geçer; Tamam ayrıca listeye iner
  let tmLgT = 0;
  if (tm) {
    root.addEventListener('focusin', (e) => {
      const l = e.target.closest && e.target.closest('.sp-c1 [data-lg]');
      clearTimeout(tmLgT);
      if (!l || !kbdOn()) return;
      const same = l.dataset.lg === lg && (l.dataset.grup || '') === (grup || '');
      if (same) return;
      tmLgT = setTimeout(() => {
        if (!l.isConnected || document.activeElement !== l) return;
        l.dataset.tmAuto = '1';
        l.click();
      }, 220);
    });
  }
  // TV / kumanda: odak bir maç satırına gelince sağ panel o maçı gösterir (hızlı gezinmede her satır için çizilmez)
  root.addEventListener('focusin', (e) => {
    const row = panelUi && (tvUi || !byPtr()) && sideOn() && e.target.closest && e.target.closest(ROWS); // yeni arayüzde odak gezinmesiyle (kumanda/klavye) seçilir; dokunma ve fare tıklamayla seçer
    if (!row || row.dataset.id === selId) return;
    selId = row.dataset.id;
    markSel();
    clearTimeout(selT);
    selT = setTimeout(() => page.el.isConnected && drawSide(), 120);
  });
  root.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.sp-m, .sp-nm, .sp-sch, .sp-sback')) {
      e.preventDefault();
      e.target.click();
    }
    // Sağ panelde Aşağı/Yukarı panelin içinde kalır. dpad.js Android'in odak bulucusu gibi çalışır: soldaki bir maç satırı panelin düğmesinden "daha yakın" kalınca
    // (ya da panel gövdesi salt okunur olunca: Olaylar, Kadro, İstatistik, Puan durumu) odağı panelden çıkarıp maç listesine atardı. Sıra: [‹ lig tablosu] → sekmeler → kanallar → Maç ayrıntısı;
    // odaklanabilir öğe kalmayınca gövde yarım panel adımlarla kaydırılır, odak yerinde kalır.
    if ((tvUi || (nui && sideOn())) && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target.closest) {
      const here = e.target.closest('.sp-sch, .sp-sdet, .sp-stab, .sp-sback');
      if (here) {
        const up = e.key === 'ArrowUp';
        const body = q('#sp-sbd');
        const items = body ? [...body.querySelectorAll('.sp-sch, .sp-sdet')].filter((x) => x.offsetParent) : []; // gizli sekmenin eski kanalları sayılmaz
        const tab = q('.sp-stab.on') || q('.sp-stab');
        const scroll = () => body && scrollStep(body, up ? 'up' : 'down'); // en çok yarım panel; sonda kalır
        let to = here;
        if (here.matches('.sp-sback')) to = up ? here : tab || here;
        else if (here.matches('.sp-stab')) {
          if (up) {
            if (body && !items.length && body.scrollTop > 1) scroll();
            else to = q('.sp-sback') || here;
          } else if (items.length) to = items[0];
          else scroll();
        } else {
          const i = items.indexOf(here);
          if (up) to = items[i - 1] || tab || here;
          else if (items[i + 1]) to = items[i + 1];
          else scroll();
        }
        e.preventDefault();
        if (to !== here) to.focus();
        return;
      }
    }
    // TV / yeni arayüz: sütunlar arası geçiş. dpad.js yan yana sütunlarda sağ/sol oku, aynı hizada aday yoksa alttaki satıra sarar (maç satırından Sağ, sağ panel yerine
    // bir alt maça giderdi); burada hedef belli: (TV: lig listesi →) seçili maç → sağ panel (kanallar / sekmeler / tam tablo), ters yönde geri. preventDefault ile dpad.js aynı tuşu işlemez.
    if ((tvUi || (nui && sideOn())) && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target.closest) {
      const t = e.target;
      const inLg = !!t.closest('.sp-lgb');
      const inRow = !!t.closest(ROWS);
      const inSide = !!t.closest('.sp-sch, .sp-sdet, .sp-stab, .sp-sback, [data-fulltab]');
      let to = null;
      const tabs = t.closest('.sp-stab') ? [...root.querySelectorAll('.sp-stab')] : null;
      const ti = tabs ? tabs.indexOf(t.closest('.sp-stab')) : -1;
      if (ti >= 0 && (e.key === 'ArrowRight' || ti > 0)) {
        // Sağ paneldeki sekme şeridi (Skor · Olaylar · Kadro · İstatistik · Puan durumu): oklar sekmeler arasında gezer; sondan sonra Sağ yerinde kalır
        to = tabs[ti + (e.key === 'ArrowRight' ? 1 : -1)] || t;
      } else if (e.key === 'ArrowRight') {
        if (inLg) to = q('.sp-m.sel') || q('.sp-m');
        else if (inRow) to = q('#sp-sk:not([hidden]) .sp-sch') || q('.sp-stab.on') || q('[data-fulltab]'); // gizli sekmenin eski kanalları atlanır
      } else if (inSide) to = q('.sp-m.sel, .sp-nm.sel') || q(ROWS);
      else if (inRow && tvUi) to = q('#sp-lgs .sp-lgb.on') || q('#sp-lgs .sp-lgb');
      if (to) {
        e.preventDefault();
        to.focus();
      }
    }
  });

  // Yeni arayüz: ekran döndürülünce / pencere boyu değişince panel görünürlüğü değişir; seçim ve panel yeniden eşitlenir
  if (nui) {
    let rzT = 0;
    const onResize = () => {
      if (!page.el.isConnected) return window.removeEventListener('resize', onResize);
      clearTimeout(rzT);
      rzT = setTimeout(() => {
        markSel();
        drawSide();
      }, 150);
    };
    window.addEventListener('resize', onResize);
  }

  // ---- açılış: kayıtlı veri hemen, ardından güncel veri ----
  (async () => {
    const c = await readCache();
    if (c && !espn.length) {
      espn = c.matches;
      fetchedAt = c.at;
    }
    if (c || lsDays.size) {
      recompute();
      if (!fetchedAt) fetchedAt = lastAt();
      matchChannels();
      pickFirstDay();
    }
    // İndirme çizimden önce başlar: ilk çizimde "yükleniyor" görünür ("Maç yok" yanıp sönmez).
    if (!c || now() - c.at > FRESH_MS || lsStale(day)) refresh({ quiet: !!(c || lsDays.size) });
    draw();
    autoRemind();
    ensureTv(day);
    timer = setInterval(tick, LIVE_REFRESH_MS);
  })();

  return page;
}

