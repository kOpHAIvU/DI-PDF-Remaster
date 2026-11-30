const { override, useBabelRc } = require('customize-cra');

// CRA's built-in eslint-webpack-plugin only supports ESLint 8 + `.eslintrc`.
// Linting runs separately via `npm run lint` (ESLint 9 flat config in eslint.config.mjs).
const removeCraEslintPlugin = () => (config) => {
  config.plugins = config.plugins.filter((plugin) => plugin.constructor.name !== 'ESLintWebpackPlugin');
  return config;
};

module.exports = override(
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useBabelRc(),
  removeCraEslintPlugin(),
);
