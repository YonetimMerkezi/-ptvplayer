import test from 'node:test';
import assert from 'node:assert/strict';
import { trackLang, decideTracks, normalizeAudioLang, normalizeSubLang, AUDIO_LANGS, SUB_LANGS } from '../www/js/langpref.js';

test('trackLang: kod (bölgeli de) ve ad ile tanır; bilinmeyen boş', () => {
  assert.equal(trackLang({ lang: 'tr' }), 'tr');
  assert.equal(trackLang({ lang: 'tur' }), 'tr');
  assert.equal(trackLang({ lang: 'en-US' }), 'en');
  assert.equal(trackLang({ lang: 'deu' }), 'de');
  assert.equal(trackLang({ label: 'Türkçe' }), 'tr');
  assert.equal(trackLang({ label: 'TUR' }), 'tr');
  assert.equal(trackLang({ label: 'İngilizce (5.1)' }), 'en');
  assert.equal(trackLang({ label: 'English' }), 'en');
  assert.equal(trackLang({ label: 'Arapça' }), 'ar');
  assert.equal(trackLang({ lang: 'und', label: 'Ses 2' }), '');
  assert.equal(trackLang({ label: 'Ses 1' }), '');
  assert.equal(trackLang(null), '');
  // kod ad kalıbından önceliklidir
  assert.equal(trackLang({ lang: 'en', label: 'Türkçe dublaj' }), 'en');
});

const A = (id, lang, sel = false) => ({ id, lang, label: lang, selected: sel });
const T = { audio: [A('0:0', 'tr', true), A('1:0', 'en')], text: [A('2:0', 'tr'), A('3:0', 'en')], textOn: false };

test('decideTracks: varsayılan (otomatik) hiçbir şeye dokunmaz', () => {
  assert.deepEqual(decideTracks(T, { audio: 'auto', sub: 'auto' }), { audio: null, text: null });
  assert.deepEqual(decideTracks(T, undefined), { audio: null, text: null });
});

test('decideTracks: tercih edilen ses seçilir; zaten seçiliyse dokunulmaz', () => {
  assert.deepEqual(decideTracks(T, { audio: 'en', sub: 'auto' }), { audio: '1:0', text: null });
  assert.deepEqual(decideTracks(T, { audio: 'tr', sub: 'auto' }), { audio: null, text: null });
});

test('decideTracks: ses yoksa altyazı (yalnız-yoksa seçeneği açıkken)', () => {
  // Almanca ses yok → Türkçe altyazı açılır
  assert.deepEqual(decideTracks(T, { audio: 'de', sub: 'tr', subIfMissing: true }), { audio: null, text: '2:0' });
  // tercih edilen ses var → altyazı açılmaz
  assert.deepEqual(decideTracks(T, { audio: 'en', sub: 'tr', subIfMissing: true }), { audio: '1:0', text: null });
  // seçenek kapalıysa altyazı hep açılır
  assert.deepEqual(decideTracks(T, { audio: 'en', sub: 'tr', subIfMissing: false }), { audio: '1:0', text: '2:0' });
  // ses tercihi otomatikse altyazı dili doğrudan açılır
  assert.deepEqual(decideTracks(T, { audio: 'auto', sub: 'en', subIfMissing: true }), { audio: null, text: '3:0' });
});

test('decideTracks: izlerin dili hiç bilinmiyorsa “ses yok” denmez; altyazı kapat', () => {
  const unk = { audio: [{ id: '0:0', label: 'Ses 1', selected: true }], text: [A('2:0', 'tr')], textOn: false };
  assert.deepEqual(decideTracks(unk, { audio: 'de', sub: 'tr', subIfMissing: true }), { audio: null, text: null });
  assert.deepEqual(decideTracks({ ...T, textOn: true }, { audio: 'auto', sub: 'off' }), { audio: null, text: 'off' });
  assert.deepEqual(decideTracks({ ...T, textOn: false }, { audio: 'auto', sub: 'off' }), { audio: null, text: null });
  assert.deepEqual(decideTracks({ audio: [], text: [], textOn: false }, { audio: 'en', sub: 'tr' }), { audio: null, text: null });
});

test('decideTracks: Türkçe dublajda Türkçe altyazı açılmaz, ses tercihi otomatik olsa da (altyazı dili Türkçe)', () => {
  assert.deepEqual(decideTracks(T, { audio: 'auto', sub: 'tr', subIfMissing: true }), { audio: null, text: null }, 'çalan ses Türkçe: altyazı açılmaz');
  assert.deepEqual(decideTracks(T, { audio: 'auto', sub: 'tr', subIfMissing: false }), { audio: null, text: '2:0' }, 'seçenek kapalıysa açılır');
  const enAudio = { audio: [A('0:0', 'en', true), A('1:0', 'tr')], text: [A('2:0', 'tr')], textOn: false };
  assert.deepEqual(decideTracks(enAudio, { audio: 'auto', sub: 'tr', subIfMissing: true }), { audio: null, text: '2:0' }, 'çalan ses İngilizce: Türkçe altyazı açılır');
});

