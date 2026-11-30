const path = require('path');
const { override, removeModuleScopePlugin, useBabelRc } = require('customize-cra');

// CRA's built-in eslint-webpack-plugin only supports ESLint 8 + `.eslintrc`.
// Linting runs separately via `npm run lint` (ESLint 9 flat config in eslint.config.mjs).
const removeCraEslintPlugin = () => (config) => {
  config.plugins = config.plugins.filter((plugin) => plugin.constructor.name !== 'ESLintWebpackPlugin');
  return config;
};

// CRA 5 hardcodes its PostCSS plugins (Tailwind v3 + postcss-preset-env) and ignores postcss.config.js.
// Point every postcss-loader at postcss.config.js so Tailwind v4 (@tailwindcss/postcss) runs instead.
const usePostcssConfigFile = () => (config) => {
  const visit = (rules) =>
    rules.forEach((rule) => {
      if (rule.oneOf) visit(rule.oneOf);
      (Array.isArray(rule.use) ? rule.use : []).forEach((use) => {
        if (use && typeof use === 'object' && /[\\/]postcss-loader[\\/]/.test(use.loader || '')) {
          use.options = {
            ...use.options,
            postcssOptions: { config: path.resolve(__dirname, 'postcss.config.js') },
          };
        }
      });
    });
  visit(config.module.rules);
  return config;
};

// @vulh/dsys is a git submodule (./dsys) with its own node_modules. It is NOT an npm dependency: npm would hoist and
// prune the submodule's dev tree. Instead `@vulh/dsys` is aliased to its build output, dsys/dist (scripts/build-dsys.js).
// Its peers are pinned to this app's copies so there is exactly one React / Font Awesome.
const DSYS_ENTRY = path.resolve(__dirname, 'dsys', 'dist', 'index.js');
const SHARED_PEERS = [
  'react',
  'react-dom',
  '@fortawesome/fontawesome-svg-core',
  '@fortawesome/free-solid-svg-icons',
  '@fortawesome/react-fontawesome',
];
const useDsysSubmodule = () => (config) => {
  config.resolve.alias = {
    ...config.resolve.alias,
    '@vulh/dsys$': DSYS_ENTRY,
    ...Object.fromEntries(
      SHARED_PEERS.map((name) => [name, path.dirname(require.resolve(`${name}/package.json`, { paths: [__dirname] }))]),
    ),
  };
  return config;
};

module.exports = override(
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useBabelRc(),
  removeCraEslintPlugin(),
  usePostcssConfigFile(),
  useDsysSubmodule(),
  // dsys/dist lives outside src/; CRA's ModuleScopePlugin would reject it and its aliased peer imports.
  removeModuleScopePlugin(),
);
