// Runs `npm audit` in the current directory and gates on it (.github/workflows/audit.yml):
//   critical  -> fails the job, unless the advisory is in .github/audit-allowlist.json and not expired
//   high      -> warning annotation
//   moderate, low -> counted in the job summary only
// An expired allowlist entry fails the job, so every exception gets looked at again.
//
// Usage, from an app folder: node ../.github/scripts/npm-audit-gate.mjs <app name>
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';

const app = process.argv[2];
if (!app) {
  console.error('Usage: node npm-audit-gate.mjs <app name>');
  process.exit(2);
}

const allowlist = JSON.parse(readFileSync(new URL('../audit-allowlist.json', import.meta.url), 'utf8')).filter(
  (entry) => entry.app === app,
);
const today = new Date().toISOString().slice(0, 10);

let report;
try {
  report = execFileSync('npm', ['audit', '--json'], { encoding: 'utf8', shell: process.platform === 'win32' });
} catch (error) {
  // npm audit exits 1 when it finds anything; the JSON is still on stdout.
  report = error.stdout;
}
const { vulnerabilities = {}, metadata } = JSON.parse(report);

// One row per advisory. A package that is only vulnerable through another package lists names, not advisories,
// in `via`: the advisory is reported on the package that has it.
const advisories = new Map();
for (const [name, vulnerability] of Object.entries(vulnerabilities)) {
  for (const via of vulnerability.via) {
    if (typeof via === 'string') continue;
    const id = via.url.split('/').pop();
    advisories.set(`${id}:${name}`, {
      id,
      package: name,
      severity: via.severity,
      title: via.title,
      url: via.url,
      direct: vulnerability.isDirect,
    });
  }
}

const failures = [];
const allowed = [];
for (const advisory of advisories.values()) {
  if (advisory.severity !== 'critical') continue;
  const entry = allowlist.find((e) => e.advisory === advisory.id);
  if (entry && entry.expires >= today) allowed.push({ ...advisory, entry });
  else failures.push({ ...advisory, expired: entry?.expires });
}
const highs = [...advisories.values()].filter((a) => a.severity === 'high');

for (const a of failures) {
  const why = a.expired ? ` (allowlist entry expired ${a.expired})` : '';
  console.log(`::error title=${app}: critical ${a.package}::${a.title} ${a.url}${why}`);
}
for (const a of allowed) {
  console.log(`::warning title=${app}: allowed critical ${a.package}::${a.title} until ${a.entry.expires}: ${a.entry.reason}`);
}
for (const a of highs) {
  console.log(`::warning title=${app}: high ${a.package}::${a.title} ${a.url}`);
}

const counts = metadata?.vulnerabilities ?? {};
const lines = [
  `### npm audit: ${app}`,
  '',
  '| Critical | High | Moderate | Low |',
  '|---|---|---|---|',
  `| ${counts.critical ?? 0} | ${counts.high ?? 0} | ${counts.moderate ?? 0} | ${counts.low ?? 0} |`,
  '',
  failures.length
    ? `**Failed:** ${failures.length} critical advisor${failures.length === 1 ? 'y' : 'ies'} to fix: ` +
      failures.map((a) => `[${a.package}](${a.url})`).join(', ')
    : '**Passed:** no critical advisory outside the allowlist.',
  ...allowed.map((a) => `- Allowed until ${a.entry.expires}: [${a.package}](${a.url}): ${a.entry.reason}`),
  '',
];
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n'));
console.log(lines.join('\n'));

process.exit(failures.length ? 1 : 0);
