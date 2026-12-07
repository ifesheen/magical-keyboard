import * as THREE from 'three';
import { RoomEnvironment } from 'three/room';
import * as M from './models.js';
import { FACES, drawBubble } from './pixels.js';
import { sound } from './sound.js';
import * as F from './festive.js';
import { backdrop } from './backdrop.js';
import { makeDiorama } from './dioramas.js';
import { THEMES, ORDER } from './themes.js';

const { clay, chrome, mesh, softBox } = M;
const $ = (s) => document.querySelector(s);
const canvas = $('#scene');
const bubble = $('#bubble');
const live = $('#live');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (e) {
  $('#fallback').hidden = false;
  throw e;
}
let pixelRatio = Math.min(devicePixelRatio, 1.6);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const hemi = new THREE.HemisphereLight(0xffffff, 0x8d7f98, 0.92);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3e4, 1.55);
sun.position.set(-5, 12, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
sun.shadow.radius = 6;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun);
const rimLight = new THREE.DirectionalLight(0xffd9ec, 0.75);
rimLight.position.set(6, 5, -7);
scene.add(rimLight);

/* ================= keyboard body ================= */
const U = 1.7;                       // one key cell
const board = new THREE.Group();     // everything that turns together
board.rotation.y = -0.4;
scene.add(board);

// colours ease towards their target instead of jumping
const tweens = new Map();
function dye(mats, hex) {
  for (const m of mats) {
    if (!tweens.has(m)) { m.color.set(hex); tweens.set(m, m.color.clone()); }
    else tweens.get(m).set(hex);
  }
}

function woodTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#8d5b3b';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 150; i++) {
    g.strokeStyle = i % 3 ? `rgba(64,32,16,${rand(0.12, 0.4)})` : `rgba(210,160,110,${rand(0.1, 0.3)})`;
    g.lineWidth = rand(0.8, 5);
    const y = rand(0, 512), a = rand(2, 12), p = rand(0, 6);
    g.beginPath();
    for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin(x / 90 + p) * a);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const wood = woodTexture();

const CASES = {
  silver: { body: 0xbbb7c1, lower: 0xbbb7c1, plate: 0x83818c, metal: 0.5, rough: 0.42, map: null },
  pink:   { body: 0xe2a9c6, lower: 0xe2a9c6, plate: 0xb9839f, metal: 0.45, rough: 0.36, map: null },
  wood:   { body: 0xffffff, lower: 0xffffff, plate: 0x6b4631, metal: 0.0, rough: 0.55, map: wood },
  lime:   { body: 0xf1efec, lower: 0xa4da5f, plate: 0xb9bcb4, metal: 0.15, rough: 0.3, map: null },
};
const bodyMat = new THREE.MeshStandardMaterial({ envMapIntensity: 0.7, vertexColors: true });
const plateMat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.3, envMapIntensity: 0.5 });

const BW = U * 4 + 0.75, BD = U * 3 + 0.75;
const body = mesh(softBox(BW, 0.64, BD, 0.27, 0.02, 72), bodyMat, 0, -0.32, 0);
const bodyY = body.geometry.attributes.position;
body.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(bodyY.count * 3), 3));
const plate = mesh(softBox(U * 4 + 0.14, 0.12, U * 3 + 0.14, 0.05, 0, 40), plateMat, 0, -0.034, 0);
body.receiveShadow = plate.receiveShadow = true;
const slot = mesh(softBox(0.52, 0.09, 0.04, 0.018, 0, 8), clay(0xfaf9f4, { emissive: 0x555550 }), -BW / 2 + 0.78, -0.31, BD / 2 - 0.012);
board.add(body, plate, slot);

function setCase(name) {
  const c = CASES[name];
  const top = new THREE.Color(c.body), bottom = new THREE.Color(c.lower);
  const colors = body.geometry.attributes.color;
  for (let i = 0; i < colors.count; i++) {
    const col = bodyY.getY(i) < -0.04 ? bottom : top;
    colors.setXYZ(i, col.r, col.g, col.b);
  }
  colors.needsUpdate = true;
  bodyMat.metalness = c.metal;
  bodyMat.roughness = c.rough;
  bodyMat.map = c.map;
  bodyMat.needsUpdate = true;
  plateMat.color.set(c.plate);
}
setCase('silver');

