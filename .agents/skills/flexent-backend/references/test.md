## Backend tests

Keep test code under `src/test/`. Group larger suites by behavior, for example `domains/`, `services/`
and `http/`. Use a fresh `TestRuntime` per test case. It owns the app, one peer and access to injected
services. `TestWorld` creates the records a scenario needs. The test owns the action and assertions.

Choose the smallest setup that exercises the behavior.

- For a pure model, construct it directly.
- For a service, replace storage or remotes before resolving the service. Start just the in-memory
  dispatcher when testing publication. See [OrderService.test.ts](orders.md).
- For a domain with persistence, start the [app](app.md), prepare a test database and call the
  protocol implementation through one authenticated peer. Resolve another scope to test peer isolation.
- For HTTP or WebSocket behavior, start the app and use a real client against its bound address.
  Reserve those tests for behavior such as routing, authentication and disconnects.

Compile first. Run the example suite with `NODE_ENV=test node --test 'out/test/**/*.test.js'`.
Set `NODE_ENV=test` before the process starts. `App.start()` calls `super.start()` to load and verify
the environment. Keep environment loading there. Use `start()` and `stop()` in tests. The executable’s
`run()` installs process signal handlers.

### `src/test/TestRuntime.ts`

Connect the runtime to a fresh HTTP scope so `api` and `auth` belong to the same peer. App services
resolve from the parent mesh. Create a new runtime in `beforeEach` so cached dependencies stay within
one case. Register doubles before first use.

```ts
import { IncomingMessage } from 'node:http';
import { Socket } from 'node:net';

import { EventConsumer, EventProducer, InMemoryEventTransport } from '@flexent/event-dispatcher';
import { dep } from 'mesh-ioc';

import { App } from '../main/App.js';
import { AuthContext } from '../main/auth/AuthContext.js';
import { AppEvents } from '../main/events/AppEvents.js';
import { ApiProtocolImpl } from '../main/http/ApiProtocolImpl.js';
import { OrderService } from '../main/services/orders/OrderService.js';
import { TestWorld } from './TestWorld.js';

export class TestRuntime {

    readonly app = new App();

    @dep() api!: ApiProtocolImpl;
    @dep() auth!: AuthContext;
    @dep() events!: AppEvents;
    @dep() orders!: OrderService;
    @dep() world!: TestWorld;

    constructor() {
        this.app.mesh.service(TestWorld);
        this.app.createHttpScope().connect(this);
    }

    async setupServices() {
        const mesh = this.app.mesh;
        mesh.service(InMemoryEventTransport);
        mesh.alias(EventProducer, InMemoryEventTransport);
        mesh.alias(EventConsumer, InMemoryEventTransport);
        await this.events.start();
    }

    async stopServices() {
        this.events.removeAll(this);
        await this.events.stop();
    }

    async setup() {
        await this.app.start();
    }

    async teardown() {
        await this.app.stop();
    }

    async setupDatabases() {
        await this.world.checkDatabase();
    }

    async stopDatabases() {
        await this.world.cleanup();
    }

    async signIn(token: string) {
        const request = new IncomingMessage(new Socket());
        request.headers.cookie = `shop_session=${token}`;
        await this.auth.authenticate(request);
    }

}
```

## Database lifecycle

Use a dedicated, migrated database. For this shop set `DATABASE_URL` to the `shop_test` database,
`EVENTS_CHANNEL` to a test channel, `HTTP_ADDRESS=127.0.0.1`, `HTTP_PORT=0` and `HTTP_SHUTDOWN_DELAY=0`
in the test configuration. The OS assigns a free port. Read it from `app.httpServer.getServer()?.address()`.

The [shop app](app.md) starts PostgreSQL before the event dispatcher. The database hooks verify the target
and remove only the case’s records. The app closes the pool after stopping the dispatcher. When a suite
owns a separate database client, start it in `setupDatabases` and close it in `stopDatabases` after cleanup.
Give parallel workers separate databases or unique fixture IDs. A transaction isolates only work using
the same database connection.

