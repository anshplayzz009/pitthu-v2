// Small custom physics: circles for bodies and props, ballistic ball.
import { FIELD, PHYS } from './config.js';

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const rand = (a, b) => a + Math.random() * (b - a);
export const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function clampToField(p, r = 0.3, extra = 0) {
  p.x = clamp(p.x, -FIELD.halfW - extra + r, FIELD.halfW + extra - r);
  p.z = clamp(p.z, FIELD.minZ + r, FIELD.maxZ - r);
}

export function pushOutOfCircle(p, cx, cz, minDist) {
  const dx = p.x - cx, dz = p.z - cz;
  const d = Math.hypot(dx, dz);
  if (d >= minDist) return false;
  if (d < 0.0001) { p.x = cx + minDist; return true; }
  p.x = cx + dx / d * minDist;
  p.z = cz + dz / d * minDist;
  return true;
}

export function resolveObstacles(p, r, obstacles) {
  for (const o of obstacles) pushOutOfCircle(p, o.x, o.z, o.r + r);
}

// Advances a ball one step. Used by the real ball, the aim guide and AI prediction.
// Returns 0, or the impact speed if it bounced on the ground.
export function stepBall(p, v, dt, obstacles) {
  const R = PHYS.ballRadius;
  let impact = 0;
  v.y -= PHYS.gravity * dt;
  p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
  if (p.y <= R) {
    p.y = R;
    if (v.y < -1.1) {
      impact = -v.y;
      v.y = -v.y * PHYS.restitution;
      v.x *= PHYS.bounceFriction; v.z *= PHYS.bounceFriction;
    } else {
      v.y = 0;
      const s = Math.hypot(v.x, v.z);
      if (s > 0) {
        const k = Math.max(0, s - PHYS.rollDecel * dt) / s;
        v.x *= k; v.z *= k;
      }
    }
  }
  for (const o of obstacles) {
    if (p.y > o.h) continue;
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + R;
    if (d < min && d > 0.0001) {
      const nx = dx / d, nz = dz / d;
      p.x = o.x + nx * min; p.z = o.z + nz * min;
      const dot = v.x * nx + v.z * nz;
      if (dot < 0) { v.x -= 1.6 * dot * nx; v.z -= 1.6 * dot * nz; }
    }
  }
  // a low kerb keeps rolling balls in; higher throws can leave the ground
  if (p.y < 0.5) {
    if (Math.abs(p.x) > FIELD.halfW - R && Math.abs(p.x) < FIELD.halfW + 0.4) {
      p.x = Math.sign(p.x) * (FIELD.halfW - R); v.x *= -0.5;
    }
    if (p.z > FIELD.maxZ - R && p.z < FIELD.maxZ + 0.4) { p.z = FIELD.maxZ - R; v.z *= -0.5; }
    if (p.z < FIELD.minZ + R && p.z > FIELD.minZ - 0.4) { p.z = FIELD.minZ + R; v.z *= -0.5; }
  }
  return impact;
}

export const isOut = p => Math.abs(p.x) > FIELD.halfW + 1.2 || p.z > FIELD.maxZ + 1.2 || p.z < FIELD.minZ - 1.2;

export function throwVelocity(yaw, pitch, power) {
  const speed = lerp(PHYS.minThrow, PHYS.maxThrow, power);
  const flat = Math.cos(pitch) * speed;
  return { x: Math.sin(yaw) * flat, y: Math.sin(pitch) * speed, z: Math.cos(yaw) * flat };
}

// Launch pitch that makes a ball of this speed pass through the target.
export function solvePitch(from, to, speed) {
  const d = Math.hypot(to.x - from.x, to.z - from.z), h = to.y - from.y, g = PHYS.gravity;
  const root = speed ** 4 - g * (g * d * d + 2 * h * speed * speed);
  if (root < 0 || d < 0.01) return 0.6;
  return Math.atan((speed * speed - Math.sqrt(root)) / (g * d));
}
