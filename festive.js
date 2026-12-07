// Fluffy foliage, shiny Christmas things and the four seasonal stars.
import * as THREE from 'three';
import { addFur, SHELLS } from './fur.js';
import { clay, mesh } from './models.js';

const cache = new Map();
const cached = (key, make) => cache.get(key) || cache.set(key, make()).get(key);
const sphere = (r) => cached('s' + r, () => new THREE.SphereGeometry(r, 20, 16));
const cyl = (a, b, h) => cached(`c${a},${b},${h}`, () => new THREE.CylinderGeometry(a, b, h, 24, 3));
const cone = (r, h) => cached(`o${r},${h}`, () => new THREE.ConeGeometry(r, h, 28, 5));
const capsule = (r, l) => cached(`k${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 14));
const torus = (r, t, arc = Math.PI * 2) => cached(`t${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 10, 40, arc));
const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };

export const gold = () => cached('gold', () => new THREE.MeshStandardMaterial({ color: 0xf3c45a, metalness: 0.85, roughness: 0.2, emissive: 0x3a2600, envMapIntensity: 1.4 }));
export const gloss = (color) => cached('g' + color, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 }));
export const glow = (color) => cached('l' + color, () => new THREE.MeshBasicMaterial({ color, toneMapped: false }));

export const plush = (m, color, length, density = 30) => {
  addFur(m, color, { length, density, droop: 0.5, shells: Math.round(SHELLS * 0.45) });
  return m;
};
const furry = (geo, color, length, density, ...at) => plush(mesh(geo, clay(color), ...at), color, length, density);

export function pine(star = false, snowy = true) {
  const g = group(mesh(cyl(0.09, 0.11, 0.35), clay(0x8a5a3b), 0, 0.17, 0));
  [[0.56, 0.56, 0.58, 0x1f6b45], [0.46, 0.52, 0.9, 0x277a50], [0.36, 0.48, 1.2, 0x2f8a5a], [0.25, 0.42, 1.47, 0x389865]]
    .forEach(([r, h, y, c]) => {
      g.add(furry(cone(r, h), c, 0.07, 26, 0, y, 0));
      if (snowy) {
        const rim = furry(torus(r * 0.86, 0.028), 0xffffff, 0.035, 40, 0, y - h * 0.4, 0);
        rim.rotation.x = Math.PI / 2;
        g.add(rim);
      }
    });
  if (snowy) g.add(furry(cone(0.11, 0.17), 0xffffff, 0.04, 40, 0, 1.66, 0));
  if (star) g.add(star5(gold(), 0.19, 0, 1.9, 0));
  return g;
}

