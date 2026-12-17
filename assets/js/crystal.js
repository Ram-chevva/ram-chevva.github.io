/* The live crystal on the home page.
   A ball-and-spring model of the diamond structure, cut as an octahedron.
   Every atom is joined to its 4 nearest neighbors by a stiff spring and to its
   12 second neighbors by a weak one. Tapping an atom gives it a random kick and
   the model works out where that energy goes. */

import * as THREE from '../vendor/three.module.min.js';

const MATERIALS = {
  // speed: zone-center optical phonon frequency relative to diamond
  // (Raman lines at 1332, 520 and 300 cm-1)
  diamond:   { speed: 1,            text: '<b>Diamond</b> carries about 2,000 W/m·K. <span>Its light atoms and stiff bonds pass a vibration on almost at once.</span>' },
  silicon:   { speed: 520 / 1332,   text: '<b>Silicon</b> carries about 166 W/m·K. <span>Heavier atoms and softer bonds slow everything down.</span>' },
  germanium: { speed: 300 / 1332,   text: '<b>Germanium</b> carries about 65 W/m·K. <span>Same structure again, with the heaviest atoms of the three.</span>' },
};

const hero = document.querySelector('.hero');
const canvas = hero.querySelector('canvas');
const stage = hero.querySelector('.stage');
const output = hero.querySelector('output');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const small = Math.min(innerWidth, innerHeight) < 600;

/* ---------- build the crystal (lengths in units of the cubic cell) ---------- */
const RADIUS = small ? 2.9 : 3.35;

function build(R) {
  const c = 0.125; // center on the middle of a bond, so opposite faces match
  const basis = [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]];
  const pts = [];
  const n = Math.ceil(R) + 1;
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++)
    for (const b of basis) for (const s of [0, .25]) {
      const p = [i + b[0] + s - c, j + b[1] + s - c, k + b[2] + s - c];
      if (Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) <= R) pts.push(p);
    }
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  // drop atoms that hang on by a single bond
  const keep = pts.filter(p => pts.reduce((m, q) => m + (Math.abs(d2(p, q) - 0.1875) < 1e-6), 0) > 1);
  const near = [], next = [];
  for (let i = 0; i < keep.length; i++) for (let j = i + 1; j < keep.length; j++) {
    const d = d2(keep[i], keep[j]);
    if (Math.abs(d - 0.1875) < 1e-6) near.push([i, j]);
    else if (Math.abs(d - 0.5) < 1e-6) next.push([i, j]);
  }
  return { atoms: keep, near, next };
}

const { atoms, near, next } = build(RADIUS);
const N = atoms.length;
const home = new Float32Array(N * 3), u = new Float32Array(N * 3), v = new Float32Array(N * 3), f = new Float32Array(N * 3);
const energy = new Float32Array(N), heat = new Float32Array(N), pos = new Float32Array(N * 3);
atoms.forEach((p, i) => home.set(p, i * 3));

const pairs = [...near.map(p => [...p, 1]), ...next.map(p => [...p, 0.16])];
const P = pairs.length;
const pi = new Uint16Array(P), pj = new Uint16Array(P), pe = new Float32Array(P * 3), pk = new Float32Array(P);
pairs.forEach(([i, j, k], n) => {
  const e = [0, 1, 2].map(a => atoms[j][a] - atoms[i][a]);
  const l = Math.hypot(...e);
  pi[n] = i; pj[n] = j; pk[n] = k;
  pe.set(e.map(x => x / l), n * 3);
});

/* ---------- physics ---------- */
const DT = 0.2, DRAG = 0.02;
const REST = 0.4e-4;   // background jiggle when nothing is heated; 0 turns it off
const REACH = 0.045;   // the farthest an atom is drawn from its place, in cell units (a bond is 0.43)
const PACE = 12;       // how fast time runs; lower is calmer
let warmth = calm.matches ? 0 : REST;
const noise = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;

