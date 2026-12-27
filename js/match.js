// Rules and round flow.
// countdown -> throw -> rebuild -> roundEnd -> (swap sides) ... -> matchEnd
import { FIELD, PHYS } from './config.js';
import { Player } from './player.js';
import { AIBrain } from './ai.js';
import { QUIPS } from './quips.js';
import { clamp, rand, throwVelocity, solvePitch, angleDiff, dist2D, lerp } from './physics.js';

const DEF_SPOTS = [[0, -4.2], [-4.2, -3], [4.2, -3], [0, -8.5], [-6, -7], [6, -7]];

export class Match {
  constructor(world, cfg) {
    this.world = world; this.cfg = cfg; this.rules = cfg.rules; this.practice = cfg.mode === 'practice';
    this.ball = world.ball;
    this.sides = cfg.sides;
    this.players = [];
    this.humans = [];
    const size = this.practice ? 1 : cfg.rules.teamSize;
    for (let t = 0; t < (this.practice ? 1 : 2); t++) {
      const side = cfg.sides[t];
      for (let i = 0; i < size; i++) {
        let human = -1;
        if (t === 0 && i === 0) human = 0;
        if (cfg.twoPlayer === 'same' && t === 0 && i === 1) human = 1;
        if (cfg.twoPlayer === 'opp' && t === 1 && i === 0) human = 1;
        const m = side.members[i];
        this.addPlayer({ def: m.def, outfit: m.outfit, color: side.color, name: m.name, team: t, human, index: i }, side.style);
      }
    }
    this.scores = [0, 0];
    this.attacking = 0;
    this.round = 1;
    this.phase = 'countdown';
    this.matchClock = cfg.rules.matchTime * 60;
    this.throwId = 0;
    this.lastWinner = null;
    this.drill = null;
    this.lockedPower = null;
    this.stats = { stones: [0, 0], rebuilds: [0, 0], tags: [0, 0], hits: [0, 0], throws: [0, 0], duration: 0, placed: 0, helps: 0, humanHits: 0 };
  }

  addPlayer(opts, style) {
    const p = new Player(this.world.scene, opts);
    if (p.human < 0) p.ai = new AIBrain(p, this.rules.difficulty, style);
    else this.humans[p.human] = p;
    this.players.push(p);
    return p;
  }

  isAttacker(p) { return p.team === this.attacking; }
  isDefender(p) { return p.team !== this.attacking; }
  team(t) { return this.players.filter(p => p.team === t); }
  alive(t) { return this.players.filter(p => p.team === t && !p.out).length; }
  say(text, big) { this.world.ui.message(text, big); }
  quip(key) {
    const list = QUIPS[key];
    if (list) this.world.ui.commentary(list[Math.random() * list.length | 0]);
  }

  homeSpot(p) {
    if (this.isAttacker(p)) {
      if (p === this.thrower) return { x: 0, z: FIELD.throwZ + 0.35 };
      const others = this.team(p.team).filter(q => q !== this.thrower);
      const k = others.indexOf(p);
      return { x: (k % 2 ? 1 : -1) * (4.2 + Math.floor(k / 2) * 1.9), z: FIELD.throwZ + 0.9 + (k % 2) * 0.4 };
    }
    const s = DEF_SPOTS[p.index % DEF_SPOTS.length];
    return { x: s[0], z: s[1] };
  }

  waitingSpot(p) { return { x: (p.team === 0 ? -1 : 1) * FIELD.waitX, z: -4 + p.index * 1.4 }; }

  constrain(p) {
    if (this.practice || p.out || (this.phase !== 'throw' && this.phase !== 'countdown')) return;
    if (this.isAttacker(p)) p.z = Math.max(p.z, FIELD.throwZ + 0.08);
    else p.z = Math.min(p.z, -1.3);
  }

  // ---------- ball ----------
  give(p) {
    if (this.ball.holder) this.ball.holder.hasBall = false;
    this.ball.attach(p);
    p.hasBall = true;
    p.ai && (p.ai.wait = 0, p.ai.plan = null);
  }

