// Phoenix site explainer: every feature of the site, ~106 s, no narration.
// Each frame is a pure function of time t. CUES lists sound-design hits that audio.py turns into the soundtrack.
'use strict';
(() => {
const { W, H, clamp, lerp, prog, E, env, rnd, txt, measure, rise, rrect, logoMark, wave, brackets, speaker, mic, typed } = PX;
const SANS = '"Golos Text"', DISP = 'Geologica';
const C = {
  red: '#d9241c', redInk: '#a3160f', tint: '#fdeeec', white: '#ffffff', sunk: '#f8f2f1',
  ink: '#1b1112', muted: '#6b5b5c', border: '#9a8a8b', line: '#efe3e1',
  dark: '#140c0c', darkRaised: '#1d1313', darkLine: '#2f2120', darkInk: '#f8eeed', darkMuted: '#c4b2b1', dRed: '#ff5a4f',
};

// ---------------------------------------------------------------- sound cues
const CUES = [];
const cue = (t, type, o = {}) => CUES.push(Object.assign({ t: +t.toFixed(3), type }, o));

// ---------------------------------------------------------------- helpers
const out = (t, b, d = 0.45) => 1 - E.inCubic(prog(t, b - d, b));
const inn = (t, a, d = 0.6, e = E.outQuart) => e(prog(t, a, a + d));
function bg(ctx, col) { ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); }
function card(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  rrect(ctx, x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function alpha(ctx, a, fn) { if (a <= 0.001) return; ctx.save(); ctx.globalAlpha *= a; fn(); ctx.restore(); }
function at(ctx, x, y, s, fn) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); fn(); ctx.restore(); }
function pill(ctx, s, x, y, o = {}) {
  const size = o.size || 24, padX = o.padX || 22, h = o.h || size * 2;
  const w = measure(ctx, s, size, o.weight || 600, o.fam || SANS) + padX * 2;
  const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  card(ctx, x0, y - h / 2, w, h, h / 2, o.fill || null, o.stroke || null, o.lw || 2);
  txt(ctx, s, x0 + padX, y + size * 0.36, { size, weight: o.weight || 600, fam: o.fam || SANS, color: o.color || C.ink });
  return w;
}
function wrapLines(ctx, s, maxW, size, weight, fam) {
  const words = s.split(' '); const lines = []; let cur = '';
  for (const w of words) { const n = cur ? cur + ' ' + w : w; if (measure(ctx, n, size, weight, fam) > maxW && cur) { lines.push(cur); cur = w; } else cur = n; }
  if (cur) lines.push(cur); return lines;
}
function para(ctx, s, x, y, maxW, o) {
  const lines = wrapLines(ctx, s, maxW, o.size, o.weight || 400, o.fam || SANS);
  lines.forEach((l, i) => txt(ctx, l, x, y + i * o.size * (o.lh || 1.4), o));
  return lines.length;
}
// small scene header: red number + title rising, sits top-left
function header(ctx, lt, num, title, o = {}) {
  const x = o.x || 120, y = o.y || 150, col = o.color || C.ink, red = o.red || C.red;
  const k = inn(lt, 0.15, 0.7);
  const ko = o.end ? 1 - E.inCubic(prog(lt, o.end - 0.4, o.end)) : 1;
  alpha(ctx, ko, () => {
    ctx.save(); ctx.beginPath(); ctx.rect(x - 4, y - 40, 120, 52); ctx.clip();
    txt(ctx, num, x, y + (1 - k) * 50, { size: 30, weight: 800, color: red, ls: 1 });
    ctx.restore();
    ctx.save(); ctx.strokeStyle = red; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 58, y - 10); ctx.lineTo(x + 58 + 60 * k, y - 10); ctx.stroke(); ctx.restore();
    rise(ctx, title, x + 140, y, lt, 0.25, { size: 30, weight: 700, color: col, stagger: 0.05, dur: 0.5 });
  });
}
// big title, masked word rise
function big(ctx, s, x, y, lt, t0, o = {}) { return rise(ctx, s, x, y, lt, t0, Object.assign({ size: 96, weight: 800, color: C.ink, ls: -3, stagger: 0.06, dur: 0.6 }, o)); }
// pointer cursor following keyframes [[t,x,y],...], clicks at times
function cursor(ctx, lt, keys, clicks = [], o = {}) {
  if (lt < keys[0][0] - 0.3 || (o.hide && lt > o.hide)) return;
  let x = keys[0][1], y = keys[0][2];
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, xa, ya] = keys[i], [tb, xb, yb] = keys[i + 1];
    if (lt >= ta && lt <= tb) { const k = E.inOutCubic(prog(lt, ta, tb)); x = lerp(xa, xb, k); y = lerp(ya, yb, k); }
    else if (lt > tb) { x = xb; y = yb; }
  }
  const a = clamp((lt - keys[0][0] + 0.3) / 0.3) * (o.hide ? 1 - prog(lt, o.hide - 0.3, o.hide) : 1);
  let press = 0;
  for (const c of clicks) {
    const d = lt - c;
    if (d >= 0 && d < 0.6) {
      alpha(ctx, a * (1 - d / 0.6), () => { ctx.strokeStyle = o.ring || C.red; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 10 + d * 90, 0, 7); ctx.stroke(); });
    }
    if (d > -0.1 && d < 0.15) press = 1 - Math.abs(d - 0.02) / 0.13;
  }
  alpha(ctx, a, () => at(ctx, x, y, 1.5 - 0.15 * clamp(press), () => {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 30); ctx.lineTo(8, 23); ctx.lineTo(14, 36); ctx.lineTo(19, 34); ctx.lineTo(13, 21); ctx.lineTo(23, 21); ctx.closePath();
    ctx.fillStyle = o.fill || C.ink; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = o.stroke || C.white; ctx.stroke();
  }));
}
// browser window mock
function browser(ctx, x, y, w, h, o = {}) {
  const dark = o.dark;
  card(ctx, x, y, w, h, 22, dark ? C.darkRaised : C.white, dark ? C.darkLine : C.line, 2);
  ctx.save(); rrect(ctx, x, y, w, h, 22); ctx.clip();
  ctx.fillStyle = dark ? C.dark : C.sunk; ctx.fillRect(x, y, w, 56);
  ['#e6dcdb', '#e6dcdb', '#e6dcdb'].forEach((c, i) => { ctx.beginPath(); ctx.arc(x + 30 + i * 24, y + 28, 7, 0, 7); ctx.fillStyle = dark ? '#3a2b2a' : c; ctx.fill(); });
  card(ctx, x + 120, y + 13, Math.min(520, w - 240), 30, 15, dark ? C.darkRaised : C.white, null);
  txt(ctx, o.url || 'project-pheonix-ruby.vercel.app', x + 140, y + 34, { size: 16, weight: 500, fam: SANS, color: dark ? C.darkMuted : C.muted });
  ctx.restore();
}
function slovoFrame(t, loop = true) { const n = SLOVO.length; let i = Math.floor(t * 30); i = loop ? ((i % n) + n) % n : clamp(i, 0, n - 1); return SLOVO[i]; }
function video(ctx, img, x, y, w, h, r) {
  ctx.save(); rrect(ctx, x, y, w, h, r); ctx.clip();
  const ir = img.width / img.height, br = w / h; let dw = w, dh = h;
  if (ir > br) dw = h * ir; else dh = w / ir;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); ctx.restore();
}
function logoWord(ctx, cx, cy, s, k, col, wordCol) {
  logoMark(ctx, cx - 150 * s, cy - 6 * s, 96 * s, k, col, 12);
  const kk = E.outQuart(prog(k, 0.45, 1));
  ctx.save(); ctx.beginPath(); ctx.rect(cx - 80 * s, cy - 70 * s, 400 * s, 100 * s); ctx.clip();
  txt(ctx, 'Phoenix', cx - 80 * s, cy + 22 * s + (1 - kk) * 90 * s, { size: 84 * s, weight: 800, color: wordCol, ls: -3 * s });
  ctx.restore();
}
function check(ctx, x, y, s, col, k) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); const p = [[-14, 1], [-4, 11], [16, -11]]; const L1 = 14, L2 = 30, tot = L1 + L2, d = tot * clamp(k);
  ctx.moveTo(x + p[0][0] * s, y + p[0][1] * s);
  if (d <= L1) { const u = d / L1; ctx.lineTo(x + lerp(p[0][0], p[1][0], u) * s, y + lerp(p[0][1], p[1][1], u) * s); }
  else { ctx.lineTo(x + p[1][0] * s, y + p[1][1] * s); const u = (d - L1) / L2; ctx.lineTo(x + lerp(p[1][0], p[2][0], u) * s, y + lerp(p[1][1], p[2][1], u) * s); }
  ctx.stroke(); ctx.restore();
}
function avatar(ctx, x, y, r, ini, fill, col, o = {}) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill();
  txt(ctx, ini, x, y + r * 0.36, { size: r, weight: 700, color: col, align: 'center' });
  if (o.ring) { ctx.lineWidth = o.ringW || 6; ctx.strokeStyle = o.ring; ctx.beginPath(); ctx.arc(x, y, r + (o.ringW || 6) / 2 + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(o.ringK == null ? 1 : o.ringK)); ctx.stroke(); }
}
function camIcon(ctx, x, y, s, col) { at(ctx, x, y, s, () => { ctx.fillStyle = col; rrect(ctx, -22, -14, 32, 28, 6); ctx.fill(); ctx.beginPath(); ctx.moveTo(12, -4); ctx.lineTo(24, -12); ctx.lineTo(24, 12); ctx.lineTo(12, 4); ctx.closePath(); ctx.fill(); }); }

