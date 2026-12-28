// توازن الخط: قراءة ملف العمليات، المراجعة، حساب الوقت المتاح، والتوزيع على المحطات. من غير واجهة ومن غير أي بيانات مصنع
export const num = v => { if (typeof v === 'number') return isFinite(v) ? v : null; const s = String(v ?? '').trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.').replace(/%$/, ''); return s === '' || isNaN(+s) ? null : +s; };
export const norm = s => String(s ?? '').toLowerCase().replace(/[\u064b-\u0652\u0640\u200e\u200f]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[_\-./]+/g, ' ').replace(/\s+/g, ' ').trim();
const str = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), EPS = 1e-6;
export const gkey = s => norm(s).replace(/ /g, ''); // "CONFLICT 3" و"CONFLICT3" مجموعة واحدة

/* ---------- قراءة الجدول ---------- */
export const COLS = [['no', 'id', ['id', 'م', 'مسلسل', 'رقم']], ['fam', 'Family', ['family', 'العائله']], ['prod', 'Product', ['product', 'المنتج']], ['fac', 'Factory', ['factory', 'المصنع']], ['model', 'Model', ['model', 'الموديل']], ['sec', 'Section', ['section', 'line', 'القسم', 'الخط']],
  ['task', 'Task_ID', ['task id', 'task', 'كود العمليه', 'رقم العمليه']], ['name', 'Description', ['description', 'operation', 'المرحله الداخليه', 'العمليه', 'المهمه', 'وصف العمليه']], ['time', 'Time', ['time', 'الوقت', 'الزمن', 'الزمن بالثانيه', 'time sec']], ['pred', 'Predecessors', ['predecessors', 'predecessor', 'العمليات السابقه', 'السابق']],
  ['excl', 'Exclusive', ['exclusive', 'لوحدها']], ['comb', 'Combine_Group', ['combine group', 'مجموعه التجميع']], ['conf', 'Conflict_Group', ['conflict group', 'مجموعه التعارض']], ['res', 'Resource', ['resource', 'المورد', 'الماكينه']],
  ['tool', 'Tools', ['tools', 'tool', 'العده', 'الادوات']], ['q', 'Quality_Point', ['quality point', 'نقطه الجوده']], ['safe', 'Safety', ['safety', 'السلامه']], ['why', 'Key_Reason', ['key reason', 'ليه مهمه', 'سبب الاهميه']], ['man', 'Manual_Time', ['manual time', 'زمن اليد']], ['mach', 'Machine_Time', ['machine time', 'زمن الماكينه']], ['walk', 'Walk_Time', ['walk time', 'زمن المشي']], ['st', 'Station', ['station', 'المرحله', 'المحطه']], ['wk', 'Workers', ['workers', 'العمال']]];
export function readTable(rows) {
  for (let y = 0; y < Math.min(rows.length, 20); y++) {
    const map = {}; rows[y].forEach((c, i) => { const k = norm(c); if (!k) return; const h = COLS.find(q => map[q[0]] == null && (q[2].includes(k) || norm(q[1]) === k)); if (h) map[h[0]] = i; });
    if (map.time == null || map.name == null) continue;
    const reba = rows[y].map((c, i) => /^reba/i.test(norm(c)) ? i : -1).filter(i => i >= 0), out = [];
    for (let j = y + 1; j < rows.length; j++) { const r = rows[j], o = { row: j + 1 }; for (const k in map) o[k] = str(r[map[k]]); if (!o.name && !o.task) continue; o.time0 = o.time; o.time = num(r[map.time]); if (reba.some(i => str(r[i]) !== '')) o.reba = reba.map(i => num(r[i])); out.push(o); }
    return { kind: map.st != null && map.task == null && map.pred == null ? 'scen' : 'ops', map, rows: out, reba: reba.length };
  } return null;
}
const list = s => String(s || '').split(/[,،;؛+]+/).map(x => x.trim()).filter(Boolean);
export const yes = s => !!s && !/^(0|no|لا|false|-)$/i.test(String(s).trim());

