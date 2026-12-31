// محرك محاكاة الأحداث المتقطعة: مستقل تماما عن الرسم، بيشتغل في المتصفح وفي Worker وفي Node
// Discrete-event simulation engine. Time unit = second. No DOM, no drawing.
import { gridOf } from './paths.js';
import { ConveyorX, hasX, lagOf } from './belt.js';

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307179586 * r());

// توزيعات الزمن: رقم ثابت أو {d:'normal',m,cv} أو {d:'tri',a,m,b} أو {d:'exp',m} أو {d:'uni',a,b} أو {d:'emp',v:[...]}
export function draw(x, r) {
  if (x == null) return 0;
  if (typeof x === 'number') return x;
  switch (x.d) {
    case 'normal': return Math.max(x.m * 0.2, x.m * (1 + (x.cv || 0) * gauss(r)));
    case 'tri': { const u = r(), w = x.b - x.a; if (w <= 0) return x.m; const c = (x.m - x.a) / w; return u < c ? x.a + Math.sqrt(u * w * (x.m - x.a)) : x.b - Math.sqrt((1 - u) * w * (x.b - x.m)); }
    case 'exp': return -Math.log(1 - r()) * x.m;
    case 'uni': return x.a + r() * (x.b - x.a);
    case 'emp': return x.v[Math.floor(r() * x.v.length)];
    default: return x.m || 0;
  }
}
export function mean(x) {
  if (x == null) return 0;
  if (typeof x === 'number') return x;
  switch (x.d) {
    case 'tri': return (x.a + x.m + x.b) / 3;
    case 'uni': return (x.a + x.b) / 2;
    case 'emp': return x.v.reduce((a, b) => a + b, 0) / x.v.length;
    default: return x.m || 0;
  }
}
export function scaleDist(x, k) {
  if (x == null) return x;
  if (typeof x === 'number') return x * k;
  const o = { ...x };
  for (const f of ['m', 'a', 'b']) if (o[f] != null) o[f] *= k;
  if (o.v) o.v = o.v.map(z => z * k);
  return o;
}

class Heap {
  constructor() { this.h = []; this.n = 0; }
  push(e) { const h = this.h; let i = h.length; h.push(e); while (i) { const p = (i - 1) >> 1; if (h[p].t < e.t || (h[p].t === e.t && h[p].s < e.s)) break; h[i] = h[p]; i = p; } h[i] = e; }
  pop() { const h = this.h, top = h[0], e = h.pop(), n = h.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; const d = c + 1; if (d < n && (h[d].t < h[c].t || (h[d].t === h[c].t && h[d].s < h[c].s))) c = d; if (e.t < h[c].t || (e.t === h[c].t && e.s < h[c].s)) break; h[i] = h[c]; i = c; } h[i] = e; } return top; }
}

const DAY = 86400;

/* ---------- تحويل الموديل المرسوم لعقد بسيطة ---------- */
// الخط اللي عليه محطات بيتفرد لأجزاء سير وبينها محطات
// خط الشرائح: المنتج ثابت على السير إلا لو المستخدم اختار إنه يتراكم
export const rigid = n => n.k === 'line' && (n.p.acc != null ? n.p.acc === false : n.a === 'lineSlat');
// مواصفات السير الزيادة، ومش بتتكتب لو فاضية
const xOf = p => { const o = {}; for (const k of ['gs', 'ac', 'dc', 'rd']) if (p[k] > 0) o[k] = p[k]; return o; };
export function compile(model) {
  const N = [], L = [], map = {};
  for (const n of model.nodes) {
    const p = n.p || {};
    if (n.k === 'line') {
      const st = (p.stations || []).slice().sort((a, b) => a.pos - b.pos), pitch = p.pitch || 1;
      if (rigid(n) && st.length) {
        const bid = `${n.id}/c0`, ids = st.map((_, i) => `${n.id}/s${i}`);
        N.push({ id: bid, k: 'conveyor', rigid: true, own: n.id, name: n.name, cal: p.cal, p: { L: p.L, v: p.v, pitch, acc: false, ...xOf(p) }, ends: st.map(s => s.pos), seg: [0, p.L] });
        st.forEach((s, i) => N.push({ id: ids[i], k: 'station', belt: bid, own: n.id, ix: i, name: s.name, cal: p.cal, x: n.x, z: n.z, p: { ...s, servers: 1 }, pos: s.pos }));
        map[n.id] = { in: bid, out: bid, st: ids }; continue;
      }
      let prev = 0, last = null; const ids = [];
      st.forEach((s, i) => {
        const c = { id: `${n.id}/c${i}`, k: 'conveyor', own: n.id, name: n.name, cal: p.cal, p: { L: Math.max(s.pos - prev - pitch, pitch), v: p.v, pitch, acc: true, ...xOf(p) }, seg: [prev, s.pos - pitch] };
        const w = { id: `${n.id}/s${i}`, k: 'station', own: n.id, ix: i, name: s.name, cal: p.cal, x: n.x, z: n.z, p: { ...s, index: pitch / (p.v || 1), servers: 1 }, pos: s.pos };
        N.push(c, w); if (last) L.push({ a: last, b: c.id }); L.push({ a: c.id, b: w.id, main: true }); last = w.id; ids.push(w.id); prev = s.pos;
      });
      const e = { id: `${n.id}/c${st.length}`, k: 'conveyor', own: n.id, name: n.name, cal: p.cal, p: { L: Math.max(p.L - prev, pitch), v: p.v, pitch, acc: true, ...xOf(p) }, seg: [prev, p.L] };
      N.push(e); if (last) L.push({ a: last, b: e.id });
      map[n.id] = { in: st.length ? `${n.id}/c0` : e.id, out: e.id, st: ids };
    } else {
      N.push({ id: n.id, k: n.k, name: n.name, cal: p.cal, x: n.x, z: n.z, p });
      map[n.id] = { in: n.id, out: n.id, st: [] };
    }
  }
  for (const l of model.links) {
    const A = map[l.a], B = map[l.b]; if (!A || !B) continue;
    L.push({ id: l.id, a: l.sa != null && A.st[l.sa] ? A.st[l.sa] : A.out, b: l.st != null && B.st[l.st] ? B.st[l.st] : B.in, qty: l.qty || 1, w: l.w, cap: l.cap, role: l.role, types: l.types, via: l.via, min: l.min, par: l.par, dist: l.dist, main: l.main, ua: l.a, ub: l.b });
  }
  return { N, L, map };
}

/* ---------- المحاكاة ---------- */
export class Sim {
  constructor(model, seed = 1) {
    this.model = model; this.t = 0; this.seq = 0; this.H = new Heap(); this.r = rng(seed); this.q = []; this.iid = 0; this.events = 0; this.t0 = 0;
    const { N, L, map } = compile(model); this.map = map;
    this.nodes = {}; this.list = []; this.fleets = {}; this.crews = {}; this.grid = gridOf(model);
    for (const n of N) if (n.k === 'fleet') this.fleets[n.id] = new Fleet(this, n);
    for (const n of N) if (n.k === 'crew') this.crews[n.id] = new Crew(this, n);
    for (const n of N) { const C = n.rigid ? RigidBelt : n.belt ? BeltStation : n.k === 'conveyor' && hasX(n.p) ? (n.p.acc === false ? BeltX : AccX) : n.k === 'source' && (multi(n.p) || timed(n.p)) ? Supply : KINDS[n.k]; if (!C) continue; const o = new C(this, n); this.nodes[n.id] = o; this.list.push(o); }
    this.links = [];
    for (const l of L) {
      const a = this.nodes[l.a], b = this.nodes[l.b]; if (!a || !b) continue;
      const k = { ...l, A: a, B: b, F: l.via ? this.fleets[l.via] : null, transit: 0 };
      a.outs.push(k); b.ins.push(k); this.links.push(k);
    }
    // مكان بيوصله أكتر من خامة من نفس التوريد: كل خامة بتخرج لوحدها، فالناقصة ما بتقفلش على الباقي
    { const S = this.list.filter(n => n instanceof Supply), V = new Set(S); while (S.length) for (const l of S.pop().outs) if (!V.has(l.B)) { V.add(l.B); S.push(l.B); if (l.B.k === 'queue') l.B.mx = true; } }
    this.cal = calendars(model.settings || {}); this.wk = week(model.settings); this.team = teamEff(model.settings); this.on = {}; this.moving = 0;
    for (const c in this.cal) this.on[c] = true;
    for (const c in this.cal) this.plan(c);
    this.sum = newSummary();
    for (const n of this.list) n.init();
    for (const n of this.list) n.start();
    this.flush();
  }
  at(t, fn) { const e = { t, s: this.seq++, fn, x: false }; this.H.push(e); return e; }
  after(dt, fn) { return this.at(this.t + Math.max(0, dt), fn); }
  defer(fn) { this.q.push(fn); }
  flush() { const q = this.q; let i = 0, guard = 0; while (i < q.length) { q[i++](); if (++guard > 2e6) throw new Error('loop'); } q.length = 0; }
  rnd() { return this.r(); }
  isOn(c) { return this.on[c || 'shift'] !== false; }
  plan(c) {
    const W = this.cal[c]; if (W.always) return;
    const day = d => { const b = d * DAY; if (d % 7 < this.wk) W.win.forEach(([s, e], i) => { if (b + s > 0) this.at(b + s, () => this.setCal(c, true)); this.at(b + e, () => this.setCal(c, false)); }); this.at(b + DAY - 1e-6, () => day(d + 1)); };
    day(0);
  }
  setCal(c, v) {
    if (this.on[c] === v) return; this.on[c] = v;
    for (const n of this.list) if ((n.cal || 'shift') === c) v ? n.resume() : n.pause();
    for (const f in this.fleets) if ((this.fleets[f].cal || 'shift') === c && v) this.fleets[f].dispatch();
    for (const f in this.crews) if ((this.crews[f].cal || 'shift') === c && v) this.crews[f].give();
  }
  run(until) {
    const H = this.H;
    while (H.h.length && H.h[0].t <= until) { const e = H.pop(); if (e.x) continue; this.t = e.t; this.events++; e.fn(); if (this.q.length) this.flush(); }
    this.t = Math.max(this.t, until);
  }
  // عدد القطع اللي جوه المصنع دلوقتي
  inside() { let w = 0; for (const n of this.list) w += n.k === 'queue' ? n.q.length : n.k === 'conveyor' ? n.I.length : n.k === 'station' ? n.S.reduce((a, x) => a + x.items.length, 0) : 0; return w; }
  // بداية العد من هنا (بعد فترة التسخين)
  reset() { this.t0 = this.t; this.sum = newSummary(); for (const n of this.list) n.clear(); for (const f in this.fleets) this.fleets[f].clear(); for (const f in this.crews) this.crews[f].clear(); }
  stats() { return collect(this); }
}
const newSummary = () => ({ out: 0, byType: {}, leadW: [], lead: [], va: [], bins: {}, times: [], noDest: 0 });

