// Owns the renderer and the world, runs the frame loop and connects input to the match.
import { THREE } from './lib.js';
import { buildEnvironment } from './environments.js';
import { StoneSet } from './stones.js';
import { Ball } from './ball.js';
import { Effects } from './effects.js';
import { CameraRig } from './camera.js';
import { Controls } from './controls.js';
import { MobileControls } from './mobile-controls.js';
import { Match } from './match.js';
import { Chaos } from './chaos.js';
import { Player } from './player.js';
import { UI } from './ui.js';
import { Audio3 } from './audio.js';
import { Save } from './save.js';
import { Builder } from './build.js';
import { FIELD, PHYS, CHARACTERS, RIVALS, COLORS, DEFAULT_RULES, HOME_TEAM, MAPS } from './config.js';
import { stepBall, throwVelocity, clamp, rand, angleDiff } from './physics.js';

export const isTouch = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
const DPR = { low: 1, medium: 1.5, high: 2 };
const POWER_LOCKS = [null, 0.3, 0.45, 0.6, 0.8];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    const quality = Save.data.settings.quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x886644, 1.7);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.3);
    const cam = this.sun.shadow.camera;
    cam.left = -17; cam.right = 17; cam.top = 19; cam.bottom = -19; cam.near = 1; cam.far = 60;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.hemi, this.sun);
    this.rig = new CameraRig(1);
    this.audio = Audio3;
    this.state = 'menu';
    this.match = null;
    this.extras = [];
    this.time = 0; this.slowT = 0;
    this.stones = new StoneSet(this.scene);
    this.ball = new Ball(this.scene, Save.data.character.ball);
    this.effects = new Effects(this.scene, quality);

    // aim guide dots
    const dotGeo = new Builder().ball(0, 0, 0, 0.045, 0.045, 0.045, 0xffffff, 6).geometry();
    this.dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false });
    this.dots = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(dotGeo, this.dotMat); m.visible = false; this.scene.add(m); return m; });

    this.ui = new UI(this);
    this.controls = new Controls(canvas, {
      isPlaying: () => this.state === 'playing',
      pause: () => this.pause(),
      skip: () => this.skipCine()
    });
    this.mobile = new MobileControls(this.controls, { skip: () => this.skipCine() });

    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.pause(); this.audio.suspend(); }
      else { this.audio.resume(); this.last = performance.now(); }
    });
    this.applySettings();
    this.showMenu();
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  get aimAssist() { return Save.data.settings.aimAssist; }
  get obstacles() { return this.chaos ? this.chaos.obstacles : this.env.obstacles; }
  get world() { return this; }

  // ---------- setup ----------
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.rig.camera.aspect = w / h;
    this.rig.camera.updateProjectionMatrix();
    this.checkRotate();
  }

  applySettings() {
    const s = Save.data.settings;
    const qualityChanged = this.quality !== s.quality;
    this.quality = s.quality;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, DPR[s.quality] || 1.5));
    this.renderer.shadowMap.enabled = s.quality !== 'low';
    this.sun.castShadow = s.quality !== 'low';
    const size = s.quality === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.audio.volumes();
    this.mobile?.apply();
    if (qualityChanged && this.env) {
      this.effects.dispose(); this.effects = new Effects(this.scene, s.quality);
      this.loadMap(this.mapId, this.timeOverride, true);
      this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    }
    this.resize();
  }

  loadMap(id, time = 'auto', force = false) {
    if (!force && this.env && id === this.mapId && time === this.timeOverride) return;
    if (this.env) { this.scene.remove(this.env.group); this.env.dispose(); }
    this.mapId = id; this.timeOverride = time;
    const env = this.env = buildEnvironment(id, Save.data.settings.quality, time);
    this.scene.add(env.group);
    const sky = env.sky;
    this.scene.background = new THREE.Color().setHex(sky.low);
    this.scene.fog = new THREE.Fog(sky.low, 34, 100);
    this.sun.color.setHex(sky.sun); this.sun.intensity = sky.sunI;
    this.sun.position.set(...sky.dir).multiplyScalar(2);
    this.hemi.color.setHex(sky.hemi); this.hemi.groundColor.setHex(sky.soil); this.hemi.intensity = sky.hemiI;
  }

  // ---------- menu scene ----------
  clearExtras() {
    for (const p of this.extras) p.dispose();
    this.extras = []; this.preview = null;
  }

  showMenu() {
    this.endMatch();
    this.state = 'menu';
    this.menuView = 'menu';
    this.loadMap(this.menuMap || 'village');
    this.stones.reset();
    this.scene.add(this.ball.mesh); this.ball.holder = null;
    this.ball.pos.set(0.78, PHYS.ballRadius, 0.45);
    this.clearExtras();
    const home = COLORS.find(c => c.id === Save.data.character.color).hex;
    const spots = [[-4.5, -7, 0.4], [-2.6, -8, -0.2], [2.4, -7.5, -0.9], [4.6, -6, -1.4]];
    spots.forEach(([x, z, yaw], i) => {
      const p = new Player(this.scene, { def: CHARACTERS[(i + 1) % CHARACTERS.length], outfit: i < 2 ? 'jersey' : 'tshirt', color: i < 2 ? home : RIVALS[1].color, name: '', team: 0, index: i });
      p.reset(x, z, yaw);
      p.char.label.visible = false;
      this.extras.push(p);
    });
    this.ui.show('main');
    this.mobile.show(false);
    this.checkRotate();
  }

  showPreview() {
    this.menuView = 'preview';
    const c = Save.data.character;
    if (this.preview) { this.extras.splice(this.extras.indexOf(this.preview), 1); this.preview.dispose(); }
    const def = CHARACTERS.find(d => d.id === c.id) || CHARACTERS[0];
    const color = COLORS.find(k => k.id === c.color).hex;
    const p = this.preview = new Player(this.scene, { def, outfit: c.outfit, color, name: def.name, team: 0 });
    p.reset(innerWidth > innerHeight ? 1.15 : 0, 2.6, -0.25);
    p.char.label.visible = false;
    this.extras.push(p);
    if (this.ball.mesh.parent !== this.scene) this.scene.add(this.ball.mesh);
    this.ball.dispose();
    this.ball = new Ball(this.scene, c.ball);
    this.ball.pos.set(0.78, PHYS.ballRadius, 0.45);
  }

  hidePreview() {
    this.menuView = 'menu';
    if (this.preview) { this.extras.splice(this.extras.indexOf(this.preview), 1); this.preview.dispose(); this.preview = null; }
  }

  updateMenuScene(dt) {
    const t = this.time;
    this.extras.forEach((p, i) => {
      let speed = 0, action = null, actionT = 0, moved = 0;
      if (p === this.preview) {
        p.char.root.rotation.y = -0.25 + Math.sin(t * 0.6) * 0.5;
      } else if (i === 0) { speed = 3; moved = speed * dt; }           // jogging on the spot, warming up
      else if (i === 2 && t % 6 < 1.6) action = 'celebrate';
      else if (i === 3 && t % 4 < 0.8) { action = 'pickup'; actionT = t % 4; }
      p.char.animate(dt, { speed, moved, action, actionT, aiming: i === 1 && p !== this.preview && t % 5 < 2, power: 0.5, carrying: null, yaw: p.char.root.rotation.y });
    });
  }

  // ---------- match ----------
  buildConfig(opts) {
    const mine = Save.data.character;
    const rival = RIVALS.find(r => r.id === opts.rivalId) || RIVALS[0];
    const rules = { ...DEFAULT_RULES, ...opts.rules };
    const homeColor = COLORS.find(c => c.id === (opts.homeColor || mine.color)).hex;
    let awayColor = opts.awayColor ? COLORS.find(c => c.id === opts.awayColor).hex : rival.color;
    if (awayColor === homeColor) awayColor = homeColor === COLORS[1].hex ? COLORS[2].hex : COLORS[1].hex;
    const chosen = CHARACTERS.find(c => c.id === mine.id) || CHARACTERS[0];
    const mates = [chosen, ...CHARACTERS.filter(c => c !== chosen)];
    const home = {
      name: HOME_TEAM.name, color: homeColor, style: {},
      members: mates.map((def, i) => ({ def, name: def.name, outfit: i === 0 ? mine.outfit : 'jersey' }))
    };
    const look = ['tshirt', 'kurta', 'vest', 'jersey', 'champion'][RIVALS.indexOf(rival)];
    const away = {
      name: rival.name, color: awayColor, style: rival.mod,
      members: rival.names.map((name, i) => ({ def: CHARACTERS[(i + 3) % CHARACTERS.length], name, outfit: look }))
    };
    return { ...opts, mode: opts.mode, rules, sides: [home, away], twoPlayer: opts.twoPlayer || null };
  }

  start(opts) {
    this.endMatch();
    this.clearExtras();
    this.lastOpts = opts;
    this.loadMap(opts.map || 'village', opts.time || 'auto');
    this.menuMap = this.mapId;
    this.ball.dispose();
    this.ball = new Ball(this.scene, Save.data.character.ball);
    const cfg = this.buildConfig(opts);
    this.state = 'playing';
    this.ui.show(null);
    this.match = new Match(this, cfg);
    this.chaos = new Chaos(this, this.match, cfg.mode === 'practice' ? 'off' : cfg.rules.chaos);
    this.controls.clear();
    this.controls.twoPlayer = !!cfg.twoPlayer;
    this.ui.startHUD(this.match);
    this.touchOn = isTouch();
    this.mobile.show(this.touchOn);
    this.aimWanted = [false, false];
    if (this.touchOn) {
      // best effort: full screen and landscape where the browser allows it
      Promise.resolve(document.documentElement.requestFullscreen?.())
        .then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
    }
    if (this.match.practice) this.match.startRound();
    else this.introShot();
    this.checkRotate();
  }

  endMatch() {
    if (this.chaos) { this.chaos.dispose(); this.chaos = null; }
    if (this.match) { this.match.dispose(); this.match = null; }
    this.stones.reset();
    this.rig.stopCine();
    this.slowT = 0;
    this.dots.forEach(d => d.visible = false);
    this.ui?.endHUD();
    this.controls?.releasePointer();
    this.controls?.clear();
  }

  restart() { this.start(this.lastOpts); }

  // practice-mode button: switch the neighbourhood chaos on or off
  toggleChaos() {
    const on = this.chaos.level === 'off';
    this.chaos.clearRound();
    this.chaos.level = on ? 'masala' : 'off';
    this.chaos.startRound();
    return on;
  }

  onMatchEnd(match) {
    const s = match.stats, won = match.winner === 0;
    let xp = s.stones[0] / 7 * 10 + s.rebuilds[0] * 40 + s.tags[0] * 8 + s.humanHits * 12 + s.helps * 4 + s.placed * 5 + (won ? 100 : 20);
    const before = Save.level;
    const data = Save.data;
    data.stats.matches++;
    if (won) data.stats.wins++;
    data.stats.rebuilds += s.rebuilds[0]; data.stats.tags += s.tags[0]; data.stats.knockdowns += s.stones[0] / 7;
    let champion = false;
    if (match.cfg.mode === 'tournament' && won && !data.beaten.includes(match.cfg.rivalId)) {
      data.beaten.push(match.cfg.rivalId);
      if (data.beaten.length === RIVALS.length) { champion = true; data.stats.tournaments++; xp += 200; }
    }
    xp = Math.round(xp);
    data.xp += xp;
    Save.write();
    this.state = 'ended';
    this.mobile.show(false);
    this.controls.releasePointer();
    this.ui.showEnd(match, { xp, levelUp: Save.level > before ? Save.level : 0, champion, won });
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.mobile.show(false);
    this.controls.clear();
    this.controls.releasePointer();
    this.ui.show('pause');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.ui.show(null);
    this.mobile.show(this.touchOn);
    this.last = performance.now();
    this.checkRotate();
  }

  checkRotate() {
    if (!this.ui) return;
    const need = this.state === 'playing' && isTouch() && innerHeight > innerWidth && !this.portraitOk;
    this.ui.rotate(need);
    this.rotateBlocked = need;
  }

  skipCine() {
    const cine = this.rig.cine;
    if (!cine) return false;
    this.slowT = 0;
    this.rig.skip();
    return cine.consume;
  }

  cyclePower() {
    const i = (POWER_LOCKS.indexOf(this.match.lockedPower) + 1) % POWER_LOCKS.length;
    this.match.lockedPower = POWER_LOCKS[i];
    return this.match.lockedPower;
  }

  // ---------- camera moments ----------
  focusPlayer() {
    const m = this.match, you = m.humans[0];
    if (!you.out) return you;
    return m.players.find(p => p.team === you.team && !p.out) || you;
  }

  viewYaw(p) { return p.human === 0 && !this.controls.twoPlayer ? this.rig.yaw : p.yaw; }

  startShot() { this.rig.stopCine(); if (this.match) this.rig.snapBehind(this.match.humans[0]); }

  introShot() {
    const m = this.match, tz = FIELD.throwZ - 0.4;
    m.intro();
    this.ui.introCard(m);
    this.rig.play([
      { from: [4, 11, 17], to: [1.5, 7, 12.5], look: [0, 0, -1], dur: 2.0 },
      { from: [3.8, 2.8, 4.6], to: [1.5, 1.4, 2.0], look: [0, 0.35, 0], dur: 2.0 },
      { from: [-9.5, 4, 3], to: [-7, 3, 1], look: [0, 0.8, 2], lookTo: [0, 0.8, 1], dur: 2.6 },
      { from: [2.6, 1.0, tz - 1.6], to: [1.8, 0.5, tz - 1.0], look: [0.9, 0.15, tz], dur: 1.4, fov: 42 }
    ], () => { this.ui.introCard(null); m.startRound(); });
  }

  knockdownShot() {
    this.slowT = 1.1;
    this.rig.play([{ from: [3.6, 1.7, 2.6], to: [3.0, 2.3, 3.4], look: [0, 0.3, 0], dur: 1.1 }],
      () => { this.slowT = 0; this.rig.snapBehind(this.focusPlayer()); }, false);
  }

  finalStoneShot() {
    this.rig.play([{ from: [2.8, 1.4, 2.4], to: [-2.6, 2.1, 2.8], look: [0, 0.45, 0], dur: 2.1 }],
      () => this.rig.snapBehind(this.match.humans[0]), false);
  }

  victoryShot(done) {
    this.rig.play([
      { from: [6, 3.4, 11], to: [0.5, 2.4, 9.6], look: [0, 1, 3.6], dur: 2.6 },
      { from: [0.5, 2.4, 9.6], to: [-4.6, 1.8, 7.4], look: [0, 1, 3.6], dur: 2.6 }
    ], done);
  }

  // ---------- input ----------
  applyInput(dt) {
    const m = this.match;
    const input = this.controls.read(dt);
    const sens = Save.data.settings.sensitivity;
    const overview = this.controls.twoPlayer;
    const cine = !!this.rig.cine;
    const main = m.humans[0];

    if (!overview && !cine) {
      const { dx, dy } = input.look;
      if (main.aiming) {
        this.rig.rotate(dx * 0.6, 0, sens);
        main.aimPitch = clamp(main.aimPitch - dy * 0.0022 * sens, -0.35, 0.65);
      } else this.rig.rotate(dx, dy, sens);
      this.lookIdle = (dx || dy) ? 0 : (this.lookIdle || 0) + dt;
    }

    m.humans.forEach((p, i) => {
      const inp = i === 0 ? input.p1 : input.p2, it = p.intent;
      if (m.phase === 'intro') {
        const h = m.homeSpot(p), dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz);
        it.mx = d > 0.3 ? dx / d : 0; it.mz = d > 0.3 ? dz / d : 0;
        return;
      }
      if (p.out) {
        const w = m.waitingSpot(p), dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
        it.mx = d > 0.25 ? dx / d * 0.5 : 0; it.mz = d > 0.25 ? dz / d * 0.5 : 0; it.throwHeld = false;
        return;
      }
      if (m.phase === 'roundEnd' || m.phase === 'matchEnd' || cine && m.phase !== 'rebuild') {
        it.mx = it.mz = 0; it.throwHeld = false; it.aim = false;
        if (m.phase === 'roundEnd' && m.lastWinner === p.team && !p.action) p.play('celebrate', 2);
        return;
      }
      const wants = (inp.throwHeld || inp.aim) && m.canThrow(p);
      if (wants && !this.aimWanted[i]) {
        const s = m.suggestAim(p);
        if (s) {
          p.aimPitch = s.pitch;
          p.aimYaw = this.aimAssist ? s.yaw + rand(-0.045, 0.045) : this.viewYaw(p);
          if (!overview && this.aimAssist) this.rig.yaw = p.aimYaw;
        }
      }
      this.aimWanted[i] = wants;

      const yaw = overview ? Math.PI : this.rig.yaw;
      let x = inp.moveX, y = inp.moveY;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      if (overview && wants) {
        p.aimYaw -= x * 1.3 * dt;
        p.aimPitch = clamp(p.aimPitch + y * 0.6 * dt, -0.35, 0.65);
        x = y = 0;
      } else if (!overview) p.aimYaw = this.rig.yaw;
      it.mx = Math.sin(yaw) * y - Math.cos(yaw) * x;
      it.mz = Math.cos(yaw) * y + Math.sin(yaw) * x;
      it.sprint = inp.sprint;
      it.aim = inp.aim;
      it.throwHeld = inp.throwHeld;
      it.faceYaw = null;
      if (inp.interact) it.interact = true;
      if (inp.dodge) it.dodge = true;
      if (inp.pass) it.pass = true;
    });
    this.rig.autoTurn = this.touchOn && input.p1.moveY > 0.65 && this.lookIdle > 1.5;
  }

  updateGuide() {
    const m = this.match, p = m.humans.find(h => h.aiming);
    if (!p) { this.dots.forEach(d => d.visible = false); this.ui.crosshair(null); return; }
    const from = p.handPosition();
    const pos = { ...from }, vel = throwVelocity(p.aimYaw, p.aimPitch, p.charging ? p.power : (m.lockedPower ?? 0.55));
    let used = 0, hot = false;
    const top = this.stones.topY;
    for (let i = 1; i <= 110; i++) {
      const bounced = stepBall(pos, vel, 1 / 60, this.obstacles);
      if (top > 0 && Math.hypot(pos.x, pos.z) < 0.56 && pos.y < top + PHYS.ballRadius) { hot = m.phase === 'throw'; break; }
      if (m.players.some(q => q.team !== p.team && !q.out && Math.hypot(pos.x - q.x, pos.z - q.z) < 0.5 && pos.y < q.height)) { hot = m.phase === 'rebuild'; break; }
      if (bounced || pos.y <= PHYS.ballRadius + 0.001) break;
      if (i % 4 === 0 && used < this.dots.length) {
        const d = this.dots[used++];
        d.visible = true; d.position.set(pos.x, pos.y, pos.z); d.scale.setScalar(1 - used * 0.025);
      }
    }
    for (let i = used; i < this.dots.length; i++) this.dots[i].visible = false;
    this.dotMat.color.setHex(hot ? 0x6dff8f : 0xffffff);
    const v = this._proj || (this._proj = new THREE.Vector3());
    v.set(pos.x, pos.y, pos.z).project(this.rig.camera);
    this.ui.crosshair(v.z < 1 ? { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, hot } : null);
  }

  // ---------- loop ----------
  step(dt) {
    const m = this.match;
    this.applyInput(dt);
    let sdt = dt;
    if (this.slowT > 0) { this.slowT -= dt; sdt = dt * 0.4; }
    m.update(sdt);
    if (this.state !== 'playing') return;
    this.chaos?.update(sdt);
    for (const p of m.players) p.update(sdt, this);
    for (let i = 0; i < m.players.length; i++) for (let j = i + 1; j < m.players.length; j++) m.players[i].separate(m.players[j]);
    for (const p of m.players) p.char.root.position.set(p.x, 0, p.z);
    this.scene.updateMatrixWorld();
    const events = this.ball.update(sdt, this.obstacles, () => m.ballCollisions());
    for (const e of events) {
      if (e.type === 'bounce') {
        this.audio.play('bounce', Math.min(1, e.speed / 7));
        if (e.speed > 2) this.effects.puff(this.ball.pos.x, 0, this.ball.pos.z, 4, 0.7, 0.1);
      } else if (e.type === 'out') m.ballOut();
    }
    this.stones.update(sdt, this.obstacles, (p, speed) => {
      if (speed > 1.6) this.effects.puff(p.x, 0, p.z, 5, 0.9, 0.12);
    });
    for (const p of m.players) p.updateMarkers(this.ball, this.rig.camera.position);
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    const elapsed = (now - this.last) / 1000;
    // on Low, cap at 30 frames a second to save battery and heat
    if (Save.data.settings.quality === 'low' && elapsed < 1 / 31) return;
    this.last = now;
    const dt = Math.min(0.05, Math.max(0, elapsed));
    const frozen = this.state === 'paused' || this.rotateBlocked;
    if (!frozen) {
      this.time += dt;
      this.env.update(dt);
      this.effects.update(dt);
      this.audio.update(dt);
      if (this.state === 'menu') { this.updateMenuScene(dt); this.stones.update(dt, this.obstacles); }
      if (this.state === 'playing' && this.match) {
        // fixed upper step keeps physics stable on slow phones
        const n = dt > 1 / 45 ? 2 : 1;
        for (let i = 0; i < n && this.state === 'playing'; i++) this.step(dt / n);
      }
      if (this.state === 'ended' && this.match) {
        for (const p of this.match.players) { p.update(dt, this); p.updateMarkers(this.ball, this.rig.camera.position); }
        this.match.update(dt);
      }
      const m = this.match;
      const overview = m && this.controls.twoPlayer && this.state !== 'ended';
      this.rig.update(dt, {
        player: m ? this.focusPlayer() : null,
        obstacles: this.env.obstacles,
        ball: m ? (this.ball.holder || this.ball.pos) : null,
        mode: this.state === 'menu' ? this.menuView : this.state === 'ended' ? 'result' : overview ? 'overview' : 'follow'
      });
      if (this.state === 'playing' && m) {
        this.updateGuide();
        this.ui.updateHUD(m, dt);
      }
    }
    this.renderer.render(this.scene, this.rig.camera);
  }
}
