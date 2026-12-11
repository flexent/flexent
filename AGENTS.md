<!-- flexent-methodology:begin -->
## Flexent methodology

- Build full-stack applications as npm workspace monorepos. Include only the parts the application uses.
- Compose application services through mesh-ioc in the executable’s `App.ts`. A library can use a mesh for its own collaborators and accept shared services from the consuming application.
- Follow project-specific rules first. Within their scope, directory and package microconventions take precedence over general rules.
- Keep project-specific extensions alongside Flexent. Apply the same ownership, layering and naming rules to new package roles.

## Workspaces

- Declare workspace globs at the private root. Keep a single root lockfile. Give each package a scoped npm name and explicit exports.
- Start with `packages/util`, `packages/cli`, `packages/server`, `packages/frontend` and `packages/proto` as needed.
- Use `@flexent/stack-cli` for Commander entry points, `@flexent/stack-backend` for services and `@flexent/stack-frontend` for Vue apps.
- A single frontend or protocol package may live at `frontend/` or `proto/`. Give each workspace exactly one location.
- Group multiple services under `backend/api`, `backend/background` and, for shared implementation, `backend/shared`.
- Group multiple frontends under `frontend/<app>`. Put shared client code in `frontend/shared` and shared CSS in `frontend/stylesheets`.
- Keep distinct contracts in packages such as `packages/api-proto`. Name specialized packages for their responsibility.
- Dependencies point from apps to framework, domain and utility packages. Keep domain models independent of transport, persistence and UI.
- Follow the [package scripts](.agents/skills/flexent/references/scripts.md) and [util package conventions](.agents/skills/flexent/references/util.md).

## Modules and names

- Use `src/main/` for compiled package sources and `src/test/` for their tests. Vue apps use `src/App.ts` and the frontend layout.
- Every `index.ts` is a sorted barrel of re-exports. Put definitions, imports, registration and side effects in their own modules.
- Import siblings directly. Name each class module after its one class in PascalCase.
- Put internal steps in private methods, including steps independent of `this`. Put operations on an entity or format with its owner.
- Put top-level functions in the util package. In a specialized package use a subject-named module under `src/main/helpers/` only when no class owns the operation. Vue apps use `src/helpers/` for this exception.
- Name actions with a verb and object, such as `listOrders` or `setTitle`. Use nouns for getters and predicates such as `isReady` for booleans.
- Ban dangling prepositions (`pathFor`, `idsOf`) and sentence-fragment APIs (`withTitle('Hello')`). Use `getFilePath`, `listIds` and `setTitle('Hello')`.
- Use `remove` for collection membership and `delete` for destroying an entity. Preserve established wire names.

## Objects and contracts

- Put persistent state in fields, per-call choices in arguments and collaborators in injected services. Give each fact one owner.
- A class owns state, collaborators or a lifecycle. Reserve static methods for the named constructors `create` and `decode`.
- Register services with argument-free constructors. Inject with `@dep()` in Node or `dependency(this, Key)` in Vite. Read configuration through an injected dependency.
- Use aliases for two keys that resolve to one instance. Connect an owned instance with constructor inputs. Create a child mesh for shared per-request, connection or session state. Follow the [IoC examples](.agents/skills/flexent/references/ioc.md).
- Treat files, network input, storage and clipboard data as `unknown`. Decode once at the boundary. Define defaults in the schema or form. Check mutable conditions at the time of the operation.
- Write explicit fields on named interfaces. Use string literal unions or enums for fixed string choices and simple interface extension for specialization.
- Keep `Pick`, `Omit`, `Parameters`, `ReturnType`, mapped types, conditional types, intersections and unions of different value shapes out of application code. Keep type manipulation inside specialized libraries that implement generic APIs.
- Preserve optional fields end to end. Declare absent fields with `?`. Use `T | null` or `T | undefined` when a value can be absent, including a union of string literals.
- Use `catch (error: any)` or `catch {}`. Log an operation-specific message with `{ error }`. Branch on `error?.name`, `error?.code` or `error?.status` only when recovery differs.

## Package microconventions

- A [protocol package](.agents/skills/flexent/references/protocol.md) contains only schema pairs, domain pairs, `protocol.ts` and a barrel. Write method and event envelopes inline.
- An [error package](.agents/skills/flexent/references/errors.md) contains one named error subclass per file and a sorted barrel.
- Apply the [backend skill](.agents/skills/flexent-backend/SKILL.md) when changing server code. Register every domain implementation in the HTTP request or WebSocket connection scope.
- Apply the [frontend skill](.agents/skills/flexent-frontend/SKILL.md) when changing Vue code. Keep managers app-scoped and controllers per instance. Use plain JavaScript Options API components.

## Change checks

- Split long methods at a step with a distinct job. Split long classes, files and components at a responsibility boundary. Wrap lines at 120 columns.
- Simplify compound checks. Remove guards already guaranteed by the decoder or caller contract. Extract at the fourth similar call site when callers change together.
- Write multi-property object literals over several lines. Follow the [code and lint conventions](.agents/skills/flexent/references/style.md).
- Test public behavior. Run `tsc -b`, lint and the tests of each touched package. Fix drift within scope or record it in `TODO.md`.
- Commit only when asked. Use Conventional Commits (`type: short summary`).
<!-- flexent-methodology:end -->

