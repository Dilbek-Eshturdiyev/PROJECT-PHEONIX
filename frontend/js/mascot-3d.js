// The Phoenix mascot itself: a small round fire-bird drawn with three.js, built from code (no model file).
// White body, red flame crest and tail, wing feathers that fan out like fingers when it waves.
// In the dark theme the flames light up and embers rise; going back to light it shrinks into ash and is reborn.
// js/mascot.js owns the page side (where the bird sits, flying between places, the speech bubble);
// this module only draws the bird and plays its moves. It loads on demand, so three.js never blocks the page.
import * as THREE from '../vendor/three/three.module.min.js';

export const BOX = 280;            // css size of the canvas; mascot.js scales it with a transform
const CAM_Y = 0.5, VIEW_H = 4.6;   // the camera frames 4.6 world units around y = 0.5
const FEET_Y = -1.16;
/** Where the feet touch the ground, as a fraction of the canvas height from the top. */
export const FEET = 0.5 - (FEET_Y - CAM_Y) / VIEW_H;
/** Where the head is, as a fraction of the canvas (for looking at the pointer and placing the bubble). */
export const HEAD = { x: 0.5, y: 0.5 - (1.05 - CAM_Y) / VIEW_H, top: 0.5 - (2.25 - CAM_Y) / VIEW_H };

const PAL = {
  light: { body: '#ffffff', belly: '#fde4e0', flameA: '#d9241c', flameB: '#ff5a4f', gold: '#f2a33a', cheek: '#ff8a80', rim: 0.9 },
  dark:  { body: '#fff4f0', belly: '#ffd6c8', flameA: '#ff4128', flameB: '#ffc44d', gold: '#ffb43f', cheek: '#ff7466', rim: 2.6 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (cur, to, k, dt) => cur + (to - cur) * (1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOutBack = p => 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2);

/** A flame or feather: a lathe teardrop, flattened, its tip curling sideways. Points along +Y from the origin. */
function flameGeo(len, wid, bend, flat) {
  const pts = [];
  const seg = 30;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const r = wid * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6)), 0.85) * (1 - 0.2 * t);
    pts.push(new THREE.Vector2(Math.max(r, 1e-4), t * len));
  }
  const g = new THREE.LatheGeometry(pts, 18);
  const p = g.attributes.position, n = g.attributes.normal;
  const tt = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / len;
    p.setX(i, p.getX(i) + bend * len * (t * t - 0.45 * Math.sin(Math.PI * t) * (1 - t)));
    p.setZ(i, p.getZ(i) * flat);
    // squash the normal the opposite way so the shading stays right after flattening
    const nx = n.getX(i), ny = n.getY(i) - bend * 2 * t * n.getX(i) * 0.5, nz = n.getZ(i) / flat;
    const l = Math.hypot(nx, ny, nz) || 1;
    n.setXYZ(i, nx / l, ny / l, nz / l);
    tt[i] = t;
  }
  g.setAttribute('t', new THREE.BufferAttribute(tt, 1));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
  return g;
}

