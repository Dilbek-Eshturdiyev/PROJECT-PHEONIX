// Home page effects. Each one sleeps while it is off screen, follows the mouse or a finger,
// and stays still when the visitor asked the system for less motion (RM).
//   1. Ash logo:    after the big logo draws itself it turns into red particles that scatter under the pointer and fly back.
//   2. Ink reveal:  a panel of sign glosses; moving over it uncovers the red layer with the translation underneath.
//   3. Ring:        the ten sign languages on a tilted turning cylinder; drag to spin it.
//   4. Close wipe:  the red closing block opens from a small window to the full width as it scrolls in.
import { RM } from './motion.js';
import { getLang, onLangChange, t } from './i18n.js';
import { BY_READY, langName } from './signlangs.js';

const $ = (s, r = document) => r.querySelector(s);
const DPR = () => Math.min(devicePixelRatio || 1, 2);
const css = (el, v) => getComputedStyle(el).getPropertyValue(v).trim();

// Runs `tick` every frame while `el` is on screen (and the home page is showing).
function whileVisible(el, tick) {
  let on = false, raf = 0;
  const loop = now => { raf = 0; if (!on) return; if (tick(now) !== false) raf = requestAnimationFrame(loop); };
  const wake = () => { if (on && !raf) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }, { rootMargin: '80px' }).observe(el);
  return wake;
}

// ---------------------------------------------------------------- 1. ash logo
const ARCS = ['M46 96A46 46 0 0 0 0 50', 'M50 96A46 46 0 0 1 96 50', 'M76 96A76 76 0 0 0 0 20', 'M20 96A76 76 0 0 1 96 20'];

function initAsh() {
  const mark = $('#hero-mark'), logo = $('.hm-logo', mark || document);
  if (!mark || !logo || RM || !window.Path2D) return;
  const cv = document.createElement('canvas');
  cv.className = 'hm-ash'; cv.setAttribute('aria-hidden', 'true');
  mark.append(cv);
  const ctx = cv.getContext('2d');
  const PAD = 70;
  let P = [], W = 0, H = 0, color = '#d9241c', frame = 0, energy = 1, ptr = null, ready = false;

  const build = () => {
    const mr = mark.getBoundingClientRect(), lr = logo.getBoundingClientRect();
    if (!lr.height) return;
    const s = lr.height / 86;                       // viewBox -2 12 100 86
    W = Math.ceil(lr.width + PAD * 2); H = Math.ceil(lr.height + PAD * 2);
    const d = DPR();
    cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    cv.style.left = (lr.left - mr.left - PAD) + 'px'; cv.style.top = (lr.top - mr.top - PAD) + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
    // draw the mark once, off screen, and keep a particle on every few pixels of it
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const o = off.getContext('2d');
    o.setTransform(s, 0, 0, s, PAD + 2 * s, PAD - 12 * s);
    o.lineWidth = 12; o.strokeStyle = '#000';
    ARCS.forEach(a => o.stroke(new Path2D(a)));
    const px = o.getImageData(0, 0, W, H).data;
    const step = lr.height > 220 ? 4 : 3;
    const old = P; P = [];
    for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
      if (px[(y * W + x) * 4 + 3] > 128) {
        const prev = old[P.length];
        const hx = x + (Math.random() - .5) * step * .7, hy = y + (Math.random() - .5) * step * .7;
        P.push({ hx, hy, x: prev ? prev.x : hx, y: prev ? prev.y : hy, vx: 0, vy: 0, z: .7 + Math.random() * .6 });
      }
    }
    if (ready) wake();
  };

  const tick = () => {
    if (!ready) return false;
    if (frame++ % 30 === 0) color = css(document.documentElement, '--red') || color;
    const R = Math.max(60, H * .22), R2 = R * R;
    let e = 0;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = color;
    for (const p of P) {
      if (ptr) {
        const dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) { const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 5 * p.z; p.vx += dx / d * f; p.vy += dy / d * f - .4; }
      }
      p.vx += (p.hx - p.x) * .035; p.vy += (p.hy - p.y) * .035;   // spring home
      p.vx *= .86; p.vy *= .86;
      p.x += p.vx; p.y += p.vy;
      e += Math.abs(p.vx) + Math.abs(p.vy);
      const sz = 1.4 + p.z * 1.8;
      ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
    }
    energy = e / (P.length || 1);
    if (ptr && ptr.t < performance.now() - 120) ptr = null;           // pointer stopped: let them settle
    const busy = !!ptr || energy > .02;
    mark.classList.toggle('ash-on', busy);                            // at rest the crisp drawn mark shows again
    if (!busy) ctx.clearRect(0, 0, W, H);
    return busy;                                                      // and the loop sleeps
  };
  const wake = whileVisible(cv, tick);

  const toLocal = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
  addEventListener('pointermove', e => {
    if (!ready || e.pointerType === 'touch') return;
    const p = toLocal(e);
    if (p.x < -40 || p.y < -40 || p.x > W + 40 || p.y > H + 40) return;
    ptr = p; mark.classList.add('ash-on'); wake();
  }, { passive: true });
  // a tap (or click) blows the mark apart from that point; it gathers itself back
  cv.addEventListener('pointerdown', e => {
    const p = toLocal(e);
    for (const q of P) {
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - d / (H * .9)) * 26 * q.z;
      q.vx += dx / d * f + (Math.random() - .5) * 4; q.vy += dy / d * f - Math.random() * 6;
    }
    mark.classList.add('ash-on'); wake();
  });

  // take over from the drawn SVG once its entrance has finished
  const start = () => {
    mark.classList.add('has-ash');   // the lean-toward-pointer is off, so canvas and SVG line up
    build(); ready = true;
    let to = 0;
    addEventListener('resize', () => { clearTimeout(to); to = setTimeout(build, 150); });
  };
  const html = document.documentElement;
  if (html.classList.contains('phx-pre') || html.classList.contains('phx-go')) {
    const mo = new MutationObserver(() => {
      if (!html.classList.contains('phx-pre') && !html.classList.contains('phx-go')) { mo.disconnect(); start(); }
    });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
  } else setTimeout(start, 600);
}

