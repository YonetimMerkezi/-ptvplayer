// M3U / M3U8 oynatma listesi ayrıştırıcı (parça parça beslenebilir).
import { hashId } from './util.js';

const VIDEO_EXT = /\.(mp4|mkv|avi|mov|wmv|flv|webm|m4v|mpg|mpeg)(\?|$)/i;
const SERIES_NAME = /^(.*?)[\s._\-–]*S(\d{1,2})\s?E(\d{1,3})\b/i;
// Türkçe bölüm adları (yalnız tr seçeneğiyle; Android açar, webOS'un davranışı değişmez): "Dizi 1. Sezon 5. Bölüm", "Dizi 5. Bölüm" (sezon 1),
// "Dizi Sezon 2 Bölüm 3", "Dizi S2 B3", "Dizi 2x05". Dönen: [başlık, sezon, bölüm] ya da null.
const TR_EP = [/\bb[oö]l[uü]m\s*(\d{1,4})\b/i, /(\d{1,4})\s*\.?\s*b[oö]l[uü]m\b/i, /\bS\s?(?:\d{1,2})\s*B\s?(\d{1,4})\b/i, /\b(?:\d{1,2})x(\d{1,3})\b/i];
const TR_SEASON = [/(\d{1,2})\s*\.?\s*sezon\b/i, /\bsezon\s*(\d{1,2})\b/i, /\bS\s?(\d{1,2})\s*B\s?\d{1,4}\b/i, /\b(\d{1,2})x\d{1,3}\b/i];
export function trEpisode(name) {
  const s = String(name || '');
  let ep = null;
  for (const re of TR_EP) if ((ep = re.exec(s))) break;
  if (!ep) return null;
  let se = null;
  for (const re of TR_SEASON) if ((se = re.exec(s))) break;
  const cut = Math.min(ep.index, se ? se.index : Infinity);
  const title = s.slice(0, cut).replace(/[\s._\-–:|,]+$/, '').trim();
  if (!title) return null;
  return [title, se ? parseInt(se[1], 10) : 1, parseInt(ep[1], 10)];
}
// tr: dizi bölümü adı (S01E02 ya da Türkçe) → [başlık, sezon, bölüm] ya da null
const episodeOf = (name, tr) => {
  const m = SERIES_NAME.exec(name || '');
  if (m && m[1].trim()) return [m[1].trim(), parseInt(m[2], 10), parseInt(m[3], 10)];
  return tr ? trEpisode(name) : null;
};

