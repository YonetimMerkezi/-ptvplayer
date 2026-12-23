import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { createEpgJob } from '../www/js/epg-job.js';
import { openEpgWorker } from '../www/js/epg-bg.js';
import { loadEpg } from '../www/js/catalog.js';
import { loadFreeData } from '../www/js/epg-free.js';

const NOW = Date.UTC(2026, 10, 8, 12);
const XML = '<tv><channel id="a.tr"><display-name>Şeker TV</display-name></channel><channel id="b.tr"><display-name>Başka</display-name></channel>' +
  '<programme start="20261108120000 +0000" stop="20261108130000 +0000" channel="a.tr"><title>Öğle Haberi</title></programme>' +
  '<programme start="20261108120000 +0000" stop="20261108130000 +0000" channel="b.tr"><title>Diğer</title></programme></tv>';
const LIVE = [{ id: 'x1', name: 'ŞEKER TV', tvgId: '' }, { id: 'x2', name: 'Yok', tvgId: '' }];
const parts = (buf, n) => Array.from({ length: Math.ceil(buf.length / n) }, (_, i) => new Uint8Array(buf.subarray(i * n, (i + 1) * n)));

for (const [ad, buf] of [['ham', Buffer.from(XML)], ['gzip', gzipSync(Buffer.from(XML))]]) {
  test(`createEpgJob: ${ad} parçalar; çok baytlı harf parça sınırında bozulmaz, yalnız listedeki kanal döner`, async () => {
    const job = createEpgJob({ now: NOW });
    for (const b of parts(buf, 7)) await job.push(b);
    const r = await job.end(LIVE);
    assert.deepEqual(r.map, { x1: 'a.tr' });
    assert.equal(r.matched, 1);
    assert.equal(r.prog['a.tr'][0][2], 'Öğle Haberi');
    assert.equal(r.prog['b.tr'], undefined);
  });
}

// Gerçek worker dosyasının ileti sözleşmesini taklit eder
function fakeWorker({ hazir = true } = {}) {
  const w = { sonlandi: false, postMessage(m) { setTimeout(() => isle(m), 0); }, terminate() { w.sonlandi = true; } };
  const job = createEpgJob({ now: NOW });
  async function isle(m) {
    if (m.t === 'bytes') { await job.push(new Uint8Array(m.b)); w.onmessage({ data: { t: 'ack' } }); }
    if (m.t === 'end') w.onmessage({ data: { t: 'done', r: await job.end(m.live) } });
  }
  setTimeout(() => (hazir ? w.onmessage({ data: { t: 'ready' } }) : w.onerror({ message: 'module desteklenmiyor' })), 0);
  return w;
}

test('loadEpg: worker ile; worker açılamazsa aynı sonuç ana iş parçacığında', async () => {
  const net = { read: async (_, { onBytes }) => { for (const b of parts(Buffer.from(XML), 40)) await onBytes(b); } };
  const cat = { live: LIVE, epgUrls: ['http://e/x.xml'] };
  let w = null;
  const a = await loadEpg({ type: 'm3u' }, cat, net, { now: NOW, openWorker: () => openEpgWorker({ make: () => (w = fakeWorker()) }) });
  assert.ok(w.sonlandi, 'iş bitince worker kapanır');
  const b = await loadEpg({ type: 'm3u' }, cat, net, { now: NOW, openWorker: () => openEpgWorker({ make: () => fakeWorker({ hazir: false }) }) });
  assert.deepEqual(a, b);
  assert.equal(a.matched, 1);
});

test('loadFreeData: Kanal D zaten doğru kaynaktansa uzun program için kaynaklara yeniden gidilmez', async () => {
  const calls = [];
  const from = NOW - 9 * 3600e3 - 6 * 3600e3;
  const ch = {};
  for (let i = 0; i < 20; i++) ch['k' + i] = { n: 'K' + i, p: [[from, from + 864e5, 'P', '', '']] };
  ch.kanald = { n: 'KANAL D', p: [[NOW + 3600e3, NOW + 7 * 3600e3, 'Uzak Şehir', '', 'Dizi']] };
  const data = { v: 1, at: NOW - 60e3, from, to: from + 2 * 864e5, sources: [{ id: 'tvdebugun', ok: true, used: 48 }], ch };
  const net = { json: async (u) => (calls.push(u), JSON.parse(JSON.stringify(data))), text: async (u) => { calls.push(u); throw new Error('gidilmemeli'); }, read: async (u) => { calls.push(u); throw new Error('gidilmemeli'); } };
  const r = await loadFreeData(net, { now: NOW });
  assert.equal(calls.length, 1, calls.join());
  assert.equal(r.kanalDFixVersion, 2);
});
