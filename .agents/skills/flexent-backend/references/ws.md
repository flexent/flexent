## One peer per WebSocket

- Use A3's selective delivery pattern. Bind [ApiProtocolEvents](events.md) in the app and `WsEventSubscriptions` per socket.
- This example listens at `/api?order=o1&order=o2`. Subscribe only to the listed order IDs. An empty selection receives no order events.

### `src/main/ws/WsServer.ts`

- Start after HTTP. Bind both connection inputs before resolving the handler. Drain sockets before closing the HTTP listener.

```ts
import { IncomingMessage } from 'node:http';

import { HttpServer } from '@flexent/http-server';
import { dep, scope, ScopeProvider } from 'mesh-ioc';
import { WebSocket, WebSocketServer } from 'ws';

import { WsHandler } from './WsHandler.js';
import { WsScope } from './WsScope.js';

export class WsServer {

    @dep() private http!: HttpServer;
    @scope(WsScope) private createPeer!: ScopeProvider<WsScope>;
    private sockets?: WebSocketServer;

    start() {
        const server = this.http.getServer();
        if (!server) {
            throw new Error('Start HTTP before WebSocket');
        }
        this.sockets = new WebSocketServer({
            server,
            path: '/api',
        });
        this.sockets.on('connection', (ws, request) => this.accept(ws, request));
    }

    async stop() {
        const sockets = this.sockets;
        if (!sockets) {
            return;
        }
        this.sockets = undefined;
        const closed = new Promise<void>(resolve => sockets.close(() => resolve()));
        for (const ws of sockets.clients) {
            ws.close(1001, 'Server stopping');
        }
        await closed;
    }

    private accept(ws: WebSocket, request: IncomingMessage) {
        const peer = this.createPeer();
        peer.constant(WebSocket, ws);
        peer.constant(IncomingMessage, request);
        peer.resolve(WsHandler).start();
    }

}
```

### `src/main/ws/WsScope.ts`

- The stack resolves the socket by the key `'ws'`. Alias that key to the instance bound by the server.

```ts
import { Mesh } from 'mesh-ioc';
import { WebSocket } from 'ws';

import { PeerScope } from '../PeerScope.js';
import { WsEventSubscriptions } from './WsEventSubscriptions.js';
import { WsHandler } from './WsHandler.js';

export class WsScope extends PeerScope {

    constructor(parent: Mesh) {
        super('WsScope', parent);
        this.alias('ws', WebSocket);
        this.service(WsEventSubscriptions);
        this.service(WsHandler);
    }

}
```

### `src/main/ws/WsHandler.ts`

- Authenticate the upgrade before starting protocol dispatch. Recheck access on delivery. Clear selections and call the base cleanup on close.

```ts
import { IncomingMessage } from 'node:http';

import { RpcEvent } from '@flexent/protocomm';
import { WsProtocolHandler } from '@flexent/protocomm-ws';
import { ApiProtocol, apiProtocol } from '@shop/proto';
import { dep } from 'mesh-ioc';
import { WebSocket } from 'ws';

import { AuthContext } from '../auth/AuthContext.js';
import { Authorization } from '../auth/Authorization.js';
import { ApiProtocolEvents } from '../events/ApiProtocolEvents.js';
import { ApiProtocolImpl } from '../http/ApiProtocolImpl.js';
import { WsEventSubscriptions } from './WsEventSubscriptions.js';

export class WsHandler extends WsProtocolHandler<ApiProtocol> {

    @dep() private request!: IncomingMessage;
    @dep() private socket!: WebSocket;
    @dep() private auth!: AuthContext;
    @dep() private access!: Authorization;
    @dep() private routes!: ApiProtocolEvents;
    @dep() private subscriptions!: WsEventSubscriptions;
    @dep() protocolImpl!: ApiProtocolImpl;

    protocol = apiProtocol;

    get eventBus() {
        return this.routes.rpcEvent;
    }

    async start() {
        this.socket.pause();
        this.socket.once('error', this.onSetupError);
        try {
            await this.auth.authenticate(this.request);
            this.access.requireOrderAccess();
            if (this.socket.readyState !== WebSocket.OPEN) {
                return;
            }
            const url = new URL(this.request.url ?? '/', 'http://localhost');
            this.subscriptions.selectOrders(url.searchParams.getAll('order'));
            this.init();
            this.socket.off('error', this.onSetupError);
        } catch (error: any) {
            this.logger.warn('WebSocket setup failed', { error });
            this.socket.close(1008, 'Access denied');
        } finally {
            this.socket.resume();
        }
    }

    protected override acceptsEvent(event: RpcEvent) {
        return this.access.canManageOrders && this.subscriptions.matches(event);
    }

    protected override onClose() {
        this.subscriptions.clear();
        super.onClose();
    }

    private onSetupError = (error: Error) => this.logger.warn('Socket setup failed', { error });

}
```

### `src/main/ws/WsEventSubscriptions.ts`

- Match the domain, event and resource. Authorization stays in the handler. For multiple event kinds, keep one set of resource IDs per domain and event.
- For dynamic subscriptions, have the peer's protocol methods update this same object. Clear selections on sign-out and close.

```ts
import { RpcEvent } from '@flexent/protocomm';

export class WsEventSubscriptions {

    private orderIds = new Set<string>();

    selectOrders(ids: string[]) {
        this.orderIds = new Set(ids);
    }

    matches(event: RpcEvent) {
        return event.domain === 'Order' &&
            event.event === 'orderUpdated' &&
            this.orderIds.has(event.data.order.id);
    }

    clear() {
        this.orderIds.clear();
    }

}
```
