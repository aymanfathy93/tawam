// التحليل: مين الخناقة وليه، تجربة الحلول تلقائي، الملاحظات، وبيانات خريطة القيمة وتوازن الأزمنة
import { experiment, compile, mean, onSeconds, scaleDist, rigid, paired, dayHours, shiftsOf } from './engine.js'; import { kindOf } from './balance/balance-core.js';
import { KEYF, ASSETS, typeName } from './assets.js';
export const clone = x => JSON.parse(JSON.stringify(x));
export const shiftSec = m => onSeconds(m.settings, 'shift');
export const target = (m, R) => m.settings.target > 0 ? m.settings.target : (R ? R.perDay : 0);
export const takt = m => m.settings.target > 0 ? shiftSec(m) / m.settings.target : 0;
export const nodeOf = (m, id) => { const [a, b] = String(id).split('/'); const n = m.nodes.find(x => x.id === a); const st = b && b[0] === 's' && n ? n.p.stations.slice().sort((x, y) => x.pos - y.pos)[+b.slice(1)] : null; return { n, st, ix: st ? +b.slice(1) : null }; };
export const nameOf = (m, id) => { const { n, st } = nodeOf(m, id); return !n ? id : st ? st.name : n.name; };

/* تعديل على نسخة من الموديل: ops = [{id, k, v}] و id ممكن يكون محطة جوه خط (n5/s3). ممكن كمان {set, v} للإعدادات و{link, k, v} للوصلات و{id, job, k, v} لأمر حقن و{id, task, v} لعملية جوه محطة */
export const sum = (L, f = x => x) => L.reduce((a, x) => a + f(x), 0);
export function setTime(p, v) { const a = mean(p.time), b = mean(v); p.time = v; if (p.tasks && p.tasks.length && a > 0 && b > 0) p.tasks = p.tasks.map(q => ({ ...q, time: +(q.time * b / a).toFixed(3) })); if (p.tb && a > 0) p.tb = Object.fromEntries(Object.entries(p.tb).map(([k, x]) => [k, scaleDist(x, b / a)])); }
// توريد أسرع 25%: كل الخامات اللي بتوصل عنده
const faster = (id, p) => [{ id, k: 'every', v: scaleDist(p.every, .8) }, ...(p.mode === 'rate' && p.more || []).map((x, mat) => ({ id, mat, k: 'every', v: scaleDist(x.every, .8) }))];
export function apply(m, ops) {
  const q = clone(m);
  for (const o of ops) {
    if (o.set) { if (o.set === 'brk') q.settings.breaks = [{ at: 4, ...((q.settings.breaks || [])[0] || {}), min: o.v }, ...(q.settings.breaks || []).slice(1)]; else q.settings[o.set] = o.v; continue; } if (o.link) { const l = q.links.find(x => x.id === o.link); if (l) l[o.k] = o.v; continue; }
    const { n, st } = nodeOf(q, o.id); if (!n) continue; const p = st || n.p;
    if (o.k === 'job') { const from = p.jobs.splice(o.j, 1)[0]; const T = q.nodes.find(x => x.id === o.to); if (from && T) { T.p.jobs.push(from); reroute(q, n, T, from.type); } } else if (o.mat != null) { if (p.more && p.more[o.mat]) { const z = p.more[o.mat] = { ...p.more[o.mat], [o.k]: o.v }; if (o.v == null) delete z[o.k]; } } else if (o.job != null) { if (p.jobs && p.jobs[o.job]) p.jobs[o.job] = { ...p.jobs[o.job], [o.k]: o.v }; }
    else if (o.task != null) { if (p.tasks && p.tasks[o.task]) { const a = sum(p.tasks, x => x.time); p.tasks = p.tasks.map((x, i) => i === o.task ? { ...x, time: o.v } : x); const b = sum(p.tasks, x => x.time); if (a > 0) p.time = typeof p.time === 'number' ? b : scaleDist(p.time, b / a); } }
    else if (o.k === 'time') setTime(p, o.v); else p[o.k] = o.v;
  }
  return q;
}
// لو اسطمبة اتنقلت لماكينة تانية، لازم مخزن الماكينة دي يخدم نفس الصنف
function reroute(q, A, B, type) { const last = id => { let cur = id, g = 0; while (g++ < 12) { const l = q.links.find(x => x.a === cur && !(x.types && x.types.length)); if (!l) break; cur = l.b; } return cur; }; const a = last(A.id), b = last(B.id); const nA = q.nodes.find(n => n.id === a), nB = q.nodes.find(n => n.id === b); for (const l of q.links) if (l.a === a && l.types && l.types.includes(type)) l.a = b; if (nA && nB && nA.p.inits) { const i = nA.p.inits.findIndex(z => z.type === type); if (i >= 0) (nB.p.inits = nB.p.inits || []).push(nA.p.inits.splice(i, 1)[0]); } if (nB && nB.k === 'queue') nB.p.mixed = true; }

/* حمل كل محطة لو المستهدف اتحقق */
export function loads(m, R) {
  const T = target(m, R), k = R.perDay > 0 ? T / R.perDay : 0, out = [];
  for (const id in R.nodes) {
    const o = R.nodes[id]; if (o.k !== 'station') continue; const { n, st } = nodeOf(m, id), p = st || n.p; let load, eq;
    const on = onSeconds(m.settings, n.p.cal) * (o.srv || 1);
    if (p.jobs && p.jobs.length && p.daily) load = p.jobs.reduce((a, j) => a + j.qty / (1 - (j.scrap || 0) / 100) / (j.out || 1) * j.ct / ((p.eff || 100) / 100) + (p.jobs.length > 1 ? j.setup || 0 : 0), 0) / on;
    else load = (o.s.work + o.s.down + o.s.setup) * k;
    const tk = takt(m) || shiftSec(m) / (R.perDay || 1);
    eq = load * tk; const pure = o.s.work * k * tk;
    out.push({ id, own: n.id, n, st, name: st ? st.name : n.name, load, eq, pure, down: o.s.down * k * tk, setup: o.s.setup * k * tk, s: o.s, ct: o.ct, src: (st ? st.src || {} : n.src || {}).time, pull: !!p.pull, wsrc: ((st ? st.src : n.src) || {}).workers, workers: p.workers || 1, srv: o.srv || 1, jobs: !!p.jobs });
  }
  return out;
}

