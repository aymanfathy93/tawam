// فحص الموديل: وصلات غلط بتترفض وقت التوصيل، والموديل كله بيتراجع قبل التشغيل. من غير رسم، فبيشتغل كمان في Node
// sev: bad = النتيجة مالهاش معنى والتشغيل بيقف ، warn = محتاج نظرة والتشغيل بيكمل
import { ASSETS, typeName } from './assets.js'; import { mean, matsOf } from './engine.js';
const FLOW = { source: 1, sink: 1, station: 1, line: 1, conveyor: 1, queue: 1 }, isFlow = n => !!(n && FLOW[n.k]);
const srt = n => (n.p.stations || []).slice().sort((a, b) => a.pos - b.pos), jobs = n => n.k === 'station' && n.p.jobs && n.p.jobs.length > 0;
const back = l => l.role === 'rework', T = (a, b) => [a, b];
const q = s => `«${String(s || '').trim() || '؟'}»`;
/* مين بيسلم لمين: كل محطة على خط ليها عقدة لوحدها عشان نعرف الدايرة بتقفل فين */
function graph(m) {
  const N = new Map(m.nodes.map(n => [n.id, n])), E = [], key = (n, st) => n.k === 'line' && st != null && srt(n)[st] ? `${n.id}/s${st}` : n.id + '>', out = n => n.id + '<';
  for (const n of m.nodes) { if (!isFlow(n)) continue; let last = n.id + '>'; if (n.k === 'line') srt(n).forEach((s, i) => { E.push({ a: last, b: `${n.id}/s${i}`, in: 1 }); last = `${n.id}/s${i}`; }); E.push({ a: last, b: out(n), in: 1 }); }
  for (const l of m.links) { const A = N.get(l.a), B = N.get(l.b); if (!isFlow(A) || !isFlow(B) || back(l)) continue; E.push({ a: l.sa != null && A.k === 'line' && srt(A)[l.sa] ? key(A, l.sa) : out(A), b: key(B, l.st), l }); }
  return { N, E };
}
// الدواير: كل مجموعة عقد بترجع لبعضها
function loops(m) {
  const { N, E } = graph(m), O = {}, V = new Set(); for (const e of E) { (O[e.a] = O[e.a] || []).push(e); V.add(e.a); V.add(e.b); }
  let ix = 0; const I = {}, L = {}, on = {}, S = [], R = []; // Tarjan من غير تكرار ذاتي عشان الموديلات الكبيرة
  for (const r of V) { if (I[r] != null) continue; const W = [[r, 0]]; I[r] = L[r] = ix++; S.push(r); on[r] = 1; while (W.length) { const w = W[W.length - 1], [v] = w, e = (O[v] || [])[w[1]++]; if (e) { if (I[e.b] == null) { I[e.b] = L[e.b] = ix++; S.push(e.b); on[e.b] = 1; W.push([e.b, 0]); } else if (on[e.b]) L[v] = Math.min(L[v], I[e.b]); } else { W.pop(); if (W.length) { const u = W[W.length - 1][0]; L[u] = Math.min(L[u], L[v]); } if (L[v] === I[v]) { const c = []; let x; do { x = S.pop(); on[x] = 0; c.push(x); } while (x !== v); if (c.length > 1) R.push(new Set(c)); } } } }
  return R.map(c => {
    const nid = k => k.replace(/[<>]$|\/s\d+$/, ''), ids = [...new Set([...c].map(nid))], ln = E.filter(e => e.l && c.has(e.a) && c.has(e.b)).map(e => e.l), into = E.filter(e => e.l && !c.has(e.a) && c.has(e.b)), exit = E.filter(e => !c.has(e.b) && c.has(e.a) && (!e.in || true)).filter(e => e.l);
    // محطة بتستنى قطعة راجعة من نفس الدايرة قبل ما تبدأ = وقوف للأبد
    const dead = [...c].find(k => { const n = N.get(nid(k)), st = k.includes('/s'), A = E.filter(e => e.b === k); const own = st ? srt(n)[+k.split('/s')[1]] : n.p; return (st || (n.k === 'station' && k.endsWith('>'))) && own.join !== false && A.length > 1 && A.some(e => c.has(e.a) && e.l); });
    // نرتب الأسامي بترتيب المشي
    const seq = []; let cur = ln[0] && ln[0].a; while (cur && !seq.includes(cur)) { seq.push(cur); const nx = ln.find(l => l.a === cur && !seq.includes(l.b)) || ln.find(l => l.a === cur); cur = nx && nx.b; } return { ids, seq: seq.length ? seq : ids, links: ln.map(l => l.id), dead: dead && nid(dead), into: into.length, exit: exit.length };
  });
}
const chain = (m, ids) => { const L = [...ids, ids[0]].slice(0, 7).map(i => q((m.nodes.find(n => n.id === i) || {}).name)); return L; };