// ---------------------------------------------------------------- transitions between scenes
// type: 'sweepR' red panel left->right, 'sweepU' bottom->top, 'iris' circle, 'blinds' bars
const TRANS = [];
function trans(t, type, col) { TRANS.push({ t, type, col }); cue(t - 0.32, 'whoosh'); }
function drawTrans(ctx, gt) {
  for (const tr of TRANS) {
    const d = 0.42; if (gt < tr.t - d || gt > tr.t + d) continue;
    const k = (gt - (tr.t - d)) / (2 * d); // 0..1, covers fully at 0.5
    ctx.save(); ctx.fillStyle = tr.col;
    if (tr.type === 'sweepR') {
      const a = E.inOutCubic(clamp(k * 2)), b = E.inOutCubic(clamp(k * 2 - 1));
      ctx.beginPath(); const sk = 260; ctx.moveTo(lerp(-sk, W, b), 0); ctx.lineTo(lerp(0, W + sk, a), 0); ctx.lineTo(lerp(-sk, W, a), H); ctx.lineTo(lerp(-2 * sk, W - sk, b), H); ctx.closePath(); ctx.fill();
    } else if (tr.type === 'sweepU') {
      const a = E.inOutCubic(clamp(k * 2)), b = E.inOutCubic(clamp(k * 2 - 1));
      ctx.fillRect(0, lerp(H, 0, a), W, lerp(H, 0, b) - lerp(H, 0, a) + 1 + (b === 0 ? H * a : 0));
      ctx.fillRect(0, lerp(H, -1, a), W, Math.max(0, lerp(H, 0, b) - lerp(H, -1, a)));
    } else if (tr.type === 'iris') {
      const R = Math.hypot(W, H) / 2 + 10;
      if (k < 0.5) { ctx.beginPath(); ctx.arc(W / 2, H / 2, R * E.inOutCubic(k * 2), 0, 7); ctx.fill(); }
      else { ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, R * E.inOutCubic(k * 2 - 1), 0, 7, true); ctx.fill('evenodd'); }
    } else if (tr.type === 'blinds') {
      const n = 8, bh = H / n;
      for (let i = 0; i < n; i++) {
        const kk = clamp(k * 1.6 - i * 0.075);
        const a = E.inOutCubic(clamp(kk * 2)), b = E.inOutCubic(clamp(kk * 2 - 1));
        ctx.fillRect(lerp(0, W, b), i * bh, lerp(0, W, a) - lerp(0, W, b), bh + 1);
      }
    }
    ctx.restore();
  }
}

// ================================================================ SCENES
// S0 intro 0-6
cue(0.05, 'boom'); cue(0.35, 'shimmer'); cue(1.75, 'hit'); cue(2.6, 'swish'); cue(3.35, 'pop'); cue(4.0, 'riser', { dur: 2.0 });
function s0(ctx, lt) {
  bg(ctx, C.white);
  // ripples from the logo base
  for (let i = 0; i < 4; i++) {
    const ph = lt - 0.3 - i * 0.55; if (ph < 0) continue;
    const r = 120 + ph * 520, a = clamp(1 - ph / 2.4) * 0.5;
    alpha(ctx, a, () => { ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W / 2, 640, r, Math.PI, 0); ctx.stroke(); });
  }
  const move = E.inOutQuint(prog(lt, 1.5, 2.3));
  const ko = out(lt, 5.9, 0.6);
  alpha(ctx, ko, () => {
    const s = lerp(3.2, 1.25, move), cx = lerp(W / 2 + 150 * 3.2 - 48 * 0, W / 2 + 40, move);
    // before move: mark alone centred; after: mark + word
    logoMark(ctx, lerp(W / 2, W / 2 - 150 * 1.25 + 40, move), lerp(560, 420, move), 96 * s, prog(lt, 0.2, 1.5), C.red, 12);
    const kk = E.outQuart(prog(lt, 1.75, 2.45));
    ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - 60, 300, 700, 160); ctx.clip();
    txt(ctx, 'Phoenix', W / 2 - 60, 448 + (1 - kk) * 150, { size: 128, weight: 800, color: C.ink, ls: -5 });
    ctx.restore();
    big(ctx, 'Imo-ishora tilidan matnga va ovozga.', W / 2, 650, lt, 2.6, { size: 64, align: 'center', ls: -2 });
    big(ctx, 'Va orqaga.', W / 2, 740, lt, 3.35, { size: 64, align: 'center', color: C.red, ls: -2 });
    alpha(ctx, inn(lt, 4.1, 0.8), () => txt(ctx, 'Saytning hamma imkoniyati, birma-bir', W / 2, 860, { size: 26, weight: 500, fam: SANS, color: C.muted, align: 'center' }));
  });
}

// S1 problem 6-14 (red)
trans(6, 'sweepR', C.red);
cue(6.15, 'hit'); for (let i = 0; i < 16; i++) cue(6.5 + i * 0.07, 'tick', { vol: 0.5 });
cue(8.0, 'swish'); cue(9.6, 'whoosh'); cue(10.3, 'pop'); cue(11.2, 'riser', { dur: 0.9 }); cue(12.1, 'hit'); cue(12.1, 'down');
function s1(ctx, lt) {
  bg(ctx, C.red);
  const ko1 = out(lt, 3.7);
  alpha(ctx, ko1, () => {
    const k = E.outExpo(prog(lt, 0.4, 1.7));
    const n = Math.round(70 * k);
    const s = n + ' mln';
    ctx.save(); ctx.beginPath(); ctx.rect(0, 180, W, 360); ctx.clip();
    txt(ctx, s, W / 2, 470 + (1 - inn(lt, 0.2, 0.6)) * 300, { size: 320, weight: 900, color: C.white, align: 'center', ls: -14 });
    ctx.restore();
    alpha(ctx, inn(lt, 0.3, 0.5), () => txt(ctx, 'Dunyoda', W / 2, 190, { size: 40, weight: 700, color: C.white, align: 'center' }));
    big(ctx, 'kar odam bor.', W / 2, 640, lt, 1.0, { size: 64, color: C.white, align: 'center', ls: -2 });
    big(ctx, 'Ular 300 dan ortiq imo-ishora tilida gaplashadi.', W / 2, 730, lt, 1.6, { size: 44, color: C.white, align: 'center', ls: -1, weight: 600 });
    alpha(ctx, inn(lt, 2.2, 0.6) * 0.8, () => txt(ctx, "Manba: Jahon karlar federatsiyasi (WFD)", W / 2, 860, { size: 22, weight: 500, fam: SANS, color: C.white, align: 'center' }));
  });
  // split: two sides, a gap
  if (lt > 3.4) {
    const k = E.inOutQuint(prog(lt, 3.5, 4.3));
    const gap = lerp(0, 140, E.inOutCubic(prog(lt, 4.2, 4.9))) * (1 - E.inOutQuint(prog(lt, 5.9, 6.25)));
    const half = W / 2;
    ctx.save();
    ctx.fillStyle = C.white; ctx.fillRect(0, 0, lerp(0, half - gap / 2, k), H);
    ctx.fillStyle = C.ink; ctx.fillRect(W - lerp(0, half - gap / 2, k), 0, lerp(0, half - gap / 2, k), H);
    ctx.restore();
    const ko = out(lt, 6.3, 0.3);
    alpha(ctx, ko, () => {
      big(ctx, 'U imo-ishora', half / 2, 500, lt, 4.0, { size: 76, align: 'center' });
      big(ctx, 'qiladi.', half / 2, 590, lt, 4.1, { size: 76, align: 'center' });
      big(ctx, 'Siz bu tilni', half + half / 2, 500, lt, 4.4, { size: 76, align: 'center', color: C.white });
      big(ctx, 'bilmaysiz.', half + half / 2, 590, lt, 4.5, { size: 76, align: 'center', color: C.white });
    });
    // gap closes into a single red line and the answer
    if (lt > 6.0) {
      const kk = E.inOutQuint(prog(lt, 6.05, 6.5));
      ctx.fillStyle = C.white; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = C.red; ctx.fillRect(lerp(W / 2, 260, kk), 600, lerp(0, W - 520, kk), 6);
      big(ctx, 'Phoenix ikkovingizni gaplashtiradi.', W / 2, 540, lt, 6.25, { size: 84, align: 'center', out: 7.55 });
    }
  }
}

