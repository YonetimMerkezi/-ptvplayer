import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cevre, olcek, periyot, katmanlar, odakHedefi, ODAK_SECICI } from '../webos/src/odak.js';

const css = readFileSync(new URL('../webos/css/tv.css', import.meta.url), 'utf8');

// Sahte DOM: yalnız odakHedefi'nin kullandığı alanlar (class listesi, matches, getBoundingClientRect, querySelector)
function dugum(sinif, kutu, alt) {
  const set = sinif.split(' ').filter(Boolean);
  return {
    sinif: set,
    matches(sel) {
      return sel.split(',').some((s) => {
        const p = s.trim().split(/\s+/);
        const son = p[p.length - 1].split('.').filter(Boolean);
        return son.every((c) => set.indexOf(c) >= 0) && (p.length === 1 || (this.ata || []).indexOf(p[0].slice(1)) >= 0);
      });
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: kutu === undefined ? 100 : kutu, height: kutu === undefined ? 50 : kutu }),
    querySelector: () => alt || null,
  };
}
const dugme_ = dugum;
function belge(oge) {
  const liste = (c) => oge.filter((e) => e.sinif.indexOf(c) >= 0);
  return { getElementsByClassName: liste };
}

test('çevre: yuvarlak köşeli dikdörtgen formülü (r=0 düz çevre, r büyüdükçe kısalır)', () => {
  assert.equal(cevre(200, 100, 0), 600);
  assert.ok(Math.abs(cevre(200, 100, 50) - (2 * Math.PI * 50 + 2 * (200 - 100) + 0)) < 1e-6); // r = h/2: iki yarım daire + iki düz kenar
  assert.ok(cevre(200, 100, 20) < 600);
});

test('olcek: küçük öğede halka incelir, büyükte sınırda kalır', () => {
  assert.equal(olcek(600, 250), 1);
  assert.equal(olcek(60, 40), 0.45);
  assert.equal(olcek(2000, 1200), 1.15);
});

test('periyot: büyük karoda ~1,7 sn, küçük öğede en az 1,15 sn (hızlı döner)', () => {
  assert.ok(periyot(1700) < 2 && periyot(1700) > 1.6);
  assert.equal(periyot(300), 1.15);
});

test('katmanlar: iki ışık karşılıklı (0 ve 0,5), sade kipte daha az katman ve hale yok', () => {
  const tam = katmanlar(false);
  const sade = katmanlar(true);
  assert.ok(tam.length > sade.length);
  const farklar = tam.filter((l) => l.t === 'nokta' && l.o === 1).map((l) => l.off).sort();
  assert.deepEqual(farklar, [0, 0.5]);
  assert.equal(tam.filter((l) => l.t === 'nokta').length, 6);
  assert.equal(sade.filter((l) => l.t === 'nokta').length, 4);
  for (const l of tam.concat(sade)) assert.ok(l.w > 0 && l.o > 0 && l.o <= 1);
});

test('odakHedefi: imleç (.hv) tuş odağından (.on) önce gelir; ikisi de yoksa null', () => {
  const a = dugum('tile on');
  const b = dugum('tile hv');
  assert.equal(odakHedefi(belge([a, b])), b);
  assert.equal(odakHedefi(belge([a])), a);
  assert.equal(odakHedefi(belge([dugum('tile')])), null);
});

test('odakHedefi: üst çubuktaki Geri odaktayken (.on) içerikteki .on satırı halka almaz', () => {
  const satir = dugme_('vl-it on');
  const geri = dugme_('top-back on');
  assert.equal(odakHedefi(belge([geri, satir])), geri, 'DOM sırası: Geri önce, satır sonra');
  assert.equal(odakHedefi(belge([satir, geri])), geri);
  const imlec = dugme_('vl-it hv');
  assert.equal(odakHedefi(belge([geri, imlec])), imlec, 'imleç yine de önce gelir');
});

test('odakHedefi: listede olmayan sınıf, görünmeyen (0 boyutlu) öğe ve Rehber kanal satırı atlanır', () => {
  assert.equal(odakHedefi(belge([dugum('kutu on')])), null, 'listede olmayan');
  assert.equal(odakHedefi(belge([dugum('tile on', 0)])), null, 'görünmeyen');
  const satir = dugum('vl-it on');
  satir.ata = ['bi'];
  const panel = dugum('info on');
  assert.equal(odakHedefi(belge([satir, panel])), panel, 'odak panelde: satır halka almaz');
});

test('odakHedefi: ızgarada halka satırın afişine (.poster) biner', () => {
  const afis = dugum('poster');
  const oge = dugum('vl-it on', 100, afis);
  oge.ata = ['grid'];
  assert.equal(odakHedefi(belge([oge])), afis);
});

test('odakHedefi: .f-btn.on2 de odak sayılır', () => {
  const b = dugum('f-btn on2');
  assert.equal(odakHedefi(belge([b])), b);
});

test('css: eski kesik çizgi halkası (:after, isik-dolan) kalktı, #odak katmanı var', () => {
  assert.doesNotMatch(css, /isik-dolan/);
  assert.doesNotMatch(css, /\.(tile|pr|vl-it|rl-it)\.on:after/);
  assert.match(css, /#odak \{[^}]*position: fixed[^}]*pointer-events: none/);
});

test('app.js açılışta odakKur çağırır ve seçici css odak kümesiyle aynı öğeleri kapsar', () => {
  assert.match(readFileSync(new URL('../webos/src/app.js', import.meta.url), 'utf8'), /odakKur\(document\)/);
  for (const s of ['.tile', '.pr', '.vl-it', '.rl-it', '.top-back', '.top-ara', '.sp-d', '.s-tab', '.f-btn', '.p-b', '.pk-r', '.mn-r', '.info']) assert.ok(ODAK_SECICI.indexOf(s) >= 0, s);
});
