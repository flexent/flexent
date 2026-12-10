# Backend

These examples use the Node.js `@flexent/stack-backend` composition root.

## Composition

`App.ts` is the composition root. It binds app-scoped services in its constructor and registers the [scopes](./ioc.md#scopes) the app creates. Services declare dependencies with `@dep()` (see [IoC](./ioc.md) for keys, bindings and injection).

```ts
export class App extends BaseApp {

    constructor() {
        super();
        this.mesh.service(PostgresDb);
        this.mesh.service(OrderStorage);
        this.mesh.service(PostgresEventProducer);
        this.mesh.alias(EventProducer, PostgresEventProducer);
        this.mesh.scope(ImportScope);
    }

}
```

## Contracts

- Apply the [application contract rules](./rules.md#application-contracts) to
  configuration, stored records and protocol payloads. Derive a schema's list
  of allowed enum values from the enum.
- Decode each request body and each row read from storage at its boundary.
- Authenticate the caller in the request-scoped auth context. Authorize each protected operation for its action and resource. Downstream code can rely on a decision that covers that same operation.
- At an HTTP boundary, use the status-bearing `@flexent/errors` classes for
  failures the endpoint needs to communicate. Keep HTTP status decisions in
  the transport layer.

## Protocols

For a protocol shared by a server and client, put the request and response
interfaces and schemas in the protocol package (for example, `@acme/proto`).
Both sides import that contract. Keep server handlers in the server package.
