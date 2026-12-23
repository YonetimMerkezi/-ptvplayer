// XMLTV işi: ham (gerekirse gzip'li) parçalar → listedeki kanalların programları. Worker ve ana iş parçacığı aynı kodu kullanır.
import { XmltvParser, buildEpgIndex, resolveEpgId, packProg } from './epg.js';

// Ayrıştırılmış rehberi canlı kanallarla eşler: { map: kanal → rehber kimliği, prog: rehber kimliği → satırlar, matched }
export function matchParsed(parsed, live) {
  if (!parsed.count) throw new Error('Rehberde güncel program yok');
  const index = buildEpgIndex(parsed);
  const map = {};
  const prog = {};
  let matched = 0;
  for (const ch of live) {
    const eid = resolveEpgId(ch, index);
    if (!eid || !parsed.byChannel.has(eid)) continue;
    if (map[ch.id] === undefined) matched++;
    map[ch.id] = eid;
    if (!prog[eid]) prog[eid] = parsed.byChannel.get(eid).map(packProg);
  }
  return { map, prog, matched };
}

export function createEpgJob({ now }) {
  const parser = new XmltvParser({ now });
  const dec = new TextDecoder('utf-8');
  let mode = ''; // '' | 'ham' | 'gz'
  let writer = null;
  let pump = null;
  let err = null;
  const text = (b, last = false) => {
    const t = dec.decode(b, { stream: !last });
    if (t) parser.push(t);
  };
  return {
    async push(b) {
      if (err) throw err;
      if (!b.length) return;
      if (!mode) {
        mode = b.length > 1 && b[0] === 0x1f && b[1] === 0x8b ? 'gz' : 'ham';
        if (mode === 'gz') {
          const ds = new DecompressionStream('gzip');
          writer = ds.writable.getWriter();
          const reader = ds.readable.getReader();
          pump = (async () => {
            for (;;) {
              const { done, value } = await reader.read();
              if (done) return;
              text(value);
            }
          })().catch((e) => { err = e; });
        }
      }
      if (mode === 'gz') await writer.write(b);
      else text(b);
    },
    async end(live) {
      if (mode === 'gz') {
        await writer.close();
        await pump;
      }
      if (err) throw err;
      text(new Uint8Array(0), true);
      return matchParsed(parser.end(), live);
    },
  };
}
