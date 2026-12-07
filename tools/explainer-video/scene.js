// Phoenix site explainer, 8.7 s, fast cuts timed to the SFX track in sfx/sfx.wav (hits at 0.34 1.10 1.30 1.48 1.58 2.47 2.69 3.00 3.40 4.23 4.53 4.78 4.99, riser 5.0-6.2, hits 6.22 6.65 6.78 7.21).
// Look: heavy Manrope + Playfair italic, cobalt / cream / flame / lemon, stickers, shake, flash cuts. No logo. Every frame is a pure function of time t.
'use strict';
(() => {
const { W, H, clamp, lerp, prog, E, rnd, txt, measure, rise, rrect, typed } = PX;
const SANS = 'Manrope', SERIF = '"Playfair Display"';
const IT = 'italic 600';   // weight slot that carries the italic style
const C = { cobalt: '#1a3df5', cream: '#f6efe3', ink: '#0a1030', flame: '#ff4a1c', muted: '#4a5072', pale: '#c9d2ff', raised: '#fffaf1', line: '#e2d7c1', navy: '#0a1030', lemon: '#e9ff4d', pink: '#ff8fb8' };


// ---------------------------------------------------------------- helpers
const sp = (t, t0, d = 0.34) => E.outBack(prog(t, t0, t0 + d));
const kick = (t, h) => (t < h ? 0 : Math.exp(-(t - h) * 9));
const HITS = [0.34, 1.10, 1.30, 1.48, 1.58, 2.47, 2.69, 3.00, 3.40, 4.23, 4.53, 4.78, 4.99, 6.22, 6.65, 6.78, 7.21];
const CUTS = [0.34, 1.10, 2.47, 4.23, 4.99, 6.22, 7.21];
const bg = (ctx, col) => { ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); };
const rot = (ctx, x, y, a, fn) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a * Math.PI / 180); fn(); ctx.restore(); };
function box(ctx, x, y, w, h, r, fill, o = {}) {       // sticker: ink border + hard shadow
  const sh = o.shadow == null ? 10 : o.shadow;
  if (sh) { rrect(ctx, x + sh, y + sh, w, h, r); ctx.fillStyle = o.shadowCol || C.ink; ctx.fill(); }
  rrect(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  if (o.border !== 0) { ctx.lineWidth = o.border || 5; ctx.strokeStyle = C.ink; ctx.stroke(); }
}
function big(ctx, s, x, y, size, col, o = {}) {        // heavy word with optional hard shadow, centred on x
  ctx.save(); ctx.font = `${o.weight || 800} ${size}px ${o.fam || SANS}`; ctx.textAlign = o.align || 'center'; ctx.letterSpacing = (o.ls == null ? -size * 0.03 : o.ls) + 'px';
  if (o.shadow) { ctx.fillStyle = o.shadowCol || C.ink; ctx.fillText(s, x + o.shadow, y + o.shadow); }
  if (o.stroke) { ctx.lineWidth = o.stroke; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.restore();
}
function slam(ctx, s, x, y, size, col, t, t0, o = {}) {  // word slams in from big to normal on its hit
  const k = sp(t, t0, 0.28); if (k <= 0.001) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(lerp(2.2, 1, clamp(k, 0, 1.15)) , lerp(2.2, 1, clamp(k, 0, 1.15))); ctx.rotate((o.rot || 0) * Math.PI / 180);
  ctx.globalAlpha *= clamp(k * 3); big(ctx, s, 0, 0, size, col, o); ctx.restore();
}
function star(ctx, x, y, r, col, a = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = col; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.22 : r, an = i * Math.PI / 4; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}
function marquee(ctx, s, y, size, col, t, speed, o = {}) {
  ctx.save(); ctx.font = `800 ${size}px ${SANS}`; ctx.letterSpacing = '2px'; ctx.fillStyle = col; ctx.textBaseline = 'middle';
  const w = ctx.measureText(s + '   ').width, off = -((t * speed) % w);
  for (let x = off; x < W + w; x += w) ctx.fillText(s + '   ', x, y);
  ctx.restore();
}
function dots(ctx, col, a, t) {
  ctx.save(); ctx.fillStyle = col; ctx.globalAlpha *= a;
  for (let y = 0; y < H; y += 44) for (let x = (y / 44 % 2) * 22; x < W; x += 44) { const r = 2 + 9 * (0.5 + 0.5 * Math.sin(x * 0.004 + y * 0.003 + t * 2)); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  ctx.restore();
}
function clip(ctx, x, y, w, h, t, o = {}) {             // the real signer (Slovo demo, CC BY-SA 4.0), cover-fit
  const im = window.SLOVO[Math.floor(t * 30) % 150]; if (!im) return;
  ctx.save(); if (o.round) { rrect(ctx, x, y, w, h, o.round); ctx.clip(); } else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
  const k = Math.max(w / im.width, h / im.height) * (o.zoom || 1);
  if (o.duo) ctx.filter = 'grayscale(1) contrast(1.35) brightness(1.05)';
  ctx.drawImage(im, x + (w - im.width * k) / 2, y + (h - im.height * k) / 2, im.width * k, im.height * k); ctx.filter = 'none';
  if (o.duo) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = o.duo; ctx.fillRect(x, y, w, h); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(26,61,245,.35)'; ctx.fillRect(x, y, w, h); }
  ctx.restore();
}
function chip(ctx, s, x, y, size, fill, col, a, t, t0, sub) {   // sticker pill that springs in
  const k = sp(t, t0, 0.3); if (k <= 0.001) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a * Math.PI / 180); ctx.scale(k, k);
  ctx.font = `800 ${size}px ${SANS}`; const w = ctx.measureText(s).width + (sub ? ctx.measureText(sub).width * 0.5 + 24 : 0) + size * 1.4, h = size * 1.9;
  box(ctx, -w / 2, -h / 2, w, h, h / 2, fill);
  big(ctx, s, sub ? -w / 2 + size * 0.7 + ctx.measureText(s).width / 2 : 0, size * 0.34, size, col, { ls: 0 });
  if (sub) big(ctx, sub, w / 2 - size * 0.7, size * 0.3, size * 0.55, col, { align: 'right', ls: 0, weight: 700 });
  ctx.restore();
}

// ---------------------------------------------------------------- shots (t = global time)
function shotA(ctx, t) {                       // 0 - 1.10 cobalt: "QO'L"
  bg(ctx, C.cobalt); dots(ctx, 'rgba(246,239,227,.10)', 1, t);
  if (t < 0.34) { const k = E.inCubic(prog(t, 0, 0.34)); ctx.fillStyle = C.cream; ctx.beginPath(); ctx.arc(W / 2, H / 2, 6 + k * 70, 0, 7); ctx.fill(); }
  slam(ctx, "QO'L", W / 2, 640, 500, C.cream, t, 0.34, { rot: -5, shadow: 18, shadowCol: C.flame });
  [[0.5, 300, 250, 90], [0.62, 1620, 330, 70], [0.78, 1500, 850, 100]].forEach(([t0, x, y, r], i) => { const k = sp(t, t0, 0.3); if (k > 0) star(ctx, x, y, r * k, C.lemon, t * 2 + i); });
  marquee(ctx, 'IMO-ISHORA  ✦  MATN  ✦  OVOZ  ✦', 990, 70, C.lemon, t, 700);
}
function shotB(ctx, t) {                       // 1.10 - 2.47 flame: "GAPIRADI"
  bg(ctx, C.flame); dots(ctx, 'rgba(10,16,48,.10)', 1, t);
  slam(ctx, 'GAPIRADI.', W / 2, 470, 300, C.ink, t, 1.10, { rot: 3, shadow: 14, shadowCol: C.cream });
  const k = sp(t, 1.15, 0.4);
  if (k > 0) { ctx.save(); ctx.translate(1600, 790); ctx.scale(k, k); ctx.rotate(0.12); ctx.beginPath(); ctx.arc(0, 0, 176, 0, 7); ctx.fillStyle = C.ink; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 160, 0, 7); ctx.clip(); clip(ctx, -160, -160, 320, 320, t); ctx.restore(); }
  chip(ctx, 'ПРИВЕТ', 330, 760, 66, C.cream, C.ink, -7, t, 1.30, '91%');
  chip(ctx, 'Я', 760, 900, 66, C.lemon, C.ink, 5, t, 1.48, '88%');
  chip(ctx, 'ВРАЧ', 1130, 740, 66, C.cobalt, C.cream, -4, t, 1.58, '86%');
}
function shotC(ctx, t) {                       // 2.47 - 4.23 full-bleed signer, duotone, camera words
  const lt = t - 2.47; bg(ctx, C.ink);
  clip(ctx, 0, 0, W, H, t, { duo: C.cream, zoom: 1.3 - 0.12 * prog(lt, 0, 1.7) });
  ctx.fillStyle = 'rgba(10,16,48,.25)'; ctx.fillRect(0, 0, W, H);
  const kb = sp(t, 2.69, 0.35); if (kb > 0) { ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(lerp(1.4, 1, clamp(kb)), lerp(1.4, 1, clamp(kb))); ctx.strokeStyle = C.lemon; ctx.lineWidth = 8; ctx.lineCap = 'round';
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.moveTo(sx * 700, sy * 370 - sy * 110); ctx.lineTo(sx * 700, sy * 370); ctx.lineTo(sx * 700 - sx * 110, sy * 370); ctx.stroke(); }); ctx.restore(); }
  slam(ctx, 'KAMERA', 620, 760, 250, C.cream, t, 2.47, { rot: -3, shadow: 12, shadowCol: C.cobalt, align: 'center' });
  slam(ctx, "KO'RADI", 1000, 1000, 220, C.lemon, t, 2.69, { rot: -3, shadow: 12, shadowCol: C.ink, fam: SERIF, weight: IT });
  if (Math.floor(t * 4) % 2 === 0) { ctx.fillStyle = C.flame; ctx.beginPath(); ctx.arc(120, 110, 18, 0, 7); ctx.fill(); } big(ctx, 'REC', 170, 124, 44, C.cream, { align: 'left', ls: 4 });
  chip(ctx, 'ПРИВЕТ', 1500, 250, 64, C.lemon, C.ink, 4, t, 3.0);
  const k = sp(t, 3.4, 0.32);
  if (k > 0) { ctx.save(); ctx.translate(1380, 560); ctx.rotate(-0.05); ctx.scale(k, k); box(ctx, -380, -80, 760, 160, 42, C.cream, { shadow: 12 }); big(ctx, 'Salom! Qalaysiz?', 0, 28, 82, C.ink, { ls: -1, weight: 800 }); ctx.restore(); }
}
function shotD(ctx, t) {                       // 4.23 - 4.99 lemon: two people
  bg(ctx, C.lemon); marquee(ctx, 'IKKI KISHI  ✦  BITTA SUHBAT  ✦', 100, 100, C.ink, t, 900);
  const k1 = sp(t, 4.23, 0.3), k2 = sp(t, 4.53, 0.3);
  if (k1 > 0) rot(ctx, 500, 560, -3, () => { ctx.scale(lerp(1.6, 1, clamp(k1)), lerp(1.6, 1, clamp(k1))); box(ctx, -330, -300, 660, 600, 40, C.ink, { shadow: 14, shadowCol: C.cobalt }); ctx.save(); rrect(ctx, -330, -300, 660, 600, 40); ctx.clip(); clip(ctx, -330, -300, 660, 600, t); ctx.restore(); });
  if (k2 > 0) rot(ctx, 1420, 560, 3, () => { ctx.scale(lerp(1.6, 1, clamp(k2)), lerp(1.6, 1, clamp(k2))); box(ctx, -330, -300, 660, 600, 40, C.cobalt, { shadow: 14, shadowCol: C.ink }); ctx.fillStyle = C.cream; ctx.beginPath(); ctx.arc(0, -40, 120, 0, 7); ctx.fill(); big(ctx, 'H', 0, 4, 150, C.ink, { fam: SERIF, weight: IT, ls: 0 }); });
  chip(ctx, 'Salom!', 520, 830, 70, C.cobalt, C.cream, -5, t, 4.78);
  chip(ctx, 'Привет!', 1400, 860, 70, C.cream, C.ink, 4, t, 4.99);
}
const LANGS = ['RSL', 'ASL', 'IPSL', 'CSL', 'BISINDO', 'Libras', 'EthSL', 'LSE', 'ESL', 'PSL'];
function shotE(ctx, t) {                       // 4.99 - 6.22 cobalt: ten languages flood in, build-up
  const lt = t - 4.99, k = lt / 1.23; bg(ctx, C.cobalt); marquee(ctx, LANGS.join('  ✦  ') + '  ✦', 540, 360, 'rgba(246,239,227,.10)', t, 400 + 2200 * k);
  const cols = [C.cream, C.lemon, C.flame, C.pink];
  LANGS.forEach((s, i) => {
    const t0 = 4.99 + 1.0 * Math.pow(i / 10, 1.4) + 0.04, kk = sp(t, t0, 0.28); if (kk <= 0) return;
    const col = i % 5, row = Math.floor(i / 5), x = 160 + col * 345, y = 270 + row * 330, a = (rnd(i + 3) - 0.5) * 9;
    ctx.save(); ctx.translate(x + 90, y + 90 + 0); ctx.rotate(a * Math.PI / 180); ctx.scale(kk, kk);
    box(ctx, -170, -110, 340, 220, 36, cols[i % 4]); big(ctx, s, 0, 24, s.length > 5 ? 62 : 84, C.ink, { ls: -1 });
    if (i < 2) chip(ctx, '✓', 130, -110, 44, C.ink, C.lemon, 8, t, t0 + 0.1);
    ctx.restore();
  });
  const w = prog(t, 6.02, 6.22); if (w > 0) { ctx.fillStyle = `rgba(255,255,255,${E.inCubic(w) * 0.95})`; ctx.fillRect(0, 0, W, H); }
}
function shotF(ctx, t) {                       // 6.22 - 7.21 ink: "10"
  bg(ctx, C.ink); dots(ctx, 'rgba(233,255,77,.10)', 1, t);
  slam(ctx, '10', W / 2, 840, 1000, C.lemon, t, 6.22, { rot: -6, shadow: 24, shadowCol: C.cobalt, weight: 800 });
  const k = sp(t, 6.65, 0.3); if (k > 0) rot(ctx, 1380, 330, 6, () => { ctx.scale(k, k); box(ctx, -420, -64, 840, 128, 64, C.cream, { shadow: 10, shadowCol: C.flame }); big(ctx, 'TA IMO-ISHORA TILI', 0, 24, 66, C.ink, { ls: 0 }); });
  chip(ctx, 'RSL  ✓', 330, 250, 60, C.lemon, C.ink, -6, t, 6.78); chip(ctx, 'ASL  ✓', 360, 400, 60, C.flame, C.ink, 4, t, 6.9);
}
function shotG(ctx, t) {                       // 7.21 - 8.7 flame: call to action
  const lt = t - 7.21; bg(ctx, C.flame); dots(ctx, 'rgba(10,16,48,.10)', 1, t);
  slam(ctx, 'SINAB', W / 2, 500, 340, C.ink, t, 7.21, { rot: -3, shadow: 16, shadowCol: C.cream });
  slam(ctx, "KO'R", W / 2 + 40, 800, 330, C.cream, t, 7.36, { rot: 2, shadow: 16, shadowCol: C.ink, fam: SERIF, weight: IT });
  const k = sp(t, 7.8, 0.34); if (k > 0) rot(ctx, W / 2, 950, -2, () => { ctx.scale(k, k); box(ctx, -560, -60, 1120, 120, 60, C.lemon, { shadow: 10 }); big(ctx, 'project-pheonix-ruby.vercel.app', 0, 22, 56, C.ink, { ls: 0 }); });
  chip(ctx, '15 ta urinish bepul', 1560, 140, 40, C.cobalt, C.cream, 6, t, 8.0);
  star(ctx, 300, 180, 80 * sp(t, 7.5, 0.3), C.lemon, t * 2); star(ctx, 1700, 760, 60 * sp(t, 7.6, 0.3), C.cream, -t * 2);
}