// Adreste kalmış tek bir "%" (örn. "50%.ts") decodeURIComponent'i patlatır; bozuk dizilerde metin olduğu gibi kalır.
function safeDecode(s) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function attrs(str) {
  const out = {};
  const re = /([A-Za-z0-9_\-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s",]+))/g;
  let m;
  while ((m = re.exec(str))) out[m[1].toLowerCase()] = (m[2] ?? m[3] ?? m[4] ?? '').trim();
  return out;
}

// "#EXTINF:-1 a=\"1\" b=\"2\",Ad" -> { attrs, name }; virgül tırnak içinde sayılmaz.
function parseExtinf(line) {
  const body = line.slice(line.indexOf(':') + 1);
  let q = null;
  let comma = -1;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (q) {
      if (c === q) q = null;
    } else if (c === '"' || c === "'") q = c;
    else if (c === ',') {
      comma = i;
      break;
    }
  }
  const head = comma < 0 ? body : body.slice(0, comma);
  const name = comma < 0 ? '' : body.slice(comma + 1).trim();
  return { attrs: attrs(head), name };
}

export function splitPipeHeaders(url) {
  const i = url.indexOf('|');
  if (i < 0 || !/^https?:/i.test(url)) return { url, headers: null };
  const headers = {};
  for (const part of url.slice(i + 1).split('&')) {
    const k = part.indexOf('=');
    if (k < 1) continue;
    const name = part.slice(0, k).trim();
    const val = safeDecode(part.slice(k + 1));
    if (/^user-agent$/i.test(name)) headers['User-Agent'] = val;
    else if (/^referr?er$/i.test(name)) headers.Referer = val;
    else if (/^origin$/i.test(name)) headers.Origin = val;
    else if (/^cookie$/i.test(name)) headers.Cookie = val;
  }
  return { url: url.slice(0, i), headers: Object.keys(headers).length ? headers : null };
}

// tr (Android): Türkçe bölüm adları dizi sayılır; HLS (.m3u8) adresli kayıt, grubu film/dizi arşivi diyorsa ve adı bölüm ya da yıl taşıyorsa VOD'dur.
export function classify(url, name, group, { tr = false } = {}) {
  const u = String(url);
  // Bazı sağlayıcılar dizi bölümlerini de /movie/ adresiyle sunar (panel hatası): adından bölüm anlaşılıyorsa dizi sayılır.
  const looksEpisode = () => SERIES_NAME.test(name || '') || (tr && !!trEpisode(name));
  if (/\/series\/[^/]+\/[^/]+\/\d+/i.test(u)) return 'series';
  if (/\/movie\/[^/]+\/[^/]+\/\d+/i.test(u)) return looksEpisode() ? 'series' : 'movie';
  if (tr && /\.m3u8?(\?|$)/i.test(u) && /\b(vod|filmler|film arsivi|film arşivi|movies|diziler|series)\b/i.test(group || '')) {
    if (trEpisode(name) || SERIES_NAME.test(name || '')) return 'series';
    if (/\b(?:19|20)\d{2}\b/.test(name || '')) return 'movie';
  }
  if (/\/live\//i.test(u) && looksEpisode()) return 'series'; // "/live/" üzerinden sunulan bölümler de (ikinci yaygın panel hatası) adından tanınır
  if (/\/live\//i.test(u) || /\.m3u8?(\?|$)/i.test(u)) return 'live';
  if (VIDEO_EXT.test(u)) {
    if (SERIES_NAME.test(name || '') || (tr && trEpisode(name)) || /dizi|series|sezon/i.test(group || '')) return 'series';
    return 'movie';
  }
  return 'live';
}

// cfg: { tr } — Türkçe bölüm adlarını dizi say (Android; webOS seçeneksiz kullanır, davranışı değişmez)
export class M3UParser {
  constructor(cfg = {}) {
    this._cfg = { tr: !!(cfg && cfg.tr) };
    this.items = [];
    this.epgUrls = [];
    this._tail = '';
    this._pending = null;
    this._group = '';
    this._opts = null;
    this._first = true;
  }

  push(chunk) {
    let text = this._tail + chunk;
    if (this._first) {
      text = text.replace(/^﻿/, '');
      this._first = false;
    }
    const lines = text.split(/\r\n|\n|\r/);
    this._tail = lines.pop();
    for (const l of lines) this._line(l);
    return this;
  }

  end() {
    if (this._tail) this._line(this._tail);
    this._tail = '';
    return { items: this.items, epgUrls: this.epgUrls };
  }

  _line(raw) {
    const line = raw.trim();
    if (!line) return;
    if (line.charCodeAt(0) === 35) {
      const up = line.slice(0, 8).toUpperCase();
      if (up.startsWith('#EXTM3U')) {
        const a = attrs(line.slice(7));
        const list = a['url-tvg'] || a['x-tvg-url'] || a['tvg-url'] || '';
        for (const u of list.split(',')) if (/^https?:\/\//i.test(u.trim())) this.epgUrls.push(u.trim());
      } else if (up.startsWith('#EXTINF')) {
        this._pending = parseExtinf(line);
      } else if (up.startsWith('#EXTGRP')) {
        this._group = line.slice(line.indexOf(':') + 1).trim();
      } else if (up.startsWith('#EXTVLC')) {
        const kv = line.slice(line.indexOf(':') + 1);
        const k = kv.indexOf('=');
        if (k > 0) {
          const key = kv.slice(0, k).toLowerCase();
          const val = kv.slice(k + 1).trim();
          this._opts = this._opts || {};
          if (key === 'http-user-agent') this._opts['User-Agent'] = val;
          else if (key === 'http-referrer' || key === 'http-referer') this._opts.Referer = val;
        }
      }
      return;
    }
    // URL satırı
    const { url, headers: pipeHeaders } = splitPipeHeaders(line);
    if (!/^[a-z][a-z0-9+.\-]*:\/\//i.test(url)) {
      this._pending = null;
      return;
    }
    const p = this._pending;
    const a = p ? p.attrs : {};
    const group = a['group-title'] || this._group || '';
    const name = (p && p.name) || a['tvg-name'] || safeDecode(url.split('?')[0].split('/').pop() || url);
    const merged = { ...(this._opts || {}), ...(pipeHeaders || {}) };
    const headers = Object.keys(merged).length ? merged : null;
    this.items.push({
      id: hashId(url),
      name,
      url,
      logo: a['tvg-logo'] || '',
      group,
      tvgId: a['tvg-id'] || '',
      tvgName: a['tvg-name'] || '',
      num: parseInt(a['tvg-chno'] || a['channel-number'] || '', 10) || 0,
      kind: classify(url, name, group, this._cfg),
      headers,
    });
    this._pending = null;
    this._opts = null;
    // #EXTGRP bir sonraki EXTGRP'ye kadar geçerli kalır (VLC davranışı).
  }
}

export function parseM3U(text) {
  return new M3UParser().push(text).end();
}

// Bölüm adlarından ("Dizi S01E02") dizi/sezon/bölüm ağacı çıkarır; eşleşmeyenler film olur.
export function groupSeries(items, { tr = false } = {}) {
  const movies = [];
  const map = new Map();
  for (const it of items) {
    const m = episodeOf(it.name, tr);
    if (!m) {
      movies.push({ ...it, kind: 'movie' });
      continue;
    }
    const title = m[0];
    const key = title.toLocaleLowerCase('tr');
    let s = map.get(key);
    if (!s) {
      s = { id: 's' + hashId(key), kind: 'series', name: title, logo: it.logo, group: it.group, local: true, seasons: new Map() };
      map.set(key, s);
    }
    if (!s.logo && it.logo) s.logo = it.logo;
    const sn = m[1];
    const en = m[2];
    if (!s.seasons.has(sn)) s.seasons.set(sn, []);
    s.seasons.get(sn).push({ id: it.id, title: `Bölüm ${en}`, episodeNum: en, url: it.url, headers: it.headers, ext: '' });
  }
  const series = [...map.values()].map((s) => ({
    ...s,
    seasons: [...s.seasons.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([season, eps]) => ({ season, episodes: eps.sort((a, b) => a.episodeNum - b.episodeNum) })),
  }));
  return { movies, series };
}
