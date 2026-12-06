// Arama > Tümü: adı yazılan oyuncu/yönetmenler de en üstte "Oyuncular" bölümünde çıkar (Oyuncu sekmesine geçmeden); en çok 3 kişi, fazlası "tamamını göster" ile Oyuncu sekmesinde.
// Tek başına: node tests/e2e/arama-oyuncu.cjs; run.cjs sonunda da çağrılır.
const path = require('node:path');

async function aramaOyuncuSection({ browser, base, mock, ok, sleep }) {
  console.log('arama: Tümü sekmesinde oyuncular');
  const CORS = { 'access-control-allow-origin': '*' };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, locale: 'tr-TR' });
  // Wikidata: "kanal" ve "usta" yazılınca dört oyuncu döner (en çok üçü Tümü'nde görünür); diğer her şey (fotoğraf araması dahil) boş
  const OYUNCULAR = ['Kanal Usta', 'Kanal Ustabaşı', 'Kanal Ustaoğlu', 'Kanal Ustalı'].map((label, i) => ({ id: 'Q' + (9001 + i), label, description: 'Turkish actor' }));
  let aramaSay = 0;
  await ctx.route((u) => u.hostname === 'www.wikidata.org', (r) => {
    const u = new URL(r.request().url());
    const aranan = u.searchParams.get('search') || '';
    if (u.searchParams.get('action') === 'wbsearchentities') aramaSay++;
    const body = u.searchParams.get('action') === 'wbsearchentities' && /kanal|usta/i.test(aranan) ? { search: OYUNCULAR } : { search: [], entities: {}, query: { search: [] } };
    return r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('iptv.pref.seen.changelog', '999'));
  await page.goto(base);
  await page.waitForSelector('#f');
  await page.click('.sheet [data-close]');
  await page.waitForSelector('#ob-add');
  await page.click('#ob-add');
  await page.click('#f-type [data-t=m3u]');
  await page.fill('input[name=url]', mock.url + '/list.m3u');
  await page.fill('input[name=name]', 'Deneme M3U');
  await page.click('#f-go');
  await page.waitForSelector('#h-search', { timeout: 15000 });
  await page.waitForFunction(() => window.__iptv && window.__iptv.S.source && window.__iptv.S.cat.live.length > 100, null, { timeout: 15000 });
  await page.click('#h-search');
  await page.waitForSelector('#gs-q');

  // 1) Tümü: kanal sonuçlarının yanında en üstte Oyuncular bölümü, en çok üç kişi + "tamamını göster"
  await page.fill('#gs-q', 'kanal');
  await page.waitForSelector('#gs-res .gs-ppl', { timeout: 8000 });
  const bas = await page.$$eval('#gs-res .sect', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(/^Oyuncu ve yönetmenler\s*4$/.test(bas[0]), 'Tümü: oyuncular bölümü en üstte, sayısı 4: ' + bas.join(' | '));
  ok((await page.$$('#gs-res .gs-ppl')).length === 3, 'Tümü: en çok üç oyuncu gösterilir');
  ok((await page.textContent('#gs-res [data-more=person]')).includes('4 oyuncunun tamamını göster'), 'Tümü: dördüncü oyuncu için "tamamını göster" düğmesi');
  ok((await page.$$('#gs-res .list-item[data-k=live]')).length > 0, 'Tümü: canlı kanal sonuçları da yerinde');
  const adlar = await page.$$eval('#gs-res .gs-ppl .t', (e) => e.map((x) => x.firstChild.textContent));
  ok(adlar.join() === 'Kanal Usta,Kanal Ustabaşı,Kanal Ustaoğlu', 'Tümü: oyuncu adları sırasıyla: ' + adlar.join());
  await page.screenshot({ path: path.join(process.env.SHOTS || '/tmp', '90-arama-tumu-oyuncu.png') });

  // 2) aynı sorgu yeniden çizilince (kaynak kapsamı vb.) yeniden aranmaz
  const once = aramaSay;
  await page.fill('#gs-q', 'kanal');
  await sleep(700);
  ok(aramaSay === once, 'aynı sorgu için oyuncular yeniden aranmadı');

  // 3) "tamamını göster": Oyuncu sekmesine geçer, dört oyuncu listelenir
  await page.click('#gs-res [data-more=person]');
  await page.waitForFunction(() => document.querySelectorAll('#gs-res .gs-ppl').length === 4, null, { timeout: 5000 });
  ok(await page.$eval('#gs-kind [data-k=person]', (b) => b.classList.contains('on')), 'Oyuncu sekmesi seçili');
  ok((await page.$eval('#gs-q', (i) => i.placeholder)).includes('Oyuncu'), 'arama kutusu ipucu oyuncu aramasına döndü');
  ok((await page.$$('#gs-res .list-item[data-k=live]')).length === 0, 'Oyuncu sekmesinde kanal sonucu yok');

  // 4) Tümü'ne dönünce oyuncular yine en üstte
  await page.click('#gs-kind [data-k=all]');
  await page.waitForSelector('#gs-res .gs-ppl', { timeout: 5000 });
  ok((await page.$$('#gs-res .gs-ppl')).length === 3, 'Tümü\'ne dönünce oyuncular yine görünür');

  // 5) kanal bulunamayan ama oyuncu bulunan sorguda "Sonuç yok" kalkar, yalnız oyuncular görünür
  await page.fill('#gs-q', 'ustaxyz');
  await page.waitForSelector('#gs-res .gs-ppl', { timeout: 8000 });
  ok(!/Sonuç yok/.test(await page.textContent('#gs-res')), 'yalnız oyuncu bulunduğunda "Sonuç yok" gösterilmez');

  // 6) hiçbir şey bulunamayan sorguda "Sonuç yok" kalır, oyuncu bölümü boş
  await page.fill('#gs-q', 'qqqqzz');
  await page.waitForFunction(() => /Sonuç yok/.test(document.querySelector('#gs-res').textContent), null, { timeout: 5000 });
  await sleep(700);
  ok(/Sonuç yok/.test(await page.textContent('#gs-res')) && (await page.$$('#gs-res .gs-ppl')).length === 0, 'eşleşme yoksa "Sonuç yok" ve oyuncu bölümü yok');

  // 7) bir oyuncuya dokunmak oyuncu sayfasını (ya da Pro sayfasını) açar; arama sayfası bozulmaz
  await page.fill('#gs-q', 'kanal');
  await page.waitForSelector('#gs-res .gs-ppl', { timeout: 8000 });
  await page.click('#gs-res .gs-ppl:first-of-type');
  await sleep(500);
  ok(errs.length === 0, 'sayfa hatası yok' + (errs.length ? ': ' + errs[0] : ''));
  await ctx.close();
}

module.exports = { aramaOyuncuSection };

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
    const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    let fails = 0;
    const ok = (c, m) => {
      console.log((c ? '  ✓ ' : '  ✗ ') + m);
      if (!c) fails++;
    };
    try {
      await aramaOyuncuSection({ browser, base: `http://127.0.0.1:${www.address().port}/`, mock, ok, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
    } finally {
      await browser.close();
      www.close();
      await mock.close();
    }
    console.log(fails ? `\n${fails} denetim başarısız` : '\narama-oyuncu denetimleri geçti');
    process.exit(fails ? 1 : 0);
  })();
}