/* ---------- نقط المراجعة: كل نقطة ليها قراءة مقترحة والمستخدم يغيرها ---------- */
export function review(ops) {
  const L = [], by = {}; ops.forEach(o => { const k = norm(o.task); if (k) (by[k] = by[k] || []).push(o); });
  for (const k in by) if (by[k].length > 1) { const g = by[k], same = g.every(o => norm(o.name) === norm(g[0].name) && o.time === g[0].time); L.push({ key: 'dup:' + k, t: 'dup', a: g[0], b: g[1], same, n: g.length, opt: ['one', 'all'], def: same ? 'one' : 'all' }); }
  const seen = {}; for (const o of ops) for (const p of list(o.pred)) { const k = norm(p); if (by[k]) continue; const key = `miss:${norm(o.task)}:${k}`; if (seen[key]) continue; seen[key] = 1; const near = Object.keys(by).filter(q => q.startsWith(k + ' ')).map(q => by[q][0]); L.push({ key, t: 'miss', a: o, p, near, opt: near.length ? ['near', 'skip'] : ['skip'], def: near.length ? 'near' : 'skip' }); }
  for (const o of ops) if (!(o.time > 0)) L.push({ key: 'time:' + o.k, t: 'time', a: o, opt: ['val'], def: '' });
  // أجزاء من نفس العملية (زي 5.1 و5.2) ومجموعة التجميع مكتوبة عند واحد بس
  const fam = {}; for (const o of ops) { const m = /^(.*\d)[._-](\d+)$/.exec(o.task || ''); if (m) (fam[norm(o.sec) + m[1]] = fam[norm(o.sec) + m[1]] || []).push(o); }
  for (const k in fam) { const g = fam[k], w = g.find(o => o.comb), n = g.filter(o => !o.comb); if (w && n.length) for (const o of n) L.push({ key: 'part:' + o.k, t: 'part', a: o, b: w, opt: ['same', 'none'], def: 'same' }); }
  const cg = {}; for (const o of ops) if (o.conf) (cg[gkey(o.conf)] = cg[gkey(o.conf)] || []).push(o); for (const k in cg) if (new Set(cg[k].map(o => norm(o.task))).size < 2) L.push({ key: 'solo:' + k, t: 'solo', a: cg[k][0], info: 1 });
  const pre = {}; for (const o of ops) { const m = /^([a-z\u0600-\u06ff]+)\s*(\d+)/i.exec(o.task || ''); if (m) (pre[m[1]] = pre[m[1]] || new Set()).add(+m[2]); } const gap = []; for (const k in pre) { const mx = Math.max(...pre[k]); for (let i = 1; i < mx && gap.length < 20; i++) if (!pre[k].has(i)) gap.push(k + i); } if (gap.length) L.push({ key: 'gap', t: 'gap', gap, info: 1 });
  if (ops.some(o => o.no) && ops.some(o => o.no === '')) L.push({ key: 'nono', t: 'nono', who: ops.filter(o => o.no === '').map(o => o.task || o.name), info: 1 });
  return L;
}
// العمليات بعد تطبيق اختيارات المراجعة وتعديلات المستخدم
export function resolve(lb) {
  const rv = lb.rv || {}, ed = lb.ed || {}, R = review(lb.ops), ch = x => rv[x.key] ?? x.def; let ops = lb.ops.map(o => ({ ...o })); const drop = new Set();
  for (const x of R) { const c = ch(x); x.ch = c; if (x.t === 'dup' && c === 'one') { let f = 0; for (const o of ops) if (norm(o.task) === norm(x.a.task)) { if (f++) drop.add(o.k); } } if (x.t === 'part' && c === 'same') ops.find(o => o.k === x.a.k).comb = x.b.comb; if (x.t === 'time') { const v = num(c); const o = ops.find(q => q.k === x.a.k); o.time = v > 0 ? v : 0; } }
  ops = ops.filter(o => !drop.has(o.k)); const sr = lb.scenR; if (sr && sr.line) { for (const k of sr.miss || []) { const o = ops.find(q => q.k === k); if (!o) continue; const x = { key: 'out:' + k, t: 'out', a: o, opt: ['out', 'in'], def: 'out' }; x.ch = ch(x); o.off = x.ch === 'out'; R.push(x); } for (const [a, b] of sr.near) R.push({ key: 'near:' + a, t: 'near', p: a, b, info: 1 }); if (sr.no.length) R.push({ key: 'noscen', t: 'noscen', who: sr.no, info: 1 }); for (const [a, b, c] of sr.td) R.push({ key: 'td:' + a, t: 'td', p: a, b, c, info: 1 }); }
  for (const o of ops) if (ed[o.k]) Object.assign(o, ed[o.k]);
  const by = {}; for (const o of ops) { const k = norm(o.task); if (k && !by[k]) by[k] = [o.k]; else if (k) by[k].push(o.k); }
  for (const o of ops) { const P = new Set(); for (const p of list(o.pred)) { const k = norm(p); if (by[k]) by[k].forEach(q => q !== o.k && P.add(q)); else { const x = R.find(q => q.key === `miss:${norm(o.task)}:${k}`); if (x && x.ch === 'near') x.near.forEach(q => by[norm(q.task)] && by[norm(q.task)].forEach(z => z !== o.k && P.add(z))); } } o.P = [...P]; }
  return { ops, review: R, by: Object.fromEntries(ops.map(o => [o.k, o])) };
}

/* ---------- الوقت المتاح للقطعة السليمة ---------- */
export const INP = { target: 0, shifts: 1, hours: 8, brk: 30, av: 100, pf: 100, ql: 100, loss: [], cv: 5, mttr: 5, ov: 'stop', fixed: true };
export function timeBudget(i) {
  const c = x => Math.max(1, Math.min(100, x || 100)) / 100, gross = i.shifts * i.hours * 3600, brk = i.shifts * i.brk * 60, loss = (i.loss || []).map(l => ({ name: l.name, s: i.shifts * (l.min || 0) * 60 })), plan = Math.max(0, gross - brk - loss.reduce((a, l) => a + l.s, 0));
  const a = plan * c(i.av), p = a * c(i.pf), net = p * c(i.ql); return { gross, brk, loss, plan, stop: plan - a, slow: a - p, bad: p - net, net, oee: gross ? net / plan : 0, pitch: i.target > 0 ? net / i.target : 0, starts: i.target / c(i.ql) };
}

