// The world behind the keyboard: a painted sky that eases between themes and
// weathers, plus a short effect for every key.
const SKIES = {
  winter: { top: '#0b2b22', mid: '#17503a', low: '#8e2a36', hill1: '#c9dbe4', hill2: '#eef5f7', tree: '#123c2c', orb: '#fff3cf', glow: ['#ffcf5c', '#ff5964', '#6fe39a'] },
  spring: { top: '#b9b2f0', mid: '#ffc9dc', low: '#ffeed6', hill1: '#a9d391', hill2: '#cbe8a9', tree: '#ee97b8', orb: '#fff8e0', glow: ['#ffffff', '#ff9dc0', '#c2a8ff'] },
  summer: { top: '#2ca6e4', mid: '#8fd8f2', low: '#ffedaa', hill1: '#56b36a', hill2: '#97d35c', tree: '#2f8a51', orb: '#ffd93f', glow: ['#ffffff', '#fff2a0', '#aef0ff'] },
  autumn: { top: '#3f2040', mid: '#b84c33', low: '#f4ad52', hill1: '#83391f', hill2: '#a95a24', tree: '#52221a', orb: '#ffd27a', glow: ['#ffcf6a', '#ff8a4a', '#f4e1a0'] },
};
const WEATHER_TINT = { rain: ['#33465f', 0.55], wind: ['#8fa7b8', 0.18], sun: ['#fff0b0', 0.12], snow: ['#ffffff', 0] };
const STAR_COLORS = { winter: ['#ffd76a', '#ffffff', '#ff7a80'], spring: ['#ffb3d0', '#ffffff', '#d3c2ff'], summer: ['#ff9d5c', '#ffe27a', '#8ff0e6'], autumn: ['#ffb347', '#ff7438', '#ffe08a'] };
const FLOWERS = { winter: ['#e0324a', '#ffd76a', '#ffffff'], spring: ['#ff8fb8', '#ffffff', '#b99bff'], summer: ['#ffd23f', '#ffffff', '#ff7a59'], autumn: ['#ff9a2e', '#d9452b', '#ffd06a'] };

const canvas = document.querySelector('#backdrop');
const g = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

let W = 0, H = 0;
function resize() {
  const s = 0.5; // blurred on screen, so half resolution is plenty
  W = innerWidth;
  H = innerHeight;
  canvas.width = W * s;
  canvas.height = H * s;
  g.setTransform(s, 0, 0, s, 0, 0);
}
addEventListener('resize', resize);
resize();

const bokeh = Array.from({ length: 11 }, () => ({ x: Math.random(), y: rand(0, 0.7), r: rand(24, 60), p: rand(0, 6), s: rand(0.2, 1), c: Math.floor(rand(0, 3)) }));
const stars = Array.from({ length: 28 }, () => ({ x: Math.random(), y: rand(0.02, 0.7), r: rand(11, 20), p: rand(0, 6) }));
const streaks = Array.from({ length: 55 }, () => ({ x: Math.random(), y: Math.random(), s: rand(0.6, 1.4) }));
const sprigs = Array.from({ length: 22 }, (_, i) => ({ x: (i + rand(-0.4, 0.4)) / 21, h: rand(40, 150), d: rand(0, 0.5), c: i % 3 }));

let theme = 'winter', weather = 'snow', pattern = 0;
const KEYS = ['top', 'mid', 'low', 'hill1', 'hill2', 'tree', 'orb'];
const cur = Object.fromEntries(KEYS.map((k) => [k, hex(SKIES.winter[k])]));
const tint = { c: hex('#ffffff'), a: 0 };
const fx = {}; // effect name -> seconds left
const FX_TIME = { star: 5.5, play: 3.4, bloom: 6, arrow: 2.8, ask: 7, face: 1.2, globe: 1.1 };
let washColor = '#ffffff';

/** Fade in, hold, fade out for a running effect. */
const env = (n) => (fx[n] > 0 ? Math.max(0, Math.min(1, fx[n] * 1.6, (FX_TIME[n] - fx[n]) * 2.5 + 0.05)) : 0);

