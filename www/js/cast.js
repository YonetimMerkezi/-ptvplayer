// Telefondan TV'ye oynatma: saf mantık (ağ ve ekran dışarıda; yerel eklenti `request` ile verilir).
// Telefon, TV'deki alıcıya (yerel ağ, HTTP) yayın adresini gönderir; TV kendi oynatıcısında açar,
// telefon yoklama ile durumu (ad, süre, konum) okuyup uzaktan kumanda olur.
import { hashId } from './util.js';

export const CAST_PORT = 8765;
export const CODE_LEN = 6;
export const POLL_MS = 1000;
export const LOST_AFTER = 3; // üst üste bu kadar yoklama başarısızsa TV'ye ulaşılamıyor sayılır
export const GRACE_MS = 15000; // gönderdikten sonra TV'nin oynatmaya başlaması için tanınan süre
const MAX_TARGETS = 5;

const clean = (s, n) => String(s == null ? '' : s).slice(0, n);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

// Oynatılacak şeyi TV'ye gidecek isteğe çevirir. targets: [{url, mime?, headers?, alt?}] (asıl adres önce, yedekler sonra).
export function buildCast({ item, ep = null, targets, startMs = 0 }) {
  const live = item.kind === 'live';
  const title = ep ? `${item.name} · ${ep.label || ''}`.replace(/ · $/, '') : item.name;
  return {
    title: clean(title, 200),
    kind: live ? 'live' : 'vod',
    logo: /^https?:\/\//i.test(item.logo || '') ? clean(item.logo, 500) : '',
    startMs: live ? 0 : Math.max(0, Math.floor(num(startMs))),
    targets: targets.slice(0, MAX_TARGETS).map((t) => {
      const o = { url: t.url, mime: t.mime || 'auto' };
      if (t.headers && Object.keys(t.headers).length) o.headers = t.headers;
      if (t.alt) o.alt = t.alt;
      return o;
    }),
  };
}

// TV tarafı: gelen isteği doğrular ve oynatıcının anlayacağı biçime çevirir; geçersizse null.
export function parseCast(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.targets)) return null;
  const targets = [];
  for (const t of p.targets.slice(0, MAX_TARGETS)) {
    if (!t || typeof t.url !== 'string' || t.url.length > 4096 || !/^https?:\/\//i.test(t.url)) continue;
    const o = { url: t.url, mime: typeof t.mime === 'string' && t.mime ? clean(t.mime, 60) : 'auto' };
    if (t.headers && typeof t.headers === 'object') {
      const h = {};
      let n = 0;
      for (const [k, v] of Object.entries(t.headers)) {
        if (n >= 8) break;
        if (typeof v === 'string' && k) {
          h[clean(k, 60)] = clean(v, 512);
          n++;
        }
      }
      if (n) o.headers = h;
    }
    if (typeof t.alt === 'string' && t.alt) o.alt = clean(t.alt, 80);
    targets.push(o);
  }
  if (!targets.length) return null;
  const live = p.kind === 'live';
  const item = {
    id: 'cast:' + hashId(targets[0].url),
    kind: live ? 'live' : 'movie',
    name: clean(p.title, 200).trim() || 'Telefondan',
    logo: typeof p.logo === 'string' && /^https?:\/\//i.test(p.logo) ? clean(p.logo, 500) : '',
    cast: true,
  };
  return { item, targets, startAt: live ? 0 : Math.max(0, Math.floor(num(p.startMs))) };
}

// ---- kayıtlı TV'ler (telefonda) ----

export function createDevices(store, key = 'cast.tvs') {
  const read = () => {
    const v = store.pref(key, []);
    return Array.isArray(v) ? v.filter((d) => d && d.id && d.host && d.token) : [];
  };
  return {
    list: read,
    get: (id) => read().find((d) => d.id === id) || null,
    save(dev) {
      const rest = read().filter((d) => d.id !== dev.id);
      store.setPref(key, [dev, ...rest].slice(0, 8));
    },
    forget(id) {
      store.setPref(key, read().filter((d) => d.id !== id));
    },
  };
}

// Kayıtlı TV'ler ile aramada bulunanları birleştirir: [{ id, name, host, port, token?, saved, online }]
export function mergeDevices(saved, found) {
  const out = [];
  const byId = new Map();
  for (const f of found || []) {
    if (f && f.id && !byId.has(f.id)) byId.set(f.id, f); // aynı TV birden çok adresten yanıt verebilir
  }
  for (const d of saved || []) {
    const f = byId.get(d.id);
    out.push({ ...d, ...(f ? { name: f.name || d.name, host: f.host, port: f.port || d.port } : {}), saved: true, online: !!f });
    byId.delete(d.id);
  }
  for (const f of byId.values()) out.push({ id: f.id, name: f.name || 'TV', host: f.host, port: f.port || CAST_PORT, saved: false, online: true });
  return out;
}