/* توصيلة جديدة: null لو مقبولة، أو السبب */
export function canLink(m, a, b, st) {
  const A = m.nodes.find(n => n.id === a), B = m.nodes.find(n => n.id === b); if (!A || !B) return T('العنصر ده مش موجود', 'That item does not exist'); const x = q(A.name), y = q(B.name);
  if (a === b) return T(`${x} مينفعش يتوصل بنفسه. دوس على العنصر اللي بعده`, `${x} cannot be linked to itself. Click the item after it`);
  for (const [n, z] of [[A, x], [B, y]]) {
    if (n.k === 'decor') return T(`${z} شكل بس ومالوش شغل، فمينفعش يتوصل`, `${z} is decoration only, so it cannot be linked`);
    if (n.k === 'fleet') return T(`${z} وسيلة نقل ومش بتتوصل بسهم. وصل المكانين ببعض، وبعدين اختاره من «طريقة النقل» في الوصلة`, `${z} is transport and takes no arrow. Link the two places, then choose it under Transport on that link`);
    if (n.k === 'crew') return T(`${z} فريق عمال ومش بيتوصل بسهم. اختاره من خانة «فريق العمال» في الماكينة نفسها`, `${z} is a team and takes no arrow. Choose it in the machine's Operator team field`);
  }
  if (A.k === 'sink') return T(`${x} آخر المشوار، مفيش حاجة بتخرج منه. ابدأ من العنصر اللي قبله`, `${x} is the end, nothing leaves it. Start from the item before it`);
  if (B.k === 'source') return T(`${y} بداية توريد، مفيش حاجة بتدخله. ابدأ منه هو`, `${y} is a supply, nothing enters it. Start from it instead`);
  if (A.k === 'source' && B.k === 'sink') return T(`${x} رايح على ${y} على طول من غير أي شغل. وصله بمحطة أو ماكينة الأول`, `${x} goes straight to ${y} with no work in between. Link it to a station or machine first`);
  if (jobs(B)) return T(`${y} ماكينة بتنتج من خطة الاسطمبات ومش بتستقبل قطع. وصل اللي بيخرج منها`, `${y} makes parts from its mould plan and takes no input. Link what comes out of it`);
  if (m.links.some(l => l.a === a && l.b === b)) return T(`${x} متوصل بـ ${y} فعلا`, `${x} is already linked to ${y}`);
  const n = loops(m).filter(c => c.dead).length, t = { ...m, links: [...m.links, { id: 'l0', a, b, st }] }, L = loops(t).filter(c => c.dead); if (L.length > n) { const c = L.find(c => c.links.includes('l0')) || L[0], z = chain(t, c.seq); return T(`الوصلة دي بتقفل دايرة: ${z.join(' ← ')}. ${q(t.nodes.find(i => i.id === c.dead).name)} هيستنى قطعة راجعة من نفسه ويقف للأبد`, `This link closes a circle: ${z.join(' → ')}. ${q(t.nodes.find(i => i.id === c.dead).name)} would wait for its own output forever`); }
  return null;
}

