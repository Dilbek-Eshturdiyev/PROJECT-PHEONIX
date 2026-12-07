// Phoenix site explainer, 8.7 s, cut to the SFX track in sfx/sfx.wav
// (hits 0.34 1.10 1.30 1.48 1.58 2.47 2.69 3.00 3.40 4.23 4.53 4.78 4.99, riser 5.0-6.2, hits 6.22 6.65 6.78 7.21).
// Look: Unbounded (wide, heavy) + Playfair italic + Manrope, three colours used evenly: cobalt / flame / lemon.
// Motion: per-letter kinetic type, RGB-split on every hit, bar / iris / slice transitions, 6-sample motion blur (index.html).
// No logo. Every frame is a pure function of time t.
'use strict';
(() => {
const { W, H, clamp, lerp, prog, E, rnd, txt, measure, rrect } = PX;
const SANS = 'Manrope', SERIF = '"Playfair Display"', WIDE = 'Unbounded';
const IT = 'italic 600';
const C = { cobalt: '#1a3df5', cream: '#f6efe3', ink: '#0a1030', flame: '#ff4a1c', lemon: '#e9ff4d', pink: '#ff8fb8' };
const SC = 0.8;                                   // content scale: leaves breathing room around everything

// ---------------------------------------------------------------- helpers
const ease = { outExpo: k => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)), outBack: E.outBack, inOut: E.inOutCubic };
const sp = (t, t0, d = 0.34) => E.outBack(prog(t, t0, t0 + d));
const kick = (t, h) => (t < h ? 0 : Math.exp(-(t - h) * 9));
const HITS = [0.34, 1.10, 1.30, 1.48, 1.58, 2.47, 2.69, 3.00, 3.40, 4.23, 4.53, 4.78, 4.99, 6.22, 6.65, 6.78, 7.21];
const kk = t => HITS.reduce((m, h) => Math.max(m, kick(t, h)), 0);
const bg = (ctx, col) => { ctx.fillStyle = col; ctx.fillRect(-W, -H, 3 * W, 3 * H); };
const rot = (ctx, x, y, a, fn) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a * Math.PI / 180); fn(); ctx.restore(); };
function box(ctx, x, y, w, h, r, fill, o = {}) {      // sticker: ink border + hard shadow
  const sh = o.shadow == null ? 9 : o.shadow;
  if (sh) { rrect(ctx, x + sh, y + sh, w, h, r); ctx.fillStyle = o.shadowCol || C.ink; ctx.fill(); }
  rrect(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = o.border || 4; ctx.strokeStyle = C.ink; ctx.stroke();
}
function setFont(ctx, size, o) { ctx.font = `${o.weight || 800} ${size}px ${o.fam || WIDE}`; ctx.letterSpacing = (o.ls == null ? -size * (o.fam === SERIF ? 0.02 : 0.06) : o.ls) + 'px'; }
// kinetic word: every letter slams in on its own beat, with an RGB-split that dies away
function kin(ctx, s, cx, cy, size, col, t, t0, o = {}) {
  if (t < t0) return;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate((o.rot || 0) * Math.PI / 180);
  ctx.textAlign = 'left'; setFont(ctx, size, o);
  const total = ctx.measureText(s).width, st = o.stagger == null ? 0.035 : o.stagger, split = 12 * kick(t, t0 + (s.length - 1) * st * 0.4);
  const draw = (dx, dy, fill, a) => {
    let x = -total / 2;
    for (let i = 0; i < s.length; i++) {
      const k = E.outBack(prog(t, t0 + i * st, t0 + i * st + 0.3)), w = ctx.measureText(s[i]).width; if (k > 0.001) {
        const e = 1 - Math.min(1, k);
        ctx.save(); ctx.globalAlpha *= a * clamp(k * 4); ctx.translate(x + w / 2 + dx, dy + e * size * 0.55); ctx.rotate(e * (rnd(i * 3 + s.length) - 0.5) * 1.1); const z = lerp(1, 2.0, e); ctx.scale(z, z);
        ctx.fillStyle = fill; ctx.fillText(s[i], -w / 2, 0); ctx.restore();
      }
      x += w + (parseFloat(ctx.letterSpacing) || 0) * 0;
    }
  };
  if (o.shadow) draw(o.shadow, o.shadow, o.shadowCol || C.ink, 1);
  if (split > 0.5) { draw(-split, 0, C.lemon === col ? C.flame : C.lemon, 0.9); draw(split, 0, C.cobalt === col ? C.pink : C.cobalt, 0.9); }
  draw(0, 0, col, 1); ctx.restore();
}
function star(ctx, x, y, r, col, a = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.2 : r, an = i * Math.PI / 4; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function marquee(ctx, s, y, size, col, t, speed) {
  ctx.save(); ctx.font = `800 ${size}px ${WIDE}`; ctx.letterSpacing = '-2px'; ctx.fillStyle = col; ctx.textBaseline = 'middle';
  const w = ctx.measureText(s + '   ').width, off = -((t * speed) % w);
  for (let x = off - w * 2; x < W * 2 + w; x += w) ctx.fillText(s + '   ', x, y);
  ctx.restore();
}
function dots(ctx, col, t) {
  ctx.save(); ctx.fillStyle = col;
  for (let y = -200; y < H + 200; y += 44) for (let x = -300 + (Math.round(y / 44) % 2) * 22; x < W + 300; x += 44) { const r = 2 + 8 * (0.5 + 0.5 * Math.sin(x * 0.004 + y * 0.003 + t * 2)); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  ctx.restore();
}
function clip(ctx, x, y, w, h, t, o = {}) {            // the real signer (Slovo demo clip, CC BY-SA 4.0)
  const im = window.SLOVO[Math.floor(t * 30) % 150]; if (!im) return;
  ctx.save(); if (o.round) { rrect(ctx, x, y, w, h, o.round); ctx.clip(); } else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
  const k = Math.max(w / im.width, h / im.height) * (o.zoom || 1);
  if (o.duo) ctx.filter = 'grayscale(1) contrast(1.35) brightness(1.05)';
  ctx.drawImage(im, x + (w - im.width * k) / 2, y + (h - im.height * k) / 2, im.width * k, im.height * k); ctx.filter = 'none';
  if (o.duo) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = o.duo; ctx.fillRect(x, y, w, h); }
  ctx.restore();
}
function chip(ctx, s, x, y, size, fill, col, a, t, t0, sub) {
  const k = sp(t, t0, 0.32); if (k <= 0.001) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a * Math.PI / 180); ctx.scale(k, k);
  ctx.font = `800 ${size}px ${SANS}`; ctx.letterSpacing = '0px'; const sw = ctx.measureText(s).width, subw = sub ? ctx.measureText(sub).width * 0.55 + 22 : 0, w = sw + subw + size * 1.4, h = size * 1.9;
  box(ctx, -w / 2, -h / 2, w, h, h / 2, fill);
  ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(s, -w / 2 + size * 0.7, size * 0.34);
  if (sub) { ctx.font = `700 ${size * 0.55}px ${SANS}`; ctx.textAlign = 'right'; ctx.globalAlpha *= 0.75; ctx.fillText(sub, w / 2 - size * 0.7, size * 0.3); }
  ctx.restore();
}

// ---------------------------------------------------------------- shots (t = global time; drawn at SC scale)
function shotA(ctx, t) {                       // cobalt: QO'L
  bg(ctx, C.cobalt); dots(ctx, 'rgba(246,239,227,.10)', t);
  if (t < 0.34) { const k = E.inCubic(prog(t, 0, 0.34)); ctx.fillStyle = C.cream; ctx.beginPath(); ctx.arc(W / 2, H / 2, 5 + k * 60, 0, 7); ctx.fill(); }
  kin(ctx, "QO'L", W / 2, 560, 400, C.cream, t, 0.34, { rot: -4, shadow: 14, shadowCol: C.flame });
  [[0.52, 330, 300, 80], [0.64, 1600, 330, 62], [0.8, 1530, 800, 90]].forEach(([t0, x, y, r], i) => { const k = sp(t, t0, 0.3); if (k > 0) star(ctx, x, y, r * k, C.lemon, t * 2 + i); });
  marquee(ctx, 'IMO-ISHORA  ✦  MATN  ✦  OVOZ  ✦', 960, 54, C.lemon, t, 700);
}
function shotB(ctx, t) {                       // flame: GAPIRADI
  bg(ctx, C.flame); dots(ctx, 'rgba(10,16,48,.10)', t);
  kin(ctx, 'GAPIRADI.', W / 2, 420, 250, C.ink, t, 1.10, { rot: 3, shadow: 10, shadowCol: C.cream, stagger: 0.028 });
  const k = sp(t, 1.2, 0.4);
  if (k > 0) { ctx.save(); ctx.translate(1560, 760); ctx.scale(k, k); ctx.rotate(0.12); ctx.beginPath(); ctx.arc(0, 0, 160, 0, 7); ctx.fillStyle = C.ink; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 146, 0, 7); ctx.clip(); clip(ctx, -146, -146, 292, 292, t); ctx.restore(); }
  chip(ctx, 'ПРИВЕТ', 420, 700, 60, C.cream, C.ink, -7, t, 1.30, '91%');
  chip(ctx, 'Я', 820, 840, 60, C.lemon, C.ink, 5, t, 1.48, '88%');
  chip(ctx, 'ВРАЧ', 1160, 690, 60, C.cobalt, C.cream, -4, t, 1.58, '86%');
}
function shotC(ctx, t) {                       // duotone full-bleed signer
  const lt = t - 2.47; bg(ctx, C.ink);
  clip(ctx, -W * 0.2, -H * 0.2, W * 1.4, H * 1.4, t, { duo: C.cobalt, zoom: 1.2 - 0.1 * prog(lt, 0, 1.7) });
  ctx.fillStyle = 'rgba(10,16,48,.22)'; ctx.fillRect(-W, -H, 3 * W, 3 * H);
  const kb = sp(t, 2.69, 0.35);
  if (kb > 0) { ctx.save(); ctx.translate(W / 2, H / 2 - 40); ctx.scale(lerp(1.3, 1, clamp(kb)), lerp(1.3, 1, clamp(kb))); ctx.strokeStyle = C.lemon; ctx.lineWidth = 7; ctx.lineCap = 'round';
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.moveTo(sx * 640, sy * 330 - sy * 100); ctx.lineTo(sx * 640, sy * 330); ctx.lineTo(sx * 640 - sx * 100, sy * 330); ctx.stroke(); }); ctx.restore(); }
  kin(ctx, 'KAMERA', 600, 760, 200, C.cream, t, 2.47, { rot: -3, shadow: 9, shadowCol: C.cobalt });
  kin(ctx, "ko'radi", 1180, 950, 210, C.lemon, t, 2.69, { rot: -3, shadow: 9, shadowCol: C.ink, fam: SERIF, weight: IT, stagger: 0.05 });
  if (Math.floor(t * 4) % 2 === 0) { ctx.fillStyle = C.flame; ctx.beginPath(); ctx.arc(250, 180, 15, 0, 7); ctx.fill(); }
  ctx.fillStyle = C.cream; ctx.font = `800 36px ${WIDE}`; ctx.letterSpacing = '2px'; ctx.textAlign = 'left'; ctx.fillText('REC', 285, 193);
  chip(ctx, 'ПРИВЕТ', 1450, 250, 54, C.lemon, C.ink, 4, t, 3.0);
  const k = sp(t, 3.4, 0.32);
  if (k > 0) { ctx.save(); ctx.translate(1340, 500); ctx.rotate(-0.05); ctx.scale(k, k); box(ctx, -330, -66, 660, 132, 36, C.cream, { shadow: 10 }); ctx.fillStyle = C.ink; ctx.font = `800 62px ${SANS}`; ctx.letterSpacing = '-1px'; ctx.textAlign = 'center'; ctx.fillText('Salom! Qalaysiz?', 0, 22); ctx.restore(); }
}
function shotD(ctx, t) {                       // lemon: two people
  bg(ctx, C.lemon); marquee(ctx, 'IKKI KISHI  ✦  BITTA SUHBAT  ✦', 130, 80, C.ink, t, 900);
  const k1 = sp(t, 4.23, 0.3), k2 = sp(t, 4.53, 0.3);
  if (k1 > 0) rot(ctx, 560, 560, -3, () => { const z = lerp(1.5, 1, clamp(k1)); ctx.scale(z, z); box(ctx, -300, -270, 600, 540, 36, C.ink, { shadow: 12, shadowCol: C.cobalt }); ctx.save(); rrect(ctx, -300, -270, 600, 540, 36); ctx.clip(); clip(ctx, -300, -270, 600, 540, t); ctx.restore(); });
  if (k2 > 0) rot(ctx, 1360, 560, 3, () => { const z = lerp(1.5, 1, clamp(k2)); ctx.scale(z, z); box(ctx, -300, -270, 600, 540, 36, C.cobalt, { shadow: 12, shadowCol: C.ink }); ctx.fillStyle = C.cream; ctx.beginPath(); ctx.arc(0, -30, 108, 0, 7); ctx.fill(); ctx.fillStyle = C.ink; ctx.font = `italic 600 130px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillText('H', 0, 14); });
  chip(ctx, 'Salom!', 560, 800, 62, C.cobalt, C.cream, -5, t, 4.78);
  chip(ctx, 'Привет!', 1340, 820, 62, C.cream, C.ink, 4, t, 4.99);
}
const LANGS = ['RSL', 'ASL', 'IPSL', 'CSL', 'BISINDO', 'Libras', 'EthSL', 'LSE', 'ESL', 'PSL'];
function shotE(ctx, t) {                       // flame: ten languages flood in (riser)
  const lt = t - 4.99, k = lt / 1.23; bg(ctx, C.flame); marquee(ctx, LANGS.join('  ✦  ') + '  ✦', 540, 330, 'rgba(10,16,48,.10)', t, 400 + 2200 * k);
  const cols = [C.cream, C.lemon, C.cobalt, C.pink, C.ink];
  LANGS.forEach((s, i) => {
    const t0 = 4.99 + 1.0 * Math.pow(i / 10, 1.4) + 0.04, kk2 = sp(t, t0, 0.28); if (kk2 <= 0) return;
    const col = i % 5, row = Math.floor(i / 5), x = 285 + col * 340, y = 390 + row * 290, a = (rnd(i + 3) - 0.5) * 9, bgc = cols[i % 5], fg = (bgc === C.cobalt || bgc === C.ink) ? C.cream : C.ink;
    ctx.save(); ctx.translate(x + 85, y); ctx.rotate(a * Math.PI / 180); ctx.scale(kk2, kk2);
    box(ctx, -150, -95, 300, 190, 32, bgc, { shadowCol: bgc === C.ink ? C.cobalt : C.ink }); ctx.fillStyle = fg; ctx.font = `800 ${s.length > 5 ? 44 : 58}px ${WIDE}`; ctx.letterSpacing = '-2px'; ctx.textAlign = 'center'; ctx.fillText(s, 0, 20);
    ctx.restore();
  });
}
function shotF(ctx, t) {                       // cobalt: 10
  bg(ctx, C.cobalt); dots(ctx, 'rgba(233,255,77,.10)', t);
  kin(ctx, '10', W / 2, 760, 760, C.lemon, t, 6.22, { rot: -5, shadow: 18, shadowCol: C.flame, stagger: 0.07 });
  const k = sp(t, 6.65, 0.3); if (k > 0) rot(ctx, 1360, 260, 6, () => { ctx.scale(k, k); box(ctx, -330, -52, 660, 104, 52, C.cream, { shadow: 9, shadowCol: C.flame }); ctx.fillStyle = C.ink; ctx.font = `800 40px ${WIDE}`; ctx.letterSpacing = '-1px'; ctx.textAlign = 'center'; ctx.fillText('ta imo-ishora tili', 0, 14); });
  chip(ctx, 'RSL  ✓', 360, 260, 50, C.lemon, C.ink, -6, t, 6.78); chip(ctx, 'ASL  ✓', 400, 400, 50, C.flame, C.ink, 4, t, 6.9);
}
function shotG(ctx, t) {                       // lemon: call to action
  bg(ctx, C.lemon); dots(ctx, 'rgba(10,16,48,.08)', t);
  kin(ctx, 'SINAB', W / 2, 440, 300, C.ink, t, 7.21, { rot: -3, shadow: 12, shadowCol: C.cobalt });
  kin(ctx, "ko'r", W / 2 + 30, 700, 290, C.flame, t, 7.38, { rot: 2, shadow: 10, shadowCol: C.ink, fam: SERIF, weight: IT, stagger: 0.06 });
  const k = sp(t, 7.8, 0.34); if (k > 0) rot(ctx, W / 2, 880, -2, () => { ctx.scale(k, k); box(ctx, -470, -52, 940, 104, 52, C.cobalt, { shadow: 9 }); ctx.fillStyle = C.cream; ctx.font = `800 44px ${SANS}`; ctx.letterSpacing = '0px'; ctx.textAlign = 'center'; ctx.fillText('project-pheonix-ruby.vercel.app', 0, 16); });
  chip(ctx, '15 ta urinish bepul', 1480, 190, 36, C.flame, C.ink, 6, t, 8.0);
  star(ctx, 330, 190, 70 * sp(t, 7.5, 0.3), C.cobalt, t * 2); star(ctx, 1600, 700, 54 * sp(t, 7.6, 0.3), C.flame, -t * 2);
}

const SHOTS = [[0, 1.10, shotA], [1.10, 2.47, shotB], [2.47, 4.23, shotC], [4.23, 4.99, shotD], [4.99, 6.22, shotE], [6.22, 7.21, shotF], [7.21, 9, shotG]];
const DURATION = 8.7;

// ---------------------------------------------------------------- transitions (cover, switch on the hit, uncover)
const TRANS = [[1.10, 'bars', [C.cobalt, C.lemon, C.cream]], [2.47, 'iris', [C.lemon]], [4.23, 'slice', [C.flame]], [4.99, 'bars', [C.flame, C.cobalt, C.ink]], [7.21, 'iris', [C.cobalt]]];
function trans(ctx, t, c, kind, cols) {
  const a = prog(t, c - 0.16, c), b = prog(t, c, c + 0.22); if (a <= 0 || b >= 1) return;
  ctx.save();
  if (kind === 'bars') {
    const n = 6, bw = W / n + 1;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = cols[i % cols.length]; const ia = E.outCubic(clamp(a * 1.5 - i * 0.1)), ib = E.inCubic(clamp(b * 1.5 - (n - i) * 0.08));
      ctx.fillRect(i * bw, H * ib, bw, H * ia - H * ib);
    }
  } else if (kind === 'iris') {
    const R = Math.hypot(W, H) / 2 + 20; ctx.fillStyle = cols[0]; ctx.beginPath();
    if (b <= 0) ctx.arc(W / 2, H / 2, R * E.inOutCubic(a), 0, 7);
    else { ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, R * E.inOutCubic(b), 0, 7, true); }
    ctx.fill('evenodd');
  } else {
    const sl = 360; ctx.fillStyle = cols[0]; ctx.beginPath();
    const xr = lerp(-sl, W + sl, E.inOutCubic(a)), xl = b > 0 ? lerp(-sl, W + sl, E.inOutCubic(b)) : -sl * 2;
    ctx.moveTo(xl, 0); ctx.lineTo(xr + sl, 0); ctx.lineTo(xr, H); ctx.lineTo(xl - sl, H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function draw(ctx, t) {
  const s = SHOTS.find(x => t >= x[0] && t < x[1]) || SHOTS[SHOTS.length - 1];
  const k = kk(t), riser = t > 4.99 && t < 6.22 ? prog(t, 4.99, 6.22) : 0, f = Math.floor(t * 60);
  ctx.save();
  const sh = riser ? 3 + 20 * riser : 20 * k;
  ctx.translate(W / 2 + (rnd(f) - 0.5) * sh, H / 2 + (rnd(f + 7) - 0.5) * sh);
  const z = SC * (1 + 0.04 * k + 0.1 * riser); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  s[2](ctx, t);
  ctx.restore();
  TRANS.forEach(([c, kind, cols]) => trans(ctx, t, c, kind, cols));
  const w = prog(t, 6.02, 6.22), wo = 1 - prog(t, 6.22, 6.4);          // white-out riser, released on the hit
  if (w > 0 && wo > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(E.inCubic(w), 1) * 0.95 * (t < 6.22 ? 1 : wo)})`; ctx.fillRect(0, 0, W, H); }
}

window.CUES = HITS.map(t => ({ t, type: 'sfx' }));
window.SCENE = { duration: DURATION, draw };
})();
