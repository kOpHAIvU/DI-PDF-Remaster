// @ts-check
// Ported from Lumin platform `apps/pdf/web/.eslintrc.js` + `apps/frontend/eslint.config.mjs` (flat config, ESLint 9).
import eslint from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import importPlugin from 'eslint-plugin-import';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import sonarjs from 'eslint-plugin-sonarjs';
import unusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// [no-inline-definitions] Types, interfaces, enums and value constants live in sibling types/constants files,
// never in module/service/component files. See .claude/skills/no-inline-definitions/SKILL.md.
const INLINE_DEFINITION_MESSAGE =
  '[no-inline-definitions] Move this to a sibling types/constants file (see .claude/skills/no-inline-definitions).';
const VALUE_CONST =
  "VariableDeclaration[kind='const'] > VariableDeclarator" +
  ":not([init.type='ArrowFunctionExpression']):not([init.type='FunctionExpression'])" +
  ':not([init.callee.name=/^(memo|forwardRef|lazy)$/]):not([id.name=/Service$/])';
const noInlineDefinitions = ['TSTypeAliasDeclaration', 'TSInterfaceDeclaration', 'TSEnumDeclaration', VALUE_CONST]
  .flatMap((node) => [`Program > ${node}`, `Program > ExportNamedDeclaration > ${node}`])
  .map((selector) => ({ selector, message: INLINE_DEFINITION_MESSAGE }));

// [type-safety] Casts that switch the compiler off. See .claude/skills/type-safety/SKILL.md.
const UNSAFE_CAST_MESSAGE =
  '[type-safety] This cast turns type checking off. Fix the type instead (see .claude/skills/type-safety).';
const noUnsafeCasts = [
  "TSAsExpression[expression.type='TSAsExpression'][expression.typeAnnotation.type='TSUnknownKeyword']",
  "TSAsExpression[typeAnnotation.type='TSNeverKeyword']",
].map((selector) => ({ selector, message: UNSAFE_CAST_MESSAGE }));

export default tseslint.config(
  {
    ignores: [
      '.next/**',
      'out/**',
      'node_modules/**',
      'dsys/**',
      'public/**',
      'coverage/**',
      'next-env.d.ts',
      '*.config.js',
    ],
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
    plugins: { '@next/next': nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
    },
  },
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.vitest,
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
      // @vulh/dsys is the ./dsys git submodule, aliased (tsconfig paths + next.config.ts), not an npm dependency.
      'import/core-modules': ['@vulh/dsys'],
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
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-syntax': ['error', ...noUnsafeCasts],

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
    files: ['**/*.d.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    files: ['**/*.{js,jsx}'],
    ...tseslint.configs.disableTypeChecked,
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    files: [
      'src/components/**/*.tsx',
      'src/views/**/*.tsx',
      'src/layout/**/*.tsx',
      'src/app/**/*.tsx',
      'src/services/**/*.ts',
    ],
    ignores: ['src/services/types.ts', 'src/services/constants.ts'],
    rules: { 'no-restricted-syntax': ['error', ...noInlineDefinitions, ...noUnsafeCasts] },
  },
  {
    // Partial test doubles need `as unknown as T`.
    files: ['src/**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // `metadata` and the next/font loader must be module-level constants of the root layout (Next.js convention).
    files: ['src/app/layout.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...noUnsafeCasts] },
  },
  {
    // docs/design/pdf-engine-decision.md: only the adapter may use EmbedPDF; the app goes through `~/lib/pdf-engine`.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/pdf-engine/embedpdf/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@embedpdf/*'],
              message: 'Use ~/lib/pdf-engine; only src/lib/pdf-engine/embedpdf may import EmbedPDF.',
            },
          ],
        },
      ],
    },
  },
);
