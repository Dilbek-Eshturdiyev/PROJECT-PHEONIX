// Theme switch effect. Going dark, the page catches fire at the button you pressed and burns away into the dark theme:
// a ragged flame front with a glowing ember line, scorch ahead of it, sparks and ash lifting off. Going light is the
// rebirth: the white page rises out of the dark with a golden edge and rising embers.
// How: the View Transitions API keeps a live picture of the new theme and we clip it with a flame-shaped polygon that
// grows from the button. A full-screen canvas (its own transition layer, so it sits above both pictures) draws the fire
// along exactly the same polygon. Browsers without View Transitions flip at once and get the fire ring only.
import { RM } from './motion.js';

const N = 132;          // points on the flame front
const KF = 60;          // keyframes handed to the clip animation (the canvas interpolates the same ones)
const COS = new Float32Array(N), SIN = new Float32Array(N);
for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; COS[i] = Math.cos(a); SIN[i] = Math.sin(a); }

const hasVT = typeof document.startViewTransition === 'function';
let busy = false;

// Slow ignition, fast spread, soft finish.
const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

/** Flame front keyframes: KF+1 arrays of N*2 numbers (x,y), in viewport pixels. */
function buildFront(cx, cy, W, H, dur, toDark) {
  const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
  const amp = Math.max(26, Math.min(78, Math.max(W, H) * .065));
  const seed = Math.random() * 50;
  // Fire licks upward faster than it spreads down; the rebirth leans up a little less.
  const lift = toDark ? .62 : .4;
  const end = far + amp * (1.1 + lift) + 4;
  const frames = [];
  for (let j = 0; j <= KF; j++) {
    const p = j / KF, s = p * dur / 1000;
    const R = ease(p) * end;
    const k = Math.min(1, R / (amp * 2.4));   // keep the spark small and round at the very start
    const f = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const n = Math.sin(5 * a + seed + s * 3.3) * .42
              + Math.sin(9 * a - s * 5.1 + seed * 1.7) * .28
              + Math.sin(16 * a + s * 8.2 + seed * .6) * .18
              + Math.sin(27 * a - s * 12.5) * .12;
      const up = Math.max(0, -SIN[i]) * lift;
      const r = Math.max(0, R + amp * k * (n + up));
      f[i * 2] = cx + COS[i] * r; f[i * 2 + 1] = cy + SIN[i] * r;
    }
    frames.push(f);
  }
  return frames;
}

const toPolygon = f => {
  let s = 'polygon(';
  for (let i = 0; i < N; i++) s += (i ? ',' : '') + f[i * 2].toFixed(1) + 'px ' + f[i * 2 + 1].toFixed(1) + 'px';
  return s + ')';
};

function makeCanvas() {
  const c = document.createElement('canvas');
  c.className = 'theme-fx';
  c.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr);
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  document.body.appendChild(c);
  return { c, ctx };
}

const PAL = {
  dark: { // burning into the dark: scorch, orange ember line, white-hot core
    scorch: 'rgba(70,24,10,.16)', glow: 'rgba(255,92,36,.22)', mid: 'rgba(255,128,40,.62)', core: 'rgba(255,236,190,.95)',
    spark: ['#ffd27a', '#ff8a3a', '#ff5a2a', '#d9241c'], ash: '#5a4a48', op: 'source-over',
  },
  light: { // rising into the light: red-gold edge, embers that climb
    scorch: 'rgba(255,90,60,.10)', glow: 'rgba(255,80,60,.26)', mid: 'rgba(255,170,90,.6)', core: 'rgba(255,246,220,.95)',
    spark: ['#fff2c4', '#ffd27a', '#ffa04a', '#ff5a4f'], ash: null, op: 'lighter',
  },
};

/**
 * Switch the theme with the fire effect.
 * @param {object} o
 * @param {boolean} o.toDark  where we are going
 * @param {Element} [o.origin] element the fire starts from (defaults to the top-right corner)
 * @param {() => void} o.commit  applies the new theme to the page
 */
