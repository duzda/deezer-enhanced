import { defineConfig } from 'oxlint';

export default defineConfig({
  plugins: [
    'typescript',
    'unicorn',
    'eslint',
    'oxc',
    'react',
    'react-perf',
    'jsx-a11y',
  ],
  categories: {
    correctness: 'error',
    suspicious: 'error',
  },
  rules: {
    'no-console': 'error',
    'sort-imports': ['error', { allowSeparatedGroups: true }],
    'import/newline-after-import': ['error', { exactCount: true }],
    'react/function-component-definition': 'error',
    // Duplicated by exhaustive-deps
    'react/exhaustive-effect-dependencies': 'allow',
    'react/no-array-index-key': 'error',
    'react/react-in-jsx-scope': 'allow',
    'typescript/restrict-template-expressions': ['error', { allowNever: true }],
    'typescript/no-floating-promises': 'allow',
  },
  env: {
    builtin: true,
  },
  options: {
    typeAware: true,
    typeCheck: true,
  },
  ignorePatterns:
    process.platform !== 'win32' ? ['src/main/media/windows.ts'] : [],
});
