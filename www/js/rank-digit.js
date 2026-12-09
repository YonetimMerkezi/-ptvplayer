// Ana sayfa önerilerinin büyük sıra sayıları (1-2-3): yazı tipinden bağımsız SVG; yüksekliği afiş yüksekliğini tam doldurur,
// sağ yanı afişin arkasına geçer (afiş üstte). Rakam biçimleri Montserrat ExtraBold'dan alındı
// (SIL Open Font License 1.1 — Copyright 2011 The Montserrat Project Authors, https://github.com/JulietaUla/Montserrat).
// [genişlik, yükseklik, yol]: yol sol üst köşesi (0,0) olan kutuya yerleştirildi.
const RAKAM = {
  1: [328, 700, 'M130 700V71L215 153H0V0H328V700Z'],
  2: [581, 714, 'M36 714V590L298 345Q326 318 339 298Q353 278 357 262Q362 246 362 231Q362 198 339 179Q317 160 272 160Q234 160 201 177Q168 194 147 228L0 146Q39 80 113 40Q187 0 290 0Q370 0 432 26Q493 52 527 100Q561 147 561 212Q561 246 553 280Q544 314 518 352Q492 389 442 435L235 627L201 557H581V714Z'],
  3: [576, 714, 'M271 714Q199 714 126 696Q53 678 0 645L71 496Q114 524 165 539Q216 554 266 554Q316 554 347 535Q377 516 377 481Q377 450 352 432Q327 413 269 413H186V288L374 85L394 153H35V0H541V124L353 327L257 272H310Q441 272 509 331Q576 389 576 481Q576 541 544 594Q512 647 444 681Q377 714 271 714Z'],
};
// Sıra rengi: açık üst ışık → ana renk → koyu alt; gölge katmanı (derinlik) ana rengin koyusu
const RENK = {
  1: ['#d5fff8', '#2dd4bf', '#0b6f68', '#053f3b'],
  2: ['#e3f4ff', '#38bdf8', '#1d4ed8', '#132f72'],
  3: ['#f4e9ff', '#c084fc', '#7c3aed', '#431784'],
};
export const rankDigitRatio = (n) => (RAKAM[n] ? RAKAM[n][0] / RAKAM[n][1] : 0);
export function rankDigitSvg(n) {
  const r = RAKAM[n];
  if (!r) return '';
  const [w, h, d] = r;
  const c = RENK[n];
  const k = Math.round(h * 0.03); // derinlik katmanının kayması
  return (
    `<svg class="hp-no" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">` +
    `<defs><linearGradient id="hp-g${n}" x1="0" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="0.42" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient></defs>` +
    `<path d="${d}" fill="${c[3]}" transform="translate(${k} ${k})"/>` +
    `<path d="${d}" fill="url(#hp-g${n})"/>` +
    '</svg>'
  );
}
