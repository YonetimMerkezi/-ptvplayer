// Puan durumu: ESPN'in herkese açık tablo yanıtı → { groups: [{ name, rows }] }. Saf mantık (ağ dışarıdan verilir); ekran sports-table-ui.js'te.
// Yanıt biçimi her lig için aynı olmayabilir (tek tablo / gruplar); ayrıştırıcı bu yüzden tutucu ve toleranslıdır.
import { ESPN_BASE, LEAGUES, teamLabel, withTimeout, norm } from './sports.js';
import { IKINCI_LIGLER, GRUPLAR, grupAdiOf } from './sports-lig.js';
import { LS_HOSTS, lsTz, lsLogo } from './sports-ls.js';
import { TV_HOSTS } from './sports-tv.js';
import { HAFTA_LIGLERI, tsdbSezon } from './sports-hafta.js';

// Kayıtlı puan durumlarının anahtarı (tablo sayfası yazar, spor ekranı logoları oradan da öğrenir).
// v4: 1. Lig'in TheSportsDB'den gelen 5 satırlık tablosu atılır (v3: 2. Lig'inki; v2: yanlış bölünmüş 2. Lig tabloları)
export const TABLE_CACHE_KEY = 'sports-table:v4';

// Tablosu olan ligler (kupa/milli maç yarışmalarında lig tablosu yok)
export const TABLE_IDS = ['tur.1', 'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'uefa.champions', 'uefa.europa', 'uefa.europa.conf'];
export const TABLE_LEAGUES = TABLE_IDS.map((id) => LEAGUES.find((l) => l.id === id)).filter(Boolean);
// ESPN'de tablosu olmayan Türkiye alt ligleri TheSportsDB'den gelir (lookuptable). Android puan durumu sayfası: Süper Lig, 1. Lig, 2. Lig, ardından diğerleri.
export const TSDB_TABLE_IDS = IKINCI_LIGLER.map((l) => l.id);
export const TABLE_LEAGUES_ALL = [TABLE_LEAGUES[0], ...IKINCI_LIGLER.map((l) => ({ id: l.id, name: l.name })), ...TABLE_LEAGUES.slice(1)];
export const tsdbTableUrls = (ligId, sezon, hosts = TV_HOSTS) => (Array.isArray(hosts) ? hosts : [hosts]).map((h) => `${h}/lookuptable.php?l=${HAFTA_LIGLERI[ligId]}&s=${encodeURIComponent(sezon)}`);

// Tablo adresi site/v2 altında değil, apis/v2 altındadır; site/v2 varyantı yedek olarak denenir.
export function standingsUrls(slug, base = ESPN_BASE) {
  const main = base.includes('/apis/site/v2/') ? base.replace('/apis/site/v2/', '/apis/v2/') : base;
  const urls = [`${main}${slug}/standings`];
  if (main !== base) urls.push(`${base}${slug}/standings`);
  return urls;
}

const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const STAT_KEYS = {
  rank: ['rank'],
  p: ['gamesplayed', 'gp', 'played'],
  w: ['wins', 'w'],
  d: ['ties', 'draws', 'd', 't'],
  l: ['losses', 'l'],
  gd: ['pointdifferential', 'goaldifferential', 'gd'],
  pts: ['points', 'pts'],
};

function statMap(stats) {
  const m = new Map();
  for (const s of Array.isArray(stats) ? stats : []) {
    if (!s) continue;
    const v = num(s.value != null ? s.value : s.displayValue);
    if (v == null) continue;
    for (const k of [s.name, s.type, s.abbreviation, s.shortDisplayName]) {
      const key = String(k || '').toLowerCase();
      if (key && !m.has(key)) m.set(key, v);
    }
  }
  return m;
}

const pick = (m, names) => {
  for (const n of names) if (m.has(n)) return m.get(n);
  return null;
};

function parseEntry(e) {
  const team = (e && e.team) || {};
  const raw = team.displayName || team.shortDisplayName || team.name || team.location || '';
  if (!raw) return null;
  const st = statMap(e.stats);
  const logos = Array.isArray(team.logos) ? team.logos : [];
  const logo = (logos[0] && logos[0].href) || team.logo || '';
  const row = {
    name: String(raw),
    label: teamLabel(raw),
    logo: typeof logo === 'string' && /^https?:\/\//i.test(logo) ? logo : '',
    rank: pick(st, STAT_KEYS.rank),
    p: pick(st, STAT_KEYS.p),
    w: pick(st, STAT_KEYS.w),
    d: pick(st, STAT_KEYS.d),
    l: pick(st, STAT_KEYS.l),
    gd: pick(st, STAT_KEYS.gd),
    pts: pick(st, STAT_KEYS.pts),
  };
  if (row.pts == null && row.w != null && row.d != null) row.pts = row.w * 3 + row.d;
  if (row.pts == null && row.rank == null) return null; // sayısal hiçbir şey yok: tablo satırı değil
  return row;
}

function collect(node, name, out, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 4) return;
  const entries = node.standings && Array.isArray(node.standings.entries) ? node.standings.entries : Array.isArray(node.entries) ? node.entries : null;
  const gname = typeof node.name === 'string' ? node.name : name;
  if (entries) out.push({ name: gname || '', entries });
  for (const c of Array.isArray(node.children) ? node.children : []) collect(c, gname, out, depth + 1);
}