/* ---------- زمن المحطة ---------- */
// أكتر من عامل على نفس القطعة: كل عملية يعملها واحد، والترتيب محترم. alt: كل عامل ياخد قطعة
export function schedule(ops, w = 1, alt = false) {
  const sum = ops.reduce((a, o) => a + o.time, 0); if (w <= 1 || alt || ops.length < 2) { let s = 0; const seg = ops.map(o => ({ o, w: 0, a: s, b: s += o.time })); return { t: alt ? sum / w : sum, seg, sum }; }
  const inS = new Set(ops.map(o => o.k)), by = Object.fromEntries(ops.map(o => [o.k, o])), tail = {}; const T = k => tail[k] ??= by[k].time + Math.max(0, ...ops.filter(o => o.P.includes(k)).map(o => T(o.k)));
  const free = Array(w).fill(0), end = {}, left = new Set(inS), seg = []; while (left.size) { const rdy = [...left].filter(k => by[k].P.every(p => !left.has(p))); if (!rdy.length) break; let b = null; for (const k of rdy) { const e = Math.max(0, ...by[k].P.filter(p => inS.has(p)).map(p => end[p])); for (let i = 0; i < w; i++) { const s = Math.max(free[i], e), c = [s, -T(k), i, k]; if (!b || c[0] < b[0] - EPS || (Math.abs(c[0] - b[0]) < EPS && c[1] < b[1] - EPS)) b = c; } } const [s, , i, k] = b; seg.push({ o: by[k], w: i, a: s, b: end[k] = free[i] = s + by[k].time }); left.delete(k); }
  return { t: Math.max(...free), seg, sum };
}
export const stTime = (ops, s) => schedule(ops, s.w || 1, s.alt).t;
// ترتيب جوه المحطة يحترم السابق واللاحق ويسيب الباقي زي ما هو
export function order(keys, by) { const L = keys.slice(), S = new Set(L), out = []; while (L.length) { let i = L.findIndex(k => by[k].P.every(p => !S.has(p) || out.includes(p))); if (i < 0) i = 0; out.push(L[i]); L.splice(i, 1); } return out; }

