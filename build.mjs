// node build.mjs : يبني index.html (نسخة الإنترنت)، ولو فولدر private موجود يبني كمان نسخة الملف الواحد من غير إنترنت
import esbuild from 'esbuild'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { SKEL } from './src/skel.js';
const F = p => fs.readFileSync(path.join('node_modules/@fontsource-variable/alexandria/files', p)).toString('base64');
const w = await esbuild.build({ entryPoints: ['src/worker.js'], bundle: true, write: false, minify: true, format: 'iife', charset: 'utf8' });
const css = (await esbuild.transform(fs.readFileSync('src/style.css', 'utf8'), { loader: 'css', minify: true })).code;
const font = [['arabic', 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FEFC'], ['latin', 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD']].map(([n, u]) => `@font-face{font-family:Alexandria;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${F(`alexandria-${n}-wght-normal.woff2`)}) format("woff2");unicode-range:${u}}`).join('');
async function page(entry, head = () => '') {
  const r = await esbuild.build({ entryPoints: [entry], bundle: true, write: false, minify: true, format: 'iife', charset: 'utf8', legalComments: 'inline', define: { __WORKER__: JSON.stringify(w.outputFiles[0].text) }, nodePaths: ['node_modules'] });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  return `<!DOCTYPE html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8">${head(js)}<title>توأم</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="claude:search" content="محاكاة خطوط التجميع والحقن وحركة الخامات، 3D، تحليل المعطل، خريطة تدفق القيمة، توازن الأزمنة"><style id="fs-css">${font}${css}</style></head><body>${SKEL}<script id="fs-js">${js}</script></body></html>`;
}
const out = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); console.log(p, (s.length / 1024).toFixed(0) + ' KB'); };
if (fs.existsSync('src/main-online.js')) {
  const { URL0 } = await import('./src/config.js');
  // السكريبت الوحيد المسموح بيه هو سكريبت الصفحة نفسه، والاتصال بقاعدة البيانات بس
  const csp = js => `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${crypto.createHash('sha256').update(js).digest('base64')}'; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src ${URL0} data: blob:; form-action 'none'; base-uri 'none'"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex">`;
  out('online/index.html', await page('src/main-online.js', csp));
}
if (fs.existsSync('private/main-offline.js')) {
  const { lib } = await import('./private/make-lib.mjs'); fs.writeFileSync('private/lib.json', JSON.stringify(lib()));
  const html = await page('private/main-offline.js'); out('dist/factory-sim.html', html); const Z = await import('fflate'); fs.writeFileSync('dist/factory-sim.zip', Z.zipSync({ 'tawam.html': [Z.strToU8(html), { level: 9 }] }));
}