/** Soft round shadow texture, drawn once. */
function shadowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(60,10,8,.34)'); g.addColorStop(.6, 'rgba(60,10,8,.12)'); g.addColorStop(1, 'rgba(60,10,8,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const EMBER_MAX = 90;

/**
 * Build the bird on a canvas. Returns null when WebGL is not available.
 * @param {HTMLCanvasElement} canvas
 * @param {{theme: 'light'|'dark', pixelRatio: number}} o
 */
export function createMascot(canvas, o) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch (e) { return null; }
  renderer.setPixelRatio(o.pixelRatio);
  renderer.setSize(BOX, BOX, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const dist = (VIEW_H / 2) / Math.tan(THREE.MathUtils.degToRad(15));
  camera.position.set(0, CAM_Y + 0.35, dist);
  camera.lookAt(0, CAM_Y, 0);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xf0c8c0, 1.7);
  const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(2.6, 4.2, 5);
  const rim = new THREE.DirectionalLight(0xff5a3a, PAL[o.theme].rim); rim.position.set(-3.5, 2.5, -4);
  const fill = new THREE.DirectionalLight(0xffe2d8, 0.5); fill.position.set(-4, 0, 3);
  scene.add(hemi, key, rim, fill);

  // ---------- materials ----------
  const uFire = { value: o.theme === 'dark' ? 1 : 0 };
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...extra });
  const mBody = std(PAL.light.body, { roughness: 0.62, emissive: 0xffffff, emissiveIntensity: 0.26 });
  const mBelly = std(PAL.light.belly, { roughness: 0.7 });
  const mGold = std(PAL.light.gold, { roughness: 0.38, emissive: 0xff8a20, emissiveIntensity: 0 });
  const mEye = std('#1b1112', { roughness: 0.18 });
  const mShine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mCheek = std(PAL.light.cheek, { roughness: 0.8, transparent: true, opacity: 0.55 });
  const mFlame = std(0xffffff, { vertexColors: true, roughness: 0.42 });
  // flames glow with their own colour as the fire value rises
  mFlame.onBeforeCompile = sh => {
    sh.uniforms.uFire = uFire;
    sh.fragmentShader = 'uniform float uFire;\n' + sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * uFire * 0.55;');
  };

  const flames = []; // { geo, kind: 'flame' | 'wing' }
  const addFlame = (parent, len, wid, bend, flat, kind = 'flame') => {
    const geo = flameGeo(len, wid, bend, flat);
    flames.push({ geo, kind });
    const m = new THREE.Mesh(geo, mFlame);
    parent.add(m);
    return m;
  };

  // ---------- the bird ----------
  const root = new THREE.Group();          // hops, flight lean, rebirth scale
  const body = new THREE.Group();          // turns toward the pointer a little
  root.add(body); scene.add(root);

  const sphere = (r, mat, w = 40, h = 28) => new THREE.Mesh(new THREE.SphereGeometry(r, w, h), mat);

  const torso = sphere(0.9, mBody, 48, 32); torso.scale.set(1, 1.06, 0.95); torso.position.y = -0.2; body.add(torso);
  const collar = sphere(0.66, mBody); collar.scale.set(1, 0.8, 0.92); collar.position.y = 0.42; body.add(collar);
  const belly = sphere(0.62, mBelly); belly.scale.set(1, 1.08, 0.55); belly.position.set(0, -0.36, 0.56); body.add(belly);

  // head
  const neck = new THREE.Group(); neck.position.set(0, 0.46, 0.06); body.add(neck);
  const HC = new THREE.Vector3(0, 0.3, 0), HR = 0.7;
  const head = sphere(HR, mBody, 48, 32); head.position.copy(HC); neck.add(head);
  const onHead = (x, y, z, inset = 0) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(HR - inset).add(HC);
  const Z = new THREE.Vector3(0, 0, 1);

  const eyes = [];
  for (const s of [-1, 1]) {
    const dir = new THREE.Vector3(s * 0.37, 0.12, 0.92).normalize();
    const g = new THREE.Group();
    g.position.copy(onHead(dir.x, dir.y, dir.z, 0.035));
    g.quaternion.setFromUnitVectors(Z, dir);
    const eye = sphere(0.118, mEye, 24, 16); eye.scale.set(1, 1.18, 0.62); g.add(eye);
    const shine = sphere(0.036, mShine, 12, 8); shine.position.set(0.04, 0.055, 0.06); g.add(shine);
    const shine2 = sphere(0.016, mShine, 8, 6); shine2.position.set(-0.04 * s, -0.04, 0.065); g.add(shine2);
    neck.add(g); eyes.push(g);
    const cheek = sphere(0.1, mCheek, 16, 10);
    const cd = new THREE.Vector3(s * 0.62, -0.16, 0.77).normalize();
    cheek.position.copy(onHead(cd.x, cd.y, cd.z, 0.012));
    cheek.quaternion.setFromUnitVectors(Z, cd);
    cheek.scale.set(1.35, 0.8, 0.25);
    neck.add(cheek);
  }

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 24), mGold);
  beak.rotation.x = Math.PI / 2 + 0.32; beak.scale.set(1, 1, 0.78);
  beak.position.copy(onHead(0, -0.02, 1, 0.02)).add(new THREE.Vector3(0, -0.03, 0.12));
  neck.add(beak);

  // crest: three flames on top of the head, the middle one tallest
  const crest = new THREE.Group(); crest.position.set(0, HC.y + HR - 0.12, -0.1); crest.rotation.x = -0.42; neck.add(crest);
  const crestBits = [[-0.95, 0.5, -0.3, 0.12], [-0.45, 0.78, -0.22, 0.15], [0.05, 1.02, 0.12, 0.17], [0.52, 0.74, 0.26, 0.15], [0.98, 0.46, 0.3, 0.12]].map(([rz, len, bend, wid], i) => {
    const pv = new THREE.Group(); pv.rotation.z = rz; pv.rotation.x = -Math.abs(rz) * 0.25; crest.add(pv);
    addFlame(pv, len, wid, bend, 0.62);
    return { pv, rz, i };
  });

  // wings: three feathers each, fanned like fingers, resting along the sides
  const wings = [-1, 1].map(s => {
    const w = new THREE.Group(); w.position.set(s * 0.84, 0.05, 0.02); body.add(w);
    const fan = new THREE.Group(); fan.rotation.y = s * Math.PI / 2; w.add(fan);
    [[1.08, 0.23, -0.12], [0.92, 0.21, 0.3], [0.74, 0.19, 0.7]].forEach(([len, wid, a]) => {
      const pv = new THREE.Group(); pv.rotation.z = Math.PI - a * s; fan.add(pv);
      addFlame(pv, len, wid, -0.1 * s, 0.38, 'wing');
    });
    return { w, fan, s };
  });

  // tail: long flames sweeping up behind the body, peeking out at the sides
  const tail = new THREE.Group(); tail.position.set(0, -0.55, -0.5); body.add(tail);
  const Y = new THREE.Vector3(0, 1, 0);
  // each feather: direction of the tip (x is mirrored), length, sideways curl
  const tailBits = [];
  [[1.0, 0.36, -0.5, 1.15, 0.5, 0.34], [0.62, 0.8, -0.55, 1.5, 0.42, 0.32], [0.24, 1, -0.4, 1.85, 0.24, 0.26]].forEach(([dx, dy, dz, len, bend, wid]) => {
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      // tip along d, flat face turned toward the viewer so the curl reads from the front
      const d = new THREE.Vector3(dx * s, dy, dz).normalize();
      const fz = new THREE.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize();
      const fx = new THREE.Vector3().crossVectors(d, fz);
      pv.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fx, d, fz));
      pv.userData.q = pv.quaternion.clone();
      tail.add(pv);
      addFlame(pv, len, wid, bend * s, 0.62);
      tailBits.push({ pv, i: tailBits.length });
    }
  });

  // feet
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(s * 0.3, FEET_Y + 0.05, 0.22); body.add(f);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.14, 4, 10), mGold); leg.position.y = 0.1; f.add(leg);
    for (const a of [-0.45, 0, 0.45]) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.13, 4, 10), mGold);
      toe.rotation.order = 'YXZ'; toe.rotation.y = a + s * 0.12; toe.rotation.x = Math.PI / 2;
      toe.position.set(Math.sin(a + s * 0.12) * 0.09, 0, Math.cos(a + s * 0.12) * 0.09);
      f.add(toe);
    }
  }

  // ground shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, FEET_Y, 0.15); scene.add(shadow);

  // ---------- embers ----------
  const eg = new THREE.BufferGeometry();
  const ePos = new Float32Array(EMBER_MAX * 3), eLife = new Float32Array(EMBER_MAX), eSize = new Float32Array(EMBER_MAX), eCol = new Float32Array(EMBER_MAX * 3);
  const eVel = new Float32Array(EMBER_MAX * 3), eDecay = new Float32Array(EMBER_MAX);
  eg.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  eg.setAttribute('aLife', new THREE.BufferAttribute(eLife, 1));
  eg.setAttribute('aSize', new THREE.BufferAttribute(eSize, 1));
  eg.setAttribute('aColor', new THREE.BufferAttribute(eCol, 3));
  const uPx = { value: BOX * o.pixelRatio * 0.5 };
  const emberMat = new THREE.ShaderMaterial({
    uniforms: { uPx },
    transparent: true, depthWrite: false,
    vertexShader: `attribute float aLife; attribute float aSize; attribute vec3 aColor; varying float vL; varying vec3 vC; uniform float uPx;
      void main(){ vL=aLife; vC=aColor; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv;
      gl_PointSize = aLife > 0.0 ? aSize * uPx * (0.45 + 0.55 * aLife) / -mv.z : 0.0; }`,
    fragmentShader: `varying float vL; varying vec3 vC;
      void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.1,d)*min(1.0,vL*1.6); if(a<0.02) discard;
      vec3 c = mix(vC, vec3(1.0,0.97,0.88), smoothstep(0.25,0.0,d)*0.6); gl_FragColor=vec4(c,a); }`,
  });
  const embers = new THREE.Points(eg, emberMat); embers.frustumCulled = false; scene.add(embers);
  let eNext = 0;
  const tmpV = new THREE.Vector3(), tmpC = new THREE.Color();
  function spawn(at, vx, vy, vz, size, color, decay) {
    const i = eNext; eNext = (eNext + 1) % EMBER_MAX;
    ePos[i * 3] = at.x; ePos[i * 3 + 1] = at.y; ePos[i * 3 + 2] = at.z;
    eVel[i * 3] = vx; eVel[i * 3 + 1] = vy; eVel[i * 3 + 2] = vz;
    eLife[i] = 1; eSize[i] = size; eDecay[i] = decay;
    tmpC.set(color); eCol[i * 3] = tmpC.r; eCol[i * 3 + 1] = tmpC.g; eCol[i * 3 + 2] = tmpC.b;
  }
  const SPARK = { light: ['#d9241c', '#ff5a4f', '#f2a33a', '#ff8a80'], dark: ['#ffd27a', '#ff8a3a', '#ff5a2a', '#ffc44d'] };
  const pick = a => a[(Math.random() * a.length) | 0];
  function burst(n, from, spread, palette, up = 1.6) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * spread;
      spawn(from, Math.cos(a) * sp, up * (0.4 + Math.random()) , Math.sin(a) * sp * 0.6, 0.09 + Math.random() * 0.1, pick(palette), 0.7 + Math.random() * 0.6);
    }
  }

  // ---------- colours ----------
  let mix = uFire.value; // 0 light palette, 1 dark palette
  const cA = new THREE.Color(), cB = new THREE.Color(), cW = new THREE.Color('#ffffff');
  const L = k => new THREE.Color(PAL.light[k]), D = k => new THREE.Color(PAL.dark[k]);
  const lerpC = k => new THREE.Color().lerpColors(L(k), D(k), mix);
  function paint() {
    mBody.color.copy(lerpC('body'));
    mBelly.color.copy(lerpC('belly'));
    mGold.color.copy(lerpC('gold')); mGold.emissiveIntensity = 0.25 * mix;
    mCheek.color.copy(lerpC('cheek'));
    cA.copy(lerpC('flameA')); cB.copy(lerpC('flameB'));
    rim.intensity = PAL.light.rim + (PAL.dark.rim - PAL.light.rim) * mix;
    for (const { geo, kind } of flames) {
      const t = geo.attributes.t.array, c = geo.attributes.color;
      for (let i = 0; i < t.length; i++) {
        if (kind === 'wing') {
          const k = smooth(0.28, 0.72, t[i]);
          tmpC.lerpColors(cW, cA, k); if (t[i] > 0.85) tmpC.lerp(cB, smooth(0.85, 1, t[i]) * 0.7);
        } else tmpC.lerpColors(cA, cB, smooth(0.25, 1, t[i]));
        c.setXYZ(i, tmpC.r, tmpC.g, tmpC.b);
      }
      c.needsUpdate = true;
    }
  }
  paint();

  // ---------- behaviour state ----------
  const st = {
    t: 0,
    look: { x: 0, y: 0 }, lookNow: { x: 0, y: 0 }, facing: 1, faceNow: 1,
    blinkAt: 1.5 + Math.random() * 2, blink: 0,
    hop: -1, wave: -1, ruffle: -1, ignite: -1, reborn: -1,
    flyX: 0, flyY: 0, flying: 0,
    themeTo: o.theme, ruffleAt: 9 + Math.random() * 6,
  };

  function update(dt) {
    st.t += dt; const t = st.t;

    // where to look (mascot.js gives -1..1)
    st.lookNow.x = damp(st.lookNow.x, st.look.x, 6, dt);
    st.lookNow.y = damp(st.lookNow.y, st.look.y, 6, dt);
    neck.rotation.y = st.lookNow.x * 0.72;
    neck.rotation.x = st.lookNow.y * 0.38;
    neck.rotation.z = -st.lookNow.x * 0.1 + Math.sin(t * 0.7) * 0.04;
    st.faceNow = damp(st.faceNow, st.facing, 2.5, dt);
    body.rotation.y = st.lookNow.x * 0.28 + st.faceNow * 0.3;

    // breathing
    const br = Math.sin(t * 2.3);
    torso.scale.y = 1.06 + br * 0.012; neck.position.y = 0.46 + br * 0.012;

    // blinking
    if (t > st.blinkAt) { st.blink = 0.0001; st.blinkAt = t + 2.2 + Math.random() * 3.6; if (Math.random() < 0.2) st.blinkAt = t + 0.28; }
    if (st.blink > 0) { st.blink += dt / 0.16; if (st.blink >= 1) st.blink = 0; }
    const lid = st.blink > 0 ? 1 - Math.sin(st.blink * Math.PI) * 0.9 : 1;
    eyes.forEach(e => { e.scale.y = lid; });

    // crest and tail sway like flames
    const fire = uFire.value;
    crestBits.forEach(({ pv, rz, i }) => {
      pv.rotation.z = rz + Math.sin(t * (3.1 + i * 0.7) + i * 1.7) * (0.05 + fire * 0.05);
      const s = 1 + Math.sin(t * (5 + i) + i) * 0.03 * (1 + fire * 2);
      pv.scale.set(1, s, 1);
    });
    tailBits.forEach(({ pv, i }) => {
      pv.quaternion.copy(pv.userData.q);
      pv.rotateZ(Math.sin(t * 2.1 + i * 1.3) * (0.05 + fire * 0.04));
      pv.rotateX(Math.sin(t * 1.5 + i * 0.9) * 0.05);
    });

    // wings: rest, flap when flying, wave on greeting, ruffle now and then
    const flyAmp = st.flying;
    let flap = flyAmp > 0.02 ? (Math.sin(t * 19) * 0.5 + 0.5) * 1.5 * flyAmp : 0;
    let waveR = 0, waveFan = 0;
    if (st.wave >= 0) {
      st.wave += dt / 2.0;
      const p = st.wave, up = smooth(0, 0.18, p) * (1 - smooth(0.82, 1, p));
      waveR = up * (2.6 + Math.sin(p * Math.PI * 9) * 0.3);
      waveFan = up;
      if (p >= 1) st.wave = -1;
    }
    if (t > st.ruffleAt && st.wave < 0 && st.hop < 0) { st.ruffle = 0; st.ruffleAt = t + 10 + Math.random() * 8; }
    let ruffle = 0;
    if (st.ruffle >= 0) { st.ruffle += dt / 0.7; ruffle = Math.sin(st.ruffle * Math.PI * 3) * (1 - st.ruffle) * 0.35; if (st.ruffle >= 1) st.ruffle = -1; }
    if (st.hop >= 0) flap = Math.max(flap, Math.sin(clamp(st.hop, 0, 1) * Math.PI * 4) * 0.6 + 0.6);
    wings.forEach(({ w, fan, s }) => {
      const base = 0.2 + ruffle * 0.5 + Math.abs(ruffle) * 0.2;
      const own = s > 0 ? waveR : 0;
      w.rotation.z = s * (base + flap + own);
      w.rotation.x = 0.12 - flap * 0.25 + own * 0.3;
      // when waving, the feathers spread like an open hand
      fan.children.forEach((pv, k) => { pv.rotation.z = Math.PI - [-0.12, 0.3, 0.7][k] * s * (1 + (s > 0 ? waveFan * 0.55 : 0)); });
    });

    // hop on tap
    let y = 0, sq = 1;
    if (st.hop >= 0) {
      st.hop += dt / 0.62;
      const p = st.hop;
      if (p < 0.15) sq = 1 - Math.sin(p / 0.15 * Math.PI) * 0.1;
      else if (p < 1) y = Math.sin((p - 0.15) / 0.85 * Math.PI) * 0.42;
      if (p >= 1) st.hop = -1;
    }
    // flight lean
    root.rotation.z = damp(root.rotation.z, clamp(-st.flyX * 0.5, -0.5, 0.5), 8, dt);
    root.rotation.x = damp(root.rotation.x, clamp(st.flyY * 0.3, -0.3, 0.3) + flyAmp * 0.15, 8, dt);
    y += flyAmp * (0.15 + Math.sin(t * 19) * 0.06);

    // theme: fire level follows the theme, rebirth shrinks into ash and grows back
    const toFire = st.themeTo === 'dark' ? 1 : 0;
    let scale = 1;
    if (st.reborn >= 0) {
      st.reborn += dt / 1.25;
      const p = st.reborn;
      if (p < 0.28) scale = 1 - smooth(0, 0.28, p) * 0.94;
      else scale = 0.06 + 0.94 * easeOutBack(clamp((p - 0.36) / 0.64, 0, 1));
      if (p > 0.28 && mix > 0) { mix = 0; paint(); }
      if (p >= 1) st.reborn = -1;
      uFire.value = damp(uFire.value, toFire, 5, dt);
    } else {
      const k = st.themeTo === 'dark' ? 2.4 : 4;
      const before = mix;
      mix = damp(mix, toFire, k, dt); if (Math.abs(mix - toFire) < 0.002) mix = toFire;
      if (mix !== before) paint();
      uFire.value = damp(uFire.value, toFire, k, dt);
    }
    if (st.ignite >= 0) {
      st.ignite += dt / 0.9;
      const pulse = Math.sin(clamp(st.ignite, 0, 1) * Math.PI) * 0.35;
      crest.scale.setScalar(1 + pulse); tail.scale.setScalar(1 + pulse * 0.6);
      if (st.ignite >= 1) { st.ignite = -1; crest.scale.setScalar(1); tail.scale.setScalar(1); }
    }
    root.position.y = y;
    root.scale.set(scale * (2 - sq) ** 0.5, scale * sq, scale * (2 - sq) ** 0.5);
    shadow.material.opacity = clamp(1 - y * 1.4, 0.2, 1) * scale;
    shadow.scale.setScalar(1 - y * 0.4);

    // embers: rise from the crest and tail while the bird is on fire
    if (uFire.value > 0.3 && Math.random() < dt * 14 * uFire.value) {
      const src = Math.random() < 0.55 ? crestBits[(Math.random() * 5) | 0].pv : tailBits[(Math.random() * tailBits.length) | 0].pv;
      src.localToWorld(tmpV.set((Math.random() - 0.5) * 0.1, 0.5 + Math.random() * 0.35, 0));
      spawn(tmpV, (Math.random() - 0.5) * 0.3, 0.7 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2, 0.06 + Math.random() * 0.07, pick(SPARK.dark), 0.55 + Math.random() * 0.4);
    }
    for (let i = 0; i < EMBER_MAX; i++) {
      if (eLife[i] <= 0) continue;
      eLife[i] -= dt * eDecay[i];
      if (eLife[i] <= 0) { eLife[i] = 0; continue; }
      eVel[i * 3 + 1] -= dt * 0.25; // a little drag back down
      eVel[i * 3] += Math.sin(t * 3 + i) * dt * 0.4;
      ePos[i * 3] += eVel[i * 3] * dt; ePos[i * 3 + 1] += eVel[i * 3 + 1] * dt; ePos[i * 3 + 2] += eVel[i * 3 + 2] * dt;
    }
    eg.attributes.position.needsUpdate = true; eg.attributes.aLife.needsUpdate = true;
    eg.attributes.aSize.needsUpdate = true; eg.attributes.aColor.needsUpdate = true;
  }

  const crestTop = () => crest.localToWorld(new THREE.Vector3(0, 0.6, 0));

  return {
    /** Advance the animation by dt seconds and draw. */
    frame(dt) { update(Math.min(dt, 0.05)); renderer.render(scene, camera); },
    render() { renderer.render(scene, camera); },
    /** Pointer direction relative to the head, each -1..1 (y down). */
    lookAt(x, y) { st.look.x = clamp(x, -1, 1); st.look.y = clamp(y, -1, 1); },
    /** Flight: amount 0..1 and travel direction (for lean). */
    /** Turn the body a little to one side: -1 left, 1 right (toward the page content). */
    face(f) { st.facing = clamp(f, -1, 1); },
    fly(amount, dx, dy) { st.flying = amount; st.flyX = dx; st.flyY = dy; },
    hop() { st.hop = 0; burst(14, crestTop(), 1.2, SPARK[st.themeTo]); },
    wave() { st.wave = 0; },
    get busy() { return st.wave >= 0 || st.hop >= 0 || st.reborn >= 0 || st.ignite >= 0 || st.ruffle >= 0 || st.blink > 0; },
    /** Theme changed. animate=false jumps straight to it. */
    setTheme(theme, animate) {
      if (theme === st.themeTo) return;
      st.themeTo = theme;
      if (!animate) { mix = uFire.value = theme === 'dark' ? 1 : 0; paint(); return; }
      if (theme === 'dark') {
        st.ignite = 0;
        burst(26, crestTop(), 1.4, SPARK.dark, 2.2);
      } else {
        st.reborn = 0;
        const c = new THREE.Vector3(0, 0, 0);
        for (let k = 0; k < 24; k++) spawn(c.set((Math.random() - 0.5) * 1.4, Math.random() * 2 - 0.6, 0.3), (Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 0.8, 0, 0.08 + Math.random() * 0.08, k % 3 ? '#8a7a78' : '#ffb43f', 0.8 + Math.random() * 0.5);
      }
    },
    setPixelRatio(pr) { renderer.setPixelRatio(pr); renderer.setSize(BOX, BOX, false); uPx.value = BOX * pr * 0.5; },
    dispose() { renderer.dispose(); renderer.forceContextLoss?.(); },
  };
}
