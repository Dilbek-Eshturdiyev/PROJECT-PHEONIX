// Burgutbek, the Phoenix mascot: a golden eagle (burgut) in the team's white kit, drawn with three.js from
// code (no model file). Golden crown and hackles over a brown face, a heavy brow that gives the eagle stare,
// a big hooked beak (horn-yellow at the base, dark at the tip) on a yellow cere, broad brown wings that end in
// the eagle's spread "finger" primaries, feathered trousers, yellow feet with black talons, a fanned tail.
// It looks at the pointer, blinks, ruffles, waves with a wing, hops, and screeches with its beak wide open
// and its wings up when tapped. In the dark theme a warm golden rim light catches its feathers.
// js/mascot.js owns the page side (where it stands, flying between places, the speech bubble, the voice);
// this module only draws the character and plays its moves. It loads on demand, so three.js never blocks the page.
import * as THREE from '../vendor/three/three.module.min.js';

export const BOX = 280;            // css size of the canvas; mascot.js scales it with a transform
const CAM_Y = 0.22, VIEW_H = 4.1;  // the camera frames 4.1 world units around y = 0.22
const FEET_Y = -1.62;
/** Where the feet touch the ground, as a fraction of the canvas height from the top. */
export const FEET = 0.5 - (FEET_Y - CAM_Y) / VIEW_H;
/** Where the head is, as a fraction of the canvas (for looking at the pointer and placing the bubble). */
export const HEAD = { x: 0.5, y: 0.5 - (0.8 - CAM_Y) / VIEW_H, top: 0.5 - (1.25 - CAM_Y) / VIEW_H };
/** How long a screech lasts, in seconds (mascot.js times the sound to it). */
export const SCREECH = 1.35;

const PAL = {
  light: {
    brown: '#5b3a22', brownDeep: '#3a2414', brownLight: '#8a5a32', face: '#7a4a24', gold: '#d9a23e', goldDeep: '#a8681f',
    band: '#d8c3a0', tip: '#22150c', beak: '#ecc04e', beakTip: '#2a201b', cere: '#f5c22e', foot: '#f3b62a',
    red: '#d9241c', shirt: '#ffffff', rim: 1.0, rimColor: '#ffb070',
  },
  dark: {
    brown: '#6a4428', brownDeep: '#44291a', brownLight: '#9a6638', face: '#86522a', gold: '#f0b64a', goldDeep: '#bd7a25',
    band: '#e6d2ae', tip: '#26180e', beak: '#f6cd5a', beakTip: '#2e231d', cere: '#ffcf3d', foot: '#ffc23a',
    red: '#e8321f', shirt: '#fff6f2', rim: 2.8, rimColor: '#ffbe5c',
  },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (cur, to, k, dt) => cur + (to - cur) * (1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** A feather: a lathe teardrop, flattened, with an S-curve to one side. Points along +Y from the origin.
 *  Keeps t (0 base .. 1 tip) per vertex so its colours can be painted along its length. */
function featherGeo(len, wid, bend, flat, round = 0.6) {
  const pts = [];
  const seg = 24;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const r = wid * Math.pow(Math.sin(Math.PI * Math.pow(t, round)), 0.85) * (1 - 0.25 * t);
    pts.push(new THREE.Vector2(Math.max(r, 1e-4), t * len));
  }
  const g = new THREE.LatheGeometry(pts, 14);
  const p = g.attributes.position, n = g.attributes.normal;
  const tt = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / len;
    p.setX(i, p.getX(i) + bend * len * (t * t - 0.4 * Math.sin(Math.PI * t) * (1 - t)));
    p.setZ(i, p.getZ(i) * flat);
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i) / flat, l = Math.hypot(nx, ny, nz) || 1;
    n.setXYZ(i, nx / l, ny / l, nz / l);
    tt[i] = t;
  }
  g.setAttribute('t', new THREE.BufferAttribute(tt, 1));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
  return g;
}

/** A hooked beak, built along a curved centre line in the head's own space (+Z forward, +Y up).
 *  The line leaves the face tilted down by th0 and bends to th1 at the tip, so the tip hooks down like an
 *  eagle's. The cross-section is an oval that is rounder on top (the culmen) and flatter underneath,
 *  thinning toward the tip. Keeps t (0 base .. 1 tip) per vertex for painting. */
function hookGeo(len, halfW, halfH, th0, th1, pw = 1.8) {
  const R = 30, S = 22, pos = [], tt = [], idx = [];
  let y = 0, z = 0, u = 0;
  const STEPS = 240, ds = len / STEPS;
  const rings = [];
  for (let k = 0; k <= STEPS; k++) {
    u = k / STEPS;
    const th = th0 + (th1 - th0) * Math.pow(u, pw);
    if (k % (STEPS / R) === 0) rings.push({ y, z, th, u });
    y -= Math.sin(th) * ds; z += Math.cos(th) * ds;
  }
  for (const r of rings) {
    const w = Math.max(0.004, halfW * Math.pow(1 - r.u, 0.55)), h = Math.max(0.004, halfH * Math.pow(1 - r.u, 0.7));
    const ny = Math.cos(r.th), nz = Math.sin(r.th);      // "up" across the line
    for (let j = 0; j <= S; j++) {
      const f = (j / S) * Math.PI * 2, sf = Math.sin(f);
      const px = Math.cos(f) * w, py = sf * h * (sf > 0 ? 1 : 0.5);
      pos.push(px, r.y + ny * py, r.z + nz * py);
      tt.push(r.u);
    }
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < S; j++) {
    const a = i * (S + 1) + j, b = a + S + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute('t', new THREE.Float32BufferAttribute(tt, 1));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tt.length * 3), 3));
  return g;
}

