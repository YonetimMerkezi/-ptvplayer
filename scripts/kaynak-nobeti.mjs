// Kaynak nöbeti (GitHub Actions, her gün): uygulamanın dış kaynaklarını gerçek sayfalarla çeker, uygulamanın KENDİ ayrıştırıcılarıyla okur
// ve beklenen en az kayıt sayısıyla karşılaştırır. Sayfa düzeni değişen ya da kapanan kaynak, kullanıcı fark etmeden yakalanır.
// Çıktı (nobet-out/): rapor.json, rapor.md (iş özeti ve sorun kaydı metni), ham/ (her kaynağın ham yanıtı: ayrıştırıcı düzeltirken incelemek için).
// Durum: 'tamam' | 'uyari' (kaynak yanıt verdi ama az/boş; o gün olağan olabilir) | 'bozuk' (alınamadı, okunamadı ya da beklenenin altında).
// Kullanım: node scripts/kaynak-nobeti.mjs [çıktı-klasörü] [yalnız-kimlik,…]
import { mkdir, writeFile } from 'node:fs/promises';
import { createNet } from '../www/js/net.js';
import { istDayStart, parseTvdebugunList, AGG_URLS } from '../www/js/epg-free.js';
import { SE_BASE, SCHED_BASES, seUrl, seDateKey, parseSporEkrani, parseSahadan, parseLiveSoccerTv } from '../www/js/sports-se.js';
import { loadTvDay } from '../www/js/sports-tv.js';
import { loadLiveScoreDay } from '../www/js/sports-ls.js';
import { loadMackolikDay } from '../www/js/sports-mk.js';
import { guncelHafta } from '../www/js/sports-hafta.js';
import { ESPN_BASE, scoreboardLadder, joinBoards, parseScoreboard, CLUB_DICT_URLS } from '../www/js/sports.js';
import { SOURCES as VIZYON_SOURCES, pagePlot } from '../www/js/vizyon.js';
import { FILM_SCHEDULE_URL, parseFilmSchedule } from '../www/js/today-film-source.js';
import { parse1001, weekPageUrl } from '../www/js/series-flow.js';
import { CINEMETA } from '../www/js/cinemeta.js';
import { WD_API } from '../www/js/tr-names.js';
import { WDQS, WIKI_UA } from '../www/js/wdqs.js';
import { TRANSLATE_URL, parseTranslation } from '../www/js/translate.js';

const OUT = process.argv[2] || 'nobet-out';
const ONLY = new Set(String(process.argv[3] || '').split(',').filter(Boolean));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const RAW_MAX = 3 * 1024 * 1024;

const fetchImpl = (url, init = {}) => {
  const headers = new Headers({ 'user-agent': UA, accept: '*/*', 'accept-language': 'tr-TR,tr;q=0.9,en;q=0.8' });
  for (const [k, v] of new Headers(init.headers || {})) headers.set(k, v); // çağıranın başlığı (ör. Wikimedia için tanımlayıcı User-Agent) üstündür
  return fetch(url, { ...init, redirect: 'follow', headers });
};
const base = createNet({ fetchImpl, timeoutMs: 45000 });