## Flexent

Flexent is a frameworkless OOP and IoC toolkit for backend, frontend and CLI apps. Its packages follow the methodology above (`packages/methodology`), and `@flexent/eslint-config` enforces the parts of it that a linter can check.

### Repository rules

- Scope each change to the correct package. Export surfaces stay explicit and stable.
- Don't add external runtime dependencies unless absolutely necessary.
- Keep Markdown concise and scannable, with fenced code blocks that carry language hints.

### Package purposes

- `@flexent/dom` (`packages/dom`): Shared browser input and DOM event subscriptions. Framework-free.
- `@flexent/errors` (`packages/errors`): Generic error classes with standardized name, message, and status code.
- `@flexent/ensemble` (`packages/ensemble`): YAML-driven process manager for local development.
- `@flexent/eslint-config` (`packages/eslint-config`): Flexent ESLint config, including the `flexent/module-kind` rule and `restrictImports()` that enforce the methodology.
- `@flexent/eslint-config-vue` (`packages/eslint-config-vue`): `vueConfigs` for `.vue` files, composed after `sharedConfigs`.
- `@flexent/http-proxy` (`packages/http-proxy`): Modular HTTP/HTTPS proxy components with routing and SSL bumping.
- `@flexent/http-router` (`packages/http-router`): Decorator-based routing for HTTP servers.
- `@flexent/http-server` (`packages/http-server`): Idiomatic HTTP server API.
- `@flexent/init-decorator` (`packages/init-decorator`): `@init` decorator for `mesh-ioc`.
- `@flexent/jwt` (`packages/jwt`): JWT signing and verification service.
- `@flexent/logger` (`packages/logger`): Logger API with pluggable formatting and transports.
- `@flexent/methodology` (`packages/methodology`): Code guidelines for people and agents: always-on rules, general, backend and frontend skills, and the `flexent-methodology` installer.
- `@flexent/metrics` (`packages/metrics`): Metrics collection API.
- `@flexent/pathmatcher` (`packages/pathmatcher`): Pathname matching utilities.
- `@flexent/pointer` (`packages/pointer`): Object get/set via JSON Pointer and dot notation.
- `@flexent/protocomm` (`packages/protocomm`): Transport-agnostic, bi-directional JSON messaging.
- `@flexent/protocomm-http` (`packages/protocomm-http`): HTTP handler for Protocomm protocols.
- `@flexent/protocomm-ws` (`packages/protocomm-ws`): WebSocket handler for Protocomm protocols.
- `@flexent/repo-tools` (`packages/repo-tools`): Workspace release scripts: version bumps and publish lists.
- `@flexent/stack-backend` (`packages/stack-backend`): Default backend stack setup.
- `@flexent/stack-cli` (`packages/stack-cli`): Commander entry point and CLI mesh.
- `@flexent/stack-frontend` (`packages/stack-frontend`): Vue composition, keyed loading and editable drafts.
- `@flexent/stack-vue` (`packages/stack-vue`): Default Vue stack setup.
- `@flexent/ws-proxy` (`packages/ws-proxy`): Transparent WebSocket upgrade relay for Node.js HTTP servers.

### Package-specific rules

- `@flexent/errors`: Keep class hierarchies simple and understandable.
- `@flexent/eslint-config`: Keep the existing rule groups. A new rule goes in only when it enforces a methodology guideline, and then into `rules/` with a matching entry in `packages/methodology/skills/flexent/references/style.md`.
- `@flexent/http-proxy`: Keep proxy components modular and transport-focused; prefer hooks over baked-in application logic.
- `@flexent/http-router`: Keep decorators aligned with standard HTTP methods and routing conventions.
- `@flexent/http-server`: Keep server integration clean with the DI container.
- `@flexent/logger`: Keep logger transports and formatters easily pluggable.
- `@flexent/methodology`: `AGENTS.md` is the source of the always-on rules. After editing it, run `npm run rules -w @flexent/methodology` to regenerate `rules/flexent.mdc`. Keep it short; depth goes into `skills/flexent/references/`.
- `@flexent/metrics`: Design API to fit common observability patterns.
- `@flexent/pathmatcher`: Keep matching logic highly optimized and tested.
- `@flexent/pointer`: Keep pointer logic highly optimized and tested.
- `@flexent/protocomm`: Do not assume any specific transport layer.
- `@flexent/protocomm`: Keep protocol logic highly optimized and tested.
- `@flexent/ws-proxy`: Keep relay logic highly optimized and tested.

### Completion checklist

- [ ] Change scope is limited to the intended packages.
- [ ] `npm run lint`, `npm run compile:ts` and the tests of touched packages pass.
- [ ] Export surfaces remain explicit and stable.
- [ ] Package-specific rules for touched packages are satisfied.

### House rules

- Don't test in a browser unless asked. Code, tests, lint and reading the source are enough.
- Always lead with a joke when providing updates. It has to be funny.
