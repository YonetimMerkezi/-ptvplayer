// Dosya içi (gömülü) altyazılar: webOS'ta <video>.textTracks MKV/MP4 içindeki altyazı izlerini uygulamaya vermez.
// TV'nin medya sunucusu (luna://com.webos.media) aynı oynatıcıya video öğesinin mediaId'siyle bağlanınca izleri bildirir
// (sourceInfo) ve seçtirir (selectTrack, setSubtitleEnable). Altyazıyı TV kendisi çizer.
import { luna, lunaAbone, varlik } from './luna.js';

const MEDYA = 'luna://com.webos.media/';
const BEKLE = 300; // mediaId yoklama aralığı (ms)
const KIMLIK_SINIR = 27; // ~8 sn: oynatıcı bu sürede kimlik almazsa vazgeçilir
const BILGI_SINIR = 15000; // abonelikten sonra sourceInfo için en çok bu kadar beklenir

// sourceInfo → { izler: [{ index, dil }], ses, tur }; programInfo yoksa null
export function izleriCoz(si) {
  const p = si && si.programInfo && si.programInfo[0];
  if (!p) return null;
  const l = p.subtitleTrackInfo || [];
  const izler = [];
  for (let i = 0; i < l.length; i++) {
    const d = String((l[i] && l[i].language) || '').trim();
    izler.push({ index: i, dil: d === '(null)' ? '' : d });
  }
  return { izler, ses: (p.audioTrackInfo || []).length || Number(p.numAudioTracks) || 0, tur: p.subtitleType ? String(p.subtitleType) : '' };
}

// Oynayan video öğesinin izlerini okur. iptalMi() true dönerse (kaynak değişti, oynatıcı kapandı) yarıda bırakılır.
// Sonuç: { durum: 'tamam' | 'kopru-yok' | 'kimlik-yok' | 'bilgi-yok' | 'red' | 'iptal', mediaId, izler, ses, tur, hata }
export function oku(v, iptalMi) {
  if (!varlik()) return Promise.resolve({ durum: 'kopru-yok' });
  return new Promise((coz) => {
    let n = 0;
    const yokla = () => {
      if (iptalMi()) return coz({ durum: 'iptal' });
      const id = v.mediaId;
      if (id) return abone(String(id));
      if (++n > KIMLIK_SINIR) return coz({ durum: 'kimlik-yok' });
      setTimeout(yokla, BEKLE);
    };
    let ab = null;
    let t = 0;
    let bitti = false;
    const bitir = (r) => {
      if (bitti) return;
      bitti = true;
      clearTimeout(t);
      if (ab) ab.iptal();
      coz(r);
    };
    function abone(mediaId) {
      ab = lunaAbone(MEDYA + 'subscribe', { mediaId, subscribe: true }, (r) => {
        if (iptalMi()) return bitir({ durum: 'iptal' });
        if (r.returnValue === false) return bitir({ durum: 'red', mediaId, hata: r.errorText || String(r.errorCode || '') });
        if (!r.sourceInfo) return;
        const z = izleriCoz(r.sourceInfo);
        bitir(z ? { durum: 'tamam', mediaId, izler: z.izler, ses: z.ses, tur: z.tur } : { durum: 'bilgi-yok', mediaId });
      });
      if (!ab) return bitir({ durum: 'red', mediaId, hata: 'çağrı yapılamadı' });
      t = setTimeout(() => bitir({ durum: iptalMi() ? 'iptal' : 'bilgi-yok', mediaId }), BILGI_SINIR);
    }
    yokla();
  });
}

const cagir = (yontem, p) => luna(MEDYA + yontem, p, 8000).catch(() => null);

// Altyazıyı açar/kapatır (TV çizer). Sarmadan sonra TV kapatabildiği için ileri/geri atlayınca yeniden çağrılır.
export function etkin(mediaId, acik) {
  return cagir('setSubtitleEnable', { mediaId, enable: !!acik });
}

// İzi seçer ve açar: önce görünür yapılır, iz kısa bir bekleyişle seçilir (TV ikisini art arda gelince yoksayabiliyor)
export function sec(mediaId, index) {
  etkin(mediaId, true);
  return new Promise((coz) => setTimeout(() => cagir('selectTrack', { mediaId, type: 'text', index }).then(coz), 500));
}

// Tanı satırı için kısa açıklama
export function taniMetni(g) {
  if (!g) return 'dosya içi altyazı okunmadı';
  if (g.durum === 'tamam') {
    const d = g.izler.map((x) => x.dil || '?').join(', ');
    return 'medya sunucusu: dosya içi altyazı ' + (g.izler.length ? g.izler.length + ' (' + d + ')' : 'yok') + ', ses yolu ' + g.ses + (g.tur ? ', tür ' + g.tur : '');
  }
  if (g.durum === 'kopru-yok') return 'servis köprüsü yok';
  if (g.durum === 'kimlik-yok') return 'oynatıcı medya kimliği (mediaId) vermedi';
  if (g.durum === 'red') return 'medya sunucusu yanıtı: hata' + (g.hata ? ' (' + g.hata + ')' : '');
  if (g.durum === 'iptal') return 'dosya içi altyazı okuması yarıda kaldı';
  return 'medya sunucusu iz bilgisi göndermedi';
}
