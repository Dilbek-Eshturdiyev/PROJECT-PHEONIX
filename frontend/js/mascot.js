// Burgutbek, the site's mascot: a small 3D golden eagle (burgut) in the Phoenix kit that lives on the page.
// On the home page it sits in the hero next to the big Phoenix mark and waves hello. Scroll away (or open
// another page) and it flies down to perch on the right end of the dock. It follows the pointer with its head,
// blinks, ruffles now and then, and when tapped it throws its head back and screeches like an eagle
// (js/eagle-voice.js, unless its voice is off in Settings) and says something in a speech bubble.
// It leaves the conversation and payment pages alone, and Settings can turn it off.
// three.js and the bird (js/mascot-3d.js) load only after the page is idle, and never when WebGL is missing.
import { RM } from './motion.js';
import { settings } from './settings.js';
import { onLangChange, t } from './i18n.js';
import { screech } from './eagle-voice.js';

const HIDE_IN = new Set(['suhbat', 'tolov']);
const SEEN = 'phoenix_mascot_hi';
const $ = s => document.querySelector(s);

let api = null;          // the 3D bird once loaded
let mod = null;          // mascot-3d.js module
let el, hit, say, cv;
let pos = null, vel = { x: 0, y: 0, s: 0 };
let mode = '', attached = false, raf = 0, last = 0, frameSkip = 0;
let pointer = { x: -1, y: -1, at: 0 }, wander = { x: 0, y: 0, at: 0 };
let sayTimer = 0, pokes = 0, greeted = false, loading = false;

const theme = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const view = () => document.documentElement.dataset.view || 'landing';
const enabled = () => settings.get('mascot') !== false;

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

/** Where the bird should be right now, in viewport pixels: {x, y, s} (top-left corner and size of its box). */
function target() {
  const v = view();
  if (!enabled() || HIDE_IN.has(v)) { mode = 'away'; return { x: innerWidth + 40, y: -260, s: 140 }; }
  const html = document.documentElement;
  const perch = $('#hero-perch');
  if (v === 'landing' && !html.classList.contains('past-mark') && perch) {
    const r = perch.getBoundingClientRect();
    if (r.width > 0) { mode = 'hero'; return { x: r.left, y: r.top, s: r.width }; }
  }
  mode = 'dock';
  const d = $('.dock')?.getBoundingClientRect();
  const s = innerWidth < 720 ? 70 : 96;
  if (!d || !d.width) return { x: innerWidth - s - 16, y: innerHeight - s - 16, s };
  // feet on the top edge of the dock, near its right end
  return { x: d.right - s * 0.8, y: d.top - s * mod.FEET + 3, s };
}

function place() {
  const k = pos.s / mod.BOX;
  el.style.transform = `translate3d(${pos.x.toFixed(1)}px,${pos.y.toFixed(1)}px,0) scale(${k.toFixed(4)})`;
  el.style.setProperty('--k', k.toFixed(4));
  if (say.classList.contains('on')) placeSay();
}

function placeSay() {
  const w = say.offsetWidth, h = say.offsetHeight;
  let x = pos.x + pos.s * mod.HEAD.x - w / 2;
  x = Math.max(12, Math.min(innerWidth - w - 12, x));
  let y = pos.y + pos.s * (mode === 'dock' ? 0.04 : mod.HEAD.top + 0.02) - h - 6;
  let tip = Math.max(16, Math.min(w - 16, pos.x + pos.s * mod.HEAD.x - x));   // the bubble's tail points at the head
  const side = y < 64;   // no room above (top of the hero): speak from beside the head instead
  say.classList.toggle('side', side);
  if (side) {
    const hx = pos.x + pos.s * mod.HEAD.x, hy = pos.y + pos.s * mod.HEAD.y;
    x = Math.max(12, hx - pos.s * 0.2 - w);
    y = Math.max(70, hy - h / 2);
    tip = h / 2;
  }
  say.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
  say.style.setProperty('--tip', tip.toFixed(1) + 'px');
}

function speak(key) {
  say.textContent = t(key);
  say.classList.add('on');
  placeSay();
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => say.classList.remove('on'), Math.max(2600, say.textContent.length * 70));
}

// every tap is an eagle's cry, then a line in the bubble
const POKES = ['mascot.hi', 'mascot.eye', 'mascot.sign', 'mascot.theme', 'mascot.cam', 'mascot.sky', 'mascot.kind'];
let lastCry = 0;
function poke() {
  if (!api) return;
  const now = performance.now();
  if (now - lastCry < 900) return;            // one cry at a time
  lastCry = now;
  let key = POKES[pokes % POKES.length]; pokes++;
  if (key === 'mascot.theme' && theme() === 'dark') key = 'mascot.themeDark';
  if (settings.get('mascotVoice') !== false) { try { screech(0.45); } catch (e) { /* no audio here */ } }
  // the bubble lands as the cry ends
  setTimeout(() => speak(key), RM ? 0 : 520);
  if (RM) { still(); return; }
  api.screech();
  wake();
}

function greet() {
  if (greeted || mode !== 'hero') return;
  greeted = true;
  try { if (sessionStorage.getItem(SEEN)) return; sessionStorage.setItem(SEEN, '1'); } catch (e) {}
  setTimeout(() => { if (mode !== 'hero') return; api.wave(); speak('mascot.hi'); }, RM ? 0 : 250);
}