/** A pine dressed for Christmas: baubles, little lights and a gold star. */
export function xmasTree() {
  const g = pine(true, true);
  const balls = [gloss(0xd5293b), gold(), gloss(0xf6f1e8), gloss(0xd5293b)];
  for (let i = 0; i < 18; i++) {
    const y = 0.44 + (i / 18) * 1.08, a = i * 2.4, r = 0.55 - (y - 0.4) * 0.34;
    g.add(mesh(sphere(0.062), balls[i % balls.length], Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const lamp = [0xffd36a, 0xff6b6b, 0x8fe3ff].map(glow);
  for (let i = 0; i < 34; i++) {
    const y = 0.38 + (i / 34) * 1.16, a = i * 0.72, r = 0.62 - (y - 0.4) * 0.37;
    g.add(mesh(sphere(0.022), lamp[i % 3], Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return g;
}

export function cloud(color = 0xffffff) {
  const g = group();
  [[0, 0, 0.34], [-0.34, -0.04, 0.24], [0.34, -0.03, 0.26], [-0.16, 0.2, 0.24], [0.18, 0.19, 0.22], [0, -0.14, 0.26]]
    .forEach(([x, y, r]) => g.add(furry(sphere(0.3), color, 0.07, 22, x * 1.15, y, 0, (r / 0.3) * 1.05, r / 0.3, (r / 0.3) * 0.6)));
  return g;
}

export function fluffTree(h = 1.1, colors = [0xf0b53c, 0xe0752f]) {
  const g = group(mesh(cyl(0.035, 0.06, h), clay(0x8a5a3b), 0, h / 2, 0));
  [[0, 0.28, 0, 0.23], [-0.2, 0.08, 0.04, 0.2], [0.2, 0.12, -0.02, 0.19], [0, 0.04, 0.12, 0.21], [-0.06, -0.14, 0, 0.16], [0.1, 0.42, 0, 0.15]]
    .forEach(([x, y, z, r], i) => g.add(furry(sphere(0.2), colors[i % 2], 0.08, 24, x, h + y, z, r / 0.2)));
  return g;
}

/* ---------- stars ---------- */
const extrude = (key, shape, depth, bevel) => cached(key, () => new THREE.ExtrudeGeometry(shape, {
  depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 24,
}).center());

const starShape = (inner) => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? inner : 1;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
};

/** Winter: puffy golden Christmas star. */
export function star5(mat, r = 0.2, x = 0, y = 0, z = 0) {
  return mesh(extrude('star5', starShape(0.46), 0.2, 0.13), mat, x, y, z, r);
}

/** Summer: orange starfish with little bumps. */
export function starfish(r = 0.24) {
  const g = group(mesh(extrude('fish', starShape(0.34), 0.12, 0.17), clay(0xff8a4c, { roughness: 0.5 })));
  const dot = clay(0xffe0bd);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
    for (const k of [0.25, 0.52, 0.78]) g.add(mesh(sphere(0.06), dot, Math.cos(a) * k, Math.sin(a) * k, 0.24, 1.1 - k * 0.5));
  }
  g.scale.setScalar(r);
  return g;
}

/** Spring: five round petals. */
export function blossom(r = 0.22, color = 0xffa9c8) {
  const g = group(mesh(sphere(0.26), gold(), 0, 0, 0.14, 1, 1, 0.8));
  const mat = gloss(color);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
    const p = mesh(sphere(0.46), mat, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0, 1, 0.8, 0.34);
    p.rotation.z = a;
    g.add(p);
  }
  g.scale.setScalar(r);
  return g;
}

/* ---------- Christmas ---------- */
const caneMaterial = () => cached('cane', () => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = '#fbf6ee';
  x.fillRect(0, 0, 256, 32);
  x.fillStyle = '#d3213a';
  for (let i = -2; i < 12; i++) {
    x.beginPath();
    x.moveTo(i * 28, 0);
    x.lineTo(i * 28 + 13, 0);
    x.lineTo(i * 28 + 33, 32);
    x.lineTo(i * 28 + 20, 32);
    x.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.2, clearcoat: 1 });
});

export function candyCane(h = 0.9) {
  const R = h * 0.2;
  const geo = cached('cane' + h, () => {
    const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h * 0.4, 0)];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI - (i / 8) * Math.PI;
      pts.push(new THREE.Vector3(R + Math.cos(a) * R, h * 0.75 + Math.sin(a) * R, 0));
    }
    pts.push(new THREE.Vector3(R * 2, h * 0.66, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, h * 0.065, 14);
  });
  const mat = caneMaterial();
  return group(mesh(geo, mat), mesh(sphere(0.065), mat, 0, 0, 0, h), mesh(sphere(0.065), mat, R * 2, h * 0.66, 0, h));
}

export function bauble(color, r = 0.2) {
  const band = mesh(torus(1, 0.045), gold());
  band.rotation.x = Math.PI / 2;
  const g = group(mesh(cached('ball', () => new THREE.SphereGeometry(1, 32, 24)), gloss(color)), mesh(cyl(0.26, 0.26, 0.24), gold(), 0, 1.02, 0), mesh(torus(0.17, 0.04), gold(), 0, 1.3, 0), band);
  g.scale.setScalar(r);
  return g;
}

