// State-based behaviour. Each AI only writes to player.intent.
import { DIFFICULTY, FIELD, PHYS } from './config.js';
import { dist2D, clamp, lerp, rand, solvePitch, angleDiff } from './physics.js';

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
const STACK = { x: 0, z: 0 };

export class AIBrain {
  constructor(player, difficulty, style = {}) {
    this.p = player;
    this.d = DIFFICULTY[difficulty] || DIFFICULTY.normal;
    this.style = { aggression: 1, passing: 1, caution: 1, ...style };
    this.state = 'idle';
    this.reset();
  }

  reset() {
    this.think = Math.random() * 0.3; this.wait = 0; this.plan = null;
    this.stuckT = 0; this.stuckPos = { x: this.p.x, z: this.p.z }; this.sidestep = 0; this.sideDir = 1; this.stuckCount = 0;
    this.seenThrow = -1; this.claim = null; this.wander = null; this.wanderT = 0;
  }

  // steering: head for the goal, bending around props, the stack and other people
  moveTo(m, x, z, { sprint = false, stop = 0.25, walk = false } = {}) {
    const p = this.p, it = p.intent;
    let dx = x - p.x, dz = z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < stop) { it.mx = it.mz = 0; return true; }
    dx /= d; dz /= d;
    const avoid = (ox, oz, r, strength) => {
      const ax = p.x - ox, az = p.z - oz, ad = Math.hypot(ax, az);
      if (ad > r || ad < 1e-3) return;
      // only bend if the thing is ahead of us
      if ((ox - p.x) * dx + (oz - p.z) * dz < 0) return;
      const k = (1 - ad / r) * strength;
      const side = Math.sign(ax * -dz + az * dx) || 1;
      dx += ax / ad * k * 0.6 - dz * side * k;
      dz += az / ad * k * 0.6 + dx * side * k * 0.3;
    };
    for (const o of m.world.obstacles) avoid(o.x, o.z, o.r + 1.3, 1.6);
    if (m.world.stones.placed > 0 && Math.hypot(x, z) > 1.3) avoid(0, 0, 1.8, 1.4);
    for (const q of m.players) if (q !== p) avoid(q.x, q.z, 1.2, 0.9);
    for (const t of m.world.chaos?.traps || []) if (this.d.pass > 0.6) avoid(t.x, t.z, t.r + 0.7, 1.2);
    if (this.sidestep > 0) { dx = -dz * this.sideDir + dx * 0.3; dz = dx * this.sideDir + dz * 0.3; }
    const l = Math.hypot(dx, dz) || 1;
    const k = walk ? 0.45 : d < 0.7 ? 0.5 : 1;
    it.mx = dx / l * k; it.mz = dz / l * k;
    it.sprint = sprint && d > 1.5;
    return false;
  }

  checkStuck(dt) {
    const p = this.p;
    this.sidestep -= dt;
    this.stuckT += dt;
    if (this.stuckT < 0.9) return;
    const wants = Math.hypot(p.intent.mx, p.intent.mz) > 0.3;
    if (wants && !p.busy && dist2D(p, this.stuckPos) < 0.3) {
      this.sidestep = 0.6; this.sideDir = Math.random() < 0.5 ? -1 : 1;
      if (++this.stuckCount > 3) { this.claim = null; this.wander = null; this.stuckCount = 0; }
    } else this.stuckCount = 0;
    this.stuckT = 0; this.stuckPos.x = p.x; this.stuckPos.z = p.z;
  }

  face(target) { this.p.intent.faceYaw = Math.atan2(target.x - this.p.x, target.z - this.p.z); }

  // aim at a point, then charge the throw exactly like a human holding the button
  chargeAt(target, targetY, power, error) {
    if (this.dark) error *= 1.8;   // power cut: everybody aims worse
    const p = this.p;
    if (!this.plan) {
      const from = { x: p.x, y: 1.42, z: p.z };
      const yaw = Math.atan2(target.x - p.x, target.z - p.z);
      from.x += Math.sin(yaw) * 0.4 - Math.cos(yaw) * 0.28;
      from.z += Math.cos(yaw) * 0.4 + Math.sin(yaw) * 0.28;
      const speed = lerp(PHYS.minThrow, PHYS.maxThrow, power);
      this.plan = {
        power,
        yaw: Math.atan2(target.x - from.x, target.z - from.z) + gauss() * error,
        pitch: clamp(solvePitch(from, { x: target.x, y: targetY, z: target.z }, speed) + gauss() * error * 0.45, -0.35, 0.7)
      };
    }
    const it = p.intent;
    p.aimYaw = this.plan.yaw; p.aimPitch = this.plan.pitch;
    it.mx = it.mz = 0; it.aim = true;
    if (p.charging && p.power >= this.plan.power) { it.throwHeld = false; this.plan = null; }
    else it.throwHeld = true;
  }

  update(dt, m) {
    const p = this.p, it = p.intent;
    this.dark = m.world.chaos?.dark > 0.01;
    it.sprint = false; it.faceYaw = null; it.aim = false;
    if (!p.hasBall) { it.throwHeld = false; this.plan = null; }
    this.checkStuck(dt);
    if (p.out) { const w = m.waitingSpot(p); if (this.moveTo(m, w.x, w.z, { walk: true, stop: 0.2 })) this.face(STACK); return; }

    switch (m.phase) {
      case 'intro': case 'countdown': {
        const h = m.homeSpot(p);
        if (this.moveTo(m, h.x, h.z, { stop: 0.2 })) this.face(m.isDefender(p) ? { x: 0, z: FIELD.throwZ } : STACK);
        break;
      }
      case 'roundEnd': case 'matchEnd': {
        if (!p.action) {
          if (m.lastWinner === p.team) p.play('celebrate', 2.5);
          else if (m.lastWinner != null) { const h = m.homeSpot(p); this.moveTo(m, h.x, h.z, { walk: true }); return; }
        }
        it.mx = it.mz = 0;
        break;
      }
      case 'throw':
        if (m.isDefender(p)) this.field(dt, m); else this.shoot(dt, m);
        break;
      case 'rebuild':
        this.react(dt, m);
        if (m.isDefender(p)) this.defend(dt, m); else this.rebuild(dt, m);
        break;
    }
  }

  // ---- throwing phase ----
  shoot(dt, m) {
    const p = this.p;
    if (m.thrower !== p) { const h = m.homeSpot(p); if (this.moveTo(m, h.x, h.z, { walk: true })) this.face(STACK); return; }
    if (!p.hasBall) { this.face(STACK); p.intent.mx = p.intent.mz = 0; return; }
    if (!this.wander) this.wander = { x: rand(-2, 2), z: FIELD.throwZ + rand(0.15, 0.5) };
    if (!this.plan && !this.moveTo(m, this.wander.x, this.wander.z, { walk: true })) { this.wait = (0.7 + this.d.reaction * 1.6) / this.style.aggression; return; }
    this.face(STACK);
    this.wait -= dt;
    if (this.wait > 0) { p.intent.aim = true; p.aimYaw = Math.atan2(-p.x, -p.z); p.intent.mx = p.intent.mz = 0; return; }
    this.chargeAt(STACK, 0.34, this.planPower ?? (this.planPower = rand(0.4, 0.68)), this.d.stackError);
    if (!p.intent.throwHeld) { this.planPower = null; this.wander = null; }
  }

  field(dt, m) {
    const p = this.p, ball = m.ball;
    if (p.hasBall) { this.face({ x: 0, z: FIELD.throwZ }); p.intent.mx = p.intent.mz = 0; return; }
    if (!ball.holder && ball.kind !== 'pass' && m.shotInAir && ball.age > this.d.reaction * 0.5) {
      const spot = { x: ball.pos.x + ball.vel.x * 0.5, z: Math.min(-1.2, ball.pos.z + ball.vel.z * 0.5) };
      if (this.chaseRank(m, spot) === 0) { this.moveTo(m, spot.x, spot.z, { sprint: true, stop: 0.1 }); return; }
    }
    const h = m.homeSpot(p);
    if (this.moveTo(m, h.x, h.z, { walk: true })) this.face(ball.holder ? ball.holder : ball.pos);
  }

  chaseRank(m, spot) {
    const mine = dist2D(this.p, spot);
    let rank = 0;
    for (const q of m.players) {
      if (q === this.p || q.team !== this.p.team || q.out) continue;
      const d = dist2D(q, spot);
      if (d < mine || (d === mine && q.index < this.p.index)) rank++;
    }
    return rank;
  }

  // ---- rebuild phase ----
  react(dt, m) {
    const p = this.p, ball = m.ball;
    if (m.isDefender(p) || !ball.live || this.seenThrow === m.throwId) return;
    const dx = p.x - ball.pos.x, dz = p.z - ball.pos.z, vv = ball.vel.x ** 2 + ball.vel.z ** 2;
    if (vv < 1) return;
    const t = (dx * ball.vel.x + dz * ball.vel.z) / vv;
    if (t < 0 || t > 0.6 || Math.hypot(dx - ball.vel.x * t, dz - ball.vel.z * t) > 0.9) return;
    if (ball.age < this.d.reaction * 0.35) return;
    this.seenThrow = m.throwId;
    if (Math.random() < this.d.dodge * this.style.caution) {
      const side = Math.sign(dx * -ball.vel.z + dz * ball.vel.x) || 1, l = Math.sqrt(vv);
      p.intent.mx = -ball.vel.z / l * side; p.intent.mz = ball.vel.x / l * side;
      p.startDodge(m.world);
    }
  }

  defend(dt, m) {
    const p = this.p, ball = m.ball, it = p.intent;
    if (p.hasBall) return this.attackWithBall(dt, m);
    this.wait = 0; this.plan = null;
    if (ball.passTo === p && !ball.holder) { this.moveTo(m, ball.pos.x + ball.vel.x * 0.15, ball.pos.z + ball.vel.z * 0.15, { stop: 0.5 }); this.face(ball.pos); return; }
    if (!ball.holder && ball.kind !== 'pass') {
      const spot = { x: clamp(ball.pos.x + ball.vel.x * 0.45, -FIELD.halfW, FIELD.halfW), z: clamp(ball.pos.z + ball.vel.z * 0.45, FIELD.minZ, FIELD.maxZ) };
      const rank = this.chaseRank(m, spot);
      if (rank === 0) { this.moveTo(m, spot.x, spot.z, { sprint: true, stop: 0.1 }); return; }
      if (rank === 1) { this.moveTo(m, spot.x * 0.6, spot.z * 0.6, { stop: 1.5 }); return; }
    }
    // spread out around the stack, opposite the ball, to open passing lanes
    const anchor = ball.holder || ball.pos;
    const base = Math.atan2(anchor.x, anchor.z);
    let k = 0;
    for (const q of m.players) if (q.team === p.team && !q.out && !q.hasBall && q.index < p.index) k++;
    const spread = [Math.PI, Math.PI - 1.35, Math.PI + 1.35, 0.9, -0.9, 2.2];
    const smart = this.d.pass;
    const r = lerp(6, 3.9, smart);
    const a = base + spread[k % spread.length];
    const tx = clamp(Math.sin(a) * r * 1.15, -FIELD.halfW + 0.6, FIELD.halfW - 0.6), tz = clamp(Math.cos(a) * r, FIELD.minZ + 0.6, FIELD.maxZ - 0.6);
    if (this.moveTo(m, tx, tz, { stop: 0.6 })) this.face(anchor);
    it.sprint = false;
  }

  bestTarget(m) {
    let best = null, bs = -1e9;
    for (const q of m.players) {
      if (q.team === this.p.team || q.out) continue;
      let s = -dist2D(this.p, q);
      if (q.stone) s += 2.5;
      if (q.stone && q.stone === m.world.stones.next) s += 2;
      if (Math.hypot(q.x, q.z) < 2.5) s += 1;
      if (this.p.ai && q === this.lastTarget) s += 0.8;
      if (s > bs) { bs = s; best = q; }
    }
    return best;
  }

  attackWithBall(dt, m) {
    const p = this.p, it = p.intent;
    if (!this.plan) {
      this.think -= dt;
      if (this.think <= 0 || !this.target || this.target.out) { this.think = this.d.think * 2; this.target = this.bestTarget(m); this.lastTarget = this.target; }
    }
    const t = this.target;
    if (!t) { it.mx = it.mz = 0; return; }
    this.wait += dt;
    const d = dist2D(p, t);
    this.face(t);
    const range = lerp(7, 10, this.style.aggression - 0.5);
    const ready = this.wait > this.d.reaction + this.d.hold / this.style.aggression;
    if (this.plan || (ready && d < range)) {
      const power = this.plan?.power ?? clamp(0.25 + d * 0.028, 0.32, 0.62);
      const flight = d / lerp(PHYS.minThrow, PHYS.maxThrow, power);
      const lead = this.d.lead;
      const aim = { x: t.x + t.vx * flight * lead, z: t.z + t.vz * flight * lead };
      this.chargeAt(aim, 0.95, power, this.d.aimError);
      if (!it.throwHeld) this.wait = 0;
      return;
    }
    // too far or not ready: pass to a better-placed teammate, or creep closer
    if (this.wait > this.d.reaction + 0.35) {
      this.think -= dt;
      if (d > 5.5 || this.wait > 3.5) {
        let mate = null, md = d - 2;
        for (const q of m.players) {
          if (q === p || q.team !== p.team || q.out) continue;
          const qd = dist2D(q, t);
          if (qd < md && dist2D(q, p) > 2.5) { md = qd; mate = q; }
        }
        const chance = this.d.pass * this.style.passing;
        if (mate && Math.random() < chance * dt * 3) { m.passTo(p, mate); this.wait = 0; return; }
      }
    }
    if (d > 3.5) this.moveTo(m, t.x, t.z, { walk: false, stop: 3 }); else it.mx = it.mz = 0;
  }

  rebuild(dt, m) {
    const p = this.p, stones = m.world.stones, ball = m.ball, it = p.intent;
    const next = stones.next;
    if (!next) { it.mx = it.mz = 0; return; }
    const threat = ball.holder && m.isDefender(ball.holder) ? ball.holder : null;
    const fear = threat ? 3.6 * this.style.caution : 0;
    const scared = threat && dist2D(p, threat) < fear && Math.hypot(threat.x, threat.z) > 0;

    // somebody has to chase the monkey
    const monkey = m.world.chaos?.monkey;
    if (!p.stone && monkey?.stone && !m.players.some(q => q !== p && q.ai && q.team === p.team && !q.out && !q.stone && dist2D(q, monkey) < dist2D(p, monkey))) {
      this.moveTo(m, monkey.x, monkey.z, { sprint: true, stop: 0.1 });
      return;
    }

    if (p.stone) {
      this.claim = null;
      if (p.stone === next) {
        // approach the stack from the side away from the ball
        const away = threat || ball.pos;
        let a = Math.atan2(-away.x, -away.z);
        const mine = Math.atan2(p.x, p.z);
        a = mine + clamp(angleDiff(mine, a), -0.9, 0.9);
        if (scared && dist2D(p, threat) < 2.2) return this.evade(m, threat);
        if (Math.hypot(p.x, p.z) < 1.35) { it.mx = it.mz = 0; this.face(STACK); if (!p.busy) it.interact = true; }
        else this.moveTo(m, Math.sin(a) * 1.05, Math.cos(a) * 1.05, { stop: 0.15 });
        return;
      }
      // holding a later stone: swap if nobody else can fetch the one needed now
      const covered = next.state === 'carried' || m.players.some(q => q !== p && q.team === p.team && !q.out && !q.stone);
      if (!covered && next.state === 'loose') { it.interact = !p.busy; it.mx = it.mz = 0; return; }
      if (scared) return this.evade(m, threat);
      const a = threat ? Math.atan2(-threat.x, -threat.z) + (p.index - 1.5) * 0.5 : Math.atan2(p.x, p.z);
      if (this.moveTo(m, Math.sin(a) * 2.6, Math.cos(a) * 2.6, { stop: 0.5 })) this.face(STACK);
      return;
    }

    if (scared && dist2D(p, threat) < fear * 0.7) return this.evade(m, threat);
    this.think -= dt;
    if (this.think <= 0 || !this.claim || this.claim.state !== 'loose') { this.think = this.d.think + 0.2; this.claim = m.assignStone(p); }
    const s = this.claim;
    if (s && s.state === 'loose') {
      const sp = s.mesh.position;
      if (Math.hypot(sp.x - p.x, sp.z - p.z) < 0.9) {
        it.mx = it.mz = 0; this.face(sp);
        this.wait += dt;
        if (this.wait > this.d.think && !p.busy) { m.pickStone(p, s); this.wait = 0; }
      } else this.moveTo(m, sp.x, sp.z, { sprint: s === next && !!threat, stop: 0.6 });
      return;
    }
    if (scared) return this.evade(m, threat);
    this.wanderT -= dt;
    if (!this.wander || this.wanderT <= 0) {
      const a = threat ? Math.atan2(-threat.x, -threat.z) + rand(-1.2, 1.2) : rand(0, 6.28);
      this.wander = { x: Math.sin(a) * rand(3, 7), z: Math.cos(a) * rand(3, 7) };
      this.wanderT = rand(1.2, 2.8);
    }
    this.moveTo(m, this.wander.x, this.wander.z, { walk: !threat, stop: 0.6 });
  }

  evade(m, threat) {
    const p = this.p;
    let dx = p.x - threat.x, dz = p.z - threat.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    // turn along the boundary instead of running into a corner
    if (Math.abs(p.x + dx * 2) > FIELD.halfW - 0.5) dx = -Math.sign(p.x) * 0.3;
    if (p.z + dz * 2 > FIELD.maxZ - 0.5 || p.z + dz * 2 < FIELD.minZ + 0.5) dz = -Math.sign(p.z) * 0.3;
    this.moveTo(m, p.x + dx * 3, p.z + dz * 3, { sprint: true, stop: 0.2 });
  }
}
