// Oynatıcıda canlı maç paneli: maç izlerken sağda yarı saydam panelde skor, dakika, istatistik ve son olaylar.
// Veri: ESPN liglerinde maç özeti (sports-detail.js loadSummary), diğerlerinde LiveScore olayları ve istatistikleri (sports-ls.js loadLsEvents).
// Panel açıkken dakikada bir tazelenir (player-ui.js). Saf HTML üreticisi ve veri yükleyicisi.
import { leagueOf } from './sports.js';
import { loadSummary, KIND_LABEL } from './sports-detail.js';
import { loadLsEvents } from './sports-ls.js';
import { sideLogo, logoHtml } from './sports-logos.js';
import { cardColor } from './mac-tema.js';

// → { status, home: { score }, away: { score }, stats: [{ label, home, away, pct }], events: [...] }
export async function loadPanelData({ net, match }) {
  if (leagueOf(match.lg)) {
    const d = await loadSummary({ net, match, proje: 'mac-panel' });
    return { status: d.status, home: d.home, away: d.away, stats: d.stats || [], events: d.events || [] };
  }
  if (match.src === 'ls' || match.eid) {
    const r = await loadLsEvents({ net, match, lineups: false, stats: true, incidents: true });
    return { status: r.status || null, home: r.home || { score: match.home.score }, away: r.away || { score: match.away.score }, stats: r.stats || [], events: r.events || [] };
  }
  return { status: null, home: { score: match.home.score }, away: { score: match.away.score }, stats: [], events: [] };
}

const SHOW_STATS = 8;

// İki takımın panel renkleri: takım renkleri (ESPN; yoksa addan sabit renk). Birbirine ya da koyu zemine çok yakınsa ayırt edilebilir sabit çift:
// ev sahibi altın, deplasman camgöbeği. Sayılar, çubuklar ve armaların altındaki çizgi aynı renkte: hangi değerin hangi takımın olduğu bir bakışta anlaşılır.
const rgbOf = (c) => (String(c).match(/\d+/g) || [0, 0, 0]).slice(0, 3).map(Number);
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export function panelColors(m) {
  const a = cardColor(m.home);
  const b = cardColor(m.away);
  const [x, y] = [rgbOf(a), rgbOf(b)];
  const dist = Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  if (dist < 120 || lum(x) < 70 || lum(y) < 70) return ['#f3c74f', '#4fd1e8'];
  return [a, b];
}
const SHOW_EVENTS = 6;

// m: maç (listeden), d: loadPanelData çıktısı ya da null (yükleniyor), o: { esc, err }
// all: dikeyde panel kayar, bütün istatistik ve olaylar gösterilir; yatayda ekran boyuna sığacak kadarı
export function panelHtml(m, d, { esc, err = '', all = false, at = 0, tab = false }) {
  const st = (d && d.status) || { state: m.state, text: m.text };
  const hs = d && d.home && d.home.score != null ? d.home.score : m.home.score;
  const as = d && d.away && d.away.score != null ? d.away.score : m.away.score;
  const live = st.state === 'in';
  const side = (s, o, h) => `<span class="mcp-t ${h ? 'h' : 'a'}">${logoHtml(sideLogo(s, o, () => ''), s.label || s.name, esc)}<b>${esc(s.label || s.name)}</b></span>`;
  const [c1, c2] = panelColors(m);
  const head = `<div class="mcp-h" style="--c1:${c1};--c2:${c2}"><span class="mcp-lg">${esc(m.lgName || '')}</span><span class="mcp-st${live ? ' live' : ''}">${live ? '<i class="mt-dot"></i>' : ''}${esc(st.text || (st.state === 'post' ? 'MS' : ''))}</span><button class="mcp-x" data-mcp-close type="button" aria-label="Maç panelini kapat">✕</button></div>
    <div class="mcp-sc">${side(m.home, m.away, true)}<em>${hs != null && as != null ? `${esc(hs)} – ${esc(as)}` : 'vs'}</em>${side(m.away, m.home, false)}</div>`;
  if (!d) return `${head}<p class="mcp-note">${esc(err || 'İstatistikler yükleniyor…')}</p>`;
  const stats = (d.stats || []).filter((r) => r.home + r.away > 0).slice(0, all ? undefined : SHOW_STATS);
  const bar = (r) => {
    const tot = r.home + r.away || 1;
    const hp = Math.round((r.home / tot) * 100);
    const fmt = (v) => (r.pct ? `${v}%` : String(v));
    return `<div class="mcp-r"><div class="mcp-rl"><b>${esc(fmt(r.home))}</b><span>${esc(r.label)}</span><b>${esc(fmt(r.away))}</b></div><div class="mcp-bar"><i style="width:${hp}%"></i><i style="width:${100 - hp}%"></i></div></div>`;
  };
  const evs = (d.events || []).filter((e) => !e.mark && e.kind).slice(all ? 0 : -SHOW_EVENTS).reverse();
  const ev = (e) => {
    const who = (e.kind === 'sub' && e.other ? `${e.player} ⇄ ${e.other}` : e.player) + (e.kind === 'red' && e.detail ? ` (${e.detail})` : '');
    const team = e.side === 'home' ? m.home.label || m.home.name : e.side === 'away' ? m.away.label || m.away.name : '';
    return `<li><span class="mcp-min">${esc(e.minute || '')}</span><span class="mcp-k ${esc(e.kind)}">${esc(KIND_LABEL[e.kind] || '')}</span><span class="mcp-w">${esc([who, team].filter(Boolean).join(' · '))}</span></li>`;
  };
  return `${head}
    ${stats.length ? `<h5>İstatistik</h5>${stats.map(bar).join('')}` : ''}
    ${evs.length ? `<h5>Son olaylar</h5><ul class="mcp-ev">${evs.map(ev).join('')}</ul>` : ''}
    ${tab ? `<button class="mcp-tab" data-mcp-tab type="button">Puan durumu</button>` : ''}
    ${at ? `<p class="mcp-at">Güncellendi ${esc(new Date(at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))} · 30 sn'de bir yenilenir</p>` : ''}
    ${!stats.length && !evs.length ? `<p class="mcp-note">${esc(err || (st.state === 'pre' ? 'Maç başlayınca istatistikler burada görünür.' : 'Bu maç için istatistik yok.'))}</p>` : err ? `<p class="mcp-note">${esc(err)}</p>` : ''}`;
}
