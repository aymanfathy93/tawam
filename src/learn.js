// تاب تعلم: شرح كل صفحة بزرايرها الحقيقية، ودرس عملي بيمشي خطوة خطوة على البرنامج نفسه
import { STEPS, CMDS, ANA, ic, cmd } from './ribbon.js'; import { esc } from './charts.js'; import { mean } from './engine.js';
let cur = 'first'; export const now = () => cur;
// [التاب، الأمر، عربي، English] والأمر '' يعني التاب نفسه، و'#..' يعني حاجة على الشاشة
const L = {
  lay: ['ارسم المصنع', 'Draw the factory', [
    ['lay', 'flow', 'كل موديل بيبدأ بـ «توريد» وبينتهي بـ «شحن». دوس على العنصر يتحط لوحده، أو اسحبه للمكان اللي عاوزه.', 'Every model starts with a supply and ends with shipping. Click an item to place it, or drag it where you want.'],
    ['lay', 'stn', 'حط المحطات اللي بيشتغل عليها عمال: ترابيزة تجميع، اختبار، تغليف.', 'Add the stations where people work: assembly bench, test, packing.'],
    ['lay', 'mac', 'المكابس والحقن واللحام والأوناش هنا.', 'Presses, moulding, welding and hoists are here.'],
    ['lay', 'line', 'لو المنتج ماشي على سير وعليه عمال، حط خط تجميع واحد بمحطاته بدل محطات منفردة.', 'If the product rides a belt with people along it, use one assembly line with its stations.'],
    ['lay', 'belt', 'السير بينقل بين محطتين وبيشيل مخزون بسيط.', 'A conveyor carries between two stations and holds a little stock.'],
    ['lay', 'conn', 'دوس «وصل»، وبعدين دوس على العناصر بترتيب الشغل واحد ورا التاني. لو الوصلة غلط هيقولك السبب.', 'Press Connect, then click the items in work order. A wrong link is refused with the reason.'],
    ['lay', '#drag', 'عشان تحرك عنصر: دوس عليه، وبعدين اسحبه. خصائصه بتظهر على الجنب، وفيها لف وتكرار وحذف.', 'To move an item, click it, then drag it. Its properties open at the side, with turn, duplicate and delete.'],
    ['lay', 'chk', 'راجع الوصلات قبل ما تكمل.', 'Check the links before you go on.'],
    ['lay', 'look', 'شكل المبنى والأرضية والإضاءة. ده للمنظر بس ومالوش تأثير على النتيجة.', 'Building, floor and lighting. Looks only, no effect on the result.']]],
  lin: ['بيانات الخطوط', 'Line data', [
    ['lin', 'ln3', 'اكتب المستهدف في اليوم وطول الوردية والراحة. منهم البرنامج بيحسب المفروض كل قطعة تطلع كل كام ثانية.', 'Type the daily target, shift length and break. From these the program works out how many seconds each piece may take.'],
    ['lin', 'ln1', 'لكل خط: طوله وسرعته والمسافة بين المنتجات، وتحتهم محطاته بالترتيب.', 'For each line: length, speed and spacing, then its stations in order.'],
    ['lin', '#acc', '«ثابت على السير» يعني لو محطة اتأخرت الخط كله بيقف. «بيتحرك لوحده» يعني المنتجات بتتجمع قدام المحطة البطيئة.', '“Fixed to the belt” means one late station stops the whole line. “Moves on its own” means products queue before the slow station.'],
    ['lin', 'ln2', 'سرعة السيور اللي بين المحطات.', 'Speed of the conveyors between stations.'],
    ['lin', 'ln4', 'ضيف خط جديد من هنا، وبعدين وصله من تاب Layout.', 'Add a new line here, then link it on the Layout tab.']]],
  ops: ['العمليات وأزمنتها', 'Operations and times', [
    ['ops', 'op1', 'اكتب زمن كل محطة بالثانية وعدد العمال. لو معاك كذا قراءة اكتبهم وبينهم فاصلة: 40, 43, 38.', 'Type each station’s time in seconds and its people. Several readings can be typed with commas: 40, 43, 38.'],
    ['ops', 'op2', 'المحطات اللي زمنها لسه تقديري، عشان تقيسها الأول.', 'Stations whose time is still an estimate, so you measure them first.'],
    ['ops', 'op3', 'نزل كل بيانات الموديل في ملف Excel وعدل فيه براحتك.', 'Download all model data as an Excel file and edit it freely.'],
    ['ops', 'op4', 'ارفع نفس الملف. هيوريك التعديلات والغلط قبل ما يطبق أي حاجة.', 'Upload the same file. You see changes and errors before anything is applied.'],
    ['ops', 'op5', 'انسخ جدول من Excel والصقه، والبرنامج يبني منه خط.', 'Copy a table from Excel, paste it, and the program builds a line from it.']]],
  run: ['شغل المحاكاة', 'Run the simulation', [
    ['run', 'go', 'دوس «شغل». النتيجة بتظهر في سطرين: الإنتاج المتوقع في اليوم، ومكان الاختناق.', 'Press Run. The result is two lines: expected output a day and where the bottleneck is.'],
    ['run', '#rst2', 'دوس على اسم المحطة في سطر الاختناق عشان تروح لها.', 'Click the station name on the bottleneck line to go to it.'],
    ['run', 'neck', 'لون على الأرض: أخضر بتلحق، أصفر على الحافة، أحمر مش بتلحق.', 'Colours on the floor: green keeps up, yellow is at the limit, red is too slow.'],
    ['run', 'walk', 'امشي وسط الخط: الحروف W A S D أو الأسهم، ولف بالماوس.', 'Walk the line with W A S D or the arrows, and look with the mouse.'],
    ['run', 'chk', 'لو التشغيل وقف، هنا أسماء العناصر اللي فيها غلط وطريقة تصليحها.', 'If the run stops, the items at fault and how to fix them are here.'],
    ['run', 'set', 'عدد أيام القياس والتكرار. كل ما زادوا النتيجة تبقى أثبت.', 'Days measured and repetitions. More of them gives a steadier result.']]],
  ana: ['التحليلات عند الطلب', 'Analyses on demand', ANA.flatMap(g => g[2]).map(([k]) => ['ana', k, ...({
    dash: ['كل الأرقام في صفحة واحدة، وتقدر تختار خط واحد.', 'All numbers on one page; you can choose one line.'], res: ['وقت كل محطة راح فين: شغل، انتظار، وقوف، عطل.', 'Where each station’s time goes: work, waiting, stops, breakdowns.'], iss: ['سبب الرقم، والبرنامج يجرب الحلول ويقولك كل حل هيزود كام.', 'Why the number is what it is; the program tries fixes and shows what each one adds.'], vsm: ['خريطة تدفق القيمة: الشغل الفعلي قدام وقت الانتظار من التوريد للشحن.', 'Value stream map: real work against waiting time, from supply to shipping.'], bal: ['وزع العمليات على المحطات بالسحب، أو خلي البرنامج يقترح التوزيع.', 'Spread operations over stations by dragging, or let the program suggest it.'], yam: ['عمود لكل محطة قدام الزمن المسموح للقطعة.', 'One bar per station against the time allowed per piece.'], flw: ['رسمة ترتيب العمليات ومين لازم يسبق مين.', 'A drawing of the operation order and what must come first.'], ins: ['ورقة تعليمات لكل محطة بالخطوات والصور.', 'An instruction sheet per station, with steps and photos.'], wbs: ['الشغل متقسم: خط، محطة، عملية، خطوة.', 'Work split into line, station, operation and step.'], rep: ['اختار الأقسام ونزل تقرير PDF أو HTML.', 'Choose sections and download a PDF or HTML report.'], live: ['ملف واحد تبعته لأي حد يشوف المحاكاة شغالة من غير ما يعدل.', 'One file to send, so anyone can watch the simulation without editing it.'] }[k])])],
  files: ['المشاريع والملفات', 'Projects and files', [
    ['', '#prj', 'كل مشاريعك: افتح، انسخ، أو اعمل مشروع جديد.', 'All your projects: open, copy or make a new one.'],
    ['', '#sv', 'بيحفظ على حسابك. المشروع الأصلي المحمي بيتحفظ منه نسخة باسمك.', 'Saves to your account. A protected original is saved as your own copy.'],
    ['', '#un', 'تراجع عن آخر خطوة، ومن لوحة المفاتيح Ctrl و Z.', 'Undo the last step, or Ctrl and Z.'],
    ['', '#mnb', 'القائمة: احفظ المشروع في ملف، افتح ملف محفوظ، اللغة، وحسابك.', 'Menu: save the project to a file, open a saved file, language and your account.']]],
};
const chip = (s, k, t) => { if (!k || k[0] === '#') { const M = { '#drag': [ic('set'), 'العنصر نفسه', 'The item itself'], '#acc': [ic('belt'), 'حركة المنتج', 'Product movement'], '#rst2': [ic('neck'), 'سطر الاختناق', 'Bottleneck line'], '#prj': [ic('prj'), 'المشاريع', 'Projects'], '#sv': [ic('tick'), 'احفظ', 'Save'], '#un': [ic('again'), 'تراجع', 'Undo'], '#mnb': ['<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>', 'القائمة', 'Menu'] }[k]; return `<span class="rc dm">${M[0]}<span>${t(M[1], M[2])}</span></span>`; } const c = cmd(s, k); return `<span class="rc dm">${ic(c[1])}<span>${t(c[2], c[3])}</span></span>`; };
// رسمة صغيرة: مستطيلات بأسهم. back = سهم راجع ، cut = السهم الغلط
function flow(N, o = {}) { const w = 92, g = 40, W = N.length * w + (N.length - 1) * g + 8, H = o.back ? 78 : 48; let s = ''; N.forEach((n, i) => { const x = W - 4 - w - i * (w + g); s += `<rect x="${x}" y="6" width="${w}" height="34" rx="6" class="${o.bad === i ? 'fb' : 'fn'}"/><text x="${x + w / 2}" y="28" text-anchor="middle">${esc(n)}</text>`; if (i < N.length - 1) { const c = o.cut === i; s += c && o.gap ? '' : `<path d="M${x - 4} 23H${x - g + 11}" class="${c ? 'ab' : 'an'}"/><path d="M${x - g + 13} 17l-9 6 9 6z" class="${c ? 'hb' : 'hn'}"/>`; if (c) s += `<path d="M${x - g / 2 - 6} 17l12 12M${x - g / 2 + 6} 17l-12 12" class="ax"/>`; } }); if (o.back) { const a = W - 4 - w / 2 - o.back[0] * (w + g), b = W - 4 - w / 2 - o.back[1] * (w + g); s += `<path d="M${a} 42V66H${b}V50" class="ab"/><path d="M${b - 6} 52l6-9 6 9z" class="hb"/>`; } return `<svg class="fl0" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${s}</svg>`; }
const LINKS = t => [
  [1, t('المشوار كامل', 'A complete path'), flow([t('توريد', 'Supply'), t('محطة', 'Station'), t('شحن', 'Shipping')]), t('كل عنصر داخله شغل وخارج منه شغل، من التوريد للشحن.', 'Work enters and leaves every item, from supply to shipping.')],
  [1, t('جزء بيدخل على الخط', 'A part joining the line'), flow([t('مواتير', 'Motors'), t('رف', 'Rack'), t('محطة 2', 'Station 2')]), t('الأجزاء بتدخل على المحطة اللي بتركبها، والمنتج نفسه داخل من أول الخط.', 'Parts go to the station that fits them; the product itself enters at the line start.')],
  [0, t('عنصر مقطوع', 'A broken path'), flow([t('توريد', 'Supply'), t('محطة', 'Station'), t('شحن', 'Shipping')], { cut: 1, gap: 1 }), t('اللي بيخرج من المحطة بيختفي. وصلها باللي بعدها.', 'What leaves the station disappears. Link it to the next item.')],
  [0, t('دايرة مقفولة', 'A closed circle'), flow([t('توريد', 'Supply'), t('محطة 1', 'Station 1'), t('محطة 2', 'Station 2')], { back: [2, 1] }), t('محطة 1 هتستنى قطعة من محطة 2، ومحطة 2 مستنية محطة 1، والاتنين يقفوا.', 'Station 1 waits for station 2 while station 2 waits for station 1, so both stop.')],
  [0, t('من غير شغل', 'No work in between'), flow([t('توريد', 'Supply'), t('شحن', 'Shipping')], { cut: 0 }), t('التوريد مينفعش يروح للشحن على طول، لازم يعدي على محطة.', 'A supply cannot go straight to shipping; it must pass a station.')],
  [0, t('كلارك بسهم', 'An arrow to a forklift'), flow([t('محطة', 'Station'), t('كلارك', 'Forklift')], { cut: 0, bad: 1 }), t('الكلارك مش محطة. وصل المكانين ببعض، واختار الكلارك من خانة طريقة النقل في الوصلة.', 'A forklift is not a station. Link the two places and choose the forklift as transport on that link.')],
  [2, t('وصلتين داخلين محطة واحدة', 'Two links into one station'), flow([t('لحام 1، لحام 2', 'Weld 1, Weld 2'), t('تغليف', 'Packing')]), t('هيسألك: تجميع قطعة من كل واحد، ولا نفس القطعة جاية من مكانين؟ الإجابة الغلط بتنزل الإنتاج للنص.', 'You are asked: assembly of one from each, or the same piece from two places? The wrong answer halves the output.')],
  [2, t('وصلة بتعدي الاختبار', 'A link around the test'), flow([t('محطة', 'Station'), t('اختبار', 'Test'), t('شحن', 'Shipping')], { back: [0, 2] }), t('جزء من الشغل هيخرج من غير اختبار. امسحها لو مش مقصودة.', 'Some work leaves untested. Delete the link if it is not intended.')],
  [2, t('مسافة من غير نقل', 'Distance without transport'), flow([t('محطة', 'Station'), t('20 متر', '20 m'), t('محطة', 'Station')]), t('القطعة هتتنقل في لحظة، وده مش حقيقي. حط سير أو اختار وسيلة نقل.', 'The piece jumps instantly, which is not real. Add a conveyor or choose transport.')]];
