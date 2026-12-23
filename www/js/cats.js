// Kategori düzeni: sıralama, gizleme ve özel klasörler. Saf mantık: durum dışarıda (store) saklanır,
// her işlem yeni bir tercih nesnesi döndürür.
//
// prefs = { order: [kimlik], hidden: [kimlik], locked: [kimlik], folders: [{ id, name, items: [öğe kimliği] }] }
// Kimlikler: grup "g:<ad>", klasör "f:<id>".
import { fold, allMatches } from './util.js';
import { compareNames, isSortMode } from './sort.js';

export const emptyPrefs = () => ({ order: [], hidden: [], locked: [], folders: [] });

export const groupKey = (name) => 'g:' + name;
export const folderKey = (id) => 'f:' + id;

const strings = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []);

// Bozuk/eski kayıtları güvenle toparlar.
export function normalizePrefs(p) {
  const folders = [];
  const seen = new Set();
  for (const f of Array.isArray(p && p.folders) ? p.folders : []) {
    if (!f || typeof f.id !== 'string' || typeof f.name !== 'string' || seen.has(f.id)) continue;
    seen.add(f.id);
    folders.push({ id: f.id, name: f.name, items: [...new Set(strings(f.items))] });
  }
  return { order: [...new Set(strings(p && p.order))], hidden: [...new Set(strings(p && p.hidden))], locked: [...new Set(strings(p && p.locked))], folders };
}

// base: [{ id, ... }] varsayılan sırada; kayıtlı sıradakiler önce (o sırayla), kalanlar varsayılan sırayla arkadan gelir.
export function arrange(base, prefs) {
  const pos = new Map(prefs.order.map((id, i) => [id, i]));
  const known = base.filter((r) => pos.has(r.id)).sort((a, b) => pos.get(a.id) - pos.get(b.id));
  return known.concat(base.filter((r) => !pos.has(r.id)));
}

export const isHidden = (prefs, id) => prefs.hidden.includes(id);

export function toggleHidden(prefs, id) {
  const hidden = isHidden(prefs, id) ? prefs.hidden.filter((x) => x !== id) : [...prefs.hidden, id];
  return { ...prefs, hidden };
}

// ids: şu anki tam sıra (gizliler dahil). where: 'up' | 'down' | 'top'. Sonuç tam sırayı kaydeder.
export function move(prefs, ids, id, where) {
  const i = ids.indexOf(id);
  if (i < 0) return prefs;
  const list = ids.slice();
  list.splice(i, 1);
  const to = where === 'top' ? 0 : where === 'up' ? Math.max(0, i - 1) : Math.min(list.length, i + 1);
  list.splice(to, 0, id);
  return { ...prefs, order: list };
}

// Kilitli kategori (çocuk kilidi): içine girmek ve öğelerini "Tümü"nde/aramada görmek için uygulama şifresi gerekir.
export const isLocked = (prefs, id) => prefs.locked.includes(id);

export function toggleLocked(prefs, id) {
  const locked = isLocked(prefs, id) ? prefs.locked.filter((x) => x !== id) : [...prefs.locked, id];
  return { ...prefs, locked };
}

export function lockedGroupNames(prefs) {
  return new Set(prefs.locked.filter((id) => id.startsWith('g:')).map((id) => id.slice(2)));
}

export const resetOrderAndHidden = (prefs) => ({ ...prefs, order: [], hidden: [] });

// Sırala sayfası: elle verilen sırayı siler (otomatik sıra seçilince sonuç görünsün: elle verilen sıra her zaman öne geçtiğinden silinmezse görünmezdi).
export const clearOrder = (prefs) => ({ ...prefs, order: [] });

// Kategori içi içerik sırası: { kategori kimliği: sıralama kipi } (kaynak + tür başına saklanır); kaydı olmayan kategori genel sırayı (fallback) izler.
export const groupSortOf = (map, id, fallback = 'default') => {
  const v = map && typeof map === 'object' ? map[id] : undefined;
  return isSortMode(v) ? v : fallback;
};
export function withGroupSort(map, id, mode) {
  const out = { ...(map && typeof map === 'object' ? map : {}) };
  if (isSortMode(mode)) out[id] = mode;
  else delete out[id];
  return out;
}

