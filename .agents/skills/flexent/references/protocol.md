## Protocol package

- Put shared contracts in `packages/proto`, `proto` or a named contract workspace such as `packages/api-proto`.
- Limit source files to `src/main/schema/<optional-category>/EntityName.ts`, `src/main/domains/FooDomain.ts`, `src/main/protocol.ts` and `src/main/index.ts`.
- Keep tests, fixtures, handlers, event registries, helpers and convenience types out of the protocol package. Exercise the contract in its consumer.
- Use direct sibling imports. Import the protocol’s public surface from its sorted barrel in another workspace.

## Schema pair

- Export exactly two declarations in order. The first is an interface, enum, or primitive alias for `string` or `number`. Its name matches the file exactly.
- The second is `export const EntityNameSchema = new Schema<EntityName>(...)` from Airtight. Define its field schemas inline.
- Derive a string enum’s allowed values with `Object.values(EntityName)`. Reference another model through `OtherSchema.schema`.
- Preserve optionality in both representations. Set `optional: true` on the schema of a field declared with `?`.

```ts
import { Schema } from 'airtight';

export interface Order {
    id: string;
}

export const OrderSchema = new Schema<Order>({
    type: 'object',
    properties: { id: { type: 'string' } },
});
```

## Domain pair

- Export exactly the `FooDomain` interface and the same-named `const FooDomain: DomainDef<FooDomain>` from `domains/FooDomain.ts`.
- Give each method one inline request object and a `Promise` of an inline response object. Use `{}` for an empty envelope.
- Declare each event as `Event<{ ... }>` on the interface. Use model types for fields inside envelopes. Keep standalone request, response and event-envelope types out of the package.
- Keep the complete `name`, `methods` and `events` object together. Declare each method’s `type`, `params` and `returns` inline. Declare each event’s field schemas in `params`.
- Keep existing domain, method and event names on the wire when relocating code. Spell out request and response fields in handlers when annotations are needed.

```ts
import { DomainDef } from '@flexent/protocomm';
import { Event } from 'nanoevent';

import { Order, OrderSchema } from '../schema/Order.js';

export interface OrderDomain {
    getOrder(req: { id: string }): Promise<{ order: Order }>;
    closeOrder(req: { id: string }): Promise<{}>;
    orderUpdated: Event<{ order: Order }>;
}

export const OrderDomain: DomainDef<OrderDomain> = {
    name: 'Order',
    methods: {
        getOrder: {
            type: 'query',
            params: { id: { type: 'string' } },
            returns: { order: OrderSchema.schema },
        },
        closeOrder: {
            type: 'command',
            params: { id: { type: 'string' } },
            returns: {},
        },
    },
    events: {
        orderUpdated: { params: { order: OrderSchema.schema } },
    },
};
```

## Protocol and barrel

- In `protocol.ts`, export the protocol interface mapping domain keys to their domain interfaces. Register those same keys and domain definitions in a typed `ProtocolIndex`.
- When two protocols expose the same domain, define it in one workspace. Import the named domain from that
  workspace’s public barrel in the other `protocol.ts`, for example `import { StoreDomain } from '@shop/store-proto'`.
- Declare only public events here. The backend owns an independent [event catalog](../../flexent-backend/references/events.md).
  An API adapter selects the events to forward and builds each public payload.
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