  canThrow(p) {
    if (!p.hasBall) return false;
    if (this.drill && p === this.drill.coach) return true;
    if (this.phase === 'throw') return p === this.thrower && !this.shotInAir && !this.returning;
    return this.phase === 'rebuild' && this.isDefender(p);
  }

  performThrow(p) {
    const from = p.handPosition();
    let yaw = p.aimYaw;
    const atStack = this.phase === 'throw' && this.isAttacker(p);
    if (p.human >= 0 && this.world.aimAssist && atStack) {
      const ideal = Math.atan2(-from.x, -from.z), off = angleDiff(yaw, ideal);
      if (Math.abs(off) < 0.05) yaw += off * 0.6;
    }
    const vel = throwVelocity(yaw, p.aimPitch, p.power);
    p.hasBall = false;
    this.ball.release(from.x, from.y, from.z, vel, 'shot');
    this.throwId++;
    this.stats.throws[p.team]++;
    if (atStack) { this.shotInAir = true; this.shotT = 0; }
    else this.ball.live = true;
    p.play('throw', 0.42);
    this.world.audio.play('throw');
    this.world.effects.puff(p.x, 0, p.z, 5, 0.8);
  }

  passTo(from, mate) {
    if (!from.hasBall) return;
    const o = from.handPosition();
    const d = dist2D(from, mate), t = clamp(d / 11, 0.35, 1.1);
    const tx = mate.x + mate.vx * t * 0.7, tz = mate.z + mate.vz * t * 0.7;
    const vel = { x: (tx - o.x) / t, y: (1.15 - o.y + 0.5 * PHYS.gravity * t * t) / t, z: (tz - o.z) / t };
    from.hasBall = false;
    this.ball.release(o.x, o.y, o.z, vel, 'pass');
    this.ball.passTo = mate;
    from.yaw = Math.atan2(tx - from.x, tz - from.z);
    from.play('throw', 0.36);
    this.world.audio.play('throw');
  }

  pass(p) {
    if (!p.hasBall || this.phase !== 'rebuild' || !this.isDefender(p)) return;
    const dir = p.human >= 0 ? this.world.viewYaw(p) : p.yaw;
    let best = null, bs = -1e9;
    for (const q of this.players) {
      if (q === p || q.team !== p.team || q.out) continue;
      const s = -Math.abs(angleDiff(dir, Math.atan2(q.x - p.x, q.z - p.z))) * 4 - dist2D(p, q) * 0.15;
      if (s > bs) { bs = s; best = q; }
    }
    if (best) this.passTo(p, best);
  }

