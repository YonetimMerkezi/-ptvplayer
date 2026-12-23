// Android TV'nin kendi ana ekranındaki satırlar: favoriye eklenen kanal, film ve dizi kendi satırına düşer; yeni satırın onayı bir kez, oynatıcı kapalıyken istenir.
// Android eklentisi taklit edilir (gönderilen satırlar window.__rows'ta). Tek başına: node tests/e2e/tvana.cjs; run.cjs sonunda da çağrılır.
const path = require('node:path');

function nativeInit() {
  localStorage.setItem('iptv.pref.seen.changelog', '9999');
  localStorage.setItem('iptv.pref.tip.hold', '3');
  localStorage.setItem('iptv.pref.set.autoPreview', 'false');
  window.__asked = 0;
  const plugin = {
    download: async ({ url }) => {
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return { path: '', size: 1, text: await r.text() };
    },
    setTvMode: async () => {},
    isTv: async () => ({ tv: true }),
    planLaunch: async () => ({ uri: sessionStorage.getItem('launch') || '' }),
    tvSyncWatchNext: async (a) => ({ count: a.items.length }),
    tvSyncChannels: async (a) => {
      window.__rows = Object.fromEntries(a.rows.map((r) => [r.key, r]));
      return { count: 1 };
    },
    tvRequestChannels: async () => {
      window.__asked++;
      return { asked: 1 };
    },
  };
  window.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'android',
    convertFileSrc: (p) => p,
    nativePromise: (name, method, o) => (name === 'IptvPlayer' && plugin[method] ? plugin[method](o || {}) : Promise.reject(new Error('yok: ' + method))),
    addListener: () => ({ remove: async () => {} }),
  };
}

async function tvanaSection({ browser, base, mock, ok, sleep }) {
  console.log('tv ana ekranı: favori satırları');
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.addInitScript(nativeInit);
  await page.goto(new URL('?tv=1', base).href);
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
  await sleep(6000);
  const rows = () => page.evaluate(() => Object.fromEntries(Object.entries(window.__rows || {}).map(([k, r]) => [k, { title: r.title, items: r.items.map((i) => ({ t: i.title, u: i.uri })) }])));
  const asked = () => page.evaluate(() => window.__asked);
  let r = await rows();
  ok(r.favMovies && r.favMovies.items.length === 0 && r.favSeries.items.length === 0 && r.live.items.length === 0, 'favori yokken favori satırları boş');
  const first = await asked();
  const hold = async () => {
    for (let t = 0; t < 800; t += 60) {
      await page.keyboard.down('Enter');
      await sleep(60);
    }
    await page.keyboard.up('Enter');
    await sleep(250);
    await page.keyboard.press('Enter');
    await sleep(500);
  };
  const favAt = async (tab, c) => {
    await page.evaluate((t) => document.querySelector(`#rail [data-rail="${t}"]`).click(), tab);
    await sleep(1100);
    const name = await page.evaluate((n) => {
      const rowsEl = [...document.querySelectorAll('.sh-row')].filter((x) => x.querySelector('.sh-t span').textContent !== 'Favoriler');
      const el = rowsEl.map((x) => x.querySelector(`[data-c="${n}"]`)).find(Boolean);
      el.focus();
      return ((el.querySelector('.cap, .lc-cap b') || el).textContent || '').trim();
    }, c);
    await hold();
    return name;
  };
  for (const [tab, key, title, kind] of [['live', 'live', 'Favori kanallar', 'kind=live'], ['movies', 'favMovies', 'Favori filmler', 'kind=movie'], ['series', 'favSeries', 'Favori diziler', 'kind=series']]) {
    await favAt(tab, 0);
    await sleep(3000);
    r = await rows();
    ok(r[key].title === title && r[key].items.length === 1 && r[key].items[0].u.includes(kind), `${tab}: favori "${title}" satırına düştü (${r[key].items.map((x) => x.t).join()})`);
  }
  ok((await asked()) > first, 'favori eklenince yeni satır için sistem onayı istendi');
  const old = r.favMovies.items[0].t;
  await favAt('movies', 1);
  await sleep(3000);
  r = await rows();
  ok(r.favMovies.items.length === 2 && r.favMovies.items[1].t === old, `son eklenen film başta (${r.favMovies.items.map((x) => x.t).join(' · ')})`);
  const n = await asked();
  await favAt('movies', 1);
  await sleep(3000);
  r = await rows();
  ok(r.favMovies.items.length === 1 && r.favMovies.items[0].t === old, 'favoriden çıkarılan film satırdan da kalktı');
  ok((await asked()) === n, 'favoriden çıkarınca onay istenmez');
  // ana ekrandaki karttan açılış
  await page.evaluate((u) => sessionStorage.setItem('launch', u), r.favSeries.items[0].u);
  await page.reload();
  await page.waitForSelector('#sheets .pg', { timeout: 20000 });
  await sleep(800);
  ok(await page.evaluate((t) => document.querySelector('#sheets .pg').textContent.includes(t), r.favSeries.items[0].t), `favori dizi kartı ayrıntı sayfasını açtı (${r.favSeries.items[0].t})`);
  ok(errs.length === 0, 'sayfa hatası yok ' + errs.join(' | '));
  await ctx.close();
}

module.exports = { tvanaSection };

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
      await tvanaSection({ browser, base: `http://127.0.0.1:${www.address().port}/`, mock, ok, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
    } finally {
      await browser.close();
      www.close();
      await mock.close();
    }
    console.log(fails ? `\n${fails} denetim başarısız` : '\ntv ana ekranı denetimleri geçti');
    process.exit(fails ? 1 : 0);
  })();
}
