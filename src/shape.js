// أشكال المستخدم: قراءة STL و OBJ و GLB، تصغير الشبكة، وتركيب شكل من مكعبات وأسطوانات. البيانات بس، والرسم من Build
import * as THREE from 'three'; import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; import { Build } from './geo.js';
export const TRI = 8000; // أكبر عدد مثلثات بيتحفظ، عشان الحجم وسرعة الرسم
export const HEX = /^#[0-9a-f]{6}$/i;
const REG = new Map(); // الأشكال المعروفة: رقم الشكل ← بياناته
export const getShape = id => REG.get(id) || null, putShape = (id, s) => { REG.set(id, s); }, allShapes = () => [...REG];
export const newId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- الملفات: كل واحد بيرجع مصفوفة مثلثات x,y,z ---------- */
const bad = c => { throw Object.assign(new Error(c), { code: c }); };
export function readStl(buf) {
  const v = new DataView(buf), n = buf.byteLength >= 84 ? v.getUint32(80, true) : 0;
  if (n && buf.byteLength >= 84 + n * 50 && buf.byteLength < 84 + n * 50 + 4096) { if (n > 4e6) bad('big'); const P = new Float32Array(n * 9); let o = 84; for (let i = 0; i < n; i++, o += 50) for (let k = 0; k < 9; k++) P[i * 9 + k] = v.getFloat32(o + 12 + k * 4, true); return P; }
  const P = [], re = /vertex\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([-+\d.eE]+)/g, s = new TextDecoder().decode(buf); if (!/^\s*solid/i.test(s)) bad('read'); let m; while ((m = re.exec(s))) P.push(+m[1], +m[2], +m[3]); return new Float32Array(P.slice(0, P.length - P.length % 9));
}
export function readObj(s) {
  const V = [], P = []; for (const l of s.split(/\r?\n/)) { const a = l.trim().split(/\s+/); if (a[0] === 'v') V.push([+a[1], +a[2], +a[3]]); else if (a[0] === 'f') { const F = a.slice(1).map(x => { const i = parseInt(x, 10); return V[i < 0 ? V.length + i : i - 1]; }).filter(Boolean); for (let i = 1; i + 1 < F.length; i++) P.push(...F[0], ...F[i], ...F[i + 1]); } if (P.length > 3.6e7) bad('big'); } return new Float32Array(P);
}
export function readGlb(buf) {
  const v = new DataView(buf); if (buf.byteLength < 20 || v.getUint32(0, true) !== 0x46546c67) bad('read'); if (v.getUint32(4, true) !== 2) bad('read'); let o = 12, J = null, B = null; while (o + 8 <= buf.byteLength) { const n = v.getUint32(o, true), k = v.getUint32(o + 4, true); if (k === 0x4e4f534a) J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o + 8, n))); else if (k === 0x4e4942 && !B) B = [o + 8, n]; o += 8 + n; }
  if (!J) bad('read'); if ((J.extensionsRequired || []).some(x => /draco|meshopt|quantization/i.test(x))) bad('packed');
  const acc = i => { const a = J.accessors[i], w = J.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], [sz, g] = { 5120: [1, 'getInt8'], 5121: [1, 'getUint8'], 5122: [2, 'getInt16'], 5123: [2, 'getUint16'], 5125: [4, 'getUint32'], 5126: [4, 'getFloat32'] }[a.componentType], st = w.byteStride || sz * n, b = B[0] + (w.byteOffset || 0) + (a.byteOffset || 0), R = new Float64Array(a.count * n); if (w.buffer) bad('read'); for (let q = 0; q < a.count; q++) for (let k = 0; k < n; k++) R[q * n + k] = v[g](b + q * st + k * sz, true); return R; };
  const P = [], e = new THREE.Vector3(), walk = (i, M, d) => { const n = J.nodes[i]; if (!n || d > 60) return; const m = new THREE.Matrix4(); if (n.matrix) m.fromArray(n.matrix); else m.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1]))); m.premultiply(M); if (n.mesh != null) for (const p of J.meshes[n.mesh].primitives) { if (p.attributes.POSITION == null || (p.mode != null && p.mode !== 4)) continue; const A = acc(p.attributes.POSITION), I = p.indices != null ? acc(p.indices) : null, c = I ? I.length : A.length / 3; if (P.length + c * 3 > 3.6e7) bad('big'); for (let q = 0; q < c - c % 3; q++) { const k = I ? I[q] : q; e.set(A[k * 3], A[k * 3 + 1], A[k * 3 + 2]).applyMatrix4(m); P.push(e.x, e.y, e.z); } } for (const c of n.children || []) walk(c, m, d + 1); };
  const sc = (J.scenes || [])[J.scene || 0]; for (const i of sc ? sc.nodes : J.nodes.map((_, i) => i)) walk(i, new THREE.Matrix4(), 0); return new Float32Array(P);
}
// ملف ← مثلثات واتجاه فوق المعتاد والوحدة المتوقعة (متر لكل وحدة)
export async function readFile3d(f) {
  if (f.size > 6e7) bad('big'); const x = (/\.([a-z0-9]+)$/i.exec(f.name) || [])[1] || '', k = x.toLowerCase(); let P, up = 'z', unit = .001; if (k === 'stl') P = readStl(await f.arrayBuffer()); else if (k === 'obj') { P = readObj(await f.text()); up = 'y'; } else if (k === 'glb') { P = readGlb(await f.arrayBuffer()); up = 'y'; unit = 1; } else bad(/^(step|stp|iges|igs|sldprt|sldasm|dwg|ipt|x_t|3ds|fbx|gltf|skp)$/.test(k) ? 'cad' : 'type');
  if (P.length < 9 || P.some(v => !isFinite(v))) bad('empty'); if (k === 'obj') { const s = Math.max(...ext(P).s); unit = s > 60 ? .001 : 1; } return { P, up, unit };
}
const ext = P => { const a = [1 / 0, 1 / 0, 1 / 0], b = [-1 / 0, -1 / 0, -1 / 0]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < a[k]) a[k] = P[i]; if (P[i] > b[k]) b[k] = P[i]; } return { a, b, s: [0, 1, 2].map(k => b[k] - a[k]) }; };
// لف الشكل: y فوق، وtr ربع لفة حوالين الرأسي
export function turn(P, up, tr = 0) { const R = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { let x = P[i], y = P[i + 1], z = P[i + 2]; if (up === 'z') [y, z] = [z, -y]; else if (up === 'x') [x, y] = [-y, x]; for (let k = 0; k < tr % 4; k++) [x, z] = [z, -x]; R[i] = x; R[i + 1] = y; R[i + 2] = z; } return R; }
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, un = s => { const x = atob(s), u = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) u[i] = x.charCodeAt(i); return u; };
// شبكة مضغوطة: نقط مش متكررة على مقياس 0..65535 لكل محور. لو المثلثات كتير بنقرب النقط من بعض لحد ما توصل للحد
export function pack(P, max = TRI) {
  const { a, s } = ext(P), S = s.map(v => v || 1e-9), lim = Math.max(...S), n0 = P.length / 9, N = P.length / 3, q = (i, k) => Math.round((P[i * 3 + k] - a[k]) / S[k] * 65535);
  // النقط المتكررة الأول
  const id = new Map(), V = [], vi = new Uint32Array(N); for (let i = 0; i < N; i++) { const x = q(i, 0), y = q(i, 1), z = q(i, 2), key = x * 4294967296 + y * 65536 + z; let j = id.get(key); if (j == null) { j = V.length / 3; id.set(key, j); V.push(x, y, z); } vi[i] = j; } id.clear(); const nv = V.length / 3;
  const make = g => { // g خلية على أطول ضلع، ومكان الخلية متوسط نقطها عشان الأسطح المدورة تفضل ناعمة
    let M = vi, W = V; if (g) { const c = S.map(v => Math.max(1, g * v / lim)), cell = new Map(), sum = [], mp = new Uint32Array(nv); for (let i = 0; i < nv; i++) { const h = [0, 1, 2].map(k => Math.min(Math.ceil(c[k]) - 1, Math.floor(V[i * 3 + k] / 65536 * c[k]))), key = h[0] * 1048576 * 1024 + h[1] * 65536 + h[2]; let j = cell.get(key); if (j == null) { j = sum.length; cell.set(key, j); sum.push([0, 0, 0, 0]); } const o = sum[j]; for (let k = 0; k < 3; k++) o[k] += V[i * 3 + k]; o[3]++; mp[i] = j; } W = sum.flatMap(o => [0, 1, 2].map(k => Math.round(o[k] / o[3]))); M = mp; }
    const I = [], seen = g ? new Set() : null; for (let i = 0; i < N; i += 3) { const [x, y, z] = g ? [M[vi[i]], M[vi[i + 1]], M[vi[i + 2]]] : [vi[i], vi[i + 1], vi[i + 2]]; if (x === y || y === z || x === z) continue; if (seen) { const L = Math.min(x, y, z), H = Math.max(x, y, z), k = L * 4294967296 + (x + y + z - L - H) * 65536 + H; if (seen.has(k)) continue; seen.add(k); } I.push(x, y, z); } return { V: W, I };
  };
  let out = make(0); const fits = o => o.I.length / 3 <= max && o.V.length / 3 < 65536; if (!fits(out)) { let lo = 4, hi = 512; out = make(lo); for (let k = 0; k < 8; k++) { const g = Math.round((lo + hi) / 2), o = make(g); if (fits(o)) { lo = g; out = o; } else hi = g; } }
  if (!out.I.length) bad('empty'); return { q: b64(new Uint8Array(new Uint16Array(out.V).buffer)), i: b64(new Uint8Array(new Uint16Array(out.I).buffer)), n: out.I.length / 3, n0 };
}
export const sizeOf = P => ext(P).s;

