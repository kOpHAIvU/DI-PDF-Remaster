// Works out the version of one app for a workflow run and hands it to the jobs after it:
//   version   production-<n> on the production branch, n = merges into it since numbering began; `dev` elsewhere
//   commit    short hash of the code being built, e.g. 5e0c520
//   label     production-<n>, or dev+commit (job names, the viewer console, /version.json, /api/version)
//   built_at  ISO time of this run
// Counting merges needs the full history (`fetch-depth: 0`).
// Usage: node .github/scripts/app-version.mjs <app folder>   (COMMIT_SHA overrides GITHUB_SHA, e.g. a PR's head)
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

// The last release before numbering: the next merge is production-1. Same value in
// di_pdf_backend/scripts/write-release.mjs. Changing it renumbers every release.
const NUMBERING_BASE = '6de8c0d6c29984f337803e59763cff6afbacce16';

const app = process.argv[2];
if (!app) {
  console.error('Usage: node app-version.mjs <app folder>');
  process.exit(2);
}

const sha = process.env.COMMIT_SHA || process.env.GITHUB_SHA || 'unknown';
const commit = sha.slice(0, 7);

function productionNumber() {
  if (process.env.GITHUB_REF !== 'refs/heads/production') return 0;
  const range = `${NUMBERING_BASE}..${sha}`;
  return Number(execFileSync('git', ['rev-list', '--first-parent', '--count', range], { encoding: 'utf8' }));
}

const number = productionNumber();
const version = number > 0 ? `production-${number}` : 'dev';
const label = number > 0 ? version : `dev+${commit}`;
const values = { version, commit, label, built_at: new Date().toISOString() };

const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
console.log(lines.join('\n'));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### ${app} ${label}\n\n| Version | Commit | Built at |\n|---|---|---|\n| ${version} | \`${commit}\` | ${values.built_at} |\n`,
  );
}
