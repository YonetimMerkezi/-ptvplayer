// Mağaza ve tanıtım görselleri için demo IPTV sunucusu (Xtream API + XMLTV).
// Bütün kanal, film, dizi, kişi ve program adları uydurmadır; afiş ve logolar burada çizilir (gerçek marka, yapım ya da görsel yok).
import http from 'node:http';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createReadStream, existsSync, statSync, readFileSync } from 'node:fs';

const MEDIA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'mock', 'media');

// ---- Kanallar
const LIVE_GROUPS = ['Ulusal', 'Haber', 'Spor', 'Sinema', 'Belgesel', 'Çocuk', 'Müzik'];
const CH = [
  ['Pusula TV', 'Ulusal'], ['Kanal Mavi', 'Ulusal'], ['Anadolu Yıldız', 'Ulusal'], ['Ufuk TV', 'Ulusal'], ['Güneş Kanalı', 'Ulusal'], ['Liman TV', 'Ulusal'],
  ['Gündem 24', 'Haber'], ['Haber Merkezi', 'Haber'], ['Ekonomi Hattı', 'Haber'], ['Dünya Haber', 'Haber'], ['Son Dakika TV', 'Haber'],
  ['Gol Spor 1', 'Spor'], ['Gol Spor 2', 'Spor'], ['Arena Spor', 'Spor'], ['Basket TV', 'Spor'], ['Motor Spor', 'Spor'],
  ['Sinema Plus', 'Sinema'], ['Film Kulübü', 'Sinema'], ['Gece Sineması', 'Sinema'], ['Aksiyon Max', 'Sinema'], ['Komedi Kanalı', 'Sinema'],
  ['Belgesel Dünya', 'Belgesel'], ['Doğa Rotası', 'Belgesel'], ['Tarih Kanalı', 'Belgesel'], ['Lezzet TV', 'Belgesel'], ['Rota Seyahat', 'Belgesel'],
  ['Masal Çocuk', 'Çocuk'], ['Minik Kaşif', 'Çocuk'], ['Çizgi Dünya', 'Çocuk'], ['Oyun Parkı', 'Çocuk'],
  ['Ritim Müzik', 'Müzik'], ['Nostalji FM TV', 'Müzik'], ['Pop Hattı', 'Müzik'], ['Türkü Evi', 'Müzik'],
];
export const CHANNELS = CH.map(([name, group], i) => ({ id: i + 1, name: name + (i % 3 === 0 ? ' HD' : ''), short: name, group, tvg: `demo${i + 1}.tv` }));

const PROGS = {
  Ulusal: [['Sabah Keyfi', ''], ['Rüzgarın Kızı', 'Dizi'], ['Ana Haber', 'Haber'], ['Yarışma Gecesi', ''], ['Liman Sokağı', 'Dizi'], ['Hafta Sonu Sineması', 'Film']],
  Haber: [['Gün Başlıyor', 'Haber'], ['Ekonomi Masası', 'Haber'], ['Gündem Özel', 'Haber'], ['Dünya Bülteni', 'Haber'], ['Akşam Haberleri', 'Haber'], ['Tartışma Saati', 'Haber']],
  Spor: [['Maç Önü', 'Spor'], ['Canlı: Lig Maçı', 'Spor'], ['Spor Gündemi', 'Spor'], ['Basketbol Saati', 'Spor'], ['Golleri İzle', 'Spor'], ['Spor Kulübü', 'Spor']],
  Sinema: [['Sisli Vadi', 'Film'], ['Çelik Kanat Operasyonu', 'Film'], ['Kar Taneleri Arasında', 'Film'], ['Yörünge 9', 'Film'], ['Tatil Kaçkınları', 'Film'], ['Gece Treni', 'Film']],
  Belgesel: [['Derin Mavi', ''], ['Göç Yolu', ''], ['Dağların Sesi', ''], ['Antik Şehirler', ''], ['Sokak Lezzetleri', ''], ['Kutup Günlüğü', '']],
  Çocuk: [['Minik Kaşifler', ''], ['Bulut Ejderhası', ''], ['Orman Bekçileri', ''], ['Renkli Bahçe', ''], ['Uzay Kedileri', ''], ['Masal Saati', '']],
  Müzik: [['Sabah Şarkıları', ''], ['Listenin Zirvesi', ''], ['Akustik Akşam', ''], ['Nostalji Saati', ''], ['Canlı Sahne', ''], ['Gece Ritmi', '']],
};

