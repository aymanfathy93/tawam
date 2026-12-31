// مقارنة بدائل مشروع SLP: نفس الموديل ونفس الأرقام العشوائية، والفرق الوحيد أماكن الأقسام ومشاوير النقل
import { experiment } from './engine.js'; import { apply, relief, nodeOf, nameOf, versus, floorOf } from './analysis.js'; import { check } from './check.js'; import { layoutOf, trips, kmPlan } from './slp.js';
const fleetOf = m => m.nodes.filter(n => n.k === 'fleet'), out1 = (m, P, seed) => experiment(m, { plan: { ...P, reps: 1 }, seed });
// الاختناق بالتجربة: نخفف 20% عن كل مرشح لوحده، واللي يزود الإنتاج فعلا هو الاختناق
function neck1(q, r, P, seed) {
  const busy = s => s.work + s.down + s.setup, S = Object.entries(r.nodes).filter(([, x]) => x.k === 'station' && x.cyc > 0).map(([id, x]) => [id, busy(x.s)]).sort((a, b) => b[1] - a[1]), C = S.slice(0, 3).filter(x => x[1] > .6).map(x => x[0]), x0 = r.x[0], fl = floorOf(r.perDay);
  for (const id in r.fleets) if (r.fleets[id].use > .8) C.push(id); let b = null; for (const id of C) { const o = relief(q, id); if (!o || !o.length) continue; const g = out1(apply(q, o), P, seed).perDay - x0; if (g > fl && (!b || g > b.g)) b = { id, g }; }
  if (b) return { id: b.id, name: nameOf(q, b.id), kind: nodeOf(q, b.id).n.k === 'fleet' ? 'fleet' : 'st', gain: b.g }; return S[0] ? { id: S[0][0], name: nameOf(q, S[0][0]), kind: 'st', gain: 0, weak: true } : null;
}
export function compare(m, o = {}) {
  const say = o.say || (() => { }), S = m.slp, ref = S.plans.some(p => p.k === S.file) ? S.file : S.cur, K = S.plans.map(p => p.k), Q = K.map(k => layoutOf(m, k)), rows = K.map((k, i) => ({ k, load: S.flow.length ? kmPlan(Q[i]) : null, n: S.flow.length ? Math.round(trips(Q[i]).reduce((a, z) => a + z.n, 0)) : 0 }));
  if (!S.flow.length) return { mode: 'pic', ref, rows }; if (check(m).some(x => x.sev === 'bad')) return { mode: 'dist', ref, rows };
  const N = K.length, P = experiment(Q[Math.max(0, K.indexOf(ref))], {}).plan, T = m.settings.target, R = []; let j = 0; const tick = s => say(++j / (N * 2 + 1), s); tick('');
  for (let i = 0; i < N; i++) { const r = R[i] = experiment(Q[i], { plan: P }), z = rows[i], F = Object.values(r.fleets); z.out = r.perDay; z.ci = r.ci; z.lead = r.lead.avg; z.wip = r.wip; z.km = F.reduce((a, f) => a + f.km0 + f.km1, 0) / r.days; z.kml = F.reduce((a, f) => a + f.km1, 0) / r.days; z.use = F.length ? Math.max(...F.map(f => f.use)) : null; z.cnt = F.reduce((a, f) => a + f.n, 0); tick(K[i]); }
  const b = R[K.indexOf(ref)]; rows.forEach((z, i) => { z.v = i === K.indexOf(ref) ? null : versus(b, R[i]); z.neck = neck1(Q[i], R[i], P); tick(K[i]); });
  // المعدات اللي تكفي الهدف: شغل النقل الفعلي في البديل، وأقصى انشغال للمعدة 90%
  const F = fleetOf(m); if (F.length === 1) for (const z of rows) z.need = Math.max(1, Math.ceil(z.use * z.cnt * (T || z.out) / Math.max(1, z.out) / .9 - 1e-6));
  return { mode: 'run', ref, rows, target: T, plan: P, fleet: F.length === 1 ? F[0].name : '' };
}
