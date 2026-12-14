import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeroLive, DELAY_MS, AUTO_DELAYS, autoDelayOf, normalizeAutoDelay } from '../www/js/hero-live.js';
import { CINE_MS } from '../www/js/hero-trailer.js';

function setup(over = {}) {
  const log = [];
  let now = 0;
  const timers = [];
  const state = { canPlay: true, playing: null };
  const hl = createHeroLive({
    can: () => state.canPlay,
    active: (it) => state.playing === it.id,
    start: (it) => {
      state.playing = it.id;
      log.push('start ' + it.id);
    },
    stop: () => {
      if (state.playing != null) log.push('stop');
      state.playing = null;
    },
    setTimer: (f, ms) => {
      timers.push({ f, at: now + ms, id: timers.length + 1, live: true });
      return timers.length;
    },
    clearTimer: (id) => {
      const t = timers[id - 1];
      if (t) t.live = false;
    },
    ...over,
  });
  const tick = (ms) => {
    now += ms;
    for (const t of timers) if (t.live && t.at <= now) { t.live = false; t.f(); }
  };
  return { hl, log, tick, state };
}
const ch = (id) => ({ id, kind: 'live' });

test('odak kanala gelince DELAY_MS sonra yayın başlar; hızlı gezerken yalnız son kanal açılır', () => {
  const { hl, log, tick } = setup();
  hl.focus(ch('a'));
  tick(DELAY_MS - 100);
  assert.deepEqual(log, []);
  hl.focus(ch('b')); // bekleme yeniden başlar
  tick(DELAY_MS - 100);
  assert.deepEqual(log, []);
  tick(200);
  assert.deepEqual(log, ['start b']);
});

test('eski yayın yenisi başlayana dek sürer (araya stop girmez); aynı kanala yeniden odak yeni başlatma yapmaz', () => {
  const { hl, log, tick } = setup();
  hl.focus(ch('a'));
  tick(DELAY_MS);
  hl.focus(ch('b'));
  assert.deepEqual(log, ['start a']);
  tick(DELAY_MS);
  assert.deepEqual(log, ['start a', 'start b']);
  hl.focus(ch('b'));
  tick(DELAY_MS * 2);
  assert.deepEqual(log, ['start a', 'start b']);
});

test('aynı kanal beklerken yeniden çizilirse (ana sayfa vitrini sık çizilir) bekleme baştan başlamaz: yayın zamanında başlar', () => {
  const { hl, log, tick } = setup();
  hl.focus(ch('a'));
  for (let i = 0; i < 6; i++) {
    tick(DELAY_MS / 4);
    hl.focus(ch('a'));
  }
  assert.deepEqual(log, ['start a'], 'yeniden çizimler sayacı sıfırlamadı');
  hl.focus(ch('b'));
  tick(DELAY_MS / 2);
  hl.focus(ch('b'));
  tick(DELAY_MS / 2);
  assert.deepEqual(log, ['start a', 'start b']);
});

test('engel yoklaması (saniyede bir resume) bekleyen sayacı sıfırlamaz: yayın gecikme dolunca başlar; bekleme yokken resume yeniden dener', () => {
  const { hl, log, tick, state } = setup();
  hl.focus(ch('a'));
  for (let i = 0; i < 3; i++) {
    tick(1000);
    hl.resume();
  }
  assert.deepEqual(log, ['start a'], 'her saniye resume olsa da 2 sn dolunca başladı');
  hl.pause();
  assert.deepEqual(log, ['start a', 'stop']);
  hl.resume();
  tick(DELAY_MS);
  assert.deepEqual(log, ['start a', 'stop', 'start a'], 'engel kalkınca odaktaki kanal yeniden başlar');
  state.canPlay = false;
});

test('oynatılamıyorsa (ayar kapalı / çocuk modu) açık yayın kapanır ve bekleyen başlatma iptal olur', () => {
  const { hl, log, tick, state } = setup();
  hl.focus(ch('a'));
  tick(DELAY_MS);
  state.canPlay = false;
  hl.focus(ch('b'));
  assert.deepEqual(log, ['start a', 'stop']);
  tick(DELAY_MS * 3);
  assert.deepEqual(log, ['start a', 'stop']);
  assert.equal(hl.pending(), false);
});

test('kanal olmayan öğe (film) yayın başlatmaz', () => {
  const { hl, log, tick } = setup();
  hl.focus({ id: 'm', kind: 'movie' });
  tick(DELAY_MS * 2);
  assert.deepEqual(log, []);
});

test('pause: yayın durur, odaktaki kanal hatırlanır; resume ile engel kalkınca yeniden başlar', () => {
  const { hl, log, tick, state } = setup();
  hl.focus(ch('a'));
  tick(DELAY_MS);
  state.canPlay = false;
  hl.pause();
  assert.deepEqual(log, ['start a', 'stop']);
  assert.equal(hl.current().id, 'a');
  tick(DELAY_MS * 2);
  state.canPlay = true;
  hl.resume();
  tick(DELAY_MS);
  assert.deepEqual(log, ['start a', 'stop', 'start a']);
});

