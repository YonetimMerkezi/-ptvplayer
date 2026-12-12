// Bağlantı durumu (kaç cihaz izliyor) ve liste yönetimi (engelleme, geri çekme, liste aktarılan TV'ler): arayüz bağlantıları yerinde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applySnapshot, parseSnapshot } from '../www/js/sync.js';

const kaynak = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('bağlantı durumu: Listeler sayfasında taze sorulur, sınır doluysa uyarı renginde; yayın açılamayınca oynatıcıda nedeni yazar', () => {
  const app = kaynak('www/js/app.js');
  const pui = kaynak('www/js/player-ui.js');
  const cat = kaynak('www/js/catalog.js');
  assert.match(cat, /export async function loadConnections\(source, net\) \{/);
  assert.match(cat, /return \{ active: auth\.activeConnections, max: auth\.maxConnections \};/);
  assert.match(app, /<span id="src-conn">Aynı anda en çok \$\{c\.account\.maxConnections\} cihaz · bağlantı durumu alınıyor…<\/span>/);
  assert.match(app, /el\.textContent = `Bağlantı: \$\{t\.text\}` \+ \(t\.full \? ' · sınır dolu, başka cihazlarda izleniyor' : ''\);/);
  assert.match(app, /connInfo: \(\) => \(S\.source \? loadConnections\(S\.source, net\) : Promise\.resolve\(null\)\),/);
  assert.match(pui, /if \(prev !== 'error' && !st\.item\.localMedia && !st\.item\.radio && env\.connInfo\) connCheck\(st\);/, 'hata başına bir kez sorulur');
  assert.match(pui, /Bağlantı sınırı dolu \(\$\{c\.active\}\/\$\{c\.max\}\): bu liste şu an başka cihazlarda izleniyor\./);
  assert.match(kaynak('www/css/app.css'), /\.src \.conn-full \{ color: var\(--danger\); font-weight: 700; \}/);
});

test('liste yönetimi: denetim her internet listesinde ve açıkken düzenli çalışır; izlenen liste kalkınca yayın kapanır', () => {
  const app = kaynak('www/js/app.js');
  assert.match(app, /if \(isPlay\(\) \|\| mgBusy \|\| !store\.sources\(\)\.some\(\(s\) => !s\.local && \(s\.url \|\| s\.server\)\)\) return;/);
  assert.match(app, /setInterval\(\(\) => refreshManaged\(\)\.catch\(\(\) => \{\}\), 10 \* 60e3\);/);
  assert.match(app, /if \(!cur && pui\.isOpen\(\)\) pui\.close\(\);/);
  assert.match(app, /deviceId: \(\) => deviceId\(store\),/, 'TV eşitleme yanıtında kendi kimliğini gönderir');
  const cast = kaynak('www/js/cast-ui.js');
  assert.match(cast, /snapshot: makeSnapshot\(store\), dev: deps\.deviceId \? deps\.deviceId\(\) : ''/);
  assert.match(cast, /rememberTv\(dev, res\.dev\);/);
  assert.match(cast, /store\.setPref\('sync\.tvs', list\.slice\(0, 30\)\);/);
});

test('yönetici paneli › Cihazlar: listeyi geri çek (kalacak cihazlar), liste aktarılan TV’ler (tek dokunuşla engelle), engelleme metni', () => {
  const adm = kaynak('www/js/admin-ui.js');
  assert.match(adm, /const devicesHtml = \(\) => `\$\{grantsHtml\(\)\}\$\{revokeHtml\(\)\}\$\{tvsHtml\(\)\}/);
  assert.match(adm, /data-a="rv" data-i="\$\{i\}">Geri çek<\/button>/);
  assert.match(adm, /commit\(addRevoke\(st\.vault, \{ h: x\.h, name: x\.s\.name, keep: ok \}\), 'Liste geri çekildi'\)/);
  assert.match(adm, /<textarea id="rv-keep"[^>]*>\$\{esc\(fmtDeviceId\(myId\)\)\}<\/textarea>/, 'bu cihaz kalacaklar arasında hazır');
  assert.match(adm, /if \(a === 'tvblock'\) return confirmSheet\(/);
  assert.match(adm, /Engellenen cihazdaki internetten gelen bütün listeler \(davet kodlu, telefondan aktarılan, elle girilen\) kaldırılır/);
});

test('eşitleme: TV’ye aktarılan listeye eklenme zamanı TV’ye geldiği an yazılır (geri çekmeden sonra bilerek yeniden aktarılan liste kalır)', () => {
  const data = new Map([['sources', []]]);
  const store = { sources: () => data.get('sources'), put: (k, v) => data.set(k, v), get: (k) => data.get(k) };
  const p = parseSnapshot({ app: 'iptv-oynatici-sync', v: 1, sources: [{ id: 's1', type: 'm3u', name: 'L', url: 'http://l/x', addedAt: 5 }], data: {} });
  assert.ok(p.ok);
  const once = Date.now();
  applySnapshot(store, p.snap);
  assert.ok(data.get('sources')[0].addedAt >= once);
});
