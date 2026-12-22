import js from '@eslint/js'
import globals from 'globals'
import importPlugin from 'eslint-plugin-import'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

/**
 * Rules that enforce the storage and logging conventions in AGENTS.md:
 *
 * - `no-restricted-globals` for localStorage/sessionStorage keeps #1135 closed:
 *   every read/write routes through src/utils/storage.ts.
 * - `no-console` (#1137) keeps console.log out of production paths.
 *
 * Both have narrow overrides for the storage module itself and for
 * scripts/tests/stories where the conventions don't apply.
 */
const STORAGE_GLOBALS_RULE = [
  'error',
  {
    name: 'localStorage',
    message:
      'Use the helpers in src/utils/storage.ts (readRaw, writeRaw, readJson, writeJson, remove) instead of localStorage directly. See AGENTS.md § Client Storage Convention.',
  },
  {
    name: 'sessionStorage',
    message:
      'Use the session helpers in src/utils/storage.ts (readSessionRaw, writeSessionRaw, readSessionJson, writeSessionJson, removeSession) instead of sessionStorage directly. See AGENTS.md § Client Storage Convention.',
  },
]

const NO_CONSOLE_RULE = ['error', { allow: ['warn', 'error'] }]

export default tseslint.config(
  { ignores: ['dist', 'public/mockServiceWorker.js'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      import: importPlugin,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['off'],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
          'newlines-between': 'never',
        },
      ],
      // #1137 — console.log is banned; warn/error allowed (the app has no
      // first-class logger yet, and warnings/errors are intentional signal).
      'no-console': NO_CONSOLE_RULE,
    },
  },

  // #1135 — restrict direct localStorage/sessionStorage use to the storage module.
  // Scoped to src/ only so scripts, e2e tests, and config files that legitimately
  // touch storage are not affected.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/utils/storage.ts', '**/*.test.{ts,tsx}', 'src/**/*.property.test.ts'],
    rules: {
      'no-restricted-globals': STORAGE_GLOBALS_RULE,
    },
  },

  // #1137 — allow console.log outside production runtime paths.
  {
    files: [
      'scripts/**/*.{js,mjs,cjs,ts}',
      'e2e/**/*.{ts,tsx}',
      '**/*.test.{ts,tsx}',
      '**/*.stories.{ts,tsx}',
      'src/**/*.property.test.ts',
    ],
    rules: {
      'no-console': 'off',
      // Test/script harnesses may poke localStorage directly (e.g. assertions).
      'no-restricted-globals': 'off',
    },
  },
)