// S2 camera -> text 14-30
trans(14, 'blinds', C.ink);
const S2 = { clip0: 1.2 };
[3.2, 5.0, 5.9].forEach(t => cue(14 + t, 'pop'));
cue(14 + 7.4, 'click'); cue(14 + 8.3, 'swish');
for (let i = 0; i < 25; i++) cue(14 + 8.6 + i * 0.045, 'tick', { vol: 0.35 });
cue(14 + 10.0, 'pop'); cue(14 + 11.6, 'whoosh'); [12.2, 12.9, 13.6, 14.3].forEach(t => cue(14 + t, 'click', { vol: 0.6 })); cue(14 + 15.2, 'riser', { dur: 0.8 });
function s2(ctx, lt) {
  bg(ctx, C.white);
  header(ctx, lt, '01', 'Kamera imo-ishorani matnga aylantiradi', { end: 11.4 });
  // zoom-out at the end to show the pipeline
  const z = E.inOutQuint(prog(lt, 11.3, 12.1));
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(lerp(1, 0.66, z), lerp(1, 0.66, z)); ctx.translate(-W / 2, -H / 2 - z * 180);
  const k = inn(lt, 0.2, 0.9, E.outExpo);
  const bx = 120, by = 220 + (1 - k) * 120, bw = 1080, bh = 760;
  alpha(ctx, k, () => {
    browser(ctx, bx, by, bw, bh);
    const vx = bx + 30, vy = by + 86, vw = bw - 60, vh = bh - 116;
    const clipT = lt - S2.clip0;
    video(ctx, slovoFrame(Math.max(0, clipT), false), vx, vy, vw, vh, 14);
    brackets(ctx, vx + 24, vy + 24, vw - 48, vh - 48, 46, inn(lt, 0.8, 0.6), C.white, 5);
    // REC chip
    card(ctx, vx + 40, vy + 40, 150, 44, 22, 'rgba(20,8,8,.6)', null);
    ctx.beginPath(); ctx.arc(vx + 64, vy + 62, 7, 0, 7); ctx.fillStyle = Math.floor(lt * 2) % 2 ? C.red : '#ff7a72'; ctx.fill();
    txt(ctx, 'Jonli', vx + 82, vy + 70, { size: 20, weight: 600, fam: SANS, color: C.white });
    // live word line at the bottom of the video, in a bar (never on top of the face)
    card(ctx, vx, vy + vh - 80, vw, 80, 0, 'rgba(20,8,8,.72)', null);
    const words = [['Я', 3.2], ['ТЕБЯ', 5.0], ['ЛЮБИТЬ', 5.9]];
    let wx = vx + 32;
    words.forEach(([w, t]) => {
      const kw = inn(lt, t, 0.35, E.outBack); if (kw <= 0) return;
      alpha(ctx, clamp(kw * 2), () => { txt(ctx, w, wx, vy + vh - 26 + (1 - kw) * 20, { size: 36, weight: 700, color: C.white }); });
      wx += measure(ctx, w, 36, 700) + 26;
    });
    txt(ctx, 'Video: Slovo, CC BY-SA 4.0', vx + vw - 24, vy + 32, { size: 15, weight: 500, fam: SANS, color: 'rgba(255,255,255,.75)', align: 'right' });
  });
  // right column: recognised words with confidence
  const rx = 1290, chips = [['Я', 0.82, 3.2], ['ТЕБЯ', 0.74, 5.0], ['ЛЮБИТЬ', 0.69, 5.9]];
  alpha(ctx, inn(lt, 1.0, 0.5), () => txt(ctx, "Tanilgan so'zlar", rx, 300, { size: 22, weight: 600, fam: SANS, color: C.muted }));
  chips.forEach(([w, p, t], i) => {
    const kc = inn(lt, t, 0.5, E.outBack); if (kc <= 0) return;
    const y = 330 + i * 120;
    alpha(ctx, clamp(kc * 2), () => {
      at(ctx, rx + (1 - kc) * 60, y, 1, () => {
        card(ctx, 0, 0, 500, 100, 18, i === 2 && lt > 7.4 ? C.tint : C.white, i === 2 && lt > 7.4 ? C.red : C.line, 2);
        txt(ctx, w, 28, 56, { size: 38, weight: 800, color: C.ink, ls: -1 });
        rrect(ctx, 28, 72, 300, 8, 4); ctx.fillStyle = C.sunk; ctx.fill();
        rrect(ctx, 28, 72, 300 * p * inn(lt, t + 0.1, 0.7), 8, 4); ctx.fillStyle = C.red; ctx.fill();
        txt(ctx, Math.round(p * 100 * inn(lt, t + 0.1, 0.7)) + '%', 470, 62, { size: 26, weight: 700, fam: SANS, color: C.red, align: 'right' });
      });
    });
  });
  // alternatives (tap to pick)
  const ka = inn(lt, 6.6, 0.5);
  alpha(ctx, ka, () => {
    txt(ctx, 'Adashsa, boshqa variantni bosing', rx, 720 + (1 - ka) * 20, { size: 22, weight: 600, fam: SANS, color: C.muted });
    let x = rx;
    [['ЛЮБИТЬ', 1], ['НРАВИТЬСЯ', 0], ['СЕРДЦЕ', 0]].forEach(([w, on], i) => {
      const kk = inn(lt, 6.7 + i * 0.1, 0.4, E.outBack);
      alpha(ctx, clamp(kk * 2), () => { x += 12 + pill(ctx, w, x, 776 + (1 - kk) * 20, { size: 22, fill: on && lt > 7.4 ? C.red : C.white, stroke: on && lt > 7.4 ? C.red : C.border, color: on && lt > 7.4 ? C.white : C.ink }); });
    });
  });
  cursor(ctx, lt, [[6.9, 1700, 950], [7.35, 1360, 785]], [7.4], { hide: 8.4 });
  // sentence bar
  const ks = inn(lt, 8.2, 0.6, E.outExpo);
  alpha(ctx, ks, () => {
    const y = 840 + (1 - ks) * 40;
    card(ctx, rx, y, 500, 132, 20, C.ink, null);
    txt(ctx, "Gap · o'zbekcha", rx + 28, y + 40, { size: 18, weight: 600, fam: SANS, color: '#c4b2b1' });
    typed(ctx, "Men seni yaxshi ko'raman.", rx + 28, y + 92, lt, 8.6, 22, { size: 34, weight: 700, color: C.white, caret: C.red });
    speaker(ctx, rx + 456, y + 40, 0.42, C.red, lt, inn(lt, 10.0, 0.3));
  });
  ctx.restore();
  // pipeline strip after zoom-out
  if (z > 0) {
    const steps = [['Kamera', 'kadrlar serverga boradi'], ["So'zlar", 'model imo-ishorani taniydi'], ['Gap', "so'zlardan to'liq gap"], ['Ovoz', 'gap ovoz chiqarib o‘qiladi']];
    const y = 850, x0 = 360, step = 400;
    const line = E.inOutCubic(prog(lt, 12.0, 14.6));
    ctx.fillStyle = C.line; ctx.fillRect(x0, y, step * 3, 4);
    ctx.fillStyle = C.red; ctx.fillRect(x0, y, step * 3 * line, 4);
    steps.forEach(([a, b], i) => {
      const kk = inn(lt, 12.2 + i * 0.7, 0.5, E.outBack); const x = x0 + i * step;
      alpha(ctx, clamp(kk * 2), () => {
        ctx.beginPath(); ctx.arc(x, y + 2, 16 * kk, 0, 7); ctx.fillStyle = line * 3 >= i - 0.01 ? C.red : C.white; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.red; ctx.stroke();
        txt(ctx, a, x, y + 70, { size: 36, weight: 800, color: C.ink, align: 'center', ls: -1 });
        txt(ctx, b, x, y + 108, { size: 21, weight: 500, fam: SANS, color: C.muted, align: 'center' });
      });
    });
    // travelling dot
    const dx = x0 + step * 3 * line;
    alpha(ctx, z * out(lt, 16, 0.4), () => { ctx.beginPath(); ctx.arc(dx, y + 2, 9, 0, 7); ctx.fillStyle = C.ink; ctx.fill(); });
  }
}

