// Odak katmanı: odaktaki öğenin (.on; Magic Remote imleci üstteyse .hv) çevresinde tek bir yüzen halka.
// Halka bir öğeden ötekine süzülür; çevresinde karşılıklı iki ışık noktası (kuyruklu) döner ve öğenin yüzeyinden aralıklı bir ışık şeridi kayar.
// Ayrı bir katman olduğu için öğenin kendi renk ve yazısına dokunmaz, taşma gizleyen kaplarda da kırpılmaz.
// Chromium 38: SVG + requestAnimationFrame (CSS değişkeni, conic-gradient, mask-composite yok). Konum her karede, ışık ~30 kare/sn güncellenir;
// TV takılırsa (kare aralığı uzarsa) kuyruk kısalır, ışıltı kapanır ("sade" kip) ve oturum boyunca öyle kalır.

const NS = 'http://www.w3.org/2000/svg';
// Halka alan öğeler (css'teki .on/.hv kuralları ile aynı küme)
export const ODAK_SECICI = '.tile, .pr, .vl-it, .rl-it, .top-back, .top-ara, .sp-d, .s-tab, .f-btn, .p-b, .pk-r, .mn-r, .info';
// Rehber: odak sağdaki yayın akışı panelindeyken kanal satırı yalnız "seçili" kalır, halka panelde yanar
const HALKASIZ = '.bi .vl-it';
const IZGARA = '.grid .vl-it'; // ızgarada halka satırın kendisinde değil afişte (.poster) yanar

const TABAN = 250; // büyük karonun kısa kenarı (px): halka ölçüleri buna göre ölçeklenir
const AZ = 0.45;
const COK = 1.15;

// Yuvarlak köşeli dikdörtgenin çevresi
export function cevre(w, h, r) {
  return 2 * (w + h) - 8 * r + 2 * Math.PI * r;
}

// Öğe boyutuna göre ölçek: küçük öğelerde (çip, menü simgesi) halka incelir
export function olcek(w, h) {
  const u = Math.min(w, h) / TABAN;
  return u < AZ ? AZ : u > COK ? COK : u;
}

// Işık bir turu çevreye göre eşit hızda atar (büyük karoda ~1,7 sn, küçük öğede en az 1,15 sn)
export function periyot(P) {
  return Math.max(1.15, P / 1000);
}

// Katman listesi: t tam=sabit halka, iz=kuyruk, nokta=baş ve hale; w ölçek 1'deki kalınlık (px), uz kuyruğun çevreye oranı, off dönüş farkı
export function katmanlar(sade) {
  const L = [{ t: 'tam', w: 26, o: 0.1 }, { t: 'tam', w: 5.8, o: 0.74 }];
  for (let k = 0; k < 2; k++) {
    const off = k * 0.5;
    const n = sade ? 5 : 16;
    for (let i = 0; i < n; i++) L.push({ t: 'iz', w: 11.5, o: sade ? 0.26 : 0.085, off: off, uz: 0.02 + (sade ? 0.045 : 0.0121) * i });
    if (!sade) L.push({ t: 'nokta', w: 64, o: 0.08, off: off });
    L.push({ t: 'nokta', w: 40, o: 0.18, off: off }, { t: 'nokta', w: 21, o: 1, off: off });
  }
  return L;
}

// Odaktaki öğeyi bulur: önce imleç (.hv), sonra üst çubuktaki düğme, sonra tuş odağı (.on, .f-btn.on2); halka çizilebilir ilk görünür öğe. Yoksa null.
export function odakHedefi(doc) {
  const bak = (liste, sadece) => {
    for (let i = liste.length - 1; i >= 0; i--) {
      const e = liste[i];
      if (!e.matches || !e.matches(sadece || ODAK_SECICI) || e.matches(HALKASIZ)) continue;
      const kutu = e.matches(IZGARA) ? e.querySelector('.poster') || e : e;
      const r = kutu.getBoundingClientRect();
      if (r.width >= 4 && r.height >= 4) return kutu;
    }
    return null;
  };
  // Üst çubuktaki Geri/Ara düğmesi odaktaysa (.on) içerik ne derse desin halka onda yanar
  return bak(doc.getElementsByClassName('hv')) || bak(doc.getElementsByClassName('on'), '.top-back, .top-ara') || bak(doc.getElementsByClassName('on')) || bak(doc.getElementsByClassName('on2'), '.f-btn');
}

