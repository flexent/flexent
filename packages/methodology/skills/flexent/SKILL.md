---
name: flexent
description: Flexent conventions for changing and reviewing workspaces, TypeScript modules, protocols, errors, CLI commands and mesh-ioc bindings.
---

## Scope and ownership

- The task sets the scope. Project rules and the affected package’s conventions take precedence over general guidance.
- The object that changes a fact [owns it](references/principles.md). Keep internal steps private on that class.
  Put record mutations on the owner of the invariants. Repeated first arguments or validation often identify that owner.
- Put generic calculations in a subject-named [utility](references/util.md). Use a package’s `helpers/`
  only for operations with no class owner. Inject replaceable behavior and keep immutable constants at module scope.
- [Module names](references/conventions.md) reflect the role of the code. [IoC examples](references/ioc.md) cover
  aliases, connected instances and scoped services.

## Decode application data

- Decode external data as `unknown` at the boundary. Give each format one decoder. For shared contracts,
  reuse the owning [protocol](references/protocol.md) schema.
- Model a small set of dependent fields with a string literal union or enum and optional fields.
  Check the combination after decoding. For distinct formats, decode the kind and opaque payload first,
  reject unknown kinds and decode the payload with the selected schema.
- Reserve mapped and conditional types for specialized libraries. Compose inline domain envelopes from
  models and specs as shown in the [Protocomm CRUD example](../flexent-backend/references/crud.md).

## Directory structure

The [directory reference](references/directory-structure.md) shows examples for single and grouped apps,
libraries, CLI commands, protocols and errors. The source layout is the same in every workspace.

```text
<workspace>/
    package.json
    src/
        bin/
        main/
        test/
```

- `bin/` holds launchers, `main/` holds implementation and `test/` holds tests. Unused directories are omitted.
- [Package scripts](references/scripts.md) define entry points and build output.
- [Server](../flexent-backend/SKILL.md) and [Vue](../flexent-frontend/SKILL.md) trees describe application roles.
- Test protocols in consumers. See [backend tests](../flexent-backend/references/test.md) for test setup.
- Keep shared [errors](references/errors.md) in their own package.

## Change checks

- Code changes are checked by building the affected packages, running their tests and [linting](references/style.md).
- `npx flexent-methodology structure .` checks source roots, class-module names and directory roles.
- For service binding changes, check the owning mesh and exercise the public operation that uses the service.
