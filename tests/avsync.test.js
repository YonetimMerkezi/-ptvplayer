import test from 'node:test';
import assert from 'node:assert/strict';
import { clampDelay, stepDelay, fmtDelay, describeDelay, DELAY_MIN, DELAY_MAX, DELAY_STEP, DELAY_PRESETS } from '../www/js/avsync.js';

test('clampDelay: 1 ms adıma yuvarlar, sınırlar içinde tutar, bozuk değeri 0 yapar', () => {
  assert.equal(clampDelay(0), 0);
  assert.equal(clampDelay(120), 120);
  assert.equal(clampDelay(133), 133);
  assert.equal(clampDelay(-7), -7);
  assert.equal(clampDelay(12.4), 12);
  assert.equal(clampDelay(12.6), 13);
  assert.equal(clampDelay(-12.6), -13);
  assert.equal(clampDelay('250'), 250);
  assert.equal(clampDelay(99999), DELAY_MAX);
  assert.equal(clampDelay(-99999), DELAY_MIN);
  assert.equal(clampDelay(NaN), 0);
  assert.equal(clampDelay(undefined), 0);
  assert.equal(clampDelay(null), 0);
  assert.equal(clampDelay('abc'), 0);
});

test('stepDelay: adım ekler, sınırı aşmaz', () => {
  assert.equal(stepDelay(0, 5), 5);
  assert.equal(stepDelay(5, -10), -5);
  assert.equal(stepDelay(1990, 25), DELAY_MAX);
  assert.equal(stepDelay(-990, -25), DELAY_MIN);
  assert.equal(stepDelay(undefined, 5), 5);
  assert.deepEqual(DELAY_PRESETS.map((d) => stepDelay(0, d)), [-25, -5, -1, 1, 5, 25]);
  assert.equal(stepDelay(stepDelay(0, 1), 1), 2, 'tek tek 1 ms adım birikir');
  assert.equal(stepDelay(stepDelay(0, -1), -1), -2, 'eksi yönde de 1 ms adım birikir');
});

test('fmtDelay / describeDelay', () => {
  assert.equal(fmtDelay(0), 'Ayarsız');
  assert.equal(fmtDelay(150), '+150 ms');
  assert.equal(fmtDelay(-50), '−50 ms');
  assert.match(describeDelay(100), /geciktirildi/);
  assert.match(describeDelay(-100), /öne alındı/);
  assert.match(describeDelay(0), /olduğu gibi/);
});

test('ön ayarlar: hem geciktirme (+) hem öne alma (−) yönünde, küçükten büyüğe, 1 ms\'den başlar', () => {
  assert.equal(DELAY_STEP, 1);
  const eksi = DELAY_PRESETS.filter((d) => d < 0).map(Math.abs).sort((a, b) => a - b);
  const arti = DELAY_PRESETS.filter((d) => d > 0).sort((a, b) => a - b);
  assert.deepEqual(eksi, arti, 'iki yönde de aynı adımlar var');
  assert.equal(arti[0], 1);
  assert.ok(Math.max(...arti) <= 25, 'ön ayarlar küçük adım');
});
