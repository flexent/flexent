<!-- flexent-methodology:begin -->
# Flexent methodology

Flexent projects use these conventions for TypeScript, Vue and mesh-ioc.
Follow project-specific rules first. Within their scope, microconventions take
precedence over general rules. Before adding code, check what belongs in that
file, directory and package. If the convention needs to change, explain why
and change the convention itself.
The `flexent` skill explains the conventions and includes a structure checker.

## Objects and modules

- Keep state in fields. Inject collaborators through the container.
  Method arguments hold the values a caller chooses for that call.
  Read configuration through an injected dependency.
- Keep a class's internal steps private, even when they do not read `this`.
  Put operations on an entity, record or file format with the class that owns it.
  Value types and generic utilities can have function modules.
- By default, put each class in its own `PascalCase.ts` module.
  Group application errors in a dedicated errors package in an npm workspaces
  monorepo, or in `src/main/errors/` in a simpler app. Give each error class
  its own file and re-export the classes from a sorted `index.ts`.
  Keep top-level functions in separate modules. Group modules by role.
- A class needs state, collaborators or a lifecycle.
  Reserve static members for the named constructors `create` and `decode`.
- Dependencies point from apps toward framework, domain and utility packages.
  Keep domain code independent of UI, transport and storage implementations.
- Name action methods with a verb and an object.
  Use `remove` for collection membership and `delete` for destroying an entity.
  Avoid trailing prepositions such as `pathFor`.
- At the fourth similar call site, usually extract the shared behavior.
  Keep the implementations separate if they change for different reasons.

## Data and contracts

- Give each fact one owner. Store settings in the shape their schema or form
  produces, and declare defaults there once.
- Treat storage, files, clipboard contents and HTTP input as `unknown`.
  Decode at the boundary. Move repeated checks on the shape of the data into
  its producer. Check mutable conditions at the time of the operation.
- Declare application contracts as named interfaces with explicit fields and
  literal schemas. Use enums for fixed values. Simple `interface … extends`
  is the supported way to compose contracts. Keep unions (including
  discriminated unions), intersections, mapped types and conditional types
  out of the application domain.
- Use `catch (error: any)`. When reporting a failure, give the logger an
  operation-specific message and `{ error }`. When recovery depends on what
  failed, check `error?.name`, `error?.code` or `error?.status`.
  Use `catch {}` when the thrown value is unused.

## Lifetimes and Vue

- When three or more classes share state for one request, connection, session
  or process, a child mesh is the usual choice. Register it with `mesh.scope()`
  and create it through an injected `@scope()` provider. Use `mesh.connect()`
  for a single owned instance that needs dependencies.
- Use the Vue Options API. Keep application state in managers and per-instance
  state in controllers created by a manager. Use classes for logic that would
  otherwise live in a composable.
- Views, layouts and their screen-specific partials can inject managers.
  Shared components use props and events. Keep route views thin by extracting
  a child when a region has a distinct responsibility.
- Sequence actions involving several managers in a coordinating manager.
  Managers call one another explicitly and do not watch one another.
- Lazy-load optional frontend features with expensive dependencies. Use
  `markRaw` for library instances that need to keep their original identity.
- Use block markup with text and interpolations on their own indented lines.
  Use a role-named PascalCase class on layout wrappers and a `span` for text
  that belongs inside a sentence or heading.

## Checks and changes

- Write multi-property object literals across several lines.
- Test public behavior. Keep private methods private when writing tests.
- Fix lint findings. For a long method, look for a step with a distinct job.
  Run `tsc -b`, lint and the tests of each touched package.
- Fix inconsistencies within the change or record them in `TODO.md`.
  Commit only when asked, using Conventional Commits (`type: short summary`).
<!-- flexent-methodology:end -->

## Flexent

Flexent is a frameworkless OOP and IoC toolkit for backend, frontend and CLI apps. Its packages follow the methodology above (`packages/methodology`), and `@flexent/eslint-config` enforces the parts of it that a linter can check.

### Repository rules

- Scope each change to the correct package. Export surfaces stay explicit and stable.
- Don't add external runtime dependencies unless absolutely necessary.
- Keep Markdown concise and scannable, with fenced code blocks that carry language hints.

### Package purposes

- `@flexent/errors` (`packages/errors`): Generic error classes with standardized name, message, and status code.
- `@flexent/ensemble` (`packages/ensemble`): YAML-driven process manager for local development.
- `@flexent/eslint-config` (`packages/eslint-config`): Flexent ESLint config, including the `flexent/module-kind` rule and `restrictImports()` that enforce the methodology.
- `@flexent/eslint-config-vue` (`packages/eslint-config-vue`): `vueRules` for `.vue` files, merged with shared rules as `{ ...sharedRules, ...vueRules }`.
- `@flexent/http-proxy` (`packages/http-proxy`): Modular HTTP/HTTPS proxy components with routing and SSL bumping.
- `@flexent/http-router` (`packages/http-router`): Decorator-based routing for HTTP servers.
- `@flexent/http-server` (`packages/http-server`): Idiomatic HTTP server API.
- `@flexent/init-decorator` (`packages/init-decorator`): `@init` decorator for `mesh-ioc`.
- `@flexent/jwt` (`packages/jwt`): JWT signing and verification service.
- `@flexent/logger` (`packages/logger`): Logger API with pluggable formatting and transports.
- `@flexent/methodology` (`packages/methodology`): Code guidelines for people and agents: always-on rules, the `flexent` Agent Skill, and the `flexent-methodology` installer.
- `@flexent/metrics` (`packages/metrics`): Metrics collection API.
- `@flexent/pathmatcher` (`packages/pathmatcher`): Pathname matching utilities.
- `@flexent/pointer` (`packages/pointer`): Object get/set via JSON Pointer and dot notation.
- `@flexent/protocomm` (`packages/protocomm`): Transport-agnostic, bi-directional JSON messaging.
- `@flexent/protocomm-http` (`packages/protocomm-http`): HTTP handler for Protocomm protocols.
- `@flexent/protocomm-ws` (`packages/protocomm-ws`): WebSocket handler for Protocomm protocols.
- `@flexent/repo-tools` (`packages/repo-tools`): Workspace release scripts: version bumps and publish lists.
- `@flexent/stack-backend` (`packages/stack-backend`): Default backend stack setup.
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