const SHOTS = [[0, 1.10, shotA], [1.10, 2.47, shotB], [2.47, 4.23, shotC], [4.23, 4.99, shotD], [4.99, 6.22, shotE], [6.22, 7.21, shotF], [7.21, 9, shotG]];
const DURATION = 8.7;

function draw(ctx, t) {
  const s = SHOTS.find(x => t >= x[0] && t < x[1]) || SHOTS[SHOTS.length - 1];
  let kk = 0; HITS.forEach(h => { kk = Math.max(kk, kick(t, h)); });
  ctx.save();
  const sh = (t > 4.99 && t < 6.22) ? 4 + 22 * prog(t, 4.99, 6.22) : 26 * kk, f = Math.floor(t * 60);
  ctx.translate(W / 2 + (rnd(f) - 0.5) * sh, H / 2 + (rnd(f + 7) - 0.5) * sh); const z = 1 + 0.045 * kk + (t > 4.99 && t < 6.22 ? 0.12 * prog(t, 4.99, 6.22) : 0); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  s[2](ctx, t);
  ctx.restore();
  CUTS.forEach(c => { if (t >= c && t < c + 0.09) { ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - (t - c) / 0.09)})`; ctx.fillRect(0, 0, W, H); } });
  if (t > 8.2) { ctx.fillStyle = `rgba(10,16,48,${prog(t, 8.2, 8.7) * 0.0})`; }
}

window.CUES = HITS.map(t => ({ t, type: 'sfx' }));
window.SCENE = { duration: DURATION, draw };
})();
