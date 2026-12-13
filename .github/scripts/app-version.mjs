// Works out the version of one app for a workflow run and hands it to the jobs after it:
//   version   from <app>/package.json, e.g. 0.1.0
//   commit    short hash of the code being built, e.g. 5e0c520
//   label     version+commit, e.g. 0.1.0+5e0c520 (job names, the viewer console, /version.json, /api/version)
//   built_at  ISO time of this run
// Usage: node .github/scripts/app-version.mjs <app folder>   (COMMIT_SHA overrides GITHUB_SHA, e.g. a PR's head)
import { appendFileSync, readFileSync } from 'node:fs';

const app = process.argv[2];
if (!app) {
  console.error('Usage: node app-version.mjs <app folder>');
  process.exit(2);
}

const { version } = JSON.parse(readFileSync(`${app}/package.json`, 'utf8'));
const commit = (process.env.COMMIT_SHA || process.env.GITHUB_SHA || 'unknown').slice(0, 7);
const values = { version, commit, label: `${version}+${commit}`, built_at: new Date().toISOString() };

const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
console.log(lines.join('\n'));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### ${app} ${values.label}\n\n| Version | Commit | Built at |\n|---|---|---|\n| ${version} | \`${commit}\` | ${values.built_at} |\n`,
  );
}
