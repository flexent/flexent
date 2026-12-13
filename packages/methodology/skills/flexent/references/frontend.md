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
                components/
                    layouts/
                        RootLayout.vue
                        MainLayout.vue
                        OrgLayout.vue
                    orders/
                        OrderView.vue
                        partials/
                            OrderEditor.vue
            test/
                OrderManager.test.ts
    dashboard/
        src/
            main/
                main.ts
                App.ts
                pages/
                    orders/
                        [id].vue
                components/
                    orders/
                        partials/
                            OrderSummary.vue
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

- The admin app routes to `OrderView.vue`. `OrderManager` supplies a controller per order.
  Each controller owns its edit session.
- The dashboard order page renders `OrderSummary.vue` and fetches customer data after hydration.
- Both apps pass props to the shared status display. The admin app owns editing and saving.
- A standalone SPA in `packages/frontend/` keeps its own controls in `src/main/components/shared/`
  and styles in `src/main/stylesheets/`.