/* ---------- الرسم ---------- */
function meshGeo(s) {
  const V = new Uint16Array(un(s.q).buffer), I = new Uint16Array(un(s.i).buffer), p = new Float32Array(I.length * 3); for (let k = 0; k < I.length; k++) { const j = I[k] * 3; p[k * 3] = V[j] / 65535 - .5; p[k * 3 + 1] = V[j + 1] / 65535; p[k * 3 + 2] = V[j + 2] / 65535 - .5; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g;
}
const MG = new WeakMap();
// الشكل بمقاسه [طول، ارتفاع، عرض] بالمتر، ولون بديل لو مطلوب
export function draw3(b, s, sz = s.sz, col) {
  if (s.k === 'mesh') { let g = MG.get(s); if (!g) MG.set(s, g = meshGeo(s)); const h = g.clone(); h.scale(sz[0], sz[1], sz[2]); const c = toCreasedNormals(h, .8); b.put('paint', col || s.c, c); return b; }
  const [w, h, d] = partsBox(s.P), kx = sz[0] / w.s, ky = sz[1] / h.s, kz = sz[2] / d.s, T = new THREE.Matrix4().makeScale(kx, ky, kz).multiply(new THREE.Matrix4().makeTranslation(-w.m, -h.a, -d.m));
  for (const p of s.P) { const g = p.s === 'cyl' ? new THREE.CylinderGeometry(.5, .5, 1, 28).toNonIndexed() : new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); g.applyMatrix4(partM(p)); g.applyMatrix4(T); g.computeVertexNormals(); b.put('paint', col || p.c, p.s === 'cyl' ? toCreasedNormals(g, .7) : g); } return b;
}
// مكان الجزء: x,z وسطه، وy أول ارتفاعه. الأسطوانة: w قطرها وh طولها، وax محورها
function partM(p) { const M = new THREE.Matrix4(), R = new THREE.Matrix4(), cy = p.s === 'cyl' ? [p.w, p.h, p.w] : [p.w, p.h, p.d], ax = p.s === 'cyl' ? p.ax : 'y', hi = ax === 'y' ? p.h : p.w; M.makeTranslation(p.x, p.y + hi / 2, p.z).multiply(R.makeRotationY(-(p.r || 0) * Math.PI / 180)); if (ax === 'x') M.multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)); if (ax === 'z') M.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)); return M.multiply(new THREE.Matrix4().makeScale(...cy)); }
export function partsBox(P) { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const p of P) { const M = partM(p); if (p.s === 'cyl') for (let i = 0; i < 28; i++) for (const y of [-.5, .5]) b.expandByPoint(v.set(Math.cos(i * Math.PI / 14) / 2, y, Math.sin(i * Math.PI / 14) / 2).applyMatrix4(M)); else for (const x of [-.5, .5]) for (const y of [-.5, .5]) for (const z of [-.5, .5]) b.expandByPoint(v.set(x, y, z).applyMatrix4(M)); } return ['x', 'y', 'z'].map(k => ({ a: b.min[k], s: Math.max(.001, b.max[k] - b.min[k]), m: (b.min[k] + b.max[k]) / 2 })); }
// العنصر في المصنع: ماكينة أو أي عنصر بشكل المستخدم
export function shapeLook(p) {
  const s = getShape(p.shape), b = new Build(); if (!s) { b.box('paint', '#b9c3c8', 1, 1, 1); return { g: b.mesh(), dims: [1, 1, 1], hold: [[0, 1, 0]], beacon: [.4, 1, .4] }; } draw3(b, s); const [w, h, d] = s.sz, top = h <= 1.35;
  return { g: b.mesh(), dims: [w, d, h], hold: [[0, top ? h : .02, top ? 0 : d / 2 + .5]], inside: !top, beacon: [w / 2 - .08, h, -d / 2 + .08], flat: h < .08 ? .08 : undefined };
}