/* أماكن الدخول والخروج من فوق، بنفس حساب الرسم */
function port(n, out, st) {
  const p = n.p, L = +p.L || 0; let x = 0, z = 0; if (n.k === 'line' && st != null && srt(n)[st]) x = srt(n)[st].pos - L / 2; else if (n.k === 'line' || n.k === 'conveyor') { x = (out ? 1 : -1) * (L / 2 - .1); if (n.a === 'curve') { const R = p.R || 1.4; x = out ? R / 2 : -R / 2; z = x; } } else if (['hoist', 'vac', 'robot', 'palz'].includes(n.a)) x = (out ? .5 : -.5) * (n.a === 'hoist' || n.a === 'palz' ? L : L * 2);
  const r = (n.r || 0) * Math.PI / 180; return [n.x + x * Math.cos(r) - z * Math.sin(r), n.z + x * Math.sin(r) + z * Math.cos(r)];
}
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), half = n => n.k === 'line' || n.k === 'conveyor' ? 0 : Math.max(+n.p.L || 0, +n.p.W || 0, 1.6) / 2;
const capOut = n => n.k === 'conveyor' || n.k === 'line' ? 1 : n.k === 'queue' ? n.p.cap || 1e9 : n.k === 'station' ? Math.max(1, n.p.servers | 0) * Math.max(1, n.p.split | 0, ...(n.p.jobs || []).map(j => j.out | 0)) : 1e9, capIn = n => n.k === 'conveyor' || n.k === 'line' ? 1 : n.k === 'queue' ? n.p.cap || 1e9 : n.k === 'station' ? Math.max(1, n.p.servers | 0) * Math.max(1, n.p.batchIn | 0) : 1e9;

/* الأصناف اللي بتوصل لكل عنصر وبتخرج منه */
export function flows(m, N = new Map(m.nodes.map(n => [n.id, n]))) {
  const In = {}, Out = {}; for (const n of m.nodes) if (isFlow(n)) { In[n.id] = new Set(); Out[n.id] = new Set(); }
  for (const n of m.nodes) { if (!Out[n.id]) continue; const O = Out[n.id], p = n.p; if (n.k === 'source') (p.mode === 'rate' && p.more && p.more.length ? matsOf(p).map(x => x.type || 'x') : p.mix && p.mix.length ? p.mix.map(x => x.type) : [p.type || 'x']).forEach(x => O.add(x)); if (jobs(n)) p.jobs.forEach(j => O.add(j.type)); if (n.k === 'queue') { if (p.init) O.add(p.type || 'x'); (p.inits || []).forEach(x => O.add(x.type)); } }
  let go = true, g = 0; while (go && g++ < 400) { go = false; for (const l of m.links) { const A = N.get(l.a), B = N.get(l.b); if (!isFlow(A) || !isFlow(B)) continue; const first = B.k === 'station' ? m.links.find(x => x.b === B.id) === l : B.k === 'line' ? l.st == null : true; for (const x of Out[A.id]) { if (l.types && l.types.length && !l.types.includes(x)) continue; if (!In[B.id].has(x)) { In[B.id].add(x); go = true; } if (!first || jobs(B)) continue; let y = x; if (B.k === 'line') { for (const s of srt(B)) if (s.make) y = s.make; } else if (B.p.make) y = B.p.make; if (B.k !== 'sink' && !Out[B.id].has(y)) { Out[B.id].add(y); go = true; } } } }
  return { In, Out };
}