/* نمشي من التسليم لورا لحد اللي معطل فعلا */
export function trace(m, R) { const w = walkBack(m, R); return R.neck ? { chain: path(m, R, R.neck.id) || w.chain, cause: R.neck.id ? R.neck : null, first: w.cause } : w; }
// من الاختناق لقدام: مين واقف مستنيه
function path(m, R, id) { if (!id) return null; const out = []; let cur = String(id).split('/')[0], g = 0; const seen = new Set(); while (cur && !seen.has(cur) && g++ < 60) { seen.add(cur); const L = m.links.filter(l => l.a === cur && l.role !== 'rework'), l = L.find(x => x.main) || L[0]; if (!l) break; const b = m.nodes.find(n => n.id === l.b), at = l.st != null ? `${l.b}/s${l.st}` : l.b, o = R.nodes[at]; if (b && (l.st != null || (b.k === 'station' && m.links.filter(x => x.b === b.id).length > 1)) && o && o.miss) out.unshift({ id: at, miss: l.id, share: o.miss[l.id] || 0, starve: o.s ? o.s.starve : 0 }); cur = l.b; } return out; }
/* الاختناق بيتأكد بالتجربة: بنقلل زمن كل مرشح 20% لوحده، واللي بيزود الإنتاج فعلا هو الاختناق */
export function relief(m, id) {
  const { n, st } = nodeOf(m, id); if (!n) return null; const p = st || n.p;
  if (n.k === 'fleet') return [{ id, k: 'v0', v: (p.v0 || p.v || 1) * 1.25 }, { id, k: 'v1', v: (p.v1 || p.v || 1) * 1.25 }, { id, k: 'load', v: (p.load || 0) * .8 }, { id, k: 'unload', v: (p.unload || 0) * .8 }]; if (n.k === 'crew') return [{ id, k: 'count', v: (p.count | 0) + 1 }];
  if (n.k === 'conveyor' || (n.k === 'line' && !st)) return [{ id, k: 'v', v: (p.v || .1) * 1.25 }]; if (n.k === 'source') return [...(p.every ? faster(id, p) : []), ...(p.perDay ? [{ id, k: 'perDay', v: Math.round(p.perDay * 1.25) }] : []), ...(p.wip ? [{ id, k: 'wip', v: Math.ceil(p.wip * 1.25) }] : [])];
  return p.jobs ? [{ id, k: 'jobs', v: p.jobs.map(j => ({ ...j, ct: j.ct * .8 })) }] : [{ id, k: 'time', v: scaleDist(p.time, .8) }];
}
const kindAt = (m, R, id) => { const { n } = nodeOf(m, id), o = R.nodes[id]; if (!n) return 'slow'; if (n.k === 'fleet') return 'fleet'; if (n.k === 'crew') return 'op'; if (id === n.id && (n.k === 'conveyor' || n.k === 'line')) return 'belt'; if (n.k === 'source') return 'supply'; return o && o.s ? o.s.setup > (n.p.jobs ? .12 : .2) ? 'setup' : o.s.down > .25 ? 'down' : 'slow' : 'slow'; };
export const floorOf = v => Math.max(1, Math.abs(v) * .004);
export function neck(m, R, o = {}) {
  const w = walkBack(m, R).cause; if (!(R.perDay > 0)) return { ...(w || {}), sure: false }; const say = o.say || (() => { }), act = s => s.work + s.down + s.setup, C = [], put = id => { if (id && !C.includes(id)) C.push(id); };
  const S = Object.entries(R.nodes).filter(([id, x]) => x.k === 'station' && x.cyc > 0 && !(nodeOf(m, id).st || nodeOf(m, id).n.p).pull).map(([id, x]) => [id, act(x.s)]).sort((a, b) => b[1] - a[1]), mx = S.length ? S[0][1] : 0;
  if (w && w.kind !== 'demand') put(w.id); for (const [id, a] of S.filter(x => x[1] > mx * .72).slice(0, o.max || 9)) put(id);
  // أول محطة في كل خط من ناحية الحمل بتدخل المقارنة حتى لو باينة فاضية
  for (const own of new Set(S.map(([id]) => id.split('/')[0]))) { const f = S.find(([id]) => id.split('/')[0] === own); if (f && f[1] > mx * .5 && C.length < (o.max || 9) + 4) put(f[0]); }
  for (const id in R.fleets) if (R.fleets[id].use > .6) put(id); for (const id in R.crews) if (R.crews[id].use > .6) put(id);
  for (const n of m.nodes) { if (n.k === 'source' && (n.p.mode === 'rate' || n.p.perDay || n.p.wip) && C.length < 14) put(n.id); if (n.k === 'conveyor' && R.nodes[n.id] && R.nodes[n.id].in / R.days > onSeconds(m.settings, n.p.cal) * (n.p.v || .1) / (n.p.pitch || .8) * .85) put(n.id); if (n.k === 'line' && w && w.id === n.id) put(n.id); }
  const one = { plan: { ...R.plan, reps: 1 }, seed: o.seed }, full = { plan: { ...R.plan, reps: R.reps }, seed: o.seed }, x0 = (R.x || [R.perDay])[0], fl = floorOf(R.perDay), T = []; let k = 0;
  for (const id of C) { say(++k / (C.length + 3)); const q = relief(m, id); if (q && q.length) T.push({ id, g: experiment(apply(m, q), one).perDay - x0 }); }
  T.sort((a, b) => b.g - a.g); const mk = (id, g, x = {}) => ({ id, kind: w && w.id === id ? w.kind : kindAt(m, R, id), gain: g, ...x });
  for (const t of T.slice(0, 2)) { if (!(t.g > fl)) break; const d = R.reps > 1 && !o.quick ? paired(R.x, experiment(apply(m, relief(m, t.id)), full).x, fl) : { d: t.g, sure: true }; if (d.sure && d.d > 0) return mk(t.id, d.d, { sure: true, tested: T }); }
  if (w && w.kind === 'demand') return { ...w, sure: true, tested: T };
  // محطتين أو أكتر متساويين: واحدة لوحدها مش بتفرق، مع بعض بيفرقوا
  const E = S.filter(x => x[1] > mx * .9).slice(0, 6).map(x => x[0]); if (E.length > 1) { const d = paired(R.x || [R.perDay], experiment(apply(m, E.flatMap(id => relief(m, id))), full).x, fl); if (d.sure && d.d > 0) return mk(E[0], d.d, { sure: true, tie: E.slice(1), tested: T }); }
  return { ...(w || (S[0] ? mk(S[0][0], 0) : { id: null })), sure: false, tested: T };
}
function walkBack(m, R) {
  const C = compile(m), I = {}, chain = []; for (const l of C.L) (I[l.b] = I[l.b] || []).push(l);
  let sk = null; for (const id in R.nodes) if (R.nodes[id].k === 'sink') { const n = m.nodes.find(x => x.id === id); if (n && n.p.count !== false && (!sk || R.nodes[id].cnt > R.nodes[sk].cnt)) sk = id; }
  if (!sk) return { chain, cause: null };
  let id = sk, seen = new Set(), via = null, cand = null; const act = s => s.work + s.down + s.setup;
  const done = (kind, x) => ({ chain, cause: { id: x || id, kind } });
  while (id && !seen.has(id)) {
    seen.add(id); const o = R.nodes[id]; if (!o) break; const L = I[id] || [];
    if (o.rigid) { // المنتج ثابت على السير: مين بيوقف الخط، ولا الخط مستني من أوله؟
      const B = o.by.map((b, i) => ({ ...b, i, all: b.slow + b.miss + b.down, act: act(R.nodes[o.own + '/s' + i].s) })).sort((a, b) => b.act - a.act), b = B[0], tot = B.reduce((a, x) => a + x.all, 0), sid = o.own + '/s' + b.i, so = R.nodes[sid]; via = L.slice().sort((x, y) => (R.nodes[x.a]?.s?.starve || 0) - (R.nodes[y.a]?.s?.starve || 0))[0] || null;
      const ms = B.slice().sort((x, y) => y.miss - x.miss)[0], mid = o.own + '/s' + ms.i, mo = R.nodes[mid], E = Object.entries((mo && mo.miss) || {}).sort((x, y) => y[1] - x[1])[0];
      if (E && ms.miss > .05 && ms.miss >= o.hole && b.act < .985) { const l = (I[mid] || []).find(x => x.id === E[0]); if (l) { chain.push({ id: mid, starve: mo.s.starve, act: act(mo.s), miss: l.id, share: ms.miss }); via = l; } }
      else if (o.hole < .05 || !via) { if (tot < .02) return o.exit < .02 ? done('belt', o.own) : cand ? done(cand.kind, cand.id) : done('belt', o.own); chain.push({ id: sid, starve: so.s.starve, act: act(so.s) }); return done(so.s.down > .25 ? 'down' : so.s.setup > .2 ? 'setup' : 'slow', sid); }
      else { const a = act(so.s); if (a > .55 && (!cand || a > cand.a + .02)) cand = { a, id: sid, kind: so.s.down > .25 ? 'down' : 'slow' }; }
    } else
    if (o.k === 'station') {
      const s = o.s, p = nodeOf(m, id).st || nodeOf(m, id).n.p; chain.push({ id, starve: s.starve, act: act(s) });
      if (s.op > .25 && s.op > s.starve) return done('op');
      if (p.jobs) return done(s.setup > .12 ? 'setup' : s.down > .2 ? 'down' : 'slow');
      if (p.pull && s.starve < .03) return done('demand');
      if (!p.pull) { const a = act(s); if (a > .55 && (!cand || a > cand.a + .02)) cand = { a, id, kind: s.down > .25 ? 'down' : s.setup > .2 ? 'setup' : 'slow' }; if (a > .96 || s.starve < .04) return cand ? done(cand.kind, cand.id) : done('slow'); }
      let l = L.find(x => x.main) || L[0], best = 0; for (const q of L) { const w = o.miss && o.miss[q.id] || 0; if (w > best && w > s.starve * .4) { best = w; l = q; } }
      if (best) { chain[chain.length - 1].miss = l.id; chain[chain.length - 1].share = best; }
      if (!l) return cand ? done(cand.kind, cand.id) : done('slow'); via = l;
    } else if (o.k === 'source') return cand ? done(cand.kind, cand.id) : done('supply');
    else { if (o.k === 'conveyor') { const n = nodeOf(m, id).n, cap = onSeconds(m.settings, n.p.cal) * (n.p.v || .1) / (n.p.pitch || .8); if (R.nodes[id].in / R.days > cap * .93 && R.perDay > 0) return done('belt', n.id); } via = L.length > 1 ? L.slice().sort((a, b) => (R.nodes[a.a]?.s?.starve || 0) - (R.nodes[b.a]?.s?.starve || 0))[0] : L[0]; }
    if (!via) return done('supply');
    if (via.via) { const A = R.nodes[via.a], F = R.fleets[via.via]; if (F && F.use > .85 && A && (A.k !== 'queue' || A.avg > (via.min || 1))) return done('fleet', via.via); }
    id = via.a;
  }
  return { chain, cause: null };
}

