## Protocol package

- Put contracts exchanged between applications, processes or replicas in the owning protocol workspace
  (`packages/proto`, `proto` or a named workspace such as `packages/api-proto`). This includes contracts
  that never appear in a Protocomm domain.
- Define domain entities alongside `EntityCreateSpec`, `EntityUpdateSpec`, `EntityFilterSpec` and
  `EntityQuerySpec` as needed. Reuse their schemas in domains, event dispatchers and other consumers.
  Add `EntityInfo` only when consumers need a smaller representation. See the [complete Protocomm CRUD example](../../flexent-backend/references/crud.md).
- Limit source files to `src/main/schema/<optional-category>/EntityName.ts`, `src/main/domains/FooDomain.ts`, `src/main/protocol.ts` and `src/main/index.ts`.
- Keep tests, fixtures, handlers, event registries, helpers and convenience types out of the protocol package. Exercise the contract in its consumer.
- Use direct sibling imports. Import the protocol’s public surface from its sorted barrel in another workspace.

## Schema pair

- Export exactly two declarations in order. The first is an interface, enum, or primitive alias for `string` or `number`. Its name matches the file exactly.
- The second is `export const EntityNameSchema = new Schema<EntityName>(...)` from Airtight.
- List every field explicitly in both the interface and the schema, including fields shared with other models.
  Keep an entity and its summary independent. Neither inherits from the other. Never cast a schema to read
  its properties or spread another schema’s fields into a model or domain envelope.
- Reuse the whole schema of a nested model, for example `order: OrderSchema.schema` or `items: OrderInfoSchema.schema`.
- Derive a string enum’s allowed values with `Object.values(EntityName)`. Reference another model through `OtherSchema.schema`.
- Preserve optionality in both representations. Set `optional: true` on the schema of a field declared with `?`.

### `src/main/schema/OrderInfo.ts`

Lists and update events show the order date, total unit count, subtotal and status. A detail read
also returns the line items. The date uses `YYYY-MM-DD`. Prices and subtotals use integer minor units.

```ts
import { Schema } from 'airtight';

export interface OrderInfo {
    id: string;
    date: string;
    count: number;
    subtotal: number;
    closed: boolean;
}

export const OrderInfoSchema = new Schema<OrderInfo>({
    type: 'object',
    properties: {
        id: { type: 'string' },
        date: { type: 'string' },
        count: { type: 'integer' },
        subtotal: { type: 'integer' },
        closed: { type: 'boolean' },
    },
});
```

### `src/main/schema/OrderItem.ts`

```ts
import { Schema } from 'airtight';

export interface OrderItem {
    productId: string;
    quantity: number;
    unitPrice: number;
}

export const OrderItemSchema = new Schema<OrderItem>({
    type: 'object',
    properties: {
        productId: { type: 'string' },
        quantity: {
            type: 'integer',
            minimum: 1,
        },
        unitPrice: { type: 'integer' },
    },
});
```

### `src/main/schema/Order.ts`

```ts
import { Schema } from 'airtight';

import { OrderItem, OrderItemSchema } from './OrderItem.js';

export interface Order {
    id: string;
    date: string;
    count: number;
    subtotal: number;
    closed: boolean;
    items: OrderItem[];
}

export const OrderSchema = new Schema<Order>({
    type: 'object',
    properties: {
        id: { type: 'string' },
        date: { type: 'string' },
        count: { type: 'integer' },
        subtotal: { type: 'integer' },
        closed: { type: 'boolean' },
        items: {
            type: 'array',
            items: OrderItemSchema.schema,
        },
    },
});
```

## Domain pair

- Export the `FooDomain` interface and the same-named `const FooDomain: DomainDef<FooDomain>` from `domains/FooDomain.ts`.
- Avoid named `*Request`, `*Response` and `*Event` types for domain envelopes. Prefer inline objects for the
  request, the `Promise` result and the `Event` payload. Follow the same convention in handlers.
- Put each envelope field on its own line in the domain interface and the `DomainDef`. Break after the
  opening brace and before the closing brace even for a single field. This gives future fields their own
  lines without moving existing ones. Use `{}` when empty. A nested field schema can stay on one line.
- Nest the model under a named field. With `{ order: Order }`, the protocol can add an optional sibling
  such as `revision` without changing `OrderSchema` or moving any existing fields.
- Keep `name`, `methods` and `events` together. Compose `params` and `returns` with the schemas of the inner
  models. A type such as `OrderUpdateSpec` describes editable fields independently of the method envelope.

See [ArticleDomain and its full DomainDef](../../flexent-backend/references/crud.md) for get, list, query, create, update, delete and
an update event with all corresponding schemas. The smaller example below powers the backend order walkthrough.

### `src/main/domains/OrderDomain.ts`

```ts
import { DomainDef } from '@flexent/protocomm';
import { Event } from 'nanoevent';

import { Order, OrderSchema } from '../schema/Order.js';
import { OrderInfo, OrderInfoSchema } from '../schema/OrderInfo.js';

export interface OrderDomain {
    getOrder(req: {
        id: string;
    }): Promise<{
        order: Order;
    }>;
    closeOrder(req: {
        id: string;
    }): Promise<{}>;
    orderUpdated: Event<{
        order: OrderInfo;
    }>;
}

export const OrderDomain: DomainDef<OrderDomain> = {
    name: 'Order',
    methods: {
        getOrder: {
            type: 'query',
            params: {
                id: { type: 'string' }
            },
            returns: {
                order: OrderSchema.schema
            },
        },
        closeOrder: {
            type: 'command',
            params: {
                id: { type: 'string' }
            },
            returns: {},
        },
    },
    events: {
        orderUpdated: {
            params: {
                order: OrderInfoSchema.schema
            },
        },
    },
};
```

## Protocol and barrel

- In `protocol.ts`, export the protocol interface mapping domain keys to their domain interfaces. Register those same keys and domain definitions in a typed `ProtocolIndex`.
- When two protocols expose the same domain, define it in one workspace. Import the named domain from that
  workspace’s public barrel in the other `protocol.ts`, for example `import { StoreDomain } from '@shop/store-proto'`.
- Declare client-visible events in domains. The backend [catalog](../../flexent-backend/references/events.md)
  can also register private events using protocol schemas. Only the API adapter decides which to forward.
- Keep signatures in their owning domains. Keep runtime implementations in the service package.
- In `index.ts`, re-export the public domains, protocol and schema pairs. Keep package consumers on explicit published entry points.

```ts
import { ProtocolIndex } from '@flexent/protocomm';

import { OrderDomain } from './domains/OrderDomain.js';

export interface ApiProtocol {
    Order: OrderDomain;
}

export const apiProtocol = new ProtocolIndex<ApiProtocol>({
    Order: OrderDomain,
});
```
