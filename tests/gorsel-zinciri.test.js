import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { imgSrcAttrs, imgNext, logo, chanAlt, setChanLogoAlt } from '../www/js/ui.js';
import { lcHtml } from '../www/js/showcase.js';
import { sideLogo, logoHtml } from '../www/js/sports-logos.js';
import { setClubDict } from '../www/js/sports.js';
import { esc } from '../www/js/util.js';

test('görsel zinciri: ilk adres src, kalanlar data-alt; yüklenemedikçe sıradaki denenir, hiçbiri yoksa görsel kalkar', () => {
  assert.equal(imgSrcAttrs(['', null]), '');
  assert.equal(imgSrcAttrs(['https://a/x.png', 'https://a/x.png', 'https://b/y.png']), 'src="https://a/x.png" data-alt="https://b/y.png" onerror="zvImg(this)"');
  const img = { dataset: { alt: 'https://b/y.png|https://c/z.png' }, src: 'https://a/x.png', removed: false, remove() { this.removed = true; } };
  imgNext(img);
  assert.equal(img.src, 'https://b/y.png');
  imgNext(img);
  assert.equal(img.src, 'https://c/z.png');
  imgNext(img);
  assert.equal(img.removed, true);
});

test('kanal logosu eşlemi: sağlayıcı logosu yoksa ya da yüklenemezse eşlemdeki logo', () => {
  setChanLogoAlt((name) => (name === 'TRT 1 HD' ? 'https://logo/trt1.png' : ''));
  assert.deepEqual(chanAlt('TRT 1 HD'), ['https://logo/trt1.png']);
  assert.deepEqual(chanAlt('Bilinmeyen'), []);
  assert.match(logo('', 'TRT 1 HD', chanAlt('TRT 1 HD')), /<img src="https:\/\/logo\/trt1\.png" onerror="zvImg\(this\)"/);
  assert.match(logo('https://p/x.png', 'TRT 1 HD', chanAlt('TRT 1 HD')), /src="https:\/\/p\/x\.png" data-alt="https:\/\/logo\/trt1\.png"/);
  assert.match(lcHtml({ logo: '', logoAlt: ['https://logo/trt1.png'], name: 'TRT 1', title: 'TRT 1' }), /<img src="https:\/\/logo\/trt1\.png"/);
  setChanLogoAlt(null);
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /setChanLogoAlt\(\(name\) => k\[chanKey\(name\)\] \|\| ''\);/);
  assert.match(app, /return lcHtml\(\{ attrs, logo: it\.logo, logoAlt: chanAlt\(it\.name\), name: it\.name,/);
  assert.match(app, /const logoA = imgSrcAttrs\(\[m\.logo, \.\.\.chanAlt\(it\.name\)\]\);/, 'Canlı TV vitrini');
});

test('kulüp arması: kaynağın logosu yüklenemezse sözlüğün Wikidata arması denenir; logo yoksa sözlük arması ilk', () => {
  setClubDict({ v: 1, k: { kizilyildiz: 0, 'crvena zvezda': 0 }, c: [['Q1', 'Crvena zvezda', 'https://commons/z.png', '']] });
  const a = sideLogo({ name: 'Crvena zvezda', logo: 'https://espn/z.png' }, { name: 'Arsenal' });
  assert.deepEqual([a.src, a.alt], ['https://espn/z.png', ['https://commons/z.png']]);
  const b = sideLogo({ name: 'Kızılyıldız', logo: '' }, { name: 'Arsenal' }, () => 'https://tsdb/z.png');
  assert.equal(b.src, 'https://commons/z.png', 'sözlük arması rozet aramasından önce');
  assert.match(logoHtml(a, 'Crvena zvezda', esc), /data-alt="https:\/\/commons\/z\.png"[^>]*onerror="zvImg\(this\)"/);
});