function star(x, y, r, rot) {
  g.beginPath();
  if (theme === 'winter') {
    for (let i = 0; i < 10; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
  } else if (theme === 'spring') {
    for (let i = 0; i < 5; i++) {
      const a = rot + (i * Math.PI * 2) / 5;
      g.moveTo(x, y);
      g.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, 0, 7);
    }
  } else if (theme === 'summer') {
    for (let i = 0; i <= 5; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI * 2) / 5, b = a - Math.PI / 5;
      if (!i) g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      else g.quadraticCurveTo(x + Math.cos(b) * r * 0.12, y + Math.sin(b) * r * 0.12, x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
  } else {
    for (let i = 0; i < 14; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / 7, k = i % 2 ? r * 0.4 : r * (i % 4 ? 0.72 : 1);
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
  }
  g.fill();
}

function glowDot(x, y, r, color, a) {
  const c = hex(color);
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, css(c, a));
  grad.addColorStop(0.65, css(c, a * 0.7));
  grad.addColorStop(1, css(c, 0));
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function hills(color, base, amp, freq, phase) {
  g.fillStyle = css(color);
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, H * base + Math.sin((x / W) * freq + phase) * H * amp);
  g.lineTo(W, H);
  g.fill();
}

// wallpaper chosen with the Aa key
function drawPattern(t) {
  if (!pattern) return;
  g.save();
  g.globalAlpha = 0.1;
  g.fillStyle = g.strokeStyle = '#ffffff';
  const off = (t * 9) % 56;
  if (pattern === 1) {
    for (let j = -1; j * 56 < H + 56; j++) for (let x = -56; x < W + 56; x += 56) {
      g.beginPath();
      g.arc(x + off + (j & 1) * 28, j * 56 + off, 8, 0, 7);
      g.fill();
    }
  } else if (pattern === 2) {
    g.lineWidth = 22;
    for (let x = -56; x < W + H; x += 56) {
      g.beginPath();
      g.moveTo(x + off, 0);
      g.lineTo(x + off - H, H);
      g.stroke();
    }
  } else if (pattern === 3) {
    g.lineWidth = 2;
    for (let x = off; x < W; x += 56) g.fillRect(x, 0, 2, H);
    for (let y = off; y < H; y += 56) g.fillRect(0, y, W, 2);
  } else {
    g.globalAlpha = 0.24;
    for (let j = 0; j * 84 < H; j++) for (let x = 30; x < W + 42; x += 84) star(x + (j & 1) * 42, j * 84 + 30, 12, t * 0.3);
  }
  g.restore();
}

function drawOrb(t) {
  if (weather === 'rain') return;
  const sunny = weather === 'sun';
  const x = W * 0.13, y = H * 0.19, r = Math.min(W, H) * (sunny ? 0.07 : 0.05);
  const halo = g.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4);
  halo.addColorStop(0, css(cur.orb, 0.55));
  halo.addColorStop(1, css(cur.orb, 0));
  g.fillStyle = halo;
  g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  if (sunny) {
    g.strokeStyle = css(cur.orb, 0.75);
    g.lineWidth = r * 0.14;
    g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = t * 0.15 + (i * Math.PI) / 6, far = i % 2 ? 1.75 : 2.05;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 1.35, y + Math.sin(a) * r * 1.35);
      g.lineTo(x + Math.cos(a) * r * far, y + Math.sin(a) * r * far);
      g.stroke();
    }
  }
  g.fillStyle = css(cur.orb);
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}

// Christmas lights strung across the top
function garland(t) {
  const swags = Math.max(1, Math.round(W / 640)), sag = 40;
  const bulbs = ['#ffcf5c', '#ff5964', '#6fe39a', '#7cc8ff'];
  let n = 0;
  for (let s = 0; s < swags; s++) {
    const x0 = (s / swags) * W, x1 = ((s + 1) / swags) * W;
    g.strokeStyle = '#0a2218';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x0, -4);
    g.quadraticCurveTo((x0 + x1) / 2, sag * 2, x1, -4);
    g.stroke();
    for (let i = 1; i < 8; i++) {
      const u = i / 8, x = x0 + (x1 - x0) * u, y = -4 + 4 * u * (1 - u) * (sag + 2) + 7;
      const c = bulbs[n++ % 4];
      glowDot(x, y, 20, c, 0.35 + 0.3 * Math.sin(t * 3 + n * 1.9));
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, 4, 6, 0, 0, 7);
      g.fill();
    }
  }
}

