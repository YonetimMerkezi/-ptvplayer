// Ayarlar, liste yönetimi, hata kaydı ve hakkında ekranları.
import { ctx, ikon, open, resetTo, ustCubuk, sifirlaSaglayici } from '../ctx.js';
import { VList } from '../vlist.js';
import { createProvider } from '../data.js';
import { ORAN, ORAN_AYAR } from './player.js';
import { varlik } from '../luna.js';
import { SURUM, MAGAZA } from '../version.js';
import { bekleyenSurum } from '../guncelle.js';
import { el, esc, px, toast, boyutla, enYakin } from '../ui.js';
import { RENKLER, atamalar, eylemAdi, degistir } from '../kumanda.js';
import { temaBul, VARSAYILAN_TEMA } from '../tema.js';
import * as K from '../log.js';
import { DIL, dilKur } from '../dil.js';
import { TERCIH_DILLER, tercihDili } from '../altyazi.js';
import { lang } from '../../../www/js/i18n.js';

const FORMAT = [['m3u8', 'HLS (m3u8)'], ['ts', 'MPEG-TS (ts)']];
const KALITE = [['max', 'En yüksek'], ['auto', 'Otomatik (TV seçer)']];
const AG = [['auto', 'Otomatik'], ['direct', 'Doğrudan'], ['service', 'TV servisi']];
const YAZI = [['0.9', 'Küçük'], ['1', 'Normal'], ['1.15', 'Büyük'], ['1.3', 'Çok büyük']];
const DEGER_SATIRI = /^(lang|liveFmt|kalite|netMode|fontScale|aspect|aspectLive|arrowZap|autoNext|autoplay|altDil|otoAlt)$/; // ◀▶ ile değeri değişen ayar satırları
const temaAdi = () => temaBul(ctx.store.setting('theme', VARSAYILAN_TEMA)).ad;
const ad = (liste, v) => (liste.filter((x) => x[0] === v)[0] || liste[0])[1];
const sonraki = (liste, v, yon) => {
  let i = 0;
  for (let k = 0; k < liste.length; k++) if (liste[k][0] === v) i = k;
  return liste[(i + (yon || 1) + liste.length) % liste.length][0];
};

function listeEkrani(adi, baslik, hintMetni, opt) {
  const kok = el('div', 'screen lst');
  const src = ctx.store.active();
  kok.innerHTML = ustCubuk(baslik, src ? esc(src.name) : '') + '<div class="l-body"><div class="l-list"></div>' + (opt.panel ? '<div class="l-panel"></div>' : '') + '</div><div class="hint">' + hintMetni + '</div>';
  const list = new VList(kok.querySelector('.l-list'), Object.assign({ rowH: Math.round(px() * 3.8) }, opt.list));
  list.setActive(true);
  return { kok, list, panel: kok.querySelector('.l-panel'), adi };
}

// Ayarlar: solda 6 bölüm (Listeler, Görünüm, Oynatıcı, Yayın ve bağlantı, Kumanda, Yardım), sağda seçili bölümün kısa satırları.
// Uzun tek liste ve sağdaki büyük açıklama paneli yok: her bölüm tek ekrana sığar, odaktaki satırın açıklaması panelin altında durur.
// Kumanda: bölümlerde ▲▼ gezer, ▶ ya da OK satırlara geçer, Geri ekranı kapatır · satırlarda ▲▼ gezer, ◀▶ değeri değiştirir,
// OK açar ya da değiştirir, değersiz satırda ◀ ve her yerde Geri bölümlere döner.
// Kumanda bölümünde renkli tuşlar 4×2 tabloda (oynatıcıda / ana sayfada): ◀▶ hücre seçer, OK sıradaki eylemi atar.
const kisa = (metin) => String(metin).split(' (')[0]; // "Uzat (tam ekran)" → "Uzat"
const TUS_YARDIM = {
  oyn: 'Bir kanal ya da film açıkken bu renkli tuşa basınca yapılacak eylem.',
  ana: 'Ana sayfadayken bu renkli tuşa basınca açılacak ekran. Diğer sayfalarda renkli tuşlar kendi işini yapar (örn. listelerde Sarı: favori, Mavi: ara).',
};
const HEDEF_AD = { oyn: 'Oynatıcıda', ana: 'Ana sayfada' };
const ACAN = /^(source|add|transfer|theme|telefon|log|guncelle|ytest|keytest|about)$/; // OK ile başka ekran açan satırlar: sağda › işareti