// S3 speech -> subtitles 30-40
trans(30, 'sweepU', C.red);
cue(30 + 1.2, 'click'); cue(30 + 1.25, 'shimmer');
const SUB1 = 'Albatta. Qaysi bekatda tushasiz?';
SUB1.split(' ').forEach((w, i) => cue(30 + 2.4 + i * 0.32, 'tick', { vol: 0.6 }));
[5.6, 6.0, 6.4].forEach(t => cue(30 + t, 'pop', { vol: 0.7 })); cue(30 + 7.6, 'swish');
function s3(ctx, lt) {
  bg(ctx, C.tint);
  header(ctx, lt, '02', 'Gapingiz subtitr bo‘lib boradi');
  // left: big mic
  const cx = 520, cy = 560, k = inn(lt, 0.3, 0.8, E.outBack);
  const on = lt > 1.2;
  for (let i = 0; i < 3; i++) {
    const ph = ((lt - 1.2) * 0.9 - i * 0.33) % 1; if (!on || ph < 0) continue;
    alpha(ctx, (1 - ph) * 0.5, () => { ctx.beginPath(); ctx.arc(cx, cy, 130 + ph * 200, 0, 7); ctx.strokeStyle = C.red; ctx.lineWidth = 3; ctx.stroke(); });
  }
  at(ctx, cx, cy, k, () => {
    ctx.beginPath(); ctx.arc(0, 0, 130, 0, 7); ctx.fillStyle = on ? C.red : C.white; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.red; ctx.stroke();
    mic(ctx, 0, 4, 1.5, on ? C.white : C.red);
  });
  cursor(ctx, lt, [[0.5, 760, 900], [1.1, 560, 600]], [1.2], { hide: 2.0 });
  wave(ctx, cx, 800, 520, 90, lt, on ? 0.55 + 0.45 * Math.abs(Math.sin(lt * 2.1)) * (lt < 5 ? 1 : 0.2) : 0, { color: C.red, n: 40 });
  alpha(ctx, inn(lt, 1.4, 0.5), () => txt(ctx, 'Siz gapirasiz', cx, 900, { size: 28, weight: 600, fam: SANS, color: C.ink, align: 'center' }));
  // right: the signer's screen, subtitles appear word by word
  const px = 1000, py = 250, pw = 800, ph = 560, kp = inn(lt, 0.6, 0.9, E.outExpo);
  alpha(ctx, kp, () => {
    at(ctx, (1 - kp) * 100, 0, 1, () => {
      card(ctx, px, py, pw, ph, 28, C.dark, null);
      video(ctx, slovoFrame(lt * 0.6 + 0.3), px + 20, py + 20, pw - 40, ph - 190, 18);
      ctx.fillStyle = 'rgba(20,12,12,.55)'; ctx.fillRect(px + 20, py + 20, pw - 40, ph - 190);
      txt(ctx, 'Suhbatdoshingiz ekrani', px + 44, py + 60, { size: 20, weight: 600, fam: SANS, color: C.darkMuted });
      // subtitle words
      const words = SUB1.split(' '); let x = px + 44; let line = 0;
      words.forEach((w, i) => {
        const kw = inn(lt, 2.4 + i * 0.32, 0.3); if (kw <= 0) return;
        const ww = measure(ctx, w, 46, 700);
        if (x + ww > px + pw - 40) { x = px + 44; line++; }
        alpha(ctx, kw, () => txt(ctx, w, x, py + ph - 110 + line * 56 + (1 - kw) * 14, { size: 46, weight: 700, color: C.white }));
        x += ww + 14;
      });
    });
  });
  // speech languages
  alpha(ctx, inn(lt, 5.4, 0.4), () => txt(ctx, 'Nutqni taniydi:', px, 900, { size: 24, weight: 600, fam: SANS, color: C.muted }));
  let x = px + 200;
  ["O'zbekcha", 'Русский', 'English'].forEach((s, i) => {
    const kk = inn(lt, 5.6 + i * 0.4, 0.4, E.outBack);
    alpha(ctx, clamp(kk * 2), () => { x += 14 + pill(ctx, s, x, 892 + (1 - kk) * 16, { size: 22, fill: C.white, stroke: C.red, color: C.ink }); });
  });
  alpha(ctx, inn(lt, 7.6, 0.5) * out(lt, 9.9), () => txt(ctx, "Kamera ishlamasa ham, ovoz va matn bilan gaplashsa bo'ladi.", px, 960, { size: 22, weight: 500, fam: SANS, color: C.muted }));
}

// S4 two-person video chat 40-54
trans(40, 'iris', C.ink);
cue(40 + 1.7, 'click'); cue(40 + 2.0, 'pop');
cue(40 + 3.6, 'whoosh'); for (let i = 0; i < 6; i++) cue(40 + 4.3 + i * 0.22, 'tick', { vol: 0.8 });
cue(40 + 5.8, 'shimmer'); cue(40 + 6.9, 'hit');
cue(40 + 8.6, 'pop'); cue(40 + 10.0, 'pop'); cue(40 + 11.2, 'swish'); cue(40 + 12.8, 'riser', { dur: 1.2 });
function roleCard(ctx, x, y, w, h, title, sub, sel, k, icon) {
  alpha(ctx, clamp(k * 2), () => at(ctx, x, y + (1 - k) * 60, 1, () => {
    card(ctx, 0, 0, w, h, 26, sel ? C.red : C.white, sel ? C.red : C.line, 2);
    icon(sel ? C.white : C.red);
    txt(ctx, title, 40, h - 92, { size: 40, weight: 800, color: sel ? C.white : C.ink, ls: -1 });
    para(ctx, sub, 40, h - 50, w - 80, { size: 21, weight: 500, fam: SANS, color: sel ? 'rgba(255,255,255,.9)' : C.muted });
  }));
}
function s4(ctx, lt) {
  bg(ctx, C.white);
  header(ctx, lt, '03', 'Ikki kishi, bitta suhbat', { end: 6.6 });
  // phase A: choose a side
  const kA = out(lt, 3.7, 0.5);
  alpha(ctx, kA, () => {
    big(ctx, 'Avval qanday gaplashishingizni tanlang.', 120, 330, lt, 0.4, { size: 56, ls: -2 });
    roleCard(ctx, 120, 420, 820, 400, 'Imo-ishora tilida', "Kamera imo-ishoralaringizni matnga aylantiradi.", lt > 1.7, inn(lt, 0.7, 0.7), c => camIcon(ctx, 80, 80, 1.6, c));
    roleCard(ctx, 980, 420, 820, 400, 'Ovoz bilan', "Gapingiz suhbatdoshga subtitr bo'lib boradi.", false, inn(lt, 0.85, 0.7), c => mic(ctx, 80, 84, 0.9, c));
    cursor(ctx, lt, [[0.9, 1000, 950], [1.6, 520, 640]], [1.7]);
  });
  // phase B: matching or room code
  const kB = env(lt, 3.7, 7.0, 0.6, 0.5);
  alpha(ctx, kB, () => {
    const cx = 620, cy = 560;
    for (let i = 0; i < 3; i++) {
      const ph = ((lt - 3.7) * 0.8 - i * 0.33) % 1; if (ph < 0) continue;
      alpha(ctx, (1 - ph) * 0.6, () => { ctx.beginPath(); ctx.arc(cx, cy, 60 + ph * 260, 0, 7); ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.stroke(); });
    }
    const meet = E.inOutQuint(prog(lt, 5.6, 6.6));
    avatar(ctx, cx - lerp(170, 60, meet), cy, 64, 'A', C.red, C.white);
    avatar(ctx, cx + lerp(170, 60, meet), cy, 64, 'B', C.ink, C.white);
    txt(ctx, 'Tasodifiy suhbatdosh', cx, 820, { size: 36, weight: 800, color: C.ink, align: 'center', ls: -1 });
    txt(ctx, 'Boshqa rejimda kutib turgan odam bilan ulaydi', cx, 862, { size: 22, weight: 500, fam: SANS, color: C.muted, align: 'center' });
    // room code
    ctx.fillStyle = C.line; ctx.fillRect(1040, 330, 2, 560);
    txt(ctx, 'yoki tanish odam bilan', 1130, 420, { size: 26, weight: 600, fam: SANS, color: C.muted });
    txt(ctx, 'Xona kodi', 1130, 480, { size: 44, weight: 800, color: C.ink, ls: -1 });
    const code = 'K7M2QP';
    for (let i = 0; i < 6; i++) {
      const x = 1130 + i * 104, y = 520, on = lt > 4.3 + i * 0.22;
      card(ctx, x, y, 88, 112, 16, on ? C.tint : C.white, on ? C.red : C.line, 2);
      if (on) { const kk = inn(lt, 4.3 + i * 0.22, 0.25, E.outBack); txt(ctx, code[i], x + 44, y + 78 + (1 - kk) * 20, { size: 56, weight: 800, color: C.ink, align: 'center' }); }
    }
    txt(ctx, "6 belgili kodni ayting, do'stingiz kiradi", 1130, 690, { size: 22, weight: 500, fam: SANS, color: C.muted });
  });
  // phase C: the call
  const kC = inn(lt, 6.9, 0.8, E.outExpo);
  if (lt > 6.8) {
    const ko = out(lt, 14.0, 0.3);
    alpha(ctx, kC * ko, () => {
      const sx = lerp(0.9, 1, kC);
      at(ctx, W / 2, H / 2, sx, () => { ctx.translate(-W / 2, -H / 2);
        // peer tile
        const px = 120, py = 160, pw = 1080, ph = 640;
        card(ctx, px, py, pw, ph, 28, C.dark, null);
        video(ctx, slovoFrame(lt - 6.9), px, py, pw, ph, 28);
        pill(ctx, 'Aziz', px + 28, py + 50, { size: 22, fill: 'rgba(20,8,8,.6)', color: C.white });
        pill(ctx, 'Imo-ishora tilida', px + 150, py + 50, { size: 20, fill: C.red, color: C.white });
        // self tile
        card(ctx, px + pw - 290, py + ph - 200, 260, 170, 18, '#2a1d1c', C.white, 3);
        avatar(ctx, px + pw - 160, py + ph - 115, 40, 'S', C.white, C.ink);
        // words under the video
        card(ctx, px, py + ph + 24, pw, 96, 22, C.sunk, null);
        txt(ctx, 'Jonli so‘zlar', px + 30, py + ph + 62, { size: 18, weight: 600, fam: SANS, color: C.muted });
        ['ЗДРАВСТВУЙТЕ', 'ПОМОЧЬ', 'МОЖНО'].forEach((w, i) => { const kw = inn(lt, 7.6 + i * 0.4, 0.3, E.outBack); if (kw > 0) alpha(ctx, clamp(kw * 2), () => pill(ctx, w, px + 30 + [0, 260, 420][i], py + ph + 92 - 6 + (1 - kw) * 10, { size: 20, fill: C.white, stroke: C.border, h: 38 })); });
        // chat bubbles
        const cx = 1250;
        txt(ctx, 'Suhbat', cx, 200, { size: 22, weight: 600, fam: SANS, color: C.muted });
        const b1 = inn(lt, 8.6, 0.5, E.outBack), b2 = inn(lt, 10.0, 0.5, E.outBack);
        alpha(ctx, clamp(b1 * 2), () => at(ctx, cx, 240 + (1 - b1) * 30, 1, () => {
          card(ctx, 0, 0, 540, 150, 24, C.white, C.line, 2);
          txt(ctx, 'Imo-ishoradan', 28, 40, { size: 18, weight: 600, fam: SANS, color: C.red });
          para(ctx, 'Salom! Yordam bera olasizmi?', 28, 84, 480, { size: 30, weight: 700, fam: DISP, color: C.ink, lh: 1.25 });
        }));
        alpha(ctx, clamp(b2 * 2), () => at(ctx, cx + 60, 420 + (1 - b2) * 30, 1, () => {
          card(ctx, 0, 0, 480, 150, 24, C.red, null);
          txt(ctx, 'Nutqdan', 28, 40, { size: 18, weight: 600, fam: SANS, color: 'rgba(255,255,255,.85)' });
          para(ctx, 'Albatta, nima kerak?', 28, 88, 420, { size: 30, weight: 700, fam: DISP, color: C.white });
        }));
        // facts
        const facts = ['Video qo‘ng‘iroq brauzerda', 'Ulanmasa, video server orqali boradi', 'Google yoki GitHub bilan kiriladi'];
        facts.forEach((f, i) => { const kf = inn(lt, 11.2 + i * 0.3, 0.4); alpha(ctx, kf, () => { check(ctx, cx + 20, 660 + i * 66, 1, C.red, kf); txt(ctx, f, cx + 56, 670 + i * 66, { size: 25, weight: 600, fam: SANS, color: C.ink }); }); });
      });
    });
  }
}

