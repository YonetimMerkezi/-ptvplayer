import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyVault, newUser, userStatus, extendUser, addBlocked, addRevoke, removeRevoke, parseDeviceList, buildPublish, sealVault, openVault, inviteText, cleanSourceInput, DAY } from '../www/js/vault.js';
import { createGithub, loadVault, publish, sealToken, openToken } from '../www/js/admin.js';
import { parseConfig, resolveCode, codeId, normalizeCode } from '../www/js/managed.js';

const NOW = Date.UTC(2026, 10, 10);
const SRC = { type: 'xtream', name: 'Ana', server: 'http://s.example:8080', user: 'kul', pass: 'GIZLI-SIFRE' };
const PASS = 'panel-parolasi-123';

// Sahte GitHub: yalnızca kullanılan uç noktalar.
function fakeGithub({ push = true } = {}) {
  const files = new Map(); // path → {text, sha}
  let branch = false;
  let n = 0;
  const log = [];
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(url);
    const p = u.pathname.replace('/repos/YonetimMerkezi/-ptvplayer', '');
    const m = init.method || 'GET';
    log.push(`${m} ${p}`);
    const res = (status, json) => ({ status, ok: status < 400, json: async () => json });
    if (init.headers.Authorization !== 'Bearer TOKEN') return res(401, { message: 'Bad credentials' });
    if (p === '' && m === 'GET') return res(200, { default_branch: 'main', permissions: { push } });
    if (p === '/branches/data') return branch ? res(200, {}) : res(404, {});
    if (p === '/git/ref/heads/main') return res(200, { object: { sha: 'abc123' } });
    if (p === '/git/refs' && m === 'POST') {
      branch = true;
      return res(201, {});
    }
    const c = /^\/contents\/(.+)$/.exec(p);
    if (c && m === 'GET') {
      const f = files.get(c[1]);
      return f ? res(200, { sha: f.sha, content: Buffer.from(f.text).toString('base64') }) : res(404, {});
    }
    if (c && m === 'PUT') {
      const body = JSON.parse(init.body);
      const f = files.get(c[1]);
      if ((f && body.sha !== f.sha) || (!f && body.sha)) return res(409, { message: 'sha mismatch' });
      const sha = 'sha' + ++n;
      files.set(c[1], { text: Buffer.from(body.content, 'base64').toString('utf8'), sha });
      return res(200, { content: { sha } });
    }
    return res(404, {});
  };
  return { fetchImpl, files, log, hasBranch: () => branch };
}
const ghOf = (fake, token = 'TOKEN') => createGithub({ token, fetchImpl: fake.fetchImpl });

test('kullanıcı: doğrulama, durum, süre uzatma, davet metni', () => {
  assert.throws(() => newUser({ name: '', sources: [SRC] }), /adı gerekli/);
  assert.throws(() => newUser({ name: 'A', sources: [{ type: 'm3u', url: 'ftp://x' }] }), /liste gerekli/);
  const u = newUser({ name: 'Ayşe', days: 30, sources: [SRC, { type: 'm3u', url: 'http://l/x' }, { type: 'xtream' }] }, { now: NOW });
  assert.equal(u.sources.length, 2);
  assert.equal(u.x, NOW + 30 * DAY);
  assert.ok(normalizeCode(u.code));
  assert.equal(userStatus(u, NOW), 'active');
  assert.equal(userStatus(u, NOW + 31 * DAY), 'expired');
  assert.equal(userStatus({ ...u, off: true }, NOW), 'off');
  assert.equal(extendUser(u, 30, NOW + 40 * DAY).x, NOW + 70 * DAY);
  assert.equal(extendUser(u, 30, NOW).x, NOW + 60 * DAY);
  assert.equal(extendUser({ ...u, x: 0 }, 30, NOW).x, 0);
  const t = inviteText(u, 'https://x/y.apk');
  assert.ok(t.includes(u.code) && t.includes('https://x/y.apk'));
  assert.ok(!t.includes('GIZLI-SIFRE'));
  assert.equal(newUser({ name: 'S', days: 0, sources: [SRC] }, { now: NOW }).x, 0);
  assert.equal(cleanSourceInput({ type: 'm3u', url: 'javascript:1' }), null);
});

