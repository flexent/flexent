## From a domain call to a stored order

- Implement the [order contract](../../flexent/references/protocol.md). Authorize the peer in the domain and keep business decisions in the service.
- The example shop gives its operators access to all orders. Scope reads and writes by tenant in a multi-tenant app.

### `src/main/domains/OrderDomainImpl.ts`

- Register this class in [PeerScope](app.md). Keep the method-specific fields inline. The domain owns the wire names.
- Send replicated changes through the [dispatcher](events.md). Emitting the same change on the peer’s local event would deliver it twice.

```ts
import { OrderDomain, OrderInfo } from '@shop/proto';
import { dep } from 'mesh-ioc';
import { Event } from 'nanoevent';

import { Authorization } from '../auth/Authorization.js';
import { OrderService } from '../services/orders/OrderService.js';

export class OrderDomainImpl implements OrderDomain {

    @dep() private auth!: Authorization;
    @dep() private orders!: OrderService;

    orderUpdated = new Event<{ order: OrderInfo }>();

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
        const info = await this.storage.closeOpenOrder(id);
        if (!info) {
            throw new ConflictError('No open order with this ID');
        }
        await this.events.publish('orderChanged', info);
    }

}
```

### `src/main/storage/OrderStorage.ts`

- Inject [PostgresService](db.md). Use one conditional update so two callers cannot both close the same order.
- Read the full order for details. Return only the `OrderInfo` fields for the change notification.

```ts
import { PostgresService } from '@flexent/db-postgres';
import { OrderInfoSchema, OrderSchema } from '@shop/proto';
import { dep } from 'mesh-ioc';

export class OrderStorage {

    @dep() private pg!: PostgresService;

    async getOrder(id: string) {
        const result = await this.pg.pool.query(`
            SELECT o.id, to_char(o.order_date, 'YYYY-MM-DD') AS date, o.closed_at IS NOT NULL AS closed,
                   coalesce(sum(i.quantity), 0)::int AS count,
                   coalesce(sum(i.quantity * i.unit_price), 0)::int AS subtotal,
                   coalesce(json_agg(json_build_object(
                       'productId', i.product_id, 'quantity', i.quantity, 'unitPrice', i.unit_price
                   ) ORDER BY i.product_id) FILTER (WHERE i.order_id IS NOT NULL), '[]') AS items
            FROM orders o LEFT JOIN order_items i ON i.order_id = o.id
            WHERE o.id = $1 GROUP BY o.id
        `, [id]);
        return result.rows.length ? OrderSchema.decode(result.rows[0]) : null;
    }

    async closeOpenOrder(id: string) {
        const result = await this.pg.pool.query(`
            WITH changed AS (
                UPDATE orders SET closed_at = now()
                WHERE id = $1 AND closed_at IS NULL
                RETURNING id, order_date
            )
            SELECT o.id, to_char(o.order_date, 'YYYY-MM-DD') AS date, true AS closed,
                   coalesce(sum(i.quantity), 0)::int AS count,
                   coalesce(sum(i.quantity * i.unit_price), 0)::int AS subtotal
            FROM changed o LEFT JOIN order_items i ON i.order_id = o.id
            GROUP BY o.id, o.order_date
        `, [id]);
        return result.rows.length ? OrderInfoSchema.decode(result.rows[0]) : null;
    }

}
```

### `src/test/OrderService.test.ts`

- Use the [service setup](test.md) with a storage double. Exercise the public operation and its observable effects.

```ts
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { ConflictError } from '@flexent/errors';

import { OrderStorage } from '../main/storage/OrderStorage.js';
import { TestRuntime } from './TestRuntime.js';

class ClosedOrders extends OrderStorage {

    override async closeOpenOrder() {
        return null;
    }

}

describe('OrderService.closeOrder', () => {
    let runtime: TestRuntime;

    beforeEach(async () => {
        runtime = new TestRuntime();
        runtime.app.mesh.service(OrderStorage, ClosedOrders);
        await runtime.setupServices();
    });

    afterEach(() => runtime.stopServices());

    it('publishes nothing when the order is already closed', async () => {
        const received: string[] = [];
        runtime.events.subscribeAll(event => received.push(event.type), runtime);
        await assert.rejects(runtime.orders.closeOrder('o1'), ConflictError);
        assert.deepEqual(received, []);
    });
});
```
