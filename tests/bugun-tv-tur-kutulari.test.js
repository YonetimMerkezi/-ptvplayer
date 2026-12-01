import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../www/css/app.css', import.meta.url), 'utf8');

// Dar ekranda (≤480px) "Bugün TV'de" tür kutuları (Spor/Film/Dizi) ekran boyu uzuyordu: yeni arayüzün üst çubuğu için yazılmış
// "#td-kinds { flex: 1 1 100% }" kuralı eski düzendeki dikey sütunda da geçerliydi ve 100% taban yüksekliği verdi.
test('Bugün TV\'de: dar ekran #td-kinds / #td-days kuralları yalnız yeni arayüzün üst çubuğuna (.td-nh) uygulanır', () => {
  assert.doesNotMatch(css, /\n\s*#td-kinds\s*\{[^}]*flex:\s*1 1 100%/, 'çıplak #td-kinds { flex: 1 1 100% } kuralı kalmamalı');
  assert.match(css, /\.td-nh #td-kinds\s*\{\s*flex:\s*1 1 100%;\s*\}/);
  assert.match(css, /\.td-nh #td-days\s*\{\s*flex:\s*1 1 auto;\s*\}/);
});

test('Bugün TV\'de: eski düzenin .td-kinds kapsayıcısı içeriği kadar yüksek kalır (flex: none)', () => {
  assert.match(css, /\.td-kinds\s*\{[^}]*flex:\s*none;/);
});