/* نقل عمليات كاملة لمحطة جنبها: آخر عمليات لقدام أو أول عمليات لورا، عشان الترتيب ما يتكسرش */
export function moveTasks(A, B, fwd) {
  const T = A.tasks; if (!T || T.length < 2) return null; const wa = A.workers || 1, wb = B.workers || 1, U = B.tasks && B.tasks.length ? B.tasks : [{ name: B.name, time: mean(B.time), est: (B.src || {}).time === 'e' ? 1 : 0 }], ta = sum(T, x => x.time), tb = sum(U, x => x.time); let best = null;
  for (let k = 1; k < T.length; k++) { const M = fwd ? T.slice(T.length - k) : T.slice(0, k), s = sum(M, x => x.time), z = Math.max((ta - s) / wa, (tb + s) / wb); if (z < ta / wa * .97 && (!best || z < best.z)) best = { z, M, s }; } if (!best) return null; const { M, s } = best, a = fwd ? T.slice(0, T.length - M.length) : T.slice(M.length), b = fwd ? [...M, ...U] : [...U, ...M];
  return { names: M.map(x => x.name), a, b, ta: scaleDist(A.time, (ta - s) / ta), tb: scaleDist(B.time, (tb + s) / tb) };
}
// أول مكان تبص فيه عشان تقلل الزمن: انتظار، مشي ومناولة، فحص، ربط، وإلا أطول عملية
const FAST = /ربط|مسامير|مسمار|صامول|شد|screw|bolt|fasten|tight/i, WALK = /مشي|walk/i;
export function lookAt(p, en) {
  const t = (a, b) => en ? b : a, T = (p.tasks || []).filter(x => x.time > 0); if (T.length < 1) return t('قسم زمنها لعمليات الأول، عشان يبان المشي والانتظار والربط', 'Split its time into operations first, so walking, waiting and fastening show');
  const G = { wait: [], move: [], insp: [], fast: [] }; for (const x of T) { const k = kindOf(x); (k === 'wait' ? G.wait : k === 'move' || WALK.test(x.name) ? G.move : k === 'insp' ? G.insp : FAST.test(x.name) ? G.fast : []).push(x); }
  const N = { wait: ['الانتظار', 'waiting'], move: ['المشي والمناولة', 'walking and handling'], insp: ['الفحص', 'inspection'], fast: ['الربط', 'fastening'] }, k = ['wait', 'move', 'fast', 'insp'].find(k => sum(G[k], x => x.time) > .12 * sum(T, x => x.time)); const L = k ? G[k] : T, x = L.slice().sort((a, b) => b.time - a.time)[0]; return k ? t(`ابدأ بـ${N[k][0]}: «${x.name}» (${fx(x.time)} ثانية)`, `Start with ${N[k][1]}: “${x.name}” (${fx(x.time)} s)`) : t(`ابدأ بأطول عملية: «${x.name}» (${fx(x.time)} ثانية)`, `Start with the longest operation: “${x.name}” (${fx(x.time)} s)`);
}
/* حلول من غير شرا: وقت أطول بنفس الماكينات */
export function timeFixes(m, en) { const s = m.settings, h = s.hours || 8, n = shiftsOf(s), t = (a, b) => en ? b : a, F = [], add = (key, label, ops) => F.push({ key, label, ops, cost: 1, ot: 1, at: 'settings' }); for (const d of [2, 4]) if (h + d <= 12 && (h + d) * n <= 24) add('hours' + d, t(`وردية ${h + d} ساعة بدل ${h}`, `${h + d}-hour shift, not ${h}`), [{ set: 'hours', v: h + d }]); if (n < 3 && h * (n + 1) <= 24) add('shift', n === 1 ? t('وردية تانية', 'A second shift') : t('وردية تالتة', 'A third shift'), [{ set: 'shifts', v: n + 1 }]); return F; }

