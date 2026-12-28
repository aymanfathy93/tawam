# توأم
محاكي مصانع في المتصفح: خطوط تجميع وماكينات وحركة خامات، 3D، وتحليل للمعطل.

- الموقع: https://aymanfathy93.github.io/tawam/ (الدخول بحساب من مدير النظام)
- الكود هنا من غير أي بيانات مصانع. المشاريع والأرقام على قاعدة بيانات ورا دخول وصلاحيات.
- `src/config.js` فيه عنوان القاعدة والمفتاح العام بس. المفتاح ده معمول عشان يبقى ظاهر، وما بيفتحش بيانات من غير دخول.
- البناء: `npm i three@0.170 esbuild fflate @fontsource-variable/alexandria @supabase/supabase-js` وبعده `node build.mjs` ، والناتج `online/index.html` بيتنسخ مكان `index.html`.
- السيناريوهات: `src/scen.js` الشاشة و`src/what.js` الحساب. سجل النسخ في `src/history.js`.
- اختبار المحرك: `node test-engine.mjs`

المكتبات: three.js وfflate وsupabase-js (MIT)، خط Alexandria (SIL OFL).