// S5 ten sign languages 54-62
trans(54, 'sweepR', C.red);
cue(54 + 0.6, 'whoosh'); for (let i = 0; i < 10; i++) cue(54 + 0.9 + i * 0.28, 'tick', { vol: 0.5 });
cue(54 + 4.2, 'hit'); [5.0, 5.3, 5.6].forEach(t => cue(54 + t, 'pop'));
function s5(ctx, lt) {
  bg(ctx, C.ink);
  header(ctx, lt, '04', '10 ta imo-ishora tili', { color: C.white, red: C.dRed });
  const L = [['IPSL', 'Hind-pokiston', '6,3 mln'], ['CSL', 'Xitoy', '4 mln'], ['BISINDO', 'Indoneziya', '810 ming'], ['RSL', 'Rus', '715 ming', 1], ['Libras', 'Braziliya', '600 ming'], ['EthSL', 'Efiopiya', '560 ming'], ['LSE', 'Ispan', '523 ming'], ['ESL', 'Misr', '474 ming'], ['ASL', 'Amerika', '460 ming', 1], ['PSL', 'Fors', '325 ming']];
  // cylinder: rotation scrolls through the list, then settles with RSL/ASL highlighted
  const rot = lerp(-2.5, 5.5, E.inOutCubic(prog(lt, 0.6, 4.2)));
  const cy = 590, R = 330, x = 160;
  const ka = inn(lt, 0.4, 0.6) * out(lt, 8.1, 0.4);
  const rows = L.map((r, i) => ({ r, i, a: (i - rot) * 0.36 })).filter(o => Math.abs(o.a) < 1.5).sort((p, q) => Math.abs(q.a) - Math.abs(p.a));
  alpha(ctx, ka, () => rows.forEach(({ r, a }) => {
    const y = cy + Math.sin(a) * R, sc = Math.cos(a), fade = clamp(Math.cos(a) * 1.7 - 0.15);
    alpha(ctx, fade, () => {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, sc);
      const ready = r[3];
      txt(ctx, r[0], 0, 34, { size: 100, weight: 900, color: ready ? C.dRed : C.white, ls: -4 });
      const w = measure(ctx, r[0], 100, 900, DISP, -4);
      txt(ctx, r[1] + ' imo-ishora tili', w + 40, 0, { size: 26, weight: 600, fam: SANS, color: C.darkMuted });
      txt(ctx, r[2] + " so'zlashuvchi", w + 40, 36, { size: 22, weight: 500, fam: SANS, color: '#8f7c7b' });
      if (lt > 4.2) pill(ctx, ready ? 'Tayyor' : 'Tez orada', w + 420, 10, { size: 20, fill: ready ? C.dRed : null, stroke: ready ? C.dRed : '#8f7c7b', color: ready ? C.dark : C.darkMuted });
      ctx.restore();
    });
  }));
  // right: output languages
  const kx = inn(lt, 4.7, 0.6);
  alpha(ctx, kx * out(lt, 8.1, 0.4), () => {
    txt(ctx, 'Natija shu tillarda chiqadi', 1300, 360, { size: 24, weight: 600, fam: SANS, color: C.darkMuted });
    ["O'zbekcha", 'Русский', 'English'].forEach((s, i) => {
      const kk = inn(lt, 5.0 + i * 0.3, 0.6, E.outBack);
      alpha(ctx, clamp(kk * 2), () => at(ctx, 1300 + (1 - kk) * 80, 400 + i * 150, 1, () => {
        card(ctx, 0, 0, 480, 124, 22, i === 0 ? C.dRed : C.darkRaised, i === 0 ? null : C.darkLine, 2);
        txt(ctx, s, 36, 80, { size: 50, weight: 800, color: i === 0 ? C.dark : C.white, ls: -2 });
      }));
    });
    txt(ctx, "Rus (RSL) va amerika (ASL) tillari hozir taniladi.", 1300, 900, { size: 21, weight: 500, fam: SANS, color: C.darkMuted });
    txt(ctx, "Qolganlari uchun video suhbat va yozma xabarlar ishlaydi.", 1300, 932, { size: 21, weight: 500, fam: SANS, color: C.darkMuted });
  });
  alpha(ctx, inn(lt, 1.0, 0.5) * out(lt, 8.1, 0.4) * 0.8, () => txt(ctx, "So'zlashuvchilar soni: Ethnologue taxmini", 160, 1010, { size: 18, weight: 500, fam: SANS, color: '#8f7c7b' }));
}

