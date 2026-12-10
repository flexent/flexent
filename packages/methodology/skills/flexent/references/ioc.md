# IoC

Every Flexent app is wired by mesh-ioc. A `Mesh` is a container: a map from service keys to bindings, plus the instances it has created from them. `App.ts` builds the app mesh, and a test builds its own mesh with fakes.

## Service keys

- **A key is a string, and a class used as a key stands for its name.** `OrderStorage` and `'OrderStorage'` are the same key. Two classes with the same name collide in one mesh, so keep bound class names unique.
- **An interface can't be a key,** because it doesn't exist at runtime. When callers need a contract with several implementations, make it an abstract class and bind implementations to it: `mesh.service(Mailer, SmtpMailer)`.
- **Don't split a class into an abstract contract and its only implementation.** Bind the concrete class to itself. Add the abstract class when a second implementation (or a fake that must replace it) appears.
- **Prefer class keys.** A string key (`@dep({ key: 'apiUrl' })`) is for a value with no class of its own.

## Bindings

| Binding | Call | Resolves to | Use it for |
|---------|------|-------------|------------|
| Service | `mesh.service(OrderStorage)`, `mesh.service(Mailer, SmtpMailer)` | one instance per binding, created on first resolve | services constructed by the mesh |
| Constant | `mesh.constant(ImportSource, source)` | the bound value, subject to mesh middleware | inputs the container can't construct |
| Alias | `mesh.alias(EventProducer, PostgresEventProducer)` | whatever the other key resolves to: the same instance | one instance under two keys |
| Scope | `mesh.scope(ImportScope)` | a provider that creates child meshes | see [Scopes](#scopes) |

### Services

- **A service has a constructor with no arguments.** Its state lives in its fields and its collaborators come from `@dep()`. A class that needs constructor arguments isn't a service: it's an entity or a connected instance, created with `new`.
- **One instance per service binding.** A service is created on first resolve and cached in the mesh that holds its binding. Bound in the app mesh, it's an app singleton. Bound in a scope, there's one per scope instance.
- **Dependencies resolve on first access.** In a cycle, defer that access until
  both constructors have returned. An explicit key such as `@dep({ key: 'OrderService' })`
  avoids relying on inferred metadata for the key. Also check for a runtime
  import cycle when the compiler emits decorator metadata.
- **For mesh-created services, the mesh is available during construction,** so `@dep()` fields work there. Keep constructors light anyway: no I/O, no awaiting.

### Constants

Bind a constant for something the container can't construct:

- the per-instance inputs of a scope, bound right after creating it (`scope.constant(HttpContext, ctx)`);
- values built outside the container: decoded config, an SDK client, process arguments;
- fixtures in a test mesh.

Use a class key for a constant when callers inject that class. Use a service
binding when the mesh should construct and own the instance.

### Aliases

An alias redirects one key to another in the same mesh, so both resolve to one instance. For example:

- **One implementation answers to two keys.** `mesh.service(PostgresEventProducer)` plus `mesh.alias(EventProducer, PostgresEventProducer)` lets callers depend on either, and both get the same instance. Binding `mesh.service(EventProducer, PostgresEventProducer)` as well as `PostgresEventProducer` would create two.
- **A test replaces a service with a fake it wants to inspect.** `mesh.service(FakeMailer)` plus `mesh.alias(Mailer, FakeMailer)`: the code under test gets the fake through `Mailer`, and the test resolves `FakeMailer` to read what it recorded.

## Injecting

| Runtime | Syntax | Why |
|---------|--------|-----|
| Node (backends, CLIs) | `@dep() private storage!: OrderStorage;` | `emitDecoratorMetadata` lets the key be inferred from the field type, so the type must be a class |
| Vite apps | `private storage = dependency(this, OrderStorage);` | esbuild doesn't emit decorator metadata, so the key is passed explicitly. The result is a lazy proxy. |

Either way, the instance must belong to a mesh: created by it, or attached with `mesh.connect`. Reading a dependency on an unattached instance throws.

- **Every mesh binds itself as `Mesh`.** `@dep() private mesh!: Mesh` is the mesh the instance lives in. A service uses it to `connect` instances it creates, never to `resolve` its own collaborators: those are `@dep()` fields. `resolve` belongs to composition roots and scope creators.
- **Middleware** (`mesh.use(fn)`) transforms every instance as it's attached, parent middleware included. `BaseApp` uses it to make frontend instances reactive. Apps rarely need their own.

## Connected instances

An owner creates a plain instance with `new`, connects it so its `@dep()` fields resolve from the owner's mesh, and keeps it:

```ts
export class ExportJobManager {

    @dep() private mesh!: Mesh;

    private jobs = new Map<string, ExportJob>();

    createJob(jobId: string) {
        const job = this.mesh.connect(new ExportJob(jobId));
        this.jobs.set(jobId, job);
        return job;
    }

    async cancelJob(jobId: string) { … }

}
```

The owner handles creation, storage and teardown. `mesh.connect` also attaches one instance to an existing scope (`scope.connect(job)`). On the frontend, controllers work the same way (see [Controllers](./frontend.md#controllers)).

## Scopes

Every mesh is a scope. The app mesh is the composition root, and a child mesh holds the services of one instance with its own lifecycle. Choose a child mesh when several services need the same per-instance bindings.

### Connect or scope?

- **One instance that needs `@dep()` and has an owner:** `mesh.connect`.
- **Three or more classes sharing state for one lifecycle:** usually create a
  child mesh. For example, bind the current import once for its reader,
  validator and writer. If only the reader needs that state, keep it there.
- **One or two classes with per-instance state:** a plain object, or a field on their owner.

Create the scope where its lifetime begins. For example, an HTTP server creates
one for a request, and a process pool creates one for a worker. That owner is
also responsible for teardown.

### Writing a scope

A scope is a class that extends `Mesh`, takes the parent mesh, and binds only the scoped services. It lives next to the unit it scopes (`imports/ImportScope.ts`).

```ts
export class ImportScope extends Mesh {

    constructor(parent: Mesh) {
        super('Import', parent);
        this.service(ImportReader);
        this.service(ImportValidator);
        this.service(ImportRun);
    }

}
```

Register it in the composition root, and inject the provider into whoever creates it:

```ts
// App.ts
this.mesh.scope(ImportScope);

// ImportManager.ts
@scope(ImportScope) private createImportScope!: ScopeProvider<ImportScope>;

async startImport(source: ImportSource) {
    const scope = this.createImportScope();
    scope.constant(ImportSource, source);
    const run = scope.resolve(ImportRun);
    await run.start();
    return run;
}
```

- When the app supplies a custom scope factory, forward its parent argument
  if callers can choose a parent. Inject the same key used for registration.
- The provider takes an optional parent (`this.createImportScope(parentMesh)`). Without one, the scope's parent is the mesh that holds the registration.
- Bind per-instance inputs as constants right after creating the scope and before resolving anything (`scope.constant(HttpContext, ctx)`). Prefer a class key over a string key.
- Scoped services use `@dep()` like any other. Dependencies point outward only: a scoped service may depend on app services, and an app service never depends on a scoped one.
- The creator owns the scope's root object and its teardown. Scopes have no implicit dispose: stop the root object (`run.stop()`) and drop the reference.
- A scope may act as a facade: `this.connect(this)` in the constructor plus `@dep()` fields (`scope.reader`, `scope.run`). Use it when callers need several scoped services at once.

### Smells

- An app-scoped service holding `Map<id, State>` can indicate a missing scope when three or more collaborators share each entry’s lifetime. When one service owns the map, the map is fine.
- `new XScope(this.mesh)` from an injected `Mesh` bypasses the composition root. Use `@scope()`.
- If children take their parent only to reach the same per-instance services,
  apply the scope criteria above. Bind those services where the lifetime begins.
