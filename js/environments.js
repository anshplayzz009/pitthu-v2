// Five playgrounds built from code. To add a map: write a builder in MAP_BUILDERS
// and list it in MAPS (config.js).
import { THREE } from './lib.js';
import { Builder, canvasTexture, litMaterial, glowMaterial } from './build.js';
import { FIELD } from './config.js';
import { rand } from './physics.js';

export const TIMES = {
  morning:   { top: 0x6fb7ee, low: 0xe4f3ff, sun: 0xfff0d8, sunI: 2.1, dir: [8, 12, 6], hemi: 0xcfe6ff, soil: 0x9c7a52, hemiI: 1.9 },
  afternoon: { top: 0x5ea6e0, low: 0xffe9c4, sun: 0xffdca6, sunI: 2.5, dir: [-9, 12, 5], hemi: 0xd8e8ff, soil: 0xa87c4c, hemiI: 1.7 },
  evening:   { top: 0x6a6fb8, low: 0xffc08a, sun: 0xffa866, sunI: 2.2, dir: [-12, 7, 3], hemi: 0xc9c2ff, soil: 0x8a5c48, hemiI: 1.7 },
  golden:    { top: 0x7a9fd0, low: 0xffd27a, sun: 0xffbe5c, sunI: 2.5, dir: [10, 7, -4], hemi: 0xffe8c8, soil: 0x9a6a40, hemiI: 1.5 },
  night:     { top: 0x0b1030, low: 0x3a2f5c, sun: 0xa9b8ff, sunI: 1.1, dir: [5, 12, 7], hemi: 0x9aa4e8, soil: 0x5a4060, hemiI: 1.9 }
};

const W = FIELD.halfW + 3, Z0 = FIELD.minZ - 3, Z1 = FIELD.maxZ + 3;
export const CAMERA_LIMIT = { x: W - 0.4, z0: Z0 + 0.4, z1: Z1 - 0.4 };

function ground(ctxDraw, base, speck, lineColor) {
  const size = 1024, half = 34;
  const tex = canvasTexture(size, size, g => {
    const X = x => (x + half) / (half * 2) * size, Z = z => (z + half) / (half * 2) * size, S = size / (half * 2);
    g.fillStyle = base; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = speck[i % speck.length];
      g.globalAlpha = rand(0.12, 0.5);
      const r = i % 400 === 0 ? rand(14, 40) : rand(0.8, 3.2);
      if (r > 10) g.globalAlpha = 0.1;
      g.beginPath(); g.ellipse(rand(0, size), rand(0, size), r, r * rand(0.5, 1), rand(0, 3), 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    ctxDraw?.(g, X, Z, S);
    g.strokeStyle = lineColor; g.lineWidth = 4; g.globalAlpha = 0.85;
    g.strokeRect(X(-FIELD.halfW), Z(FIELD.minZ), FIELD.halfW * 2 * S, (FIELD.maxZ - FIELD.minZ) * S);
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(X(-5), Z(FIELD.throwZ)); g.lineTo(X(5), Z(FIELD.throwZ)); g.stroke();
    g.lineWidth = 3; g.setLineDash([14, 12]);
    g.beginPath(); g.arc(X(0), Z(0), FIELD.noGuard * S, 0, 7); g.stroke();
    g.setLineDash([]);
    g.beginPath(); g.arc(X(0), Z(0), 0.62 * S, 0, 7); g.stroke();
    g.globalAlpha = 1;
  });
  const h = half, geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-h, 0, -h, -h, 0, h, h, 0, h, -h, 0, -h, h, 0, h, h, 0, -h], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1], 2));
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex }));
  m.receiveShadow = true;
  return m;
}

// ---------- props ----------
function house(b, x, z, ry, w, h, d, wall, roof, roofColor) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const part = (lx, y, lz, pw, ph, pd, col, rx = 0, rz = 0) => { const [px, pz] = at(lx, lz); b.box(px, y, pz, pw, ph, pd, col, ry, rx, rz); };
  part(0, h / 2, 0, w, h, d, wall);
  part(0, 0.18, 0, w + 0.08, 0.36, d + 0.08, 0x8d6e58);
  const front = d / 2 + 0.03;
  part(-w * 0.18, 0.95, front, 0.95, 1.9, 0.06, 0x6d4123);
  part(-w * 0.18, 0.95, front + 0.03, 0.05, 1.8, 0.03, 0x3f2413);
  part(-w * 0.18, 1.97, front + 0.05, 1.2, 0.12, 0.14, 0xf2e3c6);
  for (const off of [0.24, -0.4]) {
    if (off < 0 && w < 4) continue;
    part(w * off, 1.45, front, 0.9, 0.8, 0.05, 0xf2e3c6);
    part(w * off, 1.45, front + 0.02, 0.74, 0.64, 0.05, 0x2f4a63);
    for (const k of [-0.18, 0, 0.18]) part(w * off + k, 1.45, front + 0.05, 0.03, 0.64, 0.02, 0x222222);
    part(w * off, 1.0, front + 0.08, 1.0, 0.09, 0.2, 0xd9c7a2);
  }
  if (roof === 'tile') {
    const pitch = 0.5, run = d / 2 + 0.35, len = run / Math.cos(pitch), rise = Math.tan(pitch) * run;
    for (const side of [1, -1]) {
      part(0, h + rise / 2, side * run / 2, w + 0.5, 0.12, len, roofColor, side * pitch);
      for (let i = 0; i < Math.floor((w + 0.5) / 0.42); i++) {
        part(-(w + 0.3) / 2 + i * 0.42, h + rise / 2 + 0.08, side * run / 2, 0.1, 0.07, len, 0x9c4a30, side * pitch);
      }
    }
    part(0, h + rise + 0.05, 0, w + 0.55, 0.15, 0.22, 0x7d3824);
    for (let i = 0; i < 6; i++) part(0, h + rise * (i + 0.5) / 6, 0, w - 0.02, rise / 6, run * 2 * (1 - (i + 1) / 6.3), wall);
  } else if (roof === 'metal') {
    part(0, h + 0.2, 0.15, w + 0.45, 0.08, d + 0.8, roofColor, 0.09);
    for (let i = 0; i <= Math.floor((w + 0.3) / 0.32); i++) part(-(w + 0.3) / 2 + i * 0.32, h + 0.26, 0.15, 0.08, 0.06, d + 0.8, 0x8d99a3, 0.09);
  } else {
    part(0, h + 0.06, 0, w + 0.25, 0.12, d + 0.25, 0xe8dcc4);
    for (const k of [1, -1]) { part(0, h + 0.35, k * d / 2, w, 0.46, 0.12, wall); part(k * w / 2, h + 0.35, 0, 0.12, 0.46, d, wall); }
    const [tx, tz] = at(w * 0.25, -d * 0.2);
    b.cyl(tx, h + 0.55, tz, 0.45, 0.45, 0.9, 0x22262b, 10);
    b.cyl(tx, h + 1.05, tz, 0.15, 0.45, 0.12, 0x33383f, 10);
  }
}