// ---- Filmler
const MOVIE_GROUPS = ['Aksiyon', 'Dram', 'Komedi', 'Bilim Kurgu', 'Gerilim', 'Animasyon', 'Romantik', 'Belgesel'];
const M = [
  ['Çelik Kanat Operasyonu', 'Aksiyon', 2025, 7.4, 'Emekli bir pilot, kaçırılan araştırma uçağını bulmak için eski ekibini son bir görev için yeniden bir araya getirir.'],
  ['Gece Treni', 'Gerilim', 2024, 7.1, 'Sınır hattında ilerleyen bir gece treninde kaybolan yolcunun izini süren kondüktör, vagonların sakladığı sırla yüzleşir.'],
  ['Mavi Defter', 'Dram', 2023, 8.1, 'Küçük bir sahil kasabasında geçen hikâyede, yıllar sonra memleketine dönen bir kadın, eski defterlerinden yola çıkarak geçmişinin izini sürer.'],
  ['Yörünge 9', 'Bilim Kurgu', 2026, 7.8, 'Dünya ile bağlantısı kopan bir istasyonda dokuz kişilik mürettebat, zamana karşı yarışırken birbirine güvenmeyi öğrenmek zorundadır.'],
  ['Tatil Kaçkınları', 'Komedi', 2025, 6.9, 'Aynı villayı yanlışlıkla kiralayan iki kalabalık aile, bir haftalık tatili ortaklaşa geçirmek zorunda kalınca kahkaha dolu bir kaos başlar.'],
  ['Kar Taneleri Arasında', 'Romantik', 2024, 7.3, 'Kar fırtınası yüzünden dağ otelinde mahsur kalan iki yabancı, birkaç gün içinde hayatlarını değiştirecek bir yakınlık kurar.'],
  ['Bulut Ejderhası', 'Animasyon', 2025, 7.9, 'Gökyüzünde yaşayan küçük bir ejderha, kaybolan bulut köyünü kurtarmak için cesur bir çocukla beklenmedik bir dostluk kurar.'],
  ['Derin Mavi', 'Belgesel', 2023, 8.4, 'Okyanusların keşfedilmemiş derinliklerine yapılan bir yolculuk; ışığın ulaşmadığı yerlerde yaşamın şaşırtıcı biçimleri.'],
  ['Kırmızı Hat', 'Aksiyon', 2024, 6.8, 'Şehrin metro hattını ele geçiren bir çeteye karşı tek başına kalan bir güvenlik görevlisinin nefes kesen mücadelesi.'],
  ['Sisli Vadi', 'Gerilim', 2025, 7.2, 'Sisin hiç kalkmadığı bir vadide kaybolan araştırmacıları aramaya giden ekip, köylülerin anlatmaktan çekindiği efsaneyle karşılaşır.'],
  ['Eski Liman', 'Dram', 2022, 7.6, 'Kapanmak üzere olan bir balıkçı limanında üç kuşağın hikâyesi; değişen şehre karşı direnen bir ailenin sıcak portresi.'],
  ['Zaman Kırığı', 'Bilim Kurgu', 2024, 7.0, 'Bir laboratuvar kazasından sonra aynı günü tekrar tekrar yaşayan genç bir fizikçi, döngüyü kırmanın yolunu arar.'],
  ['Komşu Kavgası', 'Komedi', 2023, 6.5, 'Bahçe sınırı yüzünden yıllardır kavgalı olan iki komşu, torunları birbirine aşık olunca zorunlu bir ateşkes ilan eder.'],
  ['İstanbul’da Bir Gece', 'Romantik', 2025, 7.1, 'Uçağını kaçıran bir mimar ile gece vardiyasındaki bir taksi şoförü, sabaha kadar şehrin gizli köşelerini dolaşır.'],
  ['Orman Bekçileri', 'Animasyon', 2024, 7.5, 'Yaşlı çınar ağacını korumaya and içen hayvan dostlar, ormanı tehdit eden yangına karşı birlikte hareket eder.'],
  ['Göç Yolu', 'Belgesel', 2024, 8.0, 'Binlerce kilometre yol alan göçmen kuşların yıllık yolculuğu; kıtaları birbirine bağlayan görünmez rotalar.'],
  ['Sınır Ötesi', 'Aksiyon', 2026, 7.0, 'Gizli bir belgeyi teslim etmekle görevlendirilen iki ajan, karlı dağlarda takipçilerinden kaçarken birbirine güvenmeyi öğrenir.'],
  ['Unutulan Mektup', 'Dram', 2025, 7.7, 'Eski bir evin duvarından çıkan mektup, birbirini hiç tanımayan iki insanın hayatlarını aynı soruda buluşturur.'],
  ['Kayıp Saat', 'Gerilim', 2023, 6.9, 'Hafızasındaki bir saatlik boşluğu doldurmaya çalışan bir avukat, kendi müvekkilinin davasında tanık olduğunu fark eder.'],
  ['Yapay Rüya', 'Bilim Kurgu', 2025, 7.3, 'İnsanların rüyalarını kaydedebilen bir cihazın mucidi, kendi rüyalarında yabancı bir sesin varlığını keşfeder.'],
  ['Düğün Telaşı', 'Komedi', 2024, 6.7, 'Düğüne bir hafta kala ailesinin bütün planlarını alt üst eden bir gelin adayı, herkesi memnun etmenin imkânsız olduğunu öğrenir.'],
  ['Minik Kaşifler', 'Animasyon', 2023, 7.2, 'Bahçenin bir ucundan öbür ucuna yolculuğa çıkan böcek arkadaşlar, büyük dünyada küçük olmanın güzelliğini keşfeder.'],
  ['Bahar Kapıda', 'Romantik', 2022, 6.8, 'Çiçekçi dükkânını kurtarmaya çalışan genç bir kadın, karşı dükkândaki inatçı kafe sahibiyle hem rakip hem dost olur.'],
  ['Dağların Sesi', 'Belgesel', 2025, 8.2, 'Yüksek yaylalarda yaşayan çobanların dört mevsimi; değişen iklimde sürdürülen yüzyıllık bir yaşam biçimi.'],
  ['Fırtına Gecesi', 'Aksiyon', 2025, 6.9, 'Bir liman kentinde fırtınalı bir gecede yaşanan soygun, şehrin en dürüst polisini zor bir seçimle baş başa bırakır.'],
  ['Son Kale', 'Aksiyon', 2023, 7.1, 'Dağ başındaki eski bir kaleyi koruyan küçük bir ekip, ellerindeki haritanın peşindeki paralı askerlere karşı direnir.'],
  ['Ayna Oyunu', 'Gerilim', 2024, 7.0, 'Kendini sürekli izlenen biri gibi hisseden bir fotoğrafçı, çektiği her karede aynı yabancının yüzünü fark eder.'],
  ['Kuzey Rüzgârı', 'Dram', 2024, 7.4, 'Kuzeydeki bir köye öğretmen olarak atanan genç bir adam, okulunu ayakta tutmak için bütün köyü seferber eder.'],
  ['Ses Ver', 'Dram', 2026, 7.9, 'Sesini kaybeden bir opera sanatçısı, bir çocuk korosunu yarışmaya hazırlarken yeniden şarkı söylemeyi öğrenir.'],
  ['Kayıp Bavul', 'Komedi', 2026, 6.8, 'Havaalanında bavulları karışan iki yabancı, birbirlerinin hayatına istemeden dalınca işler tamamen sarpa sarar.'],
  ['Büyükannemin Tarifi', 'Komedi', 2024, 7.2, 'Aile lokantasını kurtarmak için büyükannenin gizli tarifini arayan üç kardeş, mutfakta beklenmedik sırlar bulur.'],
  ['Işık Yılı', 'Bilim Kurgu', 2023, 7.5, 'Uzak bir gezegenden gelen sinyali çözen genç bir astronom, mesajın aslında geleceğe ait olduğunu anlar.'],
  ['Sonsuz Koridor', 'Bilim Kurgu', 2026, 6.9, 'Her kapının başka bir zamana açıldığı bir binada uyanan beş yabancı, çıkışı bulmak için birlikte çalışmak zorundadır.'],
  ['Gece Yarısı Postası', 'Gerilim', 2022, 7.3, 'Her gece yarısı kapısına bırakılan imzasız mektuplar, sessiz bir mahallede yıllardır unutulmuş bir olayı yeniden açar.'],
  ['Deniz Feneri Kedisi', 'Animasyon', 2026, 7.6, 'Deniz fenerinde yaşayan meraklı bir kedi, yolunu kaybeden yavru bir martıyı ailesine kavuşturmak için yola çıkar.'],
  ['Robot ve Ben', 'Animasyon', 2024, 7.4, 'Hurdalıkta bulduğu eski bir robotu tamir eden küçük bir kız, onunla birlikte şehrin en büyük icat yarışmasına katılır.'],
  ['Sonbahar Valsi', 'Romantik', 2023, 7.0, 'Dans okulunu kapatmak üzere olan bir eğitmen ile emekli bir müzisyen, son gösteri için birlikte sahneye çıkar.'],
  ['Mektup Arkadaşım', 'Romantik', 2026, 7.5, 'Yıllarca mektuplaşan ama hiç karşılaşmayan iki insan, aynı şehirde yaşadıklarını öğrendiklerinde cesaretlerini toplar.'],
  ['Buzulların Sırrı', 'Belgesel', 2026, 8.1, 'Eriyen buzulların altından çıkan izler, gezegenimizin binlerce yıllık iklim tarihini anlatıyor.'],
  ['Şehrin Ritmi', 'Belgesel', 2023, 7.6, 'Bir metropolün yirmi dört saati; sokak müzisyenlerinden gece vardiyasındaki işçilere şehrin görünmeyen kahramanları.'],
];
// Telifi dolmuş gerçek afişler (isteğe bağlı): play/ekran/afisler/afisler.json → [{ name, year, group, rating, plot, file }] (file: aynı klasördeki görsel).
// Varsa bu filmler kataloğun başına eklenir ve afişleri (arka plan olarak da) gerçek görsel olur; yoksa yalnız çizilmiş afişler kullanılır.
const PD_DIR = join(dirname(fileURLToPath(import.meta.url)), 'afisler');
const PD = existsSync(join(PD_DIR, 'afisler.json')) ? JSON.parse(readFileSync(join(PD_DIR, 'afisler.json'), 'utf8')) : [];
export const MOVIES = [...PD.map((x) => [x.name, x.group, x.year, x.rating, x.plot, x.file]), ...M].map(([name, group, year, rating, plot, file], i) => ({ id: 2000 + i, name, group, year, rating, plot, file }));

