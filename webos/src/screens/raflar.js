// Filmler / Diziler vitrini (ızgara görünümü): üstte odaktaki yapımın tanıtımı (geniş görsel sağda, solda ad, puan, tür, özet,
// oyuncular), altında yatay afiş rafları: İzlemeye devam et, Favoriler, klasörler ve kategoriler (kullanıcının sırasıyla).
// Kumanda: ◀▶ rafta gezer · ▲▼ raflar arasında (en üstte ▲ üst menüye çıkar) · OK ayrıntı · Kırmızı fragman · Yeşil liste görünümü · Mavi ara.
// Eski TV'de akıcı kalsın diye yalnız görünen raflar ve raflarda yalnız görünen afişler DOM'da durur; kategori içeriği raf ekrana
// yaklaşınca, tek tek (aynı anda tek istek) yüklenir; tanıtım görseli odak bir afişte durunca değişir (vitrin.js).
import { ctx, provider, open, degistir } from '../ctx.js';
import { ustMenu } from '../ustmenu.js';
import { el, esc, px, toast, kuruResim, enYakin } from '../ui.js';
import * as K from '../log.js';
import { createVitrin } from '../vitrin.js';
import { fragmanOynat } from '../fragman.js';
import * as D from '../duzen.js';
import { resimOlu } from '../resim.js';

const logoHtml = (u) => (u && !resimOlu(u) ? '<img src="' + esc(u) + '" alt="">' : '');
const SUTUN = 8.5; // ekranda görünen afiş sayısı (sondaki yarım afiş rafın devam ettiğini gösterir)
const RAF_PAYI = 2; // odak rafının altında ve üstünde çizilen raf sayısı

// Raf listesi (saf; sınanır): devam/favori rafları yalnız doluysa, ardından klasör ve kategoriler
export function raflariKur({ kind, devam, favs, kategoriler }) {
  const r = [];
  if (devam && devam.length) r.push({ id: 'devam', ad: 'İzlemeye devam et', items: devam, hazir: true });
  if (favs && favs.length) r.push({ id: 'favs', ad: 'Favoriler', items: favs, hazir: true });
  for (let i = 0; i < kategoriler.length; i++) {
    const c = kategoriler[i];
    r.push({ id: 'k:' + c.id, ad: c.name, kat: c, items: c.items || [], hazir: !!c.items });
  }
  return r;
}

// İzlemeye devam et rafı (saf; sınanır): bitmemiş kayıtlar; dizilerde bölüm kaydı diziye çevrilir, her dizi bir kez
export function devamOgeleri(kayitlar, kind) {
  const out = [];
  const gor = {};
  for (let i = 0; i < (kayitlar || []).length && out.length < 30; i++) {
    const x = kayitlar[i];
    const o = x && x.item;
    if (!o || !(x.pos > 0) || (x.dur && x.pos >= Math.min(x.dur - 30000, x.dur * 0.95))) continue;
    let it = null;
    if (kind === 'movie' && o.kind === 'movie') it = o;
    else if (kind === 'series' && o.kind === 'series') it = o;
    else if (kind === 'series' && o.kind === 'episode' && o.seriesId != null) it = { id: 'e' + o.seriesId, seriesId: String(o.seriesId), kind: 'series', name: o.seriesName || o.name, logo: o.logo, tmdb: o.tmdb, imdb: o.imdb };
    if (!it || gor[it.id]) continue;
    gor[it.id] = 1;
    out.push(it);
  }
  return out;
}

// Odak afişin görünür kalması için rafın ilk görünen afişi (saf; sınanır)
export function ilkGorunen(ilk, odak, gorunen, toplam) {
  let f = ilk;
  if (odak < f + 1) f = odak - 1;
  if (odak > f + gorunen - 2) f = odak - gorunen + 2;
  return Math.max(0, Math.min(f, Math.max(0, toplam - gorunen + 1)));
}

