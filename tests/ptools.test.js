import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER_TOOLS, normalizeLabels } from '../www/js/ptools.js';

test('düğme listesi: kimlikler tekrarsız ve index.html ile uyumlu', async () => {
  const ids = PLAYER_TOOLS.map(([id]) => id);
  assert.equal(new Set(ids).size, ids.length);
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
  for (const id of ids) assert.match(html, new RegExp(`id="pl-${id}"[^>]*class="tool"|class="tool"[^>]*id="pl-${id}"`), `#pl-${id} oynatıcıda yok`);
});

test('normalizeLabels: bilinmeyenleri ve bozuk veriyi atar, sırayı korur', () => {
  assert.deepEqual(normalizeLabels(['sleep', 'audio', 'x', 5, 'audio']), ['audio', 'sleep']);
  assert.deepEqual(normalizeLabels(null), []);
  assert.deepEqual(normalizeLabels('audio'), []);
  assert.deepEqual(normalizeLabels([]), []);
});

test('planTools: yatayda sık kullanılanlar çubukta, az kullanılanlar Diğer’de; yer daralınca en alttaki (rank) Diğer’e geçer, durumlu düğme kalır', async () => {
  const { planTools, RANK_LAND } = await import('../www/js/ptools.js');
  const avail = ['settings', 'text', 'sync', 'chs', 'last', 'stats', 'lock', 'sleep', 'aspect', 'rec'];
  const a = planTools({ avail, rank: RANK_LAND });
  assert.deepEqual(a.bar, ['text', 'chs', 'last', 'rec', 'settings', 'sync']);
  assert.deepEqual(a.more, ['stats', 'aspect', 'sleep', 'lock']);
  const dar = planTools({ avail, rank: RANK_LAND, max: 4, pinned: ['rec'] });
  assert.deepEqual(dar.bar, ['text', 'chs', 'rec', 'settings'], 'kayıt sürerken çubukta kalır; Son kanal ve senkron Diğer’e geçer');
  assert.ok(dar.more.includes('last') && dar.more.includes('sync'));
  assert.deepEqual(planTools({ avail: ['settings', 'text', 'lock'] }).more, [], 'Diğer’e tek düğme kalacaksa çubukta durur');
});

test('planTools: dikeyde 5 düğme + Diğer (canlı: Kanallar, Altyazı, Senkron, Kaydet, Ayarlar; film: Altyazı, Ses, Senkron, İndir, Ayarlar); boş yer dolar', async () => {
  const { planTools, BAR_PORT_LIVE, RANK_PORT_LIVE, BAR_PORT_VOD, RANK_PORT_VOD, PORT_SLOTS } = await import('../www/js/ptools.js');
  const live = { prio: BAR_PORT_LIVE, rank: RANK_PORT_LIVE, max: PORT_SLOTS, fill: true };
  const avail = ['settings', 'text', 'sync', 'chs', 'last', 'stats', 'lock', 'sleep', 'aspect', 'rec', 'pip'];
  assert.deepEqual(planTools({ ...live, avail }).bar, ['chs', 'text', 'sync', 'rec', 'settings']);
  assert.deepEqual(planTools({ ...live, avail, pinned: ['sleep'] }).bar, ['chs', 'text', 'sync', 'settings', 'sleep'], 'kurulu uyku yer alır, Ayarlar kalır');
  const vod = planTools({ prio: BAR_PORT_VOD, rank: RANK_PORT_VOD, max: PORT_SLOTS, fill: true, avail: ['settings', 'text', 'audio', 'sync', 'dl', 'stats', 'lock', 'aspect'] });
  assert.deepEqual(vod.bar, ['text', 'audio', 'sync', 'dl', 'settings']);
  assert.deepEqual(planTools({ ...live, avail: ['settings', 'text', 'stats', 'lock'] }).bar, ['text', 'settings', 'stats', 'lock'], 'az düğme varsa Diğer gerekmez');
});

test('oynatıcı çubuğu: yana kaydırma yok; Diğer penceresi dışarı dokununca ve Geri ile kapanır, kumandada odak içinde kalır', async () => {
  const { readFileSync } = await import('node:fs');
  const oku = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const css = oku('www/css/app.css');
  const html = oku('www/index.html');
  const ui = oku('www/js/player-ui.js');
  assert.match(css, /\.pl-tools \{ display: flex; flex-wrap: nowrap; gap: 8px; overflow: hidden;/);
  assert.doesNotMatch(css, /\.pl-tools[^{]*\{[^}]*overflow-x: auto/);
  assert.match(css, /\.pl-tools \.tool\.ovf \{ display: none !important; \}/);
  assert.match(css, /\.pl-info-tools \.pl-tools \{\s*display: grid; grid-template-columns: repeat\(6, minmax\(0, 1fr\)\);/);
  assert.match(html, /<button id="pl-more" class="tool more" hidden aria-haspopup="menu"/);
  assert.match(html, /<div id="pl-more-menu" class="pl-more" role="menu" aria-label="Diğer" hidden><\/div>/);
  assert.match(ui, /if \(moreOpen && !moreMenu\.contains\(t\) && !t\.closest\('#pl-more'\)\) \{\s*setMore\(false\);/);
  assert.match(ui, /pushLayer\('pl-more', moreHide\);/);
  assert.match(oku('www/js/dpad.js'), /const more = doc\.querySelector\('#pl-more-menu:not\(\[hidden\]\)'\);[^\n]*\n\s*if \(more\) return more;/);
});
