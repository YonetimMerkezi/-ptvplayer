// Maç listesinin kapsamı: önemli ligler ve turnuvalar
import test from 'node:test';
import assert from 'node:assert/strict';
import { isImportant } from '../www/js/sports-kapsam.js';

const m = (lgName, grp, extra = {}) => ({ lg: 'ls:x', lgName, grp, src: 'ls', home: { name: 'A' }, away: { name: 'B' }, ...extra });

test('ESPN ligleri girer; milli hazırlık maçı yalnız Türkiye oynuyorsa', () => {
  assert.ok(isImportant({ lg: 'eng.1', home: { name: 'A' }, away: { name: 'B' } }));
  assert.ok(!isImportant({ lg: 'fifa.friendly', home: { name: 'Brazil' }, away: { name: 'Japan' } }));
  assert.ok(isImportant({ lg: 'fifa.friendly', home: { name: 'Türkiye' }, away: { name: 'Japan' } }));
});

test('Türkiye: resmî ligler ve kupa girer, amatör ligler girmez', () => {
  for (const n of ['Türkiye · Süper Lig', 'Türkiye · 1. Lig', 'Türkiye · 2. Lig · Beyaz Grup', 'Türkiye · 3. Lig · 4. Grup', 'Türkiye · Türkiye Kupası', 'TFF 2. Lig']) assert.ok(isImportant(m(n, 'tr')), n);
  assert.ok(!isImportant(m('Türkiye · Bölgesel Amatör Lig', 'tr')));
});

test('Avrupa turnuvaları ve büyük milli turnuvalar girer; diğer kıtaların kulüp turnuvaları girmez', () => {
  for (const [n, g] of [
    ['Avrupa · UEFA Champions League', 'int'],
    ['UEFA Şampiyonlar Ligi', 'eu'],
    ['Europe · UEFA Europa Conference League', 'int'],
    ['UEFA Uluslar Ligi', 'int'],
    ['Dünya · World Cup Qualification Europe', 'int'],
    ['Dünya · World Cup Qualification South America', 'conmebol'],
    ['Copa America', 'conmebol'],
    ['Avrupa · European Championship Qualification', 'int'],
  ]) assert.ok(isImportant(m(n, g)), n);
  for (const [n, g] of [['CAF Champions League', 'caf'], ['AFC Champions League Elite', 'afc'], ['CONCACAF Nations League', 'concacaf'], ['Asya · Gulf Cup', 'afc']]) assert.ok(!isImportant(m(n, g)), n);
});

test('Ülke ligleri: yalnız seçili ülkelerin birinci ligleri ve büyük 5 ligin kupaları', () => {
  for (const n of [
    'İngiltere · Premier League', 'İngiltere · FA Cup', 'İngiltere · Carabao Cup', 'İspanya · LaLiga', 'İspanya · Copa del Rey', 'İtalya · Serie A', 'İtalya · Coppa Italia',
    'Almanya · Bundesliga', 'Almanya · DFB Pokal', 'Fransa · Ligue 1', 'Hollanda · Eredivisie', 'Portekiz · Liga Portugal', 'Belçika · Pro League', 'İskoçya · Premiership',
    'Suudi Arabistan · Pro League',
  ]) assert.ok(isImportant(m(n, 'eu')), n);
  for (const n of [
    'İngiltere · Championship', 'İngiltere · Premier League 2', 'İngiltere · National League', 'Almanya · 2. Bundesliga', 'Avusturya · Bundesliga', 'Brezilya · Serie A',
    'Rusya · Premier League', 'İspanya · LaLiga 2', 'Fransa · Ligue 2', 'Yunanistan · Super League', 'Hungary · NB I', 'Portekiz · Liga Portugal 2',
  ]) assert.ok(!isImportant(m(n, 'eu')), n);
});

test('API-Football ve yayın akışı yazımları', () => {
  assert.ok(isImportant({ lg: 'af:39', lgName: 'İngiltere · Premier League', grp: 'eu', src: 'af' }));
  assert.ok(isImportant({ lg: 'se:x', lgName: 'Premier Lig', grp: 'eu', src: 'se' }));
  assert.ok(isImportant({ lg: 'se:x', lgName: 'İspanya Kral Kupası Copa Del Rey', grp: 'eu', src: 'se' }));
  assert.ok(!isImportant({ lg: 'se:x', lgName: 'Rusya Premier Lig', grp: 'oth', src: 'se' }));
  assert.ok(isImportant({ lg: 'se:x', lgName: 'Hazırlık Maçı', grp: 'int', src: 'se', home: { name: 'Galatasaray' }, away: { name: 'X' } }), 'Türkiye’de yayınlanan hazırlık maçı');
  assert.ok(!isImportant(m('Dünya · Club Friendlies', 'int')));
});
