// Ücretsiz TV rehberi sunucu işi (GitHub Actions, 3 saatte bir): kaynakları sınar, geçerli olanları birleştirir, JSON üretir.
// Çıktı (epg-out/): epg.json (uygulamanın okuduğu), status.json (kaynak durumları), inceleme.json (kontrol için ayrıntı),
// ornek.json (birkaç kanalın kaynak kaynak ham akışı).
// Yeni birleşim geçersizse (kaynakların hiçbiri güncel değil) önceki geçerli epg.json korunur.
// Kullanım: node scripts/epg-build.mjs [çıktı-klasörü]
import { mkdir, writeFile } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { createNet } from '../www/js/net.js';
import { FREE_SOURCES, AGG_URLS, fetchSource, buildFreeData, validateFree, chanKey, freeWindow } from '../www/js/epg-free.js';
import { classify, CACHE_FILE } from './epg-siniflandir.mjs';
import { createAI } from './yz.mjs';

const OUT = process.argv[2] || 'epg-out';
const UA = 'Mozilla/5.0 (Linux; Android 11; TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const SAMPLE_KEYS = ['trt1', 'kanald', 'atv', 'show', 'star', 'tv8', 'now', 'kanal7', 'ntv', 'cnnturk', 'haberturk', 'trthaber'];

const lastMod = new Map();
const fetchImpl = async (url, init = {}) => {
  const headers = new Headers({ 'user-agent': UA, accept: '*/*', 'accept-language': 'tr-TR,tr;q=0.9' });
  for (const [k, v] of new Headers(init.headers || {})) headers.set(k, v); // çağıranın başlığı üstündür (Wikimedia için tanımlayıcı User-Agent)
  const res = await fetch(url, { ...init, redirect: 'follow', headers });
  lastMod.set(String(url), res.headers.get('last-modified'));
  return res;
};
const web = createNet({ fetchImpl, timeoutMs: 120000 });
// file:<yol> → iş akışının ürettiği yerel XMLTV dosyası (iptv-org/epg ile çekilen Türk platformları); öteki adresler ağdan
async function readLocal(path, { onText, onProgress } = {}) {
  if (!existsSync(path)) throw new Error('dosya yok (akış çekme adımı bu siteyi alamadı)');
  let bytes = 0;
  for await (const chunk of createReadStream(path, { encoding: 'utf8', highWaterMark: 1 << 20 })) {
    bytes += Buffer.byteLength(chunk);
    if (onText) onText(chunk);
    if (onProgress) onProgress(bytes);
  }
}
const net = { ...web, read: (url, opts) => (String(url).startsWith('file:') ? readLocal(String(url).slice(5), opts) : web.read(url, opts)) };
const write = (name, v) => writeFile(`${OUT}/${name}`, typeof v === 'string' ? v : JSON.stringify(v));

async function main() {
  await mkdir(OUT, { recursive: true });
  const now = Date.now();
  const results = [];
  for (const src of FREE_SOURCES) {
    let r = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      r = await fetchSource(src, net, now);
      if (r.ok) break;
      console.log(`${src.id} deneme ${attempt}: ${r.error}`);
    }
    const lm = src.url ? lastMod.get(src.url) || lastMod.get(src.url.replace(/^http:/, 'https:')) : null;
    if (lm) r.updated = new Date(lm).toISOString();
    console.log(`${src.id}: ${r.ok ? 'TAMAM' : 'GEÇERSİZ'} ch=${r.ch} pr=${r.pr} onAir=${r.onAir} tomorrow=${r.tomorrow} ep=${r.withEpisode} flag=${r.flagged} tür=${r.typed || 0}/${r.inferred || 0} ${r.error || r.note || ''}`);
    results.push(r);
  }

  const { data, info } = buildFreeData(results, now, { detail: true });
  let verdict = validateFree(data, now);
  let kept = false;
  // Türsüz programlar sunucuda sınıflanır; kararlar epg-data dalında saklanır (dal her çalışmada yeniden yazıldığından önceki dosya hep geri yazılır)
  let prevKinds = null;
  try {
    prevKinds = await web.json(`${AGG_URLS[0].replace(/epg\.json$/, CACHE_FILE)}?t=${now}`);
  } catch (e) {
    console.log('Önceki sınıflandırma kararları alınamadı:', e.message);
  }
  let kinds = { cache: prevKinds || { v: 1, at: now, k: {} }, stats: null };
  if (verdict.ok) {
    try {
      kinds = await classify(data, { net: web, prev: prevKinds, now, ai: createAI({ env: process.env, budget: 20, log: console.log }), log: console.log });
    } catch (e) {
      console.log('Sınıflandırma yapılamadı:', e.message);
    }
  }
  await write(CACHE_FILE, kinds.cache);
  if (!verdict.ok) {
    // Önceki geçerli birleşik dosya varsa korunur (uygulama 30 saate kadar onu kullanır)
    try {
      const prev = await net.json(`${AGG_URLS[0]}?t=${now}`);
      if (validateFree(prev, now).ok) {
        await write('epg.json', prev);
        kept = true;
        console.log('Yeni birleşim geçersiz; önceki geçerli epg.json korundu:', verdict.error);
      }
    } catch (e) {
      console.log('Önceki epg.json alınamadı:', e.message);
    }
  } else {
    await write('epg.json', data);
  }

  const programmes = Object.values(data.ch).reduce((a, c) => a + c.p.length, 0);
  await write('status.json', {
    at: now,
    ok: verdict.ok,
    kept,
    error: verdict.ok ? '' : verdict.error,
    window: freeWindow(now),
    channels: Object.keys(data.ch).length,
    programmes,
    sources: data.sources,
    ...(kinds.stats ? { siniflandirma: kinds.stats } : {}),
  });
  await write('inceleme.json', { at: now, window: freeWindow(now), sources: data.sources, channels: info });

  const ornek = {};
  for (const k of SAMPLE_KEYS) {
    ornek[k] = {};
    for (const r of results) {
      if (!r.ok) continue;
      const c = r.channels.find((x) => chanKey(x.name) === k);
      if (c) ornek[k][r.id] = { name: c.name, list: c.list.map((p) => [p.s, p.e, p.t, p.c || '', p.x || '', p.f || '']) };
    }
  }
  await write('ornek.json', ornek);

  console.log(`\nSonuç: ${verdict.ok ? 'GEÇERLİ' : 'GEÇERSİZ'} · ${Object.keys(data.ch).length} kanal · ${programmes} program`);
  if (!verdict.ok && !kept) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
