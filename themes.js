// Everything that changes with the season: fur colours, scenery, snow globe,
// floating things and the stars thrown by the star key.
// "winter" is the Christmas theme; it also appears whenever it snows.
import * as THREE from 'three';
import * as M from './models.js';
import * as F from './festive.js';

const { clay, chrome, mesh } = M;

const flower = (m) => { m.children[1].rotation.x = -Math.PI / 2; return m; };
const centred = (obj, x, y) => { const g = new THREE.Group(); obj.position.set(x, y, 0); g.add(obj); return g; };
const scaled = (obj, s) => { obj.scale.multiplyScalar(s); return obj; };
const flatLeaf = (color, s) => M.mapleLeaf(F.gloss(color), s);

export const ORDER = ['winter', 'spring', 'summer', 'autumn'];

export const THEMES = {
  winter: {
    weather: 'snow',
    body: 0xc01f30,
    keys: { arrow: 0x1d7a4a, globe: 0xfbfaf7, face: 0xfaf4ea, weather: 0x1d7a4a, aa: 0xf4ead6, play: 0xd62a3d, ask: 0x14573a, bloom: 0x1d7a4a, star: 0xb31b2d },
    ink: { arrow: ['#fdf3dc', '#c01f30'], aa: ['#c01f30', '#ffe9b8'], play: ['#fffaf0', '#d62a3d'], ask: ['#f4c65a', '#7a5410'] },
    washes: ['#ffcf5c', '#ff5964', '#6fe39a'],
    faces: [['frozen', 'BRRR'], ['snowman', 'HO HO'], ['flakes', 'SNOW!']],
    fall: { color: 0xffffff, count: 230, speed: 0.55, size: 1 },
    globeFloor: 0x3a5d78,
    decor(add, { BW, BD, SIDE, BACK }) {
      add(F.xmasTree(), -SIDE + 0.15, -0.15, -1.9, 1.15);
      add(F.xmasTree(), 0.55, -0.15, BACK - 0.35, 1.5);
      add(F.xmasTree(), SIDE + 0.15, -0.15, -1.6, 1.2);
      add(F.candyCane(1.35), 2.5, -0.1, BACK - 0.1, 1);
      const cane = F.candyCane(1.1);
      cane.rotation.y = Math.PI;
      add(cane, -1.5, -0.1, BACK - 0.15, 1);
      add(F.gingerbread(), SIDE + 0.12, -0.05, -0.55, 0.95);
      add(M.gift(0x1d7a4a, 0xf4c65a), -SIDE - 0.05, -0.05, 2.0, 1.35);
      add(M.gift(0xfbf6ee, 0xd62a3d), SIDE - 0.35, 0.02, BD / 2 - 0.02, 1.2);
      add(M.gift(0xd62a3d, 0xfbf6ee), -SIDE - 0.1, -0.05, 0.85, 1);
      add(F.bauble(0xd62a3d, 0.2), -SIDE + 0.75, 0.2, BD / 2 + 0.08, 1);
      add(F.bauble(0xf4c65a, 0.15), -SIDE + 1.15, 0.15, BD / 2 + 0.12, 1);
      add(F.holly(), SIDE - 1.05, 0.12, BD / 2 + 0.02, 1.15);
      // a ring of fairy lights wrapped round the base
      const x = BW / 2 + 0.07, z = BD / 2 + 0.07, pts = [];
      for (let i = 0; i < 6; i++) pts.push([-x + (i / 6) * 2 * x, i % 2 ? -0.48 : -0.2, z]);
      for (let i = 0; i < 4; i++) pts.push([x, i % 2 ? -0.48 : -0.2, z - (i / 4) * 2 * z]);
      for (let i = 0; i < 6; i++) pts.push([x - (i / 6) * 2 * x, i % 2 ? -0.48 : -0.2, -z]);
      for (let i = 0; i < 4; i++) pts.push([-x, i % 2 ? -0.48 : -0.2, -z + (i / 4) * 2 * z]);
      add(F.lightString(pts, 54), 0, 0, 0, 1, false);
    },
    floats: (i) => [
      () => F.bauble(0xd62a3d, 0.34),
      () => centred(F.candyCane(1.15), -0.23, -0.55),
      () => F.star5(F.gold(), 0.4),
      () => M.snowflake(clay(0xffffff, { emissive: 0x55555c })),
      () => M.snowflake(chrome()),
      () => F.bauble(0xf4c65a, 0.3),
    ][i](),
    topper: () => centred(F.holly(), 0, 0),
    star: () => F.star5(F.gold(), 0.4),
    burst: (i) => (i % 5 === 4 ? centred(scaled(M.snowflake(clay(0xffffff, { emissive: 0x66666e })), 0.3), 0, 0)
      : F.star5([F.gloss(0xd62a3d), F.gold(), F.gloss(0x2c9a60)][i % 3], 0.2)),
  },

  spring: {
    weather: 'sun',
    body: 0xf59ab9,
    keys: { arrow: 0xa6da86, globe: 0xfff0f4, face: 0xfff2ec, weather: 0xb6dcfb, aa: 0xc3aaf2, play: 0xff7fa8, ask: 0x8a72d4, bloom: 0xa6da86, star: 0xffe9a0 },
    ink: { arrow: ['#2f5a2a', '#e9ffd9'], aa: ['#ffffff', '#8a72d4'], play: ['#fffafc', '#ff7fa8'], ask: ['#fff3a8', '#8a6a10'] },
    washes: ['#ffffff', '#ff8fb8', '#b99bff'],
    faces: [['bloom', 'BLOOM'], ['love', 'LOVE'], ['kiss', 'MWAH'], ['happy', 'YAY'], ['wink', 'HEY']],
    fall: { color: 0xff9ec2, count: 150, speed: 0.32, size: 1 },
    globeFloor: 0x8fc4e8,
    decor(add, { BD, SIDE, BACK }) {
      add(M.blossomBranch(1.7), -SIDE + 0.5, -0.2, BACK - 0.1, 1.25);
      add(M.blossomBranch(1.6), 1.2, -0.2, BACK - 0.3, 1.35);
      add(M.blossomBranch(1.3), SIDE + 0.05, -0.2, -1.2, 1.3);
      add(F.fluffTree(0.9, [0xffb3cb, 0xffd3e0]), SIDE - 0.9, -0.15, BACK - 0.3, 1.2);
      for (const [x, z] of [[-SIDE + 0.1, 2.25], [SIDE - 0.4, BD / 2 + 0.05]]) {
        add(M.daisy(0.4, 0x8ca3ee, 0x4b5ec4, true), x, -0.05, z, 0.95);
        add(M.daisy(0.28, 0xffffff), x + 0.34, -0.05, z + 0.05, 0.85);
        add(M.tulip(0xff8fb8, 0.32), x - 0.25, -0.05, z + 0.1, 1.2);
      }
      add(M.tulip(0xffffff, 0.5), -SIDE - 0.12, -0.05, 0.9, 1.4);
      add(M.tulip(0xc7a6ee, 0.4), -SIDE - 0.18, -0.05, 0.4, 1.4);
    },
    floats: (i) => (i % 2 ? F.blossom(0.34, [0xffa9c8, 0xffffff, 0xc7a6ee][(i >> 1) % 3]) : F.cloud(0xffffff)),
    topper: () => { const f = flower(M.daisy(0.02, 0xf9c4d7, 0xf5d45a)); f.scale.setScalar(1.25); return f; },
    star: () => F.blossom(0.36),
    burst: (i) => F.blossom(0.19, [0xff8fb8, 0xffffff, 0xc7a6ee][i % 3]),
  },

  summer: {
    weather: 'sun',
    body: 0x1fb4c8,
    keys: { arrow: 0xffcb2e, globe: 0xffe596, face: 0xfff0bd, weather: 0x8fe3ee, aa: 0xfffaf0, play: 0xff5775, ask: 0x1567b0, bloom: 0x74d44e, star: 0x2f8fd8 },
    ink: { arrow: ['#5a3d00', '#fff2b8'], aa: ['#0f7f90', '#d8fbff'], play: ['#fffaf5', '#ff5775'], ask: ['#ffe27a', '#7a5a00'] },
    washes: ['#ffffff', '#ffe27a', '#8ff0e6'],
    faces: [['phew', 'PHEW'], ['glasses', 'COOL'], ['melon', 'YUM'], ['stars', 'WOW']],
    fall: { color: 0xfff3a0, count: 90, speed: -0.18, size: 0.7 },
    globeFloor: 0x2f9fd0,
    decor(add, { BD, SIDE, BACK }) {
      add(M.daisy(1.6, 0x7f9bea, 0x3f4fb0, true), -SIDE + 0.45, -0.1, BACK - 0.15, 1.2);
      add(M.daisy(1.25), -SIDE + 0.95, -0.1, BACK - 0.1, 1.15);
      for (const [x, h] of [[0.6, 1.35], [1.15, 1.8], [1.75, 1.55], [2.5, 2.05]]) add(M.daisy(h), x, -0.1, BACK - 0.2, 1.2);
      add(M.daisy(1.3), SIDE + 0.08, -0.1, -1.6, 1.25);
      add(M.daisy(0.95), SIDE + 0.12, -0.1, -0.9, 1.2);
      add(M.daisy(0.35), SIDE - 0.9, -0.05, BD / 2 + 0.05, 1.7);
      add(F.starfish(0.34), SIDE - 0.25, 0.1, BD / 2 + 0.05, 1, false);
      add(M.daisy(0.55), -SIDE - 0.22, -0.2, 1.3, 1.25);
      add(F.starfish(0.26), -SIDE - 0.05, 0.12, 2.15, 1, false);
    },
    floats: (i) => (i % 3 === 2 ? F.starfish(0.4) : F.cloud(0xffffff)),
    topper: () => { const f = flower(M.daisy(0.02)); f.scale.setScalar(1.4); return f; },
    star: () => F.starfish(0.42),
    burst: (i) => (i % 3 === 0 ? F.star5(F.gloss(0xffd23f), 0.2) : F.starfish(0.2)),
  },

  autumn: {
    weather: 'wind',
    body: 0x7c3822,
    keys: { arrow: 0xeaa421, globe: 0xdd8730, face: 0xf3a032, weather: 0xb97638, aa: 0xead3ab, play: 0xc94f22, ask: 0x4d1f38, bloom: 0x77872c, star: 0x8a2f22 },
    ink: { arrow: ['#4a2a00', '#ffe2a0'], aa: ['#7c3822', '#fff0d0'], play: ['#fff3e0', '#c94f22'], ask: ['#ffcf70', '#7a4c08'] },
    washes: ['#ffcf6a', '#ff8a4a', '#f4e1a0'],
    faces: [['pumpkin', 'BOO'], ['rainy', 'DRIP'], ['grr', 'GRR'], ['tongue', 'BLEH']],
    fall: { color: 0xe8892c, count: 80, speed: 0.48, size: 1 },
    globeFloor: 0x8a5a3a,
    decor(add, { BD, SIDE, BACK }) {
      add(F.fluffTree(1.35), -SIDE + 0.55, -0.1, BACK - 0.2, 1.25);
      add(F.fluffTree(1.25, [0xd9532b, 0xe98a2e]), 2.2, -0.1, BACK - 0.25, 1.4);
      add(F.fluffTree(0.9, [0xc8402a, 0xd9662c]), 0.5, -0.1, BACK - 0.4, 1.2);
      add(M.mushroom(), SIDE + 0.08, -0.05, -1.3, 1.7);
      add(M.mushroom(), SIDE - 0.1, -0.05, -0.8, 1.2);
      add(M.acorn(), SIDE + 0.3, -0.1, -0.65, 1.6);
      add(M.mushroom(), SIDE - 0.45, 0, BD / 2 + 0.05, 1.5);
      add(M.acorn(), SIDE - 0.95, -0.02, BD / 2 + 0.12, 1.4);
      add(M.acorn(), -SIDE - 0.02, -0.05, 1.6, 1.9);
      add(M.mushroom(), -SIDE - 0.15, -0.1, 0.75, 1.3);
      for (const [x, z, c] of [[-SIDE + 0.5, BD / 2 + 0.15, 0xd9532b], [1.1, BD / 2 + 0.15, 0xeaa421]]) {
        const leaf = flatLeaf(c, 0.26);
        leaf.rotation.x = -1.35;
        add(leaf, x, 0.12, z, 1, false);
      }
    },
    floats: (i) => (i === 1 ? F.cloud(0xffe2c4) : flatLeaf([0xd9532b, 0xeaa421, 0xb83224][i % 3], 0.5)),
    topper: () => { const g = new THREE.Group(); const leaf = flatLeaf(0xd9532b, 0.34); leaf.rotation.x = -Math.PI / 2; g.add(leaf); return g; },
    star: () => flatLeaf(0xf09a24, 0.4),
    burst: (i) => (i % 4 === 3 ? centred(scaled(M.acorn(), 1.8), 0, 0) : flatLeaf([0xd9532b, 0xf09a24, 0xffcf4a][i % 3], 0.2)),
  },
};
