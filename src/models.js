// نافذة السؤال، وكتابة الوقت
import { esc, ea } from './charts.js';
export const stamp = (at, en) => { const d = new Date(at); if (!at || isNaN(d)) return ''; const day = d.toDateString() === new Date().toDateString(), h = d.toLocaleTimeString(en ? 'en-GB' : 'ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit', hour12: true }); return day ? `${en ? 'today' : 'النهارده'} ${h}` : `${d.toLocaleDateString(en ? 'en-GB' : 'ar-EG-u-nu-latn', { day: 'numeric', month: 'long' })} ${h}`; };
export function dlg({ title, body = '', bts = [], wide, on, check }) {
  return new Promise(ok => {
    const was = document.activeElement, d = document.createElement('div'); d.className = 'dz0 dq'; d.innerHTML = `<div class="dw sm${wide ? ' md' : ''}" role="dialog" aria-modal="true" aria-label="${ea(title)}"><header><b>${esc(title)}</b></header><div class="lvb">${body}</div><footer>${bts.map(([k, n, s]) => `<button class="bt${s === 2 ? ' dl2' : s ? ' p' : ''}" data-dk="${ea(k)}">${esc(n)}</button>`).join('')}</footer></div>`; document.body.append(d);
    const i = d.querySelector('[data-dv]'), end = k => { if (k && check && check(k, d) === false) return; d.remove(); if (was && was.focus) was.focus(); ok(k == null ? null : { k, v: i ? i.value : '', el: d }); };
    d.addEventListener('click', e => { e.stopPropagation(); if (e.target === d) return end(null); const b = e.target.closest('[data-dk]'); if (b) end(b.dataset.dk || null); });
    d.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') end(null); if (e.key === 'Enter' && e.target === i) { e.preventDefault(); end((bts.find(b => b[2]) || bts[0])[0]); } if (e.key === 'Tab') { const F = [...d.querySelectorAll('button,input,select,textarea')].filter(x => !x.disabled), a = F[0], z = F[F.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
    if (on) on(d, end); const f = i || d.querySelector('footer button'); if (f) { f.focus(); if (i) i.select(); }
  });
}
