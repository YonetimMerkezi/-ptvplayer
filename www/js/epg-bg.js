// TV rehberini arka planda (Web Worker) işleyen köprü. Worker kurulamazsa (eski WebView) null döner; çağıran ana iş parçacığında sürer.
const READY_MS = 4000;
const WINDOW = 6; // worker'da bekleyen en çok parça: hızlı ağda bellek dolmasın

export async function openEpgWorker({ make = () => new Worker(new URL('./epg-worker.js', import.meta.url), { type: 'module' }) } = {}) {
  if (typeof Worker === 'undefined' && !make) return null;
  let w;
  try {
    w = make();
  } catch {
    return null;
  }
  let onReady = null;
  let onDone = null;
  let fail = null;
  let waiting = 0;
  let room = null;
  const bad = (e) => {
    fail = fail || (e instanceof Error ? e : new Error(String((e && e.message) || e || 'Rehber işlenemedi')));
    if (onReady) onReady(false);
    if (room) room();
    if (onDone) onDone.rej(fail);
  };
  w.onerror = (e) => bad(new Error((e && e.message) || 'Rehber işleyicisi açılamadı'));
  w.onmessage = ({ data: m }) => {
    if (m.t === 'ready') return onReady && onReady(true);
    if (m.t === 'ack') {
      waiting--;
      if (room) room();
    } else if (m.t === 'done') onDone && onDone.res(m.r);
    else if (m.t === 'fail') bad(new Error(m.m));
  };
  const ok = await new Promise((r) => {
    const t = setTimeout(() => r(false), READY_MS);
    onReady = (v) => { clearTimeout(t); r(v); };
  });
  onReady = null;
  if (!ok) {
    w.terminate();
    return null;
  }
  return {
    start(now) {
      w.postMessage({ t: 'start', now });
    },
    async push(b) {
      while (!fail && waiting >= WINDOW) await new Promise((r) => { room = r; });
      room = null;
      if (fail) throw fail;
      waiting++;
      const c = b.byteOffset === 0 && b.byteLength === b.buffer.byteLength ? b : b.slice();
      w.postMessage({ t: 'bytes', b: c.buffer }, [c.buffer]);
    },
    end(live) {
      if (fail) return Promise.reject(fail);
      return new Promise((res, rej) => {
        onDone = { res, rej };
        // yalnız eşleştirmede kullanılan alanlar gider: tüm listenin kopyası taşınmaz
        w.postMessage({ t: 'end', live: live.map((c) => ({ id: c.id, name: c.name, tvgId: c.tvgId, tvgName: c.tvgName })) });
      });
    },
    close() {
      w.terminate();
    },
  };
}