/* الحلول اللي تنفع لكل سبب */
export function fixes(m, R, cause, en) {
  if (!cause) return []; const t = (a, b) => en ? b : a, F = [], { n, st } = nodeOf(m, cause.id); if (!n) return []; const p = st || n.p, nm = st ? st.name : n.name, id = cause.id, add = (key, label, ops, cost) => F.push({ key, label, ops, cost, at: id });
  if (n.k === 'fleet') { add('count', t(`زيادة ${nm} واحد`, `One more: ${nm}`), [{ id, k: 'count', v: (n.p.count | 0) + 1 }], 2); add('cap', t(`مضاعفة حمولة ${nm}`, `Double the load of ${nm}`), [{ id, k: 'cap', v: n.p.cap * 2 }], 1); add('load', t(`تقليل زمن التحميل والتنزيل للنص: ${nm}`, `Halve loading and unloading: ${nm}`), [{ id, k: 'load', v: n.p.load / 2 }, { id, k: 'unload', v: n.p.unload / 2 }], 1); return F; }
  if (cause.kind === 'belt') { add('v', t(`زيادة سرعة ${nm} 25%`, `Run ${nm} 25% faster`), [{ id: n.id, k: 'v', v: n.p.v * 1.25 }], 1); return F; }
  if (cause.kind === 'supply') { if (n.p.every) add('every', t(`توريد أسرع 25%: ${nm}`, `25% faster supply: ${nm}`), faster(id, n.p), 1); if (n.p.perDay) add('perDay', t(`زيادة كمية التوريد 25%: ${nm}`, `25% more supply: ${nm}`), [{ id, k: 'perDay', v: Math.round(n.p.perDay * 1.25) }], 1); return F; }
  if ((n.k !== 'station' && !st) || cause.kind === 'demand') return F;
  if (p.crew && cause.kind === 'op') { const c = m.nodes.find(x => x.id === p.crew); if (c) add('crew', t(`زيادة عامل في ${c.name}`, `One more person in ${c.name}`), [{ id: c.id, k: 'count', v: (c.p.count | 0) + 1 }], 1); }
  if (p.jobs) {
    if (p.jobs.length > 1) { const L = loads(m, R).filter(x => x.jobs && x.own !== n.id); p.jobs.forEach((j, i) => { for (const q of L.filter(q => q.n.p.ton >= (p.ton || 0) * .5 && q.n.p.ton <= (p.ton || 0) * 1.35).sort((a, b) => a.load - b.load).slice(0, 2)) add('move' + i + q.own, t(`نقل ${j.name || typeName(j.type)} لـ ${q.name}`, `Move ${j.name || typeName(j.type, 1)} to ${q.name}`), [{ id, k: 'job', j: i, to: q.own }], 1); }); }
    add('jsetup', t(`تقليل زمن تغيير الاسطمبة للنص: ${nm}`, `Halve the mould change: ${nm}`), [{ id, k: 'jobs', v: p.jobs.map(j => ({ ...j, setup: (j.setup || 0) / 2 })) }], 1); add('jct', t(`تقليل زمن الدورة 10%: ${nm}`, `10% shorter cycle: ${nm}`), [{ id, k: 'jobs', v: p.jobs.map(j => ({ ...j, ct: j.ct * .9 })) }], 1); if (p.eff && p.eff < 92) add('eff', t(`رفع كفاءة ${nm} لـ 92%`, `Raise ${nm} efficiency to 92%`), [{ id, k: 'eff', v: 92 }], 1); return F;
  }
  if (p.mttr && cause.kind === 'down') { add('mttr', t(`تقليل زمن الإصلاح للنص: ${nm}`, `Halve repair time: ${nm}`), [{ id, k: 'mttr', v: p.mttr / 2 }], 1); add('mtbf', t(`صيانة تضاعف الفترة بين الأعطال: ${nm}`, `Maintenance doubling time between failures: ${nm}`), [{ id, k: 'mtbf', v: p.mtbf * 2 }], 1); }
  if (p.setup && cause.kind === 'setup') add('setup', t(`تقليل زمن تغيير الموديل للنص: ${nm}`, `Halve changeover: ${nm}`), [{ id, k: 'setup', v: p.setup / 2 }], 1);
  if (st) {
    const S = n.p.stations.slice().sort((a, b) => a.pos - b.pos), i = nodeOf(m, id).ix;
    for (const j of [i - 1, i + 1]) { const g = S[j] && moveTasks(S[i], S[j], j > i); if (g) add('shift' + j, t(`نقل ${g.names.map(x => `«${x}»`).join(' و')} من ${nm} لـ ${S[j].name}`, `Move ${g.names.map(x => `“${x}”`).join(' and ')} from ${nm} to ${S[j].name}`), [{ id, k: 'tasks', v: g.a }, { id, k: 'time', v: g.ta }, { id: `${n.id}/s${j}`, k: 'tasks', v: g.b }, { id: `${n.id}/s${j}`, k: 'time', v: g.tb }], 0); }
    add('workers', t(`زيادة عامل: ${nm}`, `One more worker: ${nm}`), [{ id, k: 'workers', v: (p.workers || 1) + 1 }], 1);
  } else { add('servers', t(`زيادة ماكينة أو محطة: ${nm}`, `One more machine: ${nm}`), [{ id, k: 'servers', v: (p.servers || 1) + 1 }], 3); if (!p.cal || p.cal === 'shift') add('cal', t(`تشغيل ${nm} لـ ${m.settings.plasticHours || 21} ساعة بدل الوردية`, `Run ${nm} for ${m.settings.plasticHours || 21} hours`), [{ id, k: 'cal', v: 'plastic' }], 2); }
  add('time', t(`تقليل زمن الدورة 20%: ${nm}`, `20% shorter cycle: ${nm}`), [{ id, k: 'time', v: scaleDist(p.time, .8) }], 1); F[F.length - 1].look = lookAt(p, en);
  if (p.scrap > 1) add('scrap', t(`تقليل الهالك للنص: ${nm}`, `Halve scrap: ${nm}`), [{ id, k: 'scrap', v: p.scrap / 2 }], 1);
  return F;
}
export const slim = r => ({ perDay: r.perDay, ci: r.ci, x: r.x, lead: r.lead.avg, wip: r.wip, transCost: r.transCost / (r.days || 1), kwh: r.perDay ? r.kwh / r.days / r.perDay : 0, gap: r.gap });

/* التجارب التلقائية: كل حل بنفس عدد مرات الأساس ونفس الأرقام العشوائية، فالفرق حقيقي مش صدفة */
export const versus = (b, r) => paired(b.x || [b.perDay], r.x || [r.perDay], floorOf(b.perDay));
export function auto(m, R, o = {}) {
  const say = o.say || (() => { }), en = o.en, t = (a, b) => en ? b : a, ex = { plan: { ...R.plan, reps: R.reps } }, T = m.settings.target || 0, B = slim(R); if (!R.neck) R.neck = neck(m, R); const out = { base: B, cause: trace(m, R), tests: [], sens: [], save: [], plan: [] };
  const one = { plan: { ...R.plan, reps: 1 } }, x0 = r => (r.x || [r.perDay])[0], run = q => slim(experiment(q, ex)), test = f => { const r = run(apply(m, f.ops)); return { ...f, r, d: versus(B, r) }; };
  const cause = out.cause.cause, tie = (cause && cause.tie || []).flatMap(id => fixes(m, R, { id, kind: 'slow' }, en).filter(f => f.key === 'time' || /^shift/.test(f.key))).slice(0, 3), tests = [...fixes(m, R, cause, en), ...tie, ...(cause && cause.kind === 'demand' ? [] : timeFixes(m, en))], L = loads(m, R).sort((a, b) => b.load - a.load), ids = [...new Set([...(cause && R.nodes[cause.id] && R.nodes[cause.id].k === 'station' ? [cause.id] : []), ...L.filter(x => !x.jobs && !x.pull).map(x => x.id)])].slice(0, 5), top = ids.map(i => L.find(x => x.id === i)).filter(x => x && !x.jobs && !x.pull); let k = 0; const all = tests.length + top.length + 4 + 6 * 3, tick = s => say(Math.min(.98, ++k / all), s);
  for (const f of tests) { tick(f.label); out.tests.push(test(f)); }
  out.tests.sort((a, b) => (b.d.sure ? b.r.perDay : R.perDay) - (a.d.sure ? a.r.perDay : R.perDay) || a.cost - b.cost);
  // حساسية: زمن المحطة لو زاد 20%
  for (const x of top) { tick(t('حساسية ', 'Sensitivity ') + x.name); const p = x.st || x.n.p, go = k => { const d = versus(B, run(apply(m, [{ id: x.id, k: 'time', v: scaleDist(p.time, k) }]))); return d.sure ? d.d : 0; }; out.sens.push({ id: x.id, name: x.name, src: x.src, load: x.load, up: go(1.2), dn: go(.8) }); }
  out.sens.sort((a, b) => (Math.abs(b.up) + Math.abs(b.dn)) - (Math.abs(a.up) + Math.abs(a.dn)));
  // توفير: أسطول أو عمالة أو ماكينة زيادة. العنصر اللي مفيش شغل بيعدي عليه مش توفير
  const S = []; for (const id in R.fleets) { const f = R.fleets[id]; if (f.n > 1 && f.trips > 0 && f.use * f.n / (f.n - 1) < .8) S.push({ label: t(`تقليل ${f.name} من ${f.n} لـ ${f.n - 1}`, `${f.name}: ${f.n} to ${f.n - 1}`), ops: [{ id, k: 'count', v: f.n - 1 }], at: id }); } for (const id in R.crews) { const f = R.crews[id]; if (f.n > 1 && f.use > 0 && f.use * f.n / (f.n - 1) < .8) S.push({ label: t(`تقليل ${f.name} من ${f.n} لـ ${f.n - 1}`, `${f.name}: ${f.n} to ${f.n - 1}`), ops: [{ id, k: 'count', v: f.n - 1 }], at: id }); } for (const x of L) if (!x.st && !x.pull && x.srv > 1 && R.nodes[x.id].cyc > 0 && x.load * x.srv / (x.srv - 1) < .85) S.push({ label: t(`${x.name}: ${x.srv - 1} بدل ${x.srv}`, `${x.name}: ${x.srv - 1} not ${x.srv}`), ops: [{ id: x.id, k: 'servers', v: x.srv - 1 }], at: x.id });
  for (const f of S.slice(0, 4)) { tick(f.label); out.save.push(test(f)); }
  // خطة للمستهدف: كل خطوة أحسن حل للمعطل اللي بعده، والمعطل بيتأكد بالتجربة كل مرة
  let cur = m, cr = R, ops = [], flat = 0; const used = new Set();
  for (let s = 0; s < 10 && T && cr.perDay < T * .985; s++) {
    if (!cr.neck) cr.neck = neck(cur, cr, { max: 4, quick: 1 }); const c = trace(cur, cr).cause; let F = [c, ...((c && c.tie) || []).map(id => ({ id, kind: 'slow' }))].flatMap(c => fixes(cur, cr, c, en)).filter(f => !used.has(f.at + f.key) || f.key === 'servers' || f.key === 'workers'); if (!F.length) break;
    F.sort((a, b) => a.cost - b.cost); let best = null; for (const f of F.slice(0, 5)) { tick(t('خطة: ', 'Plan: ') + f.label); const q = apply(cur, f.ops), v = x0(experiment(q, one)), good = v >= T * .985; if (!best || (!best.good && v > best.v * 1.003)) best = { f, q, v, good }; if (good) break; } if (best) best.r = experiment(best.q, ex);
    if (!best || best.r.perDay < cr.perDay * .995) break; if (best.r.perDay < cr.perDay * 1.004 && ++flat > 2) break; used.add(best.f.at + best.f.key); ops = ops.concat(best.f.ops); out.plan.push({ label: best.f.label, look: best.f.look, at: best.f.at, kind: c.kind, r: slim(best.r), ops: ops.slice() }); cur = best.q; cr = best.r;
  }
  { let k = 0, hi = R.perDay; out.plan.forEach((x, i) => { if (x.r.perDay > hi * 1.003) { hi = x.r.perDay; k = i + 1; } }); if (k < out.plan.length && cr.perDay < T * .985) out.plan.length = k; }
  out.reach = !T || cr.perDay >= T * .985; if (!out.reach) { if (!cr.neck) cr.neck = neck(cur, cr, { max: 4, quick: 1 }); const c = trace(cur, cr).cause; out.next = c && c.id ? nameOf(cur, c.id) : ''; } say(1, ''); return out;
}

