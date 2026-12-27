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
  },
])
