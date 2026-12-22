import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** package.json sits one folder above both src/ (dev, tests) and dist/ (production). */
export const PACKAGE_JSON = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8')) as {
  name: string;
};

/** Written next to the compiled code by scripts/write-release.mjs, on production builds only. */
const RELEASE_FILE = join(__dirname, 'release.json');

/** `production-<n>`, or null outside production. */
export const RELEASE = existsSync(RELEASE_FILE)
  ? (JSON.parse(readFileSync(RELEASE_FILE, 'utf8')) as { version: string }).version
  : null;

export const STARTED_AT = new Date().toISOString();
