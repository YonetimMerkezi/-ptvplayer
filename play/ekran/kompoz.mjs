// Ham ekranlardan (play/ekran/ham) mağaza ve sosyal medya görsellerini üretir: node play/ekran/kompoz.mjs
// Renkler logodan: lacivert zemin, camgöbeği → mavi → mor geçiş. Çıktı: play/graphics (Play) ve play/sosyal (sosyal medya).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..');
const HAM = path.join(HERE, 'ham');
const G = path.join(ROOT, 'play', 'graphics');
const SOS = path.join(ROOT, 'play', 'sosyal');
for (const d of [G, path.join(G, 'telefon'), path.join(G, 'tv'), SOS]) fs.mkdirSync(d, { recursive: true });

const data = (f) => `data:image/${f.endsWith('.png') ? 'png' : 'jpeg'};base64,${fs.readFileSync(f).toString('base64')}`;
const LOGO = data(path.join(ROOT, 'resources', 'app-icon.png'));
const ham = (n) => data(path.join(HAM, n + '.png'));

const C = { navy: '#03051f', cyan: '#19e6ff', blue: '#3d7bff', violet: '#8b4dff', magenta: '#d64dff', ink: '#c9d2ff' };
const GRAD = `linear-gradient(90deg, ${C.cyan}, ${C.blue} 45%, ${C.violet} 75%, ${C.magenta})`;