### `src/test/TestWorld.ts`

Keep population helpers small. Use real storage methods where available. Here the shop only reads sessions
and closes orders, so the fixture creates the initial rows directly. Insert related rows in one transaction
and delete children first. Use the same ID for the fixture’s user and order in their respective tables.

```ts
import { randomUUID } from 'node:crypto';

import { PostgresService } from '@flexent/db-postgres';
import { dep } from 'mesh-ioc';

export class TestWorld {

    @dep() private pg!: PostgresService;

    readonly id = randomUUID();
    private ready = false;

    async checkDatabase() {
        const { rows } = await this.pg.pool.query('SELECT current_database() AS name');
        if (rows[0].name !== 'shop_test') {
            throw new Error('Expected the shop_test database');
        }
        this.ready = true;
    }

    async createOperator() {
        const token = randomUUID();
        await this.pg.runTransaction(async client => {
            await client.query('INSERT INTO users (id, manage_orders) VALUES ($1, true)', [this.id]);
            await client.query(`
                INSERT INTO auth_sessions (id, user_id, expires_at)
                VALUES ($1, $2, now() + interval '1 hour')
            `, [token, this.id]);
        });
        return token;
    }

    async createOrder() {
        await this.pg.runTransaction(async client => {
            await client.query('INSERT INTO orders (id, order_date) VALUES ($1, current_date)', [this.id]);
            await client.query(`
                INSERT INTO order_items (order_id, product_id, quantity, unit_price)
                VALUES ($1, 'book', 2, 1000), ($1, 'pen', 1, 500)
            `, [this.id]);
        });
        return this.id;
    }

    async cleanup() {
        if (!this.ready) {
            return;
        }
        await this.pg.runTransaction(async client => {
            await client.query('DELETE FROM order_items WHERE order_id = $1', [this.id]);
            await client.query('DELETE FROM orders WHERE id = $1', [this.id]);
            await client.query('DELETE FROM auth_sessions WHERE user_id = $1', [this.id]);
            await client.query('DELETE FROM users WHERE id = $1', [this.id]);
        });
    }

}
```

### `src/test/domains/OrderDomain.test.ts`

Use outer hooks for the app, inner hooks for database-backed cases and scenario hooks for authentication.
Teardown runs from the inner suite out. Keep hooks in the file or import them explicitly. The Node test
runner isolates test files, so hooks in a separate test file do not initialize other files.

```ts
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { AuthenticationRequiredError, ConflictError } from '@flexent/errors';

import { TestRuntime } from '../TestRuntime.js';

describe('Order.closeOrder', () => {
    let runtime: TestRuntime;

    beforeEach(async () => {
        runtime = new TestRuntime();
        await runtime.setup();
    });

    afterEach(() => runtime.teardown());

    describe('with an open order', () => {
        let id: string;

        beforeEach(async () => {
            await runtime.setupDatabases();
            id = await runtime.world.createOrder();
        });

        afterEach(() => runtime.stopDatabases());

        it('refuses an anonymous close and leaves the order open', async () => {
            await assert.rejects(runtime.api.Order.closeOrder({ id }), AuthenticationRequiredError);
            const order = await runtime.orders.getOrder(id);
            assert.equal(order.closed, false);
        });

        describe('as an operator', () => {
            beforeEach(async () => {
                const token = await runtime.world.createOperator();
                await runtime.signIn(token);
            });

            it('closes the order once and preserves its totals', async () => {
                const before = await runtime.orders.getOrder(id);
                await runtime.api.Order.closeOrder({ id });
                const { order } = await runtime.api.Order.getOrder({ id });
                assert.equal(order.closed, true);
                assert.deepEqual(order.items, before.items);
                assert.equal(order.count, 3);
                assert.equal(order.subtotal, 2500);
                await assert.rejects(runtime.api.Order.closeOrder({ id }), ConflictError);
            });
        });
    });
});
```

Assert observable effects such as a persisted change, an authorization decision or a notification.
Keep payload-only assertions out of the suite.
