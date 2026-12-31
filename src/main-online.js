// نسخة الإنترنت: دخول الأول، وبعده البرنامج بموديلات الحساب
import { boot } from './ui.js'; import { go, fail } from './main.js'; import { applyLib } from './lib.js'; import * as X from './examples.js'; import { gate, gateBusy, gateOff, cloudStore, library, shapeStore, changePass, signOut } from './cloud.js'; import { adminPage } from './admin.js'; import { requestsPage } from './requests.js';
const EX = [['blank', X.blank, 'موديل فاضي', 'Empty model'], ['demo', X.demo, 'خط تجريبي', 'Sample line']];
go(async () => {
  if (window.__LIVE) return boot({}); const me = await gate(); gateBusy();
  try { const [lib, store] = await Promise.all([library(), cloudStore(me)]); applyLib(lib); const start = await store.start(), toast = s => { const e = document.querySelector('#toast'); e.textContent = s; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 3500); };
    boot({ EX: [EX[1], EX[0]], store, start, me: `${me.name || ''} ${me.no}`.trim(), admin: me.role === 'admin' ? adminPage(me) : null, req: requestsPage(me), shapes: shapeStore(me), pass: () => changePass(me, toast), out: () => { store.clear(); signOut(); } }); gateOff(); } catch (e) { gateOff(); fail(e); }
});
