// Builds the Windows x64 folder and zip. Usage: npm run pack   (add --linux to build a local test copy instead)
import { packager } from '@electron/packager'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const P = JSON.parse(fs.readFileSync('package.json')), linux = process.argv.includes('--linux'), OUT = 'release', ST = path.join(OUT, 'stage');
execFileSync('node', ['build.mjs'], { stdio: 'inherit', env: { ...process.env, SHREDDER_PLATFORM: linux ? 'linux-x64' : 'win32-x64' } }); fs.rmSync(ST, { recursive: true, force: true }); fs.mkdirSync(ST, { recursive: true }); fs.cpSync('dist', path.join(ST, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ST, 'package.json'), JSON.stringify({ name: P.name, productName: P.productName, version: P.version, description: P.description, author: P.author, main: P.main, type: 'commonjs' }));
const ev = JSON.parse(fs.readFileSync('node_modules/electron/package.json')).version;
const [dir] = await packager({ dir: ST, out: OUT, platform: linux ? 'linux' : 'win32', arch: 'x64', overwrite: true, electronVersion: ev, name: 'Shredder', icon: 'dist/icon.ico', asar: false, prune: false, appVersion: P.version, buildVersion: P.version, appCopyright: P.author, win32metadata: { CompanyName: P.author, FileDescription: 'Shredder', ProductName: 'Shredder', InternalName: 'Shredder', OriginalFilename: 'Shredder.exe' } });
for (const f of fs.readdirSync(path.join(dir, 'locales'))) if (!/^(en-US|tr)\.pak$/.test(f)) fs.rmSync(path.join(dir, 'locales', f));
if (!linux) {
  const name = `Shredder ${P.version} Windows x64`, to = path.join(OUT, name); fs.rmSync(to, { recursive: true, force: true }); fs.renameSync(dir, to); fs.copyFileSync('assets/README.txt', path.join(to, 'README.txt'));
  const z = path.resolve(OUT, name + '.zip'); fs.rmSync(z, { force: true }); execFileSync('zip', ['-9', '-r', '-q', z, name], { cwd: OUT }); console.log(z, (fs.statSync(z).size / 1048576).toFixed(1) + ' MB');
} else console.log(dir);
fs.rmSync(ST, { recursive: true, force: true });
