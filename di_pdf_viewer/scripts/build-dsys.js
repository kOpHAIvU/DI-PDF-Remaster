/**
 * Builds the @vulh/dsys git submodule (./dsys) so `file:dsys` can be installed.
 * dsys ignores its dist/ in git, so a fresh clone has nothing to install until this runs.
 *
 * Runs as `preinstall`; also `npm run dsys:build` after pulling new dsys commits.
 * Pass --force to rebuild even when dist/ already exists.
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const dsys = path.resolve(__dirname, '..', 'dsys');
const run = (cmd) => execSync(cmd, { cwd: dsys, stdio: 'inherit' });

if (!fs.existsSync(path.join(dsys, 'package.json'))) {
  console.error('dsys submodule is missing. Run: git submodule update --init');
  process.exit(1);
}

if (!fs.existsSync(path.join(dsys, 'node_modules'))) run('npm ci');
if (process.argv.includes('--force') || !fs.existsSync(path.join(dsys, 'dist', 'index.js'))) run('npm run build');
