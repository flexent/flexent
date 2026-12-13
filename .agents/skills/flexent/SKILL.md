---
name: flexent
description: Flexent conventions for changing and reviewing workspaces, TypeScript modules, protocols, errors, CLI commands and mesh-ioc bindings.
---

## Scope and ownership

- The task sets the scope. Project rules and the affected package’s conventions take precedence over general guidance.
- The object that changes a fact owns it. See [ownership](references/principles.md) and [placement](references/rules.md)
  for state, validation and behavior.
- [Module names](references/conventions.md) reflect the role of the code. [IoC examples](references/ioc.md) cover
  aliases, connected instances and scoped services.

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
- [Protocols](references/protocol.md) are tested in their consumers. [Errors](references/errors.md) and
  [utilities](references/util.md) have their own module conventions.

## Change checks

- Code changes are checked by building the affected packages, running their tests and [linting](references/style.md).
- `npx flexent-methodology structure .` checks source roots, class-module names and directory roles.
- For service binding changes, check the owning mesh and exercise the public operation that uses the service.
