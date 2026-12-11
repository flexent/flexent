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
- Follow the [package scripts](../.agents/skills/flexent/references/scripts.md) and [util package conventions](../.agents/skills/flexent/references/util.md).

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
- Use aliases for two keys that resolve to one instance. Connect an owned instance with constructor inputs. Create a child mesh for shared per-request, connection or session state. Follow the [IoC examples](../.agents/skills/flexent/references/ioc.md).
- Treat files, network input, storage and clipboard data as `unknown`. Decode once at the boundary. Define defaults in the schema or form. Check mutable conditions at the time of the operation.
- Write explicit fields on named interfaces. Use string literal unions or enums for fixed string choices and simple interface extension for specialization.
- Keep `Pick`, `Omit`, `Parameters`, `ReturnType`, mapped types, conditional types, intersections and unions of different value shapes out of application code. Keep type manipulation inside specialized libraries that implement generic APIs.
- Preserve optional fields end to end. Declare absent fields with `?`. Use `T | null` or `T | undefined` when a value can be absent, including a union of string literals.
- Use `catch (error: any)` or `catch {}`. Log an operation-specific message with `{ error }`. Branch on `error?.name`, `error?.code` or `error?.status` only when recovery differs.

## Package microconventions

- A [protocol package](../.agents/skills/flexent/references/protocol.md) contains only schema pairs, domain pairs, `protocol.ts` and a barrel. Write method and event envelopes inline.
- An [error package](../.agents/skills/flexent/references/errors.md) contains one named error subclass per file and a sorted barrel.
- Apply the [backend skill](../.agents/skills/flexent-backend/SKILL.md) when changing server code. Register every domain implementation in the HTTP request or WebSocket connection scope.
- Apply the [frontend skill](../.agents/skills/flexent-frontend/SKILL.md) when changing Vue code. Keep managers app-scoped and controllers per instance. Use plain JavaScript Options API components.

## Change checks

- Split long methods at a step with a distinct job. Split long classes, files and components at a responsibility boundary. Wrap lines at 120 columns.
- Simplify compound checks. Remove guards already guaranteed by the decoder or caller contract. Extract at the fourth similar call site when callers change together.
- Write multi-property object literals over several lines. Follow the [code and lint conventions](../.agents/skills/flexent/references/style.md).
- Test public behavior. Run `tsc -b`, lint and the tests of each touched package. Fix drift within scope or record it in `TODO.md`.
- Commit only when asked. Use Conventional Commits (`type: short summary`).
<!-- flexent-methodology:end -->
