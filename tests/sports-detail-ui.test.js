// Maç ayrıntısı ekranı: kaynak denetimi (DOM gerektiren tam davranış değil, kritik dallanma regex ile doğrulanır).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const det = kaynak('www/js/sports-detail-ui.js');

test('ayrıntı: ESPN özeti yalnız bilinen 12 ESPN liginde denenir; bilinmeyen ligde (ör. TFF 2. Lig) LiveScore karşılığı da yoksa "ayrıntı yok" gösterilir, ESPN\'e sorulmaz', () => {
  // TFF 2. Lig gibi LEAGUES listesinde olmayan bir yarışmanın maçı LiveScore'dan (src:'ls') ya da yayın sitesinden (src:'se') gelir;
  // ikisi de bulunamazsa eskiden koşulsuz loadSummary (ESPN) denenir, ESPN bu ligi tanımadığı için "HTTP 400" ya da zaman
  // aşımıyla sonuçlanırdı. Artık yalnız leagueOf(m.lg) biliniyorsa (LEAGUES'teki 12 ligden biriyse) ESPN denenir.
  assert.match(det, /import \{ ESPN_BASES, LEAGUES, leagueOf, findPrograms, dayStart, dayLabel, noScore \} from '\.\/sports\.js';/);
  assert.match(det, /\} else if \(leagueOf\(m\.lg\)\) data = await loadSummary\(\{ net: env\.net, match: m, base \}\);/);
  assert.match(det, /else data = \{ status: null, home: \{ score: null \}, away: \{ score: null \}, venue: '', city: '', attendance: 0, referee: '', events: \[\], lineups: \{\}, intl: \[\], empty: true, lsOnly: true, evNote: lsNote \};/);
});

test('ayrıntı: LiveScore\'da bulunamayan yayın sitesi maçı için Mackolik de denenir (ör. TFF 2/3. Lig); orada bulunursa en azından skor ve durum gösterilir', () => {
  // "Farklı bir kaynak bul" geri bildirimi: LiveScore'un da zayıf kaldığı alt liglerde (TFF 2/3. Lig) Mackolik ikinci bir
  // yedek olarak denenir; bulunursa olay/kadro olmasa da skor ve durum "ayrıntı yok" yerine gösterilir.
  assert.match(det, /let mkFound = null; \/\/ LiveScore'da da bulunamayan yayın sitesi maçının Mackolik karşılığı/);
  assert.match(det, /if \(!lm && !mkFound && \(m\.src === 'se' \|\| m\.src === 'tsdb'\) && m\.t - now\(\) < LS_LOOKAHEAD_MS && \(force \|\| !mkTriedAt \|\| now\(\) - mkTriedAt > LS_RETRY_MS\)\) \{/);
  assert.match(det, /mkFound = findLsMatch\(m, c\.matches\);/);
  assert.match(det, /\} else if \(!lm && mkFound\) \{/);
  assert.match(det, /data = \{ status: \{ state: mkFound\.state, text: mkFound\.text, off: mkFound\.off \}, home: \{ score: mkFound\.home\.score \}, away: \{ score: mkFound\.away\.score \},.*lsOnly: true, evNote: '' \};/);
  // Mackolik'te de bulunamazsa eski "ayrıntı yok" notu Mackolik'in nedenini de kullanabilir
  assert.match(det, /evNote: lsNote \|\| mkNote \};/);
  // maç LiveScore (ya da Mackolik) karşılığıyla canlıdan bitmişe geçince bir tur daha yenilenir (son skor/istatistik için)
  assert.match(det, /if \(\(m\.src === 'ls' \|\| lsFound \|\| mkFound\) && was === 'in' && live\(\) === 'post' && !err\) setTimeout/);
});

test('ayrıntı: LiveScore gün listesinde maç bulunsa da ayrıntı (scoreboard/olaylar) isteği zaman aşımına uğrarsa gün listesindeki skor ve durum boşa düşmez', () => {
  // Gerçek örnek: Ankaraspor-Elazığspor (TFF 2. Lig) gün listesinde 0-3/MS olarak geliyordu ama kullanıcının ağında ayrıntı
  // isteği zaman aşımına uğruyordu; eskiden bu durumda skor da durum da null kalıp "ayrıntı alınamadı" gösteriliyordu.
  assert.match(det, /status: r\.status \|\| \(prev && prev\.status\) \|\| \{ state: lm\.state, text: lm\.text, off: lm\.off \},/);
  assert.match(det, /home: \{ score: r\.home \? r\.home\.score : prev \? prev\.home\.score : lm\.home\.score \},/);
  assert.match(det, /away: \{ score: r\.away \? r\.away\.score : prev \? prev\.away\.score : lm\.away\.score \},/);
});
