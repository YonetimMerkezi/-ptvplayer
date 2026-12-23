// Maç ayrıntı sayfası: skor/durum, yayın kanalları, olaylar, takım istatistiği, kadro. Sporlar ekranından lazy yüklenir.
// Yayın bölümü odaklanabilir satırlar içerir ve en üstte durur; altındaki içerik salt okunurdur, böylece kumandada aşağı ok
// sayfayı yarım ekran adımlarla kaydırır (alttaki bir düğmeye sıçramaz).
import { esc, fmtClock } from './util.js';
import { loc } from './i18n.js';
import { $, icon, openPage } from './ui.js';
import { ESPN_BASES, LEAGUES, leagueOf, findPrograms, dayStart, dayLabel, noScore } from './sports.js';
import { LS_HOSTS, loadLsEvents, loadLiveScoreDay } from './sports-ls.js';
import { findLsMatch } from './sports-se.js';
import { loadMackolikDay } from './sports-mk.js';
import { TABLE_LEAGUES_ALL } from './sports-table.js';
import { loadSummary, KIND_LABEL, broadcastGroups, shouldPoll } from './sports-detail.js';
import { sideLogo, logoHtml } from './sports-logos.js';

const EPG_BEFORE = 90 * 60000;
const EPG_AFTER = 20 * 60000;
const LIVE_MS = 45e3;
const LS_LOOKAHEAD_MS = 3 * 3600e3; // yayın sitesi maçı için LiveScore karşılığı, başlamasına bu kadar kala aranır
const LS_RETRY_MS = 3 * 60e3; // karşılık bulunamadıysa ya da liste alınamadıysa yoklama turlarında bu aralıkla yeniden denenir (düğmeyle hemen)
const lsDayCache = new Map(); // gün → { at, matches }: aynı günün listesi kısa süre yeniden indirilmez
const LS_DAY_FRESH_MS = 2 * 60e3;
const mkDayCache = new Map(); // gün → { at, matches } (Mackolik): canlı skor yoklaması 30 sn'den sık istek atmaz
const MK_DAY_FRESH_MS = 30e3;