// Taşıma düğmelerinin açık olup olmadığı: ids sıralı kimlik listesi; 'up' ilkte, 'down' sonda kapalı.
export const canMove = (ids, id, where) => {
  const i = ids.indexOf(id);
  return i >= 0 && (where === 'down' ? i < ids.length - 1 : i > 0);
};

// Gizli grup adları (öğe süzmesi için)
export function hiddenGroupNames(prefs) {
  return new Set(prefs.hidden.filter((id) => id.startsWith('g:')).map((id) => id.slice(2)));
}

// ---- klasörler ----

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const cleanName = (n) => String(n == null ? '' : n).replace(/\s+/g, ' ').trim().slice(0, 60);

export function addFolder(prefs, name, id = newId()) {
  const nm = cleanName(name);
  if (!nm) return { prefs, folder: null };
  const folder = { id, name: nm, items: [] };
  // Sıra özelleştirilmişse yeni klasör en üstte görünsün
  const order = prefs.order.length ? [folderKey(id), ...prefs.order] : prefs.order;
  return { prefs: { ...prefs, folders: [...prefs.folders, folder], order }, folder };
}

export function renameFolder(prefs, id, name) {
  const nm = cleanName(name);
  if (!nm) return prefs;
  return { ...prefs, folders: prefs.folders.map((f) => (f.id === id ? { ...f, name: nm } : f)) };
}

export function deleteFolder(prefs, id) {
  const k = folderKey(id);
  return {
    order: prefs.order.filter((x) => x !== k),
    hidden: prefs.hidden.filter((x) => x !== k),
    locked: prefs.locked.filter((x) => x !== k),
    folders: prefs.folders.filter((f) => f.id !== id),
  };
}

// Klasörde öğenin sırasını değiştirir: 'up' | 'down' | 'top' | 'bottom'. Klasör sırası "Varsayılan sıra" ile listede görünür.
export function moveInFolder(prefs, id, itemId, dir) {
  const f = prefs.folders.find((x) => x.id === id);
  const i = f ? f.items.indexOf(itemId) : -1;
  if (i < 0) return prefs;
  const items = f.items.slice();
  items.splice(i, 1);
  const to = dir === 'top' ? 0 : dir === 'bottom' ? items.length : dir === 'up' ? Math.max(0, i - 1) : Math.min(items.length, i + 1);
  items.splice(to, 0, itemId);
  return { ...prefs, folders: prefs.folders.map((x) => (x.id === id ? { ...x, items } : x)) };
}

export const folderOf = (prefs, id) => prefs.folders.find((f) => f.id === id) || null;
export const inFolder = (prefs, id, itemId) => {
  const f = folderOf(prefs, id);
  return !!f && f.items.includes(itemId);
};

// Öğeyi klasöre ekler/çıkarır. { prefs, on }
export function toggleInFolder(prefs, id, itemId) {
  const f = folderOf(prefs, id);
  if (!f) return { prefs, on: false };
  const on = !f.items.includes(itemId);
  const items = on ? [...f.items, itemId] : f.items.filter((x) => x !== itemId);
  return { prefs: { ...prefs, folders: prefs.folders.map((x) => (x.id === id ? { ...x, items } : x)) }, on };
}

// ---- Öne çıkanlar önce düzeni: sağlayıcının kategori sırası yerine öne çıkanlardan başlayan sıra (film ve diziler). Kullanıcının elle verdiği sıra bunun üstüne uygulanır.
export const CAT_ORDERS = [
  ['smart', 'Öne çıkanlar önce'],
  ['provider', 'Sağlayıcının sırası'],
];
export const DEFAULT_CAT_ORDER = 'smart';

// Kategori sıralaması (kategori listesinde "Sırala"): varsayılan, mevcut düzeni (öne çıkanlar önce / sağlayıcı) korur.
export const CAT_SORTS = [
  ['default', 'Varsayılan sıra'],
  ['az', 'A → Z'],
  ['za', 'Z → A'],
  ['new', 'Son eklenen içeriği olan önce'],
  ['count', 'İçerik sayısı: çoktan aza'],
];
export const normalizeCatSort = (v) => (CAT_SORTS.some(([k]) => k === v) ? v : 'default');

