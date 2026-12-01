// The mascot's voice: an eagle's cry built from oscillators and noise with WebAudio (no recorded sample).
// A short "kli" and then the long falling "kiiee-aarr": a sawtooth whose pitch rises and falls between
// about 2 and 4 kHz, roughened with fast vibrato and a buzzing tremolo, shaped by a band-pass that tracks
// the pitch, with breathy noise on top. Every cry comes out a little different.
let ctx = null, grit = null;

function audio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    grit = new Float32Array(1024).map((_, i) => Math.tanh(((i / 1023) * 2 - 1) * 2.6));
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(c, seconds) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

/** One syllable. curve: [[time from start (s), pitch (Hz)], ...]. */
function syllable(c, out, t0, dur, curve, amp, rough) {
  const end = t0 + dur;
  const glide = param => {
    param.setValueAtTime(curve[0][1], t0);
    for (let i = 1; i < curve.length; i++) param.exponentialRampToValueAtTime(curve[i][1], t0 + curve[i][0]);
  };
  const osc = c.createOscillator(); osc.type = 'sawtooth'; glide(osc.frequency);
  // fast vibrato: the wobble in a raptor's cry
  const vib = c.createOscillator(); vib.frequency.value = 28 + Math.random() * 10;
  const vibAmt = c.createGain(); vibAmt.gain.value = 60 + rough * 60;
  vib.connect(vibAmt).connect(osc.frequency);
  // buzzing tremolo: the rasp
  const vca = c.createGain(); vca.gain.value = 0.6;
  const trem = c.createOscillator(); trem.frequency.value = 85 + Math.random() * 25;
  const tremAmt = c.createGain(); tremAmt.gain.value = 0.25 + rough * 0.3;
  trem.connect(tremAmt).connect(vca.gain);
  const shaper = c.createWaveShaper(); shaper.curve = grit;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2; glide(bp.frequency);
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1300;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;   // takes the fizz off the top
  osc.connect(vca).connect(shaper).connect(bp).connect(hp);
  // breath: noise through a narrow band at the pitch
  const nz = c.createBufferSource(); nz.buffer = noiseBuffer(c, dur + 0.05);
  const nbp = c.createBiquadFilter(); nbp.type = 'bandpass'; nbp.Q.value = 5; glide(nbp.frequency);
  const nAmt = c.createGain(); nAmt.gain.value = 0.55 + rough * 0.4;
  nz.connect(nbp).connect(nAmt).connect(hp);
  // envelope
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(amp, t0 + 0.025);
  env.gain.setValueAtTime(amp, t0 + dur * 0.35);
  env.gain.exponentialRampToValueAtTime(amp * 0.7, t0 + dur * 0.75);
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  hp.connect(lp).connect(env).connect(out);
  for (const n of [osc, vib, trem, nz]) { n.start(t0); n.stop(end + 0.05); }
}

/** Play one cry. Returns its length in seconds (0 when the browser has no audio). */
export function screech(volume = 0.5) {
  const c = audio(); if (!c) return 0;
  const t0 = c.currentTime + 0.03;
  const k = 0.94 + Math.random() * 0.12;          // pitch
  const L = 0.9 + Math.random() * 0.2;            // length
  const out = c.createGain(); out.gain.value = volume;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
  out.connect(comp).connect(c.destination);
  // "kli"
  syllable(c, out, t0, 0.12, [[0, 2600 * k], [0.04, 3500 * k], [0.12, 3000 * k]], 0.5, 0.2);
  // "kiiee-aarr": up, hold, then a long fall that gets rougher
  const t1 = t0 + 0.18, d = 0.95 * L;
  syllable(c, out, t1, d, [[0, 3000 * k], [0.1 * L, 3900 * k], [0.4 * L, 3600 * k], [d, 1900 * k]], 0.85, 0.8);
  return 0.18 + d;
}
