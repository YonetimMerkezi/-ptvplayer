// Yeni arayüz (Aşama 3): Spor, Medya merkezi, Vizyondakiler, Şaşırt beni sayfalarının vitrin yapısı kaynak bağları.
// Saf kurallar kendi test dosyalarındadır; burada eski arayüzün korunduğu ve vitrinin doğru yere bağlandığı doğrulanır.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('Spor (yeni arayüz): tek düzen, lig/gün satırları, maç kutusu, bant düğmeleri; 3 sütunlu TV düzeni yalnız eski arayüzde', () => {
  const ui = kaynak('www/js/sports-ui.js');
  const app = kaynak('www/js/app.js');
  assert.match(ui, /const tvUi = !nui && \(env\.tv != null/); // yeni arayüzde sütun düzeni yok
  assert.match(ui, /cls: tvUi \? 'sp-pg sp-tvx' : nui \? 'sp-pg sp-nui' : 'sp-pg'/);
  assert.match(ui, /html: tvUi \? tvHtml : phoneHtml/);
  assert.match(ui, /if \(nui\) \{\n\s+\/\/ Satırlar: lig bölümleri/);
  assert.match(ui, /if \(nui\) \{\n\s+\/\/ Satırlar: haftanın günleri/);
  assert.match(ui, /const putList = \(list, html\) => \{\n\s+dropSc\(list\);/); // boş/hata durumları vitrini bırakır
  assert.equal((ui.match(/\bput\(list,/g) || []).length, 1); // liste yazımı yalnız putList içinden (vitrini bırakarak)
  assert.match(ui, /const stateRank = \(m\) => \(m\.state === 'in' \? 0/); // canlı önce
  assert.match(ui, /data-sc="watch"/);
  assert.match(ui, /data-sc="detail"/);
  assert.match(ui, /data-sc="remind"/);
  assert.match(ui, /querySelectorAll\('\.sp-m, \.mc'\)/); // hatırlatıcı zili kutularda da güncellenir
  assert.match(app, /m\.openSports\(\{\n\s+nui: nuiOn\(\),/);
  const css = kaynak('www/css/app.css');
  assert.match(css, /\.sh \.mc \{ flex: none; width: var\(--sh-w\); height: var\(--sh-h\); \}/);
  assert.equal((css.match(/html\.kbd \.mc:focus/g) || []).length, 2); // odak halkası ve parıltı
});