// Her kategorideki en yeni içerik: { t: en yeni eklenme zamanı (yoksa 0), i: listedeki en son sıra }. Tek geçiş, öğe sayısıyla doğru orantılı.
export function newestOfGroups(items) {
  const m = new Map();
  let i = 0;
  for (const it of items || []) {
    const g = (it && it.group) || 'Diğer';
    const t = it && it.added > 0 ? it.added : 0;
    const e = m.get(g);
    if (!e) m.set(g, { t, i });
    else {
      if (t > e.t) e.t = t;
      e.i = i;
    }
    i++;
  }
  return m;
}

// groups: [{ name, count }]. Kararlıdır (eşitlikte ilk sıra korunur). "new": eklenme tarihi olanlarda en yeni içerik, olmayanlarda (M3U) listede en sona eklenen.
export function sortGroups(groups, mode, newest) {
  const m = normalizeCatSort(mode);
  if (m === 'default' || !Array.isArray(groups) || groups.length < 2) return groups;
  const rows = groups.map((g, i) => ({ g, i }));
  if (m === 'az') rows.sort((a, b) => compareNames(a.g.name, b.g.name) || a.i - b.i);
  else if (m === 'za') rows.sort((a, b) => compareNames(b.g.name, a.g.name) || a.i - b.i);
  else if (m === 'count') rows.sort((a, b) => (b.g.count || 0) - (a.g.count || 0) || a.i - b.i);
  else {
    const at = (g) => (newest && newest.get(g.name)) || { t: 0, i: -1 };
    rows.sort((a, b) => at(b.g).t - at(a.g).t || at(b.g).i - at(a.g).i || a.i - b.i);
  }
  return rows.map((r) => r.g);
}
export const normalizeCatOrder = (v) => (CAT_ORDERS.some(([k]) => k === v) ? v : DEFAULT_CAT_ORDER);

const words = (name) => ` ${fold(name).replace(/[^a-z0-9+]+/g, ' ').trim()} `;
const RE_ADULT = / (xxx|adult|adults|yetiskin|yetiskinler|erotik|porn|porno|18\+|\+18|18 plus) /;
const RE_FRESH = / (yeni|yeniler|new|vizyon|vizyonda|guncel|son eklenen|son eklenenler|latest|recent|trend|trending|populer|popular|top|en iyi|cok izlenen|en cok izlenen) /;
const RE_PLATFORM = / (netflix|disney|amazon|prime|hbo|max|blutv|exxen|gain|tabii|tod|apple|paramount|mubi|puhutv|hulu|starz|showmax) /;
const RE_FOREIGN = /^ (en|us|uk|de|ger|fr|es|it|ar|ru|nl|pl|pt|br|gr|hin|in|kr|jp|cn|az|ro|bg|sr|al|ex|ku|yabanci|yabanci film|yabanci dizi|arapca|hint|hindi|kore|korece|rusca|almanca|ingilizce|fransizca|ispanyolca|italyanca|japonca|cince) /;
// En çok izlenen türden aza doğru; eşleşmeyen tür sona kalır
const GENRES = [
  /aksiyon|action/, /komedi|comedy/, /dram|drama/, /gerilim|thriller/, /macera|adventure/, /bilim kurgu|sci fi|scifi|science fiction/, /korku|horror/, /romant|romance|ask /,
  /animasyon|animation|anime|cocuk|kids|family|aile/, /polisiye|suc |crime|gizem|mystery/, /fantastik|fantasy/, /belgesel|documentary/, /savas|war/, /tarih|history|biyografi|biography/, /muzikal|musical|music/, /western|vahsi bati/, /spor|sport/,
];
const genreIndex = (w) => {
  const i = GENRES.findIndex((re) => re.test(w));
  return i < 0 ? GENRES.length : i;
};

