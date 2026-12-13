## PostgreSQL service

- Install `@flexent/db-postgres` with `pg`, `@types/pg` and `@flexent/logger`, `mesh-ioc` and `mesh-config`.
- Supply `DATABASE_URL` through mesh-config. Register the service once in `App.ts`.

```ts
import { PostgresService } from '@flexent/db-postgres';
```

```ts
this.mesh.service(PostgresService);
```

- Await `start()` before using the service. Await `stop()` after its callers have stopped.
- Bind `Logger` for pool errors. Override `createPool()` for application-specific driver options.
- Use `pg.pool.query` for individual statements. Run all statements in a transaction on its callback client.
- The service owns commit, rollback and release. A failed rollback discards the client and preserves the original error.

```ts
@dep() private pg!: PostgresService;

async deleteOrder(id: string) {
    await this.pg.runTransaction(async client => {
        await client.query('DELETE FROM order_items WHERE order_id = $1', [id]);
        await client.query('DELETE FROM orders WHERE id = $1', [id]);
    });
}
```