/* ---------- مراجعة بيانات جاية من ملف محفوظ ---------- */
const n0 = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b;
export function okShape(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.sz) || s.sz.length !== 3 || !s.sz.every(v => n0(v, .0005, 200))) return null; const o = { n: String(s.n || '').replace(/[<>"]/g, '').slice(0, 60), u: ['mac', 'mat', 'dec'].includes(s.u) ? s.u : 'dec', sz: s.sz.map(Number), c: HEX.test(s.c) ? s.c : '#8fa3b1', k: s.k };
  if (s.k === 'mesh') { if (typeof s.q !== 'string' || typeof s.i !== 'string' || s.q.length > 600000 || s.i.length > 200000) return null; try { const V = un(s.q), I = new Uint16Array(un(s.i).buffer); if (V.length % 6 || I.length % 3 || !I.length || I.some(x => x * 6 + 5 >= V.length)) return null; } catch { return null; } return { ...o, q: s.q, i: s.i }; }
  if (s.k !== 'parts' || !Array.isArray(s.P) || !s.P.length) return null; o.P = s.P.slice(0, 60).filter(p => p && ['x', 'y', 'z'].every(k => n0(p[k], -200, 200)) && ['w', 'h', 'd'].every(k => n0(p[k], .001, 200))).map(p => ({ s: p.s === 'cyl' ? 'cyl' : 'box', x: p.x, y: p.y, z: p.z, w: p.w, h: p.h, d: p.d, r: n0(p.r, -360, 360) ? p.r : 0, ax: ['x', 'z'].includes(p.ax) ? p.ax : 'y', c: HEX.test(p.c) ? p.c : '#8fa3b1' })); return o.P.length ? o : null;
}
