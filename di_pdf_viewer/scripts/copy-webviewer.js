/**
 * Copies the Apryse WebViewer runtime (core + ui) from node_modules into public/lib/webviewer,
 * where `WebViewer({ path: '/lib/webviewer' })` loads it at runtime.
 *
 * The copy is gitignored (≈160 MB) and regenerated on `npm install`, `npm start` and `npm run build`.
 * It is skipped when the copied version already matches the installed package.
 */
const fs = require('fs');
const path = require('path');

const pkgDir = path.dirname(require.resolve('@pdftron/webviewer/package.json'));
const { version } = require(path.join(pkgDir, 'package.json'));
const source = path.join(pkgDir, 'public');
const target = path.join(__dirname, '..', 'public', 'lib', 'webviewer');
const marker = path.join(target, '.version');

if (fs.existsSync(marker) && fs.readFileSync(marker, 'utf8').trim() === version) {
  process.exit(0);
}

fs.rmSync(target, { recursive: true, force: true });
fs.cpSync(source, target, { recursive: true });
fs.writeFileSync(marker, version);
console.log(`Copied @pdftron/webviewer ${version} to public/lib/webviewer`);
