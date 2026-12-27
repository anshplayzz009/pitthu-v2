// The seven stones: irregular meshes, scatter physics, carrying and ordered rebuilding.
import { THREE } from './lib.js';
import { Builder } from './build.js';
import { rand, clamp, resolveObstacles, damp } from './physics.js';
import { FIELD } from './config.js';

const SHADES = [0x8a8d8f, 0xa08264, 0xc2a878, 0x77706a, 0xb0926a, 0x9a9690, 0xcdb48a];

function stoneMesh(r, t, base, seed) {
  const b = new Builder(), n = 10, pts = [];
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, k = r * (0.86 + rnd() * 0.26);
    pts.push([Math.sin(a) * k, Math.cos(a) * k]);
  }
  const tint = k => {
    const c = (v) => Math.min(255, v * k) | 0;
    return (c(base >> 16 & 255) << 16) | (c(base >> 8 & 255) << 8) | c(base & 255);
  };
  const h = t / 2, centre = [0, h + 0.008, 0];
  const rim = pts.map(([x, z]) => [x * 0.86, h - rnd() * 0.012, z * 0.86]);
  const mid = pts.map(([x, z]) => [x, h * (0.25 - rnd() * 0.3), z]);
  const low = pts.map(([x, z]) => [x * 0.9, -h, z * 0.9]);
  const face = (a, c, d, col) => {
    const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
    const l = Math.hypot(nx, ny, nz) || 1, nn = [nx / l, ny / l, nz / l];
    b.tri(a, c, d, nn, nn, nn, col);
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    face(centre, rim[i], rim[j], tint(1.0 + rnd() * 0.18));
    face(rim[i], mid[i], mid[j], tint(0.85 + rnd() * 0.15));
    face(rim[i], mid[j], rim[j], tint(0.9 + rnd() * 0.15));
    face(mid[i], low[i], low[j], tint(0.65 + rnd() * 0.15));
    face(mid[i], low[j], mid[j], tint(0.7 + rnd() * 0.15));
    face([0, -h, 0], low[j], low[i], tint(0.55));
  }
  return b.mesh();
}

export class StoneSet {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    let y = 0;
    for (let i = 0; i < 7; i++) {
      const r = 0.46 - i * 0.039, t = 0.125 - i * 0.006;
      const mesh = stoneMesh(r, t, SHADES[i], 1234 + i * 977);
      scene.add(mesh);
      this.list.push({ i, r, t, mesh, slotY: y + t / 2, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, state: 'placed', carrier: null });
      y += t;
    }
    this.height = y;

