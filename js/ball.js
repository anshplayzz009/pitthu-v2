// The single match ball.
import { THREE } from './lib.js';
import { Builder } from './build.js';
import { stepBall, isOut } from './physics.js';
import { PHYS, BALLS } from './config.js';

export class Ball {
  constructor(scene, skinId) {
    this.scene = scene;
    const skin = BALLS.find(b => b.id === skinId) || BALLS[0];
    const R = PHYS.ballRadius;
    const b = new Builder();
    b.ball(0, 0, 0, R, R, R, skin.hex, 14);
    b.cyl(0, 0, 0, R * 1.015, R * 1.015, R * 0.22, skin.stripe, 14);
    this.mesh = b.mesh();
    scene.add(this.mesh);
    this.pos = this.mesh.position;
    this.vel = { x: 0, y: 0, z: 0 };
    this.holder = null; this.thrower = null; this.passTo = null;
    this.live = false;       // can tag an attacker
    this.kind = 'loose';     // loose | held | shot | pass
    this.bounces = 0; this.age = 0; this.idle = 0; this.stolen = false;
    // motion trail
    const tm = new THREE.MeshBasicMaterial({ color: skin.hex, transparent: true, opacity: 0.28, depthWrite: false });
    this.trailGeo = new Builder().ball(0, 0, 0, R, R, R, 0xffffff, 6).geometry();
    this.trail = [];
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(this.trailGeo, tm);
      m.visible = false; scene.add(m); this.trail.push(m);
    }
    this.history = [];
  }

  speed() { return Math.hypot(this.vel.x, this.vel.y, this.vel.z); }

  attach(player) {
    this.holder = player; this.stolen = false; this.kind = 'held'; this.live = false; this.passTo = null;
    this.vel.x = this.vel.y = this.vel.z = 0;
    player.char.hand.add(this.mesh);
    this.pos.set(0, 0, 0);
    this.history.length = 0;
  }

  release(x, y, z, vel, kind = 'loose') {
    const from = this.holder;
    this.holder = null;
    this.scene.add(this.mesh);
    this.pos.set(x, y, z);
    this.vel.x = vel.x; this.vel.y = vel.y; this.vel.z = vel.z;
    this.thrower = from; this.kind = kind; this.bounces = 0; this.age = 0; this.idle = 0;
    this.live = false;
  }

  // returns list of events: {type:'bounce', speed} or {type:'out'}
  update(dt, obstacles, onSubStep) {
    const events = [];
    if (!this.holder && !this.stolen) {
      this.age += dt;
      const steps = 4;
      for (let i = 0; i < steps; i++) {
        const impact = stepBall(this.pos, this.vel, dt / steps, obstacles);
        if (impact) {
          this.bounces++;
          events.push({ type: 'bounce', speed: impact });
          if (this.bounces >= 2) this.live = false;
        }
        onSubStep?.();
        if (this.holder) break;
      }
      if (!this.holder) {
        this.mesh.rotation.x += this.vel.z * dt / PHYS.ballRadius;
        this.mesh.rotation.z -= this.vel.x * dt / PHYS.ballRadius;
        const s = this.speed();
        if (s < 4) this.live = false;
        this.idle = s < 0.3 ? this.idle + dt : 0;
        if (isOut(this.pos) || !Number.isFinite(this.pos.x + this.pos.y + this.pos.z) || this.pos.y < -1) events.push({ type: 'out' });
      }
    }
    const fast = !this.holder && this.speed() > 9;
    if (fast) this.history.unshift({ x: this.pos.x, y: this.pos.y, z: this.pos.z });
    else this.history.pop();
    if (this.history.length > 18) this.history.length = 18;
    for (let i = 0; i < this.trail.length; i++) {
      const h = this.history[i * 2 + 1], m = this.trail[i];
      m.visible = !!h;
      if (h) { m.position.set(h.x, h.y, h.z); m.scale.setScalar(0.85 - i * 0.075); }
    }
    return events;
  }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    for (const m of this.trail) this.scene.remove(m);
    this.mesh.geometry.dispose(); this.trailGeo.dispose();
  }
}