// ---------- animation loop ----------
function step(now) {
  raf = 0;
  if (document.hidden) return;
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  const prevMode = mode;
  const T = target();
  if (mode !== prevMode) attached = false;

  if (attached) {
    pos.x = T.x; pos.y = T.y; pos.s = T.s;
    api.fly(0, 0, 0);
  } else {
    // critically damped spring toward the target; the bird flaps while it travels
    const w = mode === 'away' ? 5.5 : 6.5;
    for (const k of ['x', 'y', 's']) {
      vel[k] += (w * w * (T[k] - pos[k]) - 2 * w * vel[k]) * dt;
      pos[k] += vel[k] * dt;
    }
    const sp = Math.hypot(vel.x, vel.y);
    api.fly(Math.min(1, sp / 260), vel.x / 900, vel.y / 900);
    const near = Math.hypot(T.x - pos.x, T.y - pos.y, T.s - pos.s) < 1.5 && sp < 20;
    if (near) {
      attached = true; pos.x = T.x; pos.y = T.y; pos.s = T.s; vel = { x: 0, y: 0, s: 0 };
      setQuality();
      if (mode === 'hero') greet();
    }
  }
  if (mode === 'away' && attached) { el.hidden = true; say.classList.remove('on'); return; } // gone until needed again
  el.hidden = false;
  place();

  // look at the pointer; with no pointer for a while, look around on its own
  const hx = pos.x + pos.s * mod.HEAD.x, hy = pos.y + pos.s * mod.HEAD.y;
  const side = hx / innerWidth - 0.5;    // turn toward the middle of the page
  api.face(side > 0.1 ? -1 : side < -0.1 ? 1 : 0);
  if (pointer.at && now - pointer.at < 3500) {
    api.lookAt((pointer.x - hx) / Math.max(260, innerWidth * 0.3), (pointer.y - hy) / Math.max(220, innerHeight * 0.35));
  } else {
    if (now > wander.at) { wander = { x: (Math.random() - 0.5) * 1.1 - side * 0.8, y: (Math.random() - 0.3) * 0.6, at: now + 1800 + Math.random() * 2600 }; }
    api.lookAt(wander.x, wander.y);
  }

  // sitting still with nothing going on: 30 fps is plenty
  const calm = attached && !api.busy && (!pointer.at || now - pointer.at > 600);
  if (!calm || (frameSkip ^= 1)) api.frame(calm ? dt * 2 : dt);
  raf = requestAnimationFrame(step);
}

function wake() {
  if (RM || !api || raf || document.hidden) return;
  last = 0;
  raf = requestAnimationFrame(step);
}

/** Reduced motion: no loop. Put the bird where it belongs and draw one still frame when something changes. */
function still() {
  if (!api) return;
  const T = target();
  if (mode === 'away') { el.hidden = true; return; }
  el.hidden = false;
  pos = { ...T };
  api.lookAt(-0.25, 0.1);
  place();
  api.frame(0.016);
}

function setQuality() {
  if (!api) return;
  // small on the dock: fewer pixels is enough
  const pr = Math.min(2, devicePixelRatio || 1) * Math.min(1, Math.max(0.45, pos.s / mod.BOX * 1.25));
  api.setPixelRatio(Math.max(0.5, Math.round(pr * 4) / 4));
}

async function load() {
  if (loading || api || !enabled() || !webglOK()) return;
  loading = true;
  try {
    mod = await import('./mascot-3d.js');
    api = mod.createMascot(cv, { theme: theme(), pixelRatio: Math.min(2, devicePixelRatio || 1) });
  } catch (e) { api = null; }
  loading = false;
  if (!api) { el.remove(); say.remove(); return; }
  hit.hidden = false;
  // first appearance: fly in from the top right corner
  const T = target();
  pos = RM ? { ...T } : { x: innerWidth + 30, y: Math.max(-80, T.y - 260), s: T.s * 0.8 };
  vel = { x: 0, y: 0, s: 0 };
  el.hidden = false;
  if (RM) { still(); greet(); } else wake();
}

export function initMascot() {
  if (/[?&]mascot=off\b/.test(location.search)) return;
  el = document.createElement('div');
  el.className = 'mascot';
  el.hidden = true;
  el.innerHTML = '<canvas aria-hidden="true"></canvas><button class="mascot-hit" type="button" hidden></button>';
  cv = el.querySelector('canvas');
  hit = el.querySelector('button');
  say = document.createElement('p');
  say.className = 'mascot-say';
  say.setAttribute('role', 'status');
  document.body.append(el, say);

  const label = () => hit.setAttribute('aria-label', t('mascot.label'));
  label(); onLangChange(() => { label(); if (say.classList.contains('on')) say.classList.remove('on'); });
  hit.addEventListener('click', poke);

  addEventListener('pointermove', e => { pointer = { x: e.clientX, y: e.clientY, at: performance.now() }; wake(); }, { passive: true });
  addEventListener('pointerdown', e => { pointer = { x: e.clientX, y: e.clientY, at: performance.now() }; wake(); }, { passive: true });
  const moved = () => { if (RM) still(); else wake(); };
  addEventListener('scroll', moved, { passive: true });
  addEventListener('resize', moved);
  addEventListener('hashchange', () => setTimeout(moved, 30));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) moved(); });
  new MutationObserver(() => {
    if (!api) return;
    api.setTheme(theme(), !RM && !el.hidden);
    if (RM) still(); else wake();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'data-view'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => api?.setTheme(theme(), !RM));

  settings.onChange(k => {
    if (k !== 'mascot') return;
    if (enabled()) { if (!api) load(); else { attached = false; moved(); } }
    else if (api) { if (RM) still(); else { attached = false; wake(); } say.classList.remove('on'); }
  });

  // after the intro has played and the browser is idle
  const go = () => (window.requestIdleCallback || setTimeout)(load, { timeout: 2500 });
  if (document.readyState === 'complete') setTimeout(go, RM ? 0 : 1400);
  else addEventListener('load', () => setTimeout(go, RM ? 0 : 1400), { once: true });
}
