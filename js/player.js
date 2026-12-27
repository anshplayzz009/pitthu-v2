// A player on the field. Humans and AI both drive it through `intent`,
// so they share the same speeds, cooldowns and collision rules.
import { createCharacter } from './characters.js';
import { PHYS, FIELD } from './config.js';
import { clamp, damp, angleDiff, clampToField, resolveObstacles, pushOutOfCircle } from './physics.js';

export const blankIntent = () => ({ mx: 0, mz: 0, sprint: false, faceYaw: null, aim: false, throwHeld: false, interact: false, dodge: false, pass: false });

export class Player {
  constructor(scene, { def, outfit, color, name, team, human = -1, index = 0 }) {
    this.char = createCharacter(def, outfit, color);
    scene.add(this.char.root);
    this.scene = scene;
    this.name = name; this.team = team; this.color = color; this.human = human; this.index = index;
    this.intent = blankIntent();
    this.ai = null;
    this.reset(0, 0, 0);
  }

  reset(x, z, yaw) {
    this.x = x; this.z = z; this.yaw = yaw; this.vx = 0; this.vz = 0; this.speed = 0;
    this.out = false; this.stone = null; this.hasBall = false;
    this.action = null; this.actionT = 0; this.actionDur = 0;
    this.dodgeT = 0; this.dodgeCd = 0; this.dodgeSide = 1; this.stamina = 1; this.boost = 0; this.slipCd = 0;
    this.aiming = false; this.charging = false; this.power = 0; this.powerDir = 1;
    this.aimYaw = yaw; this.aimPitch = 0.02; this.sprinting = false; this.wasThrowHeld = false;
    Object.assign(this.intent, blankIntent());
    this.char.root.position.set(x, 0, z); this.char.root.rotation.y = yaw;
  }

  get dodging() { return this.dodgeT > 0; }
  get height() { return (this.dodging ? 0.95 : 1.68) * this.char.root.children[0].scale.y; }
  get busy() { return !!this.action && this.action !== 'celebrate' && this.action !== 'sad' && this.action !== 'throw'; }
  forward(d = 1) { return { x: this.x + Math.sin(this.yaw) * d, z: this.z + Math.cos(this.yaw) * d }; }

  handPosition() {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return { x: this.x + s * 0.4 - c * 0.28, y: 1.42 * this.char.root.children[0].scale.y, z: this.z + c * 0.4 + s * 0.28 };
  }

  play(action, duration) { this.action = action; this.actionT = 0; this.actionDur = duration; }

  startDodge(world) {
    if (this.dodgeCd > 0 || this.out || this.busy) return false;
    const { intent } = this;
    let dx = intent.mx, dz = intent.mz;
    if (Math.hypot(dx, dz) < 0.2) { // sidestep when standing still
      const side = Math.random() < 0.5 ? 1 : -1;
      dx = Math.cos(this.yaw) * side; dz = -Math.sin(this.yaw) * side;
    }
    const l = Math.hypot(dx, dz);
    this.dodgeX = dx / l; this.dodgeZ = dz / l;
    this.dodgeSide = Math.sin(angleDiff(this.yaw, Math.atan2(dx, dz))) >= 0 ? -1 : 1;
    this.dodgeT = PHYS.dodgeTime; this.dodgeCd = PHYS.dodgeCooldown;
    this.play('dodge', PHYS.dodgeTime);
    world.effects.puff(this.x, 0, this.z, 8, 1.6, 0.14);
    if (this.human >= 0) world.audio.play('dodge');
    return true;
  }

  update(dt, world) {
    const it = this.intent, match = world.match;
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    if (this.action) {
      this.actionT += dt;
      if (this.actionT >= this.actionDur) this.action = null;
    }

    // throwing: hold to charge, release to throw
    const canThrow = this.hasBall && !this.out && !this.busy && match?.canThrow(this);
    if (canThrow && it.throwHeld) {
      if (!this.charging && !this.wasThrowHeld) { this.charging = true; this.power = 0; this.powerDir = 1; }
      if (this.charging) {
        this.power += this.powerDir * dt / 1.15;
        if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
        if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
        if (match.lockedPower != null && this.human >= 0) this.power = match.lockedPower;
      }
    } else if (this.charging) {
      this.charging = false;
      if (canThrow) match.performThrow(this);
    }
    this.wasThrowHeld = it.throwHeld;
    this.aiming = !!canThrow && (it.aim || this.charging);

    if (it.dodge) this.startDodge(world);
    if (it.interact) match?.interact(this);
    if (it.pass) match?.pass(this);
    it.dodge = it.interact = it.pass = false;

    // movement
    let mx = it.mx, mz = it.mz;
    const mag = Math.min(1, Math.hypot(mx, mz));
    if (mag > 1e-3) { const l = Math.hypot(mx, mz); mx /= l; mz /= l; }
    this.sprinting = false;
    let top = mag < 0.55 ? PHYS.walk : PHYS.run;
    if (it.sprint && mag > 0.5 && this.stamina > 0.04 && !this.aiming && !this.stone) { top = PHYS.sprint; this.sprinting = true; }
    if (this.hasBall && match?.isDefender(this)) { top = Math.min(top, PHYS.carryBallSpeed); this.sprinting = false; }
    if (this.stone) top *= PHYS.carryStoneFactor;
    if (this.boost > 0) { this.boost -= dt; top *= 1.35; this.stamina = 1; if (Math.random() < dt * 9) world.effects.puff(this.x, 0, this.z, 2, 0.4, 0.14); }
    if (this.aiming) top = Math.min(top, 1.6);
    if (this.busy && this.action !== 'dodge') top = 0;
    this.stamina = clamp(this.stamina + (this.sprinting ? -PHYS.staminaDrain : PHYS.staminaRegen) * dt, 0, 1);

    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      this.vx = this.dodgeX * PHYS.dodgeSpeed; this.vz = this.dodgeZ * PHYS.dodgeSpeed;
    } else {
      const tx = mx * top * (mag > 0.05 ? 1 : 0), tz = mz * top * (mag > 0.05 ? 1 : 0);
      const dvx = tx - this.vx, dvz = tz - this.vz, d = Math.hypot(dvx, dvz);
      const rate = (Math.hypot(tx, tz) > Math.hypot(this.vx, this.vz) ? PHYS.accel : PHYS.decel) * dt;
      const k = d > rate ? rate / d : 1;
      this.vx += dvx * k; this.vz += dvz * k;
    }