function wall(b, x0, z0, x1, z1, color, cap, h = 1.25) {
  const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
  b.box((x0 + x1) / 2, h / 2, (z0 + z1) / 2, len, h, 0.25, color, ry);
  b.box((x0 + x1) / 2, h + 0.05, (z0 + z1) / 2, len, 0.1, 0.34, cap, ry);
  const n = Math.floor(len / 3.2);
  for (let i = 0; i <= n; i++) {
    const t = i / Math.max(1, n);
    b.box(x0 + (x1 - x0) * t, (h + 0.2) / 2, z0 + (z1 - z0) * t, 0.36, h + 0.2, 0.36, cap, ry);
  }
}

function tree(env, x, z, type = 'neem', s = 1) {
  const b = env.b;
  const trunk = 0x6b4a2f;
  if (type === 'banyan') {
    b.cyl(x, 1.6 * s, z, 0.4 * s, 0.65 * s, 3.2 * s, trunk, 8);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, r = rand(1.0, 1.8) * s;
      b.cyl(x + Math.sin(a) * r, 1.9 * s, z + Math.cos(a) * r, 0.05 * s, 0.07 * s, 3.8 * s, 0x7a5a3c, 5);
      b.cyl(x + Math.sin(a) * r * 0.5, 3.3 * s, z + Math.cos(a) * r * 0.5, 0.09 * s, 0.16 * s, 1.8 * s, trunk, 5, { rz: -Math.sin(a) * 0.9, rx: Math.cos(a) * 0.9 });
    }
  } else {
    b.cyl(x, 1.55 * s, z, 0.16 * s, 0.3 * s, 3.1 * s, trunk, 7);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7;
      b.cyl(x + Math.sin(a) * 0.45 * s, 3.1 * s, z + Math.cos(a) * 0.45 * s, 0.05 * s, 0.11 * s, 1.5 * s, trunk, 5, { rz: -Math.sin(a) * 0.65, rx: Math.cos(a) * 0.65 });
    }
  }
  const greens = type === 'banyan' ? [0x2f6b33, 0x3c7d3a, 0x286030] : [0x4e8f36, 0x63a63f, 0x3f7d30];
  const n = env.quality === 'low' ? 9 : 18, wide = type === 'banyan' ? 2.6 : 1.5;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = Math.sqrt((i + 0.5) / n) * wide * s;
    env.leaves.push({ x: x + Math.sin(a) * r, y: (4.0 + (1 - r / (wide * s)) * 1.1 + rand(-0.35, 0.35)) * s, z: z + Math.cos(a) * r,
      s: rand(0.55, 0.9) * s, color: greens[i % 3], phase: rand(0, 6) });
  }
}

function bush(b, x, z, s = 1) {
  for (let i = 0; i < 4; i++) b.ball(x + rand(-0.35, 0.35) * s, 0.25 * s, z + rand(-0.3, 0.3) * s, 0.4 * s, 0.35 * s, 0.4 * s, [0x3f7d30, 0x56943a][i % 2], 7);
}

function handPump(b, x, z) {
  b.cyl(x, 0.06, z, 0.6, 0.68, 0.12, 0x9a9184, 12);
  b.cyl(x, 0.55, z, 0.09, 0.11, 0.95, 0x2e6e62, 8);
  b.cyl(x, 1.08, z, 0.14, 0.14, 0.2, 0x2e6e62, 8);
  b.cyl(x + 0.18, 0.86, z, 0.04, 0.05, 0.3, 0x2e6e62, 6, { rz: 1.57 });
  b.cyl(x - 0.28, 1.25, z, 0.025, 0.025, 0.7, 0x37474f, 6, { rz: 1.15 });
  b.cyl(x + 0.45, 0.22, z, 0.17, 0.13, 0.28, 0xb0793f, 10);
}