// S6 dictionary 62-70
trans(62, 'blinds', C.red);
for (let i = 0; i < 1; i++) cue(62 + 1.2, 'click');
for (let i = 0; i < 1; i++) cue(62 + 1.5, 'tick');
cue(62 + 2.2, 'swish'); cue(62 + 2.9, 'click'); cue(62 + 3.1, 'whoosh'); [4.6, 5.0, 5.4].forEach(t => cue(62 + t, 'pop', { vol: 0.7 })); cue(62 + 6.6, 'hit', { vol: 0.6 });
const DICT = ['ПРИВЕТ', 'СПАСИБО', 'ВОДА', 'ДОМ', 'МАМА', 'ШКОЛА', 'ПОМОЧЬ', 'ХОРОШО', 'HELLO', 'THANK YOU', 'WATER', 'SCHOOL', 'HELP', 'MOTHER', 'BOOK', 'EAT', 'ДРУГ', 'РАБОТА', 'FAMILY', 'PLEASE', 'ВРАЧ', 'TIME', 'ХЛЕБ', 'FRIEND'];
function s6(ctx, lt) {
  bg(ctx, C.white);
  header(ctx, lt, '05', "Lug'at: ko'ring va o'rganing");
  // floating grid of word cards drifting up
  const kg = inn(lt, 0.3, 0.8) * (1 - 0.85 * E.inOutCubic(prog(lt, 2.6, 3.3)));
  alpha(ctx, kg, () => {
    for (let i = 0; i < 24; i++) {
      const col = i % 6, row = Math.floor(i / 6);
      const x = 120 + col * 290, y = 380 + row * 150 - lt * 30 + (col % 2) * 40;
      const kk = inn(lt, 0.3 + (col + row) * 0.06, 0.6, E.outBack);
      alpha(ctx, clamp(kk * 2), () => at(ctx, x, y + (1 - kk) * 40, 1, () => {
        const isYa = i === 7 && false;
        card(ctx, 0, 0, 260, 120, 18, C.white, C.line, 2);
        txt(ctx, DICT[i], 24, 58, { size: 28, weight: 800, color: C.ink, ls: -1 });
        txt(ctx, /[А-Я]/.test(DICT[i]) ? 'RSL' : 'ASL', 24, 94, { size: 18, weight: 600, fam: SANS, color: C.red });
      }));
    }
  });
  // search bar
  const ks = inn(lt, 0.6, 0.6, E.outExpo);
  alpha(ctx, ks, () => {
    card(ctx, 120, 210, 1100, 84, 42, C.white, C.ink, 2);
    ctx.save(); ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(176, 248, 14, 0, 7); ctx.moveTo(186, 258); ctx.lineTo(198, 270); ctx.stroke(); ctx.restore();
    if (lt < 1.5) txt(ctx, 'Qidirish: привет, вода, hello', 220, 262, { size: 28, weight: 500, fam: SANS, color: C.muted });
    else typed(ctx, 'я', 220, 264, lt, 1.5, 6, { size: 30, weight: 600, fam: SANS, color: C.ink, caret: C.red, noCaret: lt > 3 });
    txt(ctx, lt > 2.0 ? "1 ta imo-ishora" : "3 000 ta imo-ishora", 1190, 262, { size: 24, weight: 600, fam: SANS, color: C.red, align: 'right' });
  });
  cursor(ctx, lt, [[0.6, 900, 600], [1.15, 600, 255], [2.4, 600, 255], [2.85, 420, 470]], [1.2, 2.9], { hide: 3.4 });
  // the opened word with its clip
  const ko = inn(lt, 2.9, 0.8, E.outExpo);
  alpha(ctx, ko, () => {
    const x = lerp(140, 120, ko), y = lerp(420, 340, ko), w = lerp(260, 900, ko), h = lerp(120, 640, ko);
    card(ctx, x, y, w, h, 24, C.white, C.red, 3);
    video(ctx, slovoFrame((lt - 3.1) * 1.0 + 0.9), x + 20, y + 20, w - 40, h - 140, 16);
    txt(ctx, 'Я', x + 30, y + h - 52, { size: 60, weight: 900, color: C.ink });
    txt(ctx, "Rus imo-ishora tili · «men»", x + 110, y + h - 62, { size: 22, weight: 600, fam: SANS, color: C.muted });
  });
  // three steps
  const steps = ["So'zni toping", "Videoni sekin ko'ring: qo'l shakli, harakat, yuz", "Ko'zguga qarab takrorlang, keyin suhbatda sinang"];
  steps.forEach((s, i) => {
    const kk = inn(lt, 4.6 + i * 0.4, 0.5, E.outBack);
    alpha(ctx, clamp(kk * 2), () => at(ctx, 1110 + (1 - kk) * 60, 360 + i * 170, 1, () => {
      txt(ctx, String(i + 1), 0, 70, { size: 96, weight: 900, color: C.red, ls: -4 });
      para(ctx, s, 90, 30, 560, { size: 30, weight: 700, fam: DISP, color: C.ink, lh: 1.25 });
    }));
  });
  alpha(ctx, inn(lt, 6.4, 0.5), () => txt(ctx, "1 000 RSL va 2 000 ASL so'zi, hammasi bir joyda", 1110, 930, { size: 24, weight: 600, fam: SANS, color: C.muted }));
}

// S7 sign-in + onboarding 70-80
trans(70, 'sweepU', C.ink);
cue(70 + 1.5, 'click'); cue(70 + 1.9, 'whoosh'); cue(70 + 3.3, 'click'); cue(70 + 3.8, 'swish');
for (let i = 0; i < 3; i++) cue(70 + 4.6 + i * 0.35, 'click', { vol: 0.5 });
cue(70 + 6.1, 'swish'); cue(70 + 7.0, 'click'); cue(70 + 8.0, 'click'); cue(70 + 8.25, 'hit', { vol: 0.7 });
function s7(ctx, lt) {
  bg(ctx, C.sunk);
  header(ctx, lt, '06', 'Kirish va tanishuv');
  // left statement
  big(ctx, 'Bir bosishda', 120, 400, lt, 0.4, { size: 72 });
  big(ctx, 'kirasiz.', 120, 480, lt, 0.5, { size: 72, color: C.red });
  alpha(ctx, inn(lt, 1.0, 0.5), () => para(ctx, "Keyin Phoenix uchta savol beradi. Suhbatdosh faqat rejimingizni ko'radi, yosh va maqsadni faqat siz ko'rasiz.", 120, 560, 620, { size: 26, weight: 500, fam: SANS, color: C.muted }));
  // right: a card that changes step by step
  const cx = 880, cy = 230, cw = 900, ch = 680;
  const kc = inn(lt, 0.4, 0.8, E.outExpo);
  const step = lt < 2.0 ? 0 : lt < 3.8 ? 1 : lt < 6.1 ? 2 : 3;
  const st = [0, 2.0, 3.8, 6.1][step];
  const ks = step === 0 ? 1 : inn(lt, st, 0.5, E.outExpo);
  alpha(ctx, kc, () => at(ctx, (1 - kc) * 120, 0, 1, () => {
    card(ctx, cx, cy, cw, ch, 32, C.white, C.line, 2);
    ctx.save(); rrect(ctx, cx, cy, cw, ch, 32); ctx.clip(); ctx.translate((1 - ks) * 140, 0); ctx.globalAlpha *= ks;
    const x = cx + 60;
    if (step === 0) {
      txt(ctx, 'Kirish', x, cy + 110, { size: 52, weight: 800, color: C.ink, ls: -2 });
      txt(ctx, "Google yoki GitHub akkaunting bilan kir.", x, cy + 160, { size: 24, weight: 500, fam: SANS, color: C.muted });
      [['G', 'Google bilan kirish'], ['', 'GitHub bilan kirish']].forEach(([g, s], i) => {
        const y = cy + 230 + i * 120, hot = i === 0 && lt > 1.5;
        card(ctx, x, y, cw - 120, 92, 46, hot ? C.ink : C.white, C.ink, 2);
        if (g) txt(ctx, g, x + 50, y + 60, { size: 34, weight: 800, fam: SANS, color: hot ? C.white : C.ink, align: 'center' });
        else { ctx.beginPath(); ctx.arc(x + 50, y + 46, 18, 0, 7); ctx.fillStyle = C.ink; ctx.fill(); }
        txt(ctx, s, x + (cw - 120) / 2, y + 56, { size: 26, weight: 600, fam: SANS, color: hot ? C.white : C.ink, align: 'center' });
      });
      txt(ctx, 'Foydalanish shartlari va Maxfiylik siyosati', x, cy + ch - 60, { size: 20, weight: 500, fam: SANS, color: C.muted });
    } else {
      txt(ctx, 'Tanishaylik · ' + step + ' / 3', x, cy + 80, { size: 22, weight: 600, fam: SANS, color: C.red });
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i < step ? C.red : C.line; ctx.fillRect(x + i * 260, cy + 104, 244, 6); }
      if (step === 1) {
        txt(ctx, 'Qanday gaplashasiz?', x, cy + 190, { size: 50, weight: 800, color: C.ink, ls: -2 });
        [['Imo-ishora tilida', 'Kamera imo-ishoralarimni matnga aylantiradi'], ['Ovoz bilan', 'Gapim subtitr bo‘lib boradi']].forEach(([a, b], i) => {
          const y = cy + 250 + i * 150, sel = i === 0 && lt > 3.3;
          card(ctx, x, y, cw - 120, 128, 22, sel ? C.tint : C.white, sel ? C.red : C.line, sel ? 3 : 2);
          txt(ctx, a, x + 36, y + 56, { size: 32, weight: 700, color: C.ink });
          txt(ctx, b, x + 36, y + 96, { size: 21, weight: 500, fam: SANS, color: C.muted });
          ctx.beginPath(); ctx.arc(x + cw - 180, y + 64, 18, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = sel ? C.red : C.border; ctx.stroke();
          if (sel) { ctx.beginPath(); ctx.arc(x + cw - 180, y + 64, 9, 0, 7); ctx.fillStyle = C.red; ctx.fill(); }
        });
      } else if (step === 2) {
        txt(ctx, 'Yoshingiz nechada?', x, cy + 190, { size: 50, weight: 800, color: C.ink, ls: -2 });
        const n = 18 + (lt > 4.6) + (lt > 4.95) + (lt > 5.3);
        const bump = Math.max(0, 1 - Math.min(...[4.6, 4.95, 5.3].map(t => Math.abs(lt - t - 0.06) / 0.15)));
        card(ctx, x, cy + 260, 120, 120, 60, C.white, C.ink, 2); txt(ctx, '−', x + 60, cy + 340, { size: 60, weight: 500, fam: SANS, color: C.ink, align: 'center' });
        txt(ctx, String(n), x + 340, cy + 360 - bump * 10, { size: 140, weight: 900, color: C.ink, align: 'center', ls: -6 });
        card(ctx, x + 560, cy + 260, 120, 120, 60, C.red, null); txt(ctx, '+', x + 620, cy + 342, { size: 64, weight: 500, fam: SANS, color: C.white, align: 'center' });
        txt(ctx, "Buni faqat siz ko'rasiz. Suhbatdoshga ko'rsatilmaydi.", x, cy + 470, { size: 24, weight: 500, fam: SANS, color: C.muted });
      } else {
        txt(ctx, 'Phoenix sizga nima uchun kerak?', x, cy + 190, { size: 46, weight: 800, color: C.ink, ls: -2 });
        const P = ['Kundalik muloqot', "Oila va do'stlar bilan", "Imo-ishora tilini o'rganish", 'Ishda, mijozlar bilan', "O'qishda", 'Boshqa'];
        P.forEach((p, i) => {
          const col = i % 2, row = Math.floor(i / 2), sel = i === 1 && lt > 7.0;
          const xx = x + col * 400, y = cy + 250 + row * 104;
          card(ctx, xx, y, 380, 84, 42, sel ? C.red : C.white, sel ? C.red : C.line, 2);
          txt(ctx, p, xx + 30, y + 52, { size: 23, weight: 600, fam: SANS, color: sel ? C.white : C.ink });
        });
        const saved = lt > 8.0;
        card(ctx, x, cy + ch - 130, 240, 76, 38, saved ? C.ink : C.red, null);
        txt(ctx, saved ? 'Saqlandi' : 'Saqlash', x + (saved ? 140 : 120), cy + ch - 82, { size: 26, weight: 700, fam: SANS, color: C.white, align: 'center' });
        if (saved) check(ctx, x + 50, cy + ch - 92, 1, C.white, inn(lt, 8.0, 0.4));
      }
    }
    ctx.restore();
  }));
  cursor(ctx, lt, [[0.9, 1500, 1000], [1.45, 1300, 510], [2.6, 1300, 510], [3.25, 1500, 560], [4.0, 1500, 560], [4.5, 1560, 570], [6.3, 1560, 570], [6.95, 1300, 630], [7.5, 1300, 630], [7.95, 1050, 820]], [1.5, 3.3, 4.6, 4.95, 5.3, 7.0, 8.0], { hide: 9.2 });
}

