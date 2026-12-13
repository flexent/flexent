# @flexent/eslint-config

The shared ESLint config for Flexent projects: TypeScript, stylistic rules, import order, and the [methodology](../methodology/README.md) guidelines a linter can check.

## Usage

```js
// eslint.config.mjs
import { restrictImports, sharedConfigs } from '@flexent/eslint-config';
import { vueConfigs } from '@flexent/eslint-config-vue';

export default [
    ...sharedConfigs,
    ...vueConfigs,
    restrictImports({
        files: ['frontend/site/src/main/{pages,components,managers}/**/*.{vue,ts}'],
        packages: ['three', 'manifold-3d'],
        message: 'Import from a lazily loaded module under scenes/.',
    }),
];
```

## Methodology rules

- The [lint reference](../methodology/skills/flexent/references/style.md) lists the shared and Vue checks.
- `flexent/source-layout` checks implementation under `src/main/`, executable entry points under `src/bin/` and tests under `src/test/`. It rejects a nested `bin/` under `src/main/`.
- Protocol, error, server and application checks are active for the workspace paths in the methodology.
- For a custom or standalone workspace, add the matching rule after the shared configuration. Use paths relative to your `eslint.config.mjs`.

```js
{
    files: ['contracts/src/**/*.{ts,js}'],
    rules: { 'flexent/protocol-package': 'error' },
}
```