// soft contact shadow under the board
{
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.filter = 'blur(22px)';
  g.fillStyle = 'rgba(40,24,52,.4)';
  g.beginPath();
  g.roundRect(46, 56, 164, 144, 30);
  g.fill();
  const s = new THREE.Mesh(new THREE.PlaneGeometry(BW * 1.55, BD * 1.75), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  s.rotation.x = -Math.PI / 2;
  s.position.set(0.25, -0.9, 0.35);
  board.add(s);
}

/* ================= keys ================= */
const keys = {};
const hitMeshes = [];

function label(w, h, draw, res = 256) {
  const c = document.createElement('canvas');
  c.width = Math.round(res * (w / h));
  c.height = res;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const paint = (fn) => { g.clearRect(0, 0, c.width, c.height); fn(g, c.width, c.height); tex.needsUpdate = true; };
  paint(draw);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  plane.rotation.x = -Math.PI / 2;
  plane.renderOrder = 2;
  return { plane, paint };
}

const text = (str, color, weight, size) => (g, w, h) => {
  g.fillStyle = color;
  g.font = `${weight} ${h * size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(str, w / 2, h / 2 + h * 0.02);
};

/** col/row are grid cells (0..3, 0..2); span is the width in cells. */
function makeKey(id, name, col, row, span, mat, { h = 0.98, inset = 0.2, r = 0.2 } = {}) {
  const g = new THREE.Group();
  g.position.set((col + span / 2 - 2) * U, 0.03, (row - 1) * U);
  const w = span * U - 0.13, d = U - 0.13;
  const cap = mesh(softBox(w, h, d, r, inset, span > 1 ? 44 : 28), mat, 0, h / 2, 0);
  cap.receiveShadow = true;
  cap.userData.key = id;
  g.add(cap);
  board.add(g);
  hitMeshes.push(cap);
  return (keys[id] = { id, name, group: g, cap, w, d, h, press: 0, hover: 0, baseY: 0.03 });
}

function addLabel(key, w, h, draw, z = 0) {
  const l = label(w, h, draw);
  l.plane.position.set(0, key.h + 0.006, z);
  key.group.add(l.plane);
  return l;
}

const keyMat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.64, metalness: 0, envMapIntensity: 0.45, ...o });

const FONTS = [
  ['500', '"Helvetica Neue", Helvetica, Arial, sans-serif', 'normal'],
  ['400', 'Didot, "Bodoni 72", Georgia, serif', 'italic'],
  ['700', 'ui-monospace, "SF Mono", Menlo, monospace', 'normal'],
  ['800', '"SF Pro Rounded", ui-rounded, "Arial Rounded MT Bold", sans-serif', 'normal'],
  ['700', '"Snell Roundhand", "Savoye LET", cursive', 'normal'],
];
let fontIdx = 0;

const word = (str, size) => (ink) => (g, w, h) => {
  const [weight, family, style] = FONTS[fontIdx];
  g.fillStyle = ink;
  g.font = `${style} ${weight} ${h * size}px ${family}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(str, w / 2, h / 2);
};

// 1 — arrow: turns the keyboard around
const arrow = makeKey('arrow', 'Arrow — turn the keyboard around', 3, 2, 1, keyMat(0xbcd87c));
const arrowPatch = addLabel(arrow, 0.85, 0.85, () => {}).paint;
const arrowArt = (ink) => (g, w, h) => {
  g.strokeStyle = ink;
  g.lineWidth = w * 0.075;
  g.beginPath();
  g.moveTo(w * 0.24, h * 0.72);
  g.lineTo(w * 0.72, h * 0.28);
  g.moveTo(w * 0.36, h * 0.28);
  g.lineTo(w * 0.72, h * 0.28);
  g.lineTo(w * 0.72, h * 0.62);
  g.stroke();
};

// 2 — snow globe: four seasons
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xdfe9f7, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1,
  clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5, depthWrite: false,
});
const globe = makeKey('globe', 'Snow globe — change the season', 1, 2, 2, glassMat, { h: 1.08, inset: 0.17, r: 0.24 });
globe.cap.castShadow = false;
globe.cap.renderOrder = 4;
const globeFloor = mesh(softBox(globe.w - 0.12, 0.07, globe.d - 0.12, 0.03, 0, 20), keyMat(0x676b84, { transparent: true, opacity: 0.9 }), 0, 0.05, 0);
globe.group.add(globeFloor);

// frost that settles on the glass and can be wiped away
const frostCanvas = document.createElement('canvas');
frostCanvas.width = 256;
frostCanvas.height = 128;
const frostG = frostCanvas.getContext('2d');
const frostTex = new THREE.CanvasTexture(frostCanvas);
frostTex.colorSpace = THREE.SRGBColorSpace;
const frost = mesh(globe.cap.geometry, new THREE.MeshStandardMaterial({ map: frostTex, transparent: true, opacity: 0, roughness: 0.8, emissive: 0x4a505c, depthWrite: false }), 0, globe.h / 2, 0, 1.008);
frost.castShadow = false;
frost.renderOrder = 5;
frost.visible = false;
globe.group.add(frost);
let frostAge = -1;

