<!-- flexent-methodology:begin -->
## Flexent methodology

These conventions apply to all work in the repository. The task determines which parts of the project are in scope.
Project rules take precedence. Within a package or directory, its local conventions take precedence over general rules.

## Workspaces

- Flexent repositories use npm workspaces. The private root declares each workspace once and owns the single lockfile.
- Each package has a scoped npm name and explicit exports. Each distinct protocol has its own workspace.
- Protocols own contracts exchanged across applications, processes and replicas. Define domain entities
  and create, update and query specs there. Reuse their schemas across transports. Add an `EntityInfo`
  projection only when a list, query or event needs a smaller representation.
- Apps depend on framework, domain and utility packages. Domain models are independent of transport, persistence and UI.
- Each executable composes its services through mesh-ioc in `src/main/App.ts`. A library may own a mesh and receive
  shared services from its consumer.
- Project extensions follow the same ownership, layering and naming conventions.

## Directory structure

The [workspace examples](../.agents/skills/flexent/references/directory-structure.md) illustrate where code belongs.
Libraries live under `packages/`. Multiple services use `backend/<service>/` and multiple Vue apps use
`frontend/<app>/`. The two groups are independent. For example, one server in `packages/server/` can serve
two apps under `frontend/`.

Every workspace has the same source layout. Unused directories are omitted.

```text
<workspace>/
    package.json
    src/
        bin/
        main/
        test/
```

- `src/bin/` contains thin executable launchers. The [package scripts](../.agents/skills/flexent/references/scripts.md)
  describe entry points and compiled output.
- `src/main/` contains implementation, including application bindings and lifecycle methods.
  Directory names in the server and Vue conventions below are relative to `src/main/`.
- `src/test/` contains tests, fixtures and test helpers. Protocol tests live in consuming workspaces.
- [Utility modules](../.agents/skills/flexent/references/util.md) are isomorphic. Commander apps use `@flexent/stack-cli`.

### Server packages

- Services use `@flexent/stack-backend` and follow the [server tree](../.agents/skills/flexent-backend/SKILL.md).
  Only `App.ts` and optional `PeerScope.ts` sit directly in `src/main/`. See the
  [backend testing guide](../.agents/skills/flexent-backend/references/test.md) for per-test setup and database fixtures.
- Peer code lives in `auth/`, `http/`, `ws/` and `domains/`. Only `FooDomainImpl.ts` files belong in `domains/`.
  Each implementation is bound per HTTP request or WebSocket connection.
- Business logic belongs in `services/` or `services/<category>/`, persistence in `storage/` and external clients
  in `remotes/<foo>/`. Keep types private to a third-party client in its `types/` directory.
- Replicated events use [`@flexent/event-dispatcher`](../.agents/skills/flexent-backend/references/events.md).
  The backend registers protocol schemas in its `events/` catalog. An adapter forwards selected events to clients.
- App-scoped clients come from `@flexent/db-mongo`, `@flexent/db-postgres` or `@flexent/db-redis`.
  Application-specific extensions and pools belong in [`src/main/db/`](../.agents/skills/flexent-backend/references/db.md).

### Vue packages

- Vue apps use `@flexent/stack-frontend` and follow the [Vue trees](../.agents/skills/flexent-frontend/SKILL.md).
  Components use plain JavaScript with the Options API.
- App-wide state belongs in `managers/`, per-instance state in `controllers/` and draft sessions in `sessions/`.
- RouterManager apps keep endpoints as `FooView.vue` and parent shells as `FooLayout.vue` under `views/`.
  Screen-local components sit in the same directory as those views.
- ViteSSG apps keep route files in `pages/`. Screen-local components live in that directory’s `partials/`,
  and the router excludes `**/partials/**`.
- Keep related views or pages in one directory while it stays easy to scan, as in `views/foo/FooView.vue`,
  `FooSettingsView.vue` and `FooSummaryView.vue`. Add a second or third level when the file count or the
  subject split calls for it.
- `partials/` exists only under `pages/` in a file-based app. Shared controls belong in `components/shared/`
  and CSS in `stylesheets/`.