/* الملاحظات */
const fx = (x, d = 0) => (+x).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const dur = (s, en) => s < 180 ? `${fx(s)} ${en ? 's' : 'ثانية'}` : s < 5400 ? `${fx(s / 60, 1)} ${en ? 'min' : 'دقيقة'}` : `${fx(s / 3600, 1)} ${en ? 'hours' : 'ساعة'}`;
// الصنف اللي ماشي على الوصلة: نرجع لورا لحد أول محطة بتغير الصنف أو التوريد
export function partOf(m, l) { let g = 0; while (l && g++ < 40) { if (l.types && l.types.length) return l.types[0]; const n = m.nodes.find(x => x.id === l.a); if (!n) return null; if (n.p.jobs && n.p.jobs.length) return n.p.jobs[0].type; if (n.p.make) return n.p.make; if (n.k === 'source') return n.p.type; const I = m.links.filter(x => x.b === n.id); l = I.find(x => x.main) || I.find(x => x.st == null) || I[0]; } return null; }
export function insights(m, R, en, A) {
  const t = (a, b) => en ? b : a, O = [], add = (sev, cat, title, text, ids = [], w = 0) => O.push({ sev, cat, title, text, ids, w }), T = m.settings.target, tk = takt(m), L = loads(m, R), P = x => fx(x * 100) + '%', C = trace(m, R), c = C.cause, u = t('في اليوم', 'per day');
  if (!(R.perDay > 0)) { add('bad', 'out', t('مفيش إنتاج بيوصل للتسليم', 'Nothing reaches shipping'), t('راجع الوصلات: لازم كل محطة توصل للي بعدها، وآخر واحدة توصل لنقطة تسليم.', 'Check the links: every station must lead to the next, and the last one to shipping.'), c ? [c.id] : [], 100); }
  if (T && R.perDay > 0) { const g = T - R.perDay; if (g > T * .015) add('bad', 'out', t(`ناقص ${fx(g)} ${u} عن المستهدف`, `${fx(g)} per day below target`), t(`المتوقع ${fx(R.perDay)} والمطلوب ${fx(T)}، يعني ${P(R.perDay / T)}.`, `Expected ${fx(R.perDay)}, needed ${fx(T)}: ${P(R.perDay / T)}.`), [], 99); else add('good', 'out', t('المستهدف بيتحقق', 'Target is met'), t(`المتوقع ${fx(R.perDay)} والمطلوب ${fx(T)}.`, `Expected ${fx(R.perDay)}, needed ${fx(T)}.`), [], 60); }
  if (c && c.kind !== 'demand' && R.perDay > 0) {
    const nm = nameOf(m, c.id), o = R.nodes[c.id]; const LD = (L.find(x => x.id === c.id) || {}).load; const why = { slow: () => nodeOf(m, c.id).n.p.jobs ? t(`خطة اليوم محتاجة ${P(LD)} من وقتها المتاح.`, `The daily plan needs ${P(LD)} of its available time.`) : t(`شغالة ${P(o.s.work)} من الوقت، ودورتها ${dur(o.ct)}${tk ? ` والتاكت ${dur(tk)}` : ''}.`, `Busy ${P(o.s.work)} of the time, cycle ${dur(o.ct, 1)}${tk ? `, takt ${dur(tk, 1)}` : ''}.`), down: () => t(`أعطالها بتاخد ${P(o.s.down)} من الوقت.`, `Breakdowns take ${P(o.s.down)} of the time.`), setup: () => t(`تغيير الموديل بياخد ${P(o.s.setup)} من الوقت.`, `Changeovers take ${P(o.s.setup)} of the time.`), op: () => t(`واقفة ${P(o.s.op)} من الوقت مستنية عامل.`, `Waits for an operator ${P(o.s.op)} of the time.`), fleet: () => t(`مشغول ${P(R.fleets[c.id].use)}، والشغل مستني نقل.`, `Busy ${P(R.fleets[c.id].use)} while loads wait.`), belt: () => t('سرعة السير هي الحد الأقصى دلوقتي.', 'Belt speed is the current limit.'), supply: () => t('التوريد نفسه أقل من قدرة الخط.', 'Supply is below line capacity.') }[c.kind];
    add(T && R.perDay < T * .985 ? 'bad' : 'info', 'neck', t(`${T && R.perDay < T * .985 ? 'أكبر معطل' : 'الأقرب إنه يعطل'}: ${nm}`, `${T && R.perDay < T * .985 ? 'Main constraint' : 'Next constraint'}: ${nm}`), why ? why() : '', [c.id], 98);
  }
  for (const id in R.nodes) { const o = R.nodes[id]; if (!o.miss) continue; const E = Object.entries(o.miss).sort((a, b) => b[1] - a[1])[0]; if (E && E[1] > .08) { const l = m.links.find(x => x.id === E[0]); if (l) { const a = m.nodes.find(n => n.id === l.a), pt = partOf(m, l), ty = pt ? typeName(pt, en, m) : a.name; add(E[1] > .3 ? 'bad' : 'warn', 'part', t(`${nameOf(m, id)}: واقفة مستنية ${ty}`, `${nameOf(m, id)} waits for ${ty}`), t(`${P(E[1])} من الوقت، والجزء جاي من ${a.name}.`, `${P(E[1])} of the time. It comes from ${a.name}.`), [id, l.a], 60 + E[1] * 30); } } }
  if (T) { const cnt = cntS; const V = L.filter(x => !x.pull && x.load > 1.005).sort((a, b) => b.load - a.load); if (V.length) add('bad', 'cap', t(`${cnt(V.length)} مش هتلحق المستهدف`, `${V.length} station${V.length > 1 ? 's' : ''} cannot keep up with target`), V.slice(0, 5).map(x => `${x.name} ${P(x.load)}`).join(en ? ', ' : '، ') + '.', V.map(x => x.id), 90); const Z = L.filter(x => !x.pull && x.load > .9 && x.load <= 1.005).sort((a, b) => b.load - a.load); if (Z.length) add('warn', 'cap', t('على الحافة لو المستهدف اتحقق', 'At the edge at target'), Z.slice(0, 5).map(x => `${x.name} ${P(x.load)}`).join(en ? ', ' : '، ') + '.', Z.map(x => x.id), 55); }
  for (const n of m.nodes.filter(n => n.k === 'line' && n.p.stations && n.p.stations.length > 2)) { const S = L.filter(x => x.own === n.id), mx = Math.max(...S.map(x => x.ct)), b = S.reduce((a, x) => a + x.ct, 0) / (mx * S.length), w = S.reduce((a, x) => a + x.workers, 0), need = tk ? Math.ceil(S.reduce((a, x) => a + x.ct * x.workers, 0) / tk / .9) : 0; if (b < .8) add(b < .65 ? 'warn' : 'info', 'bal', t(`توازن ${n.name}: ${P(b)}`, `${n.name} balance: ${P(b)}`), t(`أطول محطة ${S.find(x => x.ct === mx).name} (${dur(mx)}).`, `Longest: ${S.find(x => x.ct === mx).name} (${dur(mx, 1)}).`), [S.find(x => x.ct === mx).id], 40 + (1 - b) * 20); if (need && need < w * .72) add('warn', 'ppl', t(`${n.name}: عمالة أكتر من المطلوب`, `${n.name} is over-staffed`), t(`شغل المستهدف محتاج حوالي ${need} والموجود ${w}${S.some(x => !x.wsrc) ? ' (عدد العمال تقديري)' : ''}.`, `The target needs about ${need} people, there are ${w}${S.some(x => !x.wsrc) ? ' (head count is an estimate)' : ''}.`), [n.id], 50 + (w - need)); }
  for (const q of lines(m, R)) if (q.rigid && q.top && q.top.why === 'exit' && q.top.share > .1) add('info', 'stop', t(`${q.name} واقف ${P(q.exit)} من الوقت بسبب اللي بعده`, `${q.name} is held ${P(q.exit)} of the time by the next step`), t('المنتج ثابت على السير، فلما آخر منتج ما يتاخدش السير كله بيقف.', 'Products are fixed to the belt, so it stops when the last one is not taken.'), [q.id], 36); else if (q.rigid && q.top && q.top.share > .05) { const miss = q.by.reduce((a, x) => a + x.miss, 0); add(miss > .1 ? 'warn' : 'info', 'stop', t(`${q.top.name} هي اللي بتحكم سرعة ${q.name}`, `${q.top.name} sets the pace of ${q.name}`), t(`المنتج ثابت على السير، والسير واقف ${P(q.stop)} من الوقت${miss > .02 ? `، منها ${P(miss)} مستني جزء ناقص` : ''}.`, `Products are fixed to the belt, which stands still ${P(q.stop)} of the time${miss > .02 ? `, ${P(miss)} of it waiting for a part` : ''}.`), [q.top.id], 42 + miss * 40); }
  for (const x of L) { if (x.s.down > .08) add('warn', 'down', t(`أعطال ${x.name}`, `Breakdowns: ${x.name}`), t(`${P(x.s.down)} من وقتها ضايع في أعطال.`, `${P(x.s.down)} of its time is lost.`), [x.id], 45 + x.s.down * 60); if (x.s.setup > .05) add('warn', 'setup', t(`تغيير الموديل: ${x.name}`, `Changeover: ${x.name}`), t(`${P(x.s.setup)} من وقتها في التغيير.`, `${P(x.s.setup)} of its time goes to changeovers.`), [x.id], 45 + x.s.setup * 60); const o = R.nodes[x.id]; if (o.scrap / (o.cyc || 1) > .01) add('warn', 'q', t(`هالك ${x.name}`, `Scrap: ${x.name}`), t(`${fx(o.scrap / R.days, 1)} قطعة في اليوم.`, `${fx(o.scrap / R.days, 1)} pieces per day.`), [x.id], 40); }
  const Op = L.filter(x => x.s.op > .1).sort((a, b) => b.s.op - a.s.op); if (Op.length) add('warn', 'ppl', t('واقفة مستنية عامل', 'Waiting for people'), Op.slice(0, 4).map(x => `${x.name} ${P(x.s.op)}`).join(en ? ', ' : '، ') + (Op.length > 4 ? t(` و${Op.length - 4} كمان`, ` and ${Op.length - 4} more`) : '') + '.', Op.map(x => x.id), 45 + Op[0].s.op * 60);
  const Fu = [], Em = [], St = []; for (const id in R.nodes) { const o = R.nodes[id]; if (o.k !== 'queue') continue; const n = m.nodes.find(x => x.id === id), feed = m.links.filter(l => l.b === id).map(l => m.nodes.find(x => x.id === l.a)); const free = feed.some(x => x && x.k === 'source' && x.p.mode !== 'rate'); if (!free && o.full > .5 && o.cap && n.p.cap < 200) Fu.push([n, o.full]); if (o.empty > .5 && o.in > 5 && !m.links.some(l => l.a === id && l.via)) Em.push([n, o.empty]); const days = o.out > 0 ? o.avg / (o.out / R.days) : 0; if (days > 1.5) St.push([n, days, o.avg]); }
  const ls = (X, f) => X.sort((a, b) => b[1] - a[1]).slice(0, 4).map(f).join(en ? ', ' : '، ') + (X.length > 4 ? t(` و${X.length - 4} كمان`, ` and ${X.length - 4} more`) : '') + '.';
  if (Fu.length) add('info', 'stock', t('مليان معظم الوقت: اللي بعده أبطأ', 'Full most of the time: the next step is slower'), ls(Fu, x => `${x[0].name} ${P(x[1])}`), Fu.map(x => x[0].id), 30); if (Em.length) add('info', 'stock', t('فاضي معظم الوقت: اللي قبله مش ملاحق', 'Empty most of the time: the step before cannot keep up'), ls(Em, x => `${x[0].name} ${P(x[1])}`), Em.map(x => x[0].id), 31); if (St.length) add('warn', 'stock', t('أكتر رصيد واقف', 'Largest standing stock'), ls(St, x => `${x[0].name} ${fx(x[1], 1)} ${t('يوم', 'days')}`), St.map(x => x[0].id), 41);
  for (const id in R.fleets) { const f = R.fleets[id], e = f.km0 / ((f.km0 + f.km1) || 1); if (f.use > .85) add('bad', 'move', t(`${f.name} مضغوط: ${P(f.use)}`, `${f.name} is overloaded: ${P(f.use)}`), t(`الطلب بيستنى ${dur(f.wait)} في المتوسط.`, `Requests wait ${dur(f.wait, 1)} on average.`), [id], 70); else if (f.trips && f.use < .35) add(f.n > 1 ? 'warn' : 'info', 'move', t(`${f.name} مستخدم ${P(f.use)} بس`, `${f.name} is only ${P(f.use)} used`), f.n > 1 ? t(`العدد ${f.n}، وواحد ممكن يكفي.`, `There are ${f.n}; one may be enough.`) : t('ممكن يخدم منطقة تانية.', 'It could serve another area too.'), [id], f.n > 1 ? 58 : 25); if (f.trips && e > .57) add('info', 'move', t(`${f.name}: ${P(e)} من المشوار فاضي`, `${f.name}: ${P(e)} of travel is empty`), t(`${fx(f.km0 / R.days, 2)} كيلومتر فاضي في اليوم.`, `${fx(f.km0 / R.days, 2)} empty km per day.`), [id], 28); }
  if (R.transCost > 1) add('info', 'cost', t(`تكلفة النقل ${fx(R.transCost / R.days)} جنيه ${u}`, `Transport costs ${fx(R.transCost / R.days)} EGP per day`), t(`${fx(R.transCost / R.days / R.perDay, 2)} جنيه للوحدة.`, `${fx(R.transCost / R.days / R.perDay, 2)} EGP per unit.`), Object.keys(R.fleets), 24);
  if (R.kwh > 1) { const idle = Object.entries(R.nodes).filter(([, o]) => o.kwh).sort((a, b) => b[1].kwh - a[1].kwh)[0]; add('info', 'cost', t(`كهربا الماكينات ${fx(R.kwhCost / R.days)} جنيه ${u}`, `Machine power costs ${fx(R.kwhCost / R.days)} EGP per day`), t(`${fx(R.kwh / R.days / R.perDay, 1)} كيلووات ساعة للوحدة، وأكبر مستهلك ${idle ? nameOf(m, idle[0]) : ''}.`, `${fx(R.kwh / R.days / R.perDay, 1)} kWh per unit. Largest user: ${idle ? nameOf(m, idle[0]) : ''}.`), idle ? [idle[0]] : [], 24); }
  if (R.lead.avg > 0) { const cont = m.nodes.some(n => n.p.cal === 'plastic' || n.p.dwell), ld = cont ? R.lead.avg : R.lead.work || R.lead.avg, r = R.lead.va / ld; add(r < .05 ? 'warn' : 'info', 'time', t(`القطعة بتقعد ${dur(ld)}${cont ? '' : ' من وقت الوردية'}`, `A piece takes ${dur(ld, 1)}${cont ? '' : ' of shift time'}`), t(`الشغل الفعلي ${dur(R.lead.va)}، يعني ${fx(r * 100, 1)}% بس.`, `Actual work is ${dur(R.lead.va, 1)}, only ${fx(r * 100, 1)}%.`), [], 38); }
  if (R.wip > 0 && R.perDay > 0) add('info', 'stock', t(`تحت التشغيل ${fx(R.wip)} قطعة`, `Work in process: ${fx(R.wip)} pieces`), t(`يساوي إنتاج ${fx(R.wip / R.perDay, 1)} يوم.`, `Equal to ${fx(R.wip / R.perDay, 1)} days of output.`), [], 22);
  if (R.ci > R.perDay * .05) add('info', 'data', t('النتيجة متذبذبة', 'Results vary'), t(`الهامش ± ${fx(R.ci)}. زوّد عدد مرات التشغيل أو الأيام.`, `Margin ± ${fx(R.ci)}. Add repetitions or days.`), [], 26);
  const E = L.filter(x => (x.src || 'e') === 'e' && !x.jobs && !x.pull).sort((a, b) => b.load - a.load); if (E.length) { const q = E.filter(x => T && x.load > .6).slice(0, 4); add(q.length ? 'warn' : 'info', 'data', t(`${E.length} من ${L.length} أزمنة محطات تقديرية`, `${E.length} of ${L.length} station times are estimates`), t(`ابدأ بقياس: ${(q.length ? q : E.slice(0, 3)).map(x => x.name).join('، ')}.`, `Measure first: ${(q.length ? q : E.slice(0, 3)).map(x => x.name).join(', ')}.`), (q.length ? q : E.slice(0, 3)).map(x => x.id), 52); }
  if (A && A.tests && A.tests[0] && A.tests[0].d.sure && A.tests[0].r.perDay > R.perDay) add('good', 'fix', t(`أحسن حل: ${A.tests[0].label}`, `Best fix: ${A.tests[0].label}`), t(`بيرفع الإنتاج من ${fx(R.perDay)} لـ ${fx(A.tests[0].r.perDay)} ${u}.`, `Raises output from ${fx(R.perDay)} to ${fx(A.tests[0].r.perDay)} per day.`), [A.tests[0].at], 95);
  if (A && A.save) for (const s of A.save) if (!(s.d.sure && s.d.d < 0)) add('good', 'fix', t(`توفير ممكن: ${s.label}`, `Possible saving: ${s.label}`), t('الإنتاج مش بيتأثر.', 'Output is unchanged.'), [s.at], 66);
  return O.sort((a, b) => b.w - a.w);
}

