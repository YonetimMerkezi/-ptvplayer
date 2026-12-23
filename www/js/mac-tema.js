// Maç teması: tema renginde zeminli büyük maç kartları ve maç vitrini (ana sayfadaki Futbol satırı ve vitrini). Saf HTML üreticileri.
// Kartlar: üstte durum (CANLI 34' / BUGÜN 21:00 / MS) ve lig logosu, iki satırda büyük arma + takım adı + skor, altta yayın kanalı.
// Takım rengi ESPN'den gelir (yoksa addan türetilen sabit renk); kartın iki yanına renkli hafif zemin olarak uygulanır.
import { sideLogo, logoHtml } from './sports-logos.js';
import { espnLeagueOf } from './sports-kapsam.js';
import { norm } from './sports.js';

const PALETTE = ['#c62828', '#1565c0', '#2e7d32', '#f9a825', '#6a1b9a', '#00838f', '#ef6c00', '#283593', '#ad1457', '#558b2f'];
export function teamColor(side) {
  if (side && /^#[0-9a-f]{6}$/i.test(side.color || '')) return side.color;
  let h = 0;
  for (const ch of norm((side && side.name) || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
// Çok koyu (siyah/lacivert) ya da çok açık takım renkleri koyu zeminde görünmez: rengin parlaklığı orta banda çekilir
export function cardColor(side) {
  const hex = teamColor(side);
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const k = l < 60 ? 2.2 : l > 210 ? 0.7 : 1;
  [r, g, b] = [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v * k + (l < 25 ? 40 : 0)))));
  return `rgb(${r}, ${g}, ${b})`;
}

// Lig logosu: ESPN maçlarının getirdiği logolar öğrenilir, aynı ligin diğer kaynaklardan gelen maçlarında da kullanılır
export function leagueLogos(matches) {
  const map = new Map();
  for (const m of matches || []) if (m && m.lgLogo && !map.has(m.lg)) map.set(m.lg, m.lgLogo);
  return (m) => (m && (m.lgLogo || map.get(espnLeagueOf(m)))) || '';
}

const DAY = 864e5;
const pad = (n) => String(n).padStart(2, '0');
const clock = (t) => {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export function whenText(m, now = Date.now()) {
  if (m.state === 'in') return `CANLI ${m.text || ''}`.trim();
  if (m.state === 'post' || m.off) return m.text || 'MS';
  const d0 = new Date(now).setHours(0, 0, 0, 0);
  const d = new Date(m.t).setHours(0, 0, 0, 0);
  const day = d === d0 ? 'BUGÜN' : d === d0 + DAY ? 'YARIN' : `${GUN[new Date(m.t).getDay()]} ${new Date(m.t).getDate()} ${AY[new Date(m.t).getMonth()]}`.toLocaleUpperCase('tr');
  return `${day} ${clock(m.t)}`;
}
// Başlamamış maça kalan süre: "2 sa 14 dk sonra" (1 günden uzaksa boş)
export function untilText(m, now = Date.now()) {
  if (m.state !== 'pre' || m.off) return '';
  const ms = m.t - now;
  if (ms <= 0 || ms > DAY) return '';
  const h = Math.floor(ms / 3600e3);
  const mi = Math.floor((ms % 3600e3) / 60e3);
  return h ? `${h} sa ${mi} dk sonra` : `${mi} dk sonra`;
}

const crest = (side, other, esc, badgeOf) => logoHtml(sideLogo(side, other, badgeOf), side.label || side.name, esc);
const lgImg = (src, esc) => (src ? `<img class="mt-lgi" src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '');

// Ana sayfa maç kartı. o: { esc, now, lgLogo(m), fav(side), channel: { name, ok } | null, badgeOf }
export function matchCardHtml(m, o) {
  const { esc } = o;
  const live = m.state === 'in';
  const done = m.state === 'post' || !!m.off;
  const has = m.home.score != null && m.away.score != null;
  const row = (side, other) =>
    `<span class="mt-tr">${crest(side, other, esc, o.badgeOf)}<b>${esc(side.label || side.name)}</b>${o.fav && o.fav(side) ? '<i class="mt-fv" aria-label="Takip ediliyor">★</i>' : ''}<span class="mt-g">${has ? esc(side.score) : ''}</span></span>`;
  const ch = o.channel && o.channel.id
    ? `<span class="mt-ch ok"><b>${esc(o.channel.name)}</b><i aria-hidden="true">✓</i></span>`
    : o.channel && !done
      ? `<span class="mt-ch">${esc(o.channel.name)}</span>` // yayıncı belli, listedeki kanalı kesin değil: Spor sayfasında seçilir
      : done
      ? ''
      : '<span class="mt-ch">Listende yayın yok</span>';
  return `<button class="mt-card${live ? ' live' : ''}${done ? ' done' : ''}" data-mid="${esc(m.id)}" style="--c1:${cardColor(m.home)};--c2:${cardColor(m.away)}" aria-label="${esc(`${m.home.label} – ${m.away.label}, ${whenText(m, o.now)}`)}">
    <span class="mt-top"><span class="mt-st">${live ? '<i class="mt-dot"></i>' : ''}${esc(whenText(m, o.now))}</span>${lgImg(o.lgLogo(m), esc)}</span>
    ${row(m.home, m.away)}${row(m.away, m.home)}${ch}</button>`;
}

// "Maç günü" kutusu: satırın başında; canlı maç sayısı ve sayfaya geçiş
export const dayTileHtml = (liveN, total, esc) =>
  `<button class="mt-day" data-mgo><span class="mt-dk">${liveN ? `<i class="mt-dot"></i>${liveN} canlı` : `${total} maç`}</span><span class="mt-ball" aria-hidden="true"></span><b>Maç günü</b><small>${esc('Bütün maçlar ve puan durumu')}</small></button>`;

// Maç vitrini: tema zemini, büyük takım adları ve skor/geri sayım, sağda iki büyük arma
export function matchHeroHtml(m, o) {
  const { esc } = o;
  const live = m.state === 'in';
  const has = m.home.score != null && m.away.score != null;
  const lg = m.lgName || o.lgName || '';
  const until = untilText(m, o.now);
  const head = `<span class="mh-k">${lgImg(o.lgLogo(m), esc)}${live ? '<i class="mt-dot"></i>' : ''}${esc([lg, whenText(m, o.now)].filter(Boolean).join(' · ').toLocaleUpperCase('tr'))}</span>${until ? `<span class="mh-u">${esc(until)}</span>` : ''}`;
  const line = (side) => `<span class="mh-tl"><b>${esc(side.label || side.name)}</b>${has ? `<em>${esc(side.score)}</em>` : ''}</span>`;
  const ok = !!(o.channel && o.channel.id);
  const ch = o.channel ? `<span class="mh-ch${ok ? '' : ' no'}">${esc(o.channel.name)}${ok ? ' ✓' : ''}</span>` : '';
  const btn = ok ? `<span class="mh-b play">▶ İzle</span>` : `<span class="mh-b">Maç günü</span>`;
  return `<div class="mh" style="--c1:${cardColor(m.home)};--c2:${cardColor(m.away)}">
    <div class="mh-x">${head}${line(m.home)}<span class="mh-vs">vs</span>${line(m.away)}<span class="mh-f">${btn}${ch}</span></div>
    <div class="mh-cr"><span class="mh-c h">${crest(m.home, m.away, esc, o.badgeOf)}</span><span class="mh-v">v</span><span class="mh-c a">${crest(m.away, m.home, esc, o.badgeOf)}</span></div>
  </div>`;
}

// Satır ve vitrin sırası: canlı maçlar (takip edilen önce, sonra lig önemi), sonra yaklaşanlar (saat sırası; takip edilen öne), en sonda bugün bitenler
export function homeOrder(list, { fav = () => false, rank = () => 50, now = Date.now(), max = 14 } = {}) {
  const d0 = new Date(now).setHours(0, 0, 0, 0);
  const st = (m) => (m.state === 'in' ? 0 : m.state === 'post' || m.off ? 2 : 1);
  const keep = list.filter((m) => (m.state === 'in') || (m.state === 'pre' && !m.off && m.t >= now - 3 * 3600e3 && m.t < d0 + 2 * DAY) || ((m.state === 'post' || m.off) && m.t >= d0));
  keep.sort((a, b) => st(a) - st(b) || (st(a) === 1 ? a.t - b.t || fav(b) - fav(a) : fav(b) - fav(a) || rank(a) - rank(b) || a.t - b.t));
  return keep.slice(0, max);
}
// Vitrindeki maç: canlı takip edilen > canlı > 24 saat içindeki takip edilen > en yakın maç
export function heroPick(ordered, { fav = () => false, now = Date.now() } = {}) {
  return ordered.find((m) => m.state === 'in' && fav(m)) || ordered.find((m) => m.state === 'in') || ordered.find((m) => m.state === 'pre' && fav(m) && m.t - now < DAY) || ordered.find((m) => m.state === 'pre') || ordered[0] || null;
}
