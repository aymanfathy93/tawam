// تشغيل البرنامج بعد ما الخط يجهز
export const fail = e => { const p = document.createElement('p'); p.style.cssText = 'padding:30px;font-size:16px'; p.textContent = 'المتصفح ده مش بيدعم الرسم ثلاثي الأبعاد. جرب Chrome أو Edge حديث. ' + e.message; document.body.prepend(p); console.error(e); };
export function go(f) { const g = () => { try { f(); } catch (e) { fail(e); } }; (document.fonts && document.fonts.load ? Promise.race([document.fonts.load('600 14px Alexandria'), new Promise(r => setTimeout(r, 900))]) : Promise.resolve()).then(g, g); }