// S8 plans + voucher 80-88 (red)
trans(80, 'iris', C.red);
cue(80 + 0.6, 'whoosh'); cue(80 + 0.9, 'pop'); cue(80 + 1.1, 'pop');
for (let i = 0; i < 9; i++) cue(80 + 3.4 + i * 0.12, 'tick', { vol: 0.6 });
cue(80 + 4.7, 'click'); cue(80 + 5.0, 'riser', { dur: 0.5 }); cue(80 + 5.5, 'hit'); cue(80 + 5.55, 'shimmer');
function s8(ctx, lt) {
  bg(ctx, C.red);
  header(ctx, lt, '07', 'Bepul boshlang, Pro bilan davom eting', { color: C.white, red: C.white });
  const k1 = inn(lt, 0.6, 0.7, E.outBack), k2 = inn(lt, 0.8, 0.7, E.outBack);
  const shift = E.inOutQuint(prog(lt, 2.6, 3.3));
  alpha(ctx, clamp(k1 * 2) * (1 - shift * 0.6), () => at(ctx, 120, 260 + (1 - k1) * 80, 1, () => {
    card(ctx, 0, 0, 520, 620, 30, C.white, null);
    txt(ctx, 'Bepul', 48, 90, { size: 44, weight: 800, color: C.ink, ls: -1 });
    txt(ctx, "0 so'm", 48, 200, { size: 90, weight: 900, color: C.ink, ls: -4 });
    txt(ctx, '15', 48, 330, { size: 80, weight: 900, color: C.red, ls: -3 });
    txt(ctx, 'ta urinish', 150, 326, { size: 28, weight: 600, fam: SANS, color: C.ink });
    para(ctx, "Phoenix'ni sinab ko'rish va qisqa suhbatlar uchun.", 48, 420, 420, { size: 24, weight: 500, fam: SANS, color: C.muted });
  }));
  alpha(ctx, clamp(k2 * 2), () => at(ctx, lerp(680, 120, shift * 0), 260 + (1 - k2) * 80, 1, () => {
    card(ctx, 0, 0, 560, 620, 30, C.ink, null);
    txt(ctx, 'Pro', 48, 90, { size: 44, weight: 800, color: C.white, ls: -1 });
    txt(ctx, '39 000', 48, 200, { size: 90, weight: 900, color: C.white, ls: -4 });
    txt(ctx, "so'm / oy", 360, 196, { size: 26, weight: 600, fam: SANS, color: C.darkMuted });
    txt(ctx, '1 000', 48, 330, { size: 80, weight: 900, color: C.dRed, ls: -3 });
    txt(ctx, 'urinish / oy', 270, 326, { size: 28, weight: 600, fam: SANS, color: C.white });
    ['Navbatsiz server', 'Har kungi suhbatlar uchun'].forEach((s, i) => { check(ctx, 66, 430 + i * 60, 0.9, C.dRed, 1); txt(ctx, s, 100, 440 + i * 60, { size: 25, weight: 600, fam: SANS, color: C.white }); });
  }));
  // voucher panel
  const kv = inn(lt, 2.8, 0.7, E.outExpo);
  alpha(ctx, kv, () => at(ctx, 1320 + (1 - kv) * 160, 260, 1, () => {
    card(ctx, 0, 0, 480, 620, 30, C.white, null);
    txt(ctx, 'Voucher', 44, 86, { size: 40, weight: 800, color: C.ink, ls: -1 });
    para(ctx, 'Hamkor tashkilot bergan kod Pro’ni kartasiz ochadi.', 44, 136, 400, { size: 22, weight: 500, fam: SANS, color: C.muted });
    card(ctx, 44, 220, 392, 76, 18, C.sunk, lt > 3.4 ? C.red : C.line, 2);
    const n = Math.floor(clamp((lt - 3.4) / 0.12, 0, 9));
    txt(ctx, '•'.repeat(n), 70, 270, { size: 34, weight: 700, fam: SANS, color: C.ink, ls: 4 });
    const ok = lt > 5.5;
    card(ctx, 44, 320, 392, 76, 38, ok ? C.ink : C.red, null);
    txt(ctx, ok ? 'Pro ochildi' : 'Pro’ni ochish', 240, 368, { size: 26, weight: 700, fam: SANS, color: C.white, align: 'center' });
    // avatar with the red Pro frame
    const ka = inn(lt, 5.5, 0.7, E.outBack);
    alpha(ctx, clamp(ka * 2), () => {
      avatar(ctx, 120, 510, 54 * lerp(0.6, 1, ka), 'A', C.sunk, C.ink, { ring: C.red, ringW: 7, ringK: inn(lt, 5.6, 0.8) });
      pill(ctx, 'Pro', 196, 512, { size: 22, fill: C.red, color: C.white, h: 40, padX: 16 });
      txt(ctx, 'Qizil ramka va Pro belgisi', 196, 568, { size: 18, weight: 500, fam: SANS, color: C.muted });
    });
  }));
  cursor(ctx, lt, [[3.6, 1700, 1000], [4.65, 1560, 618]], [4.7], { hide: 6.4, ring: C.ink });
  alpha(ctx, inn(lt, 6.2, 0.5), () => txt(ctx, "Reja serverda saqlanadi: Pro'ni hech kim o'zi yoqib qo'ya olmaydi.", 120, 960, { size: 24, weight: 600, fam: SANS, color: C.white }));
}