// groups: [{ name, ... }] sağlayıcı sırasında. Sıra anahtarı: yetişkin en sonda; sonra yeni/trend, platformlar (Netflix, Disney…), öteki;
// her birinde Türkçe/belirsiz içerik yabancı dillerden önce; sonra tür popülerliği; eşitlikte sağlayıcı sırası korunur. Yeni bir dizi döndürür.
export function smartSort(groups, now = Date.now()) {
  const year = new Date(now).getFullYear();
  const key = (g, i) => {
    const w = words(g.name);
    const adult = RE_ADULT.test(w) ? 1 : 0;
    const years = allMatches(/ (20\d\d) /g, w).map((m) => Number(m[1]));
    const fresh = RE_FRESH.test(w) || years.some((y) => y >= year - 1 && y <= year + 1);
    const tier = fresh ? 0 : RE_PLATFORM.test(w) ? 1 : 2;
    const foreign = RE_FOREIGN.test(w) ? 1 : 0;
    return [adult, tier, foreign, genreIndex(w), i];
  };
  return groups
    .map((g, i) => ({ g, k: key(g, i) }))
    .sort((a, b) => {
      for (let j = 0; j < a.k.length; j++) if (a.k[j] !== b.k[j]) return a.k[j] - b.k[j];
      return 0;
    })
    .map((x) => x.g);
}

export const SPECIAL_MAX = 40;
export const SPECIAL_MIN = 6; // bundan az yapımla "Yeni eklenenler" / "En çok puan alanlar" satırı anlamsız
export const TOP_RATING = 4; // 5 üzerinden

// Büyük listeden (on binlerce yapım) yalnız en iyi `max` kayıt gerekir: tam sıralama yerine tek geçişte ilk-N tutulur (zayıf TV kutusunda
// ana ekran her çizildiğinde tüm listeyi sıralamak kasıyordu). Sıra: ölçüt azalan, eşitlikte listedeki sıra. Dönen: { top, count } (count: süzgeçten geçen sayı).
function topN(items, pass, key, max) {
  const top = []; // { it, k, i } en iyiden en kötüye
  let count = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!pass(it)) continue;
    count += 1;
    const k = key(it);
    if (top.length >= max && k <= top[top.length - 1].k) continue; // eşitlikte sonraki gelen (daha büyük sıra) kaybeder
    let at = top.length;
    while (at > 0 && top[at - 1].k < k) at -= 1;
    top.splice(at, 0, { it, k, i });
    if (top.length > max) top.pop();
  }
  return { top: top.map((x) => x.it), count };
}

// "Yeni eklenenler": eklenme zamanı bilinenlerin en yenileri (M3U listelerinde zaman yoktur → satır çıkmaz)
// Aynı liste için sonuç saklanır (liste nesnesi yenilenince baştan hesaplanır): bölüm her açıldığında tüm filmler yeniden taranmaz.
const topMemo = new WeakMap(); // liste → { n, <ad>: sonuç }
function memoTop(items, name, max, make) {
  if (max !== SPECIAL_MAX || !items || typeof items !== 'object') return make();
  let m = topMemo.get(items);
  if (!m || m.n !== items.length) topMemo.set(items, (m = { n: items.length }));
  return m[name] || (m[name] = make());
}
export const newestItems = (items, max = SPECIAL_MAX) => memoTop(items, 'new', max, () => newestOf(items, max));
export const topRatedItems = (items, max = SPECIAL_MAX) => memoTop(items, 'top', max, () => topRatedOf(items, max));
function newestOf(items, max) {
  const r = topN(items, (it) => it.added > 0, (it) => it.added, max);
  return r.count < SPECIAL_MIN ? [] : r.top;
}

const groupOf = (it) => (it && it.group) || 'Diğer';
// rows: [{ it, i }] → en yeniden eskiye, en çok max. Eklenme zamanı bilinenler zamana göre (zamansızlar sonda, liste sırasıyla);
// hiçbirinin zamanı yoksa (M3U) listenin sonuna eklenen en yeni sayılır (kategori sıralamasındaki "son eklenen" kuralıyla aynı).
function newestFirst(rows, max) {
  const dated = rows.some((r) => r.it.added > 0);
  const k = (r) => (r.it.added > 0 ? r.it.added : 0);
  rows.sort(dated ? (a, b) => k(b) - k(a) || a.i - b.i : (a, b) => b.i - a.i);
  return rows.slice(0, max).map((r) => r.it);
}

