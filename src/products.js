// أشكال المنتجات والأجزاء بمراحل تجميعها. كل مرحلة شبكة جاهزة بتترسم بأعداد كبيرة
import { Build } from './geo.js'; import { TYPES } from './assets.js'; import { getShape, draw3 } from './shape.js';
const DK = '#3a4047', DK2 = '#2a2f35', GAL = '#b9c0c6', WHT = '#eceeee', CRT = '#c99a62', CRT2 = '#b98850', FOAM = '#f7f7f4', STEEL = '#cfd5d9', GREY = '#9aa1a7';
const W = .66, D = .66, H = .98; // المقاس على الخط، والارتفاع بالكارتونة

function shell(b, o) { // جسم الكابينة: وش وجنبين، والضهر والسقف مفتوحين
  const t = .012, y = o.y || 0, col = o.col || DK, h = .86;
  b.box('gloss', col, t, h, D, -W / 2 + t / 2, y + .03, 0); b.box('gloss', col, t, h, D, W / 2 - t / 2, y + .03, 0); b.box('gloss', col, W, h, t, 0, y + .03, D / 2 - t / 2);
  if (o.frame) { for (const yy of [y + .05, y + .84]) { b.box('metal', GAL, W - .03, .04, .03, 0, yy, -D / 2 + .03); for (const s of [-1, 1]) b.box('metal', GAL, .03, .04, D - .05, s * (W / 2 - .03), yy, 0); } for (const s of [-1, 1]) b.box('metal', GAL, .035, .82, .03, s * (W / 2 - .03), y + .05, -D / 2 + .03); }
  if (o.back) b.box('dull', '#7f878d', W - .03, .62, .01, 0, y + .08, -D / 2 + .008);
}
function tubIn(b, y, r = .27, h = .52) { b.cyl('paint', WHT, r, .04, 0, y, 0, 'y', 28); b.tube('paint', WHT, r, h, 0, y, 0); b.ring('paint', '#d9dcdc', r, .014, 0, y + h, 0); }
function basketIn(b, y, r = .235, h = .5) { b.tube('metal', STEEL, r, h, 0, y, 0); b.ring('paint', '#dfe3e4', r, .026, 0, y + h, 0); b.cyl('paint', '#e6e8e8', r * .98, .03, 0, y, 0, 'y', 28); }
function washer(b, s) {
  const y = s >= 10 ? .07 : 0;
  if (s >= 12) { // كرتونة
    const w = .70, d = .70, h = 1.08; b.box('dull', CRT, w, h, d, 0, .02, 0); b.box('dull', '#a87a45', w + .002, .004, .012, 0, h + .019, 0);
    b.box('dull', '#1f55a5', w * .62, .12, .004, 0, .66, d / 2 + .001); b.box('dull', '#1f55a5', .004, .12, d * .62, w / 2 + .001, .66, 0); b.box('dull', '#6d4d27', .16, .16, .004, -.2, .25, d / 2 + .001); b.box('dull', CRT2, .02, h, .003, w / 2 - .03, .02, d / 2 + .001);
    if (s >= 13) { b.box('dull', '#f4f1e8', .15, .11, .004, .2, .86, d / 2 + .002); b.box('gloss', '#e9dcc0', .07, .003, d, 0, h + .021, 0); b.box('gloss', '#e9dcc0', .07, .16, .003, 0, h - .14, d / 2 + .001); }
    const strap = z => { b.box('gloss', '#e9edf0', w + .012, .004, .016, 0, h + .022, z); for (const q of [-1, 1]) b.box('gloss', '#e9edf0', .004, h, .016, q * (w / 2 + .004), .02, z); };
    if (s >= 14) strap(.17); if (s >= 15) strap(-.17); return;
  }
  if (s >= 10) b.box('dull', FOAM, .70, .08, .70, 0, 0, 0);
  shell(b, { y, frame: s >= 1, back: s >= 8 });
  if (s >= 2) { b.box('paint', DK2, W - .01, .07, D - .01, 0, y + .02, 0); for (const i of [-1, 1]) for (const j of [-1, 1]) b.cyl('dull', '#17191c', .03, .03, i * .27, y - .005, j * .27, 'y', 10); }
  if (s >= 3) tubIn(b, y + .22); if (s >= 4) basketIn(b, y + .25); if (s >= 5) b.cyl('paint', '#5d6c78', .2, .05, 0, y + .29, 0, 'y', 24, .06);
  if (s >= 6) { const c = '#24282d', yy = y + .885; b.box('gloss', c, W + .012, .075, .13, 0, yy, D / 2 - .06); b.box('gloss', c, W + .012, .085, .15, 0, yy, -D / 2 + .07); for (const q of [-1, 1]) b.box('gloss', c, .075, .075, D - .1, q * (W / 2 - .032), yy, 0); if (s < 7) b.ring('gloss', c, .245, .03, 0, yy + .03, 0); }
  if (s >= 7) { b.box('gloss', '#15181b', W - .05, .02, D - .22, 0, y + .955, .02); b.box('gloss', '#6f7a83', W * .5, .004, D * .3, 0, y + .976, -.01); }
  if (s >= 9) { b.box('gloss', '#0d0f11', W * .92, .035, .006, 0, y + .905, D / 2 + .008); for (let i = 0; i < 6; i++) b.box('glow', '#e8f3ff', .018, .01, .003, -.2 + i * .08, y + .918, D / 2 + .0125); b.box('dull', '#f2f3f3', .09, .06, .003, -.22, y + .5, D / 2 + .002); }
  if (s >= 11) b.rbox('film', '#dfe9ef', W + .05, .95, D + .05, 0, y + .06, 0, .05);
}
function tub(b, s) { // الحلة الفوق أوتوماتيك
  b.cyl('paint', WHT, .27, .05, 0, .13, 0, 'y', 28); b.tube('paint', WHT, .27, .46, 0, .13, 0, 30); b.ring('paint', '#d6dada', .272, .016, 0, .59, 0); for (const y of [.25, .4]) b.ring('paint', '#dfe2e2', .272, .008, 0, y, 0); b.cyl('dull', '#c9ced0', .24, .01, 0, .182, 0, 'y', 28);
  for (const a of [0, 1.57, 3.14, 4.71]) b.box('paint', '#dde0e0', .05, .08, .05, Math.cos(a) * .285, .45, Math.sin(a) * .285);
  if (s >= 1) b.box('metal', '#8d969c', .44, .03, .3, 0, .1, 0); else return;
  if (s >= 2) { b.cyl('metal', '#737c83', .075, .1, 0, .01, 0, 'y', 18); b.cyl('metal', STEEL, .012, .52, 0, .13, 0, 'y', 10); }
  if (s >= 3) { b.cyl('metal', '#5b6670', .07, .11, .15, .0, .03, 'y', 18); b.cyl('metal', '#2e6db3', .035, .02, .15, .0, .03, 'y', 14); }
  if (s >= 4) { b.cyl('dull', '#1d2023', .09, .016, 0, .0, 0, 'y', 20); b.bar('dull', '#1d2023', .006, [.0, .008, .085], [.15, .008, .068]); b.bar('dull', '#1d2023', .006, [.0, .008, -.085], [.15, .008, -.008]); }
  if (s >= 5) { b.cyl('paint', '#f0f1f0', .03, .1, -.19, .02, .12, 'y', 12); b.bar('dull', '#3b3f43', .014, [-.19, .06, .12], [-.29, .22, .16]); b.ring('dull', '#33373a', .235, .009, 0, .115, 0); }
}
function basket(b, s) {
  if (s === 0) { b.box('metal', STEEL, .5, .004, .42, 0, .01, 0); return; }
  b.tube('metal', STEEL, .235, .4, 0, .04, 0, 32); for (const y of [.12, .32]) b.ring('metal', '#bcc4c9', .236, .005, 0, y, 0);
  if (s >= 2) b.box('metal', '#aab2b8', .012, .4, .006, 0, .04, .236); if (s >= 3) { b.cyl('paint', '#e3e6e6', .243, .055, 0, 0, 0, 'y', 30); b.cyl('metal', '#8a9299', .06, .03, 0, .05, 0, 'y', 14); }
  if (s >= 4) { b.ring('paint', '#dfe3e4', .235, .03, 0, .46, 0); }
}
function twin(b, s) { // نص أوتوماتيك حوضين
  const w = .74, d = .42;
  if (s === 0) { b.box('paint', '#6f7b85', w, .1, d, 0, 0, 0); return; }
  if (s <= 2) { b.box('paint', '#6f7b85', w, .1, d, 0, 0, 0); b.cyl('metal', '#4d5a66', .075, .13, -.18, .1, 0, 'y', 18); if (s >= 2) { b.cyl('metal', '#59656f', .06, .12, .2, .1, 0, 'y', 18); b.cyl('metal', GREY, .07, .02, .2, .23, 0, 'y', 18); } return; }
  b.box('paint', '#f1f3f4', w, .72, d, 0, .08, 0); b.box('paint', '#6f7b85', w + .01, .09, d + .01, 0, 0, 0);
  if (s >= 4) { b.box('paint', '#2f73b8', w + .01, .06, d + .01, 0, .8, 0); }
  if (s >= 5) { b.box('paint', '#2f73b8', w, .16, .1, 0, .86, -d / 2 + .06); for (const x of [-.22, 0, .22]) b.cyl('paint', '#f5f6f6', .032, .02, x, .95, -d / 2 + .115, 'z', 16); b.box('glass', '#9fc4de', w * .52, .02, d - .14, -.15, .86, .05); b.box('glass', '#9fc4de', w * .32, .02, d - .14, .22, .86, .05); }
  if (s >= 6) b.box('dull', '#8a9298', w - .1, .5, .01, 0, .15, -d / 2 - .004);
  if (s >= 7) b.box('dull', FOAM, w + .03, .06, d + .03, 0, .98, 0);
  if (s >= 8) { b.P = {}; b.box('dull', CRT, w + .07, 1.0, d + .07, 0, 0, 0); b.box('dull', '#1f55a5', w * .6, .11, .004, 0, .6, d / 2 + .037); b.box('gloss', '#e9dcc0', w + .07, .003, .06, 0, 1.0, 0); }
}
const S = {
  washer: { n: 16, f: washer, w: .7, d: .7, h: 1.1 }, tub: { n: 6, f: tub, w: .6, d: .6, h: .62 }, basket: { n: 5, f: basket, w: .52, d: .52, h: .5 }, twin: { n: 9, f: twin, w: .82, d: .5, h: 1 },
  twintub: { n: 1, w: .72, d: .42, h: .5, f: b => { b.box('paint', '#3d87c9', .74, .04, .42, 0, .4, 0); b.box('paint', '#e9ecec', .4, .4, .38, -.15, 0, 0); b.cyl('paint', '#e9ecec', .15, .4, .2, 0, 0, 'y', 24); } },
  topcover: { n: 1, w: .68, d: .68, h: .1, f: b => { const c = '#24282d'; b.box('gloss', c, .67, .08, .13, 0, 0, .26); b.box('gloss', c, .67, .08, .15, 0, 0, -.25); for (const q of [-1, 1]) b.box('gloss', c, .08, .08, .5, q * .295, 0, 0); b.box('gloss', '#15181b', .58, .015, .42, 0, .08, .02); b.box('gloss', '#6f7a83', .32, .004, .2, 0, .096, 0); } },
  lid: { n: 1, w: .6, d: .5, h: .05, f: b => { b.box('gloss', '#15181b', .58, .02, .44); b.box('gloss', '#6f7a83', .32, .004, .2, 0, .021, 0); } },
  panel: { n: 1, w: .6, d: .16, h: .06, f: b => { b.box('gloss', '#0f1113', .58, .04, .14); for (let i = 0; i < 6; i++) b.box('glow', '#e8f3ff', .02, .002, .012, -.2 + i * .08, .041, .02); b.box('dull', '#2f8a55', .2, .015, .09, 0, -.012, 0); } },
  cbase: { n: 1, w: .66, d: .66, h: .1, f: b => { b.box('paint', DK2, .65, .08, .65); b.box('paint', '#3b4148', .42, .02, .42, 0, .08, 0); for (const i of [-1, 1]) for (const j of [-1, 1]) b.cyl('paint', '#3b4148', .04, .03, i * .26, .08, j * .26, 'y', 12); } },
  bring: { n: 1, w: .5, d: .5, h: .07, f: b => { b.ring('paint', '#d4d9db', .22, .032, 0, .035, 0); } }, bbottom: { n: 1, w: .5, d: .5, h: .08, f: b => { b.cyl('paint', '#e3e6e6', .235, .06, 0, 0, 0, 'y', 30, .22); b.cyl('metal', '#9aa3a9', .05, .03, 0, .06, 0, 'y', 14); } },
  puls: { n: 1, w: .4, d: .4, h: .06, f: b => { b.cyl('paint', '#6b7a87', .19, .045, 0, 0, 0, 'y', 28, .15); for (let i = 0; i < 6; i++) b.box('paint', '#7d8c99', .14, .02, .02, Math.cos(i * 1.047) * .09, .035, Math.sin(i * 1.047) * .09, -i * 1.047); } },
  backc: { n: 1, w: .6, d: .3, h: .03, f: b => b.box('dull', '#7f878d', .6, .012, .36) }, sheet: { n: 1, w: 1.6, d: .86, h: .01, f: b => b.box('metal', STEEL, 1.7, .006, .84) },
  coil: { n: 1, w: 1.1, d: .9, h: 1.1, f: b => { b.cyl('metal', '#aeb7bd', .52, .84, 0, .52, 0, 'z', 36); b.cyl('dull', '#394047', .22, .85, 0, .52, 0, 'z', 24); } },
  box: { n: 1, w: .5, d: .4, h: .35, f: b => { b.box('dull', CRT, .5, .34, .4); b.box('gloss', '#e9dcc0', .06, .003, .4, 0, .34, 0); } }, crate: { n: 1, w: .6, d: .4, h: .3, f: b => { b.box('paint', '#2b6cb3', .6, .04, .4); for (const s of [-1, 1]) { b.box('paint', '#2b6cb3', .6, .28, .025, 0, 0, s * .19); b.box('paint', '#2b6cb3', .025, .28, .4, s * .29, 0, 0); } b.box('dull', '#8b9399', .52, .14, .33, 0, .04, 0); } },
  pallet: { n: 1, w: 1.5, d: 1.5, h: 2.35, f: b => { palletWood(b, 1.48, 1.48); for (const y of [0, 1]) for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = i * .365, z = j * .365, yy = .14 + y * 1.09; b.box('dull', CRT, .7, 1.08, .7, x, yy, z); b.box('dull', '#1f55a5', .42, .12, .004, x, yy + .62, z + j * .351); b.box('dull', '#1f55a5', .004, .12, .42, x + i * .351, yy + .62, z); b.box('gloss', '#e9edf0', .712, .004, .016, x, yy + 1.08, z + .15); b.box('gloss', '#e9edf0', .004, 1.08, .016, x + i * .353, yy, z + .15); } } },
  fan: { n: 1, w: .4, d: .4, h: .2, f: b => { b.cyl('paint', '#f3efe5', .16, .1, 0, 0, 0, 'y', 28); b.cyl('metal', '#c9a24a', .05, .1, 0, .1, 0, 'y', 16); } }, rotor: { n: 1, w: .2, d: .2, h: .1, f: b => { b.cyl('metal', '#9aa3aa', .09, .06, 0, 0, 0, 'y', 22); b.cyl('metal', STEEL, .012, .2, 0, 0, 0, 'y', 10); } },
  empty: { n: 1, w: .4, d: .4, h: .1, f: b => b.box('dull', '#99a', .3, .1, .3) },
};
export function palletWood(b, w = 1.2, d = 1) { for (const x of [-1, 0, 1]) b.box('dull', '#a27a4d', .1, .1, d, x * (w / 2 - .05), 0, 0); const n = Math.max(4, Math.round(d / .19)); for (let i = 0; i < n; i++) b.box('dull', '#bb9060', w, .02, .12, 0, .1, -d / 2 + .06 + i * (d - .12) / (n - 1)); }
export const SHAPES = S;
const G = {}; let uid = 0;
export function itemGeo(shape, stage) { if (shape && shape.key) { const k = shape.key + (shape.own ? '#' + (shape.id || (shape.id = ++uid)) : ''); if (!G[k]) G[k] = shape.make(new Build()).geos(); return [k, G[k]]; } const s = S[shape] || S.box, st = Math.max(0, Math.min(s.n - 1, stage | 0)), k = shape + ':' + st; if (!G[k]) { const b = new Build(); s.f(b, st); G[k] = b.geos(); } return [k, G[k]]; }
export const shapeSize = n => n && n.sz ? n.sz : S[n] || S.box;
/* خامة المستخدم: شكل جاهز بمقاسه ولونه، أو شكل من مكتبته */
export const FORMS = { box: ['كرتونة', 'Carton', { w: .5, d: .4, h: .35, c: '#c99a62' }], crate: ['صندوق', 'Box', { w: .6, d: .4, h: .3, c: '#2b6cb3' }], coil: ['لفة', 'Coil', { w: 1, d: .8, h: 1, c: '#aeb7bd' }], sheet: ['لوح', 'Sheet', { w: 1.2, d: .8, h: .002, c: '#cfd5d9' }], pipe: ['ماسورة', 'Pipe', { w: 1.5, d: .1, h: .1, c: '#8f9aa1' }] };
const FM = {
  box(b, w, d, h, c) { b.box('dull', c, w, h, d); b.box('gloss', '#e9dcc0', Math.min(.06, w * .14), .003, d + .002, 0, h, 0); b.box('gloss', '#e9dcc0', Math.min(.06, w * .14), Math.min(.12, h * .35), .003, 0, h - Math.min(.12, h * .35), d / 2 + .001); },
  crate(b, w, d, h, c) { const t = Math.min(.025, w / 8, d / 8); b.box('paint', c, w, Math.min(.04, h / 3), d); for (const s of [-1, 1]) { b.box('paint', c, w, h, t, 0, 0, s * (d / 2 - t / 2)); b.box('paint', c, t, h, d, s * (w / 2 - t / 2), 0, 0); } b.box('dull', '#8b9399', w - 2.5 * t, h * .55, d - 2.5 * t, 0, h * .08, 0); },
  coil(b, w, d, h, c) { b.cyl('metal', c, h / 2, d, 0, h / 2, 0, 'z', 36); b.cyl('dull', '#394047', h * .2, d + .008, 0, h / 2, 0, 'z', 24); },
  sheet(b, w, d, h, c) { b.box('metal', c, w, Math.max(.004, h), d); },
  pipe(b, w, d, h, c) { b.cyl('metal', c, h / 2, w, 0, h / 2, 0, 'x', 22); b.cyl('dull', '#22282d', h * .38, w + .004, 0, h / 2, 0, 'x', 18); },
};
const CG = new Map();
// الصنف زي ما بيترسم: اسم شكل جاهز، أو {key, sz, geos} لخامة المستخدم
export function lookOf(t, m) {
  const q = (m && m.types && m.types[t]) || TYPES[t]; if (!q) return 'box'; const z = q[3], own = typeof q[2] === 'string' && q[2].startsWith('c:') ? getShape(q[2].slice(2)) : null; if (!z && !own) return q[2].startsWith && q[2].startsWith('c:') ? 'box' : q[2];
  const f = own ? null : FORMS[q[2]]; if (!f && !own) return q[2]; const D = own ? { w: own.sz[0], h: own.sz[1], d: own.sz[2] } : f[2], g = { ...D, ...(z || {}) }, key = `u:${q[2]}|${g.w}|${g.d}|${g.h}|${g.c || ''}`; let L = CG.get(key); if (L && L.own === own) return L;
  L = { key, own, sz: { n: 1, w: g.w, d: g.d, h: Math.max(.004, g.h) }, make(b) { if (own) draw3(b, own, [g.w, g.h, g.d], z && z.c); else FM[q[2]](b, g.w, g.d, g.h, g.c); return b; } }; CG.set(key, L); return L;
}