function yarica(kutu, w, h) {
  const s = (kutu.ownerDocument.defaultView || window).getComputedStyle(kutu).borderTopLeftRadius || '0';
  let r = parseFloat(s) || 0;
  if (s.indexOf('%') > 0) r = (Math.min(w, h) * r) / 100;
  return r;
}

export function odakKur(doc) {
  const win = doc.defaultView || window;
  const rAF = win.requestAnimationFrame ? (f) => win.requestAnimationFrame(f) : (f) => setTimeout(() => f(Date.now()), 16);
  const el = (ad, oz) => {
    const e = doc.createElementNS(NS, ad);
    for (const k in oz || {}) e.setAttribute(k, oz[k]);
    return e;
  };

  const svg = el('svg', { id: 'odak', width: '100%', height: '100%' });
  const defs = el('defs');
  const grad = el('linearGradient', { id: 'odak-pr', x1: '0', y1: '0', x2: '1', y2: '0' });
  grad.appendChild(el('stop', { offset: '0', 'stop-color': '#fff', 'stop-opacity': '0' }));
  grad.appendChild(el('stop', { offset: '0.5', 'stop-color': '#fff', 'stop-opacity': '0.3' }));
  grad.appendChild(el('stop', { offset: '1', 'stop-color': '#fff', 'stop-opacity': '0' }));
  const kirp = el('clipPath', { id: 'odak-kirp' });
  const kirpR = el('rect');
  kirp.appendChild(kirpR);
  defs.appendChild(grad);
  defs.appendChild(kirp);
  const grup = el('g');
  // Kırpma, şeridi taşıyan öğenin kendi transform'unu da izler; bu yüzden şerit, kırpılan sabit bir grubun içinde kayar
  const parKap = el('g', { 'clip-path': 'url(#odak-kirp)' });
  const parilti = el('polygon', { fill: 'url(#odak-pr)', display: 'none' });
  parKap.appendChild(parilti);
  svg.appendChild(defs);
  svg.appendChild(grup);
  doc.body.appendChild(svg);

  let sade = false;
  let L = [];
  let es = [];
  const kat = (s) => {
    sade = s;
    L = katmanlar(s);
    while (grup.firstChild) grup.removeChild(grup.firstChild);
    es = [];
    for (let i = 0; i < L.length; i++) {
      const e = el('rect', { fill: 'none', stroke: '#fff', 'stroke-opacity': L[i].o, 'stroke-linecap': L[i].t === 'nokta' ? 'round' : 'butt' });
      grup.appendChild(e);
      es.push(e);
    }
    if (!s) grup.appendChild(parKap);
    boy.w = -1; // ölçüler yeniden yazılsın
  };

  // g: çizilen kutu (süzülür), boy: katmanlara en son yazılan ölçüler, hedef/onceki: odaktaki öğe
  const g = { x: 0, y: 0, w: 0, h: 0, r: 0 };
  const boy = { w: -1, h: 0, r: 0, P: 0, u: 1 };
  let hedef = null;
  let tabanR = 0;
  let suzulBitis = 0;
  let sonCiz = 0;
  let sonKare = 0;
  let araToplam = 0;
  let araSay = 0;
  let durdu = false;

  const olculerYaz = () => {
    const u = olcek(g.w, g.h);
    const pad = Math.max(3.5, 7 * u);
    const rw = g.w + 2 * pad;
    const rh = g.h + 2 * pad;
    const rr = g.r + pad;
    boy.w = g.w; boy.h = g.h; boy.r = g.r; boy.u = u;
    boy.P = cevre(rw, rh, rr);
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      e.setAttribute('x', -pad); e.setAttribute('y', -pad); e.setAttribute('width', rw); e.setAttribute('height', rh); e.setAttribute('rx', rr); e.setAttribute('ry', rr);
      e.setAttribute('stroke-width', Math.max(2.4, L[i].w * u));
      if (L[i].t === 'iz') {
        const len = boy.P * L[i].uz;
        e.setAttribute('stroke-dasharray', len + ' ' + (boy.P - len));
      } else if (L[i].t === 'nokta') e.setAttribute('stroke-dasharray', '0.01 ' + (boy.P - 0.01));
    }
    kirpR.setAttribute('width', g.w); kirpR.setAttribute('height', g.h); kirpR.setAttribute('rx', g.r); kirpR.setAttribute('ry', g.r);
    const bw = g.w * 0.38;
    const kay = g.h * 0.3;
    parilti.setAttribute('points', (kay) + ',0 ' + (kay + bw) + ',0 ' + bw + ',' + g.h + ' 0,' + g.h);
    boy.bw = bw; boy.kay = kay;
  };

  const adim = (t) => {
    if (durdu) return;
    rAF(adim);
    // Kare aralığı sürekli uzunsa (TV yetiştiremiyor) sade kipe geç
    if (sonKare) {
      araToplam += t - sonKare;
      araSay++;
      if (araSay >= 40) {
        if (!sade && araToplam / araSay > 38) kat(true);
        araToplam = 0; araSay = 0;
      }
    }
    sonKare = t;

    const yeni = odakHedefi(doc);
    if (!yeni) {
      if (hedef) { hedef = null; svg.style.display = 'none'; }
      return;
    }
    const r = yeni.getBoundingClientRect();
    const ow = yeni.offsetWidth || r.width;
    const s = r.width / ow;
    if (yeni !== hedef) {
      const vardi = hedef && doc.body.contains(hedef);
      hedef = yeni;
      tabanR = yarica(yeni, ow, yeni.offsetHeight || r.height);
      svg.style.display = 'block';
      if (vardi) suzulBitis = t + 170;
      else { g.x = r.left; g.y = r.top; g.w = r.width; g.h = r.height; g.r = tabanR * s; suzulBitis = 0; }
    }
    let rad = tabanR * s;
    const yari = Math.min(r.width, r.height) / 2;
    if (rad > yari) rad = yari;
    if (t < suzulBitis) {
      const k = 1 - Math.exp(-(t - (sonCiz || t - 16)) / 1000 * 18);
      g.x += (r.left - g.x) * k; g.y += (r.top - g.y) * k; g.w += (r.width - g.w) * k; g.h += (r.height - g.h) * k; g.r += (rad - g.r) * k;
    } else { g.x = r.left; g.y = r.top; g.w = r.width; g.h = r.height; g.r = rad; }
    sonCiz = t;

    if (Math.abs(g.w - boy.w) > 0.4 || Math.abs(g.h - boy.h) > 0.4 || Math.abs(g.r - boy.r) > 0.4) olculerYaz();
    grup.setAttribute('transform', 'translate(' + g.x + ',' + g.y + ')');

    // Işık ~30 kare/sn: dönüş konumu
    if (t - boy.t < 32) return;
    boy.t = t;
    const ts = t / 1000;
    const per = periyot(boy.P);
    const ph = (ts / per) % 1;
    for (let i = 0; i < es.length; i++) {
      const l = L[i];
      if (l.t === 'iz') {
        const len = boy.P * l.uz;
        es[i].setAttribute('stroke-dashoffset', len - (ph + l.off) * boy.P);
      } else if (l.t === 'nokta') es[i].setAttribute('stroke-dashoffset', 0.01 - (ph + l.off) * boy.P);
    }
    if (!sade) {
      const gp = (ts / 1.6) % 1;
      if (gp < 0.5) {
        const sw = gp / 0.5;
        const dx = -(boy.bw + boy.kay) + sw * (g.w + boy.bw + boy.kay);
        parilti.setAttribute('transform', 'translate(' + dx + ',0)');
        parilti.setAttribute('display', 'inline');
      } else parilti.setAttribute('display', 'none');
    }
  };
  boy.t = 0;
  kat(false);
  rAF(adim);
  return () => { durdu = true; if (svg.parentNode) svg.parentNode.removeChild(svg); };
}
