import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setLang, translate } from '../www/js/i18n.js';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('dizi akışı: SHOW_MS tanımlı (bitiş saati olmayan satırda "şimdi" göstergesi ve hatırlatıcı çökmesin)', () => {
  const s = read('www/js/series-flow-ui.js');
  assert.match(s, /const SHOW_MS = \d+ \* 60e3;/);
  assert.ok((s.match(/SHOW_MS/g) || []).length >= 3, 'SHOW_MS kullanıldığı yerler tanımsız kalmamalı');
});

test('film içerik uyarısı hata yolunda tanımsız değişken (wk) kullanılmaz', () => {
  const s = read('www/js/app.js');
  assert.doesNotMatch(s, /paintMovieAdvisories\([^)]*\bwk\b/);
  assert.match(s, /'İçerik uyarısı kaynağına erişilemedi\.', 'movie', advCtx\)/);
});

test('EPG: hata S.epgInfo.error\'a yazılır, arka plan çağrıları yakalanmamış söz reddi üretmez, elle yenileme düğmesi kilitli kalmaz', () => {
  const s = read('www/js/app.js');
  assert.match(s, /async function maybeRefreshEpg\(force = false\) \{\s*try \{\s*await refreshEpgNow\(force\);\s*\} catch \(e\) \{\s*S\.epgInfo = \{ \.\.\.\(S\.epgInfo \|\| \{\}\), error:/);
  assert.match(s, /const epgBackground = \(force\) => maybeRefreshEpg\(force\)\.catch\(\(\) => \{\}\);/);
  // ateşle-unut çağrılar epgBackground kullanır (çıplak maybeRefreshEpg( ... ); yok)
  const naked = s.split('\n').filter((l) => /^\s*(else\s+)?maybeRefreshEpg\(/.test(l));
  assert.deepEqual(naked, [], 'beklenmeyen çıplak maybeRefreshEpg çağrısı: ' + naked.join(' | '));
  assert.match(s, /try \{\s*await maybeRefreshEpg\(true\);\s*\} catch \{[^}]*\}\s*if \(body\.isConnected\) draw\(body\);/);
});

test('İngilizce: taramada bulunan çevrilmemiş metinler artık çevriliyor', () => {
  setLang('en');
  try {
  for (const [tr, en] of [
    ['Kanal, film veya dizi ara…', 'Search channels, movies or series…'],
    ['🔴 Canlı TV', '🔴 Live TV'],
    ['İstatistik', 'Statistics'],
    ['Maç bilgisi', 'Match info'],
    ['Altyazı (Türkçe)', 'Subtitles (Turkish)'],
    ['Son güncelleme 10:20 · bazı veriler alınamadı', 'Last updated 10:20 · some data could not be loaded'],
    ['Ücretsiz rehber kaynaklarının hiçbiri alınamadı', 'None of the free guide sources could be reached'],
  ]) assert.equal(translate(tr), en, tr);
  } finally {
    setLang('tr');
  }
});
