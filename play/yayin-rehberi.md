# Google Play yayın rehberi – Zevora IPTV

Telefondan kullanılacak şekilde sıralandı. Kutulardaki metinleri olduğu gibi yapıştır. Play Console'un menü adları zamanla değişebilir; mantık aynıdır.

## 1. Başlamadan önce bilmen gerekenler

- **IPTV uygulamaları Play'de sıkı incelenir.** Telif şikâyetiyle kaldırılan örnekler var. Uygulamanın içerik sağlamadığı mağaza metninde ve inceleme notunda açıkça yazılı (aşağıda). Sana ait olmayan kanal adı, logo ya da marka metinde ve ekran görüntülerinde kullanılmadı (ekran görüntülerindeki içerik uydurmadır).
- **Marka adı:** Uygulamadaki “Netflix gibi / Netflix düzeni” adları “Vitrinli satırlar” ve “Öne çıkanlar önce” olarak değiştirildi; arayüzde ve mağaza metninde üçüncü tarafın marka adı geçmiyor (kanal/kategori adları kullanıcının kendi listesinden gelir).
- **Üçüncü taraf kaynaklar:** Spor, yayın akışı ve içerik uyarıları bazı sitelerden ve ücretsiz uç noktalardan okunuyor (Google Çeviri'nin resmî olmayan uç noktası dahil). Bunların kullanım şartlarını ayrıca değerlendirmek gerekir; şikâyet gelirse ilgili özellik kapatılabilir.
- **Depo herkese açık.** İçindeki APK imza anahtarı ve parolası (iptvplayer) herkes tarafından görülebiliyor. Play'de gerçek imza anahtarını Google tutacak; yine de APK imzası için yeni anahtar üretmek APK kullanıcılarının güncellemesini bozacağından ellemedim.

## 2. Sıra

1. **Geliştirici hesabı:** play.google.com/console, tek seferlik 25 USD. Kişisel hesapta (2023 sonrası) üretime çıkmadan önce **12 test kullanıcısıyla 14 gün kapalı test** şart. Kuruluş hesabında yok (D-U-N-S numarası ister).
2. **Uygulama oluştur:** Ad “Zevora IPTV”, varsayılan dil Türkçe, Uygulama, Ücretsiz (satın alma uygulama içi abonelikle).
3. **Paketi indir:** GitHub'da depo > Releases > “Google Play paketi” (etiket: play) > `iptv-play.aab`. Her derlemede kendiliğinden güncellenir, sürüm kodu her seferinde artar.
4. **Uygulama imzalama:** “Google tarafından yönetilsin” (varsayılan) seç. Yükleme anahtarı olarak CI'daki mevcut anahtar kullanılıyor.
5. **Önce kapalı teste yükle:** Test > Kapalı test > yeni sürüm > AAB'yi yükle. (Abonelik ürünleri, faturalandırma izinli bir paket yüklendikten sonra oluşturulabilir.)
6. **Abonelikleri oluştur** (Bölüm 7).
7. **Mağaza girişi** (Bölüm 3) ve **Uygulama içeriği** formları (Bölüm 4, 5, 6).
8. 12 kişiyi ekle, 14 gün bekle, **üretim erişimi iste**.

> Not: Play'den kurulan uygulama, doğrudan APK'dan farklı imzalıdır. Aynı telefonda üst üste kurulmaz. APK kullanan biri Play sürümüne geçecekse önce Yedekle yapıp APK'yı kaldırmalı.

## 3. Mağaza girişi

**Uygulama adı** (11/30)
```
Zevora IPTV
```

**Kısa açıklama – Türkçe** (79/80)
```
M3U ve Xtream listen için canlı TV, film, dizi ve spor oynatıcı. İçerik sunmaz.
```

**Tam açıklama – Türkçe**
```
Zevora IPTV, kendi M3U listeni ya da Xtream hesabını ekleyip canlı TV, film ve dizileri tek yerde, sade ve hızlı bir arayüzle izlemeni sağlayan bir medya oynatıcıdır. Telefonda ve Android TV'de aynı rahatlıkla çalışır.

ÖNEMLİ: Uygulama hiçbir kanal, film, dizi ya da yayın aboneliği sağlamaz ve satmaz. Yalnızca yasal olarak erişim hakkın olan kaynakları ekle.

ANA SAYFA VE VİTRİN
• Canlı TV, son eklenen filmler ve diziler tek ekranda
• Odaklandığın yapımın geniş görseli, puanı ve konusu vitrinde
• Kaldığın yerden devam et, izleme listen her zaman elinin altında

CANLI TV VE TV REHBERİ
• Kategoriler, arama, favori kanallar, son izlenenler
• Her kanalda şimdiki ve sıradaki program
• Saat saat TV rehberi, arşivli kanallarda geçmiş yayınları izleme
• “Bugün TV'de”: günün maçları, filmleri ve dizileri tek listede
• Program hatırlatıcıları; aynı maç için kurulan çift hatırlatıcılar birleşir

FİLM VE DİZİLER
• Yeni eklenenler, en çok puan alanlar ve türler yatay satırlarda
• Ayrıntı sayfası: konu, yönetmen, oyuncular, içerik uyarıları
• Fragman oynatma ve fotoğraflı oyuncu kartları
• “Ne izlesem?”: türe göre 3 öneri ya da “Şaşırt beni”
• Diziler sezon sezon, bölüm ilerlemesi ve yeni bölüm takibi

SPOR
• Fikstür, canlı skor ve puan durumu
• Maç ayrıntısı: olaylar, kadro ve istatistik
• Takım takibi ve maç hatırlatıcısı; maçı yayınlayan kanalı bulma

ANDROID TV
• Kumandayla tam gezinme, üstte sabit menü
• Büyük, okunaklı arayüz; canlı yayın önizlemesi ve otomatik fragman (gecikmesi ayarlanabilir)
• Telefondaki listeni QR kodla TV'ye aktar, telefondan TV'ye gönder ve yönet

DAHA FAZLASI
• Çoklu ekran, canlı yayın kaydı, film ve dizi indirme
• Radyo ve müzik, medya merkezi, resim içinde resim
• Profiller, şifreli çocuk profili, uygulama kilidi
• Renkli temalar, yedekleme ve geri yükleme, otomatik liste yenileme
• Türkçe ve İngilizce arayüz

ÜYELİK
İlk 7 gün ücretsiz dene. Sonrasında uygulamayı kullanmak için yıllık Standart üyelik gerekir. Yıllık Pro üyelik ek özellikleri açar: çoklu ekran, kayıt, indirme, birden fazla kaynak, vitrinli satırlar, fragman, oyuncu ayrıntıları, özel temalar, yedekleme, hatırlatıcılar, spor ayrıntıları, dizi ve takım takibi, telefondan TV'ye gönderme, listeyi QR kodla TV'ye aktarma, çocuk kilidi ve profiller. Abonelik Google Play üzerinden alınır ve yıllık yenilenir; istediğin zaman Google Play'de Abonelikler bölümünden iptal edebilirsin.

GİZLİLİK
Hesap gerekmez. Reklam ve izleme yoktur. Kaynakların, parolaların ve izleme geçmişin yalnızca cihazında kalır.
```

**Yenilikler – Türkçe** (≤500)
```
Yeni görünüm: üstte sabit menü, Android TV'de kumandayla daha akıcı gezinme. Vitrinde konu daha uzun, alttaki satırın başlığı görünür. Otomatik oynatma gecikmesi ayarı. Ses tuşu sessiz fragmanın sesini açar. Spor: kulüp adları ve armaları güncel. Aynı maç için kurulan çift hatırlatıcılar birleşir.
```

**English (ek dil)** – Short description (74/80)
```
Player for your own M3U and Xtream lists: live TV, movies, series, sports.
```

Full description
```
Zevora IPTV is a media player: add your own M3U playlist or Xtream account and watch live TV, movies and series in one place, with a clean and fast interface. It works just as well on phones and Android TV.

IMPORTANT: The app does not provide or sell any channels, movies, series or streaming subscriptions. Only add sources you have the legal right to access.

HOME AND SHOWCASE
• Live TV, recently added movies and series on one screen
• The focused title's wide artwork, rating and plot in the showcase
• Resume where you left off; your watchlist is always at hand

LIVE TV AND TV GUIDE
• Categories, search, favourite channels, recently watched
• Now and next programme on every channel
• Hour-by-hour TV guide; watch past programmes on channels with archive
• “Today on TV”: the day's matches, movies and series in one list
• Programme reminders; duplicate reminders for the same match are merged

MOVIES AND SERIES
• Recently added, top rated and genres in horizontal rows
• Detail page: plot, director, cast, content warnings
• Trailer playback and cast cards with photos
• “What to watch?”: 3 picks by genre, or “Surprise me”
• Series by season, episode progress and new episode follow

SPORTS
• Fixtures, live scores and standings
• Match details: events, line-ups and statistics
• Team follow and match reminders; find the channel showing the match

ANDROID TV
• Full remote-control navigation with a fixed top menu
• Large, readable interface; live preview and automatic trailers (adjustable delay)
• Move your phone's list to the TV with a QR code, send from phone to TV and control it

MORE
• Multi-screen, live recording, movie and series downloads
• Radio and music, media centre, picture-in-picture
• Profiles, PIN-protected kids profile, app lock
• Colour themes, backup and restore, automatic list refresh
• Turkish and English interface

MEMBERSHIP
Try it free for 7 days. After that a yearly Standard membership is needed to keep using the app. A yearly Pro membership unlocks extra features: multi-screen, recording, downloads, multiple sources, showcase rows, trailers, cast details, special themes, backup, reminders, sports details, series and team follow, sending from phone to TV, moving your list to the TV by QR code, kids lock and profiles. Subscriptions are bought through Google Play and renew yearly; cancel any time in Google Play under Subscriptions.

PRIVACY
No account needed. No ads, no tracking. Your sources, passwords and watch history stay on your device.
```

What's new
```
New look: fixed top menu and smoother remote navigation on Android TV. Longer plot in the showcase; the next row's title stays visible. Autoplay delay setting. Volume keys unmute a muted trailer. Sports: up-to-date club names and crests. Duplicate reminders for the same match are merged.
```

**Kategori:** Video Oynatıcılar ve Düzenleyiciler. **Etiketler:** Medya oynatıcı. **İletişim e-postası:** karagozyazilim12@gmail.com (zorunlu). **Gizlilik politikası URL'si:**
```
https://github.com/YonetimMerkezi/-ptvplayer/blob/main/gizlilik-politikasi.md
```

### Görseller (13 Aralık 2026, yeni arayüz, logo renkleri)

Klasör `play/graphics`. Telefondan indirmek için GitHub > Releases > “Google Play paketi” (etiket `play`) > `play-gorselleri.zip` (klasör düzeniyle aynı). Hepsi gerçek uygulama ekranıdır; tema “Neon cam” (logoya en yakın lacivert-mor; 13 Aralık akşamı temalar yenilendi, yeni marka teması “Zevora”: görseller yeniden üretilmeli). Çerçeveler logonun renkleriyle hazırlandı: lacivert zemin, camgöbeği → mavi → mor geçiş.

- Uygulama simgesi 512×512: `simge-512.png`
- Öne çıkan görsel 1024×500: `ozne-cikan-gorsel-1024x500.png`
- Android TV afişi 1280×720: `tv-afisi-1280x720.png`
- Telefon 1080×1920 (Play en fazla 8 alır; önerilen sıra 01–08): `telefon/01-ana-sayfa` · `02-film-vitrini` · `03-canli-tv` · `04-tv-rehberi` · `05-ne-izlesem` · `06-spor` · `07-film-ayrintisi` · `08-bugun-tvde`; yedek: `09-diziler`, `10-ayarlar`
- Android TV 1920×1080 (en az 1, en çok 8): `tv/tv-1-ana-sayfa` · `tv-2-film-ayrintisi` · `tv-3-canli-tv` · `tv-4-tv-rehberi` · `tv-5-spor` · `tv-6-film-vitrini`
- 7 ve 10 inç tablet görselleri isteğe bağlıdır; istenirse telefon görselleri de yüklenebilir.

**Telif:** Görsellerdeki kanal, film, dizi, kişi, takım ve program adları uydurmadır; afişler, kanal logoları ve takım armaları `play/ekran/demo-sunucu.mjs` içinde çizilir. Hiçbir gerçek marka, yapım ya da fotoğraf yoktur. Tek istisna Spor ekranındaki lig sekmeleri (“Süper Lig” gibi): bunlar uygulamanın kendi ekranıdır; inceleme sorun çıkarırsa `06-spor` ve `tv-5-spor` yerine yedekler kullanılır.

**Telifi dolmuş gerçek afişler (isteğe bağlı):** Commons'ta “Public domain” işaretli 18 film afişi bulundu: `play/ekran/afis-adaylari.json` (dosya adı, lisans, kaynak sayfası). Resimler `upload.wikimedia.org` adresinden indirilir. Bu adres açılınca afişler `play/ekran/afisler/` klasörüne konur, `afisler.json` (ad, yıl, tür, puan, konu, dosya) yazılır ve görseller yeniden üretilir. Bu filmler o zaman demo kataloğun başına eklenir. Kamu malı olsa da afişte gerçek film adı görünür; Play incelemesinde sorun çıkma ihtimali çizilmiş afişlerden biraz daha yüksektir.

**Yeniden üretmek:** `node play/ekran/cek.mjs` (uygulama ekranlarını demo sunucuyla çeker, `play/ekran/ham/`), ardından `node play/ekran/kompoz.mjs` (çerçeveli mağaza ve sosyal medya görselleri). Uygulama arayüzü değişince iki komutu çalıştırmak yeter.

Eski yeşil temalı görseller (eski arayüz) `play/eski-gorseller/` altında saklandı, artık yüklenmez.

## 4. Uygulama içeriği formları

| Form | Yanıt |
|---|---|
| Gizlilik politikası | Yukarıdaki adres |
| Reklamlar | **Hayır** (AdMob eklenince güncelle) |
| Uygulama erişimi | **Tüm veya bazı bölümler kısıtlı** → inceleme notunu yapıştır (Bölüm 6) |
| Hedef kitle | **Yalnız 18 yaş ve üzeri** (kullanıcı kendi kaynağını ekler; Aileler programına girmez) |
| Haber uygulaması | Hayır |
| COVID-19 | Hayır |
| Finansal özellikler | Yok |
| Sağlık uygulaması | Hayır |
| Hesap silme | Uygulamada hesap oluşturulmaz → uygulanmaz |
| İçerik derecelendirme (IARC) | Kategori: “Medya/video oynatıcı ya da diğer”. Şiddet, cinsellik, kumar, uyuşturucu, küfür: **yok**. Kullanıcılar harici içerik izleyebilir: **evet**; kullanıcılar birbiriyle iletişim kurmaz: **hayır**; konum paylaşımı: **hayır**; dijital satın alma: **evet** (abonelik). Sonuç yüksek yaş çıkabilir, kabul et. |

## 5. Veri güvenliği formu

Önerilen (ihtiyatlı) yanıt. Uygulama film/dizi adlarını eşleştirme için dış hizmetlere gönderir. Ayrıca Google Play sürümü, tek cihaz kuralı için üyelik sunucumuza rastgele bir cihaz kimliği ve aboneliğin geri döndürülemez özetini gönderir (gizlilik politikası, “Üyelik ve ödeme”).

- Uygulama kullanıcı verisi **topluyor veya paylaşıyor mu?** → **Evet, topluyor**
- **Şifreleme:** veri aktarılırken şifreleniyor → **Evet**
- **Silme talebi yolu:** **Hayır** (veri kişiye bağlı değil; politikada yazıyor)
- **Uygulama etkinliği → Diğer eylemler** (film/dizi ve oyuncu adı; eşleştirme, fotoğraf ve fragman araması için)
  - Toplanıyor: **Evet** · Paylaşılıyor: **Hayır** · Amaç: **Uygulama işlevselliği** · Zorunlu: **Evet** · Kişiye bağlı: **Hayır**
- **Cihaz veya diğer kimlikler** (uygulamanın ürettiği rastgele cihaz kimliği; yalnız Google Play sürümünde ve abonelik varken)
  - Toplanıyor: **Evet** · Paylaşılıyor: **Hayır** · Geçici işleniyor: **Hayır** (kayıt tutulur)
  - Amaç: **Uygulama işlevselliği** ve **Dolandırıcılık önleme, güvenlik ve uyumluluk** (bir aboneliğin aynı anda bir telefon ve bir TV'de kullanılması)
  - Zorunlu: **Evet** (abonelik varsa) · Kişiye bağlı: **Hayır** (ad, e-posta, hesap gönderilmez)
- Diğer tüm türler (konum, kişisel bilgi, finansal bilgi, mesajlar, fotoğraf/video, ses, dosya, takvim, kişiler, web gezinme): **toplanmıyor**
- Satın alma geçmişi: beyan gerekmez, Google Play yönetiyor.
- Fragman gömülü bir video oynatıcıyla gösterilir ve oynatıcıyı sağlayan şirketin sunucularından yüklenir; oyuncu fotoğrafları Wikimedia Commons'tan gelir. Bunlar gizlilik politikasında yazılı. Play formu üçüncü taraf paylaşımını sorarsa gömülü oynatıcıyı da değerlendir; karar Play'in kendi tanımına göre senindir.

## 6. İzin ve hizmet beyanları, inceleme notu

**Ön plan hizmeti – veri senkronizasyonu (dataSync)**
```
Kullanıcının başlattığı film/dizi indirmesi ve kullanıcının önceden kurduğu zamanlı canlı yayın kaydı. Çalışırken bildirimde görünür, bildirimden durdurulabilir. Android 15 süre sınırında hizmet kendiliğinden durur.
```
**Ön plan hizmeti – medya oynatma (mediaPlayback)**
```
Kullanıcı ekranı kapatsa ya da başka uygulamaya geçse de seçtiği sesin çalmaya devam etmesi. Medya bildirimi görünür, oynatma bildirimden durdurulabilir.
```
Play her tür için **kısa bir ekran videosu** (YouTube'da liste dışı bağlantı) ister: (1) Film seç > İndir > bildirimde indirme görünür; (2) Canlı kanal > Kayıt kur > kayıt bildirimi; (3) Ses çal > ekranı kapat > bildirimden durdur.

**Tam zamanlı alarm (SCHEDULE_EXACT_ALARM)**
```
Kullanıcının seçtiği saatte başlayan zamanlı kayıt ve program/maç hatırlatıcıları. Zaman kaymasız çalışması uygulamanın temel işlevidir.
```

**Uygulama erişimi (inceleme notu)**
```
Zevora IPTV bir medya oynatıcıdır; kanal, film ya da dizi sağlamaz. Kullanıcı kendi M3U listesini ya da Xtream hesabını ekler. İncelemek için: Ana ekran > Kaynak ekle > “M3U bağlantısı” > şu adresi girin:
https://raw.githubusercontent.com/YonetimMerkezi/-ptvplayer/main/play/demo.m3u
Bu liste yalnızca herkese açık test akışlarını içerir. Üyelik: ilk 7 gün deneme açıktır; sonrası Google Play aboneliğidir (lisans test hesabıyla denenebilir).
```
(Test akışları bu ortamdan doğrulanamadı; açılmıyorsa `play/demo.m3u` içindeki adresleri değiştir.)

## 7. Abonelik ürünleri (Para kazanma > Ürünler > Abonelikler)

Ürün kimlikleri **tam olarak** şöyle olmalı (uygulama bunları arıyor):

| Ürün kimliği | Ad | Temel plan |
|---|---|---|
| `uyelik_standart` | Standart üyelik | Yıllık (P1Y), otomatik yenilenir |
| `uyelik_pro` | Pro üyelik | Yıllık (P1Y), otomatik yenilenir |

Fiyatı sen belirlersin. Her ürüne temel plan ekleyip **etkinleştir**. Deneme istersen “Yeni müşteri edinme” teklifi ekle (ör. 1 hafta ücretsiz): uygulama bunu uygun kullanıcıya otomatik gösterir. Test için Ayarlar > Lisans testi'ne Gmail adresini ekle; ürünler etkinleşince dahili/kapalı testte sandbox ödemeyle dene.

## 8. Yayın öncesi son kontrol

- Telefon ve TV'de en son APK'yı dene: kenar boşlukları, geri tuşu, kayıt/indirme.
- Kapalı testte: abonelik al, iptal et, hak kalkıyor mu bak.
- AdMob eklenirse: gizlilik politikası, Veri güvenliği ve Reklamlar formu güncellenir.
