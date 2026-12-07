// Scroll video-story on the home page: the stage is pinned, scrolling plays five fast scenes.
// Each scene wipes in from the bottom (--c), then its stickers spring in (.on). Reduced motion: five stacked screens.
import { RM } from './motion.js';

export function initVStory() {
  const root = document.getElementById('vstory'); if (!root) return;
  const sc = [...root.querySelectorAll('.vs-sc')], flash = root.querySelector('.vs-flash'), vid = root.querySelector('.vs-vid');
  const N = sc.length;
  if (RM) { root.classList.add('vs-still'); sc.forEach(s => s.classList.add('on')); if (vid) vid.preload = 'metadata'; return; }
  const setVh = () => root.style.setProperty('--vh', innerHeight / 100 + 'px');
  setVh(); addEventListener('resize', setVh, { passive: true });
  let cur = -1, queued = false;
  const update = () => {
    queued = false;
    const r = root.getBoundingClientRect();
    if (!r.height) return;
    if (r.bottom < -200 || r.top > innerHeight + 200) { if (vid && !vid.paused) vid.pause(); return; }
    const total = Math.max(1, r.height - innerHeight), p = Math.min(1, Math.max(0, -r.top / total)), x = p * (N - 0.001);
    sc.forEach((s, i) => {
      const c = i === 0 ? 1 : Math.min(1, Math.max(0, (x - i) * 4));
      s.style.setProperty('--c', c.toFixed(3));
      s.classList.toggle('on', i === 0 ? r.top < innerHeight * 0.55 : c >= 0.6);
    });
    const idx = Math.min(N - 1, Math.floor(x));
    if (idx !== cur) {
      if (cur >= 0 && flash) { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
      cur = idx;
      if (vid) { if (idx === 1) vid.play().catch(() => {}); else vid.pause(); }
    }
  };
  const on = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', on, { passive: true }); addEventListener('resize', on, { passive: true });
  update();
}
