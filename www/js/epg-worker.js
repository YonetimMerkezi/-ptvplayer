// TV rehberini (XMLTV) arayüzün iş parçacığı dışında açar, çözer ve ayrıştırır. Sağlayıcı rehberleri 30-100 MB olabiliyor: ana iş parçacığında
// işlenirken kumanda ve kaydırma kasıyordu. Ana taraf ham parçaları gönderir (epg-bg.js), bu dosya yalnız listedeki kanalların programlarını döndürür.
import { createEpgJob } from './epg-job.js';

let job = null;
self.onmessage = async (ev) => {
  const m = ev.data || {};
  try {
    if (m.t === 'start') {
      job = createEpgJob({ now: m.now });
    } else if (m.t === 'bytes') {
      await job.push(new Uint8Array(m.b));
      self.postMessage({ t: 'ack' });
    } else if (m.t === 'end') {
      self.postMessage({ t: 'done', r: await job.end(m.live) });
      job = null;
    }
  } catch (e) {
    job = null;
    self.postMessage({ t: 'fail', m: String((e && e.message) || e) });
  }
};
self.postMessage({ t: 'ready' });
