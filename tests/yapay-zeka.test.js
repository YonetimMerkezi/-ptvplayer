// Yapay zekâ adımları (sunucu işleri): istemci, program türü ve takım eşleştirme. Ağ yok: sahte fetch / sahte yapay zekâ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAI, parseJson } from '../scripts/yz.mjs';
import { buildPrompt as typePrompt, parseAnswer as typeAnswer, classifyTypes } from '../scripts/yz-tur.mjs';
import { teamCandidates, parseAnswer as teamAnswer, resolveTeams, fixtureNames, verifyMatch, isSideTeam } from '../scripts/yz-takim.mjs';
import { classify, titleKey, readCache } from '../scripts/epg-siniflandir.mjs';

const fakeAI = (answer) => {
  const prompts = [];
  return { enabled: true, prompts, stats: { istek: 0, sinir: 0 }, ask: async (p) => (prompts.push(p), answer(p)) };
};

test('parseJson: kod bloğu ve açıklama arasındaki JSON okunur', () => {
  assert.deepEqual(parseJson('```json\n[{"i":0}]\n```'), [{ i: 0 }]);
  assert.deepEqual(parseJson('Tabii: [{"i":1,"tur":"film"}] umarım yardımcı olur'), [{ i: 1, tur: 'film' }]);
  assert.equal(parseJson('anlamsız'), null);
});

test('createAI: anahtar yoksa kapalı; Gemini önce, YZ_SAGLAYICI ile Cloudflare seçilir; bütçe aşılmaz', async () => {
  assert.equal(createAI({ env: {} }).enabled, false);
  assert.equal(await createAI({ env: {} }).ask('x'), null);
  assert.equal(createAI({ env: { GEMINI_API_KEY: 'k', CF_ACCOUNT_ID: 'a', CF_AI_TOKEN: 't' } }).provider, 'gemini');
  assert.equal(createAI({ env: { GEMINI_API_KEY: 'k', CF_ACCOUNT_ID: 'a', CF_AI_TOKEN: 't', YZ_SAGLAYICI: 'cloudflare' } }).provider, 'cloudflare');

  const urls = [];
  const fetchImpl = async (url, init) => {
    urls.push([url, init.headers]);
    return { ok: true, status: 200, json: async () => ({ result: { response: '[{"i":0,"tur":"dizi","emin":0.9}]' } }) };
  };
  const ai = createAI({ env: { CF_ACCOUNT_ID: 'acc', CF_AI_TOKEN: 'tok' }, fetchImpl, budget: 1, pause: 0 });
  assert.deepEqual(await ai.ask('soru'), [{ i: 0, tur: 'dizi', emin: 0.9 }]);
  assert.match(urls[0][0], /accounts\/acc\/ai\/run\/@cf\//);
  assert.equal(urls[0][1].authorization, 'Bearer tok');
  assert.equal(await ai.ask('ikinci'), null, 'bütçe 1 istek');
  assert.equal(ai.stats.sinir, 1);
});

test('createAI (Gemini): model bulunamazsa sıradaki denenir, yanıt metni JSON okunur', async () => {
  const seen = [];
  const fetchImpl = async (url) => {
    seen.push(url);
    if (seen.length === 1) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '[{"i":0,"secim":1}]' }] } }] }) };
  };
  const ai = createAI({ env: { GEMINI_API_KEY: 'k' }, fetchImpl, pause: 0 });
  assert.deepEqual(await ai.ask('x'), [{ i: 0, secim: 1 }]);
  assert.match(seen[0], /gemini-flash-latest:generateContent/);
  assert.match(seen[1], /gemini-2\.5-flash:generateContent/);
});

test('tür yanıtı: düşük güven ve tanınmayan tür boş karar; geçersiz sıra atılır', () => {
  const m = typeAnswer([{ i: 0, tur: 'film', emin: 0.95 }, { i: 1, tur: 'dizi', emin: 0.4 }, { i: 2, tur: 'bilinmiyor', emin: 1 }, { i: 9, tur: 'spor', emin: 1 }, { i: 3, tur: 'Spor', emin: 0.85 }], 4);
  assert.deepEqual([...m], [[0, 'film'], [1, ''], [2, ''], [3, 'sport']]);
  assert.match(typePrompt([{ title: 'Dönüş Yükü', channel: 'atv', minutes: 110 }]), /"ad":"Dönüş Yükü"/);
});