/* الفحص الكامل */
export function check(m) {
  const N = new Map(m.nodes.map(n => [n.id, n])), R = [], add = (sev, code, ids, ar, en, far, fen, o = {}) => R.push({ sev, code, ids: ids.filter(Boolean), msg: T(ar, en), fix: T(far, fen), links: [], ...o }), nm = i => q((N.get(i) || {}).name), good = [];
  const F = m.nodes.filter(isFlow);
  const src = F.filter(n => n.k === 'source' || jobs(n) || (n.k === 'queue' && (n.p.init || (n.p.inits || []).length))), snk = F.filter(n => n.k === 'sink');
  if (!F.some(n => n.k === 'source' || jobs(n))) add('bad', 'nosource', [], 'مفيش بداية توريد', 'There is no supply', 'ضيف «توريد خامة أو أجزاء» من «بداية ونهاية»', 'Add a Supply from Start and end'); if (!snk.length) add('bad', 'nosink', [], 'مفيش نهاية تسليم', 'There is no shipping point', 'ضيف «شحن وتسليم» من «بداية ونهاية»', 'Add Shipping from Start and end');
  if (!F.some(n => n.k === 'station' || (n.k === 'line' && srt(n).length))) add('bad', 'nowork', [], 'مفيش ولا محطة ولا ماكينة', 'There is no station or machine', 'ضيف محطة أو ماكينة أو خط تجميع', 'Add a station, a machine or an assembly line');
  // كل وصلة لوحدها
  const seen = new Set();
  for (const l of m.links) {
    const A = N.get(l.a), B = N.get(l.b), at = { links: [l.id] }; if (!A || !B) { add('bad', 'lost', [A && l.a, B && l.b], 'وصلة رايحة لعنصر مش موجود', 'A link points at a missing item', 'امسح الوصلة ووصلها من جديد', 'Delete the link and make it again', at); continue; } const x = nm(l.a), y = nm(l.b), P = `${x} ← ${y}`, Pe = `${x} → ${y}`;
    if (l.a === l.b) { add('bad', 'self', [l.a], `${x} متوصل بنفسه`, `${x} is linked to itself`, 'امسح الوصلة دي', 'Delete this link', at); continue; }
    if (!isFlow(A) || !isFlow(B) || A.k === 'sink' || B.k === 'source' || (A.k === 'source' && B.k === 'sink') || jobs(B)) { const r = canLink({ ...m, links: [] }, l.a, l.b); add('bad', 'kind', [l.a, l.b], `وصلة غلط من ${x} إلى ${y}. ${r[0]}`, `Wrong link from ${x} to ${y}. ${r[1]}`, 'امسح الوصلة دي من خانة الوصلات', 'Delete this link under Links', at); continue; }
    good.push(l); const k = `${l.a}|${l.b}|${l.st ?? ''}|${(l.types || []).join()}`; if (seen.has(k)) add('warn', 'twice', [l.a, l.b], `الوصلة ${P} متكررة مرتين`, `The link ${Pe} is there twice`, 'امسح واحدة منهم', 'Delete one of them', at); seen.add(k);
    if (l.st != null && (B.k !== 'line' || !srt(B)[l.st])) add('bad', 'nost', [l.a, l.b], `${x} متوصل بمحطة مش موجودة على ${y}`, `${x} is linked to a station that is not on ${y}`, `اختار المحطة من الوصلات بتاعة ${x}`, `Choose the station in the links of ${x}`, at);
    if (l.via) { const V = N.get(l.via), min = l.min || 1; if (!V || V.k !== 'fleet') add('bad', 'novia', [l.a, l.b], `النقل بين ${x} و${y} على وسيلة نقل مش موجودة`, `Transport from ${x} to ${y} uses a missing vehicle`, 'اختار وسيلة نقل تانية من الوصلة أو خليها «مباشر»', 'Choose another vehicle on the link, or Direct', at); else { const c = Math.min(capOut(A), capIn(B)); if (min > c) add('bad', 'trip', [l.a, l.b, l.via], `الرحلة من ${x} إلى ${y} مستنية ${min} قطعة، والمكان ياخد ${c} بس، فمش هتتحرك أبدا`, `The trip from ${x} to ${y} waits for ${min} pieces but only ${c} fit, so it never leaves`, `قلل «أقل كمية للرحلة» لـ ${c} أو كبر السعة`, `Lower the minimum per trip to ${c} or raise the capacity`, at); } }
    else if (A.k !== 'source' && B.k !== 'sink' && !B.p.pull) { const g = D(port(A, true, l.sa), port(B, false, l.st)) - half(A) - half(B); if (g > 8) add('warn', 'far', [l.a, l.b], `بين ${x} و${y} حوالي ${Math.round(g)} متر من غير سير ولا وسيلة نقل، فالقطعة بتتنقل في لحظة`, `About ${Math.round(g)} m between ${x} and ${y} with no conveyor or transport, so pieces jump instantly`, 'حط سير بينهم، أو اختار وسيلة نقل من الوصلة', 'Put a conveyor between them, or choose transport on the link', at); }
  }
  // سير متوصل بالعكس: اللي قبله ناحية آخره واللي بعده ناحية أوله
  for (const n of F) { if (!(n.k === 'conveyor' || n.k === 'line') || n.p.loop || n.a === 'curve' || (+n.p.L || 0) < 2) continue; const s = port(n, false), e = port(n, true), I = good.filter(l => l.b === n.id && l.st == null && !l.via), O = good.filter(l => l.a === n.id && l.sa == null && !l.via); if (!I.length || !O.length) continue; const lean = (P, k) => P.reduce((a, l) => { const o = N.get(k ? l.b : l.a), c = [o.x, o.z], pt = o.k === 'line' || o.k === 'conveyor' ? port(o, !k, k ? l.st : null) : c; return a + (k ? D(pt, e) - D(pt, s) : D(pt, s) - D(pt, e)); }, 0); if (lean(I, 0) > 1 && lean(O, 1) > 1) add('warn', 'reverse', [n.id], `${nm(n.id)} ماشي عكس اتجاه الوصلات: الشغل داخل من آخره وخارج من أوله`, `${nm(n.id)} runs against its links: work enters at its end and leaves at its start`, `لف ${nm(n.id)} 180 درجة`, `Turn ${nm(n.id)} by 180 degrees`, { rot: n.id }); }
  // كل عنصر لوحده
  const hub = snk.filter(n => good.some(l => l.b === n.id)); if (snk.length && !hub.length) add('bad', 'sinkoff', [snk[0].id], `${nm(snk[0].id)} مفيش حاجة داخلة له`, `Nothing goes into ${nm(snk[0].id)}`, 'وصل آخر محطة بيه', 'Link the last station to it');
  const MS = m.nodes.filter(n => n.k === 'source' && matsOf(n.p).length > 1), kinds = MS.length ? new Set(MS.flatMap(n => matsOf(n.p).map(z => z.type || 'x'))) : null, fl = kinds && flows(m, N);
  for (const n of F) {
    const I = good.filter(l => l.b === n.id && !back(l)), O = good.filter(l => l.a === n.id), x = nm(n.id), p = n.p, idle = !I.length && !O.length, fix = [`دوس على ${x} وبعدين «وصل بـ»`, `Click ${x}, then Connect to`];
    if (idle) { if (n.k === 'sink' && !hub.length) continue; add('warn', 'alone', [n.id], `${x} مش متوصل بحاجة، ومش داخل في الحساب`, `${x} is not linked to anything and is left out`, fix[0] + '، أو امسحه', fix[1] + ', or delete it'); continue; }
    const feeds = n.k === 'source' || jobs(n), stock = n.k === 'queue' && (p.init || (p.inits || []).length);
    if (!feeds && !I.length) stock ? add('warn', 'nofeed', [n.id], `${x} بيبدأ برصيد ومفيش حاجة داخلة له، فهيفضى`, `${x} starts with stock but nothing refills it`, 'وصل بيه توريد أو محطة', 'Link a supply or a station to it') : add('bad', 'noin', [n.id], `${x} مفيش حاجة داخلة له، فعمره ما هيشتغل`, `Nothing goes into ${x}, so it never works`, `وصل العنصر اللي قبله بـ ${x}`, `Link the item before it to ${x}`);
    else if (n.k === 'line' && !I.some(l => l.st == null)) add('bad', 'nostart', [n.id], `مفيش حاجة داخلة لأول ${x}، كل الوصلات على محطات في النص`, `Nothing enters the start of ${x}; all links go to stations along it`, 'وصل توريد المنتج بـ «بداية الخط»', 'Link the product supply to Line start');
    if (n.k !== 'sink' && !O.length) add('bad', 'noout', [n.id], `اللي بيخرج من ${x} مش رايح لحتة، فبيختفي من الحساب`, `What leaves ${x} goes nowhere and disappears`, `وصل ${x} باللي بعده`, `Link ${x} to the next item`);
    if (n.k === 'source' && p.mode === 'rate' && p.more) for (const z of p.more) if (!(mean(z.every) > 0)) add('bad', 'every', [n.id], `${x} بيوصله ${q(typeName(z.type, 0, m))} والمدة مش مكتوبة`, `${x} receives ${q(typeName(z.type, 1, m))} but its interval is missing`, 'اكتب «بتوصل كل» في كارت الخامة', 'Type how often it arrives on the material card');
    if (n.k === 'source' && p.mode === 'rate' && !(mean(p.every) > 0)) add('bad', 'every', [n.id], `${x} بيوصل كل فترة، والفترة مش مكتوبة`, `${x} arrives over time but the interval is missing`, 'اكتب «كل قد إيه» بالثانية', 'Type the interval in seconds');
    if (n.k === 'station' && !jobs(n) && !(mean(p.time) > 0)) add('bad', 'time', [n.id], `زمن ${x} مش مكتوب`, `${x} has no time`, 'اكتب الزمن بالثانية من تاب العمليات', 'Type its time in seconds on the Operations tab', { ops: 1 });
    if (n.k === 'line') { const S = srt(n), z = S.filter(s => !(mean(s.time) > 0)); if (z.length) add('bad', 'time', [n.id], `${z.length === 1 ? `زمن محطة ${q(z[0].name)}` : `أزمنة ${z.length} محطات`} على ${x} مش مكتوب`, `${z.length} station${z.length > 1 ? 's' : ''} on ${x} without a time`, 'اكتب الزمن بالثانية من تاب العمليات', 'Type the time in seconds on the Operations tab', { ops: 1 }); if (!S.length) add('warn', 'bare', [n.id], `${x} مفيهوش محطات، فبيشتغل كأنه سير`, `${x} has no stations, so it acts as a conveyor`, 'ضيف محطاته من تاب الخطوط', 'Add its stations on the Lines tab', { lin: 1 }); }
    if (p.crew && (N.get(p.crew) || {}).k !== 'crew') add('warn', 'nocrew', [n.id], `فريق العمال بتاع ${x} مش موجود، فهيشتغل من غير ما يستنى حد`, `The team of ${x} is missing, so it runs without waiting for anyone`, 'اختار فريق تاني أو «من غير»', 'Choose another team or None');
    if (p.route === 'pct' && O.length > 1 && !O.some(l => (l.w ?? 1) > 0)) add('warn', 'share', [n.id], `نسب الخروج من ${x} كلها صفر`, `All exit shares of ${x} are zero`, 'اكتب النسب في الوصلات', 'Type the shares on the links');
    // كذا خامة داخلين على وصلة واحدة: المحطة هتاخدهم كأنهم نفس القطعة
    if (kinds && (n.k === 'station' || n.k === 'line')) for (const l of I) { if (l.types && l.types.length === 1) continue; const A = N.get(l.a), T0 = [...(fl.Out[l.a] || [])].filter(z => kinds.has(z)); if (T0.length < 2 || !['source', 'queue', 'conveyor'].includes(A.k)) continue; const nn = T0.slice(0, 3).map(z => q(typeName(z, 0, m))).join(' و'), ne = T0.slice(0, 3).map(z => q(typeName(z, 1, m))).join(', '); add('warn', 'mixin', [l.a, l.b], `${nn} داخلين على ${x} في وصلة واحدة، فهياخدهم كأنهم نفس القطعة`, `${ne} enter ${x} on one link, so it treats them as the same piece`, A.k === 'conveyor' ? 'لو المحطة بتاخد قطعة من كل خامة، وصل كل خامة بيها لوحدها من التوريد أو من مخزن قبلها' : `لو المحطة بتاخد قطعة من كل خامة، افتح وصلات ${nm(l.a)} ودوس «وصلة لكل خامة»`, A.k === 'conveyor' ? 'If the station takes one of each, link each material to it from the supply or a store before it' : `If the station takes one of each, open the links of ${nm(l.a)} and press "A link per material"`, { links: [l.id] }); }
    // تجميع: المحطة بتستنى واحدة من كل وصلة
    const G = n.k === 'station' && !jobs(n) && p.join !== false ? [I] : []; for (const g of G) if (g.length > 1 && p.batchIn > 1) add('warn', 'batch', [n.id], `${x} بيجمع ${p.batchIn} في عبوة وداخله أكتر من وصلة، فالتجميع في عبوة مش هيحصل`, `${x} packs ${p.batchIn} together but has several inputs, so packing is ignored`, 'خلي الدخول من سير واحد قبله', 'Bring everything in on one conveyor');
  }
  // أصناف
  const { Out } = flows(m, N), TN = t => q(typeName(t, 0, m)), TE = t => q(typeName(t, 1, m));
  for (const l of good) if (l.types && l.types.length && Out[l.a].size && !l.types.some(x => Out[l.a].has(x))) add('bad', 'type', [l.a, l.b], `${nm(l.b)} مستني ${l.types.map(TN).join('، ')} من ${nm(l.a)}، والصنف ده مش بيوصل هناك`, `${nm(l.b)} waits for ${l.types.map(TE).join(', ')} from ${nm(l.a)}, which never gets it`, 'غير الصنف في التوريد أو في المكان ده', 'Change the item at the supply or at this place', { links: [l.id] });
  for (const n of F) { const O = good.filter(l => l.a === n.id && !back(l)); if (!O.length || !O.some(l => l.types && l.types.length)) continue; const no = [...Out[n.id]].filter(x => !O.some(l => !l.types || !l.types.length || l.types.includes(x))); if (no.length) add('bad', 'stuck', [n.id], `${no.map(TN).join('، ')} بيوصل لـ ${nm(n.id)} ومفيش وصلة بتاخده، فهيقفل المكان`, `${no.map(TE).join(', ')} reaches ${nm(n.id)} but no link takes it, so it blocks`, 'وصل المكان بحد بيستعمل الصنف ده', 'Link it to something that uses this item'); }
  for (const n of F) if (n.k === 'station' && !jobs(n) && n.p.join == null) { const g = good.filter(l => l.b === n.id && !(l.types && l.types.length)), by = {}; for (const l of g) for (const x of Out[l.a]) (by[x] = by[x] || new Set()).add(l.a); const e = Object.entries(by).find(([, s]) => s.size > 1); if (e) add('warn', 'both', [n.id, ...e[1]], `${nm(n.id)} داخله نفس الصنف من ${[...e[1]].map(nm).join(' و')}، وهيستنى واحدة من كل ناحية قبل ما يشتغل`, `${nm(n.id)} gets the same item from ${[...e[1]].map(nm).join(' and ')} and waits for one of each before it starts`, 'اختار: تجميع قطعة من كل ناحية، ولا نفس القطعة جاية من مكانين', 'Choose: assembly of one from each, or the same piece coming from two places', { join: n.id }); }
  // وصلة بتعدي محطة من غير ما تمر عليها: جزء من الشغل بيسبق
  { const nx = {}, pv = {}; for (const l of good) if (!back(l)) { (nx[l.a] = nx[l.a] || []).push(l); (pv[l.b] = pv[l.b] || []).push(l); } const walk = (id, M, f, stop) => { const Z = new Set([id]), K = [id]; while (K.length) for (const l of M[K.pop()] || []) { const b = l[f]; if (b === stop || Z.has(b)) continue; Z.add(b); K.push(b); } return Z; };
    for (const n of F) { if (n.k === 'source') continue; const O = (nx[n.id] || []).filter(l => !(l.types && l.types.length)); if (O.length < 2) continue; for (const y of O) for (const x of O) { if (x.b === y.b) continue; const fw = walk(x.b, nx, 'b', n.id); if (!fw.has(y.b)) continue; const bw = walk(y.b, pv, 'a', n.id), sk = [...fw].filter(i => i !== y.b && bw.has(i)).map(i => N.get(i)).filter(k => k.k === 'station' || (k.k === 'line' && srt(k).length)); if (!sk.length || R.some(r => r.code === 'skip' && r.links[0] === y.id)) continue; const test = sk.find(k => /^(testroom|tester|water)$/.test(k.a)); add('warn', 'skip', [n.id, y.b, ...sk.map(k => k.id)], `الوصلة من ${nm(n.id)} إلى ${nm(y.b)} بتعدي ${sk.slice(0, 3).map(k => nm(k.id)).join(' و')}، فجزء من الشغل ${test ? 'هيخرج من غير اختبار' : 'مش هيمر عليه'}`, `The link from ${nm(n.id)} to ${nm(y.b)} goes around ${sk.slice(0, 3).map(k => nm(k.id)).join(' and ')}, so some work ${test ? 'leaves untested' : 'never passes it'}`, 'لو ده مش مقصود امسح الوصلة دي', 'If this is not intended, delete this link', { links: [y.id], del: 1 }); } } }
  // الدواير
  for (const c of loops(m)) { const z = chain(m, c.seq), o = { links: c.links }; if (c.dead) add('bad', 'loop', c.ids, `دايرة مقفولة: ${z.join(' ← ')}. ${nm(c.dead)} مستني قطعة راجعة من نفسه`, `Closed circle: ${z.join(' → ')}. ${nm(c.dead)} waits for its own output`, 'امسح الوصلة اللي راجعة لورا', 'Delete the link that goes back', o); else if (!c.exit) add('bad', 'loop', c.ids, `الشغل بيلف في دايرة ومش بيخرج: ${z.join(' ← ')}`, `Work goes round and never leaves: ${z.join(' → ')}`, 'وصل واحد منهم بالشحن أو امسح الوصلة الراجعة', 'Link one of them onward or delete the link that goes back', o); else if (c.into) add('warn', 'loop', c.ids, `فيه مسار راجع لورا: ${z.join(' ← ')}`, `A path goes back: ${z.join(' → ')}`, 'لو ده مش إعادة تشغيل مقصودة امسح الوصلة الراجعة', 'If this is not planned rework, delete the link that goes back', o); }
  // لازم يكون فيه طريق كامل من توريد لتسليم
  if (hub.length && src.length && !R.some(r => r.sev === 'bad')) { const nx = {}; for (const l of good) (nx[l.a] = nx[l.a] || []).push(l.b); const Z = new Set(src.map(n => n.id)), Q = [...Z]; while (Q.length) for (const b of nx[Q.pop()] || []) if (!Z.has(b)) { Z.add(b); Q.push(b); } if (!hub.some(n => Z.has(n.id))) add('bad', 'nopath', hub.map(n => n.id), 'مفيش طريق كامل من التوريد للشحن', 'No full path from supply to shipping', 'كمل الوصلات من الأول للآخر', 'Complete the links from start to end'); }
  for (const n of m.nodes) if (n.k === 'fleet' && !m.links.some(l => l.via === n.id)) add('warn', 'fleet', [n.id], `${nm(n.id)} مفيش وصلة بتستخدمه، فهيفضل واقف`, `No link uses ${nm(n.id)}, so it stands still`, 'اختاره من «طريقة النقل» في الوصلة، أو امسحه', 'Choose it under Transport on a link, or delete it'); else if (n.k === 'crew' && !m.nodes.some(k => k.p.crew === n.id)) add('warn', 'crew', [n.id], `${nm(n.id)} مفيش ماكينة بتستخدمه`, `No machine uses ${nm(n.id)}`, 'اختاره من «فريق العمال» في الماكينة، أو امسحه', 'Choose it as the operator team of a machine, or delete it');
  return R.sort((a, b) => (a.sev === 'warn') - (b.sev === 'warn'));
}

