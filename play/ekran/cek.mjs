// Mağaza görselleri için uygulama ekranlarını demo sunucuyla çeker: node play/ekran/cek.mjs [sahne…]
// Çıktı: play/ekran/ham/<sahne>.png (telefon 1080 genişlik, TV 1920×1080). Dış adreslere gidilmez (demo veri, telifsiz).
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDemo } from './demo-sunucu.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..', 'www');
const OUT = process.env.CIKTI || path.join(HERE, 'ham');
fs.mkdirSync(OUT, { recursive: true });

const demo = await startDemo(0);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const APP = `http://127.0.0.1:${srv.address().port}/`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open({ tv = false, extra = { __theme: process.env.TEMA, __mode: process.env.MOD } } = {}) {
  const ctx = await browser.newContext(tv ? { viewport: { width: 960, height: 540 }, deviceScaleFactor: 2, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' } : { viewport: { width: 400, height: 711 }, deviceScaleFactor: 2.7, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  // Spor ekranı: ESPN biçiminde uydurma maçlar (yalnız ilk lig); diğer ligler boş
  await ctx.route(/espn\.com\/.*\/scoreboard/, async (r) => {
    const body = /\/tur\.1\//.test(r.request().url()) ? await (await fetch(demo.url + '/espn')).text() : '{"events":[]}';
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body });
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('sayfa hatası:', e.message));
  await page.addInitScript(({ url, extra }) => {
    const set = (k, v) => localStorage.setItem('iptv.' + k, JSON.stringify(v));
    if (localStorage.getItem('iptv.demo')) return;
    localStorage.setItem('iptv.demo', '1');
    set('pref.seen.changelog', 9999);
    set('pref.set.theme', extra.__theme || 'neon'); // logoya en yakın tema; TEMA ortam değişkeniyle değişir
    if (extra.__mode) set('pref.set.themeMode', extra.__mode); // MOD: dark | light
    set('cfg.proThemes', []);
    set('sources', [{ id: 'demo', type: 'xtream', name: 'Evim', server: url, user: 'demo', pass: 'demo', epgUrl: url + '/xmltv.php' }]);
    set('active', 'demo');
    for (const [k, v] of Object.entries(extra)) if (!k.startsWith('__')) set(k, v);
  }, { url: demo.url, extra });
  await page.goto(APP + (tv ? '?tv=1' : ''));
  await wait(4500);
  return { page, ctx };
}

const shot = async (page, name) => {
  await page.screenshot({ path: path.join(OUT, name + '.png') });
  console.log('çekildi', name);
};
const click = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error('yok: ' + s); e.click(); }, sel);
const key = async (page, k, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await wait(250); } };

const byText = (page, sel, txt) => page.evaluate(({ sel, txt }) => { const e = [...document.querySelectorAll(sel)].find((x) => x.textContent.includes(txt)); if (!e) throw new Error('yok: ' + txt); e.scrollIntoView({ block: 'center' }); e.click(); }, { sel, txt });
const telMore = async (page, id) => { await click(page, '#tab-more'); await wait(600); await click(page, `[data-go="${id}"]`); await wait(3000); };
const tvRail = async (page, id) => { await click(page, `[data-rail="${id}"]`); await wait(3000); };
const scrollTo = (page, sel, block = 'start') => page.evaluate(({ sel, block }) => { const e = document.querySelector(sel); if (e) e.scrollIntoView({ block }); }, { sel, block });
const card = (page, txt) => byText(page, '.card, .sh-card, .hp-card, [data-i]', txt);

async function tel(name, fn) { const { page, ctx } = await open(); try { await fn(page); await wait(900); await shot(page, name); } finally { await ctx.close(); } }
async function tv(name, fn) { const { page, ctx } = await open({ tv: true }); try { await fn(page); await wait(900); await shot(page, name); } finally { await ctx.close(); } }

// Fragman bu ortamda aranamaz (dış adres kapalı): hata kartı ekran görüntüsüne girmesin, sayfa fragmansız düzene geçer
const noTrailerCard = (page) => page.evaluate(() => {
  for (const dt of document.querySelectorAll('.dt')) {
    const e = [...dt.querySelectorAll('section, .dt-sec, div')].find((x) => /fragman ara/i.test(x.textContent) && x.parentElement === dt);
    if (e) { e.remove(); delete dt.dataset.tr; }
  }
});
// TV canlı vitrininde yayın penceresi: video yerine demo görsel
const fakePreview = (page) => page.addStyleTag({ content: `.hero-pv { background: url(${demo.url}/backdrop/s301.svg) center / cover !important; } .hero-pv * { opacity: 0 !important; }` });

