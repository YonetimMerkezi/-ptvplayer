import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const kaynak = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('kaynak nöbeti: uygulamanın kendi ayrıştırıcılarıyla gerçek sayfaları okur, bozulanı sorun kaydına yazar', () => {
  const js = kaynak('scripts/kaynak-nobeti.mjs');
  const yml = kaynak('.github/workflows/kaynak-nobeti.yml');
  for (const f of ['parseSporEkrani', 'parseSahadan', 'parseLiveSoccerTv', 'loadTvDay', 'loadLiveScoreDay', 'loadMackolikDay', 'parseScoreboard', 'parseFilmSchedule', 'parse1001', 'VIZYON_SOURCES']) {
    assert.ok(js.includes(f), `${f} denetleniyor`);
  }
  assert.match(js, /durum: r\.durum \|\| \(low \? \(c\.uyar \? 'uyari' : 'bozuk'\) : 'tamam'\)/, 'az kayıt: bozuk (olağan olabilecek kaynakta uyarı)');
  assert.match(js, /ham\/\$\{id\}-\$\{n\}\.\$\{ext\}/, 'ham yanıtlar saklanır');
  assert.match(yml, /cron: '41 4 \* \* \*'/, 'her gün');
  assert.match(yml, /issues: write/);
  assert.match(yml, /gh issue create --title "Kaynak nöbeti: \$BOZUK kaynak bozuk"/);
  assert.match(yml, /gh issue close "\$NUM"/, 'düzelince kayıt kapanır');
  assert.match(yml, /git push -f [^\n]* nobet-data/, 'rapor ayrı dala; APK derlenmez');
});

test('rehber işi saatlik denenir, taze rehber varsa zamanlanmış çalışma hemen biter', () => {
  const yml = kaynak('.github/workflows/epg-build.yml');
  assert.match(yml, /cron: '17 \* \* \* \*'/);
  assert.match(yml, /if \[ "\$YAS" -lt 165 \]; then echo "atla=true"/);
  assert.match(yml, /if \[ "\$\{\{ github\.event_name \}\}" != "schedule" \]; then echo "atla=false"/, 'elle ve kod değişince her zaman derlenir');
  assert.match(yml, /name: Kaynakları sına ve birleştir\n\s+if: steps\.taze\.outputs\.atla != 'true'/);
});
