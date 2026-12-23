// Aynı veriyi veren adreslerin yarışı: ilk adres hata verirse sıradaki hemen, yavaş kalırsa hedgeMs sonra ona paralel başlar; denetimden geçen ilk
// yanıt kazanır. Adreslerin sırayla beklenmesi, tek yavaş adreste ekranı onlarca saniye boş bırakıyordu (GitHub ham dosya sunucusu aynı dosyayı
// kimi zaman 0,1 sn'de, kimi zaman 15 sn'de veriyor).
// urls: adres listesi; load(url) → Promise<değer>; check(değer): hata iletisi ('' = geçerli).
// Döner: { value, url }. Hiçbiri olmazsa hata atar; hata.why: her adresin nedeni.
export function firstGood(urls, load, { check = () => '', hedgeMs = 2500, timeoutMs = 20000 } = {}) {
  return new Promise((resolve, reject) => {
    const why = [];
    let next = 0;
    let running = 0;
    let done = false;
    let hedge = 0;
    const start = () => {
      if (done || next >= urls.length) return false;
      const url = urls[next++];
      running++;
      clearTimeout(hedge);
      if (next < urls.length) hedge = setTimeout(start, hedgeMs);
      let timer = 0;
      const limit = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('Sunucu zamanında yanıt vermedi')), timeoutMs); });
      Promise.race([Promise.resolve().then(() => load(url)), limit])
        .then((value) => {
          const bad = check(value);
          if (bad) throw new Error(bad);
          if (done) return;
          done = true;
          clearTimeout(hedge);
          resolve({ value, url });
        })
        .catch((e) => { why.push(`${hostOf(url)}: ${String((e && e.message) || e || 'hata').slice(0, 100)}`); })
        .then(() => {
          clearTimeout(timer);
          running--;
          if (done || start() || running > 0) return;
          done = true;
          clearTimeout(hedge);
          reject(Object.assign(new Error(why[0] || 'Adreslerin hiçbiri yanıt vermedi'), { why }));
        });
      return true;
    };
    if (!start()) reject(Object.assign(new Error('Adres yok'), { why }));
  });
}

const hostOf = (url) => {
  try {
    return new URL(url).hostname;
  } catch {
    return String(url).slice(0, 40);
  }
};
