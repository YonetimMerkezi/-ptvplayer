import test from 'node:test';
import assert from 'node:assert/strict';
import { CHANGELOG, LATEST_ID, unseenEntries, latestNotes } from '../www/js/changelog.js';
import { CHANGELOG_EN, localizedEntry, latestNotesEn } from '../www/js/changelog-en.js';

test('kayıtlar: id\'ler azalan, benzersiz; her kaydın başlığı ve maddesi var', () => {
  const ids = CHANGELOG.map((e) => e.id);
  assert.deepEqual(ids, [...ids].sort((a, b) => b - a));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(LATEST_ID, ids[0]);
  for (const e of CHANGELOG) assert.ok(e.title && e.items.length > 0 && e.items.every((x) => x.length > 5));
});

test('görülmemişler: temiz kurulumda yok, kurulu kullanıcıda hepsi, sonra yalnız yeniler', () => {
  assert.equal(unseenEntries(null, false).length, 0);
  assert.equal(unseenEntries(null, true).length, CHANGELOG.length);
  assert.deepEqual(unseenEntries(LATEST_ID - 2, true).map((e) => e.id), [LATEST_ID, LATEST_ID - 1]);
  assert.equal(unseenEntries(LATEST_ID, true).length, 0);
});

test('güncelleme notu: en yeni kaydın maddeleri, 500 karakterin altında', () => {
  const n = latestNotes();
  assert.ok(n.startsWith('• ') && n.length <= 480);
  assert.equal(latestNotes([]), '');
});


test('İngilizce yenilikler: her çeviri var olan kayda ve aynı madde sayısına bağlı; en yeni kaydın çevirisi zorunlu', () => {
  for (const [id, en] of Object.entries(CHANGELOG_EN)) {
    const tr = CHANGELOG.find((e) => e.id === Number(id));
    assert.ok(tr, `${id} numaralı kayıt changelog.js'te yok`);
    assert.equal(en.items.length, tr.items.length, `${id}: madde sayısı Türkçesiyle aynı olmalı`);
    assert.ok(en.title && en.items.every((x) => x.length > 5 && !/[ğüşıöçĞÜŞİÖÇ]{2}/.test(x.replace(/Türk/g, ''))), `${id}: İngilizce metin Türkçe kalmamalı`);
  }
  assert.ok(CHANGELOG_EN[CHANGELOG[0].id], 'yeni kayıt eklerken changelog-en.js\'e İngilizcesini de ekleyin');
});

test('localizedEntry: yalnız İngilizce seçiliyken ve çeviri varsa değişir; eski kayıt Türkçe kalır', () => {
  const yeni = CHANGELOG[0];
  assert.equal(localizedEntry(yeni, 'tr'), yeni);
  assert.equal(localizedEntry(yeni, 'en').title, CHANGELOG_EN[yeni.id].title);
  assert.equal(localizedEntry(yeni, 'en').id, yeni.id);
  const eski = CHANGELOG[CHANGELOG.length - 1];
  assert.equal(localizedEntry(eski, 'en'), eski);
  const bozuk = { id: yeni.id, title: 'x', items: [...yeni.items, 'a'] }; // madde sayısı tutmuyorsa Türkçe kalır (en yeni kaydın madde sayısından bağımsız)
  assert.equal(localizedEntry(bozuk, 'en'), bozuk);
  assert.equal(localizedEntry(null, 'en'), null);
});

test('güncelleme notu (İngilizce): en yeni kaydın maddeleri, 480 karakter sınırı; çeviri yoksa boş', () => {
  const n = latestNotesEn(CHANGELOG);
  assert.ok(n.startsWith('• ') && n.length <= 480, `uzunluk ${n.length}`);
  assert.equal(n.split('\n').length, CHANGELOG[0].items.length);
  assert.equal(latestNotesEn([]), '');
  assert.equal(latestNotesEn([{ id: 1, title: 'x', items: ['y'] }]), '');
});