/* بعد التشغيل: نتيجة مالهاش معنى لازم تتقال */
export function after(m, R) {
  const o = [], N = new Map(m.nodes.map(n => [n.id, n])), nm = i => q((N.get(i) || {}).name), add = (sev, code, ids, ar, en, far, fen) => o.push({ sev, code, ids, msg: T(ar, en), fix: T(far, fen), links: [] });
  if (!R) return o; const no = Object.entries(R.nodes).filter(([id, x]) => !id.includes('/') && x.k !== 'source' && x.k !== 'sink' && !x.in && !x.out && !x.cyc && m.links.some(l => l.b === id) && !jobs(N.get(id) || { k: '' })).map(x => x[0]);
  if (!(R.perDay > 0)) { const w = Object.entries(R.nodes).filter(([, x]) => x.k === 'station' && x.miss).flatMap(([id, x]) => Object.entries(x.miss).filter(e => e[1] > .9).map(e => [id, m.links.find(l => l.id === e[0])])).filter(x => x[1])[0]; add('bad', 'zero', w ? [w[0].split('/')[0], w[1].a] : no.slice(0, 1), w ? `مفيش ولا قطعة وصلت للشحن. ${nm(w[0].split('/')[0])} مستني من ${nm(w[1].a)} ومفيش حاجة بتوصل` : 'مفيش ولا قطعة وصلت للشحن في أيام القياس', w ? `Nothing reached shipping. ${nm(w[0].split('/')[0])} waits for ${nm(w[1].a)} and nothing comes` : 'Nothing reached shipping in the measured days', 'راجع الوصلات والأزمنة، أو زود أيام القياس', 'Check links and times, or measure more days'); }
  else for (const id of no.slice(0, 6)) add('warn', 'never', [id], `${nm(id)} متوصل بس ولا قطعة وصلتله`, `${nm(id)} is linked but never got a piece`, 'راجع اتجاه الوصلة اللي قبله وطريقة التوزيع', 'Check the link before it and how work is shared');
  return o;
}
