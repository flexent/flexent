## Server directory structure

This example pairs an order protocol with a server that exposes it over HTTP and WebSocket.
The [backend skill](../../flexent-backend/SKILL.md) describes service roles and binding lifetimes.

```text
packages/
    proto/
        src/
            main/
                schema/
                    Order.ts
                    OrderInfo.ts
                    OrderItem.ts
                domains/
                    OrderDomain.ts
                protocol.ts
                index.ts
    server/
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
                    OrderRouter.ts
                ws/
                    WsScope.ts
                    WsServer.ts
                    WsHandler.ts
                    WsEventSubscriptions.ts
                domains/
                    OrderDomainImpl.ts
                services/
                    SessionService.ts
                    orders/
                        OrderService.ts
                storage/
                    AuthSessionStorage.ts
                    OrderStorage.ts
                remotes/
                    billing/
                        BillingRemote.ts
                        types/
                            BillingRequest.ts
                            BillingInvoice.ts
                events/
                    AppEvents.ts
                    ApiProtocolEvents.ts
            test/
                Events.test.ts
                OrderService.test.ts
                PeerScope.test.ts
                TestRuntime.ts
                TestWorld.ts
                domains/
                    OrderDomain.test.ts
```

- [Backend tests](../../flexent-backend/references/test.md) use a fresh runtime per case. `TestWorld` owns database fixtures.
- The [protocol domain](protocol.md) declares `closeOrder` and `orderUpdated`. Both transports bind
  `OrderDomainImpl` in `PeerScope`. It checks authorization before calling `OrderService`.
- [OrderService](../../flexent-backend/references/orders.md) coordinates storage and event publication.
  [BillingRemote](../../flexent-backend/references/remotes.md) owns billing requests.
- The [app](../../flexent-backend/references/app.md) uses `PostgresService` from `@flexent/db-postgres` and
  binds [AppEvents](../../flexent-backend/references/events.md) to the PostgreSQL producer and consumer.
  Only the API needs `ApiProtocolEvents`. It wraps the dispatcher’s `OrderInfo` as `{ order }` for `Order.orderUpdated`.
- In a multi-service layout the API can live in `backend/api/`. If a worker also uses `OrderStorage`, that class
  belongs in `backend/shared/src/main/storage/`. A worker that blocks on Redis commands can keep its own
  [BlockingRedisPool](../../flexent-backend/references/db.md) in `src/main/db/`.