// عدد الورديات في اليوم (الكل ما يعديش 24 ساعة)، وأيام الشغل في الأسبوع
export const shiftsOf = s => Math.max(1, Math.min(Math.max(1, Math.floor(24 / (s.hours || 8) + 1e-9)), s.shifts | 0 || 1));
export const dayHours = s => Math.min(24, (s.hours ?? 8) * shiftsOf(s));
export const week = s => { const w = s && s.week | 0; return w >= 1 && w <= 7 ? w : 7; };
const teamEff = s => { const e = s && s.teamEff; return e === 0 || e > 0 ? Math.min(100, e) / 100 : 1; };
// أيام الشغل ← ساعة الحيطة والعكس: الإجازة بتعدي من غير ما تتحسب
const wt = (x, w) => (Math.floor(x / w + 1e-9) * 7 + (x - Math.floor(x / w + 1e-9) * w)) * DAY;
const wd = (t, w) => { const d = t / DAY, k = Math.floor(d / 7); return w > 6 ? d : k * w + Math.min(d - k * 7, w); };
export function calendars(s) {
  const h1 = s.hours ?? 8, n = shiftsOf(s), h = h1 * n, B = (s.breaks || []).filter(b => b.min > 0 && b.at < h1), br = Array.from({ length: n }, (_, i) => B.map(b => ({ at: b.at + i * h1, min: b.min }))).flat().sort((a, b) => a.at - b.at), win = [];
  let c = 0; for (const b of br) { if (b.at > c) win.push([c * 3600, b.at * 3600]); c = b.at + b.min / 60; } if (c < h) win.push([c * 3600, h * 3600]);
  const hp = s.plasticHours ?? 21;
  return { shift: h >= 24 && !br.length ? { always: true, win: [[0, DAY]] } : { win }, plastic: hp >= 24 ? { always: true, win: [[0, DAY]] } : { win: [[0, hp * 3600]] }, all: { always: true, win: [[0, DAY]] } };
}
export const onSeconds = (s, c) => calendars(s)[c || 'shift'].win.reduce((a, [x, y]) => a + y - x, 0);

// وقت الوردية اللي عدى من البداية لحد اللحظة t
const onTime = (win, t, w = 7) => { const D = Math.floor(t / DAY), d = Math.floor(D / 7) * w + Math.min(D % 7, w), x = D % 7 < w ? t - D * DAY : 0; let day = 0, r = 0; for (const [a, b] of win) { day += b - a; r += Math.max(0, Math.min(x, b) - a); } return d * day + r; };
class Item { constructor(sim, type, n) { this.id = ++sim.iid; this.type = type; this.t0 = sim.t; this.stage = 0; this.va = 0; this.n = n || 1; this.bad = false; } }

// القطعة خرجت من الخط أو اتركبت في غيرها: في نظام السحب ده إذن بدخول واحدة جديدة
const gone = it => { const s = it.src; if (!s) return; it.src = null; s.tick(); s.inside--; if (s.p.wip > 0) s.sim.defer(() => s.push()); };
/* قاعدة كل العقد: التسليم لقدام والانتظار */
class Node {
  constructor(sim, n) { this.sim = sim; this.id = n.id; this.k = n.k; this.own = n.own; this.ix = n.ix; this.name = n.name; this.p = n.p; this.cal = n.cal; this.x = n.x || 0; this.z = n.z || 0; this.pos = n.pos; this.seg = n.seg; this.rigid = !!n.rigid; this.beltId = n.belt; this.ends = n.ends; this.outs = []; this.ins = []; this.waiters = []; this.rr = 0; this.nIn = 0; this.nOut = 0; this.scrap = 0; this.reserved = 0; }
  init() { } start() { } pause() { } resume() { }
  clear() { this.nIn = this.nOut = this.scrap = 0; }
  on() { return this.sim.isOn(this.cal); }
  wait(node) { if (!this.waiters.includes(node)) this.waiters.push(node); }
  notify() { if (!this.waiters.length) return; const w = this.waiters; this.waiters = []; for (const n of w) this.sim.defer(() => n.push()); }
  routes(it) {
    let o = this.outs;
    const bad = o.filter(l => l.role === 'rework');
    if (it.bad && bad.length) return bad;
    if (bad.length) o = o.filter(l => l.role !== 'rework');
    if (o.some(l => l.types && l.types.length)) o = o.filter(l => !l.types || !l.types.length || l.types.includes(it.type));
    if (o.length < 2) return o;
    const rule = this.p.route || 'first';
    if (rule === 'rr') { const k = this.rr % o.length; return o.slice(k).concat(o.slice(0, k)); }
    if (rule === 'short') return o.slice().sort((a, b) => a.B.level() - b.B.level());
    if (rule === 'pct') { if (it.go == null || !o.includes(it.go)) { const s = o.reduce((a, l) => a + (l.w ?? 1), 0); let u = this.sim.rnd() * s; it.go = o.find(l => (u -= (l.w ?? 1)) <= 0) || o[0]; } return [it.go]; }
    return o;
  }
  // بيرجع true لو القطعة اتسلمت
  emit(it) {
    if (!this.outs.length) { this.nOut += it.n; this.sim.sum.noDest += it.n; gone(it); return true; }
    const R = this.routes(it);
    for (const l of R) {
      if (l.F) { l.F.ask(l); l.B.wait(this); continue; }
      if (l.B.canTake(it, l)) { it.go = null; this.nOut += it.n; this.rr++; l.B.nIn += it.n; l.B.take(it, l); return true; }
      l.B.wait(this);
    }
    return false;
  }
  level() { return 0; }
  free() { return 0; }
  avail() { return 0; }
}