// ---------------------------------------------------------------- 2. ink reveal
function initInk() {
  const stage = $('#ink-stage'); if (!stage) return;
  const cv = $('canvas', stage), ctx = cv.getContext('2d');
  const mask = document.createElement('canvas'), m = mask.getContext('2d');
  const layer = document.createElement('canvas'), l = layer.getContext('2d');
  const MS = .5;                                   // the mask is drawn at half size, it is blurry anyway
  let W = 0, H = 0, last = null, idleAt = 0, auto = 0, touched = false;

  const paintLayer = () => {
    if (!W || !H) return;
    const d = DPR(), root = document.documentElement;
    layer.width = W * d; layer.height = H * d;
    l.setTransform(d, 0, 0, d, 0, 0);
    l.fillStyle = css(root, '--red'); l.fillRect(0, 0, W, H);
    l.fillStyle = css(root, '--on-red');
    const text = t('story.sentence');
    let size = Math.min(W / 6.2, H / 2.6, 150);
    const fam = getComputedStyle(stage).getPropertyValue('--font-display') || 'Geologica, sans-serif';
    const lines = () => {
      l.font = `800 ${size}px ${fam}`;
      const out = []; let cur = '';
      for (const w of text.split(' ')) {
        const next = cur ? cur + ' ' + w : w;
        if (l.measureText(next).width > W * .84 && cur) { out.push(cur); cur = w; } else cur = next;
      }
      out.push(cur); return out;
    };
    let ls = lines();
    while (ls.length * size * .98 > H * .78 && size > 24) { size *= .9; ls = lines(); }
    l.textBaseline = 'alphabetic';
    const lh = size * .98, top = (H - ls.length * lh) / 2 + size * .8;
    ls.forEach((s, i) => l.fillText(s, W * .08, top + i * lh));
    l.font = `600 ${Math.max(12, size * .14)}px ${fam}`;
    l.fillText(t('ink.under'), W * .08, H - Math.max(20, H * .07));
  };
  const resize = () => {
    const r = stage.getBoundingClientRect(); W = r.width; H = r.height;
    if (!W || !H) return;
    const d = DPR();
    cv.width = W * d; cv.height = H * d;
    mask.width = Math.ceil(W * MS); mask.height = Math.ceil(H * MS);
    m.setTransform(MS, 0, 0, MS, 0, 0);
    paintLayer();
    if (RM) { blob(W * .62, H * .5, Math.min(W, H) * .42); compose(); }
  };
  const blob = (x, y, r) => {
    const g = m.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.62, 'rgba(0,0,0,.95)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    m.fillStyle = g; m.beginPath(); m.arc(x, y, r, 0, Math.PI * 2); m.fill();
  };
  const stroke = (a, b, r) => {                    // a run of blobs between two pointer positions, a little wobbly
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (r * .25)));
    for (let i = 1; i <= n; i++) blob(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, r * (.85 + Math.random() * .3));
  };
  const compose = () => {
    if (!W || !H) return;
    const d = DPR();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'url(#ink-goo)';            // sharpens the soft blobs into a liquid edge
    ctx.drawImage(mask, 0, 0, W * d, H * d);
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(layer, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  };
  const R = () => Math.max(46, Math.min(W, H) * .2);
  let pending = [];
  const tick = now => {
    m.globalCompositeOperation = 'destination-out';  // the ink slowly closes again
    m.fillStyle = 'rgba(0,0,0,.022)'; m.fillRect(0, 0, W, H);
    m.globalCompositeOperation = 'source-over';
    for (const [a, b] of pending) stroke(a, b, R());
    pending = [];
    if (now - idleAt > 1600) {                       // nobody is moving: a slow drop wanders by itself
      auto += .011;
      const p = { x: W * (.5 + .36 * Math.sin(auto * 1.3)), y: H * (.5 + .3 * Math.sin(auto * 2.1 + 1)) };
      if (last && last.auto) stroke(last, p, R() * .8);
      last = { ...p, auto: true };
    }
    compose();
  };
  const wake = RM ? () => {} : whileVisible(stage, tick);
  const move = e => {
    const r = stage.getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (last && !last.auto) pending.push([last, p]); else pending.push([p, p]);
    last = p; idleAt = performance.now();
    if (!touched) { touched = true; stage.classList.add('touched'); }
    wake();
  };
  if (RM) stage.classList.add('touched');   // nothing to move: no hint
  if (!RM) {
    stage.addEventListener('pointermove', move, { passive: true });
    stage.addEventListener('pointerdown', move, { passive: true });
    stage.addEventListener('pointerleave', () => { last = null; });
  }
  new ResizeObserver(resize).observe(stage);
  onLangChange(() => { paintLayer(); if (RM) compose(); });
  new MutationObserver(() => { paintLayer(); if (RM) compose(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.fonts?.ready.then(() => { paintLayer(); if (RM) compose(); });
}

// ---------------------------------------------------------------- 3. language ring
function initRing() {
  const ring = $('#lring'), spin = $('#lring-spin'); if (!ring || !spin) return;
  const N = BY_READY.length, STEP = 360 / N;
  let cards = [], angle = 0, vel = RM ? 0 : -.12, drag = null, lastScroll = scrollY;

  const paint = lang => {
    spin.innerHTML = BY_READY.map((l, i) => `<div class="lring-card${l.ready ? ' is-ready' : ''}" style="--i:${i}">
      <b>${l.abbr}</b><span>${langName(l, lang)}</span><small>${l.ready ? t('l10.ready') : t('l10.soon')}</small></div>`).join('');
    cards = [...spin.children];
    place();
  };
  const place = () => {
    spin.style.transform = `rotateY(${angle}deg)`;
    cards.forEach((c, i) => {                        // cards turned away fade, the one facing you is full strength
      const a = ((i * STEP + angle) % 360 + 360) % 360, f = (Math.cos(a * Math.PI / 180) + 1) / 2;
      c.style.opacity = (.18 + f * .82).toFixed(3);
    });
  };
  const tick = () => {
    if (!drag) {
      const sv = scrollY - lastScroll; lastScroll = scrollY;
      vel += sv * .004;                               // scrolling gives it a little push
      vel += (-.12 - vel) * .03;                      // and it drifts back to its idle turn
      angle += vel;
    }
    place();
  };
  const wake = RM ? () => {} : whileVisible(ring, tick);
  ring.addEventListener('pointerdown', e => { drag = { x: e.clientX, a: angle, t: performance.now() }; ring.setPointerCapture(e.pointerId); ring.classList.add('grab'); wake(); });
  ring.addEventListener('pointermove', e => {
    if (!drag) return;
    const na = drag.a + (e.clientX - drag.x) * .35, now = performance.now();
    vel = (na - angle) / Math.max(1, (now - drag.t) / 16); drag.t = now;
    angle = na; if (RM) place();
  });
  const up = () => { drag = null; ring.classList.remove('grab'); };
  ring.addEventListener('pointerup', up); ring.addEventListener('pointercancel', up);
  onLangChange(paint);
  paint(getLang());
}

// ---------------------------------------------------------------- 4. closing block wipe
function initCloseWipe() {
  const box = $('.close'); if (!box || RM) return;
  box.classList.add('wipe');
  let raf = 0;
  const set = () => {
    raf = 0;
    const r = box.getBoundingClientRect(), vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * .75)));   // 0 when its top meets the screen bottom
    box.style.setProperty('--wp', p.toFixed(3));
  };
  addEventListener('scroll', () => { raf ||= requestAnimationFrame(set); }, { passive: true });
  addEventListener('resize', set);
  set();
}

export function initEffects() {
  initAsh();
  initInk();
  initRing();
  initCloseWipe();
}
