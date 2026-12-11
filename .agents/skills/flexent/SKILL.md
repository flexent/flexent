---
name: flexent
description: Apply Flexent conventions when writing or reviewing TypeScript workspace packages, protocol contracts, errors, CLI commands or mesh-ioc composition.
---

## Choose the owner

- Read the project’s always-on rules and the microconvention governing the destination.
- Check [package and module names](references/conventions.md) before introducing a workspace or export.
- Trace a value from its decoder to the object that changes it. Use [ownership](references/principles.md) and [placement](references/rules.md) to settle competing owners.
- Use the [IoC recipes](references/ioc.md) for aliases, connected instances and scoped services.
- Apply the [protocol contract](references/protocol.md) to every protocol change and the [error contract](references/errors.md) to new error classes.
- Follow the [script contract](references/scripts.md) for package entry points and [util rules](references/util.md) for reusable functions.
- Apply the [backend skill](../flexent-backend/SKILL.md) for server code and the [frontend skill](../flexent-frontend/SKILL.md) for Vue code.

## Verify the change

- Build the changed packages, run their tests and lint the source using the [shared config](references/style.md).
- Run `npx flexent-methodology structure <directory>` to check class-module names and mixed directory roles.
- Review lifetimes and ownership at the composition root. Exercise the public operation that uses the changed service.
