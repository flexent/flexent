## Directory structure

A workspace owns a deployment target or a shared responsibility. Its location depends on the repository layout.
Inside the workspace, a file’s role determines its location. The examples show possible combinations of roles.
Only the packages and directories in use need to exist.

```text
<workspace>/
    package.json
    src/
        bin/
        main/
        test/
```

- `src/bin/` holds executable launchers. Node runs compiled TypeScript from `out/bin/` or JavaScript directly from
  `src/bin/`.
- `src/main/` holds implementation, including bindings, commands, styles and Vue entries.
- `src/test/` holds tests, fixtures and test helpers. Protocol tests live in consumers.
- Package manifests, build configuration and compiled output stay outside `src/`. Each workspace has its own
  `package.json`. The repository has one root lockfile.
- The [service tree](../../flexent-backend/SKILL.md) describes server roles. See the [order API example](backend.md).
- The [Vue trees](../../flexent-frontend/SKILL.md) cover SPA and ViteSSG routing. See the [two-app example](frontend.md).

### Single service and frontend

```text
package.json
package-lock.json
tsconfig.json
packages/
    util/
    cli/
    server/
    frontend/
    proto/
    errors/
    <subject>/
```

- In this example the root declares `"workspaces": ["packages/*"]`. Specialized libraries use
  `packages/<subject>/`, named for their responsibility.
- A single Vue app can occupy `frontend/` and a single protocol can occupy `proto/` at the repository root.
  With both at the root, the declaration is `"workspaces": ["packages/*", "frontend", "proto"]`.
  Each workspace appears once.

### Multiple services or frontends

```text
package.json
package-lock.json
tsconfig.json
packages/
    util/
    cli/
    api-proto/
    errors/
    <subject>/
backend/
    api/
    background/
    shared/
frontend/
    admin/
    dashboard/
    shared/
    stylesheets/
```

- This example groups both sides with `"workspaces": ["packages/*", "backend/*", "frontend/*"]`.
- Multiple services occupy `backend/<service>/` and multiple Vue apps occupy `frontend/<app>/`.
  The groups are independent. One server and two Vue apps can use `packages/server/` and `frontend/*`.
- Each executable owns its bindings and startup in `src/main/App.ts`.
- Shared server code lives in `backend/shared/src/main/`. Each consuming service binds its own dependencies.
- Shared client modules live in `frontend/shared/src/main/` and shared CSS in `frontend/stylesheets/src/main/`.
- Group related contracts in the owning protocol workspace. For example, `packages/admin-proto/` can
  own admin entities, query specs and events. Import shared models from the protocol that defines them.
- A workspace move preserves the internal source tree and updates the root globs, TypeScript references,
  scripts and build paths together.

## Libraries and CLI

```text
packages/
    util/
        src/
            main/
                index.ts
                money.ts
            test/
                money.test.ts
    pricing/
        src/
            main/
                index.ts
                PriceCalculator.ts
                helpers/
                    rounding.ts
            test/
                PriceCalculator.test.ts
    cli/
        src/
            bin/
                cli.ts
            main/
                App.ts
                commands/
                    CheckCommand.ts
                    RunCommand.ts
                services/
                    ConfigReader.ts
            test/
                CheckCommand.test.ts
```

- Keep [util](util.md) isomorphic. Give each function module a single subject.
- Put class-owned logic on the class. Reserve `src/main/helpers/` for package-specific functions with no class owner.
- Put only sorted re-exports in `index.ts`. Name each class module after its class.
- In the [CLI](scripts.md), compile `src/bin/cli.ts` to the npm bin `out/bin/cli.js`. Import App there and await `run()`.
- Register Commander actions and mesh bindings in `src/main/App.ts`. Put each action in `commands/FooCommand.ts`.
- Emit JavaScript and declarations under `out/`. Keep compiled tests under `out/test/`.

## Protocol and errors

```text
packages/
    proto/
        src/
            main/
                schema/
                    Order.ts
                    OrderInfo.ts
                    OrderItem.ts
                    billing/
                        Invoice.ts
                domains/
                    OrderDomain.ts
                protocol.ts
                index.ts
    errors/
        src/
            main/
                OrderClosedError.ts
                index.ts
```

- The [protocol](protocol.md) has exactly four source roles. Allow zero or one category below `schema/`.
- Keep domain files directly in `domains/`. Put implementations and tests in consuming packages.
- Put shared [errors](errors.md) directly in `packages/errors/src/main/`. For a single package use `src/main/errors/`.
