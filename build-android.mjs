// Builds the web part of the Android app into android/app/src/main/assets/www from the same core and interface as the desktop.
import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
execFileSync('node', ['build.mjs'], { stdio: 'inherit' }); // fonts, cmaps, OCR data, KaTeX
const W = process.argv[2] || 'android/app/src/main/assets/www', sh = n => path.resolve('android/web/shims', n); fs.rmSync(W, { recursive: true, force: true }); fs.cpSync('dist/web', W, { recursive: true }); for (const f of ['app.js', 'engine.js', 'c', 'w']) fs.rmSync(W + '/' + f, { recursive: true, force: true });
const c = { bundle: true, minify: true, charset: 'utf8', logLevel: 'warning', legalComments: 'none', format: 'esm', target: 'chrome111', define: { __AND__: 'true' } };
// older web views need the compatibility build of PDF.js
const legacy = { name: 'legacy', setup(b) { b.onResolve({ filter: /^pdfjs-dist\/build\// }, a => ({ path: path.resolve('node_modules', a.path.replace('/build/', '/legacy/build/')) })); } };
await esbuild.build({ ...c, entryPoints: { app: 'ui/main.js' }, outdir: W, splitting: true, chunkNames: 'c/[name]-[hash]', external: ['/pdf/*'], plugins: [legacy] });
await esbuild.build({ ...c, entryPoints: { engine: 'workers/engine.js' }, outdir: W, splitting: true, chunkNames: 'w/[name]-[hash]', plugins: [legacy] });
await esbuild.build({ ...c, entryPoints: { host: 'android/web/host.js' }, outdir: W, alias: { 'node:fs': sh('vaultfs.js') }, define: { ...c.define, 'process.env': 'globalThis.__env' } });
await esbuild.build({ ...c, entryPoints: { db: 'android/web/db-worker.js' }, outdir: W, alias: { 'node:path': sh('path.js'), 'node:fs': sh('fs.js'), 'node:sqlite': sh('sqlite.js'), 'node:crypto': sh('crypto.js'), 'node:worker_threads': sh('worker_threads.js') } });
await esbuild.build({ ...c, entryPoints: ['ui/app.css'], outdir: W, external: ['*.woff2'] });
fs.copyFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs', W + '/pdf/pdf.worker.min.mjs'); fs.mkdirSync(W + '/sqlite'); fs.copyFileSync('node_modules/@sqlite.org/sqlite-wasm/dist/sqlite3.wasm', W + '/sqlite/sqlite3.wasm'); fs.copyFileSync('dist/models.json', W + '/models.json'); fs.copyFileSync('dist/licenses.txt', W + '/licenses.txt');
fs.writeFileSync(W + '/index.html', fs.readFileSync('ui/index.html', 'utf8').replace('<script type="module" src="/app.js">', '<script type="module" src="/host.js"></script><script type="module" src="/app.js">'));
for (const f of fs.readdirSync(W + '/ocr/lang')) fs.renameSync(W + '/ocr/lang/' + f, W + '/ocr/lang/' + f + '.bin'); // the packer would unpack .gz files
console.log('android web part ready');
