# Style

The TypeScript and Vue configs enable the checks below. Projects configure
import restrictions separately. Review ownership and naming in the source.

- `flexent/module-kind` checks class and function placement and class-module
  names. It also accepts older grouped and companion error declarations.
  Check new errors for the [class-per-file convention](./conventions.md#module-kinds) during review.
- `flexent/static-members`: the default allowed names are `create` and `decode` for every class (configurable with `allow`). See [Why statics are restricted](./rules.md#why-statics-are-restricted).
- `flexent/max-params`: at most four parameters per function or method; past that, an options object. Decorated parameters (`@QueryParam('q') q`) and a TypeScript `this` don't count.
- `flexent/catch-error`: a catch clause binds `catch (error: any)`, or nothing (`catch {}`) when the error is unused. Tests included.
- `no-restricted-globals` and `no-restricted-properties`: no direct `localStorage` or `sessionStorage` outside a `storage.ts` or `storage.mts` helper.
- `restrictImports({ files, packages, message })` forbids imports of the
  specified packages in matching files. The actual lazy load needs a dynamic
  import. See [Reactivity](./frontend.md#reactivity).
- `vue/component-api-style`: Options API only.
- `vue/no-side-effects-in-computed-properties`: computed getters must be free of side effects.

## Code

- Use four-space indentation, single quotes, semicolons, and trailing commas in multiline literals.
- An object literal with more than one property spans several lines, one property per line.
- Order class members as fields, then getters, then methods. Within each group, public comes before private.
- Keep methods short (the lint limit is 50 lines; aim for under 30). Don't leave blank lines inside method bodies.
- Loop with `for…of`. Use `.map`, `.filter` and `.some` only for simple cases. Never use `.forEach`, and never use `.reduce` as a loop.
- No `as const`. Annotate the type instead.

## Errors

- Throw early, at the boundary that can explain the problem, with a message a person can act on.
- Catch where the failure can be reported or handled. When logging, pass the
  original thrown value so the formatter can inspect the information it carries.
  For example, use `this.logger.error('Failed to save note', { error })`,
  or `this.logger.warn` when the operation can recover.
- Branch only when a particular failure changes the action. For example, when
  a missing preferences file means “use defaults”, check
  `error?.code === 'ENOENT'` and propagate other failures. Use `error?.name`
  or `error?.status` for operations that distinguish failures by those fields.

## Comments

- Write a one-line JSDoc on every class and on any method whose contract isn't obvious from its name.
- Comments explain why or what is guaranteed. They don't narrate what the code does.
- Never leave commented-out code. Delete it, since git remembers.

## Tests

- In Flexent’s compiled TypeScript packages, add Mocha tests under
  `src/test/`. Build before running tests so `out/test/` matches the source.
- Test behavior through the public API (`Note.decode`, `updateNote`, `toData`). Never test private methods, and never make code public or move it out of its class so a test can reach it.

## Commits

- Use Conventional Commits: `type: short summary`, lowercase, no trailing period.
- Allowed types are `feat`, `fix`, `docs`, `chore`, `style`, `refactor` and `build`.
- Agents don't commit unless asked.