export function page(S, t) {
  if (cur === 'first') return `<div class="lrn"><h2>${t('أول موديل', 'Your first model')}</h2><div class="cd ln1"><p>${t('هتبني محطة بتخلص القطعة في 40 ثانية، وتعرف بتطلع كام في اليوم. وبعدين تقلل الزمن لـ 30 وتشوف الفرق.', 'You build a station that finishes a piece in 40 seconds and see its daily output. Then you cut the time to 30 and see the difference.')}</p><ol class="pth">${STEPS.slice(0, 5).map(([k, a, e, i]) => `<li><b>${i}</b><span>${t(a, e)}</span><small>${t(...{ lay: ['ارسم ووصل', 'Draw and link'], lin: ['المستهدف والوردية', 'Target and shift'], ops: ['الأزمنة', 'Times'], run: ['الإنتاج والاختناق', 'Output, bottleneck'], ana: ['لما تحتاجها', 'When you need them'] }[k])}</small></li>`).join('')}</ol><div class="rw"><button class="bt p" data-lc="start">${t('ابدأ على البرنامج نفسه', 'Start in the program itself')}</button></div></div></div>`;
  if (cur === 'link') return `<div class="lrn"><h2>${t('الوصلات الصح والغلط', 'Right and wrong links')}</h2><div class="lks9">${LINKS(t).map(([o, a, f, x]) => `<section class="cd l${o}"><h3>${ic(o === 1 ? 'tick' : o ? 'iss' : 'x')}${a}<em>${o === 1 ? t('صح', 'Right') : o ? t('تنبيه، ويكمل', 'Warning, it goes on') : t('غلط، ويقف', 'Wrong, it stops')}</em></h3>${f}<p>${x}</p></section>`).join('')}</div><div class="cd"><ol class="ls"><li>${chip('lay', 'conn', t)}<p>${t('الوصلة الغلط بتترفض في ساعتها وبيظهر السبب.', 'A wrong link is refused at once, with the reason.')}</p>${show('lay', 'conn', t)}</li><li>${chip('run', 'chk', t)}<p>${t('الموديل كله بيتفحص قبل كل تشغيل. اللي أحمر بيوقف التشغيل، واللي أصفر بيسألك مرة ويكمل.', 'The whole model is checked before each run. Red stops it; yellow asks once and goes on.')}</p>${show('run', 'chk', t)}</li></ol></div></div>`;
  const q = L[cur]; return `<div class="lrn"><h2>${t(q[0], q[1])}</h2><div class="cd"><ol class="ls">${q[2].map(([s, k, a, e]) => `<li>${chip(s, k, t)}<p>${t(a, e)}</p>${show(s, k, t)}</li>`).join('')}</ol></div></div>`;
}
const show = (s, k, t) => ['#drag', '#acc', '#rst2'].includes(k) ? '<span></span>' : `<button class="bt s" data-lw="${s}:${k}">${t('وريني', 'Show me')}</button>`;
export function click(e, C) {
  const b = e.target.closest('[data-lc],[data-lw]'); if (!b) return; e.stopPropagation(); if (b.dataset.lc) return C.start(); const [s, k] = b.dataset.lw.split(':');
  if (k[0] === '#') return C.pulse(k === '#prj' ? '.pjx' : k); C.toStep(s); if (C.S.step === s || (s === 'ana' && C.S.step === 'ana')) setTimeout(() => C.pulse(`#rbc [data-cmd="${k}"]`), 80);
}
export const pick = k => { cur = k; };