/* مصدر الخامة أو الأجزاء */
class Source extends Node {
  init() { this.made = 0; this.day = -1; this.back = []; this.k0 = 0; this.kn = 0; this.hold = null; this.lt = 0; this.inside = 0; this.area = 0; }
  clear() { super.clear(); this.area = 0; this.lt = this.sim.t; }
  tick() { this.area += (this.sim.t - this.lt) * this.inside; this.lt = this.sim.t; }
  full() { return this.p.wip > 0 && this.inside >= this.p.wip; }
  enter(it) { it.src = this; this.tick(); this.inside++; }
  type() {
    const seq = this.p.mix; if (!seq || !seq.length) return this.p.type || 'x';
    if (this.p.mixRule === 'rand') { const s = seq.reduce((a, m) => a + m.qty, 0); let u = this.sim.rnd() * s; return (seq.find(m => (u -= m.qty) <= 0) || seq[0]).type; }
    if (this.kn >= seq[this.k0].qty) { this.kn = 0; this.k0 = (this.k0 + 1) % seq.length; } return seq[this.k0].type;
  }
  allowed() { const d = Math.floor(this.sim.t / DAY); if (d !== this.day) { this.day = d; this.made = 0; } return !this.p.perDay || this.made < this.p.perDay; }
  // الرصيد الموجود عند البداية بيبقى جاهز من أول لحظة
  start() { if (this.p.mode === 'rate') { for (let i = 0; i < Math.min(1e5, this.p.stock || 0); i++) { this.back.push(new Item(this.sim, this.type(), this.p.lot)); this.kn++; } this.arrive(); if (this.p.stock > 0) this.push(); } else this.push(); }
  arrive() { this.ev = this.sim.after(draw(this.p.every, this.sim.r), () => { if (this.on() && this.allowed()) { const n = this.p.batch || 1; for (let i = 0; i < n; i++) { const it = new Item(this.sim, this.type(), this.p.lot); this.kn++; this.made++; this.back.push(it); } } this.push(); this.arrive(); }); }
  resume() { this.push(); }
  push() {
    if (!this.on()) return;
    if (this.p.mode === 'rate') { while (this.back.length && !this.full()) { const it = this.back[0]; this.enter(it); if (!this.emit(it)) { it.src = null; this.inside--; break; } this.back.shift(); } return; }
    let g = 0;
    while (g++ < 5000) {
      if (this.full()) return;
      if (!this.hold) { if (!this.allowed()) { const d = Math.floor(this.sim.t / DAY) + 1; if (this.nextDay !== d) { this.nextDay = d; this.sim.at(d * DAY + 1e-3, () => this.push()); } return; } this.hold = new Item(this.sim, this.type(), this.p.lot); }
      this.hold.t0 = this.sim.t; const it = this.hold; this.enter(it);
      if (!this.emit(it)) { it.src = null; this.inside--; return; }
      this.hold = null; this.kn++; this.made++;
    }
  }
  avail() { const c = this.p.wip > 0 ? Math.max(0, this.p.wip - this.inside) : 1e9; return this.p.mode === 'rate' ? Math.min(c, this.back.length) : c; }
  give() { if (this.full()) return null; if (this.p.mode === 'rate') { const it = this.back.shift(); if (it) this.enter(it); return it; } if (!this.allowed()) return null; const it = this.hold || new Item(this.sim, this.type(), this.p.lot); this.hold = null; it.t0 = this.sim.t; this.enter(it); this.kn++; this.made++; return it; }
}

// توريد بيوصله كذا خامة: كل خامة بمعدلها وكميتها وأقصى يومها ورصيدها
const multi = p => p.mode === 'rate' && Array.isArray(p.more) && p.more.length > 0;
// التوريد اللي معدله اتكتب من كارت الخامة (وحدته متسجلة) بيتحسب بوقت الشغل. القديم حسابه زي ما هو
const timed = p => p.mode === 'rate' && p.eu != null && !(p.mix && p.mix.length);
export const matsOf = p => multi(p) ? [p, ...p.more] : [p];
class Supply extends Source {
  init() { super.init(); this.M = matsOf(this.p).map(q => ({ q, type: q.type || 'x', B: [], day: -1, made: 0, got: 0 })); }
  clear() { super.clear(); for (const m of this.M) m.got = 0; }
  put(m, n) { for (let i = 0; i < n; i++) m.B.push(new Item(this.sim, m.type, m.q.lot)); }
  start() { for (const m of this.M) { this.put(m, Math.min(1e5, m.q.stock || 0)); this.come(m); } this.push(); }
  // المدة بتتعد من وقت الشغل بس: الراحة وآخر الوردية بيوقفوا العداد وبيكمل بعدهم
  come(m, dt = draw(m.q.every, this.sim.r) || 1e9) { m.left = dt; m.ev = null; if (this.on()) this.arm(m); }
  arm(m) { m.ev = this.sim.after(m.left, () => { m.ev = null; const d = Math.floor(this.sim.t / DAY); if (d !== m.day) { m.day = d; m.made = 0; } const n = Math.min(m.q.batch || 1, m.q.perDay ? Math.max(0, m.q.perDay - m.made) : 1e9); this.put(m, n); m.made += n; m.got += n; this.push(); this.come(m); }); }
  pause() { for (const m of this.M) if (m.ev) { m.left = Math.max(0, m.ev.t - this.sim.t); m.ev.x = true; m.ev = null; } }
  resume() { for (const m of this.M) if (!m.ev && m.left != null) this.arm(m); this.push(); }
  push() { if (!this.on()) return; const no = new Set(); let go = true; while (go) { go = false; for (const m of this.M) { if (no.has(m) || !m.B.length) continue; if (this.full()) return; const it = m.B[0]; this.enter(it); if (this.emit(it)) { m.B.shift(); go = true; } else { it.src = null; this.inside--; no.add(m); } } } }
  can(l) { const T = l && l.types && l.types.length ? l.types : null; return this.M.filter(m => m.B.length && (!T || T.includes(m.type))); }
  avail(l) { const n = this.can(l).reduce((a, m) => a + m.B.length, 0); return this.p.wip > 0 ? Math.min(n, Math.max(0, this.p.wip - this.inside)) : n; }
  give(l) { if (this.full()) return null; const C = this.can(l); if (!C.length) return null; const it = C.reduce((a, m) => m.B[0].t0 < a.B[0].t0 ? m : a).B.shift(); this.enter(it); return it; }
}

/* مخزن أو منطقة انتظار */
class Queue extends Node {
  init() { this.q = []; this.area = 0; this.lt = 0; this.max = 0; this.wsum = 0; this.wn = 0; this.full = 0; this.empty = 0; this.kinds = new Set(); const p = this.p; if (p.init) this.kinds.add(p.type || 'x'); for (let i = 0; i < (p.init || 0) && i < (p.cap || 1e9); i++) { const it = new Item(this.sim, p.type || 'x'); it.stage = p.stage || 0; it.tq = 0; it.t0 = 0; this.q.push(it); } for (const z of p.inits || []) { this.kinds.add(z.type); for (let i = 0; i < z.n; i++) { const it = new Item(this.sim, z.type); it.tq = -1e7; it.t0 = 0; this.q.push(it); } } this.max = this.q.length; }
  tick(on = this.on()) { const dt = this.sim.t - this.lt; if (dt > 0) { this.area += dt * this.q.length; if (on) { if (this.q.length >= (this.p.cap || 1e9)) this.full += dt; if (!this.q.length) this.empty += dt; } } this.lt = this.sim.t; }
  clear() { super.clear(); this.area = 0; this.lt = this.sim.t; this.max = this.q.length; this.wsum = this.wn = this.full = this.empty = 0; }
  pause() { this.tick(true); } resume() { this.tick(false); this.push(); }
  start() { this.push(); }
  free() { return (this.p.cap || 1e9) - this.q.length - this.reserved; }
  level() { return this.q.length + this.reserved; }
  canTake() { return this.free() >= 1; }
  take(it) { this.tick(); this.kinds.add(it.type); it.tq = this.sim.t; this.q.push(it); if (this.q.length > this.max) this.max = this.q.length; const dw = this.p.dwell; if (dw) this.sim.after(dw * 3600 + 1e-6, () => this.push()); this.sim.defer(() => this.push()); }
  ready(it) { return !this.p.dwell || this.sim.t - it.tq >= this.p.dwell * 3600; }
  push() {
    if (!this.on() && this.cal !== 'all') return;
    if (!this.p.mixed && !this.mx) { while (this.q.length && this.ready(this.q[0]) && this.emit(this.q[0])) this.drop(0); return; }
    // أصناف مختلفة في نفس المكان: أول قطعة من كل صنف ليها فرصة
    const no = new Set(); for (let i = 0; i < this.q.length;) { const it = this.q[i]; if (!this.ready(it)) break; if (no.has(it.type)) { i++; if (no.size >= this.kinds.size) break; continue; } if (this.emit(it)) this.drop(i); else { no.add(it.type); if (no.size >= this.kinds.size) break; i++; } }
  }
  drop(i) { this.tick(); const it = this.q.splice(i, 1)[0]; this.wsum += this.sim.t - it.tq; this.wn++; this.notify(); return it; }
  avail(l) { const T = this.mx && l && l.types && l.types.length ? l.types : null; let c = 0; for (const it of this.q) { if (!this.ready(it)) break; if (!T || T.includes(it.type)) c++; } return c; }
  give(l) { const T = l && l.types && l.types.length ? l.types : null; const i = T ? this.q.findIndex(x => T.includes(x.type) && this.ready(x)) : (this.q.length && this.ready(this.q[0]) ? 0 : -1); if (i < 0) return null; return this.drop(i); }
}