function torus(b, x, y, z, R, r, color, ry, seg = 14) {
  for (let i = 0; i < seg; i++) {
    const a = (i + 0.5) / seg * Math.PI * 2, c = Math.cos(a) * R;
    b.box(x + Math.cos(ry) * c, y + Math.sin(a) * R, z - Math.sin(ry) * c, R * 6.6 / seg, r * 2, r * 2, color, ry, 0, a + Math.PI / 2);
  }
}

function bicycle(b, x, z, ry, color = 0xc0392b) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const bar = (x0, y0, x1, y1, col = color) => {
    const mx = (x0 + x1) / 2, len = Math.hypot(x1 - x0, y1 - y0);
    b.box(x + mx * c, (y0 + y1) / 2, z - mx * s, len, 0.045, 0.045, col, ry, 0, Math.atan2(y1 - y0, x1 - x0));
  };
  for (const w of [-0.55, 0.55]) {
    torus(b, x + w * c, 0.36, z - w * s, 0.32, 0.025, 0x222222, ry);
    bar(w - 0.3, 0.36, w + 0.3, 0.36, 0x99a1a8); bar(w, 0.06, w, 0.66, 0x99a1a8);
  }
  bar(-0.55, 0.36, -0.08, 0.34); bar(-0.55, 0.36, -0.2, 0.74); bar(-0.08, 0.34, -0.22, 0.82); bar(-0.2, 0.74, 0.38, 0.76);
  bar(-0.08, 0.34, 0.38, 0.76); bar(0.55, 0.36, 0.33, 0.95); bar(0.24, 0.96, 0.44, 0.96, 0x222222); bar(-0.34, 0.84, -0.1, 0.84, 0x222222);
}

function pole(b, x, z, h = 6.2) {
  b.cyl(x, h / 2, z, 0.09, 0.15, h, 0x7b7f82, 8);
  b.box(x, h - 0.25, z, 1.1, 0.09, 0.09, 0x555a5e);
  b.box(x, h - 0.65, z, 0.8, 0.08, 0.08, 0x555a5e);
  for (const k of [-0.48, 0.48, -0.34, 0.34]) b.ball(x + k, h - (Math.abs(k) > 0.4 ? 0.17 : 0.57), z, 0.05, 0.07, 0.05, 0xd8e2e6, 6);
}

function wire(b, x0, y0, z0, x1, y1, z1, sag = 0.5) {
  let px = x0, py = y0, pz = z0;
  for (let i = 1; i <= 8; i++) {
    const t = i / 8, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag;
    const flat = Math.hypot(x - px, z - pz);
    b.box((x + px) / 2, (y + py) / 2, (z + pz) / 2, Math.hypot(flat, y - py), 0.018, 0.018, 0x1c1c1c, Math.atan2(-(z - pz), x - px), 0, Math.atan2(y - py, flat));
    px = x; py = y; pz = z;
  }
}

function hills(b, color1, color2, dist = 55) {
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 + 0.2, d = dist + (i % 3) * 5;
    b.ball(Math.sin(a) * d, -1, Math.cos(a) * d, 12 + (i % 4) * 3, 5 + (i % 5) * 1.6, 10, i % 2 ? color1 : color2, 10, Math.PI / 2, { ry: -a });
  }
}

function bench(b, x, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const part = (lx, y, lz, w, h, d, col) => b.box(x + lx * c + lz * s, y, z - lx * s + lz * c, w, h, d, col, ry);
  for (const k of [-0.13, 0.03, 0.19]) part(0, 0.46, k, 1.4, 0.06, 0.13, 0xa66a35);
  for (const k of [0.68, 0.86]) part(0, k, -0.24, 1.4, 0.12, 0.05, 0xa66a35);
  for (const k of [-0.6, 0.6]) { part(k, 0.23, 0, 0.07, 0.46, 0.42, 0x35393d); part(k, 0.68, -0.25, 0.07, 0.55, 0.06, 0x35393d); }
}

function pot(b, x, z, s = 1) {
  b.cyl(x, 0.24 * s, z, 0.3 * s, 0.19 * s, 0.48 * s, 0xb5562f, 10);
  b.cyl(x, 0.5 * s, z, 0.33 * s, 0.33 * s, 0.07 * s, 0xd0724a, 10);
  for (let i = 0; i < 5; i++) b.ball(x + rand(-0.16, 0.16) * s, (0.65 + rand(0, 0.22)) * s, z + rand(-0.16, 0.16) * s, 0.17 * s, 0.17 * s, 0.17 * s, i === 4 ? 0xff8f1f : 0x3f8a35, 6);
}

function rock(b, x, z, s, color = 0x8f857a) {
  b.ball(x, s * 0.3, z, s, s * 0.7, s * 0.85, color, 6, Math.PI, { ry: rand(0, 6), rz: rand(-0.2, 0.2) });
}

function bunting(b, x0, z0, x1, z1, y = 3.6) {
  const cols = [0xff4757, 0xffa502, 0x2ed573, 0x1e90ff, 0xff6bd6, 0xfff200];
  const n = Math.floor(Math.hypot(x1 - x0, z1 - z0) / 0.55), ry = Math.atan2(-(z1 - z0), x1 - x0);
  wire(b, x0, y, z0, x1, y, z1, 0.5);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, yy = y - Math.sin(t * Math.PI) * 0.5;
    b.cyl(x, yy - 0.19, z, 0.2, 0, 0.36, cols[i % 6], 3, { sz: 0.12, ry });
  }
  for (const [x, z] of [[x0, z0], [x1, z1]]) b.cyl(x, y / 2, z, 0.06, 0.08, y, 0x8a5a2b, 6);
}