test('classifyTypes: anahtar başına karar; kapalı istemci hiçbir şey sormaz', async () => {
  const ai = fakeAI(() => [{ i: 0, tur: 'film', emin: 0.9 }, { i: 1, tur: 'program', emin: 0.8 }]);
  const got = await classifyTypes(ai, [{ key: 'a', title: 'A', minutes: 110 }, { key: 'b', title: 'B' }]);
  assert.deepEqual([...got], [['a', 'film'], ['b', 'program']]);
  const short = await classifyTypes(fakeAI(() => [{ i: 0, tur: 'film', emin: 0.95 }, { i: 1, tur: 'film', emin: 0.95 }]), [{ key: 'k', title: 'Castle', minutes: 50 }, { key: 'r', title: 'X', minutes: 110, repeat: true }]);
  assert.deepEqual([...short], [['k', ''], ['r', '']], 'kısa ya da tekrarlanan program film sayılmaz');
  assert.equal((await classifyTypes({ enabled: false }, [{ key: 'a' }])).size, 0);
});

test('classify: TVmaze ve arama karar veremeyince yapay zekâ sorulur, karar yazılır ve "yz" işaretiyle saklanır', async () => {
  const D0 = Date.UTC(2026, 11, 14, 21, 0);
  const at = (h) => D0 + h * 3600e3;
  const data = { ch: { atv: { n: 'atv', p: [[at(20), at(20) + 50 * 60e3, 'Gizemli Yeni Yapım', '', '']] } } };
  const net = { json: async () => [] }; // TVmaze: sonuç yok
  const ai = fakeAI(() => [{ i: 0, tur: 'dizi', emin: 0.85 }]);
  assert.equal(readCache({ v: 1, k: { eski: ['film', D0, 'yz'] } }, D0).size, 0, 'ilk sürümün kararları atılır');
  const { cache, stats } = await classify(data, { net, now: D0, ai });
  assert.equal(data.ch.atv.p[0][4], 'Dizi');
  assert.equal(stats.yz, 1);
  assert.match(ai.prompts[0], /"kanal":"atv"/);
  assert.deepEqual(cache.k[titleKey('Gizemli Yeni Yapım')], ['series', D0, 'yz2']);
  // ikinci çalışma: önbellekten, yapay zekâ yeniden sorulmaz
  const ai2 = fakeAI(() => assert.fail('sorulmamalı'));
  const data2 = { ch: { atv: { n: 'atv', p: [[at(20), at(20) + 50 * 60e3, 'Gizemli Yeni Yapım', '', '']] } } };
  await classify(data2, { net, now: D0 + 1000, prev: cache, ai: ai2 });
  assert.equal(data2.ch.atv.p[0][4], 'Dizi');
});

const dict = () => ({
  v: 1,
  at: 0,
  k: { 'besiktas': 0, 'besiktas jimnastik': 0, 'fenerbahce': 1, 'erzurumspor': 2, 'erzurum buyuksehir belediyespor': 3, 'basaksehir': 4 },
  c: [['Q1', 'Beşiktaş JK', '', ''], ['Q2', 'Fenerbahçe SK', '', ''], ['Q3', 'Erzurumspor FK', '', ''], ['Q4', 'Erzurum Büyükşehir Belediyespor', '', ''], ['Q5', 'İstanbul Başakşehir FK', '', '']],
});