// ---- yanıtların yorumu ----

export function parseJson(text) {
  try {
    const v = JSON.parse(String(text || ''));
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

// ---- QR ile eşleştirme ----
// TV, eşleştirme kodunu ve kendi yerel adresini bir bağlantıya koyup QR olarak gösterir; telefon taratınca adres aramadan ve kod yazmadan eşleşir.
// Bağlantı yalnız yerel ağ adreslerini (10.x, 192.168.x, 172.16–31.x) taşır; başka adres kabul edilmez.
export const PAIR_SCHEME = 'iptvpro://pair';
const isLanIp = (h) => {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(h || ''));
  if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number);
  if ([a, b, c, d].some((n) => n > 255)) return false;
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
};
export const pickLanIp = (ips) => (Array.isArray(ips) ? ips.map(String).find(isLanIp) : '') || '';
// KÖK NEDEN DÜZELTMESİ: TV'nin birden çok ağ arayüzü olabilir (Wi-Fi + Wi-Fi Direct 192.168.49.x + VPN). Eskiden QR'a yalnız ilk yerel adres
// yazılıyordu; o adres telefonun erişemediği bir arayüzse "TV'ye ulaşılamadı" çıkıyordu. Şimdi en çok 3 adres taşınır
// (Wi-Fi Direct adresi sona atılır) ve telefon hangisi yanıt verirse onu kullanır.
const isDirectIp = (h) => /^192\.168\.49\./.test(h);
export const pickLanIps = (ips, max = 3) => {
  const all = Array.isArray(ips) ? [...new Set(ips.map(String).filter(isLanIp))] : [];
  return [...all.filter((h) => !isDirectIp(h)), ...all.filter(isDirectIp)].slice(0, max);
};

// ip: asıl adres; alt: yedek adresler (isteğe bağlı)
export function pairLink({ ip, alt = [], port, id, name, code }) {
  if (!isLanIp(ip) || !(Number(port) >= 1024 && Number(port) <= 65535) || !new RegExp(`^\\d{${CODE_LEN}}$`).test(String(code || ''))) return '';
  const hosts = [ip, ...(Array.isArray(alt) ? alt : []).filter((h) => isLanIp(h) && h !== ip)].slice(0, 3);
  const q = new URLSearchParams({ h: hosts.join(','), p: String(port), i: String(id || '').slice(0, 64), c: String(code), n: String(name || '').slice(0, 24) });
  return `${PAIR_SCHEME}?${q.toString()}`;
}

// Taranan metin eşleştirme bağlantısı mı? → { host, port, code, id, name } | null
export function parsePairLink(text) {
  const s = String(text || '').trim();
  if (!s.startsWith(PAIR_SCHEME + '?')) return null;
  let q;
  try {
    q = new URLSearchParams(s.slice(PAIR_SCHEME.length + 1));
  } catch {
    return null;
  }
  const hosts = (q.get('h') || '').split(',');
  const host = hosts[0];
  const port = Number(q.get('p'));
  const code = q.get('c') || '';
  if (hosts.length > 3 || !hosts.every(isLanIp) || !(port >= 1024 && port <= 65535) || !new RegExp(`^\\d{${CODE_LEN}}$`).test(code)) return null;
  const out = { host, port, code, id: (q.get('i') || '').slice(0, 64), name: (q.get('n') || 'TV').slice(0, 24) || 'TV' };
  if (hosts.length > 1) out.alt = hosts.slice(1); // yedek adresler (yalnız birden çok adres varsa)
  return out;
}

export function pairResult(r) {
  if (r && r.status === 200) {
    const j = parseJson(r.body);
    if (j && j.token) return { ok: true, token: j.token, id: j.id || '', name: j.name || '' };
  }
  if (r && r.status === 403) {
    const j = parseJson(r.body) || {};
    if (j.error === 'closed') return { ok: false, closed: true, msg: 'TV’de eşleştirme açık değil. TV’de Ayarlar › Telefondan oynat ekranını açın.' };
    return { ok: false, msg: 'Kod yanlış' };
  }
  return { ok: false, msg: 'TV’ye ulaşılamadı' };
}

export function sendResult(r) {
  if (r && r.status === 200) return { ok: true };
  if (r && r.status === 401) return { ok: false, unpaired: true, msg: 'Bu telefonun TV ile eşleşmesi kaldırılmış. Yeniden eşleştirin.' };
  if (r && r.status === 422) {
    const j = parseJson(r.body) || {};
    return { ok: false, msg: j.error ? String(j.error) : 'TV isteği kabul etmedi' };
  }
  return { ok: false, msg: 'TV’ye ulaşılamadı' };
}

