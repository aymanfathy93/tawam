// تعريف عناصر المكتبة: الاسم، نوعها في المحرك، شكلها، وقيمها الافتراضية ومصدرها
// مصدر الرقم: m = مقاس، c = كتالوج، s = شيتاتك، v = دراسة سابقة، e = تقديري، u = أدخلته أنت
const A = {}, add = (id, cat, k, look, ar, en, p = {}, o = {}) => { A[id] = { id, cat, k, look, ar, en, p, ...o }; };
export const CATS = [['flow', 'بداية ونهاية', 'Start and end'], ['belt', 'سيور', 'Conveyors'], ['line', 'خطوط تجميع', 'Assembly lines'], ['asm', 'محطات تجميع واختبار', 'Assembly and test'], ['press', 'مكابس وصاج', 'Presses and sheet'], ['basket', 'سلة ولحام', 'Basket and welding'], ['plastic', 'حقن بلاستيك', 'Plastics'], ['other', 'ماكينات تانية', 'Other machines'], ['hoist', 'أوناش وروبوتات', 'Hoists and robots'], ['move', 'نقل وعمالة', 'Transport and people'], ['store', 'تخزين', 'Storage'], ['decor', 'مباني وعلامات أرضية', 'Building and floor marks'], ['deco', 'تزيين وسلامة', 'Decoration and safety']];
// البداية والنهاية
add('source', 'flow', 'source', 'supply', 'توريد خامة أو أجزاء', 'Supply', { mode: 'inf', type: 'box' });
add('order', 'flow', 'source', 'supply', 'أوامر بتوصل كل فترة', 'Timed arrivals', { mode: 'rate', every: 60, type: 'box' });
add('sink', 'flow', 'sink', 'dock', 'شحن وتسليم', 'Shipping', {});
add('sinkS', 'flow', 'sink', 'area', 'نهاية المسار', 'End of flow', { L: 2.5, W: 2.5 });
// السيور
const cv = { v: .1, h: .6, w: .8, L: 6, pitch: .8, acc: true };
add('beltG', 'belt', 'conveyor', 'conv:belt', 'سير جلد', 'Belt conveyor', { ...cv });
add('beltP', 'belt', 'conveyor', 'conv:pvc', 'سير PVC التوب كفر', 'PVC belt, top cover', { ...cv, L: 6, w: .8, h: .8 });
add('beltU', 'belt', 'conveyor', 'conv:white', 'سير يونيتيل جنب الماكينة', 'Machine-side belt', { ...cv, L: 3, w: .6, h: .7, v: .08 });
add('beltC', 'belt', 'conveyor', 'conv:cleat', 'سير بفواصل', 'Cleated belt', { ...cv, L: 4, w: .5 });
add('slat', 'belt', 'conveyor', 'conv:slat', 'سير شرائح', 'Slat conveyor', { ...cv, w: 1, h: .55, v: .05, L: 10, pitch: 1, acc: false });
add('rollerM', 'belt', 'conveyor', 'conv:roller', 'سير رولات بموتور', 'Powered rollers', { ...cv, w: .9, L: 6, pitch: .9 });
add('rollerD', 'belt', 'conveyor', 'conv:roller2', 'سير رولات مقسوم', 'Split rollers', { ...cv, w: 1, L: 5, pitch: .9 });
add('chain3', 'belt', 'conveyor', 'conv:chain3', 'سير 3 جنازير (الحلة)', 'Three-chain conveyor', { ...cv, w: .75, h: .75, L: 8, v: .05 });
add('incl', 'belt', 'conveyor', 'conv:rubber', 'سير طالع أو نازل', 'Inclined belt', { ...cv, h: .3, h2: 1.6, L: 5, w: .7 });
add('gravity', 'belt', 'conveyor', 'conv:gravity', 'منحدر رولات حرة', 'Gravity rollers', { ...cv, h: .9, h2: .6, L: 3, v: .4, w: .8 });
add('curve', 'belt', 'conveyor', 'conv:curve', 'كوع رولات 90 درجة', 'Roller curve', { ...cv, R: 1.4, L: 2.2, pitch: .75, w: .85 });
add('palletC', 'belt', 'conveyor', 'conv:pallet', 'سير باليتات', 'Pallet conveyor', { ...cv, w: 1, h: .5, L: 10, pitch: 1.15, v: .1 });
add('chainO', 'belt', 'conveyor', 'chainloop', 'جنزير علوي (خط الدهان)', 'Overhead chain', { L: 14, W: 4, v: .05, pitch: .8, loop: true, acc: false });
// خطوط عليها محطات
const S = (n, len) => Array.from({ length: n }, (_, i) => ({ name: 'محطة ' + (i + 1), pos: +((i + 1) * len / (n + 1)).toFixed(1), time: 45, workers: 1 }));
add('lineSlat', 'line', 'line', 'conv:slat', 'خط تجميع شرائح بمحطات', 'Slat assembly line', { L: 24, w: 1, h: .55, v: .05, pitch: 1, acc: false, stations: S(6, 24) });
add('lineRoll', 'line', 'line', 'conv:roller', 'خط تغليف رولات بمحطات', 'Roller packing line', { L: 16, w: .95, h: .6, v: .1, pitch: 1, stations: S(5, 16) });
add('lineTub', 'line', 'line', 'conv:chain3', 'خط حلة بمحطات', 'Tub assembly line', { L: 16, w: .75, h: .75, v: .05, pitch: .8, stations: S(5, 16) });
add('linePvc', 'line', 'line', 'conv:pvc', 'خط توب كفر بمحطات', 'Top cover line', { L: 6, w: .8, h: .8, v: .08, pitch: .8, stations: S(3, 6) });
// محطات
const st = (id, look, ar, en, time, p = {}, o = {}, cat = 'asm') => add(id, cat, 'station', look, ar, en, { time, cv: .08, ...p }, o);
st('bench', 'bench', 'ترابيزة تجميع بايبكس', 'Assembly bench', 50, { workers: 1 });
st('cell', 'bench', 'خلية لوحة التحكم', 'Control panel cell', 45, { workers: 1, L: 2.4 });
st('screwer', 'screwer', 'مربط مسامير', 'Screwdriving station', 45);
st('water', 'water', 'تغذية مياه واختبار تسريب', 'Water fill and leak test', 45);
st('testroom', 'testroom', 'غرفة اختبار نهائي', 'Final test room', 120, { servers: 2, L: 5, W: 3.2 }, {}, 'asm');
st('tester', 'tester', 'جهاز اختبار', 'Test unit', 20);
st('stapler', 'stapler', 'تدبيس ولصق كرتونة', 'Carton closing', 18);
st('strapper', 'strapper', 'ماكينة شنبر', 'Strapping machine', 20, { cv: 0 });
// صاج ومكابس
st('sheetline', 'sheetline', 'خط تشكيل صاج الكابينة', 'Cabinet sheet line', 40, { cv: 0, kw: 25 }, {}, 'press');
st('hpress', 'hpress', 'مكبس هيدروليك', 'Hydraulic press', 30, { ton: 200, cv: 0, kw: 22 }, {}, 'press');
st('mpress', 'mpress', 'مكبس ميكانيكي بمغذي', 'Mechanical press with feeder', 3, { ton: 160, cv: 0, setup: 1800, kw: 18 }, {}, 'press');
st('mpress2', 'mpress', 'مكبس ميكانيكي', 'Mechanical press', 5, { ton: 110, cv: 0, setup: 1200, kw: 11, feeder: false }, {}, 'press');
st('riveter', 'riveter', 'ماكينة برشمة 4 رؤوس', 'Four-head riveter', 40, { cv: 0, kw: 4 }, {}, 'press');
st('clinch', 'clinch', 'ماكينة كلينشينج', 'Clinching machine', 30, { cv: 0 }, {}, 'press');
// السلة
st('rollB', 'roller3', 'ماكينة لف الصاج', 'Sheet rolling machine', 45, { cv: .04 }, {}, 'basket');
st('seam', 'roller3', 'ماكينة الدسرة', 'Lock seaming machine', 40, { cv: .03 }, {}, 'basket');
st('spin', 'spinweld', 'لحام جسم السلة', 'Basket spin welding', 60, { cv: .03 }, {}, 'basket');
st('ringW', 'hotplate', 'لحام حلقة الاتزان', 'Balance ring welding', 50, { cv: .03 }, {}, 'basket');
st('salt', 'saltfill', 'تعبئة المياه المالحة', 'Salt water filling', 35, {}, {}, 'basket');
st('trunk', 'roller3', 'ماكينة تجاعيد السلة (الترنك)', 'Basket beading machine', 50, { cv: .05 }, {}, 'basket');
st('ultra', 'ultrasonic', 'لحام شاور كيس ألترا سونيك', 'Ultrasonic welder', 30, { cv: .03 }, {}, 'basket');
// بلاستيك
st('inj', 'injection', 'ماكينة حقن', 'Injection machine', 80, { ton: 850, robot: true, cal: 'plastic', kw: 60, kwIdle: 12, setup: 7200, scrap: .5 }, {}, 'plastic');
st('dryer', 'dryer', 'مجفف خامة', 'Material dryer', 60, {}, {}, 'plastic'); st('crusher', 'crusher', 'كسارة بلاستيك', 'Granulator', 60, {}, {}, 'plastic'); st('pellet', 'pelletizer', 'خط تحبيب', 'Pelletizing line', 60, { kw: 80 }, {}, 'plastic');
// ماكينات تانية
st('airpress', 'airpress', 'مكبس تجميع صغير', 'Bench press', 25, {}, {}, 'other'); st('cnc', 'cnc', 'مخرطة CNC', 'CNC lathe', 90, { cv: 0 }, {}, 'other'); st('diecast', 'diecast', 'حقن ألومنيوم', 'Aluminium die casting', 45, { ton: 250, cv: .03 }, {}, 'other'); st('winder', 'winder', 'ماكينة لف ملفات', 'Coil winding machine', 120, { cv: .02 }, {}, 'other'); st('tap', 'tapping', 'ماكينة قلوظة', 'Tapping machine', 12, {}, {}, 'other'); st('printer', 'printer', 'طباعة سلك سكرين', 'Screen printing', 15, {}, {}, 'other'); st('paint', 'paint', 'كابينة دهان بودرة', 'Powder booth', 40, { cv: 0 }, {}, 'other'); st('oven', 'oven', 'فرن تسوية', 'Curing oven', 900, { cv: 0, servers: 10 }, {}, 'other');
// أوناش
st('hoist', 'hoist', 'ونش سقفي', 'Overhead hoist', 24, { L: 4 }, {}, 'hoist'); st('vac', 'vacuum', 'رافع تفريغ هوا', 'Vacuum lifter', 16, { L: 2.2 }, {}, 'hoist'); st('robot', 'robot', 'روبوت', 'Robot arm', 14, { cv: 0, L: 1.9 }, {}, 'hoist'); st('turn', 'turntable', 'ترابيزة دوران', 'Turntable', 8, { cv: 0 }, {}, 'hoist'); st('trans', 'transfer', 'ترابيزة تحويل', 'Transfer table', 6, { cv: 0 }, {}, 'hoist'); st('scissor', 'scissor', 'سيزور رفع', 'Scissor lift', 12, { cv: 0 }, {}, 'hoist'); st('palz', 'palletizer', 'ونش رص على بالتة', 'Palletising hoist', 20, { L: 3, batchIn: 8, make: 'pallet' }, {}, 'hoist');
// نقل
const fl = (id, veh, ar, en, p, o) => add(id, 'move', 'fleet', 'fleetpt', ar, en, { veh, count: 1, ...p }, o);
fl('fork', 'forklift', 'كلارك', 'Forklift', { v0: 2.2, v1: 1.8, load: 25, unload: 25, cap: 1, cost: 10 }); fl('pjack', 'pallet', 'هاند باليت', 'Pallet jack', { v0: 1.1, v1: .9, load: 20, unload: 20, cap: 1, cost: 12 }); fl('pcart', 'cart', 'عربية بايبكس', 'Pipe cart', { v0: 1, v1: .8, load: 15, unload: 15, cap: 10, cost: 12 }); fl('tug', 'tug', 'قطار عربيات', 'Tow train', { v0: 1.6, v1: 1.4, load: 40, unload: 40, cap: 40, cost: 10 }); fl('agv', 'agv', 'عربية ذاتية', 'Self-driving cart', { v0: 1.2, v1: 1.2, load: 12, unload: 12, cap: 1, cost: 4 }); fl('hand', 'hand', 'عربية يد', 'Hand truck', { v0: 1.1, v1: 1, load: 10, unload: 10, cap: 4, cost: 12 });
add('crew', 'move', 'crew', 'crewpt', 'فريق عمال', 'Operator team', { count: 2, v: 1 });
// تخزين
add('area', 'store', 'queue', 'area', 'منطقة على الأرض', 'Floor area', { cap: 30, L: 4, W: 3 }); add('rack', 'store', 'queue', 'rack', 'راك بالتات', 'Pallet rack', { cap: 24, L: 5.4, W: 1.1, levels: 3, lh: 1.5 }); add('frack', 'store', 'queue', 'flowrack', 'رف انسيابي', 'Flow rack', { cap: 18, L: 1.8, W: 1.3 }); add('carts', 'store', 'queue', 'cartpark', 'موقف عربيات', 'Cart parking', { cap: 20, L: 4, W: 2.5 }); add('silo', 'store', 'decor', 'silo', 'سيلو خامة', 'Silo', {});
// مباني
for (const [i, ar, en, p] of [['column', 'عمود خرسانة', 'Column', {}], ['wall', 'حيطة', 'Wall', { L: 6 }], ['fence', 'حاجز أصفر', 'Guard rail', { L: 4 }], ['walkway', 'ممشى', 'Walkway', { L: 10, W: 1.6 }], ['aisle', 'طريق كلارك', 'Forklift aisle', { L: 12, W: 3 }], ['cabinet', 'لوحة كهربا', 'Electrical cabinet', {}], ['trafo', 'محول', 'Transformer', {}], ['board', 'لوحة متابعة', 'Info board', {}]]) add(i, 'decor', 'decor', i, ar, en, p);
// أقسام المصنع من ملف SLP: مش في المكتبة، بتيجي مع الاستيراد بس
add('bldg', 'slp', 'decor', 'bldg', 'المبنى والممرات', 'Building and aisles', { L: 20, W: 12 }); add('zone', 'slp', 'decor', 'zone', 'قسم', 'Department', { L: 6, W: 4 }); add('dept', 'slp', 'station', 'dept', 'شغل القسم', 'Department work', { cv: .05, servers: 1 });
// أشكال المستخدم: ماكينة أو عنصر بشكل من مكتبته. بتظهر في قسم «أشكالي» بس
add('cust', 'mine', 'station', 'custom', 'ماكينة بشكل جديد', 'Machine, own shape', { time: 45, cv: .08, workers: 1 }); add('custD', 'mine', 'decor', 'custom', 'عنصر بشكل جديد', 'Item, own shape', {});
// تزيين: مالهاش أي تأثير على نتيجة المحاكاة. yard = بره المبنى
for (const [i, ar, en, p, yard, look] of [['tree', 'شجرة', 'Tree', { h: 5 }, 1], ['palm', 'نخلة', 'Palm', { h: 6 }, 1], ['cypress', 'سرو', 'Cypress', { h: 5 }, 1], ['flowertree', 'شجرة ورد', 'Blossom tree', { h: 4 }, 1], ['shrub', 'شجيرة', 'Shrub', {}, 1], ['hedge', 'سور شجر', 'Hedge', { L: 4 }, 1], ['flowerbed', 'حوض ورد', 'Flower bed', { L: 3, W: 1.2 }, 1], ['grass', 'نجيلة', 'Grass', { L: 6, W: 4 }, 1], ['plantpot', 'زرع في قصرية', 'Potted plant', {}], ['plantbig', 'قصرية كبيرة', 'Large potted plant', {}], ['bench1', 'كنبة', 'Bench', {}, 0, 'bench'], ['yardfence', 'سور خارجي', 'Yard fence', { L: 8 }, 1], ['lamppost', 'عمود نور', 'Lamp post', {}, 1], ['flag', 'علم', 'Flag', { text: 'TAWAM' }, 1], ['signboard', 'لوحة باسم', 'Name sign', { L: 4, text: 'TAWAM', text2: '' }], ['safety', 'لوحة سلامة', 'Safety sign', { text: 'السلامة أولا' }], ['extinguisher', 'طفاية حريق', 'Fire extinguisher', {}], ['firstaid', 'إسعافات أولية', 'First aid', {}], ['cone', 'قمع', 'Cone', {}], ['bin', 'سلات فرز', 'Sorting bins', {}], ['water', 'مبرد مياه', 'Water cooler', {}], ['kiosk', 'مكتب المشرف', 'Supervisor office', { L: 4, W: 3 }], ['parkfork', 'كلارك واقف', 'Parked forklift', {}], ['truck', 'عربية نقل', 'Truck', {}, 1], ['car', 'عربية ملاكي', 'Car', {}, 1]]) add(i, 'deco', 'decor', 'd:' + (look || i), ar, en, p, yard ? { yard: 1 } : {});
export const ASSETS = A;
// المحطات المنفردة اللي بيقف قدامها عامل
export const MANLOOK = /custom|bench|screwer|airpress|ultra|spinweld|roller3|tester|clinch|hpress|winder|printer|tapping|hotplate|saltfill|cnc/;
export const hasMan = n => n.k === 'line' || (n.k === 'station' && !n.p.crew && MANLOOK.test(A[n.a].look));