/* محطة أو ماكينة */
const BUSY = { run: 'work', setup: 'setup', down: 'down', op: 'op', done: 'block', idle: 'starve', col: 'starve', held: 'block' };
class Station extends Node {
  init() {
    const p = this.p; this.S = []; const n = Math.max(1, p.servers | 0 || 1);
    for (let i = 0; i < n; i++) this.S.push({ i, ph: 'idle', items: [], have: {}, out: [], ttf: p.mtbf ? this.nextFail() : Infinity, lt: 0, acc: {}, last: null, off: false, end: 0, st: 0 });
    this.crew = p.crew ? this.sim.crews[p.crew] : null; this.jobs = p.jobs && p.jobs.length ? p.jobs : null; this.jk = 0; this.jn = 0; this.miss = {}; this.cyc = 0; this.ct = 0; this.setups = 0; this.fails = 0; this.byType = {}; this.log = [];
    this.join = !this.jobs && this.ins.length > 1 && p.join !== false; this.bn = p.batchIn > 1 ? p.batchIn : 0;
    this.main = this.ins.find(l => l.main) || this.ins[0];
  }
  nextFail() { return draw({ d: 'exp', m: this.p.mtbf * 60 }, this.sim.r); }
  clear() { super.clear(); for (const s of this.S) { this.acct(s); s.acc = {}; } this.miss = {}; this.cyc = this.ct = this.setups = this.fails = 0; this.byType = {}; this.log = this.keep ? [[this.sim.t, this.S[0].off ? 'off' : BUSY[this.S[0].ph]]] : []; }
  acct(s) { const dt = this.sim.t - s.lt; if (dt > 0) { const k = s.off ? 'off' : BUSY[s.ph]; s.acc[k] = (s.acc[k] || 0) + dt; if (!s.off && (s.ph === 'idle' || s.ph === 'col') && this.join) for (const l of this.ins) if (l !== this.main && (s.have[l.id || l.a] || 0) < (l.qty || 1)) this.miss[l.id] = (this.miss[l.id] || 0) + dt; } s.lt = this.sim.t; }
  set(s, ph) { this.acct(s); if (this.keep && s.i === 0) { const L = this.log, k = s.off ? 'off' : BUSY[ph]; if (!L.length || L[L.length - 1][1] !== k) L.push([this.sim.t, k]); } s.ph = ph; }
  start() { if (this.jobs) for (const s of this.S) this.produce(s); }
  // ساعة بتقف وقت الراحة والعطل
  clock(s, dt, fn) { s.fn = fn; s.end = this.sim.t + dt; s.ev = this.sim.after(dt, () => { s.ev = null; const f = s.fn; s.fn = null; f(); }); if (s.off) this.hold(s); }
  hold(s) { if (s.ev) { s.rem = s.end - this.sim.t; s.ev.x = true; s.ev = null; } }
  pause() { for (const s of this.S) { this.acct(s); this.hold(s); s.off = true; if (this.keep && !s.i) this.log.push([this.sim.t, 'off']); } }
  resume() { for (const s of this.S) { this.acct(s); s.off = false; if (this.keep && !s.i) this.log.push([this.sim.t, BUSY[s.ph]]); if (s.fn && !s.ev) this.clock(s, s.rem, s.fn); else if (this.jobs && s.ph === 'idle') this.produce(s); } this.push(); }
  key(l) { return l.id || l.a; }
  canTake(it, l) {
    if (this.jobs) return false;
    if (this.join) { const c = this.S.find(s => s.ph === 'col') || this.S.find(s => s.ph === 'idle'); return !!c && (c.have[this.key(l)] || 0) < (l.qty || 1); }
    if (this.bn) { const c = this.S.find(s => s.ph === 'col') || this.S.find(s => s.ph === 'idle'); return !!c && c.items.length < this.bn; }
    return this.S.some(s => s.ph === 'idle');
  }
  free() { return this.S.filter(s => s.ph === 'idle' || s.ph === 'col').length * (this.bn || 1) - this.reserved; }
  level() { return this.S.filter(s => s.ph !== 'idle').length + this.reserved; }
  take(it, l) {
    if (this.join) {
      const s = this.S.find(s => s.ph === 'col') || this.S.find(s => s.ph === 'idle'); this.acct(s); if (s.ph !== 'col') this.set(s, 'col');
      const k = this.key(l); s.have[k] = (s.have[k] || 0) + 1; if (l === this.main) { s.items.unshift(it); s.st = this.sim.t; } else s.items.push(it);
      if (this.ins.every(q => (s.have[this.key(q)] || 0) >= (q.qty || 1))) this.begin(s); else this.notify(); return;
    }
    if (this.bn) { const s = this.S.find(s => s.ph === 'col') || this.S.find(s => s.ph === 'idle'); if (s.ph !== 'col') this.set(s, 'col'); s.items.push(it); if (s.items.length >= this.bn) this.begin(s); else this.notify(); return; }
    const s = this.S.find(s => s.ph === 'idle'); s.items = [it]; this.begin(s);
  }
  begin(s) {
    const it = s.items[0], ty = it.type; s.t1 = this.sim.t;
    const st = this.setupFor(s, ty);
    if (st > 0) { this.setups++; this.set(s, 'setup'); this.clock(s, st, () => { s.last = ty; this.man(s); }); } else { s.last = ty; this.man(s); }
  }
  setupFor(s, ty, j) { const v = j && j.setup != null ? j.setup : this.p.setup; if (!v || s.last === ty) return 0; if (s.last == null) return 0; return draw(v, this.sim.r); }
  man(s) { if (!this.crew) return this.go(s); this.set(s, 'op'); this.crew.ask(this, this.p.crewN || 1, w => { s.crew = w; if (w.walk > 0) this.clock(s, w.walk, () => this.go(s)); else this.go(s); }); }
  dur(ty) { const p = this.p; let x = p.tb && p.tb[ty] != null ? p.tb[ty] : p.time; let d = draw(x, this.sim.r); if (p.cv && typeof x === 'number') d = draw({ d: 'normal', m: d, cv: p.cv }, this.sim.r); return d / (1 + (Math.max(1, p.workers || 1) - 1) * this.sim.team); }
  go(s, d) {
    if (d == null) { d = s.job ? s.job.ct * (1 + (this.p.cv || 0) * 0) : this.dur((s.items[0] || this.cur.it).type); if (this.p.eff) d /= this.p.eff / 100; if (this.p.index) d = Math.max(d, this.p.index); s.d = d; s.g0 = this.sim.t; s.done = 0; }
    this.set(s, 'run'); s.r0 = this.sim.t; s.left = d;
    if (s.ttf < d) { const f = s.ttf; this.clock(s, f, () => { s.done += f; this.fails++; this.set(s, 'down'); s.ttf = this.nextFail(); this.clock(s, draw({ d: 'exp', m: this.p.mttr * 60 }, this.sim.r), () => this.go(s, d - f)); }); }
    else { s.ttf -= d; this.clock(s, d, () => { s.done += d; this.finish(s); }); }
  }
  // إعادة تشغيل: القطعة بتاخد زمن المحطة مرة تانية قبل ما تكمل، إلا لو فيه مسار إصلاح مرسوم
  again(s) { const p = this.p; if (!p.rework || s.redo || this.outs.some(l => l.role === 'rework') || this.sim.rnd() >= p.rework / 100) { s.redo = false; return false; } s.redo = true; this.rew = (this.rew || 0) + 1; this.ct += s.d; this.go(s); return true; }
  mark(it) { const p = this.p; it.bad = !!(p.rework && this.outs.some(l => l.role === 'rework') && this.sim.rnd() < p.rework / 100); if (it.bad) this.rew = (this.rew || 0) + 1; }
  finish(s) {
    if (!s.job && this.again(s)) return; const p = this.p, it = s.items[0]; this.cyc++; this.ct += s.d;
    if (s.crew) { this.crew.back(s.crew); s.crew = null; }
    let out = [];
    if (s.job) { const n = s.job.out || 1; for (let i = 0; i < n; i++) { if (this.sim.rnd() < (s.job.scrap ?? p.scrap ?? 0) / 100) { this.scrap++; continue; } const x = new Item(this.sim, s.job.type); x.va = s.d / n; out.push(x); } this.jn += n; }
    else {
      it.va += s.d; for (const q of s.items) if (q !== it) { gone(q); if (this.bn) it.va = Math.max(it.va, q.va + s.d); }
      if (this.bn) { it.n = s.items.reduce((a, q) => a + q.n, 0); it.pack = s.items.length; it.inner = it.inner || it.type; }
      if (p.make) it.type = p.make; if (p.stage != null && p.stage !== '') it.stage = +p.stage; else if (p.adv) it.stage += p.adv;
      if (p.scrap && this.sim.rnd() < p.scrap / 100) { this.scrap += it.n; gone(it); }
      else { this.mark(it); if (p.split > 1) { for (let i = 0; i < p.split; i++) { const x = i ? new Item(this.sim, it.type) : it; x.n = 1; x.stage = it.stage; x.t0 = it.t0; x.va = it.va; out.push(x); } } else out.push(it); }
    }
    for (const x of out) this.byType[x.type] = (this.byType[x.type] || 0) + x.n;
    s.out = out; s.items = out.length ? [out[0]] : []; s.have = {}; this.set(s, 'done'); this.pushS(s);
  }
  pushS(s) { while (s.out.length) { if (!this.emit(s.out[0])) return false; s.out.shift(); } s.items = []; s.job = null; this.set(s, 'idle'); if (this.jobs) this.sim.defer(() => this.produce(s)); else this.notify(); return true; }
  push() { if (!this.on()) return; for (const s of this.S) if (s.ph === 'done') this.pushS(s); }
  avail() { let c = 0; for (const s of this.S) if (s.ph === 'done') c += s.out.length; return c; }
  give() { for (const s of this.S) if (s.ph === 'done' && s.out.length) { const it = s.out.shift(); if (!s.out.length) { s.items = []; s.job = null; this.set(s, 'idle'); if (this.jobs) this.sim.defer(() => this.produce(s)); else this.notify(); } return it; } return null; }
  // ماكينة إنتاج بأوامر شغل متتابعة (الحقن): كل أمر = صنف وكمية وزمن دورة وعدد عيون
  produce(s) {
    if (s.ph !== 'idle' || s.off || !this.jobs) return; if (this.p.daily && this.nextDay && this.sim.t < wt(this.nextDay, this.sim.wk)) return;
    let j = this.jobs[this.jk], g = 0;
    while (this.jn >= j.qty && g++ <= this.jobs.length) { this.jn = 0; this.jk++; if (this.jk >= this.jobs.length) { if (this.p.daily) { this.jk = 0; const d = (this.planDay || 0) + 1; this.planDay = d; this.planOk = (this.planOk || 0) + 1; if (this.sim.t < wt(d, this.sim.wk)) { this.nextDay = d; this.sim.at(wt(d, this.sim.wk) + 1e-3, () => { for (const q of this.S) this.produce(q); }); return; } j = this.jobs[0]; continue; } if (this.p.once) { this.jk = this.jobs.length - 1; this.stopped = true; return; } this.jk = 0; } j = this.jobs[this.jk]; }
    s.job = j; s.items = []; const st = this.setupFor(s, j.type, j);
    if (st > 0) { this.setups++; this.set(s, 'setup'); this.clock(s, st, () => { s.last = j.type; this.man(s); }); } else { s.last = j.type; this.man(s); }
  }
}

