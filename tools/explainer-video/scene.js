// Phoenix demo video, 8.7 s, cut to sfx/sfx.wav. White + red, Onest.
// Soft glossy 3D shapes that morph (jelly blob -> card), hearts, floating cards, a glossy folder, dreamy sky, halftone ripple.
// Every frame is a pure function of time t (index.html adds motion blur by averaging sub-frames).
// SFX hits: 0.34 1.10 1.30 1.48 1.58 | 2.47 2.69 3.00 3.40 | 4.23 4.53 4.78 4.99 | riser 5.0-6.2 | 6.22 6.65 6.78 7.21
'use strict';
(() => {
const { W, H, clamp, lerp, prog, E, rnd } = PX;
const FONT = 'Onest';
const C = { bg: '#fbf7f6', ink: '#1b1112', mute: '#6b5b5c', red: '#d9241c', red0: '#ff8f84', red1: '#f2493d', red3: '#a3160f', dark: '#2a2224' };
const X0 = (W - H) / 2;                          // the story lives in a centred 1080 square, the sky runs the full width

// ---------------------------------------------------------------- motion helpers (humanised: overshoot, settle, idle sway)
const spring = (t, t0, z = 0.55, w = 11) => { const x = t - t0; if (x <= 0) return 0; return 1 - Math.exp(-x * w * z) * Math.cos(x * w * Math.sqrt(1 - z * z) * 0.9); };
const out = k => 1 - Math.pow(1 - clamp(k), 3);
const inn = k => Math.pow(clamp(k), 2.2);
const kick = (t, h, d = 7) => (t < h ? 0 : Math.exp(-(t - h) * d));
const sway = (t, s, a = 1) => [Math.sin(t * 1.3 + s * 5.1) * 4 * a, Math.cos(t * 1.1 + s * 3.7) * 3.4 * a];
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };

// ---------------------------------------------------------------- shapes: 14-point outlines that morph into each other
const SHAPES = {
  blob: [[-.2, -.56], [.2, -.56], [.40, -.26], [.66, -.74], [.98, -.12], [1.0, .42], [.92, .95], [.30, 1.0], [-.30, 1.0], [-.92, .95], [-1.0, .42], [-.98, -.12], [-.66, -.74], [-.40, -.26]],
  card: [[-.2, -1], [.4, -1], [1, -1], [1, -.2], [1, .5], [1, 1], [.4, 1], [-.2, 1], [-.8, 1], [-1, 1], [-1, .4], [-1, -.2], [-1, -.8], [-1, -1]],
  heart: [[0, -.45], [.3, -.85], [.7, -.95], [1, -.6], [1, -.1], [.7, .35], [.3, .7], [0, 1.0], [-.3, .7], [-.7, .35], [-1, -.1], [-1, -.6], [-.7, -.95], [-.3, -.85]],
};
function morph(a, b, k) { return SHAPES[a].map((p, i) => [lerp(p[0], SHAPES[b][i][0], k), lerp(p[1], SHAPES[b][i][1], k)]); }
// rounded polygon through edge midpoints; pts already scaled to pixels
function rpoly(ctx, pts, r) {
  const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]); ctx.beginPath(); ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); ctx.arcTo(pts[i][0], pts[i][1], m[0], m[1], r); }
  ctx.closePath();
}
function outline(shape, hw, hh, r, t, jig) {      // scaled + jelly wobble
  return shape.map((p, i) => [p[0] * hw + Math.sin(t * 3.1 + i * 1.7) * jig, p[1] * hh + Math.cos(t * 2.7 + i * 2.3) * jig]);
}