test('engelli cihaz: biçim denetimi, tekrar eklemez', () => {
  let v = addBlocked(emptyVault(NOW), 'A1B2-C3D4-E5F6', 'Ali');
  assert.deepEqual(v.blocked, [{ id: 'a1b2c3d4e5f6', note: 'Ali' }]);
  assert.equal(addBlocked(v, 'a1b2c3d4e5f6').blocked.length, 1);
  assert.throws(() => addBlocked(v, '123'), /12 harf/);
});

test('kasa: gidiş-dönüş, yanlış parola, düz metin yok', async () => {
  const v = { ...emptyVault(NOW), users: [newUser({ name: 'Ayşe', sources: [SRC] }, { now: NOW })] };
  const sealed = await sealVault(v, PASS);
  const raw = JSON.stringify(sealed);
  assert.ok(!raw.includes('Ayşe') && !raw.includes('GIZLI') && !raw.includes(v.users[0].code));
  assert.deepEqual((await openVault(sealed, PASS)).users[0].name, 'Ayşe');
  await assert.rejects(() => openVault(sealed, 'yanlış'), /Parola yanlış/);
  const tok = await sealToken('TOKEN', PASS);
  assert.equal(await openToken(tok, PASS), 'TOKEN');
  await assert.rejects(() => openToken(tok, 'x'), /Parola yanlış/);
  assert.ok(!JSON.stringify(tok).includes('TOKEN'));
});

test('yayın: config cihazda çözülür, değişmeyen girişler yeniden şifrelenmez, kapalı kullanıcı girmez', async () => {
  const a = newUser({ name: 'Ayşe', days: 30, sources: [SRC] }, { now: NOW });
  const b = newUser({ name: 'Veli', sources: [SRC] }, { now: NOW });
  const off = { ...newUser({ name: 'Kapalı', sources: [SRC] }, { now: NOW }), off: true };
  let vault = { ...emptyVault(NOW), users: [a, b, off], blocked: [{ id: 'a1b2c3d4e5f6', note: '' }] };
  const p1 = await buildPublish(vault, { now: NOW });
  assert.equal(Object.keys(p1.config.entries).length, 2);
  assert.deepEqual(p1.config.blocked, ['a1b2c3d4e5f6']);
  const cfg = parseConfig(JSON.parse(JSON.stringify(p1.config)));
  const r = await resolveCode(a.code, cfg, { now: NOW });
  assert.equal(r.status, 'ok');
  assert.equal(r.sources[0].pass, 'GIZLI-SIFRE');
  assert.equal((await resolveCode(off.code, cfg, { now: NOW })).status, 'missing');
  // değişmeyen kullanıcı: aynı şifreli giriş; değişen: yeni
  vault = { ...p1.vault, users: p1.vault.users.map((u) => (u.code === a.code ? { ...u, name: 'Ayşe 2' } : u)) };
  const p2 = await buildPublish(vault, { now: NOW + 1 });
  const idA = await codeId(a.code);
  const idB = await codeId(b.code);
  assert.deepEqual(p2.config.entries[idB], p1.config.entries[idB]);
  assert.notDeepEqual(p2.config.entries[idA], p1.config.entries[idA]);
  assert.equal(p2.config.at, NOW + 1);
  // süresi dolan giriş kalır, cihaz "süresi doldu" der
  const p3 = await buildPublish({ ...emptyVault(NOW), users: [a] }, { now: NOW + 40 * DAY });
  assert.equal((await resolveCode(a.code, parseConfig(p3.config), { now: NOW + 40 * DAY })).status, 'expired');
});