/* الدرس العملي */
const flows = m => m.nodes.filter(n => n.k !== 'decor'), stn = m => m.nodes.find(n => n.k === 'station') || m.nodes.find(n => n.k === 'line'), tm = m => { const n = stn(m); return !n ? 0 : n.k === 'line' ? mean(((n.p.stations || [])[0] || {}).time) : mean(n.p.time); }, usr = m => { const n = stn(m); return !!n && (n.k === 'line' ? (n.p.stations || []).some(s => (s.src || {}).time === 'u') : (n.src || {}).time === 'u'); };
const lib = (c, a) => S => S.step !== 'lay' ? 'nav [data-step=lay]' : S.lib !== c ? `[data-lib="${c}"]` : `[data-as="${a}"]`, at = (s, q) => S => S.step !== s ? `[data-step=${s}]` : q;
const G = [
  [m => m.nodes.some(n => n.k === 'source'), ['افتح «بداية ونهاية» ودوس على «توريد خامة أو أجزاء»', 'Open Start and end and click Supply'], lib('flow', 'source')],
  [m => !!stn(m), ['افتح «محطات» ودوس على «ترابيزة تجميع بايبكس»', 'Open Stations and click Assembly bench'], lib('asm', 'bench')],
  [m => m.nodes.some(n => n.k === 'sink'), ['ارجع لـ «بداية ونهاية» ودوس على «شحن وتسليم»', 'Go back to Start and end and click Shipping'], lib('flow', 'sink')],
  [(m, S) => S.chk.length >= 0 && m.links.length > 0, ['دوس «وصل»، وبعدين دوس على التوريد، وبعده المحطة', 'Press Connect, then click the supply and then the station'], at('lay', '[data-ct]')],
  [(m, S) => m.links.length > 1 && !S.chk.some(x => x.sev === 'bad' && x.code !== 'time'), ['كمل ودوس على الشحن عشان المشوار يتقفل', 'Go on and click Shipping to close the path'], at('lay', '[data-ct]')],
  [(m, S) => S.step !== 'lay' && m.settings.target > 0, ['افتح «الخطوط»، وبعدها «الوردية والمستهدف»، واكتب المستهدف 600', 'Open Lines, then Shift and target, and type a target of 600'], S => S.step !== 'lin' ? '[data-step=lin]' : S.ui.lv !== 'sh' ? '[data-lv=sh]' : '[data-set=target]'],
  [m => usr(m), ['افتح «العمليات» واكتب زمن المحطة 40 ثانية', 'Open Operations and type 40 seconds for the station'], at('ops', '[data-tm]')],
  [(m, S) => S.ran && !!S.R && S.step === 'run', ['افتح «التشغيل» ودوس «شغل»', 'Open Run and press Run'], at('run', '[data-run]')],
  [(m, S) => !!S.R && S.coach.r1 != null && Math.abs(tm(m) - S.coach.t1) > .01, ['ارجع لـ «العمليات» وقلل الزمن لـ 30، وشوف الفرق', 'Go back to Operations, cut the time to 30 and see the difference'], at('ops', '[data-tm]')],
];
export function coach({ S, t, pulse, fx }, on) {
  const e = document.querySelector('#coach'); if (!e || (!S.coach && !on)) return; if (on) S.coach = { i: 0, k: -1 }; const c = S.coach; if (on === false || !S.m) { S.coach = null; e.hidden = true; return; }
  while (c.i < G.length && G[c.i][0](S.m, S)) { if (c.i === 7) { c.r1 = S.R.perDay; c.t1 = tm(S.m); } c.i++; if (c.i === G.length) { c.r2 = S.R.perDay; c.t2 = tm(S.m); } }
  if (c.k === c.i && !on) return; c.k = c.i; e.hidden = false;
  if (c.i >= G.length) { const mx = Math.max(c.r1, c.r2) || 1, bar = (l, v, k) => `<div class="cb"><span>${l}</span><i style="width:${(v / mx * 100).toFixed(0)}%" class="${k}"></i><b>${fx(v)}</b></div>`; e.innerHTML = `<div class="ch0"><b>${t('خلصت أول موديل', 'First model done')}</b><button data-co="x" aria-label="${t('اقفل', 'Close')}">×</button></div>${bar(t(`${fx(c.t1)} ثانية`, `${fx(c.t1)} s`), c.r1, 'a')}${bar(t(`${fx(c.t2)} ثانية`, `${fx(c.t2)} s`), c.r2, 'b')}<p>${t('ده الإنتاج في اليوم قبل وبعد. من «التحليلات» تشوف ليه.', 'That is the daily output before and after. Analyses shows you why.')}</p>`; } else { e.innerHTML = `<div class="ch0"><small>${c.i + 1} ${t('من', 'of')} ${G.length}</small><button data-co="x" aria-label="${t('اقفل الدرس', 'Close the lesson')}">×</button></div><p>${t(...G[c.i][1])}</p><div class="cp0"><i style="width:${c.i / G.length * 100}%"></i></div><button class="bt s" data-co="w">${t('وريني فين', 'Show me where')}</button>`; setTimeout(() => S.coach === c && pulse(G[c.i] && G[c.i][2](S)), 250); }
  e.onclick = x => { const b = x.target.closest('[data-co]'); if (!b) return; x.stopPropagation(); if (b.dataset.co === 'x') { S.coach = null; e.hidden = true; } else pulse(G[c.i][2](S)); };
}
void CMDS; void flows;
