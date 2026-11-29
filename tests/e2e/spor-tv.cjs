// Spor ekranı · TV düzeni (üç sütun) uçtan uca denemesi: sol lig listesi (canlı sayaç), orta maç listesi, sağ maç paneli (kanallar), kumanda gezinmesi.
// Telefon düzeninin değişmediği de denetlenir. Tek başına: node tests/e2e/spor-tv.cjs
const path = require('node:path');
const http = require('node:http');
const fs = require('node:fs');
const { fakeEspn } = require('./sports.cjs');

const WWW = path.join(__dirname, '..', '..', 'www');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

async function sporTvSection({ browser, base, mock, ok, sleep, SHOTS }) {
  console.log('Spor · TV düzeni: üç sütun, kumanda');
  const espn = fakeEspn();
  const tvUrl = new URL('?tv=1', base).href;
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const mk = async (vp, url, esp = espn) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: false, locale: 'tr-TR' });
    await esp.install(ctx);
    await ctx.route('**://lsm-static-prod.livescore.com/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
    await page.addInitScript(() => { localStorage.setItem('iptv.pref.seen.changelog', '999'); window.__sportsBadgeGapMs = 30; });
    await page.goto(url);
    await page.waitForSelector('#f');
    // TV'de metin alanları kumandayla gezerken salt okunurdur: önce Tamam'a basılıp düzenleme açılır (run.cjs ile aynı)
    const fillTv = async (sel, val) => {
      const ro = await page.$eval(sel, (e) => e.dataset.tvRo === '1' && e.readOnly).catch(() => false);
      if (ro) {
        await page.focus(sel);
        await page.keyboard.press('Enter');
      }
      await page.fill(sel, val);
    };
    await fillTv('input[name=server]', mock.url);
    await fillTv('input[name=user]', 'u');
    await fillTv('input[name=pass]', 'p');
    await page.click('#f-go');
    await page.waitForSelector('.tile.t-live', { timeout: 15000 });
    await page.waitForFunction(() => window.__iptv.S.cat.live.length > 3, null, { timeout: 15000 });
    return { ctx, page, errs };
  };
  const text = (page, sel) => page.$$eval(sel, (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  // sağ panelin belirli bir maçı göstermesini bekler (odak → 120 ms gecikmeli çizim; yavaş makinede sabit bekleme güvenilmez)
  const sideShows = (page, re) => page.waitForFunction((src) => new RegExp(src).test((document.querySelector('#sp-side') || {}).textContent || ''), re.source, { timeout: 5000 }).then(() => true, () => false);

  // ---- TV: 1280×720
  const T = await mk({ width: 1280, height: 720 }, tvUrl);
  const t = T.page;
  // uygulamanın kendi rehber yüklemesi bittikten sonra sahte rehber yerleştirilir (yoksa geç biten yükleme onu ezer)
  await t.waitForFunction(() => { const d = window.__iptv.S.epg.data; return d && d.map && Object.keys(d.map).length > 3; }, null, { timeout: 10000 }).catch(() => {});
  await sleep(500);
  const chName = await t.evaluate(() => {
    const { S } = window.__iptv;
    const first = S.cat.live[0];
    const kick = new Date();
    kick.setHours(20, 0, 0, 0);
    S.epg.data = { map: { [first.id]: 'e2e1' }, prog: { e2e1: [[kick.getTime() - 30 * 60000, kick.getTime() + 150 * 60000, 'Süper Lig: Galatasaray - Fenerbahçe', 'Canlı yayın']] } };
    S.epg._rep = null;
    return first.name;
  });
  await t.evaluate(() => document.querySelector('.t-sport').click());
  await t.waitForSelector('.sp-tvx .sp-m', { timeout: 10000 });
  await sleep(600);

  ok(await t.isVisible('.sp-tvx .sp-c1') && await t.isVisible('.sp-tvx .sp-c2') && await t.isVisible('.sp-tvx .sp-c3'), 'TV: üç sütun görünüyor (lig listesi, maç listesi, maç paneli)');
  const box = (sel) => t.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; });
  const [b1, b2, b3] = [await box('.sp-c1'), await box('.sp-c2'), await box('.sp-c3')];
  ok(b1.r <= b2.l && b2.r <= b3.l && b1.t === b2.t && b2.t === b3.t, `TV: sütunlar yan yana ve aynı hizada (${b1.l}-${b1.r} | ${b2.l}-${b2.r} | ${b3.l}-${b3.r})`);
  ok(b3.r <= 1280 && b3.b <= 720, 'TV: sağ sütun ekran dışına taşmıyor');
  const lgs = await text(t, '#sp-lgs .sp-lgb .nm');
  ok(lgs[0] === 'Tümü' && lgs.includes('Süper Lig') && lgs.includes('Premier Lig'), 'TV: sol sütunda dikey lig listesi: ' + lgs.slice(0, 6).join(' | '));
  const lv = await t.$$eval('#sp-lgs .sp-lgb', (bs) => bs.map((b) => [b.querySelector('.nm').textContent, (b.querySelector('.lv') || {}).textContent || '']).filter((x) => x[1]));
  ok(lv.some((x) => x[0] === 'Süper Lig' && x[1] === '1') && lv.some((x) => x[0] === 'Tümü' && x[1] === '1'), 'TV: canlı maç sayacı (Süper Lig 1, Tümü 1): ' + JSON.stringify(lv));
  ok(!(await t.$('#sp-lgs .sp-lgb[data-lg="eng.1"] .lv')), 'TV: canlı maçı olmayan ligde sayaç yok');
  ok(await t.$eval('#sp-lgs .sp-lgb.on', (e) => e.dataset.lg === ''), 'TV: açılışta “Tümü” seçili');

  // sağ panel: açılışta canlı maç (Beşiktaş - Trabzonspor) seçili
  const side0 = await t.$eval('#sp-side', (e) => e.textContent.replace(/\s+/g, ' ').trim());
  ok(/Beşiktaş/.test(side0) && /Trabzonspor/.test(side0) && /1 – 0/.test(side0) && /67'/.test(side0), 'TV: sağ panel canlı maçla açılır (skor, dakika): ' + side0.slice(0, 90));
  ok(await t.$eval('.sp-m.sel', (e) => /Beşiktaş/.test(e.textContent)), 'TV: seçili maç satırı işaretli');

  // kumanda: odak bir maça gelince sağ panel o maçı gösterir; derbide rehberdeki kanal çıkar
  await t.evaluate(() => document.documentElement.classList.add('kbd'));
  await t.evaluate(() => [...document.querySelectorAll('.sp-m')].find((r) => /Galatasaray/.test(r.textContent)).focus());
  await sideShows(t, /Rehberinizde/);
  const side1 = await t.$eval('#sp-side', (e) => e.textContent.replace(/\s+/g, ' ').trim());
  ok(/Galatasaray/.test(side1) && /Fenerbahçe/.test(side1) && /20:00/.test(side1), 'TV: odak derbi satırına gelince sağ panel derbiyi gösterir: ' + side1.slice(0, 80));
  const chans = await text(t, '#sp-side .sp-sch .nm');
  ok(chans.includes(chName), 'TV: sağ panelde rehberdeki kanal listelenir: ' + chans.join(' | '));
  if (!chans.includes(chName)) console.log('    TANI', await t.evaluate(() => JSON.stringify({ side: document.querySelector('#sp-side').innerHTML.replace(/\s+/g, ' ').slice(0, 400), epg: window.__iptv.S.epg.data && window.__iptv.S.epg.data.map, now: new Date().toString(), cb: [...document.querySelectorAll('.sp-cb')].map((e) => e.title) })));
  const none = await t.evaluate(() => { const r = [...document.querySelectorAll('.sp-m')].find((x) => /Arsenal/.test(x.textContent)); r.focus(); return true; });
  await sideShows(t, /Arsenal.*bulunamadı/);
  ok(/yayın bilgisi bulunamadı/.test(await t.$eval('#sp-side', (e) => e.textContent)), 'TV: yayın bilgisi olmayan maçta “bulunamadı” notu (tahmin yok)');
  await t.evaluate(() => [...document.querySelectorAll('.sp-m')].find((r) => /Konyaspor/.test(r.textContent)).focus());
  await sideShows(t, /Maç sona erdi/);
  const side2 = await t.$eval('#sp-side', (e) => e.textContent.replace(/\s+/g, ' ').trim());
  ok(/Maç sona erdi/.test(side2) && !(await t.$('#sp-side .sp-sch')), 'TV: biten maçta kanal yok, “Maç sona erdi”');

  // kumanda: derbi satırından Sağ → sağ paneldeki kanal; Tamam → yayın açılır
  await t.evaluate(() => [...document.querySelectorAll('.sp-m')].find((r) => /Galatasaray/.test(r.textContent)).focus());
  await sideShows(t, /Rehberinizde/);
  await t.keyboard.press('ArrowRight');
  await sleep(150);
  const onCh = await t.evaluate(() => { const e = document.activeElement; return e && e.classList.contains('sp-sch') ? e.textContent.trim() : (e && (e.className || e.tagName)); });
  ok(await t.evaluate(() => document.activeElement.classList.contains('sp-sch')) && String(onCh).includes(chName), 'TV: derbi satırında Sağ tuşu odağı sağ paneldeki kanala taşır: ' + onCh);
  await t.keyboard.press('ArrowLeft');
  await sleep(150);
  ok(await t.evaluate(() => document.activeElement.classList.contains('sp-m') && /Galatasaray/.test(document.activeElement.textContent)), 'TV: sağ panelde Sol tuşu seçili maç satırına döner');
  await t.keyboard.press('ArrowLeft');
  await sleep(150);
  ok(await t.evaluate(() => document.activeElement.classList.contains('sp-lgb') && document.activeElement.classList.contains('on')), 'TV: maç satırında Sol tuşu seçili lige (sol sütun) geçer');
  await t.keyboard.press('ArrowRight');
  await sleep(150);
  ok(await t.evaluate(() => document.activeElement.classList.contains('sp-m') && document.activeElement.classList.contains('sel')), 'TV: lig listesinde Sağ tuşu seçili maça geçer');
  await t.keyboard.press('ArrowRight');
  await sleep(150);
  await t.keyboard.press('Enter');
  await sleep(800);
  ok(await t.evaluate(() => document.body.classList.contains('player-open') || document.documentElement.classList.contains('native-playing')), 'TV: kanala Tamam → yayın açılır (tek tuşla izleme)');
  await t.evaluate(() => window.history.back());
  await sleep(600);
  ok(await t.isVisible('.sp-tvx .sp-m'), 'TV: oynatıcıdan dönünce spor ekranı yerinde');

  // sağ panel sekmeleri: Skor | Olaylar | Kadro | İstatistik | Puan durumu
  const tabs = await text(t, '#sp-side .sp-stab');
  ok(tabs.join('|') === 'Skor|Olaylar|Kadro|İstatistik|Puan durumu' && await t.$eval('#sp-side .sp-stab.on', (e) => e.dataset.stab === 'skor'), 'TV: sağ panelde beş sekme, Skor seçili: ' + tabs.join(' | '));
  await t.evaluate(() => [...document.querySelectorAll('.sp-m')].find((r) => /Beşiktaş/.test(r.textContent)).focus());
  await sideShows(t, /Beşiktaş/);
  await t.click('#sp-side .sp-stab[data-stab="olay"]');
  await t.waitForFunction(() => { const e = document.querySelector('#sp-emb'); return e && !e.hidden && e.querySelector('.sd-e, .sd-note:not(:only-child), .sd-sec') && !/yükleniyor/.test(e.textContent); }, null, { timeout: 8000 }).catch(() => {});
  const emb = await t.$eval('#sp-emb', (e) => ({ hidden: e.hidden, tab: e.dataset.tab, text: e.textContent.replace(/\s+/g, ' ').trim().slice(0, 120), rows: e.querySelectorAll('.t-olay .sd-e').length, shown: [...e.querySelectorAll('.sd-sec')].filter((x) => getComputedStyle(x).display !== 'none').map((x) => x.className) }));
  await t.screenshot({ path: path.join(SHOTS, 'spor-tv-olaylar.png') });
  ok(!emb.hidden && emb.tab === 'olay' && emb.rows > 0 && emb.shown.every((c) => /t-olay/.test(c)), 'TV: Olaylar sekmesi ayrıntıyı panelin içinde gösterir (yalnız olaylar bölümü): ' + JSON.stringify(emb));
  ok(await t.$eval('#sp-sk', (e) => e.hidden) && await t.evaluate(() => document.activeElement && document.activeElement.dataset.stab === 'olay'), 'TV: sekmeye tıklayınca odak sekmede kalır, yayın bölümü gizlenir');
  await t.click('#sp-side .sp-stab[data-stab="ist"]');
  await sleep(200);
  ok(await t.$eval('#sp-emb', (e) => e.dataset.tab === 'ist' && [...e.querySelectorAll('.sd-sec')].filter((x) => getComputedStyle(x).display !== 'none').every((x) => /t-ist/.test(x.className))), 'TV: İstatistik sekmesine geçince yeniden indirmeden yalnız istatistik görünür');
  await t.click('#sp-side .sp-stab[data-stab="puan"]');
  await t.waitForFunction(() => document.querySelector('#sp-sk .sp-stb'), null, { timeout: 8000 }).catch(() => {});
  await t.screenshot({ path: path.join(SHOTS, 'spor-tv-puan.png') });
  const hi = await t.$$eval('#sp-sk .sp-stb tr.hi', (r) => r.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(hi.length >= 1 && !(await t.$eval('#sp-sk', (e) => e.hidden)) && await t.$eval('#sp-emb', (e) => e.hidden), 'TV: Puan durumu sekmesi ligin tablosunu açar, maçın takımı vurgulu: ' + hi.join(' | '));
  await t.evaluate(() => [...document.querySelectorAll('.sp-m')].find((r) => /Galatasaray/.test(r.textContent)).focus());
  await sideShows(t, /Galatasaray.*Fenerbahçe/);
  ok(await t.$eval('#sp-side .sp-stab.on', (e) => e.dataset.stab === 'puan'), 'TV: başka maça geçince seçili sekme korunur');
  await t.click('#sp-side .sp-stab[data-stab="skor"]');
  await sideShows(t, /Rehberinizde/);

  // kumanda: Tamam satırda maç ayrıntısını açar
  await t.evaluate(() => [...document.querySelectorAll('.sp-m')].find((r) => /Beşiktaş/.test(r.textContent)).focus());
  await t.keyboard.press('Enter');
  await t.waitForSelector('.sd-pg .sd-teams', { timeout: 8000 }).catch(() => {});
  ok(await t.isVisible('.sd-pg .sd-teams'), 'TV: satırda Tamam → maç ayrıntısı açılır');
  await t.evaluate(() => window.history.back());
  await sleep(500);

  // lig listesi: Sol tuşuyla sol sütuna geçilir; Süper Lig seçilince ortadaki liste süzülür
  await t.evaluate(() => document.querySelector('#sp-lgs .sp-lgb[data-lg="tur.1"]').focus());
  await t.keyboard.press('Enter');
  await sleep(900);
  ok(await t.$eval('#sp-lgs .sp-lgb.on', (e) => e.dataset.lg === 'tur.1'), 'TV: lig listesinde Tamam ile Süper Lig seçilir');
  ok(await t.$('#sp-days .sp-hafta') !== null, 'TV: lig seçilince orta sütunun üstünde hafta gezinmesi çıkar');
  ok((await text(t, '#sp-lgs .sp-lgb.on'))[0].length > 0 && await t.evaluate(() => document.activeElement.dataset.lg === 'tur.1'), 'TV: lig seçilince odak seçili ligde kalır');
  await t.screenshot({ path: path.join(SHOTS, 'spor-tv-1280.png') });
  ok(!T.errs.length, 'TV: konsol/sayfa hatası yok' + (T.errs.length ? ': ' + T.errs.join(' | ').slice(0, 200) : ''));
  await T.ctx.close();


  // ---- TV: TFF 2. Lig Beyaz/Kırmızı grup ayrı, LiveScore takım logosu
  const e2 = fakeEspn();
  e2.st.lsMode = 'data';
  const dayKey = (() => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; })();
  const lev = (eid, a, b, hh, o = {}) => ({ Eid: eid, Esd: `${dayKey}${String(hh).padStart(2, '0')}0000`, Eps: 'NS', T1: [{ Nm: a, ...(o.img ? { Img: o.img } : {}) }], T2: [{ Nm: b }] });
  e2.st.lsExtra = [
    { Sid: 'tff2w', Cnm: 'Turkey', Snm: '2nd Lig: White Group', Events: [lev('w1', 'Isparta 32 Spor', 'Kirklarelispor', 15, { img: 'enet/w1.png' })] },
    { Sid: 'tff2r', Cnm: 'Turkey', Snm: '2nd Lig: Red Group', Events: [lev('r1', 'Karaman FK', 'Bursaspor', 15)] },
  ];
  const G = await mk({ width: 1280, height: 720 }, tvUrl, e2);
  const g = G.page;
  await g.evaluate(() => document.querySelector('.t-sport').click());
  await g.waitForSelector('.sp-tvx .sp-m', { timeout: 10000 });
  await g.waitForFunction(() => [...document.querySelectorAll('#sp-lgs .sp-lgb .nm')].some((e) => /2\. Lig · Beyaz/.test(e.textContent)), null, { timeout: 8000 }).catch(() => {});
  const lgs2 = await g.$$eval('#sp-lgs .sp-lgb', (bs) => bs.map((b) => [b.querySelector('.nm').textContent, (b.querySelector('small') || {}).textContent || '']));
  ok(lgs2.some((x) => x[0] === 'Türkiye 2. Lig · Beyaz' && x[1] === '1') && lgs2.some((x) => x[0] === 'Türkiye 2. Lig · Kırmızı' && x[1] === '1') && !lgs2.some((x) => x[0] === 'Türkiye 2. Lig'), 'TV: 2. Lig Beyaz ve Kırmızı grup ayrı satırlar (her biri kendi maç sayısıyla): ' + JSON.stringify(lgs2.filter((x) => /2\. Lig/.test(x[0]))));
  await g.waitForFunction(() => [...document.querySelectorAll('.sp-m')].some((r) => /Isparta/.test(r.textContent)), null, { timeout: 8000 }).catch(() => {});
  const logoSrc = await g.evaluate(() => { const r = [...document.querySelectorAll('.sp-m')].find((x) => /Isparta/.test(x.textContent)); const i = r && r.querySelector('img'); return i ? i.getAttribute('src') : ''; });
  ok(/lsm-static-prod\.livescore\.com\/medium\/enet\/w1\.png$/.test(logoSrc), 'TV: LiveScore maçında takım logosu kaynağın rozetinden gelir: ' + logoSrc);
  await g.evaluate(() => document.querySelector('#sp-lgs .sp-lgb[data-grup="kirmizi"]').focus());
  await g.keyboard.press('Enter');
  await sleep(900);
  ok(await g.$eval('#sp-lgs .sp-lgb.on', (e) => e.dataset.lg === 'tff.2' && e.dataset.grup === 'kirmizi'), 'TV: Kırmızı Grup seçilince yalnız o satır seçili');
  await g.waitForFunction(() => [...document.querySelectorAll('.sp-m')].some((r) => /Karaman/.test(r.textContent)), null, { timeout: 8000 }).catch(() => {});
  const kr = await text(g, '.sp-m');
  ok(kr.some((x) => /Karaman/.test(x)) && !kr.some((x) => /Isparta/.test(x)), 'TV: Kırmızı Grup görünümünde Beyaz Grup maçı yok: ' + kr.join(' | ').slice(0, 120));
  await g.evaluate(() => document.querySelector('#sp-lgs .sp-lgb[data-grup="beyaz"]').focus());
  await g.keyboard.press('Enter');
  await g.waitForFunction(() => [...document.querySelectorAll('.sp-m')].some((r) => /Isparta/.test(r.textContent)), null, { timeout: 8000 }).catch(() => {});
  const by = await text(g, '.sp-m');
  ok(by.some((x) => /Isparta/.test(x)) && !by.some((x) => /Karaman/.test(x)), 'TV: Beyaz Grup görünümünde Kırmızı Grup maçı yok: ' + by.join(' | ').slice(0, 120));
  await g.screenshot({ path: path.join(SHOTS, 'spor-tv-2lig.png') });
  ok(!G.errs.length, 'TV 2. Lig: konsol/sayfa hatası yok' + (G.errs.length ? ': ' + G.errs.join(' | ').slice(0, 200) : ''));
  await G.ctx.close();

  // ---- TV: 960×540 (1080p ekranda 2× yoğunluk)
  const S = await mk({ width: 960, height: 540 }, tvUrl);
  const s = S.page;
  await s.evaluate(() => document.querySelector('.t-sport').click());
  await s.waitForSelector('.sp-tvx .sp-m', { timeout: 10000 });
  await sleep(600);
  const [c1, c2, c3] = [await s.$eval('.sp-c1', (e) => e.getBoundingClientRect()), await s.$eval('.sp-c2', (e) => e.getBoundingClientRect()), await s.$eval('.sp-c3', (e) => e.getBoundingClientRect())];
  ok(c2.width >= 300 && c3.right <= 960 && c1.right <= c2.left + 1, `TV 960 px: orta sütun ${Math.round(c2.width)} px, sağ sütun sığıyor`);
  ok(await s.evaluate(() => { const g = document.querySelector('.sp-tv3'); return document.documentElement.scrollWidth <= 960 && g.scrollWidth <= g.clientWidth + 1; }), 'TV 960 px: yatay taşma yok');
  await s.screenshot({ path: path.join(SHOTS, 'spor-tv-960.png') });
  await S.ctx.close();

  // ---- telefon: eski düzen aynen
  const P = await mk({ width: 390, height: 844 }, base);
  const p = P.page;
  await p.click('.shortcuts .t-sport');
  await p.waitForSelector('.sp-pg .sp-m', { timeout: 10000 });
  ok(!(await p.$('.sp-tvx')) && !(await p.$('.sp-tv3')) && !(await p.$('#sp-side')), 'Telefon: TV düzeni yok (üç sütun ve sağ panel çizilmez)');
  ok(await p.$('#sp-lgs.chips') !== null && await p.$('#sp-lgs .chip') !== null && !(await p.$('#sp-lgs .sp-lgb')), 'Telefon: lig çipleri yatay şerit olarak duruyor');
  await P.ctx.close();
}

module.exports = { sporTvSection };

if (require.main === module) {
  (async () => {
    const { chromium } = require('playwright');
    let fails = 0;
    const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots');
    fs.mkdirSync(SHOTS, { recursive: true });
    const { startMock } = await import('../../mock/server.mjs');
    const mock = await startMock(0);
    const www = await new Promise((r) => {
      const srv = http.createServer((req, res) => {
        let p = decodeURIComponent(req.url.split('?')[0]);
        if (p === '/') p = '/index.html';
        const f = path.join(WWW, p);
        if (!f.startsWith(WWW) || !fs.existsSync(f)) return res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
      });
      srv.listen(0, '127.0.0.1', () => r(srv));
    });
    const base = `http://127.0.0.1:${www.address().port}/`;
    const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    await sporTvSection({ browser, base, mock, ok, sleep, SHOTS });
    await browser.close();
    www.close();
    await mock.close();
    console.log(fails ? `\n${fails} denetim BAŞARISIZ` : '\nSpor TV denetimleri geçti');
    process.exit(fails ? 1 : 0);
  })().catch((e) => { console.error(e); process.exit(2); });
}