function bolumler() {
  const st = ctx.store;
  const src = st.active();
  const acikKapali = (v) => (v ? 'Açık' : 'Kapalı');
  return [
    {
      id: 'liste',
      ad: 'Listeler',
      ic: ikon.liste,
      ozet: () => (src ? src.name : 'Liste yok'),
      aciklama: 'Etkin liste, liste ekleme, telefondan aktarma ve izleme geçmişi',
      satirlar: [
        { id: 'source', ad: 'Etkin liste', deger: () => (src ? src.name : '—'), yardim: 'Listeleri değiştir, ekle ya da sil' },
        { id: 'add', ad: 'Liste ekle', deger: () => '', yardim: 'Xtream ya da M3U bağlantısı ekler' },
        { id: 'transfer', ad: 'Telefondan aktar', deger: () => '', yardim: 'Listeyi telefondan QR kodla aktarır (telefon ve TV aynı Wi‑Fi ağında olmalı)' },
        { id: 'recents', ad: 'Geçmişi temizle', deger: () => '', yardim: 'Son izlenenleri ve kaldığı yer bilgisini siler' },
      ],
    },
    {
      id: 'gorunum',
      ad: 'Görünüm',
      ic: ikon.palet,
      ozet: () => temaAdi() + ' · ' + ad(YAZI, st.setting('fontScale', '1')),
      aciklama: 'Tema, yazı boyutu ve uygulamanın dili',
      satirlar: [
        { id: 'theme', ad: 'Tema merkezi', deger: () => temaAdi(), yardim: 'Canlı, çok renkli temalar ve koyu tema paketi: gece mavisi, kömür, AMOLED siyah, mor gece, zümrüt gece, bordo gece, derin deniz, altın gece' },
        { id: 'fontScale', ad: 'Yazı boyutu', deger: () => ad(YAZI, st.setting('fontScale', '1')), yardim: 'Tüm ekranlardaki yazı ve düğme boyutunu büyütür ya da küçültür' },
        { id: 'lang', ad: 'Dil / Language', deger: () => ad(DIL, st.setting('lang', 'auto')), yardim: 'Uygulamanın dili. Otomatik: TV’nin diline uyar (Türkçe değilse İngilizce). / App language. Auto follows the TV language.' },
      ],
    },
    {
      id: 'oynatici',
      ad: 'Oynatıcı',
      ic: ikon.oynat,
      ozet: () => kisa(ad(ORAN, st.setting(ORAN_AYAR.canli[0], ORAN_AYAR.canli[1]))) + ' · ' + kisa(ad(ORAN, st.setting(ORAN_AYAR.vod[0], ORAN_AYAR.vod[1]))),
      aciklama: 'Görüntü oranları, ses ve altyazı dili, otomatik altyazı, oynatıcıda ▲▼ tuşları, sıradaki bölüm ve açılışta son kanal',
      satirlar: [
        { id: 'aspectLive', ad: 'Kanallarda görüntü oranı', deger: () => ad(ORAN, st.setting(ORAN_AYAR.canli[0], ORAN_AYAR.canli[1])), yardim: 'Canlı kanalların ekrana yerleşimi. Varsayılan: Uzat (ekranı tam doldurur); sığdır özgün oranı korur, doldur kenarları kırpar' },
        { id: 'aspect', ad: 'Film/dizi görüntü oranı', deger: () => ad(ORAN, st.setting(ORAN_AYAR.vod[0], ORAN_AYAR.vod[1])), yardim: 'Film ve dizilerin ekrana yerleşimi: sığdır, doldur (kenarları kırp) ya da uzat. Oynatıcıda renkli tuşla da değişir' },
        { id: 'altDil', ad: 'Ses ve altyazı dili', deger: () => ad(TERCIH_DILLER, tercihDili(st, lang())), yardim: 'Film ve dizilerde istediğiniz dil. Otomatik altyazı bu dile göre açılır; altyazı aramasında bu dil başta gelir' },
        { id: 'otoAlt', ad: 'Otomatik altyazı', deger: () => acikKapali(st.setting('otoAlt', true)), acik: () => st.setting('otoAlt', true), yardim: 'Film ya da bölümün sesi seçtiğiniz dilde değilse o dildeki ses ya da altyazı kendiliğinden açılır: önce dosyanın içindeki, yoksa internette bulunan altyazı. Açılışa birkaç saniye eklenebilir' },
        { id: 'arrowZap', ad: 'Oynatıcıda ▲▼ tuşları', deger: () => (st.setting('arrowZap', false) ? 'Kanal değiştir' : 'Menü'), yardim: 'Menü: ▲ Geri düğmesine, ▼ düğme çubuğuna geçer (kanal için P+ / P− ya da numara tuşları). Kanal değiştir: eski davranış' },
        { id: 'autoNext', ad: 'Sıradaki bölüm', deger: () => acikKapali(st.setting('autoNext', true)), acik: () => st.setting('autoNext', true), yardim: 'Bölüm bitince sıradaki bölüm kendiliğinden açılır' },
        { id: 'autoplay', ad: 'Açılışta son kanal', deger: () => acikKapali(st.setting('autoplay', false)), acik: () => st.setting('autoplay', false), yardim: 'Uygulama açılınca en son izlenen canlı kanalı doğrudan oynatır' },
      ],
    },
    {
      id: 'yayin',
      ad: 'Yayın ve bağlantı',
      ic: ikon.senkron,
      ozet: () => kisa(ad(FORMAT, st.setting('liveFmt', 'm3u8'))) + ' · ' + ad(KALITE, st.setting('kalite', 'max')) + ' · ' + ad(AG, st.setting('netMode', 'auto')),
      aciklama: 'Canlı yayın biçimi, yayın kalitesi, ağ yolu ve bağlantı sınaması',
      satirlar: [
        { id: 'liveFmt', ad: 'Canlı yayın biçimi', deger: () => ad(FORMAT, st.setting('liveFmt', 'm3u8')), yardim: 'Yayın açılmıyorsa diğer biçimi deneyin (yalnız Xtream)' },
        { id: 'kalite', ad: 'Yayın kalitesi', deger: () => ad(KALITE, st.setting('kalite', 'max')), yardim: 'En yüksek: HLS listesinden en iyi sürüm seçilir. Yayın takılıyor ya da ileri geri gidiyorsa “Otomatik”i deneyin: TV, bağlantı hızına göre kendisi seçer' },
        { id: 'netMode', ad: 'Ağ yolu', deger: () => ad(AG, st.setting('netMode', 'auto')), yardim: 'Otomatik: önce doğrudan, olmazsa TV servisi. Liste yüklenmiyorsa “TV servisi”ni deneyin' },
        { id: 'test', ad: 'Bağlantıyı sına', deger: () => '', yardim: 'Etkin kaynağa bağlanıp sonucu ve kullanılan yolu gösterir' },
      ],
    },
    {
      id: 'kumanda',
      ad: 'Kumanda',
      ic: ikon.telefon,
      ozet: () => 'Renkli tuşlar · Telefon ' + (st.setting('telefonKumanda', false) ? 'açık' : 'kapalı'),
      aciklama: 'Telefon kumandası ve kırmızı / yeşil / sarı / mavi tuşlara oynatıcıda ve ana sayfada atanan eylemler',
      satirlar: [{ id: 'telefon', ad: 'Telefon kumandası', deger: () => acikKapali(st.setting('telefonKumanda', false)), yardim: 'Telefonu kumanda yapar: tuşlar, arama yazısı ve “TV’de oynat” (yayın ya da YouTube bağlantısı). QR kodu telefonla okutun' }].concat(
        RENKLER.reduce((l, r) => l.concat(['oyn', 'ana'].map((h) => ({ id: 'tus', hedef: h, renk: r[0], renkAd: r[1] }))), []),
      ),
    },
    {
      id: 'yardim',
      ad: 'Yardım',
      ic: ikon.bilgi,
      ozet: () => (bekleyenSurum(st) ? 'Yeni sürüm var' : 'Sürüm ' + SURUM),
      aciklama: 'Güncelleme, fragman ve tuş testleri, hata kaydı ve sürüm bilgisi',
      satirlar: [
        MAGAZA ? null : { id: 'guncelle', ad: 'Güncelleme', deger: () => (bekleyenSurum(st) ? 'Yeni sürüm var' : 'Sürüm ' + SURUM), yardim: 'Yeni sürüm olup olmadığını denetler; TV izin veriyorsa yeni paketi indirip kurdurmayı dener' },
        { id: 'ytest', ad: 'Fragman testi', deger: () => '', yardim: 'Kırmızı tuşla fragman açılmıyorsa burada yolu seçin: YouTube TV sayfası, TV’nin YouTube uygulaması ya da telefonda izlemek için QR kod' },
        { id: 'keytest', ad: 'Tuş testi', deger: () => '', yardim: 'Kumandada basılan tuşların TV’den hangi kodla geldiğini gösterir. Geri tuşu çalışmazsa buradan bakın' },
        { id: 'log', ad: 'Hata kaydı', deger: () => String(K.kayitlar().length) + ' satır', yardim: 'Sorun bildirirken bu ekranı gösterin' },
        { id: 'about', ad: 'Hakkında', deger: () => 'Sürüm ' + SURUM, yardim: '' },
      ].filter(Boolean),
    },
  ];
}

