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

test('dikey: panel kayar ve hepsini gösterir; yatay: sığacak kadarı', () => {
  const css = readFileSync(new URL('../www/css/app.css', import.meta.url), 'utf8');
  assert.match(css, /\.pl-macp \{ touch-action: pan-y;/);
  assert.match(css, /max-height: 46vh; overflow-y: auto;/);
  const ui = readFileSync(new URL('../www/js/player-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /e\.target\.closest\('#pl-macp'\)\) \{\n\s+gest\.id = null;/);
  const ev = Array.from({ length: 9 }, (_, i) => ({ kind: 'yellow', minute: `${i + 1}'`, side: 'home', player: `P${i}` }));
  const d = { stats: Array.from({ length: 10 }, (_, i) => ({ label: `S${i}`, home: 1, away: 1 })), events: ev };
  const all = panelHtml(m, d, { esc, all: true });
  const few = panelHtml(m, d, { esc });
  assert.equal((all.match(/class="mcp-r"/g) || []).length, 10);
  assert.equal((few.match(/class="mcp-r"/g) || []).length, 8);
  assert.equal((all.match(/<li>/g) || []).length, 9);
  assert.equal((few.match(/<li>/g) || []).length, 6);
});

test('LiveScore kırmızı kartları olaylarda (45 doğrudan, 44 ikinci sarıdan)', async () => {
  const { parseLsIncidents } = await import('../www/js/sports-ls.js');
  const j = { Incs: { 2: [{ Min: 90, IT: 45, Nm: 2, Fn: 'Viery', Ln: 'Viery' }, { Min: 88, IT: 44, Nm: 1, Fn: 'Scott', Ln: 'McTominay' }] } };
  const ev = parseLsIncidents(j).events;
  assert.equal(ev.filter((e) => e.kind === 'red').length, 2);
  assert.equal(ev.find((e) => e.detail === 'ikinci sarıdan').side, 'home');
});

test('maç panelinde kapat düğmesi var; kumandada odak panele girer ve kapanınca Maç düğmesine döner', async () => {
  const { panelHtml } = await import('../www/js/mac-panel.js');
  const html = panelHtml({ lg: 'tur.1', home: { score: 1, name: 'A' }, away: { score: 0, name: 'B' }, state: 'in', text: '45' }, null, { esc: (x) => x });
  assert.match(html, /data-mcp-close/);
  const dpad = (await import('fs')).readFileSync(new URL('../www/js/dpad.js', import.meta.url), 'utf8');
  assert.match(dpad, /macp\.contains\(doc\.activeElement\)\) return macp;/);
  const ui = (await import('fs')).readFileSync(new URL('../www/js/player-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /loadMatchPanel\(true, kbdMode\(\)\)/);
  assert.match(ui, /box\.querySelector\('\[data-mcp-close\]'\)\.focus/);
  assert.match(ui, /if \(had\) q\('#pl-match'\)\.focus/);
});

test('kanal listesi açılınca maç paneli kapanır (sağda üst üste binmez)', async () => {
  const ui = (await import('fs')).readFileSync(new URL('../www/js/player-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /if \(!chpAvailable\(\) \|\| chp\.open\) return;\n\s+if \(!q\('#pl-macp'\)\.hidden\) closeMatchPanel\(\);/);
});

test('maç verisi gelince odak kaybolmaz: panel içindeyse aynı düğmeye (kapat/puan durumu) yeniden odaklanılır', async () => {
  const ui = (await import('fs')).readFileSync(new URL('../www/js/player-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /const had = box\.contains\(document\.activeElement\) \? document\.activeElement\.getAttribute\('data-mcp-tab'\) != null \? '\[data-mcp-tab\]' : '\[data-mcp-close\]' : '';/);
  assert.match(ui, /if \(had\) \(box\.querySelector\(had\) \|\| box\.querySelector\('\[data-mcp-close\]'\)\)\.focus\(\{ preventScroll: true \}\);/);
  assert.match(ui, /if \(had\) box\.querySelector\('\[data-mcp-close\]'\)\.focus\(\{ preventScroll: true \}\);\n\s+\}\n\s+\}/);
});