  ballCollisions() {
    const b = this.ball, R = PHYS.ballRadius, st = this.world.stones;
    if (b.holder || b.stolen) return;
    this.world.chaos?.ballCheck();
    const top = st.topY;
    if (top > 0) {
      const d = Math.hypot(b.pos.x, b.pos.z), rad = st.list[0].r * 0.9 + R;
      if (d < rad && b.pos.y < top + R) {
        if (this.phase === 'throw' && this.shotInAir) return this.knockdown();
        const nx = b.pos.x / (d || 1), nz = b.pos.z / (d || 1), dot = b.vel.x * nx + b.vel.z * nz;
        b.pos.x = nx * rad; b.pos.z = nz * rad;
        if (dot < 0) { b.vel.x -= 1.5 * dot * nx; b.vel.z -= 1.5 * dot * nz; }
      }
    }
    for (const p of this.players) {
      if (p.out || (p === b.thrower && b.age < 0.4) || !p.char.root.visible) continue;
      const dx = b.pos.x - p.x, dz = b.pos.z - p.z, d = Math.hypot(dx, dz);
      const speed = b.speed(), defender = this.isDefender(p);
      const resting = speed < 3.5 && b.pos.y < 0.6;
      let reach = PHYS.playerRadius * 0.92 + R;
      if (p === b.passTo) reach = 1.0;
      else if (defender && !b.live && resting && p.human < 0) reach = 0.8;
      if (d > reach || b.pos.y > p.height + 0.25) continue;

      if (b.passTo === p) {
        const from = b.thrower;
        this.give(p);
        if (from && from.human === 0) this.stats.helps++;
        this.world.audio.play('pickup');
        return;
      }
      if (defender) {
        if (this.phase === 'throw' && this.shotInAir) {
          const first = p.triedCatch !== this.throwId;
          p.triedCatch = this.throwId;
          if (speed < 17 && (p.human >= 0 || (first && Math.random() < 0.3))) {
            const clean = b.bounces === 0;
            this.give(p);
            this.resolveMiss(clean ? 'Caught clean!' : null, clean);
            return;
          }
        } else if ((this.phase === 'rebuild' || this.phase === 'throw') && speed < 13 && (p.human < 0 || !resting)) {
          this.give(p);
          this.world.audio.play('pickup');
          return;
        } else if (resting) continue;
      } else {
        const hot = b.live && b.thrower && this.isDefender(b.thrower);
        if (hot && (this.phase === 'rebuild' || this.drill)) return this.tag(p);
        if (this.phase !== 'rebuild' || resting) continue;
      }
      // harmless deflection
      const nx = dx / (d || 1), nz = dz / (d || 1), dot = b.vel.x * nx + b.vel.z * nz;
      b.pos.x = p.x + nx * reach; b.pos.z = p.z + nz * reach;
      if (dot < 0) { b.vel.x -= 1.4 * dot * nx; b.vel.z -= 1.4 * dot * nz; b.vel.x *= 0.6; b.vel.z *= 0.6; }
    }
  }

  tag(p) {
    const b = this.ball, thrower = b.thrower;
    b.live = false; b.kind = 'loose';
    b.vel.x *= -0.22; b.vel.z *= -0.22; b.vel.y = 2.4;
    p.play('tagged', 0.9);
    p.charging = false;
    this.quip('tag');
    this.world.effects.burst(p.x, 1.1, p.z, p.color, 20);
    this.world.audio.play('tag'); this.world.audio.play('ooh');
    this.world.rig.shake(0.12);
    if (this.drill) { this.say(`Tagged! Try the dodge button`); this.drill.timer = 2.2; return; }
    p.out = true;
    if (p.stone) { this.world.stones.drop(p.stone, p.x, p.z, 1.2); p.stone = null; }
    this.stats.tags[thrower.team]++; this.stats.hits[thrower.team]++;
    if (thrower.human === 0) this.stats.humanHits++;
    this.say(p.human === 0 ? "You're out this round!" : `${p.name} is out!`);
    if (this.alive(this.attacking) === 0) this.endRound(false, 'Whole team tagged!');
  }

  // ---------- stones ----------
  knockdown() {
    const b = this.ball, st = this.world.stones, thrower = b.thrower;
    st.scatter(b.vel, b.pos.y);
    b.vel.x *= 0.55; b.vel.z *= 0.55; b.vel.y = Math.abs(b.vel.y) * 0.3 + 2;
    b.live = false; b.kind = 'loose';
    this.shotInAir = false;
    this.phase = 'rebuild';
    this.clock = this.practice ? 0 : this.rules.roundTime;
    this.rebuildStart = this.stats.duration;
    st.showGuides = true;
    this.stats.stones[thrower.team] += 7; this.stats.hits[thrower.team]++;
    if (thrower.human === 0) this.stats.humanHits++;
    this.world.effects.puff(0, 0.1, 0, 26, 2.6, 0.22);
    this.world.effects.burst(0, 0.6, 0, 0xd8c29a, 22);
    this.world.audio.play('stones'); this.world.audio.play('cheer');
    this.world.knockdownShot();
    this.quip('knock');
    const human = this.humans[0];
    this.say(this.isAttacker(human) ? 'Rebuild the stack!' : 'Defend the stack! Get the ball!', true);
  }

