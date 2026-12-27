// Pooled particles (dust, confetti) drawn with one instanced mesh each.
import { THREE } from './lib.js';
import { Builder } from './build.js';
import { rand } from './physics.js';

class Pool {
  constructor(scene, geo, mat, size) {
    this.mesh = new THREE.InstancedMesh(geo, mat, size);
    this.mesh.frustumCulled = false;
    this.items = Array.from({ length: size }, () => ({ life: 0, max: 1, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 0, spin: 0, a: 0 }));
    this.cursor = 0;
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    this.dummy.scale.set(0, 0, 0); this.dummy.updateMatrix();
    for (let i = 0; i < size; i++) { this.mesh.setMatrixAt(i, this.dummy.matrix); this.mesh.setColorAt(i, this.color.setHex(0xffffff)); }
    scene.add(this.mesh);
    this.scene = scene;
    this.active = false;
  }
  add(o, color) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.items.length;
    Object.assign(this.items[i], o, { max: o.life });
    this.mesh.setColorAt(i, this.color.setHex(color));
    this.mesh.instanceColor.needsUpdate = true;
    this.active = true;
  }
  update(dt, grow) {
    if (!this.active) return;
    let alive = false;
    const d = this.dummy;
    this.items.forEach((p, i) => {
      let k = 0;
      if (p.life > 0) {
        p.life -= dt; alive = true;
        p.vy -= p.g * dt;
        const drag = Math.pow(0.15, dt);
        p.vx *= drag; p.vz *= drag;
        p.x += p.vx * dt; p.y = Math.max(0.03, p.y + p.vy * dt); p.z += p.vz * dt;
        p.a += p.spin * dt;
        const t = 1 - Math.max(0, p.life) / p.max;
        k = p.life <= 0 ? 0 : p.s * (grow ? (0.4 + t * 1.1) * (1 - t * t) : 1);
      }
      d.position.set(p.x, p.y, p.z); d.rotation.set(p.a, p.a * 0.7, 0); d.scale.set(k, k, k);
      d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.active = alive;
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose?.(); }
}

export class Effects {
  constructor(scene, quality) {
    this.density = quality === 'low' ? 0.4 : quality === 'medium' ? 0.75 : 1;
    this.dust = new Pool(scene, new Builder().ball(0, 0, 0, 1, 1, 1, 0xffffff, 6).geometry(),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.34, depthWrite: false }), Math.round(90 * this.density));
    this.confetti = new Pool(scene, new Builder().box(0, 0, 0, 1, 0.14, 0.6, 0xffffff).geometry(),
      new THREE.MeshBasicMaterial(), Math.round(220 * this.density));
    this.dustColor = 0xd8b98a;
  }
  puff(x, y, z, n = 6, spread = 1.2, size = 0.12) {
    n = Math.ceil(n * this.density);
    for (let i = 0; i < n; i++) {
      this.dust.add({ x: x + rand(-0.1, 0.1), y: y + rand(0.02, 0.1), z: z + rand(-0.1, 0.1),
        vx: rand(-spread, spread), vy: rand(0.2, 0.9), vz: rand(-spread, spread), s: size * rand(0.6, 1.3), life: rand(0.35, 0.8), g: 0.6, spin: 0 }, this.dustColor);
    }
  }
  burst(x, y, z, color = 0xffffff, n = 14) {
    for (let i = 0; i < Math.ceil(n * this.density); i++) {
      this.confetti.add({ x, y, z, vx: rand(-3, 3), vy: rand(1, 4), vz: rand(-3, 3), s: 0.09, life: rand(0.3, 0.7), g: 9, spin: rand(-9, 9) }, color);
    }
  }
  celebrate(x, z, colors) {
    for (let i = 0; i < this.confetti.items.length; i++) {
      this.confetti.add({ x: x + rand(-5, 5), y: rand(3, 7), z: z + rand(-5, 5), vx: rand(-1, 1), vy: rand(-0.3, 1.5), vz: rand(-1, 1),
        s: 0.13, life: rand(2.5, 5), g: 0.8, spin: rand(-6, 6) }, colors[i % colors.length]);
    }
  }
  update(dt) { this.dust.update(dt, true); this.confetti.update(dt, false); }
  dispose() { this.dust.dispose(); this.confetti.dispose(); }
}