// S9 interface language + theme + history 88-94
trans(88, 'sweepR', C.ink);
[0.5, 1.4, 2.3].forEach(t => cue(88 + t, 'swish')); cue(88 + 3.3, 'click'); cue(88 + 3.4, 'down'); cue(88 + 3.45, 'whoosh');
function s9(ctx, lt) {
  // theme flip: circle grows from the toggle
  const tk = E.inOutQuint(prog(lt, 3.35, 4.2));
  const dark = tk > 0;
  bg(ctx, C.white);
  const tx = 1700, ty = 160;
  if (dark) { ctx.save(); ctx.beginPath(); ctx.arc(tx, ty, tk * 2300, 0, 7); ctx.fillStyle = C.dark; ctx.fill(); ctx.restore(); }
  const draw = (pal) => {
    header(ctx, lt, '08', 'Sizga qulay ko‘rinishda', { color: pal.ink, red: pal.red });
    const hello = [["O'zbekcha", 'Salom'], ['Русский', 'Привет'], ['English', 'Hello']];
    const idx = clamp(Math.floor((lt - 0.5) / 0.9), 0, 2);
    const kk = inn(lt, 0.5 + idx * 0.9, 0.5, E.outExpo);
    ctx.save(); ctx.beginPath(); ctx.rect(100, 260, 1000, 300); ctx.clip();
    txt(ctx, hello[idx][1], 120, 500 + (1 - kk) * 260, { size: 220, weight: 900, color: pal.ink, ls: -10 });
    if (idx > 0 && kk < 1) txt(ctx, hello[idx - 1][1], 120, 500 - kk * 260, { size: 220, weight: 900, color: pal.ink, ls: -10 });
    ctx.restore();
    let x = 124;
    hello.forEach(([n], i) => { x += 14 + pill(ctx, n, x, 610, { size: 22, fill: i === idx ? pal.red : null, stroke: i === idx ? pal.red : pal.border, color: i === idx ? pal.onRed : pal.ink }); });
    txt(ctx, 'Interfeys uch tilda. Yorug‘ va qorong‘i mavzu.', 124, 700, { size: 26, weight: 500, fam: SANS, color: pal.muted });
    // history panel
    const kh = inn(lt, 1.0, 0.7, E.outExpo);
    alpha(ctx, kh, () => at(ctx, 1180 + (1 - kh) * 100, 300, 1, () => {
      txt(ctx, 'Tarix', 0, 0, { size: 36, weight: 800, color: pal.ink, ls: -1 });
      [['Imo-ishoradan', "Men seni yaxshi ko'raman."], ['Nutqdan', 'Albatta, nima kerak?'], ['Imo-ishoradan', 'Salom! Yordam bera olasizmi?']].forEach(([a, b], i) => {
        card(ctx, 0, 40 + i * 140, 620, 120, 20, pal.raised, pal.line, 2);
        txt(ctx, a, 28, 82 + i * 140, { size: 18, weight: 600, fam: SANS, color: pal.red });
        txt(ctx, b, 28, 124 + i * 140, { size: 28, weight: 700, color: pal.ink });
      });
      txt(ctx, "Tarix faqat sizga ko'rinadi", 0, 500, { size: 20, weight: 500, fam: SANS, color: pal.muted });
    }));
    // toggle
    card(ctx, tx - 50, ty - 28, 100, 56, 28, pal === LP ? C.sunk : C.darkRaised, pal.border, 2);
    ctx.beginPath(); ctx.arc(lerp(tx - 22, tx + 22, tk), ty, 20, 0, 7); ctx.fillStyle = pal.red; ctx.fill();
  };
  const LP = { ink: C.ink, red: C.red, onRed: C.white, border: C.border, muted: C.muted, raised: C.white, line: C.line };
  const DP = { ink: C.darkInk, red: C.dRed, onRed: C.dark, border: '#8f7c7b', muted: C.darkMuted, raised: C.darkRaised, line: C.darkLine };
  ctx.save(); if (dark) { ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(tx, ty, tk * 2300, 0, 7, true); ctx.clip('evenodd'); } draw(LP); ctx.restore();
  if (dark) { ctx.save(); ctx.beginPath(); ctx.arc(tx, ty, tk * 2300, 0, 7); ctx.clip(); draw(DP); ctx.restore(); }
  cursor(ctx, lt, [[2.4, 1500, 500], [3.25, 1712, 170]], [3.3], { hide: 4.4, fill: C.white, stroke: C.ink });
}

// S10 apps 94-100
trans(94, 'blinds', C.red);
[1.2, 1.5, 1.8, 2.1].forEach(t => cue(94 + t, 'pop')); cue(94 + 0.5, 'whoosh'); cue(94 + 3.0, 'swish');
function laptop(ctx, x, y, w, h, k) {
  card(ctx, x, y, w, h, 18, C.ink, null);
  card(ctx, x + 16, y + 16, w - 32, h - 32, 8, C.white, null);
  ctx.save(); rrect(ctx, x + 16, y + 16, w - 32, h - 32, 8); ctx.clip();
  // mini site: logo + headline + red story band
  logoMark(ctx, x + 70, y + 70, 40, 1, C.red, 12);
  ctx.fillStyle = C.ink; ctx.fillRect(x + 60, y + 130, (w - 140) * 0.7, 26); ctx.fillRect(x + 60, y + 168, (w - 140) * 0.45, 26);
  ctx.fillStyle = C.red; rrect(ctx, x + 60, y + 220, 160, 40, 20); ctx.fill();
  ctx.fillStyle = C.red; ctx.fillRect(x + 16, y + h - 120 + (1 - k) * 80, w - 32, 120);
  ctx.restore();
  ctx.fillStyle = '#2a1d1c'; rrect(ctx, x - 60, y + h, w + 120, 26, 8); ctx.fill();
}
function s10(ctx, lt) {
  bg(ctx, C.white);
  header(ctx, lt, '09', 'Kompyuterda va telefonda');
  const kl = inn(lt, 0.4, 0.9, E.outExpo);
  alpha(ctx, kl, () => laptop(ctx, 140, 260 + (1 - kl) * 100, 980, 600, inn(lt, 1.0, 0.8)));
  const kp = inn(lt, 0.7, 0.9, E.outExpo);
  alpha(ctx, kp, () => at(ctx, 1200, 330 + (1 - kp) * 120, 1, () => {
    card(ctx, 0, 0, 290, 580, 42, C.ink, null); card(ctx, 14, 14, 262, 552, 30, C.white, null);
    logoMark(ctx, 145, 190, 70, 1, C.red, 12);
    txt(ctx, 'Phoenix', 145, 280, { size: 40, weight: 800, color: C.ink, align: 'center', ls: -1 });
    ctx.fillStyle = C.red; rrect(ctx, 40, 470, 210, 56, 28); ctx.fill();
  }));
  const os = ['Windows', 'macOS', 'Linux', 'Android'];
  os.forEach((s, i) => { const kk = inn(lt, 1.2 + i * 0.3, 0.5, E.outBack); alpha(ctx, clamp(kk * 2), () => pill(ctx, s, 1560, 400 + i * 96 + (1 - kk) * 20, { size: 28, fill: i === 3 ? C.red : C.white, stroke: i === 3 ? C.red : C.ink, color: i === 3 ? C.white : C.ink, h: 68 })); });
  alpha(ctx, inn(lt, 3.0, 0.5), () => {
    txt(ctx, "Kamera, mikrofon va video qo'ng'iroq ilovada ham ishlaydi.", 140, 960, { size: 26, weight: 600, fam: SANS, color: C.ink });
    txt(ctx, "Sayt yangilansa, ilova ham o'zi yangilanadi.", 140, 1000, { size: 26, weight: 500, fam: SANS, color: C.muted });
  });
}

// S11 outro 100-107
trans(100, 'iris', C.white);
cue(100.15, 'boom'); cue(100.5, 'shimmer'); cue(101.6, 'hit'); for (let i = 0; i < 30; i++) cue(102.4 + i * 0.04, 'tick', { vol: 0.3 }); cue(104.0, 'end');
function s11(ctx, lt) {
  bg(ctx, C.white);
  const kk = prog(lt, 0.3, 1.6);
  logoMark(ctx, W / 2 - 390, 470, 190, kk, C.red, 12);
  const kw = E.outQuart(prog(lt, 1.6, 2.3));
  ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - 270, 320, 800, 200); ctx.clip();
  txt(ctx, 'Phoenix', W / 2 - 260, 500 + (1 - kw) * 200, { size: 170, weight: 800, color: C.ink, ls: -7 });
  ctx.restore();
  alpha(ctx, inn(lt, 2.0, 0.6), () => {
    ctx.fillStyle = C.red; ctx.fillRect(W / 2 - 330, 600, 660 * inn(lt, 2.0, 0.9), 5);
  });
  typed(ctx, 'project-pheonix-ruby.vercel.app', W / 2, 700, lt, 2.4, 26, { size: 40, weight: 600, fam: SANS, color: C.ink, align: 'center', caret: C.red, noCaret: lt > 5 });
  alpha(ctx, inn(lt, 3.6, 0.8), () => txt(ctx, 'Imo-ishora tilida gaplashadiganlar va eshitadiganlar uchun bitta ekran.', W / 2, 800, { size: 28, weight: 500, fam: SANS, color: C.muted, align: 'center' }));
  // fade to white at the very end
  alpha(ctx, prog(lt, 6.4, 7.0), () => bg(ctx, C.white));
}

const SCENES = [[0, 6, s0], [6, 14, s1], [14, 30, s2], [30, 40, s3], [40, 54, s4], [54, 62, s5], [62, 70, s6], [70, 80, s7], [80, 88, s8], [88, 94, s9], [94, 100, s10], [100, 107, s11]];
const DURATION = 107;
// music structure for audio.py: sections with intensity 0..1
const MUSIC = { bpm: 120, sections: [[0, 6, 0.25], [6, 14, 0.55], [14, 30, 0.8], [30, 40, 0.6], [40, 54, 0.9], [54, 62, 1.0], [62, 70, 0.7], [70, 80, 0.8], [80, 88, 0.95], [88, 94, 0.7], [94, 100, 0.85], [100, 107, 0.3]] };

window.SCENE = {
  duration: DURATION,
  draw(ctx, t) {
    for (const [a, b, fn] of SCENES) if (t >= a && t < b) { ctx.save(); fn(ctx, t - a, t); ctx.restore(); }
    drawTrans(ctx, t);
  },
};
window.CUES = CUES.sort((a, b) => a.t - b.t);
window.MUSIC = MUSIC;
})();