  assignStone(p) {
    const free = this.players.filter(q => q.ai && q.team === p.team && !q.out && !q.stone);
    const loose = this.world.stones.list.filter(s => s.state === 'loose');
    for (const s of loose) {
      let best = null, bd = 1e9;
      for (const q of free) {
        const d = Math.hypot(s.mesh.position.x - q.x, s.mesh.position.z - q.z);
        if (d < bd) { bd = d; best = q; }
      }
      if (!best) break;
      if (best === p) return s;
      free.splice(free.indexOf(best), 1);
    }
    return null;
  }

  pickStone(p, s) {
    if (p.stone || p.out || s.state !== 'loose') return;
    this.world.stones.pickUp(s, p);
    p.stone = s;
    p.play('pickup', 0.6);
    this.world.audio.play('pickup');
  }

  placeStone(p) {
    const st = this.world.stones, s = p.stone;
    if (!s || !st.place(s)) return;
    p.stone = null;
    p.play('place', 0.95);
    this.world.audio.play('place', st.placed);
    this.world.effects.puff(0, s.slotY, 0, 6, 0.7, 0.09);
    if (p.human === 0) this.stats.placed++;
    if (st.placed === 7) this.endRound(true);
    else if (st.placed === 6 && this.isAttacker(this.humans[0])) this.say('Place the final stone!');
  }

  getAction(p) {
    if (p.out || p.busy) return null;
    const shoo = this.world.chaos?.getAction(p);
    if (shoo) return shoo;
    const b = this.ball, st = this.world.stones;
    const ballNear = !b.holder && !b.stolen && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 1.3 && b.pos.y < 1.7;
    if (this.practice) {
      if (!this.drill && ballNear) return { type: 'ball', label: 'PICK BALL', hint: 'Pick up the ball' };
    } else if (this.isDefender(p)) {
      if (p.hasBall) return this.phase === 'rebuild' && this.alive(p.team) > 1 ? { type: 'pass', label: 'PASS', hint: 'Pass to a teammate' } : null;
      if (ballNear && (this.phase === 'rebuild' || this.phase === 'throw')) return { type: 'ball', label: 'PICK BALL', hint: 'Pick up the ball' };
      return null;
    }
    if (this.phase !== 'rebuild') return null;
    const next = st.next;
    if (p.stone) {
      const close = Math.hypot(p.x, p.z) < 1.7;
      if (close && p.stone === next) return { type: 'place', label: 'PLACE', hint: `Place stone ${st.placed + 1} of 7` };
      return { type: 'drop', label: 'DROP', hint: p.stone === next ? 'Carry it to the glowing outline' : `The marked stone goes first. Drop this one` };
    }
    let near = null, nd = 1.2;
    for (const s of st.list) {
      if (s.state !== 'loose') continue;
      const d = Math.hypot(s.mesh.position.x - p.x, s.mesh.position.z - p.z) - (s === next ? 0.35 : 0);
      if (d < nd) { nd = d; near = s; }
    }
    return near ? { type: 'stone', label: 'PICK STONE', stone: near, hint: near === next ? 'Pick up the next stone' : 'Pick up a stone' } : null;
  }

  interact(p) {
    const a = this.getAction(p);
    if (!a) return;
    if (a.type === 'shoo') this.world.chaos.shoo();
    else if (a.type === 'pass') this.pass(p);
    else if (a.type === 'ball') { this.give(p); p.play('pickup', 0.32); this.world.audio.play('pickup'); }
    else if (a.type === 'stone') this.pickStone(p, a.stone);
    else if (a.type === 'place') this.placeStone(p);
    else if (a.type === 'drop') {
      const f = p.forward(0.6);
      this.world.stones.drop(p.stone, f.x, f.z);
      p.stone = null;
    }
  }

  // ---------- rounds ----------
  intro() {
    this.phase = 'intro';
    this.thrower = this.pickThrower();
    this.world.stones.reset();
    for (const p of this.players) {
      const side = p.team === 0 ? -1 : 1;
      p.reset(side * (FIELD.halfW + 1.6), (this.isAttacker(p) ? 8 : -5) + p.index * 0.7, -side * Math.PI / 2);
    }
    const b = this.ball;
    b.release(0.9, PHYS.ballRadius, FIELD.throwZ - 0.4, { x: 0, y: 0, z: 0 });
    this.players.forEach(p => p.hasBall = false);
  }