export function burnTheme({ toDark, origin, commit }) {
  if (busy) return false;
  if (RM) { commit(); return true; }
  busy = true;
  const W = innerWidth, H = innerHeight;
  const r = origin?.getBoundingClientRect?.();
  // Start at the control; if it is scrolled out of view, start from the nearest screen edge instead.
  const cx = r && r.width ? Math.min(W - 8, Math.max(8, r.left + r.width / 2)) : W - 40;
  const cy = r && r.width ? Math.min(H - 8, Math.max(8, r.top + r.height / 2)) : 32;
  const small = Math.min(W, H) < 600;
  const dur = small ? 1050 : 1250;
  const pal = PAL[toDark ? 'dark' : 'light'];
  const frames = buildFront(cx, cy, W, H, dur, toDark);
  const pts = new Float32Array(N * 2);
  const sparks = [];
  let fx = null, clip = null, t0 = 0, raf = 0, ended = false, endAt = 0;

  // Where the front is at progress p, matching the clip animation (linear between keyframes).
  const frontAt = p => {
    const x = Math.min(KF, Math.max(0, p * KF)), j = Math.min(KF - 1, Math.floor(x)), u = x - j;
    const a = frames[j], b = frames[j + 1];
    for (let i = 0; i < N * 2; i++) pts[i] = a[i] + (b[i] - a[i]) * u;
  };
  const trace = ctx => {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 1; i < N; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
    ctx.closePath();
  };
  const spawn = (p, dt) => {
    const want = (small ? 70 : 140) * dt * (p < .08 ? .3 : 1);
    for (let n = 0; n < want || (Math.random() < want - n); n++) {
      const i = (Math.random() * N) | 0, x = pts[i * 2], y = pts[i * 2 + 1];
      if (x < -10 || y < -10 || x > W + 10 || y > H + 10) { if (n > want) break; continue; }
      const out = 30 + Math.random() * 110, ash = pal.ash && Math.random() < .28;
      sparks.push({
        x, y, vx: COS[i] * out + (Math.random() - .5) * 40, vy: SIN[i] * out - 60 - Math.random() * 120,
        life: 0, max: .55 + Math.random() * .7, size: ash ? 1.6 + Math.random() * 2.4 : .8 + Math.random() * 1.9,
        col: ash ? pal.ash : pal.spark[(Math.random() * pal.spark.length) | 0], ash, rot: Math.random() * 6, spin: (Math.random() - .5) * 8,
      });
      if (n > 3 * want) break;
    }
  };

  let last = 0;
  const draw = now => {
    const { ctx } = fx;
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
    let p;
    if (clip && clip.currentTime != null && !ended) p = Math.min(1, clip.currentTime / dur);
    else if (!ended) p = Math.min(1, (now - t0) / dur);
    else p = 1;
    if (p >= 1 && !ended) { ended = true; endAt = now; }
    ctx.clearRect(0, 0, W, H);

    if (!ended) {
      frontAt(p);
      const fade = p > .82 ? 1 - (p - .82) / .18 : 1;
      ctx.lineJoin = 'round';
      ctx.globalAlpha = fade;
      // Scorch just ahead of the flames (drawn plain so it darkens the white page going dark).
      ctx.globalCompositeOperation = 'source-over';
      trace(ctx); ctx.lineWidth = small ? 38 : 56; ctx.strokeStyle = pal.scorch; ctx.stroke();
      ctx.globalCompositeOperation = pal.op;
      ctx.lineWidth = small ? 18 : 26; ctx.strokeStyle = pal.glow; ctx.stroke();
      ctx.lineWidth = small ? 6 : 9; ctx.strokeStyle = pal.mid; ctx.stroke();
      ctx.lineWidth = 2.2; ctx.strokeStyle = pal.core; ctx.stroke();
      ctx.globalAlpha = 1;
      spawn(p, dt);
    }

    ctx.globalCompositeOperation = pal.op;
    for (let k = sparks.length - 1; k >= 0; k--) {
      const s = sparks[k];
      s.life += dt;
      if (s.life >= s.max) { sparks.splice(k, 1); continue; }
      s.vy -= (s.ash ? 40 : 90) * dt;         // heat lifts them
      s.vx *= 1 - 1.6 * dt; s.vy *= 1 - .9 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.spin * dt;
      const a = 1 - s.life / s.max;
      ctx.globalAlpha = a;
      ctx.fillStyle = s.col;
      if (s.ash) {
        ctx.globalCompositeOperation = 'source-over';
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.fillRect(-s.size, -s.size * .5, s.size * 2, s.size); ctx.restore();
        ctx.globalCompositeOperation = pal.op;
      } else {
        ctx.beginPath(); ctx.arc(s.x, s.y, s.size * (.6 + a * .6), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    if (ended && (!sparks.length || now - endAt > 1400)) { fx.c.remove(); busy = false; return; }
    raf = requestAnimationFrame(draw);
  };

  const start = () => { t0 = performance.now(); last = 0; raf = requestAnimationFrame(draw); };

  if (!hasVT) {
    commit();
    fx = makeCanvas();
    start();
    return true;
  }

  const root = document.documentElement;
  root.classList.add('theme-vt');
  const vt = document.startViewTransition(() => { commit(); fx = makeCanvas(); });
  vt.ready.then(() => {
    clip = root.animate(
      { clipPath: frames.map(toPolygon) },
      { duration: dur, easing: 'linear', fill: 'both', pseudoElement: '::view-transition-new(root)' },
    );
    start();
  }).catch(() => {
    // Transition skipped (tab hidden, etc.): the theme is already applied by the callback.
    if (fx) fx.c.remove();
    busy = false;
  });
  vt.finished.finally(() => root.classList.remove('theme-vt'));
  return true;
}

export const themeBusy = () => busy;