export function holly() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  for (const [cx, cy, x, y] of [[0.3, 0.12, 0.28, 0.4], [0.5, 0.45, 0.4, 0.62], [0.2, 0.7, 0, 1], [-0.2, 0.7, -0.4, 0.62], [-0.5, 0.45, -0.28, 0.4], [-0.3, 0.12, 0, 0]]) s.quadraticCurveTo(cx, cy, x, y);
  const geo = extrude('holly', s, 0.03, 0.05);
  const g = group();
  for (const [a, tone] of [[1.9, 0x1f7a45], [-1.9, 0x1f7a45], [0.2, 0x2c8f52]]) {
    const leaf = mesh(geo, clay(tone, { roughness: 0.4 }), -Math.sin(a) * 0.22, 0.03, -Math.cos(a) * 0.22, 0.42);
    leaf.rotation.set(-Math.PI / 2, 0, a);
    g.add(leaf);
  }
  const berry = gloss(0xd81f35);
  for (const [x, z] of [[-0.06, 0], [0.07, 0.02], [0, -0.08]]) g.add(mesh(sphere(0.072), berry, x, 0.11, z));
  return g;
}

export function santaHat() {
  const red = 0xd3213a;
  const brim = furry(torus(0.3, 0.09), 0xfaf7f2, 0.05, 40, 0, 0.06, 0);
  brim.rotation.x = Math.PI / 2;
  const lower = furry(cyl(0.15, 0.29, 0.32), red, 0.025, 46, 0, 0.22, 0);
  const tip = furry(cone(0.155, 0.38), red, 0.025, 46, 0.11, 0.5, 0);
  tip.rotation.z = -0.8;
  return group(brim, lower, tip, furry(sphere(0.1), 0xffffff, 0.07, 30, 0.28, 0.6, 0));
}

export function gingerbread() {
  const dough = clay(0xb4743c, { roughness: 0.75 }), icing = clay(0xfffaf2);
  const limb = (x, y, rz, len) => {
    const m = mesh(capsule(0.085, len), dough, x, y, 0, 1, 1, 0.65);
    m.rotation.z = rz;
    return m;
  };
  const g = group(
    mesh(sphere(0.19), dough, 0, 0.7, 0, 1, 1, 0.5),
    limb(0, 0.42, 0, 0.18),
    limb(-0.18, 0.46, 1.15, 0.18), limb(0.18, 0.46, -1.15, 0.18),
    limb(-0.1, 0.16, -0.35, 0.2), limb(0.1, 0.16, 0.35, 0.2),
  );
  for (const x of [-0.065, 0.065]) g.add(mesh(sphere(0.024), icing, x, 0.74, 0.1));
  const smile = mesh(torus(0.065, 0.012, Math.PI), icing, 0, 0.675, 0.1);
  smile.rotation.z = Math.PI;
  g.add(smile, mesh(sphere(0.032), gloss(0xd81f35), 0, 0.47, 0.07), mesh(sphere(0.032), gloss(0x1f7a45), 0, 0.37, 0.07));
  return g;
}

/** Closed strand of glowing bulbs through the given points. Halos are in userData. */
export function lightString(points, count = 44) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), true, 'centripetal');
  const wire = cached('wire', () => new THREE.TubeGeometry(curve, 220, 0.014, 6, true));
  const g = group(mesh(wire, clay(0x174a30)));
  const colors = [0xffcf5c, 0xff5964, 0x6fe39a, 0x7cc8ff];
  const halo = cached('halo', () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const r = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,.85)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = r;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  });
  g.userData.halos = [];
  for (let i = 0; i < count; i++) {
    const p = curve.getPointAt(i / count);
    const bulb = mesh(sphere(0.05), glow(colors[i % 4]), p.x, p.y - 0.05, p.z, 1, 1.35, 1);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: colors[i % 4], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.setScalar(0.42);
    bulb.add(sprite);
    g.add(bulb);
    g.userData.halos.push(sprite);
  }
  return g;
}
