// Dosya içi (gömülü) ses ve altyazı izleri: webOS'ta <video>.textTracks MKV/MP4 içindeki altyazıları uygulamaya vermez.
// TV'nin medya sunucusu (luna://com.webos.media) video öğesinin mediaId'siyle izleri bildirir (sourceInfo) ve seçtirir.
// Dikkat: TV'de bu abonelik oynatmayı kilitliyor. Bu yüzden (Lampa'daki gibi) izler okunur okunmaz oynatıcı kapatılır (unload)
// ve çağıran videoyu kaldığı yerden yeniden açar; seçim (selectTrack, setSubtitleEnable) yeni açılan oynatıcının kimliğiyle yapılır.
import { luna, lunaAbone, varlik } from './luna.js';
import { dilKodu } from './altyazi.js';

const MEDYA = 'luna://com.webos.media/';
const BEKLE = 150; // mediaId yoklama aralığı (ms): sourceInfo yayımlanmadan abone olmak için sık bakılır
const KIMLIK_SINIR = 8000; // oynatıcı bu sürede kimlik almazsa vazgeçilir
const BILGI_SINIR = 8000; // abonelikten sonra sourceInfo için en çok bu kadar beklenir

// Dil etiketi → 3 harfli kod ('tur', 'eng'); etiketsiz, '(null)', 'und' → ''
export function izDili(d) {
  const k = String(d || '').trim().toLowerCase();
  if (!k || k === '(null)' || k === 'und' || k === 'unknown' || k === 'null') return '';
  const ad = { turkish: 'tur', 'türkçe': 'tur', english: 'eng', german: 'ger', french: 'fre', spanish: 'spa', italian: 'ita', russian: 'rus', arabic: 'ara' };
  return ad[k] || dilKodu(k);
}

// sourceInfo → { altyazi: [{ index, dil }], ses: [{ index, dil }], tur }; programInfo yoksa null
export function izleriCoz(si) {
  const p = si && si.programInfo && si.programInfo[0];
  if (!p) return null;
  const liste = (l) => {
    const r = [];
    for (let i = 0; i < (l ? l.length : 0); i++) r.push({ index: i, dil: izDili(l[i] && l[i].language) });
    return r;
  };
  const ses = liste(p.audioTrackInfo);
  if (!ses.length && Number(p.numAudioTracks) > 0) for (let i = 0; i < Number(p.numAudioTracks); i++) ses.push({ index: i, dil: '' });
  return { altyazi: liste(p.subtitleTrackInfo), ses, tur: p.subtitleType ? String(p.subtitleType) : '' };
}

// Oynatıcının kimliğini bekler; eski verilirse ondan farklı bir kimlik beklenir (yeniden açılan oynatıcı yeni kimlik alır)
export function kimlikBekle(v, eski, iptalMi, sinirMs) {
  return new Promise((coz) => {
    const bitis = Date.now() + (sinirMs || KIMLIK_SINIR);
    const yokla = () => {
      if (iptalMi()) return coz('');
      const id = v.mediaId ? String(v.mediaId) : '';
      if (id && id !== eski) return coz(id);
      if (Date.now() > bitis) return coz('');
      setTimeout(yokla, BEKLE);
    };
    yokla();
  });
}

// Az önce kaynak verilmiş video öğesinin izlerini okur ve oynatıcıyı kapatır (abonelik oynatmayı kilitlediği için).
// eski: kaynak verilmeden önceki kimlik (eski oynatıcıya abone olunmasın). iptalMi() true dönerse yarıda bırakılır.
// Sonuç: { durum: 'tamam' | 'kopru-yok' | 'kimlik-yok' | 'bilgi-yok' | 'red' | 'iptal', abone, mediaId, altyazi, ses, tur, hata }
// abone true ise oynatıcı kapatılmıştır: çağıran videoyu yeniden açmalıdır.
export async function oku(v, eski, iptalMi) {
  if (!varlik()) return { durum: 'kopru-yok', abone: false };
  const mediaId = await kimlikBekle(v, eski, iptalMi);
  if (iptalMi()) return { durum: 'iptal', abone: false };
  if (!mediaId) return { durum: 'kimlik-yok', abone: false };
  const r = await new Promise((coz) => {
    let ab = null;
    let t = 0;
    let bitti = false;
    const bitir = (x) => {
      if (bitti) return;
      bitti = true;
      clearTimeout(t);
      coz({ x, ab });
    };
    ab = lunaAbone(MEDYA + 'subscribe', { mediaId, subscribe: true }, (m) => {
      if (m.returnValue === false) return bitir({ durum: 'red', hata: m.errorText || String(m.errorCode || '') });
      if (!m.sourceInfo) return;
      const z = izleriCoz(m.sourceInfo);
      bitir(z ? { durum: 'tamam', altyazi: z.altyazi, ses: z.ses, tur: z.tur } : { durum: 'bilgi-yok' });
    });
    if (!ab) return bitir({ durum: 'red', hata: 'çağrı yapılamadı' });
    t = setTimeout(() => bitir({ durum: 'bilgi-yok' }), BILGI_SINIR);
  });
  // Oynatıcı bırakılır: abonelik onu kilitliyor (yeniden açılınca yeni oynatıcı kurulur)
  await luna(MEDYA + 'unload', { mediaId }, 3000).catch(() => null);
  if (r.ab) r.ab.iptal();
  const x = r.x;
  x.abone = true;
  x.mediaId = mediaId;
  if (iptalMi()) x.durum = 'iptal';
  return x;
}

