import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { describe, it } from 'node:test';

import { InputStateManager } from '@flexent/dom';
import { createRenderer, createSSRApp, defineComponent, h, inject } from 'vue';
import { renderToString } from 'vue/server-renderer';

import { BaseApp, NotificationManager } from '../main/index.js';

class App extends BaseApp {}

class ExternalMountApp extends BaseApp {
    override mount() {}
}

class CustomNotifications extends NotificationManager {}

describe('BaseApp defaults', () => {

    it('provides overrideable services per app during SSR', async () => {
        const vue = createSSRApp(defineComponent({
            setup() {
                const input = inject<InputStateManager>('inputStateManager')!;
                const notifications = inject<NotificationManager>('notificationManager')!;
                notifications.addInfo('Ready');
                return () => h('p', `${input.lastMousePos.x} ${notifications.notifications[0].message}`);
            },
        }));
        const app = new ExternalMountApp(vue);
        app.mesh.service(NotificationManager, CustomNotifications);
        await app.start();
        assert.equal(await renderToString(vue), '<p>0 Ready</p>');
        assert.ok(app.mesh.resolve(NotificationManager) instanceof CustomNotifications);
        const other = new App(createSSRApp({}));
        assert.deepEqual(other.mesh.resolve(NotificationManager).notifications, []);
        assert.notEqual(other.mesh.resolve(InputStateManager), app.mesh.resolve(InputStateManager));
    });

    it('uses the window of the real mount and disposes defaults when Vue unmounts', async () => {
        const view = Object.assign(new EventTarget(), { innerWidth: 800, innerHeight: 600 });
        const node = () => ({ ownerDocument: { defaultView: view } });
        type HostNode = ReturnType<typeof node>;
        const renderer = createRenderer<HostNode, HostNode>({
            patchProp() {}, insert() {}, remove() {}, setText() {}, setElementText() {},
            parentNode: () => null, nextSibling: () => null,
            createElement: node, createText: node, createComment: node,
        });
        const vue = renderer.createApp(() => h('canvas'));
        const app = new ExternalMountApp(vue);
        await app.start();
        assert.equal(getEventListeners(view, 'mousemove').length, 0);
        vue.mount(node());
        const input = app.mesh.resolve(InputStateManager);
        assert.equal(getEventListeners(view, 'mousemove').length, 1);
        assert.deepEqual(input.lastMousePos, { x: 400, y: 300 });
        const notifications = app.mesh.resolve(NotificationManager);
        notifications.addInfo('Mounted');
        vue.unmount();
        assert.equal(getEventListeners(view, 'mousemove').length, 0);
        assert.deepEqual(notifications.notifications, []);
    });

});