function step() {
  f.fill(0);
  for (let n = 0; n < P; n++) {
    const a = pi[n] * 3, b = pj[n] * 3, e = n * 3;
    const s = pk[n] * (pe[e] * (u[b] - u[a]) + pe[e + 1] * (u[b + 1] - u[a + 1]) + pe[e + 2] * (u[b + 2] - u[a + 2]));
    for (let c = 0; c < 3; c++) { const q = s * pe[e + c]; f[a + c] += q; f[b + c] -= q; }
  }
  const kick = Math.sqrt(2 * DRAG * warmth * DT);
  for (let i = 0; i < N * 3; i++) {
    v[i] += (f[i] - 0.015 * u[i] - DRAG * v[i]) * DT + (kick ? kick * noise() : 0);
    u[i] += v[i] * DT;
  }
  for (let i = 0; i < N; i++) {
    const k = i * 3, e = v[k] ** 2 + v[k + 1] ** 2 + v[k + 2] ** 2;
    energy[i] += (e - energy[i]) * 0.12;
  }
}

function warm(i, strength) {
  const x = home[i * 3], y = home[i * 3 + 1], z = home[i * 3 + 2];
  for (let j = 0; j < N; j++) {
    const d = Math.hypot(home[j * 3] - x, home[j * 3 + 1] - y, home[j * 3 + 2] - z);
    if (d > 0.5) continue;
    const s = strength * (d < 0.01 ? 1 : 0.6);
    for (let c = 0; c < 3; c++) v[j * 3 + c] += s * noise();
    energy[j] = Math.max(energy[j], s * s);
  }
}