/* سير: حركة مضبوطة لكل قطعة، بتراكم أو من غير */
class Conveyor extends Node {
  init() { const p = this.p; this.I = []; this.lu = 0; this.v = p.v || 0.1; this.L = p.L || 1; this.gap = p.pitch || 0.7; this.cap = Math.max(1, Math.floor(this.L / this.gap + 1e-6) + (p.acc === false ? 0 : 0)); this.acc = p.acc !== false; this.st = { work: 0, block: 0, starve: 0, off: 0 }; this.area = 0; this.stop = !this.on(); this.dn = false; this.ttf = p.mtbf ? this.nf() : Infinity; if (p.mtbf) this.armFail(); }
  nf() { return draw({ d: 'exp', m: this.p.mtbf * 60 }, this.sim.r); }
  armFail() { this.sim.after(this.ttf, () => { this.adv(); this.dn = true; this.sched(); this.sim.after(draw({ d: 'exp', m: this.p.mttr * 60 }, this.sim.r), () => { this.adv(); this.dn = false; this.ttf = this.nf(); this.armFail(); this.sched(); this.push(); }); }); }
  clear() { super.clear(); this.adv(); this.st = { work: 0, block: 0, starve: 0, off: 0, down: 0 }; this.area = 0; }
  held() { return this.stop || this.dn || (!this.acc && this.I.length && this.I[0].p >= this.L - 1e-7); }
  adv() {
    const dt = this.sim.t - this.lu; if (dt <= 0) return; this.lu = this.sim.t; const I = this.I;
    this.area += dt * I.length;
    const k = this.stop ? 'off' : this.dn ? 'down' : !I.length ? 'starve' : this.lag || I[0].p >= this.L - 1e-7 ? 'block' : 'work'; this.st[k] = (this.st[k] || 0) + dt;
    if (this.held()) return; const d = dt * this.v; let lim = this.L;
    for (const o of I) { o.p = Math.min(o.p + d, Math.max(lim, o.p)); lim = o.p - this.gap; }
  }
  pause() { this.adv(); this.stop = true; this.sched(); } resume() { this.adv(); this.stop = false; this.sched(); this.push(); }
  canTake() { this.adv(); const I = this.I; return !this.held() && (!I.length || I[I.length - 1].p >= this.gap - 1e-6) && I.length < this.cap + 1; }
  free() { return this.canTake() ? 1 : 0; }
  level() { return this.I.length; }
  take(it) { this.adv(); this.I.push({ it, p: 0 }); this.sched(); }
  sched() {
    if (this.e1) this.e1.x = true; if (this.e2) this.e2.x = true; this.e1 = this.e2 = null;
    if (this.stop || this.dn || this.lag) return; const I = this.I; if (!I.length) return;
    if (I[0].p < this.L - 1e-7) this.e1 = this.sim.after((this.L - I[0].p) / this.v, () => { this.adv(); I[0] && (I[0].p = Math.max(I[0].p, this.L - 1e-9)); this.push(); this.sched(); });
    else if (!I[0].tr) { I[0].tr = true; this.sim.defer(() => this.push()); }
    if (this.held()) return; const z = I[I.length - 1]; if (z.p < this.gap - 1e-7) { if (this.L - (I.length - 1) * this.gap >= this.gap - 1e-6) this.e2 = this.sim.after((this.gap - z.p) / this.v + 1e-9, () => { this.adv(); this.notify(); }); }
  }
  push() {
    this.adv(); if (this.stop || this.dn) return; const I = this.I; let moved = false;
    while (I.length && I[0].p >= this.L - 1e-6) { if (!this.emit(I[0].it)) break; I.shift(); moved = true; }
    if (moved) { this.sched(); this.canTake() && this.notify(); }
    else if (I.length && I[0].p >= this.L - 1e-6) I[0].tr = true;
  }
  avail() { this.adv(); return this.I.length && this.I[0].p >= this.L - 1e-6 ? 1 : 0; }
  give() { if (!this.avail()) return null; const o = this.I.shift(); this.sched(); this.notify(); return o.it; }
}

// سير ثابت عليه المنتج وله تأخير بداية أو تسارع: كل وقفة بتكلفه وقت لحد ما يرجع لسرعته
class BeltX extends Conveyor {
  held() { return !!this.lag || super.held(); }
  push() {
    this.adv(); if (this.stop || this.dn || this.lag) return; const I = this.I; if (!I.length || I[0].p < this.L - 1e-6) return;
    if (!this.emit(I[0].it)) { I[0].tr = true; this.blk = true; return; } I.shift();
    if (this.blk) { this.blk = false; this.lag = this.sim.after(lagOf(this.p, this.v), () => { this.adv(); this.lag = null; this.sched(); this.push(); if (this.canTake()) this.notify(); }); return; } this.sched(); if (this.canTake()) this.notify();
  }
}
// سير بيتراكم عليه المنتج بمسافة وقوف وتسارع وتباطؤ وتأخير بداية. الحركة نفسها في belt.js
class AccX extends Node {
  init() { const p = this.p; this.K = new ConveyorX(p); this.I = this.K.I; this.v = p.v || .1; this.L = p.L || 1; this.gap = p.pitch || .7; this.cap = this.K.cap; this.acc = true; this.lu = 0; this.st = { work: 0, block: 0, starve: 0, off: 0 }; this.area = 0; this.stop = !this.on(); this.dn = false; if (p.mtbf) this.fail(); }
  fail() { this.sim.after(draw({ d: 'exp', m: this.p.mtbf * 60 }, this.sim.r), () => { this.adv(); this.dn = true; this.next(); this.sim.after(draw({ d: 'exp', m: this.p.mttr * 60 }, this.sim.r), () => { this.adv(); this.dn = false; this.fail(); this.push(); }); }); }
  clear() { super.clear(); this.adv(); this.st = { work: 0, block: 0, starve: 0, off: 0, down: 0 }; this.area = 0; }
  held() { return this.stop || this.dn; }
  adv() { const dt = this.sim.t - this.lu; if (dt <= 0) return; this.lu = this.sim.t; const I = this.I; this.area += dt * I.length; const k = this.stop ? 'off' : this.dn ? 'down' : !I.length ? 'starve' : I[0].arr ? 'block' : 'work'; this.st[k] = (this.st[k] || 0) + dt; if (!this.held()) this.K.go(dt); }
  pause() { this.adv(); this.stop = true; this.next(); } resume() { this.adv(); this.stop = false; this.push(); if (this.canTake()) this.notify(); }
  canTake() { this.adv(); return !this.held() && this.K.open(); }
  free() { return this.canTake() ? 1 : 0; } level() { return this.I.length; }
  take(it) { this.adv(); this.K.add(it); this.next(); }
  next() { if (this.ev) { this.ev.x = true; this.ev = null; } if (this.held()) return; const w = this.K.next(); if (w < Infinity) this.ev = this.sim.after(w + 1e-9, () => { this.ev = null; const o = this.K.open(); this.adv(); this.K.wake(); this.push(); if (!o && this.canTake()) this.notify(); }); }
  push() { this.adv(); if (this.held()) return; const h = this.I[0]; if (h && h.arr) { if (this.emit(h.it)) { this.K.leave(); if (this.canTake()) this.notify(); } else this.K.block(); } this.next(); }
  avail() { this.adv(); return !this.held() && this.I.length && this.I[0].arr ? 1 : 0; }
  give() { if (!this.avail()) return null; const it = this.I[0].it; this.K.leave(); this.next(); if (this.canTake()) this.notify(); return it; }
}