/* ---------- المسألة: وحدات وقيود ---------- */
export const RULES = { comb: 'must', conf: 'apart', res: 'one', reba: 'off' };
// درجة REBA من أجزائها التسعة بالجداول المعروفة: الرقبة، الجذع، الرجل، الدراع فوق وتحت، الرسغ، الحمل، المسكة، التكرار. 8 وأكتر خطر عالي
const TA = [['1234', '2345', '2456', '3567', '4678'], ['1234', '3456', '4567', '5678', '6789'], ['3356', '4567', '5678', '6789', '7899']], TB = [['122', '123', '345', '455', '678', '788'], ['123', '234', '455', '567', '788', '899']], TC3 = ['111233456777', '122344566778', '233345677888', '344456788999', '444567889999', '66678899aaaa', '7778999aabbb', '8889aaaaabbb', '999aaabbbccc', 'aaabbbbccccc', 'bbbbcccccccc', 'cccccccccccc'];
export const HARD = 8, rebaOf = o => { const R = Array.isArray(o.reba) ? o.reba.map(num) : [], c = (v, a, b) => Math.max(a, Math.min(b, Math.round(v))), z = i => Math.max(0, R[i] || 0); if (R.length < 6 || R.slice(0, 6).some(v => !(v > 0))) return null; const A = c(+TA[c(R[0], 1, 3) - 1][c(R[1], 1, 5) - 1][c(R[2], 1, 4) - 1] + z(6), 1, 12), B = c(+TB[c(R[4], 1, 2) - 1][c(R[3], 1, 6) - 1][c(R[5], 1, 3) - 1] + z(7), 1, 12); return parseInt(TC3[A - 1][B - 1], 16) + z(8); };
const problemHard = (rule, a, b) => rule.conf === 'apart' && a.conf && gkey(a.conf) === gkey(b.conf) || rule.comb === 'may' && a.comb && b.comb && gkey(a.comb) !== gkey(b.comb) || yes(a.excl) || yes(b.excl);
export function problem(ops, rule = RULES, pin = {}) {
  const n = ops.length, ix = Object.fromEntries(ops.map((o, i) => [o.k, i])), f = ops.map((_, i) => i), find = i => f[i] === i ? i : f[i] = find(f[i]), join = (a, b) => { f[find(b)] = find(a); };
  const glue = (k, on) => { if (!on) return; const G = {}; ops.forEach((o, i) => { const g = gkey(o[k]); if (!g) return; if (g in G) join(G[g], i); else G[g] = i; }); }; glue('comb', rule.comb === 'must'); glue('res', rule.res === 'one');
  // لو مجموعتين كل واحدة لازم قبل وبعد التانية، يبقوا في محطة واحدة
  for (let go = true; go;) { go = false; const ids = [...new Set(ops.map((_, i) => find(i)))], E = {}; ids.forEach(i => E[i] = new Set()); ops.forEach((o, i) => o.P.forEach(p => { if (p in ix) { const a = find(ix[p]), b = find(i); if (a !== b) E[a].add(b); } })); const re = s => { const v = new Set(), q = [s]; while (q.length) for (const y of E[q.pop()]) if (!v.has(y)) { v.add(y); q.push(y); } return v; }; for (const a of ids) if (re(a).has(a)) { const R = re(a); for (const b of R) if (b !== a && re(b).has(a)) { join(a, b); go = true; } if (go) break; } }
  const root = [...new Set(ops.map((_, i) => find(i)))], U = root.map(r => ({ ops: ops.filter((_, i) => find(i) === r), pred: new Set(), succ: new Set(), pin: null })), u = Object.fromEntries(root.map((r, i) => [r, i])), of = i => u[find(i)];
  ops.forEach((o, i) => o.P.forEach(p => { if (p in ix) { const a = of(ix[p]), b = of(i); if (a !== b) { U[b].pred.add(a); U[a].succ.add(b); } } })); U.forEach(x => { x.t = x.ops.reduce((a, o) => a + o.time, 0); x.long = Math.max(0, ...x.ops.map(o => o.time)); for (const o of x.ops) if (pin[o.k] != null) { if (x.pin != null && x.pin !== pin[o.k]) x.clash = true; x.pin = pin[o.k]; } });
  const m = U.length, bad = Array.from({ length: m }, () => new Uint8Array(m)), why = []; const pr = (a, b) => rule.reba === 'apart' && rebaOf(a) >= HARD && rebaOf(b) >= HARD || rule.conf === 'apart' && a.conf && gkey(a.conf) === gkey(b.conf) || rule.comb === 'may' && a.comb && b.comb && gkey(a.comb) !== gkey(b.comb) || yes(a.excl) || yes(b.excl);
  const pr2 = (a, b) => problemHard(rule, a, b);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (pr(ops[i], ops[j])) { const a = of(i), b = of(j); if (a === b) { if (rule.reba !== 'apart' || pr2(ops[i], ops[j])) why.push([ops[i], ops[j]]); } else bad[a][b] = bad[b][a] = 1; }
  U.forEach((x, i) => { const v = new Set(), q = [i]; while (q.length) for (const y of U[q.pop()].succ) if (!v.has(y)) { v.add(y); q.push(y); } x.rank = x.t + [...v].reduce((a, y) => a + U[y].t, 0); }); return { U, bad, why, sum: ops.reduce((a, o) => a + o.time, 0), ops };
}
// مجموعة أو عملية أطول من الزمن المتاح. ov: stop نبهني، team عمال أكتر على نفس القطعة، par محطة موازية
export const need = (x, C, ov) => { if (x.t <= C + EPS) return { w: 1, alt: false }; if (ov === 'team') for (let w = 2; w <= 4; w++) if (schedule(x.ops, w).t <= C + EPS) return { w, alt: false }; if (ov === 'par') for (let w = 2; w <= 8; w++) if (x.t / w <= C + EPS) return { w, alt: true }; return null; };

