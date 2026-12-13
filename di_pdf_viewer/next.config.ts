import type { NextConfig } from 'next';
import path from 'node:path';

/**
 * @vulh/dsys is a git submodule (./dsys) with its own node_modules. It is NOT an npm dependency: npm would hoist and
 * prune the submodule's dev tree. Instead `@vulh/dsys` is aliased to its build output, dsys/dist (scripts/build-dsys.js).
 * Its Font Awesome peers are pinned to this app's copies so there is exactly one Font Awesome
 * (Next.js already pins React to its own copy).
 */
const DSYS_ENTRY = './dsys/dist/index.js';
const SHARED_PEERS = [
  '@fortawesome/fontawesome-svg-core',
  '@fortawesome/free-solid-svg-icons',
  '@fortawesome/react-fontawesome',
];

const relativeAliases: Record<string, string> = {
  '@vulh/dsys': DSYS_ENTRY,
  ...Object.fromEntries(SHARED_PEERS.map((name) => [name, `./node_modules/${name}`])),
};

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // STATIC_EXPORT=true writes plain files to out/ for S3 + CloudFront (.github/workflows/viewer-deploy.yml).
  // Without it this stays a regular Next.js server build (next dev, next start, Netlify).
  ...(process.env.STATIC_EXPORT === 'true' && { output: 'export', trailingSlash: true }),
  turbopack: {
    resolveAlias: relativeAliases,
  },
  // Same aliases for `next build --webpack`.
  webpack: (config: { resolve: { alias: Record<string, string> } }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      ...Object.fromEntries(
        Object.entries(relativeAliases).map(([name, target]) => [
          name === '@vulh/dsys' ? '@vulh/dsys$' : name,
          path.resolve(__dirname, target),
        ]),
      ),
    };
    return config;
  },
};

export default nextConfig;
