## One remote per external system

- Keep schemas specific to a third-party provider beside its client. For a service you own, import its protocol.
- Bind `BillingRemote` once in [App.ts](app.md). Keep the provider URL, wire names and request timeout inside this directory.

### `src/main/remotes/billing/types/BillingRequest.ts`

```ts
export interface BillingRequest {
    orderId: string;
}
```

### `src/main/remotes/billing/types/BillingInvoice.ts`

```ts
import { Schema } from 'airtight';

export interface BillingInvoice {
    number: string;
}

export const BillingInvoiceSchema = new Schema<BillingInvoice>({
    type: 'object',
    properties: {
        number: { type: 'string' },
    },
});
```

### `src/main/remotes/billing/BillingRemote.ts`

```ts
import { config } from 'mesh-config';

import { BillingInvoice, BillingInvoiceSchema } from './types/BillingInvoice.js';
import { BillingRequest } from './types/BillingRequest.js';

export class BillingRemote {

    @config() private BILLING_URL!: string;

    async getInvoice(request: BillingRequest): Promise<BillingInvoice> {
        const url = new URL('/invoice', this.BILLING_URL);
        url.searchParams.set('order_id', request.orderId);
        const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) {
            throw new Error('Invoice lookup failed with HTTP ' + response.status);
        }
        const payload: unknown = await response.json();
        return BillingInvoiceSchema.decode(payload);
    }

}
```

- Return the decoded value to [OrderRouter](http.md). Keep `Response`, URL construction and provider error handling inside the remote.
