// Runs after `npm run build`. On Render's production branch it writes dist/release.json with the release name
// (production-<n>) that GET /api/version answers. Anywhere else it does nothing.
// It counts in a small clone (commits only) because Render's checkout may not have the full history.
// Never fails the build: without the file the API answers `dev`.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPOSITORY = 'https://github.com/kOpHAIvU/DI-PDF-Remaster.git';
// Same value in .github/scripts/app-version.mjs, which explains it.
const NUMBERING_BASE = '6de8c0d6c29984f337803e59763cff6afbacce16';

const { RENDER_GIT_BRANCH: branch, RENDER_GIT_COMMIT: commit } = process.env;

if (branch === 'production' && commit) {
  const folder = mkdtempSync(join(tmpdir(), 'release-'));
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', timeout: 60_000 });
  try {
    git('clone', '--quiet', '--bare', '--filter=tree:0', '--single-branch', '--branch', branch, REPOSITORY, folder);
    const range = `${NUMBERING_BASE}..${commit}`;
    const number = Number(git('-C', folder, 'rev-list', '--first-parent', '--count', range));
    if (number > 0) {
      writeFileSync('dist/release.json', JSON.stringify({ version: `production-${number}` }));
      console.log(`Release: production-${number}`);
    }
  } catch (error) {
    console.warn(`Could not work out the release number: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