test('takım adayları: sözcük ortaklığı ve ön ek; ortak sözcük yoksa aday yok', () => {
  assert.deepEqual(teamCandidates('Erzurum BB', dict()).map((c) => c.label).sort(), ['Erzurum Büyükşehir Belediyespor', 'Erzurumspor FK'].sort());
  assert.deepEqual(teamCandidates('Istanbul Basaksehir', dict()).map((c) => c.i), [4]);
  assert.deepEqual(teamCandidates('Real Madrid', dict()), []);
  assert.deepEqual([...teamAnswer([{ i: 0, secim: 5 }, { i: 0, secim: -1 }, { i: 1, secim: 0 }], [{ cands: [1, 2] }, { cands: [1] }])], [[0, -1], [1, 0]]);
});

test('resolveTeams: tanınan ad sorulmaz; seçim takma ad olur, var olan anahtar başka kulübe çevrilmez; ikinci çalışma önbellekten', async () => {
  const d = dict();
  const names = fixtureNames({ days: { '2026-12-15': [[1, 0, 'NS', 1, 'L', 'TR', 'R', 'Besiktas', 'Erzurum BB', null, null, '', '']] } });
  const ai = fakeAI((p) => {
    const items = JSON.parse(p.split('\n').pop());
    return items.map((x) => ({ i: x.i, secim: x.adaylar.indexOf('Erzurum Büyükşehir Belediyespor') }));
  });
  const { cache, stats } = await resolveTeams(d, names, { ai, now: 5 });
  assert.equal(stats.cozulu, 1, 'Besiktas zaten tanınıyor');
  assert.equal(ai.prompts.length, 1);
  assert.equal(d.k['erzurum bb'], 3);
  assert.equal(d.k.erzurumspor, 2, 'var olan anahtar korunur');
  assert.deepEqual(cache.k['Erzurum BB'], ['Q4', 5]);

  const d2 = dict();
  const again = await resolveTeams(d2, names, { ai: { enabled: false }, prev: cache, now: 10 });
  assert.equal(again.stats.onbellek, 1);
  assert.equal(d2.k['erzurum bb'], 3, 'yapay zekâ kapalıyken de önbellekteki eşleşme uygulanır');
});

test('takım denetimi: genç/kadın takımı sorulmaz; ayırt edici parçası kulüpte geçmeyen seçim reddedilir', async () => {
  for (const n of ['Wolves U21', 'Chelsea W', 'Borussia Dortmund II', 'Bolton Wanderers Res.', 'Benfica B', 'Genoa U20']) assert.ok(isSideTeam(n), n);
  assert.ok(!isSideTeam('Erzurum BB'));
  const d = {
    k: { 'real madrid': 0, 'real madrid cf': 0, inegolspor: 1, adanaspor: 2, ankaragucu: 3, 'mke ankaragucu': 3, 'stade brestois 29': 4, 'vanspor fk': 5, vanspor: 5 },
    c: [['Q1', 'Real Madrid CF'], ['Q2', 'İnegölspor'], ['Q3', 'Adanaspor'], ['Q4', 'MKE Ankaragücü'], ['Q5', 'Stade Brestois 29'], ['Q6', 'Vanspor FK']],
  };
  assert.equal(verifyMatch('Real Bedford', 0, d), false);
  assert.equal(verifyMatch('Inegol Kafkas', 1, d), false);
  assert.equal(verifyMatch('Adana 1954', 2, d), false);
  assert.equal(verifyMatch('Ankaragucu', 3, d), true);
  assert.equal(verifyMatch('Brest', 4, d), true);
  assert.equal(verifyMatch('Van Spor Kulubu', 5, d), true);
  // yapay zekâ yanlış seçse de takma ad eklenmez
  const ai = fakeAI(() => [{ i: 0, secim: 0 }]);
  const dd = { v: 1, k: { 'real madrid': 0 }, c: [['Q1', 'Real Madrid CF', '', '']] };
  const r = await resolveTeams(dd, ['Real Bedford', 'Real Madrid U19'], { ai, now: 1 });
  assert.equal(r.stats.reddedilen, 1);
  assert.equal(dd.k['real bedford'], undefined);
  assert.match(ai.prompts[0], /Real Bedford/);
  assert.doesNotMatch(ai.prompts[0], /"ad":"Real Madrid U19"/);
});

