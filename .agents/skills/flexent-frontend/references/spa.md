## SPA with explicit routes

- Install the router from a manager and provide app services from `App.ts`. Open the [users screen](components.md) at `/admin/users`.
- Point the HTML module script at `/src/main/main.ts`. Give the app and Nightshade overlays separate mount targets.

### `index.html`

```html
<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <title>
            Accounts
        </title>
    </head>
    <body>
        <div id="root"></div>
        <div id="overlays"></div>
        <script type="module" src="/src/main/main.ts"></script>
    </body>
</html>
```

### `vite.config.ts`

```ts
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [vue()],
    build: { target: 'esnext' },
});
```

### `src/main/main.ts`

```ts
import 'reflect-metadata';
import './stylesheets/index.css';

import { createApp } from 'vue';

import { App } from './App.js';
import RootLayout from './components/layouts/RootLayout.vue';

const app = new App(createApp(RootLayout));
await app.start();
```

### `src/main/App.ts`

- Register [the managers](state.md) once. The stack provides decorated services to Vue, invokes initialization hooks and mounts the root.

```ts
import { BaseApp } from '@flexent/stack-frontend';
import { standardComponents } from 'nightshade';
import { App as VueApp } from 'vue';

import { ApiManager } from './managers/ApiManager.js';
import { RouterManager } from './managers/RouterManager.js';
import { UserManager } from './managers/UserManager.js';

export class App extends BaseApp {

    constructor(vue: VueApp) {
        super(vue);
        this.mesh.service(ApiManager);
        this.mesh.service(UserManager);
        this.mesh.service(RouterManager);
        for (const [name, component] of Object.entries(standardComponents)) {
            vue.component(name, component);
        }
    }

}
```

### `src/main/managers/RouterManager.ts`

- Register route endpoints explicitly. A child view renders inside its parent layout’s `RouterView`.

```ts
import { init } from '@flexent/init-decorator';
import { dependency } from 'mesh-ioc';
import { App as VueApp, markRaw } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';

import AdminLayout from '../components/layouts/AdminLayout.vue';
import MainLayout from '../components/layouts/MainLayout.vue';

export class RouterManager {

    private vue = dependency<VueApp>(this, 'vue');

    readonly router = markRaw(createRouter({
        history: createWebHistory(),
        routes: [{
            path: '/',
            component: MainLayout,
            redirect: '/admin/users',
            children: [{
                path: 'admin',
                component: AdminLayout,
                children: [{
                    path: 'users',
                    component: () => import('../components/users/UsersView.vue'),
                }],
            }],
        }],
    }));

    @init()
    init() {
        this.vue.use(this.router);
    }

}
```

### `src/main/components/layouts/RootLayout.vue`

- Keep the root alive across navigation. Render app-wide notification or dialog hosts alongside the outlet.

```vue
<template>
    <RouterView />
</template>
```

### `src/main/components/layouts/MainLayout.vue`

```vue
<template>
    <main class="MainLayout">
        <RouterView />
    </main>
</template>
```

### `src/main/components/layouts/AdminLayout.vue`

- Give the route group its own navigation and heading. An organization-scoped group would put these in `OrgLayout.vue`.

```vue
<template>
    <section class="AdminLayout">
        <h1>
            Administration
        </h1>
        <RouterLink to="/admin/users">
            Users
        </RouterLink>
        <RouterView />
    </section>
</template>
```
