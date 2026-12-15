// Sunucu işleri (GitHub Actions) için yapay zekâ istemcisi: ücretsiz katmanlı iki sağlayıcıdan biri. Cihazlar hiçbir zaman yapay zekâ
// çağırmaz; kararlar rehber ve veri işlerinde bir kez verilir, veri dosyalarıyla (siniflar.json, kulupler.json) herkese dağıtılır.
// Gönderilen yalnız herkese açık veridir (yayın akışındaki program adları, maç listelerindeki takım adları); kullanıcı verisi yoktur.
//
// Sağlayıcı seçimi (ortam değişkenleri, GitHub gizli anahtarları):
//   GEMINI_API_KEY                       → Google Gemini (ücretsiz katman; Türkçe adlarda daha isabetli)
//   CF_ACCOUNT_ID + CF_AI_TOKEN          → Cloudflare Workers AI (günde 10.000 Neuron ücretsiz; jeton izni: Workers AI Read + Edit)
//   YZ_SAGLAYICI=gemini|cloudflare       → ikisi de tanımlıysa seçim (varsayılan gemini)
//   YZ_MODEL                             → model adı (varsayılan: gemini-flash-latest / @cf/meta/llama-3.3-70b-instruct-fp8-fast)
// Hiçbiri yoksa istemci kapalıdır (enabled: false) ve işler yapay zekâsız eskisi gibi çalışır.

const GEMINI_URL = (m) => `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`;
const CF_URL = (acc, m) => `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(acc)}/ai/run/${m}`;
const GEMINI_FALLBACK = ['gemini-flash-latest', 'gemini-2.5-flash'];
const CF_DEFAULT = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'; // 8B model adları tanımadan fazla emin yanıt veriyordu

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Model metninden JSON çıkarır: ```json bloklarını, öndeki/arkadaki açıklamayı tolere eder. Bulamazsa null.
export function parseJson(text) {
  if (text && typeof text === 'object') return text;
  const s = String(text || '').replace(/```(?:json)?/gi, '').trim();
  try {
    return JSON.parse(s);
  } catch {
    /* metnin içindeki ilk JSON gövdesi aranır */
  }
  for (const [open, close] of [['[', ']'], ['{', '}']]) {
    const a = s.indexOf(open);
    const b = s.lastIndexOf(close);
    if (a >= 0 && b > a) {
      try {
        return JSON.parse(s.slice(a, b + 1));
      } catch {
        /* sıradaki biçim */
      }
    }
  }
  return null;
}

// env: process.env benzeri nesne. fetchImpl: fetch. budget: bu çalışmada en çok kaç istek (kota koruması).
export function createAI({ env = {}, fetchImpl = globalThis.fetch, budget = 60, log = () => {}, pause = 4500 } = {}) {
  const gem = env.GEMINI_API_KEY;
  const cf = env.CF_ACCOUNT_ID && env.CF_AI_TOKEN;
  const pick = String(env.YZ_SAGLAYICI || '').toLowerCase();
  const provider = gem && (pick !== 'cloudflare' || !cf) ? 'gemini' : cf ? 'cloudflare' : '';
  const stats = { istek: 0, hata: 0, sinir: 0 };
  let models = provider === 'gemini' ? (env.YZ_MODEL ? [env.YZ_MODEL] : [...GEMINI_FALLBACK]) : [env.YZ_MODEL || CF_DEFAULT];
  let lastAt = 0;

  async function raw(prompt) {
    // ücretsiz katmanların dakikalık sınırı için istekler arası bekleme
    const wait = lastAt + pause - Date.now();
    if (wait > 0) await sleep(wait);
    lastAt = Date.now();
    if (provider === 'gemini') {
      for (;;) {
        const res = await fetchImpl(GEMINI_URL(models[0]), {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': gem },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
        });
        if (res.status === 404 && models.length > 1) {
          log(`Yapay zekâ: ${models[0]} bulunamadı, ${models[1]} deneniyor`);
          models = models.slice(1);
          continue;
        }
        if (!res.ok) throw Object.assign(new Error(`Gemini ${res.status}`), { status: res.status });
        const j = await res.json();
        const parts = (j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
        return parts.map((p) => p.text || '').join('');
      }
    }
    const res = await fetchImpl(CF_URL(env.CF_ACCOUNT_ID, models[0]), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.CF_AI_TOKEN}` },
      body: JSON.stringify({ messages: [{ role: 'system', content: 'Yalnız istenen JSON ile yanıt ver; açıklama yazma.' }, { role: 'user', content: prompt }], temperature: 0, max_tokens: 1200 }),
    });
    if (!res.ok) throw Object.assign(new Error(`Workers AI ${res.status}`), { status: res.status });
    const j = await res.json();
    const r = j && j.result;
    return typeof (r && r.response) === 'string' ? r.response : r && r.response && typeof r.response === 'object' ? JSON.stringify(r.response) : '';
  }

  // İstem → JSON (ya da null). 429/5xx'te iki kez yeniden dener; bütçe dolunca null döner (iş yapay zekâsız sürer).
  async function ask(prompt) {
    if (!provider) return null;
    if (stats.istek >= budget) {
      stats.sinir++;
      return null;
    }
    stats.istek++;
    for (let n = 0; n < 3; n++) {
      try {
        return parseJson(await raw(prompt));
      } catch (e) {
        const retry = e && (e.status === 429 || e.status >= 500);
        if (!retry || n === 2) {
          stats.hata++;
          log(`Yapay zekâ hatası: ${(e && e.message) || e}`);
          return null;
        }
        await sleep(15000 * (n + 1));
      }
    }
    return null;
  }

  return { enabled: !!provider, provider, get model() { return models[0]; }, ask, stats };
}