## Modules and names

- Every `index.ts` contains only sorted re-exports. Imports, definitions, registration and side effects belong elsewhere.
- Siblings import each other directly. A class module takes the PascalCase name of its one class.
- Internal steps are private methods, even when independent of `this`. Entities and formats own their operations.
- Top-level functions belong in util. A subject-named module in `src/main/helpers/` is a last resort for
  package-specific operations with no class owner.
- Actions use a verb and object, such as `listOrders` or `setTitle`. Getters use nouns and booleans use predicates like
  `isReady`. Avoid dangling prepositions (`pathFor`, `idsOf`) and fragments (`withTitle('Hello')`).
- `remove` ends collection membership and `delete` destroys an entity. Preserve established wire names.

## Objects and contracts

- Each fact has one owner. Fields hold persistent state, arguments express per-call choices and services supply
  collaborators through dependency injection.
- Use [nanoevent](../.agents/skills/flexent/references/conventions.md) for local application events. Pass the owner as the
  subscription group and call `removeAll(this)` on its event sources when the owner stops.
- A class owns state, collaborators or a lifecycle. The only static methods are named constructors `create` and `decode`.
- Registered services have argument-free constructors. Dependencies, including configuration, are injected with
  `@dep()` in Node or `dependency(this, Key)` in Vite.
- [IoC examples](../.agents/skills/flexent/references/ioc.md) cover aliases for one instance under two keys, connected instances
  with constructor inputs and child meshes for shared request, connection or session state.
- Files, network input, storage and clipboard data enter as `unknown`. Decode once at the boundary. Defaults belong
  in the schema or form. Check mutable conditions at the time of the operation.
- Named interfaces declare fields explicitly. Fixed string choices use literal unions or enums.
- `Pick`, `Omit`, `Parameters`, `ReturnType`, mapped types, conditional types, intersections and unions of different
  value shapes are reserved for specialized libraries implementing generic APIs.
- Preserve optionality end to end. Fields that may be absent use `?`. Values that may be absent use `T | null` or
  `T | undefined`, including when `T` is a string literal union.
- Use `catch (error: any)` or `catch {}`. Log an operation-specific message with `{ error }`. Branch on `error?.name`,
  `error?.code` or `error?.status` only when recovery differs.
- A [protocol package](../.agents/skills/flexent/references/protocol.md) contains only schema pairs, domain pairs, `protocol.ts`
  and a barrel. Schemas allow one optional category under `schema/`.
- Declare every field explicitly in each protocol interface and its Airtight schema. Define `Entity` and
  `EntityInfo` independently. Never inherit fields or extract a schema’s property map. Reuse whole schemas
  for nested fields, such as `spec: OrderUpdateSpecSchema.schema`.
- In domains, avoid named `*Request`, `*Response` and `*Event` envelopes. Prefer inline objects such as
  `{ order: Order }` and `Event<{ order: OrderInfo }>`. This lets the protocol add optional fields without
  changing the entity schema or breaking the existing payload shape. In domain interfaces and `DomainDef`,
  put every envelope field on its own line, even a single field. Keep empty envelopes as `{}`.
- Follow the [complete Protocomm CRUD example](../.agents/skills/flexent-backend/references/crud.md). Keep IDs outside `spec`. In updates,
  omitted or `undefined` fields stay unchanged and `null` clears a nullable field.
- An [error package](../.agents/skills/flexent/references/errors.md) has one named error subclass per file and a sorted barrel.

## Change checks

- Split long methods at a distinct step. Split long classes, files and components at a responsibility boundary.
- Simplify compound checks. Remove guards already guaranteed by the decoder or caller contract. Extract at the fourth
  similar call site when callers change together.
- The [code and lint conventions](../.agents/skills/flexent/references/style.md) use a 120-column limit and multiline
  object literals for multiple properties.
- For code changes, test public behavior. Run `tsc -b`, lint and the tests of each touched package.
  Fix drift within scope or record it in `TODO.md`.
- Commit only when asked. Use Conventional Commits (`type: short summary`).
<!-- flexent-methodology:end -->
