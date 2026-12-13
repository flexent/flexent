## MongoDB service

- Install `@flexent/db-mongo` with `mongodb`, `mesh-ioc` and `mesh-config`.
- Supply `MONGO_URL` through mesh-config. Register the service once in `App.ts`.

```ts
import { MongoService } from '@flexent/db-mongo';
```

```ts
this.mesh.service(MongoService);
```

- Await `start()` before using the service. Await `stop()` after its callers have stopped.
- Include the database name in the URL. Access the configured database through `mongo.db` and the shared client through `mongo.client`.
- Undefined document fields are omitted. Override `createClient()` for application-specific driver options.

```ts
@dep() private mongo!: MongoService;

async countOrders() {
    return this.mongo.db.collection('orders').countDocuments();
}
```