// glossy "3D": dark extrusion, body gradient, light rim, inner shade, specular glints
function gloss(ctx, path, bx, by, bw, bh, o = {}) {
  const depth = o.depth == null ? 16 : o.depth;
  if (o.glow) { ctx.save(); ctx.filter = 'blur(46px)'; ctx.globalAlpha *= o.glow; ctx.translate(0, bh * 0.06); ctx.fillStyle = '#ff5a4d'; path(ctx); ctx.fill(); ctx.restore(); }
  if (depth) { ctx.save(); ctx.translate(depth * 0.5, depth); ctx.fillStyle = o.dark || C.red3; path(ctx); ctx.fill(); ctx.restore(); }
  ctx.save(); path(ctx);
  const g = ctx.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, o.c0 || '#f9594c'); g.addColorStop(0.55, o.c1 || '#f0463a'); g.addColorStop(1, o.c2 || '#e9776c');
  ctx.fillStyle = g; ctx.fill(); ctx.clip();
  let rg = ctx.createRadialGradient(bx + bw * 0.28, by + bh * 0.16, 2, bx + bw * 0.28, by + bh * 0.16, bw * 0.75); rg.addColorStop(0, 'rgba(255,255,255,.38)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = rg; ctx.fillRect(bx - 40, by - 40, bw + 80, bh + 80);
  rg = ctx.createRadialGradient(bx + bw * 0.85, by + bh * 0.95, 2, bx + bw * 0.85, by + bh * 0.95, bw * 0.7); rg.addColorStop(0, 'rgba(120,0,10,.28)'); rg.addColorStop(1, 'rgba(120,0,10,0)'); ctx.fillStyle = rg; ctx.fillRect(bx - 40, by - 40, bw + 80, bh + 80);
  ctx.lineWidth = Math.max(5, bw * 0.012); ctx.strokeStyle = 'rgba(255,255,255,.42)'; ctx.translate(-2, -3); path(ctx); ctx.stroke();
  ctx.restore();
  if (o.spec !== false) {                         // glints
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.translate(bx + bw * 0.17, by + bh * 0.3); ctx.rotate(0.55); ctx.beginPath(); ctx.ellipse(0, 0, bw * 0.012, bw * 0.03, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(-bw * 0.03, -bw * 0.045, bw * 0.011, 0, 7); ctx.fill(); ctx.restore();
  }
}
function heartPath(ctx, s) {
  ctx.beginPath(); ctx.moveTo(0, s * 0.88);
  ctx.bezierCurveTo(-s * 0.35, s * 0.62, -s * 1.12, s * 0.12, -s * 1.02, -s * 0.52);
  ctx.bezierCurveTo(-s * 0.95, -s * 1.0, -s * 0.28, -s * 1.12, 0, -s * 0.5);
  ctx.bezierCurveTo(s * 0.28, -s * 1.12, s * 0.95, -s * 1.0, s * 1.02, -s * 0.52);
  ctx.bezierCurveTo(s * 1.12, s * 0.12, s * 0.35, s * 0.62, 0, s * 0.88); ctx.closePath();
}
function heart(ctx, x, y, s, a, t, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const p = c => heartPath(c, s);
  gloss(ctx, p, -s, -s, s * 2, s * 1.7, Object.assign({ depth: s * 0.12, c0: o.c0 || '#ff7a6c', c1: o.c1 || '#f2493d', c2: o.c2 || '#ea6a5e' }, o));
  ctx.restore();
}
function eyes(ctx, cx, cy, sc, t, blinkAt) {      // two "pause" bars, they blink and drift a little
  let b = 0; blinkAt.forEach(bt => { const d = Math.abs(t - bt); if (d < 0.09) b = Math.max(b, 1 - d / 0.09); });
  const dx = Math.sin(t * 0.9) * 8 * sc;
  ctx.fillStyle = '#fff';
  [-1, 1].forEach(s => { const w = 26 * sc, h = 86 * sc * (1 - 0.88 * b); rr(ctx, cx + s * 44 * sc + dx - w / 2, cy - h / 2, w, h, w / 2); ctx.fill(); });
}
function blurText(ctx, str, x, y, size, weight, col, k, align = 'center', o = {}) {
  if (k <= 0.001) return; const e = out(k);
  ctx.save(); ctx.globalAlpha *= clamp(e * 1.4); ctx.filter = `blur(${((1 - e) * (o.blur || 16)).toFixed(1)}px)`;
  ctx.translate(x, y + (1 - e) * (o.rise || 26)); ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.letterSpacing = (o.ls || -size * 0.02) + 'px'; ctx.fillStyle = col; ctx.fillText(str, 0, 0); ctx.restore();
}
function tag(ctx, s, x, y, a, k, o = {}) {        // white sticker label
  if (k <= 0.001) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
  ctx.font = `600 ${o.size || 27}px ${FONT}`; ctx.letterSpacing = '-0.3px'; const w = ctx.measureText(s).width + 44, h = (o.size || 27) * 1.9;
  ctx.shadowColor = 'rgba(120,20,20,.28)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.fillText(s, 0, (o.size || 27) * 0.34); ctx.restore();
}

// ---------------------------------------------------------------- background layers
function fog(ctx, a) { const g = ctx.createLinearGradient(0, H * 0.66, 0, H); g.addColorStop(0, 'rgba(251,247,246,0)'); g.addColorStop(1, `rgba(251,247,246,${a})`); ctx.fillStyle = g; ctx.fillRect(0, H * 0.66, W, H * 0.34); }
function base(ctx, glow, t) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H * 1.0, 40, W / 2, H * 0.95, 760); g.addColorStop(0, `rgba(255,120,110,${0.55 * glow})`); g.addColorStop(0.6, `rgba(255,170,160,${0.18 * glow})`); g.addColorStop(1, 'rgba(255,200,195,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H * 0.4, 300, W / 2, H * 0.4, 1200); v.addColorStop(0, 'rgba(240,235,245,0)'); v.addColorStop(1, 'rgba(236,228,240,.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
let SKY = null;
function buildSky() {                           // blush sky, soft clouds, candy hills, drawn once
  const c = document.createElement('canvas'); c.width = W + 200; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffdad5'); g.addColorStop(0.5, '#ffeceb'); g.addColorStop(1, '#fff6f5'); x.fillStyle = g; x.fillRect(0, 0, c.width, H);
  const cloud = (cx, cy, s, seed) => {
    const puffs = [[-.9, .1, .45], [-.45, -.25, .6], [.1, -.4, .72], [.65, -.15, .55], [1.0, .12, .42], [0, .1, .6]];
    x.save(); x.filter = 'blur(2px)';
    puffs.forEach(([dx, dy, r]) => { const px = cx + dx * s, py = cy + dy * s * .6, rr_ = r * s * .6;
      const cg = x.createRadialGradient(px - rr_ * .25, py - rr_ * .35, rr_ * .1, px, py, rr_); cg.addColorStop(0, '#ffffff'); cg.addColorStop(.75, '#fff3f1'); cg.addColorStop(1, '#f8d4d0'); x.fillStyle = cg; x.beginPath(); x.arc(px, py, rr_, 0, 7); x.fill(); });
    x.restore();
  };
  x.save(); x.filter = 'blur(3px)';
  [[0.62, '#f7bdb5', '#ffd9d4', 0.0035, 0], [0.74, '#f4a79f', '#fdcfc9', 0.005, 2]].forEach(([y0, c0, c1, f, ph]) => {
    const hg = x.createLinearGradient(0, H * y0 - 60, 0, H); hg.addColorStop(0, c0); hg.addColorStop(1, c1); x.fillStyle = hg; x.beginPath(); x.moveTo(0, H);
    for (let px = 0; px <= c.width; px += 10) x.lineTo(px, H * y0 + Math.sin(px * f + ph) * 50 + Math.sin(px * f * 2.3 + ph * 2) * 18);
    x.lineTo(c.width, H); x.closePath(); x.fill();
  });
  x.restore();
  x.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 90; i++) { x.beginPath(); x.arc(rnd(i * 2) * c.width, H * 0.7 + rnd(i * 5) * H * 0.2, 1.6 + rnd(i) * 2, 0, 7); x.fill(); }
  SKY = c;
}
function sky(ctx, t, a) {
  if (!SKY) buildSky(); const drift = -((t - 2.4) * 18); ctx.save(); ctx.globalAlpha *= a;
  const z = 1.06 + (t - 2.4) * 0.012; ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2 + drift * 0.5, -H / 2); ctx.drawImage(SKY, -100, 0); ctx.restore();
}

