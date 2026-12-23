// Akıcılık: uzun işler dilimlenir, TV'de sürekli çizim yapan animasyon yoktur, kumandada Tamam basılı tutulunca kutunun menüsü açılır.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSlices } from '../www/js/slices.js';
import { channelsByName, kanalHazirla } from '../www/js/sports-tv.js';
import { buildAltIndex } from '../www/js/catalog.js';
import { buildTitleIndex, addToTitleIndex } from '../www/js/cinemeta.js';
import { createFilmResolver } from '../www/js/film-lookup.js';
import { slowFrame } from '../www/js/vlist.js';

const oku = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const css = oku('www/css/app.css');
const app = oku('www/js/app.js');
const dpad = oku('www/js/dpad.js');

// Elle ilerletilen saat: later() kuyruğa alır, run() sırayla çalıştırır
function clock() {
  let t = 0;
  const q = [];
  return {
    now: () => t,
    tick: (ms) => { t += ms; },
    later: (f, ms) => q.push({ f, at: t + ms }),
    async run(max = 1000) {
      let n = 0;
      while (q.length && n++ < max) {
        q.sort((a, b) => a.at - b.at);
        const x = q.shift();
        t = Math.max(t, x.at);
        x.f();
        await Promise.resolve();
      }
      return n;
    },
  };
}

test('dilimleyici: iş parçalara bölünür, sıradakiler sırayla biter, hata veren iş kuyruğu durdurmaz', async () => {
  const c = clock();
  const slices = createSlices({ win: null, ms: 5, gap: 10, now: c.now, later: c.later });
  const log = [];
  let i = 0;
  const a = slices((until) => {
    while (i < 20) {
      i++;
      c.tick(1);
      if (c.now() > until) break;
    }
    log.push('a' + i);
    return i >= 20;
  }).then(() => log.push('a bitti'));
  const b = slices(() => { throw new Error('bozuk'); }).catch((e) => log.push(e.message));
  const d = slices(() => { log.push('d'); return true; });
  await c.run();
  await Promise.all([a, b, d]);
  assert.ok(log.filter((x) => /^a\d/.test(x)).length >= 3, 'tek seferde bitmemeli: ' + log.join());
  assert.ok(log.indexOf('d') > log.indexOf('a20'));
  assert.ok(log.includes('bozuk'));
});

test('dilimleyici: tuşa yeni basıldıysa bekler', async () => {
  const c = clock();
  const h = {};
  const slices = createSlices({ win: { addEventListener: (ev, f) => { h[ev] = f; } }, ms: 5, gap: 10, quiet: 350, now: c.now, later: c.later });
  h.keydown();
  let at = -1;
  const p = slices(() => { at = c.now(); return true; });
  await c.run();
  await p;
  assert.ok(at >= 350, 'gezinirken arka plan işi çalışmamalı: ' + at);
});

test('kanal araması: bellekten gelen sonuç aynıdır, liste değişince yeniden aranır, sonuç dizisi paylaşılmaz', () => {
  const items = ['TR: TRT 1 HD', 'TIVIBUSPOR 1', 'Tivibu Spor 2 FHD', 'S SPORT PLUS', 'S Sport HD', 'BEIN SPORTS 1 4K', 'b**N SP*RTS 1', 'FR: BEIN SPORTS 1', 'TR: SPORTS TV FHD', 'Kanal D', 'ATV Avrupa', 'atv'].map((name, i) => ({ id: 'x' + i, name }));
  const names = (n) => channelsByName(items, [n]).map((x) => x.name);
  assert.deepEqual(names('TRT 1'), ['TR: TRT 1 HD']);
  assert.deepEqual(names('Tivibu Spor 1'), ['TIVIBUSPOR 1']);
  assert.deepEqual(names('S Sport'), ['S Sport HD']);
  assert.deepEqual(names('Bein Sports 1'), ['BEIN SPORTS 1 4K', 'b**N SP*RTS 1']);
  const r = channelsByName(items, ['ATV']);
  r.length = 0;
  assert.ok(channelsByName(items, ['ATV']).length > 0, 'çağıranın değiştirdiği dizi belleği bozmamalı');
  items.push({ id: 'y', name: 'Show TV' });
  assert.deepEqual(names('Show TV'), ['Show TV'], 'liste uzayınca eski sonuç kullanılmaz');
});