// أنواع المنتجات والأجزاء
export const TYPES = { wm12: ['غسالة فوق أوتوماتيك 12 كيلو', 'Top-load 12 kg', 'washer'], wm: ['غسالة فوق أوتوماتيك', 'Top-load washer', 'washer'], tub: ['حلة', 'Tub', 'tub'], basket: ['سلة', 'Spin basket', 'basket'], topcover: ['توب كفر', 'Top cover', 'topcover'], lid: ['باب', 'Lid', 'lid'], panel: ['لوحة تحكم', 'Control panel', 'panel'], cbase: ['قاعدة كابينة', 'Cabinet base', 'cbase'], bring: ['حلقة اتزان', 'Balance ring', 'bring'], bbottom: ['قاعدة سلة', 'Basket bottom', 'bbottom'], puls: ['مروحة', 'Pulsator', 'puls'], backc: ['غطا ضهر', 'Back cover', 'backc'], sheet: ['لوح صاج', 'Steel sheet', 'sheet'], coil: ['لفة صاج', 'Steel coil', 'coil'], twin: ['غسالة حوضين 7 كيلو', 'Twin tub 7 kg', 'twin'], twintub: ['حلة حوضين', 'Twin tub body', 'twintub'], pallet: ['بالتة غسالات', 'Washer pallet', 'pallet'], box: ['كرتونة أجزاء', 'Parts box', 'box'], crate: ['صندوق بلاستيك', 'Plastic crate', 'crate'], fan: ['موتور مروحة سقف', 'Ceiling fan motor', 'fan'], rotor: ['روتور', 'Rotor', 'rotor'] };
export const typeName = (t, en, m) => { const q = (m && m.types && m.types[t]) || TYPES[t]; return q ? q[en ? 1 : 0] : t; };
// الأصناف اللي في الموديل: الجاهزة وبعدها بتاعة المشروع
export const typeShape = (t, m) => { const q = (m && m.types && m.types[t]) || TYPES[t]; return q ? q[2] : 'box'; };

