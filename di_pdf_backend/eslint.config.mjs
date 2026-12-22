// @ts-check
// Ported from Lumin platform `apps/core/lumin-web-backend-2.0/.eslintrc.js` (flat config, ESLint 9).
import eslint from '@eslint/js';
import importPlugin from 'eslint-plugin-import';
import eslintPluginPrettierRecommended from 'eslint-plugin-prettier/recommended';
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
const noInlineDefinitions = [
  'TSTypeAliasDeclaration',
  'TSInterfaceDeclaration',
  'TSEnumDeclaration',
  VALUE_CONST,
].flatMap((node) => [`Program > ${node}`, `Program > ExportNamedDeclaration > ${node}`])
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
    ignores: ['eslint.config.mjs', 'dist/**', 'node_modules/**', 'coverage/**', '**/*.js'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  importPlugin.flatConfigs.recommended,
  importPlugin.flatConfigs.typescript,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      sourceType: 'commonjs',
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      'unused-imports': unusedImports,
    },
    settings: {
      'import/resolver': {
        typescript: { project: './tsconfig.json', alwaysTryTypes: true },
        node: true,
      },
    },
    rules: {
      // --- General (from lumin-web-backend) ---
      'no-console': 'warn',
      'no-empty': 'warn',
      'no-empty-function': 'off',
      '@typescript-eslint/no-empty-function': ['error', { allow: ['constructors'] }],
      'no-shadow': 'off',
      '@typescript-eslint/no-shadow': 'error',
      'no-underscore-dangle': 'off',
      'no-param-reassign': 'off',
      'class-methods-use-this': 'off',
      'no-useless-constructor': 'off',
      'no-useless-escape': 'off',
      'no-mixed-operators': 'off',
      'no-plusplus': 'off',
      radix: 'off',

      // --- TypeScript ---
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-syntax': ['error', ...noUnsafeCasts],
      '@typescript-eslint/no-inferrable-types': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/no-unsafe-argument': 'warn',
      '@typescript-eslint/no-unsafe-call': 'warn',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/restrict-template-expressions': 'off',
      '@typescript-eslint/require-await': 'off',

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
      'import/no-cycle': 'off',
      'import/namespace': 'off', // slow + redundant with TS
      'import/no-unresolved': 'off', // TypeScript already reports unresolved modules
      'import/no-extraneous-dependencies': ['error', { devDependencies: true }],
      'import/order': [
        'error',
        {
          groups: [['external', 'builtin'], 'internal', ['parent', 'sibling'], 'index', 'type'],
          pathGroups: [{ pattern: '@/**', group: 'internal', position: 'before' }],
          pathGroupsExcludedImportTypes: ['builtin'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
    },
  },
  {
    files: ['**/*.spec.ts', 'test/**/*.ts'],
    rules: {
      // Partial test doubles need `as unknown as T`.
      'no-restricted-syntax': 'off',
      '@typescript-eslint/unbound-method': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
    },
  },
  {
    files: ['src/**/*.service.ts', 'src/**/*.module.ts', 'src/**/*.controller.ts', 'src/**/*.gateway.ts', 'src/main.ts'],
    rules: { 'no-restricted-syntax': ['error', ...noInlineDefinitions, ...noUnsafeCasts] },
  },
);
