## From a domain call to a stored order

- Implement the [order contract](../../flexent/references/protocol.md). Authorize the peer in the domain and keep business decisions in the service.
- The example shop gives its operators access to all orders. Scope reads and writes by tenant in a multi-tenant app.

### `src/main/domains/OrderDomainImpl.ts`

- Register this class in [PeerScope](app.md). Keep the request and response inline. The domain owns the wire names.
- Send replicated changes through the [dispatcher](events.md). Emitting the same change on the peer’s local event would deliver it twice.

```ts
import { Order, OrderDomain } from '@shop/proto';
import { dep } from 'mesh-ioc';
import { Event } from 'nanoevent';

import { Authorization } from '../auth/Authorization.js';
import { OrderService } from '../services/orders/OrderService.js';

export class OrderDomainImpl implements OrderDomain {

    @dep() private auth!: Authorization;
    @dep() private orders!: OrderService;

    orderUpdated = new Event<{ order: Order }>();

    async getOrder(req: { id: string }) {
        this.auth.requireOrderAccess();
        return { order: await this.orders.getOrder(req.id) };
    }

    async closeOrder(req: { id: string }) {
        this.auth.requireOrderAccess();
        await this.orders.closeOrder(req.id);
        return {};
    }

}
```

### `src/main/services/orders/OrderService.ts`

- The app-scoped service owns the close operation. Publish only after the storage operation succeeds.
- For a small service use `src/main/services/OrderService.ts` and adjust relative imports.

```ts
import { ConflictError, NotFoundError } from '@flexent/errors';
import { dep } from 'mesh-ioc';

import { AppEvents } from '../../events/AppEvents.js';
import { OrderStorage } from '../../storage/OrderStorage.js';

export class OrderService {

    @dep() private storage!: OrderStorage;
    @dep() private events!: AppEvents;

    async getOrder(id: string) {
        const order = await this.storage.getOrder(id);
        if (!order) {
            throw new NotFoundError('Order not found');
        }
        return order;
    }

    async closeOrder(id: string) {
        const order = await this.storage.closeOpenOrder(id);
        if (!order) {
            throw new ConflictError('No open order with this ID');
        }
        await this.events.publish('orderChanged', { orderId: order.id });
    }

}
```

### `src/main/storage/OrderStorage.ts`

- Inject [PostgresService](db.md). Use one conditional update so two callers cannot both close the same order.
- This example returns the protocol’s public `id` field and keeps `closed_at` private to storage.

```ts
import { PostgresService } from '@flexent/db-postgres';
import { OrderSchema } from '@shop/proto';
import { dep } from 'mesh-ioc';

export class OrderStorage {

    @dep() private pg!: PostgresService;

    async getOrder(id: string) {
        const result = await this.pg.pool.query('SELECT id FROM orders WHERE id = $1', [id]);
        return result.rows.length ? OrderSchema.decode(result.rows[0]) : null;
    }

    async closeOpenOrder(id: string) {
        const result = await this.pg.pool.query(
            'UPDATE orders SET closed_at = now() WHERE id = $1 AND closed_at IS NULL RETURNING id',
            [id],
        );
        return result.rows.length ? OrderSchema.decode(result.rows[0]) : null;
    }

}
```

### `src/test/OrderService.test.ts`

- Replace dependencies at the mesh boundary. Exercise the public operation and its observable effects.

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ConflictError } from '@flexent/errors';
import { EventConsumer, EventProducer, InMemoryEventTransport } from '@flexent/event-dispatcher';

import { App } from '../main/App.js';
import { AppEvents } from '../main/events/AppEvents.js';
import { OrderService } from '../main/services/orders/OrderService.js';
import { OrderStorage } from '../main/storage/OrderStorage.js';

class ClosedOrders extends OrderStorage {

    override async closeOpenOrder() {
        return null;
    }

}

test('closing an already closed order publishes nothing', async () => {
    const app = new App();
    app.mesh.service(InMemoryEventTransport);
    app.mesh.alias(EventProducer, InMemoryEventTransport);
    app.mesh.alias(EventConsumer, InMemoryEventTransport);
    app.mesh.service(OrderStorage, ClosedOrders);
    const events = app.mesh.resolve(AppEvents);
    const received: string[] = [];
    events.subscribeAll(event => received.push(event.type));
    await events.start();
    await assert.rejects(app.mesh.resolve(OrderService).closeOrder('o1'), ConflictError);
    await events.stop();
    assert.deepEqual(received, []);
});
```
