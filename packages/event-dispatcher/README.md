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

## Register services in App.ts

- Choose one of the following sets of bindings. The backend stack supplies `Logger` and mesh-config.
- The root import needs only `mesh-ioc`, `@flexent/logger` and `nanoevent`. Each database entry point uses its own optional peer.
- For Redis and PostgreSQL, supply `EVENTS_CHANNEL` through mesh-config. Use the same channel on participating replicas. Isolate unrelated deployments.

### Redis

- Install `@flexent/db-redis` and `ioredis`. Set `REDIS_URL`.

```ts
import { RedisService } from '@flexent/db-redis';
import { EventConsumer, EventProducer } from '@flexent/event-dispatcher';
import { RedisEventConsumer, RedisEventProducer } from '@flexent/event-dispatcher/redis';
```

```ts
this.mesh.service(RedisService);
this.mesh.service(EventProducer, RedisEventProducer);
this.mesh.service(EventConsumer, RedisEventConsumer);
this.mesh.service(AppEvents);
```

### PostgreSQL

- Install `@flexent/db-postgres`, `pg` and `@types/pg`. Set `DATABASE_URL`. Reserve a pool connection for the listener alongside regular queries.

```ts
import { PostgresService } from '@flexent/db-postgres';
import { EventConsumer, EventProducer } from '@flexent/event-dispatcher';
import { PostgresEventConsumer, PostgresEventProducer } from '@flexent/event-dispatcher/postgres';
```

```ts
this.mesh.service(PostgresService);
this.mesh.service(EventProducer, PostgresEventProducer);
this.mesh.service(EventConsumer, PostgresEventConsumer);
this.mesh.service(AppEvents);
```

### In memory

- Use one shared instance for both roles. No driver, channel or configuration service is required.

```ts
import { EventConsumer, EventProducer, InMemoryEventTransport } from '@flexent/event-dispatcher';
```

```ts
this.mesh.service(InMemoryEventTransport);
this.mesh.alias(EventProducer, InMemoryEventTransport);
this.mesh.alias(EventConsumer, InMemoryEventTransport);
this.mesh.service(AppEvents);
```

## Implement a transport

- Supply either role independently or extend `EventTransport` and alias both roles to one instance as above. This example uses Postgres.js (`postgres`) and its own listener API.

```ts
import { EventReceiver, EventTransport } from '@flexent/event-dispatcher';
import { dep } from 'mesh-ioc';

import { Database } from '../db/Database.js';

export class AppEventTransport extends EventTransport {

    @dep() private db!: Database;

    private readonly channel = 'shop_events';

    async publish(message: string) {
        await this.db.sql.notify(this.channel, message);
    }

    async subscribe(receiver: EventReceiver) {
        const subscription = await this.db.sql.listen(this.channel, message => receiver.receive(message));
        return () => subscription.unlisten();
    }

}
```

- Return a cleanup function for each subscription. Call `receiver.disconnect(error)` only if the subscription ends permanently. Drivers that reconnect and restore subscriptions can handle temporary outages themselves.

## Publish and subscribe

- Inject `AppEvents` in any service. Publish after the write commits.

```ts
@dep() private events!: AppEvents;

async updateOrder(order: Order) {
    await this.storage.updateOrder(order);
    await this.events.publish('orderChanged', { orderId: order.id });
}
```

- Subscribe in the service that acts on a change. Both subscription methods accept a final `group?: any`, following nanoevent. Pass the owner and call `removeAll(this)` on stop to remove its named and whole-stream registrations together.

```ts
@dep() private events!: AppEvents;

start() {
    this.events.subscribe('orderChanged', ({ data }) => {
        this.cache.delete(data.orderId);
    }, this);
}

stop() {
    this.events.removeAll(this);
}
```

- Use `subscribeAll(listener, group)` for the whole stream. Each listener receives `{ type, data }`. Call the returned function to remove one registration.
- Keep routing in the application. The backend skill in `@flexent/methodology` shows how to forward selected events through Protocomm to authorized WebSocket subscribers.

## Lifecycle

- Start database clients, register local listeners, then await `events.start()`. A publisher that receives no events can skip this call.
- A subscribed publisher receives its own event once through the transport. The PostgreSQL consumer reserves one pooled connection per listener. The Redis consumer owns a dedicated subscriber.
- Await `events.stop()` before closing clients. Starting again retains local listeners.
- Publish small JSON payloads. Use an ID for large records. A successful publish confirms transport submission. Local listeners may still be running.
- Handle rejected `start()`, `publish()` and `stop()` calls at the caller. The dispatcher logs malformed messages and listener failures independently.
- Override `handleError(error, source)` for application-specific recovery. A terminal transport failure ends the subscription. Restart it with `start()` and reload state after a gap. Live events have no replay.
