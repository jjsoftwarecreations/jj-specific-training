import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'android/build/'] },
  js.configs.recommended,
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['web/sw.js'], languageOptions: { globals: globals.serviceworker } },
  { files: ['herramientas/**', 'tests/**'], languageOptions: { globals: globals.node } },
];
