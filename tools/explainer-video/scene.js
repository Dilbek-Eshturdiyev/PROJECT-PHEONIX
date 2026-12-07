// Phoenix site explainer, ~44 s, no narration, no music: sound is added later (see CUES, written to out/cues.json).
// Look: Playfair Display + Manrope, cobalt / cream / flame palette, same as the site. Every frame is a pure function of time t.
'use strict';
(() => {
const { W, H, clamp, lerp, prog, E, rnd, txt, measure, rise, rrect, typed } = PX;
const SANS = 'Manrope', SERIF = '"Playfair Display"';
const IT = 'italic 600';   // weight slot that carries the italic style
const C = { cobalt: '#1a3df5', cream: '#f6efe3', ink: '#0a1030', flame: '#ff4a1c', muted: '#4a5072', pale: '#c9d2ff', raised: '#fffaf1', line: '#e2d7c1', navy: '#0a1030' };
const WINGS = ["M45 80Q31.9 51.9 2 60Q26.9 62.7 45 80Z", "M46 74Q39.5 39.7 5 34Q31.1 48.3 46 74Z", "M47 68Q50.9 29.4 20 6Q39.9 34.2 47 68Z", "M55 80Q68.1 51.9 98 60Q73.1 62.7 55 80Z", "M54 74Q60.5 39.7 95 34Q68.9 48.3 54 74Z", "M53 68Q49.1 29.4 80 6Q60.1 34.2 53 68Z"];
const FLAME = "M50 88C32 72 37 46 50 10C63 46 68 72 50 88Z";
const P_W = WINGS.map(d => new Path2D(d)), P_F = new Path2D(FLAME);

// ---------------------------------------------------------------- sound cues (placeholders for the SFX that get added later)
const CUES = [];
const cue = (t, type, note = '') => CUES.push({ t: +t.toFixed(3), type, note });

// ---------------------------------------------------------------- helpers
const fade = (t, a, d = 0.6) => E.outCubic(prog(t, a, a + d));
const alpha = (ctx, a, fn) => { if (a <= 0.001) return; ctx.save(); ctx.globalAlpha *= a; fn(); ctx.restore(); };
const bg = (ctx, col) => { ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); };
function card(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  rrect(ctx, x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function pill(ctx, s, x, y, o = {}) {      // returns width; x is the left edge (or centre with align)
  const size = o.size || 28, padX = o.padX || 26, h = o.h || size * 2.1, wt = o.weight || 700, fam = o.fam || SANS;
  const w = measure(ctx, s, size, wt, fam, o.ls || 0) + padX * 2;
  const x0 = o.align === 'center' ? x - w / 2 : x;
  card(ctx, x0, y - h / 2, w, h, h / 2, o.fill || null, o.stroke || null, 2);
  txt(ctx, s, x0 + padX, y + size * 0.36, { size, weight: wt, fam, color: o.color || C.ink, ls: o.ls });
  return w;
}
function eyebrow(ctx, s, x, y, lt, col) { alpha(ctx, fade(lt, 0.2, 0.6), () => txt(ctx, s, x, y, { size: 26, weight: 800, fam: SANS, color: col, ls: 5 })); }

// the Phoenix mark: the flame rises, the six wings open one by one
function logo(ctx, cx, cy, size, lt, t0, wing, flame) {
  const s = size / 100;
  ctx.save(); ctx.translate(cx - size / 2, cy - size / 2); ctx.scale(s, s);
  P_W.forEach((p, i) => {
    const k = E.outBack(prog(lt, t0 + 0.3 + i * 0.09, t0 + 1.1 + i * 0.09)); if (k <= 0.001) return;
    ctx.save(); ctx.translate(50, 86); ctx.rotate((1 - k) * (i < 3 ? -0.5 : 0.5)); ctx.scale(k, k); ctx.translate(-50, -86);
    ctx.globalAlpha *= clamp(k * 1.4); ctx.fillStyle = wing; ctx.fill(p); ctx.restore();
  });
  const kf = E.outQuart(prog(lt, t0, t0 + 0.95));
  if (kf > 0.001) { ctx.save(); ctx.translate(50, 88); ctx.scale(1, kf); ctx.translate(-50, -88); ctx.fillStyle = flame; ctx.fill(P_F); ctx.restore(); }
  ctx.restore();
}
function brackets(ctx, x, y, w, h, len, k, col, lw = 5) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
  const l = len * k;
  [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([px, py, sx, sy]) => {
    ctx.beginPath(); ctx.moveTo(px, py + sy * l); ctx.lineTo(px, py); ctx.lineTo(px + sx * l, py); ctx.stroke();
  });
  ctx.restore();
}
function slovo(ctx, x, y, w, h, r, lt) {   // real signer (Slovo demo clip, CC BY-SA 4.0), cover-fit in a rounded frame
  const im = window.SLOVO[Math.floor(lt * 30) % 150]; if (!im) return;
  ctx.save(); rrect(ctx, x, y, w, h, r); ctx.clip();
  const k = Math.max(w / im.width, h / im.height); ctx.drawImage(im, x + (w - im.width * k) / 2, y + (h - im.height * k) / 2, im.width * k, im.height * k);
  ctx.restore();
}
function bars(ctx, cx, cy, n, gap, hmax, t, col, on = 1) {
  for (let i = 0; i < n; i++) {
    const a = (0.35 + 0.65 * Math.abs(Math.sin(t * 7 + i * 0.9) * Math.sin(t * 3.1 + i * 0.37))) * on;
    const h = 8 + hmax * a; card(ctx, cx + (i - (n - 1) / 2) * gap - 4, cy - h / 2, 8, h, 4, col);
  }
}

// ---------------------------------------------------------------- scenes (lt = local time)
function sHello(ctx, lt) {                     // cream: "the hand speaks, Phoenix reads"
  bg(ctx, C.cream);
  eyebrow(ctx, 'IMO-ISHORA  →  MATN', 140, 170, lt, C.cobalt);
  rise(ctx, "Qo'l gapiradi.", 140, 400, lt, 0.2, { size: 132, weight: 600, fam: SERIF, color: C.ink, ls: -4, stagger: 0.12, dur: 0.8 });
  rise(ctx, "Phoenix o'qiydi.", 140, 548, lt, 0.8, { size: 132, weight: IT, fam: SERIF, color: C.cobalt, ls: -4, stagger: 0.12, dur: 0.8 });
  alpha(ctx, fade(lt, 1.8, 0.8), () => {
    const lines = ["Kamera qo'lingizni ko'radi,", "har bir imoni so'zga, so'zlarni", "esa to'liq gapga aylantiradi."];
    lines.forEach((l, i) => txt(ctx, l, 140, 690 + i * 52, { size: 38, weight: 500, fam: SANS, color: C.muted }));
  });
  // camera frame with the real signer
  const k = E.outQuart(prog(lt, 0.4, 1.4)), x = 1060, y = 190 + (1 - k) * 80, w = 720, h = 540;
  alpha(ctx, k, () => {
    card(ctx, x - 12, y - 12 + 18, w + 24, h + 24, 44, 'rgba(10,16,48,.12)');
    slovo(ctx, x, y, w, h, 36, lt);
    brackets(ctx, x + 30, y + 30, w - 60, h - 60, 64, E.outQuart(prog(lt, 1.2, 2)), C.cream);
    card(ctx, x + 28, y + 28, 150, 46, 23, 'rgba(10,16,48,.72)');
    ctx.fillStyle = C.flame; ctx.beginPath(); ctx.arc(x + 54, y + 51, 8 + 2 * Math.sin(lt * 6), 0, 7); ctx.fill();
    txt(ctx, 'Kamera', x + 76, y + 59, { size: 24, weight: 700, fam: SANS, color: C.cream });
  });
  // recognised words, with confidence
  [['ПРИВЕТ', '91%'], ['Я', '88%'], ['ВРАЧ', '86%']].forEach(([w1, p], i) => {
    const t0 = 3.0 + i * 0.5, k2 = E.outBack(prog(lt, t0, t0 + 0.6)); if (k2 <= 0) return;
    ctx.save(); ctx.translate(1060 + i * 232 + 100, 830); ctx.scale(k2, k2);
    const tw = measure(ctx, w1, 34, 800, SANS) + measure(ctx, p, 22, 700, SANS) + 64;
    card(ctx, -tw / 2, -36, tw, 72, 36, C.raised, C.line);
    txt(ctx, w1, -tw / 2 + 28, 12, { size: 34, weight: 800, fam: SANS, color: C.ink });
    txt(ctx, p, tw / 2 - 26, 9, { size: 22, weight: 700, fam: SANS, color: C.cobalt, align: 'right' });
    ctx.restore();
  });
  alpha(ctx, fade(lt, 4.6, 0.6), () => txt(ctx, 'namuna · Slovo maʼlumotlar toʼplami (CC BY-SA 4.0)', 1060, 940, { size: 22, weight: 600, fam: SANS, color: C.muted }));
}

function sFlow(ctx, lt) {                      // cobalt: camera -> word -> sentence -> voice
  bg(ctx, C.cobalt);
  eyebrow(ctx, 'QANDAY ISHLAYDI', 140, 170, lt, C.pale);
  const steps = [['Kamera', 'kadrlar serverga ketadi'], ['Soʻz', 'har bir imo taniladi'], ['Gap', "so'zlar gapga qo'shiladi"], ['Ovoz', "tanlangan tilda o'qiladi"]];
  const y = 400, x0 = 220, dx = 493, kl = E.inOutCubic(prog(lt, 0.5, 2.6));
  ctx.save(); ctx.strokeStyle = 'rgba(246,239,227,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + dx * 3 * kl, y); ctx.stroke(); ctx.restore();
  steps.forEach(([a, b], i) => {
    const t0 = 0.7 + i * 0.6, k = E.outBack(prog(lt, t0, t0 + 0.5)), x = x0 + dx * i;
    if (k > 0) { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.fillStyle = i === 3 ? C.flame : C.cream; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill(); ctx.restore(); }
    alpha(ctx, fade(lt, t0 + 0.1, 0.6), () => {
      txt(ctx, String(i + 1).padStart(2, '0'), x, y - 74, { size: 26, weight: 800, fam: SANS, color: C.pale, align: 'center', ls: 3 });
      txt(ctx, a, x, y + 100, { size: 70, weight: 600, fam: SERIF, color: C.cream, align: 'center' });
      txt(ctx, b, x, y + 156, { size: 28, weight: 500, fam: SANS, color: C.pale, align: 'center' });
    });
  });
  alpha(ctx, fade(lt, 3.4, 0.6), () => txt(ctx, 'Я  ГОЛОВА  БОЛИТ', W / 2, 760, { size: 30, weight: 800, fam: SANS, color: C.pale, align: 'center', ls: 8 }));
  typed(ctx, "Boshim og'riyapti.", W / 2, 900, lt, 4.0, 14, { size: 132, weight: IT, fam: SERIF, color: C.cream, align: 'center', caret: C.flame });
  alpha(ctx, fade(lt, 6.2, 0.5), () => bars(ctx, 1640, 880, 9, 22, 80, lt, C.flame));
}

function sChat(ctx, lt) {                      // cream: two people, one conversation
  bg(ctx, C.cream);
  eyebrow(ctx, 'IKKI KISHILIK SUHBAT', 140, 170, lt, C.cobalt);
  rise(ctx, 'Ikki kishi. Bitta suhbat.', 140, 330, lt, 0.2, { size: 112, weight: 600, fam: SERIF, color: C.ink, ls: -3, stagger: 0.1, dur: 0.8 });
  const y = 430, h = 520, w = 740, L = 140, R = 1040;
  const k1 = E.outQuart(prog(lt, 0.7, 1.6)), k2 = E.outQuart(prog(lt, 1.0, 1.9));
  alpha(ctx, k1, () => { slovo(ctx, L, y + (1 - k1) * 60, w, h, 36, lt); card(ctx, L + 26, y + (1 - k1) * 60 + 26, 124, 44, 22, 'rgba(10,16,48,.72)'); txt(ctx, 'Siz', L + 54, y + (1 - k1) * 60 + 56, { size: 24, weight: 700, fam: SANS, color: C.cream }); });
  alpha(ctx, k2, () => {
    const yy = y + (1 - k2) * 60; card(ctx, R, yy, w, h, 36, C.navy);
    ctx.fillStyle = C.cobalt; ctx.beginPath(); ctx.arc(R + w / 2, yy + 190, 84, 0, 7); ctx.fill();
    txt(ctx, 'H', R + w / 2, yy + 220, { size: 84, weight: IT, fam: SERIF, color: C.cream, align: 'center' });
    card(ctx, R + 26, yy + 26, 232, 44, 22, 'rgba(246,239,227,.14)'); txt(ctx, 'Hamsuhbat', R + 54, yy + 56, { size: 24, weight: 700, fam: SANS, color: C.cream });
  });
  // connection
  const kc = prog(lt, 1.6, 2.4); ctx.save(); ctx.setLineDash([10, 14]); ctx.strokeStyle = C.cobalt; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(L + w + 12, y + 150); ctx.lineTo(L + w + 12 + 148 * kc, y + 150); ctx.stroke(); ctx.restore();
  const dot = (lt * 0.9) % 1; if (kc >= 1) { ctx.fillStyle = C.flame; ctx.beginPath(); ctx.arc(L + w + 12 + 148 * dot, y + 150, 10, 0, 7); ctx.fill(); }
  // sign -> subtitle on the right
  const s1 = E.outBack(prog(lt, 2.6, 3.2));
  if (s1 > 0) { ctx.save(); ctx.translate(R + w / 2, y + h - 90); ctx.scale(s1, s1); const tw = 560; card(ctx, -tw / 2, -44, tw, 88, 44, C.cream); typed(ctx, 'Salom! Qalaysiz?', -tw / 2 + 34, 14, lt, 3.2, 14, { size: 40, weight: 700, fam: SANS, color: C.ink, caret: C.cobalt, noCaret: lt > 5 }); ctx.restore(); }
  // answer: voice -> subtitle on the left
  alpha(ctx, fade(lt, 5.2, 0.5), () => bars(ctx, R + w / 2, y + 330, 11, 26, 70, lt, C.cream));
  const s2 = E.outBack(prog(lt, 6.0, 6.6));
  if (s2 > 0) { ctx.save(); ctx.translate(L + w / 2, y + h - 90); ctx.scale(s2, s2); const tw = 520; card(ctx, -tw / 2, -44, tw, 88, 44, C.cobalt); typed(ctx, 'Yaxshi, rahmat!', -tw / 2 + 34, 14, lt, 6.6, 14, { size: 40, weight: 700, fam: SANS, color: C.cream, caret: C.cream, noCaret: lt > 8 }); ctx.restore(); }
}

function sLangs(ctx, lt) {                     // cobalt: 10 sign languages
  bg(ctx, C.cobalt);
  eyebrow(ctx, 'TILLAR', 140, 170, lt, C.pale);
  const k = E.outQuart(prog(lt, 0.2, 1.2));
  alpha(ctx, k, () => txt(ctx, '10', 120, 760 + (1 - k) * 80, { size: 620, weight: IT, fam: SERIF, color: C.cream, ls: -20 }));
  rise(ctx, "ta imo-ishora tili", 140, 900, lt, 0.9, { size: 64, weight: 600, fam: SERIF, color: C.cream, stagger: 0.1, dur: 0.7 });
  const L = [['RSL', 1], ['ASL', 1], ['IPSL', 0], ['CSL', 0], ['BISINDO', 0], ['Libras', 0], ['EthSL', 0], ['LSE', 0], ['ESL', 0], ['PSL', 0]];
  L.forEach(([a, on], i) => {
    const col = i % 2, row = Math.floor(i / 2), t0 = 0.9 + i * 0.12, kk = E.outBack(prog(lt, t0, t0 + 0.5)); if (kk <= 0) return;
    const x = 1010 + col * 400, y = 250 + row * 118;
    ctx.save(); ctx.translate(x + 170, y); ctx.scale(kk, kk);
    card(ctx, -170, -42, 340, 84, 42, on ? C.cream : null, on ? null : 'rgba(246,239,227,.5)');
    txt(ctx, a, -170 + 36, 12, { size: 34, weight: 800, fam: SANS, color: on ? C.ink : C.cream });
    txt(ctx, on ? 'tayyor' : 'tez orada', 170 - 32, 9, { size: 20, weight: 700, fam: SANS, color: on ? C.cobalt : C.pale, align: 'right' });
    ctx.restore();
  });
  const words = ['Rahmat', 'Спасибо', 'Thank you'], wi = Math.min(2, Math.floor(Math.max(0, lt - 3) / 1.3));
  alpha(ctx, fade(lt, 3.0, 0.4), () => {
    txt(ctx, 'NATIJA MATNI', 1010, 880, { size: 22, weight: 800, fam: SANS, color: C.pale, ls: 5 });
    const kk = prog(lt - 3 - wi * 1.3, 0, 0.45);
    ctx.save(); ctx.globalAlpha *= E.outCubic(kk); txt(ctx, words[wi], 1010, 960 + (1 - E.outCubic(kk)) * 24, { size: 84, weight: IT, fam: SERIF, color: C.cream }); ctx.restore();
  });
}

function sEnd(ctx, lt) {                       // cream -> logo and address
  bg(ctx, C.cream);
  logo(ctx, W / 2, 360, 400, lt, 0.2, C.cobalt, C.flame);
  rise(ctx, 'Phoenix', W / 2, 700, lt, 1.0, { size: 200, weight: IT, fam: SERIF, color: C.ink, align: 'center', ls: -8, stagger: 0.1, dur: 0.9 });
  alpha(ctx, fade(lt, 1.9, 0.7), () => txt(ctx, 'IMO-ISHORA  ·  MATN  ·  OVOZ', W / 2, 770, { size: 26, weight: 800, fam: SANS, color: C.muted, align: 'center', ls: 8 }));
  const k = E.outBack(prog(lt, 2.5, 3.2));
  if (k > 0) { ctx.save(); ctx.translate(W / 2, 900); ctx.scale(k, k); pill(ctx, 'project-pheonix-ruby.vercel.app', 0, 0, { size: 36, align: 'center', fill: C.cobalt, color: C.cream, padX: 44 }); ctx.restore(); }
  alpha(ctx, fade(lt, 3.2, 0.6), () => txt(ctx, '15 ta urinish bepul', W / 2, 990, { size: 28, weight: 600, fam: SANS, color: C.muted, align: 'center' }));
}

// ---------------------------------------------------------------- timeline
const T_HELLO = 2.6;
const SCENES = [
  { t0: T_HELLO, t1: 12, draw: sHello },
  { t0: 12, t1: 21, draw: sFlow },
  { t0: 21, t1: 30, draw: sChat },
  { t0: 30, t1: 37, draw: sLangs },
  { t0: 37, t1: 44, draw: sEnd },
];
const DURATION = 44;

// intro: cobalt curtain with the mark drawing itself, then the curtain parts on the first scene
function intro(ctx, t) {
  const kp = E.inOutQuint(prog(t, 2.2, 3.2)), half = W / 2 + 4;
  ctx.save(); ctx.fillStyle = C.cobalt;
  ctx.fillRect(-kp * half, 0, half, H); ctx.fillRect(W / 2 - 4 + kp * half, 0, half, H);
  ctx.fillStyle = 'rgba(5,10,38,.16)'; for (let x = 0; x < W; x += 40) { ctx.fillRect(x - kp * half * (x < W / 2 ? 1 : -1), 0, 2, H); }
  ctx.restore();
  const ko = 1 - E.inCubic(prog(t, 2.0, 2.6));
  if (ko > 0.001) alpha(ctx, ko, () => {
    logo(ctx, W / 2, 420, 300, t, 0.2, C.cream, C.flame);
    rise(ctx, 'Phoenix', W / 2, 700, t, 1.0, { size: 120, weight: IT, fam: SERIF, color: C.cream, align: 'center', ls: -4, stagger: 0.1, dur: 0.8 });
    alpha(ctx, fade(t, 1.5, 0.5), () => txt(ctx, 'IMO-ISHORA  ·  MATN  ·  OVOZ', W / 2, 770, { size: 22, weight: 800, fam: SANS, color: C.pale, align: 'center', ls: 8 }));
  });
}

function draw(ctx, t) {
  let i = SCENES.findIndex(s => t >= s.t0 && t < s.t1); if (i < 0) i = t < T_HELLO ? 0 : SCENES.length - 1;
  const s = SCENES[i], lt = Math.max(0, t - s.t0);
  if (i > 0 && lt < 0.85) {                    // wipe: the next scene is revealed from the bottom, a flame line leads
    const p = SCENES[i - 1]; p.draw(ctx, p.t1 - p.t0 + lt);
    const k = E.inOutQuint(prog(lt, 0, 0.85)), y = H * (1 - k);
    ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, H - y + 1); ctx.clip(); s.draw(ctx, lt); ctx.restore();
    if (k > 0.01 && k < 0.99) { ctx.fillStyle = C.flame; ctx.fillRect(0, y - 3, W, 6); }
  } else s.draw(ctx, lt);
  if (t < T_HELLO + 1.1) intro(ctx, t);
}

// cues: one per visible beat, so the sound can be laid on later
cue(0.2, 'riser', 'logo: alev koʼtariladi'); cue(1.0, 'tick', 'Phoenix soʻzi'); cue(2.3, 'whoosh', 'parda ochiladi'); cue(2.6, 'hit', 'birinchi sahna');
cue(3.4, 'tick', 'sarlavha: Qoʻl gapiradi'); cue(4.0, 'tick', 'sarlavha: Phoenix oʻqiydi'); cue(5.0, 'pop', 'kamera tegi');
cue(5.6, 'pop', 'soʻz 1: ПРИВЕТ'); cue(6.1, 'pop', 'soʻz 2: Я'); cue(6.6, 'pop', 'soʻz 3: ВРАЧ');
cue(12.0, 'whoosh', 'oʻtish'); cue(12.9, 'click', 'qadam 1'); cue(13.5, 'click', 'qadam 2'); cue(14.1, 'click', 'qadam 3'); cue(14.7, 'click', 'qadam 4');
cue(16.0, 'tick', 'gap yoziladi (yozuv tovushi boshi)'); cue(18.2, 'shimmer', 'gap tayyor'); cue(18.2, 'pop', 'ovoz boshlandi');
cue(21.0, 'whoosh', 'oʻtish'); cue(22.0, 'pop', 'chap kamera'); cue(22.3, 'pop', 'oʿng kamera'); cue(22.8, 'click', 'ulanish chizigʻi');
cue(23.8, 'tick', 'Salom! Qalaysiz? yoziladi'); cue(26.2, 'tick', 'ovoz toʻlqini'); cue(27.6, 'tick', 'Yaxshi, rahmat! yoziladi');
cue(30.0, 'whoosh', 'oʻtish'); cue(30.3, 'hit', 'katta 10'); cue(31.0, 'pop', 'til kartalari boshlandi'); cue(33.2, 'tick', 'Rahmat'); cue(34.5, 'tick', 'Спасибо'); cue(35.8, 'tick', 'Thank you');
cue(37.0, 'whoosh', 'oʻtish'); cue(37.4, 'riser', 'logo'); cue(38.4, 'hit', 'Phoenix'); cue(39.5, 'pop', 'sayt manzili'); cue(43.0, 'shimmer', 'yakun');

window.CUES = CUES;
window.SCENE = { duration: DURATION, draw };
})();
