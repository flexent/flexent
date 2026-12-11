## Service bindings

- Create the app mesh in `App.ts`. Register services by class. A service has an argument-free constructor and one cached instance per binding.
- Use an abstract class as a runtime contract when multiple implementations exist. Use an alias when two keys must resolve to the same instance.
- Bind decoded inputs and externally created resources with `constant`. Prefer class keys. Use an explicit key for values without a class.
- Keep constructors free of I/O. Read injected configuration when starting the service.

Spoolkeeper binds its PostgreSQL event transport in its server composition root.

```ts
this.mesh.service(PostgresEventProducer);
this.mesh.alias(EventProducer, PostgresEventProducer);
this.mesh.scope(WsScope);
```

## Injection and connection

- Inject Node services through a decorated field. Import the class as a runtime value when using decorator metadata.
- Inject frontend services with `dependency(this, Key)`. Vite needs an explicit runtime key.
- Use `mesh.connect` for an instance with caller-supplied identity. Use the returned instance so frontend callers receive its reactive wrapper.
- Resolve services at composition and scope boundaries. Declare a service’s own collaborators as fields.

```ts
// Spoolkeeper server
@dep() private eventConsumer!: EventConsumer;

// Spoolkeeper TransactionController
private api = dependency(this, ApiManager);

// Nightshade CanvasController
createObjectController(objectId: string) {
    return this.mesh.connect(new CanvasObjectController(objectId));
}
```

## Child meshes

- Bind shared resources in the mesh that owns their lifetime. A library instance can create a child mesh for its local services and resolve shared dependencies from the parent. The owner of each shared service manages its startup and teardown.
- Use a child mesh when three or more collaborators share one lifetime. Connect a single owned instance to its existing mesh.
- Register a scope with `mesh.scope(WsScope)`. Inject its provider using the same key. Forward the parent when supplying a scope factory.
- Bind per-instance inputs before resolving the first handler. Stop scoped subscriptions and release the child when its owner closes.
- A child can depend on parent services. An app service may create a child through a provider. Keep child services out of app-scoped dependency fields.

Spoolkeeper creates one child per accepted WebSocket connection.

```ts
@scope(WsScope) private createWsScope!: ScopeProvider<WsScope>;

private onConnection(ws: WebSocket, req: IncomingMessage) {
    const peer = this.createWsScope();
    peer.constant(WebSocket, ws);
    peer.constant(IncomingMessage, req);
    peer.resolve(WsHandler).init(new URL(req.url || '/', 'http://localhost').pathname);
}
```
