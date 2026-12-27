import recommended from '@imhoff/eslint-config/recommended'
import { defineConfig } from 'eslint/config'

export default defineConfig([
  recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true },
      ],
      // Shiki passes the context of a transformer as `this`
      'unicorn/no-this-outside-of-class': 'off',
    },
  },
  {
    files: ['src/index.ts'],
    rules: {
      // This is the entry point, so its directory isn't named after the export
      'canonical/filename-match-exported': 'off',
    },
  },
])
