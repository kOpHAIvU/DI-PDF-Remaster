// node --test deploy/cloudfront/viewer-request.test.mjs: checks viewer-request.js against the files the static export writes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const context = {};
vm.runInNewContext(readFileSync(new URL('./viewer-request.js', import.meta.url), 'utf8'), context);
const rewrite = (uri) => context.handler({ request: { uri } }).uri;

const cases = {
  '/': '/index.html',
  '/files': '/files/index.html',
  '/files/': '/files/index.html',
  '/auth/signin': '/auth/signin/index.html',
  '/file/665f1c2e9b1d4a0012345678': '/file/_/index.html',
  '/file/665f1c2e9b1d4a0012345678/': '/file/_/index.html',
  '/files/665f1c2e9b1d4a00aaaaaaaa': '/files/_/index.html',
  // Client navigation payloads of a dynamic route.
  '/file/665f1c2e9b1d4a0012345678/index.txt': '/file/_/index.txt',
  '/file/665f1c2e9b1d4a0012345678/__next._tree.txt': '/file/_/__next._tree.txt',
  '/files/665f1c2e9b1d4a00aaaaaaaa/__next.!KG1haW4p/files/$d$id/__PAGE__.txt':
    '/files/_/__next.!KG1haW4p/files/$d$id/__PAGE__.txt',
  // The /files page's own payloads are not folder ids.
  '/files/index.txt': '/files/index.txt',
  '/files/__next._tree.txt': '/files/__next._tree.txt',
  '/files/__next.!KG1haW4p/files/__PAGE__.txt': '/files/__next.!KG1haW4p/files/__PAGE__.txt',
  // Assets pass through.
  '/_next/static/chunks/app.js': '/_next/static/chunks/app.js',
  '/logo.png': '/logo.png',
  '/i18n/translation-vi.json': '/i18n/translation-vi.json',
};

for (const [uri, expected] of Object.entries(cases)) {
  test(`${uri} -> ${expected}`, () => assert.equal(rewrite(uri), expected));
}
