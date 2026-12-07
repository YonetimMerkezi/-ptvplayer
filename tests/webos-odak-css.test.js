// webOS odak stili: yalnız CSS (JS katmanı, rAF döngüsü, sürekli animasyon yok); .on ve .hv aynı görünür. Büyüyen öğeler sabit çerçeve, satırlar ve sekmeler çerçevesiz yumuşak ışık taşır.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const oku = (y) => readFileSync(new URL('../' + y, import.meta.url), 'utf8');
const css = oku('webos/css/tv.css');

test('eski JS odak katmanı (odak.js, #odak, dolanan ışıklar) kalktı', () => {
  assert.equal(existsSync(new URL('../webos/src/odak.js', import.meta.url)), false);
  assert.doesNotMatch(oku('webos/src/app.js'), /odakKur|odak\.js/);
  assert.doesNotMatch(css, /#odak\b|isik-dolan/);
});

test('odak: öğeler keskin sabit çerçeve taşır; büyütme, animasyon, geçiş, gradyan vurgu, saydam afiş ve bulanık gölge yok (eski TV\'lerde her karede yeniden boyama tuşları geciktiriyordu)', () => {
  assert.doesNotMatch(css, /scale\(/, 'odakta büyütme yok');
  assert.doesNotMatch(css, /blur|drop-shadow|mask-image|background-attachment/);
  assert.doesNotMatch(css, /linear-gradient\(to right, rgba\(255, 255, 255/, 'satır vurgusu gradyan değil');
  assert.doesNotMatch(css, /\.pr \{[^}]*opacity|\.grid \.poster \{[^}]*opacity/, 'afişler soluk (saydam) çizilmez');
  assert.doesNotMatch(css, /box-shadow: 0 [.\d]+rem [.\d]+rem/, 'bulanık gölge yok');
  assert.doesNotMatch(css, /odak-nefes/);
  assert.doesNotMatch(css, /animation: odak/);
  assert.match(css, /\.tile\.on, \.tile\.hv, \.pr\.on, \.pr\.hv,[\s\S]*?\.grid \.vl-it\.on \.poster, \.grid \.vl-it\.hv \.poster \{\s*box-shadow: 0 0 0 \.2rem rgba\(0, 0, 0, \.6\), 0 0 0 \.5rem #2dd4bf;\s*\}/);
  // odak tek karede değişir: odaklanan öğelerde ve tam ekran arka planda geçiş yok
  const gecissiz = ['.tile', '.pr', '.grid .poster', '.p-b', '.p-ov .top-back', '.v-bg', '.hm-pi', '.sp-in', '.dt-bg'];
  for (const s of gecissiz) {
    const l = css.split('\n').find((x) => x.startsWith(s + ' {'));
    assert.ok(l && !/transition/.test(l), s + ' geçişsiz');
  }
  assert.doesNotMatch(css, /\.top-back, \.top-ara, \.rl-it, \.f-btn, \.s-tab \{[^}]*transition/);
  assert.doesNotMatch(css, /0 1rem 1\.8rem -\.4rem/);
  // yalnız yükleme göstergesi dönmeye devam eder
  const donenler = [...css.matchAll(/(^|\n)([^{}\n@][^{}]*)\{[^}]*(?<!none;\s)animation: ([\w-]+) [^}]*infinite/g)].map((m) => m[3]);
  assert.deepEqual(donenler, ['dn']);
});

test('satırlar, sekmeler ve bilgi paneli çerçevesiz: düz yarı saydam yüzeyle gösterilir (Canlı TV kategori ve kanal listesi, Spor, Arama)', () => {
  // satır: çerçeve yok, odakta düz yarı saydam açık yüzey (gradyan her odakta yeniden çiziliyordu)
  assert.match(css, /\.vl-it \{[^}]*border-radius: 2\.4rem/);
  assert.match(css, /\.vl-it\.on, \.vl-it\.hv \{ background: rgba\(255, 255, 255, \.2\); color: #fff; \}/);
  assert.doesNotMatch(css, /\.vl-it\.on, \.vl-it\.hv[^{]*\{[^}]*box-shadow/);
  // kategori paneli: seçili kategori vurgu renginde kalın, solda ince çubuk
  assert.match(css, /\.cats \.vl-it\.cur, \.cats \.vl-it\.on, \.cats \.vl-it\.hv \{ color: #2dd4bf; font-weight: 700; \}/);
  // vitrin sayfalarında kategori paneli: siyah perde, gölge ve geçiş yok; menülü ekranlarda da siyah perde yok
  const vitrinKat = css.split('\n').find((l) => l.startsWith('.k-movie .cats, .k-series .cats, .k-live .cats {'));
  assert.ok(vitrinKat && !/box-shadow|background|transition|rgba\(4, 7, 18/.test(vitrinKat));
  assert.doesNotMatch(css, /rgba\(4, 7, 18/);
  assert.match(css, /\.k-movie \.cats\.gizli, \.k-series \.cats\.gizli, \.k-live \.cats\.gizli \{ visibility: hidden; \}/);
  // Filmler/Diziler: panel zeminle aynı renkte dolgulu (altındaki afişi örter); Canlı TV: panel kanal listesini iter, üst üste binmez
  assert.match(css, /\n\.k-movie \.cats, \.k-series \.cats \{ background: #0a0e17; \}/);
  assert.match(css, /\.k-live \.cats:not\(\.gizli\) ~ \.content \{ margin-left: 30rem; \}/);
  assert.match(css, /\.k-live \.cats:not\(\.gizli\) ~ \.info \{ display: none; \}/);
  // bilgi paneli: dolgu yok
  const info = css.split('\n').find((l) => l.startsWith('.info {'));
  assert.ok(info && !/background/.test(info));
  // sekmeler: dolgusuz, seçili olan altı çizgili; kenarlık yok
  for (const s of ['.sp-d', '.s-tab']) {
    const l = css.split('\n').find((x) => x.startsWith(s + ' {'));
    assert.ok(l && /background: transparent/.test(l) && !/border: /.test(l), s + ' dolgusuz');
    assert.ok(css.includes(s + '.sel:after {'), s + ' seçili sekme altı çizgili');
  }
  // üst çubuk düğmeleri dolgusuz metin
  for (const s of ['.top-back', '.top-ara']) assert.match(css, new RegExp('\\n\\' + s + ' \\{[^}]*background: transparent'));
});

test('odak: dolu tema rengi zemin ve koyu yazı kalktı (.on/.hv açık yüzey + beyaz yazı); yalnız ana düğme (.pri) ve ikincil odak (.on2) tema rengidir', () => {
  const kurallar = [...css.matchAll(/(^|\n)([^{}\n@][^{}]*)\{([^}]*)\}/g)].map((m) => [m[2].trim(), m[3]]);
  for (const [sec, govde] of kurallar) {
    if (!/\.(on|hv)\b/.test(sec) || /\.on2|\.pri/.test(sec) || /:(before|after)\b/.test(sec)) continue; // ince vurgu çubukları dolgu sayılmaz
    assert.doesNotMatch(govde, /background:\s*#2dd4bf/, 'tema rengi dolgu kalmamalı: ' + sec);
  }
  assert.match(css, /\.tile\.on, \.tile\.hv \{ background: #2b3855; color: #fff;/);
});

test('odak: her odak sınıfı .on ve .hv ile birlikte yazılmış (imleç ile tuş aynı görünür)', () => {
  const blok = css.slice(css.indexOf('/* Odak: büyüyen öğeler'));
  const on = new Set([...blok.matchAll(/([.\w -]+?)\.on\b(?!2)/g)].map((m) => m[1].trim()));
  for (const s of on) {
    if (s === '.info') continue; // yalnız tuş odağı alır
    assert.ok(blok.includes(s + '.hv'), '.hv eşi yok: ' + s);
  }
});
