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
