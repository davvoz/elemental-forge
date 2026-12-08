import js from '@eslint/js';
import sonarjs from 'eslint-plugin-sonarjs';
import globals from 'globals';

export default [
    js.configs.recommended,
    sonarjs.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: 2024,
            sourceType: 'module',
            globals: { ...globals.browser },
        },
        rules: {
            'sonarjs/cognitive-complexity': ['error', 15],
            'max-lines-per-function': ['warn', { max: 60, skipBlankLines: true, skipComments: true }],
            'max-depth': ['error', 3],
        },
    },
    {
        files: ['tests/**/*.js', 'tools/**/*.js'],
        languageOptions: { globals: { ...globals.node, ...globals.browser } },
        rules: {
            // tests build small fake worlds: helper functions inside tests are fine
            'sonarjs/no-nested-functions': 'off',
            'max-lines-per-function': 'off',
        },
    },
    { ignores: ['node_modules/', 'dist/'] },
];
