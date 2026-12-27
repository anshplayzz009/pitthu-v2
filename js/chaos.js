// "Gully Chaos": everything that makes a neighbourhood match unfair to both sides equally.
// Levels: off | masala | tadka
import { THREE } from './lib.js';
import { Builder } from './build.js';
import { createCharacter } from './characters.js';
import { rand, dist2D, clamp, angleDiff } from './physics.js';
import { FIELD, PHYS } from './config.js';

const faceTo = (o, x, z) => Math.atan2(x - o.x, z - o.z);
const pick = a => a[Math.random() * a.length | 0];

function quadruped({ body, patch, belly, len, high, girth, head, horns, ears, tail }) {
  const root = new THREE.Group();
  let b = new Builder();
  b.ball(0, high, 0, girth, girth * 0.95, len / 2, body, 12);
  if (patch) {
    b.ball(girth * 0.62, high + girth * 0.35, -len * 0.12, girth * 0.45, girth * 0.5, len * 0.17, patch, 8);
    b.ball(-girth * 0.6, high + girth * 0.1, len * 0.14, girth * 0.45, girth * 0.55, len * 0.14, patch, 8);
    b.ball(0, high + girth * 0.82, len * 0.22, girth * 0.34, girth * 0.34, girth * 0.4, body, 8);
  }
  b.ball(0, high - girth * 0.4, -len * 0.05, girth * 0.75, girth * 0.6, len * 0.33, belly, 8);
  const hy = high + girth * 0.55, hz = len / 2 + head * 0.35;
  b.cyl(0, high + girth * 0.3, len * 0.42, head * 0.55, head * 0.8, head * 1.6, body, 8, { rx: 0.9 });
  b.ball(0, hy, hz, head * 0.85, head * 0.85, head, body, 10);
  b.ball(0, hy - head * 0.3, hz + head * 0.75, head * 0.55, head * 0.45, head * 0.55, belly, 8);
  for (const s of [-1, 1]) {
    b.ball(s * head * 0.42, hy + head * 0.28, hz + head * 0.72, head * 0.16, head * 0.18, head * 0.1, 0xffffff, 6);
    b.ball(s * head * 0.42, hy + head * 0.28, hz + head * 0.82, head * 0.09, head * 0.1, head * 0.05, 0x14100c, 6);
    b.ball(s * head * 0.95, hy + head * 0.3, hz - head * 0.15, head * 0.38 * ears, head * 0.2, head * 0.15, patch || body, 6, Math.PI, { rz: s * 0.4 });
    if (horns) b.cyl(s * head * 0.55, hy + head * 1.0, hz - head * 0.1, 0, head * 0.16, head * 0.75, 0xe9ddc0, 6, { rz: -s * 0.5 });
    b.ball(s * head * 0.2, hy - head * 0.22, hz + head * 1.25, head * 0.08, head * 0.08, head * 0.05, 0x3a241c, 5);
  }
  if (horns) { // marigold garland
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.283;
      b.ball(Math.sin(a) * head * 0.95, high + girth * 0.42 + Math.cos(a) * head * 0.75, len * 0.43 - Math.cos(a) * head * 0.45, 0.06, 0.06, 0.06, i % 2 ? 0xff9f1a : 0xffd32a, 5);
    }
  }
  if (tail === 'curl') for (let i = 0; i < 7; i++) b.ball(0, high + Math.sin(i * 0.55) * girth * 1.6, -len / 2 - Math.sin(i * 0.33) * girth * 1.5, girth * 0.22, girth * 0.22, girth * 0.22, body, 6);
  else { b.cyl(0, high - girth * 0.1, -len / 2 - 0.05, 0.02, 0.035, girth * 1.7, body, 6, { rx: 0.35 }); b.ball(0, high - girth * 0.95, -len / 2 - 0.2, 0.06, 0.1, 0.06, patch || body, 6); }
  root.add(b.mesh());
  const legs = [];
  const legH = high - girth * 0.35;
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const g = new THREE.Group(); g.position.set(x * girth * 0.6, legH, z * len * 0.32); root.add(g);
    b = new Builder();
    b.cyl(0, -legH / 2, 0, girth * 0.2, girth * 0.14, legH, body, 7);
    b.cyl(0, -legH + 0.04, 0.01, girth * 0.17, girth * 0.19, 0.08, 0x3a2a20, 7);
    g.add(b.mesh()); legs.push(g);
  }
  return { root, legs, t: 0, walk(dt, speed) { this.t += dt * speed * 4.5; this.legs.forEach((l, i) => l.rotation.x = speed > 0.05 ? Math.sin(this.t + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.5 : 0); } };
}

