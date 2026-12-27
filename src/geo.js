// أدوات بناء المجسمات: كل عنصر بيتجمع في شبكة واحدة لكل نوع خامة عشان السرعة
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const MAT = {};
export function initMats() {
  const S = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  MAT.paint = S({ roughness: .42, metalness: .1, side: THREE.DoubleSide }); MAT.metal = S({ roughness: .26, metalness: .72, side: THREE.DoubleSide }); MAT.dull = S({ roughness: .85, metalness: .02 });
  MAT.gloss = S({ roughness: .14, metalness: .2 }); MAT.glass = S({ roughness: .08, metalness: .1, transparent: true, opacity: .26, depthWrite: false, side: THREE.DoubleSide });
  MAT.film = S({ roughness: .15, metalness: 0, transparent: true, opacity: .42, depthWrite: false }); MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  MAT.leaf = S({ roughness: .9, metalness: 0, side: THREE.DoubleSide }); MAT.floorpaint = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
const cache = {};
const base = (k, f) => cache[k] || (cache[k] = f().toNonIndexed ? strip(f()) : f());
function strip(g) { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }

export class Build {
  constructor() { this.P = {}; }
  put(cls, col, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const h = g.index ? g.toNonIndexed() : g.clone(); if (h.attributes.uv) h.deleteAttribute('uv'); E.set(rx, ry, rz); Q.setFromEuler(E); M4.compose(V.set(x, y, z), Q, O.set(sx, sy, sz)); h.applyMatrix4(M4);
    const n = h.attributes.position.count, a = new Float32Array(n * 3); C.set(col); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
    h.setAttribute('color', new THREE.BufferAttribute(a, 3)); (this.P[cls] || (this.P[cls] = [])).push(h); return this;
  }
  // x,z = المركز ، y = القاعدة
  box(cls, col, w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { return this.put(cls, col, base('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y + h / 2, z, rx, ry, rz, w, h, d); }
  rbox(cls, col, w, h, d, x = 0, y = 0, z = 0, r = .03, ry = 0) { const k = `rb${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}_${r}`; return this.put(cls, col, base(k, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1))), x, y + h / 2, z, 0, ry, 0); }
  // أسطوانة رأسية من y أو على محور x/z ومركزها النقطة
  cyl(cls, col, r, len, x = 0, y = 0, z = 0, ax = 'y', seg = 18, r2) { const g = base(`c${seg}_${r2 == null ? 1 : (r2 / r).toFixed(3)}`, () => new THREE.CylinderGeometry(r2 == null ? 1 : r2 / r, 1, 1, seg)); return ax === 'y' ? this.put(cls, col, g, x, y + len / 2, z, 0, 0, 0, r, len, r) : ax === 'x' ? this.put(cls, col, g, x, y, z, 0, 0, Math.PI / 2, r, len, r) : this.put(cls, col, g, x, y, z, Math.PI / 2, 0, 0, r, len, r); }
  tube(cls, col, r, h, x = 0, y = 0, z = 0, seg = 28, ax = 'y') { const g = base('tube' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg, 1, true)); this.put(cls, col, g, x, ax === 'y' ? y + h / 2 : y, z, ax === 'z' ? Math.PI / 2 : 0, 0, ax === 'x' ? Math.PI / 2 : 0, r, h, r); return this; }
  ring(cls, col, r, t, x = 0, y = 0, z = 0, ax = 'y') { const k = `t${(t / r).toFixed(3)}`; const g = base(k, () => new THREE.TorusGeometry(1, t / r, 8, 30)); return this.put(cls, col, g, x, y, z, ax === 'y' ? Math.PI / 2 : 0, ax === 'x' ? Math.PI / 2 : 0, 0, r, r, r); }
  sph(cls, col, r, x = 0, y = 0, z = 0) { return this.put(cls, col, base('s', () => new THREE.SphereGeometry(1, 16, 12)), x, y, z, 0, 0, 0, r, r, r); }
  // ماسورة بين نقطتين
  bar(cls, col, r, a, b, seg = 8) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize()), e = new THREE.Euler().setFromQuaternion(q); const m = A.add(D.multiplyScalar(.5)); return this.put(cls, col, base('c' + seg + '_1', () => new THREE.CylinderGeometry(1, 1, 1, seg)), m.x, m.y, m.z, e.x, e.y, e.z, r, L, r); }
  geos() { const o = {}; for (const k in this.P) if (this.P[k].length) { o[k] = mergeGeometries(this.P[k], false); this.P[k].forEach(g => g.dispose()); } return o; }
  mesh() { const g = new THREE.Group(), G = this.geos(); for (const k in G) { const m = new THREE.Mesh(G[k], MAT[k]); m.castShadow = k !== 'glass' && k !== 'floorpaint' && k !== 'glow' && k !== 'film'; m.receiveShadow = k !== 'floorpaint' && k !== 'glow'; if (k === 'glass' || k === 'film') m.renderOrder = 3; g.add(m); } return g; }
}
// كتابة على لوح (ملصق أو اسم)
const TX = {};
export function decal(txt, w, h, bg = '#ffffff', fg = '#1b2733', px = 256) {
  const k = [txt, w, h, bg, fg].join('|'); if (!TX[k]) { const c = document.createElement('canvas'); c.width = px; c.height = Math.max(16, Math.round(px * h / w)); const g = c.getContext('2d'); if (bg !== 'none') { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = c.height * .62; g.font = `700 ${s}px Alexandria, Arial`; const m = g.measureText(txt).width; if (m > c.width * .88) { s *= c.width * .88 / m; g.font = `700 ${s}px Alexandria, Arial`; } g.fillText(txt, c.width / 2, c.height / 2 + s * .04); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TX[k] = new THREE.MeshStandardMaterial({ map: t, roughness: .6, transparent: bg === 'none', polygonOffset: true, polygonOffsetFactor: -1 }); }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), TX[k]);
}
export function canvasTex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export { THREE };
