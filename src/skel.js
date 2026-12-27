// هيكل الصفحة: نفسه في البرنامج وفي النسخة الحية اللي بتتبعت
export const SKEL = `<div id="app"><header></header><main><div class="vw" id="v-fac"></div>${['dash', 'data', 'res', 'iss', 'vsm', 'yam'].map(k => `<div class="vw pg" id="v-${k}"></div>`).join('')}</main></div><div id="tip"></div><div id="toast" role="status"></div>`;