/* بحث: هل ينفع التوزيع في زمن C وعدد محطات محدود. كل محطة بتتملا لآخرها، والحالات المتكررة بتتساب */
function search(Pb, C, kMax, ov, lim) {
  const { U, bad } = Pb, m = U.length, N = U.map(x => need(x, C, ov)); if (N.some(x => !x) || Pb.why.length || U.some(x => x.clash)) return { bad: true, done: true };
  const eff = U.map((x, i) => N[i].w > 1 ? C : x.t), st = new Uint8Array(m), seen = new Map(), t0 = Date.now(); let best = null, bk = kMax + 1, nodes = 0, cut = false; const cur = []; const ord = U.map((_, i) => i).sort((a, b) => U[b].rank - U[a].rank || a - b);
  const maxPin = Math.max(-1, ...U.map(x => x.pin ?? -1));
  const fits = (L, u) => { if (N[u].w === 1 && L.every(x => N[x].w === 1)) return L.reduce((a, x) => a + U[x].t, U[u].t) <= C + EPS; const A = [...L, u], w = Math.max(...A.map(x => N[x].w)), alt = A.some(x => N[x].alt), o = A.flatMap(x => U[x].ops); return schedule(o, w, alt).t <= C + EPS; };
  const go = (j, left, rem) => { // j محطة جاية
    if (cut) return; if (!left) { if (j < bk) { bk = j; best = cur.map(x => x.slice()); } return; } if (j + Math.max(1, Math.ceil(rem / C - EPS)) >= bk) return; if (maxPin >= 0) { for (let i = 0; i < m; i++) if (!st[i] && U[i].pin != null && U[i].pin < j) return; if (left && maxPin >= bk - 0) return; }
    const key = st.join(''), o = seen.get(key); if (o != null && o <= j) return; seen.set(key, j); const vis = new Set(), L = [];
    const fill = () => { if (cut) return; if (++nodes > lim.n || (nodes & 255) === 0 && Date.now() - t0 > lim.ms) { cut = true; return; } const C0 = []; for (const i of ord) { if (st[i] || (U[i].pin != null && U[i].pin !== j) || L.some(x => bad[x][i])) continue; let r = true; for (const p of U[i].pred) if (!st[p]) { r = false; break; } if (r && fits(L, i)) C0.push(i); }
      if (!C0.length) { if (!L.length && maxPin < j) return; cur.push(L.slice()); const w = L.reduce((a, x) => a + eff[x], 0); go(j + 1, left - L.length, rem - w); cur.pop(); return; }
      for (const i of C0) { L.push(i); st[i] = 1; const k = L.slice().sort((a, b) => a - b).join(); if (!vis.has(k)) { vis.add(k); fill(); } st[i] = 0; L.pop(); if (cut || bk <= lim.enough) return; } }; fill(); };
  go(0, m, eff.reduce((a, x) => a + x, 0)); return { best, k: best ? bk : null, done: !cut, N };
}
const staff = (Pb, S, N) => S.map(L => { const w = Math.max(1, ...L.map(i => N[i].w)); return { w, alt: w > 1 && L.some(i => N[i].alt) }; });
// تنعيم: ننقل أو نبدل عشان الأحمال تقرب من بعض من غير ما أطول محطة تزيد
function smooth(Pb, S, W, C) {
  const { U, bad } = Pb, k = S.length, at = []; S.forEach((L, j) => L.forEach(i => at[i] = j)); const T = j => S[j].length ? stTime(S[j].flatMap(i => U[i].ops), W[j]) : 0; const t = S.map((_, j) => T(j)), okp = (i, j) => [...U[i].pred].every(p => at[p] <= j) && [...U[i].succ].every(p => at[p] >= j), okb = (i, j) => S[j].every(x => x === i || !bad[x][i]);
  const mv = (i, j) => { S[at[i]].splice(S[at[i]].indexOf(i), 1); S[j].push(i); at[i] = j; };
  for (let it = 0, go = true; go && it < 60; it++) { go = false; for (let i = 0; i < U.length; i++) { if (U[i].pin != null) continue; const a = at[i]; for (let b = 0; b < k; b++) { if (b === a) continue; const o = t[a] ** 2 + t[b] ** 2, was = [t[a], t[b]]; if (okp(i, b) && okb(i, b)) { mv(i, b); const x = T(a), y = T(b); if (y <= C + EPS && x ** 2 + y ** 2 < o - 1e-4 && S[a].length) { t[a] = x; t[b] = y; go = true; break; } mv(i, a); }
    for (const q of S[b].slice()) { if (U[q].pin != null) continue; mv(i, b); mv(q, a); if (okp(i, b) && okp(q, a) && okb(i, b) && okb(q, a)) { const x = T(a), y = T(b); if (x <= C + EPS && y <= C + EPS && x ** 2 + y ** 2 < o - 1e-4) { t[a] = x; t[b] = y; go = true; break; } } mv(q, b); mv(i, a); } if (at[i] !== a) break; void was; } } } return S;
}
// املا على التاكت: كل محطة تتملي لأقصى حد من اللي بعدها، فالوقت الفاضي كله يتجمع في محطة واحدة في الآخر ويبان
function fillUp(Pb, S, W, C) {
  const { U, bad } = Pb, at = []; S.forEach((L, j) => L.forEach(i => at[i] = j)); const T = (j, x) => stTime([...S[j], ...(x == null ? [] : [x])].flatMap(i => U[i].ops), W[j]);
  for (let j = 0; j < S.length - 1; j++) for (let go = true; go;) { go = false; const L = []; for (let b = j + 1; b < S.length; b++) for (const i of S[b]) if (U[i].pin == null && W[b].w === 1 && [...U[i].pred].every(p => at[p] <= j) && S[j].every(x => !bad[x][i]) && T(j, i) <= C + EPS) L.push(i); if (L.length) { const i = L.sort((a, b) => U[b].t - U[a].t)[0]; S[at[i]].splice(S[at[i]].indexOf(i), 1); S[j].push(i); at[i] = j; go = true; } }
  const k = S.map((L, j) => L.length ? j : -1).filter(j => j >= 0); return [k.map(j => S[j]), k.map(j => W[j])];
}
const pack = (Pb, S, W, by) => S.map((L, j) => ({ ...W[j], ops: order(Pb.ops.filter(o => L.some(i => Pb.U[i].ops.includes(o))).map(o => o.k), by) }));
export function solve(ops, o = {}) { // o: {C} حسب المستهدف، أو {k} حسب عدد المحطات
  const by = Object.fromEntries(ops.map(x => [x.k, x])), Pb = problem(ops, o.rule, o.pin), lim = { n: o.n || 60000, ms: o.ms || 700, enough: 0 }, ov = o.C ? o.ov || 'stop' : 'stop'; if (!ops.length) return { st: [], proved: true }; if (Pb.why.length) return { fail: 'clash', why: Pb.why }; if (Pb.U.some(x => x.clash)) return { fail: 'pin' };
  if (o.C) { const long = Pb.U.filter(x => !need(x, o.C, ov)); if (long.length) return { fail: 'long', long: long.map(x => ({ ops: x.ops, t: x.t, long: x.long })), C: o.C }; const LB = Math.ceil(Pb.U.reduce((a, x) => a + Math.min(x.t, o.C), 0) / o.C - EPS); lim.enough = LB; const r = search(Pb, o.C, Pb.U.length + 1 + Math.max(0, ...Pb.U.map(x => x.pin ?? 0)), ov, lim); if (!r.best) return { fail: 'none', proved: r.done }; const W = staff(Pb, r.best, r.N); if (o.fill) { const [S2, W2] = fillUp(Pb, r.best, W, o.C); return { st: pack(Pb, S2, W2, by), proved: r.done || r.k === LB, LB }; } return { st: pack(Pb, smooth(Pb, r.best, W, o.C), W, by), proved: r.done || r.k === LB, LB }; }
  const g = ops.every(x => Math.abs(x.time - Math.round(x.time)) < 1e-9) ? 1 : .1, up = x => Math.ceil(x / g - EPS) * g, k = Math.max(1, Math.min(o.k, 200)); lim.enough = k; const pinK = Math.max(-1, ...Pb.U.map(x => x.pin ?? -1)); if (pinK >= k) return { fail: 'pin' };
  let lo = Math.max(up(Pb.sum / k), Math.max(...Pb.U.map(x => x.t))), hi = Pb.sum, best = null, proved = true, LB = lo; const t0 = Date.now(); const top = search(Pb, hi, k, 'stop', lim); if (!top.best) return { fail: 'none', proved: top.done }; best = [hi, top];
  while (lo < hi - EPS) { const mid = hi - lo < g * 1.5 ? lo : up((lo + hi) / 2 - g / 2); const r = search(Pb, mid, k, 'stop', { ...lim, ms: Math.min(lim.ms, Math.max(60, 2600 - (Date.now() - t0))) }); if (r.best) { best = [mid, r]; hi = mid; } else { if (!r.done) proved = false; lo = mid + g; } }
  const [C, r] = best, W = r.best.map(() => ({ w: 1, alt: false })); return { st: pack(Pb, smooth(Pb, r.best, W, C), W, by), proved, LB, C };
}