// Dönüş: [{ name, rows }] (boş gruplar atılır; sıra: ESPN sırası, yoksa puana göre)
export function parseStandings(json) {
  const found = [];
  collect(json, '', found);
  const groups = [];
  for (const g of found) {
    const rows = g.entries.map(parseEntry).filter(Boolean);
    if (!rows.length) continue;
    const ranked = rows.every((r) => r.rank != null);
    rows.sort(ranked ? (a, b) => a.rank - b.rank : (a, b) => (b.pts || 0) - (a.pts || 0) || (b.gd || 0) - (a.gd || 0));
    rows.forEach((r, i) => {
      if (r.rank == null) r.rank = i + 1;
    });
    groups.push({ name: found.length > 1 ? g.name : '', rows });
  }
  return groups;
}

// Tek bir ligin tablosu; adresler sırayla denenir. Hiçbirinde tablo yoksa hata atar (ilk nedeni ayrıntıya yazar).
export async function loadStandings({ net, slug, base = ESPN_BASE, timeoutMs = 12000, grupOf = null, now = Date.now() }) {
  if (TSDB_TABLE_IDS.includes(slug)) return loadAltLigStandings({ net, slug, now, timeoutMs, grupOf });
  let first = '';
  for (const url of standingsUrls(slug, base)) {
    try {
      const groups = parseStandings(await withTimeout(net.json(url, { fast: true, proje: 'espn-tablo' }), timeoutMs));
      if (groups.length) return groups;
      first = first || 'tablo verisi boş';
    } catch (e) {
      first = first || (e && e.message) || 'hata';
    }
  }
  const err = new Error('Puan durumu alınamadı');
  err.detail = `${slug}: ${first}`;
  throw err;
}

