// Rehberdeki türsüz programların türü (yapay zekâ adımı). Uygulamanın kuralları, TVmaze ve film araması karar veremediğinde
// rehber işi (epg-siniflandir.mjs) kalan adları burada toplu sorar. Karar siniflar.json önbelleğine yazılır: her ad bir kez sorulur.
// Yanıt yalnız güvenle verilmişse kullanılır (emin ≥ 0.7); emin değilse boş karar döner ve program türsüz kalır (yanlış tür yazılmaz).

export const TYPES = { film: 'film', dizi: 'series', spor: 'sport', program: 'program' };
export const MIN_CONF = 0.8;
const BATCH = 25;

// Film kararı ancak süre film uzunluğundaysa (75–200 dk) ve program farklı günlerde aynı saatte tekrarlanmıyorsa kabul edilir
export const filmOk = (x) => !x.repeat && x.minutes >= 75 && x.minutes <= 200;
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// items: [{ title, channel, minutes, desc, repeat }]
export function buildPrompt(items) {
  const rows = items.map((x, i) => ({ i, ad: clip(x.title, 90), kanal: clip(x.channel, 40), dk: Math.round(x.minutes || 0) || undefined, tekrar: x.repeat ? true : undefined, aciklama: clip(x.desc, 160) || undefined }));
  return [
    'Türkiye televizyon yayın akışından program adları veriyorum. Her birinin türünü belirle.',
    'Türler: "film" = yalnız adını tanıdığın belirli bir sinema/TV filmi. "dizi" = kurgu dizi (yerli ya da yabancı, polisiye, komedi, animasyon dizisi).',
    '"spor" = maç, yarış ya da spor tartışma programı. "program" = haber, belgesel, doğa/hayvan belgeseli, gerçeklik şovu, yarışma, talk show,',
    'magazin, çocuk, müzik, yemek, dini yayın, tanıtım. "bilinmiyor" = adı tanımıyorsan.',
    'Kurallar: Adı tanımıyorsan "bilinmiyor" de ve tahmin etme; süre tek başına film kanıtı değildir. Yabancı dizi adları (Castle, Murdoch Mysteries…)',
    'dizidir. Belgesel ve gerçeklik şovları programdır, film değildir. Spor kanalında olması bir programı spor yapmaz.',
    'dk = süre; tekrar = farklı günlerde aynı saatte yayında (film olamaz).',
    'Yanıt yalnız JSON dizisi: [{"i":0,"tur":"dizi","emin":0.9}, …] — emin 0 ile 1 arası; tanımadığın adlarda 0.5 altı.',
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
    for (const [i, v] of parseAnswer(json, part.length)) out.set(part[i].key, v === 'film' && !filmOk(part[i]) ? '' : v);
  }
  return out;
}
