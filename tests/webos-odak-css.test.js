// webOS odak stili: yalnız CSS (JS katmanı, rAF döngüsü, sürekli animasyon yok); .on ve .hv aynı görünür. Keskin çerçeve ve dolu zemin yok:
// kartlar ve düğmeler yumuşak, yarı saydam açık bir hale ve aydınlanan yüzey; satırlar ve sekmeler çerçevesiz yumuşak ışık taşır.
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

test('odak: öğeler yumuşak yarı saydam hale taşır (keskin, tema renkli çerçeve yok); büyütme, animasyon, geçiş, gradyan vurgu, saydam afiş ve bulanık gölge yok (eski TV\'lerde her karede yeniden boyama tuşları geciktiriyordu)', () => {
  assert.doesNotMatch(css, /scale\(/, 'odakta büyütme yok');
  assert.doesNotMatch(css, /blur|drop-shadow|mask-image|background-attachment/);
  assert.doesNotMatch(css, /linear-gradient\(to right, rgba\(255, 255, 255/, 'satır vurgusu gradyan değil');
  assert.doesNotMatch(css, /\.pr \{[^}]*opacity|\.grid \.poster \{[^}]*opacity/, 'afişler soluk (saydam) çizilmez');
  assert.doesNotMatch(css, /box-shadow: 0 [.\d]+rem [.\d]+rem/, 'bulanık gölge yok');
  assert.doesNotMatch(css, /odak-nefes/);
  assert.doesNotMatch(css, /animation: odak/);
  assert.match(css, /\.tile\.on, \.tile\.hv, \.hm-k\.on, \.hm-k\.hv,[\s\S]*?\.grid \.vl-it\.on \.poster, \.grid \.vl-it\.hv \.poster \{\s*box-shadow: 0 0 0 \.2rem rgba\(255, 255, 255, \.6\), 0 0 0 \.55rem rgba\(255, 255, 255, \.16\);\s*\}/);
  assert.doesNotMatch(css, /box-shadow: 0 0 0 [.\d]+rem (#2dd4bf|#fff\b|rgba\(0, 0, 0)/, 'keskin (tema renkli, beyaz ya da siyah) çerçeve kalmadı');
  // odak tek karede değişir: odaklanan öğelerde ve tam ekran arka planda geçiş yok
  const gecissiz = ['.tile', '.hm-k', '.grid .poster', '.p-b', '.p-ov .top-back', '.v-bg', '.dt-bg'];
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

test('satırlarda odak ile seçili ayrı görünür: odaktaki satır parlak yarı saydam kutu (içte yumuşak beyaz çizgi), odak başka yerdeyken seçili satır kutusuz vurgu renginde ve solda çubuklu; Filmler/Diziler kategori kartları yarı saydam', () => {
  // satır: odakta düz yarı saydam açık yüzey + içte yumuşak çizgi (gradyan ve bulanık gölge yok; komşu satırlara taşmaz)
  assert.match(css, /\.vl-it \{[^}]*border-radius: 2\.4rem/);
  assert.match(css, /\n\.vl-it\.on, \.vl-it\.hv \{ background: rgba\(255, 255, 255, \.3\); color: #fff; box-shadow: inset 0 0 0 \.2rem rgba\(255, 255, 255, \.5\); \}/);
  // seçili ama odaksız: kutusuz, vurgu renginde, solda ince çubuk (kanal listesinde ve kategori sütununda)
  assert.match(css, /\n\.vl-it\.cur \{ background: transparent; color: #2dd4bf; font-weight: 700; \}/);
  assert.match(css, /\n\.vl-it\.cur:before \{ content: ""; position: absolute;[^}]*background: #2dd4bf; \}/);
  assert.match(css, /\n\.cats \.vl-it\.cur \{ color: #2dd4bf; \}\n\.cats \.vl-it\.on, \.cats \.vl-it\.hv \{ color: #fff; font-weight: 700; \}/, 'odaktaki kategori beyaz (kutuda), açık kategori vurgu renginde');
  // üst menü: bulunulan sekme vurgu renginde ve altı çizgili; odaktaki sekme parlak kutuda
  assert.match(css, /\n\.um-t\.cur \{ background: transparent; color: #2dd4bf; font-weight: 800; \}\n\.um-t\.cur:after \{/);
  assert.match(css, /\n\.um-t\.on, \.um-t\.hv \{ background: rgba\(255, 255, 255, \.3\); color: #fff;/);
  // Filmler/Diziler: kategori kartları tüm alanı kaplar (perde, gölge, geçiş, dolu zemin yok; zeminin gradyanı görünür);
  // kartlar yarı saydam, odakta aydınlanır; kartlar görünürken vitrin ve arka plan görseli gizli
  const vitrinKat = css.split('\n').find((l) => l.startsWith('.browse.gz .br .kc {'));
  assert.ok(vitrinKat && !/box-shadow|background|transition|rgba\(4, 7, 18/.test(vitrinKat));
  assert.doesNotMatch(css, /rgba\(4, 7, 18/);
  assert.match(css, /\n\.gz \.kc\.gizli \{ visibility: hidden; \}/);
  assert.match(css, /\n\.kg \.rt, \.kg \.v-zm, \.kg \.isut, \.kg \.info \{ visibility: hidden; \}/, 'ızgara görünümünde kartlar açıkken içerik gizli (Canlı TV dahil)');
  assert.match(css, /\n\.cats \.vl-it \.kk \{[^}]*background: rgba\(255, 255, 255, \.09\)/);
  assert.match(css, /\n\.cats \.vl-it\.on \.kk, \.cats \.vl-it\.hv \.kk \{ background: rgba\(255, 255, 255, \.3\); color: #fff; \}/);
  // Canlı TV: kategoriler hep solda, akışta (üst üste binmez); sağda Rehber gibi geniş günlük akış paneli
  assert.doesNotMatch(css, /\.k-live \.cats[^{]*\{[^}]*position: absolute/);
  assert.match(css, /\n\.k-live \.kc \{ width: 22rem; \}/);
  assert.match(css, /\n\.k-live \.info \{ position: relative; width: 34rem; \}/);
  // bilgi paneli: dolgu yok
  const info = css.split('\n').find((l) => l.startsWith('.info {'));
  assert.ok(info && !/background/.test(info));
  // sekmeler: dolgusuz, seçili olan altı çizgili; kenarlık yok
  for (const s of ['.s-tab']) {
    const l = css.split('\n').find((x) => x.startsWith(s + ' {'));
    assert.ok(l && /background: transparent/.test(l) && !/border: /.test(l), s + ' dolgusuz');
    assert.ok(css.includes(s + '.sel:after {'), s + ' seçili sekme altı çizgili');
  }
  // üst çubuk düğmeleri dolgusuz metin
  for (const s of ['.top-back', '.top-ara']) assert.match(css, new RegExp('\\n\\' + s + ' \\{[^}]*background: transparent'));
});

test('odak: dolu tema rengi zemin ve koyu yazı kalktı (.on/.hv açık yüzey + beyaz yazı); yüzeyler yarı saydam; ana düğme (.pri) ve ikincil odak (.on2) tema renginin yarı saydam tonunda', () => {
  const kurallar = [...css.matchAll(/(^|\n)([^{}\n@][^{}]*)\{([^}]*)\}/g)].map((m) => [m[2].trim(), m[3]]);
  for (const [sec, govde] of kurallar) {
    if (!/\.(on|hv)\b/.test(sec) || /\.on2|\.pri/.test(sec) || /:(before|after)\b/.test(sec)) continue; // ince vurgu çubukları dolgu sayılmaz
    assert.doesNotMatch(govde, /background:\s*#2dd4bf/, 'tema rengi dolgu kalmamalı: ' + sec);
  }
  assert.match(css, /\.tile\.on, \.tile\.hv \{ background: rgba\(255, 255, 255, \.3\); color: #fff;/);
  // dolu zemin yerine yarı saydam yüzeyler: karolar, kartlar, düğmeler, üst menü, giriş kutuları
  for (const [sec, deger] of [['.tile', '.09'], ['.hm-k', '.08'], ['.f-btn', '.1'], ['.um-nav', '.09']]) {
    const l = css.split('\n').find((x) => x.startsWith(sec + ' {'));
    assert.ok(l && l.includes('background: rgba(255, 255, 255, ' + deger + ')'), sec + ' yarı saydam');
  }
  assert.match(css, /\.f-btn\.pri \{ background: rgba\(45, 212, 191, \.34\); color: #fff;/);
  assert.match(css, /\.f-row input, \.s-in input \{[^}]*background: rgba\(255, 255, 255, \.1\);[^}]*border: \.2rem solid transparent;/);
});

test('odak: her odak sınıfı .on ve .hv ile birlikte yazılmış (imleç ile tuş aynı görünür)', () => {
  const blok = css.slice(css.indexOf('/* Odak: büyüyen öğeler'));
  const on = new Set([...blok.matchAll(/([.\w -]+?)\.on\b(?!2)/g)].map((m) => m[1].trim()));
  for (const s of on) {
    if (s === '.info') continue; // yalnız tuş odağı alır
    assert.ok(blok.includes(s + '.hv'), '.hv eşi yok: ' + s);
  }
});
