// Rehberdeki türsüz programların türü (yapay zekâ adımı). Uygulamanın kuralları, TVmaze ve film araması karar veremediğinde
// rehber işi (epg-siniflandir.mjs) kalan adları burada toplu sorar. Karar siniflar.json önbelleğine yazılır: her ad bir kez sorulur.
// Yanıt yalnız güvenle verilmişse kullanılır (emin ≥ 0.7); emin değilse boş karar döner ve program türsüz kalır (yanlış tür yazılmaz).

export const TYPES = { film: 'film', dizi: 'series', spor: 'sport', program: 'program' };
export const MIN_CONF = 0.7;
const BATCH = 25;

const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// items: [{ title, channel, minutes, desc, repeat }]
export function buildPrompt(items) {
  const rows = items.map((x, i) => ({ i, ad: clip(x.title, 90), kanal: clip(x.channel, 40), dk: Math.round(x.minutes || 0) || undefined, tekrar: x.repeat ? true : undefined, aciklama: clip(x.desc, 160) || undefined }));
  return [
    'Türkiye televizyon yayın akışından program adları veriyorum. Her birinin türünü belirle.',
    'Türler: "film" (sinema filmi ya da TV filmi), "dizi" (bölümlü dizi, yerli ya da yabancı), "spor" (maç, yarış, spor programı),',
    '"program" (haber, yarışma, talk show, magazin, belgesel, çocuk, müzik, yemek, dini, tanıtım… film/dizi/spor olmayan her şey),',
    '"bilinmiyor" (emin değilsen). Tahmin etme: adı tanımıyorsan ve ipucu yoksa "bilinmiyor" de.',
    'İpuçları: dk = süre (75–200 dk film olabilir); tekrar = farklı günlerde aynı saatte yayında (dizi ya da program işareti).',
    'Yanıt yalnız JSON dizisi: [{"i":0,"tur":"film","emin":0.9}, …] — emin 0 ile 1 arası.',
    'Programlar:',
    JSON.stringify(rows),
  ].join('\n');
}

// Yanıt → Map(i → karar: 'film' | 'series' | 'sport' | 'program' | '')
export function parseAnswer(json, count) {
  const out = new Map();
  const list = Array.isArray(json) ? json : json && Array.isArray(json.sonuc) ? json.sonuc : [];
  for (const r of list) {
    const i = Number(r && r.i);
    if (!Number.isInteger(i) || i < 0 || i >= count || out.has(i)) continue;
    const t = TYPES[String((r && r.tur) || '').toLowerCase().trim()] || '';
    const conf = Number(r && r.emin);
    out.set(i, t && (Number.isFinite(conf) ? conf : 0) >= MIN_CONF ? t : '');
  }
  return out;
}

// ai: createAI() nesnesi. items: [{ key, title, channel, minutes, desc, repeat }]. Dönen: Map(key → karar); yanıtsız kalanlar haritada yok.
export async function classifyTypes(ai, items, { batch = BATCH } = {}) {
  const out = new Map();
  if (!ai || !ai.enabled || !items.length) return out;
  for (let a = 0; a < items.length; a += batch) {
    const part = items.slice(a, a + batch);
    const json = await ai.ask(buildPrompt(part));
    if (json == null) {
      if (ai.stats.sinir) break; // bütçe doldu
      continue;
    }
    for (const [i, v] of parseAnswer(json, part.length)) out.set(part[i].key, v);
  }
  return out;
}