function rickshaw() {
  const b = new Builder();
  b.box(0, 0.62, 0, 1.25, 0.7, 2.1, 0x1f8a4c);
  b.box(0, 1.02, 0, 1.3, 0.12, 2.15, 0xffd32a);
  b.ball(0, 1.82, -0.1, 0.72, 0.36, 1.12, 0xffd32a, 12, 1.57);
  b.box(0, 1.8, -0.1, 1.35, 0.1, 2.1, 0x222222);
  for (const [x, z] of [[-0.6, 0.75], [0.6, 0.75], [-0.6, -0.9], [0.6, -0.9]]) b.box(x, 1.42, z, 0.07, 0.75, 0.07, 0x222222);
  b.box(0, 1.35, -0.95, 1.25, 0.6, 0.08, 0x1f8a4c);
  b.box(0, 0.68, 1.12, 0.8, 0.62, 0.3, 0x1f8a4c);
  b.ball(0, 0.78, 1.3, 0.13, 0.13, 0.08, 0xfff7c2, 8);
  for (const [x, z] of [[0, 1.05], [-0.66, -0.7], [0.66, -0.7]]) {
    b.cyl(x, 0.28, z, 0.28, 0.28, 0.16, 0x151515, 12, { rz: 1.57 });
    b.cyl(x, 0.28, z, 0.11, 0.11, 0.18, 0xbfc5cc, 8, { rz: 1.57 });
  }
  // driver
  b.ball(0, 1.22, 0.5, 0.26, 0.32, 0.18, 0xc0392b, 8);
  b.ball(0, 1.66, 0.52, 0.17, 0.19, 0.17, 0xb9784f, 8);
  b.box(0, 1.6, 0.69, 0.18, 0.045, 0.02, 0x1b1210);
  for (let i = 0; i < 5; i++) b.ball(-0.5 + i * 0.25, 1.02, 1.0, 0.05, 0.05, 0.05, i % 2 ? 0xff4757 : 0x1e90ff, 5);
  return b.mesh();
}

export class Chaos {
  constructor(world, match, level) {
    this.world = world; this.match = match; this.level = level;
    this.group = new THREE.Group(); world.scene.add(this.group);
    this.own = []; this.list = null;
    this.props = []; this.traps = []; this.cows = [];
    this.dog = null; this.monkey = null; this.auto = null; this.chappal = null; this.chai = null; this.aunty = null;
    this.dark = 0; this.t = 0; this.timers = {};
    this.quipT = 0;
    this.kites();
    this.resetTimers();
  }

  get active() { return this.level !== 'off'; }
  get obstacles() { return this.list || (this.list = [...this.world.env.obstacles, ...this.own]); }

  say(key, force) {
    if (!force && this.quipT > 0) return;
    this.quipT = 2.5;
    this.match.quip(key);
  }

  resetTimers() {
    const k = this.level === 'tadka' ? 0.6 : 1;
    const old = this.timers;
    // the slow timers carry over between rounds, so they do get their turn
    this.timers = {
      auto: rand(7, 14) * k, dog: rand(5, 11) * k, monkey: rand(4, 9) * k, chai: rand(6, 14), idle: 0,
      power: old.power ?? rand(22, 40) * k, mummy: old.mummy ?? rand(12, 26) * k, aunty: old.aunty ?? rand(8, 16) * k
    };
  }