function effects(t) {
  let e = env('arrow'); // northern lights
  if (e) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    ['#4dffc3', '#8f9bff', '#ff8fd0'].forEach((c, i) => {
      g.strokeStyle = css(hex(c), 0.14 * e);
      for (const lw of [70, 36, 14]) {
        g.lineWidth = lw;
        g.beginPath();
        for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, H * (0.18 + i * 0.11) + Math.sin(x / 170 + t * 4 + i * 2) * 55);
        g.stroke();
      }
    });
    g.restore();
  }

  e = env('play'); // stage lights
  if (e) {
    g.fillStyle = `rgba(20,8,40,${0.55 * e})`;
    g.fillRect(0, 0, W, H);
    g.save();
    g.globalCompositeOperation = 'lighter';
    ['#ff4f9a', '#ffd24a', '#4ad8ff', '#8cff7a'].forEach((c, i) => {
      const x = W * (0.12 + i * 0.25), a = Math.sin(t * 2.6 + i * 1.7) * 0.42;
      const beam = g.createLinearGradient(x, 0, x + Math.sin(a) * H, H);
      beam.addColorStop(0, css(hex(c), 0.6 * e));
      beam.addColorStop(1, css(hex(c), 0));
      g.fillStyle = beam;
      g.beginPath();
      g.moveTo(x - 8, 0);
      g.lineTo(x + 8, 0);
      g.lineTo(x + Math.tan(a) * H + H * 0.13, H);
      g.lineTo(x + Math.tan(a) * H - H * 0.13, H);
      g.fill();
    });
    g.restore();
  }

  e = env('star'); // night full of this season's stars
  if (e) {
    g.fillStyle = `rgba(14,10,48,${0.66 * e})`;
    g.fillRect(0, 0, W, H);
    const colors = STAR_COLORS[theme];
    stars.forEach((s, i) => {
      g.globalAlpha = e * (0.45 + 0.55 * Math.abs(Math.sin(t * 2 + s.p)));
      g.fillStyle = colors[i % 3];
      star(s.x * W, s.y * H, s.r, theme === 'winter' ? 0 : t * 0.6 + s.p);
    });
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.55 + i * 0.37) % 1;
      const x = W * (0.1 + i * 0.3) + u * W * 0.45, y = H * (0.04 + i * 0.1) + u * H * 0.3;
      const tail = g.createLinearGradient(x - 120, y - 70, x, y);
      tail.addColorStop(0, css(hex(colors[0]), 0));
      tail.addColorStop(1, css(hex(colors[0]), e * (1 - u)));
      g.globalAlpha = 1;
      g.strokeStyle = tail;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x - 120, y - 70);
      g.lineTo(x, y);
      g.stroke();
      g.globalAlpha = e * (1 - u);
      g.fillStyle = colors[0];
      star(x, y, 15, t * 3);
    }
    g.globalAlpha = 1;
  }

  if (env('bloom')) { // a meadow grows along the bottom
    const age = FX_TIME.bloom - fx.bloom;
    for (const s of sprigs) {
      const grow = Math.max(0, Math.min(1, (age - s.d) * 1.6)) * Math.min(1, fx.bloom);
      if (!grow) continue;
      const x = s.x * W + Math.sin(t * 2 + s.x * 20) * 6, h = s.h * grow;
      g.strokeStyle = theme === 'autumn' ? '#4d2616' : '#2f7a40';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(s.x * W, H);
      g.quadraticCurveTo(s.x * W, H - h * 0.6, x, H - h);
      g.stroke();
      g.fillStyle = FLOWERS[theme][s.c];
      star(x, H - h, 17 * grow, t * 0.5);
      g.fillStyle = '#ffe58a';
      g.beginPath();
      g.arc(x, H - h, 4 * grow, 0, 7);
      g.fill();
    }
  }

  for (const n of ['face', 'globe']) { // ripple of light
    if (!(fx[n] > 0)) continue;
    const u = 1 - fx[n] / FX_TIME[n];
    g.strokeStyle = css(hex(n === 'globe' ? '#ffffff' : washColor), Math.max(0, 1 - u) * 0.6);
    g.lineWidth = 20 + u * 90;
    g.beginPath();
    g.arc(W / 2, H * 0.55, Math.max(1, u * Math.hypot(W, H) * 0.75), 0, 7);
    g.stroke();
  }

  e = env('ask'); // quiet spotlight
  if (e) {
    const spot = g.createRadialGradient(W / 2, H * 0.56, Math.min(W, H) * 0.2, W / 2, H * 0.56, Math.max(W, H) * 0.7);
    spot.addColorStop(0, 'rgba(255,214,150,0)');
    spot.addColorStop(1, `rgba(24,12,30,${0.7 * e})`);
    g.fillStyle = spot;
    g.fillRect(0, 0, W, H);
  }
}

