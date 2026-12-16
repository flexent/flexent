## Enforced conventions

- Load `sharedConfigs` from `@flexent/eslint-config`. Add `vueConfigs` from `@flexent/eslint-config-vue` for Vue workspaces.
- `flexent/source-layout` requires `src/main/` for implementation, `src/bin/` for launchers and `src/test/` for tests and specs. It rejects a nested `bin/` under `src/main/`.
- `flexent/barrel` requires re-exports in source `index.ts` files. `simple-import-sort/exports` checks their order.
- `flexent/protocol-package` checks source layout, schema and domain pairs, method and event definitions and protocol assembly.
  Write [domain envelopes](protocol.md) inline. The rule puts each envelope field on its own line in
  the interface and definition, even when there is only one field. Use `eslint --fix` to format them.
  List fields explicitly in schema properties, params and returns.
  The rule rejects inherited model fields, property map spreads and named domain envelopes. Reuse entire
  schemas for individual fields as in the [Protocomm CRUD example](../../flexent-backend/references/crud.md).
  Bind each domain from its local file or a named export of a `proto` or `*-proto` workspace.
- `flexent/error-module` checks the filename-matched subclass, inherited constructor and name, and error re-exports.
- `flexent/peer-domain` checks the server source root, implementation modules and direct service registrations. Review dynamic bindings and test peer isolation with two scopes.
- `flexent/application-module` rejects application type manipulation, dangling prepositions, fluent `withX` methods and top-level functions outside helpers. It allows nullable or possibly undefined values and unions of string literals.
- The package rules match conventional workspace paths. Enable the corresponding rule for custom workspace paths in the project config. Match protocol tests as well as production sources.
- `flexent/module-kind` checks class filenames and mixed declarations. The stricter error and domain rules apply inside their directories.
- `flexent/static-members` reserves static members for named constructors. `flexent/max-params` limits undecorated parameters to four.
- `flexent/catch-error` checks the catch binding. The shared storage restrictions confine browser storage access to a storage module.
- `restrictImports()` checks eager import paths for optional dependencies. Use dynamic imports at the feature boundary.
- Vue rules enforce Options API, plain script blocks, pure computed getters, template line length and line breaks around content. An opening tag with two or more attributes puts each attribute on its own line. Shared controls receive props and events. `partials/` is allowed only under `pages/`, and the file-based router excludes it.
- Run `npx flexent-methodology structure .` to check package roots, server entry files, page directories and protocol files, including assets outside ESLint’s reach.

## Source and tests

- Use four spaces, single quotes, semicolons and trailing commas in multiline literals. Write one property per line in multi-property objects.
- Order class members as fields, getters and methods, with public before private in each group.
- Keep methods within 50 lines. Extract a private step when it has a distinct job. Keep source lines within 120 columns.
- Use `for…of` for iteration and simple array methods for projections. Avoid `forEach`, accumulator loops written with `reduce`, `as const` and `satisfies`.
- Document each class and non-obvious method contract. Comments explain ownership and guarantees.
- Import tests and lifecycle hooks from `node:test` and assertions from `node:assert/strict`.
- Compile TypeScript before running tests with `node --test`. Test public behavior and failure recovery.
- Commit only on request. Use a lowercase Conventional Commit summary without a trailing period.