// Eşitleme yanıtı: TV'nin eklediği sayılar ve birleştirme sonrası kendi verisi.
export function syncResult(r) {
  if (r && r.status === 200) {
    const j = parseJson(r.body);
    if (j && j.ok && j.snapshot && typeof j.snapshot === 'object') return { ok: true, added: j.added && typeof j.added === 'object' ? j.added : {}, snapshot: j.snapshot, dev: typeof j.dev === 'string' && /^[0-9a-f]{12}$/.test(j.dev) ? j.dev : '' };
    return { ok: false, msg: 'TV’den geçersiz yanıt geldi' };
  }
  if (r && r.status === 401) return { ok: false, unpaired: true, msg: 'Bu telefonun TV ile eşleşmesi kaldırılmış. Yeniden eşleştirin.' };
  if (r && (r.status === 422 || r.status === 504)) {
    const j = parseJson(r.body) || {};
    return { ok: false, msg: j.error ? String(j.error) : 'Eşitleme yapılamadı' };
  }
  return { ok: false, msg: 'TV’ye ulaşılamadı' };
}

// ---- TV'deki oynatıcının ek denetimleri (telefon kumandası) ----

// Telefon → TV komutları (ses ve sarma dışındakiler TV'deki uygulamaya iletilir); v: komutun değeri.
export const REMOTE_KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter', back: 'Escape' };
export const SLEEP_MINUTES = [0, 15, 30, 45, 60, 90, 120];
const PLAIN_CMDS = new Set(['next', 'prev', 'last', 'golive', 'fav', 'stats', 'click']);
// Telefondaki hızlı geçiş düğmeleri → TV'de açılacak bölüm (app.js goTo adları)
export const REMOTE_SCREENS = ['home', 'live', 'movies', 'series', 'favs', 'guide', 'sport', 'recent', 'search', 'sources'];
export const MOUSE_MAX = 600; // tek komutta imleç/kaydırma sınırı (px)
export const TYPE_MAX = 300;

// Sayı → [-en, en] aralığında tam sayı (sayı değilse 0)
const span = (v, en) => Math.max(-en, Math.min(en, Math.round(num(v))));

// TV tarafı: gelen komutu doğrular → { a, v? } | null
export function parseRemoteCmd(c) {
  if (!c || typeof c !== 'object' || typeof c.a !== 'string') return null;
  const a = c.a;
  if (PLAIN_CMDS.has(a)) return { a };
  if (a === 'aspect') return Number.isInteger(c.v) && c.v >= 0 && c.v < 8 ? { a, v: c.v } : { a };
  if (a === 'key') return typeof c.v === 'string' && Object.hasOwn(REMOTE_KEYS, c.v) ? { a, v: c.v } : null;
  if (a === 'sleep') return SLEEP_MINUTES.includes(Number(c.v)) ? { a, v: Number(c.v) } : null;
  if (a === 'night') return typeof c.v === 'string' && c.v.length > 0 && c.v.length <= 20 ? { a, v: c.v } : null;
  if (a === 'audio') return typeof c.v === 'string' && c.v.length > 0 && c.v.length <= 64 ? { a, v: c.v } : null;
  if (a === 'text') return typeof c.v === 'string' && c.v.length <= 64 ? { a, v: c.v } : null; // '' = altyazı kapalı
  // Fare alanı: imleç hareketi, kaydırma; yazı (TV'deki arama kutusuna) ve bölüm kısayolu
  if (a === 'mouse') {
    const dx = span(c.dx, MOUSE_MAX);
    const dy = span(c.dy, MOUSE_MAX);
    return dx || dy ? { a, dx, dy } : null;
  }
  if (a === 'scroll') {
    const v = span(c.v, MOUSE_MAX);
    return v ? { a, v } : null;
  }
  if (a === 'type') return typeof c.v === 'string' ? { a, v: c.v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, TYPE_MAX), enter: c.enter === true } : null;
  if (a === 'screen') return typeof c.v === 'string' && REMOTE_SCREENS.includes(c.v) ? { a, v: c.v } : null;
  return null;
}

const trackList = (a) =>
  Array.isArray(a)
    ? a
        .filter((x) => x && (typeof x.id === 'string' || typeof x.id === 'number'))
        .slice(0, 24)
        .map((x) => ({ id: clean(x.id, 64), label: clean(x.label, 80) || clean(x.id, 64), selected: x.selected === true }))
    : [];

