// Ana sayfadaki Futbol satırı ve maç vitrini için maçlar: Spor sayfasının kayıtlı verisi (ESPN, LiveScore/Mackolik, yayın akışı) okunur;
// ESPN verisi eskiyse bugünün ve yarının maçları arka planda yeniden alınır (ayrı önbellek: Spor sayfasının geniş gün aralığına dokunulmaz).
// Kapsam Spor sayfasıyla aynıdır (önemli ligler + takip edilen takımlar). Yayın kanalı: yayın akışının kanalı kullanıcının listesinde varsa o kanal.
import { loadMatches, isYouthMatch, matchRank } from './sports.js';
import { mergeSources, collapseDuplicates } from './sports-ls.js';
import { mergeSe, seInfoFor, SCHED_CACHE_KEY } from './sports-se.js';
import { isImportant } from './sports-kapsam.js';
import { hasFavMatch } from './sports-fav.js';
import { channelsByName } from './sports-tv.js';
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

// → { list: sıralı maçlar, hero: vitrindeki maç, lgLogo(m), channelOf(m), at }
export async function homeMatches({ store, favs = [], liveItems = () => [], now = Date.now(), tvKey = SCHED_CACHE_KEY }) {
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
    let hit = null;
    const names = m.channels && m.channels.length ? m.channels : seInfoFor(m, rows).channels;
    if (names.length && items.length) {
      const it = channelsByName(items, names, 1)[0];
      if (it) hit = { name: it.name, id: it.id };
    }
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
