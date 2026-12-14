import test from 'node:test';
import assert from 'node:assert/strict';
import { candidates, classify, readCache, titleKey } from '../scripts/epg-siniflandir.mjs';

const D0 = Date.UTC(2026, 11, 14, 21, 0); // İstanbul 15 Aralık 00:00
const at = (day, h, m = 0) => D0 + day * 864e5 + (h * 60 + m) * 60e3;
const row = (day, h, mins, t, c = '') => [at(day, h), at(day, h) + mins * 60e3, t, '', c];
const data = () => ({
  ch: {
    atv: { n: 'atv', p: [row(0, 20, 150, 'HERCAİ'), row(1, 20, 150, 'Hercai (Tekrar)'), row(0, 23, 110, 'Dönüş Yükü'), row(0, 10, 120, 'Müge Anlı ile Tatlı Sert'), row(1, 10, 120, 'Müge Anlı ile Tatlı Sert'), row(0, 19, 60, 'atv Ana Haber')] },
    ntv: { n: 'NTV', p: [row(0, 21, 120, 'Uzun Film Gibi Görünen Haber')] },
    kd: { n: 'Kanal D', p: [row(0, 13, 120, 'Yeşilçam Filmi', 'Film')] },
  },
});

test('adaylar: türsüz, kuralların bilmediği programlar; haber kanalı ve haber başlığı aday değil; iki gün aynı saatte tekrar işaretlenir', () => {
  const c = candidates(data());
  assert.deepEqual([...c.keys()].sort(), [titleKey('Dönüş Yükü'), titleKey('Hercai'), titleKey('Müge Anlı ile Tatlı Sert')].sort());
  assert.equal(c.get(titleKey('Hercai')).refs.length, 2, 'yazım ve (Tekrar) eki farkı: iki gün tek ad');
  assert.equal(c.get(titleKey('Müge Anlı ile Tatlı Sert')).repeat, true);
  assert.equal(c.get(titleKey('Dönüş Yükü')).repeat, false);
  assert.equal(c.get(titleKey('Dönüş Yükü')).film, true);
});

test('classify: TVmaze dizisi Dizi, filmler arama ile Film; kararlar saklanır ve ikinci çalışmada ağa gidilmez', async () => {
  const calls = [];
  const net = {
    json: async (raw) => {
      calls.push(raw);
      const url = decodeURIComponent(raw).toLocaleLowerCase('tr-TR');
      if (url.includes('tvmaze') && url.includes('hercai')) return [{ show: { name: 'Hercai', type: 'Scripted', language: 'Turkish', network: { country: { code: 'TR' } } } }];
      if (url.includes('tvmaze') && url.includes('müge anlı')) return [{ show: { name: 'Müge Anlı ile Tatlı Sert', type: 'Talk Show', language: 'Turkish', network: { country: { code: 'TR' } } } }];
      if (url.includes('tvmaze')) return [];
      if (url.includes('wikidata')) return { search: url.includes('dönüş yükü') ? [{ label: 'Dönüş Yükü', description: '2019 Turkish film' }] : [] };
      return { metas: [] };
    },
  };
  const d = data();
  const r = await classify(d, { net, now: D0 });
  assert.equal(d.ch.atv.p[0][4], 'Dizi');
  assert.equal(d.ch.atv.p[1][4], 'Dizi');
  assert.equal(d.ch.atv.p[2][4], 'Film');
  assert.equal(d.ch.atv.p[3][4], 'Program');
  assert.equal(d.ch.kd.p[0][4], 'Film', 'kaynağın türüne dokunulmaz');
  assert.equal(r.stats.dizi, 1);
  assert.equal(r.stats.film, 1);
  assert.ok(!calls.some((u) => u.includes('wikidata') && decodeURIComponent(u).includes('Müge')), 'tekrarlı program film diye aranmaz');
  const n = calls.length;
  const d2 = data();
  await classify(d2, { net, prev: r.cache, now: D0 + 3600e3 });
  assert.equal(calls.length, n, 'önbellekteki kararlar için istek yok');
  assert.equal(d2.ch.atv.p[2][4], 'Film');
  assert.equal(readCache(r.cache, D0 + 70 * 864e5).size, 0, 'süresi dolan kararlar atılır');
});
