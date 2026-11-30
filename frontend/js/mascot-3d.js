// The Phoenix mascot itself: a folded-paper fire-bird drawn with three.js, built from code (no model file).
// Faceted red back and head, white chest and face, ink eyes, beak and legs. Its wings are the four arcs of the
// Phoenix mark: folded they are two paper blades; when it greets you they open into the mark itself.
// In the dark theme the red glows and embers rise from the crest; back to light it shrinks into ash and is reborn.
// js/mascot.js owns the page side (where the bird sits, flying between places, the speech bubble);
// this module only draws the bird and plays its moves. It loads on demand, so three.js never blocks the page.
import * as THREE from '../vendor/three/three.module.min.js';

export const BOX = 280;            // css size of the canvas; mascot.js scales it with a transform
const CAM_Y = 0.36, VIEW_H = 3.85; // the camera frames 3.85 world units around y = 0.36
const FEET_Y = -1.16;
/** Where the feet touch the ground, as a fraction of the canvas height from the top. */
export const FEET = 0.5 - (FEET_Y - CAM_Y) / VIEW_H;
/** Where the head is, as a fraction of the canvas (for looking at the pointer and placing the bubble). */
export const HEAD = { x: 0.5, y: 0.5 - (0.8 - CAM_Y) / VIEW_H, top: 0.5 - (1.85 - CAM_Y) / VIEW_H };