// arg: { bolum, satir } verilirse o bölümün o satırında açılır (dil ya da yazı boyutu değişince ekran yeniden kurulurken)
export function settingsScreen(arg) {
  const kok = el('div', 'screen ay');
  const src = ctx.store.active();
  kok.innerHTML = ustCubuk('Ayarlar', src ? esc(src.name) : '') + '<div class="ay-b"><div class="ay-gl"></div><div class="ay-p"></div></div><div class="hint"></div>';
  const grupEl = kok.querySelector('.ay-gl');
  const panelEl = kok.querySelector('.ay-p');
  const ipucuEl = kok.querySelector('.hint');
  let liste = bolumler();
  let g = 0; // seçili bölüm
  let s = 0; // bölümdeki odaklı satır (Kumanda'da 0: telefon, 1–8: tuş hücreleri)
  let bolge = 'grup'; // odak: 'grup' (soldaki bölümler) ya da 'satir'
  if (arg && arg.bolum) {
    for (let i = 0; i < liste.length; i++) if (liste[i].id === arg.bolum) g = i;
    const l = liste[g].satirlar;
    for (let i = 0; i < l.length; i++) if (l[i].id === arg.satir) s = i;
    bolge = 'satir';
  }
  const bolum = () => liste[g];
  const satir = () => bolum().satirlar[s];

  function gruplariCiz() {
    let h = '';
    for (let i = 0; i < liste.length; i++) {
      const b = liste[i];
      const c = i === g ? (bolge === 'grup' ? ' on' : ' cur') : '';
      h += '<div class="ay-g' + c + '" data-g="' + i + '">' + b.ic + '<div class="ay-gt"><b>' + esc(b.ad) + '</b><i>' + esc(b.ozet()) + '</i></div></div>';
    }
    grupEl.innerHTML = h;
  }
  function anahtarHtml(acik) {
    return '<span class="ay-sw' + (acik ? ' ac' : '') + '"></span>';
  }
  function satirHtml(r, i) {
    const odak = bolge === 'satir' && i === s;
    const deger = r.deger();
    let sag = '';
    if (r.acik) sag = '<span class="dg">' + esc(deger) + anahtarHtml(r.acik()) + '</span>';
    else if (odak && DEGER_SATIRI.test(r.id)) sag = '<span class="dg"' + (r.id === 'lang' ? ' translate="no"' : '') + '>◀<u>' + esc(deger) + '</u>▶</span>';
    else if (deger) sag = '<span class="dg"' + (r.id === 'lang' ? ' translate="no"' : '') + '>' + esc(deger) + '</span>';
    if (ACAN.test(r.id)) sag += '<span class="ac">›</span>';
    return '<div class="ay-s' + (odak ? ' on' : '') + '" data-s="' + i + '"><span class="nm">' + esc(r.ad) + '</span>' + sag + '</div>';
  }
  // Kumanda bölümü: telefon satırı ve renkli tuş tablosu (satır sırası: renk, sütun: oynatıcıda / ana sayfada)
  function kumandaHtml(l) {
    let h = satirHtml(l[0], 0) + '<div class="ay-tb"><div class="ay-tr bas"><span class="ay-tk">Tuş</span><span class="ay-th">Oynatıcıda</span><span class="ay-th">Ana sayfada</span></div>';
    for (let r = 0; r < RENKLER.length; r++) {
      h += '<div class="ay-tr"><span class="ay-tk"><i class="kd d-' + RENKLER[r][0] + '"></i>' + esc(RENKLER[r][1]) + '</span>';
      for (let k = 0; k < 2; k++) {
        const i = 1 + r * 2 + k;
        const c = l[i];
        const odak = bolge === 'satir' && i === s;
        h += '<div class="ay-h' + (odak ? ' on' : '') + '" data-s="' + i + '"><span class="nm">' + esc(kisa(eylemAdi(c.hedef, atamalar(ctx.store, c.hedef)[c.renk]))) + '</span>' + (odak ? '<em>OK</em>' : '') + '</div>';
      }
      h += '</div>';
    }
    return h + '</div>';
  }
  // Panelin altındaki açıklama: odak bölümdeyse bölümün içeriği, satırdaysa o satırın açıklaması
  function yardimHtml() {
    if (bolge === 'grup') return esc(bolum().aciklama);
    const r = satir();
    if (r.id === 'tus') return '<b>' + esc(HEDEF_AD[r.hedef] + ' ' + r.renkAd + ' tuş') + '</b> ' + esc(TUS_YARDIM[r.hedef]);
    return esc(r.yardim);
  }
  function panelCiz() {
    const b = bolum();
    const l = b.satirlar;
    let h = '<div class="ay-pt">' + esc(b.ad) + '</div>';
    if (b.id === 'kumanda') h += kumandaHtml(l);
    else for (let i = 0; i < l.length; i++) h += satirHtml(l[i], i);
    panelEl.innerHTML = h + '<div class="ay-y">' + yardimHtml() + '</div>';
    const r = satir();
    ipucuEl.textContent =
      bolge === 'grup'
        ? '▲▼ bölüm · ▶ ya da OK: ayarlar · Geri'
        : r.id === 'tus'
          ? '▲▼◀▶ gezin · OK: sıradaki eylem · Geri: bölümler'
          : '▲▼ gezin · ◀▶ değeri değiştir · OK: aç · Geri: bölümler';
  }
  function ciz() {
    gruplariCiz();
    panelCiz();
  }

  async function sina() {
    const src = ctx.store.active();
    if (!src) return toast('Kaynak yok');
    toast('Sınanıyor…', 8000);
    try {
      const p = createProvider(src, ctx.net);
      const r = await p.auth();
      if (!r.ok) throw new Error(r.reason || 'Doğrulanamadı');
      const u = src.type === 'xtream' ? src.server : src.url;
      const host = (/^[a-z]+:\/\/([^/?#]+)/i.exec(u) || [])[1] || '';
      const yol = ctx.net.ogrenilen[String(host).toLowerCase()];
      toast('Bağlantı tamam' + (yol ? ' (' + (yol === 'direct' ? 'doğrudan' : 'TV servisi') + ')' : ''), 4000);
    } catch (e) {
      K.hata(e);
      toast('Bağlanılamadı: ' + (e && e.message ? e.message : e), 6000);
    }
  }

  // Satırın işi: değer satırında yon (+1 / −1) yönünde sıradaki değer, diğerlerinde ekran açma ya da eylem
  function etkinles(r, yon) {
    if (r.id === 'tus') degistir(ctx.store, r.hedef, r.renk, yon);
    else if (r.id === 'source') open('sources');
    else if (r.id === 'add') open('addsource');
    else if (r.id === 'transfer') open('transfer');
    else if (r.id === 'theme') open('tema');
    else if (r.id === 'lang') {
      ctx.store.setSetting('lang', sonraki(DIL, ctx.store.setting('lang', 'auto'), yon));
      dilKur(ctx.store);
      // Metinler baştan çizilir (Türkçe'ye dönüş için de gerekir): ekranlar yeni dille yeniden kurulur
      resetTo('home');
      open('settings', { bolum: 'gorunum', satir: 'lang' });
      return;
    } else if (r.id === 'fontScale') {
      const yeni = sonraki(YAZI, ctx.store.setting('fontScale', '1'), yon);
      ctx.store.setSetting('fontScale', yeni);
      boyutla(Number(yeni));
      // Ölçüler açılışta alındığından ekranlar yeni boyutla yeniden kurulur
      resetTo('home');
      open('settings', { bolum: 'gorunum', satir: 'fontScale' });
      return;
    } else if (r.id === 'aspect') ctx.store.setSetting(ORAN_AYAR.vod[0], sonraki(ORAN, ctx.store.setting(ORAN_AYAR.vod[0], ORAN_AYAR.vod[1]), yon));
    else if (r.id === 'aspectLive') ctx.store.setSetting(ORAN_AYAR.canli[0], sonraki(ORAN, ctx.store.setting(ORAN_AYAR.canli[0], ORAN_AYAR.canli[1]), yon));
    else if (r.id === 'arrowZap') ctx.store.setSetting('arrowZap', !ctx.store.setting('arrowZap', false));
    else if (r.id === 'autoNext') ctx.store.setSetting('autoNext', !ctx.store.setting('autoNext', true));
    else if (r.id === 'autoplay') ctx.store.setSetting('autoplay', !ctx.store.setting('autoplay', false));
    else if (r.id === 'altDil') ctx.store.setSetting('altDil', sonraki(TERCIH_DILLER, tercihDili(ctx.store, lang()), yon));
    else if (r.id === 'otoAlt') {
      ctx.store.setSetting('otoAlt', !ctx.store.setting('otoAlt', true));
      ctx.store.setSetting('gomuluBozuk', false); // yeniden açılınca dosya içi okuma yeniden denenir
    }
    else if (r.id === 'liveFmt') ctx.store.setSetting('liveFmt', sonraki(FORMAT, ctx.store.setting('liveFmt', 'm3u8'), yon));
    else if (r.id === 'kalite') ctx.store.setSetting('kalite', sonraki(KALITE, ctx.store.setting('kalite', 'max'), yon));
    else if (r.id === 'netMode') ctx.store.setSetting('netMode', sonraki(AG, ctx.store.setting('netMode', 'auto'), yon));
    else if (r.id === 'test') sina();
    else if (r.id === 'recents') {
      const src = ctx.store.active();
      if (src) ctx.store.clearRecents(src.id);
      toast('Geçmiş temizlendi');
    } else if (r.id === 'log') open('log');
    else if (r.id === 'guncelle') open('guncelle');
    else if (r.id === 'telefon') open('telefonkumanda');
    else if (r.id === 'ytest') open('fragmantesti');
    else if (r.id === 'keytest') open('tustesti');
    else if (r.id === 'about') open('about');
    ciz(); // değer ve bölüm özeti yenilenir
  }

  function grubaDon() {
    bolge = 'grup';
    ciz();
    return true;
  }
  function grupKey(a) {
    if (a === 'up' || a === 'down') {
      const n = g + (a === 'down' ? 1 : -1);
      if (n < 0 || n >= liste.length) return a === 'down'; // en üstte ▲: üst çubuk
      g = n;
      s = 0;
      ciz();
      return true;
    }
    if (a === 'right' || a === 'ok') {
      bolge = 'satir';
      s = 0;
      ciz();
      return true;
    }
    return a === 'left';
  }
  // Kumanda tablosunda gezinme: 0 telefon satırı, 1 + renk*2 + sütun tuş hücresi
  function kumandaKey(a) {
    const r = s ? Math.floor((s - 1) / 2) : -1;
    const k = s ? (s - 1) % 2 : 0;
    if (a === 'up') {
      if (r < 0) return false;
      s = r === 0 ? 0 : 1 + (r - 1) * 2 + k;
    } else if (a === 'down') {
      if (r >= RENKLER.length - 1) return true;
      s = 1 + (r + 1) * 2 + k;
    } else if (a === 'left') {
      if (r < 0 || k === 0) return grubaDon();
      s--;
    } else if (a === 'right') {
      if (r >= 0 && k === 0) s++;
    } else if (a === 'ok') {
      etkinles(satir(), 1);
      return true;
    } else return a === 'back' ? grubaDon() : false;
    panelCiz();
    return true;
  }
  function satirKey(a) {
    if (bolum().id === 'kumanda') return kumandaKey(a);
    const l = bolum().satirlar;
    const r = satir();
    if (a === 'up' || a === 'down') {
      const n = s + (a === 'down' ? 1 : -1);
      if (n < 0) return false; // en üstte ▲: üst çubuk
      if (n >= l.length) return true;
      s = n;
      panelCiz();
      return true;
    }
    if (a === 'left' || a === 'right') {
      if (DEGER_SATIRI.test(r.id)) etkinles(r, a === 'right' ? 1 : -1);
      else if (a === 'left') return grubaDon();
      return true;
    }
    if (a === 'ok') {
      etkinles(r, 1);
      return true;
    }
    if (a === 'back') return grubaDon();
    return false;
  }

  // Magic Remote: bölüme tıklamak onu açar, satıra tıklamak OK gibi çalışır
  kok.addEventListener('click', (e) => {
    const gd = enYakin(e.target, '[data-g]', kok);
    if (gd) {
      g = Number(gd.getAttribute('data-g'));
      s = 0;
      bolge = 'grup';
      return ciz();
    }
    const sd = enYakin(e.target, '[data-s]', kok);
    if (!sd) return;
    s = Number(sd.getAttribute('data-s'));
    bolge = 'satir';
    etkinles(satir(), 1);
  });

  ciz();
  return {
    el: kok,
    name: 'settings',
    onShow() {
      liste = bolumler(); // etkin liste, tema, telefon kumandası gibi değerler alt ekranlarda değişmiş olabilir
      if (s >= bolum().satirlar.length) s = 0;
      ciz();
    },
    onKey(a) {
      return bolge === 'grup' ? grupKey(a) : satirKey(a);
    },
  };
}

export function sourcesScreen() {
  let bekleyen = '';
  let bekT = 0;
  const satirlar = () => ctx.store.sources().map((s) => ({ id: s.id, ad: s.name, tip: s.type === 'm3u' ? 'M3U' : 'Xtream' })).concat([{ id: '+', ad: '＋ Kaynak ekle', tip: '' }]);
  const { kok, list } = listeEkrani('sources', 'Listeler', 'OK: etkin yap · Kırmızı: sil (iki kez bas) · Geri', {
    list: {
      render: (r) => '<span class="nm">' + esc(r.ad) + '</span><span class="rk">' + (r.id === ctx.store.activeId() ? '● etkin ' : '') + esc(r.tip) + '</span>',
      onActivate: (r) => {
        if (r.id === '+') return open('addsource');
        ctx.store.setActive(r.id);
        sifirlaSaglayici();
        toast('Etkin kaynak: ' + r.ad);
        list.setItems(satirlar(), true);
      },
    },
  });
  list.setItems(satirlar());
  const sil = () => {
    const r = list.cur;
    if (!r || r.id === '+') return;
    if (bekleyen !== r.id) {
      bekleyen = r.id;
      clearTimeout(bekT);
      bekT = setTimeout(() => {
        bekleyen = '';
      }, 4000);
      return toast('“' + r.ad + '” silinecek — onaylamak için Kırmızı’ya tekrar basın', 4000);
    }
    bekleyen = '';
    ctx.store.removeSource(r.id);
    sifirlaSaglayici();
    if (!ctx.store.sources().length) return resetTo('addsource', { first: true });
    list.setItems(satirlar());
    toast('Kaynak silindi');
  };
  return {
    el: kok,
    name: 'sources',
    onShow() {
      list.setItems(satirlar(), true);
    },
    onKey(a) {
      if (a === 'red' || a === 'yellow') {
        sil();
        return true;
      }
      return list.key(a);
    },
    destroy() {
      clearTimeout(bekT);
    },
  };
}

export function logScreen() {
  const al = () => K.kayitlar().reverse();
  const { kok, list, panel } = listeEkrani('log', 'Hata kaydı', '▲▼ gezin · Yeşil: yenile · Geri', {
    panel: true,
    list: {
      rowH: Math.round(px() * 2.6),
      render: (s) => '<span class="nm sm">' + esc(s) + '</span>',
      empty: 'Kayıt yok',
      onFocus: (s) => {
        panel.innerHTML = '<div class="pn-d full">' + esc(s) + '</div>';
      },
    },
  });
  list.setItems(al());
  return {
    el: kok,
    name: 'log',
    onShow() {
      list.setItems(al(), true);
    },
    onKey(a) {
      if (a === 'green') {
        list.setItems(al());
        return true;
      }
      return list.key(a);
    },
  };
}

export function aboutScreen() {
  const kok = el('div', 'screen about');
  const m = /Chrome\/(\d+)/.exec(navigator.userAgent);
  const src = ctx.store.active();
  const satir = (a, d) => '<div class="ab-r"><span>' + a + '</span><b>' + esc(d) + '</b></div>';
  kok.innerHTML =
    ustCubuk('Hakkında') +
    '<div class="ab">' +
    '<div class="ab-t">Zevora IPTV · webOS</div>' +
    satir('Sürüm', SURUM) +
    satir('Motor', m ? 'Chromium ' + m[1] : navigator.userAgent) +
    satir('Ekran', window.innerWidth + '×' + window.innerHeight) +
    satir('TV servisi', varlik() ? 'köprü var' : 'köprü yok (tarayıcı)') +
    satir('Ağ yolu', ad(AG, ctx.store.setting('netMode', 'auto'))) +
    satir('Kaynak', src ? src.name + ' (' + src.type + ')' : '—') +
    '<div class="ab-n">Bu uygulama içerik sağlamaz; yalnızca sizin eklediğiniz kaynakları oynatır.</div></div>' +
    '<div class="hint">Geri: dön</div>';
  return { el: kok, name: 'about', onKey: () => false };
}
