// Third-person follow camera, aiming view, cinematic shots and the two-player overview.
import { THREE } from './lib.js';
import { clamp, damp, angleDiff, lerp } from './physics.js';
import { CAMERA_LIMIT } from './environments.js';

export class CameraRig {
  constructor(aspect) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 220);
    this.yaw = Math.PI; this.pitch = 0.36; this.dist = 5.6;
    this.look = new THREE.Vector3(0, 1, 0);
    this.pos = new THREE.Vector3(0, 6, 12);
    this.shakeAmp = 0; this.cine = null; this.mode = 'menu'; this.fov = 60; this.time = 0;
  }

  get portrait() { return this.camera.aspect < 1; }

  rotate(dx, dy, sens) {
    this.yaw -= dx * 0.0046 * sens;
    this.pitch = clamp(this.pitch + dy * 0.0032 * sens, 0.08, 1.05);
  }

  snapBehind(player) {
    this.yaw = player.yaw; this.pitch = 0.36;
    this._follow(player, {}, this.pos, this.look);
  }

  shake(a) { this.shakeAmp = Math.max(this.shakeAmp, a); }

  // shots: [{ from:[x,y,z], to:[x,y,z], look:[x,y,z], lookTo?, dur, fov? }]
  // consume: a tap that skips this shot should not also act in the game
  play(shots, onDone, consume = true) {
    this.cine = { shots, i: 0, t: 0, onDone, consume };
  }

  skip() {
    if (!this.cine) return;
    const done = this.cine.onDone;
    this.cine = null;
    done?.();
  }

  stopCine() { this.cine = null; }

  _follow(player, obstacles, outPos, outLook) {
    const aiming = player.aiming;
    const yaw = this.yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx;
    let dist = this.dist, pitch = this.pitch, shoulder = 0, ly = 1.25, ahead = 0.6;
    if (aiming) {
      dist = 3.3; shoulder = 0.85; ly = 1.55; ahead = 4;
      pitch = clamp(0.24 - player.aimPitch * 0.55, 0.06, 0.6);
    } else if (player.sprinting) dist += 0.7;
    const tx = player.x + rx * shoulder, tz = player.z + rz * shoulder, ty = 1.35;
    let cx = tx - fx * Math.cos(pitch) * dist, cz = tz - fz * Math.cos(pitch) * dist, cy = ty + Math.sin(pitch) * dist;
    // pull in if a wall or prop is between the player and the camera
    let k = 1;
    for (let i = 1; i <= 16; i++) {
      const t = i / 16, px = tx + (cx - tx) * t, pz = tz + (cz - tz) * t, py = ty + (cy - ty) * t;
      const hitWall = Math.abs(px) > CAMERA_LIMIT.x || pz < CAMERA_LIMIT.z0 || pz > CAMERA_LIMIT.z1;
      const hitProp = Array.isArray(obstacles) && obstacles.some(o => py < o.h + 0.2 && Math.hypot(px - o.x, pz - o.z) < o.r + 0.25);
      if (hitWall || hitProp) { k = Math.max(0.12, (i - 1) / 16); break; }
    }
    cx = tx + (cx - tx) * k; cz = tz + (cz - tz) * k; cy = ty + (cy - ty) * k + (1 - k) * 1.1;
    outPos.set(cx, cy, cz);
    outLook.set(tx + fx * ahead, ly + (aiming ? player.aimPitch * 2 : 0), tz + fz * ahead);
  }

  update(dt, { player, obstacles, ball, mode }) {
    this.time += dt;
    const cam = this.camera;
    const want = this._want || (this._want = new THREE.Vector3());
    const wantLook = this._wantLook || (this._wantLook = new THREE.Vector3());
    let fov = 60, instant = false;

    if (this.cine) {
      const c = this.cine, s = c.shots[c.i];
      c.t += dt;
      const raw = Math.min(1, c.t / s.dur), e = raw * raw * (3 - 2 * raw);
      const to = s.to || s.from, lt = s.lookTo || s.look;
      this.pos.set(lerp(s.from[0], to[0], e), lerp(s.from[1], to[1], e), lerp(s.from[2], to[2], e));
      this.look.set(lerp(s.look[0], lt[0], e), lerp(s.look[1], lt[1], e), lerp(s.look[2], lt[2], e));
      fov = s.fov || 55; instant = true;
      if (raw >= 1) { c.i++; c.t = 0; if (c.i >= c.shots.length) this.skip(); }
    } else if (mode === 'menu') {
      const a = Math.sin(this.time * 0.13) * 0.35;
      this.pos.set(Math.sin(a) * 3.5 - 0.9, 1.5 + Math.sin(this.time * 0.2) * 0.12, Math.cos(a) * 3.5);
      this.look.set(-1.05, 0.75, -0.6);
      fov = 52; instant = true;
    } else if (mode === 'preview') {
      this.pos.set(0, 1.35, this.portrait ? 6.8 : 5.5); this.look.set(0, 0.95, 2.6);
      fov = 48; instant = true;
    } else if (mode === 'overview') {
      const bx = ball ? clamp(ball.x, -5, 5) : 0, bz = ball ? clamp(ball.z, -6, 6) : 0;
      want.set(bx * 0.3, 15.5, 16 + bz * 0.35);
      wantLook.set(bx * 0.35, 0, bz * 0.45);
      this.pos.lerp(want, damp(3, dt)); this.look.lerp(wantLook, damp(4, dt));
      fov = 55;
    } else if (mode !== 'result' && player) {
      // gently swing behind a moving player when the camera is not being steered
      if (this.autoTurn && !player.aiming && player.speed > 1) this.yaw += angleDiff(this.yaw, player.yaw) * damp(0.5, dt) * (Math.cos(angleDiff(this.yaw, player.yaw)) > -0.5 ? 1 : 0);
      this._follow(player, obstacles, want, wantLook);
      this.pos.lerp(want, damp(player.aiming ? 14 : 10, dt));
      this.look.lerp(wantLook, damp(14, dt));
      fov = player.aiming ? 54 : player.sprinting ? 67 : 60;
    }
    if (this.portrait) fov += 14;
    this.fov += (fov - this.fov) * (instant ? 1 : damp(7, dt));
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    cam.position.copy(this.pos);
    if (this.shakeAmp > 0.001) {
      cam.position.x += (Math.random() - 0.5) * this.shakeAmp;
      cam.position.y += (Math.random() - 0.5) * this.shakeAmp;
      this.shakeAmp *= Math.pow(0.004, dt);
    }
    cam.lookAt(this.look);
  }
}