test('GitHub: kurulum, dal oluşturma, yayın, çakışma, izin hataları', async () => {
  const fake = fakeGithub();
  const gh = ghOf(fake);
  let st = await loadVault(gh, PASS, { now: NOW });
  assert.equal(st.fresh, true);
  assert.ok(fake.hasBranch());
  assert.equal(fake.log.filter((l) => l.startsWith('POST')).length, 1);
  const u = newUser({ name: 'Ayşe', sources: [SRC] }, { now: NOW });
  let state = await publish(gh, { vault: { ...st.vault, users: [u] }, sha: st.sha }, PASS, { now: NOW });
  assert.ok(fake.files.has('config.json') && fake.files.has('vault.json'));
  // GitHub’daki iki dosyada düz metin yok
  for (const f of fake.files.values()) for (const s of ['GIZLI', 'Ayşe', 's.example', u.code]) assert.ok(!f.text.includes(s), 'sızıntı: ' + s);
  // ikinci yayın (sha’lar ilerler)
  state = await publish(gh, { ...state, vault: { ...state.vault, users: [...state.vault.users, newUser({ name: 'Veli', sources: [SRC] }, { now: NOW })] } }, PASS, { now: NOW + 5 });
  assert.equal(Object.keys(JSON.parse(fake.files.get('config.json').text).entries).length, 2);
  // yeniden yükleme aynı kasayı verir
  const again = await loadVault(gh, PASS, { now: NOW });
  assert.equal(again.vault.users.length, 2);
  assert.equal(again.fresh, false);
  await assert.rejects(() => loadVault(gh, 'başka-parola'), /Parola yanlış/);
  // başka cihaz kasayı değiştirdi: eski sha ile yazma çakışır
  await assert.rejects(() => publish(gh, { vault: again.vault, sha: 'eski-sha', cfgSha: state.cfgSha }, PASS, { now: NOW }), (e) => e.conflict === true);
  // config sha eskiyse kendini toparlar
  const ok = await publish(gh, { vault: again.vault, sha: again.sha, cfgSha: 'eski-cfg' }, PASS, { now: NOW + 9 });
  assert.ok(ok.sha);
  // hatalı token / salt-okunur token
  await assert.rejects(() => ghOf(fake, 'YANLIS').check(), /Token geçersiz/);
  await assert.rejects(() => ghOf(fakeGithub({ push: false })).check(), /yazamıyor/);
  const dead = createGithub({ token: 'TOKEN', fetchImpl: async () => { throw new TypeError('fail'); } });
  await assert.rejects(() => dead.check(), /ulaşılamadı/);
});

test('GitHub istemcisi: ağ hatasında GET bir kez yeniden denenir, WebView takılırsa yerel HTTP devralır, ulaşılamayınca nedeni ayırt eder', async () => {
  const fake = fakeGithub();
  // 1) ilk GET düşer, ikincisi geçer
  let n = 0;
  const flaky = createGithub({ token: 'TOKEN', fetchImpl: async (u, i) => { if (++n === 1) throw new TypeError('Failed to fetch'); return fake.fetchImpl(u, i); }, nativeImpl: async () => { throw new Error('yerel çağrılmamalı'); } });
  assert.equal((await flaky.check()).defaultBranch, 'main');
  assert.equal(n, 2);
  // 2) fetch hep düşer; yerel HTTP işi alır ve sonraki istekler doğrudan oradan gider (yazma isteği tekrarlanmaz: fetch yalnız bir kez denenir)
  let fetches = 0;
  const viaNative = [];
  const native = async (method, url, headers, body) => {
    viaNative.push(method);
    const r = await fake.fetchImpl(url, { method, headers, body });
    return r;
  };
  const wv = createGithub({ token: 'TOKEN', fetchImpl: async () => { fetches++; throw new TypeError('Failed to fetch'); }, nativeImpl: native });
  assert.equal((await wv.check()).defaultBranch, 'main');
  const before = fetches;
  await wv.ensureBranch();
  assert.equal(await wv.getFile('vault.json'), null);
  assert.equal(fetches, before, 'yerel katman çalışınca fetch\'e dönülmez');
  assert.ok(viaNative.length >= 3);
  // 3) hiçbiri olmaz: yoklama da düşerse ağ yok, yoklama geçerse tarayıcı engeli
  const noNet = createGithub({ token: 'TOKEN', fetchImpl: async () => { throw new TypeError('x'); }, nativeImpl: async () => null });
  await assert.rejects(() => noNet.check(), /ulaşılamadı.*VPN/);
  const blocked = createGithub({ token: 'TOKEN', fetchImpl: async (u, i) => { if (i && i.mode === 'no-cors') return { type: 'opaque' }; throw new TypeError('x'); }, nativeImpl: async () => null });
  await assert.rejects(() => blocked.check(), /tarayıcı engeli/);
  // 4) yazma (PUT) ağ hatasında fetch ile tekrarlanmaz
  let puts = 0;
  const w = createGithub({ token: 'TOKEN', fetchImpl: async (u, i) => { if (i && i.method === 'PUT') { puts++; throw new TypeError('x'); } return fake.fetchImpl(u, i); }, nativeImpl: async () => null });
  await assert.rejects(() => w.putFile('a.json', '{}', null, 'm'), /ulaşılamadı|tarayıcı/);
  assert.equal(puts, 1);
});