// TheSportsDB tablo satırı → ESPN'inkiyle aynı biçim; bozuk satır atılır
function parseTsdbRow(r) {
  const name = String((r && r.strTeam) || '').trim();
  if (!name) return null;
  const badge = typeof r.strBadge === 'string' && /^https?:\/\//i.test(r.strBadge) ? `${r.strBadge}/tiny` : '';
  const row = { name, grp: String(r.strGroup || '').trim(), label: teamLabel(name), logo: badge, rank: num(r.intRank), p: num(r.intPlayed), w: num(r.intWin), d: num(r.intDraw), l: num(r.intLoss), gd: num(r.intGoalDifference), pts: num(r.intPoints) };
  if (row.pts == null && row.w != null && row.d != null) row.pts = row.w * 3 + row.d;
  return row.pts == null && row.rank == null ? null : row;
}
const sirala = (rows) => {
  const r = rows.slice().sort((a, b) => (b.pts || 0) - (a.pts || 0) || (b.gd || 0) - (a.gd || 0) || (a.rank || 99) - (b.rank || 99));
  r.forEach((x, i) => {
    x.rank = i + 1;
  });
  return r;
};
// TheSportsDB tablosu → [{ name, rows }]. Gruplu ligde (2. Lig) tek yanıtta iki grup birlikte gelebilir: önce takımın bilinen grubuna (grupOf), o yoksa sıra numarasının baştan başlamasına göre bölünür.
export function parseTsdbTable(json, { ligId = '', grupOf = null } = {}) {
  const rows = (Array.isArray(json && json.table) ? json.table : []).map(parseTsdbRow).filter(Boolean);
  if (!rows.length) return [];
  const gl = GRUPLAR[ligId];
  if (!gl) return [{ name: '', rows: sirala(rows) }];
  // KÖK NEDEN DÜZELTMESİ: TheSportsDB her satırda grubu verir (strGroup: "Lig B: White Group" / "Red Group") ama satırları gruba göre değil sıraya göre iç içe
  // dizer (1.Beyaz, 1.Kırmızı, 2.Beyaz, 2.Kırmızı…). Aşağıdaki “sıra numarası baştan başlıyorsa yeni grup” kuralı bu yüzden her satırda yeni grup açıyordu.
  // Grup önce bu alandan okunur; alanı olmayan satır bilinen takım haritasına (grupOf) bakar, o da yoksa “Diğer” olur.
  const grupIdOf = (r) => {
    const t = norm(r.grp || '');
    const g = t ? gl.find((x) => x.re.test(t)) : null;
    return g ? g.id : '';
  };
  if (rows.some((r) => grupIdOf(r))) {
    const by = new Map(gl.map((g) => [g.id, []]));
    const diger = [];
    for (const r of rows) {
      const id = grupIdOf(r) || (grupOf ? grupOf(r.name) : '');
      (by.has(id) ? by.get(id) : diger).push(r);
    }
    const out = gl.filter((g) => by.get(g.id).length).map((g) => ({ name: g.name, rows: sirala(by.get(g.id)) }));
    if (diger.length) out.push({ name: 'Diğer', rows: sirala(diger) });
    return out;
  }
  if (grupOf) {
    const by = new Map(gl.map((g) => [g.id, []]));
    const rest = [];
    for (const r of rows) (by.get(grupOf(r.name)) || rest).push(r);
    const dolu = gl.filter((g) => by.get(g.id).length >= 4);
    if (dolu.length >= 2 || (dolu.length === 1 && rest.length === 0 && rows.length > 0 && by.get(dolu[0].id).length === rows.length)) {
      const out = dolu.map((g) => ({ name: g.name, rows: sirala(by.get(g.id)) }));
      if (rest.length) out.push({ name: 'Diğer', rows: sirala(rest) });
      return out.length === 1 ? [{ name: out[0].name, rows: out[0].rows }] : out;
    }
  }
  // grup bilgisi yok: sıra numarası baştan başlıyorsa yeni grup
  const parts = [];
  let cur = [];
  let prev = 0;
  for (const r of rows) {
    if (cur.length && r.rank != null && r.rank <= prev) {
      parts.push(cur);
      cur = [];
    }
    cur.push(r);
    prev = r.rank == null ? prev : r.rank;
  }
  parts.push(cur);
  // KÖK NEDEN DÜZELTMESİ: TheSportsDB sıra numaraları puanla tutarsız olabiliyor (aynı gruptaki iki takım da “1.” görünebiliyor); bu yüzden
  // sıra numarası baştan başlayınca bölmek 2 grubu 3+ parçaya (“1. Grup, 2. Grup, 3. Grup”) bölüyordu. Parça sayısı grup sayısını aşıyorsa
  // her parçanın grubu içindeki bilinen takımların çoğunluğundan bulunur, aynı gruba düşen parçalar birleştirilip puana göre yeniden sıralanır.
  if (gl && grupOf && parts.length > gl.length) {
    const by = new Map(gl.map((g) => [g.id, []]));
    const diger = [];
    for (const part of parts) {
      const oy = new Map();
      for (const r of part) {
        const g = grupOf(r.name);
        if (by.has(g)) oy.set(g, (oy.get(g) || 0) + 1);
      }
      let en = '';
      let n = 0;
      for (const [g, c] of oy) if (c > n) { en = g; n = c; }
      (en ? by.get(en) : diger).push(...part);
    }
    const out = gl.filter((g) => by.get(g.id).length).map((g) => ({ name: g.name, rows: sirala(by.get(g.id)) }));
    if (out.length) {
      if (diger.length) out.push({ name: 'Diğer', rows: sirala(diger) });
      return out;
    }
  }
  return parts.map((p, i) => ({ name: parts.length > 1 ? `${i + 1}. Grup` : '', rows: sirala(p) }));
}
// Grup adı bilinmeden sıra numarasıyla bölünmüş (güvenilmez) tablo mu? Kalıcı önbelleğe yazılmaz, kısa sürede yeniden çekilir.
export const NUMARALI_GRUP = /^\d+\. Grup$/;
export const yedekBolunmus = (ligId, groups) => !!GRUPLAR[ligId] && (groups || []).some((g) => NUMARALI_GRUP.test(String((g && g.name) || '')));

