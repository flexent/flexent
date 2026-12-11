import { InputStateManager } from '@flexent/dom';
import { invokeInitHandlers } from '@flexent/init-decorator';
import { Mesh } from 'mesh-ioc';
import { App as VueApp, markRaw, reactive } from 'vue';

import { NotificationManager } from './NotificationManager.js';
import { provideAll } from './utils/provide.js';

export abstract class BaseApp {

    mesh: Mesh;
    vue: VueApp;
    mountSelector = '#root';

    constructor(vue: VueApp) {
        this.vue = vue;
        this.mesh = new Mesh();
        this.mesh.use(instance => instance instanceof Mesh ? markRaw(instance) : reactive(instance));
        this.mesh.constant('vue', markRaw(this.vue));
        this.mesh.service(InputStateManager);
        this.mesh.service(NotificationManager);
        this.bindVueLifecycle();
    }

    async start() {
        this.vue.provide('inputStateManager', this.mesh.resolve(InputStateManager));
        this.vue.provide('notificationManager', this.mesh.resolve(NotificationManager));
        provideAll(this.mesh, this.vue);
        await invokeInitHandlers(this.mesh);
        this.mount();
    }

    mount() {
        this.vue.mount(this.mountSelector);
    }

    private bindVueLifecycle() {
        // ViteSSG mounts the Vue app itself after start(). Bind input on that same client mount.
        const vue = this.vue;
        const mount = vue.mount.bind(vue);
        vue.mount = (...args) => {
            const container = typeof args[0] === 'string' ? globalThis.document?.querySelector(args[0]) : args[0];
            const root = mount(...args);
            const view = container?.ownerDocument?.defaultView;
            if (view) {
                this.mesh.resolve(InputStateManager).mount(view);
            }
            return root;
        };
        vue.onUnmount(() => {
            this.mesh.resolve(InputStateManager).unmount();
            this.mesh.resolve(NotificationManager).clear();
        });
    }

}