  pickThrower() {
    const team = this.team(this.attacking);
    const humans = team.filter(p => p.human >= 0);
    const turn = Math.floor((this.round - 1) / 2);
    return humans.length ? humans[turn % humans.length] : team[turn % team.length];
  }

  startRound() {
    const st = this.world.stones;
    st.reset();
    this.thrower = this.pickThrower();
    for (const p of this.players) {
      const h = this.practice ? { x: 0, z: FIELD.throwZ + 0.35 } : this.homeSpot(p);
      p.reset(h.x, h.z, this.isAttacker(p) ? Math.PI : 0);
      p.ai?.reset();
      p.char.root.visible = true;
    }
    this.attemptsLeft = this.rules.attempts;
    this.shotInAir = false; this.returning = false; this.shotClock = 20;
    this.lastWinner = null;
    this.world.chaos?.startRound();
    this.give(this.thrower);
    if (this.practice) {
      this.phase = 'throw'; this.clock = 0;
      this.world.startShot();
      return;
    }
    this.phase = 'countdown'; this.countT = 3.2; this.lastCount = 4;
    this.clock = this.rules.roundTime;
    this.say(this.isAttacker(this.humans[0]) ? 'Your team throws' : 'Your team defends', true);
    this.world.startShot();
    if (this.round === 1) this.quip('start');
  }

  resolveMiss(reason, clean) {
    this.shotInAir = false;
    this.attemptsLeft -= clean ? 2 : 1;
    this.world.audio.play('ooh');
    this.quip('miss');
    if (this.attemptsLeft <= 0) return this.endRound(false, reason ? `${reason} No attempts left` : 'No attempts left');
    const n = this.attemptsLeft;
    this.say(`${reason || 'Missed!'} ${n} ${n === 1 ? 'throw' : 'throws'} left`);
    this.returning = true; this.returnT = 0;
  }

  endRound(success, reason) {
    if (this.phase === 'roundEnd' || this.phase === 'matchEnd') return;
    this.phase = 'roundEnd';
    this.endT = success ? 3.4 : 2.8;
    this.ball.live = false;
    this.shotInAir = this.returning = false;
    for (const p of this.players) p.charging = false;
    this.lastWinner = success ? this.attacking : 1 - this.attacking;
    const ours = this.lastWinner === 0;
    if (success) {
      this.scores[this.attacking]++;
      this.stats.rebuilds[this.attacking]++;
      this.say(`PITTHU! Point to ${this.sides[this.attacking].name}`, true);
      this.world.audio.play('success'); this.world.audio.play('cheer');
      this.world.effects.celebrate(0, 0, [this.sides[this.attacking].color, 0xffffff, 0xffd32a]);
      this.world.finalStoneShot();
      this.quip('point');
      if (this.practice) this.say(`Rebuilt in ${(this.stats.duration - this.rebuildStart).toFixed(1)} seconds!`, true);
    } else {
      this.say(reason, true);
      this.world.audio.play(ours ? 'success' : 'fail');
      this.quip('fail');
    }
    this.world.ui.scored(success ? this.attacking : -1);
  }

  nextRound() {
    const need = this.rules.pointsToWin, [a, b] = this.scores;
    const timeUp = this.rules.matchTime > 0 && this.matchClock <= 0;
    const capped = this.round >= need * 8;
    if (a >= need || b >= need || ((timeUp || capped) && a !== b)) return this.finish(a > b ? 0 : 1);
    if (timeUp) this.say('Sudden death: next point wins', true);
    this.attacking = 1 - this.attacking;
    this.round++;
    this.world.ui.fade();
    this.startRound();
  }

