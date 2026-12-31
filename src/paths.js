// طريق العربيات حوالين الأقسام: شبكة مربعات متر في متر، والقسم اللي مش بداية ولا نهاية المشوار مقفول
// بيشتغل بس في الموديل اللي فيه أقسام مرسومة (zone). من غير رسم، فبيشتغل في الـ Worker وفي Node
const inPoly = (x, y, P) => { let r = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const yi = P[i + 1], yj = P[j + 1]; if (yi > y !== yj > y && x < (P[j] - P[i]) * (y - yi) / (yj - yi) + P[i]) r = !r; } return r; };
export class Grid {
  // Z = [{x, z, L, W, poly}] المركز والمقاس، وpoly بالنسبة للمركز. B = {W, L} المبنى ومركزه صفر
  constructor(Z, B) {
    let x0 = -B.W / 2, z0 = -B.L / 2, x1 = B.W / 2, z1 = B.L / 2; for (const q of Z) { x0 = Math.min(x0, q.x - q.L / 2); x1 = Math.max(x1, q.x + q.L / 2); z0 = Math.min(z0, q.z - q.W / 2); z1 = Math.max(z1, q.z + q.W / 2); }
    const c = this.c = Math.max(1, Math.sqrt((x1 - x0) * (z1 - z0) / 60000)); this.x0 = x0; this.z0 = z0; const nx = this.nx = Math.max(1, Math.ceil((x1 - x0) / c - 1e-6)), nz = this.nz = Math.max(1, Math.ceil((z1 - z0) / c - 1e-6)), g = this.g = new Int16Array(nx * nz);
    Z.forEach((q, i) => { const a = Math.max(0, Math.floor((q.x - q.L / 2 - x0) / c)), b = Math.min(nx - 1, Math.floor((q.x + q.L / 2 - x0) / c)), d = Math.max(0, Math.floor((q.z - q.W / 2 - z0) / c)), e = Math.min(nz - 1, Math.floor((q.z + q.W / 2 - z0) / c)); for (let y = d; y <= e; y++) for (let x = a; x <= b; x++) { const px = x0 + (x + .5) * c - q.x, pz = z0 + (y + .5) * c - q.z; if (Math.abs(px) <= q.L / 2 && Math.abs(pz) <= q.W / 2 && (!q.poly || inPoly(px, pz, q.poly))) g[y * nx + x] = i + 1; } });
    this.M = new Map(); this.miss = 0;
  }
  cell(p) { return Math.max(0, Math.min(this.nz - 1, Math.floor((p[1] - this.z0) / this.c))) * this.nx + Math.max(0, Math.min(this.nx - 1, Math.floor((p[0] - this.x0) / this.c))); }
  // أبعاد كل المربعات عن النقطة b، والمسموح: الممرات وقسم البداية وقسم النهاية
  from(b, za, zb) { const k = `${b}|${za}|${zb}`; let D = this.M.get(k); if (D) return D; const { nx, nz, g } = this, N = nx * nz; D = new Int32Array(N).fill(-1); const Q = new Int32Array(N); let h = 0, t = 0; D[b] = 0; Q[t++] = b; const put = (i, d) => { if (D[i] < 0) { const z = g[i]; if (!z || z === za || z === zb) { D[i] = d; Q[t++] = i; } } }; while (h < t) { const i = Q[h++], x = i % nx, d = D[i] + 1; if (x) put(i - 1, d); if (x < nx - 1) put(i + 1, d); if (i >= nx) put(i - nx, d); if (i < N - nx) put(i + nx, d); } if (this.M.size > 1500) this.M.clear(); this.M.set(k, D); return D; }
  // المسافة بالمتر، وnull لو مفيش طريق
  way(p, q) { const a = this.cell(p), b = this.cell(q); if (a === b) return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); const D = this.from(b, this.g[a], this.g[b])[a]; return D < 0 ? null : Math.max(D * this.c, Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1])); }
  dist(p, q) { const d = this.way(p, q); if (d == null) { this.miss++; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); } return d; }
  // نقط المشوار للرسم: أقل لفات ممكنة على نفس أقصر طريق
  path(p, q) { const a = this.cell(p), b = this.cell(q), { nx, c, x0, z0 } = this, D = a === b ? null : this.from(b, this.g[a], this.g[b]); if (!D || D[a] < 0) return [p, q]; const at = i => [x0 + (i % nx + .5) * c, z0 + (Math.floor(i / nx) + .5) * c], P = [p]; let i = a, s = 0; while (i !== b) { const ok = d => { const x = i % nx; if ((d === 1 && x === nx - 1) || (d === -1 && !x)) return false; const j = i + d; return j >= 0 && j < D.length && D[j] === D[i] - 1; }; if (!s || !ok(s)) { const n = [1, -1, nx, -nx].find(ok); if (n !== s) { if (s) P.push(at(i)); s = n; } } i += s; } P.push(q); return P; }
}
const cache = []; // الموديل الواحد بيتشغل كذا مرة بنفس الأماكن
export function gridOf(m) {
  const Z = m.nodes.filter(n => n.a === 'zone' && n.p.L > 0 && n.p.W > 0); if (!Z.length) return null; const B = m.nodes.find(n => n.a === 'bldg'), k = JSON.stringify([Z.map(n => [n.x, n.z, n.p.L, n.p.W, n.p.poly]), B && [B.p.L, B.p.W]]); let c = cache.find(q => q.k === k);
  if (!c) { c = { k, g: new Grid(Z.map(n => ({ x: n.x, z: n.z, L: n.p.L, W: n.p.W, poly: n.p.poly })), B ? { W: B.p.L, L: B.p.W } : { W: 1, L: 1 }) }; cache.unshift(c); if (cache.length > 12) cache.pop(); } return c.g;
}
// نقطة على المشوار بعد s متر
export function along(P, s) { for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], d = Math.hypot(dx, dz); if (s <= d || i === P.length - 1) { const f = d ? Math.min(1, s / d) : 1; return [P[i - 1][0] + dx * f, P[i - 1][1] + dz * f, dx, dz]; } s -= d; } return [...P[0], 1, 0]; }
export const plen = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
