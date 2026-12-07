// Light mode for slow computers.
// Many Windows laptops run the browser without graphics acceleration (old or blocked GPU driver,
// "Use graphics acceleration" switched off). Then every blur, glass panel and canvas effect is
// drawn by the processor and the home page stutters or freezes. Light mode keeps the same page
// but drops the costly parts: glass blur, drifting colour pools, blur-in transitions, and makes
// the canvas effects cheaper.
//
// It turns on by itself when
//   - the browser has no WebGL, or draws it in software (SwiftShader, llvmpipe, Microsoft Basic Render), or
//   - the page keeps running below ~26 frames a second for a few seconds after it opens.
// The choice is remembered for a week, so the next visit starts light at once.
// ?lite=1 forces it on, ?lite=0 forces it off (handy for checking both).
const KEY = 'phoenix_lite';
const WEEK = 7 * 24 * 3600 * 1000;
const html = document.documentElement;
const listeners = new Set();
const q = location.search.match(/[?&]lite=([01])\b/);

let why = '';

function softwareGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl', { failIfMajorPerformanceCaveat: true }) || c.getContext('experimental-webgl', { failIfMajorPerformanceCaveat: true });
    if (!gl) return 'no-webgl';     // missing, or only a slow software fallback is on offer
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) return 'software-gl';
  } catch (e) { return 'no-webgl'; }
  return '';
}

function remembered() {
  try { const at = +localStorage.getItem(KEY); return at && Date.now() - at < WEEK; } catch (e) { return false; }
}

if (q) why = q[1] === '1' ? 'forced' : '';
else why = remembered() ? 'remembered' : softwareGL();

export let LITE = !!why;
if (LITE) html.classList.add('lite');

/** Runs fn(true) now if light mode is on, and again later when it switches on. */
export function onLite(fn) { listeners.add(fn); if (LITE) fn(true); }
export const liteReason = () => why;

function goLite(reason) {
  if (LITE) return;
  LITE = true; why = reason;
  html.classList.add('lite');
  try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  listeners.forEach(fn => { try { fn(true); } catch (e) { console.error(e); } });
}

// Watch the frame rate for a while after the page opens. Only visible time counts, and a long
// gap (tab in the background, laptop asleep) is not taken as a slow frame.
function watchFrames() {
  if (LITE || q) return;
  let last = 0, frames = 0, time = 0, slowRuns = 0, windows = 0;
  const step = now => {
    if (LITE) return;
    if (last && document.visibilityState === 'visible') {
      const dt = now - last;
      if (dt < 1000) { frames++; time += dt; }
    }
    last = now;
    if (time >= 2000) {
      const fps = frames * 1000 / time;
      windows++;
      slowRuns = fps < 26 ? slowRuns + 1 : 0;
      frames = 0; time = 0;
      if (slowRuns >= 2) { goLite('slow-frames'); return; }
      if (windows >= 12) return;      // ~25 s of smooth running: stop watching
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

if (document.readyState === 'complete') setTimeout(watchFrames, 800);
else addEventListener('load', () => setTimeout(watchFrames, 800), { once: true });
