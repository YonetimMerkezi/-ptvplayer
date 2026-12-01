// Statik denetim: ESLint hata düzeyindeki bulgular (tanımsız değişken, yinelenen anahtar, erişilemeyen kod vb.) testi düşürür.
// Uyarılar (kullanılmayan değişken) düşürmez ama `npm run lint -- --max-warnings 0` ile görülebilir.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const kok = fileURLToPath(new URL('..', import.meta.url));
const KLASORLER = ['www/js', 'webos/src', 'webos/service', 'webos/scripts', 'scripts', 'server'];

test('ESLint: kaynak kodda hata düzeyinde bulgu yok (özellikle no-undef)', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../node_modules/eslint/bin/eslint.js', import.meta.url)), ...KLASORLER, '--quiet', '-f', 'json'], { cwd: kok, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let sonuc;
  try { sonuc = JSON.parse(r.stdout); } catch { assert.fail('ESLint çıktısı okunamadı: ' + (r.stderr || r.stdout).slice(0, 500)); }
  const hatalar = [];
  for (const f of sonuc) for (const m of f.messages) if (m.severity === 2) hatalar.push(`${f.filePath.replace(kok, '')}:${m.line}:${m.column} ${m.ruleId || ''} ${m.message}`);
  assert.deepEqual(hatalar, [], '\n' + hatalar.join('\n'));
});

test('ESLint yapılandırması no-undef kuralını hata olarak açık tutar (geriye dönük düşürülmesin)', async () => {
  const cfg = (await import('../eslint.config.mjs')).default;
  const kurallar = Object.assign({}, ...cfg.map((c) => c.rules || {}));
  assert.equal(kurallar['no-undef'], 'error');
  assert.equal(kurallar['no-dupe-keys'], 'error');
});
