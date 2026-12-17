# @flexent/stack-vue

The default Vue 3 stack: a mesh-ioc composition root whose services are reactive and provided to Vue.

## Usage

```ts
// src/main/App.ts
import { BaseApp } from '@flexent/stack-vue';
import { App as VueApp } from 'vue';

import { UserManager } from './managers/UserManager.js';

export class App extends BaseApp {

    constructor(vue: VueApp) {
        super(vue);
        this.mesh.service(UserManager);
    }

}
```

```ts
// src/main/managers/UserManager.ts
import { provide } from '@flexent/stack-vue';
import { dependency } from 'mesh-ioc';

@provide('userManager')
export class UserManager {

    private api = dependency(this, ApiManager);

    users: User[] = [];

}
```

```js
// src/main/views/users/UsersView.vue
export default {
    inject: ['userManager'],
};
```

## What it does

- `BaseApp` creates the mesh, binds the Vue app as `'vue'`, and installs middleware that wraps every service in `reactive()`. Meshes (the app mesh and any child scope) and the Vue app stay raw.
- `@provide('alias')` registers a class to be provided to Vue under that alias.
- `start()` resolves every provided service, provides it to Vue, runs `@init()` handlers, and mounts the app (`#root` by default; override `mount()` for SSG).

Inject with `dependency(this, X)`: Vite's esbuild doesn't emit the decorator metadata that `@dep()` needs.

## Built-in managers

`BaseApp` registers `InputStateManager` and `NotificationManager` in its mesh. At startup it provides them to Vue as `inputStateManager` and `notificationManager`. The real Vue mount starts input for the root element’s window, including externally mounted ViteSSG apps. Unmounting releases the subscription and clears queued notifications and timers. Server rendering installs no window listeners.

Use `mesh.service(NotificationManager, MyNotifications)` before `start()` to substitute an app-specific presenter. The default queue exposes `notifications`; `add({ message, level, id, timeout })` replaces a matching ID, `remove(id)` dismisses it, and `clear()` dismisses all. A zero timeout keeps a notification visible until dismissed. Use `NotificationManager<Message>` for translated or structured messages.

## Loading and editing

Use `LoadSession` for keyed reads. `load(params)` reuses a loaded value, `refresh(params)` revalidates it, and `reload()` starts a fresh read after a mutation.

Extend `EditSession` for a form with a draft. Opening the same key resumes the draft. Use `close()` to hide it, `clear()` to discard it and `apply()` to validate and save it.

## Reporting an action error

Decorate an async method on a mesh-connected object. On failure it sends the message to the app’s `NotificationManager` and rethrows the original error. A caller such as `EditSession` can still retain its draft and offer a retry.

```ts
@handleError({ message: 'Could not save this account' })
async saveAccount() {
    await this.api.saveAccount(this.draft);
}
```

Use `consume: true` on a terminal UI action returning `Promise<void>` when the notification completes error handling. Supply `mapError(error)` to select an app-specific message or translation key. Returning `undefined` uses the configured `message`. Routing and authentication recovery belong to the app.
