// Mackolik canlı skor listesi (yedek kaynak): LiveScore'a ulaşılamadığında Türkiye ligleri (Süper Lig, 1/2/3. Lig, kupalar) buradan gelir.
// Adres: vd.mackolik.com/livedata?date=GG/AA/YYYY. Yanıt: { m: [ satır, … ] }. Satır: 0 kimlik, 2 ev, 4 deplasman, 5 durum kodu, 6 durum yazısı,
// 7 DEVRE ARASI skoru ("0-1" yazısı; maç skoru DEĞİL), 12/13 ev/deplasman güncel gol sayısı (sayı), 29/30 aynı skor (yazı), 31/32 devre arası golleri,
// 16 saat, 35 tarih, 1/3 ev/deplasman takım numarası (logo adresi bundan kurulur), 36 yarışma [ülkeNo, ülke, ligNo, lig, aşamaNo, sezon, …].
// Saatler Türkiye saatidir. Maç olayı/kadro bu listede yoktur: yalnız skor ve durum.
import { firstGood } from './mirrors.js';
import { dataUrls, stamp } from './data-urls.js';
import { teamLabel, norm, withTimeout } from './sports.js';
import { isYouthText } from './util.js';
import { isWomenTeam } from './sports-ls.js';

export const MK_BASE = 'https://vd.mackolik.com/livedata';
// Takım logosu (70 px): Türkiye'nin bütün profesyonel takımlarında var; ESPN, API-Football ve kulüp sözlüğünün daha büyük arması varsa o kullanılır
export const mkLogo = (no) => (/^\d+$/.test(String(no)) && Number(no) > 0 ? `https://im.mackolik.com/img/logo/buyuk/${no}.gif` : '');
const TR_OFFSET_MS = 3 * 3600e3; // Mackolik saatleri UTC+3

const pad = (n) => String(n).padStart(2, '0');
export function mkUrl(dayMs, base = MK_BASE) {
  const d = new Date(dayMs);
  return `${base}?date=${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// "18/11/2026" + "13:00" (Türkiye saati) → ms. Geçersizse null.
export function parseMkTime(date, time) {
  const a = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(date || '').trim());
  const b = /^(\d{1,2}):(\d{2})$/.exec(String(time || '').trim());
  if (!a || !b) return null;
  const t = Date.UTC(Number(a[3]), Number(a[2]) - 1, Number(a[1]), Number(b[1]), Number(b[2])) - TR_OFFSET_MS;
  return Number.isFinite(t) ? t : null;
}

const goals = (v) => (v == null || !/^\d{1,3}$/.test(String(v).trim()) ? null : Number(v));
const scoreOf = (h, a) => {
  const x = goals(h);
  const y = goals(a);
  return x == null || y == null ? null : [x, y];
};

// Durum: kod (0 başlamadı, 4 maç sonu, 8 penaltılar, 9 ertelendi; 1-3 canlı) ve yazı ("MS", "İY", "67", "Ert."). Önce yazıya bakılır; bilinmeyen kod saate ve skora göre yorumlanır.
export function mkStatus(code, raw, { t = 0, now = Date.now(), scored = false } = {}) {
  const x = String(raw == null ? '' : raw).trim();
  const n = norm(x);
  const minute = x.replace(/['’′´]/g, '').trim();
  if (/^ert/.test(n)) return { state: 'pre', text: 'Ertelendi', off: true };
  if (n === 'ms') return { state: 'post', text: 'MS' };
  if (n === 'pen') return { state: 'post', text: 'MS · Pen.' };
  if (n === 'iy') return { state: 'in', text: 'Devre arası' };
  if (/^\d{1,3}(\s*\+\s*\d{1,2})?$/.test(minute)) return { state: 'in', text: `${minute.replace(/\s+/g, '')}'` };
  if (code === 4 || code === 8) return { state: 'post', text: 'MS' };
  if (code === 1 || code === 2 || code === 3) return { state: 'in', text: x || 'Canlı' };
  if (code === 0 || !x) return { state: scored && now - t > 150 * 60000 ? 'post' : 'pre', text: scored && now - t > 150 * 60000 ? 'MS' : '' };
  if (scored && now - t > 150 * 60000) return { state: 'post', text: x };
  return { state: now < t ? 'pre' : 'in', text: x };
}