    // ghost preview and slot outline
    this.ghostMat = new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.35, depthWrite: false });
    this.ghost = new THREE.Mesh(this.list[0].mesh.geometry, this.ghostMat);
    scene.add(this.ghost);
    const ringMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false });
    this.slotRing = new Builder().ring(0, 0.02, 0, 0.56, 0.66, 0x7dffb0, 32).mesh(ringMat, false);
    this.nextRing = new Builder().ring(0, 0.022, 0, 0.5, 0.6, 0xffe14a, 24).mesh(ringMat, false);
    this.beacon = new Builder().cyl(0, 0, 0, 0.11, 0, 0.18, 0xffe14a, 4).mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false);
    scene.add(this.slotRing, this.nextRing, this.beacon);
    this.showGuides = false;
    this.time = 0;
    this.reset();
  }

  get placed() { return this.list.filter(s => s.state === 'placed').length; }
  get next() { return this.list[this.placed] || null; }
  get topY() { return this.list.reduce((h, s) => s.state === 'placed' ? h + s.t : h, 0); }

  reset() {
    for (const s of this.list) {
      this.scene.add(s.mesh);
      s.state = 'placed'; s.carrier = null;
      s.mesh.position.set(0, s.slotY, 0);
      s.mesh.rotation.set(0, s.i * 0.9, 0);
    }
    this.showGuides = false;
  }

  // ball strikes the full or partial stack
  scatter(ballVel, hitY) {
    const speed = Math.hypot(ballVel.x, ballVel.z) || 1;
    const dx = ballVel.x / speed, dz = ballVel.z / speed;
    const power = clamp(speed / 16, 0.45, 1.15);
    for (const s of this.list) {
      const near = 1 - Math.min(1, Math.abs(s.slotY - hitY) / 0.8);
      const a = s.i * 2.4 + rand(-0.8, 0.8);
      const push = power * (2.4 + s.i * 0.45 + near * 3);
      s.vx = dx * push + Math.sin(a) * rand(2, 5.5) * power;
      s.vz = dz * push + Math.cos(a) * rand(2, 5.5) * power;
      s.vy = rand(1.6, 3.4) + s.i * 0.16;
      s.wx = rand(-7, 7); s.wy = rand(-5, 5); s.wz = rand(-7, 7);
      s.state = 'loose'; s.carrier = null;
    }
  }

  pickUp(s, carrier) {
    s.state = 'carried'; s.carrier = carrier;
    carrier.char.carry.add(s.mesh);
    s.mesh.position.set(0, 0, 0); s.mesh.rotation.set(0.12, 0, 0);
  }

  drop(s, x, z, throwOff = 0) {
    this.scene.add(s.mesh);
    s.state = 'loose'; s.carrier = null;
    s.mesh.position.set(x, 0.6, z);
    s.vx = rand(-1, 1) * throwOff; s.vz = rand(-1, 1) * throwOff; s.vy = 0.5;
    s.wx = rand(-3, 3); s.wz = rand(-3, 3); s.wy = 0;
  }

  place(s) {
    if (s !== this.next) return false;
    this.scene.add(s.mesh);
    s.state = 'placed'; s.carrier = null;
    s.mesh.position.set(0, s.slotY, 0);
    s.mesh.rotation.set(0, s.i * 0.9, 0);
    return true;
  }

  update(dt, obstacles, onImpact) {
    this.time += dt;
    const loose = this.list.filter(s => s.state === 'loose');
    for (const s of loose) {
      const p = s.mesh.position, rest = s.t / 2;
      s.vy -= 11 * dt;
      p.x += s.vx * dt; p.y += s.vy * dt; p.z += s.vz * dt;
      const airborne = p.y > rest + 0.02;
      if (airborne) {
        s.mesh.rotation.x += s.wx * dt; s.mesh.rotation.y += s.wy * dt; s.mesh.rotation.z += s.wz * dt;
      }
      if (p.y <= rest) {
        p.y = rest;
        if (s.vy < -1.2) { onImpact?.(p, -s.vy); s.vy = -s.vy * 0.28; s.wx *= 0.4; s.wz *= 0.4; }
        else s.vy = 0;
        const k = Math.pow(0.07, dt);
        s.vx *= k; s.vz *= k; s.wy *= k;
        // settle flat on whichever face is closest
        const flat = v => Math.round(v / Math.PI) * Math.PI;
        const e = damp(14, dt);
        s.mesh.rotation.x += (flat(s.mesh.rotation.x) - s.mesh.rotation.x) * e;
        s.mesh.rotation.z += (flat(s.mesh.rotation.z) - s.mesh.rotation.z) * e;
      }
      // never leave the playground
      const lx = FIELD.halfW - 0.7;
      if (Math.abs(p.x) > lx) { p.x = Math.sign(p.x) * lx; s.vx *= -0.3; }
      if (p.z > FIELD.maxZ - 0.7) { p.z = FIELD.maxZ - 0.7; s.vz *= -0.3; }
      if (p.z < FIELD.minZ + 0.7) { p.z = FIELD.minZ + 0.7; s.vz *= -0.3; }
      resolveObstacles(p, s.r, obstacles);
    }
    for (let i = 0; i < loose.length; i++) {
      for (let j = i + 1; j < loose.length; j++) {
        const a = loose[i].mesh.position, b = loose[j].mesh.position;
        if (Math.abs(a.y - b.y) > 0.2) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, min = (loose[i].r + loose[j].r) * 0.92;
        if (d < min) {
          const push = (min - d) * 0.5;
          a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push;
        }
      }
    }
    // guides
    const next = this.next, on = this.showGuides && !!next;
    this.ghost.visible = this.slotRing.visible = on;
    const lookFor = on && next.state === 'loose';
    this.nextRing.visible = this.beacon.visible = lookFor;
    if (on) {
      this.ghost.geometry = next.mesh.geometry;
      this.ghost.position.set(0, next.slotY, 0);
      this.ghost.rotation.set(0, next.i * 0.9, 0);
      this.ghostMat.opacity = 0.3 + Math.sin(this.time * 5) * 0.18;
    }
    if (lookFor) {
      this.nextRing.position.set(next.mesh.position.x, 0, next.mesh.position.z);
      this.beacon.position.set(next.mesh.position.x, 0.75 + Math.sin(this.time * 5) * 0.1, next.mesh.position.z);
    }
  }

  dispose() {
    for (const s of this.list) { s.mesh.parent?.remove(s.mesh); s.mesh.geometry.dispose(); }
    this.scene.remove(this.ghost, this.slotRing, this.nextRing, this.beacon);
  }
}
