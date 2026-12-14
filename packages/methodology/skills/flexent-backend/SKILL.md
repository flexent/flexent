---
name: flexent-backend
description: Flexent service conventions for HTTP and WebSocket peers, Protocomm domains, databases, storage, remotes, replicated events and service tests.
---

## Directory structure

The same tree applies to a single service in `packages/server/` and each service in `backend/<service>/`.
Only `App.ts` and optional `PeerScope.ts` belong directly in `src/main/`. The service entry point
`src/bin/run.ts` compiles to `out/bin/run.js`. Each service includes only the roles and transports it uses.

```text
src/
    bin/
        run.ts
    main/
        App.ts
        PeerScope.ts
        auth/
            AuthContext.ts
            Authorization.ts
        http/
            HttpScope.ts
            MainHttpHandler.ts
            HttpAuthHandler.ts
            ApiProtocolImpl.ts
            HttpApiProtocolHandler.ts
            FooRouter.ts
        ws/
            WsScope.ts
            WsServer.ts
            WsHandler.ts
            WsEventSubscriptions.ts
        domains/
            FooDomainImpl.ts
        events/
            AppEvents.ts
            ApiProtocolEvents.ts
        db/
            BlockingRedisPool.ts
        storage/
            FooStorage.ts
        remotes/
            foo/
                FooRemote.ts
                types/
                    FooRequest.ts
                    FooResponse.ts
        services/
            FooService.ts
            <category>/
                BarService.ts
    test/
        TestRuntime.ts
        TestWorld.ts
        FooService.test.ts
        domains/
            FooDomain.test.ts
```

- Keep `src/main/domains/` flat. Every file must be a `FooDomainImpl.ts`. Put the interface in the protocol workspace.
- Put each remote in its own `src/main/remotes/<foo>/` directory. Keep types private to a third-party API in its `types/`.
- Place business services directly in `src/main/services/` or group related services one category deep.
- Move code used by multiple services to `backend/shared/src/main/` under the same role. Export it from that library’s `index.ts`.
- Follow the [workspace layout](../flexent/references/directory-structure.md) and [order example](../flexent/references/backend.md).

## File examples

- Read the example for the file you are changing. The examples share the [order contract](../flexent/references/protocol.md).
- [Protocomm CRUD domain, queries, update specs and events](references/crud.md)
- [TestRuntime, fixtures, database setup and per-test hooks](references/test.md)
- [Service launcher, App and PeerScope](references/app.md)
- [AuthContext, Authorization, HTTP scope, chain, protocol and router](references/http.md)
- [WebSocket server, scope, handler and selective subscriptions](references/ws.md)
- [Database services, shared Redis commands and dedicated blocking clients](references/db.md)
- [Domain implementation, business service, storage and service test](references/orders.md)
- [Event dispatcher, application listeners and selective Protocomm delivery](references/events.md)
- [Remote client, request and decoded response](references/remotes.md)

## Application

- Build the backend with `@flexent/stack-backend`. Register app-scoped collaborators in `src/main/App.ts`.
- Keep bindings and lifecycle sequencing in `App`. Start dependencies before their consumers. Stop accepting work, drain clients and release resources in reverse dependency order.
- Give each app-scoped service one business responsibility. Spell out its public contract. Inject storage, remotes and the application dispatcher.
- Import `MongoService`, `PostgresService` or `RedisService` from the matching `@flexent/db-*` package. Put app-specific extensions and pools in `db/`. Open clients and pools once per app and close them after their consumers stop.
- Use `RedisService.client` for commands and publication. Reserve a separate Redis connection for each subscription. Add `BlockingRedisPool` only for blocking waits.
- Put queries and row mapping in `storage/`.
- Keep persistence in `storage/FooStorage.ts`. A storage class translates between database rows or files and application models. Decode reads at this boundary.
- Let `FooRemote` own request construction, response decoding and transport failures for one external system.

## Peers and domains

- In `http/HttpScope.ts`, bind request-specific handlers and the peer’s services. Override the stack’s `App.createHttpScope()` to return a fresh scope per request.
- In `http/MainHttpHandler.ts`, compose the HTTP chain. Route protocol calls through `HttpApiProtocolHandler`. Keep custom routers in `http/`.
- In `ws/WsServer.ts`, attach to the started HTTP server. Create a fresh `WsScope` on connection, bind the socket and upgrade request, then resolve the handler.
- If HTTP and WebSocket share peer services, put their common bindings in `PeerScope`. Derive both concrete scopes from it. Each peer still gets its own instances.
- Put only a named `FooDomainImpl implements FooDomain` class in each `domains/FooDomainImpl.ts`. Import the [contract](../flexent/references/protocol.md). Make internal steps private methods. Keep reusable types and constants with their owners outside this directory.
- Use inline envelopes around [entities and specs](references/crud.md) for domain calls and events.
- Bind each domain implementation in `PeerScope`, `HttpScope` or `WsScope`. Inject app-scoped business services from those peers.
- In `auth/AuthContext.ts`, keep the authenticated principal for one peer. In `auth/Authorization.ts`, check the action and resource. Require authorization before every protected operation.

## Event delivery

- Import the payload schema from the [owning protocol](../flexent/references/protocol.md), including for
  events exchanged only between replicas. Keep event registration and routing in the backend.
- Export the [event catalog](references/events.md) and `AppEvents` in `src/main/events/AppEvents.ts`.
  Extend `EventDispatcher<typeof eventCatalog>` and assign `readonly catalog = eventCatalog`.
- Register `AppEvents` with `mesh.service(AppEvents)` in [App.ts](references/app.md).
- Bind `EventProducer` and `EventConsumer` to the concrete pair from `@flexent/event-dispatcher/postgres` or `@flexent/event-dispatcher/redis`. Configure `EVENTS_CHANNEL` for that deployment.
- For local delivery, alias both keys to one `InMemoryEventTransport`. See [all three bindings](references/app.md).
- Publish after the write commits. Start one subscription per receiving process and channel. Publish-only processes need no subscription.
- Attach application listeners with `subscribe` or `subscribeAll`. Pass the owner as the nanoevent group and call `removeAll(this)` when the owner stops. Stop the dispatcher before closing database clients.
- Add `events/ApiProtocolEvents.ts` only for Protocomm forwarding. Route selected events to a local RPC bus. Keep worker listeners independent.
- For [selective WebSocket delivery](references/ws.md), check current authorization and the connection’s domain, event and resource selections in `acceptsEvent()`. Clear subscriptions on disconnect.

## Verify

- Use [per-test setup and teardown](references/test.md). Create a fresh app and peer for each case.
  Start only the dependencies the test exercises. Use `NODE_ENV=test` and let `App.start()` load the environment.
- Test two peers sharing an app mesh. Assert distinct domain and auth instances, shared app services and delivery only to authorized subscribers.
- Apply the [IoC examples](../flexent/references/ioc.md) when registering aliases and scope providers.
