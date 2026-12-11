---
name: flexent-backend
description: Structure Flexent backend services, bind request and WebSocket peers, implement Protocomm domains, or connect storage, remotes and replicated events.
---

## Application

- Build the backend with `@flexent/stack-backend`. Put only `App.ts` and the optional `PeerScope.ts` directly in `src/main/`.
- Keep bindings and lifecycle sequencing in `App`. Start dependencies before their consumers. Stop accepting work, drain clients and release resources in reverse dependency order.
- Use `packages/server` for one service. Put independently deployable services under `backend/<service>`. Move genuinely shared backend implementation to `backend/shared`.
- Put a single app-scoped business responsibility in each class in `services/<optional-category>/`. Spell out its public contract. Inject storage, remotes and event producers.
- Keep persistence in `storage/FooStorage.ts`. A storage class translates between database rows or files and application models. Decode reads at this boundary.
- Isolate each external system in `remotes/foo/FooRemote.ts`. Put its named payloads under `remotes/foo/types/FooXxx.ts`. Let the remote own request construction, response decoding and transport failures.

## Peers and domains

- In `http/HttpScope.ts`, bind request-specific handlers and the peer’s services. Override the stack’s `App.createHttpScope()` to return a fresh scope per request.
- In `http/MainHttpHandler.ts`, compose the HTTP chain. Route protocol calls through `HttpApiProtocolHandler`. Keep custom routers in `http/`.
- In `ws/WsServer.ts`, attach to the started HTTP server. Create a fresh `WsScope` on connection, bind the socket and upgrade request, then resolve the handler.
- If HTTP and WebSocket share peer services, put their common bindings in `PeerScope`. Derive both concrete scopes from it. Each peer still gets its own instances.
- Put only a named `FooDomainImpl implements FooDomain` class in each `domains/FooDomainImpl.ts`. Import the [contract](../flexent/references/protocol.md). Make internal steps private methods. Keep reusable types and constants with their owners outside this directory.
- Bind each domain implementation in `PeerScope`, `HttpScope` or `WsScope`. Inject app-scoped business services from those peers.
- In `auth/AuthContext.ts`, keep the authenticated principal for one peer. In `auth/Authorization.ts`, check the action and resource. Require authorization before every protected operation.

Parametricum Store shares its domain bindings between transports.

```ts
export abstract class PeerScope extends Mesh {

    constructor(name: string, parent: Mesh) {
        super(name, parent);
        this.service(StoreDomainImpl);
    }

}
```

## Replicated events

- Define a producer and consumer in `events/`. Bind an implementation at the app root. Spoolkeeper uses PostgreSQL, and A3’s shared backend includes a Redis transport.
- Publish a domain change after the write succeeds. Subscribe each running replica to the transport so peers on every replica can receive the change.
- Decode messages at the consumer. Fan out locally to the protocol event bus. Subscribe and unsubscribe with the owning service’s lifecycle.
- For selective delivery, keep `WsEventSubscriptions` in the connection scope. Match domain, event and resource filters as in A3. Intersect the match with the peer’s current authorization.
- Clear subscriptions and detach listeners on disconnect. Stop the replica’s consumer at app shutdown.

## Verify

- Test two peers sharing an app mesh. Assert distinct domain and auth instances, shared app services and delivery only to authorized subscribers.
- Apply the [IoC examples](../flexent/references/ioc.md) when registering aliases and scope providers.
