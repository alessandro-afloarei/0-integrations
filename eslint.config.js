import tseslint from 'typescript-eslint';

// These import the built package, so pnpm e2e lints them after the build.
const suite = ['e2e/**/*.ts', 'examples/**/*.ts'];

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', ...suite] },
  {
    files: ['scripts/*.mjs'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
    rules: { 'no-undef': 'error', 'no-unused-vars': 'error', 'no-unreachable': 'error' },
  },
  ...tseslint.configs.strictTypeChecked.map(config => ({ ...config, files: ['src/**/*.ts', 'src/**/*.tsx', ...suite] })),
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
  },
  { files: suite, languageOptions: { parserOptions: { project: 'e2e/tsconfig.json', tsconfigRootDir: import.meta.dirname } },
    rules: { 'no-restricted-imports': ['error', { patterns: ['**/src/**'] }] } },
  { files: ['e2e/**/*.ts'], rules: { 'no-restricted-globals': ['error',
    { name: 'fetch', message: "The suite's own requests go through loopbackFetch (e2e/support/world.ts): loopback only, no redirect followed." }] } },
);
