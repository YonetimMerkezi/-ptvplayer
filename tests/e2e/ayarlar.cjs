// Ayarlar › Arayüz ve görünüm: tasarım ayarlarının hepsi burada, düzene göre gereksiz satır yok, seçimler hemen uygulanır, kumandada odak kaybolmaz.
// Tek başına: node tests/e2e/ayarlar.cjs; run.cjs sonunda da çağrılır.
const path = require('node:path');

async function ayarlarSection({ browser, base, mock, ok, sleep }) {
  console.log('ayarlar: Arayüz ve görünüm sayfası');
  const open = async (viewport, tv, prefs = {}) => {
    const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    await page.addInitScript((p) => {
      localStorage.setItem('iptv.pref.seen.changelog', '9999');
      localStorage.setItem('iptv.pref.tip.hold', '3');
      if (sessionStorage.getItem('hazir')) return;
      sessionStorage.setItem('hazir', '1');
      for (const [k, v] of Object.entries(p)) localStorage.setItem('iptv.pref.' + k, JSON.stringify(v));
    }, prefs);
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
    await page.waitForFunction(() => window.__iptv && window.__iptv.S.source && !window.__iptv.S.loading, null, { timeout: 20000 });
    await sleep(1200);
    await page.evaluate(() => document.querySelector('#rail:not([hidden]) [data-rail="sources"], #tabs [data-tab="sources"]').click());
    await page.waitForSelector('.set-tile[data-set=ui]', { timeout: 8000 });
    return { ctx, page, errs };
  };
  const pref = (page, k) => page.evaluate((x) => JSON.parse(localStorage.getItem('iptv.pref.' + x)), k);
  const has = async (page, sel) => !!(await page.$(sel));
  {
    const { ctx, page, errs } = await open({ width: 390, height: 844 }, false, { 'set.lite': 'on', 'set.mvView': 'auto' });
    ok((await pref(page, 'motion.profile')) === 'off' && (await pref(page, 'set.lite')) === null && (await page.evaluate(() => document.documentElement.dataset.lite === '1')), 'eski "Hafif mod: Açık" yeni seçime taşındı, etkisi sürüyor');
    await page.click('.set-tile[data-set=general]');
    await sleep(400);
    ok(!(await has(page, '#sheets [data-k=newUi], #sheets #g-tv, #sheets #g-mv, #sheets #ui-fs, #sheets #motion-profile')), 'Genel ayarlar’da tasarım ayarı yok');
    await page.keyboard.press('Escape');
    await sleep(400);
    await page.click('.set-tile[data-set=ui]');
    await page.waitForSelector('#ui-all #g-mv');
    ok((await page.inputValue('#g-mv')) === 'rows', 'eski "Otomatik" film ekranı: Vitrinli satırlar seçili');
    await page.selectOption('#motion-profile', 'full');
    ok(await page.evaluate(() => !document.documentElement.dataset.lite && document.documentElement.dataset.motion === 'full'), 'Tam: gölge ve geçişler açıldı');
    await page.selectOption('#ui-hms', '0');
    ok((await pref(page, 'set.heroRotate')) === false, 'Vitrin dönüşü: Kapalı');
    await page.click('[data-ui-choice=classic]');
    await sleep(400);
    ok((await pref(page, 'set.newUi')) === false && (await has(page, '[data-k=numbers]')) && !(await has(page, '#ui-hms')), 'Klasik: kanal numaraları var, vitrin dönüşü yok');
    await page.click('[data-ui-choice=tm]');
    await sleep(400);
    ok((await pref(page, 'set.tmUi')) === true && !(await has(page, '#g-mv, #g-rcap, [data-k=numbers]')), 'TiviMate tarzı: işe yaramayan satırlar yok');
    // gerçek dokunuşla: tema sayfası pencerenin üstünde açılır, seçim uygulanır, geri dönünce pencere durur
    await page.click('#ui-theme');
    await sleep(500);
    const pick = await page.evaluate(() => [...document.querySelectorAll('[data-theme-choice]:not(.on):not(.locked)')][0].dataset.themeChoice);
    await page.click(`[data-theme-choice="${pick}"]`, { timeout: 4000 }).catch(() => {});
    ok(JSON.stringify(await pref(page, 'set.theme')).includes(pick), `Uygulama teması › Değiştir: sayfa üstte açıldı, dokunulan tema uygulandı (${pick})`);
    await page.click('.theme-picker-page [data-close]');
    await sleep(400);
    ok((await page.$('.theme-picker-page')) === null && (await has(page, '#ui-all')), 'tema sayfasından geri dönünce Arayüz ve görünüm açık');
    await page.keyboard.press('Escape');
    await sleep(400);
    // bütün ayar pencerelerindeki düğmeler: açılan her pencere ya da sayfa görünür olmalı, bir öncekinin arkasında kalmamalı
    const layers = () => page.evaluate(() => document.querySelectorAll('#sheets > :not(.is-closing)').length);
    const hidden = [];
    let opened = 0;
    for (const set of ['ui', 'general', 'player', 'epg', 'auto', 'profiles', 'kid', 'plans']) {
      const count = async () => {
        await page.evaluate((k) => document.querySelector(`.set-tile[data-set="${k}"]`).click(), set);
        await sleep(350);
        return page.evaluate(() => { const l = [...document.querySelectorAll('#sheets > :not(.is-closing)')].pop(); return l ? l.querySelectorAll('button.btn, .row, .chk + button').length : 0; });
      };
      const shut = async () => {
        for (let i = 0; i < 6 && (await layers()); i++) {
          await page.keyboard.press('Escape');
          await sleep(280);
        }
      };
      const n = Math.min(await count(), 14);
      await shut();
      for (let i = 0; i < n; i++) {
        await count();
        const before = await layers();
        const name = await page.evaluate((x) => {
          const b = [...document.querySelectorAll('#sheets > :not(.is-closing)')].pop().querySelectorAll('button.btn, .row, .chk + button')[x];
          const t = b ? (b.textContent || '').trim() : '';
          if (!b || /sil|temizle|sıfırla|kaldır|gönder|geri yükle|yenile/i.test(t)) return '';
          b.click();
          return t || '?';
        }, i);
        await sleep(400);
        if (name && (await layers()) > before) {
          opened++;
          const top = await page.evaluate(() => {
            const l = [...document.querySelectorAll('#sheets > :not(.is-closing)')].pop();
            const r = (l.querySelector('.sheet') || l).getBoundingClientRect();
            return [0.15, 0.5, 0.85].every((f) => { const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * f); return e && l.contains(e); });
          });
          if (!top) hidden.push(`${set} › ${name}`);
        }
        await shut();
      }
    }
    ok(opened > 5 && !hidden.length, `ayarlardan açılan ${opened} pencere/sayfanın hepsi üstte; arkada kalan: ${hidden.join(', ') || 'yok'}`);
    ok(errs.length === 0, 'telefon: sayfa hatası yok ' + errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page, errs } = await open({ width: 960, height: 540 }, true);
    const foc = () => page.evaluate(() => { const a = document.activeElement; return a.id || a.dataset.k || a.dataset.uiChoice || a.dataset.set || a.className; });
    await page.focus('.set-tile[data-set=ui]');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.set-pg #ui-ring');
    await sleep(400);
    const want = await page.evaluate(() => [...document.querySelectorAll('#ui-all select, #ui-all .chk, #ui-all .btn')].map((e) => e.id || e.dataset.k));
    const seen = new Set();
    for (let i = 0; i < want.length + 10; i++) {
      seen.add(await foc());
      await page.keyboard.press('ArrowDown');
      await sleep(60);
    }
    ok(want.includes('newUiHideHome') && want.every((x) => seen.has(x)), 'TV: aşağı ok bütün satırlara uğradı; eksik: ' + (want.filter((x) => !seen.has(x)).join() || 'yok'));
    await page.focus('[data-ui-choice=tm]');
    await page.keyboard.press('Enter');
    await sleep(800);
    ok((await foc()) === 'tm', 'TV: düzen seçilince odak kartta kaldı');
    await page.keyboard.press('Escape');
    await sleep(700);
    ok((await foc()) === 'ui', 'TV: geri dönünce odak Arayüz ve görünüm kutusunda');
    ok(errs.length === 0, 'TV: sayfa hatası yok ' + errs.join(' | '));
    await ctx.close();
  }
}

module.exports = { ayarlarSection };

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
      await ayarlarSection({ browser, base: `http://127.0.0.1:${www.address().port}/`, mock, ok, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
    } finally {
      await browser.close();
      www.close();
      await mock.close();
    }
    console.log(fails ? `\n${fails} denetim başarısız` : '\nayarlar denetimleri geçti');
    process.exit(fails ? 1 : 0);
  })();
}