export async function loadTsdbStandings({ net, slug, now = Date.now(), timeoutMs = 12000, grupOf = null, hosts = TV_HOSTS }) {
  let first = '';
  for (const url of tsdbTableUrls(slug, tsdbSezon(now), hosts)) {
    try {
      const groups = parseTsdbTable(await withTimeout(net.json(url, { fast: true }), timeoutMs), { ligId: slug, grupOf });
      if (groups.length) return groups;
      first = first || 'tablo verisi boş';
    } catch (e) {
      first = first || (e && e.message) || 'hata';
    }
  }
  const err = new Error('Puan durumu alınamadı');
  err.detail = `${slug}: ${first}`;
  throw err;
}

// ---- LiveScore puan durumu (alt ligler için birinci kaynak) ----
// TheSportsDB ücretsiz anahtarı tabloyu 5 satırla kısıyor (2. Lig'de 36 takım yerine 5 satır geliyordu); LiveScore'un aşama adresi grubun tüm takımlarını verir.
// Adres: /v1/api/app/stage/soccer/{ülke}/{aşama}/{saat dilimi}?locale=en. Gruplu ligde her grubun ayrı aşaması vardır.
// dogrulandi: adres gerçek yanıtla denendi. Doğrulanmamış adres çalışmazsa o grup TheSportsDB'den tamamlanır, hata atılmaz.
// Başka bir ligi eklemek için buraya satır eklemek yeter. 1. Lig de TheSportsDB'den yalnız 5 takımla geliyordu; aşama adresi 20 takımı verir.
export const LS_TABLO = {
  'tff.1': [{ grup: '', yol: 'turkey/1st-lig', dogrulandi: true }],
  'tff.2': [
    { grup: 'beyaz', yol: 'turkey/2nd-lig-white-group', dogrulandi: true },
    { grup: 'kirmizi', yol: 'turkey/2nd-lig-red-group', dogrulandi: true },
  ],
};
// Doğrulanan adres cdn sunucusunda denendi: o önce, genel sunucu yedek
export const LS_TABLO_HOSTS = [LS_HOSTS[1], LS_HOSTS[0]];
export const lsTabloUrls = (yol, dayMs = Date.now(), hosts = LS_TABLO_HOSTS) => (Array.isArray(hosts) ? hosts : [hosts]).map((h) => `${h}/v1/api/app/stage/soccer/${yol}/${lsTz(dayMs)}?locale=en`);