/* خط شرائح: كل المنتجات ثابتة على سير واحد وبتتحرك مع بعض. لو منتج وصل لآخر محطته وهي لسه ما خلصتش، السير كله بيقف */
class RigidBelt extends Node {
  init() {
    const p = this.p; this.I = []; this.W = []; this.lu = 0; this.v = p.v || 0.1; this.L = p.L || 1; this.gap = p.pitch || 1; this.acc = false;
    this.cap = Math.max(1, Math.floor(this.L / this.gap + 1e-6)); this.go = true; this.rl = lagOf(p, this.v); this.off = !this.on(); this.H = []; this.outH = false; this.zero();
  }
  zero() { this.st = { work: 0, block: 0, starve: 0, off: 0 }; this.area = 0; this.by = this.W.map(() => ({ slow: 0, miss: 0, down: 0, n: 0 })); this.exit = 0; this.hole = 0; this.stops = 0; }
  clear() { this.adv(); super.clear(); this.zero(); }
  start() { this.by = this.W.map(() => ({ slow: 0, miss: 0, down: 0, n: 0 })); }
  from(i) { return Math.max(i ? this.ends[i - 1] : 0, this.ends[i] - this.gap); }
  held() { return this.off || !this.go; }
  open() { const I = this.I; return !I.length || I[I.length - 1].p >= this.gap - 1e-6; }
  adv() {
    const dt = this.sim.t - this.lu; if (dt <= 0) return; this.lu = this.sim.t; const I = this.I; this.area += dt * I.length;
    if (this.off) { this.st.off += dt; return; }
    if (this.open()) this.hole += dt;
    if (this.go) { this.st[I.length ? 'work' : 'starve'] += dt; const d = dt * this.v; for (const o of I) o.p += d; return; }
    this.st.block += dt; const n = this.H.length + (this.outH ? 1 : 0); for (const w of this.H) { const h = w.S[0].ph; this.by[w.ix][h === 'col' ? 'miss' : h === 'down' ? 'down' : 'slow'] += dt / n; } if (this.outH) this.exit += dt / n;
  }
  canTake() { this.adv(); return !this.off && this.open(); }
  free() { return this.canTake() ? 1 : 0; }
  level() { return this.I.length; }
  take(it) { this.adv(); this.I.push({ it, p: 0, k: 0 }); this.sim.defer(() => this.check()); }
  pause() { this.adv(); this.off = true; if (this.ev) this.ev.x = true; this.ev = null; }
  resume() { this.adv(); this.off = false; this.check(); this.notify(); }
  push() { this.check(); }
  avail() { this.adv(); return this.I.length && this.I[0].k === this.W.length && this.I[0].p >= this.L - 1e-6 ? 1 : 0; }
  give() { if (!this.avail()) return null; const o = this.I.shift(); this.sim.defer(() => this.check()); return o.it; }
  drop(o) { this.adv(); const i = this.I.indexOf(o); if (i >= 0) this.I.splice(i, 1); this.sim.defer(() => this.notify()); }
  // كل محطة بتاخد أول منتج دخل منطقتها، وبعدها نحسب السير يمشي ولا يقف وإيه أقرب حدث
  check() {
    this.adv(); if (this.ev) { this.ev.x = true; this.ev = null; } if (this.off) return; const I = this.I, W = this.W, m = W.length, e = 1e-6;
    this.outH = false; while (I.length && I[0].k === m && I[0].p >= this.L - e) { if (!this.emit(I[0].it)) { this.outH = true; break; } I.shift(); }
    const F = []; let j = 0; for (let i = m - 1; i >= 0; i--) { while (j < I.length && I[j].k > i) j++; F[i] = j < I.length && I[j].k === i ? I[j] : null; }
    for (let i = 0; i < m; i++) if (F[i] && !W[i].cur && F[i].p >= this.from(i) - e) W[i].begin(F[i]);
    const H = []; for (let i = 0; i < m; i++) if (F[i] && F[i].k === i && F[i].p >= this.ends[i] - e) { if (!this.H.includes(W[i])) this.by[i].n++; H.push(W[i]); }
    this.H = H; let go = !H.length && !this.outH; if (this.rl > 0) { if (go && !this.go && !this.rdy) { if (!this.lagE) this.lagE = this.sim.after(this.rl, () => { this.lagE = null; this.rdy = true; this.check(); this.rdy = false; }); go = false; } else if (!go && this.lagE) { this.lagE.x = true; this.lagE = null; } } if (go !== this.go) { this.go = go; if (!go) this.stops++; for (const w of W) w.line(go); }
    if (!go || !I.length) return; let d = I[0].k === m ? this.L - I[0].p : Infinity;
    for (let i = 0; i < m; i++) { const o = F[i]; if (!o || o.k !== i) continue; const a = this.from(i) - o.p; if (a > e) d = Math.min(d, a); else d = Math.min(d, this.ends[i] - o.p); }
    const z = I[I.length - 1].p; let open = false; if (z < this.gap - e && this.gap - z <= d) { d = this.gap - z; open = true; }
    if (d < Infinity) this.ev = this.sim.after(d / this.v + 1e-9, () => { this.ev = null; this.check(); if (open || this.open()) this.notify(); });
  }
}
// محطة على خط شرائح: بتشتغل على المنتج وهو ماشي في منطقتها
class BeltStation extends Station {
  init() { super.init(); this.belt = this.sim.nodes[this.beltId]; this.belt.W[this.ix] = this; this.join = this.ins.length > 0 && this.p.join !== false; this.main = null; this.cur = null; this.bn = 0; }
  acct(s) { const dt = this.sim.t - s.lt; if (dt > 0) { const k = s.off ? 'off' : BUSY[s.ph]; s.acc[k] = (s.acc[k] || 0) + dt; if (!s.off && s.ph === 'col') for (const l of this.ins) if ((s.have[this.key(l)] || 0) < (l.qty || 1)) this.miss[l.id] = (this.miss[l.id] || 0) + dt; } s.lt = this.sim.t; }
  set(s, ph) { if (this.belt) this.belt.adv(); super.set(s, ph); }
  line(go) { const s = this.S[0]; if (s.ph === (go ? 'held' : 'idle')) this.set(s, go ? 'idle' : 'held'); }
  canTake(it, l) { const s = this.S[0]; return ['idle', 'held', 'col'].includes(s.ph) && (s.have[this.key(l)] || 0) < (l.qty || 1); }
  free() { return ['idle', 'held', 'col'].includes(this.S[0].ph) ? 1 : 0; }
  kit() { const s = this.S[0]; return !this.join || this.ins.every(q => (s.have[this.key(q)] || 0) >= (q.qty || 1)); }
  take(it, l) { gone(it); const s = this.S[0], k = this.key(l); this.acct(s); s.have[k] = (s.have[k] || 0) + 1; if (s.ph === 'col' && this.kit()) this.work(s); else this.notify(); }
  begin(o) { const s = this.S[0]; this.cur = o; this.nIn += o.it.n; if (this.kit()) this.work(s); else { this.set(s, 'col'); this.notify(); } }
  work(s) { const ty = this.cur.it.type, st = this.setupFor(s, ty); if (st > 0) { this.setups++; this.set(s, 'setup'); this.clock(s, st, () => { s.last = ty; this.man(s); }); } else { s.last = ty; this.man(s); } }
  push() { }
  finish(s) {
    if (this.again(s)) return; const p = this.p, o = this.cur, it = o.it; this.cyc++; this.ct += s.d; if (s.crew) { this.crew.back(s.crew); s.crew = null; } it.va += s.d; s.have = {}; this.cur = null; o.k++;
    if (p.make) it.type = p.make; if (p.stage != null && p.stage !== '') it.stage = +p.stage; else if (p.adv) it.stage += p.adv;
    if (p.scrap && this.sim.rnd() < p.scrap / 100) { this.scrap += it.n; gone(it); this.belt.drop(o); } else { this.mark(it); this.byType[it.type] = (this.byType[it.type] || 0) + it.n; this.nOut += it.n; }
    this.set(s, this.belt.go ? 'idle' : 'held'); this.belt.check(); this.notify();
  }
}

