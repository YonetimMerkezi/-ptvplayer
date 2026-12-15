# Yapay zekâ (sunucu işleri)

Uygulama cihazda yapay zekâ çalıştırmaz. Yapay zekâ yalnız GitHub Actions işlerinde, herkese açık veri üzerinde ve her ad için bir kez çalışır. Kararlar veri dosyalarıyla bütün cihazlara dağıtılır.

| İş | Ne yapar | Çıktı |
|---|---|---|
| **epg-build** (3 saatte bir) | Rehberde türü olmayan programları sınıflandırır. Önce uygulamanın kuralları, TVmaze ve film araması denenir. Hiçbiri karar veremezse yapay zekâ program adını, kanalı, süreyi ve açıklamayı değerlendirip film, dizi, spor ya da program der. | `siniflar.json` (karar `[tür, zaman, 'yz2']` olarak işaretlenir) |
| **veri-derle** (her gün) | Fikstürde olup kulüp sözlüğünde karşılığı bulunmayan takım adını, sözlükten seçilmiş adaylardan biriyle eşleştirir ("hiçbiri" de diyebilir). Eşleşen ad kulübe takma ad olarak eklenir; arma ve takım takibi bu adla da çalışır. | `yz-takim.json`, `kulupler.json` |

Güvenlik kuralları:

- Yapay zekâ yalnız emin olduğu türü yazar (güven ≥ 0,8; film kararı ayrıca yalnız 75–200 dk ve tekrarlanmayan programda). Emin değilse program türsüz kalır.
- Takım eşleştirmede kulüp uyduramaz, yalnız verilen adaylardan birini seçebilir. Var olan bir anahtar asla başka kulübe çevrilmez.
- Her çalışmanın istek bütçesi vardır: rehber işinde 20, veri işinde 20 istek. Ücretsiz kotalar aşılmaz.
- Anahtar tanımlı değilse işler eskisi gibi, yapay zekâsız çalışır.

## Kurulum (biri yeterli)

GitHub → depo → Settings → Secrets and variables → Actions → **New repository secret**

**Seçenek A: Google Gemini** (Türkçe adlarda daha isabetli)

1. aistudio.google.com → Get API key → anahtar oluştur.
2. `GEMINI_API_KEY` adıyla gizli anahtar olarak ekle.

Ücretsiz katmanda Google gönderilen metni ürün geliştirmede kullanabilir. Burada gönderilen yalnız program ve takım adlarıdır, kullanıcı verisi yoktur.

**Seçenek B: Cloudflare Workers AI** (günde 10.000 Neuron ücretsiz)

1. dash.cloudflare.com → sağ üstte Account ID'yi kopyala → `CF_ACCOUNT_ID`.
2. My Profile → API Tokens → Create Token → "Workers AI" şablonu. İzinler: Workers AI Read + Edit.
3. Oluşan jetonu `CF_AI_TOKEN` olarak ekle.

İsteğe bağlı değişkenler (Variables sekmesi):

- `YZ_SAGLAYICI`: `gemini` ya da `cloudflare`; ikisi de tanımlıysa hangisinin kullanılacağını seçer.
- `YZ_MODEL`: model adı. Varsayılanlar: `gemini-flash-latest` (bulunamazsa `gemini-2.5-flash`) ve `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.

## Gizlilik

Gönderilen veri yalnız şunlardır: yayın akışındaki program adı, kanal adı, süre, kısa açıklama ve maç listesindeki takım adları. Cihazdan, listeden ya da kullanıcıdan hiçbir veri gönderilmez.
