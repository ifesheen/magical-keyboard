// Little clay and chrome objects, all built from code.
import * as THREE from 'three';

export const clay = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.68, metalness: 0, envMapIntensity: 0.45, ...o });
export const chrome = (color = 0xd9d9de) => new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 1, envMapIntensity: 1.15 });

const geoCache = new Map();
const cached = (key, make) => geoCache.get(key) || geoCache.set(key, make()).get(key);
const sphere = (r) => cached('s' + r, () => new THREE.SphereGeometry(r, 18, 14));
const cyl = (a, b, h) => cached(`c${a},${b},${h}`, () => new THREE.CylinderGeometry(a, b, h, 16));
const capsule = (r, l) => cached(`k${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 12));
const cone = (r, h) => cached(`o${r},${h}`, () => new THREE.ConeGeometry(r, h, 24));

export function mesh(geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}
const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };

/** Rounded box whose top is narrower than its base — the shape of a keycap. */
export function softBox(w, h, d, r, inset = 0, seg = 28) {
  const src = new THREE.BoxGeometry(w, h, d, seg, Math.max(10, Math.round(seg / 2)), seg);
  const p = src.attributes.position;
  const v = new THREE.Vector3(), q = new THREE.Vector3();
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const map = new Map(), pos = [], uv = [], remap = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    q.set(THREE.MathUtils.clamp(v.x, -hx + r, hx - r), THREE.MathUtils.clamp(v.y, -hy + r, hy - r), THREE.MathUtils.clamp(v.z, -hz + r, hz - r));
    v.sub(q).normalize().multiplyScalar(r).add(q);
    const t = (v.y + hy) / h;
    v.x *= (hx - inset * t) / hx;
    v.z *= (hz - inset * t) / hz;
    const key = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = pos.length / 3;
      map.set(key, id);
      pos.push(v.x, v.y, v.z);
      uv.push(v.x / w + 0.5, 0.5 - v.z / d);
    }
    remap[i] = id;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(Array.from(src.index.array, (i) => remap[i]));
  geo.computeVertexNormals();
  src.dispose();
  return geo;
}

/* ---------- winter ---------- */
export function pine(star = false, snowTip = true) {
  const green = clay(0x4fa763), dark = clay(0x3d9254), white = clay(0xf7f8fa);
  const g = group(
    mesh(cyl(0.09, 0.11, 0.35), clay(0x8a5a3b), 0, 0.17, 0),
    mesh(cone(0.55, 0.62), dark, 0, 0.62, 0),
    mesh(cone(0.44, 0.56), green, 0, 0.98, 0),
    mesh(cone(0.32, 0.5), dark, 0, 1.31, 0),
  );
  if (snowTip) g.add(mesh(cone(0.155, 0.23), white, 0, 1.45, 0));
  if (star) {
    const gold = clay(0xf2cd3c, { roughness: 0.4 });
    g.add(mesh(sphere(0.09), gold, 0, 1.7, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = mesh(cone(0.05, 0.2), gold, Math.cos(a) * 0.14, 1.7 + Math.sin(a) * 0.14, 0);
      ray.rotation.z = a - Math.PI / 2;
      g.add(ray);
    }
  }
  return g;
}

export function gift(boxColor, ribbonColor, s = 0.38) {
  const ribbon = clay(ribbonColor);
  const g = group(
    mesh(softBox(s, s * 0.9, s, s * 0.09, 0, 10), clay(boxColor), 0, s * 0.45, 0),
    mesh(softBox(s * 0.2, s * 0.93, s * 1.03, s * 0.03, 0, 6), ribbon, 0, s * 0.45, 0),
    mesh(softBox(s * 1.03, s * 0.93, s * 0.2, s * 0.03, 0, 6), ribbon, 0, s * 0.45, 0),
  );
  const loop = cached('bow' + s, () => new THREE.TorusGeometry(s * 0.15, s * 0.055, 8, 18));
  for (const side of [-1, 1]) {
    const l = mesh(loop, ribbon, side * s * 0.15, s * 1.0, 0);
    l.rotation.set(0, 0, side * 0.5);
    g.add(l);
  }
  return g;
}

export function snowflake(mat) {
  const g = group();
  const arm = capsule(0.065, 0.62), twig = capsule(0.05, 0.18);
  for (let i = 0; i < 6; i++) {
    const a = group(mesh(arm, mat, 0, 0.34, 0));
    for (const side of [-1, 1]) {
      const t = mesh(twig, mat, side * 0.1, 0.5, 0);
      t.rotation.z = -side * 0.85;
      a.add(t);
    }
    a.rotation.z = (i / 6) * Math.PI * 2;
    g.add(a);
  }
  return g;
}

export function snowman() {
  const white = clay(0xfafafa);
  const nose = mesh(cone(0.03, 0.11), clay(0xe8702a), 0, 0.36, 0.14);
  nose.rotation.x = Math.PI / 2;
  const eye = clay(0x222228);
  return group(
    mesh(sphere(0.16), white, 0, 0.14, 0),
    mesh(sphere(0.11), white, 0, 0.35, 0),
    mesh(cyl(0.105, 0.105, 0.045), clay(0xd8434e), 0, 0.27, 0),
    nose,
    mesh(sphere(0.018), eye, -0.04, 0.39, 0.1),
    mesh(sphere(0.018), eye, 0.04, 0.39, 0.1),
  );
}

export function house(roofColor = 0xf7f8fa) {
  const roof = mesh(cyl(0.001, 0.31, 0.24), clay(roofColor), 0, 0.37, 0);
  roof.geometry = cached('roof', () => new THREE.ConeGeometry(0.33, 0.26, 4));
  roof.rotation.y = Math.PI / 4;
  return group(
    mesh(softBox(0.38, 0.25, 0.34, 0.025, 0, 8), clay(0x9a6440), 0, 0.125, 0),
    roof,
    mesh(softBox(0.08, 0.13, 0.02, 0.008, 0, 4), clay(0x5c3822), -0.07, 0.07, 0.175),
    mesh(softBox(0.08, 0.07, 0.02, 0.008, 0, 4), clay(0xffd873, { emissive: 0x6b4a00 }), 0.08, 0.13, 0.175),
    mesh(cyl(0.03, 0.03, 0.14), clay(0x7c4a30), 0.1, 0.43, 0),
  );
}

export function frostBush() {
  const white = clay(0xffffff, { emissive: 0x333338 });
  const g = group();
  const twig = (x, y, z, len, rz, rx) => {
    const t = group(mesh(cyl(0.007, 0.012, len), white, 0, len / 2, 0));
    t.position.set(x, y, z);
    t.rotation.set(rx, 0, rz);
    g.add(t);
    return t;
  };
  for (let i = 0; i < 7; i++) {
    const t = twig(0, 0, 0, 0.22 + (i % 3) * 0.06, (i - 3) * 0.28, (i % 2 ? 1 : -1) * 0.25);
    for (const s of [-1, 1]) {
      const c = mesh(cyl(0.005, 0.007, 0.11), white, s * 0.035, 0.16, 0);
      c.rotation.z = -s * 0.9;
      t.add(c, mesh(sphere(0.018), white, s * 0.08, 0.2, 0));
    }
  }
  return g;
}

/* ---------- spring & summer ---------- */
export function blossomBranch(h = 1.5) {
  const bark = clay(0x7a4434), pink = clay(0xf5b9ce), pale = clay(0xfadce6);
  const g = group(mesh(cyl(0.025, 0.055, h), bark, 0, h / 2, 0));
  for (let i = 0; i < 4; i++) {
    const y = h * (0.45 + i * 0.16), s = i % 2 ? 1 : -1;
    const b = mesh(cyl(0.015, 0.025, 0.36), bark, s * 0.13, y + 0.1, 0);
    b.rotation.z = -s * 0.9;
    g.add(b);
    for (let j = 0; j < 4; j++) {
      g.add(mesh(sphere(0.075), j % 2 ? pink : pale, s * (0.2 + j * 0.045), y + 0.14 + (j % 3) * 0.06, (j % 2 - 0.5) * 0.12));
    }
  }
  g.add(mesh(sphere(0.11), pink, 0, h, 0), mesh(sphere(0.08), pale, 0.1, h - 0.06, 0.03));
  return g;
}

export function daisy(h = 1, petal = 0xfbfbf6, heart = 0xf3c63a, thin = false) {
  const head = group(mesh(sphere(0.09), clay(heart), 0, 0, 0.03, 1, 1, 0.7));
  const mat = clay(petal, { emissive: 0x1a1a18 });
  const n = thin ? 13 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p = mesh(sphere(0.1), mat, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0, thin ? 1.25 : 1.15, thin ? 0.35 : 0.75, 0.3);
    p.rotation.z = a;
    head.add(p);
  }
  head.position.y = h;
  head.rotation.x = -0.35;
  return group(mesh(cyl(0.022, 0.03, h), clay(0x6fa557), 0, h / 2, 0), head);
}

export function tulip(color = 0xf7a8c0, h = 0.35) {
  return group(mesh(cyl(0.012, 0.015, h), clay(0x6fa557), 0, h / 2, 0), mesh(sphere(0.07), clay(color), 0, h, 0, 1, 1.25, 1));
}

export function rainbow() {
  const g = group();
  [0xf29aa6, 0xf8c982, 0xf6ec8f, 0xa9dca0, 0xa8c8f0].forEach((c, i) => {
    g.add(mesh(new THREE.TorusGeometry(0.34 - i * 0.032, 0.016, 8, 40, Math.PI), clay(c, { emissive: 0x222222 })));
  });
  return g;
}

export function tent() {
  const t = mesh(cached('tent', () => new THREE.ConeGeometry(0.24, 0.34, 4)), clay(0xe99a4a), 0, 0.17, 0);
  t.rotation.y = Math.PI / 4;
  return group(t, mesh(cone(0.07, 0.17), clay(0x7a3f22), 0, 0.085, 0.14));
}

export function bee() {
  const black = clay(0x25221e), wing = clay(0xffffff, { transparent: true, opacity: 0.75 });
  return group(
    mesh(sphere(0.12), clay(0xf5c23a), 0, 0, 0, 1.35, 1, 1),
    mesh(sphere(0.122), black, 0.01, 0, 0, 0.28, 1.005, 1.005),
    mesh(sphere(0.108), black, -0.09, 0, 0, 0.28, 1, 1),
    mesh(sphere(0.075), black, 0.18, 0.01, 0),
    mesh(sphere(0.08), wing, -0.02, 0.14, 0.06, 0.8, 1, 0.25),
    mesh(sphere(0.08), wing, -0.02, 0.14, -0.06, 0.8, 1, 0.25),
  );
}

export function cloud(mat) {
  const g = group();
  [[0, 0, 0.34], [-0.34, -0.04, 0.24], [0.34, -0.03, 0.26], [-0.16, 0.2, 0.24], [0.18, 0.19, 0.22], [0, -0.14, 0.26]]
    .forEach(([x, y, r]) => g.add(mesh(sphere(0.3), mat, x * 1.15, y, 0, (r / 0.3) * 1.12, (r / 0.3) * 1.04, (r / 0.3) * 0.6)));
  return g;
}

/* ---------- autumn ---------- */
export function fluffTree(h = 1.1) {
  const a = clay(0xefd45e), b = clay(0xe6c247);
  const g = group(mesh(cyl(0.025, 0.045, h), clay(0xe9e3d2), 0, h / 2, 0));
  [[0, 0.28, 0, 0.23], [-0.2, 0.08, 0.04, 0.2], [0.2, 0.12, -0.02, 0.19], [0, 0.04, 0.12, 0.21], [-0.06, -0.14, 0, 0.16], [0.1, 0.42, 0, 0.15]]
    .forEach(([x, y, z, r], i) => g.add(mesh(sphere(0.2), i % 2 ? a : b, x, h + y, z, r / 0.2)));
  return g;
}

export function mushroom(s = 1) {
  const cap = mesh(cached('cap', () => new THREE.SphereGeometry(0.17, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), clay(0xd6433c), 0, 0.17, 0);
  const g = group(mesh(cyl(0.055, 0.075, 0.2), clay(0xf4ede0), 0, 0.1, 0), cap);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    g.add(mesh(sphere(0.026), clay(0xffffff), Math.cos(a) * 0.11, 0.29, Math.sin(a) * 0.11, 1, 0.5, 1));
  }
  g.scale.setScalar(s);
  return g;
}

export function acorn(s = 1) {
  const g = group(
    mesh(sphere(0.1), clay(0xb67a3f), 0, 0.1, 0, 1, 1.15, 1),
    mesh(sphere(0.11), clay(0x6d4528), 0, 0.18, 0, 1, 0.55, 1),
    mesh(cyl(0.012, 0.012, 0.06), clay(0x6d4528), 0, 0.26, 0),
  );
  g.scale.setScalar(s);
  return g;
}

const leafShape = (() => {
  const pts = [[0, 1], [0.17, 0.6], [0.45, 0.72], [0.38, 0.35], [0.9, 0.38], [0.66, 0.1], [0.82, -0.12], [0.36, -0.22], [0.42, -0.5], [0.07, -0.38], [0.06, -0.75]];
  const s = new THREE.Shape();
  s.moveTo(0, 1);
  pts.slice(1).forEach(([x, y]) => s.lineTo(x, y));
  pts.slice().reverse().forEach(([x, y]) => x && s.lineTo(-x, y));
  s.closePath();
  return s;
})();
const leafGeo = new THREE.ExtrudeGeometry(leafShape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.08, bevelSegments: 4 }).center();
export const mapleLeaf = (mat, s = 0.5) => group(mesh(leafGeo, mat, 0, 0, 0, s));

/** Four-pointed chrome sparkle used by the star key burst. */
export function sparkle(mat) {
  const g = group();
  for (let i = 0; i < 4; i++) {
    const c = mesh(cone(0.07, 0.3), mat, 0, 0, 0, 1, 1, 0.5);
    c.rotation.z = (i * Math.PI) / 2;
    c.position.set(-Math.sin(c.rotation.z) * 0.14, Math.cos(c.rotation.z) * 0.14, 0);
    g.add(c);
  }
  return g;
}