function stall(b, x, z, ry, color) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const part = (lx, y, lz, w, h, d, col, rx = 0) => b.box(x + lx * c + lz * s, y, z - lx * s + lz * c, w, h, d, col, ry, rx);
  part(0, 0.5, 0, 2.2, 1.0, 1.1, 0x9a6233);
  part(0, 1.04, 0, 2.3, 0.08, 1.2, 0xd9b27a);
  for (const lx of [-1.05, 1.05]) for (const lz of [-0.52, 0.52]) part(lx, 1.5, lz, 0.08, 1.9, 0.08, 0x6d4123);
  for (let i = 0; i < 8; i++) part(-1.05 + i * 0.3, 2.55, 0.1, 0.3, 0.07, 1.7, i % 2 ? 0xffffff : color, 0.16);
  for (let i = 0; i < 9; i++) b.ball(x + (-0.8 + (i % 5) * 0.4) * c, 1.17, z - (-0.8 + (i % 5) * 0.4) * s + (i > 4 ? 0.25 : -0.1), 0.12, 0.11, 0.12, [0xffa502, 0xff6348, 0x7bed9f][i % 3], 7);
}

// ---------- maps ----------
const MAP_BUILDERS = {
  village(env) {
    const b = env.b;
    env.time = 'afternoon';
    env.ground = ground(null, '#c99a62', ['#8d6a40', '#e3bd85', '#a87f4e', '#77603f', '#d8ad72'], '#f6ead0');
    wall(b, -W, Z0, W, Z0, 0xc9a27a, 0x9c6b4a);
    wall(b, -W, Z0, -W, Z1, 0xc9a27a, 0x9c6b4a);
    wall(b, W, Z0, W, Z1, 0xc9a27a, 0x9c6b4a);
    wall(b, -W, Z1, -3, Z1, 0xc9a27a, 0x9c6b4a); wall(b, 3, Z1, W, Z1, 0xc9a27a, 0x9c6b4a);
    const walls = [0xf2d7a6, 0x9fd3c7, 0xf7b7a3, 0xfbe7b5, 0xc5d8f0, 0xe8c39e];
    for (let i = 0; i < 5; i++) house(b, -12 + i * 6, Z0 - 4 - (i % 2), 0, 4.4, 2.7 + (i % 3) * 0.3, 3.4, walls[i], i % 2 ? 'metal' : 'tile', i % 2 ? 0x9aa7b0 : 0xbd5b38);
    for (let i = 0; i < 4; i++) {
      house(b, -W - 3.6, -11 + i * 7.6, Math.PI / 2, 4.6, 2.7, 3.2, walls[(i + 2) % 6], ['tile', 'flat', 'metal', 'tile'][i], i === 2 ? 0x8fa0ab : 0xb8532f);
      house(b, W + 3.6, -9 + i * 7.4, -Math.PI / 2, 4.2, 2.6, 3.2, walls[(i + 4) % 6], ['flat', 'tile', 'tile', 'metal'][i], i === 3 ? 0x9aa7b0 : 0xc1623c);
    }
    house(b, -8, Z1 + 4.5, Math.PI, 5, 3, 3.4, walls[1], 'tile', 0xb8532f);
    house(b, 8, Z1 + 4.5, Math.PI, 5, 2.8, 3.4, walls[2], 'flat');
    tree(env, FIELD.halfW - 1.1, 10.6, 'neem', 1.05); env.obstacle(FIELD.halfW - 1.1, 10.6, 0.36, 3);
    tree(env, -W + 1.3, Z1 - 2, 'banyan', 1.05); env.obstacle(-W + 1.3, Z1 - 2, 0.7, 3);
    tree(env, W - 1.2, Z0 + 1.5, 'neem', 1.1);
    tree(env, -W - 2, -15, 'neem', 1.3); tree(env, W + 2, 12, 'banyan', 1); tree(env, 3, Z1 + 8, 'neem', 1.4);
    handPump(b, -8.6, -10.6); env.obstacle(-8.6, -10.6, 0.5, 1.2);
    bicycle(b, -W + 0.75, -3, Math.PI / 2);
    for (const z of [-13, 1, 15]) pole(b, W - 0.8, z);
    for (const [a, c] of [[-13, 1], [1, 15]]) for (const k of [-0.48, 0.48]) wire(b, W - 0.8 + k, 6, a, W - 0.8 + k, 6, c);
    wire(b, W - 0.8, 5.6, 1, W + 3, 3.3, 3);
    for (let i = 0; i < 4; i++) pot(b, -5 + i * 0.75, Z0 + 0.55, 0.85);
    bush(b, 9, Z0 + 0.9, 1.1); bush(b, -10.5, Z0 + 1, 1);
    hills(env.far, 0x8fae78, 0xa3b98a);
  },

  school(env) {
    const b = env.b;
    env.time = 'morning';
    env.ground = ground((g, X, Z, S) => {
      g.fillStyle = 'rgba(232,214,170,.65)'; g.fillRect(X(-1.5), Z(-12), 3 * S, 11 * S);
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.globalAlpha = 0.6;
      for (const z of [-11, -3]) { g.beginPath(); g.moveTo(X(-1.8), Z(z)); g.lineTo(X(1.8), Z(z)); g.stroke(); }
      g.beginPath(); g.arc(X(-10), Z(6), 3 * S, -1.57, 1.57); g.stroke();
      g.strokeStyle = '#d9534f'; g.strokeRect(X(5), Z(-9), 4 * S, 6 * S);
      g.globalAlpha = 1;
    }, '#b9935f', ['#8b6b43', '#d3b07c', '#9a7a4c', '#6f7a43'], '#ffffff');
    wall(b, -W, Z0, -W, Z1, 0xf0e0b8, 0xb5483a);
    wall(b, W, Z0, W, Z1, 0xf0e0b8, 0xb5483a);
    wall(b, -W, Z1, -3, Z1, 0xf0e0b8, 0xb5483a); wall(b, 3, Z1, W, Z1, 0xf0e0b8, 0xb5483a);
    // gate
    for (const k of [-3, 3]) { b.box(k, 1.6, Z1, 0.6, 3.2, 0.6, 0xb5483a); b.ball(k, 3.35, Z1, 0.28, 0.28, 0.28, 0xf0e0b8, 8); }
    b.box(0, 3.35, Z1, 6.4, 0.55, 0.2, 0x2c4a7a);
    for (let i = 0; i < 12; i++) b.box(-2.7 + i * 0.49, 1.05, Z1 + (Math.abs(i - 5.5) < 3 ? 0.5 : 0), 0.06, 2.1, 0.06, 0x333a40);
    // school building with veranda
    const bz = Z0 - 4.5;
    b.box(0, 2.9, bz, 25, 5.8, 4.5, 0xf4d58d);
    b.box(0, 5.95, bz, 25.6, 0.35, 5, 0xb5483a);
    b.box(0, 3.0, bz + 3.1, 25, 0.28, 2.2, 0xc86b4a);
    b.box(0, 0.12, bz + 3.2, 25.4, 0.24, 2.6, 0xb9aa94);
    for (let i = 0; i <= 10; i++) b.cyl(-12.3 + i * 2.46, 1.55, bz + 4, 0.14, 0.17, 2.75, 0xfdf3d8, 8);
    for (let i = 0; i < 10; i++) {
      const x = -11.07 + i * 2.46;
      for (const y of [1.55, 4.4]) {
        b.box(x, y, bz + 2.27, 1.1, 1.25, 0.06, 0x8a5a2b);
        b.box(x, y, bz + 2.31, 0.92, 1.06, 0.05, i === 5 && y < 3 ? 0x5a3a1c : 0x3c5d7e);
        b.box(x, y, bz + 2.34, 0.05, 1.06, 0.03, 0x8a5a2b);
      }
    }
    b.box(0, 6.45, bz + 2.3, 7, 0.65, 0.15, 0x2c4a7a);
    b.cyl(-9.5, 3, Z0 + 1.2, 0.05, 0.05, 6, 0xdddddd, 6);
    b.box(-9, 5.7, Z0 + 1.2, 1, 0.2, 0.03, 0xff9933); b.box(-9, 5.5, Z0 + 1.2, 1, 0.2, 0.03, 0xffffff); b.box(-9, 5.3, Z0 + 1.2, 1, 0.2, 0.03, 0x138808);
    // basketball hoop
    const hx = W - 1.3;
    b.cyl(hx, 1.6, -4, 0.09, 0.11, 3.2, 0x555f68, 8);
    b.box(hx - 0.25, 3.3, -4, 0.08, 0.9, 1.3, 0xffffff);
    b.box(hx - 0.3, 3.2, -4, 0.02, 0.4, 0.55, 0xd9534f);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.box(hx - 0.55 + Math.cos(a) * 0.23, 3, -4 + Math.sin(a) * 0.23, 0.13, 0.035, 0.035, 0xff6a00, -a + 1.571); }
    // cricket stumps beside the pitch
    for (const k of [-0.14, 0, 0.14]) b.cyl(k, 0.35, Z0 + 1.6, 0.025, 0.025, 0.7, 0xe0b36a, 6);
    b.box(0, 0.72, Z0 + 1.6, 0.34, 0.03, 0.03, 0xe0b36a);
    for (const [x, z, ry] of [[-9.1, 0, Math.PI / 2], [9.1, 6, -Math.PI / 2]]) { bench(b, x, z, ry); env.obstacle(x, z, 0.62, 0.9); }
    bench(b, -W + 0.8, 7, Math.PI / 2); bench(b, W - 0.8, 9, -Math.PI / 2);
    for (let i = 0; i < 5; i++) { tree(env, -W - 1.6, -12 + i * 6.5, 'neem', 1.05 + (i % 2) * 0.2); tree(env, W + 1.6, -9 + i * 6.5, 'neem', 1 + (i % 3) * 0.15); }
    for (let i = 0; i < 6; i++) house(b, -15 + i * 6, Z1 + 9, Math.PI, 4.2, 2.6, 3, [0xc5d8f0, 0xf7b7a3, 0xfbe7b5][i % 3], i % 2 ? 'flat' : 'tile', 0xb8532f);
    hills(env.far, 0x93b386, 0xaac4a0);
  },

  courtyard(env) {
    const b = env.b;
    env.time = 'evening';
    env.ground = ground((g, X, Z, S) => {
      g.strokeStyle = 'rgba(90,60,45,.2)'; g.lineWidth = 2;
      for (let x = -13; x <= 13; x += 2) { g.beginPath(); g.moveTo(X(x), Z(-16)); g.lineTo(X(x), Z(16)); g.stroke(); }
      for (let z = -16; z <= 16; z += 2) { g.beginPath(); g.moveTo(X(-13), Z(z)); g.lineTo(X(13), Z(z)); g.stroke(); }
      g.fillStyle = 'rgba(80,80,90,.5)';
      g.fillRect(X(-18), Z(-19), 4.6 * S, 38 * S); g.fillRect(X(13.4), Z(-19), 4.6 * S, 38 * S);
    }, '#b98a6e', ['#8a5f4a', '#d7a98c', '#a0745c', '#6d5a52'], '#fff1d6');
    for (const k of [-W, W]) { wall(b, k, Z0, k, -3, 0xe2a07a, 0x8e4e37, 1.15); wall(b, k, 3, k, Z1, 0xe2a07a, 0x8e4e37, 1.15); }
    wall(b, -W, Z0, -3, Z0, 0xe2a07a, 0x8e4e37, 1.15); wall(b, 3, Z0, W, Z0, 0xe2a07a, 0x8e4e37, 1.15);
    wall(b, -W, Z1, W, Z1, 0xe2a07a, 0x8e4e37, 1.15);
    const cols = [0xff7675, 0x74b9ff, 0xffeaa7, 0x55efc4, 0xfd79a8, 0xa29bfe, 0xfab1a0];
    for (let i = 0; i < 6; i++) {
      house(b, -W - 6.2, -13 + i * 5.3, Math.PI / 2, 4.7, 3.2 + (i % 3) * 1.1, 3.4, cols[i % 7], i % 3 === 1 ? 'tile' : 'flat', 0xb8532f);
      house(b, W + 6.2, -13 + i * 5.3, -Math.PI / 2, 4.7, 3.6 + ((i + 1) % 3) * 0.9, 3.4, cols[(i + 3) % 7], i % 3 === 0 ? 'metal' : 'flat', 0x9aa7b0);
    }
    for (let i = 0; i < 5; i++) {
      house(b, -11 + i * 5.5, Z0 - 6, 0, 4.9, 3 + (i % 2) * 1.6, 3.4, cols[(i + 1) % 7], i % 2 ? 'flat' : 'tile', 0xa84a2c);
      house(b, -11 + i * 5.5, Z1 + 6, Math.PI, 4.9, 3.4 + (i % 3), 3.4, cols[(i + 5) % 7], 'flat');
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { pot(b, x * 8.9, z * 11.3, 1.15); env.obstacle(x * 8.9, z * 11.3, 0.4, 0.9); }
    for (let i = 0; i < 8; i++) { pot(b, -W + 0.55, -11 + i * 0.8 + (i > 3 ? 14 : 0), 0.75); pot(b, W - 0.55, -9 + i * 0.8 + (i > 3 ? 12 : 0), 0.7); }
    bicycle(b, -W + 0.8, 0, Math.PI / 2, 0x1565c0); bicycle(b, W - 0.8, 4, Math.PI / 2 + 0.15, 0x2e7d32); bicycle(b, -6, Z0 + 0.7, 0.05, 0x6a1b9a);
    bunting(b, -W, -8, W, -8, 4.6);
    pole(b, -W + 0.7, 8); pole(b, W - 0.7, -12); wire(b, -W + 0.7, 6, 8, W - 0.7, 6, -12, 0.8);
    tree(env, -6, Z1 + 2.2, 'neem', 1.1); tree(env, 8, Z0 - 2, 'neem', 1.1);
    hills(env.far, 0x80739a, 0x9a85a8);
  },

  riverside(env) {
    const b = env.b;
    env.time = 'golden';
    env.ground = ground((g, X, Z, S) => {
      g.strokeStyle = 'rgba(255,235,190,.35)'; g.lineWidth = 3;
      for (let i = 0; i < 90; i++) { const x = rand(-20, 20), z = rand(-20, 20); g.beginPath(); g.arc(X(x), Z(z), rand(0.5, 1.6) * S, 0.3, 1.4); g.stroke(); }
      g.fillStyle = 'rgba(110,130,60,.45)'; g.fillRect(X(-34), Z(-34), 20 * S, 68 * S);
    }, '#dcb980', ['#b8955f', '#f1d49c', '#c9a46c', '#8f7a58'], '#fff7e2');
    // river beyond the far end
    b.box(0, 0.02, Z0 - 10, 90, 0.02, 11, 0x3f8fb0);
    b.box(0, 0.05, Z0 - 4.3, 90, 0.06, 0.9, 0xb59a6a);
    b.box(0, 0.05, Z0 - 15.7, 90, 0.06, 0.9, 0x8f9a5a);
    env.water = [];
    for (let i = 0; i < 46; i++) env.water.push({ x: rand(-30, 30), z: Z0 - rand(5, 15), s: rand(0.6, 1.8), phase: rand(0, 6) });
    // bridge
    const bz = Z0 - 10;
    for (let i = -4; i <= 4; i++) {
      const y = 2.1 - (i / 4) ** 2 * 0.9;
      b.box(13 + 0, y, bz + i * 1.6, 2.4, 0.3, 1.75, 0x9c8266, 0, i * 0.06);
      for (const k of [-1.1, 1.1]) b.box(13 + k, y + 0.55, bz + i * 1.6, 0.12, 0.85, 0.12, 0x6e5844);
      for (const k of [-1.1, 1.1]) b.box(13 + k, y + 0.98, bz + i * 1.6, 0.14, 0.1, 1.7, 0x6e5844, 0, i * 0.06);
      if (i % 2 === 0 && Math.abs(i) < 4) b.box(13, y / 2, bz + i * 1.6, 1.8, y, 0.4, 0x87705a);
    }
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1, x = side * rand(W - 0.3, W + 5), z = rand(Z0, Z1 + 3);
      if (i % 3 === 0) rock(b, x, z, rand(0.4, 1.1)); else bush(b, x, z, rand(0.8, 1.5));
    }
    for (let i = 0; i < 22; i++) bush(b, -16 + i * 1.55, Z1 + rand(0.5, 3), rand(0.9, 1.7));
    for (const [x, z] of [[-8.6, 9], [8.4, -10.4]]) { rock(b, x, z, 0.55); env.obstacle(x, z, 0.55, 0.7); }
    for (const [x, z, s] of [[-W - 1, -10, 1.2], [-W - 2, 1, 1], [-W - 1, 11, 1.3], [W + 1.5, -6, 1.1], [W + 2, 6, 1.35], [-7, Z1 + 5, 1.2], [8, Z1 + 6, 1.1], [-12, Z0 - 19, 1.5], [0, Z0 - 20, 1.3], [9, Z0 - 19, 1.6]]) tree(env, x, z, 'neem', s);
    hills(env.far, 0x8a6a58, 0xa3795c, 48);
  },

  festival(env) {
    const b = env.b, g = env.glow;
    env.time = 'night';
    env.ground = ground((c, X, Z, S) => {
      const cols = ['#ff4757', '#ffd32a', '#1e90ff', '#2ed573'];
      for (let i = 0; i < 40; i++) { c.fillStyle = cols[i % 4]; c.globalAlpha = 0.5; const x = (i % 2 ? 1 : -1) * rand(10.4, 12.5); c.beginPath(); c.arc(X(x), Z(rand(-15, 15)), 0.18 * S, 0, 7); c.fill(); }
      c.strokeStyle = '#ffb347'; c.lineWidth = 5; c.globalAlpha = 0.5;
      for (let r = 1.1; r <= 1.5; r += 0.4) { c.beginPath(); c.arc(X(0), Z(0), r * S, 0, 7); c.stroke(); }
      c.globalAlpha = 1;
    }, '#a9815c', ['#7a5a40', '#c9a078', '#8d6a4c', '#5f4a3c'], '#ffeec2');
    for (const k of [-W, W]) wall(b, k, Z0, k, Z1, 0x9a4f6a, 0xffb347, 0.7);
    wall(b, -W, Z0, W, Z0, 0x9a4f6a, 0xffb347, 0.7); wall(b, -W, Z1, W, Z1, 0x9a4f6a, 0xffb347, 0.7);
    for (const z of [-12, -4, 4, 12]) bunting(b, -W - 0.5, z, W + 0.5, z, 6.4);
    bunting(b, -W, Z0, -W, Z1, 3.4); bunting(b, W, Z0, W, Z1, 3.4);
    const colors = [0xff4757, 0x2ed573, 0x1e90ff, 0xffd32a, 0xff6bd6, 0x7d5fff];
    for (let i = 0; i < 5; i++) {
      stall(b, -W - 2.4, -12 + i * 6, Math.PI / 2, colors[i]);
      stall(b, W + 2.4, -12 + i * 6, -Math.PI / 2, colors[(i + 2) % 6]);
    }
    for (let i = 0; i < 4; i++) stall(b, -9 + i * 6, Z0 - 2.6, 0, colors[(i + 4) % 6]);
    // decorative lights
    env.bulbs = [];
    for (const z of [-8, 0, 8]) {
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        env.bulbs.push({ x: -W + t * W * 2, y: 5.6 - Math.sin(t * Math.PI) * 0.8, z, color: colors[i % 6] });
      }
      wire(b, -W, 5.7, z, 0, 4.9, z, 0.1); wire(b, 0, 4.9, z, W, 5.7, z, 0.1);
      for (const k of [-W, W]) b.cyl(k, 2.9, z, 0.08, 0.1, 5.8, 0x5a3b22, 6);
    }
    for (let i = 0; i <= 40; i++) env.bulbs.push({ x: -W + i * W / 20, y: 0.92, z: Z0, color: colors[i % 6] }, { x: -W + i * W / 20, y: 0.92, z: Z1, color: colors[(i + 3) % 6] });
    // giant wheel in the distance
    const fx = -9, fz = Z0 - 17, fy = 7.5, R = 6;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * 6.283, x = fx + Math.cos(a) * R, y = fy + Math.sin(a) * R;
      g.box(fx + Math.cos(a + 0.13) * R, fy + Math.sin(a + 0.13) * R, fz, 1.6, 0.12, 0.12, colors[i % 6], 0, 0, a + 1.7);
      if (i % 3 === 0) { b.box(fx + Math.cos(a) * R / 2, fy + Math.sin(a) * R / 2, fz, R, 0.1, 0.1, 0xddd6ee, 0, 0, a); b.box(x, y - 0.45, fz, 0.8, 0.6, 0.7, colors[(i / 3) % 6]); }
    }
    for (const k of [-2.6, 2.6]) b.box(fx + k / 2, fy / 2, fz, 0.25, 8, 0.25, 0x8888aa, 0, 0, k * 0.125);
    for (const [x, z] of [[11, Z0 - 8], [17, Z0 - 5]]) { b.cyl(x, 1.2, z, 2.6, 2.6, 2.4, 0xd64550, 12); b.cyl(x, 3.3, z, 0, 3.1, 1.8, 0xffd32a, 12); }
    for (const x of [-1, 1]) { b.cyl(x * 9, 0.4, -11.5, 0.34, 0.34, 0.8, 0x1e90ff, 12); env.obstacle(x * 9, -11.5, 0.36, 0.8); }
    hills(env.far, 0x2a2450, 0x352a5c);
  }
};

