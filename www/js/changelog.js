// Yenilikler: en yeni üstte. id her sürümde bir artar; güncellemeden sonra görülmemiş kayıtlar bir kez gösterilir.
// CI, en yeni kaydı güncelleme penceresinde göstermek üzere notes.txt'ye yazar (scripts/build-www.mjs).
export const CHANGELOG = [
  { id: 332, title: 'TV kutularında donan ve yeşil kalan kanallar', items: [
    'Ses gelip görüntünün donduğu ya da yeşil kaldığı Full HD ve Ultra HD kanallar için oynatıcı yenilendi.',
    'Çözücü takılırsa uygulama birkaç saniyede başka bir yol dener, çalışanı hatırlar.',
    'TV’de görüntü doğrudan video katmanında gösterilir.',
    'Üst menüden aşağı ok artık Güncelle düğmesine iner.',
    'TiviMate görünümünde kategorilerden sağ ok kanal adına geçer.',
  ] },
  { id: 331, title: 'Maçlar: doğru saat, kanal ve logo', items: [
    'Aynı maç artık iki kez görünmez; 3 saat geri çıkan maçlar düzeldi.',
    'Yayın kanalı bulunamayan maçlara kanal bilgisi geldi.',
    'Türkiye’deki 3. Lig dahil bütün takımların logosu gösterilir.',
    'LiveScore açılmazsa kupa ve Avrupa ligleri Mackolik’ten, canlı skorla gelir.',
    'Yeşil saha yerine temanızın renginde maç kartları.',
  ] },
  { id: 330, title: 'Tema değiştirme düzeltildi', items: [
    'Telefonda “Uygulama teması › Değiştir” sayfası artık pencerenin arkasında kalmıyor.',
  ] },
  { id: 329, title: 'Favoriler TV ana ekranında, ayarlar tek yerde', items: [
    'Android TV ana ekranına “Favori filmler” ve “Favori diziler” satırları geldi.',
    'Yeni satır için TV bir kez izin sorar; onaylayınca ana ekranda görünür.',
    'Tema, düzen, yazı, odak rengi ve animasyon ayarları “Arayüz ve görünüm” sayfasında toplandı.',
    'Aynı işi yapan ya da etkisi olmayan ayarlar kaldırıldı.',
  ] },
  { id: 328, title: 'TV’de akıcı menüler, kumandayla favori', items: [
    'TV’de menüler arası geçiş ve odak hızlandı; “Bugün” sayfası artık donmaz.',
    'Kanal, film ya da dizide Tamam’ı basılı tutun: “Favorilere ekle”.',
    'Filmler ve Diziler’e de “Favoriler” satırı geldi.',
    'Kumandanın Geri tuşu açık sayfayı kapatır; uygulamadan çıkmadan önce sorar.',
    'Canlı TV, Filmler ve Diziler büyük listelerde daha hızlı açılır.',
    'Rehbere yeni bir kaynak eklendi; spor sayfasında eksik maçlar geri geldi.',
    'Yavaş ya da kapalı veri kaynağı beklenmez, yedeği hemen denenir.',
  ] },
  { id: 327, title: 'TiviMate tarzı Canlı TV daha hızlı', items: [
    'Rehber ızgarası 12 saatlik çizilir; açılış ve kategori değişimi hızlandı.',
    'Kanallar 16\'lık parçalarla yüklenir; aşağı indikçe sıradakiler eklenir.',
    'Ekranda görünmeyen kanal satırları çizilmez; kaydırma akıcı.',
  ] },
  { id: 326, title: 'TiviMate tarzı: önizleme ve sol menü', items: [
    'Canlı TV önizlemesi "Önizleme oynat" ayarı kapalıyken de çalışır.',
    'Tam ekrandan dönünce kanal üstteki pencerede oynamayı sürdürür.',
    'Puan durumu ve diğer sayfalarda satır başında sol ok sol menüyü açar.',
  ] },
  { id: 325, title: 'TiviMate tarzı: daha hızlı ve akıcı gezinme', items: [
    'Sol menüde bir öğenin üzerine gelince bölümü sağda hemen açılır; odak menüde kalır.',
    'Canlı TV\'de kanalın üzerinde durunca kanal önizlemede açılır; Tamam tam ekran yapar.',
    'Menü ve kategori geçişleri hafifletildi; eski TV kutularında da akıcı.',
    'Puan durumu tablosu düz zeminde, okunur.',
    'Oynatıcıdaki maç panelinde aşağı ok Puan durumu düğmesine iner.',
  ] },
  { id: 324, title: 'TiviMate tarzı arayüz: daha okunur ölçek', items: [
    'Yazılar, sol menü ve kategoriler büyütüldü; TV\'de rahat okunur.',
    'Filmler ve dizilerde arka plan afişi tüm ekranı kaplar.',
    'Spor sayfasında maç listesi düz zemin üzerinde, daha büyük ve belirgin.',
  ] },
  {
    id: 323,
    title: 'TiviMate tarzı arayüz: kumanda akışı, küçük ölçek, tema uyumu',
    items: [
      'Seçim Ayarlar › Arayüz’de üçüncü kart; açılışta içerik tam ekran',
      'Sol ok: önce kategoriler (menü simgeli), sonra yazılı menü; içerik sağa kayar',
      'Menüde sağ ok/Tamam bölümün kategorilerini açar; gezerken içerik anında değişir',
      'Canlı TV: solda program bilgisi, sağda önizleme; Spor: kategoriler ve maç programı',
      'Daha küçük ölçek, menü+kategoriler en fazla yarım ekran; tüm temalarla uyumlu',
    ],
  },
  {
    id: 322,
    title: 'Yeni: TiviMate tarzı arayüz',
    items: [
      'Ayarlar › Ana ekran › Arayüz: Klasik, Yeni ya da TiviMate tarzı',
      'Soldan açılan menü; açılınca içerik sağa kayar',
      'TV: solda gruplar, üstte önizleme, altta EPG ızgarası (eksik rehber kısa EPG ile dolar)',
      'Film/Dizi: solda kategoriler, üstte bilgi, altta afişler',
      'Oynatırken Tamam kanal listesini açar; telefonda menü ☰',
    ],
  },
  {
    id: 321,
    title: 'Maçlar sayfası: TFF 3. Lig gibi LiveScore\'da hiç olmayan liglerde artık Mackolik de her zaman denenir',
    items: [
      'LiveScore isteği ağ olarak başarılı olsa da LiveScore\'da hiç olmayan bir lig (ör. TFF 3. Lig) için artık Mackolik de denir',
      'Eskiden Mackolik yalnız LiveScore isteği tamamen başarısız olduğunda deneniyordu; bu liglerdeki maçlar listede hep skorsuz kalıyordu',
    ],
  },
  {
    id: 320,
    title: 'Maçlar sayfası: yayın sitesinden gelen maçlar için skor/logo denemesi artık tek seferle sınırlı değil',
    items: [
      'LiveScore/Mackolik karşılığı ilk denemede ağ hatasıyla bulunamayan maç artık kalkıştan sonraki 3 saat boyunca yeniden denenir',
      'Eskiden bu tek seferlik hatadan sonra o maç elle yenileyene kadar listede skorsuz ve logosuz kalıyordu',
    ],
  },
  {
    id: 319,
    title: 'Maç ayrıntısı: LiveScore listede bulunan maçta ayrıntı isteği zaman aşımına uğrarsa skor kaybolmuyor',
    items: [
      'Gün listesinde maç bulunup da ayrıntı (olay/istatistik) isteği zaman aşımına uğradığında artık liste skorundan gösterilir',
      'Örnek: Ankaraspor - Elazığspor gibi alt lig maçlarında olay/kadro gelmese de en azından skor ve durum görünür',
    ],
  },
  {
    id: 318,
    title: 'Maç ayrıntısı: LiveScore\'da da bulunamayan alt lig maçında Mackolik denenir',
    items: [
      'TFF 2/3. Lig gibi LiveScore\'un da zayıf kaldığı maçlarda artık Mackolik ikinci bir kaynak olarak denenir',
      'Orada bulunursa olay ve kadro olmasa da en azından skor ve durum "ayrıntı yok" yerine gösterilir',
    ],
  },
  {
    id: 317,
    title: 'Maç ayrıntısı: ESPN\'in bilmediği liglerde artık boşuna denenmiyor',
    items: [
      'TFF 2. Lig gibi ESPN\'in izlemediği bir ligin maçında, LiveScore karşılığı da bulunamayınca ayrıntı ekranı yine de ESPN\'e soruyordu; ESPN bu ligi tanımadığı için "HTTP 400" ya da uzun bir bekleme sonrası zaman aşımıyla sonuçlanıyordu',
      'Artık ESPN yalnız bildiği 12 ligde denenir, bilinmeyen liglerde "bu maç için ayrıntı verisi bulunamadı" hemen gösterilir',
    ],
  },
  {
    id: 316,
    title: 'Maç ayrıntısı: ESPN\'in ilk adresi ağda hata verince artık ikinci adres deneniyor',
    items: [
      'Bazı ağlarda ESPN\'in ilk adresi "HTTP 400" gibi hata veriyordu; maç listesi otomatik ikinci adrese geçtiği için doğru görünüyordu ama maç ayrıntısı (olaylar, kadro, istatistik) hâlâ ilk adresi denediği için alınamıyordu',
      'Maç ayrıntısı ekranı da artık listeyle aynı şekilde iki ESPN adresini de sırayla dener',
    ],
  },
  {
    id: 315,
    title: 'Anasayfada kumandayla aşağı inerken odak artık kaymıyor',
    items: [
      '"Ne izleyeceğine karar veremedin mi?" gibi telefon dikeyinde alt alta dizilen, ekrandan uzun bölümlerde kumandayla aşağı inince görünüm bir aşağı bir yukarı kaymıyor; odaktaki kart yerinde kalıyor',
    ],
  },
  {
    id: 314,
    title: 'Dizi bölümleri artık yanlışlıkla film sayılmıyor',
    items: [
      'Bazı sağlayıcılar dizi bölümlerini /movie/ ya da /live/ adresiyle gönderiyor; adında "1. Bölüm" gibi bölüm bilgisi varsa artık yine dizi sayılıyor, "Son eklenen filmler" satırına düşmüyor',
      'Bu düzeltme listeyi yeniden çektiğinde geçerli olur: Ayarlar > kaynağı Yenile',
    ],
  },
  {
    id: 313,
    title: 'Maç paneli: veri gelince odak artık kaybolmuyor',
    items: [
      'Kumandayla maç paneline girilince istatistikler yüklenir yüklenmez odak panelden çıkıp kayboluyordu; artık aynı düğmede (kapat ya da Puan durumu) kalıyor, 30 saniyelik tazelemede de',
    ],
  },
  {
    id: 312,
    title: 'Kumanda: üst menüden aşağı ok artık içeriğe iniyor',
    items: [
      'Üst menüden araç düğmelerine (arama, mikrofon, sıralama, kumanda) inildikten sonra aşağı ok artık takılı kalmıyor; Ayarlar, güncelleme düğmesi ve diğer bütün sayfaların içeriğine iniyor',
    ],
  },
  {
    id: 311,
    title: 'Maç paneli: kumandada odak ve kanal listesiyle çakışma düzeltildi',
    items: [
      'TV\'de maç paneli açılınca kumandada odak artık panele giriyor (kapat düğmesi, varsa Puan durumu); Geri ya da kapat panelden çıkınca odak Maç düğmesine dönüyor',
      'Kanal listesi açılınca maç paneli artık üst üste binmiyor; kanal listesi öncelikli olup maç paneli kapanıyor',
    ],
  },
  {
    id: 310,
    title: 'Kumanda gezintisi, kilit, vitrin okunabilirliği ve Arayüz ayarları',
    items: [
      'Oynatıcı kilitliyken kumandada oklar ve Tamam kilit açma düğmesine gider; odakta simge ve yazı birlikte görünür',
      'Üst menüden aşağı ok önce arama, mikrofon, sıralama ve kumanda düğmelerine, tekrar aşağı listelere iner; listenin üstünden yukarı ok önce vitrindeki Oynat, Fragman ve Sesi aç düğmelerine uğrar',
      'Odak kenarlığı vitrinde, menüde ve spor ekranında kesilmiyor; vitrin açıklaması açık renkli afişlerde de okunuyor',
      'Maç ayrıntısı ve oynatıcıdaki maç panelinde Puan durumu düğmesi var',
      'Ayarlar > Arayüz: yeni/klasik düzen seçimi, vitrin dönüşü ve süresi, odak halkası rengi, yazı boyutu, bölüm sırası',
    ],
  },
  {
    id: 309,
    title: 'Maç paneli: kırmızı kartlar ve 30 saniyede bir tazeleme',
    items: [
      'Maç olaylarında kırmızı kartlar da var (ikinci sarıdan olanlar belirtiliyor); Spor sayfasındaki maç ayrıntısında da',
      'Oynatıcıdaki maç paneli 30 saniyede bir tazeleniyor; en altta son güncelleme saati yazıyor. Önizlemeden tam ekrana geçince panel kapanmıyor',
    ],
  },
  {
    id: 308,
    title: 'Oynatıcı: bütün düğmeler görünür, maç paneli dikeyde kayar',
    items: [
      'Oynatıcı (yatay): bütün düğmeler çubukta; yalnız sığmayanlar “Diğer”de. Maç paneli açıkken düğmeler, başlık ve rehber şeridi panelin solunda kalır, altında kalmaz',
      'Oynatıcı (dikey): maç paneli opak ve parmakla kayar; bütün istatistikler ve olaylar okunur',
    ],
  },
  {
    id: 307,
    title: 'Maç paneli: tam ekran boyu ve takım renkleri',
    items: ['Oynatıcıdaki maç paneli ekranın sağında tüm yüksekliği kullanıyor; istatistikler ve son olaylar kesilmeden sığıyor. Her takımın sayıları ve çubukları kendi renginde; renkler birbirine yakınsa ayırt edilebilir iki renk kullanılıyor'],
  },
  {
    id: 306,
    title: 'Canlı maçlar: dakika ve sonuç takılı kalmıyor',
    items: ['Spor ve ana sayfa: LiveScore maçları (EFL Cup, Kral Kupası, İtalya Kupası…) artık dakikada bir maçın kendi küçük skor tablosundan güncelleniyor; günün büyük listesi alınamasa ya da maç dünün listesinde kalsa da dakika, skor ve “MS” doğru görünür'],
  },
  {
    id: 305,
    title: 'Maç izlerken canlı istatistik',
    items: [
      'Oynatıcı: maç yayınında araç çubuğunda “Maç” düğmesi; basınca sağda skor, dakika, istatistikler (topa sahip olma, şut, korner, faul…) ve son olaylar açılır, dakikada bir güncellenir',
      'Maç kanalı Spor sayfasından ya da Futbol satırından açıldıysa o maç, değilse rehberde maçın göründüğü kanal tanınır; Geri tuşu önce paneli kapatır',
    ],
  },
  {
    id: 304,
    title: 'Canlı maç dakikası güncel',
    items: [
      'Spor: Süper Lig, Şampiyonlar Ligi ve büyük liglerde canlı dakika ve skor dakikada bir taze adresten alınıyor (önceki kaynak 8 dakikaya kadar eski veri veriyordu; devre arasında 37\' görünüyordu)',
      'Ana sayfa Futbol satırı: canlı maç varken skor ve dakika dakikada bir tazeleniyor (EFL Cup, Kral Kupası gibi LiveScore maçları dahil)',
    ],
  },
  {
    id: 303,
    title: 'Futbol satırı: doğru kanal, arkada fragman yok',
    items: [
      'Ana sayfa Futbol satırı: maçın kanalı artık rehberle doğrulanıyor; yayıncının birden çok kanalı varsa (S Sport Plus 1, 2…) tahmin edilmez, kart Spor sayfasını açar',
      'Maç vitrini açılınca arkadaki film vitrininin fragmanı durur; görüntüsüz sesli oynamıyor',
    ],
  },
  {
    id: 302,
    title: 'Oynatıcı: “Intro atla” düğmesi yerinde kalıyor',
    items: ['Oynatıcı: “Intro atla” düğmesi seçilince sağdan sola kayıyor ve basış boşa gidiyordu; artık yerinde kalıyor ve ilk basışta introyu atlıyor'],
  },
  {
    id: 301,
    title: 'Maç teması: stadyum zemini, büyük armalar, Futbol satırı',
    items: [
      'Ana sayfa: yeni Futbol satırı; canlı ve yaklaşan maçlar takım renkli büyük kartlarda, yayın kanalı listende varsa karttan doğrudan açılır',
      'Ana sayfa (TV): Futbol satırına inince üstte büyük armalı maç vitrini ve stadyum fotoğrafı',
      'Spor sayfası ve maç ayrıntısı: gece stadyumu arka planı, saha zeminli skor kartı, büyük armalar ve lig logoları',
    ],
  },
  {
    id: 300,
    title: 'Maçlar: yalnız önemli ligler ve turnuvalar',
    items: [
      'Spor: Türkiye’nin bütün resmî maçları, Şampiyonlar Ligi, Avrupa ve Konferans Ligi, büyük 5 lig ve kupaları, Hollanda, Portekiz, Belçika, İskoçya ve Suudi Arabistan birinci ligleri, Dünya Kupası, EURO, Uluslar Ligi ve Copa América listeleniyor',
      'Yabancı alt ligler, küçük ülke ligleri ve diğer kıtaların kulüp maçları artık listeye girmiyor; takip ettiğin takımın maçı hangi ligde olursa olsun görünür',
    ],
  },
  {
    id: 299,
    title: 'Erzurumspor FK arması puan durumunda da güncel',
    items: [
      'Spor: Erzurumspor FK’nın güncel arması puan durumu dahil her yerde; “Erzurum BB”, “Erzurum FK”, “Erzurumspor F.K.” gibi bütün yazımlar tanınıyor ve arma uygulamanın içinden geliyor',
    ],
  },
  {
    id: 298,
    title: 'Maç takviminde yeni yedek, kulüp sözlüğü genişledi',
    items: [
      'Spor: LiveScore alınamazsa Mackolik’in yanında sunucudaki maç takvimi de kullanılır; büyük Avrupa ligleri, UEFA ve milli maçlar da gelir',
      'Kulüp sözlüğü yaklaşık 1.400 kulübe çıktı (İtalyan kulüpleri dahil); farklı dillerdeki kulüp adları maçlarda ve kanal eşleştirmede birleşiyor',
    ],
  },
  {
    id: 297,
    title: 'Film listesi tekrarsız, M3U dizileri doğru',
    items: [
      'Bugün TV’de › Film: aynı film hem rehberde hem film akışında varsa tek satır; saat ve açıklama rehberden',
      'Film akışında süre artık sabit 2 saat değil: rehberdeki gerçek bitiş ya da sonraki programın başlangıcı',
      'M3U listelerinde “1. Sezon 5. Bölüm”, “12. Bölüm”, “S2 B3” gibi Türkçe bölüm adları dizi olarak gruplanıyor',
    ],
  },
  {
    id: 296,
    title: 'Logolar ve oyuncu fotoğrafları için yedekler',
    items: [
      'Listede logosu olmayan ya da logosu açılmayan kanallarda kanal logosu ortak logo veritabanından geliyor',
      'Kulüp arması açılmazsa ikinci bir kaynaktaki arma deneniyor',
      'Fotoğrafı bulunamayan oyuncularda TVmaze ve Vikipedi de deneniyor',
    ],
  },
  {
    id: 295,
    title: 'Takım adları her dilde eşleşiyor',
    items: [
      'Kulüp sözlüğü: bir kulübün Türkçe, İngilizce ve yerel adları (Kızılyıldız, Crvena zvezda, Red Star Belgrade) aynı takım sayılıyor',
      'Maçlar kaynaklar arasında daha az çift görünüyor; rehberde Türkçe yazılan maç yayınları ve favori takımlar daha iyi tanınıyor',
    ],
  },
  {
    id: 294,
    title: 'Maçların yayın kanalları iki kaynaktan',
    items: [
      'Bugün ve yarının maçlarında iki yayın akışı sitesi birleşiyor: bir sitede eksik maç ötekinden geliyor, kanallar birleşiyor',
      'TheSportsDB’nin Türkiye yayın listesi de her gün kanal bilgisine ekleniyor',
      'Rehberde maçın kanalında maç saatini kapsayan yayın, adı “Canlı Maç” olsa da “Rehberinizde” altında gösteriliyor',
    ],
  },
  {
    id: 293,
    title: 'Bugün TV’de: film, dizi ve spor ayrımı güçlendi',
    items: [
      'Rehberde türü yazmayan programlar sunucuda bir kez tanınıyor (TVmaze, Wikidata, Cinemeta); film ve dizi sekmeleri daha dolu',
      'Rehber, Digiturk, D-Smart, TV+ ve Türksat Kablo yayın akışlarıyla genişledi',
      'Spor ekranının maç listesi, rehberde “Canlı Maç” gibi yazılan maç yayınlarını da Spor sekmesine taşıyor',
      'Haber ve yarışma programları artık film diye aranmıyor; dizi olduğu anlaşılan program Dizi sekmesine giriyor',
    ],
  },
  {
    id: 292,
    title: 'Vizyondaki filmlerin Türkçe konusu',
    items: [
      'Vizyondaki filmlerin konusu artık sinema sitesinin Türkçe özetinden geliyor; makine çevirisi yalnız başka kaynak yoksa',
      'Bilgi ekranında süre, tür, yönetmen ve oyuncular da sinema sitesinden tamamlanıyor',
      'Konu listede yoksa filmin kendi sayfası, o da yoksa Türkçe Vikipedi deneniyor',
    ],
  },
  {
    id: 291,
    title: 'Film yayın akışı yeniden doldu',
    items: [
      'Bugün TV’de › Film: TV Yayın Akışı sitesinin saat yazımı değişmişti, filmler okunamıyordu; yeniden okunuyor',
      'Yarının filmleri de bu kaynaktan geliyor',
    ],
  },
  {
    id: 290,
    title: 'Canlı TV vitrini tam ekran',
    items: [
      'Vitrinde kanal yayını başladıktan birkaç saniye sonra fragmandaki gibi tam ekrana geçer: menü, bilgiler ve gölge solar',
      'Herhangi bir tuş ya da Geri arayüzü geri getirir (kanal değişmez); tuşa basılmazsa yine tam ekrana döner. Ses tuşu yalnız sesi değiştirir',
    ],
  },
  {
    id: 289,
    title: 'Vitrinde kanal yayını ve fragman sesi',
    items: [
      'Ana sayfada ve Canlı TV’de kanalın üstünde durunca vitrinde yayın yeniden başlıyor (bekleme sayacı sürekli sıfırlanıyordu)',
      'TV’de fragman yavaş açılınca sessize düşmüyor; düşse de yalnız o fragman sessiz kalıyor',
      'Tam ekran fragman sessizse Tamam tuşu sesi açar; cihazın ses düzeyi değişince ses tuşu da açar',
    ],
  },
  {
    id: 288,
    title: 'Canlı TV vitrininde yayın ve tema zemini',
    items: [
      'Canlı TV vitrininde odaktaki kanalın yayını Filmler’deki fragman gibi ekranın arkasını kaplar, kenarları gölgelenir; bazı TV kutularında yayının hiç başlamaması düzeldi',
      'TV’de vitrin görseli sağ üstte kendi kenarında solar: yeni ve eski arayüzde temanın zemini ve çizimi görünür',
      'Yeni temalarda üst menü ve kategori satırlarının zemini daha saydam',
    ],
  },
  {
    id: 287,
    title: '10 yeni tema: tema merkezi büyüdü',
    items: [
      'Yeni temalar: Aurel, Titania, Noirfilm, Arena, Aurora, Vesta, Orion, Cinema X, Nexus ve Lumina',
      'Hepsinin Polaris gibi açık ve koyu modu var: Ayarlar › Uygulama teması › Koyu mod / Açık mod',
      'Her temanın kendi zemin çizimi, başlık yazı tipi, düğme ve menü biçimi var; üst menü yarı saydam ve yuvarlak köşeli',
    ],
  },
  {
    id: 286,
    title: 'Yeni tema: Polaris',
    items: [
      'Yeni tema: Polaris. Kuzey ışıkları ve karlı dağ görseli, turkuaz vurgu',
      "Polaris'in açık ve koyu modu var: Ayarlar › Uygulama teması › Koyu mod / Açık mod",
    ],
  },
  {
    id: 285,
    title: 'TV vitrininde daha uzun konu',
    items: [
      'TV vitrininde konu Filmler ve Dizilerde 3, ana sayfada 2 satıra kadar okunur',
    ],
  },
  {
    id: 284,
    title: 'Spor arması, film ayrıntısı ve öneri bölümü',
    items: [
      'Film ve dizi ayrıntısında görsel ekranın sağını üstten alta kaplar; sağ alt köşe boş ve karanlık kalmaz',
      'Telefonda “Ne izleyeceğine karar veremedin mi?” bölümünün başlığı, türleri ve filmleri çerçevenin içinde kalır; sağda taşmaz',
      'Spor: Erzurumspor FK her yerde güncel adı ve armasıyla görünür; puan durumundaki “Erzurum BB” ile aynı takım sayılır',
    ],
  },
  {
    id: 283,
    title: 'TV: menü simgeleri ve fragman sesi',
    items: [
      'Üst menünün son öğesinde sağ ok mikrofon, arama, kumanda ve bildirim simgelerine geçer; ilk simgede sol ok menüye döner',
      'Ana sayfada bir satıra inince altındaki satırın başlığı da görünür',
      'Sessiz başlayan fragmanın sesi kumandanın ses +/− tuşuyla açılır (vitrinde ve film/dizi ayrıntısında)',
    ],
  },
  {
    id: 282,
    title: 'Vitrinde otomatik oynatma daha geç başlar',
    items: [
      'Ana sayfa, Canlı TV, Filmler ve Dizilerde bir öğenin üzerinde durunca yayın 2 sn, fragman 3 sn sonra başlar; gezinirken kasma olmaz',
      'Süre Ayarlar › Genel ayarlar › Canlı TV › Otomatik oynatma gecikmesi’nden değişir: Kısa, Orta, Uzun, Çok uzun',
      'Üst menü her sayfada aynı yerde ve boyda, bütün öğeleri görünür; üst çubuk ve ana sayfa simgeleri altında',
      'TV vitrini alçaldı: satırların altında sonraki satırın başlığı görünür, “Ne izleyeceğine karar veremedin mi?” bütün olarak sığar',
    ],
  },
  {
    id: 281,
    title: 'TV: üst menü ve sayfa düzeni',
    items: [
      'Üst menüde simge üstte, ad altta, hepsi ekrana sığar; ana sayfada solda logo',
      'Odak açılışta menüde başlar; içerikteyken Geri tuşu menüye çıkar',
      'TV Rehberi ve Bugün TV’de sıkıştı, yayın akışına yer kaldı; Medya merkezi alttan kesilmez',
      'Film ayrıntısında öneriler en altta tam genişlikte',
    ],
  },
  {
    id: 280,
    title: 'Aynı maça iki hatırlatıcı kurulmaz',
    items: [
      'Fikstürden ve TV yayın akışından aynı maça kurulan hatırlatıcılar tek plan olur (ör. “Elazigspor – Mus Spor” ile “Elazığspor – Muşspor”); lig bilgisi kalır, kanal eklenir, dokununca yayın açılır',
      'Aynı başlama saatinde takımlardan biri eşleşiyorsa rakibin adı farklı yazılsa da aynı maç sayılır; daha önce iki kez kurulmuş hatırlatıcılar da teke iner',
    ],
  },
  {
    id: 279,
    title: 'Bağlantı durumu ve listeyi uzaktan kaldırma',
    items: [
      'Ayarlar › Kaynaklar’da listenin bağlantı durumu yazar (ör. 2/2 kullanımda); sınır doluysa uyarı verir. Yayın açılamayınca oynatıcı sınırın dolu olup olmadığını da söyler',
      'Yönetici paneli › Cihazlar › Listeyi cihazlardan geri çek: liste, seçtiğiniz cihazlar dışında, telefondan aktarıldığı ya da elle girildiği her cihazdan kalkar; izleniyorsa yayın kapanır',
      'Liste aktarılan TV’ler panelde listelenir, tek dokunuşla engellenir; engellenen cihazdaki bütün internet listeleri kalkar. Değişiklik uygulama açıksa yarım saat içinde, kapalıysa açılınca uygulanır',
    ],
  },
  {
    id: 278,
    title: 'Menü üstte, yeni vitrin',
    items: [
      'Yatay ekranda (TV, tablet) menü soldan üste taşındı: ortada hap biçiminde, kaynak adı ve sırala/ara düğmeleriyle aynı satırda; her öğenin adı yazar, sığmayınca menü yatay kayar; ana sayfanın simgeleri de aynı satırda',
      'Kumandada içeriğin en üstünde yukarı ok menüye çıkar, ◀▶ menüde gezer, aşağı ok kaldığın yere döner',
      'Vitrinde ve film ayrıntısında görsel sağda durur, sola doğru gölgelenip zemine karışır; ayrıntılar solda okunur',
    ],
  },
  {
    id: 277,
    title: 'webOS: raflı vitrin',
    items: [
      'Filmler ve Diziler’in ızgara görünümü raflı vitrin oldu: üstte odaktaki yapımın bilgisi, altında yatay raflar (İzlemeye devam et, Favoriler, kategoriler)',
      '◀▶ rafta, ▲▼ raflar arasında gezilir; yalnız ekrandaki raflar ve afişler çizilir, kategoriler yaklaştıkça yüklenir',
      'Film ve dizi ayrıntısında görsel sağda, sola doğru gölgelenir',
    ],
  },
  {
    id: 276,
    title: 'webOS: kategoriler arasında akıcı gezinme',
    items: ['Liste görünümünde kategoriler arasında gezerken sağdaki içerik her adımda yeniden yüklenmez; odak bir kategoride kısa süre durunca açılır, arka plan ön yüklemesi gezinirken bekler'],
  },
  {
    id: 275,
    title: 'webOS: açılmayan kanallarda otomatik kurtarma',
    items: ['Kanalın görüntüsü çözülemezse önce öbür biçim (HLS ↔ MPEG-TS), sonra aynı kanalın öbür sürümleri (HD/SD; HEVC/4K en son) kendiliğinden denenir; çalışan yol kanal için hatırlanır'],
  },
  {
    id: 274,
    title: 'Medya merkezi: telefondaki dosyalar TV’de',
    items: ['Telefondaki video ve müziği oynatıcıdaki “TV’de oynat” ile Android TV’de açın: dosya kopyalanmaz, aynı Wi‑Fi üzerinden telefondan akar (telefon açık kalmalı)'],
  },
  {
    id: 273,
    title: 'TV ile eşitle: ağ paylaşımları',
    items: ['Medya merkezine eklenen ağ paylaşımları (WebDAV, SMB, DLNA) telefon ile Android TV arasında eşitlenir; telefonun kendi klasörleri eşitlenmez (dosyalar telefondadır)'],
  },
  {
    id: 272,
    title: 'Medya merkezi: yeni fotoğraf görüntüleyici',
    items: [
      'Yakınlaştırma ve fotoğraf değiştirme hareketle: iki parmakla yakınlaştırma/uzaklaştırma, çift dokunuşla yakınlaştırma, yakınken sürükleme, yana kaydırınca önceki/sonraki',
      'Fotoğrafı döndürme ve ekran yönü (otomatik, yatay, dikey); telefon dönünce fotoğraf yeniden sığar',
      'Yeni araçlar: Bilgi (çözünürlük, boyut, çekim tarihi, kamera ve çekim ayarları), Paylaş, Başka uygulamada aç, Duvar kâğıdı yap, slayt süresi ve küçük resim şeridi',
    ],
  },
  {
    id: 271,
    title: 'Çoklu ekranda görüntü geri geldi',
    items: ['Çoklu ekranda ses gelip görüntü gelmemesi düzeltildi: müzik çalarının bir stili kutuların üstüne opak zemin çiziyordu'],
  },
  {
    id: 270,
    title: 'Fragmanlar: diziler ve en güncel fragman',
    items: [
      'Dizilerde en güncel bölüm fragmanı gösterilir (örneğin “45. Bölüm Fragmanı”); film listesindeki dizi bölümleri de dizi gibi aranır',
      'Aramada bölüm, sezon, yayın tarihi ve “TR ⇛” gibi önekler atılır; YouTube’un bulduğu bölüm fragmanları artık elenmez',
    ],
  },
  {
    id: 269,
    title: 'Ana sayfa: yeni öneri kartları',
    items: ['“Ne izleyeceğine karar veremedin mi?” önerileri sıra rengiyle parlayan çerçevelerde: afiş yüksekliğinde büyük sıra sayısı afişin arkasına geçer, yanında Oynat düğmesi (yatay ve dikey)'],
  },
  {
    id: 268,
    title: 'webOS: oynatıcıda tüm düğmeler görünür',
    items: ['Oynatıcı çubuğundaki tüm düğmeler görünür; yalnız ekrana sığmayanlar (örneğin yan panel açıkken) Diğer düğmesine geçer'],
  },
  {
    id: 267,
    title: 'webOS: dosya içi altyazılar, otomatik altyazı',
    items: [
      'Altyazı menüsünde “Dosya içi altyazıları oku”: film birkaç saniyeliğine yeniden açılır, filmin içindeki altyazılar listelenir ve seçilebilir',
      'Otomatik altyazı (Ayarlar › Oynatıcı): ses seçtiğiniz dilde değilse o dildeki ses ya da altyazı kendiliğinden açılır; önce dosyanın içindeki, yoksa internette bulunan altyazı',
      'Ses ve altyazı dili seçilebilir; altyazı aramasında bu dil başta gelir',
    ],
  },
  {
    id: 266,
    title: 'webOS: altyazı listesi kayıyor',
    items: ['Oynatıcıdaki seçim panellerinde (altyazı listesi dahil) satırlar ekrana sığmazsa liste aşağı kayar; gizli satır varsa kenarda ince çizgi çıkar'],
  },
  {
    id: 265,
    title: 'webOS: altyazı sesle daha uyumlu, altyazı tanısı',
    items: [
      'Altyazı listesinde filmle aynı kare hızında hazırlanmış altyazılar başta ve ✓ işaretli; satırda altyazının sürümü görünür',
      'Farklı hızda hazırlanmış altyazı seçilince hız kendiliğinden uyarlanır: altyazı film ilerledikçe kaymaz',
      'Film ya da bölüm açılınca Hata kaydına sağlayıcının altyazıya dair ne verdiği yazılır (alanlar, HLS altyazısı, gömülü altyazı, kare hızı)',
    ],
  },
  {
    id: 264,
    title: 'webOS: logo, tarih ve saat, belirgin kartlar, klasörler',
    items: [
      'Sol üstte uygulama adının önünde logo; ana sayfanın ortasında tarih ve saat',
      'Canlı renkli temalarda kartlar, paneller ve düğmeler zeminin koyu tonunda: parlak zeminde artık kaybolmuyor',
      'Kategorilerin üstünde Klasörler düğmesi: yeni klasör, yeniden adlandır, sil',
      'İçeriğin üstünde “Klasöre ekle / çıkar”: seçili kanal ya da yapım klasöre girer, çıkar',
    ],
  },
  {
    id: 263,
    title: 'webOS: ana sayfa karoları düzeltildi',
    items: ['Ana sayfa karolarında simge ve ad yeniden ortada duruyor; bir önceki sürümde kenarlara kaymış, “Ayarlar” yazısı taşıyordu'],
  },
  {
    id: 262,
    title: 'webOS: sıralama ve görünüm düğmeleri, büyük üst menü',
    items: [
      'Canlı TV, Filmler ve Dizilerde üstte kategori sırası, Liste / Izgara görünümü ve Sıralama düğmeleri',
      'Kategoriler oklarla elle taşınır; ada göre ya da sağlayıcının sırasına dizilebilir',
      'Kanallar da yeni eklenenlere göre sıralanabilir',
      'Üst menü sekmeleri daha büyük; Ana sayfaya soldaki Zevora düğmesi döner',
    ],
  },
  {
    id: 261,
    title: 'webOS: yeni Ayarlar düzeni',
    items: [
      'Ayarlar 6 bölümde: Listeler, Görünüm, Oynatıcı, Yayın ve bağlantı, Kumanda, Yardım',
      'Solda bölümler, sağda o bölümün birkaç satırı; kaydırma yok, açıklama panelin altında',
      'Açık/Kapalı ayarları anahtar olarak görünür; başka ekran açan satırlarda › işareti var',
      'Kumanda tuşları Kumanda bölümünde tek tabloda: ◀▶ hücre seçer, OK sıradaki eylemi atar',
    ],
  },
  {
    id: 260,
    title: 'webOS: Listeler düğmesi, kumanda tuşları düzeltmesi',
    items: [
      'Üst çubukta Listeler düğmesi: listeleri değiştirme, ekleme ve silme tek tuş uzakta',
      'Kumanda tuşları sayfasında satırlar tam genişlikte görünür; arkada kalan yazı alanı artık Geri tuşunu yutmaz',
      'Eski TV’lerde liste önbelleği hiç kaydedilmiyordu; düzeltildi, listeler sonraki açılışta hemen gelir',
      'Kanalın yayın akışında yalnız bugünün programları çözülür: Canlı TV’de donmalar azalır',
    ],
  },
  {
    id: 259,
    title: 'webOS: odak daha belirgin, yayın akışı daha hızlı',
    items: [
      'Odaktaki satır, kart ve sekme parlak yarı saydam kutuda görünür',
      'Açık kategori, kanal ve bölüm kutusuz, renkli yazı ve ince çizgiyle işaretlenir',
      'Kanal program bilgileri önce odaktaki kanaldan başlayarak daha çok istekle yüklenir',
      'Yayın akışı paneli beklemeden elindekini gösterir; yüklenen bilgiler program bitene dek saklanır',
    ],
  },
  {
    id: 258,
    title: 'webOS: yeni ana sayfa düzeni',
    items: [
      'Üstte büyük Canlı TV, Filmler ve Diziler karoları',
      'Altında satırı dolduran Rehber, Favoriler ve Ayarlar',
      'En altta Kaldığın yerden devam et: canlı yayın, film ve dizi bir arada',
      'Ana sayfa kaymadan ekranı tam doldurur',
    ],
  },
  {
    id: 257,
    title: 'webOS: daha sade ve yumuşak görünüm',
    items: [
      'Spor ve Vizyondakiler kalktı; dışarıdan yalnız altyazı (ve istenince fragman) alınır',
      'Keskin çerçeveler yerine yumuşak, yarı saydam, zeminle uyumlu görünüm',
      'Geri tuşu bölüm ekranında önce üst menüye çıkar; sekmeler OK ile açılır',
      'Filmler ve Diziler önce kategorilerle açılır, seçilen kategori vitrinde gösterilir',
      'Canlı TV: sağda kanalın günlük yayın akışının tamamı',
    ],
  },
  {
    id: 256,
    title: 'webOS: yeni, sade arayüz',
    items: [
      'Sol menü kalktı; bölümler üstte, ekranın ortasında sekmeler olarak duruyor',
      'Ara, Kumanda ve Ayarlar her ekranda sağ üst köşede',
      'Ana sayfada tek sıra bölüm karosu, Kaldığın yerden ve Favori kanallar satırları',
      'Canlı TV satırlarında şu an oynayan program ve ilerlemesi görünür',
      'Filmler ve Diziler: kategori çipleri; seçili yapımın afişi tüm arka plana yayılır',
    ],
  },
  {
    id: 255,
    title: 'Müzik ve radyo için yeni çalar',
    items: [
      'Radyo ve müzik video denetimleri yerine müzik çalarda açılır: renkli hareketli arka plan, büyük kapak',
      'Kaydırınca sonraki/önceki, yukarı kaydırınca liste; şarkılar sürüklenip sıralanır, sola kaydırınca çıkar',
      'Radyoda çalan şarkının adı görünür; mini çalar ilerleme çubuğu ve kapakla yenilendi',
      'Radyo ve müzik Medya merkezinde birleşti: Dinle, İzle, Fotoğraf, Klasörler',
      'webOS: listedeki radyo kanalları radyo ekranında çalar',
    ],
  },
  {
    id: 254,
    title: 'Oynatıcı düğmeleri yana kaymıyor',
    items: [
      'Sık kullanılan düğmeler küçük simgeler olarak tek satırda; kalanlar en sondaki Diğer (⋯) penceresinde',
      'Dikeyde videonun altında 6 eşit düğme (canlı: Kanallar, Altyazı, Senkron, Kaydet, Ayarlar)',
      'Ayarlı ses senkronu (+55 ms), süren kayıt ve kurulu uyku çubukta değeriyle görünür',
      'Android TV ve webOS: Diğer kumandayla açılır, ▲▼ ile seçilir, Geri kapatır',
      'webOS: kanal tuşu Diğer\'i kapatıp kanalı değiştirir; imleç satırları vurgular',
    ],
  },
  {
    id: 253,
    title: 'Ana sayfa vitrini: Bilgi ve Oynat doğru filmi açıyor',
    items: [
      'Ana sayfanın üstündeki vitrinde Bilgi ve Oynat, listedeki film yerine boş bir sinema filmi sayfası açıyordu; artık gösterilen filmi açar',
      'Vitrindeki filmlerin özeti ve geniş görseli yeniden yükleniyor',
    ],
  },
  {
    id: 252,
    title: 'Spor: 1. Lig puan durumu tam',
    items: [
      'Türkiye 1. Lig puan durumunda artık yalnız ilk 5 takım değil, ligdeki bütün takımlar görünür (Android, Android TV ve webOS)',
    ],
  },
  {
    id: 251,
    title: 'Dış sitelere bağlı bölümler uygulamayı bekletmiyor',
    items: [
      '"Şu an sinemalarda" ve radyo satırı kayıtlı listeyle hemen açılır; sinema siteleri ve radyo dizini, liste yüklendikten sonra arka planda yenilenir',
      'Bugün TV\'de her açılışta film ve dizi akışı sitelerine yeniden gitmez: film akışı 1 saat, dizi akışı 3 saat saklanır',
      'Sürüm ve üyelik denetimleri açılışta listeyle yarışmaz; erişilemeyen bir site her ana sayfa dönüşünde yeniden denenmez',
      'webOS: açılmayan logo sunucularına yeniden bağlanılmaz; vizyon listesi eskiyse beklemeden gösterilir, yenisi arka planda alınır',
    ],
  },
  {
    id: 250,
    title: 'webOS: gecikmeye yol açan görsel efektler kaldırıldı',
    items: [
      'webOS: odaklanan kart ve afişler artık büyümüyor; odak keskin bir çerçeveyle gösterilir, her adımda ekranın büyük kısmı yeniden çizilmez',
      'webOS: satır vurgularındaki geçişli renkler, soluk afişler, kayan şerit animasyonu ve bulanık gölgeler kaldırıldı',
      'webOS: renkli temaların zemin geçişi tek seferde çizilen sabit bir katmanda; kategori paneli düz renkte',
    ],
  },
  {
    id: 249,
    title: 'Bugün TV\'de: haber kanalları Film sekmesinde çıkmaz',
    items: [
      'Haber ve ekonomi kanallarının programları (ör. Haber Global\'de "Kontra") artık Film, Dizi ya da Spor sekmesine girmez',
    ],
  },
  {
    id: 248,
    title: 'webOS: gezinme daha akıcı',
    items: [
      'webOS: yön tuşuna basılı tutunca adımlar birikmez; odak takılmadan ilerler, tuşu bırakınca hemen durur',
      'webOS: Filmler ve Diziler\'de hızlı gezerken zemin görseli her adımda değişmez, durunca gelir',
    ],
  },
  {
    id: 247,
    title: 'Bugün TV\'de ve Rehber daha hızlı açılıyor',
    items: [
      'Bugün TV\'de büyük rehberle yaklaşık 3 kat hızlı açılır; program türleri bir kez hesaplanıp saklanır',
      'Rehber ve Bugün TV\'de listelerinde ekran dışındaki satırlar çizilmez; maçların yayın kanalı aramaları da hızlandı',
      'Android TV ana sayfa: "Şu an sinemalarda" kutusuna gelince vitrin o filme geçer, canlı yayın penceresi kapanır',
      'webOS: başlatıcıda uygulama kutusu simgeyle aynı renkte',
    ],
  },
  {
    id: 246,
    title: 'Oynatıcı pencereleri ve çözülemeyen ses',
    items: [
      'Oynatıcıda Bilgi, Kanallar, Ses senkronu ve Ayarlar pencereleri pencere dışına dokununca kapanır',
      '"Ses çözülemiyor" düğmesine dokununca açılan Ses sekmesinde yazılım ses çözücüsü tek dokunuşla açılır (AC3, E-AC3, DTS)',
    ],
  },
  {
    id: 245,
    title: 'Oynatıcı güncellendi',
    items: [
      'Android: oynatıcı kitaplığı (Media3) 1.3.1 sürümünden 1.9.0 sürümüne güncellendi; canlı yayın, çözücü ve kararlılık düzeltmeleri içerir',
      'AC3/DTS sesler için kullanılan yazılım ses çözücüsü de aynı sürüme yükseltildi',
    ],
  },
  {
    id: 244,
    title: 'Daha hızlı ve akıcı',
    items: [
      'Android: uygulama hızlandırılmış (release) derleme oldu; oynatıcı daha az işlemci kullanır',
      'Büyük listelerde açılış hızlandı: film önerisi ve tür hesapları her açılışta baştan yapılmıyor',
      'Liste eklenirken ve yenilenirken ekranın uzun donması giderildi',
      'Yarım saatte bir çıkan "Veriler belleğe alınıyor" uyarısı ve kasması kaldırıldı',
    ],
  },
  {
    id: 243,
    title: 'Puan durumu dikey telefona sığıyor',
    items: [
      'Android telefonda dikey tutunca puan durumu tablosu ekrana sığar; puan sütununu görmek için yana kaydırmak gerekmez. Uzun takım adları iki satıra iner, sayı sütunları sıkışık ekranda daha dar çizilir.',
    ],
  },
  {
    id: 242,
    title: 'Ses senkronu daha hassas',
    items: [
      'Android: ses senkronu penceresi küçük ve yarı saydam; görüntüye bakarak ayar yapılır',
      'Android: ses senkronu artık 1 ms adımla ayarlanıyor; hızlı düğmeler ±1, ±5 ve ±25 ms. Sesi geciktirme (+) ve öne alma (−) iki yönde de aynı hassasiyette',
      'webOS: ◀▶ ile 1 ms adım; tuşu basılı tutarsan adım 5, 25 ve 50 ms’ye büyür. webOS sesi yalnız geciktirebilir',
      'Android: ses senkronu penceresi ses hattının gerçek durumunu gösterir; ses çözücüsü 16 bit dışında (float, 24 bit) çıkış verse de gecikme artık uygulanır',
    ],
  },
  {
    id: 241,
    title: 'Spor: AEK–Galatasaray gibi maçlarda tutarsız ad, logo ve yayıncı düzeltildi',
    items: [
      'Aynı maç kaynaklarda farklı yazıldığında (örn. "AEK Athens" ve "AEK") artık tek maç sayılır: gün listesinde "Yayın yok" yazması ve lig görünümünde logosuz kısa adla çıkması giderildi; iki ekranda da tam ad, logo ve yayıncı (TRT 1) aynıdır.',
    ],
  },
  {
    id: 240,
    title: 'Oyuncu sayfasında Türkçe ve özgün yapım adları',
    items: [
      'Oyuncu sayfasındaki film ve dizi kartlarında yapımın Türkçe (özgün) adı gösterilir, İngilizce adı altında küçük yazılır; aynı ad Bilgi ekranının başlığında da kullanılır. Türkçe adı bulunamayan yapımlar İngilizce kalır.',
    ],
  },
  {
    id: 239,
    title: 'Arama: Tümü sekmesinde oyuncular',
    items: [
      'Arama sayfasında Tümü sekmesine bir oyuncu veya yönetmen adı yazınca kişiler kanal, film ve dizi sonuçlarının üstünde "Oyuncu ve yönetmenler" bölümünde çıkar; Oyuncu sekmesine geçmek gerekmez. Fazlası için "tamamını göster" Oyuncu sekmesini açar.',
    ],
  },
  {
    id: 238,
    title: 'webOS: üst üste binme ve siyah liste giderildi, odak anında değişir',
    items: [
      'Canlı TV\'de kategori paneli açılınca kanal listesi sağa kayar, üst üste binmez; Filmler ve Diziler\'de panel siyah değil, ekran rengindedir.',
      'Odak geçişleri, bulanık gölgeler ve arka plan geçişleri kaldırıldı; sol menüye ve sayfalar arasına geçerken takılma azaldı.',
    ],
  },
  {
    id: 237,
    title: 'webOS: kenarlıksız açık liste tasarımı ve akıcı odak',
    items: [
      'Canlı TV, Filmler, Diziler, Rehber, Spor ve Ara sayfalarında kategori paneli, kanal listesi, sekmeler ve bilgi paneli dolgusuz ve çerçevesiz: seçili öğe yumuşak solan ışıkla, seçili kategori ve sekme vurgu renginde görünür.',
      'Odaktaki öğede sürekli dönen parlama animasyonu kaldırıldı ve liste her tuşta yalnız iki satırı güncelliyor; kumanda odağı çok daha çabuk değişir.',
    ],
  },
  {
    id: 236,
    title: 'Telefonda ana sayfa vitrini sayfayla kayar, fragman elle başlar',
    items: [
      'Dikey telefonda vitrin sayfayla birlikte kayar; ekrandan çıkınca fragman durur.',
      'Ana sayfa vitrininde fragman kendiliğinden başlamaz, “Fragman” düğmesiyle açılır.',
    ],
  },
  {
    id: 235,
    title: 'Yeni arayüzde telefonda “Diğer” düğmesi',
    items: [
      'Alt çubuğa “Diğer” eklendi: TV Rehberi, Bugün TV’de, Spor, Radyo, Çoklu ekran, Kayıtlar, İndirilenler, Medya merkezi ve Ara buradan açılır.',
    ],
  },
  {
    id: 234,
    title: 'Maç ayrıntısında kendi kalesine gol ve skor düzeldi',
    items: [
      'Kendi kalesine atılan gol artık golü alan takımın sütununda görünür ve skor o takıma yazılır; sonraki goller de doğru skorla listelenir.',
    ],
  },
  {
    id: 233,
    title: 'Yeni Sırala sayfası: kategorileri taşı, içeriği kategoriye göre sırala',
    items: [
      'Sırala artık üst çubukta simge: Canlı TV, Filmler ve Diziler’de, TV’de ve telefonda aynı yerde; vitrinin üstüne binmez.',
      'Simgeye basınca tüm kategoriler açılır, yukarı/aşağı taşınır. Kategoriye dokununca taşıma düğmeleri ve o kategorinin içerik sırası çıkar.',
      '“Otomatik sırala” seçilince elle verdiğiniz sıra silinir; otomatik sıra artık gerçekten uygulanır.',
    ],
  },
  {
    id: 232,
    title: 'TV’de Sırala düğmesi yayın penceresini kapatmıyor',
    items: [
      'TV kipinde Canlı TV, Filmler ve Diziler sayfalarındaki Sırala düğmesi artık vitrinin sağ üst köşesinde, yayın (önizleme) penceresinin üstünde durmuyor; vitrinin hemen altında, ilk satırın başlığıyla aynı hizada, sağda duruyor.',
    ],
  },
  {
    id: 231,
    title: 'Yeni arayüz varsayılan; Sırala düğmesi TV’de; Şu an sinemalarda',
    items: [
      'Yeni arayüz (solda simge menüsü, vitrinli ana sayfa ve satırlar) artık varsayılan olarak açık; Film ve dizi ekranı da vitrinli satır görünümünde başlıyor. Daha önce bu ayarı kendiniz değiştirdiyseniz seçiminiz korunur; klasik görünüm Ayarlar → Genel ayarlar’dan seçilir.',
      'TV kipinde Canlı TV, Filmler ve Diziler sayfalarında kategorileri sıralama düğmesi (Sırala) artık görünüyor; kategorileri ve kategori içindeki içerikleri buradan sıralayabilirsiniz.',
      '“Vizyondaki filmler” bölümünün adı “Şu an sinemalarda” oldu; satırın altında ve sayfada bu filmlerin uygulamada olmayabileceğini belirten not var.',
    ],
  },
  {
    id: 230,
    title: 'Canlı TV vitrini ve sol menü zeminle bütünleşti',
    items: [
      'Canlı TV vitrinindeki kanal bilgisi paneli artık zemin renginden farklı bir dolgu taşımıyor; yayın (önizleme) penceresinin ince çerçevesi kalktı ve köşeleri yuvarlandı (yerel Android’de görüntü de yuvarlak köşeyle kesiliyor). CANLI ve program rozetleri tam yuvarlak.',
      'Sol menü (Android ve LG webOS) zeminle aynı renkte: koyu bir şerit ve yan kenar çizgisi yok. Menü açılınca etiketleri okunsun diye dolgulu panel olarak açılmaya devam ediyor.',
    ],
  },
  {
    id: 229,
    title: 'Paneller kenarlıksız',
    items: [
      'Ana ekran şeritleri, kartlar, kategori kutuları, listeler ve düğmeler artık ince kenarlık çizgisi olmadan, yalnızca dolgulu panel olarak görünüyor. Seçili, odaklanmış ve uyarı durumları eskisi gibi renkli çerçeveyle belli oluyor; yazı giriş kutularının kenarı da duruyor.',
    ],
  },
  {
    id: 228,
    title: 'Spor: biten maçların sonucu geliyor',
    items: [
      'Bitmiş bir maç bazen skor yerine başlama saatiyle (örn. “16:00”) kalıyordu: takım adı kaynaklarda farklı yazılınca (Amed SFK / Amedspor) maç iki kez sayılıyor, skorlu kopya gizleniyordu. Aynı saatte aynı takımın oynadığı, adı benzer yazılmış kopyalar artık her maçta tek maç sayılıyor (takıma özel değil); hafta listesinde skoru olan satır gösteriliyor.',
      'Başlamış olması gereken ama listede hâlâ “başlamadı” görünen maçlar için sonuç kaynağı, Spor sayfası açıkken ya da yeniden açılınca kendiliğinden yenileniyor.',
    ],
  },
  {
    id: 227,
    title: 'Spor: yayın kanalları daha hızlı bulunuyor',
    items: [
      'Spor sayfasında maçların yayınlanacağı kanallar çok daha çabuk geliyor: yanıt vermeyen yayın kaynağı artık beklenmiyor, sıradaki kaynak hemen devreye giriyor; haftanın günleri birlikte yükleniyor ve kanal eşleştirmesi büyük listelerde belirgin biçimde hızlandı.',
      'Kumandayla seçilen öğelerin etrafındaki parlama biraz azaltıldı.',
    ],
  },
  {
    id: 226,
    title: 'Oynatıcı kilidi ve görüntü oranı düzeldi',
    items: [
      'Oynatıcı kilitliyken “Kilitli · Açmak için dokunun” yazısı artık görüntünün ortasında sürekli durmaz: birkaç saniye sonra kaybolur, ekrana dokununca yeniden görünür; yazıya dokunmak kilidi açar.',
      'Seçtiğiniz görüntü oranı (Sığdır, Yakınlaştır, Doldur) artık siz değiştirmedikçe her yayında geçerlidir. Uygulamayı açtıktan sonraki ilk yayında ve oynatıcıdayken kanal ya da bölüm değiştirince eski ayara dönüyordu.',
    ],
  },
  {
    id: 225,
    title: 'Ana ekran başlığı sadeleşti: ad yerine logo',
    items: [
      'Ana ekranın üstündeki uygulama adı yerine logo geldi; logo seçtiğiniz temanın rengini alır. Saat ve tarih logonun yanına geçti, kaynak adı, bağlantı durumu ve düğmeler artık kesilmeden sığar; Pro üyelikte logonun altında altın “★ PRO” rozeti görünür',
    ],
  },
  {
    id: 224,
    title: 'Yeni ad ve logo: Zevora IPTV',
    items: [
      'Uygulamanın adı “Zevora IPTV” oldu; yeni logo ve simge Android, Android TV ve LG webOS sürümlerinde aynıdır. Kaynaklarınız, favorileriniz ve ayarlarınız aynen durur; yedekler artık İndirilenler/Zevora IPTV klasörüne kaydedilir',
    ],
  },
  {
    id: 223,
    title: 'Altyazı: zorunlu (forced) altyazılar korunur',
    items: [
      'Türkçe dublajda tam Türkçe altyazı kapanırken “Turkish [Forced]” gibi zorunlu altyazı izleri (yalnız yabancı konuşma ve yazıları çevirir) kapatılmaz; Türkçe altyazı açılırken de tam altyazı, zorunlu olana tercih edilir',
    ],
  },
  {
    id: 222,
    title: 'Türkçe dublajlı filmde Türkçe altyazı açılmıyor',
    items: [
      '“Altyazıyı yalnız tercih ettiğim ses yoksa aç” açıkken, filmin çalan sesi altyazı diliyle aynıysa (örneğin Türkçe dublaj) o dilde altyazı artık açılmıyor; dosyada ya da oynatıcıda kendiliğinden açık gelen altyazı da kapatılıyor. Yabancı konuşma bölümleri için başka dildeki altyazılara dokunulmuyor',
    ],
  },
  {
    id: 221,
    title: 'Android TV: film satırını siz seçersiniz',
    items: [
      'Ayarlar > Ana ekran > “TV ana ekranı film satırı” (yalnız TV’de görünür): Otomatik, tüm filmlerin en yenileri, gösterme ya da listendeki herhangi bir film kategorisi. Otomatik, sağlayıcının “Vizyon Filmleri” gibi kategorisi varsa onu, yoksa en yenileri gösterir; kategori seçince satır o kategorinin adını alır',
      'Film ve dizi satırları eklenme tarihine göre en yeniden eskiye dizilir; tarihi olmayan (M3U) listelerde listenin sonuna eklenenler en yeni sayılır',
    ],
  },
  {
    id: 220,
    title: 'Android TV ana ekran satırları: daha çok kart, film satırı için onay',
    items: [
      'Android TV ana ekranındaki Yeni eklenen filmler, Yeni eklenen diziler ve Favori kanallar satırları artık 12 yerine en çok 30 kart gösterir',
      '“Yeni eklenen filmler” satırı için onay sorulmadığından satır görünmüyordu; artık diğer satırlar gibi onay sorulur ve onaylayınca eklenir',
    ],
  },
  {
    id: 219,
    title: 'Android TV ana ekranında kendi satırlarımız',
    items: [
      'Android TV’nin (örneğin Mi Stick) ana ekranında artık “Yeni eklenen filmler”, “Yeni eklenen diziler” ve “Favori kanallar” satırları görünür; karta basınca film ve dizinin ayrıntı sayfası, kanalda ise yayın açılır',
      'İlk açılışta Android, yeni satırların ana ekrana eklenmesi için onay sorabilir; onaylayınca satırlar listeyle birlikte kendiliğinden güncellenir. Satırların sırasını ana ekrandan siz belirlersiniz; çocuk modunda satırlar boşaltılır',
    ],
  },
  {
    id: 218,
    title: 'Vitrin: fragmanı olmayan filmde yalnız afiş kalır',
    items: [
      'Ana sayfada odak, fragmanı bulunamayan bir filmdeyken (örneğin “Ne izleyeceğine karar veremedin mi?” önerileri) vitrin artık listenin ilk filmlerine geçip onların fragmanını oynatmıyor; yalnız odaktaki filmin afişi kalıyor',
      'TV’de “Fragman oynuyor” bilgisi artık fragman tam ekrana geçmeden görünmüyor',
    ],
  },
  {
    id: 217,
    title: 'Bugün TV’de: tür kutuları düzeldi',
    items: [
      'Telefonda Bugün TV’de ekranının üstündeki Spor, Film ve Dizi kutuları ekran boyu uzayıp program listesini aşağı itiyordu; artık düzgün boyda ve liste hemen görünüyor',
    ],
  },
  {
    id: 216,
    title: 'Otomatik hata denetimi ve İngilizce yenilikler',
    items: [
      'Tanımsız değişken gibi çökme hataları artık her derlemede otomatik denetleniyor',
      'Yenilikler penceresi ve güncelleme notu İngilizce dilinde İngilizce görünüyor (son 20 not çevrildi, eskiler Türkçe)',
      'Kullanılmayan eski kod temizlendi; ekranda görünür bir değişiklik yok',
    ],
  },
  {
    id: 215,
    title: 'Genel tarama: hata düzeltmeleri',
    items: [
      'Dizi akışında bitiş saati olmayan satır "şimdi" göstergesini ve hatırlatıcıyı bozabiliyordu; düzeltildi',
      'Film sayfasında içerik uyarısı kaynağına ulaşılamayınca oluşan sessiz hata giderildi',
      'TV rehberi (EPG) alınamayınca sebep durum satırında görünüyor; yenile düğmesi artık takılı kalmıyor',
      'İngilizcede çevrilmemiş yirmiden fazla metin (ana arama kutusu, spor sekmeleri vb.) çevrildi',
    ],
  },
  {
    id: 214,
    title: 'Fragman oynarken kenardaki kırmızılık giderildi',
    items: [
      'Telefonda dikey modda vitrinde fragman oynarken ekranın iki kenarında beliren kırmızı şeritler kalktı',
      'Aynı hatadan dolayı fragman oynarken yazı boyutu ve sayfadaki küçük noktalar da bozulabiliyordu; bunlar da düzeldi',
    ],
  },
  {
    id: 213,
    title: 'Spor paneli, güncelleme ve sıralama düzeltmeleri',
    items: [
      'Spor: sağdaki maç ayrıntısında aşağı/yukarı ok panelin içinde gezer ve uzun içeriği kaydırır; artık sola, maç listesine atlamaz',
      'Güncelleme sayfası: indirme bitince “Yüklemeyi başlat” düğmesi sol menünün altında kalmaz, odak düğmede durur',
      'Anasayfa açılınca odak mikrofon/arama simgelerine değil vitrine ya da ilk karta gelir',
      'Sırala: vitrindeki kutu kategorileri ya da kategori içindeki içerikleri sıralatır; film ve dizilerde “Yıl” sıralaması eklendi',
    ],
  },
  {
    id: 212,
    title: 'Sol menüye Bugün TV’de eklendi',
    items: [
      'Sol menüde TV Rehberi’nin altında Bugün TV’de bölümü var; çocuk modunda da görünür',
      'Bugün TV’de açıkken menüde bulunulan bölüm olarak işaretlenir, sol okla dönünce odak aynı öğede kalır',
    ],
  },
  {
    id: 211,
    title: 'Spor: odak, sekmeler ve maç ayrıntısı',
    items: [
      'Spor sayfasına girince odak ilk maçta başlar',
      'Sağ paneldeki Skor, Olaylar, Kadro, İstatistik, Puan durumu sekmelerinde sol/sağ ok sekmeler arasında gezer; yalnız ilk sekmeden Sol maç listesine döner',
      'Maç ayrıntısı yeniden tasarlandı: kompakt skor kartı, düzenli bölümler, geniş ekranda iki sütun',
      'Ayrıntıda ev sahibi olayları fazladan boşlukla görünüyordu; düzeltildi',
    ],
  },
  {
    id: 210,
    title: 'Fragman, menü ve sayfa girişleri düzeltildi',
    items: [
      'Fragmanın sesi ses tuşuna bağlandı: sessiz başlarsa ses +/− tuşu sesi o anki düzeyde açar',
      'Fragmanı Geri, Oynat/Duraklat ya da Durdur tuşu kapatır; tam sayfa fragmanda Geri sayfadan geri gitmez',
      'Menüden TV Rehberi, Spor, Radyo açıp sol okla dönünce odak açtığın öğeye gelir',
      'Radyo sayfasında alt satırdaki adlar kesilmiyor',
      'Sayfaya girince odak ilk öğeye, film/dizi sayfasında Oynat düğmesine gelir',
    ],
  },
  {
    id: 209,
    title: 'Ana sayfada kanalın yayını vitrinde',
    items: [
      'Ana sayfada odak Canlı TV satırındaki bir kanala geçince vitrinde o kanalın yayını ve şimdiki programı görünür; filmin fragmanı durur',
      'Filmlere geri dönünce kanalın yayını kapanır ve vitrin yine filmi gösterir; kanalın üstünde dururken vitrin kendiliğinden filme geçmez',
    ],
  },
  {
    id: 208,
    title: 'Bugün TV\'de yenilendi',
    items: [
      'Tür, gün ve zaman dilimi (Şimdi · Öğleden sonra · Akşam · Gece) tek bakışta çip şeritlerinde; üstteki büyük vitrin kalktı, listeye daha çok yer var',
      'Programlar dilimlere bölünmüş kompakt satırlarla: saat, kanal logosu, program adı ve yayındakilerde ilerleme çubuğu',
      'Sağ panel: seçili programın açıklaması, süresi, İzle / Hatırlat / seçenek düğmeleri ve aynı anda başka kanalda yayınlananlar; dar ekranda panel yerine satıra dokununca alttan açılır',
    ],
  },
  {
    id: 207,
    title: 'Spor sayfası yenilendi',
    items: [
      'Gün seçimi tek bir hap şeridinde (Dün · Bugün · Yarın · Tarih), lig çipleri tek satırda; üstte yer kaplamaz, yeni bir "Canlı" çipi var',
      'Maçlar iki takım alt alta, skor ve yayın kanalıyla kompakt satırlar; ligler bölüm başlığı olarak ayrılır',
      'Sağ panel: bir lig seçiliyse puan durumu, bir maça dokununca skor, yayın, olaylar, kadro ve istatistik; dar ekranda panel yerine Puan durumu düğmesi',
    ],
  },
  {
    id: 206,
    title: 'Canlı TV vitrininde kanalın yayını, daha okunur kutu adları',
    items: [
      'Canlı TV vitrininde (TV kipi) odaktaki kanalın yayını sağdaki pencerede oynar; Tamam ya da dokunuş yayını kesmeden tam ekran yapar (Ayarlar → Önizleme oynat)',
      'Yatay telefonda TV kipinde vitrinin üstündeki fragman alanı geri geldi',
      'Film, dizi ve kanal kutularında afişler biraz büyüdü, ad yazısı küçüldü; kanal adları iki satıra kadar kesilmeden yazılır',
    ],
  },
  {
    id: 205,
    title: 'Sol menüde kumanda gezinmesi düzeldi',
    items: [
      'Menüden bir bölüm seçince menü simge şeridine küçülür, odak sağdaki sayfanın içine geçer',
      'Sayfanın en solundaki öğeden sol ok her sayfada menüye geçer (Spor, Medya merkezi, Radyo, TV Rehberi, Bugün TV’de, Vizyondakiler, Canlı TV)',
      'Sağ/sol ok artık alt ya da üst satıra geçmez; satırın ucunda odak yerinde kalır, satırlar arasında yukarı/aşağı okla gezilir',
    ],
  },
  {
    id: 204,
    title: 'Yatay telefonda sayfalar satırlara yer bırakıyor',
    items: [
      'Telefon yan çevrildiğinde afişler ve kutular küçüldü; her sayfada birden fazla satır görünür',
      'Spor, Medya merkezi, TV Rehberi, Radyo ve Bugün TV’de sayfalarında üst bant, arama ve çipler sıkıştı; vitrin kısa ekranda gizlenir, böylece alttaki öğeler görünür',
      'TV ve dikey telefon görünümü değişmedi',
    ],
  },
  {
    id: 203,
    title: 'Yeni arayüz: TV Rehberi ve Ayarlar aynı dilde',
    items: [
      'TV Rehberi’nde kategoriler vitrin kutuları gibi ızgarada; TV’de bir bakışta çok daha fazla kategori görünür, kumandayla her yöne gezilir. Zaman çizelgesi aynı kaldı',
      'Ayarlar’da bölüm başlıkları diğer sayfalardaki satır başlıklarıyla aynı görünümde',
      'Eski arayüz yine Ayarlar › Genel ayarlar › Yeni arayüz anahtarından seçilir',
    ],
  },
  {
    id: 202,
    title: 'Yeni arayüz: tüm sayfalar vitrin yapısında',
    items: [
      'Bugün TV’de, Spor, Medya merkezi, Favoriler ve Vizyondakiler de aynı dilde: üstte odaktaki öğenin vitrini (program, maç, dosya ya da film), altında yatay kayan satırlar. Her sayfada kutu boyu ekrana göre ayarlanır; metinler ve odak halkası taşmaz',
      'Bugün TV’de zaman dilimlerine (şimdi yayında, sabah, öğleden sonra, akşam, gece) ayrılır; Spor lig ve gün satırlarıyla, Medya merkezi klasör/video/fotoğraf satırlarıyla açılır',
      'Vizyondakiler: listende olan filmler önce, “Oynat” ile hemen açılır; olmayanlara dokununca fragman ve bilgi gelir. Telefonun yatay ekranında vitrin yerine satırlar tüm yüksekliği kullanır',
      'Eski arayüz yine Ayarlar › Genel ayarlar › Yeni arayüz anahtarından seçilir',
    ],
  },
  {
    id: 201,
    title: 'Yeni arayüz: Canlı TV ve Radyo vitrinli satırlar',
    items: [
      'Canlı TV de filmler gibi: üstte odaktaki kanalın vitrini (logo, kategori, şimdi oynayan program ve ilerleme), altında kategorilerin yatay kayan kanal satırları. Soldaki önizleme paneli yeni arayüzde yoktur; Tamam kanalı tam ekran açar',
      'Satırların en üstünde “Favoriler” ve “Son izlenen” satırları; uzun basınca (kumandada menü tuşu) favori, program rehberi, kanal bilgisi ve klasör menüsü açılır',
      'Radyo & Müzik sayfası da aynı yapıda: üstte odaktaki radyonun vitrini, altında tür satırları. “Tümünü gör” ve arama düz liste açar; geri oku önce satırlara döner',
      'Eski arayüz yine Ayarlar › Genel ayarlar › Yeni arayüz anahtarından seçilir',
    ],
  },
  {
    id: 200,
    title: 'Yeni arayüz: menü her sayfada simge şeridi',
    items: [
      'Sol menü her sayfada dar bir simge şeridi olarak durur; Bugün TV’de, Spor, Medya merkezi gibi alt sayfalar da şeridin sağından başlar',
      'Üzerine gelince ya da kumandayla sol okla odaklanınca vitrinin ve sayfanın üstüne binerek etiketlerle genişler, içeriği itmez. Kumandayla girişte odak bulunduğunuz bölümde başlar',
      'Telefonun yatay ekranında da 11 öğe kesilmeden sığar; çalan müzik ya da radyo için şeritte dalga simgesi görünür',
      'Önceki sürümdeki “Daralt” düğmesi kalktı: şerit tek davranıştır',
    ],
  },
  {
    id: 199,
    title: 'Yeni arayüz: menü düzeldi, ana sayfa ayarlanabilir',
    items: [
      'Sol menü artık ekrana sığıyor: TV’de Canlı TV ve Ayarlar kesilmiyordu, yalnız simge görünüyordu. Etiketler hep açık, öğeler üç grup halinde çizgiyle ayrılı; seçili bölüm tema renginde şeritle işaretlenir ve menü rengini temadan alır',
      'Menünün en altındaki “Daralt” düğmesi menüyü yalnız simge şeridine çevirir (üzerine gelince ya da kumandayla odaklanınca açılır). Telefon ve tabletin yatay ekranında daralmış başlar',
      'Genel ayarlar › Ana ekran › “Ana sayfada menüyü gizle”: TV’de ana sayfada menü görünmez, vitrin tam genişlikte kalır. Menüye sol okla girilir, diğer sayfalarda menü hep görünür',
      'Bölüm sırası artık yeni arayüzün ana sayfa satırlarını da düzenler (Kaldığın yerden devam, Canlı TV, Son eklenenler, Vizyondakiler, Ne izleyeceğine karar veremedin mi, Radyo)',
      'Canlı TV satırında önce favori kanallar, sonra son izlenenler gelir',
      'Vitrin kumandaya dokunulmadığında 8 saniyede bir sıradaki yapıma geçer; altındaki sayfa noktaları yeri gösterir. Fragman oynarken ya da pencere açıkken dönmez',
      'Müzik ya da radyo çalarken menünün altında “şimdi çalıyor” kutusu görünür; adına basınca çalar açılır, düğmesiyle duraklatılır',
    ],
  },
  {
    id: 198,
    title: 'Yeni arayüz: sol menü ve vitrinli ana sayfa (isteğe bağlı)',
    items: [
      'Ayarlar › Genel ayarlar › Ana ekran › “Yeni arayüz” ile açılıp kapanır (vitrinli satırlar gibi Pro; varsayılan kapalı)',
      'Yatay ekranda (TV, tablet) solda simge menüsü: üzerine gelince ya da kumandayla odaklanınca etiketlerle açılır. Radyo ve Medya merkezi de menüde. Telefonda dikeyken alt sekmeler kalır',
      'Ana sayfa vitrinli: üstte odaktaki yapımın vitrini, altında yatay kayan satırlar: Kaldığın yerden devam et, Canlı TV, Son eklenen filmler, Son eklenen diziler, Vizyondakiler, Şaşırt beni / Ne izleyeceğine karar veremedin mi, Radyo. Her satırda en çok 12 kutu ve sonda “Tümünü gör”',
    ],
  },
  {
    id: 197,
    title: 'Telefondan kumanda: QR ile eşleştirme düzeldi',
    items: [
      'TV çubuklarında (Fire TV vb.) QR kodu yanlış ağ adresini taşıyabiliyordu ve “TV’ye ulaşılamadı” çıkıyordu; QR artık TV’nin birden çok adresini taşıyor, telefon yanıt vereni seçiyor',
      'TV, Wi‑Fi/Ethernet adresini öne alıyor; Wi‑Fi Direct ve VPN gibi sanal adresler atlanıyor',
    ],
  },
  {
    id: 196,
    title: 'Izgara / Liste tercihi korunuyor, liste görünümü düzeldi',
    items: [
      'Film ve dizide kategori listesinin ve kategorinin içinin Izgara/Liste tercihi artık ayrı saklanıyor: kategori içinde görünümü değiştirince geri çıkınca kategori listesi değişmiyor',
      'Liste görünümünde odak halkası satırın içinde çiziliyor, kırpılmıyor; TV vitrini liste satırlarında da odaktaki yapımı gösteriyor',
      'Liste satırlarının opak arka planı kalktı: TV vitrininin görseli arkadan görünüyor, yazılar okunur kalıyor',
    ],
  },
  {
    id: 195,
    title: 'Oyuncu araması ve ana ekranda sesle arama',
    items: [
      'Arama sayfasında yeni Oyuncu sekmesi: oyuncu ya da yönetmen adını yaz, fotoğraflı liste gelir; birini seçince oynadığı yapımlar açılır (listende olanlar Oynat ile)',
      'Ana ekranın üstünde Sesle ara düğmesi: dokununca arama sayfası açılır ve konuşma tanıyıcı hemen başlar',
    ],
  },
  {
    id: 194,
    title: 'Puan durumunda takım takibi, dizi takibi düzeldi',
    items: [
      'Puan durumu: takım satırları kumandayla seçilebiliyor; aşağı/yukarı satır satır geziliyor ve tablo kayıyor',
      'Takımın satırında Tamam (OK) / dokunuşla takip edebilir ya da bırakabilirsin; takip edilenler ★ ile görünür. Yeni “★ Takip ettiklerim” çipi takip ettiğin takımları tüm liglerden tek listede gösterir',
      'Dizi takibi artık bölüme değil diziye bağlanıyor (“… 120. Bölüm” → dizi adı): ertesi haftaki bölüm de eşleşiyor ve yeni bölüm hatırlatıcıları takibe alınca hemen kuruluyor',
      'Türkçe “Bölüm” yazan programlar da dizi olarak tanınıyor; Bugün TV’de ⋮ seçeneklerine “Diziyi takip et” eklendi',
    ],
  },
  {
    id: 193,
    title: 'Ne izleyeceğine karar veremedin mi? yenilendi',
    items: [
      '3 öneri yatayda sayfayı dolduruyor: her önerinin önünde temaya uygun büyük sıra sayısı (1, 2, 3), yanında afiş ve film adı; kumanda odağı sayılara değil afişlere geçiyor',
      'Şaşırt beni: afiş büyüdü, film adı, künye, özet ve içerik uyarıları ekran yüksekliğine göre büyük yazıyla sağ tarafı dolduruyor',
    ],
  },
  {
    id: 192,
    title: 'Bugün TV\'de ve kumanda odağı düzeltmeleri',
    items: [
      'Bugün TV\'de: program satırında sağ ok artık alttaki satıra inmiyor; logonun yanındaki ⋮ düğmesine geçiliyor (Program ayrıntıları, Hatırlatıcı, Yalnız bu kanalı göster)',
      'Kanalları seç: tik anında işaretleniyor, odak aynı kanalda kalıyor (her seferinde en üstteki düğmeye atlamıyor), liste sırası oynamıyor',
      'Bugün TV\'de arka plan yüklemeleri artık tuşa basarken sayfayı yeniden çizmiyor; imleç takılması azaldı',
      'Odak kenarlığı uygulama genelinde incelti; Planlananlar gibi yuvarlak kartlarda kırpılma giderildi',
      'Vitrin: Fragmanı oynat / Sesi aç düğmelerine geçince odak artık geri atmıyor (vitrin yenilenirken düğme odağı korunuyor); “Fragman oynuyor” bilgisi tam ekran sinema kipinde de üstte kalıyor',
    ],
  },
  {
    id: 191,
    title: 'Ana ekran satırları düzenlendi',
    items: [
      'Ana ekranda Kaldığın yerden devam et, Son izlenenler, Son eklenen filmler ve diziler de Vizyondakiler gibi aynı boyutta dikey afişlerle; radyo kartları da aynı genişlikte',
      'Satırın sonunda “Tümünü gör” kartı var; kumandada sağ-sol ok satırdan çıkmıyor, sonda yukarı/aşağı geçmiyor. Bir karta odaklanınca kategori başlığı görünecek şekilde sayfa kayıyor',
      'Satırlar daha alçak: alttaki satırın ne olduğu görünüyor (kategori rafları dahil)',
      'Şaşırt beni: seçilen filmin afişi solda, konusu, puanı ve içerik uyarıları sağda; Oynat ve Ayrıntılar düğmeleri',
      'Canlı TV önizlemesinin üstünde “tam ekran için Tamam (OK)” bilgi satırı',
      'Vitrinde Fragmanı oynat / Sesi aç düğmeleri artık kesilmiyor ve kumandayla seçilebiliyor; fragman oynarken üstte “Fragman oynuyor” bilgisi',
    ],
  },
  {
    id: 190,
    title: 'Dizi sayfası derlendi, gece modu sesi temizlendi',
    items: [
      'Dizi detayında düğmeler (Devam et, Favori, Klasör…) düzenli bir ızgarada; bölüm ve sezon odağı artık kesilmiyor, künye ve konu ekrana sığıyor (konuya basınca tamamı açılır)',
      'Yayın bilgisi kutusuna kumandayla geçilebiliyor; Geri önce kutuyu kapatıyor',
      'Gece modu daha hafif ve temiz: ani yüksek seslerde cızırtı yapan kırpılma giderildi, işlemci yükü azaldı',
      'Yayın bilgisine Ses biçimi, Ses çözücü ve Ses kesintisi satırları eklendi; ses cızırtısının nedeni buradan okunabilir',
    ],
  },
  {
    id: 189,
    title: 'Kumandada P+ / P− yönü düzeldi',
    items: [
      'Canlı yayında P+ artık sonraki, P− önceki kanalı açıyor (LG webOS ve Android TV); daha önce ters çalışıyordu',
      'Kanal tuşları PageUp/PageDown olarak gelen Android TV kumandalarında da aynı yön geçerli',
    ],
  },
  {
    id: 188,
    title: 'Kanal geçişi hızlandı',
    items: [
      'Kanaldan kanala geçerken oynatıcı her seferinde baştan kurulmuyor; ayarlar aynıysa aynı oynatıcı ve çözücü yeniden kullanılıyor, geçiş daha çabuk ve arayüz takılmadan oluyor',
      'Aynı yayına yeniden bağlanma, hata sonrası ve ayar değişince oynatıcı eskisi gibi baştan kuruluyor',
    ],
  },
  {
    id: 187,
    title: 'Daha net görüntü: kalite sınırı artık cihazın çözücüsüne göre',
    items: [
      'Az RAM’li TV çubuklarında (ör. Mi Stick) görüntü 480p’de kalıyordu; artık otomatik modda sınırı cihazın donanım video çözücüsü belirliyor, 1080p çözebilen cihazlar 1080p’ye çıkıyor',
      'Görüntü takılırsa (düşen kare) kalite kendiliğinden bir kademe iniyor, 20 dakika sorunsuz geçince geri açılıyor; kalite düşünce kısa bir bildirim görünüyor',
      'Cihazın çözücüsünün kaldıramayacağı yayınlar (ör. 4K 60 kare) açılınca nedeni bildiriliyor; Ayarlar › Cihaz performans bilgisi’nde kalite ve çözücü sınırı görünüyor',
    ],
  },
  {
    id: 186,
    title: 'Spor: haftanın maçları tek seferde geliyor',
    items: [
      'Süper Lig, 1. Lig, 2. Lig ve büyük liglerde hafta programı (14. hafta: 27–30 Kas gibi) artık haftalık program kaynağından tek istekte alınıyor; bugün ve yarınla sınırlı kalmıyor, Pazartesi maçları dahil tüm hafta görünüyor',
      'Skorlar ve canlı durum yine anlık kaynaklardan geliyor; haftalık kaynağa ulaşılamazsa eski gün gün yöntem otomatik devreye giriyor',
    ],
  },
  {
    id: 185,
    title: 'Spor: maç haftası artık bölünmüyor',
    items: [
      'Aynı maç iki kaynakta farklı yazıldığında (ör. “Amed Sportif” / “Amedspor”) hafta yarım kalıp yalnız bugün ve yarını gösteriyordu; artık haftanın tüm maçları (Cuma–Pazartesi) tek listede, kopya satırlar tek görünüyor',
    ],
  },
  {
    id: 184,
    title: 'Spor: ligler maç haftasına göre (14. hafta, 15. hafta)',
    items: [
      'Spor sayfasında Süper Lig, 1. Lig, 2. Lig ve diğer büyük liglere dokununca takvim haftası yerine ligin maç haftası açılır: “14. Hafta · 27–30 Kas”; Pazartesi oynanan maçlar da aynı haftada görünür',
      '‹ Önceki / Sonraki › düğmeleriyle haftalar arasında gezilir; maçlar günlere bölünmüş gelir, milli ara ve ertelenen maçlar haftayı bozmaz',
    ],
  },
  {
    id: 183,
    title: 'Projeksiyon ve eski TV cihazlarında ana ekran ekrana sığıyor',
    items: [
      'Eski Android sistem bileşeni (WebView) olan projeksiyon ve TV kutularında ana ekran sağdan ve alttan taşıp kesilmiyor; kartlar ekrana oturuyor',
      'Ana ekrandaki “Kaldığın yerden devam et”, “Son eklenenler” gibi şeritlerde afişler bu cihazlarda da görünüyor',
    ],
  },
  {
    id: 182,
    title: 'Ana ekran başlığı düzeldi, gençlik ligi maçları kalktı',
    items: [
      'Telefonu dik tuttuğunuzda başlıkta uygulamanın adı tam görünür; Ara, Bildirimler (Planlananlar), TV kumandası ve Ayarlar yan yana durur',
      'Kaynak ekle ve kaynak değiştir düğmeleri başlıktan kaynak çubuğuna (Yenile’nin yanına) taşındı',
      'Spor sayfasında UEFA Gençlik Ligi gibi gençlik ve gelişim ligi maçları artık listelenmez; yalnız profesyonel takımların maçları görünür',
    ],
  },
  {
    id: 181,
    title: 'Telefon kumandası yenilendi: fare alanı, yazı ve hızlı geçiş',
    items: [
      'Telefondaki TV kumandası sekmeli ve tek ekrana sığar oldu: Kumanda (oynatma, ses, yön tuşları), Fare, Yaz ve Daha',
      'Fare sekmesinde parmağınızı kaydırarak TV’de bir imleç gezdirirsiniz; dokunmak tıklar, iki parmakla kaydırmak listeyi kaydırır; hız ayarlanabilir',
      'Yaz sekmesinde yazdıkça TV’deki arama kutusuna gider; Daha sekmesinde Ana sayfa, Canlı TV, Filmler, Diziler, Rehber, Spor, Favoriler, Geçmiş, Ara ve Ayarlar kısayolları vardır',
      'Ana sayfanın üstündeki küçük kumanda düğmesi telefonda kumandayı açar; TV’de eşleştirme kodunu gösterir (TV uygulamasının da güncel olması gerekir)',
    ],
  },
  {
    id: 180,
    title: 'İngilizce modda film özeti Türkçeye çevrilmez',
    items: [
      'Uygulama dili İngilizceyken listenizde olmayan filmlerin bilgi sayfasındaki özet artık Türkçeye çevrilmez, özgün İngilizce haliyle gösterilir',
    ],
  },
  {
    id: 179,
    title: 'Spor sayfasında genç takım maçları gösterilmez',
    items: [
      'Takımların U19, U21 gibi genç takım maçları (UEFA Youth League dahil) maç listesinde görünmez ve takip ettiğiniz takımlar için bunlara hatırlatıcı kurulmaz',
      'Daha önce kurulmuş genç takım maç hatırlatıcıları Planlananlar’dan ve alarm listesinden kaldırılır',
    ],
  },
  {
    id: 178,
    title: 'Vitrinde fragman tam genişlikte (Netflix düzeni)',
    items: [
      'Telefonda fragman artık kırpılmadan, ekranın üstünde tam genişlikte 16:9 oynar; başlık, puan ve düğmeler hemen altında durur (özet fragman oynarken gizlenir)',
      'Arayüz gizlenince fragman ekranın ortasına kayar; dokununca yerine döner',
    ],
  },
  {
    id: 177,
    title: 'Vitrinde fragman izlerken arayüz kendiliğinden gizlenir',
    items: [
      'Film ve dizi vitrininde fragman başlayıp birkaç saniye geçince diğer her şey kararıp gizlenir, ekranda yalnız fragman kalır',
      'Ekrana dokununca ya da kumandada herhangi bir tuşa basınca arayüz geri gelir (ilk dokunuş ya da tuş yalnızca arayüzü getirir, görünmeyen bir şeyi tetiklemez); telefonda 7 saniye dokunmazsanız yine gizlenir',
    ],
  },
  {
    id: 176,
    title: 'Canlı, çok renkli temalar ve daha hızlı açılış',
    items: [
      'Tek renkli temalar kalmadı: Yeşil, Mavi, Turkuaz, Mor, Turuncu, Kırmızı, Gece yarısı, Okyanus, Grafit ve Gül kurusu artık çok renkli arka plan, kendi renginde simgeler ve renkli ana kutular ile geliyor (Ayarlar › Genel ayarlar › Tema rengi)',
      'İlk kurulumda liste indirme ve açılış hızlandı: Xtream listeleri aynı anda indirilir, liste diske ekran çizildikten sonra yazılır',
      'Film ve dizi vitrininde kaydırma daha akıcı; ana sayfa açılışındaki donma azaldı',
    ],
  },
  {
    id: 175,
    title: 'TV’de akıcılık: fragman isteğe bağlı, veriler belleğe alınıyor',
    items: [
      'Vitrin fragmanı artık kendiliğinden oynamaz (Ayarlar’dan açılabilir); vitrinde “Fragmanı oynat” düğmesi var. Fragman düşük kalitede başlar, birkaç saniye sonra yükselir (Hafif modda yükselmez)',
      'Liste, ayarlar ve arama dizini açılışta bir kez belleğe alınır; her seferinde yeniden hazırlanmaz. Bu sırada ilerleme çubuğu ve “Bu sırada biraz kasma olabilir” notu görünür; yaklaşık yarım saatte bir hafif bir yenileme de yapılır',
      'Ana sayfadaki “Yeni eklenenler” ve “En çok oy alanlar” listeleri daha hızlı hazırlanır; görseller en çok dört tanesi aynı anda indirilir; TV’de kayan adlar yalnız odaktaki satırda kayar',
    ],
  },
  {
    id: 174,
    title: 'Takip ettikleriniz için kendiliğinden hatırlatıcı',
    items: [
      'Takip ettiğiniz takımların maçları ve dizilerin yeni bölümleri için hatırlatıcılar, Spor ya da Dizi akışı sayfasını açmanıza gerek kalmadan kurulur',
      'Uygulama açıldığında ya da öne geldiğinde günde en çok bir kez güncellenir; kurulan hatırlatıcılar uygulama kapalıyken de çalışır (uygulamayı hiç açmazsanız yeni maç ve bölümler eklenmez)',
      'Bu yolla kurulan maç hatırlatıcılarında kanal yerine lig adı yazar; kanal, Spor sayfası açılınca eşleşir',
    ],
  },
  {
    id: 173,
    title: 'Canlı yayında geri sarma',
    items: [
      'Arşivi olan (Xtream) kanallarda canlı yayın izlerken geri sarabilirsiniz: sarma çubuğu, −10 sn düğmesi, kumanda ileri/geri tuşları ve yatay kaydırma',
      'Çubuk son 6 saati (kanalın arşivi daha kısaysa onu) gösterir; “Canlı −12:30” gibi canlıdan ne kadar geride olduğunuz yazar, “Canlıya dön” ile geri dönersiniz',
      'Arşiv dakika duyarlığıyla açılır; sarmalar arasında kısa bir yeniden bağlanma olabilir',
    ],
  },
  {
    id: 172,
    title: 'Vizyondaki filmler: afiş tamamlama ve kart düzeltmesi',
    items: [
      'Sinema sitesinden afişi gelmeyen filmin afişi, bilgi ekranının kullandığı kaynaktan (IMDb) tamamlanır; kartta da görünür',
      '“Vizyondaki filmler” sayfasında karta dokununca film bilgisi açılmıyordu; düzeltildi',
    ],
  },
  {
    id: 171,
    title: 'Vizyondaki filmler: afişsiz kayıtlar düzeltildi',
    items: [
      'Vizyondaki filmler satırının başında afişi olmayan birkaç eski film görünüyordu (sinema sitesinin arama önerileri listeye karışıyordu); artık yalnız gerçek vizyon kartları alınır',
      'Afişi olmayan film kartında boş görsel yerine baş harfler gösterilir',
    ],
  },
  {
    id: 170,
    title: 'Ana ekranda son eklenen diziler',
    items: [
      'Ana ekranda “Son eklenen filmler” satırının altında “Son eklenen diziler” satırı da görünür (listenize en son eklenen ya da güncellenen diziler); “Tümünü gör” Diziler sekmesini açar',
      'Ayarlar → Genel → Ana ekran → “Bölüm sırası”nda bu bölüm “Son eklenen filmler ve diziler” adıyla yer alır',
    ],
  },
  {
    id: 169,
    title: 'Vizyondaki filmler: Türkiye sinema programı',
    items: [
      'Vizyondaki filmler artık Türkiye sinemalarında gösterilen filmlerdir: Beyazperde, Paribu Cineverse ve Biletinial listeleri birleştirilir (eskiden yalnız genel “yeni çıkanlar” vardı, çoğu film eksikti)',
      'Listede olmayan filme dokununca fragman ve bilgi açılır; IMDb kaydı Türkçe ad ve yıldan bulunur',
      'Liste sayfasının altında hangi kaynaktan kaç film geldiği, alınamayan kaynağın nedeni yazar; hiçbir site açılmazsa eski liste gösterilir',
    ],
  },
  {
    id: 168,
    title: 'Spor: Mackolik skor düzeltmesi',
    items: [
      'Mackolik\'ten gelen Türkiye maçlarında devre arası skoru maç skoru gibi gösteriliyordu (12 Bingölspor – Sakaryaspor 0-0 yerine 0-1); maç sonu ve canlı skor artık doğru alandan okunuyor',
    ],
  },
  {
    id: 167,
    title: 'Spor: Mackolik yedek kaynağı',
    items: [
      'LiveScore\'a ulaşılamayan bağlantılarda Türkiye ligleri (Süper Lig, 1., 2. ve 3. Lig, kupalar) Mackolik\'ten alınır: skor, dakika ve durum canlı güncellenir',
      'Mackolik maçlarında olay ve kadro yoktur; maç ekranında skor ve durum görünür',
    ],
  },
  {
    id: 166,
    title: 'Spor: skorsuz maçlar',
    items: [
      'Yayın sitesinden gelen maç açılınca LiveScore\'daki karşılığı aranır; bulunursa skor, olaylar, kadro ve istatistik görünür',
      'Bulunamazsa ya da LiveScore alınamazsa maç ekranında nedeni yazılır; yenile düğmesi aramayı hemen yineler',
    ],
  },
  {
    id: 165,
    title: 'Spor: uluslararası yarışmalar',
    items: [
      'Uluslararası yarışmalar (hazırlık maçları, UEFA, Dünya Kupası elemeleri, Uluslar Ligi, kıta kupaları) LiveScore kaynağında da listede kalır',
      'Seçili günün LiveScore listesi inerken ya da alınamadığında durum satırı bunu belirtir; satıra dokununca nedeni görünür',
    ],
  },
  {
    id: 164,
    title: 'Spor: TFF 2. Lig',
    items: [
      'TFF 2. Lig (Beyaz ve Kırmızı grup) maçları artık LiveScore verisiyle gelir: skor, gol, asist ve kartlar maç ekranında görünür',
      'Yayın sitesindeki takım adı farklı yazıldığında ("Menemenspor" ↔ "Menemen FK") aynı maç iki kez listelenmez; yayın kanalı skorlu maçın üzerinde görünür',
    ],
  },
  {
    id: 163,
    title: 'Spor: maç detayı ve kapsam',
    items: [
      'Süper Lig, 1. Lig ve diğer Avrupa ligleri gibi LiveScore\'dan gelen maçlarda da artık gol, asist, sarı kart, oyuncu değişikliği, devre arası, kadro, diziliş, teknik direktör ve takım istatistikleri görünür',
      'Canlı maçlarda skor ve durum maç ekranında da güncellenir; istatistik ve kadro seyrek yenilenir, istek sayısı düşük kalır',
      'Spor sayfası yalnız Türkiye, Avrupa ve uluslararası erkek futbolunu gösterir; kadın maçları ve Avrupa dışı ülke ligleri listeden çıktı',
    ],
  },
  {
    id: 162,
    title: 'Bugün TV’de: film tespiti',
    items: [
      'Rehber türü vermediğinde, film uzunluğundaki programın adı Wikidata ve IMDb (Cinemeta) kayıtlarında aranır; adın dili otomatik tespit edilip kendi dilinde (Türkçe, Almanca, Rusça, Arapça…) ve İngilizceye çevrilerek de aranır ve film çıkarsa Film sekmesine eklenir (ör. ulusal kanalların akşam filmleri)',
      'Akşam saatleri önce taranır; sonuçlar saklanır, aynı program bir daha aranmaz. Dizi ya da belirsiz çıkan programlar Film sekmesine girmez',
    ],
  },
  {
    id: 161,
    title: 'Dil seçeneği ve Pro fragman',
    items: [
      'Ayarlar › Genel ayarlar › Görünüm ve cihaz bölümünden uygulama dilini Türkçe ya da English seçebilirsiniz; “Otomatik” cihaz dilini izler. Dil değişince uygulama yeniden başlar',
      'İngilizce çeviri ana ekranları, ayarları, oynatıcıyı, spor ve TV rehberi ekranlarını kapsar; kanal, film ve takım adları, bildirimler ile yönetici ekranı şimdilik Türkçe kalır',
      'Fragman oynatma tümüyle Pro üyeliğe bağlandı (otomatik ve elle, YouTube’da arama dahil); deneme süresinde açıktır. Pro değilken fragman alanında kilitli bir kart çıkar, dokununca Pro sayfası açılır',
    ],
  },
  {
    id: 160,
    title: 'Pro: otomatik fragman ve oyuncu ayrıntıları',
    items: [
      'Fragmanı otomatik oynatma (film/dizi ekranı ve vitrin) ile oyuncu ayrıntıları (fotoğraflar ve oyuncu sayfası) Pro üyeliğe bağlandı; deneme süresinde açıktır',
      'Pro değilken kadro adları görünür, başlıkta ve ayar satırında PRO işareti çıkar; oyuncuya ya da otomatik fragman ayarına dokununca Pro sayfası açılır. Fragmanı elle başlatmak herkese açık kalır',
      'Telefondaki listeyi QR kodla TV’ye aktarma zaten Pro’dur',
    ],
  },
  {
    id: 159,
    title: 'Öneriler ve tema kartları',
    items: [
      '“Ne izleyeceğine karar veremedin mi?” bölümünde türe ya da “Başka öner”e basınca sayfa artık en üste kaymaz; odak seçtiğin türde kalır',
      'Her türde en fazla 3 öneri gösterilir; “Şaşırt beni” tek bir film önerir (tekrar basınca bir başkası gelir)',
      'Uygulama teması sayfasında kartlar kendi kutusundan taşmaz; eski TV’lerde de görseller kutuya sığar',
    ],
  },
  {
    id: 158,
    title: 'TV: karşılama ekranı ve telefondan liste aktarma',
    items: [
      'TV’deki “Hoş geldiniz” ekranı artık ekrana sığar: “Kaynak ekle” düğmesi görünür ve odaklıdır, adımlar yan yana dizilir; yanına “Telefondan al” düğmesi eklendi',
      'Ayarlar › Telefondan oynat’ta telefonu QR ya da kodla eşleştirir eşleştirmez liste, favoriler ve kaldığın yer TV’ye hemen aktarılır (daha önce birkaç dakika sonra, kendiliğinden eşitlemede geçiyordu)',
    ],
  },
  {
    id: 157,
    title: 'Oyuncu-film eşleştirmesi daha esnek',
    items: [
      'Oyuncu sayfasındaki yapımlar Türkçe adlarla daha sık eşleşir: Wikidata Türkçe adları (hizmet yanıt vermezse yedek yolla), “Özgün - Türkçe” ayraçlı adların her parçası ve küçük ad farkları hesaba katılır',
      'Hâlâ eşleşmeyen yapımların adı Türkçeye çevrilip yıl şartıyla gevşek eşikle aranır; yanlış yapımla karışmaması için yıl ve sıra numarası denetlenir',
    ],
  },
  {
    id: 156,
    title: 'Oyuncu fotoğrafları',
    items: [
      'Film, dizi ve bilgi ekranlarındaki oyuncu ve yönetmen kartlarında fotoğraf görünür (Wikimedia Commons; kadrodan, bulunamazsa ada göre aranır); fotoğraf yoksa baş harfler kalır',
      'Oyuncu sayfasının başlığında da kişinin fotoğrafı görünür',
    ],
  },
  {
    id: 155,
    title: 'Dikey vitrinde otomatik fragman',
    items: [
      'Telefon dikeyken vitrinli satırlarda, öne çıkan yapımda yaklaşık 1,5 sn bekleyince fragman vitrin alanında otomatik başlar (sessiz); yapım değişince ya da ekran yatay çevrilince durur',
      'Fragman oynarken vitrinin sağ üstünde yuvarlak ses düğmesi çıkar; dokununca ses açılır/kapanır',
      'Telefonda bilgiler gizlenmez (liste kaydırılabilir kalır); “Fragmanı otomatik oynat” ayarı kapalıysa başlamaz',
    ],
  },
  {
    id: 154,
    title: 'Fragman sahnesi yumuşak kenarlı',
    items: [
      'Film/dizi ekranındaki fragman sahnesinin kenarları artık keskin değil: üst ve alt kenar sayfaya karışır, yatay ekranda dört kenar da yumuşak solar',
    ],
  },
  {
    id: 153,
    title: 'Oyuncu kadrosu ve fotoğrafları',
    items: [
      'Film, dizi ve bilgi ekranlarındaki “Oyuncular ve ekip” kartlarında oyuncunun fotoğrafı görünür; fotoğraf yoksa ya da yüklenemezse baş harfler kalır',
      'Oyuncu kartının altında rolün (karakter) adı yazar; yönetmen “Yönetmen” olarak işaretlenir',
      'Oyuncu sayfasının başlığında da fotoğraf görünür',
    ],
  },
  {
    id: 152,
    title: 'Oyuncunun filmleri Türkçe adla eşleşiyor',
    items: [
      'Oyuncu sayfasında ve vizyondaki filmlerde, listenizde Türkçe adıyla bulunan yapımlar artık “Listende yok” yerine “Oynat” olarak görünür',
      'Eşleşme Türkçe adlara (Wikidata) ve küçük ad farklarına (kesme işareti, alt başlık, parantez içi özgün ad) bakar; yıl ve sıra numarası tutmayan filmler birbirine karıştırılmaz',
      'Türkçe adlı bir film/dizi açıldığında IMDb eşleşmesi de aynı yöntemle daha sık bulunur (fragman ve oyuncular için)',
    ],
  },
  {
    id: 151,
    title: 'TV fragmanı: daha hızlı, ses düğmesi',
    items: [
      'Vitrinde fragman daha hızlı başlar (yaklaşık 1,5 sn bekleme); fragman adresi beklerken önceden hazırlanır',
      'Fragman başladıktan 4 sn sonra bilgiler gizlenir',
      'Ses: fragman oynarken vitrinde “Sesi kapat/aç” düğmesi çıkar (ilk kutudan yukarı basıp Tamam); kumandada Oynat/Duraklat tuşu da sesi açıp kapatır. Sesli başlatma engellenirse sonraki fragmanlar sessiz başlar',
    ],
  },
  {
    id: 150,
    title: 'TV vitrininde otomatik fragman',
    items: [
      'TV’de film/dizi listesinde bir yapımın üzerinde birkaç saniye beklenince fragman tam ekran, kontrolsüz oynar; başka yapıma geçince durur',
      'Fragman oynarken kısa süre sonra ekrandaki tüm bilgiler solar ve fragman ekranı kaplar; herhangi bir tuş bilgiyi geri getirir',
      'Ayarlar › “Fragmanı otomatik oynat” kapalıysa vitrin eskisi gibi kalır',
    ],
  },
  {
    id: 149,
    title: 'Fragman kontrolsüz, afişin yerinde',
    items: [
      'Fragman film/dizi ekranının en üstünde, kenardan kenara açılır; YouTube başlığı, ayar ve altyazı düğmeleri görünmez',
      'Gölgeli afiş hazır olduğunda kararır ve video yumuşakça belirir; küçük ses düğmesi sağ altta, video bitince afişe dönülür',
      'Bulunan diğer fragmanlar ve YouTube bağlantısı düğmelerin altında “Diğer fragmanlar” şeridinde',
    ],
  },
  {
    id: 148,
    title: 'Telefonda Netflix gibi vitrin',
    items: [
      'Film ve Dizi ekranı telefonda dikeyken de vitrinli açılır: üstte büyük gölgeli afiş, altında kayan satırlar (Genel ayarlar › Film ve dizi ekranı: Otomatik)',
      'Vitrinde Oynat (dizide İzle) ve Bilgi düğmeleri; afişe dokunmak yapımı açar',
    ],
  },
  {
    id: 147,
    title: 'Fragman araması: yatay sonuç şeridi',
    items: [
      'Fragman ararken YouTube’un bulduğu videolar fragmanın altında yatay kaydırılan bir şeritte listelenir; dokunduğunuz video üstte açılır',
      'En alakalı fragman ilk sıradadır ve otomatik oynar; yanlışsa şeritten doğrusunu seçebilirsiniz. Uygun fragman seçilemese de sonuçlar şeritte görünür',
      'Arama Türkçe adla ve yılsız yapılır (“Asla Teslim Olma fragman”); resmî kanal şartı yoktur. Başlıktaki yıl farklıysa (başka bir yapım) video elenir',
      'Fragman bulunamazsa kartın altında nedeni ve ilk sonuçların adları yazar',
    ],
  },
  {
    id: 146,
    title: 'Fragman araması telefonda düzeltildi',
    items: [
      'Uygulamanın YouTube araması telefonun mobil kimliğiyle gidiyordu ve YouTube’un mobil sayfası okunamıyordu; artık masaüstü sayfası istenir, mobil düzen de okunur',
      'Fragman bulunamazsa kartın altında nedeni yazar (kaç video bulundu, sayfa okunamadı ya da bağlantı hatası); eski hatalı “bulunamadı” kayıtları temizlendi',
    ],
  },
  {
    id: 145,
    title: 'Ana ekran bölümlerinin sırası ayarlardan değişir',
    items: [
      'Ayarlar → Genel → Ana ekran → “Bölüm sırası”: Keşfet, Hızlı erişim, Kaldığın yerden devam, Son izlenenler, Son eklenenler, Film önerileri, Vizyondakiler ve Radyo bölümlerini yukarı, aşağı ya da en üste taşıyabilirsiniz',
      '“Varsayılan sıra” ile eski düzene dönülür. Bağlantı durumu ve alt bilgi her zaman en altta kalır',
    ],
  },
  {
    id: 144,
    title: 'Ana ekranda tek “Son izlenenler”',
    items: [
      'Son izlenen kanallar, filmler ve diziler artık üç ayrı satır yerine tek bölümde sekmeli: Kanallar · Filmler · Diziler',
      'Açılışta en son izlediğiniz türün sekmesi gelir; sekmeye dokununca liste değişir, “Tümünü gör” seçili sekmeyi açar. İzlemediğiniz tür için sekme çıkmaz',
    ],
  },
  {
    id: 143,
    title: 'Fragmanı YouTube’da kendisi bulsun',
    items: [
      'Hazır fragman yoksa uygulama başlığı YouTube’da Türkçe adıyla arar (örn. “Asla Teslim Olma 2026 fragman”); olmazsa özgün adla “official trailer” dener ve bulduğu resmî fragmanı ekranda oynatır',
      'Bulunan videonun adı ve kanalı altında yazar; yanlış çıkarsa sıradaki video denenir, hiçbiri olmazsa “YouTube’da ara” düğmesi kalır',
      'Ayarlar → Genel → “Fragmanı otomatik ara” ile kapatılabilir',
    ],
  },
  {
    id: 142,
    title: 'Vizyondakilerde Türkçe konu ve türler',
    items: [
      'Vizyondaki (listenizde olmayan) filmlerin konu açıklaması otomatik Türkçeye çevrilir; “Özgün metni göster” ile İngilizcesine dönebilirsiniz. Çeviri alınamazsa özgün metin kalır',
      'Türler (Dram, Korku, Gizem…) ve süre (dk) de Türkçe gösterilir',
    ],
  },
  {
    id: 141,
    title: 'Türkçe adlı yabancı yapımlarda fragman',
    items: [
      'Türkçe adı olan yabancı film ve dizilerde (örn. “Bir Skandalın Anatomisi”) ad, Wikidata’dan özgün ada ve IMDb kaydına çevrilir; fragman ve oyuncular oradan gelir',
      'Fragman yine bulunamazsa “YouTube’da fragman ara” düğmesi artık özgün adla arar (örn. “Anatomy of a Scandal 2022 official trailer”)',
    ],
  },
  {
    id: 140,
    title: 'Türk yapımlarında ve Türkçe adlı filmlerde fragman',
    items: [
      'Sağlayıcının (IPTV panelinin) verdiği fragman artık kullanılıyor; internetteki kayıtta fragman olmasa da film ve dizi ekranında görünür',
      'Türkçe adlı filmler panelin verdiği özgün adla da aranır; bir video gömülmeye izin vermezse sıradaki fragman otomatik denenir',
      'Hiçbir fragman bulunamazsa “YouTube’da fragman ara” düğmesi çıkar; oynatılamayan fragmanda açıklama ve arama bağlantısı gösterilir',
    ],
  },
  {
    id: 139,
    title: 'Film ve dizi kategorileri görselli',
    items: [
      'Film ve Dizi kategorileri de Canlı TV gibi gerçekçi görselli kartlarla açılır: aksiyon, komedi, dram, korku, bilim kurgu, animasyon, aşk, gerilim, macera, savaş/tarih, fantastik ve yerli yapımlar için ayrı görseller',
      'Kategori adından tür tanınır (örn. “TR | AKSİYON FİLMLERİ”, “Yerli Diziler”); tanınmayan adlar film/dizi görselini alır. Kart altındaki sayı artık “film” / “dizi” yazar',
    ],
  },
  {
    id: 138,
    title: 'Vizyondaki filmler',
    items: [
      'Ana sayfada “Vizyondaki filmler” satırı: yeni çıkan filmlerin afişleri (internetten, 6 saat saklanır); “Tümünü gör” ile hepsi listelenir',
      'Kart listendeki bir filmse kendi ekranı açılır (“Listende” etiketi, Oynat); listende yoksa “Listenizde yok” bilgi ekranı ve fragman açılır, oyuncu kartları da çalışır',
      'Çocuk modunda satır gösterilmez',
    ],
  },
  {
    id: 137,
    title: 'Fragman, oyuncular ve oyuncu sayfası',
    items: [
      'Film ve dizi ekranında önce afiş görünür, ardından fragman sessiz başlar; “Sesi aç” ile sesi açarsın. Açılmazsa “YouTube’da aç” bağlantısı hazır',
      'Genel ayarlar › Film ve diziler › “Fragmanı otomatik oynat” ile otomatik başlamayı kapatabilirsin; kapalıyken küçük resme dokununca oynar. TV ekranında ve çocuk modunda fragman gösterilmez',
      'Yönetmen ve oyuncular kaydırılabilir kartlar oldu; bir oyuncuya dokununca diğer film ve dizileri listelenir: listendekiler “Oynat”, olmayanlar soluk “Listende yok” (dokununca bilgi ekranı ve fragman açılır)',
    ],
  },
  {
    id: 136,
    title: 'Radyo: önce listendeki kanallar',
    items: [
      'Radyo & Müzik artık önce kendi listendeki radyo kanallarını gösteriyor (kategorisi ya da adı “Radyo” olanlar); ana sayfadaki radyo satırı da onlardan dolar',
      'İnternet radyo dizini yedekte: listende radyo yoksa kendiliğinden açılır; varsa “İnternet radyoları” düğmesiyle istediğinde geçersin. Listede radyo varken dizine hiç bağlanılmaz',
      'Listedeki radyolar müzik çalar ekranında açılır, favoriye eklenebilir; gizlediğin ya da kilitlediğin kategoriler radyoda da gizli kalır',
    ],
  },
  {
    id: 135,
    title: 'Canlı TV kategorileri görselli',
    items: [
      'Canlı TV’de her kategori kendi gerçekçi görseliyle geniş kart oldu: spor, sinema, haber, çocuk, müzik, dini, belgesel, dizi, 4K, ulusal, yabancı, eğlence ve diğerleri',
      'Kategori adına göre görsel kendiliğinden seçilir; tanınmayan adlar genel görseli alır. Liste ve ızgara görünümünde çalışır, internet gerekmez',
      'Renkli temalarda kartın rengi ve sol çubuğu temayla uyumlu; düzenleme modunda eski sade satırlar durur',
    ],
  },
  {
    id: 134,
    title: 'Ne izleyeceğine karar veremedin mi?',
    items: [
      'Ana sayfada tür çipleri (Aksiyon, Komedi, Dram, Korku…) ve altında kendi film listenden öneriler var; çipler en çok filmi olan türlerden oluşur',
      'Aynı çipe tekrar dokunur ya da “Başka öner” dersen farklı filmler gelir; izlemediklerin önce, puanı yüksekler öne çıkar',
      '“Şaşırt beni” tüm türlerden rastgele seçer; öneriye dokununca film ekranı açılır',
    ],
  },
  {
    id: 133,
    title: 'Radyo & Müzik',
    items: [
      'Ana sayfadaki “İzleme listesi” kısayolunun yerine “Radyo & Müzik” geldi; izlediklerin “Son izlenen” satırlarında duruyor',
      'Türkiye ve diğer ülkelerin radyo istasyonları: arama, tür çipleri (pop, türkü, arabesk, haber, spor…), ülke seçimi ve favoriler',
      'Ana sayfada logolu radyo satırı: önce favorilerin, sonra en çok dinlenenler',
      'Radyo ekran kapalıyken de çalar; müzik çalar ekranı, önceki/sonraki istasyon ve bildirim düğmeleri çalışır',
      'Liste 24 saat saklanır; çocuk modunda radyo kapalıdır',
    ],
  },
  {
    id: 132,
    title: 'Sayfaların içi de çok renkli',
    items: [
      'Renkli temalarda artık her sayfanın içinde farklı renkler var: Bugün TV’de’nin Spor, Film ve Dizi sekmeleri, gün çipleri, program satırları, TV rehberi kategorileri, spor maçları, kanal ve kategori listeleri, kaynak kartları ve başlıklar paletin farklı renklerini sırayla alır',
      'Seçili öğe kendi rengiyle dolar, rozet ve ilerleme çubuğu satırın rengini taşır; dolgu üstündeki yazı hep koyudur',
    ],
  },
  {
    id: 131,
    title: 'Renkli temalar tüm uygulamaya yayıldı',
    items: [
      'Renkli kartlar, Dolu renk, Neon cam ve Gün batımı temalarında vurgu rengi artık bölüme göre değişir: Canlı TV turkuaz, Filmler turuncu, Favoriler sarı, Bugün TV’de mavi, TV rehberi turkuaz ve benzeri',
      'Seçili sekme, chip, ŞİMDİ rozeti, ilerleme çubuğu ve ana düğmeler her yerde mor yerine bulundukları bölümün rengiyle görünür',
    ],
  },
  {
    id: 130,
    title: 'Yönetici paneli bağlantısı',
    items: [
      'Panel kilidini açarken GitHub’a bağlanılamazsa istek Android’in kendi ağ katmanından yeniden denenir',
      'Hâlâ olmuyorsa hata nedeni ayırt edilir: telefonda GitHub açılmıyor (VPN/Özel DNS) ya da istek tarayıcı katmanında engellenmiş',
    ],
  },
  {
    id: 129,
    title: 'Ayarlar renkli temalara uyuyor',
    items: [
      'Renkli kartlar, Dolu renk, Neon cam ve Gün batımı temalarında ayar karoları ve ayar sayfalarındaki bölümler kendi renginde görünür',
    ],
  },
  {
    id: 128,
    title: 'Tüm ayar sayfaları yenilendi',
    items: [
      'Oynatıcı, görünüm ve animasyon, otomasyon, TV rehberi, planlananlar, profiller, üyelik, yedek, uygulama şifresi, çocuk profili ve Telefondan oynat sayfaları Genel ayarlar gibi bölümlere ayrıldı',
      'Açma/kapama seçenekleri anahtara döndü; açıklamalar kısaldı, düğmeler ve seçim kutuları hizalandı',
    ],
  },
  {
    id: 127,
    title: 'Genel ayarlar yenilendi',
    items: [
      'Ayarlar bölümlere ayrıldı: Canlı TV, Film ve diziler, Görünüm ve cihaz, Son izlenenler, Güvenlik ve yedek, Destek',
      'Onay kutuları anahtara döndü; açıklamalar kısaldı, seçim kutuları ve düğmeler hizalandı',
    ],
  },
  {
    id: 126,
    title: 'Açılış animasyonu',
    items: [
      'Uygulama açılırken logo belirir ve üzerinden ışık geçer; arayüz hazır olunca kendiliğinden kalkar (yaklaşık 1,3 saniye)',
      'Sayfa yenilenince (liste değiştirme, yedek geri yükleme) tekrar oynamaz; sistemde “animasyonları kaldır” açıksa gösterilmez',
    ],
  },
  {
    id: 125,
    title: 'Hediye üyelik ve cihaz kimliği',
    items: [
      'Üyelik penceresinde cihaz kimliği ve Kopyala düğmesi var; destek ya da hediye üyelik için bu kimliği iletebilirsiniz',
      'Yöneticinin cihazınıza verdiği hediye üyelik, uygulama açılınca ya da Üyelik penceresi açılınca kendiliğinden etkinleşir; durum metninde “hediye” ve kalan gün görünür',
    ],
  },
  {
    id: 124,
    title: 'Üyelik artık tek cihazda kullanılır',
    items: [
      'Satın alınan üyelik aynı anda bir telefonda ve bir TV’de kullanılabilir',
      'Yeni cihaza geçince Üyelik penceresindeki “Bu cihazı kullan” düğmesiyle üyeliği taşıyabilirsiniz; önceki cihazda kapanır (ayda en çok 2 taşıma)',
      'Sunucuya yalnızca aboneliğin geri döndürülemez özeti, cihaz kimliği ve cihaz türü gider; internet yokken 7 gün boyunca üyelik çalışmaya devam eder',
    ],
  },
  {
    id: 123,
    title: 'Kayıtlar dikey ekranda artık gerilmiyor',
    items: [
      '“Telefon oynatıcı yönü: Dikey” seçiliyken kayıt izlerken görüntü tüm ekrana gerilip bozuluyordu; artık video üstte doğru oranda, denetimler altta açılır',
      'Kayıt oynatırken de Tam ekran / Küçük ekran düğmesi kullanılabilir',
    ],
  },
  {
    id: 122,
    title: 'Sorun raporuna üyelik durumu eklendi',
    items: [
      'Sorun raporu artık üyelik durumunu da içerir (Deneme, Standart, Pro, Süresi doldu); gönderilmeden önce önizlemede görünür',
      'Yönetici panelindeki Raporlar sekmesi üyelik dağılımını ve her cihazın üyelik durumunu gösterir',
    ],
  },
  {
    id: 121,
    title: 'Yeni tema sayfası',
    items: [
      'Temalar uygulamanın gerçek ana ekran görüntüleriyle gösterilir',
      'Uygula düğmesi kalktı: dokunduğunuz tema hemen uygulanır',
      'Pro olan temalar kartlarında işaretlidir; Yönetici panelindeki yeni Temalar sekmesinden hangilerinin Pro olacağı seçilir',
    ],
  },
  {
    id: 120,
    title: 'Müzik çalar: kaydırarak şarkı değiştirme, yukarı kaydırınca büyüyen liste',
    items: [
      'Müzik çalarda kapağı sola kaydırınca sonraki, sağa kaydırınca önceki şarkı açılır',
      'Şarkı listesini yukarı kaydırınca çalar alanı küçülür ve liste büyür; listenin başında aşağı çekince eski haline döner',
    ],
  },
  {
    id: 119,
    title: 'Harici oynatıcıya aktarma hatası düzeltildi',
    items: [
      'Harici oynatıcı düğmesi “i is not defined” hatası verip oynatıcı seçim penceresini açmıyordu; düzeltildi',
      'Müzikte harici oynatıcı listesinde müzik çalar uygulamaları da çıkar',
      'Metin ayrıştırma hataları giderildi: saati yalnız “20:30” biçiminde gelen programların başlangıcı, uyarı metinlerindeki koyu yazı işaretleri ve başlık eşleştirmedeki boşluklar',
    ],
  },
  {
    id: 118,
    title: 'Medya merkezi: Müzik sekmeleri, şarkı bilgisi ve kapak; m3u hatası düzeltildi',
    items: [
      'Medya merkezine “Müzik” bölümü geldi: Şarkılar, Sanatçılar, Albümler, Favoriler ve Son çalınan sekmeleri; “Tümünü oynat” ve “Karışık” düğmeleri',
      'Şarkı adı, sanatçı, albüm ve süre dosya etiketinden okunur; etiketi olmayan şarkı dosya adıyla görünür. Arama sanatçı ve albümü de bulur',
      'Dosyaya gömülü kapak resimleri müzik çalarda, şarkı listesinde ve sıradaki şarkılarda görünür',
      'Müzik çalarda yıldız şarkıyı Müzik favorilerine ekler; uzun şarkı adına dokununca adın tamamı açılır',
      'Müzik listesine giren .m3u oynatma listesi dosyaları artık şarkı sayılmaz',
    ],
  },
  {
    id: 117,
    title: 'Vitrinli satırlar film/dizi ekranı geri geldi; vitrin, odak halkası ve ana ekran düzeltmeleri',
    items: [
      'Film ve dizi ekranı “Vitrinli satırlar” ayarında kategoriler yeniden yatay kayan satırlar olarak açılır; her satırın üstünde kategori adı görünür',
      'TV vitrini: odaktaki yapımın arka plan görseli artık güvenilir biçimde yüklenir; başlıkta yalnız ad yazar, bölüm ve tarih alt satırda',
      'Odak halkası kutunun çevresinde tam görünür: satırlarda, kategori içinde ve ana ekrandaki “Son eklenen filmler” satırında kırpılmaz, ekran dışına taşmaz',
      'TV’de kutular daha büyük ve afişler doğru oranda; kutudaki ad alanı alttan yarım satır göstermez',
      'Kategorileri düzenlerken (sırala, gizle, kilitle) düğmeler ızgara görünümünde de çıkar',
      'Ana ekranda aynı film “Son eklenen filmler” satırında bir kez gösterilir',
      'Vitrinli satır görünümünde vitrin artık telefonda da var: üstte öne çıkan yapımın gölgeli görseli, kaydırdıkça değişir; dokununca açılır',
      'Mini müzik çalar: müzik arka planda çalarken sekmelerin üstünde şarkı adı, duraklat, sonraki ve kapat düğmeleri',
      'Profiller (Ayarlar > Profiller): her aile üyesinin favorileri, izleme listesi ve kaldığı yer ayrı tutulur; kaynaklar ve ayarlar ortaktır',
      'Afişi olmayan filmlerde afiş, film eşleştirmesinden bulunup gösterilir',
      'İlk açılışta uygulamayı üç adımda anlatan karşılama ekranı',
      'İçerik uyarıları: doğrulanmış kaydı olmayan film ve dizilerde tür ve özetten çıkarılan tahmini uyarılar gösterilir (yerli ve yabancı); uyarı simgeleri artık görünür',
      'Vitrinli satır görünümünde arama kutusu ve Düzenle çubuğu vitrinin üstünden kalktı; “Kategorileri düzenle” üst çubukta',
      'Oynatıcı: yükleniyor halkası oynat düğmesinin üstüne binmez; çözülemeyen ses biçiminde ekrana uyarı çıkmaz, Ses düğmesi işaretlenir',
      'Canlı TV ızgarasında kanal adının ikinci satırı kesilmez',
      'Ses: Ayarlar > Oynatıcı’da “Yazılım ses çözücüsü (deneysel)”; açılınca cihazın çözemediği AC3/E-AC3/DTS sesli yayınlar uygulamanın kendi çözücüsüyle çalınır, uygulama kapanırsa kendiliğinden kapanır',
      'Canlı yayın: yavaş açılan ya da veri yavaş gelen kanallarda (özellikle “UHD” kanallar) 7 sn’de bir baştan bağlanma döngüsü giderildi; veri geliyorsa yayın beklenir, yeniden açılışa ilk açılış kadar süre tanınır',
      'Afişler, kanal logoları, takım simgeleri ve bayraklar cihazda saklanır (en çok 160 MB); aynı görsel her açılışta yeniden inmez. Wi-Fi’dayken uygulama açıldıktan sonra favori, devam eden ve son eklenen filmlerin afişleri ile içerik uyarıları ve bugünün maçlarının takım simgeleri arka planda önceden indirilir (Ayarlar’dan kapatılabilir, önbellek temizlenebilir)',
      'Listeyi TV’ye aktar (Pro): liste olmayan TV’nin ilk ekranında “Telefondan al” ile QR kod ve 6 haneli kod gösterilir; telefonda Ayarlar > Yedekle / geri yükle > TV ile eşitle’de “TV’deki QR kodu tara” (ya da kodu girerek) eşleşince liste, favoriler ve kaldığın yer TV’ye geçer; aynı Wi-Fi gerekir',
      'Oynatıcı: düğmeler ve pencereler yenilendi; açık düğmenin yazısı görünür, “Yayın bilgisi” penceresinde başlık ve kapat (X) düğmesi var, dikeyde düğmelerin altında durur',
      'Müzik çalar: telefonda şarkı açınca dikey müzik çalar ekranı açılır; tam ekran renkli arka plan, kapak, karışık çalma ve tekrarlama düğmeleri, sıradaki şarkılar',
      'Bugün TV’de ekranı yenilendi: büyük başlık ve tarih, sayaçlı Spor / Film / Dizi sekmeleri, saat, ŞİMDİ rozeti ve ilerleme çubuklu program kartları; renkler seçtiğiniz tema rengine uyar. Üstteki düğmelerle program ya da kanal araması ve gün seçimi yapılır',
      'TV Rehberi yenilendi: üstte başlık, arama ve yenile düğmeleri; Kategoriler / Tümü / Favoriler / Son İzlenen çipleri; kategori simgeleri ve kanal sayıları. Zaman çizelgesinde gün seçici (bugünden 7 gün), 3 saat kaydırma, şimdi etiketi, kanal logosu ve kalite satırı, ilerleme çubuklu program kutuları; renkler seçtiğiniz temaya uyar',
      'Ana ekranda artık son izlediklerin görünür: “Son izlenen kanallar”, “Son izlenen filmler” ve “Son izlenen diziler” ayrı satırlar olarak gelir (en yenisi başta); kanala dokununca doğrudan açılır, “Tümünü gör” tam listeye götürür. Diziler de artık son izlenenlere kaydedilir',
      'Telefonda dikey vitrinli satır görünümünde vitrin büyüdü: film konusu 5 satıra kadar gösterilir (küçük ekranlarda 4 ya da 3 satır), başlık ve künye kırpılmaz',
      'Uygulama Google Play’e hazırlanıyor: Play sürümünde Standart ve Pro yıllık abonelik Google Play üzerinden alınır, deneme teklifi ve fiyat üyelik ekranında görünür. Bu APK sürümü olduğu gibi tamamen açık kalır',
      'TMDB bağlantısı tamamen kaldırıldı: film ve dizi ayrıntısındaki yaş sınırı ve içerik uyarıları artık yalnız KTB, Screenwise ve sağlayıcının tür ve özetinden gelir; elle girilmiş kayıtlar ve TMDB’ye giden hiçbir istek kalmadı',
      'Uygulamada marka adı geçen “Netflix gibi / Netflix düzeni” adları “Vitrinli satırlar” ve “Öne çıkanlar önce” olarak değişti',
    ],
  },
  {
    id: 116,
    title: 'Oynatıcı ayarları sekmeleri, diyalog vurgulama, oynatma hızı ve yeni ana ekran',
    items: [
      'Oynatıcıda yeni Ayarlar düğmesi: Ses, Altyazı ve Görüntü & Hız sekmeleri tek pencerede (Ses ve Altyazı düğmeleri de bu pencereyi açar)',
      'Diyalog vurgulama: konuşmaları daha net öne çıkarır (Android); Gece modu açma/kapama anahtarı ve düzey seçimi aynı pencerede',
      'Oynatma hızı 0,5x – 2x (film ve diziler); canlı yayında kapalı',
      'Altyazı boyutu 5 kademe (14–28), yeni Kırmızı renk',
      'Ana ekran: saate göre karşılama, Kaldığın yerden devam et ve Son eklenen filmler satırları, Bağlantı ve liste durumu kartı',
      'Ana ekran üstünde Kaynak ekle ve Kaynak değiştir düğmeleri',
    ],
  },
  {
    id: 115,
    title: 'Medya merkezi: cihaz kütüphanesi, ağ paylaşımları, müzik ve fotoğraf',
    items: [
      'Cihazdan oynat artık Medya merkezi: telefondaki ve harici kart / USB bellekteki klasörleri ekleyip küçük resimlerle klasör klasör gezebilirsin (depolama izni gerekmez)',
      'Birden fazla video ya da şarkı seçince ya da bir klasörde Tümünü oynat deyince dosyalar ada göre doğal sırayla arka arkaya oynar',
      'Yerel videoların izleme konumu kaydedilir; aynı dosyayı yeniden açınca kaldığın yerden devam eder',
      'Aynı klasördeki .srt / .vtt altyazı videoyla otomatik yüklenir; Türkçe (Windows-1254) altyazılar da doğru görünür',
      'Cihaz klasörlerinde ada göre arama (Türkçe harf duyarsız) ve Son eklenenler listesi',
      'WebDAV, SMB (Windows paylaşımı) ve DLNA / UPnP medya sunucularındaki videolara, müziğe ve fotoğraflara erişim',
      'Müzik ekran kapalıyken de çalar; fotoğraflar kaydırmalı galeri ve slayt gösterisiyle açılır',
      'Klasörler uygulama şifresiyle kilitlenebilir; kilitli klasörlerin dosyaları arama ve Son eklenenler listesinde görünmez',
    ],
  },
  {
    id: 114,
    title: 'Cihazdaki medya dosyalarını uygulamada oynatma',
    items: [
      'Ana ekrana Cihazdan oynat kısayolu eklendi',
      'Android sistem dosya seçicisinden cihazdaki video ve ses dosyaları seçilebilir',
      'Dosya seçici çağrısı yerel Android köprüsüne bağlandı',
      'Seçilen dosya uygulamanın yerel oynatıcısında açılır; dosya uygulama deposuna kopyalanmaz',
    ],
  },
  {
    id: 113,
    title: 'Film ve dizi uyarıları çoklu kaynaklardan tamamlanıyor',
    items: [
      'TMDB film yayın sınıflandırmalarındaki ve dizi içerik derecelendirmelerindeki açıklayıcı tanımlayıcılar da okunur',
      'Şiddet, korku, cinsellik, çıplaklık ve ağır dil gibi işaretler kaynak verisine dayanarak gösterilir',
      'Yaş sınıfı ve içerik uyarıları ayrı değerlendirilir; tanımlayıcı yoksa uyarı tahmin edilmez',
      'Ayrıntılı uyarılarda TMDB bölgesel kaynağı belirtilir',
    ],
  },
  {
    id: 112,
    title: 'TMDB içerik tanımlayıcılarından ek uyarılar',
    items: [
      'Film ve dizilerin TMDB bölgesel yaş sınıflandırmalarındaki içerik tanımlayıcıları da taranır',
      'Şiddet, korku, cinsellik ve çıplaklık gibi açıkça belirtilen tanımlayıcılar içerik uyarılarına eklenir',
      'Türkiye kaydı bulunmadığında desteklenen diğer ülke sınıflandırmaları alternatif kaynak olarak değerlendirilir',
      'Uyarıların kaynağı ayrıntılı uyarılar penceresinde gösterilir; veri yokluğu güvenli içerik anlamına gelmez',
    ],
  },
  {
    id: 111,
    title: 'İçerik uyarılarında alternatif eşleştirme',
    items: [
      'Film ve diziler Screenwise üzerinde IMDb kimliği, Türkçe ad, katalog adı ve orijinal adla alternatif sorgularla aranır',
      'Yıl bilgisi eşleşmeyi engellediğinde yıl olmadan da arama yapılır; sonuçlar tür ve başlık benzerliğiyle doğrulanır',
      'KTB film sınıflandırması Türkçe, katalog ve orijinal adlarla ayrı ayrı aranır',
      'Uyarı bulunamayan kayıtların yeniden tarama süresi 24 saatten 6 saate indirildi',
      'Kaynakta doğrulanmayan içerik uyarıları tahmin edilerek gösterilmez',
    ],
  },

  {
    id: 110,
    title: 'Dizilerde içerik uyarıları',
    items: [
      'Dizi ayrıntı sayfasında yaş sınırı ve içerik uyarıları artık film sayfasındaki gibi gösterilir',
      'Kaynak geçici hata verirse "uyarı yok" sonucu günlerce saklanmaz; birkaç dakika sonra yeniden denenir',
      'Film bilgisi alınamasa bile içerik uyarıları başlık üzerinden aranır',
    ],
  },
  {
    id: 109,
    title: 'Dikey oynatma: YouTube düzeni',
    items: [
      'Telefon dik tutulurken video üstte (16:9), altında başlık, favori ve araç düğmeleri; canlıda yayın akışı, film/dizide öneri ve bölüm listesi',
      'Kontroller yalnız videonun üstünde görünür ve kendiliğinden gizlenir; alttaki düğmeler ve liste hep erişilebilir',
      'Dikeyde parlaklık, ses ve sarma kaydırmaları video alanında çalışır; alt listeye dokunmak kontrolleri açıp kapatmaz',
    ],
  },
  {
    id: 108,
    title: 'Dikey oynatıcı görüntü alanı düzeltildi',
    items: [
      'Android yerel video görünümü artık gizli HTML video öğesinin sıfır ölçülerini değil, gerçek video alanını temel alır',
      'Dikey canlı TV ve film/dizi oynatımında video alanı ekranın yaklaşık yüzde 46 yüksekliğini kullanır',
      'Sığdır seçeneğinde görüntü oranı korunur; video alanı EPG veya öneri listesinin altına taşmaz',
    ],
  },
  {
    id: 107,
    title: 'Dikey film ve dizi oynatıcı yerleşimi iyileştirildi',
    items: [
      'Video, orijinal 16:9 oranı korunarak ekran genişliğine sığar; kontrol alanı daha geniş tutulur',
      'Medya kontrol düğmeleri beş sütunlu düzende satırlara yerleşir ve ekran dışına taşmaz',
      'Görüntü boyutlandırma düğmesi dikey oynatıcıda görünür kalır',
      'Film önerileri ve dizi bölümleri yatay kartlar yerine dikey, kaydırılabilir liste olarak gösterilir',
    ],
  },
  {
    id: 106,
    title: 'Film ve dizi oynatıcı dikey düzene geçirildi',
    items: [
      'Film ve dizi oynatımında video üst alanda kaynak en-boy oranı korunarak, kırpılmadan ekran genişliğine sığdırılır',
      'Medya kontrolleri ve görüntü boyutlandırma seçeneği video alanında kalır',
      'Film oynatımında altta önerilen filmler, dizi oynatımında bölümler yatay kaydırmalı listede gösterilir',
    ],
  },
  {
    id: 105,
    title: 'Dikey oynatıcı görüntü oranı düzeltildi',
    items: [
      'Canlı yayın videosu dikey ekranda 16:9 alana sığdırılır; görüntü kırpılmaz',
      'EPG paneli video alanının hemen altından başlayarak kalan ekranı kullanır',
      'Android yerel oynatıcı boyutu doğrudan video alanının ölçüsüne eşitlenir',
    ],
  },
  {
    id: 104,
    title: 'Dikey oynatıcı ve EPG ekranı düzenlendi',
    items: [
      'Dikey canlı TV görünümünde video üst bölümde, yayın akışı alt bölümde ayrı alanlarda gösterilir',
      'EPG listesi kendi alanında kaydırılır; oynatma kontrolleri video bölümünde kalır',
      'Android yerel oynatıcı görüntüsü de dikey bölünmüş düzene göre yeniden boyutlandırılır',
    ],
  },
  {
    id: 103,
    title: 'Kategori düzenleme görünümü düzeltmesi',
    items: [
      'Izgara görünümünde kategori düzenlerken kategori adları yeniden görünür; gizle, kilitle ve taşıma düğmeleri korunur',
    ],
  },
  {
    id: 102,
    title: 'Kanal D rehberi ve film listesi için ek kaynak düzeltmesi',
    items: [
      'Kanal D için açık saatli yayın akışı kaynağı önceliklendirildi; 13 Kasım akışında Ana Haber 19.00–20.00, Beyaz’la Joker 20.00–23.15 ve Daha 17 23.15–02.00 olarak düzeltilir',
      'Önceki sürümden kalan hatalı EPG önbelleği yeni düzeltme sürümünde zorunlu yenilenir',
      'Film yayın akışı ana kaynaktan okunamazsa TV’de Bugün film listesi yedek kaynak olarak kullanılır'
    ],
  },

  {
    id: 101,
    title: 'Kanal D yayın akışı düzeltildi',
    items: [
      'Kanal D için harici EPG birleştirmesinde EPGShare program saatleri önceliklendirildi',
      'Kanal D Ana Haber ve Beyaz’la Joker programlarının hatalı uzayan bitiş süreleri düzeltildi',
      'Güller ve Günahlar, Daha 17 ve diğer bilinen Kanal D dizileri Bugün TV’de Dizi alanında gösterilir; haber ve yarışmalar dizi sayılmaz'
    ],
  },

  {
    id: 100,
    title: 'Eksik kanallar için harici EPG desteği',
    items: [
      'Kanal D gibi IPTV listesinde bulunan ancak sağlayıcının kendi rehberinde bulunmayan kanallar için harici XMLTV rehberi de alınır',
      'Sağlayıcının EPG verisi önceliğini korur; harici kaynak yalnızca eksik kanal rehberlerini tamamlar',
      'M3U listesinde EPG adresi olmasa bile ücretsiz birleşik rehberden eşleşen kanalların yayın akışı yüklenir'
    ],
  },

  {
    id: 99,
    title: 'Film yayın akışı ayrıştırıcısı yeniden düzenlendi',
    items: [
      'Film kayıtları artık kanal yayın akışı bağlantıları ile hemen öncesindeki saat ve program adından da okunur',
      'Kaynak yanıtında saat ve kanal bağlantısı sayıları gösterilerek hata teşhisi kolaylaştırıldı',
      'Film saatlerinin ekrana aktarılmasını engelleyen zaman ayrıştırma ifadesi düzeltildi'
    ],
  },

  {
    id: 98,
    title: 'Bugün TV’de film listesi eşleştirme sorunu giderildi',
    items: [
      'Film yayınları artık IPTV listenizde ilgili kanal bulunmasa bile saat, film adı ve yayıncı kanal adıyla listelenir',
      'Kaynak sayfasındaki HTML yapısı değişse bile saat ve kanal bağlantılarından yedek ayrıştırma yapılır',
      'Film sayacı kanal eşleşmesine bağlı olmadan gerçek yayın kayıtlarını sayar; eşleşen kanal varsa oynatma için kullanılır'
    ],
  },

  {
    id: 97,
    title: 'Film yayın akışı saatleri düzeltildi',
    items: [
      'Film kaynağından gelen HH:MM yayın saatleri artık doğru ayrıştırılır ve kanal eşleştirmesine aktarılır; bu nedenle harici film listesinin boş kalmasına yol açan hata giderildi'
    ],
  },
  {
    id: 96,
    title: 'Film listesi ve FB TV sınıflandırması düzeltildi',
    items: [
      'Boş veya sıfır uzunlukta kayıtlı Film kanalı tercihi artık otomatik kanal seçimi olarak değerlendirilir; Film sayacının yanlışlıkla sıfır kalması önlenir',
      'TR: gibi ülke ön ekleri bulunan FB TV kanal adları da Spor olarak tanınır ve Dizi listesinden çıkarılır'
    ],
  },
  {
    id: 95,
    title: 'Film yayın akışı kaynağı eklendi',
    items: [
      'Bugün TV’de > Film listesi TV Yayın Akışı kaynağından alınır; film adı, yayın saati ve kanal bilgisi IPTV kanal listenizle eşleştirilir',
      'Kaynak erişilemezse mevcut EPG tabanlı film listesi yedek olarak kullanılmaya devam eder; Spor ve Dizi ekranları değişmez'
    ],
  },
  {
    id: 94,
    title: 'Film kanalı seçimi ve FB TV filtresi',
    items: [
      'Film sekmesine ayrı Film kanalları seçimi eklendi; seçimler kaynak bazında saklanır ve genel kanal filtresinden bağımsızdır',
      'Film listesinde yalnız seçilen kanallardaki EPG tarafından açıkça Film/Sinema olarak tanımlanan programlar gösterilir; türü belirsiz yayınlar tahminle eklenmez',
      'FB TV, kanal adı ve program kategorisi ne olursa olsun Dizi akışından çıkarılır ve Spor olarak sınıflandırılır'
    ],
  },
  {
    id: 93,
    title: 'Bugün TV’de tür ve kanal filtreleri düzeltildi',
    items: [
      'Program süresi artık tek başına Film sayılmasına neden olmaz; yalnız EPG’de açıkça film/sinema olarak işaretlenen yayınlar veya tanımlı sinema kanallarının yayınları Film listesine girer',
      'S Sport, beIN Sports, A Spor, TRT Spor ve Sports TV yayınları kanal adına göre Spor olarak sabitlenir; A Para Film ve Dizi listelerinden çıkarılır',
      'beIN Series dizi kanalı olarak, Sinema TV ve beIN Movies gibi kanallar film kanalı olarak önceliklendirilir'
    ],
  },
  {
    id: 92,
    title: 'Bugün TV’de sinema kanalları ve dizi kanalı filtresi',
    items: [
      'Film sayacı için hatalı EPG kategori eşleşmesi düzeltildi; Sinema TV, beIN Movies, MovieSmart ve FilmBox gibi mevcut kanalların yayınları Film listesine eklenir',
      'beIN Series kanalları varsa Dizi listesine alınır; S Sport, A Para ve diğer spor kanalları Dizi akışından çıkarılır'
    ],
  },
  {
    id: 91,
    title: 'Bugün TV’de film sınıflandırması ve dizi takibi',
    items: [
      'TV rehberinde Drama, Komedi, Aksiyon, Gerilim gibi tür etiketleri bulunan uzun metraj programlar Film sayımına katılır; bölüm/sezon bilgisi bulunanlar dizi olarak kalır',
      'Bugün TV’de dizi programının ayrıntı ekranına Diziyi takip et / Dizi takibini bırak düğmesi eklendi; takip tercihi Dizi akışı ile ortak kullanılır'
    ],
  },
  {
    id: 90,
    title: 'Benzer filmler ve kumandayla kanal geçişi',
    items: [
      'Film detaylarının altında aynı kategori ve mevcut film metaverisine göre sıralanan benzer içerikler yatay afiş şeridinde gösterilir; M3U ve Xtream kaynakları desteklenir',
      'Benzer film kartları TV kumandasıyla odaklanabilir; OK ile seçilen filmin detay ekranı açılır',
      'Canlı TV’de CH+ / CH− ve medya sonraki/önceki tuşları kanal listesinde ileri-geri geçiş yapar; listenin uçlarında başa veya sona sarar',
      'Film ve dizi oynatımındaki sonraki/önceki içerik davranışı kanal geçişi için değiştirilmez'
    ],
  },
  {
    id: 89,
    title: 'Film hatırlatıcıları ve dizi takibi',
    items: [
      'Bugün TV’de film satırlarında kanal logosu ve film hatırlatıcısı gösterilir; zil düğmesi TV kumandasıyla odaklanıp seçilebilir ve Planlananlar listesine kaydedilir',
      'Dizi akışında yıldız düğmesiyle diziler takip listesine eklenir veya çıkarılır; takip edilen diziler için doğrulanmış “Yeni Bölüm” yayınları otomatik hatırlatıcıya dönüşür',
      'Aynı yeni bölüm için yinelenen bildirim planı oluşturulmaz; dizi takibi bırakıldığında o diziye ait otomatik planlar kaldırılır',
      'Kanal adı ve logosu mevcut canlı kanal listesiyle eşleştirilir; TV kumandası odağı satır eylemleri arasında korunur'
    ],
  },
  {
    id: 88,
    title: 'Spor ekranı puan durumu düğmesi',
    items: ['Puan durumu simgesinin yanına görünür metin etiketi eklendi; düğme TV kumandası ve dokunmatik kullanım için belirginleştirildi']
  },
  {
    id: 87,
    title: 'Dizi akışında spor kanalı filtresi',
    items: [
      'Sports TV, S Sport, beIN SPORTS, TRT Spor, A Spor, Tivibu Spor ve Eurosport gibi spor kanallarının programları dizi listelerinden çıkarıldı',
      'Filtre hem haftalık dizi kaynağına hem ücretsiz EPG tamamlamasına hem de önbellekten gelen eski kayıtlara uygulanır'
    ],
  },
  {
    id: 86,
    title: 'Dizi akışı listeleme düzeni',
    items: [
      'Bugünün dizi akışında süresi geçmiş programlar da listelenir',
      'Dizi akışı ilk açıldığında liste şu anki yayına hizalanır; önceki yayınlar yukarı kaydırılarak görülebilir',
      'Bugün TV’de ekranındaki alt Dizi akışı kısayolu kaldırıldı'
    ],
  },
  {
    id: 85,
    title: 'Ana ekran kart görünümü düzeltmesi',
    items: ['Bugün TV’de kartındaki başlık ve alt açıklama satırlarının kart dışına taşması düzeltildi; metin boyutu ve aralıklar ekrana göre ayarlandı'],
  },
  {
    id: 84,
    title: 'TV rehberi ve dizi akışı düzeltmeleri',
    items: [
      'Bugün TV’de ekranındaki dizi sayısı ve listesi, haftalık dizi akışı ile ücretsiz EPG kayıtları birleştirilerek tamamlanır',
      'Dizi akışında geçmiş programlar bugünün listesinden çıkarılır; devam eden ve sıradaki programlar gösterilir',
      'Dizi hatırlatıcı düğmeleri Android TV kumandasıyla odaklanabilir ve seçilebilir; kanal logosu varsa kanal adının yanında gösterilir'
    ],
  },
  {
    id: 83,
    title: 'Android TV için alternatif görüntü çözücü tercihleri',
    items: [
      'Oynatıcı ayarları › Görüntü çözücü bölümüne üç seçenek eklendi: Otomatik, Donanım öncelikli ve Yazılım öncelikli. Seçim Android Media3 üzerinde uygulanır ve açık yayın yeniden başlatılır',
      'Mi TV Stick 4K gibi Android TV cihazlarında görüntü bozulması yaşanırsa önce Donanım öncelikli, sonuç alınamazsa Yazılım öncelikli denenebilir. Yazılım çözümleme işlemciyi daha fazla kullanabilir',
      'Harici oynatıcı seçeneği mevcut şekilde korunur; cihazda VLC veya MX Player yüklüyse Android seçim penceresinden açılabilir'
    ],
  },
  {
    id: 82,
    title: 'Yayın bilgisinde çözücü ve olay kaydı',
    items: [
      'Oynatıcıdaki “Yayın bilgisi” artık video çözücüsünün adını (donanım/yazılım), uyumlu modun açık olup olmadığını ve son olayları gösterir: her adres denemesi, hatanın nedeni (HTTP kodu, çözücü, hata türü), çizilen kare sayısı, yeniden bağlanmalar. Bir kanal TV’de açılmayınca nedeni bu panelden okunur',
      'Uyumlu mod yazılım çözücüyü artık yalnız H.264 ve MPEG-2 yayınlarda öne alır; UHD (H.265) kanallarda yazılım çözücü yetişemediği için donanım çözücüde kalınır. Ayarlardaki “Görüntü çözücü: Yazılım” seçimi eskisi gibi her şey için geçerlidir'
    ],
  },
  {
    id: 81,
    title: 'Film ve dizi kategorileri öne çıkanlar önce düzeninde, TV’de kumanda ve kenar düzeltmeleri',
    items: [
      'Film ve dizi kategorileri artık öne çıkanlar önce sıralanır: önce “Devam et”, “Yeni eklenenler” ve “En çok puan alanlar” satırları, sonra yeni çıkanlar, platformlar (Netflix, Disney+…), Türkçe içerik ve en çok izlenen türler (Aksiyon, Komedi, Dram…); yabancı dil ve yetişkin kategoriler sonda. Kendi verdiğiniz sıra her zaman öncelikli',
      'Genel ayarlar › “Film ve dizi kategori sırası” ile eski “Sağlayıcının sırası”na dönülebilir. “Yeni eklenenler” yalnız eklenme zamanı bilinen listelerde (Xtream) çıkar',
      'TV’de sayfaların sol üstündeki geri düğmesi ve TV Rehberi’ndeki “Program ara” / “EPG yenile” düğmeleri artık üstten kesilmiyor: sayfalara kenar payı eklendi, odak halkası tam görünür',
      'TV’de Ara sayfasında kumandayla arama kutusuna geçilemiyordu (yukarı tuşu geri okuna gidiyordu); artık sekme düğmelerinden yukarı basınca kutuya gelinir, Tamam’a basınca yazılır',
      'Dizi akışı: bir dizi komşu kartın kanalıyla gösterilebiliyordu (ör. Daha 17 TRT 1 yerine Kanal D); artık görselin kendi kanal adı öncelikli. Yedek kaynak kullanılırsa “Ayrıntı” düğmesi nedenini ve okunan ham kartları gösterir'
    ],
  },
  {
    id: 80,
    title: 'Dizi akışı',
    items: [
      'Bugün TV’de ekranının üstündeki “Dizi akışı” düğmesiyle haftalık dizi programı: hangi dizi, hangi kanalda, kaçta, kaçıncı bölüm (yeni bölüm / bu hafta yayınlanmıyor bilgisiyle). Veri 1001dizi.net’ten alınır; o alınamazsa sinemalar.com denenir',
      'Üstteki gün çipleriyle bugünden itibaren 7 gün gezilir; kanal çipleriyle tek kanala daralır. Satıra dokununca kanal listenizde varsa açılır',
      'Satırdaki zil dizi başlamadan 15 dk önce hatırlatıcı kurar (Planlananlar’da görünür). Liste 3 saat önbellekte tutulur; “Yenile” ile elle güncellenir, alınamazsa kayıtlı liste kalır'
    ],
  },
  {
    id: 79,
    title: 'Canlı yayın: donma ve bozuk görüntü düzeltmeleri',
    items: [
      'Canlı yayın açıldığı hâlde görüntü gelmiyor ya da kare donuyorsa uygulama bunu artık fark eder ve yayını “uyumlu modda” (yazılım çözücü + geniş TS ayrıştırma) yeniden açar; ikinci donmada yayının öbür biçimine (HLS ↔ TS) geçer',
      'Canlı yayında tampon eşikleri kısaltıldı: açılışta en çok 2,5 sn, takılmadan sonra en çok 3 sn beklenir. Yayın zaten gerçek zamanlı aktığı için uzun bekleme “açılır açılmaz donuyor” döngüsüne yol açıyordu',
      'Oynatıcıda “Görüntü bozuk?” düğmesi: karıncalı/bozuk görüntüde dokunun, kanal uyumlu modda yeniden açılır',
      'Oynatıcı ayarları → “Canlı yayın biçimi” (Otomatik / HLS önce / TS önce). Otomatikte bir kanal bir biçimde 20 sn düzgün oynarsa uygulama o biçimi kanal için hatırlar'
    ],
  },
  {
    id: 78,
    title: 'Spor: favori takım ve puan durumu',
    items: [
      'Maç ayrıntısında takımın altındaki “Takip et” ile favori takım seçilir. Takip edilen takımın adının yanında ★ görünür; Spor ekranındaki “★ Takımlarım” çipi yalnız onların maçlarını gösterir',
      'Takip edilen takımların başlamamış maçları (8 gün içinde) için hatırlatıcı kendiliğinden kurulur; sizin kaldırdığınız hatırlatıcı geri gelmez, takibi bırakınca kendiliğinden kurulanlar kalkar',
      'Spor ekranının üstündeki liste düğmesiyle “Puan durumu”: Süper Lig, Premier Lig, La Liga, Serie A, Bundesliga, Ligue 1 ve UEFA kupaları; takip ettiğiniz takımın satırı ★ ile işaretlenir'
    ],
  },
  {
    id: 77,
    title: 'Ses/altyazı dili tercihi ve abonelik bitiş uyarısı',
    items: [
      'Oynatıcı ayarları: “Tercih edilen ses dili” ve “Altyazı dili”. Film ya da yayın açılınca uygun ses ve altyazı kendiliğinden seçilir; “Altyazıyı yalnız tercih ettiğim ses yoksa aç” ile örneğin Türkçe ses yoksa Türkçe altyazı açılır (yalnız Android)',
      'Xtream aboneliğinin bitişine 7 gün kala ana ekranda kırmızı uyarı ve günde bir kez ileti; son 14 günde bitişten 3 gün önce sabah 10’da bildirim gelir (Planlananlar’da görünür)'
    ],
  },
  {
    id: 76,
    title: 'Bugün TV’de: spor, film, dizi saatleri',
    items: [
      'Ana ekranda “Kategoriler” kutusunun yerine “Bugün TV’de” kutusu geldi: TV rehberinden bugünün (ya da yarının) spor, film ve dizi programlarını saatleriyle listeler (kategorilere Canlı TV, Filmler ve Diziler içinden ulaşılır)',
      '“Kanallar” düğmesiyle yalnız seçtiğiniz kanalların programları gösterilir (seçim kayıtlıdır); “Bitenler” ile geçmiş programlar da görünür',
      'Programa dokununca hatırlatıcı, kayıt ve izleme seçenekleri açılır. Tür bilgisi rehberin kendi türünden (Dizi, Film, Spor) alınır; tür yoksa yalnız belirgin başlıklar (“12. Bölüm”, “Süper Lig”…) sayılır'
    ],
  },
  {
    id: 75,
    title: 'Maç öncesi kadro',
    items: [
      'Başlamamış maçın ayrıntısında kadro, ESPN yayımlar yayımlamaz görünür; açık sayfa başlamaya 90 dakika kala 45 saniyede bir kendini yeniler',
      'İlk 11 henüz belli değilse oyuncular “Oyuncular” satırında listelenir ve “İlk 11 henüz açıklanmadı” yazar; kadro yoksa ne zaman açıklanacağı belirtilir (genelde maçtan ~1 saat önce, her ligde yok)'
    ],
  },
  {
    id: 74,
    title: 'Maç ayrıntısı daha kompakt',
    items: [
      'Maç ayrıntısında istatistik bölümü kaldırıldı (topla oynama, şut, korner vb.)',
      'Başlık, olaylar ve kadro daha sıkı yerleşimle gösterilir; kadro telefonda da iki sütundur, “SUB” etiketi gizlendi'
    ],
  },
  {
    id: 73,
    title: 'Telefonda vitrinli satır ekranı: düzenle, satır sayısı, adlar',
    items: [
      'Telefonda vitrinli satır görünümünün üstünde kategori çubuğu ve “Düzenle” düğmesi var (kumandada düzenleme kutusu en altta kalır)',
      'Ayarlar > Genel ayarlar > “Satırdaki yapım sayısı”: her satırda en çok 12, 24, 36, 48, 72 veya 100 kutu; fazlası “Tümünü gör” kutusunda',
      'Telefonda satırlardaki film/dizi adları daha küçük yazıyla ve “Kutudaki film/dizi adı” ayarı kadar satırda (varsayılan 3) görünür; adın altından sonraki satırın ucu artık görünmez'
    ],
  },
  {
    id: 72,
    title: 'Dikey telefonda ayarlar düzeldi',
    items: [
      'Genel ayarlar’da “Film ve dizi ekranı” satırı telefon dikeyken ekrandan taşıyordu ve açıklama yazısı dar bir sütunda harf harf kırılıyordu; seçenek adları kısaldı, satırlar artık ekrana sığar'
    ],
  },
  {
    id: 71,
    title: 'Vitrin afişinin kenarı her ekranda yumuşak',
    items: [
      'Geniş görseli olmayan dizi ve filmlerde afişin sağ kenarındaki keskin çizgi, 16:9’dan geniş TV ekranlarında kalıyordu; afiş artık kendi oranında bir kutuda durur ve iki kenarı da ekran oranından bağımsız olarak arka plana karışır'
    ],
  },
  {
    id: 70,
    title: 'Geniş görseli olmayan filmlerde de tam arka plan',
    items: [
      'Vitrinde geniş görseli bulunmayan film ve dizilerde afiş artık sağda sert kenarlı durmaz: arkasında afişin bulanık yansıması ekranı doldurur, afişin kenarları buna karışır. Geniş görselli yapımlarda değişiklik yok'
    ],
  },
  {
    id: 69,
    title: 'Film ve dizi satırları “Devam et”le başlar',
    items: [
      'Vitrinli satır ekranında en üstteki “Tümü” satırı kaldırıldı; izlemeye başladığınız yapım varsa ilk satır “Devam et”, yoksa ilk kategori. Tüm liste Klasik görünümde ve aramada durmaya devam eder'
    ],
  },
  {
    id: 68,
    title: 'TV’de odak, ayarlar ve görüntü çözücü',
    items: [
      'TV’de odaktaki kutunun çerçevesi hafif modda da görünür; film ve dizi satırlarında hangi yapımda olduğunuz belli',
      'Film vitrininin arka planı artık önce yanlış bir afiş kırpığı göstermez: ayrıntı gelene kadar bekler, sonra tek seferde geçer',
      'Spor ekranında gün, lig ve yenile düğmeleri daha az yer kaplar',
      'TV’de ayarlar pencereleri tam sayfa açılır',
      'Oynatıcı ayarlarına “Görüntü çözücü” eklendi: bazı kanallar TV kutunuzda bozuk, yeşil/beyaz ya da donuk görünüyorsa “Yazılım öncelikli”yi deneyin (daha yavaştır, açık kanalı hemen yeniden açar)'
    ],
  },
  {
    id: 67,
    title: 'Vitrinli satırlar film ve dizi ekranı',
    items: [
      'TV’de film ve dizi artık vitrinli satırlar hâlinde: her kategori yatayda kayan tek bir satır, satırlar alt alta; odaktaki yapımın geniş afişi çevresi gölgeli olarak üstte, altında adı, puanı, süresi, türü ve konusu görünür',
      'Her satırda ilk 24 yapım vardır; sondaki “Tümünü gör” kutusu kategoriyi açar, Geri ile aynı kutuya dönülür. En alttaki “Kategorileri düzenle” kutusu sıralama, gizleme, klasör ve kilit işlerini açar',
      'Ayarlar > Genel ayarlar > Film ve dizi ekranı: Otomatik (TV: Vitrinli satırlar, telefon: Klasik), Vitrinli satırlar, Klasik + TV vitrini, Klasik. Eski “TV vitrini” anahtarı bu ayarın içine katıldı',
      'Telefonda da seçilebilir: satırlar parmakla yana kayar; vitrin yalnız yatay ekranda kumanda ya da klavyeyle gezerken görünür'
    ],
  },
  {
    id: 66,
    title: 'TV vitrini: gezerken filmin arka planı ve konusu',
    items: [
      'TV’de film ve dizi kategorisinde kumandayla gezerken odaktaki yapımın geniş arka planı, adı, puanı, süresi, türü, oyuncuları ve konusu üstte görünür; Tamam yine ayrıntı sayfasını açar',
      'Kutular TV’de büyüdü; vitrin Genel ayarlar > TV vitrini ile kapatılabilir. Telefonda değişiklik yok',
      'Film bilgisi bellekte tutulur: vitrinde görülen filmin ayrıntı sayfası anında açılır'
    ],
  },
  {
    id: 65,
    title: 'Film ve dizi ayrıntısında kompakt düğmeler',
    items: [
      'Dikey telefonda film/dizi ayrıntısındaki düğmeler artık alt alta dizilmez: ana düğme tam genişlikte tek satırda, ötekiler (Baştan başlat, Favori, İndir, TV’de oynat, Klasör) yan yana iki satıra sığar; ad ve etiketler afişin yanında kalır'
    ],
  },
  {
    id: 64,
    title: 'Spor: goller atan takımın tarafında',
    items: [
      'LiveScore maçlarında gol, atan takımın sütununda görünür (ev sahibi solda, deplasman sağda); takım gol sonrası skordan ve maç skorundan çıkarılır, belirlenemezse nedeni küçük yazıyla yazılır'
    ],
  },
  {
    id: 63,
    title: 'Spor: LiveScore maçlarında gol dakikaları',
    items: [
      'ESPN’de olmayan liglerin (alt ligler, kupalar) canlı ve biten maçlarında gol dakikası ve gol atan oyuncu artık maç ayrıntısında görünür; skor akışı da yazılır',
      'Gol bilgisi alınamazsa ayrıntıda nedeni küçük yazıyla görünür (sorun bildirirken ekran görüntüsü için)'
    ],
  },
  {
    id: 62,
    title: 'Spor: skoru olan maç iki kez görünmüyor, skor yoksa “Skor yok” yazar',
    items: [
      'Yayın takvimindeki maç adı kısaltılmış yazıldığında (örneğin “Kepez Bld.”) skor veren kaynaktaki aynı maçla eşleşmiyor, maç skorsuz ayrı bir satır olarak kalıyordu. Aynı saatte bir takım eşleşiyorsa artık aynı maç sayılır: skor ve yayın kanalı tek satırda görünür',
      'Yalnız takvimden bilinen ve başlayalı çok geçen maç, saatiyle “oynanmamış” gibi kalmaz; satırda ve ayrıntıda “Skor yok” yazar'
    ],
  },
  {
    id: 61,
    title: 'Düğme geri bildirimi, oynatıcı simge adları, liste konumu',
    items: [
      'Düğmenin üzerine gelince ya da kumandayla odaklanınca hem kenarlık hem dolgu rengi belirgin değişir; Ayarlar’daki tema yuvarlakları dahil',
      'Oynatıcıdaki kontrol simgelerinin üzerine gelince (ya da kumandayla odaklanınca) ne işe yaradığı küçük bir yazıyla üstünde görünür',
      'Kanaldan geri dönünce açık kategori kapanmıyor, liste en üste atmıyor: oynatıcı telefonu yatay kilitlediği için ekran düzeni iki kez değişip listeyi sıfırlıyordu. Liste yenilenince de yeri korunur',
      'Kanal açılmazsa hata iletisi sunucunun cevabını söyler: erişim reddi (abonelik / bağlantı sınırı), kanal bulunamadı ya da sunucu hatası (HTTP kodu ile)'
    ],
  },
  {
    id: 60,
    title: 'Telefondan TV’yi tam yönetme, daha belirgin odak, maç olayları',
    items: [
      'Telefon, TV’de oynayan şeyi (TV’nin kendi açtığı kanal ya da film dahil) görüp yönetir: oynat/duraklat, sarma, önceki/sonraki, sessiz, ses çubuğu, ses dili, altyazı, gece modu, uyku zamanlayıcısı, en-boy, yayın bilgisi, favori, son kanal ve yön tuşları',
      'Ayarlar > Telefondan oynat listesinde eşleşmiş TV’nin yanındaki “Kumanda” düğmesi, TV’de bir şey oynamasa da kumandayı açar; TV’de gezinmek için yön tuşları hazırdır',
      'TV kumandasında odaktaki düğme artık dolgu rengiyle tersine döner ve büyür; oynatıcı denetimleri ve her ekrandaki düğmeler nerede olduğunuzu belli eder',
      'Spor: filtre düğmeleri artık imleci kendiliğinden kendine çekmiyor',
      'Maç ayrıntısı: gol dakikaları ve skor akışı, kartlar, oyuncu değişikliği (giren/çıkan), devre arası ve maç sonu işaretleri (yalnız ayrıntı veren maçlarda)',
      'Sunset ve Neon temalarında soluk kalan yazılar ve etiket düğmelerinin renk karşıtlığı düzeltildi'
    ],
  },
  {
    id: 59,
    title: 'Spor: maç hatırlatıcısı',
    items: [
      'Başlamamış maçların satırındaki zile dokununca maçtan 15 dakika önce bildirim gelir; tekrar dokununca kalkar',
      'Maç ayrıntısında hatırlatma süresi seçilir (başlarken, 5, 15, 30 dakika ya da 1 saat önce); son seçilen süre sonraki maçlarda kullanılır',
      'Hatırlatıcılar Ayarlar > Planlananlar’da görünür; maçın kanalı listenizde varsa bildirime dokununca kanal açılır'
    ],
  },
  {
    id: 58,
    title: 'Spor: boşluk farkı olan kanal adları eşleşiyor',
    items: ['Yayın bilgisindeki “Tivibu Spor 1” gibi adlar, listenizde “TIVIBUSPOR 1 HD” diye bitişik yazılmış kanalla eşleşir; maç ekranında kanal listelenir ve dokununca açılır'],
  },
  {
    id: 57,
    title: 'Spor: bayraklar, takım logoları ve yedek yayın kaynakları',
    items: [
      'Milli takım maçlarında iki ülkenin bayrağı, kulüp maçlarında takım logosu görünür (maç satırında ve maç ekranının başlığında); logosu bulunamayan takımda baş harf yazar',
      'Yayın akışı bir siteden alınamazsa sırayla başka sitelere geçilir; maç takvimi ve kanal bilgisi yine gelir'
    ],
  },
  {
    id: 56,
    title: 'Spor: kısa adlı kanallar bulunuyor',
    items: ['Yayın bilgisindeki ATV, A2, TV8 gibi kısa adlı kanallar artık listenizdeki karşılığıyla eşleşir; maç ekranında “Bu kanallar listenizde bulunamadı” yerine kanal listelenir ve dokununca açılır'],
  },
  {
    id: 55,
    title: 'Spor: hata düzeltmesi',
    items: ['Aynı saatte birden fazla maç olduğunda listenin yalnızca ilk maçı gösterip “LEAGUES is not defined” hatası vermesi düzeltildi'],
  },
  {
    id: 54,
    title: 'Spor: örnekteki gibi maç kartları',
    items: [
      'Maçlar saat sırasıyla tek listede: saat, “Takım - Takım”, altında lig · tur/hafta; sağda yayın kanalının logosu, yayın bilgisi yoksa gri “Yayın yok”',
      'Yayın bilgisi yoksa maç ekranında kanal listesi ya da tahmin gösterilmez',
      'Günlük yayın akışı aynı zamanda maç takvimi olarak da kullanılır; Türkiye alt ligleri ve diğer ligler artık lig adıyla görünür',
      'Kaynak adları uygulamada gösterilmez',
    ],
  },
  {
    id: 53,
    title: 'Spor: maça dokununca maç bilgi ekranı ve kanal listesi',
    items: [
      'Maç satırına dokununca artık her zaman maç bilgi ekranı açılır; yayın kanalları bu ekrandaki “Yayın” bölümünde listelenir ve dokununca oynar (ⓘ düğmesi kalktı)',
      'Kanallar gruplanır: Rehberinizde ve Yayın kanalları',
      'Maçın ligi/turnuvası ve aşaması (Grup A, Çeyrek final, 12. hafta…) hem satırda hem bilgi ekranının başlığında yazar',
    ],
  },
  {
    id: 52,
    title: 'Spor: maç bazında güncel yayın kanalı',
    items: [
      'Maç satırlarında “Yayın: kanal adı” günlük TV yayın akışından gelir: TFF alt ligleri dahil Türkiye’deki gerçek kanal yazılır; dokununca listenizdeki karşılığı önerilir',
      'Yayın bilgisi bulunamayan maçlarda tahmin yürütülmez; “Yayın yok” yazar',
      'Veriler alınamazsa durum satırında kısa bir not görünür',
    ],
  },
  {
    id: 51,
    title: 'Spor: ikinci kaynakla daha eksiksiz maç takvimi',
    items: [
      'Maç takvimi artık iki kaynaktan birleştirilir: Türkiye alt ligleri ve kupa, uluslararası maçlar, büyük Avrupa ligleri ve diğer ülkelerin maçları tamamlanır; iki kaynakta da olan maç tek satır görünür',
      'Lig düğmelerinde yeni gruplar: Türkiye · diğer, Uluslararası, Avrupa ligleri ve Diğer ülkeler (Diğer ülkeler yalnız kendi düğmesinde görünür). Canlı maçlarda dakika ve skor gelir',
      'Kaynaklardan biri alınamazsa diğeriyle devam edilir. Bazı maçların ayrıntısında olay/istatistik/kadro yoktur (yalnız skor, durum ve yayın)',
    ],
  },
  {
    id: 50,
    title: 'Spor: maç ayrıntıları ve yayın bilgisi',
    items: [
      'Maç satırının sağındaki ⓘ düğmesi (biten maçta satıra dokunmak) maç ayrıntısını açar: skor ve dakika, goller/kartlar/oyuncu değişiklikleri, istatistik (topla oynama, şut…), kadro ve diziliş, stat, hakem, seyirci',
      'Yayın bölümü: TV rehberinizde bu maçı gösteren tüm kanallar program adıyla listelenir ve dokununca açılır; yabancı yayıncılar ülke adıyla yazılır',
      'Canlı maçta ayrıntı sayfası 45 saniyede bir kendiliğinden yenilenir (anlık değildir)',
    ],
  },
  {
    id: 49,
    title: 'Kumanda: daha rahat gezinme, belirgin imleç',
    items: [
      'Odaktaki öğe artık tüm temalarda beyaz + koyu kenarlı belirgin bir çerçeveyle gösterilir (yeşil temada da hangi düğmede/filmde olduğunuz net görünür)',
      'Kategori düzenlerken göster/gizle düğmesinden sağa basınca kilit düğmesine de gelinir',
      'Film ayrıntısında uzun konu kumandayla aşağı okunur, yukarı basınca en üste dönülür',
      'Bir kategoriden geri çıkınca imleç en üstteki Düzenle düğmesine değil, son girdiğiniz kategoride kalır; kategoriye girince imleç listenin ilk öğesinde başlar',
      'Spor: maç bilgisi alınamazsa nedeni ekranda yazar; bir adres reddedilirse daha yalın adrese düşülür; skor istekleri büyük liste/rehber indirmelerinin arkasında beklemez',
    ],
  },
  {
    id: 48,
    title: 'Spor: futbol maç takvimi ve skorlar',
    items: [
      'Ana ekranda yeni “Spor” kutusu: Süper Lig, Premier Lig, La Liga, Serie A, Bundesliga, Ligue 1, Şampiyonlar Ligi, Avrupa ve Konferans Ligi ile milli maçlar; dünden bir hafta sonrasına gün gün takvim, lig süzgeci',
      'Skorlar ve dakika dakikada bir yenilenir (anlık değil); sayfa açıkken canlı maç varsa kendiliğinden güncellenir',
      'Maçın hangi kanalda olduğu TV rehberinden bulunur: maça dokununca kanal doğrudan açılır. Rehberde bulunamazsa yayıncının adı (beIN SPORTS, S Sport, TRT / Tabii, A Spor / ATV; tahmini) yazılır ve dokununca listenizdeki o yayıncının kanalları gösterilir',
      'Çocuk modunda “Spor” kutusu gizlidir (çocuk profilinde gizlenmesi gereken kutuların gizleme kuralı da onarıldı)',
    ],
  },
  {
    id: 47,
    title: 'Hatırlatıcı bildirim uyarısı',
    items: [
      'Bildirimler (ya da hatırlatıcı kanalı) telefon ayarlarından kapatılmışsa Planlananlar’da artık Android sürümünden bağımsız uyarı çıkar; “İzni aç” doğrudan uygulamanın bildirim ayarlarını açar',
    ],
  },
  {
    id: 46,
    title: 'Canlı kayıt tanısı',
    items: [
      'Biçimi tanınmayan canlı yayında kayıt uyarısı ilk baytları, paket boyutu izini ve istek konumunu da gösterir',
    ],
  },
  {
    id: 45,
    title: 'Şifreli yayınların kaydı',
    items: [
      'AES-128 şifreli HLS yayınlar (ör. bazı film/dizi kanalları) artık kaydedilebiliyor: kayıt çözülmüş, normal bir .ts dosyası olur; oynatma etkilenmez',
      'Çözülemeyen şifreleme (SAMPLE-AES/DRM) kayıt başlamadan söylenir',
      'Biçimi tanınmayan yayında uyarı artık yayının dosya adı, sunucunun bildirdiği tür ve liste durumunu da gösterir (sorunu bulmak için); uzun uyarı daha uzun süre ekranda kalır',
    ],
  },
  {
    id: 44,
    title: 'Canlı yayın kaydı: biçim denetimi',
    items: [
      'Kaydedilemeyecek yayında (MKV, FLV, şifreli HLS, tanınmayan biçim) kayıt başlamadan nedeni söylenir; boş dosya oluşmaz',
      'fMP4 (HLS-CMAF) yayınlar artık .mp4 olarak kaydedilir; kayıtlar listesinde birlikte görünür',
      'Veri gelmeyen kayıt 40 saniye içinde kendiliğinden biter ve nedeni (yayın biçimi) bildirilir',
    ],
  },
  {
    id: 43,
    title: 'Kumanda düzeltmeleri',
    items: [
      'Film oynatıcıda ilerleme çubuğunun altındaki düğmelere artık inilebiliyor; çubukta aşağı/yukarı tuşu filmi sarmıyor (sarmak için sağ/sol)',
      'Film ayrıntı sayfası oynatıcının altında kumandayı çalmıyor: oklar doğrudan oynatıcı denetimlerinde geziyor',
      'Ayarlar’da Tema rengi ve sağa yaslı seçici satırları atlanmıyor; ekranın dışında kalan satırlara da aşağı/yukarı okla gidilip liste kayıyor',
    ],
  },
  {
    id: 42,
    title: 'Canlı yayın kaydı düzeltmesi',
    items: [
      'Doğrudan .ts adresli yayınlarda kayıt açılmıyordu (dosya boş kalıyordu); paket ortasından başlayan yayınlar artık kaydediliyor',
      'Hiç veri yazılamayan kayıt silinir ve nedeni söylenir; eski boş kayıtlar listede “boş” görünür',
    ],
  },
  {
    id: 41,
    title: 'Kutudaki film adı',
    items: ['Genel ayarlar › Kutudaki film/dizi adı: Gizli, 2, 3 (varsayılan) veya 5 satır; uzun adlar daha çok satırda görünür, gizlenince yalnız afiş kalır ve kutular kısalır'],
  },
  {
    id: 40,
    title: 'Büyük afiş',
    items: ['Yatay ekranda film ve dizi afişi görünen yüksekliğe tam sığar (2:3); sayfa kayarken yerinde durur'],
  },
  {
    id: 39,
    title: 'Bölüm küçük resmi ayarı',
    items: ['Genel ayarlar › Bölüm küçük resimlerini göster: kapatınca dizi bölümleri resimsiz, daha sıkışık listelenir'],
  },
  {
    id: 38,
    title: 'Dizi ekranı düzeltmeleri',
    items: [
      'Yatay ekranda uzun konu artık sol sütunda aşağı kayar ve sonuna kadar okunur; bölüm listesi ve afiş yerinde durur',
      'Bölüm satırları ve düğmeler küçültüldü; küçük resimli bölümler daha sıkışık, kısa yatay ekranda daha da küçük',
    ],
  },
  {
    id: 37,
    title: 'Yeni film ve dizi ekranı',
    items: [
      'Yatay ve geniş ekranda (TV, tablet) film ve dizi ayrıntısı: solda ayrıntılar, ortada bölümler, sağda büyük afiş; bölümlerde küçük resim (sağlayıcı verirse)',
      'Genel ayarlar › Hafif mod: animasyon, gölge ve bulanıklığı kapatır; 2 GB ve altı bellekli cihazda otomatik açılır',
      'Oynatıcı ayarları › Yayın önbelleği: kanalı çabuk açan “Hızlı” düzey eklendi',
      'Genel ayarlar › Devam çubuklarını göster: film kutuları ve bölümlerdeki izleme çubuğu gizlenebilir',
      'Film bitince aynı kategoriden bir sonraki film önerilir (Oynatıcı ayarlarından kapatılabilir)',
    ],
  },
  {
    id: 36,
    title: 'Çok renkli temalar',
    items: [
      'Genel ayarlar › Tema rengi: Renkli kartlar, Dolu renk, Neon cam ve Gün batımı temaları eklendi',
      'Bu temalarda Canlı TV, Filmler, Diziler ve Kategoriler kutuları ile alt sekmeler, üst çubuk ve ayar kutularındaki simgeler kendi renginde',
    ],
  },
  {
    id: 35,
    title: 'Yönetici formu renk düzeltmesi',
    items: ['Yönetici panelindeki Yeni kullanıcı formunda Süre ve Tür kutuları beyaz zemin üzerinde okunmuyordu: koyu temaya uyduruldu'],
  },
  {
    id: 34,
    title: 'Davet kodu ve sorun raporu',
    items: [
      'Kaynak ekle › Kod: size liste veren kişinin gönderdiği davet koduyla liste kendiliğinden eklenir; erişim bitince ya da kod kapatılınca liste de kalkar',
      'Genel ayarlar › Cihaz kimliği ve Sorun raporu: yöneticinize göndereceğiniz bilgileri önizleyip paylaşın (şifre, kullanıcı adı ve liste adresi gönderilmez)',
      'Canlı TV’nin bölmeli ekranından tam ekrana geçince sol üstteki geri oku oynatıcıyı yeniden açıyordu: düzeltildi',
    ],
  },
  {
    id: 33,
    title: 'Hızlı indirme, oynatıcıda İndir',
    items: [
      'Hızlı indirme (İndir sayfasından açılır, varsayılan kapalı): dosyayı birkaç bağlantıyla aynı anda indirir; sağlayıcı tek bağlantıyı yavaşlatıyorsa belirgin hızlanır, fazla bağlantıyı kabul etmezse kendiliğinden tek bağlantıya döner',
      'Oynatıcıda İndir düğmesi: film ya da bölümü izlerken indirmeye ekleyin',
      'Ayarlar › Oynatıcı ayarları: yayın bağlantısı, bölüm geçişi, altyazı ve kumanda ayarları Genel ayarlar’dan buraya taşındı; alt düğmelerden hangilerinin adı yazsın buradan seçilir',
      'Oynatıcının alt düğmeleri ortalı, tek satırda ve varsayılan yalnız simge (ad göstermek istediklerinizi seçersiniz)',
      'Oynatıcının sol üstündeki geri oku artık oynatıcıyı kapatır (telefonun geri hareketi yayını küçük oynatıcıya alır)',
    ],
  },
  {
    id: 32,
    title: 'Yeni sürüm bildirimi',
    items: [
      'Uygulama açılınca yeni sürüm varsa ekranın üstünde bildirim şeridi çıkar; “Güncelle”ye dokununca güncelleme açılır, × o açılış için gizler',
      'Büyük “Yeni sürüm hazır” penceresi artık kendiliğinden açılmaz; yeni sürüm bilgisi bir sonraki açılışta ağ beklemeden hemen gösterilir',
    ],
  },
  {
    id: 31,
    title: 'Çevrimdışı izleme: film ve bölüm indirme',
    items: [
      'Film sayfasında “İndir”, dizide her bölümün yanındaki simge ve “Sezonu indir” ile internetsiz izlemek için indirin; hepsi Ayarlar › İndirilenler’de',
      'İndirme arka planda ve bildirimle sürer: sırayla iner, duraklatılabilir, bağlantı kopsa da kaldığı yerden devam eder',
      'Aynı filmin 4K / FHD / SD gibi sürümleri listede varsa indirirken sürümü seçersiniz; “Yalnız Wi-Fi’de indir” seçeneği vardır',
      'Dosya olduğu gibi iner: ses dilini ve altyazıyı izlerken seçersiniz. Canlı ve parçalı (m3u8) yayınlar indirilemez',
    ],
  },
  {
    id: 30,
    title: 'Çocuk profili, tüm kaynaklarda arama, otomatik eşitleme',
    items: [
      'Çocuk profili: Ayarlar › Çocuk profili’nde izinli kategorileri seçin, ayrı bir şifre belirleyin; çocuk modunda yalnız bu kategoriler görünür, ayarlar ve kaynaklar gizlenir, çıkış şifreyle olur',
      'Ara sayfasında “Tüm kaynaklar”: kayıtlı tüm kaynakların listelerinde birlikte arar; sonuçta kaynak adı yazar, dokununca o kaynağa geçip açar',
      'TV ile eşitleme kendiliğinden: uygulama açılınca ve favori değişince, eşleşmiş TV aynı ağdaysa sessizce eşitler (Yedekle / geri yükle’den kapatılabilir)',
      'Favori silmeleri artık diğer cihaza da yayılır; izleme ilerlemesinde en yeni kayıt geçerli olur, bitirilen film her iki cihazda “devam et”ten kalkar',
    ],
  },
  {
    id: 29,
    title: 'TV düzeltmeleri',
    items: [
      'TV’de resim içinde resim ve küçük oynatıcı yok; Geri yayını kapatır',
      'TV’de arama kutusundan geçerken ekran klavyesi kendiliğinden açılmaz; Tamam’a basınca açılır',
      'Oynatıcıda yön tuşları yayını durdurmadan yalnız denetimleri açar; yukarı/aşağı artık kanal değiştirmez (kanal +/- tuşları değiştirir)',
      'Gece modu gibi pencerelerde kumandayla gezinme düzeldi',
      'Telefondan oynat: kodu yalnız TV üretir; telefonda TV’yi seçip TV’deki kodu girersiniz',
      'Film ilk açılışta yavaş ama veri geliyorsa artık 25 sn’de pes etmez (en çok 90 sn bekler); dosya açılıp görüntü başlamazsa nedenini söyler',
    ],
  },
  {
    id: 28,
    title: 'Kumanda renk tuşları, TV ana ekranı, sesli arama',
    items: [
      'Kırmızı/yeşil/sarı/mavi tuşlara oynatıcıda ve listelerde istediğiniz işi atayın (Genel ayarlar)',
      'Android TV ana ekranında “Devam et” satırı: yarım kalan film ve bölüm doğrudan açılır',
      'Sesli arama: arama kutusundaki mikrofon düğmesi (Android)',
    ],
  },
  {
    id: 27,
    title: 'Altyazı görünümü, gece modu, sonraki bölüm',
    items: [
      'Altyazı görünümü: boyut, renk, arka plan, konum (Altyazı penceresinden ya da Genel ayarlardan)',
      'Gece modu: sessiz konuşmayı yükseltir, patlamayı bastırır (oynatıcıda)',
      'Bölüm bitmeden “Sonraki bölüm” geri sayımı ve “Intro atla”; Genel ayarlardan kapatılır',
      'En-boy seçimi hatırlanır; iki parmakla açıp kısarak değişir',
    ],
  },
  {
    id: 26,
    title: 'Bağlantı ayarları, yayın bilgisi ve kanal temizliği',
    items: [
      'Genel ayarlar: yayın koparsa yeniden bağlanma (normal/sürekli/kapalı), takılma süresi, yedek kanal denemesi',
      'Oynatıcıda “Yayın bilgisi”: tampon, çözünürlük, bit hızı, codec, bağlantı hızı',
      'Yayın kalitesi: önceki test sonucu satırda görünür; çalışmayanları gizle, Gizlenenler’den geri getir',
      'Klasördeki kanalların sırası düzenlenebilir',
    ],
  },
  {
    id: 25,
    title: 'Geriye dönük izleme, hatırlatıcı ve zamanlı kayıt',
    items: [
      'Arşivli Xtream kanalında program ayrıntısından “Arşivden izle”; “Canlıya dön” kanala geçirir',
      '“Hatırlat”: program başlamadan 5 dk önce bildirim; dokununca kanal açılır',
      '“Kaydet”: uygulama kapalıyken de başlar, Kayıtlar’a düşer (Xtream, doğrudan TS)',
      'Ayarlar › Planlananlar ve rehberde “Program ara”',
    ],
  },
  {
    id: 24,
    title: 'Ana ekran kısayolları yatayda düzgün',
    items: [
      'Alt kısayol kutularında sayılar simgenin köşesinde rozet oldu; yatay ekranda yazı ve sayı taşmıyor',
    ],
  },
  {
    id: 23,
    title: 'Yayın kalitesi testi: kategori, arama, toplu test',
    items: [
      'Kategori seçip kanal arayabilir, kanala dokunarak ya da “Kategoriyi test et” ile tüm kanalları sınayabilirsiniz; sonuç her satırda görünür',
      'Test artık sunucuya doğrudan (WebView dışından) ulaşıyor; çalışan kanallar yanlışlıkla “başarısız” görünmez',
      'Yayın kalitesi kutucuğuna simge eklendi',
    ],
  },
  {
    id: 22,
    title: 'TV rehberi kumandayla ve tek kaydırmayla',
    items: [
      'TV Rehberi kutucuğuna simge eklendi',
      'Kumanda okları programdan programa ve kanaldan kanala gezer; Geri önce kategorilere, sonra ana ekrana döner',
      'Kategori seçince çizelge ekranı doldurur; tek kaydırma alanı var, sayfa kaymaz',
    ],
  },
  {
    id: 21,
    title: 'Zaman çizelgeli rehber ve kalıcı mini oynatıcı',
    items: [
      'TV rehberi zaman çizelgesi oldu: kanallar solda, programlar süresine göre bloklar, şimdi çizgisi; programa dokununca ayrıntı ve “Kanalı izle”',
      'Geri ile küçülen yayın, sekmeler ve listeler arasında gezerken açık kalır',
      'Ana ekrana çıkınca ya da ana ekranda Geri’ye basınca yayın küçük pencerede (PiP) sürer; pencereyi kapatınca yayın durur',
    ],
  },

  {
    id: 20,
    title: 'Hata taraması',
    items: [
      'Bozuk M3U satırı, eksik sağlayıcı yanıtı veya bozuk yedek dosyası artık uygulamayı çökertmiyor',
      'Bölmeli canlı TV ekranında kategori seçmeden arama yapınca oluşan çökme giderildi',
      'Uyku zamanlayıcısı, uygulama kilidi ve “TV’de oynat” artık yayını gerçekten durdurur (mini oynatıcıda çalmaya devam etmez)',
    ],
  },

  {
    id: 19,
    title: 'Kategorili ve logolu TV rehberi',
    items: [
      'TV rehberi önce kanal kategorilerini gösterir; kategori seçilince o kategorinin kanalları açılır',
      'Kanal logoları, şu anki ve sonraki programlar ile yayın ilerleme çizgisi gösterilir',
      'Kanala dokunulduğunda mevcut ayrıntılı günlük yayın akışı açılır',
      'Ana ekrandaki EPG kısayolu TV Rehberi olarak güncellendi',
    ],
  },

  {
    id: 18,
    title: 'TV rehberi ve yayın kalitesi ekranları',
    items: [
      'TV rehberinde kanallar tek ekranda aranabilir; her kanalın şu anki ve sonraki programı gösterilir',
      'Kanal seçildiğinde program ayrıntıları ve gün bazlı yayın akışı açılır',
      'Yayın kalitesi ekranında seçilen kanalın bağlantı süresi, HTTP yanıtı ve medya biçimi kontrol edilir',
      'Tanılama sonucu sunucu erişimini gösterir; görüntü ve codec uyumluluğu ayrıca oynatma sırasında doğrulanır',
    ],
  },


  {
    id: 17,
    title: 'Uygulama içi güncelleme denetimi',
    items: [
      'Sürüm bilgisi her kontrolde önbellekten bağımsız istenir; eski sürüm bilgisinin gösterilmesi riski azaltılır',
    ],
  },

  {
    id: 16,
    title: 'Küçük oynatıcı görüntüsü düzeltildi',
    items: [
      'Küçük oynatıcı açıkken arka plandaki film kartlarının videoyu örtmesi giderildi',
      'Video alanı uygulama arayüzünden ayrılır; büyütme ve kapatma düğmeleri çalışmaya devam eder',
    ],
  },

  {
    id: 15,
    title: 'Harici oynatıcı desteği',
    items: [
      'Android cihazlarda oynatma ekranından kurulu harici oynatıcılar seçilebilir',
      'VLC gibi uyumlu uygulamalara Android uygulama seçicisi üzerinden geçiş yapılır',
      'Özel HTTP başlığı gerektiren yayınlar için aktarımın desteklenmediği bildirilir',
    ],
  },

  {
    id: 14,
    title: 'Gelişmiş TV rehberi',
    items: [
      'Kanal programları günlere ayrıldı; Bugün ve diğer yayın günleri arasında geçiş yapılabilir',
      'Şu anda yayınlanan program belirginleştirilir; program açıklamaları rehberde gösterilir',
      'TV kumandası ve dokunmatik ekranla kullanılabilen gün seçimi eklendi',
    ],
  },
  {
    id: 13,
    title: 'Medya uyumluluğu ve yayın tanılama altyapısı',
    items: [
      'Yayın sağlık kontrolü için bağlantı süresi, HTTP yanıtı ve medya biçimini ölçen tanılama altyapısı eklendi; gerçek görüntü ve codec desteği oynatma sırasında ayrıca doğrulanır',
      'HLS, DASH, MP4, MKV, TS, MOV, AVI, WMV, FLV ve RTSP adreslerini tanımaya yönelik format algılama eklendi',
    ],
  },
  {
    id: 12,
    title: 'Çoklu ekran ve mini oynatıcı iyileştirmeleri',
    items: [
      'Canlı yayın ekranından geri çıkıldığında yayın kapanmadan uygulama içinde küçük oynatıcıya küçültülür; dokunarak yeniden büyütülebilir veya kapatılabilir',
      'Çoklu ekrandaki kanal kontrol düğmeleri 2 saniye işlem yapılmadığında gizlenir; ekrana dokununca yeniden görünür',
      'Çoklu ekran açılışında kontrol düğmelerinden kaynaklanan JavaScript hatası giderildi',
    ],
  },

  {
    id: 11,
    title: 'Çoklu ekran',
    items: [
      'Ses geliyor ama görüntü gelmiyorsa (örn. HEVC yayınlar) kutu kendiliğinden yeniden bağlanır; sürerse nedeni kutuda yazar (görüntü biçimi, kod çözücü)',
      'Küçük kutularda uyarlanır yayınlarda kutuya uygun çözünürlük seçilir; ilk kod çözücü açılamazsa yedeği denenir',
    ],
  },
  {
    id: 10,
    title: 'TV ile eşitleme',
    items: [
      'Telefondan Ayarlar › Genel › Yedekle / geri yükle › “TV ile eşitle”: kaynak, favori, son izlenen, izleme ilerlemesi ve kategori düzeni iki cihazda birbirini tamamlar',
      'İki cihazda var olan hiçbir şey değişmez ya da silinmez; her cihaz yalnız eksik olanı alır',
      'Ayarlar eşitlenmez; TV’de uygulama açık ve aynı Wi‑Fi’de olmalı',
    ],
  },
  {
    id: 9,
    title: 'Ses senkronu',
    items: [
      'Ses görüntüden önce ya da sonra geliyorsa: oynatıcıda “Ses senkronu” ile sesi 50 ms adımlarla geciktirin veya öne alın',
      'Ayar kalıcıdır ve tüm yayınlarda geçerlidir; “Sıfırla” ile kaldırılır',
      'Gecikme ayarlıyken Dolby/DTS sesler çözülerek işlenir; ayar ilk yapıldığında yayın yeniden açılır',
    ],
  },
  {
    id: 8,
    title: 'Kayıtlardan izleme düzeltildi',
    items: ['Ana ekran › Kayıtlar’dan bir kayda dokununca oynatıcı artık açık kalıyor (daha önce hemen kapanıyordu)', 'Alt pencereler kapanırken yeni açılan sayfa ya da oynatıcı da kapanma sorunu giderildi'],
  },
  {
    id: 7,
    title: 'Telefondan TV’ye oynatma',
    items: [
      'Telefondaki uygulamadan film veya kanalı aynı Wi‑Fi’deki TV’ye gönderin: film sayfasında ya da oynatıcıda “TV’de oynat”',
      'Telefon uzaktan kumanda olur: oynat/duraklat, 10 sn ileri-geri, konum çubuğu, ses, durdur; canlıda kanal değiştirme',
      'TV’de Ayarlar › Telefondan oynat: bir kereye mahsus eşleştirme kodu gösterir; film adı ve ilerleme TV ekranında görünür',
    ],
  },
  {
    id: 6,
    title: 'Yeni ad ve ikon, yedekleme',
    items: ['Uygulamanın adı “Iptv Player Pro” oldu, yeni ikon', 'Ayarlar › Genel ayarlar › Yedekle / geri yükle: kaynaklar, favoriler, kategori düzeni ve ayarlar tek dosyaya kaydedilir, yeni cihazda geri yüklenir', 'Yenilikler: güncellemeden sonra neler eklendiği burada gösterilir'],
  },
  {
    id: 5,
    title: 'Yayını cihaza kaydetme',
    items: ['Oynatıcıda “Kaydet”: izlenen canlı yayın cihaza kaydedilir (süre seçilebilir)', 'Ana ekran › Kayıtlar: kaydı istediğiniz yere sararak izleyin, silin', '“Durdur ve baştan izle” ve “Canlıya dön”'],
  },
  {
    id: 4,
    title: 'Yedek adres ve çalışmayan kanal işareti',
    items: ['Kanal açılmazsa listedeki aynı adlı kanal otomatik denenir', 'Açılamayan kanallar listede “Çalışmıyor olabilir” diye işaretlenir'],
  },
  {
    id: 3,
    title: 'Rakamla kanal, son kanal, uyku zamanlayıcısı',
    items: ['Kumanda rakamlarıyla kanal numarası girin; “0” son izlenen kanala döner', 'Oynatıcıda uyku zamanlayıcısı (15 dk – 2 saat)', 'Başlıkta kanal numarası görünür'],
  },
  {
    id: 2,
    title: 'Sıralama',
    items: ['Kanal, film ve dizi listelerinde yeni eklenen, A–Z, Z–A ve puana göre sıralama (Favoriler dahil)'],
  },
  {
    id: 1,
    title: 'Uygulama şifresi',
    items: ['4–6 rakamlık uygulama şifresi; kategorileri çocuk kilidiyle şifreleyebilirsiniz (Genel ayarlar › Uygulama şifresi)'],
  },
];


export const LATEST_ID = CHANGELOG[0].id;

// Görülmemiş kayıtlar. seen: son gösterilen id (yoksa null). Kurulu kullanıcı (kaynağı var) ilk kez güncelliyorsa hepsi sayılır; temiz kurulumda hiçbiri.
export function unseenEntries(seen, hasData, list = CHANGELOG) {
  const s = seen == null ? (hasData ? 0 : list[0] ? list[0].id : 0) : seen;
  return list.filter((e) => e.id > s);
}

// Güncelleme penceresindeki kısa not: en yeni kaydın maddeleri, satır satır.
export function latestNotes(list = CHANGELOG) {
  const e = list[0];
  return e ? e.items.map((x) => '• ' + x).join('\n').slice(0, 480) : '';
}