test('resume: yayın zaten odaktaki kanaldaysa hiçbir şey yapmaz', () => {
  const { hl, log, tick } = setup();
  hl.focus(ch('a'));
  tick(DELAY_MS);
  hl.resume();
  tick(DELAY_MS * 2);
  assert.deepEqual(log, ['start a']);
});

test('stop: vitrin kapanınca yayın durur, bekleyen başlatma ve hatırlanan kanal silinir', () => {
  const { hl, log, tick } = setup();
  hl.focus(ch('a'));
  tick(DELAY_MS);
  hl.focus(ch('b'));
  hl.stop();
  tick(DELAY_MS * 3);
  assert.deepEqual(log, ['start a', 'stop']);
  assert.equal(hl.current(), null);
  hl.resume();
  tick(DELAY_MS * 2);
  assert.deepEqual(log, ['start a', 'stop']);
});

test('bekleme dolduğunda koşul değiştiyse (tam ekran açıldı) başlatılmaz', () => {
  const { hl, log, tick, state } = setup();
  hl.focus(ch('a'));
  state.canPlay = false;
  tick(DELAY_MS * 2);
  assert.deepEqual(log, []);
});

test('canlı önizleme gezinirken kasmasın diye odakta 2 sn durunca başlar', () => {
  assert.equal(DELAY_MS, 2000);
});

test('Otomatik oynatma gecikmesi ayarı: dört seçenek, varsayılan Orta (kanal 2 sn, fragman 3 sn); süre her odakta ayardan yeniden okunur', () => {
  assert.deepEqual(AUTO_DELAYS.map(([k]) => k), ['short', 'normal', 'long', 'xlong']);
  assert.deepEqual(autoDelayOf(undefined), { live: 2000, trailer: 3000 });
  assert.deepEqual(autoDelayOf('long'), { live: 3000, trailer: 5000 });
  assert.equal(normalizeAutoDelay('saçma'), 'normal');
  let d = 1000;
  const { hl, log, tick } = setup({ delay: () => d });
  hl.focus(ch('a'));
  tick(999);
  assert.deepEqual(log, []);
  tick(1);
  assert.deepEqual(log, ['start a']);
  d = 5000; // ayar değişti
  hl.focus(ch('b'));
  tick(4999);
  assert.deepEqual(log, ['start a']);
  tick(1);
  assert.deepEqual(log, ['start a', 'start b']);
});

test('sinema kipi (fragman gibi): yayın oynayınca CINE_MS sonra arayüz solar; tekrar gelen "oynuyor" bildirimi bekleme sayacını baştan başlatmaz', () => {
  const cine = [];
  const { hl, tick } = setup({ setCine: (on) => cine.push(on) });
  hl.focus(ch('a'));
  tick(DELAY_MS);
  hl.playback('loading');
  tick(CINE_MS * 2);
  assert.deepEqual(cine, [], 'yüklenirken solmaz');
  hl.playback('playing');
  for (let i = 0; i < 10; i++) { tick(CINE_MS / 10 - 1); hl.playback('playing'); } // vitrin her çizimde durumu yeniden bildirir
  tick(10);
  assert.deepEqual(cine, [true]);
  assert.equal(hl.cine, true);
  hl.playback('buffering'); // kısa takılma sinema kipini bozmaz
  assert.equal(hl.cine, true);
});

test('sinema kipinde tuş/dokunuş arayüzü geri getirir, hareketsiz kalınca yine solar; yayın durunca, kanal değişince ve vitrin kapanınca arayüz geri gelir', () => {
  const cine = [];
  const { hl, tick } = setup({ setCine: (on) => cine.push(on) });
  hl.activity(); // yayın yokken etkinlik bir şey yapmaz
  hl.focus(ch('a'));
  tick(DELAY_MS);
  hl.playback('playing');
  tick(CINE_MS);
  hl.activity();
  assert.deepEqual(cine, [true, false]);
  tick(CINE_MS - 1);
  hl.activity(); // gezinirken arayüz kaybolmaz
  tick(CINE_MS - 1);
  assert.deepEqual(cine, [true, false]);
  tick(1);
  assert.deepEqual(cine, [true, false, true]);
  hl.playback('error');
  assert.deepEqual(cine, [true, false, true, false]);
  tick(CINE_MS * 2);
  assert.equal(hl.cine, false, 'hata sonrası solmaz');
  hl.playback('playing');
  tick(CINE_MS);
  hl.focus(ch('a')); // aynı kanal yeniden çizildi: sinema kipi sürer
  assert.equal(hl.cine, true);
  hl.focus(ch('b')); // başka kanal
  assert.equal(hl.cine, false);
  hl.playback('playing');
  hl.playback('loading');
  hl.playback('playing');
  tick(CINE_MS);
  assert.equal(hl.cine, true);
  hl.pause();
  assert.equal(hl.cine, false);
  hl.playback('playing');
  hl.playback('idle');
  hl.playback('playing');
  tick(CINE_MS);
  hl.stop();
  assert.equal(hl.cine, false);
  assert.equal(cine.at(-1), false);
});