function frostOver() {
  frostG.globalCompositeOperation = 'source-over';
  frostG.clearRect(0, 0, 256, 128);
  frostG.fillStyle = 'rgba(232,240,250,.96)';
  frostG.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 500; i++) {
    frostG.fillStyle = `rgba(255,255,255,${rand(0.2, 0.9)})`;
    frostG.beginPath();
    frostG.arc(rand(0, 256), rand(0, 128), rand(0.5, 2.5), 0, 7);
    frostG.fill();
  }
  frostTex.needsUpdate = true;
  frost.visible = true;
  frostAge = 0;
}
function wipe(u, v, r) {
  if (frostAge < 0) return;
  const x = u * 256, y = (1 - v) * 128;
  const grad = frostG.createRadialGradient(x, y, r * 0.35, x, y, r);
  grad.addColorStop(0, 'rgba(0,0,0,.95)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  frostG.globalCompositeOperation = 'destination-out';
  frostG.fillStyle = grad;
  frostG.beginPath();
  frostG.arc(x, y, r, 0, 7);
  frostG.fill();
  frostTex.needsUpdate = true;
}

// 3 — the talking face
const faceKey = makeKey('face', 'Face — make it talk', 1, 0, 1, keyMat(0xd3dfea));
const facePatch = addLabel(faceKey, 1.1, 0.72, () => {}, 0.02).paint;
const beeModel = M.bee();
beeModel.position.set(0.34, 0.8, 0.82);
beeModel.scale.setScalar(1.15);
faceKey.group.add(beeModel);

function paintFace(name) {
  const f = FACES[name];
  facePatch((g, w, h) => {
    const s = Math.floor(Math.min(w / 15, h / 9));
    const ox = (w - s * 15) / 2, oy = (h - s * 9) / 2;
    f.rows.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.') return;
      g.fillStyle = c === 'a' ? f.accent : f.ink;
      g.fillRect(ox + i * s, oy + j * s, s + 0.5, s + 0.5);
    }));
  });
}

// 4 — weather
const weatherKey = makeKey('weather', 'Cloud — change the weather', 2, 1, 1,
  new THREE.MeshPhysicalMaterial({ color: 0xcfe2f4, roughness: 0.12, transparent: true, opacity: 0.42, clearcoat: 1, envMapIntensity: 1.2, depthWrite: false }),
  { h: 0.8 });
weatherKey.cap.renderOrder = 3;
const weatherIcon = new THREE.Group();
weatherIcon.position.set(0, 0.36, 0);
weatherKey.group.add(weatherIcon);

function setWeatherIcon(kind) {
  weatherIcon.clear();
  const white = clay(0xffffff, { emissive: 0x44464e });
  const c = M.cloud(white);
  c.scale.setScalar(0.66);
  c.rotation.x = -0.55;
  if (kind === 'sun') {
    weatherIcon.add(mesh(new THREE.SphereGeometry(0.24, 20, 16), clay(0xf8cf55, { emissive: 0x7a5200 })));
    c.scale.setScalar(0.36);
    c.position.set(0.22, -0.05, 0.22);
    weatherIcon.add(c);
    return;
  }
  weatherIcon.add(c);
  const drop = kind === 'rain' ? clay(0x74a9e6) : white;
  if (kind === 'wind') {
    for (let i = 0; i < 3; i++) {
      const line = mesh(new THREE.CapsuleGeometry(0.025, 0.4 - i * 0.07, 4, 8), white, 0.08 * i - 0.08, -0.22, 0.12 * i - 0.08);
      line.rotation.z = Math.PI / 2;
      weatherIcon.add(line);
    }
  } else {
    for (let i = 0; i < 4; i++) {
      weatherIcon.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), drop, -0.24 + i * 0.16, -0.25 - (i % 2) * 0.05, 0.14, 1, kind === 'rain' ? 1.8 : 1, 1));
    }
  }
}

// 5 — Aa: changes the lettering and the wallpaper
const aa = makeKey('aa', 'Aa — change lettering and wallpaper', 2, 0, 2, keyMat(0xdedcd6), { h: 1.08 });
const aaPatch = addLabel(aa, 1.2, 0.6, () => {}, -0.04).paint;

// 6 — play: a little tune
const play = makeKey('play', 'Play — hear a little tune', 0, 1, 2, keyMat(0xe398bd), { h: 1.08 });
const playPatch = addLabel(play, 1.7, 0.7, () => {}).paint;

// 7 — ?: a note for you
const ask = makeKey('ask', 'Question mark — a note for you', 0, 2, 1, keyMat(0x29282e, { roughness: 0.26, envMapIntensity: 0.75 }), { h: 1.02, inset: 0.23 });
const askPatch = addLabel(ask, 0.8, 0.8, () => {}, -0.06).paint;

// 8 — the little key with something growing on it
const bloomKey = makeKey('bloom', 'Garden — grow a meadow', 3, 1, 1, keyMat(0xc0db84), { h: 0.95 });
const topper = new THREE.Group();
topper.position.set(0, bloomKey.h, -0.05);
bloomKey.group.add(topper);

