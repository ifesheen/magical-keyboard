// The four little worlds inside the space key. Each one has its own terrain,
// detailed models and a few moving things (listed in userData.ticks).
// Footprint: x -1.45..1.45, z -0.62 (back) .. 0.62 (front), about 0.8 tall.
import * as THREE from 'three';
import * as F from './festive.js';
import { clay, mesh, softBox } from './models.js';

const TAU = Math.PI * 2;
const cache = new Map();
const cached = (key, make) => cache.get(key) || cache.set(key, make()).get(key);

/* ---------- small helpers ---------- */
// a touch of self-light keeps colours bright behind the glass
const mat = (c, o = {}) => cached('m' + c + JSON.stringify(o), () => new THREE.MeshStandardMaterial({
  color: c, roughness: 0.55, envMapIntensity: 0.55, emissive: new THREE.Color(c).multiplyScalar(0.07), ...o,
}));
const ball = (r) => cached('s' + r, () => new THREE.SphereGeometry(r, 20, 16));
const tube = (a, b, h, n = 18) => cached(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
const spike = (r, h, n = 18) => cached(`o${r},${h},${n}`, () => new THREE.ConeGeometry(r, h, n));
const box = (w, h, d, r = 0.012) => cached(`b${w},${h},${d},${r}`, () => softBox(w, h, d, Math.min(r, w / 2.2, h / 2.2, d / 2.2), 0, 8));
const ring = (r, t, arc = TAU) => cached(`t${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 8, 32, arc));
const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };
const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const at = (o, x, y, z, s = 1) => { o.position.set(x, y, z); o.scale.multiplyScalar(s); return o; };

/** A rod from point a to point b. */
function rod(a, b, r, material) {
  const from = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(from);
  const m = mesh(tube(1, 1, 1, 8), material);
  m.scale.set(r, dir.length(), r);
  m.position.copy(from).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

/* ---------- terrain ---------- */
const W = 2.96, D = 1.3;
const smooth = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);

/** Builds the ground. `height(x,z)` shapes it, `paint(x,z,y)` colours it. */
function terrain(height, paint, side) {
  const geo = new THREE.PlaneGeometry(W, D, 96, 44);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  const surface = (x, z) => {
    // round the corners and let the edge settle down to the base
    const edge = Math.min(1, (1 - Math.abs(x) / (W / 2)) * 11, (1 - Math.abs(z) / (D / 2)) * 6);
    return 0.02 + height(x, z) * smooth(0, 1, edge);
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = surface(x, z);
    p.setY(i, y);
    c.set(paint(x, z, y));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const top = mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, envMapIntensity: 0.45, emissive: 0x0c0c0e }));
  top.castShadow = false;
  top.receiveShadow = true;
  const base = mesh(box(W + 0.02, 0.06, D + 0.02, 0.028), mat(side), 0, -0.027, 0);
  return { mesh: group(base, top), y: surface };
}

const hill = (x, z, cx, cz, r, h) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
const blend = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1)).getHexString();
/** Distance from a winding path that runs from the house to the front edge. */
const pathAt = (x, z, cx) => Math.abs(x - cx - Math.sin(z * 5) * 0.09);

/* ---------- shared props ---------- */
function house({ wall, roof, trim = 0xfff3e0, snow = false, wreath = false }, ticks) {
  const gable = cached('gable', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.25, 0);
    s.lineTo(0, 0.2);
    s.lineTo(0.25, 0);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false }).translate(0, 0, -0.17);
  });
  const g = group(
    mesh(box(0.42, 0.27, 0.34, 0.015), mat(wall), 0, 0.135, 0),
    mesh(gable, mat(wall), 0, 0.27, 0),
  );
  for (const side of [-1, 1]) {
    const slab = mesh(box(0.34, 0.035, 0.42), mat(roof), side * 0.133, 0.368, 0);
    slab.rotation.z = -side * 0.675;
    g.add(slab);
    if (snow) {
      const cover = mesh(box(0.33, 0.04, 0.43, 0.019), mat(0xffffff), side * 0.135, 0.397, 0);
      cover.rotation.z = -side * 0.675;
      g.add(cover);
    } else {
      for (let i = 0; i < 3; i++) {
        const line = mesh(box(0.012, 0.014, 0.425), mat(trim), side * (0.055 + i * 0.075), 0.455 - i * 0.06, 0);
        line.rotation.z = -side * 0.675;
        g.add(line);
      }
    }
  }
  // door
  g.add(mesh(box(0.1, 0.17, 0.02), mat(0x7a3b24), -0.09, 0.085, 0.175), mesh(ball(0.011), F.gold(), -0.06, 0.08, 0.19));
  g.add(mesh(box(0.15, 0.025, 0.06), mat(0xb9a493), -0.09, 0.012, 0.2));
  // windows with a warm light
  const light = new THREE.MeshStandardMaterial({ color: 0xffe3a0, emissive: 0xffb534, emissiveIntensity: 0.9 });
  for (const [x, y, z, ry] of [[0.09, 0.15, 0.172, 0], [0.212, 0.15, -0.02, Math.PI / 2], [0, 0.35, 0.172, 0]]) {
    const s = y > 0.3 ? 0.62 : 1;
    const w = group(
      mesh(box(0.12, 0.11, 0.012), mat(trim), 0, 0, 0),
      mesh(box(0.092, 0.082, 0.012), light, 0, 0, 0.005),
      mesh(box(0.008, 0.088, 0.008, 0.003), mat(trim), 0, 0, 0.013),
      mesh(box(0.098, 0.008, 0.008, 0.003), mat(trim), 0, 0, 0.013),
      mesh(box(0.14, 0.016, 0.03), mat(trim), 0, -0.064, 0.008),
    );
    g.add(rot(at(w, x, y, z, s), 0, ry, 0));
  }
  g.add(mesh(box(0.07, 0.17, 0.07), mat(0x9c4a38), 0.12, 0.43, -0.07), mesh(box(0.088, 0.03, 0.088), mat(snow ? 0xffffff : 0x7a3a2c), 0.12, 0.52, -0.07));
  if (wreath) {
    g.add(mesh(ring(0.033, 0.013), mat(0x1f7a45), -0.09, 0.13, 0.19), mesh(ball(0.011), mat(0xd62a3d), -0.09, 0.097, 0.2));
  }
  const puff = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, roughness: 1 });
  const smoke = [0, 1, 2].map((i) => {
    const m = mesh(ball(0.035), puff, 0.12, 0.56, -0.07);
    m.castShadow = false;
    g.add(m);
    return { m, p: i / 3 };
  });
  ticks.push((t) => smoke.forEach(({ m, p }) => {
    const u = (t * 0.28 + p) % 1;
    m.position.set(0.12 + u * u * 0.18, 0.55 + u * 0.28, -0.07);
    m.scale.setScalar(Math.sin(u * Math.PI) * 1.1 + 0.15);
  }));
  return g;
}

function fence(n, color, step = 0.11) {
  const g = group();
  const wood = mat(color);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * step;
    g.add(mesh(box(0.032, 0.13, 0.028), wood, x, 0.065, 0), mesh(spike(0.024, 0.035, 4), wood, x, 0.146, 0));
  }
  const len = (n - 1) * step + 0.03;
  g.add(mesh(box(len, 0.02, 0.014), wood, 0, 0.045, 0), mesh(box(len, 0.02, 0.014), wood, 0, 0.098, 0));
  return g;
}

/** Leaf blades scattered evenly over a sphere of radius r, in two tones. */
function leaves(color, r, seed) {
  const geo = cached('blade', () => new THREE.SphereGeometry(1, 8, 6).scale(0.032, 0.012, 0.022));
  const n = Math.round(r * r * 6200);
  const m = new THREE.InstancedMesh(geo, mat(color, { roughness: 0.45 }), n);
  const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), tone = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.399 + seed;
    dir.set(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
    o.position.copy(dir).multiplyScalar(r * (0.94 + 0.1 * ((i * 7) % 5) / 5));
    o.quaternion.setFromUnitVectors(up, dir);
    o.rotateY(a * 3);
    o.rotateX(0.45);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, tone.setScalar(0.88 + 0.24 * ((i * 13) % 7) / 7));
  }
  m.castShadow = true;
  return m;
}

/** A tree with soft round crowns. */
function crownTree(colors, h = 0.34, dots) {
  const bark = mat(0x7a4a32);
  const g = group(mesh(tube(0.028, 0.055, h), bark, 0, h / 2, 0), rod([0, h * 0.55, 0], [0.12, h * 0.92, 0.02], 0.016, bark), rod([0, h * 0.68, 0], [-0.11, h * 1.02, 0], 0.014, bark));
  const crowns = [[0, 0.14, 0, 0.17], [-0.15, 0.04, 0.03, 0.12], [0.16, 0.03, 0, 0.125], [0.02, 0.01, 0.12, 0.11], [0.06, 0.25, 0, 0.1]];
  // each crown is a solid heart covered in many little leaves
  crowns.forEach(([x, y, z, r], i) => {
    const c = colors[i % colors.length];
    g.add(mesh(ball(0.1), mat(c), x, h + y, z, (r / 0.1) * 0.86), leaves(c, r, i).translateX(x).translateY(h + y).translateZ(z));
  });
  if (dots) {
    for (let i = 0; i < 34; i++) {
      const [x, y, z, r] = crowns[i % crowns.length];
      const a = i * 2.4, b = ((i * 7) % 11) / 11 * 1.9 - 0.5;
      g.add(mesh(ball(0.019), mat(dots[i % dots.length]), x + Math.cos(a) * Math.cos(b) * r * 1.2, h + y + Math.sin(b) * r * 1.2, z + Math.sin(a) * Math.cos(b) * r * 1.2));
    }
  }
  return g;
}

/* ---------- winter ---------- */
function snowman() {
  const snow = mat(0xffffff), coal = mat(0x23222a), scarf = mat(0xd62a3d), twig = mat(0x6b432c);
  const g = group(
    mesh(ball(0.12), snow, 0, 0.1, 0),
    mesh(ball(0.088), snow, 0, 0.245, 0),
    mesh(ball(0.067), snow, 0, 0.362, 0),
    rot(mesh(spike(0.017, 0.075), mat(0xf07a24), 0, 0.36, 0.095), Math.PI / 2),
    rot(mesh(ring(0.06, 0.022), scarf, 0, 0.308, 0), Math.PI / 2),
    rot(mesh(box(0.036, 0.11, 0.018), scarf, 0.04, 0.255, 0.082), 0, 0, 0.18),
    mesh(tube(0.075, 0.075, 0.012), coal, 0, 0.42, 0),
    mesh(tube(0.047, 0.05, 0.085), coal, 0, 0.465, 0),
    mesh(tube(0.052, 0.052, 0.018), scarf, 0, 0.44, 0),
    rod([-0.075, 0.25, 0], [-0.2, 0.33, 0.02], 0.008, twig), rod([-0.16, 0.303, 0.013], [-0.17, 0.36, 0.015], 0.006, twig),
    rod([0.075, 0.25, 0], [0.2, 0.32, 0.02], 0.008, twig), rod([0.16, 0.297, 0.013], [0.2, 0.28, 0.03], 0.006, twig),
  );
  for (const x of [-0.024, 0.024]) g.add(mesh(ball(0.01), coal, x, 0.383, 0.062));
  for (const y of [0.215, 0.25]) g.add(mesh(ball(0.011), coal, 0, y, 0.088));
  return g;
}

function lamp(ticks) {
  const iron = mat(0x27403a, { metalness: 0.4 });
  const light = new THREE.MeshBasicMaterial({ color: 0xffdf8a, toneMapped: false });
  const glow = cached('lampGlow', () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const r = x.createRadialGradient(32, 32, 3, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,215,130,.8)');
    r.addColorStop(1, 'rgba(255,215,130,0)');
    x.fillStyle = r;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.y = 0.45;
  halo.scale.setScalar(0.36);
  ticks.push((t) => (halo.material.opacity = 0.75 + Math.sin(t * 3) * 0.15));
  return group(
    mesh(tube(0.035, 0.045, 0.04), iron, 0, 0.02, 0),
    mesh(tube(0.013, 0.016, 0.38), iron, 0, 0.22, 0),
    mesh(tube(0.045, 0.033, 0.08, 6), light, 0, 0.45, 0),
    mesh(spike(0.065, 0.05, 6), iron, 0, 0.515, 0),
    mesh(ball(0.014), iron, 0, 0.545, 0),
    halo,
  );
}

function sled() {
  const red = mat(0xc62436), gold = F.gold();
  const g = group(mesh(box(0.26, 0.03, 0.13), red, 0, 0.07, 0));
  for (const z of [-0.055, 0.055]) {
    g.add(rod([-0.13, 0.015, z], [0.12, 0.015, z], 0.008, gold), rot(mesh(ring(0.045, 0.008, Math.PI), gold, 0.12, 0.06, z), 0, 0, -Math.PI / 2));
    for (const x of [-0.08, 0.07]) g.add(rod([x, 0.015, z], [x, 0.065, z], 0.007, gold));
  }
  for (const [x, c, r, s] of [[-0.055, 0x1f7a45, 0xf4c65a, 0.095], [0.05, 0xfdf6ea, 0xd62a3d, 0.075]]) {
    g.add(mesh(box(s, s, s), mat(c), x, 0.085 + s / 2, 0), mesh(box(s * 0.2, s * 1.04, s * 1.04, 0.004), mat(r), x, 0.085 + s / 2, 0));
    g.add(mesh(ball(s * 0.18), mat(r), x, 0.088 + s, 0));
  }
  return g;
}

function winter(put, ticks) {
  const land = terrain(
    (x, z) => hill(x, z, -1.05, -0.4, 0.5, 0.17) + hill(x, z, 1.1, -0.45, 0.55, 0.14) + hill(x, z, 0.1, -0.55, 0.4, 0.08) + hill(x, z, -1.2, 0.5, 0.3, 0.06) + Math.sin(x * 9) * Math.sin(z * 11) * 0.006,
    (x, z, y) => {
      if (z > -0.02 && pathAt(x, z, -0.13) < 0.075) return pathAt(x, z, -0.13) < 0.05 ? '#a9bcd8' : '#bdcee6';
      return blend('#c9daf0', '#eef4fd', y * 9 + Math.sin(x * 5) * Math.cos(z * 7) * 0.25);
    },
    0x9fb9d6,
  );
  put.on(land);
  put(house({ wall: 0xa9583a, roof: 0x8c2f2f, snow: true, wreath: true }, ticks), -0.04, -0.2, 1.05);
  put(F.xmasTree(), -0.78, -0.18, 0.43);
  put(F.pine(false, true), -1.17, -0.3, 0.36);
  put(F.pine(false, true), -0.5, -0.43, 0.27);
  put(F.pine(false, true), 0.55, -0.43, 0.3);
  put(F.pine(false, true), 1.22, -0.27, 0.38);
  put(snowman(), 0.66, 0.1, 1.05);
  put(lamp(ticks), 0.36, 0.2, 0.9);
  put(rot(sled(), 0, 0.4, 0), -0.62, 0.3, 1.05);
  put(fence(5, 0x8a5a3b), 1.05, 0.07, 0.95);
  put(F.candyCane(0.3), -1.22, 0.24);
  put(F.candyCane(0.26), 0.22, 0.46);
  for (const [x, z] of [[-1.05, 0.42], [1.2, 0.38], [0.92, 0.36]]) put(group(mesh(ball(0.05), mat(0xffffff), 0, 0.012, 0, 1.4, 0.75, 1.1), mesh(ball(0.032), mat(0xffffff), 0.07, 0.01, 0.02)), x, z);
}

/* ---------- spring ---------- */
function tulip(color, h) {
  const cup = cached('tulip', () => new THREE.LatheGeometry([[0, 0], [0.032, 0.008], [0.046, 0.035], [0.043, 0.066], [0.032, 0.09]].map(([x, y]) => new THREE.Vector2(x, y)), 12));
  const green = mat(0x4f9b46);
  const petals = mat(color, { side: THREE.DoubleSide, roughness: 0.4 });
  const g = group(mesh(tube(0.007, 0.009, h), green, 0, h / 2, 0), mesh(cup, petals, 0, h - 0.008, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    g.add(mesh(spike(0.017, 0.04, 6), petals, Math.cos(a) * 0.022, h + 0.09, Math.sin(a) * 0.022));
  }
  g.add(rot(mesh(ball(0.03), green, 0.025, h * 0.38, 0, 0.35, 1.5, 0.18), 0, 0, -0.45));
  return g;
}

function bunny() {
  const fur = 0xfaf4ee, pink = mat(0xf5a6bd), eye = mat(0x2a2430);
  const soft = (r, x, y, z, sx = 1, sy = 1, sz = 1) => F.plush(mesh(ball(r), mat(fur), x, y, z, sx, sy, sz), fur, 0.014, 70);
  const g = group(soft(0.085, 0, 0.085, 0, 1, 0.95, 1.15), soft(0.062, 0, 0.19, 0.06), soft(0.03, 0, 0.09, -0.11));
  for (const s of [-1, 1]) {
    g.add(rot(soft(0.024, s * 0.032, 0.285, 0.045, 0.9, 2.7, 0.65), -0.1, 0, -s * 0.17));
    g.add(rot(mesh(ball(0.012), pink, s * 0.034, 0.288, 0.064, 0.8, 2.9, 0.3), -0.1, 0, -s * 0.17));
    g.add(mesh(ball(0.01), eye, s * 0.027, 0.205, 0.12), soft(0.028, s * 0.045, 0.02, 0.085, 0.9, 0.7, 1.4));
    g.add(mesh(ball(0.011), pink, s * 0.042, 0.178, 0.108, 1.3, 0.8, 0.4));
  }
  g.add(mesh(ball(0.009), pink, 0, 0.183, 0.124));
  return g;
}

function butterfly(color, cx, cy, cz, phase, ticks) {
  const wingGeo = cached('wing', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.02, 0.08, 0.11, 0.09, 0.09, 0.02);
    s.bezierCurveTo(0.1, -0.05, 0.03, -0.07, 0, 0);
    return new THREE.ShapeGeometry(s, 12).rotateX(-Math.PI / 2);
  });
  const wm = mat(color, { side: THREE.DoubleSide });
  const left = group(mesh(wingGeo, wm)), right = group(mesh(wingGeo, wm, 0, 0, 0, -1, 1, 1));
  const g = group(left, right, rot(mesh(ball(0.012), mat(0x3a2a30), 0, 0, 0, 0.7, 0.7, 3), 0, 0, 0));
  ticks.push((t) => {
    const flap = Math.sin(t * 14 + phase) * 0.85 + 0.25;
    left.rotation.z = flap;
    right.rotation.z = -flap;
    g.position.set(cx + Math.sin(t * 0.7 + phase) * 0.22, cy + Math.sin(t * 2.1 + phase) * 0.045, cz + Math.cos(t * 0.9 + phase) * 0.1);
    g.rotation.y = Math.cos(t * 0.7 + phase) * 0.9;
  });
  return g;
}

function bridge() {
  const wood = mat(0xb9774a), rail = mat(0xfff6ee);
  const g = group();
  const arc = (u) => [u * 0.4 - 0.2, 0.03 + Math.sin(u * Math.PI) * 0.085];
  for (let i = 0; i < 9; i++) {
    const u = (i + 0.5) / 9, [x, y] = arc(u);
    g.add(rot(mesh(box(0.047, 0.018, 0.17), wood, x, y, 0), 0, 0, Math.cos(u * Math.PI) * 0.55));
  }
  for (const z of [-0.08, 0.08]) {
    for (let i = 0; i < 8; i++) {
      const [x0, y0] = arc(i / 8), [x1, y1] = arc((i + 1) / 8);
      g.add(rod([x0, y0 + 0.085, z], [x1, y1 + 0.085, z], 0.009, rail));
      if (i % 2 === 0) g.add(rod([x0, y0, z], [x0, y0 + 0.085, z], 0.008, rail));
    }
    g.add(rod([0.2, 0.02, z], [0.2, 0.115, z], 0.008, rail));
  }
  return g;
}

function spring(put, ticks) {
  const pond = (x, z) => ((x - 0.42) / 0.36) ** 2 + ((z - 0.14) / 0.28) ** 2;
  const land = terrain(
    (x, z) => (hill(x, z, -1.05, -0.35, 0.55, 0.15) + hill(x, z, 1.15, -0.4, 0.55, 0.16) + hill(x, z, 0, -0.55, 0.45, 0.09)) * smooth(0.8, 1.5, pond(x, z)) + 0.022 * smooth(0.9, 1.25, pond(x, z)),
    (x, z, y) => {
      if (pond(x, z) < 1) return blend('#5bbfe0', '#a6e3f2', pond(x, z));
      if (pond(x, z) < 1.28) return '#f3e2b3';
      if (z > -0.05 && pathAt(x, z, -0.35) < 0.065) return '#ecd9ac';
      return blend('#8fce5c', '#c6ea8a', y * 7 + Math.sin(x * 7) * Math.cos(z * 9) * 0.18);
    },
    0x7fb257,
  );
  put.on(land);
  put(crownTree([0xffaac6, 0xffc9da], 0.34, [0xffffff, 0xff86ac]), -0.98, -0.2, 0.98);
  put(crownTree([0xffc2d6, 0xffdce8], 0.26, [0xffffff, 0xff9dbd]), 1.16, -0.28, 0.82);
  put(house({ wall: 0xfff0d8, roof: 0xe8688f, trim: 0xffffff }, ticks), -0.34, -0.25, 0.95);
  const bow = group();
  [0xff8095, 0xffb066, 0xffe45e, 0x8fd477, 0x71b6f2, 0xb494ee].forEach((c, i) => bow.add(mesh(ring(0.4 - i * 0.027, 0.015, Math.PI), mat(c, { emissive: new THREE.Color(c).multiplyScalar(0.35) }))));
  put(bow, 0.42, -0.45, 0.95);
  put(bridge(), 0.42, 0.14, 1.05);
  put(bunny(), -0.7, 0.24, 1.05);
  put(rot(bunny(), 0, -0.7, 0), 0.98, 0.2, 0.72);
  put(fence(5, 0xffffff), 0.98, -0.02, 0.8);
  const colors = [0xff5c8a, 0xffd23f, 0xb77ae8, 0xff8a65, 0xffffff];
  [[-1.28, 0.3], [-1.16, 0.4], [-1.05, 0.28], [-0.95, 0.42], [-0.56, 0.46], [-0.14, 0.18], [-0.06, 0.34], [1.1, 0.42], [1.24, 0.3], [1.3, 0.12], [0.95, 0.46]]
    .forEach(([x, z], i) => put(tulip(colors[i % 5], 0.09 + (i % 3) * 0.022), x, z, 1.05));
  const pad = mat(0x5fae4a);
  for (const [x, z, r] of [[0.22, 0.34, 0.05], [0.68, 0.24, 0.04], [0.7, 0.03, 0.045]]) put(group(mesh(tube(r, r, 0.008), pad, 0, 0.006, 0), mesh(ball(0.02), mat(0xffb3cc), 0.012, 0.02, 0, 1, 0.8, 1)), x, z);
  put.free(butterfly(0xff7fb0, -0.55, 0.52, 0.18, 0, ticks));
  put.free(butterfly(0xffd23f, 0.55, 0.6, 0.05, 2.4, ticks));
  put.free(butterfly(0x8f9bff, 0.05, 0.45, 0.3, 4.3, ticks));
}

/* ---------- summer ---------- */
function palm(h, lean, ticks, phase) {
  const g = group();
  const bark = [mat(0xb98250), mat(0x9a673c)];
  let x = 0, y = 0;
  const n = 7;
  for (let i = 0; i < n; i++) {
    const tilt = lean * (i / n);
    g.add(rot(mesh(tube(0.03 - i * 0.0017, 0.042 - i * 0.002, h / n + 0.012), bark[i % 2], x, y + h / n / 2, 0), 0, 0, -tilt));
    x += Math.sin(tilt) * (h / n);
    y += Math.cos(tilt) * (h / n);
  }
  const leafGeo = cached('frond', () => {
    const geo = new THREE.PlaneGeometry(0.4, 0.13, 20, 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 0.4 + 0.5;
      const notch = 1 - 0.28 * (Math.floor(u * 20) % 2);
      p.setXYZ(i, u * 0.4, Math.sin(u * 2.4) * 0.09 - u * u * 0.12 - Math.abs(p.getY(i)) * 0.4, p.getY(i) * Math.sin(Math.min(1, u * 0.9 + 0.08) * Math.PI) * notch);
    }
    geo.computeVertexNormals();
    return geo;
  });
  const crown = group();
  for (let i = 0; i < 7; i++) {
    crown.add(rot(mesh(leafGeo, mat(i % 2 ? 0x2f9e55 : 0x46b862, { side: THREE.DoubleSide })), 0, (i / 7) * TAU, 0.12 * (i % 3)));
  }
  for (const [a, b] of [[-0.03, 0.03], [0.035, 0.02], [0, -0.035]]) crown.add(mesh(ball(0.032), mat(0x8a5a2e), a, -0.025, b));
  crown.position.set(x, y, 0);
  g.add(crown);
  ticks.push((t) => (crown.rotation.z = Math.sin(t * 1.4 + phase) * 0.05));
  return g;
}

function parasol() {
  const g = group(mesh(tube(0.008, 0.008, 0.36), mat(0xfff7ea), 0, 0.18, 0));
  for (let i = 0; i < 10; i++) {
    const wedge = cached('wedge' + i, () => new THREE.SphereGeometry(0.2, 5, 8, (i / 10) * TAU, TAU / 10, 0, Math.PI * 0.34));
    g.add(mesh(wedge, mat(i % 2 ? 0xfff7ea : 0xff4f6d, { side: THREE.DoubleSide }), 0, 0.2, 0));
  }
  g.add(mesh(ball(0.018), mat(0xff4f6d), 0, 0.405, 0));
  return g;
}

function beachBall() {
  const g = group();
  [0xff4f6d, 0xffffff, 0xffc928, 0xffffff, 0x2f9fe0, 0xffffff].forEach((c, i) => {
    g.add(mesh(cached('slice' + i, () => new THREE.SphereGeometry(0.07, 6, 16, (i / 6) * TAU, TAU / 6)), mat(c, { roughness: 0.25 }), 0, 0.07, 0));
  });
  return g;
}

function sandcastle() {
  const sand = mat(0xf0c673, { roughness: 0.9 }), dark = mat(0xb98d45);
  const g = group(mesh(box(0.24, 0.1, 0.13), sand, 0, 0.05, 0), mesh(box(0.05, 0.065, 0.012), dark, 0, 0.032, 0.066));
  for (let i = 0; i < 5; i++) g.add(mesh(box(0.025, 0.025, 0.13), sand, -0.08 + i * 0.04, 0.11, 0));
  for (const [x, h] of [[-0.13, 0.19], [0.13, 0.19], [0, 0.26]]) {
    g.add(mesh(tube(0.045, 0.05, h), sand, x, h / 2, x ? 0.02 : -0.06), mesh(spike(0.056, 0.075), mat(0xe9a94f), x, h + 0.036, x ? 0.02 : -0.06), mesh(box(0.015, 0.024, 0.008, 0.003), dark, x, h * 0.65, (x ? 0.02 : -0.06) + 0.047));
  }
  g.add(rod([0, 0.3, -0.06], [0, 0.42, -0.06], 0.004, dark), mesh(box(0.065, 0.04, 0.006, 0.002), mat(0xff4f6d), 0.034, 0.398, -0.06));
  return g;
}

function boat(ticks) {
  const sail = cached('sail', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.12, 0);
    s.quadraticCurveTo(0.075, 0.11, 0, 0.19);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  });
  const white = mat(0xffffff, { side: THREE.DoubleSide });
  const g = group(
    mesh(box(0.2, 0.05, 0.09, 0.024), mat(0xe8483f), 0, 0.025, 0),
    mesh(box(0.2, 0.012, 0.095, 0.005), mat(0xffffff), 0, 0.055, 0),
    mesh(tube(0.006, 0.006, 0.23), mat(0x7a4a32), 0, 0.17, 0),
    mesh(sail, white, 0.008, 0.08, 0),
    mesh(sail, mat(0xffc928, { side: THREE.DoubleSide }), -0.008, 0.08, 0, -0.65, 0.8, 1),
  );
  const holder = group(g);
  ticks.push((t) => {
    g.position.y = Math.sin(t * 1.8) * 0.012;
    g.rotation.z = Math.sin(t * 1.4) * 0.07;
  });
  return holder;
}

function crab(ticks) {
  const red = mat(0xff6247, { roughness: 0.4 }), eye = mat(0x1f1a24);
  const g = group(mesh(ball(0.052), red, 0, 0.036, 0, 1.3, 0.7, 1));
  for (const s of [-1, 1]) {
    g.add(rod([s * 0.02, 0.06, 0.03], [s * 0.025, 0.095, 0.035], 0.006, red), mesh(ball(0.012), eye, s * 0.025, 0.1, 0.035));
    g.add(rod([s * 0.055, 0.04, 0.02], [s * 0.1, 0.07, 0.04], 0.01, red), mesh(ball(0.026), red, s * 0.108, 0.084, 0.042, 1, 1.25, 0.8));
    for (let i = 0; i < 3; i++) g.add(rod([s * 0.05, 0.03, -0.02 + i * 0.02], [s * 0.1, 0.004, -0.03 + i * 0.03], 0.006, red));
  }
  const holder = group(g);
  ticks.push((t) => (g.position.x = Math.sin(t * 1.1) * 0.06));
  return holder;
}

function summer(put, ticks) {
  const shore = (x, z) => x - (0.42 + Math.sin(z * 6) * 0.08 - z * 0.25);
  const land = terrain(
    (x, z) => (0.035 + hill(x, z, -1.05, -0.4, 0.5, 0.13) + hill(x, z, -0.2, -0.55, 0.4, 0.07)) * smooth(0.12, -0.14, shore(x, z)) + 0.012,
    (x, z) => {
      const s = shore(x, z);
      if (s > 0.09) return blend('#45d3d8', '#1479c4', (s - 0.09) * 1.5);
      if (s > 0.045) return '#ffffff';
      if (s > -0.07) return '#e8c27a';
      return blend('#f8dc94', '#fdeab4', Math.sin(x * 11) * Math.sin(z * 13) + 0.4);
    },
    0x2a8fc4,
  );
  put.on(land);
  put(palm(0.52, 0.55, ticks, 0), -1.18, -0.26);
  put(palm(0.4, -0.5, ticks, 2), -0.82, -0.38);
  put(sandcastle(), -0.4, -0.12, 1.05);
  put(parasol(), 0.08, -0.14, 1.1);
  put(rot(group(mesh(box(0.13, 0.012, 0.25, 0.005), mat(0x2f9fe0), 0, 0.008, 0), mesh(box(0.13, 0.014, 0.04, 0.005), mat(0xffffff), 0, 0.009, -0.05), mesh(box(0.13, 0.014, 0.04, 0.005), mat(0xffffff), 0, 0.009, 0.05)), 0, 0.5, 0), 0.04, 0.2);
  put(beachBall(), -0.24, 0.3, 1.1);
  put(crab(ticks), -0.82, 0.34, 1.05);
  put(rot(F.starfish(0.075), -Math.PI / 2 + 0.15), -0.55, 0.4).position.y += 0.025;
  put(rot(F.starfish(0.055), -Math.PI / 2 + 0.15), -1.15, 0.2).position.y += 0.02;
  const bucket = group(mesh(tube(0.052, 0.038, 0.085), mat(0x8b6cf0), 0, 0.043, 0), rot(mesh(ring(0.05, 0.006, Math.PI), mat(0xffc928), 0, 0.085, 0), 0, 0, 0));
  put(bucket, -0.58, 0.18);
  const ship = put(boat(ticks), 0.98, -0.12, 1.15);
  const ringBuoy = rot(mesh(ring(0.06, 0.024), mat(0xff8ab5)), Math.PI / 2);
  put(group(ringBuoy), 0.84, 0.3).position.y += 0.012;
  const foam = mat(0xffffff);
  const waves = [[0.72, 0.1], [1.22, 0.24], [1.1, 0.42], [1.28, -0.34], [0.68, -0.32]].map(([x, z], i) => {
    const m = rot(mesh(ring(0.06, 0.007, Math.PI * 0.6), foam), -Math.PI / 2, 0, 0.63);
    return { m: put(group(m), x, z), i, x };
  });
  ticks.push((t) => waves.forEach(({ m, i, x }) => {
    m.position.x = x + Math.sin(t * 1.3 + i * 1.7) * 0.045;
    m.scale.setScalar(0.8 + Math.sin(t * 1.6 + i) * 0.25);
  }));
  return ship;
}

/* ---------- autumn ---------- */
function pumpkin(color = 0xf28a1c) {
  const g = group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(rot(mesh(ball(0.055), mat(i % 2 ? color : 0xe0720f, { roughness: 0.4 }), Math.cos(a) * 0.036, 0.057, Math.sin(a) * 0.036, 0.72, 1.02, 1), 0, -a, 0));
  }
  g.add(rot(mesh(tube(0.009, 0.015, 0.05), mat(0x5c7a2c), 0.006, 0.122, 0), 0, 0, -0.3));
  g.add(rot(mesh(ball(0.028), mat(0x6f9a32), 0.045, 0.115, 0, 1.2, 0.18, 0.8), 0, 0, -0.25));
  return g;
}

function mushroom() {
  const cap = cached('cap', () => new THREE.SphereGeometry(0.07, 20, 10, 0, TAU, 0, Math.PI / 2));
  const g = group(mesh(tube(0.022, 0.032, 0.08), mat(0xf8efe0), 0, 0.04, 0), mesh(cap, mat(0xd93a30, { roughness: 0.35 }), 0, 0.07, 0, 1, 0.9, 1));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    g.add(mesh(ball(0.011), mat(0xffffff), Math.cos(a) * 0.046, 0.115 - (i % 2) * 0.012, Math.sin(a) * 0.046, 1, 0.6, 1));
  }
  return g;
}

function hedgehog() {
  const g = group(mesh(ball(0.08), mat(0x7a5338), 0, 0.062, 0, 1.2, 0.9, 1));
  const spikeMat = [mat(0x5c3b28), mat(0x9a7050)];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 110; i++) {
    const u = i / 110, a = i * 2.399;
    const n = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - u * u), u, Math.sin(a) * Math.sqrt(1 - u * u));
    if (n.x > 0.45 && n.y < 0.65) continue; // leave the face bare
    const s = mesh(spike(0.011, 0.05, 6), spikeMat[i % 2], n.x * 0.1, 0.062 + n.y * 0.075, n.z * 0.085);
    s.quaternion.setFromUnitVectors(up, n.setX(n.x - 0.45).normalize());
    g.add(s);
  }
  g.add(mesh(ball(0.048), mat(0xf0cfa4), 0.078, 0.052, 0), rot(mesh(spike(0.026, 0.06), mat(0xf0cfa4), 0.13, 0.045, 0), 0, 0, -Math.PI / 2), mesh(ball(0.012), mat(0x1f1a24), 0.162, 0.045, 0));
  for (const z of [-0.026, 0.026]) g.add(mesh(ball(0.009), mat(0x1f1a24), 0.113, 0.075, z), mesh(ball(0.017), mat(0x9a7050), 0.065, 0.105, z * 1.5));
  return g;
}

function hay() {
  const straw = mat(0xe9bd4f, { roughness: 0.95 }), band = mat(0x9a5a2a);
  const g = group(rot(mesh(tube(0.095, 0.095, 0.17, 28), straw, 0, 0.095, 0), Math.PI / 2));
  for (const z of [-0.05, 0.05]) g.add(mesh(ring(0.096, 0.008), band, 0, 0.095, z));
  for (const r of [0.025, 0.05, 0.073]) g.add(mesh(ring(r, 0.005), mat(0xc99a34), 0, 0.095, 0.087));
  return g;
}

function autumn(put, ticks) {
  const land = terrain(
    (x, z) => hill(x, z, -1.05, -0.35, 0.55, 0.16) + hill(x, z, 1.15, -0.4, 0.5, 0.15) + hill(x, z, 0.35, -0.55, 0.4, 0.09) + Math.sin(x * 8) * Math.sin(z * 10) * 0.006,
    (x, z, y) => {
      if (z > -0.02 && pathAt(x, z, -0.12) < 0.07) return '#a8794c';
      return blend('#c8892f', '#e8bd55', y * 6 + Math.sin(x * 6 + 1) * Math.cos(z * 8) * 0.4);
    },
    0x8a5a2e,
  );
  put.on(land);
  put(crownTree([0xe8672a, 0xf59a2c], 0.34, [0xffc23a]), -0.98, -0.2);
  put(crownTree([0xc93b2a, 0xe05a2c], 0.27, [0xff8a30]), 1.14, -0.26, 0.9);
  put(crownTree([0xf2b830, 0xf8d04a], 0.22), 0.5, -0.4, 0.78);
  put(house({ wall: 0xc0743c, roof: 0x6e3a2a, trim: 0xf7dfb4 }, ticks), -0.1, -0.22, 1.02);
  put(fence(5, 0x8a5a3b), 0.78, -0.1, 0.9);
  put(rot(hay(), 0, -0.35, 0), 0.66, 0.15, 1.05);
  put(pumpkin(), 0.36, 0.3, 1.15);
  put(pumpkin(0xf7a531), 0.52, 0.4, 0.8);
  put(pumpkin(0xfff0d8), 0.9, 0.34, 0.9);
  put(pumpkin(), -0.38, 0.1, 0.75);
  put(mushroom(), -1.2, 0.22, 1.15);
  put(mushroom(), -1.07, 0.34, 0.75);
  put(mushroom(), 1.22, 0.2, 1);
  put(rot(hedgehog(), 0, -0.25, 0), -0.68, 0.32, 1.15);
  const leaf = cached('leafGeo', () => new THREE.CircleGeometry(0.028, 5).rotateX(-Math.PI / 2));
  const shades = [0xd9502a, 0xf09a24, 0xb83224, 0xffcf4a].map((c) => mat(c, { side: THREE.DoubleSide }));
  for (let i = 0; i < 70; i++) {
    const x = Math.sin(i * 12.9898) * 1.34, z = Math.sin(i * 78.233) * 0.55;
    const m = rot(mesh(leaf, shades[i % 4]), Math.sin(i) * 0.3, i, Math.cos(i * 3) * 0.3);
    m.castShadow = false;
    put(m, x, z).position.y += 0.008;
  }
  const falling = Array.from({ length: 7 }, (_, i) => {
    const m = mesh(leaf, shades[i % 4]);
    put.free(m);
    return { m, p: i / 7 };
  });
  ticks.push((t) => falling.forEach(({ m, p }, i) => {
    const u = (t * 0.16 + p) % 1;
    m.position.set((i % 2 ? 1.1 : -0.95) + Math.sin(u * 9 + i) * 0.14, 0.7 - u * 0.62, -0.18 + u * 0.3);
    m.rotation.set(u * 7 + i, u * 4, u * 5);
  }));
}

const WORLDS = { winter, spring, summer, autumn };

export function makeDiorama(theme) {
  const root = new THREE.Group();
  const ticks = [];
  let land;
  /** Stands an object on the ground at (x, z). */
  const put = (obj, x, z, s = 1) => {
    obj.position.set(x, land.y(x, z) - 0.004, z);
    obj.scale.multiplyScalar(s);
    root.add(obj);
    return obj;
  };
  put.on = (l) => { land = l; root.add(l.mesh); };
  put.free = (obj) => { root.add(obj); return obj; };
  WORLDS[theme](put, ticks);
  ticks.forEach((tick) => tick(0));
  root.userData.ticks = ticks;
  return root;
}
