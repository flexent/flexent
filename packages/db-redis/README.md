## Redis service

- Install `@flexent/db-redis` with `ioredis`, `mesh-ioc` and `mesh-config`.
- Supply `REDIS_URL` through mesh-config. Register the service once in `App.ts`.

```ts
import { RedisService } from '@flexent/db-redis';
```

```ts
this.mesh.service(RedisService);
```

- Await `start()` before using the service. Await `stop()` after its callers have stopped.
- Use `redis.client` for ordinary commands and publishing. Each call to `createClient()` creates a dedicated, disconnected client with the same configuration.
- Connect and disconnect dedicated clients in their owner. Stop event subscriptions and blocking work before stopping the shared client.

```ts
@dep() private redis!: RedisService;

async takeItem(key: string) {
    const client = this.redis.createClient();
    try {
        await client.connect();
        return await client.blpop(key, 5);
    } finally {
        client.disconnect();
    }
}
```
