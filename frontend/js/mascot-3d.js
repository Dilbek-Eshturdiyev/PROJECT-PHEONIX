// Feniks, the Phoenix mascot: an eagle-phoenix character in the team's kit, drawn with three.js from code
// (no model file). Big white eagle head with a heavy brow and a hooked gold beak, a crown and tail of fire,
// wing-arms that end in flame feathers, gold legs with talons, a white shirt with the Phoenix mark on the chest.
// It looks at the pointer with its pupils and head, waves, jumps and cheers when tapped, catches fire in the
// dark theme and is reborn from ash when the theme goes light again.
// js/mascot.js owns the page side (where it stands, flying between places, the speech bubble);
// this module only draws the character and plays its moves. It loads on demand, so three.js never blocks the page.
import * as THREE from '../vendor/three/three.module.min.js';

export const BOX = 280;            // css size of the canvas; mascot.js scales it with a transform
const CAM_Y = 0.32, VIEW_H = 4.3;  // the camera frames 4.3 world units around y = 0.32
const FEET_Y = -1.62;
/** Where the feet touch the ground, as a fraction of the canvas height from the top. */
export const FEET = 0.5 - (FEET_Y - CAM_Y) / VIEW_H;
/** Where the head is, as a fraction of the canvas (for looking at the pointer and placing the bubble). */
export const HEAD = { x: 0.5, y: 0.5 - (0.75 - CAM_Y) / VIEW_H, top: 0.5 - (2.05 - CAM_Y) / VIEW_H };