// Kullanıcının kanallarından, rehberinde bu maç görünenlerin hepsi (en yakın başlangıçtan uzağa).
export function channelsFor(env, m) {
  const items = (env.liveItems && env.liveItems()) || [];
  const byId = new Map(items.map((i) => [i.id, i]));
  if (!byId.size || !env.epgBetween) return [];
  let hits = [];
  try {
    hits = (env.epgBetween(m.t - EPG_BEFORE, m.t + EPG_AFTER) || []).filter((h) => byId.has(h.id));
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
  return out;
}

function eventIcon(kind) {
  if (kind === 'yellow') return '<i class="sd-card y" aria-hidden="true"></i>';
  if (kind === 'red') return '<i class="sd-card r" aria-hidden="true"></i>';
  if (kind === 'sub') return icon('swap');
  if (kind === 'var') return '<b class="sd-var">VAR</b>';
  return `<span class="sd-ball${kind === 'penmiss' ? ' miss' : ''}">${icon('ball')}</span>`;
}

function eventText(e) {
  const who = e.player;
  const lab = KIND_LABEL[e.kind] || '';
  const tag = e.detail ? `<small> (<span>${esc(e.detail)}</span>)</small>` : ''; // ayrıntı ayrı düğümde: çeviri parantezden bağımsız çalışır
  const sc = e.score ? `<small class="sd-sc"> ${esc(e.score)}</small>` : '';
  // Oyuncu değişikliği: giren ve çıkan ayrı ayrı yazılır (yön belli olsun)
  if (e.kind === 'sub') return `<span class="sd-sub"><span class="in"><i aria-hidden="true">▲</i><b>${esc(who || lab)}</b></span>${e.other ? `<span class="out"><i aria-hidden="true">▼</i>${esc(e.other)}</span>` : ''}</span>`;
  if (e.kind === 'own') return `<b>${esc(who)}</b><small> (kendi kalesine)</small>${sc}`;
  if (e.kind === 'penmiss') return `<b>${esc(who)}</b><small> (penaltı kaçtı)</small>`;
  if (e.kind === 'goal') return `<b>${esc(who || lab)}</b>${tag}${sc}`;
  if (who) return `<b>${esc(who)}</b>${tag}`;
  return `<small>${esc(e.text || lab)}${e.detail ? ` (${esc(e.detail)})` : ''}</small>`;
}

const MARK_LABEL = { ht: 'Devre arası', ft: 'Maç sonu' };

// env: { net, toast, liveItems, epgBetween, play(items, index), tvOf(m), ensureTv(m), badgeOf?(takım adı), remind?: { leads, label(dk), can(m), get(m), set(m, dk), clear(m), last() }, base?, now? }
// opts.mount verilirse ayrı sayfa açılmaz: aynı ekran bu kapsayıcının içine çizilir (TV düzeninde sağ panel sekmeleri). Kapsayıcıdan çıkarılınca (başka maç seçilince) yoklama kendiliğinden durur.
export function openMatchDetail(env, m, opts = {}) {
  const base = env.base || ESPN_BASES;
  const now = env.now || (() => Date.now());
  const teamLogo = (side, other) => logoHtml(sideLogo(side, other, env.badgeOf), side.label, esc);
  const lgName = (LEAGUES.find((l) => l.id === m.lg) || {}).name || m.lgName || '';
  const mk = m.src === 'mk'; // Mackolik maçı: yalnız skor ve durum (olay/kadro yok); canlıda skor Mackolik listesinden tazelenir
  const lite = m.src === 'se' || m.src === 'tsdb' || mk; // yalnız yayın sitesinden ya da hafta listesinden (TheSportsDB) gelen maç: önce LiveScore'daki karşılığı aranır; bulunamazsa yalnız yayın ve not
  let lsFound = null; // yayın sitesi maçının LiveScore karşılığı: bulunursa skor, olay, kadro ve istatistik oradan gelir
  let lsNote = '';
  let lsTriedAt = 0;
  let mkFound = null; // LiveScore'da da bulunamayan yayın sitesi maçının Mackolik karşılığı: bulunursa en azından skor ve durum oradan gelir
  let mkNote = '';
  let mkTriedAt = 0;
  let nRefresh = 0; // LiveScore yoklama sayacı: kadro ve istatistik her turda değil, seyrek istenir (istek sayısı kontrol altında)
  let data = null;
  let loading = false;
  let err = '';
  let errDetail = '';
  let fetchedAt = 0;
  let timer = 0;
  let chans = [];
  let groups = [];
  let wasDone = m.state === 'post' || !!m.off;

  const embed = !!opts.mount;
  const markup = `<div class="sd">
      <div class="sd-head"><div class="sd-hl"><div class="sd-lg" id="sd-lg"></div>${env.openTable && TABLE_LEAGUES_ALL.some((l) => l.id === m.lg) ? `<button class="sp-table-btn" id="sd-tab" aria-label="Puan durumu" title="Puan durumu">${icon('list')}<span>Puan durumu</span></button>` : ''}<button class="icon-btn" id="sd-ref" aria-label="Ayrıntıyı yenile">${icon('refresh')}</button></div><div id="sd-top"></div><div class="sd-rem" id="sd-rem"></div></div>
      <section class="sd-sec" id="sd-bc"></section>
      <div id="sd-body"></div>
      <small class="sd-upd" id="sd-upd" aria-live="polite"></small>
    </div>`;
  let page;
  if (embed) {
    const host = document.createElement('div');
    host.className = 'sd-embed';
    host.innerHTML = markup;
    opts.mount.replaceChildren(host);
    page = { el: host };
  } else {
    page = openPage({ title: 'Maç ayrıntısı', cls: 'sd-pg', html: markup, mount: () => {} });
  }
  const root = page.el;
  const q = (s) => $(s, root);
  const live = () => (data && data.status ? data.status.state : m.state);

  function drawTop() {
    const st = data && data.status ? data.status : { state: m.state, text: m.text, off: m.off };
    const sc = (side) => {
      const v = data && data[side] && data[side].score != null ? data[side].score : m[side].score;
      return v == null ? '' : String(v);
    };
    const hs = sc('home');
    const as = sc('away');
    const none = noScore(m, now()); // yalnız takvimden gelen, saati çoktan geçmiş maç: skor bilinmiyor
    const mid = hs !== '' && as !== '' ? `<b class="sd-score">${esc(hs)} – ${esc(as)}</b>` : `<b class="sd-score sd-vs">${none ? '– –' : fmtClock(m.t)}</b>`;
    const pen = m.home.pen != null && m.away.pen != null && st.state === 'post' ? `<small class="sd-pen">Penaltılar ${m.home.pen}–${m.away.pen}</small>` : '';
    const stClass = st.state === 'in' ? 'sd-st live' : 'sd-st';
    const stText = none && st.state === 'pre' ? `Skor alınamadı · ${esc(dayLabel(dayStart(m.t), now()))} ${fmtClock(m.t)}` : st.state === 'pre' && !st.off ? `${esc(dayLabel(dayStart(m.t), now()))} · ${fmtClock(m.t)}` : esc(st.text || '');
    const where = [(data && data.venue) || m.venue, data && data.city].filter(Boolean).join(', ');
    const meta = [where, data && data.referee ? `Hakem: ${data.referee}` : '', data && data.attendance ? `Seyirci: ${data.attendance.toLocaleString(loc())}` : ''].filter(Boolean);
    const had = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.follow : '';
    const follow = (side) => {
      if (!env.fav) return '';
      const on = env.fav.on(m[side]);
      return `<button class="sd-fol${on ? ' on' : ''}" data-follow="${side}" aria-pressed="${on}" aria-label="${on ? 'Takipten çıkar' : 'Takip et'}: ${esc(m[side].label)}">${icon(on ? 'star-on' : 'star')}</button>`;
    };
    q('#sd-lg').innerHTML = `${esc(lgName)}${m.round ? ` <small>· ${esc(m.round)}</small>` : ''}`;
    // Tek satır: [takip] ev sahibi adı + logo | skor ve durum | logo + deplasman adı [takip]
    q('#sd-top').innerHTML = `<div class="sd-teams"><div class="sd-team h">${follow('home')}<span class="sd-tn">${esc(m.home.label)}</span>${teamLogo(m.home, m.away)}</div>
        <div class="sd-mid">${mid}<span class="${stClass}">${stText}</span>${pen}</div>
        <div class="sd-team a">${teamLogo(m.away, m.home)}<span class="sd-tn">${esc(m.away.label)}</span>${follow('away')}</div></div>
      ${meta.length ? `<div class="sd-meta">${meta.map(esc).join(' · ')}</div>` : ''}`;
    if (had) {
      const b = q(`#sd-top [data-follow="${had}"]`);
      if (b && b.focus) b.focus({ preventScroll: true });
    }
  }

  // Hatırlatıcı: maçtan ne kadar önce haber verileceği (seçili süreye dokunmak kaldırır). Yalnız başlamamış maçta görünür;
  // yenilemede değişmediyse yeniden çizilmez (kumanda odağı kaybolmasın).
  const rem = env.remind || null;
  let drawnRem = '';
  function drawRemind(focusLead) {
    const el = q('#sd-rem');
    if (!el) return;
    const st = data && data.status ? data.status.state : m.state;
    let html = '';
    if (rem && st === 'pre' && !m.off && rem.can(m)) {
      const cur = rem.get(m);
      const chips = rem.leads.map((min) => `<button class="chip${cur && cur.lead === min ? ' on' : ''}" data-lead="${min}">${esc(rem.label(min))}</button>`).join('');
      const note = cur ? `Hatırlatıcı kurulu · ${fmtClock(cur.s - cur.lead * 60000)}` : 'Maçtan ne kadar önce hatırlatılsın?';
      html = `<div class="sd-rem-h">${icon('bell')}<span>${esc(note)}</span></div><div class="chips sd-rem-c">${chips}</div>`;
    }
    if (html === drawnRem) return;
    drawnRem = html;
    el.innerHTML = html;
    if (focusLead != null) {
      const f = el.querySelector(`[data-lead="${focusLead}"]`);
      if (f && f.focus) f.focus({ preventScroll: true });
    }
  }

  // Yayın bölümü: kaynağa göre gruplanmış kanal satırları (rehber, yayın listesi, tahmini yayıncı, diğer spor kanalları). Satırlar odaklanabilir;
  // yenilemede yeniden çizilmez (kumanda odağı kaybolmasın), yalnız maç bitince ya da yayın listesi sonradan gelince tazelenir.
  const tvKey = () => JSON.stringify((env.tvOf && env.tvOf(m)) || []);
  let drawnTv = '';
  function groupHtml(g, gi) {
    const rows = g.channels
      .map((c, i) => `<div class="row sd-ch" role="button" tabindex="0" data-g="${gi}" data-ch="${i}"><div class="meta"><div class="nm"><span>${esc(c.item.name)}</span></div>${c.p ? `<div class="sub">${fmtClock(c.p.s)} · ${esc(c.p.t || '')}</div>` : ''}</div>${icon('play')}</div>`)
      .join('');
    return `<div class="sd-grp"><h5>${esc(g.title)}</h5>${g.note ? `<p class="sd-note">${esc(g.note)}</p>` : ''}${rows ? `<div class="sd-chans">${rows}</div>` : ''}</div>`;
  }

  function drawBroadcast() {
    const el = q('#sd-bc');
    const done = (data && data.status ? data.status.state : m.state) === 'post' || m.off;
    let html = '<h4>Yayın</h4>';
    if (done) {
      html += `<p class="sd-note">${m.off ? esc(m.text) : 'Maç sona erdi.'}</p>`;
      groups = [];
    } else {
      drawnTv = tvKey();
      groups = broadcastGroups({ epgChans: chans, tvNames: (env.tvOf && env.tvOf(m)) || [], items: (env.liveItems && env.liveItems()) || [], allItems: env.liveAllItems ? env.liveAllItems() : null });
      html += groups.length ? groups.map(groupHtml).join('') : '<p class="sd-note">Bu maç için yayın bilgisi bulunamadı.</p>';
    }
    el.innerHTML = html;
  }

  function eventsHtml(d) {
    if (!d.events.length) return '';
    const rows = d.events
      .map((e) => {
        if (e.mark) return `<div class="sd-e mark"><div class="sd-mk">${esc(MARK_LABEL[e.kind] || '')}${e.score ? ` · ${esc(e.score)}` : ''}</div></div>`;
        const txt = `<div class="sd-et">${eventIcon(e.kind)}<span>${eventText(e)}</span></div>`;
        return `<div class="sd-e ${e.side === 'home' ? 'sd-h' : e.side === 'away' ? 'sd-a' : 'mid'}"><div class="sd-eh">${e.side === 'home' ? txt : ''}</div><div class="sd-em">${esc(e.minute)}</div><div class="sd-ea">${e.side === 'away' ? txt : ''}${e.side === '' ? txt : ''}</div></div>`;
      })
      .join('');
    return `<section class="sd-sec t-olay"><h4>Olaylar</h4><div class="sd-evs">${rows}</div></section>`;
  }

  function lineupHtml(d) {
    const col = (side, team) => {
      const l = d.lineups[side];
      if (!l) return '';
      const li = (p) => `<li><span class="n">${esc(p.n)}</span>${esc(p.name)}${p.pos && p.pos !== 'SUB' ? ` <small>${esc(p.pos)}</small>` : ''}</li>`;
      return `<div class="sd-lu"><h5>${esc(team.label)}${l.formation ? ` <small>${esc(l.formation)}</small>` : ''}</h5><ul>${l.starters.map(li).join('')}</ul>${l.coach ? `<p class="sd-subs"><b>Teknik direktör:</b> ${esc(l.coach)}</p>` : ''}${l.subs.length ? `<p class="sd-subs"><b>${l.squad ? 'Oyuncular' : 'Yedekler'}:</b> ${l.subs.map((p) => esc(p.name)).join(', ')}</p>` : ''}</div>`;
    };
    const h = col('home', m.home);
    const a = col('away', m.away);
    const open = [d.lineups.home, d.lineups.away].some((l) => l && l.starters.length);
    return h || a ? `<section class="sd-sec t-kadro"><h4>Kadro</h4>${open ? '' : '<p class="sd-note">İlk 11 henüz açıklanmadı.</p>'}<div class="sd-lus">${h}${a}</div></section>` : '';
  }

  // Takım istatistikleri: iki yana çubuk. Yüzdelik satırda değerler % ile yazılır.
  function statsHtml(d) {
    if (!d.stats || !d.stats.length) return '';
    const rows = d.stats
      .map((r) => {
        const tot = r.home + r.away;
        const hp = tot > 0 ? Math.round((r.home / tot) * 100) : 50;
        const fmt = (v) => (r.pct ? `${Math.round(v)}%` : String(v));
        const lead = r.home > r.away ? ' h' : r.away > r.home ? ' a' : '';
        return `<div class="sd-sx${lead}"><b>${esc(fmt(r.home))}</b><span>${esc(r.label)}</span><b>${esc(fmt(r.away))}</b><div class="sd-sxb" aria-hidden="true"><i style="width:${hp}%"></i><i style="width:${100 - hp}%"></i></div></div>`;
      })
      .join('');
    return `<section class="sd-sec t-ist"><h4>İstatistikler</h4><div class="sd-sxs">${rows}</div></section>`;
  }

  // Maçta gol atılmış mı (skordan): olay alınamadıysa nedeni yalnız o zaman gösterilir
  const hasGoals = () => {
    const g = (side) => Number(data && data[side] && data[side].score != null ? data[side].score : m[side].score) || 0;
    return g('home') + g('away') > 0;
  };

  function drawBody() {
    const el = q('#sd-body');
    const box = root.querySelector('.sd');
    if (!data) {
      box.classList.remove('two');
      el.innerHTML = loading
        ? '<p class="sd-note">Ayrıntılar yükleniyor…</p>'
        : err
          ? `<div class="empty"><h3>Ayrıntı alınamadı</h3><p>${esc(err)}</p>${errDetail ? `<p class="hint sp-detail">Ayrıntı: ${esc(errDetail)}</p>` : ''}<button class="btn" id="sd-retry">Yeniden dene</button></div>`
          : '';
      return;
    }
    const pre = live() === 'pre';
    el.innerHTML =
      eventsHtml(data) + statsHtml(data) + lineupHtml(data) +
      (data.lsOnly
        ? `<p class="sd-note">Bu maç için olay ve kadro bilgisi yok.</p>${data.evNote ? `<p class="hint sd-diag">${esc(data.evNote)}</p>` : ''}`
        : data.src === 'ls'
          ? `${data.empty ? `<p class="sd-note">${pre ? 'Kadro genelde maçtan yaklaşık 1 saat önce açıklanır; açıklanınca burada görünür. Olaylar maç başlayınca eklenir.' : 'Bu maç için ayrıntı verisi bulunamadı.'}</p>` : ''}${!data.events.length && data.evNote && hasGoals() ? `<p class="hint sd-diag">Olaylar alınamadı (LiveScore: ${esc(data.evNote)})</p>` : ''}${data.evWarn ? `<p class="hint sd-diag">${esc(data.evWarn)}</p>` : ''}`
        : data.empty ? `<p class="sd-note">${pre ? 'Kadro genelde maçtan yaklaşık 1 saat önce açıklanır; açıklanınca burada görünür. Olaylar maç başlayınca eklenir.' : 'Bu maç için ayrıntı verisi bulunamadı.'}</p>` : '');
    // Olaylar ile istatistik/kadro birlikte varsa geniş ekranda iki sütun (solda olaylar; sağda yayın, istatistik, kadro); yoksa tek sütun
    box.classList.toggle('two', !!(el.querySelector('.t-olay') && el.querySelector('.t-ist, .t-kadro')));
  }

  function drawStatus() {
    const el = q('#sd-upd');
    if (!el) return;
    el.textContent = loading && fetchedAt ? 'Güncelleniyor…' : err && fetchedAt ? `Güncellenemedi · son veri ${fmtClock(fetchedAt)}` : fetchedAt ? `Son güncelleme ${fmtClock(fetchedAt)}${live() === 'in' ? ' · canlı maçta 45 sn’de bir yenilenir' : live() === 'pre' && shouldPoll('pre', m.t, now()) ? ' · kadro için 45 sn’de bir yenilenir' : ''}` : '';
  }

  async function refresh(force = false) {
    if (loading) return;
    const was = live();
    loading = true;
    err = '';
    errDetail = '';
    if (!data) drawBody();
    drawStatus();
    try {
      let lm = m.src === 'ls' ? m : lsFound;
      if (!lm && (m.src === 'se' || m.src === 'tsdb') && m.t - now() < LS_LOOKAHEAD_MS && (force || !lsTriedAt || now() - lsTriedAt > LS_RETRY_MS)) {
        lsTriedAt = now();
        try {
          const d = dayStart(m.t);
          let c = lsDayCache.get(d);
          if (!c || now() - c.at > LS_DAY_FRESH_MS) {
            const r = await loadLiveScoreDay({ net: env.net, dayMs: d, now: now(), hosts: env.lsHosts || LS_HOSTS, timeoutMs: 12000 });
            c = { at: now(), matches: r.matches };
            lsDayCache.set(d, c);
          }
          lm = lsFound = findLsMatch(m, c.matches);
          lsNote = lm ? '' : 'LiveScore listesinde bu maç bulunamadı';
        } catch (e) {
          lsNote = `LiveScore: ${(e && (e.detail || e.message)) || 'alınamadı'}`;
        }
      }
      // LiveScore'da da bulunamadıysa (ör. TFF 2/3. Lig gibi LiveScore'un da zayıf kaldığı bir lig): Mackolik'te aranır.
      // Mackolik olay/kadro vermez ama Türkiye'deki alt ligleri de kapsar; hiç veri yoktan en azından skor ve durum iyidir.
      if (!lm && !mkFound && (m.src === 'se' || m.src === 'tsdb') && m.t - now() < LS_LOOKAHEAD_MS && (force || !mkTriedAt || now() - mkTriedAt > LS_RETRY_MS)) {
        mkTriedAt = now();
        try {
          const d = dayStart(m.t);
          let c = mkDayCache.get(d);
          if (!c || now() - c.at > MK_DAY_FRESH_MS) {
            const r = await loadMackolikDay({ net: env.net, dayMs: d, now: now(), genis: true });
            c = { at: now(), matches: r.matches };
            mkDayCache.set(d, c);
          }
          mkFound = findLsMatch(m, c.matches);
          mkNote = mkFound ? '' : 'Mackolik listesinde de bu maç bulunamadı';
        } catch (e) {
          mkNote = `Mackolik: ${(e && (e.detail || e.message)) || 'alınamadı'}`;
        }
      }
      if (mk) {
        const d = dayStart(m.t);
        let c = mkDayCache.get(d);
        if (!c || now() - c.at > MK_DAY_FRESH_MS || force) {
          const r = await loadMackolikDay({ net: env.net, dayMs: d, now: now(), genis: true });
          c = { at: now(), matches: r.matches };
          mkDayCache.set(d, c);
        }
        const f = c.matches.find((x) => x.id === m.id);
        data = { status: f ? { state: f.state, text: f.text, off: f.off } : null, home: { score: f ? f.home.score : null }, away: { score: f ? f.away.score : null }, venue: '', city: '', attendance: 0, referee: '', events: [], lineups: {}, intl: [], empty: true, lsOnly: true, evNote: '' };
      } else if (!lm && mkFound) {
        // Mackolik karşılığı bulundu: olay/kadro/istatistik yok ama skor ve durum güvenilir (mk kaynağındaki doğrudan maçla aynı gösterim).
        data = { status: { state: mkFound.state, text: mkFound.text, off: mkFound.off }, home: { score: mkFound.home.score }, away: { score: mkFound.away.score }, venue: '', city: '', attendance: 0, referee: '', events: [], lineups: {}, intl: [], empty: true, lsOnly: true, evNote: '' };
      } else if (!lm && lite) {
        data = { status: null, home: { score: null }, away: { score: null }, venue: '', city: '', attendance: 0, referee: '', events: [], lineups: {}, intl: [], empty: true, lsOnly: true, evNote: lsNote || mkNote };
      } else if (lm) {
        // LiveScore maçı: durum+skor+olaylar her turda; kadro (oyuncu değişiklikleri dahil) 3 turda bir, istatistik 4 turda bir; başlamamış maçta yalnız kadro.
        const prev = data && data.src === 'ls' ? data : null;
        const st = data && data.status ? data.status.state : lm.state; // yayın sitesi maçında durum LiveScore karşılığından
        const first = !prev;
        nRefresh++;
        const wantLu = first || st === 'pre' || st === 'post' || nRefresh % 3 === 0 || !(prev.lineups && (prev.lineups.home || prev.lineups.away));
        const wantStats = st !== 'pre' && (first || st === 'post' || nRefresh % 4 === 0);
        const r = await loadLsEvents({ net: env.net, match: lm, hosts: env.lsHosts || LS_HOSTS, lineups: wantLu, stats: wantStats, incidents: st !== 'pre' });
        const lineups = r.lineups || (prev && prev.lineups) || {};
        const stats = r.stats !== undefined ? r.stats : prev ? prev.stats : [];
        const events = st === 'pre' && prev ? prev.events : r.events;
        // Ayrıntı isteği (scoreboard/olaylar) zaman aşımına uğrarsa ya da hiç yanıt vermezse: gün listesinden (lm) zaten bilinen
        // skor ve durum boşa düşmesin. Olay/kadro o zaman yine de gösterilmez, ama "ayrıntı yok" yerine en azından skor görünür.
        data = {
          src: 'ls',
          status: r.status || (prev && prev.status) || { state: lm.state, text: lm.text, off: lm.off },
          home: { score: r.home ? r.home.score : prev ? prev.home.score : lm.home.score },
          away: { score: r.away ? r.away.score : prev ? prev.away.score : lm.away.score },
          venue: '', city: '', attendance: 0, referee: '', intl: [],
          events, lineups, stats,
          evNote: events.length ? '' : r.note || '',
          evWarn: r.warn || '',
        };
        data.empty = !events.length && !lineups.home && !lineups.away && !stats.length;
      } else if (leagueOf(m.lg)) data = await loadSummary({ net: env.net, match: m, base });
      // Bilinen 12 ESPN liginin dışındaki bir yarışma (ör. TFF 2. Lig gibi ESPN'in özet uç noktasını desteklemediği bir lig):
      // LiveScore karşılığı da yoksa ESPN'e sorulmaz (desteklenmeyen liglerde "HTTP 400" ya da zaman aşımıyla sonuçlanırdı).
      else data = { status: null, home: { score: null }, away: { score: null }, venue: '', city: '', attendance: 0, referee: '', events: [], lineups: {}, intl: [], empty: true, lsOnly: true, evNote: lsNote };
      fetchedAt = now();
    } catch (e) {
      err = (e && e.message) || 'Maç ayrıntısı alınamadı';
      errDetail = (e && e.detail) || '';
      if (data && env.toast) env.toast('Ayrıntı güncellenemedi', 2000);
    } finally {
      loading = false;
    }
    if (!root.isConnected) return;
    drawTop();
    drawRemind();
    const done = live() === 'post' || !!m.off;
    if (done !== wasDone) {
      wasDone = done;
      drawBroadcast(); // maç bitti: kanal satırları yerine "sona erdi" notu
    }
    drawBody();
    drawStatus();
    // LiveScore maçı bu turda bitti: yoklama durur; kadro ve istatistiğin son hâli için bir tur daha yenilenir
    if ((m.src === 'ls' || lsFound || mkFound) && was === 'in' && live() === 'post' && !err) setTimeout(() => root.isConnected && refresh(), 1500);
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('#sd-tab')) return env.openTable(m);
    if (e.target.closest('#sd-ref') || e.target.closest('#sd-retry')) return refresh(true);
    const fol = env.fav && e.target.closest('[data-follow]');
    if (fol) {
      env.fav.toggle(m[fol.dataset.follow]);
      drawTop();
      return drawRemind();
    }
    const ld = rem && e.target.closest('[data-lead]');
    if (ld) {
      const min = Number(ld.dataset.lead);
      const cur = rem.get(m);
      if (cur && cur.lead === min) rem.clear(m);
      else rem.set(m, min);
      return drawRemind(min);
    }
    const r = e.target.closest('[data-ch]');
    if (r) {
      const g = groups[Number(r.dataset.g)];
      if (g) env.play(g.channels.map((c) => c.item), Number(r.dataset.ch), m); // maç da verilir: oynatıcıdaki Maç paneli bu maçı gösterir
    }
  });
  root.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-ch]')) {
      e.preventDefault();
      e.target.click();
    }
  });

  chans = channelsFor(env, m);
  drawTop();
  drawRemind();
  drawBroadcast();
  drawBody();
  refresh();
  // yayın listesi sonradan gelirse (ya da tazelenirse) yayın bölümü yenilenir
  if (env.ensureTv && !embed) {
    Promise.resolve(env.ensureTv(m))
      .then(() => {
        if (root.isConnected && tvKey() !== drawnTv) drawBroadcast();
      })
      .catch(() => {});
  }
  timer = setInterval(() => {
    if (!root.isConnected) return clearInterval(timer);
    if (shouldPoll(live(), m.t, now()) && (!mk || live() === 'in' || Math.abs(now() - m.t) < 10 * 60e3)) refresh();
  }, LIVE_MS);

  return page;
}
