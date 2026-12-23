import test from 'node:test';
import assert from 'node:assert/strict';
import { firstGood } from '../www/js/mirrors.js';
import { dataUrls, stamp } from '../www/js/data-urls.js';

const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));

test('firstGood: ilk adres hızlıysa ikincisi hiç istenmez', async () => {
  const calls = [];
  const r = await firstGood(['https://a.test/x', 'https://b.test/x'], async (u) => (calls.push(u), 1), { hedgeMs: 20 });
  await wait(40);
  assert.deepEqual([r.value, r.url, calls.length], [1, 'https://a.test/x', 1]);
});

test('firstGood: ilk adres yavaşsa ikincisi beklemeden denenir ve kazanır', async () => {
  const t0 = Date.now();
  const r = await firstGood(['https://a.test/x', 'https://b.test/x'], (u) => wait(u.includes('a.test') ? 400 : 5, u), { hedgeMs: 20 });
  assert.equal(r.url, 'https://b.test/x');
  assert.ok(Date.now() - t0 < 300);
});

test('firstGood: hata ve geçersiz yanıt sıradakine geçirir; hiçbiri olmazsa nedenler döner', async () => {
  const r = await firstGood(['https://a.test/', 'https://b.test/', 'https://c.test/'], async (u) => { if (u.includes('a.')) throw new Error('HTTP 500'); return u; }, { check: (v) => (v.includes('b.') ? 'eski' : ''), hedgeMs: 5000 });
  assert.equal(r.url, 'https://c.test/');
  await assert.rejects(firstGood(['https://a.test/', 'https://b.test/'], async () => { throw new Error('HTTP 503'); }), (e) => e.why.length === 2 && e.why[1] === 'b.test: HTTP 503');
  await assert.rejects(firstGood(['https://a.test/'], () => new Promise(() => {}), { timeoutMs: 20 }), /zamanında/);
  await assert.rejects(firstGood([], async () => 1), /Adres yok/);
});

test('dataUrls: jsDelivr yedeği "v" ile başlamayan dalı kullanır; zaman damgası yalnız GitHub adresine eklenir', () => {
  const [raw, cdn] = dataUrls('veri-data', 'logolar.json');
  assert.match(raw, /raw\.githubusercontent\.com\/.*\/veri-data\/logolar\.json$/);
  assert.match(cdn, /cdn\.jsdelivr\.net\/.*@data-veri\/logolar\.json$/);
  assert.match(dataUrls('epg-data', 'epg.json')[1], /@epg-data\/epg\.json$/);
  assert.match(stamp(raw, 5), /\?t=5$/);
  assert.equal(stamp(cdn, 5), cdn);
});
