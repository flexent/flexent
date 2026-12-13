## Request handling and authorization

- Resolve identity before dispatch. Check permissions in every protected domain method and router action.
- This single-shop example reads the same session cookie for HTTP requests and [WebSocket upgrades](ws.md). Each peer keeps its own principal.

### `src/main/storage/AuthSessionStorage.ts`

- Return only the principal fields the peer uses.

```ts
import { PostgresService } from '@flexent/db-postgres';
import { Schema } from 'airtight';
import { dep } from 'mesh-ioc';

export interface Principal {
    id: string;
    manageOrders: boolean;
    expiresAt: number;
}

const PrincipalSchema = new Schema<Principal>({
    type: 'object',
    properties: {
        id: { type: 'string' },
        manageOrders: { type: 'boolean' },
        expiresAt: { type: 'number' },
    },
});

export class AuthSessionStorage {

    @dep() private pg!: PostgresService;

    async getPrincipal(token: string) {
        const result = await this.pg.pool.query(`
            SELECT u.id, u.manage_orders AS "manageOrders",
                   (extract(epoch FROM s.expires_at) * 1000)::float8 AS "expiresAt"
            FROM auth_sessions s JOIN users u ON u.id = s.user_id
            WHERE s.id = $1 AND s.expires_at > now()
        `, [token]);
        return result.rows.length ? PrincipalSchema.decode(result.rows[0]) : null;
    }

}
```

### `src/main/services/SessionService.ts`

- Keep the resolver stateless. The app can share it across peers.

```ts
import { IncomingMessage } from 'node:http';

import { parseCookie } from 'cookie';
import { dep } from 'mesh-ioc';

import { AuthSessionStorage } from '../storage/AuthSessionStorage.js';

export class SessionService {

    @dep() private sessions!: AuthSessionStorage;

    async resolve(request: IncomingMessage) {
        const token = parseCookie(request.headers.cookie ?? '').shop_session;
        return token ? this.sessions.getPrincipal(token) : null;
    }

}
```

### `src/main/auth/AuthContext.ts`

```ts
import { IncomingMessage } from 'node:http';

import { dep } from 'mesh-ioc';

import { SessionService } from '../services/SessionService.js';
import { Principal } from '../storage/AuthSessionStorage.js';

export class AuthContext {

    @dep() private sessions!: SessionService;
    private current: Principal | null = null;

    get principal() {
        return this.current && this.current.expiresAt > Date.now() ? this.current : null;
    }

    async authenticate(request: IncomingMessage) {
        this.current = await this.sessions.resolve(request);
    }

}
```

### `src/main/auth/Authorization.ts`

- Use the predicate for filtering events. Use the throwing method before executing a protected operation.

```ts
import { AccessDeniedError, AuthenticationRequiredError } from '@flexent/errors';
import { dep } from 'mesh-ioc';

import { AuthContext } from './AuthContext.js';

export class Authorization {

    @dep() private auth!: AuthContext;

    get canManageOrders() {
        return this.auth.principal?.manageOrders === true;
    }

    requireOrderAccess() {
        if (!this.auth.principal) {
            throw new AuthenticationRequiredError();
        }
        if (!this.canManageOrders) {
            throw new AccessDeniedError();
        }
    }

}
```

### `src/main/http/HttpScope.ts`

- [PeerScope](app.md) registers the protocol implementation, domain and authentication state for this request.

```ts
import { HttpHandler } from '@flexent/http-server';
import { Mesh } from 'mesh-ioc';

import { PeerScope } from '../PeerScope.js';
import { HttpApiProtocolHandler } from './HttpApiProtocolHandler.js';
import { HttpAuthHandler } from './HttpAuthHandler.js';
import { MainHttpHandler } from './MainHttpHandler.js';
import { OrderRouter } from './OrderRouter.js';

export class HttpScope extends PeerScope {

    constructor(parent: Mesh) {
        super('HttpScope', parent);
        this.service(HttpAuthHandler);
        this.service(HttpApiProtocolHandler);
        this.service(OrderRouter);
        this.service(MainHttpHandler);
        this.alias(HttpHandler, MainHttpHandler);
    }

}
```

### `src/main/http/MainHttpHandler.ts`

```ts
import { HttpChain, HttpCorsHandler, HttpErrorHandler } from '@flexent/http-server';
import { dep } from 'mesh-ioc';

import { HttpApiProtocolHandler } from './HttpApiProtocolHandler.js';
import { HttpAuthHandler } from './HttpAuthHandler.js';
import { OrderRouter } from './OrderRouter.js';

export class MainHttpHandler extends HttpChain {

    @dep() private errors!: HttpErrorHandler;
    @dep() private cors!: HttpCorsHandler;
    @dep() private auth!: HttpAuthHandler;
    @dep() private api!: HttpApiProtocolHandler;
    @dep() private orders!: OrderRouter;

    get handlers() {
        return [this.errors, this.cors, this.auth, this.api, this.orders];
    }

}
```

### `src/main/http/HttpAuthHandler.ts`

```ts
import { HttpContext, HttpHandler, HttpNext } from '@flexent/http-server';
import { dep } from 'mesh-ioc';

import { AuthContext } from '../auth/AuthContext.js';

export class HttpAuthHandler extends HttpHandler {

    @dep() private auth!: AuthContext;

    async handle(ctx: HttpContext, next: HttpNext) {
        await this.auth.authenticate(ctx.request);
        await next();
    }

}
```

### `src/main/http/ApiProtocolImpl.ts`

- Map each contract key to the [peer’s domain instance](orders.md). The WebSocket handler resolves this same class in its own scope.

```ts
import { ApiProtocol } from '@shop/proto';
import { dep } from 'mesh-ioc';

import { OrderDomainImpl } from '../domains/OrderDomainImpl.js';

export class ApiProtocolImpl implements ApiProtocol {

    @dep() Order!: OrderDomainImpl;

}
```

### `src/main/http/HttpApiProtocolHandler.ts`

```ts
import { HttpProtocolHandler } from '@flexent/protocomm-http';
import { ApiProtocol, apiProtocol } from '@shop/proto';
import { dep } from 'mesh-ioc';

import { ApiProtocolImpl } from './ApiProtocolImpl.js';

export class HttpApiProtocolHandler extends HttpProtocolHandler<ApiProtocol> {

    @dep() protocolImpl!: ApiProtocolImpl;
    protocol = apiProtocol;
    override prefix = '/api';

}
```

### `src/main/http/OrderRouter.ts`

- Use a router for an HTTP-specific endpoint outside the protocol prefix. This one returns a printable invoice number as text.

```ts
import { Get, HttpRouter } from '@flexent/http-router';
import { HttpContext } from '@flexent/http-server';
import { dep } from 'mesh-ioc';

import { Authorization } from '../auth/Authorization.js';
import { BillingRemote } from '../remotes/billing/BillingRemote.js';

export class OrderRouter extends HttpRouter {

    @dep() private auth!: Authorization;
    @dep() private billing!: BillingRemote;

    @Get({ path: '/orders/{id}/invoice-number' })
    async getInvoiceNumber(ctx: HttpContext) {
        this.auth.requireOrderAccess();
        const invoice = await this.billing.getInvoice({ orderId: ctx.params.id });
        ctx.setResponseHeader('Content-Type', 'text/plain');
        ctx.responseBody = invoice.number;
    }

}
```