// Kapsam: Türkiye'nin erkek profesyonel futbolu (Süper Lig, 1/2/3. Lig, kupalar). Basketbol, kadın, genç ve amatör ligler listeye girmez.
// Türkiye Kupası'nın adı burada yalnız "Kupa" ve turudur ("Kupa 5.Tur").
const TR_LEAGUE = /^(tff )?(super lig|[123] lig|turkiye kupasi|ziraat|super kupa|kupa)( |$)/;
// LiveScore alınamadığında (genis) ayrıca: ESPN'in vermediği, uygulamanın kapsamındaki yabancı lig ve kupalar. [Mackolik adı, gösterilen ad]
const DIS_LIG = {
  ingiltere: [[/^(fa cup|federasyon kupasi)( |$)/, 'FA Cup'], [/^lig kupasi( |$)/, 'Lig Kupası']],
  ispanya: [[/^kral kupasi( |$)/, 'Kral Kupası']],
  italya: [[/^kupa( (son|ceyrek|yari|final|\d)|$)/, 'İtalya Kupası']],
  almanya: [[/^dfb kupasi( |$)/, 'DFB Kupası']],
  hollanda: [[/^eredivisie( |$)/, 'Eredivisie']],
  portekiz: [[/^premier lig$/, 'Primeira Liga']],
  belcika: [[/^pro lig( |$)/, 'Pro League']],
  iskocya: [[/^premiership( |$)/, 'Premiership']],
};
const FUTBOL = 1; // yarışma bilgisinin 12. alanı: 1 futbol, 2 basketbol
// "Kral Kupası Son 32 Turu" → "Son 32 Turu"; "Kupa 5.Tur" → "5. Tur"
const turOf = (s) => ((/\b(?:Kupası|Kupa|Cup)\s+(.+)$/.exec(s) || [])[1] || '').replace(/^(\d+)\.\s*/, '$1. ').trim();
const women = (s) => /(^| )(kadin|kadinlar|bayan|bayanlar|women|womens)( |$)/.test(s);
const orderOf = (n) => (/super lig/.test(n) ? 0 : /kupa/.test(n) ? 1 : /(^| )1 lig/.test(n) ? 2 : 3);
const prettyLeague = (s) => String(s || '').replace(/^(\d)\.\s*Lig\s*/i, '$1. Lig: ').replace(/:\s*$/, '').trim();

export function parseMackolik(json, { now = Date.now(), genis = false } = {}) {
  const out = [];
  const rows = json && Array.isArray(json.m) ? json.m : [];
  const seen = new Set();
  for (const r of rows) {
    try {
      if (!Array.isArray(r) || r.length < 37 || !Array.isArray(r[36])) continue;
      const country = String(r[36][1] || '').trim();
      const league = String(r[36][3] || '').trim();
      const ln = norm(league);
      if (r[36][11] !== undefined && Number(r[36][11]) !== FUTBOL) continue;
      const ulke = norm(country);
      const tr = ulke === 'turkiye';
      const dis = !tr && genis ? (DIS_LIG[ulke] || []).find(([re]) => re.test(ln)) : null;
      if (!(tr ? TR_LEAGUE.test(ln) : dis) || women(ln)) continue;
      const kupa = tr && /^kupa( |$)/.test(ln);
      const ad = kupa ? 'Türkiye Kupası' : dis ? dis[1] : prettyLeague(league);
      const home = String(r[2] || '').trim();
      const away = String(r[4] || '').trim();
      if (!home || !away || /\(k\)\s*$/i.test(home) || /\(k\)\s*$/i.test(away) || isWomenTeam(home) || isWomenTeam(away) || isYouthText(home) || isYouthText(away) || isYouthText(league)) continue;
      const t = parseMkTime(r[35], r[16]);
      if (t == null) continue;
      const id = `mk:${r[0]}`;
      if (seen.has(id)) continue;
      seen.add(id);
      // Güncel skor 12/13 (sayı), yoksa 29/30 (yazı). 7. alan devre arası skorudur; maç skoru diye okunmaz.
      const sc = scoreOf(r[12], r[13]) || scoreOf(r[29], r[30]);
      const status = mkStatus(Number(r[5]), r[6], { t, now, scored: !!sc && sc[0] + sc[1] > 0 });
      const played = status.state !== 'pre' && !status.off && !!sc;
      const side = (name, no, v) => ({ name, label: teamLabel(name), abbr: '', logo: '', logoAlt: mkLogo(no), score: played ? v : null, pen: null });
      out.push({
        id,
        lg: `mk:${kupa || dis ? norm(`${tr ? '' : country} ${ad}`).replace(/ /g, '-') : ln.replace(/ /g, '-')}`, // kupanın turları tek bölümde toplanır
        lgName: `${country} · ${ad}`,
        grp: tr ? 'tr' : 'eu',
        ord: tr ? orderOf(norm(ad)) : 5,
        src: 'mk',
        t,
        state: status.state,
        text: status.text,
        off: !!status.off,
        home: side(home, r[1], sc ? sc[0] : null),
        away: side(away, r[3], sc ? sc[1] : null),
        venue: '',
        intl: [],
        round: kupa || dis ? turOf(league) : '',
      });
    } catch {
      /* bozuk satır atlanır */
    }
  }
  return out;
}