// ---- Diziler
const S = [
  ['Rüzgarın Kızı', 'Dram', 2025, 8.0, 3, 'Ege’de bir zeytin bahçesini ayakta tutmaya çalışan genç bir kadının, ailesinin eski düşmanlarıyla verdiği mücadele.'],
  ['Kod Adı: Atlas', 'Aksiyon', 2026, 7.9, 2, 'Bir siber saldırının izini süren küçük bir istihbarat ekibi, her bölümde daha büyük bir komployu gün yüzüne çıkarır.'],
  ['Liman Sokağı', 'Komedi', 2024, 7.4, 4, 'Aynı sokakta dükkânı olan esnafın birbirine karışan dertleri, dedikoduları ve dostlukları.'],
  ['Kayıp Ada', 'Gerilim', 2025, 7.6, 2, 'Fırtınadan sonra haritalarda olmayan bir adaya sürüklenen yolcular, adanın kendilerini neden seçtiğini çözmeye çalışır.'],
  ['Yedi Tepe Dedektifleri', 'Gerilim', 2023, 7.8, 3, 'İstanbul’un yedi tepesinde geçen gizemli vakaları çözen emekli bir başkomiser ve genç yardımcısı.'],
  ['Doktorlar Koridoru', 'Dram', 2024, 7.2, 3, 'Bir şehir hastanesinin acil servisinde çalışan genç doktorların zorlu nöbetleri ve kesişen hayatları.'],
  ['Aile Meclisi', 'Komedi', 2025, 7.0, 2, 'Kalabalık bir ailenin her pazar toplanan meclisinde alınan kararlar, haftanın geri kalanını alt üst eder.'],
  ['Sessiz Ev', 'Gerilim', 2026, 7.5, 1, 'Yeni taşındıkları eski konakta tuhaf seslerin kaynağını araştıran bir ailenin ürpertici hikâyesi.'],
  ['Kurtuluş Yolu', 'Dram', 2022, 8.3, 2, 'Zor yıllarda bir köyün direnişini anlatan, umut ve dayanışma dolu bir dönem dizisi.'],
  ['Uzay Kedileri', 'Animasyon', 2024, 7.1, 2, 'Uzay gemisinde yaşayan meraklı kedilerin galaksiler arası eğlenceli maceraları.'],
];
export const SERIES = S.map(([name, group, year, rating, seasons, plot], i) => ({ id: 300 + i, name, group, year, rating, seasons, plot }));
const SERIES_GROUPS = ['Dram', 'Aksiyon', 'Komedi', 'Gerilim', 'Animasyon'];