// TV'nin bildirdiği ek durumu telefonda kullanılacak güvenli biçime getirir (eksik/bozuksa her şey kapalı).
export function extOf(e) {
  const x = e && typeof e === 'object' ? e : {};
  const can = x.can && typeof x.can === 'object' ? x.can : {};
  const C = (k) => can[k] === true;
  const sl = x.sleep && typeof x.sleep === 'object' ? x.sleep : {};
  return {
    can: { prev: C('prev'), next: C('next'), last: C('last'), golive: C('golive'), fav: C('fav'), audio: C('audio'), text: C('text'), night: C('night'), sleep: C('sleep'), aspect: C('aspect'), stats: C('stats') },
    fav: x.fav === true,
    stats: x.stats === true,
    aspect: clean(x.aspect, 30),
    night: clean(x.night, 20) || 'off',
    sleepMin: Math.max(0, Math.round(num(sl.min))),
    sleepLeft: Math.max(0, Math.round(num(sl.left))),
    audio: trackList(x.audio),
    text: trackList(x.text),
    textOn: x.textOn === true,
    epg: clean(x.epg, 200),
  };
}

// ---- uzaktan kumanda ekranı için durum ----

const STATE_TEXT = { playing: 'Oynatılıyor', paused: 'Duraklatıldı', buffering: 'Yükleniyor…', ended: 'Bitti', idle: 'Hazırlanıyor…' };

export function viewOf(st, sent = null) {
  const s = st || {};
  const live = sent ? sent.kind === 'live' : !!s.live;
  const dur = num(s.dur, -1);
  const pos = Math.max(0, num(s.pos));
  const vol = s.vol && typeof s.vol === 'object' ? s.vol : {};
  const max = num(vol.max);
  return {
    active: !!s.active,
    title: clean(s.title, 200) || (sent && sent.title) || '',
    live,
    state: s.state || 'idle',
    text: s.active ? STATE_TEXT[s.state] || STATE_TEXT.idle : 'TV’de oynatılan yok',
    paused: s.state === 'paused' || s.state === 'ended',
    pos,
    dur,
    pct: !live && dur > 0 ? Math.min(1, pos / dur) : 0,
    canSeek: !live && dur > 0,
    canVol: max > 0 && !vol.fixed,
    vol: max > 0 ? Math.round((num(vol.cur) / max) * 100) : 0,
    muted: vol.muted === true,
    volMax: max,
    ext: extOf(s.ext),
  };
}

// Uzaktan kumanda: durumu yoklar, komut gönderir. request(path, method, body) → Promise<{status, body}>.
export function createRemote({ request, sent = null, keep = false, onView, onEnd, onLost, onUnpaired, setT = setTimeout, clearT = clearTimeout, now = Date.now, pollMs = POLL_MS, lostAfter = LOST_AFTER, grace = GRACE_MS }) {
  let stopped = true;
  let timer = 0;
  let fails = 0;
  let idle = 0;
  let sawActive = false;
  let startedAt = 0;

  const schedule = (ms = pollMs) => {
    clearT(timer);
    if (!stopped) timer = setT(poll, ms);
  };

  function stop() {
    stopped = true;
    clearT(timer);
  }

  async function poll() {
    if (stopped) return;
    let r;
    try {
      r = await request('/state', 'GET');
    } catch {
      r = { status: 0 };
    }
    if (stopped) return;
    if (r.status === 401) {
      stop();
      if (onUnpaired) onUnpaired();
      return;
    }
    if (r.status !== 200) {
      if (++fails >= lostAfter) {
        stop();
        if (onLost) onLost();
        return;
      }
      return schedule();
    }
    fails = 0;
    const st = parseJson(r.body);
    if (st) {
      if (onView) onView(viewOf(st, sent));
      if (keep) {
        // yalnız kumanda: TV'de bir şey oynamasa da (ya da oynayan bitse de) kumanda açık kalır
      } else if (st.active) {
        sawActive = true;
        idle = 0;
      } else if (sawActive) {
        if (++idle >= 2) {
          stop();
          if (onEnd) onEnd('stopped');
          return;
        }
      } else if (now() - startedAt > grace) {
        stop();
        if (onEnd) onEnd('never');
        return;
      }
    }
    schedule();
  }

  return {
    start() {
      stopped = false;
      fails = 0;
      idle = 0;
      sawActive = false;
      startedAt = now();
      poll();
    },
    stop,
    // Komut gönderir (örn. { a: 'seekBy', v: 10000 }); kısa süre sonra durum yeniden okunur.
    // quiet: sık gönderilen komutlar (imleç hareketi) için durum yoklaması hızlandırılmaz.
    async send(cmd, { quiet = false } = {}) {
      let r;
      try {
        r = await request('/cmd', 'POST', JSON.stringify(cmd));
      } catch {
        r = { status: 0 };
      }
      const res = sendResult(r);
      if (!stopped && !quiet) schedule(280);
      return res;
    },
  };
}
