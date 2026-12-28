// فلوس القرار: الزيادة في المكسب قصاد تمن الماكينة والأجور والكهربا. أي رقم ناقص بيتقال عليه ناقص ومفيش رقم بيتفرض
import { shiftsOf, onSeconds } from './engine.js';
export const NEED = { margin: ['مكسب القطعة', 'profit per piece'], wage: ['أجر العامل في الشهر', 'monthly wage'], month: ['أيام الشغل في الشهر', 'working days a month'], otx: ['أجر الساعة الزيادة', 'overtime rate'], price: ['سعر الماكينة', 'machine price'] };
const ppl = m => m.nodes.reduce((a, n) => a + (n.k === 'line' ? (n.p.stations || []).reduce((q, s) => q + (s.workers || 1), 0) : n.k === 'crew' ? n.p.count | 0 : n.k === 'station' && !n.p.crew && !n.p.pull ? (n.p.workers || 1) * Math.max(1, n.p.servers | 0) : 0), 0), val = v => v != null && v !== '' && +v >= 0 ? +v : null;
/* a, b: {perDay, kwhCost, trans} في اليوم. بيرجع {inv, month, back بالشهور, miss} */
export function money(m, q, a, b, extra) {
  const s = q.settings, miss = new Set(), g = k => { const v = val(s[k]); if (v == null) miss.add(k); return v; }; let inv = val(extra) || 0; const by = Object.fromEntries(m.nodes.map(n => [n.id, n])), buy = [];
  for (const n of q.nodes) { const o = by[n.id], c = x => x.k === 'station' ? Math.max(1, x.p.servers | 0) : x.k === 'fleet' ? x.p.count | 0 : 0, d = c(n) - (o ? c(o) : 0); if (d > 0) { const p = val(n.p.price); buy.push([n.id, n.name, d, p]); if (p == null) miss.add('price'); else inv += p * d; } }
  const cap = x => s.target > 0 ? Math.min(x, s.target) : x, dOut = cap(b.perDay) - cap(a.perDay), n0 = shiftsOf(m.settings), n1 = shiftsOf(s), w0 = ppl(m), w1 = ppl(q), dMen = w1 * n1 - w0 * n0, days = g('month'); let mon = 0; if (Math.abs(dOut) > .5) mon += dOut * (g('margin') || 0) * (days || 0); if (dMen) mon -= dMen * (g('wage') || 0);
  const h0 = m.settings.hours || 8, h1 = s.hours || 8, ot = h1 - h0; if (ot > 0) mon -= ot / h0 * (g('wage') || 0) * (g('otx') || 0) * w1 * n1; mon -= ((b.kwhCost - a.kwhCost) + (b.trans - a.trans)) * (days || 0);
  const M = [...miss]; return { inv, month: mon, back: !M.length && inv > 0 && mon > 0 ? inv / mon : null, miss: M, buy, dOut, dMen, ot };
}
export function moneyRows(m, r, men) { const s = m.settings, d = r.days || 1, n = shiftsOf(s), K = [], w = val(s.wage), g = val(s.margin), mo = val(s.month), add = (k, a, e, f, b, v) => K.push({ k, l: [a, e], u: ['جنيه', 'EGP'], f, g: b, v }); if (w != null && mo > 0 && r.perDay > 0) add('lab', 'أجر العمالة للقطعة', 'Labour per piece', 2, -1, w * men * n / mo / r.perDay); if (g != null) add('pro', 'مكسب اليوم', 'Profit per day', 0, 1, (s.target > 0 ? Math.min(r.perDay, s.target) : r.perDay) * g); return K; }
/* سطر النتيجة */
const fx = (x, d = 0) => (+x || 0).toLocaleString('en-US', { maximumFractionDigits: d });
export function verdict(z, en) {
  const t = (a, b) => en ? b : a; if (!z) return ''; if (z.miss.length) return t(`ناقص عشان الفلوس تتحسب: ${z.miss.map(k => NEED[k][0]).join('، ')}`, `Missing for the money result: ${z.miss.map(k => NEED[k][1]).join(', ')}`);
  if (z.back != null) return t(`بيرجع تمنه في ${fx(z.back, 1)} شهر`, `Pays back in ${fx(z.back, 1)} months`); if (z.inv > 0) return t(`مش بيرجع تمنه: ${fx(z.month)} جنيه في الشهر`, `Does not pay back: ${fx(z.month)} EGP a month`); return Math.abs(z.month) < 1 ? t('مفيش فرق في الفلوس', 'No change in money') : t(`${z.month > 0 ? 'مكسب' : 'خسارة'} ${fx(Math.abs(z.month))} جنيه في الشهر`, `${z.month > 0 ? 'Gain' : 'Loss'} of ${fx(Math.abs(z.month))} EGP a month`);
}