const CAST = ['Deren Ilgaz', 'Mert Karasu', 'Selin Aydemir', 'Kaan Özdağ', 'Ece Tunalı', 'Barış Erkal', 'Nehir Sönmez', 'Tolga Şahinler', 'İpek Yazıcı', 'Ozan Kılıçarslan', 'Defne Tuncer', 'Emir Baysal'];
const DIRECTORS = ['Hakan Ardıç', 'Zeynep Ulusoy', 'Murat Celasun', 'Leyla Erdinç'];
const castOf = (i) => [0, 1, 2, 3].map((k) => CAST[(i * 3 + k * 5) % CAST.length]).join(', ');

// ---- Görseller (SVG)
const PAL = {
  Aksiyon: [12, 28], Dram: [215, 260], Komedi: [42, 330], 'Bilim Kurgu': [190, 275], Gerilim: [250, 200], Animasyon: [160, 45], Romantik: [330, 15], Belgesel: [195, 140],
  Ulusal: [220, 260], Haber: [0, 220], Spor: [140, 100], Sinema: [275, 330], Çocuk: [45, 190], Müzik: [300, 260],
};
const rnd = (seed) => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const MOTIF = { Aksiyon: 'city', Gerilim: 'city', Komedi: 'hills', 'Bilim Kurgu': 'space', Animasyon: 'hills', Romantik: 'sea', Belgesel: 'sea', Dram: 'sea' };
// Afiş/arka plan sahnesi: türe göre şehir, deniz, uzay, tepeler ya da dağlar; güneş/ay sağ üstte (vitrindeki yazıların arkasına düşmez)
function scene(seed, h1, h2, w, h, motif = 'mountains', wide = false) {
  const r = rnd(seed * 7 + 3);
  const jit = ((seed * 37) % 60) - 30; // aynı türdeki yapımlar farklı renklerde
  h1 = (h1 + jit + 360) % 360;
  h2 = (h2 + jit + 360) % 360;
  const sunX = w * (wide ? 0.68 + r() * 0.18 : 0.3 + r() * 0.45), sunY = h * (0.16 + r() * 0.16), sunR = Math.min(w, h) * (wide ? 0.08 + r() * 0.05 : 0.12 + r() * 0.08);
  const ridge = (base, amp, n) => {
    let d = `M0 ${h} L0 ${base}`;
    for (let i = 1; i <= n; i++) d += ` L${(w * i) / n} ${base - r() * amp}`;
    return d + ` L${w} ${h} Z`;
  };
  const hills = (base, amp) => {
    let d = `M0 ${h} L0 ${base}`;
    const n = 4;
    for (let i = 0; i < n; i++) { const x0 = (w * i) / n, x1 = (w * (i + 1)) / n; d += ` Q${(x0 + x1) / 2} ${base - amp * (0.5 + r())} ${x1} ${base}`; }
    return d + ` L${w} ${h} Z`;
  };
  const stars = Array.from({ length: motif === 'space' ? 70 : 26 }, () => `<circle cx="${(r() * w).toFixed(1)}" cy="${(r() * h * (motif === 'space' ? 1 : 0.5)).toFixed(1)}" r="${(0.4 + r() * 1.1).toFixed(2)}" fill="#fff" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`).join('');
  const defs = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h1},70%,${motif === 'space' ? 6 : 16}%)"/><stop offset="0.6" stop-color="hsl(${h2},75%,${motif === 'space' ? 22 : 40}%)"/><stop offset="1" stop-color="hsl(${(h2 + 20) % 360},85%,${motif === 'space' ? 30 : 58}%)"/></linearGradient>
