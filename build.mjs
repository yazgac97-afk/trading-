import * as esbuild from 'esbuild';
import fs from 'fs';
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: process.argv.includes('--min'), format: 'iife', write: false, target: ['chrome100'], charset: 'utf8' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
// KaTeX CSS with its woff2 fonts inlined (offline, no network)
let kcss = fs.readFileSync('node_modules/katex/dist/katex.min.css', 'utf8');
kcss = kcss.replace(/src:url\(fonts\/([^)]+?)\.woff2\) format\("woff2"\)(,url\([^)]+\) format\("[^"]+"\))*/g, (m, f) => 'src:url(data:font/woff2;base64,' + fs.readFileSync('node_modules/katex/dist/fonts/' + f + '.woff2').toString('base64') + ') format("woff2")');
// bundled UI fonts (latin + latin-ext covers Turkish), inlined as data URIs: Inter, IBM Plex Sans, JetBrains Mono, Roboto
let fcss = '';
for (const f of ['inter', 'ibm-plex-sans', 'jetbrains-mono', 'roboto', 'newsreader']) {
  const css = fs.readFileSync(`node_modules/@fontsource-variable/${f}/wght.css`, 'utf8');
  for (const block of css.split('/*').slice(1)) { if (!/-latin(-ext)?-wght-normal \*\//.test(block)) continue;
    fcss += '@font-face' + block.slice(block.indexOf('{')).replace(/url\(\.\/files\/([^)]+)\)/, (m, file) => 'url(data:font/woff2;base64,' + fs.readFileSync(`node_modules/@fontsource-variable/${f}/files/${file}`).toString('base64') + ')') + '\n'; }
}
// static IBM Plex Mono (TraderMath-style labels and numbers): 400, 500, 600, 700, latin + latin-ext, woff2 only
for (const w of [400, 500, 600, 700]) {
  const css = fs.readFileSync(`node_modules/@fontsource/ibm-plex-mono/${w}.css`, 'utf8');
  for (const block of css.split('/*').slice(1)) { if (!new RegExp(`-latin(-ext)?-${w}-normal \\*/`).test(block)) continue;
    fcss += '@font-face' + block.slice(block.indexOf('{')).replace(/src: url\(\.\/files\/([^)]+\.woff2)\) format\('woff2'\), url\([^)]+\) format\('woff'\)/, (m, file) => `src: url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/ibm-plex-mono/files/${file}`).toString('base64')}) format('woff2')`) + '\n'; }
}
const icon = 'data:image/png;base64,' + fs.readFileSync('src/icon64.png').toString('base64');
const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Trader Math Games</title><link rel="icon" href="${icon}"><meta name="theme-color" content="#101215"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src https://api.anthropic.com; font-src data:; base-uri 'none'; form-action 'none'"><style>${fcss}${kcss}</style></head><body><script>${js}</script></body></html>`;
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', html);
console.log('built', (html.length / 1024).toFixed(0) + ' KB');
