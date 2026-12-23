// Üçüncü veri kaynağı: TheSportsDB'nin ücretsiz TV yayın listesi (maçın Türkiye'de hangi kanalda gösterildiği).
// Resmî olmayan topluluk verisidir; kapsamı eksik olabilir, her alan yoksa/değişmişse bozuk kayıt atlanır, hiçbir okuma hata atmaz.
// Saf mantık (ağ dışarıdan verilir). Ekran sports-ui.js'te.
import { norm, withTimeout } from './sports.js';
import { sameTeam } from './sports-ls.js';

export const TV_HOSTS = ['https://www.thesportsdb.com/api/v1/json/123']; // eski ücretsiz anahtar "3" kaynak tarafından kalıcı kapatıldı (HTTP 403)
export const TV_COUNTRY = 'Turkey';

const pad = (n) => String(n).padStart(2, '0');

// Yerel takvim gününün YYYY-MM-DD anahtarı
export const tvDateKey = (dayMs) => {
  const d = new Date(dayMs);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Gün için denenecek adresler (önce güncel anahtar, sonra eski ücretsiz anahtar).
export function tvUrls(dayMs, hosts = TV_HOSTS, country = TV_COUNTRY) {
  const hs = Array.isArray(hosts) ? hosts : [hosts];
  return hs.map((h) => `${h}/eventstv.php?d=${tvDateKey(dayMs)}&a=${encodeURIComponent(country)}`);
}

const str = (v) => (v == null ? '' : String(v)).trim();

// "2026-11-12T17:00:00+00:00" / "2026-11-12 17:00:00" (saat dilimi yoksa UTC) → ms; geçersizse null
export function parseTvTime(ts, date, time) {
  let s = str(ts);
  if (!s && date) s = `${str(date)}T${str(time) || '00:00:00'}`;
  if (!s) return null;
  s = s.replace(' ', 'T');
  if (!/(z|[+-]\d\d:?\d\d)$/i.test(s)) s += 'Z';
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

// "Armenia vs Cyprus" / "Armenia v Cyprus" / "Armenia - Cyprus" → [ev sahibi, deplasman] ya da null
export function splitEvent(name) {
  const parts = str(name).split(/\s+(?:vs\.?|v)\s+|\s+[-–]\s+/i);
  return parts.length === 2 && parts[0].trim() && parts[1].trim() ? [parts[0].trim(), parts[1].trim()] : null;
}

// TheSportsDB yanıtı → [{ home, away, channel, t }] (yalnız futbol, yalnız Türkiye yayınları)
export function parseTv(json) {
  const list = (json && (json.tvevents || json.tvevent || json.events)) || [];
  const out = [];
  const seen = new Set();
  for (const e of Array.isArray(list) ? list : []) {
    try {
      if (!e) continue;
      if (str(e.strSport) && !/^(soccer|football \(soccer\))$/i.test(str(e.strSport))) continue;
      const country = norm(e.strCountry);
      if (country && country !== 'turkey' && country !== 'turkiye') continue;
      const channel = str(e.strChannel);
      const teams = splitEvent(e.strEvent);
      if (!channel || !teams) continue;
      const key = `${norm(teams[0])}|${norm(teams[1])}|${norm(channel)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ home: teams[0], away: teams[1], channel: channel.slice(0, 40), t: parseTvTime(e.strTimeStamp, e.dateEvent, e.strTime) });
    } catch {
      /* bozuk kayıt atlanır */
    }
  }
  return out;
}

// Bir günün yayın listesi. Döner: { events }; hiçbir adres çalışmazsa hata atar (hata.detail: ilk neden).
export function loadTvDay({ net, dayMs, hosts = TV_HOSTS, timeoutMs = 15000, hedgeMs = 4000 } = {}) {
  const urls = tvUrls(dayMs, hosts);
  return new Promise((resolve, reject) => {
    const errs = [];
    let next = 0;
    let running = 0;
    let done = false;
    let hedgeT = 0;
    const basla = () => {
      if (done || next >= urls.length) return false;
      const url = urls[next++];
      running++;
      clearTimeout(hedgeT);
      if (next < urls.length) hedgeT = setTimeout(basla, hedgeMs); // adres yavaşsa sıradaki beklemeden paralel denenir
      (async () => {
        try {
          const json = await withTimeout(net.json(url, { fast: true }), timeoutMs);
          if (!json || typeof json !== 'object') throw new Error('Boş yanıt');
          if (!('tvevents' in json || 'tvevent' in json || 'events' in json)) throw new Error('Beklenmeyen yanıt biçimi');
          if (done) return;
          done = true;
          clearTimeout(hedgeT);
          resolve({ events: parseTv(json), url });
        } catch (e) {
          errs.push(String((e && e.message) || e || 'hata').slice(0, 100));
        }
      })().then(() => {
        running--;
        if (done) return;
        if (basla() || running > 0) return;
        done = true;
        clearTimeout(hedgeT);
        const err = new Error('Yayın listesi alınamadı.');
        err.detail = errs[0] ? `${errs[0]}${errs.length > 1 ? ` (${errs.length} adres denendi)` : ''}` : 'hata';
        reject(err);
      });
      return true;
    };
    if (!basla()) reject(Object.assign(new Error('Yayın listesi alınamadı.'), { detail: 'hata' }));
  });
}

// Maçın Türkiye'deki kanalları (tekrarsız ad listesi). Saat varsa ±3 saat, yoksa yalnız takımlar eşleşirse (aynı gün listesinden geldiği için) kabul edilir.
export function tvChannelsFor(match, events, { tolerance = 3 * 3600e3 } = {}) {
  const out = [];
  for (const e of events || []) {
    if (e.t != null && Math.abs(e.t - match.t) > tolerance) continue;
    const same = (sameTeam(match.home.name, e.home) && sameTeam(match.away.name, e.away)) || (sameTeam(match.home.name, e.away) && sameTeam(match.away.name, e.home));
    if (same && !out.includes(e.channel)) out.push(e.channel);
  }
  return out;
}

// Yayın sağlayıcıları kanal adının (ya da kategorisinin) başına ülke kısaltması koyar: "FR: BEIN SPORTS 1", "[DE] Sky", "AZ | CBC Sport", "AR BEIN SPORTS 2".
// Maç yayını Türkiye'den aranır; başka ülkenin ön ekini taşıyan kanallar (TR / TUR / ön eksiz olanlar hariç) eşleşmeye girmez.
const ULKE_KOD = new Set(('fr de az ar uk gb us es it pt nl be ru ro bg gr pl sa ae qa eg ma dz tn ca au in pk ir iq sy lb jo kw bh om ye ly se no dk fi at ch cz sk hu rs hr ba al mk xk si me ie il ua by kz ge am uz tm tj kg mx br ar cl co pe uy ec ve cn jp kr id my th vn ph za ng ke gh sn ci cm usa gbr ger deu fra esp ita aze rus ukr ned bel ' +
  'france germany spain italy english arabic arab azerbaijan portugal russia usa').split(' '));
const SEP = '[:|\\-–—/·•»>]';
const ON_EK = new RegExp(`^([A-Za-z]{2,7})\\s*${SEP}\\s*\\S`); // her çağrıda yeniden derlenmez
// Ad (ya da kategori) hangi ülke koduyla başlıyor? Döner: küçük harf kod ('tr' dahil) ya da ''.
export function ulkeEki(text) {
  const raw = String(text == null ? '' : text).trim();
  if (!raw) return '';
  let m = raw.match(/^[\[(｜|]\s*([A-Za-z]{2,7})\s*[\])｜|]/); // [FR] / (DE) / |FR|
  if (!m) m = raw.match(ON_EK); // FR: / AZ | / DE - / AR/
  let code = m ? m[1].toLowerCase() : '';
  if (!code) {
    const w = raw.match(/^([A-Za-z]{2,7})\s+\S/); // "AR BEIN SPORTS 2": yalnız bilinen ülke kodlarında
    if (w && ULKE_KOD.has(w[1].toLowerCase()) && w[1].toLowerCase() !== 'tr') code = w[1].toLowerCase();
  }
  if (!code) return '';
  if (code === 'tr' || code === 'tur' || code === 'turkey' || code === 'turkiye') return 'tr';
  return ULKE_KOD.has(code) ? code : '';
}
// Kanal Türkiye'ye mi ait (ya da ülke ön eki hiç yok mu)? Yalnız başka bir ülkenin ön eki varsa false.
export const yerliKanal = (it) => {
  if (!it) return false;
  const a = ulkeEki(it.name);
  if (a) return a === 'tr';
  const g = ulkeEki(it.group);
  return !g || g === 'tr';
};

const NOISE = new Set(['tr', 'turkey', 'turkiye', 'hd', 'fhd', 'uhd', 'sd', '4k', 'hevc', 'h265', 'kanal', 'channel', 'canli', 'live', 'tv', 'raw', 'hq', 'lq', '50fps', '60fps', '1080p', '720p', 'backup', 'yedek']);
// Süslü yazı (𝗕𝗘𝗜𝗡, ᴴᴰ, tam genişlik) NFKC ile düz harfe iner; "SPORTS1" gibi boşluksuz numara "sports 1" olur (yoksa "Bein Sports 1" ile eşleşmezdi).
const core = (name) => norm(String(name == null ? '' : name).normalize('NFKC')).replace(/\b(sports?|spor)(?=\d)/g, '$1 ').split(' ').filter((w) => w && !NOISE.has(w)).map((w) => (w === 'sports' ? 'sport' : w)).join(' ');
const tok = (name) => core(name).split(' ').filter(Boolean);

// KÖK NEDEN DÜZELTMESİ: Gürültü sözcükleri (tv, hd, fhd…) silinince “TR: SPORTS TV FHD” yalnız “sport” kalıyordu; bu sözcük “beIN Sports 1”
// adının içinde geçtiği için ters eşleşme (kanal adı TV adının içinde) bu genel kanalı Bein Sports 1 sanıyordu.
// Tek başına tür/içerik bildiren genel sözcükler her iki yönde de yalnız birebir eşleşir (marka sayılmaz): “Sports TV” ↔ “BEIN SPORT 1” karışmaz.
const GENERIC = new Set(['sport', 'spor', 'haber', 'news', 'film', 'dizi', 'sinema', 'muzik', 'belgesel', 'cocuk', 'ulusal']);

// KÖK NEDEN DÜZELTMESİ: ters eşleşmede “Sport 1”, “Spor 2” gibi marka taşımayan (yalnız tür sözcüğü + numara) kanal adları “beIN Sports 1” adının\n// içinde geçtiği için yanlış kanal olarak bulunuyordu. Ters eşleşme için adın en az bir marka sözcüğü (tür sözcüğü ya da sayı olmayan) olmalı.
const markali = (t) => t.some((w) => !GENERIC.has(w) && !/^\d+$/.test(w));

// Bitişik sözcükler birleştirilince anahtara eşit olan bir pencere var mı? (\"tivibu spor 1\" ↔ \"tivibuspor 1\": boşluk farkı önemsiz)
// Döner: pencere dışında kalan sözcükler (pencere yoksa null).
function windowRest(tokens, key) {
  for (let i = 0; i < tokens.length; i++) {
    let s = '';
    for (let j = i; j < tokens.length; j++) {
      s += tokens[j];
      if (s === key) return tokens.slice(0, i).concat(tokens.slice(j + 1));
      if (s.length >= key.length) break;
    }
  }
  return null;
}
// KÖK NEDEN DÜZELTMESİ: “S Sport” yayını “S Sport Plus” kanalına da eşleniyordu (ad bir pencere olarak içinde geçiyor).
// Pencere dışında kalan sözcük ayrı bir kanalı belirtiyorsa (plus, max, premium, haber…) bu başka bir kanaldır; eşleşme sayılmaz.
// (Numara gibi sözcükler serbest: “Tivibu Spor” numaralı kanalları da kapsar.)
const AYIRAN = new Set(['plus', 'max', 'premium', 'extra', 'ekstra', 'haber', 'news']);
const ayirt = (rest) => rest.some((w) => AYIRAN.has(w));
const windowEq = (tokens, key) => {
  const rest = windowRest(tokens, key);
  return rest !== null && !ayirt(rest);
};

// TV listesindeki kanal adlarına karşılık gelen kullanıcı kanalları. Sadeleşmiş TV adı (en az 2 harf: "ATV", "A2", "TV8") kanal adında
// tam sözcük (ya da bitişik sözcüklerin birleşimi: "Tivibu Spor 1" = "TIVIBUSPOR 1") olarak geçerse eşleşir; kanal adı TV adının içinde
// geçiyorsa yalnız her ikisi de en az 4 harfliyse (kısa adlar yanlış eşleşmesin).
// Sınır aşılırsa adı birebir tutan kanallar korunur (çok sayıda "BEIN SPORTS 1 …" varyantı arasında kesilmesinler); sıra listedeki gibidir.
// Bazı sağlayıcılar marka adını yıldızla sansürler: "b**N SP*RTS 1" (beIN SPORTS 1). Her yıldız tam bir harftir; yıldızlı sözcük, aranan adlardaki
// aynı uzunluktaki sözcükle (harf harf, yıldız yerine her harf) eşleşiyorsa o sözcük sayılır. Eşleşmeyen sözcük olduğu gibi kalır (yanlış kanal bulunmaz).
export function unmaskTokens(rawName, wantTokens) {
  const raw = String(rawName == null ? '' : rawName);
  if (!raw.includes('*')) return null;
  const cands = new Set();
  for (const w of wantTokens) {
    cands.add(w);
    if (w === 'sport') cands.add('sports'); // tok() "sports" sözcüğünü "sport"a indirir; sansürlü ad henüz indirilmemiştir
  }
  const out = tok(raw.replace(/\*/g, 'q')).map((x) => {
    if (!x.includes('q')) return x;
    for (const c of cands) {
      if (c.length === x.length && [...x].every((ch, i) => ch === 'q' || ch === c[i])) return c === 'sports' ? 'sport' : c;
    }
    return x;
  });
  return out;
}

// Kanalın sabit bilgisi (ülke ön eki, sadeleşmiş sözcükler) kanal başına bir kez hesaplanır: aynı liste için her maçta onbinlerce adı yeniden
// ayrıştırmak yerine sonraki aramalar bu kayıttan okur. Ad ya da grup değişmişse (nesne yeniden kullanıldıysa) yeniden hesaplanır.
const KANAL_BILGI = new WeakMap();
function kanalBilgi(it) {
  const ad = it ? it.name : undefined;
  const gr = it ? it.group : undefined;
  let b = it && typeof it === 'object' ? KANAL_BILGI.get(it) : null;
  if (b && b.ad === ad && b.gr === gr) return b;
  const t = tok(ad);
  b = { ad, gr, yerli: yerliKanal(it), maske: String(ad == null ? '' : ad).includes('*'), t, k: t.join('') };
  if (it && typeof it === 'object') KANAL_BILGI.set(it, b);
  return b;
}

// Kanal bilgilerini önceden, parça parça hazırlar (ilk maç/dizi araması on binlerce adı bir anda ayrıştırmasın). Bittiyse true.
export function kanalHazirla(items, st, until, now = () => performance.now()) {
  while (st.i < items.length) {
    kanalBilgi(items[st.i++]);
    if ((st.i & 15) === 0 && now() > until) return st.i >= items.length;
  }
  return true;
}

// Aynı kanal listesinde aynı ad bir kez aranır: "Bugün" ve spor sayfaları her çizimde her program için aynı kanalları baştan arıyordu.
const ARAMA = new WeakMap(); // liste → { n, map }
export function channelsByName(items, names, max = 14) {
  if (!Array.isArray(items) || !items.length) return araKanal(items, names, max);
  let m = ARAMA.get(items);
  if (!m || m.n !== items.length || m.map.size > 2000) ARAMA.set(items, (m = { n: items.length, map: new Map() }));
  const key = max + '\n' + (names || []).join('\n');
  let r = m.map.get(key);
  if (!r) m.map.set(key, (r = araKanal(items, names, max)));
  return r.slice();
}
function araKanal(items, names, max) {
  const wants = (names || []).map((n) => { const t = tok(n); return { t, k: t.join('') }; }).filter((w) => w.k.length >= 2);
  if (!wants.length) return [];
  const wantTokens = new Set(wants.flatMap((w) => w.t).filter((x) => x.length >= 3 && !/^\d+$/.test(x)));
  const hits = [];
  for (const it of items || []) {
    const b = kanalBilgi(it);
    if (!b.yerli) continue; // FR/DE/AZ… ön ekli yabancı yayınlar Türkiye maçına eşlenmez
    const t = (b.maske && unmaskTokens(it.name, wantTokens)) || b.t;
    if (!t.length) continue;
    const k = t === b.t ? b.k : t.join('');
    let kind = 0;
    for (const w of wants) {
      if (k === w.k) { kind = 2; break; }
      // Pencere eşleşmesi bitişik sözcüklerin birleşimidir: biri ötekinin içinde geçmiyorsa sözcük sözcük bakmaya gerek yok
      if ((k.includes(w.k) && !GENERIC.has(w.k) && windowEq(t, w.k)) || (w.k.length >= 4 && k.length >= 4 && w.k.includes(k) && markali(t) && windowEq(w.t, k))) kind = 1;
    }
    if (kind) hits.push({ it, exact: kind === 2 });
  }
  if (hits.length <= max) return hits.map((h) => h.it);
  const keep = new Set([...hits.filter((h) => h.exact), ...hits.filter((h) => !h.exact)].slice(0, max));
  return hits.filter((h) => keep.has(h)).map((h) => h.it);
}