/* ملخص كل خط: المحطات والعمال والتوازن ووقفات خط الشرائح */
export const WHY = { slow: ['لسه بتشتغل', 'still working'], miss: ['مستنية جزء', 'waiting for a part'], down: ['عطلانة', 'broken down'], exit: ['اللي بعد الخط مش بياخد منه', 'next step is not taking'] };
export const cntS = n => n === 1 ? 'محطة واحدة' : n === 2 ? 'محطتين' : n > 10 ? n + ' محطة' : n + ' محطات';
export function lines(m, R) {
  const L = loads(m, R), tk = takt(m); return m.nodes.filter(n => n.k === 'line' && n.p.stations && n.p.stations.length).map(n => {
    const S = L.filter(x => x.own === n.id), mx = S.reduce((a, x) => x.ct > a.ct ? x : a, S[0]), hot = S.reduce((a, x) => x.load > a.load ? x : a, S[0]), B = R.nodes[n.id + '/c0'], fix = rigid(n), wip = Object.values(R.nodes).filter(x => x.own === n.id && x.k === 'conveyor').reduce((a, x) => a + x.avg, 0);
    const o = { id: n.id, n, name: n.name, rigid: fix, S, count: S.length, workers: S.reduce((a, x) => a + x.workers, 0), plat: S.filter(x => x.st.stand === 'plat').length, slow: mx, hot, bal: S.reduce((a, x) => a + x.ct, 0) / ((mx.ct || 1) * S.length), work: S.reduce((a, x) => a + x.ct * x.workers, 0), takt: tk, wip, stop: 0 };
    if (fix && B && B.by) { const T = B.by.map((b, i) => ({ i, ...b, all: b.slow + b.miss + b.down })).sort((a, b) => b.all - a.all); o.stop = B.s.block; o.stops = B.stops; o.exit = B.exit; o.hole = B.hole; o.by = T.filter(x => x.all > .002).map(x => ({ id: n.id + '/s' + x.i, name: (S[x.i] || {}).name, share: x.all, n: x.n, slow: x.slow, miss: x.miss, down: x.down, why: x.miss > .05 ? 'miss' : x.down > x.slow ? 'down' : 'slow' })); if (B.exit > .002) { o.by.push({ id: n.id, name: 'المكان اللي بعد الخط', share: B.exit, n: 0, slow: 0, miss: 0, down: 0, exit: B.exit, why: 'exit' }); o.by.sort((a, b) => b.share - a.share); } o.top = o.by[0]; o.pace = o.by.find(x => x.why !== 'exit'); }
    return o; });
}