// Bir günün listesini indirir. Döner: { matches, url }; olmazsa hata atar (hata.detail: neden).
export async function loadMackolikDay({ net, dayMs, now = Date.now(), base = MK_BASE, timeoutMs = 15000, genis = false } = {}) {
  const url = mkUrl(dayMs, base);
  try {
    const json = await withTimeout(net.json(url, { fast: true }), timeoutMs);
    if (!json || typeof json !== 'object') throw new Error('Boş yanıt');
    if (!Array.isArray(json.m)) throw new Error('Beklenmeyen yanıt biçimi');
    return { matches: parseMackolik(json, { now, genis }), url };
  } catch (e) {
    const err = new Error('Mackolik verisi alınamadı.');
    err.detail = String((e && e.message) || e || 'hata').slice(0, 100);
    throw err;
  }
}

// ---- Sunucudaki maç takvimi yedeği (veri-data/fikstur.json; scripts/veri-derle.mjs API-Football'dan üretir, anahtar yalnız sunucuda) ----
// LiveScore alınamazsa Mackolik'in yanında son yedek: Mackolik yalnız Türkiye liglerini verir, bu dosya büyük Avrupa ligleri, UEFA ve milli maçları da
// tamamlar. Dosya yoksa (sunucuda anahtar tanımlı değil) ya da eskiyse (2 günden) kullanılmaz.
// Satır: [kimlik, zaman (ms), durum, lig no, lig, ülke, tur, ev, deplasman, ev gol, deplasman gol, ev logo, deplasman logo]
export const FIKSTUR_URLS = dataUrls('veri-data', 'fikstur.json');
export const AF_COUNTRY = { Turkey: 'Türkiye', England: 'İngiltere', Spain: 'İspanya', Italy: 'İtalya', Germany: 'Almanya', France: 'Fransa', Netherlands: 'Hollanda', Portugal: 'Portekiz', World: 'Dünya', Europe: 'Avrupa' };
const AF_LIVE = new Set(['1H', 'HT', '2H', 'ET', 'BT', 'P', 'SUSP', 'INT', 'LIVE']);
const AF_DONE = new Set(['FT', 'AET', 'PEN']);
const AF_OFF = { PST: 'Ert.', CANC: 'İptal', ABD: 'Yarıda', AWD: 'Hükmen', WO: 'Hükmen' };
export function parseFikstur(json, dayMs, { now = Date.now() } = {}) {
  const out = [];
  if (!json || json.v !== 1 || !json.days || now - Number(json.at || 0) > 2 * 864e5) return out;
  const from = dayMs;
  const to = dayMs + 864e5;
  const seen = new Set();
  for (const list of Object.values(json.days)) {
    for (const r of Array.isArray(list) ? list : []) {
      try {
        const [id, t, st, lgNo, lig, ulke, tur, ev, dep, eg, dg, el, dl] = r;
        if (!id || !(t >= from && t < to) || !AF_COUNTRY[ulke] || seen.has(id)) continue;
        if (!ev || !dep || isWomenTeam(ev) || isWomenTeam(dep) || isYouthText(ev) || isYouthText(dep) || isYouthText(lig) || women(norm(lig))) continue;
        seen.add(id);
        const off = AF_OFF[st] || '';
        const state = off ? 'pre' : AF_DONE.has(st) ? 'post' : AF_LIVE.has(st) ? 'in' : 'pre';
        const played = state !== 'pre' && Number.isFinite(eg) && Number.isFinite(dg);
        const side = (name, v, logo) => ({ name, label: teamLabel(name), abbr: '', logo: /^https:\/\//.test(logo || '') ? logo : '', score: played ? v : null, pen: null });
        const grp = ulke === 'Turkey' ? 'tr' : ulke === 'World' ? 'int' : 'eu';
        out.push({
          id: `af:${id}`,
          lg: `af:${lgNo}`,
          lgName: `${AF_COUNTRY[ulke]} · ${lig}`,
          grp,
          ord: grp === 'tr' ? orderOf(norm(lig)) : 5,
          src: 'af',
          t,
          state,
          text: off || (st === 'HT' ? 'İY' : state === 'post' ? 'MS' : ''),
          off: !!off,
          home: side(ev, eg, el),
          away: side(dep, dg, dl),
          venue: '',
          intl: [],
          round: String(tur || ''),
        });
      } catch {
        /* bozuk satır atlanır */
      }
    }
  }
  return out;
}
// Dosya oturumda en çok 10 dakikada bir indirilir (bütün günler tek dosyada). Döner: { matches, url }; yoksa hata atar.
let afMemo = null;
export async function loadFiksturDay({ net, dayMs, now = Date.now(), urls = FIKSTUR_URLS, timeoutMs = 15000 } = {}) {
  if (!afMemo || now - afMemo.at > 10 * 60e3) {
    let json = null;
    try {
      json = (await firstGood(urls, (url) => net.json(stamp(url, Math.floor(now / 600e3)), { fast: true }), { check: (j) => (j && j.v === 1 ? '' : 'dosya yok'), timeoutMs })).value;
    } catch (e) {
      const err = new Error('Sunucu fikstürü alınamadı.');
      err.detail = (e.why && e.why[0]) || String((e && e.message) || e);
      throw err;
    }
    afMemo = { at: now, json };
  }
  return { matches: parseFikstur(afMemo.json, dayMs, { now }), url: urls[0] };
}