// 9 — chrome sparkle
const star = makeKey('star', 'Sparkle — burst of stars', 0, 0, 1, chrome(0x9c9ba6), { h: 1.02, r: 0.15, inset: 0.18 });
const starTop = mesh(softBox(star.w - 0.5, 0.06, star.d - 0.5, 0.028, 0, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.7, roughness: 0.22, envMapIntensity: 1.5 }), 0, star.h - 0.005, 0);
starTop.userData.key = 'star';
star.group.add(starTop);
hitMeshes.push(starTop);
addLabel(star, 0.7, 0.7, (g, w, h) => {
  g.fillStyle = '#4a4952';
  g.beginPath();
  g.moveTo(w / 2, h * 0.08);
  for (const [cx, cy, x, y] of [[0.54, 0.46, 0.92, 0.5], [0.54, 0.54, 0.5, 0.92], [0.46, 0.54, 0.08, 0.5], [0.46, 0.46, 0.5, 0.08]]) {
    g.quadraticCurveTo(w * cx, h * cy, w * x, h * y);
  }
  g.fill();
}).plane.position.y = star.h + 0.032;

/* ================= seasons ================= */
/* floating shapes that hang around the board (do not turn with it) */
const floatRoot = new THREE.Group();
scene.add(floatRoot);
// [screen x, screen y, depth, size] in half-viewport units
const FLOAT_SPOTS = [[-0.8, 0.52, -4, 0.85], [0.66, 0.68, -5, 0.8], [0.84, 0.02, -6, 0.75]];

/* seasonal scene groups, each pops in and out */
const popping = [];
function pop(obj, to, delay = 0, onDone) {
  popping.push({ obj, from: obj.userData.pop ?? (to ? 0 : 1), to, t: -delay, base: obj.userData.base ?? obj.scale.x, onDone });
  obj.userData.base ??= obj.scale.x;
  if (to) { obj.userData.pop = 0; obj.scale.setScalar(0.0001); }
}
const backOut = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

let season = 'winter';   // chosen with the snow globe
let theme = 'winter';    // what is on screen: snow always brings Christmas
let faceIdx = 0;
let current = null;

const diorama = new THREE.Group();
diorama.position.y = 0.11;
globe.group.add(diorama);

function retire(set) {
  for (const o of set.items) pop(o, 0, rand(0, 0.12), () => o.removeFromParent());
  for (const f of set.floats) pop(f.obj, 0, 0, () => f.obj.removeFromParent());
}

function paintKeys() {
  const t = THEMES[theme];
  for (const [id, color] of Object.entries(t.keys)) {
    // the two glass keys stay clear
    if (id !== 'globe' && id !== 'weather') dye([keys[id].cap.material], color);
  }
  arrowPatch(arrowArt(t.ink.arrow[0]));
  aaPatch(word('Aa', 0.66)(t.ink.aa[0]));
  playPatch(word('play', 0.62)(t.ink.play[0]));
  askPatch(word('?', 0.68)(t.ink.ask[0]));
}

function buildTheme(name, instant = false) {
  theme = name;
  const def = THEMES[name];
  // stars from the previous season leave with it
  if (current) { bursts.forEach((b) => b.obj.removeFromParent()); bursts.length = 0; retire(current); }
  const set = (current = { items: [], floats: [], halos: [] });
  const track = (obj, delay) => { set.items.push(obj); if (!instant) pop(obj, 1, delay); return obj; };
  const place = (parent) => (obj, x, y, z, s = 1, sway = true) => {
    obj.position.set(x, y, z);
    obj.scale.multiplyScalar(s);
    if (sway) obj.userData.sway = rand(0, 6);
    parent.add(obj);
    if (obj.userData.halos) set.halos.push(...obj.userData.halos);
    return track(obj, 0.18 + rand(0, 0.35));
  };

  def.decor(place(board), { BW, BD, SIDE: BW / 2, BACK: -BD / 2 });

  const island = makeDiorama(name);
  set.ticks = island.userData.ticks;
  diorama.add(island);
  track(island, 0.1);

  const top = def.topper();
  topper.add(top);
  track(top, 0.3);

  if (name === 'winter') {
    const hat = F.santaHat();
    hat.rotation.z = -0.18;
    place(aa.group)(hat, aa.w / 2 - 0.45, aa.h - 0.02, -0.2, 1.15, false);
  }

  FLOAT_SPOTS.forEach((spot, i) => {
    const obj = def.floats([0, 5, 2][i]);
    const holder = new THREE.Group();
    holder.add(obj);
    floatRoot.add(holder);
    set.floats.push({ obj: holder, inner: obj, spot, phase: i * 1.7, spin: rand(0.25, 0.6) * (i % 2 ? 1 : -1) });
    if (!instant) pop(holder, 1, 0.1 + i * 0.07);
  });

  dye([globeFloor.material], def.globeFloor);
  paintKeys();
  beeModel.visible = name === 'summer';
  faceIdx = 0;
  paintFace(def.faces[0][0]);
  document.body.dataset.theme = name;
}