/* نسبة الأرقام المقاسة للتقديرية */
export function confidence(m) { const c = {}, list = []; const put = (id, name, k, s) => { s = s || 'e'; c[s] = (c[s] || 0) + 1; if (s === 'e') list.push({ id, name, k }); }; for (const n of m.nodes) { const A = ASSETS[n.a], def = k => (n.src && n.src[k]) || (A.known && A.known.includes(k) ? A.nsrc : 'e'); if (n.k === 'line') { put(n.id, n.name, 'v', def('v')); n.p.stations.slice().sort((a, b) => a.pos - b.pos).forEach((s, i) => put(`${n.id}/s${i}`, s.name, 'time', s.src && s.src.time)); } else for (const k of KEYF[n.k] || []) { const v = n.p[k]; if (n.p.jobs && k !== 'time' && k !== 'setup' && k !== 'scrap') continue; if ((v == null || v === '' || v === 0) && !(n.p.jobs)) continue; if ((k === 'servers' || k === 'workers') && v === 1) continue; if (k === 'cap' && n.k === 'fleet' && v === 1) continue; put(n.id, n.name, k, def(k)); } } const tot = Object.values(c).reduce((a, b) => a + b, 0); return { c, tot, est: c.e || 0, list }; }

/* نوع الشغل: قيمة للعميل، أو لازم من غير قيمة (فحص ونقل)، أو فاقد (انتظار). اختيار المستخدم الأول، وبعده أسماء العمليات، وبعده نوع الماكينة */
export const VAL = { va: ['شغل له قيمة', 'Adds value'], nva: ['لازم من غير قيمة', 'Needed, no value'], waste: ['فاقد', 'Waste'] };
const TESTS = /^(testroom|tester|water)$/, CARRY = /^(hoist|trans|palz|vac|robot|turntable)$/, CARRYN = /^(تحويل|رص|تحميل|تنزيل)/, K2V = { op: 'va', insp: 'nva', move: 'nva', wait: 'waste' };
export function valueOf(n, st, ct) {
  const p = st || n.p, o = { va: 0, nva: 0, waste: 0 }; if (VAL[p.val]) { o[p.val] = ct; return o; } const T = (p.tasks || []).filter(x => x.time > 0); if (T.length > 1) { const a = sum(T, x => x.time); for (const x of T) o[K2V[kindOf(x)]] += ct * x.time / a; return o; }
  const nm = st ? st.name : n.name; o[!st && (TESTS.test(n.a) || CARRY.test(n.a)) || (st && st.look === 'water') || CARRYN.test(nm.trim()) ? 'nva' : K2V[kindOf({ name: nm })]] += ct; return o;
}
/* خريطة تدفق القيمة: المسار الرئيسي وفروعه. كل الانتظار بوحدة واحدة: أيام شغل = الرصيد ÷ اللي بيمر في اليوم */
export function vsm(m, R) {
  const by = {}, I = {}; m.nodes.forEach(n => by[n.id] = n); for (const l of m.links) if (by[l.a] && by[l.b]) (I[l.b] = I[l.b] || []).push(l);
  const snk = m.nodes.filter(n => n.k === 'sink' && n.p.count !== false), used = new Set(), rows = [], day = R.perDay || 1, D = R.days || 1, rate = o => (o.in || o.out || 0) / D || day; let on = 0;
  const walk = (id, into) => { const P = []; let cur = id, inv = 0, wt = 0, names = []; const more = []; while (cur && !used.has(cur)) { used.add(cur); const n = by[cur], o = R.nodes[cur]; const L = (I[cur] || []).slice(); const mainL = L.find(l => l.main) || L.find(l => l.st == null) || L[0]; for (const l of L) if (l !== mainL) more.push([l.a, l]);
      if (n.k === 'queue' || n.k === 'conveyor') { if (n.k === 'queue' || o.avg) { inv += o.avg; wt += o.avg / rate(o); } if (n.k === 'queue') names.push(n.name); }
      else if (n.k === 'station' || n.k === 'line') { let ct, wk, up, va, vc = { va: 0, nva: 0, waste: 0 }, srv = 1, setup = 0, bs = '', tq = 0, load; if (!into) on = Math.max(on, onSeconds(m.settings, n.p.cal)); if (n.k === 'line') { const S = Object.entries(R.nodes).filter(([k, x]) => x.own === n.id && x.k === 'station').map(([k, x]) => [k, x, nodeOf(m, k).st]); const mx = S.slice().sort((a, b) => b[1].ct - a[1].ct)[0]; ct = mx ? mx[1].ct : 0; bs = mx ? mx[2].name : ''; wk = S.reduce((a, x) => a + (x[2].workers || 1), 0); up = 1 - (mx ? mx[1].s.down : 0); va = S.reduce((a, x) => a + x[1].ct, 0); for (const x of S) { const c = valueOf(n, x[2], x[1].ct); for (const k in c) vc[k] += c[k]; } const W = Object.values(R.nodes).filter(x => x.own === n.id && x.k === 'conveyor').reduce((a, x) => a + x.avg, 0); tq = W; load = mx ? mx[1].s.work : 0; }
        else { srv = o.srv; ct = o.ct / srv / (n.p.batchIn || 1); va = o.ct; vc = valueOf(n, null, o.ct); wk = n.p.crew ? 0 : (n.p.workers || 1) * srv; up = 1 - o.s.down; setup = n.p.jobs ? Math.max(...n.p.jobs.map(j => j.setup || 0)) : n.p.setup || 0; load = o.s.work + o.s.setup; }
        if (tq > .5) { const F = Object.values(R.nodes).find(x => x.own === n.id && x.k === 'conveyor'); inv += tq; wt += tq / (F ? rate(F) : day); names.unshift('على سير الخط نفسه'); } P.unshift({ id: cur, name: n.name, k: n.k, ct, wk, up, va, vc, srv, setup, bs, load, st: n.k === 'line' ? n.p.stations.length : 0, src: n.k === 'line' ? null : (n.src || {}).time || 'e', invAfter: inv, waitAfter: wt, invNames: names, onWip: tq }); inv = 0; wt = 0; names = []; }
      else if (n.k === 'source') { const q = n.p.stock > 0 ? n.p.stock : null; P.unshift({ id: cur, name: n.name, k: 'source', invAfter: inv, waitAfter: wt, invNames: names, stock: q, stockDays: q ? q / ((o.out || 0) / D || day) : 0 }); } else if (n.k === 'sink') { const q = n.p.stock > 0 ? n.p.stock : null; P.unshift({ id: cur, name: n.name, k: 'sink', stock: q, stockDays: q ? q / ((o.cnt || 0) / D || day) : 0 }); }
      if (mainL && mainL.via) { const f = by[mainL.via]; if (P[0]) P[0].via = f ? f.name : ''; } cur = mainL ? mainL.a : null; }
    if (P.length) rows.push({ into, steps: P }); for (const [a, l] of more) { const b = by[l.b]; walk(a, l.st != null && b.k === 'line' ? nodeOf(m, `${b.id}/s${l.st}`).st.name : b.name); } };
  for (const s of snk) walk(s.id, null); on = on || shiftSec(m); const M = rows[0] || { steps: [] }, S = M.steps.filter(x => x.ct != null), vc = { va: 0, nva: 0, waste: 0 }; for (const x of S) for (const k in vc) vc[k] += x.vc[k]; const days = M.steps.reduce((a, x) => a + (x.waitAfter || 0) + (x.stockDays || 0), 0), wait = days * on, all = vc.va + vc.nva + vc.waste + wait;
  return { rows, va: vc.va, nva: vc.nva, waste: vc.waste, work: vc.va + vc.nva + vc.waste, wait, days, on, share: all ? vc.va / all : 0, raw: (M.steps.find(x => x.k === 'source') || {}).stock ?? null, fin: (M.steps.find(x => x.k === 'sink') || {}).stock ?? null, takt: takt(m), day: R.perDay, target: m.settings.target };
}
export const dayTxt = (d, en) => `${(+d).toLocaleString('en-US', { maximumFractionDigits: d < 1 ? 2 : 1 })} ${en ? 'days' : 'يوم'}`;

