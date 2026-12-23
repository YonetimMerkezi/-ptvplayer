import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchNextItems, deepLink, parseDeepLink, watchNextPayload, homeRowsPayload, HOME_ROW_LIMIT, WATCH_NEXT_LIMIT } from '../www/js/tvhome.js';

const P = (id, o = {}) => ({ id, kind: 'movie', name: 'Film ' + id, logo: 'http://x/' + id + '.jpg', pos: 600000, dur: 6000000, at: 1000, ...o });

test('watchNextItems: yarım kalanlar, en yeni üstte', () => {
  const r = watchNextItems([P('a', { at: 1 }), P('b', { at: 3 }), P('c', { at: 2 })]);
  assert.deepEqual(r.map((x) => x.id), ['b', 'c', 'a']);
  assert.equal(r[0].kind, 'movie');
  assert.equal(r[0].title, 'Film b');
  assert.equal(r[0].poster, 'http://x/b.jpg');
});

test('watchNextItems: bitmiş, çok kısa ve süresiz ilerleme elenir', () => {
  const r = watchNextItems([P('bitti', { pos: 5900000 }), P('kisa', { pos: 5000 }), P('suresiz', { dur: 0 }), P('ok')]);
  assert.deepEqual(r.map((x) => x.id), ['ok']);
});

test('watchNextItems: dizide yalnız en son bölüm', () => {
  const e = (id, parent, at) => ({ id, kind: 'episode', name: 'Dizi · ' + id, parent, pos: 100000, dur: 2400000, at, logo: '' });
  const r = watchNextItems([e('e1', 's1', 10), e('e2', 's1', 20), e('x1', 's2', 15), P('m', { at: 5 })]);
  assert.deepEqual(r.map((x) => x.id), ['e2', 'x1', 'm']);
  assert.equal(r[0].kind, 'episode');
  assert.equal(r[0].parent, 's1');
});

test('watchNextItems: sınır ve boş girdi', () => {
  const many = Array.from({ length: 20 }, (_, i) => P('m' + i, { at: i }));
  assert.equal(watchNextItems(many).length, WATCH_NEXT_LIMIT);
  assert.equal(watchNextItems(many, { limit: 3 }).length, 3);
  assert.deepEqual(watchNextItems(undefined), []);
  assert.deepEqual(watchNextItems([null, {}]), []);
});

test('deepLink ↔ parseDeepLink gidiş dönüş', () => {
  const u = deepLink({ src: 'abc', kind: 'episode', id: '12', parent: '3', pos: 123456.7 });
  assert.match(u, /^iptvpro:\/\/play\?/);
  assert.deepEqual(parseDeepLink(u), { src: 'abc', kind: 'episode', id: '12', parent: '3', pos: 123457 });
  assert.deepEqual(parseDeepLink(deepLink({ kind: 'movie', id: 'x y/z' })), { src: '', kind: 'movie', id: 'x y/z', parent: '', pos: 0 });
  assert.deepEqual(parseDeepLink(deepLink({ kind: 'live', id: '7', src: 's' })), { src: 's', kind: 'live', id: '7', parent: '', pos: 0 });
});

test('parseDeepLink: yabancı ve bozuk bağlantılar reddedilir', () => {
  for (const u of [null, undefined, '', 'http://x', 'iptvpro://play', 'iptvpro://play?kind=movie', 'iptvpro://play?id=1', 'iptvpro://play?kind=hack&id=1', 'iptvpro://other?kind=movie&id=1']) assert.equal(parseDeepLink(u), null, String(u));
});

test('watchNextPayload: her satıra derin bağlantı eklenir', () => {
  const items = watchNextItems([P('a'), { id: 'e1', kind: 'episode', name: 'D · E1', parent: 's1', pos: 90000, dur: 1800000, at: 5 }]);
  const r = watchNextPayload(items, 'SRC');
  assert.equal(r.length, 2);
  for (const it of r) {
    const d = parseDeepLink(it.uri);
    assert.equal(d.src, 'SRC');
    assert.equal(d.id, it.id);
    assert.equal(d.kind, it.kind);
  }
  assert.equal(parseDeepLink(r.find((x) => x.kind === 'episode').uri).parent, 's1');
});