// Yanıtın içinden genel tabloyu (LTT 1) bulur; sarmalayıcı anahtar adlarına bağımlı olmamak için ağaç gezilir (LTT 2 = ev sahibi, 3 = deplasman, 4 = form: alınmaz)
function lsGenelTablo(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 7) return null;
  if (Array.isArray(node.team) && Number(node.LTT) === 1) return node.team;
  for (const k of Object.keys(node)) {
    const r = lsGenelTablo(node[k], depth + 1);
    if (r) return r;
  }
  return null;
}
// LiveScore satırı → ESPN'inkiyle aynı biçim. Alanlar: rnk sıra, pld oynanan, win/drw/lst G/B/M, gd averaj, pts puan (puan silme cezası dahil, eksi olabilir).
function parseLsRow(r) {
  const name = String((r && r.Tnm) || '').trim();
  if (!name) return null;
  const row = { name, label: teamLabel(name), logo: lsLogo(r.Img), rank: num(r.rnk), p: num(r.pld), w: num(r.win), d: num(r.drw), l: num(r.lst), gd: num(r.gd), pts: num(r.pts != null ? r.pts : r.ptsn) };
  if (row.pts == null && row.w != null && row.d != null) row.pts = row.w * 3 + row.d;
  return row.pts == null && row.rank == null ? null : row;
}
// Dönüş: satırlar (LiveScore'un sırasıyla: eşit puanda ikili averaj gibi kurallar onundur, yeniden sıralanmaz); tablo yoksa []
export function parseLsTable(json) {
  const rows = (lsGenelTablo(json) || []).map(parseLsRow).filter(Boolean);
  if (!rows.length) return [];
  if (rows.every((r) => r.rank != null)) rows.sort((a, b) => a.rank - b.rank);
  else {
    rows.sort((a, b) => (b.pts || 0) - (a.pts || 0) || (b.gd || 0) - (a.gd || 0));
    rows.forEach((r, i) => {
      if (r.rank == null) r.rank = i + 1;
    });
  }
  return rows;
}

// Bir ligin LiveScore tabloları: gruplar paralel çekilir, hiçbiri hata atmaz. Dönüş: { groups (gelenler), eksik (gelmeyen grup tanımları), detail }
export async function loadLsStandings({ net, slug, now = Date.now(), timeoutMs = 10000, hosts = LS_TABLO_HOSTS }) {
  const defs = LS_TABLO[slug] || [];
  const sonuc = await Promise.all(
    defs.map(async (def) => {
      let neden = '';
      for (const url of lsTabloUrls(def.yol, now, hosts)) {
        try {
          const rows = parseLsTable(await withTimeout(net.json(url, { fast: true }), timeoutMs));
          if (rows.length >= 2) return { def, rows };
          neden = neden || 'tablo verisi boş';
        } catch (e) {
          neden = neden || (e && e.message) || 'hata';
        }
      }
      return { def, neden: `${def.grup}: ${neden}` };
    }),
  );
  return {
    groups: sonuc.filter((x) => x.rows).map((x) => ({ name: grupAdiOf(slug, x.def.grup) || '', rows: x.rows })),
    eksik: sonuc.filter((x) => !x.rows).map((x) => x.def),
    detail: sonuc.filter((x) => x.neden).map((x) => x.neden).join('; '),
  };
}

// Alt lig tablosu: önce LiveScore; gelmeyen (ya da LiveScore'u tanımlı olmayan) kısım TheSportsDB'den tamamlanır.
// Hem LiveScore hem TheSportsDB başarısızsa nedenleri birlikte yazılır; LiveScore'dan en az bir grup geldiyse o gösterilir.
export async function loadAltLigStandings({ net, slug, now = Date.now(), timeoutMs = 12000, grupOf = null, hosts = TV_HOSTS, lsHosts = LS_TABLO_HOSTS }) {
  if (!LS_TABLO[slug]) return loadTsdbStandings({ net, slug, now, timeoutMs, grupOf, hosts });
  const ls = await loadLsStandings({ net, slug, now, timeoutMs: Math.min(timeoutMs, 10000), hosts: lsHosts });
  if (ls.groups.length && !ls.eksik.length) return ls.groups;
  try {
    const yedek = await loadTsdbStandings({ net, slug, now, timeoutMs, grupOf, hosts });
    if (!ls.groups.length) return yedek;
    // gruplar katalog sırasında: LiveScore'dan gelen, yoksa TheSportsDB'deki aynı adlı grup
    const out = [];
    for (const g of GRUPLAR[slug] || []) {
      const bulunan = ls.groups.find((x) => x.name === g.name) || yedek.find((x) => x.name === g.name);
      if (bulunan) out.push(bulunan);
    }
    return out.length ? out : ls.groups;
  } catch (e) {
    if (ls.groups.length) return ls.groups;
    const err = new Error('Puan durumu alınamadı');
    err.detail = `${slug}: LiveScore: ${ls.detail || 'hata'}; TheSportsDB: ${(e && (e.detail || e.message)) || 'hata'}`;
    throw err;
  }
}
