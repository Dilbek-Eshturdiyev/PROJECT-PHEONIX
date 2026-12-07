// Home page effects. Each one sleeps while it is off screen, follows the mouse or a finger,
// and stays still when the visitor asked the system for less motion (RM).
//   1. Ash logo:    after the big logo draws itself it turns into red particles that scatter under the pointer and fly back.
//   2. Ink reveal:  a panel of sign glosses; moving over it uncovers the red layer with the translation underneath.
//   3. Ring:        the ten sign languages on a tilted turning cylinder; drag to spin it.
//   4. Close wipe:  the red closing block opens from a small window to the full width as it scrolls in.
//   5. Aura:        soft red pools drift behind the home page.
//   6. Tunnel:      scrolling flies you down a tunnel of words; fast scrolling stretches them into streaks.
//   7. Flip:        the two mode cards turn in from the side in 3D as they scroll in.
//   8. Pinch:       the row nearest the middle of the screen swells like an icon in a dock.
//   9. Drop:        greetings fall into the closing block with weight; grab and throw them.
//  10. Magnet:      the big buttons lean toward the pointer.
import { RM } from './motion.js';
import { LITE, onLite } from './perf.js';
import { getLang, onLangChange, t } from './i18n.js';
import { BY_READY, langName } from './signlangs.js';

const $ = (s, r = document) => r.querySelector(s);
// canvases draw at screen sharpness, capped at 2x; in light mode (slow computer) at 1x
const DPR = () => Math.min(devicePixelRatio || 1, LITE ? 1 : 2);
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
// the Phoenix mark: a raised hand (sign language) with a flame in the palm (same shapes as assets/logo.svg), viewBox 0 0 100 100
const HAND = ["M37.3 64L37.3 31.3A5.3 5.3 0 0 0 26.7 31.3L26.7 64A5.3 5.3 0 0 0 37.3 64Z", "M49.3 64L49.3 17.3A5.3 5.3 0 0 0 38.7 17.3L38.7 64A5.3 5.3 0 0 0 49.3 64Z", "M61.3 64L61.3 21.3A5.3 5.3 0 0 0 50.7 21.3L50.7 64A5.3 5.3 0 0 0 61.3 64Z", "M73.3 64L73.3 35.3A5.3 5.3 0 0 0 62.7 35.3L62.7 64A5.3 5.3 0 0 0 73.3 64Z", "M34.51 76.36L13.51 50.36A5.8 5.8 0 0 0 4.49 57.64L25.49 83.64A5.8 5.8 0 0 0 34.51 76.36Z", "M26 66Q26 60 32 60H68Q74 60 74 66V80C74 90 66 97 56 97H44C34 97 26 90 26 80Z"];
const FLAME = ["M50 93C39 90 37 79 44 70C45.5 73 47.5 74.5 49 74C48 66 52 60 57 54C64 64 63 90 50 93Z"];
const CORE = ["M50 91C45 89.5 44.5 84 48 79.5C49 82.5 51 83.5 52.5 82C54.5 86 54.5 90 50 91Z"];