/** Soft round shadow texture, drawn once. */
function shadowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(40,20,8,.34)'); g.addColorStop(.6, 'rgba(40,20,8,.12)'); g.addColorStop(1, 'rgba(40,20,8,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const FLUFF_MAX = 70;

/**
 * Build the character on a canvas. Returns null when WebGL is not available.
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
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const dist = (VIEW_H / 2) / Math.tan(THREE.MathUtils.degToRad(15));
  camera.position.set(0, CAM_Y + 0.3, dist);
  camera.lookAt(0, CAM_Y, 0);

  const hemi = new THREE.HemisphereLight(0xfff6ee, 0xc9a58a, 1.6);
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 4.5, 5);
  const rim = new THREE.DirectionalLight(PAL[o.theme].rimColor, PAL[o.theme].rim); rim.position.set(-3.5, 3, -4);
  const rim2 = new THREE.DirectionalLight(0xffe2c8, 1.0); rim2.position.set(4, 1.5, -3);
  const fill = new THREE.DirectionalLight(0xfff0e4, 0.5); fill.position.set(-4, -1, 3);
  scene.add(hemi, key, rim, rim2, fill);

  // ---------- materials ----------
  const phys = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, metalness: 0, sheen: 0.7, sheenRoughness: 0.45, sheenColor: 0xffe2b8, ...extra });
  const mBrown = phys(PAL.light.brown);
  const mBrow = phys(PAL.light.face, { roughness: 0.55 });
  const mHead = phys(0xffffff, { vertexColors: true, roughness: 0.58 });
  const mFeather = phys(0xffffff, { vertexColors: true, roughness: 0.55, sheen: 0.8 });
  const mRed = phys(PAL.light.red, { sheenColor: 0xff9a80 });
  const mShirt = phys(PAL.light.shirt, { roughness: 0.75, sheen: 0.3, sheenColor: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.06 });
  const mBeak = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const mCere = new THREE.MeshPhysicalMaterial({ color: PAL.light.cere, roughness: 0.4, clearcoat: 0.4 });
  const mFoot = new THREE.MeshPhysicalMaterial({ color: PAL.light.foot, roughness: 0.45, clearcoat: 0.3 });
  const mTalon = new THREE.MeshPhysicalMaterial({ color: '#14100e', roughness: 0.25, clearcoat: 0.8 });
  const mSclera = new THREE.MeshPhysicalMaterial({ color: '#fff9ee', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 });
  const mIris = new THREE.MeshPhysicalMaterial({ color: '#c47a1c', roughness: 0.22, clearcoat: 1, emissive: '#5a2a00', emissiveIntensity: 0 });
  const mPupil = new THREE.MeshPhysicalMaterial({ color: '#0d0705', roughness: 0.1, clearcoat: 1 });
  const mShine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mMouth = new THREE.MeshStandardMaterial({ color: '#5a1d14', roughness: 0.6 });

  const feathers = []; // { geo, kind }
  const addFeather = (parent, len, wid, bend, flat, kind, round) => {
    const geo = featherGeo(len, wid, bend, flat, round);
    feathers.push({ geo, kind });
    const m = new THREE.Mesh(geo, mFeather);
    parent.add(m);
    return m;
  };
  const sphere = (r, mat, w = 40, h = 28) => new THREE.Mesh(new THREE.SphereGeometry(r, w, h), mat);
  const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
  const orient = (obj, dir) => obj.quaternion.setFromUnitVectors(Y, dir.clone().normalize());

  // ---------- the character ----------
  const root = new THREE.Group();          // hops, flight lean
  const body = new THREE.Group();          // turns toward the pointer a little
  root.add(body); scene.add(root);

  // torso: a lean, deep-chested eagle body (a lathe profile: broad at the chest, tapering to the hips and
  // up into the neck), under a fitted white shirt
  const TZ = 0.86;                                             // front-to-back depth of the body
  const PROF = [[-1.12, 0.0], [-1.06, 0.12], [-0.95, 0.2], [-0.78, 0.255], [-0.55, 0.31], [-0.3, 0.375], [-0.1, 0.415],
    [0.04, 0.4], [0.14, 0.33], [0.22, 0.25], [0.3, 0.2]];
  const rOf = y => {                                           // body radius at height y
    for (let i = 1; i < PROF.length; i++) if (y <= PROF[i][0]) {
      const [y0, r0] = PROF[i - 1], [y1, r1] = PROF[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0);
    }
    return PROF[PROF.length - 1][1];
  };
  const lathe = (y0, y1, grow) => {
    const curve = new THREE.SplineCurve(PROF.map(([y, r]) => new THREE.Vector2(r, y)));
    const pts = curve.getPoints(80).filter(p => p.y >= y0 && p.y <= y1).map(p => new THREE.Vector2(Math.max(p.x * grow, 1e-4), p.y));
    return new THREE.LatheGeometry(pts, 48);
  };
  const torso = new THREE.Mesh(lathe(-2, 2, 1), mBrown); torso.scale.z = TZ; body.add(torso);
  const shirt = new THREE.Mesh(lathe(-0.84, 0.17, 1.035), mShirt); shirt.scale.z = TZ; body.add(shirt);
  // red bands: collar and hem of the shirt
  const ringAt = (y, tube) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(rOf(y) * 1.035, tube, 12, 64), mRed);
    m.rotation.x = Math.PI / 2; m.scale.set(1, TZ, 1); m.position.set(0, y, 0); body.add(m);
  };
  ringAt(0.165, 0.026); ringAt(-0.83, 0.03);
  // a red V at the neck, like the slide drawing's kit
  {
    const v = new THREE.Shape();
    v.moveTo(-0.17, 0); v.lineTo(0, -0.2); v.lineTo(0.17, 0); v.lineTo(0.11, 0); v.lineTo(0, -0.12); v.lineTo(-0.11, 0); v.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(v, { depth: 0.02, bevelEnabled: false }), mRed);
    m.position.set(0, 0.18, rOf(0.12) * TZ * 1.035 - 0.004); m.rotation.x = -0.55; body.add(m);
  }
  // the Phoenix mark on the chest, on the wearer's left like a crest: four red arcs, exactly the logo
  {
    const S = 0.0028, mark = new THREE.Group();
    const band = (R, cx, a0, a1) => {
      const w = 12 * S, sh = new THREE.Shape();
      sh.absarc(0, 0, R * S + w / 2, a0, a1, false);
      sh.absarc(0, 0, R * S - w / 2, a1, a0, true);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.016, bevelEnabled: false, curveSegments: 32 });
      const m = new THREE.Mesh(g, mRed); m.position.x = cx; mark.add(m);
    };
    band(46, -48 * S, 0, Math.PI / 2); band(76, -48 * S, 0, Math.PI / 2);
    band(46, 48 * S, Math.PI / 2, Math.PI); band(76, 48 * S, Math.PI / 2, Math.PI);
    const my = -0.42;
    mark.position.set(0, my - 0.12, rOf(my) * TZ * 1.035 + 0.012); mark.rotation.x = 0.08;
    body.add(mark);
  }

  // neck: a real neck, slim and feathered, rising out of the collar
  const neckCol = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.42, 32, 1, true), mBrown);
  neckCol.position.set(0, 0.34, 0.0); neckCol.rotation.x = 0.1; body.add(neckCol);
  // a short ruff of brown feathers over the collar, so neck and body read as one bird
  const ruff = [];
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.85 + (i / 8) * Math.PI * 1.7;
    const pv = new THREE.Group();
    pv.position.set(Math.sin(a) * 0.21, 0.22, Math.cos(a) * 0.19);
    orient(pv, new THREE.Vector3(Math.sin(a) * 0.5, -1, Math.cos(a) * 0.5));
    addFeather(pv, 0.22, 0.09, 0, 0.45, 'ruff', 0.55);
    body.add(pv); ruff.push(pv);
  }

  // head: smaller than the body, long front to back with a flat crown, golden crown and nape over a brown face
  const neck = new THREE.Group(); neck.position.set(0, 0.46, 0.04); body.add(neck);
  const upperNeck = sphere(0.19, mBrown, 28, 20); upperNeck.scale.set(1, 1.4, 1.05); upperNeck.position.set(0, 0.06, -0.03); neck.add(upperNeck);
  const HC = new THREE.Vector3(0, 0.3, 0.06), HR = 0.37, HS = new THREE.Vector3(0.86, 0.84, 1.2);
  const headGeo = new THREE.SphereGeometry(HR, 56, 40);
  {
    const p = headGeo.attributes.position, n = headGeo.attributes.normal;
    for (let i = 0; i < p.count; i++) {                         // flatten the crown a little, fill out the back of the head
      const y = p.getY(i), z = p.getZ(i);
      if (y > 0) p.setY(i, y * (1 - 0.18 * (y / HR) * (y / HR)));
      if (z < 0 && y > -0.1) p.setZ(i, z * 1.08);
    }
    headGeo.computeVertexNormals();
    const ht = new Float32Array(n.count);
    for (let i = 0; i < n.count; i++) ht[i] = smooth(-0.05, 0.6, n.getY(i) * 0.85 - n.getZ(i) * 0.65);  // 0 face .. 1 crown/nape
    headGeo.setAttribute('t', new THREE.BufferAttribute(ht, 1));
    headGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n.count * 3), 3));
  }
  const head = new THREE.Mesh(headGeo, mHead); head.position.copy(HC); head.scale.copy(HS); neck.add(head);
  const onHead = (x, y, z, out = 0) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(HR + out).multiply(HS).add(HC);

  // eyes: small, set on the sides of the head and looking forward past the beak, under a heavy dark brow
  const eyes = [];
  const ER = 0.078;
  for (const s of [-1, 1]) {
    const dir = new THREE.Vector3(s * 0.66, 0.22, 0.62).normalize();
    const g = new THREE.Group();
    g.position.copy(onHead(dir.x, dir.y, dir.z, -ER * 0.55));
    g.quaternion.setFromUnitVectors(Z, new THREE.Vector3(s * 0.55, 0.05, 0.84).normalize());
    const sclera = sphere(ER, mIris, 28, 20); g.add(sclera);
    const gaze = new THREE.Group(); g.add(gaze);
    const pupil = sphere(ER * 0.52, mPupil, 24, 16); pupil.scale.set(1, 1, 0.4); pupil.position.z = ER * 0.8; gaze.add(pupil);
    const shine = sphere(ER * 0.16, mShine, 12, 8); shine.position.set(ER * 0.25, ER * 0.3, ER * 0.98); gaze.add(shine);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.12, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mBrow);
    const lidPivot = new THREE.Group(); lidPivot.rotation.z = s * -0.3; lidPivot.add(lid); g.add(lidPivot);
    neck.add(g);
    // brow: the bony shelf over the eye that gives an eagle its stare, running forward and down toward the beak
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.22, 8, 16), mBrow);
    brow.scale.set(1, 1, 0.6);
    const bdir = new THREE.Vector3(s * 0.6, 0.42, 0.62).normalize();
    brow.position.copy(onHead(bdir.x, bdir.y, bdir.z, -0.012));
    brow.quaternion.setFromUnitVectors(Z, bdir);
    brow.rotateZ(s * 1.05);
    neck.add(brow);
    eyes.push({ g, gaze, lid, brow, s });
  }

  // beak: a long, deep, hooked beak on a yellow cere, a slim lower mandible, a yellow gape running back to the eye
  const beakBase = onHead(0, -0.05, 1, -0.05);
  const beak = new THREE.Group(); beak.position.copy(beakBase); neck.add(beak);
  const beakUpGeo = hookGeo(0.5, 0.095, 0.165, -0.12, 2.35, 2.4), beakLoGeo = hookGeo(0.22, 0.065, 0.045, 0.18, 0.4, 1);
  const upper = new THREE.Mesh(beakUpGeo, mBeak);
  upper.position.set(0, 0.04, -0.02); beak.add(upper);
  const lowerPivot = new THREE.Group(); lowerPivot.position.set(0, -0.06, 0.0); beak.add(lowerPivot);
  const lower = new THREE.Mesh(beakLoGeo, mBeak); lowerPivot.add(lower);
  const mouth = sphere(0.07, mMouth, 20, 14); mouth.scale.set(1, 0.5, 1.4); mouth.position.set(0, -0.03, 0.05); beak.add(mouth);
  const cere = sphere(0.12, mCere, 28, 18); cere.scale.set(0.85, 0.75, 0.75); cere.position.set(0, 0.06, 0.0); beak.add(cere);
  for (const s of [-1, 1]) {
    const gape = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.15, 6, 12), mCere);
    gape.position.set(s * 0.085, -0.035, -0.07); gape.rotation.set(0, s * 0.62, Math.PI / 2 + s * 0.1); beak.add(gape);
  }

  // hackles: the long pointed golden feathers down the back and sides of an eagle's head and neck
  const hackles = [];
  [[0, 0.6, -0.8, 0.3], [-0.35, 0.45, -0.85, 0.3], [0.35, 0.45, -0.85, 0.3], [-0.6, 0.15, -0.78, 0.28], [0.6, 0.15, -0.78, 0.28],
    [-0.22, 0.05, -1, 0.38], [0.22, 0.05, -1, 0.38], [0, -0.3, -1, 0.4], [-0.68, -0.25, -0.7, 0.3], [0.68, -0.25, -0.7, 0.3],
    [-0.3, -0.55, -0.8, 0.34], [0.3, -0.55, -0.8, 0.34]].forEach(([x, y, z, len]) => {
    const pv = new THREE.Group(); pv.position.copy(onHead(x, y, z, -0.05));
    const d = new THREE.Vector3(x * 0.35, -0.85 + y * 0.2, -0.55).normalize();
    orient(pv, d); pv.userData.q = pv.quaternion.clone(); pv.userData.x = x;
    addFeather(pv, len, 0.075, x * 0.2, 0.4, 'nape', 0.4);
    neck.add(pv); hackles.push(pv);
  });

  // wings: long and folded along the body at rest, a feathered upper wing, coverts, then the long primaries
  // that spread like fingers (an eagle's slotted wingtip) when it waves, cheers or screeches
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * 0.36, -0.02, -0.04); body.add(sh);
    const upperArm = sphere(0.13, mBrown, 28, 20); upperArm.scale.set(0.75, 2.0, 0.85); upperArm.position.y = -0.2; sh.add(upperArm);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.022, 10, 32), mShirt); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.05; cuff.scale.set(1, 0.85, 1); sh.add(cuff);
    // lesser coverts down the upper wing
    for (let k = 0; k < 3; k++) {
      const pv = new THREE.Group(); pv.position.set(s * 0.02, -0.08 - k * 0.1, 0.06 - k * 0.01); pv.rotation.z = Math.PI + s * 0.05; sh.add(pv);
      addFeather(pv, 0.28, 0.1, 0, 0.35, 'covert', 0.5);
    }
    const hand = new THREE.Group(); hand.position.y = -0.4; sh.add(hand);
    const secs = [];
    // secondaries: the broad inner flight feathers
    [[-0.62, 0.42], [-0.5, 0.48], [-0.38, 0.53], [-0.26, 0.57], [-0.14, 0.6]].forEach(([a, len]) => {
      const pv = new THREE.Group(); pv.rotation.z = Math.PI + a * s; pv.position.z = 0.015; hand.add(pv);
      addFeather(pv, len, 0.1, 0, 0.3, 'covert', 0.5);
      secs.push({ pv, a });
    });
    // primaries: five long dark-tipped feathers
    const fingers = [[-0.05, 0.72], [0.06, 0.8], [0.17, 0.84], [0.28, 0.8], [0.39, 0.7]].map(([a, len]) => {
      const pv = new THREE.Group(); pv.rotation.z = Math.PI + a * s; hand.add(pv);
      addFeather(pv, len, 0.075, -0.08 * s, 0.3, 'wing', 0.45);
      return { pv, a };
    });
    return { sh, hand, fingers, secs, s };
  });

  // tail: a long, narrow fan of brown feathers with a pale band and dark tips
  const tail = new THREE.Group(); tail.position.set(0, -0.92, -0.2); body.add(tail);
  const tailBits = [];
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.11;
    const pv = new THREE.Group();
    const d = new THREE.Vector3(Math.sin(a) * 0.9, -0.9, -0.55).normalize();
    orient(pv, d); pv.userData.q = pv.quaternion.clone();
    tail.add(pv);
    addFeather(pv, 0.78 - Math.abs(i - 3) * 0.04, 0.11, a * 0.2, 0.3, 'tail', 0.5);
    tailBits.push({ pv, i });
  }

  // legs: slim feathered trousers, longer yellow shins, feet with curved black talons
  const legs = [-1, 1].map(s => {
    const lg = new THREE.Group(); lg.position.set(s * 0.17, -1.0, 0.04); body.add(lg);
    const thigh = sphere(0.13, mBrown, 24, 18); thigh.scale.set(1.1, 1.75, 1.05); thigh.position.y = -0.1; lg.add(thigh);
    for (const [x, z] of [[-0.07, 0.06], [0, 0.1], [0.07, 0.06], [0, -0.04]]) {
      const pv = new THREE.Group(); pv.position.set(x, -0.2, z);
      orient(pv, new THREE.Vector3(x * 1.5, -1, z * 1.2));
      addFeather(pv, 0.2, 0.06, 0, 0.5, 'trouser', 0.5);
      lg.add(pv);
    }
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.2, 6, 14), mFoot); shin.position.y = -0.4; lg.add(shin);
    const foot = new THREE.Group(); foot.position.set(0, FEET_Y + 1.0 + 0.04, 0.03); lg.add(foot);
    for (const a of [-0.5, 0, 0.5, Math.PI]) {
      const len = a === Math.PI ? 0.1 : 0.17;
      const toe = new THREE.Group(); toe.rotation.y = a + s * 0.1; foot.add(toe);
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, len, 6, 12), mFoot);
      seg.rotation.x = Math.PI / 2; seg.position.z = len / 2 + 0.02; toe.add(seg);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 12), mTalon);
      claw.rotation.x = Math.PI / 2 + 0.85; claw.position.set(0, -0.02, len + 0.08); toe.add(claw);
    }
    return lg;
  });
  // ground shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, FEET_Y, 0.15); scene.add(shadow);

  // ---------- loose down: small feathers that puff out on a hop or a screech and drift down ----------
  const fg = new THREE.BufferGeometry();
  const fPos = new Float32Array(FLUFF_MAX * 3), fLife = new Float32Array(FLUFF_MAX), fSize = new Float32Array(FLUFF_MAX), fCol = new Float32Array(FLUFF_MAX * 3);
  const fVel = new Float32Array(FLUFF_MAX * 3), fDecay = new Float32Array(FLUFF_MAX);
  fg.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fg.setAttribute('aLife', new THREE.BufferAttribute(fLife, 1));
  fg.setAttribute('aSize', new THREE.BufferAttribute(fSize, 1));
  fg.setAttribute('aColor', new THREE.BufferAttribute(fCol, 3));
  const uPx = { value: BOX * o.pixelRatio * 0.5 };
  const fluffMat = new THREE.ShaderMaterial({
    uniforms: { uPx },
    transparent: true, depthWrite: false,
    vertexShader: `attribute float aLife; attribute float aSize; attribute vec3 aColor; varying float vL; varying vec3 vC; uniform float uPx;
      void main(){ vL=aLife; vC=aColor; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv;
      gl_PointSize = aLife > 0.0 ? aSize * uPx / -mv.z : 0.0; }`,
    // a soft feather: an ellipse with a darker shaft down the middle
    fragmentShader: `varying float vL; varying vec3 vC;
      void main(){ vec2 p=gl_PointCoord-0.5; p=mat2(0.8,-0.6,0.6,0.8)*p; float d=length(p*vec2(2.1,1.0));
      float a=smoothstep(0.5,0.32,d)*min(1.0,vL*2.0); if(a<0.02) discard;
      vec3 c = mix(vC, vC*0.55, smoothstep(0.06,0.0,abs(p.x))*0.8); gl_FragColor=vec4(c,a*0.95); }`,
  });
  const fluff = new THREE.Points(fg, fluffMat); fluff.frustumCulled = false; scene.add(fluff);
  let fNext = 0;
  const tmpV = new THREE.Vector3(), tmpC = new THREE.Color();
  function spawn(at, vx, vy, vz, size, color, decay) {
    const i = fNext; fNext = (fNext + 1) % FLUFF_MAX;
    fPos[i * 3] = at.x; fPos[i * 3 + 1] = at.y; fPos[i * 3 + 2] = at.z;
    fVel[i * 3] = vx; fVel[i * 3 + 1] = vy; fVel[i * 3 + 2] = vz;
    fLife[i] = 1; fSize[i] = size; fDecay[i] = decay;
    tmpC.set(color); fCol[i * 3] = tmpC.r; fCol[i * 3 + 1] = tmpC.g; fCol[i * 3 + 2] = tmpC.b;
  }
  const DOWN = ['#8a5a32', '#d9a23e', '#f3e6cf', '#5b3a22', '#f3e6cf'];
  const pick = a => a[(Math.random() * a.length) | 0];
  function puff(n, from, spread, up = 1.2) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = 0.4 + Math.random() * spread;
      spawn(from, Math.cos(a) * sp, up * (0.3 + Math.random()), Math.sin(a) * sp * 0.5, 0.12 + Math.random() * 0.1, pick(DOWN), 0.45 + Math.random() * 0.35);
    }
  }

  // ---------- colours ----------
  let mix = o.theme === 'dark' ? 1 : 0; // 0 light palette, 1 dark palette
  const C = {};
  const lerpC = k => new THREE.Color().lerpColors(new THREE.Color(PAL.light[k]), new THREE.Color(PAL.dark[k]), mix);
  function paint() {
    for (const k of Object.keys(PAL.light)) if (typeof PAL.light[k] === 'string') C[k] = lerpC(k);
    mBrown.color.copy(C.brown); mBrow.color.copy(C.face); mRed.color.copy(C.red); mShirt.color.copy(C.shirt);
    mCere.color.copy(C.cere); mFoot.color.copy(C.foot);
    rim.intensity = PAL.light.rim + (PAL.dark.rim - PAL.light.rim) * mix; rim.color.copy(C.rimColor);
    mIris.emissiveIntensity = mix * 0.5;
    // head: brown face below, golden crown and nape above
    { const t = headGeo.attributes.t.array, c = headGeo.attributes.color;
      for (let i = 0; i < t.length; i++) { tmpC.lerpColors(C.face, C.goldDeep, smooth(0, 0.5, t[i])); tmpC.lerp(C.gold, smooth(0.5, 1, t[i])); c.setXYZ(i, tmpC.r, tmpC.g, tmpC.b); }
      c.needsUpdate = true; }
    // beak: horn-yellow at the base, dark at the hooked tip
    for (const g of [beakUpGeo, beakLoGeo]) {
      const t = g.attributes.t.array, c = g.attributes.color;
      for (let i = 0; i < t.length; i++) { tmpC.lerpColors(C.beak, C.beakTip, smooth(0.5, 0.85, t[i])); c.setXYZ(i, tmpC.r, tmpC.g, tmpC.b); }
      c.needsUpdate = true;
    }
    for (const { geo, kind } of feathers) {
      const t = geo.attributes.t.array, c = geo.attributes.color;
      for (let i = 0; i < t.length; i++) {
        const x = t[i];
        if (kind === 'nape') { tmpC.lerpColors(C.goldDeep, C.gold, smooth(0, 0.6, x)); tmpC.lerp(C.band, smooth(0.8, 1, x) * 0.35); }
        else if (kind === 'wing') { tmpC.lerpColors(C.brown, C.brownDeep, smooth(0.2, 0.5, x)); tmpC.lerp(C.tip, smooth(0.55, 0.85, x)); }
        else if (kind === 'covert') { tmpC.lerpColors(C.brownLight, C.brown, smooth(0.3, 1, x)); }
        else if (kind === 'tail') { tmpC.lerpColors(C.brown, C.band, smooth(0.3, 0.45, x) * (1 - smooth(0.58, 0.7, x))); tmpC.lerp(C.tip, smooth(0.72, 0.92, x)); }
        else if (kind === 'trouser') { tmpC.lerpColors(C.brown, C.brownLight, smooth(0.2, 1, x)); }
        else { tmpC.lerpColors(C.goldDeep, C.brown, smooth(0.1, 0.8, x)); }   // ruff
        c.setXYZ(i, tmpC.r, tmpC.g, tmpC.b);
      }
      c.needsUpdate = true;
    }
  }
  paint();

  // ---------- behaviour ----------
  const st = {
    t: 0,
    look: { x: 0, y: 0 }, lookNow: { x: 0, y: 0 }, facing: 1, faceNow: 1,
    blinkAt: 1.5 + Math.random() * 2, blink: 0,
    hop: -1, wave: -1, ruffle: -1, scream: -1, shake: -1,
    flyX: 0, flyY: 0, flying: 0,
    themeTo: o.theme, ruffleAt: 8 + Math.random() * 6,
    snapAt: 3 + Math.random() * 3, snap: 0, screamSide: 1,
  };

  function update(dt) {
    st.t += dt; const t = st.t;

    // screech: crouch, then the head goes up and back, beak wide, wings up, hackles raised, a fast rasp in the head
    let scream = 0, crouch = 0, rasp = 0;
    if (st.scream >= 0) {
      st.scream += dt / SCREECH;
      const p = st.scream;
      crouch = smooth(0, 0.1, p) * (1 - smooth(0.1, 0.2, p));
      scream = smooth(0.1, 0.22, p) * (1 - smooth(0.82, 1, p));
      rasp = scream * (p < 0.78 ? 1 : 0);
      if (st.scream >= 1) st.scream = -1;
    }

    // look: pupils first, then the head in quick bird-like snaps, then a little of the body
    if (t > st.snapAt) { st.snap = (Math.random() - 0.5) * 0.5; st.snapAt = t + 1.6 + Math.random() * 3.5; }
    st.lookNow.x = damp(st.lookNow.x, st.look.x + st.snap * 0.4, 11, dt);
    st.lookNow.y = damp(st.lookNow.y, st.look.y, 9, dt);
    const lx = st.lookNow.x, ly = st.lookNow.y;
    neck.rotation.y = (lx * 0.62 + st.faceNow * 0.45 + (1 - Math.abs(st.faceNow)) * 0.38) * (1 - scream) + scream * 0.62 * st.screamSide + Math.sin(t * 60) * rasp * 0.03;
    neck.rotation.x = ly * 0.3 * (1 - scream) - scream * 0.26 + crouch * 0.25;
    neck.rotation.z = -lx * 0.1 + Math.sin(t * 0.8) * 0.03 + Math.sin(t * 47) * rasp * 0.025;
    st.faceNow = damp(st.faceNow, st.facing, 2.5, dt);
    body.rotation.y = lx * 0.22 + st.faceNow * 0.3 * (1 - scream * 0.7);
    eyes.forEach(({ gaze }) => { gaze.rotation.y = lx * 0.3; gaze.rotation.x = ly * 0.24; });

    // idle: breathing and a slow weight shift
    const br = Math.sin(t * 2.2);
    torso.scale.x = 1 + br * 0.01; shirt.scale.x = 1 + br * 0.01;
    body.rotation.z = Math.sin(t * 0.9) * 0.022;
    body.rotation.x = crouch * 0.12 - scream * 0.12;
    neck.position.y = 0.46 + br * 0.008 + scream * 0.05;

    // blink: the lid sweeps down; it narrows its eyes to screech
    if (t > st.blinkAt) { st.blink = 0.0001; st.blinkAt = t + 2.4 + Math.random() * 3.4; if (Math.random() < 0.18) st.blinkAt = t + 0.3; }
    if (st.blink > 0) { st.blink += dt / 0.14; if (st.blink >= 1) st.blink = 0; }
    const closed = st.blink > 0 ? Math.sin(st.blink * Math.PI) : 0;
    const cheer = st.hop >= 0 ? Math.sin(clamp(st.hop, 0, 1) * Math.PI) : 0;
    eyes.forEach(({ lid }) => { lid.rotation.x = -0.3 - cheer * 0.2 + scream * 0.32 + closed * 1.9; });

    // feathers: hackles and crown rise when excited, ruff puffs out, tail fans
    const excite = Math.max(scream, cheer * 0.6, st.ruffle >= 0 ? Math.sin(st.ruffle * Math.PI) * 0.7 : 0);
    hackles.forEach(pv => {
      pv.quaternion.copy(pv.userData.q);
      pv.rotateX(-excite * 0.55 + Math.sin(t * 2 + pv.userData.x * 3) * 0.03);
      pv.rotateZ(pv.userData.x * excite * 0.4);
    });
    ruff.forEach((pv, i) => { pv.scale.setScalar(1 + excite * 0.18 + Math.sin(t * 3 + i) * 0.01); });
    tailBits.forEach(({ pv, i }) => {
      pv.quaternion.copy(pv.userData.q);
      pv.rotateZ((i - 3) * excite * 0.06 + Math.sin(t * 1.6 + i * 0.9) * 0.025);
    });

    // wings: rest, flap in flight, wave hello, both up to cheer, spread wide to screech
    const flyAmp = st.flying;
    const flap = flyAmp > 0.02 ? (Math.sin(t * 15) * 0.5 + 0.5) * flyAmp : 0;
    let wave = 0;
    if (st.wave >= 0) {
      st.wave += dt / 2.1;
      wave = smooth(0, 0.16, st.wave) * (1 - smooth(0.84, 1, st.wave));
      if (st.wave >= 1) st.wave = -1;
    }
    if (t > st.ruffleAt && st.wave < 0 && st.hop < 0 && st.scream < 0) { st.ruffle = 0; st.ruffleAt = t + 9 + Math.random() * 8; }
    let ruffle = 0;
    if (st.ruffle >= 0) { st.ruffle += dt / 0.9; ruffle = Math.sin(st.ruffle * Math.PI); if (st.ruffle >= 1) st.ruffle = -1; }
    arms.forEach(({ sh, hand, fingers, secs, s }) => {
      const waving = s > 0 ? wave : 0;
      const z = 0.06 + ruffle * 0.12 + flap * 2.1 + waving * 2.35 + cheer * 2.1 + scream * 1.75 - crouch * 0.1;
      sh.rotation.z = s * z;
      sh.rotation.x = 0.16 - waving * 0.25 - cheer * 0.15 + flap * 0.25 - scream * 0.35;
      hand.rotation.z = s * (waving * Math.sin(t * 13) * 0.45 + scream * Math.sin(t * 38) * 0.06);
      const spread = 0.35 + (waving + cheer) * 1.1 + flap * 0.9 + scream * 1.25;
      fingers.forEach(({ pv, a }) => { pv.rotation.z = Math.PI + a * s * spread; });
      secs.forEach(({ pv, a }) => { pv.rotation.z = Math.PI + a * s * (0.3 + (spread - 0.35) * 0.9); });
    });

    // beak: a little open when it waves or cheers, wide open to screech
    lowerPivot.rotation.x = 0.04 + Math.max(wave, cheer) * 0.2 + scream * (0.6 + Math.sin(t * 52) * 0.05 * rasp);
    upper.rotation.x = -scream * 0.14;
    mouth.visible = scream > 0.05 || Math.max(wave, cheer) > 0.3;

    // legs: a small kick when cheering, grip when screeching
    legs.forEach((lg, k) => { lg.rotation.x = cheer * (k ? 0.25 : -0.25); });

    // hop on tap
    let y = 0, sq = 1;
    if (st.hop >= 0) {
      st.hop += dt / 0.75;
      const p = st.hop;
      if (p < 0.14) sq = 1 - Math.sin(p / 0.14 * Math.PI) * 0.09;
      else if (p < 1) y = Math.sin((p - 0.14) / 0.86 * Math.PI) * 0.45;
      if (p >= 1) st.hop = -1;
    }
    sq *= 1 - crouch * 0.06;
    // the theme changed: a quick full-body shake, like a bird settling its feathers
    let shake = 0;
    if (st.shake >= 0) { st.shake += dt / 0.7; shake = Math.sin(st.shake * Math.PI) * Math.sin(st.shake * 40) * 0.08; if (st.shake >= 1) st.shake = -1; }
    root.rotation.z = damp(root.rotation.z, clamp(-st.flyX * 0.5, -0.5, 0.5), 8, dt) + shake;
    root.rotation.x = damp(root.rotation.x, clamp(st.flyY * 0.3, -0.3, 0.3) + flyAmp * 0.18, 8, dt);
    y += flyAmp * (0.15 + Math.sin(t * 15) * 0.06);

    // theme colours follow smoothly
    const to = st.themeTo === 'dark' ? 1 : 0;
    if (mix !== to) { mix = damp(mix, to, 3, dt); if (Math.abs(mix - to) < 0.003) mix = to; paint(); }

    root.position.y = y;
    root.scale.set((2 - sq) ** 0.5, sq, (2 - sq) ** 0.5);
    shadow.material.opacity = clamp(1 - y * 1.3, 0.2, 1);
    shadow.scale.setScalar(1 - y * 0.35);

    // loose down drifts and sways as it falls
    for (let i = 0; i < FLUFF_MAX; i++) {
      if (fLife[i] <= 0) continue;
      fLife[i] -= dt * fDecay[i];
      if (fLife[i] <= 0) { fLife[i] = 0; continue; }
      fVel[i * 3 + 1] = Math.max(-0.35, fVel[i * 3 + 1] - dt * 1.6);
      fVel[i * 3] = fVel[i * 3] * Math.exp(-dt * 1.5) + Math.sin(t * 4 + i) * dt * 0.9;
      fPos[i * 3] += fVel[i * 3] * dt; fPos[i * 3 + 1] += fVel[i * 3 + 1] * dt; fPos[i * 3 + 2] += fVel[i * 3 + 2] * dt;
    }
    fg.attributes.position.needsUpdate = true; fg.attributes.aLife.needsUpdate = true;
    fg.attributes.aSize.needsUpdate = true; fg.attributes.aColor.needsUpdate = true;
  }

  const chest = () => body.localToWorld(new THREE.Vector3(0, -0.2, 0.32));
  const nape = () => head.localToWorld(new THREE.Vector3(0, 0.15, -0.3));

  return {
    /** Advance the animation by dt seconds and draw. */
    frame(dt) { update(Math.min(dt, 0.05)); renderer.render(scene, camera); },
    render() { renderer.render(scene, camera); },
    /** Pointer direction relative to the head, each -1..1 (y down). */
    lookAt(x, y) { st.look.x = clamp(x, -1, 1); st.look.y = clamp(y, -1, 1); },
    /** Turn the body a little to one side: -1 left, 1 right (toward the page content). */
    face(f) { st.facing = clamp(f, -1, 1); },
    /** Flight: amount 0..1 and travel direction (for lean). */
    fly(amount, dx, dy) { st.flying = amount; st.flyX = dx; st.flyY = dy; },
    /** Tap: a jump with both wings up, a puff of down. */
    hop() { st.hop = 0; puff(8, chest(), 1.1); },
    /** Hello: the right wing goes up and waves. */
    wave() { st.wave = 0; },
    /** The eagle's cry: head back, beak wide, wings spread. Lasts SCREECH seconds. */
    screech() { st.scream = 0; st.screamSide = st.lookNow.x > 0.1 ? 1 : st.lookNow.x < -0.1 ? -1 : (Math.random() < 0.5 ? -1 : 1); st.wave = -1; st.hop = -1; setTimeout(() => puff(10, nape(), 1.2, 1.4), 250); },
    get busy() { return st.wave >= 0 || st.hop >= 0 || st.scream >= 0 || st.ruffle >= 0 || st.shake >= 0 || st.blink > 0 || mix !== (st.themeTo === 'dark' ? 1 : 0); },
    /** Theme changed. animate=false jumps straight to it. */
    setTheme(theme, animate) {
      if (theme === st.themeTo) return;
      st.themeTo = theme;
      if (!animate) { mix = theme === 'dark' ? 1 : 0; paint(); return; }
      st.shake = 0; puff(6, chest(), 0.9);
    },
    setPixelRatio(pr) { renderer.setPixelRatio(pr); renderer.setSize(BOX, BOX, false); uPx.value = BOX * pr * 0.5; },
    dispose() { renderer.dispose(); renderer.forceContextLoss?.(); },
  };
}
