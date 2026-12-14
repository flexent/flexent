## Application events

- Register event names in the backend catalog. Import payload schemas from the owning protocol.
  Several events can use the same schema. This catalog carries the compact order summary between replicas.
- The dispatcher infers the payload type and calls the schema's `decode` before sending and after receiving.
  It accepts any schema with a typed `decode(value: unknown)` method.
- Services that share a catalog can keep it in `backend/shared/src/main/events/`.

### `src/main/events/AppEvents.ts`

- Let TypeScript infer the catalog keys and schema types. Assign the same catalog to the instance for runtime decoding.
- Keep client routing in a separate subscriber. The catalog contains only backend event names and schemas.

```ts
import { EventDispatcher } from '@flexent/event-dispatcher';
import { OrderInfoSchema } from '@shop/proto';

export const eventCatalog = {
    orderChanged: OrderInfoSchema,
};

export class AppEvents extends EventDispatcher<typeof eventCatalog> {

    readonly catalog = eventCatalog;

}
```

## Choose a transport

- Use the [bindings in App.ts](app.md). Register one producer and one consumer alongside `AppEvents`.
- For PostgreSQL, import `PostgresEventProducer` and `PostgresEventConsumer` from `@flexent/event-dispatcher/postgres`. They inject [PostgresService](db.md). Reserve pool capacity for one listener alongside ordinary queries.
- For Redis, import `RedisEventProducer` and `RedisEventConsumer` from `@flexent/event-dispatcher/redis`. They inject [RedisService](db.md). Publish through the command client and subscribe on a dedicated connection.
- Set `EVENTS_CHANNEL` to the same value on participating replicas. Give unrelated deployments separate channels. Preserve existing wire names during migration.
- For one process, alias both roles to the same `InMemoryEventTransport`. No database packages are required.
- For another driver, implement `EventProducer.publish(message)` and `EventConsumer.subscribe(receiver)` in `events/`. Pass incoming strings to `receiver.receive`. Return a function that closes that subscription. Report permanent failure through `receiver.disconnect(error)`.

## Bind and publish

- The mesh injects the producer, consumer and logger into `AppEvents`.
- Inject `AppEvents` into [OrderService](orders.md). Publish after the write commits.

```ts
await this.events.publish('orderChanged', info);
```

- A publishing process can skip `start()` if it receives no events. A listening publisher receives its own event through its subscription.
- Keep messages small. Send an ID when subscribers should reload the current record. Reload after a disconnect because missed events are not replayed.

## Listen in any service

- Register listeners once before starting the dispatcher. Stop the dispatcher before closing the database clients.
- Use `subscribe` for one event. Use `subscribeAll` to receive every event as `{ type, data }`.
- A cache can subscribe directly to the dispatcher.

```ts
this.events.subscribe('orderChanged', ({ data }) => this.cache.delete(data.id), this);
```

- Call the returned nanoevent subscription to remove one registration.
- Pass the same owner to related subscriptions. Call `this.events.removeAll(this)` on stop to remove
  both named and whole-stream listeners for that owner.
- Treat received data as immutable. Listeners share the decoded event. Publishing does not wait for listeners.
- Handle rejected writes and publishes separately. A failed publish cannot undo a committed write.

## Selective WebSocket delivery

- An app-scoped adapter maps selected backend events to Protocomm. Each [WebSocket peer](ws.md) owns its subscription filters.
- Only register routes for events that clients may receive. Put the approved fields in the domain’s inline envelope.

### `src/main/events/ApiProtocolEvents.ts`

- Map `orderChanged` to the [protocol event](../../flexent/references/protocol.md) `Order.orderUpdated`.
  The dispatcher carries `OrderInfo`. The adapter wraps it in the domain’s `{ order: OrderInfo }` envelope.
- Publish once to the local bus. Each `WsProtocolHandler` consults `acceptsEvent()` before sending to its socket.

```ts
import { RpcEvent } from '@flexent/protocomm';
import { dep } from 'mesh-ioc';
import { Event } from 'nanoevent';

import { AppEvents } from './AppEvents.js';

export class ApiProtocolEvents {

    @dep() private events!: AppEvents;

    readonly rpcEvent = new Event<RpcEvent>();

    start() {
        this.events.subscribe('orderChanged', ({ data }) => {
            this.rpcEvent.emit({
                domain: 'Order',
                event: 'orderUpdated',
                data: { order: data },
            });
        }, this);
    }

    stop() {
        this.events.removeAll(this);
    }

}
```

- Bind `ApiProtocolEvents` once per API process. Keep `WsEventSubscriptions` in `WsScope`.
- Check current permissions and the peer's domain, event and resource selection on every delivery. An empty selection accepts nothing.
- Remove the socket's listener on close. Leave other connections and the shared subscription running.

### `src/test/Events.test.ts`

- Use a shared in-memory transport for two replicas. Run the real adapter and connection scopes with test sockets.
- Keep one matching peer, one unrelated peer and one unauthorized peer. Verify that closing a socket ends delivery to that peer.

```ts
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';

import { EventConsumer, EventProducer, InMemoryEventTransport } from '@flexent/event-dispatcher';
import { Mesh } from 'mesh-ioc';

import { App } from '../main/App.js';
import { Authorization } from '../main/auth/Authorization.js';
import { ApiProtocolEvents } from '../main/events/ApiProtocolEvents.js';
import { AppEvents } from '../main/events/AppEvents.js';
import { WsEventSubscriptions } from '../main/ws/WsEventSubscriptions.js';
import { WsHandler } from '../main/ws/WsHandler.js';
import { WsScope } from '../main/ws/WsScope.js';

class Socket extends EventEmitter {

    readyState = 1;
    messages: string[] = [];

    send(message: string) {
        this.messages.push(message);
    }

}

test('only an authorized subscriber receives a remote change', async () => {
    const app = new App();
    app.mesh.service(InMemoryEventTransport);
    app.mesh.alias(EventProducer, InMemoryEventTransport);
    app.mesh.alias(EventConsumer, InMemoryEventTransport);
    const sender = new Mesh('Publisher', app.mesh);
    sender.service(AppEvents);
    const publisher = sender.resolve(AppEvents);
    const routes = app.mesh.resolve(ApiProtocolEvents);
    const events = app.mesh.resolve(AppEvents);
    routes.start();
    await events.start();

    function connect(id: string, allowed: boolean) {
        const scope = new WsScope(app.mesh);
        const socket = new Socket();
        scope.constant('ws', socket);
        scope.service(Authorization, class extends Authorization {
            override get canManageOrders() {
                return allowed;
            }
        });
        scope.resolve(WsEventSubscriptions).selectOrders([id]);
        scope.resolve(WsHandler).init();
        return socket;
    }

    const selected = connect('a', true);
    const other = connect('b', true);
    const denied = connect('a', false);
    const info = {
        id: 'a',
        date: '2026-03-10',
        count: 3,
        subtotal: 2500,
        closed: true,
    };
    await publisher.publish('orderChanged', info);
    selected.emit('close');
    await publisher.publish('orderChanged', info);
    assert.equal(selected.messages.length, 1);
    assert.deepEqual(JSON.parse(selected.messages[0]), {
        domain: 'Order',
        event: 'orderUpdated',
        data: { order: info },
    });
    assert.deepEqual(other.messages, []);
    assert.deepEqual(denied.messages, []);
    other.emit('close');
    denied.emit('close');
    routes.stop();
    await events.stop();
});
```
