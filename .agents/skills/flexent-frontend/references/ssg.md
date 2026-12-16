## ViteSSG with file-based Vue Router

- Create the application inside the ViteSSG callback. Keep each page focused on one route and render its screen-local components from `partials/`.
- Use this entry instead of the [SPA entry](spa.md). The mount shell is `components/layouts/RootLayout.vue` with a single `RouterView`.

### `index.html`

- ViteSSG mounts into `#app` by default. The SPA's `BaseApp.mount()` uses `#root`.

```html
<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <title>
            Orders
        </title>
    </head>
    <body>
        <div id="app"></div>
        <script type="module" src="/src/main/main.ts"></script>
    </body>
</html>
```

### `vite.config.ts`

- Set both the build entry and route scan. Use one Vue runtime for the app, router and renderer.
- Check the generated HTML for the page content. This example must render `Welcome` on `/` and an `Orders` heading on `/orders`.

```ts
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { ViteSSGOptions } from 'vite-ssg';
import vueRouter from 'vue-router/vite';

const ssgOptions: ViteSSGOptions = { entry: 'src/main/main.ts' };

export default defineConfig({
    plugins: [
        vueRouter({
            routesFolder: 'src/main/pages',
            exclude: ['**/partials/**'],
            dts: false,
        }),
        vue(),
    ],
    ssgOptions,
});
```

### `src/main/main.ts`

- Each render gets a fresh mesh. The shared stylesheet entry is [owned by the frontend group](stylesheets.md).

```ts
import '@app/stylesheets';

import { ViteSSG } from 'vite-ssg';
import { routes } from 'vue-router/auto-routes';

import { App } from './App.js';
import RootLayout from './components/layouts/RootLayout.vue';

export const createApp = ViteSSG(
    RootLayout,
    {
        routes,
        base: import.meta.env.BASE_URL,
    },
    async context => {
        const app = new App(context.app);
        await app.start();
    },
    { hydration: true },
);
```

### `src/main/App.ts`

- Leave mounting and hydration to ViteSSG. Register only the managers this example uses.

```ts
import { BaseApp } from '@flexent/stack-frontend';

export class App extends BaseApp {

    override mount() {
        // ViteSSG owns the mount.
    }

}
```

### `src/main/pages/index.vue`

```vue
<template>
    <WelcomePanel />
</template>

<script>
import WelcomePanel from './partials/WelcomePanel.vue';

export default {
    components: { WelcomePanel },
};
</script>
```

### `src/main/pages/partials/WelcomePanel.vue`

```vue
<template>
    <section>
        <h1>
            Welcome
        </h1>
        <RouterLink to="/orders">
            View orders
        </RouterLink>
    </section>
</template>
```

### `src/main/pages/orders/index.vue`

```vue
<template>
    <h1>
        Orders
    </h1>
</template>
```

### `src/main/pages/orders/[id].vue`

- For a parameterized route, pass the route input into a screen component. Generate only public IDs at build time.
- Keep that component in `pages/orders/partials/` beside `index.vue` and `[id].vue`. The excluded directory is the only non-route Vue in that folder.

```vue
<template>
    <OrderSummary :orderId="$route.params.id" />
</template>

<script>
import OrderSummary from './partials/OrderSummary.vue';

export default {
    components: { OrderSummary },
};
</script>
```

### `src/main/pages/orders/partials/OrderSummary.vue`

```vue
<template>
    <h1>
        Order {{ orderId }}
    </h1>
</template>

<script>
export default {
    props: {
        orderId: {
            type: String,
            required: true,
        },
    },
};
</script>
```
