// الحسابات اللي بتتعمل في الخلفية، بنفس الأسماء في الـ Worker وفي الصفحة لو الـ Worker مش متاح
import { experiment } from './engine.js'; import { auto, neck } from './analysis.js'; import { what, doe, pull, spread, future } from './what.js'; import { compare } from './slpcmp.js'; import { scen } from './trial.js';
export const JOBS = { run: (a, say) => experiment(a.m, { ...a.o, log: true }), auto: (a, say) => auto(a.m, a.R, { ...a.o, say }), neck: (a, say) => neck(a.m, a.R, { ...a.o, say }), spread: (a, say) => spread(a.m, a.R, { ...a.o, say }), pull: (a, say) => pull(a.m, a.R, { ...a.o, say }), what: (a, say) => what(a.m, { ...a.o, say }), doe: (a, say) => doe(a.m, { ...a.o, say }), future: a => future(a.m, a.o.ops), slp: (a, say) => compare(a.m, { ...a.o, say }), lay: (a, say) => scen(a.m, { ...a.o, say }) };
// الرسم والأشكال مالهمش دعوة بالحساب، فمش بيتبعتوا معاه
export const lean = m => { if (!m || !(m.cad || m.shapes)) return m; const o = { ...m }; delete o.cad; delete o.shapes; return o; };
// خط حساب: طلب ورا طلب، وممكن يتلغي كله من غير ما يأثر على غيره
export function lane() {
  let W, id = 0, cb = {};
  const worker = () => { if (W !== undefined) return W; try { W = new Worker(URL.createObjectURL(new Blob([__WORKER__], { type: 'text/javascript' }))); W.onmessage = e => { const c = cb[e.data.id]; if (!c) return; if (e.data.p != null) return c.say && c.say(e.data.p, e.data.s); delete cb[e.data.id]; e.data.err ? c.no(new Error(e.data.err)) : c.ok(e.data.r); }; W.onerror = () => { const c = cb; cb = {}; W = null; for (const k in c) c[k].retry(); }; } catch { W = null; } return W; };
  return { ask: (cmd, a0, say) => new Promise((ok, no) => { const a = a0 && a0.m ? { ...a0, m: lean(a0.m) } : a0; const here = () => setTimeout(() => { try { ok(JOBS[cmd](a, say || (() => { }))); } catch (e) { no(e); } }, 30), w = worker(); if (!w) return here(); const n = ++id; cb[n] = { ok, no, say, retry: here }; w.postMessage({ id: n, cmd, a }); }), stop() { if (W && Object.keys(cb).length) { W.terminate(); W = undefined; cb = {}; } } };
}
