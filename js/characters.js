// Stylised children built from layered low-poly parts, with a procedural animation rig.
import { THREE } from './lib.js';
import { Builder, canvasTexture, litMaterial } from './build.js';
import { damp, angleDiff } from './physics.js';

const shade = (hex, k) => {
  const r = Math.min(255, (hex >> 16 & 255) * k), g = Math.min(255, (hex >> 8 & 255) * k), b = Math.min(255, (hex & 255) * k);
  return (r << 16) | (g << 8) | b | 0;
};

let shadowMat = null;

export function createCharacter(def, outfit, teamColor) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const scale = def.height;
  body.scale.set(scale, scale, scale);

  const skin = def.skin, legs = def.legs, shirt = outfit === 'vest' ? shade(teamColor, 1.1) : teamColor;
  const kurta = outfit === 'kurta';

  const bone = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const hips = bone(body, 0, 0.87, 0);
  const torso = bone(hips, 0, 0.02, 0);
  const head = bone(torso, 0, 0.55, 0);
  const armL = bone(torso, 0.25, 0.45, 0), armR = bone(torso, -0.25, 0.45, 0);
  const foreL = bone(armL, 0, -0.28, 0), foreR = bone(armR, 0, -0.28, 0);
  const legL = bone(hips, 0.1, -0.02, 0), legR = bone(hips, -0.1, -0.02, 0);
  const shinL = bone(legL, 0, -0.41, 0), shinR = bone(legR, 0, -0.41, 0);

  // pelvis
  let b = new Builder();
  b.cyl(0, 0, 0, 0.165, 0.15, 0.17, legs, 10, { sz: 0.72 });
  b.cyl(0, 0.085, 0, 0.167, 0.167, 0.04, shade(legs, 0.6), 10, { sz: 0.72 });
  hips.add(b.mesh());

  // torso
  b = new Builder();
  b.cyl(0, 0.27, 0, 0.205, 0.158, 0.46, shirt, 10, { sz: 0.68 });
  b.ball(0, 0.47, 0, 0.215, 0.08, 0.135, shirt, 10);
  b.cyl(0, 0.54, 0, 0.055, 0.065, 0.09, skin, 8);
  if (outfit === 'jersey') {
    b.box(0, 0.33, 0.137, 0.3, 0.045, 0.012, 0xffffff);
    b.box(0, 0.33, -0.135, 0.3, 0.045, 0.012, 0xffffff);
    b.box(0, 0.22, -0.128, 0.07, 0.12, 0.012, 0xffffff);
    b.cyl(0, 0.505, 0, 0.075, 0.085, 0.025, 0xffffff, 10);
  } else if (outfit === 'tshirt') {
    b.cyl(0, 0.505, 0, 0.075, 0.085, 0.025, shade(shirt, 0.6), 10);
    b.ball(0.07, 0.31, 0.12, 0.05, 0.05, 0.02, 0xfff1c1, 8);
  } else if (kurta) {
    b.cyl(0, -0.04, 0, 0.17, 0.215, 0.26, shirt, 10, { sz: 0.72 });
    b.cyl(0, -0.165, 0, 0.216, 0.22, 0.03, 0xfbe7b5, 10, { sz: 0.72 });
    b.box(0, 0.33, 0.135, 0.045, 0.26, 0.015, 0xfbe7b5);
    for (let i = 0; i < 3; i++) b.ball(0, 0.4 - i * 0.07, 0.146, 0.012, 0.012, 0.008, 0x6b4226, 6);
  } else if (outfit === 'vest') {
    b.ball(0.19, 0.46, 0, 0.065, 0.065, 0.065, skin, 8);
    b.ball(-0.19, 0.46, 0, 0.065, 0.065, 0.065, skin, 8);
    b.box(0, 0.14, 0, 0.34, 0.04, 0.245, 0x222831);
  } else {
    b.box(0, 0.3, 0.14, 0.085, 0.5, 0.016, 0xffcf33, 0, 0, 0.62);
    b.box(0, 0.3, -0.138, 0.085, 0.5, 0.016, 0xffcf33, 0, 0, -0.62);
    b.ball(-0.09, 0.38, 0.15, 0.035, 0.035, 0.012, 0xffffff, 8);
  }
  torso.add(b.mesh());

  // head with face
  b = new Builder();
  b.ball(0, 0.18, 0, 0.158, 0.175, 0.155, skin, 14);
  for (const s of [-1, 1]) {
    b.ball(s * 0.156, 0.17, 0, 0.028, 0.042, 0.022, skin, 6);
    b.ball(s * 0.056, 0.195, 0.137, 0.032, 0.027, 0.018, 0xffffff, 8);
    b.ball(s * 0.053, 0.193, 0.153, 0.016, 0.018, 0.008, 0x1a100c, 8);
    b.box(s * 0.058, 0.238, 0.145, 0.062, 0.014, 0.014, def.hairColor, 0, 0, s * -0.08);
  }
  b.ball(0, 0.15, 0.157, 0.022, 0.032, 0.022, shade(skin, 0.92), 6);
  b.box(0, 0.093, 0.141, 0.06, 0.013, 0.012, 0x7a2f2a);
  const hc = def.hairColor;
  const cap = (k = 1, tilt = -0.35) => b.ball(0, 0.195, -0.008, 0.168 * k, 0.175 * k, 0.168 * k, hc, 12, 1.5, { rx: tilt });
  if (def.hair === 'short') { cap(); b.box(0.03, 0.34, 0.07, 0.16, 0.035, 0.09, hc, 0, 0.3, -0.15); }
  if (def.hair === 'spiky') {
    cap();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      b.cyl(Math.sin(a) * 0.085, 0.345, Math.cos(a) * 0.08 - 0.01, 0, 0.042, 0.1, hc, 5, { rx: Math.cos(a) * 0.55, rz: -Math.sin(a) * 0.55 });
    }
    b.cyl(0, 0.375, 0, 0, 0.05, 0.11, hc, 5);
  }
  if (def.hair === 'ponytail') {
    cap(1.02, -0.45);
    b.ball(0, 0.27, -0.18, 0.055, 0.055, 0.055, 0xff5c8a, 8);
    b.cyl(0, 0.16, -0.235, 0.055, 0.015, 0.23, hc, 8, { rx: 0.45 });
  }
  if (def.hair === 'braid') {
    cap(1.03, -0.45);
    for (let i = 0; i < 5; i++) b.ball(0, 0.13 - i * 0.075, -0.16 - i * 0.006, 0.055 - i * 0.006, 0.048, 0.045, hc, 7);
    b.ball(0, -0.24, -0.19, 0.03, 0.022, 0.03, 0xffb000, 6);
    b.ball(0, 0.262, 0.135, 0.012, 0.012, 0.008, 0xd62828, 6);
  }
  if (def.hair === 'patka') {
    b.ball(0, 0.205, -0.005, 0.172, 0.18, 0.172, teamColor, 12, 1.55, { rx: -0.25 });
    b.ball(0, 0.395, 0.02, 0.06, 0.055, 0.06, teamColor, 8);
  }
  if (def.hair === 'cap') {
    cap(0.99, -0.5);
    b.ball(0, 0.225, 0, 0.176, 0.16, 0.176, shade(teamColor, 0.75), 12, 1.4, { rx: -0.12 });
    b.box(0, 0.268, 0.19, 0.17, 0.018, 0.11, shade(teamColor, 0.75), 0, 0.12);
  }
  head.add(b.mesh());

  const sleeve = outfit === 'vest' ? skin : shirt;
  for (const [arm, fore] of [[armL, foreL], [armR, foreR]]) {
    b = new Builder();
    b.cyl(0, -0.075, 0, 0.068, 0.057, 0.17, sleeve, 8);
    b.cyl(0, -0.215, 0, 0.048, 0.043, 0.13, kurta ? shirt : skin, 8);
    b.ball(0, -0.28, 0, 0.045, 0.045, 0.045, kurta ? shirt : skin, 8);
    arm.add(b.mesh());
    b = new Builder();
    b.cyl(0, -0.11, 0, 0.043, 0.034, 0.22, skin, 8);
    b.cyl(0, -0.19, 0, 0.041, 0.041, 0.045, arm === armL ? 0xffffff : teamColor, 8);
    b.ball(0, -0.265, 0.008, 0.042, 0.055, 0.035, skin, 8);
    b.ball(arm === armL ? -0.03 : 0.03, -0.25, 0.03, 0.017, 0.032, 0.017, skin, 6);
    fore.add(b.mesh());
  }
  for (const [leg, shin] of [[legL, shinL], [legR, shinR]]) {
    b = new Builder();
    b.cyl(0, -0.15, 0, 0.09, 0.075, 0.3, legs, 8);
    b.cyl(0, -0.35, 0, 0.064, 0.056, 0.14, kurta ? legs : skin, 8);
    leg.add(b.mesh());
    b = new Builder();
    b.ball(0, 0, 0, 0.056, 0.056, 0.056, kurta ? legs : skin, 8);
    b.cyl(0, -0.17, 0, 0.056, 0.042, 0.34, kurta ? legs : skin, 8);
    if (!kurta) b.cyl(0, -0.31, 0, 0.048, 0.046, 0.09, 0xf5f5f5, 8);
    b.ball(0, -0.385, 0.04, 0.068, 0.058, 0.13, def.shoe, 10);
    b.box(0, -0.43, 0.04, 0.12, 0.025, 0.24, 0xe8e2d0);
    b.box(0, -0.35, 0.085, 0.07, 0.012, 0.012, 0x333333);
    shin.add(b.mesh());
  }

  const hand = new THREE.Group(); hand.position.set(0, -0.3, 0.06); foreR.add(hand);
  const carry = new THREE.Group(); carry.position.set(0, 0.2, 0.34); torso.add(carry);

  // soft contact shadow
  if (!shadowMat) shadowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.28, depthWrite: false });
  const blob = new Builder().ring(0, 0.012, 0, 0, 0.34, 0x000000, 16).mesh(shadowMat, false);
  root.add(blob);

  // status ring + "you" arrow
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.9, depthWrite: false });
  const ring = new Builder().ring(0, 0.025, 0, 0.42, 0.52, 0xffffff, 28).mesh(ringMat, false);
  ring.visible = false; root.add(ring);
  const arrow = new Builder().cyl(0, 2.42, 0, 0.13, 0, 0.2, 0xffe14a, 4).mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false);
  arrow.visible = false; root.add(arrow);

  // name label
  let labelKey = '';
  const labelMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
  const label = new THREE.Sprite(labelMat);
  label.position.set(0, 2.12, 0); label.scale.set(1.15, 0.29, 1); root.add(label);
  function setLabel(name, status, color) {
    const key = name + status + color;
    if (key === labelKey) return;
    labelKey = key;
    labelMat.map?.dispose();
    labelMat.map = canvasTexture(256, 64, g => {
      g.fillStyle = 'rgba(15,18,28,0.72)';
      g.beginPath(); g.roundRect?.(14, 6, 228, 50, 25); if (!g.roundRect) g.rect(14, 6, 228, 50); g.fill();
      g.fillStyle = '#' + color.toString(16).padStart(6, '0');
      g.beginPath(); g.arc(42, 31, 12, 0, 7); g.fill();
      g.fillStyle = status === 'OUT' ? '#aab' : '#fff';
      g.font = 'bold 27px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(status ? `${name} · ${status}` : name, 142, 32, 180);
    });
    labelMat.needsUpdate = true;
  }

  // ---------- animation ----------
  const pose = {}, target = {};
  const KEYS = ['lift', 'leanX', 'leanZ', 'torsoX', 'torsoY', 'headX', 'headY', 'aLx', 'aLz', 'aRx', 'aRz', 'fL', 'fR', 'lLx', 'lRx', 'sL', 'sR'];
  for (const k of KEYS) pose[k] = 0;
  let phase = Math.random() * 6, time = Math.random() * 10, lastStep = 0, lastYaw = 0;

  // s: { speed, moved, action, actionT, aiming, carrying, out, dodging, yaw, headYaw, onStep }
  function animate(dt, s) {
    time += dt;
    for (const k of KEYS) target[k] = 0;
    target.aLz = 0.1; target.aRz = -0.1; target.fL = -0.18; target.fR = -0.18;
    const sp = s.speed;
    if (sp > 0.25) {
      // the stride advances with distance travelled, so feet do not skate
      const stride = sp > 3 ? 2.3 : 1.45;
      phase += s.moved / stride * Math.PI * 2;
      const run = Math.min(1, Math.max(0, (sp - 2) / 3));
      const sw = 0.45 + run * 0.5, c = Math.sin(phase), c2 = Math.cos(phase);
      target.lLx = c * sw; target.lRx = -c * sw;
      target.sL = Math.max(0, c2) * (0.7 + run * 1.1) + 0.05;
      target.sR = Math.max(0, -c2) * (0.7 + run * 1.1) + 0.05;
      target.aLx = -c * sw * 0.9; target.aRx = c * sw * 0.9;
      target.fL = -0.35 - run * 0.95; target.fR = -0.35 - run * 0.95;
      target.torsoX = 0.05 + run * 0.18 + (sp > 5.2 ? 0.14 : 0);
      target.torsoY = c * 0.1;
      target.lift = Math.abs(c2) * (0.025 + run * 0.045) - 0.02;
      const step = Math.floor(phase / Math.PI);
      if (step !== lastStep) { lastStep = step; s.onStep?.(run); }
    } else {
      const br = Math.sin(time * 2.1);
      target.torsoX = 0.02 + br * 0.012;
      target.aLz = 0.11 + br * 0.015; target.aRz = -0.11 - br * 0.015;
      target.headY = Math.sin(time * 0.53) * 0.25;
      target.lift = br * 0.004;
    }
    // turning lean
    const turn = angleDiff(lastYaw, s.yaw) / Math.max(dt, 0.001);
    lastYaw = s.yaw;
    target.leanZ = Math.max(-0.16, Math.min(0.16, -turn * sp * 0.006));

    if (s.carrying === 'stone') {
      target.aLx = -0.85; target.aRx = -0.85; target.fL = -0.8; target.fR = -0.8; target.aLz = 0.02; target.aRz = -0.02;
    } else if (s.carrying === 'ball' && !s.aiming) {
      target.aRx = -0.35; target.fR = -1.1;
    }
    if (s.aiming) {
      const k = s.power || 0;
      target.torsoY = -0.45 - k * 0.35; target.aRx = -1.5 + k * 2.1; target.aRz = -0.55; target.fR = -1.6 - k * 0.3;
      target.aLx = -1.45; target.fL = -0.25; target.headY = 0.35;
      if (sp < 0.3) { target.lLx = -0.3; target.lRx = 0.28; target.sL = 0.2; }
    }
    const t = s.actionT;
    switch (s.action) {
      case 'throw':
        if (t < 0.12) { target.aRx = -2.9; target.fR = -0.9; target.torsoY = -0.5; }
        else { target.aRx = -0.7; target.fR = -0.15; target.torsoY = 0.55; target.torsoX = 0.35; }
        target.aLx = 0.4; target.lLx = -0.45; target.lRx = 0.35; target.sL = 0.35;
        break;
      case 'pickup': case 'place':
        target.lift = -0.32; target.torsoX = 0.85; target.headX = -0.35;
        target.lLx = -1.2; target.lRx = -0.6; target.sL = 1.7; target.sR = 1.6;
        target.aRx = -1.15; target.fR = -0.2; target.aLx = -1.0; target.fL = -0.2;
        break;
      case 'dodge':
        target.lift = -0.35; target.torsoX = 0.55; target.leanZ = 0.4 * (s.dodgeSide || 1);
        target.lLx = -1.0; target.lRx = 0.35; target.sL = 1.5; target.sR = 0.9;
        target.aLz = 1.1; target.aRz = -1.1; target.fL = -0.7; target.fR = -0.7;
        break;
      case 'celebrate': {
        const j = Math.abs(Math.sin(time * 7));
        target.lift = j * 0.22; target.aLz = 2.55; target.aRz = -2.55; target.fL = -0.4 - j * 0.3; target.fR = -0.4 - j * 0.3;
        target.headX = -0.2; target.sL = (1 - j) * 0.6; target.sR = (1 - j) * 0.6; target.lLx = -(1 - j) * 0.3; target.lRx = -(1 - j) * 0.3;
        break;
      }
      case 'tagged':
        target.leanX = -0.32; target.aLz = 1.5; target.aRz = -1.5; target.fL = -0.9; target.fR = -0.9; target.headX = -0.35; target.sL = 0.4; target.sR = 0.4;
        break;
      case 'fall':
        if (t < s.duration - 0.35) {
          target.leanX = -1.38; target.aLz = 1.7; target.aRz = -1.7; target.lLx = -0.5; target.lRx = -0.15; target.sL = 0.7; target.sR = 0.2; target.headX = 0.45;
        } else { target.lift = -0.3; target.torsoX = 0.5; target.sL = 1.1; target.sR = 1.1; target.lLx = -0.8; target.lRx = -0.8; }
        break;
      case 'mummy':
        target.aRz = -1.3; target.aRx = -0.6; target.fR = -2.3; target.headY = Math.sin(time * 5) * 0.6; target.headX = 0.2; target.aLz = 0.5; target.fL = -1.2;
        break;
      case 'sad':
        target.headX = 0.45; target.torsoX = 0.2; target.aLz = 0.05; target.aRz = -0.05;
        break;
    }
    if (s.out && sp < 0.25 && !s.action) { target.headX = 0.3; target.aLx = 0.15; target.aRx = 0.15; }

    const k = damp(s.action === 'throw' ? 28 : s.action === 'dodge' ? 22 : 14, dt);
    for (const key of KEYS) pose[key] += (target[key] - pose[key]) * k;
    hips.position.y = 0.87 + pose.lift;
    body.rotation.x = pose.leanX; body.rotation.z = pose.leanZ;
    torso.rotation.set(pose.torsoX, pose.torsoY, 0);
    head.rotation.set(pose.headX, pose.headY - pose.torsoY * 0.7, 0);
    armL.rotation.set(pose.aLx, 0, pose.aLz); armR.rotation.set(pose.aRx, 0, pose.aRz);
    foreL.rotation.x = pose.fL; foreR.rotation.x = pose.fR;
    legL.rotation.x = pose.lLx; legR.rotation.x = pose.lRx;
    shinL.rotation.x = pose.sL; shinR.rotation.x = pose.sR;
    arrow.position.y = Math.sin(time * 4) * 0.06;
  }

  function dispose() {
    root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    labelMat.map?.dispose(); labelMat.dispose(); ringMat.dispose();
  }

  return { root, hand, carry, ring, ringMat, arrow, label, setLabel, animate, dispose, material: litMaterial };
}