const PAL = {
  light: { body: '#ffffff', red: '#d9241c', rim: 0.8 },
  dark:  { body: '#f7ece9', red: '#ff4a36', rim: 2.4 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (cur, to, k, dt) => cur + (to - cur) * (1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOutBack = p => 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2);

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
  // matte paper for the body, the brand red for everything that is the logo, ink for the details
  const uFire = { value: o.theme === 'dark' ? 1 : 0 };
  const mPaper = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.8, flatShading: true });
  const twoTone = []; // faceted meshes coloured per facet: red back, white chest and face
  function facetColors(geo, isWhite) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, white = new Uint8Array(p.count);
    const a = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      a.set(0, 0, 0); nn.set(0, 0, 0);
      for (let k = 0; k < 3; k++) { a.x += p.getX(i + k) / 3; a.y += p.getY(i + k) / 3; a.z += p.getZ(i + k) / 3; nn.x += n.getX(i + k); nn.y += n.getY(i + k); nn.z += n.getZ(i + k); }
      nn.normalize();
      const w = isWhite(a, nn) ? 1 : 0;
      white[i] = white[i + 1] = white[i + 2] = w;
    }
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
    twoTone.push({ g, white });
    return g;
  }
  const mRed = new THREE.MeshStandardMaterial({ color: PAL.light.red, roughness: 0.5, emissive: PAL.light.red, emissiveIntensity: 0.06 });
  const mRedFacet = mRed.clone(); mRedFacet.flatShading = true;
  const mInk = new THREE.MeshStandardMaterial({ color: '#1b1112', roughness: 0.4, flatShading: true });

  // ---------- the bird ----------
  const root = new THREE.Group();          // hops, flight lean, rebirth scale
  const body = new THREE.Group();          // turns toward the pointer a little
  root.add(body); scene.add(root);

  // body: a folded-paper teardrop, seven facets around
  const prof = [[0, -1.02], [0.36, -0.96], [0.6, -0.64], [0.64, -0.2], [0.5, 0.22], [0.3, 0.5], [0, 0.64]].map(([r, y]) => new THREE.Vector2(r, y));
  const torsoGeo = new THREE.LatheGeometry(prof, 8);
  torsoGeo.rotateY(Math.PI / 8); torsoGeo.scale(1, 1, 0.92);
  const torso = new THREE.Mesh(facetColors(torsoGeo, (c, n) => n.z > 0.3 && c.y < 0.42), mPaper);
  torso.rotation.x = 0.38; torso.position.z = 0.02;
  body.add(torso);

  // head
  const neck = new THREE.Group(); neck.position.set(0, 0.36, 0.34); body.add(neck);
  const HC = new THREE.Vector3(0, 0.38, 0.02), HR = 0.4;
  const headGeo = new THREE.IcosahedronGeometry(HR, 1);
  const head = new THREE.Mesh(facetColors(headGeo, (c, n) => n.z > 0.5 && n.y < 0.55), mPaper); head.position.copy(HC); head.scale.set(1, 0.96, 1.08); neck.add(head);
  const onHead = (x, y, z, out = 0) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(HR + out).add(HC);
  const Z = new THREE.Vector3(0, 0, 1);

  // eyes: two ink almonds with a slight slant, no cartoon shine
  const eyes = [];
  for (const s of [-1, 1]) {
    const dir = new THREE.Vector3(s * 0.62, 0.18, 0.76).normalize();
    const g = new THREE.Group();
    g.position.copy(onHead(dir.x, dir.y, dir.z, -0.01));
    g.quaternion.setFromUnitVectors(Z, dir);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), mInk);
    eye.scale.set(1, 1.12, 0.5); g.add(eye);
    neck.add(g); eyes.push(g);
  }
  // beak: a sharp four-sided ink point with a small hook
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 4), mInk);
  beak.rotation.x = Math.PI / 2 + 0.28; beak.rotation.y = Math.PI / 4; beak.scale.set(1, 1, 0.75);
  beak.position.copy(onHead(0, -0.08, 1, 0.12));
  neck.add(beak);

  // crest: three red blades swept back
  const crest = new THREE.Group(); crest.position.set(0, HC.y + HR * 0.82, -0.08); crest.rotation.x = -0.75; neck.add(crest);
  const crestBits = [[-0.42, 0.5], [0, 0.74], [0.42, 0.5]].map(([rz, len], i) => {
    const pv = new THREE.Group(); pv.rotation.z = rz; crest.add(pv);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.085, len, 3), mRedFacet);
    blade.position.y = len / 2; blade.scale.set(1, 1, 0.42); pv.add(blade);
    return { pv, rz, i };
  });

  // wings: the four arcs of the Phoenix mark. At rest they fold back along the body; raised, the bird IS the logo.
  const S = 0.028;                          // logo units (the 96 x 76 mark) to world units
  const LOGO = new THREE.Vector3(0, -1.08, -0.3); // where the bottom middle of the mark sits in the raised pose
  function arcBand(R, a0, a1) {
    const w = 12 * S, sh = new THREE.Shape();
    sh.absarc(0, 0, R * S + w / 2, a0, a1, false);
    sh.absarc(0, 0, R * S - w / 2, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.014, bevelSegments: 2, curveSegments: 48 });
    g.translate(0, 0, -0.05);
    return g;
  }
  const wings = [-1, 1].map(s => {
    // shoulder pivot; the arcs inside are placed so that rotation 0 reproduces the mark exactly
    const pivot = new THREE.Vector3(s * 0.42, 0.3, LOGO.z);
    const w = new THREE.Group(); w.position.copy(pivot); body.add(w);
    // left wing = the two arcs centred on the mark's bottom-left corner, right wing = bottom-right corner
    const cx = LOGO.x + s * 48 * S, cy = LOGO.y;
    const a0 = s < 0 ? 0 : Math.PI / 2, a1 = s < 0 ? Math.PI / 2 : Math.PI;
    for (const [R, dz] of [[46, 0.012], [76, -0.012]]) {
      const m = new THREE.Mesh(arcBand(R, a0, a1), mRed);
      m.position.set(cx - pivot.x, cy - pivot.y, dz);
      w.add(m);
    }
    // the folded wing: one red paper blade along the side. It hands over to the arcs when the wings open.
    const fw = new THREE.Group(); fw.position.set(s * 0.56, 0.12, -0.02); body.add(fw);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.05, 4), mRedFacet);
    blade.rotation.z = Math.PI; blade.rotation.y = Math.PI / 4; blade.scale.set(1, 1, 0.3);
    blade.position.y = -0.48; fw.add(blade);
    return { w, fw, s };
  });

  // tail: three short red blades pointing back and down
  const tail = new THREE.Group(); tail.position.set(0, -0.5, -0.5); tail.rotation.x = -2.25; body.add(tail);
  const tailBits = [[-0.32, 0.95], [0, 1.25], [0.32, 0.95]].map(([rz, len], i) => {
    const pv = new THREE.Group(); pv.rotation.z = rz; tail.add(pv);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.11, len, 3), mRedFacet);
    blade.position.y = len / 2; blade.scale.set(1, 1, 0.42); pv.add(blade);
    return { pv, i, s: Math.sign(rz) };
  });

  // legs: thin ink lines with three toes, like a drawn bird
  for (const s of [-1, 1]) {
    const f = new THREE.Group(); f.position.set(s * 0.22, FEET_Y, 0.12); body.add(f);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 6), mInk); leg.position.y = 0.15; f.add(leg);
    for (const a of [-0.55, 0, 0.55]) {
      const toe = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.2), mInk);
      toe.rotation.y = a; toe.position.set(Math.sin(a) * 0.09, 0.015, Math.cos(a) * 0.09); f.add(toe);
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
  const L = k => new THREE.Color(PAL.light[k]), D = k => new THREE.Color(PAL.dark[k]);
  const lerpC = k => new THREE.Color().lerpColors(L(k), D(k), mix);
  function paint() {
    const red = lerpC('red'), paper = lerpC('body');
    for (const { g, white } of twoTone) {
      const c = g.attributes.color;
      for (let i = 0; i < white.length; i++) { const k = white[i] ? paper : red; c.setXYZ(i, k.r, k.g, k.b); }
      c.needsUpdate = true;
    }
    for (const m of [mRed, mRedFacet]) { m.color.copy(red); m.emissive.copy(red); m.emissiveIntensity = 0.06 + 0.5 * uFire.value; }
    rim.intensity = PAL.light.rim + (PAL.dark.rim - PAL.light.rim) * mix;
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
    body.rotation.y = st.lookNow.x * 0.28 + st.faceNow * 0.55;

    // breathing
    const br = Math.sin(t * 2.3);
    torso.scale.y = 1 + br * 0.012; neck.position.y = 0.36 + br * 0.012;

    // blinking
    if (t > st.blinkAt) { st.blink = 0.0001; st.blinkAt = t + 2.2 + Math.random() * 3.6; if (Math.random() < 0.2) st.blinkAt = t + 0.28; }
    if (st.blink > 0) { st.blink += dt / 0.16; if (st.blink >= 1) st.blink = 0; }
    const lid = st.blink > 0 ? 1 - Math.sin(st.blink * Math.PI) * 0.9 : 1;
    eyes.forEach(e => { e.scale.y = lid; });

    // crest and tail sway like flames
    const fire = uFire.value;
    crestBits.forEach(({ pv, rz, i }) => {
      pv.rotation.z = rz + Math.sin(t * (2.6 + i * 0.6) + i * 1.7) * (0.03 + fire * 0.05);
      pv.scale.set(1, 1 + Math.sin(t * (5 + i) + i) * 0.04 * fire, 1);
    });
    tailBits.forEach(({ pv, i, s }) => { pv.rotation.z = s * 0.38 + Math.sin(t * 1.7 + i * 1.3) * 0.06; });

    // wings: rest, flap when flying, wave on greeting, ruffle now and then
    const flyAmp = st.flying;
    let flap = flyAmp > 0.02 ? (Math.sin(t * 19) * 0.5 + 0.5) * 1.5 * flyAmp : 0;
    // greeting: both wings rise into the exact Phoenix mark, hold, fold back
    let raise = 0;
    if (st.wave >= 0) {
      st.wave += dt / 2.2;
      const p = st.wave;
      raise = smooth(0, 0.22, p) * (1 - smooth(0.8, 1, p));
      if (p >= 1) st.wave = -1;
    }
    if (t > st.ruffleAt && st.wave < 0 && st.hop < 0) { st.ruffle = 0; st.ruffleAt = t + 10 + Math.random() * 8; }
    let ruffle = 0;
    if (st.ruffle >= 0) { st.ruffle += dt / 0.8; ruffle = Math.sin(st.ruffle * Math.PI) * 0.22; if (st.ruffle >= 1) st.ruffle = -1; }
    if (st.hop >= 0) flap = Math.max(flap, Math.sin(clamp(st.hop, 0, 1) * Math.PI * 3) * 0.5 + 0.5);
        const beat = flap > 0 ? Math.sin(t * 19) * 0.35 * Math.min(1, flap) : 0;
    wings.forEach(({ w, fw, s }) => {
      // folded: a small copy of the arcs hugging the side; open: full size, facing front, the mark itself
      // arcs grow out of the shoulder into the full mark; the folded blade tucks away as they do
      const k = smooth(0.05, 1, raise);
      w.visible = k > 0.01;
      w.scale.setScalar(Math.max(0.001, k));
      w.rotation.z = -s * 0.5 * (1 - k);
      fw.visible = k < 0.6;
      fw.scale.setScalar(Math.max(0.001, 1 - smooth(0, 0.6, k)));
      // folded blade: lifts in flight and on a tap, a small shrug now and then
      fw.rotation.z = s * (0.18 + ruffle * 1.6 + flap * 1.1 + beat * 1.4);
      fw.rotation.x = 0.28 - flap * 0.3;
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

    for (const m of [mRed, mRedFacet]) m.emissiveIntensity = 0.06 + 0.5 * uFire.value;

    // embers: rise from the crest and tail while the bird is on fire
    if (uFire.value > 0.3 && Math.random() < dt * 14 * uFire.value) {
      const src = crestBits[(Math.random() * 3) | 0].pv;
      src.localToWorld(tmpV.set((Math.random() - 0.5) * 0.08, 0.3 + Math.random() * 0.4, 0));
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