// خانات كل نوع: [المفتاح, الاسم, English, الوحدة, unit, النوع]
export const FIELDS = {
  time: ['زمن الدورة', 'Cycle time', 'ثانية', 's', 'dist'], cv: ['تذبذب الزمن', 'Time variation', '%', '%', 'pct'], workers: ['عمال بيقسموا الشغل', 'Workers sharing the work', 'عامل', '', 'int'], servers: ['عدد الماكينات المتوازية', 'Machines in parallel', 'ماكينة', '', 'int'], setup: ['زمن تغيير الموديل', 'Changeover time', 'ثانية', 's', 'num'], mtbf: ['متوسط التشغيل بين عطلين', 'Running time between failures', 'دقيقة', 'min', 'num'], mttr: ['متوسط زمن الإصلاح', 'Repair time', 'دقيقة', 'min', 'num'], scrap: ['الهالك', 'Scrap', '%', '%', 'num'], rework: ['إعادة تشغيل', 'Rework', '%', '%', 'num'], batchIn: ['قطع بتتجمع في عبوة', 'Pieces packed together', 'قطعة', '', 'int'], split: ['قطع بتطلع من العبوة', 'Pieces unpacked', 'قطعة', '', 'int'], kw: ['كهربا ساعة التشغيل', 'Power while running', 'كيلووات ساعة', 'kWh', 'num'], kwIdle: ['كهربا ساعة الوقوف', 'Power while idle', 'كيلووات ساعة', 'kWh', 'num'], ton: ['القوة', 'Force', 'طن', 't', 'num', 1], stage: ['شكل المنتج بعد المحطة', 'Product look after', 'مرحلة', '', 'int'], make: ['الناتج', 'Output item', '', '', 'type'], crew: ['فريق العمال', 'Operator team', '', '', 'crew'], cal: ['مواعيد الشغل', 'Working calendar', '', '', 'cal'], route: ['لو فيه أكتر من خروج', 'With several exits', '', '', 'route'],
  L: ['الطول', 'Length', 'متر', 'm', 'num', 1], W: ['العرض', 'Width', 'متر', 'm', 'num', 1], w: ['العرض', 'Width', 'متر', 'm', 'num', 1], h: ['ارتفاع السطح', 'Surface height', 'متر', 'm', 'num', 1], h2: ['ارتفاع النهاية', 'End height', 'متر', 'm', 'num', 1], v: ['السرعة', 'Speed', 'متر في الدقيقة', 'm/min', 'mpm'], pitch: ['مسافة المنتج على السير', 'Space per item', 'متر', 'm', 'num'], acc: ['حركة المنتج', 'Product movement', '', '', 'acc'], stand: ['وقفة العامل', 'Worker stands on', '', '', 'stand', 1], ph: ['ارتفاع الرصيف', 'Platform height', 'متر', 'm', 'num', 1], cap: ['السعة', 'Capacity', 'قطعة', 'pcs', 'int'], init: ['رصيد البداية', 'Starting stock', 'قطعة', 'pcs', 'int'], type: ['الصنف', 'Item', '', '', 'type'], dwell: ['انتظار قبل الاستخدام', 'Rest before use', 'ساعة', 'h', 'num'], levels: ['الأدوار', 'Levels', 'دور', '', 'int', 1],
  text: ['الكتابة', 'Text', '', '', 'text', 1], text2: ['السطر التاني', 'Second line', '', '', 'text', 1],
  mode: ['طريقة التوريد', 'Supply mode', '', '', 'mode'], every: ['كل قد إيه', 'Every', 'ثانية', 's', 'dist'], perDay: ['أقصى كمية في اليوم', 'Limit per day', 'قطعة', 'pcs', 'int'], count: ['العدد', 'Count', '', '', 'int', 1], v0: ['سرعة وهو فاضي', 'Empty speed', 'متر في الثانية', 'm/s', 'num'], v1: ['سرعة وهو محمل', 'Loaded speed', 'متر في الثانية', 'm/s', 'num'], load: ['زمن التحميل', 'Loading time', 'ثانية', 's', 'num'], unload: ['زمن التنزيل', 'Unloading time', 'ثانية', 's', 'num'], cost: ['تكلفة الكيلومتر', 'Cost per km', 'جنيه', 'EGP', 'num'], jam: ['تعطيل كل عربية زيادة ماشية', 'Slowdown per other moving vehicle', '%', '%', 'num'],
  price: ['سعر الماكينة أو المعدة', 'Price of the machine or vehicle', 'جنيه', 'EGP', 'num'], val: ['نوع الشغل', 'Kind of work', '', '', 'val'], wip: ['أقصى عدد جوه الخط (سحب)', 'Most pieces inside at once (pull)', 'قطعة', 'pcs', 'int'], stock: ['الرصيد الموجود دلوقتي', 'Stock on hand now', 'قطعة', 'pcs', 'num'], batch: ['الكمية في كل مرة', 'Quantity each time', 'قطعة', 'pcs', 'int'],
  gs: ['المسافة بين القطع وهي واقفة', 'Space between pieces when stopped', 'متر', 'm', 'num'], ac: ['التسارع', 'Acceleration', 'متر/ث²', 'm/s²', 'num'], dc: ['التباطؤ', 'Deceleration', 'متر/ث²', 'm/s²', 'num'], rd: ['تأخير بداية الحركة', 'Restart delay', 'ثانية', 's', 'num'], shape: ['الشكل', 'Shape', '', '', 'shape', 1], side: ['جنب السير', 'Side of the line', '', '', 'side', 1],
};
export const PROPS = { station: ['time', 'cv', 'workers', 'servers', 'crew', 'setup', 'mtbf', 'mttr', 'scrap', 'rework', 'batchIn', 'split', 'make', 'stage', 'kw', 'kwIdle', 'ton', 'L', 'stand', 'ph', 'cal', 'route', 'val', 'price', 'shape'], conveyor: ['L', 'v', 'pitch', 'acc', 'gs', 'ac', 'dc', 'rd', 'w', 'h', 'h2', 'mtbf', 'mttr', 'cal', 'route'], line: ['acc', 'L', 'v', 'pitch', 'gs', 'ac', 'dc', 'rd', 'w', 'h', 'cal'], queue: ['cap', 'init', 'type', 'dwell', 'L', 'W', 'levels', 'cal', 'route', 'shape'], source: ['mode', 'type', 'every', 'perDay', 'wip', 'stock', 'cal', 'route', 'shape'], sink: ['stock', 'shape'], fleet: ['count', 'cap', 'v0', 'v1', 'load', 'unload', 'jam', 'cost', 'price', 'cal'], crew: ['count', 'v', 'cal'], decor: ['L', 'W', 'h', 'text', 'text2', 'shape'] };
export const SRC = { m: ['مقاس', 'Measured'], c: ['كتالوج', 'Catalog'], s: ['شيتاتك', 'Your sheets'], v: ['دراسة سابقة', 'Earlier study'], u: ['إدخالك', 'Entered by you'], e: ['تقديري', 'Estimate'] };
// الخانات اللي لو تقديرية بتأثر على النتيجة
export const KEYF = { station: ['time', 'mtbf', 'mttr', 'setup', 'scrap', 'workers', 'servers'], conveyor: ['v'], line: ['v'], fleet: ['count', 'v0', 'v1', 'load', 'unload', 'cap', 'cost'], queue: ['cap'], source: ['every', 'perDay'], crew: ['count'] };