// Listedeki kategori adları, sağlayıcı sırasıyla (kategorisiz yapımlar "Diğer").
export function groupNames(items) {
  const seen = new Set();
  for (const it of items || []) if (it) seen.add(groupOf(it));
  return [...seen];
}

// Tek kategorinin içeriği, eklenme zamanına göre en yeniden eskiye.
export function categoryItems(items, name, max = SPECIAL_MAX) {
  const rows = [];
  for (let i = 0; i < items.length; i++) if (items[i] && groupOf(items[i]) === name) rows.push({ it: items[i], i });
  return newestFirst(rows, max);
}

// Sağlayıcının "Vizyon Filmleri" gibi kategorisi: { name, items }. Kategori adı Türkçe harf ve işaretlerden bağımsız aranır
// ("TR | VİZYON FİLMLER", "Vizyon Filmleri"…). Birden çok eşleşirse adında "film" geçen, o da eşitse listede ilk görünen tek kategori seçilir
// (birleştirilmez). Hiç yoksa { name: '', items: [] }.
export function vizyonCategory(items, max = SPECIAL_MAX) {
  const fold = (g) => ` ${String(g || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const found = new Map(); // grup adı → { name, film, first }
  const miss = new Set();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it || !it.group || miss.has(it.group) || found.has(it.group)) continue;
    const f = fold(it.group);
    if (f.includes(' vizyon')) found.set(it.group, { name: String(it.group).trim(), group: it.group, film: f.includes(' film'), first: i });
    else miss.add(it.group);
  }
  if (!found.size) return { name: '', items: [] };
  const best = [...found.values()].sort((x, y) => Number(y.film) - Number(x.film) || x.first - y.first)[0];
  return { name: best.name, items: categoryItems(items, best.group, max) };
}

// En yeni eklenenler; listede hiç eklenme zamanı yoksa (M3U) listenin sonuna eklenenler en yeni sayılır (ana sayfadaki "Son eklenen" satırı için değil: orada tarihsiz listede satır çıkmaz).
export function newestOrTail(items, max = SPECIAL_MAX) {
  const list = items || [];
  const fresh = newestItems(list, max);
  if (fresh.length || list.some((it) => it && it.added > 0)) return fresh;
  return list.slice(-max).reverse().filter(Boolean);
}

// Android TV ana ekranındaki film satırı: tercih 'auto' (Vizyon kategorisi varsa o, yoksa tüm filmlerin en yenileri) | 'new' (tüm filmlerin
// en yenileri) | 'off' | 'cat:<kategori adı>'. Seçilen kategori listeden kalkmışsa otomatiğe dönülür. Dönüş: { mode: 'off'|'category'|'new', name, items }.
export const TV_MOVIE_ROW_KEY = 'set.tvMovieRow';
export function normalizeTvMovieRow(v) {
  const x = String(v == null ? '' : v);
  return x === 'new' || x === 'off' || (x.startsWith('cat:') && x.length > 4) ? x : 'auto';
}
export function tvMovieSource(items, pref, max = SPECIAL_MAX) {
  const list = items || [];
  const p = normalizeTvMovieRow(pref);
  if (p === 'off') return { mode: 'off', name: '', items: [] };
  if (p.startsWith('cat:')) {
    const name = p.slice(4);
    const own = categoryItems(list, name, max);
    if (own.length) return { mode: 'category', name, items: own };
  }
  if (p === 'auto' || p.startsWith('cat:')) {
    const v = vizyonCategory(list, max);
    if (v.items.length) return { mode: 'category', name: v.name, items: v.items };
  }
  return { mode: 'new', name: '', items: newestOrTail(list, max) };
}

// "En çok puan alanlar": 5 üzerinden en az TOP_RATING puanlılar, puana göre
function topRatedOf(items, max) {
  const r = topN(items, (it) => Number(it.rating) >= TOP_RATING, (it) => Number(it.rating), max);
  return r.count < SPECIAL_MIN ? [] : r.top;
}
