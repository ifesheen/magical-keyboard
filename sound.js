// Tiny synthesised sounds. Nothing plays until the visitor presses something.
// The speaker button turns them off; ?mute in the address starts silent.
let muted = new URLSearchParams(location.search).has('mute');
let ctx, out;

/** Creates the audio engine, or wakes it. Browsers only allow this from a press. */
function wake() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const limiter = ctx.createDynamicsCompressor();
    out = ctx.createGain();
    out.gain.value = 2.6;
    out.connect(limiter).connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume();
}
for (const type of ['pointerdown', 'pointerup', 'keydown', 'touchend']) {
  addEventListener(type, () => { if (!muted) wake(); }, { capture: true, passive: true });
}

function note(freq, at = 0, dur = 0.18, type = 'sine', gain = 0.09, slide = 0, dest) {
  if (muted) return;
  wake();
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest || out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

/* ---------- a new little song on every press ---------- */
// Nothing is recorded or copied: each tune is composed on the spot from chords,
// rhythm and a wandering melody, in a style that belongs to the season.
const STYLES = {
  winter: { name: 'music box', scale: [0, 2, 4, 5, 7, 9, 11], progs: [[0, 3, 4, 0], [0, 5, 3, 4], [3, 4, 2, 5], [0, 4, 5, 3]], bpm: [92, 112], lead: 'sine', ring: 0.7, shine: 2, jingle: true },
  spring: { name: 'garden flute', scale: [0, 2, 4, 5, 7, 9, 11], progs: [[0, 4, 5, 3], [0, 2, 3, 4], [3, 0, 4, 5], [0, 3, 1, 4]], bpm: [104, 126], lead: 'triangle', ring: 0.4, shine: 0 },
  summer: { name: 'beach pluck', scale: [0, 2, 4, 5, 7, 9, 10], progs: [[0, 3, 4, 3], [0, 6, 3, 0], [0, 5, 3, 4], [3, 4, 0, 5]], bpm: [118, 138], lead: 'square', ring: 0.18, shine: 0, swing: 0.17 },
  autumn: { name: 'rainy marimba', scale: [0, 2, 3, 5, 7, 8, 10], progs: [[0, 5, 2, 6], [0, 3, 4, 0], [0, 6, 5, 4], [5, 2, 3, 4]], bpm: [78, 98], lead: 'sine', ring: 0.45, shine: 4 },
};
const RHYTHMS = [
  [0, 2, 4, 6], [0, 1, 2, 4, 6], [0, 3, 4, 6, 7], [0, 2, 3, 4, 6], [0, 4, 5, 6, 7], [0, 1, 3, 5, 6], [0, 2, 5, 6], [0, 3, 6],
];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function compose(season) {
  const st = STYLES[season];
  const root = 261.63 * 2 ** (pick([-3, -2, 0, 2, 4, 5]) / 12);
  const freq = (degree, octave = 0) => {
    const o = Math.floor(degree / 7);
    return root * 2 ** ((st.scale[degree - o * 7] + 12 * (o + octave)) / 12);
  };
  const beat = 60 / (st.bpm[0] + Math.random() * (st.bpm[1] - st.bpm[0])) / 2; // an eighth note
  const prog = pick(st.progs);
  const motif = pick(RHYTHMS), answer = pick(RHYTHMS.filter((r) => r !== motif));
  const melody = [], backing = [];
  let degree = prog[0] + pick([0, 2, 4]);
  prog.forEach((chord, bar) => {
    const start = bar * 8;
    const rhythm = bar % 2 ? answer : motif;
    rhythm.forEach((slot, i) => {
      const strong = slot % 4 === 0;
      if (strong) {
        // land on a chord tone near the last note
        const tones = [0, 2, 4, 7, 9].map((x) => chord + x);
        tones.sort((x, y) => Math.abs(x - degree) - Math.abs(y - degree));
        degree = pick(tones.slice(0, 2));
      } else {
        degree += pick([-2, -1, -1, 1, 1, 2]);
      }
      degree = Math.max(0, Math.min(11, degree));
      const length = ((rhythm[i + 1] ?? 8) - slot) * beat;
      melody.push({ at: (start + slot + (slot % 2 ? st.swing || 0 : 0)) * beat, f: freq(degree, 1), length });
    });
    backing.push({ at: start * beat, f: freq(chord, -1), length: beat * 4, gain: 0.07 });
    backing.push({ at: (start + 4) * beat, f: freq(chord + 4, -1), length: beat * 4, gain: 0.05 });
    for (const k of [2, 6]) for (const x of [2, 4]) backing.push({ at: (start + k) * beat, f: freq(chord + x), length: beat * 1.4, gain: 0.018 });
  });
  const end = 32 * beat;
  const home = freq(prog[0] % 7 === 0 ? 7 : prog[0], 1);
  melody.push({ at: end, f: home, length: beat * 5 });
  backing.push({ at: end, f: freq(0, -1), length: beat * 5, gain: 0.07 });
  return { st, beat, melody, backing, duration: end + beat * 6 };
}

let tuneTimers = [], tuneBus;

export const sound = {
  get muted() { return muted; },
  toggle() {
    muted = !muted;
    if (!muted) this.chime(0);
    return muted;
  },
  click() { note(190, 0, 0.07, 'triangle', 0.14, 0.5); },
  talk(n) { for (let i = 0; i < n; i++) note(500 + (i % 3) * 130, i * 0.09, 0.07, 'square', 0.025); },
  chime(i) { [0, 2, 4].forEach((s, k) => note(SCALE[(s + i) % 6], k * 0.08, 0.5, 'sine', 0.06)); },
  whoosh() { note(220, 0, 0.55, 'sine', 0.05, 3.2); },
  sparkle() { for (let i = 0; i < 8; i++) note(SCALE[i % 6] * 2, i * 0.045, 0.2, 'sine', 0.035); },
  /** Plays a freshly composed song and returns how long it lasts, in seconds. */
  tune(season, onBeat) {
    tuneTimers.forEach(clearTimeout);
    tuneBus?.disconnect(); // silences whatever was still playing
    tuneBus = null;
    const song = compose(season);
    const { st, melody, backing, beat } = song;
    if (!muted) {
      wake();
      tuneBus = ctx.createGain();
      tuneBus.connect(out);
      for (const n of melody) {
        const dur = Math.max(st.ring, n.length * 0.9);
        note(n.f, n.at, dur, st.lead, st.lead === 'square' ? 0.035 : 0.09, 0, tuneBus);
        if (st.shine) note(n.f * st.shine, n.at, dur * 0.5, 'sine', 0.018, 0, tuneBus);
      }
      for (const n of backing) note(n.f, n.at, n.length, 'triangle', n.gain, 0, tuneBus);
      if (st.jingle) {
        for (let i = 0; i < 32; i += 2) note(5200 + (i % 4) * 180, i * beat, 0.05, 'square', 0.006, 0, tuneBus);
      }
    }
    tuneTimers = melody.map((n, i) => setTimeout(() => onBeat(i), n.at * 1000));
    return song.duration;
  },
};