test('deepLink: dizi sayfası ve ayrıntı (view) bayrağı gidiş dönüş yapar, bayraksız bağlantı eski biçimde kalır', () => {
  assert.deepEqual(parseDeepLink(deepLink({ src: 's', kind: 'series', id: '9', view: true })), { src: 's', kind: 'series', id: '9', parent: '', pos: 0, view: true });
  assert.deepEqual(parseDeepLink(deepLink({ src: 's', kind: 'movie', id: '4', view: true })), { src: 's', kind: 'movie', id: '4', parent: '', pos: 0, view: true });
  assert.ok(!('view' in parseDeepLink(deepLink({ src: 's', kind: 'movie', id: '4' }))), 'Devam et bağlantısı doğrudan oynatmalı');
  assert.equal(parseDeepLink('iptvpro://play?kind=series&id=1&view=0').view, undefined);
});

test('homeRowsPayload: satırlar sırayla, film ve dizi (yeni ya da favori) ayrıntıya, kanal yayına gider', () => {
  const rows = homeRowsPayload({
    movies: [{ id: 'm1', title: 'Film 1', poster: 'http://x/1.jpg' }],
    series: [{ id: 's1', title: 'Dizi 1', poster: '' }],
    live: [{ id: 'c1', title: 'Kanal 1', poster: 'http://x/c.png' }],
    favMovies: [{ id: 'm2', title: 'Film 2', poster: 'http://x/2.jpg' }],
    favSeries: [{ id: 's2', title: 'Dizi 2', poster: '' }],
  }, 'SRC');
  assert.deepEqual(rows.map((r) => r.key), ['movies', 'series', 'live', 'favMovies', 'favSeries']);
  assert.deepEqual(rows.map((r) => r.title), ['Yeni eklenen filmler', 'Yeni eklenen diziler', 'Favori kanallar', 'Favori filmler', 'Favori diziler']);
  const [m, s, l, fm, fs] = rows.map((r) => parseDeepLink(r.items[0].uri));
  assert.deepEqual([m.kind, m.view, m.src, m.id], ['movie', true, 'SRC', 'm1']);
  assert.deepEqual([s.kind, s.view, s.id], ['series', true, 's1']);
  assert.deepEqual([l.kind, l.view, l.id], ['live', undefined, 'c1']);
  assert.deepEqual([fm.kind, fm.view, fm.id], ['movie', true, 'm2']);
  assert.deepEqual([fs.kind, fs.view, fs.id], ['series', true, 's2']);
  assert.equal(rows[0].items[0].poster, 'http://x/1.jpg');
});

test('homeRowsPayload: İngilizce adlar, boş/eksik girdi, kimliksiz kart ve sınır', () => {
  assert.deepEqual(homeRowsPayload({}, 'S', 'en').map((r) => r.title), ['Newly added movies', 'Newly added series', 'Favorite channels', 'Favorite movies', 'Favorite series']);
  assert.deepEqual(homeRowsPayload(undefined, 'S').map((r) => r.items.length), [0, 0, 0, 0, 0]);
  const many = Array.from({ length: 30 }, (_, i) => ({ id: i, title: 'F' + i }));
  const r = homeRowsPayload({ movies: [...many, null, { title: 'kimliksiz' }, { id: 'x' }] }, 'S');
  assert.equal(r[0].items.length, HOME_ROW_LIMIT);
  assert.equal(HOME_ROW_LIMIT, 30, 'satır başına kart sayısı');
  assert.equal(homeRowsPayload({ movies: [null, { title: 'kimliksiz' }, { id: 'x' }] }, 'S')[0].items.length, 0);
});

test('homeRowsPayload: film satırı sağlayıcı kategorisinden doluysa satır o kategorinin adını alır, öteki satırlar değişmez', () => {
  const rows = { movies: [{ id: 'm1', title: 'F' }] };
  assert.deepEqual(homeRowsPayload(rows, 'S', 'tr', { moviesTitle: 'TR | VİZYON FİLMLERİ' }).map((r) => r.title), ['TR | VİZYON FİLMLERİ', 'Yeni eklenen diziler', 'Favori kanallar', 'Favori filmler', 'Favori diziler']);
  assert.equal(homeRowsPayload(rows, 'S', 'en', { moviesTitle: 'Vizyon Filmleri' })[0].title, 'Vizyon Filmleri', 'kategori adı çevrilmez');
  assert.equal(homeRowsPayload(rows, 'S', 'tr', { moviesTitle: '' })[0].title, 'Yeni eklenen filmler');
  assert.equal(homeRowsPayload(rows, 'S', 'tr')[0].title, 'Yeni eklenen filmler');
  assert.ok(!homeRowsPayload(rows, 'S', 'tr', { moviesTitle: 'X' }).slice(1).some((r) => r.title === 'X'));
});
