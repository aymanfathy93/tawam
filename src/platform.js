// رصيف وقوف العامل: صاج مخرم بحافة صفرا، سلم على الأطراف، ودرابزين لو عالي
export const PD0 = 1.0; // عرض الرصيف
export const platH = (s, base) => Math.max(0, +(s.ph != null && s.ph !== '' ? s.ph : base) || 0);
export const PLOOK = [['std', 'صاج بسلم ودرابزين', 'Steel with steps and rail'], ['flat', 'صاج من غير درابزين', 'Steel, no rail'], ['wood', 'خشب', 'Wood'], ['mob', 'متحرك بعجل', 'On wheels']];
// جنب المحطة: 1 يمين اتجاه السير، و-1 شماله. الفاضي = واحدة يمين وواحدة شمال زي الأول
export const sides = (s, i) => s.side === 'r' ? [1] : s.side === 'l' ? [-1] : s.side === 'b' || (s.workers | 0) > 1 ? [-1, 1] : [i % 2 ? 1 : -1];
export const side1 = (s, i) => s.side === 'r' || s.side === 'b' ? 1 : s.side === 'l' ? -1 : i % 2 ? 1 : -1;
// العامل رقم k: جنبه، ومكانه بالطول
export const manAt = (s, i, k, w) => { const a = side1(s, i); return s.side === 'r' || s.side === 'l' ? [a, (k - (w - 1) / 2) * .62 - .05] : [k % 2 ? -a : a, (k > 1 ? .55 : -.05) * (k % 2 ? -1 : 1)]; };
// R: [{x0,x1,side,h}] و z0 بعد أول الرصيف عن نص العنصر. بيرجع مستطيلات عشان المشي عليها
export function platforms(b, R, z0) {
  const out = []; for (const sd of [-1, 1]) {
    const L = R.filter(r => r.side === sd && r.h > .02).sort((a, c) => a.x0 - c.x0), M = [];
    for (const r of L) { const q = M[M.length - 1]; if (q && r.x0 - q.x1 < .35 && Math.abs(q.h - r.h) < .01 && q.look === r.look && q.w === r.w && q.pf === r.pf) q.x1 = Math.max(q.x1, r.x1); else M.push({ ...r }); }
    for (const r of M) {
      const PD = r.w || PD0, lk = r.look || 'std', w = r.x1 - r.x0, cx = (r.x0 + r.x1) / 2, zc = sd * (z0 + PD / 2), h = r.h, n = Math.max(2, Math.round(w / 1.6) + 1);
      if (lk === 'wood') { for (let i = 0, m = Math.max(3, Math.round(PD / .14)); i < m; i++) b.box('dull', i % 2 ? '#b98a55' : '#c39561', w, .03, PD / m - .008, cx, h - .03, sd * (z0 + (i + .5) * PD / m)); if (h > .1) for (let i = 0; i < n; i++) b.box('dull', '#8f683c', .08, h - .03, PD - .04, r.x0 + .05 + (w - .1) * i / (n - 1), 0, zc); out.push({ x0: r.x0, x1: r.x1, z0: Math.min(sd * z0, sd * (z0 + PD)), z1: Math.max(sd * z0, sd * (z0 + PD)), h }); continue; }
      b.box('metal', '#8f9aa1', w, .035, PD, cx, h - .035, zc); for (let x = r.x0 + .12; x < r.x1 - .04; x += .16) b.box('dull', '#7d888f', .05, .004, PD - .14, x, h, zc);
      b.box('paint', '#f0c21b', w, .06, .03, cx, h - .06, sd * (z0 + PD)); b.box('paint', '#5f7382', w, .07, .04, cx, h - .1, sd * (z0 + .04)); for (const e of [r.x0, r.x1]) b.box('paint', '#f0c21b', .03, .06, PD, e, h - .06, zc);
      if (h > .16) for (let i = 0; i < n; i++) for (const z of [z0 + .06, z0 + PD - .06]) b.box('paint', '#5f7382', .05, h - .04, .05, r.x0 + .06 + (w - .12) * i / (n - 1), 0, sd * z);
      if (lk === 'mob') for (const x of [r.x0 + .12, r.x1 - .12]) for (const z of [z0 + .1, z0 + PD - .1]) b.cyl('dull', '#17191c', Math.min(.07, h / 2.2), .05, x, Math.min(.07, h / 2.2), sd * z, 'z', 14);
      const st = lk === 'flat' && h < .3 ? 0 : Math.max(0, Math.ceil(h / .2) - 1); for (const e of [-1, 1]) for (let k = 1; k <= st; k++) { const y = h * (1 - k / (st + 1)); b.box('metal', '#a3adb3', .26, .03, PD * .62, (e < 0 ? r.x0 : r.x1) + e * (.13 + (k - 1) * .26), y - .03, zc); b.box('paint', '#f0c21b', .02, .032, PD * .62, (e < 0 ? r.x0 : r.x1) + e * (.26 + (k - 1) * .26), y - .031, zc); out.push({ x0: (e < 0 ? r.x0 - k * .26 : r.x1 + (k - 1) * .26), x1: (e < 0 ? r.x0 - (k - 1) * .26 : r.x1 + k * .26), z0: Math.min(sd * z0, sd * (z0 + PD)), z1: Math.max(sd * z0, sd * (z0 + PD)), h: y }); }
      if (h >= .45 && lk !== 'flat') { for (let i = 0; i < n; i++) b.box('paint', '#f0c21b', .04, 1, .04, r.x0 + .06 + (w - .12) * i / (n - 1), h, sd * (z0 + PD - .03)); for (const y of [.5, .97]) b.box('paint', '#f0c21b', w - .08, .04, .04, cx, h + y, sd * (z0 + PD - .03)); }
      out.push({ x0: r.x0, x1: r.x1, z0: Math.min(sd * z0, sd * (z0 + PD)), z1: Math.max(sd * z0, sd * (z0 + PD)), h });
    }
  } return out;
}
// امتداد رصيف كل محطة على الخط: لحد نص المسافة للمحطة اللي جنبها على نفس الجنب
export function lineRuns(p, X) {
  const h0 = p.h || .6, S = (p.stations || []).map((s, i) => ({ s, i, x: X[i] })), R = []; for (const sd of [-1, 1]) {
    const on = S.filter(q => sides(q.s, q.i).includes(sd)).sort((a, b) => a.x - b.x); on.forEach((q, k) => { if (q.s.stand !== 'plat') return; const a = on[k - 1], c = on[k + 1], f = q.s.pf && (p.plats || []).find(x => x.id === q.s.pf), one = z => f && z && z.s.pf === f.id; R.push({ side: sd, h: platH(q.s, h0), x0: q.x - (one(a) ? (q.x - a.x) / 2 : Math.min(1.5, a ? (q.x - a.x) / 2 : 1.3)), x1: q.x + (one(c) ? (c.x - q.x) / 2 : Math.min(1.5, c ? (c.x - q.x) / 2 : 1.3)), ...(f ? { look: f.look, w: f.w, pf: f.id } : {}) }); });
  } return R;
}
