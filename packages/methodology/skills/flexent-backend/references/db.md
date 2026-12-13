## Database services

- Install only the [services used by the executable](app.md) and their driver peers. Bind each service once. Inject the same class in storage and event services.
- Supply connection settings through mesh-config. Await `start()` before use. Await `stop()` after the dispatcher and storage callers stop.
- Use the packaged classes directly. Reserve `src/main/db/` for application-specific extensions and pools. Share those under `backend/shared/src/main/db/` when needed.
- Keep queries and row mapping in [storage](orders.md). Keep [event routing](events.md) in `events/`.

## MongoDB

- Install `@flexent/db-mongo` and `mongodb`. Set `MONGO_URL` including the database name. The service keeps one client and omits undefined fields.
- Import `MongoService` from `@flexent/db-mongo` in the composition root and storage.

```ts
this.mesh.service(MongoService);
```

```ts
@dep() private mongo!: MongoService;

async countOrders() {
    return this.mongo.db.collection('orders').countDocuments();
}
```

## PostgreSQL

- Install `@flexent/db-postgres`, `pg` and `@types/pg`. Set `DATABASE_URL`. Import `PostgresService` from `@flexent/db-postgres`.
- Use `pool.query` for one statement. Use the callback client for every operation in a transaction. The service owns commit, rollback and release.

```ts
this.mesh.service(PostgresService);
```

```ts
@dep() private pg!: PostgresService;

async deleteOrder(id: string) {
    await this.pg.runTransaction(async client => {
        await client.query('DELETE FROM order_items WHERE order_id = $1', [id]);
        await client.query('DELETE FROM orders WHERE id = $1', [id]);
    });
}
```

## Redis

- Install `@flexent/db-redis` and `ioredis`. Set `REDIS_URL`. Import `RedisService` from `@flexent/db-redis`.
- Use `RedisService.client` for ordinary commands and publication. Call `createClient()` for a dedicated lazy connection. The caller connects it and owns its cleanup.
- The [RedisEventConsumer](events.md) owns its subscription connection. Each concurrent blocking command borrows a different connection.

```ts
this.mesh.service(RedisService);
```

### `src/main/db/BlockingRedisPool.ts`

- Add this app-scoped pool only to processes that wait on Redis. Limit concurrent waits through the worker’s concurrency setting.
- Track every client, including clients inside `BLPOP`. Reuse ready connections. Discard failed connections.
- Stop scheduling waits before calling `stop()`. Disconnect blocked clients immediately. A late release must never return a stopped client to the pool.

```ts
import { RedisService } from '@flexent/db-redis';
import { Redis } from 'ioredis';
import { dep } from 'mesh-ioc';

export class BlockingRedisPool {

    @dep() private redis!: RedisService;

    private clients = new Set<Redis>();
    private available = new Set<Redis>();
    private stopped = false;

    async acquire() {
        if (this.stopped) {
            throw new Error('Blocking Redis pool has stopped');
        }
        for (const client of this.available) {
            this.available.delete(client);
            if (client.status === 'ready') {
                return client;
            }
            this.dropClient(client);
        }
        const client = this.redis.createClient();
        this.clients.add(client);
        try {
            await client.connect();
            return client;
        } catch (error: any) {
            this.dropClient(client);
            throw error;
        }
    }

    release(client: Redis) {
        if (!this.clients.has(client)) {
            return;
        }
        if (client.status === 'ready') {
            this.available.add(client);
        } else {
            this.dropClient(client);
        }
    }

    stop() {
        this.stopped = true;
        for (const client of this.clients) {
            client.disconnect();
        }
        this.clients.clear();
        this.available.clear();
    }

    private dropClient(client: Redis) {
        this.clients.delete(client);
        client.disconnect();
    }

}
```

## Blocking commands

- Register `BlockingRedisPool` beside `RedisService` only if the app issues blocking commands. Event subscriptions already have their own connection.
- Borrow one client per wait. Release it in `finally` on success, timeout or failure.

```ts
const client = await this.pool.acquire();
try {
    return await client.blpop(key, timeoutSeconds);
} finally {
    this.pool.release(client);
}
```

- Stop scheduling waits before calling `pool.stop()`. Treat interrupted waits as cancellation during shutdown.
- Stop the dispatcher before closing the shared Redis client.
