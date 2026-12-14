// Film/dizi ekranı ek parçaları: fragman bloğu, oyuncu kartları, oyuncu sayfası ve "listede yok" bilgi ekranı.
// Burası yalnız HTML üretir ve fragman oynatıcısını denetler; sayfaları app.js açar (kütüphane eşleşmesi oradadır).
import { esc } from './util.js';
import { trailerEmbedUrl, trailerWatchUrl, trailerThumbUrl, trailerSearchUrl, genreTr } from './cinemeta.js';

const ic = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`;

// Ad → iki harf (kart yuvarlağı) ve addan gelen renk tonu
export function initialsOf(name) {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '?';
  const first = [...w[0]][0] || '?';
  const last = w.length > 1 ? [...w[w.length - 1]][0] || '' : '';
  return (first + last).toLocaleUpperCase('tr-TR');
}
export function hueOfName(name) {
  let h = 0;
  for (const c of String(name || '')) h = (h * 31 + c.codePointAt(0)) % 360;
  return h;
}

// ---- fragman ----
// Fragman sahnesi: gölgeli afiş (tr-bg) altta durur, video hazır olunca afiş kararır ve kontrolsüz oynatıcı belirir (.tr-box.on).
// Oynatıcı gerekenden büyük ve yukarı kaydırılmış çizilir (CSS): YouTube'un üstteki başlık şeridi sahne dışında kalır; dokunuşlar oynatıcıya geçmez.
const bgImg = (id, bg) => `<img class="tr-bg" src="${esc(bg || trailerThumbUrl(id))}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`;
const frameHtml = (id, { muted, origin, bg }) => `${bgImg(id, bg)}<iframe class="tr-frame" src="${esc(trailerEmbedUrl(id, { muted, origin }))}" title="Fragman" tabindex="-1" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
const thumbHtml = (id, bg) => `${bgImg(id, bg)}<button class="tr-thumb" data-tr="play" aria-label="Fragmanı oynat"><span class="tr-play">${ic('play')}</span></button>`;
const searchBtn = (query, cls) => `<a class="${cls}" href="${esc(trailerSearchUrl(query))}" target="_blank" rel="noopener">${ic('search')}`;
const failHtml = (query) => `<div class="tr-fail"><p>Fragman uygulamada oynatılamıyor; video sahibi gömmeyi kapatmış olabilir.</p>${query ? `${searchBtn(query, 'btn sm')}YouTube’da ara</a>` : ''}</div>`;

const foundNote = (f) => (f ? `YouTube ${f.good === false ? 'sonucu' : 'aramasıyla bulundu'}: ${f.title}${f.channel ? ' · ' + f.channel : ''}` : '');
const clock = (s) => {
  const n = Math.max(0, Math.floor(Number(s) || 0));
  return n >= 3600 ? `${Math.floor(n / 3600)}:${String(Math.floor((n % 3600) / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};
// Yatay kaydırılan sonuç şeridi: her kart bir YouTube sonucu; dokununca üstteki oynatıcıda açılır (yanlış ya da gömülemeyen videoda başkası seçilir).
const stripHtml = (found, on) => `<div class="tr-rs"><p class="tr-rh">Diğer fragmanlar</p><div class="tr-rl" role="list">${found.map((f) => `<button class="tr-r${f.id === on ? ' on' : ''}" role="listitem" data-tr="pick" data-id="${esc(f.id)}" aria-label="${esc(f.title)}"><span class="tr-rt"><img src="${esc(trailerThumbUrl(f.id))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">${f.seconds ? `<i class="tr-d">${clock(f.seconds)}</i>` : ''}</span><b>${esc(f.title)}</b><small>${esc(f.channel || '')}</small></button>`).join('')}</div></div>`;

// ids: YouTube kimlikleri (ilki oynar; gömmeye izin vermeyen videoda sıradakine geçilir). auto: sessiz otomatik başlar, değilse küçük resim.
// found: YouTube aramasıyla bulunan [{ id, title, channel }]; oynayan videonun adı altta görünür (yanlışsa kullanıcı fark eder).
// Kimlik yoksa: searching ise "aranıyor", yoksa query varsa "YouTube’da fragman ara" bağlantısı; hiçbiri yoksa boş.
export function trailerHtml(ids, { auto = false, origin = '', query = '', searching = false, found = null, diag = '', bg = '' } = {}) {
  const list = (Array.isArray(ids) ? ids : [ids]).filter(Boolean);
  const id = list[0];
  if (!id) {
    if (searching) return `<section class="tr tr-none"><div class="tr-hero"><div class="tr-box">${bg ? `<img class="tr-bg" src="${esc(bg)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<div class="tr-wait" role="status">YouTube’da fragman aranıyor…</div></div></div></section>`;
    return query ? `<section class="tr tr-none"><h2>Fragman</h2>${searchBtn(query, 'tr-find')}<span><b>YouTube’da fragman ara</b><small>Bu yapım için hazır fragman bulunamadı</small></span></a>${diag ? `<p class="tr-note tr-diag">${esc(diag)}</p>` : ''}</section>` : '';
  }
  const watch = esc(trailerWatchUrl(id));
  const media = auto ? frameHtml(id, { muted: true, origin, bg }) : thumbHtml(id, bg);
  const unmute = auto ? `<button class="tr-unmute" data-tr="unmute" aria-label="Sesi aç" hidden>${ic('mute')}</button>` : '';
  const notes = found && found.length ? list.map((x) => foundNote(found.find((f) => f.id === x))) : [];
  const note = notes[0] ? `<p class="tr-note">${esc(notes[0])}</p>` : '';
  const strip = found && found.length > 1 ? stripHtml(found, id) : '';
  return `<section class="tr" data-id="${esc(id)}" data-ids="${esc(list.join(','))}" data-origin="${esc(origin)}" data-q="${esc(query)}" data-bg="${esc(bg)}"${notes.length ? ` data-notes="${esc(JSON.stringify(notes))}"` : ''}><div class="tr-hero"><div class="tr-box">${media}</div>${unmute}</div><div class="tr-more">${note}<div class="tr-bar"><a class="btn sm ghost tr-open" href="${watch}" target="_blank" rel="noopener">${ic('link')}YouTube’da aç</a></div>${strip}</div></section>`;
}

// Pro olmayan üyelikte fragman bölümü: oynatıcı, küçük resim ve YouTube araması yerine tek kilitli kart (dokununca Pro sayfası açılır).
export function trailerLockedHtml() {
  return `<section class="tr tr-none tr-locked"><h2>Fragman<em class="set-pro">PRO</em></h2><button class="tr-find tr-lock" type="button" data-tr="lock">${ic('lock')}<span><b>Fragman izle</b><small>Pro üyelikle açılır</small></span></button></section>`;
}

// Fragman denetleyicisi: sessiz otomatik oynatma, "Sesi aç", hata → sıradaki fragman (hepsi bitince açıklama + YouTube araması), uygulama oynatıcısı açılınca durdurma.
// host: .tr bölümü. win: iframe mesajlarını dinleyen pencere. Dönen işlev denetleyiciyi bırakır.
export function wireTrailer(host, { win = typeof window !== 'undefined' ? window : null, doc = typeof document !== 'undefined' ? document : null } = {}) {
  if (!host || !win) return () => {};
  const frame = () => host.querySelector('.tr-frame');
  const post = (cmd) => {
    const f = frame();
    if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: cmd, args: [] }), '*');
  };
  const ids = () => String(host.dataset.ids || host.dataset.id || '').split(',').filter(Boolean);
  const origin = host.dataset.origin || '';
  const bg = () => host.dataset.bg || '';
  let revealTimer = null;
  // Sahne: video oynamaya başlayınca afiş kararır, oynatıcı belirir (tr-box.on); bitince / durunca afişe dönülür
  const setOn = (v) => {
    const b = host.querySelector('.tr-box');
    if (b && b.classList) b.classList.toggle('on', !!v);
    if (v && revealTimer) { clearTimeout(revealTimer); revealTimer = null; }
  };
  let at = 0; // oynayan fragmanın sırası
  let muted = !!frame(); // sessiz otomatik başladıysa sıradaki de sessiz başlar; dokunarak başlatılan sesli devam eder
  // Ses düğmesi aç/kapa: sessizken "Sesi aç" (üstü çizili hoparlör), sesliyken "Sesi kapat" (hoparlör); ses durumu değişince simge ve etiket yenilenir
  const paintSnd = (b) => {
    if (!b) return;
    const st = muted ? '0' : '1';
    if (b.dataset.snd === st) return;
    b.dataset.snd = st;
    b.innerHTML = muted ? ic('mute') : ic('audio');
    if (b.setAttribute) b.setAttribute('aria-label', muted ? 'Sesi aç' : 'Sesi kapat');
  };
  const showUnmute = () => {
    const u = host.querySelector('.tr-unmute');
    if (!u) return;
    paintSnd(u);
    u.hidden = false;
  };
  const setNote = () => {
    const n = host.querySelector('.tr-note');
    if (!n || !host.dataset.notes) return;
    try { n.textContent = JSON.parse(host.dataset.notes)[at] || ''; } catch { /* bozuk not */ }
  };
  // Şeritte oynayan kartı vurgular ve "YouTube’da aç" bağlantısını oynayan videoya çevirir
  const mark = () => {
    const id = host.dataset.id;
    const cards = host.querySelectorAll ? host.querySelectorAll('.tr-r') : [];
    for (const c of cards) {
      c.classList.toggle('on', c.dataset.id === id);
      if (c.dataset.id === id && c.scrollIntoView) c.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }
    const a = host.querySelector('.tr-open');
    if (a) a.href = trailerWatchUrl(id);
  };
  const bindFrame = (f) => {
    if (f) {
      f.addEventListener('load', () => {
        try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch { /* çapraz köken */ }
        showUnmute();
        // Durum iletisi hiç gelmezse (el sıkışma başarısız) sahne yine de açılır; yoksa oynayan video afişin arkasında kalırdı
        if (revealTimer) clearTimeout(revealTimer);
        revealTimer = setTimeout(() => setOn(true), 4500);
      });
    }
  };
  const toThumb = () => {
    if (!frame()) return;
    setOn(false);
    host.querySelector('.tr-box').innerHTML = thumbHtml(host.dataset.id, bg());
    const u = host.querySelector('.tr-unmute');
    if (u) u.hidden = true;
  };
  const nextOrFail = () => {
    const list = ids();
    const u = host.querySelector('.tr-unmute');
    if (u) u.hidden = true;
    if (at + 1 < list.length) {
      at += 1;
      host.dataset.id = list[at];
      setNote();
      mark();
      setOn(false);
      host.querySelector('.tr-box').innerHTML = frameHtml(list[at], { muted, origin, bg: bg() });
      bindFrame(frame());
      return;
    }
    setOn(false);
    host.querySelector('.tr-box').innerHTML = failHtml(host.dataset.q || '');
    const n = host.querySelector('.tr-note');
    if (n) n.remove();
  };
  let obs = null;
  const dispose = () => {
    win.removeEventListener('message', onMsg);
    if (revealTimer) clearTimeout(revealTimer);
    if (obs) obs.disconnect();
  };
  function onMsg(e) {
    if (!host.isConnected) return dispose(); // sayfa kapandı
    const f = frame();
    if (!f || e.source !== f.contentWindow) return;
    let d = e.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return; } }
    if (!d || typeof d !== 'object') return;
    if (d.event === 'onError') { nextOrFail(); return; }
    if (d.event === 'onReady' || d.event === 'initialDelivery' || d.event === 'infoDelivery') showUnmute();
    const st = d.event === 'onStateChange' ? d.info : d.info && d.info.playerState;
    if (st === 1) setOn(true); // oynuyor
    else if (st === 0) toThumb(); // bitti: afişe dön, dokununca yeniden oynar
  }
  win.addEventListener('message', onMsg);
  bindFrame(frame());
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tr]');
    if (!b) return;
    if (b.dataset.tr === 'unmute') {
      if (muted) {
        post('unMute');
        muted = false;
      } else {
        post('mute');
        muted = true;
      }
      paintSnd(b);
    } else if (b.dataset.tr === 'pick') {
      const i = ids().indexOf(b.dataset.id);
      if (i < 0) return;
      at = i;
      muted = false; // dokunarak seçildi: sesli başlar
      host.dataset.id = b.dataset.id;
      const u = host.querySelector('.tr-unmute');
      if (u) u.hidden = true; // yeni video yüklenince düğme "Sesi kapat" olarak yeniden görünür (video sesli açılıyor)
      setNote();
      mark();
      setOn(false);
      host.querySelector('.tr-box').innerHTML = frameHtml(b.dataset.id, { muted: false, origin, bg: bg() });
      bindFrame(frame());
    } else if (b.dataset.tr === 'play') {
      muted = false;
      setOn(false);
      host.querySelector('.tr-box').innerHTML = frameHtml(host.dataset.id, { muted: false, origin, bg: bg() });
      bindFrame(frame());
    }
  });
  // Uygulama oynatıcısı açılınca fragman sesi kesilsin
  if (doc && typeof MutationObserver !== 'undefined') {
    obs = new MutationObserver(() => {
      if (!host.isConnected) return dispose();
      if (doc.body.classList.contains('player-open')) toThumb();
    });
    obs.observe(doc.body, { attributes: true, attributeFilter: ['class'] });
  }
  return dispose;
}

