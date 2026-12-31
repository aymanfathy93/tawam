// حركة المنتج على سير بيتراكم: مسافة وهو ماشي ومسافة وهو واقف، تسارع وتباطؤ، وتأخير بداية لكل قطعة بعد اللي قدامها
// حساب مباشر من غير خطوات زمن صغيرة: كل قطعة ليها خطة حركة، والسير بيتسأل عن أقرب حاجة هتحصل
export const hasX = p => ['ac', 'dc', 'rd'].some(k => p[k] > 0) || (p.gs > 0 && p.gs < (p.pitch || .7) - 1e-9);
// الوقت الضايع في كل وقفة لسير بيقف كله ويرجع يمشي
export const lagOf = (p, v) => (p.rd > 0 ? p.rd : 0) + (p.ac > 0 ? v / 2 / p.ac : 0) + (p.dc > 0 ? v / 2 / p.dc : 0);
const E = 1e-7;
// خطة: من مكان p0 بسرعة v0 لحد T بسرعة نهاية ve. تسارع، سرعة ثابتة، تباطؤ
export function plan(t0, p0, v0, T, ve, v, a, d) {
  const D = T - p0; if (D <= E) return { t0, p0: T, T, vp: 0, a, d, v0: 0, ve: 0, t1: 0, t2: 0, t3: 0, end: t0 };
  const ia = a === Infinity ? 0 : 1 / (2 * a), id = d === Infinity ? 0 : 1 / (2 * d); let vp = ia + id > 0 ? Math.sqrt((D + v0 * v0 * ia + ve * ve * id) / (ia + id)) : v; vp = Math.min(v, vp);
  if (vp < v0 - 1e-9) { const t3 = 2 * D / (v0 + ve); return { t0, p0, T, vp: v0, a, d: (v0 - ve) / t3, v0, ve, t1: 0, t2: 0, t3, end: t0 + t3 }; } // قريبة أوي: بتقف أسرع من تباطؤها
  const t1 = ia ? (vp - v0) / a : 0, t3 = id ? (vp - ve) / d : 0, d1 = (v0 + vp) / 2 * t1, d3 = (ve + vp) / 2 * t3, t2 = Math.max(0, D - d1 - d3) / vp; return { t0, p0, T, vp, a, d, v0, ve, t1, t2, t3, end: t0 + t1 + t2 + t3 };
}
export function at(s, t) {
  let x = t - s.t0; if (x <= 0) return [s.p0, s.v0]; if (t >= s.end) return [s.T, s.ve]; let p = s.p0; if (x < s.t1) return [p + s.v0 * x + s.a * x * x / 2, s.v0 + s.a * x]; p += (s.v0 + s.vp) / 2 * s.t1; x -= s.t1; if (x < s.t2) return [p + s.vp * x, s.vp]; p += s.vp * s.t2; x -= s.t2; return [Math.min(s.T, p + s.vp * x - s.d * x * x / 2), Math.max(0, s.vp - s.d * x)];
}
// امتى الخطة توصل للمكان x
function when(s, x) { if (x <= s.p0) return s.t0; if (x > s.T + E) return Infinity; let a = s.t0, b = s.end; const p1 = s.p0 + (s.v0 + s.vp) / 2 * s.t1; if (x >= p1 && x <= p1 + s.vp * s.t2) return s.t0 + s.t1 + (x - p1) / s.vp; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (at(s, m)[0] < x) a = m; else b = m; } return b; }
export class ConveyorX {
  constructor(p) { this.L = p.L || 1; this.v = p.v || .1; this.gm = p.pitch || .7; this.gs = p.gs > 0 ? Math.min(p.gs, this.gm) : this.gm; this.a = p.ac > 0 ? p.ac : Infinity; this.d = p.dc > 0 ? p.dc : Infinity; this.tau = Math.max(p.rd > 0 ? p.rd : 0, (this.gm - this.gs) / this.v); this.cap = Math.max(1, Math.floor(this.L / this.gs + 1e-6)); this.c = 0; this.I = []; this.W = []; }
  go(dt) { this.c += dt; let lim = Infinity; for (const o of this.I) { o.p = Math.min(at(o.s, this.c)[0], lim); lim = o.p - this.gs * .98; } const h = this.I[0]; if (h && !h.arr && h.stop == null && this.c >= h.s.end - 1e-6) { h.arr = true; h.p = this.L; } }
  // خطة القطعة: حرة لآخر السير، أو تقف ورا اللي قدامها لو اللي قدامها واقفة
  aim(i, v0) { const o = this.I[i], b = this.I[i - 1], stop = b && b.stop != null ? b.stop - this.gs : null; const [p, v1] = o.s ? at(o.s, this.c) : [0, this.v]; o.stop = stop; o.s = stop == null ? plan(this.c, p, v0 ?? v1, this.L, this.v, this.v, this.a, this.d) : plan(this.c, Math.min(p, stop), v0 ?? v1, stop, 0, this.v, this.a, this.d); }
  add(it) { this.I.push({ it, p: 0, s: null, stop: null, arr: false }); this.aim(this.I.length - 1); }
  still(o) { return o.stop != null && this.c >= o.s.end - 1e-6; }
  open() { const o = this.I[this.I.length - 1]; if (!o) return true; if (this.I.length >= this.cap) return false; const p = at(o.s, this.c)[0]; return p >= this.gm - 1e-6 || (this.still(o) && p >= this.gs - 1e-6); }
  // أول قطعة وصلت ومش لاقية مكان: اللي وراها بيقفوا وراها
  block() { const h = this.I[0]; if (h.stop != null) return; h.stop = this.L; h.s = plan(this.c, this.L, 0, this.L, 0, this.v, this.a, this.d); for (let i = 1; i < this.I.length; i++) if (this.I[i].stop == null) this.aim(i); }
  leave() { this.I.shift(); const n = this.I[0]; if (n && n.stop != null) this.W.push({ at: this.c + this.tau, o: n }); }
  wake() { let g = 0; while (g++ < 1e4) { let k = -1; for (let i = 0; i < this.W.length; i++) if (this.W[i].at <= this.c + 1e-8 && (k < 0 || this.W[i].at < this.W[k].at)) k = i; if (k < 0) return; const { o } = this.W.splice(k, 1)[0], i = this.I.indexOf(o); if (i < 0 || o.arr) continue; const was = o.stop; if (was == null) continue; const b = this.I[i - 1], now = b && b.stop != null ? b.stop - this.gs : null; if (now != null && now <= was + E) continue; this.aim(i); const n = this.I[i + 1]; if (n && n.stop != null) this.W.push({ at: this.c + this.tau, o: n }); } }
  // بعد قد إيه أقرب حاجة هتحصل
  next() { let t = Infinity; const h = this.I[0], z = this.I[this.I.length - 1]; if (h && h.stop == null) t = h.arr ? this.c : h.s.end; for (const w of this.W) t = Math.min(t, w.at); if (z && this.I.length < this.cap && !this.open()) { let f = when(z.s, this.gm); if (z.stop != null && z.stop >= this.gs - 1e-6) f = Math.min(f, z.s.end); t = Math.min(t, f); } return Math.max(0, t - this.c); }
}
