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
