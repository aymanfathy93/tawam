// موديلات البداية: موديل فاضي، ومثال متخيل بأرقام مش حقيقية
import { ASSETS } from './assets.js';
let uid = 0;
export const BASE = { plasticHours: 24, kwhPrice: 2.5 };
export const fresh = () => { uid = 0; };
export const node = (a, name, x, z, r = 0, p = {}, src = {}, note = {}) => { const A = ASSETS[a]; return { id: 'n' + (++uid), a, k: A.k, name, x, z, r, p: { ...JSON.parse(JSON.stringify(A.p)), ...p }, src, note }; };
export const link = (a, b, o = {}) => ({ id: 'l' + (++uid), a: a.id || a, b: b.id || b, qty: 1, ...o });
const st = (name, pos, time, o = {}) => ({ name, pos, time, workers: 1, cv: .08, src: { time: 'e' }, ...o });
export function demo() {
  uid = 0; const N = [], L = [], n = (...a) => { const q = node(...a); N.push(q); return q; }, l = (...a) => { const q = link(...a); L.push(q); return q; };
  const s1 = n('source', 'توريد الجسم', -17, 0, 0, { type: 'cbase' }), ln = n('lineSlat', 'خط التجميع', -4, 0, 0, { L: 22, stations: [st('تثبيت القاعدة', 3, 40, { stage: 1 }), st('تركيب الموتور', 7, 50, { stage: 2 }), st('التوصيلات', 11, 45, { stage: 3 }), st('الغطا', 15, 40, { stage: 6 }), st('اللوحة', 19, 35, { stage: 8 })] }), s2 = n('source', 'توريد المواتير', -8, -8, 90, { type: 'box' }), q1 = n('frack', 'رف المواتير', -8, -3.6, 0, { cap: 10, type: 'box' });
  const ts = n('testroom', 'اختبار نهائي', 11.5, 0, 0, { time: 100, servers: 2 }), b = n('rollerM', 'سير التغليف', 18, 0, 0, { L: 5 }), pk = n('stapler', 'تغليف', 22.5, 0, 0, { time: 30, make: 'wm', stage: 11 }), k = n('sink', 'الشحن', 27, 0, 90, {});
  l(s1, ln); l(s2, q1); l(q1, ln, { st: 1 }); l(ln, ts); l(ts, b); l(b, pk); l(pk, k); n('walkway', 'ممشى', 2, 4, 0, { L: 44, W: 1.4 });
  return { v: 1, id: 'demo', name: 'خط تجريبي', en: 'Sample line', types: {}, settings: { ...blank().settings, target: 500, targetSrc: 'رقم متخيل للتجربة', targetS: 'e' }, nodes: N, links: L };
}
export function blank() { uid = 0; return { v: 1, id: 'blank', name: 'موديل جديد', en: 'New model', types: {}, settings: { hours: 8, start: 8, breaks: [{ at: 4, min: 30 }], target: 0, warm: .5, days: 3, reps: 3, breakS: 'e', ...BASE }, nodes: [], links: [] }; }
export const nextId = m => { let k = 0; for (const n of [...m.nodes, ...m.links]) { const v = +String(n.id).replace(/\D/g, ''); if (v > k) k = v; } return k + 1; };
