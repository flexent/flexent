## Server composition

- Bind app-scoped services in the executable. Start dependencies before the services that use them. Stop them in reverse order.
- Use one [session resolver](http.md) for HTTP requests and WebSocket upgrades.
- This example uses `@shop/proto` for the [order contract](../../flexent/references/protocol.md).
- Select an [event transport](events.md) at composition time. Omit unused transports, stores and remote clients.

### `src/bin/run.ts`

- Start the compiled launcher with `node out/bin/run.js`. Keep the same path in package scripts and Ensemble.

```ts
import { App } from '../main/App.js';

await new App().run();
```

### `src/main/App.ts`

```ts
import { PostgresService } from '@flexent/db-postgres';
import { EventConsumer, EventProducer } from '@flexent/event-dispatcher';
import { PostgresEventConsumer, PostgresEventProducer } from '@flexent/event-dispatcher/postgres';
import { BaseApp } from '@flexent/stack-backend';
import { dep } from 'mesh-ioc';

import { ApiProtocolEvents } from './events/ApiProtocolEvents.js';
import { AppEvents } from './events/AppEvents.js';
import { HttpScope } from './http/HttpScope.js';
import { BillingRemote } from './remotes/billing/BillingRemote.js';
import { OrderService } from './services/orders/OrderService.js';
import { SessionService } from './services/SessionService.js';
import { AuthSessionStorage } from './storage/AuthSessionStorage.js';
import { OrderStorage } from './storage/OrderStorage.js';
import { WsScope } from './ws/WsScope.js';
import { WsServer } from './ws/WsServer.js';

export class App extends BaseApp {

    @dep() private pg!: PostgresService;
    @dep() private events!: AppEvents;
    @dep() private routes!: ApiProtocolEvents;
    @dep() private ws!: WsServer;

    constructor() {
        super();
        this.mesh.service(PostgresService);
        this.mesh.service(EventProducer, PostgresEventProducer);
        this.mesh.service(EventConsumer, PostgresEventConsumer);
        this.mesh.service(AppEvents);
        this.mesh.service(ApiProtocolEvents);
        this.mesh.service(AuthSessionStorage);
        this.mesh.service(SessionService);
        this.mesh.service(OrderStorage);
        this.mesh.service(OrderService);
        this.mesh.service(BillingRemote);
        this.mesh.service(WsServer);
        this.mesh.scope(WsScope);
    }

    override createHttpScope() {
        return new HttpScope(this.mesh);
    }

    override async start() {
        await super.start();
        await this.pg.start();
        this.routes.start();
        await this.events.start();
        await this.httpServer.start();
        this.ws.start();
    }

    override async stop() {
        await this.ws.stop();
        await this.httpServer.stop();
        await this.events.stop();
        this.routes.stop();
        await this.pg.stop();
        await super.stop();
    }

}
```

- The [PostgreSQL event pair](events.md) uses the same [PostgresService](db.md) as storage. Each listener holds one connection until shutdown.
- Keep the [event definitions and listeners](events.md) unchanged when switching transports. Bind only the selected transport in each executable.

### `src/main/PeerScope.ts`

- Share the binding declarations across [HTTP](http.md) and [WebSocket](ws.md). Each new peer constructs its own mesh.
- If the service has one transport, put these bindings in its scope and omit `PeerScope.ts`.

```ts
import { Mesh } from 'mesh-ioc';

import { AuthContext } from './auth/AuthContext.js';
import { Authorization } from './auth/Authorization.js';
import { OrderDomainImpl } from './domains/OrderDomainImpl.js';
import { ApiProtocolImpl } from './http/ApiProtocolImpl.js';

export abstract class PeerScope extends Mesh {

    constructor(name: string, parent: Mesh) {
        super(name, parent);
        this.service(AuthContext);
        this.service(Authorization);
        this.service(OrderDomainImpl);
        this.service(ApiProtocolImpl);
    }

}
```

### `src/test/PeerScope.test.ts`

- Test ownership without opening ports or connecting to databases.

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { App } from '../main/App.js';
import { AuthContext } from '../main/auth/AuthContext.js';
import { OrderDomainImpl } from '../main/domains/OrderDomainImpl.js';
import { OrderService } from '../main/services/orders/OrderService.js';
import { WsScope } from '../main/ws/WsScope.js';

test('peers share the order service and own their identities and domains', () => {
    const app = new App();
    const http = app.createHttpScope();
    const ws = new WsScope(app.mesh);
    assert.notEqual(http.resolve(AuthContext), ws.resolve(AuthContext));
    assert.notEqual(http.resolve(OrderDomainImpl), ws.resolve(OrderDomainImpl));
    assert.equal(http.resolve(OrderService), ws.resolve(OrderService));
});
```

### `backend/shared/src/main/index.ts`

- When two services share a catalog, move `AppEvents.ts` and its event schemas to `backend/shared/src/main/events/`.
- Keep `ApiProtocolEvents.ts` in the API service. Register the producer and consumer in each executable.

```ts
export * from './events/AppEvents.js';
export * from './events/OrderChangedEvent.js';
```

## Redis alternative

- Import `RedisService` from `@flexent/db-redis` and both event classes from `@flexent/event-dispatcher/redis`.
- Start [RedisService](db.md) before the dispatcher and stop it afterwards. Keep PostgreSQL if storage uses it.
- Replace both PostgreSQL event bindings. Set `REDIS_URL` and `EVENTS_CHANNEL` through the application's configuration.

```ts
this.mesh.service(RedisService);
this.mesh.service(EventProducer, RedisEventProducer);
this.mesh.service(EventConsumer, RedisEventConsumer);
```

## In-memory alternative

- Import all three classes from `@flexent/event-dispatcher`. Both aliases must resolve to one instance. This mode needs no database or channel setting.

```ts
this.mesh.service(InMemoryEventTransport);
this.mesh.alias(EventProducer, InMemoryEventTransport);
this.mesh.alias(EventConsumer, InMemoryEventTransport);
```