export function rafScreen({ kind }) {
  const src = ctx.store.active();
  const sid = src ? src.id : '';
  const kok = el('div', 'screen raf k-' + kind);
  kok.innerHTML = '<div class="v-zm"></div>' + ustMenu(kind) + '<div class="rf-v"><div class="vit"></div></div><div class="rf-l"><div class="rf-in"></div><div class="rf-msg">Yükleniyor…</div></div><div class="hint">▲▼ raflar · ◀▶ afişler · OK: aç · Kırmızı: fragman · Yeşil: liste görünümü · Mavi: ara</div>';
  const vitrin = createVitrin(kok.querySelector('.vit'), { zemin: kok.querySelector('.v-zm'), saglayici: provider, ipucu: false });
  const lEl = kok.querySelector('.rf-l');
  const inEl = kok.querySelector('.rf-in');
  const msgEl = kok.querySelector('.rf-msg');
  kuruResim(kok);
  let raflar = [];
  let r = 0; // odak rafı
  const c = {}; // raf → odak afiş
  const ilk = {}; // raf → ilk görünen afiş
  let kapali = false;
  let olcu = null;

  const olc = () => {
    const w = lEl.clientWidth || window.innerWidth;
    const cw = Math.floor(w / SUTUN);
    const ph = Math.round(cw * 1.5);
    const baslik = Math.round(px() * 3.2);
    return { cw, ph, baslik, rh: baslik + ph + Math.round(px() * 1.6) };
  };

  // --- içerik yükleme: görünen raflar, aynı anda tek istek ---
  let yukleniyor = false;
  function yukleSirasi() {
    if (yukleniyor || kapali) return;
    for (let d = 0; d <= RAF_PAYI + 1; d++) {
      for (const i of [r + d, r - d]) {
        const x = raflar[i];
        if (!x || x.hazir || x.hata) continue;
        yukleniyor = true;
        const p = x.kat.klasor ? Promise.resolve(D.klasorOgeleri(duzen, x.kat.fid)) : provider().items(kind, x.kat.id, null);
        p.then(
          (l) => {
            x.items = D.listeSirala(l || [], duzen);
            x.hazir = true;
          },
          (e) => {
            x.hata = (e && e.message) || 'yüklenemedi';
            K.uyar('Raf yüklenemedi (' + x.ad + '): ' + x.hata);
          },
        ).then(() => {
          yukleniyor = false;
          if (kapali) return;
          ciz();
          if (i === r) vitrinOdak();
          setTimeout(yukleSirasi, 60); // tuşlar arasında soluk payı
        });
        return;
      }
    }
  }

  // --- çizim: yalnız odak rafının çevresi; rafın içinde yalnız görünen afişler ---
  const kart = (it, i, on) =>
    '<div class="rf-k' + (on ? ' on' : '') + '" data-i="' + i + '" style="left:' + i * olcu.cw + 'px;width:' + olcu.cw + 'px"><div class="poster" style="height:' + olcu.ph + 'px">' + logoHtml(it.logo) + '<b>' + esc(String(it.name || '?').charAt(0)) + '</b></div></div>';
  function rafHtml(i) {
    const x = raflar[i];
    const top = i * olcu.rh;
    let h = '<div class="rf-r' + (i === r ? ' on' : '') + '" data-r="' + i + '" style="top:' + top + 'px;height:' + olcu.rh + 'px"><div class="rf-t" style="height:' + olcu.baslik + 'px">' + esc(x.ad) + (x.hazir && x.items.length ? '<span>' + x.items.length + '</span>' : '') + '</div>';
    if (!x.hazir) h += '<div class="rf-b">' + (x.hata ? 'Yüklenemedi' : 'Yükleniyor…') + '</div>';
    else if (!x.items.length) h += '<div class="rf-b">Bu rafta yapım yok</div>';
    else {
      const gorunen = Math.ceil(SUTUN) + 1;
      const f = (ilk[i] = ilkGorunen(ilk[i] || 0, c[i] || 0, Math.floor(SUTUN), x.items.length));
      h += '<div class="rf-s" style="height:' + olcu.ph + 'px;transform:translate(' + -f * olcu.cw + 'px,0);-webkit-transform:translate(' + -f * olcu.cw + 'px,0)">';
      for (let k = f; k < Math.min(x.items.length, f + gorunen); k++) h += kart(x.items[k], k, i === r && k === (c[i] || 0));
      h += '</div>';
    }
    return h + '</div>';
  }
  // Raflar DOM'da tutulur: odak değişiminde yalnız iki afişin ve iki rafın sınıfı değişir; raf yalnız içeriği ya da kayması
  // değişince (yükleme bitti, odak görünür pencereden taştı) yeniden çizilir. Böylece tuş başına yeniden çizim yok denecek kadar azdır.
  const rafEl = {}; // raf no → { el, imza, odak }
  const imzasi = (i) => {
    const x = raflar[i];
    return (x.hazir ? 'h' + x.items.length : x.hata ? 'x' : 'y') + ':' + (x.hazir ? ilkGorunen(ilk[i] || 0, c[i] || 0, Math.floor(SUTUN), x.items.length) : 0);
  };
  function odakYaz(i) {
    const d = rafEl[i];
    if (!d) return;
    const on = i === r ? c[i] || 0 : -1;
    if (d.odak === on) return;
    const eski = d.odak >= 0 ? d.el.querySelector('[data-i="' + d.odak + '"]') : null;
    if (eski) eski.className = 'rf-k';
    const yeni = on >= 0 ? d.el.querySelector('[data-i="' + on + '"]') : null;
    if (yeni) yeni.className = 'rf-k on';
    d.odak = on;
    d.el.className = 'rf-r' + (i === r ? ' on' : '');
  }
  function ciz() {
    if (!olcu) olcu = olc();
    if (!raflar.length) return;
    msgEl.style.display = 'none';
    // Odak rafı listenin başında durur, altındaki rafın başı görünür: kaydırma tek dönüşümle
    const kay = r * olcu.rh;
    inEl.style.transform = 'translate(0,' + -kay + 'px)';
    inEl.style.webkitTransform = 'translate(0,' + -kay + 'px)';
    const bas = Math.max(0, r - 1);
    const son = Math.min(raflar.length - 1, r + RAF_PAYI);
    for (const k in rafEl) {
      const i = Number(k);
      if (i < bas || i > son) {
        inEl.removeChild(rafEl[k].el);
        delete rafEl[k];
      }
    }
    for (let i = bas; i <= son; i++) {
      const imza = imzasi(i);
      if (rafEl[i] && rafEl[i].imza === imza) {
        odakYaz(i);
        continue;
      }
      const g = document.createElement('div');
      g.innerHTML = rafHtml(i);
      const yeni = g.firstChild;
      if (rafEl[i]) inEl.replaceChild(yeni, rafEl[i].el);
      else inEl.appendChild(yeni);
      rafEl[i] = { el: yeni, imza, odak: i === r ? c[i] || 0 : -1 };
    }
  }
  const tumunuCiz = () => {
    for (const k in rafEl) {
      inEl.removeChild(rafEl[k].el);
      delete rafEl[k];
    }
    ciz();
  };
  const odakIt = () => {
    const x = raflar[r];
    return x && x.hazir ? x.items[c[r] || 0] : null;
  };
  function vitrinOdak() {
    const it = odakIt();
    const o = it && it.item ? it.item : it; // devam rafı: kayıt → yapım
    if (o && (o.kind === 'movie' || o.kind === 'series')) vitrin.odak(o);
  }

  // --- raf listesi ---
  const duzAnahtar = 'duzen:' + sid + ':' + kind;
  const duzen = D.duzenOku(ctx.store.setting(duzAnahtar, null));
  async function kur() {
    let kats = [];
    try {
      const p = provider();
      if (!p) throw new Error('Liste seçilmedi');
      const once = p.categoriesOnbellekten ? await p.categoriesOnbellekten(kind) : null;
      if (once && once.length) kats = once;
      else kats = await p.categories(kind);
    } catch (e) {
      msgEl.textContent = 'Kategoriler yüklenemedi: ' + ((e && e.message) || e);
      return;
    }
    if (kapali) return;
    const devam = devamOgeleri(ctx.store.recents(sid), kind);
    const favs = ctx.store.favs(sid).filter((x) => x.kind === kind);
    raflar = raflariKur({ kind, devam, favs, kategoriler: D.kategorileriDuzenle(kats, duzen) });
    if (!raflar.length) {
      msgEl.textContent = 'Burada gösterilecek bir şey yok';
      return;
    }
    ciz();
    vitrinOdak();
    yukleSirasi();
  }

  function git(dr, dc) {
    if (dr) {
      const n = r + dr;
      if (n < 0) return false; // en üstte ▲: üst menü
      if (n >= raflar.length) return true;
      // Raflar arasında aynı ekran sütununda kalınır
      const sutun = (c[r] || 0) - (ilk[r] || 0);
      r = n;
      const x = raflar[r];
      if (c[r] == null) c[r] = Math.max(0, Math.min((ilk[r] || 0) + sutun, x.hazir ? x.items.length - 1 : 0));
    } else {
      const x = raflar[r];
      if (!x || !x.hazir || !x.items.length) return true;
      const n = (c[r] || 0) + dc;
      if (n < 0 || n >= x.items.length) return true;
      c[r] = n;
    }
    ciz();
    vitrinOdak();
    yukleSirasi();
    return true;
  }
  function ac() {
    const it = odakIt();
    if (it) open('detail', { item: it });
  }

  kok.addEventListener('click', (e) => {
    const k = enYakin(e.target, '[data-i]', kok);
    const rr = enYakin(e.target, '[data-r]', kok);
    if (!k || !rr) return;
    r = Number(rr.getAttribute('data-r'));
    c[r] = Number(k.getAttribute('data-i'));
    ciz();
    ac();
  });

  setTimeout(kur, 0);
  return {
    el: kok,
    name: 'browse',
    araAc: () => open('search', { tur: kind }),
    durum: () => ({ raf: r, afis: c[r] || 0, cizili: Object.keys(rafEl).length }),
    onShow() {
      olcu = olc();
      // Ayrıntıdan dönünce favori/devam rafları güncellenir
      if (raflar.length) {
        const favs = ctx.store.favs(sid).filter((x) => x.kind === kind);
        const fi = raflar.findIndex((x) => x.id === 'favs');
        if (fi >= 0) raflar[fi].items = favs;
        tumunuCiz();
        vitrinOdak();
      }
    },
    // Üst menü odaktayken raflarda afiş vurgulanmaz
    ustGir() {
      kok.classList.add('ustte');
    },
    ustCik() {
      kok.classList.remove('ustte');
    },
    onHide() {
      vitrin.temizle();
    },
    destroy() {
      kapali = true;
      vitrin.temizle();
    },
    onKey(a) {
      if (a === 'left') return git(0, -1);
      if (a === 'right') return git(0, 1);
      if (a === 'up') return git(-1, 0);
      if (a === 'down') return git(1, 0);
      if (a === 'ok') {
        ac();
        return true;
      }
      if (a === 'red') {
        const it = odakIt();
        if (it) fragmanOynat(it, vitrin.bilgi(it), { net: ctx.net, bildir: (t) => toast(t, 3500) });
        return true;
      }
      if (a === 'green') {
        ctx.store.setSetting('gorunum:' + kind, 'liste');
        degistir('browse', { kind });
        return true;
      }
      if (a === 'blue') {
        open('search', { tur: kind });
        return true;
      }
      return false;
    },
  };
}