// ---------------------------------------------------------------- scene 1: jelly blob, hearts, headline
function blobScene(ctx, t) {
  const rise = out(prog(t, 0.1, 0.62)), over = spring(t, 0.34, 0.45, 12), k34 = kick(t, 0.34, 6);
  const shrink = out(prog(t, 1.2, 1.62)), mk = E.inOutCubic(prog(t, 2.0, 2.47));
  let cx = lerp(540, 540, 0), cy = lerp(1210, 800, rise) + (over - 1) * -40;           // enters from below, overshoots
  cy = lerp(cy, 930, shrink); const hw0 = lerp(400, 330, shrink), hh0 = lerp(300, 250, shrink);
  const [sx, sy] = sway(t, 1, 1);
  // morph into the first card at the top
  const hw = lerp(hw0, 82, mk), hh = lerp(hh0, 82, mk); cx = lerp(cx + sx, 540, mk); cy = lerp(cy + sy, 168, mk);
  const squash = 1 - 0.1 * k34 + 0.05 * (kick(t, 1.10, 9) + kick(t, 1.30, 9) + kick(t, 1.48, 9) + kick(t, 1.58, 9)) * Math.sin(t * 28), stretch = 1 + 0.07 * k34;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(lerp(0, -0.14, mk)); ctx.scale(stretch, squash);
  const pts = outline(morph('blob', 'card', mk), hw, hh, 0, t, 4 * (1 - mk) + 0.8), rad = lerp(70, 30, mk), p = c => rpoly(c, pts, rad);
  const c1 = mk > 0 ? mix('#f9594c', '#ff6f61', mk) : '#f9594c';
  gloss(ctx, p, -hw, -hh, hw * 2, hh * 2, { glow: 0.9 * (1 - mk), depth: lerp(18, 8, mk), c0: c1, c1: '#f0463a', c2: '#ee8076' });
  if (mk < 0.7) { ctx.globalAlpha *= 1 - mk / 0.7; eyes(ctx, 0, hh * 0.1, 1 - mk, t, [1.0, 1.78, 2.25]); }
  ctx.restore();
  // headline
  const ht = t > 2.15 ? 1 - prog(t, 2.15, 2.45) : 1;
  ctx.save(); ctx.globalAlpha *= ht;
  blurText(ctx, '+3 000', 392, 252, 64, 800, C.ink, prog(t, 1.48, 1.95));
  blurText(ctx, 'ta soʻz', 640, 252, 64, 600, C.mute, prog(t, 1.56, 2.02), 'center');
  const pk = spring(t, 1.58, 0.55, 12); if (pk > 0.01) { ctx.save(); ctx.translate(540, 318); ctx.scale(pk, pk); ctx.globalAlpha *= ht; rr(ctx, -92, -22, 184, 44, 22); ctx.fillStyle = C.dark; ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `600 22px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('kamera bilan', 0, 8); ctx.restore(); }
  ctx.restore();
  fog(ctx, 0.9 * (1 - mk));
}
function mix(a, b, k) { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], k)).toString(16).padStart(2, '0')).join(''); }

// ---------------------------------------------------------------- scene 2: sky, floating cards, glossy folder, headline, ripple
const CARDS = [
  { l: 'RSL', c: ['#ff7a6c', '#e8392f', '#f07a70'], x: 540, y: 168, s: 82, a: -0.14, t0: 2.2, tag: null },
  { l: 'ASL', c: ['#ff9a8a', '#f25c4c', '#f58a7e'], x: 300, y: 470, s: 78, a: 0.2, t0: 2.69, tag: ['Kamera', -0.12, 36, 66] },
  { l: 'UZ', c: ['#ff6a77', '#d92a4a', '#e8708a'], x: 790, y: 410, s: 70, a: -0.25, t0: 3.0, tag: ['Soʻz', 0.1, -20, 62] },
  { l: 'RU', c: ['#ff8f6a', '#ee5a34', '#f4916f'], x: 430, y: 640, s: 74, a: 0.12, t0: 3.4, tag: ['Gap', -0.08, 52, 58] },
  { l: 'EN', c: ['#ff7f95', '#e23f63', '#ef8da1'], x: 690, y: 600, s: 66, a: 0.3, t0: 3.6, tag: ['Ovoz', 0.14, 0, 60] },
];
const DROPS = [4.53, 4.78, 4.99, 5.2, 5.42];        // when each card falls into the folder (index = CARDS index order below)
const ORDER = [1, 2, 3, 0, 4];
function folderPath(ctx, w, h) { ctx.beginPath(); const r = 44; ctx.moveTo(-w / 2 + r, -h / 2); ctx.lineTo(-w / 2 + w * 0.36, -h / 2); ctx.quadraticCurveTo(-w / 2 + w * 0.42, -h / 2, -w / 2 + w * 0.46, -h / 2 + 34); ctx.lineTo(w / 2 - r, -h / 2 + 34); ctx.arcTo(w / 2, -h / 2 + 34, w / 2, h / 2, r); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.lineTo(-w / 2, -h / 2 + r); ctx.arcTo(-w / 2, -h / 2, -w / 2 + r, -h / 2, r); ctx.closePath(); }
function cardDraw(ctx, cd, x, y, s, a, t, k, o = {}) {
  if (k <= 0.01) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
  const pts = outline(SHAPES.card, s, s, 0, t, 0.6), p = c => rpoly(c, pts, s * 0.42);
  gloss(ctx, p, -s, -s, s * 2, s * 2, { depth: 10, c0: cd.c[0], c1: cd.c[1], c2: cd.c[2] });
  ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.font = `800 ${s * 0.5}px ${FONT}`; ctx.textAlign = 'center'; ctx.letterSpacing = '-1px'; ctx.fillText(cd.l, 0, s * 0.18); ctx.restore();
}
function skyScene(ctx, t) {
  const lt = t - 2.47, showSky = out(prog(t, 2.47, 3.1));
  sky(ctx, t, showSky);
  const fk = out(prog(t, 4.23, 4.75)), folderY = lerp(1230, 905, fk) + (spring(t, 4.23, 0.5, 10) - 1) * -26;
  // cards
  ORDER.forEach((ci, n) => {
    const cd = CARDS[ci], appear = spring(t, cd.t0, 0.5, 11), [sx, sy] = sway(t, ci + 4, 1.6);
    let x = cd.x + sx, y = cd.y + sy + (ci === 0 ? 0 : -8 * Math.sin((t - cd.t0) * 2)), a = cd.a + Math.sin(t * 1.7 + ci) * 0.05, s = cd.s, vis = appear;
    if (ci === 0) { const open = out(prog(t, 2.47, 3.0)); x = lerp(540, 540 - 160, open) + sx; y = lerp(168, 250, open) + sy; vis = 1; }
    const dt = DROPS[n], fall = prog(t, dt - 0.28, dt + 0.1);
    if (fall > 0) { const f = inn(fall); x = lerp(x, 540 + (n - 2) * 40, f); y = lerp(y, folderY - 150, f); s *= lerp(1, 0.62, f); a += f * (n % 2 ? 0.6 : -0.6); vis = fall < 1 ? 1 : 0; }
    cardDraw(ctx, cd, x, y, s, a, t, vis);
    if (cd.tag && !(fall > 0)) tag(ctx, cd.tag[0], x + cd.tag[2] + 40, y + s * 0.55 + 20, cd.tag[1], spring(t, cd.t0 + 0.12, 0.55, 12));
  });
  // folder
  if (fk > 0) {
    ctx.save(); ctx.translate(540, folderY); const fw = 800, fh = 560, p = c => folderPath(c, fw, fh);
    gloss(ctx, p, -fw / 2, -fh / 2, fw, fh, { depth: 0, c0: '#f4503f', c1: '#f0463a', c2: '#f6a39a', glow: 0.8, spec: false });
    ctx.save(); p(ctx); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-fw / 2 + 24, -fh / 2 + 150); ctx.arcTo(-fw / 2 + 24, -fh / 2 + 70, -fw / 2 + 100, -fh / 2 + 70, 50); ctx.lineTo(fw / 2 - 90, -fh / 2 + 70); ctx.stroke(); ctx.restore();
    ctx.restore();
  }
  // headline in two lines, right aligned like the reference
  const hk = prog(t, 5.15, 5.75), hf = t > 6.0 ? 1 - prog(t, 6.0, 6.22) : 1;
  ctx.save(); ctx.globalAlpha *= hf;
  blurText(ctx, '10 ta til,', 960, 372, 92, 700, C.ink, hk, 'right', { blur: 22 });
  blurText(ctx, 'bitta ilova', 1010, 470, 92, 700, C.ink, prog(t, 5.28, 5.88), 'right', { blur: 22 });
  ctx.restore();
  const pk = spring(t, 5.55, 0.5, 11);
  if (pk > 0.01) { ctx.save(); ctx.translate(830, folderY + 150); ctx.rotate(-0.07); ctx.scale(pk, pk); ctx.shadowColor = 'rgba(120,20,20,.3)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; rr(ctx, -118, -30, 236, 60, 30); ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = C.ink; ctx.font = `700 28px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('Phoenix', -96, 10); ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(86, 0, 21, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(75, -2.5, 22, 5); ctx.fillRect(83.5, -11, 5, 22); ctx.restore(); }
  fog(ctx, 0.7);
}
function ripple(ctx, t) {                       // halftone ring that opens from the centre during the riser, ends in a white-out
  if (t < 5.55) return; const k = prog(t, 5.55, 6.2), R = out(k) * 1100, cx = 540, cy = 640;
  ctx.save(); for (let ring = 0; ring < 2; ring++) { const r = R - ring * 150; if (r <= 0) continue; ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - k) + 0.15})`; ctx.lineWidth = 3 + ring; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let y = -300; y < H + 300; y += 26) for (let x = -300; x < W + 300; x += 26) { const px = x + (Math.round(y / 26) % 2) * 13, d = Math.hypot(px - cx, y - cy), band = Math.abs(d - R * 0.9); if (band < 150) { const s = (1 - band / 150) * 7 * (1 - k * 0.3); ctx.beginPath(); ctx.arc(px, y, s, 0, 7); ctx.fill(); } }
  ctx.restore();
  const w = prog(t, 6.0, 6.22); if (w > 0) { ctx.fillStyle = `rgba(251,247,246,${E.inCubic(w)})`; ctx.fillRect(-W, -H, 3 * W, 3 * H); }
}

// ---------------------------------------------------------------- scene 3: quiet white end
function endScene(ctx, t) {
  ctx.save(); ctx.globalAlpha *= 1 - E.inCubic(prog(t, 8.2, 8.6));
  const lt = t - 6.22;
  const sk = spring(t, 6.55, 0.55, 12);            // small glossy square pops in
  const pts = outline(SHAPES.card, 24, 24, 0, t, 0.3);
  if (sk > 0.01) { ctx.save(); ctx.translate(318, 560); ctx.rotate(-0.1); ctx.scale(sk, sk); gloss(ctx, c => rpoly(c, pts, 10), -24, -24, 48, 48, { depth: 4, spec: false }); ctx.restore(); }
  blurText(ctx, 'Sinab koʻr', 372, 575, 46, 700, C.ink, prog(t, 6.65, 7.0), 'left', { blur: 10, rise: 14 });
  const q = prog(t, 6.78, 7.12); if (q > 0) { ctx.save(); ctx.font = `700 46px ${FONT}`; ctx.letterSpacing = '-0.9px'; const w0 = ctx.measureText('Sinab koʻr ').width; ctx.restore(); blurText(ctx, '“bepul”', 372 + w0, 575, 46, 500, C.mute, q, 'left', { blur: 10, rise: 14 }); }
  ctx.restore();
}

// ---------------------------------------------------------------- scene 4 (extension): feature cards, call to action
const FEAT = [
  { l: 'Kamera', sub: 'ishorani matnga', c: ['#ff7a6c', '#e8392f', '#f07a70'], x: 290, y: 420, a: -0.05, t0: 9.1 },
  { l: 'Ovoz', sub: 'nutq subtitrga', c: ['#ff9a8a', '#f25c4c', '#f58a7e'], x: 790, y: 440, a: 0.04, t0: 9.8 },
  { l: 'Lugʻat', sub: '10 ta til', c: ['#ff6a77', '#d92a4a', '#e8708a'], x: 290, y: 740, a: 0.05, t0: 10.5 },
  { l: 'Video chat', sub: 'ikki kishi, bitta suhbat', c: ['#ff8f6a', '#ee5a34', '#f4916f'], x: 790, y: 760, a: -0.04, t0: 11.2 },
];
function extraScene(ctx, t) {
  const lt = t - 8.7, leave = out(prog(t, 12.2, 12.7));
  blurText(ctx, 'Hammasi bir joyda', 540, 170 - leave * 40, 80, 700, C.ink, prog(t, 8.85, 9.3) * (1 - leave), 'center', { blur: 20 });
  FEAT.forEach((f, i) => {
    const k = spring(t, f.t0, 0.5, 11); if (k <= 0.01) return; const [sx, sy] = sway(t, i + 20, 1.6);
    const w = 360, h = 250, pts = outline(SHAPES.card, w / 2, h / 2, 0, t, 0.6);
    ctx.save(); ctx.translate(f.x + sx, f.y + sy + leave * 700 * (i % 2 ? 1 : 0.8)); ctx.rotate(f.a + Math.sin(t * 1.5 + i) * 0.03 + leave * (i % 2 ? 0.4 : -0.4)); ctx.scale(k * (1 - leave * 0.4), k * (1 - leave * 0.4)); ctx.globalAlpha *= 1 - leave;
    gloss(ctx, c => rpoly(c, pts, 64), -w / 2, -h / 2, w, h, { depth: 12, c0: f.c[0], c1: f.c[1], c2: f.c[2] });
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `800 58px ${FONT}`; ctx.letterSpacing = '-1.5px'; ctx.fillText(f.l, 0, -2);
    ctx.font = `500 26px ${FONT}`; ctx.letterSpacing = '0px'; ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillText(f.sub, 0, 46); ctx.restore();
  });
  // call to action
  blurText(ctx, 'Bepul boshla', 540, 470, 104, 800, C.ink, prog(t, 12.5, 13.0), 'center', { blur: 24 });
  const pk = spring(t, 13.1, 0.55, 11);
  if (pk > 0.01) { ctx.save(); ctx.translate(540, 600); ctx.scale(pk, pk); const w = 330, h = 96; ctx.shadowColor = 'rgba(160,20,20,.35)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 14; gloss(ctx, c => rr(c, -w / 2, -h / 2, w, h, h / 2), -w / 2, -h / 2, w, h, { depth: 8, spec: false }); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `700 40px ${FONT}`; ctx.letterSpacing = '-0.5px'; ctx.fillText('Sinab koʻr', 0, 14); ctx.restore(); }
  blurText(ctx, 'project-pheonix-ruby.vercel.app', 540, 760, 34, 500, C.mute, prog(t, 13.6, 14.1), 'center', { blur: 8, rise: 10 });
}

function draw(ctx, t) {
  const f = t < 2.47 ? 0 : 1;
  base(ctx, t < 2.47 ? 1 : Math.max(0, 1 - (t - 2.47) * 2), t);
  ctx.save(); ctx.translate(X0, 0);
  const shake = 6 * Math.max(...[0.34, 1.10, 2.47, 4.23, 4.53, 4.78, 4.99, 6.22].map(h => kick(t, h, 12))), ff = Math.floor(t * 60);
  ctx.translate((rnd(ff) - 0.5) * shake, (rnd(ff + 5) - 0.5) * shake);
  if (t < 2.47) blobScene(ctx, t); else if (t < 6.22) skyScene(ctx, t); else if (t < 8.7) endScene(ctx, t); else extraScene(ctx, t);
  ctx.restore();
  if (t >= 2.47 && t < 6.22) { ctx.save(); ctx.translate(X0, 0); ripple(ctx, t); ctx.restore(); }
}
window.CUES = [0.34, 1.10, 1.30, 1.48, 1.58, 2.47, 2.69, 3.00, 3.40, 4.23, 4.53, 4.78, 4.99, 6.22, 6.65, 6.78, 9.1, 9.8, 10.5, 11.2, 12.2, 12.5, 13.1, 13.6].map(t => ({ t, type: 'sfx' }));
window.SCENE = { duration: 15.0, draw };
})();