<radialGradient id="sun"><stop offset="0" stop-color="hsl(${(h2 + 40) % 360},100%,80%)" stop-opacity="0.8"/><stop offset="1" stop-color="hsl(${(h2 + 20) % 360},95%,60%)" stop-opacity="0"/></radialGradient></defs>`;
  let body = `<rect width="${w}" height="${h}" fill="url(#sky)"/>${stars}`;
  if (motif === 'space') {
    const px = w * (wide ? 0.72 : 0.5), py = h * 0.42, pr = Math.min(w, h) * 0.24;
    body += `<circle cx="${px}" cy="${py}" r="${pr * 1.6}" fill="url(#sun)"/><circle cx="${px}" cy="${py}" r="${pr}" fill="hsl(${h2},60%,45%)"/><circle cx="${px - pr * 0.3}" cy="${py - pr * 0.3}" r="${pr * 0.85}" fill="hsl(${(h2 + 25) % 360},70%,62%)" opacity="0.55"/><ellipse cx="${px}" cy="${py}" rx="${pr * 1.7}" ry="${pr * 0.35}" fill="none" stroke="hsl(${(h2 + 50) % 360},90%,80%)" stroke-width="${pr * 0.08}" opacity="0.8" transform="rotate(-14 ${px} ${py})"/><circle cx="${w * 0.15}" cy="${h * 0.2}" r="${pr * 0.18}" fill="hsl(${(h1 + 60) % 360},70%,70%)"/>`;
    return defs + body;
  }
  body += `<circle cx="${sunX}" cy="${sunY}" r="${sunR * 1.9}" fill="url(#sun)"/><circle cx="${sunX}" cy="${sunY}" r="${sunR * 0.7}" fill="hsl(${(h2 + 45) % 360},100%,86%)" opacity="0.85"/>`;
  if (motif === 'city') {
    body += `<path d="${ridge(h * 0.66, h * 0.1, 6)}" fill="hsl(${h1},40%,20%)" opacity="0.7"/>`;
    for (let layer = 0; layer < 2; layer++) {
      let x = -10;
      const base = h * (layer ? 0.9 : 0.8), col = `hsl(${h1},45%,${layer ? 6 : 12}%)`;
      while (x < w) {
        const bw = w * (0.06 + r() * 0.08), bh = h * (0.18 + r() * (layer ? 0.22 : 0.32));
        body += `<rect x="${x.toFixed(1)}" y="${(base - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${(bh + h).toFixed(1)}" fill="${col}"/>`;
        if (!layer) for (let k = 0; k < 6; k++) body += `<rect x="${(x + 3 + r() * (bw - 8)).toFixed(1)}" y="${(base - bh + 6 + r() * (bh - 12)).toFixed(1)}" width="${(w * 0.008).toFixed(1)}" height="${(h * 0.008).toFixed(1)}" fill="hsl(${(h2 + 40) % 360},100%,75%)" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
        x += bw + 2;
      }
    }
  } else if (motif === 'sea') {
    body += `<path d="${ridge(h * 0.6, h * 0.08, 5)}" fill="hsl(${h1},40%,22%)" opacity="0.8"/><rect y="${h * 0.62}" width="${w}" height="${h * 0.38}" fill="hsl(${h1},60%,14%)"/><rect x="${sunX - sunR * 0.5}" y="${h * 0.62}" width="${sunR}" height="${h * 0.3}" fill="hsl(${(h2 + 45) % 360},100%,80%)" opacity="0.18"/>`;
    for (let k = 0; k < 5; k++) { const y = h * (0.68 + k * 0.065); body += `<path d="M0 ${y} Q${w * 0.25} ${y - 8} ${w * 0.5} ${y} T${w} ${y} V${h} H0 Z" fill="hsl(${h1},60%,${12 - k * 2}%)" opacity="0.6"/>`; }
  } else if (motif === 'hills') {
    body += `<path d="${hills(h * 0.66, h * 0.12)}" fill="hsl(${(h1 + 90) % 360},45%,32%)"/><path d="${hills(h * 0.78, h * 0.1)}" fill="hsl(${(h1 + 100) % 360},50%,22%)"/><path d="${hills(h * 0.9, h * 0.08)}" fill="hsl(${(h1 + 110) % 360},55%,12%)"/>`;
  } else {
    body += `<path d="${ridge(h * 0.62, h * 0.16, 7)}" fill="hsl(${h1},45%,22%)" opacity="0.85"/><path d="${ridge(h * 0.74, h * 0.14, 9)}" fill="hsl(${h1},50%,13%)" opacity="0.95"/><path d="${ridge(h * 0.86, h * 0.1, 12)}" fill="hsl(${h1},55%,7%)"/>`;
  }
  return defs + body;
}

