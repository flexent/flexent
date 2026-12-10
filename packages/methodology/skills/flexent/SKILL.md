---
name: flexent
description: Flexent methodology, the code guidelines for TypeScript, Vue 3 Options API, mesh-ioc and Flexent codebases. Use when writing, refactoring, reviewing or organizing code in a repository whose AGENTS.md or CLAUDE.md mentions the Flexent methodology, or when the user asks to apply it or audit a codebase for code-organization drift. Covers where code goes (objects, IoC, statics, helpers), state ownership and decoding, naming, module kinds, directories and package layers, frontend managers, controllers and views, backend composition, mesh-ioc (service keys, bindings, aliases, injection, scopes), and style.
---

# Flexent methodology

Read the project's `AGENTS.md` for the always-on rules and local overrides.
Use the references below for decisions that need examples or more detail.

## References

| Page | What it settles |
|------|-----------------|
| [principles.md](references/principles.md) | Ownership, invariants and which rules belong in a project |
| [conventions.md](references/conventions.md) | Names, suffixes, module kinds, directories, layers, package layout |
| [rules.md](references/rules.md) | State, code placement and worked examples |
| [frontend.md](references/frontend.md) | Vue apps: composition, managers, controllers, views, components, reactivity |
| [backend.md](references/backend.md) | Backend composition, contracts and protocols |
| [ioc.md](references/ioc.md) | mesh-ioc: keys, services, constants, aliases, injection, connected instances and scopes |
| [style.md](references/style.md) | Formatting, errors, comments, tests, commits, lint rules |

## Writing or changing code

1. Read the project instructions and nearby modules. Identify any
   microconvention that governs the proposed file, directory or package.
2. Identify the owner of the data and the operation. Use the
   [placement table](references/rules.md#where-code-goes) if ownership is unclear.
3. Match the directory, module kind and naming conventions of the owner.
4. Type-check, lint and run the tests for the packages you changed.
   Run `node <skill-directory>/scripts/check-structure.mjs <changed-directory>`
   and fix any structural findings introduced by the change.

## Auditing a codebase

1. Run the structure checker against the review target. It checks TypeScript
   module names and class/function placement. Inspect ownership, dependencies
   and Vue roles separately.
2. Trace a stored value from its decoder through its consumers. Look for
   duplicated defaults, competing owners and mutations inside computed properties.
3. Inspect classes that combine persistence, rendering or orchestration.
   Check whether their operations belong to different owners.
4. Check for collaborators read from globals and
   [misplaced helpers](references/rules.md#signs-of-a-misplaced-helper).
5. Rank findings by risk. Fix issues within scope and record others in `TODO.md`.

## Refactoring helpers

Identify each helper's subject and callers, then use the placement table.
After moving behavior, exercise it through the owner's public API.
Remove empty modules and verify the existing behavior with the package tests.