test('dizinler parça parça kurulunca da tek seferdekiyle aynıdır', () => {
  const live = Array.from({ length: 300 }, (_, i) => ({ id: i, name: `Kanal ${i % 120} ${i % 2 ? 'HD' : 'FHD'}` }));
  const st = { i: 0, m: new Map() };
  let turns = 0;
  let ix = null;
  while (!ix && turns++ < 100) ix = buildAltIndex(live, st, 0);
  assert.ok(turns > 3);
  assert.deepEqual([...ix.keys()], [...buildAltIndex(live).keys()]);
  const films = [{ name: 'Katiller Devri (Jianyu)' }, { name: 'Corpse Bride - Ölü Gelin 2005' }, { name: 'Dilberay' }];
  const m = new Map();
  for (const f of films) addToTitleIndex(m, f);
  assert.deepEqual([...m.keys()], [...buildTitleIndex(films).keys()]);
  const w = { i: 0 };
  while (!kanalHazirla(live, w, 0));
  assert.equal(w.i, live.length);
});

test('film araması: kütüphane dizini hazır değilken ağa gidilmez, hazır olunca ekran yenilenir', async () => {
  let ready = false;
  const asked = [];
  let drawn = 0;
  const r = createFilmResolver({ net: {}, ready: () => ready, lookup: async ({ title }) => { asked.push(title); return 'film'; } });
  r.request(['Dilberay'], () => { drawn++; });
  await new Promise((res) => setTimeout(res, 5));
  assert.deepEqual(asked, []);
  ready = true;
  r.refresh();
  await new Promise((res) => setTimeout(res, 300));
  assert.equal(drawn, 1);
  r.request(['Dilberay']);
  await new Promise((res) => setTimeout(res, 5));
  assert.deepEqual(asked, ['Dilberay']);
  r.stop();
});

test('kaydırma: kare yetişmiyorsa animasyon sürdürülmez', () => {
  assert.equal(slowFrame(0, 500), false, 'ilk karede karar verilmez');
  assert.equal(slowFrame(100, 116), false);
  assert.equal(slowFrame(100, 160), true);
});

test("TV'de odak ve vitrin sürekli çizim yaptırmaz; \"Tam animasyon\" seçilirse parlama kalır", () => {
  assert.match(css, /html\.tv:not\(\[data-motion="full"\]\)\.kbd :focus, html\.tv:not\(\[data-motion="full"\]\)\.kbd :focus::after \{ animation: none !important; \}/);
  assert.match(css, /html\.tv:not\(\[data-motion="full"\]\)\.kbd \.tile:focus,[^{]*\.card:focus,[^{]*\{ box-shadow: 0 0 0 1px var\(--ring-edge\), 0 0 0 3px var\(--ring\)/, 'halka görünür kalmalı');
  assert.match(css, /html\.tv:not\(\[data-motion="full"\]\) #hero-bg,[^{]*\{ transition: none; \}/);
  assert.match(app, /choice === 'auto' \? \(root\.classList\.contains\('tv'\) \? 'off' : lowPower \? 'light' : 'full'\) : choice/);
  assert.match(css, /#hero-bg i\.baked:not\(\.poster\), #hero-bg i\.baked\.poster, #hero-bg canvas\.glow\.baked \{ -webkit-mask-image: none; mask-image: none; \}/);
  assert.match(app, /if \(!isTvUi\(\) \|\| tmOn\(\) \|\| !window\.createImageBitmap\) return null;/);
});

test('kumanda: Tamam basılı tutulunca kutunun menüsü, kısa basışta bırakınca açılır; betikle gelen Tamam beklemez', () => {
  assert.match(dpad, /if \(!e\.isTrusted\) return;/);
  assert.match(dpad, /if \(hold\) \{\n\s+e\.preventDefault\(\);\n\s+e\.stopImmediatePropagation\(\);/, 'basılıyken gelen tekrarlar açılan menüye geçmez');
  assert.match(dpad, /key: 'ContextMenu', bubbles: true, cancelable: true/);
  assert.match(app, /canHold: \(el\) => \(!!el\.closest\('\[data-lp\]'\)/);
  for (const f of ['www/js/shelves.js', 'www/js/vlist.js']) {
    assert.match(oku(f), /el\.dataset\.lp = ''/);
    assert.match(oku(f), /delete this\.el\.dataset\.lp/, f + ': liste kapanınca işaret kalkar');
  }
});