  finish(winner) {
    this.phase = 'matchEnd';
    this.winner = winner; this.lastWinner = winner;
    this.world.stones.showGuides = false;
    this.world.chaos?.clearRound();
    this.quip(winner === 0 ? 'win' : 'lose');
    const team = this.team(winner);
    team.forEach((p, i) => {
      const a = (i / team.length) * 6.283;
      const hadStone = p.stone;
      p.reset(Math.sin(a) * 1.7, 3.6 + Math.cos(a) * 1.3, a);
      if (hadStone) this.world.stones.drop(hadStone, 0.8, 0.8);
    });
    this.team(1 - winner).forEach(p => { if (p.hasBall) { p.hasBall = false; this.ball.release(3, 0.14, -2, { x: 0, y: 0, z: 0 }); } p.play('sad', 60); });
    this.world.audio.play('victory'); this.world.audio.play('cheer');
    this.world.effects.celebrate(0, 3.6, [this.sides[winner].color, 0xffffff, 0xffd32a, 0x2ed573]);
    this.world.victoryShot(() => this.world.onMatchEnd(this));
  }

  // ---------- practice ----------
  toggleDrill() {
    if (this.drill) {
      const c = this.drill.coach;
      this.players.splice(this.players.indexOf(c), 1);
      this.drill = null;
      if (c.hasBall) { this.ball.release(0, 0.5, 0, { x: 0, y: 0, z: 0 }); c.hasBall = false; }
      c.dispose();
      this.give(this.humans[0]);
      this.say('Dodge drill off');
      return false;
    }
    const side = this.sides[1], m = side.members[0];
    const coach = this.addPlayer({ def: m.def, outfit: m.outfit, color: side.color, name: 'Coach', team: 1, index: 0 }, side.style);
    coach.reset(3, -5.5, 0);
    this.drill = { coach, timer: 1.5 };
    this.give(coach);
    this.say('Dodge drill: avoid the ball!');
    return true;
  }

  updatePractice(dt) {
    const you = this.humans[0], b = this.ball;
    if (this.drill) {
      const d = this.drill, c = d.coach, ai = c.ai;
      c.intent.mx = c.intent.mz = 0; c.intent.faceYaw = Math.atan2(you.x - c.x, you.z - c.z);
      if (c.hasBall) {
        d.timer -= dt;
        if (d.timer <= 0) {
          const dist = dist2D(c, you), power = ai.plan?.power ?? clamp(0.3 + dist * 0.032, 0.35, 0.75), flight = dist / lerp(PHYS.minThrow, PHYS.maxThrow, power);
          ai.chargeAt({ x: you.x + you.vx * flight * ai.d.lead, z: you.z + you.vz * flight * ai.d.lead }, 0.95, power, ai.d.aimError);
          if (!c.intent.throwHeld) d.timer = rand(1.6, 2.6);
        }
      } else {
        c.intent.throwHeld = false;
        if (b.age > 2.2) this.give(c);
      }
      return;
    }
    if (this.phase === 'throw') {
      if (b.holder === you) this.shotInAir = false;
      if (this.shotInAir) {
        this.shotT += dt;
        if (this.shotT > 2.6) { this.shotInAir = false; this.give(you); this.say('Missed. Try again'); }
      } else if (!b.holder && (b.age > 6 || b.idle > 3)) this.give(you);
    } else if (this.phase === 'rebuild') {
      if (!b.holder && b.age > 9) this.give(you);
    } else if (this.phase === 'roundEnd') {
      this.endT -= dt;
      if (this.endT <= 0) this.startRound();
    }
  }