export function buildEnvironment(mapId, quality, timeOverride) {
  const group = new THREE.Group();
  const env = {
    quality, b: new Builder(), glow: new Builder(), far: new Builder(), leaves: [], obstacles: [], water: null, bulbs: null, ground: null, time: 'afternoon',
    obstacle(x, z, r, h) { this.obstacles.push({ x, z, r, h }); }
  };
  (MAP_BUILDERS[mapId] || MAP_BUILDERS.village)(env);
  const timeName = TIMES[timeOverride] ? timeOverride : env.time;
  const sky = TIMES[timeName];

  const statics = env.b.mesh();
  group.add(env.ground, statics);
  if (env.far.p.length) group.add(env.far.mesh(litMaterial(), false));
  if (env.glow.p.length) group.add(env.glow.mesh(glowMaterial(), false));

  // sky dome with a vertical gradient
  const dome = new Builder().ball(0, 0, 0, 90, 90, 90, 0xffffff, 20);
  const top = new THREE.Color().setHex(sky.top), low = new THREE.Color().setHex(sky.low), mix = new THREE.Color();
  for (let i = 0; i < dome.p.length; i += 3) {
    const t = Math.min(1, Math.max(0, dome.p[i + 1] / 40));
    mix.copy(low).lerp(top, t);
    dome.c[i] = mix.r; dome.c[i + 1] = mix.g; dome.c[i + 2] = mix.b;
  }
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, depthWrite: false });
  const skyMesh = new THREE.Mesh(dome.geometry(), skyMat);
  skyMesh.renderOrder = -1;
  group.add(skyMesh);

  // swaying instanced foliage
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const instanced = (geo, mat, list) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((l, i) => {
      dummy.position.set(l.x, l.y, l.z); dummy.scale.setScalar(l.s ?? 1); dummy.rotation.set(0, l.phase || 0, 0); dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, color.setHex(l.color));
    });
    m.frustumCulled = false;
    group.add(m);
    return m;
  };
  let leafMesh = null, waterMesh = null;
  if (env.leaves.length) {
    const clump = new Builder().ball(0, 0, 0, 1, 0.72, 1, 0xffffff, 7).ball(0.55, -0.1, 0.3, 0.6, 0.45, 0.6, 0xdddddd, 6).ball(-0.5, 0.05, -0.35, 0.62, 0.48, 0.62, 0xeeeeee, 6);
    leafMesh = instanced(clump.geometry(), litMaterial(), env.leaves);
    leafMesh.castShadow = quality === 'high';
  }
  if (env.water) waterMesh = instanced(new Builder().box(0, 0, 0, 1, 0.02, 0.09, 0xffffff).geometry(), new THREE.MeshBasicMaterial(), env.water.map(w => ({ ...w, y: 0.05, color: 0xcdeeff, phase: 0 })));
  if (env.bulbs) instanced(new Builder().ball(0, 0, 0, 0.09, 0.11, 0.09, 0xffffff, 6).geometry(), new THREE.MeshBasicMaterial(), env.bulbs);

  let t = 0, tick = 0;
  return {
    group, sky, timeName, obstacles: env.obstacles,
    update(dt) {
      t += dt;
      if (quality === 'low' && (tick++ % 3)) return;
      if (leafMesh) {
        env.leaves.forEach((l, i) => {
          dummy.position.set(l.x + Math.sin(t * 1.3 + l.phase) * 0.07, l.y + Math.sin(t * 2 + l.phase * 2) * 0.025, l.z + Math.cos(t + l.phase) * 0.05);
          dummy.rotation.set(Math.sin(t * 1.6 + l.phase) * 0.05, l.phase, 0); dummy.scale.setScalar(l.s); dummy.updateMatrix();
          leafMesh.setMatrixAt(i, dummy.matrix);
        });
        leafMesh.instanceMatrix.needsUpdate = true;
      }
      if (waterMesh) {
        env.water.forEach((w, i) => {
          dummy.position.set(w.x + Math.sin(t * 0.5 + w.phase) * 1.2, 0.05, w.z); dummy.rotation.set(0, 0, 0);
          dummy.scale.set(w.s * (0.6 + 0.4 * Math.sin(t * 2 + w.phase)), 1, 1); dummy.updateMatrix();
          waterMesh.setMatrixAt(i, dummy.matrix);
        });
        waterMesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      group.traverse(o => {
        if (!o.isMesh && !o.isInstancedMesh) return;
        o.geometry.dispose();
        if (o.material !== litMaterial() && o.material !== glowMaterial()) { o.material.map?.dispose(); o.material.dispose(); }
        if (o.isInstancedMesh) o.dispose?.();
      });
    }
  };
}
