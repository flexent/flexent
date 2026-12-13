## Application events

- Define event names and payloads in the backend. The catalog and its schemas must work without Protocomm or a protocol workspace.
- Keep one schema per event name. The schema supplies the TypeScript payload type and validates data before sending and after receiving.
- When several services share events, put the catalog and its schemas in `backend/shared/src/main/events/`.

### `src/main/events/OrderChangedEvent.ts`

- Include only the data subscribers need. This example uses Airtight. Any schema with a typed `decode(value: unknown)` method works.

```ts
import { Schema } from 'airtight';

export interface OrderChangedEvent {
    orderId: string;
}

export const OrderChangedEventSchema = new Schema<OrderChangedEvent>({
    type: 'object',
    properties: { orderId: { type: 'string' } },
});
```

### `src/main/events/AppEvents.ts`

- Let TypeScript infer the catalog keys and schema types. Assign the same catalog to the instance for runtime decoding.
- Keep client routing in a separate subscriber. The catalog contains only backend event names and schemas.

```ts
import { EventDispatcher } from '@flexent/event-dispatcher';

import { OrderChangedEventSchema } from './OrderChangedEvent.js';

export const eventCatalog = {
    orderChanged: OrderChangedEventSchema,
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
await this.events.publish('orderChanged', { orderId: order.id });
```

- A publishing process can skip `start()` if it receives no events. A listening publisher receives its own event through its subscription.
- Keep messages small. Send an ID when subscribers should reload the current record. Reload after a disconnect because missed events are not replayed.

## Listen in any service

- Register listeners once before starting the dispatcher. Stop the dispatcher before closing the database clients.
- Use `subscribe` for one event. Use `subscribeAll` to receive every event as `{ type, data }`.
- A cache can invalidate a key without any WebSocket or Protocomm dependencies.

```ts
this.events.subscribe('orderChanged', ({ data }) => this.cache.delete(data.orderId), this);
```

- Call the returned nanoevent subscription to remove one registration.
- Pass the same owner to related subscriptions. Call `this.events.removeAll(this)` on stop to remove
  both named and whole-stream listeners for that owner.
- Treat received data as immutable. Listeners share the decoded event. Publishing does not wait for listeners.
- Handle rejected writes and publishes separately. A failed publish cannot undo a committed write.

## Selective WebSocket delivery

- Follow A3's split. An app-scoped adapter maps selected backend events to Protocomm. Each [WebSocket peer](ws.md) owns its subscription filters.
- Only register routes for events that clients may receive. Build the public payload explicitly. Keep internal routing metadata off the wire.

### `src/main/events/ApiProtocolEvents.ts`

- Map `orderChanged` to the [protocol event](../../flexent/references/protocol.md) `Order.orderUpdated`.
  The adapter builds the public `order` from the backend's `orderId`. Only the adapter knows both contracts.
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
                data: { order: { id: data.orderId } },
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
    await publisher.publish('orderChanged', { orderId: 'a' });
    selected.emit('close');
    await publisher.publish('orderChanged', { orderId: 'a' });
    assert.equal(selected.messages.length, 1);
    assert.deepEqual(JSON.parse(selected.messages[0]), {
        domain: 'Order',
        event: 'orderUpdated',
        data: { order: { id: 'a' } },
    });
    assert.deepEqual(other.messages, []);
    assert.deepEqual(denied.messages, []);
    other.emit('close');
    denied.emit('close');
    routes.stop();
    await events.stop();
});
```