/* ================= falling particles ================= */
const MAXP = 260;
const flakeGeo = new THREE.IcosahedronGeometry(0.036, 1);
const fallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, emissive: 0x2c2c30 });
const fallMesh = new THREE.InstancedMesh(flakeGeo, fallMat, MAXP);
fallMesh.frustumCulled = false;
scene.add(fallMesh);
const falls = Array.from({ length: MAXP }, () => ({ x: rand(-6, 6), y: rand(-0.5, 5), z: rand(-5, 1.5), p: rand(0, 6), s: rand(0.5, 1.5) }));

const GN = 130;
const globeDrops = new THREE.InstancedMesh(flakeGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x555560, roughness: 0.6 }), GN);
globe.group.add(globeDrops);
const drops = Array.from({ length: GN }, () => ({ x: rand(-1.3, 1.3), y: rand(0.12, 0.86), z: rand(-0.52, 0.52), p: rand(0, 6), s: rand(0.4, 1) }));

let weather = 'snow';
/** Sets the weather and rebuilds the scenery when it changes the theme. */
function setScene(kind, instant = false) {
  weather = kind;
  setWeatherIcon(kind);
  const next = kind === 'snow' ? 'winter' : season;
  const changed = next !== theme || !current;
  if (changed) buildTheme(next, instant);
  backdrop.set(next, kind);
  return changed;
}

const dummy = new THREE.Object3D();
function updateParticles(t, dt) {
  const def = THEMES[theme].fall;
  fallMat.color.set(weather === 'rain' ? 0xa9cdf6 : def.color);
  const blow = weather === 'wind' ? 1.6 : 0;
  const rain = weather === 'rain';
  for (let i = 0; i < MAXP; i++) {
    const f = falls[i];
    f.y -= (rain ? 4.2 : def.speed * (0.6 + f.s * 0.5)) * dt * (calm ? 0.25 : 1);
    f.x += (Math.sin(t + f.p) * 0.12 + blow) * dt;
    if (f.y < -0.6) { f.y = 5; f.x = rand(-6, 6); }
    if (f.y > 5.1) f.y = -0.5;
    if (f.x > 6.2) f.x = -6.2;
    const visible = i < (rain ? 90 : Math.round(def.count * 0.3));
    const s = visible ? f.s * (rain ? 0.5 : def.size) : 0;
    const flat = !rain && (theme === 'spring' || theme === 'autumn');
    dummy.position.set(f.x, f.y, f.z - 1.6);
    dummy.rotation.set(flat ? t + f.p : 0, 0, flat ? t * 0.7 + f.p : 0);
    dummy.scale.set(s * (flat ? 1.8 : 1), s * (rain ? 5 : 1), s * (flat ? 0.35 : 1));
    dummy.updateMatrix();
    fallMesh.setMatrixAt(i, dummy.matrix);
  }
  fallMesh.instanceMatrix.needsUpdate = true;

  const wet = weather === 'rain', sunny = weather === 'sun';
  globeDrops.material.color.set(wet ? 0x9cc4f2 : weather === 'snow' ? 0xffffff : THEMES[theme].fall.color);
  for (let i = 0; i < GN; i++) {
    const d = drops[i];
    dummy.rotation.set(0, 0, 0);
    d.y -= (wet ? 1.8 : sunny ? 0.03 : 0.13) * dt * (calm ? 0.3 : 1);
    d.x += (Math.sin(t * 1.3 + d.p) * 0.05 + blow * 0.35) * dt;
    if (d.y < 0.14) { d.y = 0.86; d.x = rand(-1.35, 1.35); }
    if (d.x > 1.38) d.x = -1.38;
    const s = i < (sunny ? 18 : wet ? 80 : 55) ? d.s * 0.4 : 0;
    dummy.position.set(d.x, d.y, d.z);
    dummy.scale.set(s, s * (wet ? 3.5 : 1), s);
    dummy.updateMatrix();
    globeDrops.setMatrixAt(i, dummy.matrix);
  }
  globeDrops.instanceMatrix.needsUpdate = true;
}

/* ================= speech bubble ================= */
let say = { text: '', shown: 0, at: 0 };
function speak(str) {
  say = { text: str, shown: calm ? str.length : 0, at: performance.now() };
  drawBubble(bubble, str, say.shown);
  live.textContent = str;
}

/* ================= burst of seasonal stars ================= */
const bursts = [];
function burst(origin, n, make) {
  for (let i = 0; i < n; i++) {
    const s = make(i);
    s.position.copy(origin);
    const size = rand(0.75, 1.25);
    s.scale.multiplyScalar(size);
    scene.add(s);
    const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
    bursts.push({ obj: s, v: new THREE.Vector3(Math.cos(a) * rand(1.2, 4), rand(3.5, 8), Math.sin(a) * rand(0.5, 2.2)), life: rand(1.7, 2.4), spin: rand(-4, 4) });
  }
}