/* ---------- drawing ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
} catch {
  document.documentElement.classList.add('no-webgl');
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, 1, 1, 200);
const body = new THREE.Group();
scene.add(body);

const HEAT = `
  vec3 ramp(float t){
    vec3 a=vec3(.80,.36,.40),b=vec3(.93,.27,.12),c=vec3(1.,.60,.16),d=vec3(1.,.83,.36),e=vec3(1.,.98,.90);
    t=clamp(t,0.,1.)*4.;
    return t<1.?mix(a,b,t):t<2.?mix(b,c,t-1.):t<3.?mix(c,d,t-2.):mix(d,e,t-3.);
  }
  vec3 shade(vec3 n,float h,float depth){
    vec3 base=ramp(h);
    float key=max(dot(n,normalize(vec3(-.45,.75,.6))),0.);
    float lit=.34+.78*key;
    vec3 col=base*mix(lit,1.08,h*.85)+vec3(1.,.9,.85)*pow(key,28.)*.35*(1.-h);
    return mix(col,vec3(.30,.02,.06),depth*.72*(1.-h*.8));
  }`;
const uniforms = { uNear: { value: 1 }, uFar: { value: 2 } };

const posAttr = new THREE.InstancedBufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
const heatAttr = new THREE.InstancedBufferAttribute(heat, 1).setUsage(THREE.DynamicDrawUsage);
const ball = new THREE.IcosahedronGeometry(1, small ? 2 : 3);
const balls = new THREE.InstancedBufferGeometry();
balls.setAttribute('position', ball.attributes.position);
balls.setAttribute('normal', ball.attributes.position.clone());
balls.setAttribute('iPos', posAttr);
balls.setAttribute('iHeat', heatAttr);
balls.instanceCount = N;
const atomMesh = new THREE.Mesh(balls, new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `attribute vec3 iPos; attribute float iHeat; uniform float uNear,uFar; varying vec3 vN; varying float vH,vD;
    void main(){ vH=iHeat; vN=normalize(normalMatrix*normal);
      vec4 p=modelViewMatrix*vec4(iPos+position*(.098+.05*iHeat),1.);
      vD=clamp((-p.z-uNear)/(uFar-uNear),0.,1.); gl_Position=projectionMatrix*p; }`,
  fragmentShader: `varying vec3 vN; varying float vH,vD; ${HEAT}
    void main(){ gl_FragColor=vec4(shade(normalize(vN),vH,vD),1.); }`,
}));

const B = near.length;
const ba = new Float32Array(B * 3), bb = new Float32Array(B * 3), bh = new Float32Array(B * 2);
const rod = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0);
const rods = new THREE.InstancedBufferGeometry();
rods.index = rod.index;
rods.setAttribute('position', rod.attributes.position);
const aAttr = new THREE.InstancedBufferAttribute(ba, 3).setUsage(THREE.DynamicDrawUsage);
const bAttr = new THREE.InstancedBufferAttribute(bb, 3).setUsage(THREE.DynamicDrawUsage);
const hAttr = new THREE.InstancedBufferAttribute(bh, 2).setUsage(THREE.DynamicDrawUsage);
rods.setAttribute('iA', aAttr); rods.setAttribute('iB', bAttr); rods.setAttribute('iH', hAttr);
rods.instanceCount = B;
const bondMesh = new THREE.Mesh(rods, new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `attribute vec3 iA,iB; attribute vec2 iH; uniform float uNear,uFar; varying vec3 vN; varying float vH,vD;
    void main(){ vec3 d=normalize(iB-iA), s=normalize(cross(d,abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))), t=cross(s,d);
      vec3 o=s*position.x+t*position.z; vH=mix(iH.x,iH.y,position.y); vN=normalize(normalMatrix*o);
      vec4 p=modelViewMatrix*vec4(mix(iA,iB,position.y)+o*(.03+.012*vH),1.);
      vD=clamp((-p.z-uNear)/(uFar-uNear),0.,1.); gl_Position=projectionMatrix*p; }`,
  fragmentShader: `varying vec3 vN; varying float vH,vD; ${HEAT}
    void main(){ gl_FragColor=vec4(shade(normalize(vN),vH*.92,vD)*.94,1.); }`,
}));
atomMesh.frustumCulled = bondMesh.frustumCulled = false;
body.add(atomMesh, bondMesh);

function write() {
  // the color carries the energy; the drawn movement is kept small so the crystal stays readable
  for (let i = 0; i < N; i++) {
    const k = i * 3, d = Math.hypot(u[k], u[k + 1], u[k + 2]), s = d > 1e-9 ? REACH * Math.tanh(d / REACH) / d : 0;
    for (let c = 0; c < 3; c++) pos[k + c] = home[k + c] + u[k + c] * s;
  }
  const low = 1.1e-3, span = Math.log(0.16 / low);
  for (let i = 0; i < N; i++) heat[i] = Math.min(1, Math.max(0, Math.log(Math.max(energy[i], 1e-9) / low) / span));
  near.forEach(([i, j], n) => {
    for (let c = 0; c < 3; c++) { ba[n * 3 + c] = pos[i * 3 + c]; bb[n * 3 + c] = pos[j * 3 + c]; }
    bh[n * 2] = heat[i]; bh[n * 2 + 1] = heat[j];
  });
  for (const a of [posAttr, heatAttr, aAttr, bAttr, hAttr]) a.needsUpdate = true;
}

/* Fit the crystal to the empty area left for it, whatever the screen shape */
let box = { w: 1, h: 1, cx: 0, cy: 0, r: 1 };
function fit() {
  const a = hero.getBoundingClientRect(), s = stage.getBoundingClientRect();
  const w = Math.round(a.width), h = Math.round(a.height);
  box = { w, h, cx: s.left - a.left + s.width / 2, cy: s.top - a.top + s.height / 2, r: Math.min(s.width * 0.56, s.height * 0.53) };
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  const focal = h / 2 / Math.tan(camera.fov * Math.PI / 360);
  const dist = RADIUS * focal / box.r;
  camera.aspect = w / h;
  camera.near = Math.max(0.1, dist - RADIUS * 2); camera.far = dist + RADIUS * 2;
  camera.position.z = dist;
  camera.setViewOffset(w, h, w / 2 - box.cx, h / 2 - box.cy, w, h);
  uniforms.uNear.value = dist - RADIUS * 0.75; uniforms.uFar.value = dist + RADIUS * 1.05;
}

