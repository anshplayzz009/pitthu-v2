// Every sound is generated with WebAudio, so there are no audio files to upload.
import { Save } from './save.js';

let ctx = null, sfxGain, musicGain, noiseBuf, ambienceTimer = 0, musicTimer = 0, musicStep = 0, nextNote = 0;

function init() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ctx = new AC(); } catch { return; }
  sfxGain = ctx.createGain(); sfxGain.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  volumes();
  // soft wind bed
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320;
  const g = ctx.createGain(); g.gain.value = 0.05;
  src.connect(f); f.connect(g); g.connect(sfxGain); src.start();
}

function volumes() {
  if (!ctx) return;
  sfxGain.gain.value = Save.data.settings.sfx;
  musicGain.gain.value = Save.data.settings.music * 0.6;
}

function tone(freq, dur, { type = 'sine', vol = 0.3, to = freq, at = 0, out = sfxGain } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, { vol = 0.3, freq = 1000, to = freq, q = 1, type = 'bandpass', at = 0, attack = 0.005 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxGain);
  s.start(t, Math.random()); s.stop(t + dur + 0.02);
}

const SOUNDS = {
  click: () => tone(660, 0.07, { type: 'triangle', vol: 0.2, to: 880 }),
  step: () => noise(0.07, { vol: 0.09, freq: 500, to: 200 }),
  bounce: (k = 1) => { tone(190, 0.13, { vol: 0.35 * k, to: 80 }); noise(0.05, { vol: 0.12 * k, freq: 900 }); },
  throw: () => noise(0.28, { vol: 0.3, freq: 500, to: 2600, q: 2 }),
  stones: () => {
    for (let i = 0; i < 11; i++) {
      const at = i * 0.035 + Math.random() * 0.05;
      noise(0.07, { vol: 0.4 - i * 0.025, freq: 1500 + Math.random() * 2200, q: 5, at });
      tone(200 + Math.random() * 240, 0.08, { type: 'square', vol: 0.07, at, to: 90 });
    }
  },
  place: n => { tone(320 + (n || 0) * 45, 0.12, { type: 'triangle', vol: 0.35, to: 260 + (n || 0) * 45 }); noise(0.05, { vol: 0.25, freq: 2400, q: 4 }); },
  pickup: () => tone(420, 0.09, { type: 'triangle', vol: 0.2, to: 620 }),
  count: () => tone(520, 0.18, { type: 'square', vol: 0.14 }),
  go: () => { tone(780, 0.45, { type: 'square', vol: 0.16 }); tone(1040, 0.45, { type: 'square', vol: 0.1 }); },
  success: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, { type: 'triangle', vol: 0.28, at: i * 0.1 })),
  fail: () => [392, 330, 262].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.22, at: i * 0.14 })),
  tag: () => { tone(300, 0.3, { type: 'sawtooth', vol: 0.18, to: 110 }); noise(0.12, { vol: 0.3, freq: 700 }); },
  victory: () => [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.3, at: i * 0.15 })),
  dodge: () => noise(0.18, { vol: 0.2, freq: 1200, to: 300 }),
  cheer: () => { noise(1.4, { vol: 0.16, freq: 900, to: 1300, q: 0.7, attack: 0.4 }); noise(1.1, { vol: 0.09, freq: 1900, q: 1, attack: 0.5, at: 0.1 }); },
  moo: () => { tone(150, 0.9, { type: 'sawtooth', vol: 0.12, to: 105 }); tone(153, 0.9, { type: 'triangle', vol: 0.12, to: 108 }); },
  bark: () => [0, 0.17].forEach(at => { tone(520, 0.11, { type: 'square', vol: 0.14, to: 300, at }); noise(0.08, { vol: 0.12, freq: 1100, at }); }),
  monkey: () => [0, 0.09, 0.18, 0.3].forEach((at, i) => tone(800 + i % 2 * 500, 0.08, { type: 'sawtooth', vol: 0.1, to: 1500, at })),
  honk: () => [0, 0.28].forEach(at => { tone(440, 0.2, { type: 'square', vol: 0.15, at }); tone(554, 0.2, { type: 'square', vol: 0.11, at }); }),
  boing: () => tone(520, 0.4, { type: 'triangle', vol: 0.25, to: 90 }),
  slap: () => { noise(0.1, { vol: 0.55, freq: 1800 }); tone(120, 0.15, { vol: 0.35, to: 60 }); },
  smash: () => { for (let i = 0; i < 8; i++) noise(0.09, { vol: 0.32, freq: 900 + Math.random() * 3000, q: 6, at: i * 0.025 }); },
  aunty: () => [700, 900, 650, 950, 720].forEach((f, i) => tone(f, 0.12, { type: 'sawtooth', vol: 0.09, to: f * 1.15, at: i * 0.12 })),
  powercut: () => tone(300, 1.2, { type: 'sawtooth', vol: 0.16, to: 40 }),
  ooh: () => noise(0.8, { vol: 0.14, freq: 700, to: 350, q: 3, attack: 0.2 })
};

// gentle pentatonic loop with a dholak-like pulse
const SCALE = [262, 294, 330, 392, 440, 523, 587];
const TUNE = [0, -1, 2, 3, -1, 4, 3, -1, 2, -1, 0, 2, 3, -1, -1, -1, 4, -1, 5, 4, -1, 3, 2, -1, 3, 2, 0, -1, 0, -1, -1, -1];

function musicTick() {
  if (!ctx || Save.data.settings.music <= 0) return;
  if (nextNote < ctx.currentTime) nextNote = ctx.currentTime + 0.05;
  while (nextNote < ctx.currentTime + 0.3) {
    const at = nextNote - ctx.currentTime;
    const n = TUNE[musicStep % TUNE.length];
    if (n >= 0) tone(SCALE[n], 0.35, { type: 'triangle', vol: 0.16, at, out: musicGain });
    if (musicStep % 4 === 0) tone(110, 0.2, { vol: 0.4, to: 62, at, out: musicGain });
    if (musicStep % 4 === 2 || musicStep % 8 === 7) tone(190, 0.1, { vol: 0.2, to: 140, at, out: musicGain });
    musicStep++;
    nextNote += 0.22;
  }
}

function ambienceTick(dt) {
  ambienceTimer -= dt;
  if (ambienceTimer > 0) return;
  ambienceTimer = 2 + Math.random() * 4;
  const r = Math.random();
  if (r < 0.65) { // bird chirps
    const base = 2200 + Math.random() * 1600;
    for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) tone(base, 0.07, { vol: 0.05, to: base * 1.4, at: i * 0.11 });
  } else if (r < 0.8) { // bicycle bell in a nearby lane
    tone(2100, 0.25, { vol: 0.03 }); tone(2100, 0.3, { vol: 0.03, at: 0.18 });
  } else { // distant neighbourhood voices
    noise(0.7, { vol: 0.035, freq: 500, to: 800, q: 4, attack: 0.25 });
  }
}

export const Audio3 = {
  unlock: init,
  volumes,
  play(name, arg) {
    if (!ctx || ctx.state !== 'running') return;
    try { SOUNDS[name]?.(arg); } catch { /* sound must never stop the game */ }
  },
  update(dt) {
    if (!ctx || ctx.state !== 'running') return;
    ambienceTick(dt);
    musicTimer -= dt;
    if (musicTimer <= 0) { musicTimer = 0.1; musicTick(); }
  },
  suspend() { ctx?.suspend(); },
  resume() { if (ctx?.state === 'suspended') ctx.resume(); }
};