    const ox = this.x, oz = this.z;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.collide(world);
    const moved = Math.hypot(this.x - ox, this.z - oz);
    this.speed += (moved / Math.max(dt, 1e-4) - this.speed) * damp(20, dt);

    // facing
    let want = null;
    if (this.aiming) want = this.aimYaw;
    else if (it.faceYaw != null && this.speed < 0.6) want = it.faceYaw;
    else if (Math.hypot(this.vx, this.vz) > 0.3 && !this.dodging) want = Math.atan2(this.vx, this.vz);
    if (want != null) {
      const d = angleDiff(this.yaw, want);
      this.yaw += clamp(d * damp(16, dt), -13 * dt, 13 * dt);
    }

    const root = this.char.root;
    root.position.set(this.x, 0, this.z);
    root.rotation.y = this.yaw;
    this.char.animate(dt, {
      speed: this.speed, moved, action: this.action, actionT: this.actionT, duration: this.actionDur, aiming: this.aiming, power: this.charging ? this.power : 0.4,
      carrying: this.stone ? 'stone' : this.hasBall ? 'ball' : null, out: this.out, yaw: this.yaw, dodgeSide: this.dodgeSide,
      onStep: run => {
        if (run > 0.3) world.effects.puff(this.x, 0, this.z, this.sprinting ? 4 : 2, 0.5, 0.11);
        if (this.human >= 0) world.audio.play('step');
      }
    });
  }

  collide(world) {
    const R = PHYS.playerRadius, match = world.match;
    resolveObstacles(this, R, world.obstacles);
    if (world.stones.placed > 0) pushOutOfCircle(this, 0, 0, 0.5 + R);
    if (match?.phase === 'rebuild' && match.isDefender(this) && !this.out) pushOutOfCircle(this, 0, 0, FIELD.noGuard + 0.1);
    clampToField(this, R, this.out || match?.phase === 'intro' ? 2.2 : 0);
    match?.constrain(this);
  }

  updateMarkers(ball, eye) {
    // keep name tags a steady size instead of filling the screen up close
    const k = clamp(Math.hypot(eye.x - this.x, eye.z - this.z) / 11, 0.42, 1.1);
    this.char.label.scale.set(1.2 * k, 0.3 * k, 1);
    const you = this.human >= 0;
    const { ring, ringMat, arrow, setLabel } = this.char;
    ring.visible = you || this.hasBall || this.out;
    ringMat.color.setHex(this.out ? 0x777c88 : this.hasBall ? 0xff7a1a : this.human === 1 ? 0x4ad6ff : 0xffe14a);
    ring.scale.setScalar(this.hasBall ? 1.12 : 1);
    arrow.visible = you && !this.out;
    const status = this.out ? 'OUT' : this.action === 'fall' ? 'DHADAAM!' : this.action === 'mummy' ? 'MUMMY!' : this.boost > 0 ? 'CHAI POWER' : this.hasBall ? 'BALL' : this.stone ? `#${this.stone.i + 1}` : '';
    setLabel(this.human === 0 ? `${this.name} (you)` : this.human === 1 ? `${this.name} (P2)` : this.name, status, this.color);
  }

  separate(other) {
    const R = PHYS.playerRadius * 2;
    const dx = other.x - this.x, dz = other.z - this.z, d = Math.hypot(dx, dz);
    if (d >= R || d < 1e-4) return;
    const push = (R - d) / 2;
    this.x -= dx / d * push; this.z -= dz / d * push;
    other.x += dx / d * push; other.z += dz / d * push;
  }

  dispose() {
    this.scene.remove(this.char.root);
    this.char.dispose();
  }
}
