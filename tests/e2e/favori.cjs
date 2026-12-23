// Kumandayla favori denemesi: kanal, film ve dizi kutusunda Tamam basılı tutulunca seçenekler açılır, "Favorilere ekle" ile eklenir; kısa basış eskisi gibi açar.
// Yeni arayüz ve TiviMate tarzı ayrı ayrı. Tek başına: node tests/e2e/favori.cjs; run.cjs sonunda da çağrılır.
const path = require('node:path');

async function favoriSection({ browser, base, mock, ok, sleep }) {
  console.log('favori: TV kumandasıyla kanal, film ve dizi ekleme');
  for (const tm of [false, true]) {
    const tag = tm ? 'TiviMate tarzı' : 'yeni arayüz';
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    await page.addInitScript((on) => {
      localStorage.setItem('iptv.pref.seen.changelog', '9999');
      localStorage.setItem('iptv.pref.set.autoPreview', 'false');
      if (on) localStorage.setItem('iptv.pref.set.tmUi', 'true');
    }, tm);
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
    await sleep(1200);
    // Kumanda Tamam'ı basılı tutunca Android tekrar tuşları gönderir; bırakınca keyup gelir
    const hold = async (ms = 800) => {
      for (let t = 0; t < ms; t += 60) {
        await page.keyboard.down('Enter');
        await sleep(60);
      }
      const opened = await page.evaluate(() => !!document.querySelector('.sheet-back:not(.is-closing) [data-a="fav"]'));
      await page.keyboard.up('Enter');
      await sleep(250);
      return opened;
    };
    const favs = () => page.evaluate(() => Object.keys(localStorage).filter((k) => /^iptv\.fav\./.test(k)).flatMap((k) => JSON.parse(localStorage.getItem(k))).map((f) => f.kind).sort().join());
    const go = async (tab) => {
      await page.evaluate((t) => document.querySelector(`#rail [data-rail="${t}"]`).click(), tab);
      await sleep(1100);
    };
    const focusItem = (tab) => page.evaluate(([t, on]) => {
      const el = on && t === 'live' ? document.querySelector('#tm-guide .tl-ch') : document.querySelector(on ? '#list [data-i="1"]' : '#list [data-r="1"][data-c="1"], #list [data-r="0"][data-c="1"]');
      el.focus();
      return el.className;
    }, [tab, tm]);
    const place = () => page.evaluate(() => {
      const a = document.activeElement;
      const t = a.querySelector('.cap, .lc-cap b, .tl-name b');
      return { row: a.closest('.sh-row') ? a.closest('.sh-row').querySelector('.sh-t span').textContent : '', name: ((t || a).textContent || '').trim(), inApp: document.querySelector('#app').contains(a), cls: a.className };
    });
    let want = '';
    for (const [tab, kind] of [['live', 'live'], ['movies', 'movie'], ['series', 'series']]) {
      await go(tab);
      await focusItem(tab);
      await sleep(200);
      const before = await place();
      ok(await hold(), `${tag} · ${tab}: Tamam basılı tutulunca seçenekler açıldı`);
      ok(await page.evaluate(() => /Favorilere ekle/.test(document.activeElement.textContent)), `${tag} · ${tab}: odak "Favorilere ekle"de, tuş tekrarı ona basmadı`);
      await page.keyboard.press('Enter');
      await sleep(700);
      want = [...want.split(',').filter(Boolean), kind].sort().join();
      ok((await favs()) === want, `${tag} · ${tab}: favorilere eklendi (${await favs()})`);
      const after = await place();
      ok(after.inApp && after.name === before.name && after.row === before.row, `${tag} · ${tab}: odak aynı kutuda kaldı (${before.row}/${before.name} → ${after.row}/${after.name} ${after.cls})`);
      const cat = await page.evaluate((on) => (on ? !!document.querySelector('.tm-cat[data-tmcat="__fav"]') : [...document.querySelectorAll('.sh-t span')].some((x) => x.textContent === 'Favoriler')), tm);
      if (!tm) await page.evaluate(() => { document.querySelector('#list').scrollTop = 0; });
      await sleep(200);
      ok(cat || (await page.evaluate(() => [...document.querySelectorAll('.sh-t span')].some((x) => x.textContent === 'Favoriler'))), `${tag} · ${tab}: "Favoriler" ${tm ? 'kategorisi' : 'satırı'} göründü`);
    }
    // kısa basış: film ayrıntısı açılır
    await go('movies');
    await focusItem('movies');
    await page.keyboard.down('Enter');
    await sleep(90);
    ok(!(await page.evaluate(() => document.querySelector('#sheets > .pg, #sheets > .sheet-back'))), `${tag}: tuş basılıyken henüz açılmadı`);
    await page.keyboard.up('Enter');
    await sleep(900);
    ok(await page.evaluate(() => !!document.querySelector('#mv-fav')), `${tag}: kısa basış film ayrıntısını açtı`);
    await page.keyboard.press('Escape');
    await sleep(500);
    // Favoriler'den çıkarma: son film favorisi de çıkınca satır/kategori kalkar, odak kaybolmaz
    await page.evaluate((on) => {
      if (on) document.querySelector('.tm-cat[data-tmcat="__fav"]').click();
      else {
        document.querySelector('#list').scrollTop = 0;
      }
    }, tm);
    await sleep(500);
    await page.evaluate((on) => {
      const row = [...document.querySelectorAll('.sh-row')].find((r) => r.querySelector('.sh-t span').textContent === 'Favoriler');
      (on ? document.querySelector('#list [data-i="0"]') : row.querySelector('[data-c="0"]')).focus();
    }, tm);
    await sleep(200);
    ok(await hold(), `${tag}: favoride seçenekler açıldı`);
    ok(await page.evaluate(() => /Favorilerden çıkar/.test(document.activeElement.textContent)), `${tag}: "Favorilerden çıkar" sunuldu`);
    await page.keyboard.press('Enter');
    await sleep(700);
    const end = await place();
    ok((await favs()) === 'live,series' && end.inApp, `${tag}: favoriden çıktı, odak listede (${await favs()} · ${end.cls})`);
    // ana sayfadaki kutu ve menü tuşu
    await go('home');
    const homeCard = await page.evaluate(() => { const c = document.querySelector('#view .card[data-hk="movie"]'); if (c) c.focus(); return !!c; });
    if (homeCard) {
      ok(await hold(), `${tag} · ana sayfa: film kutusunda seçenekler açıldı`);
      await page.keyboard.press('Enter');
      await sleep(600);
      ok(await page.evaluate(() => !!document.querySelector('#view .card[data-hk="movie"] .fav')), `${tag} · ana sayfa: kutuda yıldız göründü`);
    }
    ok(errs.length === 0, `${tag}: sayfa hatası yok ${errs.join(' | ')}`);
    if (process.env.FAV_PNG) await page.screenshot({ path: `${process.env.FAV_PNG}-${tm ? 'tm' : 'nui'}.png` });
    await ctx.close();
  }
}

module.exports = { favoriSection };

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
      await favoriSection({ browser, base: `http://127.0.0.1:${www.address().port}/`, mock, ok, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
    } finally {
      await browser.close();
      www.close();
      await mock.close();
    }
    console.log(fails ? `\n${fails} denetim başarısız` : '\nfavori denetimleri geçti');
    process.exit(fails ? 1 : 0);
  })();
}
