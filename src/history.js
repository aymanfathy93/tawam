// سجل النسخ: كل حفظ بيسيب نسخة ومعاها اللي اتغير. بيتخزن مع أجزاء المشروع نفسها، فصلاحيات القراءة والتعديل هي هي
import { params } from './what.js'; import { esc } from './charts.js'; import { stamp } from './models.js';
export const KIND = 'history', MAX = { cloud: 20, local: 5 };
const num = v => v == null ? '0' : (+(+v).toFixed(3)).toLocaleString('en-US', { maximumFractionDigits: 3 });
// الفرق بين موديلين: أرقام اتغيرت، وعناصر دخلت أو خرجت
export function changes(a, b) {
  const L = [], A = Object.fromEntries(params(a).map(p => [p.key, p])), B = params(b), ids = m => new Map(m.nodes.map(n => [n.id, n.name])), na = ids(a), nb = ids(b); for (const [i, n] of nb) if (!na.has(i)) L.push(['+', n]); for (const [i, n] of na) if (!nb.has(i)) L.push(['-', n]);
  for (const p of B) { const o = A[p.key]; if (!o) continue; if ((o.v ?? null) !== (p.v ?? null) && Math.abs((o.v || 0) - (p.v || 0)) > 1e-9) L.push(['=', p.name ? `${p.name}، ${p.label[0]}` : p.label[0], num(o.v), num(p.v), p.name ? `${p.name}, ${p.label[1]}` : p.label[1]]); }
  const lk = m => m.links.map(l => `${l.a}>${l.b}>${l.st ?? ''}`).sort().join(); if (!L.some(x => x[0] !== '=') && lk(a) !== lk(b)) L.push(['~']); return L;
}
export const line = (x, en) => x[0] === '+' ? `${en ? 'Added' : 'اتضاف'} ${x[1]}` : x[0] === '-' ? `${en ? 'Removed' : 'اتشال'} ${x[1]}` : x[0] === '~' ? (en ? 'Links changed' : 'وصلات اتغيرت') : `${en ? x[4] : x[1]}: ${x[2]} ${en ? '→' : '←'} ${x[3]}`;
export const brief = L => { if (!L.length) return ''; const s = line(L[0]); return `${s.slice(0, 110)}${L.length > 1 ? ` +${L.length - 1}` : ''}`; };
// نسخة جديدة، والأقدم من الحد بيتشال
export async function keep(st, id, data, prev) {
  const P = (await st.parts(id)).filter(p => p.kind === KIND).sort((a, b) => a.key < b.key ? -1 : 1), key = t => 'h' + t.toString(36).padStart(9, '0'); let now = Date.now(); if (!P.length && prev) await st.put(id, KIND, key(now - 1), { v: 1, first: 1, ...prev }, '', 0); const L = prev ? changes(prev.model, data.model) : [];
  if (prev && P.length && !L.length && JSON.stringify([prev.model.nodes, prev.model.links, prev.model.settings]) === JSON.stringify([data.model.nodes, data.model.links, data.model.settings])) return; await st.put(id, KIND, key(now), { v: 1, model: data.model, scen: data.scen, ch: L.slice(0, 60), n: L.length }, brief(L), 0); for (const p of P.slice(0, Math.max(0, P.length + 1 - MAX[st.kind]))) await st.drop(id, KIND, p.key);
}
export async function list(st, id) { return (await st.parts(id)).filter(p => p.kind === KIND).sort((a, b) => a.key < b.key ? 1 : -1); }
export const table = (L, t, en) => L.length ? `<div class="hsl">${L.map((p, i) => `<div><span><b>${esc(stamp(p.at, en))}</b>${p.who ? ` <small>${esc(p.who)}</small>` : ''}<small>${esc(p.name || (i === L.length - 1 ? t('أول نسخة', 'First version') : t('حفظ من غير تغيير أرقام', 'Saved, no number changed')))}</small></span><button class="bt s" data-dk="${esc(p.key)}">${t('افتحها', 'Open')}</button></div>`).join('')}</div>` : `<p class="none">${t('لسه مفيش نسخ. أول نسخة بتتسجل مع أول حفظ', 'No versions yet. The first is kept with the first save')}</p>`;
