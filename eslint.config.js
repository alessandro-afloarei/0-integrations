import tseslint from 'typescript-eslint';

// `pnpm check` lints `src`; `pnpm e2e` lints `e2e` and `examples` after the build, whose types they import.
const suite = ['e2e/**/*.ts', 'examples/**/*.ts'];

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', ...suite] },
  ...tseslint.configs.strictTypeChecked.map(config => ({ ...config, files: ['src/**/*.ts', 'src/**/*.tsx', ...suite] })),
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
  },
  // The suite runs the package as an app does: by its own name, never its source.
  { files: suite, languageOptions: { parserOptions: { project: 'e2e/tsconfig.json', tsconfigRootDir: import.meta.dirname } },
    rules: { 'no-restricted-imports': ['error', { patterns: ['**/src/**'] }] } },
  { files: ['e2e/**/*.ts'], rules: { 'no-restricted-globals': ['error',
    { name: 'fetch', message: "The suite's own requests go through loopbackFetch (e2e/support/world.ts): loopback only, no redirect followed." }] } },
);