/* املا على التاكت: كل محطة تتملي لحد التاكت بالترتيب، والفاضي كله بيتجمع في آخر محطة */
export function fill(tasks, tk) { const out = [[]]; let s = 0; for (const x of tasks) { if (s && s + x.time > tk + 1e-6) { out.push([]); s = 0; } out[out.length - 1].push(x); s += x.time; } return out; }
export const splitTasks = (TS, k, k0, tk) => k === 'tk' && tk ? fill(TS, tk) : balance(TS, k > 0 ? k : k0);
/* موازنة مهام خط على نفس عدد المحطات أو أقل عدد يحقق التاكت، من غير تغيير الترتيب */
export function balance(tasks, k, tk) {
  const T = tasks.map(x => x.time), n = T.length, pre = [0]; T.forEach(x => pre.push(pre[pre.length - 1] + x));
  if (!k && tk) { k = 1; let s = 0; for (const x of T) { if (s + x > tk && s > 0) { k++; s = 0; } s += x; } } k = Math.min(k || 1, n);
  const D = Array.from({ length: k + 1 }, () => new Float64Array(n + 1).fill(1e18)), C = Array.from({ length: k + 1 }, () => new Int32Array(n + 1)); D[0][0] = 0;
  for (let j = 1; j <= k; j++) for (let i = j; i <= n; i++) for (let q = j - 1; q < i; q++) { const v = Math.max(D[j - 1][q], pre[i] - pre[q]); if (v < D[j][i]) { D[j][i] = v; C[j][i] = q; } }
  const out = []; for (let j = k, i = n; j > 0; j--) { const q = C[j][i]; out.unshift(tasks.slice(q, i)); i = q; } return out;
}