/* نهاية الخط: تسليم */
class Sink extends Node {
  canTake() { return true; } free() { return 1e9; }
  take(it) { gone(it); const S = this.sim.sum, t = this.sim.t, n = it.n; this.last = t; this.cnt = (this.cnt || 0) + n; if (this.p.count === false) return; S.out += n; S.byType[it.inner || it.type] = (S.byType[it.inner || it.type] || 0) + n; if (S.lead.length < 20000) { S.lead.push(t - it.t0); S.leadW.push(onTime(this.sim.cal.shift.win, t, this.sim.wk) - onTime(this.sim.cal.shift.win, it.t0, this.sim.wk)); S.va.push(it.va); } S.times.push(t); const b = Math.floor(t / 3600); S.bins[b] = (S.bins[b] || 0) + n; }
  clear() { super.clear(); this.cnt = 0; }
}

/* أسطول نقل: كلارك، هاند باليت، عربية، قطار، AGV */
class Fleet {
  constructor(sim, n) { this.sim = sim; this.id = n.id; this.name = n.name; this.p = n.p; this.cal = n.cal; this.home = [n.x || 0, n.z || 0]; this.V = []; for (let i = 0; i < Math.max(1, n.p.count | 0); i++) this.V.push({ i, x: this.home[0] + i * 1.6, z: this.home[1], busy: false, leg: null, load: [], bt: 0 }); this.Q = []; this.clear(); }
  clear() { this.km0 = 0; this.km1 = 0; this.trips = 0; this.moved = 0; this.waitS = 0; this.onT = 0; for (const v of this.V) { v.bt = 0; v.b0 = this.sim.t; } }
  // par = كام عربية تقدر تحمل من نفس المكان في نفس الوقت (واحدة لو مش مكتوب)
  ask(l) { const n = l.pend || 0, k = (l.min || 1) * (n + 1); if (n >= (l.par || 1) || l.A.avail(l) < k || l.B.free() < k) return; l.pend = n + 1; l.tq = this.sim.t; this.Q.push(l); this.sim.defer(() => this.dispatch()); if (l.par > 1) this.sim.defer(() => this.ask(l)); }
  // الموديل اللي فيه أقسام مرسومة: العربية بتلف في الممرات حوالين الأقسام
  dist(a, b) { const g = this.sim.grid; return g ? g.dist(a, b) : Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]); }
  dispatch() {
    if (!this.sim.isOn(this.cal)) return;
    while (this.Q.length) {
      const l = this.Q[0], fr = this.V.filter(v => !v.busy); if (!fr.length) return; this.Q.shift();
      const P = [l.A.x, l.A.z]; fr.sort((a, b) => this.dist([a.x, a.z], P) - this.dist([b.x, b.z], P)); this.trip(fr[0], l);
    }
  }
  move(v, to, sp, loaded, d, cb) { const j = (this.p.jam || 0) / 100, t = d / Math.max(sp, 0.01) * (1 + j * this.sim.moving); this.sim.moving++; v.leg = { x0: v.x, z0: v.z, x1: to[0], z1: to[1], t0: this.sim.t, t1: this.sim.t + t, loaded }; if (this.sim.grid) v.leg.g = this.sim.grid; loaded ? (this.km1 += d / 1000) : (this.km0 += d / 1000); this.sim.after(t, () => { this.sim.moving--; v.x = to[0]; v.z = to[1]; v.leg = null; cb(); }); }
  trip(v, l) {
    const p = this.p; v.busy = true; v.b0 = this.sim.t; const A = [l.A.x, l.A.z], B = [l.B.x, l.B.z], cap = l.cap || p.cap || 1;
    this.move(v, A, p.v0 || p.v || 1, false, this.dist([v.x, v.z], A), () => {
      this.waitS += this.sim.t - l.tq;
      const want = Math.min(cap, Math.max(1, l.B.free())); l.B.reserved += want;
      this.sim.after((p.load || 0), () => {
        let g = 0; while (g < want) { if (!l.A.avail(l)) break; const it = l.A.give(l); if (!it) break; l.A.nOut += it.n; v.load.push(it); g++; }
        l.B.reserved -= want - g; l.pend--; this.sim.defer(() => this.ask(l)); this.sim.defer(() => l.A.push());
        if (!g) return this.done(v);
        this.trips++;
        this.move(v, B, p.v1 || p.v || 1, true, l.dist || this.dist(A, B), () => this.sim.after((p.unload || 0), () => this.drop(v, l)));
      });
    });
  }
  drop(v, l) { const self = this; const f = () => { while (v.load.length) { const it = v.load[0]; l.B.reserved--; if (!l.B.canTake(it, l)) { l.B.reserved++; l.B.wait({ push: f }); return; } v.load.shift(); this.moved += it.n; l.B.nIn += it.n; l.B.take(it, l); } if (!v.fin) { v.fin = true; self.done(v); } }; v.fin = false; f(); }
  done(v) { v.bt += this.sim.t - Math.max(v.b0, this.sim.t0); v.busy = false; this.dispatch(); }
}

/* عمالة مشتركة بين محطات */
class Crew {
  constructor(sim, n) { this.sim = sim; this.id = n.id; this.name = n.name; this.p = n.p; this.cal = n.cal; this.x = n.x || 0; this.z = n.z || 0; this.M = []; for (let i = 0; i < Math.max(1, n.p.count | 0); i++) this.M.push({ i, x: this.x + i * 0.8, z: this.z, busy: false }); this.Q = []; this.bt = 0; this.wt = 0; this.wk = 0; this.asks = 0; }
  clear() { this.bt = this.wt = this.wk = this.asks = 0; for (const m of this.M) if (m.busy) m.b0 = this.sim.t; }
  ask(st, n, cb) { this.asks++; this.Q.push({ st, n: Math.min(n, this.M.length), cb, t: this.sim.t }); this.give(); }
  give() { while (this.Q.length) { const r = this.Q[0], f = this.M.filter(m => !m.busy); if (f.length < r.n) return; this.Q.shift(); const d = m => Math.abs(m.x - r.st.x) + Math.abs(m.z - r.st.z); f.sort((a, b) => d(a) - d(b)); const g = f.slice(0, r.n); let w = 0; for (const m of g) { m.busy = true; m.b0 = this.sim.t; const q = this.p.v > 0 ? d(m) / this.p.v : 0; m.leg = { x0: m.x, z0: m.z, x1: r.st.x, z1: r.st.z, t0: this.sim.t, t1: this.sim.t + q }; w = Math.max(w, q); m.x = r.st.x; m.z = r.st.z; } this.wt += this.sim.t - r.t; this.wk += w * g.length; r.cb({ g, walk: w }); } }
  back(w) { for (const m of w.g) { m.busy = false; m.leg = null; this.bt += this.sim.t - Math.max(m.b0, this.sim.t0); } this.sim.defer(() => this.give()); }
}
const KINDS = { source: Source, queue: Queue, station: Station, conveyor: Conveyor, sink: Sink };