/* ================= actions ================= */
const NOTES = [
  'ctrl + create.', 'shift + dream.', 'make something small today.', 'esc the overthinking.',
  'save your silly ideas.', 'you are not behind.', 'press play, then see.', 'rest is a feature.',
];
let noteIdx = 0, noteTimer = 0;
const note = $('#note');
function showNote() {
  $('#noteText').textContent = NOTES[noteIdx++ % NOTES.length];
  note.classList.remove('show');
  void note.offsetWidth;
  note.classList.add('show');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => note.classList.remove('show'), 7000);
}
note.addEventListener('click', () => { note.classList.remove('show'); backdrop.stop('ask'); });

function quiet(except) {
  for (const n of ['star', 'play', 'ask']) if (n !== except) backdrop.stop(n);
}
const above = (key, y = 1.3) => key.group.getWorldPosition(new THREE.Vector3()).setY(y);

let spin = null;
const WEATHERS = ['snow', 'rain', 'sun', 'wind'];
let songs = 0;
const ACTIONS = {
  arrow() {
    spin = { from: view.targetAz, t: 0 };
    backdrop.trigger('arrow');
    sound.whoosh();
  },
  globe() {
    season = ORDER[(ORDER.indexOf(season) + 1) % ORDER.length];
    frostAge = -1;
    frost.visible = false;
    setScene(THEMES[season].weather);
    quiet();
    backdrop.trigger('globe');
    speak(THEMES[theme].faces[0][1]);
    sound.chime(ORDER.indexOf(season));
    live.textContent = season;
  },
  face() {
    const list = THEMES[theme].faces;
    faceIdx = (faceIdx + 1) % list.length;
    paintFace(list[faceIdx][0]);
    speak(list[faceIdx][1]);
    backdrop.trigger('face', THEMES[theme].washes[faceIdx % 3]);
    sound.talk(list[faceIdx][1].length);
  },
  weather() {
    const kind = WEATHERS[(WEATHERS.indexOf(weather) + 1) % WEATHERS.length];
    const changed = setScene(kind);
    quiet();
    if (changed) backdrop.trigger('globe');
    frostOver();
    speak({ snow: 'SNOW!', rain: 'RAIN', sun: 'SUNNY', wind: 'WHOOSH' }[kind]);
    sound.whoosh();
  },
  aa() {
    fontIdx = (fontIdx + 1) % FONTS.length;
    paintKeys();
    quiet();
    backdrop.pattern();
    sound.chime(1);
  },
  play() {
    quiet('play');
    const seconds = sound.tune(theme, (i) => {
      const order = ['star', 'face', 'aa', 'bloom', 'arrow', 'globe', 'ask', 'play', 'weather'];
      keys[order[i % order.length]].press = 0.7;
    });
    backdrop.lasts('play', seconds);
    speak(['LA LA', 'DO RE MI', 'TRA LA', 'HUM HUM', 'DOO DOO'][songs++ % 5]);
  },
  ask() {
    quiet('ask');
    backdrop.trigger('ask');
    showNote();
  },
  bloom() {
    quiet();
    backdrop.trigger('bloom');
    current.items.forEach((o, i) => pop(o, 1, i * 0.02));
    burst(above(bloomKey), 10, THEMES[theme].burst);
    sound.chime(2);
  },
  star() {
    quiet('star');
    backdrop.trigger('star');
    burst(above(star), 26, THEMES[theme].burst);
    current.floats.forEach((f) => (f.boost = 9));
    sound.sparkle();
  },
};

function pressKey(id) {
  keys[id].press = 1;
  sound.click();
  ACTIONS[id]();
}

/* ================= camera & input ================= */
const view = { az: 0, el: 0.66, zoom: 1, targetAz: 0, targetEl: 0.66, targetZoom: 1 };
let fitDist = 30;
const LOOK = new THREE.Vector3(0, 0.9, 0);

let wasPortrait = false;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  // on wide screens the board takes ~60% of the width; on narrow ones the whole
  // turned board and its decorations (about 9.3 units) have to fit
  const wide = BW / (2 * tan * camera.aspect * 0.62);
  const portrait = camera.aspect < 0.8;
  board.rotation.y = portrait ? -0.2 : -0.4;
  if (portrait !== wasPortrait) {
    view.el = view.targetEl = portrait ? 0.95 : 0.66;
    wasPortrait = portrait;
  }
  const narrow = (portrait ? 8.5 : 9.3) / (2 * tan * camera.aspect);
  const blend = clamp((camera.aspect - 0.8) / 0.5, 0, 1);
  // short screens (a phone on its side) keep room for the buttons
  const tall = (h < 500 ? 7.7 : 6.5) / (2 * tan * 0.76);
  fitDist = Math.max(narrow + (wide - narrow) * blend, tall);
}
addEventListener('resize', resize);
resize();

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(hitMeshes, false)[0];
}