const BASE_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100%;height:100%}
body{font-family:'Montserrat','Poppins',sans-serif;color:#fff;overflow:hidden;position:relative;
 background:
  radial-gradient(ellipse 60% 45% at 12% 8%, rgba(25,230,255,.30), transparent 70%),
  radial-gradient(ellipse 65% 50% at 92% 90%, rgba(139,77,255,.50), transparent 70%),
  radial-gradient(ellipse 40% 35% at 85% 20%, rgba(214,77,255,.22), transparent 70%),
  linear-gradient(160deg, #04072a 0%, #070833 55%, #12063d 100%);}
body::before{content:"";position:absolute;inset:0;background:
  repeating-linear-gradient(115deg, transparent 0 46px, rgba(255,255,255,.018) 46px 47px);pointer-events:none}
.g{background:${GRAD};-webkit-background-clip:text;background-clip:text;color:transparent}
.logo{display:block;border-radius:22%;mix-blend-mode:screen}
.brand{display:flex;align-items:center;gap:.5em;font-weight:800;letter-spacing:.06em}
.ph{position:absolute;border-radius:64px;padding:16px;background:linear-gradient(160deg,#20234a,#0a0b22);
 box-shadow:0 0 0 2px rgba(25,230,255,.35),0 0 0 3px rgba(139,77,255,.25),0 40px 120px rgba(139,77,255,.45),0 0 90px rgba(25,230,255,.18)}
.ph img{display:block;width:100%;border-radius:50px}
.tvf{position:absolute;padding:14px;border-radius:22px;background:linear-gradient(160deg,#2a2d55,#0b0c24);
 box-shadow:0 0 0 2px rgba(25,230,255,.30),0 40px 120px rgba(139,77,255,.5),0 0 80px rgba(25,230,255,.15)}
.tvf img{display:block;width:100%;border-radius:10px}
.tvf::after{content:"";position:absolute;left:50%;bottom:-46px;width:34%;height:30px;transform:translateX(-50%);border-radius:0 0 18px 18px;background:linear-gradient(#1c1e3d,#0b0c22)}
.chip{display:inline-flex;align-items:center;gap:.4em;padding:.35em .9em;border-radius:999px;border:2px solid rgba(25,230,255,.45);background:rgba(25,230,255,.08);color:#dff9ff;font-weight:700}
`;

const page_ = (w, h, body, css = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}${css}</style></head><body style="width:${w}px;height:${h}px">${body}</body></html>`;

// ---- Telefon mağaza görseli 1080×1920
const phone = (raw, title, sub) => page_(1080, 1920, `
<div class="brand" style="position:absolute;top:70px;left:0;right:0;justify-content:center;font-size:30px;color:${C.ink}"><img class="logo" src="${LOGO}" style="width:70px;height:70px">ZEVORA IPTV</div>
<h1 style="position:absolute;top:170px;left:70px;right:70px;text-align:center;font-size:78px;line-height:1.08;font-weight:800;letter-spacing:-.01em">${title}</h1>
<p style="position:absolute;top:${title.includes('<br>') ? 370 : 290}px;left:110px;right:110px;text-align:center;font-family:Inter,sans-serif;font-size:36px;line-height:1.35;color:${C.ink};font-weight:500">${sub}</p>
<div class="ph" style="left:170px;top:${title.includes('<br>') ? 560 : 490}px;width:740px"><img src="${raw}"></div>`);

// ---- TV mağaza görseli 1920×1080
const tvShot = (raw, title, sub, chips = []) => page_(1920, 1080, `
<div class="brand" style="position:absolute;top:70px;left:80px;font-size:26px;color:${C.ink}"><img class="logo" src="${LOGO}" style="width:62px;height:62px">ZEVORA IPTV · ANDROID TV</div>
<h1 style="position:absolute;top:190px;left:80px;width:560px;font-size:70px;line-height:1.08;font-weight:800">${title}</h1>
<p style="position:absolute;top:470px;left:80px;width:540px;font-family:Inter,sans-serif;font-size:31px;line-height:1.4;color:${C.ink};font-weight:500">${sub}</p>
<div style="position:absolute;top:700px;left:80px;width:560px;display:flex;flex-wrap:wrap;gap:14px;font-size:24px">${chips.map((c) => `<span class="chip">${c}</span>`).join('')}</div>
<div class="tvf" style="left:690px;top:150px;width:1170px"><img src="${raw}"></div>`);

const shots = [];
const PHONE = [
  ['tel-ana', '01-ana-sayfa', 'Tüm yayınların<br><span class="g">tek ekranda</span>', 'Canlı TV, filmler ve diziler vitrinli bir ana sayfada.'],
  ['tel-filmler', '02-film-vitrini', 'Film ve diziler<br><span class="g">vitrinde</span>', 'Yeni eklenenler, en çok puan alanlar ve türler yatay satırlarda.'],
  ['tel-canli', '03-canli-tv', 'Canlı TV’de<br><span class="g">şimdi ne var?</span>', 'Her kanalın şimdiki programı, rehberi ve favorilerin bir arada.'],
  ['tel-rehber', '04-tv-rehberi', 'Saat saat<br><span class="g">TV rehberi</span>', 'Tüm kanalların yayın akışı; programlar için hatırlatıcı kur.'],
  ['tel-ne-izlesem', '05-ne-izlesem', 'Ne izlesem<br><span class="g">diye düşünme</span>', 'Türe göre öneriler ya da tek dokunuşla “Şaşırt beni”.'],
  ['tel-spor', '06-spor', 'Maçları<br><span class="g">kaçırma</span>', 'Fikstür, canlı skor, takım takibi ve maç hatırlatıcısı.'],
  ['tel-film-detay', '07-film-ayrintisi', 'Her yapım için<br><span class="g">ayrıntılı sayfa</span>', 'Konu, oyuncular, içerik uyarıları ve kaldığın yerden devam.'],
  ['tel-bugun', '08-bugun-tvde', '<span class="g">Bugün TV’de</span><br>neler var?', 'Günün maçları, filmleri ve dizileri tek listede.'],
  ['tel-dizi-detay', '09-diziler', 'Diziler<br><span class="g">sezon sezon</span>', 'Bölümler, izleme ilerlemesi ve tek dokunuşla oynatma.'],
  ['tel-ayarlar', '10-ayarlar', 'Tamamen<br><span class="g">sana göre</span>', 'Temalar, çocuk profili, otomasyon ve yayın kalitesi ayarları.'],
];
for (const [raw, out, t, s] of PHONE) shots.push({ out: path.join(G, 'telefon', out + '.jpg'), w: 1080, h: 1920, html: () => phone(ham(raw), t, s) });

const TV = [
  ['tv-ana', 'tv-1-ana-sayfa', 'Android TV için <span class="g">tasarlandı</span>', 'Üstte sabit menü, kumandayla akıcı gezinme ve büyük, okunaklı arayüz.', ['Kumandayla tam kontrol', 'Sabit üst menü', 'Otomatik fragman']],
  ['tv-film-detay', 'tv-2-film-ayrintisi', 'Sinema gibi <span class="g">ayrıntı</span>', 'Geniş görsel, konu, oyuncular ve içerik uyarıları tek bakışta.', ['Kaldığın yerden devam', 'Favoriler', 'Klasörler']],
  ['tv-canli', 'tv-3-canli-tv', 'Canlı yayın <span class="g">önizlemesi</span>', 'Kanalın üzerinde dur, yayını ve şimdiki programı vitrinde gör.', ['Şimdi / sıradaki', 'Kategoriler', 'Favori kanallar']],
  ['tv-rehber', 'tv-4-tv-rehberi', 'Kanal kanal <span class="g">yayın akışı</span>', 'Zaman çizelgesinde tüm kanallar; geçmiş ve gelecek günler.', ['Hatırlatıcı', 'Arşivden izle', 'Arama']],
  ['tv-spor', 'tv-5-spor', 'Maç merkezi <span class="g">TV’de</span>', 'Canlı skor, maç ayrıntısı ve maçı yayınlayan kanalı bul.', ['Canlı skor', 'Takım takibi', 'Puan durumu']],
  ['tv-filmler', 'tv-6-film-vitrini', 'Büyük ekranda <span class="g">vitrin</span>', 'Odaklandığın yapımın görseli, konusu ve fragmanı ekranı kaplar.', ['Yatay satırlar', 'Türler', 'Yeni eklenenler']],
];
for (const [raw, out, t, s, ch] of TV) shots.push({ out: path.join(G, 'tv', out + '.jpg'), w: 1920, h: 1080, html: () => tvShot(ham(raw), t, s, ch) });

// ---- Öne çıkan görsel 1024×500
shots.push({ out: path.join(G, 'ozne-cikan-gorsel-1024x500.png'), w: 1024, h: 500, html: () => page_(1024, 500, `
<img class="logo" src="${LOGO}" style="position:absolute;left:46px;top:58px;width:150px;height:150px">
<h1 style="position:absolute;left:52px;top:228px;width:410px;font-size:40px;line-height:1.08;font-weight:800">Kendi listen,<br><span class="g">en güzel ekranda</span></h1>
<p style="position:absolute;left:54px;top:340px;width:400px;font-family:Inter,sans-serif;font-size:18px;line-height:1.4;color:${C.ink};font-weight:500">Canlı TV · Film · Dizi · TV rehberi · Spor<br>Telefon ve Android TV</p>
<div class="tvf" style="left:480px;top:80px;width:500px;padding:8px;border-radius:12px"><img src="${ham('tv-ana')}" style="border-radius:6px"></div>
<div class="ph" style="left:820px;top:150px;width:170px;padding:6px;border-radius:24px"><img src="${ham('tel-ana')}" style="border-radius:18px"></div>`) });

// ---- Android TV afişi 1280×720
shots.push({ out: path.join(G, 'tv-afisi-1280x720.png'), w: 1280, h: 720, html: () => page_(1280, 720, `
<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:48px">
<img class="logo" src="${LOGO}" style="width:420px;height:420px"></div>`) });

// ---- Simge 512×512 (Play: 32 bit PNG)
shots.push({ out: path.join(G, 'simge-512.png'), w: 512, h: 512, html: () => `<!doctype html><html><body style="margin:0;width:512px;height:512px;background:#000127"><img src="${LOGO}" style="width:512px;height:512px;display:block"></body></html>` });

// ---- Sosyal medya
const sq = (body) => page_(1080, 1080, body);
const CTA = (top, left = 0, right = 0, size = 30) => `<div style="position:absolute;top:${top}px;left:${left}px;right:${right}px;display:flex;justify-content:center"><span style="display:inline-flex;align-items:center;gap:.6em;padding:.6em 1.4em;border-radius:999px;background:${GRAD};font-size:${size}px;font-weight:800;color:#06071f">▶ Google Play’de</span></div>`;
const SOCIAL = [
  ['kare-1-tanitim', 1080, 1080, () => sq(`
<div class="brand" style="position:absolute;top:60px;left:0;right:0;justify-content:center;font-size:28px;color:${C.ink}"><img class="logo" src="${LOGO}" style="width:66px;height:66px">ZEVORA IPTV</div>
<h1 style="position:absolute;top:150px;left:60px;right:60px;text-align:center;font-size:64px;line-height:1.08;font-weight:800">Kendi listen,<br><span class="g">en güzel ekranda</span></h1>
<div class="tvf" style="left:70px;top:420px;width:700px;padding:10px;border-radius:16px"><img src="${ham('tv-ana')}" style="border-radius:8px"></div>
<div class="ph" style="left:700px;top:360px;width:300px;padding:9px;border-radius:38px"><img src="${ham('tel-ana')}" style="border-radius:30px"></div>
${CTA(930)}`)],
  ['kare-2-ne-izlesem', 1080, 1080, () => sq(`
<h1 style="position:absolute;top:120px;left:70px;width:470px;font-size:66px;line-height:1.08;font-weight:800">Ne izlesem<br><span class="g">diye düşünme</span></h1>
<p style="position:absolute;top:340px;left:72px;width:440px;font-family:Inter,sans-serif;font-size:32px;line-height:1.4;color:${C.ink};font-weight:500">Kendi listendeki filmlerden türe göre 3 öneri. Kararsızsan “Şaşırt beni”.</p>
<div class="brand" style="position:absolute;bottom:80px;left:72px;font-size:26px;color:${C.ink}"><img class="logo" src="${LOGO}" style="width:60px;height:60px">ZEVORA IPTV</div>
<div class="ph" style="left:590px;top:70px;width:430px;padding:12px;border-radius:50px"><img src="${ham('tel-ne-izlesem')}" style="border-radius:40px"></div>`)],
  ['kare-3-spor', 1080, 1080, () => sq(`
<h1 style="position:absolute;top:70px;left:0;right:0;text-align:center;font-size:66px;line-height:1.08;font-weight:800">Maçları <span class="g">kaçırma</span></h1>
<p style="position:absolute;top:170px;left:100px;right:100px;text-align:center;font-family:Inter,sans-serif;font-size:30px;color:${C.ink};font-weight:500">Canlı skor, fikstür, takım takibi ve maç hatırlatıcısı</p>
<div class="tvf" style="left:90px;top:290px;width:900px;padding:12px;border-radius:18px"><img src="${ham('tv-spor')}" style="border-radius:8px"></div>
<div class="brand" style="position:absolute;bottom:60px;left:0;right:0;justify-content:center;font-size:26px;color:${C.ink}"><img class="logo" src="${LOGO}" style="width:60px;height:60px">ZEVORA IPTV</div>`)],
  ['kare-4-tv', 1080, 1080, () => sq(`
<h1 style="position:absolute;top:70px;left:0;right:0;text-align:center;font-size:62px;line-height:1.1;font-weight:800">Telefonda da, <span class="g">TV’de de</span></h1>
<p style="position:absolute;top:165px;left:100px;right:100px;text-align:center;font-family:Inter,sans-serif;font-size:30px;color:${C.ink};font-weight:500">Listeni QR kodla TV’ye aktar, kumandayla gez.</p>
<div class="tvf" style="left:90px;top:280px;width:900px;padding:12px;border-radius:18px"><img src="${ham('tv-film-detay')}" style="border-radius:8px"></div>
${CTA(900)}`)],
  ['kare-5-rehber', 1080, 1080, () => sq(`
<h1 style="position:absolute;top:120px;left:70px;width:470px;font-size:64px;line-height:1.08;font-weight:800">Bugün TV’de<br><span class="g">ne var?</span></h1>
<p style="position:absolute;top:340px;left:72px;width:440px;font-family:Inter,sans-serif;font-size:32px;line-height:1.4;color:${C.ink};font-weight:500">Günün maçları, filmleri ve dizileri tek listede. Hatırlatıcı kur, başlayınca haber verelim.</p>
<div class="brand" style="position:absolute;bottom:80px;left:72px;font-size:26px;color:${C.ink}"><img class="logo" src="${LOGO}" style="width:60px;height:60px">ZEVORA IPTV</div>
<div class="ph" style="left:590px;top:70px;width:430px;padding:12px;border-radius:50px"><img src="${ham('tel-bugun')}" style="border-radius:40px"></div>`)],
  ['hikaye-1-tanitim', 1080, 1920, () => page_(1080, 1920, `
<img class="logo" src="${LOGO}" style="position:absolute;left:390px;top:110px;width:300px;height:300px">
<h1 style="position:absolute;top:440px;left:60px;right:60px;text-align:center;font-size:80px;line-height:1.08;font-weight:800">Kendi listen,<br><span class="g">en güzel ekranda</span></h1>
<div class="ph" style="left:250px;top:710px;width:580px"><img src="${ham('tel-ana')}"></div>
${CTA(1760, 0, 0, 40)}`)],
  ['hikaye-2-ozellikler', 1080, 1920, () => page_(1080, 1920, `
<div class="brand" style="position:absolute;top:90px;left:0;right:0;justify-content:center;font-size:32px;color:${C.ink}"><img class="logo" src="${LOGO}" style="width:80px;height:80px">ZEVORA IPTV</div>
<h1 style="position:absolute;top:220px;left:60px;right:60px;text-align:center;font-size:76px;line-height:1.08;font-weight:800">Hepsi <span class="g">tek uygulamada</span></h1>
<div style="position:absolute;top:440px;left:110px;right:110px;display:grid;gap:26px;font-size:40px;font-weight:700">
${['📺 Canlı TV ve şimdiki program', '🗓️ Saat saat TV rehberi', '🎬 Film ve dizi vitrini', '⚽ Canlı skor ve maç takibi', '🎲 “Ne izlesem?” önerileri', '🖥️ Android TV ve kumanda', '👨‍👩‍👧 Profiller ve çocuk kilidi', '🔔 Program ve maç hatırlatıcıları'].map((x) => `<div style="padding:26px 34px;border-radius:28px;background:rgba(255,255,255,.06);border:2px solid rgba(25,230,255,.25)">${x}</div>`).join('')}
</div>
<p style="position:absolute;bottom:250px;left:100px;right:100px;text-align:center;font-family:Inter,sans-serif;font-size:28px;color:${C.ink}">Kendi M3U ya da Xtream listeni ekle. Uygulama içerik sağlamaz.</p>
${CTA(1720, 0, 0, 40)}`)],
];
for (const [n, w, h, f] of SOCIAL) shots.push({ out: path.join(SOS, n + '.jpg'), w, h, html: f });

const only = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
const page = await browser.newPage();
for (const s of shots) {
  if (only.length && !only.some((o) => s.out.includes(o))) continue;
  await page.setViewportSize({ width: s.w, height: s.h });
  await page.setContent(s.html(), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const png = s.out.endsWith('.png');
  await page.screenshot({ path: s.out, type: png ? 'png' : 'jpeg', quality: png ? undefined : 92, omitBackground: false });
  console.log('üretildi', path.relative(ROOT, s.out));
}
await browser.close();