/* فرق بين تشغيلتين بنفس الأرقام العشوائية: d الفرق، h هامشه، sure = الفرق أكبر من الصدفة */
export function paired(a, b, floor = 1) { const n = Math.min(a.length, b.length), D = Array.from({ length: n }, (_, i) => b[i] - a[i]), d = avg(D), sd = n > 1 ? Math.sqrt(D.reduce((q, x) => q + (x - d) ** 2, 0) / (n - 1)) : 0, h = n > 1 ? TT[Math.min(n - 1, 10)] * sd / Math.sqrt(n) : 0; return { d, h, sure: Math.abs(d) > Math.max(h, floor) }; }
/* ---------- تجميع النتايج ---------- */
const pct = (a, q) => { if (!a.length) return 0; const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
function collect(sim) {
  const T = sim.t - sim.t0, days = sim.wk > 6 ? T / DAY : wd(sim.t, sim.wk) - wd(sim.t0, sim.wk), S = sim.sum, set = sim.model.settings || {}, out = { T, days, events: sim.events, nodes: {}, fleets: {}, crews: {}, out: S.out, perDay: S.out / (days || 1), byType: S.byType, noDest: S.noDest, bins: S.bins, lead: { work: avg(S.leadW), avg: avg(S.lead), p50: pct(S.lead, .5), p95: pct(S.lead, .95), va: avg(S.va), n: S.lead.length }, wip: 0 };
  const g = []; for (let i = 1; i < S.times.length; i++) { const d = S.times[i] - S.times[i - 1]; if (d < 7200) g.push(d); } out.gap = avg(g);
  let kwh = 0;
  for (const n of sim.list) {
    const o = { k: n.k, own: n.own, ix: n.ix, name: n.name, in: n.nIn, out: n.nOut, scrap: n.scrap };
    if (n.k === 'station') {
      const a = {}; for (const s of n.S) { n.acct(s); for (const k in s.acc) a[k] = (a[k] || 0) + s.acc[k]; }
      const on = Object.keys(a).reduce((x, k) => x + (k === 'off' ? 0 : a[k]), 0) || 1; o.on = on; o.s = {}; for (const k of ['work', 'starve', 'block', 'down', 'setup', 'op']) o.s[k] = (a[k] || 0) / on;
      o.srv = n.S.length; o.cyc = n.cyc; o.ct = n.cyc ? n.ct / n.cyc : 0; o.setups = n.setups; o.fails = n.fails; o.byType = n.byType; o.miss = {}; for (const k in n.miss) o.miss[k] = n.miss[k] / on; o.rework = n.rew || 0; if (n.keep) o.log = n.log;
      if (n.p.kw || n.p.kwIdle) { o.kwh = (a.work || 0) / 3600 * (n.p.kw || 0) + ((a.starve || 0) + (a.block || 0) + (a.setup || 0) + (a.op || 0) + (a.down || 0)) / 3600 * (n.p.kwIdle || 0); kwh += o.kwh; }
      out.wip += n.S.reduce((x, s) => x + s.items.length, 0);
    } else if (n.k === 'conveyor') { n.adv(); const on = (n.st.work + n.st.block + n.st.starve + (n.st.down || 0)) || 1; o.s = { work: n.st.work / on, block: n.st.block / on, starve: n.st.starve / on, down: (n.st.down || 0) / on }; o.avg = n.area / (T || 1); o.cap = n.cap; out.wip += n.I.length; if (n.rigid) { o.rigid = 1; o.stops = n.stops / (days || 1); o.hole = n.hole / on; o.exit = n.exit / on; o.by = n.by.map(b => ({ slow: b.slow / on, miss: b.miss / on, down: b.down / on, n: b.n / (days || 1) })); } }
    else if (n.k === 'queue') { n.tick(); const on = days * onSeconds(set, n.cal) || 1; o.avg = n.area / (T || 1); o.max = n.max; o.end = n.q.length; o.wait = n.wn ? n.wsum / n.wn : 0; o.cap = n.p.cap || 0; o.full = n.full / on; o.empty = n.empty / on; out.wip += n.q.length; }
    else if (n.k === 'sink') { o.cnt = n.cnt || 0; }
    else if (n.k === 'source') { n.tick(); o.back = n.back ? n.back.length : 0; o.mode = n.p.mode; o.inside = n.area / (T || 1); if (n.M) { o.back = n.M.reduce((a, m) => a + m.B.length, 0); o.mats = n.M.map(m => ({ type: m.type, back: m.B.length, got: m.got / (days || 1) })); } }
    out.nodes[n.id] = o;
  }
  for (const id in sim.fleets) { const f = sim.fleets[id], on = days * onSeconds(set, f.cal) * f.V.length || 1; let b = 0; for (const v of f.V) b += v.bt + (v.busy ? sim.t - Math.max(v.b0, sim.t0) : 0); out.fleets[id] = { name: f.name, n: f.V.length, use: Math.min(1, b / on), km0: f.km0, km1: f.km1, trips: f.trips, moved: f.moved, wait: f.trips ? f.waitS / f.trips : 0, cost: (f.km0 + f.km1) * (f.p.cost || 0), queue: f.Q.length }; }
  for (const id in sim.crews) { const c = sim.crews[id], on = days * onSeconds(set, c.cal) * c.M.length || 1; let b = c.bt; for (const m of c.M) if (m.busy) b += sim.t - Math.max(m.b0, sim.t0); out.crews[id] = { name: c.name, n: c.M.length, use: Math.min(1, b / on), wait: c.asks ? c.wt / c.asks : 0, walk: c.wk }; }
  out.kwh = kwh; out.kwhCost = kwh * (set.kwhPrice || 0); out.transCost = Object.values(out.fleets).reduce((a, f) => a + f.cost, 0);
  return out;
}

/* امتى المصنع بيستقر؟ تشغيلة استكشاف: لو المخزون والإنتاج ثبتوا بدري بنقيس من هناك، ولو بيتموجوا بنطول، ولو المخزون بيزيد لآخرها بنقول */
const EVMAX = 6e6;
export function settle(model, o = {}) {
  const s = model.settings || {}, w0 = o.warm ?? s.warm ?? .5, days = o.days ?? s.days ?? 3; if (s.auto === false) return { warm: w0, days, auto: false };
  const sim = new Sim(model, o.seed || 11), W = [], O = []; let was = 0; const go = to => { while (W.length < to && sim.events < EVMAX) { sim.run(wt(W.length + 1, sim.wk)); W.push(sim.inside()); O.push(sim.sum.out - was); was = sim.sum.out; } };
  const near = (a, b, p, k) => Math.abs(a - b) <= Math.max(k, p * Math.max(Math.abs(a), Math.abs(b))), M = (A, a, b) => avg(A.slice(a, b)), first = (A, from, p, k) => { const z = M(A, from), i = A.findIndex((_, i) => A.slice(i, i + 2).every(v => near(v, z, p, k))); return i < 0 ? from : i; };
  go(9); const n = W.length; if (n === 9 && near(M(W, 3, 6), M(W, 6, 9), .03, 3) && near(M(O, 3, 6), M(O, 6, 9), .02, 3) && Math.max(...O.slice(3)) - Math.min(...O.slice(3)) <= Math.max(6, .06 * M(O, 3))) return { warm: Math.max(w0, Math.min(3, Math.max(first(W, 3, .05, 3), first(O, 3, .05, 4)))), days, auto: true };
  go(48); const N = W.length, h = Math.floor(N / 2); let b = 0, bv = Infinity; for (let i = 0; i <= h; i++) { const A = O.slice(i), m = avg(A), v = A.reduce((a, x) => a + (x - m) ** 2, 0) / A.length ** 2; if (v < bv) { bv = v; b = i; } }
  const q = Math.floor(N / 4), late = M(W, N - q), mid = M(W, N - 2 * q, N - q), early = M(W, N - 3 * q, N - 2 * q), grow = late > mid * 1.04 + 4 && mid > early * 1.04 + 4; return { warm: Math.max(w0, Math.min(h, Math.max(b, first(W, h, .15, 5)))), days: Math.max(days, 28), auto: true, long: true, grow };
}
/* تشغيلة كاملة: تسخين، قياس، وعدد مرات بأرقام عشوائية مختلفة */
export function plan(model, o = {}) { const s = model.settings || {}, P = o.plan || (o.warm != null || o.days != null ? { warm: o.warm ?? s.warm ?? .5, days: o.days ?? s.days ?? 3 } : settle(model, o)); return { ...P, reps: o.reps ?? P.reps ?? s.reps ?? 3 }; }
export function experiment(model, o = {}) {
  const P = plan(model, o), w = week(model.settings), R = [];
  for (let i = 0; i < P.reps; i++) { const sim = new Sim(model, (o.seed || 11) + i * 101); if (o.log && i === 0) for (const n of sim.list) if (n.k === 'station') n.keep = true; sim.run(wt(P.warm, w)); sim.reset(); sim.run(wt(P.warm + P.days, w)); R.push(sim.stats()); }
  const out = combine(R); out.plan = P; if (o.each) out.each = R; return out;
}
const TT = [0, 12.71, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228];
export function combine(R) {
  const base = R[0], n = R.length, x = R.map(r => r.perDay), m = avg(x), sd = n > 1 ? Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0;
  const mix = (sel) => avg(R.map(sel)); const out = JSON.parse(JSON.stringify(base)); out.reps = n; out.x = x; out.perDay = m; out.ci = n > 1 ? (TT[Math.min(n - 1, 10)] * sd) / Math.sqrt(n) : 0;
  for (const k of ['kwh', 'kwhCost', 'transCost', 'wip', 'gap', 'out']) out[k] = mix(r => r[k]);
  for (const k of ['avg', 'p50', 'p95', 'va', 'work']) out.lead[k] = mix(r => r.lead[k]);
  for (const id in out.nodes) { const o = out.nodes[id]; for (const k of ['in', 'out', 'scrap', 'ct', 'avg', 'max', 'end', 'wait', 'full', 'empty', 'kwh', 'setups', 'fails', 'cnt', 'rework', 'stops', 'hole', 'exit', 'inside', 'back']) if (typeof o[k] === 'number') o[k] = mix(r => r.nodes[id][k] || 0); if (o.by) o.by.forEach((b, i) => { for (const k in b) b[k] = mix(r => r.nodes[id].by[i][k] || 0); }); if (o.s) for (const k in o.s) o.s[k] = mix(r => r.nodes[id].s[k] || 0); if (o.miss) { const ks = new Set(R.flatMap(r => Object.keys(r.nodes[id].miss))); for (const k of ks) o.miss[k] = mix(r => r.nodes[id].miss[k] || 0); } }
  for (const g of ['fleets', 'crews']) for (const id in out[g]) for (const k of ['use', 'km0', 'km1', 'trips', 'moved', 'wait', 'cost', 'walk']) if (typeof out[g][id][k] === 'number') out[g][id][k] = mix(r => r[g][id][k]);
  return out;
}