const pointers = new Map();
let drag = null, pinch = 0, hovered = null;

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
  if (pointers.size === 1) {
    const hit = pick(e);
    drag = { x: e.clientX, y: e.clientY, moved: 0, key: hit?.object.userData.key };
  } else {
    drag = null;
    const [a, b] = [...pointers.values()];
    pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  $('#about').hidden = true;
  $('#aboutBtn').setAttribute('aria-expanded', 'false');
});

canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, e);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (pinch) view.targetZoom = clamp((view.targetZoom * d) / pinch, 0.65, 2.1);
    pinch = d;
    return;
  }
  const wiping = frostAge >= 0;
  if (wiping) {
    const hit = pick(e);
    if (hit?.object === globe.cap && hit.uv) {
      wipe(hit.uv.x, hit.uv.y, 34);
      if (drag?.key === 'globe') drag.wiped = true;
    }
  }
  if (!drag) {
    hovered = pick(e)?.object.userData.key || null;
    return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (drag.wiped || (wiping && drag.key === 'globe')) return;
  if (drag.moved > 6) {
    canvas.classList.add('dragging');
    spin = null;
    view.targetAz -= dx * 0.0065;
    view.targetEl = clamp(view.targetEl + dy * 0.005, 0.16, 1.3);
  }
});

function release(e) {
  pointers.delete(e.pointerId);
  pinch = 0;
  canvas.classList.remove('dragging');
  if (drag && e.type === 'pointerup' && drag.moved < 10 && drag.key && !drag.wiped) pressKey(drag.key);
  drag = null;
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', () => (hovered = null));
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  view.targetZoom = clamp(view.targetZoom * Math.exp(-e.deltaY * 0.0012), 0.65, 2.1);
}, { passive: false });

const NUMBERED = ['arrow', 'globe', 'face', 'weather', 'aa', 'play', 'ask', 'bloom', 'star'];
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  const n = Number(e.key);
  if (n >= 1 && n <= 9) pressKey(NUMBERED[n - 1]);
  if (e.key === 'ArrowLeft') view.targetAz += 0.25;
  if (e.key === 'ArrowRight') view.targetAz -= 0.25;
  if (e.key === 'Escape') { $('#about').hidden = true; note.classList.remove('show'); }
});

NUMBERED.forEach((id) => {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = keys[id].name;
  b.addEventListener('click', () => pressKey(id));
  li.append(b);
  $('#keyList').append(li);
});
const soundBtn = $('#soundBtn');
function showSound() {
  soundBtn.textContent = sound.muted ? 'sound off' : 'sound on';
  soundBtn.setAttribute('aria-pressed', String(!sound.muted));
}
soundBtn.addEventListener('click', () => { sound.toggle(); showSound(); });
showSound();
$('#aboutBtn').addEventListener('click', (e) => {
  const panel = $('#about');
  panel.hidden = !panel.hidden;
  e.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
});
$('#swatches').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  document.querySelectorAll('#swatches button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  setCase(b.dataset.case);
  sound.click();
});

/* ================= loop ================= */
const clock = new THREE.Clock();
const tmp = new THREE.Vector3(), camRight = new THREE.Vector3(), camUp = new THREE.Vector3(), camFwd = new THREE.Vector3();
setScene('snow', true);
speak('BRRR');

// gentle intro
view.zoom = 0.74;
view.az = calm ? 0 : -0.35;

// lower the resolution on slower machines until the animation is smooth
let slow = 0, frames = 0;
function adapt(raw) {
  // very long gaps mean the tab was throttled, not that drawing is slow
  if (document.hidden || raw > 0.2 || pixelRatio <= 0.9) return;
  slow += raw;
  if (++frames < 40) return;
  if (slow / frames > 1 / 40) {
    pixelRatio = Math.max(0.9, pixelRatio - 0.25);
    renderer.setPixelRatio(pixelRatio);
    resize();
  }
  slow = frames = 0;
}

