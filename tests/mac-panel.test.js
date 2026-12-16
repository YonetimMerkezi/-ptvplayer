// Oynatıcıdaki canlı maç paneli: istatistik çubukları ve son olaylar
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { panelHtml } from '../www/js/mac-panel.js';
import { esc } from '../www/js/util.js';

const m = { id: 'x', lg: 'eng.1', lgName: 'Premier Lig', state: 'in', text: "63'", home: { name: 'Arsenal', label: 'Arsenal', score: 1 }, away: { name: 'Chelsea', label: 'Chelsea', score: 0 } };

test('panel: yüklenirken not, sonra skor, istatistik ve son olaylar (en yeni üstte)', () => {
  assert.match(panelHtml(m, null, { esc }), /İstatistikler yükleniyor/);
  const d = {
    status: { state: 'in', text: "64'" },
    home: { score: 2 }, away: { score: 0 },
    stats: [{ label: 'Topa sahip olma', home: 58, away: 42, pct: true }, { label: 'Şut', home: 0, away: 0 }],
    events: [{ kind: 'goal', minute: "12'", side: 'home', player: 'Saka' }, { kind: 'ht', mark: true }, { kind: 'yellow', minute: "55'", side: 'away', player: 'Caicedo' }],
  };
  const h = panelHtml(m, d, { esc });
  assert.match(h, /2 – 0/);
  assert.match(h, /64&#39;/);
  assert.match(h, /58%/);
  assert.doesNotMatch(h, />Şut</, 'iki taraf da 0 olan satır gösterilmez');
  assert.ok(h.indexOf('Caicedo') < h.indexOf('Saka'), 'en yeni olay üstte');
});

test('bağlantı: Maç düğmesi, panel ve Geri katmanı; kanal bilgisi Spor sayfasından ve maç kartından gelir', () => {
  const ui = readFileSync(new URL('../www/js/player-ui.js', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../www/js/app.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
  assert.match(html, /id="pl-match"/);
  assert.match(html, /id="pl-macp"/);
  assert.match(ui, /pushLayer\('pl-match'/);
  assert.match(app, /matchFor: \(it\) => matchForChannel\(it\)/);
  assert.match(app, /playHint = \{ chId: items\[i\]\.id/);
});

test('panel renkleri: benzer ya da çok koyu takım renklerinde ayırt edilebilir sabit çift', async () => {
  const { panelColors } = await import('../www/js/mac-panel.js');
  const m = (c1, c2) => ({ home: { name: 'A', color: c1 }, away: { name: 'B', color: c2 } });
  assert.deepEqual(panelColors(m('#1565c0', '#1666c2')), ['#f3c74f', '#4fd1e8'], 'iki mavi');
  const [a, b] = panelColors(m('#c62828', '#2e7d32'));
  assert.notEqual(a, b);
  assert.ok(!['#f3c74f'].includes(a), 'kırmızı ve yeşil ayırt edilebilir: takım renkleri kalır');
});