test('kasa: Pro tema seçimi (pt) şifreli kasada saklanır ve config.json\'a yazılır; seçim yoksa config\'te alan olmaz', async () => {
  const empty = await buildPublish(emptyVault(NOW), { now: NOW });
  assert.equal('pt' in empty.config, false);
  const v = { ...emptyVault(NOW), pt: ['blue', 'neon'] };
  const pub = await buildPublish(v, { now: NOW });
  assert.deepEqual(pub.config.pt, ['blue', 'neon']);
  assert.deepEqual(pub.vault.pt, ['blue', 'neon']);
  const back = await openVault(await sealVault(pub.vault, PASS), PASS);
  assert.deepEqual(back.pt, ['blue', 'neon']);
  assert.equal((await openVault(await sealVault(emptyVault(NOW), PASS), PASS)).pt, null, 'eski kasa: seçim yok');
  assert.deepEqual(parseConfig(JSON.parse(JSON.stringify(pub.config))).pt, ['blue', 'neon']);
  // uçtan uca: yayın config.json'a pt'yi koyar
  const fake = fakeGithub();
  const gh = ghOf(fake);
  await publish(gh, { vault: v, sha: null, cfgSha: undefined }, PASS, { now: NOW });
  assert.deepEqual(JSON.parse(fake.files.get('config.json').text).pt, ['blue', 'neon']);
});

test('hediye üyelik: ekle (aynı cihaza yeniden verilirse güncellenir), uzat, kaldır; config\'e yalnız aktif olanlar ve not olmadan gider', async () => {
  const { addGrant, extendGrant, removeGrant, grantStatus, grantTierText } = await import('../www/js/vault.js');
  let v = emptyVault(NOW);
  assert.deepEqual(v.grants, []);
  v = addGrant(v, { id: 'A1B2-C3D4-E5F6', tier: 'pro', days: 365, note: 'Ali amca' }, NOW);
  assert.deepEqual(v.grants, [{ id: 'a1b2c3d4e5f6', tier: 'pro', x: NOW + 365 * DAY, note: 'Ali amca' }]);
  assert.equal(grantTierText('pro'), 'Pro');
  assert.equal(grantTierText('standard'), 'Standart');
  assert.throws(() => addGrant(v, { id: 'xx', tier: 'pro', days: 30 }, NOW), /12 harf/);
  assert.throws(() => addGrant(v, { id: 'a1b2c3d4e5f6', tier: 'gold', days: 30 }, NOW), /Standart ya da Pro/);
  assert.throws(() => addGrant(v, { id: 'a1b2c3d4e5f6', tier: 'pro', days: 0 }, NOW), /Gün sayısı/);
  assert.throws(() => addGrant(v, { id: 'a1b2c3d4e5f6', tier: 'pro', days: 99999 }, NOW), /Gün sayısı/);
  // aynı cihaza yeniden: tek kayıt, yeni tür ve süre
  v = addGrant(v, { id: 'a1b2c3d4e5f6', tier: 'standard', days: 30 }, NOW);
  assert.equal(v.grants.length, 1);
  assert.deepEqual([v.grants[0].tier, v.grants[0].x], ['standard', NOW + 30 * DAY]);
  // uzat: sürüyorsa bitişten, bitmişse bugünden
  v = extendGrant(v, 'a1b2c3d4e5f6', 30, NOW);
  assert.equal(v.grants[0].x, NOW + 60 * DAY);
  assert.equal(extendGrant(v, 'a1b2c3d4e5f6', 30, NOW + 100 * DAY).grants[0].x, NOW + 130 * DAY);
  // ikinci cihaz (süresi bitmiş) + yayın
  v = addGrant(v, { id: 'b1b2c3d4e5f6', tier: 'pro', days: 1, note: 'GIZLI-NOT' }, NOW - 5 * DAY);
  assert.equal(grantStatus(v.grants[1], NOW), 'expired');
  assert.equal(grantStatus(v.grants[0], NOW), 'active');
  const { config, vault } = await buildPublish(v, { now: NOW });
  assert.deepEqual(config.gr, [{ d: 'a1b2c3d4e5f6', t: 'standard', u: NOW + 60 * DAY }]);
  assert.ok(!JSON.stringify(config).includes('GIZLI-NOT'), 'not herkese açık config\'e girmez');
  assert.equal(vault.grants.length, 2, 'biten hediye kasada kalır (listede görünür)');
  // kasa kapanıp açılınca korunur; eski kasada alan yoksa boş liste
  const opened = await openVault(await sealVault(v, PASS), PASS);
  assert.deepEqual(opened.grants, v.grants);
  const old = await openVault(await sealVault({ v: 1, at: NOW, users: [], blocked: [] }, PASS), PASS);
  assert.deepEqual(old.grants, []);
  assert.equal(removeGrant(v, 'a1b2c3d4e5f6').grants.length, 1);
});

