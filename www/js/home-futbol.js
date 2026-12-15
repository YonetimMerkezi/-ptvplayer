// Ana sayfadaki Futbol satırı ve maç vitrini için maçlar: Spor sayfasının kayıtlı verisi (ESPN, LiveScore/Mackolik, yayın akışı) okunur;
// ESPN verisi eskiyse bugünün ve yarının maçları arka planda yeniden alınır (ayrı önbellek: Spor sayfasının geniş gün aralığına dokunulmaz).
// Kapsam Spor sayfasıyla aynıdır (önemli ligler + takip edilen takımlar). Yayın kanalı: yayın akışının kanalı kullanıcının listesinde varsa o kanal.
import { loadMatches, isYouthMatch, matchRank, findPrograms } from './sports.js';
import { mergeSources, collapseDuplicates } from './sports-ls.js';
import { mergeSe, seInfoFor, SCHED_CACHE_KEY } from './sports-se.js';
import { isImportant } from './sports-kapsam.js';
import { hasFavMatch } from './sports-fav.js';
import { channelsByName, yerliKanal } from './sports-tv.js';
import { homeOrder, heroPick, leagueLogos } from './mac-tema.js';

const ESPN_KEY = 'sports:v1';
const LS_KEY = 'sports-ls:v3';
const MK_KEY = 'sports-mk:v2';
const HOME_KEY = 'home-futbol:v1';
const MAX_AGE = 36 * 3600e3;
const FRESH = 10 * 60e3;

async function days(store, key, now) {
  try {
    const c = await store.cache.get(key);
    return c && Array.isArray(c.days) ? c.days.filter(([, v]) => v && v.at && now - v.at < MAX_AGE).map(([d, v]) => [Number(d), v]) : [];
  } catch {
    return [];
  }
}
async function espnOf(store, key, now) {
  try {
    const c = await store.cache.get(key);
    return c && Array.isArray(c.matches) && c.at && now - c.at < MAX_AGE ? c : null;
  } catch {
    return null;
  }
}

const EPG_BEFORE = 90 * 60000;
const EPG_AFTER = 20 * 60000;
// Maçın oynatılacak kanalı — Spor sayfasıyla aynı kural, tahmin yok:
//  1) rehberde maç saatinde iki takımın adı geçen program, 2) yayın akışının söylediği kanal adına uyan kanallardan rehberde maç saatini
//  kapsayan uzun program olan, 3) yayın akışının adına uyan tek bir kanal varsa o. Birden çok aday ("S Sport Plus" → Plus 1, Plus 2…) ve rehber
//  doğrulaması yoksa kanal seçilmez: kart yayıncının adını gösterir, basınca Spor sayfası açılır (yanlış kanaldaki başka maç açılmaz).
// → { name, id } (oynatılır) | { name, id: '' } (yalnız bilgi) | null
export function matchChannel(m, { items = [], names = [], epgBetween = null }) {
  const byId = new Map(items.map((i) => [i.id, i]));
  let hits = [];
  if (byId.size && epgBetween) {
    try {
      hits = (epgBetween(m.t - EPG_BEFORE, m.t + EPG_AFTER) || []).filter((h) => byId.has(h.id) && yerliKanal(byId.get(h.id)));
    } catch {
      hits = [];
    }
  }
  const found = findPrograms(m, hits)[0];
  if (found) return { name: byId.get(found.id).name, id: found.id };
  if (!names.length) return null;
  const cands = channelsByName(items, names, 6);
  const ids = new Set(cands.map((i) => i.id));
  const onAir = hits.find((h) => ids.has(h.id) && h.p.s >= m.t - 30 * 60e3 && h.p.s <= m.t + 15 * 60e3 && h.p.e > m.t && h.p.e - h.p.s >= 60 * 60e3);
  if (onAir) return { name: byId.get(onAir.id).name, id: onAir.id };
  if (cands.length === 1) return { name: cands[0].name, id: cands[0].id };
  return { name: names[0], id: '' };
}

// → { list: sıralı maçlar, hero: vitrindeki maç, lgLogo(m), channelOf(m), at }
export async function homeMatches({ store, favs = [], liveItems = () => [], epgBetween = null, now = Date.now(), tvKey = SCHED_CACHE_KEY }) {
  const a = await espnOf(store, ESPN_KEY, now);
  const b = await espnOf(store, HOME_KEY, now);
  const fresh = [a, b].filter(Boolean).sort((x, y) => y.at - x.at)[0];
  const espn = fresh ? fresh.matches : [];
  const ls = new Map(await days(store, LS_KEY, now));
  for (const [d, v] of await days(store, MK_KEY, now)) if (!ls.has(d) || v.at > ls.get(d).at + 30 * 60e3) ls.set(d, v);
  const other = [...ls.values()].flatMap((v) => (Array.isArray(v.matches) ? v.matches : []));
  const tv = (await days(store, tvKey, now)).map(([, v]) => v).filter((v) => v.src === 'se' && Array.isArray(v.rows));
  const rows = tv.flatMap((v) => v.rows);
  const base = other.length ? mergeSources(espn, other).matches : espn;
  const all = collapseDuplicates(rows.length ? mergeSe(base, rows) : base).filter((m) => !isYouthMatch(m) && (isImportant(m) || hasFavMatch(favs, m)));
  const fav = (m) => hasFavMatch(favs, m);
  const list = homeOrder(all, { fav, rank: matchRank, now });
  const items = liveItems() || [];
  const chCache = new Map();
  const channelOf = (m) => {
    if (chCache.has(m.id)) return chCache.get(m.id);
    const names = m.channels && m.channels.length ? m.channels : seInfoFor(m, rows).channels;
    const hit = items.length ? matchChannel(m, { items, names, epgBetween }) : names.length ? { name: names[0], id: '' } : null;
    chCache.set(m.id, hit);
    return hit;
  };
  return { list, hero: heroPick(list, { fav, now }), lgLogo: leagueLogos(all), channelOf, at: fresh ? fresh.at : 0 };
}

// ESPN verisi eskiyse bugünün ve yarının maçları yeniden alınır; yenilendiyse true
export async function refreshHomeMatches({ store, net, now = Date.now() }) {
  const a = await espnOf(store, ESPN_KEY, now);
  const b = await espnOf(store, HOME_KEY, now);
  const at = Math.max((a && a.at) || 0, (b && b.at) || 0);
  if (!net || now - at < FRESH) return false;
  try {
    const r = await loadMatches({ net, now, back: 0, ahead: 1, budgetMs: 25000, timeoutMs: 9000 });
    await store.cache.set(HOME_KEY, { at: now, matches: r.matches || [] });
    return true;
  } catch {
    return false;
  }
}