function frame() {
  const raw = clock.getDelta();
  adapt(raw);
  const dt = Math.min(raw, 0.05);
  const t = clock.elapsedTime;
  const real = Math.min(raw, 0.25);
  const ease = 1 - Math.exp(-dt * 9);

  if (spin) {
    spin.t = Math.min(1, spin.t + dt / (calm ? 0.01 : 1.9));
    const k = spin.t < 0.5 ? 4 * spin.t ** 3 : 1 - (-2 * spin.t + 2) ** 3 / 2;
    view.targetAz = view.az = spin.from + k * Math.PI * 2;
    if (spin.t === 1) spin = null;
  }
  view.az += (view.targetAz - view.az) * ease;
  view.el += (view.targetEl - view.el) * ease;
  view.zoom += (view.targetZoom - view.zoom) * ease * 0.6;

  const dist = fitDist / view.zoom;
  camera.position.set(Math.sin(view.az) * Math.cos(view.el), Math.sin(view.el), Math.cos(view.az) * Math.cos(view.el)).multiplyScalar(dist).add(LOOK);
  camera.lookAt(LOOK);
  camera.updateMatrixWorld();

  // keys travel
  for (const k of Object.values(keys)) {
    k.press = Math.max(0, k.press - dt * 3.2);
    k.hover += ((hovered === k.id ? 1 : 0) - k.hover) * ease;
    k.group.position.y = k.baseY - Math.sin(Math.min(1, k.press) * Math.PI) * 0.26 + k.hover * 0.05;
  }
  for (const [m, target] of tweens) m.color.lerp(target, 1 - Math.exp(-dt * 5));
  current.halos.forEach((h, i) => (h.material.opacity = 0.55 + 0.45 * Math.sin(t * 3.4 + i * 1.9)));
  weatherIcon.position.y = 0.36 + Math.sin(t * 1.8) * 0.03;
  if (beeModel.visible) beeModel.position.y = 0.8 + Math.sin(t * 5) * 0.035;

  // floating shapes follow the screen, not the board
  camera.matrixWorld.extractBasis(camRight, camUp, camFwd);
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const portrait = camera.aspect < 1;
  for (const f of current.floats) {
    const [x, y, depth, size] = f.spot;
    const d = dist - depth;
    const hh = tan * d, hw = hh * camera.aspect;
    f.obj.position.copy(camera.position)
      .addScaledVector(camFwd, -d)
      .addScaledVector(camRight, x * hw)
      .addScaledVector(camUp, (portrait ? y * 0.9 : y) * hh + Math.sin(t * 0.8 + f.phase) * 0.12);
    f.boost = Math.max(0, (f.boost || 0) - dt * 6);
    f.angle = (f.angle ?? f.phase) + dt * (f.spin + f.boost) * (calm ? 0.15 : 1);
    f.inner.quaternion.copy(camera.quaternion);
    f.inner.rotateY(Math.sin(f.angle * 0.8) * 0.7);
    f.inner.rotateZ(Math.sin(f.angle) * (theme === 'autumn' ? 0.9 : 0.3));
    f.inner.scale.setScalar(size * (portrait ? 0.55 : 0.78));
  }

  for (let i = popping.length - 1; i >= 0; i--) {
    const p = popping[i];
    p.t += dt / (p.to ? 0.55 : 0.22);
    if (p.t < 0) continue;
    const k = Math.min(1, p.t);
    const v = p.to ? backOut(k) : 1 - k;
    p.obj.scale.setScalar(Math.max(0.0001, v * p.base));
    p.obj.userData.pop = v;
    if (k === 1) { popping.splice(i, 1); p.onDone?.(); }
  }

  if (!calm) for (const tick of current.ticks) tick(t);

  for (const o of current.items) {
    if (o.userData.sway !== undefined && !calm) o.rotation.z = Math.sin(t * 1.2 + o.userData.sway) * 0.018;
  }

  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life -= dt;
    b.v.y -= 8 * dt;
    b.obj.position.addScaledVector(b.v, dt);
    b.obj.rotation.z += b.spin * dt;
    b.obj.rotation.y += b.spin * 0.5 * dt;
    if (b.life < 0.4) b.obj.scale.multiplyScalar(1 - dt * 5);
    if (b.life <= 0) { b.obj.removeFromParent(); bursts.splice(i, 1); }
  }

  // frost: sits, then melts away from the middle
  if (frostAge >= 0) {
    frostAge += dt;
    frost.material.opacity = Math.min(0.93, frostAge * 2.4);
    if (frostAge > 2.2) {
      wipe(0.5 + Math.sin(frostAge * 5) * 0.3, 0.5 + Math.cos(frostAge * 3.4) * 0.22, 20 + (frostAge - 2.2) * 22);
    }
    if (frostAge > 5.2) frost.material.opacity = 0.93 * Math.max(0, 1 - (frostAge - 5.2));
    if (frostAge > 6.2) { frostAge = -1; frost.visible = false; }
  }

  updateParticles(t, dt);

  if (say.shown < say.text.length) {
    const n = Math.min(say.text.length, Math.floor((performance.now() - say.at) / 90));
    if (n !== say.shown) drawBubble(bubble, say.text, (say.shown = n));
  }
  scene.updateMatrixWorld();
  tmp.set(-0.35, faceKey.h + 0.28, 0).applyMatrix4(faceKey.group.matrixWorld).project(camera);
  // pixel size follows the on-screen size of the board
  const pxScale = (innerHeight / (2 * tan * dist)) * 0.036;
  bubble.style.width = `${bubble.width * pxScale}px`;
  bubble.style.height = `${bubble.height * pxScale}px`;
  bubble.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * innerWidth - 3 * pxScale}px, ${(-tmp.y * 0.5 + 0.5) * innerHeight - bubble.height * pxScale}px)`;

  backdrop.draw(t, real);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