/* ---------- قياس توزيع ومخالفاته ---------- */
export function measure(st, by, inp, tb = timeBudget(inp)) {
  const T = st.map(s => schedule(s.ops.map(k => by[k]).filter(Boolean), s.w || 1, s.alt)), t = T.map(x => x.t), used = st.filter(s => s.ops.length).length, mx = Math.max(0, ...t), sum = T.reduce((a, x) => a + x.sum, 0), men = st.reduce((a, s) => a + (s.ops.length ? s.w || 1 : 0), 0);
  return { T, t, mx, at: t.indexOf(mx), sum, men, used, bal: mx && men ? sum / (mx * men) : 0, out: mx ? tb.net / mx : 0, perMan: mx && men ? tb.net / mx / men : 0, idle: mx * men - sum };
}
export function check(st, ops, rule = RULES) {
  const at = {}, L = [], by = Object.fromEntries(ops.map(o => [o.k, o])); st.forEach((s, j) => s.ops.forEach(k => at[k] = j)); const put = (t, k, x) => L.push({ t, k, ...x });
  for (const o of ops) if (at[o.k] != null) for (const p of o.P) if (at[p] != null && at[p] > at[o.k]) put('pred', [o.k, p], { a: o, b: by[p] });
  const grp = (f, on, t) => { if (!on) return; const G = {}; ops.forEach(o => { const g = gkey(o[f]); if (g && at[o.k] != null) (G[g] = G[g] || []).push(o); }); for (const g in G) if (new Set(G[g].map(o => at[o.k])).size > 1) put(t, G[g].map(o => o.k), { g: G[g][0][f], n: new Set(G[g].map(o => at[o.k])).size }); }; grp('comb', rule.comb === 'must', 'comb'); grp('res', rule.res === 'one', 'res');
  st.forEach((s, j) => { const Q = s.ops.map(k => by[k]).filter(Boolean); for (let i = 0; i < Q.length; i++) for (let h = i + 1; h < Q.length; h++) { const a = Q[i], b = Q[h]; if (rule.conf === 'apart' && a.conf && gkey(a.conf) === gkey(b.conf)) put('conf', [a.k, b.k], { a, b, j }); } if (rule.comb === 'may') { const g = [...new Set(Q.filter(o => o.comb).map(o => gkey(o.comb)))]; if (g.length > 1) put('mix', Q.filter(o => o.comb).map(o => o.k), { j }); } if (rule.reba === 'apart') { const H = Q.filter(o => rebaOf(o) >= HARD); if (H.length > 1 && new Set(H.map(o => gkey(o.comb) || o.k)).size > 1) put('reba', H.map(o => o.k), { a: H[0], b: H[1], j }); } const e = Q.find(o => yes(o.excl)); if (e && Q.length > 1) put('excl', [e.k], { a: e, j }); }); return L;
}
// لو المستهدف مش ممكن: إيه اللي يحققه، كله محسوب
export function remedies(x, inp, tb, C = tb.pitch) { // x: {t, long, ops}
  const out = [], k = x.t / C; const q = need(x, C, 'team'); if (q && q.w > 1) out.push({ t: 'team', v: q.w, s: schedule(x.ops, q.w).t }); const w = Math.ceil(k - EPS); out.push({ t: 'par', v: w, s: x.t / w });
  if (tb.pitch) { for (const f of ['av', 'pf']) if (inp[f] < 100 && inp[f] * k <= 100) out.push({ t: f, v: Math.ceil(inp[f] * k * 10) / 10 }); const r = tb.plan ? tb.net / tb.plan : 1; out.push({ t: 'ot', v: Math.ceil((x.t * inp.target / r - tb.plan) / 60 / inp.shifts) }, { t: 'max', v: Math.floor(tb.net / x.t + EPS) }); } return out;
}