let pending = 0;
function draw(t, step) {
  // the sky only needs about 30 frames a second
  pending += step;
  if (pending < 1 / 31) return;
  const dt = pending;
  pending = 0;
  const sky = SKIES[theme];
  const k = 1 - Math.exp(-dt * 3.2);
  for (const key of KEYS) {
    const to = hex(sky[key]);
    for (let i = 0; i < 3; i++) cur[key][i] += (to[i] - cur[key][i]) * k;
  }
  const [wc, wa] = WEATHER_TINT[weather];
  const to = hex(wc);
  for (let i = 0; i < 3; i++) tint.c[i] += (to[i] - tint.c[i]) * k;
  tint.a += (wa - tint.a) * k;
  for (const n in fx) fx[n] -= dt;
  const mt = calm ? 0 : t;

  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, css(cur.top));
  grad.addColorStop(0.46, css(cur.mid));
  grad.addColorStop(0.86, css(cur.low));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  const halo = g.createRadialGradient(W / 2, H * 0.56, 0, W / 2, H * 0.56, Math.max(W, H) * 0.55);
  halo.addColorStop(0, 'rgba(255,250,235,.32)');
  halo.addColorStop(1, 'rgba(255,250,235,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, W, H);

  drawPattern(mt);
  drawOrb(mt);

  if (theme === 'spring') {
    const lw = Math.max(6, H * 0.012);
    g.lineWidth = lw;
    ['#ff9fb0', '#ffc98a', '#fff09a', '#b6e6a8', '#aacdf7', '#cdb5f5'].forEach((c, i) => {
      g.strokeStyle = c + 'aa';
      g.beginPath();
      g.arc(W * 0.72, H * 0.72, Math.max(10, Math.min(W * 0.46, H * 0.56) - i * lw), Math.PI, 0);
      g.stroke();
    });
  }

  for (const b of bokeh) {
    const x = ((b.x + mt * 0.004 * b.s) % 1) * W, y = b.y * H + Math.sin(mt * 0.5 + b.p) * 12;
    glowDot(x, y, b.r, sky.glow[b.c], (theme === 'winter' ? 0.2 : 0.14) * (0.6 + 0.4 * Math.sin(mt * (1 + b.s) + b.p)));
  }

  hills(cur.hill1, 0.74, 0.035, 5, 1);
  hills(cur.hill2, 0.82, 0.03, 4, 3.6);
  if (theme === 'winter') garland(mt);

  if (tint.a > 0.01) {
    g.fillStyle = css(tint.c, tint.a);
    g.fillRect(0, 0, W, H);
  }

  if (weather === 'rain' || weather === 'wind') {
    g.strokeStyle = weather === 'rain' ? 'rgba(220,235,255,.5)' : 'rgba(255,255,255,.45)';
    g.lineWidth = 1.5;
    g.lineCap = 'round';
    for (let i = 0; i < (weather === 'rain' ? streaks.length : 10); i++) {
      const s = streaks[i];
      g.beginPath();
      if (weather === 'rain') {
        const y = ((s.y + mt * 0.9 * s.s) % 1) * H, x = s.x * W;
        g.moveTo(x, y);
        g.lineTo(x - 4, y + 18 * s.s);
      } else {
        const x = ((s.x + mt * 0.35 * s.s) % 1.2) * W - W * 0.1, y = s.y * H;
        g.moveTo(x - 90 * s.s, y);
        g.quadraticCurveTo(x - 30, y - 12, x, y);
      }
      g.stroke();
    }
  }

  effects(t);
}

export const backdrop = {
  set(nextTheme, nextWeather) { theme = nextTheme; weather = nextWeather; },
  pattern() { pattern = (pattern + 1) % 5; },
  lasts(name, seconds) { FX_TIME[name] = fx[name] = seconds; },
  trigger(name, color) { fx[name] = FX_TIME[name]; if (color) washColor = color; },
  stop(name) { if (fx[name] > 0.5) fx[name] = 0.5; },
  draw,
};
