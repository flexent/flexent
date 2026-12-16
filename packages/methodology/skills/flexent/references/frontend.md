## Vue directory structure

This example shows an admin SPA and a prerendered dashboard. Each app owns its order screen.
The [frontend skill](../../flexent-frontend/SKILL.md) describes Vue roles and routing conventions.

```text
frontend/
    admin/
        src/
            main/
                main.ts
                App.ts
                managers/
                    RouterManager.ts
                    OrderManager.ts
                controllers/
                    OrderController.ts
                sessions/
                    OrderEditSession.ts
                views/  # RouterManager routing
                    RootLayout.vue
                    MainLayout.vue
                    OrgLayout.vue
                    orders/
                        OrdersView.vue
                        OrderEditor.vue
            test/
                OrderManager.test.ts
    dashboard/
        src/
            main/
                main.ts
                App.ts
                pages/  # file-based routing
                    orders/
                        index.vue
                        [id].vue
                        partials/
                            OrderSummary.vue
                components/
                    layouts/
                        MainLayout.vue
    shared/
        src/
            main/
                components/
                    shared/
                        OrderStatus.vue
                index.ts
            test/
                OrderStatus.test.ts
    stylesheets/
        src/
            main/
                index.css
                palette.json
                palette.css
                variables.css
                type.css
```

- The admin app registers `views/orders/OrdersView.vue`. `OrderEditor.vue` sits in that directory.
  `OrderManager` supplies a controller per order. Each controller owns its edit session.
- The dashboard keeps `pages/orders/index.vue` and `pages/orders/[id].vue` together. Their summary lives in
  `pages/orders/partials/`, and the route scan excludes `**/partials/**`.
  The product page fetches customer data after hydration.
- Both apps pass props to the shared status display. The admin app owns editing and saving.
- A standalone RouterManager app in `packages/frontend/` keeps screens in `src/main/views/`
  and shared controls in `src/main/components/shared/`. Styles live in `src/main/stylesheets/`.
