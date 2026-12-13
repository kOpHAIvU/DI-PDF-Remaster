import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** package.json sits one folder above both src/ (dev, tests) and dist/ (production). */
export const PACKAGE_JSON = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8')) as {
  name: string;
  version: string;
};

/** When this process loaded, for `GET /api/version`. */
export const STARTED_AT = new Date().toISOString();
