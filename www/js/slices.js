// Uzun hesapları arayüzü bekletmeden yapar: iş birkaç milisaniyelik dilimlere bölünür, dilimler arasında tuşlar ve çizim işlenir.
// Kumandaya yeni basıldıysa bekler: menüde ya da satırlarda gezinirken arka plan işi odağı takmasın.
// step(until): performance.now() until'i geçene dek çalışır; iş bittiyse true döner.
export function createSlices({ win = typeof window === 'undefined' ? null : window, ms = 5, gap = 20, quiet = 350, now = () => performance.now(), later = setTimeout } = {}) {
  let touched = -1e9;
  if (win && win.addEventListener) for (const ev of ['keydown', 'pointerdown', 'wheel', 'touchmove']) win.addEventListener(ev, () => { touched = now(); }, { capture: true, passive: true });
  const queue = [];
  let on = false;
  const turn = () => {
    const wait = touched + quiet - now();
    if (wait > 0) return void later(turn, wait);
    const job = queue[0];
    let done = true;
    try {
      done = job.step(now() + ms);
    } catch (e) {
      job.rej(e);
      queue.shift();
      done = false;
    }
    if (done && queue[0] === job) {
      queue.shift();
      job.res();
    }
    if (queue.length) later(turn, gap);
    else on = false;
  };
  return (step) => new Promise((res, rej) => {
    queue.push({ step, res, rej });
    if (on) return;
    on = true;
    later(turn, gap);
  });
}
