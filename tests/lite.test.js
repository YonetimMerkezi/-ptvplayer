import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LITE_MODES, EFFECT_MODES, liteOf, foldLite, DEFAULT_LITE, LOW_RAM_GB, normalizeLite, isLowRam, liteOn, applyLite } from '../www/js/lite.js';

test('hafif mod: seçenekler ve varsayılan otomatik', () => {
  assert.deepEqual(LITE_MODES, ['auto', 'on', 'off']);
  assert.equal(DEFAULT_LITE, 'auto');
  for (const id of LITE_MODES) assert.equal(normalizeLite(id), id);
  for (const bad of [undefined, null, '', 'x', 1, true]) assert.equal(normalizeLite(bad), DEFAULT_LITE);
});

test('az bellek: 2 GB ve altı; bilinmiyorsa değil', () => {
  assert.equal(LOW_RAM_GB, 2);
  for (const m of [0.25, 0.5, 1, 2]) assert.equal(isLowRam({ deviceMemory: m }), true);
  for (const m of [4, 8]) assert.equal(isLowRam({ deviceMemory: m }), false);
  for (const nav of [undefined, null, {}, { deviceMemory: 0 }, { deviceMemory: '1' }]) assert.equal(isLowRam(nav), false);
});

test('liteOn: otomatik belleğe bakar, açık/kapalı zorlar', () => {
  assert.equal(liteOn('auto', { deviceMemory: 1 }), true);
  assert.equal(liteOn('auto', { deviceMemory: 4 }), false);
  assert.equal(liteOn(undefined, { deviceMemory: 1 }), true); // bilinmeyen değer = otomatik
  assert.equal(liteOn('on', { deviceMemory: 8 }), true);
  assert.equal(liteOn('off', { deviceMemory: 0.5 }), false);
});

test('applyLite: kök öğede data-lite koyar ve kaldırır', () => {
  const doc = { documentElement: { dataset: {} } };
  assert.equal(applyLite('on', doc, {}), true);
  assert.equal(doc.documentElement.dataset.lite, '1');
  assert.equal(applyLite('off', doc, {}), false);
  assert.equal('lite' in doc.documentElement.dataset, false);
  assert.equal(applyLite('auto', doc, { deviceMemory: 2 }), true);
  assert.equal(doc.documentElement.dataset.lite, '1');
});

test('Animasyon ve efektler: tek seçim hafif modu da belirler, eski ayrı ayar ona katılır', () => {
  assert.deepEqual(EFFECT_MODES.map(([id]) => id), ['auto', 'full', 'light', 'off']);
  assert.deepEqual(EFFECT_MODES.map(([id]) => liteOf(id)), ['auto', 'off', 'auto', 'on']);
  assert.equal(foldLite('auto', 'on'), 'off', 'Hafif mod açıktı: efektler kapalı kalır');
  assert.equal(foldLite('light', 'on'), 'off');
  assert.equal(foldLite('full', 'on'), 'full', 'bilerek seçilen tam animasyon korunur');
  assert.equal(foldLite('auto', 'off'), 'auto');
  assert.equal(foldLite('light', 'auto'), 'light');
  assert.equal(foldLite('bozuk', 'off'), 'auto');
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  assert.match(app, /foldLite\(store\.pref\('motion\.profile', 'auto'\), store\.pref\('set\.lite', null\)\)\);\s+store\.setPref\('set\.lite', null\);/, 'eski kayıt bir kez çevrilir');
});
