// Lisansına uygun hazırlanmış, uygulama içinden aranan ortak katalog katmanı.
// Katalog dosyaları statiktir; özel API/sunucu veya kullanıcı hesabı gerektirmez.
const ROOT = new URL('../data/media-catalog/', import.meta.url);
const MANIFEST_URL = new URL('manifest.json', ROOT).href;
const REMOTE_MANIFEST_URL = 'https://raw.githubusercontent.com/YonetimMerkezi/-ptvplayer/main/www/data/media-catalog/manifest.json';
const DB_NAME = 'iptv-media-catalog';
const DB_STORE = 'bundles';
function cachedBundle() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(DB_STORE, 'readonly');
        const get = tx.objectStore(DB_STORE).get('current');
        get.onsuccess = () => resolve(get.result || null);
        get.onerror = () => resolve(null);
        tx.oncomplete = () => db.close();
      };
      req.onerror = () => resolve(null);
    } catch (_) { resolve(null); }
  });
}
function saveBundle(value) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(value, 'current');
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); resolve(); };
      };
      req.onerror = () => resolve();
    } catch (_) { resolve(); }
  });
}
const NORMALIZE = (v) => String(v || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, ' ').trim();
let memory = null;
let loading = null;
const BUNDLE_FRESH_MS = 24 * 3600e3;
const FETCH_MS = 5000; // uzak dosya bu sürede gelmezse paketteki dosya kullanılır
async function getJson(url) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const t = ac ? setTimeout(() => ac.abort(), FETCH_MS) : 0;
  try {
    const r = await fetch(url, ac ? { cache: 'no-cache', signal: ac.signal } : { cache: 'no-cache' });
    return r.ok ? await r.json() : null;
  } finally {
    clearTimeout(t);
  }
}

async function readBundle() {
  if (memory) return memory;
  if (loading) return loading;
  loading = (async () => {
    // Kayıtlı katalog 24 saatten yeniyse ağa gidilmez: ilk film bilgisi her oturumda GitHub'daki iki dosyayı beklemez
    const saved = await cachedBundle();
    if (saved && Array.isArray(saved.records) && Date.now() - Number(saved.savedAt || 0) < BUNDLE_FRESH_MS) {
      memory = saved;
      return memory;
    }
    let data = null;
    for (const manifestUrl of [REMOTE_MANIFEST_URL, MANIFEST_URL]) {
      try {
        const manifest = await getJson(manifestUrl);
        const file = manifest && manifest.file;
        if (!file || !/^[a-zA-Z0-9._-]+\.json$/.test(file)) continue;
        const base = new URL('.', manifestUrl);
        data = await getJson(new URL(file, base).href);
        if (data) break;
      } catch (_) { /* sıradaki kaynak/önbellek denensin */ }
    }
    if (!data) data = saved;
    memory = data && Array.isArray(data.records) ? data : { version: 0, records: [] };
    if (data && data.records && data !== saved) await saveBundle({ ...data, savedAt: Date.now() });
    return memory;
  })().finally(() => { loading = null; });
  return loading;
}

export async function findBundledMedia(title, year = 0, kind = '') {
  const bundle = await readBundle();
  const wanted = NORMALIZE(title);
  if (!wanted) return null;
  const hits = [];
  for (const row of bundle.records) {
    if (!row || (kind && row.kind && row.kind !== kind)) continue;
    if (year && row.year && Number(row.year) !== Number(year)) continue;
    const names = [row.title, row.originalTitle, ...(Array.isArray(row.aliases) ? row.aliases : [])];
    if (names.some((name) => NORMALIZE(name) === wanted)) hits.push(row);
    if (hits.length > 1) return null;
  }
  if (hits.length !== 1) return null;
  const row = hits[0];
  return { imdbId: /^tt\d+$/.test(String(row.imdbId || '')) ? row.imdbId : '', title: row.title, originalTitle: row.originalTitle || '', aliases: row.aliases || [], year: Number(row.year) || Number(year) || 0, kind: row.kind || kind, advisories: Array.isArray(row.advisories) ? row.advisories : [], advisoryStatus: row.advisoryStatus || 'unknown' };
}

export async function mediaCatalogStatus() {
  const bundle = await readBundle();
  return { version: Number(bundle.version) || 0, updatedAt: bundle.updatedAt || null, count: bundle.records.length };
}