/* ---------- pointer ---------- */
let yaw = 0.5, tilt = 0.32, spin = 0;
const q = new THREE.Vector3();
function pick(x, y, reach) {
  let best = -1, score = Infinity;
  for (let i = 0; i < N; i++) {
    q.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(body.matrixWorld);
    const depth = camera.position.z - q.z;
    q.project(camera);
    const d = Math.hypot((q.x + 1) / 2 * box.w - x, (1 - q.y) / 2 * box.h - y);
    if (d < reach && d + depth * 9 < score) { score = d + depth * 9; best = i; }
  }
  return best;
}
const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
let held = null, lastHover = 0;

canvas.addEventListener('pointerdown', e => { held = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, moved: false }; });
addEventListener('pointermove', e => {
  if (held) {
    if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 7) { held.moved = true; canvas.classList.add('turning'); }
    if (held.moved) {
      spin = (e.clientX - held.px) * 0.009;
      yaw += spin;
      tilt = Math.max(-1.2, Math.min(1.2, tilt + (e.clientY - held.py) * 0.006));
    }
    held.px = e.clientX; held.py = e.clientY;
  } else if (e.pointerType === 'mouse' && e.target === canvas && e.timeStamp - lastHover > 70) {
    const i = pick(...at(e), 16);
    if (i >= 0) { warm(i, 0.09); lastHover = e.timeStamp; }
  }
});
addEventListener('pointerup', e => {
  if (held && !held.moved) { const i = pick(...at(e), 46); if (i >= 0) warm(i, 0.52); }
  held = null; canvas.classList.remove('turning');
});
addEventListener('pointercancel', () => { held = null; canvas.classList.remove('turning'); });

hero.querySelector('.heat-it').addEventListener('click', () => {
  const i = pick(box.cx + (Math.random() - 0.5) * box.r, box.cy + (Math.random() - 0.5) * box.r * 0.8, box.r);
  if (i >= 0) warm(i, 0.56);
});

let speed = 1;
hero.querySelectorAll('input[name=material]').forEach(r => r.addEventListener('change', () => use(r.value)));
function use(name) { speed = MATERIALS[name].speed; output.innerHTML = MATERIALS[name].text; }
use(hero.querySelector('input[name=material]:checked').value);

/* ---------- loop: runs only while the crystal is on screen ---------- */
let last = 0, owed = 0, raf = 0, visible = true;
function advance(seconds) {
  owed += Math.min(seconds, 0.05) * PACE * speed;
  while (owed >= DT) { step(); owed -= DT; }
  if (!held) { spin *= 0.94; yaw += spin + (calm.matches ? 0 : seconds * 0.09); }
  body.rotation.set(tilt, yaw, 0);
  body.updateMatrixWorld();
  write();
}
function frame(t) {
  raf = requestAnimationFrame(frame);
  advance(Math.min((t - last) / 1000, 0.05)); last = t;
  renderer.render(scene, camera);
}
function run() {
  const go = visible && !document.hidden;
  if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
}

if (renderer) {
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); visible = false; run(); document.documentElement.classList.add('no-webgl'); });
  new ResizeObserver(fit).observe(hero);
  new ResizeObserver(fit).observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(hero);
  document.addEventListener('visibilitychange', run);
  calm.addEventListener('change', () => { warmth = calm.matches ? 0 : REST; });
  fit(); advance(0.001); run();
  // one pulse on arrival, so the idea is visible before anyone touches it
  setTimeout(() => { const i = pick(box.cx - box.r * 0.35, box.cy - box.r * 0.1, box.r); if (i >= 0) warm(i, 0.6); }, 700);
  window.__crystal = { advance, shift: () => { let m = 0; for (let i = 0; i < N * 3; i++) m = Math.max(m, Math.abs(pos[i] - home[i])); return m; }, warm, pick, box: () => box, draw: () => renderer.render(scene, camera), stop: () => { visible = false; run(); } };
}