// Kayıt tutan ağ katmanı: her yanıtın ham hali ham/<kimlik>-<sıra>.<uzantı> olarak saklanır
function recorder(id) {
  let n = 0;
  const save = async (url, body) => {
    n++;
    const ext = /^\s*[[{]/.test(body) ? 'json' : /^\s*</.test(body) ? (/<\?xml|<tv[\s>]/.test(body.slice(0, 300)) ? 'xml' : 'html') : 'txt';
    await writeFile(`${OUT}/ham/${id}-${n}.${ext}`, `<!-- ${url} -->\n` + body.slice(0, RAW_MAX)).catch(() => {});
  };
  const text = async (url, opts = {}) => {
    const t = await base.text(url, opts);
    await save(url, t);
    return t;
  };
  const json = async (url, opts = {}) => {
    const t = await text(url, opts);
    try {
      return JSON.parse(t.replace(/^﻿/, ''));
    } catch {
      throw new Error('Sunucu JSON yerine başka bir yanıt verdi');
    }
  };
  return { text, json, read: base.read };
}

const now = Date.now();
const day = istDayStart(now, 0);
const msg = (e) => String((e && (e.detail || e.message)) || e || 'hata').replace(/\s+/g, ' ').slice(0, 160);

// Denetimler: run(net) → { n, detay?, durum? } ; n < min ise 'bozuk' (uyar: true ise 'uyari')
const CHECKS = [
  // ---- TV rehberi (birleşik dosya ve kaynakları; rehber işinin status.json'undan)
  {
    id: 'rehber', ad: 'Birleşik TV rehberi', grup: 'Rehber', min: 60,
    run: async (net) => {
      const st = await net.json(AGG_URLS[0].replace(/epg\.json$/, 'status.json') + '?t=' + now);
      const yas = Math.round((now - Number(st.at || 0)) / 60000);
      const olu = (st.sources || []).filter((s) => !s.ok).map((s) => `${s.name}: ${s.error || 'geçersiz'}`);
      const detay = `${st.channels} kanal, ${st.programmes} program, ${yas} dk önce; ${(st.sources || []).filter((s) => s.ok).length}/${(st.sources || []).length} kaynak çalışıyor${olu.length ? ' · bozuk: ' + olu.join(' · ') : ''}`;
      if (yas > 8 * 60) return { n: 0, detay: 'Rehber 8 saattir güncellenmedi. ' + detay };
      return { n: st.channels || 0, detay, durum: olu.length ? 'uyari' : '' };
    },
  },
  // Yedek adresler: asıl adres çalıştığı sürece bozukluğu kimse fark etmez (jsDelivr'daki veri dosyaları aylarca 404 verdi)
  {
    id: 'yedek', ad: 'Veri dosyalarının yedek adresleri (jsDelivr)', grup: 'Rehber', min: 2, uyar: true,
    run: async (net) => {
      const sonuc = await Promise.all([AGG_URLS[1], CLUB_DICT_URLS[1]].map((u) => net.json(u).then((j) => (j && j.v === 1 ? 'çalışıyor' : 'biçim beklenmedik'), msg)));
      return { n: sonuc.filter((x) => x === 'çalışıyor').length, detay: `rehber: ${sonuc[0]}, kulüpler: ${sonuc[1]}` };
    },
  },
  // ---- Maç yayın akışı siteleri (kanal bilgisi)
  ...[
    ['se', 'Spor Ekranı', (b) => seUrl(day, b.se), (h, b) => parseSporEkrani(h, b.se)],
    ['mr', 'Maç Rehberi', (b) => `${b.mr}/gun/${seDateKey(day)}`, (h, b) => parseSporEkrani(h, b.mr)],
    ['sd', 'Sahadan', (b) => `${b.sd}/tv-programi`, (h, b) => parseSahadan(h, b.sd, day)],
    ['lst', 'LiveSoccerTV', (b) => `${b.lst}/tr/schedules/${seDateKey(day)}/`, (h, b) => parseLiveSoccerTv(h, b.lst)],
  ].map(([key, ad, url, parse]) => ({
    id: 'akis-' + key, ad, grup: 'Maç kanalları', min: 3, uyar: true,
    run: async (net) => {
      const r = await parse(await net.text(url(SCHED_BASES), { fast: true }), SCHED_BASES);
      return { n: r.rows.length, detay: `${r.rows.length} maç, ${r.diag.withChannel} kanallı (${r.diag.anchors} bağlantı)` };
    },
  })),
  {
    id: 'tsdb-tv', ad: 'TheSportsDB yayın listesi', grup: 'Maç kanalları', min: 1, uyar: true,
    run: async (net) => {
      const r = await loadTvDay({ net, dayMs: day });
      return { n: r.events.length, detay: `${r.events.length} Türkiye yayını` };
    },
  },
  // ---- Maç takvimi
  {
    id: 'espn', ad: 'ESPN skor tablosu', grup: 'Maç takvimi', min: 1,
    run: async (net) => {
      let n = 0;
      const errs = [];
      for (const lg of ['tur.1', 'eng.1']) {
        // Uygulamadaki gibi: aralık + limit, yalnız aralık, parametresiz sırayla denenir
        for (const urls of scoreboardLadder(lg, day - 864e5, day + 7 * 864e5, ESPN_BASE)) {
          try {
            n += parseScoreboard(joinBoards(await Promise.all(urls.map((u) => net.json(u)))), lg).length;
            break;
          } catch (e) {
            errs.push(`${lg}: ${msg(e)}`);
          }
        }
      }
      return { n, detay: `Süper Lig + Premier Lig, bu ay: ${n} maç${errs.length ? ` (denenip geçilen: ${errs.join(', ')})` : ''}` };
    },
  },
  {
    id: 'livescore', ad: 'LiveScore gün listesi', grup: 'Maç takvimi', min: 5, // hafta içi sakin günde 17 maç olağan (20 eşiği yanlış alarm veriyordu)
    run: async (net) => {
      const r = await loadLiveScoreDay({ net, dayMs: day, now });
      return { n: r.matches.length, detay: `${r.matches.length} maç` };
    },
  },
  {
    id: 'mackolik', ad: 'Mackolik (yedek)', grup: 'Maç takvimi', min: 1, uyar: true,
    run: async (net) => {
      const r = await loadMackolikDay({ net, dayMs: day, now });
      return { n: r.matches.length, detay: `${r.matches.length} Türkiye maçı` };
    },
  },
  {
    id: 'tsdb-hafta', ad: 'TheSportsDB lig haftası', grup: 'Maç takvimi', min: 1,
    run: async (net) => {
      const r = await guncelHafta({ net, ligId: 'tur.1' });
      return { n: r && r.no ? 1 : 0, detay: r ? `Süper Lig güncel hafta: ${r.no} (${r.sezon})` : 'hafta bulunamadı' };
    },
  },
  // ---- Vizyon
  ...VIZYON_SOURCES.map((s) => ({
    id: 'vizyon-' + s.id, ad: s.name, grup: 'Vizyon', min: s.id === 'beyazperde' ? 15 : 5,
    run: async (net) => {
      const list = await s.load(net);
      const ozet = list.filter((f) => f.plot).length;
      return { n: list.length, detay: `${list.length} film${ozet ? `, ${ozet} özetli` : ''}` };
    },
  })),
  {
    id: 'vizyon-sayfa', ad: 'Sinema sitelerinin film sayfaları (konu yedeği)', grup: 'Vizyon', min: 1, uyar: true,
    run: async (net) => {
      const sonuc = [];
      for (const s of VIZYON_SOURCES) {
        const film = (await s.load(net).catch(() => [])).find((f) => f.url);
        if (!film) continue;
        const plot = pagePlot(await net.text(film.url, { fast: true }).catch(() => ''));
        sonuc.push(`${s.name}: ${plot ? 'konu var' : 'konu yok'}`);
      }
      return { n: sonuc.filter((x) => x.endsWith('konu var')).length, detay: sonuc.join(', ') || 'film sayfası yok' };
    },
  },
  // ---- Film ve dizi akışları
  {
    id: 'film-akisi', ad: 'tvyayinakisi film akışı', grup: 'Program akışları', min: 3,
    run: async (net) => {
      const films = parseFilmSchedule(await net.text(FILM_SCHEDULE_URL, { fast: true, headers: { Accept: 'text/html' } }));
      return { n: films.length, detay: `${films.length} film` };
    },
  },
  {
    id: 'film-akisi-yedek', ad: 'tvdebugun film listesi', grup: 'Program akışları', min: 3, uyar: true,
    run: async (net) => {
      const r = parseTvdebugunList(await net.text('https://tvdebugun.net/bugun-hangi-film-var/', { fast: true }), day);
      return { n: r.rows.length, detay: `${r.rows.length} film (${r.date})` };
    },
  },
  {
    id: 'dizi-akisi', ad: '1001dizi haftalık dizi programı', grup: 'Program akışları', min: 10,
    run: async (net) => {
      const r = parse1001(await net.text(weekPageUrl(), { fast: true }));
      return { n: r.rows.length, detay: `${r.rows.length} satır, ${r.diag.cards} kart` };
    },
  },
  // ---- Bilgi kaynakları
  {
    id: 'cinemeta', ad: 'Cinemeta', grup: 'Bilgi kaynakları', min: 1,
    run: async (net) => {
      const j = await net.json(`${CINEMETA}/meta/movie/tt0111161.json`);
      return { n: j && j.meta && j.meta.name ? 1 : 0, detay: (j && j.meta && j.meta.name) || 'kayıt yok' };
    },
  },
  {
    id: 'wikidata', ad: 'Wikidata arama', grup: 'Bilgi kaynakları', min: 1,
    run: async (net) => {
      const j = await net.json(`${WD_API}?action=wbsearchentities&search=Hercai&language=tr&uselang=en&type=item&limit=5&format=json&origin=*`, { headers: { 'User-Agent': WIKI_UA } });
      const n = (j && j.search ? j.search : []).length;
      return { n, detay: `${n} sonuç` };
    },
  },
  {
    id: 'wdqs', ad: 'Wikidata SPARQL', grup: 'Bilgi kaynakları', min: 1,
    run: async (net) => {
      const q = 'SELECT ?l WHERE { wd:Q43 rdfs:label ?l FILTER(LANG(?l)="tr") }';
      const j = await net.json(`${WDQS}?format=json&query=${encodeURIComponent(q)}`, { headers: { Accept: 'application/sparql-results+json', 'User-Agent': WIKI_UA } });
      const n = (j && j.results && j.results.bindings ? j.results.bindings : []).length;
      return { n, detay: n ? 'yanıt veriyor' : 'boş yanıt' };
    },
  },
  {
    id: 'tvmaze', ad: 'TVmaze', grup: 'Bilgi kaynakları', min: 1,
    run: async (net) => {
      const j = await net.json('https://api.tvmaze.com/search/shows?q=' + encodeURIComponent('kızılcık şerbeti'));
      const n = Array.isArray(j) ? j.length : 0;
      return { n, detay: n ? `${j[0].show.name} (${(j[0].show.network || {}).name || '?'})` : 'sonuç yok' };
    },
  },
  {
    id: 'ceviri', ad: 'Google çeviri', grup: 'Bilgi kaynakları', min: 1,
    run: async (net) => {
      const t = parseTranslation(await net.json(`${TRANSLATE_URL}?client=gtx&sl=en&tl=tr&dt=t&q=${encodeURIComponent('good morning')}`));
      return { n: t ? 1 : 0, detay: t || 'boş' };
    },
  },
  {
    id: 'iptv-org', ad: 'iptv-org kanal/logo veritabanı', grup: 'Görseller', min: 1000,
    run: async (net) => {
      const j = await net.json('https://iptv-org.github.io/api/logos.json');
      const n = Array.isArray(j) ? j.length : 0;
      const tr = Array.isArray(j) ? j.filter((x) => /\.tr$/i.test(x.channel || '')).length : 0;
      return { n, detay: `${n} logo, ${tr} Türkiye kanalı` };
    },
  },
  {
    id: 'thesportsdb', ad: 'TheSportsDB takım arama', grup: 'Görseller', min: 1,
    run: async (net) => {
      const j = await net.json('https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=Galatasaray');
      const n = j && Array.isArray(j.teams) ? j.teams.length : 0;
      return { n, detay: n ? `${n} takım; rozet ${j.teams[0].strBadge ? 'var' : 'yok'}` : 'sonuç yok' };
    },
  },
];

// Kaynak adayları: yalnız var olup olmadıkları raporlanır (bilgi; hiçbir zaman "bozuk" sayılmaz)
const PROBES = [
  ['iptv-epg.org', 'https://iptv-epg.org/files/epg-tr.xml.gz'],
  ['EPGShare TR1', 'https://epgshare01.online/epgshare01/epg_ripper_TR1.xml.gz'],
  ['EPGShare TR2', 'https://epgshare01.online/epgshare01/epg_ripper_TR2.xml.gz'],
  ['EPGShare TR3', 'https://epgshare01.online/epgshare01/epg_ripper_TR3.xml.gz'],
];

async function probe(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 30000);
  try {
    const res = await fetchImpl(url, { signal: ctl.signal });
    const len = res.headers.get('content-length');
    const lm = res.headers.get('last-modified');
    ctl.abort();
    return `HTTP ${res.status}${len ? `, ${Math.round(Number(len) / 1024)} KB` : ''}${lm ? `, ${new Date(lm).toISOString().slice(0, 16)}` : ''}`;
  } catch (e) {
    return e.name === 'AbortError' ? 'yanıt başladı' : msg(e);
  } finally {
    clearTimeout(t);
  }
}

const icon = { tamam: '✅', uyari: '⚠️', bozuk: '❌' };

async function main() {
  await mkdir(`${OUT}/ham`, { recursive: true });
  const checks = CHECKS.filter((c) => !ONLY.size || ONLY.has(c.id));
  const rows = [];
  // Aynı anda en çok 4 denetim: kaynaklar yorulmasın, süre de uzamasın
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < checks.length) {
      const c = checks[next++];
      const t0 = Date.now();
      let row;
      try {
        const r = await c.run(recorder(c.id));
        const low = r.n < c.min;
        row = { id: c.id, ad: c.ad, grup: c.grup, durum: r.durum || (low ? (c.uyar ? 'uyari' : 'bozuk') : 'tamam'), n: r.n, min: c.min, detay: r.detay || '' };
      } catch (e) {
        // 403/429: site GitHub'ın veri merkezi adresini engelliyor olabilir (cihazlardan açılabilir): bozuk değil uyarı
        const engel = /HTTP (403|429)\b/.test(msg(e));
        row = { id: c.id, ad: c.ad, grup: c.grup, durum: engel ? 'uyari' : 'bozuk', n: 0, min: c.min, detay: engel ? `${msg(e)}: sunucudan erişim engelli; cihazda çalışıyor olabilir` : msg(e) };
      }
      row.ms = Date.now() - t0;
      rows.push(row);
      console.log(`${icon[row.durum]} ${row.grup} · ${row.ad}: ${row.detay} (${row.ms} ms)`);
    }
  }));
  const order = new Map(checks.map((c, i) => [c.id, i]));
  rows.sort((a, b) => order.get(a.id) - order.get(b.id));
  const probes = ONLY.size ? [] : await Promise.all(PROBES.map(async ([ad, url]) => ({ ad, url, sonuc: await probe(url) })));
  for (const p of probes) console.log(`ℹ️ ${p.ad}: ${p.sonuc}`);

  const bozuk = rows.filter((r) => r.durum === 'bozuk');
  const uyari = rows.filter((r) => r.durum === 'uyari');
  const rapor = { at: now, bozuk: bozuk.length, uyari: uyari.length, tamam: rows.length - bozuk.length - uyari.length, checks: rows, probes };
  await writeFile(`${OUT}/rapor.json`, JSON.stringify(rapor, null, 1));

  const tarih = new Date(now).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' });
  const md = [
    `## Kaynak nöbeti · ${tarih}`,
    '',
    bozuk.length ? `**${bozuk.length} kaynak bozuk**, ${uyari.length} uyarı, ${rapor.tamam} kaynak çalışıyor.` : `Bozuk kaynak yok · ${uyari.length} uyarı, ${rapor.tamam} kaynak çalışıyor.`,
    '',
    '| Durum | Grup | Kaynak | Sonuç | Süre |',
    '| --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${icon[r.durum]} | ${r.grup} | ${r.ad} | ${String(r.detay).replace(/\|/g, '/')} | ${(r.ms / 1000).toFixed(1)} sn |`),
    '',
    ...(probes.length ? ['**Kaynak adayları**', '', ...probes.map((p) => `- ${p.ad}: ${p.sonuc}`), ''] : []),
    'Ham yanıtlar `nobet-data` dalının `ham/` klasöründe (ayrıştırıcıyı düzeltirken bakmak için).',
  ].join('\n');
  await writeFile(`${OUT}/rapor.md`, md + '\n');
  console.log(`\nSonuç: ${bozuk.length} bozuk, ${uyari.length} uyarı, ${rapor.tamam} tamam`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
