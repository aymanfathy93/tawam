// إضافات المكتبة اللي بتيجي بعد الدخول: ملاحظات العناصر وقيمها، اسم الشركة على اللوحات، وعينات القوالب
import { ASSETS } from './assets.js'; import { DEFENV } from './hall.js'; import { TABLES } from './io.js'; import { BASE } from './examples.js';
export const ORG = { name: '' };
const plain = x => JSON.parse(JSON.stringify(x));
export function applyLib(q) {
  if (!q) return; for (const id in q.assets || {}) { const A = ASSETS[id], o = q.assets[id]; if (!A) continue; if (o.p) Object.assign(A.p, plain(o.p)); for (const k of ['note', 'nsrc', 'known']) if (o[k]) A[k] = plain(o[k]); }
  for (const k of ['sign1', 'sign2']) if (q.env && typeof q.env[k] === 'string') DEFENV[k] = q.env[k]; if (q.settings) for (const k in BASE) if (isFinite(q.settings[k])) BASE[k] = +q.settings[k]; if (q.org) ORG.name = String(q.org); for (const k in q.samples || {}) if (TABLES[k]) TABLES[k].sample = plain(q.samples[k]);
}