const cagir = (yontem, p) => luna(MEDYA + yontem, p, 8000).catch(() => null);

// Altyazıyı açar/kapatır (TV çizer). Sarmadan sonra TV kapatabildiği için ileri/geri atlayınca yeniden çağrılır.
export function etkin(mediaId, acik) {
  return cagir('setSubtitleEnable', { mediaId, enable: !!acik });
}

// Altyazı izini seçer ve açar: önce görünür yapılır, iz kısa bir bekleyişle seçilir (TV ikisini art arda gelince yoksayabiliyor)
export function sec(mediaId, index) {
  etkin(mediaId, true);
  return new Promise((coz) => setTimeout(() => cagir('selectTrack', { mediaId, type: 'text', index }).then(coz), 500));
}

export function sesSec(mediaId, index) {
  return cagir('selectTrack', { mediaId, type: 'audio', index });
}

const DUBLAJ = /dublaj|dubbed|\bdub\b|t[uü]rk[cç]e\s*ses|\byerli\b/i;
const ALTYAZILI = /altyaz[ıi]l[ıi]|\balt\s*yaz[ıi]\b|\bsubbed\b/i;
export const dublajMi = (baslik) => DUBLAJ.test(String(baslik || ''));
export const okunabilir = () => varlik();

// Otomatik altyazı kararı (yalnız veriye bakar):
// o = { tercih: 'tur', ses: [{ index, dil }], sesSecili: index, altyazi: [{ index, dil }], baslik }
// → { tur: 'ses', index } tercih dilindeki sese geç · { tur: 'gomulu', index } dosya içi altyazıyı aç · { tur: 'ara', yedek } internetten ara
//   (bulunamazsa yedek: dosya içi etiketsiz iz; yoksa -1) · { tur: 'yok', neden }
export function otoKarar(o) {
  const tercih = o.tercih;
  const ses = o.ses || [];
  const alt = o.altyazi || [];
  const baslik = String(o.baslik || '');
  const etiketli = ses.filter((x) => x.dil);
  const tercihSes = etiketli.filter((x) => x.dil === tercih)[0];
  if (tercihSes) {
    const secili = o.sesSecili == null ? (ses[0] ? ses[0].index : -1) : o.sesSecili;
    return tercihSes.index === secili ? { tur: 'yok', neden: 'ses zaten bu dilde' } : { tur: 'ses', index: tercihSes.index };
  }
  const tercihAlt = alt.filter((x) => x.dil === tercih)[0];
  const etiketsiz = alt.filter((x) => !x.dil);
  const etiketliAlt = alt.filter((x) => x.dil);
  if (!etiketli.length) {
    // Ses dili bilinmiyor: yapım adındaki ipuçlarına bakılır
    if (tercih === 'tur' && DUBLAJ.test(baslik)) return { tur: 'yok', neden: 'adında dublaj/yerli var' };
    if (ALTYAZILI.test(baslik)) {
      if (tercihAlt) return { tur: 'gomulu', index: tercihAlt.index };
      if (etiketsiz.length && !etiketliAlt.length) return { tur: 'gomulu', index: etiketsiz[0].index };
      return { tur: 'yok', neden: alt.length ? 'altyazılı yapım, dosyadaki altyazıların dili farklı' : 'altyazılı yapım: altyazı görüntüye işlenmiş olmalı' };
    }
    return { tur: 'yok', neden: 'ses dili bilinmiyor' };
  }
  // Ses başka dilde
  if (tercihAlt) return { tur: 'gomulu', index: tercihAlt.index };
  if (tercih === 'tur' && etiketsiz.length === 1 && !etiketliAlt.length) return { tur: 'gomulu', index: etiketsiz[0].index }; // sağlayıcının kendi (çoğunlukla Türkçe) altyazısı
  return { tur: 'ara', yedek: etiketsiz.length ? etiketsiz[0].index : -1 };
}

// Tanı satırı için kısa açıklama
export function taniMetni(g) {
  if (!g) return 'dosya içi izler okunmadı';
  const diller = (l) => (l.length ? l.length + ' (' + l.map((x) => x.dil || '?').join(', ') + ')' : 'yok');
  if (g.durum === 'tamam') return 'medya sunucusu: altyazı ' + diller(g.altyazi) + ', ses ' + diller(g.ses) + (g.tur ? ', tür ' + g.tur : '');
  if (g.durum === 'kopru-yok') return 'servis köprüsü yok';
  if (g.durum === 'kimlik-yok') return 'oynatıcı medya kimliği (mediaId) vermedi';
  if (g.durum === 'red') return 'medya sunucusu yanıtı: hata' + (g.hata ? ' (' + g.hata + ')' : '');
  if (g.durum === 'iptal') return 'okuma yarıda kaldı';
  return 'medya sunucusu iz bilgisi göndermedi';
}

// Karar için kayıt satırı
export function kararMetni(k) {
  if (k.tur === 'ses') return 'seçilen dilde ses var, o ses açıldı (iz ' + (k.index + 1) + ')';
  if (k.tur === 'gomulu') return 'dosya içi altyazı açıldı (iz ' + (k.index + 1) + ')';
  if (k.tur === 'ara') return 'ses başka dilde, altyazı internette aranıyor';
  return 'altyazı açılmadı: ' + k.neden;
}