const SCENES = {
  // ---- Telefon (1080 × 1920)
  'tel-ana': () => tel('tel-ana', async () => wait(1500)),
  'tel-filmler': () => tel('tel-filmler', async (p) => { await click(p, '[data-tab="movies"]'); await wait(3000); }),
  'tel-film-detay': () => tel('tel-film-detay', async (p) => { await click(p, '[data-tab="movies"]'); await wait(3000); await card(p, 'Mavi Defter'); await wait(2500); await noTrailerCard(p); }),
  'tel-dizi-detay': () => tel('tel-dizi-detay', async (p) => { await click(p, '[data-tab="series"]'); await wait(3000); await card(p, 'Rüzgarın Kızı'); await wait(3000); await noTrailerCard(p); }),
  'tel-canli': () => tel('tel-canli', async (p) => { await click(p, '[data-tab="live"]'); await wait(3500); }),
  'tel-rehber': () => tel('tel-rehber', async (p) => { await telMore(p, 'guide'); await wait(1000); await byText(p, 'button', 'Tümü'); await wait(2500); }),
  'tel-bugun': () => tel('tel-bugun', async (p) => { await telMore(p, 'today'); await wait(2000); }),
  'tel-spor': () => tel('tel-spor', async (p) => { await telMore(p, 'sport'); await wait(4000); }),
  'tel-futbol': () => tel('tel-futbol', async (p) => { await wait(6000); await scrollTo(p, '#home-futbol', 'start'); await wait(1500); }),
  'tel-ne-izlesem': () => tel('tel-ne-izlesem', async (p) => { await wait(2500); await p.evaluate(() => { const e = [...document.querySelectorAll('h2, h3, .home-row-h, b, span')].find((x) => /karar veremedin/i.test(x.textContent)); if (e) { e.scrollIntoView({ block: 'start' }); const sc = e.closest('.home, #view, main') || document.scrollingElement; (function up(n) { let x = e.parentElement; while (x && x.scrollHeight <= x.clientHeight + 4) x = x.parentElement; (x || document.scrollingElement).scrollBy(0, -n); })(70); } }); await wait(1500); }),
  'tel-tema': () => tel('tel-tema', async (p) => { await click(p, '[data-tab="sources"]'); await wait(2000); await click(p, '[data-set="theme"]'); await wait(2500); }),
  'tel-ayarlar': () => tel('tel-ayarlar', async (p) => { await click(p, '[data-tab="sources"]'); await wait(2500); }),
  // ---- TV (1920 × 1080)
  'tv-ana': () => tv('tv-ana', async () => wait(1500)),
  'tv-filmler': () => tv('tv-filmler', async (p) => { await tvRail(p, 'movies'); await wait(2000); }),
  'tv-film-detay': () => tv('tv-film-detay', async (p) => { await tvRail(p, 'movies'); await card(p, 'Çelik Kanat'); await wait(3000); await noTrailerCard(p); }),
  'tv-canli': () => tv('tv-canli', async (p) => { await tvRail(p, 'live'); await fakePreview(p); await key(p, 'ArrowDown'); await wait(2000); }),
  'tv-rehber': () => tv('tv-rehber', async (p) => { await tvRail(p, 'guide'); await wait(1000); await byText(p, 'button', 'Tümü'); await wait(2500); }),
  'tv-spor': () => tv('tv-spor', async (p) => { await tvRail(p, 'sport'); await wait(4000); }),
  'tv-futbol': () => tv('tv-futbol', async (p) => { await wait(6000); await scrollTo(p, '#home-futbol', 'center'); await wait(1500); await p.evaluate(() => { const c = document.querySelector('#home-futbol .mt-card'); if (c) c.focus(); }); await wait(800); }),
  'tv-mac-detay': () => tv('tv-mac-detay', async (p) => { await tvRail(p, 'sport'); await wait(3500); await click(p, '[data-sdet]'); await wait(3500); }),
};

const want = process.argv.slice(2);
for (const [name, fn] of Object.entries(SCENES)) {
  if (want.length && !want.includes(name)) continue;
  try { await fn(); } catch (e) { console.error('HATA', name, e.message.split('\n')[0]); }
}
await browser.close();
await demo.close();
srv.close();
