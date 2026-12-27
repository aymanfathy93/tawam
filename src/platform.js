// رصيف وقوف العامل: صاج مخرم بحافة صفرا، سلم على الأطراف، ودرابزين لو عالي
export const PD = 1.0; // عرض الرصيف
export const platH = (s, base) => Math.max(0, +(s.ph != null && s.ph !== '' ? s.ph : base) || 0);
// R: [{x0,x1,side,h}] و z0 بعد أول الرصيف عن نص العنصر. بيرجع مستطيلات عشان المشي عليها
export function platforms(b, R, z0) {
  const out = []; for (const sd of [-1, 1]) {
    const L = R.filter(r => r.side === sd && r.h > .02).sort((a, c) => a.x0 - c.x0), M = [];
    for (const r of L) { const q = M[M.length - 1]; if (q && r.x0 - q.x1 < .35 && Math.abs(q.h - r.h) < .01) q.x1 = Math.max(q.x1, r.x1); else M.push({ ...r }); }
    for (const r of M) {
      const w = r.x1 - r.x0, cx = (r.x0 + r.x1) / 2, zc = sd * (z0 + PD / 2), h = r.h, n = Math.max(2, Math.round(w / 1.6) + 1);
      b.box('metal', '#8f9aa1', w, .035, PD, cx, h - .035, zc); for (let x = r.x0 + .12; x < r.x1 - .04; x += .16) b.box('dull', '#7d888f', .05, .004, PD - .14, x, h, zc);
      b.box('paint', '#f0c21b', w, .06, .03, cx, h - .06, sd * (z0 + PD)); b.box('paint', '#5f7382', w, .07, .04, cx, h - .1, sd * (z0 + .04)); for (const e of [r.x0, r.x1]) b.box('paint', '#f0c21b', .03, .06, PD, e, h - .06, zc);
      if (h > .16) for (let i = 0; i < n; i++) for (const z of [z0 + .06, z0 + PD - .06]) b.box('paint', '#5f7382', .05, h - .04, .05, r.x0 + .06 + (w - .12) * i / (n - 1), 0, sd * z);
      const st = Math.max(0, Math.ceil(h / .2) - 1); for (const e of [-1, 1]) for (let k = 1; k <= st; k++) { const y = h * (1 - k / (st + 1)); b.box('metal', '#a3adb3', .26, .03, PD * .62, (e < 0 ? r.x0 : r.x1) + e * (.13 + (k - 1) * .26), y - .03, zc); b.box('paint', '#f0c21b', .02, .032, PD * .62, (e < 0 ? r.x0 : r.x1) + e * (.26 + (k - 1) * .26), y - .031, zc); out.push({ x0: (e < 0 ? r.x0 - k * .26 : r.x1 + (k - 1) * .26), x1: (e < 0 ? r.x0 - (k - 1) * .26 : r.x1 + k * .26), z0: Math.min(sd * z0, sd * (z0 + PD)), z1: Math.max(sd * z0, sd * (z0 + PD)), h: y }); }
      if (h >= .45) { for (let i = 0; i < n; i++) b.box('paint', '#f0c21b', .04, 1, .04, r.x0 + .06 + (w - .12) * i / (n - 1), h, sd * (z0 + PD - .03)); for (const y of [.5, .97]) b.box('paint', '#f0c21b', w - .08, .04, .04, cx, h + y, sd * (z0 + PD - .03)); }
      out.push({ x0: r.x0, x1: r.x1, z0: Math.min(sd * z0, sd * (z0 + PD)), z1: Math.max(sd * z0, sd * (z0 + PD)), h });
    }
  } return out;
}
// امتداد رصيف كل محطة على الخط: لحد نص المسافة للمحطة اللي جنبها على نفس الجنب
export function lineRuns(p, X) {
  const h0 = p.h || .6, S = (p.stations || []).map((s, i) => ({ s, i, x: X[i] })), R = []; for (const sd of [-1, 1]) {
    const on = S.filter(q => (q.i % 2 ? 1 : -1) === sd || (q.s.workers | 0) > 1).sort((a, b) => a.x - b.x); on.forEach((q, k) => { if (q.s.stand !== 'plat') return; const a = on[k - 1], c = on[k + 1]; R.push({ side: sd, h: platH(q.s, h0), x0: q.x - Math.min(1.5, a ? (q.x - a.x) / 2 : 1.3), x1: q.x + Math.min(1.5, c ? (c.x - q.x) / 2 : 1.3) }); });
  } return R;
}
