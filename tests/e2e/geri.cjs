// Geri tuşu denemesi: MainActivity'nin sorduğu window.zevoraBack / window.zevoraExit aynı sırayla çağrılır (Android köprüsü taklit edilir).
// Açık sayfa/kategori/pencere birer birer kapanır; en sonda çıkış sorulur, "Vazgeç" ve ikinci Geri uygulamada bırakır, "Çık" leaveApp'i çağırır.
// TV olarak algılanan ve algılanmayan cihaz ayrı ayrı denenir. Tek başına: node tests/e2e/geri.cjs; run.cjs sonunda da çağrılır.
const path = require('node:path');

function nativeInit() {
  localStorage.setItem('iptv.pref.seen.changelog', '9999');
  window.__calls = [];
  const plugin = {
    download: async ({ url }) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return { path: '', size: 1, text: await r.text() };
    },
    leaveApp: async () => { window.__calls.push('leaveApp'); },
    setTvMode: async () => {},
  };
  window.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    convertFileSrc: (p) => p,
    nativePromise: (name, method, o) => (name === 'IptvPlayer' && plugin[method] ? plugin[method](o || {}) : Promise.reject(new Error('yok: ' + method))),
    addListener: () => ({ remove: async () => {} }),
  };
}

async function geriSection({ browser, base, mock, ok, sleep }) {
  console.log('geri tuşu: sayfalar sırayla kapanır, çıkmadan önce sorulur');
  for (const tv of [true, false]) {
    const tag = tv ? 'TV' : 'TV olarak algılanmayan cihaz';
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    await page.addInitScript(nativeInit);
    await page.goto(new URL(tv ? '?tv=1' : '', base).href);
    await page.waitForSelector('#f');
    await page.evaluate((u) => {
      for (const [n, v] of [['server', u], ['user', 'u'], ['pass', 'p']]) {
        const e = document.querySelector(`input[name=${n}]`);
        e.readOnly = false;
        e.value = v;
        e.dispatchEvent(new Event('input', { bubbles: true }));
      }
      document.querySelector('#f-go').click();
    }, mock.url);
    await page.waitForFunction(() => window.__iptv && window.__iptv.S.source && !window.__iptv.S.loading && document.querySelector('#rail [data-rail="movies"]'), null, { timeout: 20000 });
    await sleep(1200);
    // MainActivity.handleOnBackPressed ile aynı sıra: 'geri' | 'sordu' | 'sistem' (sistem penceresi)
    const back = async () => {
      const r = await page.evaluate(() => (window.zevoraBack() ? 'geri' : window.zevoraExit() ? 'sordu' : 'sistem'));
      await sleep(500);
      return r;
    };
    const asked = () => page.evaluate(() => !!document.querySelector('.sheet-back:not(.is-closing) #exit-ok'));
    const layers = () => page.evaluate(() => (window.history.state && window.history.state.n) || 0);
    // açılıştaki bildirim/tanıtım pencereleri kapanana dek
    for (let i = 0; i < 6 && (await layers()); i++) await back();
    if (await asked()) await back();

    await page.evaluate(() => document.querySelector('#rail [data-rail="movies"]').click());
    await sleep(900);
    await page.evaluate(() => document.querySelector('#list [data-c="1"], #list [data-id]').click()); // film ayrıntısı
    await sleep(900);
    const deep = await layers();
    ok(deep >= 2, `${tag}: Filmler ve film ayrıntısı açıldı (${deep} katman)`);
    let steps = 0;
    let r = 'geri';
    while (steps < 12 && (r = await back()) === 'geri') steps++;
    ok(steps >= deep && r === 'sordu', `${tag}: ${steps} Geri ile ana sayfaya dönüldü, sonrakinde çıkış soruldu (${r})`);
    ok(await asked(), `${tag}: "Uygulamadan çıkılsın mı?" penceresi açık`);
    if (tv) ok((await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'exit-no', `${tag}: odak Vazgeç'te`);
    if (process.env.GERI_PNG) await page.screenshot({ path: `${process.env.GERI_PNG}-${tv ? 'tv' : 'dokunma'}.png` });
    r = await back();
    ok(r === 'geri' && !(await asked()), `${tag}: pencere açıkken Geri yalnız pencereyi kapatır (${r})`);
    ok(!(await page.evaluate(() => window.__calls.includes('leaveApp'))), `${tag}: uygulama kapanmadı`);
    for (let i = 0; i < 4 && !(await asked()); i++) await back();
    if (tv) {
      await page.keyboard.press('ArrowLeft');
      await sleep(150);
      ok((await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'exit-ok', `${tag}: sol ok Çık düğmesine gider`);
      await page.keyboard.press('Enter');
    } else await page.click('#exit-ok');
    await sleep(500);
    ok((await page.evaluate(() => window.__calls.filter((x) => x === 'leaveApp').length)) === 1 && !(await asked()), `${tag}: Çık uygulamadan çıkarır, pencere kapanır`);
    // arka plandan dönüşte aynı soru yeniden sorulur
    for (let i = 0; i < 4 && !(await asked()); i++) await back();
    ok(await asked(), `${tag}: uygulamaya dönünce Geri yine sorar`);
    // Geri tuşunu sayfaya "Escape" olarak ileten kumanda: pencere kapanır, sonraki basışta yine sorulur
    await page.keyboard.press('Escape');
    await sleep(500);
    ok(!(await asked()), `${tag}: Escape pencereyi kapatır`);
    for (let i = 0; i < 4 && !(await asked()); i++) {
      await page.keyboard.press('Escape');
      await sleep(500);
    }
    ok(await asked(), `${tag}: ana sayfada Escape çıkışı sorar`);
    ok(errs.length === 0, `${tag}: sayfa hatası yok ${errs.join(' | ')}`);
    await ctx.close();
  }
}

module.exports = { geriSection };

if (require.main === module) {
  (async () => {
    const { chromium } = require('playwright');
    const http = require('node:http');
    const fs = require('node:fs');
    const WWW = path.join(__dirname, '..', '..', 'www');
    const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
    const www = await new Promise((r) => {
      const s = http.createServer((req, res) => {
        let p = decodeURIComponent(req.url.split('?')[0]);
        if (p === '/') p = '/index.html';
        const f = path.join(WWW, p);
        if (!f.startsWith(WWW) || !fs.existsSync(f)) return res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
      });
      s.listen(0, '127.0.0.1', () => r(s));
    });
    const { startMock } = await import('../../mock/server.mjs');
    const mock = await startMock(0);
    const browser = await chromium.launch();
    let fails = 0;
    const ok = (c, m) => {
      console.log((c ? '  ✓ ' : '  ✗ ') + m);
      if (!c) fails++;
    };
    try {
      await geriSection({ browser, base: `http://127.0.0.1:${www.address().port}/`, mock, ok, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
    } finally {
      await browser.close();
      www.close();
      await mock.close();
    }
    console.log(fails ? `\n${fails} denetim başarısız` : '\ngeri tuşu denetimleri geçti');
    process.exit(fails ? 1 : 0);
  })();
}