  kites() {
    this.kiteList = [];
    for (let i = 0; i < 6; i++) {
      const b = new Builder(), col = [0xff4757, 0x1e90ff, 0xffd32a, 0x2ed573, 0xff6bd6, 0xffa502][i];
      b.tri([0, 0.9, 0], [-0.6, 0, 0], [0.6, 0, 0], [0, 0, 1], [0, 0, 1], [0, 0, 1], col);
      b.tri([0, -0.7, 0], [0.6, 0, 0], [-0.6, 0, 0], [0, 0, 1], [0, 0, 1], [0, 0, 1], 0xffffff);
      for (let k = 1; k < 7; k++) b.box(Math.sin(k) * 0.12, -0.7 - k * 0.28, 0, 0.16, 0.07, 0.02, col);
      const m = b.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), false);
      this.group.add(m);
      this.kiteList.push({ m, x: -26 + i * 10 + rand(-3, 3), y: rand(10, 16), z: -rand(24, 40), p: rand(0, 6) });
    }
  }

  clearRound() {
    const G = this.group;
    for (const o of [...this.props, ...this.traps]) G.remove(o.mesh);
    for (const c of this.cows) G.remove(c.body.root);
    for (const k of ['dog', 'monkey', 'auto', 'chappal', 'chai']) this.remove(k);
    if (this.aunty) { G.remove(this.aunty.char.root); this.aunty.char.dispose(); this.aunty = null; }
    this.props = []; this.traps = []; this.cows = []; this.own.length = 0; this.list = null;
    this.match.ball.stolen = false;
    this.setDark(false);
  }

  remove(key) {
    const o = this[key];
    if (!o) return;
    if (key === 'dog' && o.has) { this.match.ball.stolen = false; }
    if (key === 'monkey' && o.stone) this.dropMonkeyStone();
    this.group.remove(o.mesh);
    if (o.stripe) this.group.remove(o.stripe);
    this[key] = null;
  }

  freeSpot(minStack = 3) {
    for (let i = 0; i < 30; i++) {
      const x = rand(-FIELD.halfW + 1.4, FIELD.halfW - 1.4), z = rand(FIELD.minZ + 2, FIELD.throwZ - 1.2);
      if (Math.hypot(x, z) < minStack) continue;
      if (Math.abs(x) < 1.5 && z > 0) continue;                    // keep a throwing lane
      if ([...this.world.env.obstacles, ...this.own].some(o => Math.hypot(x - o.x, z - o.z) < o.r + 1.4)) continue;
      return { x, z };
    }
    return { x: FIELD.halfW - 2, z: -FIELD.throwZ };
  }

  addProp(type) {
    const spot = this.freeSpot(3.4), b = new Builder();
    let r, h;
    if (type === 'matka') {
      r = 0.34; h = 0.75;
      b.ball(0, 0.32, 0, 0.34, 0.32, 0.34, 0xb5562f, 12).cyl(0, 0.66, 0, 0.17, 0.13, 0.12, 0xb5562f, 10).cyl(0, 0.73, 0, 0.2, 0.2, 0.04, 0xd0724a, 10);
      for (let i = 0; i < 10; i++) b.ball(Math.sin(i * 0.63) * 0.34, 0.34, Math.cos(i * 0.63) * 0.34, 0.03, 0.03, 0.03, 0xffffff, 5);
    } else if (type === 'drum') {
      r = 0.42; h = 1.05;
      b.cyl(0, 0.5, 0, 0.4, 0.4, 1.0, 0x1565c0, 14).cyl(0, 1.02, 0, 0.42, 0.42, 0.05, 0x0d47a1, 14).cyl(0, 0.3, 0, 0.42, 0.42, 0.05, 0x0d47a1, 14).cyl(0, 0.72, 0, 0.42, 0.42, 0.05, 0x0d47a1, 14);
    } else {
      r = 0.8; h = 0.6;
      for (const x of [-0.85, 0.85]) b.box(x, 0.48, 0, 0.1, 0.1, 1.0, 0x8a5a2b);
      for (const z of [-0.45, 0.45]) b.box(0, 0.48, z, 1.8, 0.1, 0.1, 0x8a5a2b);
      for (const x of [-0.85, 0.85]) for (const z of [-0.45, 0.45]) b.cyl(x, 0.25, z, 0.06, 0.06, 0.55, 0x6d4123, 8);
      for (let i = 0; i < 12; i++) b.box(-0.74 + i * 0.135, 0.5, 0, 0.05, 0.02, 0.86, i % 2 ? 0xe8d8b0 : 0xc0392b);
      for (let i = 0; i < 6; i++) b.box(0, 0.515, -0.33 + i * 0.132, 1.62, 0.015, 0.05, 0xe8d8b0);
    }
    const mesh = b.mesh();
    mesh.position.set(spot.x, 0, spot.z);
    mesh.rotation.y = rand(-0.5, 0.5);
    this.group.add(mesh);
    const obstacle = { x: spot.x, z: spot.z, r, h };
    this.own.push(obstacle); this.list = null;
    this.props.push({ type, mesh, obstacle });
  }

  addTrap(type) {
    const spot = this.freeSpot(2.6), b = new Builder();
    if (type === 'puddle') {
      b.ring(0, 0.015, 0, 0, 0.85, 0x5b3f2a, 18).ring(0.45, 0.017, 0.3, 0, 0.45, 0x5b3f2a, 12).ring(-0.15, 0.02, -0.1, 0, 0.35, 0x8fa9b8, 12);
    } else {
      b.ball(0, 0.04, 0, 0.09, 0.05, 0.09, 0xf5d020, 8);
      for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; b.ball(Math.sin(a) * 0.17, 0.025, Math.cos(a) * 0.17, 0.055, 0.02, 0.18, 0xffe135, 6, Math.PI, { ry: a }); }
    }
    const mesh = b.mesh(undefined, false);
    mesh.position.set(spot.x, 0, spot.z);
    this.group.add(mesh);
    this.traps.push({ type, mesh, x: spot.x, z: spot.z, r: type === 'puddle' ? 0.95 : 0.4 });
  }

  addCow(i) {
    const body = quadruped({ body: i ? 0x9a6b4a : 0xefe6d4, patch: i ? 0x6b4630 : 0x8a5a3c, belly: 0xf2d5c4, len: 1.75, high: 0.98, girth: 0.46, head: 0.25, horns: true, ears: 1, tail: 'hang' });
    this.group.add(body.root);
    const side = i ? 1 : -1;
    const cow = { body, x: side * (FIELD.halfW - 1.5), z: i ? 3.5 : -6, yaw: -side * 1.5, goal: null, rest: rand(1, 3), moo: rand(4, 9), parts: [{ r: 0.58, h: 1.55 }, { r: 0.55, h: 1.5 }] };
    this.own.push(...cow.parts); this.list = null;
    this.cows.push(cow);
  }

  startRound() {
    this.clearRound();
    this.resetTimers();
    if (!this.active) return;
    const tadka = this.level === 'tadka';
    this.addProp('charpai'); this.addProp('matka'); this.addProp('matka'); this.addProp('drum');
    if (tadka) { this.addProp('charpai'); this.addProp('matka'); }
    for (let i = 0; i < (tadka ? 3 : 2); i++) { this.addTrap('puddle'); this.addTrap('peel'); }
    this.addCow(0);
    if (tadka) this.addCow(1);
    this.moveCows(0);
  }

  // ---------- characters of the neighbourhood ----------
  moveCows(dt) {
    for (const c of this.cows) {
      let speed = 0;
      c.rest -= dt; c.moo -= dt;
      if (c.moo <= 0) { c.moo = rand(8, 18); this.world.audio.play('moo'); }
      if (c.rest <= 0 && !c.goal) c.goal = { x: rand(-FIELD.halfW + 2, FIELD.halfW - 2), z: rand(-7, 5) };
      if (c.goal) {
        const d = Math.hypot(c.goal.x - c.x, c.goal.z - c.z);
        if (d < 0.4) { c.goal = null; c.rest = rand(1.5, 5); }
        else {
          c.yaw += clamp(angleDiff(c.yaw, faceTo(c, c.goal.x, c.goal.z)), -1.2 * dt, 1.2 * dt);
          speed = 0.65;
          const nx = c.x + Math.sin(c.yaw) * speed * dt, nz = c.z + Math.cos(c.yaw) * speed * dt;
          // she walks around the stones, mostly out of manners
          if (Math.hypot(nx, nz) > 2.5) { c.x = nx; c.z = nz; }
          else { const a = Math.atan2(c.x, c.z) + 0.8; c.goal = { x: Math.sin(a) * 5, z: Math.cos(a) * 5 }; }
        }
      }
      c.body.root.position.set(c.x, 0, c.z); c.body.root.rotation.y = c.yaw;
      c.body.walk(dt, speed);
      const sx = Math.sin(c.yaw), cz = Math.cos(c.yaw);
      Object.assign(c.parts[0], { x: c.x + sx * 0.6, z: c.z + cz * 0.6 });
      Object.assign(c.parts[1], { x: c.x - sx * 0.45, z: c.z - cz * 0.45 });
    }
  }

  spawnDog() {
    const body = quadruped({ body: 0xc98d4b, patch: 0xf1e3c8, belly: 0xf1e3c8, len: 0.75, high: 0.46, girth: 0.17, head: 0.15, horns: false, ears: 1.1, tail: 'curl' });
    const side = Math.random() < 0.5 ? -1 : 1;
    this.group.add(body.root);
    this.dog = { body, mesh: body.root, x: side * (FIELD.halfW + 1.5), z: rand(-6, 4), yaw: 0, has: false, t: 0, leaving: false, goal: null };
    this.world.audio.play('bark');
  }

  shoo() {
    const d = this.dog, b = this.match.ball;
    if (!d || !d.has) return;
    d.has = false; d.leaving = true; d.t = 0;
    b.stolen = false; b.age = 0; b.idle = 0; b.pos.y = 0.6;
    b.vel.x = rand(-2, 2); b.vel.y = 2; b.vel.z = rand(-2, 2);
    this.world.audio.play('bark');
  }

  updateDog(dt) {
    const d = this.dog, m = this.match, b = m.ball;
    d.t += dt;
    let tx, tz, speed = 5;
    if (d.leaving) {
      tx = Math.sign(d.x || 1) * (FIELD.halfW + 2); tz = d.z; speed = 6;
      if (Math.abs(d.x) > FIELD.halfW + 1.6) return this.remove('dog');
    } else if (d.has) {
      if (!d.goal || Math.hypot(d.goal.x - d.x, d.goal.z - d.z) < 0.8) d.goal = { x: rand(-7, 7), z: rand(-9, 6) };
      tx = d.goal.x; tz = d.goal.z; speed = 3.6;
      if (b.holder) { d.has = false; d.leaving = true; b.stolen = false; }
      else {
        b.pos.set(d.x + Math.sin(d.yaw) * 0.6, 0.55, d.z + Math.cos(d.yaw) * 0.6);
        b.vel.x = b.vel.y = b.vel.z = 0; b.age = 0; b.idle = 0; b.live = false; b.kind = 'loose'; b.passTo = null;
        const chaser = m.players.find(p => p.ai && !p.out && !p.busy && m.isDefender(p) && dist2D(p, d) < 0.95);
        if (chaser || d.t > 7) this.shoo();
      }
    } else {
      if (b.holder || m.phase !== 'rebuild' || d.t > 8) { d.leaving = true; return; }
      tx = b.pos.x; tz = b.pos.z;
      if (Math.hypot(tx - d.x, tz - d.z) < 0.6 && b.pos.y < 0.8 && !b.live) { d.has = true; b.stolen = true; d.t = 0; this.say('dog', true); this.world.audio.play('bark'); }
    }
    d.yaw += clamp(angleDiff(d.yaw, faceTo(d, tx, tz)), -9 * dt, 9 * dt);
    d.x += Math.sin(d.yaw) * speed * dt; d.z += Math.cos(d.yaw) * speed * dt;
    d.mesh.position.set(d.x, Math.abs(Math.sin(d.t * 11)) * 0.06, d.z); d.mesh.rotation.y = d.yaw;
    d.body.walk(dt, speed / 2);
  }

  spawnMonkey() {
    const body = quadruped({ body: 0x8d7360, patch: 0xc9a98d, belly: 0xd9bfa4, len: 0.55, high: 0.45, girth: 0.17, head: 0.16, horns: false, ears: 1, tail: 'curl' });
    const side = Math.random() < 0.5 ? -1 : 1;
    this.group.add(body.root);
    this.monkey = { body, mesh: body.root, x: side * (FIELD.halfW + 1.2), z: rand(-8, 3), yaw: 0, stone: null, t: 0, leaving: false };
    this.world.audio.play('monkey');
  }

  dropMonkeyStone() {
    const k = this.monkey;
    if (!k?.stone) return;
    const s = k.stone;
    k.stone = null;
    if (s.state === 'monkey') this.world.stones.drop(s, clamp(k.x, -FIELD.halfW + 1, FIELD.halfW - 1), clamp(k.z, FIELD.minZ + 1, FIELD.maxZ - 1));
  }

  updateMonkey(dt) {
    const k = this.monkey, m = this.match, stones = this.world.stones;
    k.t += dt;
    let tx = k.x, tz = k.z, speed = 0;
    const chaser = m.players.find(p => !p.out && m.isAttacker(p) && dist2D(p, k) < 1.1);
    if (k.leaving) {
      tx = Math.sign(k.x || 1) * (FIELD.halfW + 2); speed = 6;
      if (Math.abs(k.x) > FIELD.halfW + 1.5) return this.remove('monkey');
    } else if (k.stone) {
      tx = k.cornerX; tz = k.cornerZ;
      speed = Math.hypot(tx - k.x, tz - k.z) > 0.4 ? 3.4 : 0;
      if (chaser || k.t > 7 || m.phase !== 'rebuild') { this.dropMonkeyStone(); k.leaving = true; this.world.audio.play('monkey'); }
    } else {
      const s = stones.next && stones.next.state === 'loose' ? stones.next : stones.list.find(q => q.state === 'loose');
      if (!s || m.phase !== 'rebuild' || chaser || k.t > 8) { k.leaving = true; return; }
      tx = s.mesh.position.x; tz = s.mesh.position.z; speed = 4.6;
      if (Math.hypot(tx - k.x, tz - k.z) < 0.5) {
        s.state = 'monkey'; k.stone = s; k.t = 0;
        k.cornerX = (Math.random() < 0.5 ? -1 : 1) * (FIELD.halfW - 1.3); k.cornerZ = rand(-9, 4);
        k.mesh.add(s.mesh); s.mesh.position.set(0, 0.55, 0.45); s.mesh.rotation.set(0.5, 0, 0);
        this.say('monkey', true); this.world.audio.play('monkey');
      }
    }
    if (speed) {
      k.yaw += clamp(angleDiff(k.yaw, faceTo(k, tx, tz)), -10 * dt, 10 * dt);
      k.x += Math.sin(k.yaw) * speed * dt; k.z += Math.cos(k.yaw) * speed * dt;
    } else k.yaw += dt * 3;
    k.mesh.position.set(k.x, Math.abs(Math.sin(k.t * 9)) * (speed ? 0.18 : 0.28), k.z); k.mesh.rotation.y = k.yaw;
    k.body.walk(dt, speed / 2);
  }

  spawnAuto() {
    const dir = Math.random() < 0.5 ? 1 : -1, z = (Math.random() < 0.5 ? -1 : 1) * rand(3.2, 6);
    const stripe = new Builder().box(0, 0.02, 0, (FIELD.halfW + 2) * 2, 0.005, 1.7, 0xff3b30).mesh(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false }), false);
    stripe.position.z = z;
    const mesh = rickshaw();
    mesh.visible = false; mesh.rotation.y = dir * Math.PI / 2;
    this.group.add(stripe, mesh);
    this.auto = { mesh, stripe, x: -dir * (FIELD.halfW + 2.2), z, dir, warn: 2, hit: new Set() };
    this.say('auto', true);
    this.world.audio.play('honk');
  }

  updateAuto(dt) {
    const a = this.auto, m = this.match;
    if (a.warn > 0) {
      a.warn -= dt;
      a.stripe.visible = Math.sin(a.warn * 16) > -0.3;
      if (a.warn <= 0) { a.stripe.visible = false; a.mesh.visible = true; this.world.audio.play('honk'); this.world.effects.puff(a.x, 0.2, a.z, 14, 2, 0.3); }
      return;
    }
    a.x += a.dir * 9 * dt;
    a.mesh.position.set(a.x, Math.abs(Math.sin(a.x * 3)) * 0.04, a.z);
    if (Math.random() < dt * 22) this.world.effects.puff(a.x - a.dir * 1.2, 0, a.z, 3, 0.6, 0.2);
    const inside = (x, z, pad) => Math.abs(x - a.x) < 1.15 + pad && Math.abs(z - a.z) < 0.7 + pad;
    for (const p of m.players) {
      if (a.hit.has(p) || !inside(p.x, p.z, 0.3)) continue;
      a.hit.add(p);
      p.vz = (p.z >= a.z ? 1 : -1) * 5;
      this.knockOver(p, 1.5);
    }
    const b = m.ball;
    if (!b.holder && !b.stolen && b.pos.y < 1.9 && inside(b.pos.x, b.pos.z, 0.15)) {
      b.vel.x = a.dir * 6; b.vel.z = (b.pos.z >= a.z ? 1 : -1) * 4; b.vel.y = 4; b.live = false; b.pos.z = a.z + Math.sign(b.vel.z) * 0.9;
    }
    for (const s of this.world.stones.list) {
      const sp = s.mesh.position;
      if (s.state === 'loose' && inside(sp.x, sp.z, 0.2)) { s.vx = a.dir * 2; s.vz = (sp.z >= a.z ? 1 : -1) * 3; s.vy = 2.5; }
    }
    if (a.x * a.dir > FIELD.halfW + 2.2) { this.world.effects.puff(a.x, 0.2, a.z, 14, 2, 0.3); this.remove('auto'); }
  }

  knockOver(p, seconds) {
    if (p.out || p.action === 'fall') return;
    const m = this.match;
    p.charging = false;
    p.play('fall', seconds);
    if (p.stone) { this.world.stones.drop(p.stone, p.x, p.z, 1.5); p.stone = null; }
    if (p.hasBall && m.phase === 'rebuild') {
      p.hasBall = false;
      m.ball.release(p.x, 1, p.z, { x: rand(-2, 2), y: 2.5, z: rand(-2, 2) });
    }
    this.world.effects.burst(p.x, 1.2, p.z, 0xffd32a, 10);
    this.world.audio.play('boing');
    if (p.human >= 0) this.world.rig.shake(0.14);
  }

  angerAunty(target) {
    if (!this.active || !target || target.out || this.chappal) return;
    if (!this.aunty) {
      const side = target.x >= 0 ? 1 : -1;
      const char = createCharacter({ skin: 0xc68a62, hair: 'braid', hairColor: 0x2a1a14, legs: 0x6a1b4d, shoe: 0x8a5a2b, height: 1.08 }, 'kurta', 0xc2185b);
      char.setLabel('Sharma Aunty', '', 0xc2185b);
      this.group.add(char.root);
      this.aunty = { char, x: side * (FIELD.halfW + 2.1), z: clamp(target.z, -9, 9), t: 0, throwT: 0 };
    }
    const a = this.aunty;
    a.t = 4.5; a.throwT = 0; a.target = target; a.thrown = false;
    this.say('aunty', true);
    this.world.audio.play('aunty');
  }

  updateAunty(dt) {
    const a = this.aunty;
    a.t -= dt; a.throwT += dt;
    const yaw = a.target ? faceTo(a, a.target.x, a.target.z) : 0;
    a.char.root.position.set(a.x, 0, a.z); a.char.root.rotation.y = yaw;
    a.char.animate(dt, { speed: 0, moved: 0, action: a.thrown && a.throwT < 1.7 ? 'throw' : null, actionT: a.throwT - 1.2, aiming: !a.thrown, power: 0.8, yaw });
    if (!a.thrown && a.throwT > 1.2) {
      a.thrown = true;
      const b = new Builder();
      b.ball(0, 0, 0, 0.14, 0.05, 0.28, 0x1565c0, 10).box(0.05, 0.06, 0.06, 0.03, 0.03, 0.2, 0xffffff, 0.5).box(-0.05, 0.06, 0.06, 0.03, 0.03, 0.2, 0xffffff, -0.5);
      const mesh = b.mesh();
      this.group.add(mesh);
      this.chappal = { mesh, x: a.x, y: 1.9, z: a.z, yaw, t: 0, target: a.target, dodged: false, hit: false };
      this.world.audio.play('throw');
    }
    if (a.t <= 0) { this.group.remove(a.char.root); a.char.dispose(); this.aunty = null; }
  }

  updateChappal(dt) {
    const c = this.chappal, p = c.target;
    c.t += dt;
    const d = Math.hypot(p.x - c.x, p.z - c.z);
    // homes in until it is close, so a late dodge beats it
    if (d > 2.2 && !c.hit) c.yaw += clamp(angleDiff(c.yaw, faceTo(c, p.x, p.z)), -3 * dt, 3 * dt);
    if (p.ai && !c.dodged && d < 2.4) {
      c.dodged = true;
      if (Math.random() < 0.55) { p.intent.mx = Math.cos(c.yaw); p.intent.mz = -Math.sin(c.yaw); p.startDodge(this.world); }
    }
    c.x += Math.sin(c.yaw) * 10 * dt; c.z += Math.cos(c.yaw) * 10 * dt;
    c.y += ((c.hit ? 0 : 1.25) - c.y) * Math.min(1, dt * 3);
    c.mesh.position.set(c.x, c.y, c.z); c.mesh.rotation.set(c.t * 13, c.yaw, 0);
    if (!c.hit && d < 0.5 && c.y < p.height + 0.1 && !p.out) {
      c.hit = true; c.t = Math.max(c.t, 1.9);
      this.knockOver(p, 1.8);
      this.say('chappal', true);
      this.world.audio.play('slap');
    }
    if (c.t > 2.4) this.remove('chappal');
  }

  setDark(on) {
    const g = this.world, sky = g.env.sky;
    if (on === this.dark > 0 && !on) return;
    g.sun.intensity = sky.sunI * (on ? 0.12 : 1);
    g.hemi.intensity = sky.hemiI * (on ? 0.22 : 1);
    this.dark = on ? 7 : 0;
    g.ui.powerCut(on);
  }

  // ---------- hooks used by the match ----------
  ballCheck() {
    const b = this.match.ball;
    if (b.holder || b.stolen) return;
    for (let i = this.props.length - 1; i >= 0; i--) {
      const q = this.props[i];
      if (q.type !== 'matka') continue;
      const o = q.obstacle;
      if (b.pos.y > o.h + 0.1 || Math.hypot(b.pos.x - o.x, b.pos.z - o.z) > o.r + PHYS.ballRadius + 0.03 || b.speed() < 4) continue;
      this.group.remove(q.mesh);
      this.props.splice(i, 1);
      this.own.splice(this.own.indexOf(o), 1); this.list = null;
      this.world.effects.burst(o.x, 0.5, o.z, 0xb5562f, 30);
      this.world.effects.puff(o.x, 0.1, o.z, 10, 1.4, 0.18);
      this.world.audio.play('smash');
      this.say('matka', true);
      this.angerAunty(b.thrower);
    }
  }

  onBallOut() { if (this.active && Math.random() < 0.75) this.angerAunty(this.match.ball.thrower); }

  getAction(p) {
    const d = this.dog;
    return d?.has && this.match.isDefender(p) && dist2D(p, d) < 1.5 ? { type: 'shoo', label: 'SHOO!', hint: 'Scare the dog off the ball' } : null;
  }

  update(dt) {
    this.t += dt;
    this.quipT -= dt;
    for (const k of this.kiteList) {
      k.m.position.set(k.x + Math.sin(this.t * 0.4 + k.p) * 2.5, k.y + Math.sin(this.t * 0.9 + k.p * 2), k.z);
      k.m.rotation.z = Math.sin(this.t * 1.7 + k.p) * 0.35;
    }
    if (!this.active) return;
    const m = this.match, T = this.timers, phase = m.phase;
    const playing = phase === 'throw' || phase === 'rebuild';
    this.moveCows(dt);
    if (this.cows.some(c => c.parts.some(o => m.players.some(p => !p.out && Math.hypot(p.x - o.x, p.z - o.z) < o.r + 0.5)))) this.say('cow');

    // slips and chai
    for (const p of m.players) {
      p.slipCd = Math.max(0, (p.slipCd || 0) - dt);
      if (p.out) continue;
      for (let i = this.traps.length - 1; i >= 0; i--) {
        const q = this.traps[i];
        if (p.slipCd > 0 || p.speed < 3 || p.dodging || Math.hypot(p.x - q.x, p.z - q.z) > q.r) continue;
        p.slipCd = 3.5;
        this.knockOver(p, 1.25);
        this.say('slip', p.human >= 0);
        if (q.type === 'peel') { this.group.remove(q.mesh); this.traps.splice(i, 1); }
      }
      if (this.chai && Math.hypot(p.x - this.chai.x, p.z - this.chai.z) < 0.75) {
        p.boost = 7;
        this.remove('chai');
        this.world.audio.play('success');
        this.say('chai', true);
      }
    }
    if (this.chai) this.chai.mesh.position.y = 0.18 + Math.sin(this.t * 4) * 0.1;
    if (this.chai) this.chai.mesh.rotation.y += dt * 2;

    if (this.dark > 0) {
      this.dark -= dt;
      if (this.dark <= 0) { this.dark = 0.001; this.setDark(false); this.say('powerBack', true); }
    }

    if (playing) {
      const busy = !!(this.auto || this.monkey);
      if ((T.chai -= dt) <= 0 && !this.chai) {
        const s = this.freeSpot(2.8), b = new Builder();
        b.cyl(0, 0.17, 0, 0.14, 0.11, 0.3, 0xc68642, 10).cyl(0, 0.34, 0, 0.15, 0.15, 0.04, 0xf5e6c8, 10).ball(0.02, 0.52, 0, 0.05, 0.08, 0.05, 0xffffff, 6).ring(0, 0.0, 0, 0.3, 0.38, 0xffd32a, 20);
        const mesh = b.mesh(undefined, false);
        mesh.position.set(s.x, 0.2, s.z);
        this.group.add(mesh);
        this.chai = { mesh, x: s.x, z: s.z };
        T.chai = rand(18, 28);
      }
      if ((T.auto -= dt) <= 0 && !this.auto && phase === 'rebuild') { this.spawnAuto(); T.auto = rand(18, 30) * (this.level === 'tadka' ? 0.6 : 1); }
      if (phase === 'rebuild') {
        if ((T.dog -= dt) <= 0 && !this.dog && !m.ball.holder) { this.spawnDog(); T.dog = rand(15, 25); }
        if ((T.monkey -= dt) <= 0 && !this.monkey && !busy) { this.spawnMonkey(); T.monkey = rand(14, 24) * (this.level === 'tadka' ? 0.65 : 1); }
      }
      if ((T.power -= dt) <= 0 && !this.dark) { this.setDark(true); this.say('power', true); this.world.audio.play('powercut'); T.power = rand(45, 70); }
      if ((T.mummy -= dt) <= 0) {
        const c = m.players.filter(p => p.ai && !p.out && !p.hasBall && !p.busy && p !== m.thrower);
        if (c.length) { const p = pick(c); p.play('mummy', 3.5); this.say('mummy', true); this.world.audio.play('aunty'); }
        T.mummy = rand(25, 40);
      }
      if (phase === 'rebuild' && (T.aunty -= dt) <= 0 && !this.chappal) {
        const you = m.humans[0], c = m.players.filter(p => !p.out && m.isAttacker(p));
        if (c.length) this.angerAunty(m.isAttacker(you) && !you.out && Math.random() < 0.5 ? you : pick(c));
        T.aunty = rand(16, 28) * (this.level === 'tadka' ? 0.6 : 1);
      }
      // standing around annoys the aunty
      const you = m.humans[0];
      T.idle = phase === 'rebuild' && !you.out && you.speed < 0.4 ? T.idle + dt : 0;
      if (T.idle > 6) { T.idle = 0; this.angerAunty(you); }
    }

    if (this.dog) this.updateDog(dt);
    if (this.monkey) this.updateMonkey(dt);
    if (this.auto) this.updateAuto(dt);
    if (this.aunty) this.updateAunty(dt);
    if (this.chappal) this.updateChappal(dt);
  }

  dispose() {
    this.clearRound();
    this.world.scene.remove(this.group);
  }
}