function initAsh() {
  const mark = $('#hero-mark'), logo = $('.hm-logo', mark || document);
  if (!mark || !logo || RM || !window.Path2D) return;
  const cv = document.createElement('canvas');
  cv.className = 'hm-ash'; cv.setAttribute('aria-hidden', 'true');
  mark.append(cv);
  const ctx = cv.getContext('2d');
  const PAD = 70;
  let P = [], W = 0, H = 0, color = '#f6efe3', color2 = '#ff4a1c', color3 = '#e9ff4d', frame = 0, energy = 1, ptr = null, ready = false;

  const build = () => {
    const mr = mark.getBoundingClientRect(), lr = logo.getBoundingClientRect();
    if (!lr.height) return;
    const s = lr.height / 100;                      // viewBox 0 0 100 100
    W = Math.ceil(lr.width + PAD * 2); H = Math.ceil(lr.height + PAD * 2);
    const d = DPR();
    cv.width = W * d; cv.height = H * d; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    cv.style.left = (lr.left - mr.left - PAD) + 'px'; cv.style.top = (lr.top - mr.top - PAD) + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
    // draw the mark once, off screen, and keep a particle on every few pixels of it
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const o = off.getContext('2d');
    o.setTransform(s, 0, 0, s, PAD, PAD);
    const old = P; P = [];
    const step = lr.height > 220 ? 4 : 3;
    // hand, then flame, then the lemon core: each keeps its own colour
    [[HAND, 0], [FLAME, 1], [CORE, 2]].forEach(([paths, c]) => {
      o.save(); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, W, H); o.restore(); o.fillStyle = '#000';
      paths.forEach(a => o.fill(new Path2D(a)));
      const px = o.getImageData(0, 0, W, H).data;
      for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
        if (px[(y * W + x) * 4 + 3] > 128) {
          const prev = old[P.length];
          const hx = x + (Math.random() - .5) * step * .7, hy = y + (Math.random() - .5) * step * .7;
          P.push({ hx, hy, c, x: prev ? prev.x : hx, y: prev ? prev.y : hy, vx: 0, vy: 0, z: .7 + Math.random() * .6 });
        }
      }
    });
    if (ready) wake();
  };

  const tick = () => {
    if (!ready) return false;
    if (frame++ % 30 === 0) { const cs = getComputedStyle(mark); color = cs.getPropertyValue('--lg-hand').trim() || color; color2 = cs.getPropertyValue('--lg-flame').trim() || color2; color3 = cs.getPropertyValue('--lg-core').trim() || color3; }
    const R = Math.max(60, H * .22), R2 = R * R;
    let e = 0;
    ctx.clearRect(0, 0, W, H);
    for (const p of P) {
      ctx.fillStyle = p.c === 2 ? color3 : p.c ? color2 : color;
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
    const fam = getComputedStyle(stage).getPropertyValue('--font-display') || 'Manrope, sans-serif';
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
    if (!LITE) ctx.filter = 'url(#ink-goo)'; // sharpens the soft blobs into a liquid edge (too costly without a GPU)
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
  onLite(() => { if (W) resize(); });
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

// ---------------------------------------------------------------- 5. moving colour field behind the home page
// Three soft red/rose pools drift slowly (CSS); the nearest one leans toward the pointer.
function initAura() {
  const aura = $('#aura'); if (!aura || RM || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let raf = 0, x = .5, y = .3;
  addEventListener('pointermove', e => {
    x = e.clientX / innerWidth; y = e.clientY / innerHeight;
    raf ||= requestAnimationFrame(() => { raf = 0; aura.style.setProperty('--mx', x.toFixed(3)); aura.style.setProperty('--my', y.toFixed(3)); });
  }, { passive: true });
}

// ---------------------------------------------------------------- 6. hyperspace tunnel of words
// A tall sticky section: scrolling flies you down a tunnel lined with words the models know.
// The faster you scroll, the more the words stretch into light streaks.
const TUNNEL_WORDS = ['привет', 'спасибо', 'вода', 'дом', 'школа', 'друг', 'мама', 'папа', 'хлеб', 'врач', 'помощь', 'семья', 'любовь', 'утро', 'город', 'улица', 'собака', 'книга', 'работа', 'да', 'нет',
  'hello', 'thank you', 'water', 'home', 'school', 'friend', 'mother', 'father', 'book', 'help', 'family', 'computer', 'rabbit', 'doctor', 'yes', 'no', 'love', 'morning', 'drink', 'eat', 'good', 'please', 'sorry'];
function initTunnel() {
  const sec = $('#tunnel'), cv = $('#tunnel-cv'); if (!sec || !cv) return;
  const ctx = cv.getContext('2d');
  const N = 170, DEPTH = 26;
  const W_ = TUNNEL_WORDS;
  const items = Array.from({ length: N }, (_, i) => ({ w: W_[i % W_.length], a: (i * 2.399) % (Math.PI * 2), z: (i / N) * DEPTH, r: .82 + ((i * 7) % 10) / 40, red: i % 9 === 0 }));
  let W = 0, H = 0, cam = 0, vel = 0, lastP = 0, ink = '#0a1030', red = '#1a3df5', frame = 0, fam = 'Manrope, sans-serif';
  // Each word is drawn once into its own small canvas and then only scaled and placed every frame.
  // Setting ctx.font and calling fillText for 170 words of different sizes 60 times a second was
  // the heaviest thing on the page (it froze slow Windows laptops); drawImage is far cheaper.
  let sprites = new Map();
  const BASE = 96;                                  // font size the sprites are drawn at
  const sprite = (w, color) => {
    const key = color + '|' + w;
    let sp = sprites.get(key);
    if (sp) return sp;
    const k = LITE ? .7 : Math.min(1.5, DPR());     // sprite sharpness
    const c = document.createElement('canvas'), g = c.getContext('2d');
    const font = `800 ${BASE * k}px ${fam}`;
    g.font = font;
    const tw = Math.ceil(g.measureText(w).width) + 8 * k, th = Math.ceil(BASE * 1.35 * k);
    c.width = tw; c.height = th;
    g.font = font; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(w, tw / 2, th / 2);
    sp = { c, w: tw / (BASE * k), h: th / (BASE * k) };   // size in units of the font size
    sprites.set(key, sp);
    return sp;
  };
  const resetSprites = () => { sprites = new Map(); };
  const resize = () => {
    const r = cv.getBoundingClientRect(); W = r.width; H = r.height; const d = DPR();
    cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    const f = css(document.documentElement, '--font-display') || fam;
    if (f !== fam) { fam = f; resetSprites(); }
  };
  document.fonts?.ready.then(resetSprites);
  onLite(() => { resetSprites(); if (W) resize(); });
  const progress = () => {
    const r = sec.getBoundingClientRect();
    return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  };
  const tick = () => {
    if (frame++ % 30 === 0) {
      const i2 = css(document.documentElement, '--ink') || ink, r2 = css(document.documentElement, '--red') || red;
      if (i2 !== ink || r2 !== red) { ink = i2; red = r2; resetSprites(); }   // theme changed: old colours go
    }
    const p = progress();
    const dp = p - lastP; lastP = p;
    vel += (dp * 60 - vel) * .15;                    // scroll speed, smoothed
    cam += .012 + Math.max(0, vel) * 1.2 + (RM ? 0 : 0);
    sec.style.setProperty('--tp', p.toFixed(3));
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, R = Math.max(W, H) * .55, f = 1.1;
    const warp = Math.min(1, Math.abs(vel) * 2.5);
    ctx.strokeStyle = ink; ctx.lineWidth = 1;                     // the tunnel walls: rings rushing past
    for (let i = 0; i < 14; i++) {
      const z = ((i * 2 - cam * 1) % 28 + 28) % 28 + .4, k = f / z;
      ctx.globalAlpha = Math.min(.14, (28 - z) / 120) * Math.min(1, z / 2);
      ctx.beginPath(); ctx.ellipse(cx, cy, R * k, R * k * .82, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const live = LITE ? items.filter((_, i) => i % 2 === 0) : items;   // light mode: half the words
    const sorted = live.map(it => ({ it, z: ((it.z - cam) % DEPTH + DEPTH) % DEPTH + .35 })).sort((a, b) => b.z - a.z);
    for (const { it, z } of sorted) {
      const k = f / z, x = cx + Math.cos(it.a) * R * it.r * k, y = cy + Math.sin(it.a) * R * it.r * k * .82;
      const size = Math.min(150, 30 * k * (W < 600 ? .7 : 1));
      if (size < 3) continue;
      const alpha = Math.min(1, (DEPTH - z) / 8) * Math.min(1, z / 1.2);
      if (warp > .05 && !LITE) {                       // light streak toward the centre
        const k2 = f / (z + warp * 1.6);
        ctx.strokeStyle = it.red ? red : ink; ctx.globalAlpha = alpha * .35 * warp; ctx.lineWidth = Math.max(1, size * .08);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx + Math.cos(it.a) * R * it.r * k2, cy + Math.sin(it.a) * R * it.r * k2 * .82); ctx.stroke();
      }
      ctx.globalAlpha = alpha;
      const sp = sprite(it.w, it.red ? red : ink), sw = sp.w * size, sh = sp.h * size;
      ctx.drawImage(sp.c, x - sw / 2, y - sh / 2, sw, sh);
    }
    ctx.globalAlpha = 1;
  };
  new ResizeObserver(resize).observe(cv);
  if (RM) { resize(); requestAnimationFrame(tick); return; }
  whileVisible(cv, tick);
}

// ---------------------------------------------------------------- 7. the two mode cards turn in, in 3D
function initFlip() {
  const pair = $('.meet-pair'); if (!pair || RM) return;
  pair.classList.add('flip');
  let raf = 0;
  const set = () => {
    raf = 0;
    const r = pair.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * .8)));
    pair.style.setProperty('--fp', p.toFixed(3));
  };
  addEventListener('scroll', () => { raf ||= requestAnimationFrame(set); }, { passive: true });
  set();
}

// ---------------------------------------------------------------- 8. dock-style rows: the row nearest the middle of the screen swells
function initPinch() {
  const rows = [...document.querySelectorAll('.news > div')]; if (!rows.length || RM) return;
  const list = rows[0].parentElement; list.classList.add('pinch');
  let raf = 0;
  const set = () => {
    raf = 0;
    const mid = innerHeight * .5;
    rows.forEach(r => {
      const b = r.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - mid) / innerHeight;
      const k = Math.max(0, 1 - d * 2.2);              // 1 at the centre, 0 far away
      r.style.setProperty('--pk', k.toFixed(3));
    });
  };
  addEventListener('scroll', () => { raf ||= requestAnimationFrame(set); }, { passive: true });
  addEventListener('resize', set); set();
}