  update(dt) {
    const b = this.ball;
    if (this.phase !== 'intro' && this.phase !== 'matchEnd') this.stats.duration += dt;
    for (const p of this.players) p.ai && !(this.drill && p === this.drill.coach) && p.ai.update(dt, this);
    if (this.practice) return this.updatePractice(dt);

    if (this.rules.matchTime > 0 && (this.phase === 'throw' || this.phase === 'rebuild')) this.matchClock = Math.max(0, this.matchClock - dt);

    switch (this.phase) {
      case 'countdown': {
        this.countT -= dt;
        const n = Math.ceil(this.countT - 0.2);
        if (n !== this.lastCount && n <= 3) {
          this.lastCount = n;
          this.world.ui.countdown(n > 0 ? String(n) : 'PLAY!');
          this.world.audio.play(n > 0 ? 'count' : 'go');
        }
        if (this.countT <= 0) {
          this.phase = 'throw';
          this.say(this.thrower.human >= 0 ? 'Knock down the stones!' : this.isDefender(this.humans[0]) ? 'Get ready to defend!' : `${this.thrower.name} is throwing`);
        }
        break;
      }
      case 'throw': {
        if (this.shotInAir) {
          this.shotT += dt;
          if (this.shotT > 3.2 || b.idle > 0.4) this.resolveMiss();
        } else if (this.returning) {
          this.returnT += dt;
          const h = b.holder;
          if (h === this.thrower) { this.returning = false; this.shotClock = 20; }
          else if (h && this.returnT > 0.7) this.passTo(h, this.thrower);
          else if (this.returnT > 3) { this.give(this.thrower); this.returning = false; this.shotClock = 20; }
        } else {
          if (!this.thrower.hasBall) this.give(this.thrower);
          this.shotClock -= dt;
          if (this.shotClock <= 0) { this.thrower.charging = false; this.resolveMiss('Too slow!'); }
        }
        break;
      }
      case 'rebuild': {
        this.clock -= dt;
        // rescue a ball nobody can reach
        if (!b.holder && !b.stolen && (b.idle > 6 || b.age > 14)) {
          const d = this.players.filter(p => this.isDefender(p)).sort((a, c) => dist2D(a, b.pos) - dist2D(c, b.pos))[0];
          if (d) this.give(d);
        }
        if (this.clock <= 0) { this.clock = 0; this.endRound(false, "Time's up!"); }
        break;
      }
      case 'roundEnd':
        this.endT -= dt;
        if (this.endT <= 0) this.nextRound();
        break;
      case 'matchEnd':
        for (const p of this.team(this.winner)) if (!p.action) p.play('celebrate', 3);
        break;
    }
  }

  ballOut() {
    const b = this.ball;
    this.world.chaos?.onBallOut();
    if (this.practice) { this.shotInAir = false; return this.give(this.drill?.coach || this.humans[0]); }
    if (this.phase === 'throw') {
      if (this.shotInAir) return this.resolveMiss('Out of bounds!');
      return this.give(this.thrower);
    }
    // reset just inside the line, near where it left
    b.pos.set(clamp(b.pos.x || 0, -FIELD.halfW + 1, FIELD.halfW - 1), 1, clamp(b.pos.z || 0, FIELD.minZ + 1, FIELD.maxZ - 1));
    b.vel.x = b.vel.y = b.vel.z = 0;
    b.live = false; b.kind = 'loose'; b.age = 0; b.idle = 0;
    this.say('Ball out: reset inside the line');
  }

  // aim suggestion for a human when they start aiming
  suggestAim(p) {
    let target = null, y = 0.34, power = 0.55;
    if (this.phase === 'throw' && this.isAttacker(p)) target = { x: 0, z: 0 };
    else {
      let bd = 1e9;
      const view = this.world.viewYaw(p);
      for (const q of this.players) {
        if (q.team === p.team || q.out) continue;
        const s = Math.abs(angleDiff(view, Math.atan2(q.x - p.x, q.z - p.z))) * 8 + dist2D(p, q);
        if (s < bd) { bd = s; target = q; y = 0.95; }
      }
      power = 0.5;
    }
    if (!target) return null;
    const from = p.handPosition();
    return {
      yaw: Math.atan2(target.x - from.x, target.z - from.z),
      pitch: clamp(solvePitch(from, { x: target.x, y, z: target.z }, lerp(PHYS.minThrow, PHYS.maxThrow, power)), -0.35, 0.6)
    };
  }

  dispose() {
    for (const s of this.world.stones.list) this.world.scene.add(s.mesh);
    if (this.ball.holder) { this.world.scene.add(this.ball.mesh); this.ball.holder = null; }
    for (const p of this.players) p.dispose();
    this.players = [];
  }
}