test('decideTracks: kendiliğinden açık gelen aynı dilli altyazı kapatılır (tercih edilen ses var, ses otomatik ya da her şey otomatik)', () => {
  const dubWithSub = { audio: [A('0:0', 'tr', true), A('1:0', 'en')], text: [A('2:0', 'tr', true), A('3:0', 'en')], textOn: true };
  assert.deepEqual(decideTracks(dubWithSub, { audio: 'tr', sub: 'tr', subIfMissing: true }), { audio: null, text: 'off' }, 'ses Türkçe seçili, Türkçe altyazı da kendiliğinden açık');
  assert.deepEqual(decideTracks(dubWithSub, { audio: 'auto', sub: 'tr', subIfMissing: true }), { audio: null, text: 'off' });
  assert.deepEqual(decideTracks(dubWithSub, { audio: 'auto', sub: 'auto', subIfMissing: true }), { audio: null, text: 'off' }, 'her şey otomatikken de kural işler');
  assert.deepEqual(decideTracks(dubWithSub, undefined), { audio: null, text: 'off' });
  assert.deepEqual(decideTracks(dubWithSub, { audio: 'auto', sub: 'auto', subIfMissing: false }), { audio: null, text: null }, 'seçenek kapalı: dokunulmaz');
  assert.deepEqual(decideTracks(dubWithSub, { audio: 'tr', sub: 'tr', subIfMissing: false }), { audio: null, text: null }, 'seçenek kapalı + tercih edilen altyazı zaten açık');
});

test('decideTracks: başka dildeki açık altyazıya ve tercih edilen ses yokken açık gelene dokunulmaz', () => {
  const trAudioEnSub = { audio: [A('0:0', 'tr', true)], text: [A('2:0', 'en', true)], textOn: true };
  assert.deepEqual(decideTracks(trAudioEnSub, { audio: 'auto', sub: 'auto', subIfMissing: true }), { audio: null, text: null }, 'yabancı konuşma altyazısı kalır');
  const deMissing = { audio: [A('0:0', 'tr', true)], text: [A('2:0', 'tr', true)], textOn: true };
  assert.deepEqual(decideTracks(deMissing, { audio: 'de', sub: 'tr', subIfMissing: true }), { audio: null, text: null }, 'tercih edilen ses (Almanca) yok: Türkçe altyazı açık kalır');
  const unknownAudio = { audio: [{ id: '0:0', label: 'Ses 1', selected: true }], text: [A('2:0', 'tr', true)], textOn: true };
  assert.deepEqual(decideTracks(unknownAudio, { audio: 'auto', sub: 'auto', subIfMissing: true }), { audio: null, text: null }, 'ses dili bilinmiyor: dokunulmaz');
});

test('decideTracks: ses tercihiyle seçilen iz çalan ses sayılır (Türkçe sese geçilince Türkçe altyazı kapanır)', () => {
  const enPlaying = { audio: [A('0:0', 'en', true), A('1:0', 'tr')], text: [A('2:0', 'tr', true)], textOn: true };
  assert.deepEqual(decideTracks(enPlaying, { audio: 'tr', sub: 'tr', subIfMissing: true }), { audio: '1:0', text: 'off' });
});

test('decideTracks: zorunlu (forced) altyazı kapatılmaz; Türkçe altyazı açılırken tam altyazı zorunlu olana tercih edilir', () => {
  const F = (id, lang, sel = false, extra = {}) => ({ id, lang, label: lang, selected: sel, ...extra });
  const dubForced = { audio: [A('0:0', 'tr', true)], text: [F('2:0', 'tr', true, { forced: true }), F('3:0', 'tr')], textOn: true };
  assert.deepEqual(decideTracks(dubForced, { audio: 'auto', sub: 'auto', subIfMissing: true }), { audio: null, text: null }, 'forced bayrağı: dokunulmaz');
  const byName = { audio: [A('0:0', 'tr', true)], text: [{ id: '4:0', label: 'Turkish [Forced]', selected: true }], textOn: true };
  assert.deepEqual(decideTracks(byName, { audio: 'auto', sub: 'auto', subIfMissing: true }), { audio: null, text: null }, 'iz adında Forced: dokunulmaz');
  const enAudio = { audio: [A('0:0', 'en', true)], text: [F('2:0', 'tr', false, { forced: true }), F('3:0', 'tr')], textOn: false };
  assert.deepEqual(decideTracks(enAudio, { audio: 'auto', sub: 'tr', subIfMissing: true }), { audio: null, text: '3:0' }, 'tam altyazı seçilir');
  const onlyForced = { audio: [A('0:0', 'en', true)], text: [F('2:0', 'tr', false, { forced: true })], textOn: false };
  assert.deepEqual(decideTracks(onlyForced, { audio: 'auto', sub: 'tr', subIfMissing: true }), { audio: null, text: '2:0' }, 'yalnız zorunlu varsa o');
  // tam altyazı açıkken (Turkish) kapanır, zorunlu iz (Turkish [Forced]) yerinde kalır
  const shot = { audio: [{ id: '0:0', label: 'Turkish 6ch', selected: true }, { id: '1:0', label: 'French 6ch' }], text: [{ id: '3:0', label: 'English' }, { id: '4:0', label: 'Turkish [Forced]' }, { id: '5:0', label: 'Turkish', selected: true }], textOn: true };
  assert.deepEqual(decideTracks(shot, { audio: 'auto', sub: 'tr', subIfMissing: true }), { audio: null, text: 'off' });
});

test('normalize: bilinmeyen değer otomatiğe döner', () => {
  assert.equal(normalizeAudioLang('xx'), 'auto');
  assert.equal(normalizeAudioLang('de'), 'de');
  assert.equal(normalizeSubLang('off'), 'off');
  assert.equal(normalizeSubLang(undefined), 'auto');
  assert.ok(AUDIO_LANGS.length === SUB_LANGS.length - 1);
});