/* ---------- مطابقة سيناريو مرفوع على العمليات ---------- */
const toks = s => new Set(norm(s).split(' ').filter(w => w.length > 1)), sim = (a, b) => { const A = toks(a), B = toks(b); let n = 0; for (const x of A) if (B.has(x)) n++; return n / (Math.max(A.size, B.size) || 1); };
export function matchScen(scen, ops) {
  const used = new Set(), st = [], ix = {}, near = [], no = [], tdiff = []; let last = ''; for (const r of scen) { const s = r.st || last; last = s; if (!r.name) continue; if (!(s in ix)) { ix[s] = st.length; st.push({ n: s, w: 1, alt: false, ops: [] }); }
    let o = ops.find(q => !used.has(q.k) && (norm(q.name) === norm(r.name) || r.task && norm(q.task) === norm(r.task))); if (!o) { let b = .59; for (const q of ops) if (!used.has(q.k)) { const v = sim(q.name, r.name); if (v > b) { b = v; o = q; } } if (o) near.push([r.name, o]); } if (!o) { no.push(r); continue; } if (r.time != null && Math.abs(r.time - o.time) > EPS) tdiff.push([o, r.time]); used.add(o.k); st[ix[s]].ops.push(o.k); }
  return { st, near, no, tdiff };
}
/* ---------- نوع الخطوة من اسمها: اقتراح يتغير من الجدول ---------- */
export const KINDS = [['op', 'تجميع', 'Assembly'], ['insp', 'فحص', 'Inspection'], ['move', 'نقل ومناولة', 'Handling'], ['wait', 'انتظار', 'Waiting']];
export const kindOf = o => o.kind || (/فحص|اختبار|أختبار|إختبار|مراجعه|مراجعة|test|inspect|check/i.test(o.name) ? 'insp' : /^(تداول|سحب|نقل|رفع|ونش|مناولة|مناوله)|move|transfer|handling/i.test(o.name.trim()) ? 'move' : 'op');
// الأسهم من غير المكرر: لو أ قبل ب وب قبل ج، سهم أ لج مش محتاجينه
export function edges(ops) { const by = Object.fromEntries(ops.map(o => [o.k, o])), memo = {}; const anc = (k, d = 0) => { if (memo[k]) return memo[k]; const s = memo[k] = new Set(); if (d > 300) return s; for (const p of by[k].P) if (by[p]) { s.add(p); for (const q of anc(p, d + 1)) s.add(q); } return s; }; const E = []; for (const o of ops) { const P = o.P.filter(p => by[p]); for (const p of P) if (!P.some(q => q !== p && anc(q).has(p))) E.push([p, o.k]); } return E; }

