// "Intro atla" düğmesi odaklanınca yerinde kalır (genel .btn odak kuralı position: relative yapıyordu)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../www/css/app.css', import.meta.url), 'utf8');

test('Intro atla: odakta da mutlak konum; kural genel .btn odak kuralından sonra', () => {
  const genel = css.indexOf('html.kbd .btn:focus, html.kbd .sp-act:focus');
  const ozel = css.indexOf('html.kbd .pl-intro:focus, html.kbd .pl-nextup:focus { position: absolute; }');
  assert.ok(genel > 0 && ozel > genel);
});