// ---- oyuncu kartları ----
// Avatar: fotoğraf varsa baş harflerin üstüne biner; adres açılmazsa (ağ yok, kırık bağlantı) kendini kaldırır ve baş harfler görünür kalır
const photoOk = (u) => /^https:\/\//i.test(String(u || ''));
export function avatarHtml(name, photo = '', cls = '') {
  const img = photoOk(photo) ? `<img src="${esc(photo)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `<span class="pp-av${cls ? ' ' + cls : ''}" style="--h:${hueOfName(name)}"><i>${esc(initialsOf(name))}</i>${img}</span>`;
}

// people: [{ name, role, character, photo }] — role "Yönetmen" ya da boş; altta rol yoksa oyuncunun karakter adı yazılır
export function peopleHtml(people, locked = false) {
  if (!people || !people.length) return '';
  return `<section class="pp"><h2>Oyuncular ve ekip${locked ? '<em class="set-pro">PRO</em>' : ''}</h2><div class="pp-row">${people.map((p) => {
    const sub = p.role || p.character || '';
    return `<button class="pp-card" data-person="${esc(p.name)}" data-role="${esc(p.role || '')}"${photoOk(p.photo) ? ` data-photo="${esc(p.photo)}"` : ''} aria-label="${esc(p.name)}${sub ? ', ' + esc(sub) : ''}">${avatarHtml(p.name, p.photo)}<b>${esc(p.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
  }).join('')}</div></section>`;
}

// ---- oyuncu sayfası ----
// films: [{ imdbId, type, name, year, poster, inLib: bool }]
// Ekranda gösterilen ad: Wikidata'dan Türkçe özgün ad (trTitle) varsa o, yoksa Cinemeta'nın adı; ikisi farklıysa Cinemeta adı alt satırda ayrıca yazılır
export const shownName = (f) => String((f && (f.trTitle || f.name)) || '');
const sameName = (a, b) => String(a || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim() === String(b || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
export const altName = (f) => (f && f.trTitle && f.name && !sameName(f.trTitle, f.name) ? String(f.name) : '');
export function filmCardHtml(f, i = 0) {
  const shown = shownName(f);
  const alt = altName(f);
  const img = f.poster ? `<img src="${esc(f.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  const meta = [f.type === 'series' ? 'Dizi' : 'Film', f.year || ''].filter(Boolean).join(' · ');
  return `<button class="ac-card k${i % 6}${f.inLib ? ' lib' : ' off'}" data-film="${esc(f.id || f.imdbId)}" data-type="${esc(f.type)}" aria-label="${esc(shown)}${alt ? ` (${esc(alt)})` : ''}${f.inLib ? '' : ', listende yok'}"><span class="ac-poster"><i>${esc(initialsOf(shown))}</i>${img}</span><b>${esc(shown)}</b>${alt ? `<small class="ac-alt">${esc(alt)}</small>` : ''}<small>${esc(meta)}</small><em>${f.inLib ? `${ic('play')}Oynat` : 'Listende yok'}</em></button>`;
}

export function actorHtml(name, role, films, photo = '') {
  const lib = films.filter((f) => f.inLib);
  const rest = films.filter((f) => !f.inLib);
  const grid = (list) => `<div class="ac-grid">${list.map((f, i) => filmCardHtml(f, i)).join('')}</div>`;
  const body = films.length
    ? (lib.length ? `<h2>Listenizde bulunanlar <small>${lib.length}</small></h2>${grid(lib)}` : '') + (rest.length ? `<h2>Diğer yapımları <small>${rest.length}</small></h2>${grid(rest)}` : '')
    : '<div class="empty"><p>Bu kişi için başka yapım bulunamadı.</p></div>';
  return `<div class="ac"><div class="ac-head">${avatarHtml(name, photo, 'lg')}<div><h1 class="dt-t">${esc(name)}</h1>${role ? `<div class="dt-m"><span>${esc(role)}</span></div>` : ''}</div></div>${body}</div>`;
}

export const actorLoadingHtml = (name, photo = '') => `<div class="ac"><div class="ac-head">${avatarHtml(name, photo, 'lg')}<div><h1 class="dt-t">${esc(name)}</h1></div></div><div class="empty"><div class="spinner" style="border-color:#fff3;border-top-color:var(--accent)"></div></div></div>`;

// ---- vizyondaki filmler: ana sayfa satırı ve tüm liste ----
// films: [{ imdbId, type, name, year, poster }]; inLibOf(film) → listede mi
// Vizyondaki film kutusu (ana sayfa satırı ve yeni arayüz sayfası aynı işaretlemeyi kullanır); attrs: ek öznitelikler (data-r / data-c)
// Sinemadaki filmler uygulamada (listende) olmayabilir: satır altyazısı, sayfa ve yeni arayüz vitrini aynı notu gösterir
export const RELEASE_AVAIL = 'Bu filmler uygulamada olmayabilir';
export function releaseCardHtml(f, inLib = false, attrs = '') {
  return `<div class="card nw" role="button" tabindex="0" ${attrs} data-nid="${esc(f.id || f.imdbId)}" aria-label="${esc(f.name)}"><div class="poster"><div class="ph">${esc(initialsOf(f.name))}</div>${f.poster ? `<img src="${esc(f.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" onload="this.parentNode.classList.add('ok')" onerror="this.remove()">` : ''}${inLib ? '<span class="nw-tag">Listende</span>' : ''}</div><div class="cap">${esc(f.name)}</div></div>`;
}
export function releasesRowHtml(films, inLibOf = () => false) {
  if (!films || !films.length) return '';
  const cards = films.slice(0, 12).map((f) => releaseCardHtml(f, inLibOf(f))).join('');
  const more = `<div class="sh-more" role="button" tabindex="0" data-go="new"><span class="sh-more-i">${ic('chev-r')}</span><b>Tümünü gör</b></div>`;
  return `<section class="home-row nw-row" data-reveal><div class="home-row-h"><b>🎬 Şu an sinemalarda</b><small>${RELEASE_AVAIL}</small></div><div class="home-row-s" data-hrow>${cards}${more}</div></section>`;
}

// Sayfa altındaki uyarı/kaynak satırları (klasik sayfa ve yeni arayüz vitrini aynı metni gösterir)
export function releaseNotes(info = {}) {
  return [info.fallback ? 'Sinema siteleri alınamadığı için genel yeni çıkanlar listesi gösteriliyor.' : '', info.stale ? 'Güncel liste alınamadı; son kaydedilen gösteriliyor.' : '', info.sources || ''].filter(Boolean);
}

// films: [{ ..., inLib }]; info: { sources: "Beyazperde 62 · …" (kaynak özeti), stale, fallback }
export function releasesPageHtml(films, info = {}) {
  if (!films || !films.length) return '<div class="ac"><div class="empty"><p>Şu an gösterilecek film bulunamadı.</p></div></div>';
  const local = films.some((f) => f.local);
  const lead = local ? 'Türkiye sinemalarında şu an gösterilen filmler. Bu filmler uygulamada olmayabilir; listendekiler “Oynat”, olmayanlara dokununca fragman ve bilgi açılır.' : 'Yeni çıkan filmler. Bu filmler uygulamada olmayabilir; listendekiler “Oynat”, olmayanlara dokununca fragman ve bilgi açılır.';
  const notes = releaseNotes(info);
  return `<div class="ac"><p class="ac-note">${lead}</p><div class="ac-grid">${films.map((f, i) => filmCardHtml(f, i)).join('')}</div>${notes.map((n) => `<p class="ac-note ac-src">${esc(n)}</p>`).join('')}</div>`;
}

// ---- yeni arayüz: vizyon vitrini (üstte odaktaki filmin bandı, altında afiş satırları)
// Listede olanlar önce (hemen oynatılır), sonra olmayanlar (fragman ve bilgi); biri boşsa tek satır. Her öğe { id, f }.
export function releaseRows(films) {
  const list = (films || []).map((f) => ({ id: String(f.id || f.imdbId), f }));
  if (!list.length) return [];
  const lib = list.filter((x) => x.f.inLib);
  const rest = list.filter((x) => !x.f.inLib);
  if (!lib.length || !rest.length) return [{ id: 'all', name: (films || []).some((f) => f.local) ? 'Şu an sinemalarda' : 'Yeni çıkanlar', items: list }];
  return [
    { id: 'lib', name: 'Listende olanlar', items: lib },
    { id: 'rest', name: 'Listende olmayanlar', items: rest },
  ];
}
export function releaseHeroHtml(f) {
  const img = f.poster ? `<img src="${esc(f.poster)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  const meta = [f.type === 'series' ? 'Dizi' : 'Film', f.year || '', ...(Array.isArray(f.genres) ? f.genres.slice(0, 2) : [])].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('');
  const plot = f.plot ? `<p class="hero-p">${esc(f.plot)}</p>` : ''; // sinema sitesinin Türkçe konusu
  const btns = f.inLib
    ? `<button class="hero-b hero-b-play" data-sc="play">${ic('play')}<span>${f.type === 'series' ? 'İzle' : 'Oynat'}</span></button><button class="hero-b" data-sc="open">${ic('info')}<span>Ayrıntı</span></button>`
    : `<button class="hero-b hero-b-play" data-sc="open">${ic('play')}<span>Fragman ve bilgi</span></button>`;
  return `<div class="nw-hp"><i>${esc(initialsOf(f.name))}</i>${img}</div><div class="sc-x"><h2 class="hero-t">${esc(f.name)}</h2><div class="hero-m"><b class="hero-r">${f.inLib ? 'Listende' : 'Listende yok'}</b>${meta}</div>${plot}<div class="sc-btns">${btns}</div></div>`;
}

// ---- listede olmayan yapım için bilgi ekranı (Cinemeta ayrıntısından) ----
export function titleInfoHtml(film, detail, loading = false) {
  const d = detail || {};
  const poster = d.poster || film.poster;
  const posterHtml = poster ? `<img src="${esc(poster)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : esc(initialsOf(film.name));
  // Sinema sitesinden gelen film (vizyon): süre, tür ve Türkçe konu siteden; Cinemeta kaydı varsa onunkiler önce (konu hariç: Türkçe olan önce)
  const runtime = String(d.runtime || '').replace(/\s*min\b/i, ' dk') || (film.runtime ? `${film.runtime} dk` : '');
  const genres = d.genres && d.genres.length ? d.genres.map(genreTr) : Array.isArray(film.genres) ? film.genres : [];
  const plot = film.plot || d.description;
  const chips = [film.type === 'series' ? 'Dizi' : 'Film', d.year || film.year || '', runtime, ...genres].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('');
  return `<div class="dt"><div class="dt-tr" id="ti-trailer"></div><div class="dt-pos">${posterHtml}</div><div class="dt-head"><h1 class="dt-t">${esc(film.trTitle || d.name || film.name)}</h1><div class="dt-m">${chips}</div><div class="dt-btns"><button class="btn lg" disabled>${ic('alert-triangle')}Listenizde yok</button></div></div><div class="dt-body"><h2>Hakkında</h2><p class="dt-plot">${loading ? '<span class="dt-load">Yükleniyor…</span>' : esc(plot || 'Bu yapım için özet bulunamadı.')}</p><div class="dt-pp" id="ti-people"></div></div></div>`;
}
