import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';
import vueParser from 'vue-eslint-parser';

export const vueConfigs = [
    ...pluginVue.configs['flat/recommended'],
    {
        files: ['**/*.vue'],
        languageOptions: {
            parser: vueParser,
            parserOptions: {
                ecmaVersion: 2022,
                sourceType: 'module',
                modules: true,
            },
            globals: {
                ...globals.node,
                ...globals.browser,
            },
        },
        rules: {
            'vue/attribute-hyphenation': ['error', 'never'],
            'vue/attributes-order': 'error',
            'vue/block-lang': ['error', { script: { allowNoLang: true } }],
            'vue/component-api-style': ['error', ['options']],
            'vue/component-definition-name-casing': ['error', 'PascalCase'],
            'vue/first-attribute-linebreak': 'error',
            'vue/html-closing-bracket-newline': ['error', { singleline: 'never', multiline: 'never' }],
            'vue/html-closing-bracket-spacing': 'error',
            'vue/html-end-tags': 'error',
            'vue/html-indent': ['error', 4, { alignAttributesVertically: false }],
            'vue/html-self-closing': ['error', { html: { void: 'always' } }],
            'vue/max-len': ['error', { code: 120, template: 120 }],
            'vue/max-attributes-per-line': ['error', { singleline: { max: 1 }, multiline: { max: 1 } }],
            'vue/multi-word-component-names': 'off',
            'vue/multiline-html-element-content-newline': ['error', {
                allowEmptyLines: true,
                ignores: [],
            }],
            'vue/no-multi-spaces': 'error',
            'vue/no-side-effects-in-computed-properties': 'error',
            'vue/no-mutating-props': 'off',
            'vue/no-template-shadow': 'off',
            'vue/no-v-html': 'off',
            'vue/order-in-components': 'error',
            'vue/padding-line-between-blocks': ['error', 'always'],
            'vue/padding-lines-in-component-definition': ['error', {
                betweenOptions: 'always',
                withinOption: 'ignore',
                groupSingleLineProperties: false,
            }],
            'vue/prefer-import-from-vue': 'off',
            'vue/prop-name-casing': 'error',
            'vue/require-default-prop': 'off',
            'vue/require-prop-types': 'off',
            'vue/singleline-html-element-content-newline': ['error', {
                ignoreWhenNoAttributes: false,
                ignores: [],
            }],
            'vue/v-on-event-hyphenation': ['error', 'never'],
        },
    },
    {
        files: ['**/components/shared/**/*.vue'],
        rules: {
            'vue/no-restricted-component-options': ['error', {
                name: 'inject',
                message: 'Shared components receive props and emit events. Inject managers in a screen component.',
            }],
        },
    },
    {
        files: ['**/partials/**/*.vue'],
        ignores: ['**/pages/**/partials/**/*.vue'],
        rules: {
            'no-restricted-syntax': ['error', {
                selector: 'Program',
                message: 'Keep partials/ only under src/main/pages/, and exclude **/partials/** from the route scan.',
            }],
        },
    },
];