test('hediye üyelik: yönetici paneli, uygulama ve gizlilik metni birlikte yerinde', async () => {
  const { readFileSync } = await import('node:fs');
  const oku = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  const adm = oku('www/js/admin-ui.js');
  assert.match(adm, /data-t="devices">Cihazlar</, 'engelli sekmesi cihazlar sekmesi oldu (hediye + engelli)');
  assert.ok(!/blockedHtml|data-t="blocked"/.test(adm), 'eski ayrı engelli sekmesi kalmadı');
  for (const id of ['gr-id', 'gr-tier', 'gr-days', 'gr-add']) assert.match(adm, new RegExp('id="' + id + '"'), id);
  assert.match(adm, /a === 'gr-ext'[\s\S]*?a === 'gr-del'/, 'uzat ve kaldır');
  const app = oku('www/js/app.js');
  assert.match(app, /gift: store\.pref\('mem\.gift', null\)/, 'üyelik durumu hediyeyi de görür');
  assert.match(app, /giftFor\(cfg, deviceId\(store\)\)/, 'config\'ten bu cihazın hediyesi alınır');
  assert.match(app, /refreshRemoteConfig\(\{ force: true \}\)/, 'Üyelik penceresi açılınca hediye hemen sorulur');
  assert.match(app, /btnRow\('mem-devc'/, 'Üyelik penceresinde cihaz kimliği kopyalanabilir');
  assert.ok(!/refreshProThemes/.test(app), 'tek yapılandırma okuması: temalar ve hediye birlikte');
  const gp = oku('gizlilik-politikasi.md');
  assert.match(gp, /hediye üyelik verirse/);
  assert.match(gp, /complimentary membership/);
});

test('liste geri çekme: kasada ad ve kalacak cihazlarla saklanır, yapılandırmaya yalnız özet, zaman ve cihazlar gider', async () => {
  const h = 'ab'.repeat(12);
  let v = addRevoke(emptyVault(1), { h, name: 'Ana liste', keep: ['A1B2-C3D4-E5F6', 'a1b2c3d4e5f6', 'bozuk'], now: 1000 });
  assert.deepEqual(v.revoked, [{ h, name: 'Ana liste', keep: ['a1b2c3d4e5f6'], at: 1000 }]);
  v = addRevoke(v, { h, name: 'Ana liste', keep: [], now: 2000 });
  assert.equal(v.revoked.length, 1, 'aynı liste yeniden geri çekilince güncellenir');
  assert.throws(() => addRevoke(v, { h: 'kısa' }), /tanınamadı/);
  const { config } = await buildPublish(v, { now: 3000 });
  assert.deepEqual(config.rv, [{ h, a: 2000, k: [] }]);
  assert.ok(!JSON.stringify(config).includes('Ana liste'), 'liste adı herkese açık dosyaya girmez');
  assert.deepEqual(removeRevoke(v, h).revoked, []);
  assert.deepEqual(parseDeviceList('A1B2-C3D4-E5F6, 111111111111\nyanlis'), { ok: ['a1b2c3d4e5f6', '111111111111'], bad: ['yanlis'] });
});