function wrap(t, max) {
  const out = [];
  let line = '';
  for (const w of String(t).split(' ')) {
    if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out.slice(0, 3);
}

export function poster(item) {
  const [h1, h2] = PAL[item.group] || [220, 280];
  const w = 300, h = 450;
  const lines = wrap(item.name.toLocaleUpperCase('tr'), 12);
  const fs = lines.some((l) => l.length > 9) ? 30 : 36;
  const text = lines.map((l, i) => `<text x="150" y="${h - 40 - (lines.length - 1 - i) * (fs + 4)}" text-anchor="middle" font-family="Montserrat, Arial Black, sans-serif" font-weight="900" font-size="${fs}" letter-spacing="1.5" fill="#fff">${esc(l)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${scene(item.id, h1, h2, w, h, MOTIF[item.group])}<rect y="${h * 0.6}" width="${w}" height="${h * 0.4}" fill="url(#fade)"/><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.75"/></linearGradient></defs>${text}</svg>`;
}

export function backdrop(item) {
  const [h1, h2] = PAL[item.group] || [220, 280];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">${scene(item.id + 11, h1, h2, 1280, 720, MOTIF[item.group], true)}</svg>`;
}

export function logo(ch) {
  const [h1, h2] = PAL[ch.group] || [220, 280];
  const words = ch.short.split(' ');
  const mono = words.length > 1 ? (words[0][0] + words[1][0]).toLocaleUpperCase('tr') : ch.short.slice(0, 2).toLocaleUpperCase('tr');
  const sub = esc(words.slice(-1)[0].toLocaleUpperCase('tr').slice(0, 8));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h1},80%,55%)"/><stop offset="1" stop-color="hsl(${h2},85%,40%)"/></linearGradient></defs><rect x="4" y="4" width="112" height="112" rx="26" fill="url(#g)"/><text x="60" y="66" text-anchor="middle" font-family="Montserrat, Arial Black, sans-serif" font-weight="900" font-size="44" fill="#fff">${esc(mono)}</text><text x="60" y="96" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="14" letter-spacing="1" fill="#fff" opacity="0.85">${sub}</text></svg>`;
}

// ---- Spor (uydurma takımlar; ESPN biçiminde yanıt, yalnız ekran çekiminde kullanılır)
export const TEAMS = ['Liman Spor', 'Boğaz FK', 'Anadolu Yıldızları', 'Dağ Kartalları', 'Mavi Dalga SK', 'Çınar Spor', 'Ege Rüzgarı', 'Yayla Spor', 'Kızıl Şimşek', 'Kale Gücü', 'Sahil SK', 'Ova Spor'];
export function crest(i) {
  const h = (i * 67) % 360;
  const ini = TEAMS[i].split(' ').map((w) => w[0]).join('').slice(0, 2).toLocaleUpperCase('tr');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 110"><path d="M50 4 L92 18 V52 C92 80 72 98 50 106 C28 98 8 80 8 52 V18 Z" fill="hsl(${h},75%,45%)" stroke="#fff" stroke-width="5"/><path d="M50 4 L92 18 V40 H8 V18 Z" fill="hsl(${(h + 180) % 360},70%,92%)" opacity="0.9"/><text x="50" y="80" text-anchor="middle" font-family="Montserrat, Arial Black, sans-serif" font-weight="900" font-size="30" fill="#fff">${ini}</text></svg>`;
}
// Uydurma lig logosu (kupa)
const LIG_LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#0b2a4a" stroke="#f3d27a" stroke-width="5"/><path d="M32 26h36v10c0 12-8 20-18 22-10-2-18-10-18-22z" fill="#f3d27a"/><path d="M32 30h-8c0 8 4 13 10 14M68 30h8c0 8-4 13-10 14" fill="none" stroke="#f3d27a" stroke-width="4"/><rect x="45" y="57" width="10" height="10" fill="#f3d27a"/><rect x="36" y="67" width="28" height="7" rx="2" fill="#f3d27a"/></svg>';
export function scoreboard(base, now = Date.now()) {
  const day = 86400e3;
  const at = (d, h, m = 0) => { const x = new Date(now + d * day); x.setHours(h, m, 0, 0); return x.toISOString(); };
  const games = [
    [-1, 19, 0, 1, 2, 1, 'post'], [-1, 20, 0, 3, 4, 3, 'post'], [0, 16, 0, 5, 6, 0, 'in'], [0, 17, 0, 1, 3, 2, 'in'], [0, 19, 0, 7, 8, null, 'pre'], [0, 21, 45, 0, 9, null, 'pre'],
    [1, 17, 0, 10, 11, null, 'pre'], [1, 20, 0, 2, 5, null, 'pre'], [2, 19, 0, 4, 7, null, 'pre'],
  ];
  const hex = (i) => { const h = ((i * 67) % 360) / 360; const f = (n) => { const k = (n + h * 12) % 12; const a = 0.75 * Math.min(0.45, 1 - 0.45); return Math.round(255 * (0.45 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return f(0) + f(8) + f(4); };
  const team = (i, score, home) => ({ homeAway: home ? 'home' : 'away', score: score == null ? '' : String(score), team: { id: String(100 + i), displayName: TEAMS[i], shortDisplayName: TEAMS[i], logo: `${base}/crest/${i}.svg`, color: hex(i) } });
  return { leagues: [{ logos: [{ href: `${base}/lig/1.svg` }] }], events: games.map(([d, h, m, a, b, g, st], k) => ({ id: String(9000 + k), date: at(d, h, m), competitions: [{ date: at(d, h, m), competitors: [team(a, st === 'pre' ? null : g, true), team(b, st === 'pre' ? null : (g + k) % 3, false)], status: { type: { state: st, completed: st === 'post', shortDetail: st === 'in' ? (k === 3 ? "34'" : "63'") : st === 'post' ? 'MS' : '' }, displayClock: st === 'in' ? (k === 3 ? "34'" : "63'") : '' }, venue: { fullName: TEAMS[a] + ' Stadyumu' } }] })) };
}

// ---- Rehber
function xmltvTime(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}00 +0000`;
}
export function xmltv(now = Date.now()) {
  const base = Math.floor(now / 1800e3) * 1800e3 - 4 * 3600e3;
  const out = ['<?xml version="1.0" encoding="UTF-8"?>\n<tv>'];
  for (const c of CHANNELS) out.push(`<channel id="${c.tvg}"><display-name>${esc(c.name)}</display-name></channel>`);
  for (const c of CHANNELS) {
    const list = PROGS[c.group];
    let t = base + (c.id % 3) * 900e3 - 1800e3;
    for (let k = 0; t < base + 30 * 3600e3; k++) {
      const [title, cat] = list[(c.id + k) % list.length];
      const len = (cat === 'Film' ? 120 : cat === 'Spor' ? 105 : cat === 'Dizi' ? 90 : 60) * 60e3;
      out.push(`<programme start="${xmltvTime(t)}" stop="${xmltvTime(t + len)}" channel="${c.tvg}"><title lang="tr">${esc(title)}</title>${cat ? `<category lang="tr">${cat}</category>` : ''}<desc lang="tr">${esc(title)} — ${esc(c.short)} ekranlarında. Demo yayın akışı.</desc></programme>`);
      t += len;
    }
  }
  out.push('</tv>');
  return out.join('\n');
}

// ---- Xtream API
const cats = (names) => names.map((n, i) => ({ category_id: String(i + 1), category_name: n }));
function xtream(q, base) {
  const now = Math.floor(Date.now() / 1000);
  switch (q.get('action')) {
    case null:
      return { user_info: { auth: 1, status: 'Active', exp_date: String(now + 86400 * 300), max_connections: '3', active_cons: '1' }, server_info: { url: base, timezone: 'Europe/Istanbul' } };
    case 'get_live_categories': return cats(LIVE_GROUPS);
    case 'get_live_streams': return CHANNELS.map((c) => ({ num: c.id, name: c.name, stream_id: c.id, stream_icon: `${base}/logo/${c.id}.svg`, epg_channel_id: c.tvg, tv_archive: c.id % 4 === 0 ? 1 : 0, tv_archive_duration: 3, category_id: String(LIVE_GROUPS.indexOf(c.group) + 1), added: String(now - c.id * 3600) }));
    case 'get_vod_categories': return cats(MOVIE_GROUPS);
    case 'get_vod_streams': return MOVIES.map((m, i) => ({ name: m.name, stream_id: m.id, stream_icon: `${base}/poster/m${m.id}.svg`, category_id: String(MOVIE_GROUPS.indexOf(m.group) + 1), container_extension: 'webm', rating: String(m.rating), added: String(now - i * 86400 * 2), genre: m.group }));
    case 'get_series_categories': return cats(SERIES_GROUPS);
    case 'get_series': return SERIES.map((s, i) => ({ series_id: s.id, name: s.name, cover: `${base}/poster/s${s.id}.svg`, category_id: String(SERIES_GROUPS.indexOf(s.group) + 1), plot: s.plot, rating: String(s.rating), backdrop_path: [`${base}/backdrop/s${s.id}.svg`], last_modified: String(now - i * 86400 * 3), genre: s.group, releaseDate: `${s.year}-03-01` }));
    case 'get_series_info': {
      const s = SERIES.find((x) => String(x.id) === q.get('series_id')) || SERIES[0];
      const i = SERIES.indexOf(s);
      const episodes = {};
      for (let se = 1; se <= s.seasons; se++) {
        episodes[se] = Array.from({ length: 8 }, (_, k) => ({ id: String(s.id * 1000 + se * 20 + k + 1), title: `${s.name} - ${se}. Sezon ${k + 1}. Bölüm`, episode_num: k + 1, season: se, container_extension: 'webm', info: { duration_secs: 2700 + k * 60, plot: `${s.name} dizisinin ${se}. sezon ${k + 1}. bölümü.`, movie_image: `${base}/backdrop/s${s.id}e${k}.svg` } }));
      }
      return { info: { name: s.name, plot: s.plot, genre: s.group, releaseDate: `${s.year}-03-01`, rating: String(s.rating), cast: castOf(i), director: DIRECTORS[i % DIRECTORS.length], cover: `${base}/poster/s${s.id}.svg`, backdrop_path: [`${base}/backdrop/s${s.id}.svg`] }, seasons: Array.from({ length: s.seasons }, (_, k) => ({ season_number: k + 1, name: `${k + 1}. Sezon`, episode_count: 8 })), episodes };
    }
    case 'get_vod_info': {
      const m = MOVIES.find((x) => String(x.id) === q.get('vod_id')) || MOVIES[0];
      const i = MOVIES.indexOf(m);
      return { info: { name: m.name, plot: m.plot, genre: m.group, releasedate: `${m.year}-0${(i % 9) + 1}-12`, duration_secs: 5400 + (i % 5) * 600, duration: '', rating: String(m.rating), cast: castOf(i), director: DIRECTORS[i % DIRECTORS.length], movie_image: `${base}/poster/m${m.id}.svg`, backdrop_path: [`${base}/backdrop/m${m.id}.svg`] }, movie_data: { stream_id: m.id, name: m.name, container_extension: 'webm' } };
    }
    case 'get_short_epg': return { epg_listings: [] };
    default: return [];
  }
}

function sendFile(req, res, file, type) {
  if (!existsSync(file)) return res.writeHead(404).end();
  const size = statSync(file).size;
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': size });
  createReadStream(file).pipe(res);
}

export function startDemo(port = 0) {
  let epg = null;
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') return res.writeHead(204).end();
    const base = `http://127.0.0.1:${server.address().port}`;
    const url = new URL(req.url, base);
    const p = url.pathname;
    const svg = (s) => res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'max-age=3600' }).end(s);
    if (p === '/player_api.php') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(xtream(url.searchParams, base)));
    if (p === '/xmltv.php' || p === '/epg.xml') return res.writeHead(200, { 'Content-Type': 'application/xml' }).end(epg || (epg = xmltv()));
    let m;
    if ((m = /^\/crest\/(\d+)\.svg$/.exec(p))) return svg(crest(Number(m[1]) % TEAMS.length));
    if (p === '/lig/1.svg') return svg(LIG_LOGO);
    if (p === '/espn') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(scoreboard(base)));
    if ((m = /^\/logo\/(\d+)\.svg$/.exec(p))) return svg(logo(CHANNELS[Number(m[1]) - 1] || CHANNELS[0]));
    if ((m = /^\/(?:poster|backdrop)\/m(\d+)\.svg$/.exec(p))) {
      const it = MOVIES.find((x) => x.id === Number(m[1]));
      if (it && it.file) return sendFile(req, res, join(PD_DIR, it.file), it.file.endsWith('.png') ? 'image/png' : 'image/jpeg');
    }
    if ((m = /^\/poster\/([ms])(\d+)\.svg$/.exec(p))) return svg(poster((m[1] === 'm' ? MOVIES : SERIES).find((x) => x.id === Number(m[2])) || MOVIES[0]));
    if ((m = /^\/backdrop\/([ms])(\d+)(?:e(\d+))?\.svg$/.exec(p))) {
      const it = (m[1] === 'm' ? MOVIES : SERIES).find((x) => x.id === Number(m[2])) || MOVIES[0];
      return svg(backdrop(m[3] ? { ...it, id: it.id * 10 + Number(m[3]) } : it));
    }
    if (/^\/live\/[^/]+\/[^/]+\/\d+\.m3u8$/.test(p)) return sendFile(req, res, join(MEDIA, 'hls', 'index.m3u8'), 'application/vnd.apple.mpegurl');
    const seg = /^\/live\/[^/]+\/[^/]+\/(init\.mp4|seg\d+\.m4s)$/.exec(p);
    if (seg) return sendFile(req, res, join(MEDIA, 'hls', seg[1]), seg[1].endsWith('.mp4') ? 'video/mp4' : 'video/iso.segment');
    if (/^\/(movie|series)\/[^/]+\/[^/]+\/\d+\.webm$/.test(p)) return sendFile(req, res, join(MEDIA, 'clip.webm'), 'video/webm');
    res.writeHead(404).end();
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await startDemo(Number(process.env.PORT || 8098));
  console.log('demo sunucu:', s.url);
}
