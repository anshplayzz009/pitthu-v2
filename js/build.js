// Procedural low-poly modelling. Many shapes merge into one vertex-coloured mesh,
// which keeps draw calls low on phones.
import { THREE } from './lib.js';

const col = new THREE.Color();
let sharedLit = null, sharedGlow = null;
export const litMaterial = () => sharedLit || (sharedLit = new THREE.MeshLambertMaterial({ vertexColors: true }));
export const glowMaterial = () => sharedGlow || (sharedGlow = new THREE.MeshBasicMaterial({ vertexColors: true }));

export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; }

  _vert(v, n, t) {
    let [x, y, z] = v, [a, b, d] = n;
    const { rx = 0, ry = 0, rz = 0 } = t;
    if (rz) { const c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c]; [a, b] = [a * c - b * s, a * s + b * c]; }
    if (rx) { const c = Math.cos(rx), s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c]; [b, d] = [b * c - d * s, b * s + d * c]; }
    if (ry) { const c = Math.cos(ry), s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c]; [a, d] = [a * c + d * s, -a * s + d * c]; }
    this.p.push(x + t.x, y + t.y, z + t.z);
    this.n.push(a, b, d);
    this.c.push(col.r, col.g, col.b);
  }

  tri(a, b, c, na, nb, nc, color, t = ORIGIN) {
    col.setHex(color);
    this._vert(a, na, t); this._vert(b, nb, t); this._vert(c, nc, t);
  }

  quad(a, b, c, d, n, color, t = ORIGIN) {
    this.tri(a, b, c, n, n, n, color, t);
    this.tri(a, c, d, n, n, n, color, t);
  }

  box(x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0) {
    const t = { x, y, z, rx, ry, rz }, a = w / 2, b = h / 2, c = d / 2;
    this.quad([a, -b, c], [a, -b, -c], [a, b, -c], [a, b, c], [1, 0, 0], color, t);
    this.quad([-a, -b, -c], [-a, -b, c], [-a, b, c], [-a, b, -c], [-1, 0, 0], color, t);
    this.quad([-a, b, c], [a, b, c], [a, b, -c], [-a, b, -c], [0, 1, 0], color, t);
    this.quad([-a, -b, -c], [a, -b, -c], [a, -b, c], [-a, -b, c], [0, -1, 0], color, t);
    this.quad([-a, -b, c], [a, -b, c], [a, b, c], [-a, b, c], [0, 0, 1], color, t);
    this.quad([a, -b, -c], [-a, -b, -c], [-a, b, -c], [a, b, -c], [0, 0, -1], color, t);
    return this;
  }

  // tapered cylinder centred on (x,y,z); sx/sz squash it into an oval
  cyl(x, y, z, rTop, rBot, h, color, seg = 8, { rx = 0, ry = 0, rz = 0, sx = 1, sz = 1 } = {}) {
    const t = { x, y, z, rx, ry, rz }, hh = h / 2, slope = (rBot - rTop) / h;
    const pt = (i, r, yy) => { const a = i / seg * Math.PI * 2; return [Math.sin(a) * r * sx, yy, Math.cos(a) * r * sz]; };
    const nm = i => { const a = i / seg * Math.PI * 2; const nx = Math.sin(a) / sx, nz = Math.cos(a) / sz; const l = Math.hypot(nx, slope, nz); return [nx / l, slope / l, nz / l]; };
    for (let i = 0; i < seg; i++) {
      const j = i + 1;
      const b0 = pt(i, rBot, -hh), b1 = pt(j, rBot, -hh), t0 = pt(i, rTop, hh), t1 = pt(j, rTop, hh);
      this.tri(b0, b1, t1, nm(i), nm(j), nm(j), color, t);
      this.tri(b0, t1, t0, nm(i), nm(j), nm(i), color, t);
      if (rTop > 0) this.tri([0, hh, 0], t0, t1, [0, 1, 0], [0, 1, 0], [0, 1, 0], color, t);
      if (rBot > 0) this.tri([0, -hh, 0], b1, b0, [0, -1, 0], [0, -1, 0], [0, -1, 0], color, t);
    }
    return this;
  }

  // ellipsoid; phiMax < PI makes a dome (used for hair and hills)
  ball(x, y, z, rx, ry, rz, color, seg = 10, phiMax = Math.PI, rot = {}) {
    const t = { x, y, z, ...rot }, stacks = Math.max(3, Math.round(seg * 0.6));
    const unit = (i, j) => { const ph = i / stacks * phiMax, th = j / seg * Math.PI * 2; return [Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)]; };
    const pos = u => [u[0] * rx, u[1] * ry, u[2] * rz];
    const nor = u => { const a = u[0] / rx, b = u[1] / ry, c = u[2] / rz, l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; };
    for (let i = 0; i < stacks; i++) {
      for (let j = 0; j < seg; j++) {
        const a = unit(i, j), b = unit(i + 1, j), c = unit(i + 1, j + 1), d = unit(i, j + 1);
        this.tri(pos(b), pos(c), pos(d), nor(b), nor(c), nor(d), color, t);
        this.tri(pos(b), pos(d), pos(a), nor(b), nor(d), nor(a), color, t);
      }
    }
    return this;
  }

  // flat ring on the ground (inner = 0 gives a disc)
  ring(x, y, z, inner, outer, color, seg = 24) {
    const t = { x, y, z }, up = [0, 1, 0];
    const pt = (i, r) => { const a = i / seg * Math.PI * 2; return [Math.sin(a) * r, 0, Math.cos(a) * r]; };
    for (let i = 0; i < seg; i++) {
      this.tri(pt(i, inner), pt(i, outer), pt(i + 1, outer), up, up, up, color, t);
      if (inner > 0) this.tri(pt(i, inner), pt(i + 1, outer), pt(i + 1, inner), up, up, up, color, t);
    }
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }

  mesh(material = litMaterial(), shadows = true) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.castShadow = shadows; m.receiveShadow = shadows;
    return m;
  }
}
const ORIGIN = { x: 0, y: 0, z: 0 };

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