const PAL = {
  light: { red: '#d9241c', redDeep: '#a3160f', shirt: '#ffffff', head: '#fbf7f5', gold: '#f4ae2c', fireA: '#d9241c', fireB: '#ff7a1f', fireC: '#ffc93d', rim: 1.1 },
  dark:  { red: '#e8321f', redDeep: '#b81d10', shirt: '#fff6f2', head: '#fff7f2', gold: '#ffb93a', fireA: '#ff4a26', fireB: '#ff9a2e', fireC: '#ffe27a', rim: 2.6 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (cur, to, k, dt) => cur + (to - cur) * (1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOutBack = p => 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2);

/** A flame or feather: a lathe teardrop, flattened, with an S-curve to one side. Points along +Y from the origin. */
function flameGeo(len, wid, bend, flat, round = 0.6) {
  const pts = [];
  const seg = 28;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const r = wid * Math.pow(Math.sin(Math.PI * Math.pow(t, round)), 0.85) * (1 - 0.2 * t);
    pts.push(new THREE.Vector2(Math.max(r, 1e-4), t * len));
  }
  const g = new THREE.LatheGeometry(pts, 16);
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

/** The hooked beak: a tapering lathe along +Y whose tip curls toward -Z (down, once it points forward). */
function beakGeo(len, wid, hook, flatX) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    pts.push(new THREE.Vector2(Math.max(1e-4, wid * Math.pow(1 - t, 0.9) * (0.75 + 0.25 * Math.cos(t * 2))), t * len));
  }
  const g = new THREE.LatheGeometry(pts, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / len;
    p.setZ(i, p.getZ(i) + hook * len * t * t * t);
    p.setX(i, p.getX(i) * flatX);
  }
  g.computeVertexNormals();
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
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const dist = (VIEW_H / 2) / Math.tan(THREE.MathUtils.degToRad(15));
  camera.position.set(0, CAM_Y + 0.3, dist);
  camera.lookAt(0, CAM_Y, 0);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xe9c2ba, 1.5);
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(3, 4.5, 5);
  const rim = new THREE.DirectionalLight(0xff6a3a, PAL[o.theme].rim); rim.position.set(-3.5, 3, -4);
  const rim2 = new THREE.DirectionalLight(0xffd8c8, 0.9); rim2.position.set(4, 1, -3);
  const fill = new THREE.DirectionalLight(0xfff0ea, 0.45); fill.position.set(-4, -1, 3);
  scene.add(hemi, key, rim, rim2, fill);

  // ---------- materials ----------
  const uFire = { value: o.theme === 'dark' ? 1 : 0 };
  const phys = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, metalness: 0, sheen: 0.6, sheenRoughness: 0.5, sheenColor: 0xffffff, ...extra });
  const mRed = phys(PAL.light.red, { sheenColor: 0xff9a80 });
  const mDeep = phys(PAL.light.redDeep, { roughness: 0.5 });
  const mShirt = phys(PAL.light.shirt, { roughness: 0.75, sheen: 0.3, emissive: 0xffffff, emissiveIntensity: 0.06 });
  const mHead = phys(PAL.light.head, { roughness: 0.62, emissive: 0xffffff, emissiveIntensity: 0.08 });
  const mGold = new THREE.MeshPhysicalMaterial({ color: PAL.light.gold, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const mTalon = new THREE.MeshStandardMaterial({ color: '#2a1a16', roughness: 0.35 });
  const mSclera = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 });
  const mIris = new THREE.MeshPhysicalMaterial({ color: '#b45a12', roughness: 0.25, clearcoat: 1 });
  const mPupil = new THREE.MeshPhysicalMaterial({ color: '#120808', roughness: 0.1, clearcoat: 1 });
  const mShine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mFire = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.42, sheen: 0.4, sheenColor: 0xffd0a0 });
  mFire.onBeforeCompile = sh => {   // flames glow with their own colour as the fire value rises
    sh.uniforms.uFire = uFire;
    sh.fragmentShader = 'uniform float uFire;\n' + sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * (0.08 + uFire * 0.6);');
  };

  const flames = []; // { geo, kind: 'fire' | 'feather' | 'white' }
  const addFlame = (parent, len, wid, bend, flat, kind = 'fire', round) => {
    const geo = flameGeo(len, wid, bend, flat, round);
    if (kind === 'white') geo.deleteAttribute('color'); else flames.push({ geo, kind });
    const m = new THREE.Mesh(geo, kind === 'white' ? mHead : mFire);
    parent.add(m);
    return m;
  };
  const sphere = (r, mat, w = 40, h = 28) => new THREE.Mesh(new THREE.SphereGeometry(r, w, h), mat);
  const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
  const orient = (obj, dir) => obj.quaternion.setFromUnitVectors(Y, dir.clone().normalize());

  // ---------- the character ----------
  const root = new THREE.Group();          // hops, flight lean, rebirth scale
  const body = new THREE.Group();          // turns toward the pointer a little
  root.add(body); scene.add(root);

  // torso: red feathered body under a white shirt
  const TC = new THREE.Vector3(0, -0.56, 0), TR = 0.64;
  const torso = sphere(TR, mRed, 48, 32); torso.position.copy(TC); torso.scale.set(1, 1.1, 0.9); body.add(torso);
  const shirtGeo = new THREE.SphereGeometry(TR * 1.035, 48, 24, 0, Math.PI * 2, Math.PI * 0.16, Math.PI * 0.46);
  const shirt = new THREE.Mesh(shirtGeo, mShirt); shirt.position.copy(TC); shirt.scale.set(1, 1.1, 0.9); body.add(shirt);
  // red bands: collar and hem of the shirt
  const ringAt = (theta, tube) => {
    const r = TR * 1.035 * Math.sin(theta), y = TR * 1.035 * Math.cos(theta) * 1.1;
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 64), mRed);
    m.rotation.x = Math.PI / 2; m.scale.set(1, 0.9, 1); m.position.set(TC.x, TC.y + y, TC.z); body.add(m);
  };
  ringAt(Math.PI * 0.16, 0.035); ringAt(Math.PI * 0.62, 0.04);
  // the Phoenix mark on the chest: four red arcs, exactly the logo
  {
    const S = 0.0042, mark = new THREE.Group();
    const band = (R, cx, a0, a1) => {
      const w = 12 * S, sh = new THREE.Shape();
      sh.absarc(0, 0, R * S + w / 2, a0, a1, false);
      sh.absarc(0, 0, R * S - w / 2, a1, a0, true);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false, curveSegments: 32 });
      const m = new THREE.Mesh(g, mRed); m.position.x = cx; mark.add(m);
    };
    band(46, -48 * S, 0, Math.PI / 2); band(76, -48 * S, 0, Math.PI / 2);
    band(46, 48 * S, Math.PI / 2, Math.PI); band(76, 48 * S, Math.PI / 2, Math.PI);
    mark.position.set(0, TC.y + 0.02, TR * 0.9 * 1.035 + 0.005); mark.rotation.x = -0.12;
    body.add(mark);
  }

  // head: big white eagle head
  const neck = new THREE.Group(); neck.position.set(0, 0.06, 0.04); body.add(neck);
  const HC = new THREE.Vector3(0, 0.66, 0), HR = 0.74;
  const head = sphere(HR, mHead, 56, 40); head.position.copy(HC); head.scale.set(1, 0.94, 0.96); neck.add(head);
  const onHead = (x, y, z, out = 0) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(HR + out).add(HC);

  // eyes: white, amber iris, pupil that follows the pointer, upper lid set low for a confident look
  const eyes = [];
  const ER = 0.215;
  for (const s of [-1, 1]) {
    const dir = new THREE.Vector3(s * 0.38, 0.16, 0.91).normalize();
    const g = new THREE.Group();
    g.position.copy(onHead(dir.x, dir.y, dir.z, -ER * 0.62));
    g.quaternion.setFromUnitVectors(Z, dir);
    const sclera = sphere(ER, mSclera, 32, 24); g.add(sclera);
    const gaze = new THREE.Group(); g.add(gaze);
    const iris = sphere(ER * 0.56, mIris, 28, 20); iris.scale.set(1, 1, 0.42); iris.position.z = ER * 0.78; gaze.add(iris);
    const pupil = sphere(ER * 0.34, mPupil, 24, 16); pupil.scale.set(1, 1, 0.4); pupil.position.z = ER * 0.95; gaze.add(pupil);
    const shine = sphere(ER * 0.13, mShine, 12, 8); shine.position.set(ER * 0.2, ER * 0.22, ER * 1.04); gaze.add(shine);
    // upper lid: the top cap of a slightly bigger sphere, tilted inward
    const lid = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.07, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mHead);
    const lidPivot = new THREE.Group(); lidPivot.rotation.z = s * -0.28; lidPivot.add(lid); g.add(lidPivot);
    neck.add(g);
    // brow: a thick red ridge over each eye, lower at the inner end (the eagle look)
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.32, 6, 16), mDeep);
    const bdir = new THREE.Vector3(s * 0.37, 0.43, 0.82).normalize();
    brow.position.copy(onHead(bdir.x, bdir.y, bdir.z, 0.01));
    brow.quaternion.setFromUnitVectors(Z, bdir);
    brow.rotateZ(Math.PI / 2 + s * 0.28);
    neck.add(brow);
    eyes.push({ g, gaze, lid, brow, s });
  }

  // beak: big hooked gold beak with a smaller lower mandible, mouth line in between
  const beakBase = onHead(0, -0.2, 1, -0.2);
  const upper = new THREE.Mesh(beakGeo(0.5, 0.25, 0.75, 0.95), mGold);
  upper.rotation.x = Math.PI / 2 + 0.05; upper.position.copy(beakBase); neck.add(upper);
  const lower = new THREE.Mesh(beakGeo(0.28, 0.16, 0.1, 0.9), mGold);
  lower.rotation.x = Math.PI / 2 + 0.38; lower.position.copy(beakBase).add(new THREE.Vector3(0, -0.12, 0)); neck.add(lower);
  // the cere: a gold band where the beak meets the head
  const cere = sphere(0.27, mGold, 24, 16); cere.scale.set(1.05, 0.7, 0.62); cere.position.copy(beakBase).add(new THREE.Vector3(0, 0.05, 0.05)); neck.add(cere);

  // cheek feathers: white tufts sweeping back at the sides of the head
  for (const s of [-1, 1]) {
    [[0.95, -0.05, -0.45, 0.55], [0.9, 0.25, -0.55, 0.45], [0.85, -0.35, -0.35, 0.45], [0.7, 0.45, -0.7, 0.38]].forEach(([x, y, z, len]) => {
      const pv = new THREE.Group(); pv.position.copy(onHead(s * x, y, z, -0.12));
      orient(pv, new THREE.Vector3(s * 0.75, 0.15 + y * 0.4, -0.7));
      addFlame(pv, len, 0.15, s * 0.2, 0.5, 'white');
      neck.add(pv);
    });
  }

  // crown of fire
  const crest = new THREE.Group(); crest.position.copy(HC).add(new THREE.Vector3(0, HR * 0.78, -0.18)); crest.rotation.x = -0.35; neck.add(crest);
  const crestBits = [[-0.85, 0.55, -0.35, 0.15], [-0.42, 0.85, -0.25, 0.18], [0, 1.1, 0.12, 0.2], [0.42, 0.82, 0.25, 0.18], [0.85, 0.52, 0.35, 0.15]].map(([rz, len, bend, wid], i) => {
    const pv = new THREE.Group(); pv.rotation.z = rz; pv.rotation.x = -Math.abs(rz) * 0.2; crest.add(pv);
    addFlame(pv, len, wid, bend, 0.62);
    return { pv, rz, i };
  });

  // wing-arms: a red sleeve ending in four flame feathers that work like fingers
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * 0.6, -0.14, 0.02); body.add(sh);
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.36, 8, 20), mRed); upperArm.position.y = -0.24; sh.add(upperArm);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 10, 32), mShirt); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.04; sh.add(cuff);
    const hand = new THREE.Group(); hand.position.y = -0.48; sh.add(hand);
    const fingers = [[-0.42, 0.42], [-0.12, 0.5], [0.18, 0.48], [0.46, 0.38]].map(([a, len]) => {
      const pv = new THREE.Group(); pv.rotation.z = Math.PI + a * s; hand.add(pv);
      addFlame(pv, len, 0.11, -0.12 * s, 0.45, 'feather', 0.5);
      return { pv, a };
    });
    return { sh, hand, fingers, s };
  });

  // tail of fire behind
  const tail = new THREE.Group(); tail.position.set(0, -0.95, -0.45); body.add(tail);
  const tailBits = [];
  [[1.0, 0.25, -0.55, 0.95, 0.45, 0.22], [0.55, 0.55, -0.75, 1.2, 0.35, 0.22], [0.15, 0.6, -0.9, 1.35, 0.15, 0.2]].forEach(([dx, dy, dz, len, bend, wid]) => {
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      const d = new THREE.Vector3(dx * s, dy, dz).normalize();
      const fz = new THREE.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize();
      pv.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(d, fz), d, fz));
      pv.userData.q = pv.quaternion.clone();
      tail.add(pv);
      addFlame(pv, len, wid, bend * s, 0.6);
      tailBits.push({ pv, i: tailBits.length });
    }
  });

  // legs: gold, with big three-toed feet and dark talons
  const legs = [-1, 1].map(s => {
    const lg = new THREE.Group(); lg.position.set(s * 0.27, -1.12, 0.05); body.add(lg);
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.26, 6, 14), mGold); shin.position.y = -0.2; lg.add(shin);
    const foot = new THREE.Group(); foot.position.set(0, FEET_Y + 1.12 + 0.06, 0.04); lg.add(foot);
    for (const a of [-0.5, 0, 0.5, Math.PI]) {
      const len = a === Math.PI ? 0.14 : 0.26;
      const toe = new THREE.Group(); toe.rotation.y = a + s * 0.1; foot.add(toe);
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, len, 6, 12), mGold);
      seg.rotation.x = Math.PI / 2; seg.position.z = len / 2 + 0.02; toe.add(seg);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 10), mTalon);
      claw.rotation.x = Math.PI / 2 + 0.6; claw.position.set(0, -0.02, len + 0.1); toe.add(claw);
    }
    return lg;
  });

  // ground shadow
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false }));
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
  const SPARK = { light: ['#d9241c', '#ff5a4f', '#f4ae2c', '#ff7a1f'], dark: ['#ffd27a', '#ff8a3a', '#ff5a2a', '#ffc44d'] };
  const pick = a => a[(Math.random() * a.length) | 0];
  function burst(n, from, spread, palette, up = 1.6) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * spread;
      spawn(from, Math.cos(a) * sp, up * (0.4 + Math.random()), Math.sin(a) * sp * 0.6, 0.09 + Math.random() * 0.1, pick(palette), 0.7 + Math.random() * 0.6);
    }
  }

  // ---------- colours ----------
  let mix = uFire.value; // 0 light palette, 1 dark palette
  const cA = new THREE.Color(), cB = new THREE.Color(), cC = new THREE.Color();
  const lerpC = k => new THREE.Color().lerpColors(new THREE.Color(PAL.light[k]), new THREE.Color(PAL.dark[k]), mix);
  function paint() {
    mRed.color.copy(lerpC('red')); mDeep.color.copy(lerpC('redDeep'));
    mShirt.color.copy(lerpC('shirt')); mHead.color.copy(lerpC('head')); mGold.color.copy(lerpC('gold'));
    cA.copy(lerpC('fireA')); cB.copy(lerpC('fireB')); cC.copy(lerpC('fireC'));
    rim.intensity = PAL.light.rim + (PAL.dark.rim - PAL.light.rim) * mix;
    const red = lerpC('red');
    for (const { geo, kind } of flames) {
      const t = geo.attributes.t.array, c = geo.attributes.color;
      for (let i = 0; i < t.length; i++) {
        if (kind === 'feather') { tmpC.lerpColors(red, cA, smooth(0.2, 0.6, t[i])); tmpC.lerp(cC, smooth(0.7, 1, t[i]) * 0.85); }
        else { tmpC.lerpColors(cA, cB, smooth(0.15, 0.6, t[i])); tmpC.lerp(cC, smooth(0.6, 1, t[i])); }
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
    hop: -1, wave: -1, ruffle: -1, ignite: -1, reborn: -1,
    flyX: 0, flyY: 0, flying: 0,
    themeTo: o.theme, ruffleAt: 8 + Math.random() * 6,
  };

  function update(dt) {
    st.t += dt; const t = st.t;

    // look: pupils first, then the head, then a little of the body
    st.lookNow.x = damp(st.lookNow.x, st.look.x, 7, dt);
    st.lookNow.y = damp(st.lookNow.y, st.look.y, 7, dt);
    const lx = st.lookNow.x, ly = st.lookNow.y;
    neck.rotation.y = lx * 0.6;
    neck.rotation.x = ly * 0.3;
    neck.rotation.z = -lx * 0.08 + Math.sin(t * 0.8) * 0.035;
    st.faceNow = damp(st.faceNow, st.facing, 2.5, dt);
    body.rotation.y = lx * 0.22 + st.faceNow * 0.32;
    eyes.forEach(({ gaze }) => { gaze.rotation.y = lx * 0.32; gaze.rotation.x = ly * 0.26; });

    // idle: breathing and a slow athlete's weight shift
    const br = Math.sin(t * 2.2);
    torso.scale.y = 1.1 + br * 0.012; shirt.scale.y = 1.1 + br * 0.012;
    body.rotation.z = Math.sin(t * 0.9) * 0.025;
    neck.position.y = 0.06 + br * 0.01;

    // blink: the lid sweeps down over the eye
    if (t > st.blinkAt) { st.blink = 0.0001; st.blinkAt = t + 2.4 + Math.random() * 3.4; if (Math.random() < 0.18) st.blinkAt = t + 0.3; }
    if (st.blink > 0) { st.blink += dt / 0.15; if (st.blink >= 1) st.blink = 0; }
    const closed = st.blink > 0 ? Math.sin(st.blink * Math.PI) : 0;
    const cheer = st.hop >= 0 ? Math.sin(clamp(st.hop, 0, 1) * Math.PI) : 0;
    eyes.forEach(({ lid }) => { lid.rotation.x = -0.42 - cheer * 0.2 + closed * 1.9; });

    // fire sways
    const fire = uFire.value;
    crestBits.forEach(({ pv, rz, i }) => {
      pv.rotation.z = rz + Math.sin(t * (3 + i * 0.6) + i * 1.7) * (0.05 + fire * 0.05);
      pv.scale.set(1, 1 + Math.sin(t * (5 + i) + i) * 0.035 * (1 + fire * 2), 1);
    });
    tailBits.forEach(({ pv, i }) => {
      pv.quaternion.copy(pv.userData.q);
      pv.rotateZ(Math.sin(t * 2 + i * 1.3) * (0.05 + fire * 0.04));
      pv.rotateX(Math.sin(t * 1.5 + i * 0.9) * 0.05);
    });

    // arms: rest, flap in flight, wave hello, both up to cheer when tapped
    const flyAmp = st.flying;
    const flap = flyAmp > 0.02 ? (Math.sin(t * 17) * 0.5 + 0.5) * flyAmp : 0;
    let wave = 0;
    if (st.wave >= 0) {
      st.wave += dt / 2.1;
      wave = smooth(0, 0.16, st.wave) * (1 - smooth(0.84, 1, st.wave));
      if (st.wave >= 1) st.wave = -1;
    }
    if (t > st.ruffleAt && st.wave < 0 && st.hop < 0) { st.ruffle = 0; st.ruffleAt = t + 9 + Math.random() * 8; }
    let ruffle = 0;
    if (st.ruffle >= 0) { st.ruffle += dt / 0.9; ruffle = Math.sin(st.ruffle * Math.PI); if (st.ruffle >= 1) st.ruffle = -1; }
    arms.forEach(({ sh, hand, fingers, s }) => {
      const waving = s > 0 ? wave : 0;
      const z = 0.22 + ruffle * 0.12 + flap * 1.9 + waving * 2.35 + cheer * 2.2;
      sh.rotation.z = s * z;
      sh.rotation.x = -0.12 - waving * 0.25 - cheer * 0.15 + flap * 0.2;
      // the hand: waves side to side, fingers spread when it says hello or cheers
      hand.rotation.z = s * (waving * Math.sin(t * 13) * 0.45);
      const spread = 1 + (waving + cheer) * 0.6 + flap * 0.4;
      fingers.forEach(({ pv, a }) => { pv.rotation.z = Math.PI + a * s * spread; });
    });

    // grin: the lower beak drops when it waves or cheers
    lower.rotation.x = Math.PI / 2 + 0.42 + Math.max(wave, cheer) * 0.35 + Math.sin(t * 1.3) * 0.02;

    // legs: a small kick when cheering
    legs.forEach((lg, k) => { lg.rotation.x = cheer * (k ? 0.25 : -0.25); });

    // hop on tap
    let y = 0, sq = 1;
    if (st.hop >= 0) {
      st.hop += dt / 0.75;
      const p = st.hop;
      if (p < 0.14) sq = 1 - Math.sin(p / 0.14 * Math.PI) * 0.09;
      else if (p < 1) y = Math.sin((p - 0.14) / 0.86 * Math.PI) * 0.5;
      if (p >= 1) st.hop = -1;
    }
    root.rotation.z = damp(root.rotation.z, clamp(-st.flyX * 0.5, -0.5, 0.5), 8, dt);
    root.rotation.x = damp(root.rotation.x, clamp(st.flyY * 0.3, -0.3, 0.3) + flyAmp * 0.18, 8, dt);
    y += flyAmp * (0.15 + Math.sin(t * 17) * 0.06);

    // theme: fire follows the theme; going light it shrinks into ash and grows back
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
    shadow.material.opacity = clamp(1 - y * 1.3, 0.2, 1) * scale;
    shadow.scale.setScalar(1 - y * 0.35);

    // embers rise from the crown and the tail while it is on fire
    if (uFire.value > 0.3 && Math.random() < dt * 16 * uFire.value) {
      const src = Math.random() < 0.6 ? crestBits[(Math.random() * crestBits.length) | 0].pv : tailBits[(Math.random() * tailBits.length) | 0].pv;
      src.localToWorld(tmpV.set((Math.random() - 0.5) * 0.1, 0.5 + Math.random() * 0.4, 0));
      spawn(tmpV, (Math.random() - 0.5) * 0.3, 0.7 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2, 0.06 + Math.random() * 0.07, pick(SPARK.dark), 0.55 + Math.random() * 0.4);
    }
    for (let i = 0; i < EMBER_MAX; i++) {
      if (eLife[i] <= 0) continue;
      eLife[i] -= dt * eDecay[i];
      if (eLife[i] <= 0) { eLife[i] = 0; continue; }
      eVel[i * 3 + 1] -= dt * 0.25;
      eVel[i * 3] += Math.sin(t * 3 + i) * dt * 0.4;
      ePos[i * 3] += eVel[i * 3] * dt; ePos[i * 3 + 1] += eVel[i * 3 + 1] * dt; ePos[i * 3 + 2] += eVel[i * 3 + 2] * dt;
    }
    eg.attributes.position.needsUpdate = true; eg.attributes.aLife.needsUpdate = true;
    eg.attributes.aSize.needsUpdate = true; eg.attributes.aColor.needsUpdate = true;
  }

  const crestTop = () => crest.localToWorld(new THREE.Vector3(0, 0.7, 0));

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
    /** Tap: a jump with both arms up, sparks from the crown. */
    hop() { st.hop = 0; burst(16, crestTop(), 1.3, SPARK[st.themeTo]); },
    /** Hello: the right wing-arm goes up and waves. */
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
        for (let k = 0; k < 24; k++) spawn(c.set((Math.random() - 0.5) * 1.4, Math.random() * 2.4 - 1, 0.3), (Math.random() - 0.5) * 0.6, 0.4 + Math.random() * 0.8, 0, 0.08 + Math.random() * 0.08, k % 3 ? '#8a7a78' : '#ffb43f', 0.8 + Math.random() * 0.5);
      }
    },
    setPixelRatio(pr) { renderer.setPixelRatio(pr); renderer.setSize(BOX, BOX, false); uPx.value = BOX * pr * 0.5; },
    dispose() { renderer.dispose(); renderer.forceContextLoss?.(); },
  };
}
