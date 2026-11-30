// @ts-check
// Ported from Lumin platform `apps/pdf/web/.eslintrc.js` + `apps/frontend/eslint.config.mjs` (flat config, ESLint 9).
import eslint from '@eslint/js';
import importPlugin from 'eslint-plugin-import';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import sonarjs from 'eslint-plugin-sonarjs';
import unusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['build/**', 'node_modules/**', 'public/**', 'coverage/**', '*.config.js', 'config-overrides.js'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  react.configs.flat.recommended,
  react.configs.flat['jsx-runtime'],
  jsxA11y.flatConfigs.recommended,
  importPlugin.flatConfigs.recommended,
  importPlugin.flatConfigs.typescript,
  sonarjs.configs.recommended,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.jest,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'unused-imports': unusedImports,
    },
    settings: {
      react: { version: 'detect' },
      'import/ignore': ['node_modules'],
      'import/external-module-folders': ['node_modules'],
      'import/resolver': {
        typescript: { project: './tsconfig.json', alwaysTryTypes: true },
        node: true,
      },
    },
    rules: {
      // --- General (from lumin web) ---
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-dupe-keys': 'error',
      'no-shadow': 'off',
      '@typescript-eslint/no-shadow': 'error',
      'no-use-before-define': 'off',
      '@typescript-eslint/no-use-before-define': ['error', { functions: false, classes: true, variables: true }],
      'no-unused-expressions': 'off',
      '@typescript-eslint/no-unused-expressions': 'warn',
      'array-callback-return': 'warn',
      'consistent-return': 'warn',
      'no-return-assign': 'warn',
      camelcase: ['warn', { properties: 'never', ignoreDestructuring: true }],
      '@typescript-eslint/no-explicit-any': 'warn',

      // --- React ---
      ...reactHooks.configs.recommended.rules,
      'react/prop-types': 'off',
      'react/require-default-props': 'off',
      'react/no-unescaped-entities': 'off',
      'react/jsx-no-duplicate-props': 'warn',
      'react/no-unknown-property': 'error',

      // --- Accessibility (relaxed like lumin web) ---
      'jsx-a11y/click-events-have-key-events': 'off',
      'jsx-a11y/label-has-associated-control': 'off',
      'jsx-a11y/no-autofocus': 'off',
      'jsx-a11y/no-static-element-interactions': 'off',
      'jsx-a11y/no-noninteractive-element-interactions': [
        'error',
        { handlers: ['onMouseDown', 'onMouseUp', 'onKeyPress', 'onKeyDown', 'onKeyUp'] },
      ],

      // --- SonarJS (keep the useful ones, soften the noisy ones) ---
      'sonarjs/cognitive-complexity': ['error', 36],
      'sonarjs/no-duplicate-string': 'warn',
      'sonarjs/todo-tag': 'off',
      'sonarjs/no-commented-code': 'off',
      'sonarjs/pseudo-random': 'off',
      'sonarjs/no-nested-conditional': 'warn',
      'sonarjs/no-nested-functions': 'off',
      'sonarjs/function-return-type': 'off',
      'sonarjs/prefer-read-only-props': 'off',
      'sonarjs/unused-import': 'off', // covered by unused-imports/no-unused-imports
      'sonarjs/no-unused-vars': 'off', // covered by unused-imports/no-unused-vars
      'sonarjs/void-use': 'off', // `void promise` marks intentionally un-awaited calls

      // --- Unused imports / vars ---
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'error',
        { vars: 'all', varsIgnorePattern: '^_', args: 'after-used', argsIgnorePattern: '^_' },
      ],

      // --- Imports ---
      'import/prefer-default-export': 'off',
      'import/no-unresolved': 'error',
      'import/no-self-import': 'warn',
      'import/no-cycle': ['warn', { maxDepth: 10, ignoreExternal: true }],
      'import/namespace': 'off',
      'import/no-extraneous-dependencies': ['error', { devDependencies: true }],
      'import/order': [
        'error',
        {
          groups: [['external', 'builtin'], 'internal', ['parent', 'sibling'], 'index'],
          // External packages → `~/…` app aliases → relative imports, alphabetized, blank line between groups.
          pathGroups: [{ pattern: '~/**', group: 'internal' }],
          pathGroupsExcludedImportTypes: ['builtin'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
    },
  },
  {
    // shadcn/ui generated primitives: props (incl. children) are spread through.
    files: ['src/components/ui/**'],
    rules: {
      'jsx-a11y/heading-has-content': 'off',
      'jsx-a11y/anchor-has-content': 'off',
    },
  },
  {
    files: ['**/*.d.ts', 'src/setupProxy.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    files: ['**/*.{js,jsx}'],
    ...tseslint.configs.disableTypeChecked,
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
);