/* ---------- المحاكاة: نفس مؤشرات الخط، كل واحد مرة واحدة ---------- */
// الأداء بيطول الزمن، والإتاحية أعطال على أطول محطة، والجودة معيب آخر الخط، والفواقد وقت راحة زيادة
export function lineParams(st, by, inp, g = 2.4) {
  const S = st.filter(s => s.ops.length), T = S.map(s => stTime(s.ops.map(k => by[k]), s)), mx = Math.max(...T), wi = T.indexOf(mx), pf = Math.max(1, Math.min(200, inp.pf || 100)) / 100, av = Math.max(1, Math.min(100, inp.av || 100)) / 100, pitch = 1, v = Math.max(.05, +(pitch / (mx / pf * .4)).toFixed(3));
  return { mx, L: +(S.length * g + 1).toFixed(1), pitch, v, acc: !inp.fixed, stations: S.map((s, i) => ({ name: s.n, pos: +((i + 1) * g).toFixed(1), time: +(T[i] / pf).toFixed(3), workers: s.w || 1, cv: (inp.cv || 0) / 100, ...((s.w || 1) < 2 ? { tasks: s.ops.map(k => ({ name: by[k].name, time: +(by[k].time / pf).toFixed(3), est: 0 })) } : {}), ...(i === wi && av < 1 ? { mttr: inp.mttr || 5, mtbf: +((inp.mttr || 5) * av / (1 - av)).toFixed(3) } : {}), ...(i === S.length - 1 && inp.ql < 100 ? { scrap: +(100 - inp.ql).toFixed(3) } : {}), src: { time: 'u' } })) };
}
export function simSettings(set, inp, loss = inp.loss) { const minutes = inp.brk + (loss || []).reduce((a, l) => a + (+l.min || 0), 0), sh = Math.max(1, inp.shifts || 1); return { ...set, hours: Math.min(24, inp.hours * sh), target: inp.target || 0, breaks: Array.from({ length: sh }, (_, i) => ({ at: +(inp.hours * (i + .5)).toFixed(2), min: minutes })).filter(b => b.min > 0) }; }
export function simModel(st, by, inp, H) { // H: {node, link, blank}
  const m = H.blank(), P = lineParams(st, by, inp), tb = timeBudget(inp), { mx, ...p } = P; m.settings = { ...simSettings(m.settings, inp), warm: 1, days: 5, reps: 3 }; const src = H.node('source', 'توريد', -p.L / 2 - 2.2, 0, 0, { type: 'wm', L: 1.6 }), line = H.node('lineSlat', 'خط', 0, 0, 0, p), sk = H.node('sink', 'تسليم', p.L / 2 + 4, 0, 90, {}); m.nodes.push(src, line, sk); m.links.push(H.link(src, line, { main: true }), H.link(line, sk)); return { m, tb, mx };
}
// خطوط المشروع كلها في مصنع واحد: اللي قبل الرئيسي بيغذيه، واللي بعده بيكمل وراه، والتحضير بيغذي الرئيسي
export function plant(lines, by, H, name, inp0) { // lines: [{name, st, inp}]
  const m = H.blank(), W = lines.filter(l => l.st && l.st.some(s => s.ops.length)); if (!W.length) return null; m.name = name || 'مشروع جديد'; m.en = m.name; m.settings = simSettings(m.settings, inp0, []);
  const sub = l => /sub|فرع|تحضير|تجهيز/i.test(l.name), mi = Math.max(0, W.findIndex(l => /main|رئيس/i.test(l.name) && !sub(l))), head = W.slice(0, mi).find(l => !sub(l)), chain = [head, W[mi], ...W.slice(mi + 1).filter(l => !sub(l))].filter(Boolean), feed = W.filter(l => !chain.includes(l)), pos = new Map(), ids = {}; let x = 0, prev = null;
  const put = (l, x0, z) => { const { mx, ...p } = lineParams(l.st, by, l.inp), q = H.node('lineSlat', l.name, x0 + p.L / 2, z, 0, p); m.nodes.push(q); ids[l.id] = q; pos.set(l, x0); return q; };
  for (const l of chain) { const q = put(l, x, 0); if (!prev) { const s = H.node('source', 'توريد ' + l.name, x - 2.2, 0, 0, { type: 'wm', L: 1.6 }); m.nodes.push(s); m.links.push(H.link(s, q, { main: true })); } else m.links.push(H.link(prev, q, { main: true })); prev = q; x += q.p.L + .1; }
  const M = ids[W[mi].id], mx0 = pos.get(W[mi]); feed.forEach((l, i) => { const st = Math.min(i, M.p.stations.length - 1), jx = mx0 + M.p.stations[st].pos - .5, z = -5.4 - i * 4.4, L = lineParams(l.st, by, l.inp).L, q = put(l, jx - L - .8, z), s = H.node('source', 'توريد ' + l.name, jx - L - 3, z, 0, { type: 'crate', L: 1.6 }), h = H.node('hoist', 'ونش ' + l.name, jx, z / 2 - .1, 90, { time: 10, L: Math.max(3.4, -z - .4), h: .6, ih: .7 }, { time: 'e' }); m.nodes.push(s, h); m.links.push(H.link(s, q, { main: true }), H.link(q, h), H.link(h, M, { st })); });
  const a = H.node('area', 'منتج جاهز', x + 3, 0, 0, { cap: 20, L: 4.4, W: 3.4 }), k = H.node('sink', 'تسليم', x + 9.5, 0, 90, {}); m.nodes.push(a, k); m.links.push(H.link(prev, a), H.link(a, k)); const X = m.nodes.map(n => n.x), c = (Math.min(...X) + Math.max(...X)) / 2; for (const n of m.nodes) n.x = +(n.x - c).toFixed(2); return { m, ids: Object.fromEntries(Object.entries(ids).map(([k, n]) => [k, n.id])) };
}
// زمن محطة المحاكاة ممكن يبقى رقم أو توزيع
export const stTimeOf = x => typeof x === 'number' ? x : !x ? 1 : x.d === 'emp' ? x.v.reduce((a, b) => a + b, 0) / x.v.length : x.d === 'tri' ? (x.a + x.m + x.b) / 3 : +x.m || 1;
export { list };
