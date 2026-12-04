// webOS odak stili: yükselme + nefes alan parlama yalnız CSS ile yapılır (JS katmanı, rAF döngüsü yok); .on ve .hv aynı görünür.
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

test('odak: büyüyen öğeler dışa, satırlar içe çerçevelenir; ikisi de nefes alan parlama animasyonu taşır (önekli ve öneksiz)', () => {
  for (const ad of ['odak-nefes', 'odak-nefes-ic']) {
    assert.match(css, new RegExp('@-webkit-keyframes ' + ad + ' \\{'));
    assert.match(css, new RegExp('@keyframes ' + ad + ' \\{'));
  }
  assert.match(css, /\.tile\.on, \.tile\.hv, \.pr\.on, \.pr\.hv,[\s\S]*?\.grid \.vl-it\.on \.poster, \.grid \.vl-it\.hv \.poster \{\s*box-shadow: 0 0 0 \.3rem #2dd4bf[^}]*-webkit-animation: odak-nefes 1\.7s[^}]*animation: odak-nefes 1\.7s/);
  assert.match(css, /\.vl-it\.on, \.vl-it\.hv, \.sp-d\.on, \.sp-d\.hv, \.pk-r\.on, \.pk-r\.hv, \.mn-r\.on, \.mn-r\.hv, \.info\.on \{\s*box-shadow: inset 0 0 0 \.3rem #2dd4bf[^}]*animation: odak-nefes-ic 1\.7s/);
  // ızgarada çerçeve afişte, rehber panelindeyken kanal satırında yok
  assert.match(css, /\.grid \.vl-it\.on, \.grid \.vl-it\.hv, \.bi \.vl-it\.on, \.bi \.vl-it\.hv \{ box-shadow: none; -webkit-animation: none; animation: none; \}/);
});

test('odak: dolu tema rengi zemin ve koyu yazı kalktı (.on/.hv açık yüzey + beyaz yazı); yalnız ana düğme (.pri) ve ikincil odak (.on2) tema rengidir', () => {
  const kurallar = [...css.matchAll(/(^|\n)([^{}\n@][^{}]*)\{([^}]*)\}/g)].map((m) => [m[2].trim(), m[3]]);
  for (const [sec, govde] of kurallar) {
    if (!/\.(on|hv)\b/.test(sec) || /\.on2|\.pri/.test(sec)) continue;
    assert.doesNotMatch(govde, /background:\s*#2dd4bf/, 'tema rengi dolgu kalmamalı: ' + sec);
  }
  assert.match(css, /\.tile\.on, \.tile\.hv \{ background: #2b3855; color: #fff;/);
});

test('odak: her odak sınıfı .on ve .hv ile birlikte yazılmış (imleç ile tuş aynı görünür)', () => {
  const blok = css.slice(css.indexOf('/* Odak: yükselme'));
  const on = new Set([...blok.matchAll(/([.\w -]+?)\.on\b(?!2)/g)].map((m) => m[1].trim()));
  for (const s of on) {
    if (s === '.info') continue; // yalnız tuş odağı alır
    assert.ok(blok.includes(s + '.hv'), '.hv eşi yok: ' + s);
  }
});