// ---------------------------------------------------------------- 9. words with weight in the closing block
// Greetings in the three output languages fall in, bounce, pile up; grab and throw them, or click to knock them about.
const DROP_WORDS = ['Salom', 'Привет', 'Hello', 'Rahmat', 'Спасибо', 'Thank you', 'Yordam', 'Помощь', 'Help', 'Do\'st', 'Друг', 'Friend'];
function initDrop() {
  const box = $('#drop'); if (!box) return;
  const host = box.parentElement;
  const B = DROP_WORDS.map((w, i) => {
    const el = document.createElement('span'); el.className = 'drop-w' + (i % 4 === 0 ? ' is-solid' : ''); el.textContent = w; box.append(el);
    return { el, x: 0, y: 0, vx: 0, vy: 0, w: 0, h: 0, rot: 0, vr: 0 };
  });
  let W = 0, H = 0, started = false, grab = null;
  const measure = () => {
    W = box.clientWidth; H = box.clientHeight;
    B.forEach(b => { b.w = b.el.offsetWidth; b.h = b.el.offsetHeight; });
  };
  const drop = () => {
    measure();
    B.forEach((b, i) => { b.x = 20 + Math.random() * Math.max(1, W - b.w - 40); b.y = -80 - i * 70; b.vx = (Math.random() - .5) * 3; b.vy = 0; b.rot = (Math.random() - .5) * 30; b.vr = 0; });
  };
  const rest = () => {                                // still layout when motion is off: a neat loose pile on the floor
    measure(); let x = 16, y = H - 16;
    B.forEach(b => { if (x + b.w > W - 16) { x = 16; y -= b.h + 6; } b.x = x; b.y = y - b.h; b.rot = 0; x += b.w + 8; paint(b); });
  };
  const paint = b => { b.el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) rotate(${b.rot.toFixed(1)}deg)`; };
  const tick = () => {
    if (!started) return false;
    for (const b of B) {
      if (b === grab?.b) continue;
      b.vy += .55; b.vx *= .995; b.vr *= .98;
      b.x += b.vx; b.y += b.vy; b.rot += b.vr;
      if (b.y + b.h > H) { b.y = H - b.h; b.vy *= -.35; b.vx *= .85; b.vr = b.vx * .6; if (Math.abs(b.vy) < 1) b.vy = 0; b.rot *= .9; }
      if (b.x < 0) { b.x = 0; b.vx *= -.6; }
      if (b.x + b.w > W) { b.x = W - b.w; b.vx *= -.6; }
    }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {   // push overlapping words apart
      const a = B[i], c = B[j];
      const ox = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x), oy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y);
      if (ox <= 0 || oy <= 0) continue;
      const fa = a === grab?.b ? 0 : (c === grab?.b ? 1 : .5), fc = 1 - fa;
      if (ox < oy) { const s = a.x < c.x ? -1 : 1; a.x += s * ox * fa; c.x -= s * ox * fc; const v = (a.vx + c.vx) / 2; a.vx = v; c.vx = v; }
      else { const s = a.y < c.y ? -1 : 1; a.y += s * oy * fa; c.y -= s * oy * fc; if (s < 0) a.vy = Math.min(a.vy, 0); else c.vy = Math.min(c.vy, 0); a.vx *= .9; c.vx *= .9; }
    }
    B.forEach(paint);
  };
  const wake = whileVisible(box, tick);
  if (RM) { requestAnimationFrame(rest); addEventListener('resize', rest); return; }
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); drop(); started = true; wake(); } }, { threshold: .35 }).observe(box);
  const local = e => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  B.forEach(b => b.el.addEventListener('pointerdown', e => {
    const p = local(e); grab = { b, dx: p.x - b.x, dy: p.y - b.y, lx: p.x, ly: p.y };
    b.el.setPointerCapture(e.pointerId); b.el.classList.add('held'); wake();
  }));
  box.addEventListener('pointermove', e => {
    if (!grab) return; const p = local(e), b = grab.b;
    b.vx = p.x - grab.lx; b.vy = p.y - grab.ly; grab.lx = p.x; grab.ly = p.y;
    b.x = Math.max(0, Math.min(W - b.w, p.x - grab.dx)); b.y = Math.min(H - b.h, p.y - grab.dy); b.rot += b.vx * .3; paint(b);
  });
  const up = () => { if (!grab) return; grab.b.el.classList.remove('held'); grab = null; wake(); };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('pointerdown', e => {          // a click on empty space knocks nearby words upward
    if (e.target !== box) return; const p = local(e);
    B.forEach(b => { const dx = b.x + b.w / 2 - p.x, dy = b.y + b.h / 2 - p.y, d = Math.hypot(dx, dy) || 1; if (d < 240) { const f = (1 - d / 240) * 16; b.vx += dx / d * f; b.vy += dy / d * f - 6; b.vr += (Math.random() - .5) * 12; } });
    wake();
  });
  addEventListener('resize', () => { if (started) measure(); });
  host.classList.add('has-drop');
}

// ---------------------------------------------------------------- 10. magnetic buttons
function initMagnet() {
  if (RM || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.querySelectorAll('#landing .tx-launch, #landing .ph-btn--big').forEach(el => {
    el.classList.add('magnet');
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--gx', ((e.clientX - r.left - r.width / 2) * .22).toFixed(1) + 'px');
      el.style.setProperty('--gy', ((e.clientY - r.top - r.height / 2) * .3).toFixed(1) + 'px');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--gx', '0px'); el.style.setProperty('--gy', '0px'); });
  });
}

// Endless CSS loops (ripples, equaliser bars, sheens) keep the browser restyling every frame even
// when their block is far off screen. Pause each home-page block while it is out of view.
function initPauseOffscreen() {
  if (!('IntersectionObserver' in window)) return;
  const blocks = [...document.querySelectorAll('#landing > :not(.aura)')];
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('anim-off', !e.isIntersecting)), { rootMargin: '120px 0px' });
  blocks.forEach(el => io.observe(el));
}

export function initEffects() {
  // each effect starts on its own: one failing (old browser) leaves the others and the page working
  [initPauseOffscreen, initAura, initAsh, initInk, initTunnel, initFlip, initRing, initPinch, initDrop, initCloseWipe, initMagnet].forEach(fn => {
    try { fn(); } catch (e) { console.error('[phoenix] effect failed:', fn.name, e); }
  });
}
